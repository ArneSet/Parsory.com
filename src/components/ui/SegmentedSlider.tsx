"use client";

import { useId, type ReactNode } from "react";
import { LayoutGroup, motion, MotionConfig, type Transition } from "framer-motion";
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
  /** Shared-layout id of the gliding capsule (scoped per instance by LayoutGroup). */
  layoutId?: string;
  className?: string;
}

/** Hardware-grade glide: stiff, well damped, slightly light. */
export const SLIDER_SPRING: Transition = { type: "spring", stiffness: 420, damping: 32, mass: 0.8 };

/**
 * Sliding segmented control: one recessed track, one frosted capsule that
 * springs between options via a Framer Motion `layoutId`. Native radio inputs
 * carry the semantics (arrow keys, form reset, screen readers). The capsule is
 * server-rendered under the checked option, so the control never paints empty;
 * `MotionConfig reducedMotion="user"` turns the glide into a jump when the
 * user prefers reduced motion.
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
  layoutId = "parsorySegmentedSlider",
  className,
}: SegmentedSliderProps<T>) {
  const groupName = useId();

  return (
    <MotionConfig reducedMotion="user">
      {/* LayoutGroup ids keep two sliders on one page from trading capsules. */}
      <LayoutGroup id={groupName}>
        <div
          role="radiogroup"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-disabled={disabled || undefined}
          className={cn(
            "relative rounded-xl border border-white/[0.08] bg-white/[0.035] p-1",
            layout === "grid" ? "grid grid-cols-2 gap-1 sm:inline-flex sm:gap-0.5" : "inline-flex gap-0.5",
            className,
          )}
        >
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <label
                key={option.value}
                className={cn(
                  "relative flex select-none items-center justify-center whitespace-nowrap rounded-lg px-3 text-center font-medium outline-none transition-colors duration-200 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#6A5CFF]/80",
                  size === "md"
                    ? "min-h-11 text-[13px] sm:min-h-8"
                    : "min-h-11 text-[13px] sm:min-h-7 sm:px-2.5 sm:text-xs",
                  selected ? "text-[#F5F6FA]" : "text-[#8A93A5]",
                  disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                  !selected && !disabled && "hover:text-[#D5DAE8]",
                )}
              >
                {selected && (
                  <motion.span
                    layoutId={layoutId}
                    transition={SLIDER_SPRING}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg border border-white/[0.14] bg-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]"
                  />
                )}
                <input
                  type="radio"
                  name={groupName}
                  value={option.value}
                  checked={selected}
                  disabled={disabled}
                  onChange={() => onChange(option.value)}
                  className="sr-only"
                />
                <span className="relative">{option.label}</span>
              </label>
            );
          })}
        </div>
      </LayoutGroup>
    </MotionConfig>
  );
}
