"use client";

import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { cn } from "@/lib/utils/cn";
import { actFromProgress } from "./acts";
import { DESKTOP_FOV, MOBILE_FOV, sampleCameraPose } from "./cameraChoreography";
import { focusPositionFromProgress } from "./choreography";
import { IsometricStackArt } from "./IsometricStackArt";
import {
  CONSTELLATION_LINKS, CONSTELLATION_POINTS, constellationTint, createProductArtifacts, isEntityNode, SEMANTIC_CELLS,
} from "./productArtifacts";
import {
  beamFragment, beamVertex, createParticleGeometry, glassFragment, glassVertex,
  hazeFragment, hazeVertex, particleFragment, particleVertex,
} from "./shaders";
import type { PerceptionWebGLSceneProps, StoryAct } from "./types";
import { REDUCED_MOTION_QUERY, useHydrated, useMediaQuery } from "./useMediaQuery";

const VOID = "#06060A";
const INDIGO = "#6A5CFF";
const AURORA = "#A855F7";
const EMBER = "#FF8A3D";
const MINT = "#34D399";
const TINTS = [INDIGO, INDIGO, AURORA, AURORA, EMBER];
const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);
const GL_OPTIONS = { antialias: true, powerPreference: "high-performance", alpha: false } as const;

type CanvasStatus = "loading" | "ready" | "lost";

function createPlateGeometry() {
  const shape = new THREE.Shape();
  const x = 2.62, z = 1.62, cut = 0.23;
  shape.moveTo(-x + cut, -z);
  shape.lineTo(x - cut, -z);
  shape.lineTo(x, -z + cut);
  shape.lineTo(x, z - cut);
  shape.lineTo(x - cut, z);
  shape.lineTo(-x + cut, z);
  shape.lineTo(-x, z - cut);
  shape.lineTo(-x, -z + cut);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.085, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.035, bevelSegments: 2, steps: 1,
  });
  return geometry.translate(0, 0, -0.0425).rotateX(-Math.PI / 2);
}

function lineGeometry(segments: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(segments, 3));
  return geometry;
}

function arc(segments: number[], radius: number, y: number, from: number, to: number) {
  const count = Math.ceil(48 * (to - from) / (Math.PI * 2));
  for (let i = 0; i < count; i++) {
    const a = from + (to - from) * i / count;
    const b = from + (to - from) * (i + 1) / count;
    segments.push(radius * Math.cos(a), y, radius * Math.sin(a), radius * Math.cos(b), y, radius * Math.sin(b));
  }
}

function reticleGeometry(radius: number) {
  const segments: number[] = [];
  arc(segments, radius * 0.73, 0, 0, 2 * Math.PI);
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    arc(segments, radius, 0, angle, angle + 0.86);
    const x = Math.cos(angle), z = Math.sin(angle);
    segments.push(radius * 1.04 * x, 0, radius * 1.04 * z, radius * 1.15 * x, 0, radius * 1.15 * z);
  }
  return lineGeometry(segments);
}

function signalMaterial(color: string, opacity: number) {
  return new THREE.LineBasicMaterial({
    color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
}

// Five paired traces fork from the read head and terminate at the margins of the parse plate.
function crawlGeometry() {
  const segments: number[] = [];
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z = (i - 2) * 0.32;
      const bend = 0.48 + i * 0.18;
      const endZ = z + (i % 2 ? 0.36 : -0.36);
      const startZ = z * 0.27;
      segments.push(
        sign * 0.24, 0, startZ, sign * bend, 0, startZ,
        sign * bend, 0, startZ, sign * (bend + 0.48), 0, endZ,
        sign * (bend + 0.48), 0, endZ, sign * (2.28 - i * 0.035), 0, endZ,
      );
    }
  }
  return lineGeometry(segments);
}

// The raised cells form a page layout in relief, with a header, columns and subordinate rows.
function semanticGeometry() {
  const segments: number[] = [];
  for (const [x, z, width, depth, h] of SEMANTIC_CELLS) {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const c = -b, d = a;
      const px = x + a * width / 2, pz = z + b * depth / 2;
      segments.push(px, 0, pz, px, h, pz, px, h, pz, x + c * width / 2, h, z + d * depth / 2);
    }
    const left = x - width * 0.37;
    segments.push(left, h, z - depth * 0.18, left + width * 0.46, h, z - depth * 0.18);
  }
  return lineGeometry(segments);
}

function createConstellation(material: THREE.LineBasicMaterial) {
  const points = CONSTELLATION_POINTS;
  const segments: number[] = [];
  for (const [a, b] of CONSTELLATION_LINKS) segments.push(...points[a], ...points[b]);

  const nodes = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }),
    points.length,
  );
  const marker = new THREE.Object3D();
  const tint = new THREE.Color();
  points.forEach(([x, y, z], i) => {
    marker.position.set(x, y, z);
    // The four main nodes carry the entity pills (productArtifacts.ts).
    marker.scale.setScalar(isEntityNode(i) ? 0.062 : 0.039);
    marker.updateMatrix();
    nodes.setMatrixAt(i, marker.matrix);
    nodes.setColorAt(i, tint.set(constellationTint(i)));
  });
  const group = new THREE.Group();
  group.add(new THREE.LineSegments(lineGeometry(segments), material), nodes);
  return { group, nodes };
}

function createSculpture(isMobile: boolean) {
  const root = new THREE.Group();
  const clock = {
    uTime: { value: 0 }, uProgress: { value: 0 }, uFocus: { value: 0 }, uSpacing: { value: 0.25 },
  };
  const shader = (vertexShader: string, fragmentShader: string, extra: THREE.ShaderMaterialParameters = {}) =>
    new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false, fog: true,
      ...extra, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...clock, ...extra.uniforms },
    });

  const plate = createPlateGeometry();
  const perimeter = new THREE.EdgesGeometry(plate, 18);
  // Real Parsory artifacts in place of the abstract placeholders (productArtifacts.ts).
  const artifacts = createProductArtifacts(isMobile);
  const strata = TINTS.map((color, i) => {
    const glass = shader(glassVertex, glassFragment, {
      uniforms: { uLayer: { value: i }, uTint: { value: new THREE.Color(color) } },
    });
    const rim = signalMaterial(color, 0.5);
    const layer = new THREE.Group();
    layer.add(new THREE.Mesh(plate, glass), new THREE.LineSegments(perimeter, rim));
    const surface = new THREE.Group();
    surface.position.y = 0.082;
    layer.add(surface);
    let detail: THREE.LineBasicMaterial | null = null;
    let nodeMaterial: THREE.MeshBasicMaterial | undefined;
    if (i === 0) {
      // Perceive: the page a crawler reads, crossed by the optical scan bar.
      surface.add(artifacts.pageSurface);
      layer.add(artifacts.scanBar);
    } else {
      detail = signalMaterial(i === 1 ? MINT : color, 0.5);
      if (i === 3) {
        const { group, nodes } = createConstellation(detail);
        surface.add(group);
        nodeMaterial = nodes.material;
      } else {
        const geometry = i === 1 ? crawlGeometry() : i === 2 ? semanticGeometry() : reticleGeometry(0.86);
        surface.add(new THREE.LineSegments(geometry, detail));
      }
      if (i === 1) layer.add(artifacts.pinAnchors);
    }
    root.add(layer);
    return { index: i, layer, surface, rim, detail, nodeMaterial };
  });

  const uPointScale = { value: 40 };
  const particles = new THREE.Points(createParticleGeometry(isMobile), shader(particleVertex, particleFragment, {
    blending: THREE.AdditiveBlending, uniforms: { uPointScale },
  }));
  // Positions span three different shapes on the GPU; the CPU position bounds describe only one.
  particles.frustumCulled = false;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1, isMobile ? 32 : 48, 1, true),
    shader(beamVertex, beamFragment, { blending: THREE.AdditiveBlending }));
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 10.4), shader(hazeVertex, hazeFragment, {
    blending: THREE.AdditiveBlending, depthTest: false, fog: false,
  }));
  haze.renderOrder = -10;
  root.add(haze, beam, particles, artifacts.overlay);
  const energies = TINTS.map(() => 0);
  const reliefs = TINTS.map(() => 1);

  function animate(
    progress: number,
    time: number,
    delta: number,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    pixelRatio: number,
  ) {
    const focus = focusPositionFromProgress(progress);
    const spacing = 0.25 + 0.72 * THREE.MathUtils.smoothstep(progress, 0, 0.25);
    clock.uProgress.value = progress;
    clock.uFocus.value = focus;
    clock.uTime.value = time;
    clock.uSpacing.value = spacing;
    uPointScale.value = height * pixelRatio * (isMobile ? 0.050 : 0.033);
    for (const { index, layer, surface, rim, detail, nodeMaterial } of strata) {
      const energy = 1 - THREE.MathUtils.smoothstep(Math.abs(index - focus), 0, 1);
      layer.position.y = (2 - index) * spacing;
      rim.opacity = 0.20 + 0.63 * energy;
      if (detail) detail.opacity = 0.16 + 0.72 * energy;
      surface.scale.y = 0.12 + 0.88 * energy;
      if (nodeMaterial) nodeMaterial.opacity = 0.22 + 0.78 * energy;
      energies[index] = energy;
      reliefs[index] = surface.scale.y;
    }
    beam.scale.y = 4 * spacing + 1.60;
    artifacts.update({ progress, time, delta, spacing, energy: energies, relief: reliefs, camera, width, height });
  }

  function dispose() {
    // Label sprites and canvas textures; meshes and lines are released below.
    artifacts.dispose();
    // Shared slab and perimeter buffers have five owners. Release each resource exactly once.
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    root.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments || object instanceof THREE.Points) {
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
      }
      if (object instanceof THREE.InstancedMesh) object.dispose();
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }

  return { root, haze, animate, dispose };
}

type SceneProps = Pick<PerceptionWebGLSceneProps, "progressRef" | "isMobile" | "isVisible"> & {
  onStatus: (status: CanvasStatus) => void;
};

function PerceptionStage({ progressRef, isMobile, isVisible, onStatus }: SceneProps) {
  const mount = useRef<THREE.Group>(null);
  const sculpture = useRef<ReturnType<typeof createSculpture> | null>(null);
  const gl = useThree(state => state.gl);
  const rigRef = useRef({
    position: new THREE.Vector3(), target: new THREE.Vector3(), lookAt: new THREE.Vector3(),
    offset: new THREE.Vector3(), pointer: new THREE.Vector2(), time: 0, firstFrame: true,
  });

  useLayoutEffect(() => {
    const parent = mount.current;
    if (!parent) return;
    const model = createSculpture(isMobile);
    parent.add(model.root);
    sculpture.current = model;
    rigRef.current.firstFrame = true;
    const lost = (event: Event) => {
      event.preventDefault();
      onStatus("lost");
    };
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", lost);
    if (gl.getContext().isContextLost()) onStatus("lost");
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      parent.remove(model.root);
      model.dispose();
      sculpture.current = null;
    };
  }, [gl, isMobile, onStatus]);

  // The editorial stage passes pointer events through to links and native scrolling.
  useEffect(() => {
    if (isMobile || !isVisible) return;
    const pointer = rigRef.current.pointer;
    const track = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointer.set(
        THREE.MathUtils.clamp(2 * event.clientX / window.innerWidth - 1, -1, 1),
        THREE.MathUtils.clamp(2 * event.clientY / window.innerHeight - 1, -1, 1),
      );
    };
    const reset = () => { pointer.set(0, 0); };
    window.addEventListener("pointermove", track, { passive: true });
    document.documentElement.addEventListener("pointerleave", reset);
    return () => {
      window.removeEventListener("pointermove", track);
      document.documentElement.removeEventListener("pointerleave", reset);
      reset();
    };
  }, [isMobile, isVisible]);

  useFrame(({ camera, size }, delta) => {
    const model = sculpture.current;
    if (!model || !isVisible) return;
    const rig = rigRef.current;
    const progress = THREE.MathUtils.clamp(progressRef.current, 0, 1);
    const damping = rig.firstFrame ? 1 : 1 - Math.exp(-delta * 6.5);
    rig.time += Math.min(delta, 0.1);
    sampleCameraPose(progress, isMobile, size.width / size.height, rig.position, rig.target);
    const yaw = isMobile ? Math.sin(rig.time * 0.28) * 0.012 : rig.pointer.x * 0.10;
    const pitch = isMobile ? Math.sin(rig.time * 0.37) * 0.006 : rig.pointer.y * 0.045;
    rig.offset.copy(rig.position).sub(rig.target).applyAxisAngle(RIGHT, pitch).applyAxisAngle(UP, yaw);
    rig.position.copy(rig.target).add(rig.offset);
    camera.position.lerp(rig.position, damping);
    rig.lookAt.lerp(rig.target, damping);
    camera.lookAt(rig.lookAt);
    model.haze.quaternion.copy(camera.quaternion);
    model.animate(
      progress,
      rig.time,
      Math.min(delta, 0.1),
      camera as THREE.PerspectiveCamera,
      size.width,
      size.height,
      gl.getPixelRatio(),
    );
    if (rig.firstFrame) {
      rig.firstFrame = false;
      onStatus("ready");
    }
  });
  return <group ref={mount} />;
}

let webglSupport: boolean | undefined;

/** Whether this browser can create a WebGL context at all (probed once, then released). */
function supportsWebGL(): boolean {
  if (webglSupport !== undefined) return webglSupport;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    webglSupport = gl !== null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

/** Any render-time failure inside the WebGL tree falls back to the vector stack. */
class SceneErrorBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Follows the act behind `progressRef` (one React update per act change). */
function useActFromProgress(progressRef: PerceptionWebGLSceneProps["progressRef"], running: boolean): StoryAct {
  const [act, setAct] = useState<StoryAct>(0);
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last: StoryAct | null = null;
    const loop = () => {
      const next = actFromProgress(progressRef.current);
      if (next !== last) {
        last = next;
        setAct(next);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [progressRef, running]);
  return act;
}

export function PerceptionWebGLScene({ progressRef, isVisible, isMobile }: PerceptionWebGLSceneProps) {
  const [status, setStatus] = useState<CanvasStatus>("loading");
  // Decided after hydration only: the server cannot know about motion
  // preferences or WebGL, and nothing pale should flash before the canvas.
  const hydrated = useHydrated();
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const canvasEnabled = hydrated && !reducedMotion && status !== "lost" && supportsWebGL();
  const showVector = hydrated && !canvasEnabled;
  const act = useActFromProgress(progressRef, isVisible && showVector);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {canvasEnabled && (
        <div className={cn("absolute inset-0 transition-opacity duration-700", status === "ready" ? "opacity-100" : "opacity-0")}>
          <SceneErrorBoundary onError={() => setStatus("lost")}>
            <Canvas
              dpr={isMobile ? [1, 1.5] : [1, 1.75]}
              gl={GL_OPTIONS}
              frameloop={isVisible ? "always" : "demand"}
              camera={{ fov: isMobile ? MOBILE_FOV : DESKTOP_FOV, near: 0.1, far: 100 }}
            >
              <color attach="background" args={[VOID]} />
              <fogExp2 attach="fog" args={[VOID, 0.022]} />
              <PerceptionStage progressRef={progressRef} isVisible={isVisible} isMobile={isMobile} onStatus={setStatus} />
            </Canvas>
          </SceneErrorBoundary>
        </div>
      )}

      {showVector && (
        <div className="absolute inset-x-0 bottom-[23rem] top-16 flex items-center justify-center px-8 py-2 md:inset-y-0 md:left-auto md:right-0 md:w-[62%] md:px-16 md:py-0">
          <IsometricStackArt activeIndex={act} gap={0.5} className="h-auto max-h-full w-full max-w-md" />
        </div>
      )}
    </div>
  );
}

export default PerceptionWebGLScene;
