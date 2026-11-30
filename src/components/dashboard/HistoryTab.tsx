"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, Download, History } from "lucide-react";
import { ScorePill } from "@/components/score/ScorePill";
import { GHOST_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { PANEL_CLASS } from "@/components/ui/panel";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { cn } from "@/lib/utils/cn";
import { formatDuration } from "@/lib/utils/url";
import type { ScanResult } from "@/types/scan";
import { ALL_DOMAINS, defaultDomainFilter, describeTrend, domainOptions, trendPoints } from "./history-model";
import { ScoreTrendChart } from "./ScoreTrendChart";

const FILTER_ID = "history-domain-filter";

interface HistoryTabProps {
  scans: ScanResult[];
  loaded: boolean;
  onDownloadFixPack: (scanId: string, domain: string) => Promise<void>;
}

function StatusBadge({ status }: { status: ScanResult["status"] }) {
  const meta =
    status === "completed"
      ? { label: "Completed", color: "#34D399" }
      : status === "failed"
        ? { label: "Failed", color: "#FB7185" }
        : { label: status === "queued" ? "Queued" : `Scanning · ${status}`, color: "#A9A1FF" };
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em]" style={{ color: meta.color }}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
      {meta.label}
    </span>
  );
}

function TrendStat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0 bg-[#101018] px-4 py-3">
      <dt className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597]">{label}</dt>
      <dd className="parsory-tabular mt-1 truncate font-mono text-base font-semibold text-[#F3F4F8]">{value}</dd>
    </div>
  );
}

export function HistoryTab({ scans, loaded, onDownloadFixPack }: HistoryTabProps) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  // null = not chosen yet: follow the computed default as data arrives.
  const [chosenDomain, setChosenDomain] = useState<string | null>(null);

  const options = domainOptions(scans);
  const fallback = defaultDomainFilter(options);
  const domain =
    chosenDomain !== null && (chosenDomain === ALL_DOMAINS || options.some((option) => option.domain === chosenDomain))
      ? chosenDomain
      : fallback;
  const singleDomain = domain !== ALL_DOMAINS;

  const trend = trendPoints(scans, domain);
  const latest = trend[trend.length - 1];
  const best = trend.length > 0 ? Math.max(...trend.map((point) => point.score)) : null;
  const average = trend.length > 0 ? Math.round(trend.reduce((sum, point) => sum + point.score, 0) / trend.length) : null;
  const change = singleDomain ? describeTrend(trend) : null;
  const visibleScans = singleDomain ? scans.filter((scan) => scan.normalizedDomain === domain) : scans;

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
        <div className="h-72 rounded-2xl border border-white/[0.06] bg-[#101018]" />
        <div className="h-56 rounded-2xl border border-white/[0.06] bg-[#101018]" />
      </div>
    );
  }

  if (scans.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/[0.1] px-6 py-12 text-center">
        <History aria-hidden="true" className="mx-auto h-5 w-5 text-[#7D8597]" />
        <p className="mt-3 font-display text-base font-semibold text-[#E6E9F5]">No scans recorded yet</p>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#9BA3B3]">
          Run your first scan from the{" "}
          <Link href="/" className="text-[#E6E9F5] underline decoration-white/25 underline-offset-2 hover:decoration-white/60">
            scanner
          </Link>
          . Every report lands here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="trend-title" className={cn(PANEL_CLASS, "overflow-hidden")}>
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 id="trend-title" className="font-display text-[15px] font-semibold text-[#E6E9F5]">
              Agent readability trend
            </h2>
            <p className="mt-1 text-xs text-[#9BA3B3]">
              {singleDomain
                ? change
                  ? `${domain}: ${change.text}`
                  : `${domain}: one completed scan so far`
                : `${trend.length} recent completed scan${trend.length === 1 ? "" : "s"} across ${options.length} domain${options.length === 1 ? "" : "s"}, shown individually`}
            </p>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor={FILTER_ID} className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597]">
              Domain
            </label>
            <div className="relative">
              <select
                id={FILTER_ID}
                value={domain}
                onChange={(event) => setChosenDomain(event.target.value)}
                className="h-11 w-full min-w-[14rem] appearance-none rounded-lg border border-white/[0.1] bg-[#09090F] pl-3 pr-9 font-mono text-xs text-[#E6E9F5] outline-none transition-colors hover:border-white/[0.18] focus-visible:border-[#6A5CFF]/70 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/30 sm:h-9"
              >
                <option value={ALL_DOMAINS}>All domains ({scans.length} scans)</option>
                {options.map((option) => (
                  <option key={option.domain} value={option.domain}>
                    {option.domain} ({option.total})
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D8597]" />
            </div>
          </div>
        </div>

        {trend.length === 0 ? (
          <p className="border-t border-white/[0.06] px-5 py-8 text-center text-sm text-[#9BA3B3]">
            No completed scans for this selection yet. Scores appear here once a scan finishes.
          </p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-px border-y border-white/[0.06] bg-white/[0.06] sm:grid-cols-4">
              <TrendStat label={singleDomain ? "Latest" : `Latest · ${latest?.domain ?? ""}`} value={latest ? `${latest.score}/100` : "—"} />
              <TrendStat label="Best" value={best === null ? "—" : `${best}/100`} />
              <TrendStat label="Average" value={average === null ? "—" : `${average}/100`} />
              <TrendStat
                label={singleDomain ? "Change" : "Domains"}
                value={
                  singleDomain ? (
                    change ? (
                      <span style={{ color: change.delta > 0 ? "#34D399" : change.delta < 0 ? "#FB7185" : "#E6E9F5" }}>
                        {change.delta > 0 ? `+${change.delta}` : change.delta < 0 ? `−${Math.abs(change.delta)}` : "±0"}
                      </span>
                    ) : (
                      <span className="text-sm font-normal text-[#9BA3B3]">First scan</span>
                    )
                  ) : (
                    options.length
                  )
                }
              />
            </dl>
            <div className="p-5">
              <ScoreTrendChart
                points={trend}
                mode={singleDomain ? "line" : "bars"}
                label={
                  singleDomain
                    ? `Agent readability of ${domain} across ${trend.length} completed scans, latest ${latest?.score ?? 0} out of 100`
                    : `Agent readability of ${trend.length} individual scans across ${options.length} domains`
                }
              />
              {singleDomain && trend.length === 1 && (
                <p className="mt-3 text-center text-xs text-[#9BA3B3]">Rescan {domain} to start a trend line.</p>
              )}
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="history-title" className={cn(PANEL_CLASS, "overflow-hidden")}>
        <h2 id="history-title" className="sr-only">
          Scan history{singleDomain ? ` for ${domain}` : ""}
        </h2>
        <div
          aria-hidden="true"
          className="hidden grid-cols-[minmax(0,1fr)_6rem_5.5rem_4.5rem_5.5rem_10.5rem] gap-4 border-b border-white/[0.06] px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597] md:grid"
        >
          <span>Domain / URL</span>
          <span>Agent score</span>
          <span>Metadata</span>
          <span>Duration</span>
          <span>When</span>
          <span className="text-right">Actions</span>
        </div>
        <ul className="divide-y divide-white/[0.05]">
          {visibleScans.map((scan) => (
            <li
              key={scan.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-5 py-3 transition-colors hover:bg-white/[0.02] md:grid-cols-[minmax(0,1fr)_6rem_5.5rem_4.5rem_5.5rem_10.5rem] md:gap-x-4"
            >
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2">
                  <Link
                    href={`/scan/${scan.id}`}
                    className="min-w-0 truncate font-mono text-sm font-semibold text-[#E6E9F5] outline-none hover:text-white focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                  >
                    {scan.normalizedDomain}
                  </Link>
                  <span className="hidden shrink-0 md:inline">
                    <StatusBadge status={scan.status} />
                  </span>
                </div>
                <p className="mt-0.5 truncate font-mono text-[11px] text-[#7D8597]">{scan.targetUrl}</p>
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
                <Link href={`/scan/${scan.id}`} className={cn(GHOST_BUTTON, "h-11 flex-1 px-3 text-xs md:h-8 md:flex-none")}>
                  Report
                  <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
                {scan.status === "completed" && (
                  <button
                    type="button"
                    disabled={downloadingId === scan.id}
                    onClick={() => void download(scan)}
                    aria-label={`Download Fix-Pack ZIP for ${scan.normalizedDomain}`}
                    className={cn(SECONDARY_BUTTON, "h-11 flex-1 px-3 text-xs md:h-8 md:flex-none")}
                  >
                    <Download aria-hidden="true" className="h-3.5 w-3.5 text-[#9BA3B3]" />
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
