import "server-only";
import type Stripe from "stripe";
import { getSupabaseAdmin } from "./supabase";
import { getStripe } from "./stripe";
import { requireEnv } from "./env";
import { getNextIssueNumber } from "./pricing";
import { formatPrice, toStripeAmount } from "./price";
import type { Application, ClaimResult, Currency } from "./types";

/** How long a payer has between pressing Pay and paying. */
export const PAY_WINDOW_MINUTES = 3;
/** Stripe requires Checkout Sessions to live at least 30 minutes. We close them
 *  ourselves after PAY_WINDOW_MINUTES; a payment after that is refunded if late. */
const STRIPE_SESSION_MINUTES = 31;

export type PublicStatus =
  | "queued"
  | "your_turn"
  | "paying"
  | "paid"
  | "expired"
  | "cancelled"
  | "refunded";

export interface QueueStatus {
  id: string;
  status: PublicStatus;
  /** 1 = next in line. Only while queued. */
  position: number | null;
  /** Deadline to press Pay (your_turn) or to finish paying (paying). */
  deadline: string | null;
  /** Seconds until the deadline, measured with the database clock (clients may be skewed). */
  secondsLeft: number | null;
  checkoutUrl: string | null;
  issueNumber: number | null;
  price: { amount: number; currency: Currency; label: string } | null;
  word: string;
}

const db = () => getSupabaseAdmin();

function siteUrl(): string {
  return requireEnv("NEXT_PUBLIC_SITE_URL").replace(/\/$/, "");
}

export async function getApplication(id: string): Promise<Application | null> {
  const { data, error } = await db().from("applications").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Could not read application: ${error.message}`);
  return data as Application | null;
}

/** Expire stale holders and hand the slot to the next waiter. */
export async function advanceQueue(): Promise<void> {
  const { error } = await db().rpc("advance_queue");
  if (error) throw new Error(`advance_queue failed: ${error.message}`);
}

export class IpLimitError extends Error {}

export async function enqueueApplication(input: {
  word: string;
  signature: string;
  link: string | null;
  currency: Currency;
  country: string;
  ipHash: string;
}): Promise<string> {
  const { data, error } = await db().rpc("enqueue_application", {
    p_word: input.word,
    p_signature: input.signature,
    p_link: input.link,
    p_currency: input.currency,
    p_country: input.country,
    p_ip_hash: input.ipHash,
  });
  if (error) {
    if (error.message.includes("ip_limit")) throw new IpLimitError("Too many active applications.");
    throw new Error(`enqueue_application failed: ${error.message}`);
  }
  return data as string;
}

/**
 * The turn holder presses Pay: lock issue number and price, create the Stripe
 * Checkout Session. Returns the checkout URL, or null if it is not their turn.
 */
export async function startCheckout(app: Application): Promise<string | null> {
  const { data, error } = await db().rpc("claim_next_issue", {
    p_application_id: app.id,
    p_ttl: `${PAY_WINDOW_MINUTES} minutes`,
  });
  if (error) throw new Error(`claim_next_issue failed: ${error.message}`);
  const claim = (data as ClaimResult[] | null)?.[0];
  if (!claim) return null;

  let session: Stripe.Checkout.Session;
  try {
    session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: app.currency.toLowerCase(),
              unit_amount: toStripeAmount(claim.amount),
              product_data: {
                name: `The World Word — Issue #${claim.issue_number}`,
                description: `Your word: ${app.word}`,
              },
            },
          },
        ],
        client_reference_id: app.id,
        metadata: {
          application_id: app.id,
          issue_number: String(claim.issue_number),
          // Where the buyer came from (utm/ref), for reporting only.
          ...(app.source_first ? { src_first: app.source_first } : {}),
          ...(app.source_last ? { src_last: app.source_last } : {}),
          ...(app.source_campaign ? { campaign: app.source_campaign } : {}),
        },
        payment_intent_data: {
          metadata: { application_id: app.id, issue_number: String(claim.issue_number) },
        },
        expires_at: Math.floor(Date.now() / 1000) + STRIPE_SESSION_MINUTES * 60,
        success_url: `${siteUrl()}/?checkout=success&application=${app.id}`,
        cancel_url: `${siteUrl()}/?checkout=cancelled&application=${app.id}`,
      },
      { idempotencyKey: `checkout-${app.id}-${claim.issue_number}` },
    );
  } catch (err) {
    // Give the slot back so the queue doesn't stall for 3 minutes.
    await db().from("applications").update({ status: "cancelled" }).eq("id", app.id).eq("status", "paying");
    throw err;
  }

  const { error: updateError } = await db()
    .from("applications")
    .update({ stripe_session_id: session.id, checkout_url: session.url })
    .eq("id", app.id);
  if (updateError) throw new Error(`Could not save checkout session: ${updateError.message}`);

  return session.url;
}

/** Waiter cancels, or payer comes back from Stripe's cancel page. */
export async function cancelApplication(app: Application): Promise<void> {
  if (app.status !== "queued" && app.status !== "paying") return;
  const { error } = await db()
    .from("applications")
    .update({ status: "cancelled", turn_expires_at: null })
    .eq("id", app.id)
    .in("status", ["queued", "paying"]);
  if (error) throw new Error(`Could not cancel: ${error.message}`);
  await closeStaleCheckoutSessions();
  await advanceQueue();
}

/**
 * Close Stripe sessions of applications we expired or cancelled, so the
 * visitor cannot pay for a slot they lost. Best effort; also run by cron.
 */
export async function closeStaleCheckoutSessions(limit = 20): Promise<number> {
  const { data, error } = await db()
    .from("applications")
    .select("id, stripe_session_id")
    .in("status", ["expired", "cancelled"])
    .not("stripe_session_id", "is", null)
    .is("session_closed_at", null)
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error(`Could not list stale sessions: ${error.message}`);

  let closed = 0;
  for (const row of data ?? []) {
    try {
      await getStripe().checkout.sessions.expire(row.stripe_session_id as string);
    } catch (err) {
      // Already completed or expired on Stripe's side → nothing left to close.
      // Network or auth errors → leave it for the next run.
      const type = (err as { type?: string }).type;
      if (type !== "StripeInvalidRequestError") continue;
    }
    await db().from("applications").update({ session_closed_at: new Date().toISOString() }).eq("id", row.id);
    closed++;
  }
  return closed;
}

/** Status for the polling client. Also records that the waiter is still here. */
export async function getQueueStatus(id: string): Promise<QueueStatus | null> {
  // Stamp presence with the database clock and learn its current time.
  const { data: dbNowRaw, error: touchError } = await db().rpc("touch_application", { p_application_id: id });
  if (touchError) throw new Error(`touch_application failed: ${touchError.message}`);
  const dbNow = new Date(dbNowRaw as string).getTime();

  await advanceQueue();
  const app = await getApplication(id);
  if (!app) return null;

  let status: PublicStatus = app.status;
  if (app.status === "queued" && app.turn_expires_at) status = "your_turn";

  let position: number | null = null;
  if (status === "queued") {
    const { count, error } = await db()
      .from("applications")
      .select("id", { count: "exact", head: true })
      .eq("status", "queued")
      .lt("created_at", app.created_at);
    if (error) throw new Error(`Could not count queue: ${error.message}`);
    position = (count ?? 0) + 1;
  }

  // Locked price once paying; otherwise the current next-issue price.
  const issueNumber =
    app.issue_number ?? (status === "queued" || status === "your_turn" ? await getNextIssueNumber() : null);
  const amount = app.amount ?? issueNumber;
  const price =
    amount != null
      ? { amount, currency: app.currency, label: formatPrice({ amount, currency: app.currency }) }
      : null;

  const deadline = status === "your_turn" ? app.turn_expires_at : status === "paying" ? app.expires_at : null;

  return {
    id: app.id,
    status,
    position,
    deadline,
    secondsLeft: deadline ? Math.max(0, Math.round((new Date(deadline).getTime() - dbNow) / 1000)) : null,
    checkoutUrl: status === "paying" ? app.checkout_url : null,
    issueNumber,
    price,
    word: app.word,
  };
}
