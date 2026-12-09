"use client";

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  MessageSquarePlus,
  RotateCcw,
  Send,
} from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import {
  GHOST_BUTTON,
  INPUT_FIELD,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/components/ui/buttons";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import type { CodeLanguage } from "@/components/ui/syntax";
import type { SupportTicketCategory } from "@/db/schema";
import { detectReplyLocale } from "@/lib/support/concierge";
import {
  SUPPORT_QUICK_STARTERS,
  getSupportTopicById,
  matchSupportQuery,
  normalizeSupportText,
  type SupportActionLink,
  type SupportCodeSnippet,
  type SupportTopic,
} from "@/lib/support/knowledge";
import { cn } from "@/lib/utils/cn";

export type AssistantLocale = "en" | "de";

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  /** Language of the reply; drives German chip labels and micro-copy. Defaults to English. */
  locale?: AssistantLocale;
  topic?: SupportTopic | null;
  alternatives?: readonly SupportTopic[];
  actions?: readonly SupportActionLink[];
  offerEscalation?: boolean;
  confidence?: "high" | "medium" | "low";
  suggestedCategory?: SupportTicketCategory;
  resolved?: boolean;
}

export interface EscalationRequest {
  category: SupportTicketCategory;
  subject: string;
  topicId?: string;
  locale?: AssistantLocale;
}

interface SupportAssistantProps {
  messages: readonly AssistantMessage[];
  onAskQuery: (query: string) => void;
  onSelectTopic: (topic: SupportTopic, locale?: AssistantLocale) => void;
  onMarkResolved: (messageId: string) => void;
  onEscalate: (request: EscalationRequest) => void;
  onReset: () => void;
}

const UI_COPY = {
  en: {
    solvedQuestion: "Did this solve it?",
    yesSolved: "Yes, solved",
    stillNeedHelp: "Still need help → Open ticket",
    resolved: "Glad that solved it. Ask the next question anytime.",
    related: "Related",
    suggested: "Suggested",
    openTicket: "Open a support ticket",
  },
  de: {
    solvedQuestion: "Hat das geholfen?",
    yesSolved: "Ja, gelöst",
    stillNeedHelp: "Noch Hilfe nötig → Ticket öffnen",
    resolved: "Freut mich! Stell jederzeit die nächste Frage.",
    related: "Verwandt",
    suggested: "Vorschläge",
    openTicket: "Support-Ticket öffnen",
  },
} as const satisfies Record<AssistantLocale, Record<string, string>>;

/** The six highest-volume intents, labelled for a two-second scan (the reply carries the full question). */
const QUICK_CHIP_LABELS: Readonly<Record<string, string>> = {
  "billing-invoices-vat": "Invoices & § 19 UStG",
  "cancel-subscription": "Cancel Pro (§ 312k)",
  "auth-otp-missing": "OTP code missing",
  "scanner-failed-tls-waf": "Scan error (TLS/403)",
  "integration-kit-deploy": "Deploy 10-file Kit",
  "integration-hosted-mcp": "Connect Hosted MCP",
};

const QUICK_TOPICS = topicsByIds(
  SUPPORT_QUICK_STARTERS.filter((id) => id in QUICK_CHIP_LABELS),
);

/** Thin obsidian scrollbar: quiet thumb, no OS track (standard + WebKit fallback). */
const LOG_SCROLLBAR =
  "[scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.14)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:border-0 [&::-webkit-scrollbar-thumb]:bg-white/15 hover:[&::-webkit-scrollbar-thumb]:bg-white/25";

/** INPUT_FIELD at 16px below `sm`, so iOS Safari never zooms the page when the field takes focus. */
const ASSISTANT_INPUT = INPUT_FIELD.replace(" text-sm ", " text-base sm:text-sm ");

/** Breathing room above the newest question when the log scrolls to it. */
const TURN_SCROLL_OFFSET = 12;
/** Sticky navbar height (`--nav-height`). */
const NAV_CLEARANCE_PX = 56;
/** Below this much visible log, a new answer would open off-screen (phones, open keyboards). */
const MIN_VISIBLE_ANSWER_PX = 240;

/** Routes behind the Private Preview gate: links open the in-place access modal while locked. */
const GATED_ROUTE_PREFIXES = ["/dashboard", "/kuendigen", "/cancel-subscription"] as const;

/** Playbook actions that point at another playbook are answered in the thread. */
const IN_CHAT_TOPIC_PREFIX = "/support?topic=";

function topicsByIds(ids: readonly string[]): SupportTopic[] {
  return ids
    .map((id) => getSupportTopicById(id))
    .filter((topic): topic is SupportTopic => topic !== null);
}

function topicQuestion(topic: SupportTopic, locale: AssistantLocale): string {
  return locale === "de" ? (topic.shortQuestionDe ?? topic.shortQuestion) : topic.shortQuestion;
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

/** "HTTP 403 / WAF / Bot Challenge: Cloudflare …" → a short lead in Mist, the rest in Graphite. */
function splitStepLead(step: string): { lead: string | null; body: string } {
  const match = /^([^:]{3,64}):\s+([\s\S]+)$/.exec(step);
  return match?.[1] && match[2] ? { lead: match[1], body: match[2] } : { lead: null, body: step };
}

function lastUserMessageId(messages: readonly AssistantMessage[]): string | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role === "user") return message.id;
  }
  return null;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface ActionLinkProps {
  action: SupportActionLink;
  onAskTopic: (topic: SupportTopic) => void;
}

/** Chevron = answered right here; arrow = navigates. Gated routes keep the access-gate modal flow. */
function ActionLink({ action, onAskTopic }: ActionLinkProps) {
  const skin = cn(
    action.emphasis === "primary" ? PRIMARY_BUTTON : SECONDARY_BUTTON,
    "min-h-10 px-3.5 text-xs",
  );
  const inChat = inChatTopic(action.href);

  if (inChat) {
    return (
      <button type="button" onClick={() => onAskTopic(inChat)} className={skin}>
        {action.label}
        <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
    );
  }

  const content = (
    <>
      {action.label}
      <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
    </>
  );

  return isGatedHref(action.href) ? (
    <GatedLink href={action.href} className={skin}>
      {content}
    </GatedLink>
  ) : (
    <Link href={action.href} className={skin}>
      {content}
    </Link>
  );
}

interface AssistantReplyProps {
  message: AssistantMessage;
  onSelectTopic: (topic: SupportTopic, locale?: AssistantLocale) => void;
  onMarkResolved: (messageId: string) => void;
  onEscalate: (request: EscalationRequest) => void;
}

function AssistantReply({ message, onSelectTopic, onMarkResolved, onEscalate }: AssistantReplyProps) {
  const locale = message.locale ?? "en";
  const deLang = locale === "de" ? "de" : undefined;
  const copy = UI_COPY[locale];
  const topic = message.topic ?? null;
  // A reply that differs from the playbook summary is a lead-in ("This looks closest to …").
  const leadIn = topic && message.text !== topic.summary ? message.text : null;
  const related = (topic ? topicsByIds(topic.relatedIds) : [...(message.alternatives ?? [])]).slice(0, 3);
  const showRelated = related.length > 0 && message.id !== "welcome";
  const askTopic = (next: SupportTopic) => onSelectTopic(next, locale);

  return (
    <div className="flex min-w-0 items-start gap-3">
      <span
        aria-hidden="true"
        className="mt-0.5 hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.09] bg-[#10101A] sm:flex"
      >
        <ParsoryRibbonLogo size={16} />
      </span>

      <div className="min-w-0 flex-1 space-y-3 rounded-2xl rounded-tl-sm border border-white/[0.08] bg-[#0B0B12] p-3.5 [overflow-wrap:anywhere] sm:p-5">
        {topic ? (
          <>
            {leadIn && (
              <p lang={deLang} className="text-[12.5px] leading-relaxed text-[#9BA3B3]">
                {renderInline(leadIn)}
              </p>
            )}

            <div>
              <h3 className="text-[15px] font-semibold leading-snug tracking-[-0.01em] text-[#F5F6FA]">
                {topic.title}
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#C9CEDB]">
                {topic.summary}
              </p>
            </div>

            {topic.steps.length > 0 && (
              <ol className="space-y-2 border-t border-white/[0.06] pt-3">
                {topic.steps.map((step, index) => {
                  const { lead, body } = splitStepLead(step);
                  return (
                    <li
                      key={step}
                      className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#B5BCCB]"
                    >
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] font-mono text-[11px] font-semibold text-[#C4BDFF]">
                        {index + 1}
                      </span>
                      <span className="min-w-0">
                        {lead && <span className="font-medium text-[#ECEFF9]">{lead}: </span>}
                        {body}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}

            {topic.note && (
              <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-xs leading-relaxed text-[#9BA3B3]">
                {topic.note}
              </p>
            )}

            {topic.snippet && (
              <CodeBlock
                code={topic.snippet.code}
                label={topic.snippet.title}
                language={snippetLanguage(topic.snippet)}
              />
            )}

            {topic.actions.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {topic.actions.map((action) => (
                  <ActionLink
                    key={`${action.label}-${action.href}`}
                    action={action}
                    onAskTopic={askTopic}
                  />
                ))}
              </div>
            )}

            {/* Deflection check */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-white/[0.06] pt-3">
              {message.resolved ? (
                <p
                  role="status"
                  lang={deLang}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#34D399]"
                >
                  <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
                  {copy.resolved}
                </p>
              ) : (
                <>
                  <span lang={deLang} className="text-xs text-[#8A93A5]">
                    {copy.solvedQuestion}
                  </span>
                  <div lang={deLang} className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onMarkResolved(message.id)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#34D399]/35 bg-[#34D399]/10 px-3.5 text-xs font-medium text-[#34D399] outline-none transition-colors hover:bg-[#34D399]/15 focus-visible:ring-2 focus-visible:ring-[#34D399]/60"
                    >
                      <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                      {copy.yesSolved}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onEscalate({
                          category: topic.category,
                          subject: topic.defaultTicketSubject,
                          topicId: topic.id,
                          locale,
                        })
                      }
                      className={cn(SECONDARY_BUTTON, "min-h-10 px-3.5 text-xs")}
                    >
                      <MessageSquarePlus aria-hidden="true" className="h-3.5 w-3.5" />
                      {copy.stillNeedHelp}
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <p lang={deLang} className="text-[13.5px] leading-relaxed text-[#C9CEDB]">
              {renderInline(message.text)}
            </p>
            {message.actions && message.actions.length > 0 && (
              <div lang={deLang} className="flex flex-wrap gap-2 pt-1">
                {message.actions.map((action) => (
                  <ActionLink
                    key={`${action.label}-${action.href}`}
                    action={action}
                    onAskTopic={askTopic}
                  />
                ))}
              </div>
            )}
            {message.offerEscalation && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  lang={deLang}
                  onClick={() =>
                    onEscalate({
                      category: message.suggestedCategory ?? "other",
                      subject: "Support request from Parsory Assistant",
                      locale,
                    })
                  }
                  className={cn(SECONDARY_BUTTON, "min-h-10 px-3.5 text-xs")}
                >
                  <MessageSquarePlus aria-hidden="true" className="h-3.5 w-3.5" />
                  {copy.openTicket}
                </button>
              </div>
            )}
          </>
        )}

        {showRelated && (
          <div className="border-t border-white/[0.06] pt-3">
            <p lang={deLang} className="mb-1.5 text-[11.5px] font-medium text-[#8A93A5]">
              {topic ? copy.related : copy.suggested}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {related.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  lang={deLang}
                  onClick={() => askTopic(rel)}
                  className="group inline-flex min-h-10 max-w-full items-center gap-1 rounded-lg border border-white/[0.07] bg-white/[0.02] py-1.5 pl-2.5 pr-1.5 text-left text-[12px] leading-snug text-[#B5BCCB] outline-none transition-colors hover:border-white/[0.16] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-8"
                >
                  <span className="min-w-0">{topicQuestion(rel, locale)}</span>
                  <ChevronRight
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 text-[#5F6678] transition-colors group-hover:text-[#C4BDFF]"
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Precision obsidian diagnostic console for /support: deterministic playbook answers,
 * live type-ahead matches, and a dignified path into the tracked ticket form.
 *
 * Scrolling: each new question scrolls only the log, landing on the question so the
 * answer's headline and summary open in view. The page moves only when the log's top
 * would otherwise be hidden (phones, open keyboards, or a pick from the directory below).
 */
export function SupportAssistant({
  messages,
  onAskQuery,
  onSelectTopic,
  onMarkResolved,
  onEscalate,
  onReset,
}: SupportAssistantProps) {
  const [input, setInput] = useState("");
  const logRef = useRef<HTMLDivElement | null>(null);
  const lastUserTurnRef = useRef<HTMLDivElement | null>(null);
  const lastUserId = lastUserMessageId(messages);
  const scrolledForRef = useRef<string | null>(lastUserId);

  useEffect(() => {
    if (!lastUserId || lastUserId === scrolledForRef.current) return;
    scrolledForRef.current = lastUserId;
    const log = logRef.current;
    const turn = lastUserTurnRef.current;
    if (!log || !turn) return;

    const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
    const top =
      turn.getBoundingClientRect().top -
      log.getBoundingClientRect().top +
      log.scrollTop -
      TURN_SCROLL_OFFSET;
    log.scrollTo({ top: Math.max(0, top), behavior });

    // Reveal the log just under the navbar when its top is hidden. An explicit window scroll,
    // not `scrollIntoView`, which would also scroll the `overflow-hidden` panel itself.
    const logTop = log.getBoundingClientRect().top;
    if (logTop < NAV_CLEARANCE_PX || logTop > window.innerHeight - MIN_VISIBLE_ANSWER_PX) {
      window.scrollTo({
        top: window.scrollY + logTop - NAV_CLEARANCE_PX - TURN_SCROLL_OFFSET,
        behavior,
      });
    }
  }, [lastUserId]);

  const instantMatches = useMemo(() => {
    const trimmed = input.trim();
    if (normalizeSupportText(trimmed).length < 2) return [];
    const result = matchSupportQuery(trimmed);
    if (!result.bestMatch || result.confidence === "low") return [];
    return result.confidence === "medium"
      ? [result.bestMatch, ...result.alternatives.slice(0, 2)]
      : [result.bestMatch];
  }, [input]);
  const inputLocale: AssistantLocale = input.trim() ? detectReplyLocale(input) : "en";

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    onAskQuery(trimmed);
    setInput("");
  };

  const handlePickMatch = (topic: SupportTopic) => {
    onSelectTopic(topic, inputLocale);
    setInput("");
  };

  const handleReset = () => {
    onReset();
    setInput("");
    logRef.current?.scrollTo({ top: 0 });
  };

  return (
    <section
      aria-labelledby="support-assistant-heading"
      className={cn(PANEL_CLASS, "overflow-hidden")}
    >
      {/* Header */}
      <div className="border-b border-white/[0.07] px-4 py-3.5 sm:px-6">
        <PanelHeader
          titleId="support-assistant-heading"
          title="Ask Parsory"
          description="Verified playbooks, deterministic answers. English or German — paste an error code like 403 or EPROTO."
          icon={<ParsoryRibbonLogo size={16} />}
          actions={
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#34D399]/30 bg-[#34D399]/10 px-2.5 font-mono text-[11px] font-medium text-[#34D399]">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#34D399]"
                />
                Instant &middot; 0 ms
              </span>
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={handleReset}
                  className={cn(GHOST_BUTTON, "h-9 px-2.5 text-xs")}
                >
                  <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          }
        />
      </div>

      {/* Quick-start chips: six intents, one or two rows */}
      <div className="border-b border-white/[0.06] bg-[#0B0B12]/60 px-4 py-3 sm:px-6">
        <div
          role="group"
          aria-labelledby="support-quick-label"
          className="flex flex-wrap items-center gap-2"
        >
          <span id="support-quick-label" className="sr-only">
            Common questions
          </span>
          {QUICK_TOPICS.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => onSelectTopic(topic, "en")}
              className="group inline-flex min-h-10 items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.025] py-1.5 pl-3 pr-2 text-left text-[12.5px] font-medium text-[#C9CEDB] outline-none transition-colors duration-150 hover:border-[#6A5CFF]/45 hover:bg-[#6A5CFF]/10 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-9"
            >
              {QUICK_CHIP_LABELS[topic.id] ?? topic.shortQuestion}
              <ChevronRight
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 text-[#7D8597] transition-colors group-hover:text-[#C4BDFF]"
              />
            </button>
          ))}
        </div>
      </div>

      {/* Conversation thread */}
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="Support assistant conversation"
        data-lenis-prevent
        data-lenis-prevent-wheel
        data-lenis-prevent-touch
        className={cn(
          // `relative`: the log is the containing block for the copy buttons' absolutely
          // positioned live regions, so they never leak into the panel's scrollable overflow.
          "relative max-h-[540px] min-h-[110px] min-w-0 space-y-4 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-4 sm:px-6 sm:py-5",
          LOG_SCROLLBAR,
        )}
      >
        {messages.map((msg) =>
          msg.role === "user" ? (
            <div
              key={msg.id}
              ref={msg.id === lastUserId ? lastUserTurnRef : undefined}
              className="flex min-w-0 justify-end"
            >
              <p className="max-w-[88%] rounded-2xl rounded-br-sm border border-[#6A5CFF]/35 bg-[#6A5CFF]/15 px-3.5 py-2 text-[13.5px] leading-relaxed text-[#F5F6FA] [overflow-wrap:anywhere] sm:max-w-[80%] sm:px-4 sm:py-2.5">
                {msg.text}
              </p>
            </div>
          ) : (
            <AssistantReply
              key={msg.id}
              message={msg}
              onSelectTopic={onSelectTopic}
              onMarkResolved={onMarkResolved}
              onEscalate={onEscalate}
            />
          ),
        )}
      </div>

      {/* Input form + live type-ahead matches */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-white/[0.07] bg-[#08080F] px-3 py-3 sm:px-6 sm:py-3.5"
      >
        <label htmlFor="support-assistant-input" className="sr-only">
          Ask Parsory a question or paste an error code
        </label>
        <div className="flex items-center gap-2 sm:gap-2.5">
          <input
            id="support-assistant-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question or paste an error code (403, EPROTO, MCP, invoice, kündigen)…"
            maxLength={240}
            autoComplete="off"
            enterKeyHint="send"
            className={cn(ASSISTANT_INPUT, "h-11 px-3.5")}
          />
          <button
            type="submit"
            aria-label="Ask Parsory"
            disabled={input.trim().length === 0}
            className={cn(PRIMARY_BUTTON, "h-11 min-w-11 shrink-0 px-3 text-sm sm:px-4")}
          >
            <Send aria-hidden="true" className="h-4 w-4" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </div>

        {instantMatches.length > 0 && (
          <div
            role="group"
            aria-label="Instant matches"
            className="mt-2.5 flex flex-wrap items-center gap-1.5"
          >
            <span className="mr-0.5 inline-flex items-center gap-1.5 font-mono text-[10.5px] text-[#34D399]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
              Instant match
            </span>
            {instantMatches.map((topic) => (
              <button
                key={topic.id}
                type="button"
                lang={inputLocale === "de" ? "de" : undefined}
                onClick={() => handlePickMatch(topic)}
                className="group inline-flex min-h-10 max-w-full items-center gap-1 rounded-lg border border-[#34D399]/25 bg-[#34D399]/[0.06] py-1 pl-2.5 pr-1.5 text-left text-[12px] leading-snug text-[#D5F5E8] outline-none transition-colors hover:border-[#34D399]/45 hover:bg-[#34D399]/10 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#34D399]/60 sm:min-h-8"
              >
                <span className="min-w-0">{topicQuestion(topic, inputLocale)}</span>
                <ChevronRight
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-[#34D399]/70 transition-colors group-hover:text-[#34D399]"
                />
              </button>
            ))}
          </div>
        )}
      </form>
    </section>
  );
}
