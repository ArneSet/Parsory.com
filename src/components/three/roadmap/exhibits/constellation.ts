import * as THREE from "three";
import { KIT_COMMON, SPRITE, SPRITE_FRAGMENT, SPRITE_VARYINGS } from "@/components/three/shaders/expeditionKit";
import { createLightKit, type Vec3 } from "../lightKit";
import { deg, polar, TAU, tone } from "./shared";
import type { ExhibitFactory } from "./types";

/*
 * v2.0, Business & Agency Infrastructure: one workspace holding a whole
 * constellation of client surfaces, every one on its own orbit, all of them
 * turning in step.
 *
 *   1 Workspaces   twenty-seven surfaces settle onto three orbits around the
 *                  workspace: 25+ domains
 *   2 Team keys    a governance ring closes around it, with a key per role
 *   3 Reports      white-label reports leave the workspace, their brand slot
 *                  left empty for the agency's own
 *   4 EU regions   the same surfaces redistribute across three regional
 *                  clusters, which stay linked and in step
 *
 * The surfaces are one instanced draw: each quad computes its own place on
 * its orbit, and the move to the regional clusters is scrubbed by the scroll.
 */

const ORBITS = [
  { radius: 1.12, tiltX: 1.05, tiltZ: 0.35, surfaces: 7 },
  { radius: 1.86, tiltX: -0.92, tiltZ: -0.3, surfaces: 9 },
  { radius: 2.58, tiltX: 1.18, tiltZ: -0.12, surfaces: 11 },
] as const;
const CLUSTERS = [
  { hub: [-1.85, -1.05, 0], tiltX: 1.0, tiltZ: 0.4 },
  { hub: [1.85, -1.05, 0], tiltX: -0.9, tiltZ: -0.4 },
  { hub: [0, 1.58, 0], tiltX: 1.1, tiltZ: 0 },
] as const;
const CLUSTER_RADIUS = 0.98;
/** Story time at which the workspace spreads across the regions. */
const SPLIT_AT = 3.05;
/** Orbit angle per unit of flow: every surface shares it, which is what keeps them in step. */
const TURN = 0.16;
const ROLE_KEYS = 5;

/** Places each surface on its orbit; hands the tile shape to the kit's sprite fragment shader. */
const SURFACE_VERTEX = /* glsl */ `
  attribute vec4 iOrbit;
  attribute vec4 iCluster;
  attribute vec3 iHub;
  attribute vec3 iTint;
  attribute vec4 iWhen;
  attribute vec4 iLook;

  uniform float uSplit;
  uniform float uTurn;

  ${KIT_COMMON}
  ${SPRITE_VARYINGS}

  // A point on an orbit of (radius, phase, tilt about x, then turn about z).
  vec3 orbit(vec4 ring, float angle) {
    vec2 flatPoint = vec2(cos(angle), sin(angle)) * ring.x;
    vec3 tilted = vec3(flatPoint.x, flatPoint.y * cos(ring.z), flatPoint.y * sin(ring.z));
    float c = cos(ring.w);
    float s = sin(ring.w);
    return vec3(tilted.x * c - tilted.y * s, tilted.x * s + tilted.y * c, tilted.z);
  }

  void main() {
    float shown = reveal(iWhen);
    float split = easeInOut(since(uSplit, 0.85));
    float angle = uFlow * uTurn;
    vec3 centre = mix(orbit(iOrbit, iOrbit.y + angle), iHub + orbit(iCluster, iCluster.y + angle * 1.5), split);
    vec4 mv = modelViewMatrix * vec4(centre, 1.0);
    mv.xy += position.xy * iLook.zw * mix(0.7, 1.0, easeOut(max(shown, uLive)));
    vec4 world = modelMatrix * vec4(centre, 1.0);

    vP = position.xy;
    vShape = iLook.x;
    vSeed = iLook.y;
    vAspect = iLook.z / max(iLook.w, 1e-4);
    vTint = iTint;
    vShown = shown;
    // The surface reports in (its pip turns mint) shortly after it settles.
    vAux = vec4(iWhen.x + 0.15, 0.0, 0.0, 0.0);
    vFade = passFade(-mv.z) * mirrorFade(world.y) * uLevel * kept(iWhen);
    gl_Position = projectionMatrix * mv;
  }
`;

export const createConstellation: ExhibitFactory = (context) => {
  const kit = createLightKit(context);
  const { accent } = context;
  const pale = tone(accent, 0.45);
  const dim = tone(accent, 0.3, 0.5);
  const total = ORBITS.reduce((sum, orbit) => sum + orbit.surfaces, 0);
  const perCluster = Math.ceil(total / CLUSTERS.length);

  /* The workspace at the centre. */
  kit.sprite({ at: [0, 0, 0], size: 0.62, shape: SPRITE.kernel, when: -0.85, aux: [0.2], facing: "camera" });
  kit.arc({ radius: 0.44, width: 0.012, when: -0.8, span: 0.5, glow: 0.6 });

  /* 1. The surfaces, on three orbits. */
  const columns = { iOrbit: [] as number[], iCluster: [] as number[], iHub: [] as number[], iTint: [] as number[], iWhen: [] as number[], iLook: [] as number[] };
  let surface = 0;
  ORBITS.forEach((orbit, ring) => {
    kit.arc({
      radius: orbit.radius,
      tilt: [orbit.tiltX, 0, orbit.tiltZ],
      tiltOrder: "ZXY",
      tint: dim,
      when: ring * 0.2,
      span: 0.5,
      gone: SPLIT_AT,
      goneSpan: 0.6,
      glow: 0.2,
    });
    for (let slot = 0; slot < orbit.surfaces; slot++) {
      const cluster = CLUSTERS[surface % CLUSTERS.length] ?? CLUSTERS[0];
      const place = Math.floor(surface / CLUSTERS.length);
      const tint = surface % 4 === 0 ? pale : accent;
      columns.iOrbit.push(orbit.radius, (slot / orbit.surfaces) * TAU, orbit.tiltX, orbit.tiltZ);
      columns.iCluster.push(CLUSTER_RADIUS, (place / perCluster) * TAU, cluster.tiltX, cluster.tiltZ);
      columns.iHub.push(...cluster.hub);
      columns.iTint.push(tint.r, tint.g, tint.b);
      columns.iWhen.push(0.04 + ring * 0.2 + slot * 0.022, 0.3, 1e4, 0.4);
      columns.iLook.push(SPRITE.tile, (surface * 0.618) % 1, 0.2, 0.135);
      surface++;
    }
  });
  const surfaces = new THREE.InstancedBufferGeometry();
  surfaces.setIndex(kit.quad.getIndex());
  surfaces.setAttribute("position", kit.quad.getAttribute("position"));
  for (const [name, size] of [["iOrbit", 4], ["iCluster", 4], ["iHub", 3], ["iTint", 3], ["iWhen", 4], ["iLook", 4]] as const) {
    surfaces.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(columns[name]), size));
  }
  surfaces.instanceCount = total;
  kit.mountMesh(
    surfaces,
    kit.shader({
      vertexShader: SURFACE_VERTEX,
      fragmentShader: SPRITE_FRAGMENT,
      uniforms: { uSplit: { value: SPLIT_AT }, uTurn: { value: TURN } },
    }),
    4,
  );
  // Below the orbits and below the horizon that crosses the workspace.
  kit.label({ text: "25+ domains", at: [0, -1.46, 0.4], size: 0.12, when: 0.45, tint: pale, brightness: 1, major: true });

  /* 2. Governance: one ring around everything, one key per role. */
  kit.arc({ radius: 3.05, dashes: 72, duty: 0.55, spin: 0.05, when: 1.0, span: 0.7, glow: 0.2 });
  for (let key = 0; key < ROLE_KEYS; key++) {
    const angle = deg(205 + (key * 130) / (ROLE_KEYS - 1));
    kit.ribbon({ from: polar(angle, 2.86), to: polar(angle, 0.5), tint: dim, dashes: 16, width: 1.4, when: 1.25 + key * 0.07, span: 0.4 });
    kit.sprite({ at: polar(angle, 3.05, 0.1), size: 0.15, shape: SPRITE.key, tint: pale, when: 1.15 + key * 0.07, span: 0.35 });
  }
  kit.label({ text: "role-scoped team keys", at: [0, -3.5, 0.1], size: 0.11, when: 1.4, major: true });

  /* 3. White-label reports leave the workspace. */
  [62, 90, 118].forEach((angle, index) => {
    const at = polar(deg(angle), 3.14, 0.4);
    kit.ribbon({ from: polar(deg(angle), 0.5), to: [at[0], at[1] - 0.34, at[2]], tint: pale, width: 1.6, packets: 1.5, speed: 0.5, when: 2.05 + index * 0.1, span: 0.4 });
    kit.sprite({ at, size: [0.24, 0.31], shape: SPRITE.report, tint: pale, when: 2.3 + index * 0.1, span: 0.4 });
  });
  kit.label({ text: "white-label reports", at: [0, 3.66, 0.4], size: 0.11, when: 2.4, major: true });

  /* 4. The regions: three clusters, linked, still in step. */
  CLUSTERS.forEach((cluster, index) => {
    const hub: Vec3 = cluster.hub;
    const next: Vec3 = (CLUSTERS[(index + 1) % CLUSTERS.length] ?? cluster).hub;
    kit.arc({ at: hub, radius: CLUSTER_RADIUS, tilt: [cluster.tiltX, 0, cluster.tiltZ], tiltOrder: "ZXY", tint: dim, when: SPLIT_AT + 0.3, span: 0.5, glow: 0.2 });
    kit.sprite({ at: hub, size: 0.13, shape: SPRITE.node, tint: pale, when: SPLIT_AT + 0.2, span: 0.3, aux: [-100, 0.4], facing: "camera" });
    // Links bow away from the workspace, so the axis the camera leaves by stays clear.
    const middle: Vec3 = [(hub[0] + next[0]) / 2, (hub[1] + next[1]) / 2, 0];
    kit.ribbon({ from: hub, to: next, bow: [middle[0] * 0.55, middle[1] * 0.55, 0.5], packets: 2.5, speed: 0.4, when: SPLIT_AT + 0.4 + index * 0.06, span: 0.35 });
  });
  kit.label({ text: "EU multi-region", at: [0, -1.86, 0.3], size: 0.115, tint: pale, when: SPLIT_AT + 0.35, brightness: 1, major: true });

  const { root, reflection } = kit.build();
  return { root, reflection, radius: 3.8, update: kit.update, dispose: kit.dispose };
};
