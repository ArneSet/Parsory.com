"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Mail } from "lucide-react";
import { PRIMARY_BUTTON } from "@/components/ui/buttons";
import { cn } from "@/lib/utils/cn";

type AuthMode = "email" | "passcode";

export interface AccessGateFormProps {
  nextPath?: string;
  hasEmailWhitelist: boolean;
  hasInviteCodes: boolean;
  initialError?: string | null;
  autoFocus?: boolean;
  idPrefix?: string;
  onSubmittingChange?: (submitting: boolean) => void;
  onStepChange?: (step: "request" | "verify" | "passcode") => void;
  onSuccess: (redirectTo: string) => void | Promise<void>;
}

export function AccessGateForm({
  nextPath = "/",
  hasEmailWhitelist,
  hasInviteCodes,
  initialError,
  autoFocus = false,
  idPrefix = "parsory-gate",
  onSubmittingChange,
  onStepChange,
  onSuccess,
}: AccessGateFormProps) {
  const [mode, setMode] = useState<AuthMode>(
    hasEmailWhitelist ? "email" : "passcode",
  );
  const [email, setEmail] = useState("");
  const [emailStep, setEmailStep] = useState<"request" | "verify">("request");
  const [otpCode, setOtpCode] = useState("");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  const emailInputRef = useRef<HTMLInputElement>(null);
  const otpInputRef = useRef<HTMLInputElement>(null);
  const passcodeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    onSubmittingChange?.(submitting);
  }, [submitting, onSubmittingChange]);

  useEffect(() => {
    onStepChange?.(mode === "passcode" ? "passcode" : emailStep);
  }, [mode, emailStep, onStepChange]);

  useEffect(() => {
    if (!autoFocus) return;
    if (mode === "passcode") {
      passcodeInputRef.current?.focus();
    } else if (emailStep === "request") {
      emailInputRef.current?.focus();
    } else {
      otpInputRef.current?.focus();
    }
  }, [autoFocus, mode, emailStep]);

  async function requestCodeForEmail(rawEmail: string) {
    const trimmed = rawEmail.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setStatusNotice(null);
    try {
      const res = await fetch("/api/access/request-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email: trimmed }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error ?? "Unable to send access code right now.");
        setSubmitting(false);
        return;
      }

      setEmail(trimmed);
      setStatusNotice(
        data.message ??
          "If your email is on the private preview whitelist, we sent a 6-digit access code.",
      );
      setEmailStep("verify");
      setOtpCode("");
      setSubmitting(false);
      setTimeout(() => otpInputRef.current?.focus(), 30);
    } catch {
      setError("Network error while requesting your access code.");
      setSubmitting(false);
    }
  }

  async function handleRequestEmailCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await requestCodeForEmail(email);
  }

  async function handleVerifyEmailCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedOtp = otpCode.replace(/\D/g, "").slice(0, 6);
    if (cleanedOtp.length !== 6) {
      setError("Please enter the 6-digit code from your email.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/access/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          email,
          code: cleanedOtp,
          next: nextPath,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(
          data.error ?? "Invalid or expired access code. Please try again.",
        );
        setSubmitting(false);
        return;
      }

      await onSuccess(data.redirectTo || nextPath || "/");
    } catch {
      setError("Network error while verifying your access code.");
      setSubmitting(false);
    }
  }

  async function handlePasscodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = passcode.trim();
    if (!trimmed) {
      setError("Please enter your invite passcode.");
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

      await onSuccess(data.redirectTo || nextPath || "/");
    } catch {
      setError("Network error while verifying your invite code.");
      setSubmitting(false);
    }
  }

  return (
    <>
      {mode === "email" && emailStep === "request" && (
        <form onSubmit={handleRequestEmailCode} className="mt-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor={`${idPrefix}-whitelist-email`}
              className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#9BA3B3]"
            >
              Whitelisted Email
            </label>
            <div className="relative mt-2">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6678]"
              />
              <input
                ref={emailInputRef}
                id={`${idPrefix}-whitelist-email`}
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="name@company.com"
                className="h-12 w-full rounded-xl border border-white/[0.1] bg-[#06060A] pl-10 pr-4 text-sm text-[#F5F6FA] placeholder:text-[#5F6678] focus:border-[#6A5CFF] focus:outline-none focus:ring-2 focus:ring-[#6A5CFF]/25"
              />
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
            {submitting ? "Sending access code…" : "Send 6-digit access code"}
            {!submitting && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
          </button>
        </form>
      )}

      {mode === "email" && emailStep === "verify" && (
        <form onSubmit={handleVerifyEmailCode} className="mt-6 space-y-4" noValidate>
          {statusNotice && (
            <div
              role="status"
              className="rounded-xl border border-[#34D399]/25 bg-[#34D399]/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-[#A7F3D0]"
            >
              {statusNotice}{" "}
              <span className="font-mono text-[#E6E9F5]">({email})</span>
            </div>
          )}

          <div>
            <label
              htmlFor={`${idPrefix}-preview-otp`}
              className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#9BA3B3]"
            >
              6-Digit Access Code
            </label>
            <input
              ref={otpInputRef}
              id={`${idPrefix}-preview-otp`}
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={otpCode}
              onChange={(e) => {
                setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                if (error) setError(null);
              }}
              placeholder="000000"
              className="mt-2 h-12 w-full rounded-xl border border-white/[0.1] bg-[#06060A] px-4 text-center font-mono text-xl tracking-[0.35em] text-[#F5F6FA] placeholder:text-[#444A59] focus:border-[#6A5CFF] focus:outline-none focus:ring-2 focus:ring-[#6A5CFF]/25"
            />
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
            {submitting ? "Verifying code…" : "Unlock Private Preview"}
            {!submitting && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
          </button>

          <div className="flex items-center justify-between pt-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setEmailStep("request");
                setError(null);
                setStatusNotice(null);
              }}
              className="inline-flex min-h-9 items-center gap-1.5 text-[#9BA3B3] transition hover:text-[#F5F6FA]"
            >
              <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
              Change email
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                void requestCodeForEmail(email);
              }}
              className="min-h-9 text-[#C4BDFF] underline decoration-[#6A5CFF]/40 underline-offset-4 transition hover:text-[#F5F6FA]"
            >
              Resend code
            </button>
          </div>
        </form>
      )}

      {mode === "passcode" && (
        <form onSubmit={handlePasscodeSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor={`${idPrefix}-invite-code`}
              className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#9BA3B3]"
            >
              Invite Passcode
            </label>
            <div className="relative mt-2">
              <input
                ref={passcodeInputRef}
                id={`${idPrefix}-invite-code`}
                name="code"
                type={showPasscode ? "text" : "password"}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                required
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter your invite code"
                className="h-12 w-full rounded-xl border border-white/[0.1] bg-[#06060A] pl-4 pr-12 font-mono text-sm text-[#F5F6FA] placeholder:text-[#5F6678] focus:border-[#6A5CFF] focus:outline-none focus:ring-2 focus:ring-[#6A5CFF]/25"
              />
              <button
                type="button"
                onClick={() => setShowPasscode((v) => !v)}
                aria-label={showPasscode ? "Hide invite code" : "Show invite code"}
                className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#7D8597] transition hover:bg-white/[0.06] hover:text-[#E6E9F5]"
              >
                {showPasscode ? (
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
      )}

      {hasEmailWhitelist && hasInviteCodes && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => {
              setMode((prev) => (prev === "email" ? "passcode" : "email"));
              setError(null);
            }}
            className="inline-flex min-h-9 items-center gap-1.5 text-xs text-[#7D8597] transition hover:text-[#E6E9F5]"
          >
            <KeyRound aria-hidden="true" className="h-3.5 w-3.5" />
            {mode === "email"
              ? "Use an invite passcode instead"
              : "Use whitelisted email code instead"}
          </button>
        </div>
      )}
    </>
  );
}
