import { getOverlayState } from "@/lib/overlay-data";

export const dynamic = "force-dynamic";

/**
 * GET /api/overlay → { number, word } for the OBS overlay. Polled every 10 s
 * by each open overlay; the CDN answers repeats for a few seconds so many
 * streamers cost the database one read per window.
 */
export async function GET() {
  try {
    const state = await getOverlayState();
    return Response.json(state, {
      headers: { "Cache-Control": "public, s-maxage=5, stale-while-revalidate=5" },
    });
  } catch (err) {
    console.error("[overlay]", err instanceof Error ? err.message : err);
    return Response.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
