import "server-only";
import { getSupabaseAdmin } from "./supabase";
import type { Currency } from "./types";

export interface LatestEntry {
  id: number;
  word: string;
  signature: string;
  hidden: boolean;
  currency: Currency;
  amount: number;
  published_at: string;
  /** Milliseconds on top (until now for the word on top). */
  duration_ms: number;
  views: number;
  /** Visible (not moderated) messages. */
  comments: number;
  is_current: boolean;
}

type Row = {
  id: number;
  word: string;
  signature: string;
  hidden: boolean;
  currency: Currency;
  amount: number;
  published_at: string;
  comments: { count: number }[];
  word_views: { count: number }[];
};

/**
 * The newest issues for the homepage "Latest words" list, read-only.
 * Counts come from PostgREST embedded counts (one request).
 */
export async function getLatestWords(limit = 10): Promise<LatestEntry[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("issues")
    .select("id, word, signature, hidden, currency, amount, published_at, comments(count), word_views(count)")
    .eq("comments.hidden", false)
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load latest words: ${error.message}`);

  const rows = (data ?? []) as unknown as Row[];
  const now = Date.now();
  return rows.map((r, i) => {
    // rows are newest first: the row before this one replaced it.
    const end = i === 0 ? now : new Date(rows[i - 1].published_at).getTime();
    return {
      id: r.id,
      word: r.word,
      signature: r.signature,
      hidden: r.hidden,
      currency: r.currency,
      amount: r.amount,
      published_at: r.published_at,
      duration_ms: Math.max(0, end - new Date(r.published_at).getTime()),
      views: r.word_views?.[0]?.count ?? 0,
      comments: r.comments?.[0]?.count ?? 0,
      is_current: i === 0,
    };
  });
}
