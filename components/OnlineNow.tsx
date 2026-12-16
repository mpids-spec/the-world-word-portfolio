"use client";

import { useEffect, useState } from "react";

const KEY = "tww:device";
const EVERY_MS = 30_000;

function deviceId(): string {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && /^[0-9a-f-]{36}$/.test(saved)) return saved;
    const id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
    return id;
  } catch {
    // Private mode / storage blocked: a per-tab id still counts this visit.
    return crypto.randomUUID();
  }
}

/** "● 12 online now" — live count of open pages, refreshed every 30 s. */
export function OnlineNow({ className = "", phoneDot = false }: { className?: string; /** Lead with "·" on phones (< 480px), where it follows "Not taken yet" on one line. */ phoneDot?: boolean }) {
  const [online, setOnline] = useState<number | null>(null);

  useEffect(() => {
    const id = deviceId();
    let stopped = false;

    async function beat() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/presence", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { online?: number };
        if (!stopped && typeof data.online === "number") setOnline(data.online);
      } catch {
        // offline: keep the last number
      }
    }

    beat();
    const timer = setInterval(beat, EVERY_MS);
    const onVisible = () => document.visibilityState === "visible" && beat();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (online === null) return null;
  return (
    <span className={`inline-flex items-center gap-1 min-[480px]:gap-1.5 ${className}`} aria-live="polite">
      {phoneDot && (
        <span aria-hidden="true" className="min-[480px]:hidden">
          ·
        </span>
      )}
      <span aria-hidden="true" className="relative flex h-2 w-2">
        <span className="online-ping absolute inline-flex h-full w-full rounded-full bg-[#2BB673] opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#2BB673]" />
      </span>
      <span className="tabular-nums text-ink">{online.toLocaleString("en-US")}</span>
      {/* The narrowest phones show just the dot and the number. */}
      <span className="sr-only min-[360px]:not-sr-only">
        online<span className="hidden min-[480px]:inline"> now</span>
      </span>
    </span>
  );
}
