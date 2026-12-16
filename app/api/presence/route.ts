import { createHash } from "node:crypto";
import { z } from "zod";
import { jsonError, readJson } from "@/lib/api";
import { rateLimitResponse } from "@/lib/rate-limit";
import { requireEnv } from "@/lib/env";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * POST /api/presence { id } — heartbeat from an open page (about every 30 s).
 * `id` is a random per-device id kept in the browser; only its salted hash is
 * stored. Returns { online } = browsers seen in the last 70 seconds.
 */
export async function POST(request: Request) {
  const limited = await rateLimitResponse("presence", request);
  if (limited) return limited;

  const parsed = z.object({ id: z.uuid() }).safeParse(await readJson(request));
  if (!parsed.success) return jsonError(400, "invalid_id");

  const salt = process.env.IP_HASH_SALT || requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  const visitor = createHash("sha256").update(`presence:${salt}:${parsed.data.id}`).digest("hex");

  const { data, error } = await getSupabaseAdmin().rpc("touch_presence", { p_visitor: visitor });
  if (error) {
    console.error("[presence] touch failed:", error.message);
    return jsonError(500, "presence_failed");
  }
  return Response.json({ online: Number(data) }, { headers: { "Cache-Control": "no-store" } });
}
