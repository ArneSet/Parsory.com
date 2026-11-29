"use client";

import { Component, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUp } from "lucide-react";
import type { SensoryCanvasStatus } from "@/components/three/SensoryStackCanvas";
import { ScanFocusButton } from "@/components/scanner/ScanFocusButton";
import { cn } from "@/lib/utils/cn";
import {
  LAYER_FOCUS_PROGRESS,
  layerIndexFromProgress,
  railPositionFromProgress,
  STORY_LAYER_COUNT,
} from "./choreography";
import { LayerNarrative } from "./LayerNarrative";
import { SENSORY_STORY_LAYERS } from "./layers";

const SensoryStackCanvas = dynamic(
  () => import("@/components/three/SensoryStackCanvas").then((mod) => mod.SensoryStackCanvas),
  { ssr: false },
);

/** Any render-time failure inside the WebGL tree falls back to the static art. */
class CanvasErrorBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

type CanvasStatus = "loading" | SensoryCanvasStatus;

function StepRail({
  activeIndex,
  fillRef,
  onSelect,
}: {
  activeIndex: number;
  fillRef: RefObject<HTMLSpanElement | null>;
  onSelect: (index: number) => void;
}) {
  return (
    <nav aria-label="Perception layers" className="relative shrink-0 self-center">
      <span aria-hidden="true" className="absolute bottom-3.5 left-[13px] top-3.5 w-px bg-white/[0.09]" />
      <span
        ref={fillRef}
        aria-hidden="true"
        className="absolute bottom-3.5 left-[13px] top-3.5 w-px origin-top bg-[linear-gradient(to_bottom,#6A5CFF,#A855F7_55%,#FF8A3D)] shadow-[0_0_10px_rgba(168,85,247,0.75)]"
        style={{ transform: "scaleY(0)" }}
      />
      <ol className="relative flex flex-col gap-6">
        {SENSORY_STORY_LAYERS.map((layer, index) => {
          const isActive = index === activeIndex;
          const isDone = index < activeIndex;
          return (
            <li key={layer.id}>
              <button
                type="button"
                onClick={() => onSelect(index)}
                aria-current={isActive ? "step" : undefined}
                aria-label={`Layer ${layer.index}: ${layer.name}`}
                className="group flex h-7 items-center gap-3 rounded-lg pr-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
              >
                <span
                  aria-hidden="true"
                  className="relative flex h-[27px] w-[27px] shrink-0 items-center justify-center rounded-full border bg-[#0B0B12] transition-[border-color,box-shadow,background-color] duration-300"
                  style={
                    isActive
                      ? {
                          borderColor: layer.accent,
                          backgroundColor: `${layer.accent}26`,
                          boxShadow: `0 0 16px ${layer.accent}a6`,
                        }
                      : {
                          borderColor: isDone ? `${layer.accent}80` : "rgba(155,163,179,0.25)",
                        }
                  }
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full transition-colors duration-300"
                    style={{
                      backgroundColor: isActive || isDone ? layer.accent : "rgba(155,163,179,0.45)",
                    }}
                  />
                </span>
                <span aria-hidden="true" className="flex flex-col leading-none">
                  <span className="parsory-tabular font-mono text-[10px] text-[#9BA3B3]/75">
                    {layer.index}
                  </span>
                  {/* Names hide on tablet splits; the narrative badge names the layer. */}
                  <span
                    className={cn(
                      "mt-1 hidden text-xs font-medium transition-colors duration-300 lg:block",
                      isActive ? "text-[#E6E9F5]" : "text-[#9BA3B3] group-hover:text-[#E6E9F5]",
                    )}
                  >
                    {layer.name}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/**
 * Desktop story: a full-viewport stage pinned by GSAP ScrollTrigger. Scroll
 * drives a mutable progress ref read by the WebGL stack each frame; React
 * only re-renders when the active layer (0..4) changes.
 */
export function SensoryPinnedStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const railFillRef = useRef<HTMLSpanElement>(null);
  const scrollHintRef = useRef<HTMLParagraphElement>(null);
  const progressRef = useRef(0);
  const activeIndexRef = useRef(0);
  const triggerRef = useRef<ScrollTrigger | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [canvasStatus, setCanvasStatus] = useState<CanvasStatus>("loading");

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const playhead = { progress: 0 };
      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: stage,
          start: "top top",
          end: "+=340%",
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
        onUpdate: () => {
          const progress = playhead.progress;
          progressRef.current = progress;

          const railFill = railFillRef.current;
          if (railFill) {
            railFill.style.transform = `scaleY(${railPositionFromProgress(progress) / (STORY_LAYER_COUNT - 1)})`;
          }
          const hint = scrollHintRef.current;
          if (hint) hint.style.opacity = String(Math.max(0, 1 - progress / 0.05));

          const next = layerIndexFromProgress(progress);
          if (next !== activeIndexRef.current) {
            activeIndexRef.current = next;
            setActiveIndex(next);
          }
        },
      });
      timeline.to(playhead, { progress: 1, duration: 1 });
      triggerRef.current = timeline.scrollTrigger ?? null;
    }, stage);

    // Webfonts can still shift the layout above the stage after mount.
    let disposed = false;
    void document.fonts.ready.then(() => {
      if (!disposed) ScrollTrigger.refresh();
    });

    return () => {
      disposed = true;
      triggerRef.current = null;
      ctx.revert();
    };
  }, []);

  const scrollToLayer = (index: number) => {
    const trigger = triggerRef.current;
    const target = LAYER_FOCUS_PROGRESS[index];
    if (!trigger || target === undefined) return;
    window.scrollTo({
      top: trigger.start + (trigger.end - trigger.start) * target,
      behavior: "smooth",
    });
  };

  const layer = SENSORY_STORY_LAYERS[activeIndex] ?? SENSORY_STORY_LAYERS[0];

  return (
    // Stable React-owned wrapper: GSAP inserts its pin-spacer inside it.
    <div className="relative">
      <div ref={stageRef} className="relative isolate h-screen min-h-screen w-full overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,transparent_0%,#000_14%,#000_86%,transparent_100%)]"
        >
          <div className="parsory-atmosphere absolute inset-0 opacity-70" />
          <div className="parsory-mesh-grid absolute inset-0 opacity-40" />
          <div className="parsory-noise absolute inset-0" />
        </div>

        <div className="mx-auto grid h-full w-full max-w-7xl grid-cols-12 gap-x-6 px-6 pb-8 pt-[calc(var(--nav-height)+1rem)] lg:gap-x-10">
          {/* Live 3D stage */}
          <div className="relative col-span-6 min-h-0 lg:col-span-7">
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-700",
                canvasStatus === "ready" ? "opacity-0" : "opacity-100",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/art/scanner-hero.svg"
                alt=""
                width={680}
                height={312}
                className="h-auto w-full max-w-xl"
              />
            </div>

            {canvasStatus !== "lost" && (
              <CanvasErrorBoundary onError={() => setCanvasStatus("lost")}>
                <SensoryStackCanvas
                  progressRef={progressRef}
                  onStatusChange={setCanvasStatus}
                  className={cn(
                    "absolute inset-0 transition-opacity duration-1000",
                    canvasStatus === "ready" ? "opacity-100" : "opacity-0",
                  )}
                />
              </CanvasErrorBoundary>
            )}

            <p className="pointer-events-none absolute left-0 top-0 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-[#9BA3B3]/70">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#34D399] shadow-[0_0_8px_rgba(52,211,153,0.9)]"
              />
              Live perception stack
            </p>
            <p
              ref={scrollHintRef}
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 font-mono text-[10px] uppercase tracking-[0.24em] text-[#9BA3B3]/70"
            >
              Scroll to decompose &darr;
            </p>
          </div>

          {/* Narrative + telemetry proof */}
          <div className="col-span-6 flex min-h-0 items-center lg:col-span-5">
            <div className="flex w-full gap-6 xl:gap-8">
              <StepRail activeIndex={activeIndex} fillRef={railFillRef} onSelect={scrollToLayer} />
              <div className="flex min-h-[27rem] min-w-0 flex-1 flex-col justify-center">
                <p className="sr-only" aria-live="polite">
                  {`Layer ${layer.index} of 05: ${layer.name}`}
                </p>
                <div key={layer.id} className="parsory-rise-in">
                  <LayerNarrative layer={layer} />
                </div>
                <ScanFocusButton className="group mt-6 inline-flex w-fit items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-[#E6E9F5] outline-none transition-[border-color,background-color,box-shadow] duration-300 hover:border-[#A855F7]/50 hover:bg-[#A855F7]/10 hover:shadow-[0_0_26px_-8px_rgba(168,85,247,0.85)] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70">
                  Run this 5-layer scan on your site
                  <ArrowUp
                    aria-hidden="true"
                    className="h-4 w-4 text-[#A855F7] transition-transform duration-300 group-hover:-translate-y-0.5"
                  />
                </ScanFocusButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
