import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getNiftyIndex } from "@/lib/data";

export const metadata: Metadata = {
  title: "Privacy Policy · scripr.in",
  description:
    "How scripr.in, operated by rrainbbow consultancy, handles visitor privacy, local storage, and basic hosting data.",
};

function formatCloseDate(iso: string | null | undefined): string {
  if (!iso) return "December 24, 2026";
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export default function PrivacyPage() {
  const lastUpdated = formatCloseDate(getNiftyIndex().nifty_last_date);

  return (
    <article className="mx-auto w-full max-w-3xl px-4 sm:px-6 pt-12 pb-20 text-[var(--text-primary)]">
      <div className="mb-8 flex items-center justify-between gap-4 text-[12px] text-[var(--text-muted)]">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to scripr.in
        </Link>
        <Link
          href="/terms"
          className="hover:text-[var(--text-primary)] transition-colors"
        >
          Terms of Service →
        </Link>
      </div>

      <header className="mb-10 border-b border-[var(--border-subtle)] pb-6">
        <h1 className="font-display text-[clamp(30px,5vw,44px)] font-semibold tracking-[-0.03em] leading-[1.1]">
          Privacy Policy
        </h1>
        <p className="mt-2.5 text-[13px] text-[var(--text-muted)]">
          Last updated {lastUpdated} (latest market close)
        </p>
      </header>

      <div className="space-y-8 text-[14.5px] leading-[1.7] text-[var(--text-secondary)]">
        <p>
          Thank you for visiting <strong className="text-[var(--text-primary)]">scripr.in</strong>, operated by{" "}
          <strong className="text-[var(--text-primary)]">rrainbbow consultancy</strong> (&ldquo;scripr.in&rdquo;,
          &ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;). We are committed to protecting your privacy and
          explaining clearly what information is (and is not) collected when you use our website. If you have any
          questions about this policy, please contact us at{" "}
          <a
            href="mailto:scripr.in@gmail.com"
            className="underline decoration-[var(--border-strong)] underline-offset-4 text-[var(--text-primary)] hover:opacity-80"
          >
            scripr.in@gmail.com
          </a>
          .
        </p>

        <p>
          This Privacy Policy applies to all pages and features available on{" "}
          <strong className="text-[var(--text-primary)]">https://scripr.in</strong> (the &ldquo;Site&rdquo;). If you
          do not agree with this policy, please discontinue use of the Site.
        </p>

        <nav
          aria-label="Privacy Policy sections"
          className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-[13px]"
        >
          <p className="mb-3 font-medium text-[var(--text-primary)]">Contents</p>
          <ol className="list-decimal list-inside space-y-1.5 text-[var(--text-secondary)]">
            <li><a href="#collect" className="hover:text-[var(--text-primary)]">What information do we collect?</a></li>
            <li><a href="#use" className="hover:text-[var(--text-primary)]">How do we use this information?</a></li>
            <li><a href="#share" className="hover:text-[var(--text-primary)]">Will your information be shared with anyone?</a></li>
            <li><a href="#cookies" className="hover:text-[var(--text-primary)]">Do we use cookies, local storage, or tracking?</a></li>
            <li><a href="#retention" className="hover:text-[var(--text-primary)]">How long is data kept?</a></li>
            <li><a href="#security" className="hover:text-[var(--text-primary)]">How do we keep the Site safe?</a></li>
            <li><a href="#age" className="hover:text-[var(--text-primary)]">Younger visitors &amp; age policy</a></li>
            <li><a href="#rights" className="hover:text-[var(--text-primary)]">What are your privacy rights?</a></li>
            <li><a href="#updates" className="hover:text-[var(--text-primary)]">Do we make updates to this policy?</a></li>
            <li><a href="#contact" className="hover:text-[var(--text-primary)]">How can you contact us?</a></li>
          </ol>
        </nav>

        <section id="collect" className="space-y-3 scroll-mt-20">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            1. What information do we collect?
          </h2>
          <p>
            <strong className="text-[var(--text-primary)]">In short:</strong> We do not require accounts, logins,
            names, phone numbers, or payment details to use scripr.in.
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong className="text-[var(--text-primary)]">Voluntary correspondence:</strong> If you email us at{" "}
              <a href="mailto:scripr.in@gmail.com" className="underline decoration-[var(--border-strong)] underline-offset-4 text-[var(--text-primary)]">
                scripr.in@gmail.com
              </a>
              , we receive your email address and the message you choose to send.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Technical hosting logs:</strong> Like most websites, our
              hosting provider (Vercel) automatically processes standard technical request data (such as IP address,
              browser type, device type, referring URL, and request timestamps) to deliver pages reliably and protect
              against abuse.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Browser preferences (local only):</strong> The Site stores
              small preferences directly inside your own browser&apos;s <code className="text-[12.5px] text-[var(--text-primary)]">localStorage</code>{" "}
              (such as your light/dark theme choice and recent search state when returning to the homepage). This stays
              on your device and is not uploaded to a user database.
            </li>
          </ul>
        </section>

        <section id="use" className="space-y-3 scroll-mt-20">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            2. How do we use this information?
          </h2>
          <p>We use the limited information described above solely to:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Operate, serve, and maintain the Site smoothly across devices.</li>
            <li>Remember your visual preferences (such as dark or light theme) on your own browser.</li>
            <li>Respond to questions, bug reports, or feedback sent to our email address.</li>
            <li>Protect the Site from spam, scraping abuse, security threats, or technical outages.</li>
            <li>Comply with applicable laws and legal obligations.</li>
          </ul>
        </section>

        <section id="share" className="space-y-3 scroll-mt-20">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            3. Will your information be shared with anyone?
          </h2>
          <p>
            <strong className="text-[var(--text-primary)]">In short:</strong> We do not sell, rent, or trade your
            personal information with anyone. Limited technical data may be processed only in these situations:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong className="text-[var(--text-primary)]">Infrastructure &amp; hosting providers:</strong> Our hosting
              and CDN provider processes network requests strictly to serve the Site and keep it secure.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Legal compliance:</strong> If required by applicable law,
              court order, or government authority in India.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Business transfers:</strong> In connection with any future
              reorganization, transfer, or sale of the Site, subject to applicable privacy protections.
            </li>
          </ul>
        </section>

        <section id="cookies" className="space-y-3 scroll-mt-20">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            4. Do we use cookies, local storage, or tracking?
          </h2>
          <p>
            We use <strong className="text-[var(--text-primary)]">Google Analytics</strong> (via Google Tag{" "}
            <code className="text-[12.5px] text-[var(--text-primary)]">G-N499WXSQRY</code>) to understand aggregate
            traffic, live visitor counts, and which pages are most helpful. We do not run third-party advertising
            networks or sell visitor data. In addition, the Site uses browser{" "}
            <code className="text-[12.5px] text-[var(--text-primary)]">localStorage</code> strictly for functional
            convenience:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li><code className="text-[12.5px] text-[var(--text-primary)]">scripr-theme</code> — remembers your light or dark theme preference.</li>
            <li><code className="text-[12.5px] text-[var(--text-primary)]">scripr_gallery_query</code> — restores your directory scroll/search position when navigating back from a stock page.</li>
          </ul>
          <p>
            You can clear or block cookies and browser storage at any time in your browser settings, or use Google&apos;s
            Analytics opt-out browser add-on.
          </p>
        </section>

        <section id="retention" className="space-y-3 scroll-mt-20">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            5. How long is data kept?
          </h2>
          <p>
            Because scripr.in has no user accounts, we do not maintain personal profiles or account databases. Browser{" "}
            <code className="text-[12.5px] text-[var(--text-primary)]">localStorage</code> remains on your device until
            you clear it. Emails sent to us are retained only as long as reasonably needed to reply, resolve your
            request, or comply with applicable law. Hosting logs are retained according to our hosting provider&apos;s
            standard retention schedule.
          </p>
        </section>

        <section id="security" className="space-y-3 scroll-mt-20">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            6. How do we keep the Site safe?
          </h2>
          <p>
            We serve scripr.in over encrypted HTTPS and apply reasonable technical measures to protect the Site. However,
            no method of transmission over the internet is 100% secure, and you access the Site at your own risk.
          </p>
        </section>

        <section id="age" className="space-y-3 scroll-mt-20">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            7. Younger visitors &amp; age policy
          </h2>
          <p>
            scripr.in does not impose a minimum age restriction to read educational business summaries, and we do not
            create user accounts or knowingly collect personal profiles from visitors of any age. All content is
            intended strictly for general learning — real-world investing requires meeting applicable legal and
            brokerage eligibility requirements.
          </p>
        </section>

        <section id="rights" className="space-y-3 scroll-mt-20">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            8. What are your privacy rights?
          </h2>
          <p>
            Since we do not store user accounts, you can remove locally saved preferences anytime by clearing site data
            in your browser. If you have emailed us and would like us to review or delete your correspondence, please
            write to{" "}
            <a href="mailto:scripr.in@gmail.com" className="underline decoration-[var(--border-strong)] underline-offset-4 text-[var(--text-primary)]">
              scripr.in@gmail.com
            </a>
            .
          </p>
        </section>

        <section id="updates" className="space-y-3 scroll-mt-20">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            9. Do we make updates to this policy?
          </h2>
          <p>
            Yes. We may update this Privacy Policy from time to time as features evolve or to stay aligned with
            applicable laws. Any changes will be reflected by updating the &ldquo;Last updated&rdquo; date at the top of
            this page, and the updated version takes effect as soon as it is published.
          </p>
        </section>

        <section id="contact" className="space-y-2 scroll-mt-20 border-t border-[var(--border-subtle)] pt-6">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            10. How can you contact us?
          </h2>
          <p>If you have questions or comments about this policy, please contact us at:</p>
          <address className="not-italic text-[var(--text-primary)] leading-relaxed pt-1">
            rrainbbow consultancy<br />
            Dewas, Madhya Pradesh<br />
            India<br />
            <a
              href="mailto:scripr.in@gmail.com"
              className="underline decoration-[var(--border-strong)] underline-offset-4 hover:opacity-80"
            >
              scripr.in@gmail.com
            </a>
          </address>
        </section>
      </div>

      <div className="mt-12 border-t border-[var(--border-subtle)] pt-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Go Back
        </Link>
      </div>
    </article>
  );
}
