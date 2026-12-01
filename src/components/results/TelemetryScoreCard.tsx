"use client";

import type { ReactNode } from "react";
import { clampScore, nextTierOf, SCORE_TIER_THRESHOLDS, type TierBand } from "@/components/score/score-tier";
import { TierPill } from "@/components/score/TierPill";
import { PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import { useCountUp } from "./useCountUp";

interface TelemetryScoreCardProps {
  title: string;
  titleId: string;
  score: number | null;
  /** High -> low scale the score is graded on (agent tiers or metadata tiers). */
  scale: readonly TierBand[];
  caption: ReactNode;
  /** Count up from 0 (only for scores revealed live in this session). */
  animate?: boolean;
  /** Stagger between sibling cards (seconds). */
  delay?: number;
  children?: ReactNode;
  className?: string;
}

/**
 * Executive score readout: oversized tabular score, tier pill, a flat meter
 * with 45 / 65 / 85 threshold cuts and the distance to the next tier. The
 * final score is server-rendered and visible on first paint.
 */
export function TelemetryScoreCard({
  title,
  titleId,
  score,
  scale,
  caption,
  animate = false,
  delay = 0,
  children,
  className,
}: TelemetryScoreCardProps) {
  const value = clampScore(score);
  const tier = scale.find((band) => value >= band.min) ?? scale[scale.length - 1];
  const nextTier = nextTierOf(scale, value);
  const { valueRef, barRef } = useCountUp(value, { animate, delay });
  if (!tier) return null;

  return (
    <section aria-labelledby={titleId} className={cn(PANEL_CLASS, "flex flex-col p-5 sm:p-6", className)}>
      {/* Wraps instead of truncating: the pill drops below the title on narrow cards. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id={titleId} className="min-w-0 text-[13px] font-medium leading-snug text-[#C9CEDB]">
          {title}
        </h2>
        <TierPill tier={tier} />
      </div>

      <p className="mt-4 flex items-baseline gap-2 font-mono">
        <span
          ref={valueRef}
          className="parsory-tabular text-[3.25rem] font-semibold leading-none tracking-[-0.05em] text-[#F5F6FA] sm:text-[3.75rem]"
        >
          {value}
        </span>
        <span className="text-sm text-[#7D8597]">/ 100</span>
      </p>
      <p className="mt-2.5 text-xs text-[#9BA3B3]">
        {nextTier ? (
          <>
            <span className="font-mono tabular-nums">+{nextTier.min - value}</span> pts to{" "}
            <span style={{ color: nextTier.ink }}>{nextTier.label}</span>
          </>
        ) : (
          "Top tier reached"
        )}
      </p>

      <div className="mt-5">
        <div
          role="meter"
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={value}
          aria-valuetext={`${value} out of 100, ${tier.label}`}
          className="relative h-1.5 overflow-hidden rounded-full bg-white/[0.07]"
        >
          <span
            ref={barRef}
            className="absolute inset-y-0 left-0 rounded-full"
            style={{ width: `${value}%`, backgroundColor: tier.accent }}
          />
          {/* Tier thresholds cut 2px surface gaps across track and fill alike. */}
          {SCORE_TIER_THRESHOLDS.map((threshold) => (
            <span
              key={threshold}
              aria-hidden="true"
              className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#101018]"
              style={{ left: `${threshold}%` }}
            />
          ))}
        </div>
        <div aria-hidden="true" className="parsory-tabular relative mt-1.5 h-3 font-mono text-[10px] text-[#5F6678]">
          <span className="absolute left-0">0</span>
          {SCORE_TIER_THRESHOLDS.map((threshold) => (
            <span key={threshold} className="absolute -translate-x-1/2" style={{ left: `${threshold}%` }}>
              {threshold}
            </span>
          ))}
          <span className="absolute right-0">100</span>
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[#9BA3B3]">{caption}</p>
      {children}
    </section>
  );
}
