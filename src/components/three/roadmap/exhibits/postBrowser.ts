import * as THREE from "three";
import {
  EXPEDITION_FINISH, EXPEDITION_PALETTE, KIT_COMMON, KIT_GUARD, KIT_SDF, SPRITE,
} from "@/components/three/shaders/expeditionKit";
import { createLightKit, type Vec3 } from "../lightKit";
import { MINT, MIST, tone } from "./shared";
import type { ExhibitFactory } from "./types";

/*
 * v3.0, the Post-Browser Era & Agentic Commerce Bridge: the last thing
 * standing on the road is a browser window, flat and legacy, and it does not
 * survive the approach.
 *
 *   approach   a 2D browser window: chrome, address bar, a page of blocks
 *   prelude    the chrome burns away from the centre outward and drifts off
 *              as dust toward the horizon; the page's own blocks lift out of
 *              the plane and settle in space as refractive surfaces
 *   1 Commerce an agent and a merchant reach across the space between them;
 *              three descriptor rings (x402, UCP, ACP) turn until they lock,
 *              and the transaction resolves as verified
 *   2 Ambient  the surfaces answer to glasses, voice and ambient OS alike,
 *              and intent ripples out across the plain
 *   beyond     past the plane the road is dark for a moment; then, on the
 *              exit's clock, surfaces light up beside it one after another,
 *              on toward the horizon: the avenue continues past anything
 *              this roadmap names
 *
 * Every transition above is a function of the story clock, so it plays,
 * holds and rewinds with the scroll. No texture, no model: one quad of
 * chrome, one instanced draw of surfaces, one of dust.
 */

/** Half-size of the browser window, on the exhibit's own plane. */
const WINDOW = { x: 2.6, y: 1.7, toolbar: 1.3 } as const;
/** Story times: the chrome starts to burn and the blocks start to lift, and how long each takes. */
const DISSOLVE = { at: -0.52, span: 0.5 } as const;
const LIFT = { at: -0.5, span: 0.46 } as const;
/** Where the transaction resolves: on the axis the camera leaves by, a little in front of the plane. */
const JUNCTION: Vec3 = [0, 0, 0.45];
/**
 * Surfaces further down the road, left then right: the avenue the exit travels. One height and one spacing,
 * so from the road each side reads as a single receding line, and each surface stands clear of the next
 * until the haze has taken it.
 */
const AVENUE = { panes: 16, from: -12, step: 5, reach: 5, height: -2.3 } as const;
/** Shares of the exit: when the first surface of the avenue lights up, the delay to each next one, and how long one takes. */
const IGNITE = { at: 0.01, step: 0.012, span: 0.08 } as const;

interface Surface {
  kind: number;
  /** The block it starts as on the page: centre and half-size. */
  home: readonly [number, number, number, number];
  /** Where it floats, and its half-size, yaw and pitch there. */
  at: Vec3;
  shape: readonly [number, number, number, number];
}

/*
 * Kinds: 0 product, 1 answer with citations, 2 action chip, 3 card. They
 * settle in a ring around the axis, so the space where the transaction
 * resolves (and through which the camera leaves) stays clear.
 */
const SURFACES: readonly Surface[] = [
  { kind: 0, home: [1.35, 0.3, 0.95, 0.62], at: [-2.35, 1.05, 0.7], shape: [0.98, 0.64, 0.42, -0.04] },
  { kind: 1, home: [-1.3, 0.38, 1.05, 0.5], at: [2.35, 1.3, 0.3], shape: [1.0, 0.5, -0.4, -0.05] },
  { kind: 2, home: [-1.95, -0.44, 0.4, 0.12], at: [2.5, 0.12, 1.1], shape: [0.5, 0.145, -0.3, 0] },
  { kind: 3, home: [-1.62, -1.14, 0.74, 0.36], at: [-2.55, -0.7, -0.3], shape: [0.74, 0.4, 0.5, 0.05] },
  { kind: 3, home: [0, -1.14, 0.74, 0.36], at: [0, 2.45, -0.9], shape: [0.8, 0.38, 0, 0.3] },
  { kind: 3, home: [1.62, -1.14, 0.74, 0.36], at: [2.15, -1.55, -0.2], shape: [0.74, 0.4, -0.5, 0.05] },
];

/* The browser's chrome, as outlines: [kind, ...numbers]. b = rounded box, s = segment, c = circle. */
type Stroke =
  | readonly ["b", number, number, number, number, number]
  | readonly ["s", number, number, number, number]
  | readonly ["c", number, number, number];
const CHROME: readonly Stroke[] = [
  ["b", 0, 0, WINDOW.x, WINDOW.y, 0.12],
  ["s", -WINDOW.x, WINDOW.toolbar, WINDOW.x, WINDOW.toolbar],
  ["c", -2.3, 1.5, 0.045],
  ["c", -2.12, 1.5, 0.045],
  ["c", -1.94, 1.5, 0.045],
  ["b", -1.22, 1.5, 0.42, 0.11, 0.06],
  ["b", 0.78, 1.5, 1.28, 0.1, 0.1],
  ["s", -2.3, 1.04, -1.86, 1.04],
  ["s", 1.18, 1.04, 1.5, 1.04],
  ["s", 1.64, 1.04, 1.96, 1.04],
  ["s", 2.1, 1.04, 2.4, 1.04],
];

const f = (value: number) => value.toFixed(3);
const CHROME_SDF = CHROME.map((stroke) => {
  if (stroke[0] === "b") return `d = min(d, abs(sdBox(p - vec2(${f(stroke[1])}, ${f(stroke[2])}), vec2(${f(stroke[3])}, ${f(stroke[4])}), ${f(stroke[5])})));`;
  if (stroke[0] === "s") return `d = min(d, sdSeg(p, vec2(${f(stroke[1])}, ${f(stroke[2])}), vec2(${f(stroke[3])}, ${f(stroke[4])})));`;
  return `d = min(d, abs(length(p - vec2(${f(stroke[1])}, ${f(stroke[2])})) - ${f(stroke[3])}));`;
}).join("\n    ");

/** Shared by the chrome and its dust: where the burn front stands, from the story clock. */
const BURN = /* glsl */ `
  const float DISSOLVE_AT = ${f(DISSOLVE.at)};
  const float DISSOLVE_SPAN = ${f(DISSOLVE.span)};
  // The hole burns from the centre outward: its radius at a given share of the dissolve.
  float burnFront(float share) { return share * 4.6 - 0.6; }
`;

const PLANE_VERTEX = /* glsl */ `
  uniform vec2 uHalf;

  ${KIT_COMMON}
  ${BURN}

  varying vec2 vP;
  varying float vFade;

  void main() {
    // Once the browser chrome has completely burned away, collapse the quad so zero fragments shade.
    if (uLevel < 0.002 || uStory > DISSOLVE_AT + DISSOLVE_SPAN + 0.35) {
      vP = vec2(0.0);
      vFade = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec3 local = vec3(position.xy * uHalf, 0.0);
    vec4 mv = modelViewMatrix * vec4(local, 1.0);
    vec4 world = modelMatrix * vec4(local, 1.0);
    vP = local.xy;
    vFade = passFade(-mv.z) * mirrorFade(world.y) * uLevel;
    gl_Position = projectionMatrix * mv;
  }
`;

const CHROME_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uAccentAlt;

  ${KIT_COMMON}
  ${KIT_GUARD}
  ${EXPEDITION_PALETTE}
  ${KIT_SDF}
  ${BURN}

  varying vec2 vP;
  varying float vFade;

  float sdChrome(vec2 p) {
    float d = 1e3;
    ${CHROME_SDF}
    return d;
  }

  float valueNoise(vec2 p) {
    vec2 cell = floor(p);
    vec2 w = fract(p);
    w = w * w * (3.0 - 2.0 * w);
    float a = hash11(dot(cell, vec2(1.0, 57.0)));
    float b = hash11(dot(cell + vec2(1.0, 0.0), vec2(1.0, 57.0)));
    float c = hash11(dot(cell + vec2(0.0, 1.0), vec2(1.0, 57.0)));
    float e = hash11(dot(cell + vec2(1.0, 1.0), vec2(1.0, 57.0)));
    return mix(mix(a, b, w.x), mix(c, e, w.x), w.y);
  }

  void main() {
    float aa = max(fwidth(vP.x), fwidth(vP.y)) + 1e-5;
    float lines = hair(sdChrome(vP), aa);
    float sheet = solid(sdBox(vP, vec2(${f(WINDOW.x)}, ${f(WINDOW.y)}), 0.12), aa);

    // How far this fragment still is from the burn front (positive: intact).
    float share = since(DISSOLVE_AT, DISSOLVE_SPAN);
    float ahead = length(vP) + valueNoise(vP * 2.4) * 0.9 - burnFront(share);
    float intact = smoothstep(0.0, 0.25, ahead);
    float ember = exp(-pow(ahead / 0.14, 2.0)) * step(0.001, share);

    // Legacy and flat: cool, even hairlines on a sheet that is barely there. Then the edge of the burn.
    vec3 color = MIST * (lines * 0.55 + sheet * 0.014) * intact;
    color += mix(uAccent, uAccentAlt, 0.5) * ember * (lines * 1.7 + sheet * 0.06);

    gl_FragColor = vec4(color * since(-0.97, 0.35) * vFade * guard(), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/** The chrome's dust: each mote leaves its place on an outline as the burn front passes it. */
const DUST_VERTEX = /* glsl */ `
  attribute vec3 aSeed;

  uniform float uScale;

  ${KIT_COMMON}
  ${BURN}

  varying float vFade;
  varying float vAge;

  void main() {
    float share = (length(position.xy) + aSeed.x * 0.9 + 0.6) / 4.6;
    float age = max(uStory - (DISSOLVE_AT + share * DISSOLVE_SPAN), 0.0);
    vec2 outward = normalize(position.xy + vec2(1e-4));
    vec3 p = vec3(position.xy, 0.0);
    p.xy += outward * age * (0.9 + aSeed.y * 1.6);
    p.xy += vec2(sin(age * 3.0 + aSeed.z * 40.0), cos(age * 2.3 + aSeed.y * 31.0)) * 0.25 * age;
    // A breath toward the eye, then away down the road and up into the air.
    p.z += age * (0.6 + aSeed.z) * 1.2 - age * age * 5.0;
    p.y += age * age * 0.5;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float depth = max(-mv.z, 0.5);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uScale * (0.6 + aSeed.y) / depth, 1.0, 4.5);
    vAge = age;
    vFade = smoothstep(0.0, 0.05, age) * (1.0 - smoothstep(0.5, 1.9, age)) * passFade(depth) * uLevel;
    if (vFade < 0.002) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
    }
  }
`;

const DUST_FRAGMENT = /* glsl */ `
  uniform vec3 uAccentAlt;

  ${KIT_COMMON}
  ${KIT_GUARD}
  ${EXPEDITION_PALETTE}

  varying float vFade;
  varying float vAge;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float disc = exp(-dot(c, c) * 16.0);
    gl_FragColor = vec4(mix(MIST, uAccentAlt, smoothstep(0.0, 0.5, vAge)) * disc * vFade * 0.8 * guard(), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/*
 * The surfaces. A block of the page and the pane it becomes are the same
 * quad: `lift` takes it from its place on the browser's plane to its place
 * in space, and from a flat outline to glass.
 */
const SURFACE_VERTEX = /* glsl */ `
  attribute vec4 iHome;
  attribute vec3 iTarget;
  attribute vec4 iShape;
  attribute vec4 iMeta;
  attribute vec4 iWhen;

  uniform float uEyeZ;
  uniform float uExit;

  ${KIT_COMMON}

  varying vec2 vP;
  varying float vAspect;
  varying float vLift;
  varying float vKind;
  varying float vSeed;
  varying float vShown;
  varying float vFade;
  varying vec2 vEye;

  const float AVENUE_SPAN = ${f(AVENUE.panes * AVENUE.step)};
  const float AVENUE_LEAD = ${f(AVENUE.from + AVENUE.step * 0.5)};

  void main() {
    // iMeta = (kind, delay, seed, 1 for a surface that was never part of the page). The delay is on a page
    // block's lift; for a surface of the avenue it is the moment of the exit at which it lights up.
    float free = iMeta.w;
    float shown = mix(since(-0.97, 0.35), smoothstep(iMeta.y, iMeta.y + ${f(IGNITE.span)}, uExit), free);
    float keptNow = kept(iWhen);
    if (shown < 0.001 || uLevel * keptNow < 0.002) {
      vP = vec2(0.0);
      vAspect = 1.0;
      vLift = 0.0;
      vKind = 0.0;
      vSeed = 0.0;
      vShown = 0.0;
      vFade = 0.0;
      vEye = vec2(0.0);
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float lift = max(easeInOut(since(${f(LIFT.at)} + iMeta.y, ${f(LIFT.span)})), free);
    vec2 size = mix(iHome.zw, iShape.xy, lift);
    vec3 target = iTarget;
    // The avenue has no end: once the eye is among its surfaces, each one it passes takes its place again far ahead.
    float lead = min(uEyeZ, AVENUE_LEAD);
    target.z = mix(target.z, lead - mod(lead - iTarget.z, AVENUE_SPAN), free);
    vec3 centre = mix(vec3(iHome.xy, 0.0), target, lift);
    // It leaves the plane on an arc toward the eye, and never quite stops floating.
    centre.z += sin(lift * 3.14159265) * 0.8 * (1.0 - free);
    centre.y += sin(uTime * 0.5 + iMeta.z * TAU) * 0.035 * lift;

    float pitch = iShape.w * lift;
    float yaw = iShape.z * lift;
    vec3 corner = vec3(position.xy * size, 0.0);
    corner = vec3(corner.x, corner.y * cos(pitch), corner.y * sin(pitch));
    corner = vec3(corner.x * cos(yaw) + corner.z * sin(yaw), corner.y, corner.z * cos(yaw) - corner.x * sin(yaw));

    vec4 mv = modelViewMatrix * vec4(centre + corner, 1.0);
    vec4 mvCentre = modelViewMatrix * vec4(centre, 1.0);
    vec4 world = modelMatrix * vec4(centre + corner, 1.0);
    float depth = max(-mv.z, 0.0);
    // Far surfaces come out of the haze: only the nearest rows are ever distinct, and the next is always arriving.
    float haze = mix(exp(-pow(depth * 0.021, 2.0)), exp(-pow(depth * 0.034, 2.0)), free);

    vP = position.xy;
    vAspect = size.x / max(size.y, 1e-4);
    vLift = lift;
    vKind = iMeta.x;
    vSeed = iMeta.z;
    vEye = mvCentre.xy / max(-mvCentre.z, 0.5);
    vShown = shown;
    vFade = passFade(depth) * mirrorFade(world.y) * uLevel * keptNow * haze;
    gl_Position = projectionMatrix * mv;
  }
`;

const SURFACE_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uAccentAlt;

  ${KIT_COMMON}
  ${KIT_GUARD}
  ${EXPEDITION_PALETTE}
  ${KIT_SDF}

  varying vec2 vP;
  varying float vAspect;
  varying float vLift;
  varying float vKind;
  varying float vSeed;
  varying float vShown;
  varying float vFade;
  varying vec2 vEye;

  float gridLines(vec2 g) {
    vec2 d = max(fwidth(g), vec2(1e-4));
    vec2 dist = abs(fract(g - 0.5) - 0.5) / d;
    return (1.0 - min(min(dist.x, dist.y), 1.0)) * (1.0 - smoothstep(0.22, 0.7, max(d.x, d.y)));
  }
  // A text line from x0 to x1, and a filled pill.
  float row(vec2 p, float y, float x0, float x1, float aa) {
    return hair(p.y - y, aa) * step(x0, p.x) * step(p.x, x1);
  }
  float pill(vec2 p, vec2 centre, vec2 size, float aa) {
    return solid(sdBox(p - centre, size, min(size.x, size.y)), aa);
  }

  void main() {
    vec2 p = vec2(vP.x * vAspect, vP.y);
    vec2 box = vec2(vAspect, 1.0) * 0.95;
    float aa = max(fwidth(p.x), fwidth(p.y)) + 1e-5;
    int kind = int(vKind + 0.5);
    float lift = vLift;
    float d = sdBox(p, box, kind == 2 ? 0.94 : mix(0.06, 0.2, lift));
    float inside = solid(d, aa);

    // The rim: one cool hairline on the page; in space it disperses, and gains the thickness of glass.
    float edge = d + aa;
    vec3 fringe = vec3(hair(edge - aa * 1.2 * lift, aa), hair(edge, aa), hair(edge + aa * 1.2 * lift, aa));
    vec3 ink = mix(MIST * 0.5, mix(MIST, uAccentAlt, 0.3), lift);
    vec3 color = fringe * ink * (0.75 + 0.35 * lift);
    color += MIST * hair(d + 0.085, aa) * inside * 0.1 * lift;

    // The body: the plain behind it, displaced and split per channel, and a faint warm fill.
    vec2 g = (p + vEye * 1.4) * 2.6 + vSeed * 7.0;
    #ifdef LITE_ROOM
      vec3 refracted = vec3(gridLines(g));
    #else
      vec3 refracted = vec3(gridLines(g + p * 0.05), gridLines(g), gridLines(g - p * 0.05));
    #endif
    color += refracted * mix(uAccent, MIST, 0.45) * 0.07 * lift * inside;
    color += mix(MIST * 0.02, uAccent * 0.045, lift) * inside * (0.6 + 0.4 * smoothstep(-1.0, 1.0, p.y));

    // What it says: content lines, one warm action, and what has been verified.
    float lines = 0.0;
    float action = 0.0;
    float verified = 0.0;
    if (kind == 0) {
      // A product: its picture, its name, its price, the action.
      lines += hair(sdBox(p - vec2(0.0, 0.3), vec2(box.x * 0.82, 0.5), 0.08), aa);
      lines += hair(length(p - vec2(0.0, 0.36)) - 0.2, aa) * 0.8 + row(p, 0.08, -box.x * 0.5, box.x * 0.5, aa) * 0.5;
      lines += pill(p, vec2(-box.x * 0.4, -0.42), vec2(box.x * 0.38, 0.045), aa) * 0.8;
      lines += pill(p, vec2(-box.x * 0.58, -0.7), vec2(box.x * 0.2, 0.045), aa) * 0.6;
      action += pill(p, vec2(box.x * 0.5, -0.66), vec2(box.x * 0.28, 0.12), aa);
    } else if (kind == 1) {
      // An answer, with the sources it cites.
      lines += row(p, 0.52, -box.x * 0.82, box.x * 0.7, aa) + row(p, 0.26, -box.x * 0.82, box.x * 0.5, aa);
      lines += row(p, 0.0, -box.x * 0.82, box.x * 0.1, aa);
      for (int chip = 0; chip < 3; chip++) {
        vec2 centre = vec2(box.x * (-0.58 + 0.5 * float(chip)), -0.52);
        lines += hair(sdBox(p - centre, vec2(box.x * 0.2, 0.14), 0.14), aa) * 0.7;
        verified += solid(length(p - centre + vec2(box.x * 0.12, 0.0)) - 0.05, aa);
      }
    } else if (kind == 2) {
      // One action, ready to take.
      action += pill(p, vec2(-box.x * 0.16, 0.0), vec2(box.x * 0.46, 0.16), aa) * 0.8;
      vec2 tip = vec2(box.x * 0.66, 0.0);
      lines += bold(min(sdSeg(p, tip - vec2(0.2, -0.26), tip), sdSeg(p, tip - vec2(0.2, 0.26), tip)), 0.05, aa);
    } else {
      // A card: thumbnail, two lines, a status.
      lines += hair(sdBox(p - vec2(-box.x * 0.56, 0.0), vec2(box.x * 0.3, 0.62), 0.08), aa);
      lines += row(p, 0.34, -box.x * 0.12, box.x * 0.78, aa) + row(p, 0.04, -box.x * 0.12, box.x * 0.46, aa) * 0.7;
      verified += solid(length(p - vec2(box.x * 0.7, -0.5)) - 0.07, aa) * lift;
    }
    color += ink * lines * 0.55 * inside;
    color += mix(MIST * 0.5, uAccentAlt, lift) * action * (0.22 + 0.5 * lift) * inside;
    color += MINT * verified * lift * inside;

    // A slow specular sweep across the glass, and its halo.
    float travel = fract(uTime * 0.07 + vSeed) * 5.0 - 2.5;
    color += MIST * exp(-pow((p.x * 0.8 + p.y * 0.5 - travel) / 0.18, 2.0)) * inside * lift * 0.06;
    float halo = exp(-max(d, 0.0) * 9.0) * (1.0 - smoothstep(0.95, 0.995, max(abs(vP.x), abs(vP.y))));
    color += mix(uAccent, uAccentAlt, 0.5) * halo * (1.0 - inside) * 0.1 * lift;

    gl_FragColor = vec4(color * vShown * vFade * guard(), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/** Ambient intent: rings that leave the junction's foot and thin out across the plain. */
const INTENT_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uAccentAlt;
  uniform float uFadeAt;

  ${KIT_COMMON}
  ${KIT_GUARD}
  ${EXPEDITION_PALETTE}

  varying vec2 vP;
  varying float vFade;

  void main() {
    float radial = length(vP);
    float wave = radial * 0.34 - uFlow * 0.2;
    float width = max(fwidth(radial * 0.34), 1e-4);
    float ring = 1.0 - smoothstep(width * 0.6, width * 2.4, abs(fract(wave) - 0.5));
    float level = since(1.0, 0.7) * (1.0 - since(uFadeAt, 0.5)) * exp(-radial * 0.05) * (1.0 - smoothstep(34.0, 42.0, radial));
    gl_FragColor = vec4(mix(uAccentAlt, uAccent, smoothstep(2.0, 16.0, radial)) * ring * level * 0.3 * vFade * guard(), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

const INTENT_VERTEX = /* glsl */ `
  uniform float uReach;

  ${KIT_COMMON}

  varying vec2 vP;
  varying float vFade;

  void main() {
    if (uStory < 0.99 || uLevel < 0.002 || uMirror > 0.5) {
      vP = vec2(0.0);
      vFade = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vP = position.xy * uReach;
    vec4 mv = modelViewMatrix * vec4(vP.x, uFloorY + 0.02, -vP.y, 1.0);
    vFade = uLevel * (1.0 - uMirror);
    gl_Position = projectionMatrix * mv;
  }
`;

/** Points along the chrome's outlines, spread evenly by length (deterministic). */
function sampleChrome(count: number): { position: Float32Array; seed: Float32Array } {
  let state = 0x2545f491;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const lengths = CHROME.map((stroke) => {
    if (stroke[0] === "b") return 4 * (stroke[3] + stroke[4]);
    if (stroke[0] === "s") return Math.hypot(stroke[3] - stroke[1], stroke[4] - stroke[2]);
    return Math.PI * 2 * stroke[3];
  });
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const position = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    let pick = random() * total;
    let index = 0;
    while (index < CHROME.length - 1 && pick > (lengths[index] ?? 0)) {
      pick -= lengths[index] ?? 0;
      index++;
    }
    const stroke = CHROME[index] ?? CHROME[0];
    let x = 0;
    let y = 0;
    if (stroke?.[0] === "b") {
      // Walk the box's perimeter (corners left square: the dust does not need them rounded).
      const [, cx, cy, hx, hy] = stroke;
      const edge = Math.min(pick, 4 * (hx + hy) - 1e-6);
      if (edge < 2 * hx) [x, y] = [cx - hx + edge, cy + hy];
      else if (edge < 2 * hx + 2 * hy) [x, y] = [cx + hx, cy + hy - (edge - 2 * hx)];
      else if (edge < 4 * hx + 2 * hy) [x, y] = [cx + hx - (edge - 2 * hx - 2 * hy), cy - hy];
      else [x, y] = [cx - hx, cy - hy + (edge - 4 * hx - 2 * hy)];
    } else if (stroke?.[0] === "s") {
      const t = pick / Math.max(lengths[index] ?? 1, 1e-6);
      x = stroke[1] + (stroke[3] - stroke[1]) * t;
      y = stroke[2] + (stroke[4] - stroke[2]) * t;
    } else if (stroke) {
      const angle = pick / Math.max(stroke[3], 1e-6);
      x = stroke[1] + Math.cos(angle) * stroke[3];
      y = stroke[2] + Math.sin(angle) * stroke[3];
    }
    position.set([x, y, 0], i * 3);
    seed.set([random(), random(), random()], i * 3);
  }
  return { position, seed };
}

export const createPostBrowser: ExhibitFactory = (context) => {
  const kit = createLightKit(context);
  const { accent, accentAlt } = context;
  const gold = tone(accentAlt, 0.1);
  const pale = tone(accent, 0.4);
  const lights = { uAccent: { value: accent }, uAccentAlt: { value: accentAlt } };

  /* The browser's chrome, and the dust it becomes. */
  kit.mountMesh(
    kit.quad,
    kit.shader({
      vertexShader: PLANE_VERTEX,
      fragmentShader: CHROME_FRAGMENT,
      uniforms: { ...lights, uHalf: { value: new THREE.Vector2(WINDOW.x + 0.3, WINDOW.y + 0.3) } },
    }),
    0,
  );
  kit.label({ text: "yourdomain.com", at: [0.78, 1.5, 0.02], size: 0.085, when: -0.9, span: 0.3, gone: DISSOLVE.at + 0.1, goneSpan: 0.2, brightness: 0.7 });

  const dust = sampleChrome(context.lite ? 700 : 1500);
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dust.position, 3));
  dustGeometry.setAttribute("aSeed", new THREE.BufferAttribute(dust.seed, 3));
  const dustUniforms = { ...lights, uScale: { value: 40 } };
  const dustMaterials = kit.shader({ vertexShader: DUST_VERTEX, fragmentShader: DUST_FRAGMENT, uniforms: dustUniforms });
  kit.mount(new THREE.Points(dustGeometry, dustMaterials.material), 5);

  /* The surfaces: six blocks of the page, and the avenue that continues down the road. */
  const columns = { iHome: [] as number[], iTarget: [] as number[], iShape: [] as number[], iMeta: [] as number[], iWhen: [] as number[] };
  SURFACES.forEach((surface, index) => {
    columns.iHome.push(...surface.home);
    columns.iTarget.push(...surface.at);
    columns.iShape.push(...surface.shape);
    columns.iMeta.push(surface.kind, index * 0.035, (index * 0.618) % 1, 0);
    columns.iWhen.push(-1, 0.3, 1e4, 0.4);
  });
  // The avenue is not part of either deliverable: it stays dark until the road beyond this milestone begins.
  // With another milestone standing beyond this one there is no such road, and no avenue.
  const avenue = context.last ? AVENUE.panes : 0;
  for (let pane = 0; pane < avenue; pane++) {
    const side = pane % 2 === 0 ? -1 : 1;
    columns.iHome.push(0, 0, 1, 0.58);
    columns.iTarget.push(side * AVENUE.reach, AVENUE.height, AVENUE.from - pane * AVENUE.step);
    columns.iShape.push(1, 0.58, -side * 0.5, 0.03);
    columns.iMeta.push(pane % 4 === 1 ? 1 : pane % 4 === 2 ? 0 : 3, IGNITE.at + pane * IGNITE.step, (pane * 0.381 + 0.2) % 1, 1);
    columns.iWhen.push(-1, 0.3, 1e4, 0.4);
  }
  const surfaces = new THREE.InstancedBufferGeometry();
  surfaces.setIndex(kit.quad.getIndex());
  surfaces.setAttribute("position", kit.quad.getAttribute("position"));
  for (const [name, size] of [["iHome", 4], ["iTarget", 3], ["iShape", 4], ["iMeta", 4], ["iWhen", 4]] as const) {
    surfaces.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(columns[name]), size));
  }
  surfaces.instanceCount = SURFACES.length + avenue;
  const surfaceUniforms = { ...lights, uEyeZ: { value: 0 }, uExit: { value: 0 } };
  kit.mountMesh(
    surfaces,
    kit.shader({
      vertexShader: SURFACE_VERTEX,
      fragmentShader: SURFACE_FRAGMENT,
      uniforms: surfaceUniforms,
      defines: context.lite ? { LITE_ROOM: 1 } : {},
    }),
    4,
  );

  /* 1. Commerce: agent and merchant meet, the descriptors lock, the transaction resolves. */
  const [jx, jy, jz] = JUNCTION;
  [-1, 1].forEach((side) => {
    const party: Vec3 = [jx + side * 1.28, jy, jz];
    kit.sprite({ at: party, size: 0.15, shape: SPRITE.node, tint: MIST, when: 0.02, span: 0.3, aux: [-100, 0.6], facing: "camera" });
    kit.ribbon({ from: party, to: [jx + side * 0.7, jy, jz], bow: [0, 0.12, 0.1], tint: side < 0 ? pale : gold, packets: 2.5, speed: 0.7, when: 0.08, span: 0.4 });
    // Named under the line they reach across: above the horizon, which crosses the exhibit lower down.
    kit.label({ text: side < 0 ? "agent" : "merchant", at: [party[0], jy - 0.36, jz], size: 0.105, when: 0.1, major: true });
  });
  [
    { text: "x402", radius: 0.34, turn: 1.9, at: [-0.98, 0.6] },
    { text: "UCP", radius: 0.5, turn: -2.4, at: [0, 0.94] },
    { text: "ACP", radius: 0.66, turn: 2.8, at: [0.98, 0.6] },
  ].forEach((descriptor, index) => {
    const start = 0.25 + index * 0.12;
    // Each descriptor is a ring with a keyway at its foot; the scroll turns the three until they line up.
    kit.arc({ at: JUNCTION, radius: descriptor.radius, from: -Math.PI / 2 + 0.16, sweep: Math.PI * 2 - 0.32, turn: [descriptor.turn, start, 0.34], tint: tone(index === 1 ? pale : gold, 0, 0.85), when: start - 0.1, span: 0.4, glow: 0.3 });
    kit.label({ text: descriptor.text, at: [jx + (descriptor.at[0] ?? 0), jy + (descriptor.at[1] ?? 0), jz], size: 0.12, tint: gold, when: start + 0.15, span: 0.3, brightness: 1, major: true });
  });
  kit.sprite({ at: JUNCTION, size: 0.5, shape: SPRITE.glow, tint: tone(accentAlt, 0, 0.1), when: 0.8, span: 0.15, aux: [4], facing: "camera" });
  kit.sprite({ at: JUNCTION, size: 0.14, shape: SPRITE.check, tint: MINT, when: 0.82, span: 0.15, facing: "camera" });
  kit.arc({ at: JUNCTION, radius: 0.84, dashes: 32, duty: 0.4, spin: 0.4, tint: tone(accentAlt, 0, 0.5), when: 0.84, span: 0.12, glow: 0.12 });
  // Once the three keyways stand in line at the foot, the verified transaction leaves through them.
  kit.ribbon({ from: [jx, jy - 0.16, jz], to: [jx, jy - 0.86, jz], tint: MINT, width: 1.8, packets: 1.5, speed: 0.6, when: 0.84, span: 0.12 });
  kit.label({ text: "verified transaction", at: [jx, jy - 1.02, jz], size: 0.105, tint: MINT, when: 0.72, span: 0.25, brightness: 1 });

  /* 2. Ambient: one surface, whichever way it is asked for; and intent crossing the plain. */
  kit.label({ text: "smart glasses", at: [-2.35, 0.1, 0.7], size: 0.11, when: 1.15, major: true });
  kit.label({ text: "voice", at: [2.62, 0.56, 0.3], size: 0.11, when: 1.3, major: true });
  kit.sprite({ at: [2.12, 0.56, 0.3], size: [0.22, 0.09], shape: SPRITE.wave, tint: gold, when: 1.3, span: 0.3, facing: "camera" });
  kit.label({ text: "ambient OS", at: [0, 3.06, -0.9], size: 0.11, when: 1.45, major: true });
  // The ripples cross the whole plain. They may run on into the exit, but not onto another milestone's stage.
  const intentUniforms = { ...lights, uReach: { value: 44 }, uFadeAt: { value: context.last ? 1e4 : context.beats + 1 } };
  kit.mount(new THREE.Mesh(kit.quad, kit.shader({ vertexShader: INTENT_VERTEX, fragmentShader: INTENT_FRAGMENT, uniforms: intentUniforms }).material), -1);

  const built = kit.build();

  return {
    root: built.root,
    reflection: built.reflection,
    radius: 3.7,
    // The avenue runs on behind the plane, and its first lap is longer than the exit: the exhibit stays up throughout.
    depth: context.last ? -AVENUE.from + AVENUE.panes * AVENUE.step : 0,
    update(frame) {
      kit.update(frame);
      dustUniforms.uScale.value = frame.height * frame.pixelRatio * (context.lite ? 0.05 : 0.04);
      surfaceUniforms.uEyeZ.value = frame.camera.position.z - built.root.position.z;
      surfaceUniforms.uExit.value = frame.exit;
    },
    dispose: kit.dispose,
  };
};
