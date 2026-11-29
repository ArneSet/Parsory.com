"use client";

import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { ApertureSpinner } from "@/components/brand/ApertureSpinner";
import { cn } from "@/lib/utils/cn";
import {
  PIPELINE_STAGES,
  type PipelineStage,
  type ScanStatus,
} from "@/types/scan";

const STAGE_ORDER: PipelineStage[] = ["parse", "perceive", "analyze", "signalize"];

function getStageState(
  stage: PipelineStage,
  currentStatus: ScanStatus | null,
): "idle" | "active" | "done" | "error" {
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

export interface PipelineProgressBarProps {
  currentStatus: ScanStatus | null;
  statusMessage?: string | null;
  className?: string;
}

export function PipelineProgressBar({
  currentStatus,
  statusMessage,
  className,
}: PipelineProgressBarProps) {
  return (
    <div className={cn("w-full", className)}>
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        {PIPELINE_STAGES.map((stage, idx) => {
          const state = getStageState(stage.id, currentStatus);
          return (
            <div key={stage.id} className="flex items-center gap-2 sm:gap-3">
              <div
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all sm:text-sm",
                  state === "done" &&
                    "border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]",
                  state === "active" &&
                    "border-[#6A5CFF] bg-[#6A5CFF]/15 text-[#E6E9F5] shadow-[0_0_20px_rgba(106,92,255,0.28)]",
                  state === "idle" &&
                    "border-[rgba(155,163,179,0.16)] bg-[#131320]/80 text-[#9BA3B3]",
                  state === "error" &&
                    "border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#F43F5E]",
                )}
              >
                {state === "done" ? (
                  <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
                ) : state === "active" ? (
                  <ApertureSpinner size={16} spinning />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-[#9BA3B3]/60" />
                )}
                <span>{stage.label}</span>
              </div>
              {idx < PIPELINE_STAGES.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-[#9BA3B3]/45" />
              )}
            </div>
          );
        })}
      </div>

      {statusMessage && (
        <p className="mt-3 text-center font-mono text-xs text-[#9BA3B3]">
          {statusMessage}
        </p>
      )}
    </div>
  );
}
