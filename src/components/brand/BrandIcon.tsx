import type { CSSProperties } from "react";
import { cn } from "@/lib/utils/cn";

/** Parsory's bespoke line icon set, served from public/brand/ui/line/. */
export type BrandIconName =
  | "code"
  | "database"
  | "grid"
  | "layers"
  | "perception"
  | "signal"
  | "spark"
  | "structure";

interface BrandIconProps {
  name: BrandIconName;
  /** Size and color classes; the glyph paints in `currentColor`. */
  className?: string;
  /** Accessible name. Omit for decorative use (the default). */
  label?: string;
}

/**
 * Renders one of the brand line icons through a CSS mask, so the original
 * SVG asset stays the single source of truth while the stroke takes the
 * surrounding text color like any inline icon.
 */
export function BrandIcon({ name, className, label }: BrandIconProps) {
  const url = `url(/brand/ui/line/${name}.svg)`;
  const style: CSSProperties = {
    WebkitMaskImage: url,
    maskImage: url,
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    WebkitMaskPosition: "center",
    maskPosition: "center",
    WebkitMaskSize: "contain",
    maskSize: "contain",
  };

  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("inline-block h-4 w-4 shrink-0 bg-current", className)}
      style={style}
    />
  );
}
