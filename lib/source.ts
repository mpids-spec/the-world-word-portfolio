/**
 * Where a visitor came from: utm_source / utm_medium / utm_campaign / ref.
 * Edge-safe (used by middleware.ts). No personal data: only the tag values,
 * cleaned to [a-z0-9._-], and a timestamp.
 *
 * Cookie "tww_src" (30 days): { f: first touch, l: last touch }. The first
 * touch is never overwritten; every new tagged visit updates the last one.
 */

export const SOURCE_COOKIE = "tww_src";
export const SOURCE_COOKIE_DAYS = 30;
export const SOURCE_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "ref"] as const;

export interface Touch {
  s: string; // source (utm_source, else ref)
  m?: string; // medium
  c?: string; // campaign
  t: number; // when (ms)
}

export interface SourceCookie {
  f: Touch;
  l: Touch;
}

function clean(v: string | null | undefined, max = 40): string | undefined {
  if (!v) return undefined;
  const out = v
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max);
  return out || undefined;
}

/** The touch described by these URL params, or null if the URL isn't tagged. */
export function touchFromParams(params: URLSearchParams, now = Date.now()): Touch | null {
  const s = clean(params.get("utm_source")) ?? clean(params.get("ref"));
  const m = clean(params.get("utm_medium"));
  const c = clean(params.get("utm_campaign"), 60);
  if (!s && !m && !c) return null;
  return { s: s ?? "unknown", ...(m ? { m } : {}), ...(c ? { c } : {}), t: now };
}

export function encodeSource(v: SourceCookie): string {
  return encodeURIComponent(JSON.stringify(v));
}

export function decodeSource(raw: string | undefined | null): SourceCookie | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(decodeURIComponent(raw)) as SourceCookie;
    if (!v?.f?.s || !v?.l?.s) return null;
    return v;
  } catch {
    return null;
  }
}

/** "reddit / sideproject": source, then campaign (or medium). */
export function sourceLabel(t: Touch | null | undefined): string | null {
  if (!t) return null;
  const second = t.c ?? t.m;
  return second ? `${t.s} / ${second}` : t.s;
}

/** True if the URL carries any tracking param (so the page can drop them from the address bar). */
export function hasSourceParams(params: URLSearchParams): boolean {
  return SOURCE_PARAMS.some((p) => params.has(p));
}
