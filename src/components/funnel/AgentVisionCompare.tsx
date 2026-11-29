"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import Image from "next/image";
import { ArrowUp, Bot, Check, Eye, Lock, Sparkles, X } from "lucide-react";
import { nextTabIndex } from "@/components/a11y/roving-tabs";
import { ScanFocusButton } from "@/components/scanner/ScanFocusButton";
import { cn } from "@/lib/utils/cn";

/*
 * "Human Web vs. Agentic Web" — the same fictional client-rendered SaaS page
 * (Acme Cloud) seen three ways. Illustrative, not a live scan.
 */

const VIEWS = [
  { id: "human", label: "What Humans See", icon: Eye, score: null },
  {
    id: "agent",
    label: "What AI Agents See Today",
    icon: Bot,
    score: { value: 31, verdict: "Agent-Blind", color: "#F43F5E" },
  },
  {
    id: "fixed",
    label: "With Parsory Fix-Pack",
    icon: Sparkles,
    score: { value: 96, verdict: "Agent-Ready", color: "#34D399" },
  },
] as const;

type ViewId = (typeof VIEWS)[number]["id"];

/* -------------------------------------------------------------------------- */
/* Shared chrome                                                              */
/* -------------------------------------------------------------------------- */

function BrowserFrame({
  address,
  mode,
  modeColor,
  light = false,
  children,
}: {
  address: string;
  mode?: string;
  modeColor?: string;
  light?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-2xl border",
        light ? "border-white/20 bg-[#F5F5FA]" : "border-white/[0.07] bg-[#0D0D17]",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-3 border-b px-4 py-2.5",
          light ? "border-black/[0.06] bg-white" : "border-white/[0.06] bg-white/[0.02]",
        )}
      >
        <span aria-hidden="true" className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF8A3D]/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]/80" />
        </span>
        <span
          className={cn(
            "flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-1 font-mono text-[11px]",
            light ? "bg-black/[0.04] text-[#4B5163]" : "bg-white/[0.04] text-[#9BA3B3]",
          )}
        >
          <Lock aria-hidden="true" className="h-3 w-3 shrink-0" />
          <span className="truncate">{address}</span>
        </span>
        {mode && (
          <span
            className="hidden shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] sm:inline"
            style={{ color: modeColor }}
          >
            {mode}
          </span>
        )}
      </div>
      <div className="flex-1">{children}</div>
    </div>
  );
}

function CodeBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-white/[0.06] bg-[#08080E]">
      <p className="border-b border-white/[0.05] px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9BA3B3]">
        {title}
      </p>
      <pre className="flex-1 overflow-x-auto px-3.5 py-3 font-mono text-[11.5px] leading-[1.65] text-[#9BA3B3]">
        {children}
      </pre>
    </div>
  );
}

function ScoreBadge({ value, verdict, color }: { value: number; verdict: string; color: string }) {
  return (
    <div
      className="flex items-center gap-3 rounded-xl border px-4 py-3"
      style={{ borderColor: `${color}4d`, backgroundColor: `${color}12`, boxShadow: `0 0 30px -12px ${color}` }}
    >
      <p className="parsory-tabular font-mono leading-none" style={{ color }}>
        <span className="text-3xl font-bold">{value}</span>
        <span className="text-sm opacity-75">/100</span>
      </p>
      <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color }}>
        {verdict}
      </p>
    </div>
  );
}

function Finding({ ok, label, detail }: { ok: boolean; label: string; detail: ReactNode }) {
  const Icon = ok ? Check : X;
  return (
    <li className="flex items-start gap-2.5">
      <span
        className={cn(
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
          ok
            ? "border-[#34D399]/35 bg-[#34D399]/10 text-[#34D399]"
            : "border-[#F43F5E]/35 bg-[#F43F5E]/10 text-[#F43F5E]",
        )}
      >
        <Icon aria-hidden="true" className="h-3 w-3" strokeWidth={2.75} />
      </span>
      <span className="min-w-0 text-[13px] leading-snug">
        <span className="font-medium text-[#E6E9F5]">{label}</span>
        <span className="block font-mono text-[11px] text-[#9BA3B3]">{detail}</span>
      </span>
    </li>
  );
}

const tag = "text-[#C79BFA]";
const attr = "text-[#8F84FF]";
const str = "text-[#FFC48A]";

/* -------------------------------------------------------------------------- */
/* The three views                                                            */
/* -------------------------------------------------------------------------- */

function HumanView() {
  return (
    <BrowserFrame address="https://acme-cloud.app" light>
      <div className="px-5 pb-6 pt-4 text-[#1A1B2E] sm:px-8">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-bold">
            <span aria-hidden="true" className="h-5 w-5 rounded-md bg-[linear-gradient(135deg,#6A5CFF,#A855F7)]" />
            Acme Cloud
          </span>
          <span className="hidden gap-5 text-xs text-[#5B6075] sm:flex">
            <span>Product</span>
            <span>Pricing</span>
            <span>Docs</span>
          </span>
          <span className="rounded-lg bg-[#1A1B2E] px-3 py-1.5 text-xs font-semibold text-white">Start free</span>
        </div>

        <div className="mt-7 max-w-lg">
          <span className="inline-flex rounded-full bg-[#6A5CFF]/10 px-2.5 py-1 text-[11px] font-semibold text-[#5546FF]">
            New &middot; AI forecasts are live
          </span>
          <p className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight sm:text-[1.9rem]">
            Analytics your whole team actually trusts.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#5B6075]">
            Real-time dashboards, forecasting and SOC 2-grade security &mdash; live in five minutes.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-lg bg-[linear-gradient(135deg,#5546FF,#8B5CF6)] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_20px_-8px_rgba(106,92,255,0.8)]">
              Start free trial
            </span>
            <span className="rounded-lg border border-black/10 bg-white px-4 py-2 text-xs font-semibold">
              Book a demo
            </span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
          {[
            { plan: "Starter", price: "$0", featured: false },
            { plan: "Pro", price: "$29/mo", featured: true },
            { plan: "Scale", price: "$99/mo", featured: false },
          ].map((tier) => (
            <div
              key={tier.plan}
              className={cn(
                "rounded-xl border bg-white p-3",
                tier.featured ? "border-[#6A5CFF]/50 shadow-[0_10px_24px_-14px_rgba(106,92,255,0.9)]" : "border-black/[0.07]",
              )}
            >
              <p className="text-[11px] font-medium text-[#5B6075]">{tier.plan}</p>
              <p className="mt-1 text-sm font-bold sm:text-base">{tier.price}</p>
            </div>
          ))}
        </div>
      </div>
    </BrowserFrame>
  );
}

function AgentTodayView() {
  return (
    <BrowserFrame address="GET https://acme-cloud.app" mode="Raw HTTP · no JS" modeColor="#F43F5E">
      <div className="grid h-full gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <CodeBlock title="Response body · 0 words of content">
          <span className={tag}>&lt;!DOCTYPE html&gt;</span>
          {"\n"}
          <span className={tag}>&lt;html</span> <span className={attr}>lang</span>=<span className={str}>&quot;en&quot;</span>
          <span className={tag}>&gt;</span>
          {"\n  "}
          <span className={tag}>&lt;head&gt;</span>
          {"\n    "}
          <span className={tag}>&lt;title&gt;</span>
          <span className="text-[#E6E9F5]">Acme Cloud</span>
          <span className={tag}>&lt;/title&gt;</span>
          {"\n    "}
          <span className={tag}>&lt;script</span> <span className={attr}>src</span>=
          <span className={str}>&quot;/assets/app.4f9c1e.js&quot;</span> <span className={attr}>defer</span>
          <span className={tag}>&gt;&lt;/script&gt;</span>
          {"\n  "}
          <span className={tag}>&lt;/head&gt;</span>
          {"\n  "}
          <span className={tag}>&lt;body&gt;</span>
          {"\n    "}
          <span className="rounded bg-[#F43F5E]/15 px-1 text-[#F43F5E] ring-1 ring-[#F43F5E]/40">
            &lt;div id=&quot;root&quot;&gt;&lt;/div&gt;
          </span>
          {"\n  "}
          <span className={tag}>&lt;/body&gt;</span>
          {"\n"}
          <span className={tag}>&lt;/html&gt;</span>
        </CodeBlock>

        <div className="flex flex-col gap-4">
          <ul className="space-y-3">
            <Finding ok={false} label="Content renders client-side only" detail={'Raw HTML holds an empty <div id="root">'} />
            <Finding ok={false} label="Crawler blocked" detail="robots.txt → User-agent: GPTBot · Disallow: /" />
            <Finding ok={false} label="No agent manifest" detail="/llms.txt → 404 Not Found" />
            <Finding ok={false} label="No structured entities" detail="JSON-LD → none detected" />
          </ul>
          <div className="mt-auto">
            <ScoreBadge value={31} verdict="Agent-Blind" color="#F43F5E" />
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}

function FixedView() {
  return (
    <BrowserFrame address="GET https://acme-cloud.app" mode="After Fix-Pack" modeColor="#34D399">
      <div className="grid h-full gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-3">
          <CodeBlock title="schema-org.jsonld">
            {"{\n  "}
            <span className={attr}>&quot;@context&quot;</span>: <span className={str}>&quot;https://schema.org&quot;</span>
            {",\n  "}
            <span className={attr}>&quot;@graph&quot;</span>
            {": [\n    { "}
            <span className={attr}>&quot;@type&quot;</span>: <span className={str}>&quot;Organization&quot;</span>
            {", "}
            <span className={attr}>&quot;name&quot;</span>: <span className={str}>&quot;Acme Cloud&quot;</span>
            {" },\n    { "}
            <span className={attr}>&quot;@type&quot;</span>: <span className={str}>&quot;Product&quot;</span>
            {",\n      "}
            <span className={attr}>&quot;offers&quot;</span>
            {": { "}
            <span className={attr}>&quot;price&quot;</span>: <span className={str}>&quot;29.00&quot;</span>
            {", "}
            <span className={attr}>&quot;priceCurrency&quot;</span>: <span className={str}>&quot;USD&quot;</span>
            {" } }\n  ]\n}"}
          </CodeBlock>
          <CodeBlock title="/llms.txt">
            <span className="text-[#E6E9F5]"># Acme Cloud</span>
            {"\n"}
            <span className="text-[#FF8A3D]">&gt; Real-time product analytics for teams.</span>
            {"\n\n"}
            <span className="text-[#E6E9F5]">## Key pages</span>
            {"\n- "}
            <span className={tag}>[Pricing]</span>(https://acme-cloud.app/pricing)
            {"\n- "}
            <span className={tag}>[API docs]</span>(https://acme-cloud.app/docs/api)
          </CodeBlock>
        </div>

        <div className="flex flex-col gap-4">
          <ul className="space-y-3">
            <Finding ok label="Copy server-rendered" detail="Full text present in raw HTML" />
            <Finding ok label="AI crawlers welcome" detail="robots.txt → GPTBot · Allow: /" />
            <Finding ok label="Agent manifest live" detail="/llms.txt → 200 OK" />
          </ul>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9BA3B3]">Extracted entities</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {["Organization", "Product", "Offer · $29/mo", "FAQPage"].map((entity) => (
                <li
                  key={entity}
                  className="inline-flex items-center gap-1 rounded-full border border-[#34D399]/30 bg-[#34D399]/[0.08] px-2.5 py-1 font-mono text-[11px] text-[#34D399]"
                >
                  <Check aria-hidden="true" className="h-3 w-3" strokeWidth={2.5} />
                  {entity}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-auto">
            <ScoreBadge value={96} verdict="Agent-Ready" color="#34D399" />
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}

const VIEW_CONTENT: Record<ViewId, () => ReactNode> = {
  human: HumanView,
  agent: AgentTodayView,
  fixed: FixedView,
};

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

export function AgentVisionCompare() {
  const baseId = useId();
  const [activeIndex, setActiveIndex] = useState(1);
  const tabId = (index: number) => `${baseId}-tab-${index}`;
  const panelId = (index: number) => `${baseId}-panel-${index}`;

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextTabIndex(event.key, activeIndex, VIEWS.length);
    if (next === null) return;
    event.preventDefault();
    setActiveIndex(next);
    document.getElementById(tabId(next))?.focus();
  };

  return (
    <section
      aria-labelledby={`${baseId}-heading`}
      className="relative isolate overflow-x-clip border-t border-white/[0.05]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(48%_40%_at_18%_20%,rgba(106,92,255,0.12),transparent_70%),radial-gradient(40%_36%_at_85%_70%,rgba(255,138,61,0.08),transparent_70%)]"
      />
      <div className="mx-auto w-full max-w-7xl px-4 py-24 sm:px-6 lg:py-28">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.24em] text-[#A9A1FF]">
              <span aria-hidden="true" className="h-px w-8 bg-gradient-to-r from-transparent to-[#6A5CFF]" />
              Human Web vs. Agentic Web
            </p>
            <h2
              id={`${baseId}-heading`}
              className="mt-3 font-display text-3xl font-bold tracking-[-0.03em] text-[#E6E9F5] sm:text-[2.6rem] sm:leading-[1.08]"
            >
              Your visitors see a product.{" "}
              <span className="text-[#9BA3B3]">AI agents see an empty shell.</span>
            </h2>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-[#9BA3B3]">
              Most sites are built for eyes, not parsers. Flip between the views to see what a
              typical client-rendered landing page hands to answer engines &mdash; and what changes
              once a Parsory Fix-Pack ships.
            </p>
          </div>

          <figure className="parsory-glass parsory-specular rounded-3xl p-2 lg:col-span-7">
            <Image
              src="/brand/art/parsing-architecture.png"
              alt="A website decomposed by Parsory into structured JSON and an llms.txt manifest"
              width={886}
              height={216}
              sizes="(min-width: 1024px) 680px, 100vw"
              className="h-auto w-full rounded-2xl"
            />
            <figcaption className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3 pb-2 pt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9BA3B3]">
              <span>Digital web</span>
              <span aria-hidden="true" className="text-[#9BA3B3]/50">&rarr;</span>
              <span className="text-[#C79BFA]">Parsory</span>
              <span aria-hidden="true" className="text-[#9BA3B3]/50">&rarr;</span>
              <span className="text-[#FFB27A]">Machine-readable understanding</span>
            </figcaption>
          </figure>
        </div>

        <div className="parsory-glass-strong parsory-specular mt-14 rounded-3xl p-2 sm:p-3">
          <div
            role="tablist"
            aria-label="Compare what humans and AI agents perceive"
            onKeyDown={onTabKeyDown}
            className="grid gap-1.5 rounded-2xl border border-white/[0.05] bg-[rgba(8,8,14,0.7)] p-1.5 md:grid-cols-3"
          >
            {VIEWS.map((view, index) => {
              const selected = index === activeIndex;
              const Icon = view.icon;
              return (
                <button
                  key={view.id}
                  id={tabId(index)}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={panelId(index)}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveIndex(index)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[#A855F7]/70",
                    selected
                      ? "bg-[linear-gradient(180deg,#24213F_0%,#1A182F_100%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_0_1px_rgba(106,92,255,0.45)]"
                      : "text-[#9BA3B3] hover:bg-white/[0.04] hover:text-[#E6E9F5]",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span className="truncate">{view.label}</span>
                  </span>
                  {view.score && (
                    <span
                      className="parsory-tabular shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-bold"
                      style={{
                        color: view.score.color,
                        borderColor: `${view.score.color}55`,
                        backgroundColor: `${view.score.color}14`,
                      }}
                    >
                      {view.score.value}/100
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/*
            Desktop: all panels share one grid cell so switching never shifts
            layout. Below lg the views stack vertically, so inactive panels
            leave the flow and each view keeps its natural height.
          */}
          <div className="mt-2 grid sm:mt-3">
            {VIEWS.map((view, index) => {
              const selected = index === activeIndex;
              const Content = VIEW_CONTENT[view.id];
              return (
                <div
                  key={view.id}
                  id={panelId(index)}
                  role="tabpanel"
                  aria-labelledby={tabId(index)}
                  className={cn(
                    "col-start-1 row-start-1 transition-opacity duration-300 motion-reduce:transition-none",
                    selected ? "visible opacity-100" : "invisible opacity-0 max-lg:hidden",
                  )}
                >
                  <Content />
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-5 py-4 sm:flex-row">
          <p className="text-center text-sm text-[#9BA3B3] sm:text-left">
            Illustrative example. Your own site gets a deterministic, line-by-line report.
          </p>
          <ScanFocusButton className="group inline-flex shrink-0 items-center gap-2 rounded-xl bg-[linear-gradient(135deg,#5546FF_0%,#6A5CFF_40%,#A855F7_100%)] px-4 py-2.5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_26px_-12px_rgba(106,92,255,0.95)] outline-none transition-[filter,box-shadow] duration-300 hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B12]">
            See what agents see on your site
            <ArrowUp aria-hidden="true" className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5" />
          </ScanFocusButton>
        </div>
      </div>
    </section>
  );
}
