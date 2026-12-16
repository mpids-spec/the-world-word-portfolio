"use client";

import { useEffect } from "react";
import { hasSourceParams, SOURCE_PARAMS } from "@/lib/source";

/**
 * When the page was opened through a tagged link (utm_* / ref): counts the
 * visit for that source (the server already saved the tww_src cookie), then
 * removes the tags from the address bar so copied links stay clean.
 */
export function SourceTracker() {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!hasSourceParams(url.searchParams)) return;
    fetch("/api/source-visit", { method: "POST", keepalive: true }).catch(() => {});
    for (const p of SOURCE_PARAMS) url.searchParams.delete(p);
    for (const p of Array.from(url.searchParams.keys())) if (p.startsWith("utm_")) url.searchParams.delete(p);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);
  return null;
}
