import { applicationInputSchema } from "@/lib/validation";
import { containsBannedWord } from "@/lib/banned-words";
import { saveApplicationSource } from "@/lib/source-server";
import { getCountry } from "@/lib/country";
import { getPrice } from "@/lib/price";
import { getClientIp, hashIp } from "@/lib/ip";
import { jsonError, readJson } from "@/lib/api";
import { rateLimitResponse } from "@/lib/rate-limit";
import { LINK_MESSAGES, checkLink } from "@/lib/link-safety";
import { HUMAN_CHECK_FAILED, verifyHuman } from "@/lib/turnstile";
import {
  IpLimitError,
  advanceQueue,
  enqueueApplication,
  getApplication,
  getQueueStatus,
  startCheckout,
} from "@/lib/queue";

export const dynamic = "force-dynamic";

/**
 * POST /api/apply { word, signature, link?, turnstile? }
 * Creates a queued application. If nobody is paying, it goes straight to
 * Stripe Checkout and the response includes checkoutUrl. Otherwise the
 * client polls GET /api/queue/status?id=… every 3 seconds.
 */
export async function POST(request: Request) {
  const limited = await rateLimitResponse("apply", request);
  if (limited) return limited;

  const body = await readJson(request);
  if (!(await verifyHuman(request, (body as { turnstile?: unknown } | null)?.turnstile))) {
    return jsonError(403, "human_check_failed", [{ field: "form", message: HUMAN_CHECK_FAILED }]);
  }
  const parsed = applicationInputSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "invalid_input", parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })));
  }
  const { word, signature, link } = parsed.data;

  if (containsBannedWord(word)) return jsonError(400, "banned_word", [{ field: "word", message: "That word is not allowed." }]);
  if (containsBannedWord(signature)) {
    return jsonError(400, "banned_word", [{ field: "signature", message: "That signature is not allowed." }]);
  }

  if (link) {
    const check = await checkLink(link);
    if (!check.ok) return jsonError(400, "bad_link", [{ field: "link", message: LINK_MESSAGES[check.reason] }]);
  }

  const country = getCountry();
  const { currency } = getPrice(1, country);

  let id: string;
  try {
    id = await enqueueApplication({
      word,
      signature,
      link,
      currency,
      country,
      ipHash: hashIp(getClientIp(request.headers)),
    });
  } catch (err) {
    if (err instanceof IpLimitError) {
      return jsonError(429, "too_many_applications", "You already have 3 applications waiting. Finish or cancel one first.");
    }
    throw err;
  }

  // Where this buyer came from (utm/ref cookie); before checkout so Stripe gets it too.
  await saveApplicationSource(id);

  await advanceQueue();
  const app = await getApplication(id);
  if (app?.status === "queued" && app.turn_expires_at) {
    // Nobody ahead: go straight to payment.
    const checkoutUrl = await startCheckout(app);
    if (checkoutUrl) {
      const status = await getQueueStatus(id);
      return Response.json({ ...status, checkoutUrl }, { status: 201 });
    }
  }

  return Response.json(await getQueueStatus(id), { status: 201 });
}
