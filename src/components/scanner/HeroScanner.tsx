"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle } from "lucide-react";
import { HERO_SCAN_INPUT_ID, HERO_SCAN_PREFILL_EVENT, focusHeroScanInput } from "@/components/scanner/hero-scan-target";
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

/** What the compiler measures and ships; `/llms.txt` is a path, so it alone renders in mono. */
const COMPILED_SIGNALS = [
  "Chromium vs. Raw HTTP",
  "Hosted MCP Surface",
  "RFC 8288 Link",
  "Content-Signal",
  "MCP Server Card",
  "/llms.txt",
  "Schema.org JSON-LD",
] as const;

const FOCUS_LABEL_ID = "hero-scan-focus-label";

export function HeroScanner({ initialUrl = "" }: { initialUrl?: string }) {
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
  } = useScanLauncher("full", initialUrl);
  // The optical plane's horizon sits on the signals line: a floor under the
  // content instead of a rule through the command row.
  const horizonRef = useRef<HTMLParagraphElement>(null);
  const [ambientReady, setAmbientReady] = useState(false);

  // A prefilled domain ("Prepare free scan" from Ask Parsory) lands the caret
  // in the field, ready to submit. The page only scrolls if the field is off screen.
  useEffect(() => {
    if (initialUrl) focusHeroScanInput();
  }, [initialUrl]);

  // Ask Parsory on the homepage hands over a domain in place (see prefillHeroScan).
  useEffect(() => {
    const onPrefill = (event: Event) => {
      const next = (event as CustomEvent<unknown>).detail;
      if (typeof next === "string" && !isScanning) setUrl(next);
    };
    window.addEventListener(HERO_SCAN_PREFILL_EVENT, onPrefill);
    return () => window.removeEventListener(HERO_SCAN_PREFILL_EVENT, onPrefill);
  }, [isScanning, setUrl]);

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
        <div className={cn("parsory-optical-plane transition-opacity duration-700", ambientReady && "opacity-0")} />
        <HeroAmbientCanvas
          isScanning={isScanning}
          anchorRef={horizonRef}
          onReady={() => setAmbientReady(true)}
          className="[mask-image:linear-gradient(to_bottom,#000_0%,#000_78%,transparent_100%)]"
        />
      </div>

      <div className="mx-auto w-full max-w-4xl px-4 pb-14 pt-14 text-center sm:px-6 sm:pb-16">
        {/* The trailing space keeps the DOM text "Machine perception, made visible." for crawlers and copy-paste. */}
        <h1
          id="hero-heading"
          className="font-display text-[2.75rem] font-semibold leading-[1.05] tracking-[-0.035em] text-[#F5F6FA] sm:text-6xl lg:text-[4.5rem]"
        >
          <span className="block">Machine perception,{" "}</span>
          <span className="block">made visible.</span>
        </h1>

        <p className="mx-auto mt-6 max-w-[40rem] text-pretty text-[16px] leading-relaxed text-[#9BA3B3] sm:text-[18px]">
          Compile any website into a live MCP server agents can call. Parsory diffs raw HTTP against hydrated
          Chromium, then hosts what agents need beside your untouched storefront.
        </p>

        <div className="mx-auto mt-10 max-w-[40rem]">
          <ScanUrlForm
            inputId={HERO_SCAN_INPUT_ID}
            url={url}
            onUrlChange={setUrl}
            onSubmit={() => void launchScan()}
            isScanning={isScanning}
            footer={
              <div className="mt-4 flex flex-col items-center gap-2.5 sm:flex-row sm:justify-center sm:gap-3.5">
                <span id={FOCUS_LABEL_ID} className="text-[13px] font-medium text-[#8A93A5]">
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

        <div className="mx-auto mt-4 flex min-h-11 max-w-[40rem] items-center justify-center">
          {showStatus ? (
            <ScanLiveStatus
              status={currentStatus ?? "queued"}
              message={streamEvent?.message}
              progress={streamEvent?.progress}
              className="w-full"
            />
          ) : (
            <p className="flex flex-wrap items-center justify-center text-[13px] text-[#7D8597]">
              <span className="mr-1.5">Try</span>
              {DEMO_TARGETS.map((domain, index) => (
                <Fragment key={domain}>
                  {index > 0 && (
                    <span aria-hidden="true" className="text-[#4F5566]">
                      ·
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDemoScan(domain)}
                    aria-label={`Scan ${domain} now`}
                    className="inline-flex min-h-11 items-center rounded-md px-1.5 font-mono text-[13px] text-[#C9CEDB] underline decoration-transparent underline-offset-4 outline-none transition-[color,text-decoration-color] duration-150 hover:text-[#F5F6FA] hover:decoration-white/40 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-9"
                  >
                    {domain}
                  </button>
                </Fragment>
              ))}
            </p>
          )}
        </div>

        {error && !isScanning && (
          <div
            role="alert"
            className="mx-auto mt-3 flex max-w-[40rem] items-start gap-2.5 rounded-xl border border-[#F43F5E]/30 bg-[#F43F5E]/[0.06] px-4 py-3 text-left text-[13px] text-[#FB7185]"
          >
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <p
          ref={horizonRef}
          className="mx-auto mt-12 flex max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[13px] text-[#7D8597]"
        >
          <span>Measures &amp; compiles</span>
          {COMPILED_SIGNALS.map((signal) => (
            <span key={signal} className={cn("whitespace-nowrap text-[#C9CEDB]", signal.startsWith("/") && "font-mono text-[12px]")}>
              {signal}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
