import { getSupabaseAdmin } from "@/lib/supabase";
import { AVATAR_BUCKET } from "@/lib/avatar/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /avatar/<issueId> — the buyer's avatar, streamed from Supabase Storage
 * through our own origin (so the CSP keeps img-src 'self'). 404 when the issue
 * is hidden or has no image; the page then shows the letter avatar.
 * Short cache so an image removed by a moderator disappears quickly.
 */
export async function GET(_req: Request, { params }: { params: { issueId: string } }) {
  if (!/^\d{1,9}$/.test(params.issueId)) return new Response("Not found", { status: 404 });
  const db = getSupabaseAdmin();
  const { data: issue } = await db.from("issues").select("avatar_path, hidden").eq("id", Number(params.issueId)).maybeSingle();
  if (!issue?.avatar_path || issue.hidden) return new Response("Not found", { status: 404 });

  const { data, error } = await db.storage.from(AVATAR_BUCKET).download(issue.avatar_path as string);
  if (error || !data) return new Response("Not found", { status: 404 });

  return new Response(data.stream(), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=300, s-maxage=600",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}
