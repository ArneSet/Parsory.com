import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ROADMAP_PHASES, type RoadmapPhase } from "@/components/roadmap/phases";
import { createRoute, ROUTE, type RoutePose } from "@/components/roadmap/route";
import { FOCUS_BEAT, timelineFromPhases } from "@/components/roadmap/timeline";
import { createEnvironment } from "../environment";
import { DEFAULT_EXHIBIT, EXHIBITS, hasExhibit, resolveExhibit } from "../exhibits";
import type { Exhibit, ExhibitContext, ExhibitFrame } from "../exhibits";
import type { LabelAtlas } from "../labels";

/* The exhibits are plain three.js objects, so they can be built here without a GL context or a DOM. */

const atlas = {
  texture: new THREE.Texture(),
  add: (text: string) => ({ u0: 0, v0: 0, u1: 1, v1: 1, width: text.length * 0.6 + 0.8, height: 1.5, inset: 0.05 }),
  paintWhenReady: () => undefined,
  dispose: () => undefined,
} as unknown as LabelAtlas;

function contextFor(phase: RoadmapPhase, index: number, overrides: Partial<ExhibitContext> = {}): ExhibitContext {
  return {
    phase,
    index,
    last: index === ROADMAP_PHASES.length - 1,
    beats: Math.max(1, phase.deliverables.length),
    live: phase.status === "live",
    lite: false,
    stacked: false,
    accent: new THREE.Color(phase.accent),
    accentAlt: new THREE.Color(phase.accentAlt ?? phase.accent),
    atlas,
    floorY: ROUTE.floorY,
    ...overrides,
  };
}

const build = (phase: RoadmapPhase, index: number, overrides?: Partial<ExhibitContext>) =>
  resolveExhibit(phase.exhibit)(contextFor(phase, index, overrides));

function frame(story: number): ExhibitFrame {
  return {
    story,
    level: 1,
    time: 3.2,
    flow: 1.7,
    exit: 0,
    camera: new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 700),
    width: 1440,
    height: 900,
    pixelRatio: 1,
    guard: new THREE.Vector4(-1e6, -1e6, 1e6, 1e6),
    guardSoft: 120,
  };
}

type Drawable = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

function drawables(object: THREE.Object3D): Drawable[] {
  const found: Drawable[] = [];
  object.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Points) found.push(child as Drawable);
  });
  return found;
}

/** Each geometry once: a tag's shadow and its glyphs are two meshes over the same instances. */
const geometriesOf = (object: THREE.Object3D) => [...new Set(drawables(object).map((mesh) => mesh.geometry))];

/** Every (start, duration) pair an exhibit's instanced elements appear over. */
function windowsOf(exhibit: Exhibit): Array<[start: number, span: number]> {
  const windows: Array<[number, number]> = [];
  for (const geometry of geometriesOf(exhibit.root)) {
    const when = geometry.getAttribute("iWhen");
    if (!when) continue;
    for (let i = 0; i < when.count; i++) windows.push([when.getX(i), when.getY(i)]);
  }
  return windows;
}

const PHASES = ROADMAP_PHASES.map((phase, index) => ({ phase, index, exhibit: build(phase, index) }));

describe("exhibit registry", () => {
  it("has a sculpture of its own for every milestone on the roadmap", () => {
    for (const phase of ROADMAP_PHASES) expect(hasExhibit(phase.exhibit), phase.version).toBe(true);
    // And no orphans: every registered exhibit stands on the road.
    const used = new Set(ROADMAP_PHASES.map((phase) => phase.exhibit));
    for (const key of Object.keys(EXHIBITS)) expect(used.has(key), key).toBe(true);
    expect(new Set(Object.values(EXHIBITS)).size).toBe(Object.keys(EXHIBITS).length);
  });

  it("gives a milestone without one the generic waypoint", () => {
    expect(resolveExhibit("not-built-yet")).toBe(DEFAULT_EXHIBIT);
    expect(resolveExhibit("")).toBe(DEFAULT_EXHIBIT);
    // Keys inherited from Object.prototype are not exhibits.
    for (const key of ["constructor", "toString", "hasOwnProperty", "__proto__"]) {
      expect(hasExhibit(key), key).toBe(false);
      expect(resolveExhibit(key), key).toBe(DEFAULT_EXHIBIT);
    }
  });

  it("builds a waypoint from data alone, for any number of deliverables", () => {
    for (let beats = 1; beats <= 9; beats++) {
      const phase: RoadmapPhase = {
        ...ROADMAP_PHASES[1]!,
        id: `v9-${beats}`,
        version: `v9.${beats}`,
        exhibit: "not-built-yet",
        deliverables: Array.from({ length: beats }, (_, index) => `Deliverable ${index + 1}`),
      };
      const exhibit = build(phase, 6);
      const starts = windowsOf(exhibit).map(([start]) => start);
      // One lit segment per deliverable.
      for (let beat = 0; beat < beats; beat++) expect(starts.some((start) => start >= beat && start < beat + 1), `beat ${beat}`).toBe(true);
      expect(Math.max(...starts)).toBeLessThan(beats);
      expect(() => exhibit.update(frame(beats / 2))).not.toThrow();
      exhibit.dispose();
    }
  });
});

describe("every exhibit", () => {
  it("is something to look at: meshes on the story clock, framed within the route's limits", () => {
    for (const { phase, exhibit } of PHASES) {
      const meshes = drawables(exhibit.root);
      expect(meshes.length, phase.version).toBeGreaterThan(1);
      for (const mesh of meshes) {
        expect(mesh.material.uniforms.uStory, `${phase.version} uStory`).toBeDefined();
        expect(mesh.material.blending === THREE.AdditiveBlending || mesh.material.transparent, phase.version).toBe(true);
        expect(mesh.material.depthTest, phase.version).toBe(false);
      }
      expect(exhibit.radius, phase.version).toBeGreaterThan(2.5);
      expect(exhibit.radius, phase.version).toBeLessThan(4.2);
    }
  });

  it("gives every deliverable a beat of its own", () => {
    for (const { phase, exhibit } of PHASES) {
      const starts = windowsOf(exhibit).map(([start]) => start);
      phase.deliverables.forEach((_, beat) => {
        const lit = starts.filter((start) => start >= beat && start < beat + 1).length;
        expect(lit, `${phase.version} beat ${beat + 1}`).toBeGreaterThanOrEqual(3);
      });
      // Nothing is scheduled after the last deliverable: the departure only fades and passes.
      expect(Math.max(...starts), phase.version).toBeLessThan(phase.deliverables.length);
    }
  });

  it("finishes each reveal inside the beat that starts it, so the scroll never leaves one half drawn", () => {
    for (const { phase, exhibit } of PHASES) {
      for (const [start, span] of windowsOf(exhibit)) {
        if (start < 0) {
          // Arrival: complete by the time the first deliverable plays.
          expect(start + span, `${phase.version} arrival ${start}`).toBeLessThanOrEqual(0.001);
        } else {
          expect(start + span, `${phase.version} window ${start}+${span}`).toBeLessThanOrEqual(Math.floor(start) + 1.001);
        }
      }
    }
  });

  it("stands its tags clear of the horizon, which crosses every exhibit at the height of the camera's eye", () => {
    const timeline = timelineFromPhases(ROADMAP_PHASES);
    const route = createRoute(timeline, PHASES.map(({ exhibit }) => exhibit.radius));
    const pose: RoutePose = { px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0, reach: 0 };
    for (const { phase, index, exhibit } of PHASES) {
      const span = timeline.phases[index]!;
      for (const geometry of geometriesOf(exhibit.root)) {
        const at = geometry.getAttribute("iPos");
        const size = geometry.getAttribute("iSize");
        const when = geometry.getAttribute("iWhen");
        if (!geometry.getAttribute("iUv") || !at || !size || !when) continue;
        for (let tag = 0; tag < at.count; tag++) {
          // From the moment the tag is typed on (a beat plays over its first FOCUS_BEAT) until the camera leaves,
          // at desktop and at phone framing distances.
          const shown = Math.min(span.beats, Math.max(0, when.getX(tag)));
          const story = Math.floor(shown) + (shown - Math.floor(shown)) * FOCUS_BEAT;
          const from = span.beatFrom + ((span.beatTo - span.beatFrom) * story) / span.beats;
          for (let step = 0; step <= 8; step++) {
            for (const fit of [3.6, 6.5]) {
              route.sample(from + ((span.beatTo - from) * step) / 8, fit, 1, pose);
              // The hairline is level with the eye, so it must pass above or below the tag's cell, never through it.
              const clearance = Math.abs(at.getY(tag) - pose.py);
              expect(clearance, `${phase.version} tag ${tag} at y=${at.getY(tag).toFixed(2)}, eye ${pose.py.toFixed(2)}`).toBeGreaterThan(size.getY(tag) / 2);
            }
          }
        }
      }
    }
  });

  it("is driven by the story clock alone and can be scrubbed both ways", () => {
    for (const { phase, exhibit } of PHASES) {
      const beats = phase.deliverables.length;
      const stories = [-1, -0.5, 0, beats / 2, beats, beats + 1, beats + 2, beats / 2, -1];
      for (const story of stories) {
        expect(() => exhibit.update(frame(story)), `${phase.version} story ${story}`).not.toThrow();
        for (const mesh of drawables(exhibit.root)) expect(mesh.material.uniforms.uStory?.value, phase.version).toBe(story);
      }
    }
  });

  it("shades every tag before it writes it, from the same instances, so no light behind a tag strikes through it", () => {
    for (const { phase, exhibit } of PHASES) {
      const tagged = drawables(exhibit.root).filter((mesh) => mesh.geometry.getAttribute("iUv"));
      expect(tagged.length, phase.version).toBe(2);
      const [shadow, glyphs] = tagged.sort((a, b) => a.renderOrder - b.renderOrder);
      expect(shadow!.geometry, phase.version).toBe(glyphs!.geometry);
      expect(shadow!.material.blending, phase.version).toBe(THREE.NormalBlending);
      expect(glyphs!.material.blending, phase.version).toBe(THREE.AdditiveBlending);
      // The shadow lies over everything else the exhibit draws, and under nothing but the glyphs.
      const others = drawables(exhibit.root).filter((mesh) => !tagged.includes(mesh));
      for (const mesh of others) expect(mesh.renderOrder, phase.version).toBeLessThan(shadow!.renderOrder);
      expect(glyphs!.renderOrder, phase.version).toBeGreaterThan(shadow!.renderOrder);
    }
  });

  it("stands assembled when its milestone ships, and is built by its beats until then", () => {
    for (const { phase, index } of PHASES) {
      const planned = build({ ...phase, status: "planned" }, index);
      const shipped = build({ ...phase, status: "live" }, index);
      for (const mesh of drawables(planned.root)) expect(mesh.material.uniforms.uLive?.value, phase.version).toBe(0);
      for (const mesh of drawables(shipped.root)) expect(mesh.material.uniforms.uLive?.value, phase.version).toBe(1);
      planned.dispose();
      shipped.dispose();
    }
  });

  it("is reflected in the floor on desktop and spends less on touch devices", () => {
    for (const { phase, index, exhibit } of PHASES) {
      expect(exhibit.reflection, phase.version).toBeDefined();
      const twins = drawables(exhibit.reflection!);
      expect(twins.length, phase.version).toBeGreaterThan(0);
      for (const twin of twins) expect(twin.material.uniforms.uMirror?.value, phase.version).toBe(1);
      for (const mesh of drawables(exhibit.root)) expect(mesh.material.uniforms.uMirror?.value, phase.version).toBe(0);

      const lite = build(phase, index, { lite: true, stacked: true });
      expect(lite.reflection, phase.version).toBeUndefined();
      const tags = (which: Exhibit) =>
        geometriesOf(which.root).reduce((sum, geometry) => sum + (geometry.getAttribute("iUv") ? (geometry as THREE.InstancedBufferGeometry).instanceCount : 0), 0);
      // The stacked layout keeps only the essential tags, but never none.
      expect(tags(lite), phase.version).toBeGreaterThan(0);
      expect(tags(lite), phase.version).toBeLessThanOrEqual(tags(exhibit));
      expect(tags(lite), phase.version).toBeLessThanOrEqual(8);
      lite.dispose();
    }
  });

  it("releases what it allocated", () => {
    for (const { phase, index } of PHASES) {
      const exhibit = build(phase, index);
      let disposed = 0;
      for (const mesh of [...drawables(exhibit.root), ...drawables(exhibit.reflection!)]) {
        mesh.material.addEventListener("dispose", () => disposed++);
      }
      expect(() => exhibit.dispose(), phase.version).not.toThrow();
      expect(disposed, phase.version).toBeGreaterThan(0);
    }
  });
});

describe("the post-browser exhibit", () => {
  const phase = ROADMAP_PHASES.find((candidate) => candidate.exhibit === "post-browser")!;
  const surfaces = (exhibit: Exhibit) => {
    const mesh = drawables(exhibit.root).find((candidate) => candidate.material.uniforms.uExit);
    return { count: (mesh?.geometry as THREE.InstancedBufferGeometry).instanceCount, exit: mesh?.material.uniforms.uExit?.value };
  };

  it("lines the road beyond it with an avenue only where the roadmap ends with it", () => {
    const ending = build(phase, 5, { last: true });
    const followed = build(phase, 5, { last: false });
    expect(surfaces(ending).count).toBeGreaterThan(surfaces(followed).count);
    // The camera ends this far past the last plane; an exhibit is put away once it is further behind than its depth.
    expect(ending.depth ?? 0).toBeGreaterThan(ROUTE.past + ROUTE.exitGlide);
    expect(followed.depth ?? 0).toBe(0);
    // The avenue lights up on the exit's clock, not on a deliverable's.
    ending.update(frame(phase.deliverables.length + 2));
    expect(surfaces(ending).exit).toBe(0);
    ending.update({ ...frame(phase.deliverables.length + 2), exit: 0.5 });
    expect(surfaces(ending).exit).toBe(0.5);
    ending.dispose();
    followed.dispose();
  });
});

describe("expedition shaders", () => {
  /** Identifiers GLSL ES 3.00 reserves: declaring a variable with one of these names fails to compile on WebGL 2. */
  const RESERVED =
    "half|flat|sample|input|output|active|common|filter|patch|fixed|inline|noinline|static|union|class|template|this|using|namespace|cast|resource|smooth|centroid|shared|coherent|volatile|restrict|readonly|writeonly|buffer|layout|long|short|double|unsigned|superp|partition|asm|enum|typedef|goto|public|extern|external|interface|sizeof|subroutine|noperspective|precise|invariant";
  const DECLARATION = new RegExp(`\\b(?:float|int|bool|vec[234]|mat[234])\\s+(?:${RESERVED})\\b\\s*[=;,)]`);

  const environment = createEnvironment({
    stations: ROADMAP_PHASES.map((phase, index) => ({ z: -index * ROUTE.gap, tint: new THREE.Color(phase.accent), live: phase.status === "live" })),
    frontierZ: 0,
    lite: false,
  });
  const sources = new Map<string, string>();
  for (const { phase, exhibit } of PHASES) {
    for (const mesh of drawables(exhibit.root)) {
      sources.set(`${phase.exhibit} vertex ${sources.size}`, mesh.material.vertexShader);
      sources.set(`${phase.exhibit} fragment ${sources.size}`, mesh.material.fragmentShader);
    }
  }
  for (const mesh of drawables(environment.root)) {
    sources.set(`environment vertex ${sources.size}`, mesh.material.vertexShader);
    sources.set(`environment fragment ${sources.size}`, mesh.material.fragmentShader);
  }

  it("declare no variable under a name GLSL ES 3.00 reserves", () => {
    expect(sources.size).toBeGreaterThan(20);
    for (const [name, source] of sources) expect(source.match(DECLARATION)?.[0], name).toBeUndefined();
  });

  it("are fully interpolated: no template placeholder or NaN leaks into GLSL", () => {
    for (const [name, source] of sources) {
      expect(source, name).not.toMatch(/\$\{|undefined|NaN|\[object/);
      expect(source, name).toMatch(/void main\(\)/);
    }
  });

  it("draw the plain for however many stations there are", () => {
    for (const count of [1, 3, 9]) {
      const plain = createEnvironment({
        stations: Array.from({ length: count }, (_, index) => ({ z: -index * ROUTE.gap, tint: new THREE.Color("#6A5CFF"), live: index === 0 })),
        frontierZ: 0,
        lite: true,
      });
      const instanced = drawables(plain.root)
        .map((mesh) => mesh.geometry)
        .filter((geometry): geometry is THREE.InstancedBufferGeometry => geometry instanceof THREE.InstancedBufferGeometry);
      // One beacon and one floor plate per station.
      expect(instanced.map((geometry) => geometry.instanceCount)).toEqual([count, count]);
      plain.dispose();
    }
  });
});
