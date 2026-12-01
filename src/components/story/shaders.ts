import { BufferAttribute, BufferGeometry, Color } from "three";

/** Store every destination once. Scrolling only changes shader uniforms. */
export function createParticleGeometry(isMobile: boolean): BufferGeometry {
  const count = isMobile ? 1400 : 4000;
  const chaos = new Float32Array(count * 3);
  const layers = new Float32Array(count * 3);
  const rise = new Float32Array(count * 4);
  const randoms = new Float32Array(count);
  const indices = new Float32Array(count);
  let seed = 0x70617273;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const turn = Math.PI * 2;

  for (let i = 0; i < count; i++) {
    const offset = i * 3;
    const layer = i % 5;
    randoms[i] = random();
    indices[i] = layer;

    // Broad orbital dust crossed by three tighter streams of incoming data.
    const radius = 0.48 + 5.65 * Math.sqrt(random());
    const height = (random() - 0.5) * 5.6;
    const streamAngle = (i % 3) * turn / 3 + radius * 0.72 + height * 0.4;
    const angle = i % 4 === 0 ? random() * turn : streamAngle + random() * 0.6;
    chaos[offset] = Math.cos(angle) * radius;
    chaos[offset + 1] = height;
    chaos[offset + 2] = Math.sin(angle) * radius;

    const x = (random() - 0.5) * 5.02;
    const z = (random() - 0.5) * 3.04;
    // Alternating loose dust and parallel etched traces on the face.
    layers[offset] = x;
    layers[offset + 1] = 2 - layer; // In units of the animated layer spacing.
    layers[offset + 2] = i % 3 === 0 ? Math.round(z * 5) / 5 : z;

    // Finale updraft: turn, orbit radius, climb phase, speed. Four draws, in
    // the same slots as before, so every chaos and plane position is unchanged.
    rise[i * 4] = random();
    rise[i * 4 + 1] = random();
    rise[i * 4 + 2] = random();
    rise[i * 4 + 3] = random();
  }

  const geometry = new BufferGeometry();
  const initialPosition = new BufferAttribute(chaos, 3);
  geometry.setAttribute("position", initialPosition);
  geometry.setAttribute("aPosChaos", initialPosition);
  geometry.setAttribute("aPosLayers", new BufferAttribute(layers, 3));
  geometry.setAttribute("aRise", new BufferAttribute(rise, 4));
  geometry.setAttribute("aRandom", new BufferAttribute(randoms, 1));
  geometry.setAttribute("aLayerIndex", new BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

// Shader inputs are scene-linear. Three converts the final result to the
// renderer's output color space after lighting.
function linearRGB(hex: string) {
  const { r, g, b } = new Color(hex);
  return `vec3(${r.toFixed(6)}, ${g.toFixed(6)}, ${b.toFixed(6)})`;
}

const palette = /* glsl */ `
  const vec3 slate = ${linearRGB("#65718B")};
  const vec3 indigo = ${linearRGB("#6A5CFF")};
  const vec3 aurora = ${linearRGB("#A855F7")};
  const vec3 ember = ${linearRGB("#FF8A3D")};
  const vec3 gold = ${linearRGB("#FFC871")};
  const vec3 mint = ${linearRGB("#34D399")};
`;

const finishFragment = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
`;

export const particleVertex = /* glsl */ `
  attribute vec3 aPosChaos;
  attribute vec3 aPosLayers;
  attribute vec4 aRise;
  attribute float aRandom;
  attribute float aLayerIndex;
  uniform float uTime, uProgress, uFocus, uSpacing, uPointScale;
  varying vec3 vTint;
  varying float vLight, vRise;
  #include <fog_pars_vertex>
  ${palette}

  void main() {
    float r = aRandom;
    float phase = r * 6.2831853;
    float pull = smoothstep(0.0, 0.28, uProgress);
    float lock = smoothstep(0.28 + 0.07 * r, 0.63 + 0.09 * r, uProgress);
    float converge = smoothstep(0.72 + 0.035 * r, 0.985, uProgress);
    float focus = 1.0 - smoothstep(0.0, 1.0, abs(uFocus - aLayerIndex));

    vec3 cloud = aPosChaos;
    float spin = 0.16 * sin(0.19 * uTime + phase) + pull * (0.50 + r * 0.42);
    float c = cos(spin), s = sin(spin);
    cloud.xz = mat2(c, s, -s, c) * cloud.xz * (1.0 - 0.50 * pull);
    cloud.y += 0.13 * sin(0.37 * uTime + phase + cloud.x);
    vec3 plane = vec3(aPosLayers.x, aPosLayers.y * uSpacing + 0.067, aPosLayers.z);
    plane.xyz += vec3(
      0.025 * sin(uTime * 0.55 + phase),
      0.013 + 0.016 * cos(uTime * 0.76 + phase),
      0.018 * sin(uTime * 0.67 + 2.0 * phase)
    );
    vec3 pos = mix(cloud, plane, lock);
    // Finale: light runs inward along the glass, then lifts into a fine golden
    // updraft around the beam, rising from the ember base plate past the code
    // cards. Both endpoints of the helical displacement are zero.
    float climb = fract(aRise.z + uTime * (0.035 + 0.04 * aRise.w));
    float swirl = aRise.x * 6.2831853 + uTime * (0.16 + 0.12 * aRise.w) + climb * 2.4;
    float orbit = 0.22 + 1.55 * aRise.y * aRise.y;
    vec3 updraft = vec3(cos(swirl) * orbit, mix(-2.0, 2.3, climb) * uSpacing + 0.067, sin(swirl) * orbit);
    pos.xz = mix(pos.xz, updraft.xz, smoothstep(0.0, 0.78, converge));
    pos.y = mix(pos.y, updraft.y, smoothstep(0.18, 1.0, converge));
    float arc = sin(converge * 3.14159265);
    pos.xz += 0.21 * arc * vec2(cos(phase + converge * 4.0), sin(phase + converge * 4.0));

    vec3 planeColor = mix(indigo, aurora, smoothstep(1.0, 2.0, aLayerIndex));
    planeColor = mix(planeColor, ember, step(3.5, aLayerIndex));
    if (aLayerIndex == 1.0 && r > 0.86) planeColor = mint;
    vec3 ambient = mix(slate, indigo, r * 0.85);
    vTint = mix(mix(ambient, planeColor, lock), mix(ember, gold, 0.3 + 0.5 * aRise.y), converge);
    vRise = converge;
    vTint += vec3(0.21, 0.07, 0.018) * converge * step(0.91, r);
    float twinkle = 0.85 + 0.15 * sin(uTime * (0.75 + r) + phase * 7.0);
    vLight = mix(0.33 + 0.36 * r, 0.36 + focus * 0.60, lock) * twinkle;
    // A finer dose for the finale: part of the field fades out and the rest
    // softens at both ends of its climb, so the code on the cards stays crisp.
    float dose = 1.0 - smoothstep(0.5, 0.78, r);
    float ends = smoothstep(0.0, 0.1, climb) * (1.0 - smoothstep(0.82, 1.0, climb));
    vLight = mix(vLight, (0.3 + 0.2 * r) * dose * ends, converge);
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float diameter = (0.71 + 1.14 * r * r + 0.24 * focus * lock) * (1.0 - 0.3 * converge);
    gl_PointSize = clamp(uPointScale * diameter / max(0.5, -mvPosition.z), 1.25, 10.0);
    #include <fog_vertex>
  }
`;

export const particleFragment = /* glsl */ `
  varying vec3 vTint;
  varying float vLight, vRise;
  #include <fog_pars_fragment>
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    float r2 = dot(p, p);
    if (r2 >= 1.0) discard;
    float core = exp(-7.0 * r2);
    float halo = (1.0 - smoothstep(0.0, 1.0, r2)) * 0.28;
    vec3 incandescent = mix(vec3(0.13), vec3(0.27, 0.07, 0.015), vRise);
    gl_FragColor = vec4(vTint + incandescent * core, vLight * (core + halo));
    ${finishFragment}
  }
`;

export const glassVertex = /* glsl */ `
  varying vec3 vLocal, vNormal, vEye;
  varying float vFace;
  #include <fog_pars_vertex>
  void main() {
    vLocal = position;
    vFace = abs(normal.y);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalMatrix * normal;
    vEye = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

export const glassFragment = /* glsl */ `
  uniform float uTime, uProgress, uFocus, uLayer;
  uniform vec3 uTint;
  varying vec3 vLocal, vNormal, vEye;
  varying float vFace;
  #include <fog_pars_fragment>
  ${palette}

  float grid(vec2 p) {
    vec2 footprint = max(fwidth(p), vec2(0.0001));
    vec2 dist = abs(fract(p + 0.5) - 0.5);
    vec2 lines = 1.0 - smoothstep(vec2(0.0), footprint * 1.05, dist);
    // Fade frequencies smaller than a pixel on the far/grazing face.
    lines *= 1.0 - smoothstep(vec2(0.18), vec2(0.60), footprint);
    return max(lines.x, lines.y);
  }
  float stroke(float distanceToLine, float width, float footprint) {
    return 1.0 - smoothstep(width, width + max(footprint, 0.001), abs(distanceToLine));
  }

  void main() {
    vec2 p = vLocal.xz;
    vec2 q = abs(p);
    float border = min(min(2.65 - q.x, 1.65 - q.y), (4.07 - q.x - q.y) * 0.707107);
    float pixel = max(fwidth(border), 0.001);
    float edge = stroke(border, 0.012, pixel);
    float rail = stroke(border - 0.125, 0.006, pixel);
    float face = smoothstep(0.45, 0.92, vFace);
    float fresnel = pow(max(0.0, 1.0 - abs(dot(normalize(vNormal), normalize(vEye)))), 3.2);
    float focusAmount = 1.0 - smoothstep(0.05, 0.99, abs(uLayer - uFocus));
    float radius = length(p);
    float trace = grid(p * vec2(4.0, 5.0)) * 0.10 + grid(p * 1.25) * 0.13;
    float wavePosition = fract(uTime * 0.145 + uLayer * 0.14 + uProgress * 0.42) * 7.4 - 3.7;
    float waveDist = p.x + 0.28 * p.y - wavePosition;
    float wave = exp(-abs(waveDist) * 8.0) + stroke(waveDist, 0.013, fwidth(waveDist)) * 0.70;
    vec3 scanTint = uTint;
    float marking = rail * 0.48;
    float radialPixel = fwidth(radius);
    // Beam aperture ring; the Perceive plate carries the page wireframe instead.
    marking += 0.38 * stroke(radius - 0.31, 0.006, radialPixel) * step(0.5, uLayer);
    if (uLayer < 1.5) {
      // Narrow signal tracks. Each row has a different packet length
      // and phase, so the crawl reads at a grazing camera angle.
      float lane = floor((p.y + 1.6) * 4.0);
      float hash = fract(sin(lane * 14.37 + uLayer * 7.3) * 581.93);
      float travel = fract(0.27 * p.x - uTime * 0.095 + hash);
      float packet = smoothstep(0.06, 0.12, travel) * (1.0 - smoothstep(0.19 + hash * 0.24, 0.50, travel));
      float rowDist = (fract((p.y + 1.6) * 4.0) - 0.5) * 0.25;
      marking += stroke(rowDist, 0.005, fwidth(p.y)) * packet * (0.65 + 0.20 * hash);
      scanTint = mix(indigo, mint, step(0.5, uLayer) * 0.90);
    } else if (uLayer < 2.5) {
      marking += grid(p * 2.0) * 0.30 * smoothstep(0.12, 0.45, border);
    } else if (uLayer < 3.5) {
      scanTint = mix(aurora, ember, smoothstep(-1.3, 1.65, p.x));
    } else {
      float lens = 0.61 + 0.97 * fract(uTime * 0.085);
      marking += 0.65 * stroke(radius - lens, 0.009, radialPixel) * smoothstep(0.1, 0.8, border);
      marking += 0.55 * exp(-2.2 * radius) * smoothstep(0.78, 0.97, uProgress);
    }
    float engraving = (trace + marking) * face;
    float bevel = max(edge, (1.0 - face) * (0.40 + 0.60 * fresnel));
    float rim = bevel * (0.64 + 0.56 * fresnel);
    float shaftReflection = exp(-1.9 * abs(p.y + p.x * 0.48 - 0.55));
    float innerReflection = exp(-12.0 * abs(border - 0.046));
    float glare = shaftReflection * (0.072 + 0.34 * innerReflection);
    vec3 glass = mix(vec3(0.004, 0.006, 0.014), uTint, 0.10 + 0.18 * fresnel + glare);
    glass += uTint * (engraving * 0.85 + rim * 1.4);
    glass += scanTint * (wave * focusAmount * face * 0.92);
    glass += vec3(0.31, 0.35, 0.55) * shaftReflection * rim;
    float coverage = clamp(0.34 + 0.26 * fresnel + 0.34 * engraving + 0.55 * rim + 0.36 * wave * face, 0.0, 1.0);
    gl_FragColor = vec4(glass, mix(0.20, coverage, focusAmount));
    ${finishFragment}
  }
`;

export const beamVertex = /* glsl */ `
  varying vec2 vRadial, vEyeXZ;
  varying float vHeight, vWorldY;
  #include <fog_pars_vertex>
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vRadial = normal.xz;
    vEyeXZ = cameraPosition.xz - world.xz;
    vHeight = uv.y;
    vWorldY = world.y;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

export const beamFragment = /* glsl */ `
  uniform float uTime, uProgress, uFocus, uSpacing;
  varying vec2 vRadial, vEyeXZ;
  varying float vHeight, vWorldY;
  #include <fog_pars_fragment>
  ${palette}
  void main() {
    // Analytic cross-section through a cylinder: a narrow hot filament
    // nested inside a smooth column of single-scattered amber light.
    float chord = clamp(dot(normalize(vRadial), normalize(vEyeXZ)), 0.0, 1.0);
    float offset2 = max(0.0, 1.0 - chord * chord);
    float shaft = exp(-offset2 * 5.0) * chord;
    float thread = exp(-offset2 * 86.0);
    float envelope = smoothstep(0.0, 0.105, min(vHeight, 1.0 - vHeight));
    float lens = exp(-abs(vWorldY - (2.0 - uFocus) * uSpacing) * 4.4);
    float ignition = smoothstep(0.76, 0.98, uProgress);
    float pulse = 0.84 + 0.16 * sin(uTime * 1.65 - vWorldY * 4.5);
    float alpha = (0.20 * shaft + 0.61 * thread) * (0.61 + 0.39 * ignition + 0.27 * lens);
    vec3 filament = mix(vec3(0.23, 0.18, 0.11), vec3(0.33, 0.09, 0.02), ignition);
    gl_FragColor = vec4(ember + filament * thread, alpha * envelope * pulse);
    ${finishFragment}
  }
`;

export const hazeVertex = /* glsl */ `
  varying vec2 vUV;
  void main() {
    vUV = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const hazeFragment = /* glsl */ `
  uniform float uProgress;
  varying vec2 vUV;
  ${palette}
  void main() {
    vec2 p = (vUV - 0.5) * 2.0;
    vec2 rimLight = (p - vec2(0.16, 0.10)) * vec2(1.8, 1.5);
    vec2 bounce = (p + vec2(0.10, 0.27)) * vec2(2.4, 3.7);
    float cool = exp(-2.6 * dot(rimLight, rimLight));
    float warm = exp(-2.8 * dot(bounce, bounce)) * smoothstep(0.56, 1.0, uProgress);
    float edgeFade = 1.0 - smoothstep(0.68, 0.99, max(abs(p.x), abs(p.y)));
    vec3 tint = mix(indigo, aurora, smoothstep(0.22, 0.75, uProgress));
    tint = mix(tint, ember, warm / max(0.01, warm + cool));
    gl_FragColor = vec4(tint, edgeFade * (0.12 * cool + 0.13 * warm));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
