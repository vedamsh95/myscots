/**
 * Transparent PNG Sticker Sheet Exporter (`stickerExporter.ts`)
 *
 * Uses REAL Skia Skottie (`CanvasKit.MakeAnimation`) to render crisp,
 * anti-aliased transparent-background PNG stickers & 3×2 sticker packs
 * straight from any compiled MascotForge Lottie JSON!
 */

import { loadCanvasKit } from '../engine/canvasKitLoader';

export interface StickerRenderOptions {
  frames: number[];
  cellSize?: number;
  cols?: number;
  transparent?: boolean;
  bgRgba?: [number, number, number, number];
}

export async function renderStickerSheetPng(
  lottieDoc: Record<string, unknown>,
  opts: StickerRenderOptions,
): Promise<Buffer> {
  const ck = await loadCanvasKit();
  const cell = opts.cellSize ?? 256;
  const cols = opts.cols ?? Math.min(3, opts.frames.length);
  const rows = Math.max(1, Math.ceil(opts.frames.length / cols));
  const width = cols * cell;
  const height = rows * cell;

  const anim = ck.MakeAnimation(JSON.stringify(lottieDoc));
  if (!anim) {
    throw new Error('CanvasKit Skottie failed to parse Lottie document for sticker export.');
  }

  const surf = ck.MakeSurface(width, height);
  if (!surf) {
    anim.delete();
    throw new Error('Failed to allocate CanvasKit surface for sticker export.');
  }

  const canvas = surf.getCanvas();
  if (opts.transparent !== false) {
    canvas.clear(ck.TRANSPARENT);
  } else {
    const bg = opts.bgRgba ?? [0.97, 0.96, 1, 1];
    canvas.clear(ck.Color4f(bg[0], bg[1], bg[2], bg[3]));
  }

  for (let i = 0; i < opts.frames.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * cell;
    const y = row * cell;
    anim.seekFrame(opts.frames[i]);
    canvas.save();
    canvas.clipRect(ck.XYWHRect(x, y, cell, cell), ck.ClipOp.Intersect, true);
    anim.render(canvas, ck.XYWHRect(x, y, cell, cell));
    canvas.restore();
  }

  const img = surf.makeImageSnapshot();
  const bytes = img.encodeToBytes();
  img.delete();
  surf.delete();
  anim.delete();

  if (!bytes) {
    throw new Error('Failed to encode transparent PNG sticker sheet.');
  }
  return Buffer.from(bytes);
}
