import * as THREE from "three";

/*
 * Textures of the story's last two acts, painted procedurally into HiDPI
 * canvases with the site's own self-hosted fonts: no image assets, no model
 * downloads, no runtime font fetch. Both are repainted once the webfonts are
 * ready.
 *
 *   Optical HUD      act 08: the Generative-UI buyer card an ambient
 *                    assistant (or a pair of smart glasses) projects for one
 *                    product, served live from the hosted MCP surface.
 *                    Painted on a transparent canvas: the optical-glass body,
 *                    rim and dispersion belong to shaders/opticalGlass.ts.
 *   Surface plaque   acts 07 and 08: the endpoint the card is served from,
 *                    POST /api/surface/<domain>/mcp, live, four tools.
 */

/** The example domain every act of the story compiles. */
export const EXAMPLE_DOMAIN = "example.app";

/**
 * The live hosted MCP surface of the example domain. `tools` mirrors the
 * read-only tools the hosted surface serves (lib/surface/compiler.ts).
 */
export const SURFACE_ENDPOINT = {
  method: "POST",
  path: `/api/surface/${EXAMPLE_DOMAIN}/mcp`,
  status: "LIVE",
  tools: ["get_overview", "get_pricing", "list_sections", "search_content"],
} as const;

/** What the ambient assistant renders from one `get_pricing` call. */
export const HUD_CARD = {
  eyebrow: "AMBIENT VIEW",
  status: "LIVE",
  title: "Example Pro",
  source: EXAMPLE_DOMAIN,
  price: "€18.00",
  unit: "/ month",
  proof: "Offer verified",
  action: "Ask about this plan",
  channel: "via MCP",
  tool: SURFACE_ENDPOINT.tools[1],
} as const;

const HUD_WIDTH_PX = 1408;
const HUD_HEIGHT_PX = 840;
const PLAQUE_WIDTH_PX = 1920;
const PLAQUE_HEIGHT_PX = 136;

/** Width / height of the optical HUD pane. */
export const HUD_ASPECT = HUD_WIDTH_PX / HUD_HEIGHT_PX;
/** Width / height of the surface plaque. */
export const PLAQUE_ASPECT = PLAQUE_WIDTH_PX / PLAQUE_HEIGHT_PX;

const INK = {
  strong: "#F5F6FA",
  mist: "#E6E9F5",
  graphite: "#9BA3B3",
  dim: "#7D8597",
  mint: "#34D399",
  ember: "#FF8A3D",
  emberInk: "#FFB27A",
} as const;

export interface CanvasFonts {
  mono: string;
  sans: string;
  display: string;
}

/** The next/font family lists behind the site's three typographic roles. */
export function resolveCanvasFonts(): CanvasFonts {
  const style = getComputedStyle(document.documentElement);
  const family = (variable: string, fallback: string) => {
    const value = style.getPropertyValue(variable).trim();
    return value ? `${value}, ${fallback}` : fallback;
  };
  return {
    mono: family("--font-jetbrains-mono", "ui-monospace, SFMono-Regular, Menlo, monospace"),
    sans: family("--font-inter", "ui-sans-serif, system-ui, sans-serif"),
    display: family("--font-sora", "ui-sans-serif, system-ui, sans-serif"),
  };
}

/** Every face the finale paints with: load these, then repaint. */
export function finaleFontLoads(fonts: CanvasFonts): string[] {
  return [
    `600 120px ${fonts.display}`,
    `500 44px ${fonts.sans}`,
    `600 42px ${fonts.sans}`,
    `600 140px ${fonts.mono}`,
    `500 38px ${fonts.mono}`,
  ];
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

export function createHudTexture(lite = false): THREE.CanvasTexture {
  return canvasTexture(lite ? HUD_WIDTH_PX / 2 : HUD_WIDTH_PX, lite ? HUD_HEIGHT_PX / 2 : HUD_HEIGHT_PX, lite);
}

export function createPlaqueTexture(lite = false): THREE.CanvasTexture {
  return canvasTexture(lite ? PLAQUE_WIDTH_PX / 2 : PLAQUE_WIDTH_PX, lite ? PLAQUE_HEIGHT_PX / 2 : PLAQUE_HEIGHT_PX, lite);
}

/** Tracked text: canvas letter-spacing where the browser has it, plain text otherwise. */
function setTracking(ctx: CanvasRenderingContext2D, px: number) {
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`;
}

function strokeCheck(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + size * 0.36, y + size * 0.36);
  ctx.lineTo(x + size, y - size * 0.42);
  ctx.lineWidth = size * 0.17;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.stroke();
}

export interface HudPaintOptions {
  /**
   * Paint a smoked-glass body under the card. Leave off when the optical
   * glass shader renders the pane (it needs the card on a clear canvas).
   */
  backdrop?: boolean;
}

export interface HudPaintResult {
  /** Centre of the LIVE dot in texture UV (origin bottom-left), for the shader's pulse. */
  liveDot: readonly [u: number, v: number];
}

/**
 * Paints the Generative-UI buyer card: eyebrow and live status, product,
 * verified price, one action and the MCP tool call it came from.
 */
export function paintHud(texture: THREE.CanvasTexture, fonts: CanvasFonts, options: HudPaintOptions = {}): HudPaintResult {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext("2d");
  const w = HUD_WIDTH_PX;
  const h = HUD_HEIGHT_PX;
  const pad = 84;
  let liveDot: readonly [number, number] = [0.9, 0.87];
  if (!ctx) return { liveDot };
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.textBaseline = "alphabetic";

  if (options.backdrop) {
    const body = ctx.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, "rgba(22, 22, 36, 0.95)");
    body.addColorStop(1, "rgba(10, 10, 17, 0.95)");
    ctx.beginPath();
    ctx.roundRect(4, 4, w - 8, h - 8, 64);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(230, 233, 245, 0.2)";
    ctx.stroke();
  }

  /* Row 1: what this surface is, and that it is live. */
  const rowTop = 132;
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK.graphite;
  ctx.beginPath();
  ctx.arc(pad + 15, rowTop - 13, 15, Math.PI * 0.15, Math.PI * 0.85, true);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pad + 15, rowTop - 13, 15, Math.PI * 1.15, Math.PI * 1.85, true);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pad + 15, rowTop - 13, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = INK.graphite;
  ctx.fill();

  ctx.font = `500 38px ${fonts.mono}`;
  setTracking(ctx, 5);
  ctx.fillStyle = INK.graphite;
  ctx.fillText(HUD_CARD.eyebrow, pad + 50, rowTop);

  ctx.font = `600 38px ${fonts.mono}`;
  setTracking(ctx, 4);
  const statusWidth = ctx.measureText(HUD_CARD.status).width;
  ctx.fillStyle = INK.mint;
  ctx.fillText(HUD_CARD.status, w - pad - statusWidth, rowTop);
  const dotX = w - pad - statusWidth - 28;
  const dotY = rowTop - 13;
  ctx.beginPath();
  ctx.arc(dotX, dotY, 10, 0, Math.PI * 2);
  ctx.fill();
  liveDot = [dotX / w, 1 - dotY / h];
  setTracking(ctx, 0);

  /* Row 2: the product, in the display face. */
  ctx.font = `600 120px ${fonts.display}`;
  setTracking(ctx, -4);
  ctx.fillStyle = INK.strong;
  ctx.fillText(HUD_CARD.title, pad - 4, 318);
  setTracking(ctx, 0);

  ctx.font = `500 44px ${fonts.mono}`;
  ctx.fillStyle = INK.dim;
  ctx.fillText(HUD_CARD.source, pad, 392);

  /* Row 3: the verified price, the one figure the buyer needs. */
  const priceBase = 590;
  ctx.font = `600 140px ${fonts.mono}`;
  setTracking(ctx, -5);
  ctx.fillStyle = INK.strong;
  ctx.fillText(HUD_CARD.price, pad - 6, priceBase);
  const priceWidth = ctx.measureText(HUD_CARD.price).width;
  setTracking(ctx, 0);
  ctx.font = `500 48px ${fonts.sans}`;
  ctx.fillStyle = INK.graphite;
  ctx.fillText(HUD_CARD.unit, pad + priceWidth + 22, priceBase);

  ctx.font = `600 42px ${fonts.sans}`;
  const proofWidth = ctx.measureText(HUD_CARD.proof).width;
  ctx.fillStyle = INK.mint;
  ctx.fillText(HUD_CARD.proof, w - pad - proofWidth, priceBase - 12);
  strokeCheck(ctx, w - pad - proofWidth - 58, priceBase - 26, 36, INK.mint);

  ctx.fillStyle = "rgba(230, 233, 245, 0.13)";
  ctx.fillRect(pad, 650, w - pad * 2, 2);

  /* Row 4: one action, and the tool call behind the card. */
  const footBase = 752;
  ctx.font = `600 42px ${fonts.sans}`;
  const actionWidth = ctx.measureText(HUD_CARD.action).width;
  const buttonWidth = actionWidth + 132;
  ctx.beginPath();
  ctx.roundRect(pad, footBase - 58, buttonWidth, 84, 42);
  ctx.fillStyle = "rgba(245, 246, 250, 0.07)";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(245, 246, 250, 0.5)";
  ctx.stroke();
  ctx.fillStyle = INK.strong;
  ctx.fillText(HUD_CARD.action, pad + 40, footBase);
  const arrowX = pad + 40 + actionWidth + 22;
  ctx.beginPath();
  ctx.moveTo(arrowX, footBase - 15);
  ctx.lineTo(arrowX + 30, footBase - 15);
  ctx.moveTo(arrowX + 18, footBase - 27);
  ctx.lineTo(arrowX + 30, footBase - 15);
  ctx.lineTo(arrowX + 18, footBase - 3);
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK.strong;
  ctx.stroke();

  ctx.font = `600 38px ${fonts.mono}`;
  const toolWidth = ctx.measureText(HUD_CARD.tool).width;
  ctx.fillStyle = INK.emberInk;
  ctx.fillText(HUD_CARD.tool, w - pad - toolWidth, footBase);
  ctx.font = `500 38px ${fonts.mono}`;
  const channel = `${HUD_CARD.channel} · `;
  ctx.fillStyle = INK.dim;
  ctx.fillText(channel, w - pad - toolWidth - ctx.measureText(channel).width, footBase);

  texture.needsUpdate = true;
  return { liveDot };
}

/** Paints the hosted endpoint: method, path, live status and tool count on one line. */
export function paintPlaque(texture: THREE.CanvasTexture, fonts: CanvasFonts): void {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = PLAQUE_WIDTH_PX;
  const h = PLAQUE_HEIGHT_PX;
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  ctx.clearRect(0, 0, w, h);

  ctx.beginPath();
  ctx.roundRect(2.5, 2.5, w - 5, h - 5, 16);
  ctx.fillStyle = "rgba(8, 8, 14, 0.90)";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(230, 233, 245, 0.28)";
  ctx.stroke();
  const bevel = ctx.createLinearGradient(18, 0, w - 18, 0);
  bevel.addColorStop(0, "rgba(255, 138, 61, 0.72)");
  bevel.addColorStop(0.42, "rgba(230, 233, 245, 0.48)");
  bevel.addColorStop(1, "rgba(230, 233, 245, 0)");
  ctx.fillStyle = bevel;
  ctx.fillRect(18, 2, w - 36, 1);

  const mid = h / 2;
  ctx.textBaseline = "middle";
  const baseline = mid + 2;

  setTracking(ctx, 2);
  ctx.font = `500 48px ${fonts.mono}`;
  const methodWidth = ctx.measureText(SURFACE_ENDPOINT.method).width + 36;
  ctx.beginPath();
  ctx.roundRect(32, mid - 36, methodWidth, 72, 4);
  ctx.fillStyle = "rgba(255, 138, 61, 0.10)";
  ctx.fill();
  ctx.fillStyle = INK.emberInk;
  ctx.fillRect(32, mid - 28, 3, 56);
  ctx.fillText(SURFACE_ENDPOINT.method, 50, baseline);

  setTracking(ctx, 0.6);
  ctx.font = `500 62px ${fonts.mono}`;
  ctx.fillStyle = INK.strong;
  ctx.fillText(SURFACE_ENDPOINT.path, 32 + methodWidth + 36, baseline);

  const tools = `${SURFACE_ENDPOINT.tools.length} tools`;
  ctx.font = `500 52px ${fonts.mono}`;
  const toolsX = w - 38 - ctx.measureText(tools).width;
  ctx.fillStyle = INK.graphite;
  ctx.fillText(tools, toolsX, baseline);

  setTracking(ctx, 2);
  const statusX = toolsX - 28 - ctx.measureText(SURFACE_ENDPOINT.status).width;
  ctx.fillStyle = "rgba(230, 233, 245, 0.28)";
  ctx.fillRect(Math.round(statusX - 64), mid - 30, 1, 60);
  ctx.beginPath();
  ctx.arc(statusX - 27, mid, 12, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(52, 211, 153, 0.42)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = INK.mint;
  ctx.beginPath();
  ctx.arc(statusX - 27, mid, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillText(SURFACE_ENDPOINT.status, statusX, baseline);
  setTracking(ctx, 0);

  texture.needsUpdate = true;
}
