/**
 * Shared contract between the hero command bar and every "scan your site"
 * call-to-action further down the page.
 */
export const HERO_SCAN_INPUT_ID = "hero-scan-url-input";

/**
 * Smooth-scrolls back to the hero command bar and places the caret in its URL
 * input. Focus uses `preventScroll` so it never fights the scroll animation.
 */
export function focusHeroScanInput(): void {
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });

  const input = document.getElementById(HERO_SCAN_INPUT_ID);
  if (input instanceof HTMLInputElement && !input.disabled) {
    input.focus({ preventScroll: true });
  }
}
