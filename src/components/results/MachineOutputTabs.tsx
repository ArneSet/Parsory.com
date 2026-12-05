"use client";

import { useId, useMemo, useState } from "react";
import { Code2, FileArchive, Lock, ShieldCheck } from "lucide-react";
import { PRIMARY_BUTTON, GHOST_BUTTON } from "@/components/ui/buttons";
import { CopyButton } from "@/components/ui/CopyButton";
import { HairlineTabs, hairlineTabIds } from "@/components/ui/HairlineTabs";
import { HighlightedCode } from "@/components/ui/HighlightedCode";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { tokenize } from "@/components/ui/syntax";
import { cn } from "@/lib/utils/cn";
import type { MachineOutputJson, PaidTier, ReportAccessState } from "@/types/scan";
import { AgentDigest } from "./AgentDigest";
import { FIX_PACK_FILES } from "./fix-pack";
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
  reportAccess?: ReportAccessState;
  onUnlock?: (tier: PaidTier) => void;
  className?: string;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

/**
 * What Parsory hands to agents, three ways: a readable Agent Digest (what an
 * LLM actually reads), the generated llms.txt and the raw JSON.
 * Respects server-side Trust-Then-Lock redaction: locked reports show a real
 * 5-line llms.txt preview + the Headless Kit file manifest, with no copy
 * action anywhere, until the report is unlocked.
 */
export function MachineOutputTabs({
  machineOutputJson,
  generatedLlmsTxt,
  reportAccess,
  onUnlock,
  className,
}: MachineOutputTabsProps) {
  const idBase = useId();
  const [tab, setTab] = useState<OutputTab>("digest");
  const isLocked = reportAccess ? !reportAccess.unlocked : false;

  const sources = useMemo(
    () => ({
      digest: machineOutputJson ? digestToMarkdown(machineOutputJson) : "",
      llms: generatedLlmsTxt || "# llms.txt not generated",
      json: machineOutputJson ? JSON.stringify(machineOutputJson, null, 2) : "{}",
    }),
    [machineOutputJson, generatedLlmsTxt],
  );
  const highlighted = useMemo(
    () => ({
      llms: tokenize(sources.llms, "markdown"),
      json: isLocked ? [] : tokenize(sources.json, "json"),
    }),
    [sources, isLocked],
  );
  const bytes = useMemo(() => {
    const encoder = new TextEncoder();
    return {
      llms: reportAccess?.llmsTotalBytes ?? encoder.encode(sources.llms).length,
      json: encoder.encode(sources.json).length,
    };
  }, [sources, reportAccess]);

  const ids = hairlineTabIds(idBase, tab);
  const label = TABS.find((item) => item.id === tab)?.label ?? "Output";
  const outline = digestOutline(machineOutputJson?.headings);
  const manifest = reportAccess?.kitManifest ?? [];
  const kitFileCount = manifest.length || FIX_PACK_FILES.length;

  return (
    <section aria-labelledby="machine-output-title" className={cn(PANEL_CLASS, "flex min-w-0 flex-col p-5", className)}>
      <PanelHeader
        titleId="machine-output-title"
        as="h3"
        icon={<Code2 className="h-4 w-4 text-[#9BA3B3]" />}
        title="Machine-readable output"
        description={
          isLocked
            ? "Live agent digest + locked transformation artifacts ready to deploy"
            : "What Parsory hands to agents for this page"
        }
        actions={
          !isLocked ? (
            <CopyButton text={sources[tab]} ariaLabel={`Copy ${label}`} />
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#6A5CFF]/35 bg-[#6A5CFF]/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#C4BDFF]">
              <Lock aria-hidden="true" className="h-3 w-3" />
              Preview
            </span>
          )
        }
      />

      <HairlineTabs tabs={TABS} value={tab} onChange={setTab} idBase={idBase} ariaLabel="Output format" className="mt-4" />

      <div role="tabpanel" id={ids.panel} aria-labelledby={ids.tab} className="min-w-0">
        {tab === "digest" ? (
          <div className="pt-5">
            <AgentDigest output={machineOutputJson} />
            <p className="parsory-tabular mt-5 border-t border-white/[0.06] pt-3 text-xs text-[#7D8597]">
              {outline.length} headings &middot; {machineOutputJson?.keyLinks?.length ?? 0} links &middot;{" "}
              {machineOutputJson?.schemaTypes?.length ?? 0} schema types
            </p>
          </div>
        ) : isLocked ? (
          <div className="mt-4 space-y-4">
            {tab === "llms" && (
              <div className="min-w-0 overflow-hidden rounded-xl border border-white/[0.06] bg-[#0B0B12] [--code-bg:#0B0B12]">
                <pre
                  tabIndex={0}
                  aria-label="llms.txt teaser preview"
                  className="max-h-48 overflow-auto py-3 pr-4 font-mono text-[12px] leading-[1.7] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/70"
                >
                  <HighlightedCode
                    code={sources.llms}
                    language="markdown"
                    lineNumbers
                    lines={highlighted.llms}
                  />
                </pre>
                <div className="parsory-tabular flex items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-2 font-mono text-[10px] text-[#7D8597]">
                  <span>
                    Showing first {reportAccess?.llmsPreviewLineCount ?? highlighted.llms.length} of{" "}
                    {(reportAccess?.llmsTotalLines ?? highlighted.llms.length).toLocaleString("en-US")} lines
                  </span>
                  <span>{formatBytes(bytes.llms)} compiled</span>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-[#6A5CFF]/30 bg-[#0B0B12] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#C4BDFF]">
                  <FileArchive aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  {tab === "json"
                    ? `Full Raw JSON (${formatBytes(bytes.json)}) + Headless Kit`
                    : `${kitFileCount}-file Headless Kit ZIP compiled`}
                </p>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#34D399]">
                  <ShieldCheck aria-hidden="true" className="h-3 w-3" />
                  SHA-256 verified
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#9BA3B3]">
                Keep your existing website untouched for humans. Unlock the complete copyable{" "}
                <code className="font-mono text-[#E6E9F5]">llms.txt</code>,{" "}
                <code className="font-mono text-[#E6E9F5]">Raw JSON</code>, all{" "}
                {reportAccess?.lockedFixCount ?? 0} remaining remediation playbooks, and every
                drop-in file below:
              </p>

              {manifest.length > 0 && (
                <ul
                  aria-label="Headless Kit file manifest"
                  className="mt-3 grid gap-px overflow-hidden rounded-lg border border-white/[0.06] bg-white/[0.05] sm:grid-cols-2"
                >
                  {manifest.map((file) => (
                    <li key={file.filename} className="flex min-w-0 items-center gap-2.5 bg-[#101018] px-3 py-2">
                      <Lock aria-hidden="true" className="h-3 w-3 shrink-0 text-[#7D8597]" />
                      <span className="min-w-0 flex-1">
                        <code className="block truncate font-mono text-[11.5px] text-[#E6E9F5]" title={file.filename}>
                          {file.filename}
                        </code>
                        <span className="block truncate text-[11px] text-[#7D8597]" title={file.purpose}>
                          {file.purpose}
                        </span>
                      </span>
                      <span className="parsory-tabular shrink-0 font-mono text-[10.5px] text-[#7D8597]">
                        {formatBytes(file.bytes)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {onUnlock && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUnlock("audit_pass")}
                    className={cn(PRIMARY_BUTTON, "h-10 px-4 text-xs")}
                  >
                    Headless Kit Pass &middot; 8.99 € (3 unlocks)
                  </button>
                  <button
                    type="button"
                    onClick={() => onUnlock("pro_monthly")}
                    className={cn(GHOST_BUTTON, "h-10 px-4 text-xs")}
                  >
                    Pro Continuous &middot; 18.95 €/mo
                  </button>
                </div>
              )}
              <p className="mt-2.5 text-[11px] text-[#7D8597]">
                Zero frontend rebuild &middot; Instant unlock &amp; GoBD invoice (§ 19 UStG, 0% VAT).
              </p>
            </div>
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
