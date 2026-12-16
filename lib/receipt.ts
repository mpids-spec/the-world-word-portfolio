import "server-only";
import { getSupabaseAdmin } from "./supabase";
import { formatDuration } from "./duration";
import { linkDomain } from "./issues";
import { getLeaderboard } from "./leaderboard";
import type { Currency } from "./types";

/** A word's final numbers: time on top, unique viewers while on top, link clicks, likes. */
export interface Receipt {
  number: number;
  word: string;
  onTopMs: number;
  views: number;
  clicks: number;
  likes: number;
  replaced: boolean;
}

/** Edge- and node-safe: counts via head requests, no cookies. Null if the issue doesn't exist. */
export async function getReceipt(issueNumber: number): Promise<Receipt | null> {
  const db = getSupabaseAdmin();
  const [{ data: rows }, views, likes] = await Promise.all([
    db.from("issues").select("id, word, published_at, click_count, hidden").in("id", [issueNumber, issueNumber + 1]),
    db.from("word_views").select("issue_id", { count: "exact", head: true }).eq("issue_id", issueNumber),
    db.from("word_likes").select("issue_id", { count: "exact", head: true }).eq("issue_id", issueNumber),
  ]);
  const issue = rows?.find((r) => r.id === issueNumber);
  if (!issue) return null;
  const next = rows?.find((r) => r.id === issueNumber + 1);
  const end = next ? Date.parse(next.published_at as string) : Date.now();
  return {
    number: issueNumber,
    word: issue.word as string,
    onTopMs: end - Date.parse(issue.published_at as string),
    views: views.count ?? 0,
    clicks: (issue.click_count as number) ?? 0,
    likes: likes.count ?? 0,
    replaced: !!next,
  };
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** "on top for 6h 12m · seen by 412 people · 24 link clicks · 6 likes" */
export function receiptParts(r: Receipt): string[] {
  return [
    `on top for ${formatDuration(r.onTopMs)}`,
    `seen by ${plural(r.views, "person", "people")}`,
    plural(r.clicks, "link click", "link clicks"),
    plural(r.likes, "like", "likes"),
  ];
}

/** Everything the till receipt shows (components/WordReceipt.tsx and the issue OG image). */
export interface ReceiptData {
  number: number;
  word: string;
  signature: string;
  domain: string | null;
  amount: number;
  currency: Currency;
  publishedAt: string;
  replacedAt: string;
  onTopMs: number;
  views: number;
  clicks: number;
  likes: number;
  messages: number;
  next: { number: number; word: string | null; amount: number; currency: Currency } | null;
  /** Holds the record for most time on top. */
  topOfAllTime: boolean;
}

/**
 * The receipt of a REPLACED, visible word; null for the word on top, a hidden
 * word, or an issue that doesn't exist. Works on the edge (OG image) and node.
 */
export async function getReceiptData(issueNumber: number): Promise<ReceiptData | null> {
  const db = getSupabaseAdmin();
  const { data: rows, error } = await db
    .from("issues")
    .select("id, word, signature, link, link_hidden, link_unsafe, hidden, amount, currency, published_at, click_count")
    .in("id", [issueNumber, issueNumber + 1]);
  if (error) throw new Error(`Could not load receipt: ${error.message}`);
  const issue = rows?.find((r) => r.id === issueNumber);
  const next = rows?.find((r) => r.id === issueNumber + 1);
  if (!issue || !next || issue.hidden) return null;

  const [views, likes, messages, top] = await Promise.all([
    db.from("word_views").select("issue_id", { count: "exact", head: true }).eq("issue_id", issueNumber),
    db.from("word_likes").select("issue_id", { count: "exact", head: true }).eq("issue_id", issueNumber),
    db.from("comments").select("id", { count: "exact", head: true }).eq("issue_id", issueNumber).eq("hidden", false),
    getLeaderboard(1).catch(() => []),
  ]);
  const showLink = !issue.link_hidden && !issue.link_unsafe;
  return {
    number: issueNumber,
    word: issue.word as string,
    signature: issue.signature as string,
    domain: showLink ? linkDomain(issue.link as string | null) : null,
    amount: issue.amount as number,
    currency: issue.currency as Currency,
    publishedAt: issue.published_at as string,
    replacedAt: next.published_at as string,
    onTopMs: Date.parse(next.published_at as string) - Date.parse(issue.published_at as string),
    views: views.count ?? 0,
    clicks: (issue.click_count as number) ?? 0,
    likes: likes.count ?? 0,
    messages: messages.count ?? 0,
    next: { number: next.id as number, word: next.hidden ? null : (next.word as string), amount: next.amount as number, currency: next.currency as Currency },
    topOfAllTime: top[0]?.id === issueNumber,
  };
}
