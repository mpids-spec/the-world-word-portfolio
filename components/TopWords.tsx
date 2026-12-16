import Link from "next/link";
import { Thumb } from "./LikeButton";
import { Avatar } from "./Avatar";
import { Crown } from "./Crown";
import { FitWord } from "./FitWord";
import { formatDuration } from "@/lib/duration";
import { linkDomain } from "@/lib/issues";
import type { LeaderboardEntry } from "@/lib/leaderboard";

/** Homepage strip: the top three of the ranking (hours on top, then likes). */
export function TopWords({ entries }: { entries: LeaderboardEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <section aria-labelledby="top-words-title" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="top-words-title" className="font-mono text-sm font-bold uppercase tracking-wider text-ink">
          Top words
        </h2>
        <Link
          href="/top"
          className="inline-flex items-center gap-1.5 rounded-md bg-marker-soft px-3 py-1.5 font-display text-sm font-semibold text-ink transition hover:bg-marker focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker"
        >
          Full ranking <span aria-hidden="true">→</span>
        </Link>
      </div>
      <ol className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        {entries.slice(0, 3).map((entry, i) => (
          <li key={entry.id}>
            <TopCard entry={entry} rank={i + 1} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function TopCard({ entry, rank }: { entry: LeaderboardEntry; rank: number }) {
  const domain = linkDomain(entry.link);
  return (
    <Link
      href={`/issue/${entry.id}`}
      aria-label={`${rank}${rank === 1 ? "st" : rank === 2 ? "nd" : "rd"} place: ${entry.word}, issue #${entry.id}`}
      className="group flex h-full flex-col rounded-[6px] border border-rule bg-sheet px-5 py-4 shadow-[0_1px_0_#e3dccb,0_14px_30px_-22px_rgba(22,21,18,0.35)] transition hover:-translate-y-0.5 hover:border-ink focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker"
    >
      <div className="flex items-center gap-3 font-mono text-xs text-muted">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-marker px-2 py-0.5 font-bold text-ink">
          <span className="grid h-4 w-4 place-items-center rounded-full bg-ink text-[10px] text-marker">{rank}</span>
          place
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5 tabular-nums" title="Time on top">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
          <span className="sr-only">On top for </span>
          {formatDuration(entry.seconds_on_top * 1000)}
        </span>
        <span className="inline-flex items-center gap-1 tabular-nums" title="People who saw it on top">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          {entry.views}
          <span className="sr-only">{entry.views === 1 ? " view" : " views"}</span>
        </span>
      </div>

      <p className="mt-3 flex items-center gap-2 font-display text-4xl font-black leading-tight tracking-tight text-ink">
        <FitWord as="span" title={entry.word} className="block min-w-0">
          {entry.word}
        </FitWord>
        {entry.is_current && (
          <span title="On top now" className="inline-flex shrink-0 items-center gap-1 rounded-full bg-marker px-2 py-0.5 font-mono text-[11px] font-bold tracking-normal">
            <Crown className="h-auto w-4" />
            now
          </span>
        )}
      </p>

      <div className="mt-3 flex items-center gap-3 border-t border-rule pt-3">
        <Avatar issueId={entry.id} name={entry.signature} version={entry.avatar_updated_at} size={40} />
        <span className="min-w-0 flex-1 leading-tight">
          <span title={entry.signature} className="block truncate font-display text-sm font-bold text-ink">{entry.signature}</span>
          {domain && (
            <span className="block truncate font-mono text-xs text-muted">
              {domain} ↗{entry.clicks > 0 && ` · ${entry.clicks.toLocaleString("en-US")} ${entry.clicks === 1 ? "click" : "clicks"}`}
            </span>
          )}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-paper px-2.5 py-1 font-display text-sm font-bold tabular-nums text-ink">
          <span className="h-4 w-4">
            <Thumb liked={entry.likes > 0} />
          </span>
          {entry.likes}
          <span className="sr-only">{entry.likes === 1 ? " like" : " likes"}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-marker-soft px-2.5 py-1 font-display text-sm font-bold tabular-nums text-ink">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <path d="M4 5h16v11H9l-5 4z" />
          </svg>
          {entry.comments}
          <span className="sr-only">{entry.comments === 1 ? " message" : " messages"}</span>
        </span>
        <span aria-hidden="true" className="hidden h-8 w-8 shrink-0 place-items-center rounded-full border border-ink text-ink transition group-hover:bg-ink group-hover:text-paper sm:grid">
          →
        </span>
      </div>
    </Link>
  );
}
