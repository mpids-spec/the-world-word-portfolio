import { applicationIdSchema, jsonError, readJson } from "@/lib/api";
import { cancelApplication, getApplication } from "@/lib/queue";
import { rateLimitResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** POST /api/cancel { id } — leave the queue or abandon checkout. */
export async function POST(request: Request) {
  const limited = await rateLimitResponse("cancel", request);
  if (limited) return limited;

  const parsed = applicationIdSchema.safeParse(await readJson(request));
  if (!parsed.success) return jsonError(400, "invalid_id");

  const app = await getApplication(parsed.data.id);
  if (!app) return jsonError(404, "not_found");

  await cancelApplication(app);
  return Response.json({ ok: true });
}
