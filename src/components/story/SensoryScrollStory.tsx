"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUp } from "lucide-react";
import { ScanFocusButton } from "@/components/scanner/ScanFocusButton";
import { InlineCopy } from "@/components/ui/InlineCopy";
import { cn } from "@/lib/utils/cn";
import { actFocusProgress, actFromProgress, STORY_ACTS } from "./acts";
import { accentInk } from "./layers";
import { PerceptionWebGLScene } from "./PerceptionWebGLScene";
import { scrollPageTo, useSmoothScroll } from "./smooth-scroll";
import type { StoryAct } from "./types";
import { MOBILE_QUERY, REDUCED_MOTION_QUERY, useMediaQuery } from "./useMediaQuery";

/** Seconds the scrubbed progress trails the scroll position (cinematic inertia). */
const SCRUB_SECONDS = 1.2;
const LAST_ACT = STORY_ACTS.length - 1;

/**
 * The perception story: an intro, then a 550vh runway whose sticky,
 * full-bleed stage holds the WebGL scene (PerceptionWebGLScene, Part 2) and a
 * frameless editorial overlay. One scrubbed ScrollTrigger drives everything:
 * `progressRef` (0..1, mutated per frame for the scene), the rail fill
 * (written straight to the DOM) and `activeAct`, which re-renders React only
 * when a threshold is crossed. Lenis smooths desktop wheel scrolling; touch
 * and reduced-motion users keep native scrolling.
 */
export function SensoryScrollStory() {
  const runwayRef = useRef<HTMLDivElement>(null);
  const railFillRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef(0);
  const actRef = useRef<StoryAct>(0);
  const [activeAct, setActiveAct] = useState<StoryAct>(0);
  const [isVisible, setIsVisible] = useState(false);
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);

  useSmoothScroll(!isMobile && !reducedMotion);

  // Scrubbed progress -> progressRef, rail fill and act thresholds.
  useEffect(() => {
    const runway = runwayRef.current;
    if (!runway) return;
    gsap.registerPlugin(ScrollTrigger);

    const apply = (value: number) => {
      progressRef.current = value;
      const fill = railFillRef.current;
      if (fill) fill.style.transform = `scaleX(${value})`;
      const next = actFromProgress(value);
      if (next !== actRef.current) {
        actRef.current = next;
        setActiveAct(next);
      }
    };

    // Fixed 0 -> 1 tween on a plain object: no invalidateOnRefresh, so a
    // refresh can never re-record its start value mid-story.
    const playhead = { value: 0 };
    const ctx = gsap.context(() => {
      gsap.to(playhead, {
        value: 1,
        ease: "none",
        onUpdate: () => apply(playhead.value),
        scrollTrigger: {
          trigger: runway,
          start: "top top",
          end: "bottom bottom",
          scrub: reducedMotion ? true : SCRUB_SECONDS,
          // Refreshes reposition the tween with callbacks suppressed: re-sync.
          onRefresh: () => apply(playhead.value),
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
      ctx.revert();
    };
  }, [reducedMotion]);

  // Visibility for the scene's render loop (starts half a viewport early).
  useEffect(() => {
    const runway = runwayRef.current;
    if (!runway) return;
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry?.isIntersecting ?? false), {
      rootMargin: "50% 0px 50% 0px",
    });
    observer.observe(runway);
    return () => observer.disconnect();
  }, []);

  const jumpToAct = (act: StoryAct) => {
    const runway = runwayRef.current;
    if (!runway) return;
    const top = runway.getBoundingClientRect().top + window.scrollY;
    const distance = runway.offsetHeight - window.innerHeight;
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
          How Parsory reads a webpage, layer by layer.
        </h2>
        <p className="mt-5 max-w-xl text-pretty text-[16px] leading-relaxed text-[#9BA3B3] sm:text-[17px]">
          Five measurable layers, from the raw HTTP response to the files an agent can act on. Scroll to take a
          page apart.
        </p>
      </header>

      {/* Runway: its scroll distance is the story's timeline. */}
      <div ref={runwayRef} className="relative h-[460vh] bg-[#06060A] md:h-[550vh]">
        <div className="sticky top-0 h-svh w-full overflow-hidden md:h-screen">
          <PerceptionWebGLScene progressRef={progressRef} isVisible={isVisible} isMobile={isMobile} />

          {/* Legibility scrims: left on desktop, bottom on mobile. Not frames. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,#06060A_0%,#06060A_40%,rgba(6,6,10,0)_66%)] md:bg-[linear-gradient(90deg,#06060A_0%,rgba(6,6,10,0.9)_30%,rgba(6,6,10,0)_56%)]"
          />

          <div className="relative mx-auto flex h-full w-full max-w-7xl flex-col px-5 pb-4 pt-[calc(var(--nav-height)+1.5rem)] sm:px-6 md:pb-6 lg:px-8">
            <div className="flex min-h-0 flex-1 items-end pb-2 md:items-center md:pb-0">
              <div className="grid w-full max-w-[34rem]">
                {STORY_ACTS.map((act, index) => {
                  const active = index === activeAct;
                  return (
                    <article
                      key={act.layer.id}
                      data-active={active}
                      aria-hidden={!active}
                      inert={!active}
                      className="parsory-chapter"
                    >
                      <p className="flex items-center gap-2.5 text-[13px] font-medium">
                        <span className="font-mono tabular-nums text-[#7D8597]">
                          {act.layer.index}
                          <span className="text-[#4F5566]"> / 05</span>
                        </span>
                        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: act.layer.accent }} />
                        <span style={{ color: accentInk(act.layer.accent, 0.45) }}>{act.layer.name}</span>
                      </p>
                      <h3 className="mt-3 text-balance font-display text-[1.85rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F5F6FA] sm:text-[2.5rem] lg:text-[3rem]">
                        {act.headline}
                      </h3>
                      <p className="mt-3 max-w-[30rem] text-pretty text-[15px] leading-relaxed text-[#9BA3B3] md:mt-4 md:text-[17px]">
                        <InlineCopy text={act.layer.summary} />
                      </p>
                      <p className="mt-4 flex items-baseline gap-3 border-t border-white/[0.07] pt-4 md:mt-6 md:pt-5">
                        <span className="shrink-0 font-mono text-[1.5rem] font-medium tabular-nums tracking-[-0.02em] text-[#F5F6FA] md:text-[1.75rem]">
                          {act.metric.value}
                        </span>
                        <span className="text-[13px] leading-snug text-[#9BA3B3]">
                          <InlineCopy text={act.metric.label} />
                        </span>
                      </p>
                      {index === LAST_ACT && (
                        <ScanFocusButton className="group mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-md text-[14px] font-medium text-[#D5DAE8] outline-none transition-colors duration-150 hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80">
                          Run this scan on your site
                          <ArrowUp aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5" />
                        </ScanFocusButton>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>

            <p className="sr-only" aria-live="polite">
              {`Layer ${current.layer.index} of 05, ${current.layer.name}: ${current.headline}`}
            </p>

            <nav aria-label="Story layers" className="mt-4 shrink-0 md:mt-6">
              <div className="relative h-px bg-white/[0.08]">
                <span
                  ref={railFillRef}
                  className="absolute inset-0 origin-left bg-[#F5F6FA]/70"
                  style={{ transform: "scaleX(0)" }}
                />
              </div>
              <ol className="grid grid-cols-5 gap-1 sm:gap-2">
                {STORY_ACTS.map((act, index) => {
                  const active = index === activeAct;
                  return (
                    <li key={act.layer.id}>
                      <button
                        type="button"
                        onClick={() => jumpToAct(index as StoryAct)}
                        aria-current={active ? "step" : undefined}
                        aria-label={`Go to layer ${act.layer.index}: ${act.layer.name}`}
                        className={cn(
                          "flex min-h-11 w-full items-center gap-2 rounded-md text-left text-[12px] font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80",
                          active ? "text-[#F5F6FA]" : "text-[#6B7385] hover:text-[#C9CEDB]",
                        )}
                      >
                        <span className="font-mono text-[11px] tabular-nums">{act.layer.index}</span>
                        <span className="hidden truncate sm:inline">{act.layer.name}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <p className="text-[11px] text-[#5F6678]">Figures from an illustrative site.</p>
            </nav>
          </div>
        </div>
      </div>
    </>
  );
}
