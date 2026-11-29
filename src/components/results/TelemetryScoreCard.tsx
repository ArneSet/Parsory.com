"use client";

import type { ReactNode } from "react";
import { TrendingUp } from "lucide-react";
import { clampScore, getScoreTier, SCORE_TIER_THRESHOLDS, SCORE_TIERS } from "@/components/score/score-tier";
import { TierPill } from "@/components/score/TierPill";
import { PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import { useCountUp } from "./useCountUp";

interface TelemetryScoreCardProps {
  title: string;
  titleId: string;
  score: number | null;
  icon: ReactNode;
  caption: ReactNode;
  /** Stagger between sibling cards (seconds). */
  delay?: number;
}

/**
 * Oversized mono score with a GSAP count-up, semantic tier pill and a luminous
 * meter (tier fill on a same-hue track, threshold ticks, glowing end cap).
 */
export function TelemetryScoreCard({ title, titleId, score, icon, caption, delay = 0 }: TelemetryScoreCardProps) {
  const value = clampScore(score);
  const tier = getScoreTier(value);
  // Tiers are ordered high -> low, so the last one above the score is the next step up.
  const nextTier = SCORE_TIERS.filter((candidate) => candidate.min > value).at(-1);
  const { rootRef, valueRef, barRef } = useCountUp(value, { delay });

  return (
    <section
      ref={rootRef}
      data-countup="pending"
      aria-labelledby={titleId}
      className={cn(PANEL_CLASS, "flex flex-col p-5 sm:p-6")}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
        <div
          className="absolute -right-20 -top-24 h-56 w-56 rounded-full opacity-[0.16] blur-3xl"
          style={{ backgroundColor: tier.accent }}
        />
      </div>

      <div className="flex items-start justify-between gap-3">
        <h2 id={titleId} className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-[#C9CEDB]">
          <span aria-hidden="true" className="shrink-0">
            {icon}
          </span>
          <span className="truncate">{title}</span>
        </h2>
        <TierPill tier={tier} />
      </div>

      <p className="mt-5 flex items-baseline gap-2 font-mono">
        <span
          ref={valueRef}
          data-countup-target=""
          className="parsory-tabular text-[3.5rem] font-semibold leading-none tracking-[-0.05em] text-[#E6E9F5] sm:text-[4rem]"
        >
          {value}
        </span>
        <span className="text-base text-[#9BA3B3]">/ 100</span>
      </p>
      <p className="mt-3 flex items-center gap-1.5 font-mono text-[11px] text-[#9BA3B3]">
        <TrendingUp aria-hidden="true" className="h-3.5 w-3.5 shrink-0" style={{ color: nextTier?.ink ?? tier.ink }} />
        {nextTier ? (
          <span>
            +{nextTier.min - value} pts to <span style={{ color: nextTier.ink }}>{nextTier.label}</span>
          </span>
        ) : (
          <span>Top tier reached</span>
        )}
      </p>

      <div className="mt-auto pt-6">
        <div
          role="meter"
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={value}
          aria-valuetext={`${value} out of 100, ${tier.label}`}
          className="relative h-2 rounded-full"
          style={{ backgroundColor: `${tier.accent}1F` }}
        >
          <span
            ref={barRef}
            data-countup-target=""
            className="absolute inset-y-0 left-0 rounded-full"
            style={{
              width: `${value}%`,
              background: `linear-gradient(90deg, ${tier.accent}80, ${tier.accent})`,
              boxShadow: `0 0 16px -3px ${tier.accent}`,
            }}
          >
            <span
              aria-hidden="true"
              className="absolute right-0 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 translate-x-1/2 rounded-full"
              style={{
                backgroundColor: "#F4F2FF",
                boxShadow: `0 0 0 3px ${tier.accent}, 0 0 18px 3px ${tier.accent}`,
              }}
            />
          </span>
          {/* Tier thresholds cut 2px surface gaps across track and fill alike. */}
          {SCORE_TIER_THRESHOLDS.map((threshold) => (
            <span
              key={threshold}
              aria-hidden="true"
              className="absolute -inset-y-px w-0.5 -translate-x-1/2 bg-[#0E0E19]"
              style={{ left: `${threshold}%` }}
            />
          ))}
        </div>
        <div aria-hidden="true" className="relative mt-2 h-3 font-mono text-[10px] text-[#9BA3B3]/70">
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
    </section>
  );
}
