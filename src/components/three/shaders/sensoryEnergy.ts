import { GLSL_BRAND, hexToRgbVector } from "@/components/three/shaders/sensoryCommon";

/*
 * Light-only effects (focal laser, energy motes, baseplate underglow and the
 * perceive scan sheet). All are drawn with additive blending; they emit a
 * fraction of their luminance as alpha so the transparent canvas stays close
 * to valid premultiplied output when the browser composites it.
 */

/* ------------------------- Volumetric focal laser ----------------------- */

export const BEAM_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying float vY;

  void main() {
    vY = uv.y;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

/*
 * The laser is drawn as one segment per gap between strata (so each plate
 * can be composited *over* the light below it). uSegStart/uSegEnd map a
 * segment's local 0..1 height onto the full beam, keeping fades and flow
 * continuous across segments.
 */
export const BEAM_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uFalloff;
  uniform float uCore;
  uniform float uSegStart;
  uniform float uSegEnd;

  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying float vY;

  ${GLSL_BRAND}

  void main() {
    // Horizontal view vector keeps the cylinder's profile volumetric at any
    // camera elevation: 1 along the visible axis, 0 at the silhouette.
    vec3 toCamera = cameraPosition - vWorldPos;
    vec3 viewH = normalize(vec3(toCamera.x, 0.0, toCamera.z) + vec3(1e-5));
    float facing = abs(dot(normalize(vNormalW), viewH));
    float profile = pow(facing, uFalloff);

    float y = mix(uSegStart, uSegEnd, vY);
    float base = smoothstep(0.0, 0.04, y);
    float top = 1.0 - smoothstep(0.62, 1.0, y);
    float flow = 0.72 + 0.28 * sin(y * 46.0 - uTime * 7.5) * sin(y * 17.0 - uTime * 3.3 + 1.7);

    vec3 color = mix(EMBER, GOLD, profile) + vec3(1.0, 0.96, 0.88) * pow(facing, 14.0) * uCore;
    vec3 light = min(color * profile * base * top * flow * uIntensity, vec3(1.0));
    gl_FragColor = vec4(light, max(light.r, max(light.g, light.b)) * 0.35);
  }
`;

/* ------------------------------ Energy motes ---------------------------- */

export const MOTES_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uHeight;
  uniform float uIntensity;
  uniform float uPixelRatio;

  // position.x = orbit radius, position.y = rise phase, position.z = size seed
  attribute float aSeed;
  attribute float aSpeed;

  varying float vAlpha;
  varying float vHeat;

  void main() {
    float rise = fract(position.y + uTime * aSpeed);
    float angle = aSeed * 6.2831 + uTime * (0.25 + aSeed * 0.35);
    float radius = position.x * (0.75 + 0.25 * sin(uTime * 0.8 + aSeed * 9.0));
    vec3 pos = vec3(cos(angle) * radius, rise * uHeight, sin(angle) * radius);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = (18.0 + 30.0 * position.z) * uPixelRatio / max(-mvPosition.z, 0.5);

    vAlpha = smoothstep(0.0, 0.12, rise) * (1.0 - smoothstep(0.68, 1.0, rise)) * uIntensity;
    vHeat = 1.0 - rise;
  }
`;

export const MOTES_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying float vHeat;

  ${GLSL_BRAND}

  void main() {
    float r = length(gl_PointCoord - 0.5);
    float disc = smoothstep(0.5, 0.0, r);
    disc *= disc;
    float a = disc * vAlpha;
    if (a < 0.003) discard;
    vec3 light = mix(EMBER, GOLD, 0.2 + vHeat * 0.6) * a;
    gl_FragColor = vec4(light, a * 0.35);
  }
`;

/* ---------------------------- Baseplate underglow ----------------------- */

export const UNDERGLOW_VERTEX = /* glsl */ `
  varying vec2 vLocal;

  void main() {
    vLocal = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const UNDERGLOW_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;

  varying vec2 vLocal;

  ${GLSL_BRAND}

  void main() {
    float r = length(vLocal * vec2(0.62, 0.9));
    float glow = exp(-r * r * 2.2) * 0.8 + exp(-r * 3.2) * 0.25;
    float shimmer = 0.9 + 0.1 * sin(uTime * 1.7 + r * 6.0);
    vec3 light = mix(EMBER, GOLD, exp(-r * r * 6.0)) * glow * shimmer * uIntensity;
    gl_FragColor = vec4(light, max(light.r, max(light.g, light.b)) * 0.35);
  }
`;

/* ------------------------- 01 Perceive scan sheet ----------------------- */

export const SHEET_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SHEET_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;

  varying vec2 vUv;

  ${GLSL_BRAND}

  void main() {
    float rise = pow(1.0 - vUv.y, 2.4);
    float edges = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    vec3 light = mix(uColor, MIST, 0.4 + 0.4 * rise) * rise * edges * uIntensity;
    gl_FragColor = vec4(light, max(light.r, max(light.g, light.b)) * 0.35);
  }
`;

/* -------------------------------- Uniforms ------------------------------ */

export function createBeamUniforms(falloff: number, core: number) {
  return {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
    uFalloff: { value: falloff },
    uCore: { value: core },
    uSegStart: { value: 0 },
    uSegEnd: { value: 1 },
  };
}

export function createMotesUniforms() {
  return {
    uTime: { value: 0 },
    uHeight: { value: 1 },
    uIntensity: { value: 0 },
    uPixelRatio: { value: 1 },
  };
}

export function createUnderglowUniforms() {
  return {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
  };
}

export function createSheetUniforms(accent: string) {
  return {
    uColor: { value: hexToRgbVector(accent) },
    uIntensity: { value: 0 },
  };
}

export type BeamUniforms = ReturnType<typeof createBeamUniforms>;
export type MotesUniforms = ReturnType<typeof createMotesUniforms>;
export type UnderglowUniforms = ReturnType<typeof createUnderglowUniforms>;
export type SheetUniforms = ReturnType<typeof createSheetUniforms>;
