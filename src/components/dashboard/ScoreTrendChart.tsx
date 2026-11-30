"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { getScoreTier, SCORE_TIER_THRESHOLDS } from "@/components/score/score-tier";
import { formatAgo, useNow } from "@/components/ui/RelativeTime";
import { cn } from "@/lib/utils/cn";
import type { TrendPoint } from "./history-model";

export type { TrendPoint } from "./history-model";

const LINE = "#A9A1FF";
const X_PAD = 3;
const Y_TOP = 8;
const Y_BOTTOM = 94;

const xAt = (index: number, count: number) =>
  count <= 1 ? 50 : X_PAD + (index / (count - 1)) * (100 - 2 * X_PAD);
const yAt = (score: number) => Y_BOTTOM - (score / 100) * (Y_BOTTOM - Y_TOP);

interface ScoreTrendChartProps {
  points: TrendPoint[];
  label: string;
  /**
   * "line": one domain over time. "bars": independent scans of different
   * domains — discrete bars, never a line connecting unrelated websites.
   */
  mode: "line" | "bars";
}

/**
 * Readability over time. The SVG stretches (non-scaling strokes) while dots,
 * bars, labels and the tooltip are HTML so they never distort. Hover and
 * keyboard focus share one crosshair + tooltip; the scan list below is the
 * table view.
 */
export function ScoreTrendChart({ points, label, mode }: ScoreTrendChartProps) {
  const now = useNow();
  const [active, setActive] = useState<number | null>(null);
  const count = points.length;
  const coords = points.map((point, index) => ({ x: xAt(index, count), y: yAt(point.score) }));
  const linePath = coords.map((c, index) => `${index === 0 ? "M" : "L"}${c.x},${c.y}`).join(" ");
  const first = coords[0];
  const last = coords[coords.length - 1];
  const areaPath = first && last ? `${linePath} L${last.x},${Y_BOTTOM} L${first.x},${Y_BOTTOM} Z` : "";
  const activePoint = active === null ? undefined : points[active];
  const activeCoord = active === null ? undefined : coords[active];
  const lastPoint = points[count - 1];
  const showAllDots = count <= 14;
  // Bars take 55% of the slot between neighbours, capped for sparse series.
  const slotPct = count > 1 ? (100 - 2 * X_PAD) / (count - 1) : 12;
  const barWidth = `min(1.5rem, ${(slotPct * 0.55).toFixed(2)}%)`;

  const describe = (point: TrendPoint, index: number) =>
    `Scan ${index + 1} of ${count}: ${point.domain}, ${point.score} out of 100, ${getScoreTier(point.score).label}`;

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (count === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const pct = ((event.clientX - rect.left) / rect.width) * 100;
    let nearest = 0;
    let best = Number.POSITIVE_INFINITY;
    coords.forEach((c, index) => {
      const distance = Math.abs(c.x - pct);
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    });
    setActive(nearest);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (count === 0) return;
    const current = active ?? count - 1;
    let next: number | null = current;
    if (event.key === "ArrowRight") next = Math.min(count - 1, current + 1);
    else if (event.key === "ArrowLeft") next = Math.max(0, current - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    else if (event.key === "Escape") next = null;
    else return;
    event.preventDefault();
    setActive(next);
  };

  const tooltipAlign =
    activeCoord === undefined ? "" : activeCoord.x > 72 ? "-translate-x-full" : activeCoord.x < 28 ? "" : "-translate-x-1/2";
  const tooltipTop = activeCoord === undefined ? 0 : mode === "bars" ? Math.min(activeCoord.y, 70) : activeCoord.y;

  return (
    <div className="relative pr-9">
      <div
        role="group"
        tabIndex={0}
        aria-label={`${label}. Use left and right arrow keys to inspect scans.`}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
        className="relative h-44 cursor-crosshair touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/70 sm:h-52"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id="trend-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={LINE} stopOpacity="0.12" />
              <stop offset="100%" stopColor={LINE} stopOpacity="0" />
            </linearGradient>
          </defs>
          <line x1="0" x2="100" y1={Y_BOTTOM} y2={Y_BOTTOM} stroke="rgba(155,163,179,0.18)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {SCORE_TIER_THRESHOLDS.map((threshold) => (
            <line
              key={threshold}
              x1="0"
              x2="100"
              y1={yAt(threshold)}
              y2={yAt(threshold)}
              stroke="rgba(155,163,179,0.1)"
              strokeWidth="1"
              strokeDasharray="2 4"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {mode === "line" && count > 1 && <path d={areaPath} fill="url(#trend-area)" />}
          {mode === "line" && count > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke={LINE}
              strokeWidth="1.75"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {activeCoord && (
            <line
              x1={activeCoord.x}
              x2={activeCoord.x}
              y1={Y_TOP - 4}
              y2={Y_BOTTOM}
              stroke="rgba(230,233,245,0.3)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>

        {mode === "bars"
          ? points.map((point, index) => {
              const c = coords[index];
              if (!c) return null;
              const tier = getScoreTier(point.score);
              const isActive = index === active;
              return (
                <span
                  key={point.id}
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute -translate-x-1/2 rounded-t-[3px] transition-opacity duration-150",
                    active === null || isActive ? "opacity-100" : "opacity-45",
                  )}
                  style={{
                    left: `${c.x}%`,
                    top: `${c.y}%`,
                    bottom: `${100 - Y_BOTTOM}%`,
                    width: barWidth,
                    minWidth: "4px",
                    backgroundColor: tier.accent,
                  }}
                />
              );
            })
          : points.map((point, index) => {
              const c = coords[index];
              if (!c) return null;
              const isLast = index === count - 1;
              const isActive = index === active;
              if (!showAllDots && !isLast && !isActive) return null;
              return (
                <span
                  key={point.id}
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[#101018] transition-[width,height] duration-150",
                    isActive || isLast ? "h-2.5 w-2.5 bg-[#F3F4F8]" : "h-1.5 w-1.5",
                  )}
                  style={{ left: `${c.x}%`, top: `${c.y}%`, backgroundColor: isActive || isLast ? undefined : LINE }}
                />
              );
            })}

        {mode === "line" && lastPoint && last && active === null && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -translate-x-full -translate-y-[170%] whitespace-nowrap font-mono text-xs font-semibold text-[#E6E9F5]"
            style={{ left: `${last.x}%`, top: `${last.y}%` }}
          >
            {lastPoint.score}
          </span>
        )}

        {activePoint && activeCoord && (
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute z-10 w-max max-w-[14rem] -translate-y-[calc(100%+12px)] rounded-lg border border-white/[0.1] bg-[#15151F] px-3 py-2 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.9)]",
              tooltipAlign,
            )}
            style={{ left: `${activeCoord.x}%`, top: `${tooltipTop}%` }}
          >
            <p className="parsory-tabular font-mono text-sm font-semibold text-[#F3F4F8]">
              {activePoint.score}
              <span className="text-[10px] font-normal text-[#7D8597]">/100</span>
              <span className="ml-2 inline-flex items-center gap-1 align-middle text-[10px] font-medium text-[#C9CEDB]">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: getScoreTier(activePoint.score).accent }} />
                {getScoreTier(activePoint.score).label}
              </span>
            </p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-[#C9CEDB]">{activePoint.domain}</p>
            <p className="font-mono text-[10px] text-[#7D8597]">{now === null ? "" : formatAgo(activePoint.at, now)}</p>
          </div>
        )}
      </div>

      {SCORE_TIER_THRESHOLDS.map((threshold) => (
        <span
          key={threshold}
          aria-hidden="true"
          className="parsory-tabular pointer-events-none absolute right-0 -translate-y-1/2 font-mono text-[10px] text-[#7D8597]"
          style={{ top: `${yAt(threshold)}%` }}
        >
          {threshold}
        </span>
      ))}

      <p className="sr-only" aria-live="polite">
        {activePoint && active !== null ? describe(activePoint, active) : ""}
      </p>
    </div>
  );
}
