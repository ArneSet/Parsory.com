import { describe, expect, it } from "vitest";
import {
  CHAPTER_SHOTS,
  ESTABLISHING_SHOT,
  sampleShot,
  type CameraShot,
} from "../cameraShots";
import { createSpring, stepSpring } from "../frame";

const blank = (): CameraShot => ({ ...ESTABLISHING_SHOT });

describe("sampleShot", () => {
  it("is the establishing crane shot while the slab is compact", () => {
    expect(sampleShot(0, 0, blank())).toEqual(ESTABLISHING_SHOT);
  });

  it("hits every chapter framing exactly at its integer focus position", () => {
    CHAPTER_SHOTS.forEach((shot, index) => {
      const sampled = sampleShot(index, 1, blank());
      for (const key of Object.keys(shot) as Array<keyof CameraShot>) {
        expect(sampled[key]).toBeCloseTo(shot[key], 10);
      }
    });
  });

  it("interpolates continuously between neighbouring chapters", () => {
    const steps = 2000;
    let previous = sampleShot(0, 1, blank());
    for (let i = 1; i <= steps; i++) {
      const next = sampleShot((i / steps) * (CHAPTER_SHOTS.length - 1), 1, blank());
      expect(Math.abs(next.azimuth - previous.azimuth)).toBeLessThan(0.01);
      expect(Math.abs(next.elevation - previous.elevation)).toBeLessThan(0.01);
      previous = next;
    }
  });
});

describe("stepSpring (critically damped)", () => {
  it("converges on the target without overshooting", () => {
    const spring = createSpring(0);
    let max = 0;
    for (let frame = 0; frame < 240; frame++) {
      max = Math.max(max, stepSpring(spring, 1, 0.42, 1 / 60));
    }
    expect(spring.value).toBeCloseTo(1, 3);
    expect(max).toBeLessThanOrEqual(1 + 1e-9);
  });

  it("is frame-rate independent", () => {
    const at60 = createSpring(0);
    const at144 = createSpring(0);
    for (let t = 0; t < 60; t++) stepSpring(at60, 1, 0.42, 1 / 60);
    for (let t = 0; t < 144; t++) stepSpring(at144, 1, 0.42, 1 / 144);
    expect(Math.abs(at60.value - at144.value)).toBeLessThan(0.01);
  });
});
