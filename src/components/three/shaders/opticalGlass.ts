import * as THREE from "three";

/*
 * Optical glass for the story's finale (act 08): one pane that carries the
 * Generative-UI buyer card as a virtual image behind smoked glass, and the
 * projection light that couples into it from the live MCP surface below.
 *
 * Everything is procedural: a rounded-rectangle distance field shapes the
 * pane, its double rim (glass thickness) and its dispersion fringe; the card
 * texture is sampled per colour channel with view-dependent parallax, so it
 * reads as an image floating inside the optics (uDepth sets how far behind
 * the glass), and its channels converge as the projection comes into focus.
 * No environment map, no model, no extra render pass.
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
  const vec3 INDIGO = ${linear("#6A5CFF")};
  const vec3 EMBER = ${linear("#FF8A3D")};
  const vec3 GOLD = ${linear("#FFC871")};
  const vec3 MINT = ${linear("#34D399")};
`;

/** Halo margin around the pane, in units of the pane height (the quad is this much larger). */
export const OPTICAL_GLASS_PAD = 0.09;

export const OPTICAL_GLASS_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vViewTS;

  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    mat3 basis = mat3(modelMatrix);
    vec3 tangent = normalize(basis * vec3(1.0, 0.0, 0.0));
    vec3 bitangent = normalize(basis * vec3(0.0, 1.0, 0.0));
    vec3 normal = normalize(cross(tangent, bitangent));
    vec3 toEye = cameraPosition - world.xyz;
    // Eye direction in the pane's own frame: xy along the glass, z out of it.
    vViewTS = vec3(dot(toEye, tangent), dot(toEye, bitangent), dot(toEye, normal));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const OPTICAL_GLASS_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uReveal;
  uniform float uOpacity;
  uniform float uAspect;
  uniform float uPad;
  uniform float uDepth;
  uniform vec2 uLiveDot;

  varying vec2 vUv;
  varying vec3 vViewTS;

  ${PALETTE}

  float sdRoundBox(vec2 p, vec2 halfSize, float radius) {
    vec2 q = abs(p) - halfSize + radius;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  }

  // Outward direction of the rounded box at p (analytic, so the rim lighting has no seams).
  vec2 roundBoxNormal(vec2 p, vec2 halfSize, float radius) {
    vec2 q = abs(p) - halfSize + radius;
    vec2 n = (q.x > 0.0 && q.y > 0.0) ? normalize(q) : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
    return n * vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  }

  float hairline(float distanceToLine, float aa) {
    return 1.0 - smoothstep(aa * 0.55, aa * 2.1, abs(distanceToLine));
  }

  void main() {
    // Pane space in units of the pane height: x in +-aspect/2, y in +-0.5 (plus the halo margin).
    vec2 size = vec2(uAspect, 1.0);
    vec2 p = (vUv - 0.5) * (size + 2.0 * uPad);
    vec2 uvPane = p / size + 0.5;
    vec2 halfSize = size * 0.5;
    float radius = 0.078;
    float d = sdRoundBox(p, halfSize, radius);
    float aa = max(fwidth(d), 1e-4);
    float inside = 1.0 - smoothstep(-aa, aa, d);
    float depthIn = -d;

    vec3 eye = normalize(vViewTS);
    float facing = clamp(abs(eye.z), 0.25, 1.0);
    #ifdef LITE_STAGE
      float fresnel = (1.0 - facing) * (1.0 - facing);
    #else
      float fresnel = pow(1.0 - facing, 2.4);
    #endif

    // Three beats of one reveal: the glass arrives, light climbs it, the image snaps into focus.
    float reveal = clamp(uReveal, 0.0, 1.0);
    float arrive = smoothstep(0.0, 0.32, reveal);
    float project = smoothstep(0.2, 0.84, reveal);
    float focus = smoothstep(0.5, 1.0, reveal);

    /* Virtual image: the card sits behind the glass, so it shifts against the rim with the eye. */
    vec2 toUv = 1.0 / size;
    vec2 parallax = -(eye.xy / facing) * toUv * uDepth;
    vec2 uvImage = uvPane + parallax;
    #ifdef LITE_STAGE
      vec4 card = texture2D(uMap, uvImage);
      float front = project * 1.16 - 0.08;
      float lit = (1.0 - smoothstep(front - 0.04, front + 0.012, uvPane.y)) * step(0.0005, project);
      float frontLine = exp(-pow((uvPane.y - front) / 0.011, 2.0)) * (1.0 - smoothstep(0.86, 1.0, project)) * step(0.0005, project);
      vec3 imageAlpha = vec3(card.a) * lit * inside;
      vec3 image = card.rgb * mix(0.78, 1.0, focus);
    #else
      vec2 radial = (uvPane - 0.5);
      // Channels converge as the optics focus; a hair of dispersion stays, strongest toward the rim.
      float spread = mix(0.026, 0.0014, focus);
      vec4 red = texture2D(uMap, uvImage + radial * spread);
      vec4 green = texture2D(uMap, uvImage);
      vec4 blue = texture2D(uMap, uvImage - radial * spread);

      // The projection front: light enters at the lower edge and climbs.
      float front = project * 1.16 - 0.08;
      float lit = (1.0 - smoothstep(front - 0.04, front + 0.012, uvPane.y)) * step(0.0005, project);
      float frontLine = exp(-pow((uvPane.y - front) / 0.011, 2.0)) * (1.0 - smoothstep(0.86, 1.0, project)) * step(0.0005, project);
      vec3 imageAlpha = vec3(red.a, green.a, blue.a) * lit * inside;
      vec3 image = vec3(red.r, green.g, blue.b) * mix(0.78, 1.0, focus);
    #endif

    /* Smoked optical glass: near-opaque at the centre for legibility, clearer toward the rim. */
    float rimward = 1.0 - smoothstep(0.0, 0.24, depthIn);
    vec3 glass = mix(vec3(0.0042, 0.0046, 0.0098), vec3(0.0150, 0.0132, 0.0340), rimward * 0.7 + fresnel * 0.6);
    glass += EMBER * 0.030 * exp(-uvPane.y * 3.4) * project;
    glass += INDIGO * 0.014 * smoothstep(0.35, 1.0, uvPane.y);
    float bodyAlpha = mix(0.9, 0.72, rimward);

    /* Rim: an outer hairline that disperses, an inner line for the glass thickness, a lit bevel between. */
    vec2 outward = roundBoxNormal(p, halfSize, radius);
    float key = clamp(dot(outward, normalize(vec2(-0.5, 0.86))), 0.0, 1.0);
    float under = clamp(-outward.y, 0.0, 1.0);
    float edge = d + aa * 1.3;
    vec3 fringe = vec3(hairline(edge - aa * 0.9, aa), hairline(edge, aa), hairline(edge + aa * 0.9, aa));
    float inner = hairline(depthIn - 0.027, aa);
    float bevel = smoothstep(0.027, 0.0, depthIn) * inside;
    vec3 rimTint = mix(MIST, INDIGO, 0.12);
    vec3 light = fringe * rimTint * (0.26 + 0.6 * key + 0.5 * fresnel) * inside;
    light += inner * MIST * (0.045 + 0.11 * key) * inside;
    light += bevel * (MIST * 0.05 * key + mix(EMBER, GOLD, 0.35) * 0.3 * under * project);

    /* A slow specular sweep, broken up by the waveguide grating it catches. */
    float travel = fract(uTime * 0.062) * 3.4 - 1.2;
    float sweep = exp(-pow((uvPane.x * 0.9 + uvPane.y * 0.42 - travel) / 0.11, 2.0)) * inside;
    light += MIST * sweep * 0.03 * (1.0 - 0.5 * rimward);
    #ifndef LITE_STAGE
      float groove = (p.x * 0.8 + p.y) * 58.0;
      float grooveWidth = fwidth(groove);
      float grating = (1.0 - smoothstep(0.07, 0.07 + grooveWidth * 1.3, abs(fract(groove) - 0.5)))
        * (1.0 - smoothstep(0.22, 0.55, grooveWidth));
      light += mix(INDIGO, GOLD, uvPane.x) * grating * sweep * 0.034;
    #endif

    /* Where the surface's light couples in, and the front it pushes up the glass. */
    float coupler = exp(-pow(p.x / 0.52, 2.0)) * exp(-max(uvPane.y, 0.0) * 10.0) * project * inside;
    light += mix(EMBER, GOLD, 0.45) * coupler * 0.85;
    light += GOLD * frontLine * 0.42 * inside * exp(-pow(p.x / (uAspect * 0.46), 2.0) * 0.7);

    /* The LIVE dot keeps time (it is part of the virtual image, so it shifts with it). */
    vec2 fromDot = (uvImage - uLiveDot) * size;
    float beat = fract(uTime * 0.62);
    float ring = (1.0 - smoothstep(0.0022, 0.0058, abs(length(fromDot) - (0.014 + beat * 0.028)))) * (1.0 - beat) * (1.0 - beat);
    light += MINT * ring * 0.9 * focus * inside;

    /* Soft luminous margin outside the pane (stands in for bloom). */
    float halo = exp(-max(d, 0.0) * 24.0) * (1.0 - inside);
    vec3 haloTint = mix(mix(EMBER, GOLD, 0.3), INDIGO, smoothstep(0.0, 0.75, uvPane.y));
    float haloAlpha = halo * (0.11 + 0.1 * project) * (1.0 - smoothstep(0.38, 0.96, d / uPad));

    vec3 color = glass * (1.0 - imageAlpha) + image * imageAlpha + light;
    float coverage = bodyAlpha + (1.0 - bodyAlpha) * max(imageAlpha.g, max(imageAlpha.r, imageAlpha.b));
    coverage = max(coverage, clamp(max(light.r, max(light.g, light.b)) * 3.0, 0.0, 1.0));
    color = mix(haloTint, color, inside);
    float alpha = mix(haloAlpha, coverage, inside) * arrive * uOpacity;

    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createOpticalGlassUniforms(map: THREE.Texture, aspect: number) {
  return {
    uMap: { value: map },
    uTime: { value: 0 },
    uReveal: { value: 0 },
    uOpacity: { value: 0 },
    uAspect: { value: aspect },
    uPad: { value: OPTICAL_GLASS_PAD },
    /** How far behind the glass the virtual image floats, in pane heights. */
    uDepth: { value: 0.022 },
    uLiveDot: { value: new THREE.Vector2(0.9, 0.87) },
  };
}

export type OpticalGlassUniforms = ReturnType<typeof createOpticalGlassUniforms>;

/* ----------------------------- Projection light ---------------------------- */

/*
 * A thin fan of light from the emitter on the live surface up to the pane's
 * lower edge: uv.x runs across the fan, uv.y from the surface (0) to the
 * glass (1). Drawn additively, so it only ever adds light to the stack.
 */
export const PROJECTION_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const PROJECTION_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;

  varying vec2 vUv;

  ${PALETTE}

  void main() {
    float across = vUv.x;
    float along = vUv.y;
    float envelope = smoothstep(0.0, 0.2, across) * smoothstep(1.0, 0.8, across);
    // Slow shafts that drift sideways, and light travelling up toward the glass.
    float shafts = 0.6 + 0.4 * sin(across * 31.0 + sin(along * 2.6 + uTime * 0.5) * 1.5);
    float flow = 0.78 + 0.22 * sin(along * 19.0 - uTime * 2.9);
    float fill = envelope * shafts * flow * mix(0.95, 0.3, along);
    // Hairline rays along both edges of the fan.
    float rays = exp(-pow((across - 0.035) / 0.014, 2.0)) + exp(-pow((across - 0.965) / 0.014, 2.0));
    float ends = smoothstep(0.0, 0.05, along) * smoothstep(1.0, 0.93, along);
    float energy = (fill * 0.13 + rays * 0.34 * mix(1.0, 0.55, along)) * ends * uIntensity;

    gl_FragColor = vec4(mix(EMBER, GOLD, 0.25 + 0.5 * along) * energy, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createProjectionUniforms() {
  return {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
  };
}

export type ProjectionUniforms = ReturnType<typeof createProjectionUniforms>;
