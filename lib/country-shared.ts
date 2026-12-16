/** Shared between middleware (edge) and server code. */

/** Request header the middleware sets with the resolved visitor country. */
export const COUNTRY_HEADER = "x-tww-country";
/** Cookie that stores a ?country= test override. */
export const COUNTRY_COOKIE = "tww_country";
export const DEFAULT_COUNTRY = "US";

const COUNTRY_RE = /^[A-Z]{2}$/;

export function normalizeCountry(value: string | null | undefined): string | null {
  const v = value?.trim().toUpperCase();
  return v && COUNTRY_RE.test(v) ? v : null;
}

/**
 * The ?country= override is for testing only. CAD is cheaper than USD, so it
 * is off in Vercel production unless ALLOW_COUNTRY_OVERRIDE=true.
 */
export function isCountryOverrideAllowed(): boolean {
  return (
    process.env.VERCEL_ENV !== "production" ||
    process.env.ALLOW_COUNTRY_OVERRIDE === "true"
  );
}
