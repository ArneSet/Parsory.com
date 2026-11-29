"use client";

import { useState } from "react";
import { ExternalLink, Globe, Radio, ShieldCheck } from "lucide-react";
import { PipelineProgressBar } from "@/components/scanner/PipelineProgressBar";
import { PIPELINE_STAGES, type ScanResult, type ScanStatus, type ScanStreamEvent } from "@/types/scan";

type TickerSource = "sse" | "snapshot" | "poll" | "inferred";

interface TickerEntry {
  status: ScanStatus;
  message: string;
  /** Server timestamp of the event, when the stream delivered one. */
  at: string | null;
  source: TickerSource;
}

const LIVE_ORDER: ScanStatus[] = ["queued", "parse", "perceive", "analyze", "signalize"];

const STAGE_COPY: Record<ScanStatus, { tag: string; verb: string; ink: string; message: string }> = {
  queued: { tag: "Queued", verb: "Queuing", ink: "#9BA3B3", message: "Scan accepted · waiting for a sandboxed worker" },
  parse: { tag: "Parse", verb: "Parsing", ink: "#A9A1FF", message: stageDescription("parse") },
  perceive: { tag: "Perceive", verb: "Perceiving", ink: "#C4A1FF", message: stageDescription("perceive") },
  analyze: { tag: "Analyze", verb: "Analyzing", ink: "#F0A3C0", message: stageDescription("analyze") },
  signalize: { tag: "Signalize", verb: "Signalizing", ink: "#FFB27A", message: stageDescription("signalize") },
  completed: { tag: "Complete", verb: "Finalizing", ink: "#34D399", message: "Scan complete" },
  failed: { tag: "Failed", verb: "Failed", ink: "#FB7185", message: "Scan failed" },
};

/** Worker-reported progress per stage (mirrors the SSE payloads). */
const STATUS_PROGRESS: Record<ScanStatus, number> = {
  queued: 8,
  parse: 20,
  perceive: 50,
  analyze: 78,
  signalize: 95,
  completed: 100,
  failed: 100,
};

function stageDescription(stage: string): string {
  return PIPELINE_STAGES.find((item) => item.id === stage)?.description ?? "";
}

function entryFor(status: ScanStatus, event: ScanStreamEvent | null): TickerEntry {
  if (event && event.status === status) {
    const generic = /^pipeline stage:/i.test(event.message);
    return {
      status,
      message: generic ? STAGE_COPY[status].message : event.message,
      at: event.timestamp,
      source: generic ? "snapshot" : "sse",
    };
  }
  return { status, message: STAGE_COPY[status].message, at: null, source: "poll" };
}

/** Append one stage, merging repeats and back-filling stages the client never saw. */
function appendEntry(log: TickerEntry[], entry: TickerEntry): TickerEntry[] {
  const last = log[log.length - 1];
  const nextIndex = LIVE_ORDER.indexOf(entry.status);
  if (!last || nextIndex < 0) return log;

  if (last.status === entry.status) {
    const upgrade = entry.source === "sse" && last.source !== "sse";
    return upgrade ? [...log.slice(0, -1), { ...entry, at: last.at ?? entry.at }] : log;
  }

  const lastIndex = LIVE_ORDER.indexOf(last.status);
  if (nextIndex < lastIndex) return log;
  const skipped = LIVE_ORDER.slice(lastIndex + 1, nextIndex).map(
    (status): TickerEntry => ({ status, message: STAGE_COPY[status].message, at: null, source: "inferred" }),
  );
  return [...log, ...skipped, entry];
}

function seedLog(scan: ScanResult, status: ScanStatus, event: ScanStreamEvent | null): TickerEntry[] {
  const queued: TickerEntry = { status: "queued", message: STAGE_COPY.queued.message, at: scan.createdAt, source: "snapshot" };
  return status === "queued" ? [queued] : appendEntry([queued], entryFor(status, event));
}

function formatElapsed(at: string | null, origin: string): string {
  if (!at) return "··.··s";
  const ms = new Date(at).getTime() - new Date(origin).getTime();
  if (Number.isNaN(ms)) return "··.··s";
  const seconds = Math.max(0, ms) / 1000;
  return seconds >= 100 ? `+${Math.round(seconds)}s` : `+${seconds.toFixed(2)}s`;
}

interface LiveScanChamberProps {
  scan: ScanResult;
  currentStatus: ScanStatus;
  streamEvent: ScanStreamEvent | null;
}

/**
 * Cinematic in-progress state: the orbital Ribbon-P spinner, target badge,
 * 4-stage telemetry rail and a monospace ticker fed by the SSE stream
 * (falling back to polled status when the stream is buffered or blocked).
 */
export function LiveScanChamber({ scan, currentStatus, streamEvent }: LiveScanChamberProps) {
  const [log, setLog] = useState(() => seedLog(scan, currentStatus, streamEvent));
  const signature = `${currentStatus}|${streamEvent?.status ?? ""}|${streamEvent?.timestamp ?? ""}`;
  const [seenSignature, setSeenSignature] = useState(signature);
  if (signature !== seenSignature) {
    // Store-info-from-previous-render pattern: no effect, no extra commit.
    setSeenSignature(signature);
    setLog((previous) => appendEntry(previous, entryFor(currentStatus, streamEvent)));
  }

  const copy = STAGE_COPY[currentStatus];
  const progress =
    streamEvent && streamEvent.status === currentStatus ? streamEvent.progress : STATUS_PROGRESS[currentStatus];
  const currentIndex = LIVE_ORDER.indexOf(currentStatus);
  const nextStatus = currentIndex >= 0 ? LIVE_ORDER[currentIndex + 1] : undefined;
  const awaiting = nextStatus ? STAGE_COPY[nextStatus].tag.toLowerCase() : "the full report";

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
      <section
        aria-labelledby="live-scan-title"
        className="parsory-glass-strong parsory-specular relative isolate rounded-[2rem] px-5 pb-6 pt-9 text-center sm:px-10 sm:pb-9 sm:pt-12"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
          <div className="absolute inset-0 bg-[radial-gradient(55%_45%_at_50%_0%,rgba(106,92,255,0.3),transparent_70%),radial-gradient(40%_40%_at_85%_100%,rgba(255,138,61,0.14),transparent_70%)]" />
          <div className="parsory-mesh-grid absolute inset-0 opacity-70" />
          <div className="parsory-noise absolute inset-0" />
          <div className="parsory-css-sweep absolute inset-y-0 left-0 w-24 bg-[linear-gradient(90deg,transparent,rgba(106,92,255,0.12),rgba(255,138,61,0.16),transparent)] blur-xl" />
        </div>
        <div aria-hidden="true" className="parsory-hairline absolute inset-x-12 top-0" />

        <div className="relative mx-auto flex h-[72px] w-[72px] items-center justify-center">
          <span
            aria-hidden="true"
            className="parsory-breathe absolute -inset-5 rounded-full bg-[radial-gradient(circle,rgba(168,85,247,0.42),rgba(106,92,255,0.14)_55%,transparent_72%)]"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/ui/loading.svg" alt="" aria-hidden="true" width={72} height={72} className="relative h-[72px] w-[72px]" />
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 font-mono text-[11px] uppercase tracking-[0.24em] text-[#34D399]">
          <span aria-hidden="true" className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#34D399] opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#34D399]" />
          </span>
          Live deterministic scan
        </p>
        <h1
          id="live-scan-title"
          className="mt-3 font-display text-2xl font-bold tracking-[-0.03em] text-[#E6E9F5] sm:text-[2rem]"
        >
          {copy.verb} <span className="parsory-gradient-text">{scan.normalizedDomain}</span>
        </h1>

        <a
          href={scan.targetUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mx-auto mt-4 inline-flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-[#0B0B12]/70 py-1.5 pl-1.5 pr-3.5 text-left outline-none transition-colors hover:border-[#6A5CFF]/50 focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#6A5CFF]/20 text-[#A9A1FF]">
            <Globe aria-hidden="true" className="h-3.5 w-3.5" />
          </span>
          <span className="min-w-0 truncate font-mono text-xs text-[#E6E9F5]/90">{scan.targetUrl}</span>
          <ExternalLink aria-hidden="true" className="h-3 w-3 shrink-0 text-[#9BA3B3]" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>

        <div className="mx-auto mt-9 max-w-xl">
          <PipelineProgressBar currentStatus={currentStatus} />
        </div>

        <div className="mt-9 overflow-hidden rounded-2xl border border-white/[0.07] bg-[#07070C]/90 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-2.5">
            <p className="flex min-w-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9BA3B3]">
              <Radio aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
              <span className="truncate">{streamEvent ? "SSE event stream" : "Connecting to event stream"}</span>
            </p>
            <p className="parsory-tabular flex shrink-0 items-center gap-2 font-mono text-[11px] text-[#E6E9F5]">
              <span className="relative h-1 w-14 overflow-hidden rounded-full bg-white/[0.07]" aria-hidden="true">
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-[linear-gradient(90deg,#6A5CFF,#A855F7,#FF8A3D)] transition-[width] duration-700"
                  style={{ width: `${progress}%` }}
                />
              </span>
              {progress}%
            </p>
          </div>

          <div role="log" aria-label="Scan event stream" className="px-4 py-3 font-mono text-[11px] leading-5 sm:text-xs">
            <ol className="space-y-1">
              {log.map((entry, index) => {
                const stage = STAGE_COPY[entry.status];
                const isCurrent = index === log.length - 1;
                return (
                  <li key={`${entry.status}-${index}`} className="parsory-rise-in flex gap-3">
                    <span className="parsory-tabular w-[4.25rem] shrink-0 text-[#9BA3B3]/80">
                      {formatElapsed(entry.at, scan.createdAt)}
                    </span>
                    <p className="min-w-0 flex-1 break-words sm:flex sm:gap-2">
                      <span
                        className="mr-2 inline-block w-[5.25rem] uppercase tracking-[0.12em] sm:mr-0 sm:shrink-0"
                        style={{ color: stage.ink }}
                      >
                        {stage.tag}
                      </span>
                      <span className="min-w-0">
                        <span className={isCurrent ? "text-[#E6E9F5]" : "text-[#E6E9F5]/60"}>{entry.message}</span>
                        {entry.source === "inferred" && (
                          <span className="ml-2 text-[#9BA3B3]/70">(completed between updates)</span>
                        )}
                      </span>
                    </p>
                  </li>
                );
              })}
              <li aria-hidden="true" className="flex gap-3 text-[#9BA3B3]">
                <span className="w-[4.25rem] shrink-0" />
                <p className="min-w-0 flex-1 sm:pl-[5.75rem]">
                  <span className="parsory-caret mr-1.5 inline-block h-3.5 w-[7px] translate-y-0.5 bg-[#A855F7]" />
                  awaiting {awaiting}&hellip;
                </p>
              </li>
            </ol>
          </div>
        </div>

        <p className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9BA3B3]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-[#34D399]" />
            SSRF shield active
          </span>
          <span aria-hidden="true" className="text-[#9BA3B3]/40">&bull;</span>
          <span>Sandboxed Chromium</span>
          <span aria-hidden="true" className="text-[#9BA3B3]/40">&bull;</span>
          <span>Results open automatically</span>
        </p>
      </section>
    </div>
  );
}
