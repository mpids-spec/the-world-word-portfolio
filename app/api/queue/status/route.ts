import { applicationIdSchema, jsonError } from "@/lib/api";
import { getQueueStatus } from "@/lib/queue";
import { rateLimitResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * GET /api/queue/status?id=<application id>
 * Poll every 3 seconds while queued. Statuses:
 * queued (with position) → your_turn (30 s to POST /api/pay) → paying → paid,
 * or expired / cancelled / refunded.
 */
export async function GET(request: Request) {
  const limited = await rateLimitResponse("status", request);
  if (limited) return limited;

  const parsed = applicationIdSchema.safeParse({ id: new URL(request.url).searchParams.get("id") });
  if (!parsed.success) return jsonError(400, "invalid_id");

  const status = await getQueueStatus(parsed.data.id);
  if (!status) return jsonError(404, "not_found");
  return Response.json(status, { headers: { "Cache-Control": "no-store" } });
}
