import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";

interface CountUpOptions {
  duration?: number;
  /** Stagger between sibling counters (seconds). */
  delay?: number;
}

/**
 * GSAP count-up (0 -> value) that never re-renders React. Attach the returned
 * refs: `rootRef` to the element carrying `data-countup="pending"` (CSS hides
 * the server-rendered value until the tween starts), `valueRef` to the element
 * whose single text node shows the number, `barRef` to an optional meter fill.
 * The tween writes the existing text node's `nodeValue`, so React's reference
 * to it stays valid. Runs in a layout effect so the first painted frame after
 * hydration already shows 0. Reduced motion shows the final value at once.
 */
export function useCountUp<
  Root extends HTMLElement = HTMLElement,
  Value extends HTMLElement = HTMLSpanElement,
  Bar extends HTMLElement = HTMLSpanElement,
>(value: number, { duration = 1.4, delay = 0 }: CountUpOptions = {}) {
  const rootRef = useRef<Root>(null);
  const valueRef = useRef<Value>(null);
  const barRef = useRef<Bar>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const textNode = valueRef.current?.firstChild;
    const bar = barRef.current;
    if (!root || !(textNode instanceof Text)) return;

    const finalText = String(value);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      textNode.nodeValue = finalText;
      root.setAttribute("data-countup", "done");
      return;
    }

    const ctx = gsap.context(() => {
      const counter = { value: 0 };
      textNode.nodeValue = "0";
      if (bar) gsap.set(bar, { width: "0%" });
      root.setAttribute("data-countup", "running");

      gsap.to(counter, {
        value,
        duration,
        delay,
        ease: "power3.out",
        onUpdate: () => {
          textNode.nodeValue = String(Math.round(counter.value));
        },
        onComplete: () => {
          textNode.nodeValue = finalText;
        },
      });
      if (bar) {
        gsap.to(bar, { width: `${value}%`, duration, delay, ease: "power3.out" });
      }
    }, root);

    return () => {
      ctx.revert();
      textNode.nodeValue = finalText;
      root.setAttribute("data-countup", "done");
    };
  }, [value, duration, delay]);

  return { rootRef, valueRef, barRef };
}
