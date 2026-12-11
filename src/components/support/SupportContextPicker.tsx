"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import { clampScore, getScoreTier } from "@/components/score/score-tier";
import { INPUT_FIELD } from "@/components/ui/buttons";
import {
  describeSupportScanStatus,
  type SupportScanOption,
} from "@/lib/support/ticket-scans";
import { cn } from "@/lib/utils/cn";

/** INPUT_FIELD at 16px below `sm`, so iOS Safari never zooms the page when a field takes focus. */
const FIELD = INPUT_FIELD.replace(" text-sm ", " text-[16px] sm:text-sm ");

export interface PickerOption {
  value: string;
  /** Plain-text name for screen readers and type-ahead. */
  label: string;
  /** Row inside the open list. */
  content: ReactNode;
  /** Compact rendering inside the closed trigger; falls back to `content`. */
  trigger?: ReactNode;
}

interface SupportContextPickerProps {
  id: string;
  labelId: string;
  options: readonly PickerOption[];
  value: string;
  onChange: (value: string) => void;
}

/**
 * Single-select listbox in the support form's field language: focus stays on the
 * trigger, arrows move a highlighted row (`aria-activedescendant`), Enter/Space
 * picks it, Escape and outside clicks close without changing anything.
 */
export function SupportContextPicker({
  id,
  labelId,
  options,
  value,
  onChange,
}: SupportContextPickerProps) {
  const listId = `${id}-listbox`;
  const optionIdBase = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selected = options[selectedIndex];
  const optionId = (index: number) => `${optionIdBase}-option-${index}`;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        rootRef.current &&
        event.target instanceof Node &&
        !rootRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  // Keep the highlighted row visible while arrowing through a long list.
  useEffect(() => {
    if (!open) return;
    const row = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${activeIndex}"]`,
    );
    row?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  const openAt = (index: number) => {
    setActiveIndex(index);
    setOpen(true);
  };

  const commit = (index: number) => {
    const option = options[index];
    if (option) onChange(option.value);
    setOpen(false);
  };

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!open) openAt(selectedIndex);
        else setActiveIndex((i) => Math.min(last, i + 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        if (!open) openAt(selectedIndex);
        else setActiveIndex((i) => Math.max(0, i - 1));
        break;
      case "Home":
        if (open) {
          event.preventDefault();
          setActiveIndex(0);
        }
        break;
      case "End":
        if (open) {
          event.preventDefault();
          setActiveIndex(last);
        }
        break;
      case "Enter":
      case " ":
        if (open) {
          event.preventDefault();
          commit(activeIndex);
        }
        break;
      case "Escape":
        if (open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
        }
        break;
      case "Tab":
        setOpen(false);
        break;
      default:
        // Type-ahead: jump to the next row whose label starts with the typed key.
        if (event.key.length === 1 && /\S/.test(event.key)) {
          const key = event.key.toLowerCase();
          const start = open ? activeIndex : selectedIndex;
          for (let step = 1; step <= options.length; step++) {
            const index = (start + step) % options.length;
            if (options[index]?.label.toLowerCase().startsWith(key)) {
              if (!open) openAt(index);
              else setActiveIndex(index);
              break;
            }
          }
        }
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        id={id}
        type="button"
        role="combobox"
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? optionId(activeIndex) : undefined}
        onClick={() => (open ? setOpen(false) : openAt(selectedIndex))}
        onKeyDown={onTriggerKeyDown}
        className={cn(
          FIELD,
          "flex h-11 cursor-pointer items-center justify-between gap-2 px-3.5 text-left",
          open && "border-[#6A5CFF]/70 shadow-[0_0_0_3px_rgba(106,92,255,0.16)]",
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {selected?.trigger ?? selected?.content}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "h-4 w-4 shrink-0 text-[#7D8597] transition-transform duration-150 motion-reduce:transition-none",
            open && "rotate-180 text-[#C4BDFF]",
          )}
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          data-lenis-prevent
          className="absolute inset-x-0 top-[calc(100%+0.375rem)] z-30 max-h-[18rem] overflow-y-auto overscroll-contain rounded-xl border border-white/[0.1] bg-[#0D0E16] py-1 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)]"
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isActive = index === activeIndex;
            return (
              <li
                key={option.value}
                id={optionId(index)}
                data-index={index}
                role="option"
                aria-selected={isSelected}
                aria-label={option.label}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => commit(index)}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 px-3.5 py-2 text-[13.5px] transition-colors duration-100",
                  isActive ? "bg-white/[0.05]" : "bg-transparent",
                  isSelected ? "text-[#F5F6FA]" : "text-[#C9CEDB]",
                )}
              >
                <span className="flex min-w-0 flex-1 items-center gap-2.5">
                  {option.content}
                </span>
                <span aria-hidden="true" className="flex w-3.5 shrink-0 justify-end">
                  {isSelected && <Check className="h-3.5 w-3.5 text-[#34D399]" />}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Score or state of one scan, tinted with the shared agent-readability tiers. */
export function ScanStatusChip({ scan }: { scan: SupportScanOption }) {
  const text = describeSupportScanStatus(scan);
  if (scan.status === "completed" && scan.score !== null) {
    const tier = getScoreTier(clampScore(scan.score));
    return (
      <span
        className="parsory-tabular inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none"
        style={{
          color: tier.ink,
          borderColor: `${tier.accent}4D`,
          backgroundColor: `${tier.accent}14`,
        }}
      >
        {text}
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-none",
        scan.status === "failed"
          ? "border-[#F43F5E]/30 bg-[#F43F5E]/[0.08] text-[#FB7185]"
          : "border-white/[0.1] bg-white/[0.03] text-[#9BA3B3]",
      )}
    >
      {text}
    </span>
  );
}
