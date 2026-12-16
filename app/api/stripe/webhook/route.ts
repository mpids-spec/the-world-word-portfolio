import type Stripe from "stripe";
import { getStripe, getStripeWebhookSecret } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getApplication, advanceQueue } from "@/lib/queue";
import { toStripeAmount } from "@/lib/price";
import { jsonError } from "@/lib/api";
import { checkLink } from "@/lib/link-safety";
import { attachAvatar } from "@/lib/avatar/store";
import { formatPrice } from "@/lib/price";
import { getReceipt, receiptParts } from "@/lib/receipt";
import { sendTelegram } from "@/lib/telegram";
import type { Currency } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * POST /api/stripe/webhook
 * Subscribe in Stripe to: checkout.session.completed, checkout.session.expired.
 * Any thrown error returns 500, so Stripe retries; every step is idempotent.
 */
export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return jsonError(400, "missing_signature");

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, getStripeWebhookSecret());
  } catch {
    return jsonError(400, "invalid_signature");
  }

  switch (event.type) {
    case "checkout.session.completed":
      await handleCompleted(event.data.object);
      break;
    case "checkout.session.expired":
      await handleExpired(event.data.object);
      break;
  }

  return Response.json({ received: true });
}

async function handleCompleted(session: Stripe.Checkout.Session) {
  if (session.payment_status !== "paid") return;
  const applicationId = session.metadata?.application_id ?? session.client_reference_id;
  if (!applicationId) return;

  const app = await getApplication(applicationId);
  if (!app) {
    console.error(`[webhook] paid session ${session.id} has no application ${applicationId}`);
    return;
  }

  // The amount Stripe charged must match the locked price.
  const amountMatches =
    app.amount != null &&
    session.amount_total === toStripeAmount(app.amount) &&
    session.currency?.toUpperCase() === app.currency;

  let result: string;
  if (amountMatches) {
    const { data, error } = await getSupabaseAdmin().rpc("complete_application", {
      p_application_id: app.id,
      p_session_id: session.id,
    });
    if (error) throw new Error(`complete_application failed: ${error.message}`);
    result = data as string;
  } else {
    console.error(`[webhook] amount mismatch for ${app.id}: ${session.amount_total} ${session.currency}`);
    result = app.status === "paid" || app.status === "refunded" ? "already" : "late";
  }

  if (result === "published") {
    await advanceQueue();
    // Re-check the link right before it goes public; minutes may have passed
    // since apply. If it is unsafe or can't be verified, hide only the link.
    let linkUsable = Boolean(app.link);
    if (app.link) {
      const check = await checkLink(app.link);
      if (!check.ok) {
        linkUsable = false;
        console.warn(`[webhook] hiding link of issue #${app.issue_number}: ${check.reason}`);
        await getSupabaseAdmin().from("issues").update({ link_hidden: true }).eq("id", app.issue_number);
      }
    }
    // Buyer's upload, else an automatic avatar from their link. Never throws.
    if (app.issue_number) await attachAvatar(app, app.issue_number, linkUsable);
    // Reporting only (after publishing, so it can never block a sale): the
    // buyer's source on the issue, then the Telegram note.
    if (app.issue_number) {
      await copySourceToIssue(app.id, app.issue_number);
      await notifySale(app.issue_number);
    }
    return;
  }
  if (result === "late") {
    await refund(app.id, session);
    await advanceQueue();
    return;
  }
  if (result === "mismatch" || result === "not_found") {
    console.error(`[webhook] ${result} for session ${session.id} / application ${app.id}`);
  }
}

/** Copies the application's utm/ref source onto the published issue. Never throws. */
async function copySourceToIssue(applicationId: string, issueNumber: number) {
  try {
    const { data } = await getSupabaseAdmin()
      .from("applications")
      .select("source_first, source_last, source_campaign")
      .eq("id", applicationId)
      .maybeSingle();
    if (data && (data.source_first || data.source_last)) {
      await getSupabaseAdmin().from("issues").update(data).eq("id", issueNumber);
    }
  } catch (err) {
    console.error("[webhook] source not copied:", err instanceof Error ? err.message : err);
  }
}

/**
 * Telegram note for a sale: the new word and where the buyer came from; if the
 * word it replaced had a link, that word's final numbers too. Never throws.
 */
async function notifySale(issueNumber: number) {
  try {
    const { data: rows } = await getSupabaseAdmin()
      .from("issues")
      .select("id, word, signature, amount, currency, link, link_hidden, hidden, source_first, source_last")
      .in("id", [issueNumber, issueNumber - 1]);
    const issue = rows?.find((r) => r.id === issueNumber);
    if (!issue) return;
    const price = formatPrice({ amount: issue.amount as number, currency: issue.currency as Currency });
    const lines = [`💸 New word #${issue.id}: "${issue.word}" by ${issue.signature} · ${price}`];
    const first = issue.source_first as string | null;
    const last = issue.source_last as string | null;
    lines.push(`Source: ${first ?? "direct"}${last && last !== first ? ` (last: ${last})` : ""}`);

    const prev = rows?.find((r) => r.id === issueNumber - 1);
    if (prev && !prev.hidden && prev.link && !prev.link_hidden) {
      const r = await getReceipt(prev.id as number);
      if (r) lines.push(`Previous #${r.number} "${r.word}": ${receiptParts(r).join(" · ")}`);
    }
    await sendTelegram(lines.join("\n"));
  } catch (err) {
    console.error("[webhook] telegram note failed:", err instanceof Error ? err.message : err);
  }
}

/** Automatic full refund for a payment that arrived after the issue was taken. */
async function refund(applicationId: string, session: Stripe.Checkout.Session) {
  const paymentIntent =
    typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  if (!paymentIntent) throw new Error(`No payment intent on session ${session.id}`);

  await getStripe().refunds.create(
    {
      payment_intent: paymentIntent,
      reason: "requested_by_customer",
      metadata: { application_id: applicationId, reason: "issue_already_taken" },
    },
    { idempotencyKey: `refund-${applicationId}` },
  );

  const { error } = await getSupabaseAdmin()
    .from("applications")
    .update({ status: "refunded", expires_at: null })
    .eq("id", applicationId)
    .neq("status", "paid");
  if (error) throw new Error(`Could not mark refunded: ${error.message}`);
}

async function handleExpired(session: Stripe.Checkout.Session) {
  const applicationId = session.metadata?.application_id ?? session.client_reference_id;
  if (!applicationId) return;
  await getSupabaseAdmin()
    .from("applications")
    .update({ status: "expired", session_closed_at: new Date().toISOString() })
    .eq("id", applicationId)
    .eq("stripe_session_id", session.id)
    .eq("status", "paying");
  await advanceQueue();
}
