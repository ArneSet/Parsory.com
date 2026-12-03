"use client";

import Link from "next/link";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { AccessGateForm } from "@/components/access/AccessGateForm";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import { EYEBROW_CLASS } from "@/components/ui/panel";

export function AccessGateClient({
  nextPath,
  hasEmailWhitelist,
  hasInviteCodes,
  initialError,
}: {
  nextPath: string;
  hasEmailWhitelist: boolean;
  hasInviteCodes: boolean;
  initialError?: string | null;
}) {
  return (
    <section className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-white/[0.08] bg-[#101018] p-6 sm:p-9">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 outline-none focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 rounded-md">
            <ParsoryRibbonLogo size={28} />
            <span className="font-display text-sm font-semibold tracking-[-0.02em] text-[#F5F6FA]">
              Parsory
            </span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#6A5CFF]/35 bg-[#6A5CFF]/10 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#C4BDFF]">
            <Lock aria-hidden="true" className="h-3 w-3" />
            Private Preview
          </span>
        </div>

        <div className="mt-7">
          <p className={EYEBROW_CLASS}>Production Environment &middot; Invite Only</p>
          <h1 className="mt-2 font-display text-2xl font-semibold leading-[1.12] tracking-[-0.03em] text-[#F5F6FA] sm:text-[1.75rem]">
            Authorized testing access
          </h1>
          <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#9BA3B3]">
            {hasEmailWhitelist
              ? "Interactive Parsory features are currently limited to invited testers. Enter your whitelisted email address to receive a single-use 6-digit access code."
              : "Enter your private preview invite passcode to unlock interactive Parsory features."}
          </p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#7D8597]">
            {hasEmailWhitelist
              ? "Geschützter Vorabzugang für freigeschaltete E-Mail-Adressen — 6-stelliger Einmalcode per E-Mail."
              : "Geschützter Vorabzugang für eingeladene Tester — bitte Zugangs-Code eingeben."}
          </p>
        </div>

        <AccessGateForm
          nextPath={nextPath}
          hasEmailWhitelist={hasEmailWhitelist}
          hasInviteCodes={hasInviteCodes}
          initialError={initialError}
          autoFocus
          idPrefix="parsory"
          onSuccess={(redirectTo) => {
            const target = new URL(redirectTo || "/", window.location.origin);
            window.location.assign(target.toString());
          }}
        />

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5 text-[11.5px] text-[#7D8597]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-[#34D399]" />
            Signed HttpOnly session &middot; 30-day access
          </span>
          <div className="flex items-center gap-3">
            <Link
              href="/impressum"
              className="underline decoration-white/20 underline-offset-4 transition hover:text-[#E6E9F5]"
            >
              Impressum
            </Link>
            <Link
              href="/datenschutz"
              className="underline decoration-white/20 underline-offset-4 transition hover:text-[#E6E9F5]"
            >
              Datenschutz
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-col items-center gap-2 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-[#9BA3B3] transition hover:text-[#F5F6FA]"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          Back to landing page
        </Link>
        <p className="font-mono text-[11px] text-[#5F6678]">
          Parsory.com &mdash; An Orchspire Product
        </p>
      </div>
    </section>
  );
}
