"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import { PRIMARY_BUTTON } from "@/components/ui/buttons";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";

export function AccessGateClient({
  nextPath,
  initialError,
}: {
  nextPath: string;
  initialError?: string | null;
}) {
  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError("Please enter your invite code.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/access/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ code: trimmed, next: nextPath }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(
          data.error ?? "Invalid invite code. Please check your invitation.",
        );
        setSubmitting(false);
        return;
      }

      const target = new URL(data.redirectTo || "/", window.location.origin);
      window.location.assign(target.toString());
    } catch {
      setError("Network error while verifying your invite code.");
      setSubmitting(false);
    }
  }

  return (
    <section className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-white/[0.08] bg-[#101018] p-6 sm:p-9">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ParsoryRibbonLogo size={28} />
            <span className="font-display text-sm font-semibold tracking-[-0.02em] text-[#F5F6FA]">
              Parsory
            </span>
          </div>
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
            This Parsory production instance is currently restricted to invited reviewers prior to
            public launch. Enter your invite passcode or open the direct invite link shared with
            you.
          </p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#7D8597]">
            Geschützter Vorabzugang für eingeladene Tester — bitte Zugangs-Code eingeben.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
          <div>
            <label
              htmlFor="parsory-invite-code"
              className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#9BA3B3]"
            >
              Invite Passcode
            </label>
            <div className="relative mt-2">
              <input
                id="parsory-invite-code"
                name="code"
                type={showCode ? "text" : "password"}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                required
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter your invite code"
                className="h-12 w-full rounded-xl border border-white/[0.1] bg-[#06060A] pl-4 pr-12 font-mono text-sm text-[#F5F6FA] placeholder:text-[#5F6678] focus:border-[#6A5CFF] focus:outline-none focus:ring-2 focus:ring-[#6A5CFF]/25"
              />
              <button
                type="button"
                onClick={() => setShowCode((v) => !v)}
                aria-label={showCode ? "Hide invite code" : "Show invite code"}
                className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#7D8597] transition hover:bg-white/[0.06] hover:text-[#E6E9F5]"
              >
                {showCode ? (
                  <EyeOff aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Eye aria-hidden="true" className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#F43F5E]/30 bg-[#F43F5E]/[0.08] px-3.5 py-2.5 text-xs leading-relaxed text-[#FDA4AF]"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={cn(PRIMARY_BUTTON, "h-12 w-full justify-center text-sm")}
          >
            {submitting ? "Verifying access…" : "Unlock Private Preview"}
            {!submitting && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
          </button>
        </form>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5 text-[11.5px] text-[#7D8597]">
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
      <p className="mt-5 text-center font-mono text-[11px] text-[#5F6678]">
        Parsory.com &mdash; An Orchspire Product
      </p>
    </section>
  );
}
