import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { FitLine, FitWord } from "@/components/FitWord";
import { WordStage } from "@/components/WordStage";
import { BuyerLink } from "@/components/BuyerLink";
import { fitLen } from "@/lib/word-width";
import { Avatar, avatarVersion } from "@/components/Avatar";
import { CrownedWord } from "@/components/CrownedWord";
import { OnTopTimer } from "@/components/OnTopTimer";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { PutWordButton } from "@/components/PutWordButton";
import { PurchaseFlow } from "@/components/PurchaseFlow";
import { Ticker } from "@/components/Ticker";
import { getCountry } from "@/lib/country";
import { getHomeData, linkDomain, siteUrl } from "@/lib/issues";
import { currentVoter, getLikeState } from "@/lib/likes";
import { LikeButton } from "@/components/LikeButton";
import { ShareChips } from "@/components/ShareChips";
import { countComments } from "@/lib/comments";
import { getLeaderboard } from "@/lib/leaderboard";
import { TopWords } from "@/components/TopWords";
import { Faq, LatestWords } from "@/components/HomeSections";
import { getLatestWords } from "@/lib/latest";
import { CONTACT_EMAIL } from "@/lib/site-config";
import { OnlineNow } from "@/components/OnlineNow";
import { recordView } from "@/lib/views";
import { DiscussButton, DiscussionDrawer } from "@/components/Discussion";
import { formatPrice, getPrice } from "@/lib/price";
import { getClientIp, hashIp } from "@/lib/ip";
import { recordVisit } from "@/lib/visits";

export const dynamic = "force-dynamic";
import { getNextIssueNumber } from "@/lib/pricing";

const TITLE = "The World Word — one word for the whole internet";

/**
 * Description follows the live price: "Issue #N costs $N" for the visitor's
 * price ($N for everyone). Rendered per request like the page itself.
 */
export async function generateMetadata(): Promise<Metadata> {
  let description = "One word for the whole internet. Anyone can replace it.";
  try {
    const next = await getNextIssueNumber();
    description = `One word for the whole internet. Issue #${next} costs ${formatPrice(getPrice(next, getCountry()))}. Anyone can replace it.`;
  } catch {
    /* database unreachable: keep the generic line */
  }
  return {
    description,
    alternates: { canonical: "/" },
    openGraph: { type: "website", siteName: "The World Word", title: TITLE, description, url: "/", locale: "en_US" },
    twitter: { card: "summary_large_image", title: TITLE, description },
  };
}


export default async function HomePage() {
  const country = getCountry();
  const visitorHash = hashIp(getClientIp(headers()));
  // The visit is still recorded (daily unique visitors, kept 30 days) but no longer shown.
  const [{ current, previous, recent, nextIssueNumber }] = await Promise.all([getHomeData(), recordVisit(visitorHash)]);

  const price = getPrice(nextIssueNumber, country);
  const priceLabel = formatPrice(price);
  const afterLabel = formatPrice(getPrice(nextIssueNumber + 1, country));
  const issueNumber = current?.id ?? 1;
  const domain = current && !current.hidden && !current.link_hidden && !current.link_unsafe ? linkDomain(current.link) : null;
  // The word on top, when it is visible (not removed by a moderator).
  const liveWord = current && !current.hidden ? current : null;
  // Count this visitor as having seen the word on top, then rank (so the new view is included).
  const views = liveWord ? await recordView(liveWord.id, visitorHash) : null;
  // Rendered per request (force-dynamic), so the lists update with each new issue like the hero.
  const [commentCount, likes, topWords, latest] = await Promise.all([
    liveWord ? countComments(liveWord.id) : 0,
    liveWord ? getLikeState(liveWord.id, currentVoter()) : { count: 0, liked: false },
    getLeaderboard(3).catch(() => []),
    current ? getLatestWords(10).catch(() => []) : [],
  ]);

  const displayWord = current ? (current.hidden ? null : current.word) : null;

  return (
    <div>
      <SiteHeader priceLabel={priceLabel} onHome />

      <main>
        {/* Hero: manuscript sheet */}
        <section aria-labelledby="current-word" className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
          <div className="relative overflow-hidden rounded-[6px] border border-rule bg-sheet shadow-[0_1px_0_#e3dccb,0_18px_40px_-24px_rgba(22,21,18,0.35)]">
            {/* Notebook margin: each word's line carries its issue number (see <MarginNo>) */}
            <div aria-hidden="true" className="absolute inset-y-0 left-0 hidden w-14 border-r-2 border-ink/15 sm:block" />

            <div className="ruled px-5 pb-4 pt-6 sm:pl-[5.5rem] sm:pr-10 md:pb-8">
              {/* Phones: the replaced word first, then this issue's line, then the word itself (top to bottom in time). */}
              <div className="flex flex-col">
              {/* Meta line */}
              {/* Phones (< 480px): one line, "Issue #N" left, status + online right. */}
              <div className="order-2 flex items-center justify-between gap-2 font-mono text-[13px] leading-8 text-muted min-[480px]:flex-col min-[480px]:items-start min-[480px]:gap-1 sm:order-1 sm:mt-0 sm:flex-row sm:items-center sm:justify-between">
                <p className="whitespace-nowrap">
                  {current ? (
                    <Link href={`/issue/${current.id}`} className="font-bold text-ink underline-offset-4 hover:underline">
                      {/* The narrowest phones: just "#N", so the stats still fit on the line. */}
                      <span className="sr-only min-[360px]:not-sr-only">Issue </span>#{issueNumber}
                    </Link>
                  ) : (
                    <span className="font-bold text-ink">
                      <span className="sr-only min-[360px]:not-sr-only">Issue </span>#{issueNumber}
                    </span>
                  )}
                  {/* The tagline only where the meta line has room for it next to the stats. */}
                  <span className="hidden min-[480px]:inline sm:hidden lg:inline"> · one word for the whole internet</span>
                </p>
                <p className="flex items-center gap-x-1.5 whitespace-nowrap min-[480px]:gap-x-3">
                  {current ? <OnTopTimer since={current.published_at} /> : <span>Not taken yet</span>}
                  {views != null && views > 0 && (
                    <span className="inline-flex items-center gap-1" title="People who saw this word">
                      <span aria-hidden="true" className="mr-0.5 min-[480px]:hidden">
                        ·
                      </span>
                      <EyeIcon />
                      <span className="tabular-nums">{views.toLocaleString("en-US")}</span>
                      <span className="sr-only">{views === 1 ? "view" : "views"}</span>
                    </span>
                  )}
                  <OnlineNow phoneDot />
                </p>
              </div>

              {/* Previous word, struck through */}
              <p className="relative order-1 h-8 font-mono text-sm leading-8 text-faint sm:order-2 sm:mt-2">
                {previous ? (
                  <>
                    <MarginNo n={previous.id} tone="past" />
                    <Link href={`/issue/${previous.id}`} className="hover:text-ink">
                      <span className="sr-only">Previous word, issue {previous.id}: </span>
                      <span aria-hidden="true" className="mr-2 font-bold text-ink/70 sm:hidden">
                        #{previous.id}
                      </span>
                      <del className="strike-in font-display text-lg font-semibold text-ink">
                        {previous.hidden ? "removed" : previous.word}
                      </del>
                    </Link>
                  </>
                ) : (
                  <span>&nbsp;</span>
                )}
              </p>
              </div>

              {/* Current word: centred with one ruled line of space above and below */}
              <div className="word-fit relative flex flex-col justify-center py-8 max-md:pb-2">
                <MarginNo n={current?.id ?? nextIssueNumber} tone="current" />
                {/* The hand-over animation when a new word is bought (strike, fade, new word in) */}
                <WordStage issueId={current?.id ?? 0} word={displayWord} previousWord={previous && !previous.hidden ? previous.word : null}>
                  <FitWord
                    id="current-word"
                    className="word font-display font-black text-ink"
                    fillPhone
                    // The placeholder's caret takes about one letter of width.
                    len={fitLen(displayWord ?? (current ? "removed" : "yours."))}
                  >
                    {displayWord ? (
                      <CrownedWord word={displayWord} />
                    ) : current ? (
                      <span className="text-faint">removed</span>
                    ) : (
                      <>
                        <span className="text-[#6b6b6b]">yours</span>
                        <span aria-hidden="true" className="caret-blink">
                          ‸
                        </span>
                      </>
                    )}
                  </FitWord>
                </WordStage>
              </div>

              {/* Removed / empty: a single signature line */}
              {!liveWord && (
                <p className="font-mono text-sm leading-[1.4] text-muted [text-wrap:balance] min-[480px]:leading-8">
                  {current ? "— removed by moderator" : "— nobody has signed the internet yet"}
                </p>
              )}

              {/* Concept line (phones: below the card, under Discuss / Put your word) */}
              <p className="relative mt-1 max-w-2xl font-display text-lg leading-8 text-ink max-md:hidden">
                {current && <MarginNo n={nextIssueNumber} tone="next" />}
                Anyone can replace this word. Issue #{nextIssueNumber} costs{" "}
                <span className="marker font-semibold">{priceLabel}</span>, and the price goes up by one every time.
              </p>

              {liveWord ? (
                /* Who signed it: [avatar + history] [signature, link] [like], then the share row */
                <div className="mt-6 border-t border-ink/15 pt-3 max-md:mt-0 sm:pt-4">
                  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 sm:gap-x-4">
                    <div className="flex flex-col items-center gap-1.5">
                      <Avatar
                        issueId={liveWord.id}
                        name={liveWord.signature}
                        version={avatarVersion(liveWord)}
                        size={64}
                        eager
                        className="!h-14 !w-14 sm:!h-16 sm:!w-16"
                      />
                      <Link
                        href={`/issue/${liveWord.id}`}
                        className="text-center font-mono text-[11px] leading-tight text-ink underline decoration-dotted underline-offset-2 hover:decoration-solid"
                      >
                        Word
                        <br />
                        history
                      </Link>
                    </div>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <FitLine
                        text={liveWord.signature}
                        className="font-display text-lg font-bold leading-tight text-ink sm:text-[22px]"
                        smallClassName="font-display text-base font-bold leading-tight text-ink sm:text-lg"
                      >
                        <span className="sr-only">Signed by </span>
                      </FitLine>
                      {domain && liveWord.link && (
                        <>
                          <BuyerLink
                            issueId={liveWord.id}
                            domain={domain}
                            clicks={liveWord.click_count}
                            className="self-start"
                            linkClassName="font-mono text-base"
                          />
                          <p className="font-mono text-[11px] leading-tight text-faint">link added by the buyer</p>
                        </>
                      )}
                    </div>
                    <LikeButton
                      issueId={liveWord.id}
                      initialCount={likes.count}
                      initialLiked={likes.liked}
                      className="self-center justify-self-end"
                    />
                  </div>
                  <div className="mt-3 sm:pl-[calc(4rem+1rem)]">
                    <ShareChips url={`${siteUrl()}/issue/${liveWord.id}`} text={`“${liveWord.word}” is the one word on the whole internet right now.`} />
                  </div>
                  <div className="mt-4 hidden gap-3 md:flex">
                    <DiscussButton initialCount={commentCount} className="flex-1" />
                    <PutWordButton hero priceLabel={priceLabel} />
                  </div>
                </div>
              ) : (
                <div className="mt-4 hidden md:block">
                  <PutWordButton hero priceLabel={priceLabel} />
                </div>
              )}
            </div>

            {/* Phone: Discuss | Put your word as a split bar along the bottom of the card */}
            <div id="hero-cta-bar" className={`grid border-t border-rule md:hidden ${liveWord ? "grid-cols-2" : "grid-cols-1"}`}>
              {/* Narrow phones (< 360px): a size smaller so "Put your word · $54" fits its half. */}
              {liveWord && <DiscussButton initialCount={commentCount} className="w-full !rounded-none !py-4 max-[359px]:!px-2 max-[359px]:!text-sm" />}
              <PutWordButton hero priceLabel={priceLabel} className="w-full !rounded-none !py-4 max-[359px]:!gap-1 max-[359px]:!px-2 max-[359px]:!text-sm" />
            </div>
          </div>

          {/* Phones: how it works in one line, as its own plate under the card */}
          <p className="mt-3 flex items-start gap-3 rounded-[6px] border border-rule bg-sheet px-4 py-3 text-[15px] leading-snug text-ink md:hidden">
            <span aria-hidden="true" className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-marker font-mono text-[11px] font-bold">
              ?
            </span>
            <span>
              Anyone can replace this word. Issue #{nextIssueNumber} costs <span className="marker font-semibold">{priceLabel}</span>, and
              the price goes up by one every time.
            </span>
          </p>
        </section>

        {recent.length > 0 && <Ticker issues={recent} />}

        <TopWords entries={topWords} />

        {/* Stats */}
        <section aria-label="Stats" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          {/* Three cells: always one row of three equal columns, phones included */}
          <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-[6px] border border-rule bg-rule">
            <Stat label="Issues" value={(current?.id ?? 0).toLocaleString("en-US")} />
            <Stat label="Your word" value={priceLabel} highlight />
            <Stat label="After you" value={afterLabel} />
          </dl>
        </section>

        {/* How it works: three short steps (the prices are in the stats just above) */}
        <section id="how" aria-labelledby="how-title" className="mx-auto max-w-6xl scroll-mt-6 px-4 py-10 sm:px-6">
          <h2 id="how-title" className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            How it works
          </h2>
          <ol className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              ["Write one word", "2–24 English letters. Sign it, add a link if you like."],
              [`Pay ${priceLabel}`, "Issue #N costs N dollars. Every next word costs one more."],
              ["Stay on top", "Until someone buys the next word. Then it stays in the archive for good."],
            ].map(([title, body], i) => (
              <li key={title} className="flex gap-4 rounded-[6px] border border-rule bg-sheet p-4 sm:flex-col sm:gap-2 sm:p-5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-marker font-mono text-sm font-bold text-ink">
                  {i + 1}
                </span>
                <span>
                  <span className="block font-display text-lg font-bold leading-tight">{title}</span>
                  <span className="mt-1 block leading-snug text-muted">{body}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <LatestWords entries={latest} />
        <Faq contactEmail={CONTACT_EMAIL} />
      </main>

      <SiteFooter />

      <PurchaseFlow
        nextIssueNumber={nextIssueNumber}
        priceLabel={priceLabel}
        currentWord={current && !current.hidden ? current.word : null}
      />
      {current && !current.hidden && <DiscussionDrawer issueId={current.id} word={current.word} />}
    </div>
  );
}

/**
 * Issue number in the notebook margin, on the line of its word.
 * past = previous word, current = the word on top, next = the line waiting for you.
 * Desktop only (the margin is hidden on phones, where the number is shown inline).
 */
function MarginNo({ n, tone }: { n: number; tone: "past" | "current" | "next" }) {
  const styles = {
    past: "text-sm font-bold text-ink/70",
    current: "text-2xl font-black text-ink",
    next: "text-sm font-bold text-ink [&>span]:bg-marker [&>span]:px-1.5 [&>span]:py-0.5 [&>span]:rounded-sm",
  }[tone];
  return (
    <span
      aria-hidden="true"
      className={`absolute -left-[5.5rem] top-1/2 hidden w-14 -translate-y-1/2 select-none pr-2.5 text-right font-mono tabular-nums leading-none sm:block ${styles}`}
    >
      <span>{n}</span>
    </span>
  );
}

function Stat({
  label,
  value,
  highlight = false,
  className = "",
}: {
  label: string;
  value: string;
  highlight?: boolean;
  className?: string;
}) {
  return (
    <div className={`min-w-0 px-3 py-4 min-[480px]:px-5 min-[480px]:py-5 ${highlight ? "bg-marker-soft" : "bg-sheet"} ${className}`}>
      <dt className="truncate font-mono text-[10px] uppercase tracking-wider text-muted min-[480px]:text-xs">{label}</dt>
      <dd className="mt-1 truncate font-display text-2xl font-extrabold tabular-nums tracking-tight text-ink min-[480px]:text-3xl">
        {value}
      </dd>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
