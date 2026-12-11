"use client";

import { useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

/** The page's Lenis instance while one is mounted (desktop, motion allowed). */
let activeLenis: Lenis | null = null;

/**
 * Where the page is headed. While Lenis smooths a wheel gesture this is the
 * offset the reader has already committed to, a moment ahead of the animated
 * scroll position; in every other case it is the real offset.
 */
export function scrollDestinationY(): number {
  const lenis = activeLenis;
  return lenis && lenis.isScrolling === "smooth" ? lenis.targetScroll : window.scrollY;
}

/**
 * Scrolls the window to `y`: through Lenis when it is running (so the jump
 * shares its easing), natively otherwise (touch, reduced motion).
 */
export function scrollPageTo(y: number): void {
  const lenis = activeLenis;
  if (lenis) {
    // Lenis animates from its own cached offset. A native scroll it has not
    // processed yet (focus scrolling a control into view, scroll restoration,
    // a scripted scroll in the same frame) leaves that cache stale, and the
    // jump would first snap the page back to it. Start from the real offset.
    if (Math.abs(lenis.animatedScroll - lenis.actualScroll) > 1) {
      lenis.scrollTo(lenis.actualScroll, { immediate: true, force: true });
    }
    lenis.scrollTo(y, { duration: 1.2 });
    return;
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: y, behavior: reduced ? "auto" : "smooth" });
}

/**
 * Lenis smooth scrolling for the lifetime of the calling component, driven by
 * the GSAP ticker so Lenis, ScrollTrigger and scrubbed tweens advance in the
 * same frame. Pass `enabled: false` on touch devices and for reduced motion:
 * those keep native scrolling. Everything is undone on unmount.
 *
 * A layout effect on purpose: its cleanup runs in the same commit as a route
 * change, before Next.js scrolls the new page to the top. With a passive effect
 * a still-gliding wheel gesture got one more frame and carried the old scroll
 * offset onto the next page.
 */
export function useSmoothScroll(enabled: boolean): void {
  useLayoutEffect(() => {
    if (!enabled) return;
    gsap.registerPlugin(ScrollTrigger);

    const lenis = new Lenis({
      autoRaf: false,
      lerp: 0.085,
      smoothWheel: true,
      syncTouch: false,
      anchors: true,
    });
    activeLenis = lenis;

    const offScroll = lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    // Lenis owns frame pacing; GSAP must not "catch up" after a long frame.
    gsap.ticker.lagSmoothing(0);

    return () => {
      lenis.stop();
      offScroll();
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      if (activeLenis === lenis) activeLenis = null;
    };
  }, [enabled]);
}
