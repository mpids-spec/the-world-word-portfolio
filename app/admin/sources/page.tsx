import type { Metadata } from "next";
import Link from "next/link";
import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { formatPrice } from "@/lib/price";
import type { Currency } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sources — Admin", robots: { index: false, follow: false } };

type Row = { source: string; visits: number; checkouts: number; paid: number; revenue: Partial<Record<Currency, number>> };

/**
 * /admin/sources — where visitors and buyers come from (utm_* / ref), last N
 * days (default 30). Visits: tagged landings (one per visitor per day per
 * source). Checkouts and paid words: by the buyer's FIRST source; untagged = "direct".
 */
export default async function SourcesPage({ searchParams }: { searchParams?: { days?: string } }) {
  if (!isAdmin()) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p>
          Sign in on{" "}
          <Link href="/admin" className="underline">
            /admin
          </Link>{" "}
          first.
        </p>
      </main>
    );
  }

  const days = Math.min(Math.max(Number(searchParams?.days) || 30, 1), 365);
  const since = new Date(Date.now() - days * 86400 * 1000);
  const db = getSupabaseAdmin();
  const [visits, apps, issues] = await Promise.all([
    db.from("source_visits").select("source").gte("day", since.toISOString().slice(0, 10)).limit(100000),
    db.from("applications").select("source_first, stripe_session_id").gte("created_at", since.toISOString()).not("stripe_session_id", "is", null).limit(100000),
    db.from("issues").select("source_first, amount, currency").gte("published_at", since.toISOString()).limit(100000),
  ]);

  const rows = new Map<string, Row>();
  const row = (source: string | null) => {
    const key = source ?? "direct";
    if (!rows.has(key)) rows.set(key, { source: key, visits: 0, checkouts: 0, paid: 0, revenue: {} });
    return rows.get(key)!;
  };
  for (const v of visits.data ?? []) row(v.source as string).visits++;
  for (const a of apps.data ?? []) row(a.source_first as string | null).checkouts++;
  for (const i of issues.data ?? []) {
    const r = row(i.source_first as string | null);
    r.paid++;
    const cur = i.currency as Currency;
    r.revenue[cur] = (r.revenue[cur] ?? 0) + (i.amount as number);
  }
  const list = Array.from(rows.values()).sort((a, b) => b.paid - a.paid || b.checkouts - a.checkouts || b.visits - a.visits);
  const total = list.reduce(
    (t, r) => ({
      visits: t.visits + r.visits,
      checkouts: t.checkouts + r.checkouts,
      paid: t.paid + r.paid,
      USD: t.USD + (r.revenue.USD ?? 0),
      CAD: t.CAD + (r.revenue.CAD ?? 0),
    }),
    { visits: 0, checkouts: 0, paid: 0, USD: 0, CAD: 0 },
  );
  const money = (rev: Partial<Record<Currency, number>>) =>
    (["USD", "CAD"] as Currency[])
      .filter((c) => rev[c])
      .map((c) => formatPrice({ amount: rev[c]!, currency: c }))
      .join(" + ") || "—";
  const errors = [visits.error, apps.error, issues.error].filter(Boolean);

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-4">
        <div>
          <p className="font-mono text-xs text-muted">
            <Link href="/admin" className="underline">
              Admin
            </Link>{" "}
            / Sources
          </p>
          <h1 className="font-display text-3xl font-black">Where people come from</h1>
          <p className="font-mono text-xs text-muted">Last {days} days · tag links with ?utm_source=reddit&amp;utm_campaign=sideproject or ?ref=name</p>
        </div>
        <nav className="flex gap-2 font-mono text-xs">
          {[7, 30, 90].map((d) => (
            <Link key={d} href={`/admin/sources?days=${d}`} className={`rounded-full px-3 py-1 ${d === days ? "bg-ink text-white" : "bg-sheet"}`}>
              {d} days
            </Link>
          ))}
        </nav>
      </header>

      {errors.length > 0 && <p className="mt-4 text-sm text-red-800">Some data could not load: {errors.map((e) => e!.message).join("; ")}</p>}

      <div className="mt-6 overflow-x-auto rounded-[6px] border border-rule bg-sheet">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-rule font-mono text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3">Source / campaign</th>
              <th className="px-4 py-3 text-right">Visits</th>
              <th className="px-4 py-3 text-right">Checkouts started</th>
              <th className="px-4 py-3 text-right">Paid words</th>
              <th className="px-4 py-3 text-right">Revenue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule tabular-nums">
            {list.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted">
                  No data yet.
                </td>
              </tr>
            )}
            {list.map((r) => (
              <tr key={r.source}>
                <td className="px-4 py-3 font-mono">{r.source}</td>
                <td className="px-4 py-3 text-right">{r.source === "direct" ? "—" : r.visits}</td>
                <td className="px-4 py-3 text-right">{r.checkouts}</td>
                <td className="px-4 py-3 text-right font-bold">{r.paid}</td>
                <td className="px-4 py-3 text-right">{money(r.revenue)}</td>
              </tr>
            ))}
          </tbody>
          {list.length > 0 && (
            <tfoot className="border-t-2 border-ink font-bold">
              <tr>
                <td className="px-4 py-3">Total</td>
                <td className="px-4 py-3 text-right">{total.visits}</td>
                <td className="px-4 py-3 text-right">{total.checkouts}</td>
                <td className="px-4 py-3 text-right">{total.paid}</td>
                <td className="px-4 py-3 text-right">{money({ USD: total.USD, CAD: total.CAD })}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="mt-3 font-mono text-xs text-faint">
        Visits count tagged landings only (one per visitor per day per source). Checkouts and paid words use the buyer&apos;s first source;
        without a tag they count as &ldquo;direct&rdquo;.
      </p>
    </main>
  );
}
