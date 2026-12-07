import * as THREE from "three";
import {
  createHudTexture,
  createPlaqueTexture,
  finaleFontLoads,
  HUD_ASPECT,
  paintHud,
  paintPlaque,
  PLAQUE_ASPECT,
  resolveCanvasFonts,
} from "@/components/three/sensory/outputCardTexture";
import {
  BLUEPRINT_FRAGMENT,
  BLUEPRINT_VERTEX,
  createBlueprintUniforms,
} from "@/components/three/shaders/blueprintKit";
import {
  CORE_FRAGMENT,
  CORE_VERTEX,
  createCoreUniforms,
  createDoorUniforms,
  createFilamentUniforms,
  createNodeUniforms,
  DOOR_FRAGMENT,
  DOOR_VERTEX,
  FILAMENT_FRAGMENT,
  FILAMENT_VERTEX,
  NODE_FRAGMENT,
  NODE_VERTEX,
} from "@/components/three/shaders/hostedCore";
import {
  createOpticalGlassUniforms,
  createProjectionUniforms,
  OPTICAL_GLASS_FRAGMENT,
  OPTICAL_GLASS_PAD,
  OPTICAL_GLASS_VERTEX,
  PROJECTION_FRAGMENT,
  PROJECTION_VERTEX,
} from "@/components/three/shaders/opticalGlass";
import {
  ATMOSPHERE_FRAGMENT,
  ATMOSPHERE_VERTEX,
  createAtmosphereUniforms,
  createFloorUniforms,
  FLOOR_FRAGMENT,
  FLOOR_VERTEX,
} from "@/components/three/shaders/stageAtmosphere";
import {
  coreWakeFromProgress,
  DEPLOY_STATION_Y,
  flareFromProgress,
  horizonFromProgress,
  inCue,
  KIT_STATION_Y,
  kitDropFromProgress,
  kitPrintFromProgress,
  kitVerifiedFromProgress,
  STAGE_CUES,
  STAGE_FLOOR_Y,
  stageFromProgress,
  surfaceArriveFromProgress,
} from "./choreography";
import { createPageBuffers, geometryFrom } from "./productArtifacts";
import {
  AGENT_NODE_RADIUS,
  AGENTS,
  agentNodePosition,
  deployLayout,
  KIT_CARD,
  KIT_COLUMNS,
  KIT_FILE_COUNT,
  kitCardPlacement,
  kitFloatY,
} from "./stageLayout";

/*
 * Movement II, the open stage below the audit stack. Three set pieces on the
 * beam, one per act, all procedural (no assets, no models):
 *
 *   06 Compile   ten file blueprints floating around the beam at hero scale;
 *                the SHA-256 pass turns them Signal Mint one by one
 *   07 Deploy    the untouched human storefront and, beside it, the second
 *                door: one click lights the hosted MCP core, which answers
 *                three agents over live filaments
 *   08 Ambient   the optical pane: the verified buyer card as a virtual
 *                image, projected from the endpoint plaque on the floor
 *
 * What the scroll scrubs is where things are AND the act-06 checksum pass
 * (files materialising, turning Signal Mint file by file as you scroll, and
 * riding the beam down with the camera). What plays in time, once per visit,
 * are the ignition pulse and the optical pane coming into focus.
 */

const MIST = "#E6E9F5";
const EMBER = "#FF8A3D";

/** Seconds of each timed performance. */
const IGNITE_SECONDS = 1.6;
const FINALE_SECONDS = 1.15;
const EXIT_SECONDS = 0.16;
/** World gap between the endpoint plaque and the optical pane above it. */
const PROJECTION_GAP = 0.4;
/** Samples along each filament. */
const FILAMENT_SEGMENTS = 44;

export interface StageFrame {
  progress: number;
  time: number;
  delta: number;
  camera: THREE.PerspectiveCamera;
  /** The camera's orientation before pointer parallax: the pane holds still against it. */
  restQuaternion: THREE.Quaternion;
  /** Canvas size in CSS px. */
  width: number;
  height: number;
}

const QUAD: ReadonlyArray<readonly [number, number]> = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
/** Smooth 0..1 while `value` crosses from `from` to `to`. */
const ramp = (value: number, from: number, to: number) => smooth(THREE.MathUtils.clamp((value - from) / (to - from), 0, 1));
/** Moves a timed performance toward on (over `seconds`) or off (over `exit`). */
function advance(value: number, on: boolean, delta: number, seconds: number, exit: number): number {
  return on ? Math.min(1, value + delta / seconds) : Math.max(0, value - delta / exit);
}

function additive(parameters: THREE.ShaderMaterialParameters): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    ...parameters,
  });
}

/* ------------------------------ 06 Compile ------------------------------- */

/** One quad per kit file, carrying where it floats and when it prints. */
function createKitGeometry(isMobile: boolean): THREE.BufferGeometry {
  const position: number[] = [];
  const center: number[] = [];
  const yaw: number[] = [];
  const tab: number[] = [];
  const order: number[] = [];
  const index: number[] = [];
  const reach = (KIT_COLUMNS - 1) / 2;
  for (let file = 0; file < KIT_FILE_COUNT; file++) {
    const placement = kitCardPlacement(file, isMobile);
    // Print order: out from the beam, the upper row a beat ahead.
    const column = file % KIT_COLUMNS;
    const row = Math.floor(file / KIT_COLUMNS);
    const print = (Math.abs(column - reach) / reach) * 0.75 + row * 0.25;
    for (const [x, y] of QUAD) {
      position.push(x, y, 0);
      center.push(placement.x, placement.y, placement.z);
      yaw.push(placement.yaw);
      tab.push(file);
      order.push(print);
    }
    const base = file * 4;
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aCenter", new THREE.Float32BufferAttribute(center, 3));
  geometry.setAttribute("aYaw", new THREE.Float32BufferAttribute(yaw, 1));
  geometry.setAttribute("aTab", new THREE.Float32BufferAttribute(tab, 1));
  geometry.setAttribute("aOrder", new THREE.Float32BufferAttribute(order, 1));
  geometry.setIndex(index);
  return geometry;
}

/* ------------------------------- 07 Deploy -------------------------------- */

/** Ribbon strips for the three filaments: the curve itself is evaluated in the vertex shader. */
function createFilamentGeometry(segments: number): THREE.BufferGeometry {
  const position: number[] = [];
  const t: number[] = [];
  const side: number[] = [];
  const agent: number[] = [];
  const index: number[] = [];
  AGENTS.forEach((_, which) => {
    const base = which * (segments + 1) * 2;
    for (let step = 0; step <= segments; step++) {
      for (const edge of [-1, 1]) {
        position.push(0, 0, 0);
        t.push(step / segments);
        side.push(edge);
        agent.push(which);
      }
      if (step < segments) {
        const at = base + step * 2;
        index.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aT", new THREE.Float32BufferAttribute(t, 1));
  geometry.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  geometry.setAttribute("aAgent", new THREE.Float32BufferAttribute(agent, 1));
  geometry.setIndex(index);
  return geometry;
}

/** One camera-facing quad per agent node. */
function createNodeGeometry(): THREE.BufferGeometry {
  const position: number[] = [];
  const agent: number[] = [];
  const index: number[] = [];
  AGENTS.forEach((_, which) => {
    for (const [x, y] of QUAD) {
      position.push(x, y, 0);
      agent.push(which);
    }
    const base = which * 4;
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aAgent", new THREE.Float32BufferAttribute(agent, 1));
  geometry.setIndex(index);
  return geometry;
}

/* ------------------------------ The module ------------------------------- */

export function createDeploymentStage(isMobile: boolean) {
  const root = new THREE.Group();
  const layout = deployLayout(isMobile);
  const textures: THREE.CanvasTexture[] = [];
  const unitQuad = new THREE.PlaneGeometry(1, 1);
  const show = (object: THREE.Object3D, renderOrder: number) => {
    object.renderOrder = renderOrder;
    object.frustumCulled = false;
    object.visible = false;
    root.add(object);
  };

  /* The stage itself: horizon and flare in screen space, and the floor under the hosted surface. */
  const roomDefines = isMobile ? { LITE_ROOM: 1 } : {};
  const atmosphereUniforms = createAtmosphereUniforms();
  const atmosphere = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    additive({ vertexShader: ATMOSPHERE_VERTEX, fragmentShader: ATMOSPHERE_FRAGMENT, uniforms: atmosphereUniforms, defines: roomDefines }),
  );
  show(atmosphere, -9);
  const floorUniforms = createFloorUniforms();
  floorUniforms.uStorefront.value.set(layout.storefront.x, layout.storefront.z);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(170, 170).rotateX(-Math.PI / 2),
    additive({ vertexShader: FLOOR_VERTEX, fragmentShader: FLOOR_FRAGMENT, uniforms: floorUniforms, defines: roomDefines }),
  );
  floor.position.y = STAGE_FLOOR_Y;
  show(floor, -8);

  /* 06 Compile: the kit array. */
  const stageDefines = isMobile ? { LITE_STAGE: 1 } : {};
  const kitUniforms = createBlueprintUniforms(KIT_CARD.width, KIT_CARD.height, KIT_FILE_COUNT);
  const kit = new THREE.Mesh(
    createKitGeometry(isMobile),
    new THREE.ShaderMaterial({
      vertexShader: BLUEPRINT_VERTEX, fragmentShader: BLUEPRINT_FRAGMENT, uniforms: kitUniforms, defines: stageDefines,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    }),
  );
  kit.position.y = KIT_STATION_Y;
  show(kit, 6);

  /* 07 Deploy: the storefront, the door, the core, its filaments and the agents' nodes. */
  const page = createPageBuffers();
  const storeLineMaterial = new THREE.LineBasicMaterial({
    color: MIST, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0,
  });
  const storeFillMaterial = new THREE.MeshBasicMaterial({
    color: MIST, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, opacity: 0,
  });
  // The page drawing lies flat with its top edge at -z: stand it up, facing the camera.
  const sheet = new THREE.Group();
  sheet.rotation.x = Math.PI / 2;
  sheet.add(new THREE.LineSegments(geometryFrom(page.lines), storeLineMaterial), new THREE.Mesh(geometryFrom(page.fills, true), storeFillMaterial));
  const storefront = new THREE.Group();
  storefront.add(sheet);
  storefront.position.set(layout.storefront.x, DEPLOY_STATION_Y + layout.storefront.y, layout.storefront.z);
  storefront.rotation.y = layout.storefront.yaw;
  storefront.scale.setScalar(layout.storefront.scale);
  show(storefront, 4);

  const doorUniforms = createDoorUniforms(layout.door.width, layout.door.height);
  const door = new THREE.Mesh(unitQuad, additive({ vertexShader: DOOR_VERTEX, fragmentShader: DOOR_FRAGMENT, uniforms: doorUniforms }));
  door.position.y = DEPLOY_STATION_Y;
  show(door, 5);

  const coreSize = Math.min(layout.door.height * 1.7, 3.2);
  const coreUniforms = createCoreUniforms(coreSize);
  const core = new THREE.Mesh(unitQuad, additive({ vertexShader: CORE_VERTEX, fragmentShader: CORE_FRAGMENT, uniforms: coreUniforms }));
  core.position.y = DEPLOY_STATION_Y;
  show(core, 7);
  const shellMaterial = new THREE.LineBasicMaterial({
    color: EMBER, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0,
  });
  const shell = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(coreSize * 0.105, 0)), shellMaterial);
  shell.position.y = DEPLOY_STATION_Y;
  show(shell, 7);

  const filamentUniforms = createFilamentUniforms();
  filamentUniforms.uCore.value.set(0, DEPLOY_STATION_Y, 0);
  // Each filament bows away from its neighbours on its way out.
  layout.nodes.forEach(([x, y], agent) => {
    const length = Math.hypot(x, y) || 1;
    const bow = [0.5, 0.3, -0.5][agent] ?? 0.4;
    filamentUniforms.uBend.value[agent]?.set((-y / length) * bow, (x / length) * bow, 0.25);
  });
  const filaments = new THREE.Mesh(
    createFilamentGeometry(isMobile ? 24 : FILAMENT_SEGMENTS),
    additive({ vertexShader: FILAMENT_VERTEX, fragmentShader: FILAMENT_FRAGMENT, uniforms: filamentUniforms }),
  );
  show(filaments, 8);
  const nodeUniforms = createNodeUniforms(AGENT_NODE_RADIUS * 4, filamentUniforms);
  const nodes = new THREE.Mesh(createNodeGeometry(), additive({ vertexShader: NODE_VERTEX, fragmentShader: NODE_FRAGMENT, uniforms: nodeUniforms }));
  show(nodes, 9);

  /*
   * The endpoint plaque (acts 07 and 08) and, in act 08, the projection light
   * rising from it into the optical pane.
   */
  const hudTexture = createHudTexture(isMobile);
  const plaqueTexture = createPlaqueTexture(isMobile);
  textures.push(hudTexture, plaqueTexture);
  const glassUniforms = createOpticalGlassUniforms(hudTexture, HUD_ASPECT);
  // At hero scale the virtual image sits visibly behind the glass: it shifts against the rim as the eye moves.
  glassUniforms.uDepth.value = isMobile ? 0.07 : 0.11;
  const hud = new THREE.Mesh(
    unitQuad,
    new THREE.ShaderMaterial({
      vertexShader: OPTICAL_GLASS_VERTEX, fragmentShader: OPTICAL_GLASS_FRAGMENT, uniforms: glassUniforms, defines: stageDefines,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    }),
  );
  const plaqueMaterial = new THREE.MeshBasicMaterial({
    map: plaqueTexture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
    side: THREE.DoubleSide, opacity: 0,
  });
  const plaque = new THREE.Mesh(unitQuad, plaqueMaterial);
  const fanPositions = new THREE.BufferAttribute(new Float32Array(12), 3);
  fanPositions.setUsage(THREE.DynamicDrawUsage);
  const fanGeometry = new THREE.BufferGeometry();
  fanGeometry.setAttribute("position", fanPositions);
  fanGeometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  fanGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  const projectionUniforms = createProjectionUniforms();
  const projection = new THREE.Mesh(
    fanGeometry,
    additive({ vertexShader: PROJECTION_VERTEX, fragmentShader: PROJECTION_FRAGMENT, uniforms: projectionUniforms }),
  );
  show(projection, 29);
  show(plaque, 30);
  show(hud, 31);

  /* Paint now, then again once the webfonts are ready (re-uploading immediately so scroll frames never stall). */
  let disposed = false;
  let prewarmedRenderer: THREE.WebGLRenderer | null = null;
  const paint = () => {
    if (disposed) return;
    const fonts = resolveCanvasFonts();
    const { liveDot } = paintHud(hudTexture, fonts);
    glassUniforms.uLiveDot.value.set(liveDot[0], liveDot[1]);
    paintPlaque(plaqueTexture, fonts);
    if (prewarmedRenderer) {
      prewarmedRenderer.initTexture(hudTexture);
      prewarmedRenderer.initTexture(plaqueTexture);
    }
  };
  paint();
  const pendingFaces = finaleFontLoads(resolveCanvasFonts()).filter(
    (face) => typeof document !== "undefined" && !document.fonts?.check(face),
  );
  if (pendingFaces.length > 0) {
    void Promise.all(pendingFaces.map((face) => document.fonts.load(face))).then(paint, () => undefined);
  }

  /** Timed performances, each 0..1. `doors` is the act-07 set, which steps back for the pane. */
  const cues = { ignite: 0, pane: 0, doors: 1 };
  const ahead = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const flatRight = new THREE.Vector3();
  const scratch = new THREE.Vector3();
  const emitter = new THREE.Vector3();
  const nodeAt: [number, number, number] = [0, 0, 0];

  function updateStage(frame: StageFrame, stage: number) {
    const { progress, time, camera, width, height } = frame;
    const flare = flareFromProgress(progress);
    atmosphere.visible = stage > 0.001 || flare > 0.004;
    floor.visible = stage > 0.001;
    if (!atmosphere.visible) return;
    // The horizon hangs at eye level, wherever the camera looks.
    ahead.set(0, 0, -1).applyQuaternion(camera.quaternion);
    ahead.y = 0;
    ahead.normalize().multiplyScalar(4000).add(camera.position).project(camera);
    atmosphereUniforms.uHorizonY.value = ahead.y;
    scratch.set(0, camera.position.y, 0).project(camera);
    atmosphereUniforms.uBeamX.value = scratch.x;
    // Lateral falloffs are measured in viewport heights; in portrait in widths, so the break's
    // flare stays a shaft of light instead of washing the whole narrow frame.
    atmosphereUniforms.uAspect.value = Math.max(width / height, 1);
    atmosphereUniforms.uPixel.value = 2.6 / height;
    atmosphereUniforms.uStage.value = horizonFromProgress(progress);
    atmosphereUniforms.uWarmth.value = ramp(progress, 0.76, 0.81);
    atmosphereUniforms.uFlare.value = flare;
    floorUniforms.uTime.value = time;
    floorUniforms.uStage.value = stage;
    floorUniforms.uLive.value = smooth(THREE.MathUtils.clamp((cues.ignite - 0.1) / 0.5, 0, 1));
  }

  function updateKit(frame: StageFrame) {
    const { progress, time } = frame;
    const print = kitPrintFromProgress(progress);
    const drop = kitDropFromProgress(progress);
    kit.visible = print > 0.001 && drop < 0.999;
    if (!kit.visible) return;
    kitUniforms.uTime.value = time;
    kitUniforms.uPrint.value = print;
    kitUniforms.uDrop.value = drop;
    // Pure scroll-scrubbed SHA-256 verification: advances and rewinds strictly with scroll.
    kitUniforms.uVerify.value = kitVerifiedFromProgress(progress);
    kitUniforms.uFloat.value = kitFloatY(time);
  }

  function updateDeploy(frame: StageFrame, arrive: number) {
    const { progress, time, width, height } = frame;
    const t = cues.ignite;
    // The beats of one ignition: the core lights, the door draws, the filaments reach, the nodes answer.
    const draw = ramp(t, 0.2, 0.62);
    const reach = ramp(t, 0.34, 0.82);

    // The core is there first, dormant at the foot of the beam: the surface exists before it goes live.
    const wake = coreWakeFromProgress(progress) * cues.doors;
    core.visible = shell.visible = wake > 0.001;
    if (core.visible) {
      coreUniforms.uTime.value = time;
      coreUniforms.uIgnite.value = t;
      coreUniforms.uLevel.value = wake;
      shell.rotation.set(time * 0.21, time * 0.33, 0);
      shellMaterial.opacity = wake * (0.3 + 0.4 * ramp(t, 0.08, 0.4));
    }

    const set = arrive * cues.doors;
    const shown = set > 0.001;
    storefront.visible = door.visible = filaments.visible = nodes.visible = shown;
    if (!shown) return;

    // The storefront is there before the click and after it: calm, dim, untouched.
    storeLineMaterial.opacity = 0.36 * set;
    storeFillMaterial.opacity = 0.14 * set;
    doorUniforms.uTime.value = time;
    doorUniforms.uDraw.value = draw;
    doorUniforms.uLevel.value = set;

    AGENTS.forEach((_, agent) => {
      const [x, y, z] = agentNodePosition(agent, time, isMobile, nodeAt);
      filamentUniforms.uNodes.value[agent]?.set(x, DEPLOY_STATION_Y + y, z);
    });
    filamentUniforms.uTime.value = time;
    filamentUniforms.uReach.value = reach;
    filamentUniforms.uLevel.value = set;
    filamentUniforms.uResolution.value.set(width, height);
    nodeUniforms.uTime.value = time;
    nodeUniforms.uReach.value = reach;
    nodeUniforms.uLevel.value = set;
  }

  function updateSurface(frame: StageFrame, arrive: number) {
    const { time, camera, restQuaternion, width, height } = frame;
    const plaqueIn = arrive * ramp(cues.ignite, 0, 0.24);
    plaque.visible = plaqueIn > 0.001;
    const paneOn = cues.pane > 0.001;
    hud.visible = projection.visible = paneOn;
    if (!plaque.visible) return;

    // Never wider than the canvas: the pane and its plaque shrink on narrow viewports.
    const focal = height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const baseY = DEPLOY_STATION_Y + layout.plaque.y;
    scratch.set(0, baseY, layout.plaque.z).applyMatrix4(camera.matrixWorldInverse);
    const pixelsPerUnit = focal / Math.max(-scratch.z, 0.05);
    const fit = (worldWidth: number) => worldWidth * Math.min(1, (width - 28) / (worldWidth * pixelsPerUnit));
    const w = fit(layout.paneWidth);
    const h = w / HUD_ASPECT;
    // The plaque labels the door, then widens into the base the pane stands over. It widens with
    // the camera's move to the pane, not with the clock: held at the door's framing it stays narrow.
    const [ambientFrom] = STAGE_CUES.ambient;
    const plaqueWidth = THREE.MathUtils.lerp(fit(layout.plaque.width), w, ramp(frame.progress, ambientFrom, ambientFrom + 0.05));
    const plaqueHeight = plaqueWidth / PLAQUE_ASPECT;

    const plaqueY = baseY - (1 - easeOut(plaqueIn)) * 0.14;
    plaque.position.set(0, plaqueY, layout.plaque.z);
    plaque.quaternion.copy(camera.quaternion);
    plaque.scale.set(plaqueWidth, plaqueHeight, 1);
    plaqueMaterial.opacity = plaqueIn;
    if (!paneOn) return;

    // The pane floats clear of the plaque: the gap between them is where the projection shows.
    const rise = easeOut(Math.min(1, cues.pane / 0.6));
    const bob = Math.sin(time * 0.7) * 0.016 * rise;
    hud.position.set(0, plaqueY + plaqueHeight / 2 + PROJECTION_GAP + h / 2 - (1 - rise) * 0.26 + bob, layout.plaque.z);
    // It holds still against the camera's resting pose, a few degrees off the
    // view axis, so the rim shows its depth and the image shifts with the eye.
    hud.quaternion.copy(restQuaternion);
    hud.rotateY(-0.085);
    hud.rotateX(-0.04);
    hud.scale.set(h * (HUD_ASPECT + 2 * OPTICAL_GLASS_PAD), h * (1 + 2 * OPTICAL_GLASS_PAD), 1);
    glassUniforms.uTime.value = time;
    glassUniforms.uReveal.value = cues.pane;
    glassUniforms.uOpacity.value = 1;

    // The projection fans from the endpoint plaque up to the pane's lower edge.
    hud.updateMatrixWorld(true);
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    flatRight.set(camRight.x, 0, camRight.z);
    if (flatRight.lengthSq() < 1e-6) flatRight.set(1, 0, 0);
    flatRight.normalize();
    const edgeX = (0.5 * HUD_ASPECT * 0.76) / (HUD_ASPECT + 2 * OPTICAL_GLASS_PAD);
    const edgeY = -0.5 / (1 + 2 * OPTICAL_GLASS_PAD);
    const spread = w * 0.15;
    emitter.copy(camUp).multiplyScalar(plaqueHeight / 2).add(plaque.position);
    fanPositions.setXYZ(0, emitter.x - flatRight.x * spread, emitter.y, emitter.z - flatRight.z * spread);
    fanPositions.setXYZ(1, emitter.x + flatRight.x * spread, emitter.y, emitter.z + flatRight.z * spread);
    scratch.set(edgeX, edgeY, 0).applyMatrix4(hud.matrixWorld);
    fanPositions.setXYZ(2, scratch.x, scratch.y, scratch.z);
    scratch.set(-edgeX, edgeY, 0).applyMatrix4(hud.matrixWorld);
    fanPositions.setXYZ(3, scratch.x, scratch.y, scratch.z);
    fanPositions.needsUpdate = true;
    projectionUniforms.uTime.value = time;
    projectionUniforms.uIntensity.value = THREE.MathUtils.smoothstep(cues.pane, 0.1, 0.55);
  }

  function update(frame: StageFrame) {
    const { progress, delta } = frame;
    const stage = stageFromProgress(progress);
    const arrive = surfaceArriveFromProgress(progress);
    const ambient = inCue(progress, STAGE_CUES.ambient);
    cues.ignite = advance(cues.ignite, inCue(progress, STAGE_CUES.ignite), delta, IGNITE_SECONDS, 0.25);
    cues.pane = advance(cues.pane, ambient, delta, FINALE_SECONDS, EXIT_SECONDS);
    cues.doors = advance(cues.doors, !ambient, delta, 0.45, 0.3);

    updateStage(frame, stage);
    updateKit(frame);
    updateDeploy(frame, arrive);
    updateSurface(frame, arrive);
  }

  function bindRenderer(renderer: THREE.WebGLRenderer) {
    prewarmedRenderer = renderer;
  }

  function dispose() {
    disposed = true;
    prewarmedRenderer = null;
    for (const texture of textures) texture.dispose();
  }

  return {
    /** Every set piece of the open stage, in world space, for the sculpture root. */
    root,
    /** Canvas textures, for the renderer to upload ahead of their first use. */
    textures,
    bindRenderer,
    update,
    dispose,
  };
}
