import * as THREE from "three";

/*
 * The roadmap expedition's light kit: four instanced primitives that every
 * exhibit is assembled from. Each draws any number of elements in one call,
 * and every element carries its own window on the exhibit's story clock, so
 * a whole sculpture is scrubbed by a single uniform.
 *
 *   Sprites   signed-distance glyphs on quads: nodes, tiles, files, bars,
 *             the live kernel, ports, keys, reports, schemas, ticks
 *   Arcs      rings and arcs in any plane: dashed, drawn on, spun by the
 *             flow clock or turned into place by the story clock
 *   Ribbons   quadratic curves at a constant width on screen, with packets
 *             travelling along them
 *   Labels    mono tags from one canvas atlas, typed on as they appear
 *
 * Story clock (uStory): -1..0 while the camera approaches, one unit per
 * deliverable, then +1 for the departure and +1 for what lies behind the
 * exhibit. An element appears over `when = (start, duration)` on that clock,
 * so scrolling back rewinds it exactly. uTime and uFlow only ever drive loops
 * (breathing, packets); uFlow also runs with the scroll, in either direction.
 *
 * A milestone in production (uLive) stands fully assembled at a low level
 * and its parts are energised by their beats; a planned one is not there
 * until its beat builds it.
 *
 * Everything is additive and unsorted. Colours are scene-linear; three
 * converts the result to the output colour space.
 */

export function linearRgb(hex: string): string {
  const { r, g, b } = new THREE.Color(hex);
  return `vec3(${r.toFixed(6)}, ${g.toFixed(6)}, ${b.toFixed(6)})`;
}

export const EXPEDITION_PALETTE = /* glsl */ `
  const vec3 MIST = ${linearRgb("#E6E9F5")};
  const vec3 INDIGO = ${linearRgb("#6A5CFF")};
  const vec3 VIOLET = ${linearRgb("#A855F7")};
  const vec3 ROSE = ${linearRgb("#D96B96")};
  const vec3 AMBER = ${linearRgb("#F59E0B")};
  const vec3 CORAL = ${linearRgb("#FB7185")};
  const vec3 EMBER = ${linearRgb("#FF8A3D")};
  const vec3 GOLD = ${linearRgb("#FFC871")};
  const vec3 MINT = ${linearRgb("#34D399")};
  const vec3 DANGER = ${linearRgb("#F43F5E")};
`;

export const EXPEDITION_FINISH = /* glsl */ `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
`;

/** Uniforms and helpers shared by every kit shader, vertex and fragment alike. */
export const KIT_COMMON = /* glsl */ `
  uniform float uStory;
  uniform float uTime;
  uniform float uFlow;
  uniform float uLevel;
  uniform float uLive;
  uniform vec2 uResolution;
  uniform float uPixelRatio;
  uniform vec2 uNear;
  uniform float uMirror;
  uniform float uFloorY;
  uniform vec4 uGuard;
  uniform float uGuardSoft;

  const float TAU = 6.28318530718;

  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float easeOut(float t) { float u = 1.0 - sat(t); return 1.0 - u * u * u; }
  float easeInOut(float t) { float u = sat(t); return u * u * (3.0 - 2.0 * u); }
  // 0..1 while the story clock crosses a window that starts at 'at' and lasts 'span'.
  float since(float at, float span) { return sat((uStory - at) / max(span, 1e-3)); }
  // An element's window on the story clock: it appears over (x, y) and, if it ever leaves, fades over (z, w).
  float reveal(vec4 when) { return since(when.x, when.y); }
  float kept(vec4 when) { return 1.0 - since(when.z, when.w); }
  // What is in production keeps a faint architectural silhouette before its beat,
  // then ignites step by step as you scroll through each capability.
  float standing(float shown) { return max(shown, uLive * 0.1); }
  // Things fade as the camera flies through them, and with height in the floor's reflection.
  float passFade(float viewDepth) { return smoothstep(uNear.x, uNear.y, viewDepth); }
  float mirrorFade(float worldY) { return mix(1.0, 0.24 * exp(-max(uFloorY - worldY, 0.0) * 0.42), uMirror); }
  float hash11(float n) { return fract(sin(n * 127.1 + 31.7) * 43758.5453); }
`;

/**
 * Fragment shaders only. The copy guard: light that strays out of the free
 * region (uGuard: left, bottom, right, top in device px) sinks to a glimmer
 * over uGuardSoft px, so nothing an exhibit does can strike through the words
 * standing beside or beneath it, not even while the camera flies through it.
 * A tag is words itself: it goes out altogether rather than ghost behind them.
 */
export const KIT_GUARD = /* glsl */ `
  float guard() {
    vec2 f = gl_FragCoord.xy;
    vec2 away = max(max(uGuard.xy - f, f - uGuard.zw), vec2(0.0));
    return mix(1.0, 0.12, smoothstep(0.0, uGuardSoft, max(away.x, away.y)));
  }
  float guardText() { return (guard() - 0.12) / 0.88; }
`;

/** Signed-distance helpers for bespoke exhibit shaders: `hair`, `solid` and `bold` over `sdBox` and `sdSeg`. */
export const KIT_SDF = /* glsl */ `
  float sdBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  float sdSeg(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
  }
  // A line about one pixel wide at any scale; a filled shape; a stroke of a given half-width.
  float hair(float d, float aa) { return 1.0 - smoothstep(aa * 0.6, aa * 1.9, abs(d)); }
  float solid(float d, float aa) { return 1.0 - smoothstep(-aa, aa, d); }
  float bold(float d, float w, float aa) {
    float reach = max(w, aa * 0.8);
    return 1.0 - smoothstep(reach - aa, reach + aa, d);
  }
`;

/* -------------------------------- Sprites --------------------------------- */

export const SPRITE = {
  glow: 0,
  node: 1,
  tile: 2,
  file: 3,
  bar: 4,
  kernel: 5,
  port: 6,
  check: 7,
  cross: 8,
  diamond: 9,
  key: 10,
  report: 11,
  braces: 12,
  wave: 13,
  plate: 14,
  ticks: 15,
} as const;

export type SpriteShape = (typeof SPRITE)[keyof typeof SPRITE];

/** What the sprite fragment shader needs from whichever vertex shader places the quads. */
export const SPRITE_VARYINGS = /* glsl */ `
  varying vec2 vP;
  varying float vShape;
  varying float vSeed;
  varying float vAspect;
  varying vec3 vTint;
  varying float vShown;
  varying vec4 vAux;
  varying float vFade;
`;

/*
 * iScale.z picks how a quad faces: 0 in the exhibit's own plane, 1 toward
 * the camera, 2 flat on the floor. iLook = (shape, roll, seed, unused).
 */
export const SPRITE_VERTEX = /* glsl */ `
  attribute vec3 iPos;
  attribute vec3 iScale;
  attribute vec4 iLook;
  attribute vec3 iTint;
  attribute vec4 iWhen;
  attribute vec4 iAux;

  ${KIT_COMMON}
  ${SPRITE_VARYINGS}

  void main() {
    float shown = reveal(iWhen);
    float keptNow = kept(iWhen);
    if (uLevel * keptNow < 0.002 || (shown < 0.001 && uLive < 0.001)) {
      vP = vec2(0.0);
      vShape = 0.0;
      vSeed = 0.0;
      vAspect = 1.0;
      vTint = vec3(0.0);
      vShown = 0.0;
      vAux = vec4(0.0);
      vFade = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float grow = mix(0.76, 1.0, easeOut(shown));
    float c = cos(iLook.y);
    float s = sin(iLook.y);
    vec2 q = mat2(c, s, -s, c) * (position.xy * iScale.xy) * grow;
    vec4 mv;
    if (iScale.z > 1.5) {
      mv = modelViewMatrix * vec4(iPos + vec3(q.x, 0.0, -q.y), 1.0);
    } else if (iScale.z > 0.5) {
      mv = modelViewMatrix * vec4(iPos, 1.0);
      mv.xy += q;
    } else {
      mv = modelViewMatrix * vec4(iPos + vec3(q, 0.0), 1.0);
    }
    vec4 world = modelMatrix * vec4(iPos, 1.0);

    vP = position.xy;
    vShape = iLook.x;
    vSeed = iLook.z;
    vAspect = iScale.x / max(iScale.y, 1e-4);
    vTint = iTint;
    vShown = shown;
    vAux = iAux;
    vFade = passFade(-mv.z) * mirrorFade(world.y) * uLevel * keptNow;
    gl_Position = projectionMatrix * mv;
  }
`;

export const SPRITE_FRAGMENT = /* glsl */ `
  ${KIT_COMMON}
  ${KIT_GUARD}
  ${EXPEDITION_PALETTE}
  ${KIT_SDF}
  ${SPRITE_VARYINGS}

  void main() {
    // Glyph space: y in -1..1, x in -aspect..aspect, so a wide quad carries a wide shape undistorted.
    vec2 p = vec2(vP.x * vAspect, vP.y);
    vec2 box = vec2(vAspect, 1.0);
    float quadFade = 1.0 - smoothstep(0.86, 0.99, max(abs(vP.x), abs(vP.y)));
    float aa = max(fwidth(p.x), fwidth(p.y)) + 1e-5;
    float r = length(p);
    int shape = int(vShape + 0.5);
    float on = standing(vShown);
    vec3 tint = vTint;
    vec3 color = vec3(0.0);

    if (shape == ${SPRITE.glow}) {
      // A pool of light; aux.x tightens it.
      color = tint * exp(-r * r * (2.4 + vAux.x)) * (1.0 - smoothstep(0.62, 1.0, r)) * quadFade;
    } else if (shape == ${SPRITE.node}) {
      // A ring around a core. aux.x: story time at which it raises an alarm; aux.y: how often a packet lands on it.
      float alert = vAux.x > -50.0 ? since(vAux.x, 0.3) : 0.0;
      vec3 hue = mix(tint, DANGER, alert);
      float landing = vAux.y > 0.0
        ? exp(-pow((fract(uFlow * vAux.y + vSeed) - 0.5) / 0.1, 2.0)) * smoothstep(0.9, 1.0, max(vShown, uLive))
        : 0.0;
      float beat = fract(uTime * 0.9 + vSeed);
      float alarm = alert * hair(r - (0.24 + 0.7 * beat), aa * 1.5) * (1.0 - beat);
      float halo = exp(-r * r * 4.5) * (1.0 - smoothstep(0.7, 1.0, r)) * quadFade;
      color = hue * (hair(r - 0.6, aa) * 0.85 + halo * (0.16 + 0.4 * landing + 0.3 * alert));
      color += mix(hue, MIST, 0.6) * solid(r - 0.2, aa) * (0.75 + 0.6 * landing);
      color += DANGER * alarm * 0.9;
    } else if (shape == ${SPRITE.tile}) {
      // A hosted surface: rim, header rule, two rows and a status pip that turns mint at aux.x.
      vec2 size = box * 0.84;
      float d = sdBox(p, size, 0.14);
      float inside = solid(d, aa);
      float left = step(-size.x + 0.18, p.x);
      float rows = hair(p.y - size.y * 0.44, aa) * step(abs(p.x), size.x - 0.16) * 0.4;
      rows += hair(p.y + size.y * 0.02, aa) * left * step(p.x, size.x * (0.1 + 0.5 * hash11(vSeed + 1.0))) * 0.3;
      rows += hair(p.y + size.y * 0.42, aa) * left * step(p.x, size.x * (-0.2 + 0.5 * hash11(vSeed + 2.0))) * 0.3;
      float pip = solid(length(p - vec2(size.x - 0.2, size.y * 0.72)) - 0.075, aa);
      color = tint * (hair(d + aa, aa) * 0.9 + inside * 0.05 + rows * inside);
      color += mix(tint * 0.5, MINT, since(vAux.x, 0.3)) * pip;
      color += tint * exp(-max(d, 0.0) * 9.0) * 0.1 * (1.0 - inside) * quadFade;
    } else if (shape == ${SPRITE.file}) {
      // A file with a folded corner; it turns mint and earns its check once verified (aux.x).
      vec2 size = box * 0.84;
      float fold = min(size.x, size.y) * 0.42;
      float d = max(sdBox(p, size, 0.05), ((p.x + p.y) - (size.x + size.y - fold)) * 0.7071);
      float verified = since(vAux.x, 0.35);
      vec3 hue = mix(tint, MINT, verified);
      float inside = solid(d, aa);
      vec2 corner = vec2(size.x - fold, size.y - fold);
      float crease = min(sdSeg(p, vec2(corner.x, size.y), corner), sdSeg(p, corner, vec2(size.x, corner.y)));
      float rows = 0.0;
      for (int i = 0; i < 3; i++) {
        float y = size.y * (0.2 - 0.3 * float(i));
        float end = -size.x + 0.16 + size.x * (0.5 + 0.7 * hash11(vSeed + float(i)));
        rows += hair(p.y - y, aa) * step(-size.x + 0.16, p.x) * step(p.x, end);
      }
      vec2 c = p - vec2(size.x * 0.24, -size.y * 0.64);
      float check = min(sdSeg(c, vec2(-0.16, 0.0), vec2(-0.04, -0.12)), sdSeg(c, vec2(-0.04, -0.12), vec2(0.2, 0.16)));
      color = hue * (hair(d + aa, aa) * 0.9 + inside * (0.05 + 0.05 * verified) + (hair(crease, aa) * 0.5 + rows * 0.3) * inside);
      color += MINT * bold(check, 0.035, aa) * verified * inside;
      color += hue * exp(-max(d, 0.0) * 9.0) * 0.08 * (1.0 - inside) * quadFade;
    } else if (shape == ${SPRITE.bar}) {
      // A measure: an outline that fills to aux.x of its height over the window (aux.y, aux.z).
      vec2 size = box * vec2(0.7, 0.9);
      float d = sdBox(p, size, 0.04);
      float inside = solid(d, aa);
      float level = -size.y + 2.0 * size.y * vAux.x * easeOut(since(vAux.y, vAux.z));
      float filled = inside * (1.0 - smoothstep(level - aa, level + aa, p.y));
      color = tint * (hair(d + aa, aa) * 0.5 + filled * 0.32 + hair(p.y - level, aa) * inside * 0.9);
    } else if (shape == ${SPRITE.kernel}) {
      // The live core: a hot kernel in a shell that keeps a heartbeat once lit (aux.x).
      float lit = max(since(vAux.x, 0.6), uLive);
      float breathe = 0.9 + 0.1 * sin(uTime * 1.7);
      float spokes = exp(-abs(p.y) * 40.0) * exp(-abs(p.x) * 2.6) + exp(-abs(p.x) * 40.0) * exp(-abs(p.y) * 3.8);
      float beat = fract(uTime * 0.55);
      float pulse = hair(r - (0.34 + beat * 0.5), aa * 1.4) * (1.0 - beat) * (1.0 - beat) * lit;
      color = mix(tint, MIST, 0.65) * exp(-r * r * 90.0) * (0.3 + 1.2 * lit);
      color += tint * (exp(-r * 4.6) * 0.5 * breathe + spokes * 0.22) * lit * quadFade;
      color += tint * hair(r - 0.34, aa) * (0.3 + 0.6 * lit) + mix(tint, MIST, 0.4) * pulse * 0.8;
      color *= 1.0 - smoothstep(0.82, 1.0, r);
    } else if (shape == ${SPRITE.port}) {
      // A socket with its pin.
      float d = sdBox(p, vec2(0.5), 0.16);
      color = tint * (hair(d, aa) * 0.9 + exp(-max(d, 0.0) * 8.0) * 0.12 * quadFade);
      color += mix(tint, MIST, 0.6) * solid(r - 0.16, aa) * (0.45 + 0.55 * smoothstep(0.6, 1.0, vShown));
    } else if (shape == ${SPRITE.check}) {
      float d = min(sdSeg(p, vec2(-0.5, 0.02), vec2(-0.14, -0.36)), sdSeg(p, vec2(-0.14, -0.36), vec2(0.56, 0.42)));
      color = tint * (bold(d, 0.085, aa) + exp(-d * 9.0) * 0.14 * quadFade);
    } else if (shape == ${SPRITE.cross}) {
      float d = min(sdSeg(p, vec2(-0.44), vec2(0.44)), sdSeg(p, vec2(-0.44, 0.44), vec2(0.44, -0.44)));
      color = tint * (bold(d, 0.085, aa) + exp(-d * 9.0) * 0.14 * quadFade);
    } else if (shape == ${SPRITE.diamond}) {
      float d = (abs(p.x) + abs(p.y) - 0.62) * 0.7071;
      color = tint * (hair(d, aa) * 0.9 + solid(r - 0.14, aa) * 0.8 + exp(-max(d, 0.0) * 8.0) * 0.1 * step(0.0, d) * quadFade);
    } else if (shape == ${SPRITE.key}) {
      float shaft = min(
        sdSeg(p, vec2(-0.14, 0.0), vec2(0.72, 0.0)),
        min(sdSeg(p, vec2(0.44, 0.0), vec2(0.44, -0.24)), sdSeg(p, vec2(0.66, 0.0), vec2(0.66, -0.3)))
      );
      color = tint * (hair(length(p - vec2(-0.42, 0.0)) - 0.28, aa) + bold(shaft, 0.03, aa)) * 0.9;
    } else if (shape == ${SPRITE.report}) {
      // A report with an empty brand slot at its head: yours to label.
      vec2 size = box * 0.84;
      float d = sdBox(p, size, 0.07);
      float inside = solid(d, aa);
      float slot = sdBox(p - vec2(0.0, size.y * 0.66), vec2(size.x * 0.72, size.y * 0.16), 0.04);
      float rows = 0.0;
      for (int i = 0; i < 4; i++) {
        float y = size.y * (0.24 - 0.24 * float(i));
        rows += hair(p.y - y, aa) * step(-size.x * 0.72, p.x) * step(p.x, size.x * (0.72 - 0.6 * hash11(vSeed + float(i))));
      }
      float seal = hair(length(p - vec2(size.x * 0.5, -size.y * 0.7)) - 0.12, aa);
      color = tint * (hair(d + aa, aa) * 0.9 + inside * 0.05);
      color += tint * (hair(slot, aa) * step(0.5, fract((p.x + p.y) * 7.0)) * 0.7 + rows * 0.28 + seal * 0.6) * inside;
    } else if (shape == ${SPRITE.braces}) {
      // A schema: two braces around a value that turns mint once it validates (aux.x).
      vec2 m = vec2(-abs(p.x), p.y);
      float d = sdSeg(m, vec2(-0.3, 0.62), vec2(-0.44, 0.48));
      d = min(d, sdSeg(m, vec2(-0.44, 0.48), vec2(-0.44, 0.12)));
      d = min(d, sdSeg(m, vec2(-0.44, 0.12), vec2(-0.6, 0.0)));
      d = min(d, sdSeg(m, vec2(-0.6, 0.0), vec2(-0.44, -0.12)));
      d = min(d, sdSeg(m, vec2(-0.44, -0.12), vec2(-0.44, -0.48)));
      d = min(d, sdSeg(m, vec2(-0.44, -0.48), vec2(-0.3, -0.62)));
      float valid = since(vAux.x, 0.3);
      color = tint * bold(d, 0.03, aa) * 0.9 + mix(tint, MINT, valid) * solid(r - 0.1, aa) * (0.4 + 0.6 * valid);
    } else if (shape == ${SPRITE.wave}) {
      // A voice: seven bars that move with the flow.
      float bars = 0.0;
      for (int i = 0; i < 7; i++) {
        float h = 0.14 + 0.62 * abs(sin(uFlow * 1.9 + float(i) * 1.7 + vSeed * TAU));
        bars += solid(sdBox(p - vec2((float(i) - 3.0) * 0.24, 0.0), vec2(0.045, h), 0.04), aa);
      }
      color = tint * bars * 0.85;
    } else if (shape == ${SPRITE.plate}) {
      // A plain plate: corner radius aux.x, fill aux.y.
      float d = sdBox(p, box * 0.9, vAux.x);
      float inside = solid(d, aa);
      color = tint * (hair(d + aa, aa) * 0.85 + inside * vAux.y + exp(-max(d, 0.0) * 8.0) * 0.08 * (1.0 - inside) * quadFade);
    } else {
      // A counter: aux.y ticks that light left to right over the window (aux.x, aux.z).
      float count = max(vAux.y, 1.0);
      float u = (p.x / box.x) * 0.5 + 0.5;
      float cell = floor(u * count);
      float tick = 1.0 - smoothstep(0.1, 0.22, abs(fract(u * count) - 0.5));
      float tall = step(abs(p.y), 0.28 + 0.6 * hash11(cell + vSeed * 31.0));
      float lit = step(cell + 0.5, since(vAux.x, vAux.z) * count);
      color = tint * tick * tall * mix(0.2, 1.0, lit);
    }

    gl_FragColor = vec4(color * on * vFade * guard(), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/* ---------------------------------- Arcs ---------------------------------- */

/*
 * iRing = (radius, half-width, start angle, sweep), all in world units and
 * radians. iStyle = (dash count, dash duty, spin per unit of flow, glow).
 * iTurn = (angle, story time, duration): the arc starts turned by `angle`
 * and rotates home over that window, so the scroll itself aligns it.
 * iSway = (amplitude, rate, phase): the ring's plane rocks about the
 * vertical on the idle clock, like a gimbal that is never quite still.
 */
export const ARC_VERTEX = /* glsl */ `
  attribute vec3 iPos;
  attribute vec4 iQuat;
  attribute vec4 iRing;
  attribute vec3 iTint;
  attribute vec4 iWhen;
  attribute vec4 iStyle;
  attribute vec3 iTurn;
  attribute vec3 iSway;

  ${KIT_COMMON}

  varying vec2 vP;
  varying vec4 vRing;
  varying vec3 vTint;
  varying float vShown;
  varying vec4 vStyle;
  varying float vTurn;
  varying float vFade;

  vec3 rotate(vec3 v, vec4 q) {
    return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
  }

  void main() {
    float shown = reveal(iWhen);
    float keptNow = kept(iWhen);
    if (uLevel * keptNow < 0.002 || (shown < 0.001 && uLive < 0.001)) {
      vP = vec2(0.0);
      vRing = vec4(0.0);
      vTint = vec3(0.0);
      vShown = 0.0;
      vStyle = vec4(0.0);
      vTurn = 0.0;
      vFade = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float extent = iRing.x + iRing.y + 0.44;
    vec2 inPlane = position.xy * extent;
    vec3 offset = rotate(vec3(inPlane, 0.0), iQuat);
    float sway = iSway.x * sin(uTime * iSway.y + iSway.z);
    float cs = cos(sway);
    float sn = sin(sway);
    vec3 local = iPos + vec3(offset.x * cs + offset.z * sn, offset.y, offset.z * cs - offset.x * sn);
    vec4 mv = modelViewMatrix * vec4(local, 1.0);
    vec4 world = modelMatrix * vec4(local, 1.0);

    vP = inPlane;
    vRing = iRing;
    vTint = iTint;
    vShown = shown;
    vStyle = iStyle;
    vTurn = iTurn.x * (1.0 - easeInOut(since(iTurn.y, iTurn.z)));
    vFade = passFade(-mv.z) * mirrorFade(world.y) * uLevel * keptNow;
    gl_Position = projectionMatrix * mv;
  }
`;

export const ARC_FRAGMENT = /* glsl */ `
  ${KIT_COMMON}
  ${KIT_GUARD}
  ${EXPEDITION_PALETTE}

  varying vec2 vP;
  varying vec4 vRing;
  varying vec3 vTint;
  varying float vShown;
  varying vec4 vStyle;
  varying float vTurn;
  varying float vFade;

  void main() {
    float r = length(vP);
    float px = max(fwidth(r), 1e-5);
    float halfWidth = max(vRing.y, px * 0.7);
    float d = abs(r - vRing.x) - halfWidth;
    // Empty interior and outer corners of every ring quad: skip atan/exp/sqrt and additive blending.
    if (d > (vStyle.w > 0.001 ? 0.42 : px * 2.5)) discard;

    // Angle from the arc's own start, after its spin and its scroll-turn; one pixel as an angle.
    float a = mod(atan(vP.y, vP.x) - vRing.z - vStyle.z * uFlow - vTurn, TAU);
    float apx = px / max(r, 1e-3);

    float line = 1.0 - smoothstep(-px, px, d);
    float margin = r - vRing.x - vRing.y;
    float glowGain = vStyle.w * (1.0 - smoothstep(0.22, 0.42, margin));
    float glow = glowGain > 0.001 ? exp(-max(d, 0.0) * 14.0) * glowGain : 0.0;

    // Drawn on by its beat: the lit part sweeps open, with a glint at its head while it does.
    float drawn = vRing.w * easeOut(vShown);
    float full = step(TAU - 1e-3, vRing.w);
    float closure = full * smoothstep(0.90, 0.99, vShown);
    float lit = 1.0 - smoothstep(drawn - apx * 2.0, drawn, a);
    float within = mix(1.0 - smoothstep(vRing.w - apx * 2.0, vRing.w, a), 1.0, full);
    float head = 0.0;
    if (vShown > 0.001 && vShown < 0.999 && closure < 0.999) {
      float headDistance = abs(a - drawn);
      headDistance = mix(headDistance, min(headDistance, TAU - headDistance), full);
      head = exp(-pow(headDistance / 0.07, 2.0)) * sin(vShown * 3.14159265);
      float headBand = max(vRing.y, px) + px;
      head *= mix(1.0, 1.0 - smoothstep(headBand, headBand + 3.0 * px, abs(r - vRing.x)), full) * (1.0 - closure);
    }

    float dashes = 1.0;
    if (vStyle.x > 0.5) {
      float cell = fract(a / TAU * vStyle.x);
      float edge = apx * vStyle.x / TAU * 2.0;
      dashes = smoothstep(0.0, edge, cell) * (1.0 - smoothstep(vStyle.y - edge, vStyle.y, cell));
      // Far away the dashes are finer than pixels: settle on their average instead of shimmering.
      dashes = mix(dashes, vStyle.y, smoothstep(0.12, 0.45, edge));
    }

    float ringLight = line * dashes + glow * 0.22;
    float drawnLight = ringLight * lit;
    if (full > 0.5) {
      if (closure >= 0.999) {
        drawnLight = ringLight;
      } else {
        // Distance to the nearest point of the lit arc also rounds the ends of its halo.
        // In the gap, the angular separation contributes a chord to the radial distance.
        float gapAngle = max(0.0, min(a - drawn, TAU - a));
        float chord = 2.0 * sin(0.5 * gapAngle);
        float radial = r - vRing.x;
        float capD = sqrt(radial * radial + r * vRing.x * chord * chord) - halfWidth;
        float capLine = 1.0 - smoothstep(-px, px, capD);
        float capGlow = glowGain > 0.001 ? exp(-max(capD, 0.0) * 14.0) * glowGain : 0.0;
        drawnLight = (capLine * dashes + capGlow * 0.22) * smoothstep(0.0, 2.0 * apx, drawn);
        drawnLight = mix(drawnLight, ringLight, closure);
      }
    }
    vec3 color = vTint * max(drawnLight, ringLight * uLive * 0.34 * within);
    color += mix(vTint, MIST, 0.6) * head * (line + glow * 0.5) * within;
    gl_FragColor = vec4(color * vFade * guard(), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/* -------------------------------- Ribbons --------------------------------- */

/*
 * One strip per curve, evaluated on the GPU and widened to a constant width
 * on screen. iFlow = (packets per curve, packet speed in curves per unit of
 * flow (signed), width in CSS px, dash count).
 */
export const RIBBON_VERTEX = /* glsl */ `
  attribute float aT;
  attribute float aSide;
  attribute vec3 iA;
  attribute vec3 iB;
  attribute vec3 iC;
  attribute vec4 iTint;
  attribute vec4 iWhen;
  attribute vec4 iFlow;

  ${KIT_COMMON}

  varying float vT;
  varying float vSide;
  varying vec4 vTint;
  varying float vShown;
  varying vec4 vFlow;
  varying float vFade;

  void main() {
    float shown = reveal(iWhen);
    float keptNow = kept(iWhen);
    if (uLevel * keptNow < 0.002 || (shown < 0.001 && uLive < 0.001)) {
      vT = 0.0;
      vSide = 0.0;
      vTint = vec4(0.0);
      vShown = 0.0;
      vFlow = vec4(0.0);
      vFade = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float u = 1.0 - aT;
    vec3 point = u * u * iA + 2.0 * u * aT * iB + aT * aT * iC;
    vec3 tangent = 2.0 * u * (iB - iA) + 2.0 * aT * (iC - iB);

    vec4 clip = projectionMatrix * modelViewMatrix * vec4(point, 1.0);
    vec4 ahead = projectionMatrix * modelViewMatrix * vec4(point + normalize(tangent + vec3(1e-6)) * 0.05, 1.0);
    vec2 along = (ahead.xy / ahead.w - clip.xy / clip.w) * uResolution;
    vec2 normal = normalize(vec2(-along.y, along.x) + vec2(1e-6));
    clip.xy += normal * aSide * (iFlow.z * uPixelRatio / uResolution) * 2.0 * clip.w;
    vec4 world = modelMatrix * vec4(point, 1.0);

    vT = aT;
    vSide = aSide;
    vTint = iTint;
    vShown = shown;
    vFlow = iFlow;
    vFade = passFade(clip.w) * mirrorFade(world.y) * uLevel * keptNow;
    gl_Position = clip;
  }
`;

export const RIBBON_FRAGMENT = /* glsl */ `
  ${KIT_COMMON}
  ${KIT_GUARD}
  ${EXPEDITION_PALETTE}

  varying float vT;
  varying float vSide;
  varying vec4 vTint;
  varying float vShown;
  varying vec4 vFlow;
  varying float vFade;

  void main() {
    float across = abs(vSide);
    float strand = exp(-across * across * 16.0);
    float sheath = exp(-across * across * 2.4);

    // The curve grows from its first point; in production it already stands and its beat runs down it.
    float tip = easeOut(vShown) * 1.06;
    float lit = 1.0 - smoothstep(tip - 0.05, tip, vT);
    float head = exp(-pow((vT - tip + 0.03) / 0.035, 2.0)) * sin(vShown * 3.14159265);
    float level = max(lit, uLive * 0.34);
    float flowing = max(smoothstep(0.85, 1.0, vShown), uLive * 0.5);

    // Packets: a bright head with a short tail behind it, whichever way it travels.
    float way = vFlow.y < 0.0 ? -1.0 : 1.0;
    float phase = fract(vT * vFlow.x * way - uFlow * abs(vFlow.y) + vTint.a);
    float packet = exp(-pow((phase - 0.5) / 0.07, 2.0));
    float tail = smoothstep(0.2, 0.5, phase) * (1.0 - step(0.5, phase));
    float carries = step(0.01, vFlow.x);

    float dashes = vFlow.w > 0.5 ? step(0.5, fract(vT * vFlow.w)) : 1.0;
    float ends = smoothstep(0.0, 0.03, vT) * (1.0 - smoothstep(0.97, 1.0, vT));

    vec3 color = vTint.rgb * (strand * 0.5 + sheath * 0.07) * dashes * level;
    color += mix(vTint.rgb, MIST, 0.62) * (packet * (strand + sheath * 0.35) + tail * strand * 0.35) * flowing * carries * level;
    color += MIST * head * sheath * 0.6;
    gl_FragColor = vec4(color * ends * vFade * guard(), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/* --------------------------------- Labels --------------------------------- */

/*
 * Camera-facing tags cut from one atlas. They keep their place in the
 * sculpture and scale with it, but never drop below iMeta.x CSS px tall.
 * iMeta = (minimum height in px, brightness).
 *
 * Each tag is drawn twice from the same instances: first a soft shadow that
 * dims whatever light lies behind its cell (LABEL_HALO_FRAGMENT), then the
 * glyphs. So a ring, the road or the horizon may pass behind a tag, but
 * never strikes through it.
 */
export const LABEL_VERTEX = /* glsl */ `
  attribute vec3 iPos;
  attribute vec2 iSize;
  attribute vec4 iUv;
  attribute vec4 iWhen;
  attribute vec2 iAnchor;
  attribute vec3 iTint;
  attribute vec2 iMeta;

  ${KIT_COMMON}

  varying vec2 vUv;
  varying vec2 vCell;
  varying float vAspect;
  varying float vAcross;
  varying vec3 vTint;
  varying float vShown;
  varying float vFade;

  void main() {
    float shown = reveal(iWhen);
    float keptNow = kept(iWhen);
    if (shown < 0.001 || uLevel * keptNow < 0.002) {
      vUv = vec2(0.0);
      vCell = vec2(0.0);
      vAspect = 1.0;
      vAcross = 0.0;
      vTint = vec3(0.0);
      vShown = 0.0;
      vFade = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
    float depth = max(-mv.z, 0.1);
    float pxPerUnit = uResolution.y * projectionMatrix[1][1] * 0.5 / depth;
    float scale = clamp((iMeta.x * uPixelRatio) / max(iSize.y * pxPerUnit, 1e-3), 1.0, 4.0);
    vec2 corner = position.xy * 0.5;
    mv.xy += (corner + iAnchor) * iSize * scale;

    vUv = mix(iUv.xy, iUv.zw, corner + 0.5);
    vCell = corner;
    vAspect = iSize.x / max(iSize.y, 1e-4);
    vAcross = corner.x + 0.5;
    vTint = iTint * iMeta.y;
    vShown = shown;
    // Spotlight the active deliverable beat: earlier beats' tags step back gently
    // to a quiet 32% whisper so tags never pile up and fight for attention.
    float beatEnd = floor(max(iWhen.x, 0.0)) + 1.0;
    float beatRecede = smoothstep(0.05, 0.45, max(0.0, uStory - beatEnd));
    float beatFocus = mix(1.0, 0.32, beatRecede);
    vFade = passFade(depth) * uLevel * keptNow * beatFocus;
    gl_Position = vFade < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  }
`;

/** How lit a tag is at a point across its width: typed on, left to right, strictly as its beat arrives. */
const LABEL_LEVEL = /* glsl */ `
  float labelLevel(float shown, float across) {
    return 1.0 - smoothstep(shown * 1.12 - 0.12, shown * 1.12, across);
  }
`;

export const LABEL_FRAGMENT = /* glsl */ `
  uniform sampler2D uAtlas;

  ${KIT_COMMON}
  ${KIT_GUARD}
  ${LABEL_LEVEL}

  varying vec2 vUv;
  varying float vAcross;
  varying vec3 vTint;
  varying float vShown;
  varying float vFade;

  void main() {
    // A slight negative bias keeps the minified glyphs from going soft.
    float ink = texture2D(uAtlas, vUv, -0.4).a;
    gl_FragColor = vec4(vTint * ink * labelLevel(vShown, vAcross) * vFade * guardText(), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/** Smoked tag backing in normal blending, with a single-pixel bevel along its foot. */
export const LABEL_HALO_FRAGMENT = /* glsl */ `
  ${KIT_COMMON}
  ${KIT_GUARD}
  ${KIT_SDF}
  ${LABEL_LEVEL}

  varying vec2 vCell;
  varying float vAspect;
  varying float vAcross;
  varying vec3 vTint;
  varying float vShown;
  varying float vFade;

  void main() {
    // In cell heights, with a device-pixel gutter around the cut glass.
    vec2 p = vec2(vCell.x * vAspect, vCell.y);
    float px = max(fwidth(p.y), 1e-4);
    float d = sdBox(p, vec2(vAspect, 1.0) * 0.5 - px, 0.07);
    float body = 1.0 - smoothstep(-0.5 * px, 0.5 * px, d);
    float bevel = smoothstep(-1.5 * px, -0.5 * px, d) * smoothstep(0.22, 0.4, -p.y);
    bevel *= 1.0 - smoothstep(0.14, 0.58, vAcross);
    vec3 glass = mix(${linearRgb("#08080E")}, vTint, bevel * 0.14);
    gl_FragColor = vec4(glass, body * 0.78 * labelLevel(vShown, vAcross) * vFade * guardText());
    ${EXPEDITION_FINISH}
  }
`;

/* -------------------------------- Uniforms -------------------------------- */

export function createKitUniforms(floorY: number) {
  return {
    uStory: { value: -1 },
    uTime: { value: 0 },
    uFlow: { value: 0 },
    uLevel: { value: 0 },
    uLive: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uPixelRatio: { value: 1 },
    /** View-space depths between which things fade out as the camera flies through them. */
    uNear: { value: new THREE.Vector2(1.4, 5.5) },
    uMirror: { value: 0 },
    uFloorY: { value: floorY },
    /** The free region in device px (left, bottom, right, top), and how softly light fades outside it. */
    uGuard: { value: new THREE.Vector4(-1e6, -1e6, 1e6, 1e6) },
    uGuardSoft: { value: 160 },
  };
}

export type KitUniforms = ReturnType<typeof createKitUniforms>;
