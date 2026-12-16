import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireEnv } from "./env";

let client: SupabaseClient | null = null;

/**
 * Server-side Supabase client using the service role key.
 * Bypasses Row Level Security — only import from server code
 * (route handlers, server components, server actions). The
 * `server-only` import makes the build fail if it reaches the browser.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (!client) {
    client = createClient(
      requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
      requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
      {
        auth: { persistSession: false, autoRefreshToken: false },
        // Next.js 14 caches GET fetches by default; queue state must always be fresh.
        global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
      },
    );
  }
  return client;
}
