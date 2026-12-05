import { Network } from "lucide-react";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { MachineOutputJson, OpenProtocolSignals } from "@/types/scan";
import { buildProtocolMatrix, type ProtocolState } from "./headless-bridge-model";

const STATE_META: Record<ProtocolState, { label: string; dot: string; ink: string }> = {
  found: { label: "Found", dot: "#34D399", ink: "#34D399" },
  partial: { label: "Partial", dot: "#6A5CFF", ink: "#A9A1FF" },
  missing: { label: "Missing", dot: "#FF8A3D", ink: "#FF8A3D" },
  optional: { label: "Optional", dot: "#7D8597", ink: "#9BA3B3" },
  unmeasured: { label: "Not measured", dot: "#4F5566", ink: "#7D8597" },
};

interface OpenProtocolMatrixProps {
  protocols: OpenProtocolSignals | null | undefined;
  telemetry: Partial<MachineOutputJson["telemetry"]> | null | undefined;
  className?: string;
}

/**
 * The open agent-web protocol suite as one hairline grid: what an agent can
 * discover and call without rendering the page. Agentic commerce stays a
 * neutral "Optional" when absent; pre-v1.1 rows show "Not measured", never a
 * false "Missing". Each cell leads with its standard and status, so long
 * well-known paths get the full cell width.
 */
export function OpenProtocolMatrix({ protocols, telemetry, className }: OpenProtocolMatrixProps) {
  const matrix = buildProtocolMatrix(protocols, telemetry);
  const complete = matrix.found === matrix.scored;

  return (
    <section aria-labelledby="open-protocols-title" className={cn(PANEL_CLASS, "overflow-hidden", className)}>
      <div className="p-5 pb-4">
        <PanelHeader
          titleId="open-protocols-title"
          icon={<Network className="h-4 w-4 text-[#9BA3B3]" />}
          title="Open agent-web protocols"
          description="What agents can discover and call before they render a single page"
          actions={
            matrix.legacy ? undefined : (
              <span
                className={cn(
                  "parsory-tabular rounded-full border px-2.5 py-1 text-xs font-medium",
                  complete ? "border-[#34D399]/35 text-[#34D399]" : "border-[#FF8A3D]/35 text-[#FF8A3D]",
                )}
              >
                {matrix.found}/{matrix.scored} found
                {matrix.partial > 0 && <span className="text-[#A9A1FF]"> &middot; {matrix.partial} partial</span>}
              </span>
            )
          }
        />
      </div>

      <ul className="grid gap-px border-t border-white/[0.06] bg-white/[0.06] sm:grid-cols-2 xl:grid-cols-4">
        {matrix.rows.map((row) => {
          const meta = STATE_META[row.state];
          return (
            <li key={row.id} className="flex min-w-0 flex-col bg-[#101018] px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-[11px] text-[#7D8597]">{row.standard}</span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium" style={{ color: meta.ink }}>
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.dot }} />
                  {meta.label}
                </span>
              </div>
              <span
                className={cn(
                  "mt-1.5 min-w-0 text-[#E6E9F5] [overflow-wrap:anywhere]",
                  row.mono ? "font-mono text-[12px] font-semibold" : "text-[13px] font-semibold",
                )}
              >
                {row.label}
              </span>
              <p className="mt-2 truncate font-mono text-[10.5px] text-[#9BA3B3]" title={row.detail}>
                {row.detail}
              </p>
            </li>
          );
        })}
      </ul>

      {matrix.legacy && (
        <p className="border-t border-white/[0.06] px-5 py-3 text-xs text-[#7D8597]">
          This scan predates the open-protocol probe. Rescan to measure Content-Signal, Link headers, the MCP Server Card
          and the rest of the suite.
        </p>
      )}
    </section>
  );
}
