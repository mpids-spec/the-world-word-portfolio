import "server-only";

/**
 * Google Cloud Vision SafeSearch. An image is rejected when adult, violence or
 * racy is LIKELY or VERY_LIKELY. Without GOOGLE_VISION_API_KEY: allowed in
 * local development, refused in production (no unchecked images go live).
 * Any API error refuses the image (the letter avatar is shown instead).
 */
const BAD = new Set(["LIKELY", "VERY_LIKELY"]);

export type SafeVerdict = { ok: true } | { ok: false; reason: string };

export async function checkSafe(webp: Buffer): Promise<SafeVerdict> {
  const key = process.env.GOOGLE_VISION_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") return { ok: false, reason: "image check not configured" };
    return { ok: true };
  }
  try {
    const res = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({
        requests: [{ image: { content: webp.toString("base64") }, features: [{ type: "SAFE_SEARCH_DETECTION" }] }],
      }),
    });
    if (!res.ok) {
      console.error(`[avatar] Vision HTTP ${res.status}`);
      return { ok: false, reason: "image check failed" };
    }
    const data = (await res.json()) as {
      responses?: { safeSearchAnnotation?: Record<string, string>; error?: { message?: string } }[];
    };
    const r = data.responses?.[0];
    if (!r || r.error || !r.safeSearchAnnotation) return { ok: false, reason: "image check failed" };
    const s = r.safeSearchAnnotation;
    for (const k of ["adult", "violence", "racy"]) if (BAD.has(s[k])) return { ok: false, reason: `flagged: ${k}` };
    return { ok: true };
  } catch (err) {
    console.error("[avatar] Vision request failed:", err);
    return { ok: false, reason: "image check failed" };
  }
}
