"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check, Minus, X } from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
import { PreCheckoutModal } from "@/components/billing/PreCheckoutModal";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { LEGAL_ENTITY } from "@/config/legal";
import { useAccessGate } from "@/hooks/useAccessGate";
import { useAuthModal } from "@/hooks/useAuthModal";
import {
  AUDIT_PASS_CREDITS_GRANT,
  COMMERCIAL_PLANS,
  getPaidPlanDefinition,
  PRO_MAX_MONITORED_DOMAINS,
  VAT_NOTICE_BILINGUAL,
} from "@/lib/billing/plans";
import { cn } from "@/lib/utils/cn";
import type { PaidTier } from "@/types/scan";

type Verdict = "yes" | "partial" | "no" | "info";

interface ComparisonCell {
  verdict: Verdict;
  text: string;
}

interface ComparisonRow {
  capability: string;
  /** Free header checkers · CDN-locked edge · Parsory Pro. */
  cells: readonly [ComparisonCell, ComparisonCell, ComparisonCell];
}

const COMPARISON_COLUMNS = [
  { title: "Free header checkers", detail: "0 €, audit only" },
  { title: "CDN-locked edge", detail: "$25/mo × 1 domain" },
  { title: "Parsory Pro", detail: `18.95 €/mo · up to ${PRO_MAX_MONITORED_DOMAINS} domains` },
] as const;

/**
 * Agent-surface capabilities only, as publicly documented (checked December
 * 2026). Competitor cells stay conservative: "partial" wherever a vendor
 * offers a narrower variant, never a flat "no".
 */
const COMPARISON_ROWS: readonly ComparisonRow[] = [
  {
    capability: "Instant hosted live MCP server per domain",
    cells: [
      { verdict: "no", text: "Checks for one, hosts nothing" },
      { verdict: "partial", text: "Separate search-only add-on; domain must be a zone on that CDN" },
      { verdict: "yes", text: "4 read-only tools, live per domain" },
    ],
  },
  {
    capability: "Auto-synced hosted /llms.txt & MCP Server Card",
    cells: [
      { verdict: "no", text: "Checks only" },
      { verdict: "no", text: "Not in the plan; self-build on the edge runtime" },
      { verdict: "yes", text: "Re-compiled from every new scan" },
    ],
  },
  {
    capability: "Dual-fetch Raw HTTP vs. Chromium SSR gap",
    cells: [
      { verdict: "no", text: "Requests headers and files, no JS render" },
      { verdict: "no", text: "Converts served HTML, no render diff" },
      { verdict: "yes", text: "Every scan, with retention %" },
    ],
  },
  {
    capability: "Host-agnostic: Shopify, Webflow, WordPress, Vercel, AWS",
    cells: [
      { verdict: "partial", text: "Checks any URL, deploys nothing" },
      { verdict: "no", text: "Domain must route through the CDN" },
      { verdict: "yes", text: "DNS stays where it is" },
    ],
  },
  {
    capability: "10-file SHA-256 self-hostable kit ZIP",
    cells: [
      { verdict: "partial", text: "Fix prompts, no files" },
      { verdict: "no", text: "Edge settings, nothing portable" },
      { verdict: "yes", text: "Unlimited kit downloads" },
    ],
  },
  {
    capability: "Weekly drift monitoring, CI/CD API & Remote MCP",
    cells: [
      { verdict: "partial", text: "On-demand scans, no drift history" },
      { verdict: "no", text: "No readiness drift gate" },
      { verdict: "yes", text: "Weekly rescans, CI gates, API keys & Remote MCP" },
    ],
  },
  {
    capability: "Monthly cost for 5 domains",
    cells: [
      { verdict: "info", text: "0 € (nothing hosted)" },
      { verdict: "info", text: "~$125 (5 × $25 billed monthly; $100 billed yearly)" },
      { verdict: "info", text: "18.95 € in total" },
    ],
  },
];

const VERDICT_META: Record<Exclude<Verdict, "info">, { srLabel: string; Icon: typeof Check; className: string }> = {
  yes: { srLabel: "Yes: ", Icon: Check, className: "text-[#34D399]" },
  partial: { srLabel: "Partly: ", Icon: Minus, className: "text-[#FF8A3D]" },
  no: { srLabel: "No: ", Icon: X, className: "text-[#7D8597]" },
};

/** The Pro accent: one razor hairline from indigo into signal mint, fading out at both ends. */
const PRO_HAIRLINE = "bg-[linear-gradient(90deg,transparent,#6A5CFF_35%,#34D399_75%,transparent)]";
/** The same hairline on a `::before` (literal class, so Tailwind's scanner generates it). */
const PRO_HAIRLINE_BEFORE =
  "relative before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-[linear-gradient(90deg,transparent,#6A5CFF_35%,#34D399_75%,transparent)]";
/** Pro column surface in the comparison: a touch richer than the rows, framed by an indigo inset rail. */
const PRO_COLUMN = "bg-[#141424] shadow-[inset_1px_0_0_rgba(106,92,255,0.2)]";

/** "18.95 €" → amount in tabular mono, currency sign in quieter sans; the visible text stays "18.95 €". */
function splitPrice(display: string): { amount: string; currency: string | null } {
  const match = /^(.*\S)\s*(€)$/.exec(display);
  return match?.[1] && match[2] ? { amount: match[1], currency: match[2] } : { amount: display, currency: null };
}

function VerdictCell({ cell, emphasis = false }: { cell: ComparisonCell; emphasis?: boolean }) {
  if (cell.verdict === "info") {
    return (
      <span className={cn("parsory-tabular font-mono text-[12.5px]", emphasis ? "font-semibold text-[#F5F6FA]" : "text-[#C9CEDB]")}>
        {cell.text}
      </span>
    );
  }
  const meta = VERDICT_META[cell.verdict];
  return (
    <span className="flex items-start gap-2">
      <meta.Icon aria-hidden="true" className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", meta.className)} strokeWidth={2.5} />
      <span className={cn("min-w-0", emphasis ? "text-[#ECEFF9]" : "text-[#9BA3B3]")}>
        <span className="sr-only">{meta.srLabel}</span>
        {cell.text}
      </span>
    </span>
  );
}

function ComparisonMatrix() {
  return (
    <section aria-labelledby="pricing-compare-title" className="mt-16">
      <div className="max-w-2xl">
        <h2 id="pricing-compare-title" className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#F5F6FA] sm:text-[1.75rem]">
          How Pro compares
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-[#9BA3B3]">
          Agent-surface capabilities only, as each option documents them publicly. Parsory works next to your existing
          host instead of in front of it.
        </p>
      </div>

      {/* Desktop: one hairline table */}
      <div className="mt-6 hidden overflow-hidden rounded-2xl border border-white/[0.08] md:block">
        <table className="w-full table-fixed text-left text-[13px]">
          <caption className="sr-only">Parsory Pro compared with free header checkers and a CDN-locked edge plan</caption>
          <colgroup>
            <col className="w-[28%]" />
            <col className="w-[22%]" />
            <col className="w-[25%]" />
            <col className="w-[25%]" />
          </colgroup>
          <thead className="border-b border-white/[0.08] bg-[#0C0C14]">
            <tr>
              <th scope="col" className="px-5 py-4 align-bottom text-xs font-medium text-[#8A93A5]">
                Capability
              </th>
              {COMPARISON_COLUMNS.map((column, index) => (
                <th
                  key={column.title}
                  scope="col"
                  className={cn("px-5 py-4 align-bottom", index === 2 && PRO_HAIRLINE_BEFORE, index === 2 && PRO_COLUMN)}
                >
                  <span className={cn("block text-[13px] font-semibold", index === 2 ? "text-[#F5F6FA]" : "text-[#E6E9F5]")}>
                    {column.title}
                  </span>
                  <span
                    className={cn(
                      "parsory-tabular mt-0.5 block font-mono text-[11px] font-normal",
                      index === 2 ? "text-[#B5BCCB]" : "text-[#7D8597]",
                    )}
                  >
                    {column.detail}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06] bg-[#101018]">
            {COMPARISON_ROWS.map((row) => (
              <tr key={row.capability}>
                <th scope="row" className="px-5 py-3.5 align-top text-[13px] font-medium text-[#E6E9F5]">
                  {row.capability}
                </th>
                {row.cells.map((cell, index) => (
                  <td key={index} className={cn("px-5 py-3.5 align-top", index === 2 && PRO_COLUMN)}>
                    <VerdictCell cell={cell} emphasis={index === 2} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: one card per capability */}
      <ul className="mt-6 space-y-3 md:hidden">
        {COMPARISON_ROWS.map((row) => (
          <li key={row.capability} className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#101018]">
            <p className="border-b border-white/[0.06] px-4 py-3 text-[13px] font-medium text-[#E6E9F5]">{row.capability}</p>
            <dl className="divide-y divide-white/[0.05]">
              {row.cells.map((cell, index) => (
                <div
                  key={index}
                  className={cn("grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 px-4 py-2.5 text-xs", index === 2 && PRO_COLUMN)}
                >
                  <dt className={cn(index === 2 ? "font-medium text-[#F5F6FA]" : "text-[#7D8597]")}>
                    {COMPARISON_COLUMNS[index]?.title}
                  </dt>
                  <dd className="min-w-0">
                    <VerdictCell cell={cell} emphasis={index === 2} />
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      <p className="mt-4 max-w-4xl text-[11.5px] leading-relaxed text-[#7D8597]">
        Sources: public plan pages and product documentation, checked December 2026. The CDN column reflects a per-domain Pro
        plan ($25/month billed monthly, $20/month billed yearly) and its agent features; such plans also bundle CDN and
        security features outside this comparison. Free header checkers are free URL audits that request headers and
        well-known files without hosting anything. Parsory prices are EUR final prices, 0% VAT pursuant to § 19 UStG.
      </p>
    </section>
  );
}

const CANCELLATION_GATE_REASON = "Private Preview — verify your whitelisted email to open the cancellation form.";

function Mono({ children }: { children: ReactNode }) {
  return <span className="parsory-tabular font-mono text-[12.5px] text-[#E6E9F5]">{children}</span>;
}

/** The four questions technical buyers ask at the point of purchase, answered from the plan constants. */
function BuyerFaq() {
  const pass = getPaidPlanDefinition("audit_pass");
  const pro = getPaidPlanDefinition("pro_monthly");
  const faqs: ReadonlyArray<{ question: string; answer: ReactNode }> = [
    {
      question: "Do I have to change my DNS or rebuild my site?",
      answer: (
        <>
          No. DNS, host and storefront stay where they are: Vercel, Shopify, WordPress, Webflow, AWS or self-hosted.
          Parsory adds the agent layer beside them. Self-host the kit files, or point a few rewrites at your hosted
          surface.
        </>
      ),
    },
    {
      question: "Headless Kit Pass or Pro Continuous?",
      answer: (
        <>
          The <Mono>{pass.priceDisplay}</Mono> Pass is a one-time purchase with {AUDIT_PASS_CREDITS_GRANT} report unlocks,
          each including the self-hostable 10-file SHA-256 kit ZIP. Pro Continuous (<Mono>{pro.priceDisplay} / month</Mono>)
          adds Hosted Live MCP Surfaces for up to {PRO_MAX_MONITORED_DOMAINS} domains, weekly drift rescans, CI/CD API keys
          and Pro Remote MCP.
        </>
      ),
    },
    {
      question: "What happens if I cancel Pro Continuous?",
      answer: (
        <>
          Cancel any time, effective at the end of the current billing period: in the Stripe Billing Portal from your
          Dashboard, or without logging in at{" "}
          <GatedLink
            href="/kuendigen"
            reason={CANCELLATION_GATE_REASON}
            className="font-mono text-[12.5px] text-[#D5DAE8] underline decoration-white/25 underline-offset-2 hover:text-[#F5F6FA]"
          >
            /kuendigen
          </GatedLink>
          . Kit files you already deployed keep working on your own host; hosted MCP surfaces stop serving once the
          period ends.
        </>
      ),
    },
    {
      question: "How do invoices and VAT work?",
      answer: (
        <>
          Every payment gets an automatic, sequentially numbered GoBD-compliant PDF invoice via Stripe Direct. Prices are
          EUR final prices with 0% VAT pursuant to § 19 UStG.
        </>
      ),
    },
  ];

  return (
    <section aria-labelledby="pricing-faq-title" className="mt-16">
      <h2 id="pricing-faq-title" className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#F5F6FA] sm:text-[1.75rem]">
        Before you ship
      </h2>
      {/* Frameless 2×2: top and bottom rules plus the inner cross, no side walls. */}
      <dl className="mt-6 grid border-y border-white/[0.07] sm:grid-cols-2">
        {faqs.map((faq, index) => (
          <div
            key={faq.question}
            className={cn(
              "py-6",
              index > 0 && "border-t border-white/[0.07]",
              index === 1 && "sm:border-t-0",
              index % 2 === 0 ? "sm:border-r sm:border-white/[0.07] sm:pr-8" : "sm:pl-8",
            )}
          >
            <dt className="text-[15px] font-semibold tracking-[-0.01em] text-[#ECEFF9]">{faq.question}</dt>
            <dd className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-[#9BA3B3]">{faq.answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const LEGAL_LINK =
  "inline-flex min-h-11 items-center text-[#B5BCCB] underline-offset-4 outline-none transition-colors duration-150 hover:text-[#F5F6FA] hover:underline focus-visible:text-[#F5F6FA] focus-visible:underline md:min-h-0";

export function PricingSection({ checkoutStatus }: { checkoutStatus?: string | null }) {
  const { user } = useAuthModal();
  const { isLocked, openAccessGateModal } = useAccessGate();
  const [selectedTier, setSelectedTier] = useState<PaidTier | null>(null);

  const handleSelectPaidTier = (tier: PaidTier, planName: string) => {
    if (isLocked) {
      openAccessGateModal({
        reason: `Private Preview — verify your whitelisted email to access ${planName} checkout.`,
        onUnlocked: () => {
          setSelectedTier(tier);
        },
      });
      return;
    }
    setSelectedTier(tier);
  };

  return (
    <div className="relative">
      {/* Observatory horizon: a faint indigo dome and ember warmth under the nav. Pure CSS; the
          section is `relative` so it paints above without creating a stacking context (the
          checkout modal below stays above the sticky nav). */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[38rem] bg-[radial-gradient(50%_62%_at_50%_0%,rgba(106,92,255,0.10),rgba(6,6,10,0)_72%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[26rem] bg-[radial-gradient(22%_44%_at_86%_0%,rgba(255,138,61,0.04),rgba(6,6,10,0)_70%)]"
      />

      <section className="relative mx-auto w-full max-w-7xl px-4 pb-24 pt-8 sm:px-6 sm:pt-10 lg:px-8">
        <header className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-end lg:gap-12">
          <div>
            <p className={EYEBROW_CLASS}>Pricing &middot; Transparent EUR Final Prices</p>
            <h1 className="mt-3 text-balance font-display text-3xl font-semibold leading-[1.06] tracking-[-0.04em] text-[#F5F6FA] sm:text-[2.75rem]">
              <span className="sm:block">Start free.</span> Go headless when you ship.
            </h1>
          </div>
          <p className="max-w-2xl text-[14.5px] leading-relaxed text-[#9BA3B3] lg:pb-0.5">
            No login for public scans. Self-host the 10-file kit with a one-time Headless Kit Pass (3 unlocks), or let
            Pro Continuous host a live MCP surface for up to {PRO_MAX_MONITORED_DOMAINS} domains on any stack.
          </p>
        </header>

        {checkoutStatus === "canceled" && (
          <div
            role="status"
            className="mt-6 rounded-xl border border-white/[0.09] bg-[#101018] px-4 py-3 text-sm text-[#C9CEDB]"
          >
            Checkout was canceled — no charge was made. You can select a plan again whenever you are
            ready.
          </div>
        )}

        {/* 3-tier grid. From lg each card is a 5-row subgrid, so names, taglines, prices,
            feature lists and CTAs share one baseline across all tiers. */}
        <div className="mt-8 grid overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101018] shadow-[0_32px_80px_-48px_rgba(0,0,0,0.9)] lg:grid-cols-3 lg:grid-rows-[auto_auto_auto_1fr_auto]">
          {COMMERCIAL_PLANS.map((plan, index) => {
            const isCurrentPro = plan.id === "pro_monthly" && user?.plan === "pro";
            const price = splitPrice(plan.priceDisplay);
            const titleId = `plan-${plan.id}-title`;

            return (
              <article
                key={plan.id}
                aria-labelledby={titleId}
                className={cn(
                  "relative flex flex-col p-6 lg:row-span-5 lg:grid lg:grid-rows-subgrid lg:gap-0 lg:p-7",
                  index > 0 && "border-t border-white/[0.07] lg:border-l lg:border-t-0",
                  plan.highlight
                    ? "bg-[linear-gradient(180deg,#161626_0%,#12121E_45%,#101018_100%)]"
                    : "bg-[#101018]",
                )}
              >
                {plan.highlight && (
                  <span aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 top-0 h-px", PRO_HAIRLINE)} />
                )}

                <div className="flex min-h-7 items-center justify-between gap-3">
                  <h2 id={titleId} className="font-display text-lg font-semibold tracking-[-0.02em] text-[#F5F6FA]">
                    {plan.name}
                  </h2>
                  {plan.highlight && (
                    <span className="inline-flex shrink-0 items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#BEB7FF]">
                      <span aria-hidden="true" className="h-px w-3.5 bg-[linear-gradient(90deg,#6A5CFF,#34D399)]" />
                      {isCurrentPro ? "Your plan" : "Recommended"}
                    </span>
                  )}
                </div>

                <p className="mt-2 text-[13.5px] leading-relaxed text-[#9BA3B3]">{plan.tagline}</p>

                <div className="mt-5">
                  <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <span className="parsory-tabular whitespace-nowrap font-mono text-[2.5rem] font-semibold leading-none tracking-[-0.05em] text-[#F5F6FA]">
                      {price.amount}
                      {price.currency && (
                        <span className="font-sans text-[1.5rem] font-medium tracking-normal text-[#B5BCCB]">
                          {" "}
                          {price.currency}
                        </span>
                      )}
                    </span>{" "}
                    <span className="text-[12px] text-[#9BA3B3]">{plan.billingLabel}</span>
                  </p>
                  <p className="mt-2 text-[11.5px] text-[#7D8597]">
                    {plan.id === "free" ? "No payment method required." : "Final price — 0% VAT pursuant to § 19 UStG."}
                  </p>
                </div>

                <ul className="mt-5 space-y-2 border-t border-white/[0.07] pt-5 text-[13.5px] leading-normal text-[#C9CEDB]">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check
                        aria-hidden="true"
                        className={cn("mt-0.5 h-4 w-4 shrink-0", plan.highlight ? "text-[#34D399]" : "text-[#34D399]/80")}
                        strokeWidth={2.25}
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-6">
                  {plan.id === "free" ? (
                    <Link href="/" className={cn(SECONDARY_BUTTON, "h-11 w-full px-4 text-sm")}>
                      {plan.ctaLabel}
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </Link>
                  ) : isCurrentPro ? (
                    <Link href="/dashboard" className={cn(SECONDARY_BUTTON, "h-11 w-full px-4 text-sm")}>
                      Active in Dashboard
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectPaidTier(plan.id as PaidTier, plan.name)}
                      className={cn(plan.highlight ? PRIMARY_BUTTON : SECONDARY_BUTTON, "h-11 w-full px-4 text-sm")}
                    >
                      <span>{plan.ctaLabel}</span>
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <ComparisonMatrix />

        <BuyerFaq />

        {/* One closing band: agency capacity (B2B on request, not bookable online) over the
            mandatory PAngV & § 19 UStG transparency bar with the § 312k cancellation path. */}
        <div className="mt-14 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101018]">
          <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="min-w-0">
              <p className="text-[14px] font-medium text-[#E6E9F5]">
                Agency capacity <span className="text-[#7D8597]">&middot;</span>{" "}
                <span className="parsory-tabular font-mono text-[13px]">25+ domains</span>
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#9BA3B3]">
                Client portfolios, team API keys, and multi-brand groups. Custom B2B plans on request.
              </p>
            </div>
            <a
              href={`mailto:${LEGAL_ENTITY.emailPrimary}?subject=${encodeURIComponent("Parsory agency capacity (25+ domains)")}`}
              className={cn(SECONDARY_BUTTON, "h-11 shrink-0 px-4 font-mono text-[13px]")}
            >
              {LEGAL_ENTITY.emailPrimary}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </a>
          </div>

          <div className="flex flex-col justify-between gap-3 border-t border-white/[0.07] bg-[#0B0B12] px-5 py-4 text-xs leading-relaxed sm:px-6 md:flex-row md:items-center md:gap-8">
            <div className="min-w-0">
              <p className="font-medium text-[#E6E9F5]">{VAT_NOTICE_BILINGUAL}</p>
              <p className="mt-1 text-[#9BA3B3]">
                Automatic sequential PDF invoices via Stripe Direct. Recurring Pro Continuous
                subscriptions can be canceled monthly at any time via Dashboard or{" "}
                <GatedLink
                  href="/kuendigen"
                  reason={CANCELLATION_GATE_REASON}
                  className="text-[#D5DAE8] underline decoration-white/30 underline-offset-2 hover:text-[#F5F6FA]"
                >
                  Verträge hier kündigen (/kuendigen)
                </GatedLink>
                .
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-x-5 text-[12.5px]">
              <Link href="/agb" className={LEGAL_LINK}>
                AGB / Terms
              </Link>
              <Link href="/widerruf" className={LEGAL_LINK}>
                Widerruf / Withdrawal
              </Link>
              <Link href="/impressum" className={LEGAL_LINK}>
                Impressum
              </Link>
            </div>
          </div>
        </div>

        <PreCheckoutModal tier={selectedTier} onClose={() => setSelectedTier(null)} returnPath="/dashboard" />
      </section>
    </div>
  );
}
