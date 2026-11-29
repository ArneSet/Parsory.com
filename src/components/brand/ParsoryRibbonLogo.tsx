import { cn } from "@/lib/utils/cn";

export interface ParsoryRibbonLogoProps {
  size?: number;
  monochrome?: boolean;
  showWordmark?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

/**
 * Official Parsory sculptural folded Ribbon "P" mark and horizontal lockup
 * backed by the curated pure-vector SVG master assets in /brand/logos/.
 */
export function ParsoryRibbonLogo({
  size = 32,
  monochrome = false,
  showWordmark = false,
  className,
  wordmarkClassName,
}: ParsoryRibbonLogoProps) {
  if (showWordmark) {
    const lockupHeight = Math.max(24, Math.round(size * 1.06));
    const lockupWidth = Math.round((lockupHeight * 1476) / 402);

    return (
      <span className={cn("inline-flex items-center select-none", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={
            monochrome
              ? "/brand/logos/lockup-white.svg"
              : "/brand/logos/lockup-on-dark.svg"
          }
          alt="Parsory"
          width={lockupWidth}
          height={lockupHeight}
          className={cn("block h-auto shrink-0 object-contain", wordmarkClassName)}
          style={{ height: `${lockupHeight}px`, width: "auto" }}
        />
      </span>
    );
  }

  const symbolWidth = Math.round((size * 803) / 841);

  return (
    <span className={cn("inline-flex items-center select-none", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={
          monochrome
            ? "/brand/logos/ribbon-white.svg"
            : "/brand/logos/ribbon.svg"
        }
        alt="Parsory"
        width={symbolWidth}
        height={size}
        className="block shrink-0 object-contain"
        style={{ height: `${size}px`, width: "auto" }}
      />
    </span>
  );
}
