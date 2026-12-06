import { Layers, RefreshCw } from "lucide-react";
import { getScoreTier } from "@/components/score/score-tier";
import { GHOST_BUTTON } from "@/components/ui/buttons";
import { cn } from "@/lib/utils/cn";
import type { DetectedStack, PillarScores } from "@/types/scan";
import { PILLARS, readPillars, stackLabel } from "./headless-bridge-model";

interface PillarBreakdownStripProps {
  pillars: Partial<PillarScores> | null | undefined;
  detectedStack: DetectedStack | null | undefined;
  /** Offered when the scan predates the 3-pillar engine. */
  onRescan?: () => void;
  rescanning?: boolean;
  className?: string;
}

/**
 * Perception · Structure · Operability as one hairline strip: score, tier
 * bar and what each pillar measures, with the detected stack on the right.
 * Pre-v1.1 rows carry no pillars and get a rescan hint instead of zeros.
 */
export function PillarBreakdownStrip({ pillars, detectedStack, onRescan, rescanning = false, className }: PillarBreakdownStripProps) {
  const scores = readPillars(pillars);
  const stack = stackLabel(detectedStack);

  return (
    <section
      aria-labelledby="pillar-strip-title"
      className={cn("overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101018]", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3.5">
        <h2 id="pillar-strip-title" className="text-[13px] font-medium text-[#E6E9F5]">
          Headless readiness &middot; 3 pillars
        </h2>
        {stack && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] px-2.5 py-1 text-xs text-[#9BA3B3]">
            <Layers aria-hidden="true" className="h-3.5 w-3.5 text-[#7D8597]" />
            {detectedStack === "unknown" ? (
              "Stack not detected"
            ) : (
              <>
                Detected stack <span className="font-medium text-[#E6E9F5]">{stack}</span>
              </>
            )}
          </span>
        )}
      </div>

      {scores ? (
        <ul className="grid gap-px border-t border-white/[0.06] bg-white/[0.06] md:grid-cols-3">
          {PILLARS.map((pillar) => {
            const score = scores[pillar.key];
            const tier = getScoreTier(score);
            return (
              <li key={pillar.key} className="flex min-w-0 flex-col bg-[#101018] px-5 py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-[13px] font-medium text-[#E6E9F5]">{pillar.label}</h3>
                  <p className="parsory-tabular shrink-0 font-mono text-lg font-semibold leading-none text-[#F5F6FA]">
                    {score}
                    <span className="text-xs font-normal text-[#7D8597]">/100</span>
                  </p>
                </div>
                <div aria-hidden="true" className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.07]">
                  <div className="h-full rounded-full" style={{ width: `${score}%`, backgroundColor: tier.accent }} />
                </div>
                <p className="mt-2 text-xs font-medium" style={{ color: tier.ink }}>
                  {tier.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#7D8597]">{pillar.measures}</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex flex-col gap-3 border-t border-white/[0.06] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-[#9BA3B3]">
            This scan predates the 3-pillar engine, so Perception, Structure and Operability were not measured. Rescan to
            compute them.
          </p>
          {onRescan && (
            <button
              type="button"
              disabled={rescanning}
              onClick={onRescan}
              className={cn(GHOST_BUTTON, "h-11 shrink-0 px-3.5 text-xs sm:h-9")}
            >
              <RefreshCw
                aria-hidden="true"
                className={cn("h-3.5 w-3.5", rescanning && "animate-spin motion-reduce:animate-none")}
              />
              {rescanning ? "Restarting…" : "Rescan now"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
