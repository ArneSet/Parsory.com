"use client";

import { useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { SegmentedSlider, type SegmentedOption } from "@/components/ui/SegmentedSlider";
import { cn } from "@/lib/utils/cn";

/*
 * Perception diff: the same /pricing route of a fictional example.app,
 * fetched the way most AI crawlers do (raw HTTP, no JavaScript) and again
 * after a Parsory Fix-Pack ships. Illustrative sample, not a live scan.
 */

type BeforeView = "payload" | "browser";

const BEFORE_OPTIONS: ReadonlyArray<SegmentedOption<BeforeView>> = [
  { value: "payload", label: "Agent payload" },
  { value: "browser", label: "Browser view" },
];

const MINT = "#34D399";

const tag = "text-[#C4A1FF]";
const attr = "text-[#A9A1FF]";
const str = "text-[#FFC48A]";
const text = "text-[#E6E9F5]";
const dim = "text-[#7D8597]";

function ScoreReadout({ value, verdict, color }: { value: number; verdict: string; color: string }) {
  return (
    <p className="flex shrink-0 items-baseline gap-2">
      <span className="font-mono text-lg font-semibold tabular-nums" style={{ color }}>
        {value}
        <span className="text-xs font-normal text-[#7D8597]">/100</span>
      </span>
      <span className="text-[13px] font-medium" style={{ color }}>
        {verdict}
      </span>
    </p>
  );
}

/** Code well: background only, no border (the column hairlines are the frame). */
function CodeWell({ caption, children }: { caption: ReactNode; children: ReactNode }) {
  return (
    <figure className="min-w-0 overflow-hidden rounded-lg bg-white/[0.025]">
      <figcaption className="border-b border-white/[0.05] px-4 py-2.5 text-xs text-[#8A93A5]">{caption}</figcaption>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[12px] leading-[1.7] text-[#9BA3B3]">{children}</pre>
    </figure>
  );
}

function Finding({ ok, label, detail }: { ok: boolean; label: string; detail: ReactNode }) {
  const Icon = ok ? Check : X;
  return (
    <li className="flex items-start gap-2.5">
      <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.5} style={{ color: ok ? MINT : "#FB7185" }} />
      <span className="sr-only">{ok ? "Pass:" : "Fail:"}</span>
      <span className="min-w-0 text-[14px] leading-snug">
        <span className="font-medium text-[#E6E9F5]">{label}</span>
        <span className="mt-0.5 block text-[13px] text-[#9BA3B3]">{detail}</span>
      </span>
    </li>
  );
}

const Code = ({ children }: { children: ReactNode }) => <code className="font-mono text-[12px] text-[#C9CEDB]">{children}</code>;

/* -------------------------------------------------------------------------- */
/* Before                                                                     */
/* -------------------------------------------------------------------------- */

function AgentPayload() {
  return (
    <div className="grid gap-6">
      <CodeWell
        caption={
          <>
            <Code>GET /pricing</Code> returns 200 OK with <span className="font-mono tabular-nums">0</span> words in the HTML
          </>
        }
      >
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
        <span className="rounded-[4px] bg-[#F43F5E]/[0.12] px-1 text-[#FB7185]">&lt;div id=&quot;root&quot;&gt;&lt;/div&gt;</span>
        {"\n  "}
        <span className={tag}>&lt;/body&gt;</span>
        {"\n"}
        <span className={tag}>&lt;/html&gt;</span>
      </CodeWell>
      <ul className="grid gap-4 sm:grid-cols-2">
        <Finding ok={false} label="Client-side render only" detail="No content words in the raw HTML" />
        <Finding ok={false} label="Crawler blocked" detail={<>robots.txt disallows <Code>GPTBot</Code></>} />
        <Finding ok={false} label="No agent index" detail={<><Code>/llms.txt</Code> returns 404</>} />
        <Finding ok={false} label="No structured entities" detail="No JSON-LD detected" />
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

/** What a human gets after Chromium runs the bundle. */
function BrowserView() {
  return (
    <div className="grid gap-4">
      <figure className="overflow-hidden rounded-lg bg-white/[0.025]">
        <figcaption className="flex items-center gap-3 border-b border-white/[0.05] px-4 py-2.5">
          <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-[#9BA3B3]">example.app/pricing</span>
          <span className="shrink-0 text-xs text-[#7D8597]">Rendered in Chromium</span>
        </figcaption>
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
          <p className="mt-6 text-xl font-semibold tracking-tight text-[#E6E9F5]">Pricing</p>
          <SkeletonLine width="72%" className="mt-2.5" />
          <SkeletonLine width="54%" className="mt-1.5" />
          <div className="mt-5 grid grid-cols-3 gap-2">
            {PLANS.map((plan, index) => (
              <div key={plan.name} className={cn("rounded-md p-2.5", index === 1 ? "bg-white/[0.07]" : "bg-white/[0.035]")}>
                <p className="text-[11px] text-[#9BA3B3]">{plan.name}</p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#E6E9F5]">{plan.price}</p>
                <SkeletonLine width="80%" className="mt-2" />
                <SkeletonLine width="60%" className="mt-1" />
              </div>
            ))}
          </div>
        </div>
      </figure>
      <p className="text-[13px] leading-relaxed text-[#9BA3B3]">
        After JavaScript runs, <span className="font-mono tabular-nums text-[#C9CEDB]">1,284</span> words are visible to
        people. None of them are in the HTML that agents fetch.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* After                                                                      */
/* -------------------------------------------------------------------------- */

function FixedPayload() {
  return (
    <div className="grid gap-6">
      <CodeWell
        caption={
          <>
            <Code>GET /pricing</Code> returns 200 OK with <span className="font-mono tabular-nums">1,284</span> words in the
            HTML
          </>
        }
      >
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
      </CodeWell>
      <ul className="grid gap-4 sm:grid-cols-2">
        <Finding ok label="Server-rendered copy" detail="1,284 words in the raw HTML" />
        <Finding ok label="AI crawlers allowed" detail={<>robots.txt allows <Code>GPTBot</Code></>} />
        <Finding ok label="Agent index live" detail={<><Code>/llms.txt</Code> returns 200 with 12 links</>} />
        <Finding ok label="Entities verified" detail="Organization, Product and Offer in JSON-LD" />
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
    <section aria-labelledby="perception-diff-heading" className="relative border-t border-white/[0.07]">
      <div className="mx-auto w-full max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <h2
            id="perception-diff-heading"
            className="text-balance font-display text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F5F6FA] sm:text-5xl lg:col-span-7"
          >
            Your visitors see a product. AI agents see an empty shell.
          </h2>
          <p className="text-pretty text-[16px] leading-relaxed text-[#9BA3B3] lg:col-span-5">
            The same <Code>/pricing</Code> route, fetched twice: once the way most AI crawlers do, raw HTTP without
            JavaScript, and once after a Parsory Fix-Pack ships.
          </p>
        </div>

        <div className="mt-14 border-t border-white/[0.07]">
          <div className="flex flex-wrap items-center justify-between gap-2 py-4">
            <p className="font-mono text-[13px] text-[#C9CEDB]">
              <span className="text-[#7D8597]">GET</span> https://example.app/pricing
            </p>
            <p className="text-xs text-[#7D8597]">Illustrative sample</p>
          </div>

          <div className="grid border-t border-white/[0.07] lg:grid-cols-2">
            {/* Before */}
            <div className="min-w-0 py-8 lg:pr-10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SegmentedSlider
                  options={BEFORE_OPTIONS}
                  value={beforeView}
                  onChange={setBeforeView}
                  ariaLabel="Before: choose what to inspect"
                  layout="row"
                  size="sm"
                  layoutId="parsoryPerceptionDiffSlider"
                />
                <ScoreReadout value={31} verdict="Agent-Blind" color="#FB7185" />
              </div>
              {/* Both views share one cell, so toggling never changes the height. */}
              <div className="mt-6 grid">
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
            <div className="min-w-0 border-t border-white/[0.07] py-8 lg:border-l lg:border-t-0 lg:pl-10">
              <div className="flex min-h-11 flex-wrap items-center justify-between gap-3 sm:min-h-9">
                <p className="text-[14px] font-medium text-[#E6E9F5]">After the Fix-Pack</p>
                <ScoreReadout value={96} verdict="Agent-Ready" color={MINT} />
              </div>
              <div className="mt-6">
                <FixedPayload />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
