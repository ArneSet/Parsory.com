"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cn } from "@/lib/utils/cn";
import { OBSIDIAN_SURFACE } from "./shaders/expeditionAtmosphere";

/**
 * The hero's optical horizon is registered to the scanner. The sweep refracts
 * its reflection in brushed obsidian and gains intensity while a scan runs.
 *
 * Progressive enhancement only: renders nothing below 768px, with
 * prefers-reduced-motion, or without WebGL — the CSS .parsory-optical-plane
 * underneath is the fallback. Load via next/dynamic(..., { ssr: false }).
 */

export interface HeroAmbientCanvasProps {
  isScanning?: boolean;
  /** Element the horizon line should run behind (the command console). */
  anchorRef?: RefObject<HTMLElement | null>;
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
/* Shader                                                                     */
/* -------------------------------------------------------------------------- */

const PLANE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const PLANE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform float uHorizon;
  uniform float uScan;
  uniform float uSweep;
  varying vec2 vUv;

  const vec3 INDIGO = vec3(0.416, 0.361, 1.0);
  const vec3 EMBER = vec3(1.0, 0.541, 0.239);
  const vec3 MIST = vec3(0.902, 0.914, 0.961);

  ${OBSIDIAN_SURFACE}

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    float x = (uv.x - 0.5 - uPointer.x * 0.016) * aspect;
    float y = uv.y - uHorizon;
    float px = 1.0 / uResolution.y;
    float aperture = 1.0 - smoothstep(0.21, 0.49, abs(uv.x - 0.5));
    vec3 tint = mix(INDIGO, EMBER, smoothstep(-0.3, 0.42, x));

    // The sweep bends the reflected light and the grain in the same patch of stone.
    float depth = 0.32 / max(-y, 0.012);
    vec2 ground = vec2(x * depth, depth);
    float travel = mix(0.008, uHorizon + 0.04, uSweep * uSweep);
    float crest = -y - travel + travel * (0.16 * x * x + 0.03 * x * uPointer.x);
    float width = 0.005 + travel * 0.045;
    float wave = exp(-pow(abs(crest) / width, 2.0)) * smoothstep(0.0, 0.13, uSweep);
    float refraction = wave * (0.18 + 0.82 * uScan);
    ground.y += refraction * (0.10 + 0.06 * uPointer.y);
    float polish = brushedObsidian(ground);
    float reflection = exp(-abs(ground.x - 0.12 * uPointer.x) * 1.45);
    float floorMask = smoothstep(0.0, 0.024, -y);
    vec3 col = tint * (reflection * (0.052 + 0.095 * polish) + polish * 0.017);
    col += mix(tint, MIST, 0.28) * refraction * (0.08 + 0.12 * polish) * exp(-x * x * 2.4);
    col *= floorMask;

    float dome = exp(-abs(y) * 7.5 - x * x * 1.5);
    float shelf = y - 0.082 - 0.023 * sin(3.1 * x + uTime * 0.045);
    float ridge = ridgeSilhouette(vec2(x, y) * 2.0, 4.3, 2.0 * px);
    float sky = smoothstep(-0.004, 0.007, y) * (1.0 - ridge * 0.65 * smoothstep(0.1, 0.42, abs(x)));
    col += mix(INDIGO, tint, 0.28) * (0.11 * dome + 0.025 * exp(-shelf * shelf * 140.0)) * sky;

    float line = exp(-pow(abs(y) / px, 2.0) * 0.55);
    col += mix(tint, MIST, 0.34 * exp(-x * x * 8.0)) * (line * (0.44 + 0.20 * uScan) + 0.058 * exp(-abs(y) * 95.0));
    float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
    col = (col + dither / 255.0) * aperture * smoothstep(0.03, 0.55, uv.y / max(uHorizon, 0.001));
    col = clamp(col, 0.0, 1.0);
    gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
  }
`;

function createPlaneUniforms() {
  return {
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uHorizon: { value: 0.42 },
    uScan: { value: 0 },
    uSweep: { value: 0 },
  };
}

type PlaneUniforms = ReturnType<typeof createPlaneUniforms>;

/* -------------------------------------------------------------------------- */
/* Scene                                                                      */
/* -------------------------------------------------------------------------- */

const IDLE_SWEEP_SECONDS = 7.5;
const SCAN_SWEEP_SECONDS = 1.7;

function OpticalPlane({
  isScanning,
  horizonRef,
}: {
  isScanning: boolean;
  horizonRef: RefObject<number>;
}) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => createPlaneUniforms(), []);
  const pointerTarget = useRef({ x: 0, y: 0 });
  const motion = useRef({ x: 0, y: 0, scan: 0, sweep: 0, horizon: -1 });

  useEffect(() => () => materialRef.current?.dispose(), []);

  // The canvas is pointer-events:none, so track the pointer on the window.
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

    const follow = 1 - Math.exp(-dt * 2.2);
    m.x += (target.x - m.x) * follow;
    m.y += (target.y - m.y) * follow;

    // Scanning eases in/out, and so does the sweep tempo — no tempo jumps.
    m.scan += ((isScanning ? 1 : 0) - m.scan) * (1 - Math.exp(-dt * (isScanning ? 3 : 1.2)));
    const period = IDLE_SWEEP_SECONDS + (SCAN_SWEEP_SECONDS - IDLE_SWEEP_SECONDS) * m.scan;
    m.sweep = (m.sweep + dt / period) % 1;

    const horizonTarget = horizonRef.current;
    m.horizon = m.horizon < 0 ? horizonTarget : m.horizon + (horizonTarget - m.horizon) * (1 - Math.exp(-dt * 8));

    const material = materialRef.current;
    if (!material) return;
    const u = material.uniforms as unknown as PlaneUniforms;
    u.uTime.value = state.clock.elapsedTime;
    u.uResolution.value.set(state.size.width * state.viewport.dpr, state.size.height * state.viewport.dpr);
    u.uPointer.value.set(m.x, m.y);
    u.uHorizon.value = m.horizon;
    u.uScan.value = m.scan;
    u.uSweep.value = m.sweep;
  });

  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={PLANE_VERTEX}
        fragmentShader={PLANE_FRAGMENT}
        transparent
        premultipliedAlpha
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

/* -------------------------------------------------------------------------- */
/* Canvas shell                                                               */
/* -------------------------------------------------------------------------- */

const DEFAULT_HORIZON = 0.42;

export function HeroAmbientCanvas({
  isScanning = false,
  anchorRef,
  onReady,
  className,
}: HeroAmbientCanvasProps) {
  const canRender = useSyncExternalStore(
    subscribeToCapabilities,
    getCanRenderSnapshot,
    getServerSnapshot,
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const horizonRef = useRef(DEFAULT_HORIZON);
  const [inView, setInView] = useState(true);
  const [ready, setReady] = useState(false);

  // Pause the render loop entirely while the hero is scrolled offscreen.
  useEffect(() => {
    const element = containerRef.current;
    if (!element || !canRender) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry?.isIntersecting ?? true),
      { threshold: 0 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [canRender]);

  // Keep the horizon running through the vertical centre of the anchor.
  useEffect(() => {
    const anchor = anchorRef?.current;
    const hero = anchor?.closest("section");
    if (!hero || !anchor) return;
    const measure = () => {
      const box = hero.getBoundingClientRect();
      const target = anchor.getBoundingClientRect();
      if (box.height <= 0) return;
      const centre = target.top + target.height * 0.5 - box.top;
      horizonRef.current = THREE.MathUtils.clamp(1 - centre / box.height, 0, 1);
      hero.style.setProperty("--optical-horizon", `${(1 - horizonRef.current) * 100}%`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(hero);
    observer.observe(anchor);
    // Status rows / errors re-centre the hero content without resizing the anchor.
    if (anchor.parentElement) observer.observe(anchor.parentElement);
    return () => {
      observer.disconnect();
      hero.style.removeProperty("--optical-horizon");
    };
  }, [anchorRef]);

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
        camera={{ position: [0, 0, 1] }}
        gl={{
          alpha: true,
          antialias: false,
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
        <OpticalPlane isScanning={isScanning} horizonRef={horizonRef} />
      </Canvas>
    </div>
  );
}

export default HeroAmbientCanvas;
