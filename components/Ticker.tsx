import Link from "next/link";
import type { Issue } from "@/lib/types";

/** Scrolling strip of past words. Pauses on hover; static with reduced motion. */
export function Ticker({ issues }: { issues: Issue[] }) {
  if (!issues.length) {
    return (
      <div className="border-y border-ink bg-ink px-4 py-3 text-center font-mono text-sm text-paper">
        Past words will scroll here. The archive starts with issue #1.
      </div>
    );
  }

  // Repeat short lists so one row is always wider than the screen.
  const items: Issue[] = [];
  while (items.length < 14) items.push(...issues);

  // Visual rows are hidden from assistive tech and keyboard; the sr-only list below is the accessible version.
  const row = (copy: number) => (
    <ul className="flex shrink-0 items-center" aria-hidden="true">
      {items.map((issue, i) => (
        <li key={`${copy}-${i}`} className="flex items-center whitespace-nowrap px-5 font-mono text-sm">
          <Link href={`/issue/${issue.id}`} tabIndex={-1} className="flex items-center hover:text-marker">
            <span className="font-bold text-marker">#{issue.id}</span>
            <span className="ml-2 font-display text-base font-bold text-paper">
              {issue.hidden ? <span className="font-mono text-sm font-normal italic text-paper/70">removed</span> : issue.word}
            </span>
          </Link>
          <svg aria-hidden="true" viewBox="0 0 20 22" className="ml-5 h-3 w-3">
            <path d="M2 20 L10 3 L18 20" fill="none" stroke="#FFD60A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </li>
      ))}
    </ul>
  );

  return (
    <section aria-label="Past words" className="group overflow-hidden border-y border-ink bg-ink py-3">
      <ul className="sr-only">
        {issues.map((issue) => (
          <li key={issue.id}>
            <Link href={`/issue/${issue.id}`}>
              Issue {issue.id}: {issue.hidden ? "removed by moderator" : issue.word}
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex w-max animate-ticker group-hover:[animation-play-state:paused]">
        {row(0)}
        {row(1)}
      </div>
    </section>
  );
}
