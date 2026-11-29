"use client";

import { Fragment, type FormEvent } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle, ArrowRight, Link2, ShieldCheck } from "lucide-react";
import { PipelineProgressBar } from "@/components/scanner/PipelineProgressBar";
import { useScanLauncher } from "@/hooks/useScanLauncher";
import { cn } from "@/lib/utils/cn";
import { FILTER_MODES } from "@/types/scan";

// WebGL backdrop is client-only and progressively enhances the CSS aurora.
const HeroAmbientCanvas = dynamic(
  () =>
    import("@/components/three/HeroAmbientCanvas").then(
      (mod) => mod.HeroAmbientCanvas,
    ),
  { ssr: false },
);

// Stable id so later CTAs can `document.getElementById(...)` scroll & focus it.
const HERO_SCAN_INPUT_ID = "hero-scan-url-input";

const DEMO_TARGETS = ["stripe.com", "linear.app", "vercel.com", "example.com"] as const;

const CRAWLER_SIGNALS = [
  "GPTBot",
  "OAI-SearchBot",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
  "/llms.txt",
  "Schema.org JSON-LD",
] as const;

export function HeroScanner() {
  const {
    url,
    setUrl,
    filterMode,
    setFilterMode,
    isScanning,
    currentStatus,
    streamEvent,
    error,
    launchScan,
  } = useScanLauncher("full");

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void launchScan();
  };

  const handleDemoScan = (domain: string) => {
    const target = `https://${domain}`;
    setUrl(target);
    void launchScan({ url: target });
  };

  // Light the first rail stage the instant the request is in flight.
  const railStatus = currentStatus ?? (isScanning ? "queued" : null);
  const statusMessage = isScanning
    ? streamEvent?.message || "Initializing sandboxed scan worker..."
    : currentStatus === "failed"
      ? "Scan halted before signal synthesis."
      : currentStatus === "completed"
        ? "Signals synthesized — opening report..."
        : "Parse. Perceive. Understand.";

  return (
    <section
      data-phase2-slot="hero-command-scanner"
      aria-labelledby="hero-heading"
      className="relative isolate flex min-h-[calc(100svh-4.5rem)] flex-col overflow-x-clip"
    >
      {/* ------------------------------------------------------------------ */}
      {/* Backdrop — extends up behind the floating navbar                    */}
      {/* ------------------------------------------------------------------ */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-[4.5rem] bottom-0 -z-10"
      >
        <div className="parsory-atmosphere absolute inset-0" />
        <div className="parsory-mesh-grid absolute inset-0 opacity-70" />
        <HeroAmbientCanvas
          isScanning={isScanning}
          className="[mask-image:linear-gradient(to_bottom,#000_0%,#000_72%,transparent_100%)]"
        />
        {isScanning && (
          <div className="absolute inset-0 overflow-hidden md:hidden motion-reduce:hidden">
            <div className="parsory-css-sweep absolute inset-y-0 left-0 w-24 bg-[linear-gradient(90deg,transparent,rgba(106,92,255,0.22),rgba(255,138,61,0.32),transparent)] blur-md" />
          </div>
        )}
        <div className="parsory-noise absolute inset-0" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#0B0B12]" />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Content                                                             */}
      {/* ------------------------------------------------------------------ */}
      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 pb-[5.25rem] pt-6 text-center sm:px-6 sm:pt-8">
        {/* Eyebrow */}
        <div className="parsory-specular inline-flex items-center gap-2.5 rounded-full border border-white/[0.07] bg-white/[0.035] py-1.5 pl-3 pr-4 text-xs font-medium text-[#E6E9F5]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#34D399] opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#34D399] shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
          </span>
          <span>The Sensory Layer for the Agentic Web.</span>
        </div>

        {/* Display headline */}
        <h1
          id="hero-heading"
          className="mt-5 font-display text-[2.55rem] font-bold leading-[1.04] tracking-[-0.038em] text-[#E6E9F5] sm:text-6xl lg:text-[4.35rem]"
        >
          <span className="block">Machine perception,</span>
          <span className="block">
            <span className="parsory-gradient-sheen inline-block pb-[0.06em]">
              made visible.
            </span>
          </span>
        </h1>

        <p className="mx-auto mt-4 max-w-[39rem] text-base leading-relaxed text-[#9BA3B3] sm:text-lg">
          See how AI agents parse, perceive, and understand any website in
          seconds. Deterministic Playwright audits &mdash;{" "}
          <span className="text-[#E6E9F5]/90">zero login required.</span>
        </p>

        {/* Liquid-glass command bar */}
        <form
          onSubmit={handleSubmit}
          aria-label="Scan a website"
          className="mt-8 w-full max-w-[44rem]"
        >
          <div
            className="parsory-halo rounded-[22px]"
            data-active={isScanning ? "true" : undefined}
          >
            <div className="parsory-glass-strong parsory-specular rounded-[22px] p-2">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label htmlFor={HERO_SCAN_INPUT_ID} className="sr-only">
                  Website URL to scan
                </label>
                <div className="relative flex-1">
                  <Link2
                    aria-hidden="true"
                    className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BA3B3]"
                  />
                  <input
                    id={HERO_SCAN_INPUT_ID}
                    type="text"
                    name="targetUrl"
                    inputMode="url"
                    autoComplete="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    disabled={isScanning}
                    placeholder="https://your-website.com"
                    className="h-14 w-full rounded-2xl border border-white/[0.06] bg-[rgba(8,8,14,0.72)] pl-11 pr-4 font-mono text-[15px] text-[#E6E9F5] shadow-[inset_0_2px_10px_rgba(0,0,0,0.5)] outline-none transition-colors placeholder:text-[#9BA3B3]/50 focus:border-[#6A5CFF]/35 disabled:opacity-60"
                  />
                </div>

                {/* Hero primary CTA (ui-system.png) */}
                <button
                  type="submit"
                  disabled={isScanning}
                  aria-busy={isScanning}
                  className="group relative inline-flex h-14 shrink-0 items-center justify-center gap-2.5 overflow-hidden rounded-2xl border border-white/20 bg-[linear-gradient(135deg,#5546FF_0%,#6A5CFF_34%,#8B5CF6_68%,#A855F7_100%)] px-6 text-[15px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),inset_0_-10px_18px_-10px_rgba(24,12,80,0.65),0_10px_30px_-10px_rgba(106,92,255,0.85),0_0_42px_-14px_rgba(168,85,247,0.9)] outline-none transition-[transform,box-shadow,filter] duration-300 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.4),inset_0_-10px_18px_-10px_rgba(24,12,80,0.65),0_14px_38px_-10px_rgba(106,92,255,1),0_0_56px_-12px_rgba(168,85,247,1)] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B12] active:scale-[0.985] disabled:cursor-progress disabled:hover:brightness-100 sm:min-w-[12.75rem]"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -translate-x-full bg-[linear-gradient(100deg,transparent_30%,rgba(255,255,255,0.26)_50%,transparent_70%)] transition-transform duration-700 ease-out group-hover:translate-x-full group-disabled:hidden"
                  />
                  {isScanning ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/brand/ui/loader-lite.svg"
                        alt=""
                        aria-hidden="true"
                        width={28}
                        height={28}
                        className="relative h-7 w-7"
                      />
                      <span className="relative">Scanning...</span>
                    </>
                  ) : (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/brand/logos/ribbon.svg"
                        alt=""
                        aria-hidden="true"
                        width={23}
                        height={24}
                        className="relative h-6 w-auto drop-shadow-[0_1px_2px_rgba(16,8,56,0.55)]"
                      />
                      <span className="relative">Scan Website</span>
                      <ArrowRight
                        aria-hidden="true"
                        className="relative h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5"
                      />
                    </>
                  )}
                </button>
              </div>

              {/* Scan focus — tactile segmented control */}
              <fieldset
                disabled={isScanning}
                className="mt-2 flex flex-col gap-2 border-t border-white/[0.06] px-1 pb-0.5 pt-2.5 sm:flex-row sm:items-center sm:justify-between sm:pl-3"
              >
                <legend className="sr-only">Scan focus mode</legend>
                <span
                  aria-hidden="true"
                  className="text-left font-mono text-[10px] uppercase tracking-[0.22em] text-[#9BA3B3]/70"
                >
                  Scan focus
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.06] bg-[rgba(8,8,14,0.7)] p-1 shadow-[inset_0_1px_4px_rgba(0,0,0,0.55)] sm:flex">
                  {FILTER_MODES.map((mode) => {
                    const selected = filterMode === mode.id;
                    return (
                      <label
                        key={mode.id}
                        className={cn(
                          "relative flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#A855F7]/70 has-[:disabled]:cursor-not-allowed",
                          selected
                            ? "bg-[linear-gradient(180deg,#27244A_0%,#1C1A33_100%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_0_0_1px_rgba(106,92,255,0.5),0_4px_12px_-4px_rgba(106,92,255,0.55)]"
                            : "text-[#9BA3B3] hover:bg-white/[0.04] hover:text-[#E6E9F5]",
                        )}
                      >
                        <input
                          type="radio"
                          name="filterMode"
                          value={mode.id}
                          checked={selected}
                          onChange={() => setFilterMode(mode.id)}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={cn(
                            "h-1.5 w-1.5 rounded-full transition-all duration-200",
                            selected
                              ? "bg-[#A855F7] shadow-[0_0_8px_rgba(168,85,247,0.9)]"
                              : "bg-[#9BA3B3]/30",
                          )}
                        />
                        <span className="whitespace-nowrap">{mode.shortLabel}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          </div>
        </form>

        {/* Zero-bounce one-click demo targets */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2">
          <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.22em] text-[#9BA3B3]/70">
            Try:
          </span>
          {DEMO_TARGETS.map((domain, idx) => (
            <Fragment key={domain}>
              <button
                type="button"
                onClick={() => handleDemoScan(domain)}
                disabled={isScanning}
                aria-label={`Scan ${domain} now`}
                className="rounded-full border border-white/[0.07] bg-white/[0.025] px-3 py-1 font-mono text-xs text-[#E6E9F5]/80 outline-none transition-all duration-200 hover:border-[#6A5CFF]/55 hover:bg-[#6A5CFF]/10 hover:text-white hover:shadow-[0_0_18px_-6px_rgba(106,92,255,0.9)] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 disabled:pointer-events-none disabled:opacity-45"
              >
                {domain}
              </button>
              {idx < DEMO_TARGETS.length - 1 && (
                <span aria-hidden="true" className="hidden text-[#9BA3B3]/30 sm:inline">
                  &bull;
                </span>
              )}
            </Fragment>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 flex w-full max-w-[44rem] items-start gap-2.5 rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/[0.08] px-4 py-3 text-left text-xs text-[#F43F5E] backdrop-blur-md"
          >
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Live telemetry rail — non-interactive, visually distinct from the controls above */}
        <div className="mt-8 w-full max-w-[38rem]">
          <div
            aria-hidden="true"
            className="mb-4 flex items-center justify-center gap-3 font-mono text-[10px] uppercase tracking-[0.24em] text-[#9BA3B3]/65"
          >
            <span className="h-px w-10 bg-gradient-to-r from-transparent to-white/20" />
            {isScanning ? "Live pipeline" : "Perception pipeline"}
            <span className="h-px w-10 bg-gradient-to-l from-transparent to-white/20" />
          </div>
          <PipelineProgressBar
            currentStatus={railStatus}
            statusMessage={statusMessage}
          />
        </div>

        {/* AI crawler trust strip */}
        <div className="mt-7 w-full max-w-4xl border-y border-white/[0.05] py-3">
          <p className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 font-mono text-[11px] text-[#9BA3B3]">
            <span className="mr-1 inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] text-[#9BA3B3]/65">
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-[#34D399]" />
              Audited for
            </span>
            {CRAWLER_SIGNALS.map((signal, idx) => (
              <Fragment key={signal}>
                <span className="text-[#E6E9F5]/75">{signal}</span>
                {idx < CRAWLER_SIGNALS.length - 1 && (
                  <span aria-hidden="true" className="hidden text-[#9BA3B3]/30 sm:inline">
                    &bull;
                  </span>
                )}
              </Fragment>
            ))}
          </p>
        </div>
      </div>

      {/* Scroll cue */}
      <a
        href="#sensory-layers"
        aria-label="Scroll to the 5-layer perception stack"
        className="group absolute bottom-4 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 rounded-lg p-1 text-[#9BA3B3]/60 outline-none transition-colors hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
      >
        <span className="font-mono text-[9px] uppercase tracking-[0.32em]">
          Scroll
        </span>
        <span className="flex h-8 w-[18px] justify-center rounded-full border border-white/15 transition-colors group-hover:border-[#A855F7]/50">
          <span className="parsory-scroll-cue-dot mt-1.5 h-1.5 w-[3px] rounded-full bg-gradient-to-b from-[#A855F7] to-[#FF8A3D]" />
        </span>
      </a>
    </section>
  );
}
