"use client";

import { useState } from "react";

/** Hand-drawn thumbs-up: marker-yellow fist, ink sleeve, doubled pen outline. */
export function Thumb({ liked }: { liked: boolean }) {
  const hand =
    "M22 30 C 26 27, 28 22, 29 15 C 29.5 10, 32 7, 35.5 8 C 39.5 9.5, 39 15, 37.5 20 C 36.8 23, 36.5 25.5, 37 27.5 C 42 27, 48 27, 52.5 28 C 56 29, 56.5 33, 53.5 35 C 56.5 36.5, 56 40.5, 53 41.5 C 55.5 43.5, 54.5 47, 51.5 47.8 C 53.5 50, 52 53.5, 48.5 54 C 41 55.5, 31 56, 22 55.5 Z";
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className="h-full w-full overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Sleeve */}
      <path d="M7 29 C 12 28, 17 28.5, 22 29 C 22.5 39, 22.5 48, 22 57 C 17 57.5, 12 57.5, 7.5 57 C 7 47, 6.5 38, 7 29 Z" fill="#161512" />
      {/* Hand: fill nudged off the outline like a quick marker pass */}
      <path d={hand} fill={liked ? "#FFD60A" : "#FFEFA3"} transform="translate(1.2 1)" />
      <path d={hand} stroke="#161512" strokeWidth="3" />
      <path d={hand} stroke="#161512" strokeWidth="1.2" opacity="0.5" transform="translate(-1 0.8)" />
      {/* Fingers */}
      <path d="M37.5 35 C 43 34.5, 48 34.6, 53 35 M38 41.5 C 43 41, 48 41.2, 53 41.5 M38 47.8 C 43 47.4, 47.5 47.6, 51.5 47.8" stroke="#161512" strokeWidth="2.4" />
      {/* Sparkles once liked */}
      {liked && <path d="M27 2 l 1.5 5 M17 8 l 4 3.5 M44 3 l -2 4.5" stroke="#161512" strokeWidth="2.4" />}
    </svg>
  );
}

/** Like / unlike the word. One like per visitor; counts are stored server-side. */
export function LikeButton({
  issueId,
  initialCount,
  initialLiked,
  className = "",
}: {
  issueId: number;
  initialCount: number;
  initialLiked: boolean;
  className?: string;
}) {
  const [count, setCount] = useState(initialCount);
  const [liked, setLiked] = useState(initialLiked);
  const [busy, setBusy] = useState(false);
  const [pop, setPop] = useState(0);

  async function toggle() {
    if (busy) return;
    const prev = { count, liked };
    // Optimistic update, reverted if the server says no.
    setLiked(!liked);
    setCount(count + (liked ? -1 : 1));
    if (!liked) setPop((n) => n + 1);
    setBusy(true);
    try {
      const res = await fetch("/api/likes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ issue: issueId }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { liked: boolean; count: number };
      setLiked(data.liked);
      setCount(data.count);
    } catch {
      setLiked(prev.liked);
      setCount(prev.count);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={liked}
      aria-label={`${liked ? "Unlike" : "Like"} this word. ${count} ${count === 1 ? "like" : "likes"}.`}
      className={`group inline-flex shrink-0 items-center gap-2 rounded-full px-1 py-1 transition focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker ${className}`}
    >
      <span key={pop} className={`block h-11 w-11 transition-transform group-hover:-rotate-6 group-active:scale-90 ${pop ? "like-pop" : ""}`}>
        <Thumb liked={liked} />
      </span>
      <span className="min-w-[1.5ch] font-display text-xl font-bold italic tabular-nums text-ink">{count}</span>
    </button>
  );
}
