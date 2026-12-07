import * as THREE from "three";
import { ROUTE } from "@/components/roadmap/route";
import {
  BEACON_FRAGMENT, BEACON_VERTEX, DUST_FRAGMENT, DUST_VERTEX, FIN_FRAGMENT, FIN_VERTEX,
  FLOOR_FRAGMENT, FLOOR_VERTEX, PLATE_FRAGMENT, PLATE_VERTEX, SKY_FRAGMENT, SKY_VERTEX, VEIL_FRAGMENT,
} from "@/components/three/shaders/expeditionAtmosphere";

/*
 * The plain the expedition crosses: sky, floor and road, a beacon and a floor
 * plate per milestone, and the dust. Sized from the list of stations, so it
 * runs on for however many milestones the roadmap has.
 */

export interface EnvironmentStation {
  z: number;
  tint: THREE.Color;
  live: boolean;
}

export interface EnvironmentFrame {
  time: number;
  camera: THREE.PerspectiveCamera;
  width: number;
  height: number;
  pixelRatio: number;
  /** The light of the stage being travelled. */
  tint: THREE.Color;
  /** 0..1: how far the light on the horizon ahead has opened. */
  dawn: number;
  /** How lit each station's exhibit is, 0..1. */
  energies: readonly number[];
  /** Distance from a station inside which its exhibit is framed: the beacon gives way there. */
  clear: number;
  /** The copy guard (see ExhibitFrame): the horizon's hairline stops short of the words too. */
  guard: THREE.Vector4;
  guardSoft: number;
  /** 0..1: how far the foot of the frame has sunk into the page (the hand-over at the end of the road). */
  veil: number;
}

const ADDITIVE = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
} as const;

/** How far the floor reaches ahead of and behind the camera. */
const FLOOR_AHEAD = 440;
const FLOOR_BEHIND = 80;
/** Length of the dust field that wraps around the camera. */
const DUST_SPAN = 72;
const FIN_SPAN = 168;

/** Deterministic dust (mulberry32), so every mount matches. */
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
  for (let i = 0; i < count; i++) {
    const near = i % 3 === 0;
    positions[i * 3] = (random() - 0.5) * (near ? 18 : 42);
    positions[i * 3 + 1] = ROUTE.floorY + 0.4 + random() * (near ? 5 : 14);
    positions[i * 3 + 2] = random() * DUST_SPAN * (near ? 1 : 1.6);
    seeds[i] = near ? 0.55 + random() * 0.45 : random() * 0.5;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  return geometry;
}

/** Each fin and its floor reflection wrap at the same footing in one draw. */
function createFinGeometry(lite: boolean): THREE.BufferGeometry {
  const bayCount = lite ? 3 : 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const bays: number[] = [];
  const indices: number[] = [];
  type Corner = [number, number, number];
  function face(z: number, reflectance: number, a: Corner, b: Corner, c: Corner, d: Corner) {
    const i = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let j = 0; j < 4; j++) bays.push(z, reflectance);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  for (let i = 0; i < bayCount; i++) {
    for (const side of [-1, 1]) {
      const outer = i % 3 === 1;
      const z = i * FIN_SPAN / bayCount + side * 2.4;
      const x = side * ((outer ? 20 : 12.5) + 1.4 * Math.cos(i * 2.4 + side));
      const foot = ROUTE.floorY;
      const height = (outer ? 12 : 7.6) + 1.8 * Math.sin(i * 2.1 + side);
      const width = side * (outer ? 2.1 : 1.25);
      const depth = outer ? 4.2 : 2.8;
      const topX = x + side * height * 0.13;
      const sill: Corner = [x, foot, 0];
      const crown: Corner = [topX, foot + height, 0];
      const outerCrown: Corner = [topX + width, foot + height, 0];
      const rearCrown: Corner = [topX, foot + height, -depth];
      face(z, 0.22, sill, [x + width, foot, 0], outerCrown, crown);
      face(z, 0.86, sill, [x, foot, -depth], rearCrown, crown);
      if (!lite) {
        face(z, 0.60, crown, outerCrown, [topX + width, foot + height, -depth], rearCrown);
        const reflected: Corner = [topX, foot - height, 0];
        face(z, -0.22, sill, [x + width, foot, 0], [topX + width, foot - height, 0], reflected);
        face(z, -0.86, sill, [x, foot, -depth], [topX, foot - height, -depth], reflected);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("aBay", new THREE.Float32BufferAttribute(bays, 2));
  geometry.setIndex(indices);
  return geometry;
}

export function createEnvironment(options: { stations: readonly EnvironmentStation[]; frontierZ: number; lite: boolean }) {
  const { stations, frontierZ, lite } = options;
  const root = new THREE.Group();
  const quad = new THREE.PlaneGeometry(2, 2);
  const add = <T extends THREE.Object3D>(object: T, order: number) => {
    object.renderOrder = order;
    object.frustumCulled = false;
    root.add(object);
    return object;
  };

  const guard = {
    uGuard: { value: new THREE.Vector4(-1e6, -1e6, 1e6, 1e6) },
    uGuardSoft: { value: 160 },
  };
  const skyUniforms = {
    uHorizonY: { value: 0 },
    uVanish: { value: new THREE.Vector2() },
    uAspect: { value: 1.6 },
    uPixel: { value: 0.002 },
    uTime: { value: 0 },
    uTint: { value: new THREE.Color() },
    uDawn: { value: 0 },
    ...guard,
  };
  add(new THREE.Mesh(quad, new THREE.ShaderMaterial({
    ...ADDITIVE, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT,
    uniforms: skyUniforms, defines: lite ? { LITE_ROOM: 1 } : {},
  })), -100);

  const floorUniforms = {
    uFrontier: { value: frontierZ },
    uTint: skyUniforms.uTint,
    uDawn: skyUniforms.uDawn,
    ...guard,
  };
  const floorDepth = FLOOR_AHEAD + FLOOR_BEHIND;
  const floor = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(floorDepth, floorDepth).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        ...ADDITIVE, vertexShader: FLOOR_VERTEX, fragmentShader: FLOOR_FRAGMENT,
        uniforms: floorUniforms, defines: lite ? { LITE_ROOM: 1 } : {},
      }),
    ),
    -99,
  );
  floor.position.y = ROUTE.floorY;

  add(new THREE.Mesh(createFinGeometry(lite), new THREE.ShaderMaterial({
    ...ADDITIVE,
    blending: THREE.NormalBlending,
    forceSinglePass: true,
    vertexShader: FIN_VERTEX,
    fragmentShader: FIN_FRAGMENT,
    uniforms: { uSpan: { value: FIN_SPAN }, uTint: skyUniforms.uTint, uDawn: skyUniforms.uDawn, ...guard },
  })), -98);

  /* One beacon and one floor plate per station. */
  const stationZ = new Float32Array(stations.map((station) => station.z));
  const beaconTint = new Float32Array(stations.flatMap(({ tint, live }) => [tint.r, tint.g, tint.b, live ? 1 : 0]));
  const plateTint = new Float32Array(stations.flatMap(({ tint }) => [tint.r, tint.g, tint.b]));
  const plateState = new THREE.InstancedBufferAttribute(new Float32Array(stations.flatMap((station) => [station.z, 0])), 2);
  plateState.setUsage(THREE.DynamicDrawUsage);

  const beaconGeometry = new THREE.InstancedBufferGeometry();
  beaconGeometry.setIndex(quad.getIndex());
  beaconGeometry.setAttribute("position", quad.getAttribute("position"));
  beaconGeometry.setAttribute("iZ", new THREE.InstancedBufferAttribute(stationZ, 1));
  beaconGeometry.setAttribute("iTint", new THREE.InstancedBufferAttribute(beaconTint, 4));
  beaconGeometry.instanceCount = stations.length;
  const beaconUniforms = {
    uFloorY: { value: ROUTE.floorY },
    // Low markers on the road: seen from an exhibit, the ones ahead stand under it, not inside it.
    uSize: { value: new THREE.Vector2(1.4, 3.0) },
    uClear: { value: new THREE.Vector2(14, 30) },
  };
  add(
    new THREE.Mesh(beaconGeometry, new THREE.ShaderMaterial({ ...ADDITIVE, vertexShader: BEACON_VERTEX, fragmentShader: BEACON_FRAGMENT, uniforms: beaconUniforms })),
    -96,
  );

  const plateGeometry = new THREE.InstancedBufferGeometry();
  plateGeometry.setIndex(quad.getIndex());
  plateGeometry.setAttribute("position", quad.getAttribute("position"));
  plateGeometry.setAttribute("iStation", plateState);
  plateGeometry.setAttribute("iTint", new THREE.InstancedBufferAttribute(plateTint, 3));
  plateGeometry.instanceCount = stations.length;
  const plateUniforms = { uFloorY: { value: ROUTE.floorY }, uSize: { value: 5 }, ...guard };
  add(
    new THREE.Mesh(
      plateGeometry,
      new THREE.ShaderMaterial({
        ...ADDITIVE, vertexShader: PLATE_VERTEX, fragmentShader: PLATE_FRAGMENT,
        uniforms: plateUniforms, defines: lite ? { LITE_ROOM: 1 } : {},
      }),
    ),
    -97,
  );

  const dustUniforms = {
    uTime: skyUniforms.uTime,
    uScale: { value: 60 },
    uCameraZ: { value: 0 },
    uSpan: { value: DUST_SPAN },
    uTint: skyUniforms.uTint,
    ...guard,
  };
  add(
    new THREE.Points(
      createDustGeometry(lite ? 110 : 560),
      new THREE.ShaderMaterial({ ...ADDITIVE, vertexShader: DUST_VERTEX, fragmentShader: DUST_FRAGMENT, uniforms: dustUniforms }),
    ),
    -95,
  );

  // Drawn after everything else in the world, exhibits included.
  const veilUniforms = { uVeil: { value: 0 } };
  const veil = add(
    new THREE.Mesh(
      quad,
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: VEIL_FRAGMENT,
        uniforms: veilUniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    ),
    1000,
  );
  veil.visible = false;

  const vanish = new THREE.Vector3();

  function update(frame: EnvironmentFrame) {
    const { camera, width, height } = frame;
    // Every line parallel to the road meets at this point, and the horizon runs through it.
    vanish.set(camera.position.x, camera.position.y, camera.position.z - 4000).project(camera);
    skyUniforms.uVanish.value.set(vanish.x, vanish.y);
    skyUniforms.uHorizonY.value = vanish.y;
    skyUniforms.uAspect.value = width / height;
    skyUniforms.uPixel.value = 2.6 / height;
    skyUniforms.uTime.value = frame.time;
    skyUniforms.uTint.value.copy(frame.tint);
    skyUniforms.uDawn.value = frame.dawn;
    skyUniforms.uGuard.value.copy(frame.guard);
    skyUniforms.uGuardSoft.value = frame.guardSoft;

    floor.position.z = camera.position.z + FLOOR_BEHIND - floorDepth / 2;
    beaconUniforms.uClear.value.set(frame.clear + 3, frame.clear + 19);
    dustUniforms.uCameraZ.value = camera.position.z;
    dustUniforms.uScale.value = height * frame.pixelRatio * (lite ? 0.06 : 0.045);
    veil.visible = frame.veil > 0.002;
    veilUniforms.uVeil.value = frame.veil;

    let changed = false;
    stations.forEach((_, index) => {
      const energy = frame.energies[index] ?? 0;
      if (plateState.getY(index) !== energy) {
        plateState.setY(index, energy);
        changed = true;
      }
    });
    if (changed) plateState.needsUpdate = true;
  }

  function dispose() {
    const geometries = new Set<THREE.BufferGeometry>([quad]);
    const materials = new Set<THREE.Material>();
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return;
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }

  return { root, update, dispose };
}
