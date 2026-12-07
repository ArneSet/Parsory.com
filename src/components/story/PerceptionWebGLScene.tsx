"use client";

import { Component, memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { cn } from "@/lib/utils/cn";
import { actFromProgress } from "./acts";
import { DESKTOP_FOV, MOBILE_FOV, sampleCameraPose } from "./cameraChoreography";
import {
  auditClockFromProgress, beamReachFromProgress, breakthroughFromProgress, DEPLOY_STATION_Y, focusPositionFromProgress,
  layerEnergyFromFocus, layerReliefFromEnergy, stackCollapseFromProgress, stackLayerY, stackPresenceFromProgress,
  stageFromProgress, stationYFromProgress,
} from "./choreography";
import { createDeploymentStage } from "./deploymentStage";
import { createProductArtifacts, PLATE_SHAPE, SEMANTIC_CELLS, SURFACE_Y } from "./productArtifacts";
import {
  beamFragment, beamVertex, createParticleGeometry, glassFragment, glassVertex,
  hazeFragment, hazeVertex, particleFragment, particleVertex,
} from "./shaders";
import { StoryFallbackArt } from "./StoryFallbackArt";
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
const GL_OPTIONS_DESKTOP = { antialias: true, powerPreference: "high-performance", alpha: false } as const;
const GL_OPTIONS_MOBILE = { antialias: false, depth: false, stencil: false, powerPreference: "high-performance", alpha: false } as const;
/** The stage never takes the pointer: clicks reach the rail, wheel and touch reach the page. */
const CANVAS_STYLE = { pointerEvents: "none" } as const;

type CanvasStatus = "loading" | "ready" | "lost";

function createPlateGeometry(isMobile: boolean) {
  const shape = new THREE.Shape();
  const { halfX: x, halfZ: z, cut, depth, bevelSize, bevelThickness } = PLATE_SHAPE;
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
    depth, bevelEnabled: true, bevelSize, bevelThickness, bevelSegments: isMobile ? 1 : 2, steps: 1,
  });
  return geometry.translate(0, 0, -depth / 2).rotateX(-Math.PI / 2);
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

// Five paired traces fork from the read head and terminate at the margins of the protocols plate.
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

function createSculpture(isMobile: boolean) {
  const root = new THREE.Group();
  // One clock for every stack material: uProgress is the audit's own 0..1 (it holds at 1 through Movement II).
  const clock = {
    uTime: { value: 0 }, uProgress: { value: 0 }, uFocus: { value: 0 }, uPresence: { value: 1 },
    uBreak: { value: 0 }, uStationY: { value: 0 }, uLayerY: { value: TINTS.map(() => 0) },
  };
  const shader = (vertexShader: string, fragmentShader: string, extra: THREE.ShaderMaterialParameters = {}) =>
    new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false, fog: true,
      ...extra, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...clock, ...extra.uniforms },
    });

  const plate = createPlateGeometry(isMobile);
  const perimeter = new THREE.EdgesGeometry(plate, 18);
  // Movement I: real Parsory audit artifacts on every plate (productArtifacts.ts).
  const artifacts = createProductArtifacts(isMobile);
  // Movement II: the open stage below the stack (deploymentStage.ts).
  const stage = createDeploymentStage(isMobile);
  const strata = TINTS.map((color, i) => {
    const glass = shader(glassVertex, glassFragment, {
      uniforms: { uLayer: { value: i }, uTint: { value: new THREE.Color(color) } },
      defines: isMobile ? { LITE_GLASS: 1 } : {},
    });
    const rim = signalMaterial(color, 0.5);
    const layer = new THREE.Group();
    layer.add(new THREE.Mesh(plate, glass), new THREE.LineSegments(perimeter, rim));
    const surface = new THREE.Group();
    surface.position.y = SURFACE_Y;
    layer.add(surface);
    let detail: THREE.LineBasicMaterial | null = null;
    if (i === 0) {
      // Perceive: the page a crawler reads, crossed by the optical scan bar.
      surface.add(artifacts.pageSurface);
      layer.add(artifacts.scanBar);
    } else if (i === 3) {
      // Extract: the entity graph carries its own line art and hovers over the plate.
      surface.add(artifacts.entityGraph);
    } else {
      detail = signalMaterial(i === 1 ? MINT : color, 0.5);
      const geometry = i === 1 ? crawlGeometry() : i === 2 ? semanticGeometry() : reticleGeometry(0.86);
      surface.add(new THREE.LineSegments(geometry, detail));
      // Protocols: the port row. Diagnose: the 3-pillar verdict on the baseplate.
      if (i === 1) layer.add(artifacts.protocolPorts);
      if (i === 4) surface.add(artifacts.diagnosis);
    }
    root.add(layer);
    return { index: i, layer, surface, rim, detail };
  });

  const uPointScale = { value: 40 };
  const particles = new THREE.Points(createParticleGeometry(isMobile), shader(particleVertex, particleFragment, {
    blending: THREE.AdditiveBlending, uniforms: { uPointScale },
  }));
  // Positions span three different shapes on the GPU; the CPU position bounds describe only one.
  particles.frustumCulled = false;
  const beamUniforms = { uTop: { value: 1 }, uBottom: { value: -1 }, uLensY: { value: 0 }, uTip: { value: 0 }, uGain: { value: 1 } };
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 1, isMobile ? 20 : 48, 1, true),
    shader(beamVertex, beamFragment, { blending: THREE.AdditiveBlending, uniforms: beamUniforms }));
  // The beam grows far past its unit bounds once it fires down to the stage floor.
  beam.frustumCulled = false;
  const hazeUniforms = { uStage: { value: 0 }, uWarmth: { value: 0 } };
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 10.4), shader(hazeVertex, hazeFragment, {
    blending: THREE.AdditiveBlending, depthTest: false, fog: false, uniforms: hazeUniforms,
  }));
  haze.renderOrder = -10;
  root.add(haze, beam, particles, stage.root, artifacts.overlay);
  const layerY = TINTS.map(() => 0);
  const energies = TINTS.map(() => 0);
  const reliefs = TINTS.map(() => 1);

  function animate(
    progress: number,
    time: number,
    delta: number,
    camera: THREE.PerspectiveCamera,
    restQuaternion: THREE.Quaternion,
    width: number,
    height: number,
    pixelRatio: number,
  ) {
    const focus = focusPositionFromProgress(progress);
    const collapse = stackCollapseFromProgress(progress);
    const presence = stackPresenceFromProgress(progress);
    const breakthrough = breakthroughFromProgress(progress);
    const stationY = stationYFromProgress(progress);
    clock.uProgress.value = auditClockFromProgress(progress);
    clock.uFocus.value = focus;
    clock.uTime.value = time;
    clock.uPresence.value = presence;
    clock.uBreak.value = breakthrough;
    clock.uStationY.value = stationY;
    uPointScale.value = height * pixelRatio * (isMobile ? 0.050 : 0.033);
    for (const { index, layer, surface, rim, detail } of strata) {
      const energy = layerEnergyFromFocus(index, focus);
      const y = stackLayerY(index, progress);
      layerY[index] = y;
      clock.uLayerY.value[index] = y;
      layer.position.y = y;
      layer.visible = presence > 0.001;
      rim.opacity = (0.20 + 0.63 * energy) * presence;
      if (detail) detail.opacity = (0.16 + 0.72 * energy) * presence;
      // Every plate's relief sinks back into the glass as the stack folds for the break.
      surface.scale.y = Math.max(layerReliefFromEnergy(energy) * (1 - collapse), 0.02);
      energies[index] = energy * presence;
      reliefs[index] = surface.scale.y;
    }

    // The beam spans the stack, then fires down to the hosted surface and stays lit.
    const reach = beamReachFromProgress(progress);
    const top = (layerY[0] ?? 0) + 0.8;
    const bottom = THREE.MathUtils.lerp((layerY[4] ?? 0) - 0.8, DEPLOY_STATION_Y - 0.3, reach);
    beam.scale.y = top - bottom;
    beam.position.y = (top + bottom) / 2;
    beamUniforms.uTop.value = top;
    beamUniforms.uBottom.value = bottom;
    const plateBelow = Math.min(Math.floor(focus) + 1, TINTS.length - 1);
    const focusY = THREE.MathUtils.lerp(layerY[Math.floor(focus)] ?? 0, layerY[plateBelow] ?? 0, focus - Math.floor(focus));
    beamUniforms.uLensY.value = THREE.MathUtils.lerp(focusY, stationY, breakthrough);
    beamUniforms.uTip.value = reach > 0.001 && reach < 0.999 ? 1 : 0;
    beamUniforms.uGain.value = 1 - 0.2 * breakthrough;

    // The haze backlights whichever station the camera frames.
    haze.position.y = stationY;
    hazeUniforms.uStage.value = stageFromProgress(progress);
    hazeUniforms.uWarmth.value = THREE.MathUtils.smoothstep(progress, 0.76, 0.81);

    artifacts.update({ progress, time, delta, layerY, energy: energies, relief: reliefs, collapse, camera, width, height });
    stage.update({ progress, time, delta, camera, restQuaternion, width, height });
  }

  /**
   * Compiles every program and uploads every canvas texture up front. Each
   * act's artifacts stay invisible until their act, so without this their
   * shaders compile on the frame they first appear: measured, four programs
   * stall that frame for ~70ms, right as their set piece comes into view.
   */
  function prewarm(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    artifacts.bindRenderer(renderer);
    stage.bindRenderer(renderer);
    for (const texture of [...artifacts.textures, ...stage.textures]) renderer.initTexture(texture);
    void renderer.compileAsync(root, camera, scene).catch(() => undefined);
  }

  function dispose() {
    // Label sprites and canvas textures; meshes and lines are released below.
    artifacts.dispose();
    stage.dispose();
    // Shared slab, perimeter and quad buffers have several owners. Release each resource exactly once.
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

  return { root, haze, animate, prewarm, dispose };
}
type SceneProps = Pick<PerceptionWebGLSceneProps, "progressRef" | "sampleProgressRef" | "isMobile" | "isVisible"> & {
  onStatus: (status: CanvasStatus) => void;
};

function PerceptionStage({ progressRef, sampleProgressRef, isMobile, isVisible, onStatus }: SceneProps) {
  const mount = useRef<THREE.Group>(null);
  const sculpture = useRef<ReturnType<typeof createSculpture> | null>(null);
  const gl = useThree(state => state.gl);
  const getState = useThree(state => state.get);
  const invalidate = useThree(state => state.invalidate);
  const rigRef = useRef({
    position: new THREE.Vector3(), target: new THREE.Vector3(), lookAt: new THREE.Vector3(),
    offset: new THREE.Vector3(), pointer: new THREE.Vector2(), time: 0, progress: 0, firstFrame: true,
    restMatrix: new THREE.Matrix4(), restQuaternion: new THREE.Quaternion(),
  });

  useLayoutEffect(() => {
    const parent = mount.current;
    if (!parent) return;
    const model = createSculpture(isMobile);
    parent.add(model.root);
    const { scene, camera } = getState();
    model.prewarm(gl, scene, camera);
    sculpture.current = model;
    rigRef.current.firstFrame = true;
    invalidate();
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
  }, [gl, getState, invalidate, isMobile, onStatus]);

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
    const rig = rigRef.current;
    // Allow the very first frame to render while offscreen on mount so GPU pipelines are hot before scroll entry.
    if (!model || (!isVisible && !rig.firstFrame)) return;
    const dt = Math.min(delta, 0.1);
    const rawProgress = sampleProgressRef?.current ? sampleProgressRef.current() : progressRef.current;
    const progress = THREE.MathUtils.clamp(rawProgress, 0, 1);
    rig.progress = progress;
    const damping = rig.firstFrame ? 1 : 1 - Math.exp(-dt * (isMobile ? 11 : 6.5));
    rig.time += dt;
    sampleCameraPose(progress, isMobile, size.width / size.height, rig.position, rig.target);
    // The shot's own orientation, before the pointer (or the idle sway) moves the eye.
    rig.restQuaternion.setFromRotationMatrix(rig.restMatrix.lookAt(rig.position, rig.target, UP));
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
      rig.restQuaternion,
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

export const PerceptionWebGLScene = memo(function PerceptionWebGLScene({
  progressRef, sampleProgressRef, isVisible, isMobile,
}: PerceptionWebGLSceneProps) {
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
        <div className={cn("absolute inset-0 transform-gpu transition-opacity duration-700", status === "ready" ? "opacity-100" : "opacity-0")}>
          <SceneErrorBoundary onError={() => setStatus("lost")}>
            <Canvas
              key={isMobile ? "mobile" : "desktop"}
              dpr={isMobile ? 1 : [1, 1.75]}
              gl={isMobile ? GL_OPTIONS_MOBILE : GL_OPTIONS_DESKTOP}
              frameloop={isVisible ? "always" : "demand"}
              camera={{ fov: isMobile ? MOBILE_FOV : DESKTOP_FOV, near: 0.1, far: 100 }}
              style={CANVAS_STYLE}
            >
              <color attach="background" args={[VOID]} />
              <fogExp2 attach="fog" args={[VOID, 0.022]} />
              <PerceptionStage
                progressRef={progressRef}
                sampleProgressRef={sampleProgressRef}
                isVisible={isVisible}
                isMobile={isMobile}
                onStatus={setStatus}
              />
            </Canvas>
          </SceneErrorBoundary>
        </div>
      )}

      {showVector && (
        <div className="absolute inset-x-0 bottom-[23rem] top-16 flex items-center justify-center px-8 py-2 md:inset-y-0 md:left-auto md:right-0 md:w-[62%] md:px-16 md:py-0">
          <StoryFallbackArt act={act} className="h-auto max-h-full w-full max-w-md" />
        </div>
      )}
    </div>
  );
});

export default PerceptionWebGLScene;
