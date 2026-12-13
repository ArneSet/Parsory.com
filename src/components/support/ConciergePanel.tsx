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
import {
  ArrowUpRight,
  Blocks,
  BookOpen,
  BriefcaseBusiness,
  Braces,
  ChartNoAxesColumnIncreasing,
  CircleDollarSign,
  ClipboardCheck,
  Compass,
  FileText,
  Layers3,
  Radar,
  Route,
  ShieldCheck,
  Waypoints,
  ChevronRight,
  LifeBuoy,
  MessageSquarePlus,
  RotateCcw,
  ArrowUp,
  X,
} from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import {
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/components/ui/buttons";
import { CodeBlock } from "@/components/ui/CodeBlock";
import type { CodeLanguage } from "@/components/ui/syntax";
import type { LauncherContext } from "./launcher-context";
import styles from "./concierge.module.css";
import {
  resolveConciergeReply,
  detectReplyLocale,
  buildGuideReply,
  type ConciergeReply,
} from "@/lib/support/concierge";
import {
  getSupportTopicById,
  type SupportActionLink,
  type SupportCodeSnippet,
  type SupportTopic,
} from "@/lib/support/knowledge";
import { SUPPORT_HANDOFF_QUERY_KEY } from "@/lib/support/triage-context";
import { sanitizeInternalPath } from "@/lib/support/validation";
import { cn } from "@/lib/utils/cn";
import { StepButton, StepProgress, stepButtonLabel } from "./GuideWalkthrough";
import { ReplyPending, useReplyPause } from "./ReplyPause";

type ReplyLocale = ConciergeReply["locale"];

interface LauncherMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  locale: ReplyLocale;
  topic?: SupportTopic | null;
  guideStep?: number;
  suggestedTopics?: readonly SupportTopic[];
  actions?: readonly SupportActionLink[];
  offerEscalation?: boolean;
  nextPrompt?: ConciergeReply["nextPrompt"];
}

const entryGuides = {
  "sales-what-is-parsory": { title: "Understand Parsory", detail: "See your website through an agent’s eyes", icon: Compass },
  "product-stack-compatibility": { title: "Connect my website", detail: "Find the right setup for my platform", icon: Waypoints },
  "sales-business-outcomes": { title: "Measure the benefit", detail: "Find out what a before-and-after scan proves", icon: ChartNoAxesColumnIncreasing },
  "sales-managed-hosting": { title: "Let Parsory host it", detail: "See what we handle for your business", icon: BriefcaseBusiness },
  "billing-plans-compare": { title: "Compare plans", detail: "Free scan, one-time kit or hosted service", icon: Layers3 },
  "sales-sme-trades-non-technical": { title: "Get started without a developer", detail: "Choose what to handle yourself or hand over", icon: BriefcaseBusiness },
  "agency-custom-b2b": { title: "Manage several businesses", detail: "Explore options for multiple domains", icon: Blocks },
  "scanner-ssr-gap-score": { title: "Understand my score", detail: "Explore the gap between HTML and the browser", icon: Radar },
  "integration-kit-deploy": { title: "Put my kit to work", detail: "Take the files from download to deployment", icon: Layers3 },
  "scanner-rescan-cache": { title: "Check my changes", detail: "Run a fresh scan after publishing a fix", icon: ClipboardCheck },
  "integration-hosted-mcp": { title: "Connect to Hosted MCP", detail: "Find the endpoint for my domain", icon: Waypoints },
  "integration-ci-api": { title: "Add a scan to CI", detail: "Use a Pro API key in my workflow", icon: Braces },
  "billing-invoices-vat": { title: "Find an invoice", detail: "Get a PDF for my records", icon: FileText },
  "billing-credits-missing": { title: "Check a missing unlock", detail: "Trace a payment or a plan change", icon: CircleDollarSign },
  "cancel-subscription": { title: "Cancel my subscription", detail: "Find the form and confirm the end date", icon: Route },
  "withdrawal-refund": { title: "Understand withdrawal", detail: "Find the policy and the contact path", icon: BookOpen },
  "product-roadmap": { title: "Read the roadmap", detail: "Explore the planned product milestones", icon: Route },
  "product-security-privacy": { title: "Understand the safeguards", detail: "See how Parsory handles a public URL", icon: ShieldCheck },
} as const;

/** Micro-labels follow the locale of the reply they belong to (product chrome stays English). */
const UI_COPY = {
  en: {
    human: "Still unresolved? Open a ticket",
    allTopics: "Help Center",
    comparePlans: "Compare plans",
    placeholder: "Ask in EN/DE or paste a domain",
    guide: "Open full guide",
    example: "Technical example",
  },
  de: {
    human: "Noch offen? Ticket eröffnen",
    allTopics: "Hilfe-Center",
    comparePlans: "Pläne vergleichen",
    placeholder: "Frage stellen oder Domain eingeben",
    guide: "Anleitung öffnen",
    example: "Technisches Beispiel",
  },
} as const satisfies Record<ReplyLocale, Record<string, string>>;

const DIALOG_ID = "parsory-ask-dialog";
const INPUT_ID = "parsory-launcher-input";

/** Breathing room above the newest question when the log scrolls to it. */
const TURN_SCROLL_OFFSET = 12;

/** Thin obsidian scrollbar: quiet thumb, no OS track (standard + WebKit fallback). */
const LOG_SCROLLBAR =
  "[scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.14)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:border-0 [&::-webkit-scrollbar-thumb]:bg-white/15 hover:[&::-webkit-scrollbar-thumb]:bg-white/25";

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

/**
 * "Prepare free scan" on the homepage: fill the hero field in place and glide up to it,
 * instead of a server round trip that could leave the visitor looking at an unchanged
 * screen. Falls back to a normal navigation if the hero is not mounted.
 */
function prefillHomeScanner(href: string, fallback: () => void): void {
  const domain = new URLSearchParams(href.split("?")[1] ?? "").get("domain");
  if (!domain) return fallback();
  void import("@/components/scanner/hero-scan-target")
    .then(({ prefillHeroScan }) => {
      if (!prefillHeroScan(`https://${domain}`)) return fallback();
      window.history.replaceState(null, "", href);
    })
    .catch(fallback);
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

  if (pathname === "/" && action.href.startsWith("/?domain=")) {
    return (
      <button
        type="button"
        onClick={() => {
          onNavigate();
          prefillHomeScanner(action.href, () => window.location.assign(action.href));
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
    <Link href={action.href} prefetch={action.href.startsWith("/?domain=") ? false : null} onClick={onNavigate} className={skin}>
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

function appendSupportOrigin(href: string, pathname: string): string {
  if (!/^\/support(?:[?#]|$)/.test(href)) return href;
  const safeOrigin = sanitizeInternalPath(pathname);
  if (!safeOrigin || safeOrigin === "/support") return href;
  const url = new URL(href, "https://parsory.com");
  if (!url.searchParams.has("from")) {
    url.searchParams.set("from", safeOrigin);
  }
  return url.pathname + url.search + url.hash;
}

function stashSupportQuery(question: string | undefined): void {
  const cleaned = question?.trim();
  if (!cleaned) return;
  try {
    window.sessionStorage.setItem(SUPPORT_HANDOFF_QUERY_KEY, cleaned.slice(0, 300));
  } catch {
    // Ignore storage failures in private browsing or restricted contexts.
  }
}

interface ReplyCardProps {
  message: LauncherMessage;
  pathname: string;
  lastUserQuery?: string;
  onAskTopic: (topic: SupportTopic, locale: ReplyLocale, step?: number) => void;
  onNavigate: NavigateHandler;
}

function ReplyCard({
  message,
  pathname,
  lastUserQuery,
  onAskTopic,
  onNavigate,
}: ReplyCardProps) {
  const copy = UI_COPY[message.locale];
  const isDe = message.locale === "de";
  const topic = message.topic ?? null;
  const step = message.guideStep;
  const nextStep = step === undefined ? 0 : step + 1;
  const hasNext = topic && nextStep < topic.steps.length;
  const showResources = step === undefined || !hasNext;
  const actions = (message.actions ?? []).map((action) => {
    if (!/^\/support(?:[?#]|$)/.test(action.href)) return action;
    const url = new URL(action.href, "https://parsory.com");
    if (isDe) url.searchParams.set("lang", "de");
    const nextHref = appendSupportOrigin(url.pathname + url.search + url.hash, pathname);
    return { ...action, href: nextHref };
  });
  const suggestions = message.suggestedTopics ?? [];
  const actionsReachSupport = actions.some(
    (action) => action.href.startsWith("/support") && !inChatTopic(action.href),
  );
  const showHuman = Boolean(message.offerEscalation) && !actionsReachSupport;
  const rawEscalateHref = topic
    ? `/support?topic=${encodeURIComponent(topic.id)}${isDe ? "&lang=de" : ""}&escalate=1#ticket-escalation`
    : `/support?escalate=1${isDe ? "&lang=de" : ""}#ticket-escalation`;
  const escalateHref = appendSupportOrigin(rawEscalateHref, pathname);
  const handleSupportNavigate: NavigateHandler = (event) => {
    stashSupportQuery(lastUserQuery);
    onNavigate(event);
  };

  return (
    <article lang={message.locale} className={styles.answer}>
      {step !== undefined && topic && <StepProgress locale={message.locale} index={step} total={topic.steps.length} />}

      {topic && (
        <h3 className="font-display text-[16px] font-medium leading-snug tracking-[-0.035em] text-[#F5F6FA]">
          {topic.title}
        </h3>
      )}

      <p
        className="whitespace-pre-line text-[14px] leading-relaxed text-[#DAD3DF]"
      >
        {renderInline(message.text)}
      </p>

      {hasNext && <StepButton locale={message.locale} nextStep={nextStep} onClick={() => onAskTopic(topic, message.locale, nextStep)} />}

      {showResources && topic?.snippet && (
        <details className={styles.details}>
          <summary>{copy.example}</summary>
          <CodeBlock code={topic.snippet.code} label={topic.snippet.title} language={snippetLanguage(topic.snippet)} />
        </details>
      )}

      {step === undefined && topic?.note && <p className={styles.note}>{renderInline(topic.note)}</p>}

      {showResources && actions.length > 0 && (
        <div lang={isDe && !topic ? "de" : undefined} className="flex flex-wrap gap-1.5 pt-0.5">
          {actions.map((action) => (
            <ActionCta
              key={`${action.label}-${action.href}`}
              action={action}
              pathname={pathname}
              onAskTopic={(next) => onAskTopic(next, message.locale)}
              onNavigate={action.href.startsWith("/support") ? handleSupportNavigate : onNavigate}
            />
          ))}
        </div>
      )}

      {showResources && suggestions.length > 0 && (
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

      {topic && (
        <Link className={styles.guideSource} href={appendSupportOrigin(`/support?topic=${encodeURIComponent(topic.id)}${isDe ? "&lang=de" : ""}#support-answer-initial`, pathname)} onClick={handleSupportNavigate}>
          <BookOpen size={13} aria-hidden="true" />
          {copy.guide}
          <ArrowUpRight size={12} aria-hidden="true" />
        </Link>
      )}

      {showHuman && (
        <div className="flex justify-end border-t border-white/[0.06] pt-1.5">
          <Link
            href={escalateHref}
            onClick={handleSupportNavigate}
            lang={isDe ? "de" : undefined}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-1 text-[11.5px] font-medium text-[#9BA3B3] outline-none transition-colors hover:text-[#C4BDFF] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-7"
          >
            <MessageSquarePlus aria-hidden="true" className="h-3.5 w-3.5" />
            {copy.human} &rarr;
          </Link>
        </div>
      )}
    </article>
  );
}

interface ConciergePanelProps {
  open: boolean;
  pathname: string;
  ctx: LauncherContext;
  onClose: (restoreFocus: boolean) => void;
}

export default function ConciergePanel({ open, pathname, ctx, onClose }: ConciergePanelProps) {
  const [moreGuidesPath, setMoreGuidesPath] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<LauncherMessage[]>([]);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastUserTurnRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);
  const msgSeqRef = useRef(0);
  const pause = useReplyPause();

  const lastUserId = lastMessageOf(messages, "user")?.id ?? null;
  const lastAssistant = lastMessageOf(messages, "assistant");
  const copy = UI_COPY[lastAssistant?.locale ?? "en"];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose(dialogRef.current?.contains(document.activeElement) ?? false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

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
  }, [open, lastUserId, messages.length]);

  if (!open) return null;

  const moreGuides = Boolean(ctx.moreStarters && moreGuidesPath === pathname);
  const starters = topicsByIds((moreGuides ? ctx.moreStarters : null) ?? ctx.starters);
  const showComparePlans = ctx.comparePlans && !lastAssistant?.actions?.some((action) => action.href.startsWith("/pricing"));

  // Navigating away closes the popover; modifier clicks (new tab) leave it open.
  const handleNavigate: NavigateHandler = (event) => {
    if (
      event &&
      (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
    ) {
      return;
    }
    onClose(false);
  };

  const handleReset = () => {
    pause.cancel();
    setMessages([]);
    setMoreGuidesPath(null);
    setQuery("");
    logRef.current?.scrollTo({ top: 0 });
    if (window.matchMedia("(pointer: fine)").matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  };

  const showTurn = (question: string, locale: ReplyLocale, result: ConciergeReply | Promise<ConciergeReply>) => {
    const seed = ++msgSeqRef.current;
    setMessages((prev) => [
      ...prev,
      { id: `u-${seed}`, role: "user", text: question, locale },
    ]);
    pause.deliver(locale, result, (reply) => {
      setMessages((prev) => [...prev, { ...reply, id: `a-${seed}`, role: "assistant" }]);
    });
  };

  const askTopic = (selected: SupportTopic, locale: ReplyLocale, step?: number) => {
    if (pause.pendingLocale) return;
    requestAnimationFrame(() => lastUserTurnRef.current?.focus({ preventScroll: true }));
    showTurn(step === undefined ? topicQuestion(selected, locale) : stepButtonLabel(locale, step), locale, buildGuideReply(selected.id, locale, step));
  };

  const handleAsk = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = query.trim();
    if (!question || pause.pendingLocale) return;
    const history = messages.slice(-6).map((message) => ({
      role: message.role,
      text: message.text.slice(0, 600),
      topicId: message.topic?.id,
      guideStep: message.guideStep,
      nextPrompt: message.nextPrompt,
      candidateTopicId: message.nextPrompt === "confirm-guide" ? message.suggestedTopics?.[0]?.id : undefined,
      locale: message.locale,
    }));
    showTurn(question, detectReplyLocale(question, lastAssistant?.locale), resolveConciergeReply(question, pathname, history));
    setQuery("");
  };

  return (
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
      className={styles.panel}
    >
      <header className={styles.header}>
        <div className={styles.identity}>
          <span aria-hidden="true" className={styles.headerMark}><ParsoryRibbonLogo size={18} /></span>
          <div><h2>Ask Parsory</h2><p>{ctx.area}</p></div>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button type="button" className={styles.iconButton} onClick={handleReset} aria-label="Reset conversation" title="Start again">
              <RotateCcw size={15} aria-hidden="true" />
            </button>
          )}
          <button type="button" className={styles.iconButton} onClick={() => onClose(true)} aria-label="Close Ask Parsory">
            <X size={17} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div ref={logRef} data-lenis-prevent data-lenis-prevent-wheel data-lenis-prevent-touch className={cn(styles.scroll, LOG_SCROLLBAR)}>
        {messages.length === 0 && (
          <>
            <div className={styles.welcome}>
              <div aria-hidden="true" className={styles.orbit}>
                <i /><i /><i />
                <span className={styles.orb}><ParsoryRibbonLogo size={40} /></span>
              </div>
              <h3>{ctx.heading}</h3>
              <p>{ctx.introduction}</p>
            </div>
            <div className={styles.guides}>
              <div className={styles.guidesHeader}>
                <h3>Quick guides</h3>
                {ctx.moreStarters && (
                  <button type="button" onClick={() => setMoreGuidesPath(moreGuides ? null : pathname)}>
                    <RotateCcw size={11} aria-hidden="true" /> {moreGuides ? "First guides" : "More guides"}
                  </button>
                )}
              </div>
              {starters.map((topic) => {
                const guide = entryGuides[topic.id as keyof typeof entryGuides];
                const Icon = guide?.icon ?? BookOpen;
                return (
                  <button type="button" key={topic.id} onClick={() => askTopic(topic, "en")} className={styles.guide}>
                    <span className={styles.guideIcon}><Icon size={16} strokeWidth={1.6} aria-hidden="true" /></span>
                    <span><strong>{guide?.title ?? topic.shortQuestion}</strong>{guide && <small>{guide.detail}</small>}</span>
                    <ChevronRight className={styles.guideArrow} size={15} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </>
        )}
        <div role="log" aria-live="polite" aria-label="Ask Parsory conversation" className={styles.turns}>
          {messages.map((message, index) => {
            if (message.role === "user") {
              return (
                <div
                  key={message.id}
                  ref={message.id === lastUserId ? lastUserTurnRef : undefined}
                  tabIndex={-1}
                  lang={message.locale}
                  className={styles.question}
                >
                  <span className="sr-only">{message.locale === "de" ? "Deine Frage" : "Your question"}. </span>
                  {message.text}
                </div>
              );
            }
            const prevUser = messages
              .slice(0, index)
              .findLast((item) => item.role === "user");
            return (
              <ReplyCard
                key={message.id}
                message={message}
                pathname={pathname}
                lastUserQuery={prevUser?.text}
                onAskTopic={askTopic}
                onNavigate={handleNavigate}
              />
            );
          })}
          {pause.pendingLocale && <ReplyPending locale={pause.pendingLocale} />}
        </div>
      </div>

      <footer className={styles.footer}>
        <form className={styles.composer} onSubmit={handleAsk}>
          <label htmlFor={INPUT_ID} className="sr-only">Ask a question in English or German, or enter your domain</label>
          <input ref={inputRef} id={INPUT_ID} type="text" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.placeholder} maxLength={500} autoComplete="off" enterKeyHint="send" />
          <button type="submit" disabled={!query.trim() || Boolean(pause.pendingLocale)} aria-label="Send message">
            <ArrowUp size={18} aria-hidden="true" />
          </button>
        </form>
        <nav className={styles.footerLinks} aria-label="Concierge resources">
          <Link
            href={appendSupportOrigin(lastAssistant?.locale === "de" ? "/support?lang=de" : "/support", pathname)}
            onClick={(event) => {
              const latestUser = messages.findLast((item) => item.role === "user");
              stashSupportQuery(latestUser?.text);
              handleNavigate(event);
            }}
          >
            <LifeBuoy aria-hidden="true" size={12} />{copy.allTopics}
          </Link>
          {showComparePlans && (
            <Link href="/pricing" onClick={handleNavigate}>{copy.comparePlans}<ArrowUpRight aria-hidden="true" size={12} /></Link>
          )}
        </nav>
      </footer>
    </div>
  );
}
