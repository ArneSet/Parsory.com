import { clampScore } from "@/components/score/score-tier";
import type { ScanResult } from "@/types/scan";

/** Sentinel value of the domain filter meaning "every domain". */
export const ALL_DOMAINS = "*";

export interface DomainOption {
  domain: string;
  /** Every scan of the domain (any status). */
  total: number;
  /** Completed scans with a score: the points a trend line can use. */
  scored: number;
  /** Most recent scan time (ISO) for tie-breaking. */
  lastAt: string;
}

export interface TrendPoint {
  id: string;
  domain: string;
  score: number;
  at: string;
}

type HistoryScan = Pick<
  ScanResult,
  "id" | "normalizedDomain" | "status" | "agentReadabilityScore" | "createdAt" | "completedAt"
>;

function scanTime(scan: HistoryScan): string {
  return scan.completedAt ?? scan.createdAt;
}

function isScored(scan: HistoryScan): boolean {
  return scan.status === "completed" && scan.agentReadabilityScore !== null;
}

/** Unique scanned domains: most scored scans first, then most recent. */
export function domainOptions(scans: readonly HistoryScan[]): DomainOption[] {
  const byDomain = new Map<string, DomainOption>();
  for (const scan of scans) {
    const at = scanTime(scan);
    const option = byDomain.get(scan.normalizedDomain) ?? { domain: scan.normalizedDomain, total: 0, scored: 0, lastAt: at };
    option.total += 1;
    if (isScored(scan)) option.scored += 1;
    if (at > option.lastAt) option.lastAt = at;
    byDomain.set(scan.normalizedDomain, option);
  }
  return [...byDomain.values()].sort(
    (a, b) => b.scored - a.scored || b.total - a.total || b.lastAt.localeCompare(a.lastAt) || a.domain.localeCompare(b.domain),
  );
}

/** The most-scanned domain when it has a real trend (>= 2 scores), else every domain. */
export function defaultDomainFilter(options: readonly DomainOption[]): string {
  const top = options[0];
  return top && top.scored >= 2 ? top.domain : ALL_DOMAINS;
}

/** Scored scans for the filter, oldest -> newest, capped to the last `window`. */
export function trendPoints(scans: readonly HistoryScan[], domain: string, window = 24): TrendPoint[] {
  return scans
    .filter((scan) => isScored(scan) && (domain === ALL_DOMAINS || scan.normalizedDomain === domain))
    .map((scan) => ({
      id: scan.id,
      domain: scan.normalizedDomain,
      score: clampScore(scan.agentReadabilityScore),
      at: scanTime(scan),
    }))
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(-window);
}

/** "+14 pts over 3 scans" for a single-domain series (null below two points). */
export function describeTrend(points: readonly TrendPoint[]): { delta: number; text: string } | null {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last || points.length < 2) return null;
  const delta = last.score - first.score;
  const sign = delta > 0 ? "+" : delta < 0 ? "−" : "±";
  return { delta, text: `${sign}${Math.abs(delta)} pts over ${points.length} scans` };
}
