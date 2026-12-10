"use client";

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ArrowLeft, ArrowRight, Mail, ShieldCheck, Terminal, X } from "lucide-react";
import { INPUT_FIELD, PRIMARY_BUTTON } from "@/components/ui/buttons";
import { useAccessGate } from "@/hooks/useAccessGate";
import { useAuthModal } from "@/hooks/useAuthModal";
import { cn } from "@/lib/utils/cn";
import type { UserProfile } from "@/types/scan";

const CODE_LENGTH = 6;
const emptyCode = () => Array.from({ length: CODE_LENGTH }, () => "");
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EMAIL_ERROR_ID = "parsory-auth-email-error";

/** Inline validation message for the email step (null when valid). */
function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return "Enter your email address.";
  if (!EMAIL_PATTERN.test(email)) return "Enter a valid email address, like you@company.com.";
  return null;
}

function AuthModalInner({
  modalReason,
  closeAuthModal,
  completeLogin,
}: {
  modalReason: string | null;
  closeAuthModal: () => void;
  completeLogin: (user: UserProfile) => Promise<void>;
}) {
  const { openAccessGateModal, markLocked } = useAccessGate();
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [digits, setDigits] = useState<string[]>(emptyCode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [deliveryMode, setDeliveryMode] = useState<"resend" | "dev-console" | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const dialogRef = useRef<HTMLDivElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);
  // A click only dismisses when it both started and ended on the backdrop, so
  // a text selection dragged out of the dialog never closes it.
  const pressStartedOnBackdrop = useRef(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // Remember the trigger, move focus into the dialog, lock page scroll
  // (compensating for the scrollbar); undo all of it on close.
  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    emailRef.current?.focus();
    const root = document.documentElement;
    const scrollbarGap = window.innerWidth - root.clientWidth;
    const previousOverflow = root.style.overflow;
    const previousPadding = document.body.style.paddingRight;
    root.style.overflow = "hidden";
    if (scrollbarGap > 0) document.body.style.paddingRight = `${scrollbarGap}px`;
    return () => {
      root.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPadding;
      if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
    };
  }, []);

  // Escape closes ONLY AuthModal (capture phase + stopPropagation keeps any underlying modal open).
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        closeAuthModal();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [closeAuthModal, submitting]);

  const focusDigit = (index: number) => {
    setTimeout(() => digitRefs.current[Math.max(0, Math.min(CODE_LENGTH - 1, index))]?.focus(), 30);
  };

  const requestCode = async (targetEmail: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        email?: string;
        deliveryMode?: "resend" | "dev-console";
        error?: string;
        code?: string;
      };
      if (res.status === 401 && data.code === "PRIVATE_PREVIEW_LOCKED") {
        markLocked();
        closeAuthModal();
        openAccessGateModal({
          reason:
            "Private Preview — verify your whitelisted email before signing in to Parsory.",
        });
        return;
      }
      if (!res.ok) {
        setError(data.error || "Unable to send the verification code.");
        return;
      }
      setEmail(data.email || targetEmail.trim().toLowerCase());
      setDeliveryMode(data.deliveryMode ?? "resend");
      setStep("otp");
      setResendCooldown(45);
      setDigits(emptyCode());
      focusDigit(0);
    } catch {
      setError("Network error while sending the code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validateEmail(email);
    setEmailError(problem);
    if (problem) {
      emailRef.current?.focus();
      return;
    }
    await requestCode(email.trim());
  };

  const verifyCode = async (codeStr: string) => {
    if (codeStr.length !== CODE_LENGTH) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email, code: codeStr }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: UserProfile;
        error?: string;
        code?: string;
      };
      if (res.status === 401 && data.code === "PRIVATE_PREVIEW_LOCKED") {
        markLocked();
        closeAuthModal();
        openAccessGateModal({
          reason:
            "Private Preview — verify your whitelisted email before signing in to Parsory.",
        });
        return;
      }
      if (!res.ok || !data.user) {
        setError(data.error || "Invalid verification code.");
        setShakeKey((key) => key + 1);
        setDigits(emptyCode());
        focusDigit(0);
        return;
      }
      await completeLogin(data.user);
    } catch {
      setError("Network error while verifying the code.");
    } finally {
      setSubmitting(false);
    }
  };

  const fillFrom = (startIndex: number, numeric: string) => {
    const next = [...digits];
    const chars = numeric.slice(0, CODE_LENGTH - startIndex).split("");
    chars.forEach((char, offset) => {
      next[startIndex + offset] = char;
    });
    setDigits(next);
    const joined = next.join("");
    if (joined.length === CODE_LENGTH && !next.includes("")) {
      void verifyCode(joined);
    } else {
      // All six boxes are mounted, so move focus synchronously: fast typing
      // must land each keystroke in the next box.
      digitRefs.current[Math.min(CODE_LENGTH - 1, startIndex + chars.length)]?.focus();
    }
  };

  const handleDigitChange = (index: number, value: string) => {
    const numeric = value.replace(/\D/g, "");
    if (!numeric) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }
    // A full code typed or autofilled into one box (iOS one-time-code) spreads from the start.
    if (numeric.length >= CODE_LENGTH) {
      fillFrom(0, numeric);
      return;
    }
    // Typing over a filled box yields two characters: keep the newest.
    fillFrom(index, numeric.length > 1 ? numeric.slice(-1) : numeric);
  };

  const handleDigitKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      const next = [...digits];
      next[index - 1] = "";
      setDigits(next);
      digitRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      digitRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < CODE_LENGTH - 1) {
      event.preventDefault();
      digitRefs.current[index + 1]?.focus();
    } else if (event.key === "Enter") {
      void verifyCode(digits.join(""));
    }
  };

  const handlePaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    event.preventDefault();
    fillFrom(pasted.length >= CODE_LENGTH ? 0 : index, pasted);
  };

  // Keep Tab inside the dialog.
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

  const codeComplete = digits.every(Boolean);
  // The backdrop dismisses only on the email step, never mid-request: an OTP
  // in progress should not vanish on a stray click.
  const backdropDismisses = step === "email" && !submitting;

  return (
    <div
      data-lenis-prevent
      className={cn(
        "fixed inset-0 z-[78] flex overflow-y-auto bg-[#05050A]/75 p-4 backdrop-blur-sm",
        backdropDismisses && "cursor-pointer",
      )}
      onMouseDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget;
        // Clicking the backdrop must not pull focus out of the dialog.
        if (event.target === event.currentTarget) event.preventDefault();
      }}
      onClick={(event) => {
        const onBackdrop = event.target === event.currentTarget && pressStartedOnBackdrop.current;
        pressStartedOnBackdrop.current = false;
        if (onBackdrop && backdropDismisses) closeAuthModal();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        aria-describedby="auth-modal-description"
        onKeyDown={onDialogKeyDown}
        className="relative m-auto w-full max-w-[25rem] cursor-auto rounded-2xl border border-white/[0.1] bg-[#101018] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)]"
      >
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close sign-in dialog"
          className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#7D8597] outline-none transition-colors hover:bg-white/[0.06] hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>

        <div className="px-6 pb-6 pt-7 sm:px-7">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logos/ribbon.svg" alt="" aria-hidden="true" width={24} height={26} className="h-6 w-auto" />

          <h2 id="auth-modal-title" className="mt-5 text-xl font-semibold tracking-[-0.015em] text-[#F5F6FA]">
            {step === "email" ? "Sign in to Parsory" : "Enter your 6-digit code"}
          </h2>
          <p id="auth-modal-description" className="mt-1.5 text-pretty text-sm leading-relaxed text-[#9BA3B3]">
            {step === "email" ? (
              modalReason || "We email you a one-time 6-digit code. No password, and scans you ran here link to your workspace."
            ) : (
              <>
                We sent a code to <span className="break-all font-medium text-[#E6E9F5]">{email}</span>. It expires in 10
                minutes.
              </>
            )}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-[#F43F5E]/30 bg-[#F43F5E]/[0.06] px-3.5 py-2.5 text-xs text-[#FB7185]"
            >
              {error}
            </div>
          )}

          {step === "email" ? (
            <form noValidate onSubmit={handleEmailSubmit} className="mt-6">
              <label htmlFor="parsory-auth-email" className="mb-2 block text-xs font-medium text-[#C9CEDB]">
                Email
              </label>
              <div className="relative">
                <Mail aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D8597]" />
                <input
                  ref={emailRef}
                  id="parsory-auth-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  aria-invalid={emailError ? true : undefined}
                  aria-describedby={emailError ? EMAIL_ERROR_ID : undefined}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (emailError) setEmailError(null);
                  }}
                  placeholder="you@company.com"
                  // aria-invalid variants sort after the skin's base border/focus utilities.
                  className={cn(
                    INPUT_FIELD,
                    "h-11 pl-10 pr-4 aria-invalid:border-[#F43F5E]/60 aria-invalid:focus:border-[#F43F5E]/70 aria-invalid:focus:shadow-[0_0_0_3px_rgba(244,63,94,0.16)]",
                  )}
                />
              </div>
              {emailError && (
                <p id={EMAIL_ERROR_ID} role="alert" className="mt-2 text-xs text-[#FB7185]">
                  {emailError}
                </p>
              )}

              <button type="submit" disabled={submitting} className={cn(PRIMARY_BUTTON, "mt-5 h-11 w-full text-sm")}>
                {submitting && <span aria-hidden="true" className="parsory-spinner h-4 w-4" />}
                {submitting ? "Sending code…" : "Send 6-digit code"}
                {!submitting && (
                  <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                )}
              </button>
            </form>
          ) : (
            <div className="mt-6 space-y-5">
              {deliveryMode === "dev-console" && (
                <p className="flex items-start gap-2 rounded-lg border border-white/[0.08] px-3.5 py-2.5 text-xs text-[#C9CEDB]">
                  <Terminal aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7D8597]" />
                  Dev mode: the 6-digit code is printed in the server terminal.
                </p>
              )}

              <div key={shakeKey} className={cn(shakeKey > 0 && "parsory-shake")}>
                <div role="group" aria-label="6-digit verification code" className="grid grid-cols-6 gap-2">
                  {digits.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => {
                        digitRefs.current[i] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete={i === 0 ? "one-time-code" : "off"}
                      maxLength={CODE_LENGTH}
                      value={digit}
                      disabled={submitting}
                      onChange={(event) => handleDigitChange(i, event.target.value)}
                      onKeyDown={(event) => handleDigitKeyDown(i, event)}
                      onPaste={(event) => handlePaste(i, event)}
                      onFocus={(event) => event.currentTarget.select()}
                      aria-label={`Digit ${i + 1} of ${CODE_LENGTH}`}
                      className={cn(
                        "h-12 w-full min-w-0 rounded-lg border bg-[#06060A] text-center font-mono text-xl font-semibold text-[#F5F6FA] caret-[#A9A1FF] outline-none transition-[border-color,box-shadow] duration-150 focus:border-[#6A5CFF]/80 focus:shadow-[0_0_0_3px_rgba(106,92,255,0.16)] disabled:opacity-60 sm:h-14 sm:text-2xl",
                        error ? "border-[#F43F5E]/50" : digit ? "border-white/[0.2]" : "border-white/[0.09]",
                      )}
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={submitting || !codeComplete}
                onClick={() => void verifyCode(digits.join(""))}
                className={cn(PRIMARY_BUTTON, "h-11 w-full text-sm")}
              >
                {submitting && <span aria-hidden="true" className="parsory-spinner h-4 w-4" />}
                {submitting ? "Verifying…" : "Verify & continue"}
              </button>

              <div className="flex items-center justify-between gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setError(null);
                    setTimeout(() => emailRef.current?.focus(), 30);
                  }}
                  className="inline-flex min-h-11 items-center gap-1 rounded text-[#9BA3B3] outline-none hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-8"
                >
                  <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                  Change email
                </button>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || submitting}
                  onClick={() => void requestCode(email)}
                  className="parsory-tabular inline-flex min-h-11 items-center rounded font-medium text-[#E6E9F5] outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 disabled:text-[#7D8597] sm:min-h-8"
                >
                  {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="flex items-start gap-2 border-t border-white/[0.06] px-6 py-3.5 text-[11px] leading-relaxed text-[#7D8597] sm:px-7">
          <ShieldCheck aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>Passwordless code from noreply@parsory.com. Anonymous scans from this browser link automatically.</span>
        </p>
      </div>
    </div>
  );
}

export function AuthModal() {
  const { isModalOpen, modalReason, closeAuthModal, completeLogin } = useAuthModal();

  if (!isModalOpen) return null;

  return <AuthModalInner modalReason={modalReason} closeAuthModal={closeAuthModal} completeLogin={completeLogin} />;
}
