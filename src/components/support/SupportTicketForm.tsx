"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { AlertCircle, Check, ChevronDown, Globe2, Loader2, Lock, Plus } from "lucide-react";
import { INPUT_FIELD, PRIMARY_BUTTON } from "@/components/ui/buttons";
import { CopyButton } from "@/components/ui/CopyButton";
import { LEGAL_ENTITY } from "@/config/legal";
import type { SupportTicketCategory } from "@/db/schema";
import { useAccessGate } from "@/hooks/useAccessGate";
import {
  buildSupportDomainOptions,
  filterSupportScans,
  formatSupportScanStamp,
  type SupportScanOption,
} from "@/lib/support/ticket-scans";
import { SUPPORT_CATEGORIES } from "@/lib/support/validation";
import { cn } from "@/lib/utils/cn";
import {
  ScanStatusChip,
  SupportContextPicker,
  type PickerOption,
} from "./SupportContextPicker";

export interface TicketPrefill {
  category: SupportTicketCategory;
  subject: string;
  /** The visitor's own question; starts the message when that field is still empty. */
  message?: string;
  /** Preserves the visitor's last Ask Parsory question for founder triage context. */
  assistantQuery?: string;
  topicId?: string;
  /** Language of the conversation that escalated; the Resend acknowledgement follows it. */
  locale?: "en" | "de";
  seq: number;
}

interface SupportTicketFormProps {
  /** The signed-in account's address. When set, replies always go there. */
  initialEmail?: string | null;
  /** The visitor's own latest scans, newest first, for the context pickers. */
  scanOptions?: readonly SupportScanOption[];
  /** Sanitized internal route where the visitor started their support flow. */
  sourcePath?: string | null;
  /** Returns the most recent Ask Parsory question in this session (if any). */
  resolveAssistantQuery?: () => string | null;
  prefill: TicketPrefill | null;
}

interface TicketReceipt {
  ticketCode: string;
  email: string;
  emailAckDelivered: boolean;
}

/** INPUT_FIELD at 16px below `sm`, so iOS Safari never zooms the page when a field takes focus. */
const FIELD = INPUT_FIELD.replace(" text-sm ", " text-[16px] sm:text-sm ");
const LABEL = "mb-2 block text-[13px] font-medium text-[#C9CEDB]";
const OPTIONAL_TAG = "font-normal text-[#6B7385]";
const QUIET_ACTION =
  "inline-flex min-h-10 items-center gap-1.5 rounded-md text-[13px] text-[#9BA3B3] underline decoration-transparent underline-offset-4 outline-none transition-[color,text-decoration-color] duration-150 hover:text-[#F5F6FA] hover:decoration-white/40 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80";
const GATE_REASON =
  "Private Preview — verify your whitelisted email before submitting a support ticket.";

/** Picker values that are not a domain or scan ID. */
const NO_DOMAIN = "";
const OTHER_DOMAIN = "__other__";
const NO_SCAN = "";

const MUTED_ROW = "truncate text-[#9BA3B3]";

/**
 * The contact form, reduced to what a person writes: topic, subject, message.
 * Signed-in tickets reply to the account address, and the technical context is
 * picked from the visitor's own scans instead of typed. No frame: the fields are
 * the only surfaces.
 */
export function SupportTicketForm({
  initialEmail,
  scanOptions = [],
  sourcePath = "/support",
  resolveAssistantQuery,
  prefill,
}: SupportTicketFormProps) {
  const { isLocked, openAccessGateModal, markLocked } = useAccessGate();
  const accountEmail = initialEmail?.trim() || null;
  const [email, setEmail] = useState(accountEmail ?? "");
  const [category, setCategory] = useState<SupportTicketCategory>(
    prefill?.category ?? "billing",
  );
  const [subject, setSubject] = useState(prefill?.subject ?? "");
  const [message, setMessage] = useState(prefill?.message ?? "");
  const [domainChoice, setDomainChoice] = useState<string>(NO_DOMAIN);
  const [domainOrUrl, setDomainOrUrl] = useState("");
  const [scanChoice, setScanChoice] = useState<string>(NO_SCAN);
  const [showOptional, setShowOptional] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [appliedPrefillSeq, setAppliedPrefillSeq] = useState<number>(
    prefill?.seq ?? 0,
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<TicketReceipt | null>(null);
  const [topicMenuOpen, setTopicMenuOpen] = useState(false);

  const emailRef = useRef<HTMLInputElement | null>(null);
  const messageRef = useRef<HTMLTextAreaElement | null>(null);
  const domainRef = useRef<HTMLInputElement | null>(null);
  const topicPickerRef = useRef<HTMLDivElement | null>(null);
  // The prefill a deep link arrives with is not a fresh escalation: no focus jump on load.
  const focusedSeqRef = useRef(prefill?.seq ?? 0);

  useEffect(() => {
    if (!topicMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        topicPickerRef.current &&
        event.target instanceof Node &&
        !topicPickerRef.current.contains(event.target)
      ) {
        setTopicMenuOpen(false);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setTopicMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [topicMenuOpen]);

  const handleTopicTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const idx = SUPPORT_CATEGORIES.findIndex((item) => item.id === category);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = SUPPORT_CATEGORIES[(idx + 1) % SUPPORT_CATEGORIES.length];
      if (next) setCategory(next.id);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev =
        SUPPORT_CATEGORIES[
          (idx - 1 + SUPPORT_CATEGORIES.length) % SUPPORT_CATEGORIES.length
        ];
      if (prev) setCategory(prev.id);
    }
  };

  // Synchronize prefill cleanly during render when a new escalation trigger fires
  if (prefill && prefill.seq !== appliedPrefillSeq) {
    setAppliedPrefillSeq(prefill.seq);
    setCategory(prefill.category);
    if (prefill.subject) {
      setSubject(prefill.subject);
    }
    if (prefill.message && !message.trim()) {
      setMessage(prefill.message);
    }
    setReceipt(null);
    setError(null);
  }

  // A new escalation places the caret where typing continues: email if empty, else message.
  useEffect(() => {
    if (!prefill || prefill.seq === focusedSeqRef.current) return;
    focusedSeqRef.current = prefill.seq;
    const target = email.trim() ? messageRef.current : emailRef.current;
    target?.focus({ preventScroll: true });
  }, [prefill, email]);

  const activeCategoryMeta =
    SUPPORT_CATEGORIES.find((c) => c.id === category) ?? SUPPORT_CATEGORIES[0]!;

  const hasScans = scanOptions.length > 0;
  const domainOptions = useMemo(
    () => buildSupportDomainOptions(scanOptions),
    [scanOptions],
  );
  const pickedDomain =
    domainChoice === NO_DOMAIN || domainChoice === OTHER_DOMAIN ? null : domainChoice;
  const visibleScans = useMemo(
    () => filterSupportScans(scanOptions, pickedDomain),
    [scanOptions, pickedDomain],
  );

  const domainPickerOptions = useMemo<PickerOption[]>(
    () => [
      {
        value: NO_DOMAIN,
        label: "Not about a specific domain",
        content: <span className={MUTED_ROW}>Not about a specific domain</span>,
      },
      ...domainOptions.map((option) => ({
        value: option.domain,
        label: option.domain,
        content: (
          <>
            <Globe2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#7D8597]" />
            <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-[#E6E9F5]">
              {option.domain}
            </span>
            <span className="parsory-tabular hidden shrink-0 text-[11.5px] text-[#7D8597] sm:inline">
              {option.scanCount === 1 ? "1 scan" : `${option.scanCount} scans`}
            </span>
            <ScanStatusChip scan={option.latest} />
          </>
        ),
        trigger: (
          <>
            <Globe2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#7D8597]" />
            <span className="min-w-0 truncate font-mono text-[13px] text-[#E6E9F5]">
              {option.domain}
            </span>
          </>
        ),
      })),
      {
        value: OTHER_DOMAIN,
        label: "Another domain",
        content: (
          <>
            <Plus aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#7D8597]" />
            <span className={MUTED_ROW}>Another domain…</span>
          </>
        ),
        trigger: (
          <>
            <Plus aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#7D8597]" />
            <span className="truncate text-[#E6E9F5]">Another domain</span>
          </>
        ),
      },
    ],
    [domainOptions],
  );

  const scanPickerOptions = useMemo<PickerOption[]>(
    () => [
      {
        value: NO_SCAN,
        label: "Not about a specific scan",
        content: <span className={MUTED_ROW}>Not about a specific scan</span>,
      },
      ...visibleScans.map((scan) => {
        const stamp = formatSupportScanStamp(scan.createdAt);
        return {
          value: scan.id,
          label: pickedDomain ? stamp : `${scan.domain}, ${stamp}`,
          content: (
            <>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="parsory-tabular truncate text-[13px] text-[#E6E9F5]">
                  {stamp}
                </span>
                {!pickedDomain && (
                  <span className="truncate font-mono text-[11.5px] text-[#7D8597]">
                    {scan.domain}
                  </span>
                )}
              </span>
              <ScanStatusChip scan={scan} />
            </>
          ),
          trigger: (
            <>
              <span className="parsory-tabular min-w-0 truncate text-[13px] text-[#E6E9F5]">
                {pickedDomain ? stamp : `${scan.domain} · ${stamp}`}
              </span>
              <ScanStatusChip scan={scan} />
            </>
          ),
        };
      }),
    ],
    [visibleScans, pickedDomain],
  );

  const chooseDomain = (value: string) => {
    setDomainChoice(value);
    // A scan from another domain no longer fits the ticket.
    const scan = scanOptions.find((item) => item.id === scanChoice);
    if (scan && scan.domain !== value) setScanChoice(NO_SCAN);
    if (value === OTHER_DOMAIN) {
      requestAnimationFrame(() => domainRef.current?.focus({ preventScroll: true }));
    }
  };

  const chooseScan = (value: string) => {
    setScanChoice(value);
    const scan = scanOptions.find((item) => item.id === value);
    if (scan) setDomainChoice(scan.domain);
  };

  const submittedDomain = !hasScans
    ? domainOrUrl.trim()
    : domainChoice === OTHER_DOMAIN
      ? domainOrUrl.trim()
      : (pickedDomain ?? "");
  const optionalOpen = hasScans || showOptional || domainOrUrl !== "";

  const submitTicket = async () => {
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: accountEmail ?? email,
          category,
          subject,
          message,
          domainOrUrl: submittedDomain || undefined,
          scanId: scanChoice || undefined,
          assistantTopicId: prefill?.topicId,
          assistantQuery:
            (prefill?.assistantQuery ?? resolveAssistantQuery?.())?.trim() || undefined,
          sourcePath: sourcePath || "/support",
          locale: prefill?.locale ?? "en",
          privacyAccepted,
          website: honeypot,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        ticketCode?: string;
        emailAckDelivered?: boolean;
        error?: string;
        code?: string;
      } | null;

      if (res.status === 401 && data?.code === "PRIVATE_PREVIEW_LOCKED") {
        markLocked();
        openAccessGateModal({
          reason: GATE_REASON,
          onUnlocked: () => {
            void submitTicket();
          },
        });
        return;
      }

      if (!res.ok || !data?.ok || !data.ticketCode) {
        setError(
          data?.error ??
            `Unable to send your message. You can also email ${LEGAL_ENTITY.emailPrimary} directly.`,
        );
        return;
      }

      setReceipt({
        ticketCode: data.ticketCode,
        email: accountEmail ?? email,
        emailAckDelivered: Boolean(data.emailAckDelivered),
      });
      setMessage("");
      setDomainOrUrl("");
      setDomainChoice(NO_DOMAIN);
      setScanChoice(NO_SCAN);
      setShowOptional(false);
    } catch {
      setError(
        `Network error while sending your message. Please try again or email ${LEGAL_ENTITY.emailPrimary}.`,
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
        reason: GATE_REASON,
        onUnlocked: () => {
          void submitTicket();
        },
      });
      return;
    }

    void submitTicket();
  };

  if (receipt) {
    return (
      <div
        role="status"
        className="relative rounded-2xl border border-[#34D399]/20 bg-[#34D399]/[0.035] p-6 [overflow-wrap:anywhere] sm:p-8"
      >
        {/* Signal-mint hairline on the receipt's top edge */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 -top-px h-px bg-[linear-gradient(90deg,transparent,#34D399_50%,transparent)]"
        />
        <p className="text-[13px] font-medium text-[#34D399]">Message received</p>
        <h3 className="mt-2 text-[20px] font-semibold leading-snug tracking-[-0.015em] text-[#F5F6FA]">
          We&rsquo;ll reply to {receipt.email}
        </h3>
        <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-[#9BA3B3]">
          {receipt.emailAckDelivered
            ? "A confirmation with this reference is on its way. Reply to it anytime to add screenshots or details."
            : `Your message is saved under this reference. If no confirmation arrives shortly, quote it at ${LEGAL_ENTITY.emailPrimary}.`}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/[0.07] pt-5">
          <span className="text-[13px] text-[#7D8597]">Reference</span>
          <span className="parsory-tabular font-mono text-[14px] font-medium text-[#F5F6FA]">
            {receipt.ticketCode}
          </span>
          <CopyButton
            text={receipt.ticketCode}
            ariaLabel={`Copy reference ${receipt.ticketCode}`}
          />
        </div>
        <button
          type="button"
          onClick={() => setReceipt(null)}
          className={cn(QUIET_ACTION, "mt-5")}
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label="Open a Parsory support ticket"
      className="space-y-6"
    >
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

      {/* Reply address + topic share one 44px baseline */}
      <div className="grid gap-6 sm:grid-cols-2">
        {accountEmail ? (
          <div className="min-w-0">
            <span id="support-email-label" className={LABEL}>
              Reply to
            </span>
            <div
              role="group"
              aria-labelledby="support-email-label"
              aria-describedby="support-email-note"
              className="flex h-11 min-w-0 items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.015] px-3.5"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399] shadow-[0_0_8px_rgba(52,211,153,0.55)]"
              />
              <span className="min-w-0 flex-1 truncate text-[14px] text-[#E6E9F5]">
                {accountEmail}
              </span>
              <span
                id="support-email-note"
                className="inline-flex shrink-0 items-center gap-1 text-[11.5px] text-[#7D8597]"
              >
                <Lock aria-hidden="true" className="h-3 w-3" />
                Your account
              </span>
            </div>
          </div>
        ) : (
          <div className="min-w-0">
            <label htmlFor="support-email" className={LABEL}>
              Email
            </label>
            <input
              ref={emailRef}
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
        )}

        <div className="min-w-0">
          <label id="support-category-label" htmlFor="support-category" className={LABEL}>
            Topic
          </label>
          <div ref={topicPickerRef} className="relative">
            <button
              id="support-category"
              type="button"
              role="combobox"
              aria-labelledby="support-category-label"
              aria-haspopup="listbox"
              aria-expanded={topicMenuOpen}
              aria-controls="support-category-listbox"
              onClick={() => setTopicMenuOpen((open) => !open)}
              onKeyDown={handleTopicTriggerKeyDown}
              className={cn(
                FIELD,
                "flex h-11 cursor-pointer items-center justify-between gap-2 px-3.5 text-left",
              )}
            >
              <span className="min-w-0 truncate text-[#E6E9F5]">
                {activeCategoryMeta.shortLabel}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  "h-4 w-4 shrink-0 text-[#7D8597] transition-transform duration-150",
                  topicMenuOpen && "rotate-180 text-[#C4BDFF]",
                )}
              />
            </button>

            {topicMenuOpen && (
              <ul
                id="support-category-listbox"
                role="listbox"
                aria-labelledby="support-category-label"
                className="absolute inset-x-0 top-[calc(100%+0.375rem)] z-30 overflow-hidden rounded-xl border border-white/[0.1] bg-[#0D0E16] py-1 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)]"
              >
                {SUPPORT_CATEGORIES.map((item) => {
                  const selected = item.id === category;
                  return (
                    <li
                      key={item.id}
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        setCategory(item.id);
                        setTopicMenuOpen(false);
                      }}
                      className={cn(
                        "flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-[13.5px] transition-colors duration-100",
                        selected
                          ? "bg-white/[0.06] font-medium text-[#F5F6FA]"
                          : "text-[#C9CEDB] hover:bg-white/[0.04] hover:text-[#F5F6FA]",
                      )}
                    >
                      <span className="min-w-0 truncate">{item.shortLabel}</span>
                      {selected && (
                        <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="support-subject" className={LABEL}>
          Subject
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
        <label htmlFor="support-message" className={LABEL}>
          Message
        </label>
        <textarea
          ref={messageRef}
          id="support-message"
          required
          rows={6}
          minLength={15}
          maxLength={4000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="What happened, and what did you expect? Exact error messages and timestamps help. Never paste passwords or private API keys."
          className={cn(FIELD, "min-h-[152px] px-3.5 py-3 leading-relaxed")}
        />
      </div>

      {!optionalOpen && (
        <button
          type="button"
          aria-expanded={false}
          aria-controls="support-optional-fields"
          onClick={() => {
            setShowOptional(true);
            requestAnimationFrame(() => domainRef.current?.focus());
          }}
          className={cn(QUIET_ACTION, "-mt-2")}
        >
          <Plus aria-hidden="true" className="h-3.5 w-3.5" />
          Add affected domain (optional)
        </button>
      )}

      {hasScans ? (
        <div id="support-optional-fields" className="grid gap-6 sm:grid-cols-2">
          <div className="min-w-0">
            <span id="support-domain-label" className={LABEL}>
              Affected domain <span className={OPTIONAL_TAG}>(optional)</span>
            </span>
            <SupportContextPicker
              id="support-domain-picker"
              labelId="support-domain-label"
              options={domainPickerOptions}
              value={domainChoice}
              onChange={chooseDomain}
            />
            {domainChoice === OTHER_DOMAIN && (
              <>
                <label htmlFor="support-domain" className="sr-only">
                  Other domain or URL
                </label>
                <input
                  ref={domainRef}
                  id="support-domain"
                  type="text"
                  maxLength={255}
                  value={domainOrUrl}
                  onChange={(e) => setDomainOrUrl(e.target.value)}
                  placeholder="https://example.com"
                  className={cn(FIELD, "mt-2 h-11 px-3.5 font-mono")}
                />
              </>
            )}
          </div>

          <div className="min-w-0">
            <span id="support-scan-label" className={LABEL}>
              Related scan <span className={OPTIONAL_TAG}>(optional)</span>
            </span>
            {domainChoice === OTHER_DOMAIN ? (
              <p className="flex h-11 items-center rounded-xl border border-dashed border-white/[0.08] px-3.5 text-[13px] text-[#7D8597]">
                No scans for this domain yet
              </p>
            ) : (
              <SupportContextPicker
                id="support-scan-picker"
                labelId="support-scan-label"
                options={scanPickerOptions}
                value={scanChoice}
                onChange={chooseScan}
              />
            )}
          </div>
        </div>
      ) : (
        <div id="support-optional-fields" hidden={!optionalOpen}>
          <label htmlFor="support-domain" className={LABEL}>
            Affected domain or URL <span className={OPTIONAL_TAG}>(optional)</span>
          </label>
          <input
            ref={domainRef}
            id="support-domain"
            type="text"
            maxLength={255}
            value={domainOrUrl}
            onChange={(e) => setDomainOrUrl(e.target.value)}
            placeholder="https://example.com"
            className={cn(FIELD, "h-11 px-3.5 font-mono sm:max-w-[calc(50%-0.75rem)]")}
          />
        </div>
      )}

      <label className="flex cursor-pointer items-start gap-3 text-[12.5px] leading-relaxed text-[#9BA3B3]">
        <input
          type="checkbox"
          required
          checked={privacyAccepted}
          onChange={(e) => setPrivacyAccepted(e.target.checked)}
          className="mt-[3px] h-4 w-4 shrink-0 cursor-pointer rounded border-white/20 bg-[#0B0B12] accent-[#6A5CFF]"
        />
        <span>
          <strong className="font-medium text-[#D5DAE8]">
            GDPR &amp; US Email Transfer Consent (Art. 6(1)(b)/(f) &amp; Art. 49(1)(a) GDPR):
          </strong>{" "}
          I expressly consent to Parsory processing this ticket (and, if signed in, attaching
          relevant account, billing, and scan context so we can help directly), sending a receipt
          via Resend, and routing email correspondence through{" "}
          <strong>Purelymail LLC (USA)</strong>. I acknowledge that Purelymail operates in the
          United States without an EU adequacy decision or EU-U.S. DPF/SCC safeguards (which
          carries risks such as potential access by US authorities without equivalent EU legal
          remedies). Consent is voluntary, revocable anytime for the future (Art. 7(3) GDPR), and
          postal contact remains available via our{" "}
          <Link
            href="/impressum"
            className="text-[#D5DAE8] underline decoration-white/25 underline-offset-2 transition-colors hover:text-[#F5F6FA]"
          >
            Legal Notice
          </Link>
          . Details in the{" "}
          <Link
            href="/datenschutz"
            className="text-[#D5DAE8] underline decoration-white/25 underline-offset-2 transition-colors hover:text-[#F5F6FA]"
          >
            Privacy Policy
          </Link>
          .
        </span>
      </label>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 text-[13px] leading-relaxed text-[#FDA4AF]"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className={cn(PRIMARY_BUTTON, "h-11 px-6 text-[14px]")}
      >
        {submitting ? (
          <>
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            Sending…
          </>
        ) : (
          "Submit support ticket"
        )}
      </button>
    </form>
  );
}
