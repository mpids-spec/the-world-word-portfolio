"use client";

import { useCallback, useEffect, useRef } from "react";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SCRIPT;
      s.async = true;
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
      s.onerror = () => {
        loading = null;
        reject(new Error("turnstile script failed"));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

/**
 * Invisible Cloudflare Turnstile. Real visitors never see it; a checkbox only
 * appears (inside `ref`) when Cloudflare is unsure. `getToken()` waits up to
 * 10 s for a token; call `reset()` after each submit (tokens are single-use).
 * Without NEXT_PUBLIC_TURNSTILE_SITE_KEY it is a no-op.
 */
export function useTurnstile() {
  const ref = useRef<HTMLDivElement>(null);
  const token = useRef<string | null>(null);
  const widget = useRef<string | null>(null);
  const waiters = useRef<((t: string | null) => void)[]>([]);

  useEffect(() => {
    if (!SITE_KEY || !ref.current) return;
    let cancelled = false;
    const el = ref.current;
    const settle = (t: string | null) => {
      token.current = t;
      if (t) for (const w of waiters.current.splice(0)) w(t);
    };
    loadTurnstile()
      .then((api) => {
        if (cancelled) return;
        widget.current = api.render(el, {
          sitekey: SITE_KEY,
          appearance: "interaction-only",
          "refresh-expired": "auto",
          callback: (t: string) => settle(t),
          "expired-callback": () => settle(null),
          "error-callback": () => settle(null),
        });
      })
      .catch(() => {
        /* script blocked/offline: the server lets requests through if Cloudflare is unreachable */
      });
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, []);

  const getToken = useCallback((): Promise<string | null> => {
    if (!SITE_KEY) return Promise.resolve("");
    if (token.current) return Promise.resolve(token.current);
    return new Promise((resolve) => {
      waiters.current.push(resolve);
      setTimeout(() => resolve(token.current), 10_000);
    });
  }, []);

  const reset = useCallback(() => {
    token.current = null;
    if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
  }, []);

  return { ref, getToken, reset, enabled: Boolean(SITE_KEY) };
}
