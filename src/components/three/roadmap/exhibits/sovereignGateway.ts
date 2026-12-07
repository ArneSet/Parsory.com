import * as THREE from "three";
import {
  EXPEDITION_FINISH, EXPEDITION_PALETTE, KIT_COMMON, KIT_GUARD, KIT_SDF, SPRITE,
} from "@/components/three/shaders/expeditionKit";
import { createLightKit } from "../lightKit";
import { MINT, tone } from "./shared";
import type { ExhibitFactory } from "./types";

/*
 * v1.2, Your Domain, Your Telemetry, Your Stack: a gateway standing on the
 * road, with your hostname on it.
 *
 *   1 CNAME       the gateway is drawn from the sill up to its crown, a DNS
 *                 record points your domain at it, and the hosted surface
 *                 takes its place on the threshold under your own hostname
 *   2 Telemetry   four agents out front receive retrievals from it; every
 *                 hit, citation and tool call is counted
 *   3 Adapters    four commerce stacks behind the gateway sync their catalog
 *                 and prices into the surface
 *
 * The camera leaves through the gateway.
 */

const HALF_WIDTH = 1.3;
const SILL = -2.5;
const SPRING = 0.6;
const CORE: [number, number, number] = [0, -0.3, 0];

const PORTAL_VERTEX = /* glsl */ `
  uniform vec3 uCentre;
  uniform vec2 uHalf;

  ${KIT_COMMON}

  varying vec2 vP;
  varying float vFade;

  void main() {
    vec3 local = uCentre + vec3(position.xy * uHalf, 0.0);
    vec4 mv = modelViewMatrix * vec4(local, 1.0);
    vec4 world = modelMatrix * vec4(local, 1.0);
    vP = local.xy;
    vFade = passFade(-mv.z) * mirrorFade(world.y) * uLevel;
    gl_Position = projectionMatrix * mv;
  }
`;

const PORTAL_FRAGMENT = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uCentre;
  uniform vec2 uHalf;

  ${KIT_COMMON}
  ${KIT_GUARD}
  ${EXPEDITION_PALETTE}
  ${KIT_SDF}

  varying vec2 vP;
  varying float vFade;

  const float HALF_WIDTH = ${HALF_WIDTH.toFixed(3)};
  const float SILL = ${SILL.toFixed(3)};
  const float SPRING = ${SPRING.toFixed(3)};

  // Straight jambs from the sill up to the spring line, a round arch above it.
  float sdGateway(vec2 p) {
    return p.y > SPRING ? length(p - vec2(0.0, SPRING)) - HALF_WIDTH : max(abs(p.x) - HALF_WIDTH, SILL - p.y);
  }

  void main() {
    float d = sdGateway(vP);
    float aa = max(fwidth(d), 1e-4);
    float inside = solid(d, aa);
    // How far up the gateway a builder has come: 0 at the sill, 1 at the crown.
    float climb = clamp((vP.y - SILL) / (SPRING + HALF_WIDTH - SILL), 0.0, 1.0);
    float drafted = since(-0.85, 0.5);
    float built = max(easeInOut(since(0.02, 0.7)), uLive);
    float drawn = 1.0 - smoothstep(built * 1.12 - 0.1, built * 1.12, climb);
    float head = exp(-pow((climb - built * 1.12 + 0.03) / 0.03, 2.0)) * sin(built * 3.14159265);

    // The frame: two lines a hand apart, drafted in dashes until it is built.
    float frame = hair(d, aa) + hair(d + 0.16, aa) * 0.55;
    float band = smoothstep(-0.16, -0.01, d) * inside;
    float draft = step(0.5, fract(climb * 28.0)) * 0.2 * drafted * (1.0 - drawn);
    vec3 tint = mix(uAccent, MIST, 0.25);
    vec3 color = tint * frame * (drawn + draft);
    vec2 quad = abs((vP - uCentre.xy) / uHalf);
    float halo = exp(-max(d, 0.0) * 7.0) * (1.0 - smoothstep(0.84, 0.99, max(quad.x, quad.y)));
    color += uAccent * (band * 0.13 + halo * (1.0 - inside) * 0.12) * drawn;
    color += MIST * head * (frame + band) * 0.9;

    // Once it stands, the opening carries light: more of it with every stream that passes through.
    float through = smoothstep(0.75, 1.0, built) * (0.05 + 0.035 * since(1.0, 1.0) + 0.035 * since(2.0, 1.0));
    float curtain = inside * smoothstep(0.16, 0.34, -d) * exp(-(vP.y - SILL) * 0.5);
    float shafts = 0.55 + 0.45 * sin(vP.x * 9.0 + sin(vP.y * 1.3 + uFlow * 0.6) * 1.4);
    color += uAccent * curtain * shafts * through;
    // The threshold itself.
    color += tint * hair(vP.y - SILL, aa) * (1.0 - smoothstep(HALF_WIDTH, HALF_WIDTH + 0.7, abs(vP.x))) * 0.8 * drafted;

    gl_FragColor = vec4(color * vFade * guard(), 1.0);
    ${EXPEDITION_FINISH}
  }
`;

const AGENTS = [
  { text: "Claude", at: [-2.7, 1.15, 1.7] },
  { text: "ChatGPT", at: [-3.0, -0.4, 2.0] },
  { text: "Perplexity", at: [2.7, 1.15, 1.7] },
  { text: "Copilot", at: [3.0, -0.4, 2.0] },
] as const;
const STACKS = ["Shopify", "WooCommerce", "Shopware", "Webflow"] as const;

export const createSovereignGateway: ExhibitFactory = (context) => {
  const kit = createLightKit(context);
  const { accent } = context;
  const pale = tone(accent, 0.5);
  const dim = tone(accent, 0.3, 0.55);

  kit.mountMesh(
    kit.quad,
    kit.shader({
      vertexShader: PORTAL_VERTEX,
      fragmentShader: PORTAL_FRAGMENT,
      uniforms: {
        uAccent: { value: accent },
        uCentre: { value: new THREE.Vector3(0, -0.3, 0) },
        uHalf: { value: new THREE.Vector2(2.2, 2.75) },
      },
    }),
    0,
  );

  /* 1. CNAME: your domain points at the gateway, and the surface answers under your hostname. */
  kit.label({ text: "yourdomain.com", at: [-2.3, 2.62, 0], size: 0.105, when: 0.08, brightness: 0.7 });
  kit.ribbon({ from: [-1.74, 2.6, 0], to: [-0.92, 2.36, 0], bow: [0.1, 0.16, 0], tint: pale, dashes: 7, width: 1.6, packets: 1.5, speed: 0.6, when: 0.2, span: 0.35 });
  kit.label({ text: "CNAME", at: [-1.3, 2.86, 0], size: 0.09, when: 0.3, brightness: 0.6 });
  kit.label({ text: "mcp.yourdomain.com", at: [0, 2.34, 0], size: 0.15, when: 0.42, span: 0.45, brightness: 1, major: true });
  kit.arc({ at: CORE, radius: 0.52, width: 0.012, when: 0.5, span: 0.4, glow: 0.6 });
  kit.arc({ at: CORE, radius: 0.66, dashes: 20, duty: 0.4, spin: 0.2, tint: dim, when: 0.55, span: 0.4, glow: 0.2 });
  kit.sprite({ at: CORE, size: 0.66, shape: SPRITE.kernel, when: 0.3, span: 0.4, aux: [0.36], facing: "camera" });

  /* 2. Telemetry: the agents out front, and everything they retrieve, counted as it happens. */
  AGENTS.forEach((agent, index) => {
    const [x, y, z] = agent.at;
    const start = 1.03 + index * 0.09;
    kit.ribbon({ from: CORE, to: agent.at, bow: [Math.sign(x) * 0.3, 0.55, 0.5], packets: 3, speed: 0.55, when: start, span: 0.45 });
    kit.sprite({ at: agent.at, size: 0.15, shape: SPRITE.node, tint: pale, when: start + 0.3, span: 0.3, aux: [-100, 0.55], facing: "camera" });
    kit.label({ text: agent.text, at: [x, y + 0.36, z], size: 0.11, when: start + 0.3, span: 0.35, major: index % 2 === 0 });
    kit.sprite({ at: [x, y - 0.33, z], size: [0.3, 0.06], shape: SPRITE.ticks, tint: pale, when: start + 0.3, span: 0.3, aux: [start + 0.35, 9, 0.3], facing: "camera" });
  });
  // One row under the sill, the ticker and what it counts: above the far edge of the floor plate, not on it.
  kit.sprite({ at: [-0.98, SILL - 0.26, 0.2], size: [0.68, 0.085], shape: SPRITE.ticks, when: 1.2, span: 0.4, aux: [1.25, 23, 0.7] });
  kit.label({ text: "hits · citations · tool calls", at: [-0.16, SILL - 0.26, 0.2], align: "left", size: 0.1, when: 1.45, brightness: 0.75, major: true });

  /* 3. Adapters: the commerce stacks behind the gateway keep the surface true to catalog and price. */
  STACKS.forEach((text, index) => {
    const x = (index - (STACKS.length - 1) / 2) * 1.4;
    const start = 2.03 + index * 0.09;
    kit.sprite({ at: [x, -1.5, -1.9], size: [0.5, 0.33], shape: SPRITE.tile, tint: pale, when: start, span: 0.35, aux: [start + 0.35] });
    kit.ribbon({ from: [x, -1.17, -1.9], to: CORE, bow: [0, 0.32, 0], tint: MINT, packets: 2, speed: 0.5, width: 1.8, when: start + 0.15, span: 0.4 });
    kit.label({ text, at: [x, -2.04, -1.9], size: 0.1, when: start + 0.2, span: 0.4, major: index === 0 || index === 3 });
  });

  const { root, reflection } = kit.build();
  return { root, reflection, radius: 3.6, update: kit.update, dispose: kit.dispose };
};
