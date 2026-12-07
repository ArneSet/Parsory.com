import * as THREE from "three";
import { KIT_STATION_Y } from "@/components/story/choreography";
import { OBSIDIAN_SURFACE } from "./expeditionAtmosphere";

/*
 * The open stage of Movement II: a luminous obsidian floor under the hosted
 * surface, the horizon it runs out to, and the bloom the camera passes
 * through on its way down the beam. All additive.
 *
 *   Atmosphere   one screen-space pass anchored to the projected horizon: a
 *                hairline with a low haze, plus the break's flare around the
 *                beam. Costs nothing while both are off (the mesh is hidden).
 *   Floor        brushed slate catches the storefront and core in separate
 *                pools. Slow pressure rings travel through their reflections.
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
  ${OBSIDIAN_SURFACE}

  void main() {
    // Horizon-relative height (1 = half the viewport) and distance from the beam (same unit).
    float y = vNdc.y - uHorizonY;
    float x = (vNdc.x - uBeamX) * uAspect;

    float wings = smoothstep(-0.88, -0.24, vNdc.x) * (1.0 - smoothstep(0.66, 0.86, vNdc.x));
    float lateral = exp(-x * x * 0.85) * wings;
    float line = exp(-pow(abs(y) / uPixel, 2.0) * 0.5);
    vec3 horizonTint = mix(mix(INDIGO, MIST, 0.34), mix(EMBER, GOLD, 0.32), exp(-abs(x) * 1.6) * (0.35 + 0.65 * uWarmth));
    vec2 sky = vec2(x, y);
    float nearRidge = ridgeSilhouette(sky * vec2(1.0, 0.76), 3.7, uPixel);
    float relief = smoothstep(0.10, 0.55, abs(x));
    #ifdef LITE_ROOM
      float transmission = 1.0 - 0.62 * nearRidge * relief;
      float strata = 0.0;
    #else
      float farRidge = ridgeSilhouette(sky + vec2(0.46, -0.008), 8.0, uPixel);
      float transmission = (1.0 - 0.34 * farRidge * relief) * (1.0 - 0.62 * nearRidge * relief);
      float shelf = y - 0.15 - 0.035 * sin(x * 3.0);
      float strata = exp(-shelf * shelf * 82.0) * exp(-x * x * 0.9);
    #endif
    float haze = exp(-abs(y) * mix(23.0, 6.8, smoothstep(-0.015, 0.015, y)));
    // At the blueprint station the eye is already in the haze. The horizon line
    // itself arrives with the hosted surface on the original stage clock.
    float descent = 1.0 - smoothstep(2.0, 7.0, cameraPosition.y - (${KIT_STATION_Y.toFixed(1)}));
    vec3 light = mix(INDIGO, horizonTint, 0.46) * (0.038 * haze + 0.012 * strata) * transmission * max(uStage, 0.42 * descent);
    light += horizonTint * line * 0.32 * mix(0.45, 1.0, transmission) * uStage;
    light *= lateral;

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
  varying vec3 vClip;

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
    vClip = gl_Position.xyw;
  }
`;

export const FLOOR_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uStage;
  uniform float uLive;
  uniform vec2 uStorefront;

  varying vec3 vWorld;
  varying vec3 vClip;

  ${PALETTE}
  ${OBSIDIAN_SURFACE}

  void main() {
    vec2 g = vWorld.xz;
    vec2 ndc = vClip.xy / vClip.z;
    float margins = (1.0 - smoothstep(0.63, 0.92, abs(ndc.x))) * smoothstep(-0.96, -0.46, ndc.y);
    float distanceToEye = length(vWorld - cameraPosition);
    float fog = exp(-distanceToEye * 0.038);
    float polish = brushedObsidian(g);
    vec2 fromSurface = g - vec2(0.0, 0.4);
    vec2 fromStore = g - uStorefront;
    float pool = exp(-dot(fromSurface * vec2(0.34, 0.085), fromSurface));
    float storePool = exp(-dot(fromStore * vec2(0.60, 0.16), fromStore));
    vec3 ember = mix(EMBER, GOLD, 0.21);
    vec3 light = ember * pool * (0.018 + 0.16 * uLive) * polish;
    light += mix(INDIGO, MIST, 0.17) * storePool * (0.024 + 0.048 * polish);
    float grazing = 1.0 - clamp((cameraPosition.y - vWorld.y) / max(distanceToEye, 0.01), 0.0, 1.0);
    float basin = exp(-abs(g.x) / (3.4 + distanceToEye * 0.1)) * (1.0 - smoothstep(38.0, 76.0, length(g)));
    light += mix(INDIGO, MIST, 0.12) * grazing * basin * polish * 0.032;
    float glint = exp(-abs(fromSurface.x + 0.12 * sin(g.y * 0.82)) * 2.7 - abs(fromSurface.y) * 0.28);
    light += GOLD * glint * polish * 0.042 * uLive;

    // Pairs of short survey marks are inset into the stage, on either side of the emitter.
    float tick = abs(fract(g.y * 0.65 + 0.5) - 0.5);
    float tickPx = max(fwidth(g.y * 0.65), 0.008);
    float inlay = (1.0 - smoothstep(0.0, tickPx, tick)) * (1.0 - smoothstep(0.12, 0.26, abs(abs(g.x) - 2.15)));
    light += MIST * inlay * exp(-g.y * g.y * 0.13) * 0.015;

    float radial = length(fromSurface);
    float cycles = radial * 0.48 - uTime * 0.12;
    float ringPx = max(fwidth(cycles), 0.008);
    float ring = 1.0 - smoothstep(0.003, 0.009 + ringPx, abs(fract(cycles) - 0.5));
    ring *= (1.0 - smoothstep(0.09, 0.4, ringPx)) * smoothstep(0.18, 0.62, radial) * exp(-radial * 0.34);
    light += mix(ember, INDIGO, smoothstep(1.0, 6.5, radial)) * ring * (0.03 + 0.065 * polish) * uLive;

    gl_FragColor = vec4(light * fog * margins * uStage, 1.0);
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
