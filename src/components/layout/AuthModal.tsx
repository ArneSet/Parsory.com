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
import { INPUT_FIELD, PRIMARY_BUTTON, PRIMARY_BUTTON_SHINE } from "@/components/ui/buttons";
import { useAuthModal } from "@/hooks/useAuthModal";
import { cn } from "@/lib/utils/cn";
import type { UserProfile } from "@/types/scan";

const CODE_LENGTH = 6;
const emptyCode = () => Array.from({ length: CODE_LENGTH }, () => "");
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function AuthModalInner({
  modalReason,
  closeAuthModal,
  completeLogin,
}: {
  modalReason: string | null;
  closeAuthModal: () => void;
  completeLogin: (user: UserProfile) => Promise<void>;
}) {
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(emptyCode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [deliveryMode, setDeliveryMode] = useState<"resend" | "dev-console" | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const dialogRef = useRef<HTMLDivElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);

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

  // Escape closes from anywhere while the dialog is open (not mid-request).
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) closeAuthModal();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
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
      };
      if (!res.ok) {
        setError(data.error || "Unable to send verification code.");
        return;
      }
      setEmail(data.email || targetEmail.trim().toLowerCase());
      setDeliveryMode(data.deliveryMode ?? "resend");
      setStep("otp");
      setResendCooldown(45);
      setDigits(emptyCode());
      focusDigit(0);
    } catch {
      setError("Network error while sending code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    await requestCode(email);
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
      };
      if (!res.ok || !data.user) {
        setError(data.error || "Invalid verification code.");
        setShakeKey((key) => key + 1);
        setDigits(emptyCode());
        focusDigit(0);
        return;
      }
      await completeLogin(data.user);
    } catch {
      setError("Network error while verifying code.");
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

  const handleDigitKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      e.preventDefault();
      const next = [...digits];
      next[index - 1] = "";
      setDigits(next);
      digitRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      digitRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < CODE_LENGTH - 1) {
      e.preventDefault();
      digitRefs.current[index + 1]?.focus();
    } else if (e.key === "Enter") {
      void verifyCode(digits.join(""));
    }
  };

  const handlePaste = (index: number, e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    e.preventDefault();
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

  return (
    <div
      className="fixed inset-0 z-[70] flex overflow-y-auto bg-[#05050A]/70 p-4 backdrop-blur-md"
      onMouseDown={(event) => {
        // Clicking the backdrop must not pull focus out of the dialog.
        if (event.target === event.currentTarget) event.preventDefault();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        aria-describedby="auth-modal-description"
        onKeyDown={onDialogKeyDown}
        className="parsory-specular relative m-auto w-full max-w-[26.5rem] rounded-3xl border border-white/10 bg-[#0E0E19]/95 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.95),0_0_80px_-30px_rgba(106,92,255,0.65)] backdrop-blur-xl"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-[linear-gradient(90deg,#6A5CFF,#A855F7_55%,#FF8A3D)] shadow-[0_0_20px_2px_rgba(168,85,247,0.75)]" />
          <div className="absolute inset-0 bg-[radial-gradient(70%_45%_at_50%_0%,rgba(106,92,255,0.22),transparent_70%)]" />
          <div className="parsory-noise absolute inset-0" />
        </div>

        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close sign-in dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#9BA3B3] outline-none transition-colors hover:bg-white/[0.06] hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>

        <div className="px-6 pb-6 pt-8 sm:px-8 sm:pb-7">
          <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-[linear-gradient(160deg,rgba(106,92,255,0.25),rgba(11,11,18,0.95))] shadow-[0_0_34px_-8px_rgba(106,92,255,0.9),inset_0_1px_0_rgba(255,255,255,0.1)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logos/ribbon.svg" alt="" aria-hidden="true" width={30} height={32} className="h-8 w-auto" />
          </div>

          <h2
            id="auth-modal-title"
            className="mt-5 text-center font-display text-xl font-semibold tracking-[-0.02em] text-[#E6E9F5]"
          >
            {step === "email" ? "Sign in without passwords" : "Enter your 6-digit code"}
          </h2>
          <p id="auth-modal-description" className="mx-auto mt-2 max-w-sm text-center text-sm leading-relaxed text-[#9BA3B3]">
            {step === "email" ? (
              modalReason ||
              "Get a one-time 6-digit sign-in code by email. Scans you just ran link to your workspace automatically."
            ) : (
              <>
                We sent a code to <span className="break-all font-medium text-[#E6E9F5]">{email}</span>.
              </>
            )}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/[0.08] px-3.5 py-2.5 text-xs text-[#FB7185]"
            >
              {error}
            </div>
          )}

          {step === "email" ? (
            <form onSubmit={handleEmailSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="parsory-auth-email"
                  className="mb-2 block font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-[#9BA3B3]"
                >
                  Work or personal email
                </label>
                <div className="relative">
                  <Mail aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BA3B3]" />
                  <input
                    ref={emailRef}
                    id="parsory-auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className={cn(INPUT_FIELD, "h-12 pl-10 pr-4")}
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className={cn(PRIMARY_BUTTON, "h-12 w-full text-sm")}>
                <span aria-hidden="true" className={PRIMARY_BUTTON_SHINE} />
                <span className="relative">{submitting ? "Sending 6-digit code…" : "Send 6-digit code"}</span>
                <ArrowRight aria-hidden="true" className="relative h-4 w-4 transition-transform duration-300 group-hover/btn:translate-x-0.5" />
              </button>
            </form>
          ) : (
            <div className="mt-6 space-y-5">
              {deliveryMode === "dev-console" && (
                <p className="flex items-start gap-2 rounded-xl border border-[#34D399]/30 bg-[#34D399]/[0.08] px-3.5 py-2.5 text-xs text-[#34D399]">
                  <Terminal aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Dev mode: the 6-digit code is printed in the server terminal.
                </p>
              )}

              <div key={shakeKey} className={cn(shakeKey > 0 && "parsory-shake")}>
                <div role="group" aria-label="6-digit verification code" className="grid grid-cols-6 gap-2 sm:gap-2.5">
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
                      onChange={(e) => handleDigitChange(i, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(i, e)}
                      onPaste={(e) => handlePaste(i, e)}
                      onFocus={(e) => e.currentTarget.select()}
                      aria-label={`Digit ${i + 1} of ${CODE_LENGTH}`}
                      className={cn(
                        "h-14 w-full min-w-0 rounded-xl border bg-[#0B0B12]/80 text-center font-mono text-2xl font-semibold text-[#E6E9F5] caret-[#A855F7] outline-none transition-[border-color,box-shadow,background-color] duration-200 focus:border-[#6A5CFF] focus:bg-[#6A5CFF]/[0.08] focus:shadow-[0_0_0_4px_rgba(106,92,255,0.22),0_0_24px_-4px_rgba(106,92,255,0.95)] disabled:opacity-60",
                        error ? "border-[#F43F5E]/45" : digit ? "border-white/25" : "border-white/10",
                      )}
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={submitting || !codeComplete}
                onClick={() => void verifyCode(digits.join(""))}
                className={cn(PRIMARY_BUTTON, "h-12 w-full text-sm")}
              >
                <span aria-hidden="true" className={PRIMARY_BUTTON_SHINE} />
                {submitting && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/brand/ui/loader-lite.svg" alt="" aria-hidden="true" width={16} height={16} className="relative h-4 w-4" />
                )}
                <span className="relative">{submitting ? "Verifying…" : "Verify & Continue"}</span>
              </button>

              <div className="flex items-center justify-between gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setError(null);
                    setTimeout(() => emailRef.current?.focus(), 30);
                  }}
                  className="inline-flex items-center gap-1 rounded text-[#9BA3B3] outline-none hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
                >
                  <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                  Change email
                </button>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || submitting}
                  onClick={() => void requestCode(email)}
                  className="parsory-tabular rounded font-medium text-[#C4A1FF] outline-none hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 disabled:text-[#9BA3B3]/70"
                >
                  {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
                </button>
              </div>
            </div>
          )}

          <p className="mt-6 flex items-start justify-center gap-2 border-t border-white/[0.06] pt-4 text-center text-[11px] leading-relaxed text-[#9BA3B3]">
            <ShieldCheck aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34D399]" />
            <span>
              Passwordless 6-digit code via noreply@parsory.com &bull; Auto-links your anonymous scans
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

export function AuthModal() {
  const { isModalOpen, modalReason, closeAuthModal, completeLogin } =
    useAuthModal();

  if (!isModalOpen) return null;

  return (
    <AuthModalInner
      modalReason={modalReason}
      closeAuthModal={closeAuthModal}
      completeLogin={completeLogin}
    />
  );
}
