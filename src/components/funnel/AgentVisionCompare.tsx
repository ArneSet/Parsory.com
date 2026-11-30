"use client";

import { useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { BrandIcon } from "@/components/brand/BrandIcon";
import { SegmentedSlider, type SegmentedOption } from "@/components/ui/SegmentedSlider";
import { cn } from "@/lib/utils/cn";

/*
 * Perception diff: the same /pricing route of a fictional example.app,
 * fetched the way most AI crawlers do (raw HTTP, no JavaScript) and again
 * after a Parsory Fix-Pack ships. Illustrative sample, not a live scan.
 */

type BeforeView = "payload" | "browser";

const BEFORE_OPTIONS: ReadonlyArray<SegmentedOption<BeforeView>> = [
  { value: "payload", label: "Agent payload · 31" },
  { value: "browser", label: "Browser view" },
];

const DANGER = "#F43F5E";
const MINT = "#34D399";

const tag = "text-[#C4A1FF]";
const attr = "text-[#A9A1FF]";
const str = "text-[#FFC48A]";
const text = "text-[#E6E9F5]";
const dim = "text-[#7D8597]";

function ScoreBadge({ value, verdict, color }: { value: number; verdict: string; color: string }) {
  return (
    <span
      className="parsory-tabular inline-flex shrink-0 items-baseline gap-2 rounded-lg border px-2.5 py-1 font-mono"
      style={{ borderColor: `${color}40`, backgroundColor: `${color}0f`, color }}
    >
      <span className="text-sm font-semibold">
        {value}
        <span className="text-[10px] opacity-70">/100</span>
      </span>
      <span className="text-[10px] font-medium uppercase tracking-[0.12em]">{verdict}</span>
    </span>
  );
}

function CodeFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-white/[0.06] bg-[#09090F]">
      <p className="border-b border-white/[0.05] px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597]">
        {title}
      </p>
      <pre className="overflow-x-auto px-3.5 py-3 font-mono text-[11.5px] leading-[1.7] text-[#9BA3B3]">{children}</pre>
    </div>
  );
}

function Finding({ ok, label, detail }: { ok: boolean; label: string; detail: ReactNode }) {
  const Icon = ok ? Check : X;
  return (
    <li className="flex items-start gap-2.5">
      <span
        className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border"
        style={{
          color: ok ? MINT : "#FB7185",
          borderColor: `${ok ? MINT : DANGER}40`,
          backgroundColor: `${ok ? MINT : DANGER}12`,
        }}
      >
        <Icon aria-hidden="true" className="h-3 w-3" strokeWidth={2.75} />
        <span className="sr-only">{ok ? "Pass:" : "Fail:"}</span>
      </span>
      <span className="min-w-0 text-[13px] leading-snug">
        <span className="font-medium text-[#E6E9F5]">{label}</span>
        <span className="mt-0.5 block font-mono text-[11px] text-[#9BA3B3]">{detail}</span>
      </span>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/* Before                                                                     */
/* -------------------------------------------------------------------------- */

function AgentPayload() {
  return (
    <div className="grid gap-5">
      <CodeFrame title="GET /pricing → 200 OK · 0 words in HTML">
        <span className={dim}>$ curl -s https://example.app/pricing</span>
        {"\n"}
        <span className={tag}>&lt;!doctype html&gt;</span>
        {"\n"}
        <span className={tag}>&lt;html</span> <span className={attr}>lang</span>=<span className={str}>&quot;en&quot;</span>
        <span className={tag}>&gt;</span>
        {"\n  "}
        <span className={tag}>&lt;head&gt;</span>
        {"\n    "}
        <span className={tag}>&lt;title&gt;</span>
        <span className={text}>example.app</span>
        <span className={tag}>&lt;/title&gt;</span>
        {"\n    "}
        <span className={tag}>&lt;script</span> <span className={attr}>src</span>=<span className={str}>&quot;/assets/app.4f9c1e.js&quot;</span>{" "}
        <span className={attr}>defer</span>
        <span className={tag}>&gt;&lt;/script&gt;</span>
        {"\n  "}
        <span className={tag}>&lt;/head&gt;</span>
        {"\n  "}
        <span className={tag}>&lt;body&gt;</span>
        {"\n    "}
        <span className="rounded-[4px] bg-[#F43F5E]/[0.12] px-1 text-[#FB7185] ring-1 ring-[#F43F5E]/35">
          &lt;div id=&quot;root&quot;&gt;&lt;/div&gt;
        </span>
        {"\n  "}
        <span className={tag}>&lt;/body&gt;</span>
        {"\n"}
        <span className={tag}>&lt;/html&gt;</span>
      </CodeFrame>
      <ul className="grid gap-3 sm:grid-cols-2">
        <Finding ok={false} label="Client-side render only" detail="0 words of content in raw HTML" />
        <Finding ok={false} label="Crawler blocked" detail="robots.txt → GPTBot · Disallow: /" />
        <Finding ok={false} label="No agent index" detail="/llms.txt → 404 Not Found" />
        <Finding ok={false} label="No structured entities" detail="JSON-LD → none detected" />
      </ul>
    </div>
  );
}

function SkeletonLine({ width, className }: { width: string; className?: string }) {
  return <span aria-hidden="true" className={cn("block h-1.5 rounded-full bg-white/[0.08]", className)} style={{ width }} />;
}

const PLANS = [
  { name: "Starter", price: "$0" },
  { name: "Team", price: "$29" },
  { name: "Scale", price: "$99" },
] as const;

/** What a human gets after Chromium runs the bundle — dark, no glare. */
function BrowserView() {
  return (
    <div className="grid gap-3">
      <div className="overflow-hidden rounded-lg border border-white/[0.06] bg-[#0B0B12]">
        <div className="flex items-center gap-2 border-b border-white/[0.05] px-3.5 py-2">
          <span className="min-w-0 flex-1 truncate rounded-md bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-[#9BA3B3]">
            example.app/pricing
          </span>
          <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597]">Chromium</span>
        </div>
        <div className="px-4 pb-5 pt-4">
          <div className="flex items-center justify-between">
            <span aria-hidden="true" className="h-3 w-14 rounded-[3px] bg-white/[0.12]" />
            <span aria-hidden="true" className="hidden gap-3 sm:flex">
              <SkeletonLine width="2.5rem" />
              <SkeletonLine width="2rem" />
              <SkeletonLine width="2.75rem" />
            </span>
            <span aria-hidden="true" className="h-5 w-16 rounded-md bg-[#E6E9F5]/80" />
          </div>
          <p className="mt-6 font-display text-xl font-semibold tracking-tight text-[#E6E9F5]">Pricing</p>
          <SkeletonLine width="72%" className="mt-2.5" />
          <SkeletonLine width="54%" className="mt-1.5" />
          <div className="mt-5 grid grid-cols-3 gap-2">
            {PLANS.map((plan, index) => (
              <div
                key={plan.name}
                className={cn(
                  "rounded-md border bg-[#101018] p-2.5",
                  index === 1 ? "border-white/[0.16]" : "border-white/[0.06]",
                )}
              >
                <p className="text-[11px] text-[#9BA3B3]">{plan.name}</p>
                <p className="parsory-tabular mt-0.5 text-sm font-semibold text-[#E6E9F5]">{plan.price}</p>
                <SkeletonLine width="80%" className="mt-2" />
                <SkeletonLine width="60%" className="mt-1" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="font-mono text-[11px] text-[#7D8597]">
        Rendered after JavaScript runs: <span className="text-[#C9CEDB]">1,284 words</span> visible to humans,
        none of them in the HTML agents fetch.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* After                                                                      */
/* -------------------------------------------------------------------------- */

function FixedPayload() {
  return (
    <div className="grid gap-5">
      <CodeFrame title="GET /pricing → 200 OK · 1,284 words in HTML">
        <span className={dim}>$ curl -s https://example.app/pricing</span>
        {"\n"}
        <span className={tag}>&lt;!doctype html&gt;</span>
        {"\n"}
        <span className={tag}>&lt;html</span> <span className={attr}>lang</span>=<span className={str}>&quot;en&quot;</span>
        <span className={tag}>&gt;</span>
        {"\n  "}
        <span className={tag}>&lt;head&gt;</span>
        {"\n    "}
        <span className={tag}>&lt;title&gt;</span>
        <span className={text}>Pricing — example.app</span>
        <span className={tag}>&lt;/title&gt;</span>
        {"\n    "}
        <span className={tag}>&lt;link</span> <span className={attr}>rel</span>=<span className={str}>&quot;canonical&quot;</span>{" "}
        <span className={attr}>href</span>=<span className={str}>&quot;/pricing&quot;</span>
        <span className={tag}>&gt;</span>
        {"\n    "}
        <span className={tag}>&lt;script</span> <span className={attr}>type</span>=<span className={str}>&quot;application/ld+json&quot;</span>
        <span className={tag}>&gt;</span>
        <span className={dim}>{"{…}"}</span>
        <span className={tag}>&lt;/script&gt;</span>
        {"\n  "}
        <span className={tag}>&lt;/head&gt;</span>
        {"\n  "}
        <span className={tag}>&lt;body&gt;</span>
        {"\n    "}
        <span className={tag}>&lt;main&gt;&lt;h1&gt;</span>
        <span className={text}>Pricing</span>
        <span className={tag}>&lt;/h1&gt;</span>
        <span className={text}> Plans for teams…</span>
        {"\n"}
        <span className={dim}>{"    …"}</span>
      </CodeFrame>
      <ul className="grid gap-3 sm:grid-cols-2">
        <Finding ok label="Server-rendered copy" detail="1,284 words in raw HTML" />
        <Finding ok label="AI crawlers allowed" detail="robots.txt → GPTBot · Allow: /" />
        <Finding ok label="Agent index live" detail="/llms.txt → 200 OK · 12 links" />
        <Finding ok label="Entities verified" detail="JSON-LD → Organization, Product, Offer" />
      </ul>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

export function AgentVisionCompare() {
  const [beforeView, setBeforeView] = useState<BeforeView>("payload");

  return (
    <section aria-labelledby="perception-diff-heading" className="relative border-t border-white/[0.05]">
      <div className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 lg:py-24">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#8A93A5]">
              <BrandIcon name="perception" className="h-3.5 w-3.5 text-[#A9A1FF]" />
              Perception diff
            </p>
            <h2
              id="perception-diff-heading"
              className="mt-3 font-display text-[1.9rem] font-semibold leading-[1.1] tracking-[-0.035em] text-[#F3F4F8] sm:text-[2.4rem]"
            >
              Your visitors see a product.{" "}
              <span className="text-[#9BA3B3]">AI agents see an empty shell.</span>
            </h2>
          </div>
          <p className="text-[15px] leading-relaxed text-[#9BA3B3] lg:col-span-5">
            The same <code className="font-mono text-[13px] text-[#C9CEDB]">/pricing</code> route, fetched twice:
            once the way most AI crawlers do — raw HTTP, no JavaScript — and once after a Parsory Fix-Pack ships.
          </p>
        </div>

        <div className="mt-10 overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101018]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3 sm:px-5">
            <p className="font-mono text-[12px] text-[#C9CEDB]">
              <span className="text-[#7D8597]">GET</span> https://example.app/pricing
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597]">Illustrative sample</p>
          </div>

          <div className="grid divide-y divide-white/[0.07] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            {/* Before */}
            <div className="min-w-0 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SegmentedSlider
                  options={BEFORE_OPTIONS}
                  value={beforeView}
                  onChange={setBeforeView}
                  ariaLabel="Before: choose what to inspect"
                  layout="row"
                  size="sm"
                />
                <ScoreBadge value={31} verdict="Agent-Blind" color={DANGER} />
              </div>
              {/* Both views share one cell, so toggling never changes the height. */}
              <div className="mt-5 grid">
                <div
                  aria-hidden={beforeView !== "payload"}
                  inert={beforeView !== "payload"}
                  className={cn(
                    "col-start-1 row-start-1 min-w-0 transition-opacity duration-300 motion-reduce:transition-none",
                    beforeView === "payload" ? "opacity-100" : "invisible opacity-0",
                  )}
                >
                  <AgentPayload />
                </div>
                <div
                  aria-hidden={beforeView !== "browser"}
                  inert={beforeView !== "browser"}
                  className={cn(
                    "col-start-1 row-start-1 min-w-0 transition-opacity duration-300 motion-reduce:transition-none",
                    beforeView === "browser" ? "opacity-100" : "invisible opacity-0",
                  )}
                >
                  <BrowserView />
                </div>
              </div>
            </div>

            {/* After */}
            <div className="min-w-0 p-4 sm:p-5">
              <div className="flex min-h-[2.375rem] flex-wrap items-center justify-between gap-3">
                <p className="font-mono text-[12px] font-medium text-[#E6E9F5]">
                  After Fix-Pack <span className="text-[#7D8597]">·</span>{" "}
                  <span className="parsory-tabular" style={{ color: MINT }}>
                    96
                  </span>
                </p>
                <ScoreBadge value={96} verdict="Agent-Ready" color={MINT} />
              </div>
              <div className="mt-5">
                <FixedPayload />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
