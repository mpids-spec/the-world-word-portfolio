import Link from "next/link";

/** "the world ‸ word" — a proofreader's caret inserting the word. */
export function Logo() {
  return (
    <Link
      href="/"
      aria-label="The World Word, home"
      className="group inline-flex shrink-0 items-baseline font-display text-lg font-extrabold tracking-tight text-ink sm:text-2xl"
    >
      <span>the world</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 22"
        className="mx-[0.06em] h-[0.95em] w-[0.86em] translate-y-[0.3em] self-baseline transition-transform group-hover:-translate-y-0"
      >
        <path
          d="M2 20 L10 3 L18 20"
          fill="none"
          stroke="#161512"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M2 20 L10 3 L18 20"
          fill="none"
          stroke="#FFD60A"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>word</span>
    </Link>
  );
}
