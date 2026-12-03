"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { Lock, ShieldCheck, X } from "lucide-react";
import { AccessGateForm } from "@/components/access/AccessGateForm";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { useAccessGate } from "@/hooks/useAccessGate";
import { cn } from "@/lib/utils/cn";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function AccessGateModalInner({
  modalReason,
  hasEmailWhitelist,
  hasInviteCodes,
  closeAccessGateModal,
  completeUnlock,
}: {
  modalReason: string | null;
  hasEmailWhitelist: boolean;
  hasInviteCodes: boolean;
  closeAccessGateModal: () => void;
  completeUnlock: () => Promise<void>;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState<"request" | "verify" | "passcode">(
    hasEmailWhitelist ? "request" : "passcode",
  );
  const dialogRef = useRef<HTMLDivElement>(null);
  const pressStartedOnBackdrop = useRef(false);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.documentElement;
    const scrollbarGap = window.innerWidth - root.clientWidth;
    const previousOverflow = root.style.overflow;
    const previousPadding = document.body.style.paddingRight;
    root.style.overflow = "hidden";
    if (scrollbarGap > 0) document.body.style.paddingRight = `${scrollbarGap}px`;

    return () => {
      root.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPadding;
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        closeAccessGateModal();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [closeAccessGateModal, submitting]);

  const onDialogKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;
    const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
    if (!nodes || nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const backdropDismisses = step !== "verify" && !submitting;

  return (
    <div
      data-lenis-prevent
      className={cn(
        "fixed inset-0 z-[80] flex overflow-y-auto bg-[#05050A]/80 p-4 backdrop-blur-sm",
        backdropDismisses && "cursor-pointer",
      )}
      onMouseDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget;
        if (event.target === event.currentTarget) event.preventDefault();
      }}
      onClick={(event) => {
        const onBackdrop =
          event.target === event.currentTarget && pressStartedOnBackdrop.current;
        pressStartedOnBackdrop.current = false;
        if (onBackdrop && backdropDismisses) closeAccessGateModal();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="access-gate-modal-title"
        aria-describedby="access-gate-modal-description"
        onKeyDown={onDialogKeyDown}
        className="relative m-auto w-full max-w-[27.5rem] cursor-auto rounded-2xl border border-white/[0.1] bg-[#101018] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.92)]"
      >
        <button
          type="button"
          disabled={submitting}
          onClick={closeAccessGateModal}
          aria-label="Close private preview access dialog"
          className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#7D8597] outline-none transition-colors hover:bg-white/[0.06] hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 disabled:opacity-50"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>

        <div className="px-6 pb-6 pt-7 sm:px-7">
          <div className="flex items-center gap-3 pr-8">
            <ParsoryRibbonLogo size={24} />
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#6A5CFF]/35 bg-[#6A5CFF]/10 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#C4BDFF]">
              <Lock aria-hidden="true" className="h-3 w-3" />
              Private Preview
            </span>
          </div>

          <p className={cn(EYEBROW_CLASS, "mt-5")}>Invite-Only Access</p>
          <h2
            id="access-gate-modal-title"
            className="mt-1.5 font-display text-xl font-semibold tracking-[-0.025em] text-[#F5F6FA]"
          >
            Whitelisted tester access required
          </h2>
          <p
            id="access-gate-modal-description"
            className="mt-2 text-pretty text-[13.5px] leading-relaxed text-[#9BA3B3]"
          >
            {modalReason ||
              "Interactive Parsory features are currently limited to invited testers. Verify your whitelisted email with a 6-digit code to continue."}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-[#7D8597]">
            Geschützter Vorabzugang für freigeschaltete E-Mail-Adressen &mdash; 6-stelliger Einmalcode per E-Mail.
          </p>

          <AccessGateForm
            hasEmailWhitelist={hasEmailWhitelist}
            hasInviteCodes={hasInviteCodes}
            autoFocus
            idPrefix="parsory-modal-gate"
            onSubmittingChange={setSubmitting}
            onStepChange={setStep}
            onSuccess={async () => {
              await completeUnlock();
            }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-6 py-3.5 text-[11px] text-[#7D8597] sm:px-7">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-[#34D399]" />
            Signed HttpOnly session &middot; 30-day access
          </span>
          <div className="flex items-center gap-3">
            <Link
              href="/impressum"
              onClick={closeAccessGateModal}
              className="underline decoration-white/20 underline-offset-4 transition hover:text-[#E6E9F5]"
            >
              Impressum
            </Link>
            <Link
              href="/datenschutz"
              onClick={closeAccessGateModal}
              className="underline decoration-white/20 underline-offset-4 transition hover:text-[#E6E9F5]"
            >
              Datenschutz
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AccessGateModal() {
  const {
    isModalOpen,
    modalReason,
    hasEmailWhitelist,
    hasInviteCodes,
    closeAccessGateModal,
    completeUnlock,
  } = useAccessGate();

  if (!isModalOpen) return null;

  return (
    <AccessGateModalInner
      modalReason={modalReason}
      hasEmailWhitelist={hasEmailWhitelist}
      hasInviteCodes={hasInviteCodes}
      closeAccessGateModal={closeAccessGateModal}
      completeUnlock={completeUnlock}
    />
  );
}
