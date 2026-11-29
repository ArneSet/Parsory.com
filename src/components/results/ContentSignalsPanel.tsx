import { Activity } from "lucide-react";
import { clampScore } from "@/components/score/score-tier";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { ContentSignals } from "@/types/scan";

const SIGNAL_ROWS: Array<{ key: keyof ContentSignals; label: string }> = [
  { key: "textClarity", label: "Text Clarity" },
  { key: "structure", label: "Structure" },
  { key: "semanticDensity", label: "Semantic Density" },
  { key: "actionability", label: "Actionability" },
];

/** Signal Mint meters on a same-hue track, with tabular percentages. */
export function ContentSignalsPanel({ signals }: { signals: ContentSignals | null }) {
  const values = SIGNAL_ROWS.map((row) => clampScore(signals?.[row.key] ?? 0));
  const average = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

  return (
    <section aria-labelledby="signals-title" className={cn(PANEL_CLASS, "flex flex-col p-5")}>
      <PanelHeader
        titleId="signals-title"
        as="h3"
        icon={<Activity className="h-4 w-4 text-[#34D399]" />}
        title="Content Signals"
        description="How cleanly the rendered text reads to a model"
      />
      <ul className="mb-5 mt-5 flex flex-col gap-4">
        {SIGNAL_ROWS.map((row, index) => {
          const value = values[index] ?? 0;
          return (
            <li key={row.key} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_2.75rem] items-center gap-3">
              <span className="truncate text-xs text-[#C9CEDB]">{row.label}</span>
              <span
                role="meter"
                aria-label={row.label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={value}
                className="relative h-1.5 overflow-hidden rounded-full bg-[#34D399]/[0.14]"
              >
                <span
                  className="parsory-bar-grow absolute inset-y-0 left-0 rounded-full bg-[linear-gradient(90deg,rgba(52,211,153,0.65),#34D399)] shadow-[0_0_10px_rgba(52,211,153,0.6)]"
                  style={{ width: `${Math.max(value, 1.5)}%`, animationDelay: `${120 + index * 90}ms` }}
                />
              </span>
              <span className="parsory-tabular text-right font-mono text-xs font-semibold text-[#E6E9F5]">{value}%</span>
            </li>
          );
        })}
      </ul>
      <p className="parsory-tabular mt-auto flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-[#9BA3B3]">
        <span>Average across {SIGNAL_ROWS.length} signals</span>
        <span className="text-xs font-semibold normal-case tracking-normal text-[#E6E9F5]">{average}%</span>
      </p>
    </section>
  );
}
