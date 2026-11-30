import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";

interface CountUpOptions {
  /**
   * Count up only when the score is revealed in this session (a live scan
   * that just finished). Server-rendered / cached reports pass `false` and
   * show their exact final score on the very first paint.
   */
  animate?: boolean;
  /** Seconds; kept snappy so the counter never lingers on wrong numbers. */
  duration?: number;
  delay?: number;
}

/**
 * Optional, snappy GSAP count-up (0 -> value, power2.out) that never
 * re-renders React. Nothing is hidden by CSS: the server-rendered final value
 * is what paints first, and with `animate: false` it is never touched.
 * `valueRef` points at the element whose single text node shows the number;
 * `barRef` at an optional meter fill (scaled from its left edge).
 */
export function useCountUp<Value extends HTMLElement = HTMLSpanElement, Bar extends HTMLElement = HTMLSpanElement>(
  value: number,
  { animate = false, duration = 0.45, delay = 0 }: CountUpOptions = {},
) {
  const valueRef = useRef<Value>(null);
  const barRef = useRef<Bar>(null);

  useLayoutEffect(() => {
    if (!animate) return;
    const textNode = valueRef.current?.firstChild;
    const bar = barRef.current;
    if (!(textNode instanceof Text)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const finalText = String(value);
    const counter = { value: 0 };
    textNode.nodeValue = "0";
    const tweens: gsap.core.Tween[] = [
      gsap.to(counter, {
        value,
        duration,
        delay,
        ease: "power2.out",
        onUpdate: () => {
          textNode.nodeValue = String(Math.round(counter.value));
        },
        onComplete: () => {
          textNode.nodeValue = finalText;
        },
      }),
    ];
    if (bar) {
      tweens.push(
        gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, transformOrigin: "left center", duration, delay, ease: "power2.out" }),
      );
    }

    return () => {
      for (const tween of tweens) tween.kill();
      textNode.nodeValue = finalText;
      if (bar) gsap.set(bar, { clearProps: "transform,transformOrigin" });
    };
  }, [value, animate, duration, delay]);

  return { valueRef, barRef };
}
