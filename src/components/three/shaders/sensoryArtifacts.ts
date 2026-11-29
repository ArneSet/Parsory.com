import * as THREE from "three";
import { GLSL_BRAND, hexToRgbVector } from "@/components/three/shaders/sensoryCommon";

/*
 * Per-layer 3D artifacts: extruded semantic landmark blocks (03 Structure),
 * entity gems and the glowing filaments that bind them (04 Extract).
 */

/* ------------------------ Holographic landmark block -------------------- */

export const BLOCK_VERTEX = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;

  void main() {
    vLocal = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const BLOCK_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uSize;
  uniform float uActive;
  uniform float uOpacity;
  uniform float uTime;

  varying vec3 vLocal;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;

  ${GLSL_BRAND}

  void main() {
    // Unit box with its base at y = 0, scaled to uSize in world units.
    vec3 q = vLocal - vec3(0.0, 0.5, 0.0);
    vec3 toFace = (0.5 - abs(q)) * uSize;
    float nearest = min(toFace.x, min(toFace.y, toFace.z));
    float farthest = max(toFace.x, max(toFace.y, toFace.z));
    // Distance to the closest edge is the middle of the three face distances.
    float edgeDistance = toFace.x + toFace.y + toFace.z - nearest - farthest;
    float aa = max(fwidth(edgeDistance), 1e-4);
    float edge = 1.0 - smoothstep(0.0035, 0.0035 + aa * 1.5, edgeDistance);

    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.6);
    float lid = step(0.5, N.y);
    float scan = exp(-pow((vLocal.y - fract(uTime * 0.35)) * 9.0, 2.0)) * uActive;

    vec3 rim = mix(uColor, MIST, 0.4);
    vec3 col = uColor * (0.2 + 0.55 * fresnel + 0.25 * lid)
      + rim * edge * (0.7 + 0.8 * uActive)
      + rim * scan * 0.35;
    float alpha = (0.12 + 0.3 * fresnel + 0.1 * lid + edge * 0.55 + scan * 0.1) * (0.55 + 0.45 * uActive);
    alpha = clamp(alpha, 0.0, 0.9) * uOpacity;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

/* ------------------------------- Entity gem ----------------------------- */

export const GEM_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormalW;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const GEM_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uActive;
  uniform float uOpacity;
  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec3 vNormalW;

  ${GLSL_BRAND}

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.6);
    float glint = pow(max(dot(N, normalize(vec3(0.35, 1.0, 0.45))), 0.0), 8.0);
    float pulse = 0.85 + 0.15 * sin(uTime * 2.2);

    vec3 col = mix(uColor, MIST, 0.25) * (0.5 + 1.4 * fresnel) * pulse + MIST * glint * 0.7;
    float alpha = clamp(0.4 + 0.5 * fresnel + glint * 0.3, 0.0, 1.0) * (0.55 + 0.45 * uActive) * uOpacity;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

/* ----------------------------- Entity filament -------------------------- */

export const FILAMENT_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const FILAMENT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uSeed;
  uniform float uActive;
  uniform float uOpacity;

  varying vec2 vUv;

  ${GLSL_BRAND}

  void main() {
    // A packet of light travels along the filament (uv.x runs along its length).
    float head = fract(uTime * 0.42 + uSeed);
    float d = vUv.x - head;
    float packet = exp(-d * d * 220.0);
    float energy = (0.3 + 0.7 * uActive) * (0.55 + packet * 2.4);
    vec3 light = mix(uColor, MIST, packet * 0.6) * energy * uOpacity;
    gl_FragColor = vec4(light, max(light.r, max(light.g, light.b)) * 0.35);
  }
`;

/* -------------------------------- Uniforms ------------------------------ */

export function createBlockUniforms(accent: string) {
  return {
    uColor: { value: hexToRgbVector(accent) },
    uSize: { value: new THREE.Vector3(1, 1, 1) },
    uActive: { value: 0 },
    uOpacity: { value: 0 },
    uTime: { value: 0 },
  };
}

export function createGemUniforms(accent: string) {
  return {
    uColor: { value: hexToRgbVector(accent) },
    uActive: { value: 0 },
    uOpacity: { value: 0 },
    uTime: { value: 0 },
  };
}

export function createFilamentUniforms(accent: string, seed: number) {
  return {
    uColor: { value: hexToRgbVector(accent) },
    uTime: { value: 0 },
    uSeed: { value: seed },
    uActive: { value: 0 },
    uOpacity: { value: 0 },
  };
}

export type BlockUniforms = ReturnType<typeof createBlockUniforms>;
export type GemUniforms = ReturnType<typeof createGemUniforms>;
export type FilamentUniforms = ReturnType<typeof createFilamentUniforms>;
