import { timingSafeEqual } from "node:crypto";
import { jsonError } from "@/lib/api";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const ZONE = "America/Edmonton";

/**
 * GET /api/cron/clicks-summary — daily Telegram summary of yesterday's
 * buyer-link clicks (top 5 issues), yesterday meaning the calendar day in
 * Edmonton.
 *
 * Vercel Cron (Hobby plan: once a day, UTC) calls it at 16:00 UTC: 9:00 in
 * Edmonton in winter, 10:00 in summer.
 * Needs TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID; without them it does nothing.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || auth.length !== expected.length || !timingSafeEqual(Buffer.from(auth), Buffer.from(expected))) {
    return jsonError(401, "unauthorized");
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return Response.json({ ok: true, skipped: "TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set" });

  // Yesterday in Edmonton, as a UTC range.
  const { start, end, label } = yesterdayRange(new Date());
  const { data, error } = await getSupabaseAdmin()
    .from("link_clicks")
    .select("issue_number")
    .gte("created_at", start.toISOString())
    .lt("created_at", end.toISOString())
    .limit(100000);
  if (error) {
    console.error("[clicks-summary]", error.message);
    return jsonError(500, "query_failed");
  }

  const perIssue = new Map<number, number>();
  for (const r of data ?? []) perIssue.set(r.issue_number as number, (perIssue.get(r.issue_number as number) ?? 0) + 1);
  const total = data?.length ?? 0;
  const top = Array.from(perIssue.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);

  let words = new Map<number, string>();
  if (top.length) {
    const { data: issues } = await getSupabaseAdmin().from("issues").select("id, word").in("id", top.map(([id]) => id));
    words = new Map((issues ?? []).map((i) => [i.id as number, i.word as string]));
  }

  const lines = [
    `🔗 Link clicks, ${label}: ${total}`,
    ...(top.length
      ? top.map(([id, n], i) => `${i + 1}. #${id} ${words.get(id) ?? ""} — ${n} ${n === 1 ? "click" : "clicks"}`)
      : ["No clicks yesterday."]),
  ];

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: lines.join("\n"), disable_web_page_preview: true }),
  });
  if (!res.ok) {
    console.error("[clicks-summary] telegram", res.status);
    return jsonError(502, "telegram_failed");
  }
  return Response.json({ ok: true, total, top });
}

/** Midnight-to-midnight of yesterday in Edmonton, as UTC instants. */
function yesterdayRange(now: Date): { start: Date; end: Date; label: string } {
  const ymd = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const today = ymd(now);
  const yesterday = ymd(new Date(now.getTime() - 86400 * 1000));
  return { start: zonedMidnight(yesterday), end: zonedMidnight(today), label: yesterday };
}

/** The UTC instant of 00:00 on a YYYY-MM-DD date in Edmonton. */
function zonedMidnight(day: string): Date {
  const guess = new Date(`${day}T00:00:00Z`);
  const offsetPart = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, timeZoneName: "longOffset" })
    .formatToParts(guess)
    .find((p) => p.type === "timeZoneName")?.value; // e.g. "GMT-07:00"
  const m = offsetPart?.match(/GMT([+-])(\d{2}):(\d{2})/);
  const minutes = m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
  return new Date(guess.getTime() - minutes * 60 * 1000);
}
