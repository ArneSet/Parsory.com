import type { ScanRow } from "@/db/schema";
import type { ScanResult } from "@/types/scan";

export function mapScanRowToResult(row: ScanRow): ScanResult {
  return {
    id: row.id,
    userId: row.userId,
    targetUrl: row.targetUrl,
    normalizedDomain: row.normalizedDomain,
    status: row.status,
    filterMode: row.filterMode,
    agentReadabilityScore: row.agentReadabilityScore,
    metadataIntegrityScore: row.metadataIntegrityScore,
    nodeCount: row.nodeCount,
    durationMs: row.durationMs,
    errorMessage: row.errorMessage,
    checks: row.checks ?? null,
    metadataChecks: row.metadataChecks ?? null,
    domTree: row.domTree ?? null,
    entities: row.entities ?? null,
    contentSignals: row.contentSignals ?? null,
    machineOutputJson: row.machineOutputJson ?? null,
    generatedLlmsTxt: row.generatedLlmsTxt ?? null,
    isPublic: row.isPublic,
    deepUnlocked: row.deepUnlocked,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  };
}
