"use client";

import { SegmentedSlider, type SegmentedOption } from "@/components/ui/SegmentedSlider";
import { FILTER_MODES, type FilterMode } from "@/types/scan";

const FOCUS_OPTIONS: ReadonlyArray<SegmentedOption<FilterMode>> = FILTER_MODES.map((mode) => ({
  value: mode.id,
  label: mode.shortLabel,
}));

interface ScanFocusSliderProps {
  value: FilterMode;
  onChange: (mode: FilterMode) => void;
  disabled?: boolean;
  /** Id of a visible label; falls back to an "Scan focus" accessible name. */
  ariaLabelledBy?: string;
  size?: "md" | "sm";
  className?: string;
}

/**
 * The scan-focus lens (Full Analysis / DOM & Structure / Content Signals /
 * Agent View) as a spring-driven sliding control (layoutId
 * "parsoryScanFocusSlider"). Shared by the hero and the report lens bar.
 */
export function ScanFocusSlider({
  value,
  onChange,
  disabled,
  ariaLabelledBy,
  size = "md",
  className,
}: ScanFocusSliderProps) {
  return (
    <SegmentedSlider
      options={FOCUS_OPTIONS}
      value={value}
      onChange={onChange}
      disabled={disabled}
      ariaLabel={ariaLabelledBy ? undefined : "Scan focus"}
      ariaLabelledBy={ariaLabelledBy}
      layout="grid"
      size={size}
      layoutId="parsoryScanFocusSlider"
      className={className}
    />
  );
}
