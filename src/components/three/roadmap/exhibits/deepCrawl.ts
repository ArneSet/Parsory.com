import { SPRITE } from "@/components/three/shaders/expeditionKit";
import { createLightKit } from "../lightKit";
import { DANGER, deg, MIST, polar, tone } from "./shared";
import type { ExhibitFactory } from "./types";

/*
 * v1.1, Deep Crawl, Benchmarks & Drift Governance: a site map that grows
 * outward from the domain, inside a perimeter that guards it.
 *
 *   1 Deep crawl     five sections and twenty pages branch out of the root:
 *                    twenty-five routes compiled instead of one
 *   2 Drift alerts   the perimeter closes; one page regresses, the alarm
 *                    runs out along its branch and is caught on the ring,
 *                    which raises email, Slack and webhook
 *   3 CI gate        a pull request arrives from the left and stops at
 *                    parsory-check before it can reach the site
 *   4 Benchmark      your perception score stands beside two competitors'
 */

const SECTIONS = [
  { angle: 90, text: "/pricing" },
  { angle: 18, text: "/docs" },
  { angle: -54, text: "/features" },
  { angle: -126, text: "/products" },
  { angle: 162, text: "" },
] as const;
const PAGE_OFFSETS = [-27, -9, 9, 27] as const;
/** The page that regresses, and where its alarm meets the perimeter. */
const REGRESSION = { section: 2, page: 2, angle: deg(-45) } as const;
const HUB = 0.46;
const SECTION_RADIUS = 1.08;
const PAGE_RADIUS = 1.94;
const PERIMETER = 2.5;
const ALERTS = [
  { text: "email", offset: -17 },
  { text: "Slack", offset: 0 },
  { text: "webhook", offset: 17 },
] as const;
const BENCHMARK = [
  { text: "you", score: 0.93 },
  { text: "A", score: 0.56 },
  { text: "B", score: 0.41 },
] as const;

export const createDeepCrawl: ExhibitFactory = (context) => {
  const kit = createLightKit(context);
  const { accent } = context;
  const pale = tone(accent, 0.5);
  const dim = tone(accent, 0.35, 0.5);

  /* The root of the site, and the line the perimeter will be drawn on. */
  kit.arc({ radius: HUB, width: 0.014, when: -0.9, span: 0.5, glow: 0.6 });
  kit.arc({ radius: HUB * 0.62, dashes: 12, duty: 0.5, spin: 0.25, when: -0.85, span: 0.5, glow: 0.2 });
  kit.arc({ radius: PERIMETER, dashes: 72, duty: 0.4, tint: dim, when: -0.8, span: 0.6, glow: 0.1 });
  // Under the root, between the two lower branches and below the horizon that crosses the wheel.
  kit.label({ text: "yourdomain.com", at: [0, -1.02, 0.1], size: 0.1, when: -0.6, brightness: 0.75, major: true });

  /* 1. The crawl runs outward: sections, then their pages. */
  let page = 0;
  SECTIONS.forEach((section, index) => {
    const angle = deg(section.angle);
    const start = 0.04 + index * 0.05;
    kit.ribbon({ from: polar(angle, HUB), to: polar(angle, SECTION_RADIUS, 0.3), packets: 1.4, speed: 0.5, when: start, span: 0.32 });
    kit.sprite({ at: polar(angle, SECTION_RADIUS, 0.3), size: 0.13, shape: SPRITE.node, tint: pale, when: start + 0.2, span: 0.35, aux: [-100, 0.5], facing: "camera" });
    if (section.text) {
      kit.label({ text: section.text, at: polar(angle, SECTION_RADIUS + 0.4, 0.3), size: 0.105, when: start + 0.3, span: 0.4, major: index < 2 });
    }
    PAGE_OFFSETS.forEach((offset, at) => {
      const direction = angle + deg(offset);
      const depth = 0.55 + (at % 2 === 0 ? 0.16 : -0.16);
      const regresses = index === REGRESSION.section && at === REGRESSION.page;
      const appear = 0.36 + page * 0.014;
      kit.ribbon({ from: polar(angle, SECTION_RADIUS, 0.3), to: polar(direction, PAGE_RADIUS, depth), width: 1.6, tint: dim, when: appear, span: 0.26 });
      kit.sprite({
        at: polar(direction, PAGE_RADIUS, depth),
        size: regresses ? 0.12 : 0.085,
        shape: SPRITE.node,
        when: appear + 0.1,
        span: 0.2,
        aux: [regresses ? 1.15 : -100, 0],
        facing: "camera",
      });
      page++;
    });
  });
  kit.label({ text: "25 routes", at: [0, PERIMETER + 0.42, 0.2], size: 0.125, when: 0.55, span: 0.35, tint: pale, major: true });

  /* 2. The perimeter closes, and catches the first regression. */
  kit.arc({ radius: PERIMETER, width: 0.014, when: 1.0, span: 0.7, glow: 0.7 });
  kit.arc({ radius: PERIMETER + 0.13, dashes: 96, duty: 0.3, spin: 0.08, when: 1.05, span: 0.7, glow: 0.15 });
  const alarm = REGRESSION.angle;
  kit.ribbon({ from: polar(alarm, PAGE_RADIUS, 0.71), to: polar(alarm, PERIMETER), tint: DANGER, packets: 2.5, speed: 0.9, when: 1.28, span: 0.22 });
  kit.arc({ radius: PERIMETER, width: 0.034, from: alarm - 0.26, sweep: 0.52, tint: DANGER, when: 1.44, span: 0.3, glow: 1.2 });
  kit.label({ text: "regression", at: [1.44, -1.1, 0.7], align: "left", size: 0.095, tint: DANGER, when: 1.2, brightness: 1 });
  ALERTS.forEach((alert, index) => {
    const angle = alarm + deg(alert.offset);
    const [x, y] = polar(angle, PERIMETER + 0.56);
    const start = 1.5 + index * 0.06;
    kit.ribbon({ from: polar(angle, PERIMETER + 0.02), to: polar(angle, PERIMETER + 0.44), tint: DANGER, width: 1.6, when: start, span: 0.2 });
    kit.sprite({ at: [x, y, 0.1], size: 0.085, shape: SPRITE.diamond, tint: MIST, when: start + 0.05, span: 0.25, facing: "camera" });
    kit.label({ text: alert.text, at: [x + 0.16, y, 0.1], align: "left", size: 0.105, when: start + 0.08, span: 0.25, major: index === 1 });
  });

  /* 3. The CI gate: a pull request that would break perception never gets in. */
  kit.ribbon({ from: [-3.78, 0, 0.3], to: [-3.06, 0, 0.3], tint: pale, dashes: 5, packets: 2, speed: 0.7, when: 2.05, span: 0.4 });
  kit.ribbon({ from: [-2.98, 0, 0.3], to: [-PERIMETER, 0, 0.3], tint: dim, dashes: 4, when: 2.05, span: 0.4 });
  kit.sprite({ at: [-3.02, 0, 0.3], size: [0.03, 0.28], shape: SPRITE.plate, tint: DANGER, when: 2.34, span: 0.3, aux: [0.02, 0.9] });
  kit.sprite({ at: [-3.26, 0.3, 0.3], size: 0.085, shape: SPRITE.cross, tint: DANGER, when: 2.5, span: 0.3, facing: "camera" });
  kit.label({ text: "parsory-check", at: [-3.1, 0.62, 0.3], size: 0.11, when: 2.2, major: true });
  kit.label({ text: "PR blocked", at: [-3.1, -0.4, 0.3], size: 0.1, tint: DANGER, when: 2.45, span: 0.4, brightness: 1 });

  /* 4. Benchmark: the same measure, side by side. It stands a little high, so its names clear the horizon. */
  BENCHMARK.forEach((entry, index) => {
    const x = 2.9 + index * 0.25;
    kit.sprite({
      at: [x, 0.34, 0.3],
      size: [0.085, 0.5],
      shape: SPRITE.bar,
      tint: index === 0 ? pale : tone(MIST, 0, 0.55),
      when: 3.05 + index * 0.1,
      span: 0.3,
      aux: [entry.score, 3.15 + index * 0.1, 0.45],
    });
    kit.label({ text: entry.text, at: [x, -0.36, 0.3], size: 0.1, when: 3.2 + index * 0.1, brightness: index === 0 ? 1 : 0.6, major: index === 0 });
  });
  kit.ribbon({ from: [2.8, 0.76, 0.3], to: [3.52, 0.76, 0.3], tint: pale, width: 1.4, dashes: 6, when: 3.5, span: 0.3 });
  kit.label({ text: "+37", at: [3.15, 1.06, 0.3], size: 0.125, tint: pale, when: 3.5, span: 0.35, brightness: 1, major: true });

  const { root, reflection } = kit.build();
  return { root, reflection, radius: 3.7, update: kit.update, dispose: kit.dispose };
};
