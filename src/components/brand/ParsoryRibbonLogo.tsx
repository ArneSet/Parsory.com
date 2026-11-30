import { cn } from "@/lib/utils/cn";

export interface ParsoryRibbonLogoProps {
  size?: number;
  monochrome?: boolean;
  showWordmark?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

/**
 * Official Parsory sculptural folded Ribbon "P" mark and horizontal lockup.
 * Composes the standalone pure-vector ribbon + wordmark SVGs so the optical gap
 * scales cleanly (~0.34x symbol height) without cramped kerning at navbar sizes.
 */
export function ParsoryRibbonLogo({
  size = 32,
  monochrome = false,
  showWordmark = false,
  className,
  wordmarkClassName,
}: ParsoryRibbonLogoProps) {
  const symbolHeight = size;
  const symbolWidth = Math.round((symbolHeight * 803) / 841);

  if (showWordmark) {
    const wordmarkHeight = Math.round(symbolHeight * 0.58);
    const wordmarkWidth = Math.round((wordmarkHeight * 1190) / 289);
    const opticalGap = Math.max(8, Math.round(symbolHeight * 0.34));

    return (
      <span
        className={cn("inline-flex items-center select-none", className)}
        style={{ gap: `${opticalGap}px` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={
            monochrome
              ? "/brand/logos/ribbon-white.svg"
              : "/brand/logos/ribbon.svg"
          }
          alt=""
          aria-hidden="true"
          width={symbolWidth}
          height={symbolHeight}
          className="block shrink-0 object-contain"
          style={{ height: `${symbolHeight}px`, width: "auto" }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/logos/wordmark-on-dark.svg"
          alt="Parsory"
          width={wordmarkWidth}
          height={wordmarkHeight}
          className={cn(
            "block shrink-0 object-contain",
            wordmarkClassName,
          )}
          style={{
            height: `${wordmarkHeight}px`,
            width: "auto",
            transform: `translateY(${Math.round(symbolHeight * -0.02)}px)`,
          }}
        />
      </span>
    );
  }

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
        height={symbolHeight}
        className="block shrink-0 object-contain"
        style={{ height: `${symbolHeight}px`, width: "auto" }}
      />
    </span>
  );
}
