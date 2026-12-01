/**
 * Public index rows: the latest completed public report per domain plus the
 * few telemetry fields the landing table shows. Pure helpers, no DB import,
 * so they are unit-testable and safe in server and client modules.
 */

export interface PublicIndexEntry {
  id: string;
  normalizedDomain: string;
  agentReadabilityScore: number | null;
  metadataIntegrityScore: number | null;
  nodeCount: number | null;
  completedAt: Date | null;
  /** Share of rendered text already present in the raw HTML (0..1). */
  ssrRetention: number | null;
  hasLlmsTxt: boolean | null;
  /** AI crawlers allowed by robots.txt out of those evaluated. */
  crawlers: { allowed: number; total: number } | null;
}

/** Raw row shape returned by the home page query. */
export interface PublicIndexRow {
  id: string;
  normalizedDomain: string;
  agentReadabilityScore: number | null;
  metadataIntegrityScore: number | null;
  nodeCount: number | null;
  completedAt: Date | null;
  telemetry: unknown;
  crawlerPolicy: unknown;
}

function field(source: unknown, key: string): unknown {
  return source !== null && typeof source === "object" ? (source as Record<string, unknown>)[key] : undefined;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function crawlerAccess(policy: unknown): PublicIndexEntry["crawlers"] {
  if (!Array.isArray(policy)) return null;
  let allowed = 0;
  let total = 0;
  for (const rule of policy) {
    const verdict = field(rule, "allowed");
    if (typeof verdict !== "boolean") continue;
    total += 1;
    if (verdict) allowed += 1;
  }
  return total > 0 ? { allowed, total } : null;
}

/** Defensive mapping from JSONB fragments; malformed telemetry becomes null. */
export function toPublicIndexEntry(row: PublicIndexRow): PublicIndexEntry {
  const ratio = finiteNumber(field(row.telemetry, "ssrRetentionRatio"));
  const llms = field(row.telemetry, "hasLlmsTxt");
  return {
    id: row.id,
    normalizedDomain: row.normalizedDomain,
    agentReadabilityScore: row.agentReadabilityScore,
    metadataIntegrityScore: row.metadataIntegrityScore,
    nodeCount: row.nodeCount,
    completedAt: row.completedAt,
    ssrRetention: ratio === null ? null : Math.min(1, Math.max(0, ratio)),
    hasLlmsTxt: typeof llms === "boolean" ? llms : null,
    crawlers: crawlerAccess(row.crawlerPolicy),
  };
}

/** Highest score first; the more recent report wins ties. One row per domain. */
export function rankPublicIndex(entries: readonly PublicIndexEntry[]): PublicIndexEntry[] {
  const seen = new Set<string>();
  return entries
    .filter((entry) => {
      if (seen.has(entry.normalizedDomain)) return false;
      seen.add(entry.normalizedDomain);
      return true;
    })
    .map((entry, recency) => ({ entry, recency }))
    .sort(
      (a, b) =>
        (b.entry.agentReadabilityScore ?? 0) - (a.entry.agentReadabilityScore ?? 0) ||
        a.recency - b.recency,
    )
    .map(({ entry }) => entry);
}
