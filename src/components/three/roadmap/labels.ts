import * as THREE from "three";
import { resolveCanvasFonts } from "@/components/three/sensory/outputCardTexture";

/*
 * One canvas atlas for every tag in the expedition, in the site's own
 * JetBrains Mono. Cells are sized from the character count (the face is
 * monospaced), so the layout never depends on whether the webfont has
 * loaded yet: the atlas is painted at once and again when the font arrives.
 */

const ATLAS_WIDTH = 4096;
const ATLAS_HEIGHT = 1024;
const FONT_PX = 52;
const ROW_PX = 80;
const PAD_PX = 20;
const TRACKING_PX = 0.6;
/** Advance of JetBrains Mono, in ems. */
const ADVANCE = 0.6;

export interface LabelRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  /** Size of the cell in ems: multiply by the tag's em height in world units. */
  width: number;
  height: number;
  /** The margin left and right of the text, as a fraction of the cell's width. */
  inset: number;
}

const EMPTY: LabelRect = { u0: 0, v0: 0, u1: 0, v1: 0, width: 0, height: 0, inset: 0 };

export function createLabelAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_WIDTH;
  canvas.height = ATLAS_HEIGHT;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;

  const cells: Array<{ text: string; x: number; y: number; width: number }> = [];
  const known = new Map<string, LabelRect>();
  let cursorX = 0;
  let cursorY = 0;
  let disposed = false;

  /** Reserves a cell for a tag (the same text shares one) and returns where it lies in the atlas. */
  function add(text: string): LabelRect {
    const existing = known.get(text);
    if (existing) return existing;
    const width = Math.ceil(text.length * (ADVANCE * FONT_PX + TRACKING_PX) + PAD_PX * 2);
    if (cursorX + width > ATLAS_WIDTH) {
      cursorX = 0;
      cursorY += ROW_PX;
    }
    // A full atlas leaves the tag out rather than overwrite another.
    if (width > ATLAS_WIDTH || cursorY + ROW_PX > ATLAS_HEIGHT) return EMPTY;
    cells.push({ text, x: cursorX, y: cursorY, width });
    const rect: LabelRect = {
      u0: cursorX / ATLAS_WIDTH,
      v0: 1 - (cursorY + ROW_PX) / ATLAS_HEIGHT,
      u1: (cursorX + width) / ATLAS_WIDTH,
      v1: 1 - cursorY / ATLAS_HEIGHT,
      width: width / FONT_PX,
      height: ROW_PX / FONT_PX,
      inset: PAD_PX / width,
    };
    cursorX += width + 8;
    known.set(text, rect);
    return rect;
  }

  function paint() {
    if (disposed) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, ATLAS_WIDTH, ATLAS_HEIGHT);
    ctx.font = `500 ${FONT_PX}px ${resolveCanvasFonts().mono}`;
    ctx.letterSpacing = `${TRACKING_PX}px`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "#FFFFFF";
    for (const cell of cells) {
      // A fallback face wider than the cell is squeezed into it, never clipped.
      ctx.fillText(cell.text, cell.x + PAD_PX, cell.y + ROW_PX / 2 + 2, cell.width - PAD_PX * 2);
    }
    texture.needsUpdate = true;
  }

  /** Paints now, and again once the self-hosted face is ready. */
  function paintWhenReady() {
    paint();
    void document.fonts.load(`500 ${FONT_PX}px ${resolveCanvasFonts().mono}`).then(paint, () => undefined);
  }

  function dispose() {
    disposed = true;
    texture.dispose();
  }

  return { texture, add, paintWhenReady, dispose };
}

export type LabelAtlas = ReturnType<typeof createLabelAtlas>;
