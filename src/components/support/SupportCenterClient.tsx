"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  CreditCard,
  FileWarning,
  KeyRound,
  LifeBuoy,
  Mail,
  Plug,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
import { CopyButton } from "@/components/ui/CopyButton";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { LEGAL_ENTITY } from "@/config/legal";
import type { SupportTicketCategory } from "@/db/schema";
import { buildLocalConciergeReply } from "@/lib/support/concierge";
import {
  SUPPORT_TOPICS,
  getSupportTopicById,
  type SupportTopic,
} from "@/lib/support/knowledge";
import { cn } from "@/lib/utils/cn";
import {
  SupportAssistant,
  type AssistantLocale,
  type AssistantMessage,
  type EscalationRequest,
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

const DASHBOARD_GATE_REASON =
  "Private Preview — verify your whitelisted email to open your Dashboard.";
const CANCELLATION_GATE_REASON =
  "Private Preview — verify your whitelisted email to open the cancellation form.";

function createWelcomeMessage(): AssistantMessage {
  return {
    id: "welcome",
    role: "assistant",
    text: "Ask in English or German, or paste an error code (403, EPROTO, SSRF). Every answer comes from a verified Parsory playbook, so you can act on it right away.",
  };
}

function topicQuestion(topic: SupportTopic, locale: AssistantLocale): string {
  return locale === "de" ? (topic.shortQuestionDe ?? topic.shortQuestion) : topic.shortQuestion;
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
      locale: "en",
    },
    {
      id: `assistant-init-${initialTopic.id}`,
      role: "assistant",
      text: initialTopic.summary,
      topic: initialTopic,
      locale: "en",
      confidence: "high",
      suggestedCategory: initialTopic.category,
    },
  ];
}

/* -------------------------------------------------------------------------- */
/*  Quick dock                                                                */
/* -------------------------------------------------------------------------- */

interface DockItem {
  href: string;
  title: string;
  detail: string;
  icon: LucideIcon;
  tone: string;
  /** Present for routes behind the Private Preview gate. */
  gateReason?: string;
}

const DOCK_ITEMS: readonly DockItem[] = [
  {
    href: "/dashboard",
    title: "Invoices & Billing",
    detail: "Stripe Portal & § 19 UStG PDFs",
    icon: CreditCard,
    tone: "text-[#C4BDFF]",
    gateReason: DASHBOARD_GATE_REASON,
  },
  {
    href: "/kuendigen",
    title: "Cancel Subscription",
    detail: "§ 312k BGB · no login required",
    icon: FileWarning,
    tone: "text-[#FFB27A]",
    gateReason: CANCELLATION_GATE_REASON,
  },
  {
    href: "/api-docs",
    title: "API & Hosted MCP Docs",
    detail: "OpenAPI, CI/CD & Remote MCP",
    icon: BookOpen,
    tone: "text-[#34D399]",
  },
  {
    href: "/status",
    title: "System Status",
    detail: "Web, Postgres, Redis & Worker",
    icon: Activity,
    tone: "text-[#34D399]",
  },
];

const DOCK_CELL =
  "group flex min-h-[3.75rem] min-w-0 items-center gap-2.5 bg-[#101018] px-3 py-3 outline-none transition-colors duration-150 hover:bg-[#14141F] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80 sm:gap-3 sm:px-4";

function DockLink({ item }: { item: DockItem }) {
  const Icon = item.icon;
  const content = (
    <>
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B0B12]"
      >
        <Icon className={cn("h-4 w-4", item.tone)} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-1.5 text-[13px] font-medium leading-snug text-[#F5F6FA] sm:text-sm">
          <span className="min-w-0">{item.title}</span>
          <ArrowUpRight
            aria-hidden="true"
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7D8597] transition-[color,translate] duration-150 group-hover:-translate-y-px group-hover:translate-x-px group-hover:text-[#F5F6FA] motion-reduce:transition-none"
          />
        </span>
        <span className="mt-0.5 hidden truncate text-xs text-[#9BA3B3] sm:block">
          {item.detail}
        </span>
      </span>
    </>
  );

  return item.gateReason ? (
    <GatedLink href={item.href} reason={item.gateReason} className={DOCK_CELL}>
      {content}
    </GatedLink>
  ) : (
    <Link href={item.href} className={DOCK_CELL}>
      {content}
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/*  Playbook directory                                                        */
/* -------------------------------------------------------------------------- */

interface DirectoryGroup {
  id: string;
  title: string;
  /** Filter pill label. */
  pill: string;
  description: string;
  categories: readonly SupportTicketCategory[];
  icon: LucideIcon;
  tone: string;
}

/** Six balanced groups (3 × 2 from `lg`): Agency/B2B and Privacy share a card instead of orphaning. */
const DIRECTORY_GROUPS: readonly DirectoryGroup[] = [
  {
    id: "billing",
    title: "Billing & Invoices",
    pill: "Billing",
    description: "Stripe PDF invoices (§ 19 UStG), missing unlocks and plan changes.",
    categories: ["billing"],
    icon: CreditCard,
    tone: "text-[#C4BDFF]",
  },
  {
    id: "cancellation",
    title: "Cancel & Withdrawal",
    pill: "Cancellation",
    description: "§ 312k BGB cancellation and statutory withdrawal (§ 356 BGB).",
    categories: ["cancellation"],
    icon: FileWarning,
    tone: "text-[#FFB27A]",
  },
  {
    id: "auth",
    title: "Sign-In & OTP",
    pill: "Sign-In",
    description: "6-digit codes, email deliverability and claiming anonymous scans.",
    categories: ["auth"],
    icon: KeyRound,
    tone: "text-[#C4BDFF]",
  },
  {
    id: "scanner",
    title: "Scanner & Scores",
    pill: "Scanner",
    description: "TLS, 403/WAF and SSRF errors, SSR gaps, scoring and rescans.",
    categories: ["scanner"],
    icon: ScanSearch,
    tone: "text-[#34D399]",
  },
  {
    id: "integration",
    title: "Headless Kit, MCP & API",
    pill: "Kit & MCP",
    description: "10-file kit deploys, Hosted MCP, CI/CD keys, stacks and badges.",
    categories: ["integration"],
    icon: Plug,
    tone: "text-[#34D399]",
  },
  {
    id: "agency-privacy",
    title: "Agency, B2B & Privacy",
    pill: "Agency & Privacy",
    description: "More than 5 domains, GDPR / DSGVO requests and security.",
    categories: ["agency", "privacy"],
    icon: ShieldCheck,
    tone: "text-[#C4BDFF]",
  },
];

const GROUP_TOPICS: ReadonlyMap<string, readonly SupportTopic[]> = new Map(
  DIRECTORY_GROUPS.map((group) => [
    group.id,
    SUPPORT_TOPICS.filter((topic) => group.categories.includes(topic.category)),
  ]),
);

const ALL_FILTER = "all";

const DIRECTORY_FILTERS: ReadonlyArray<{ id: string; label: string; count: number }> = [
  {
    id: ALL_FILTER,
    label: "All",
    count: DIRECTORY_GROUPS.reduce((sum, group) => sum + (GROUP_TOPICS.get(group.id)?.length ?? 0), 0),
  },
  ...DIRECTORY_GROUPS.map((group) => ({
    id: group.id,
    label: group.pill,
    count: GROUP_TOPICS.get(group.id)?.length ?? 0,
  })),
];

interface DirectoryCardProps {
  group: DirectoryGroup;
  topics: readonly SupportTopic[];
  expanded: boolean;
  onSelect: (topic: SupportTopic) => void;
}

function DirectoryCard({ group, topics, expanded, onSelect }: DirectoryCardProps) {
  const Icon = group.icon;
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col bg-[#101018] p-5",
        expanded && "sm:col-span-2 lg:col-span-3",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B0B12]"
          >
            <Icon className={cn("h-3.5 w-3.5", group.tone)} />
          </span>
          <h3 className="text-sm font-semibold tracking-[-0.005em] text-[#F5F6FA]">
            {group.title}
          </h3>
        </div>
        <span className="parsory-tabular font-mono text-[11px] text-[#7D8597]">
          <span className="sr-only">Playbooks: </span>
          {String(topics.length).padStart(2, "0")}
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[#8A93A5]">{group.description}</p>
      <ul
        className={cn(
          "-mx-2 mt-3.5 space-y-0.5 border-t border-white/[0.06] pt-3",
          expanded && "sm:grid sm:grid-cols-2 sm:gap-x-6 sm:space-y-0 lg:grid-cols-3",
        )}
      >
        {topics.map((topic) => (
          <li key={topic.id}>
            <button
              type="button"
              onClick={() => onSelect(topic)}
              className="group flex min-h-10 w-full items-start justify-between gap-2 rounded-lg px-2 py-2 text-left text-[13px] leading-snug text-[#C9CEDB] outline-none transition-colors hover:bg-white/[0.04] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-0 sm:py-1.5"
            >
              <span className="min-w-0">{topic.shortQuestion}</span>
              <ChevronRight
                aria-hidden="true"
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5F6678] transition-colors group-hover:text-[#C4BDFF]"
              />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Sidebar                                                                   */
/* -------------------------------------------------------------------------- */

const EMAIL_CHANNELS = [
  { label: "Technical & customer support", email: LEGAL_ENTITY.emailSupport },
  { label: "Contracts, billing & legal (§ 5 DDG)", email: LEGAL_ENTITY.emailPrimary },
  { label: "B2B, agency & general inquiries", email: LEGAL_ENTITY.emailSecondary },
] as const;

/** The /api-docs quick-reference instrument: recessed well, header band, hairline rows. */
const REFERENCE_CARD =
  "overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D0D15] shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]";
const REFERENCE_HEADER =
  "flex min-h-10 items-center gap-2 border-b border-white/[0.06] bg-white/[0.02] px-4";
const STATUTORY_LINK =
  "group flex min-h-11 items-center justify-between gap-3 px-4 py-2 text-[12.5px] text-[#C9CEDB] outline-none transition-colors hover:bg-white/[0.03] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80";

function StatutoryLinkContent({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="min-w-0">{children}</span>
      <ArrowUpRight
        aria-hidden="true"
        className="h-3.5 w-3.5 shrink-0 text-[#5F6678] transition-colors group-hover:text-[#C4BDFF]"
      />
    </>
  );
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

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
      locale: "en",
      seq: 1,
    };
  });
  const [seqCounter, setSeqCounter] = useState(1);
  const [directoryFilter, setDirectoryFilter] = useState<string>(ALL_FILTER);

  const handleSelectTopic = (topic: SupportTopic, locale: AssistantLocale = "en") => {
    const idSeed = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setMessages((prev) => [
      ...prev,
      {
        id: `u-${idSeed}`,
        role: "user",
        text: topicQuestion(topic, locale),
        locale,
      },
      {
        id: `a-${idSeed}`,
        role: "assistant",
        text: topic.summary,
        topic,
        locale,
        confidence: "high",
        suggestedCategory: topic.category,
      },
    ]);
  };

  const handleAskQuery = (query: string) => {
    const reply = buildLocalConciergeReply(query, "/support");
    const idSeed = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    setMessages((prev) => [
      ...prev,
      { id: `u-${idSeed}`, role: "user", text: query, locale: reply.locale },
      {
        id: `a-${idSeed}`,
        role: "assistant",
        text: reply.text,
        locale: reply.locale,
        topic: reply.topic,
        alternatives: reply.suggestedTopics,
        // Already on /support: the escalation button replaces any "open Support Center" link.
        actions: reply.topic
          ? undefined
          : reply.actions.filter((action) => !action.href.startsWith("/support")),
        offerEscalation: reply.offerEscalation,
        suggestedCategory: reply.suggestedCategory,
      },
    ]);
  };

  const handleMarkResolved = (messageId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, resolved: true } : m)),
    );
  };

  const handleEscalate = (request: EscalationRequest) => {
    const nextSeq = seqCounter + 1;
    setSeqCounter(nextSeq);
    setPrefill({
      category: request.category,
      subject: request.subject,
      topicId: request.topicId,
      locale: request.locale,
      seq: nextSeq,
    });
    document
      .getElementById("ticket-escalation")
      ?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  };

  const handleReset = () => {
    setMessages([createWelcomeMessage()]);
  };

  const visibleGroups =
    directoryFilter === ALL_FILTER
      ? DIRECTORY_GROUPS
      : DIRECTORY_GROUPS.filter((group) => group.id === directoryFilter);

  return (
    <div className="relative">
      {/* Observatory horizon: the same faint indigo dome and ember warmth as /pricing and
          /api-docs. Pure CSS; the content wrapper is `relative` so it paints above without
          creating a stacking context. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[38rem] bg-[radial-gradient(50%_62%_at_50%_0%,rgba(106,92,255,0.10),rgba(6,6,10,0)_72%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[26rem] bg-[radial-gradient(22%_44%_at_86%_0%,rgba(255,138,61,0.04),rgba(6,6,10,0)_70%)]"
      />

      <div className="relative mx-auto w-full max-w-6xl px-4 pb-24 pt-8 sm:px-6 sm:pt-10 lg:px-8">
        {/* Page Header */}
        <header className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-end lg:gap-12">
          <div>
            <p className={EYEBROW_CLASS}>Support &amp; Self-Service Center</p>
            <h1 className="mt-3 text-balance font-display text-3xl font-semibold leading-[1.06] tracking-[-0.04em] text-[#F5F6FA] sm:text-[2.75rem]">
              Instant answers. Zero ticket wait.
            </h1>
          </div>
          <p className="max-w-2xl text-[14.5px] leading-relaxed text-[#9BA3B3] lg:pb-0.5">
            Invoices (§ 19 UStG), § 312k BGB cancellation, sign-in codes, scanner errors and Hosted
            MCP — resolved in seconds, or escalated to a tracked ticket answered from your inbox.
          </p>
        </header>

        {/* Self-Service Quick Dock: one hairline instrument, four direct exits */}
        <nav
          aria-label="Direct self-service actions"
          className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.07] lg:grid-cols-4"
        >
          {DOCK_ITEMS.map((item) => (
            <DockLink key={item.href} item={item} />
          ))}
        </nav>

        {/* Main Conversational Self-Service Assistant */}
        <div className="mt-6">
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
        <section aria-labelledby="support-directory-heading" className="mt-14">
          <div className="max-w-2xl">
            <h2
              id="support-directory-heading"
              className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#F5F6FA] sm:text-[1.75rem]"
            >
              Verified playbooks
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#9BA3B3]">
              Pick any guide to open its step-by-step fix and copyable snippets in the assistant
              above.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter playbooks by category"
            className="mt-5 flex flex-wrap gap-1.5"
          >
            {DIRECTORY_FILTERS.map((filter) => {
              const active = directoryFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDirectoryFilter(filter.id)}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-[12.5px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-9",
                    active
                      ? "border-white/25 bg-white/[0.09] text-[#F5F6FA]"
                      : "border-white/[0.08] bg-white/[0.02] text-[#9BA3B3] hover:border-white/[0.16] hover:text-[#E6E9F5]",
                  )}
                >
                  {filter.label}
                  <span
                    className={cn(
                      "parsory-tabular font-mono text-[10.5px]",
                      active ? "text-[#B5BCCB]" : "text-[#6B7385]",
                    )}
                  >
                    {filter.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Architectural bento: one frame, hairline seams via a 1px gap over the rim colour */}
          <div className="mt-4 grid gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.07] sm:grid-cols-2 lg:grid-cols-3">
            {visibleGroups.map((group) => (
              <DirectoryCard
                key={group.id}
                group={group}
                topics={GROUP_TOPICS.get(group.id) ?? []}
                expanded={directoryFilter !== ALL_FILTER}
                onSelect={(topic) => handleSelectTopic(topic, "en")}
              />
            ))}
          </div>
        </section>

        {/* Ticket Escalation + Direct Email Channels */}
        <div className="mt-14 grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="min-w-0 lg:col-span-8">
            <SupportTicketForm initialEmail={initialEmail} prefill={prefill} />
          </div>

          <aside aria-label="Direct contact and statutory links" className="min-w-0 space-y-4 lg:col-span-4">
            <section aria-labelledby="support-email-heading" className={REFERENCE_CARD}>
              <div className={REFERENCE_HEADER}>
                <Mail aria-hidden="true" className="h-3.5 w-3.5 text-[#C4BDFF]" />
                <h2 id="support-email-heading" className="text-[12px] font-medium text-[#B5BCCB]">
                  Direct email channels
                </h2>
              </div>
              <dl className="divide-y divide-white/[0.06]">
                {EMAIL_CHANNELS.map((channel) => (
                  <div key={channel.email} className="px-4 py-3">
                    <dt className="text-[12px] font-medium text-[#8A93A5]">{channel.label}</dt>
                    <dd className="mt-1.5 flex min-w-0 items-center justify-between gap-3">
                      <a
                        href={`mailto:${channel.email}`}
                        className="min-w-0 truncate font-mono text-[13px] text-[#F5F6FA] underline-offset-4 outline-none transition-colors hover:text-[#C4BDFF] hover:underline focus-visible:underline"
                      >
                        {channel.email}
                      </a>
                      <CopyButton text={channel.email} ariaLabel={`Copy ${channel.email}`} />
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="border-t border-white/[0.06] px-4 py-3 text-[11.5px] leading-relaxed text-[#7D8597]">
                DKIM/SPF-authenticated and monitored in Berlin (CET/CEST).
              </p>
            </section>

            <section aria-labelledby="support-statutory-heading" className={REFERENCE_CARD}>
              <div className={REFERENCE_HEADER}>
                <LifeBuoy aria-hidden="true" className="h-3.5 w-3.5 text-[#34D399]" />
                <h2 id="support-statutory-heading" className="text-[12px] font-medium text-[#B5BCCB]">
                  Statutory self-service (DE / EU)
                </h2>
              </div>
              <ul className="divide-y divide-white/[0.06]">
                <li>
                  <Link href="/impressum" className={STATUTORY_LINK}>
                    <StatutoryLinkContent>Impressum / Legal Notice (§ 5 DDG)</StatutoryLinkContent>
                  </Link>
                </li>
                <li>
                  <Link href="/datenschutz" className={STATUTORY_LINK}>
                    <StatutoryLinkContent>Datenschutz / Privacy Policy (DSGVO)</StatutoryLinkContent>
                  </Link>
                </li>
                <li>
                  <Link href="/widerruf" className={STATUTORY_LINK}>
                    <StatutoryLinkContent>Widerrufsbelehrung / Right of Withdrawal</StatutoryLinkContent>
                  </Link>
                </li>
                <li>
                  <GatedLink
                    href="/kuendigen"
                    reason={CANCELLATION_GATE_REASON}
                    className={STATUTORY_LINK}
                  >
                    <StatutoryLinkContent>Verträge hier kündigen (§ 312k BGB)</StatutoryLinkContent>
                  </GatedLink>
                </li>
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
