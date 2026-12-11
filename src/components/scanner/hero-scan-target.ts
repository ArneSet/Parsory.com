import { scrollPageTo } from "@/components/story/smooth-scroll";

/**
 * Shared contract between the hero command bar and every "scan your site"
 * call-to-action further down the page.
 */
export const HERO_SCAN_INPUT_ID = "hero-scan-url-input";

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
