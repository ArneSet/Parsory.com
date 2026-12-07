import * as THREE from "three";
import {
  ARC_FRAGMENT, ARC_VERTEX, createKitUniforms, LABEL_FRAGMENT, LABEL_HALO_FRAGMENT, LABEL_VERTEX, RIBBON_FRAGMENT, RIBBON_VERTEX,
  SPRITE_FRAGMENT, SPRITE_VERTEX, type SpriteShape,
} from "@/components/three/shaders/expeditionKit";
import type { ExhibitContext, ExhibitFrame } from "./exhibits/types";

/*
 * Builder for one exhibit's light sculpture. An exhibit lists its elements
 * (sprites, arcs, ribbons, tags), each with the moment it appears on the
 * story clock, and gets back at most four instanced meshes plus their twins
 * for the floor's reflection. Bespoke shaders join the same clock through
 * `shader()` and `mount()`.
 *
 * Coordinates are the exhibit's own: x right, y up, +z back up the road
 * toward the arriving camera, origin at the station's centre.
 */

export type Vec3 = readonly [number, number, number];

/** When an element appears on the story clock and how long that takes; and, if it ever leaves, when. */
interface Timed {
  when?: number;
  span?: number;
  gone?: number;
  goneSpan?: number;
}

/** Story time no exhibit ever reaches: an element without `gone` stays. */
const NEVER = 1e4;
const timing = (spec: Timed, span: number): [number, number, number, number] => [
  spec.when ?? 0,
  spec.span ?? span,
  spec.gone ?? NEVER,
  spec.goneSpan ?? 0.4,
];

export interface SpriteSpec extends Timed {
  at: Vec3;
  /** Half-size in world units: one number for a square, or [x, y]. */
  size: number | readonly [number, number];
  shape: SpriteShape;
  tint?: THREE.Color;
  /** Shape parameters, see SPRITE_FRAGMENT. */
  aux?: readonly number[];
  /** In the exhibit's plane (default), turned to the camera, or flat on the floor. */
  facing?: "plane" | "camera" | "floor";
  roll?: number;
  seed?: number;
}

export interface ArcSpec extends Timed {
  at?: Vec3;
  radius: number;
  /** Half-width in world units; 0 is a hairline. */
  width?: number;
  from?: number;
  sweep?: number;
  /** Euler angles (x, y, z) that tilt the ring out of the exhibit's plane, applied in `tiltOrder`. */
  tilt?: Vec3;
  tiltOrder?: THREE.EulerOrder;
  tint?: THREE.Color;
  dashes?: number;
  duty?: number;
  /** Radians per unit of flow. */
  spin?: number;
  glow?: number;
  /** [angle, story time, duration]: starts turned by `angle` and rotates home over the window. */
  turn?: Vec3;
  /** [amplitude in radians, rate, phase]: the ring's plane rocks about the vertical while idle. */
  sway?: Vec3;
}

export interface RibbonSpec extends Timed {
  from: Vec3;
  to: Vec3;
  /** The curve's control point, or `bow`: an offset from the midpoint. Straight without either. */
  via?: Vec3;
  bow?: Vec3;
  tint?: THREE.Color;
  /** Half-width in CSS px. */
  width?: number;
  /** Packets on the curve at once, and how many curve lengths they travel per unit of flow (signed). */
  packets?: number;
  speed?: number;
  dashes?: number;
  seed?: number;
}

export interface LabelSpec extends Timed {
  text: string;
  at: Vec3;
  /** Em height in world units. */
  size?: number;
  align?: "left" | "center" | "right";
  tint?: THREE.Color;
  brightness?: number;
  /** Kept in the stacked layout, where only the essential tags fit. */
  major?: boolean;
}

const MATERIAL_BASE = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
  side: THREE.DoubleSide,
} as const;

const RIBBON_SEGMENTS = 36;
const LABEL_TINT = new THREE.Color("#E6E9F5");

type Columns = Record<string, { size: number; data: number[] }>;

function columns(layout: Record<string, number>): Columns {
  return Object.fromEntries(Object.entries(layout).map(([name, size]) => [name, { size, data: [] }]));
}

function push(target: Columns, name: string, ...values: number[]) {
  target[name]?.data.push(...values);
}

function instancedGeometry(base: THREE.BufferGeometry, attributes: Columns, count: number) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(base.getIndex());
  for (const [name, attribute] of Object.entries(base.attributes)) geometry.setAttribute(name, attribute);
  for (const [name, { size, data }] of Object.entries(attributes)) {
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(data), size));
  }
  geometry.instanceCount = count;
  return geometry;
}

/** A strip along a curve the vertex shader evaluates: aT runs along it, aSide across. */
function ribbonStrip(): THREE.BufferGeometry {
  const position: number[] = [];
  const along: number[] = [];
  const side: number[] = [];
  const index: number[] = [];
  for (let step = 0; step <= RIBBON_SEGMENTS; step++) {
    for (const edge of [-1, 1]) {
      position.push(0, 0, 0);
      along.push(step / RIBBON_SEGMENTS);
      side.push(edge);
    }
    if (step < RIBBON_SEGMENTS) {
      const at = step * 2;
      index.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aT", new THREE.Float32BufferAttribute(along, 1));
  geometry.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  geometry.setIndex(index);
  return geometry;
}

export function createLightKit(context: ExhibitContext) {
  const uniforms = createKitUniforms(context.floorY);
  uniforms.uLive.value = context.live ? 1 : 0;
  const root = new THREE.Group();
  const reflection = new THREE.Group();
  const quad = new THREE.PlaneGeometry(2, 2);
  const scratch = { quaternion: new THREE.Quaternion(), euler: new THREE.Euler() };

  const sprites = columns({ iPos: 3, iScale: 3, iLook: 4, iTint: 3, iWhen: 4, iAux: 4 });
  const arcs = columns({ iPos: 3, iQuat: 4, iRing: 4, iTint: 3, iWhen: 4, iStyle: 4, iTurn: 3, iSway: 3 });
  const ribbons = columns({ iA: 3, iB: 3, iC: 3, iTint: 4, iWhen: 4, iFlow: 4 });
  const labels = columns({ iPos: 3, iSize: 2, iUv: 4, iWhen: 4, iAnchor: 2, iTint: 3, iMeta: 2 });
  const counts = { sprites: 0, arcs: 0, ribbons: 0, labels: 0 };
  let seeds = 0;
  const nextSeed = () => (seeds++ * 0.61803398875) % 1;

  /**
   * A material on the kit's clock. `mirrored` is its twin for the floor's
   * reflection: the same program and the same uniform objects, with uMirror set.
   */
  function shader(parameters: {
    vertexShader: string;
    fragmentShader: string;
    uniforms?: Record<string, THREE.IUniform>;
    blending?: THREE.Blending;
    defines?: Record<string, number | string>;
  }) {
    const make = (mirrored: boolean) =>
      new THREE.ShaderMaterial({
        ...MATERIAL_BASE,
        blending: parameters.blending ?? THREE.AdditiveBlending,
        vertexShader: parameters.vertexShader,
        fragmentShader: parameters.fragmentShader,
        defines: parameters.defines ?? {},
        uniforms: { ...uniforms, ...parameters.uniforms, ...(mirrored ? { uMirror: { value: 1 } } : null) },
      });
    return { material: make(false), mirrored: make(true) };
  }

  /** Adds a mesh to the sculpture (and its twin to the reflection). Higher orders draw later. */
  function mount(object: THREE.Object3D, order: number, twin?: THREE.Object3D) {
    object.renderOrder = order;
    object.frustumCulled = false;
    root.add(object);
    if (twin && !context.lite) {
      twin.renderOrder = order;
      twin.frustumCulled = false;
      reflection.add(twin);
    }
  }

  /** A mesh for both the sculpture and its reflection, from one geometry and one `shader()`. */
  function mountMesh(geometry: THREE.BufferGeometry, materials: ReturnType<typeof shader>, order: number) {
    const mesh = new THREE.Mesh(geometry, materials.material);
    mount(mesh, order, new THREE.Mesh(geometry, materials.mirrored));
    return mesh;
  }

  function sprite(spec: SpriteSpec) {
    const [sx, sy] = typeof spec.size === "number" ? [spec.size, spec.size] : spec.size;
    const tint = spec.tint ?? context.accent;
    const facing = spec.facing === "camera" ? 1 : spec.facing === "floor" ? 2 : 0;
    const aux = spec.aux ?? [];
    push(sprites, "iPos", ...spec.at);
    push(sprites, "iScale", sx, sy, facing);
    push(sprites, "iLook", spec.shape, spec.roll ?? 0, spec.seed ?? nextSeed(), 0);
    push(sprites, "iTint", tint.r, tint.g, tint.b);
    push(sprites, "iWhen", ...timing(spec, 0.6));
    push(sprites, "iAux", aux[0] ?? 0, aux[1] ?? 0, aux[2] ?? 0, aux[3] ?? 0);
    counts.sprites++;
  }

  function arc(spec: ArcSpec) {
    const tint = spec.tint ?? context.accent;
    const [tx, ty, tz] = spec.tilt ?? [0, 0, 0];
    const { x, y, z, w } = scratch.quaternion.setFromEuler(scratch.euler.set(tx, ty, tz, spec.tiltOrder ?? "XYZ"));
    push(arcs, "iPos", ...(spec.at ?? [0, 0, 0]));
    push(arcs, "iQuat", x, y, z, w);
    push(arcs, "iRing", spec.radius, spec.width ?? 0, spec.from ?? 0, spec.sweep ?? Math.PI * 2);
    push(arcs, "iTint", tint.r, tint.g, tint.b);
    push(arcs, "iWhen", ...timing(spec, 0.8));
    push(arcs, "iStyle", spec.dashes ?? 0, spec.duty ?? 0.5, spec.spin ?? 0, spec.glow ?? 0.5);
    push(arcs, "iTurn", ...(spec.turn ?? [0, 0, 1]));
    push(arcs, "iSway", ...(spec.sway ?? [0, 0, 0]));
    counts.arcs++;
  }

  function ribbon(spec: RibbonSpec) {
    const tint = spec.tint ?? context.accent;
    const middle: Vec3 = [
      (spec.from[0] + spec.to[0]) / 2,
      (spec.from[1] + spec.to[1]) / 2,
      (spec.from[2] + spec.to[2]) / 2,
    ];
    const via: Vec3 = spec.via ?? (spec.bow
      ? [middle[0] + spec.bow[0], middle[1] + spec.bow[1], middle[2] + spec.bow[2]]
      : middle);
    push(ribbons, "iA", ...spec.from);
    push(ribbons, "iB", ...via);
    push(ribbons, "iC", ...spec.to);
    push(ribbons, "iTint", tint.r, tint.g, tint.b, spec.seed ?? nextSeed());
    push(ribbons, "iWhen", ...timing(spec, 0.8));
    push(ribbons, "iFlow", spec.packets ?? 0, spec.speed ?? 0.5, spec.width ?? 2.2, spec.dashes ?? 0);
    counts.ribbons++;
  }

  function label(spec: LabelSpec) {
    if (context.stacked && !spec.major) return;
    const rect = context.atlas.add(spec.text);
    if (rect.width === 0) return;
    const size = spec.size ?? 0.13;
    const tint = spec.tint ?? LABEL_TINT;
    const reach = 0.5 - rect.inset;
    const anchor = spec.align === "left" ? reach : spec.align === "right" ? -reach : 0;
    push(labels, "iPos", ...spec.at);
    push(labels, "iSize", rect.width * size, rect.height * size);
    push(labels, "iUv", rect.u0, rect.v0, rect.u1, rect.v1);
    push(labels, "iWhen", ...timing(spec, 0.5));
    push(labels, "iAnchor", anchor, 0);
    push(labels, "iTint", tint.r, tint.g, tint.b);
    // The row is 1.5 em tall: keep the em itself legible.
    push(labels, "iMeta", (context.stacked ? 10.5 : 9.5) * rect.height, spec.brightness ?? 0.86);
    counts.labels++;
  }

  /** Turns everything listed so far into meshes. Call once, after the last element. */
  function build() {
    if (counts.arcs > 0) {
      mountMesh(instancedGeometry(quad, arcs, counts.arcs), shader({ vertexShader: ARC_VERTEX, fragmentShader: ARC_FRAGMENT }), 1);
    }
    if (counts.ribbons > 0) {
      mountMesh(
        instancedGeometry(ribbonStrip(), ribbons, counts.ribbons),
        shader({ vertexShader: RIBBON_VERTEX, fragmentShader: RIBBON_FRAGMENT }),
        2,
      );
    }
    if (counts.sprites > 0) {
      mountMesh(
        instancedGeometry(quad, sprites, counts.sprites),
        shader({ vertexShader: SPRITE_VERTEX, fragmentShader: SPRITE_FRAGMENT }),
        3,
      );
    }
    if (counts.labels > 0) {
      const tags = instancedGeometry(quad, labels, counts.labels);
      // Under every tag, a shadow that dims the light behind it; then the tag itself. Tags are not reflected.
      const halo = shader({ vertexShader: LABEL_VERTEX, fragmentShader: LABEL_HALO_FRAGMENT, blending: THREE.NormalBlending });
      mount(new THREE.Mesh(tags, halo.material), 8);
      const glyphs = shader({
        vertexShader: LABEL_VERTEX,
        fragmentShader: LABEL_FRAGMENT,
        uniforms: { uAtlas: { value: context.atlas.texture } },
      });
      mount(new THREE.Mesh(tags, glyphs.material), 9);
    }
    return { root, reflection: context.lite ? undefined : reflection };
  }

  function update(frame: ExhibitFrame) {
    uniforms.uStory.value = frame.story;
    uniforms.uTime.value = frame.time;
    uniforms.uFlow.value = frame.flow;
    uniforms.uLevel.value = frame.level;
    uniforms.uPixelRatio.value = frame.pixelRatio;
    uniforms.uResolution.value.set(frame.width * frame.pixelRatio, frame.height * frame.pixelRatio);
    uniforms.uGuard.value.copy(frame.guard);
    uniforms.uGuardSoft.value = frame.guardSoft;
  }

  function dispose() {
    const geometries = new Set<THREE.BufferGeometry>([quad]);
    const materials = new Set<THREE.Material>();
    for (const group of [root, reflection]) {
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.LineSegments)) return;
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
      });
    }
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }

  return { uniforms, quad, sprite, arc, ribbon, label, shader, mount, mountMesh, build, update, dispose };
}

export type LightKit = ReturnType<typeof createLightKit>;
