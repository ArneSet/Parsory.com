"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
} from "lucide-react";
import {
  GHOST_BUTTON,
  INPUT_FIELD,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/components/ui/buttons";
import { CopyButton } from "@/components/ui/CopyButton";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import type { SupportTicketCategory } from "@/db/schema";
import {
  SUPPORT_QUICK_STARTERS,
  getSupportTopicById,
  type SupportActionLink,
  type SupportTopic,
} from "@/lib/support/knowledge";
import { cn } from "@/lib/utils/cn";

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  topic?: SupportTopic | null;
  alternatives?: readonly SupportTopic[];
  actions?: readonly SupportActionLink[];
  offerEscalation?: boolean;
  confidence?: "high" | "medium" | "low";
  suggestedCategory?: SupportTicketCategory;
  resolved?: boolean;
}

interface SupportAssistantProps {
  messages: readonly AssistantMessage[];
  onAskQuery: (query: string) => void;
  onSelectTopic: (topic: SupportTopic, viaLabel?: string) => void;
  onMarkResolved: (messageId: string) => void;
  onEscalate: (options: {
    category: SupportTicketCategory;
    subject: string;
    topicId?: string;
    queryNote?: string;
  }) => void;
  onReset: () => void;
}

export function SupportAssistant({
  messages,
  onAskQuery,
  onSelectTopic,
  onMarkResolved,
  onEscalate,
  onReset,
}: SupportAssistantProps) {
  const [input, setInput] = useState("");
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const lastCountRef = useRef(messages.length);

  useEffect(() => {
    if (messages.length > lastCountRef.current) {
      threadEndRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
    lastCountRef.current = messages.length;
  }, [messages.length]);

  const quickTopics = SUPPORT_QUICK_STARTERS.map((id) =>
    getSupportTopicById(id),
  ).filter((t): t is SupportTopic => t !== null);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    onAskQuery(trimmed);
    setInput("");
  };

  return (
    <section
      aria-labelledby="support-assistant-heading"
      className={cn(PANEL_CLASS, "overflow-hidden")}
    >
      {/* Header */}
      <div className="border-b border-white/[0.07] px-5 py-4 sm:px-6">
        <PanelHeader
          titleId="support-assistant-heading"
          title="Parsory Self-Service Assistant"
          description="Deterministic instant troubleshooting — zero hallucinations, bilingual EN/DE search, exact pricing & legal playbooks."
          icon={<Bot className="h-4 w-4 text-[#C4BDFF]" />}
          actions={
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/30 bg-[#34D399]/10 px-2.5 py-1 font-mono text-[11px] font-medium text-[#34D399]">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#34D399]"
                />
                Instant &middot; 0 ms
              </span>
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={onReset}
                  className={cn(GHOST_BUTTON, "h-8 px-2.5 text-xs")}
                >
                  <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          }
        />
      </div>

      {/* Quick-start chips */}
      <div className="border-b border-white/[0.06] bg-[#090910]/70 px-5 py-3.5 sm:px-6">
        <p className="mb-2 text-[11.5px] font-medium text-[#7D8597]">
          Common questions (1-click answer):
        </p>
        <div className="flex flex-wrap gap-2">
          {quickTopics.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => onSelectTopic(topic)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 py-1.5 text-left text-xs font-medium text-[#C9CEDB] outline-none transition-colors duration-150 hover:border-[#6A5CFF]/45 hover:bg-[#6A5CFF]/10 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
            >
              <Sparkles
                aria-hidden="true"
                className="h-3 w-3 shrink-0 text-[#9B90FF]"
              />
              <span>{topic.shortQuestion}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Conversation thread */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Support assistant conversation"
        className="max-h-[540px] space-y-4 overflow-y-auto px-5 py-5 sm:px-6"
      >
        {messages.map((msg) => {
          if (msg.role === "user") {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm border border-[#6A5CFF]/35 bg-[#6A5CFF]/15 px-4 py-2.5 text-sm leading-relaxed text-[#F5F6FA]">
                  {msg.text}
                </div>
              </div>
            );
          }

          const topic = msg.topic;
          const relatedTopics = (
            topic
              ? topic.relatedIds
                  .map((id) => getSupportTopicById(id))
                  .filter((item): item is SupportTopic => item !== null)
              : (msg.alternatives ?? [])
          ).slice(0, 3);

          return (
            <div key={msg.id} className="flex items-start gap-3">
              <div
                aria-hidden="true"
                className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.09] bg-[#10101A]"
              >
                <Bot className="h-4 w-4 text-[#C4BDFF]" />
              </div>

              <div className="min-w-0 flex-1 space-y-3 rounded-2xl rounded-tl-sm border border-white/[0.08] bg-[#0B0B13] p-4 sm:p-5">
                {topic ? (
                  <>
                    <div>
                      <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[#F5F6FA]">
                        {topic.title}
                      </h3>
                      <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#C9CEDB]">
                        {topic.summary}
                      </p>
                    </div>

                    <ol className="space-y-2 border-t border-white/[0.06] pt-3">
                      {topic.steps.map((step, index) => (
                        <li
                          key={step}
                          className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#C9CEDB]"
                        >
                          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] font-mono text-[11px] font-semibold text-[#C4BDFF]">
                            {index + 1}
                          </span>
                          <span className="min-w-0">{step}</span>
                        </li>
                      ))}
                    </ol>

                    {topic.note && (
                      <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-xs leading-relaxed text-[#9BA3B3]">
                        {topic.note}
                      </p>
                    )}

                    {topic.snippet && (
                      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060A]">
                        <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-3.5 py-2">
                          <span className="flex min-w-0 items-center gap-1.5 truncate font-mono text-[11px] text-[#9BA3B3]">
                            <Terminal
                              aria-hidden="true"
                              className="h-3.5 w-3.5 shrink-0 text-[#6A5CFF]"
                            />
                            <span className="truncate">{topic.snippet.title}</span>
                          </span>
                          <CopyButton
                            text={topic.snippet.code}
                            label="Copy"
                            ariaLabel={`Copy ${topic.snippet.title}`}
                          />
                        </div>
                        <pre className="overflow-x-auto px-3.5 py-3 font-mono text-[12px] leading-relaxed text-[#E6E9F5]">
                          <code>{topic.snippet.code}</code>
                        </pre>
                      </div>
                    )}

                    {topic.actions.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {topic.actions.map((action) => {
                          const isInternalTopic = action.href.startsWith(
                            "/support?topic=",
                          );
                          if (isInternalTopic) {
                            const targetId = action.href.split("topic=")[1];
                            const targetTopic = getSupportTopicById(targetId);
                            if (targetTopic) {
                              return (
                                <button
                                  key={action.label}
                                  type="button"
                                  onClick={() =>
                                    onSelectTopic(targetTopic, action.label)
                                  }
                                  className={cn(
                                    action.emphasis === "primary"
                                      ? PRIMARY_BUTTON
                                      : SECONDARY_BUTTON,
                                    "min-h-10 px-3.5 text-xs",
                                  )}
                                >
                                  {action.label}
                                  <ArrowRight
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                  />
                                </button>
                              );
                            }
                          }

                          return (
                            <Link
                              key={action.label}
                              href={action.href}
                              className={cn(
                                action.emphasis === "primary"
                                  ? PRIMARY_BUTTON
                                  : SECONDARY_BUTTON,
                                "min-h-10 px-3.5 text-xs",
                              )}
                            >
                              {action.label}
                              <ArrowUpRight
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                              />
                            </Link>
                          );
                        })}
                      </div>
                    )}

                    {/* Deflection resolution check */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                      {msg.resolved ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#34D399]">
                          <CheckCircle2
                            aria-hidden="true"
                            className="h-4 w-4"
                          />
                          Glad that solved it — feel free to ask another question anytime.
                        </span>
                      ) : (
                        <>
                          <span className="text-xs text-[#7D8597]">
                            Did this solve your issue?
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onMarkResolved(msg.id)}
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#34D399]/35 bg-[#34D399]/10 px-3 text-xs font-medium text-[#34D399] outline-none transition-colors hover:bg-[#34D399]/15 focus-visible:ring-2 focus-visible:ring-[#34D399]/60"
                            >
                              <CheckCircle2
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                              />
                              Yes, solved
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onEscalate({
                                  category: topic.category,
                                  subject: topic.defaultTicketSubject,
                                  topicId: topic.id,
                                })
                              }
                              className={cn(
                                SECONDARY_BUTTON,
                                "min-h-9 px-3 text-xs",
                              )}
                            >
                              <MessageSquarePlus
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                              />
                              Still need help &rarr; Open ticket
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-[13.5px] leading-relaxed text-[#C9CEDB]">
                      {msg.text}
                    </p>
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {msg.actions.map((action) => (
                          <Link
                            key={action.label}
                            href={action.href}
                            className={cn(
                              action.emphasis === "primary"
                                ? PRIMARY_BUTTON
                                : SECONDARY_BUTTON,
                              "min-h-10 px-3.5 text-xs",
                            )}
                          >
                            {action.label}
                            <ArrowUpRight
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                            />
                          </Link>
                        ))}
                      </div>
                    )}
                    {msg.offerEscalation && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onEscalate({
                              category: msg.suggestedCategory ?? "other",
                              subject: "Support request from Parsory Assistant",
                            })
                          }
                          className={cn(SECONDARY_BUTTON, "min-h-10 px-3.5 text-xs")}
                        >
                          <MessageSquarePlus
                            aria-hidden="true"
                            className="h-3.5 w-3.5"
                          />
                          Open a structured support ticket
                        </button>
                      </div>
                    )}
                  </>
                )}

                {relatedTopics.length > 0 && msg.id !== "welcome" && (
                  <div className="border-t border-white/[0.06] pt-3">
                    <p className="mb-1.5 text-[11px] font-medium text-[#7D8597]">
                      Related topics:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {relatedTopics.map((rel) => (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => onSelectTopic(rel)}
                          className="inline-flex min-h-8 items-center rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 text-[11.5px] text-[#9BA3B3] outline-none transition-colors hover:border-white/[0.16] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                        >
                          {rel.shortQuestion}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={threadEndRef} />
      </div>

      {/* Input form */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-white/[0.07] bg-[#08080F] px-5 py-3.5 sm:px-6"
      >
        <label htmlFor="support-assistant-input" className="sr-only">
          Ask Parsory Support Assistant a question or paste an error code
        </label>
        <div className="flex items-center gap-2.5">
          <input
            id="support-assistant-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question or paste an error code (e.g. 403, EPROTO, MCP, invoice, kündigen)..."
            maxLength={240}
            className={cn(INPUT_FIELD, "min-h-11 px-3.5")}
          />
          <button
            type="submit"
            disabled={input.trim().length === 0}
            className={cn(PRIMARY_BUTTON, "min-h-11 shrink-0 px-4 text-sm")}
          >
            <Send aria-hidden="true" className="h-4 w-4" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </div>
      </form>
    </section>
  );
}
