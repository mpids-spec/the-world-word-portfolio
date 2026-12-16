"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Width of the word's text (and the placeholder caret), without decorations
 * marked data-fit-ignore (the crown hangs outside the letters).
 */
function measure(el: HTMLElement): number {
  const ignored = Array.from(el.querySelectorAll<HTMLElement>("[data-fit-ignore]"));
  ignored.forEach((n) => (n.style.display = "none"));
  const range = document.createRange();
  range.selectNodeContents(el);
  const width = range.getBoundingClientRect().width;
  ignored.forEach((n) => (n.style.display = ""));
  return width;
}

/**
 * A word shown large. CSS gives a first size (in .word-fit: from the estimated
 * width; elsewhere: the className). After layout and again once the web font
 * has loaded and on every resize, this measures the real text and shrinks the
 * font until it fits. It never wraps, and if rounding still leaves it a hair
 * too wide, a horizontal scale makes it fit: the word is never clipped.
 */
export function FitWord({
  id,
  className = "",
  len,
  children,
  as: Tag = "h1",
  fillPhone = false,
  title,
}: {
  id?: string;
  className?: string;
  /** --len for .word-fit sizing (see lib/word-width.ts fitLen). */
  len?: number;
  children: React.ReactNode;
  /** Element to render: "p" or "span" where the word isn't a page heading. */
  as?: "h1" | "p" | "span";
  /** Phones (< 480px): scale the word to fill ~90% of the width. */
  fillPhone?: boolean;
  title?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;

    let lastWidth = -1;
    const fit = () => {
      const width = parent.clientWidth;
      if (width === lastWidth) return; // ignore height-only changes we cause ourselves
      lastWidth = width;
      el.style.fontSize = ""; // back to the CSS size
      el.style.transform = "";
      const available = el.clientWidth;
      if (available <= 0) return;
      let needed = measure(el);
      if (needed <= 0) return;
      let current = parseFloat(getComputedStyle(el).fontSize);
      const set = (px: number) => {
        current = Math.max(8, px);
        el.style.fontSize = `${current.toFixed(2)}px`;
        needed = measure(el);
      };
      if (fillPhone && window.innerWidth < 480) {
        // Phones: grow or shrink to ~90% of the width. Two passes: kerning and
        // the caret don't scale perfectly linearly.
        for (let pass = 0; pass < 2; pass++) set(current * ((available * 0.9) / needed));
      }
      // Never overflow: shrink until the real width fits.
      for (let pass = 0; pass < 3 && needed > available + 0.5; pass++) set(current * (available / needed) * 0.98);
      // Last resort (rounding, odd fonts): squeeze horizontally instead of clipping.
      if (needed > available + 0.5) {
        el.style.transformOrigin = "left center";
        el.style.transform = `scaleX(${(available / needed).toFixed(4)})`;
      }
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(parent);
    // Re-measure once the web font has loaded (fallback fonts have other widths).
    const refit = () => {
      lastWidth = -1;
      fit();
    };
    document.fonts?.ready.then(refit);
    // Some mobile browsers resolve fonts.ready before the swap; re-fit on each font load and on page load.
    document.fonts?.addEventListener?.("loadingdone", refit);
    window.addEventListener("load", refit);
    window.addEventListener("resize", refit);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", refit);
      window.removeEventListener("load", refit);
      window.removeEventListener("resize", refit);
    };
  }, [len, children, fillPhone]);

  return (
    <Tag
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ref={ref as any}
      id={id}
      title={title}
      className={`fit-word ${className}`}
      style={len !== undefined ? { ["--len" as string]: len } : undefined}
    >
      {children}
    </Tag>
  );
}

/**
 * One line of text (a signature): if it doesn't fit, one size smaller; if it
 * still doesn't fit, an ellipsis, with the full text in a tooltip. Never
 * breaks a name in the middle.
 */
export function FitLine({
  text,
  className,
  smallClassName,
  as: Tag = "p",
  children,
}: {
  text: string;
  className: string;
  smallClassName: string;
  as?: "p" | "span";
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const base = "block min-w-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap";

  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    let lastWidth = -1;
    // Classes are swapped directly (no re-render), so the measurement is synchronous.
    const check = (force = false) => {
      if (!force && parent.clientWidth === lastWidth) return;
      lastWidth = parent.clientWidth;
      el.className = `${base} ${className}`;
      if (el.scrollWidth > el.clientWidth + 1) el.className = `${base} ${smallClassName}`;
    };
    check(true);
    const observer = new ResizeObserver(() => check());
    observer.observe(parent);
    document.fonts?.ready.then(() => check(true));
    return () => observer.disconnect();
  }, [text, className, smallClassName]);

  return (
    <Tag
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ref={ref as any}
      title={text}
      className={`${base} ${className}`}
    >
      {children}
      {text}
    </Tag>
  );
}
