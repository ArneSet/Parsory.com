"use client";

import { useId, useMemo, useState } from "react";
import { Code2 } from "lucide-react";
import { CopyButton } from "@/components/ui/CopyButton";
import { HairlineTabs, hairlineTabIds } from "@/components/ui/HairlineTabs";
import { HighlightedCode } from "@/components/ui/HighlightedCode";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { tokenize } from "@/components/ui/syntax";
import { cn } from "@/lib/utils/cn";
import type { MachineOutputJson } from "@/types/scan";
import { AgentDigest } from "./AgentDigest";
import { digestOutline, digestToMarkdown } from "./report-model";

type OutputTab = "digest" | "llms" | "json";

const TABS = [
  { id: "digest", label: "Agent Digest" },
  { id: "llms", label: "llms.txt" },
  { id: "json", label: "Raw JSON" },
] as const satisfies ReadonlyArray<{ id: OutputTab; label: string }>;

interface MachineOutputTabsProps {
  machineOutputJson: MachineOutputJson | null;
  generatedLlmsTxt: string | null;
  className?: string;
}

/**
 * What Parsory hands to agents, three ways: a readable Agent Digest (what an
 * LLM actually reads), the generated llms.txt and the raw JSON, each with
 * one-click copy.
 */
export function MachineOutputTabs({ machineOutputJson, generatedLlmsTxt, className }: MachineOutputTabsProps) {
  const idBase = useId();
  const [tab, setTab] = useState<OutputTab>("digest");

  const sources = useMemo(
    () => ({
      digest: machineOutputJson ? digestToMarkdown(machineOutputJson) : "",
      llms: generatedLlmsTxt || "# llms.txt not generated",
      json: machineOutputJson ? JSON.stringify(machineOutputJson, null, 2) : "{}",
    }),
    [machineOutputJson, generatedLlmsTxt],
  );
  const highlighted = useMemo(
    () => ({ llms: tokenize(sources.llms, "markdown"), json: tokenize(sources.json, "json") }),
    [sources],
  );
  const bytes = useMemo(() => {
    const encoder = new TextEncoder();
    return { llms: encoder.encode(sources.llms).length, json: encoder.encode(sources.json).length };
  }, [sources]);

  const ids = hairlineTabIds(idBase, tab);
  const label = TABS.find((item) => item.id === tab)?.label ?? "Output";
  const outline = digestOutline(machineOutputJson?.headings);

  return (
    <section aria-labelledby="machine-output-title" className={cn(PANEL_CLASS, "flex min-w-0 flex-col p-5", className)}>
      <PanelHeader
        titleId="machine-output-title"
        as="h3"
        icon={<Code2 className="h-4 w-4 text-[#9BA3B3]" />}
        title="Machine-readable output"
        description="What Parsory hands to agents for this page"
        actions={<CopyButton text={sources[tab]} ariaLabel={`Copy ${label}`} />}
      />

      <HairlineTabs tabs={TABS} value={tab} onChange={setTab} idBase={idBase} ariaLabel="Output format" className="mt-4" />

      <div role="tabpanel" id={ids.panel} aria-labelledby={ids.tab} className="min-w-0">
        {tab === "digest" ? (
          <div className="pt-5">
            <AgentDigest output={machineOutputJson} />
            <p className="parsory-tabular mt-5 border-t border-white/[0.06] pt-3 font-mono text-[10px] text-[#7D8597]">
              {outline.length} headings &middot; {machineOutputJson?.keyLinks?.length ?? 0} links &middot;{" "}
              {machineOutputJson?.schemaTypes?.length ?? 0} schema types
            </p>
          </div>
        ) : (
          <div className="mt-4 min-w-0 overflow-hidden rounded-xl border border-white/[0.06] bg-[#0B0B12] [--code-bg:#0B0B12]">
            <pre
              tabIndex={0}
              aria-label={`${label} output`}
              className="max-h-[22rem] overflow-auto py-3 pr-4 font-mono text-[12px] leading-[1.7] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/70"
            >
              <HighlightedCode
                code={sources[tab]}
                language={tab === "json" ? "json" : "markdown"}
                lineNumbers
                lines={highlighted[tab]}
              />
            </pre>
            <div className="parsory-tabular flex items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-2 font-mono text-[10px] text-[#7D8597]">
              <span>{tab === "json" ? "application/json" : "text/markdown"}</span>
              <span>
                {highlighted[tab].length.toLocaleString("en-US")} lines &middot; {bytes[tab].toLocaleString("en-US")} bytes
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
