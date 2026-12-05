import { CatmullRomCurve3, MathUtils, Vector3 } from "three";
import { stationYFromProgress } from "./choreography";

export const DESKTOP_FOV = 40;
export const MOBILE_FOV = 46;

const DESKTOP_ASPECT = 16 / 9;
const MOBILE_ASPECT = 9 / 16;
const desktopHalfFovTan = Math.tan(MathUtils.degToRad(DESKTOP_FOV / 2));

type CameraKey = [eyeX: number, eyeY: number, eyeZ: number, aimX: number, aimY: number, aimZ: number];

/*
 * Seventeen equal-time knots, one every 6.25% of the runway, so every other
 * camera mark sits on an editorial act boundary. Each key is relative to the
 * station the camera is framing at that moment (the stack, then the kit,
 * then the hosted surface): the descents between stations are added on top,
 * see sampleCameraPose. Marks 0-8 are the audit's original orbit, untouched.
 */
function makeCameraPath(keys: CameraKey[]) {
  const eyes = keys.map(([x, y, z]) => new Vector3(x, y, z));
  const targets = keys.map(([, , , x, y, z]) => new Vector3(x, y, z));
  return {
    cameraPosCurve: new CatmullRomCurve3(eyes, false, "catmullrom", 0.42),
    cameraTargetCurve: new CatmullRomCurve3(targets, false, "catmullrom", 0.42),
  };
}

const desktopPath = makeCameraPath([
  [-3.83, 5.68, 7.51, -1.93, -0.93, -0.98], // 01 Perceive, looking across the compact deck.
  [-1.73, 4.99, 8.13, -1.87, -0.64, -0.40],
  [1.15, 3.43, 9.35, -2.11, -0.74, 0.26], // 02 Protocols, orbit from 7 to 43 degrees.
  [3.86, 2.02, 8.68, -1.88, -0.67, 0.84],
  [6.58, 1.01, 7.06, -1.36, -0.29, 1.27], // 03 Structure, descend into the gap above the relief.
  [7.88, 0.64, 5.52, -1.01, -0.15, 1.45],
  [8.55, 0.30, 4.17, -0.75, 0.05, 1.54], // 04 Extract, crane up and reverse the orbit.
  [7.58, 4.26, 6.59, -1.33, -0.57, 1.53],
  [4.04, 3.04, 9.08, -2.00, -0.62, 0.89], // 05 Diagnose, sink into the hall under the gathered deck.
  [5.40, 0.55, 8.80, -1.75, -0.75, 0.90],
  [4.70, 0.20, 8.70, -1.90, -0.65, 0.60], // The break: level with the baseplate, riding the beam down.
  [0.30, -1.05, 14.40, -3.60, -1.05, 0.30], // 06 Compile, square on to the floating kit.
  [0.05, -1.02, 14.25, -3.60, -1.08, 0.30],
  [1.00, 0.00, 10.40, -1.50, -1.09, 0.00], // 07 Deploy, level with the core: it stands on the horizon.
  [0.60, 0.04, 10.20, -1.55, -1.09, 0.00],
  [0.70, 0.35, 8.70, -2.05, -0.42, 0.40], // 08 Ambient, eye level with the optical pane.
  [0.45, 0.37, 8.55, -2.07, -0.42, 0.40],
]);

// Aim along the optical axis, below the subject. The portrait shot keeps the
// lateral sweep and the inter-plane fly-by, with room for copy underneath.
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
  [7.40, 0.50, 12.90, 0, -2.95, 0],
  [6.60, 0.10, 12.80, 0, -2.95, 0],
  [1.60, -1.20, 15.20, 0, -2.95, 1.20],
  [0.80, -1.40, 15.40, 0, -3.05, 1.20],
  [1.20, 0.00, 13.60, -0.30, -2.00, 0],
  [0.50, 0.05, 13.40, -0.25, -2.00, 0],
  [0.50, 0.50, 13.40, 0, -2.05, 0.50],
  [0.20, 0.52, 13.10, 0, -2.05, 0.50],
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

  // The framing above is relative to the station in view: ride the beam down to it.
  const stationY = stationYFromProgress(time);
  position.y += stationY;
  target.y += stationY;
}
