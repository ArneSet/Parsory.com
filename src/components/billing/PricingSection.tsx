"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
import { PreCheckoutModal } from "@/components/billing/PreCheckoutModal";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { useAccessGate } from "@/hooks/useAccessGate";
import { useAuthModal } from "@/hooks/useAuthModal";
import { COMMERCIAL_PLANS, VAT_NOTICE_BILINGUAL } from "@/lib/billing/plans";
import { cn } from "@/lib/utils/cn";
import type { PaidTier } from "@/types/scan";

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
          Start free. Unlock deep fixes when you ship.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-[#9BA3B3] sm:text-base">
          Zero login required for instant public readiness scans. Buy a one-time Deep Audit Pass
          with 5 scan credits, or run continuous audits and CI gates with Pro.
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
