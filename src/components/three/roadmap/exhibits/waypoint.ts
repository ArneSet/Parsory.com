import * as THREE from "three";
import { SPRITE } from "@/components/three/shaders/expeditionKit";
import { createLightKit } from "../lightKit";
import type { ExhibitFactory } from "./types";

/*
 * The generic exhibit: what a milestone gets until it has a sculpture of its
 * own. A survey ring cut into one segment per deliverable, each lit by its
 * beat, around a core that comes alive once the last of them is in place.
 * It needs nothing but the phase's data, so a roadmap entry added without an
 * exhibit module still travels, plays and rewinds like the others.
 */
export const createWaypoint: ExhibitFactory = (context) => {
  const kit = createLightKit(context);
  const { beats } = context;
  const dim = context.accent.clone().lerp(new THREE.Color("#E6E9F5"), 0.35);
  const full = Math.PI * 2;

  // The frame the camera heads for: visible from the start of the approach.
  kit.arc({ radius: 2.95, when: -0.95, span: 0.5, tint: dim, glow: 0.2 });
  kit.arc({ radius: 2.55, dashes: 96, duty: 0.3, spin: 0.05, when: -0.9, span: 0.6, glow: 0.15 });
  kit.arc({ radius: 0.78, dashes: 24, duty: 0.5, spin: -0.12, when: -0.8, span: 0.5, glow: 0.3 });

  // One segment per deliverable, clockwise from the top.
  const step = full / beats;
  const gap = Math.min(0.1, step * 0.2);
  for (let beat = 0; beat < beats; beat++) {
    const from = Math.PI / 2 - (beat + 1) * step + gap / 2;
    const middle = from + (step - gap) / 2;
    const out = (radius: number): [number, number, number] => [Math.cos(middle) * radius, Math.sin(middle) * radius, 0];
    kit.arc({ radius: 1.9, width: 0.04, from, sweep: step - gap, when: beat, span: 0.8, glow: 0.9 });
    kit.ribbon({ from: out(0.78), to: out(1.86), when: beat + 0.1, span: 0.5, packets: 1.2, speed: 0.5 });
    kit.sprite({ at: out(2.55), size: 0.17, shape: SPRITE.node, when: beat + 0.25, aux: [-100, 0.45] });
    kit.label({ text: String(beat + 1).padStart(2, "0"), at: out(3.2), when: beat + 0.3, major: true });
  }

  kit.sprite({ at: [0, 0, 0], size: 1.05, shape: SPRITE.kernel, when: -0.7, aux: [beats - 0.5], facing: "camera" });
  // At the head of the ring, where the first and last segments meet: no deliverable's tag ever stands there.
  kit.label({ text: context.phase.version, at: [0, 3.42, 0], size: 0.19, when: -0.6, major: true });

  const { root, reflection } = kit.build();
  return { root, reflection, radius: 3.5, update: kit.update, dispose: kit.dispose };
};
