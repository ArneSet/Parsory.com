import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/** Matte surface card with a 1px hairline rim; add padding at the call site. */
export const PANEL_CLASS = "parsory-surface relative isolate min-w-0 rounded-2xl";

/** Small mono eyebrow used above titles and inside telemetry blocks. */
export const EYEBROW_CLASS =
  "font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#9BA3B3]";

interface PanelHeaderProps {
  title: ReactNode;
  titleId?: string;
  icon?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  as?: "h2" | "h3";
  className?: string;
}

/** Panel title row: icon tile, title + description, actions that wrap on narrow screens. */
export function PanelHeader({
  title,
  titleId,
  icon,
  description,
  actions,
  as: Heading = "h2",
  className,
}: PanelHeaderProps) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-3", className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-[#0B0B12]"
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <Heading
            id={titleId}
            className="font-display text-[15px] font-semibold leading-tight tracking-[-0.01em] text-[#E6E9F5]"
          >
            {title}
          </Heading>
          {description && (
            <p className="mt-1 text-xs leading-relaxed text-[#9BA3B3]">{description}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
