import "server-only";
import { getSupabaseAdmin } from "./supabase";

export { getPrice, formatPrice, currencySymbol, type Price } from "./price";

/** Next issue number = max(issues.id) + 1 (1 when there are no issues yet). */
export async function getNextIssueNumber(): Promise<number> {
  const { data, error } = await getSupabaseAdmin()
    .from("issues")
    .select("id")
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`Could not read the latest issue: ${error.message}`);
  return (data?.id ?? 0) + 1;
}
