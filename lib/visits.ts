import "server-only";
import { getSupabaseAdmin } from "./supabase";

/**
 * Records today's visit for this (hashed) visitor and returns the all-time
 * visitor count: the sum of daily unique visitors since launch. Someone who
 * comes back on another day is counted again. Never breaks the page: null on error.
 */
export async function recordVisit(visitorHash: string): Promise<number | null> {
  const { data, error } = await getSupabaseAdmin().rpc("record_visit", { p_visitor_hash: visitorHash });
  if (error) {
    console.error("[visits] record_visit failed:", error.message);
    return null;
  }
  return Number(data);
}
