"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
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

/** Keys that scroll the page. Tab, Enter and shortcuts never release a click lock. */
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

function currentHashId(): string {
  const raw = window.location.hash.slice(1);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * "POST /api/v1/scan" → a quieter method and the path. `aligned` gives the
 * method a fixed-width column so every path in the rail starts on the same x.
 */
function TocLabel({ item, aligned = false }: { item: TocItem; aligned?: boolean }) {
  const match = item.code ? /^(GET|POST|PUT|PATCH|DELETE)\s+(.+)$/.exec(item.label) : null;
  if (!match) return <>{item.label}</>;
  return (
    <>
      <span className={cn("shrink-0 opacity-55", aligned && "w-[5ch]")}>{match[1]}</span>{" "}
      <span className="min-w-0 truncate">{match[2]}</span>
    </>
  );
}

/**
 * "On this page" navigation. Desktop: a sticky hairline rail with exactly one
 * marked entry, derived from section geometry on scroll. Any same-page link to
 * a listed section (the rail, the quick-jump strip, inline links) marks its
 * target and keeps it marked through the jump: the fragment navigation's own
 * `popstate` / `hashchange` keep the lock, so short sections at the end of the
 * page never hand the marker to a neighbour. Only reader input (wheel, touch,
 * scroll keys, pointer) or a back/forward step to another entry hands it back
 * to geometry. Hover only brightens the text, so it never reads as a second
 * marker. Mobile: a horizontally scrolling row of 44px anchor chips.
 */
export function DocsToc({ items, variant }: { items: readonly TocItem[]; variant: "rail" | "chips" }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");
  /** Id of the section a click jumped to; null while geometry decides. */
  const lockedRef = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (variant !== "rail") return;
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((section): section is HTMLElement => section !== null);
    if (sections.length === 0) return;
    const known = new Set(sections.map((section) => section.id));

    const lockTo = (id: string) => {
      lockedRef.current = id;
      setActiveId(id);
    };
    const release = () => {
      lockedRef.current = null;
    };

    const isAtBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    /**
     * True when a section sits exactly where an anchor jump leaves it (scroll padding + its
     * scroll margin), or as far as the page could take it (bottom reached, section on screen).
     */
    const isAtAnchorLanding = (section: HTMLElement) => {
      const rect = section.getBoundingClientRect();
      const landing =
        (Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) +
        (Number.parseFloat(getComputedStyle(section).scrollMarginTop) || 0);
      if (Math.abs(rect.top - landing) <= 4) return true;
      return isAtBottom() && rect.top < window.innerHeight && rect.bottom > 0;
    };

    let frame = 0;
    // A deep link (/api-docs#badges) or a back/forward step marks the URL's section when the
    // browser left it at its anchor landing; a restored mid-section position falls to geometry.
    let hashSyncPending = true;
    const update = () => {
      frame = 0;
      if (hashSyncPending) {
        hashSyncPending = false;
        const id = currentHashId();
        const target = known.has(id) ? document.getElementById(id) : null;
        if (target && isAtAnchorLanding(target)) {
          lockTo(id);
          return;
        }
      }
      if (lockedRef.current) return;
      const readingLine = Math.max(window.innerHeight * READING_LINE_RATIO, MIN_READING_LINE_PX);
      const atBottom = isAtBottom();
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

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      if (!anchor) return;
      let id = anchor.hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        /* keep the raw fragment */
      }
      if (known.has(id)) lockTo(id);
    };
    // Chromium fires popstate and then hashchange for the click's own fragment jump:
    // those keep the lock. A back/forward step to another entry re-syncs to the restored scroll.
    const onHistory = () => {
      if (lockedRef.current !== null && currentHashId() === lockedRef.current) return;
      release();
      hashSyncPending = true;
      schedule();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key)) release();
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // Releasing never moves the marker by itself; the reader's next scroll frame does.
    window.addEventListener("wheel", release, { passive: true });
    window.addEventListener("touchstart", release, { passive: true });
    window.addEventListener("pointerdown", release, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("click", onClick);
    window.addEventListener("popstate", onHistory);
    window.addEventListener("hashchange", onHistory);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("wheel", release);
      window.removeEventListener("touchstart", release);
      window.removeEventListener("pointerdown", release);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("click", onClick);
      window.removeEventListener("popstate", onHistory);
      window.removeEventListener("hashchange", onHistory);
    };
  }, [items, variant]);

  // One luminous marker glides along the rail track (transform + height written to the DOM).
  useLayoutEffect(() => {
    if (variant !== "rail") return;
    const list = listRef.current;
    const indicator = indicatorRef.current;
    if (!list || !indicator) return;
    const place = () => {
      const link = list.querySelector<HTMLAnchorElement>(`a[data-toc-id="${CSS.escape(activeId)}"]`);
      if (!link) return;
      indicator.style.height = `${link.offsetHeight}px`;
      indicator.style.transform = `translate3d(0, ${link.offsetTop}px, 0)`;
    };
    place();
    // First placement snaps; later moves glide (never under reduced motion).
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = reduced ? 0 : requestAnimationFrame(() => indicator.setAttribute("data-ready", ""));
    const observer = new ResizeObserver(place);
    observer.observe(list);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [activeId, variant]);

  if (variant === "chips") {
    return (
      <nav aria-label="On this page" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ul className="flex w-max gap-1.5">
          {items.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.08] bg-white/[0.015] px-3 text-xs text-[#C9CEDB] outline-none transition-colors hover:border-white/[0.16] hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80",
                  item.code && "font-mono text-[11px]",
                )}
              >
                <TocLabel item={item} />
              </a>
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  return (
    <nav aria-label="On this page">
      <p className="text-[12.5px] font-medium text-[#8A93A5]">On this page</p>
      <div ref={listRef} className="relative mt-3.5">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-px bg-white/[0.08]" />
        {/* Pre-hydration it already sits on the first entry (min-h-8), matching the initial state. */}
        <span
          ref={indicatorRef}
          aria-hidden="true"
          className="absolute left-0 top-0 h-8 w-[2px] rounded-full bg-[#F5F6FA] shadow-[0_0_10px_rgba(190,183,255,0.45)] data-[ready]:transition-[transform,height] data-[ready]:duration-200 data-[ready]:ease-out"
        />
        <ul>
          {items.map((item, index) => {
            const active = item.id === activeId;
            const previous = items[index - 1];
            // Breathing room wherever the rail switches between guides and mono endpoints.
            const groupStart = previous !== undefined && Boolean(previous.code) !== Boolean(item.code);
            return (
              <li key={item.id} className={cn(groupStart && "mt-2.5")}>
                <a
                  href={`#${item.id}`}
                  data-toc-id={item.id}
                  aria-current={active ? "location" : undefined}
                  className={cn(
                    "flex min-h-8 items-center py-1 pl-4 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80",
                    item.code ? "whitespace-nowrap font-mono text-[11px]" : "text-[13px]",
                    active ? "text-[#F5F6FA]" : "text-[#8A93A5] hover:text-[#D5DAE8]",
                  )}
                >
                  <TocLabel item={item} aligned />
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
