import * as THREE from "three";
import {
  DISCOVERY_NODES,
  ENTITY_LINKS,
  ENTITY_NODES,
  LANDMARK_BLOCKS,
  PLATE,
  type LandmarkBlock,
} from "@/components/three/sensory/stackLayout";
import {
  GLSL_BRAND,
  GLSL_SDF,
  glslVec2,
  hexToRgbVector,
} from "@/components/three/shaders/sensoryCommon";

/*
 * Fresnel glass strata. Each stratum is one plate-sized quad (plus a halo
 * margin) for the top face and a thin band for its rounded side walls.
 *
 * The cap emits two things in a single premultiplied-alpha pass:
 *   - translucent obsidian glass (rgb * a, a), and
 *   - pure light (rgb, ~0) for the rim line and outer halo, which composites
 *     additively — a bloom look with no post-processing pass.
 */

/* ------------------------------------------------------------------------ */
/* Layout-driven GLSL (generated from stackLayout so footprints line up)    */
/* ------------------------------------------------------------------------ */

function footprint(block: LandmarkBlock): string {
  return `sdRoundRect(p - ${glslVec2(block.x, block.z)}, ${glslVec2(block.width / 2, block.depth / 2)}, 0.035)`;
}

const GLSL_LAYOUT = /* glsl */ `
  const vec2 DISCOVERY_ROOT = ${glslVec2(...DISCOVERY_NODES.root)};
  const vec2 DISCOVERY_SITEMAP = ${glslVec2(...DISCOVERY_NODES.sitemap)};
  const vec2 DISCOVERY_ROBOTS = ${glslVec2(...DISCOVERY_NODES.robots)};
  const vec2 DISCOVERY_LLMS = ${glslVec2(...DISCOVERY_NODES.llms)};
  const vec2 DISCOVERY_PAGE = ${glslVec2(...DISCOVERY_NODES.page)};
  const vec2 ENTITY_HUB = ${glslVec2(ENTITY_NODES[0].x, ENTITY_NODES[0].z)};

  float landmarkField(vec2 p) {
    float d = 1e5;
    ${LANDMARK_BLOCKS.map((block) => `d = min(d, ${footprint(block)});`).join("\n    ")}
    return d;
  }

  float landmarkOutline(vec2 p, float aa) {
    float outline = 0.0;
    ${LANDMARK_BLOCKS.map((block) => `outline = max(outline, strokeAA(${footprint(block)}, 0.006, aa));`).join("\n    ")}
    return outline;
  }

  float entityRings(vec2 p, float aa) {
    float rings = 0.0;
    ${ENTITY_NODES.map((node) => {
      const center = glslVec2(node.x, node.z);
      return `rings += strokeAA(length(p - ${center}) - 0.13, 0.005, aa) + fillAA(length(p - ${center}) - 0.028, aa);`;
    }).join("\n    ")}
    return rings;
  }

  float entityLinks(vec2 p, float aa) {
    float links = 0.0;
    ${ENTITY_LINKS.map(([from, to]) => `links += strokeAA(sdSegment(p, ${glslVec2(from.x, from.z)}, ${glslVec2(to.x, to.z)}), 0.004, aa);`).join("\n    ")}
    return links;
  }
`;

/* ------------------------------------------------------------------------ */
/* Cap (top face + halo)                                                    */
/* ------------------------------------------------------------------------ */

export const CAP_VERTEX = /* glsl */ `
  varying vec2 vLocal;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying vec3 vAxisX;
  varying vec3 vAxisZ;

  void main() {
    vLocal = position.xz;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    mat3 basis = mat3(modelMatrix);
    vNormalW = normalize(basis * vec3(0.0, 1.0, 0.0));
    vAxisX = normalize(basis * vec3(1.0, 0.0, 0.0));
    vAxisZ = normalize(basis * vec3(0.0, 0.0, 1.0));
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GLSL_PATTERNS = /* glsl */ `
  // 01 Perceive — browser wireframe. A hydration wavefront rides the scanline:
  // behind it the DOM is hydrated, ahead of it a non-JS crawler sees ~17%.
  vec3 patternPerceive(vec2 p, float aa) {
    vec2 q = vec2(p.x, -p.y);

    float chrome = strokeAA(sdSegment(q, vec2(-1.3, 0.68), vec2(1.3, 0.68)), 0.006, aa);
    float address = strokeAA(sdRoundRect(q - vec2(0.2, 0.84), vec2(0.62, 0.065), 0.065), 0.006, aa);
    vec3 lights = EMBER * fillAA(length(q - vec2(-1.2, 0.84)) - 0.042, aa)
      + GOLD * fillAA(length(q - vec2(-1.07, 0.84)) - 0.042, aa)
      + MINT * fillAA(length(q - vec2(-0.94, 0.84)) - 0.042, aa);

    vec2 h = q - vec2(-0.34, 0.2);
    float heroD = sdRoundRect(h, vec2(0.94, 0.38), 0.06);
    float heroInside = fillAA(heroD, aa);
    float ridge = -0.16
      + 0.26 * max(0.0, 1.0 - abs(h.x + 0.28) / 0.5)
      + 0.17 * max(0.0, 1.0 - abs(h.x - 0.38) / 0.42);
    float mountains = (1.0 - smoothstep(ridge - aa, ridge + aa, h.y)) * heroInside;
    float sun = fillAA(length(h - vec2(0.56, 0.17)) - 0.07, aa);

    vec2 s = q - vec2(0.98, 0.2);
    float aside = strokeAA(sdRoundRect(s, vec2(0.28, 0.38), 0.05), 0.005, aa);
    float cta = fillAA(sdRoundRect(s - vec2(0.0, -0.24), vec2(0.18, 0.055), 0.055), aa);
    float asideCopy = fillAA(sdRoundRect(s - vec2(-0.02, 0.2), vec2(0.18, 0.022), 0.022), aa)
      + fillAA(sdRoundRect(s - vec2(-0.06, 0.07), vec2(0.14, 0.022), 0.022), aa);

    float copy = fillAA(sdRoundRect(q - vec2(-0.12, -0.38), vec2(1.18, 0.028), 0.028), aa)
      + fillAA(sdRoundRect(q - vec2(-0.36, -0.53), vec2(0.94, 0.028), 0.028), aa)
      + fillAA(sdRoundRect(q - vec2(-0.66, -0.68), vec2(0.64, 0.028), 0.028), aa);
    float hydrated = 1.0 - smoothstep(-0.05, 0.05, p.x - uSweep);
    float copyVisibility = mix(1.0, mix(0.17, 1.0, hydrated), uActive);

    vec3 c = MIST * (chrome * 0.4 + address * 0.55);
    c += lights * 0.8;
    c += uColor * (strokeAA(heroD, 0.007, aa) * 0.9 + heroInside * 0.1);
    c += mix(uColor, AURORA, 0.5) * mountains * 0.5;
    c += GOLD * sun * 0.7;
    c += uColor * (aside * 0.7 + cta * 0.85) + MIST * asideCopy * 0.35;
    c += mix(uColor, MIST, 0.55) * copy * copyVisibility * 0.8;
    return c;
  }

  // 02 Parse — robots.txt rule rows + a discovery graph with a missing /llms.txt.
  vec3 patternParse(vec2 p, float aa) {
    vec3 c = vec3(0.0);
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float z = -0.7 + fi * 0.27;
      bool agentRow = mod(fi, 2.0) < 0.5;
      float keyHalf = agentRow ? 0.2 : 0.12;
      float valueHalf = agentRow ? 0.15 + 0.08 * fract(fi * 0.37) : 0.06;
      float keyX = -1.28 + keyHalf;
      float valueX = keyX + keyHalf + 0.06 + valueHalf;
      float key = fillAA(sdRoundRect(p - vec2(keyX, z), vec2(keyHalf, 0.03), 0.03), aa);
      float value = fillAA(sdRoundRect(p - vec2(valueX, z), vec2(valueHalf, 0.03), 0.03), aa);
      c += uColor * key * 0.6;
      c += (agentRow ? MIST * 0.5 : MINT * 0.95) * value;
    }

    float edges = strokeAA(sdSegment(p, DISCOVERY_ROOT, DISCOVERY_ROBOTS), 0.006, aa)
      + strokeAA(sdSegment(p, DISCOVERY_ROOT, DISCOVERY_LLMS), 0.006, aa)
      + strokeAA(sdSegment(p, DISCOVERY_ROOT, DISCOVERY_SITEMAP), 0.006, aa)
      + strokeAA(sdSegment(p, DISCOVERY_SITEMAP, DISCOVERY_PAGE), 0.006, aa);
    float nodes = fillAA(length(p - DISCOVERY_ROOT) - 0.07, aa)
      + strokeAA(length(p - DISCOVERY_SITEMAP) - 0.06, 0.008, aa)
      + fillAA(length(p - DISCOVERY_ROBOTS) - 0.06, aa)
      + strokeAA(length(p - DISCOVERY_PAGE) - 0.05, 0.008, aa);

    vec2 l = p - DISCOVERY_LLMS;
    float dashes = step(0.0, sin(atan(l.y, l.x) * 7.0 + uTime * 1.5));
    float missing = strokeAA(length(l) - 0.075, 0.009, aa) * dashes;

    c += uColor * (edges * 0.5 + nodes * 0.9);
    c += DANGER * missing * (0.65 + 0.35 * sin(uTime * 3.0));
    return c;
  }

  // 03 Structure — landmark footprints; div-soup specks recede while active.
  vec3 patternStructure(vec2 p, float aa) {
    float field = landmarkField(p);
    float outline = landmarkOutline(p, aa);
    vec2 cellUv = p * 10.0;
    vec2 cell = fract(cellUv) - 0.5;
    float speck = step(0.52, hash21(floor(cellUv)))
      * fillAA(max(abs(cell.x), abs(cell.y)) - 0.2, aa * 10.0);
    float soup = speck * smoothstep(0.02, 0.08, field) * (1.0 - 0.8 * uActive);
    return EMBER * soup * 0.4 + uColor * outline * 0.85;
  }

  // 04 Extract — entity anchor rings, link shadows and a pulse from the hub.
  vec3 patternExtract(vec2 p, float aa) {
    float rings = entityRings(p, aa);
    float links = entityLinks(p, aa);
    float r = length(p - ENTITY_HUB);
    float wave = pow(0.5 + 0.5 * sin(r * 18.0 - uTime * 2.4), 8.0) * smoothstep(1.4, 0.1, r) * uActive;
    return uColor * (rings * 0.8 + links * 0.32 + wave * 0.3);
  }

  // 05 Understand — the output port the focal laser is emitted from:
  // measured precision rings, crosshair ticks and the manifest rows of the
  // files the Fix-Pack ships. Ember, but instrument-grade — no sunburst.
  vec3 patternUnderstand(vec2 p, float aa) {
    float r = length(p);
    float rings = strokeAA(r - 0.14, 0.005, aa)
      + strokeAA(r - 0.3, 0.0035, aa) * 0.75
      + strokeAA(r - 0.52, 0.003, aa) * 0.4;
    float ticks = strokeAA(sdSegment(p, vec2(-0.68, 0.0), vec2(-0.58, 0.0)), 0.004, aa)
      + strokeAA(sdSegment(p, vec2(0.58, 0.0), vec2(0.68, 0.0)), 0.004, aa)
      + strokeAA(sdSegment(p, vec2(0.0, -0.68), vec2(0.0, -0.58)), 0.004, aa)
      + strokeAA(sdSegment(p, vec2(0.0, 0.58), vec2(0.0, 0.68)), 0.004, aa);
    float rows = 0.0;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      vec2 c = vec2(-0.98 + 0.06 * mod(fi, 2.0), -0.8 + fi * 0.1);
      rows += fillAA(sdRoundRect(p - c, vec2(0.3 - 0.05 * fi, 0.017), 0.017), aa);
    }
    float sweepArc = strokeAA(r - 0.3, 0.006, aa)
      * smoothstep(0.65, 1.0, cos(atan(p.y, p.x) - uTime * 0.9)) * uBeam;
    float core = exp(-r * r * 46.0);
    vec3 heat = mix(EMBER, GOLD, 0.35);
    return heat * (rings * (0.5 + 0.6 * uBeam) + ticks * 0.55 + sweepArc * 0.9 + core * (0.25 + 0.9 * uBeam))
      + MIST * rows * 0.26;
  }
`;

export const CAP_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uActive;
  uniform float uDim;
  uniform float uPresence;
  uniform float uContent;
  uniform float uBeam;
  uniform float uSweep;
  uniform float uPattern;
  uniform float uOpacity;
  uniform vec2 uHalf;
  uniform float uRadius;

  varying vec2 vLocal;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying vec3 vAxisX;
  varying vec3 vAxisZ;

  ${GLSL_BRAND}
  ${GLSL_SDF}
  ${GLSL_LAYOUT}
  ${GLSL_PATTERNS}

  void main() {
    vec2 p = vLocal;
    float aa = max(length(fwidth(p)), 1e-4) * 0.7;
    float sd = sdRoundRect(p, uHalf, uRadius);
    float inside = 1.0 - smoothstep(-aa, aa, sd);

    // Bevel illusion: bend the normal outward inside a thin band along the
    // rim so the Fresnel term ignites a razor-sharp edge on a flat quad.
    float bevel = 1.0 - smoothstep(0.0, 0.13, -sd);
    bevel *= bevel;
    vec2 rimDir = roundRectNormal(p, uHalf, uRadius);
    vec3 N = normalize(vNormalW + (vAxisX * rimDir.x + vAxisZ * rimDir.y) * bevel * 2.4);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.6);

    float focus = uActive;
    float soften = 1.0 - 0.38 * uDim * (1.0 - focus);

    // Holographic micro-grid
    vec2 gp = p * 6.0;
    vec2 gridDist = abs(fract(gp - 0.5) - 0.5) / max(fwidth(gp), vec2(1e-4));
    float grid = (1.0 - min(min(gridDist.x, gridDist.y), 1.0)) * (1.0 - bevel) * smoothstep(0.0, -0.08, sd);

    // Travelling optical scanline pulse with a lit wake
    float sweepD = p.x - uSweep;
    float pulse = exp(-sweepD * sweepD * 110.0);
    float wake = (1.0 - smoothstep(0.0, 0.8, -sweepD)) * step(sweepD, 0.0);

    vec3 content;
    int pattern = int(uPattern + 0.5);
    if (pattern == 0) content = patternPerceive(p, aa);
    else if (pattern == 1) content = patternParse(p, aa);
    else if (pattern == 2) content = patternStructure(p, aa);
    else if (pattern == 3) content = patternExtract(p, aa);
    else content = patternUnderstand(p, aa);
    content *= uContent * inside;

    // Where the focal laser pierces the glass
    float hotspot = exp(-dot(p, p) * 18.0) * uBeam;

    vec3 rimColor = mix(uColor, MIST, 0.32);
    vec3 col = mix(OBSIDIAN, uColor, 0.14 + 0.2 * focus);
    col += uColor * grid * (0.16 + 0.34 * focus);
    col += content * (0.45 + 0.75 * focus);
    col += rimColor * fresnel * (0.3 + 1.25 * focus) * mix(0.5, 1.0, bevel) * uPresence;
    col += rimColor * pulse * focus * 0.85;
    col += uColor * wake * focus * 0.1;
    col += mix(EMBER, GOLD, 0.55) * hotspot * 1.3;

    float contentLum = max(content.r, max(content.g, content.b));
    float alpha = mix(0.14, 0.28, focus);
    alpha += fresnel * 0.45 * mix(0.45, 1.0, bevel) * uPresence;
    alpha += contentLum * 0.3 + pulse * focus * 0.16 + hotspot * 0.3;
    alpha = clamp(alpha, 0.0, 0.92) * inside;

    // Rim line + outer halo, emitted as light
    float outside = max(sd, 0.0);
    float rimLine = 1.0 - smoothstep(aa * 0.5, aa * 2.0, abs(sd));
    float halo = exp(-outside * 8.5) * (1.0 - inside);
    vec3 light = (uColor * halo * (0.05 + 0.3 * focus) + rimColor * rimLine * (0.3 + 0.9 * focus)) * uPresence;
    float lightAlpha = max(light.r, max(light.g, light.b)) * 0.35;

    // Clamp to a valid premultiplied pair: unclamped alpha > 1 blows out the
    // rim when the browser composites the transparent canvas (Safari/Metal).
    float fade = soften * uOpacity;
    gl_FragColor = vec4(
      min((col * alpha + light) * fade, vec3(1.0)),
      clamp((alpha + lightAlpha) * fade, 0.0, 1.0)
    );
  }
`;

/* ------------------------------------------------------------------------ */
/* Band (rounded side walls)                                                */
/* ------------------------------------------------------------------------ */

export const BAND_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying float vHeight;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vHeight = uv.y;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const BAND_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uActive;
  uniform float uDim;
  uniform float uPresence;
  uniform float uOpacity;

  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying float vHeight;

  ${GLSL_BRAND}

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.6);
    float lip = smoothstep(0.45, 1.0, vHeight);
    float focus = uActive;

    vec3 rim = mix(uColor, MIST, 0.25 + 0.35 * lip);
    float energy = (0.22 + 0.9 * fresnel + 0.55 * lip) * (0.4 + focus) * uPresence;
    float alpha = clamp(0.1 + 0.35 * fresnel, 0.0, 0.8) * uPresence;
    float fade = (1.0 - 0.38 * uDim * (1.0 - focus)) * uOpacity;
    gl_FragColor = vec4(
      min((rim * energy * 0.6 + rim * alpha * 0.4) * fade, vec3(1.0)),
      clamp(alpha * fade, 0.0, 1.0)
    );
  }
`;

/* ------------------------------------------------------------------------ */
/* Uniforms                                                                 */
/* ------------------------------------------------------------------------ */

export function createCapUniforms(accent: string, pattern: number) {
  return {
    uColor: { value: hexToRgbVector(accent) },
    uTime: { value: 0 },
    uActive: { value: 0 },
    uDim: { value: 0 },
    uPresence: { value: 1 },
    uContent: { value: 0 },
    uBeam: { value: 0 },
    uSweep: { value: -2 },
    uPattern: { value: pattern },
    uOpacity: { value: 0 },
    uHalf: { value: new THREE.Vector2(PLATE.halfX, PLATE.halfZ) },
    uRadius: { value: PLATE.radius },
  };
}

export function createBandUniforms(accent: string) {
  return {
    uColor: { value: hexToRgbVector(accent) },
    uActive: { value: 0 },
    uDim: { value: 0 },
    uPresence: { value: 1 },
    uOpacity: { value: 0 },
  };
}

export type CapUniforms = ReturnType<typeof createCapUniforms>;
export type BandUniforms = ReturnType<typeof createBandUniforms>;
