"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { HORIZON_FRAME, horizonAxisShiftPx, NORTH_STAR_RISE } from "@/components/roadmap/horizon";
import { clampPhaseIndex, ROADMAP_PHASES } from "@/components/roadmap/phases";
import { GLSL_BRAND, GLSL_SDF, hexToRgbVector } from "@/components/three/shaders/sensoryCommon";
import { cn } from "@/lib/utils/cn";

/**
 * Roadmap backdrop: an obsidian plain under a wide horizon. Five optical
 * strata, one per roadmap phase, float above it and recede toward the
 * horizon, each a little higher than the last; a great orbital arc rises
 * behind them, with the North Star where it crosses the optical axis. The
 * camera dollies to the stratum of `activePhaseIndex`: milestones already
 * passed slide away under the frame, the ones ahead stack up on the horizon.
 *
 * Everything is procedural (signed-distance plates, an analytic grid, one
 * screen-space sky) and additive, so there is nothing to sort and nothing to
 * download.
 *
 * Progressive enhancement only: renders nothing below 768px, with
 * prefers-reduced-motion, or without WebGL. The caller keeps a static CSS
 * horizon underneath as the fallback. Load via next/dynamic(..., { ssr: false }).
 */

export interface RoadmapHorizonCanvasProps {
  /** Phase in focus, 0..4 (v1.0 .. v3.0). */
  activePhaseIndex: number;
  /** Fires once the GL context exists, so the CSS fallback can fade out. */
  onReady?: () => void;
  className?: string;
}

/* -------------------------------------------------------------------------- */
/* Capability gating (no setState-in-effect: read via useSyncExternalStore)   */
/* -------------------------------------------------------------------------- */

const DESKTOP_QUERY = "(min-width: 768px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

let webglSupportCache: boolean | null = null;

function hasWebGL(): boolean {
  if (webglSupportCache !== null) return webglSupportCache;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    webglSupportCache = gl !== null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglSupportCache = false;
  }
  return webglSupportCache;
}

function subscribeToCapabilities(onChange: () => void) {
  const queries = [window.matchMedia(DESKTOP_QUERY), window.matchMedia(REDUCED_MOTION_QUERY)];
  queries.forEach((mq) => mq.addEventListener("change", onChange));
  return () => queries.forEach((mq) => mq.removeEventListener("change", onChange));
}

function getCanRenderSnapshot(): boolean {
  return (
    window.matchMedia(DESKTOP_QUERY).matches &&
    !window.matchMedia(REDUCED_MOTION_QUERY).matches &&
    hasWebGL()
  );
}

function getServerSnapshot(): boolean {
  return false;
}

/* -------------------------------------------------------------------------- */
/* Layout of the horizon                                                      */
/* -------------------------------------------------------------------------- */

const STRATA = ROADMAP_PHASES.map((phase) => ({ version: phase.version, accent: phase.accent }));
const STRATUM_COUNT = STRATA.length;
const LAST_STRATUM = STRATUM_COUNT - 1;

/** Depth between neighbouring strata, and how much higher each one floats. */
const STRATUM_GAP = 6.2;
const STRATUM_RISE = 0.34;
const STRATUM_BASE_Y = 0.55;
const PLATE = { halfX: 2.05, halfZ: 0.92, radius: 0.16, margin: 0.95 } as const;

/**
 * Where the camera stands relative to the stratum in focus. It looks almost
 * level, pitched just enough to put the horizon where the shared frame says:
 * sky and orbital arc above it, the strata on the plain below.
 */
const CAMERA = (() => {
  const back = 7.6;
  const above = 1.28;
  const aimAhead = 5.4;
  const fov = 36;
  const halfFovTan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const aimAbove = above - (1 - 2 * HORIZON_FRAME.horizon) * halfFovTan * (back + aimAhead);
  return { back, above, aimAhead, aimAbove, fov, halfFovTan } as const;
})();
/** How far the focal plate reaches sideways from the axis at the base lens, per unit of stage height. */
const PLATE_REACH = 0.47;
const EDGE_MARGIN_PX = 40;
/** Exponential fog: light fades with the square of this density times the distance. */
const FOG_DENSITY = 0.034;

const stratumZ = (index: number) => -index * STRATUM_GAP;
const stratumY = (index: number) => STRATUM_BASE_Y + index * STRATUM_RISE;

/* -------------------------------------------------------------------------- */
/* Shaders (colours are sRGB display values, emitted as additive light)       */
/* -------------------------------------------------------------------------- */

const GLSL_FOG = /* glsl */ `
  float horizonFog(float distanceToEye) {
    float f = distanceToEye * ${FOG_DENSITY.toFixed(4)};
    return exp(-f * f);
  }
`;

const GLSL_GRID = /* glsl */ `
  // Anti-aliased grid coverage for a coordinate whose screen derivative is d;
  // it fades out where the lines get denser than the pixel grid.
  float gridLines(vec2 g) {
    vec2 d = max(fwidth(g), vec2(1e-4));
    vec2 dist = abs(fract(g - 0.5) - 0.5) / d;
    float lines = 1.0 - min(min(dist.x, dist.y), 1.0);
    return lines * (1.0 - smoothstep(0.22, 0.7, max(d.x, d.y)));
  }
`;

const WORLD_VERTEX = /* glsl */ `
  varying vec2 vLocal;
  varying vec3 vWorld;

  void main() {
    vLocal = position.xz;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const FLOOR_FRAGMENT = /* glsl */ `
  uniform vec3 uPoolTint[${STRATUM_COUNT}];
  uniform float uPoolGlow[${STRATUM_COUNT}];

  varying vec2 vLocal;
  varying vec3 vWorld;

  ${GLSL_BRAND}
  ${GLSL_FOG}
  ${GLSL_GRID}

  void main() {
    vec2 g = vWorld.xz;
    vec3 light = MIST * (gridLines(g) * 0.034 + gridLines(g * 0.25) * 0.075);

    // Each stratum pools light on the plain beneath it.
    for (int i = 0; i < ${STRATUM_COUNT}; i++) {
      vec2 q = (g - vec2(0.0, -float(i) * ${STRATUM_GAP.toFixed(2)})) / vec2(3.3, 1.55);
      float pool = exp(-dot(q, q) * 1.5);
      light += uPoolTint[i] * pool * (0.045 + 0.26 * uPoolGlow[i]);
    }

    light *= horizonFog(length(vWorld - cameraPosition));
    gl_FragColor = vec4(light, 1.0);
  }
`;

const STRATUM_FRAGMENT = /* glsl */ `
  uniform vec3 uTint;
  uniform float uFocus;
  uniform float uTime;
  uniform float uPhase;
  uniform vec2 uHalf;
  uniform float uRadius;

  varying vec2 vLocal;
  varying vec3 vWorld;

  ${GLSL_BRAND}
  ${GLSL_SDF}
  ${GLSL_FOG}
  ${GLSL_GRID}

  void main() {
    vec2 p = vLocal;
    float d = sdRoundRect(p, uHalf, uRadius);
    float aa = max(fwidth(d), 1e-4);
    float inside = fillAA(d, aa);

    vec3 toEye = cameraPosition - vWorld;
    vec3 eye = normalize(toEye);
    float grazing = pow(1.0 - abs(eye.y), 3.0);

    // The plain's grid seen through the slab: displaced along the view ray and
    // split per channel, wider toward the rim. Reads as refraction, costs no pass.
    vec2 bend = eye.xz / max(abs(eye.y), 0.22) * 0.2;
    vec2 centred = p / uHalf;
    vec2 through = vWorld.xz + bend;
    vec3 refracted = vec3(
      gridLines((through + centred * 0.035) * 2.0),
      gridLines(through * 2.0),
      gridLines((through - centred * 0.035) * 2.0)
    );

    // A slow optical sweep across the stratum in focus.
    float reach = uHalf.x + 0.7;
    float sweepAt = (fract(uTime * 0.085 + uPhase) * 2.0 - 1.0) * reach;
    float sweep = exp(-pow((p.x - sweepAt) / 0.26, 2.0));
    float sweepEdge = strokeAA(p.x - sweepAt, 0.006, max(fwidth(p.x), 1e-4));

    float rim = strokeAA(d + 0.014, 0.014, aa);
    float rail = strokeAA(d + 0.17, 0.004, aa);
    float halo = exp(-max(d, 0.0) * 5.2) * (1.0 - inside);

    vec3 rimTint = mix(uTint, MIST, 0.42);
    vec3 light = uTint * (0.03 + 0.07 * uFocus + 0.1 * grazing) * inside;
    light += refracted * mix(uTint, MIST, 0.55) * (0.05 + 0.2 * uFocus) * inside;
    light += rimTint * (sweep * 0.3 + sweepEdge * 0.55) * uFocus * inside;
    light += rimTint * rim * (0.32 + 1.15 * uFocus);
    light += uTint * rail * (0.12 + 0.34 * uFocus) * inside;
    light += uTint * halo * (0.025 + 0.2 * uFocus);

    light *= horizonFog(length(toEye));
    gl_FragColor = vec4(min(light, vec3(1.0)), 1.0);
  }
`;

const SKY_VERTEX = /* glsl */ `
  varying vec2 vNdc;

  void main() {
    vNdc = position.xy;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

/* The shared frame measures in stage heights; the sky pass in half-heights. */
const ARC = {
  centreX: HORIZON_FRAME.arc.centreRight * 2,
  centreY: -HORIZON_FRAME.arc.centreBelow * 2,
  radius: HORIZON_FRAME.arc.radius * 2,
  starAngle: Math.atan2(
    NORTH_STAR_RISE + HORIZON_FRAME.arc.centreBelow,
    -HORIZON_FRAME.arc.centreRight,
  ),
} as const;

/*
 * The sky is one screen-space pass anchored to the projected horizon: a haze
 * that warms toward the North Star, the horizon hairline, and the orbital
 * arc with its twin inner line (the edge of a lens the size of the sky).
 */
const SKY_FRAGMENT = /* glsl */ `
  uniform vec2 uVanish;
  uniform float uAspect;
  uniform float uPixel;
  uniform float uTime;
  uniform float uJourney;

  varying vec2 vNdc;

  ${GLSL_BRAND}

  const vec2 ARC_CENTRE = vec2(${ARC.centreX.toFixed(5)}, ${ARC.centreY.toFixed(5)});
  const float ARC_RADIUS = ${ARC.radius.toFixed(5)};
  const float STAR_ANGLE = ${ARC.starAngle.toFixed(5)};

  void main() {
    // Horizon-relative coordinates: y up from the horizon, 1 = half the viewport height.
    vec2 p = vec2((vNdc.x - uVanish.x) * uAspect, vNdc.y - uVanish.y);
    float sky = step(0.0, p.y);
    float lateral = 1.0 - smoothstep(0.7, 2.2, abs(p.x));

    vec3 hazeTint = mix(INDIGO, EMBER, smoothstep(0.5, 1.0, uJourney));
    vec3 light = hazeTint * exp(-max(p.y, 0.0) * 5.2) * sky * lateral * 0.085;

    float px = p.y / uPixel;
    vec3 lineTint = mix(mix(INDIGO, MIST, 0.55), EMBER, smoothstep(-0.3, 1.5, p.x));
    light += lineTint * exp(-px * px * 0.5) * (1.0 - smoothstep(0.5, 2.0, abs(p.x))) * 0.5;

    vec2 fromCentre = p - ARC_CENTRE;
    float offArc = length(fromCentre) - ARC_RADIUS;
    float angle = atan(fromCentre.y, fromCentre.x);
    float core = exp(-pow(offArc / uPixel, 2.0) * 0.4);
    float twin = exp(-pow((offArc + 0.042) / uPixel, 2.0) * 0.6);
    float glow = exp(-abs(offArc) * 22.0);
    float rising = sky * smoothstep(0.0, 0.1, p.y);
    vec3 arcTint = mix(EMBER, INDIGO, smoothstep(1.0, 2.0, angle));
    float arcPower = 0.34 + 0.66 * uJourney;
    light += arcTint * (core * 0.6 + twin * 0.22 + glow * 0.085) * rising * arcPower;

    // A glint travels the arc toward the North Star.
    float glintAt = mix(2.5, STAR_ANGLE, fract(uTime * 0.035));
    light += MIST * exp(-pow((angle - glintAt) / 0.03, 2.0)) * core * 0.5 * rising;

    // The North Star rides the arc and brightens as the roadmap closes in on it.
    vec2 fromStar = p - (ARC_CENTRE + ARC_RADIUS * vec2(cos(STAR_ANGLE), sin(STAR_ANGLE)));
    float star = exp(-dot(fromStar, fromStar) * 1400.0);
    star += exp(-abs(fromStar.y) / uPixel * 0.85) * exp(-abs(fromStar.x) * 10.0) * 0.4;
    star += exp(-abs(fromStar.x) / uPixel * 0.85) * exp(-abs(fromStar.y) * 16.0) * 0.26;
    light += mix(GOLD, MIST, 0.45) * star * (0.22 + 0.98 * uJourney) * rising;

    gl_FragColor = vec4(min(light, vec3(1.0)), 1.0);
  }
`;

const DUST_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uScale;

  attribute float aSeed;

  varying float vFade;

  ${GLSL_FOG}

  void main() {
    vec3 drift = position;
    drift.x += sin(uTime * 0.11 + aSeed * 40.0) * 0.35;
    drift.y += sin(uTime * 0.17 + aSeed * 71.0) * 0.14;
    vec4 mv = modelViewMatrix * vec4(drift, 1.0);
    gl_Position = projectionMatrix * mv;
    float depth = max(-mv.z, 0.5);
    gl_PointSize = clamp(uScale * (0.6 + aSeed * 1.2) / depth, 1.0, 6.0);
    // Motes fade in a short way ahead of the lens, so none ever pops against it.
    vFade = horizonFog(depth) * smoothstep(1.2, 4.0, depth) * (0.35 + 0.65 * aSeed);
  }
`;

const DUST_FRAGMENT = /* glsl */ `
  varying float vFade;

  ${GLSL_BRAND}

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float disc = exp(-dot(c, c) * 18.0);
    gl_FragColor = vec4(mix(INDIGO, MIST, 0.6) * disc * vFade * 0.5, 1.0);
  }
`;

/* -------------------------------------------------------------------------- */
/* Scene                                                                      */
/* -------------------------------------------------------------------------- */

const ADDITIVE = {
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthTest: false,
  depthWrite: false,
} as const;

function createStratumGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry((PLATE.halfX + PLATE.margin) * 2, (PLATE.halfZ + PLATE.margin) * 2);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

function createFloorGeometry(): THREE.BufferGeometry {
  const depth = STRATUM_GAP * LAST_STRATUM + 150;
  const geometry = new THREE.PlaneGeometry(190, depth);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, CAMERA.back + 14 - depth / 2);
  return geometry;
}

/** Deterministic dust along the whole route (mulberry32, so every mount matches). */
function createDustGeometry(count: number): THREE.BufferGeometry {
  let state = 0x9e3779b9;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const route = STRATUM_GAP * LAST_STRATUM;
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (random() - 0.5) * 22;
    positions[i * 3 + 1] = 0.25 + random() * 5.2;
    positions[i * 3 + 2] = CAMERA.back - random() * (route + 46);
    seeds[i] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  return geometry;
}

const TAG_WIDTH_PX = 224;
const TAG_HEIGHT_PX = 96;
const TAG_WORLD_HEIGHT = 0.22;

/** Version tag for one stratum, in the site's own JetBrains Mono. */
function paintTag(texture: THREE.CanvasTexture, version: string, accent: string): void {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains-mono").trim();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.beginPath();
  ctx.arc(22, canvas.height / 2, 9, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.font = `600 60px ${family ? `${family}, ` : ""}ui-monospace, monospace`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#F5F6FA";
  ctx.fillText(version, 48, canvas.height / 2 + 3);
  texture.needsUpdate = true;
}

function createTagTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = TAG_WIDTH_PX;
  canvas.height = TAG_HEIGHT_PX;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSceneUniforms() {
  return {
    floor: {
      uPoolTint: { value: STRATA.map((stratum) => hexToRgbVector(stratum.accent)) },
      uPoolGlow: { value: STRATA.map(() => 0) },
    },
    strata: STRATA.map((stratum, index) => ({
      uTint: { value: hexToRgbVector(stratum.accent) },
      uFocus: { value: 0 },
      uTime: { value: 0 },
      uPhase: { value: index * 0.37 },
      uHalf: { value: new THREE.Vector2(PLATE.halfX, PLATE.halfZ) },
      uRadius: { value: PLATE.radius },
    })),
    sky: {
      uVanish: { value: new THREE.Vector2(0, 0.2) },
      uAspect: { value: 1.6 },
      uPixel: { value: 0.002 },
      uTime: { value: 0 },
      uJourney: { value: 0 },
    },
    dust: {
      uTime: { value: 0 },
      uScale: { value: 60 },
    },
  };
}

type SceneUniforms = ReturnType<typeof createSceneUniforms>;

/** The live uniforms of a mounted material (written per frame, never during render). */
function uniformsOf<T>(material: THREE.ShaderMaterial | null | undefined): T | undefined {
  return material ? (material.uniforms as unknown as T) : undefined;
}

/**
 * Frames the horizon for a stage size. From tablet widths up the optical axis
 * sits right of the left-aligned copy; in the two-column layout a tall, narrow
 * stage also opens the lens until the focal plate fits between the axis and
 * the edge of the frame.
 */
function frameHorizon(camera: THREE.PerspectiveCamera, width: number, height: number, wide: boolean): void {
  const shift = horizonAxisShiftPx(width, window.innerWidth);
  const room = width / 2 - shift - EDGE_MARGIN_PX;
  const fit = wide ? THREE.MathUtils.clamp(room / (PLATE_REACH * height), 0.35, 1) : 1;
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(CAMERA.halfFovTan / fit));
  if (shift > 0) camera.setViewOffset(width, height, -shift, 0, width, height);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

function HorizonScene({ activePhaseIndex }: { activePhaseIndex: number }) {
  const geometries = useMemo(
    () => ({ stratum: createStratumGeometry(), floor: createFloorGeometry(), dust: createDustGeometry(260) }),
    [],
  );
  const uniforms = useMemo(() => createSceneUniforms(), []);
  const tagTextures = useMemo(() => STRATA.map(() => createTagTexture()), []);
  const skyMaterial = useRef<THREE.ShaderMaterial>(null);
  const floorMaterial = useRef<THREE.ShaderMaterial>(null);
  const dustMaterial = useRef<THREE.ShaderMaterial>(null);
  const stratumMaterials = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const tagMaterials = useRef<Array<THREE.SpriteMaterial | null>>([]);
  const pointerTarget = useRef({ x: 0, y: 0 });
  const rig = useRef({
    focus: clampPhaseIndex(activePhaseIndex),
    x: 0,
    y: 0,
    framedWidth: 0,
    framedHeight: 0,
    ahead: new THREE.Vector3(),
    aim: new THREE.Vector3(),
  });

  useEffect(
    () => () => {
      Object.values(geometries).forEach((geometry) => geometry.dispose());
    },
    [geometries],
  );

  // Paint the version tags now, and again once the self-hosted webfont is ready.
  useEffect(() => {
    let cancelled = false;
    const paint = () => {
      if (cancelled) return;
      tagTextures.forEach((texture, index) => {
        const stratum = STRATA[index];
        if (stratum) paintTag(texture, stratum.version, stratum.accent);
      });
    };
    paint();
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains-mono").trim();
    if (family) document.fonts.load(`600 60px ${family}`).then(paint, () => undefined);
    return () => {
      cancelled = true;
      tagTextures.forEach((texture) => texture.dispose());
    };
  }, [tagTextures]);

  // The canvas is pointer-events:none, so track the pointer on the window.
  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointerTarget.current.x = THREE.MathUtils.clamp((event.clientX / window.innerWidth) * 2 - 1, -1, 1);
      pointerTarget.current.y = THREE.MathUtils.clamp(-((event.clientY / window.innerHeight) * 2 - 1), -1, 1);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const r = rig.current;
    const time = state.clock.elapsedTime;
    const camera = state.camera as THREE.PerspectiveCamera;
    const { width, height } = state.size;
    if (width < 1 || height < 1) return;
    // Breakpoints are the viewport's, as in the page's CSS.
    const wide = window.innerWidth >= HORIZON_FRAME.wideLayoutPx;
    if (r.framedWidth !== width || r.framedHeight !== height) {
      frameHorizon(camera, width, height, wide);
      r.framedWidth = width;
      r.framedHeight = height;
    }
    // Below the two-column layout the cards cover the plain, so the tags stay off.
    const tagged = wide ? 1 : 0;

    // One continuous focus position drives the dolly, the strata and the sky.
    r.focus = THREE.MathUtils.lerp(r.focus, clampPhaseIndex(activePhaseIndex), 1 - Math.exp(-dt * 2.4));
    const parallax = 1 - Math.exp(-dt * 2.2);
    r.x = THREE.MathUtils.lerp(r.x, pointerTarget.current.x, parallax);
    r.y = THREE.MathUtils.lerp(r.y, pointerTarget.current.y, parallax);

    const focusZ = stratumZ(r.focus);
    const focusY = stratumY(r.focus);
    camera.position.set(r.x * 0.42, focusY + CAMERA.above + r.y * 0.1, focusZ + CAMERA.back);
    r.aim.set(r.x * 0.12, focusY + CAMERA.aimAbove, focusZ - CAMERA.aimAhead);
    camera.lookAt(r.aim);
    camera.updateMatrixWorld();

    const floor = uniformsOf<SceneUniforms["floor"]>(floorMaterial.current);
    for (let index = 0; index < STRATUM_COUNT; index++) {
      const energy = 1 - THREE.MathUtils.smoothstep(Math.abs(index - r.focus), 0, 1);
      const stratum = uniformsOf<SceneUniforms["strata"][number]>(stratumMaterials.current[index]);
      if (stratum) {
        stratum.uFocus.value = energy;
        stratum.uTime.value = time;
      }
      if (floor) floor.uPoolGlow.value[index] = energy;

      // Version tags: lit with their stratum, dimmed by distance, gone once passed.
      const tag = tagMaterials.current[index];
      if (tag) {
        const distance = camera.position.z - stratumZ(index);
        const fog = distance * FOG_DENSITY;
        const ahead = THREE.MathUtils.smoothstep(distance, 1.5, 4);
        tag.opacity = tagged * ahead * Math.exp(-fog * fog) * (0.34 + 0.66 * energy);
      }
    }

    // The sky hangs on the projected horizon, wherever the framing puts it.
    const sky = uniformsOf<SceneUniforms["sky"]>(skyMaterial.current);
    if (sky) {
      r.ahead.set(0, 0, -1).applyQuaternion(camera.quaternion);
      r.ahead.y = 0;
      r.ahead.normalize().multiplyScalar(4000).add(camera.position).project(camera);
      sky.uVanish.value.set(r.ahead.x, r.ahead.y);
      sky.uAspect.value = width / height;
      sky.uPixel.value = 2 / Math.max(height * state.viewport.dpr, 1);
      sky.uTime.value = time;
      sky.uJourney.value = r.focus / LAST_STRATUM;
    }

    const dust = uniformsOf<SceneUniforms["dust"]>(dustMaterial.current);
    if (dust) {
      dust.uTime.value = time;
      dust.uScale.value = height * state.viewport.dpr * 0.022;
    }
  });

  return (
    <>
      <mesh frustumCulled={false} renderOrder={0}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          ref={skyMaterial}
          uniforms={uniforms.sky}
          vertexShader={SKY_VERTEX}
          fragmentShader={SKY_FRAGMENT}
          {...ADDITIVE}
        />
      </mesh>
      <mesh geometry={geometries.floor} frustumCulled={false} renderOrder={1}>
        <shaderMaterial
          ref={floorMaterial}
          uniforms={uniforms.floor}
          vertexShader={WORLD_VERTEX}
          fragmentShader={FLOOR_FRAGMENT}
          {...ADDITIVE}
        />
      </mesh>
      {STRATA.map((stratum, index) => (
        <group key={stratum.version} position={[0, stratumY(index), stratumZ(index)]}>
          <mesh geometry={geometries.stratum} frustumCulled={false} renderOrder={2 + (LAST_STRATUM - index)}>
            <shaderMaterial
              ref={(material) => {
                stratumMaterials.current[index] = material;
              }}
              uniforms={uniforms.strata[index]}
              vertexShader={WORLD_VERTEX}
              fragmentShader={STRATUM_FRAGMENT}
              {...ADDITIVE}
            />
          </mesh>
          <sprite
            position={[PLATE.halfX * 0.42, 0.14, PLATE.halfZ + 0.26]}
            scale={[(TAG_WORLD_HEIGHT * TAG_WIDTH_PX) / TAG_HEIGHT_PX, TAG_WORLD_HEIGHT, 1]}
            renderOrder={20}
          >
            <spriteMaterial
              ref={(material) => {
                tagMaterials.current[index] = material;
              }}
              map={tagTextures[index]}
              transparent
              opacity={0}
              depthTest={false}
              depthWrite={false}
              toneMapped={false}
            />
          </sprite>
        </group>
      ))}
      <points geometry={geometries.dust} frustumCulled={false} renderOrder={10}>
        <shaderMaterial
          ref={dustMaterial}
          uniforms={uniforms.dust}
          vertexShader={DUST_VERTEX}
          fragmentShader={DUST_FRAGMENT}
          {...ADDITIVE}
        />
      </points>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Canvas shell                                                               */
/* -------------------------------------------------------------------------- */

export function RoadmapHorizonCanvas({ activePhaseIndex, onReady, className }: RoadmapHorizonCanvasProps) {
  const canRender = useSyncExternalStore(subscribeToCapabilities, getCanRenderSnapshot, getServerSnapshot);
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [ready, setReady] = useState(false);

  // Pause the render loop entirely while the stage is scrolled offscreen.
  useEffect(() => {
    const element = containerRef.current;
    if (!element || !canRender) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? true), { threshold: 0 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [canRender]);

  if (!canRender) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 transition-opacity duration-700 ease-out",
        ready ? "opacity-100" : "opacity-0",
        className,
      )}
    >
      <Canvas
        dpr={[1, 1.5]}
        frameloop={inView ? "always" : "never"}
        camera={{ fov: CAMERA.fov, near: 0.1, far: 400, position: [0, STRATUM_BASE_Y + CAMERA.above, CAMERA.back] }}
        gl={{
          alpha: false,
          antialias: true,
          depth: false,
          stencil: false,
          powerPreference: "high-performance",
        }}
        onCreated={() => {
          setReady(true);
          onReady?.();
        }}
        style={{ pointerEvents: "none" }}
      >
        <color attach="background" args={["#06060A"]} />
        <HorizonScene activePhaseIndex={activePhaseIndex} />
      </Canvas>
    </div>
  );
}

export default RoadmapHorizonCanvas;
