/** Row types matching supabase/migrations/*_init.sql. Amounts are whole dollars. */

export type Currency = "USD" | "CAD";

export type ApplicationStatus =
  | "queued"
  | "paying"
  | "paid"
  | "expired"
  | "cancelled"
  | "refunded";

export interface Issue {
  id: number; // issue number
  word: string;
  signature: string;
  link: string | null;
  currency: Currency;
  amount: number;
  country: string;
  published_at: string;
  hidden: boolean;
  link_hidden: boolean;
  /** Storage path of the buyer's avatar (issues/<id>.webp), null = letter avatar */
  avatar_path?: string | null;
  avatar_source?: "upload" | "auto" | null;
  avatar_updated_at?: string | null;
  /** Unique outbound clicks on the buyer link (/go/N). */
  click_count?: number;
  /** Link flagged by Google Web Risk after purchase: /go/N no longer redirects. */
  link_unsafe?: boolean;
}

export interface Application {
  id: string;
  issue_number: number | null;
  word: string;
  signature: string;
  link: string | null;
  currency: Currency;
  amount: number | null;
  country: string;
  ip_hash: string | null;
  status: ApplicationStatus;
  stripe_session_id: string | null;
  /** Pending upload (pending/<id>.webp) until the purchase is paid */
  avatar_upload_path?: string | null;
  avatar_uploaded_at?: string | null;
  created_at: string;
  expires_at: string | null;
  turn_expires_at: string | null;
  last_seen_at: string;
  checkout_url: string | null;
  session_closed_at: string | null;
  /** Where the buyer came from (utm/ref labels like "reddit / sideproject") */
  source_first?: string | null;
  source_last?: string | null;
  source_campaign?: string | null;
}

export interface ClaimResult {
  issue_number: number;
  amount: number;
}
