import {
  EXPEDITION_FINISH, EXPEDITION_PALETTE, KIT_COMMON, KIT_GUARD, KIT_SDF, SPRITE,
} from "@/components/three/shaders/expeditionKit";
import { createLightKit, type Vec3 } from "../lightKit";
import { deg, MINT, MIST, polar, tone } from "./shared";
import type { ExhibitFactory } from "./types";

/*
 * v2.5, the Action & Permission Layer: an iris gate between the agents and
 * your backend. Read-only until it opens.
 *
 *   1 Actions       five callable actions line up before the gate, each one
 *                   validated against its schema
 *   2 Permissions   three lock rings turn until their keyways line up
 *                   (scope, signature, approval); only then does the iris
 *                   open
 *   3 Live state    requests and responses stream through the open gate, in
 *                   both directions, between the agents out front and the
 *                   OpenAPI, GraphQL and webhook sources behind it
 *
 * The camera leaves through the open iris.
 */

const RIM = 1.9;
const BLADES = 8;
/** Apothem of the open aperture: wide enough to show the backend behind the gate, and to fly through. */
const OPEN = 1.46;
/** Story time at which the last lock is turning home and the iris starts to open. */
const OPEN_AT = 1.74;

const IRIS_VERTEX = /* glsl */ `
  uniform float uReach;

  ${KIT_COMMON}

  varying vec2 vP;
  varying float vFade;

  void main() {
    vec3 local = vec3(position.xy * uReach, 0.0);
    vec4 mv = modelViewMatrix * vec4(local, 1.0);
    vec4 world = modelMatrix * vec4(local, 1.0);
    vP = local.xy;
    vFade = passFade(-mv.z) * mirrorFade(world.y) * uLevel;
    gl_Position = projectionMatrix * mv;
  }
`;

const IRIS_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uAccentAlt;
  uniform float uReach;

  ${KIT_COMMON}
  ${KIT_GUARD}
  ${EXPEDITION_PALETTE}
  ${KIT_SDF}

  varying vec2 vP;
  varying float vFade;

  const float RIM = ${RIM.toFixed(3)};
  const float SECTOR = TAU / ${BLADES.toFixed(1)};

  void main() {
    float r = length(vP);
    float px = max(fwidth(vP.x) + fwidth(vP.y), 1e-4) * 0.7;
    if (r > uReach) discard;
    float arrived = since(-0.9, 0.5);
    float open = max(easeInOut(since(${OPEN_AT.toFixed(3)}, 0.5)), uLive);

    // The aperture is a polygon whose apothem grows as the blades swivel apart.
    float apothem = mix(0.075, ${OPEN.toFixed(3)}, open);
    float swivel = open * 0.75 - 0.25;
    float around = mod(atan(vP.y, vP.x) - swivel + SECTOR * 0.5, SECTOR) - SECTOR * 0.5;
    float lip = r * cos(around) - apothem;
    float withinRim = solid(r - RIM, px);
    float blades = solid(-lip, px) * withinRim;

    // Each blade's edge runs on from the lip out to the rim.
    float seams = 0.0;
    float corner = apothem * tan(SECTOR * 0.5);
    for (int blade = 0; blade < ${BLADES}; blade++) {
      float turn = swivel + float(blade) * SECTOR;
      vec2 normal = vec2(cos(turn), sin(turn));
      seams += hair(dot(vP, normal) - apothem, px) * step(corner, dot(vP, vec2(-normal.y, normal.x)));
    }
    seams *= withinRim;

    vec3 metal = mix(uAccent, MIST, 0.2);
    // Brushed blades, their seams, the lip of the aperture and the rim that holds them.
    float brushed = 0.6 + 0.4 * sin(r * 46.0);
    vec3 color = uAccent * blades * (0.038 + 0.02 * brushed);
    color += metal * seams * 0.42;
    color += mix(uAccent, MIST, 0.5) * hair(lip, px) * withinRim * (0.75 + 0.5 * open);
    color += metal * (hair(r - RIM, px) + hair(r - RIM - 0.1, px) * 0.4);
    float haloFade = 1.0 - smoothstep(mix(RIM, uReach, 0.3), mix(RIM, uReach, 0.96), r);
    color += uAccent * exp(-max(r - RIM, 0.0) * 6.0) * (1.0 - withinRim) * 0.14 * haloFade;
    // Closed, a glint waits in the keyhole. Open, the backend's light comes through.
    color += mix(uAccentAlt, MIST, 0.4) * exp(-r * r * 26.0) * (1.0 - open) * 0.9;
    color += mix(uAccent, uAccentAlt, 0.5) * solid(lip, px) * exp(-r * 1.3) * 0.085 * open * haloFade;

    gl_FragColor = vec4(color * arrived * vFade * guard(), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

const ACTIONS = ["availability", "booking", "lead", "support", "checkout"] as const;
const LOCKS = [
  { text: "OAuth 2.1 scope", radius: 2.14, turn: 2.2 },
  { text: "signed request", radius: 2.32, turn: -1.7 },
  { text: "human approval", radius: 2.5, turn: 2.9 },
] as const;
const AGENTS: readonly Vec3[] = [[-2.85, 1.3, 1.9], [2.85, 1.3, 1.9]];
/*
 * The backend stands behind the gate and is read through the open aperture.
 * The camera drifts while it plays, so the far plane slides behind the near
 * one: each source and the tag under it keep well inside the opening.
 */
const SOURCES = [
  { text: "OpenAPI", at: [-0.8, 0.14, -2.3] },
  { text: "GraphQL", at: [0, -1.0, -2.3] },
  { text: "webhook", at: [0.8, 0.14, -2.3] },
] as const;

export const createPermissionGate: ExhibitFactory = (context) => {
  const kit = createLightKit(context);
  const { accent, accentAlt } = context;
  const pale = tone(accent, 0.45);
  const dim = tone(accent, 0.25, 0.55);

  kit.mountMesh(
    kit.quad,
    kit.shader({
      vertexShader: IRIS_VERTEX,
      fragmentShader: IRIS_FRAGMENT,
      uniforms: { uAccent: { value: accent }, uAccentAlt: { value: accentAlt }, uReach: { value: RIM + 0.5 } },
    }),
    0,
  );

  /* 1. Actions: each one callable, each one validated against its schema. */
  ACTIONS.forEach((text, index) => {
    const angle = deg(214 + index * 28);
    const start = 0.04 + index * 0.08;
    // The tag at the foot stands inside the floor plate's ring, not on its far edge.
    const reach = Math.abs(Math.cos(angle)) < 0.1 ? 3.5 : 3.36;
    kit.sprite({ at: polar(angle, 2.96, 0.3), size: 0.17, shape: SPRITE.braces, tint: pale, when: start, span: 0.35, aux: [start + 0.3] });
    kit.ribbon({ from: polar(angle, 2.76, 0.3), to: polar(angle, RIM + 0.04), tint: dim, dashes: 7, width: 1.6, packets: 1, speed: 0.5, when: start + 0.2, span: 0.3 });
    kit.label({ text, at: polar(angle, reach, 0.3), size: 0.105, when: start + 0.15, span: 0.4, major: index === 2 });
  });

  /* 2. Permissions: three locks whose keyways the scroll itself lines up. */
  LOCKS.forEach((lock, index) => {
    const start = 1.04 + index * 0.16;
    const y = 3.26 - index * 0.24;
    // A ring with a keyway: it arrives turned away and rotates home over its window.
    kit.arc({ radius: lock.radius, from: deg(113), sweep: deg(314), turn: [lock.turn, start, 0.4], tint: index === 1 ? accentAlt : accent, when: -0.7 + index * 0.08, span: 0.5, glow: 0.35 });
    // Each lock is ticked off by name. The stacked layout has room for one name, so it shows one tick.
    if (context.stacked && index > 0) return;
    kit.sprite({ at: [0.3, y, 0.2], size: 0.07, shape: SPRITE.check, tint: MINT, when: start + 0.36, span: 0.2, facing: "camera" });
    kit.label({ text: lock.text, at: [0.46, y, 0.2], align: "left", size: 0.105, when: start + 0.2, span: 0.4, major: index === 0 });
  });
  // The request drops through the aligned keyways.
  kit.ribbon({ from: [0, 2.66, 0.1], to: [0, RIM + 0.02, 0.1], tint: MIST, width: 2, packets: 2, speed: 0.9, when: 1.72, span: 0.2 });

  /* 3. Live state: requests go in, responses come out, through the open gate. */
  const requests = tone(accent, 0.1);
  const responses = tone(accentAlt, 0.1);
  AGENTS.forEach((agent, index) => {
    const side = index === 0 ? -1 : 1;
    const source = (SOURCES[index === 0 ? 0 : 2] ?? SOURCES[1]).at;
    const start = 2.12 + index * 0.12;
    kit.sprite({ at: agent, size: 0.15, shape: SPRITE.node, tint: MIST, when: start - 0.05, span: 0.3, aux: [-100, 0.6], facing: "camera" });
    kit.label({ text: "agent", at: [agent[0], agent[1] + 0.36, agent[2]], size: 0.105, when: start, major: index === 0 });
    kit.ribbon({ from: agent, to: source, via: [side * 0.12, 0.16, 0.2], tint: requests, packets: 3, speed: 0.6, when: start, span: 0.45 });
    kit.ribbon({ from: SOURCES[1].at, to: agent, via: [side * 0.2, -0.16, 0.1], tint: responses, packets: 3, speed: 0.6, when: start + 0.22, span: 0.45 });
  });
  SOURCES.forEach((source, index) => {
    const [x, y, z] = source.at;
    kit.sprite({ at: source.at, size: 0.14, shape: SPRITE.node, tint: pale, when: 2.1 + index * 0.1, span: 0.4, aux: [-100, 0.6], facing: "camera" });
    kit.label({ text: source.text, at: [x, y - 0.32, z], size: 0.1, when: 2.2 + index * 0.1, major: index === 1 });
  });
  // What the sources keep current, ticking over in the top of the opening, above the streams.
  kit.sprite({ at: [0, 0.94, -2.3], size: [0.8, 0.06], shape: SPRITE.ticks, tint: responses, when: 2.4, span: 0.3, aux: [2.5, 28, 0.4], facing: "camera" });
  kit.label({ text: "price · stock · seats", at: [0, 1.22, -2.3], size: 0.095, when: 2.45, brightness: 0.7 });

  const { root, reflection } = kit.build();
  return { root, reflection, radius: 3.75, update: kit.update, dispose: kit.dispose };
};
