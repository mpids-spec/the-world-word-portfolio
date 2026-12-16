import { jsonError, readJson } from "@/lib/api";
import { rateLimitResponse } from "@/lib/rate-limit";
import { getClientIp, hashIp } from "@/lib/ip";
import { getSupabaseAdmin } from "@/lib/supabase";
import { HUMAN_CHECK_FAILED, verifyHuman } from "@/lib/turnstile";
import {
  checkCommentContent,
  commentInputSchema,
  getComments,
  issueOpenForDiscussion,
  type PublicComment,
} from "@/lib/comments";

export const dynamic = "force-dynamic";

/** GET /api/comments?issue=N — latest 100 visible comments, oldest first. */
export async function GET(request: Request) {
  const limited = await rateLimitResponse("commentRead", request);
  if (limited) return limited;

  const raw = new URL(request.url).searchParams.get("issue") ?? "";
  if (!/^\d{1,9}$/.test(raw) || Number(raw) < 1) return jsonError(400, "invalid_issue");
  const issueId = Number(raw);

  const status = await issueOpenForDiscussion(issueId);
  if (!status.exists) return jsonError(404, "not_found");
  const comments: PublicComment[] = status.open ? await getComments(issueId) : [];

  return Response.json({ comments, open: status.open }, { headers: { "Cache-Control": "no-store" } });
}

/** POST /api/comments { issue, name, body, turnstile? } */
export async function POST(request: Request) {
  const limited =
    (await rateLimitResponse("commentPost", request)) ?? (await rateLimitResponse("commentPostHourly", request));
  if (limited) return limited;

  const input = await readJson(request);
  if (!(await verifyHuman(request, (input as { turnstile?: unknown } | null)?.turnstile))) {
    return jsonError(403, "human_check_failed", HUMAN_CHECK_FAILED);
  }
  const parsed = commentInputSchema.safeParse(input);
  if (!parsed.success) return jsonError(400, "invalid_input", parsed.error.issues[0]?.message ?? "Invalid message.");
  const { issue, name, body } = parsed.data;

  const problem = checkCommentContent({ name, body });
  if (problem) return jsonError(400, "not_allowed", problem);

  const status = await issueOpenForDiscussion(issue);
  if (!status.exists) return jsonError(404, "not_found");
  if (!status.open) return jsonError(409, "closed", "Discussion is closed for this issue.");

  const { data, error } = await getSupabaseAdmin()
    .from("comments")
    .insert({ issue_id: issue, name, body, ip_hash: hashIp(getClientIp(request.headers)) })
    .select("id, name, body, created_at")
    .single();
  if (error) throw new Error(`Could not save comment: ${error.message}`);

  return Response.json({ comment: data as PublicComment }, { status: 201 });
}
