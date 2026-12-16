import { Crown } from "./Crown";

/** Letters that reach cap height in Inter Tight (capitals and ascenders). */
const TALL = /[A-Zbdfhklt]$/;

/**
 * The word on top, wearing a hand-drawn crown tilted on its last letter.
 * Sizes are in em, so the crown scales with the word. The crown sits lower on
 * short letters (a, e, n…) than on tall ones (d, k, l, capitals) so it always
 * rests on the letter instead of floating above it.
 */
export function CrownedWord({ word }: { word: string }) {
  const tall = TALL.test(word);
  return (
    <span className="relative inline-block">
      {word}
      <span
        aria-hidden="true"
        data-fit-ignore
        className={`absolute -right-[0.02em] w-[0.44em] rotate-[14deg] ${tall ? "-top-[0.13em]" : "top-[0.06em]"}`}
      >
        <Crown className="block h-auto w-full" />
      </span>
    </span>
  );
}
