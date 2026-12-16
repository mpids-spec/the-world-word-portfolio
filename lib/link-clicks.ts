import "server-only";
import { getSupabaseAdmin } from "./supabase";
import { checkSafeBrowsing } from "./link-safety";

/** Crawlers and link-preview fetchers: their visits are never counted. */
const BOT_UA =
  /bot\b|bot\/|crawl|spider|slurp|googlebot|bingbot|facebookexternalhit|facebot|twitterbot|slackbot|slack-imgproxy|discordbot|telegrambot|whatsapp|linkedinbot|embedly|quora link preview|pinterest|redditbot|applebot|yandex|baiduspider|duckduckbot|ia_archiver|preview|headless|curl\/|wget\/|python-requests|httpclient|node-fetch|axios|go-http-client|okhttp|java\//i;

export function isBot(userAgent: string | null): boolean {
  return !userAgent || !userAgent.trim() || BOT_UA.test(userAgent);
}

export function userAgentClass(userAgent: string | null): "desktop" | "mobile" {
  return /mobile|android|iphone|ipad|ipod|windows phone/i.test(userAgent ?? "") ? "mobile" : "desktop";
}

export interface GoTarget {
  id: number;
  link: string | null;
  hidden: boolean;
  link_hidden: boolean;
  link_unsafe: boolean;
  link_checked_at: string | null;
}

export async function getGoTarget(issueNumber: number): Promise<GoTarget | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("issues")
    .select("id, link, hidden, link_hidden, link_unsafe, link_checked_at")
    .eq("id", issueNumber)
    .maybeSingle();
  if (error) throw new Error(`Could not load issue ${issueNumber}: ${error.message}`);
  return (data as GoTarget | null) ?? null;
}

const RECHECK_MS = 24 * 60 * 60 * 1000;

/**
 * Re-checks the stored link with Google Web Risk at most once per 24 h per
 * issue. Returns false if the link is (now) flagged. A failed lookup lets the
 * click through and is retried on the next click.
 */
export async function linkStillSafe(target: GoTarget): Promise<boolean> {
  if (target.link_unsafe) return false;
  if (!target.link) return false;
  const checked = target.link_checked_at ? Date.parse(target.link_checked_at) : 0;
  if (Date.now() - checked < RECHECK_MS) return true;
  const result = await checkSafeBrowsing(target.link);
  if (!result.ok && result.reason === "check_failed") return true;
  const unsafe = !result.ok;
  await getSupabaseAdmin()
    .from("issues")
    .update({ link_checked_at: new Date().toISOString(), link_unsafe: unsafe })
    .eq("id", target.id);
  return !unsafe;
}

/** Counts a click (once per visitor per issue per 24 h). Never throws. */
export async function recordLinkClick(click: {
  issueNumber: number;
  ipHash: string;
  uaClass: "desktop" | "mobile";
  country: string | null;
}): Promise<void> {
  try {
    const { error } = await getSupabaseAdmin().rpc("record_link_click", {
      p_issue_number: click.issueNumber,
      p_ip_hash: click.ipHash,
      p_user_agent_class: click.uaClass,
      p_country_code: click.country,
    });
    if (error) console.error("[go] record_link_click failed:", error.message);
  } catch (err) {
    console.error("[go] record_link_click threw:", err instanceof Error ? err.message : err);
  }
}
