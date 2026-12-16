import "server-only";
import { createHash } from "node:crypto";
import { requireEnv } from "./env";

/**
 * Client IP. Prefers the headers Vercel sets itself (a client can't forge
 * them there), then falls back to x-forwarded-for. "unknown" in local dev.
 */
export function getClientIp(headers: { get(name: string): string | null }): string {
  const vercel = headers.get("x-vercel-forwarded-for") ?? headers.get("x-real-ip");
  if (vercel) return vercel.split(",")[0].trim();
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "unknown";
}

/**
 * Salted SHA-256 of the IP, so raw IPs are never stored. Salt comes from
 * IP_HASH_SALT, falling back to the service role key.
 */
export function hashIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT || requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}
