"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { removeIssueAvatar } from "@/lib/avatar/store";
import { z } from "zod";
import { checkPassword, clearAdminCookie, requireAdmin, setAdminCookie } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getStripe } from "@/lib/stripe";
import { cancelApplication, getApplication } from "@/lib/queue";

export interface ActionState {
  error?: string;
  message?: string;
}

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await checkRateLimit("adminLogin", headers()))) {
    return { error: "Too many attempts. Wait 15 minutes." };
  }
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12) {
    return { error: "ADMIN_PASSWORD is not set (or shorter than 12 characters) on the server." };
  }
  if (!checkPassword(String(formData.get("password") ?? ""))) {
    return { error: "Wrong password." };
  }
  setAdminCookie();
  redirect("/admin");
}

export async function logout(): Promise<void> {
  clearAdminCookie();
  redirect("/admin");
}

const issueId = z.coerce.number().int().min(1);
const flag = z.enum(["true", "false"]).transform((v) => v === "true");

export async function setIssueHidden(formData: FormData): Promise<void> {
  requireAdmin();
  const id = issueId.parse(formData.get("id"));
  const hidden = flag.parse(formData.get("value"));
  const { error } = await getSupabaseAdmin().from("issues").update({ hidden }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

export async function setLinkHidden(formData: FormData): Promise<void> {
  requireAdmin();
  const id = issueId.parse(formData.get("id"));
  const link_hidden = flag.parse(formData.get("value"));
  const { error } = await getSupabaseAdmin().from("issues").update({ link_hidden }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

/** Delete the buyer's image; the letter avatar shows instead. */
export async function removeAvatar(formData: FormData): Promise<void> {
  requireAdmin();
  const id = issueId.parse(formData.get("id"));
  await removeIssueAvatar(id);
  revalidatePath("/", "layout");
}

export async function setCommentHidden(formData: FormData): Promise<void> {
  requireAdmin();
  const id = z.uuid().parse(formData.get("id"));
  const hidden = flag.parse(formData.get("value"));
  const { error } = await getSupabaseAdmin().from("comments").update({ hidden }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

const applicationId = z.uuid();

export async function adminCancelApplication(formData: FormData): Promise<void> {
  requireAdmin();
  const app = await getApplication(applicationId.parse(formData.get("id")));
  if (app) await cancelApplication(app);
  revalidatePath("/admin");
}

/** Full refund of a paid application through Stripe. Does not hide the issue. */
export async function refundApplication(formData: FormData): Promise<void> {
  requireAdmin();
  const app = await getApplication(applicationId.parse(formData.get("id")));
  if (!app || !app.stripe_session_id) throw new Error("No payment found for this application.");
  if (app.status === "refunded") return;

  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(app.stripe_session_id);
  const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  if (!paymentIntent || session.payment_status !== "paid") throw new Error("This application was never paid.");

  await stripe.refunds.create(
    { payment_intent: paymentIntent, reason: "requested_by_customer", metadata: { application_id: app.id, by: "admin" } },
    { idempotencyKey: `admin-refund-${app.id}` },
  );
  const { error } = await getSupabaseAdmin().from("applications").update({ status: "refunded" }).eq("id", app.id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}
