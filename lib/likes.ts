import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { getSupabaseAdmin } from "./supabase";
import { getClientIp, hashIp } from "./ip";
import { requireEnv } from "./env";

/** Anonymous random browser id, only used to count one like per visitor. */
export const VOTER_COOKIE = "tww_vid";

function hashVoter(id: string): string {
  const salt = process.env.IP_HASH_SALT || requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  return createHash("sha256").update(`like:${salt}:${id}`).digest("hex");
}

/** Hashed voter for this request, or null if the browser has no id yet. */
export function currentVoter(): string | null {
  const id = cookies().get(VOTER_COOKIE)?.value;
  return id && /^[0-9a-f-]{36}$/.test(id) ? hashVoter(id) : null;
}

/** Hashed voter for this request, creating the cookie if needed (route handlers only). */
export function ensureVoter(): string {
  let id = cookies().get(VOTER_COOKIE)?.value;
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) {
    id = randomUUID();
    cookies().set(VOTER_COOKIE, id, {
      httpOnly: true,
      sameSite: "lax",
      secure: (process.env.NEXT_PUBLIC_SITE_URL || "").startsWith("https://"),
      path: "/",
      maxAge: 60 * 60 * 24 * 730,
    });
  }
  return hashVoter(id);
}

export interface LikeState {
  count: number;
  liked: boolean;
}

export async function getLikeState(issueId: number, voter: string | null): Promise<LikeState> {
  const db = getSupabaseAdmin();
  const [{ count, error }, mine] = await Promise.all([
    db.from("word_likes").select("issue_id", { count: "exact", head: true }).eq("issue_id", issueId),
    voter
      ? db.from("word_likes").select("issue_id").eq("issue_id", issueId).eq("voter", voter).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (error) {
    console.error("[likes] count failed:", error.message);
    return { count: 0, liked: false };
  }
  return { count: count ?? 0, liked: !!mine.data };
}

/** Like or unlike. At most 3 likes per IP per issue, so clearing cookies can't inflate the count. */
export async function toggleLike(issueId: number, voter: string): Promise<LikeState> {
  const { data, error } = await getSupabaseAdmin().rpc("toggle_like", {
    p_issue_id: issueId,
    p_voter: voter,
    p_ip_hash: hashIp(getClientIp(headers())),
  });
  if (error) throw new Error(`toggle_like failed: ${error.message}`);
  const row = (data as { liked: boolean; total: number }[])[0];
  return { liked: row.liked, count: row.total };
}
