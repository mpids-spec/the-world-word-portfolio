import "server-only";
import { getSupabaseAdmin } from "./supabase";

/**
 * Counts this visitor (salted IP hash) as having seen the word on top and
 * returns the word's total unique views. Never breaks the page: null on error.
 */
export async function recordView(issueId: number, visitorHash: string): Promise<number | null> {
  const { data, error } = await getSupabaseAdmin().rpc("record_view", { p_issue_id: issueId, p_visitor: visitorHash });
  if (error) {
    console.error("[views] record_view failed:", error.message);
    return null;
  }
  return Number(data);
}

/** Unique views of a word (0 on error). */
export async function countViews(issueId: number): Promise<number> {
  const { count, error } = await getSupabaseAdmin()
    .from("word_views")
    .select("issue_id", { count: "exact", head: true })
    .eq("issue_id", issueId);
  if (error) {
    console.error("[views] count failed:", error.message);
    return 0;
  }
  return count ?? 0;
}
