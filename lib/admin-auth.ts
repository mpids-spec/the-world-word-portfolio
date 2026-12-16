import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { requireEnv } from "./env";

export const ADMIN_COOKIE = "tww_admin";
const SESSION_HOURS = 12;

function secret(): string {
  // Derived from the password by default, so changing ADMIN_PASSWORD logs everyone out.
  return (
    process.env.ADMIN_SESSION_SECRET ||
    createHash("sha256").update(`${requireEnv("ADMIN_PASSWORD")}:${requireEnv("SUPABASE_SERVICE_ROLE_KEY")}`).digest("hex")
  );
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function checkPassword(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected.length < 12) return false; // refuse weak or missing passwords
  // Compare hashes so length differences don't leak.
  const h = (s: string) => createHash("sha256").update(s).digest("hex");
  return safeEqual(h(input), h(expected));
}

/** Token format: "<expiry ms>.<hmac>". */
export function createSessionToken(): string {
  const exp = String(Date.now() + SESSION_HOURS * 3600 * 1000);
  return `${exp}.${sign(`admin:${exp}`)}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const [exp, mac] = token.split(".");
  if (!exp || !mac || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  try {
    return safeEqual(mac, sign(`admin:${exp}`));
  } catch {
    return false;
  }
}

export function isAdmin(): boolean {
  return verifySessionToken(cookies().get(ADMIN_COOKIE)?.value);
}

export function requireAdmin(): void {
  if (!isAdmin()) throw new Error("Not authorized");
}

export function setAdminCookie(): void {
  const site = process.env.NEXT_PUBLIC_SITE_URL || "";
  cookies().set(ADMIN_COOKIE, createSessionToken(), {
    httpOnly: true,
    secure: site.startsWith("https://"),
    sameSite: "strict",
    path: "/admin",
    maxAge: SESSION_HOURS * 3600,
  });
}

export function clearAdminCookie(): void {
  cookies().set(ADMIN_COOKIE, "", { httpOnly: true, sameSite: "strict", path: "/admin", maxAge: 0 });
}
