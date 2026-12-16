"use client";

import { useEffect, useRef, useState } from "react";

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-full border border-ink px-5 py-2.5 font-display text-sm font-semibold text-ink transition hover:bg-ink hover:text-paper focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker";

/**
 * Two buttons: "Share" (the phone's share sheet when there is one, otherwise
 * a small menu with X, Threads and Facebook) and "Copy link".
 */
export function ShareButtons({ url, text }: { url: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !wrap.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menuOpen]);

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "The World Word", text, url });
      } catch {
        /* dismissed */
      }
      return;
    }
    setMenuOpen((v) => !v);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const input = document.createElement("input");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const targets = [
    { name: "X", href: `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}` },
    { name: "Threads", href: `https://www.threads.net/intent/post?text=${encodeURIComponent(`${text} ${url}`)}` },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}` },
  ];

  return (
    <div ref={wrap} className="relative flex flex-wrap gap-2">
      <button type="button" onClick={share} aria-haspopup="menu" aria-expanded={menuOpen} className={buttonClass}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="18" cy="5" r="2.5" />
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="18" cy="19" r="2.5" />
          <path d="M8.2 10.9l7.6-4.4M8.2 13.1l7.6 4.4" />
        </svg>
        Share
      </button>
      <button type="button" onClick={copy} className={`${buttonClass} bg-marker-soft`}>
        {copied ? "Copied" : "Copy link"}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Link copied" : ""}
      </span>

      {menuOpen && (
        <div
          role="menu"
          className="absolute left-0 top-full z-20 mt-2 w-48 overflow-hidden rounded-xl border border-ink bg-sheet py-1 shadow-[0_6px_0_#161512]"
        >
          {targets.map((t) => (
            <a
              key={t.name}
              role="menuitem"
              href={t.href}
              target="_blank"
              rel="noopener"
              onClick={() => setMenuOpen(false)}
              className="block px-4 py-2.5 font-display text-sm font-semibold text-ink hover:bg-marker-soft focus-visible:bg-marker-soft focus-visible:outline-none"
            >
              {t.name}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
