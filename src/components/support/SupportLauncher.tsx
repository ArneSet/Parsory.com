"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  LifeBuoy,
  MessageSquarePlus,
  Send,
  X,
} from "lucide-react";
import { ParsoryRibbonLogo } from "@/components/brand/ParsoryRibbonLogo";
import {
  INPUT_FIELD,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/components/ui/buttons";
import {
  getSupportTopicById,
  matchSupportQuery,
  type SupportTopic,
} from "@/lib/support/knowledge";
import { cn } from "@/lib/utils/cn";

interface RouteContext {
  mode: "growth" | "support";
  bubblePrompt: string;
  bubbleSublabel: string;
  introCopy: string;
  delayMs: number;
  starterIds: readonly string[];
  allowAutoBubble: boolean;
}

function getRouteSupportContext(pathname: string): RouteContext {
  if (pathname.startsWith("/pricing")) {
    return {
      mode: "growth",
      bubblePrompt: "Pass (8.99 €) or Pro (18.95 €)?",
      bubbleSublabel: "Compare ROI · No CDN lock-in",
      introCopy:
        "Ask about plans, ROI vs. CDN-locked tools, Hosted MCP, or § 19 UStG invoices — instant verified answers in EN or DE.",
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
      mode: "growth",
      bubblePrompt: "Want to fix this score fast?",
      bubbleSublabel: "10-file Kit or 1-click Hosted MCP",
      introCopy:
        "See how to turn this audit into a live Hosted MCP server or deploy the 10-file Headless Kit without rebuilding your frontend.",
      delayMs: 3200,
      starterIds: [
        "sales-how-fast-results",
        "scanner-ssr-gap-score",
        "integration-kit-deploy",
        "integration-hosted-mcp",
      ],
      allowAutoBubble: true,
    };
  }

  if (pathname.startsWith("/api-docs")) {
    return {
      mode: "growth",
      bubblePrompt: "Wiring Hosted MCP or CI/CD?",
      bubbleSublabel: "Live JSON-RPC & API setup",
      introCopy:
        "Instant setup guides for Live Hosted Domain MCP, Pro Remote MCP (Cursor / Claude), CI/CD API keys, and Headless Kits.",
      delayMs: 3500,
      starterIds: [
        "integration-hosted-mcp",
        "integration-ci-api",
        "integration-kit-deploy",
        "sales-why-not-free-checkers",
      ],
      allowAutoBubble: true,
    };
  }

  if (pathname.startsWith("/dashboard")) {
    return {
      mode: "support",
      bubblePrompt: "Need an invoice, key or MCP?",
      bubbleSublabel: "Instant workspace help",
      introCopy:
        "Instant self-service for Stripe invoices, missing unlocks, Hosted MCP endpoints, API keys, and subscription management.",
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
      mode: "growth",
      bubblePrompt: "Ask Parsory",
      bubbleSublabel: "Instant product & technical answers",
      introCopy:
        "Ask how Parsory compiles any website into a live MCP server today — or ask any technical, pricing, or support question.",
      delayMs: 8000,
      starterIds: [
        "sales-second-door-no-rebuild",
        "sales-why-not-free-checkers",
        "billing-plans-compare",
        "integration-hosted-mcp",
      ],
      // Keep the 3D observatory roadmap cinema visually unobstructed
      allowAutoBubble: false,
    };
  }

  return {
    mode: "growth",
    bubblePrompt: "How does Parsory work?",
    bubbleSublabel: "No rebuild · Hosted MCP · Plans",
    introCopy:
      "Ask anything about Parsory — zero-disruption integration, pricing vs. CDN tools, Hosted MCP setup, or technical support.",
    delayMs: 4200,
    starterIds: [
      "sales-second-door-no-rebuild",
      "sales-why-not-free-checkers",
      "sales-how-fast-results",
      "billing-plans-compare",
    ],
    allowAutoBubble: true,
  };
}

/**
 * Context-aware Obsidian floating Product Concierge & Support Launcher with Ribbon-P mark.
 *
 * Strategy:
 * - Conversion-first on marketing/report/docs pages (answers pre-sales & technical
 *   adoption questions to win customers), while seamlessly resolving any billing,
 *   scanner, OTP, or § 312k support query entered in EN or DE.
 *
 * Privacy & Performance Invariants:
 * - Zero cookies, zero localStorage/sessionStorage (§ 25 TDDDG untouched)
 * - Zero third-party scripts or LLM API calls (deterministic local matcher)
 * - Zero scroll listeners or mobile backdrop-blur over live WebGL
 */
export function SupportLauncher() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [dismissedBubble, setDismissedBubble] = useState(false);
  const [bubbleReady, setBubbleReady] = useState(false);
  const [query, setQuery] = useState("");
  const [activeTopic, setActiveTopic] = useState<SupportTopic | null>(null);
  const [noMatchQuery, setNoMatchQuery] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);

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

  const handleAsk = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    const match = matchSupportQuery(trimmed);
    setSolved(false);
    if (match.bestMatch) {
      setActiveTopic(match.bestMatch);
      setNoMatchQuery(null);
    } else {
      setActiveTopic(null);
      setNoMatchQuery(trimmed);
    }
    setQuery("");
  };

  const handleSelectStarter = (topic: SupportTopic) => {
    setSolved(false);
    setNoMatchQuery(null);
    setActiveTopic(topic);
  };

  const handleBackToStarters = () => {
    setActiveTopic(null);
    setNoMatchQuery(null);
    setSolved(false);
  };

  const escalateHref = activeTopic
    ? `/support?topic=${encodeURIComponent(activeTopic.id)}&escalate=1#ticket-escalation`
    : "/support#ticket-escalation";

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2.5 sm:bottom-5 sm:right-5">
      {/* Mini Product & Technical Concierge Popover */}
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Ask Parsory"
          className="pointer-events-auto flex w-[min(378px,calc(100vw-2rem))] max-h-[min(568px,calc(100vh-6rem))] flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0D0E17] shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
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
                  Product, MCP &amp; Support &middot; 0 ms
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Link
                href="/support"
                onClick={() => setOpen(false)}
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11.5px] font-medium text-[#9BA3B3] outline-none transition-colors hover:bg-white/[0.05] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
              >
                Support Center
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

          {/* Popover Body */}
          <div className="flex-1 overflow-y-auto px-4 py-4">
            {activeTopic ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleBackToStarters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#9BA3B3] outline-none transition-colors hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                >
                  <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                  Back to topics
                </button>

                <div>
                  <h3 className="text-sm font-semibold leading-snug text-[#F5F6FA]">
                    {activeTopic.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#C9CEDB]">
                    {activeTopic.summary}
                  </p>
                </div>

                <ol className="space-y-2 border-t border-white/[0.06] pt-3">
                  {activeTopic.steps.map((step, idx) => (
                    <li
                      key={step}
                      className="flex items-start gap-2 text-xs leading-relaxed text-[#C9CEDB]"
                    >
                      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] font-mono text-[10px] font-semibold text-[#C4BDFF]">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>

                {activeTopic.actions.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {activeTopic.actions.map((action) => (
                      <Link
                        key={action.label}
                        href={action.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          action.emphasis === "primary"
                            ? PRIMARY_BUTTON
                            : SECONDARY_BUTTON,
                          "min-h-9 px-3 text-xs",
                        )}
                      >
                        {action.label}
                        <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                      </Link>
                    ))}
                  </div>
                )}

                <div className="border-t border-white/[0.06] pt-3">
                  {solved ? (
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#34D399]">
                      <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                      Glad that helped!
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSolved(true)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#34D399]/35 bg-[#34D399]/10 px-2.5 text-[11.5px] font-medium text-[#34D399] transition-colors hover:bg-[#34D399]/15"
                      >
                        <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                        Helpful
                      </button>
                      <Link
                        href={escalateHref}
                        onClick={() => setOpen(false)}
                        className="inline-flex min-h-8 items-center gap-1 text-[11.5px] font-medium text-[#C4BDFF] transition-colors hover:text-white"
                      >
                        <MessageSquarePlus
                          aria-hidden="true"
                          className="h-3.5 w-3.5"
                        />
                        Ask a human &rarr;
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            ) : noMatchQuery ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleBackToStarters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#9BA3B3] hover:text-[#F5F6FA]"
                >
                  <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                  Back
                </button>
                <p className="text-xs leading-relaxed text-[#C9CEDB]">
                  No exact verified answer matched{" "}
                  <span className="font-mono text-[#F5F6FA]">
                    &ldquo;{noMatchQuery}&rdquo;
                  </span>
                  . Send us a quick message in the Support Center — we reply
                  directly with zero guesswork.
                </p>
                <Link
                  href="/support#ticket-escalation"
                  onClick={() => setOpen(false)}
                  className={cn(PRIMARY_BUTTON, "min-h-10 w-full px-3.5 text-xs")}
                >
                  <MessageSquarePlus aria-hidden="true" className="h-3.5 w-3.5" />
                  Send a Message
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-[#C9CEDB]">
                  {ctx.introCopy}
                </p>

                <div className="space-y-1.5">
                  {starters.map((topic) => (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => handleSelectStarter(topic)}
                      className="group flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left text-xs font-medium text-[#E6E9F5] outline-none transition-colors hover:border-[#6A5CFF]/45 hover:bg-[#6A5CFF]/10 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                    >
                      <span>{topic.shortQuestion}</span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 text-[#7D8597] group-hover:text-[#C4BDFF]"
                      />
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                  <Link
                    href="/pricing"
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#C4BDFF] hover:text-white"
                  >
                    Compare Plans
                    <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
                  </Link>
                  <Link
                    href="/support"
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#9BA3B3] hover:text-[#F5F6FA]"
                  >
                    <LifeBuoy aria-hidden="true" className="h-3.5 w-3.5" />
                    Need support?
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Popover Quick Query Bar */}
          <form
            onSubmit={handleAsk}
            className="border-t border-white/[0.07] bg-[#090910] px-3.5 py-2.5"
          >
            <label htmlFor="parsory-launcher-input" className="sr-only">
              Ask Parsory about pricing, MCP, integration, or support
            </label>
            <div className="flex items-center gap-2">
              <input
                id="parsory-launcher-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask about pricing, MCP, stacks, or support..."
                maxLength={180}
                className={cn(INPUT_FIELD, "min-h-10 px-3 text-xs")}
              />
              <button
                type="submit"
                disabled={query.trim().length === 0}
                aria-label="Ask Parsory"
                className={cn(PRIMARY_BUTTON, "h-10 w-10 shrink-0 px-0")}
              >
                <Send aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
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
