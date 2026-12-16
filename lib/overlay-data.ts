import "server-only";
import { getSupabaseAdmin } from "./supabase";
import type { OverlayState } from "./overlay";

/**
 * The current issue for the overlay: only its number and word (never the
 * signature, link, country or anything else). A hidden word comes back as null.
 */
export async function getOverlayState(): Promise<OverlayState> {
  const { data, error } = await getSupabaseAdmin()
    .from("issues")
    .select("id, word, hidden")
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not load the current issue: ${error.message}`);
  if (!data) return { number: 0, word: null };
  return { number: data.id as number, word: data.hidden ? null : (data.word as string) };
}
