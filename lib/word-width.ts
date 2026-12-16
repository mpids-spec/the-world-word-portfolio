/**
 * Approximate width of a word in Inter Tight Black at -0.04em tracking, in em.
 * Used where the real width can't be measured (server render, OG images):
 * wide letters (W, M, m, w) count more than narrow ones (i, l, t), so long
 * words of wide letters still fit. The browser refines it (FitWord).
 */
const WIDE_UPPER = "OQGCDHNU";
const NARROW_LOWER = "ilj";
const SLIM_LOWER = "ftr";
const SMALL_LOWER = "scz";

function letterEm(ch: string): number {
  if (ch === "W") return 0.98;
  if (ch === "M") return 0.88;
  if (ch === "I") return 0.3;
  if (ch === "J") return 0.56;
  if (WIDE_UPPER.includes(ch)) return 0.76;
  if (ch >= "A" && ch <= "Z") return 0.68;
  if (ch === "m") return 0.9;
  if (ch === "w") return 0.86;
  if (NARROW_LOWER.includes(ch)) return 0.28;
  if (SLIM_LOWER.includes(ch)) return 0.42;
  if (SMALL_LOWER.includes(ch)) return 0.54;
  return 0.6;
}

export function wordWidthEm(text: string): number {
  let em = 0;
  for (const ch of text) em += letterEm(ch) - 0.04;
  return Math.max(em, 0.5);
}

/**
 * The --len value for `.word-fit > .word` (CSS sizes the word as
 * 100cqw / (len × 0.57)), from the estimated width instead of the letter count.
 * minLetters keeps very short words from growing past the card's intent.
 */
export function fitLen(text: string, minLetters = 4): number {
  return Math.max(wordWidthEm(text) / 0.57, minLetters);
}
