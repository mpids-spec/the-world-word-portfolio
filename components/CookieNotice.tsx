"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CONSENT_EVENT, readConsent, writeConsent } from "@/lib/consent";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

/**
 * Cookie banner. Essential cookies need no consent; Google Analytics cookies
 * do, so GA loads only after "Accept". Without a GA id configured there is
 * nothing to consent to and the banner stays hidden.
 */
export function CookieNotice() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!GA_ID) return;
    const sync = () => setShow(readConsent() === null);
    sync();
    window.addEventListener(CONSENT_EVENT, sync);
    return () => window.removeEventListener(CONSENT_EVENT, sync);
  }, []);

  if (!show) return null;

  const btn =
    "flex-1 rounded-full px-4 py-2 font-display text-sm font-semibold focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker";

  return (
    <div
      role="region"
      aria-label="Cookie choice"
      className="fixed inset-x-3 bottom-3 z-50 rounded-xl border border-rule bg-sheet p-4 shadow-lg sm:bottom-4 sm:left-4 sm:right-auto sm:max-w-sm md:bottom-4"
    >
      <p className="text-sm leading-relaxed text-ink">
        We use the cookies the site needs to work. With your OK, we&apos;d also use Google Analytics cookies to see how
        people use the site.{" "}
        <Link href="/privacy#cookies" className="underline decoration-marker decoration-[3px] underline-offset-4">
          Privacy
        </Link>
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => writeConsent("granted")} className={`${btn} bg-ink text-paper hover:bg-black`}>
          Accept
        </button>
        <button type="button" onClick={() => writeConsent("denied")} className={`${btn} border border-ink bg-sheet text-ink hover:bg-white`}>
          Decline
        </button>
      </div>
    </div>
  );
}

/** Footer link that reopens the banner so visitors can change their choice. */
export function CookieSettingsLink({ className = "" }: { className?: string }) {
  if (!GA_ID) return null;
  return (
    <button type="button" onClick={() => writeConsent(null)} className={className}>
      Cookie settings
    </button>
  );
}
