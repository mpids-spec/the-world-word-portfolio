import "server-only";
import { FetchRejected, safeFetch } from "./safe-fetch";
import { MAX_IMAGE_BYTES, processAvatar } from "./image";
import { checkSafe } from "./safesearch";

/**
 * Automatic avatar from the buyer's link:
 * - t.me/<name>: the page's og:image (the channel/profile picture);
 * - any other https site: og:image, then apple-touch-icon, then /favicon.ico.
 * Each candidate goes through the same processing and SafeSearch as uploads.
 * Returns a 256×256 WebP, or null (letter avatar).
 */
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/x-icon", "image/vnd.microsoft.icon"];

function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? (m[2] ?? m[3] ?? m[4] ?? null) : null;
}

function findCandidates(html: string, base: URL, telegram: boolean): string[] {
  const head = html.slice(0, 300_000);
  const out: string[] = [];
  for (const tag of head.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = (attr(tag, "property") ?? attr(tag, "name") ?? "").toLowerCase();
    if (key === "og:image" || key === "og:image:secure_url") {
      const c = attr(tag, "content");
      if (c) out.push(c);
    }
  }
  if (!telegram) {
    for (const tag of head.match(/<link\b[^>]*>/gi) ?? []) {
      const rel = (attr(tag, "rel") ?? "").toLowerCase();
      if (rel.includes("apple-touch-icon")) {
        const href = attr(tag, "href");
        if (href) out.push(href);
      }
    }
    out.push("/favicon.ico");
  }
  const resolved: string[] = [];
  for (const c of out) {
    try {
      const u = new URL(c.replace(/&amp;/g, "&"), base);
      if (u.protocol === "https:" && !resolved.includes(u.toString())) resolved.push(u.toString());
    } catch {
      /* skip */
    }
  }
  return resolved;
}

export async function autoAvatarFromLink(link: string): Promise<Buffer | null> {
  let base: URL;
  try {
    base = new URL(link);
  } catch {
    return null;
  }
  const telegram = /^(t\.me|telegram\.me)$/i.test(base.hostname);
  const job = AbortSignal.timeout(12_000); // whole job; each request also has its own 5 s limit

  let candidates: string[] = [];
  try {
    const page = await safeFetch(base.toString(), { maxBytes: 1024 * 1024, accept: "text/html", signal: AbortSignal.any([job, AbortSignal.timeout(5000)]) });
    if (page.contentType.includes("html")) candidates = findCandidates(page.body.toString("utf8"), new URL(page.url), telegram);
  } catch (err) {
    if (!(err instanceof FetchRejected)) console.warn("[avatar] page fetch failed:", (err as Error).message);
  }
  if (!candidates.length && !telegram) candidates = [new URL("/favicon.ico", base).toString()];

  for (const url of candidates.slice(0, 4)) {
    if (job.aborted) break;
    try {
      const img = await safeFetch(url, {
        maxBytes: MAX_IMAGE_BYTES,
        accept: "image/webp,image/png,image/jpeg,image/x-icon",
        signal: AbortSignal.any([job, AbortSignal.timeout(5000)]),
      });
      const type = img.contentType.split(";")[0].trim();
      if (type && !IMAGE_TYPES.includes(type)) continue; // never SVG/HTML; magic bytes are checked again below
      const webp = await processAvatar(img.body);
      const verdict = await checkSafe(webp);
      if (verdict.ok) return webp;
      console.warn(`[avatar] auto image refused (${verdict.reason}): ${url}`);
      return null; // a flagged site image: don't try other images from it
    } catch {
      /* try the next candidate */
    }
  }
  return null;
}
