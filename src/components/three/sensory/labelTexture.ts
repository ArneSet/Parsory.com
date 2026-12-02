import * as THREE from "three";

/*
 * Billboard labels are drawn into canvas textures with the site's own
 * JetBrains Mono (next/font self-hosts it, so there is no runtime font fetch
 * and no CDN dependency). Monospace advance (0.6em) makes widths exact.
 */

const FONT_PX = 30;
const PAD_X = 22;
const DOT_SPACE = 18;
const HEIGHT_PX = 56;
/** Canvas pixels per layout pixel: labels are painted at 2x for HiDPI. */
const SCALE = 2;

/** World-space height of every label; width follows the text length. */
export const LABEL_WORLD_HEIGHT = 0.18;

function labelWidthPx(text: string): number {
  return Math.ceil(PAD_X * 2 + DOT_SPACE + text.length * FONT_PX * 0.6);
}

export function labelWorldSize(text: string): [number, number] {
  return [(labelWidthPx(text) / HEIGHT_PX) * LABEL_WORLD_HEIGHT, LABEL_WORLD_HEIGHT];
}

export function createLabelTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = labelWidthPx(text) * SCALE;
  canvas.height = HEIGHT_PX * SCALE;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The next/font family list behind --font-jetbrains-mono, with safe fallbacks. */
export function resolveLabelFontFamily(): string {
  const family = getComputedStyle(document.documentElement)
    .getPropertyValue("--font-jetbrains-mono")
    .trim();
  return family ? `${family}, ui-monospace, monospace` : "ui-monospace, SFMono-Regular, Menlo, monospace";
}

function hexWithAlpha(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 0xff}, ${(value >> 8) & 0xff}, ${value & 0xff}, ${alpha})`;
}

/** (Re)paints a label pill — called again once the webfont has loaded. */
export function paintLabelTexture(
  texture: THREE.CanvasTexture,
  text: string,
  accent: string,
  fontFamily: string,
): void {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const width = canvas.width / SCALE;
  const height = canvas.height / SCALE;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // Obsidian pill plate with a hairline accent rim.
  ctx.beginPath();
  ctx.roundRect(2, 2, width - 4, height - 4, (height - 4) / 2);
  ctx.fillStyle = "rgba(6, 6, 10, 0.9)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = hexWithAlpha(accent, 0.6);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PAD_X + 4, height / 2, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();

  ctx.font = `600 ${FONT_PX}px ${fontFamily}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#F5F6FA";
  ctx.fillText(text, PAD_X + DOT_SPACE, height / 2 + 1);

  texture.needsUpdate = true;
}
