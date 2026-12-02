import type { ScanCheck } from "@/types/scan";
import { TONE_COLORS } from "./report-model";

/**
 * One segment per deterministic check, colored by status, with the tally
 * underneath: the score's composition at a glance.
 */
export function CheckStatusStrip({ checks }: { checks: readonly ScanCheck[] }) {
  if (checks.length === 0) return null;
  const passed = checks.filter((check) => check.status === "pass").length;
  const warned = checks.filter((check) => check.status === "warn").length;
  const failed = checks.length - passed - warned;
  const ordered = [...checks].sort((a, b) => rank(a.status) - rank(b.status));

  return (
    <div className="mt-4 border-t border-white/[0.06] pt-4">
      <div aria-hidden="true" className="flex gap-1">
        {ordered.map((check) => (
          <span
            key={check.id}
            title={`${check.label}: ${check.score}/${check.maxScore}`}
            className="h-1.5 flex-1 rounded-full"
            style={{ backgroundColor: TONE_COLORS[check.status].accent, opacity: check.status === "pass" ? 0.9 : 1 }}
          />
        ))}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#9BA3B3]">
        <span>
          <span className="font-mono tabular-nums text-[#34D399]">{passed}</span> passed
        </span>
        <span>
          <span className="font-mono tabular-nums text-[#FF8A3D]">{warned}</span> warning{warned === 1 ? "" : "s"}
        </span>
        <span>
          <span className="font-mono tabular-nums text-[#FB7185]">{failed}</span> failed
        </span>
      </p>
    </div>
  );
}

function rank(status: ScanCheck["status"]): number {
  return status === "pass" ? 0 : status === "warn" ? 1 : 2;
}
