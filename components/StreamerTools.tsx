"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { OverlayPill, useLiveState, useOverlayTransition } from "./Overlay";
import { OVERLAY_SIZES, overlayPath, type OverlayOptions, type OverlaySize, type OverlayState, type OverlayTheme } from "@/lib/overlay";
import type { Currency } from "@/lib/types";

const THEMES: OverlayTheme[] = ["light", "dark"];
const SIZES: OverlaySize[] = ["s", "m", "l"];
const SIZE_NAMES: Record<OverlaySize, string> = { s: "Small", m: "Medium", l: "Large" };
const DEMO_WORD = "Yourword";
/** One scale for the whole grid: the largest source must fit its column. */
const GRID_FIT = Math.max(...SIZES.map((s) => OVERLAY_SIZES[s].width));

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-mono text-xs uppercase tracking-wider text-muted">{label}</legend>
      <div className="inline-flex rounded-full border-2 border-ink bg-sheet p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`rounded-full px-4 py-1.5 font-display text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker ${
              value === o.value ? "bg-ink text-white" : "text-ink hover:bg-marker-soft"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * The browser source at its real size (OVERLAY_SIZES) on a transparent
 * checkerboard, scaled down to fit the column. With fitWidth, the scale is
 * chosen so a source that wide fits; previews sharing a fitWidth share one
 * scale, so their sizes compare truthfully.
 */
function Preview({
  size,
  fitWidth,
  children,
  caption,
}: {
  size: OverlaySize;
  fitWidth?: number;
  children: React.ReactNode;
  caption?: string;
}) {
  const { width, height } = OVERLAY_SIZES[size];
  const ref = fitWidth ?? width;
  const frame = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const update = () => setScale(Math.min(1, el.clientWidth / ref));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return (
    <figure ref={frame}>
      <div
        style={{ width: width * scale, height: height * scale, visibility: scale ? "visible" : "hidden" }}
        className="checkerboard relative max-w-full overflow-hidden rounded-lg border border-rule"
      >
        <div
          style={{ width, height, transform: `scale(${scale})` }}
          className="absolute left-0 top-0 origin-top-left"
        >
          {children}
        </div>
      </div>
      <figcaption className="mt-1.5 font-mono text-xs text-muted">
        {caption ? `${caption} · ` : ""}
        {width} × {height}
      </figcaption>
    </figure>
  );
}

export function StreamerTools({
  initial,
  origin,
  defaultCurrency,
}: {
  initial: OverlayState;
  origin: string;
  defaultCurrency: Currency;
}) {
  const [opts, setOpts] = useState<OverlayOptions>({ theme: "light", size: "m", showPrice: false, currency: defaultCurrency });
  const [copied, setCopied] = useState(false);
  const [demo, setDemo] = useState(false);
  const live = useRef(initial);
  const demoTimer = useRef<number>();
  const { view, push, reset } = useOverlayTransition(initial);

  useEffect(() => () => window.clearTimeout(demoTimer.current), []);

  const onLive = useCallback(
    (s: OverlayState) => {
      live.current = s;
      if (!demo) push(s);
    },
    [demo, push],
  );
  useLiveState(onLive);

  const playDemo = () => {
    window.clearTimeout(demoTimer.current);
    const now = live.current;
    reset(now);
    setDemo(true);
    // Let the reset paint, then publish a pretend next word.
    window.setTimeout(() => push({ number: now.number + 1, word: DEMO_WORD }), 60);
    demoTimer.current = window.setTimeout(() => {
      reset(live.current);
      setDemo(false);
    }, 6500);
  };

  // Always the production origin (NEXT_PUBLIC_SITE_URL), even when this page is opened elsewhere.
  const url = `${origin}${overlayPath(opts)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const field = document.getElementById("overlay-url") as HTMLInputElement | null;
      field?.select();
      document.execCommand("copy");
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const set = <K extends keyof OverlayOptions>(k: K, v: OverlayOptions[K]) => setOpts((o) => ({ ...o, [k]: v }));

  return (
    <div className="space-y-10">
      <section aria-labelledby="build" className="rounded-xl border border-rule bg-sheet p-5 sm:p-7">
        <h2 id="build" className="font-display text-2xl font-black tracking-tight">
          Build your overlay
        </h2>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-5">
          <Segmented
            label="Theme"
            value={opts.theme}
            options={THEMES.map((t) => ({ value: t, label: t === "light" ? "Light" : "Dark" }))}
            onChange={(v) => set("theme", v)}
          />
          <Segmented
            label="Size"
            value={opts.size}
            options={SIZES.map((s) => ({ value: s, label: SIZE_NAMES[s] }))}
            onChange={(v) => set("size", v)}
          />
          <Segmented
            label="Next price"
            value={opts.showPrice ? "on" : "off"}
            options={[
              { value: "off", label: "Hide" },
              { value: "on", label: "Show" },
            ]}
            onChange={(v) => set("showPrice", v === "on")}
          />
        </div>

        <div className="mt-6">
          <Preview size={opts.size}>
            <OverlayPill view={view} options={opts} live />
          </Preview>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <label htmlFor="overlay-url" className="sr-only">
            Overlay URL
          </label>
          <input
            id="overlay-url"
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 rounded-full border-2 border-ink bg-white px-4 py-2.5 font-mono text-sm text-ink"
          />
          <button
            type="button"
            onClick={copy}
            className="shrink-0 rounded-full bg-ink px-6 py-2.5 font-display font-semibold text-white focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker"
          >
            {copied ? "Copied ✓" : "Copy URL"}
          </button>
        </div>
        <span aria-live="polite" className="sr-only">
          {copied ? "Overlay URL copied" : ""}
        </span>
      </section>

      <section aria-labelledby="all">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="all" className="font-display text-2xl font-black tracking-tight">
              Every theme and size
            </h2>
            <p className="mt-1 text-muted">Live: these change the moment someone buys the next word.</p>
          </div>
          <button
            type="button"
            onClick={playDemo}
            disabled={demo}
            className="rounded-full bg-marker px-5 py-2 font-display font-semibold text-ink disabled:opacity-60 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {demo ? "Playing…" : "▶ Show a word change"}
          </button>
        </div>
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          {THEMES.map((theme) => (
            <div key={theme} className="space-y-4">
              {SIZES.map((size) => (
                <Preview key={size} size={size} fitWidth={GRID_FIT} caption={`theme=${theme} · size=${size}`}>
                  <OverlayPill view={view} options={{ ...opts, theme, size }} />
                </Preview>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
