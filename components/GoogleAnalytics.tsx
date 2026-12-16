"use client";

import { useEffect } from "react";
import { CONSENT_EVENT, readConsent } from "@/lib/consent";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

let loaded = false;

function load(id: string) {
  if (loaded) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  // gtag must push the `arguments` object, not an array.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", id); // GA4 tracks in-app navigations itself (enhanced measurement)
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}

/**
 * Google Analytics 4, loaded only after the visitor accepts analytics cookies
 * (CookieNotice). If they later decline via "Cookie settings", the page
 * reloads so GA stops on the spot.
 */
export function GoogleAnalytics() {
  useEffect(() => {
    if (!GA_ID) return;
    if (readConsent() === "granted") load(GA_ID);
    const onChange = () => {
      const c = readConsent();
      if (c === "granted") load(GA_ID);
      else if (loaded && c === "denied") window.location.reload();
    };
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
  }, []);
  return null;
}
