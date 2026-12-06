"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Minus, X } from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
import { PreCheckoutModal } from "@/components/billing/PreCheckoutModal";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { LEGAL_ENTITY } from "@/config/legal";
import { useAccessGate } from "@/hooks/useAccessGate";
import { useAuthModal } from "@/hooks/useAuthModal";
import { COMMERCIAL_PLANS, PRO_MAX_MONITORED_DOMAINS, VAT_NOTICE_BILINGUAL } from "@/lib/billing/plans";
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
      <span className={cn("min-w-0", emphasis ? "text-[#E6E9F5]" : "text-[#9BA3B3]")}>
        <span className="sr-only">{meta.srLabel}</span>
        {cell.text}
      </span>
    </span>
  );
}

function ComparisonMatrix() {
  return (
    <section aria-labelledby="pricing-compare-title" className="mt-14">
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
          <thead className="border-b border-white/[0.08] bg-[#0B0B12]">
            <tr>
              <th scope="col" className="px-5 py-4 align-bottom text-xs font-medium text-[#8A93A5]">
                Capability
              </th>
              {COMPARISON_COLUMNS.map((column, index) => (
                <th
                  key={column.title}
                  scope="col"
                  className={cn("px-5 py-4 align-bottom", index === 2 && "bg-[#13131F]")}
                >
                  <span className={cn("block text-[13px] font-semibold", index === 2 ? "text-[#F5F6FA]" : "text-[#E6E9F5]")}>
                    {column.title}
                  </span>
                  <span className="parsory-tabular mt-0.5 block font-mono text-[11px] font-normal text-[#7D8597]">{column.detail}</span>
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
                  <td key={index} className={cn("px-5 py-3.5 align-top", index === 2 && "bg-[#13131F]")}>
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
                  className={cn("grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 px-4 py-2.5 text-xs", index === 2 && "bg-[#13131F]")}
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
    <section className="mx-auto w-full max-w-7xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16 lg:px-8">
      <div className="max-w-2xl">
        <p className={EYEBROW_CLASS}>Pricing &middot; Transparent EUR Final Prices</p>
        <h1 className="mt-3 font-display text-3xl font-semibold leading-[1.06] tracking-[-0.04em] text-[#F5F6FA] sm:text-5xl">
          Start free. Go headless when you ship.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-[#9BA3B3] sm:text-base">
          No login for public scans. Self-host the 10-file kit with a one-time Headless Kit Pass (3 unlocks), or let
          Pro Continuous host a live MCP surface for up to {PRO_MAX_MONITORED_DOMAINS} domains on any stack.
        </p>
      </div>

      {checkoutStatus === "canceled" && (
        <div
          role="status"
          className="mt-8 rounded-xl border border-white/[0.09] bg-[#101018] px-4 py-3 text-sm text-[#C9CEDB]"
        >
          Checkout was canceled — no charge was made. You can select a plan again whenever you are
          ready.
        </div>
      )}

      {/* 3-column precision architectural pricing grid */}
      <div className="mt-10 grid overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101018] lg:grid-cols-3 lg:divide-x lg:divide-white/[0.07]">
        {COMMERCIAL_PLANS.map((plan) => {
          const isCurrentPro = plan.id === "pro_monthly" && user?.plan === "pro";

          return (
            <div
              key={plan.id}
              className={cn(
                "flex flex-col justify-between border-b border-white/[0.07] p-6 sm:p-8 lg:border-b-0",
                plan.highlight && "bg-[#13131F]",
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#F5F6FA]">
                    {plan.name}
                  </h2>
                  {plan.highlight && (
                    <span className="rounded-md border border-[#6A5CFF]/40 bg-[#6A5CFF]/10 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[#C4BDFF]">
                      Continuous
                    </span>
                  )}
                </div>

                <p className="mt-2 min-h-[2.75rem] text-[13.5px] leading-relaxed text-[#9BA3B3]">
                  {plan.tagline}
                </p>

                <div className="mt-6 flex items-baseline gap-2">
                  <span className="parsory-tabular font-mono text-4xl font-semibold tracking-[-0.04em] text-[#F5F6FA]">
                    {plan.priceDisplay}
                  </span>
                  <span className="text-xs text-[#8A93A5]">{plan.billingLabel}</span>
                </div>

                <p className="mt-2 text-[11.5px] text-[#7D8597]">
                  {plan.id === "free"
                    ? "No payment method required."
                    : "Final price — 0% VAT pursuant to § 19 UStG."}
                </p>

                <ul className="mt-6 space-y-2.5 border-t border-white/[0.06] pt-6 text-[13.5px] text-[#C9CEDB]">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]"
                        strokeWidth={2.25}
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-4">
                {plan.id === "free" ? (
                  <Link href="/" className={cn(SECONDARY_BUTTON, "h-11 w-full px-4 text-sm")}>
                    {plan.ctaLabel}
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </Link>
                ) : isCurrentPro ? (
                  <Link
                    href="/dashboard"
                    className={cn(SECONDARY_BUTTON, "h-11 w-full px-4 text-sm")}
                  >
                    Active in Dashboard
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSelectPaidTier(plan.id as PaidTier, plan.name)}
                    className={cn(
                      plan.highlight ? PRIMARY_BUTTON : SECONDARY_BUTTON,
                      "h-11 w-full px-4 text-sm",
                    )}
                  >
                    <span>{plan.ctaLabel}</span>
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <ComparisonMatrix />

      {/* Agency capacity anchor: B2B, on request (not bookable online) */}
      <div className="mt-8 flex flex-col gap-4 rounded-xl border border-white/[0.08] bg-[#101018] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-[#E6E9F5]">
            Agency capacity <span className="text-[#7D8597]">&middot;</span>{" "}
            <span className="parsory-tabular font-mono text-[13px]">25+ domains</span>
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#9BA3B3]">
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

      {/* Mandatory PAngV & § 19 UStG transparency bar + § 312k cancellation hint */}
      <div className="mt-8 flex flex-col justify-between gap-4 rounded-xl border border-white/[0.07] bg-[#0B0B12] px-5 py-4 text-xs leading-relaxed text-[#9BA3B3] md:flex-row md:items-center">
        <div>
          <p className="font-medium text-[#E6E9F5]">{VAT_NOTICE_BILINGUAL}</p>
          <p className="mt-1 text-[#7D8597]">
            Automatic sequential PDF invoices via Stripe Direct. Recurring Pro Continuous
            subscriptions can be canceled monthly at any time via Dashboard or{" "}
            <GatedLink
              href="/kuendigen"
              reason="Private Preview — verify your whitelisted email to open the cancellation form."
              className="text-[#C9CEDB] underline decoration-white/25 underline-offset-2 hover:text-[#F5F6FA]"
            >
              Verträge hier kündigen (/kuendigen)
            </GatedLink>
            .
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3 font-mono text-[11px]">
          <Link href="/agb" className="text-[#9BA3B3] hover:text-[#F5F6FA]">
            AGB / Terms
          </Link>
          <Link href="/widerruf" className="text-[#9BA3B3] hover:text-[#F5F6FA]">
            Widerruf / Withdrawal
          </Link>
          <Link href="/impressum" className="text-[#9BA3B3] hover:text-[#F5F6FA]">
            Impressum
          </Link>
        </div>
      </div>

      <PreCheckoutModal
        tier={selectedTier}
        onClose={() => setSelectedTier(null)}
        returnPath="/dashboard"
      />
    </section>
  );
}
