import Link from "next/link";
import { Logo } from "./Logo";
import { CookieSettingsLink } from "./CookieNotice";
import { HeaderBuyPill, MobileBuyPill } from "./HeaderBuyPill";
import { getCountry } from "@/lib/country";
import { getNextIssueNumber } from "@/lib/pricing";
import { formatPrice, getPrice } from "@/lib/price";

/**
 * Site header (sticky). The "Put your word · $N" pill is always shown on other
 * pages; on the homepage it fades in once the word card's buy button is out of
 * view (HeaderBuyPill).
 */
export async function SiteHeader({
  priceLabel,
  onHome = false,
}: { priceLabel?: string; onHome?: boolean } = {}) {
  let label = priceLabel;
  if (!label) {
    try {
      label = formatPrice(getPrice(await getNextIssueNumber(), getCountry()));
    } catch {
      label = undefined; // header still renders if the database is unreachable
    }
  }

  return (
    <>
      {/* Sticky, so the homepage pill can appear once the card's own button scrolls away. */}
      <div className="sticky top-0 z-30 bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-4 sm:gap-3 sm:px-6 sm:py-5">
          <Logo />
          {/* Links and the CTA share one right-aligned group; a hidden CTA takes no space. */}
          <nav
            aria-label="Main"
            className="ml-auto flex items-center justify-end gap-4 max-sm:gap-2 font-mono text-xs text-muted sm:gap-5 sm:text-sm"
          >
            <Link href="/#how" className="hidden hover:text-ink sm:inline">
              How it works
            </Link>
            <Link href="/archive" className="hover:text-ink max-sm:rounded-full max-sm:border max-sm:border-rule max-sm:bg-sheet max-sm:px-3 max-sm:py-1.5 max-sm:text-ink">
              Archive
            </Link>
            <Link href="/top" className="hover:text-ink max-sm:rounded-full max-sm:border max-sm:border-rule max-sm:bg-sheet max-sm:px-3 max-sm:py-1.5 max-sm:text-ink">
              Top
            </Link>
            <Link href="/streamers" className="hidden whitespace-nowrap hover:text-ink lg:inline">
              For streamers
            </Link>
            {label && <HeaderBuyPill label={label} onHome={onHome} />}
          </nav>
        </header>
      </div>
      {/* Outside the blurred wrapper: backdrop-filter would pin a fixed child to it. */}
      {label && <MobileBuyPill label={label} onHome={onHome} />}
    </>
  );
}

export function SiteFooter() {
  return (
    <footer
      data-site-footer
      className="mx-auto mt-10 flex max-w-6xl flex-col gap-2 border-t border-rule px-4 py-8 font-mono text-xs text-muted max-sm:items-center max-sm:text-center sm:flex-row sm:justify-between sm:px-6"
    >
      <p>The World Word · one word for the whole internet</p>
      <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2 max-sm:mt-2 max-sm:justify-center max-sm:gap-2">
        <Link href="/archive" className="hover:text-ink max-sm:rounded-full max-sm:border max-sm:border-rule max-sm:bg-sheet max-sm:px-3 max-sm:py-2 max-sm:text-ink max-sm:active:bg-marker-soft">
          Archive
        </Link>
        <Link href="/top" className="hover:text-ink max-sm:rounded-full max-sm:border max-sm:border-rule max-sm:bg-sheet max-sm:px-3 max-sm:py-2 max-sm:text-ink max-sm:active:bg-marker-soft">
          Top words
        </Link>
        <Link href="/streamers" className="hover:text-ink max-sm:rounded-full max-sm:border max-sm:border-rule max-sm:bg-sheet max-sm:px-3 max-sm:py-2 max-sm:text-ink max-sm:active:bg-marker-soft">
          For streamers
        </Link>
        <Link href="/rules" className="hover:text-ink max-sm:rounded-full max-sm:border max-sm:border-rule max-sm:bg-sheet max-sm:px-3 max-sm:py-2 max-sm:text-ink max-sm:active:bg-marker-soft">
          Rules
        </Link>
        <Link href="/terms" className="hover:text-ink max-sm:rounded-full max-sm:border max-sm:border-rule max-sm:bg-sheet max-sm:px-3 max-sm:py-2 max-sm:text-ink max-sm:active:bg-marker-soft">
          Terms
        </Link>
        <Link href="/privacy" className="hover:text-ink max-sm:rounded-full max-sm:border max-sm:border-rule max-sm:bg-sheet max-sm:px-3 max-sm:py-2 max-sm:text-ink max-sm:active:bg-marker-soft">
          Privacy
        </Link>
        <Link href="/contact" className="hover:text-ink max-sm:rounded-full max-sm:border max-sm:border-rule max-sm:bg-sheet max-sm:px-3 max-sm:py-2 max-sm:text-ink max-sm:active:bg-marker-soft">
          Contact
        </Link>
        <CookieSettingsLink className="hover:text-ink max-sm:rounded-full max-sm:border max-sm:border-rule max-sm:bg-sheet max-sm:px-3 max-sm:py-2 max-sm:text-ink max-sm:active:bg-marker-soft" />
      </nav>
    </footer>
  );
}
