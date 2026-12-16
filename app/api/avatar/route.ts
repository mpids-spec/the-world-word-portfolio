import { z } from "zod";
import { jsonError } from "@/lib/api";
import { rateLimitResponse } from "@/lib/rate-limit";
import { getClientIp, hashIp } from "@/lib/ip";
import { getApplication } from "@/lib/queue";
import { MAX_IMAGE_BYTES, processAvatar, sniff } from "@/lib/avatar/image";
import { checkSafe } from "@/lib/avatar/safesearch";
import { cleanupPendingUploads, savePendingUpload } from "@/lib/avatar/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/avatar (multipart: application, file) — the buyer's optional logo
 * or photo, sent right after /api/apply and before Stripe Checkout. Only the
 * visitor who created the application (same IP) can attach to it, and only
 * while it is still waiting or paying. Stored as a pending file until paid.
 */
export async function POST(request: Request) {
  const limited = await rateLimitResponse("avatarUpload", request);
  if (limited) return limited;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(400, "invalid_form", "Upload a JPG, PNG or WebP image.");
  }
  const id = z.uuid().safeParse(form.get("application"));
  const file = form.get("file");
  if (!id.success || !(file instanceof File)) return jsonError(400, "invalid_form", "Upload a JPG, PNG or WebP image.");
  if (file.size > MAX_IMAGE_BYTES) return jsonError(413, "too_large", "The image must be 2 MB or smaller.");

  const app = await getApplication(id.data);
  const fresh = app && Date.now() - new Date(app.created_at).getTime() < 60 * 60 * 1000;
  if (!app || !fresh || app.ip_hash !== hashIp(getClientIp(request.headers)) || !["queued", "paying"].includes(app.status)) {
    return jsonError(403, "not_allowed", "This purchase can't take an image any more.");
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buf);
  if (kind !== "jpeg" && kind !== "png" && kind !== "webp") {
    return jsonError(415, "bad_type", "Only JPG, PNG or WebP images.");
  }

  let webp: Buffer;
  try {
    webp = await processAvatar(buf);
  } catch {
    return jsonError(415, "bad_image", "That image couldn't be read. Try another JPG, PNG or WebP.");
  }
  const verdict = await checkSafe(webp);
  if (!verdict.ok) {
    return jsonError(422, "image_refused", "This image can't be used. Your word will show your initial instead.");
  }

  await savePendingUpload(app.id, webp);
  cleanupPendingUploads().catch(() => {}); // Hobby cron runs daily; also sweep here
  return Response.json({ ok: true }, { status: 201 });
}
