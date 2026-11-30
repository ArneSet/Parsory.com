import { cn } from "@/lib/utils/cn";
import type { TierBand } from "./score-tier";

/** Semantic status pill: a status dot plus the tier label (never color alone). */
export function TierPill({ tier, className }: { tier: Pick<TierBand, "label" | "accent" | "ink">; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]",
        className,
      )}
      style={{
        color: tier.ink,
        borderColor: `${tier.accent}4D`,
        backgroundColor: `${tier.accent}14`,
      }}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tier.accent }} />
      {tier.label}
    </span>
  );
}
