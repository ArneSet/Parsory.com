"use client";

import type { FormEvent } from "react";
import { AlertTriangle, ArrowRight, Check, Link2, ShieldCheck } from "lucide-react";
import { ApertureSpinner } from "@/components/brand/ApertureSpinner";
import { PipelineProgressBar } from "@/components/scanner/PipelineProgressBar";
import { useScanLauncher } from "@/hooks/useScanLauncher";
import { cn } from "@/lib/utils/cn";
import { FILTER_MODES } from "@/types/scan";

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void launchScan();
  };

  return (
    <section
      data-phase2-slot="hero-command-scanner"
      className="parsory-hero-glow relative overflow-hidden border-b border-[rgba(155,163,179,0.12)]"
    >
      <div className="mx-auto max-w-4xl px-4 pb-16 pt-16 text-center sm:px-6 sm:pb-24 sm:pt-24">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#6A5CFF]/35 bg-[#131320]/90 px-4 py-1.5 text-xs font-medium text-[#E6E9F5]">
          <span className="h-2 w-2 rounded-full bg-[#34D399]" />
          <span>The Sensory Layer for the Agentic Web.</span>
        </div>

        <h1 className="font-display text-4xl font-bold tracking-tight text-[#E6E9F5] sm:text-5xl lg:text-6xl">
          Machine perception,{" "}
          <span className="parsory-gradient-text">made visible.</span>
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#9BA3B3] sm:text-lg">
          See how AI agents and machines parse, perceive, and understand any
          website. Instant deterministic audits &mdash; zero login required.
        </p>

        {/* Command URL Bar */}
        <form onSubmit={handleSubmit} className="mx-auto mt-9 max-w-2xl">
          <div className="relative rounded-2xl border border-[rgba(155,163,179,0.22)] bg-[#131320] p-2 shadow-[0_0_50px_rgba(106,92,255,0.16)] transition-colors focus-within:border-[#6A5CFF]">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BA3B3]" />
                <input
                  type="text"
                  name="targetUrl"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  disabled={isScanning}
                  placeholder="https://your-website.com"
                  aria-label="Website URL to scan"
                  className="w-full rounded-xl bg-[#0B0B12] py-3.5 pl-10 pr-4 font-mono text-sm text-[#E6E9F5] placeholder-[#9BA3B3]/60 focus:outline-none disabled:opacity-60"
                />
              </div>
              <button
                type="submit"
                disabled={isScanning}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#6A5CFF] px-6 py-3.5 text-sm font-semibold text-white transition-all hover:bg-[#5B4DF0] disabled:opacity-70"
              >
                {isScanning ? (
                  <>
                    <ApertureSpinner size={18} spinning />
                    <span>Scanning...</span>
                  </>
                ) : (
                  <>
                    <span>Scan Website</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Filter Mode Toggles */}
          <div
            role="radiogroup"
            aria-label="Scan focus mode"
            className="mt-4 flex flex-wrap items-center justify-center gap-2"
          >
            {FILTER_MODES.map((mode) => {
              const selected = filterMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isScanning}
                  onClick={() => setFilterMode(mode.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                    selected
                      ? "border-[#6A5CFF] bg-[#6A5CFF]/15 text-[#E6E9F5]"
                      : "border-[rgba(155,163,179,0.16)] bg-[#131320] text-[#9BA3B3] hover:border-[rgba(155,163,179,0.35)] hover:text-[#E6E9F5]",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-3.5 w-3.5 items-center justify-center rounded border",
                      selected
                        ? "border-[#6A5CFF] bg-[#6A5CFF] text-white"
                        : "border-[#9BA3B3]/40 bg-transparent",
                    )}
                  >
                    {selected && <Check className="h-2.5 w-2.5" />}
                  </span>
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </form>

        {error && (
          <div className="mx-auto mt-5 flex max-w-2xl items-start gap-2.5 rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-4 py-3 text-left text-xs text-[#F43F5E]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Live 4-Step Pipeline Indicator */}
        <div className="mt-10">
          <PipelineProgressBar
            currentStatus={currentStatus}
            statusMessage={
              isScanning
                ? streamEvent?.message || "Initializing sandboxed scan worker..."
                : "Parse. Perceive. Understand."
            }
          />
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#9BA3B3]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#34D399]" />
            Deterministic 10-check engine
          </span>
          <span>robots.txt AI Bot Policies</span>
          <span>Raw HTTP vs. Hydrated DOM</span>
          <span>Auto-generated llms.txt &amp; Fix-Pack</span>
        </div>
      </div>
    </section>
  );
}
