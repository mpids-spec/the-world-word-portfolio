"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/price";
import { OVERLAY_SIZES, type OverlayOptions, type OverlayState } from "@/lib/overlay";

/**
 * The OBS overlay: a compact pill with "#N", the word and theworldword.com.
 * When a new issue is published the old word gets a yellow strike-through,
 * the new word slides in, and "+1 · next: $N+1" pops up for a few seconds.
 *
 * Sizes are fixed pixels per ?size=; a long word shrinks so the pill stays
 * within the recommended source width (OVERLAY_SIZES).
 */

const POLL_MS = 10_000;
const STRIKE_MS = 750;
const SWAP_MS = 550;
const POP_MS = 3200;

type Phase = "idle" | "strike" | "swap" | "pop";

export interface OverlayView {
  shown: OverlayState; // the word on screen (the new one once it slid in)
  leaving: OverlayState | null; // the old word while it is struck and slides out
  phase: Phase;
}

/** Drives the change animation; returns the view and a way to push a new state. */
export function useOverlayTransition(initial: OverlayState) {
  const [view, setView] = useState<OverlayView>({ shown: initial, leaving: null, phase: "idle" });
  const current = useRef(initial);
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const push = useCallback((next: OverlayState) => {
    const prev = current.current;
    if (next.number === prev.number && next.word === prev.word) return;
    current.current = next;
    clear();
    // Same issue changed (a moderator hid or restored it): just show it.
    if (next.number === prev.number) {
      setView({ shown: next, leaving: null, phase: "idle" });
      return;
    }
    // The very first word: nothing to strike, slide it in.
    if (prev.number === 0) {
      setView({ shown: next, leaving: null, phase: "swap" });
      timers.current.push(window.setTimeout(() => setView((v) => ({ ...v, phase: "pop" })), SWAP_MS));
      timers.current.push(window.setTimeout(() => setView((v) => ({ ...v, phase: "idle" })), SWAP_MS + POP_MS));
      return;
    }
    setView({ shown: prev, leaving: null, phase: "strike" });
    const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    later(STRIKE_MS, () => setView({ shown: next, leaving: prev, phase: "swap" }));
    later(STRIKE_MS + SWAP_MS, () => setView({ shown: next, leaving: null, phase: "pop" }));
    later(STRIKE_MS + SWAP_MS + POP_MS, () => setView({ shown: next, leaving: null, phase: "idle" }));
  }, []);

  /** Show a state at once, without the change animation. */
  const reset = useCallback((s: OverlayState) => {
    clear();
    current.current = s;
    setView({ shown: s, leaving: null, phase: "idle" });
  }, []);

  return { view, push, reset };
}

/** Polls /api/overlay every 10 s (and when the tab or network comes back). */
export function useLiveState(onState: (s: OverlayState) => void) {
  useEffect(() => {
    let stopped = false;
    const load = async () => {
      try {
        const res = await fetch("/api/overlay", { cache: "no-store" });
        if (!res.ok) return;
        const s = (await res.json()) as OverlayState;
        if (!stopped && typeof s.number === "number") onState(s);
      } catch {
        // offline for a moment: keep showing the last word
      }
    };
    const id = window.setInterval(load, POLL_MS);
    const wake = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", load);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", load);
    };
  }, [onState]);
}

/** The live overlay used by /overlay. */
export function LiveOverlay({ initial, options }: { initial: OverlayState; options: OverlayOptions }) {
  const { view, push } = useOverlayTransition(initial);
  useLiveState(push);
  return <OverlayPill view={view} options={options} live />;
}

function Caret({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 22" className={className}>
      <path d="M2 20 L10 3 L18 20" fill="none" stroke="#161512" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2 20 L10 3 L18 20" fill="none" stroke="#FFD60A" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Word({ state, struck, motion }: { state: OverlayState; struck?: boolean; motion?: "in" | "out" }) {
  const text = state.word ?? (state.number === 0 ? "nothing yet" : "removed");
  return (
    <span className={`ov-word${state.word ? "" : " ov-word-empty"}${motion ? ` ov-${motion}` : ""}`}>
      {text}
      {struck && <span aria-hidden="true" className="ov-strike" />}
    </span>
  );
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Fit-text: shrinks each word that would push the pill past the recommended
 * source width for its size (or the page width, if that is smaller).
 */
function useFitWords(pillRef: React.RefObject<HTMLDivElement>, size: OverlayOptions["size"], deps: unknown[]) {
  const fit = useCallback(() => {
    const pill = pillRef.current;
    const root = pill?.parentElement;
    const stack = pill?.querySelector<HTMLElement>(".ov-stack");
    if (!pill || !root || !stack) return;
    const words = Array.from(pill.querySelectorAll<HTMLElement>(".ov-word"));
    const caret = pill.querySelector<SVGElement>(".ov-caret");
    words.forEach((w) => (w.style.fontSize = ""));
    if (caret) caret.style.fontSize = "";
    const cs = getComputedStyle(root);
    const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const maxPill = Math.min(root.clientWidth, OVERLAY_SIZES[size].width) - pad;
    const avail = maxPill - (pill.offsetWidth - stack.offsetWidth);
    for (const w of words) {
      const natural = w.offsetWidth;
      if (natural > avail) w.style.fontSize = `${Math.max(0.2, (avail / natural) * 0.98).toFixed(4)}em`;
    }
    // The caret follows the size of the word on screen (the last one in the stack).
    if (caret) caret.style.fontSize = words.at(-1)?.style.fontSize ?? "";
  }, [pillRef, size]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useIsoLayoutEffect(fit, [fit, ...deps]);
  useEffect(() => {
    const fonts = document.fonts;
    fonts?.ready.then(fit);
    fonts?.addEventListener?.("loadingdone", fit);
    window.addEventListener("resize", fit);
    return () => {
      fonts?.removeEventListener?.("loadingdone", fit);
      window.removeEventListener("resize", fit);
    };
  }, [fit]);
}

/** Pure view of the pill; also used for the previews on /streamers. */
export function OverlayPill({ view, options, live = false }: { view: OverlayView; options: OverlayOptions; live?: boolean }) {
  const { shown, leaving, phase } = view;
  const next = formatPrice({ amount: shown.number + 1, currency: options.currency });
  const pillRef = useRef<HTMLDivElement>(null);
  useFitWords(pillRef, options.size, [shown.word, shown.number, leaving?.word, phase, options.showPrice, options.currency]);
  return (
    <div className={`ov-root ov-${options.theme} ov-size-${options.size}`}>
      <div ref={pillRef} className="ov-pill" {...(live ? { role: "status", "aria-live": "polite" as const } : {})}>
        <span className="ov-num">#{shown.number || "–"}</span>
        <span className="ov-main">
          <span className="ov-word-row">
            <span className="ov-stack">
              {leaving && <Word state={leaving} struck motion="out" />}
              <Word state={shown} struck={phase === "strike"} motion={phase === "swap" ? "in" : undefined} />
            </span>
            <Caret className="ov-caret" />
          </span>
          <span className="ov-domain">theworldword.com</span>
        </span>
        {options.showPrice && (
          <span className="ov-price">
            <span className="ov-price-label">Next word</span>
            <span className="ov-price-value">{next}</span>
          </span>
        )}
        {phase === "pop" && (
          <span className="ov-pop" aria-hidden="true">
            <b>+1</b> next: {next}
          </span>
        )}
      </div>
    </div>
  );
}
