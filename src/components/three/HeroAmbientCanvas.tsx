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

/**
 * Hero backdrop: an understated optical plane. A hairline perspective floor
 * grid recedes into a single horizon line that sits behind the command
 * console; a faint scan plane sweeps toward the viewer, splitting the grid
 * into indigo/ember fringes (micro-refraction) as it passes. While a scan is
 * running the sweep accelerates and brightens.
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

  // Anti-aliased grid coverage for a coordinate whose screen derivative is d.
  float gridLines(vec2 g, vec2 d) {
    vec2 dist = abs(fract(g - 0.5) - 0.5) / max(d, vec2(1e-4));
    return 1.0 - min(min(dist.x, dist.y), 1.0);
  }

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    float horizon = uHorizon + uPointer.y * 0.008;
    float vanishX = 0.5 + uPointer.x * 0.018;

    // Ground-plane projection: depth grows toward the horizon. Everything is
    // computed branch-free so the derivatives stay well defined.
    float below = max(horizon - uv.y, 1e-3);
    float floorMask = step(uv.y, horizon);
    float depth = 0.16 / below;
    float lateral = (uv.x - vanishX) * aspect * depth;
    // Half-cell lateral offset: lines pair up around the vanishing point
    // instead of one axis line running down through the content.
    vec2 g = vec2(lateral * 1.9 + 0.5, depth * 1.9 + uTime * 0.035);
    vec2 d = fwidth(g);

    // Scan plane: a band travelling from the horizon toward the viewer.
    float bandDepth = mix(9.0, 0.35, uSweep);
    float bandWidth = 0.1 * bandDepth + 0.04;
    float band = exp(-pow((depth - bandDepth) / bandWidth, 2.0)) * floorMask;
    float bandPower = 0.22 + 0.78 * uScan;

    // Micro-refraction: the plane bends the grid and splits it into fringes.
    float shift = band * bandPower * 0.08;
    float gridR = gridLines(g + vec2(0.0, shift), d);
    float gridG = gridLines(g, d);
    float gridB = gridLines(g - vec2(0.0, shift), d);

    float density = 1.0 - smoothstep(0.22, 0.8, max(d.x, d.y));
    float nearFade = smoothstep(0.0, 0.2, horizon - uv.y);
    float sideFade = 1.0 - smoothstep(0.26, 0.56, abs(uv.x - 0.5));
    float gridMask = floorMask * density * nearFade * sideFade;

    vec3 fringe = mix(INDIGO, EMBER, smoothstep(0.25, 0.75, uv.x));
    vec3 col = vec3(gridR, gridG, gridB) * MIST * 0.085 * gridMask;
    col += fringe * band * bandPower * 0.05 * sideFade;
    col += vec3(gridR * 0.9, 0.0, gridB) * fringe * band * bandPower * 0.32 * gridMask;

    // Horizon hairline with a whisper of bloom, fading toward the edges.
    float px = (uv.y - horizon) * uResolution.y;
    float hairline = exp(-px * px * 0.45);
    float bloom = exp(-abs(px) * 0.05);
    float horizonMask = 1.0 - smoothstep(0.12, 0.5, abs(uv.x - vanishX));
    vec3 horizonColor = mix(fringe, MIST, 0.45 * (1.0 - smoothstep(0.0, 0.25, abs(uv.x - vanishX))));
    col += horizonColor * (hairline * (0.42 + 0.3 * uScan) + bloom * (0.03 + 0.05 * uScan)) * horizonMask;

    // Faint indigo haze just above the horizon.
    float sky = max(uv.y - horizon, 0.0);
    col += INDIGO * exp(-sky * 7.0) * (1.0 - step(uv.y, horizon)) * horizonMask * 0.045;

    // Dither against banding, then emit premultiplied light.
    col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;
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
    const container = containerRef.current;
    const anchor = anchorRef?.current;
    if (!container || !anchor || !canRender) return;
    const measure = () => {
      const box = container.getBoundingClientRect();
      const target = anchor.getBoundingClientRect();
      if (box.height <= 0) return;
      const centre = target.top + target.height * 0.5 - box.top;
      horizonRef.current = Math.min(0.8, Math.max(0.2, 1 - centre / box.height));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(anchor);
    // Status rows / errors re-centre the hero content without resizing the anchor.
    if (anchor.parentElement) observer.observe(anchor.parentElement);
    return () => observer.disconnect();
  }, [anchorRef, canRender]);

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
