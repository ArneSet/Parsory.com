"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";
import { scrollDestinationY, scrollPageTo, useSmoothScroll } from "@/components/story/smooth-scroll";
import { MOBILE_QUERY, REDUCED_MOTION_QUERY, useMediaQuery } from "@/components/story/useMediaQuery";
import type { StageFrame } from "@/components/three/RoadmapHorizonCanvas";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { InlineCopy } from "@/components/ui/InlineCopy";
import { cn } from "@/lib/utils/cn";
import {
  liveFrontierIndex, phaseIndexFromHash, ROADMAP_ARC, ROADMAP_COPY, ROADMAP_PHASES, roadmapPhaseAnchor,
  type RoadmapPhase, type RoadmapStatus,
} from "./phases";
import { RoadmapFallbackArt } from "./RoadmapFallbackArt";
import {
  beatsShown, focusProgress, INTRO_STOP, railPositionFromProgress, runwayHeight, stopFromProgress, timelineFromPhases,
} from "./timeline";

// The expedition is client-only: it needs WebGL, the real viewport and the reader's motion preference.
const RoadmapHorizonCanvas = dynamic(
  () => import("@/components/three/RoadmapHorizonCanvas").then((mod) => mod.RoadmapHorizonCanvas),
  { ssr: false },
);

/* Everything below is sized from the phase list: nothing here knows how many milestones there are. */
const TIMELINE = timelineFromPhases(ROADMAP_PHASES);
const COUNT = ROADMAP_PHASES.length;
const EXIT_STOP = COUNT;
const FRONTIER = liveFrontierIndex(ROADMAP_PHASES);
const RUNWAY_STYLE = {
  "--runway-compact": runwayHeight(TIMELINE, "compact").toFixed(1),
  "--runway-wide": runwayHeight(TIMELINE, "wide").toFixed(1),
} as CSSProperties;

/** Below this width the exhibit stands above the copy instead of beside it. */
const STACKED_QUERY = "(max-width: 1023px)";
/** Seconds the scrubbed scene trails the scroll position (light inertia). */
const SCRUB_SECONDS = 0.6;
/** Longest a rail jump may hold its destination's copy before the scroll position decides again. */
const JUMP_HOLD_MS = 1800;
/** Keys that scroll the page natively. */
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
/** Height of one milestone on the desktop rail, in rem. */
const RAIL_ROW = 2.75;

const STATUS_TONE: Record<RoadmapStatus, string> = {
  live: "text-[#34D399]",
  next: "text-[#A9A1FF]",
  planned: "text-[#C9CEDB]",
  horizon: "text-[#FFB27A]",
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const counter = (index: number) => `${String(index + 1).padStart(2, "0")} / ${String(COUNT).padStart(2, "0")}`;

function announcementFor(stop: number): string {
  if (stop === INTRO_STOP) return `${ROADMAP_COPY.eyebrow}. ${ROADMAP_COPY.headline}`;
  const phase = ROADMAP_PHASES[stop];
  if (!phase) return `${ROADMAP_COPY.exit.headline} ${ROADMAP_COPY.exit.body}`;
  return `${phase.version}, ${phase.horizon}, ${phase.statusLabel}: ${phase.title}`;
}

/** One milestone, frameless: everything a reader or a crawler needs, with the deliverable in play brought forward. */
function PhaseChapter({ phase, index, active, side, shown }: {
  phase: RoadmapPhase;
  index: number;
  active: boolean;
  side: "before" | "after";
  /** How many deliverables have come to light; the last of them is the one in play. */
  shown: number;
}) {
  const anchor = roadmapPhaseAnchor(phase);
  return (
    <article
      id={anchor}
      aria-labelledby={`${anchor}-title`}
      data-active={active}
      data-side={side}
      aria-hidden={!active}
      inert={!active}
      className="parsory-chapter self-end lg:self-start"
    >
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px] leading-tight">
        <span className="font-mono font-semibold tabular-nums text-[#F5F6FA]">{phase.version}</span>
        <span className="font-mono tabular-nums text-[#9BA3B3]">{phase.horizon}</span>
        <span className={cn("font-medium", STATUS_TONE[phase.status])}>{phase.statusLabel}</span>
        <span className="text-[#8E95A8]">
          <span aria-hidden="true" className="mr-3 text-[#4B5263]">
            /
          </span>
          <span className="sr-only">Stage </span>
          <span className="font-mono tabular-nums">{counter(index)}</span>
          <span className="mx-1.5">&middot;</span>
          {phase.arcDetail}
        </span>
      </p>
      <h2
        id={`${anchor}-title`}
        className="mt-2.5 text-balance font-display text-[length:clamp(1.5rem,min(3vw,5vh),2.7rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F5F6FA] lg:mt-4"
      >
        {phase.title}
      </h2>
      <p className="mt-2.5 max-w-[46ch] text-pretty text-[14px] leading-[1.5] text-[#B2B8C9] lg:mt-4 lg:text-[16px] lg:leading-[1.55]">
        {phase.thesis}
      </p>
      <ul className="mt-3.5 space-y-1.5 text-[13px] leading-[1.45] lg:mt-6 lg:space-y-2.5 lg:text-[14px] lg:leading-[1.5]">
        {phase.deliverables.map((item, at) => {
          const state = at === shown - 1 ? "current" : at < shown ? "done" : "upcoming";
          return (
            <li key={item} data-state={state} className="flex gap-2.5 lg:gap-3">
              <span aria-hidden="true" className="mt-[0.7em] h-px w-[18px] shrink-0">
                <span
                  className={cn(
                    "block h-full origin-left transition-[transform,background-color] duration-300 ease-out motion-reduce:transition-none",
                    state === "upcoming" && "bg-white/[0.26]",
                  )}
                  style={{
                    transform: `scaleX(${state === "current" ? 1 : 0.5})`,
                    backgroundColor: state === "upcoming" ? undefined : phase.accent,
                  }}
                />
              </span>
              <span
                className={cn(
                  "min-w-0 transition-colors duration-300 motion-reduce:transition-none",
                  state === "current" ? "font-medium text-[#F5F6FA]" : state === "done" ? "text-[#A6AEBF]" : "text-[#636B7E]",
                  // On a phone only the deliverable in play is set in full; the others keep their opening line.
                  state !== "current" && "max-lg:[@media(max-height:940px)]:line-clamp-1",
                )}
              >
                <InlineCopy text={item} codeClassName="break-words text-current" />
              </span>
            </li>
          );
        })}
      </ul>
    </article>
  );
}

/**
 * The roadmap as one scroll-driven expedition. A runway whose length follows
 * the phase list pins a full-viewport stage: the WebGL world behind
 * (RoadmapHorizonCanvas), frameless editorial copy in front. One
 * ScrollTrigger feeds two clocks:
 *
 *   scene clock   the scrubbed playhead (`progressRef`, mutated per frame)
 *                 flies the camera and plays every exhibit with light
 *                 inertia;
 *   reader clock  the offset the reader has committed to picks the chapter
 *                 and the deliverable in play, so the copy never trails its
 *                 subject.
 *
 * Every chapter is in the HTML: the intro, each milestone with its version,
 * horizon, status, arc, thesis and deliverables, and the exit. Only the one
 * the scroll has reached is shown (globals.css, .parsory-chapter). The rail
 * jumps to any milestone, and `#roadmap-v1-1` style links land on theirs.
 *
 * Wide layout: copy on the left, exhibit on the right, rail on the right
 * edge. Stacked layout: exhibit above, copy below, rail along the bottom.
 */
export function RoadmapExperience() {
  const runwayRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const chaptersRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLElement>(null);
  const railFillRef = useRef<HTMLSpanElement>(null);
  const barFillRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef(0);
  const sampleProgressRef = useRef<(() => number) | null>(null);
  const frameRef = useRef<StageFrame | null>(null);
  /** Reader-clock progress of the last scroll update. */
  const readerRef = useRef(0);
  const shownRef = useRef({ stop: INTRO_STOP, beats: 0 });
  const navPxRef = useRef(56);
  const lastCopyTopRef = useRef<number | null>(null);
  const lastBarFilledRef = useRef(-1);
  const measureRafRef = useRef(0);
  /** Stop a rail jump is travelling to: its copy holds until the scroll arrives. */
  const jumpRef = useRef<{ stop: number; timer: number } | null>(null);
  const [view, setView] = useState({ stop: INTRO_STOP, beats: 0 });
  const [isVisible, setIsVisible] = useState(true);
  const [showFallback, setShowFallback] = useState(false);
  const stacked = useMediaQuery(STACKED_QUERY);
  const touch = useMediaQuery(MOBILE_QUERY);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);

  useSmoothScroll(!touch && !reducedMotion);

  const show = useCallback((stop: number, beats: number) => {
    const current = shownRef.current;
    if (current.stop === stop && current.beats === beats) return;
    shownRef.current = { stop, beats };
    setView({ stop, beats });
  }, []);

  /** Shows whatever the reader clock points at. */
  const showReader = useCallback(() => {
    const progress = readerRef.current;
    const stop = stopFromProgress(TIMELINE, progress);
    show(stop, beatsShown(TIMELINE, stop, progress));
  }, [show]);

  /** Ends a rail jump's hold; the reader clock decides again. */
  const releaseJump = useCallback(() => {
    const jump = jumpRef.current;
    if (!jump) return;
    window.clearTimeout(jump.timer);
    jumpRef.current = null;
  }, []);

  // Scene clock -> progressRef and the rail fill; reader clock -> chapter and deliverable.
  useEffect(() => {
    const runway = runwayRef.current;
    if (!runway) return;

    // Any scroll input of the reader's own ends a rail jump's hold at once.
    const takeOver = () => {
      if (!jumpRef.current) return;
      releaseJump();
      showReader();
    };
    const takeOverByKey = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key)) takeOver();
    };
    window.addEventListener("wheel", takeOver, { passive: true });
    window.addEventListener("touchstart", takeOver, { passive: true });
    window.addEventListener("keydown", takeOverByKey);

    // Touch / mobile: sample window.scrollY directly on the WebGL vsync (single rAF loop, zero
    // GSAP ticker drift or scroll-event lag), and use one passive listener for beat thresholds.
    if (touch) {
      let disposed = false;
      let scrollRaf = 0;
      const metrics = { start: 0, span: 1, width: 0 };
      const updateMetrics = () => {
        const rect = runway.getBoundingClientRect();
        metrics.start = rect.top + window.scrollY;
        metrics.span = Math.max(runway.offsetHeight - window.innerHeight, 1);
        metrics.width = window.innerWidth;
      };
      const readProgress = () => clamp01((window.scrollY - metrics.start) / metrics.span);
      const syncReader = () => {
        const progress = readProgress();
        progressRef.current = progress;
        readerRef.current = progress;
        const filled = COUNT > 1 ? railPositionFromProgress(TIMELINE, progress) / (COUNT - 1) : 0;
        if (barFillRef.current && Math.abs(filled - lastBarFilledRef.current) >= 0.002) {
          lastBarFilledRef.current = filled;
          barFillRef.current.style.transform = `scaleX(${filled.toFixed(4)})`;
        }
        const jump = jumpRef.current;
        if (jump) {
          if (stopFromProgress(TIMELINE, progress) !== jump.stop) return;
          releaseJump();
        }
        showReader();
      };
      const onScroll = () => {
        if (scrollRaf) return;
        scrollRaf = requestAnimationFrame(() => {
          scrollRaf = 0;
          syncReader();
        });
      };
      const onResize = () => {
        if (Math.abs(window.innerWidth - metrics.width) > 1) {
          updateMetrics();
          syncReader();
        }
      };

      updateMetrics();
      sampleProgressRef.current = readProgress;
      syncReader();
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onResize, { passive: true });
      void document.fonts.ready.then(() => {
        if (!disposed) {
          updateMetrics();
          syncReader();
        }
      });

      return () => {
        disposed = true;
        sampleProgressRef.current = null;
        if (scrollRaf) cancelAnimationFrame(scrollRaf);
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("wheel", takeOver);
        window.removeEventListener("touchstart", takeOver);
        window.removeEventListener("keydown", takeOverByKey);
        releaseJump();
      };
    }

    sampleProgressRef.current = null;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    const applyScene = (value: number) => {
      progressRef.current = value;
      // The fill meets each tick exactly where a jump to that milestone lands.
      const filled = COUNT > 1 ? railPositionFromProgress(TIMELINE, value) / (COUNT - 1) : 0;
      if (railFillRef.current) railFillRef.current.style.transform = `scaleY(${filled.toFixed(4)})`;
      if (barFillRef.current && Math.abs(filled - lastBarFilledRef.current) >= 0.002) {
        lastBarFilledRef.current = filled;
        barFillRef.current.style.transform = `scaleX(${filled.toFixed(4)})`;
      }
    };

    const applyReader = (trigger: ScrollTrigger) => {
      const span = Math.max(trigger.end - trigger.start, 1);
      const progress = clamp01((scrollDestinationY() - trigger.start) / span);
      readerRef.current = progress;
      const jump = jumpRef.current;
      if (jump) {
        // Still travelling: chapters passed on the way never flash their copy.
        if (stopFromProgress(TIMELINE, progress) !== jump.stop) return;
        releaseJump();
      }
      showReader();
    };

    // A fixed 0 -> 1 tween on a plain object: a refresh can never re-record its start value mid-flight.
    const playhead = { value: 0 };
    const ctx = gsap.context(() => {
      gsap.to(playhead, {
        value: 1,
        ease: "none",
        onUpdate: () => applyScene(playhead.value),
        scrollTrigger: {
          trigger: runway,
          start: "top top",
          end: "bottom bottom",
          scrub: reducedMotion ? true : SCRUB_SECONDS,
          onUpdate: applyReader,
          // Refreshes reposition the tween with callbacks suppressed: re-sync.
          onRefresh: (trigger) => {
            applyScene(playhead.value);
            applyReader(trigger);
          },
        },
      });
    }, runway);

    // Webfonts can still move the layout after mount.
    let disposed = false;
    void document.fonts.ready.then(() => {
      if (!disposed) ScrollTrigger.refresh();
    });

    return () => {
      disposed = true;
      window.removeEventListener("wheel", takeOver);
      window.removeEventListener("touchstart", takeOver);
      window.removeEventListener("keydown", takeOverByKey);
      releaseJump();
      ctx.revert();
    };
  }, [reducedMotion, releaseJump, showReader, touch]);

  // Rendering pauses once the stage has scrolled away.
  useEffect(() => {
    const runway = runwayRef.current;
    if (!runway) return;
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry?.isIntersecting ?? false), {
      rootMargin: "25% 0px 25% 0px",
    });
    observer.observe(runway);
    return () => observer.disconnect();
  }, []);

  /**
   * Tells the stage which part of the frame the copy leaves free: beside the
   * copy column in the wide layout, above the chapter in play in the stacked
   * one. The lens follows, so every exhibit stands clear of the words.
   */
  const refreshNavMetrics = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    navPxRef.current = (Number.parseFloat(getComputedStyle(stage).getPropertyValue("--nav-height")) || 3.5) * rem;
  }, []);

  const measure = useCallback(() => {
    const stage = stageRef.current;
    const cell = chaptersRef.current;
    if (!stage || !cell) return;
    const bounds = stage.getBoundingClientRect();
    const copy = cell.getBoundingClientRect();
    const nav = navPxRef.current;
    let frame: StageFrame;
    if (window.matchMedia(STACKED_QUERY).matches) {
      // Reserve a stable height per milestone so expanding one deliverable bullet never bounces the 3D lens.
      const active = cell.querySelector<HTMLElement>('[data-active="true"]');
      const reservedHeight = Math.min(copy.height, (active?.offsetHeight ?? copy.height) + 16);
      const copyTop = copy.bottom - bounds.top - reservedHeight;
      const roundedCopyTop = Math.round(copyTop);
      if (lastCopyTopRef.current !== roundedCopyTop) {
        lastCopyTopRef.current = roundedCopyTop;
        stage.style.setProperty("--copy-top", `${roundedCopyTop}px`);
      }
      frame = { x: 14, y: nav + 10, width: bounds.width - 28, height: copyTop - 18 - (nav + 10) };
    } else {
      const rail = railRef.current?.getBoundingClientRect();
      const left = copy.right - bounds.left + 36;
      const right = (rail && rail.width > 0 ? rail.left - bounds.left : bounds.width) - 28;
      frame = { x: left, y: nav + 22, width: right - left, height: bounds.height - nav - 22 - 30 };
    }
    frame.width = Math.max(frame.width, 120);
    frame.height = Math.max(frame.height, 120);
    frameRef.current = frame;
  }, []);

  const scheduleMeasure = useCallback(() => {
    if (measureRafRef.current) cancelAnimationFrame(measureRafRef.current);
    measureRafRef.current = requestAnimationFrame(() => {
      measureRafRef.current = 0;
      measure();
    });
  }, [measure]);

  // Only re-frame on chapter transitions or layout swaps — never on individual deliverable beats.
  useEffect(() => {
    scheduleMeasure();
  }, [scheduleMeasure, view.stop, stacked]);

  useEffect(() => {
    const stage = stageRef.current;
    const cell = chaptersRef.current;
    if (!stage || !cell) return;
    refreshNavMetrics();
    measure();
    const observer = new ResizeObserver(() => {
      refreshNavMetrics();
      scheduleMeasure();
    });
    observer.observe(stage);
    // On stacked mobile, line-clamp toggles change cell height on every bullet: keep the lens locked to stage size.
    if (!stacked) observer.observe(cell);
    return () => {
      if (measureRafRef.current) cancelAnimationFrame(measureRafRef.current);
      observer.disconnect();
    };
  }, [measure, refreshNavMetrics, scheduleMeasure, stacked]);

  /**
   * Frames a stop inside the pinned stage. The copy and the rail switch on
   * the click itself and hold while the page travels there.
   */
  const jumpTo = useCallback(
    (stop: number, instant = false) => {
      const runway = runwayRef.current;
      if (!runway) return;
      const top = runway.getBoundingClientRect().top + window.scrollY;
      const distance = Math.max(runway.offsetHeight - window.innerHeight, 0);
      const target = top + distance * focusProgress(TIMELINE, stop);
      releaseJump();
      if (instant) {
        window.scrollTo({ top: target, behavior: "auto" });
        return;
      }
      jumpRef.current = {
        stop,
        timer: window.setTimeout(() => {
          jumpRef.current = null;
          showReader();
        }, JUMP_HOLD_MS),
      };
      show(stop, ROADMAP_PHASES[stop] ? 1 : 0);
      scrollPageTo(target);
    },
    [releaseJump, show, showReader],
  );

  // Deep links: #roadmap-v1-1 lands on that milestone, on load and whenever the hash changes.
  useEffect(() => {
    const land = (instant: boolean) => {
      const index = phaseIndexFromHash(window.location.hash);
      if (index >= 0) jumpTo(index, instant);
    };
    const frame = requestAnimationFrame(() => land(true));
    const onHashChange = () => land(false);
    window.addEventListener("hashchange", onHashChange);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [jumpTo]);

  const selectPhase = (index: number) => {
    const phase = ROADMAP_PHASES[index];
    if (phase) window.history.replaceState(window.history.state, "", `#${roadmapPhaseAnchor(phase)}`);
    jumpTo(index);
  };

  const { stop, beats } = view;
  const sideOf = (chapter: number): "before" | "after" => (chapter < stop ? "before" : "after");

  return (
    <div className="relative -mt-[var(--nav-height)]">
      {/* Runway: its scroll distance is the expedition's timeline, and it grows with the phase list. */}
      <div
        ref={runwayRef}
        data-roadmap-runway=""
        style={RUNWAY_STYLE}
        className="relative h-[calc(var(--runway-compact)*1svh)] bg-[#06060A] lg:h-[calc(var(--runway-wide)*1vh)]"
      >
        {/* The stage: the whole viewport, pinned for the length of the road. */}
        <div ref={stageRef} className="sticky top-0 h-svh w-full overflow-hidden lg:h-screen">
          {/* First paint, and the backdrop of the still art: the plain's own glow on the horizon. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(70%_46%_at_50%_34%,rgba(106,92,255,0.09),rgba(6,6,10,0)_72%)] lg:bg-[radial-gradient(52%_50%_at_70%_56%,rgba(106,92,255,0.09),rgba(6,6,10,0)_72%)]"
          />
          <RoadmapHorizonCanvas
            phases={ROADMAP_PHASES}
            timeline={TIMELINE}
            progressRef={progressRef}
            sampleProgressRef={sampleProgressRef}
            frameRef={frameRef}
            isVisible={isVisible}
            lite={touch}
            stacked={stacked}
            onFallbackChange={setShowFallback}
          />
          {showFallback && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <RoadmapFallbackArt stop={stop} shown={beats} />
            </div>
          )}

          {/* Stacked legibility: the plain darkens under the copy, from just above the chapter in play. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 top-[calc(var(--copy-top,45%)-3.5rem)] bg-[linear-gradient(to_bottom,rgba(6,6,10,0)_0%,rgba(6,6,10,0.8)_3.5rem,#06060A_7rem,#06060A_100%)] lg:hidden"
          />

          {/* Editorial overlay: frameless and transparent to the pointer (the rail and the exit links opt back in). */}
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-end pt-[var(--nav-height)] lg:justify-center">
            <div className="mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8">
              <div ref={chaptersRef} className="relative isolate grid max-lg:mx-auto max-lg:max-w-[40rem] lg:w-[min(36rem,42vw)]">
                {/* The only legibility aid on the wide layout: a soft radial vignette, no box. */}
                <div
                  aria-hidden="true"
                  className="absolute -inset-x-[20%] -inset-y-[16%] -z-10 hidden bg-[radial-gradient(closest-side,rgba(6,6,10,0.84),rgba(6,6,10,0.5)_58%,rgba(6,6,10,0))] lg:block"
                />

                <header
                  data-active={stop === INTRO_STOP}
                  data-side={sideOf(INTRO_STOP)}
                  aria-hidden={stop !== INTRO_STOP}
                  inert={stop !== INTRO_STOP}
                  className="parsory-chapter self-end lg:self-start"
                >
                  <p className="text-[13px] font-medium text-[#8E95A8]">{ROADMAP_COPY.eyebrow}</p>
                  <h1 className="mt-3 text-balance font-display text-[length:clamp(2.1rem,min(4.6vw,7.4vh),4rem)] font-semibold leading-[1.04] tracking-[-0.035em] text-[#F5F6FA] lg:mt-4">
                    {ROADMAP_COPY.headline}
                  </h1>
                  <p className="mt-4 max-w-[46ch] text-pretty text-[15px] leading-[1.55] text-[#B2B8C9] lg:mt-5 lg:text-[17px]">
                    {ROADMAP_COPY.lede}
                  </p>
                  <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[12px] text-[#9BA3B3] lg:mt-7 lg:text-[13px]">
                    <span className="sr-only">The arc: </span>
                    {ROADMAP_PHASES.map((phase, index) => (
                      <span key={phase.id} className="flex items-center gap-x-2">
                        {index > 0 && (
                          <span aria-hidden="true" className="text-[#4B5263]">
                            &rarr;
                          </span>
                        )}
                        <span style={{ color: index <= FRONTIER ? phase.accent : undefined }}>{ROADMAP_ARC[index]}</span>
                        {index < COUNT - 1 && <span className="sr-only">, then</span>}
                      </span>
                    ))}
                  </p>
                  <p className="mt-6 flex items-center gap-3 text-[13px] text-[#8E95A8] lg:mt-9">
                    <span aria-hidden="true" className="h-px w-8 bg-white/[0.28]" />
                    {ROADMAP_COPY.hint}
                  </p>
                </header>

                {ROADMAP_PHASES.map((phase, index) => (
                  <PhaseChapter
                    key={phase.id}
                    phase={phase}
                    index={index}
                    active={index === stop}
                    side={sideOf(index)}
                    shown={index === stop ? beats : index < stop ? phase.deliverables.length : 0}
                  />
                ))}

                {/*
                  The exit shares the chapters' cell, but only its words fade the way a chapter does. The links
                  sit on a layer of their own that is composited from the first paint (at an opacity no display
                  can show), so bringing them in is a compositor fade: no rounded, shadowed surface has to be
                  built in the middle of the camera's glide, which cost a dropped frame.
                */}
                <section
                  aria-labelledby="roadmap-exit-title"
                  data-active={stop === EXIT_STOP}
                  aria-hidden={stop !== EXIT_STOP}
                  inert={stop !== EXIT_STOP}
                  className="self-end [grid-area:1/1] lg:self-start"
                >
                  <div data-active={stop === EXIT_STOP} data-side={sideOf(EXIT_STOP)} className="parsory-chapter">
                    <p className="text-[13px] font-medium text-[#8E95A8]">{ROADMAP_COPY.exit.eyebrow}</p>
                    <h2
                      id="roadmap-exit-title"
                      className="mt-2.5 text-balance font-display text-[length:clamp(1.5rem,min(3vw,5vh),2.7rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F5F6FA] lg:mt-4"
                    >
                      {ROADMAP_COPY.exit.headline}
                    </h2>
                    <p className="mt-3 max-w-[44ch] text-pretty text-[15px] leading-[1.55] text-[#B2B8C9] lg:mt-5 lg:text-[17px]">
                      {ROADMAP_COPY.exit.body}
                    </p>
                  </div>
                  <div
                    className={cn(
                      "mt-6 flex flex-wrap items-center gap-3 transition-[opacity,transform] [will-change:opacity,transform] motion-reduce:translate-y-0 motion-reduce:transition-none lg:mt-8",
                      stop === EXIT_STOP
                        ? "pointer-events-auto translate-y-0 opacity-100 delay-[110ms] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        : "translate-y-3.5 opacity-[0.004] duration-100 ease-in",
                    )}
                  >
                    <Link href={ROADMAP_COPY.exit.primary.href} className={cn(PRIMARY_BUTTON, "h-11 px-5 text-sm")}>
                      {ROADMAP_COPY.exit.primary.label}
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </Link>
                    <Link href={ROADMAP_COPY.exit.secondary.href} className={cn(SECONDARY_BUTTON, "h-11 px-5 text-sm")}>
                      {ROADMAP_COPY.exit.secondary.label}
                    </Link>
                  </div>
                </section>
              </div>

              {/* Milestone rail, stacked layout: one tick per milestone along the bottom edge. */}
              <nav aria-label="Roadmap milestones" className="pointer-events-auto relative mt-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
                <span aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-white/[0.1]">
                  <span ref={barFillRef} className="absolute inset-0 origin-left bg-[#F5F6FA]/55" style={{ transform: "scaleX(0)" }} />
                </span>
                <ol className="grid" style={{ gridTemplateColumns: `repeat(${COUNT}, minmax(0, 1fr))` }}>
                  {ROADMAP_PHASES.map((phase, index) => {
                    const active = index === stop;
                    return (
                      <li key={phase.id}>
                        <button
                          type="button"
                          onClick={() => selectPhase(index)}
                          aria-current={active ? "step" : undefined}
                          aria-label={`Go to ${phase.version}, ${phase.horizon}: ${phase.title}`}
                          className="relative flex h-11 w-full items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80"
                        >
                          <span
                            aria-hidden="true"
                            className={cn("absolute left-1/2 top-0 w-px -translate-x-1/2 transition-[height,background-color] duration-300", active ? "h-2.5" : "h-1.5 bg-white/[0.36]")}
                            style={active ? { backgroundColor: phase.accent } : undefined}
                          />
                          <span
                            className={cn(
                              "font-mono text-[11px] tabular-nums transition-colors duration-300",
                              active ? "text-[#F5F6FA]" : index <= FRONTIER ? "text-[#C9CEDB]" : "text-[#8A93A5]",
                            )}
                          >
                            {phase.version}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </nav>
            </div>
          </div>

          {/* Milestone rail, wide layout: a hairline down the right edge, solid as far as the product ships. */}
          <nav
            ref={railRef}
            aria-label="Roadmap milestones"
            className="pointer-events-auto absolute right-5 top-1/2 hidden -translate-y-1/2 lg:block xl:right-7"
          >
            <span
              aria-hidden="true"
              className="absolute right-0 w-px"
              style={{ top: `${RAIL_ROW / 2}rem`, height: `${Math.max(COUNT - 1, 0) * RAIL_ROW + 1.6}rem` }}
            >
              {/* Planned road: dashed, and it runs on past the last milestone. */}
              <span className="absolute inset-0 bg-[repeating-linear-gradient(to_bottom,rgba(255,255,255,0.2)_0,rgba(255,255,255,0.2)_3px,transparent_3px,transparent_7px)] [mask-image:linear-gradient(to_bottom,#000_calc(100%-1.6rem),transparent)]" />
              {/* Shipped road: solid. */}
              <span className="absolute inset-x-0 top-0 bg-white/[0.24]" style={{ height: `${Math.max(FRONTIER, 0) * RAIL_ROW}rem` }} />
              <span className="absolute inset-x-0 top-0" style={{ height: `${Math.max(COUNT - 1, 0) * RAIL_ROW}rem` }}>
                <span ref={railFillRef} className="absolute inset-0 origin-top bg-[#F5F6FA]/60" style={{ transform: "scaleY(0)" }} />
              </span>
            </span>
            <ol className="flex flex-col">
              {ROADMAP_PHASES.map((phase, index) => {
                const active = index === stop;
                return (
                  <li key={phase.id}>
                    <button
                      type="button"
                      onClick={() => selectPhase(index)}
                      aria-current={active ? "step" : undefined}
                      aria-label={`Go to ${phase.version}, ${phase.horizon}: ${phase.title}`}
                      className="group flex w-full items-center justify-end gap-3 rounded-md pl-3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80"
                      style={{ height: `${RAIL_ROW}rem` }}
                    >
                      <span className="text-right leading-tight">
                        <span
                          className={cn(
                            "block font-mono text-[12px] tabular-nums transition-colors duration-300",
                            active ? "text-[#F5F6FA]" : "text-[#8A93A5] group-hover:text-[#C9CEDB]",
                          )}
                        >
                          {phase.version}
                        </span>
                        <span
                          className={cn(
                            "block text-[11px] transition-[color,opacity] duration-300",
                            active ? "opacity-100" : "text-[#7D8597] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
                          )}
                          style={active ? { color: phase.accent } : undefined}
                        >
                          {phase.arc}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "block h-px w-6 origin-right transition-[scale,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                          active ? "scale-x-100" : "scale-x-[0.4] bg-white/[0.4] group-hover:scale-x-[0.65]",
                        )}
                        style={active ? { backgroundColor: phase.accent } : undefined}
                      />
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <p className="sr-only" aria-live="polite">
            {announcementFor(stop)}
          </p>
        </div>
      </div>
    </div>
  );
}
