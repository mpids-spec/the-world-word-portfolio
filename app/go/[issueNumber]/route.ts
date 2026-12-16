import { waitUntil } from "@vercel/functions";
import { getClientIp, hashIp } from "@/lib/ip";
import { COUNTRY_HEADER, normalizeCountry } from "@/lib/country-shared";
import { getGoTarget, isBot, linkStillSafe, recordLinkClick, userAgentClass } from "@/lib/link-clicks";

export const dynamic = "force-dynamic";

/**
 * GET /go/N → 302 to issue N's stored link, counting the click.
 * Only ever redirects to the link saved with the issue (validated at
 * purchase); query parameters are ignored, so this is not an open redirect.
 * No link, hidden word, link removed by a moderator → the issue page.
 * Link flagged by Google Web Risk (re-checked at most once a day) → the issue
 * page, which says the link was disabled.
 */
export async function GET(request: Request, ctx: { params: { issueNumber: string } }) {
  return handle(request, ctx.params.issueNumber, true);
}

/** HEAD (link checkers, previews): the same redirect, never counted. */
export async function HEAD(request: Request, ctx: { params: { issueNumber: string } }) {
  return handle(request, ctx.params.issueNumber, false);
}

async function handle(request: Request, issueNumber: string, count: boolean): Promise<Response> {
  const origin = new URL(request.url).origin;
  const n = Number(issueNumber);
  if (!Number.isInteger(n) || n < 1 || n > 1_000_000_000) return redirect(`${origin}/`);
  const issuePage = `${origin}/issue/${n}`;

  let target;
  try {
    target = await getGoTarget(n);
  } catch (err) {
    console.error("[go]", err instanceof Error ? err.message : err);
    return redirect(issuePage);
  }
  if (!target) return redirect(`${origin}/`);
  if (!target.link || target.hidden || target.link_hidden) return redirect(issuePage);

  let safe = true;
  try {
    safe = await linkStillSafe(target);
  } catch (err) {
    console.error("[go] web risk re-check failed:", err instanceof Error ? err.message : err);
  }
  if (!safe) return redirect(`${issuePage}?link=disabled`);

  // The stored link must still be a plain https URL (it was validated at purchase).
  let destination: URL;
  try {
    destination = new URL(target.link);
    if (destination.protocol !== "https:") return redirect(issuePage);
  } catch {
    return redirect(issuePage);
  }

  const ua = request.headers.get("user-agent");
  if (count && !isBot(ua)) {
    // Never delays or breaks the redirect: runs after the response is sent.
    waitUntil(
      recordLinkClick({
        issueNumber: n,
        ipHash: hashIp(getClientIp(request.headers)),
        uaClass: userAgentClass(ua),
        country: normalizeCountry(request.headers.get(COUNTRY_HEADER)),
      }),
    );
  }
  return redirect(destination.toString());
}

function redirect(url: string): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "strict-origin-when-cross-origin" },
  });
}
