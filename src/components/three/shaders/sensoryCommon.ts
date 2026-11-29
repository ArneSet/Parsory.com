import * as THREE from "three";

/*
 * Shared GLSL for the Sensory Stack. Colors are sRGB display values: the
 * canvas renders `flat` and these ShaderMaterials skip three's colorspace
 * chunk, so what is written here is what lands on screen.
 */

export const GLSL_BRAND = /* glsl */ `
  const vec3 INDIGO = vec3(0.416, 0.361, 1.0);
  const vec3 AURORA = vec3(0.659, 0.333, 0.969);
  const vec3 EMBER = vec3(1.0, 0.541, 0.239);
  const vec3 GOLD = vec3(1.0, 0.784, 0.443);
  const vec3 MINT = vec3(0.204, 0.827, 0.6);
  const vec3 DANGER = vec3(0.957, 0.247, 0.369);
  const vec3 MIST = vec3(0.902, 0.914, 0.961);
  const vec3 OBSIDIAN = vec3(0.043, 0.043, 0.071);
`;

export const GLSL_SDF = /* glsl */ `
  float sdRoundRect(vec2 p, vec2 halfSize, float radius) {
    vec2 q = abs(p) - halfSize + radius;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  }

  // Analytic outward normal of a rounded rectangle.
  vec2 roundRectNormal(vec2 p, vec2 halfSize, float radius) {
    vec2 side = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
    vec2 q = abs(p) - halfSize + radius;
    vec2 n = (q.x > 0.0 && q.y > 0.0)
      ? normalize(q)
      : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
    return n * side;
  }

  float sdSegment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
  }

  // Anti-aliased coverage; aa is the pixel footprint in the same units as d.
  float fillAA(float d, float aa) {
    return 1.0 - smoothstep(-aa, aa, d);
  }

  float strokeAA(float d, float halfWidth, float aa) {
    return 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, abs(d));
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
`;

export function glslFloat(value: number): string {
  return value.toFixed(4);
}

export function glslVec2(x: number, y: number): string {
  return `vec2(${glslFloat(x)}, ${glslFloat(y)})`;
}

/** "#RRGGBB" -> sRGB components in 0..1 (no color-management conversion). */
export function hexToRgbVector(hex: string): THREE.Vector3 {
  const value = Number.parseInt(hex.slice(1), 16);
  return new THREE.Vector3(
    ((value >> 16) & 0xff) / 255,
    ((value >> 8) & 0xff) / 255,
    (value & 0xff) / 255,
  );
}
