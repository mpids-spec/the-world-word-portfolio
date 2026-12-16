import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { Crown } from "@/components/Crown";
import { Thumb } from "@/components/LikeButton";
import { Avatar } from "@/components/Avatar";
import { FitWord } from "@/components/FitWord";
import { getLeaderboard, type LeaderboardEntry } from "@/lib/leaderboard";
import { formatDuration } from "@/lib/duration";
import { getCountry } from "@/lib/country";
import { linkDomain } from "@/lib/issues";
import { formatPrice, getPrice } from "@/lib/price";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Top words — The World Word",
  description: "The words that held the whole internet the longest, and the ones people liked most.",
  alternates: { canonical: "/top" },
};

export default async function TopPage() {
  const entries = await getLeaderboard(50);
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <div>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        <div className="border-b-2 border-ink pb-6 pt-4">
          <h1 className="font-display text-5xl font-black tracking-tight sm:text-6xl">Top words</h1>
          <p className="mt-2 text-lg text-muted">Ranked by total time on top. Likes only break ties.</p>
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
            {/* Phones: the top three stack, full width */}
            <ol aria-label="Top three" className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
              {podium.map((entry, i) => (
                <li key={entry.id}>
                  <PodiumCard entry={entry} rank={i + 1} />
                </li>
              ))}
            </ol>

            {rest.length > 0 && (
              <ol start={4} className="mt-8 overflow-hidden rounded-[6px] border border-rule bg-sheet">
                {rest.map((entry, i) => (
                  <li key={entry.id} className="border-t border-rule first:border-t-0">
                    <Row entry={entry} rank={i + 4} />
                  </li>
                ))}
              </ol>
            )}
          </>
        )}

        <p className="mt-10 text-center font-mono text-sm text-muted">
          Every word, in order:{" "}
          <Link href="/archive" className="text-ink underline decoration-marker decoration-[3px] underline-offset-4 hover:bg-marker-soft">
            the archive
          </Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}

const suffix = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th");

/** "1st" with a raised suffix. */
function Ordinal({ n }: { n: number }) {
  return (
    <>
      {n}
      <sup className="ml-0.5 text-[0.5em] font-bold">{suffix(n)}</sup>
    </>
  );
}

/** Time on top is the main metric; likes and views are secondary. */
function Stats({ entry, large = false }: { entry: LeaderboardEntry; large?: boolean }) {
  return (
    <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span className={`font-display font-extrabold tabular-nums text-ink ${large ? "text-3xl" : "text-xl"}`}>
        {formatDuration(entry.seconds_on_top * 1000)}
        <span className="ml-1.5 font-mono text-xs font-normal text-muted">
          on top{entry.is_current ? " · still counting" : ""}
        </span>
      </span>
      <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-muted">
        <span className="h-3.5 w-3.5 opacity-80">
          <Thumb liked={entry.likes > 0} />
        </span>
        {entry.likes}
        <span className="sr-only">{entry.likes === 1 ? " like" : " likes"}</span>
      </span>
      <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-muted" title="People who saw it on top">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        {entry.views}
        <span className="sr-only">{entry.views === 1 ? " view" : " views"}</span>
      </span>
    </span>
  );
}

/** The word currently on top keeps its crown, wherever it ranks. */
function CurrentBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-marker px-2 py-0.5 font-mono text-[11px] font-bold text-ink">
      <Crown className="h-auto w-4" />
      on top now
    </span>
  );
}

function PodiumCard({ entry, rank }: { entry: LeaderboardEntry; rank: number }) {
  const first = rank === 1;
  return (
    <Link
      href={`/issue/${entry.id}`}
      className={`group flex h-full flex-col rounded-[6px] border-2 border-ink px-6 py-6 text-ink transition focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker ${
        first ? "bg-marker-soft shadow-[0_6px_0_#161512] hover:bg-marker" : "bg-sheet hover:bg-white"
      }`}
    >
      <div className="flex items-start justify-between gap-2 font-mono text-xs">
        <span>
          <span className="block text-2xl font-black leading-none">
            <Ordinal n={rank} />
          </span>
          {first && <span className="mt-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted">most time on top</span>}
        </span>
        <span className="flex items-center gap-2">
          {entry.is_current && <CurrentBadge />}
          <span className="text-muted">#{entry.id}</span>
        </span>
      </div>
      <FitWord as="p" title={entry.word} className="mt-6 font-display text-5xl font-black leading-none tracking-tight">
        {entry.word}
      </FitWord>
      <p className="mt-3 flex min-w-0 items-center gap-2 font-mono text-xs text-muted">
        <Avatar issueId={entry.id} name={entry.signature} version={entry.avatar_updated_at} size={48} />
        <span title={entry.signature} className="truncate">— {entry.signature}</span>
      </p>
      {entry.link && linkDomain(entry.link) && (
        <p className="mt-1 truncate font-mono text-xs text-muted">
          {linkDomain(entry.link)} ↗{entry.clicks > 0 && ` · ${entry.clicks.toLocaleString("en-US")} ${entry.clicks === 1 ? "click" : "clicks"}`}
        </p>
      )}
      <div className="mt-auto pt-6">
        <Stats entry={entry} large />
      </div>
    </Link>
  );
}

function Row({ entry, rank }: { entry: LeaderboardEntry; rank: number }) {
  return (
    <Link
      href={`/issue/${entry.id}`}
      className="flex flex-col gap-2 px-4 py-4 transition hover:bg-white focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-marker sm:flex-row sm:items-center sm:gap-4 sm:px-6"
    >
      <span className="flex min-w-0 flex-1 items-center gap-4">
        <span className="w-12 shrink-0 font-mono text-xl font-black tabular-nums text-ink">
          <Ordinal n={rank} />
        </span>
        <Avatar issueId={entry.id} name={entry.signature} version={entry.avatar_updated_at} size={48} />
        <span className="min-w-0 flex-1">
          <FitWord as="span" title={entry.word} className="block font-display text-2xl font-black leading-tight tracking-tight text-ink">
            {entry.word}
          </FitWord>
          <span className="flex items-center gap-2 font-mono text-xs text-muted">
            <span title={entry.signature} className="truncate">
              #{entry.id} · {entry.signature}
            </span>
            {entry.is_current && <CurrentBadge />}
          </span>
        </span>
      </span>
      <span className="pl-16 text-ink sm:pl-0">
        <Stats entry={entry} />
      </span>
    </Link>
  );
}
