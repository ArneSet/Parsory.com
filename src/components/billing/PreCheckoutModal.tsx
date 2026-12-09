"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, ExternalLink, Lock, ShieldCheck, X } from "lucide-react";
import { GHOST_BUTTON, PRIMARY_BUTTON } from "@/components/ui/buttons";
import { LEGAL_ENTITY, LEGAL_POLICY_VERSION } from "@/config/legal";
import { useAccessGate } from "@/hooks/useAccessGate";
import { useAuthModal } from "@/hooks/useAuthModal";
import { getPaidPlanDefinition, VAT_NOTICE_BILINGUAL } from "@/lib/billing/plans";
import { cn } from "@/lib/utils/cn";
import type { PaidTier } from "@/types/scan";

export interface PreCheckoutModalProps {
  tier: PaidTier | null;
  onClose: () => void;
  /** Optional relative route to return to after Stripe Checkout succeeds. */
  returnPath?: string;
  /** Optional scan ID to auto-unlock once Headless Kit Pass payment settles. */
  returnScanId?: string;
}

/**
 * Mandatory German B2C Pre-Checkout Gate (§ 356 Abs. 4/5 BGB & § 312j Abs. 3 BGB).
 * - Displays transparent final price + § 19 UStG Kleinunternehmer notice.
 * - Requires an initially unticked checkbox requesting immediate digital execution
 *   and confirming premature expiry of the 14-day right of withdrawal.
 * - Uses the statutory unambiguous CTA label:
 *   "Jetzt zahlungspflichtig buchen — Proceed to Checkout".
 */
export function PreCheckoutModal({
  tier,
  onClose,
  returnPath,
  returnScanId,
}: PreCheckoutModalProps) {
  if (!tier) return null;

  return (
    <PreCheckoutModalDialog
      key={tier}
      tier={tier}
      onClose={onClose}
      returnPath={returnPath}
      returnScanId={returnScanId}
    />
  );
}

function PreCheckoutModalDialog({
  tier,
  onClose,
  returnPath,
  returnScanId,
}: Omit<PreCheckoutModalProps, "tier"> & { tier: PaidTier }) {
  const { user, isModalOpen: authModalOpen, openAuthModal } = useAuthModal();
  const { isLocked, openAccessGateModal, markLocked } = useAccessGate();
  const [waiverAccepted, setWaiverAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Escape closes cleanly when not mid-redirect and AuthModal is not stacked above
  useEffect(() => {
    if (submitting || authModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [submitting, authModalOpen, onClose]);

  const plan = getPaidPlanDefinition(tier);

  const executeCheckout = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          tier,
          withdrawalWaiverAccepted: true,
          ...(returnPath ? { returnPath } : {}),
          ...(returnScanId ? { returnScanId } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
        code?: string;
      };

      if (res.status === 401 && data.code === "PRIVATE_PREVIEW_LOCKED") {
        setSubmitting(false);
        markLocked();
        openAccessGateModal({
          reason: `Private Preview — verify your whitelisted email to complete your ${plan.name} booking.`,
          onUnlocked: () => {
            void executeCheckout();
          },
        });
        return;
      }

      if (res.status === 401 || data.code === "AUTH_REQUIRED") {
        setSubmitting(false);
        openAuthModal({
          reason: `Sign in with a 6-digit email code to complete your ${plan.name} booking.`,
          onSuccess: () => {
            void executeCheckout();
          },
        });
        return;
      }

      if (!res.ok || !data.url) {
        throw new Error(data.error || "Unable to open Stripe Checkout.");
      }

      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout request failed.");
      setSubmitting(false);
    }
  };

  const handleProceed = () => {
    if (!waiverAccepted) {
      setError(
        "Bitte bestätigen Sie zunächst die ausdrückliche Zustimmung nach § 356 Abs. 4/5 BGB / Please check the mandatory digital execution waiver box first.",
      );
      return;
    }

    if (isLocked) {
      openAccessGateModal({
        reason: `Private Preview — verify your whitelisted email before booking ${plan.name}.`,
        onUnlocked: () => {
          void executeCheckout();
        },
      });
      return;
    }

    if (!user) {
      openAuthModal({
        reason: `Verify your email via 6-digit code so your ${plan.name} receipt and entitlements attach to your account.`,
        onSuccess: () => {
          void executeCheckout();
        },
      });
      return;
    }

    void executeCheckout();
  };

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-[#05050A]/80 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pre-checkout-title"
        className="relative my-auto w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#101018] p-5 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)] sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8A93A5]">
              Bestellübersicht &middot; Order Summary
            </p>
            <h2
              id="pre-checkout-title"
              className="mt-1.5 font-display text-xl font-semibold tracking-[-0.025em] text-[#F5F6FA]"
            >
              {plan.name}
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close checkout summary"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] text-[#9BA3B3] outline-none transition-colors hover:bg-white/[0.05] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 disabled:opacity-50"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {/* Order breakdown box */}
        <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#0B0B12] p-3.5">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#F5F6FA]">{plan.name}</p>
              <p className="mt-0.5 text-xs text-[#9BA3B3]">{plan.billingLabelDe}</p>
            </div>
            <p className="parsory-tabular shrink-0 font-mono text-xl font-semibold text-[#F5F6FA]">
              {plan.priceDisplayDe}
              {tier === "pro_monthly" && (
                <span className="ml-1 text-xs font-normal text-[#9BA3B3]">/ Monat</span>
              )}
            </p>
          </div>

          <ul className="mt-3 space-y-1.5 border-t border-white/[0.06] pt-2.5 text-xs text-[#C9CEDB]">
            {plan.features.slice(0, 3).map((feat) => (
              <li key={feat} className="flex items-start gap-2">
                <Check aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          <div className="mt-3 border-t border-white/[0.06] pt-2.5 text-[11.5px] leading-relaxed text-[#9BA3B3]">
            <p className="font-medium text-[#E6E9F5]">{VAT_NOTICE_BILINGUAL}</p>
            <p className="mt-1 text-[#7D8597]">
              Anbieter / Supplier: {LEGAL_ENTITY.ownerName} ({LEGAL_ENTITY.legalFormDe}),{" "}
              {LEGAL_ENTITY.street}, {LEGAL_ENTITY.postalCode} {LEGAL_ENTITY.city}.{" "}
              {tier === "pro_monthly" &&
                "Monatlich kündbar / Cancel anytime via Stripe Portal or /kuendigen."}
            </p>
          </div>
        </div>

        {/* Direct statutory links */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#9BA3B3]">
          <Link
            href="/agb"
            target="_blank"
            className="inline-flex items-center gap-1 underline decoration-white/25 underline-offset-2 hover:text-[#F5F6FA]"
          >
            AGB / Terms
            <ExternalLink aria-hidden="true" className="h-3 w-3" />
          </Link>
          <Link
            href="/widerruf"
            target="_blank"
            className="inline-flex items-center gap-1 underline decoration-white/25 underline-offset-2 hover:text-[#F5F6FA]"
          >
            Widerrufsbelehrung / Withdrawal
            <ExternalLink aria-hidden="true" className="h-3 w-3" />
          </Link>
          <Link
            href="/datenschutz"
            target="_blank"
            className="inline-flex items-center gap-1 underline decoration-white/25 underline-offset-2 hover:text-[#F5F6FA]"
          >
            Datenschutz / Privacy
            <ExternalLink aria-hidden="true" className="h-3 w-3" />
          </Link>
        </div>

        {/* Mandatory initially-unticked § 356 Abs. 4/5 BGB digital execution waiver */}
        <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.09] bg-[#0B0B12] p-3 text-left transition-colors hover:border-white/[0.16]">
          <input
            type="checkbox"
            checked={waiverAccepted}
            onChange={(event) => {
              setWaiverAccepted(event.target.checked);
              if (event.target.checked) setError(null);
            }}
            disabled={submitting}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#6A5CFF]"
          />
          <span className="text-[12px] leading-relaxed text-[#C9CEDB]">
            <strong className="font-semibold text-[#F5F6FA]">
              Ausdrückliche Zustimmung zur sofortigen Ausführung (§ 356 Abs. 4 &amp; Abs. 5 BGB):
            </strong>{" "}
            Ich stimme ausdrücklich zu, dass Parsory vor Ablauf der 14-tägigen Widerrufsfrist mit
            der Ausführung des Vertrags (sofortige Bereitstellung der digitalen Credits bzw. des
            Pro-Zugangs) beginnt, und bestätige meine Kenntnis, dass mein Widerrufsrecht bei
            sofortiger Bereitstellung bzw. vollständiger Vertragserfüllung vorzeitig erlischt.{" "}
            <span className="text-[#8A93A5]">
              (I expressly request immediate digital access before expiry of the 14-day withdrawal
              period and acknowledge that my right of withdrawal expires upon immediate execution.
              Policy {LEGAL_POLICY_VERSION}.)
            </span>
          </span>
        </label>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#F43F5E]/30 bg-[#F43F5E]/[0.06] px-3.5 py-2.5 text-xs text-[#FB7185]"
          >
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Statutory CTA (§ 312j Abs. 3 BGB) */}
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            disabled={!waiverAccepted || submitting}
            onClick={handleProceed}
            className={cn(PRIMARY_BUTTON, "min-h-11 w-full px-4 text-[13.5px]")}
          >
            <Lock aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span>
              {submitting
                ? "Weiterleitung zu Stripe… / Redirecting to Stripe…"
                : "Jetzt zahlungspflichtig buchen — Proceed to Checkout"}
            </span>
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className={cn(GHOST_BUTTON, "h-9 w-full text-xs")}
          >
            Abbrechen / Cancel
          </button>
        </div>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-center font-mono text-[10.5px] text-[#7D8597]">
          <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-[#34D399]" />
          Secure Stripe Direct Checkout &middot; GoBD PDF Invoice &middot; 0% VAT (§ 19 UStG)
        </p>
      </div>
    </div>
  );
}
