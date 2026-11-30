"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils/cn";

export interface TocItem {
  id: string;
  label: string;
  /** Mono label for endpoint entries (e.g. "POST /api/v1/scan"). */
  code?: boolean;
}

/**
 * "On this page" navigation. Desktop: a sticky hairline rail whose active
 * entry follows the section in the reading band. Mobile: a horizontally
 * scrolling row of 44px anchor chips.
 */
export function DocsToc({ items, variant }: { items: readonly TocItem[]; variant: "rail" | "chips" }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");

  useEffect(() => {
    if (variant !== "rail") return;
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((section): section is HTMLElement => section !== null);
    if (sections.length === 0) return;

    // A section is "current" while it crosses the band 25-40% down the viewport.
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        const topmost = visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (topmost) setActiveId(topmost.target.id);
      },
      { rootMargin: "-25% 0px -60% 0px" },
    );
    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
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
                  "inline-flex min-h-11 items-center whitespace-nowrap rounded-lg border border-white/[0.08] px-3 text-xs text-[#C9CEDB] outline-none transition-colors hover:border-white/[0.16] hover:text-[#F3F4F8] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80",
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
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7D8597]">On this page</p>
      <ul className="mt-3 border-l border-white/[0.07]">
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={active ? "location" : undefined}
                onClick={() => setActiveId(item.id)}
                className={cn(
                  "-ml-px flex min-h-8 items-center border-l py-1 pl-3.5 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80",
                  item.code ? "whitespace-nowrap font-mono text-[11px]" : "text-[13px]",
                  active
                    ? "border-[#F3F4F8] text-[#F3F4F8]"
                    : "border-transparent text-[#8A93A5] hover:border-white/[0.2] hover:text-[#D5DAE8]",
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
