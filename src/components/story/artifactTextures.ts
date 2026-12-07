import * as THREE from "three";

/*
 * Canvas textures for the glass stack's instrument tags. Painted with the site's own
 * JetBrains Mono (self-hosted by next/font, so no runtime font fetch) and
 * repainted once the webfont is ready, since the first paint may still use a
 * fallback face. The optical HUD and the surface plaque of acts 07 and 08 are
 * painted in three/sensory/outputCardTexture.ts.
 */

const SCALE = 3;
const FONT_PX = 29;
const PILL_HEIGHT = 56;
const TEXT_X = 23;
const PAD_RIGHT = 15;
const SUFFIX_GAP = 22;
const MARK_WIDTH = 21;
const TRACKING = 0.4;
const ADVANCE = FONT_PX * 0.6 + TRACKING;

export interface PillSpec {
  text: string;
  accent: string;
  /**
   * Status after the text: a drawn check mark (present / verified), a drawn
   * cross (absent), or a short code such as "404".
   */
  suffix?: { kind: "check" } | { kind: "cross"; color: string } | { kind: "text"; text: string; color: string };
}

function pillWidthPx(spec: PillSpec): number {
  let width = TEXT_X + spec.text.length * ADVANCE + PAD_RIGHT;
  if (spec.suffix) {
    width += SUFFIX_GAP + (spec.suffix.kind === "text" ? spec.suffix.text.length * ADVANCE : MARK_WIDTH);
  }
  return Math.ceil(width);
}

/** Width / height of a pill (its world height is set by the scene). */
export function pillAspect(spec: PillSpec): number {
  return pillWidthPx(spec) / PILL_HEIGHT;
}

function canvasTexture(width: number, height: number, lite = false): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = lite ? 1 : 8;
  if (lite) {
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
  }
  return texture;
}

function rgba(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 0xff}, ${(value >> 8) & 0xff}, ${value & 0xff}, ${alpha})`;
}

export function createPillTexture(spec: PillSpec, lite = false): THREE.CanvasTexture {
  const scale = lite ? 2 : SCALE;
  return canvasTexture(pillWidthPx(spec) * scale, PILL_HEIGHT * scale, lite);
}

/** Smoked glass with an accent blade and a contact at the centre of its lower edge. */
export function paintPill(texture: THREE.CanvasTexture, spec: PillSpec, fontFamily: string): void {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const scale = canvas.height / PILL_HEIGHT;
  const width = canvas.width / scale;
  const height = PILL_HEIGHT;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);

  ctx.beginPath();
  ctx.roundRect(1.5, 1.5, width - 3, height - 3, 4);
  ctx.fillStyle = "rgba(6, 6, 11, 0.86)";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(230, 233, 245, 0.14)";
  ctx.stroke();

  // Layered soft bloom rect instead of slow CPU Canvas2D shadowBlur on mobile.
  ctx.fillStyle = rgba(spec.accent, 0.22);
  ctx.fillRect(6.5, 9, 5.5, height - 18);
  ctx.fillStyle = spec.accent;
  ctx.fillRect(8, 10, 2.5, height - 20);
  ctx.fillStyle = rgba(spec.accent, 0.65);
  ctx.fillRect(width / 2 - 7, height - 2, 14, 1);

  const mid = height / 2;
  const textWidth = spec.text.length * ADVANCE;
  ctx.font = `500 ${FONT_PX}px ${fontFamily}`;
  ctx.letterSpacing = `${TRACKING}px`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#F5F6FA";
  ctx.fillText(spec.text, TEXT_X, mid + 1, textWidth);

  if (spec.suffix) {
    const x = TEXT_X + textWidth + SUFFIX_GAP;
    ctx.fillStyle = "rgba(230, 233, 245, 0.22)";
    ctx.fillRect(Math.round(x - SUFFIX_GAP / 2), mid - 10, 1, 20);
    if (spec.suffix.kind === "text") {
      ctx.fillStyle = spec.suffix.color;
      ctx.fillText(spec.suffix.text, x, mid + 1, spec.suffix.text.length * ADVANCE);
    } else {
      ctx.beginPath();
      if (spec.suffix.kind === "check") {
        ctx.moveTo(x + 1, mid);
        ctx.lineTo(x + 7, mid + 6);
        ctx.lineTo(x + 20, mid - 7);
        ctx.strokeStyle = spec.accent;
      } else {
        ctx.moveTo(x + 4, mid - 7);
        ctx.lineTo(x + 18, mid + 7);
        ctx.moveTo(x + 18, mid - 7);
        ctx.lineTo(x + 4, mid + 7);
        ctx.strokeStyle = spec.suffix.color;
      }
      ctx.lineWidth = 2;
      ctx.lineCap = "square";
      ctx.lineJoin = "miter";
      ctx.stroke();
    }
  }
  texture.needsUpdate = true;
}
