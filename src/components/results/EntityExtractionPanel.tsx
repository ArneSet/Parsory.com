import {
  Braces,
  Building2,
  CircleDashed,
  Lightbulb,
  Link2,
  Package,
  Sparkles,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { EntityItem, EntityType } from "@/types/scan";

const ENTITY_ICON: Record<EntityType, LucideIcon> = {
  Organization: Building2,
  Product: Package,
  Pricing: Tag,
  Schema: Braces,
  URL: Link2,
  Concept: Lightbulb,
};

/** Categorized entity chips: verified ones on a hairline indigo rim, unverified ones dashed. */
export function EntityExtractionPanel({ entities, className }: { entities: EntityItem[] | null; className?: string }) {
  const items = entities ?? [];
  const verified = items.filter((entity) => entity.verified).length;

  return (
    <section aria-labelledby="entities-title" className={cn(PANEL_CLASS, "flex flex-col p-5", className)}>
      <PanelHeader
        titleId="entities-title"
        as="h3"
        icon={<Sparkles className="h-4 w-4 text-[#9BA3B3]" />}
        title="Entity extraction"
        description={
          items.length > 0 ? `${items.length} entities · ${verified} verified` : "What agents can identify on this page"
        }
      />

      {items.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-white/[0.1] px-3 py-4 text-center text-xs leading-relaxed text-[#9BA3B3]">
          No entities could be extracted. Add Schema.org JSON-LD for your organization and products.
        </p>
      ) : (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {items.map((entity, index) => {
            const Icon = ENTITY_ICON[entity.type] ?? CircleDashed;
            return (
              <li
                key={`${entity.type}-${index}`}
                title={entity.value ? `${entity.label} — ${entity.value}` : entity.label}
                className={cn(
                  "inline-flex min-w-0 max-w-full items-center gap-2 rounded-lg border py-1.5 pl-2 pr-2.5",
                  entity.verified ? "border-[#6A5CFF]/35 bg-[#6A5CFF]/[0.07]" : "border-dashed border-white/[0.14]",
                )}
              >
                <Icon aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0", entity.verified ? "text-[#A9A1FF]" : "text-[#7D8597]")} />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7D8597]">
                    {entity.type}
                    {!entity.verified && <span className="normal-case tracking-normal"> · unverified</span>}
                  </span>
                  <span className={cn("truncate text-xs font-medium", entity.verified ? "text-[#E6E9F5]" : "text-[#C9CEDB]")}>
                    {entity.label}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
