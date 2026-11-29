"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Download, History, TrendingDown, TrendingUp } from "lucide-react";
import { clampScore } from "@/components/score/score-tier";
import { ScorePill } from "@/components/score/ScorePill";
import { GHOST_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { cn } from "@/lib/utils/cn";
import { formatDuration } from "@/lib/utils/url";
import type { ScanResult } from "@/types/scan";
import { ScoreTrendChart, type TrendPoint } from "./ScoreTrendChart";

const TREND_WINDOW = 24;

interface HistoryTabProps {
  scans: ScanResult[];
  loaded: boolean;
  onDownloadFixPack: (scanId: string, domain: string) => Promise<void>;
}

function StatusBadge({ status }: { status: ScanResult["status"] }) {
  const meta =
    status === "completed"
      ? { label: "Completed", color: "#34D399", ink: "#34D399" }
      : status === "failed"
        ? { label: "Failed", color: "#F43F5E", ink: "#FB7185" }
        : { label: status === "queued" ? "Queued" : `Scanning · ${status}`, color: "#A855F7", ink: "#C4A1FF" };
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]" style={{ color: meta.ink }}>
      <span
        aria-hidden="true"
        className={cn("h-1.5 w-1.5 rounded-full", status !== "completed" && status !== "failed" && "animate-pulse motion-reduce:animate-none")}
        style={{ backgroundColor: meta.color, boxShadow: `0 0 6px ${meta.color}` }}
      />
      {meta.label}
    </span>
  );
}

function TrendStat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#9BA3B3]">{label}</dt>
      <dd className="parsory-tabular mt-1 truncate font-mono text-lg font-semibold text-[#E6E9F5]">{value}</dd>
    </div>
  );
}

export function HistoryTab({ scans, loaded, onDownloadFixPack }: HistoryTabProps) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const completed = scans.filter((scan) => scan.status === "completed" && scan.agentReadabilityScore !== null);
  const trend: TrendPoint[] = completed
    .map((scan) => ({
      id: scan.id,
      domain: scan.normalizedDomain,
      score: clampScore(scan.agentReadabilityScore),
      at: scan.completedAt ?? scan.createdAt,
    }))
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(-TREND_WINDOW);

  const latest = trend[trend.length - 1];
  const best = trend.length > 0 ? Math.max(...trend.map((point) => point.score)) : null;
  const average = trend.length > 0 ? Math.round(trend.reduce((sum, point) => sum + point.score, 0) / trend.length) : null;
  // Change since the previous scan of the same domain (cross-domain deltas would mislead).
  const previousSameDomain = latest
    ? [...trend].reverse().find((point) => point.domain === latest.domain && point.id !== latest.id)
    : undefined;
  const delta = latest && previousSameDomain ? latest.score - previousSameDomain.score : null;

  const download = async (scan: ScanResult) => {
    setDownloadingId(scan.id);
    try {
      await onDownloadFixPack(scan.id, scan.normalizedDomain);
    } finally {
      setDownloadingId(null);
    }
  };

  if (!loaded) {
    return (
      <div aria-hidden="true" className="flex flex-col gap-4">
        <div className="h-72 animate-pulse rounded-3xl bg-[#131320] motion-reduce:animate-none" />
        <div className="h-56 animate-pulse rounded-3xl bg-[#131320] motion-reduce:animate-none" />
      </div>
    );
  }

  if (scans.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-white/[0.12] bg-white/[0.015] px-6 py-12 text-center">
        <span
          aria-hidden="true"
          className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] text-[#A9A1FF]"
        >
          <History className="h-5 w-5" />
        </span>
        <p className="mt-4 font-display text-base font-semibold text-[#E6E9F5]">No scans recorded yet</p>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#9BA3B3]">
          Run your first scan from the{" "}
          <Link href="/" className="text-[#C4A1FF] underline-offset-2 hover:underline">
            Scanner
          </Link>
          . Every report lands here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="trend-title" className={cn(PANEL_CLASS, "p-5 sm:p-6")}>
        <PanelHeader
          titleId="trend-title"
          icon={<TrendingUp className="h-4 w-4 text-[#C4A1FF]" />}
          title="Agent readability trend"
          description={`Last ${trend.length} completed scan${trend.length === 1 ? "" : "s"}, oldest to newest`}
        />

        {trend.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-dashed border-white/[0.1] px-4 py-8 text-center text-sm text-[#9BA3B3]">
            No completed scans yet. Scores appear here once a scan finishes.
          </p>
        ) : (
          <>
            <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <TrendStat label="Latest" value={latest ? `${latest.score}/100` : "—"} />
              <TrendStat label="Best" value={best === null ? "—" : `${best}/100`} />
              <TrendStat label="Average" value={average === null ? "—" : `${average}/100`} />
              <TrendStat
                label={latest ? `vs last ${latest.domain} scan` : "Change"}
                value={
                  delta === null ? (
                    <span className="text-sm font-normal text-[#9BA3B3]">First scan</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      {delta >= 0 ? (
                        <TrendingUp aria-hidden="true" className="h-4 w-4 text-[#34D399]" />
                      ) : (
                        <TrendingDown aria-hidden="true" className="h-4 w-4 text-[#FB7185]" />
                      )}
                      {delta > 0 ? `+${delta}` : delta}
                      <span className="sr-only">{delta >= 0 ? "points up" : "points down"}</span>
                    </span>
                  )
                }
              />
            </dl>
            <div className="mt-5">
              <ScoreTrendChart
                points={trend}
                label={`Agent readability across ${trend.length} completed scans, latest ${latest?.score ?? 0} out of 100`}
              />
            </div>
            {trend.length === 1 && (
              <p className="mt-3 text-center text-xs text-[#9BA3B3]">Run another scan to start a trend line.</p>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="history-title" className={cn(PANEL_CLASS, "p-2 sm:p-3")}>
        <h2 id="history-title" className="sr-only">
          Scan history
        </h2>
        <div
          aria-hidden="true"
          className="hidden grid-cols-[minmax(0,1fr)_6rem_5.5rem_4.5rem_5.5rem_11rem] gap-4 px-4 pb-2 pt-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9BA3B3] md:grid"
        >
          <span>Domain / URL</span>
          <span>Agent score</span>
          <span>Metadata</span>
          <span>Duration</span>
          <span>When</span>
          <span className="text-right">Actions</span>
        </div>
        <ul className="flex flex-col gap-1.5">
          {scans.map((scan) => (
            <li
              key={scan.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 rounded-2xl border border-white/[0.05] bg-white/[0.015] px-4 py-3 transition-colors hover:bg-white/[0.035] md:grid-cols-[minmax(0,1fr)_6rem_5.5rem_4.5rem_5.5rem_11rem] md:gap-x-4"
            >
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2">
                  <Link
                    href={`/scan/${scan.id}`}
                    className="min-w-0 truncate font-mono text-sm font-semibold text-[#E6E9F5] outline-none hover:text-[#C4A1FF] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
                  >
                    {scan.normalizedDomain}
                  </Link>
                  <span className="hidden shrink-0 md:inline">
                    <StatusBadge status={scan.status} />
                  </span>
                </div>
                <p className="mt-0.5 truncate font-mono text-[11px] text-[#9BA3B3]">{scan.targetUrl}</p>
                <p className="parsory-tabular mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] text-[#9BA3B3] md:hidden">
                  <StatusBadge status={scan.status} />
                  <span aria-hidden="true">&middot;</span>
                  <span>{formatDuration(scan.durationMs)}</span>
                  <span aria-hidden="true">&middot;</span>
                  <RelativeTime iso={scan.createdAt} />
                  {scan.metadataIntegrityScore !== null && (
                    <>
                      <span aria-hidden="true">&middot;</span>
                      <span>Meta {scan.metadataIntegrityScore}/100</span>
                    </>
                  )}
                </p>
              </div>

              <div className="justify-self-end md:justify-self-start">
                <ScorePill score={scan.agentReadabilityScore} />
              </div>
              <span className="parsory-tabular hidden font-mono text-xs text-[#C9CEDB] md:block">
                {scan.metadataIntegrityScore !== null ? `${scan.metadataIntegrityScore}/100` : "—"}
              </span>
              <span className="parsory-tabular hidden font-mono text-xs text-[#9BA3B3] md:block">
                {formatDuration(scan.durationMs)}
              </span>
              <span className="hidden font-mono text-xs text-[#9BA3B3] md:block">
                <RelativeTime iso={scan.createdAt} />
              </span>

              <div className="col-span-2 flex items-center gap-2 md:col-span-1 md:justify-end">
                <Link href={`/scan/${scan.id}`} className={cn(GHOST_BUTTON, "h-8 px-3 text-xs")}>
                  Report
                  <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
                {scan.status === "completed" && (
                  <button
                    type="button"
                    disabled={downloadingId === scan.id}
                    onClick={() => void download(scan)}
                    aria-label={`Download Fix-Pack ZIP for ${scan.normalizedDomain}`}
                    className={cn(SECONDARY_BUTTON, "h-8 px-3 text-xs")}
                  >
                    <Download aria-hidden="true" className="h-3.5 w-3.5 text-[#A9A1FF]" />
                    {downloadingId === scan.id ? "Building…" : "ZIP"}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
