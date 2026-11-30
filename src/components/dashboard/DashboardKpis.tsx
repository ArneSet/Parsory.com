import type { ReactNode } from "react";
import { getScoreTier } from "@/components/score/score-tier";
import type { ApiKeySummary, ProjectSummary, ScanResult } from "@/types/scan";

/** API page size used by the dashboard history fetch. */
const HISTORY_LIMIT = 50;

interface KpiCellProps {
  label: string;
  value: ReactNode;
  detail: ReactNode;
  loaded: boolean;
  footer?: ReactNode;
}

function KpiCell({ label, value, detail, loaded, footer }: KpiCellProps) {
  return (
    <div className="flex min-w-0 flex-col bg-[#101018] px-4 py-4 sm:px-5">
      <dt className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597]">{label}</dt>
      <dd className="mt-2 flex min-w-0 flex-1 flex-col">
        {loaded ? (
          <span className="parsory-tabular font-mono text-2xl font-semibold leading-none tracking-[-0.03em] text-[#F3F4F8] sm:text-[1.75rem]">
            {value}
          </span>
        ) : (
          <span aria-hidden="true" className="block h-7 w-14 rounded-md bg-white/[0.05]" />
        )}
        {footer}
        <span className="mt-2 truncate text-[11px] text-[#9BA3B3]">{loaded ? detail : "Loading…"}</span>
      </dd>
    </div>
  );
}

interface DashboardKpisProps {
  projects: ProjectSummary[];
  scans: ScanResult[];
  apiKeys: ApiKeySummary[];
  loaded: boolean;
}

/** Top-line workspace telemetry as one flat, hairline-divided stat row. */
export function DashboardKpis({ projects, scans, apiKeys, loaded }: DashboardKpisProps) {
  const weekly = projects.filter((project) => project.scanFrequency === "weekly").length;

  // Prefer monitored-domain scores; fall back to the latest completed scan per domain.
  const projectScores = projects
    .map((project) => project.lastScore)
    .filter((score): score is number => score !== null);
  const latestByDomain = new Map<string, number>();
  for (const scan of scans) {
    if (scan.status !== "completed" || scan.agentReadabilityScore === null) continue;
    if (!latestByDomain.has(scan.normalizedDomain)) latestByDomain.set(scan.normalizedDomain, scan.agentReadabilityScore);
  }
  const usingProjects = projectScores.length > 0;
  const scoreSample = usingProjects ? projectScores : [...latestByDomain.values()];
  const average =
    scoreSample.length > 0 ? Math.round(scoreSample.reduce((sum, score) => sum + score, 0) / scoreSample.length) : null;
  const averageTier = average === null ? null : getScoreTier(average);

  const completed = scans.filter((scan) => scan.status === "completed").length;
  const failed = scans.filter((scan) => scan.status === "failed").length;
  const activeKeys = apiKeys.filter((key) => !key.revokedAt).length;
  const revokedKeys = apiKeys.length - activeKeys;

  return (
    <dl
      aria-label="Workspace summary"
      className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.06] lg:grid-cols-4"
    >
      <KpiCell label="Monitored domains" value={projects.length} detail={`${weekly} on weekly cadence`} loaded={loaded} />
      <KpiCell
        label="Avg readability"
        value={
          average === null ? (
            <span className="text-[#7D8597]">&mdash;</span>
          ) : (
            <>
              {average}
              <span className="ml-1 text-sm font-normal text-[#7D8597]">/100</span>
            </>
          )
        }
        footer={
          averageTier && average !== null ? (
            <span aria-hidden="true" className="mt-2.5 block h-1 overflow-hidden rounded-full bg-white/[0.07]">
              <span className="block h-full rounded-full" style={{ width: `${average}%`, backgroundColor: averageTier.accent }} />
            </span>
          ) : undefined
        }
        detail={
          averageTier
            ? `${averageTier.label} · ${scoreSample.length} ${usingProjects ? "monitored" : "scanned"} domain${scoreSample.length === 1 ? "" : "s"}`
            : "No completed scans yet"
        }
        loaded={loaded}
      />
      <KpiCell
        label="Total scans"
        value={
          <>
            {scans.length}
            {scans.length >= HISTORY_LIMIT && <span className="text-[#7D8597]">+</span>}
          </>
        }
        detail={`${completed} completed · ${failed} failed`}
        loaded={loaded}
      />
      <KpiCell
        label="Active API keys"
        value={activeKeys}
        detail={revokedKeys > 0 ? `${revokedKeys} revoked` : "Bearer prs_live_… tokens"}
        loaded={loaded}
      />
    </dl>
  );
}
