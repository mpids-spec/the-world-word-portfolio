import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { SITE } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Contact — The World Word",
  description: "Report a word, ask about a payment, or send a privacy request.",
  alternates: { canonical: "/contact" },
};

const topics = [
  {
    title: "Report a word or link",
    body: "Include the issue number and what's wrong. We review every report.",
    subject: "Report: issue #",
  },
  {
    title: "Payment or refund",
    body: "Include the date, the word, and the email you used at checkout. Late payments are refunded automatically.",
    subject: "Payment question",
  },
  {
    title: "Privacy request",
    body: "Access, correction or deletion of your data (PIPEDA, CCPA). We reply within 30 days.",
    subject: "Privacy request",
  },
  {
    title: "Anything else",
    body: "Press, ideas, bugs, or just hello.",
    subject: "Hello",
  },
];

export default function ContactPage() {
  return (
    <LegalPage
      title="Contact"
      showUpdated={false}
      intro={
        <>
          Email us at{" "}
          <a href={`mailto:${SITE.contactEmail}`} className="font-semibold underline decoration-marker decoration-[3px] underline-offset-4">
            {SITE.contactEmail}
          </a>
          . Pick a topic below to start an email with the right subject.
        </>
      }
    >
      <ul className="!mt-0 !list-none !pl-0 grid gap-3 sm:grid-cols-2">
        {topics.map((t) => (
          <li key={t.title} className="!mt-0">
            <a
              href={`mailto:${SITE.contactEmail}?subject=${encodeURIComponent(t.subject)}`}
              className="block h-full rounded-[6px] border border-rule bg-sheet px-5 py-4 !no-underline transition hover:border-ink hover:bg-white"
            >
              <span className="block font-display text-lg font-bold">{t.title}</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted">{t.body}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">
        Before writing, the <Link href="/rules">Rules</Link>, <Link href="/terms">Terms</Link> and{" "}
        <Link href="/privacy">Privacy Policy</Link> may already answer your question.
      </p>
    </LegalPage>
  );
}
