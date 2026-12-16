import "server-only";
import { getSupabaseAdmin } from "../supabase";
import type { Application } from "../types";
import { autoAvatarFromLink } from "./auto";

/** Supabase Storage bucket "avatars": pending/<application>.webp, issues/<issue>.webp */
export const AVATAR_BUCKET = "avatars";
const PENDING_TTL_MS = 60 * 60 * 1000;

const storage = () => getSupabaseAdmin().storage.from(AVATAR_BUCKET);

async function put(path: string, webp: Buffer) {
  const { error } = await storage().upload(path, webp, { contentType: "image/webp", upsert: true, cacheControl: "3600" });
  if (error) throw new Error(`avatar upload failed: ${error.message}`);
}

/** Store a processed upload for an application that hasn't paid yet. */
export async function savePendingUpload(applicationId: string, webp: Buffer) {
  const path = `pending/${applicationId}.webp`;
  await put(path, webp);
  const { error } = await getSupabaseAdmin()
    .from("applications")
    .update({ avatar_upload_path: path, avatar_uploaded_at: new Date().toISOString() })
    .eq("id", applicationId);
  if (error) throw new Error(`could not link upload: ${error.message}`);
}

async function setIssueAvatar(issueId: number, webp: Buffer, source: "upload" | "auto") {
  const path = `issues/${issueId}.webp`;
  await put(path, webp);
  const { error } = await getSupabaseAdmin()
    .from("issues")
    .update({ avatar_path: path, avatar_source: source, avatar_updated_at: new Date().toISOString() })
    .eq("id", issueId);
  if (error) throw new Error(`could not save avatar: ${error.message}`);
}

/**
 * After a paid issue is published: the buyer's upload wins; otherwise try an
 * automatic avatar from their link. Never throws — the letter avatar is the
 * fallback for anything that goes wrong.
 */
export async function attachAvatar(app: Application & { avatar_upload_path?: string | null }, issueId: number, linkUsable: boolean) {
  try {
    if (app.avatar_upload_path) {
      const { data, error } = await storage().download(app.avatar_upload_path);
      if (!error && data) {
        await setIssueAvatar(issueId, Buffer.from(await data.arrayBuffer()), "upload");
        await storage().remove([app.avatar_upload_path]);
        await getSupabaseAdmin().from("applications").update({ avatar_upload_path: null }).eq("id", app.id);
        return;
      }
      console.error(`[avatar] pending upload missing for ${app.id}:`, error?.message);
    }
    if (app.link && linkUsable) {
      const webp = await autoAvatarFromLink(app.link);
      if (webp) await setIssueAvatar(issueId, webp, "auto");
    }
  } catch (err) {
    console.error(`[avatar] attach failed for issue #${issueId}:`, err);
  }
}

/** Admin: delete the image; the letter avatar shows again. */
export async function removeIssueAvatar(issueId: number) {
  await storage().remove([`issues/${issueId}.webp`]);
  const { error } = await getSupabaseAdmin()
    .from("issues")
    .update({ avatar_path: null, avatar_source: null, avatar_updated_at: new Date().toISOString() })
    .eq("id", issueId);
  if (error) throw new Error(`could not remove avatar: ${error.message}`);
}

/** Delete uploads whose purchase didn't complete within an hour. */
export async function cleanupPendingUploads(): Promise<number> {
  const cutoff = new Date(Date.now() - PENDING_TTL_MS).toISOString();
  const { data, error } = await getSupabaseAdmin()
    .from("applications")
    .select("id, avatar_upload_path")
    .not("avatar_upload_path", "is", null)
    .neq("status", "paid")
    .lt("avatar_uploaded_at", cutoff)
    .limit(200);
  if (error || !data?.length) return 0;
  await storage().remove(data.map((r) => r.avatar_upload_path as string));
  await getSupabaseAdmin()
    .from("applications")
    .update({ avatar_upload_path: null })
    .in("id", data.map((r) => r.id));
  return data.length;
}
