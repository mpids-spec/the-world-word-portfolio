import type { Metadata } from "next";
import Link from "next/link";
import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { formatPrice } from "@/lib/price";
import { formatDate } from "@/lib/duration";
import { linkDomain } from "@/lib/issues";
import { advanceQueue } from "@/lib/queue";
import type { Application, Issue } from "@/lib/types";
import { ActionButton, LoginForm } from "./AdminForms";
import {
  adminCancelApplication,
  logout,
  refundApplication,
  setCommentHidden,
  setIssueHidden,
  setLinkHidden,
  removeAvatar,
} from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin — The World Word", robots: { index: false, follow: false } };

const STATUS_STYLE: Record<string, string> = {
  queued: "bg-sky-100 text-sky-900",
  paying: "bg-marker text-ink",
  paid: "bg-emerald-100 text-emerald-900",
  expired: "bg-rule text-muted",
  cancelled: "bg-rule text-muted",
  refunded: "bg-red-100 text-red-900",
};

export default async function AdminPage() {
  if (!isAdmin()) {
    return (
      <main className="px-4">
        <LoginForm />
      </main>
    );
  }

  // Expire stale payers/turns so the queue table shows the real state.
  await advanceQueue();

  const db = getSupabaseAdmin();
  const [{ data: issues }, { data: applications }, { data: queue }, { data: comments }] = await Promise.all([
    db.from("issues").select("*").order("id", { ascending: false }).limit(100),
    db.from("applications").select("*").order("created_at", { ascending: false }).limit(100),
    db.from("applications").select("*").in("status", ["queued", "paying"]).order("created_at", { ascending: true }),
    db.from("comments").select("id, issue_id, name, body, hidden, created_at").order("created_at", { ascending: false }).limit(100),
  ]);
  const stripeTest = (process.env.STRIPE_SECRET_KEY ?? "").startsWith("sk_test_");
  const stripeBase = `https://dashboard.stripe.com${stripeTest ? "/test" : ""}`;

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink pb-4">
        <div>
          <h1 className="font-display text-3xl font-black">Admin</h1>
          <p className="font-mono text-xs text-muted">
            Stripe: {stripeTest ? "test mode" : "LIVE mode"} · <Link href="/" className="underline">site</Link> ·{" "}
            <Link href="/admin/sources" className="underline">sources</Link>
          </p>
        </div>
        <form action={logout}>
          <button type="submit" className="rounded-full border border-ink px-4 py-1.5 font-mono text-sm hover:bg-ink hover:text-paper">
            Sign out
          </button>
        </form>
      </header>

      {/* Queue */}
      <Section title={`Queue (${queue?.length ?? 0})`}>
        {!queue?.length ? (
          <p className="text-muted">Nobody is paying or waiting.</p>
        ) : (
          <Table head={["Status", "Word", "Signature", "Issue / price", "Created", "Deadline", ""]}>
            {(queue as Application[]).map((a) => (
              <tr key={a.id}>
                <Td>
                  <StatusBadge status={a.status === "queued" && a.turn_expires_at ? "your turn" : a.status} />
                </Td>
                <Td className="font-display font-bold">{a.word}</Td>
                <Td>{a.signature}</Td>
                <Td>{a.issue_number ? `#${a.issue_number} · ${formatPrice({ amount: a.amount!, currency: a.currency })}` : a.currency}</Td>
                <Td>{formatDate(a.created_at)}</Td>
                <Td>{a.turn_expires_at ? formatDate(a.turn_expires_at) : a.expires_at ? formatDate(a.expires_at) : "—"}</Td>
                <Td>
                  <ActionButton action={adminCancelApplication} fields={{ id: a.id }} label="Cancel" confirmText={`Cancel "${a.word}"? They lose their place.`} />
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Section>

      {/* Issues */}
      <Section title="Issues">
        {!issues?.length ? (
          <p className="text-muted">No issues yet.</p>
        ) : (
          <Table head={["#", "Word", "Signature", "Link", "Price", "Country", "Published", "Moderation"]}>
            {(issues as Issue[]).map((i) => (
              <tr key={i.id} className={i.hidden ? "opacity-60" : ""}>
                <Td>
                  <Link href={`/issue/${i.id}`} className="underline">
                    #{i.id}
                  </Link>
                </Td>
                <Td className="font-display font-bold">
                  {i.word} {i.hidden && <StatusBadge status="hidden" />}
                </Td>
                <Td>{i.signature}</Td>
                <Td>
                  {i.link ? (
                    <a href={i.link} target="_blank" rel="nofollow noopener noreferrer" className={`underline ${i.link_hidden ? "line-through" : ""}`}>
                      {linkDomain(i.link)}
                    </a>
                  ) : (
                    "—"
                  )}
                </Td>
                <Td>{formatPrice({ amount: i.amount, currency: i.currency })}</Td>
                <Td>{i.country}</Td>
                <Td>{formatDate(i.published_at)}</Td>
                <Td>
                  <div className="flex gap-2">
                    <ActionButton
                      action={setIssueHidden}
                      fields={{ id: String(i.id), value: String(!i.hidden) }}
                      label={i.hidden ? "Unhide" : "Hide"}
                      tone={i.hidden ? "default" : "danger"}
                      confirmText={i.hidden ? undefined : `Hide "${i.word}" everywhere? It will show as "removed by moderator".`}
                    />
                    {i.link && (
                      <ActionButton
                        action={setLinkHidden}
                        fields={{ id: String(i.id), value: String(!i.link_hidden) }}
                        label={i.link_hidden ? "Show link" : "Hide link"}
                      />
                    )}
                    {i.avatar_path && (
                      <ActionButton
                        action={removeAvatar}
                        fields={{ id: String(i.id) }}
                        label="Remove image"
                        tone="danger"
                        confirmText={`Delete the image of "${i.word}"? The initial will show instead.`}
                      />
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Section>

      {/* Discussion */}
      <Section title="Discussion (latest 100)">
        {!comments?.length ? (
          <p className="text-muted">No messages yet.</p>
        ) : (
          <Table head={["Time", "Issue", "Name", "Message", ""]}>
            {(comments as { id: string; issue_id: number; name: string; body: string; hidden: boolean; created_at: string }[]).map((c) => (
              <tr key={c.id} className={c.hidden ? "opacity-50" : ""}>
                <Td>{formatDate(c.created_at)}</Td>
                <Td>
                  <Link href={`/issue/${c.issue_id}`} className="underline">
                    #{c.issue_id}
                  </Link>
                </Td>
                <Td className="font-bold">{c.name}</Td>
                <td className="max-w-md px-3 py-2 align-middle">
                  <span className={`line-clamp-3 whitespace-pre-wrap break-words ${c.hidden ? "line-through" : ""}`}>{c.body}</span>
                </td>
                <Td>
                  <ActionButton
                    action={setCommentHidden}
                    fields={{ id: c.id, value: String(!c.hidden) }}
                    label={c.hidden ? "Unhide" : "Hide"}
                    tone={c.hidden ? "default" : "danger"}
                  />
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Section>

      {/* Applications */}
      <Section title="Applications (latest 100)">
        {!applications?.length ? (
          <p className="text-muted">No applications yet.</p>
        ) : (
          <Table head={["Created", "Status", "Word", "Signature", "Link", "Issue / price", "Country", "Stripe", ""]}>
            {(applications as Application[]).map((a) => (
              <tr key={a.id}>
                <Td>{formatDate(a.created_at)}</Td>
                <Td>
                  <StatusBadge status={a.status} />
                </Td>
                <Td className="font-display font-bold">{a.word}</Td>
                <Td>{a.signature}</Td>
                <Td>{a.link ? linkDomain(a.link) : "—"}</Td>
                <Td>{a.issue_number ? `#${a.issue_number} · ${formatPrice({ amount: a.amount!, currency: a.currency })}` : "—"}</Td>
                <Td>{a.country}</Td>
                <Td>
                  {a.stripe_session_id ? (
                    <a href={`${stripeBase}/checkout/sessions/${a.stripe_session_id}`} target="_blank" rel="noopener noreferrer" className="underline">
                      session
                    </a>
                  ) : (
                    "—"
                  )}
                </Td>
                <Td>
                  <div className="flex gap-2">
                    {a.status === "paid" && (
                      <ActionButton
                        action={refundApplication}
                        fields={{ id: a.id }}
                        label="Refund"
                        tone="danger"
                        confirmText={`Refund ${a.amount ? formatPrice({ amount: a.amount, currency: a.currency }) : ""} for "${a.word}" via Stripe? This cannot be undone. The issue stays published unless you hide it.`}
                      />
                    )}
                    {(a.status === "queued" || a.status === "paying") && (
                      <ActionButton action={adminCancelApplication} fields={{ id: a.id }} label="Cancel" />
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 font-display text-xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-[6px] border border-rule bg-sheet">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-rule font-mono text-xs uppercase tracking-wider text-muted">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-3 py-2 font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">{children}</tbody>
      </table>
    </div>
  );
}

function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`whitespace-nowrap px-3 py-2 align-middle ${className}`}>{children}</td>;
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 font-mono text-xs ${STATUS_STYLE[status] ?? "bg-marker-soft text-ink"}`}>{status}</span>
  );
}
