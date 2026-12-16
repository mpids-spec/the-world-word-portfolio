import "server-only";
import { getSupabaseAdmin } from "./supabase";
import { getClientIp, hashIp } from "./ip";

/** Per-IP limits. Windows are fixed (e.g. 10 per 10 minutes). */
export const LIMITS = {
  apply: { limit: 10, windowSeconds: 600 },
  status: { limit: 120, windowSeconds: 60 }, // polling every 3 s = 20/min per tab
  pay: { limit: 20, windowSeconds: 60 },
  cancel: { limit: 20, windowSeconds: 60 },
  adminLogin: { limit: 5, windowSeconds: 900 },
  commentRead: { limit: 120, windowSeconds: 60 }, // drawer polls every 5 s
  commentPost: { limit: 6, windowSeconds: 60 },
  commentPostHourly: { limit: 40, windowSeconds: 3600 },
  like: { limit: 30, windowSeconds: 60 },
  avatarUpload: { limit: 5, windowSeconds: 600 },
  presence: { limit: 60, windowSeconds: 60 }, // ~2/min per open tab; several people may share one IP
} as const;

export type LimitName = keyof typeof LIMITS;

/**
 * Counts one request from this IP. Returns true if allowed.
 * Fails open if the database call errors, so an outage of the limiter
 * never takes the site down.
 */
export async function checkRateLimit(name: LimitName, headers: { get(n: string): string | null }): Promise<boolean> {
  const { limit, windowSeconds } = LIMITS[name];
  const key = `${name}:${hashIp(getClientIp(headers))}`;
  const { data, error } = await getSupabaseAdmin().rpc("hit_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error(`[rate-limit] ${name} check failed:`, error.message);
    return true;
  }
  return data === true;
}

/** For route handlers: a 429 response when over the limit, otherwise null. */
export async function rateLimitResponse(name: LimitName, request: Request): Promise<Response | null> {
  if (await checkRateLimit(name, request.headers)) return null;
  return Response.json(
    { error: "rate_limited", details: "Too many requests. Please wait a moment and try again." },
    { status: 429, headers: { "Retry-After": String(LIMITS[name].windowSeconds) } },
  );
}
