import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { Avatar, avatarVersion } from "@/components/Avatar";
import { FitWord } from "@/components/FitWord";
import { getArchive, linkDomain, type ArchiveEntry } from "@/lib/issues";
import { formatPrice, getPrice } from "@/lib/price";
import { getCountry } from "@/lib/country";
import { formatDuration } from "@/lib/duration";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Archive — The World Word",
  description: "Every word that has been the one word on the whole internet, in order.",
  alternates: { canonical: "/archive" },
};

export default async function ArchivePage() {
  const entries = await getArchive();
  const visible = entries.filter((e) => !e.hidden);
  const longest = [...visible].sort((a, b) => b.duration_ms - a.duration_ms)[0];
  const fastest = visible.filter((e) => e.replaced_at).sort((a, b) => a.duration_ms - b.duration_ms)[0];

  return (
    <div>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        <div className="flex flex-col gap-2 border-b-2 border-ink pb-6 pt-4 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="font-display text-5xl font-black tracking-tight sm:text-6xl">Archive</h1>
          <p className="font-mono text-sm text-muted">
            {entries.length} {entries.length === 1 ? "issue" : "issues"} · every word, in order ·{" "}
            <Link href="/top" className="text-ink underline decoration-marker decoration-[3px] underline-offset-4 hover:bg-marker-soft">
              top words
            </Link>
          </p>
        </div>

        {entries.length === 0 ? (
          <div className="py-24 text-center">
            <p className="font-display text-2xl font-bold">No words yet.</p>
            <p className="mt-2 text-muted">
              Issue #1 costs {formatPrice(getPrice(1, getCountry()))}.{" "}
              <Link href="/" className="font-semibold text-ink underline decoration-marker decoration-[3px] underline-offset-4">
                Be the first
              </Link>
              .
            </p>
          </div>
        ) : (
          <>
            {(longest || fastest) && (
              <section aria-label="Awards" className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {longest && <Award title="Longest on top" entry={longest} />}
                {fastest && <Award title="Fastest replaced" entry={fastest} />}
              </section>
            )}

            <ol className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-[6px] border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-3">
              {entries.map((entry, i) => (
                <li key={entry.id}>
                  <IssueCard entry={entry} current={i === 0} />
                </li>
              ))}
            </ol>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function IssueCard({ entry, current }: { entry: ArchiveEntry; current: boolean }) {
  return (
    <Link
      href={`/issue/${entry.id}`}
      className={`group flex h-full flex-col px-5 py-5 transition focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-marker ${
        current ? "bg-marker-soft hover:bg-marker" : "bg-sheet hover:bg-white"
      }`}
    >
      <div className="flex items-center justify-between font-mono text-xs text-muted">
        <span className="font-mono text-lg font-black leading-none text-ink">#{entry.id}</span>
        <span>paid {formatPrice({ amount: entry.amount, currency: entry.currency })}</span>
      </div>
      {entry.hidden ? (
        <p className="mt-3 font-mono text-sm italic text-faint">removed by moderator</p>
      ) : (
        <FitWord as="p" title={entry.word} className="mt-2 font-display text-3xl font-black leading-none tracking-tight text-ink">
          {entry.word}
        </FitWord>
      )}
      <div className="mt-auto pt-4 font-mono text-xs leading-6 text-muted">
        {!entry.hidden && (
          <p className="flex min-w-0 items-center gap-2">
            <Avatar issueId={entry.id} name={entry.signature} version={avatarVersion(entry)} size={48} />
            <span title={entry.signature} className="truncate">— {entry.signature}</span>
          </p>
        )}
        {!entry.hidden && !entry.link_hidden && !entry.link_unsafe && linkDomain(entry.link) && (
          <p className="truncate">
            {linkDomain(entry.link)} ↗
            {!!entry.click_count && ` · ${entry.click_count.toLocaleString("en-US")} ${entry.click_count === 1 ? "click" : "clicks"}`}
          </p>
        )}
        <p>
          {current ? (
            <span className="font-bold text-ink">On top now · {formatDuration(entry.duration_ms)}</span>
          ) : (
            <>On top for {formatDuration(entry.duration_ms)}</>
          )}
        </p>
      </div>
    </Link>
  );
}

function Award({ title, entry }: { title: string; entry: ArchiveEntry }) {
  return (
    <Link
      href={`/issue/${entry.id}`}
      className="flex items-center justify-between gap-4 rounded-[6px] bg-ink px-6 py-5 text-paper transition hover:bg-black focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker"
    >
      <div className="min-w-0">
        <p className="font-mono text-xs uppercase tracking-wider text-marker">{title}</p>
        <FitWord as="p" title={entry.word} className="mt-1 font-display text-3xl font-black tracking-tight">
          {entry.word}
        </FitWord>
        <p title={entry.signature} className="truncate font-mono text-xs text-paper/75">
          #{entry.id} · {entry.signature}
        </p>
      </div>
      <p className="shrink-0 font-display text-2xl font-extrabold tabular-nums">{formatDuration(entry.duration_ms)}</p>
    </Link>
  );
}
