"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  LifeBuoy,
  MessageSquarePlus,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import {
  INPUT_FIELD,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/components/ui/buttons";
import { useAccessGate } from "@/hooks/useAccessGate";
import {
  buildLocalConciergeReply,
  type ConciergeReply,
} from "@/lib/support/concierge";
import {
  getSupportTopicById,
  type SupportActionLink,
  type SupportTopic,
} from "@/lib/support/knowledge";
import { cn } from "@/lib/utils/cn";

interface RouteContext {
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
  topic?: SupportTopic | null;
  suggestedTopics?: readonly SupportTopic[];
  actions?: readonly SupportActionLink[];
  offerEscalation?: boolean;
}

function getRouteSupportContext(pathname: string): RouteContext {
  if (pathname.startsWith("/pricing")) {
    return {
      bubblePrompt: "Pass (8.99 €) or Pro (18.95 €)?",
      bubbleSublabel: "Compare ROI · No CDN lock-in",
      introCopy:
        "Hi! Ask me anything about Pass vs. Pro, how Parsory compares to CDN-locked tools, Hosted MCP, or § 19 UStG invoices.",
      delayMs: 3000,
      starterIds: [
        "billing-plans-compare",
        "sales-why-not-free-checkers",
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
      bubblePrompt: "Want to fix this score fast?",
      bubbleSublabel: "10-file Kit or 1-click Hosted MCP",
      introCopy:
        "Want to lift this score without rebuilding your frontend? Ask about the 10-file Headless Kit, SSR gaps, or 1-click Hosted MCP.",
      delayMs: 3200,
      starterIds: [
        "sales-how-fast-results",
        "scanner-ssr-gap-score",
        "product-10-files-explained",
        "integration-hosted-mcp",
      ],
      allowAutoBubble: true,
    };
  }

  if (pathname.startsWith("/api-docs")) {
    return {
      bubblePrompt: "Wiring Hosted MCP or CI/CD?",
      bubbleSublabel: "Live JSON-RPC & API setup",
      introCopy:
        "Ask about Live Hosted Domain MCP, Pro Remote MCP (Cursor / Claude), CI/CD API keys, or stack compatibility.",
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
      bubblePrompt: "Need an invoice, key or MCP?",
      bubbleSublabel: "Instant workspace help",
      introCopy:
        "Instant help for Stripe invoices, missing unlocks, Hosted MCP endpoints, API keys, and subscription management.",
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
      bubblePrompt: "Questions on cancellation?",
      bubbleSublabel: "§ 312k BGB & withdrawal",
      introCopy:
        "Clear answers on § 312k BGB cancellation, statutory withdrawal (§ 356 BGB), Stripe invoices, and GDPR requests.",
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
      bubblePrompt: "Ask Parsory",
      bubbleSublabel: "Product, MCP & roadmap answers",
      introCopy:
        "Ask how Parsory works today in v1.0, what's ahead on the 2026–2028 roadmap, or paste your domain to get started.",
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
    bubblePrompt: "How does Parsory work?",
    bubbleSublabel: "No rebuild · Hosted MCP · Plans",
    introCopy:
      "Hey! Ask me anything about Parsory — what we compile, your stack (Next.js, Shopify, WordPress…), pricing, Hosted MCP, or paste your domain.",
    delayMs: 4200,
    starterIds: [
      "sales-what-is-parsory",
      "sales-second-door-no-rebuild",
      "sales-why-not-free-checkers",
      "billing-plans-compare",
    ],
    allowAutoBubble: true,
  };
}

/**
 * Context-aware Obsidian floating Product Concierge & Support Chat with Ribbon-P mark.
 *
 * Strategy:
 * - Multi-turn natural EN/DE conversation (handles greetings, smalltalk, URLs, typos,
 *   full 24-playbook product/pricing/MCP/support knowledge, plus optional grounded LLM
 *   via `POST /api/assistant/chat` with automatic zero-latency local fallback).
 * - Conversion-first on marketing/report/docs pages while seamlessly resolving any
 *   billing, cancellation, or technical support request.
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
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const msgSeqRef = useRef(0);

  const hiddenRoute =
    pathname === "/support" ||
    pathname.startsWith("/support/") ||
    pathname === "/access" ||
    pathname.startsWith("/access/");

  const ctx = getRouteSupportContext(pathname);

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
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open && (messages.length > 0 || thinking)) {
      threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [open, messages.length, thinking]);

  if (hiddenRoute) {
    return null;
  }

  const starters = ctx.starterIds
    .map((id) => getSupportTopicById(id))
    .filter((t): t is SupportTopic => t !== null);

  const showBubble =
    !open && !dismissedBubble && ctx.allowAutoBubble && bubbleReady;

  const handleOpen = () => {
    setDismissedBubble(true);
    setOpen(true);
  };

  const appendTopicMessage = (topic: SupportTopic) => {
    msgSeqRef.current += 1;
    const seed = `t-${msgSeqRef.current}`;
    const related = topic.relatedIds
      .map((id) => getSupportTopicById(id))
      .filter((t): t is SupportTopic => t !== null)
      .slice(0, 2);

    setMessages((prev) => [
      ...prev,
      { id: `u-${seed}`, role: "user", text: topic.shortQuestion },
      {
        id: `a-${seed}`,
        role: "assistant",
        text: topic.summary,
        topic,
        suggestedTopics: related,
        actions: [...topic.actions],
        offerEscalation: false,
      },
    ]);
  };

  const handleAsk = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || thinking) return;

    msgSeqRef.current += 1;
    const seed = `q-${msgSeqRef.current}`;
    const historySnapshot = messages
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, { id: `u-${seed}`, role: "user", text: trimmed }]);
    setQuery("");

    // When Private Preview Gate is locked for outsiders, answer instantaneously locally
    // without triggering an unnecessary 401 network fetch.
    if (isLocked) {
      const local = buildLocalConciergeReply(trimmed, pathname);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${seed}`,
          role: "assistant",
          text: local.text,
          topic: local.topic,
          suggestedTopics: local.suggestedTopics,
          actions: local.actions,
          offerEscalation: local.offerEscalation,
        },
      ]);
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
        const data = (await res.json()) as ConciergeReply;
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${seed}`,
            role: "assistant",
            text: data.text,
            topic: data.topic,
            suggestedTopics: data.suggestedTopics,
            actions: data.actions,
            offerEscalation: data.offerEscalation,
          },
        ]);
        return;
      }
    } catch {
      // Seamless local fallback below
    } finally {
      setThinking(false);
    }

    const fallback = buildLocalConciergeReply(trimmed, pathname);
    setMessages((prev) => [
      ...prev,
      {
        id: `a-${seed}`,
        role: "assistant",
        text: fallback.text,
        topic: fallback.topic,
        suggestedTopics: fallback.suggestedTopics,
        actions: fallback.actions,
        offerEscalation: fallback.offerEscalation,
      },
    ]);
  };

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2.5 sm:bottom-5 sm:right-5">
      {/* Multi-Turn Product & Support Concierge Popover */}
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Ask Parsory"
          className="pointer-events-auto flex w-[min(384px,calc(100vw-2rem))] max-h-[min(580px,calc(100vh-6rem))] flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0D0E17] shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
        >
          {/* Subtle Obsidian Observatory Top Hairline */}
          <div
            aria-hidden="true"
            className="h-[2px] w-full shrink-0"
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, #6A5CFF 38%, #34D399 78%, transparent 100%)",
            }}
          />

          {/* Popover Header */}
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] bg-[#10111C] px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-[#090910]">
                <ParsoryRibbonLogo size={18} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold leading-tight text-[#F5F6FA]">
                  Ask Parsory
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[10.5px] text-[#34D399]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[#34D399]"
                  />
                  Product, MCP &amp; Support
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  aria-label="Reset conversation"
                  title="Reset conversation"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9BA3B3] outline-none transition-colors hover:bg-white/[0.06] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                >
                  <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              )}
              <Link
                href="/support"
                onClick={() => setOpen(false)}
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11.5px] font-medium text-[#9BA3B3] outline-none transition-colors hover:bg-white/[0.05] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
              >
                Support
                <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Ask Parsory"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9BA3B3] outline-none transition-colors hover:bg-white/[0.06] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Multi-Turn Conversation Thread */}
          <div
            role="log"
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
          >
            {/* Opening Greeting + Context Starters */}
            <div className="space-y-2.5 rounded-2xl rounded-tl-sm border border-white/[0.08] bg-[#11121E] p-3.5">
              <p className="text-xs leading-relaxed text-[#E6E9F5]">
                {ctx.introCopy}
              </p>
              {messages.length === 0 && (
                <div className="space-y-1.5 pt-1">
                  {starters.map((topic) => (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => appendTopicMessage(topic)}
                      className="group flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-left text-xs font-medium text-[#E6E9F5] outline-none transition-colors hover:border-[#6A5CFF]/45 hover:bg-[#6A5CFF]/10 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                    >
                      <span>{topic.shortQuestion}</span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 text-[#7D8597] group-hover:text-[#C4BDFF]"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Conversation Turns */}
            {messages.map((msg) => {
              if (msg.role === "user") {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm border border-[#6A5CFF]/35 bg-[#6A5CFF]/15 px-3.5 py-2 text-xs leading-relaxed text-[#F5F6FA]">
                      {msg.text}
                    </div>
                  </div>
                );
              }

              const topic = msg.topic;
              const escalateHref = topic
                ? `/support?topic=${encodeURIComponent(topic.id)}&escalate=1#ticket-escalation`
                : "/support#ticket-escalation";

              return (
                <div
                  key={msg.id}
                  className="space-y-2.5 rounded-2xl rounded-tl-sm border border-white/[0.08] bg-[#11121E] p-3.5"
                >
                  {topic && (
                    <h3 className="text-[13px] font-semibold leading-snug text-[#F5F6FA]">
                      {topic.title}
                    </h3>
                  )}

                  <p className="whitespace-pre-line text-xs leading-relaxed text-[#C9CEDB]">
                    {msg.text.replace(/\*\*(.*?)\*\*/g, "$1")}
                  </p>

                  {topic && topic.steps.length > 0 && (
                    <ol className="space-y-1.5 border-t border-white/[0.06] pt-2.5">
                      {topic.steps.map((step, idx) => (
                        <li
                          key={step}
                          className="flex items-start gap-2 text-[11.5px] leading-relaxed text-[#C9CEDB]"
                        >
                          <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] font-mono text-[9.5px] font-semibold text-[#C4BDFF]">
                            {idx + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}

                  {msg.actions && msg.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.actions.map((action) => (
                        <Link
                          key={action.label}
                          href={action.href}
                          onClick={() => setOpen(false)}
                          className={cn(
                            action.emphasis === "primary"
                              ? PRIMARY_BUTTON
                              : SECONDARY_BUTTON,
                            "min-h-8 px-3 text-[11.5px]",
                          )}
                        >
                          {action.label}
                          <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
                        </Link>
                      ))}
                    </div>
                  )}

                  {msg.suggestedTopics && msg.suggestedTopics.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-2.5">
                      {msg.suggestedTopics.map((sug) => (
                        <button
                          key={sug.id}
                          type="button"
                          onClick={() => appendTopicMessage(sug)}
                          className="inline-flex min-h-7 items-center rounded-lg border border-white/[0.08] bg-white/[0.025] px-2.5 py-1 text-left text-[11px] text-[#C9CEDB] outline-none transition-colors hover:border-[#6A5CFF]/45 hover:bg-[#6A5CFF]/10 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                        >
                          {sug.shortQuestion}
                        </button>
                      ))}
                    </div>
                  )}

                  {(topic || msg.offerEscalation) && (
                    <div className="flex items-center justify-end border-t border-white/[0.06] pt-2">
                      <Link
                        href={escalateHref}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9BA3B3] transition-colors hover:text-[#C4BDFF]"
                      >
                        <MessageSquarePlus aria-hidden="true" className="h-3 w-3" />
                        Talk to a human &rarr;
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}

            {thinking && (
              <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-white/[0.08] bg-[#11121E] px-3.5 py-2.5 text-xs text-[#9BA3B3]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#C4BDFF]" />
                Thinking…
              </div>
            )}

            <div ref={threadEndRef} />
          </div>

          {/* Subtle Footer Shortcut + Quick Input Bar */}
          <div className="border-t border-white/[0.07] bg-[#090910] px-3.5 pb-3 pt-2">
            <div className="mb-2 flex items-center justify-between text-[11px]">
              <Link
                href="/pricing"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 font-medium text-[#C4BDFF] hover:text-white"
              >
                Compare Plans
                <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
              </Link>
              <Link
                href="/support"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 text-[#7D8597] hover:text-[#E6E9F5]"
              >
                <LifeBuoy aria-hidden="true" className="h-3 w-3" />
                Support &amp; Tickets
              </Link>
            </div>
            <form onSubmit={(e) => void handleAsk(e)}>
              <label htmlFor="parsory-launcher-input" className="sr-only">
                Ask Parsory anything in English or German
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="parsory-launcher-input"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ask anything (EN/DE) or paste a domain..."
                  maxLength={300}
                  className={cn(INPUT_FIELD, "min-h-10 px-3 text-xs")}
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
      <div className="pointer-events-auto flex items-center gap-2.5">
        {showBubble && (
          <div className="hidden items-center gap-2 rounded-2xl rounded-br-sm border border-white/[0.12] bg-[#11121D] py-2 pl-3.5 pr-2 shadow-[0_14px_40px_rgba(0,0,0,0.6)] sm:flex">
            <button
              type="button"
              onClick={handleOpen}
              className="text-left outline-none focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
            >
              <span className="block text-xs font-medium leading-tight text-[#F5F6FA]">
                {ctx.bubblePrompt}
              </span>
              <span className="mt-0.5 block font-mono text-[10px] text-[#9BA3B3]">
                {ctx.bubbleSublabel}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDismissedBubble(true)}
              aria-label="Dismiss prompt"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#7D8597] outline-none transition-colors hover:bg-white/[0.06] hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => (open ? setOpen(false) : handleOpen())}
          aria-expanded={open}
          aria-label={open ? "Close Ask Parsory" : "Open Ask Parsory"}
          className={cn(
            "group relative flex h-12 w-12 items-center justify-center rounded-2xl border bg-[#11121D] shadow-[0_12px_34px_rgba(0,0,0,0.65)] outline-none transition-[border-color,transform,background-color] duration-200 hover:-translate-y-0.5 hover:border-[#6A5CFF]/55 hover:bg-[#151626] active:translate-y-0 focus-visible:ring-2 focus-visible:ring-[#6A5CFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06060A]",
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
