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
  chapterFillFromProgress,
  LAYER_FOCUS_PROGRESS,
  layerIndexFromProgress,
  STORY_LAYER_COUNT,
} from "./choreography";
import { IsometricStackArt } from "./IsometricStackArt";
import { accentInk, SENSORY_STORY_LAYERS } from "./layers";
import { StoryChapters } from "./StoryChapters";
import { StoryHeader } from "./StoryHeader";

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

/** Hairline viewfinder brackets framing the 3D stage. */
function Viewfinder() {
  const corner = "absolute h-3.5 w-3.5 border-white/[0.16]";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span className={cn(corner, "left-0 top-0 border-l border-t")} />
      <span className={cn(corner, "right-0 top-0 border-r border-t")} />
      <span className={cn(corner, "bottom-0 left-0 border-b border-l")} />
      <span className={cn(corner, "bottom-0 right-0 border-b border-r")} />
    </div>
  );
}

/**
 * Cinema scrubber: five chapter segments on a 1px rail. Each segment's fill
 * is written straight from the ScrollTrigger progress (no React renders);
 * clicking a segment scrolls to that chapter's settled camera framing.
 */
function StoryScrubber({
  activeIndex,
  fillRefs,
  onSelect,
  className,
}: {
  activeIndex: number;
  fillRefs: RefObject<Array<HTMLSpanElement | null>>;
  onSelect: (index: number) => void;
  className?: string;
}) {
  const active = SENSORY_STORY_LAYERS[activeIndex] ?? SENSORY_STORY_LAYERS[0];
  return (
    <nav aria-label="Perception layers" className={cn("shrink-0", className)}>
      <p className="parsory-tabular font-mono text-[11px] uppercase tracking-[0.12em] text-[#7D8597]">
        <span className="text-[#F3F4F8]">{active.index}</span> / 05 &mdash;{" "}
        <span style={{ color: accentInk(active.accent) }}>{active.name}</span>
      </p>
      <ol className="mt-1 grid grid-cols-5 gap-3">
        {SENSORY_STORY_LAYERS.map((layer, index) => {
          const isActive = index === activeIndex;
          return (
            <li key={layer.id}>
              <button
                type="button"
                onClick={() => onSelect(index)}
                aria-current={isActive ? "step" : undefined}
                aria-label={`Jump to layer ${layer.index}: ${layer.name}`}
                className="group block w-full rounded-sm pb-1.5 pt-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
              >
                <span className="relative block h-px w-full bg-white/[0.1] transition-colors duration-200 group-hover:bg-white/[0.18]">
                  <span
                    ref={(element) => {
                      fillRefs.current[index] = element;
                    }}
                    className="absolute inset-x-0 -top-px h-[3px] origin-left rounded-full"
                    style={{ transform: "scaleX(0)", backgroundColor: accentInk(layer.accent, 0.15) }}
                  />
                </span>
                <span className="mt-2 flex items-baseline gap-2 font-mono text-[11px]">
                  <span className={cn("parsory-tabular", isActive ? "text-[#F3F4F8]" : "text-[#5F6678]")}>
                    {layer.index}
                  </span>
                  <span
                    className={cn(
                      "truncate transition-colors duration-200",
                      isActive ? "text-[#E6E9F5]" : "text-[#7D8597] group-hover:text-[#C9CEDB]",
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
 * Desktop story: a full-viewport stage pinned by GSAP ScrollTrigger. The raw
 * scroll progress is written to a mutable ref that the WebGL director smooths
 * every frame; React re-renders only when the chapter (0..4) changes.
 */
export function SensoryPinnedStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const fillRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const hintRef = useRef<HTMLParagraphElement>(null);
  const progressRef = useRef(0);
  const activeIndexRef = useRef(0);
  const triggerRef = useRef<ScrollTrigger | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [canvasStatus, setCanvasStatus] = useState<CanvasStatus>("loading");

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    gsap.registerPlugin(ScrollTrigger);

    // One source of truth: the chapter index, rail fills and the WebGL
    // progress all derive from the same playhead value.
    const render = (progress: number) => {
      progressRef.current = progress;
      for (let i = 0; i < STORY_LAYER_COUNT; i++) {
        const fill = fillRefs.current[i];
        if (fill) fill.style.transform = `scaleX(${chapterFillFromProgress(progress, i)})`;
      }
      const hint = hintRef.current;
      if (hint) hint.style.opacity = String(Math.max(0, 1 - progress / 0.06));
      const next = layerIndexFromProgress(progress);
      if (next !== activeIndexRef.current) {
        activeIndexRef.current = next;
        setActiveIndex(next);
      }
    };

    // The DOM reads the raw scroll progress (no scrubbed tween): chapter,
    // rail and readout land exactly where the reader stops, and a refresh can
    // never rewind a tween to 0. The cinematic inertia lives in the WebGL
    // director (damped progress + critically damped camera springs).
    // `scrub: true` is required: without it ScrollTrigger is a toggle and
    // never calls onUpdate. onUpdate is skipped during refreshes, so
    // onRefresh re-syncs (e.g. a reload that lands below the pin).
    const ctx = gsap.context(() => {
      triggerRef.current = ScrollTrigger.create({
        trigger: stage,
        start: "top top",
        end: "+=230%",
        pin: true,
        scrub: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => render(self.progress),
        onLeave: () => render(1),
        onEnterBack: (self) => render(self.progress),
        onRefresh: (self) => render(self.progress),
      });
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

  return (
    // Stable React-owned wrapper: GSAP inserts its pin-spacer inside it.
    <div className="relative">
      <div ref={stageRef} className="relative isolate h-[100dvh] w-full overflow-hidden bg-[#09090F]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(44%_46%_at_30%_58%,rgba(106,92,255,0.07),transparent_72%)]"
        />

        <div className="mx-auto flex h-full w-full max-w-7xl flex-col px-6 pb-4 pt-[calc(var(--nav-height)+1.25rem)] lg:px-8 [@media(max-height:760px)]:pt-[calc(var(--nav-height)+0.75rem)]">
          <StoryHeader compact />

          <div className="mt-5 grid min-h-0 flex-1 grid-cols-12 gap-x-8 lg:gap-x-12 [@media(max-height:760px)]:mt-3">
            {/* Live 3D stage */}
            <div className="relative col-span-6 min-h-0 lg:col-span-7">
              <Viewfinder />
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-8 flex items-center justify-center transition-opacity duration-300",
                  canvasStatus === "ready" ? "opacity-0" : "opacity-100",
                )}
              >
                <IsometricStackArt gap={0.07} className="h-auto max-h-full w-full max-w-md" />
              </div>

              {canvasStatus !== "lost" && (
                <CanvasErrorBoundary onError={() => setCanvasStatus("lost")}>
                  <SensoryStackCanvas
                    progressRef={progressRef}
                    onStatusChange={setCanvasStatus}
                    className={cn(
                      "absolute inset-0 transition-opacity duration-300",
                      canvasStatus === "ready" ? "opacity-100" : "opacity-0",
                    )}
                  />
                </CanvasErrorBoundary>
              )}

              <p className="pointer-events-none absolute left-4 top-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#7D8597]">
                Perception architecture &middot; 5 layers
              </p>
              <p
                ref={hintRef}
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 left-4 font-mono text-[10px] uppercase tracking-[0.14em] text-[#7D8597]"
              >
                Scroll to decompose &darr;
              </p>
            </div>

            {/* Narrative + telemetry proof */}
            <div className="col-span-6 flex min-h-0 flex-col justify-center lg:col-span-5">
              <StoryChapters activeIndex={activeIndex} compact />
              <ScanFocusButton className="group mt-6 inline-flex w-fit items-center gap-1.5 rounded-md text-[13px] font-medium text-[#C9CEDB] outline-none transition-colors duration-150 hover:text-[#F3F4F8] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 [@media(max-height:760px)]:hidden">
                Run this scan on your site
                <ArrowUp
                  aria-hidden="true"
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5"
                />
              </ScanFocusButton>
            </div>
          </div>

          <StoryScrubber
            activeIndex={activeIndex}
            fillRefs={fillRefs}
            onSelect={scrollToLayer}
            className="mt-4 [@media(max-height:760px)]:mt-2"
          />
        </div>
      </div>
    </div>
  );
}
