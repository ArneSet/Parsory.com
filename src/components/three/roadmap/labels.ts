import * as THREE from "three";
import { resolveCanvasFonts } from "@/components/three/sensory/outputCardTexture";

/*
 * One canvas atlas for every tag in the expedition, in the site's own
 * JetBrains Mono. Cells are sized from the character count (the face is
 * monospaced), so the layout never depends on whether the webfont has
 * loaded yet: the atlas is painted at once and again when the font arrives.
 */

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

export function createLabelAtlas(lite = false) {
  // Desktop uses a 2x Retina 4096x1024 atlas; mobile/touch drops to 2048x512 (4x less VRAM & upload time, identical world ratio).
  const atlasWidth = lite ? 2048 : 4096;
  const atlasHeight = lite ? 512 : 1024;
  const fontPx = lite ? 26 : 52;
  const rowPx = lite ? 40 : 80;
  const padPx = lite ? 10 : 20;
  const trackingPx = lite ? 0.3 : 0.6;
  const gutterPx = lite ? 4 : 8;

  const canvas = document.createElement("canvas");
  canvas.width = atlasWidth;
  canvas.height = atlasHeight;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lite ? 1 : 8;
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
    const width = Math.ceil(text.length * (ADVANCE * fontPx + trackingPx) + padPx * 2);
    if (cursorX + width > atlasWidth) {
      cursorX = 0;
      cursorY += rowPx;
    }
    // A full atlas leaves the tag out rather than overwrite another.
    if (width > atlasWidth || cursorY + rowPx > atlasHeight) return EMPTY;
    cells.push({ text, x: cursorX, y: cursorY, width });
    const rect: LabelRect = {
      u0: cursorX / atlasWidth,
      v0: 1 - (cursorY + rowPx) / atlasHeight,
      u1: (cursorX + width) / atlasWidth,
      v1: 1 - cursorY / atlasHeight,
      width: width / fontPx,
      height: rowPx / fontPx,
      inset: padPx / width,
    };
    cursorX += width + gutterPx;
    known.set(text, rect);
    return rect;
  }

  function paint() {
    if (disposed) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, atlasWidth, atlasHeight);
    ctx.font = `500 ${fontPx}px ${resolveCanvasFonts().mono}`;
    ctx.letterSpacing = `${trackingPx}px`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "#FFFFFF";
    for (const cell of cells) {
      // A fallback face wider than the cell is squeezed into it, never clipped.
      ctx.fillText(cell.text, cell.x + padPx, cell.y + rowPx / 2 + (lite ? 1 : 2), cell.width - padPx * 2);
    }
    texture.needsUpdate = true;
  }

  /** Paints now, and again once the self-hosted face is ready. */
  function paintWhenReady(onRepaint?: () => void) {
    paint();
    const spec = `500 ${fontPx}px ${resolveCanvasFonts().mono}`;
    if (typeof document !== "undefined" && document.fonts?.check(spec)) return;
    void document.fonts.load(spec).then(() => {
      paint();
      onRepaint?.();
    }, () => undefined);
  }

  function dispose() {
    disposed = true;
    texture.dispose();
  }

  return { texture, add, paintWhenReady, dispose };
}

export type LabelAtlas = ReturnType<typeof createLabelAtlas>;
