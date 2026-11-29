"use client";

import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  PIPELINE_STAGES,
  type PipelineStage,
  type ScanStatus,
} from "@/types/scan";

type StageState = "idle" | "active" | "done" | "error";

const STAGE_ORDER: PipelineStage[] = ["parse", "perceive", "analyze", "signalize"];

function getStageState(
  stage: PipelineStage,
  currentStatus: ScanStatus | null,
): StageState {
  if (!currentStatus) return "idle";
  if (currentStatus === "completed") return "done";
  if (currentStatus === "failed") return "error";
  if (currentStatus === "queued") {
    return stage === "parse" ? "active" : "idle";
  }

  const currentIdx = STAGE_ORDER.indexOf(currentStatus);
  const stageIdx = STAGE_ORDER.indexOf(stage);
  if (stageIdx < currentIdx) return "done";
  if (stageIdx === currentIdx) return "active";
  return "idle";
}

/** Fraction (0..1) of the rail between the first and last node that is lit. */
function getRailFill(currentStatus: ScanStatus | null): number {
  if (!currentStatus || currentStatus === "queued") return 0;
  if (currentStatus === "completed" || currentStatus === "failed") return 1;
  const idx = STAGE_ORDER.indexOf(currentStatus);
  return idx <= 0 ? 0 : idx / (STAGE_ORDER.length - 1);
}

export interface PipelineProgressBarProps {
  currentStatus: ScanStatus | null;
  statusMessage?: string | null;
  className?: string;
}

/**
 * Non-interactive horizontal telemetry rail:
 * 01 Parse -> 02 Perceive -> 03 Analyze -> 04 Signalize, joined by an
 * Indigo -> Aurora -> Ember laser beam that fills as the worker advances.
 */
export function PipelineProgressBar({
  currentStatus,
  statusMessage,
  className,
}: PipelineProgressBarProps) {
  const fill = getRailFill(currentStatus);
  const isLive =
    currentStatus !== null &&
    currentStatus !== "completed" &&
    currentStatus !== "failed";
  const isFailed = currentStatus === "failed";
  const stageCount = PIPELINE_STAGES.length;
  // Rail runs from the centre of the first column to the centre of the last.
  const railInset = `${50 / stageCount}%`;

  return (
    <div
      role="group"
      aria-label="Scan pipeline telemetry"
      className={cn("w-full select-none", className)}
    >
      <div className="relative">
        {/* Rail track + laser beam (vertically centred on the 28px nodes) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[13px] h-[2px]"
          style={{ left: railInset, right: railInset }}
        >
          {/* Base track */}
          <div className="absolute inset-0 rounded-full bg-[linear-gradient(90deg,rgba(106,92,255,0.22),rgba(168,85,247,0.2),rgba(255,138,61,0.18))]" />

          {/* Idle: a slow ambient glint keeps the rail alive */}
          {!currentStatus && (
            <div className="absolute inset-0 overflow-hidden rounded-full">
              <div className="parsory-beam-glint-slow absolute inset-y-0 left-0 w-full">
                <div className="h-full w-1/3 bg-[linear-gradient(90deg,transparent,rgba(168,85,247,0.85),rgba(255,138,61,0.9),transparent)]" />
              </div>
            </div>
          )}

          {/* Lit portion of the beam */}
          <div
            className={cn(
              "absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
              isFailed
                ? "bg-[#F43F5E]/60"
                : "bg-[linear-gradient(90deg,#6A5CFF,#A855F7_55%,#FF8A3D)] shadow-[0_0_10px_rgba(168,85,247,0.75),0_0_22px_rgba(106,92,255,0.45)]",
            )}
            style={{ width: `${fill * 100}%` }}
          />

          {/* Live: bright comet racing along the whole beam */}
          {isLive && (
            <div className="absolute -inset-y-[3px] inset-x-0 overflow-hidden">
              <div className="parsory-beam-glint absolute inset-y-0 left-0 w-full">
                <div className="h-full w-1/4 bg-[linear-gradient(90deg,transparent,rgba(230,233,245,0.95),rgba(255,138,61,0.9),transparent)] blur-[1.5px]" />
              </div>
            </div>
          )}
        </div>

        <ol className="relative grid grid-cols-4">
          {PIPELINE_STAGES.map((stage, idx) => {
            const state = getStageState(stage.id, currentStatus);
            return (
              <li
                key={stage.id}
                className="flex flex-col items-center text-center"
                aria-current={state === "active" ? "step" : undefined}
              >
                <StageNode state={state} />
                <div className="mt-2.5 flex flex-col items-center gap-0.5 sm:flex-row sm:gap-1.5">
                  <span
                    className={cn(
                      "parsory-tabular font-mono text-[10px] font-medium tracking-[0.14em] sm:text-[11px]",
                      state === "active"
                        ? "text-[#A855F7]"
                        : state === "done"
                          ? "text-[#34D399]/80"
                          : "text-[#9BA3B3]/60",
                    )}
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span
                    className={cn(
                      "text-xs font-medium tracking-wide transition-colors sm:text-[13px]",
                      state === "active" && "text-[#E6E9F5]",
                      state === "done" && "text-[#E6E9F5]/85",
                      state === "idle" && "text-[#9BA3B3]",
                      state === "error" && "text-[#F43F5E]/90",
                    )}
                  >
                    {stage.label}
                  </span>
                </div>
                <span className="sr-only">
                  {state === "done"
                    ? "completed"
                    : state === "active"
                      ? "in progress"
                      : state === "error"
                        ? "failed"
                        : "pending"}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {statusMessage && (
        <p
          aria-live="polite"
          className="mt-4 text-center font-mono text-[11px] tracking-wide text-[#9BA3B3] sm:text-xs"
        >
          {isLive && (
            <span className="mr-2 inline-block h-1.5 w-1.5 translate-y-[-1px] rounded-full bg-[#34D399] shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
          )}
          {statusMessage}
        </p>
      )}
    </div>
  );
}

function StageNode({ state }: { state: StageState }) {
  if (state === "active") {
    return (
      <span className="relative flex h-7 w-7 items-center justify-center">
        <span className="parsory-breathe absolute -inset-2 rounded-full bg-[radial-gradient(circle,rgba(168,85,247,0.55),rgba(106,92,255,0.15)_55%,transparent_72%)]" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/ui/loading.svg"
          alt=""
          aria-hidden="true"
          width={28}
          height={28}
          className="relative h-7 w-7"
        />
      </span>
    );
  }

  if (state === "done") {
    return (
      <span className="relative flex h-7 w-7 items-center justify-center rounded-full border border-[#34D399]/55 bg-[#0B0B12] shadow-[0_0_14px_-2px_rgba(52,211,153,0.65)]">
        <span className="absolute inset-[3px] rounded-full bg-[#34D399]/15" />
        <Check className="relative h-3.5 w-3.5 text-[#34D399]" strokeWidth={3} />
      </span>
    );
  }

  if (state === "error") {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#F43F5E]/55 bg-[#0B0B12] shadow-[0_0_14px_-2px_rgba(244,63,94,0.55)]">
        <X className="h-3.5 w-3.5 text-[#F43F5E]" strokeWidth={3} />
      </span>
    );
  }

  return (
    <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[rgba(155,163,179,0.28)] bg-[#0B0B12] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#9BA3B3]/45" />
    </span>
  );
}
