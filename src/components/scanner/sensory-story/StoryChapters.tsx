import { cn } from "@/lib/utils/cn";
import { LayerNarrative } from "./LayerNarrative";
import { SENSORY_STORY_LAYERS } from "./layers";

/**
 * All five chapters stacked in one grid cell: the cell is as tall as the
 * longest chapter, so switching chapters never moves the layout. Only the
 * active chapter is visible and reachable; it settles in with a 6px rise
 * (.parsory-chapter in globals.css).
 */
export function StoryChapters({
  activeIndex,
  compact = false,
  panelId,
  labelledBy,
  className,
}: {
  activeIndex: number;
  compact?: boolean;
  /** When the chapters act as a tabpanel (static stage). */
  panelId?: string;
  labelledBy?: string;
  className?: string;
}) {
  const active = SENSORY_STORY_LAYERS[activeIndex] ?? SENSORY_STORY_LAYERS[0];
  return (
    <div
      id={panelId}
      role={panelId ? "tabpanel" : undefined}
      aria-labelledby={labelledBy}
      className={cn("grid", className)}
    >
      <p className="sr-only" aria-live="polite">
        {`Layer ${active.index} of 05: ${active.name}`}
      </p>
      {SENSORY_STORY_LAYERS.map((layer, index) => {
        const isActive = index === activeIndex;
        return (
          <div
            key={layer.id}
            data-active={isActive}
            aria-hidden={!isActive}
            inert={!isActive}
            className="parsory-chapter min-w-0"
          >
            <LayerNarrative layer={layer} compact={compact} />
          </div>
        );
      })}
    </div>
  );
}
