import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { SITE } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Rules — The World Word",
  description: "What words, signatures and links are allowed on The World Word, and how moderation works.",
  alternates: { canonical: "/rules" },
};

export default function RulesPage() {
  return (
    <LegalPage
      title="Rules"
      intro="One word for the whole internet works because everyone can see it. These rules keep it that way."
    >
      <h2>The word</h2>
      <ul>
        <li>One word, 2 to 24 letters.</li>
        <li>English letters only (A–Z). No spaces, digits, symbols, emoji or accents.</li>
        <li>Capitalisation is kept exactly as you type it.</li>
      </ul>

      <h2>The signature</h2>
      <ul>
        <li>Up to 40 characters. It is shown under your word and in the archive.</li>
        <li>Don&apos;t sign as someone else, and don&apos;t put anyone&apos;s private information in it.</li>
      </ul>

      <h2>The link (optional)</h2>
      <ul>
        <li>
          Must start with <strong>https://</strong>. Only the domain is shown, and links are marked{" "}
          <code>nofollow ugc</code>, so they carry no search-engine ranking.
        </li>
        <li>No link shorteners (bit.ly, t.co, tinyurl and similar), no IP addresses.</li>
        <li>Every link is checked against Google’s list of unsafe sites (Web Risk) when you apply and again when it goes live.</li>
      </ul>

      <h2>The image (optional)</h2>
      <ul>
        <li>You can add a logo or photo (JPG, PNG or WebP, up to 2 MB). It is shown small and round next to your signature.</li>
        <li>
          If you don&apos;t add one and you added a link, we try to use that site&apos;s own logo or picture. Otherwise we
          show your initial.
        </li>
        <li>
          Every image is checked automatically for nudity and violence before it goes live, and a moderator can remove any
          image at any time.
        </li>
        <li>
          Not allowed: <strong>nudity or sexual content</strong>, <strong>violence or gore</strong>,{" "}
          <strong>other people&apos;s faces without their consent</strong>, and <strong>logos or artwork you don&apos;t have the
          right to use</strong>.
        </li>
      </ul>

      <h2>Not allowed</h2>
      <p>Words, signatures, links or images that:</p>
      <ul>
        <li>are slurs, hate speech, or attack people for who they are;</li>
        <li>are sexually explicit, or sexualise minors in any way;</li>
        <li>threaten, harass or target a real private person;</li>
        <li>share personal information (names with addresses, phone numbers, IDs and so on);</li>
        <li>impersonate a person, brand or organisation, or mislead people about who you are;</li>
        <li>promote violence, terrorism, self-harm or illegal activity;</li>
        <li>lead to malware, phishing, scams, or adult content;</li>
        <li>infringe someone else&apos;s trademark or other rights.</li>
      </ul>
      <p>An automatic filter blocks common profanity. A human moderator handles everything else.</p>

      <h2>The discussion</h2>
      <ul>
        <li>Every issue has its own discussion. Anyone can post with a name of their choice; there are no accounts.</li>
        <li>Messages are public and up to 500 characters. Links aren&apos;t allowed, to keep spam out.</li>
        <li>The same rules apply as for words: no hate, harassment, personal information, sexual content or scams.</li>
        <li>A moderator can remove any message. Posting is rate-limited.</li>
        <li>When a word is removed by a moderator, its discussion is closed.</li>
      </ul>

      <h2>Moderation</h2>
      <ul>
        <li>A moderator can remove a word (it then shows as &ldquo;removed by moderator&rdquo; everywhere) or remove only its link.</li>
        <li>A removed word still counts as its issue. The next issue keeps its normal price.</li>
        <li>
          <strong>No refund if your word, signature or link is removed for breaking these rules.</strong>
        </li>
        <li>
          To report something, email <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a> with the issue number.
        </li>
      </ul>

      <h2>Payments and refunds, in short</h2>
      <ul>
        <li>Issue #N costs N US dollars, for everyone. The price is locked when your payment starts.</li>
        <li>If your payment arrives after someone else already took that issue, you are refunded in full automatically.</li>
        <li>
          Otherwise payments are final. Your word stays until someone buys the next issue, which could be seconds or years.
          Full details are in the <Link href="/terms">Terms</Link>.
        </li>
      </ul>
    </LegalPage>
  );
}
