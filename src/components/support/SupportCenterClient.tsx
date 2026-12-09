"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  CreditCard,
  FileWarning,
  LifeBuoy,
  Mail,
} from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
import { EYEBROW_CLASS, PANEL_CLASS } from "@/components/ui/panel";
import { LEGAL_ENTITY } from "@/config/legal";
import type { SupportTicketCategory } from "@/db/schema";
import {
  SUPPORT_TOPICS,
  getSupportTopicById,
  matchSupportQuery,
  type SupportTopic,
} from "@/lib/support/knowledge";
import { SUPPORT_CATEGORIES } from "@/lib/support/validation";
import { cn } from "@/lib/utils/cn";
import {
  SupportAssistant,
  type AssistantMessage,
} from "./SupportAssistant";
import {
  SupportTicketForm,
  type TicketPrefill,
} from "./SupportTicketForm";

interface SupportCenterClientProps {
  initialEmail?: string | null;
  initialTopicId?: string | null;
  initialEscalate?: boolean;
}

function createWelcomeMessage(): AssistantMessage {
  return {
    id: "welcome",
    role: "assistant",
    text: "Hi — I'm the deterministic Parsory Support Assistant. Pick a topic above or type your question in English or German (including error codes like 403, EPROTO, SSRF, MCP, invoice, or kündigen) for an immediate, verified answer.",
  };
}

function buildInitialMessages(initialTopicId?: string | null): AssistantMessage[] {
  const initialTopic = getSupportTopicById(initialTopicId);
  if (!initialTopic) return [createWelcomeMessage()];
  return [
    createWelcomeMessage(),
    {
      id: `user-init-${initialTopic.id}`,
      role: "user",
      text: initialTopic.shortQuestion,
    },
    {
      id: `assistant-init-${initialTopic.id}`,
      role: "assistant",
      text: initialTopic.summary,
      topic: initialTopic,
      confidence: "high",
      suggestedCategory: initialTopic.category,
    },
  ];
}

const DIRECTORY_CATEGORIES: readonly SupportTicketCategory[] = [
  "billing",
  "cancellation",
  "auth",
  "scanner",
  "integration",
  "agency",
  "privacy",
] as const;

export function SupportCenterClient({
  initialEmail,
  initialTopicId,
  initialEscalate = false,
}: SupportCenterClientProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>(() =>
    buildInitialMessages(initialTopicId),
  );
  const [prefill, setPrefill] = useState<TicketPrefill | null>(() => {
    if (!initialEscalate) return null;
    const topic = getSupportTopicById(initialTopicId);
    if (!topic) return null;
    return {
      category: topic.category,
      subject: topic.defaultTicketSubject,
      topicId: topic.id,
      seq: 1,
    };
  });
  const [seqCounter, setSeqCounter] = useState(1);

  const handleSelectTopic = (topic: SupportTopic, viaLabel?: string) => {
    const idSeed = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setMessages((prev) => [
      ...prev,
      {
        id: `u-${idSeed}`,
        role: "user",
        text: viaLabel ?? topic.shortQuestion,
      },
      {
        id: `a-${idSeed}`,
        role: "assistant",
        text: topic.summary,
        topic,
        confidence: "high",
        suggestedCategory: topic.category,
      },
    ]);
  };

  const handleAskQuery = (query: string) => {
    const match = matchSupportQuery(query);
    const idSeed = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    if (match.bestMatch) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${idSeed}`, role: "user", text: query },
        {
          id: `a-${idSeed}`,
          role: "assistant",
          text: match.bestMatch!.summary,
          topic: match.bestMatch,
          alternatives: match.alternatives,
          confidence: match.confidence,
          suggestedCategory: match.suggestedCategory,
        },
      ]);
      return;
    }

    setMessages((prev) => [
      ...prev,
      { id: `u-${idSeed}`, role: "user", text: query },
      {
        id: `a-${idSeed}`,
        role: "assistant",
        text: "I couldn't match that directly to a verified playbook without guessing. Check the related guides below, or open a structured support ticket so we can inspect your exact case.",
        topic: null,
        alternatives: match.alternatives,
        confidence: "low",
        suggestedCategory: match.suggestedCategory,
      },
    ]);
  };

  const handleMarkResolved = (messageId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, resolved: true } : m)),
    );
  };

  const handleEscalate = (options: {
    category: SupportTicketCategory;
    subject: string;
    topicId?: string;
  }) => {
    const nextSeq = seqCounter + 1;
    setSeqCounter(nextSeq);
    setPrefill({
      category: options.category,
      subject: options.subject,
      topicId: options.topicId,
      seq: nextSeq,
    });
    document
      .getElementById("ticket-escalation")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleReset = () => {
    setMessages([createWelcomeMessage()]);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16 lg:px-8">
      {/* Page Header */}
      <header className="max-w-3xl">
        <p className={EYEBROW_CLASS}>Support &amp; Self-Service Center</p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.04em] text-[#F5F6FA] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.08]">
          Instant answers. Zero ticket wait.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-[#9BA3B3]">
          Resolve billing invoices, § 312k BGB cancellations, OTP sign-in checks,
          scanner diagnostics, and Hosted MCP / Headless Kit integration in seconds
          — or escalate directly into our tracked Resend support queue.
        </p>
      </header>

      {/* Top Self-Service Action Strip */}
      <nav
        aria-label="Direct self-service actions"
        className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <GatedLink
          href="/dashboard"
          reason="Private Preview — verify your whitelisted email to open your Dashboard."
          className={cn(
            PANEL_CLASS,
            "group flex items-start gap-3 p-4 transition-colors hover:border-white/[0.18]",
          )}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B0B12] text-[#C4BDFF]">
            <CreditCard aria-hidden="true" className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-1 text-sm font-medium text-[#F5F6FA]">
              Invoices &amp; Billing
              <ArrowUpRight
                aria-hidden="true"
                className="h-3.5 w-3.5 text-[#7D8597] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F5F6FA]"
              />
            </span>
            <span className="mt-0.5 block text-xs text-[#9BA3B3]">
              Stripe Portal &amp; § 19 UStG PDFs
            </span>
          </span>
        </GatedLink>

        <GatedLink
          href="/kuendigen"
          reason="Private Preview — verify your whitelisted email to open the cancellation form."
          className={cn(
            PANEL_CLASS,
            "group flex items-start gap-3 p-4 transition-colors hover:border-white/[0.18]",
          )}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B0B12] text-[#FFB27A]">
            <FileWarning aria-hidden="true" className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-1 text-sm font-medium text-[#F5F6FA]">
              Cancel Subscription
              <ArrowUpRight
                aria-hidden="true"
                className="h-3.5 w-3.5 text-[#7D8597] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F5F6FA]"
              />
            </span>
            <span className="mt-0.5 block text-xs text-[#9BA3B3]">
              § 312k BGB · No login required
            </span>
          </span>
        </GatedLink>

        <Link
          href="/api-docs"
          className={cn(
            PANEL_CLASS,
            "group flex items-start gap-3 p-4 transition-colors hover:border-white/[0.18]",
          )}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B0B12] text-[#34D399]">
            <BookOpen aria-hidden="true" className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-1 text-sm font-medium text-[#F5F6FA]">
              API &amp; Hosted MCP Docs
              <ArrowUpRight
                aria-hidden="true"
                className="h-3.5 w-3.5 text-[#7D8597] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F5F6FA]"
              />
            </span>
            <span className="mt-0.5 block text-xs text-[#9BA3B3]">
              OpenAPI, CI/CD &amp; Remote MCP
            </span>
          </span>
        </Link>

        <Link
          href="/status"
          className={cn(
            PANEL_CLASS,
            "group flex items-start gap-3 p-4 transition-colors hover:border-white/[0.18]",
          )}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B0B12] text-[#34D399]">
            <Activity aria-hidden="true" className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-1 text-sm font-medium text-[#F5F6FA]">
              System Status
              <ArrowUpRight
                aria-hidden="true"
                className="h-3.5 w-3.5 text-[#7D8597] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F5F6FA]"
              />
            </span>
            <span className="mt-0.5 block text-xs text-[#9BA3B3]">
              Live Web, Postgres, Redis &amp; Worker
            </span>
          </span>
        </Link>
      </nav>

      {/* Main Conversational Self-Service Assistant */}
      <div className="mt-8">
        <SupportAssistant
          messages={messages}
          onAskQuery={handleAskQuery}
          onSelectTopic={handleSelectTopic}
          onMarkResolved={handleMarkResolved}
          onEscalate={handleEscalate}
          onReset={handleReset}
        />
      </div>

      {/* Browsable Knowledge Directory */}
      <section aria-labelledby="support-directory-heading" className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="support-directory-heading"
              className="font-display text-xl font-semibold tracking-[-0.025em] text-[#F5F6FA]"
            >
              Browse Verified Playbooks
            </h2>
            <p className="mt-1 text-sm text-[#9BA3B3]">
              Click any guide to open its step-by-step fix and copyable snippets
              in the assistant above.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {DIRECTORY_CATEGORIES.map((catId) => {
            const meta = SUPPORT_CATEGORIES.find((c) => c.id === catId);
            const topics = SUPPORT_TOPICS.filter((t) => t.category === catId);
            if (!meta || topics.length === 0) return null;

            return (
              <div
                key={catId}
                className={cn(PANEL_CLASS, "flex flex-col p-5")}
              >
                <h3 className="text-sm font-semibold text-[#F5F6FA]">
                  {meta.shortLabel}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#7D8597]">
                  {meta.description}
                </p>
                <ul className="mt-3.5 space-y-1.5 border-t border-white/[0.06] pt-3">
                  {topics.map((topic) => (
                    <li key={topic.id}>
                      <button
                        type="button"
                        onClick={() => {
                          handleSelectTopic(topic);
                          document
                            .getElementById("support-assistant-heading")
                            ?.scrollIntoView({
                              behavior: "smooth",
                              block: "start",
                            });
                        }}
                        className="group flex w-full items-start justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-[#C9CEDB] outline-none transition-colors hover:bg-white/[0.04] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                      >
                        <span>{topic.shortQuestion}</span>
                        <ArrowUpRight
                          aria-hidden="true"
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5F6678] transition-colors group-hover:text-[#C4BDFF]"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ticket Escalation + Direct Email Channels */}
      <div className="mt-12 grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-8">
          <SupportTicketForm initialEmail={initialEmail} prefill={prefill} />
        </div>

        <aside className="space-y-4 lg:col-span-4">
          <div className={cn(PANEL_CLASS, "p-5")}>
            <div className="flex items-center gap-2.5">
              <Mail aria-hidden="true" className="h-4 w-4 text-[#C4BDFF]" />
              <h2 className="text-sm font-semibold text-[#F5F6FA]">
                Direct Email Channels
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#9BA3B3]">
              Prefer sending an email directly? All channels are DKIM/SPF
              authenticated and monitored in Berlin (CET/CEST).
            </p>
            <dl className="mt-4 space-y-3 border-t border-white/[0.06] pt-3.5 text-xs">
              <div>
                <dt className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#7D8597]">
                  Technical &amp; Customer Support
                </dt>
                <dd className="mt-0.5">
                  <a
                    href={`mailto:${LEGAL_ENTITY.emailSupport}`}
                    className="font-mono text-[#E6E9F5] hover:text-[#C4BDFF]"
                  >
                    {LEGAL_ENTITY.emailSupport}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#7D8597]">
                  Contracts, Billing &amp; Legal (§ 5 DDG)
                </dt>
                <dd className="mt-0.5">
                  <a
                    href={`mailto:${LEGAL_ENTITY.emailPrimary}`}
                    className="font-mono text-[#E6E9F5] hover:text-[#C4BDFF]"
                  >
                    {LEGAL_ENTITY.emailPrimary}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#7D8597]">
                  B2B, Agency &amp; General Inquiries
                </dt>
                <dd className="mt-0.5">
                  <a
                    href={`mailto:${LEGAL_ENTITY.emailSecondary}`}
                    className="font-mono text-[#E6E9F5] hover:text-[#C4BDFF]"
                  >
                    {LEGAL_ENTITY.emailSecondary}
                  </a>
                </dd>
              </div>
            </dl>
          </div>

          <div className={cn(PANEL_CLASS, "p-5")}>
            <div className="flex items-center gap-2.5">
              <LifeBuoy aria-hidden="true" className="h-4 w-4 text-[#34D399]" />
              <h2 className="text-sm font-semibold text-[#F5F6FA]">
                Statutory Self-Service (DE / EU)
              </h2>
            </div>
            <ul className="mt-3 space-y-2 text-xs text-[#9BA3B3]">
              <li>
                <Link
                  href="/impressum"
                  className="hover:text-[#F5F6FA]"
                >
                  Impressum / Legal Notice (§ 5 DDG) &rarr;
                </Link>
              </li>
              <li>
                <Link
                  href="/datenschutz"
                  className="hover:text-[#F5F6FA]"
                >
                  Datenschutz / Privacy Policy (DSGVO) &rarr;
                </Link>
              </li>
              <li>
                <Link
                  href="/widerruf"
                  className="hover:text-[#F5F6FA]"
                >
                  Widerrufsbelehrung / Right of Withdrawal &rarr;
                </Link>
              </li>
              <li>
                <GatedLink
                  href="/kuendigen"
                  reason="Private Preview — verify your whitelisted email to open the cancellation form."
                  className="hover:text-[#F5F6FA]"
                >
                  Verträge hier kündigen (§ 312k BGB) &rarr;
                </GatedLink>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
