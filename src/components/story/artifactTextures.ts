import * as THREE from "three";

/*
 * Canvas textures for the scene's product artifacts: label pills and the two
 * act-05 code cards. Painted with the site's own JetBrains Mono (self-hosted
 * by next/font, so no runtime font fetch) and repainted once the webfont is
 * ready, since the first paint may still use a fallback face.
 */

/** Canvas pixels per layout pixel: everything is painted at 2x for HiDPI. */
const SCALE = 2;
const FONT_PX = 30;
const PILL_HEIGHT = 56;
const PAD_X = 22;
const DOT_SPACE = 18;
const SUFFIX_GAP = 14;
const CHECK_WIDTH = 24;
/** JetBrains Mono advance per em. */
const ADVANCE = 0.6;

export interface PillSpec {
  text: string;
  accent: string;
  /** Status after the text: a drawn check mark, or a short code such as "404". */
  suffix?: { kind: "check" } | { kind: "text"; text: string; color: string };
}

function pillWidthPx(spec: PillSpec): number {
  let width = PAD_X * 2 + DOT_SPACE + spec.text.length * FONT_PX * ADVANCE;
  if (spec.suffix) {
    width += SUFFIX_GAP + (spec.suffix.kind === "check" ? CHECK_WIDTH : spec.suffix.text.length * FONT_PX * ADVANCE);
  }
  return Math.ceil(width);
}

/** Width / height of a pill (its world height is set by the scene). */
export function pillAspect(spec: PillSpec): number {
  return pillWidthPx(spec) / PILL_HEIGHT;
}

/** The next/font family list behind --font-jetbrains-mono, with safe fallbacks. */
export function monoFontFamily(): string {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains-mono").trim();
  return family ? `${family}, ui-monospace, monospace` : "ui-monospace, SFMono-Regular, Menlo, monospace";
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
    if (spec.suffix.kind === "check") {
      ctx.beginPath();
      ctx.moveTo(x + 2, height / 2 + 1);
      ctx.lineTo(x + 9, height / 2 + 8);
      ctx.lineTo(x + 22, height / 2 - 8);
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = spec.accent;
      ctx.stroke();
    } else {
      ctx.fillStyle = spec.suffix.color;
      ctx.fillText(spec.suffix.text, x, height / 2 + 1);
    }
  }
  texture.needsUpdate = true;
}

/* ------------------------------ Code cards ------------------------------ */

const CARD_WIDTH_PX = 1024;
const CARD_HEIGHT_PX = 704;

/** Width / height of a code card. */
export const CARD_ASPECT = CARD_WIDTH_PX / CARD_HEIGHT_PX;

const INK = {
  plain: "#E6E9F5",
  strong: "#F5F6FA",
  key: "#C4A1FF",
  string: "#FFC48A",
  number: "#FF8A3D",
  punct: "#7D8597",
  marker: "#A9A1FF",
  quote: "#9BA3B3",
} as const;

type Token = readonly [text: string, color: string];

export interface CodeCardSpec {
  title: string;
  meta: string;
  accent: string;
  lines: ReadonlyArray<ReadonlyArray<Token>>;
}

/** The two outputs Parsory ships: the agent JSON and a deployable llms.txt. */
export const CODE_CARDS: readonly [CodeCardSpec, CodeCardSpec] = [
  {
    title: "{ JSON }",
    meta: "agent.json",
    accent: "#8F84FF",
    lines: [
      [["{", INK.punct]],
      [['  "type"', INK.key], [": ", INK.punct], ['"Product"', INK.string], [",", INK.punct]],
      [['  "entities"', INK.key], [": ", INK.punct], ["4", INK.number], [",", INK.punct]],
      [['  "ready"', INK.key], [": ", INK.punct], ["true", INK.marker]],
      [["}", INK.punct]],
    ],
  },
  {
    title: "llms.txt",
    meta: "200 OK",
    accent: "#FF8A3D",
    lines: [
      [["# ", INK.marker], ["example.app", INK.strong]],
      [["> Agent index", INK.quote]],
      [["- ", INK.marker], ["[Pricing]", INK.plain], ["(/pricing)", INK.punct]],
      [["- ", INK.marker], ["[Docs]", INK.plain], ["(/docs)", INK.punct]],
    ],
  },
];

export function createCardTexture(): THREE.CanvasTexture {
  return canvasTexture(CARD_WIDTH_PX, CARD_HEIGHT_PX);
}

/** Obsidian glass card: hairline rim, accent edge, header, large code, provenance line. */
export function paintCard(texture: THREE.CanvasTexture, spec: CodeCardSpec, fontFamily: string): void {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Near-opaque body so the code reads crisply over the lit stack.
  const body = ctx.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, "rgba(24, 24, 37, 0.97)");
  body.addColorStop(1, "rgba(11, 11, 18, 0.97)");
  ctx.beginPath();
  ctx.roundRect(3, 3, w - 6, h - 6, 30);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(230, 233, 245, 0.16)";
  ctx.stroke();

  const edge = ctx.createLinearGradient(60, 0, w - 60, 0);
  edge.addColorStop(0, "rgba(0, 0, 0, 0)");
  edge.addColorStop(0.25, spec.accent);
  edge.addColorStop(0.75, spec.accent);
  edge.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = edge;
  ctx.fillRect(60, 3, w - 120, 4);

  const padX = 56;
  ctx.textBaseline = "alphabetic";
  ctx.font = `600 62px ${fontFamily}`;
  ctx.fillStyle = INK.strong;
  ctx.fillText(spec.title, padX, 120);
  ctx.font = `500 30px ${fontFamily}`;
  ctx.fillStyle = "#7D8597";
  ctx.textAlign = "right";
  ctx.fillText(spec.meta, w - padX, 114);
  ctx.textAlign = "left";

  ctx.fillStyle = "rgba(230, 233, 245, 0.1)";
  ctx.fillRect(padX, 158, w - padX * 2, 2);

  // Few lines, set large so they stay legible at stage scale (also on phones).
  ctx.font = `500 52px ${fontFamily}`;
  spec.lines.forEach((tokens, row) => {
    let x = padX;
    const y = 250 + row * 76;
    for (const [text, color] of tokens) {
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      x += ctx.measureText(text).width;
    }
  });

  ctx.font = `500 26px ${fontFamily}`;
  ctx.fillStyle = "#5F6678";
  ctx.fillText("generated by parsory · sample", padX, h - 44);

  texture.needsUpdate = true;
}
