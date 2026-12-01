"use client";

import { useCallback, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { nextTabIndex } from "@/components/a11y/roving-tabs";
import { cn } from "@/lib/utils/cn";

export interface HairlineTab<T extends string> {
  id: T;
  label: ReactNode;
}

/** DOM ids shared by a tab and the single panel it controls. */
export function hairlineTabIds(idBase: string, id: string) {
  return { tab: `${idBase}-tab-${id}`, panel: `${idBase}-panel` };
}

interface HairlineTabsProps<T extends string> {
  tabs: ReadonlyArray<HairlineTab<T>>;
  value: T;
  onChange: (id: T) => void;
  /** Prefix for tab / panel ids (see `hairlineTabIds`). */
  idBase: string;
  ariaLabel: string;
  /** Draw the 1px baseline (off when the container already has a divider). */
  bordered?: boolean;
  className?: string;
}

/**
 * WAI-ARIA tabs on a 1px hairline with a single Mist indicator that glides
 * under the selected tab (translate3d + width, written directly to the DOM).
 * Arrow keys / Home / End move and activate; every tab is a 44px target on
 * touch widths and 36px from `sm`.
 */
export function HairlineTabs<T extends string>({
  tabs,
  value,
  onChange,
  idBase,
  ariaLabel,
  bordered = true,
  className,
}: HairlineTabsProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.id === value),
  );
  const selectedIndexRef = useRef(selectedIndex);

  const placeIndicator = useCallback(() => {
    const indicator = indicatorRef.current;
    const tab = tabRefs.current[selectedIndexRef.current];
    if (!indicator || !tab) return;
    indicator.style.width = `${tab.offsetWidth}px`;
    indicator.style.transform = `translate3d(${tab.offsetLeft}px, 0, 0)`;
  }, []);

  useLayoutEffect(() => {
    selectedIndexRef.current = selectedIndex;
    placeIndicator();
  }, [selectedIndex, placeIndicator]);

  // First placement snaps; later layout changes (webfonts, resize) snap too.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    list.setAttribute("data-tabs-ready", "");
    let frame = requestAnimationFrame(() => list.setAttribute("data-tabs-animate", ""));
    const observer = new ResizeObserver(() => {
      list.removeAttribute("data-tabs-animate");
      placeIndicator();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => list.setAttribute("data-tabs-animate", ""));
    });
    observer.observe(list);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [placeIndicator, tabs.length]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextTabIndex(event.key, selectedIndex, tabs.length);
    const target = next === null ? undefined : tabs[next];
    if (!target) return;
    event.preventDefault();
    onChange(target.id);
    tabRefs.current[next ?? 0]?.focus();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      data-tabs=""
      className={cn("relative flex min-w-0 items-stretch gap-1", bordered && "border-b border-white/[0.07]", className)}
    >
      <span
        ref={indicatorRef}
        aria-hidden="true"
        className="parsory-tab-indicator absolute -bottom-px left-0 h-[2px] rounded-full bg-[#F5F6FA]"
      />
      {tabs.map((tab, index) => {
        const selected = index === selectedIndex;
        const ids = hairlineTabIds(idBase, tab.id);
        return (
          <button
            key={tab.id}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            id={ids.tab}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={selected ? ids.panel : undefined}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative -mb-px inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-t-md px-2.5 text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80 sm:min-h-9 sm:px-3 sm:text-xs",
              selected ? "text-[#F5F6FA]" : "text-[#8A93A5] hover:text-[#D5DAE8]",
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
