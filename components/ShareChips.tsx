"use client";

import { useState } from "react";

const chip =
  "inline-flex items-center gap-1.5 rounded-md border border-rule bg-paper px-2.5 py-1.5 font-display text-xs font-semibold text-ink transition hover:border-ink hover:bg-white focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker";

/** Small "Share" + "Post on Threads" chips under the signature. */
export function ShareChips({ url, text }: { url: string; text: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "The World Word", text, url });
        return;
      } catch {
        return; // dismissed
      }
    }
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

  const threads = `https://www.threads.net/intent/post?text=${encodeURIComponent(`${text} ${url}`)}`;

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={share} className={chip}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="18" cy="5" r="2.5" />
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="18" cy="19" r="2.5" />
          <path d="M8.2 10.9l7.6-4.4M8.2 13.1l7.6 4.4" />
        </svg>
        {copied ? "Link copied" : "Share"}
      </button>
      <a href={threads} target="_blank" rel="noopener" className={chip}>
        <span aria-hidden="true" className="font-black">@</span>
        Post on Threads
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      <span aria-live="polite" className="sr-only">
        {copied ? "Link copied" : ""}
      </span>
    </div>
  );
}
