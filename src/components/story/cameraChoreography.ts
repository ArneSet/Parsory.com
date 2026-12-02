import { CatmullRomCurve3, MathUtils, Vector3 } from "three";

export const DESKTOP_FOV = 40;
export const MOBILE_FOV = 46;

const DESKTOP_ASPECT = 16 / 9;
const MOBILE_ASPECT = 9 / 16;
const desktopHalfFovTan = Math.tan(MathUtils.degToRad(DESKTOP_FOV / 2));

type CameraKey = [eyeX: number, eyeY: number, eyeZ: number, aimX: number, aimY: number, aimZ: number];

// Equal-time knots put every other camera mark on an editorial act boundary.
function makeCameraPath(keys: CameraKey[]) {
  const eyes = keys.map(([x, y, z]) => new Vector3(x, y, z));
  const targets = keys.map(([, , , x, y, z]) => new Vector3(x, y, z));
  return {
    cameraPosCurve: new CatmullRomCurve3(eyes, false, "catmullrom", 0.42),
    cameraTargetCurve: new CatmullRomCurve3(targets, false, "catmullrom", 0.42),
  };
}

const desktopPath = makeCameraPath([
  [-3.83, 5.68, 7.51, -1.93, -0.93, -0.98], // Perceive, looking across the compact deck.
  [-1.73, 4.99, 8.13, -1.87, -0.64, -0.40],
  [1.15, 3.43, 9.35, -2.11, -0.74, 0.26], // Parse, orbit from 7 to 43 degrees.
  [3.86, 2.02, 8.68, -1.88, -0.67, 0.84],
  [6.58, 1.01, 7.06, -1.36, -0.29, 1.27], // Structure, descend into the gap above the grid.
  [7.88, 0.64, 5.52, -1.01, -0.15, 1.45],
  [8.55, 0.30, 4.17, -0.75, 0.05, 1.54], // Extract, crane up and reverse the orbit.
  [7.58, 4.26, 6.59, -1.33, -0.57, 1.53],
  [4.04, 3.04, 9.08, -2.00, -0.62, 0.89], // Understand, pull back beneath the foundation.
  [4.80, -2.09, 9.42, -2.03, 0.73, 1.04],
  [6.60, -4.73, 8.45, -1.83, 0.91, 1.43],
]);

// Aim along the optical axis, below the sculpture. The portrait shot keeps
// the lateral sweep and the inter-plane fly-by, with room for copy underneath.
const mobilePath = makeCameraPath([
  [-5.40, 8.29, 12.13, 0, -3.09, 0],
  [-2.05, 6.96, 12.94, 0, -2.88, 0],
  [2.22, 5.46, 14.04, 0, -2.97, 0],
  [6.49, 3.27, 13.92, 0, -3.04, 0],
  [10.29, 1.59, 11.04, 0, -2.78, 0],
  [11.45, 0.61, 8.94, 0, -2.37, 0],
  [12.26, 0.29, 6.52, 0, -2.19, 0],
  [10.56, 5.44, 10.56, 0, -3.13, 0],
  [5.69, 4.35, 14.08, 0, -2.89, 0],
  [6.98, -1.94, 13.70, 0, -2.02, 0],
  [9.29, -5.79, 11.89, 0, -2.10, 0],
]);

/** Sample in story time so scrolling backward retraces the same shot. */
export function sampleCameraPose(
  progress: number,
  isMobile: boolean,
  aspect: number,
  position: Vector3,
  target: Vector3,
) {
  const path = isMobile ? mobilePath : desktopPath;
  const time = MathUtils.clamp(progress, 0, 1);
  path.cameraPosCurve.getPoint(time, position);
  path.cameraTargetCurve.getPoint(time, target);

  // Match projected width on narrower screens. Limit the dolly-in on tablets
  // so the highest and lowest planes still fit vertically.
  const referenceAspect = isMobile ? MOBILE_ASPECT : DESKTOP_ASPECT;
  const fittedAspect = MathUtils.clamp(aspect, 0.1, isMobile ? 0.72 : DESKTOP_ASPECT);
  const distanceScale = referenceAspect / fittedAspect;
  position.multiplyScalar(distanceScale);
  target.y *= distanceScale;
  if (isMobile) {
    target.y *= 1 - 0.55 * MathUtils.smoothstep(aspect, MOBILE_ASPECT, 1.35);
  } else if (aspect > DESKTOP_ASPECT) {
    // Truck both points along camera-right to retain the copy gutter on ultrawide displays.
    const rightX = position.z - target.z;
    const rightZ = target.x - position.x;
    const truck = -0.36 * (aspect - DESKTOP_ASPECT) * position.length() * desktopHalfFovTan;
    const scale = truck / Math.hypot(rightX, rightZ);
    position.x += rightX * scale;
    position.z += rightZ * scale;
    target.x += rightX * scale;
    target.z += rightZ * scale;
  }
}
