"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Animates the hand-over of the top word: the old word is struck through,
 * fades away, and the new one rises in. Renders its children (the big word)
 * unchanged, as direct children of .word-fit, plus a "ghost" of the old word
 * on top of them while the change plays.
 *
 * - Visitors with the page open: checks /api/overlay every 10 s and refreshes
 *   the page data when a new issue appears; the change then plays.
 * - The buyer coming back from Stripe (?checkout=success): if their word is
 *   already on top, the change from the previous word plays once.
 */
const POLL_MS = 10_000;
const STRIKE_MS = 650; // the yellow line runs through the old word
const STAGGER_MS = 80; // then its letters go one by one, from the first
const LETTER_MS = 380; // each letter's fade
const IN_MS = 700; // the new word rises in

/** How long the old word takes to leave: strike, then every letter in turn. */
const leaveMs = (letters: number) => STRIKE_MS + Math.max(letters - 1, 0) * STAGGER_MS + LETTER_MS;

type Ghost = { word: string; key: number };

export function WordStage({
  issueId,
  word,
  previousWord,
  children,
}: {
  issueId: number;
  word: string | null;
  previousWord: string | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const shown = useRef({ issueId, word });
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const ghostRef = useRef<HTMLSpanElement>(null);
  const timers = useRef<number[]>([]);
  // Read before PurchaseFlow cleans the address bar.
  const [returnedPaid] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("checkout") === "success",
  );

  const wordEl = () => document.getElementById("current-word");

  const play = useCallback((oldWord: string) => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    const real = wordEl();
    real?.classList.remove("stage-in");
    real?.classList.add("stage-hidden");
    setGhost({ word: oldWord, key: Date.now() });
    const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    const gone = leaveMs(Array.from(oldWord).length);
    // strike, letters go one by one, then the new word rises in
    later(gone - 100, () => {
      const el = wordEl();
      el?.classList.remove("stage-hidden");
      el?.classList.add("stage-in");
    });
    later(gone + 100, () => setGhost(null));
    later(gone + IN_MS + 200, () => wordEl()?.classList.remove("stage-in"));
  }, []);

  // A newer word arrived in the props (after a refresh): play the change.
  // Layout effect, so the new word is hidden before the first paint (no flash).
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = { issueId, word };
    if (issueId > before.issueId && before.word && word) play(before.word);
  }, [issueId, word, play]);

  // Dev server only: /?replay plays the change from the previous word, any time.
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !previousWord || !word) return;
    if (!new URLSearchParams(window.location.search).has("replay")) return;
    const t = window.setTimeout(() => play(previousWord), 800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The buyer, back from Stripe with their word already on top: play it once.
  useEffect(() => {
    if (!returnedPaid || !previousWord || !word) return;
    const key = `tww-played-${issueId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // private mode: just play
    }
    play(previousWord);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Everyone else: notice a new issue and fetch the new page data.
  useEffect(() => {
    let stop = false;
    const check = async () => {
      try {
        const res = await fetch("/api/overlay", { cache: "no-store" });
        if (!res.ok) return;
        const s = (await res.json()) as { number: number };
        if (!stop && s.number > shown.current.issueId) router.refresh();
      } catch {
        // offline for a moment
      }
    };
    const id = window.setInterval(check, POLL_MS);
    const wake = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", wake);
    return () => {
      stop = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [router]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  // Size and place the ghost over the real word: same font, fitted to the width.
  useLayoutEffect(() => {
    const g = ghostRef.current;
    const real = wordEl();
    const box = real?.parentElement;
    if (!g || !real || !box) return;
    const fs = parseFloat(getComputedStyle(real).fontSize);
    g.style.fontSize = `${fs}px`;
    g.style.left = `${real.offsetLeft}px`;
    const avail = real.clientWidth * 0.95;
    const natural = g.scrollWidth;
    if (natural > avail) g.style.fontSize = `${(fs * avail) / natural}px`;
    g.style.top = `${real.offsetTop + (real.offsetHeight - g.offsetHeight) / 2}px`;
  }, [ghost]);

  return (
    <>
      {children}
      {ghost && (
        <span
          key={ghost.key}
          ref={ghostRef}
          aria-hidden="true"
          className="stage-ghost"
          style={{
            ["--strike" as string]: `${STRIKE_MS}ms`,
            ["--stagger" as string]: `${STAGGER_MS}ms`,
            ["--letter" as string]: `${LETTER_MS}ms`,
            ["--eat" as string]: `${leaveMs(Array.from(ghost.word).length) - STRIKE_MS}ms`,
          }}
        >
          {Array.from(ghost.word).map((ch, i) => (
            <span key={i} className="stage-letter" style={{ ["--i" as string]: i }}>
              {ch}
            </span>
          ))}
          <span className="stage-strike" />
        </span>
      )}
    </>
  );
}
