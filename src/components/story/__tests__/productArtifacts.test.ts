import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { DESKTOP_FOV, MOBILE_FOV, sampleCameraPose } from "../cameraChoreography";
import {
  ACT_FOCUS_PROGRESS,
  ACT_STARTS,
  focusPositionFromProgress,
  layerEnergyFromFocus,
  layerReliefFromEnergy,
  stackCollapseFromProgress,
  stackGatherFromProgress,
  stackLayerY,
  STORY_ACT_COUNT,
  STORY_LAYER_COUNT,
} from "../choreography";
import {
  answeringPort,
  calloutActFromProgress,
  CEILING_GAP_PX,
  createLabelLayouts,
  floorOver,
  labelDefs,
  layoutActLabels,
  lowerChain,
  plateSilhouette,
  protocolPort,
  resolveOverlaps,
  stepVisibility,
  type LabelFrame,
  type LabelLayout,
  type ScreenPoint,
  type ScreenRect,
} from "../productArtifacts";

function rect(sx: number, sy: number, sw = 120, sh = 26): ScreenRect {
  return { sx, sy, sw, sh, pixelsPerUnit: 100, placedY: 0, targetUp: 0, targetRight: 0 };
}

function overlap(a: ScreenRect, b: ScreenRect): boolean {
  const ax = a.sx + a.targetRight * a.pixelsPerUnit;
  const bx = b.sx + b.targetRight * b.pixelsPerUnit;
  return Math.abs(ax - bx) < (a.sw + b.sw) / 2 && Math.abs(a.placedY - b.placedY) < (a.sh + b.sh) / 2;
}

describe("stepVisibility", () => {
  it("never shows two acts at once, however fast the acts change", () => {
    const visibility = Array.from({ length: STORY_ACT_COUNT }, () => 0);
    let seed = 7;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    let act = 0;
    for (let frame = 0; frame < 8000; frame++) {
      // -1: between set pieces, nothing may show.
      if (random() < 0.08) act = Math.floor(random() * (STORY_ACT_COUNT + 1)) - 1;
      stepVisibility(visibility, act, 1 / 60);
      expect(visibility.filter((value) => value > 0).length).toBeLessThanOrEqual(1);
    }
  });

  it("hands over to the new act once the old one has faded out", () => {
    const visibility = [1, 0, 0, 0, 0, 0, 0, 0];
    stepVisibility(visibility, 1, 0.1);
    expect(visibility[0]).toBeGreaterThan(0);
    expect(visibility[1]).toBe(0);
    for (let i = 0; i < 30; i++) stepVisibility(visibility, 1, 1 / 60);
    expect(visibility[0]).toBe(0);
    expect(visibility[1]).toBeGreaterThan(0);
  });

  it("clears the stage while no act's callouts are due", () => {
    const visibility = [0, 0, 0, 0, 0, 1, 0, 0];
    for (let i = 0; i < 30; i++) stepVisibility(visibility, -1, 1 / 60);
    expect(visibility.every((value) => value === 0)).toBe(true);
  });
});

describe("calloutActFromProgress", () => {
  it("shows an audit act's callouts for the whole act, and the verdict until the stack folds", () => {
    for (const act of [0, 1, 2, 3]) {
      expect(calloutActFromProgress(ACT_STARTS[act] ?? 0)).toBe(act);
      expect(calloutActFromProgress((ACT_STARTS[act + 1] ?? 1) - 1e-6)).toBe(act);
    }
    expect(calloutActFromProgress(ACT_FOCUS_PROGRESS[4])).toBe(4);
    for (let progress = ACT_STARTS[4]; progress < ACT_STARTS[5]; progress += 0.001) {
      if (stackCollapseFromProgress(progress) > 0) expect(calloutActFromProgress(progress)).toBe(-1);
    }
  });

  it("holds the stage callouts back until their set piece is in place", () => {
    expect(calloutActFromProgress(ACT_STARTS[5])).toBe(-1);
    expect(calloutActFromProgress(ACT_FOCUS_PROGRESS[5])).toBe(5);
    expect(calloutActFromProgress(ACT_STARTS[6])).toBe(-1);
    expect(calloutActFromProgress(ACT_FOCUS_PROGRESS[6])).toBe(6);
    expect(calloutActFromProgress(ACT_FOCUS_PROGRESS[7])).toBe(7);
  });
});

describe("resolveOverlaps", () => {
  it("separates labels that collide, moving them up only", () => {
    const labels = [rect(0, 0), rect(40, 10), rect(-30, -5), rect(300, 0)];
    const before = labels.map((label) => label.sy);
    resolveOverlaps(labels, 720);
    for (let i = 0; i < labels.length; i++) {
      for (let j = i + 1; j < labels.length; j++) {
        expect(overlap(labels[i]!, labels[j]!)).toBe(false);
      }
    }
    for (const label of labels) {
      expect(label.targetUp).toBeGreaterThanOrEqual(0);
      expect(before).toContain(label.sy);
    }
  });

  it("leaves labels that already stand apart untouched", () => {
    const labels = [rect(-300, 0), rect(0, 0), rect(300, 0)];
    resolveOverlaps(labels, 720);
    expect(labels.every((label) => label.targetUp === 0 && label.targetRight === 0)).toBe(true);
  });

  it("pulls a label back inside the canvas edge", () => {
    const [label] = [rect(180, 0, 120)];
    resolveOverlaps([label!], 200);
    // Right edge 240 px would cross the 190 px limit (200 - 10 px margin).
    expect(label!.targetRight * label!.pixelsPerUnit).toBeCloseTo(-50);
  });
});

describe("lowerChain and floorOver", () => {
  // A tilted slab seen from below: the underside runs from (-100, 40) down to (0, 0) and up to (100, 30).
  const slab: ScreenPoint[] = [[-100, 40], [0, 0], [100, 30], [100, 60], [0, 80], [-100, 70], [20, 40]];

  it("keeps only the underside of the silhouette, left to right", () => {
    expect(lowerChain(slab)).toEqual([[-100, 40], [0, 0], [100, 30]]);
  });

  it("finds the lowest point of the underside over a span", () => {
    const chain = lowerChain(slab);
    expect(floorOver(chain, -50, -25)).toBeCloseTo(10);
    expect(floorOver(chain, -50, 50)).toBe(0);
    expect(floorOver(chain, 50, 400)).toBeCloseTo(15);
  });

  it("reports no ceiling beside the silhouette", () => {
    const chain = lowerChain(slab);
    expect(floorOver(chain, 120, 300)).toBe(Infinity);
    expect(floorOver(chain, -400, -101)).toBe(Infinity);
  });
});

/* ------------------- Callouts against the real camera path ------------------- */

interface Viewport {
  width: number;
  height: number;
  mobile: boolean;
}

const VIEWPORTS: readonly Viewport[] = [
  { width: 1440, height: 900, mobile: false },
  { width: 1280, height: 720, mobile: false },
  { width: 1920, height: 1080, mobile: false },
  { width: 1024, height: 768, mobile: false },
  { width: 2560, height: 1080, mobile: false },
  { width: 390, height: 844, mobile: true },
  { width: 430, height: 932, mobile: true },
];

const UP = new Vector3(0, 1, 0);
const RIGHT = new Vector3(1, 0, 0);

/** The stage's camera for a scroll progress, with the pointer parallax of PerceptionWebGLScene. */
function frameAt(progress: number, viewport: Viewport, pointerX = 0, pointerY = 0, time = 0): LabelFrame {
  const aspect = viewport.width / viewport.height;
  const camera = new PerspectiveCamera(viewport.mobile ? MOBILE_FOV : DESKTOP_FOV, aspect, 0.1, 100);
  const position = new Vector3();
  const target = new Vector3();
  sampleCameraPose(progress, viewport.mobile, aspect, position, target);
  const offset = position.sub(target).applyAxisAngle(RIGHT, pointerY * 0.045).applyAxisAngle(UP, pointerX * 0.1);
  camera.position.copy(target).add(offset);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const focus = focusPositionFromProgress(progress);
  const plates = Array.from({ length: STORY_LAYER_COUNT }, (_, index) => index);
  return {
    camera,
    layerY: plates.map((index) => stackLayerY(index, progress)),
    relief: plates.map((index) => layerReliefFromEnergy(layerEnergyFromFocus(index, focus)) * (1 - stackCollapseFromProgress(progress))),
    time,
    width: viewport.width,
    height: viewport.height,
  };
}

/** Convex hull (y up) of a silhouette, counter-clockwise. */
function hull(points: readonly ScreenPoint[]): ScreenPoint[] {
  const upper = lowerChain(points.map(([x, y]) => [-x, -y] as const)).map(([x, y]) => [-x, -y] as const);
  return [...lowerChain(points).slice(0, -1), ...upper.slice(0, -1)];
}

/** Separating-axis distance between a placed callout and a convex silhouette: > 0 apart, < 0 overlapping. */
function separation(label: LabelLayout, polygon: readonly ScreenPoint[]): number {
  const cx = label.sx + label.targetRight * label.pixelsPerUnit;
  const corners: ScreenPoint[] = [
    [cx - label.sw / 2, label.placedY - label.sh / 2],
    [cx + label.sw / 2, label.placedY - label.sh / 2],
    [cx + label.sw / 2, label.placedY + label.sh / 2],
    [cx - label.sw / 2, label.placedY + label.sh / 2],
  ];
  const axes: Array<readonly [number, number]> = [[1, 0], [0, 1]];
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    axes.push([-(b[1] - a[1]) / length, (b[0] - a[0]) / length]);
  });
  let gap = -Infinity;
  for (const [ax, ay] of axes) {
    const project = (points: readonly ScreenPoint[]) => points.map(([x, y]) => x * ax + y * ay);
    const a = project(corners);
    const b = project(polygon);
    gap = Math.max(gap, Math.min(...b) - Math.max(...a), Math.min(...a) - Math.max(...b));
  }
  return gap;
}

/** Acts whose callouts are read through the gap under the plate above: Protocols, Structure and the verdict. */
const CEILING_ACTS = [1, 2, 4] as const;
const POINTERS = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** Scroll positions at which `act`'s callouts may show (every 0.0025 of the runway). */
function progressSamples(act: number, inset: number, step = 0.0025): number[] {
  const from = (ACT_STARTS[act] ?? 0) + inset;
  const to = (ACT_STARTS[act + 1] ?? 1) - inset;
  const samples: number[] = [];
  for (let progress = from; progress <= to + 1e-9; progress += step) {
    if (calloutActFromProgress(progress) === act) samples.push(progress);
  }
  return samples;
}

describe("callouts under the plate above (acts 02, 03 and 05)", () => {
  it("declares every act 02, 03 and 05 callout as ceiling-bound, on both layouts", () => {
    for (const mobile of [false, true]) {
      const defs = labelDefs(mobile).filter((def) => CEILING_ACTS.includes(def.act as 1 | 2 | 4));
      expect(defs.length).toBeGreaterThanOrEqual(8);
      expect(defs.every((def) => def.ceiling && def.layer === def.act)).toBe(true);
    }
  });

  it("stands the three landmark callouts on the Structure plate, and the verdict over its pillars", () => {
    const names = (mobile: boolean, act: number) => labelDefs(mobile).filter((def) => def.act === act).map((def) => def.spec.text);
    expect(names(false, 2)).toEqual(["<nav>", "<main>", "<article>"]);
    expect(names(true, 2)).toEqual(["<main>", "<article>"]);
    for (const mobile of [false, true]) {
      expect(names(mobile, 4)).toEqual(["Perception", "Structure", "Operability", "34/100"]);
      expect(labelDefs(mobile).filter((def) => def.act === 4).every((def) => def.facing)).toBe(true);
    }
  });

  it("stands the robots.txt callout on the one port that answers", () => {
    for (const mobile of [false, true]) {
      const robots = labelDefs(mobile).find((def) => def.spec.text === "robots.txt");
      const [x, z] = protocolPort(answeringPort(mobile), mobile);
      expect(robots?.anchor).toEqual([x, 0, z]);
      expect(robots?.spec.suffix).toEqual({ kind: "check" });
    }
  });

  it("never draws a callout across the glass above it, at any scroll position, viewport or pointer parallax", () => {
    for (const viewport of VIEWPORTS) {
      const layouts = createLabelLayouts(viewport.mobile);
      for (const act of CEILING_ACTS) {
        const group = layouts.filter((layout) => layout.def.act === act);
        for (const progress of progressSamples(act, 0)) {
          const pointers = viewport.mobile ? POINTERS.slice(0, 1) : POINTERS;
          for (const [pointerX, pointerY] of pointers) {
            const frame = frameAt(progress, viewport, pointerX, pointerY);
            layoutActLabels(group, frame, 1);
            const above = hull(plateSilhouette(act - 1, frame));
            for (const label of group) {
              if (!label.clear) continue;
              const gap = separation(label, above);
              expect(
                gap,
                `${label.def.spec.text} @ p=${progress.toFixed(3)} ${viewport.width}x${viewport.height} pointer=${pointerX},${pointerY}`,
              ).toBeGreaterThanOrEqual(CEILING_GAP_PX - 0.75);
            }
          }
        }
      }
    }
  });

  it("keeps every callout in its place for the whole act, without the ceiling having to intervene", () => {
    for (const viewport of VIEWPORTS) {
      const layouts = createLabelLayouts(viewport.mobile);
      for (const act of CEILING_ACTS) {
        const group = layouts.filter((layout) => layout.def.act === act);
        for (const progress of progressSamples(act, 0.004)) {
          // The verdict's hall is still opening while the deck gathers: the ceiling may hold a callout back there.
          if (act === 4 && stackGatherFromProgress(progress) < 1) continue;
          layoutActLabels(group, frameAt(progress, viewport), 1);
          for (const label of group) {
            const where = `${label.def.spec.text} @ p=${progress.toFixed(3)} ${viewport.width}x${viewport.height}`;
            expect(label.clear, `${where} lost its place`).toBe(true);
            // Stays where its own layout put it: neither pressed down nor stacked over a neighbour.
            expect(Math.abs(label.placedY - label.sy), `${where} was moved`).toBeLessThan(0.5);
          }
        }
      }
    }
  });
});
