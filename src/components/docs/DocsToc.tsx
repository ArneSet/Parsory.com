"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";

export interface TocItem {
  id: string;
  label: string;
  /** Mono label for endpoint entries (e.g. "POST /api/v1/scan"). */
  code?: boolean;
}

/** A section becomes current once its top crosses 30% of the viewport... */
const READING_LINE_RATIO = 0.3;
/** ...but never above the spot where an anchor jump lands it (nav + scroll margin). */
const MIN_READING_LINE_PX = 168;

/**
 * The single section being read: the last one (in document order) whose top
 * has crossed the reading line, or the last section once the page cannot
 * scroll any further. Always exactly one id for a non-empty list.
 */
export function pickActiveSection(
  sections: ReadonlyArray<{ id: string; top: number }>,
  readingLine: number,
  atBottom: boolean,
): string | null {
  const first = sections[0];
  if (!first) return null;
  if (atBottom) return sections[sections.length - 1]?.id ?? first.id;
  let active = first.id;
  for (const section of sections) {
    if (section.top > readingLine) break;
    active = section.id;
  }
  return active;
}

/**
 * "On this page" navigation. Desktop: a sticky hairline rail with exactly one
 * marked entry, derived from section geometry on scroll. A clicked entry stays
 * marked until the reader scrolls on their own, so short sections at the end
 * of the page never hand the marker to a neighbour. Hover only brightens the
 * text, so it never reads as a second marker. Mobile: a horizontally
 * scrolling row of 44px anchor chips.
 */
export function DocsToc({ items, variant }: { items: readonly TocItem[]; variant: "rail" | "chips" }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");
  const lockedRef = useRef(false);

  useEffect(() => {
    if (variant !== "rail") return;
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((section): section is HTMLElement => section !== null);
    if (sections.length === 0) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      if (lockedRef.current) return;
      const readingLine = Math.max(window.innerHeight * READING_LINE_RATIO, MIN_READING_LINE_PX);
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const next = pickActiveSection(
        sections.map((section) => ({ id: section.id, top: section.getBoundingClientRect().top })),
        readingLine,
        atBottom,
      );
      if (next) setActiveId(next);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // Only reader-driven input releases a click lock; the anchor jump itself does not.
    const release = () => {
      lockedRef.current = false;
    };
    const onHistory = () => {
      release();
      schedule();
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("wheel", release, { passive: true });
    window.addEventListener("touchstart", release, { passive: true });
    window.addEventListener("keydown", release);
    window.addEventListener("popstate", onHistory);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("wheel", release);
      window.removeEventListener("touchstart", release);
      window.removeEventListener("keydown", release);
      window.removeEventListener("popstate", onHistory);
    };
  }, [items, variant]);

  if (variant === "chips") {
    return (
      <nav aria-label="On this page" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ul className="flex w-max gap-1.5">
          {items.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                className={cn(
                  "inline-flex min-h-11 items-center whitespace-nowrap rounded-lg border border-white/[0.08] px-3 text-xs text-[#C9CEDB] outline-none transition-colors hover:border-white/[0.16] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80",
                  item.code && "font-mono text-[11px]",
                )}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  return (
    <nav aria-label="On this page">
      <p className="text-[13px] font-medium text-[#8A93A5]">On this page</p>
      <ul className="mt-3 border-l border-white/[0.07]">
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={active ? "location" : undefined}
                onClick={() => {
                  lockedRef.current = true;
                  setActiveId(item.id);
                }}
                className={cn(
                  "-ml-px flex min-h-8 items-center border-l py-1 pl-3.5 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80",
                  item.code ? "whitespace-nowrap font-mono text-[11px]" : "text-[13px]",
                  active ? "border-[#F5F6FA] text-[#F5F6FA]" : "border-transparent text-[#8A93A5] hover:text-[#D5DAE8]",
                )}
              >
                {item.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
