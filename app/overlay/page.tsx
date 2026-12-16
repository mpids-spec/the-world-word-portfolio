import type { Metadata } from "next";
import { LiveOverlay } from "@/components/Overlay";
import { parseOverlayOptions, type OverlayState } from "@/lib/overlay";
import { getOverlayState } from "@/lib/overlay-data";

export const metadata: Metadata = {
  title: "The World Word — overlay",
  robots: { index: false, follow: false },
};

/**
 * OBS browser source: the current word as a pill on a transparent page.
 * Options: ?theme=light|dark  ?size=s|m|l  ?show=price
 */
export default async function OverlayPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const options = parseOverlayOptions(searchParams);
  let initial: OverlayState = { number: 0, word: null };
  try {
    initial = await getOverlayState();
  } catch (err) {
    // The pill still renders; the next poll fills it in.
    console.error("[overlay]", err instanceof Error ? err.message : err);
  }
  return (
    <main className="ov-page">
      <LiveOverlay initial={initial} options={options} />
    </main>
  );
}
