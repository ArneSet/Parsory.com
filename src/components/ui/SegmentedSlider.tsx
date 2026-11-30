"use client";

import { useCallback, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
}

interface SegmentedSliderProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Accessible group name; or point at a visible label with `ariaLabelledBy`. */
  ariaLabel?: string;
  ariaLabelledBy?: string;
  /** "grid": 2x2 below `sm`, one row from `sm`. "row": always one row. */
  layout?: "grid" | "row";
  size?: "md" | "sm";
  className?: string;
}

/** Offsets of every option plus the track box — changes mean "re-layout, snap". */
function readLayoutSignature(track: HTMLElement, options: Array<HTMLElement | null>): string {
  let signature = `${track.clientWidth}x${track.clientHeight}`;
  for (const option of options) {
    if (option) {
      signature += `|${option.offsetLeft},${option.offsetTop},${option.offsetWidth},${option.offsetHeight}`;
    }
  }
  return signature;
}

/**
 * Precision-machined segmented control: a recessed track with a single
 * dark-chrome thumb that glides (translate3d + width) behind the checked
 * option. Native radio inputs carry the semantics, so arrow keys, form
 * reset and screen readers behave exactly like a radio group.
 *
 * The thumb is positioned by writing styles directly (no React state), so
 * selection changes cost one re-render of the labels and zero layout thrash.
 */
export function SegmentedSlider<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
  ariaLabel,
  ariaLabelledBy,
  layout = "grid",
  size = "md",
  className,
}: SegmentedSliderProps<T>) {
  const groupName = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const optionRefs = useRef<Array<HTMLLabelElement | null>>([]);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selectedIndexRef = useRef(selectedIndex);

  const placeThumb = useCallback(() => {
    const thumb = thumbRef.current;
    const option = optionRefs.current[selectedIndexRef.current];
    if (!thumb || !option) return;
    thumb.style.width = `${option.offsetWidth}px`;
    thumb.style.height = `${option.offsetHeight}px`;
    thumb.style.transform = `translate3d(${option.offsetLeft}px, ${option.offsetTop}px, 0)`;
  }, []);

  // Selection changes glide (transitions are live once the track is ready).
  useLayoutEffect(() => {
    selectedIndexRef.current = selectedIndex;
    placeThumb();
  }, [selectedIndex, placeThumb]);

  // First placement, then any re-layout (2x2 <-> row, webfont swap) snaps.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let signature = readLayoutSignature(track, optionRefs.current);
    track.setAttribute("data-segmented-ready", "");
    let frame = requestAnimationFrame(() => track.setAttribute("data-segmented-animate", ""));

    const observer = new ResizeObserver(() => {
      const next = readLayoutSignature(track, optionRefs.current);
      if (next === signature) return;
      signature = next;
      track.removeAttribute("data-segmented-animate");
      placeThumb();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => track.setAttribute("data-segmented-animate", ""));
    });
    observer.observe(track);
    for (const option of optionRefs.current) {
      if (option) observer.observe(option);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [placeThumb, options.length]);

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-disabled={disabled || undefined}
      data-segmented=""
      className={cn(
        "relative isolate rounded-xl border border-white/[0.07] bg-[#09090F] p-1",
        layout === "grid" ? "grid grid-cols-2 gap-1 sm:flex sm:gap-0.5" : "flex gap-0.5",
        className,
      )}
    >
      <span
        ref={thumbRef}
        aria-hidden="true"
        className="parsory-segmented-thumb -z-10 rounded-lg border border-white/[0.14] bg-[#1C1D2B] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_8px_rgba(0,0,0,0.45)]"
      >
        <span className="absolute inset-x-[24%] -top-px h-[2px] rounded-full bg-[linear-gradient(90deg,#6A5CFF,#F3F4F8)]" />
      </span>

      {options.map((option, index) => {
        const selected = index === selectedIndex;
        return (
          <label
            key={option.value}
            ref={(element) => {
              optionRefs.current[index] = element;
            }}
            data-checked={selected}
            className={cn(
              "relative flex select-none items-center justify-center whitespace-nowrap rounded-lg px-3 text-center font-medium outline-none transition-colors duration-200 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#6A5CFF]/80",
              size === "md"
                ? "min-h-11 text-[13px] sm:min-h-8 sm:text-xs"
                : "min-h-11 text-xs sm:min-h-7 sm:px-2.5 sm:text-[11px]",
              selected ? "text-[#F3F4F8]" : "text-[#8A93A5]",
              disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
              !selected && !disabled && "hover:text-[#D5DAE8]",
            )}
          >
            <input
              type="radio"
              name={groupName}
              value={option.value}
              checked={selected}
              disabled={disabled}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        );
      })}
    </div>
  );
}
