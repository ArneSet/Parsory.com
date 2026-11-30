"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, ExternalLink, Radio, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils/cn";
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

const STAGE_COPY: Record<ScanStatus, { tag: string; verb: string; message: string }> = {
  queued: { tag: "queued", verb: "Queued", message: "Scan accepted · waiting for a sandboxed worker" },
  parse: { tag: "parse", verb: "Parsing", message: stageDescription("parse") },
  perceive: { tag: "perceive", verb: "Perceiving", message: stageDescription("perceive") },
  analyze: { tag: "analyze", verb: "Analyzing", message: stageDescription("analyze") },
  signalize: { tag: "signalize", verb: "Signalizing", message: stageDescription("signalize") },
  completed: { tag: "done", verb: "Finalizing", message: "Scan complete · loading the report" },
  failed: { tag: "failed", verb: "Failed", message: "Scan failed" },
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

function formatOffset(at: string | null, origin: string): string {
  if (!at) return "··.··s";
  const ms = new Date(at).getTime() - new Date(origin).getTime();
  if (Number.isNaN(ms)) return "··.··s";
  const seconds = Math.max(0, ms) / 1000;
  return seconds >= 100 ? `+${Math.round(seconds)}s` : `+${seconds.toFixed(2)}s`;
}

/* ------------------------------------------------------------------------ */
/* Live elapsed clock: null on the server and during hydration (no mismatch) */
/* ------------------------------------------------------------------------ */

const TICK_MS = 100;
const subscribeTicker = (notify: () => void) => {
  const id = setInterval(notify, TICK_MS);
  return () => clearInterval(id);
};
const getTick = () => Math.floor(Date.now() / TICK_MS) * TICK_MS;
const getServerTick = () => null;

function formatClock(ms: number): string {
  const safe = Math.max(0, ms);
  const minutes = Math.floor(safe / 60_000);
  const seconds = Math.floor((safe % 60_000) / 1000);
  const tenths = Math.floor((safe % 1000) / 100);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${tenths}`;
}

interface LiveScanChamberProps {
  scan: ScanResult;
  currentStatus: ScanStatus;
  streamEvent: ScanStreamEvent | null;
}

/**
 * In-progress state as a build-log terminal: target + live elapsed clock, the
 * four-stage pipeline (01 Parse → 04 Signalize) and a monospace log fed by the
 * SSE stream (falling back to polled status when the stream is buffered).
 * Parents key it by scan id, so a rescan always starts with a fresh log.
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

  const now = useSyncExternalStore(subscribeTicker, getTick, getServerTick);
  const startedAt = new Date(scan.createdAt).getTime();
  const elapsed = now === null || Number.isNaN(startedAt) ? "--:--.-" : formatClock(now - startedAt);

  const copy = STAGE_COPY[currentStatus];
  const progress =
    streamEvent && streamEvent.status === currentStatus ? streamEvent.progress : STATUS_PROGRESS[currentStatus];
  const stageIndex =
    currentStatus === "completed" ? PIPELINE_STAGES.length : PIPELINE_STAGES.findIndex((stage) => stage.id === currentStatus);
  const liveIndex = LIVE_ORDER.indexOf(currentStatus);
  const nextStatus = liveIndex >= 0 ? LIVE_ORDER[liveIndex + 1] : undefined;
  const awaiting = nextStatus ? STAGE_COPY[nextStatus].tag : "the full report";

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
      <section aria-labelledby="live-scan-title" className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101018]">
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#9BA3B3]">
              <span aria-hidden="true" className="parsory-spinner h-3 w-3 text-[#A9A1FF]" />
              Live scan
            </p>
            <h1 id="live-scan-title" className="mt-2 min-w-0 font-display text-xl font-semibold tracking-[-0.02em] text-[#F3F4F8] sm:text-2xl">
              {copy.verb} <span className="[overflow-wrap:anywhere]">{scan.normalizedDomain}</span>
            </h1>
            <a
              href={scan.targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded font-mono text-xs text-[#9BA3B3] outline-none transition-colors hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
            >
              <span className="min-w-0 truncate">{scan.targetUrl}</span>
              <ExternalLink aria-hidden="true" className="h-3 w-3 shrink-0" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7D8597]">Elapsed</p>
            <p className="parsory-tabular mt-1 font-mono text-lg font-medium text-[#F3F4F8]" aria-hidden="true">
              {elapsed}
            </p>
          </div>
        </div>

        <ol aria-label="Scan pipeline" className="grid grid-cols-2 gap-px border-t border-white/[0.06] bg-white/[0.06] sm:grid-cols-4">
          {PIPELINE_STAGES.map((stage, index) => {
            const state = index < stageIndex ? "done" : index === stageIndex ? "active" : "pending";
            return (
              <li
                key={stage.id}
                aria-current={state === "active" ? "step" : undefined}
                className="min-w-0 bg-[#101018] px-4 py-3"
              >
                <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597]">
                  {state === "done" ? (
                    <Check aria-hidden="true" className="h-3 w-3 text-[#34D399]" strokeWidth={3} />
                  ) : state === "active" ? (
                    <span aria-hidden="true" className="parsory-spinner h-2.5 w-2.5 text-[#A9A1FF]" />
                  ) : (
                    <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border border-[#5F6678]" />
                  )}
                  <span className="parsory-tabular">{String(index + 1).padStart(2, "0")}</span>
                  <span className="sr-only">
                    {state === "done" ? "complete" : state === "active" ? "in progress" : "pending"}
                  </span>
                </p>
                <p
                  className={cn(
                    "mt-1 text-[13px] font-medium",
                    state === "pending" ? "text-[#7D8597]" : "text-[#E6E9F5]",
                  )}
                >
                  {stage.label}
                </p>
              </li>
            );
          })}
        </ol>
        <div
          role="progressbar"
          aria-label="Scan progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="relative h-0.5 bg-white/[0.06]"
        >
          <span
            className="absolute inset-y-0 left-0 bg-[#6A5CFF] transition-[width] duration-700 ease-out motion-reduce:transition-none"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="bg-[#0B0B12]">
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-2.5">
            <p className="flex min-w-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#7D8597]">
              <Radio aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{streamEvent ? "Event stream · SSE" : "Connecting to event stream"}</span>
            </p>
            <p className="parsory-tabular shrink-0 font-mono text-[11px] text-[#C9CEDB]">{progress}%</p>
          </div>

          <div role="log" aria-label="Scan event stream" className="max-h-80 overflow-auto px-4 py-3 font-mono text-[11px] leading-5 sm:text-xs">
            <ol className="space-y-1">
              {log.map((entry, index) => {
                const isCurrent = index === log.length - 1;
                return (
                  <li key={`${entry.status}-${index}`} className="parsory-rise-in flex gap-3">
                    <span className="parsory-tabular w-[4.25rem] shrink-0 text-[#5F6678]">
                      {formatOffset(entry.at, scan.createdAt)}
                    </span>
                    <p className="min-w-0 flex-1 break-words sm:flex sm:gap-2">
                      <span
                        className={cn(
                          "mr-2 inline-block w-[5.25rem] sm:mr-0 sm:shrink-0",
                          isCurrent ? "text-[#A9A1FF]" : "text-[#7D8597]",
                        )}
                      >
                        {STAGE_COPY[entry.status].tag}
                      </span>
                      <span className="min-w-0">
                        <span className={isCurrent ? "text-[#E6E9F5]" : "text-[#9BA3B3]"}>{entry.message}</span>
                        {entry.source === "inferred" && <span className="ml-2 text-[#5F6678]">(completed between updates)</span>}
                      </span>
                    </p>
                  </li>
                );
              })}
              <li aria-hidden="true" className="flex gap-3 text-[#7D8597]">
                <span className="w-[4.25rem] shrink-0" />
                <p className="min-w-0 flex-1 sm:pl-[5.75rem]">
                  <span className="parsory-caret mr-1.5 inline-block h-3.5 w-[7px] translate-y-0.5 bg-[#C9CEDB]" />
                  awaiting {awaiting}&hellip;
                </p>
              </li>
            </ol>
          </div>
        </div>

        <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/[0.06] px-5 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
            SSRF shield
          </span>
          <span>Sandboxed Chromium</span>
          <span>Non-root worker</span>
          <span className="normal-case tracking-normal sm:ml-auto">The report opens automatically</span>
        </p>
      </section>
    </div>
  );
}
