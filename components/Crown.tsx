/**
 * Hand-drawn crown for the word currently on top.
 * Marker-yellow fill, ink outline drawn twice with a slight offset so it
 * looks sketched with a pen rather than a perfect vector icon.
 */
export function Crown({ className = "" }: { className?: string }) {
  // Wobbly outline: three uneven points, a slightly sagging base.
  const body =
    "M15 71 C 13.5 57, 11 41, 8.5 23.5 C 17 31, 26 39.5, 35.5 46.5 C 42.5 34, 51 20.5, 59.5 8.5 C 66.5 21.5, 74 34.5, 83.5 45 C 92 38.5, 101.5 30.5, 111.5 21 C 109 38, 107.5 54, 106.5 70.5 C 79 74.5, 43 74, 15 71 Z";
  const band = "M16.5 61 C 40 64.5, 79 64, 105.5 60.5";

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 84"
      className={`crown pointer-events-none overflow-visible ${className}`}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Fill, nudged off the outline like a quick marker pass */}
      <path d={body} fill="#FFD60A" transform="translate(1.8 1.6)" />

      {/* Pen outline, twice */}
      <path d={body} stroke="#161512" strokeWidth="4.2" />
      <path d={body} stroke="#161512" strokeWidth="1.6" opacity="0.55" transform="translate(-1.6 1.2) rotate(-0.8 60 45)" />

      {/* Band */}
      <path d={band} stroke="#161512" strokeWidth="3.2" />

      {/* Balls on the tips */}
      <path d="M8.6 17.5 c 3.5 -0.4, 5.8 2.6, 5 5.6 c -0.9 3.2, -5.4 4, -7.6 1.6 c -2.1 -2.3, -0.9 -6.8, 2.6 -7.2 Z" fill="#FFD60A" stroke="#161512" strokeWidth="3" />
      <path d="M59.4 0.6 c 4.2 -0.3, 6.9 3.1, 5.9 6.6 c -1 3.6, -6.4 4.6, -9 1.8 c -2.4 -2.7, -1.1 -8.1, 3.1 -8.4 Z" fill="#FFD60A" stroke="#161512" strokeWidth="3" />
      <path d="M111.8 14.8 c 3.6 -0.2, 5.7 2.9, 4.8 5.8 c -0.9 3.1, -5.5 3.9, -7.6 1.4 c -2 -2.3, -0.7 -7, 2.8 -7.2 Z" fill="#FFD60A" stroke="#161512" strokeWidth="3" />

      {/* Jewels on the band */}
      <path d="M36 66.5 l 0.5 0.3" stroke="#161512" strokeWidth="5.5" />
      <path d="M60.5 67.6 l 0.4 0.2" stroke="#161512" strokeWidth="6.5" />
      <path d="M85 66 l 0.5 0.3" stroke="#161512" strokeWidth="5.5" />

      {/* Sparkle strokes */}
      <path d="M-6 6 l 7 5 M-9 18 l 8 0.5 M120 4 l -6 6 M125 15 l -8 1.5" stroke="#161512" strokeWidth="2.6" />
    </svg>
  );
}
