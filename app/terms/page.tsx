import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { SITE, governingLaw } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Terms of Service — The World Word",
  description: "The terms for using The World Word and buying an issue.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  const mail = <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>;
  return (
    <LegalPage
      title="Terms of Service"
      intro={
        <>
          These terms are an agreement between you and {SITE.operator} (&ldquo;we&rdquo;, &ldquo;us&rdquo;), which runs The World
          Word. By using the site or buying an issue, you agree to them and to the <Link href="/rules">Rules</Link>.
        </>
      }
    >
      <h2>1. What The World Word is</h2>
      <p>
        The homepage shows one word at a time. Anyone can replace it by buying the next issue. Each issue is numbered, and
        issue #N costs N dollars. Every past word stays in the public archive.
      </p>

      <h2>2. What you are buying</h2>
      <ul>
        <li>
          You buy the right to have your word, signature and optional link shown as the current word on the homepage until
          the next issue is bought, and to have it listed in the archive afterwards.
        </li>
        <li>
          <strong>There is no minimum time on top.</strong> Someone may buy the next issue a moment after yours.
        </li>
        <li>You don&apos;t buy ownership of the site, the issue number, or any word.</li>
      </ul>

      <h2>3. Eligibility</h2>
      <p>
        You must be at least 18, or the age of majority where you live, and able to make a payment. You are responsible for
        what you submit.
      </p>

      <h2>4. Price and payment</h2>
      <ul>
        <li>Issue #N costs N US dollars, wherever you are. Your bank may add its own fee if your card is in another currency.</li>
        <li>The price is locked when your payment starts. You then have 3 minutes to complete it.</li>
        <li>
          If someone is already paying, you wait in a queue. When it is your turn you have 30 seconds to start payment, or you
          lose your place.
        </li>
        <li>
          Payments are processed by Stripe. We never see or store your card number. Prices include any fees we charge. Your
          bank may add its own fees, for example for currency conversion.
        </li>
      </ul>

      <h2>5. Refunds</h2>
      <ul>
        <li>
          <strong>Late payments:</strong> if your payment completes after the issue was already taken, we refund it in full
          automatically.
        </li>
        <li>
          <strong>Rule violations:</strong> no refund if your word, signature or link is removed for breaking the{" "}
          <Link href="/rules">Rules</Link>.
        </li>
        <li>
          Otherwise, payments are final once your word is published, except where the law requires a refund. If something
          went wrong on our side, contact us at {mail}.
        </li>
      </ul>

      <h2>6. Your content</h2>
      <ul>
        <li>You keep any rights you have in what you submit.</li>
        <li>
          You give us a worldwide, royalty-free, non-exclusive, permanent licence to display, store, reproduce and share your
          word, signature, link and image (the logo or photo you upload, or the one we take from your link) on the site, in
          the archive, in share images and in promotion of the site. We may resize, crop and convert the image.
        </li>
        <li>
          You confirm that you have the right to submit it, including the right to use any logo or photo and the consent of
          anyone shown in it, and that it follows the Rules.
        </li>
        <li>We may remove any word, signature, link or image at our discretion, including to comply with the law.</li>
      </ul>

      <h2>7. Things you must not do</h2>
      <ul>
        <li>Break the Rules, or use the site to break the law.</li>
        <li>Try to block the queue, get around rate limits, or interfere with payments or the site.</li>
        <li>Scrape the site in a way that harms it, or try to access the admin area or other people&apos;s data.</li>
      </ul>

      <h2>8. Availability</h2>
      <p>
        We try to keep the site running, but it is provided &ldquo;as is&rdquo; without guarantees. It may be down, slow or
        changed at any time. We may end the service. If we do, the archive may stop being available.
      </p>

      <h2>9. Liability</h2>
      <p>
        To the extent the law allows, we are not liable for indirect or consequential losses, and our total liability for
        any claim about the site is limited to the amount you paid us in the 12 months before the claim. Nothing in these
        terms limits rights you have under consumer protection law that cannot be excluded.
      </p>

      <h2>10. Governing law</h2>
      <p>These terms are governed by {governingLaw()}. Courts there have jurisdiction, unless your local law says otherwise.</p>

      <h2>11. Changes</h2>
      <p>
        We may update these terms. The date at the top shows the latest version. Changes don&apos;t affect issues bought
        before the change.
      </p>

      <h2>12. Contact</h2>
      <p>Questions about these terms: {mail}.</p>
    </LegalPage>
  );
}
