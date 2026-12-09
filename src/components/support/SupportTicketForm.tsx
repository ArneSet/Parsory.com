"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  MailCheck,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  INPUT_FIELD,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/components/ui/buttons";
import { CopyButton } from "@/components/ui/CopyButton";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { LEGAL_ENTITY } from "@/config/legal";
import type { SupportTicketCategory } from "@/db/schema";
import { useAccessGate } from "@/hooks/useAccessGate";
import { SUPPORT_CATEGORIES } from "@/lib/support/validation";
import { cn } from "@/lib/utils/cn";

export interface TicketPrefill {
  category: SupportTicketCategory;
  subject: string;
  topicId?: string;
  /** Language of the conversation that escalated; the Resend acknowledgement follows it. */
  locale?: "en" | "de";
  seq: number;
}

interface SupportTicketFormProps {
  initialEmail?: string | null;
  prefill: TicketPrefill | null;
}

interface TicketReceipt {
  ticketCode: string;
  createdAt: string;
  email: string;
  emailAckDelivered: boolean;
  message: string;
}

/** Categories the API triages as high priority (mirrors `resolveSupportPriority`). */
const PRIORITY_CATEGORIES: ReadonlySet<SupportTicketCategory> = new Set([
  "billing",
  "cancellation",
  "privacy",
]);

/** INPUT_FIELD at 16px below `sm`, so iOS Safari never zooms the page when a field takes focus. */
const FIELD = INPUT_FIELD.replace(" text-sm ", " text-base sm:text-sm ");
const LABEL_ROW = "mb-1.5 flex h-5 items-center justify-between gap-2";
const LABEL = "text-xs font-medium text-[#C9CEDB]";
const OPTIONAL_LABEL = "mb-1.5 block text-xs font-medium text-[#9BA3B3]";

export function SupportTicketForm({
  initialEmail,
  prefill,
}: SupportTicketFormProps) {
  const { isLocked, openAccessGateModal, markLocked } = useAccessGate();
  const [email, setEmail] = useState(initialEmail ?? "");
  const [category, setCategory] = useState<SupportTicketCategory>(
    prefill?.category ?? "billing",
  );
  const [subject, setSubject] = useState(prefill?.subject ?? "");
  const [message, setMessage] = useState("");
  const [domainOrUrl, setDomainOrUrl] = useState("");
  const [scanId, setScanId] = useState("");
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [appliedPrefillSeq, setAppliedPrefillSeq] = useState<number>(
    prefill?.seq ?? 0,
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<TicketReceipt | null>(null);

  // Synchronize prefill cleanly during render when a new escalation trigger fires
  if (prefill && prefill.seq !== appliedPrefillSeq) {
    setAppliedPrefillSeq(prefill.seq);
    setCategory(prefill.category);
    if (prefill.subject) {
      setSubject(prefill.subject);
    }
    setReceipt(null);
    setError(null);
  }

  const activeCategoryMeta =
    SUPPORT_CATEGORIES.find((c) => c.id === category) ?? SUPPORT_CATEGORIES[0]!;
  const isPriority = PRIORITY_CATEGORIES.has(category);

  const submitTicket = async () => {
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          category,
          subject,
          message,
          domainOrUrl: domainOrUrl.trim() || undefined,
          scanId: scanId.trim() || undefined,
          assistantTopicId: prefill?.topicId,
          locale: prefill?.locale ?? "en",
          privacyAccepted,
          website: honeypot,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        ticketCode?: string;
        createdAt?: string;
        emailAckDelivered?: boolean;
        message?: string;
        error?: string;
        code?: string;
      } | null;

      if (res.status === 401 && data?.code === "PRIVATE_PREVIEW_LOCKED") {
        markLocked();
        openAccessGateModal({
          reason:
            "Private Preview — verify your whitelisted email before submitting a support ticket.",
          onUnlocked: () => {
            void submitTicket();
          },
        });
        return;
      }

      if (!res.ok || !data?.ok || !data.ticketCode) {
        setError(
          data?.error ??
            `Unable to submit your request. You can also email ${LEGAL_ENTITY.emailPrimary} directly.`,
        );
        return;
      }

      setReceipt({
        ticketCode: data.ticketCode,
        createdAt: data.createdAt ?? new Date().toISOString(),
        email,
        emailAckDelivered: Boolean(data.emailAckDelivered),
        message:
          data.message ??
          `Ticket ${data.ticketCode} has been logged and a confirmation was sent to ${email}.`,
      });
      setMessage("");
      setDomainOrUrl("");
      setScanId("");
    } catch {
      setError(
        `Network error while sending your ticket. Please try again or email ${LEGAL_ENTITY.emailPrimary}.`,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    if (isLocked) {
      openAccessGateModal({
        reason:
          "Private Preview — verify your whitelisted email before submitting a support ticket.",
        onUnlocked: () => {
          void submitTicket();
        },
      });
      return;
    }

    void submitTicket();
  };

  return (
    <section
      id="ticket-escalation"
      aria-labelledby="support-ticket-heading"
      className={cn(PANEL_CLASS, "p-5 sm:p-6")}
    >
      <PanelHeader
        titleId="support-ticket-heading"
        title="Escalate to Human Support"
        description="Didn't find an instant answer above? Submit a structured ticket — you get an immediate ticket ID via Resend, and we reply directly into your inbox thread."
        icon={<MailCheck className="h-4 w-4 text-[#C4BDFF]" />}
      />

      {receipt ? (
        <div
          role="status"
          className="relative mt-5 space-y-4 overflow-hidden rounded-xl border border-[#34D399]/35 bg-[#34D399]/[0.06] p-5"
        >
          {/* Signal-mint receipt hairline */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,#34D399_50%,transparent)]"
          />
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0 text-[#34D399]"
              />
              <div>
                <h3 className="text-[15px] font-semibold text-[#F5F6FA]">
                  Support ticket logged
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#C9CEDB]">
                  {receipt.message}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#090910] py-1.5 pl-3 pr-1.5">
              <span className="parsory-tabular font-mono text-xs font-semibold text-[#34D399]">
                {receipt.ticketCode}
              </span>
              <CopyButton
                text={receipt.ticketCode}
                label="Copy ID"
                ariaLabel={`Copy ticket code ${receipt.ticketCode}`}
              />
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#9BA3B3]">
            {receipt.emailAckDelivered
              ? `Confirmation email dispatched to ${receipt.email}. Reply directly to that email anytime to add screenshots or follow-up details.`
              : `Your ticket is securely saved in our queue under ${receipt.ticketCode}. If you don't see a confirmation email shortly, you can reference this code at ${LEGAL_ENTITY.emailPrimary}.`}
          </p>

          <button
            type="button"
            onClick={() => setReceipt(null)}
            className={cn(SECONDARY_BUTTON, "min-h-10 px-4 text-xs")}
          >
            Submit another request
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {/* Anti-spam honeypot — invisible to humans */}
          <div aria-hidden="true" className="hidden">
            <label htmlFor="support-company-website">Website</label>
            <input
              id="support-company-website"
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          {/* Email + Category: identical label rows and 44px controls, so both align to the pixel */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <div className={LABEL_ROW}>
                <label htmlFor="support-email" className={LABEL}>
                  Your Email <span className="text-[#FF8A3D]">*</span>
                </label>
              </div>
              <input
                id="support-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className={cn(FIELD, "h-11 px-3.5")}
              />
            </div>

            <div className="min-w-0">
              <div className={LABEL_ROW}>
                <label htmlFor="support-category" className={LABEL}>
                  Category <span className="text-[#FF8A3D]">*</span>
                </label>
                {isPriority && (
                  <span
                    id="support-category-priority"
                    className="inline-flex h-5 items-center gap-1.5 rounded-md border border-[#FF8A3D]/30 bg-[#FF8A3D]/10 px-1.5 font-mono text-[10px] font-medium leading-none text-[#FFB27A]"
                  >
                    <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#FF8A3D]" />
                    Priority triage
                  </span>
                )}
              </div>
              <div className="relative">
                <select
                  id="support-category"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as SupportTicketCategory)
                  }
                  aria-describedby={isPriority ? "support-category-priority" : undefined}
                  className={cn(FIELD, "h-11 cursor-pointer appearance-none truncate pl-3.5 pr-10")}
                >
                  {SUPPORT_CATEGORIES.map((item) => (
                    <option
                      key={item.id}
                      value={item.id}
                      className="bg-[#10101A] text-[#E6E9F5]"
                    >
                      {item.shortLabel}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D8597]"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="support-subject"
              className="mb-1.5 block text-xs font-medium text-[#C9CEDB]"
            >
              Subject <span className="text-[#FF8A3D]">*</span>
            </label>
            <input
              id="support-subject"
              type="text"
              required
              minLength={4}
              maxLength={140}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={activeCategoryMeta.placeholderSubject}
              className={cn(FIELD, "h-11 px-3.5")}
            />
          </div>

          <div>
            <label
              htmlFor="support-message"
              className="mb-1.5 block text-xs font-medium text-[#C9CEDB]"
            >
              Details <span className="text-[#FF8A3D]">*</span>
            </label>
            <textarea
              id="support-message"
              required
              rows={5}
              minLength={15}
              maxLength={4000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Include relevant details (e.g. exact error message, timestamp, or desired domain count). Never paste passwords or private API keys."
              className={cn(FIELD, "min-h-[128px] px-3.5 py-2.5 leading-relaxed")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="support-domain" className={OPTIONAL_LABEL}>
                Affected Domain or URL (optional)
              </label>
              <input
                id="support-domain"
                type="text"
                maxLength={255}
                value={domainOrUrl}
                onChange={(e) => setDomainOrUrl(e.target.value)}
                placeholder="https://example.com"
                className={cn(FIELD, "h-11 px-3.5 font-mono")}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="support-scan-id" className={OPTIONAL_LABEL}>
                Scan ID (optional)
              </label>
              <input
                id="support-scan-id"
                type="text"
                maxLength={100}
                value={scanId}
                onChange={(e) => setScanId(e.target.value)}
                placeholder="e.g. 4f93c95d-2d73-..."
                className={cn(FIELD, "h-11 px-3.5 font-mono")}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-xs leading-relaxed text-[#9BA3B3]">
            <input
              type="checkbox"
              checked={privacyAccepted}
              onChange={(e) => setPrivacyAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/20 bg-[#0B0B12] accent-[#6A5CFF]"
            />
            <span>
              I agree that Parsory processes this support request and sends a
              confirmation email via Resend pursuant to Art. 6(1)(b)/(f) GDPR as
              described in the{" "}
              <Link
                href="/datenschutz"
                className="text-[#C4BDFF] underline decoration-white/25 underline-offset-2 hover:text-white"
              >
                Privacy Policy (/datenschutz)
              </Link>
              .
            </span>
          </label>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/10 px-4 py-3 text-xs leading-relaxed text-[#FDA4AF]"
            >
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0"
              />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#8A93A5]">
              <ShieldCheck
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 text-[#34D399]"
              />
              Response target: within 1 business day (Billing &amp; Pro prioritized)
            </span>

            <button
              type="submit"
              disabled={submitting}
              className={cn(PRIMARY_BUTTON, "min-h-11 px-5 text-sm")}
            >
              {submitting ? (
                <>
                  <Loader2
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin"
                  />
                  Sending Ticket…
                </>
              ) : (
                <>
                  <Send aria-hidden="true" className="h-4 w-4" />
                  Submit Support Ticket
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
