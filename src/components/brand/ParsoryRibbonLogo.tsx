import { useId } from "react";
import { cn } from "@/lib/utils/cn";

export interface ParsoryRibbonLogoProps {
  size?: number;
  monochrome?: boolean;
  showWordmark?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

/**
 * Freestanding sculptural folded Ribbon "P" mark (Indigo -> Aurora -> Ember).
 * Strictly NO brackets around the P, paired with clean geometric Sora wordmark.
 */
export function ParsoryRibbonLogo({
  size = 32,
  monochrome = false,
  showWordmark = false,
  className,
  wordmarkClassName,
}: ParsoryRibbonLogoProps) {
  const uid = useId().replace(/:/g, "");
  const mainGradId = `parsory-ribbon-main-${uid}`;
  const foldGradId = `parsory-ribbon-fold-${uid}`;
  const stemGradId = `parsory-ribbon-stem-${uid}`;

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {!monochrome && (
          <defs>
            <linearGradient
              id={mainGradId}
              x1="10"
              y1="54"
              x2="54"
              y2="10"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#6A5CFF" />
              <stop offset="52%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#FF8A3D" />
            </linearGradient>
            <linearGradient
              id={foldGradId}
              x1="24"
              y1="28"
              x2="54"
              y2="20"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#6A5CFF" />
              <stop offset="55%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#FF8A3D" />
            </linearGradient>
            <linearGradient
              id={stemGradId}
              x1="12"
              y1="56"
              x2="30"
              y2="24"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#6A5CFF" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
        )}

        {/* Lower folded stem sweep */}
        <path
          d="M11 56 C13.5 41 19 31.5 29.5 31.5 L39.5 31.5 C32.5 35.8 25.2 42.6 21.8 53.5 L11 56 Z"
          fill={monochrome ? "currentColor" : `url(#${stemGradId})`}
          opacity={monochrome ? 0.85 : 1}
        />

        {/* Upper sculptural ribbon arc */}
        <path
          d="M15.5 26.5 C17.8 14.5 25.4 8 37.8 8 C48.4 8 55 14 53.6 23.2 C52.2 32.1 45.2 37.2 34.4 37.2 L23.8 37.2 C25.6 31.4 29.2 28.2 35.6 28.2 C40.8 28.2 43.8 25.8 44.3 22.1 C44.8 18.4 41.8 16.4 36.2 16.4 C29.8 16.4 25.4 19.6 22.8 26.5 L15.5 26.5 Z"
          fill={monochrome ? "currentColor" : `url(#${mainGradId})`}
        />

        {/* Luminous bevel fold highlight */}
        {!monochrome && (
          <path
            d="M28.8 31.5 L38.6 31.5 C44.8 31.5 49.4 28.6 52.1 24.4 C48.2 26.8 43.1 27.9 35.8 27.9 L29.6 27.9 Z"
            fill={`url(#${foldGradId})`}
            opacity="0.72"
          />
        )}
      </svg>

      {showWordmark && (
        <span
          className={cn(
            "font-display text-lg font-semibold tracking-tight text-[var(--text-mist)]",
            wordmarkClassName,
          )}
        >
          Parsory
        </span>
      )}
    </span>
  );
}
