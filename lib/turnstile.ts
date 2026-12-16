import "server-only";
import { getClientIp } from "./ip";

/**
 * Cloudflare Turnstile check for forms bots could spam (apply, chat).
 * - Not configured (no TURNSTILE_SECRET_KEY): always passes, so local dev and
 *   the current site keep working until keys are added.
 * - Configured: the token must be valid.
 * - Cloudflare unreachable: passes and logs; per-IP rate limits still apply,
 *   so a Cloudflare outage never blocks real buyers.
 */
export async function verifyHuman(request: Request, token: unknown): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || token.length < 10 || token.length > 4096) return false;

  const form = new URLSearchParams({ secret, response: token });
  const ip = getClientIp(request.headers);
  if (ip !== "unknown") form.set("remoteip", ip);

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error(`[turnstile] siteverify HTTP ${res.status}; letting the request through`);
      return true;
    }
    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!data.success) console.warn("[turnstile] rejected:", data["error-codes"]?.join(",") ?? "unknown");
    return data.success === true;
  } catch (err) {
    console.error("[turnstile] siteverify failed; letting the request through:", err);
    return true;
  }
}

export const HUMAN_CHECK_FAILED = "We couldn't confirm you're human. Please try again.";
