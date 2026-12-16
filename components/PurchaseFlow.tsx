"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { signatureSchema, wordSchema } from "@/lib/validation";
import { OPEN_PURCHASE_EVENT, PURCHASE_STATE_EVENT } from "./PutWordButton";
import { FitWord } from "./FitWord";
import { fitLen } from "@/lib/word-width";
import { useTurnstile } from "./useTurnstile";

type ApiStatus = "queued" | "your_turn" | "paying" | "paid" | "expired" | "cancelled" | "refunded";

interface QueueStatus {
  id: string;
  status: ApiStatus;
  position: number | null;
  deadline: string | null;
  secondsLeft: number | null;
  checkoutUrl: string | null;
  issueNumber: number | null;
  price: { label: string } | null;
  word: string;
}

type View =
  | { name: "closed" }
  | { name: "form" }
  | { name: "status"; data: QueueStatus; returning?: "success" | "cancelled" }
  | { name: "redirecting" };

const STORAGE_KEY = "tww:application";
const POLL_MS = 3000;

function store(id: string | null) {
  try {
    if (id) sessionStorage.setItem(STORAGE_KEY, id);
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable: resume just won't work */
  }
}

function stored(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

async function fetchStatus(id: string): Promise<QueueStatus | null> {
  const res = await fetch(`/api/queue/status?id=${encodeURIComponent(id)}`, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

/**
 * Counts down from the server's secondsLeft. Uses the browser clock only for
 * elapsed time, never for the absolute deadline, so a skewed clock is harmless.
 * Re-syncs on every poll.
 */
function useCountdown(secondsLeft: number | null, syncKey: unknown): number {
  const [left, setLeft] = useState(secondsLeft ?? 0);
  useEffect(() => {
    if (secondsLeft == null) return;
    const end = Date.now() + secondsLeft * 1000;
    const tick = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [secondsLeft, syncKey]);
  return left;
}

export function PurchaseFlow({
  nextIssueNumber,
  priceLabel,
  currentWord = null,
}: {
  nextIssueNumber: number;
  priceLabel: string;
  currentWord?: string | null;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<View>({ name: "closed" });

  // Open / close the native dialog with the view.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (view.name === "closed") {
      if (dialog.open) dialog.close();
    } else if (!dialog.open) {
      dialog.showModal();
    }
    window.dispatchEvent(new CustomEvent(PURCHASE_STATE_EVENT, { detail: view.name !== "closed" }));
    // React's autoFocus runs before showModal(), so focus explicitly.
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, [view.name]);

  // "Put your word" buttons anywhere on the page.
  useEffect(() => {
    const open = async () => {
      const id = stored();
      if (id) {
        const data = await fetchStatus(id);
        if (data && ["queued", "your_turn", "paying"].includes(data.status)) {
          setView({ name: "status", data });
          return;
        }
        store(null);
      }
      setView({ name: "form" });
    };
    window.addEventListener(OPEN_PURCHASE_EVENT, open);

    // /?buy=1 (from the header pill on other pages) opens the dialog on arrival.
    const params = new URLSearchParams(window.location.search);
    if (params.get("buy") === "1") {
      params.delete("buy");
      const qs = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : ""));
      open();
    }

    return () => window.removeEventListener(OPEN_PURCHASE_EVENT, open);
  }, []);

  // Coming back from Stripe: /?checkout=success|cancelled&application=…
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkout = params.get("checkout");
    const id = params.get("application");
    if (!checkout || !id) return;
    window.history.replaceState(null, "", window.location.pathname);

    (async () => {
      if (checkout === "cancelled") {
        await fetch("/api/cancel", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id }),
        });
      }
      const data = await fetchStatus(id);
      if (data) setView({ name: "status", data, returning: checkout === "success" ? "success" : "cancelled" });
      store(null);
    })();
  }, []);

  // Poll while waiting in line, during the turn, or while the payment is confirmed.
  const pollId = view.name === "status" ? view.data.id : null;
  const pollStatus = view.name === "status" ? view.data.status : null;
  useEffect(() => {
    if (!pollId || !pollStatus || !["queued", "your_turn", "paying"].includes(pollStatus)) return;
    const timer = setInterval(async () => {
      const data = await fetchStatus(pollId);
      if (!data) return;
      setView((v) => (v.name === "status" ? { ...v, data } : v));
      if (data.status === "paid") {
        store(null);
        router.refresh();
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [pollId, pollStatus, router]);

  const close = useCallback(() => setView({ name: "closed" }), []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="purchase-title"
      onCancel={(e) => {
        // Escape: allowed except while holding a place in line (use "Leave the queue").
        if (view.name === "status" && ["queued", "your_turn"].includes(view.data.status)) e.preventDefault();
        else close();
      }}
      className="m-0 mt-auto w-full max-w-none rounded-t-2xl border border-rule bg-sheet p-0 text-ink shadow-2xl sm:m-auto sm:max-w-lg sm:rounded-xl"
    >
      {view.name === "form" && (
        <ApplyForm
          nextIssueNumber={nextIssueNumber}
          priceLabel={priceLabel}
          currentWord={currentWord}
          onClose={close}
          onQueued={(data) => {
            store(data.id);
            setView({ name: "status", data });
          }}
          onRedirect={(url, id) => {
            store(id);
            setView({ name: "redirecting" });
            window.location.assign(url);
          }}
        />
      )}
      {view.name === "status" && (
        <StatusPanel
          view={view}
          onClose={close}
          onRetry={() => {
            store(null);
            setView({ name: "form" });
          }}
          onRedirect={(url) => {
            setView({ name: "redirecting" });
            window.location.assign(url);
          }}
          onLeave={async () => {
            await fetch("/api/cancel", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ id: view.data.id }),
            });
            store(null);
            close();
          }}
        />
      )}
      {view.name === "redirecting" && (
        <Panel title="Opening secure checkout…">
          <p className="text-muted">Taking you to Stripe to pay.</p>
        </Panel>
      )}
    </dialog>
  );
}

/* ------------------------------------------------------------------------- */

function Panel({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose?: () => void;
}) {
  return (
    <div className="p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <h2 id="purchase-title" className="font-display text-2xl font-extrabold tracking-tight">
          {title}
        </h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-1 rounded-full px-3 py-1 font-mono text-lg text-muted hover:bg-paper hover:text-ink"
          >
            ×
          </button>
        )}
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}

const inputClass =
  "mt-1 w-full rounded-md border border-rule bg-white px-3 py-2.5 text-ink outline-none transition placeholder:text-faint focus:border-ink focus:ring-4 focus:ring-marker/60 aria-[invalid=true]:border-red-700";

function ApplyForm({
  nextIssueNumber,
  priceLabel,
  currentWord,
  onClose,
  onQueued,
  onRedirect,
}: {
  nextIssueNumber: number;
  priceLabel: string;
  currentWord: string | null;
  onClose: () => void;
  onQueued: (data: QueueStatus) => void;
  onRedirect: (url: string, id: string) => void;
}) {
  const [word, setWord] = useState("");
  const [signature, setSignature] = useState("");
  const [link, setLink] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const human = useTurnstile();
  // Optional logo/photo: previewed locally, uploaded after /api/apply, before checkout.
  const [image, setImage] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  // If the image is refused after the application exists, offer to pay without it.
  const [continueTo, setContinueTo] = useState<{ url: string; id: string } | null>(null);

  useEffect(() => () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
  }, [imageUrl]);

  function pickImage(file: File | null) {
    setImageError(null);
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    if (!file) {
      setImage(null);
      setImageUrl(null);
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setImageError("Only JPG, PNG or WebP images.");
      setImage(null);
      setImageUrl(null);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setImageError("The image must be 2 MB or smaller.");
      setImage(null);
      setImageUrl(null);
      return;
    }
    setImage(file);
    setImageUrl(URL.createObjectURL(file));
  }

  async function uploadImage(applicationId: string): Promise<string | null> {
    if (!image) return null;
    const body = new FormData();
    body.set("application", applicationId);
    body.set("file", image);
    try {
      const res = await fetch("/api/avatar", { method: "POST", body });
      if (res.ok) return null;
      const data = await res.json().catch(() => ({}));
      return typeof data.details === "string" ? data.details : "The image couldn't be uploaded.";
    } catch {
      return "The image couldn't be uploaded.";
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    const w = wordSchema.safeParse(word);
    if (!w.success) next.word = w.error.issues[0].message;
    const s = signatureSchema.safeParse(signature);
    if (!s.success) next.signature = s.error.issues[0].message;
    if (link.trim() && !/^https:\/\/\S+\.\S+/i.test(link.trim())) next.link = "Link must start with https://";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      // Invisible bot check: usually ready long before the click.
      const turnstile = await human.getToken();
      if (human.enabled && !turnstile) {
        setErrors({ form: "Still checking you're human. Please try again in a moment." });
        return;
      }
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ word: word.trim(), signature: signature.trim(), link: link.trim() || null, turnstile }),
      });
      human.reset(); // tokens are single-use
      const data = await res.json();
      if (!res.ok) {
        const fieldErrors: Record<string, string> = {};
        if (Array.isArray(data.details)) {
          for (const d of data.details) fieldErrors[d.field || "form"] = d.message;
        } else {
          fieldErrors.form = typeof data.details === "string" ? data.details : "Something went wrong. Please try again.";
        }
        setErrors(fieldErrors);
        return;
      }
      const imageProblem = await uploadImage(data.id);
      if (imageProblem && data.checkoutUrl) {
        setErrors({ form: `${imageProblem} You can continue without it.` });
        setContinueTo({ url: data.checkoutUrl, id: data.id });
        return;
      }
      if (data.checkoutUrl) onRedirect(data.checkoutUrl, data.id);
      else onQueued(data);
    } catch {
      setErrors({ form: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Panel title={`Put your word · Issue #${nextIssueNumber}`} onClose={onClose}>
      <WordPreview
        issueNumber={nextIssueNumber}
        word={word.trim()}
        signature={signature.trim()}
        link={link.trim()}
        previousWord={currentWord}
        avatarUrl={imageUrl}
      />
      <form onSubmit={submit} noValidate className="mt-5 space-y-4">
        <div>
          <label htmlFor="tww-word" className="font-mono text-xs uppercase tracking-wider text-muted">
            Your word
          </label>
          <input
            id="tww-word"
            value={word}
            onChange={(e) => setWord(e.target.value.replace(/\s/g, ""))}
            maxLength={24}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            data-autofocus
            placeholder="Hello"
            aria-invalid={!!errors.word}
            aria-describedby="tww-word-help"
            className={`${inputClass} font-display text-2xl font-extrabold`}
          />
          <p id="tww-word-help" className={`mt-1 text-sm ${errors.word ? "text-red-800" : "text-muted"}`}>
            {errors.word ?? `2–24 English letters · ${word.length}/24`}
          </p>
        </div>
        <div>
          <label htmlFor="tww-signature" className="font-mono text-xs uppercase tracking-wider text-muted">
            Signature
          </label>
          <input
            id="tww-signature"
            value={signature}
            onChange={(e) => setSignature(e.target.value)}
            maxLength={40}
            autoComplete="nickname"
            placeholder="Your name or handle"
            aria-invalid={!!errors.signature}
            aria-describedby="tww-signature-help"
            className={inputClass}
          />
          <p id="tww-signature-help" className={`mt-1 text-sm ${errors.signature ? "text-red-800" : "text-muted"}`}>
            {errors.signature ?? `Shown under your word · ${signature.length}/40`}
          </p>
        </div>
        <div>
          <label htmlFor="tww-link" className="font-mono text-xs uppercase tracking-wider text-muted">
            Link <span className="normal-case tracking-normal">(optional)</span>
          </label>
          <input
            id="tww-link"
            type="url"
            inputMode="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://"
            aria-invalid={!!errors.link}
            aria-describedby="tww-link-help"
            className={inputClass}
          />
          <p id="tww-link-help" className={`mt-1 text-sm ${errors.link ? "text-red-800" : "text-muted"}`}>
            {errors.link ?? "https only, no link shorteners. Only the domain is shown."}
          </p>
        </div>

        <div>
          <p id="tww-image-label" className="font-mono text-xs uppercase tracking-wider text-muted">
            Add a logo or photo <span className="normal-case tracking-normal">(optional)</span>
          </p>
          {/* Native input stays hidden: its button text follows the browser's language. */}
          <input
            ref={fileRef}
            id="tww-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => pickImage(e.target.files?.[0] ?? null)}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
          />
          <div className="mt-1.5 flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-labelledby="tww-image-label"
              aria-describedby="tww-image-help"
              className="shrink-0 rounded-full border border-ink bg-sheet px-4 py-2 font-display text-sm font-semibold text-ink transition hover:bg-white focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker"
            >
              Choose image
            </button>
            {image && imageUrl ? (
              <span className="flex min-w-0 items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl} alt="" className="h-10 w-10 shrink-0 rounded-full border-2 border-ink object-cover" />
                <span className="min-w-0 truncate text-sm text-ink">{image.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    pickImage(null);
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                  className="shrink-0 font-mono text-xs text-muted underline underline-offset-2 hover:text-ink"
                >
                  Remove
                </button>
              </span>
            ) : (
              <span className="truncate text-sm text-muted">No file chosen</span>
            )}
          </div>
          <p id="tww-image-help" className={`mt-1 text-sm ${imageError ? "text-red-800" : "text-muted"}`}>
            {imageError ?? "JPG, PNG or WebP, up to 2 MB. Shown round next to your name. Without one we use your link's logo or your initial."}
          </p>
        </div>

        {/* Bot check: invisible unless Cloudflare needs a click */}
        <div ref={human.ref} className="flex justify-center empty:hidden" />

        {errors.form && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-900">
            {errors.form}
          </p>
        )}
        {continueTo && (
          <button
            type="button"
            onClick={() => onRedirect(continueTo.url, continueTo.id)}
            className="w-full rounded-full border-2 border-ink bg-marker-soft px-6 py-3 font-display text-base font-semibold text-ink hover:bg-marker"
          >
            Continue to payment without the image
          </button>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-ink px-6 py-3.5 font-display text-base font-semibold text-paper transition hover:bg-black focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker disabled:opacity-60"
        >
          {submitting ? "Checking…" : `Continue · ${priceLabel}`}
        </button>
        <p className="text-center font-mono text-xs text-muted">
          The price is locked when your payment starts. If someone is paying right now, you&apos;ll wait in line.
        </p>
        <p className="text-center text-xs text-muted">
          By continuing you agree to the{" "}
          <a href="/rules" target="_blank" className="underline underline-offset-2 hover:text-ink">
            Rules
          </a>{" "}
          and{" "}
          <a href="/terms" target="_blank" className="underline underline-offset-2 hover:text-ink">
            Terms
          </a>
          . No refund if your word is removed for breaking the rules.
        </p>
      </form>
    </Panel>
  );
}

/** Live mini version of the homepage card, updated as the visitor types. */
function WordPreview({
  issueNumber,
  word,
  signature,
  link,
  previousWord,
  avatarUrl,
}: {
  issueNumber: number;
  word: string;
  signature: string;
  link: string;
  previousWord: string | null;
  avatarUrl: string | null;
}) {
  let domain: string | null = null;
  try {
    if (/^https:\/\/\S+\.\S+/i.test(link)) domain = new URL(link).hostname.replace(/^www\./, "");
  } catch {
    domain = null;
  }
  const shown = word || "Yourword";

  return (
    <figure className="overflow-hidden rounded-lg border border-rule bg-paper">
      <figcaption className="border-b border-rule px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-muted">
        Preview · how it will look on the homepage
      </figcaption>
      <div className="flex" aria-hidden="true">
        <div className="w-6 shrink-0 border-r border-rule" />
        <div className="min-w-0 flex-1 px-4 pb-4 pt-3">
          <p className="font-mono text-[11px] text-muted">
            <span className="font-bold text-ink">Issue #{issueNumber}</span> · one word for the whole internet
          </p>
          <p className="mt-1 h-5 font-mono text-[11px] text-faint">
            {previousWord && (
              <>
                #{issueNumber - 1}{" "}
                <del className="font-display text-sm font-semibold text-muted decoration-ink decoration-2">{previousWord}</del>
              </>
            )}
          </p>
          <div className="word-fit py-2">
            <FitWord as="p" len={fitLen(shown)} className={`word font-display font-black ${word ? "text-ink" : "text-[#6b6b6b]/50"}`}>
              {shown}
            </FitWord>
          </div>
          <p className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-muted">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full border-2 border-ink object-cover" />
            ) : (
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-marker-soft font-display text-xs font-black uppercase text-ink">
                {(signature || "?").slice(0, 1)}
              </span>
            )}
            <span className="truncate">
              — signed <span className="font-bold text-ink">{signature || "your name"}</span>
              {domain && <span className="text-ink"> · {domain} ↗</span>}
            </span>
          </p>
        </div>
      </div>
    </figure>
  );
}

function StatusPanel({
  view,
  onClose,
  onRetry,
  onRedirect,
  onLeave,
}: {
  view: Extract<View, { name: "status" }>;
  onClose: () => void;
  onRetry: () => void;
  onRedirect: (url: string) => void;
  onLeave: () => void;
}) {
  const { data, returning } = view;
  const left = useCountdown(data.secondsLeft, data);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setPaying(true);
    setError(null);
    try {
      const res = await fetch("/api/pay", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: data.id }),
      });
      const body = await res.json();
      if (res.ok && body.checkoutUrl) onRedirect(body.checkoutUrl);
      else setError("Your turn has passed. You can apply again.");
    } catch {
      setError("Network error. Try again.");
    } finally {
      setPaying(false);
    }
  }

  const word = <span className="marker font-display font-extrabold text-ink">{data.word}</span>;
  const leave = (
    <button type="button" onClick={onLeave} className="mt-3 w-full py-2 font-mono text-sm text-muted underline underline-offset-4 hover:text-ink">
      Leave the queue
    </button>
  );

  switch (data.status) {
    case "queued":
      return (
        <Panel title="You're in line">
          <p className="text-lg">
            Someone is paying right now. Your word {word} is waiting.
          </p>
          <p className="mt-6 font-display text-6xl font-black tabular-nums">#{data.position}</p>
          <p className="font-mono text-sm text-muted">in line · keep this page open</p>
          <p className="mt-6 text-sm text-muted">
            When it&apos;s your turn you&apos;ll get 30 seconds to press Pay. Current price: {data.price?.label}.
          </p>
          <div aria-live="polite" className="sr-only">
            Position {data.position} in line.
          </div>
          {leave}
        </Panel>
      );

    case "your_turn":
      return (
        <Panel title="It's your turn">
          <p className="text-lg">
            Put {word} on the whole internet as issue #{data.issueNumber}.
          </p>
          <p className="mt-6 font-mono text-sm text-muted" aria-live="assertive">
            {left > 0 ? `${left} seconds left to press Pay` : "Time is up"}
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-rule">
            <div className="h-full bg-marker transition-[width] duration-200" style={{ width: `${(left / 30) * 100}%` }} />
          </div>
          {error && (
            <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-900">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={pay}
            disabled={paying || left === 0}
            className="mt-6 w-full rounded-full bg-ink px-6 py-3.5 font-display text-base font-semibold text-paper hover:bg-black disabled:opacity-60"
          >
            {paying ? "Opening checkout…" : `Pay ${data.price?.label ?? ""}`}
          </button>
          {leave}
        </Panel>
      );

    case "paying":
      if (returning === "success") {
        return (
          <Panel title="Payment received">
            <p className="text-lg">Publishing {word} now…</p>
            <p className="mt-2 text-sm text-muted" aria-live="polite">
              This usually takes a few seconds.
            </p>
          </Panel>
        );
      }
      return (
        <Panel title="Finish your payment" onClose={onClose}>
          <p className="text-lg">
            Issue #{data.issueNumber} is reserved for {word} for{" "}
            <span className="tabular-nums">
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </span>
            .
          </p>
          {data.checkoutUrl && (
            <button
              type="button"
              onClick={() => onRedirect(data.checkoutUrl!)}
              className="mt-6 w-full rounded-full bg-ink px-6 py-3.5 font-display text-base font-semibold text-paper hover:bg-black"
            >
              Continue to payment · {data.price?.label}
            </button>
          )}
        </Panel>
      );

    case "paid":
      return (
        <Panel title="Your word is live" onClose={onClose}>
          <p className="text-lg">
            {word} is now the one word on the whole internet, as issue #{data.issueNumber}.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-6 w-full rounded-full bg-ink px-6 py-3.5 font-display text-base font-semibold text-paper hover:bg-black"
          >
            See it
          </button>
        </Panel>
      );

    case "refunded":
      return (
        <Panel title="Someone got there first" onClose={onClose}>
          <p className="text-lg">
            Your payment arrived after issue #{data.issueNumber} was taken, so it has been refunded in full automatically.
          </p>
          <Retry onRetry={onRetry} />
        </Panel>
      );

    case "cancelled":
      return (
        <Panel title={returning === "cancelled" ? "Payment cancelled" : "Application cancelled"} onClose={onClose}>
          <p className="text-lg">No money was taken. Your place has been released.</p>
          <Retry onRetry={onRetry} />
        </Panel>
      );

    case "expired":
    default:
      return (
        <Panel title="Time ran out" onClose={onClose}>
          <p className="text-lg">
            Your turn passed before payment finished. If a payment still went through, it is either published or
            refunded automatically.
          </p>
          <Retry onRetry={onRetry} />
        </Panel>
      );
  }
}

function Retry({ onRetry }: { onRetry: () => void }) {
  return (
    <button
      type="button"
      onClick={onRetry}
      className="mt-6 w-full rounded-full bg-ink px-6 py-3.5 font-display text-base font-semibold text-paper hover:bg-black"
    >
      Try again
    </button>
  );
}
