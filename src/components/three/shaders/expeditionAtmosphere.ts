import { EXPEDITION_FINISH, EXPEDITION_PALETTE, linearRgb } from "./expeditionKit";

/*
 * The world the roadmap expedition travels through: an obsidian plain under
 * a wide horizon, the road that runs out to it, a beacon and a floor plate at
 * every milestone, and smoked-glass fins and dust that give the flight its speed.
 *
 *   Sky       one screen-space pass anchored to the projected horizon: the
 *             hairline, a low haze in the tint of the stage being travelled,
 *             and the light on the horizon ahead, which widens as the road
 *             runs on but never comes nearer
 *   Floor     brushed obsidian and inset distance marks along the optical
 *             road, solid where the product ships and dashed where planned
 *   Beacons   a column of light at each milestone still ahead
 *   Plates    a ring on the floor under each exhibit, lit by it
 *   Dust      motes that wrap around the camera, so the density never thins
 *   Veil      the foot of the frame sinking into the page as the road ends
 *
 * Colours are scene-linear; three converts the result to the output space.
 */

/** Material and distant masonry shared by the hero, deployment stage and expedition. */
export const OBSIDIAN_SURFACE = /* glsl */ `
  // Long polishing strokes in the stone. Remove each frequency as it becomes subpixel.
  float brushedObsidian(vec2 p) {
    #ifdef LITE_ROOM
      return 0.62 + 0.08 * sin(p.x * 0.7 + p.y * 0.42);
    #else
      float grain = p.y * 23.0 + p.x * 0.72 + 2.4 * sin(p.x * 1.3 + p.y * 0.48);
      float footprint = fwidth(grain);
      float coarse = sin(grain) * (1.0 - smoothstep(0.7, 3.0, footprint));
      float fine = sin(grain * 2.7 + p.x) * (1.0 - smoothstep(0.7, 3.0, footprint * 2.7));
      float grainStrength = 0.58 + 0.34 * sin(p.x * 1.9 - p.y * 0.62);
      return 0.60 + grainStrength * (0.11 * coarse + 0.06 * fine) + 0.065 * sin(p.x * 0.7 + p.y * 0.42);
    #endif
  }

  // Stepped crowns on two scales occlude the light at the foot of the sky.
  float ridgeSilhouette(vec2 p, float frequency, float px) {
    float bay = p.x * frequency;
    float seed = fract(sin(floor(bay) * 47.13 + 19.7) * 4375.3);
    float across = abs(fract(bay) - 0.5);
    float shoulder = 0.24 + 0.19 * seed;
    float aa = px * frequency;
    float base = 1.0 - smoothstep(shoulder - aa, shoulder + aa, across);
    float crown = 1.0 - smoothstep(shoulder * 0.54 - aa, shoulder * 0.54 + aa, across);
    float height = (0.012 + 0.055 * seed * seed) * base + 0.021 * seed * crown;
    return 1.0 - smoothstep(height - px, height + px, p.y);
  }
`;

const ROOM_GUARD = /* glsl */ `
  uniform vec4 uGuard;
  uniform float uGuardSoft;

  float roomGuard() {
    vec2 away = max(uGuard.xy - gl_FragCoord.xy, gl_FragCoord.xy - uGuard.zw);
    return 1.0 - smoothstep(0.0, max(uGuardSoft, 1.0), max(away.x, away.y));
  }
`;

/* ----------------------------------- Sky ---------------------------------- */

export const SKY_VERTEX = /* glsl */ `
  varying vec2 vNdc;

  void main() {
    vNdc = position.xy;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

export const SKY_FRAGMENT = /* glsl */ `
  uniform float uHorizonY;
  uniform vec2 uVanish;
  uniform float uAspect;
  uniform float uPixel;
  uniform float uTime;
  uniform vec3 uTint;
  uniform float uDawn;

  varying vec2 vNdc;

  ${EXPEDITION_PALETTE}
  ${OBSIDIAN_SURFACE}
  ${ROOM_GUARD}

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  vec3 stars(vec2 p, float frequency, float threshold) {
    vec2 grid = p * frequency;
    vec2 id = floor(grid);
    float seed = hash21(id);
    if (seed < threshold) return vec3(0.0);
    vec2 offset = 0.18 + 0.64 * vec2(hash21(id + 7.3), hash21(id - 5.2));
    float dist = length(fract(grid) - offset);
    float aa = uPixel * frequency;
    float radius = 0.055 + 0.055 * hash21(id + 1.6);
    float disc = 1.0 - smoothstep(max(0.0, radius - aa * 0.5), radius + aa * 0.5, dist);
    vec3 hue = mix(MIST, GOLD, hash21(id + 2.8) * 0.55);
    return hue * disc * (radius / (radius + aa)) * (0.78 + 0.22 * sin(uTime * 0.42 + seed * 700.0));
  }

  void main() {
    // Horizon-relative height and distance from the road's vanishing point, in half viewport heights.
    float y = vNdc.y - uHorizonY;
    float x = (vNdc.x - uVanish.x) * uAspect;
    vec2 sky = vec2(x, y);
    float above = smoothstep(-0.02, 0.012, y);
    float clear = roomGuard();
    float wings = 1.0 - smoothstep(0.76, 1.0, abs(vNdc.x));
    vec3 dusk = mix(INDIGO, uTint, 0.50);
    vec3 warm = mix(EMBER, GOLD, 0.48);
    float reach = exp(-x * x * mix(4.2, 0.65, uDawn));

    float relief = smoothstep(0.055, 0.43, abs(x));
    vec2 skyline = vec2(x, abs(y));
    float nearRidge = ridgeSilhouette(skyline * vec2(1.0, 0.61), 3.8, uPixel);
    #ifdef LITE_ROOM
      float transmission = 1.0 - 0.78 * nearRidge * relief;
      float upperMist = 0.0;
    #else
      float farRidge = ridgeSilhouette(skyline + vec2(0.31, -0.02), 8.5, uPixel);
      float transmission = (1.0 - 0.40 * farRidge * relief) * (1.0 - 0.78 * nearRidge * relief);
      float shelf = y - 0.19 - 0.055 * sin(x * 2.7 + uTime * 0.025);
      float upperMist = exp(-shelf * shelf * 56.0) * exp(-x * x * 0.82);
    #endif
    float lowerMist = exp(-abs(y) * mix(20.0, 5.6, above));
    vec3 light = dusk * (0.047 * lowerMist + 0.016 * upperMist) * exp(-x * x * 0.26);
    light += warm * exp(-abs(y) * mix(32.0, 9.0, uDawn)) * reach * (0.009 + 0.20 * uDawn);
    light += mix(GOLD, MIST, 0.30) * exp(-abs(y) * 66.0 - x * x * 7.5) * (0.016 + 0.20 * uDawn);
    light *= mix(1.0, transmission, 0.25 + 0.75 * above);

    float line = exp(-pow(abs(y) / uPixel, 2.0) * 0.72);
    vec3 horizon = mix(mix(uTint, MIST, 0.30), warm, reach * (0.32 + 0.68 * uDawn));
    light += horizon * line * (0.08 + 0.23 * reach) * mix(0.22, 1.0, transmission) * clear;
    vec3 starlight = stars(sky + vec2(0.7, 0.24), 34.0, 0.981) * 0.17;
    #ifndef LITE_ROOM
      starlight += stars(sky * 0.88 - vec2(0.37, 0.11), 66.0, 0.992) * 0.085;
    #endif
    light += starlight * smoothstep(0.09, 0.38, y) * (1.0 - 0.55 * reach * uDawn);
    light *= mix(0.08, 1.0, clear) * wings;

    gl_FragColor = vec4(light, 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/* ---------------------------------- Floor --------------------------------- */

export const FLOOR_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vClip;

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
    vClip = gl_Position.xyw;
  }
`;

export const FLOOR_FRAGMENT = /* glsl */ `
  uniform float uFrontier;
  uniform float uDawn;
  uniform vec3 uTint;

  varying vec3 vWorld;
  varying vec3 vClip;

  ${EXPEDITION_PALETTE}
  ${OBSIDIAN_SURFACE}
  ${ROOM_GUARD}

  void main() {
    vec2 g = vWorld.xz;
    float distanceToEye = length(vWorld - cameraPosition);
    float fog = exp(-distanceToEye * 0.024);
    float reach = exp(-distanceToEye * 0.0115) * (1.0 - smoothstep(290.0, 400.0, distanceToEye));
    vec2 ndc = vClip.xy / vClip.z;
    float margins = (1.0 - smoothstep(0.70, 0.97, abs(ndc.x))) * smoothstep(-0.98, -0.56, ndc.y);
    vec3 reflection = mix(mix(INDIGO, uTint, 0.60), GOLD, 0.46 * uDawn);
    float polish = brushedObsidian(g);
    float grazing = 1.0 - clamp((cameraPosition.y - vWorld.y) / max(distanceToEye, 0.01), 0.0, 1.0);
    float corridor = exp(-g.x * g.x * 0.017);
    float sheen = exp(-abs(g.x + 0.35 * sin(g.y * 0.24)) * 0.48);
    vec3 light = reflection * polish * (0.014 * corridor + 0.055 * sheen * grazing) * fog;

    // Recessed transverse sills catch the light in pairs along the road shoulders.
    float sill = abs(fract(g.y / 9.0 + 0.5) - 0.5) * 9.0;
    float dz = max(fwidth(g.y), 0.015);
    float threshold = (1.0 - smoothstep(0.028, 0.06 + dz, sill)) * (1.0 - smoothstep(0.35, 1.9, dz));
    float shoulders = smoothstep(1.25, 2.15, abs(g.x)) * (1.0 - smoothstep(4.5, 6.7, abs(g.x)));
    light += mix(uTint, MIST, 0.24) * shoulders * threshold * (0.022 + 0.020 * polish) * fog;

    // The road: solid as far as the product ships (uFrontier), dashed where it is planned.
    float px = max(fwidth(g.x), 1e-4);
    float road = 1.0 - smoothstep(px * 0.7, px * 2.2, abs(g.x));
    float cells = g.y * 0.42;
    float dashPx = max(fwidth(cells), 1e-4) * 0.5;
    float dashed = 1.0 - smoothstep(0.25 - dashPx, 0.25 + dashPx, abs(fract(cells) - 0.5));
    dashed = mix(dashed, 0.5, smoothstep(0.12, 0.35, dashPx));
    float planned = 1.0 - smoothstep(uFrontier - 2.0, uFrontier, g.y);
    light += mix(MIST, uTint, 0.42) * road * mix(0.85, dashed * 0.68, planned) * 0.54 * reach;
    gl_FragColor = vec4(light * margins * mix(0.065, 1.0, roomGuard()), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/* ------------------------------- Flanking fins ---------------------------- */

export const FIN_VERTEX = /* glsl */ `
  attribute vec2 aBay; // z of the footing, reflectance of this face
  uniform float uSpan;
  varying vec2 vUv;
  varying float vFace;
  varying float vFog;

  void main() {
    // Wrap the footing once for all four corners, including the return face.
    float behind = mod(cameraPosition.z + 12.0 - aBay.x, uSpan) - 12.0;
    vec3 world = position + vec3(0.0, 0.0, cameraPosition.z - behind);
    vFog = smoothstep(0.0, 15.0, behind) * (1.0 - smoothstep(uSpan - 52.0, uSpan - 13.0, behind));
    vUv = uv;
    vFace = aBay.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

export const FIN_FRAGMENT = /* glsl */ `
  uniform vec3 uTint;
  uniform float uDawn;
  varying vec2 vUv;
  varying float vFace;
  varying float vFog;
  ${EXPEDITION_PALETTE}
  ${ROOM_GUARD}

  void main() {
    float bevel = 1.0 - smoothstep(0.0, max(fwidth(vUv.x), 0.006) * 1.2, vUv.x);
    float crown = smoothstep(0.55, 1.0, vUv.y);
    vec3 tint = mix(mix(INDIGO, uTint, 0.54), GOLD, 0.46 * uDawn);
    float reflectance = abs(vFace);
    vec3 face = mix(${linearRgb("#080810")}, tint, reflectance * (0.008 + crown * 0.015));
    face += tint * bevel * (0.018 + 0.038 * crown) * reflectance;
    float opacity = (0.45 + reflectance * 0.28) * vFog * mix(0.09, 1.0, roomGuard());
    if (vFace < 0.0) opacity *= 0.40 * (1.0 - smoothstep(0.0, 0.60, vUv.y));
    gl_FragColor = vec4(face, opacity);
    ${EXPEDITION_FINISH}
  }
`;

/* --------------------------------- Beacons -------------------------------- */

/*
 * One camera-facing column per milestone, standing on the plain at its
 * station. It is the exhibit seen from afar: it fades out as the camera
 * comes within uClear of the station and the exhibit itself takes over.
 */
export const BEACON_VERTEX = /* glsl */ `
  attribute float iZ;
  attribute vec4 iTint;

  uniform float uFloorY;
  uniform vec2 uSize;
  uniform vec2 uClear;

  varying vec2 vP;
  varying vec4 vTint;
  varying float vFade;

  void main() {
    vec3 foot = vec3(0.0, uFloorY, iZ);
    vec4 mv = viewMatrix * vec4(foot + vec3(0.0, (position.y * 0.5 + 0.5) * uSize.y, 0.0), 1.0);
    mv.x += position.x * uSize.x;
    float away = length((viewMatrix * vec4(0.0, 0.0, iZ, 1.0)).xyz);

    vP = position.xy;
    vTint = iTint;
    vFade = smoothstep(uClear.x, uClear.y, away) * exp(-away * 0.0072);
    gl_Position = vFade < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  }
`;

export const BEACON_FRAGMENT = /* glsl */ `
  uniform vec2 uSize;

  varying vec2 vP;
  varying vec4 vTint;
  varying float vFade;

  ${EXPEDITION_PALETTE}

  void main() {
    float px = max(fwidth(vP.x), 1e-5);
    float h = vP.y * 0.5 + 0.5;
    // A hairline of light rising from the plain, with a soft sheath near its foot.
    float column = (1.0 - smoothstep(px * 0.65, px * 1.7, abs(vP.x))) * (0.3 + 0.7 * exp(-h * 2.4)) * (1.0 - smoothstep(0.715, 0.727, h));
    float sheath = exp(-abs(vP.x) * uSize.x * 9.0 - h * 5.0) * 0.16;
    // Its head: a small diamond, solid once the milestone ships (tint.a).
    vec2 q = vec2(vP.x * uSize.x, (h - 0.78) * uSize.y);
    float d = (abs(q.x) + abs(q.y) - 0.17) * 0.7071;
    float aa = max(fwidth(d), 1e-5);
    float head = (1.0 - smoothstep(aa * 0.6, aa * 1.9, abs(d))) + (1.0 - smoothstep(-aa, aa, d)) * (0.2 + 0.6 * vTint.a);
    float halo = exp(-dot(q, q) * 7.5) * 0.18;
    float envelope = (1.0 - smoothstep(0.66, 0.98, abs(vP.x))) * smoothstep(0.0, 0.035, h) * (1.0 - smoothstep(0.86, 0.99, h));

    vec3 color = vTint.rgb * (column + sheath) + mix(vTint.rgb, MIST, 0.4) * (head + halo);
    gl_FragColor = vec4(color * envelope * vFade, 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/* --------------------------------- Plates --------------------------------- */

/** A ring on the floor under each exhibit: iStation = (z, energy 0..1). */
export const PLATE_VERTEX = /* glsl */ `
  attribute vec2 iStation;
  attribute vec3 iTint;

  uniform float uFloorY;
  uniform float uSize;

  varying vec2 vP;
  varying vec3 vTint;
  varying float vEnergy;
  varying float vFog;

  void main() {
    vec3 world = vec3(position.x * uSize, uFloorY, iStation.x + position.y * uSize);
    vec4 mv = viewMatrix * vec4(world, 1.0);
    vP = position.xy * uSize;
    vTint = iTint;
    vEnergy = iStation.y;
    vFog = exp(-pow(length(mv.xyz) * 0.023, 2.0));
    gl_Position = projectionMatrix * mv;
  }
`;

export const PLATE_FRAGMENT = /* glsl */ `
  varying vec2 vP;
  varying vec3 vTint;
  varying float vEnergy;
  varying float vFog;

  ${EXPEDITION_PALETTE}
  ${OBSIDIAN_SURFACE}
  ${ROOM_GUARD}

  void main() {
    float r = length(vP);
    float px = max(fwidth(r), 1e-5);
    float angle = atan(vP.y, vP.x);
    float ring = 1.0 - smoothstep(px * 0.7, px * 2.2, abs(r - 3.9));
    float inner = 1.0 - smoothstep(px * 0.7, px * 2.2, abs(r - 0.7));
    // Survey ticks around the ring, every fifteen degrees.
    float cell = fract(angle / 6.28318530718 * 24.0);
    float apx = px / max(r, 1e-3) * 24.0 / 6.28318530718;
    float ticks = (1.0 - smoothstep(apx, apx * 3.0, abs(cell - 0.5))) * step(3.9, r) * (1.0 - step(4.25, r));
    // The exhibit above spills its light onto the plain.
    float pool = exp(-r * r * 0.13);

    vec3 color = vTint * (ring * (0.12 + 0.30 * vEnergy) + inner * 0.17 + ticks * 0.15);
    color += vTint * pool * (0.015 + 0.10 * vEnergy) * brushedObsidian(vP);
    gl_FragColor = vec4(color * vFog * (1.0 - smoothstep(4.45, 4.95, r)) * mix(0.08, 1.0, roomGuard()), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/* ---------------------------------- Dust ---------------------------------- */

/*
 * Motes in a tunnel around the road. Each keeps its place in the world but
 * the field wraps around the camera every uSpan units, so there is always
 * dust ahead however far the road runs.
 */
export const DUST_VERTEX = /* glsl */ `
  attribute float aSeed;

  uniform float uTime;
  uniform float uScale;
  uniform float uCameraZ;
  uniform float uSpan;

  varying float vFade;

  void main() {
    vec3 p = position;
    float span = mix(uSpan * 1.6, uSpan, step(0.55, aSeed));
    p.z = uCameraZ + 8.0 - mod(uCameraZ + 8.0 - position.z, span);
    p.x += sin(uTime * 0.11 + aSeed * 40.0) * (0.09 + 0.2 * aSeed);
    p.y += sin(uTime * 0.17 + aSeed * 71.0) * 0.12;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    float depth = max(-mv.z, 0.01);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uScale * (0.5 + aSeed) / depth, 1.0, 5.0);
    // Motes fade in a little way ahead of the lens and out toward the far end of the field.
    vFade = smoothstep(1.5, 7.0, depth) * (1.0 - smoothstep(span * 0.52, span * 0.85, uCameraZ - p.z)) * (0.21 + 0.62 * aSeed);
    if (vFade < 0.002) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
    }
  }
`;

export const DUST_FRAGMENT = /* glsl */ `
  uniform vec3 uTint;

  varying float vFade;

  ${EXPEDITION_PALETTE}
  ${ROOM_GUARD}

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c);
    float disc = exp(-r2 * 18.0) * (1.0 - smoothstep(0.13, 0.24, r2));
    gl_FragColor = vec4(mix(uTint, MIST, 0.52) * disc * vFade * 0.40 * mix(0.12, 1.0, roomGuard()), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/* ---------------------------------- Veil ---------------------------------- */

/*
 * The hand-over at the end of the road: the lower part of the frame sinks
 * into the page's own obsidian, so the stage meets whatever follows it
 * without an edge. One blended quad drawn last, on the sky's vertex shader:
 * it costs nothing in layout and nothing to rasterise.
 */
export const VEIL_FRAGMENT = /* glsl */ `
  uniform float uVeil;

  varying vec2 vNdc;

  void main() {
    float cover = 1.0 - smoothstep(0.03, 0.44, vNdc.y * 0.5 + 0.5);
    gl_FragColor = vec4(${linearRgb("#06060A")}, cover * uVeil);
    ${EXPEDITION_FINISH}
  }
`;
