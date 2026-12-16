"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTurnstile } from "./useTurnstile";

export const OPEN_DISCUSSION_EVENT = "tww:open-discussion";
const COUNT_EVENT = "tww:discussion-count";
const NAME_KEY = "tww:chat-name";
const POLL_MS = 5000;
const MAX_BODY = 280;

interface Comment {
  id: string;
  name: string;
  body: string;
  created_at: string;
}

/* ------------------------------------------------------------------------- */
/* Button                                                                    */
/* ------------------------------------------------------------------------- */

/** Soft-yellow "Discuss" button with a live comment count. Opens the drawer. */
export function DiscussButton({ initialCount, className = "" }: { initialCount: number; className?: string }) {
  const [count, setCount] = useState(initialCount);

  useEffect(() => setCount(initialCount), [initialCount]);
  useEffect(() => {
    const onCount = (e: Event) => setCount((e as CustomEvent<number>).detail);
    window.addEventListener(COUNT_EVENT, onCount);
    return () => window.removeEventListener(COUNT_EVENT, onCount);
  }, []);

  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_DISCUSSION_EVENT))}
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-marker-soft px-6 py-3.5 font-display text-base font-semibold text-ink transition hover:bg-marker focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M4 5h16v11H9l-5 4z" />
      </svg>
      Discuss
      {count > 0 && (
        <span className="rounded-full bg-ink/10 px-2 py-0.5 font-mono text-xs tabular-nums">
          {count}
          <span className="sr-only"> messages</span>
        </span>
      )}
    </button>
  );
}

/* ------------------------------------------------------------------------- */
/* Drawer                                                                    */
/* ------------------------------------------------------------------------- */

const AVATAR_COLORS = ["#FDE2E4", "#E2F0CB", "#CDE7F0", "#FFF1C1", "#E5DEFF", "#FFDCC2", "#D7F5E9", "#F3D1F4"];

function avatarColor(name: string): string {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return sameDay ? time : `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${time}`;
}

export function DiscussionDrawer({ issueId, word }: { issueId: number; word: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottom = useRef(true);

  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[] | null>(null);
  // The message just sent: scrolled into view and briefly highlighted.
  const [flashId, setFlashId] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const [name, setName] = useState("");
  const [nameSaved, setNameSaved] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const human = useTurnstile();

  // Remembered display name.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(NAME_KEY);
      if (saved) {
        setName(saved);
        setNameSaved(true);
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  // Open from any Discuss button.
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_DISCUSSION_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_DISCUSSION_EVENT, onOpen);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      stickToBottom.current = true;
      textRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // New issue on the homepage after a purchase: start fresh.
  useEffect(() => {
    setComments(null);
    setClosed(false);
  }, [issueId]);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/comments?issue=${issueId}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { comments: Comment[]; open: boolean };
      setComments(data.comments);
      setClosed(!data.open);
    } catch {
      /* network blip: next poll retries */
    }
  }, [issueId]);

  // Fetch on open, then poll while open and the tab is visible.
  useEffect(() => {
    if (!open) return;
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [open, load]);

  // Keep the Discuss button's count in sync.
  useEffect(() => {
    if (comments) window.dispatchEvent(new CustomEvent(COUNT_EVENT, { detail: comments.length }));
  }, [comments]);

  // Bring the message just sent into view, then let the highlight fade.
  useEffect(() => {
    if (!flashId) return;
    const el = listRef.current?.querySelector(`[data-comment-id="${CSS.escape(flashId)}"]`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const t = setTimeout(() => setFlashId(null), 1600);
    return () => clearTimeout(t);
  }, [flashId]);

  // Keep the newest message in view unless the reader scrolled up.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && stickToBottom.current) list.scrollTop = list.scrollHeight;
  }, [comments]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const text = body.trim();
    const who = name.trim();
    if (!who) {
      setError("Add a name first.");
      return;
    }
    if (!text || sending) return;

    setSending(true);
    setError(null);
    try {
      const turnstile = await human.getToken();
      if (human.enabled && !turnstile) {
        setError("Still checking you're human. Try again in a moment.");
        return;
      }
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ issue: issueId, name: who, body: text, turnstile }),
      });
      human.reset(); // tokens are single-use
      const data = await res.json();
      if (!res.ok) {
        setError(typeof data.details === "string" ? data.details : "Couldn't send. Try again.");
        return;
      }
      try {
        localStorage.setItem(NAME_KEY, who);
      } catch {
        /* ignore */
      }
      setNameSaved(true);
      setBody("");
      stickToBottom.current = true;
      setComments((prev) => [...(prev ?? []), data.comment as Comment]);
      setFlashId((data.comment as Comment).id);
      textRef.current?.focus();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="discussion-title"
      onCancel={() => setOpen(false)}
      onClick={(e) => {
        if (e.target === dialogRef.current) setOpen(false); // click on the backdrop
      }}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-none bg-transparent p-0 sm:max-w-md"
    >
      <div className="flex h-full flex-col border-l border-rule bg-sheet text-ink shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-rule px-5 pb-4 pt-5">
          <div className="min-w-0">
            <p className="font-mono text-xs text-muted">
              Discussion · issue #{issueId}
              {comments && (
                <>
                  {" · "}
                  <span className="tabular-nums text-ink">
                    {comments.length >= 100 ? "100+" : comments.length}
                  </span>{" "}
                  {comments.length === 1 ? "message" : "messages"}
                </>
              )}
            </p>
            <h2 id="discussion-title" className="mt-1 truncate font-display text-3xl font-black tracking-tight">
              {word}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close discussion"
            className="-mr-2 rounded-full px-3 py-1 font-mono text-lg text-muted hover:bg-paper hover:text-ink"
          >
            ×
          </button>
        </div>

        {/* Messages */}
        <div
          ref={listRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="flex-1 overflow-y-auto px-4 py-4"
          aria-live="polite"
          aria-relevant="additions"
        >
          {comments === null ? (
            <p className="py-10 text-center font-mono text-sm text-muted">Loading…</p>
          ) : comments.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-xl font-bold">No messages yet</p>
              <p className="mt-1 text-sm text-muted">What do you think of “{word}”? Start the conversation.</p>
            </div>
          ) : (
            <ol className="space-y-1">
              {comments.map((c, i) => {
                const prev = comments[i - 1];
                const grouped =
                  prev &&
                  prev.name === c.name &&
                  new Date(c.created_at).getTime() - new Date(prev.created_at).getTime() < 5 * 60 * 1000;
                return (
                  <li key={c.id} data-comment-id={c.id} className={`flex gap-3 ${grouped ? "" : "pt-3"}`}>
                    <div className="w-8 shrink-0">
                      {!grouped && (
                        <span
                          aria-hidden="true"
                          className="flex h-8 w-8 items-center justify-center rounded-full font-display text-sm font-bold uppercase text-ink"
                          style={{ background: avatarColor(c.name) }}
                        >
                          {c.name.slice(0, 1)}
                        </span>
                      )}
                    </div>
                    <div
                      className={`min-w-0 max-w-[85%] rounded-2xl rounded-tl-md px-3.5 py-2 transition-colors duration-700 ${
                        c.id === flashId ? "bg-marker" : "bg-paper"
                      }`}
                    >
                      {!grouped && (
                        <p className="flex items-baseline gap-2">
                          <span className="truncate text-sm font-bold">{c.name}</span>
                          <time dateTime={c.created_at} className="shrink-0 font-mono text-[11px] text-muted">
                            {formatTime(c.created_at)}
                          </time>
                        </p>
                      )}
                      <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">{c.body}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Composer */}
        {closed ? (
          <p className="border-t border-rule px-5 py-4 text-center text-sm text-muted">Discussion is closed for this issue.</p>
        ) : (
          <form onSubmit={send} className="border-t border-rule px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            {/* Bot check: invisible unless Cloudflare needs a click */}
            <div ref={human.ref} className="mb-2 flex justify-center empty:hidden" />
            {nameSaved ? (
              <p className="mb-2 font-mono text-xs text-muted">
                as <span className="font-bold text-ink">{name}</span> ·{" "}
                <button type="button" onClick={() => setNameSaved(false)} className="underline underline-offset-2 hover:text-ink">
                  change
                </button>
              </p>
            ) : (
              <div className="mb-2">
                <label htmlFor="chat-name" className="sr-only">
                  Your name
                </label>
                <input
                  id="chat-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={24}
                  autoComplete="nickname"
                  placeholder="Your name"
                  className="w-full rounded-full border border-rule bg-white px-4 py-2 text-sm outline-none focus:border-ink focus:ring-4 focus:ring-marker/60"
                />
              </div>
            )}
            <div className="flex items-end gap-2">
              <label htmlFor="chat-body" className="sr-only">
                Message
              </label>
              <textarea
                id="chat-body"
                ref={textRef}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={1}
                maxLength={MAX_BODY}
                placeholder={`What do you think of “${word}”?`}
                className="max-h-32 min-h-[2.75rem] flex-1 resize-none rounded-3xl border border-rule bg-white px-4 py-2.5 text-[15px] outline-none focus:border-ink focus:ring-4 focus:ring-marker/60"
              />
              <button
                type="submit"
                disabled={sending || !body.trim()}
                aria-label="Send message"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-paper transition hover:bg-black disabled:opacity-40"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 19V5M5 12l7-7 7 7" />
                </svg>
              </button>
            </div>
            <div className="mt-1.5 flex justify-between gap-3 px-1 text-xs">
              {error ? (
                <span role="alert" className="text-red-800">
                  {error}
                </span>
              ) : (
                <span className="font-mono text-muted">Public · max {MAX_BODY} characters</span>
              )}
              {body.length > MAX_BODY - 50 && (
                <span className={`shrink-0 font-mono tabular-nums ${body.length >= MAX_BODY ? "text-red-800" : "text-muted"}`}>
                  {body.length}/{MAX_BODY}
                </span>
              )}
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
