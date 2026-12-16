import "server-only";
import { wordWidthEm } from "./word-width";
import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

/**
 * Loads one Google Font weight as TTF, subset to `text`. Without a browser
 * User-Agent, Google serves TrueType, which next/og (Satori) can read.
 */
export async function loadFont(family: string, weight: number, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&text=${encodeURIComponent(text)}`,
      { cache: "force-cache" },
    ).then((r) => r.text());
    const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!src) return null;
    return await fetch(src, { cache: "force-cache" }).then((r) => r.arrayBuffer());
  } catch {
    return null;
  }
}

export async function renderWordImage({
  word,
  issueNumber,
  priceLabel,
  signature,
  footer,
  placeholder = "removed",
  stats,
}: {
  word: string | null; // null = show the grey placeholder
  issueNumber: number;
  priceLabel: string;
  signature: string | null;
  footer: string;
  placeholder?: string;
  /** A replaced word's "receipt": final numbers shown under the word. */
  stats?: { label: string; value: string }[];
}) {
  const shown = word ?? placeholder;
  const meta = `ISSUE #${issueNumber} · ${priceLabel}`;
  // One line next to the footer: cut long signatures with an ellipsis (at 26px
  // mono, ~33 characters fit beside "one word for the whole internet").
  const fullSig = signature ? `— signed ${signature}` : "";
  const sig = fullSig.length > 33 ? `${fullSig.slice(0, 32).trimEnd()}…` : fullSig;
  const statsText = (stats ?? []).map((x) => `${x.value} ${x.label}`).join(" ");
  const allText = `the world word ${shown} ${meta} ${sig} ${footer} ${statsText} FINAL RESULT`;

  const [black, mono] = await Promise.all([
    loadFont("Inter Tight", 900, allText),
    loadFont("JetBrains Mono", 500, allText),
  ]);

  const fonts = [
    ...(black ? [{ name: "Inter Tight", data: black, weight: 900 as const, style: "normal" as const }] : []),
    ...(mono ? [{ name: "JetBrains Mono", data: mono, weight: 500 as const, style: "normal" as const }] : []),
  ];

  // No browser to measure in: size from the estimated width of these letters
  // (wide W/M count more), with 6% to spare, so long words never overflow 1040px.
  const wordEm = wordWidthEm(shown);
  const fontSize = Math.min(Math.floor(1040 / (Math.max(wordEm, 4 * 0.57) * 1.06)), stats?.length ? 190 : 300);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#F6F1E6",
          padding: "56px 80px 52px",
          fontFamily: "JetBrains Mono",
          color: "#161512",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "flex-end", fontFamily: "Inter Tight", fontSize: 40 }}>
            <span>the world</span>
            <svg width="34" height="38" viewBox="0 0 20 22" style={{ margin: "0 4px", marginBottom: -10 }}>
              <path d="M2 20 L10 3 L18 20" fill="none" stroke="#161512" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M2 20 L10 3 L18 20" fill="none" stroke="#FFD60A" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>word</span>
          </div>
          <div style={{ fontSize: 26, color: "#55514A" }}>{meta}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontFamily: "Inter Tight",
              fontSize,
              lineHeight: 0.95,
              whiteSpace: "nowrap",
              letterSpacing: "-0.04em",
              color: word ? "#161512" : "#8A8478",
            }}
          >
            {shown}
          </div>
          <div style={{ marginTop: 14, height: 18, width: Math.min(wordEm * fontSize * 0.9, 1040), background: "#FFD60A" }} />
          {stats?.length ? (
            <div style={{ display: "flex", marginTop: 30, border: "3px solid #161512", borderRadius: 16, background: "#FFFCF5" }}>
              {stats.map((x, i) => (
                <div
                  key={x.label}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    flex: 1,
                    padding: "16px 22px",
                    borderLeft: i ? "2px solid #E3DCCB" : "none",
                  }}
                >
                  <span style={{ fontFamily: "Inter Tight", fontSize: 44, lineHeight: 1, letterSpacing: "-0.02em" }}>{x.value}</span>
                  <span style={{ marginTop: 8, fontSize: 20, color: "#55514A" }}>{x.label}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", gap: 24, fontSize: 26, color: "#55514A" }}>
          <span style={{ whiteSpace: "nowrap", flexShrink: 0 }}>{sig}</span>
          <span>{footer}</span>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: fonts.length ? fonts : undefined },
  );
}
