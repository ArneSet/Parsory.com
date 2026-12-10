"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, ChevronRight, ChevronUp } from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
import { SECONDARY_BUTTON } from "@/components/ui/buttons";
import { HairlineTabs, hairlineTabIds } from "@/components/ui/HairlineTabs";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import type { SupportTicketCategory } from "@/db/schema";
import { cn } from "@/lib/utils/cn";
import {
  buildLocalConciergeReply,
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

interface SupportCenterClientProps {
  initialEmail?: string | null;
  initialTopicId?: string | null;
  initialEscalate?: boolean;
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
    scope: "Stay visible to AI agents without rebuilding your website. No developer required.",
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

function topicsByIds(ids: readonly string[]): SupportTopic[] {
  return ids
    .map((id) => getSupportTopicById(id))
    .filter((topic): topic is SupportTopic => topic !== null);
}

function uniqueTopics(topics: readonly SupportTopic[]): SupportTopic[] {
  const seen = new Set<string>();
  return topics.filter((topic) => {
    if (seen.has(topic.id)) return false;
    seen.add(topic.id);
    return true;
  });
}

function resolutionFromTopic(
  topic: SupportTopic,
  locale: AssistantLocale,
  id: string,
): Resolution {
  return {
    id,
    kind: "playbook",
    locale,
    topic,
    text: topic.summary,
    related: topicsByIds(topic.relatedIds).slice(0, 3),
    actions: topic.actions,
    offerEscalation: false,
    suggestedCategory: topic.category,
  };
}

function resolutionFromReply(reply: ConciergeReply, query: string, id: string): Resolution {
  const topic = reply.topic;
  return {
    id,
    kind: reply.kind,
    locale: reply.locale,
    query,
    topic,
    text: reply.text,
    related: uniqueTopics([
      ...reply.suggestedTopics,
      ...(topic ? topicsByIds(topic.relatedIds) : []),
    ])
      .filter((candidate) => candidate.id !== topic?.id)
      .slice(0, 3),
    // Already on /support: "Write to us" replaces any link back into this page.
    actions: reply.actions.filter(
      (action) => !action.href.startsWith("/support") || action.href.startsWith("/support?topic="),
    ),
    offerEscalation: reply.offerEscalation,
    suggestedCategory: reply.suggestedCategory,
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
  initialTopicId,
  initialEscalate = false,
}: SupportCenterClientProps) {
  const [resolution, setResolution] = useState<Resolution | null>(() => {
    const topic = getSupportTopicById(initialTopicId);
    return topic ? resolutionFromTopic(topic, "en", "initial") : null;
  });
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
  const [topicTab, setTopicTab] = useState<string>(ALL_TAB);
  const [ticketOpen, setTicketOpen] = useState<boolean>(initialEscalate);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const sheetHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const focusSheetRef = useRef(false);
  const resolutionCounterRef = useRef(0);
  const resolutionId = resolution?.id ?? null;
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
    if (focusSheetRef.current) {
      focusSheetRef.current = false;
      sheetHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [resolutionId]);

  const nextResolutionId = () => {
    resolutionCounterRef.current += 1;
    return `r${resolutionCounterRef.current}`;
  };

  const openTopic = (topic: SupportTopic, locale: AssistantLocale, focusSheet: boolean) => {
    focusSheetRef.current = focusSheet;
    setResolution(resolutionFromTopic(topic, locale, nextResolutionId()));
  };

  const ask = (query: string) => {
    focusSheetRef.current = false;
    setResolution(
      resolutionFromReply(buildLocalConciergeReply(query, "/support"), query, nextResolutionId()),
    );
  };

  const clearResolution = () => {
    setResolution(null);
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

      <div className="relative mx-auto w-full max-w-6xl px-4 pb-28 pt-14 sm:px-6 sm:pt-20 lg:px-8">
        {/* Chapter 1 — the question */}
        <section aria-labelledby="support-hero-heading" className="mx-auto max-w-3xl text-center">
          <p className={EYEBROW_CLASS}>Support</p>
          <h1
            id="support-hero-heading"
            className="mt-4 text-balance font-display text-[2.5rem] font-semibold leading-[1.04] tracking-[-0.04em] text-[#F5F6FA] sm:text-[3.25rem] lg:text-[3.75rem]"
          >
            How can we help?
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-[15px] leading-relaxed text-[#9BA3B3] sm:text-[16px]">
            Instant, verified answers for billing, § 312k cancellation, scanner diagnostics, and
            Hosted MCP.
          </p>

          <div className="mx-auto mt-9 max-w-3xl">
            <SupportCommandBar
              inputRef={searchInputRef}
              onAsk={ask}
              onSelectTopic={(topic, locale) => openTopic(topic, locale, false)}
            />
          </div>

          <nav
            aria-label="Direct links"
            className="mx-auto mt-10 flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-1 border-t border-white/[0.06] pt-5"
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
        {resolution && (
          <div ref={sheetRef} className="mx-auto mt-14 max-w-3xl">
            <ResolutionSheet
              key={resolution.id}
              resolution={resolution}
              headingRef={sheetHeadingRef}
              onClear={clearResolution}
              onOpenTopic={(topic, locale) => openTopic(topic, locale, true)}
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
                        onClick={() => openTopic(topic, "en", true)}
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
                  Couldn&rsquo;t resolve it through the assistant? Share the exact details here — we
                  reply directly from Berlin, typically within one business day.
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
                <SupportTicketForm initialEmail={initialEmail} prefill={prefill} />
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
                    Most billing, cancellation, and setup questions resolve in seconds above. For
                    account-specific edge cases, critical incidents, or custom agency plans, open a
                    tracked support ticket.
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
