import { scrollPageTo } from "@/components/story/smooth-scroll";

/**
 * Shared contract between the hero command bar and every "scan your site"
 * call-to-action further down the page.
 */
export const HERO_SCAN_INPUT_ID = "hero-scan-url-input";

/** Window event that hands a URL to the mounted hero scanner without a navigation. */
export const HERO_SCAN_PREFILL_EVENT = "parsory:hero-scan-prefill";

function heroInput(): HTMLInputElement | null {
  const input = document.getElementById(HERO_SCAN_INPUT_ID);
  return input instanceof HTMLInputElement ? input : null;
}

/** True when the whole URL field is already on screen below the sticky nav. */
function isFullyVisible(input: HTMLInputElement): boolean {
  const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-height")) || 56;
  const rect = input.getBoundingClientRect();
  return rect.top >= nav && rect.bottom <= window.innerHeight;
}

/**
 * Smooth-scrolls back to the hero (through Lenis when it runs) only when the
 * URL field is not already visible, so a visitor looking at it never sees the
 * page jump.
 */
export function revealHeroScanInput(): void {
  const input = heroInput();
  if (!input || !isFullyVisible(input)) scrollPageTo(0);
}

/**
 * Reveals the hero command bar and places the caret in its URL input. Focus
 * uses `preventScroll` so it never fights the scroll animation.
 */
export function focusHeroScanInput(): void {
  revealHeroScanInput();
  const input = heroInput();
  if (input && !input.disabled) input.focus({ preventScroll: true });
}

/**
 * Homepage path for "Prepare free scan": fills the hero field right away,
 * glides up to it and places the caret, with no server round trip. Returns
 * false when no hero scanner is mounted, so the caller can navigate instead.
 */
export function prefillHeroScan(url: string): boolean {
  if (!heroInput()) return false;
  window.dispatchEvent(new CustomEvent<string>(HERO_SCAN_PREFILL_EVENT, { detail: url }));
  scrollPageTo(0);
  // Focus after React has rendered the new value; preventScroll keeps the glide intact.
  requestAnimationFrame(() => {
    const input = heroInput();
    if (input && !input.disabled) input.focus({ preventScroll: true });
  });
  return true;
}
