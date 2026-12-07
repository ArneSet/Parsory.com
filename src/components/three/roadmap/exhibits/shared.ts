import * as THREE from "three";
import type { Vec3 } from "../lightKit";

/* Small vocabulary shared by the exhibit modules. */

export const TAU = Math.PI * 2;

export const deg = (degrees: number) => (degrees * Math.PI) / 180;

/** A point on a circle in the exhibit's plane: angle in radians, counter-clockwise from +x. */
export const polar = (angle: number, radius: number, z = 0): Vec3 => [
  Math.cos(angle) * radius,
  Math.sin(angle) * radius,
  z,
];

export const MIST = new THREE.Color("#E6E9F5");
export const GRAPHITE = new THREE.Color("#9BA3B3");
export const MINT = new THREE.Color("#34D399");
export const DANGER = new THREE.Color("#F43F5E");

/** A light pulled toward mist by `toMist` and scaled by `level`. */
export const tone = (color: THREE.Color, toMist: number, level = 1) =>
  color.clone().lerp(MIST, toMist).multiplyScalar(level);
