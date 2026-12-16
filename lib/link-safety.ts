import "server-only";

/** URL shorteners hide the real destination, so they are not allowed. */
const SHORTENERS = new Set([
  "bit.ly", "bitly.com", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "rebrand.ly",
  "cutt.ly", "shorturl.at", "tiny.cc", "rb.gy", "bit.do", "t.ly", "lnkd.in", "s.id", "v.gd", "qr.ae",
  "adf.ly", "shorte.st", "bl.ink", "soo.gd", "x.co", "tr.im", "mcaf.ee", "su.pr", "db.tt", "short.io",
  "dub.sh", "shorturl.com", "tiny.one", "clck.ru", "u.to", "trib.al", "fb.me", "amzn.to", "youtu.be",
  "spoti.fi", "apple.co", "ift.tt", "dlvr.it", "snip.ly", "urlz.fr", "cli.re", "kutt.it", "shrtco.de",
  "1url.com", "linktr.ee", "lnk.to", "hyperurl.co", "smarturl.it", "t2m.io", "yourls.org", "zpr.io",
]);

export type LinkCheck =
  | { ok: true }
  | { ok: false; reason: "not_https" | "invalid" | "shortener" | "ip_or_local" | "credentials" | "unsafe" | "check_failed" };

export const LINK_MESSAGES: Record<Exclude<LinkCheck, { ok: true }>["reason"], string> = {
  not_https: "Link must start with https://",
  invalid: "That doesn't look like a valid link.",
  shortener: "Link shorteners aren't allowed. Use the full address.",
  ip_or_local: "Use a domain name, not an IP address.",
  credentials: "Links can't contain a username or password.",
  unsafe: "Google flags this link as unsafe.",
  check_failed: "We couldn't verify this link right now. Try again, or leave the link empty.",
};

/** Fast local rules: https only, real public domain, no shorteners. */
export function checkLinkFormat(link: string): LinkCheck {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (url.protocol !== "https:") return { ok: false, reason: "not_https" };
  if (url.username || url.password) return { ok: false, reason: "credentials" };

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || // IPv4
    host.startsWith("[") || // IPv6
    host === "localhost" ||
    !host.includes(".") ||
    /\.(local|localhost|internal|test|invalid|example)$/.test(host)
  ) {
    return { ok: false, reason: "ip_or_local" };
  }

  const bare = host.replace(/^www\./, "");
  if (SHORTENERS.has(bare)) return { ok: false, reason: "shortener" };
  return { ok: true };
}

/**
 * Google Web Risk lookup (the commercial version of Safe Browsing).
 * Without GOOGLE_WEB_RISK_API_KEY the check is skipped (logged), so local
 * development works without a key.
 */
export async function checkSafeBrowsing(link: string): Promise<LinkCheck> {
  const key = process.env.GOOGLE_WEB_RISK_API_KEY ?? process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  if (!key) {
    console.warn("[link-safety] GOOGLE_WEB_RISK_API_KEY not set; skipping link safety check.");
    return { ok: true };
  }
  const params = new URLSearchParams();
  for (const t of ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "SOCIAL_ENGINEERING_EXTENDED_COVERAGE"]) {
    params.append("threatTypes", t);
  }
  params.set("uri", link);
  params.set("key", key);
  try {
    const res = await fetch(`https://webrisk.googleapis.com/v1/uris:search?${params}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      console.error(`[link-safety] Web Risk HTTP ${res.status}`);
      return { ok: false, reason: "check_failed" };
    }
    const body = (await res.json()) as { threat?: { threatTypes?: string[] } };
    return body.threat?.threatTypes?.length ? { ok: false, reason: "unsafe" } : { ok: true };
  } catch (err) {
    console.error("[link-safety] Web Risk request failed:", err);
    return { ok: false, reason: "check_failed" };
  }
}

/** Full check used before an application is accepted. */
export async function checkLink(link: string): Promise<LinkCheck> {
  const format = checkLinkFormat(link);
  if (!format.ok) return format;
  return checkSafeBrowsing(link);
}
