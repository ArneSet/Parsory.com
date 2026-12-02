"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

/** The page's Lenis instance while one is mounted (desktop, motion allowed). */
let activeLenis: Lenis | null = null;

/**
 * Scrolls the window to `y`: through Lenis when it is running (so the jump
 * shares its easing), natively otherwise (touch, reduced motion).
 */
export function scrollPageTo(y: number): void {
  if (activeLenis) {
    activeLenis.scrollTo(y, { duration: 1.2 });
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
 */
export function useSmoothScroll(enabled: boolean): void {
  useEffect(() => {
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
      offScroll();
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      if (activeLenis === lenis) activeLenis = null;
    };
  }, [enabled]);
}
