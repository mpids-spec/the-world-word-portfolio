import { timingSafeEqual } from "node:crypto";
import { jsonError } from "@/lib/api";
import { advanceQueue, closeStaleCheckoutSessions } from "@/lib/queue";
import { getSupabaseAdmin } from "@/lib/supabase";
import { cleanupPendingUploads } from "@/lib/avatar/store";

export const dynamic = "force-dynamic";

/**
 * GET /api/cron/cleanup — run every minute by Vercel Cron (vercel.json).
 * Expires stale 'paying' applications and skipped waiters, hands the slot to
 * the next waiter, and closes their Stripe sessions.
 * Vercel sends "Authorization: Bearer $CRON_SECRET".
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (
    !secret ||
    auth.length !== expected.length ||
    !timingSafeEqual(Buffer.from(auth), Buffer.from(expected))
  ) {
    return jsonError(401, "unauthorized");
  }

  await advanceQueue();
  const closedSessions = await closeStaleCheckoutSessions();

  // Retention promised in the Privacy Policy: hashed visitor records for 30 days.
  const cutoff = new Date(Date.now() - 30 * 86400 * 1000).toISOString().slice(0, 10);
  await getSupabaseAdmin().from("daily_visits").delete().lt("day", cutoff);
  await getSupabaseAdmin().from("source_visits").delete().lt("day", cutoff);
  // Link click records: 12 months (Privacy Policy).
  const clickCutoff = new Date(Date.now() - 365 * 86400 * 1000).toISOString();
  await getSupabaseAdmin().from("link_clicks").delete().lt("created_at", clickCutoff);

  // Avatar uploads whose purchase never completed (older than 1 hour).
  const removedUploads = await cleanupPendingUploads();

  return Response.json({ ok: true, closedSessions, removedUploads });
}
