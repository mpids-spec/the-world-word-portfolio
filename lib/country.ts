import "server-only";
import { headers } from "next/headers";
import { COUNTRY_HEADER, DEFAULT_COUNTRY, normalizeCountry } from "./country-shared";

/**
 * Visitor country (ISO 3166-1 alpha-2) for server components and route
 * handlers. Resolved by middleware.ts from x-vercel-ip-country, with a
 * ?country=CA override for testing and "US" as the local-dev fallback.
 */
export function getCountry(): string {
  return normalizeCountry(headers().get(COUNTRY_HEADER)) ?? DEFAULT_COUNTRY;
}
