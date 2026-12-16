import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FitWord } from "@/components/FitWord";
import { BuyerLink } from "@/components/BuyerLink";
import { ShareResult } from "@/components/ShareResult";
import { WordReceipt } from "@/components/WordReceipt";
import { getReceiptData } from "@/lib/receipt";
import { fitLen } from "@/lib/word-width";
import { Avatar, avatarVersion } from "@/components/Avatar";
import { CrownedWord } from "@/components/CrownedWord";
import { DiscussButton, DiscussionDrawer } from "@/components/Discussion";
import { countComments } from "@/lib/comments";
import { countViews } from "@/lib/views";
import { currentVoter, getLikeState } from "@/lib/likes";
import { LikeButton } from "@/components/LikeButton";
import { OnTopTimer } from "@/components/OnTopTimer";
import { ShareButtons } from "@/components/ShareButtons";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getIssue, linkDomain, siteUrl } from "@/lib/issues";
import { formatPrice, getPrice } from "@/lib/price";
import { getCountry } from "@/lib/country";
import { formatDate, formatDuration } from "@/lib/duration";

export const dynamic = "force-dynamic";

type Props = { params: { number: string } };

function parseNumber(raw: string): number | null {
  if (!/^\d{1,9}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 1 ? n : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const n = parseNumber(params.number);
  const data = n ? await getIssue(n) : null;
  if (!data) return { title: "Issue not found — The World Word" };
  const { issue } = data;
  const title = issue.hidden
    ? `Issue #${issue.id} — The World Word`
    : `“${issue.word}” — Issue #${issue.id} of The World Word`;
  const description = issue.hidden
    ? "This word was removed by a moderator."
    : `“${issue.word}” was the one word on the whole internet, signed ${issue.signature}.`;
  return {
    title,
    description,
    alternates: { canonical: `/issue/${issue.id}` },
    openGraph: { title, description, url: `/issue/${issue.id}`, siteName: "The World Word", type: "article" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function IssuePage({ params, searchParams }: Props & { searchParams?: { link?: string } }) {
  const n = parseNumber(params.number);
  const data = n ? await getIssue(n) : null;
  if (!data) notFound();

  const { issue, replaced_at, duration_ms, hasPrevious, hasNext } = data;
  const [commentCount, likes, views] = issue.hidden
    ? [0, { count: 0, liked: false }, 0]
    : await Promise.all([countComments(issue.id), getLikeState(issue.id, currentVoter()), countViews(issue.id)]);
  const onTop = !replaced_at;
  // A link flagged by Google Web Risk after purchase is no longer shown (/go/N refuses it too).
  const linkDisabled = !issue.hidden && !issue.link_hidden && !!issue.link && (!!issue.link_unsafe || searchParams?.link === "disabled");
  const domain = !issue.hidden && !issue.link_hidden && !linkDisabled ? linkDomain(issue.link) : null;
  const clicks = issue.click_count ?? 0;
  const url = `${siteUrl()}/issue/${issue.id}`;
  // A replaced word's till receipt (same numbers as its link preview image).
  const receipt = !onTop && !issue.hidden ? await getReceiptData(issue.id).catch(() => null) : null;
  const shareText = issue.hidden
    ? `Issue #${issue.id} of The World Word`
    : `“${issue.word}” was the one word on the whole internet. Issue #${issue.id}.`;

  return (
    <div>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        <nav aria-label="Issue navigation" className="flex items-center justify-between py-4 font-mono text-sm text-muted">
          {hasPrevious ? (
            <Link href={`/issue/${issue.id - 1}`} className="hover:text-ink">
              ← #{issue.id - 1}
            </Link>
          ) : (
            <span />
          )}
          <Link href="/archive" className="hover:text-ink">
            All issues
          </Link>
          {hasNext ? (
            <Link href={`/issue/${issue.id + 1}`} className="hover:text-ink">
              #{issue.id + 1} →
            </Link>
          ) : (
            <span />
          )}
        </nav>

        <article className="rounded-[6px] border border-rule bg-sheet px-5 py-8 shadow-[0_1px_0_#e3dccb,0_18px_40px_-24px_rgba(22,21,18,0.35)] sm:px-10 sm:py-10">
          <p className="font-mono text-[13px] text-muted">
            <span className="font-bold text-ink">Issue #{issue.id}</span> · paid {formatPrice({ amount: issue.amount, currency: issue.currency })}
            {onTop && <span className="ml-2 rounded-full bg-marker px-2 py-0.5 font-bold text-ink">on top now</span>}
            {views > 0 && (
              <span className="ml-2">
                · seen by <span className="font-bold text-ink tabular-nums">{views.toLocaleString("en-US")}</span>{" "}
                {views === 1 ? "person" : "people"}
              </span>
            )}
          </p>

          <div className="word-fit mt-6">
            <FitWord
              className="word font-display font-black text-ink"
              len={fitLen(issue.hidden ? "removed" : issue.word)}
            >
              {issue.hidden ? (
                <span className="text-faint">removed</span>
              ) : onTop ? (
                <CrownedWord word={issue.word} />
              ) : (
                issue.word
              )}
            </FitWord>
          </div>

          <p className="mt-6 flex flex-wrap items-center gap-x-3 font-mono text-sm leading-7 text-muted">
            {!issue.hidden && <Avatar issueId={issue.id} name={issue.signature} version={avatarVersion(issue)} size={48} eager />}
            {issue.hidden ? (
              "— removed by moderator"
            ) : (
              <>
                — signed{" "}
                <span title={issue.signature} className="min-w-0 max-w-full truncate font-bold text-ink">
                  {issue.signature}
                </span>
                {domain && issue.link && (
                  <>
                    <span aria-hidden="true">·</span>
                    <BuyerLink issueId={issue.id} domain={domain} clicks={clicks} />
                  </>
                )}
                {linkDisabled && <span className="italic text-faint">· This link was disabled</span>}
              </>
            )}
          </p>
          {!issue.hidden && onTop && (clicks > 0 || views > 0) && (
            <p className="mt-2 font-mono text-xs text-muted">
              {[
                clicks > 0 && `${clicks.toLocaleString("en-US")} ${clicks === 1 ? "click" : "clicks"}`,
                views > 0 && `${views.toLocaleString("en-US")} ${views === 1 ? "view" : "views"} while on top`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}

          {/* The word's till receipt once it has been replaced; its actions sit under it. */}
          {receipt && (
            <WordReceipt
              r={receipt}
              actions={
                <>
                  <ShareResult
                    url={url}
                    text={`"${issue.word}" was the one word on the whole internet for ${formatDuration(duration_ms)}, seen by ${views.toLocaleString("en-US")} ${views === 1 ? "person" : "people"}.`}
                  />
                  <DiscussButton initialCount={commentCount} className="h-12 whitespace-nowrap !px-3 !py-0 text-sm min-[400px]:!px-5 min-[400px]:text-base" />
                </>
              }
            />
          )}

          {/* The receipt already has the dates and time on top for a past word. */}
          {!receipt && (
            <dl className="mt-8 grid gap-px overflow-hidden rounded-[6px] border border-rule bg-rule sm:grid-cols-3">
              <Fact label="Published" value={formatDate(issue.published_at)} />
              <Fact
                label={onTop ? "On top for" : "Stayed on top"}
                value={onTop ? <OnTopTimer since={issue.published_at} bare /> : formatDuration(duration_ms)}
              />
              <Fact label="Replaced" value={replaced_at ? formatDate(replaced_at) : "Not yet"} />
            </dl>
          )}

          {/* The word on top (or a removed one) keeps its actions here; a past word has them in its result card. */}
          {(onTop || issue.hidden) && (
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {!issue.hidden && (
                <LikeButton issueId={issue.id} initialCount={likes.count} initialLiked={likes.liked} />
              )}
              {!issue.hidden && <DiscussButton initialCount={commentCount} />}
              <ShareButtons url={url} text={shareText} />
            </div>
          )}
        </article>

        {onTop && (
          <p className="mt-6 text-center text-muted">
            Want to replace it?{" "}
            <Link href="/" className="font-semibold text-ink underline decoration-marker decoration-[3px] underline-offset-4">
              Put your word for {formatPrice(getPrice(issue.id + 1, getCountry()))}
            </Link>
          </p>
        )}
      </main>
      <SiteFooter />
      {!issue.hidden && <DiscussionDrawer issueId={issue.id} word={issue.word} />}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="bg-paper px-5 py-4">
      <dt className="font-mono text-xs uppercase tracking-wider text-muted">{label}</dt>
      <dd className="mt-1 font-display text-lg font-bold tabular-nums text-ink">{value}</dd>
    </div>
  );
}
