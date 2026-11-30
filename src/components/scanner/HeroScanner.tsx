"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle } from "lucide-react";
import { HERO_SCAN_INPUT_ID } from "@/components/scanner/hero-scan-target";
import { ScanFocusSlider } from "@/components/scanner/ScanFocusSlider";
import { ScanLiveStatus } from "@/components/scanner/ScanLiveStatus";
import { ScanUrlForm } from "@/components/scanner/ScanUrlForm";
import { useScanLauncher } from "@/hooks/useScanLauncher";
import { cn } from "@/lib/utils/cn";

// WebGL backdrop is client-only and progressively enhances the CSS optical plane.
const HeroAmbientCanvas = dynamic(
  () => import("@/components/three/HeroAmbientCanvas").then((mod) => mod.HeroAmbientCanvas),
  { ssr: false },
);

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

const FOCUS_LABEL_ID = "hero-scan-focus-label";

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
  const consoleRef = useRef<HTMLDivElement>(null);
  const [ambientReady, setAmbientReady] = useState(false);

  const handleDemoScan = (domain: string) => {
    const target = `https://${domain}`;
    setUrl(target);
    void launchScan({ url: target });
  };

  // The status strip takes the demo row's slot while a scan is in flight
  // (and while the completed scan redirects to its report).
  const showStatus = isScanning || currentStatus === "completed";

  return (
    <section
      data-phase2-slot="hero-command-scanner"
      aria-labelledby="hero-heading"
      className="relative isolate flex min-h-[calc(100svh-var(--nav-height))] flex-col justify-center overflow-hidden"
    >
      {/* Optical plane backdrop: static CSS horizon, upgraded to WebGL on capable desktops */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div
          className={cn(
            "parsory-optical-plane transition-opacity duration-700",
            ambientReady && "opacity-0",
          )}
        />
        <HeroAmbientCanvas
          isScanning={isScanning}
          anchorRef={consoleRef}
          onReady={() => setAmbientReady(true)}
          className="[mask-image:linear-gradient(to_bottom,#000_0%,#000_78%,transparent_100%)]"
        />
      </div>

      <div className="mx-auto w-full max-w-4xl px-4 pb-14 pt-12 text-center sm:px-6 sm:pb-16 sm:pt-14">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#8A93A5]">
          The sensory layer for the agentic web
        </p>

        <h1
          id="hero-heading"
          className="mt-5 font-display text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.045em] text-[#F3F4F8] sm:text-6xl lg:text-[4.25rem]"
        >
          <span className="block">Machine perception,</span>
          <span className="block text-[#9BA3B3]">made visible.</span>
        </h1>

        <p className="mx-auto mt-5 max-w-[45rem] text-balance text-[15px] leading-relaxed text-[#9BA3B3] sm:text-[17px]">
          Audit what AI crawlers and answer engines actually extract from any URL &mdash; raw HTML vs.
          hydrated Chromium DOM, crawler rules, JSON-LD, and{" "}
          <span className="whitespace-nowrap">ready-to-ship fixes.</span>
        </p>

        <div ref={consoleRef} className="mx-auto mt-9 max-w-[42rem]">
          <ScanUrlForm
            inputId={HERO_SCAN_INPUT_ID}
            url={url}
            onUrlChange={setUrl}
            onSubmit={() => void launchScan()}
            isScanning={isScanning}
            footer={
              <div className="mt-1.5 flex flex-col gap-2 border-t border-white/[0.06] px-1 pb-0.5 pt-2 sm:flex-row sm:items-center sm:justify-between sm:pl-2.5">
                <span
                  id={FOCUS_LABEL_ID}
                  className="text-left font-mono text-[11px] text-[#7D8597]"
                >
                  Scan focus
                </span>
                <ScanFocusSlider
                  value={filterMode}
                  onChange={setFilterMode}
                  disabled={isScanning}
                  ariaLabelledBy={FOCUS_LABEL_ID}
                />
              </div>
            }
          />
        </div>

        <div className="mx-auto mt-4 flex min-h-11 max-w-[42rem] items-center justify-center">
          {showStatus ? (
            <ScanLiveStatus
              status={currentStatus ?? "queued"}
              message={streamEvent?.message}
              progress={streamEvent?.progress}
              className="w-full"
            />
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="mr-1 font-mono text-[11px] text-[#7D8597]">Try</span>
              {DEMO_TARGETS.map((domain) => (
                <button
                  key={domain}
                  type="button"
                  onClick={() => handleDemoScan(domain)}
                  aria-label={`Scan ${domain} now`}
                  className="inline-flex min-h-11 items-center rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 font-mono text-[12px] text-[#C9CEDB] outline-none transition-colors duration-150 hover:border-white/[0.16] hover:bg-white/[0.05] hover:text-[#F3F4F8] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-9"
                >
                  {domain}
                </button>
              ))}
            </div>
          )}
        </div>

        {error && !isScanning && (
          <div
            role="alert"
            className="mx-auto mt-3 flex max-w-[42rem] items-start gap-2.5 rounded-xl border border-[#F43F5E]/30 bg-[#F43F5E]/[0.06] px-4 py-3 text-left text-[13px] text-[#FB7185]"
          >
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mx-auto mt-10 max-w-3xl">
          <p className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 font-mono text-[11px] text-[#7D8597]">
            <span className="uppercase tracking-[0.14em]">Audited for</span>
            {CRAWLER_SIGNALS.map((signal) => (
              <span key={signal} className="whitespace-nowrap text-[#C9CEDB]">
                {signal}
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
