import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { StreamerTools } from "@/components/StreamerTools";
import { siteUrl } from "@/lib/issues";
import { OVERLAY_SIZES, type OverlaySize, type OverlayState } from "@/lib/overlay";
import { getOverlayState } from "@/lib/overlay-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "For streamers — The World Word",
  description:
    "Put the one word of the whole internet on your stream. A free OBS overlay that updates live when someone buys the next word.",
  alternates: { canonical: "/streamers" },
};

const SIZE_ROWS: { key: OverlaySize; name: string }[] = [
  { key: "s", name: "Small" },
  { key: "m", name: "Medium" },
  { key: "l", name: "Large" },
];

const STEPS: React.ReactNode[] = [
  "Copy your overlay URL above.",
  "In OBS, open Sources and click +.",
  "Choose Browser.",
  "Paste the URL.",
  <>
    Set the width and height for the size you picked:{" "}
    {SIZE_ROWS.map(({ key, name }, i) => (
      <Fragment key={key}>
        <span className="whitespace-nowrap">
          {name} <b className="font-mono text-base">{OVERLAY_SIZES[key].width} × {OVERLAY_SIZES[key].height}</b>
          {i < SIZE_ROWS.length - 1 ? "," : "."}
        </span>{" "}
      </Fragment>
    ))}
  </>,
];

export default async function StreamersPage() {
  let initial: OverlayState = { number: 0, word: null };
  try {
    initial = await getOverlayState();
  } catch (err) {
    console.error("[streamers]", err instanceof Error ? err.message : err);
  }

  return (
    <div>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        <div className="border-b-2 border-ink pb-6 pt-4">
          <h1 className="font-display text-5xl font-black tracking-tight sm:text-6xl">For streamers</h1>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink">
            Show your viewers the one word the whole internet is reading right now. Add a free overlay to OBS: it
            updates live, and when someone buys the next word your stream sees it happen.
          </p>
          <p className="mt-2 max-w-2xl text-muted">
            No account, no cookies, no tracking. Your chat can replace the word on{" "}
            <Link href="/" className="font-semibold text-ink underline decoration-marker decoration-[3px] underline-offset-4">
              theworldword.com
            </Link>
            .
          </p>
        </div>

        <div className="mt-8">
          <StreamerTools initial={initial} origin={siteUrl()} defaultCurrency="USD" />
        </div>

        <section aria-labelledby="obs" className="mt-12 max-w-2xl">
          <h2 id="obs" className="font-display text-2xl font-black tracking-tight">
            Add it to OBS
          </h2>
          <ol className="mt-4 space-y-3">
            {STEPS.map((s, i) => (
              <li key={i} className="flex gap-3 text-lg">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-marker font-mono text-sm font-bold text-ink">
                  {i + 1}
                </span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-muted">
            Sizes are for a 1080p canvas. The background is transparent, so the pill sits right on your scene, and long
            words shrink to fit. Want it bigger? Pick a larger size instead of stretching the source, so the text stays
            sharp. Streamlabs and other apps with a Browser source work the same way.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
