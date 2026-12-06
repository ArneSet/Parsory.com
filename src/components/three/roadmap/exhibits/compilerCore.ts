import { SPRITE } from "@/components/three/shaders/expeditionKit";
import { createLightKit } from "../lightKit";
import { deg, MINT, MIST, polar, TAU, tone } from "./shared";
import type { ExhibitFactory } from "./types";

/*
 * v1.0, the Headless Surface Compiler: a precision lens assembly with a live
 * core. It reads left to right, the way the product works:
 *
 *   1 Dual-Fetch       two beams enter from the left: raw HTTP, thin and
 *                      broken, and the headless Chromium render, whole
 *   2 3-Pillar score   three gimbal rings swing their score arcs into place
 *   3 Protocol suite   five ports light along the top of the bezel
 *   4 Headless Kit     ten files fan out along the bottom and turn mint as
 *                      their checksums verify
 *   5 Hosted surface   the core's endpoint goes live and a drift rescan
 *                      sweeps around it
 *   6 Lens, MCP, CI    three filaments carry answers out to the right
 *
 * The milestone ships today, so the whole assembly stands lit from the start
 * and each beat energises its part.
 */

const PILLARS = [
  { radius: 2.14, tilt: [0.52, 0, 0], score: 0.92, from: 2.2, sway: [0.05, 0.31, 0.0] },
  { radius: 1.78, tilt: [0.18, 0.58, 0.4], score: 0.84, from: 0.6, sway: [0.06, 0.27, 2.1] },
  { radius: 1.42, tilt: [-0.44, -0.36, 0], score: 0.77, from: 4.1, sway: [0.07, 0.23, 4.2] },
] as const;

const PROTOCOLS = ["Content-Signal", "Link", "MCP Card", "API Catalog", "Agent Skills"] as const;
const KIT_FILES = 10;
const OUTPUTS = [
  { text: "Buyer Lens", y: 0.95 },
  { text: "POST /api/mcp", y: 0 },
  { text: "POST /api/v1/scan", y: -0.95 },
] as const;

export const createCompilerCore: ExhibitFactory = (context) => {
  const kit = createLightKit(context);
  const { accent } = context;
  const pale = tone(accent, 0.45);
  const dim = tone(accent, 0.3, 0.5);

  /* The lens: a bezel with a fine index ring, and the aperture the camera leaves through. */
  kit.arc({ radius: 2.62, when: -0.95, span: 0.5, tint: pale, glow: 0.3 });
  kit.arc({ radius: 2.5, dashes: 120, duty: 0.22, spin: 0.03, when: -0.9, span: 0.6, glow: 0.1 });
  kit.arc({ radius: 0.84, width: 0.018, when: -0.8, span: 0.5, glow: 0.6 });
  kit.arc({ radius: 0.68, dashes: 18, duty: 0.5, spin: -0.2, when: -0.75, span: 0.5, glow: 0.2 });
  kit.sprite({ at: [0, 0, 0], size: 0.98, shape: SPRITE.kernel, when: -0.85, aux: [4], facing: "camera" });

  /* 1. Dual-Fetch: the same page fetched twice. */
  const aperture = (y: number): [number, number, number] => [-0.82, y, 0];
  kit.ribbon({ from: [-3.42, 0.66, 0.5], to: aperture(0.14), bow: [0, 0.2, 0.2], tint: tone(MIST, 0, 0.75), dashes: 13, packets: 1, speed: 0.3, width: 1.8, when: 0.05, span: 0.6 });
  kit.ribbon({ from: [-3.42, -0.66, 0.5], to: aperture(-0.14), bow: [0, -0.2, 0.2], packets: 5, speed: 0.55, width: 2.6, when: 0.2, span: 0.6 });
  kit.sprite({ at: [-3.42, 0.66, 0.5], size: 0.09, shape: SPRITE.diamond, tint: tone(MIST, 0, 0.8), when: 0, facing: "camera" });
  kit.sprite({ at: [-3.42, -0.66, 0.5], size: 0.09, shape: SPRITE.diamond, when: 0.15, facing: "camera" });
  kit.label({ text: "raw HTTP", at: [-3.52, 0.94, 0.5], align: "left", when: 0.1, brightness: 0.7, major: true });
  kit.label({ text: "headless Chromium", at: [-3.52, -0.94, 0.5], align: "left", when: 0.3, tint: pale, major: true });
  kit.label({ text: "hydration gap", at: [-3.52, 0, 0.5], align: "left", size: 0.095, when: 0.45, span: 0.4, brightness: 0.55 });

  /* 2. Three pillars: one gimbal each, its score arc swung into place. */
  PILLARS.forEach((pillar, index) => {
    const shared = { radius: pillar.radius, tilt: pillar.tilt, sway: pillar.sway } as const;
    kit.arc({ ...shared, when: -0.7 + index * 0.08, span: 0.5, tint: dim, glow: 0.15 });
    kit.arc({
      ...shared,
      width: 0.03,
      from: pillar.from,
      sweep: TAU * pillar.score,
      spin: (index % 2 === 0 ? 1 : -1) * 0.06,
      when: 1.02 + index * 0.12,
      span: 0.6,
      glow: 0.9,
    });
  });
  kit.label({ text: "Perception · Structure · Operability", at: [0, 1.5, 0.3], size: 0.1, when: 1.35, tint: pale, brightness: 0.75 });

  /* 3. The open protocol suite: five ports along the top of the bezel. */
  PROTOCOLS.forEach((text, index) => {
    const angle = deg(142 - index * 26);
    const start = 2.03 + index * 0.09;
    kit.sprite({ at: polar(angle, 2.62, 0.1), size: 0.13, shape: SPRITE.port, when: start, span: 0.4, roll: angle - Math.PI / 2 });
    kit.ribbon({ from: polar(angle, 2.2, 0.05), to: polar(angle, 2.5, 0.1), when: start, span: 0.3, width: 1.6 });
    kit.label({ text, at: polar(angle, 3.12, 0.1), size: 0.115, when: start + 0.08, span: 0.4, major: index === 2 });
  });

  /* 4. The Headless Kit: ten files, each verified against the manifest. */
  for (let file = 0; file < KIT_FILES; file++) {
    const angle = deg(212 + (file * 116) / (KIT_FILES - 1));
    kit.sprite({
      at: polar(angle, 2.98, 0.35),
      size: [0.17, 0.225],
      shape: SPRITE.file,
      tint: pale,
      when: 3.02 + file * 0.035,
      span: 0.4,
      aux: [3.3 + file * 0.03],
    });
  }
  kit.label({ text: "10 files · SHA-256 verified", at: [0, -3.5, 0.35], size: 0.115, tint: MINT, when: 3.45, major: true });

  /* 5. The hosted surface: the endpoint is live, and a drift rescan keeps sweeping it. */
  kit.arc({ radius: 1.2, width: 0.2, sweep: 0.5, spin: 0.55, tint: tone(accent, 0, 0.09), when: 4.3, span: 0.5, glow: 0 });
  kit.arc({ radius: 1.02, dashes: 44, duty: 0.4, spin: 0.3, at: [0, 0, 0.5], when: 4.1, span: 0.5, glow: 0.3 });
  kit.arc({ radius: 1.16, dashes: 44, duty: 0.25, spin: -0.22, at: [0, 0, 1.0], tint: dim, when: 4.25, span: 0.5, glow: 0.2 });
  kit.label({ text: "/api/surface/<domain>/mcp", at: [0, -2.12, 0.4], size: 0.11, when: 4.15, span: 0.6, major: true });
  kit.label({ text: "live · weekly drift rescan", at: [0, -2.35, 0.4], size: 0.095, tint: MINT, when: 4.4, brightness: 0.85 });

  /* 6. Out to the Buyer Lens, the Remote MCP and the CI/CD API. */
  OUTPUTS.forEach(({ text, y }, index) => {
    const node: [number, number, number] = [3.22 - Math.abs(y) * 0.16, y, 0.5];
    const start = 5.03 + index * 0.1;
    kit.ribbon({ from: [0.84, y * 0.12, 0], to: node, bow: [0, y * 0.22, 0.3], packets: 3, speed: 0.6, when: start, span: 0.5 });
    kit.sprite({ at: node, size: 0.15, shape: SPRITE.node, when: start + 0.25, span: 0.35, aux: [-100, 0.6], facing: "camera" });
    // Named on the outer side of its node: the lowest one hangs below, clear of the horizon behind the lens.
    kit.label({ text, at: [node[0] + 0.14, y + (y < 0 ? -0.28 : 0.3), 0.5], align: "right", size: 0.105, when: start + 0.3, span: 0.4, major: index === 1 });
  });

  const { root, reflection } = kit.build();
  return { root, reflection, radius: 3.6, update: kit.update, dispose: kit.dispose };
};
