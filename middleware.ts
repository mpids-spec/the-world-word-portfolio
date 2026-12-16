import { NextResponse, type NextRequest } from "next/server";
import {
  COUNTRY_COOKIE,
  COUNTRY_HEADER,
  DEFAULT_COUNTRY,
  isCountryOverrideAllowed,
  normalizeCountry,
} from "@/lib/country-shared";
import { PATH_HEADER } from "@/lib/overlay";
import { decodeSource, encodeSource, SOURCE_COOKIE, SOURCE_COOKIE_DAYS, touchFromParams } from "@/lib/source";

/**
 * Resolves the visitor's country once per request and passes it to server
 * code in the x-tww-country request header (always overwritten, so clients
 * cannot spoof it).
 *
 * Order: ?country=XX override (testing only, remembered in a cookie)
 *        → x-vercel-ip-country → "US".
 * ?country=auto clears the override.
 */
export function middleware(request: NextRequest) {
  // Other websites must not be able to make a visitor's browser like, post or
  // apply here. Browsers always send Origin on cross-site POSTs. Stripe calls
  // the webhook server-to-server and is verified by its signature instead.
  if (
    request.method !== "GET" &&
    request.method !== "HEAD" &&
    request.nextUrl.pathname.startsWith("/api/") &&
    request.nextUrl.pathname !== "/api/stripe/webhook"
  ) {
    const origin = request.headers.get("origin");
    if (origin && origin !== request.nextUrl.origin && originHost(origin) !== request.headers.get("host")) {
      return Response.json({ error: "forbidden_origin" }, { status: 403 });
    }
  }

  const overrideAllowed = isCountryOverrideAllowed();
  const param = request.nextUrl.searchParams.get("country");

  let override: string | null = null;
  let cookieAction: "set" | "clear" | null = null;

  if (overrideAllowed) {
    if (param !== null) {
      override = normalizeCountry(param);
      cookieAction = override ? "set" : "clear";
    } else {
      override = normalizeCountry(request.cookies.get(COUNTRY_COOKIE)?.value);
    }
  }

  const country =
    override ??
    normalizeCountry(request.headers.get("x-vercel-ip-country")) ??
    DEFAULT_COUNTRY;

  // Per-request CSP nonce. Next.js reads it from the request's CSP header and
  // adds it to its own <script> tags; only nonce'd scripts may run.
  const nonce = btoa(crypto.randomUUID());
  const overlay = isOverlayPath(request.nextUrl.pathname);
  const csp = buildCsp(nonce, overlay);

  const headers = new Headers(request.headers);
  headers.set(COUNTRY_HEADER, country);
  headers.set("x-nonce", nonce);
  // Lets the root layout drop the cookie notice and analytics on the OBS overlay.
  headers.set(PATH_HEADER, request.nextUrl.pathname);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);

  // Where the visitor came from (utm_* / ref): first touch kept, last touch updated.
  // Page loads only (not the API or the OBS overlay, which sets no cookies).
  const path = request.nextUrl.pathname;
  if (request.method === "GET" && !overlay && !path.startsWith("/api/")) {
    const touch = touchFromParams(request.nextUrl.searchParams);
    if (touch) {
      const prev = decodeSource(request.cookies.get(SOURCE_COOKIE)?.value);
      response.cookies.set(SOURCE_COOKIE, encodeSource({ f: prev?.f ?? touch, l: touch }), {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * SOURCE_COOKIE_DAYS,
      });
    }
  }

  if (cookieAction === "set" && override) {
    response.cookies.set(COUNTRY_COOKIE, override, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24,
    });
  } else if (cookieAction === "clear" || (!overrideAllowed && request.cookies.has(COUNTRY_COOKIE))) {
    response.cookies.delete(COUNTRY_COOKIE);
  }

  return response;
}

/** The OBS overlay: no cookies, no analytics, nothing but the pill. */
function isOverlayPath(pathname: string): boolean {
  return pathname === "/overlay" || pathname.startsWith("/overlay/");
}

/** Host of an Origin header; null for "null" or anything malformed. */
function originHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

function buildCsp(nonce: string, overlay = false): string {
  const dev = process.env.NODE_ENV !== "production";
  if (overlay) {
    // OBS browser source: our own scripts, styles, fonts and /api/overlay only.
    return [
      "default-src 'self'",
      `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self'",
      `connect-src 'self'${dev ? " ws: wss:" : ""}`,
      "frame-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'none'",
      "object-src 'none'",
      ...(dev ? [] : ["upgrade-insecure-requests"]),
    ].join("; ");
  }
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'", // React style attributes (word sizing)
    // Google Analytics (loaded only after consent) sends hits as images/beacons.
    "img-src 'self' data: blob: https://*.google-analytics.com https://www.googletagmanager.com",
    "font-src 'self'",
    // Cloudflare Turnstile (bot check on apply + chat) runs in its own iframe.
    "frame-src https://challenges.cloudflare.com",
    `connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com${dev ? " ws: wss:" : ""}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
