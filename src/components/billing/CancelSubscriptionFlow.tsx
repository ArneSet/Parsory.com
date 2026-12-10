"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { GHOST_BUTTON, INPUT_FIELD, PRIMARY_BUTTON } from "@/components/ui/buttons";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";

type Step = "entry" | "confirm" | "done";
type TerminationType = "ordinary" | "extraordinary";

interface ReceiptData {
  requestId: string;
  receivedAt: string;
  terminationType: TerminationType;
  messageDe: string;
  messageEn: string;
}

/**
 * Mandatory German § 312k BGB 2-Step Subscription Cancellation Flow (Kündigungsbutton).
 * Reachable in 1 click from the global footer WITHOUT requiring login:
 * - Step 1: Data entry (email, optional reference, termination type, desired date, reason).
 * - Step 2: Review summary + final button explicitly labeled "Jetzt kündigen".
 * - Step 3: Timestamped durable receipt confirmation.
 */
export function CancelSubscriptionFlow({ defaultLang = "de" }: { defaultLang?: "de" | "en" }) {
  const [lang, setLang] = useState<"de" | "en">(defaultLang);
  const [step, setStep] = useState<Step>("entry");

  const [email, setEmail] = useState("");
  const [reference, setReference] = useState("");
  const [terminationType, setTerminationType] = useState<TerminationType>("ordinary");
  const [requestedEndDate, setRequestedEndDate] = useState("");
  const [reason, setReason] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const handleContinueToConfirm = (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(
        lang === "de"
          ? "Bitte geben Sie die E-Mail-Adresse Ihres Parsory-Kontos ein."
          : "Please enter the email address associated with your Parsory account.",
      );
      return;
    }

    if (terminationType === "extraordinary" && reason.trim().length < 10) {
      setError(
        lang === "de"
          ? "Bitte geben Sie bei einer außerordentlichen Kündigung kurz den wichtigen Grund an (mind. 10 Zeichen)."
          : "For extraordinary termination, please briefly describe the reason (at least 10 characters).",
      );
      return;
    }

    setEmail(trimmedEmail);
    setStep("confirm");
  };

  const handleFinalSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/billing/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          reference: reference.trim(),
          terminationType,
          requestedEndDate: requestedEndDate.trim(),
          reason: reason.trim(),
          confirmed: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<ReceiptData> & {
        error?: string;
      };
      if (!res.ok || !data.requestId || !data.receivedAt) {
        throw new Error(
          data.error ||
            "Kündigung konnte nicht übermittelt werden / Unable to submit cancellation.",
        );
      }

      setReceipt({
        requestId: data.requestId,
        receivedAt: data.receivedAt,
        terminationType,
        messageDe: data.messageDe ?? "",
        messageEn: data.messageEn ?? "",
      });
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className={EYEBROW_CLASS}>
            § 312k BGB &middot; {lang === "de" ? "Kündigungsbutton" : "Subscription Cancellation"}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold leading-[1.08] tracking-[-0.035em] text-[#F5F6FA] sm:text-[2.35rem]">
            {lang === "de" ? "Verträge hier kündigen" : "Cancel Subscription"}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#9BA3B3]">
            {lang === "de"
              ? "Beenden Sie Ihr laufendes Pro-Continuous-Abonnement in zwei Schritten — ohne Login. Sie erhalten umgehend eine Eingangs- und Kündigungsbestätigung per E-Mail."
              : "Cancel your recurring Pro Continuous subscription in two steps — no login required. A timestamped confirmation email is sent immediately."}
          </p>
        </div>

        <div
          role="group"
          aria-label="Language"
          className="inline-flex shrink-0 self-start rounded-xl border border-white/[0.08] bg-[#0B0B12] p-1"
        >
          <button
            type="button"
            onClick={() => setLang("de")}
            aria-pressed={lang === "de"}
            className={cn(
              "inline-flex min-h-9 items-center rounded-lg px-3 font-mono text-xs font-medium",
              lang === "de" ? "bg-[#1C1D2B] text-[#F5F6FA]" : "text-[#8A93A5] hover:text-[#D5DAE8]",
            )}
          >
            DE
          </button>
          <button
            type="button"
            onClick={() => setLang("en")}
            aria-pressed={lang === "en"}
            className={cn(
              "inline-flex min-h-9 items-center rounded-lg px-3 font-mono text-xs font-medium",
              lang === "en" ? "bg-[#1C1D2B] text-[#F5F6FA]" : "text-[#8A93A5] hover:text-[#D5DAE8]",
            )}
          >
            EN
          </button>
        </div>
      </div>

      {/* Step progress indicator */}
      <ol className="mt-8 grid grid-cols-2 gap-2 font-mono text-[11px]">
        <li
          className={cn(
            "rounded-lg border px-3 py-2",
            step === "entry"
              ? "border-white/[0.16] bg-[#15151F] text-[#F5F6FA]"
              : "border-white/[0.06] bg-[#0B0B12] text-[#7D8597]",
          )}
        >
          01 &middot; {lang === "de" ? "Vertragsdaten" : "Contract details"}
        </li>
        <li
          className={cn(
            "rounded-lg border px-3 py-2",
            step === "confirm" || step === "done"
              ? "border-white/[0.16] bg-[#15151F] text-[#F5F6FA]"
              : "border-white/[0.06] bg-[#0B0B12] text-[#7D8597]",
          )}
        >
          02 &middot; {lang === "de" ? "Bestätigen („Jetzt kündigen“)" : "Confirm (“Jetzt kündigen”)"}
        </li>
      </ol>

      {/* STEP 1: DATA ENTRY */}
      {step === "entry" && (
        <form
          onSubmit={handleContinueToConfirm}
          noValidate
          className="mt-6 space-y-5 rounded-2xl border border-white/[0.08] bg-[#101018] p-6 sm:p-7"
        >
          <div>
            <label
              htmlFor="cancel-email"
              className="block text-[13px] font-medium text-[#E6E9F5]"
            >
              {lang === "de"
                ? "E-Mail-Adresse Ihres Kontos *"
                : "Account email address *"}
            </label>
            <input
              id="cancel-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@company.com"
              className={cn(INPUT_FIELD, "mt-2 h-11 px-3.5")}
            />
          </div>

          <div>
            <label
              htmlFor="cancel-reference"
              className="block text-[13px] font-medium text-[#E6E9F5]"
            >
              {lang === "de"
                ? "Stripe Abonnement-ID oder Rechnungsnummer (optional)"
                : "Stripe subscription ID or invoice reference (optional)"}
            </label>
            <input
              id="cancel-reference"
              type="text"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder="sub_... / INV-..."
              className={cn(INPUT_FIELD, "mt-2 h-11 px-3.5 font-mono")}
            />
          </div>

          <fieldset className="space-y-2.5">
            <legend className="text-[13px] font-medium text-[#E6E9F5]">
              {lang === "de" ? "Art der Kündigung *" : "Type of termination *"}
            </legend>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.08] bg-[#0B0B12] p-3.5 hover:border-white/[0.16]">
              <input
                type="radio"
                name="terminationType"
                value="ordinary"
                checked={terminationType === "ordinary"}
                onChange={() => setTerminationType("ordinary")}
                className="mt-0.5 accent-[#6A5CFF]"
              />
              <span className="text-xs leading-relaxed">
                <strong className="block text-[13px] font-medium text-[#F5F6FA]">
                  {lang === "de"
                    ? "Ordentliche Kündigung zum Laufzeitende"
                    : "Ordinary cancellation (end of current billing period)"}
                </strong>
                <span className="text-[#9BA3B3]">
                  {lang === "de"
                    ? "Ihr Pro-Continuous-Abo verlängert sich nicht automatisch und endet regulär zum Ablauf des bezahlten Monats."
                    : "Disables automatic renewal immediately; access remains active until your paid period ends."}
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.08] bg-[#0B0B12] p-3.5 hover:border-white/[0.16]">
              <input
                type="radio"
                name="terminationType"
                value="extraordinary"
                checked={terminationType === "extraordinary"}
                onChange={() => setTerminationType("extraordinary")}
                className="mt-0.5 accent-[#6A5CFF]"
              />
              <span className="text-xs leading-relaxed">
                <strong className="block text-[13px] font-medium text-[#F5F6FA]">
                  {lang === "de"
                    ? "Außerordentliche Kündigung (aus wichtigem Grund)"
                    : "Extraordinary termination (for compelling cause)"}
                </strong>
                <span className="text-[#9BA3B3]">
                  {lang === "de"
                    ? "Wird mit Zeitstempel protokolliert und unverzüglich persönlich geprüft."
                    : "Logged immediately with timestamp and flagged for priority manual review."}
                </span>
              </span>
            </label>
          </fieldset>

          <div>
            <label
              htmlFor="cancel-end-date"
              className="block text-[13px] font-medium text-[#E6E9F5]"
            >
              {lang === "de"
                ? "Gewünschtes Kündigungsdatum (optional, sonst nächstmöglicher Zeitpunkt)"
                : "Desired termination date (optional — defaults to earliest effective date)"}
            </label>
            <input
              id="cancel-end-date"
              type="date"
              value={requestedEndDate}
              onChange={(event) => setRequestedEndDate(event.target.value)}
              className={cn(INPUT_FIELD, "mt-2 h-11 px-3.5 font-mono")}
            />
          </div>

          {terminationType === "extraordinary" && (
            <div>
              <label
                htmlFor="cancel-reason"
                className="block text-[13px] font-medium text-[#E6E9F5]"
              >
                {lang === "de"
                  ? "Begründung für die außerordentliche Kündigung *"
                  : "Reason for extraordinary termination *"}
              </label>
              <textarea
                id="cancel-reason"
                rows={4}
                required
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={
                  lang === "de"
                    ? "Bitte schildern Sie kurz den wichtigen Grund…"
                    : "Please describe the reason for extraordinary termination…"
                }
                className={cn(INPUT_FIELD, "mt-2 p-3.5")}
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#F43F5E]/30 bg-[#F43F5E]/[0.06] px-4 py-3 text-xs text-[#FB7185]"
            >
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className={cn(PRIMARY_BUTTON, "h-11 w-full px-5 text-sm")}>
            {lang === "de" ? "Weiter zur Bestätigung" : "Review cancellation"}
          </button>
        </form>
      )}

      {/* STEP 2: REVIEW & FINAL STATUTORY "JETZT KÜNDIGEN" SUBMISSION */}
      {step === "confirm" && (
        <div className="mt-6 space-y-5 rounded-2xl border border-white/[0.08] bg-[#101018] p-6 sm:p-7">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F5F6FA]">
              {lang === "de"
                ? "Angaben prüfen und Kündigung absenden"
                : "Confirm and submit cancellation"}
            </h2>
            <p className="mt-1 text-xs text-[#9BA3B3]">
              {lang === "de"
                ? "Mit Klick auf „Jetzt kündigen“ wird Ihre Kündigungserklärung verbindlich gespeichert und per E-Mail bestätigt."
                : "Clicking “Jetzt kündigen” records your binding termination notice and immediately emails a durable confirmation."}
            </p>
          </div>

          <dl className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#0B0B12] text-sm">
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-[#8A93A5]">Konto / Account</dt>
              <dd className="font-mono text-[#F5F6FA]">{email}</dd>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-[#8A93A5]">{lang === "de" ? "Art" : "Type"}</dt>
              <dd className="text-right text-[#F5F6FA]">
                {terminationType === "ordinary"
                  ? lang === "de"
                    ? "Ordentliche Kündigung zum Laufzeitende"
                    : "Ordinary cancellation at period end"
                  : lang === "de"
                    ? "Außerordentliche Kündigung"
                    : "Extraordinary termination"}
              </dd>
            </div>
            {reference && (
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-[#8A93A5]">Referenz / Ref</dt>
                <dd className="font-mono text-[#F5F6FA]">{reference}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-[#8A93A5]">Datum / Effective</dt>
              <dd className="font-mono text-[#F5F6FA]">
                {requestedEndDate || "Nächstmöglicher Zeitpunkt / Period end"}
              </dd>
            </div>
            {terminationType === "extraordinary" && reason && (
              <div className="px-4 py-3">
                <dt className="text-[#8A93A5]">Begründung / Reason</dt>
                <dd className="mt-1 whitespace-pre-wrap text-xs text-[#E6E9F5]">{reason}</dd>
              </div>
            )}
          </dl>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#F43F5E]/30 bg-[#F43F5E]/[0.06] px-4 py-3 text-xs text-[#FB7185]"
            >
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setError(null);
                setStep("entry");
              }}
              className={cn(GHOST_BUTTON, "h-11 px-4 text-sm")}
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              {lang === "de" ? "Angaben ändern" : "Edit details"}
            </button>

            {/* Mandatory statutory label per § 312k Abs. 2 BGB: "Jetzt kündigen" */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleFinalSubmit()}
              className={cn(PRIMARY_BUTTON, "h-11 flex-1 px-6 text-sm")}
            >
              {submitting ? "Wird übermittelt…" : "Jetzt kündigen"}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: DURABLE CONFIRMATION RECEIPT */}
      {step === "done" && receipt && (
        <div
          role="status"
          className="mt-6 space-y-5 rounded-2xl border border-[#34D399]/30 bg-[#101018] p-6 sm:p-7"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 h-6 w-6 shrink-0 text-[#34D399]" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F5F6FA]">
                {lang === "de"
                  ? "Kündigungserklärung eingegangen"
                  : "Cancellation notice received"}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#C9CEDB]">
                {lang === "de" ? receipt.messageDe : receipt.messageEn}
              </p>
            </div>
          </div>

          <dl className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#0B0B12] font-mono text-xs">
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-[#8A93A5]">VORGANGS-ID</dt>
              <dd className="text-[#F5F6FA]">{receipt.requestId}</dd>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-[#8A93A5]">ZEITSTEMPEL (UTC)</dt>
              <dd className="text-[#F5F6FA]">{receipt.receivedAt}</dd>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-[#8A93A5]">EMPFÄNGER</dt>
              <dd className="text-[#F5F6FA]">{email}</dd>
            </div>
          </dl>

          <p className="flex items-center gap-2 text-xs text-[#9BA3B3]">
            <Mail aria-hidden="true" className="h-4 w-4 shrink-0 text-[#34D399]" />
            <span>
              {lang === "de" ? (
                <>
                  Bestätigung auf dauerhaftem Datenträger (§ 312k Abs. 4 BGB) an{" "}
                  <strong className="text-[#F5F6FA]">{email}</strong> versandt. Rückfragen über unser{" "}
                  <Link href="/support" className="underline">
                    Support-Center
                  </Link>
                  .
                </>
              ) : (
                <>
                  Durable confirmation receipt (§ 312k Abs. 4 BGB) dispatched to{" "}
                  <strong className="text-[#F5F6FA]">{email}</strong>. Questions? Visit our{" "}
                  <Link href="/support" className="underline">
                    Support Center
                  </Link>
                  .
                </>
              )}
            </span>
          </p>

          <Link href="/" className={cn(GHOST_BUTTON, "h-10 px-4 text-xs")}>
            Zurück zu Parsory / Return to Parsory
          </Link>
        </div>
      )}
    </div>
  );
}
