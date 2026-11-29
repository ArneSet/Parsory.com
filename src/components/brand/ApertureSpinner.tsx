import { cn } from "@/lib/utils/cn";

export interface ApertureSpinnerProps {
  size?: number;
  spinning?: boolean;
  className?: string;
}

/**
 * 6-Segment Aperture Spinner with glowing Ember Amber core.
 * Phase 1 provides the clean SVG structure; Phase 2 can animate blade expansion.
 */
export function ApertureSpinner({
  size = 20,
  spinning = true,
  className,
}: ApertureSpinnerProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn(spinning && "animate-spin", className)}
      style={spinning ? { animationDuration: "2.4s" } : undefined}
    >
      <circle
        cx="16"
        cy="16"
        r="14"
        stroke="rgba(106,92,255,0.3)"
        strokeWidth="1.2"
      />
      <g stroke="#E6E9F5" strokeWidth="1.6" strokeLinecap="round">
        <path d="M16 4.5 L20.5 11.8" />
        <path d="M26 10.2 L19.6 14.2" />
        <path d="M26 21.8 L18.5 19.6" />
        <path d="M16 27.5 L11.5 20.2" />
        <path d="M6 21.8 L12.4 17.8" />
        <path d="M6 10.2 L13.5 12.4" />
      </g>
      <circle cx="16" cy="16" r="3.4" fill="#FF8A3D" />
    </svg>
  );
}
