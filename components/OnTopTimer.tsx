"use client";

import { useEffect, useState } from "react";

function format(ms: number): string {
  // Under a day: a ticking clock "13:29:24". From 24 h: "3d 2h 52m".
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor((total % 3600) / 60);
  if (total >= 86400) {
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    return `${d}d ${h}h ${m}m`;
  }
  const h = Math.floor(total / 3600);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Live "On top for 02:42:47" counter since the issue was published. `bare` drops the label. */
export function OnTopTimer({ since, bare = false }: { since: string; bare?: boolean }) {
  const start = new Date(since).getTime();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const time = (
    <time dateTime={since} className="tabular-nums text-ink" suppressHydrationWarning>
      {format(now - start)}
    </time>
  );
  // Phones (< 480px): just the timer, so the hero meta line fits on one line.
  return bare ? time : (
    <span>
      <span className="sr-only min-[480px]:not-sr-only">On top for </span>
      {time}
    </span>
  );
}
