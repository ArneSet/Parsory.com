import * as THREE from "three";

/*
 * Act 06, the Headless Kit at hero scale: ten file blueprints as slabs of
 * smoked glass floating around the beam. One quad per file; everything on it
 * is a signed-distance drawing, so the hairlines stay one crisp pixel wide at
 * any size: a double rim (glass thickness), a folded corner, a header tag,
 * lines of content and a checksum row.
 *
 * The SHA-256 pass walks the array once: a scan line reads each file top to
 * bottom, its checksum cells fill, and the file turns Signal Mint as its
 * digest matches. Three uniforms carry the slab through the story:
 *
 *   uPrint    0..1  the files materialise out of the beam
 *   uVerify   0..1  the checksum pass (file i verifies between i/11 and (i+1)/11)
 *   uDrop     0..1  the verified files fold into the beam and ride it down, toward the host
 *
 * Colours are scene-linear (the story canvas is colour managed); three
 * converts the result to the output colour space.
 */

function linear(hex: string): string {
  const { r, g, b } = new THREE.Color(hex);
  return `vec3(${r.toFixed(6)}, ${g.toFixed(6)}, ${b.toFixed(6)})`;
}

const PALETTE = /* glsl */ `
  const vec3 MIST = ${linear("#E6E9F5")};
  const vec3 KIT = ${linear("#D96B96")};
  const vec3 EMBER = ${linear("#FF8A3D")};
  const vec3 MINT = ${linear("#34D399")};
  const vec3 INDIGO = ${linear("#6A5CFF")};
`;

/** Halo margin around each slab, in units of its height (the quad is this much larger). */
export const BLUEPRINT_PAD = 0.07;

export const BLUEPRINT_VERTEX = /* glsl */ `
  attribute vec3 aCenter;
  attribute float aYaw;
  attribute float aTab;
  attribute float aOrder;

  uniform float uTime;
  uniform float uPrint;
  uniform float uVerify;
  uniform float uDrop;
  uniform float uFloat;
  uniform float uPad;
  uniform float uCount;
  uniform vec2 uSize;

  varying vec2 vP;
  varying float vTab;
  varying float vVerified;
  varying float vPresence;

  void main() {
    // Born from the beam outward. Leaving, in file order: each file glides
    // calmly into the beam, then rides it smoothly down into the hosted core.
    float born = smoothstep(0.0, 1.0, clamp(uPrint * 2.1 - aOrder * 1.1, 0.0, 1.0));
    float gone = clamp(uDrop * 1.55 - (aTab / uCount) * 0.55, 0.0, 1.0);
    float fold = smoothstep(0.0, 0.42, gone);
    float fall = smoothstep(0.18, 1.0, gone);

    vec2 quad = position.xy * (uSize + 2.0 * uPad * uSize.y);
    vec2 scaled = quad * mix(0.84, 1.0, born) * mix(1.0, 0.24, fold);
    float c = cos(aYaw);
    float s = sin(aYaw);
    vec3 turned = vec3(scaled.x * c, scaled.y, -scaled.x * s);

    vec3 center = aCenter;
    center.z = mix(0.2, center.z, born);
    center.y += uFloat + 0.012 * sin(uTime * 0.8 + aTab * 1.7);
    center.xz = mix(center.xz, vec2(0.0, 0.12), fold);
    center.y = mix(center.y, center.y * 0.28, fold) - smoothstep(0.0, 1.0, fall) * 10.0;

    vP = quad;
    vTab = aTab;
    vVerified = clamp(uVerify * (uCount + 1.0) - aTab, 0.0, 1.0);
    vPresence = born * (1.0 - smoothstep(0.84, 1.0, gone));
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(center + turned, 1.0);
  }
`;

export const BLUEPRINT_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPad;
  uniform vec2 uSize;

  varying vec2 vP;
  varying float vTab;
  varying float vVerified;
  varying float vPresence;

  ${PALETTE}

  const float EAR = 0.2;

  float hash(float n) {
    return fract(sin(n * 127.1) * 43758.5453);
  }

  float sdRoundBox(vec2 p, vec2 halfSize, float radius) {
    vec2 q = abs(p) - halfSize + radius;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  }

  float sdSegment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
  }

  // Coverage of a stroke of half-width w around a distance field, one pixel soft.
  float stroke(float d, float w, float aa) {
    return 1.0 - smoothstep(w, w + aa, abs(d));
  }

  float fill(float d, float aa) {
    return 1.0 - smoothstep(-aa, aa, d);
  }

  void main() {
    vec2 p = vP;
    vec2 halfSize = uSize * 0.5;
    float aa = max(fwidth(p.y), 1e-4);

    // The sheet: a rounded rectangle with its top-right corner folded over.
    float sheet = sdRoundBox(p, halfSize, 0.04);
    float fold = (p.x + p.y - (halfSize.x + halfSize.y - EAR)) * 0.70710678;
    float d = max(sheet, fold);
    #ifdef LITE_STAGE
      if (d > uPad * uSize.y) discard;
    #endif
    float inside = fill(d, aa);

    float verified = smoothstep(0.82, 1.0, vVerified);
    float reading = vVerified * (1.0 - verified);
    vec3 tint = mix(KIT, MINT, verified);

    /* Glass body: near-black and a little clearer toward the rim, with a slow sheen. */
    float depthIn = -d;
    float rimward = 1.0 - smoothstep(0.0, 0.2, depthIn);
    vec3 body = mix(vec3(0.0040, 0.0044, 0.0100), vec3(0.0130, 0.0120, 0.0300), rimward);
    body += tint * 0.022 * smoothstep(-halfSize.y, halfSize.y, p.y);
    float travel = fract(uTime * 0.05 + vTab * 0.137) * 3.2 - 1.6;
    float sheen = exp(-pow((p.x * 0.8 + p.y - travel) / 0.16, 2.0));
    body += MIST * sheen * 0.012;
    float bodyAlpha = mix(0.82, 0.6, rimward);

    /* Rim: outer hairline, inner line for the glass thickness, and the crease of the fold. */
    float rim = stroke(d + aa, aa * 0.6, aa);
    float inner = stroke(depthIn - 0.032, aa * 0.5, aa) * inside;
    vec2 corner = vec2(halfSize.x - EAR, halfSize.y - EAR);
    float crease = min(
      sdSegment(p, corner, vec2(corner.x, halfSize.y)),
      sdSegment(p, corner, vec2(halfSize.x, corner.y))
    );
    float creaseLine = stroke(crease, aa * 0.5, aa) * inside;
    float key = clamp(0.55 + 0.45 * (p.y / halfSize.y), 0.0, 1.0);
    vec3 light = tint * rim * (0.5 + 0.5 * key);
    light += mix(tint, MIST, 0.35) * (inner * 0.2 + creaseLine * 0.55);

    /* Header: a file-type tag and a title bar. */
    float left = -halfSize.x + 0.11;
    float top = halfSize.y - 0.15;
    float tag = fill(sdRoundBox(p - vec2(left + 0.03, top), vec2(0.036), 0.012), aa);
    float title = fill(sdSegment(p, vec2(left + 0.13, top), vec2(left + 0.13 + 0.2 + 0.24 * hash(vTab + 3.0), top)) - 0.017, aa);
    light += tint * tag * 0.95 + MIST * title * 0.62;

    /* Content: six lines of varying length, some indented, like source. */
    #ifdef LITE_STAGE
      float rowIdx = clamp(floor((top - 0.141 - p.y) / 0.118), 0.0, 5.0);
      float rowY = top - 0.2 - rowIdx * 0.118;
      float rowIndent = step(0.55, hash(vTab * 5.3 + rowIdx * 1.9)) * 0.09;
      float rowSpan = (0.3 + 0.45 * hash(vTab * 7.1 + rowIdx * 3.3)) * (uSize.x - 0.24);
      float rows = sdSegment(p, vec2(left + rowIndent, rowY), vec2(left + rowIndent + rowSpan, rowY)) - 0.011;
    #else
      float rows = 1e3;
      for (int row = 0; row < 6; row++) {
        float k = float(row);
        float y = top - 0.2 - k * 0.118;
        float indent = step(0.55, hash(vTab * 5.3 + k * 1.9)) * 0.09;
        float span = (0.3 + 0.45 * hash(vTab * 7.1 + k * 3.3)) * (uSize.x - 0.24);
        rows = min(rows, sdSegment(p, vec2(left + indent, y), vec2(left + indent + span, y)) - 0.011);
      }
    #endif
    // The scan line reads the file top to bottom; what it has passed lights up.
    float scanY = mix(halfSize.y, -halfSize.y, vVerified);
    float read = mix(0.34, 0.78, smoothstep(scanY - 0.02, scanY + 0.02, p.y) * step(0.001, vVerified));
    light += MIST * fill(rows, aa) * read * inside;

    /* Checksum row: eight digest cells that fill as the file is read, then the mark. */
    float base = -halfSize.y + 0.15;
    #ifdef LITE_STAGE
      float cellIdx = clamp(floor((p.x - (left + 0.012) + 0.036) / 0.072), 0.0, 7.0);
      float cells = fill(sdRoundBox(p - vec2(left + 0.012 + cellIdx * 0.072, base), vec2(0.022), 0.006), aa);
      float lit = cells * step((cellIdx + 1.0) / 9.0, vVerified);
    #else
      float cells = 0.0;
      float lit = 0.0;
      for (int cell = 0; cell < 8; cell++) {
        float k = float(cell);
        float box = fill(sdRoundBox(p - vec2(left + 0.012 + k * 0.072, base), vec2(0.022), 0.006), aa);
        cells += box;
        lit += box * step((k + 1.0) / 9.0, vVerified);
      }
    #endif
    light += mix(EMBER * 0.5, MINT, verified) * cells * 0.3 + MINT * lit * 0.75;
    vec2 m = p - vec2(halfSize.x - 0.2, base);
    float mark = min(sdSegment(m, vec2(-0.05, 0.0), vec2(-0.015, -0.035)), sdSegment(m, vec2(-0.015, -0.035), vec2(0.055, 0.045)));
    light += MINT * fill(mark - 0.012, aa) * verified * inside;

    /* The scan line itself, while this file is being read. */
    float scan = exp(-abs(p.y - scanY) * 70.0) * reading * inside;
    light += mix(MIST, MINT, 0.6) * scan * 0.9;
    // A soft flash across the sheet the moment its digest matches.
    float flash = smoothstep(0.82, 0.92, vVerified) * (1.0 - smoothstep(0.92, 1.0, vVerified));
    light += MINT * flash * 0.07 * inside;

    /* Soft luminous margin outside the slab (stands in for bloom). */
    float halo = exp(-max(d, 0.0) * 26.0) * (1.0 - inside);
    float haloAlpha = halo * (0.07 + 0.11 * verified + 0.1 * reading) * (1.0 - smoothstep(0.38, 0.96, d / (uPad * uSize.y)));

    vec3 color = body + light;
    float coverage = max(bodyAlpha, clamp(max(light.r, max(light.g, light.b)) * 2.6, 0.0, 1.0));
    color = mix(tint, color, inside);
    float alpha = mix(haloAlpha, coverage, inside) * vPresence * uOpacity;

    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createBlueprintUniforms(width: number, height: number, count: number) {
  return {
    uTime: { value: 0 },
    uPrint: { value: 0 },
    uVerify: { value: 0 },
    uDrop: { value: 0 },
    uFloat: { value: 0 },
    uOpacity: { value: 1 },
    uPad: { value: BLUEPRINT_PAD },
    uCount: { value: count },
    uSize: { value: new THREE.Vector2(width, height) },
  };
}

export type BlueprintUniforms = ReturnType<typeof createBlueprintUniforms>;
