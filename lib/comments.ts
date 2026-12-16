import "server-only";
import { z } from "zod";
import { getSupabaseAdmin } from "./supabase";
import { containsBannedWord } from "./banned-words";

export interface PublicComment {
  id: string;
  name: string;
  body: string;
  created_at: string;
}

const LINK_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|me|ly|gg|xyz|app|dev|co|ru|tv|link|site|online|shop|info)\b)/i;

export const commentInputSchema = z.object({
  issue: z.coerce.number().int().min(1),
  name: z
    .string()
    .transform((s) => s.replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1, "Add a name.").max(24, "Name: 24 characters max.")),
  body: z
    .string()
    .transform((s) => s.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim())
    .pipe(z.string().min(1, "Write something first.").max(280, "280 characters max.")),
});

export type CommentInput = z.infer<typeof commentInputSchema>;

/** Content rules for the discussion. Returns an error message or null. */
export function checkCommentContent({ name, body }: { name: string; body: string }): string | null {
  if (containsBannedWord(name)) return "That name isn't allowed.";
  if (containsBannedWord(body)) return "Please keep it civil. That message contains a blocked word.";
  if (LINK_RE.test(body) || LINK_RE.test(name)) return "Links aren't allowed in the discussion.";
  return null;
}

/** Latest visible comments for an issue, oldest first. */
export async function getComments(issueId: number, limit = 100): Promise<PublicComment[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("comments")
    .select("id, name, body, created_at")
    .eq("issue_id", issueId)
    .eq("hidden", false)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load comments: ${error.message}`);
  return ((data ?? []) as PublicComment[]).reverse();
}

export async function countComments(issueId: number): Promise<number> {
  const { count, error } = await getSupabaseAdmin()
    .from("comments")
    .select("id", { count: "exact", head: true })
    .eq("issue_id", issueId)
    .eq("hidden", false);
  if (error) {
    console.error("[comments] count failed:", error.message);
    return 0;
  }
  return count ?? 0;
}

/** Whether an issue exists and is open for discussion (not hidden). */
export async function issueOpenForDiscussion(issueId: number): Promise<{ exists: boolean; open: boolean; word: string | null }> {
  const { data, error } = await getSupabaseAdmin().from("issues").select("word, hidden").eq("id", issueId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return { exists: false, open: false, word: null };
  return { exists: true, open: !data.hidden, word: data.hidden ? null : (data.word as string) };
}
