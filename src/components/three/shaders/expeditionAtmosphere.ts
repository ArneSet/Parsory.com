import { EXPEDITION_FINISH, EXPEDITION_PALETTE, linearRgb } from "./expeditionKit";

/*
 * The world the roadmap expedition travels through: an obsidian plain under
 * a wide horizon, the road that runs out to it, a beacon and a floor plate at
 * every milestone, and dust that gives the flight its speed. All additive.
 *
 *   Sky       one screen-space pass anchored to the projected horizon: the
 *             hairline, a low haze in the tint of the stage being travelled,
 *             and the light on the horizon ahead, which widens as the road
 *             runs on but never comes nearer
 *   Floor     an analytic grid that fades with distance and the road down
 *             its middle: solid where the product ships, dashed where it is
 *             planned, all the way to the horizon
 *   Beacons   a column of light at each milestone still ahead
 *   Plates    a ring on the floor under each exhibit, lit by it
 *   Dust      motes that wrap around the camera, so the density never thins
 *   Veil      the foot of the frame sinking into the page as the road ends
 *
 * Colours are scene-linear; three converts the result to the output space.
 */

const GRID = /* glsl */ `
  // Anti-aliased grid coverage; fades out where the lines get denser than the pixel grid.
  float gridLines(vec2 g) {
    vec2 d = max(fwidth(g), vec2(1e-4));
    vec2 dist = abs(fract(g - 0.5) - 0.5) / d;
    float lines = 1.0 - min(min(dist.x, dist.y), 1.0);
    return lines * (1.0 - smoothstep(0.22, 0.7, max(d.x, d.y)));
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
  uniform vec4 uGuard;
  uniform float uGuardSoft;

  varying vec2 vNdc;

  ${EXPEDITION_PALETTE}

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    // Horizon-relative height and distance from the road's vanishing point, in half viewport heights.
    float y = vNdc.y - uHorizonY;
    float x = (vNdc.x - uVanish.x) * uAspect;
    float above = step(0.0, y);
    float lateral = 1.0 - smoothstep(0.5, 2.6, abs(x));
    vec3 warm = mix(EMBER, GOLD, 0.5);

    // The hairline stops short of the words: it never strikes through the copy or the rail.
    vec2 away = max(max(uGuard.xy - gl_FragCoord.xy, gl_FragCoord.xy - uGuard.zw), vec2(0.0));
    float clear = 1.0 - smoothstep(0.0, uGuardSoft * 0.3, max(away.x, away.y));
    float line = exp(-pow(y / uPixel, 2.0) * 0.5);
    vec3 lineTint = mix(mix(uTint, MIST, 0.45), warm, exp(-abs(x) * 1.5) * (0.2 + 0.8 * uDawn));
    vec3 light = lineTint * line * (0.04 + 0.5 * lateral) * mix(0.06, 1.0, clear);

    // Soft volumetric obsidian dome: atmospheric depth behind the exhibits, never a harsh wash.
    float haze = exp(-max(y, 0.0) * 4.8) * above;
    float mistDome = exp(-max(y, 0.0) * 2.1) * exp(-x * x * 0.55) * above;
    float under = exp(min(y, 0.0) * 16.0) * (1.0 - above);
    light += mix(uTint, INDIGO, 0.48) * (haze * 0.085 + mistDome * 0.032 + under * 0.042) * lateral;

    // The light on the horizon ahead: a low, hot band that never comes nearer and never rises into a wash.
    // It only widens along the horizon as the road runs on, warm where it is strong and nowhere else.
    float reach = exp(-x * x * mix(2.8, 0.34, uDawn));
    float band = exp(-max(y, 0.0) * mix(26.0, 12.0, uDawn)) * above;
    float core = exp(-max(y, 0.0) * 64.0) * exp(-x * x * mix(9.0, 1.5, uDawn)) * above;
    light += warm * band * reach * (0.04 + 0.42 * uDawn);
    light += mix(GOLD, MIST, 0.55) * core * (0.08 + 0.5 * uDawn);
    light += warm * exp(min(y, 0.0) * 34.0) * (1.0 - above) * reach * 0.07 * uDawn;

    // A few fixed stars: low contrast, barely breathing.
    vec2 sky = vec2(x, y) * 70.0;
    float seed = hash21(floor(sky));
    vec2 inCell = fract(sky) - 0.5;
    float star = step(0.992, seed) * exp(-dot(inCell, inCell) * 40.0) * above * smoothstep(0.06, 0.5, y);
    light += MIST * star * (0.12 + 0.1 * sin(uTime * 0.7 + seed * 90.0));

    gl_FragColor = vec4(light, 1.0);
    ${EXPEDITION_FINISH}
  }
`;

/* ---------------------------------- Floor --------------------------------- */

export const FLOOR_VERTEX = /* glsl */ `
  varying vec3 vWorld;

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const FLOOR_FRAGMENT = /* glsl */ `
  uniform float uFrontier;
  uniform vec3 uTint;

  varying vec3 vWorld;

  ${EXPEDITION_PALETTE}
  ${GRID}

  void main() {
    vec2 g = vWorld.xz;
    float distanceToEye = length(vWorld - cameraPosition);
    float fog = exp(-pow(distanceToEye * 0.025, 2.0));
    // The road is a light of its own: it carries much further than the floor detail.
    float reach = exp(-distanceToEye * 0.0115);

    // Architectural obsidian glass plain: whisper-fine coordinate hairlines stay
    // strictly inside a narrow corridor around the road, dissolving cleanly into
    // dark velvet obsidian toward the edges instead of an endless wireframe grid.
    float corridor = exp(-pow(abs(g.x) / 8.2, 2.0));
    vec3 gridTint = mix(INDIGO, uTint, 0.52);
    vec3 light = gridTint * (gridLines(g * 0.5) * 0.004 + gridLines(g * 0.125) * 0.011) * corridor * fog;

    // Wet-obsidian specular reflection sheen pooling along the corridor and horizon.
    float sheen = exp(-abs(g.x) * 0.13) * exp(-distanceToEye * 0.022);
    float contour = 0.5 + 0.5 * sin(g.y * 0.16);
    light += mix(INDIGO, uTint, 0.62) * sheen * (0.018 + 0.008 * contour);

    // The road: solid as far as the product ships (uFrontier), dashed where it is planned.
    float px = max(fwidth(g.x), 1e-4);
    float road = 1.0 - smoothstep(px * 0.7, px * 2.2, abs(g.x));
    float cells = g.y * 0.42;
    float dashed = mix(step(0.5, fract(cells)), 0.5, smoothstep(0.2, 0.55, fwidth(cells)));
    float planned = 1.0 - smoothstep(uFrontier - 2.0, uFrontier, g.y);
    light += mix(MIST, uTint, 0.42) * road * mix(0.85, dashed * 0.68, planned) * 0.54 * reach;
    light += uTint * exp(-abs(g.x) * 1.7) * 0.036 * fog;
    // Two delicate optical track shoulders bordering the corridor.
    float rails = 1.0 - smoothstep(px * 0.7, px * 2.2, abs(abs(g.x) - 5.6));
    light += mix(MIST, uTint, 0.45) * rails * 0.032 * fog;

    gl_FragColor = vec4(light, 1.0);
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
    gl_Position = projectionMatrix * mv;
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
    float column = (1.0 - smoothstep(px * 0.7, px * 2.2, abs(vP.x))) * (0.3 + 0.7 * exp(-h * 2.4)) * (1.0 - smoothstep(0.9, 0.94, h));
    float sheath = exp(-abs(vP.x) * 7.0) * exp(-h * 4.0) * 0.22;
    // Its head: a small diamond, solid once the milestone ships (tint.a).
    vec2 q = vec2(vP.x * uSize.x, (h - 0.955) * uSize.y);
    float d = (abs(q.x) + abs(q.y) - 0.17) * 0.7071;
    float aa = max(fwidth(d), 1e-5);
    float head = (1.0 - smoothstep(aa * 0.6, aa * 1.9, abs(d))) + (1.0 - smoothstep(-aa, aa, d)) * (0.2 + 0.6 * vTint.a);
    float halo = exp(-dot(q, q) * 5.0) * 0.3;

    vec3 color = vTint.rgb * (column + sheath) + mix(vTint.rgb, MIST, 0.4) * (head + halo);
    gl_FragColor = vec4(color * vFade, 1.0);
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

    vec3 color = vTint * (ring * (0.28 + 0.5 * vEnergy) + inner * 0.3 + ticks * 0.3);
    color += vTint * pool * (0.012 + 0.11 * vEnergy);
    gl_FragColor = vec4(color * vFog * (1.0 - smoothstep(4.6, 5.0, r)), 1.0);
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
    p.z = uCameraZ + 8.0 - mod(uCameraZ + 8.0 - position.z, uSpan);
    p.x += sin(uTime * 0.11 + aSeed * 40.0) * 0.3;
    p.y += sin(uTime * 0.17 + aSeed * 71.0) * 0.12;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    float depth = max(-mv.z, 0.01);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uScale * (0.5 + aSeed) / depth, 1.0, 5.0);
    // Motes fade in a little way ahead of the lens and out toward the far end of the field.
    vFade = smoothstep(1.5, 6.0, depth) * (1.0 - smoothstep(uSpan * 0.55, uSpan * 0.9, depth)) * (0.3 + 0.7 * aSeed);
  }
`;

export const DUST_FRAGMENT = /* glsl */ `
  uniform vec3 uTint;

  varying float vFade;

  ${EXPEDITION_PALETTE}

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float disc = exp(-dot(c, c) * 18.0);
    gl_FragColor = vec4(mix(uTint, MIST, 0.55) * disc * vFade * 0.5, 1.0);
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
