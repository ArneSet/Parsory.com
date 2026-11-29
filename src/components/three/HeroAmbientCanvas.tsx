"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cn } from "@/lib/utils/cn";

/**
 * Ambient hero backdrop: a dark-space Indigo -> Aurora -> Ember light field
 * (domain-warped volumetric haze + horizon swoosh) with drifting micro-signal
 * particles and gentle pointer parallax. While `isScanning` is true an
 * electric Indigo -> Ember optical scan beam sweeps across the field.
 *
 * Progressive enhancement only — renders nothing on < 768px, with
 * prefers-reduced-motion, or without WebGL. The hero's CSS aurora
 * (.parsory-atmosphere) underneath is the fallback. Always load this module via
 * next/dynamic(..., { ssr: false }).
 */

export interface HeroAmbientCanvasProps {
  isScanning?: boolean;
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
  const queries = [
    window.matchMedia(DESKTOP_QUERY),
    window.matchMedia(REDUCED_MOTION_QUERY),
  ];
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
/* Shaders                                                                    */
/* -------------------------------------------------------------------------- */

const BRAND_GLSL = /* glsl */ `
  const vec3 INDIGO = vec3(0.416, 0.361, 1.0);
  const vec3 AURORA = vec3(0.659, 0.333, 0.969);
  const vec3 EMBER = vec3(1.0, 0.541, 0.239);

  vec3 brandRamp(float x) {
    x = clamp(x, 0.0, 1.0);
    vec3 c = mix(INDIGO, AURORA, smoothstep(0.0, 0.55, x));
    return mix(c, EMBER, smoothstep(0.55, 1.0, x));
  }
`;

const FIELD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FIELD_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform float uScan;
  uniform float uScanPos;
  varying vec2 vUv;

  ${BRAND_GLSL}

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = r * p * 2.02 + 3.1;
      a *= 0.5;
    }
    return v;
  }

  // Haze ramp ends in a rose bridge before Ember: low-luminance orange
  // reads muddy on obsidian, so pure Ember is kept for accents & the beam.
  vec3 hazeRamp(float x) {
    x = clamp(x, 0.0, 1.0);
    vec3 c = mix(INDIGO, AURORA, smoothstep(0.0, 0.5, x));
    c = mix(c, vec3(0.86, 0.42, 0.64), smoothstep(0.55, 0.86, x));
    return mix(c, EMBER, smoothstep(0.88, 1.0, x) * 0.55);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    p -= uPointer * vec2(0.04, 0.03);
    float t = uTime * 0.035;

    // Domain-warped volumetric haze
    vec2 q = vec2(
      fbm(p * 1.25 + vec2(t, -t * 0.7)),
      fbm(p * 1.25 + vec2(-t * 0.8, t) + 5.2)
    );
    float n = fbm(p * 1.6 + q * 1.9 + vec2(t * 0.5, 0.0));

    vec3 hazeColor = hazeRamp(uv.x * 1.05 - 0.03 + (q.x - 0.5) * 0.5);
    float upper = smoothstep(0.02, 0.8, uv.y);
    float vignette = 1.0 - smoothstep(0.3, 1.05, length(p * vec2(0.62, 1.05) - vec2(0.0, 0.12)));
    float density = smoothstep(0.32, 0.9, n) * (0.3 + 0.7 * upper) * vignette;

    // Scan beam: electric Indigo -> Ember sweep with a lit wake
    float dx = uv.x - uScanPos + (uv.y - 0.5) * 0.06;
    float beamCore = exp(-dx * dx * 26000.0);
    float beamGlow = exp(-dx * dx * 380.0);
    // Lit wake trails behind (left of) the beam head
    float wake = smoothstep(-0.32, 0.0, dx) * (1.0 - step(0.0, dx));
    float beamFade = smoothstep(0.0, 0.18, uv.y) * smoothstep(1.0, 0.82, uv.y);
    vec3 beamColor = mix(INDIGO, EMBER, clamp(uScanPos, 0.0, 1.0));
    density *= 1.0 + wake * uScan * 1.6;

    vec3 col = hazeColor * density * 0.44;

    // Horizon swoosh — echoes the brand board light arc
    float arcY = 0.07 + 0.15 * pow(uv.x, 1.7) + 0.008 * sin(uv.x * 7.0 + uTime * 0.35);
    float d = uv.y - arcY;
    float arcMask = smoothstep(0.02, 0.35, uv.x) * (0.75 + 0.25 * sin(uTime * 0.5));
    col += brandRamp(uv.x * 0.9 + 0.1) * (exp(-d * d * 14000.0) * 0.38 + exp(-d * d * 300.0) * 0.12) * arcMask;

    col += (beamColor * (beamCore * 1.15 + beamGlow * 0.32) + vec3(1.0) * beamCore * 0.4) * uScan * beamFade;

    // Dither against gradient banding
    col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;
    col = clamp(col, 0.0, 1.0);

    // Premultiplied output: light is added on top of the obsidian page
    float alpha = max(col.r, max(col.g, col.b));
    gl_FragColor = vec4(col, alpha);
  }
`;

const PARTICLE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSize;
  uniform float uScan;
  uniform float uScanPos;
  attribute float aSeed;
  attribute float aScale;
  varying vec3 vColor;
  varying float vAlpha;

  ${BRAND_GLSL}

  void main() {
    vec3 pos = position;
    float t = uTime;
    pos.y = mod(pos.y + t * (0.04 + aSeed * 0.07) + 4.0, 8.0) - 4.0;
    pos.x += sin(t * 0.22 + aSeed * 12.0) * 0.14;
    pos.z += cos(t * 0.18 + aSeed * 9.0) * 0.12;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vec4 clip = projectionMatrix * mv;
    gl_Position = clip;

    float sx = clip.x / clip.w * 0.5 + 0.5;
    float d = sx - uScanPos;
    float lit = exp(-d * d * 520.0) * uScan;
    float twinkle = 0.5 + 0.5 * sin(t * (0.9 + aSeed * 1.8) + aSeed * 40.0);
    float edge = smoothstep(4.0, 3.1, abs(pos.y));

    gl_PointSize = uSize * aScale * uPixelRatio * (1.0 + lit * 1.8) / max(-mv.z, 0.5);
    vColor = mix(brandRamp(sx + (aSeed - 0.5) * 0.25), vec3(1.0, 0.96, 0.92), lit * 0.65);
    vAlpha = ((0.18 + 0.5 * twinkle) * (0.45 + 0.55 * aScale) + lit) * edge;
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float r = length(gl_PointCoord - 0.5);
    float disc = smoothstep(0.5, 0.0, r);
    disc *= disc;
    float a = clamp(disc * vAlpha, 0.0, 1.0);
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor * a, a);
  }
`;

/* -------------------------------------------------------------------------- */
/* Scene                                                                      */
/* -------------------------------------------------------------------------- */

const PARTICLE_COUNT = 520;

/** Deterministic PRNG (mulberry32) — keeps render pure and the field stable. */
function createRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildParticleGeometry(count: number): THREE.BufferGeometry {
  const random = createRandom(0x9a750f);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const scales = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (random() - 0.5) * 15;
    positions[i * 3 + 1] = (random() - 0.5) * 8;
    positions[i * 3 + 2] = -3 + random() * 4.5;
    seeds[i] = random();
    scales[i] = 0.35 + Math.pow(random(), 2.2) * 1.15;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
  return geometry;
}

function createFieldUniforms() {
  return {
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uScan: { value: 0 },
    uScanPos: { value: -0.25 },
  };
}

function createParticleUniforms() {
  return {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uSize: { value: 30 },
    uScan: { value: 0 },
    uScanPos: { value: -0.25 },
  };
}

type FieldUniforms = ReturnType<typeof createFieldUniforms>;
type ParticleUniforms = ReturnType<typeof createParticleUniforms>;

function AmbientScene({ isScanning }: { isScanning: boolean }) {
  const fieldRef = useRef<THREE.Mesh>(null);
  const fieldMaterialRef = useRef<THREE.ShaderMaterial>(null);
  const pointsRef = useRef<THREE.Points>(null);
  const particleMaterialRef = useRef<THREE.ShaderMaterial>(null);

  const pointerTarget = useRef({ x: 0, y: 0 });
  const motion = useRef({ x: 0, y: 0, scan: 0, sweep: -0.25 });

  const fieldUniforms = useMemo(() => createFieldUniforms(), []);
  const particleUniforms = useMemo(() => createParticleUniforms(), []);

  const particleGeometry = useMemo(
    () => buildParticleGeometry(PARTICLE_COUNT),
    [],
  );

  // Explicit GPU resource cleanup on unmount.
  useEffect(() => {
    const field = fieldRef.current;
    const fieldMaterial = fieldMaterialRef.current;
    const particleMaterial = particleMaterialRef.current;
    return () => {
      field?.geometry.dispose();
      fieldMaterial?.dispose();
      particleMaterial?.dispose();
      particleGeometry.dispose();
    };
  }, [particleGeometry]);

  // Canvas is pointer-events:none, so track the pointer on the window.
  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      pointerTarget.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointerTarget.current.y = -((event.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const m = motion.current;
    const target = pointerTarget.current;

    const follow = 1 - Math.exp(-dt * 2.4);
    m.x += (target.x - m.x) * follow;
    m.y += (target.y - m.y) * follow;

    const scanFollow = 1 - Math.exp(-dt * (isScanning ? 3.2 : 1.4));
    m.scan += ((isScanning ? 1 : 0) - m.scan) * scanFollow;
    if (m.scan > 0.002) {
      m.sweep += dt / 2.3;
      if (m.sweep > 1.3) m.sweep = -0.3;
    } else {
      m.sweep = -0.3;
    }

    const t = state.clock.elapsedTime;

    const fieldMaterial = fieldMaterialRef.current;
    if (fieldMaterial) {
      const u = fieldMaterial.uniforms as unknown as FieldUniforms;
      u.uTime.value = t;
      u.uResolution.value.set(state.size.width, state.size.height);
      u.uPointer.value.set(m.x, m.y);
      u.uScan.value = m.scan;
      u.uScanPos.value = m.sweep;
    }

    const particleMaterial = particleMaterialRef.current;
    if (particleMaterial) {
      const u = particleMaterial.uniforms as unknown as ParticleUniforms;
      u.uTime.value = t;
      u.uPixelRatio.value = state.viewport.dpr;
      u.uScan.value = m.scan;
      u.uScanPos.value = m.sweep;
    }

    const points = pointsRef.current;
    if (points) {
      points.rotation.y = m.x * 0.08;
      points.rotation.x = -m.y * 0.05;
    }

    state.camera.position.x = m.x * 0.4;
    state.camera.position.y = m.y * 0.25;
    state.camera.lookAt(0, 0, 0);
  });

  return (
    <>
      <mesh ref={fieldRef} frustumCulled={false} renderOrder={-1}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          ref={fieldMaterialRef}
          uniforms={fieldUniforms}
          vertexShader={FIELD_VERTEX}
          fragmentShader={FIELD_FRAGMENT}
          transparent
          premultipliedAlpha
          depthTest={false}
          depthWrite={false}
        />
      </mesh>

      <points
        ref={pointsRef}
        geometry={particleGeometry}
        frustumCulled={false}
        renderOrder={1}
      >
        <shaderMaterial
          ref={particleMaterialRef}
          uniforms={particleUniforms}
          vertexShader={PARTICLE_VERTEX}
          fragmentShader={PARTICLE_FRAGMENT}
          transparent
          premultipliedAlpha
          blending={THREE.AdditiveBlending}
          depthTest={false}
          depthWrite={false}
        />
      </points>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Canvas shell                                                               */
/* -------------------------------------------------------------------------- */

export function HeroAmbientCanvas({
  isScanning = false,
  className,
}: HeroAmbientCanvasProps) {
  const canRender = useSyncExternalStore(
    subscribeToCapabilities,
    getCanRenderSnapshot,
    getServerSnapshot,
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [ready, setReady] = useState(false);

  // Pause the render loop entirely while the hero is scrolled offscreen.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !canRender) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry?.isIntersecting ?? true),
      { threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [canRender]);

  if (!canRender) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 transition-opacity duration-[1600ms] ease-out",
        ready ? "opacity-100" : "opacity-0",
        className,
      )}
    >
      <Canvas
        dpr={[1, 1.5]}
        frameloop={inView ? "always" : "never"}
        camera={{ position: [0, 0, 6], fov: 50, near: 0.1, far: 40 }}
        gl={{
          alpha: true,
          antialias: false,
          depth: false,
          stencil: false,
          powerPreference: "high-performance",
        }}
        onCreated={() => setReady(true)}
        style={{ pointerEvents: "none" }}
      >
        <AmbientScene isScanning={isScanning} />
      </Canvas>
    </div>
  );
}

export default HeroAmbientCanvas;
