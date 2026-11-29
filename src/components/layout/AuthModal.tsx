"use client";

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ArrowRight, CheckCircle2, Mail, ShieldCheck, X } from "lucide-react";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import { useAuthModal } from "@/hooks/useAuthModal";
import type { UserProfile } from "@/types/scan";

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
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deliveryMode, setDeliveryMode] = useState<"resend" | "dev-console" | null>(
    null,
  );
  const [resendCooldown, setResendCooldown] = useState(0);

  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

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
      setDigits(["", "", "", "", "", ""]);
      setTimeout(() => digitRefs.current[0]?.focus(), 50);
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
    if (codeStr.length !== 6) return;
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
        setDigits(["", "", "", "", "", ""]);
        setTimeout(() => digitRefs.current[0]?.focus(), 50);
        return;
      }
      await completeLogin(data.user);
    } catch {
      setError("Network error while verifying code.");
    } finally {
      setSubmitting(false);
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

    const next = [...digits];
    if (numeric.length > 1) {
      const chars = numeric.slice(0, 6).split("");
      for (let i = 0; i < 6; i++) {
        next[i] = chars[i] ?? "";
      }
      setDigits(next);
      const joined = next.join("");
      if (joined.length === 6) {
        void verifyCode(joined);
      } else {
        digitRefs.current[Math.min(5, chars.length)]?.focus();
      }
      return;
    }

    next[index] = numeric;
    setDigits(next);

    if (index < 5) {
      digitRefs.current[index + 1]?.focus();
    } else {
      const joined = next.join("");
      if (joined.length === 6) {
        void verifyCode(joined);
      }
    }
  };

  const handleDigitKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      digitRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = Array.from({ length: 6 }, (_, i) => pasted[i] ?? "");
    setDigits(next);
    if (pasted.length === 6) {
      void verifyCode(pasted);
    } else {
      digitRefs.current[Math.min(5, pasted.length)]?.focus();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[rgba(155,163,179,0.2)] bg-[#131320] shadow-2xl">
        <div
          className="h-1 w-full"
          style={{
            background:
              "linear-gradient(90deg, #6A5CFF 0%, #A855F7 55%, #FF8A3D 100%)",
          }}
        />

        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close modal"
          className="absolute right-4 top-5 rounded-lg p-1.5 text-[#9BA3B3] transition-colors hover:bg-[#1A1A2E] hover:text-[#E6E9F5]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="p-6 sm:p-8">
          <div className="mb-5">
            <ParsoryRibbonLogo size={28} showWordmark />
          </div>

          <h2
            id="auth-modal-title"
            className="font-display text-xl font-semibold text-[#E6E9F5]"
          >
            {step === "email"
              ? "Sign in without passwords"
              : "Enter your 6-digit code"}
          </h2>

          <p className="mt-1.5 text-sm text-[#9BA3B3]">
            {modalReason ||
              (step === "email"
                ? "Enter your email to receive a one-time 6-digit sign-in code. Any scans you just ran will automatically link to your workspace."
                : `We sent a 6-digit verification code to ${email}.`)}
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3.5 py-2.5 text-xs text-[#F43F5E]">
              {error}
            </div>
          )}

          {step === "email" ? (
            <form onSubmit={handleEmailSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="parsory-auth-email"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#9BA3B3]"
                >
                  Work or Personal Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BA3B3]" />
                  <input
                    id="parsory-auth-email"
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded-xl border border-[rgba(155,163,179,0.2)] bg-[#0B0B12] py-3 pl-10 pr-4 text-sm text-[#E6E9F5] placeholder-[#9BA3B3]/60 focus:border-[#6A5CFF] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6A5CFF] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#5B4DF0] disabled:opacity-60"
              >
                <span>{submitting ? "Sending 6-Digit Code..." : "Send 6-Digit Code"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-2 text-xs text-[#9BA3B3]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#34D399]" />
                <span>Passwordless OTP via Resend &bull; 30-day HttpOnly session</span>
              </div>
            </form>
          ) : (
            <div className="mt-6 space-y-5">
              {deliveryMode === "dev-console" && (
                <div className="rounded-lg border border-[#34D399]/35 bg-[#34D399]/10 px-3.5 py-2.5 text-xs text-[#34D399]">
                  Dev mode active: check your server terminal banner for the 6-digit OTP code.
                </div>
              )}

              <div className="flex justify-between gap-2">
                {digits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      digitRefs.current[i] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    maxLength={6}
                    value={digit}
                    disabled={submitting}
                    onChange={(e) => handleDigitChange(i, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(i, e)}
                    onPaste={handlePaste}
                    aria-label={`Digit ${i + 1}`}
                    className="h-14 w-12 rounded-xl border border-[rgba(155,163,179,0.25)] bg-[#0B0B12] text-center font-mono text-2xl font-bold text-[#E6E9F5] transition-colors focus:border-[#6A5CFF] focus:outline-none disabled:opacity-60"
                  />
                ))}
              </div>

              <button
                type="button"
                disabled={submitting || digits.join("").length !== 6}
                onClick={() => void verifyCode(digits.join(""))}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6A5CFF] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#5B4DF0] disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{submitting ? "Verifying..." : "Verify & Continue"}</span>
              </button>

              <div className="flex items-center justify-between text-xs text-[#9BA3B3]">
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setError(null);
                  }}
                  className="hover:text-[#E6E9F5]"
                >
                  Change email
                </button>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || submitting}
                  onClick={() => void requestCode(email)}
                  className="text-[#6A5CFF] hover:text-[#A855F7] disabled:text-[#9BA3B3]/50"
                >
                  {resendCooldown > 0
                    ? `Resend code in ${resendCooldown}s`
                    : "Resend code"}
                </button>
              </div>
            </div>
          )}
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
