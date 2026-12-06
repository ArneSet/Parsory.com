import * as THREE from "three";

/*
 * Canvas textures for the scene's label pills. Painted with the site's own
 * JetBrains Mono (self-hosted by next/font, so no runtime font fetch) and
 * repainted once the webfont is ready, since the first paint may still use a
 * fallback face. The optical HUD and the surface plaque of acts 07 and 08 are
 * painted in three/sensory/outputCardTexture.ts.
 */

/** Canvas pixels per layout pixel: everything is painted at 2x for HiDPI. */
const SCALE = 2;
const FONT_PX = 30;
const PILL_HEIGHT = 56;
const PAD_X = 22;
const DOT_SPACE = 18;
const SUFFIX_GAP = 14;
const MARK_WIDTH = 24;
/** JetBrains Mono advance per em. */
const ADVANCE = 0.6;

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
  let width = PAD_X * 2 + DOT_SPACE + spec.text.length * FONT_PX * ADVANCE;
  if (spec.suffix) {
    width += SUFFIX_GAP + (spec.suffix.kind === "text" ? spec.suffix.text.length * FONT_PX * ADVANCE : MARK_WIDTH);
  }
  return Math.ceil(width);
}

/** Width / height of a pill (its world height is set by the scene). */
export function pillAspect(spec: PillSpec): number {
  return pillWidthPx(spec) / PILL_HEIGHT;
}

function canvasTexture(width: number, height: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function rgba(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 0xff}, ${(value >> 8) & 0xff}, ${value & 0xff}, ${alpha})`;
}

export function createPillTexture(spec: PillSpec): THREE.CanvasTexture {
  return canvasTexture(pillWidthPx(spec) * SCALE, PILL_HEIGHT * SCALE);
}

/** Obsidian pill, hairline accent rim, accent dot, Mist text and an optional status. */
export function paintPill(texture: THREE.CanvasTexture, spec: PillSpec, fontFamily: string): void {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = canvas.width / SCALE;
  const height = canvas.height / SCALE;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.clearRect(0, 0, width, height);

  ctx.beginPath();
  ctx.roundRect(2, 2, width - 4, height - 4, (height - 4) / 2);
  ctx.fillStyle = "rgba(6, 6, 10, 0.9)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rgba(spec.accent, 0.62);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PAD_X + 4, height / 2, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = spec.accent;
  ctx.fill();

  const textX = PAD_X + DOT_SPACE;
  ctx.font = `600 ${FONT_PX}px ${fontFamily}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#F5F6FA";
  ctx.fillText(spec.text, textX, height / 2 + 1);

  if (spec.suffix) {
    const x = textX + ctx.measureText(spec.text).width + SUFFIX_GAP;
    const mid = height / 2;
    if (spec.suffix.kind === "text") {
      ctx.fillStyle = spec.suffix.color;
      ctx.fillText(spec.suffix.text, x, mid + 1);
    } else {
      ctx.beginPath();
      if (spec.suffix.kind === "check") {
        ctx.moveTo(x + 2, mid + 1);
        ctx.lineTo(x + 9, mid + 8);
        ctx.lineTo(x + 22, mid - 8);
        ctx.strokeStyle = spec.accent;
      } else {
        ctx.moveTo(x + 4, mid - 8);
        ctx.lineTo(x + 20, mid + 8);
        ctx.moveTo(x + 20, mid - 8);
        ctx.lineTo(x + 4, mid + 8);
        ctx.strokeStyle = spec.suffix.color;
      }
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }
  }
  texture.needsUpdate = true;
}
