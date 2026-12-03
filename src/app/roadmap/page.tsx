import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Layers, Radio, ShieldCheck, Sparkles } from "lucide-react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { EYEBROW_CLASS, PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = {
  title: "Roadmap (2026 → 2028) — The Bridge to the Agentic OS",
  description:
    "How Parsory evolves from deterministic Agent-Readability audits (v1.0) into the Headless Bridge, Native Remote MCP, Generative-UI Buyer Lens, and Managed Headless Edge (2027–2028).",
  alternates: { canonical: "/roadmap" },
};

interface RoadmapPhase {
  version: string;
  horizon: string;
  status: "live" | "next" | "planned" | "vision";
  statusLabel: string;
  title: string;
  thesis: string;
  deliverables: readonly string[];
}

const ROADMAP_PHASES: readonly RoadmapPhase[] = [
  {
    version: "v1.0",
    horizon: "Dec 2026 · Now",
    status: "live",
    statusLabel: "Shipping Now",
    title: "The Sensory Foundation",
    thesis:
      "Prove deterministic machine perception with zero guesswork — revealing SSR gaps, AI crawler blocks, semantic structure, and shipping SHA-256 verified Fix-Packs without touching your human storefront.",
    deliverables: [
      "Dual-Fetch Engine: Raw HTTP vs. Sandboxed Headless Chromium SSR retention diagnostics",
      "10-check deterministic Agent-Readability & Metadata Integrity audit (zero black-box scoring)",
      "AI Crawler Policy Matrix (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended)",
      "SHA-256 verified Fix-Pack ZIP (llms.txt, Schema.org JSON-LD, robots.txt patch, AI-IDE Fix Prompt)",
      "CI/CD API (POST /api/v1/scan), 5-domain Pro monitoring, Stripe Direct & DE/EU 2026 legal compliance",
    ],
  },
  {
    version: "v1.1",
    horizon: "Q1 2027",
    status: "next",
    statusLabel: "In Development",
    title: "Headless Bridge & Native Remote MCP",
    thesis:
      "Move from passive readability to active agent operability — letting Claude, ChatGPT, Cursor, and Microsoft Copilot call your service directly.",
    deliverables: [
      "3-Pillar Scoring: Perception (SSR/Access) · Structure (Schema/Entities) · Operability (MCP/Actions)",
      "9-File Headless Transformation Kit: tailored mcp-server-starter.ts, /.well-known/mcp.json & Accept: text/markdown middleware",
      "Parsory Native Remote MCP Server (POST /api/mcp) for Pro accounts — run audits & generate kits inside Claude & Cursor",
      "Stack fingerprinting (Next.js, Shopify, WordPress, React SPA) + bounded /pricing & /docs discovery",
    ],
  },
  {
    version: "v1.2",
    horizon: "Q2 2027",
    status: "planned",
    statusLabel: "Planned",
    title: "Generative-UI & Smart-Glasses Buyer Lens",
    thesis:
      "Show founders and developers exactly how ambient AI operating systems render their product to a human buyer — before and after opening the Headless Door.",
    deliverables: [
      "Live Before → After Generative-UI Buyer Card simulator inside every Parsory report",
      "Capability & PotentialAction verification (SearchAction, BuyAction, ReserveAction, WebMCP signals)",
      "Published real-world transformation benchmarks starting with SocialNoob.com",
      "Expanded framework playbooks and automated regression diffs across deploys",
    ],
  },
  {
    version: "v2.0",
    horizon: "H2 2027",
    status: "planned",
    statusLabel: "Planned",
    title: "Managed Headless Edge & Agency Tier",
    thesis:
      "Turn one-time fixes into zero-maintenance agent infrastructure that stays synchronized automatically whenever your site, catalog, or pricing changes.",
    deliverables: [
      "Managed Headless Edge: optional CNAME/rewrite auto-syncing live /llms.txt, Markdown mirror & MCP manifest",
      "Agent Citation & Retrieval Telemetry: see when ClaudeBot, GPTBot, Perplexity & MCP clients read your data",
      "Business & Agency Tier (25+ domains, team API keys, white-label compliance reports, dedicated SLA)",
      "Dedicated multi-region European production cluster for high-throughput continuous auditing",
    ],
  },
  {
    version: "v3.0",
    horizon: "2028",
    status: "vision",
    statusLabel: "North Star",
    title: "The Ambient OS & Agentic Commerce Bridge",
    thesis:
      "\"If my AI agent cannot perceive, operate, and transact with your service, I don't want your service.\" Parsory becomes the universal bridge between existing web applications and smart-glasses / personal-AI commerce.",
    deliverables: [
      "Verified Agent-to-Checkout & Booking action descriptors with cryptographic merchant trust proofs",
      "Cross-ecosystem compatibility packs for OpenAI, Anthropic, Meta, Google & Microsoft ambient interfaces",
      "Open deterministic conformance standard for Agent-Ready Headless Services",
    ],
  },
] as const;

const STATUS_STYLES: Record<RoadmapPhase["status"], string> = {
  live: "border-[#34D399]/35 bg-[#34D399]/10 text-[#34D399]",
  next: "border-[#6A5CFF]/40 bg-[#6A5CFF]/10 text-[#C4BDFF]",
  planned: "border-white/[0.12] bg-white/[0.04] text-[#C9CEDB]",
  vision: "border-[#FF8A3D]/35 bg-[#FF8A3D]/10 text-[#FFB27A]",
};

export default function RoadmapPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16 lg:px-8">
      {/* Header */}
      <header className="max-w-3xl">
        <p className={EYEBROW_CLASS}>Product Roadmap &middot; 2026 &rarr; 2028</p>
        <h1 className="mt-3 font-display text-3xl font-semibold leading-[1.06] tracking-[-0.04em] text-[#F5F6FA] sm:text-5xl">
          Opening the second door to the Agentic OS.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-[#9BA3B3] sm:text-base">
          Parsory never asks you to abandon or rebuild your human website. We build the invisible
          headless layer beside it — transforming existing websites and apps into perceivable,
          operable, and transactable services for Claude, ChatGPT, Microsoft Copilot, and the
          Generative UI era of smart glasses.
        </p>
      </header>

      {/* Guiding Principles Strip */}
      <section
        aria-label="Engineering principles"
        className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.07] sm:grid-cols-3"
      >
        <div className="bg-[#101018] p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#E6E9F5]">
            <Layers aria-hidden="true" className="h-4 w-4 text-[#A9A1FF]" />
            Zero-Disruption Bridge
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#9BA3B3]">
            Keep your existing frontend untouched for humans. Add a clean machine-native layer right
            beside it in minutes.
          </p>
        </div>
        <div className="bg-[#101018] p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#E6E9F5]">
            <ShieldCheck aria-hidden="true" className="h-4 w-4 text-[#34D399]" />
            100% Deterministic
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#9BA3B3]">
            Zero opaque AI guesswork. Every score, DOM diff, SSR gap, and SHA-256 verified artifact
            is reproducible and developer-auditable.
          </p>
        </div>
        <div className="bg-[#101018] p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#E6E9F5]">
            <Radio aria-hidden="true" className="h-4 w-4 text-[#FFB27A]" />
            Shipped in Transparent Stages
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#9BA3B3]">
            Public milestones, continuous dogfooding on parsory.com, and real pilot transformations
            starting with SocialNoob.com.
          </p>
        </div>
      </section>

      {/* Staged Timeline */}
      <ol className="mt-12 space-y-5">
        {ROADMAP_PHASES.map((phase) => (
          <li key={phase.version} className={cn(PANEL_CLASS, "p-6 sm:p-8")}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-semibold text-[#F5F6FA]">
                  {phase.version}
                </span>
                <span aria-hidden="true" className="text-[#444A59]">
                  &middot;
                </span>
                <span className="font-mono text-xs text-[#9BA3B3]">{phase.horizon}</span>
              </div>
              <span
                className={cn(
                  "inline-flex items-center rounded-md border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em]",
                  STATUS_STYLES[phase.status],
                )}
              >
                {phase.statusLabel}
              </span>
            </div>

            <h2 className="mt-4 font-display text-xl font-semibold tracking-[-0.025em] text-[#F5F6FA] sm:text-2xl">
              {phase.title}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#9BA3B3]">{phase.thesis}</p>

            <ul className="mt-5 space-y-2.5 border-t border-white/[0.06] pt-5 text-[13.5px] text-[#C9CEDB]">
              {phase.deliverables.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2
                    aria-hidden="true"
                    className={cn(
                      "mt-0.5 h-4 w-4 shrink-0",
                      phase.status === "live"
                        ? "text-[#34D399]"
                        : phase.status === "next"
                          ? "text-[#A9A1FF]"
                          : "text-[#5F6678]",
                    )}
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      {/* Bottom CTA */}
      <section
        aria-labelledby="roadmap-cta-title"
        className={cn(
          PANEL_CLASS,
          "mt-12 flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8",
        )}
      >
        <div className="max-w-xl">
          <p className={EYEBROW_CLASS}>Start With v1.0 Today</p>
          <h2
            id="roadmap-cta-title"
            className="mt-2 font-display text-xl font-semibold tracking-[-0.02em] text-[#F5F6FA]"
          >
            See how AI agents perceive your site right now.
          </h2>
          <p className="mt-1.5 text-sm text-[#9BA3B3]">
            Run an instant deterministic audit for free — or lock in Early-Adopter pricing before
            v1.1 and v2.0 tiers expand.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <Link href="/" className={cn(PRIMARY_BUTTON, "h-11 px-5 text-sm")}>
            Run free scan
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
          <Link href="/pricing" className={cn(SECONDARY_BUTTON, "h-11 px-5 text-sm")}>
            <Sparkles aria-hidden="true" className="h-4 w-4" />
            View pricing
          </Link>
        </div>
      </section>
    </div>
  );
}
