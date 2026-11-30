import { Activity } from "lucide-react";
import { clampScore, getScoreTier } from "@/components/score/score-tier";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { ContentSignals } from "@/types/scan";

const SIGNAL_ROWS: Array<{ key: keyof ContentSignals; label: string }> = [
  { key: "textClarity", label: "Text clarity" },
  { key: "structure", label: "Structure" },
  { key: "semanticDensity", label: "Semantic density" },
  { key: "actionability", label: "Actionability" },
];

/**
 * Four content-signal meters, each colored by the unified score tier
 * (mint >= 85, indigo >= 65, ember >= 45, danger below): a 13% signal can
 * never look green.
 */
export function ContentSignalsPanel({ signals, className }: { signals: ContentSignals | null; className?: string }) {
  const values = SIGNAL_ROWS.map((row) => clampScore(signals?.[row.key] ?? 0));
  const average = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  const averageTier = getScoreTier(average);

  return (
    <section aria-labelledby="signals-title" className={cn(PANEL_CLASS, "flex flex-col p-5", className)}>
      <PanelHeader
        titleId="signals-title"
        as="h3"
        icon={<Activity className="h-4 w-4 text-[#9BA3B3]" />}
        title="Content signals"
        description="How cleanly the rendered text reads to a model"
      />
      <ul className="mb-5 mt-5 flex flex-col gap-4">
        {SIGNAL_ROWS.map((row, index) => {
          const value = values[index] ?? 0;
          const tier = getScoreTier(value);
          return (
            <li key={row.key} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_2.75rem] items-center gap-3">
              <span className="truncate text-xs text-[#C9CEDB]">{row.label}</span>
              <span
                role="meter"
                aria-label={row.label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={value}
                aria-valuetext={`${value}%, ${tier.label}`}
                className="relative h-1.5 overflow-hidden rounded-full bg-white/[0.07]"
              >
                <span
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{ width: `${value}%`, backgroundColor: tier.accent }}
                />
              </span>
              <span className="parsory-tabular text-right font-mono text-xs font-semibold" style={{ color: tier.ink }}>
                {value}%
              </span>
            </li>
          );
        })}
      </ul>
      <p className="parsory-tabular mt-auto flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#7D8597]">
        <span>Average across {SIGNAL_ROWS.length} signals</span>
        <span className="text-xs font-semibold normal-case tracking-normal" style={{ color: averageTier.ink }}>
          {average}%
        </span>
      </p>
    </section>
  );
}
