import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import type { MachineOutputJson } from "@/types/scan";
import { formatCount, formatMs, httpStatusLabel, httpStatusTone, TONE_COLORS, type Tone } from "./report-model";

interface RibbonCell {
  label: string;
  value: ReactNode;
  tone: Tone;
  /** Present / pass flags get a filled dot; absent flags a hollow ring. */
  mark?: "dot" | "ring";
  title?: string;
  /** Live number (mono, tabular); words stay Inter. */
  numeric?: boolean;
}

/** File-path labels (/llms.txt, sitemap.xml) render in mono; names in Inter. */
const isPathLabel = (label: string) => label.startsWith("/") || /\.\w+$/.test(label);

function presence(label: string, present: boolean, yes: string, no: string, title: string): RibbonCell {
  return { label, value: present ? yes : no, tone: present ? "pass" : "neutral", mark: present ? "dot" : "ring", title };
}

function buildCells(telemetry: MachineOutputJson["telemetry"]): RibbonCell[] {
  return [
    {
      label: "HTTP",
      value: httpStatusLabel(telemetry.httpStatus),
      tone: httpStatusTone(telemetry.httpStatus),
      mark: "dot",
      title: "Status of the raw HTTP response",
      numeric: true,
    },
    { label: "TTFB", value: formatMs(telemetry.ttfbMs), tone: "neutral", title: "Time to first byte", numeric: true },
    {
      label: "Tokens",
      value: `~${formatCount(telemetry.tokenEstimate)}`,
      tone: "neutral",
      title: "Estimated clean content tokens an LLM ingests",
      numeric: true,
    },
    telemetry.wafOrChallengeDetected
      ? { label: "Bot wall", value: "Challenge", tone: "fail", mark: "dot", title: "A WAF or bot challenge answered the crawler" }
      : { label: "Bot wall", value: "Clear", tone: "pass", mark: "dot", title: "No WAF or bot challenge detected" },
    presence("/llms.txt", telemetry.hasLlmsTxt, "Found", "Missing", "Agent manifest at /llms.txt"),
    presence("sitemap.xml", telemetry.hasSitemapXml, "Found", "Missing", "XML sitemap for discovery"),
    presence("Markdown", telemetry.supportsMarkdownAccept, "Served", "Not served", "Responds to Accept: text/markdown"),
    presence("Agent manifest", telemetry.hasAgentManifest, "Found", "Missing", "/.well-known/mcp.json or /openapi.json"),
  ];
}

/**
 * Compact instrument strip of raw scanner telemetry. Hairlines come from a
 * 1px gap over a hairline-colored grid, so they stay correct when the eight
 * cells wrap into 4 or 2 columns. Signal Mint marks only present / passing
 * signals; absent ones stay neutral.
 */
export function TelemetryRibbon({ telemetry, className }: { telemetry: MachineOutputJson["telemetry"] | null | undefined; className?: string }) {
  if (!telemetry) return null;
  const cells = buildCells(telemetry);

  return (
    <dl
      aria-label="Scanner telemetry"
      className={cn("grid grid-cols-2 gap-px bg-white/[0.06] sm:grid-cols-4 xl:grid-cols-8", className)}
    >
      {cells.map((cell) => {
        const colors = TONE_COLORS[cell.tone];
        return (
          <div key={cell.label} title={cell.title} className="min-w-0 bg-[#101018] px-4 py-3">
            <dt className={cn("truncate text-xs font-medium text-[#8A93A5]", isPathLabel(cell.label) && "font-mono text-[11px]")}>
              {cell.label}
            </dt>
            <dd
              className={cn(
                "mt-1 flex min-w-0 items-center gap-1.5 text-[13px] font-medium",
                cell.numeric && "font-mono tabular-nums",
              )}
              style={{ color: cell.tone === "neutral" ? "#E6E9F5" : colors.ink }}
            >
              {cell.mark === "dot" && (
                <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: colors.accent }} />
              )}
              {cell.mark === "ring" && (
                <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full border border-[#7D8597]" />
              )}
              <span className={cn("truncate", cell.mark === "ring" && "text-[#9BA3B3]")}>{cell.value}</span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
