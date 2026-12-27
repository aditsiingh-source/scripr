import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getNiftyIndex } from "@/lib/data";

export const metadata: Metadata = {
  title: "Terms of Service · scripr.in",
  description:
    "Terms of Service, disclaimers, and conditions for using scripr.in, operated by rrainbbow consultancy.",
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

export default function TermsPage() {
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
          href="/privacy"
          className="hover:text-[var(--text-primary)] transition-colors"
        >
          Privacy Policy →
        </Link>
      </div>

      <header className="mb-10 border-b border-[var(--border-subtle)] pb-6">
        <h1 className="font-display text-[clamp(30px,5vw,44px)] font-semibold tracking-[-0.03em] leading-[1.1]">
          Terms of Service
        </h1>
        <p className="mt-2.5 text-[13px] text-[var(--text-muted)]">
          Last updated {lastUpdated} (latest market close)
        </p>
      </header>

      <div className="space-y-8 text-[14.5px] leading-[1.7] text-[var(--text-secondary)]">
        <p>
          Welcome to <strong className="text-[var(--text-primary)]">scripr.in</strong>. These services (&ldquo;Services&rdquo;)
          are provided by <strong className="text-[var(--text-primary)]">rrainbbow consultancy</strong> through its
          website at <strong className="text-[var(--text-primary)]">scripr.in</strong> (the &ldquo;Site&rdquo;). By
          accessing or using our Services, you agree to these Terms of Service. Please read them carefully.
        </p>

        <section className="space-y-3">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            1. Terms
          </h2>
          <p>
            By accessing the Site, you agree to be bound by these Terms of Service, all applicable laws and regulations,
            and agree that you are responsible for compliance with any applicable local laws. If you do not agree with
            any of these terms, you are prohibited from using or accessing this Site. The materials contained on this
            website are protected by applicable copyright and trademark law. Company names and logos displayed on the
            Site belong to their respective owners and are used solely for identification.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            2. Service License
          </h2>
          <p>
            <strong className="text-[var(--text-primary)]">a.</strong> Permission is granted to use the materials
            (information, charts, summaries, or software) on the Site for personal, non-commercial transitory viewing
            only. This is the grant of a license, not a transfer of title, and under this license you may not:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>modify or copy the materials for redistribution;</li>
            <li>use the materials for any commercial purpose, or for any public display (commercial or non-commercial) without written permission;</li>
            <li>attempt to scrape in bulk, decompile, or reverse engineer any software contained on the Site;</li>
            <li>remove any copyright or other proprietary notations from the materials; or</li>
            <li>transfer the materials to another person or &ldquo;mirror&rdquo; the materials on any other server.</li>
          </ul>
          <p>
            <strong className="text-[var(--text-primary)]">b.</strong> This license shall automatically terminate if you
            violate any of these restrictions and may be terminated by us at any time.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            3. Educational Purpose &amp; Not Investment Advice
          </h2>
          <p>
            All content on scripr.in — including company summaries, charts, ratios, peer averages, trend stages, and
            market views — is provided strictly for <strong className="text-[var(--text-primary)]">personal study and educational purposes only</strong>.{" "}
            <strong className="text-[var(--text-primary)]">rrainbbow consultancy is not a SEBI-registered investment advisor or research analyst.</strong>{" "}
            Nothing on this Site constitutes investment, financial, legal, or tax advice, or a recommendation to buy,
            sell, or hold any security. Please consult a qualified, SEBI-registered advisor and perform your own due
            diligence before making any investment decision.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            4. Disclaimer and Warranties
          </h2>
          <p>
            The materials on the Site are provided on an &ldquo;as is&rdquo; basis. We make no warranties, expressed or
            implied, and hereby disclaim and negate all other warranties including, without limitation, implied
            warranties of merchantability, fitness for a particular purpose, or non-infringement of intellectual
            property or other violation of rights.
          </p>
          <p>
            Financial data, charts, and automated labels displayed on the Site are sourced and processed using automated
            pipelines from public and third-party sources. Automated formulas and data feeds are prone to errors,
            omissions, or delays. We do not warrant the accuracy, reliability, completeness, timeliness, or continuity
            of any data or content on the Site, and may modify content at any time without notice or commitment to
            update it.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            5. Liability for our Services
          </h2>
          <p className="uppercase text-[13px] tracking-[0.01em] text-[var(--text-secondary)]">
            We, rrainbbow consultancy, will not be responsible for lost profits, revenues, or data, financial losses, or
            indirect, special, consequential, exemplary, or punitive damages. To the maximum extent permitted by law,
            our total liability for any claims under these Terms is limited to the amount you paid us to use the
            Services (which is zero for free access). In all cases, we will not be liable for any loss or damage that
            arises from your use of or reliance on the Site.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            6. Links
          </h2>
          <p>
            We have not reviewed all external links that may appear on the Site and are not responsible for the contents
            of any linked website. The inclusion of any link does not imply endorsement. Use of any linked website is at
            the user&apos;s own risk.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            7. Modifications
          </h2>
          <p>
            These Terms of Service may be updated from time to time. We will revise the &ldquo;Last updated&rdquo; date
            at the top of this page to reflect changes. It is your responsibility to review this page periodically. By
            continuing to use the Site after updates are posted, you agree to be bound by the then-current version.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            8. Governing Law
          </h2>
          <p>
            These Terms of Service are governed by and construed in accordance with the laws of India, and you
            irrevocably submit to the exclusive jurisdiction of the courts in{" "}
            <strong className="text-[var(--text-primary)]">Dewas, Madhya Pradesh</strong>.
          </p>
        </section>

        <section className="space-y-2 border-t border-[var(--border-subtle)] pt-6">
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            9. Contact Us
          </h2>
          <p>
            In order to resolve a complaint regarding the Site or to receive further information regarding use of the
            Site, please contact us at:
          </p>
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
