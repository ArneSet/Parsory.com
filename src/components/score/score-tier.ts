/** One band of a 0-100 score scale. */
export interface TierBand {
  key: string;
  label: string;
  /** Inclusive lower bound of the tier (0-100 scale). */
  min: number;
  /** Mark color: fills, meters and status dots. */
  accent: string;
  /** Text-safe tint of the accent (>= 4.5:1 on the obsidian surfaces). */
  ink: string;
}

export interface ScoreTier extends TierBand {
  key: "agent-ready" | "good" | "needs-signals" | "agent-blind";
}

export interface MetadataTier extends TierBand {
  key: "complete" | "partial" | "sparse" | "missing";
}

/** Agent-readability tiers shared across the landing index, reports, dashboard and badges. */
export const SCORE_TIERS = [
  { key: "agent-ready", label: "Agent-Ready", min: 85, accent: "#34D399", ink: "#34D399" },
  { key: "good", label: "Good", min: 65, accent: "#6A5CFF", ink: "#A9A1FF" },
  { key: "needs-signals", label: "Needs Signals", min: 45, accent: "#FF8A3D", ink: "#FF8A3D" },
  { key: "agent-blind", label: "Agent-Blind", min: 0, accent: "#F43F5E", ink: "#FB7185" },
] as const satisfies readonly ScoreTier[];

/**
 * Metadata Integrity has its own vocabulary (same 85 / 65 / 45 cut points and
 * colors): it grades how complete the page's metadata is, not whether agents
 * can read the page, so it must never borrow the "Agent-Ready" labels.
 */
export const METADATA_TIERS = [
  { key: "complete", label: "Complete", min: 85, accent: "#34D399", ink: "#34D399" },
  { key: "partial", label: "Partial", min: 65, accent: "#6A5CFF", ink: "#A9A1FF" },
  { key: "sparse", label: "Sparse", min: 45, accent: "#FF8A3D", ink: "#FF8A3D" },
  { key: "missing", label: "Missing", min: 0, accent: "#F43F5E", ink: "#FB7185" },
] as const satisfies readonly MetadataTier[];

/** Tier thresholds above zero, ascending (tick marks on meters and charts). */
export const SCORE_TIER_THRESHOLDS = [45, 65, 85] as const;

export function clampScore(score: number | null | undefined): number {
  if (score == null || Number.isNaN(score)) return 0;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function getScoreTier(score: number): ScoreTier {
  return SCORE_TIERS.find((tier) => score >= tier.min) ?? SCORE_TIERS[3];
}

export function getMetadataTier(score: number): MetadataTier {
  return METADATA_TIERS.find((tier) => score >= tier.min) ?? METADATA_TIERS[3];
}

/** The next band up on a high -> low ordered scale, or undefined at the top. */
export function nextTierOf<T extends TierBand>(scale: readonly T[], score: number): T | undefined {
  return scale.filter((tier) => tier.min > score).at(-1);
}
