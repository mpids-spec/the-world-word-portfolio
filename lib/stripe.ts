import "server-only";
import Stripe from "stripe";
import { requireEnv } from "./env";

let client: Stripe | null = null;

/** Server-side Stripe client. Never import from client components. */
export function getStripe(): Stripe {
  if (!client) {
    client = new Stripe(requireEnv("STRIPE_SECRET_KEY"), {
      appInfo: { name: "the-world-word" },
    });
  }
  return client;
}

export function getStripeWebhookSecret(): string {
  return requireEnv("STRIPE_WEBHOOK_SECRET");
}
