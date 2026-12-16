import type { Currency } from "./types";

/** Client-safe types and option parsing for the OBS overlay (/overlay). */

/** Request header with the pathname, set by middleware.ts for the root layout. */
export const PATH_HEADER = "x-tww-path";

/** What the overlay shows. word is null when a moderator hid the current word. */
export interface OverlayState {
  number: number; // current issue number, 0 before issue #1
  word: string | null;
}

export type OverlayTheme = "light" | "dark";
export type OverlaySize = "s" | "m" | "l";

/** Recommended OBS browser source size per ?size= (1080p canvas); the pill never gets wider. */
export const OVERLAY_SIZES: Record<OverlaySize, { width: number; height: number }> = {
  s: { width: 600, height: 140 },
  m: { width: 800, height: 180 },
  l: { width: 1000, height: 230 },
};

export interface OverlayOptions {
  theme: OverlayTheme;
  size: OverlaySize;
  showPrice: boolean;
  currency: Currency;
}

export const OVERLAY_DEFAULTS: OverlayOptions = { theme: "light", size: "m", showPrice: false, currency: "USD" };

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.toLowerCase();

export function parseOverlayOptions(params: Params): OverlayOptions {
  const theme = one(params.theme);
  const size = one(params.size);
  const show = one(params.show);
  return {
    theme: theme === "dark" ? "dark" : "light",
    size: size === "s" || size === "l" ? size : "m",
    showPrice: show === "price",
    currency: "USD", // dollars only (older ?currency=CAD links still work, showing $)
  };
}

/** The shortest URL for these options (defaults are left out). */
export function overlayPath(o: OverlayOptions): string {
  const q = new URLSearchParams();
  if (o.theme !== OVERLAY_DEFAULTS.theme) q.set("theme", o.theme);
  if (o.size !== OVERLAY_DEFAULTS.size) q.set("size", o.size);
  if (o.showPrice) q.set("show", "price");
  const s = q.toString();
  return `/overlay${s ? `?${s}` : ""}`;
}
