import { applicationIdSchema, jsonError, readJson } from "@/lib/api";
import { advanceQueue, getApplication, startCheckout } from "@/lib/queue";
import { rateLimitResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * POST /api/pay { id }
 * The waiter presses Pay during their 30-second turn. Locks the price and
 * returns { checkoutUrl }. Calling it again while paying returns the same URL.
 */
export async function POST(request: Request) {
  const limited = await rateLimitResponse("pay", request);
  if (limited) return limited;

  const parsed = applicationIdSchema.safeParse(await readJson(request));
  if (!parsed.success) return jsonError(400, "invalid_id");

  await advanceQueue();
  const app = await getApplication(parsed.data.id);
  if (!app) return jsonError(404, "not_found");

  if (app.status === "paying" && app.checkout_url) {
    return Response.json({ checkoutUrl: app.checkout_url });
  }
  if (app.status !== "queued" || !app.turn_expires_at) {
    return jsonError(409, "not_your_turn", { status: app.status });
  }

  const checkoutUrl = await startCheckout(app);
  if (!checkoutUrl) return jsonError(409, "turn_expired");
  return Response.json({ checkoutUrl });
}
