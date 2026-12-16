import { getClientIp, hashIp } from "@/lib/ip";
import { recordSourceVisit } from "@/lib/source-server";

export const dynamic = "force-dynamic";

/**
 * POST /api/source-visit — sent once by the page when it arrived through a
 * tagged link (utm_* / ref). Counts the visit for the source in the tww_src
 * cookie: one per visitor per day per source.
 */
export async function POST(request: Request) {
  const recorded = await recordSourceVisit(hashIp(getClientIp(request.headers)));
  return Response.json({ recorded }, { headers: { "Cache-Control": "no-store" } });
}
