import Link from "next/link";
import { Crown } from "./Crown";
import { formatDuration } from "@/lib/duration";
import { formatPrice } from "@/lib/price";
import type { LatestEntry } from "@/lib/latest";

const sectionClass = "mx-auto max-w-6xl px-4 py-10 sm:px-6";
const titleClass = "font-display text-3xl font-extrabold tracking-tight sm:text-4xl";

function ClockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}
function EyeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function ChatIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M4 5h16v11H9l-5 4z" />
    </svg>
  );
}

/** The last issues as a compact list, newest first. Hidden when there are none. */
export function LatestWords({ entries }: { entries: LatestEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <section aria-labelledby="latest-title" className={sectionClass}>
      <h2 id="latest-title" className={titleClass}>
        Latest words
      </h2>
      <ol className="mt-6 divide-y divide-rule overflow-hidden rounded-[6px] border border-rule bg-sheet">
        {entries.map((e) => (
          <li key={e.id}>
            <Link
              href={`/issue/${e.id}`}
              className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 transition hover:bg-white focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-marker sm:grid-cols-[3.5rem_minmax(0,1fr)_auto_auto] sm:px-5"
            >
              <span className="font-mono text-sm font-bold tabular-nums text-muted">#{e.id}</span>

              <span className="min-w-0">
                <span className="flex min-w-0 items-center gap-2">
                  <span className={`truncate font-display text-lg font-black leading-tight ${e.hidden ? "text-faint" : "text-ink"}`}>
                    {e.hidden ? "removed" : e.word}
                  </span>
                  {e.is_current && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-marker px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-ink">
                      <Crown className="h-auto w-3.5" />
                      Now
                    </span>
                  )}
                </span>
                <span className="block truncate font-mono text-xs text-muted">{e.hidden ? "—" : e.signature}</span>
                {/* Phones: stats under the signature */}
                <Stats e={e} className="mt-1 sm:hidden" />
              </span>

              <Stats e={e} className="hidden sm:flex" />

              <span className="justify-self-end rounded-full bg-paper px-2.5 py-1 font-display text-sm font-bold tabular-nums text-ink">
                <span className="sr-only">Paid </span>
                {formatPrice({ amount: e.amount, currency: e.currency })}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-4">
        <Link href="/archive" className="font-display text-sm font-semibold text-ink underline decoration-marker decoration-[3px] underline-offset-4 hover:bg-marker-soft">
          See the full archive <span aria-hidden="true">→</span>
        </Link>
      </p>
    </section>
  );
}

function Stats({ e, className }: { e: LatestEntry; className: string }) {
  return (
    <span className={`flex items-center gap-3 font-mono text-xs tabular-nums text-muted ${className}`}>
      <span className="inline-flex items-center gap-1" title="Time on top">
        <ClockIcon />
        <span className="sr-only">{e.is_current ? "On top for " : "Was on top for "}</span>
        {formatDuration(e.duration_ms)}
      </span>
      <span className="inline-flex items-center gap-1" title="People who saw it on top">
        <EyeIcon />
        {e.views.toLocaleString("en-US")}
        <span className="sr-only">{e.views === 1 ? " view" : " views"}</span>
      </span>
      <span className="inline-flex items-center gap-1" title="Messages">
        <ChatIcon />
        {e.comments.toLocaleString("en-US")}
        <span className="sr-only">{e.comments === 1 ? " message" : " messages"}</span>
      </span>
    </span>
  );
}

/** Three short points on what happens to a word after it is replaced. */
export function ArchivePoints() {
  const points = [
    ["Its own page", "Every issue keeps a permanent page with the word, the signature, the link and how long it stayed on top."],
    ["A share image", "Each page comes with its own card image, so a link to your word looks right on X, Threads and in chats."],
    ["The discussion", "The messages people left while your word was on top stay with it, for anyone to read later."],
  ];
  return (
    <section aria-labelledby="archive-title" className={sectionClass}>
      <h2 id="archive-title" className={titleClass}>
        Every word stays in the archive
      </h2>
      <ul className="mt-8 grid gap-6 sm:grid-cols-3">
        {points.map(([title, body]) => (
          <li key={title} className="border-t-2 border-ink pt-4">
            <h3 className="font-display text-xl font-bold">{title}</h3>
            <p className="mt-2 leading-relaxed text-muted">{body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** FAQ accordion. The phone buy pill hides while it is on screen (data-hide-buy-pill). */
export function Faq({ contactEmail }: { contactEmail: string }) {
  const items: [string, React.ReactNode][] = [
    ["How long will my word stay on top?", "Until someone buys the next issue. That can be minutes or weeks."],
    [
      "What if two people try to buy at the same time?",
      "The first to start payment gets the issue. Others wait in line and pay the next price.",
    ],
    [
      "Which words are not allowed?",
      <>
        See the{" "}
        <Link href="/rules" className="text-ink underline underline-offset-2 hover:decoration-marker">
          Rules
        </Link>
        : no slurs, hate, sexual content, other people&apos;s private info, scams. Breaking the rules means removal without refund.
      </>,
    ],
    [
      "What if I paid but my word didn't appear?",
      <>
        Late payments are refunded automatically in full. Otherwise email{" "}
        <a href={`mailto:${contactEmail}`} className="text-ink underline underline-offset-2 hover:decoration-marker">
          {contactEmail}
        </a>
        .
      </>,
    ],
    [
      "What exactly am I buying?",
      "A spot on the homepage until the next issue, plus a permanent page in the archive. You don't buy the word itself.",
    ],
    [
      "Why does the price go up?",
      "Issue #N always costs N dollars, for everyone. Each move costs a little more than the last.",
    ],
  ];
  return (
    <section id="faq" data-hide-buy-pill aria-labelledby="faq-title" className={`${sectionClass} scroll-mt-20`}>
      <h2 id="faq-title" className={titleClass}>
        FAQ
      </h2>
      <div className="mt-6 divide-y divide-rule border-y border-rule">
        {items.map(([q, a]) => (
          <details key={q} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-display text-lg font-bold text-ink marker:hidden focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker [&::-webkit-details-marker]:hidden">
              {q}
              <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-ink font-mono text-base leading-none transition group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="max-w-2xl pb-5 leading-relaxed text-muted">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
