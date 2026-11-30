import { cn } from "@/lib/utils/cn";
import { clampScore, getScoreTier } from "./score-tier";

/** Compact "98/100" score chip tinted by tier; renders an em dash when unscored. */
export function ScorePill({
  score,
  className,
}: {
  score: number | null | undefined;
  className?: string;
}) {
  if (score == null) {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-baseline rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-sm text-[#9BA3B3]",
          className,
        )}
      >
        <span aria-hidden="true">&mdash;</span>
        <span className="sr-only">Not scored yet</span>
      </span>
    );
  }

  const value = clampScore(score);
  const tier = getScoreTier(value);
  return (
    <span
      className={cn(
        "parsory-tabular inline-flex shrink-0 items-baseline gap-0.5 rounded-lg border px-2.5 py-1 font-mono",
        className,
      )}
      style={{
        color: tier.ink,
        borderColor: `${tier.accent}59`,
        backgroundColor: `${tier.accent}14`,
      }}
    >
      <span className="text-sm font-bold">{value}</span>
      <span className="text-[10px] opacity-70">/100</span>
      <span className="sr-only">{`, ${tier.label}`}</span>
    </span>
  );
}
