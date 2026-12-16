import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Contrast on paper (#F6F1E6): ink 16.9:1, muted 6.3:1, faint 4.6:1 — all WCAG AA.
        paper: "#F6F1E6",
        sheet: "#FFFCF5",
        ink: "#161512",
        muted: "#55514A",
        faint: "#6B665C",
        rule: "#E3DCCB",
        marker: "#FFD60A",
        "marker-soft": "#FFEFA3",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
        sans: ["var(--font-display)", "system-ui", "sans-serif"],
      },
      keyframes: {
        ticker: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "pill-in": { from: { opacity: "0", transform: "translateY(16px)" }, to: { opacity: "1", transform: "translateY(0)" } },
      },
      animation: {
        ticker: "ticker 60s linear infinite",
        "fade-in": "fade-in 150ms ease-out",
        "pill-in": "pill-in 200ms ease-out",
      },
    },
  },
  plugins: [],
};
export default config;
