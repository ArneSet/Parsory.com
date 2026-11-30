import * as THREE from "three";
import { OUTPUT_CARD, PLATE } from "@/components/three/sensory/stackLayout";

/** Top face of a stratum: a plate-sized quad plus the halo margin, in XZ. */
function createCapGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(
    (PLATE.halfX + PLATE.haloMargin) * 2,
    (PLATE.halfZ + PLATE.haloMargin) * 2,
  );
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/**
 * Rounded side walls hanging below the cap (y from -thickness to 0), with
 * analytic outward normals so the Fresnel rim stays smooth around corners.
 */
function createBandGeometry(cornerSegments = 12): THREE.BufferGeometry {
  const { halfX, halfZ, radius, thickness } = PLATE;
  const corners = [
    { cx: halfX - radius, cz: halfZ - radius, start: 0 },
    { cx: -(halfX - radius), cz: halfZ - radius, start: Math.PI / 2 },
    { cx: -(halfX - radius), cz: -(halfZ - radius), start: Math.PI },
    { cx: halfX - radius, cz: -(halfZ - radius), start: Math.PI * 1.5 },
  ];

  const ring: Array<{ x: number; z: number; nx: number; nz: number }> = [];
  for (const corner of corners) {
    for (let s = 0; s <= cornerSegments; s++) {
      const angle = corner.start + (s / cornerSegments) * (Math.PI / 2);
      const nx = Math.cos(angle);
      const nz = Math.sin(angle);
      ring.push({ x: corner.cx + nx * radius, z: corner.cz + nz * radius, nx, nz });
    }
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  ring.forEach((point, i) => {
    positions.push(point.x, 0, point.z, point.x, -thickness, point.z);
    normals.push(point.nx, 0, point.nz, point.nx, 0, point.nz);
    const u = i / ring.length;
    uvs.push(u, 1, u, 0);
  });

  for (let i = 0; i < ring.length; i++) {
    const top = i * 2;
    const bottom = top + 1;
    const nextTop = ((i + 1) % ring.length) * 2;
    const nextBottom = nextTop + 1;
    indices.push(top, nextTop, bottom, nextTop, nextBottom, bottom);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/** Unit box with its base at y = 0 (scaled per landmark block). */
function createBlockGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  geometry.translate(0, 0.5, 0);
  return geometry;
}

/**
 * Machined entity wafer: a hexagonal plate with chamfered (beveled) edges,
 * unit radius, centred on the origin with its faces pointing along ±y.
 */
function createWaferGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.12,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.center();
  geometry.computeVertexNormals();
  return geometry;
}

/** Upright card quad for the act-05 output panels. */
function createCardGeometry(): THREE.BufferGeometry {
  return new THREE.PlaneGeometry(OUTPUT_CARD.width, OUTPUT_CARD.height);
}

/** Vertical light sheet spanning the plate depth, base at y = 0. */
function createSheetGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(PLATE.halfZ * 1.9, 0.42);
  geometry.rotateY(Math.PI / 2);
  geometry.translate(0, 0.21, 0);
  return geometry;
}

/** Open cylinder of height 1 with its base at y = 0 (scaled to span the stack). */
function createBeamGeometry(radius: number): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(radius, radius, 1, 48, 1, true);
  geometry.translate(0, 0.5, 0);
  return geometry;
}

function createUnderglowGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(6.4, 5.2);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** Deterministic PRNG (mulberry32) — keeps the mote field stable across mounts. */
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

/** Packed per-mote data; the vertex shader animates the actual positions. */
function createMotesGeometry(count: number): THREE.BufferGeometry {
  const random = createRandom(0x5e0501);
  const packed = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    packed[i * 3] = 0.05 + Math.pow(random(), 1.6) * 0.62; // orbit radius
    packed[i * 3 + 1] = random(); // rise phase
    packed[i * 3 + 2] = random(); // size seed
    seeds[i] = random();
    speeds[i] = 0.05 + random() * 0.11;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(packed, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
  return geometry;
}

export interface StackGeometries {
  cap: THREE.BufferGeometry;
  band: THREE.BufferGeometry;
  block: THREE.BufferGeometry;
  sheet: THREE.BufferGeometry;
  wafer: THREE.BufferGeometry;
  card: THREE.BufferGeometry;
  beamCore: THREE.BufferGeometry;
  beamGlow: THREE.BufferGeometry;
  underglow: THREE.BufferGeometry;
  motes: THREE.BufferGeometry;
}

export function createStackGeometries(): StackGeometries {
  return {
    cap: createCapGeometry(),
    band: createBandGeometry(),
    block: createBlockGeometry(),
    sheet: createSheetGeometry(),
    wafer: createWaferGeometry(),
    card: createCardGeometry(),
    beamCore: createBeamGeometry(0.035),
    beamGlow: createBeamGeometry(0.3),
    underglow: createUnderglowGeometry(),
    motes: createMotesGeometry(150),
  };
}

export function disposeStackGeometries(geometries: StackGeometries): void {
  Object.values(geometries).forEach((geometry) => geometry.dispose());
}

/** Gently arched hairline tube between two points (entity links, crawl paths). */
export function createFilamentGeometry(
  from: THREE.Vector3,
  to: THREE.Vector3,
  arc = 0.2,
  radius = 0.0055,
): THREE.BufferGeometry {
  const control = from.clone().add(to).multiplyScalar(0.5);
  control.y += arc;
  const curve = new THREE.QuadraticBezierCurve3(from, control, to);
  return new THREE.TubeGeometry(curve, 48, radius, 6, false);
}

/** Soft radial sprite used as a bloom stand-in behind entity gems. */
export function createGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255,255,255,0.85)");
    gradient.addColorStop(0.35, "rgba(255,255,255,0.22)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
