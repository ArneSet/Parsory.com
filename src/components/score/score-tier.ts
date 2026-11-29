export interface ScoreTier {
  key: "agent-ready" | "good" | "needs-signals" | "agent-blind";
  label: string;
  /** Inclusive lower bound of the tier (0-100 scale). */
  min: number;
  /** Mark color: fills, meters, LEDs and glows. */
  accent: string;
  /** Text-safe tint of the accent (>= 4.5:1 on the obsidian surfaces). */
  ink: string;
}

/** Agent-readability tiers shared across the landing index, reports, dashboard and badges. */
export const SCORE_TIERS = [
  { key: "agent-ready", label: "Agent-Ready", min: 85, accent: "#34D399", ink: "#34D399" },
  { key: "good", label: "Good", min: 65, accent: "#6A5CFF", ink: "#A9A1FF" },
  { key: "needs-signals", label: "Needs Signals", min: 45, accent: "#FF8A3D", ink: "#FF8A3D" },
  { key: "agent-blind", label: "Agent-Blind", min: 0, accent: "#F43F5E", ink: "#FB7185" },
] as const satisfies readonly ScoreTier[];

/** Tier thresholds above zero, ascending (tick marks on meters and charts). */
export const SCORE_TIER_THRESHOLDS = [45, 65, 85] as const;

export function clampScore(score: number | null | undefined): number {
  if (score == null || Number.isNaN(score)) return 0;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function getScoreTier(score: number): ScoreTier {
  return SCORE_TIERS.find((tier) => score >= tier.min) ?? SCORE_TIERS[3];
}
