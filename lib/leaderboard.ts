import "server-only";
import { getSupabaseAdmin } from "./supabase";

export interface LeaderboardEntry {
  id: number;
  word: string;
  signature: string;
  /** Buyer's link, null if none or hidden by a moderator. */
  link: string | null;
  published_at: string;
  replaced_at: string | null;
  seconds_on_top: number;
  likes: number;
  comments: number;
  /** Unique visitors who saw the homepage while this word was on top. */
  views: number;
  is_current: boolean;
  /** Set when the word has an image avatar (cache-busts /avatar/<id>) */
  avatar_updated_at: string | null;
  /** Unique outbound clicks on the buyer link. */
  clicks: number;
}

/**
 * The single ranking: whole hours on top first, then likes, then exact time.
 * The current word is ranked like any other (it keeps its crown on the
 * homepage, but can sit below words that held the internet longer).
 */
export async function getLeaderboard(limit = 50): Promise<LeaderboardEntry[]> {
  const { data, error } = await getSupabaseAdmin().rpc("issue_leaderboard", { p_by: "rank", p_limit: limit });
  if (error) throw new Error(`Could not load leaderboard: ${error.message}`);
  const rows = (data ?? []) as LeaderboardEntry[];
  // Click totals and Web Risk flags live on issues; one extra read for the page.
  const extra = new Map<number, { click_count: number; link_unsafe: boolean }>();
  if (rows.length) {
    const { data: more } = await getSupabaseAdmin()
      .from("issues")
      .select("id, click_count, link_unsafe")
      .in("id", rows.map((r) => r.id));
    for (const m of more ?? []) extra.set(m.id as number, m as { click_count: number; link_unsafe: boolean });
  }
  return rows.map((r) => ({
    ...r,
    seconds_on_top: Number(r.seconds_on_top),
    clicks: extra.get(r.id)?.click_count ?? 0,
    link: extra.get(r.id)?.link_unsafe ? null : r.link,
  }));
}
