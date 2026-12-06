import * as THREE from "three";

/*
 * The open stage of Movement II: a luminous obsidian floor under the hosted
 * surface, the horizon it runs out to, and the bloom the camera passes
 * through on its way down the beam. All additive.
 *
 *   Atmosphere   one screen-space pass anchored to the projected horizon: a
 *                hairline with a low haze, plus the break's flare around the
 *                beam. Costs nothing while both are off (the mesh is hidden).
 *   Floor        an analytic grid that fades with distance, a pool of light
 *                under the live surface, and slow rings that leave it once it
 *                is live.
 *
 * Colours are scene-linear; three converts the result to the output space.
 */

function linear(hex: string): string {
  const { r, g, b } = new THREE.Color(hex);
  return `vec3(${r.toFixed(6)}, ${g.toFixed(6)}, ${b.toFixed(6)})`;
}

const PALETTE = /* glsl */ `
  const vec3 MIST = ${linear("#E6E9F5")};
  const vec3 INDIGO = ${linear("#6A5CFF")};
  const vec3 EMBER = ${linear("#FF8A3D")};
  const vec3 GOLD = ${linear("#FFC871")};
`;

/* ------------------------------- Atmosphere ------------------------------- */

export const ATMOSPHERE_VERTEX = /* glsl */ `
  varying vec2 vNdc;

  void main() {
    vNdc = position.xy;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

export const ATMOSPHERE_FRAGMENT = /* glsl */ `
  uniform float uHorizonY;
  uniform float uBeamX;
  uniform float uAspect;
  uniform float uPixel;
  uniform float uStage;
  uniform float uWarmth;
  uniform float uFlare;

  varying vec2 vNdc;

  ${PALETTE}

  void main() {
    // Horizon-relative height (1 = half the viewport) and distance from the beam (same unit).
    float y = vNdc.y - uHorizonY;
    float x = (vNdc.x - uBeamX) * uAspect;

    /* The horizon: one hairline, warm where the beam meets it, and a low haze above it. */
    float lateral = 1.0 - smoothstep(0.5, 2.4, abs(x));
    // It dies out before the frame's edges, so it never strikes through the act rail standing there.
    lateral *= 1.0 - smoothstep(0.66, 0.9, abs(vNdc.x));
    float line = exp(-pow(y / uPixel, 2.0) * 0.5);
    vec3 lineTint = mix(mix(INDIGO, MIST, 0.5), mix(EMBER, GOLD, 0.3), exp(-abs(x) * 1.6) * (0.35 + 0.65 * uWarmth));
    vec3 light = lineTint * line * (0.03 + 0.47 * lateral);
    float haze = exp(-max(y, 0.0) * 7.5) * step(0.0, y);
    float under = exp(min(y, 0.0) * 26.0) * (1.0 - step(0.0, y));
    light += mix(INDIGO, EMBER, 0.55 * uWarmth * exp(-abs(x) * 1.2)) * (haze * 0.05 + under * 0.03) * lateral;
    light *= uStage;

    /* The break: a tight shaft of light around the beam, a white-hot filament and an anamorphic streak. */
    float shaft = exp(-x * x * 15.0);
    float bloom = exp(-abs(x) * 2.3);
    float filament = exp(-x * x * 110.0);
    float streak = exp(-abs(vNdc.y) * 8.5) * exp(-abs(x) * 0.75);
    vec3 flare = mix(EMBER, GOLD, 0.5) * (shaft * 0.36 + bloom * 0.085);
    flare += mix(GOLD, MIST, 0.7) * (filament * 0.42 + streak * 0.15);
    // The far wings cool to indigo: the brand's two lights, not an orange wash.
    flare += INDIGO * exp(-abs(x) * 0.85) * (0.045 + 0.05 * streak);
    light += flare * uFlare;

    gl_FragColor = vec4(light, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createAtmosphereUniforms() {
  return {
    uHorizonY: { value: 0 },
    uBeamX: { value: 0 },
    uAspect: { value: 1.6 },
    uPixel: { value: 0.002 },
    uStage: { value: 0 },
    uWarmth: { value: 0 },
    uFlare: { value: 0 },
  };
}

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
  uniform float uTime;
  uniform float uStage;
  uniform float uLive;
  uniform vec2 uStorefront;

  varying vec3 vWorld;

  ${PALETTE}

  // Anti-aliased grid coverage; fades out where the lines get denser than the pixel grid.
  float gridLines(vec2 g) {
    vec2 d = max(fwidth(g), vec2(1e-4));
    vec2 dist = abs(fract(g - 0.5) - 0.5) / d;
    float lines = 1.0 - min(min(dist.x, dist.y), 1.0);
    return lines * (1.0 - smoothstep(0.22, 0.7, max(d.x, d.y)));
  }

  void main() {
    vec2 g = vWorld.xz;
    float radial = length(g);
    float distanceToEye = length(vWorld - cameraPosition);
    float fog = exp(-pow(distanceToEye * 0.03, 2.0));

    vec3 light = MIST * (gridLines(g * 0.5) * 0.018 + gridLines(g * 0.125) * 0.034);

    // A pool of light under the hosted surface, and a cooler, fainter one under the storefront.
    vec2 fromSurface = g - vec2(0.0, 0.4);
    float pool = exp(-dot(fromSurface, fromSurface) * 0.16);
    vec2 fromStore = g - uStorefront;
    float storePool = exp(-dot(fromStore, fromStore) * 0.4);
    light += mix(EMBER, GOLD, 0.25) * pool * (0.02 + 0.2 * uLive);
    light += mix(INDIGO, MIST, 0.3) * storePool * 0.035;

    // Once live, rings leave the surface and thin out across the floor.
    float wave = fract(radial * 0.42 - uTime * 0.085);
    float width = max(fwidth(radial * 0.42), 1e-4);
    float ringLine = 1.0 - smoothstep(width * 0.6, width * 2.2, abs(wave - 0.5));
    light += mix(EMBER, INDIGO, smoothstep(1.5, 11.0, radial)) * ringLine * exp(-radial * 0.13) * 0.16 * uLive;

    gl_FragColor = vec4(light * fog * uStage, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createFloorUniforms() {
  return {
    uTime: { value: 0 },
    uStage: { value: 0 },
    uLive: { value: 0 },
    uStorefront: { value: new THREE.Vector2(-4, -0.6) },
  };
}
