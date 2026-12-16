import type { MetadataRoute } from "next";
import { getSupabaseAdmin } from "@/lib/supabase";
import { siteUrl } from "@/lib/issues";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const now = new Date();
  const pages: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "always", priority: 1 },
    { url: `${base}/archive`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: `${base}/top`, lastModified: now, changeFrequency: "hourly", priority: 0.7 },
    { url: `${base}/streamers`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/rules`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${base}/terms`, changeFrequency: "monthly", priority: 0.2 },
    { url: `${base}/privacy`, changeFrequency: "monthly", priority: 0.2 },
    { url: `${base}/contact`, changeFrequency: "yearly", priority: 0.2 },
  ];

  const { data } = await getSupabaseAdmin()
    .from("issues")
    .select("id, published_at")
    .eq("hidden", false)
    .order("id", { ascending: false })
    .limit(45000);

  const issues: MetadataRoute.Sitemap = (data ?? []).map((i) => ({
    url: `${base}/issue/${i.id}`,
    lastModified: new Date(i.published_at as string),
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  return [...pages, ...issues];
}
