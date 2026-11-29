import type { ReactNode } from "react";
import { Gauge, Globe, KeyRound, ScanLine } from "lucide-react";
import { getScoreTier } from "@/components/score/score-tier";
import { PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { ApiKeySummary, ProjectSummary, ScanResult } from "@/types/scan";

/** API page size used by the dashboard history fetch. */
const HISTORY_LIMIT = 50;

interface KpiTileProps {
  label: string;
  icon: ReactNode;
  value: ReactNode;
  detail: ReactNode;
  loaded: boolean;
  footer?: ReactNode;
}

function KpiTile({ label, icon, value, detail, loaded, footer }: KpiTileProps) {
  return (
    <div className={cn(PANEL_CLASS, "flex flex-col p-4 sm:p-5")}>
      <p className="flex min-w-0 items-center gap-2 text-xs font-medium text-[#C9CEDB]">
        <span aria-hidden="true" className="shrink-0">
          {icon}
        </span>
        <span className="truncate">{label}</span>
      </p>
      {loaded ? (
        <p className="parsory-tabular mt-3 font-mono text-[1.75rem] font-semibold leading-none tracking-[-0.03em] text-[#E6E9F5] sm:text-[2rem]">
          {value}
        </p>
      ) : (
        <span aria-hidden="true" className="mt-3 block h-8 w-16 animate-pulse rounded-lg bg-white/[0.06] motion-reduce:animate-none" />
      )}
      <div className="mt-auto pt-3">
        {footer}
        <p className="mt-2 truncate text-[11px] text-[#9BA3B3]">{loaded ? detail : "Loading…"}</p>
      </div>
    </div>
  );
}

interface DashboardKpisProps {
  projects: ProjectSummary[];
  scans: ScanResult[];
  apiKeys: ApiKeySummary[];
  loaded: boolean;
}

/** Top-line workspace telemetry: four stat tiles with tabular figures. */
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
    <section aria-label="Workspace summary" className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      <KpiTile
        label="Monitored Domains"
        icon={<Globe className="h-4 w-4 text-[#A9A1FF]" />}
        value={projects.length}
        detail={`${weekly} on weekly cadence`}
        loaded={loaded}
      />
      <KpiTile
        label="Avg Readability Score"
        icon={<Gauge className="h-4 w-4 text-[#A9A1FF]" />}
        value={
          average === null ? (
            <span className="text-[#9BA3B3]">&mdash;</span>
          ) : (
            <>
              {average}
              <span className="ml-1 text-sm font-normal text-[#9BA3B3]">/100</span>
            </>
          )
        }
        footer={
          averageTier && average !== null ? (
            <span aria-hidden="true" className="block h-1 overflow-hidden rounded-full" style={{ backgroundColor: `${averageTier.accent}26` }}>
              <span
                className="block h-full rounded-full"
                style={{ width: `${average}%`, backgroundColor: averageTier.accent, boxShadow: `0 0 8px ${averageTier.accent}` }}
              />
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
      <KpiTile
        label="Total Scans"
        icon={<ScanLine className="h-4 w-4 text-[#A9A1FF]" />}
        value={
          <>
            {scans.length}
            {scans.length >= HISTORY_LIMIT && <span className="text-[#9BA3B3]">+</span>}
          </>
        }
        detail={`${completed} completed · ${failed} failed`}
        loaded={loaded}
      />
      <KpiTile
        label="Active API Keys"
        icon={<KeyRound className="h-4 w-4 text-[#A9A1FF]" />}
        value={activeKeys}
        detail={revokedKeys > 0 ? `${revokedKeys} revoked` : "Bearer prs_live_… tokens"}
        loaded={loaded}
      />
    </section>
  );
}
