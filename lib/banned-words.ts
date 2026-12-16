/**
 * English profanity and slur filter for words and signatures.
 *
 * Two lists, to avoid the "Scunthorpe problem" (blocking "class" for "ass"):
 * - EXACT: blocked only when the whole token matches.
 * - ROOTS: blocked anywhere inside a token. Only roots that are never part
 *   of an innocent English word belong here.
 *
 * Human moderation (Phase 7) is the backstop for anything this misses.
 */

const EXACT = new Set<string>([
  // Word list omitted from the public portfolio copy.
  "badword",
]);

const ROOTS: string[] = [
  // Word list omitted from the public portfolio copy.
];

/** Innocent words that contain a root. Add to this when moderation finds more. */
const ALLOW = new Set(["matsushita", "shitake", "shiitake", "scunthorpe", "penistone"]);

/** Undo common letter swaps: 0→o, 1→i, 3→e, 4→a, 5→s, 7→t, @→a, $→s. */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[0]/g, "o")
    .replace(/[1!|]/g, "i")
    .replace(/3/g, "e")
    .replace(/[4@]/g, "a")
    .replace(/[5$]/g, "s")
    .replace(/7/g, "t");
}

function tokenIsBanned(token: string): boolean {
  if (!token || ALLOW.has(token)) return false;
  if (EXACT.has(token)) return true;
  // Simple plurals / -er / -ing of exact words ("dicks", "wankers").
  for (const suffix of ["s", "es", "er", "ers", "ing"]) {
    if (token.endsWith(suffix) && EXACT.has(token.slice(0, -suffix.length))) return true;
  }
  return ROOTS.some((root) => token.includes(root));
}

/** True if the text contains a banned word. Works for single words and free text. */
export function containsBannedWord(text: string): boolean {
  const tokens = normalize(text).split(/[^a-z]+/).filter(Boolean);
  // Join runs of single letters so "f.u.c.k" and "f u c k" are caught,
  // without gluing real words together ("Josh Itch" stays two tokens).
  const joined: string[] = [];
  let run = "";
  for (const token of tokens) {
    if (token.length === 1) {
      run += token;
      continue;
    }
    if (run) joined.push(run);
    run = "";
    joined.push(token);
  }
  if (run) joined.push(run);
  return joined.some(tokenIsBanned);
}
