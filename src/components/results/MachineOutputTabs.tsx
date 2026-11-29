"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { Code2 } from "lucide-react";
import { nextTabIndex } from "@/components/a11y/roving-tabs";
import { CopyButton } from "@/components/ui/CopyButton";
import { HighlightedCode } from "@/components/ui/HighlightedCode";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { tokenize } from "@/components/ui/syntax";
import { cn } from "@/lib/utils/cn";
import type { MachineOutputJson } from "@/types/scan";

interface MachineOutputTabsProps {
  machineOutputJson: MachineOutputJson | null;
  generatedLlmsTxt: string | null;
}

const TABS = [
  { id: "json", label: "JSON", mime: "application/json", language: "json" },
  { id: "llms", label: "llms.txt", mime: "text/markdown", language: "markdown" },
] as const;

/** Segmented JSON / llms.txt viewer with line numbers, highlighting and 1-click copy. */
export function MachineOutputTabs({ machineOutputJson, generatedLlmsTxt }: MachineOutputTabsProps) {
  const baseId = useId();
  const [activeIndex, setActiveIndex] = useState(0);

  const sources = useMemo(
    () => [
      machineOutputJson ? JSON.stringify(machineOutputJson, null, 2) : "{}",
      generatedLlmsTxt || "# llms.txt not generated",
    ],
    [machineOutputJson, generatedLlmsTxt],
  );
  const tokenized = useMemo(
    () => [tokenize(sources[0] ?? "", "json"), tokenize(sources[1] ?? "", "markdown")],
    [sources],
  );
  const byteSizes = useMemo(() => {
    const encoder = new TextEncoder();
    return sources.map((source) => encoder.encode(source).length);
  }, [sources]);

  const tab = TABS[activeIndex] ?? TABS[0];
  const content = sources[activeIndex] ?? "";
  const lines = tokenized[activeIndex] ?? [];
  const bytes = byteSizes[activeIndex] ?? 0;
  const tabId = (index: number) => `${baseId}-tab-${index}`;
  const panelId = `${baseId}-panel`;

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextTabIndex(event.key, activeIndex, TABS.length);
    if (next === null) return;
    event.preventDefault();
    setActiveIndex(next);
    document.getElementById(tabId(next))?.focus();
  };

  return (
    <section aria-labelledby="machine-output-title" className={cn(PANEL_CLASS, "flex min-w-0 flex-col p-5")}>
      <PanelHeader
        titleId="machine-output-title"
        as="h3"
        icon={<Code2 className="h-4 w-4 text-[#C4A1FF]" />}
        title="Machine-Readable Output"
        description="What Parsory hands to agents for this page"
        actions={
          <>
            <div
              role="tablist"
              aria-label="Output format"
              onKeyDown={onTabKeyDown}
              className="inline-flex rounded-xl border border-white/[0.08] bg-[#0B0B12]/80 p-0.5"
            >
              {TABS.map((item, index) => {
                const selected = index === activeIndex;
                return (
                  <button
                    key={item.id}
                    id={tabId(index)}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={selected ? panelId : undefined}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveIndex(index)}
                    className={cn(
                      "rounded-[10px] px-3 py-1 font-mono text-xs font-medium outline-none transition-[background-color,color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-[#A855F7]/70",
                      selected
                        ? "bg-[#6A5CFF] text-white shadow-[0_0_18px_-4px_rgba(106,92,255,0.9),inset_0_1px_0_rgba(255,255,255,0.25)]"
                        : "text-[#9BA3B3] hover:text-[#E6E9F5]",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <CopyButton text={content} ariaLabel={`Copy ${tab.label} output`} />
          </>
        }
      />

      <div
        role="tabpanel"
        id={panelId}
        aria-labelledby={tabId(activeIndex)}
        className="mt-4 min-w-0 overflow-hidden rounded-2xl border border-white/[0.07] bg-[#09090F]"
      >
        <pre
          tabIndex={0}
          aria-label={`${tab.label} output`}
          className="max-h-[20rem] overflow-auto py-3 pr-4 font-mono text-[12px] leading-[1.7] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#A855F7]/60"
        >
          <HighlightedCode code={content} language={tab.language} lineNumbers lines={lines} />
        </pre>
        <div className="parsory-tabular flex items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-2 font-mono text-[10px] text-[#9BA3B3]">
          <span>{tab.mime}</span>
          <span>
            {lines.length.toLocaleString("en-US")} lines &middot; {bytes.toLocaleString("en-US")} bytes
          </span>
        </div>
      </div>
    </section>
  );
}
