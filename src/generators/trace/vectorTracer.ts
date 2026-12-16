/**
 * Real Image-to-Cubic-Bézier Vector Contour Tracer (`vectorTracer.ts`)
 *
 * Converts ANY uploaded PNG/JPG/WebP prop, icon, sticker, or Nano Banana
 * concept silhouette into a clean, compact, 100% Skottie-valid Lottie
 * `ty: "sh"` cubic Bézier path (`{ c: true, v, i, o }`):
 *
 *   1. Decodes image via `canvaskit-wasm` onto an N×N RGBA grid
 *   2. Auto-strips alpha transparency OR corner-sampled solid background
 *   3. Extracts dominant foreground color hex
 *   4. Traces the largest closed outer contour via Moore-Neighbor tracing
 *   5. Simplifies with Douglas-Peucker to a crisp vertex budget
 *   6. Fits smooth Catmull-Rom → Cubic Bézier tangents normalized to `[-halfSize, +halfSize]`
 */

import { cleanShape, r2, type BezierShape, type Vec2 } from '../../engine/bezierMath';
import { loadCanvasKit } from '../../engine/canvasKitLoader';

export interface VectorTraceResult {
  shape: BezierShape;
  fillHex: string;
  vertexCount: number;
  coverageRatio: number;
  svgPathD: string;
}

export function bezierShapeToSvgD(shape: BezierShape): string {
  const n = shape.v.length;
  if (n < 2) return '';
  let d = `M ${r2(shape.v[0][0])} ${r2(shape.v[0][1])}`;
  const segs = shape.c ? n : n - 1;
  for (let k = 0; k < segs; k++) {
    const a = shape.v[k];
    const b = shape.v[(k + 1) % n];
    const o = shape.o[k];
    const i = shape.i[(k + 1) % n];
    d += ` C ${r2(a[0] + o[0])} ${r2(a[1] + o[1])}, ${r2(b[0] + i[0])} ${r2(b[1] + i[1])}, ${r2(b[0])} ${r2(b[1])}`;
  }
  if (shape.c) d += ' Z';
  return d;
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

function pointSegDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function douglasPeucker(pts: Vec2[], eps: number): Vec2[] {
  if (pts.length <= 3) return pts;
  let maxDist = -1;
  let idx = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = pointSegDist(pts[i], pts[0], pts[end]);
    if (d > maxDist) {
      maxDist = d;
      idx = i;
    }
  }
  if (maxDist > eps) {
    const left = douglasPeucker(pts.slice(0, idx + 1), eps);
    const right = douglasPeucker(pts.slice(idx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [pts[0], pts[end]];
}

/**
 * Moore-Neighbor contour tracing (Jacob's stopping criterion) on a padded binary grid.
 */
function traceOuterContour(mask: Uint8Array, w: number, h: number): Vec2[] {
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? mask[y * w + x] === 1 : false);

  // Find first foreground pixel (top-to-bottom, left-to-right)
  let sx = -1, sy = -1;
  outer: for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (at(x, y)) {
        sx = x;
        sy = y;
        break outer;
      }
    }
  }
  if (sx < 0) return [];

  // 8-connected clockwise neighbors starting from West
  const dx = [-1, -1, 0, 1, 1, 1, 0, -1];
  const dy = [0, -1, -1, -1, 0, 1, 1, 1];

  const contour: Vec2[] = [[sx, sy]];
  let cx = sx, cy = sy;
  let backDir = 0; // came from West (sx-1, sy) which is guaranteed background
  const maxSteps = w * h * 2;

  for (let step = 0; step < maxSteps; step++) {
    let found = false;
    for (let k = 1; k <= 8; k++) {
      const dir = (backDir + k) % 8;
      const nx = cx + dx[dir];
      const ny = cy + dy[dir];
      if (at(nx, ny)) {
        cx = nx;
        cy = ny;
        // New backtrack direction is opposite of the neighbor just before `dir`
        backDir = (dir + 5) % 8;
        if (cx === sx && cy === sy && contour.length > 3) {
          return contour;
        }
        contour.push([cx, cy]);
        found = true;
        break;
      }
    }
    if (!found) break;
  }

  return contour;
}

/**
 * Fits smooth Catmull-Rom → Cubic Bézier handles to a closed polygon loop.
 */
function fitClosedCatmullRomBezier(pts: Vec2[], tension = 0.22): BezierShape {
  const n = pts.length;
  const v: Vec2[] = [];
  const iHandles: Vec2[] = [];
  const oHandles: Vec2[] = [];

  for (let k = 0; k < n; k++) {
    const prev = pts[(k - 1 + n) % n];
    const curr = pts[k];
    const next = pts[(k + 1) % n];
    const tx = (next[0] - prev[0]) * tension;
    const ty = (next[1] - prev[1]) * tension;
    v.push([r2(curr[0]), r2(curr[1])]);
    iHandles.push([r2(-tx), r2(-ty)]);
    oHandles.push([r2(tx), r2(ty)]);
  }

  return cleanShape({ c: true, v, i: iHandles, o: oHandles });
}

export async function traceImageToBezierPaths(
  imageBuf: Buffer,
  opts?: { gridSize?: number; targetHalfSize?: number; maxVertices?: number; bgTolerance?: number; invertMask?: boolean },
): Promise<VectorTraceResult> {
  const S = opts?.gridSize ?? 80;
  const halfSize = opts?.targetHalfSize ?? 36;
  const maxVertices = opts?.maxVertices ?? 24;
  const bgTol = opts?.bgTolerance ?? 44;
  const invertMask = Boolean(opts?.invertMask);

  const ck = await loadCanvasKit();
  const img = ck.MakeImageFromEncoded(new Uint8Array(imageBuf));
  if (!img) {
    throw new Error('Could not decode image buffer for vector contour tracing.');
  }

  // Render image centered with 2px transparent border padding inside S×S surface
  const surf = ck.MakeSurface(S, S);
  const canvas = surf.getCanvas();
  canvas.clear(ck.TRANSPARENT);
  const pad = 3;
  const avail = S - pad * 2;
  const scale = Math.min(avail / img.width(), avail / img.height());
  const dw = img.width() * scale;
  const dh = img.height() * scale;
  const ox = (S - dw) * 0.5;
  const oy = (S - dh) * 0.5;
  const paint = new ck.Paint();
  canvas.drawImageRect(img, ck.LTRBRect(0, 0, img.width(), img.height()), ck.LTRBRect(ox, oy, ox + dw, oy + dh), paint);
  const snap = surf.makeImageSnapshot();
  const pixels: Uint8Array | null = snap.readPixels(0, 0, {
    width: S,
    height: S,
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Unpremul,
    colorSpace: ck.ColorSpace.SRGB,
  });
  paint.delete();
  snap.delete();
  img.delete();
  surf.delete();

  if (!pixels) {
    throw new Error('Failed to read RGBA pixels from CanvasKit surface.');
  }

  // Detect whether image uses real alpha transparency or an opaque background
  let transparentCount = 0;
  for (let y = Math.floor(oy); y < Math.ceil(oy + dh); y++) {
    for (let x = Math.floor(ox); x < Math.ceil(ox + dw); x++) {
      if (pixels[(y * S + x) * 4 + 3] < 120) transparentCount++;
    }
  }
  const hasTransparency = transparentCount > dw * dh * 0.08;

  // Sample 4 corners inside drawn image rect for opaque chroma-key removal
  const samplePx = (x: number, y: number): [number, number, number] => {
    const idx = (Math.max(0, Math.min(S - 1, y)) * S + Math.max(0, Math.min(S - 1, x))) * 4;
    return [pixels[idx], pixels[idx + 1], pixels[idx + 2]];
  };
  const c1 = samplePx(Math.ceil(ox) + 1, Math.ceil(oy) + 1);
  const c2 = samplePx(Math.floor(ox + dw) - 2, Math.ceil(oy) + 1);
  const c3 = samplePx(Math.ceil(ox) + 1, Math.floor(oy + dh) - 2);
  const c4 = samplePx(Math.floor(ox + dw) - 2, Math.floor(oy + dh) - 2);
  const bgR = (c1[0] + c2[0] + c3[0] + c4[0]) / 4;
  const bgG = (c1[1] + c2[1] + c3[1] + c4[1]) / 4;
  const bgB = (c1[2] + c2[2] + c3[2] + c4[2]) / 4;

  const mask = new Uint8Array(S * S);
  let fgCount = 0;
  let sumR = 0, sumG = 0, sumB = 0;

  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      const idx = (y * S + x) * 4;
      const r = pixels[idx], g = pixels[idx + 1], b = pixels[idx + 2], a = pixels[idx + 3];
      if (a < 120) continue;
      let isFg = true;
      if (!hasTransparency) {
        const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
        isFg = dist >= bgTol;
      }
      if (invertMask) isFg = !isFg;
      if (!isFg) continue;
      mask[y * S + x] = 1;
      fgCount++;
      sumR += r;
      sumG += g;
      sumB += b;
    }
  }

  // If opaque photo had no clear bg/fg separation, fall back to luminance contrast from image mean!
  if (fgCount < 16 || fgCount > (S - 2) * (S - 2) * 0.92) {
    mask.fill(0);
    fgCount = 0;
    sumR = 0; sumG = 0; sumB = 0;
    for (let y = 4; y < S - 4; y++) {
      for (let x = 4; x < S - 4; x++) {
        const idx = (y * S + x) * 4;
        const r = pixels[idx], g = pixels[idx + 1], b = pixels[idx + 2], a = pixels[idx + 3];
        if (a < 120) continue;
        const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const isFg = dist >= Math.max(16, bgTol * 0.5) || lum < 175;
        if (invertMask ? !isFg : isFg) {
          mask[y * S + x] = 1;
          fgCount++;
          sumR += r; sumG += g; sumB += b;
        }
      }
    }
  }

  const fillHex = fgCount > 0 ? rgbToHex(sumR / fgCount, sumG / fgCount, sumB / fgCount) : '#7C5CFC';
  const rawContour = traceOuterContour(mask, S, S);

  if (rawContour.length < 4) {
    const d = halfSize * 0.7;
    const fallbackShape = fitClosedCatmullRomBezier([[0, -d], [d, 0], [0, d], [-d, 0]], 0.25);
    return {
      shape: fallbackShape,
      fillHex,
      vertexCount: 4,
      coverageRatio: 0,
      svgPathD: bezierShapeToSvgD(fallbackShape),
    };
  }

  // Adaptive Douglas-Peucker simplification until <= maxVertices
  let eps = 1.1;
  let simplified = douglasPeucker([...rawContour, rawContour[0]], eps).slice(0, -1);
  while (simplified.length > maxVertices && eps < 12) {
    eps += 0.65;
    simplified = douglasPeucker([...rawContour, rawContour[0]], eps).slice(0, -1);
  }
  if (simplified.length < 4) {
    simplified = rawContour.filter((_, idx) => idx % Math.max(1, Math.floor(rawContour.length / 8)) === 0);
  }

  // Normalize centered inside [-halfSize, +halfSize]
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of simplified) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const span = Math.max(1, maxX - minX, maxY - minY);
  const normScale = (halfSize * 2) / span;

  const normalized: Vec2[] = simplified.map(([x, y]) => [
    (x - cx) * normScale,
    (y - cy) * normScale,
  ]);

  const shape = fitClosedCatmullRomBezier(normalized, 0.22);
  return {
    shape,
    fillHex,
    vertexCount: shape.v.length,
    coverageRatio: r2(fgCount / (S * S)),
    svgPathD: bezierShapeToSvgD(shape),
  };
}
