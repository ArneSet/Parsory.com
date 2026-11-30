import { BrandIcon } from "@/components/brand/BrandIcon";
import { cn } from "@/lib/utils/cn";

/** Section heading shared by the pinned and the static story stage. */
export function StoryHeader({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-10 gap-y-3", className)}>
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#8A93A5]">
          <BrandIcon name="layers" className="h-3.5 w-3.5 text-[#A9A1FF]" />
          5-layer perception stack
        </p>
        <h2
          id="sensory-layers-heading"
          className={cn(
            "mt-2.5 font-display font-semibold leading-[1.1] tracking-[-0.035em] text-[#F3F4F8]",
            compact
              ? "text-[1.75rem] xl:text-[2rem] [@media(max-height:760px)]:text-[1.5rem]"
              : "text-[1.9rem] sm:text-[2.4rem]",
          )}
        >
          How Parsory decomposes any webpage
        </h2>
      </div>
      <p
        className={cn(
          "max-w-sm text-[14px] leading-relaxed text-[#9BA3B3]",
          compact && "[@media(max-height:760px)]:hidden",
        )}
      >
        Five measurable layers, from the raw HTTP response to the files an agent can act on.
      </p>
    </div>
  );
}
