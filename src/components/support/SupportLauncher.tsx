"use client";

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  ChevronRight,
  LifeBuoy,
  MessageSquarePlus,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import {
  INPUT_FIELD,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/components/ui/buttons";
import { CodeBlock } from "@/components/ui/CodeBlock";
import type { CodeLanguage } from "@/components/ui/syntax";
import { useAccessGate } from "@/hooks/useAccessGate";
import {
  buildLocalConciergeReply,
  type ConciergeReply,
} from "@/lib/support/concierge";
import {
  getSupportTopicById,
  type SupportActionLink,
  type SupportCodeSnippet,
  type SupportTopic,
} from "@/lib/support/knowledge";
import { cn } from "@/lib/utils/cn";

type ReplyLocale = ConciergeReply["locale"];

/** `advisor` on marketing, report and docs routes; `support` on account and cancellation routes. */
type LauncherMode = "advisor" | "support";

interface RouteContext {
  mode: LauncherMode;
  /** Single-line status under the title (kept short so it never wraps once Reset mounts). */
  subtitle: string;
  bubblePrompt: string;
  bubbleSublabel: string;
  introCopy: string;
  delayMs: number;
  starterIds: readonly string[];
  allowAutoBubble: boolean;
}

interface LauncherMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  locale: ReplyLocale;
  source?: ConciergeReply["source"];
  topic?: SupportTopic | null;
  suggestedTopics?: readonly SupportTopic[];
  actions?: readonly SupportActionLink[];
  offerEscalation?: boolean;
}

function getRouteSupportContext(pathname: string): RouteContext {
  if (pathname.startsWith("/pricing")) {
    return {
      mode: "advisor",
      subtitle: "Instant · Plans & Setup",
      bubblePrompt: "Not sure which plan fits your business?",
      bubbleSublabel: "8.99 € once or 18.95 €/mo · no rebuild",
      introCopy:
        "We take the AI tech complexity off your plate: Headless Kit Pass (8.99 € once) gives you ready-to-deploy kits for 3 sites to install or email to your webmaster; Pro Continuous (18.95 € / month) hosts and monitors your live AI surface automatically for up to 5 domains. Ask which fits your business.",
      delayMs: 3000,
      starterIds: [
        "billing-plans-compare",
        "sales-sme-trades-non-technical",
        "sales-second-door-no-rebuild",
        "agency-custom-b2b",
      ],
      allowAutoBubble: true,
    };
  }

  if (
    pathname.startsWith("/scan/") ||
    pathname.startsWith("/domain/") ||
    pathname.startsWith("/report/")
  ) {
    return {
      mode: "advisor",
      subtitle: "Instant · Score & Integration",
      bubblePrompt: "Need help fixing this score easily?",
      bubbleSublabel: "Step-by-step · Webmaster-ready · No rebuild",
      introCopy:
        "Don't worry about the technical terms — your existing website stays untouched. Ask what this score means for your business visibility, how to hand the 10-file kit to your webmaster in 2 minutes, or how Pro keeps your live AI layer updated automatically.",
      delayMs: 3200,
      starterIds: [
        "sales-sme-trades-non-technical",
        "integration-kit-deploy",
        "integration-hosted-mcp",
        "scanner-ssr-gap-score",
      ],
      allowAutoBubble: true,
    };
  }

  if (pathname.startsWith("/api-docs")) {
    return {
      mode: "advisor",
      subtitle: "Instant · API & MCP",
      bubblePrompt: "Wiring Hosted MCP or CI/CD?",
      bubbleSublabel: "JSON-RPC, API keys & configs",
      introCopy:
        "Ask for the exact endpoint, header or config: Hosted Domain MCP, Pro Remote MCP for Cursor or Claude, CI/CD API keys, or stack compatibility.",
      delayMs: 3500,
      starterIds: [
        "integration-hosted-mcp",
        "integration-ci-api",
        "product-10-files-explained",
        "product-stack-compatibility",
      ],
      allowAutoBubble: true,
    };
  }

  if (pathname.startsWith("/dashboard")) {
    return {
      mode: "support",
      subtitle: "Instant · Billing & Support",
      bubblePrompt: "Need an invoice, key or MCP?",
      bubbleSublabel: "Instant workspace answers",
      introCopy:
        "Invoices, missing unlocks, API keys, and Hosted MCP endpoints — answered directly right here.",
      delayMs: 3800,
      starterIds: [
        "billing-invoices-vat",
        "integration-hosted-mcp",
        "billing-credits-missing",
        "cancel-subscription",
      ],
      allowAutoBubble: true,
    };
  }

  if (
    pathname.startsWith("/kuendigen") ||
    pathname.startsWith("/cancel-subscription") ||
    pathname.startsWith("/widerruf") ||
    pathname.startsWith("/withdrawal")
  ) {
    return {
      mode: "support",
      subtitle: "Instant · Billing & Support",
      bubblePrompt: "Questions about cancelling?",
      bubbleSublabel: "§ 312k BGB · withdrawal · invoices",
      introCopy:
        "Cancel Pro Continuous any time, without logging in (§ 312k BGB). Ask about effective dates, statutory withdrawal (§ 356 BGB), invoices or GDPR requests.",
      delayMs: 4000,
      starterIds: [
        "cancel-subscription",
        "withdrawal-refund",
        "billing-invoices-vat",
        "privacy-gdpr-request",
      ],
      allowAutoBubble: true,
    };
  }

  if (pathname.startsWith("/roadmap")) {
    return {
      mode: "advisor",
      subtitle: "Instant · Product & Roadmap",
      bubblePrompt: "Ask Parsory",
      bubbleSublabel: "Product, MCP & roadmap answers",
      introCopy:
        "v1.0 is live today and the roadmap runs 2026–2028. Ask what works now, what ships next, or paste a domain to try it free.",
      delayMs: 8000,
      starterIds: [
        "sales-what-is-parsory",
        "product-roadmap",
        "sales-second-door-no-rebuild",
        "billing-plans-compare",
      ],
      allowAutoBubble: false,
    };
  }

  return {
    mode: "advisor",
    subtitle: "Instant · Product & Setup",
    bubblePrompt: "Will AI agents find your business?",
    bubbleSublabel: "Stay visible in 2027 · No rebuild · 0 € check",
    introCopy:
      "You're in good hands — you don't need to rebuild your website or learn AI protocols. As more customers ask ChatGPT and AI agents for trades, specialists, and local businesses, Parsory keeps your site readable automatically. Ask how it works, how easy setup is, or paste your domain for a free 0 € check.",
    delayMs: 4200,
    starterIds: [
      "sales-sme-trades-non-technical",
      "sales-what-is-parsory",
      "sales-second-door-no-rebuild",
      "integration-kit-deploy",
    ],
    allowAutoBubble: true,
  };
}

/** Micro-labels follow the locale of the reply they belong to (product chrome stays English). */
const UI_COPY = {
  en: {
    thinking: "Thinking…",
    human: "Still unresolved? Open a ticket",
    allTopics: "Help Center",
    comparePlans: "Compare plans",
    placeholder: "Ask anything (EN/DE) or paste a domain…",
  },
  de: {
    thinking: "Einen Moment…",
    human: "Noch offen? Ticket eröffnen",
    allTopics: "Hilfe-Center",
    comparePlans: "Pläne vergleichen",
    placeholder: "Frag auf Deutsch oder Englisch – oder füg eine Domain ein…",
  },
} as const satisfies Record<ReplyLocale, Record<string, string>>;

const DIALOG_ID = "parsory-ask-dialog";
const INPUT_ID = "parsory-launcher-input";

/** Breathing room above the newest question when the log scrolls to it. */
const TURN_SCROLL_OFFSET = 12;

/** Thin obsidian scrollbar: quiet thumb, no OS track (standard + WebKit fallback). */
const LOG_SCROLLBAR =
  "[scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.14)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:border-0 [&::-webkit-scrollbar-thumb]:bg-white/15 hover:[&::-webkit-scrollbar-thumb]:bg-white/25";

/** INPUT_FIELD at 16px below `sm`, so iOS Safari never zooms the page when the field takes focus. */
const LAUNCHER_INPUT = INPUT_FIELD.replace(" text-sm ", " text-base sm:text-[13px] ");

/** Routes behind the Private Preview gate: links to them open the in-place access modal while locked. */
const GATED_ROUTE_PREFIXES = ["/dashboard", "/kuendigen", "/cancel-subscription"] as const;

/** Playbook actions that point at another playbook are answered in the thread, not by navigating away. */
const IN_CHAT_TOPIC_PREFIX = "/support?topic=";

function topicQuestion(topic: SupportTopic, locale: ReplyLocale): string {
  return locale === "de" ? (topic.shortQuestionDe ?? topic.shortQuestion) : topic.shortQuestion;
}

function topicsByIds(ids: readonly string[]): SupportTopic[] {
  return ids
    .map((id) => getSupportTopicById(id))
    .filter((topic): topic is SupportTopic => topic !== null);
}

function inChatTopic(href: string): SupportTopic | null {
  if (!href.startsWith(IN_CHAT_TOPIC_PREFIX)) return null;
  const id = href.slice(IN_CHAT_TOPIC_PREFIX.length).split(/[&#]/)[0];
  return getSupportTopicById(id);
}

function isGatedHref(href: string): boolean {
  const path = href.split(/[?#]/)[0] ?? href;
  return GATED_ROUTE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

function snippetLanguage(snippet: SupportCodeSnippet): CodeLanguage {
  if (snippet.language === "json") return "json";
  if (snippet.language === "bash") return "shell";
  // Plain-text snippets that carry Markdown links (README badges) read best highlighted as Markdown.
  return /\]\((?:https?:|\/)/.test(snippet.code) ? "markdown" : "plain";
}

/** Concierge copy marks emphasis as `**bold**`; render it as <strong>, never as raw HTML. */
function renderInline(text: string): ReactNode {
  const parts = text.split(/\*\*([^*]+)\*\*/g);
  if (parts.length === 1) return text;
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <strong key={index} className="font-semibold text-[#F5F6FA]">
        {part}
      </strong>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

/** "Perceive (Dual-Fetch Audit): Compares …" → a short lead in Mist, the rest in Graphite. */
function splitStepLead(step: string): { lead: string | null; body: string } {
  const match = /^([^:]{3,64}):\s+([\s\S]+)$/.exec(step);
  return match?.[1] && match[2] ? { lead: match[1], body: match[2] } : { lead: null, body: step };
}

function lastMessageOf(
  messages: readonly LauncherMessage[],
  role: LauncherMessage["role"],
): LauncherMessage | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role === role) return message;
  }
  return null;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * On the homepage the scan CTA should land the caret in the hero URL field rather than
 * re-navigate to the same route. The helper is loaded on demand so its smooth-scroll
 * dependencies never ship with the launcher on other pages.
 */
function focusHomeScanner(): void {
  void import("@/components/scanner/hero-scan-target")
    .then(({ focusHeroScanInput }) => focusHeroScanInput())
    .catch(() => undefined);
}

type NavigateHandler = (event?: ReactMouseEvent) => void;

interface ActionCtaProps {
  action: SupportActionLink;
  pathname: string;
  onAskTopic: (topic: SupportTopic) => void;
  onNavigate: NavigateHandler;
}

/**
 * Chevron = answered right here in the thread; arrow = takes you to a page. Gated routes
 * (dashboard, cancellation form) go through `GatedLink` so a locked preview opens the
 * access modal in place.
 */
function ActionCta({ action, pathname, onAskTopic, onNavigate }: ActionCtaProps) {
  const sizing = "min-h-10 px-3 text-[12px] sm:min-h-9";
  const inChat = inChatTopic(action.href);

  if (inChat) {
    return (
      <button
        type="button"
        onClick={() => onAskTopic(inChat)}
        className={cn(SECONDARY_BUTTON, sizing, "gap-1.5")}
      >
        {action.label}
        <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 text-[#9BA3B3]" />
      </button>
    );
  }

  const skin = cn(
    action.emphasis === "primary" ? PRIMARY_BUTTON : SECONDARY_BUTTON,
    sizing,
    "gap-1.5",
  );
  const content = (
    <>
      {action.label}
      <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
    </>
  );

  if (action.href === "/" && pathname === "/") {
    return (
      <button
        type="button"
        onClick={() => {
          onNavigate();
          focusHomeScanner();
        }}
        className={skin}
      >
        {content}
      </button>
    );
  }

  if (isGatedHref(action.href)) {
    return (
      <span className="contents" onClick={onNavigate}>
        <GatedLink href={action.href} className={skin}>
          {content}
        </GatedLink>
      </span>
    );
  }

  return (
    <Link href={action.href} onClick={onNavigate} className={skin}>
      {content}
    </Link>
  );
}

interface TopicChipProps {
  topic: SupportTopic;
  locale: ReplyLocale;
  onAsk: (topic: SupportTopic, locale: ReplyLocale) => void;
}

/** In-thread follow-up question: answers instantly, never navigates. */
function TopicChip({ topic, locale, onAsk }: TopicChipProps) {
  return (
    <button
      type="button"
      lang={locale === "de" ? "de" : undefined}
      onClick={() => onAsk(topic, locale)}
      className="group inline-flex min-h-9 max-w-full items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.025] py-1.5 pl-2.5 pr-1.5 text-left text-[11.5px] leading-snug text-[#C9CEDB] outline-none transition-colors duration-150 hover:border-[#6A5CFF]/45 hover:bg-[#6A5CFF]/10 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-8"
    >
      <span className="min-w-0">{topicQuestion(topic, locale)}</span>
      <ChevronRight
        aria-hidden="true"
        className="h-3.5 w-3.5 shrink-0 text-[#7D8597] transition-[color,translate] duration-150 group-hover:translate-x-px group-hover:text-[#C4BDFF] motion-reduce:transition-none"
      />
    </button>
  );
}

interface ReplyCardProps {
  message: LauncherMessage;
  pathname: string;
  onAskTopic: (topic: SupportTopic, locale: ReplyLocale) => void;
  onNavigate: NavigateHandler;
}

function ReplyCard({ message, pathname, onAskTopic, onNavigate }: ReplyCardProps) {
  const copy = UI_COPY[message.locale];
  const isDe = message.locale === "de";
  const topic = message.topic ?? null;
  // A local reply that differs from the playbook summary is a lead-in ("This looks closest to …").
  const leadIn =
    topic && message.source !== "llm" && message.text !== topic.summary ? message.text : null;
  const body = topic && message.source !== "llm" ? topic.summary : message.text;
  const actions = message.actions ?? [];
  const suggestions = message.suggestedTopics ?? [];
  const actionsReachSupport = actions.some(
    (action) => action.href.startsWith("/support") && !inChatTopic(action.href),
  );
  const showHuman = (topic !== null || Boolean(message.offerEscalation)) && !actionsReachSupport;
  const escalateHref = topic
    ? `/support?topic=${encodeURIComponent(topic.id)}&escalate=1#ticket-escalation`
    : "/support?escalate=1#ticket-escalation";

  return (
    <div className="min-w-0 space-y-2.5 rounded-2xl rounded-tl-sm border border-white/[0.08] bg-[#11121E] p-3.5 [overflow-wrap:anywhere]">
      {leadIn && (
        <p lang={isDe ? "de" : undefined} className="text-[12px] leading-relaxed text-[#9BA3B3]">
          {renderInline(leadIn)}
        </p>
      )}

      {topic && (
        <h3 className="text-[13px] font-semibold leading-snug tracking-[-0.005em] text-[#F5F6FA]">
          {topic.title}
        </h3>
      )}

      <p
        lang={isDe && (!topic || message.source === "llm") ? "de" : undefined}
        className="whitespace-pre-line text-[12.5px] leading-relaxed text-[#C9CEDB]"
      >
        {renderInline(body)}
      </p>

      {topic && topic.steps.length > 0 && (
        <ol className="space-y-1.5 border-t border-white/[0.06] pt-2.5">
          {topic.steps.map((step, index) => {
            const { lead, body: stepBody } = splitStepLead(step);
            return (
              <li
                key={step}
                className="flex items-start gap-2 text-[12px] leading-relaxed text-[#B5BCCB]"
              >
                <span className="mt-[3px] inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] font-mono text-[9.5px] font-semibold text-[#C4BDFF]">
                  {index + 1}
                </span>
                <span className="min-w-0">
                  {lead && <span className="font-medium text-[#ECEFF9]">{lead}: </span>}
                  {stepBody}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {topic?.snippet && (
        <CodeBlock
          code={topic.snippet.code}
          label={topic.snippet.title}
          language={snippetLanguage(topic.snippet)}
        />
      )}

      {actions.length > 0 && (
        <div lang={isDe && !topic ? "de" : undefined} className="flex flex-wrap gap-1.5 pt-0.5">
          {actions.map((action) => (
            <ActionCta
              key={`${action.label}-${action.href}`}
              action={action}
              pathname={pathname}
              onAskTopic={(next) => onAskTopic(next, message.locale)}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-2.5">
          {suggestions.map((suggestion) => (
            <TopicChip
              key={suggestion.id}
              topic={suggestion}
              locale={message.locale}
              onAsk={onAskTopic}
            />
          ))}
        </div>
      )}

      {showHuman && (
        <div className="flex justify-end border-t border-white/[0.06] pt-1.5">
          <Link
            href={escalateHref}
            onClick={onNavigate}
            lang={isDe ? "de" : undefined}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-1 text-[11.5px] font-medium text-[#9BA3B3] outline-none transition-colors hover:text-[#C4BDFF] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-7"
          >
            <MessageSquarePlus aria-hidden="true" className="h-3.5 w-3.5" />
            {copy.human} &rarr;
          </Link>
        </div>
      )}
    </div>
  );
}

/**
 * Context-aware Obsidian floating Product Concierge & Support Chat with Ribbon-P mark.
 *
 * Strategy:
 * - Multi-turn natural EN/DE conversation (handles greetings, smalltalk, URLs, typos,
 *   the full playbook product/pricing/MCP/support knowledge, plus optional grounded LLM
 *   via `POST /api/assistant/chat` with automatic zero-latency local fallback).
 * - Conversion-first on marketing/report/docs pages while seamlessly resolving any
 *   billing, cancellation, or technical support request.
 *
 * Scroll contract:
 * - Wheel and touch over the popover never reach the page: `data-lenis-prevent*` keeps the
 *   homepage's Lenis instance out, `overscroll-contain` stops native chaining, and a
 *   non-passive wheel guard cancels any delta the log itself cannot consume.
 * - New turns scroll only the log (never `window`), landing on the newest question so the
 *   answer's headline and summary open in view.
 *
 * Privacy & Performance Invariants:
 * - Zero cookies, zero localStorage/sessionStorage (§ 25 TDDDG untouched)
 * - Zero third-party scripts, zero scroll listeners, zero mobile backdrop-blur
 */
export function SupportLauncher() {
  const pathname = usePathname() ?? "/";
  const { isLocked } = useAccessGate();
  const [open, setOpen] = useState(false);
  const [dismissedBubble, setDismissedBubble] = useState(false);
  const [bubbleReady, setBubbleReady] = useState(false);
  const [query, setQuery] = useState("");
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<LauncherMessage[]>([]);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const lastUserTurnRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);
  const msgSeqRef = useRef(0);

  const hiddenRoute =
    pathname === "/support" ||
    pathname.startsWith("/support/") ||
    pathname === "/access" ||
    pathname.startsWith("/access/");
  // The stacked roadmap keeps a full-width milestone rail on the bottom edge below `lg`.
  const roadmapRoute = pathname.startsWith("/roadmap");

  const ctx = getRouteSupportContext(pathname);
  const lastUserId = lastMessageOf(messages, "user")?.id ?? null;
  const lastAssistant = lastMessageOf(messages, "assistant");
  const copy = UI_COPY[lastAssistant?.locale ?? "en"];

  useEffect(() => {
    if (hiddenRoute || !ctx.allowAutoBubble || dismissedBubble || open) {
      return;
    }
    const timer = setTimeout(() => {
      setBubbleReady(true);
    }, ctx.delayMs);
    return () => clearTimeout(timer);
  }, [hiddenRoute, ctx.allowAutoBubble, ctx.delayMs, dismissedBubble, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const focusInside = dialogRef.current?.contains(document.activeElement) ?? false;
      setOpen(false);
      if (focusInside) {
        requestAnimationFrame(() => launcherRef.current?.focus({ preventScroll: true }));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Opening moves focus inside: the input on fine pointers (type immediately), the dialog
  // itself on touch so the on-screen keyboard does not cover the thread on arrival.
  useEffect(() => {
    if (!open) return;
    if (window.matchMedia("(pointer: fine)").matches) {
      inputRef.current?.focus({ preventScroll: true });
    } else {
      dialogRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  // Wheel guard: the log scrolls natively while it can; every other delta over the popover
  // (header, footer, or the log at either end) is cancelled so `window` never moves.
  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return; // pinch-zoom
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return; // code blocks scroll sideways
      const log = logRef.current;
      const target = event.target;
      if (log && target instanceof Node && log.contains(target)) {
        const canScroll =
          event.deltaY < 0
            ? log.scrollTop > 0
            : log.scrollTop + log.clientHeight < log.scrollHeight - 1;
        if (canScroll) return;
      }
      if (event.cancelable) event.preventDefault();
    };
    dialog.addEventListener("wheel", onWheel, { passive: false });
    return () => dialog.removeEventListener("wheel", onWheel);
  }, [open]);

  // Each new question lands at the top of the log, so the answer's headline and summary open
  // in view. Only the log scrolls; the page underneath stays exactly where it was.
  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!open) return;
    const log = logRef.current;
    if (!log) return;
    const turn = lastUserTurnRef.current;
    if (!turn) {
      if (justOpened) log.scrollTop = 0;
      return;
    }
    const top =
      turn.getBoundingClientRect().top -
      log.getBoundingClientRect().top +
      log.scrollTop -
      TURN_SCROLL_OFFSET;
    log.scrollTo({
      top: Math.max(0, top),
      behavior: justOpened || prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [open, lastUserId, messages.length, thinking]);

  if (hiddenRoute) {
    return null;
  }

  const starters = topicsByIds(ctx.starterIds);
  const showBubble =
    !open && !dismissedBubble && ctx.allowAutoBubble && bubbleReady;
  const lastActions = lastAssistant?.actions ?? [];
  const showComparePlans =
    ctx.mode === "advisor" &&
    !pathname.startsWith("/pricing") &&
    !lastActions.some((action) => action.href.startsWith("/pricing"));

  const handleOpen = () => {
    setDismissedBubble(true);
    setOpen(true);
  };

  const closeAndRestoreFocus = () => {
    setOpen(false);
    requestAnimationFrame(() => launcherRef.current?.focus({ preventScroll: true }));
  };

  // Navigating away closes the popover; modifier clicks (new tab) leave it open.
  const handleNavigate: NavigateHandler = (event) => {
    if (
      event &&
      (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
    ) {
      return;
    }
    setOpen(false);
  };

  const handleReset = () => {
    setMessages([]);
    setQuery("");
    logRef.current?.scrollTo({ top: 0 });
    if (window.matchMedia("(pointer: fine)").matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  };

  const askTopic = (topic: SupportTopic, locale: ReplyLocale) => {
    if (thinking) return;
    msgSeqRef.current += 1;
    const seed = `t-${msgSeqRef.current}`;

    setMessages((prev) => [
      ...prev,
      { id: `u-${seed}`, role: "user", text: topicQuestion(topic, locale), locale },
      {
        id: `a-${seed}`,
        role: "assistant",
        text: topic.summary,
        locale,
        source: "local",
        topic,
        suggestedTopics: topicsByIds(topic.relatedIds).slice(0, 2),
        actions: [...topic.actions],
        offerEscalation: false,
      },
    ]);
  };

  const appendReply = (seed: string, reply: ConciergeReply) => {
    setMessages((prev) =>
      // A Reset while the request was in flight removed the question: drop the orphan answer.
      prev.some((m) => m.id === `u-${seed}`)
        ? [
            ...prev,
            {
              id: `a-${seed}`,
              role: "assistant",
              text: reply.text,
              locale: reply.locale,
              source: reply.source,
              topic: reply.topic,
              suggestedTopics: reply.suggestedTopics,
              actions: reply.actions,
              offerEscalation: reply.offerEscalation,
            },
          ]
        : prev,
    );
  };

  const handleAsk = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || thinking) return;

    msgSeqRef.current += 1;
    const seed = `q-${msgSeqRef.current}`;
    // The chat API caps history turns at 600 characters; longer replies would reject the call.
    const historySnapshot = messages
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text.slice(0, 600) }));
    const local = buildLocalConciergeReply(trimmed, pathname);

    setMessages((prev) => [
      ...prev,
      { id: `u-${seed}`, role: "user", text: trimmed, locale: local.locale },
    ]);
    setQuery("");

    // When Private Preview Gate is locked for outsiders, answer instantaneously locally
    // without triggering an unnecessary 401 network fetch.
    if (isLocked) {
      appendReply(seed, local);
      return;
    }

    setThinking(true);
    try {
      const res = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          pathname,
          history: historySnapshot,
        }),
      });

      if (res.ok) {
        appendReply(seed, (await res.json()) as ConciergeReply);
        return;
      }
    } catch {
      // Seamless local fallback below
    } finally {
      setThinking(false);
    }

    appendReply(seed, local);
  };

  return (
    <div
      className={cn(
        "pointer-events-none fixed bottom-4 right-4 z-40 flex-col items-end gap-2.5 sm:bottom-5 sm:right-5",
        roadmapRoute ? "hidden lg:flex" : "flex",
      )}
    >
      {/* Multi-Turn Product & Support Concierge Popover */}
      {open && (
        <div
          ref={dialogRef}
          id={DIALOG_ID}
          role="dialog"
          aria-modal="false"
          aria-label="Ask Parsory"
          tabIndex={-1}
          data-lenis-prevent
          data-lenis-prevent-wheel
          data-lenis-prevent-touch
          className={cn(
            // Phones: symmetric 12px gutters, clear of the 56px navbar, above the home indicator.
            "pointer-events-auto fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] flex max-h-[calc(100dvh-4.25rem-max(1rem,env(safe-area-inset-bottom)))] w-auto flex-col overflow-hidden overscroll-contain rounded-2xl border border-white/[0.12] bg-[#0D0E17] shadow-[0_24px_70px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.05)] outline-none",
            "sm:static sm:max-h-[min(640px,calc(100dvh-9.5rem))] sm:w-[396px]",
            "origin-bottom transition-[opacity,translate,scale] duration-200 ease-out starting:translate-y-2 starting:scale-[0.985] starting:opacity-0 motion-reduce:transition-none sm:origin-bottom-right",
          )}
        >
          {/* Observatory hairline: indigo into signal mint */}
          <div
            aria-hidden="true"
            className="h-px w-full shrink-0 bg-[linear-gradient(90deg,transparent,#6A5CFF_38%,#34D399_78%,transparent)]"
          />

          {/* Popover Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.07] bg-[#10111C] py-2 pl-3.5 pr-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-[#090910]">
                <ParsoryRibbonLogo size={18} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold leading-tight text-[#F5F6FA]">
                  Ask Parsory
                </p>
                <p className="mt-1 flex items-center gap-1.5 whitespace-nowrap font-mono text-[10.5px] leading-none text-[#34D399]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]"
                  />
                  {ctx.subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Reset conversation"
                  title="Reset conversation"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#9BA3B3] outline-none transition-colors hover:bg-white/[0.06] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                >
                  <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={closeAndRestoreFocus}
                aria-label="Close Ask Parsory"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#9BA3B3] outline-none transition-colors hover:bg-white/[0.06] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Multi-Turn Conversation Thread */}
          <div
            ref={logRef}
            role="log"
            aria-live="polite"
            aria-busy={thinking}
            aria-label="Ask Parsory conversation"
            data-lenis-prevent
            data-lenis-prevent-wheel
            data-lenis-prevent-touch
            className={cn(
              // `relative`: contains the copy buttons' absolutely positioned live regions, so
              // they never extend the dialog's own (overflow-hidden) scrollable area.
              "relative min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden overscroll-contain px-3.5 py-3.5 sm:px-4",
              LOG_SCROLLBAR,
            )}
          >
            {/* Opening line + context starters */}
            <div className="space-y-2.5 rounded-2xl rounded-tl-sm border border-white/[0.08] bg-[#11121E] p-3.5">
              <p className="text-[12.5px] leading-relaxed text-[#E6E9F5]">{ctx.introCopy}</p>
              {messages.length === 0 && (
                <div className="space-y-1.5 pt-0.5">
                  {starters.map((topic) => (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => askTopic(topic, "en")}
                      className="group flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-left text-[12px] font-medium leading-snug text-[#E6E9F5] outline-none transition-colors duration-150 hover:border-[#6A5CFF]/45 hover:bg-[#6A5CFF]/10 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                    >
                      <span className="min-w-0">{topic.shortQuestion}</span>
                      <ChevronRight
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 text-[#7D8597] transition-[color,translate] duration-150 group-hover:translate-x-px group-hover:text-[#C4BDFF] motion-reduce:transition-none"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Conversation Turns */}
            {messages.map((msg) =>
              msg.role === "user" ? (
                <div
                  key={msg.id}
                  ref={msg.id === lastUserId ? lastUserTurnRef : undefined}
                  className="flex min-w-0 justify-end"
                >
                  <p className="max-w-[85%] rounded-2xl rounded-br-sm border border-[#6A5CFF]/35 bg-[#6A5CFF]/15 px-3.5 py-2 text-[12.5px] leading-relaxed text-[#F5F6FA] [overflow-wrap:anywhere]">
                    {msg.text}
                  </p>
                </div>
              ) : (
                <ReplyCard
                  key={msg.id}
                  message={msg}
                  pathname={pathname}
                  onAskTopic={askTopic}
                  onNavigate={handleNavigate}
                />
              ),
            )}

            {thinking && (
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-white/[0.08] bg-[#11121E] px-3.5 py-2.5 text-[12px] text-[#9BA3B3]">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#C4BDFF] motion-reduce:animate-none"
                />
                {copy.thinking}
              </div>
            )}
          </div>

          {/* Footer: one calm route out + the composer */}
          <div className="shrink-0 border-t border-white/[0.07] bg-[#0A0A12] px-3 pb-3 pt-1.5 sm:px-3.5">
            <div className="mb-1.5 flex min-h-8 items-center justify-between gap-3 text-[11.5px]">
              {showComparePlans ? (
                <Link
                  href="/pricing"
                  onClick={handleNavigate}
                  className="inline-flex min-h-8 items-center gap-1 rounded-md font-medium text-[#C4BDFF] outline-none transition-colors hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                >
                  {copy.comparePlans}
                  <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
                </Link>
              ) : (
                <span aria-hidden="true" />
              )}
              <Link
                href="/support"
                onClick={handleNavigate}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-md text-[#8A93A5] outline-none transition-colors hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
              >
                <LifeBuoy aria-hidden="true" className="h-3 w-3" />
                {copy.allTopics}
              </Link>
            </div>
            <form onSubmit={(e) => void handleAsk(e)}>
              <label htmlFor={INPUT_ID} className="sr-only">
                Ask Parsory anything in English or German
              </label>
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  id={INPUT_ID}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={copy.placeholder}
                  maxLength={300}
                  autoComplete="off"
                  enterKeyHint="send"
                  className={cn(LAUNCHER_INPUT, "h-10 px-3")}
                />
                <button
                  type="submit"
                  disabled={query.trim().length === 0 || thinking}
                  aria-label="Send message"
                  className={cn(PRIMARY_BUTTON, "h-10 w-10 shrink-0 px-0")}
                >
                  <Send aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bottom-Right Speech Bubble Prompt + Ribbon-P Obsidian Launcher */}
      <div
        className={cn(
          "pointer-events-auto items-center gap-2.5",
          // Phones: the popover's own close button replaces the launcher while it is open.
          open ? "hidden sm:flex" : "flex",
        )}
      >
        {showBubble && (
          <div className="hidden items-center gap-1 rounded-2xl rounded-br-sm border border-white/[0.12] bg-[#11121D] py-1.5 pl-1.5 pr-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.04)] transition-[opacity,translate] duration-300 ease-out starting:translate-y-1.5 starting:opacity-0 motion-reduce:transition-none sm:flex">
            <button
              type="button"
              onClick={handleOpen}
              className="rounded-xl px-2 py-1 text-left outline-none transition-colors hover:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
            >
              <span className="block text-xs font-medium leading-tight text-[#F5F6FA]">
                {ctx.bubblePrompt}
              </span>
              <span className="mt-1 block font-mono text-[10px] leading-none text-[#9BA3B3]">
                {ctx.bubbleSublabel}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDismissedBubble(true)}
              aria-label="Dismiss prompt"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#7D8597] outline-none transition-colors hover:bg-white/[0.06] hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <button
          ref={launcherRef}
          type="button"
          onClick={() => (open ? setOpen(false) : handleOpen())}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls={open ? DIALOG_ID : undefined}
          aria-label={open ? "Close Ask Parsory" : "Open Ask Parsory"}
          className={cn(
            "group relative flex h-12 w-12 items-center justify-center rounded-2xl border bg-[#11121D] shadow-[0_12px_34px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.05)] outline-none transition-[border-color,background-color,translate] duration-200 hover:-translate-y-0.5 hover:border-[#6A5CFF]/55 hover:bg-[#151626] active:translate-y-0 focus-visible:ring-2 focus-visible:ring-[#6A5CFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06060A] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
            open ? "border-[#6A5CFF]/60" : "border-white/[0.14]",
          )}
        >
          {open ? (
            <X aria-hidden="true" className="h-5 w-5 text-[#F5F6FA]" />
          ) : (
            <>
              <ParsoryRibbonLogo size={24} />
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#06060A] bg-[#34D399]"
              />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
