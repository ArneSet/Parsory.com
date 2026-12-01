"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Hydration-safe media query: the server snapshot (and therefore the first
 * client render) is `serverValue`; the real value arrives right after
 * hydration and updates live.
 */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

const noopSubscribe = () => () => {};

/**
 * False during SSR and the hydration render, true right after: lets client-only
 * work (e.g. loading the WebGL bundle) wait until the real media queries are known.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** Narrow or touch-first devices: native scroll, lighter scene. */
export const MOBILE_QUERY = "(max-width: 767px), (pointer: coarse)";
/** Layout breakpoint below Tailwind `md`: the stage stacks scene above copy. */
export const NARROW_QUERY = "(max-width: 767px)";
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
