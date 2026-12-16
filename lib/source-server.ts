import "server-only";
import { cookies } from "next/headers";
import { getSupabaseAdmin } from "./supabase";
import { decodeSource, sourceLabel, SOURCE_COOKIE, type SourceCookie } from "./source";

/** The visitor's first/last source from the tww_src cookie, as labels. */
export function readSource(): { first: string | null; last: string | null; campaign: string | null; raw: SourceCookie | null } {
  const raw = decodeSource(cookies().get(SOURCE_COOKIE)?.value);
  return {
    first: sourceLabel(raw?.f),
    last: sourceLabel(raw?.l),
    campaign: raw?.l.c ?? raw?.f.c ?? null,
    raw,
  };
}

/** One visit per visitor per day per source (the latest touch). Never throws. */
export async function recordSourceVisit(visitorHash: string): Promise<boolean> {
  const { last, raw } = readSource();
  if (!last || !raw) return false;
  try {
    const { error } = await getSupabaseAdmin()
      .from("source_visits")
      .upsert(
        { source: last, campaign: raw.l.c ?? null, visitor_hash: visitorHash, day: new Date().toISOString().slice(0, 10) },
        { onConflict: "day,source,visitor_hash", ignoreDuplicates: true },
      );
    if (error) throw error;
    return true;
  } catch (err) {
    console.error("[source] visit not recorded:", err instanceof Error ? err.message : err);
    return false;
  }
}

/** Saves the buyer's first/last source on their application (after it is queued). Never throws. */
export async function saveApplicationSource(applicationId: string): Promise<void> {
  const { first, last, campaign } = readSource();
  if (!first && !last) return;
  try {
    await getSupabaseAdmin()
      .from("applications")
      .update({ source_first: first, source_last: last, source_campaign: campaign })
      .eq("id", applicationId);
  } catch (err) {
    console.error("[source] application source not saved:", err instanceof Error ? err.message : err);
  }
}
