import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: "Page not found — The World Word",
  robots: { index: false },
};

/** 404 in the site's own voice: a notebook sheet with the wrong word struck out. */
export default function NotFound() {
  return (
    <div>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        <section
          aria-labelledby="nf-title"
          className="relative overflow-hidden rounded-[6px] border border-rule bg-sheet shadow-[0_1px_0_#e3dccb,0_18px_40px_-24px_rgba(22,21,18,0.35)]"
        >
          <div aria-hidden="true" className="absolute inset-y-0 left-0 hidden w-14 border-r-2 border-ink/15 sm:block" />
          <div className="ruled px-5 pb-10 pt-6 sm:pl-[5.5rem] sm:pr-10">
            <p className="font-mono text-[13px] leading-8 text-muted">
              <span className="font-bold text-ink">Error 404</span> · this page isn&apos;t on the internet
            </p>

            <p
              aria-hidden="true"
              className="mt-6 select-none font-display text-[clamp(7rem,28vw,16rem)] font-black leading-none tracking-tight text-faint/60"
            >
              <del className="decoration-ink decoration-[0.06em]">404</del>
            </p>

            <h1 id="nf-title" className="mt-6 max-w-2xl font-display text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
              Wrong word. This page doesn&apos;t exist, but{" "}
              <span className="bg-[linear-gradient(180deg,transparent_55%,#FFD60A_55%,#FFD60A_92%,transparent_92%)]">one word</span>{" "}
              does.
            </h1>
            <p className="mt-3 max-w-xl text-muted">
              The link may be old, or the issue hasn&apos;t been bought yet. Every word that ever made it is in the archive.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-full bg-ink px-6 py-3.5 font-display text-base font-semibold text-paper transition hover:bg-black focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker"
              >
                See the word on top
              </Link>
              <Link
                href="/top"
                className="inline-flex items-center justify-center rounded-full bg-marker-soft px-6 py-3.5 font-display text-base font-semibold text-ink transition hover:bg-marker focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker"
              >
                Top words
              </Link>
              <Link
                href="/archive"
                className="inline-flex items-center justify-center rounded-full px-6 py-3.5 font-mono text-sm text-muted underline decoration-marker decoration-[3px] underline-offset-4 hover:text-ink"
              >
                Browse the archive
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
