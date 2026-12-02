import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { renderParsoryBadgeSvg } from "@/lib/scanner/badge";
import { getPublicAppOrigin } from "@/lib/utils/public-origin";
import { FixPackInspector } from "./FixPackInspector";

/*
 * Architectural feature grid: open negative space divided by 1px hairlines
 * into asymmetric cells — scoring (5/12), remediation (7/12), automation
 * (12/12). No outer card: the hairlines are the structure. Every visual is
 * real product output, not a mock-up.
 */

/* The analyzer's 10 checks and their weights (sum = 100). */
const CHECK_WEIGHTS = [
  { label: "SSR content retention", points: 14 },
  { label: "AI crawler access", points: 12 },
  { label: "Agent index (/llms.txt)", points: 12 },
  { label: "Schema.org JSON-LD", points: 12 },
  { label: "HTTP access & TTFB", points: 10 },
  { label: "Title, canonical & OpenGraph", points: 10 },
  { label: "Semantic landmarks vs. divs", points: 10 },
  { label: "Heading outline (H1–H3)", points: 7 },
  { label: "Signal density & token budget", points: 7 },
  { label: "Sitemap, MCP & Markdown", points: 6 },
] as const;

const MAX_WEIGHT = 14;

function ciRequest(origin: string): string {
  return `curl -X POST ${origin}/api/v1/scan \\
  -H "Authorization: Bearer $PARSORY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://example.app"}'`;
}

function badgeMarkdown(origin: string): string {
  return `[![Parsory](${origin}/api/badge/example.app)](${origin}/domain/example.app)`;
}

/** Illustrative badge rendered by the real badge renderer (never a live, failing domain). */
const BADGE_PREVIEW_SRC = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  renderParsoryBadgeSvg({ domain: "example.app", score: 94 }),
)}`;

function CellHeader({ index, kicker, title, children }: { index: string; kicker: string; title: string; children: ReactNode }) {
  return (
    <div>
      <p className="flex items-center gap-2 text-[13px] font-medium text-[#8A93A5]">
        <span className="font-mono text-xs tabular-nums text-[#5F6678]">{index}</span>
        {kicker}
      </p>
      <h3 className="mt-3 text-[1.25rem] font-semibold tracking-[-0.015em] text-[#F5F6FA]">{title}</h3>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-[#9BA3B3]">{children}</p>
    </div>
  );
}

function ScoringTable() {
  return (
    <div className="mt-7">
      <div className="flex justify-between border-b border-white/[0.07] pb-2.5 text-[13px] font-medium text-[#8A93A5]">
        <span>Check</span>
        <span>Points</span>
      </div>
      <ul className="divide-y divide-white/[0.05]">
        {CHECK_WEIGHTS.map((check) => (
          <li key={check.label} className="grid grid-cols-[minmax(0,1fr)_4.5rem_1.75rem] items-center gap-3 py-2.5">
            <span className="truncate text-[14px] text-[#C9CEDB]">{check.label}</span>
            <span aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
              <span className="block h-full rounded-full bg-[#C9CEDB]/60" style={{ width: `${(check.points / MAX_WEIGHT) * 100}%` }} />
            </span>
            <span className="text-right font-mono text-[13px] tabular-nums text-[#E6E9F5]">{check.points}</span>
          </li>
        ))}
      </ul>
      <div className="mt-1 flex justify-between border-t border-white/[0.08] pt-3 text-[13px]">
        <span className="text-[#7D8597]">Same input, same score</span>
        <span className="font-mono tabular-nums text-[#F5F6FA]">Σ 100</span>
      </div>
    </div>
  );
}

export function ValueBento() {
  // Server Component: the runtime origin is read here, never in client code.
  const origin = getPublicAppOrigin();
  return (
    <section aria-labelledby="value-grid-heading" className="relative border-t border-white/[0.07]">
      <div className="mx-auto w-full max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
        <div className="max-w-2xl">
          <h2
            id="value-grid-heading"
            className="text-balance font-display text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F5F6FA] sm:text-5xl"
          >
            Built for engineers auditing agent visibility.
          </h2>
          <p className="mt-4 text-[16px] leading-relaxed text-[#9BA3B3]">
            One Playwright Chromium pipeline, ten weighted checks and a reproducible 0–100 score: in the report, in
            the Fix-Pack and in your CI.
          </p>
        </div>

        <div className="mt-14 grid border-t border-white/[0.07] lg:grid-cols-12">
          {/* 01 — Scoring */}
          <article className="border-b border-white/[0.07] py-10 lg:col-span-5 lg:border-b-0 lg:border-r lg:pr-12">
            <CellHeader index="01" kicker="Scoring" title="A 10-check scoring engine">
              Every point of the 0–100 score maps to a named check across raw HTTP, the hydrated DOM, robots.txt and
              Schema.org.
            </CellHeader>
            <ScoringTable />
          </article>

          {/* 02 — Remediation */}
          <article className="min-w-0 border-b border-white/[0.07] py-10 lg:col-span-7 lg:border-b-0 lg:pl-12">
            <CellHeader index="02" kicker="Remediation" title="The Fix-Pack, file by file">
              Each report generates four drop-in files for the failing checks. Inspect them before you download the
              ZIP.
            </CellHeader>
            <div className="mt-7">
              <FixPackInspector />
            </div>
          </article>

          {/* 03 — Automation */}
          <article className="grid gap-10 py-10 lg:col-span-12 lg:grid-cols-12 lg:border-t lg:border-white/[0.07]">
            <div className="min-w-0 lg:col-span-7">
              <CellHeader index="03" kicker="Automation" title="A CI/CD gate and a live badge">
                Queue scans from your pipeline with an API key, fail the build below a threshold, and publish the score
                where your users look.
              </CellHeader>
              <CodeBlock className="mt-7" label="ci · POST /api/v1/scan" language="shell" code={ciRequest(origin)} />
            </div>
            <div className="flex min-w-0 flex-col justify-end gap-5 lg:col-span-5">
              <figure>
                <figcaption className="text-[13px] text-[#8A93A5]">Badge preview, illustrative</figcaption>
                {/* Static data-URI SVG from the real badge renderer; next/image adds nothing here. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={BADGE_PREVIEW_SRC}
                  alt="Parsory badge: example.app, 94/100 Agent-Ready"
                  width={238}
                  height={28}
                  className="mt-3 h-7 w-auto max-w-full"
                />
              </figure>
              <CodeBlock label="README.md · badge embed" language="markdown" code={badgeMarkdown(origin)} />
              <Link
                href="/api-docs"
                className="group inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md text-[14px] font-medium text-[#C9CEDB] outline-none transition-colors duration-150 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
              >
                Read the API docs
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
