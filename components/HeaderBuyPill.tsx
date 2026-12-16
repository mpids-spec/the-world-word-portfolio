"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { OPEN_PURCHASE_EVENT, PURCHASE_STATE_EVENT } from "./PutWordButton";

const pillClass =
  "items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-4 py-1.5 font-display text-sm font-semibold text-paper transition hover:bg-black focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker";

const openPurchase = () => window.dispatchEvent(new Event(OPEN_PURCHASE_EVENT));

/**
 * True once every homepage hero buy button ([data-hero-buy]) is out of view.
 * `topMargin` counts the strip under the sticky header as off-screen.
 * Off the homepage there is no hero button, so it is always true.
 */
function useHeroOffscreen(onHome: boolean, topMargin: number) {
  const [off, setOff] = useState(!onHome);
  useEffect(() => {
    if (!onHome) return;
    const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-hero-buy]"));
    if (!targets.length || typeof IntersectionObserver === "undefined") {
      setOff(true);
      return;
    }
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          // A display:none button (other breakpoint) never intersects.
          if (e.isIntersecting) visible.add(e.target);
          else visible.delete(e.target);
        }
        setOff(visible.size === 0);
      },
      { rootMargin: `-${topMargin}px 0px 0px 0px` },
    );
    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, [onHome, topMargin]);
  return off;
}

/**
 * Header "Put your word · $N" pill, desktop/tablet only (>= 640px; phones get
 * MobileBuyPill instead). Other pages: always shown, links to /?buy=1.
 * Homepage: not rendered at all (no reserved space) while the hero buy button
 * is on screen; fades in once it scrolls away.
 */
export function HeaderBuyPill({ label, onHome }: { label: string; onHome: boolean }) {
  const show = useHeroOffscreen(onHome, 64);
  const name = `Put your word · ${label}`;
  const content = (
    <>
      Put your word <span className="opacity-60">·</span> <span className="tabular-nums">{label}</span>
    </>
  );

  if (!onHome) {
    return (
      <Link href="/?buy=1" aria-label={name} className={`hidden sm:inline-flex ${pillClass}`}>
        {content}
      </Link>
    );
  }
  if (!show) return null;
  return (
    <button type="button" aria-label={name} onClick={openPurchase} className={`hidden animate-fade-in sm:inline-flex ${pillClass}`}>
      {content}
    </button>
  );
}

/**
 * Phones (< 640px): floating black pill, 16px from the sides, above the
 * safe area. Homepage: slides up once the hero buy button is out of view;
 * hidden while the hero button is visible, the purchase dialog is open, or
 * the FAQ ([data-hide-buy-pill]) or footer is on screen. Other pages: shown
 * except at the footer, links to /?buy=1. Floats over content, so no page
 * padding is added.
 */
export function MobileBuyPill({ label, onHome }: { label: string; onHome: boolean }) {
  const heroOff = useHeroOffscreen(onHome, 0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [blockerVisible, setBlockerVisible] = useState(false);
  const [phone, setPhone] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639.98px)");
    const sync = () => setPhone(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const onState = (e: Event) => setDialogOpen(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener(PURCHASE_STATE_EVENT, onState);
    return () => window.removeEventListener(PURCHASE_STATE_EVENT, onState);
  }, []);

  useEffect(() => {
    const blockers = Array.from(document.querySelectorAll("[data-site-footer], [data-hide-buy-pill]"));
    if (!blockers.length || typeof IntersectionObserver === "undefined") return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target);
        else visible.delete(e.target);
      }
      setBlockerVisible(visible.size > 0);
    });
    blockers.forEach((b) => observer.observe(b));
    return () => observer.disconnect();
  }, []);

  if (!(phone && heroOff && !dialogOpen && !blockerVisible)) return null;
  const pillClass =
    "fixed inset-x-4 bottom-[calc(14px+env(safe-area-inset-bottom))] z-40 flex h-[52px] animate-pill-in items-center justify-center gap-2 rounded-full bg-ink font-display text-base font-semibold text-paper shadow-[0_10px_30px_-8px_rgba(22,21,18,0.45)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker active:scale-[0.98] sm:hidden";
  const inner = (
    <>
      Put your word
      <span className="rounded-full bg-marker px-2.5 py-0.5 text-sm font-bold tabular-nums text-ink">{label}</span>
    </>
  );
  return onHome ? (
    <button type="button" onClick={openPurchase} className={pillClass}>
      {inner}
    </button>
  ) : (
    <Link href="/?buy=1" className={pillClass}>
      {inner}
    </Link>
  );
}
