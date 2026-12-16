import Link from "next/link";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import { SITE } from "@/lib/site-config";

/** Shared layout for /rules, /terms, /privacy, /contact. */
export function LegalPage({
  title,
  intro,
  children,
  showUpdated = true,
}: {
  title: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
  showUpdated?: boolean;
}) {
  return (
    <div>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 pb-10 sm:px-6">
        <div className="border-b-2 border-ink pb-6 pt-4">
          <h1 className="font-display text-4xl font-black tracking-tight sm:text-5xl">{title}</h1>
          {showUpdated && <p className="mt-2 font-mono text-xs text-muted">Last updated {SITE.legalUpdated}</p>}
          {intro && <p className="mt-4 text-lg leading-relaxed text-ink">{intro}</p>}
        </div>
        <div className="legal mt-8">{children}</div>
        <nav aria-label="Legal" className="mt-12 flex flex-wrap gap-4 border-t border-rule pt-6 font-mono text-sm text-muted">
          <Link href="/rules" className="hover:text-ink">Rules</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          <Link href="/contact" className="hover:text-ink">Contact</Link>
        </nav>
      </main>
      <SiteFooter />
    </div>
  );
}
