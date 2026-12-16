"use client";

import { useFormState, useFormStatus } from "react-dom";
import { login, type ActionState } from "./actions";

export function LoginForm() {
  const [state, action] = useFormState<ActionState, FormData>(login, {});
  return (
    <form action={action} className="mx-auto mt-16 max-w-sm space-y-4 rounded-[6px] border border-rule bg-sheet p-6">
      <h1 className="font-display text-2xl font-extrabold">Admin</h1>
      <div>
        <label htmlFor="password" className="font-mono text-xs uppercase tracking-wider text-muted">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          className="mt-1 w-full rounded-md border border-rule bg-white px-3 py-2.5 outline-none focus:border-ink focus:ring-4 focus:ring-marker/60"
        />
      </div>
      {state.error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-900">
          {state.error}
        </p>
      )}
      <Submit label="Sign in" />
    </form>
  );
}

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-full bg-ink px-6 py-3 font-display font-semibold text-paper hover:bg-black disabled:opacity-60"
    >
      {pending ? "…" : label}
    </button>
  );
}

/** Small form button for an admin server action, with optional confirm(). */
export function ActionButton({
  action,
  fields,
  label,
  confirmText,
  tone = "default",
}: {
  action: (formData: FormData) => Promise<void>;
  fields: Record<string, string>;
  label: string;
  confirmText?: string;
  tone?: "default" | "danger";
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (confirmText && !window.confirm(confirmText)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <SmallSubmit label={label} tone={tone} />
    </form>
  );
}

function SmallSubmit({ label, tone }: { label: string; tone: "default" | "danger" }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`whitespace-nowrap rounded-full border px-3 py-1 font-mono text-xs transition disabled:opacity-50 ${
        tone === "danger"
          ? "border-red-800 text-red-800 hover:bg-red-800 hover:text-white"
          : "border-ink text-ink hover:bg-ink hover:text-paper"
      }`}
    >
      {pending ? "…" : label}
    </button>
  );
}
