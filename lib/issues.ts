import "server-only";
import { getSupabaseAdmin } from "./supabase";
import type { Issue } from "./types";

export interface HomeData {
  /** Latest issue (may be hidden by a moderator), or null before issue #1. */
  current: Issue | null;
  previous: Issue | null;
  /** Recent issues for the ticker, newest first, current excluded. */
  recent: Issue[];
  nextIssueNumber: number;
}

const COLUMNS =
  "id, word, signature, link, currency, amount, country, published_at, hidden, link_hidden, avatar_path, avatar_updated_at, click_count, link_unsafe";

export async function getHomeData(): Promise<HomeData> {
  const { data, error } = await getSupabaseAdmin()
    .from("issues")
    .select(COLUMNS)
    .order("id", { ascending: false })
    .limit(31);
  if (error) throw new Error(`Could not load issues: ${error.message}`);

  const issues = (data ?? []) as Issue[];
  const [current = null, previous = null] = issues;
  return {
    current,
    previous,
    recent: issues.slice(1),
    nextIssueNumber: (current?.id ?? 0) + 1,
  };
}

export interface ArchiveEntry extends Issue {
  /** When the next issue replaced it; null while still on top. */
  replaced_at: string | null;
  /** Milliseconds on top (until now for the current issue). */
  duration_ms: number;
}

/** Every issue, newest first, with how long each stayed on top. */
export async function getArchive(): Promise<ArchiveEntry[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("issues")
    .select(COLUMNS)
    .order("id", { ascending: true })
    .limit(5000);
  if (error) throw new Error(`Could not load archive: ${error.message}`);

  const issues = (data ?? []) as Issue[];
  const now = Date.now();
  return issues
    .map((issue, i) => {
      const replaced_at = issues[i + 1]?.published_at ?? null;
      const end = replaced_at ? new Date(replaced_at).getTime() : now;
      return { ...issue, replaced_at, duration_ms: end - new Date(issue.published_at).getTime() };
    })
    .reverse();
}

export interface IssuePageData {
  issue: Issue;
  replaced_at: string | null;
  duration_ms: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

/** One issue plus what is needed for its page. Null if it doesn't exist. */
export async function getIssue(number: number): Promise<IssuePageData | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("issues")
    .select(COLUMNS)
    .in("id", [number - 1, number, number + 1]);
  if (error) throw new Error(`Could not load issue: ${error.message}`);

  const rows = (data ?? []) as Issue[];
  const issue = rows.find((r) => r.id === number);
  if (!issue) return null;
  const next = rows.find((r) => r.id === number + 1);
  const replaced_at = next?.published_at ?? null;
  const end = replaced_at ? new Date(replaced_at).getTime() : Date.now();
  return {
    issue,
    replaced_at,
    duration_ms: end - new Date(issue.published_at).getTime(),
    hasPrevious: rows.some((r) => r.id === number - 1),
    hasNext: !!next,
  };
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** "https://www.example.com/path" → "example.com". Null if not a URL. */
export function linkDomain(link: string | null): string | null {
  if (!link) return null;
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}
