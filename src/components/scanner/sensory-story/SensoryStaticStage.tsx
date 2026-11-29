"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { ArrowUp } from "lucide-react";
import { nextTabIndex } from "@/components/a11y/roving-tabs";
import { ScanFocusButton } from "@/components/scanner/ScanFocusButton";
import { cn } from "@/lib/utils/cn";
import { STORY_LAYER_COUNT } from "./choreography";
import { LayerNarrative } from "./LayerNarrative";
import { accentInk, SENSORY_STORY_LAYERS } from "./layers";

/**
 * Where each layer lives on /brand/art/scanner-hero.svg (percent of the
 * 680x312 artboard): the website card, the node graph, then the three glass
 * planes the ember beam converges through.
 */
const ART_LENSES = [
  { left: 3, top: 8, width: 31, height: 81 },
  { left: 34.5, top: 25, width: 17, height: 38 },
  { left: 38, top: 4, width: 22, height: 87 },
  { left: 53.5, top: 9, width: 21.5, height: 79 },
  { left: 67, top: 16, width: 30, height: 68 },
] as const;

/**
 * Mobile / reduced-motion / no-WebGL story: the official vector art with a
 * focus lens, selectable layer pills and the same telemetry proof cards.
 * No pinning, no scroll hijacking.
 */
export function SensoryStaticStage() {
  const baseId = useId();
  const [activeIndex, setActiveIndex] = useState(0);
  const layer = SENSORY_STORY_LAYERS[activeIndex] ?? SENSORY_STORY_LAYERS[0];
  const lens = ART_LENSES[activeIndex] ?? ART_LENSES[0];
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
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-10 sm:px-6 md:pb-28">
      <div className="grid gap-8 md:grid-cols-12 md:items-center lg:gap-12">
        <figure className="parsory-glass-strong parsory-specular relative rounded-3xl md:col-span-7">
          {/* Decorative layers clip here, not on the figure, so the specular rim survives. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
            {SENSORY_STORY_LAYERS.map((item, index) => (
              <div
                key={item.id}
                className={cn(
                  "absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none",
                  index === activeIndex ? "opacity-100" : "opacity-0",
                )}
                style={{
                  background: `radial-gradient(70% 80% at ${ART_LENSES[index]?.left ?? 50}% 55%, ${item.accent}33, transparent 72%)`,
                }}
              />
            ))}
            <div className="parsory-mesh-grid absolute inset-0 opacity-50" />
            <div className="parsory-css-sweep absolute inset-y-0 left-0 w-16 bg-[linear-gradient(90deg,transparent,rgba(106,92,255,0.16),rgba(255,138,61,0.22),transparent)] blur-md" />
          </div>

          <div className="relative px-3 pb-9 pt-6 sm:px-6 sm:pb-12 sm:pt-10">
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/art/scanner-hero.svg"
                alt="A website card decomposed into translucent glass perception layers, pierced by an amber focal beam"
                width={680}
                height={312}
                className="relative block h-auto w-full"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute rounded-xl border-2 transition-[left,top,width,height,border-color,box-shadow] duration-500 ease-out motion-reduce:transition-none"
                style={{
                  left: `${lens.left}%`,
                  top: `${lens.top}%`,
                  width: `${lens.width}%`,
                  height: `${lens.height}%`,
                  borderColor: layer.accent,
                  boxShadow: `0 0 24px -4px ${layer.accent}, inset 0 0 18px -6px ${layer.accent}`,
                }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute whitespace-nowrap rounded-md border bg-[#0B0B12]/85 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] transition-[left,top] duration-500 ease-out motion-reduce:transition-none"
                style={{
                  // Clamp so right-hand lenses never push the chip past the figure edge.
                  left: `min(${lens.left}%, calc(100% - 8rem))`,
                  top: `calc(${lens.top + lens.height}% + 0.4rem)`,
                  color: accentInk(layer.accent),
                  borderColor: `${layer.accent}66`,
                }}
              >
                {layer.index} &middot; {layer.name}
              </span>
            </div>
          </div>

          <figcaption className="relative flex items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9BA3B3]/80">
            <span>Perception stack</span>
            <span className="parsory-tabular">
              {layer.index} / 05
            </span>
          </figcaption>
        </figure>

        <div className="md:col-span-5">
          <div
            role="tablist"
            aria-label="Perception layers"
            onKeyDown={onTabKeyDown}
            className="flex flex-wrap gap-2"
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
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium outline-none transition-[border-color,background-color,color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-[#A855F7]/70",
                    selected
                      ? "text-white"
                      : "border-white/[0.08] bg-white/[0.025] text-[#9BA3B3] hover:border-white/20 hover:text-[#E6E9F5]",
                  )}
                  style={
                    selected
                      ? {
                          borderColor: `${item.accent}99`,
                          backgroundColor: `${item.accent}24`,
                          boxShadow: `0 0 18px -6px ${item.accent}`,
                        }
                      : undefined
                  }
                >
                  <span
                    className="parsory-tabular font-mono text-[10px]"
                    style={{ color: selected ? accentInk(item.accent) : undefined }}
                  >
                    {item.index}
                  </span>
                  {item.name}
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id={panelId}
            aria-labelledby={tabId(activeIndex)}
            className="mt-7"
          >
            <div key={layer.id} className="parsory-rise-in">
              <LayerNarrative layer={layer} />
            </div>
          </div>

          <ScanFocusButton className="group mt-6 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-[#E6E9F5] outline-none transition-[border-color,background-color,box-shadow] duration-300 hover:border-[#A855F7]/50 hover:bg-[#A855F7]/10 focus-visible:ring-2 focus-visible:ring-[#A855F7]/70">
            Run this 5-layer scan on your site
            <ArrowUp aria-hidden="true" className="h-4 w-4 text-[#A855F7]" />
          </ScanFocusButton>
        </div>
      </div>
    </div>
  );
}
