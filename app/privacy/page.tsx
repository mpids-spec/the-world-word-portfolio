import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { SITE } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Privacy Policy — The World Word",
  description: "What data The World Word collects, why, and your rights under PIPEDA and the CCPA.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  const mail = <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>;
  return (
    <LegalPage
      title="Privacy Policy"
      intro="We collect as little as we can. No accounts, no advertising, analytics cookies only if you say yes, and we never sell your data."
    >
      <h2>Who is responsible</h2>
      <p>
        {SITE.operator} runs The World Word and is responsible for your personal information. Our privacy contact
        (the person accountable under Canada&apos;s PIPEDA) can be reached at {mail}.
      </p>

      <h2>What we collect</h2>
      <h3>When you buy an issue</h3>
      <ul>
        <li>
          <strong>Your word, signature and optional link.</strong> These are public: they appear on the homepage, in the
          archive, and in share images.
        </li>
        <li>
          <strong>Your image, if any.</strong> A logo or photo you upload, or, if you don&apos;t, the logo or picture of the
          site you link to. It is <strong>public</strong>, shown next to your word. We resize it to 256×256, convert it to
          WebP and <strong>remove all metadata</strong> (such as camera details and GPS location) before storing it in
          Supabase Storage. It is checked by Google Cloud Vision SafeSearch for nudity and violence. If your payment
          doesn&apos;t complete, an uploaded image is deleted within a day.
        </li>
        <li>
          <strong>Your country</strong>, detected from your IP address by our host, for anonymous statistics. We store the
          country code, not the address.
        </li>
        <li>
          <strong>Payment details</strong> go directly to Stripe. Stripe collects your email and card details; we only see
          the payment status, amount and currency. See{" "}
          <a href="https://stripe.com/privacy" rel="noopener" target="_blank">Stripe&apos;s privacy policy</a>.
        </li>
      </ul>
      <h3>When you post in a discussion</h3>
      <ul>
        <li>
          <strong>The name and message you write.</strong> Both are public, shown next to the word they discuss. Use a
          nickname if you prefer; we don&apos;t ask for your real name or email.
        </li>
        <li>
          <strong>A salted hash of your IP address</strong> stored with the message, used only to stop spam and abuse.
        </li>
        <li>Your browser remembers the name you used, so you don&apos;t have to type it again.</li>
      </ul>
      <h3>When you visit</h3>
      <ul>
        <li>
          <strong>A salted, one-way hash of your IP address</strong>, used to count unique visitors per day, to limit each
          person to 3 queued applications, and to rate-limit requests against abuse. We cannot turn the hash back into
          your IP. The same hash records that you saw the word on top, to show how many people saw each word.
        </li>
        <li>
          <strong>When you click a buyer&apos;s link</strong>, we record the same salted hash of your IP address, your
          device type (desktop or mobile) and your country, to count unique clicks on that link. The same visitor counts
          once per link per 24 hours. Kept 12 months.
        </li>
        <li>
          <strong>A random device id</strong> kept in your browser&apos;s local storage, so an open page can be counted
          in the &ldquo;online now&rdquo; number. We store only a salted hash of it, for about 10 minutes.
        </li>
        <li>
          <strong>Anonymous usage statistics</strong> (pages viewed, referrer, country, device type) through Vercel Web
          Analytics, which uses no cookies and doesn&apos;t identify you.
        </li>
        <li>
          <strong>Google Analytics, only if you click &ldquo;Accept&rdquo;</strong> on the cookie banner: pages viewed,
          how you arrived, approximate location, device and browser, measured with Google Analytics cookies. If you
          decline, Google Analytics never loads.
        </li>
        <li>Standard server logs kept by our hosting provider for security.</li>
      </ul>

      <h2>Why we use it</h2>
      <ul>
        <li>To publish your word and run the queue and payments.</li>
        <li>To prevent fraud, abuse and spam, and to moderate content.</li>
        <li>To refund payments automatically when required.</li>
        <li>To understand, in aggregate, how the site is used.</li>
      </ul>
      <p>
        We rely on your consent when you submit a word, and on our legitimate need to operate and protect the site. We
        don&apos;t use your data for advertising or profiling.
      </p>

      <h2 id="cookies">Cookies</h2>
      <p>These cookies are needed for the site to work, so they don&apos;t require consent:</p>
      <ul>
        <li>
          <code>tww_admin</code>: keeps a moderator signed in to the admin area.
        </li>
        <li>
          <code>tww_vid</code>: a random id, set only when you like a word, so each visitor can like a word once. It is
          stored on our side only as a salted hash and is not linked to anything else.
        </li>
        <li>
          <code>tww_country</code>: only when testing prices with <code>?country=</code> (disabled on the live site).
        </li>
      </ul>
      <p>
        <strong>Analytics cookies (only with your consent):</strong> Google Analytics sets <code>_ga</code> and{" "}
        <code>_ga_*</code> cookies (up to 2 years) to tell visits apart. You can change your choice any time with
        &ldquo;Cookie settings&rdquo; at the bottom of every page.
      </p>
      <p>Your browser&apos;s local storage remembers your cookie choice and your place in the queue.</p>

      <h2>Who we share it with</h2>
      <p>We share data only with the services that run the site, under contracts that protect it:</p>
      <ul>
        <li><strong>Stripe</strong>: payments and refunds.</li>
        <li><strong>Supabase</strong>: our database and image storage (servers in the United States).</li>
        <li>
          <strong>Google Cloud Vision</strong>: checks images for nudity and violence before they go live. See{" "}
          <a href="https://policies.google.com/privacy" rel="noopener" target="_blank">Google&apos;s privacy policy</a>.
        </li>
        <li><strong>Vercel</strong>: hosting and cookie-free analytics.</li>
        <li>
          <strong>Google Analytics</strong> (only if you accept analytics cookies): usage statistics. See{" "}
          <a href="https://policies.google.com/privacy" rel="noopener" target="_blank">Google&apos;s privacy policy</a>.
        </li>
        <li>
          <strong>Cloudflare Turnstile</strong>: when you buy a word or post in a discussion, Cloudflare checks in the
          background that you are a person, not a bot. It may see your IP address and browser details for this check.
          See{" "}
          <a href="https://www.cloudflare.com/turnstile-privacy-policy/" rel="noopener" target="_blank">its privacy notice</a>.
        </li>
        <li><strong>Google Web Risk</strong>: the link you submit is checked against Google&apos;s list of unsafe sites, and checked again at most once a day while people click it.</li>
      </ul>
      <p>
        Some of these providers store data outside Canada, mainly in the United States, where it may be accessible to
        authorities under local law. We may also disclose information if the law requires it.
      </p>
      <p>
        <strong>We do not sell or &ldquo;share&rdquo; personal information</strong> as those terms are defined in the
        California Consumer Privacy Act (CCPA), and we have not done so in the past 12 months.
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Published words, signatures and links: permanently, as part of the public archive (unless removed).</li>
        <li>Discussion messages: as long as the issue page exists, unless removed by a moderator or at your request.</li>
        <li>Application and payment records: as long as needed for accounting and legal obligations, generally up to 7 years.</li>
        <li>Hashed visitor records: 30 days. Link click records: 12 months. Rate-limit records: 1 day.</li>
      </ul>

      <h2>Your rights</h2>
      <p>
        <strong>In Canada (PIPEDA)</strong>, you can ask to access the personal information we hold about you, ask us to
        correct it, and withdraw consent (subject to legal and contractual limits). You can complain to the{" "}
        <a href="https://www.priv.gc.ca/" rel="noopener" target="_blank">Office of the Privacy Commissioner of Canada</a>.
      </p>
      <p>
        <strong>In California (CCPA/CPRA)</strong>, you have the right to know what personal information we collect, use and
        disclose; to delete it; to correct it; to opt out of its sale or sharing (we don&apos;t sell or share it); to limit use
        of sensitive information (we don&apos;t collect any); and not to be discriminated against for using these rights.
      </p>
      <p>
        To use any of these rights, email {mail}. Include the issue number or the date and word of your application so we
        can find it. We&apos;ll respond within 30 days (45 days under the CCPA). We may need to verify your request, for example
        by matching the email you used with Stripe.
      </p>
      <p>
        Removing a published word from the archive is possible on request, but copies may already exist elsewhere on the
        internet that we can&apos;t control.
      </p>

      <h2>Children</h2>
      <p>The site is not meant for children under 13, and buying an issue requires being an adult. We don&apos;t knowingly collect data from children.</p>

      <h2>Security</h2>
      <p>
        We use encrypted connections, store IP addresses only as salted hashes, restrict database access to our server, and
        never handle card data ourselves.
      </p>

      <h2>Changes</h2>
      <p>If we change this policy, we&apos;ll update the date at the top. Significant changes will be noted on the homepage.</p>
    </LegalPage>
  );
}
