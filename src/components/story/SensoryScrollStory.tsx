"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { InlineCopy } from "@/components/ui/InlineCopy";
import { cn } from "@/lib/utils/cn";
import {
  actCounter, actFocusProgress, actFromProgress, headlineSegments, RAIL_LENGTH, RAIL_METRICS, railFraction, railTickOffset,
  STORY_ACTS, STORY_MOVEMENTS, type StoryStat, type StoryStatPoint,
} from "./acts";
import { actPositionFromProgress, clamp01 } from "./choreography";
import { PerceptionWebGLScene } from "./PerceptionWebGLScene";
import { scrollDestinationY, scrollPageTo, useSmoothScroll } from "./smooth-scroll";
import type { StoryAct } from "./types";
import { MOBILE_QUERY, REDUCED_MOTION_QUERY, useMediaQuery } from "./useMediaQuery";

/** Seconds the scrubbed progress trails the scroll position (light inertia). */
const SCRUB_SECONDS = 0.7;
/** The rail's hairline pauses beside the second movement's label: where, in rem from its top. */
const RAIL_BREAK = {
  from: railTickOffset(STORY_MOVEMENTS[1].first - 1) + RAIL_METRICS.tick / 2 + 0.2,
  to: railTickOffset(STORY_MOVEMENTS[1].first) - RAIL_METRICS.tick / 2 - 0.2,
} as const;
const RAIL_MASK = `linear-gradient(to bottom, #000 ${RAIL_BREAK.from}rem, transparent ${RAIL_BREAK.from}rem, transparent ${RAIL_BREAK.to}rem, #000 ${RAIL_BREAK.to}rem)`;
/** Reader-clock progress from which the stage floor starts dissolving into the page below (done at 1). */
const OUTRO_START = 0.92;
/** Longest a rail jump may hold its destination's copy before the scroll position decides again. */
const JUMP_HOLD_MS = 1800;
/** Keys that scroll the page natively. */
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

const percent = (fraction: number) => `${(fraction * 100).toFixed(2)}%`;

/** One end of a stat: the figure in mono, then what it counts (word stats carry no label). */
function StatPoint({ point }: { point: StoryStatPoint }) {
  return (
    <>
      <span className="font-mono tabular-nums text-[#E6E9F5]">{point.value}</span>
      {point.label ? ` ${point.label}` : null}
    </>
  );
}

/**
 * The single 2px stat line under an act: bright "from" segment, dim extension to "to".
 * The track must not clip (no overflow-hidden): a rounded clip around the animated
 * segments costs the compositor a masked render surface and a dropped-frame stall
 * on the first act change. The segments stay inside the track and round themselves.
 */
function StatLine({ stat }: { stat: StoryStat }) {
  const [from, to] = stat.line;
  return (
    <div className="mt-5 max-w-[42ch] md:mt-7">
      <div aria-hidden="true" className="relative h-[2px] rounded-full bg-white/[0.07]">
        <span
          className="parsory-stat-segment absolute inset-y-0 left-0 rounded-full bg-[#F5F6FA]"
          style={{ width: percent(from), "--stat-delay": "260ms" } as CSSProperties}
        />
        <span
          className="parsory-stat-segment absolute inset-y-0 rounded-full bg-white/[0.3]"
          style={{ left: percent(from), width: percent(to - from), "--stat-delay": "560ms" } as CSSProperties}
        />
      </div>
      <p className="mt-3 text-[13px] leading-snug text-[#8E95A8]">
        <StatPoint point={stat.from} />
        <span aria-hidden="true" className="px-2 text-[#5F6678]">
          →
        </span>
        <span className="sr-only"> to </span>
        <StatPoint point={stat.to} />
      </p>
    </div>
  );
}

/**
 * The compiler story in two movements and eight acts: an intro, then an
 * 820vh runway whose sticky stage holds the scene (PerceptionWebGLScene,
 * Part 2) and a frameless editorial overlay. Movement I audits a website
 * on the five glass plates; Movement II compiles, deploys and projects it on
 * the open stage below. One ScrollTrigger feeds two clocks:
 *
 *   scene clock   the scrubbed playhead (`progressRef`, 0..1, mutated per
 *                 frame) moves the camera, the scene and the rail fill with
 *                 light inertia;
 *   reader clock  the offset the reader has committed to (un-scrubbed, and
 *                 ahead of Lenis's easing) picks the act. The copy therefore
 *                 never trails the scene: it is fully legible as its subject
 *                 arrives.
 *
 * `activeAct` re-renders React only when a threshold is crossed. Lenis
 * smooths desktop wheel scrolling; touch and reduced-motion users keep native
 * scrolling.
 *
 * Desktop: full-bleed scene, overlay bottom-left, hairline rail on the right,
 * its eight ticks grouped by movement.
 * Mobile: full-bleed scene framed above the copy; the copy sits at the bottom
 * over a soft dark gradient. Only one act is ever visible: the outgoing act
 * is gone before the next one fades in (globals.css, .parsory-chapter).
 */
export function SensoryScrollStory() {
  const runwayRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const railFillRef = useRef<HTMLSpanElement>(null);
  const outroRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const sampleProgressRef = useRef<(() => number) | null>(null);
  const actRef = useRef<StoryAct>(0);
  /** Reader-clock progress of the last scroll update. */
  const readerRef = useRef(0);
  /** Act a rail jump is travelling to: its copy holds until the scroll arrives. */
  const jumpRef = useRef<{ act: StoryAct; timer: number } | null>(null);
  const [activeAct, setActiveAct] = useState<StoryAct>(0);
  const [isVisible, setIsVisible] = useState(false);
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);

  useSmoothScroll(!isMobile && !reducedMotion);

  const showAct = useCallback((next: StoryAct) => {
    if (next === actRef.current) return;
    actRef.current = next;
    setActiveAct(next);
  }, []);

  /** Ends a rail jump's hold; the reader clock decides the act again. */
  const releaseJump = useCallback(() => {
    const jump = jumpRef.current;
    if (!jump) return;
    window.clearTimeout(jump.timer);
    jumpRef.current = null;
  }, []);

  // Scene clock -> progressRef and rail fill; reader clock -> act thresholds.
  useEffect(() => {
    const runway = runwayRef.current;
    if (!runway) return;

    // Any scroll input of the reader's own ends a rail jump's hold at once.
    const takeOver = () => {
      if (!jumpRef.current) return;
      releaseJump();
      showAct(actFromProgress(readerRef.current));
    };
    const takeOverByKey = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key)) takeOver();
    };
    window.addEventListener("wheel", takeOver, { passive: true });
    window.addEventListener("touchstart", takeOver, { passive: true });
    window.addEventListener("keydown", takeOverByKey);

    // Touch / mobile: read window.scrollY directly on the WebGL vsync (single rAF loop, zero
    // GSAP ticker overhead, zero hidden desktop DOM mutations), and sync entry/act thresholds passively.
    if (isMobile) {
      const scene = sceneRef.current;
      let disposed = false;
      let scrollRaf = 0;
      let lastEntry = -1;
      const metrics = { start: 0, span: 1, entryStart: 0, entrySpan: 1, width: 0 };

      const updateMetrics = () => {
        const rect = runway.getBoundingClientRect();
        const vh = window.innerHeight;
        metrics.start = rect.top + window.scrollY;
        metrics.span = Math.max(runway.offsetHeight - vh, 1);
        metrics.entryStart = metrics.start - vh * 0.95;
        metrics.entrySpan = Math.max(vh * 0.73, 1);
        metrics.width = window.innerWidth;
      };
      const readProgress = () => clamp01((window.scrollY - metrics.start) / metrics.span);
      const syncMobile = () => {
        const scrollY = window.scrollY;
        if (scene) {
          const entry = clamp01((scrollY - metrics.entryStart) / metrics.entrySpan);
          if (Math.abs(entry - lastEntry) > 0.002) {
            lastEntry = entry;
            const eased = entry * entry * (3 - 2 * entry);
            scene.style.opacity = eased >= 0.999 ? "1" : eased.toFixed(3);
            scene.style.transform =
              reducedMotion || eased >= 0.999 ? "" : `translate3d(0, ${((1 - eased) * 3).toFixed(2)}vh, 0)`;
          }
        }
        const progress = readProgress();
        progressRef.current = progress;
        readerRef.current = progress;
        const next = actFromProgress(progress);
        const jump = jumpRef.current;
        if (jump) {
          if (next !== jump.act) return;
          releaseJump();
        }
        showAct(next);
      };
      const onScroll = () => {
        if (scrollRaf) return;
        scrollRaf = requestAnimationFrame(() => {
          scrollRaf = 0;
          syncMobile();
        });
      };
      const onResize = () => {
        if (Math.abs(window.innerWidth - metrics.width) > 1) {
          updateMetrics();
          syncMobile();
        }
      };

      updateMetrics();
      sampleProgressRef.current = readProgress;
      syncMobile();
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onResize, { passive: true });
      void document.fonts.ready.then(() => {
        if (!disposed) {
          updateMetrics();
          syncMobile();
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
      const fill = railFillRef.current;
      // The fill meets each tick exactly where that act's framing settles.
      if (fill) fill.style.transform = `scaleY(${railFraction(actPositionFromProgress(value)).toFixed(4)})`;
    };

    const applyReader = (trigger: ScrollTrigger) => {
      const span = Math.max(trigger.end - trigger.start, 1);
      const progress = clamp01((scrollDestinationY() - trigger.start) / span);
      readerRef.current = progress;
      // The last stretch of the runway is the outro: by the time the stage unpins, its lower edge is the page's own obsidian.
      const outro = outroRef.current;
      if (outro) {
        const t = clamp01((progress - OUTRO_START) / (1 - OUTRO_START));
        outro.style.opacity = (t * t * (3 - 2 * t)).toFixed(3);
      }
      const next = actFromProgress(progress);
      const jump = jumpRef.current;
      if (jump) {
        // Still travelling: acts passed on the way never flash their copy.
        if (next !== jump.act) return;
        releaseJump();
      }
      showAct(next);
    };

    // Fixed 0 -> 1 tween on a plain object: no invalidateOnRefresh, so a
    // refresh can never re-record its start value mid-story.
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

    // Webfonts can still move the layout above the story after mount.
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
  }, [isMobile, reducedMotion, releaseJump, showAct]);

  // Entry (desktop): as soon as the runway enters the viewport below the intro headline,
  // the glass stack glides smoothly into view so the reader never stares at a black void.
  // On mobile, the passive scroll handler above drives this without a second GSAP ScrollTrigger.
  useEffect(() => {
    if (isMobile) return;
    const runway = runwayRef.current;
    const scene = sceneRef.current;
    if (!runway || !scene) return;
    gsap.registerPlugin(ScrollTrigger);

    const applyEntry = (value: number) => {
      const eased = value * value * (3 - 2 * value);
      scene.style.opacity = eased.toFixed(3);
      scene.style.transform =
        reducedMotion || eased >= 1 ? "" : `translate3d(0, ${((1 - eased) * 3).toFixed(2)}vh, 0)`;
    };

    const entry = { value: 0 };
    const ctx = gsap.context(() => {
      gsap.to(entry, {
        value: 1,
        ease: "none",
        onUpdate: () => applyEntry(entry.value),
        scrollTrigger: {
          trigger: runway,
          start: "top 95%",
          end: "top 22%",
          scrub: true,
          onRefresh: () => applyEntry(entry.value),
        },
      });
    }, runway);

    return () => ctx.revert();
  }, [isMobile, reducedMotion]);

  // Visibility for the scene's render loop (starts slightly early without competing with Hero load on mobile).
  useEffect(() => {
    const runway = runwayRef.current;
    if (!runway) return;
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry?.isIntersecting ?? false), {
      rootMargin: "20% 0px 20% 0px",
    });
    observer.observe(runway);
    return () => observer.disconnect();
  }, []);

  /**
   * Frames an act inside the pinned stage. The copy and the rail switch on
   * the click itself and hold while the page travels; the target is measured
   * from the live layout, and scrollPageTo starts from the real offset.
   */
  const jumpToAct = (act: StoryAct) => {
    const runway = runwayRef.current;
    if (!runway) return;
    const top = runway.getBoundingClientRect().top + window.scrollY;
    const distance = Math.max(runway.offsetHeight - window.innerHeight, 0);
    releaseJump();
    jumpRef.current = {
      act,
      timer: window.setTimeout(() => {
        jumpRef.current = null;
        showAct(actFromProgress(readerRef.current));
      }, JUMP_HOLD_MS),
    };
    showAct(act);
    scrollPageTo(top + distance * actFocusProgress(act));
  };

  const current = STORY_ACTS[activeAct] ?? STORY_ACTS[0];

  return (
    <>
      <header className="mx-auto w-full max-w-7xl px-4 pb-6 pt-24 sm:px-6 md:pt-32 lg:px-8">
        <h2
          id="sensory-layers-heading"
          className="max-w-3xl text-balance font-display text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F5F6FA] sm:text-5xl lg:text-[3.5rem]"
        >
          From raw HTML to a live ambient surface, in two movements.
        </h2>
        <p className="mt-5 max-w-xl text-pretty text-[16px] leading-relaxed text-[#9BA3B3] sm:text-[17px]">
          First Parsory audits what machines perceive of a website, layer by layer. Then it compiles the
          headless kit, deploys a hosted MCP surface and projects it into ambient interfaces. Scroll through
          one example domain.
        </p>
      </header>

      {/* Runway: its scroll distance is the story's timeline. */}
      <div ref={runwayRef} className="relative h-[640vh] bg-[#06060A] md:h-[820vh]">
        {/* Full-bleed stage; svh on mobile so the copy never sits under the browser bar. */}
        <div className="sticky top-0 h-svh w-full overflow-hidden md:h-screen">
          <div
            ref={sceneRef}
            className="absolute inset-0"
            style={{ opacity: 0 }}
          >
            <PerceptionWebGLScene
              progressRef={progressRef}
              sampleProgressRef={sampleProgressRef}
              isVisible={isVisible}
              isMobile={isMobile}
            />
          </div>

          {/* Top & bottom obsidian edge feathers: avoids offscreen CSS mask-image compositing on the live WebGL canvas. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[18%] bg-[linear-gradient(to_bottom,#06060A_0%,rgba(6,6,10,0.35)_50%,transparent_100%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[16%] bg-[linear-gradient(to_top,#06060A_0%,transparent_100%)]"
          />

          {/* Mobile legibility: a soft dark gradient under the copy (desktop uses the vignette below). */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[25rem] bg-[linear-gradient(to_top,#06060A_0%,#06060A_58%,rgba(6,6,10,0.78)_78%,rgba(6,6,10,0)_100%)] md:hidden"
          />

          {/* Desktop outro: the lit stage floor dissolves into the page before the story hands over (under the copy). */}
          <div
            ref={outroRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-[42vh] bg-[linear-gradient(to_top,#06060A_0%,#06060A_14%,rgba(6,6,10,0.78)_40%,rgba(6,6,10,0.22)_73%,transparent_100%)] md:block"
            style={{ opacity: 0 }}
          />

          {/* Editorial overlay: frameless and transparent to the pointer (the rail opts back in). */}
          <div className="pointer-events-none absolute inset-0 flex items-end">
            <div className="mx-auto w-full max-w-7xl px-5 pb-14 sm:px-6 md:pb-[max(5.5rem,14vh)] md:[@media(max-height:560px)]:pb-14 lg:px-8">
              <nav
                aria-label="Story acts"
                className="pointer-events-auto relative mb-1 md:absolute md:right-6 md:top-1/2 md:mb-0 md:-translate-y-1/2"
              >
                {/*
                  Desktop: vertical hairline through the ticks, filled by the scrubbed
                  progress. It pauses beside the second movement's label.
                */}
                <span
                  aria-hidden="true"
                  className="absolute right-0 hidden w-px bg-white/[0.08] md:block"
                  style={{
                    top: `${RAIL_METRICS.movementGap + RAIL_METRICS.tick / 2}rem`,
                    height: `${RAIL_LENGTH}rem`,
                    maskImage: RAIL_MASK,
                    WebkitMaskImage: RAIL_MASK,
                  }}
                >
                  <span
                    ref={railFillRef}
                    className="absolute inset-0 origin-top bg-[#F5F6FA]/45"
                    style={{ transform: "scaleY(0)" }}
                  />
                </span>
                {/* Two movements: a wider gap on touch layouts, a micro-label each on the desktop rail. */}
                <ol className="flex gap-3 md:flex-col md:gap-0">
                  {STORY_MOVEMENTS.map((movement, movementIndex) => {
                    const count = movement.last - movement.first + 1;
                    const current = activeAct >= movement.first && activeAct <= movement.last;
                    return (
                      <li key={movement.id} className="min-w-0" style={{ flexGrow: count, flexBasis: 0 }}>
                        <p
                          aria-hidden="true"
                          className={cn(
                            "hidden items-end justify-end pb-1.5 font-mono text-[9.5px] uppercase leading-none tracking-[0.2em] transition-colors duration-300 md:flex",
                            current ? "text-[#C9CEDB]" : "text-[#6B7386]",
                          )}
                          style={{ height: `${RAIL_METRICS.movementGap}rem` }}
                        >
                          {movement.label}
                        </p>
                        <ol
                          aria-label={`Movement ${movementIndex + 1}: ${movement.label}`}
                          className="grid gap-1.5 md:flex md:flex-col md:gap-0"
                          style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
                        >
                          {STORY_ACTS.slice(movement.first, movement.last + 1).map((act, offset) => {
                            const index = movement.first + offset;
                            const active = index === activeAct;
                            const past = index < activeAct;
                            return (
                              <li key={act.id}>
                                <button
                                  type="button"
                                  onClick={() => jumpToAct(index as StoryAct)}
                                  aria-current={active ? "step" : undefined}
                                  aria-label={`Go to act ${act.index}: ${act.name}`}
                                  className="group flex h-11 w-full items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80 md:h-10 md:w-auto md:justify-end md:gap-3 md:pl-2"
                                >
                                  <span
                                    className={cn(
                                      "hidden font-mono text-[11px] tabular-nums transition-colors duration-300 md:inline",
                                      active ? "text-[#F5F6FA]" : "text-[#747C8F] group-hover:text-[#C9CEDB]",
                                    )}
                                  >
                                    {act.index}
                                  </span>
                                  <span
                                    aria-hidden="true"
                                    className={cn(
                                      "block h-px w-full transition-[scale,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:w-6 md:origin-right",
                                      active
                                        ? "bg-[#F5F6FA] md:scale-x-100"
                                        : past
                                          ? "bg-white/[0.62] md:scale-x-[0.4] md:bg-white/[0.38] md:group-hover:scale-x-[0.6]"
                                          : "bg-white/[0.38] md:scale-x-[0.4] md:group-hover:scale-x-[0.6]",
                                    )}
                                  />
                                </button>
                              </li>
                            );
                          })}
                        </ol>
                      </li>
                    );
                  })}
                </ol>
              </nav>

              <div className="relative isolate grid md:max-w-[min(36rem,42vw)]">
                {/* The only legibility aid: a soft radial vignette, no box. */}
                <div
                  aria-hidden="true"
                  className="absolute -inset-x-[22%] -inset-y-[30%] -z-10 hidden bg-[radial-gradient(closest-side,rgba(6,6,10,0.8),rgba(6,6,10,0.45)_55%,rgba(6,6,10,0))] md:block"
                />
                {STORY_ACTS.map((act, index) => {
                  const active = index === activeAct;
                  return (
                    <article
                      key={act.id}
                      data-active={active}
                      data-side={index < activeAct ? "before" : "after"}
                      aria-hidden={!active}
                      inert={!active}
                      className="parsory-chapter self-start md:self-end"
                    >
                      <p className="text-[13px] font-medium tabular-nums text-[#8E95A8]">{actCounter(act)}</p>
                      <h3 className="mt-3 text-balance font-display md:mt-4 text-[length:clamp(2rem,4.2vw,3.75rem)] font-semibold leading-[1.04] tracking-[-0.035em] text-[#F5F6FA]">
                        {headlineSegments(act.headline).map((segment) => (
                          <span key={segment} className="block">
                            {segment}
                          </span>
                        ))}
                      </h3>
                      <div className="mt-3 md:mt-5">
                        <p className="max-w-[42ch] text-pretty text-[17px] leading-[1.55] text-[#B2B8C9]">
                          <InlineCopy text={act.sentence} codeClassName="text-[#D5DAE8]" />
                        </p>
                        <StatLine stat={act.stat} />
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="sr-only" aria-live="polite">
            {`Act ${current.index} of 08, ${current.name}: ${current.headline}`}
          </p>
        </div>
      </div>
    </>
  );
}
