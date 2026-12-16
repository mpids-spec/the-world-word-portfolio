import type { Metadata, Viewport } from "next";
import { Inter_Tight, JetBrains_Mono } from "next/font/google";
import { headers } from "next/headers";
import { Analytics } from "@vercel/analytics/react";
import { CookieNotice } from "@/components/CookieNotice";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { SourceTracker } from "@/components/SourceTracker";
import { PATH_HEADER } from "@/lib/overlay";
import "./globals.css";

const display = Inter_Tight({
  subsets: ["latin"],
  weight: ["400", "500", "600", "800", "900"],
  variable: "--font-display",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-mono",
  display: "swap",
});

// Every page renders per request so Next.js can attach the CSP nonce from middleware.ts.
export const dynamic = "force-dynamic";

const description =
  "The homepage shows exactly one word. Anyone can replace it. Issue #N costs N dollars. The word stays until someone buys the next issue.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: "The World Word — one word for the whole internet",
    template: "%s",
  },
  description,
  applicationName: "The World Word",
  keywords: ["one word", "the world word", "word of the internet", "one word for the whole internet"],
  openGraph: {
    type: "website",
    siteName: "The World Word",
    title: "The World Word — one word for the whole internet",
    description,
    url: "/",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "The World Word — one word for the whole internet",
    description,
  },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: "#F6F1E6",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // The OBS overlay gets a transparent page with no cookie notice and no analytics.
  const path = headers().get(PATH_HEADER) ?? "";
  if (path === "/overlay" || path.startsWith("/overlay/")) {
    return (
      <html lang="en" className={`ov-doc ${display.variable} ${mono.variable}`}>
        <body className="font-sans antialiased">{children}</body>
      </html>
    );
  }
  return (
    <html lang="en" className={`${display.variable} ${mono.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        {children}
        <CookieNotice />
        <SourceTracker />
        <GoogleAnalytics />
        {/* The analytics script is served by Vercel itself; it 404s anywhere else. */}
        {process.env.VERCEL === "1" && <Analytics />}
      </body>
    </html>
  );
}
