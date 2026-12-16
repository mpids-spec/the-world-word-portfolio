import { z } from "zod";
import { jsonError, readJson } from "@/lib/api";
import { rateLimitResponse } from "@/lib/rate-limit";
import { ensureVoter, toggleLike } from "@/lib/likes";
import { issueOpenForDiscussion } from "@/lib/comments";

export const dynamic = "force-dynamic";

/** POST /api/likes { issue } — like or unlike a word. Returns { liked, count }. */
export async function POST(request: Request) {
  const limited = await rateLimitResponse("like", request);
  if (limited) return limited;

  const parsed = z.object({ issue: z.coerce.number().int().min(1) }).safeParse(await readJson(request));
  if (!parsed.success) return jsonError(400, "invalid_issue");

  const status = await issueOpenForDiscussion(parsed.data.issue);
  if (!status.exists) return jsonError(404, "not_found");
  if (!status.open) return jsonError(409, "closed");

  const state = await toggleLike(parsed.data.issue, ensureVoter());
  return Response.json(state, { headers: { "Cache-Control": "no-store" } });
}
