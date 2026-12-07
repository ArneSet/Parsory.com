import * as THREE from "three";

/*
 * Act 07, the second door: the live hosted MCP core, the luminous frame it
 * stands in, the filaments that carry its answers out and the agents'
 * receiver nodes at their far ends. All procedural and additive, so the set
 * only ever adds light to the stage and needs no sorting.
 *
 * One reveal drives the ignition (uIgnite, 0..1, played in time once the
 * station is in view): the core lights with a shock ring, the door draws
 * itself around it, the filaments reach out (uReach) and each node lights as
 * the first packet lands.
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
  const vec3 MINT = ${linear("#34D399")};
`;

/** Packets leave the core at this many per unit of filament, at this speed (shared by filaments and nodes). */
const PACKET_GLSL = /* glsl */ `
  const float PACKET_DENSITY = 2.4;
  const float PACKET_SPEED = 0.42;

  float packetPhase(float t, float agent, float time) {
    return fract(t * PACKET_DENSITY - time * PACKET_SPEED + agent * 0.37);
  }
`;

const FINISH = /* glsl */ `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
`;

/* --------------------------------- Core ----------------------------------- */

/** Camera-facing quad centred on the core; uv spans the glow (the kernel is a fraction of it). */
export const CORE_VERTEX = /* glsl */ `
  uniform float uSize;
  varying vec2 vP;

  void main() {
    vP = position.xy * 2.0;
    vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mv.xy += position.xy * uSize;
    gl_Position = projectionMatrix * mv;
  }
`;

export const CORE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIgnite;
  uniform float uLevel;

  varying vec2 vP;

  ${PALETTE}

  float ring(float d, float aa) {
    return 1.0 - smoothstep(aa * 0.6, aa * 2.0, abs(d));
  }

  void main() {
    float r = length(vP);
    float aa = max(fwidth(r), 1e-4);
    // Ignition: the kernel swells past its size and settles; a shock ring runs out once.
    float lit = smoothstep(0.08, 0.38, uIgnite);
    float swell = lit * (1.0 + 0.5 * sin(clamp((uIgnite - 0.08) / 0.5, 0.0, 1.0) * 3.14159265));
    float breathe = 0.92 + 0.08 * sin(uTime * 1.7);

    float kernel = exp(-r * r * 150.0 / max(swell * swell, 1e-3)) * lit;
    float bloom = exp(-r * 5.2) * 0.42 * lit * breathe;
    float spokes = (exp(-abs(vP.y) * 46.0) * exp(-abs(vP.x) * 2.4) + exp(-abs(vP.x) * 46.0) * exp(-abs(vP.y) * 3.6)) * 0.2 * lit;

    // Two crisp shells, and the four tools riding the inner one.
    float inner = ring(r - 0.3, aa);
    float outer = ring(r - 0.46, aa);
    float tools = 0.0;
    for (int tool = 0; tool < 4; tool++) {
      float angle = uTime * 0.38 + float(tool) * 1.5707963;
      vec2 at = 0.3 * vec2(cos(angle), sin(angle));
      tools += 1.0 - smoothstep(0.022, 0.022 + aa * 1.5, length(vP - at));
    }
    float shockAt = clamp((uIgnite - 0.1) / 0.55, 0.0, 1.0);
    float shock = ring(r - shockAt * 0.95, aa * 1.5) * (1.0 - shockAt) * step(0.001, shockAt);

    // Unlit, the core is only its shells: the surface exists before it goes live.
    vec3 color = mix(GOLD, MIST, 0.35) * kernel * 1.5;
    color += mix(EMBER, GOLD, 0.3) * (bloom + spokes);
    color += EMBER * inner * (0.2 + 0.6 * lit);
    color += INDIGO * outer * (0.16 + 0.5 * lit);
    color += mix(MIST, MINT, 0.5) * tools * lit;
    color += mix(GOLD, MIST, 0.4) * shock * 0.9;

    float fade = 1.0 - smoothstep(0.82, 1.0, r);
    gl_FragColor = vec4(color * fade * uLevel, 1.0);
    ${FINISH}
  }
`;

export function createCoreUniforms(size: number) {
  return {
    uTime: { value: 0 },
    uIgnite: { value: 0 },
    uLevel: { value: 0 },
    uSize: { value: size },
  };
}

/* --------------------------------- Door ----------------------------------- */

/** A quad a little larger than the door; uPad is the halo margin in world units. */
export const DOOR_VERTEX = /* glsl */ `
  uniform vec2 uSize;
  uniform float uPad;
  varying vec2 vP;

  void main() {
    vP = position.xy * (uSize + 2.0 * uPad);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0);
  }
`;

export const DOOR_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uDraw;
  uniform float uLevel;
  uniform float uPad;
  uniform vec2 uSize;

  varying vec2 vP;

  ${PALETTE}

  float sdRoundBox(vec2 p, vec2 halfSize, float radius) {
    vec2 q = abs(p) - halfSize + radius;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  }

  void main() {
    vec2 halfSize = uSize * 0.5;
    float d = sdRoundBox(vP, halfSize, 0.09);
    float aa = max(fwidth(d), 1e-4);
    float inside = 1.0 - smoothstep(-aa, aa, d);

    // The frame draws itself from the threshold up both sides to the lintel.
    float climb = (vP.y + halfSize.y) / uSize.y;
    float drawn = 1.0 - smoothstep(uDraw * 1.15 - 0.12, uDraw * 1.15, climb);

    float outer = 1.0 - smoothstep(aa * 0.7, aa * 2.0, abs(d + aa));
    float inner = (1.0 - smoothstep(aa * 0.5, aa * 1.8, abs(d + 0.07))) * inside;
    float glow = exp(-abs(d) * 16.0) * (1.0 - smoothstep(0.38, 0.96, d / uPad));
    vec3 tint = mix(EMBER, INDIGO, smoothstep(-0.2, 0.9, climb));

    // Light spills in through the opening: warm at the threshold, thinning upward.
    float opening = inside * exp(-climb * 2.6) * 0.085;
    float sweep = exp(-pow((climb - fract(uTime * 0.11) * 1.4 + 0.2) / 0.07, 2.0)) * inside * 0.03;

    vec3 color = tint * (outer * 0.95 + inner * 0.3 + glow * 0.16) * drawn;
    color += mix(EMBER, GOLD, 0.35) * (opening + sweep) * smoothstep(0.3, 1.0, uDraw);
    gl_FragColor = vec4(color * uLevel, 1.0);
    ${FINISH}
  }
`;

export function createDoorUniforms(width: number, height: number) {
  return {
    uTime: { value: 0 },
    uDraw: { value: 0 },
    uLevel: { value: 0 },
    uPad: { value: 0.3 },
    uSize: { value: new THREE.Vector2(width, height) },
  };
}

/* ------------------------------- Filaments -------------------------------- */

/*
 * One ribbon per agent along a quadratic curve from the core to the agent's
 * node, expanded to a constant width on screen in the vertex shader. The
 * curve is evaluated on the GPU, so the far end follows its node for free.
 */
export const FILAMENT_VERTEX = /* glsl */ `
  attribute float aT;
  attribute float aSide;
  attribute float aAgent;

  uniform vec3 uCore;
  uniform vec3 uNodes[3];
  uniform vec3 uBend[3];
  uniform vec2 uResolution;
  uniform float uWidth;

  varying float vT;
  varying float vSide;
  varying float vAgent;

  void main() {
    int agent = int(aAgent + 0.5);
    vec3 a = uCore;
    vec3 c = uNodes[agent];
    vec3 b = mix(a, c, 0.5) + uBend[agent];
    float u = 1.0 - aT;
    vec3 point = u * u * a + 2.0 * u * aT * b + aT * aT * c;
    vec3 tangent = 2.0 * u * (b - a) + 2.0 * aT * (c - b);

    vec4 clip = projectionMatrix * viewMatrix * vec4(point, 1.0);
    vec4 ahead = projectionMatrix * viewMatrix * vec4(point + normalize(tangent) * 0.05, 1.0);
    vec2 along = (ahead.xy / ahead.w - clip.xy / clip.w) * uResolution;
    vec2 normal = normalize(vec2(-along.y, along.x) + vec2(1e-6));
    clip.xy += normal * aSide * (uWidth / uResolution) * 2.0 * clip.w;

    vT = aT;
    vSide = aSide;
    vAgent = aAgent;
    gl_Position = clip;
  }
`;

export const FILAMENT_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uReach;
  uniform float uLevel;

  varying float vT;
  varying float vSide;
  varying float vAgent;

  ${PALETTE}
  ${PACKET_GLSL}

  void main() {
    float across = abs(vSide);
    float strand = exp(-across * across * 46.0);
    float sheath = exp(-across * across * 5.0);
    // The filament grows out of the core; nothing shows beyond its tip.
    float tip = uReach * 1.08;
    float reached = 1.0 - smoothstep(tip - 0.05, tip, vT);
    float head = exp(-pow((vT - tip + 0.03) / 0.03, 2.0)) * (1.0 - smoothstep(0.9, 1.0, uReach));

    // Packets: a bright head with a short comet tail, travelling out to the agent.
    float phase = packetPhase(vT, vAgent, uTime);
    float packet = exp(-pow((phase - 0.5) / 0.035, 2.0));
    float tail = smoothstep(0.26, 0.5, phase) * (1.0 - step(0.5, phase));
    float ends = smoothstep(0.0, 0.05, vT) * (1.0 - smoothstep(0.94, 1.0, vT));

    vec3 tint = mix(EMBER, INDIGO, smoothstep(0.08, 0.9, vT));
    vec3 color = tint * (strand * 0.3 + sheath * 0.045);
    color += mix(tint, MIST, 0.65) * (packet * (strand + sheath * 0.4) + tail * strand * 0.4) * smoothstep(0.95, 1.0, uReach);
    color += mix(GOLD, MIST, 0.5) * head * sheath;
    gl_FragColor = vec4(color * reached * ends * uLevel, 1.0);
    ${FINISH}
  }
`;

export function createFilamentUniforms() {
  return {
    uTime: { value: 0 },
    uReach: { value: 0 },
    uLevel: { value: 0 },
    uWidth: { value: 5 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uCore: { value: new THREE.Vector3() },
    uNodes: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
    uBend: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  };
}

/* --------------------------------- Nodes ---------------------------------- */

/** Three camera-facing quads, one per agent; each also learns where the core lies on screen. */
export const NODE_VERTEX = /* glsl */ `
  attribute float aAgent;

  uniform vec3 uCore;
  uniform vec3 uNodes[3];
  uniform float uSize;

  varying vec2 vP;
  varying vec2 vToCore;
  varying float vAgent;

  void main() {
    vec3 center = uNodes[int(aAgent + 0.5)];
    vec4 mv = viewMatrix * vec4(center, 1.0);
    vec4 core = viewMatrix * vec4(uCore, 1.0);
    vToCore = normalize(core.xy - mv.xy + vec2(1e-6));
    vP = position.xy * 2.0;
    vAgent = aAgent;
    mv.xy += position.xy * uSize;
    gl_Position = projectionMatrix * mv;
  }
`;

export const NODE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uReach;
  uniform float uLevel;

  varying vec2 vP;
  varying vec2 vToCore;
  varying float vAgent;

  ${PALETTE}
  ${PACKET_GLSL}

  void main() {
    float r = length(vP);
    float aa = max(fwidth(r), 1e-4);
    float lit = smoothstep(0.86, 1.0, uReach);
    // A packet lands whenever one reaches the end of this agent's filament.
    float landing = exp(-pow((packetPhase(1.0, vAgent, uTime) - 0.5) / 0.09, 2.0)) * lit;

    float ringLine = 1.0 - smoothstep(aa * 0.7, aa * 2.0, abs(r - 0.5));
    float dotFill = 1.0 - smoothstep(0.1, 0.1 + aa * 1.5, r);
    // The receiver: an arc outside the ring, turned toward the core.
    float facing = dot(vP / max(r, 1e-4), vToCore);
    float dish = (1.0 - smoothstep(aa * 0.7, aa * 2.0, abs(r - 0.7))) * smoothstep(0.62, 0.8, facing);
    float halo = exp(-r * r * 4.2);

    vec3 color = INDIGO * ringLine * (0.3 + 0.7 * lit);
    color += mix(INDIGO, MIST, 0.5) * dish * (0.2 + 0.75 * lit);
    color += mix(INDIGO, MIST, 0.75) * dotFill * (0.25 + 0.75 * lit + 0.8 * landing);
    color += INDIGO * halo * (0.05 + 0.13 * lit + 0.3 * landing);
    float fade = 1.0 - smoothstep(0.86, 1.0, r);
    gl_FragColor = vec4(color * fade * uLevel, 1.0);
    ${FINISH}
  }
`;

export function createNodeUniforms(size: number, filament: ReturnType<typeof createFilamentUniforms>) {
  return {
    uTime: { value: 0 },
    uReach: { value: 0 },
    uLevel: { value: 0 },
    uSize: { value: size },
    // Shared with the filaments: one write moves both ends.
    uCore: filament.uCore,
    uNodes: filament.uNodes,
  };
}
