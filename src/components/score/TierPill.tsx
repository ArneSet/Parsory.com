import { cn } from "@/lib/utils/cn";
import type { ScoreTier } from "./score-tier";

/** Semantic status pill: a glowing LED dot plus the tier label (never color alone). */
export function TierPill({ tier, className }: { tier: ScoreTier; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em]",
        className,
      )}
      style={{
        color: tier.ink,
        borderColor: `${tier.accent}59`,
        backgroundColor: `${tier.accent}17`,
      }}
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: tier.accent, boxShadow: `0 0 8px ${tier.accent}` }}
      />
      {tier.label}
    </span>
  );
}
