"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, ChevronRight, ChevronUp, Eye, Layers, Wallet } from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import { ReplyPending, useReplyPause } from "./ReplyPause";
import { SECONDARY_BUTTON } from "@/components/ui/buttons";
import { HairlineTabs, hairlineTabIds } from "@/components/ui/HairlineTabs";
import type { SupportTicketCategory } from "@/db/schema";
import { cn } from "@/lib/utils/cn";
import {
  resolveConciergeReply,
  detectReplyLocale,
  buildGuideReply,
  type ConciergeHistoryTurn,
  type ConciergeReply,
} from "@/lib/support/concierge";
import {
  SUPPORT_TOPICS,
  getSupportTopicById,
  type SupportTopic,
} from "@/lib/support/knowledge";
import {
  ResolutionSheet,
  SupportCommandBar,
  type AssistantLocale,
  type EscalationRequest,
  type Resolution,
} from "./SupportAssistant";
import {
  SupportTicketForm,
  type TicketPrefill,
} from "./SupportTicketForm";
import type { SupportScanOption } from "@/lib/support/ticket-scans";
import { SUPPORT_HANDOFF_QUERY_KEY } from "@/lib/support/triage-context";

interface SupportCenterClientProps {
  initialEmail?: string | null;
  /** The visitor's own latest scans for the ticket's domain and scan pickers. */
  scanOptions?: readonly SupportScanOption[];
  initialTopicId?: string | null;
  initialLocale?: AssistantLocale;
  initialEscalate?: boolean;
  /** Sanitized internal route where the visitor opened Ask Parsory before landing here. */
  initialSourcePath?: string | null;
}

const DASHBOARD_GATE_REASON =
  "Private Preview — verify your whitelisted email to open your Dashboard.";
const CANCELLATION_GATE_REASON =
  "Private Preview — verify your whitelisted email to open the cancellation form.";

/** Anchor of the contact form; the floating concierge deep-links here (`#ticket-escalation`). */
const CONTACT_ANCHOR_ID = "ticket-escalation";
/** Sticky navbar height (`--nav-height`). */
const NAV_CLEARANCE_PX = 56;
/** Breathing room between the navbar and a revealed answer. */
const SHEET_OFFSET_PX = 24;
/** Below this much visible sheet, a new answer would open off-screen. */
const MIN_VISIBLE_SHEET_PX = 260;

const STARTING_POINTS = [
  { id: "sales-business-outcomes", title: "Understand the benefit", detail: "What a scan can show about your business", icon: Eye, color: "text-[#D7B5FD]" },
  { id: "product-stack-compatibility", title: "Connect my website", detail: "Setup options for the platform you use", icon: Layers, color: "text-[#F3C695]" },
  { id: "billing-plans-compare", title: "Choose a plan", detail: "Free scan, one-time kit or hosted service", icon: Wallet, color: "text-[#9DD9C8]" },
] as const;

/* -------------------------------------------------------------------------- */
/*  Topics index                                                              */
/* -------------------------------------------------------------------------- */

interface TopicGroup {
  id: string;
  tab: string;
  title: string;
  scope: string;
  categories: readonly SupportTicketCategory[];
}

const TOPIC_GROUPS: readonly TopicGroup[] = [
  {
    id: "getting-started",
    tab: "Getting Started",
    title: "Product, Business & Onboarding",
    scope: "What agents can read, what a scan measures and how to get started.",
    categories: ["other"],
  },
  {
    id: "billing",
    tab: "Billing",
    title: "Billing & Invoices",
    scope: "Stripe PDF invoices (§ 19 UStG), unlocks and plan changes.",
    categories: ["billing"],
  },
  {
    id: "cancellation",
    tab: "Cancellation",
    title: "Cancellation & Withdrawal",
    scope: "§ 312k BGB cancellation and § 356 BGB withdrawal.",
    categories: ["cancellation"],
  },
  {
    id: "auth",
    tab: "Sign-In",
    title: "Sign-In & OTP",
    scope: "6-digit codes, email deliverability and anonymous scans.",
    categories: ["auth"],
  },
  {
    id: "scanner",
    tab: "Scanner",
    title: "Scanner & Scores",
    scope: "TLS, 403/WAF and SSRF errors, SSR gaps, scoring and rescans.",
    categories: ["scanner"],
  },
  {
    id: "integration",
    tab: "Kit & MCP",
    title: "Headless Kit, MCP & API",
    scope: "10-file kit deploys, Hosted MCP, CI/CD keys, stacks and badges.",
    categories: ["integration"],
  },
  {
    id: "agency-privacy",
    tab: "Agency & Privacy",
    title: "Agency, B2B & Privacy",
    scope: "More than 5 domains, GDPR / DSGVO requests and security.",
    categories: ["agency", "privacy"],
  },
];

const GROUP_TOPICS: ReadonlyMap<string, readonly SupportTopic[]> = new Map(
  TOPIC_GROUPS.map((group) => [
    group.id,
    SUPPORT_TOPICS.filter((topic) => group.categories.includes(topic.category)),
  ]),
);

const ALL_TAB = "all";
const TOPIC_TABS = [
  { id: ALL_TAB, label: "All" },
  ...TOPIC_GROUPS.map((group) => ({ id: group.id, label: group.tab })),
];
const TOPICS_TAB_ID_BASE = "support-topics";

/* -------------------------------------------------------------------------- */
/*  Contact                                                                   */
/* -------------------------------------------------------------------------- */

const EXIT_LINK =
  "inline-flex min-h-11 items-center gap-1 rounded-md text-[13px] text-[#9BA3B3] outline-none transition-colors duration-150 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-9";
const LEGAL_LINK =
  "rounded-sm text-[#7D8597] outline-none transition-colors duration-150 hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80";

/* -------------------------------------------------------------------------- */
/*  Resolutions                                                               */
/* -------------------------------------------------------------------------- */

function resolutionFromReply(reply: ConciergeReply, id: string, query?: string): Resolution {
  return {
    ...reply,
    id,
    query,
    related: reply.suggestedTopics,
    // Already on /support: "Write to us" replaces any link back into this page.
    actions: reply.actions.filter(
      (action) => !action.href.startsWith("/support") || action.href.startsWith("/support?topic="),
    ),
  };
}

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

/**
 * /support as three calm chapters on the canvas: a spotlight question bar that resolves
 * into one editorial answer sheet, a frameless topics index, and a direct line to a person.
 */
export function SupportCenterClient({
  initialEmail,
  scanOptions = [],
  initialTopicId,
  initialLocale = "en",
  initialEscalate = false,
  initialSourcePath = null,
}: SupportCenterClientProps) {
  const [resolution, setResolution] = useState<Resolution | null>(() => {
    const topic = getSupportTopicById(initialTopicId);
    return topic ? resolutionFromReply(buildGuideReply(topic.id, initialLocale), "initial") : null;
  });
  const [lastAssistantQuery, setLastAssistantQuery] = useState<string | null>(null);
  const handoffQueryRef = useRef<string | null>(null);
  const [prefill, setPrefill] = useState<TicketPrefill | null>(() => {
    if (!initialEscalate) return null;
    const topic = resolution?.topic;
    return {
      category: topic?.category ?? "other",
      subject: topic?.defaultTicketSubject ?? "",
      topicId: topic?.id,
      locale: initialLocale,
      seq: 1,
    };
  });
  const [seqCounter, setSeqCounter] = useState(1);
  const [topicTab, setTopicTab] = useState<string>(ALL_TAB);
  const [ticketOpen, setTicketOpen] = useState<boolean>(initialEscalate);

  // Restore any question handed off from the floating Ask Parsory widget via
  // sessionStorage (kept out of URLs so user text never enters access logs).
  useEffect(() => {
    try {
      const handedOff = window.sessionStorage.getItem(SUPPORT_HANDOFF_QUERY_KEY);
      if (!handedOff) return;
      window.sessionStorage.removeItem(SUPPORT_HANDOFF_QUERY_KEY);
      const trimmed = handedOff.trim().slice(0, 300);
      if (trimmed) {
        handoffQueryRef.current = trimmed;
      }
    } catch {
      // Ignore storage access errors in restricted browsing modes.
    }
  }, []);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const sheetHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const resolutionCounterRef = useRef(0);
  const resolutionId = resolution?.id ?? null;
  const pause = useReplyPause();
  const replyLocale = resolution?.locale ?? initialLocale;
  const historyRef = useRef<ConciergeHistoryTurn[]>(
    resolution?.topic ? [{ role: "assistant", text: resolution.text, topicId: resolution.topic.id, locale: resolution.locale }] : [],
  );
  // An answer that arrives with the page (deep link) stays where the browser put it.
  const initialResolutionIdRef = useRef(resolutionId);

  // Bring each new answer into view (just under the navbar) when it would open
  // off-screen; picks from below the fold also move keyboard focus onto it.
  useEffect(() => {
    if (!resolutionId || resolutionId === initialResolutionIdRef.current) return;
    const sheet = sheetRef.current;
    if (!sheet) return;
    const top = sheet.getBoundingClientRect().top;
    if (top < NAV_CLEARANCE_PX || top > window.innerHeight - MIN_VISIBLE_SHEET_PX) {
      window.scrollTo({
        top: window.scrollY + top - NAV_CLEARANCE_PX - SHEET_OFFSET_PX,
        behavior: scrollBehavior(),
      });
    }
    sheetHeadingRef.current?.focus({ preventScroll: true });
  }, [resolutionId]);

  const nextResolutionId = () => {
    resolutionCounterRef.current += 1;
    return `r${resolutionCounterRef.current}`;
  };

  const commitAnswer = (next: Resolution) => {
    const turn: ConciergeHistoryTurn = {
      role: "assistant", text: next.text, topicId: next.topic?.id, guideStep: next.guideStep, locale: next.locale,
      nextPrompt: next.nextPrompt,
      candidateTopicId: next.nextPrompt === "confirm-guide" ? next.related[0]?.id : undefined,
    };
    const turns: ConciergeHistoryTurn[] = next.query ? [{ role: "user", text: next.query }, turn] : [turn];
    historyRef.current = [...historyRef.current, ...turns].slice(-8);
    if (next.query?.trim()) {
      setLastAssistantQuery(next.query.trim().slice(0, 300));
    }
    setResolution(next);
  };

  const openTopic = (topic: SupportTopic, locale: AssistantLocale, step?: number) => {
    pause.deliver(locale, resolutionFromReply(buildGuideReply(topic.id, locale, step), nextResolutionId()), commitAnswer);
  };

  const ask = (query: string) => {
    const id = nextResolutionId();
    const result = resolveConciergeReply(query, "/support", historyRef.current, initialLocale);
    pause.deliver(detectReplyLocale(query, replyLocale), result, (reply) => commitAnswer(resolutionFromReply(reply, id, query)));
  };

  const focusQuestion = () => {
    const input = searchInputRef.current;
    if (!input) return;
    const rect = input.getBoundingClientRect();
    if (rect.top < NAV_CLEARANCE_PX || rect.bottom > window.innerHeight) {
      window.scrollTo({
        top: window.scrollY + rect.top - window.innerHeight / 3,
        behavior: scrollBehavior(),
      });
    }
    input.focus({ preventScroll: true });
  };

  const clearResolution = () => {
    pause.cancel();
    historyRef.current = [];
    setResolution(null);
    focusQuestion();
  };

  const scrollToContact = () => {
    document
      .getElementById(CONTACT_ANCHOR_ID)
      ?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  };

  const openTicketPanel = () => {
    setTicketOpen(true);
    requestAnimationFrame(() => scrollToContact());
  };

  const escalate = (request: EscalationRequest) => {
    const nextSeq = seqCounter + 1;
    setSeqCounter(nextSeq);
    setTicketOpen(true);
    setPrefill({
      category: request.category,
      subject: request.subject,
      message: request.message,
      assistantQuery:
        request.assistantQuery ?? lastAssistantQuery ?? handoffQueryRef.current ?? undefined,
      topicId: request.topicId,
      locale: request.locale,
      seq: nextSeq,
    });
    requestAnimationFrame(() => scrollToContact());
  };

  const visibleGroups =
    topicTab === ALL_TAB ? TOPIC_GROUPS : TOPIC_GROUPS.filter((group) => group.id === topicTab);
  const topicPanelIds = hairlineTabIds(TOPICS_TAB_ID_BASE, topicTab);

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

      <div className="relative mx-auto w-full max-w-6xl px-4 pb-28 pt-8 sm:px-6 sm:pt-14 lg:px-8">
        <section aria-labelledby="support-hero-heading" className="mx-auto max-w-5xl">
          <div className="relative isolate grid gap-8 rounded-[1.75rem] border border-white/10 bg-[#100F18] px-5 py-7 shadow-[0_24px_70px_-46px_#000] sm:p-9 lg:grid-cols-[1.32fr_1fr] lg:items-center lg:gap-12 lg:p-12">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] bg-[radial-gradient(ellipse_at_0%_0%,#39304b80,transparent_64%),radial-gradient(ellipse_at_100%_100%,#583c292b,transparent_60%)]" />
            <div className="min-w-0">
              <div className="flex items-center gap-3 text-[14px] font-medium text-[#D4CDD8]">
                <span aria-hidden="true" className="grid size-10 place-items-center rounded-full border border-[#DED2F6]/20 bg-[#14111D] shadow-[inset_0_1px_4px_#e8d8ff1b]">
                  <ParsoryRibbonLogo size={24} />
                </span>
                Ask Parsory
              </div>
              <h1 id="support-hero-heading" className="mt-6 text-balance font-display text-[clamp(2rem,4vw,3.55rem)] font-semibold leading-[1.08] tracking-[-0.045em] text-[#FAF8FC]">
                Your guide to Parsory.
              </h1>
              <p className="mt-4 max-w-md text-pretty text-[15px] leading-relaxed text-[#BAB4C3] sm:text-[16px]">
                Find out what agents can read on your site, what Parsory can host for you, and what your web team can install.
              </p>
              <div className="mt-7">
                <SupportCommandBar
                  inputRef={searchInputRef}
                  replyLocale={replyLocale}
                  onAsk={ask}
                  onSelectTopic={openTopic}
                />
                {pause.pendingLocale && <ReplyPending locale={pause.pendingLocale} />}
              </div>
            </div>
            <div role="group" aria-label="Start with a question" className="grid gap-2">
              {STARTING_POINTS.map(({ id, title, detail, icon: Icon, color }) => {
                const topic = getSupportTopicById(id);
                if (!topic) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => openTopic(topic, replyLocale)}
                    className="group flex min-h-17 items-center gap-3.5 rounded-2xl border border-white/[0.09] bg-white/[0.025] px-4 py-3 text-left outline-none transition-colors hover:border-white/20 hover:bg-white/[0.055] focus-visible:ring-2 focus-visible:ring-[#BEACF8] motion-reduce:transition-none"
                  >
                    <Icon aria-hidden="true" className={cn("size-[19px] shrink-0", color)} strokeWidth={1.6} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold text-[#F8F5FA]">{title}</span>
                      <span className="mt-0.5 block text-[12px] leading-snug text-[#ABA5B3]">{detail}</span>
                    </span>
                    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-[#9A92A1] group-hover:text-white" />
                  </button>
                );
              })}
            </div>
          </div>

          <nav
            aria-label="Direct links"
            className="mx-auto mt-3 flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-1"
          >
            <GatedLink href="/dashboard" reason={DASHBOARD_GATE_REASON} className={EXIT_LINK}>
              Invoices &amp; Billing
              <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
            </GatedLink>
            <GatedLink href="/kuendigen" reason={CANCELLATION_GATE_REASON} className={EXIT_LINK}>
              Cancel Subscription (§ 312k)
              <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
            </GatedLink>
            <Link href="/api-docs" className={EXIT_LINK}>
              API &amp; MCP Docs
              <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
            </Link>
            <Link href="/status" className={EXIT_LINK}>
              System Status
              <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
            </Link>
          </nav>
        </section>

        {/* The answer: one sheet, only while there is something to show */}
        <p className="sr-only" aria-live="polite">
          {resolution
            ? resolution.topic
              ? `Answer: ${resolution.topic.title}`
              : "Answer ready"
            : ""}
        </p>
        {resolution && !pause.pendingLocale && (
          <div ref={sheetRef} className="mx-auto mt-14 max-w-3xl">
            <ResolutionSheet
              key={resolution.id}
              resolution={resolution}
              headingRef={sheetHeadingRef}
              onClear={clearResolution}
              onFollowUp={focusQuestion}
              onOpenTopic={openTopic}
              onEscalate={escalate}
            />
          </div>
        )}

        {/* Chapter 2 — every verified playbook, frameless */}
        <section aria-labelledby="support-topics-heading" className="mx-auto mt-20 max-w-5xl sm:mt-24">
          <h2
            id="support-topics-heading"
            className="text-xl font-semibold tracking-[-0.015em] text-[#F5F6FA]"
          >
            Topics
          </h2>

          {/* Phones: the tab strip scrolls sideways inside the gutter instead of wrapping. */}
          <div className="-mx-4 mt-5 overflow-x-auto px-4 pb-px [scrollbar-width:none] sm:mx-0 sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
            <HairlineTabs
              tabs={TOPIC_TABS}
              value={topicTab}
              onChange={setTopicTab}
              idBase={TOPICS_TAB_ID_BASE}
              ariaLabel="Filter topics"
              className="max-sm:w-max"
            />
          </div>

          {/* Hairlines between groups only: the contact chapter's own rule closes the index. */}
          <div
            role="tabpanel"
            id={topicPanelIds.panel}
            aria-labelledby={topicPanelIds.tab}
            className="divide-y divide-white/[0.07]"
          >
            {visibleGroups.map((group) => (
              <div key={group.id} className="grid gap-x-12 gap-y-3 py-7 md:grid-cols-12">
                <div className="md:col-span-4">
                  <h3 className="text-[14px] font-medium text-[#F5F6FA]">{group.title}</h3>
                  <p className="mt-1 text-pretty text-[12.5px] leading-relaxed text-[#7D8597]">
                    {group.scope}
                  </p>
                </div>
                <ul className="divide-y divide-white/[0.05] md:col-span-8 md:-my-3">
                  {(GROUP_TOPICS.get(group.id) ?? []).map((topic) => (
                    <li key={topic.id}>
                      <button
                        type="button"
                        onClick={() => openTopic(topic, replyLocale)}
                        className="group -mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-4 rounded-lg px-2 py-3 text-left text-[14px] leading-snug text-[#C9CEDB] outline-none transition-colors duration-150 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80"
                      >
                        <span className="min-w-0">{topic.shortQuestion}</span>
                        <ChevronRight
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-[#4F5566] transition-[color,translate] duration-150 group-hover:translate-x-0.5 group-hover:text-[#C4BDFF] motion-reduce:transition-none"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Chapter 3 — secondary escalation (collapsed by default so assistant stays layer 1) */}
        <section
          id={CONTACT_ANCHOR_ID}
          aria-labelledby="support-contact-heading"
          className="mx-auto mt-20 max-w-5xl scroll-mt-20 border-t border-white/[0.07] pt-14 sm:mt-24"
        >
          {ticketOpen ? (
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
              <div className="min-w-0 lg:col-span-4">
                <h2
                  id="support-contact-heading"
                  className="text-xl font-semibold tracking-[-0.015em] text-[#F5F6FA]"
                >
                  Open a tracked ticket
                </h2>
                <p className="mt-3 text-[14px] leading-relaxed text-[#9BA3B3]">
                  Tell us which page, purchase or setup step you need help with. You’ll receive a
                  ticket number for your follow-up.
                </p>

                <button
                  type="button"
                  aria-expanded={true}
                  aria-controls="support-ticket-panel"
                  onClick={() => setTicketOpen(false)}
                  className="mt-6 inline-flex min-h-10 items-center gap-1.5 rounded-md text-[13px] text-[#8A93A5] outline-none transition-colors hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                >
                  <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />
                  Hide ticket form
                </button>

                <nav
                  aria-label="Legal"
                  className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.06] pt-5 text-[12.5px]"
                >
                  <Link href="/impressum" className={LEGAL_LINK}>
                    Impressum (§ 5 DDG)
                  </Link>
                  <Link href="/datenschutz" className={LEGAL_LINK}>
                    Datenschutz
                  </Link>
                  <Link href="/widerruf" className={LEGAL_LINK}>
                    Widerruf
                  </Link>
                  <GatedLink
                    href="/kuendigen"
                    reason={CANCELLATION_GATE_REASON}
                    className={LEGAL_LINK}
                  >
                    Kündigen (§ 312k)
                  </GatedLink>
                </nav>
              </div>

              <div id="support-ticket-panel" className="min-w-0 lg:col-span-8">
                <SupportTicketForm
                  initialEmail={initialEmail}
                  scanOptions={scanOptions}
                  sourcePath={initialSourcePath ?? "/support"}
                  resolveAssistantQuery={() => lastAssistantQuery ?? handoffQueryRef.current}
                  prefill={prefill}
                />
              </div>
            </div>
          ) : (
            <div>
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="max-w-xl">
                  <h2
                    id="support-contact-heading"
                    className="text-[16px] font-semibold tracking-[-0.015em] text-[#F5F6FA]"
                  >
                    Still unresolved after checking the assistant?
                  </h2>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#8A93A5]">
                    For a question about a payment, an account or a setup that needs a closer look,
                    send the details to the Parsory team.
                  </p>
                </div>
                <button
                  type="button"
                  aria-expanded={false}
                  aria-controls="support-ticket-panel"
                  onClick={openTicketPanel}
                  className={cn(SECONDARY_BUTTON, "h-11 shrink-0 gap-2 px-5 text-[13.5px]")}
                >
                  Open a tracked ticket
                  <ChevronDown aria-hidden="true" className="h-4 w-4 text-[#9BA3B3]" />
                </button>
              </div>

              <nav
                aria-label="Legal"
                className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/[0.06] pt-6 text-[12.5px]"
              >
                <Link href="/impressum" className={LEGAL_LINK}>
                  Impressum (§ 5 DDG)
                </Link>
                <Link href="/datenschutz" className={LEGAL_LINK}>
                  Datenschutz
                </Link>
                <Link href="/widerruf" className={LEGAL_LINK}>
                  Widerruf
                </Link>
                <GatedLink
                  href="/kuendigen"
                  reason={CANCELLATION_GATE_REASON}
                  className={LEGAL_LINK}
                >
                  Kündigen (§ 312k)
                </GatedLink>
              </nav>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
