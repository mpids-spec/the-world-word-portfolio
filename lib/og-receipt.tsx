import "server-only";
import { ImageResponse } from "next/og";
import { loadFont, OG_SIZE } from "./og";
import { formatPrice } from "./price";
import { formatHours } from "./duration";
import { wordWidthEm } from "./word-width";
import type { ReceiptData } from "./receipt";

const PAPER = "#FFFEF9";
const INK = "#161512";
const MUTED = "#5C574E";
const W = 520; // receipt width in the 1200 × 630 image

type Row = [string, string];

/**
 * Link preview for a REPLACED word: its till receipt (the same numbers as the
 * receipt on the page), centred on the cream background and tilted a little.
 */
export async function renderReceiptImage(r: ReceiptData) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const pub = new Date(r.publishedAt);
  const rep = new Date(r.replacedAt);
  const day = (d: Date) => `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
  const paid = formatPrice({ amount: r.amount, currency: r.currency });
  const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

  const head: Row[] = [
    ["RECEIPT", `#${String(r.number).padStart(6, "0")}`],
    ["DATE", day(pub) === day(rep) ? day(pub) : `${day(pub)} → ${day(rep)}`],
    ["ON TOP FOR", formatHours(r.onTopMs).toUpperCase()],
  ];
  const stats: Row[] = [
    ["SEEN BY", plural(r.views, "PERSON", "PEOPLE")],
  ];
  if (r.clicks > 0) stats.push(["LINK CLICKS", r.clicks.toLocaleString("en-US")]);
  if (r.likes > 0) stats.push(["LIKES", r.likes.toLocaleString("en-US")]);
  if (r.messages > 0) stats.push(["MESSAGES", r.messages.toLocaleString("en-US")]);
  const nextRow: Row | null = r.next
    ? [
        `REPLACED BY #${r.next.number}`,
        `${r.next.word ? `"${r.next.word.toUpperCase().slice(0, 14)}" ` : ""}${formatPrice({ amount: r.next.amount, currency: r.next.currency })}`,
      ]
    : null;
  const stamp = r.topOfAllTime ? "#1 ALL TIME" : "REPLACED";
  const sig = `signed: ${r.signature}`.slice(0, 42);
  const link = r.domain ? `link: ${r.domain}`.slice(0, 42) : "";
  const thanks = "THANK YOU FOR SHOPPING AT THE INTERNET";

  const allText = [
    "the world word one word for the whole internet 1 × TOTAL PAID",
    thanks,
    r.word,
    paid,
    sig,
    link,
    stamp,
    ...head.flat(),
    ...stats.flat(),
    ...(nextRow ?? []),
  ].join(" ");
  const [black, mono] = await Promise.all([loadFont("Inter Tight", 900, allText), loadFont("JetBrains Mono", 500, allText)]);
  const fonts = [
    ...(black ? [{ name: "Inter Tight", data: black, weight: 900 as const, style: "normal" as const }] : []),
    ...(mono ? [{ name: "JetBrains Mono", data: mono, weight: 500 as const, style: "normal" as const }] : []),
  ];

  // The word shares its line with "1 ×" and the price.
  const wordSize = Math.max(18, Math.min(46, Math.floor((W - 64 - 160) / (wordWidthEm(r.word) * 1.06))));

  // Torn edge: a strip of triangles.
  const teeth = (down: boolean) => {
    const n = Math.ceil(W / 16);
    const zig = Array.from({ length: n }, (_, i) => `${i * 16 + 8},${down ? 12 : 0} ${i * 16 + 16},${down ? 0 : 12}`).join(" ");
    const points = down ? `0,0 ${zig} ${W},0` : `0,12 ${zig} ${W},12`;
    return (
      <svg width={W} height={12} viewBox={`0 0 ${W} 12`} style={{ display: "flex" }}>
        <polygon points={points} fill={PAPER} />
      </svg>
    );
  };
  const rule = (key: string) => <div key={key} style={{ display: "flex", height: 0, borderTop: "2px dashed #C9C2B2", margin: "8px 0" }} />;
  const line = ([a, b]: Row, strong = false) => (
    <div key={a} style={{ display: "flex", justifyContent: "space-between", fontSize: 18, lineHeight: 1.35, color: strong ? INK : MUTED }}>
      <span>{a}</span>
      <span>{b}</span>
    </div>
  );

  // Decorative barcode from the receipt's own text.
  let h = 2166136261;
  const seed = `${r.number}-${r.word}`;
  const bars: { x: number; w: number }[] = [];
  for (let i = 0, x = 0; x < 260; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i % seed.length), 16777619) >>> 0;
    const w = 1 + (h % 4);
    bars.push({ x, w });
    x += w + 1 + ((h >> 3) % 3);
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#F6F1E6",
          fontFamily: "JetBrains Mono",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", width: W, transform: "rotate(-2deg)" }}>
          {teeth(false)}
          <div style={{ display: "flex", flexDirection: "column", position: "relative", background: PAPER, padding: "12px 32px 14px" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "flex-end", fontFamily: "Inter Tight", fontSize: 30, color: INK }}>
                <span>the world</span>
                <svg width="26" height="29" viewBox="0 0 20 22" style={{ margin: "0 3px", marginBottom: -8 }}>
                  <path d="M2 20 L10 3 L18 20" fill="none" stroke={INK} strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M2 20 L10 3 L18 20" fill="none" stroke="#FFD60A" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>word</span>
              </div>
              <span style={{ fontSize: 15, color: MUTED, marginTop: 4 }}>one word for the whole internet</span>
            </div>
            {rule("r1")}
            {head.map((x) => line(x, x[0] === "ON TOP FOR"))}
            {rule("r2")}
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "flex-end" }}>
                <span style={{ fontSize: 18, color: MUTED, marginRight: 12, marginBottom: 6 }}>1 ×</span>
                <span style={{ fontFamily: "Inter Tight", fontSize: wordSize, lineHeight: 1, letterSpacing: "-0.03em", color: INK }}>{r.word}</span>
              </div>
              <span style={{ fontSize: 20, color: INK, marginBottom: 4 }}>{paid}</span>
            </div>
            <span style={{ fontSize: 16, color: MUTED, marginTop: 6 }}>{sig}</span>
            {link ? <span style={{ fontSize: 16, color: MUTED }}>{link}</span> : null}
            {rule("r3")}
            {stats.map((x) => line(x))}
            {rule("r4")}
            {line(["TOTAL PAID", paid], true)}
            {nextRow ? line(nextRow) : null}
            {rule("r5")}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <svg width="260" height="28" viewBox="0 0 260 32" style={{ display: "flex" }}>
                {bars.map((b) => (
                  <rect key={b.x} x={b.x} y={0} width={b.w} height={32} fill={INK} />
                ))}
              </svg>
              <span style={{ fontSize: 15, color: INK, marginTop: 8 }}>THANK YOU FOR SHOPPING</span>
              <span style={{ fontSize: 15, color: INK }}>AT THE INTERNET</span>
            </div>
            <div
              style={{
                display: "flex",
                position: "absolute",
                right: -30,
                bottom: 0,
                transform: "rotate(-10deg)",
                padding: "6px 14px",
                border: `4px solid ${INK}`,
                borderRadius: 8,
                background: "#FFD60A",
                fontFamily: "Inter Tight",
                fontSize: 24,
                color: INK,
                letterSpacing: "0.06em",
              }}
            >
              {stamp}
            </div>
          </div>
          {teeth(true)}
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: fonts.length ? fonts : undefined },
  );
}
