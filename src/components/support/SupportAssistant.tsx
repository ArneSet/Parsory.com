"use client";

import {
  Fragment,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  CornerDownLeft,
  Search,
  X,
} from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
import { PRIMARY_BUTTON } from "@/components/ui/buttons";
import { CodeBlock } from "@/components/ui/CodeBlock";
import type { CodeLanguage } from "@/components/ui/syntax";
import type { SupportTicketCategory } from "@/db/schema";
import { detectReplyLocale } from "@/lib/support/concierge";
import {
  getSupportTopicById,
  matchSupportQuery,
  normalizeSupportText,
  type SupportActionLink,
  type SupportCodeSnippet,
  type SupportTopic,
} from "@/lib/support/knowledge";
import { cn } from "@/lib/utils/cn";

export type AssistantLocale = "en" | "de";

/** One answer on screen at a time: a playbook, or a conversational reply from the concierge. */
export interface Resolution {
  id: string;
  kind: "playbook" | "conversation" | "domain" | "clarify" | "human";
  locale: AssistantLocale;
  /** The visitor's own words, quoted above the answer (absent when a listed topic was picked). */
  query?: string;
  topic: SupportTopic | null;
  /** Concierge text: the playbook summary, a lead-in, or the conversational reply. */
  text: string;
  related: readonly SupportTopic[];
  actions: readonly SupportActionLink[];
  offerEscalation: boolean;
  suggestedCategory: SupportTicketCategory;
}

export interface EscalationRequest {
  category: SupportTicketCategory;
  subject: string;
  topicId?: string;
  /** The visitor's own question, used to start the message. */
  message?: string;
  locale?: AssistantLocale;
}

const CATEGORY_LABEL: Readonly<Record<SupportTicketCategory, string>> = {
  billing: "Billing & Invoices",
  cancellation: "Cancellation & Withdrawal",
  auth: "Sign-In & OTP",
  scanner: "Scanner & Scores",
  integration: "Headless Kit, MCP & API",
  agency: "Agency & B2B",
  privacy: "Privacy & GDPR",
  other: "Product",
};

/** Whisper-quiet starting points under the command bar; each answers in place. */
const PROMPTS: ReadonlyArray<{ id: string; label: string }> = [
  { id: "sales-sme-trades-non-technical", label: "For trades & small businesses" },
  { id: "integration-kit-deploy", label: "How setup works (10-file Kit)" },
  { id: "integration-hosted-mcp", label: "Connect Hosted MCP" },
  { id: "billing-invoices-vat", label: "Invoices & § 19 UStG" },
  { id: "cancel-subscription", label: "Cancel Pro (§ 312k)" },
];

const SEARCH_INPUT_ID = "support-search-input";
const LISTBOX_ID = "support-search-matches";

/** Phones get a placeholder that fits whole instead of breaking off mid-sentence. */
const PLACEHOLDER = "Ask in English or German, or paste an error code";
const PLACEHOLDER_COMPACT = "Ask in English or German";
const COMPACT_QUERY = "(max-width: 639px)";

function subscribeToCompact(onChange: () => void): () => void {
  const query = window.matchMedia(COMPACT_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isCompactViewport(): boolean {
  return window.matchMedia(COMPACT_QUERY).matches;
}

/** Routes behind the Private Preview gate: links open the in-place access modal while locked. */
const GATED_ROUTE_PREFIXES = ["/dashboard", "/kuendigen", "/cancel-subscription"] as const;
/** Playbook actions pointing at another playbook open it in this sheet. */
const IN_PAGE_TOPIC_PREFIX = "/support?topic=";

const SHEET_COPY = {
  en: {
    clear: "Clear",
    youAsked: "You asked",
    answer: "Answer",
    helpful: "Was this helpful?",
    yes: "Yes",
    writeToUs: "Open a ticket",
    thanks: "Thanks — glad it helped.",
    related: "Related",
    suggested: "Suggested",
  },
  de: {
    clear: "Schließen",
    youAsked: "Deine Frage",
    answer: "Antwort",
    helpful: "War das hilfreich?",
    yes: "Ja",
    writeToUs: "Ticket eröffnen",
    thanks: "Danke — schön, dass es geholfen hat.",
    related: "Verwandt",
    suggested: "Vorschläge",
  },
} as const satisfies Record<AssistantLocale, Record<string, string>>;

function topicQuestion(topic: SupportTopic, locale: AssistantLocale): string {
  return locale === "de" ? (topic.shortQuestionDe ?? topic.shortQuestion) : topic.shortQuestion;
}

function inPageTopic(href: string): SupportTopic | null {
  if (!href.startsWith(IN_PAGE_TOPIC_PREFIX)) return null;
  const id = href.slice(IN_PAGE_TOPIC_PREFIX.length).split(/[&#]/)[0];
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

/**
 * Up to three verified playbooks for the text typed so far. Alternatives only join the
 * best match when they share its category, so a dropdown never pads itself with noise.
 */
function findInstantMatches(query: string): SupportTopic[] {
  if (normalizeSupportText(query).length < 2) return [];
  const result = matchSupportQuery(query);
  const best = result.bestMatch;
  if (!best || result.confidence === "low") return [];
  return [best, ...result.alternatives.filter((topic) => topic.category === best.category)].slice(0, 3);
}

/* -------------------------------------------------------------------------- */
/*  Command bar                                                               */
/* -------------------------------------------------------------------------- */

interface SupportCommandBarProps {
  inputRef?: Ref<HTMLInputElement>;
  onAsk: (query: string) => void;
  onSelectTopic: (topic: SupportTopic, locale: AssistantLocale) => void;
}

/**
 * The page's single instrument, after the homepage URL bar: one field, one solid Mist
 * action, no console around it. Typing surfaces verified playbooks in a hairline
 * listbox (WAI-ARIA combobox); Enter asks the question in the visitor's own words.
 */
export function SupportCommandBar({ inputRef, onAsk, onSelectTopic }: SupportCommandBarProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  // Server and hydration render the full placeholder; phones swap to the short one after.
  const compact = useSyncExternalStore(subscribeToCompact, isCompactViewport, () => false);

  const trimmed = query.trim();
  const locale: AssistantLocale = trimmed ? detectReplyLocale(trimmed) : "en";
  // Sub-millisecond over the whole knowledge base, so it simply runs per keystroke.
  const matches = findInstantMatches(trimmed);
  // Matches plus a closing "Ask …" option for the visitor's own words.
  const optionCount = matches.length > 0 ? matches.length + 1 : 0;
  const expanded = open && optionCount > 0;
  const activeOptionId = expanded && activeIndex >= 0 ? `${LISTBOX_ID}-${activeIndex}` : undefined;

  const reset = () => {
    setQuery("");
    setOpen(false);
    setActiveIndex(-1);
  };

  const choose = (index: number) => {
    const topic = matches[index];
    if (topic) {
      onSelectTopic(topic, locale);
    } else if (trimmed) {
      onAsk(trimmed);
    }
    reset();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (expanded && activeIndex >= 0) {
      choose(activeIndex);
      return;
    }
    if (!trimmed) return;
    onAsk(trimmed);
    reset();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (optionCount === 0) return;
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setOpen(true);
      setActiveIndex((current) => {
        if (current < 0) return step === 1 ? 0 : optionCount - 1;
        return (current + step + optionCount) % optionCount;
      });
    } else if (event.key === "Escape") {
      if (expanded) {
        event.preventDefault();
        setOpen(false);
        setActiveIndex(-1);
      } else if (query) {
        event.preventDefault();
        setQuery("");
      }
    }
  };

  return (
    <div>
      <form
        role="search"
        aria-label="Search support"
        onSubmit={handleSubmit}
        className="relative mx-auto max-w-2xl text-left"
      >
        <label htmlFor={SEARCH_INPUT_ID} className="sr-only">
          Search support or ask a question in English or German
        </label>
        <div className="flex h-13 items-center gap-2.5 rounded-2xl border border-white/[0.12] bg-[#0D0E16] pl-4 pr-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.035),0_24px_60px_-32px_rgba(0,0,0,0.95)] transition-[border-color,box-shadow] duration-200 focus-within:border-white/[0.24] focus-within:shadow-[inset_0_1px_0_rgba(255,255,255,0.035),0_0_0_3px_rgba(106,92,255,0.22)] hover:border-white/[0.18] motion-reduce:transition-none sm:h-14 sm:gap-3 sm:pl-5 sm:pr-2">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-[#6B7385]" />
          <input
            ref={inputRef}
            id={SEARCH_INPUT_ID}
            type="text"
            role="combobox"
            aria-expanded={expanded}
            aria-controls={expanded ? LISTBOX_ID : undefined}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
              setActiveIndex(-1);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={handleKeyDown}
            placeholder={compact ? PLACEHOLDER_COMPACT : PLACEHOLDER}
            maxLength={240}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-[#F5F6FA] outline-none placeholder:text-[#6B7385] sm:text-[15px]"
          />
          <button
            type="submit"
            className={cn(PRIMARY_BUTTON, "h-10 shrink-0 px-4 text-[14px] sm:px-5")}
          >
            Ask
            <ArrowRight
              aria-hidden="true"
              className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5 motion-reduce:transition-none"
            />
          </button>
        </div>

        {expanded && (
          <div className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 overflow-hidden rounded-xl border border-white/[0.1] bg-[#0D0E16] text-left shadow-[0_28px_70px_-28px_rgba(0,0,0,0.95)]">
            <ul id={LISTBOX_ID} role="listbox" aria-label="Matching playbooks" className="py-1.5">
              {matches.map((topic, index) => (
                <li
                  key={topic.id}
                  id={`${LISTBOX_ID}-${index}`}
                  role="option"
                  aria-selected={activeIndex === index}
                  lang={locale === "de" ? "de" : undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(index)}
                  className={cn(
                    "flex cursor-pointer items-baseline justify-between gap-4 px-4 py-2.5 text-[14px] leading-snug transition-colors duration-100",
                    activeIndex === index ? "bg-white/[0.05] text-[#F5F6FA]" : "text-[#C9CEDB]",
                  )}
                >
                  <span className="min-w-0">{topicQuestion(topic, locale)}</span>
                  <span className="hidden shrink-0 text-[12px] text-[#6B7385] sm:inline">
                    {CATEGORY_LABEL[topic.category]}
                  </span>
                </li>
              ))}
              <li
                id={`${LISTBOX_ID}-${matches.length}`}
                role="option"
                aria-selected={activeIndex === matches.length}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(matches.length)}
                onClick={() => choose(matches.length)}
                className={cn(
                  "mt-1.5 flex cursor-pointer items-center gap-2.5 border-t border-white/[0.06] px-4 py-2.5 text-[13px] transition-colors duration-100",
                  activeIndex === matches.length ? "bg-white/[0.05] text-[#F5F6FA]" : "text-[#9BA3B3]",
                )}
              >
                <CornerDownLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#6B7385]" />
                <span className="min-w-0 truncate">
                  Ask &ldquo;{trimmed}&rdquo;
                </span>
              </li>
            </ul>
          </div>
        )}
      </form>

      {/* Spacing, not dots, between prompts: a wrapped line never starts or ends on a stray "·". */}
      <div
        role="group"
        aria-label="Common questions"
        className="mt-4 flex flex-wrap items-center justify-center gap-x-2 text-[13px] text-[#7D8597]"
      >
        <span aria-hidden="true" className="mr-1">
          Try
        </span>
        {PROMPTS.map((prompt) => {
          const topic = getSupportTopicById(prompt.id);
          if (!topic) return null;
          return (
            <button
              key={prompt.id}
              type="button"
              onClick={() => onSelectTopic(topic, "en")}
              className="inline-flex min-h-11 items-center rounded-md px-1 text-[13px] text-[#C9CEDB] underline decoration-transparent underline-offset-4 outline-none transition-[color,text-decoration-color] duration-150 hover:text-[#F5F6FA] hover:decoration-white/40 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-9"
            >
              {prompt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Resolution sheet                                                          */
/* -------------------------------------------------------------------------- */

interface SheetActionProps {
  action: SupportActionLink;
  onOpenTopic: (topic: SupportTopic) => void;
}

/** One solid Mist primary at most; everything else is a quiet text link. */
function SheetAction({ action, onOpenTopic }: SheetActionProps) {
  const inPage = inPageTopic(action.href);
  const primary = action.emphasis === "primary" && !inPage;
  const className = primary
    ? cn(PRIMARY_BUTTON, "h-10 px-4 text-[13.5px]")
    : "group inline-flex min-h-10 items-center gap-1 rounded-md text-[13.5px] font-medium text-[#C9CEDB] underline decoration-transparent underline-offset-4 outline-none transition-[color,text-decoration-color] duration-150 hover:text-[#F5F6FA] hover:decoration-white/40 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80";

  if (inPage) {
    return (
      <button type="button" onClick={() => onOpenTopic(inPage)} className={className}>
        {action.label}
        <ChevronRight
          aria-hidden="true"
          className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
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
    <GatedLink href={action.href} className={className}>
      {content}
    </GatedLink>
  ) : (
    <Link href={action.href} className={className}>
      {content}
    </Link>
  );
}

const QUIET_LINK =
  "rounded-md font-medium text-[#C9CEDB] underline decoration-transparent underline-offset-4 outline-none transition-[color,text-decoration-color] duration-150 hover:text-[#F5F6FA] hover:decoration-white/40 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80";

interface ResolutionSheetProps {
  resolution: Resolution;
  headingRef?: Ref<HTMLHeadingElement>;
  onClear: () => void;
  onOpenTopic: (topic: SupportTopic, locale: AssistantLocale) => void;
  onEscalate: (request: EscalationRequest) => void;
}

/**
 * The answer, set like a page rather than a chat: quiet eyebrow, headline, summary,
 * numbered steps, the verified snippet, then a hairline footer. It grows to its full
 * height; nothing scrolls inside it.
 */
export function ResolutionSheet({
  resolution,
  headingRef,
  onClear,
  onOpenTopic,
  onEscalate,
}: ResolutionSheetProps) {
  const [helpful, setHelpful] = useState(false);
  const { locale, topic, query } = resolution;
  const copy = SHEET_COPY[locale];
  const deLang = locale === "de" ? "de" : undefined;
  // A reply that differs from the playbook summary is a lead-in ("This looks closest to …").
  const leadIn = topic && resolution.text !== topic.summary ? resolution.text : null;
  const headingId = `support-answer-${resolution.id}`;
  const showWriteToUs =
    topic !== null || resolution.offerEscalation || resolution.kind === "clarify";

  const escalate = () => {
    onEscalate({
      category: topic?.category ?? resolution.suggestedCategory,
      subject:
        topic?.defaultTicketSubject ??
        (query && query.length >= 4 ? query.slice(0, 140) : "Question from the support page"),
      topicId: topic?.id,
      message: query && !topic ? query : undefined,
      locale,
    });
  };

  return (
    <article
      aria-labelledby={headingId}
      className="parsory-rise-in relative rounded-2xl border border-white/[0.06] bg-[#0B0C14] px-5 pb-6 pt-5 [overflow-wrap:anywhere] sm:px-10 sm:pb-9 sm:pt-8"
    >
      {/* Observatory hairline: indigo into signal mint, fading at both ends */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 -top-px h-px bg-[linear-gradient(90deg,transparent,rgba(106,92,255,0.55)_35%,rgba(52,211,153,0.45)_70%,transparent)]"
      />

      <header className="flex items-center justify-between gap-4">
        <p className="text-[13px] font-medium text-[#8A93A5]">
          {topic ? CATEGORY_LABEL[topic.category] : "Ask Parsory"}
        </p>
        <button
          type="button"
          onClick={onClear}
          lang={deLang}
          className="-mr-2 inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-[#7D8597] outline-none transition-colors hover:bg-white/[0.04] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
        >
          <X aria-hidden="true" className="h-3.5 w-3.5" />
          {copy.clear}
        </button>
      </header>

      {query && (
        <p className="mt-2 text-[14px] leading-relaxed text-[#7D8597]">
          <span className="sr-only" lang={deLang}>
            {copy.youAsked}:{" "}
          </span>
          &ldquo;{query}&rdquo;
        </p>
      )}

      {topic ? (
        <>
          {leadIn && (
            <p lang={deLang} className="mt-4 text-[14px] leading-relaxed text-[#9BA3B3]">
              {renderInline(leadIn)}
            </p>
          )}
          <h2
            ref={headingRef}
            id={headingId}
            tabIndex={-1}
            className="mt-4 text-[20px] font-semibold leading-snug tracking-[-0.015em] text-[#F5F6FA] outline-none sm:text-[22px]"
          >
            {topic.title}
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#C9CEDB]">{topic.summary}</p>

          {topic.steps.length > 0 && (
            <ol className="mt-8 space-y-5">
              {topic.steps.map((step, index) => {
                const { lead, body } = splitStepLead(step);
                return (
                  <li
                    key={step}
                    className="grid grid-cols-[2.25rem_minmax(0,1fr)] text-[14.5px] leading-relaxed text-[#B5BCCB]"
                  >
                    <span
                      aria-hidden="true"
                      className="parsory-tabular pt-[3px] font-mono text-[12px] text-[#6B7385]"
                    >
                      {String(index + 1).padStart(2, "0")}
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
            <p className="mt-7 border-l border-white/[0.12] pl-4 text-[13.5px] leading-relaxed text-[#9BA3B3]">
              {topic.note}
            </p>
          )}

          {topic.snippet && (
            <CodeBlock
              code={topic.snippet.code}
              label={topic.snippet.title}
              language={snippetLanguage(topic.snippet)}
              className="mt-7"
            />
          )}
        </>
      ) : (
        <>
          <h2 ref={headingRef} id={headingId} tabIndex={-1} className="sr-only" lang={deLang}>
            {copy.answer}
          </h2>
          <p lang={deLang} className="mt-4 text-[17px] leading-relaxed text-[#E6E9F5] sm:text-[18px]">
            {renderInline(resolution.text)}
          </p>
        </>
      )}

      {resolution.actions.length > 0 && (
        <div
          lang={!topic ? deLang : undefined}
          className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3"
        >
          {resolution.actions.map((action) => (
            <SheetAction
              key={`${action.label}-${action.href}`}
              action={action}
              onOpenTopic={(next) => onOpenTopic(next, locale)}
            />
          ))}
        </div>
      )}

      {(topic || showWriteToUs || resolution.related.length > 0) && (
      <footer className="mt-10 border-t border-white/[0.07] pt-5">
        {(topic || showWriteToUs) && (
          <div lang={deLang} className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]">
            {topic && helpful ? (
              <p role="status" className="text-[#34D399]">
                {copy.thanks}
              </p>
            ) : (
              <>
                {topic && (
                  <>
                    <span className="text-[#7D8597]">{copy.helpful}</span>
                    <button
                      type="button"
                      onClick={() => setHelpful(true)}
                      className={cn(QUIET_LINK, "inline-flex min-h-10 items-center px-0.5")}
                    >
                      {copy.yes}
                    </button>
                    <span aria-hidden="true" className="text-[#3F4556]">
                      ·
                    </span>
                  </>
                )}
                {showWriteToUs && (
                  <button
                    type="button"
                    onClick={escalate}
                    className={cn(QUIET_LINK, "inline-flex min-h-10 items-center px-0.5")}
                  >
                    {copy.writeToUs} &rarr;
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {resolution.related.length > 0 && (
          <div className={cn(topic || showWriteToUs ? "mt-4" : "")}>
            <p lang={deLang} className="text-[12px] font-medium text-[#6B7385]">
              {topic ? copy.related : copy.suggested}
            </p>
            <ul className="mt-1">
              {resolution.related.map((rel) => (
                <li key={rel.id}>
                  <button
                    type="button"
                    lang={deLang}
                    onClick={() => onOpenTopic(rel, locale)}
                    className="group inline-flex min-h-10 items-center gap-1 rounded-md text-left text-[14px] text-[#9BA3B3] outline-none transition-colors duration-150 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                  >
                    <span className="min-w-0">{topicQuestion(rel, locale)}</span>
                    <ChevronRight
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 text-[#5F6678] transition-[color,translate] duration-150 group-hover:translate-x-0.5 group-hover:text-[#C4BDFF] motion-reduce:transition-none"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </footer>
      )}
    </article>
  );
}
