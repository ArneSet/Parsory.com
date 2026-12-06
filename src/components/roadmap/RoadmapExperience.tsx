"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Check, Layers, Radio, ShieldCheck, Sparkles } from "lucide-react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { InlineCopy } from "@/components/ui/InlineCopy";
import { EYEBROW_CLASS, PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import { HORIZON_FRAME, NORTH_STAR_RISE } from "./horizon";
import { ROADMAP_PHASES, roadmapPhaseAnchor, type RoadmapPhase, type RoadmapStatus } from "./phases";

// The WebGL horizon is client-only and progressively enhances the CSS horizon below.
const RoadmapHorizonCanvas = dynamic(
  () => import("@/components/three/RoadmapHorizonCanvas").then((mod) => mod.RoadmapHorizonCanvas),
  { ssr: false },
);

const LAST_PHASE = ROADMAP_PHASES.length - 1;
/** How long a selected milestone holds focus while the page scrolls to its card. */
const JUMP_HOLD_MS = 1400;

const STATUS_CHIP: Record<RoadmapStatus, string> = {
  live: "border-[#34D399]/35 bg-[#34D399]/10 text-[#34D399]",
  next: "border-[#6A5CFF]/40 bg-[#6A5CFF]/10 text-[#C4BDFF]",
  planned: "border-white/[0.12] bg-white/[0.04] text-[#C9CEDB]",
  vision: "border-[#FF8A3D]/35 bg-[#FF8A3D]/10 text-[#FFB27A]",
};

const PRINCIPLES = [
  {
    icon: Layers,
    tint: "text-[#A9A1FF]",
    title: "Zero-disruption bridge",
    body: "Your frontend stays untouched for humans. The machine-native layer goes in beside it, in minutes.",
  },
  {
    icon: ShieldCheck,
    tint: "text-[#34D399]",
    title: "Browser-verified, deterministic",
    body: "Raw HTTP against headless Chromium exposes real hydration gaps, and every artifact ships with a SHA-256 checksum.",
  },
  {
    icon: Radio,
    tint: "text-[#FFB27A]",
    title: "Host-agnostic, zero lock-in",
    body: "Vercel, Shopify, WordPress, AWS, Cloudflare or bare metal: the surface works wherever your site lives.",
  },
] as const;

/** The stage is the viewport below the navbar; the horizon is laid out in fractions of its height. */
const STAGE_HEIGHT = "(100svh - var(--nav-height))";
const stageHeights = (fraction: number) => `calc(${STAGE_HEIGHT} * ${fraction.toFixed(4)})`;

/*
 * Where each phase's stratum sits on the static horizon, nearest first: how
 * far below the horizon and how wide. Phones stack them in pixels under the
 * milestone strip; from 768px they take the WebGL strata's own places.
 */
const FALLBACK_STRATA = [
  { compactBelow: 46, compactSpan: 58, below: 0.26, span: 0.92 },
  { compactBelow: 30, compactSpan: 42, below: 0.105, span: 0.49 },
  { compactBelow: 19, compactSpan: 30, below: 0.046, span: 0.33 },
  { compactBelow: 11, compactSpan: 21, below: 0.015, span: 0.25 },
  { compactBelow: 5, compactSpan: 14, below: 0.003, span: 0.2 },
] as const;

const { arc: ARC } = HORIZON_FRAME;
/** How far down the arc's own box the horizon cuts it off. */
const ARC_HORIZON_CUT = ((ARC.radius - ARC.centreBelow) / (ARC.radius * 2)) * 100;
const ARC_MASK = `linear-gradient(to bottom, #000 0%, #000 ${(ARC_HORIZON_CUT * 0.8).toFixed(1)}%, transparent ${ARC_HORIZON_CUT.toFixed(1)}%)`;

const FALLBACK_FRAME = {
  "--axis-wide": `calc(50% + min(${(HORIZON_FRAME.axisShift * 100).toFixed(2)}%, ${HORIZON_FRAME.axisShiftMaxPx}px))`,
  "--horizon-wide": stageHeights(HORIZON_FRAME.horizon),
} as CSSProperties;

const HORIZON_HAIRLINE =
  "bg-[linear-gradient(90deg,transparent_4%,rgba(106,92,255,0.5)_32%,rgba(230,233,245,0.6)_54%,rgba(255,138,61,0.45)_76%,transparent_96%)]";

/**
 * The CSS obsidian horizon: the whole stage on phones, with reduced motion
 * and without WebGL, and the first paint everywhere else. It follows the
 * phase in focus too. On phones the horizon is the milestone strip's own
 * lower edge, with the five strata stacked right beneath it and nothing
 * crossing the copy; from 768px it takes the canvas's framing.
 */
function HorizonFallback({ active, faded }: { active: number; faded: boolean }) {
  return (
    <div
      style={FALLBACK_FRAME}
      className={cn(
        "absolute inset-0 transition-opacity duration-700 ease-out [--axis:50%] [--horizon:2.75rem] motion-reduce:transition-none md:[--axis:var(--axis-wide)] md:[--horizon:var(--horizon-wide)]",
        faded && "opacity-0",
      )}
    >
      <div className="absolute inset-x-0 top-[var(--horizon)] h-[36svh] bg-[radial-gradient(58%_100%_at_var(--axis)_0%,rgba(106,92,255,0.16),rgba(6,6,10,0)_72%)] lg:bg-[radial-gradient(46%_100%_at_var(--axis)_0%,rgba(106,92,255,0.17),rgba(6,6,10,0)_72%)]" />
      {/* Perspective floor grid receding into the horizon. */}
      <div className="absolute inset-x-0 bottom-0 top-[var(--horizon)] overflow-hidden [mask-image:linear-gradient(to_bottom,transparent_0%,#000_16%,#000_58%,transparent_100%)] [perspective-origin:var(--axis)_0%] [perspective:520px]">
        <div className="absolute inset-x-[-40%] inset-y-0 origin-top bg-[linear-gradient(rgba(230,233,245,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(230,233,245,0.06)_1px,transparent_1px)] bg-[length:56px_56px] bg-[position:center_top] [transform:rotateX(64deg)]" />
      </div>
      {/* The orbital arc, with the North Star where it crosses the optical axis. */}
      <div
        className="absolute hidden -translate-x-1/2 rounded-full border border-[#8A7CFF]/30 md:block"
        style={{
          left: `calc(var(--axis) + ${stageHeights(ARC.centreRight)})`,
          top: `calc(var(--horizon) - ${stageHeights(ARC.radius - ARC.centreBelow)})`,
          width: stageHeights(ARC.radius * 2),
          height: stageHeights(ARC.radius * 2),
          maskImage: ARC_MASK,
          WebkitMaskImage: ARC_MASK,
        }}
      />
      <div
        className="absolute left-[var(--axis)] hidden h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFC871] shadow-[0_0_14px_3px_rgba(255,200,113,0.45)] md:block"
        style={{ top: `calc(var(--horizon) - ${stageHeights(NORTH_STAR_RISE)})` }}
      />
      {/* Horizon hairline (on phones the milestone strip carries it). */}
      <div className={cn("absolute inset-x-0 top-[var(--horizon)] hidden h-px md:block", HORIZON_HAIRLINE)} />
      {/* Five strata, nearest first. */}
      {ROADMAP_PHASES.map((phase, index) => {
        const stratum = FALLBACK_STRATA[index];
        if (!stratum) return null;
        const focused = index === active;
        const style = {
          "--below-compact": `${stratum.compactBelow}px`,
          "--below": stageHeights(stratum.below),
          "--span-compact": `${stratum.compactSpan}%`,
          "--span": `min(${stageHeights(stratum.span)}, 92%)`,
          backgroundImage: `linear-gradient(90deg, transparent, ${phase.accent} 18%, ${phase.accent} 82%, transparent)`,
          boxShadow: focused ? `0 0 18px 1px ${phase.accent}66` : undefined,
        } as CSSProperties;
        return (
          <div
            key={phase.id}
            style={style}
            className={cn(
              "absolute left-[var(--axis)] top-[calc(var(--horizon)+var(--below-compact))] w-[var(--span-compact)] -translate-x-1/2 rounded-full transition-[opacity,height] duration-500 ease-out motion-reduce:transition-none md:top-[calc(var(--horizon)+var(--below))] md:w-[var(--span)]",
              focused ? "h-[2px] opacity-100" : index < active ? "h-px opacity-[0.16]" : "h-px opacity-[0.42]",
            )}
          />
        );
      })}
    </div>
  );
}

function StatusChip({ phase }: { phase: RoadmapPhase }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-0.5 text-[12px] font-medium",
        STATUS_CHIP[phase.status],
      )}
    >
      {phase.status === "live" && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />}
      {phase.statusLabel}
    </span>
  );
}

/**
 * The roadmap as one scrolling horizon: five phase cards in document order
 * (all of them in the HTML, readable without JavaScript) over a pinned
 * stage. The card crossing the middle of the viewport is the phase in
 * focus; the milestone selector jumps to a card and moves the focus at once.
 * Either way the stage's camera travels to that phase's stratum.
 */
export function RoadmapExperience() {
  const [active, setActive] = useState(0);
  const [canvasReady, setCanvasReady] = useState(false);
  /** Spoken confirmation of a milestone jump; reading through the cards stays silent. */
  const [announcement, setAnnouncement] = useState("");
  const cardRefs = useRef<Array<HTMLElement | null>>([]);
  /** Milestone a selector jump is travelling to; a timer ends the hold if the scroll never arrives. */
  const jumpRef = useRef<{ index: number; timer: number } | null>(null);

  useEffect(() => {
    const cards = cardRefs.current.filter((card): card is HTMLElement => card !== null);
    if (!cards.length) return;
    // A thin band across the middle of the viewport is the focus line.
    const onLine = new Set<number>();
    const observer = new IntersectionObserver(
      (entries) => {
        let next = -1;
        for (const entry of entries) {
          const index = cards.indexOf(entry.target as HTMLElement);
          if (index < 0) continue;
          if (entry.isIntersecting) {
            onLine.add(index);
            next = index;
          } else {
            onLine.delete(index);
          }
        }
        if (next < 0) {
          if (onLine.size > 0) return;
          // Nothing on the line (the gap between two cards, or a jump past
          // them all): the card nearest to it has the focus.
          const middle = window.innerHeight / 2;
          let nearest = Infinity;
          cards.forEach((card, index) => {
            const box = card.getBoundingClientRect();
            const distance = Math.abs((box.top + box.bottom) / 2 - middle);
            if (distance < nearest) {
              nearest = distance;
              next = index;
            }
          });
        }
        const jump = jumpRef.current;
        if (jump) {
          // Cards passed on the way to a selected milestone never take the focus.
          if (next !== jump.index) return;
          window.clearTimeout(jump.timer);
          jumpRef.current = null;
        }
        setActive(next);
      },
      { rootMargin: "-48% 0px -48% 0px", threshold: 0 },
    );
    cards.forEach((card) => observer.observe(card));
    return () => {
      observer.disconnect();
      if (jumpRef.current) window.clearTimeout(jumpRef.current.timer);
      jumpRef.current = null;
    };
  }, []);

  const selectPhase = (index: number) => {
    const card = cardRefs.current[index];
    if (!card) return;
    if (jumpRef.current) window.clearTimeout(jumpRef.current.timer);
    jumpRef.current = {
      index,
      timer: window.setTimeout(() => {
        jumpRef.current = null;
      }, JUMP_HOLD_MS),
    };
    setActive(index);
    const phase = ROADMAP_PHASES[index];
    if (phase) setAnnouncement(`In focus: ${phase.version}, ${phase.horizon}, ${phase.statusLabel}. ${phase.title}`);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Centre the card on the focus line; one taller than the viewport starts at its heading instead.
    const clearance = Number.parseFloat(getComputedStyle(card).scrollMarginTop) || 0;
    const tall = card.offsetHeight > window.innerHeight - clearance - 24;
    card.scrollIntoView({ block: tall ? "start" : "center", behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <div className="relative isolate">
      {/* Stage: pinned under the navbar, behind the page, for the whole roadmap. */}
      <div
        aria-hidden="true"
        className="pointer-events-none sticky top-[var(--nav-height)] -z-10 h-[calc(100svh-var(--nav-height))] w-full overflow-hidden bg-[#06060A]"
      >
        <HorizonFallback active={active} faded={canvasReady} />
        <RoadmapHorizonCanvas activePhaseIndex={active} onReady={() => setCanvasReady(true)} />
        {/*
          Legibility: phones keep the band under the milestone strip clear and
          quieten the rest; wide layouts read the copy column on obsidian and
          open the horizon to its right.
        */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,6,10,0)_6.5rem,rgba(6,6,10,0.78)_11rem,rgba(6,6,10,0.86)_100%)] md:bg-[linear-gradient(180deg,rgba(6,6,10,0.72)_0%,rgba(6,6,10,0.5)_40%,rgba(6,6,10,0.82)_100%)] lg:bg-[linear-gradient(90deg,#06060A_0%,rgba(6,6,10,0.92)_30%,rgba(6,6,10,0.4)_50%,rgba(6,6,10,0)_64%)]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-[linear-gradient(to_top,#06060A,rgba(6,6,10,0))]" />
      </div>

      <div className="relative -mt-[calc(100svh-var(--nav-height))]">
        {/* Milestone selector, narrow layouts: a pinned strip under the navbar, its lower edge the horizon. */}
        <nav
          aria-label="Roadmap milestones"
          className="sticky top-[var(--nav-height)] z-30 bg-[#06060A] lg:hidden"
        >
          <span aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 bottom-0 h-px", HORIZON_HAIRLINE)} />
          <ol className="mx-auto flex w-full max-w-7xl gap-1 overflow-x-auto px-3 [scrollbar-width:none] sm:px-5 [&::-webkit-scrollbar]:hidden">
            {ROADMAP_PHASES.map((phase, index) => {
              const isActive = index === active;
              return (
                <li key={phase.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => selectPhase(index)}
                    aria-current={isActive ? "step" : undefined}
                    aria-label={`Go to ${phase.version}, ${phase.horizon}: ${phase.statusLabel}`}
                    className={cn(
                      "relative flex min-h-11 items-center gap-2 px-3 font-mono text-[13px] tabular-nums outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80",
                      isActive ? "text-[#F5F6FA]" : "text-[#8A93A5]",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full transition-opacity duration-200"
                      style={{ backgroundColor: phase.accent, opacity: isActive ? 1 : 0.45 }}
                    />
                    {phase.version}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-[#F5F6FA] transition-opacity duration-200",
                        isActive ? "opacity-100" : "opacity-0",
                      )}
                    />
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="mx-auto w-full max-w-7xl px-4 pb-24 sm:px-6 lg:grid lg:grid-cols-[minmax(0,40rem)_minmax(0,1fr)] lg:gap-x-12 lg:px-8">
          <div className="min-w-0 pt-[4.75rem] md:pt-14 lg:pt-16">
            <header>
              <p className={EYEBROW_CLASS}>Product roadmap &middot; 2026 &rarr; 2028</p>
              <h1 className="mt-3 text-balance font-display text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.04em] text-[#F5F6FA] sm:text-5xl">
                Opening the second door to the Agentic OS.
              </h1>
              <p className="mt-4 max-w-xl text-pretty text-[15px] leading-relaxed text-[#9BA3B3] sm:text-base">
                Parsory never asks you to abandon or rebuild your human website. It compiles the headless layer
                beside it, turning existing websites and apps into services that Claude, ChatGPT, Microsoft
                Copilot and the Generative UI of smart glasses can perceive, operate and transact with.
              </p>
            </header>

            <section
              aria-label="Engineering principles"
              className="mt-9 grid gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.07] sm:grid-cols-3"
            >
              {PRINCIPLES.map(({ icon: Icon, tint, title, body }) => (
                <div key={title} className="bg-[#101018] p-5">
                  <div className="flex items-center gap-2 text-[13px] font-medium text-[#E6E9F5]">
                    <Icon aria-hidden="true" className={cn("h-4 w-4 shrink-0", tint)} />
                    {title}
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#9BA3B3]">{body}</p>
                </div>
              ))}
            </section>

            <ol className="mt-12 space-y-6 sm:mt-16 lg:space-y-10">
              {ROADMAP_PHASES.map((phase, index) => {
                const isActive = index === active;
                const titleId = `${roadmapPhaseAnchor(phase)}-title`;
                return (
                  <li key={phase.id}>
                    <article
                      id={roadmapPhaseAnchor(phase)}
                      ref={(element) => {
                        cardRefs.current[index] = element;
                      }}
                      aria-labelledby={titleId}
                      data-active={isActive}
                      className={cn(
                        PANEL_CLASS,
                        "scroll-mt-28 p-6 transition-[border-color] duration-500 sm:p-8",
                        isActive && "border-white/[0.18]",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-7 left-0 w-[2px] rounded-full transition-opacity duration-500"
                        style={{ backgroundColor: phase.accent, opacity: isActive ? 1 : 0 }}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="flex items-center gap-3">
                          <span className="font-mono text-sm font-semibold tabular-nums text-[#F5F6FA]">{phase.version}</span>
                          <span aria-hidden="true" className="text-[#444A59]">
                            &middot;
                          </span>
                          <span className="font-mono text-xs tabular-nums text-[#9BA3B3]">{phase.horizon}</span>
                        </p>
                        <StatusChip phase={phase} />
                      </div>

                      <h2
                        id={titleId}
                        className="mt-4 text-balance font-display text-xl font-semibold tracking-[-0.025em] text-[#F5F6FA] sm:text-2xl"
                      >
                        {phase.title}
                      </h2>
                      <p className="mt-2 text-pretty text-sm leading-relaxed text-[#9BA3B3]">{phase.thesis}</p>

                      <ul className="mt-5 space-y-2.5 border-t border-white/[0.06] pt-5 text-[13.5px] leading-relaxed text-[#C9CEDB]">
                        {phase.deliverables.map((item) => (
                          <li key={item} className="flex items-start gap-2.5">
                            {phase.status === "live" ? (
                              <Check aria-hidden="true" className="mt-[3px] h-4 w-4 shrink-0 text-[#34D399]" strokeWidth={2.25} />
                            ) : (
                              <span
                                aria-hidden="true"
                                className="mx-[5px] mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full border"
                                style={{ borderColor: phase.accent }}
                              />
                            )}
                            <span className="min-w-0">
                              <InlineCopy text={item} codeClassName="break-words text-[#E6E9F5]" />
                            </span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  </li>
                );
              })}
            </ol>

            <section
              aria-labelledby="roadmap-cta-title"
              className={cn(PANEL_CLASS, "mt-12 flex flex-col justify-between gap-6 p-6 sm:p-8 lg:mt-16")}
            >
              <div>
                <p className={EYEBROW_CLASS}>Start with v1.0 today</p>
                <h2
                  id="roadmap-cta-title"
                  className="mt-2 text-balance font-display text-xl font-semibold tracking-[-0.02em] text-[#F5F6FA]"
                >
                  See your domain the way agents do.
                </h2>
                <p className="mt-1.5 text-pretty text-sm leading-relaxed text-[#9BA3B3]">
                  Run a free Dual-Fetch analysis in seconds, then compile the Headless Kit and go live as a
                  hosted MCP surface.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link href="/" className={cn(PRIMARY_BUTTON, "h-11 px-5 text-sm")}>
                  Analyze a domain
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
                <Link href="/pricing" className={cn(SECONDARY_BUTTON, "h-11 px-5 text-sm")}>
                  <Sparkles aria-hidden="true" className="h-4 w-4" />
                  View pricing
                </Link>
              </div>
            </section>
          </div>

          {/*
            Milestone selector, wide layouts: pinned in the stage's sky, above
            the horizon it steers, so it never sits on a stratum.
          */}
          <div className="hidden lg:block">
            <nav
              aria-label="Roadmap milestones"
              className="sticky top-[var(--nav-height)] flex h-[calc(100svh-var(--nav-height))] items-start justify-end pt-8"
            >
              <div className="relative">
                {/* A soft obsidian field, so the orbital arc dims as it passes behind the labels. */}
                <span aria-hidden="true" className="absolute -inset-x-6 -inset-y-4 -z-10 rounded-[2rem] bg-[#06060A]/85 blur-xl" />
                <span aria-hidden="true" className="absolute bottom-[1.375rem] right-0 top-[1.375rem] w-px bg-white/[0.1]">
                  <span
                    className="absolute inset-0 origin-top bg-[#F5F6FA]/50 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                    style={{ transform: `scaleY(${active / LAST_PHASE})` }}
                  />
                </span>
                <ol className="flex flex-col">
                  {ROADMAP_PHASES.map((phase, index) => {
                    const isActive = index === active;
                    return (
                      <li key={phase.id}>
                        <button
                          type="button"
                          onClick={() => selectPhase(index)}
                          aria-current={isActive ? "step" : undefined}
                          aria-label={`Go to ${phase.version}, ${phase.horizon}: ${phase.statusLabel}`}
                          className="group flex h-11 w-full items-center justify-end gap-4 rounded-md pl-3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80"
                        >
                          <span className="text-right">
                            <span
                              className={cn(
                                "block font-mono text-[13px] tabular-nums transition-colors duration-300",
                                isActive ? "text-[#F5F6FA]" : "text-[#8A93A5] group-hover:text-[#C9CEDB]",
                              )}
                            >
                              {phase.version}
                            </span>
                            <span
                              className={cn(
                                "block text-[12px] transition-colors duration-300",
                                isActive ? "text-[#C9CEDB]" : "text-[#7D8597]",
                              )}
                            >
                              {phase.horizon} &middot; {phase.statusLabel}
                            </span>
                          </span>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "block h-px w-7 origin-right transition-[scale,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                              isActive ? "scale-x-100" : "scale-x-[0.4] bg-white/[0.4] group-hover:scale-x-[0.65]",
                            )}
                            style={isActive ? { backgroundColor: phase.accent } : undefined}
                          />
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </nav>
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
