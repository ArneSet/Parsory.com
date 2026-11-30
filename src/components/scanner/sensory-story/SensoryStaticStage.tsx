"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { ArrowUp } from "lucide-react";
import { nextTabIndex } from "@/components/a11y/roving-tabs";
import { ScanFocusButton } from "@/components/scanner/ScanFocusButton";
import { cn } from "@/lib/utils/cn";
import { STORY_LAYER_COUNT } from "./choreography";
import { IsometricStackArt } from "./IsometricStackArt";
import { accentInk, SENSORY_STORY_LAYERS } from "./layers";
import { StoryChapters } from "./StoryChapters";
import { StoryHeader } from "./StoryHeader";

/**
 * Mobile / reduced-motion / no-WebGL story: the projected vector stack with
 * a lifted focus plate, 44px layer tabs and the same chapters. No pinning,
 * no scroll hijacking.
 */
export function SensoryStaticStage() {
  const baseId = useId();
  const [activeIndex, setActiveIndex] = useState(0);
  const layer = SENSORY_STORY_LAYERS[activeIndex] ?? SENSORY_STORY_LAYERS[0];
  const tabId = (index: number) => `${baseId}-tab-${index}`;
  const panelId = `${baseId}-panel`;

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextTabIndex(event.key, activeIndex, STORY_LAYER_COUNT);
    if (next === null) return;
    event.preventDefault();
    setActiveIndex(next);
    document.getElementById(tabId(next))?.focus();
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-16 sm:px-6 md:pb-24 md:pt-20">
      <StoryHeader />

      <div className="mt-8 grid gap-8 md:grid-cols-12 md:items-center lg:gap-12">
        <figure className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101018] md:col-span-7">
          <div className="px-5 py-7 sm:px-10 sm:py-10">
            <IsometricStackArt
              activeIndex={activeIndex}
              gap={0.7}
              showIndices
              title="Five glass perception layers stacked above an ember baseplate"
              className="mx-auto h-auto w-full max-w-lg"
            />
          </div>
          <figcaption className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#7D8597]">
            <span>Perception architecture</span>
            <span className="parsory-tabular">
              <span style={{ color: accentInk(layer.accent) }}>{layer.index}</span> / 05
            </span>
          </figcaption>
        </figure>

        <div className="min-w-0 md:col-span-5">
          {/*
            Content-sized tabs share the spare width, so every layer name
            renders in full at 360px+; narrower screens scroll the strip
            instead of truncating "Understand".
          */}
          <div
            role="tablist"
            aria-label="Perception layers"
            onKeyDown={onTabKeyDown}
            className="flex gap-1 overflow-x-auto rounded-xl border border-white/[0.07] bg-[#09090F] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {SENSORY_STORY_LAYERS.map((item, index) => {
              const selected = index === activeIndex;
              return (
                <button
                  key={item.id}
                  id={tabId(index)}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={panelId}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveIndex(index)}
                  className={cn(
                    "relative flex min-h-11 flex-auto shrink-0 flex-col items-center justify-center rounded-lg border px-1.5 text-center outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80",
                    selected
                      ? "border-white/[0.14] bg-[#1C1D2B] text-[#F3F4F8]"
                      : "border-transparent text-[#8A93A5] hover:text-[#D5DAE8]",
                  )}
                >
                  {selected && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-[26%] -top-px h-[2px] rounded-full"
                      style={{ backgroundColor: item.accent }}
                    />
                  )}
                  <span className="parsory-tabular font-mono text-[10px] leading-none opacity-80">{item.index}</span>
                  <span className="mt-1 whitespace-nowrap text-[11px] font-medium leading-none">{item.name}</span>
                </button>
              );
            })}
          </div>

          <StoryChapters
            activeIndex={activeIndex}
            panelId={panelId}
            labelledBy={tabId(activeIndex)}
            className="mt-7"
          />

          <ScanFocusButton className="group mt-6 inline-flex min-h-11 items-center gap-1.5 rounded-md text-[13px] font-medium text-[#C9CEDB] outline-none transition-colors duration-150 hover:text-[#F3F4F8] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80">
            Run this scan on your site
            <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" />
          </ScanFocusButton>
        </div>
      </div>
    </div>
  );
}
