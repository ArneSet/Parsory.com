"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { nextTabIndex } from "@/components/a11y/roving-tabs";
import { HighlightedCode } from "@/components/ui/HighlightedCode";
import { InlineCopy } from "@/components/ui/InlineCopy";
import { tokenize, type CodeLanguage } from "@/components/ui/syntax";
import { cn } from "@/lib/utils/cn";

/*
 * The four files every Fix-Pack ZIP ships, abridged, in the exact formats
 * src/lib/scanner/fix-pack.ts and the analyzer generate — for a fictional
 * example.app.
 */
const FILES: ReadonlyArray<{ name: string; note: string; language: CodeLanguage; code: string }> = [
  {
    name: "llms.txt",
    note: "Deploy to `/public/llms.txt`",
    language: "markdown",
    code: `# Pricing — example.app

> Plans for teams of every size, with usage-based limits and an API.

## Overview
- Canonical URL: https://example.app/pricing
- Detected Schema.org Types: Organization, Product, Offer

## Core Pages & Signals
- [Pricing](https://example.app/pricing)
- [Docs](https://example.app/docs)
- [API reference](https://example.app/docs/api)`,
  },
  {
    name: "schema-org.jsonld",
    note: "Paste into `<head>` as `application/ld+json`",
    language: "json",
    code: `{
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "name": "example.app", "url": "https://example.app" },
    { "@type": "WebSite", "url": "https://example.app" },
    { "@type": "WebPage", "url": "https://example.app/pricing", "name": "Pricing" }
  ]
}`,
  },
  {
    name: "robots-ai-patch.txt",
    note: "Merge into `/robots.txt`",
    language: "shell",
    code: `# Parsory AI-Agent Friendly robots.txt Patch for example.app
User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

Sitemap: https://example.app/sitemap.xml`,
  },
  {
    name: "AI_IDE_FIX_PROMPT.md",
    note: "Paste into your AI IDE",
    language: "markdown",
    code: `# Parsory AI-IDE Fix Prompt for example.app

## Actionable Fixes Required

### 1. [FAIL] SSR Content Availability (2/14 pts)
- **Finding**: 17% of the rendered text exists in raw HTML.
- **Required Fix**: Server-render /pricing (SSR or static export).

### 2. [FAIL] Agent Manifest (/llms.txt) (0/12 pts)
- **Required Fix**: Deploy the generated llms.txt to /public.`,
  },
];

/** File tabs + a syntax-highlighted preview of each generated Fix-Pack file. */
export function FixPackInspector() {
  const baseId = useId();
  const [activeIndex, setActiveIndex] = useState(0);
  const file = FILES[activeIndex] ?? FILES[0];
  const lines = useMemo(() => (file ? tokenize(file.code, file.language) : []), [file]);
  const tabId = (index: number) => `${baseId}-tab-${index}`;
  const panelId = `${baseId}-panel`;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextTabIndex(event.key, activeIndex, FILES.length);
    if (next === null) return;
    event.preventDefault();
    setActiveIndex(next);
    document.getElementById(tabId(next))?.focus();
  };

  if (!file) return null;

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-white/[0.06] bg-[#0B0B12] [--code-bg:#0B0B12]">
      <div
        role="tablist"
        aria-label="Fix-Pack files"
        onKeyDown={onKeyDown}
        className="flex overflow-x-auto border-b border-white/[0.06]"
      >
        {FILES.map((item, index) => {
          const selected = index === activeIndex;
          return (
            <button
              key={item.name}
              id={tabId(index)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveIndex(index)}
              className={cn(
                "relative min-h-11 shrink-0 whitespace-nowrap px-3.5 font-mono text-[12px] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80 sm:min-h-10",
                selected ? "text-[#F5F6FA]" : "text-[#7D8597] hover:text-[#C9CEDB]",
              )}
            >
              {item.name}
              {selected && (
                <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-px bg-[#F5F6FA]" />
              )}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(activeIndex)}>
        <pre
          tabIndex={0}
          aria-label={`${file.name} preview`}
          className="h-[16.5rem] overflow-auto py-3 font-mono text-[12px] leading-[1.7] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/60"
        >
          <HighlightedCode code={file.code} language={file.language} lines={lines} lineNumbers />
        </pre>
        <p className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-2.5 text-xs text-[#7D8597]">
          <span className="truncate">
            <InlineCopy text={file.note} codeClassName="text-[#9BA3B3]" />
          </span>
          <span className="shrink-0">
            <span className="font-mono tabular-nums">{lines.length}</span> lines
          </span>
        </p>
      </div>
    </div>
  );
}
