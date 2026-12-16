/**
 * PATH A — Multi-Color Vector Silhouette Tracer + 42-State Wuggi Physics Engine
 * (`pathAMultiColorTrace.ts`)
 *
 * ZERO API KEY REQUIRED (<1s offline!).
 * Takes ANY uploaded mascot/logo/object image (croissant, coffee cup, cloud,
 * ghost, brand mark, or Nano Banana art on a clean background):
 *   1. Strips alpha or corner-sampled background via CanvasKit WASM
 *   2. Extracts outer silhouette + k-Means quantized multi-color interior vector regions
 *   3. Fits smooth closed Catmull-Rom cubic Bézier shapes (`ty: "sh"`)
 *   4. Mounts the multi-color traced vector body onto ALL 42 Wuggi states + 5 Streak Evolution Films
 *      with real per-keyframe squash/stretch/lean deformation AND optional Wuggi-Glass 2.5D Face Rig!
 */

import fs from 'fs';
import path from 'path';
import type { BlobPackId } from '../../dna/characterDna';
import { deriveOklchRamp, hexToRgba, type RGBA } from '../../dna/oklchPalette';
import { cleanShape, r2, type BezierShape, type Vec2 } from '../../engine/bezierMath';
import { loadCanvasKit } from '../../engine/canvasKitLoader';
import { extractBodyMetrics } from '../blob/bodyArchetypes';
import { bezierShapeToSvgD } from '../trace/vectorTracer';

const TEMPLATES_DIR = path.resolve(path.dirname(__filename), '../../../templates');
const TEMPLATE_FILES: Record<BlobPackId, string> = {
  core: 'blob-core-18.json',
  physics: 'blob-physics-8.json',
  streaks: 'blob-streaks-11.json',
  evolve: 'blob-evolve-5.json',
};

export interface TracedColorLayer {
  fillHex: string;
  shape: BezierShape;
  svgPathD: string;
  pixelArea: number;
}

export interface PathAResult {
  engine: 'path_a_multicolor_trace';
  pack: BlobPackId;
  mountWuggiFace: boolean;
  layerCount: number;
  dominantHex: string;
  layers: TracedColorLayer[];
  svgPreview: string;
  lottie: Record<string, unknown>;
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
  let maxDist = -1, idx = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = pointSegDist(pts[i], pts[0], pts[end]);
    if (d > maxDist) { maxDist = d; idx = i; }
  }
  if (maxDist > eps) {
    const left = douglasPeucker(pts.slice(0, idx + 1), eps);
    const right = douglasPeucker(pts.slice(idx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [pts[0], pts[end]];
}

function traceMaskContour(mask: Uint8Array, w: number, h: number): Vec2[] {
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? mask[y * w + x] === 1 : false);
  let sx = -1, sy = -1;
  outer: for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (at(x, y)) { sx = x; sy = y; break outer; }
    }
  }
  if (sx < 0) return [];
  const dx = [-1, -1, 0, 1, 1, 1, 0, -1];
  const dy = [0, -1, -1, -1, 0, 1, 1, 1];
  const contour: Vec2[] = [[sx, sy]];
  let cx = sx, cy = sy, backDir = 0;
  const maxSteps = w * h * 2;
  for (let step = 0; step < maxSteps; step++) {
    let found = false;
    for (let k = 1; k <= 8; k++) {
      const dir = (backDir + k) % 8;
      const nx = cx + dx[dir], ny = cy + dy[dir];
      if (at(nx, ny)) {
        cx = nx; cy = ny;
        backDir = (dir + 5) % 8;
        if (cx === sx && cy === sy && contour.length > 3) return contour;
        contour.push([cx, cy]);
        found = true;
        break;
      }
    }
    if (!found) break;
  }
  return contour;
}

function fitBezierFromContour(
  rawContour: Vec2[],
  normCenterX: number,
  normBottomY: number,
  normScale: number,
  maxVertices: number,
): BezierShape | null {
  if (rawContour.length < 5) return null;
  let eps = 1.0;
  let simp = douglasPeucker([...rawContour, rawContour[0]], eps).slice(0, -1);
  while (simp.length > maxVertices && eps < 12) {
    eps += 0.6;
    simp = douglasPeucker([...rawContour, rawContour[0]], eps).slice(0, -1);
  }
  if (simp.length < 4) return null;

  // Map into normalized body-relative coordinates where bottom-center = (0, 0), top ≈ (0, -height)!
  const pts: Vec2[] = simp.map(([x, y]) => [
    (x - normCenterX) * normScale,
    (y - normBottomY) * normScale,
  ]);
  const n = pts.length;
  const v: Vec2[] = [], iH: Vec2[] = [], oH: Vec2[] = [];
  const tension = 0.21;
  for (let k = 0; k < n; k++) {
    const prev = pts[(k - 1 + n) % n];
    const curr = pts[k];
    const next = pts[(k + 1) % n];
    const tx = (next[0] - prev[0]) * tension;
    const ty = (next[1] - prev[1]) * tension;
    v.push([r2(curr[0]), r2(curr[1])]);
    iH.push([r2(-tx), r2(-ty)]);
    oH.push([r2(tx), r2(ty)]);
  }
  return cleanShape({ c: true, v, i: iH, o: oH });
}

/**
 * Extracts outer silhouette + k-Means quantized multi-color interior vector shapes!
 */
export async function traceMultiColorSilhouette(
  imageBuf: Buffer,
  opts?: { colorCount?: number; bgTolerance?: number; targetSize?: number },
): Promise<{ layers: TracedColorLayer[]; dominantHex: string; faceCenterRelY: number; bodyHeight: number }> {
  const S = 88;
  const K = Math.max(2, Math.min(6, opts?.colorCount ?? 5));
  const bgTol = opts?.bgTolerance ?? 44;
  const targetSize = opts?.targetSize ?? 134;

  const ck = await loadCanvasKit();
  const img = ck.MakeImageFromEncoded(new Uint8Array(imageBuf));
  if (!img) throw new Error('Could not decode uploaded image for Path A tracing.');

  const surf = ck.MakeSurface(S, S);
  const canvas = surf.getCanvas();
  canvas.clear(ck.TRANSPARENT);
  const pad = 4;
  const avail = S - pad * 2;
  const scale = Math.min(avail / img.width(), avail / img.height());
  const dw = img.width() * scale, dh = img.height() * scale;
  const ox = (S - dw) * 0.5, oy = (S - dh) * 0.5;
  const paint = new ck.Paint();
  canvas.drawImageRect(img, ck.LTRBRect(0, 0, img.width(), img.height()), ck.LTRBRect(ox, oy, ox + dw, oy + dh), paint);
  const snap = surf.makeImageSnapshot();
  const pixels: Uint8Array | null = snap.readPixels(0, 0, {
    width: S, height: S,
    colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Unpremul, colorSpace: ck.ColorSpace.SRGB,
  });
  paint.delete(); snap.delete(); img.delete(); surf.delete();
  if (!pixels) throw new Error('Failed to read RGBA pixels.');

  // Detect transparency vs opaque solid background
  let transp = 0;
  for (let y = Math.floor(oy); y < Math.ceil(oy + dh); y++) {
    for (let x = Math.floor(ox); x < Math.ceil(ox + dw); x++) {
      if (pixels[(y * S + x) * 4 + 3] < 120) transp++;
    }
  }
  const hasAlpha = transp > dw * dh * 0.08;
  const pxAt = (x: number, y: number): [number, number, number] => {
    const idx = (Math.max(0, Math.min(S - 1, y)) * S + Math.max(0, Math.min(S - 1, x))) * 4;
    return [pixels[idx], pixels[idx + 1], pixels[idx + 2]];
  };
  const corners = [
    pxAt(Math.ceil(ox) + 1, Math.ceil(oy) + 1),
    pxAt(Math.floor(ox + dw) - 2, Math.ceil(oy) + 1),
    pxAt(Math.ceil(ox) + 1, Math.floor(oy + dh) - 2),
    pxAt(Math.floor(ox + dw) - 2, Math.floor(oy + dh) - 2),
  ];
  const bgR = corners.reduce((s, c) => s + c[0], 0) / 4;
  const bgG = corners.reduce((s, c) => s + c[1], 0) / 4;
  const bgB = corners.reduce((s, c) => s + c[2], 0) / 4;

  const fgMask = new Uint8Array(S * S);
  const fgSamples: Array<{ x: number; y: number; r: number; g: number; b: number }> = [];
  let minX = S, maxX = 0, minY = S, maxY = 0;

  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      const idx = (y * S + x) * 4;
      const r = pixels[idx], g = pixels[idx + 1], b = pixels[idx + 2], a = pixels[idx + 3];
      if (a < 120) continue;
      if (!hasAlpha && Math.hypot(r - bgR, g - bgG, b - bgB) < bgTol) continue;
      fgMask[y * S + x] = 1;
      fgSamples.push({ x, y, r, g, b });
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  // Fallback luminance threshold if image had full opaque frame
  if (fgSamples.length < 30) {
    fgMask.fill(0);
    fgSamples.length = 0;
    minX = S; maxX = 0; minY = S; maxY = 0;
    for (let y = 5; y < S - 5; y++) {
      for (let x = 5; x < S - 5; x++) {
        const idx = (y * S + x) * 4;
        const r = pixels[idx], g = pixels[idx + 1], b = pixels[idx + 2];
        if (Math.hypot(r - bgR, g - bgG, b - bgB) >= 18 || (r + g + b) / 3 < 190) {
          fgMask[y * S + x] = 1;
          fgSamples.push({ x, y, r, g, b });
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }

  const bboxW = Math.max(8, maxX - minX);
  const bboxH = Math.max(8, maxY - minY);
  const normScale = targetSize / Math.max(bboxW, bboxH);
  const normCenterX = (minX + maxX) * 0.5;
  const normBottomY = maxY;
  const bodyHeight = bboxH * normScale;

  // Deterministic k-Means color clustering over foreground pixels (10 iterations)
  const centroids: Array<[number, number, number]> = [];
  for (let c = 0; c < K; c++) {
    const sample = fgSamples[Math.floor((c / K) * fgSamples.length)] ?? { r: 140, g: 155, b: 240 };
    centroids.push([sample.r, sample.g, sample.b]);
  }
  const assign = new Int8Array(fgSamples.length);
  for (let iter = 0; iter < 10; iter++) {
    const sum = Array.from({ length: K }, () => [0, 0, 0, 0]);
    for (let i = 0; i < fgSamples.length; i++) {
      const p = fgSamples[i];
      let best = 0, bestD = Infinity;
      for (let c = 0; c < K; c++) {
        const d = (p.r - centroids[c][0]) ** 2 + (p.g - centroids[c][1]) ** 2 + (p.b - centroids[c][2]) ** 2;
        if (d < bestD) { bestD = d; best = c; }
      }
      assign[i] = best;
      sum[best][0] += p.r; sum[best][1] += p.g; sum[best][2] += p.b; sum[best][3]++;
    }
    for (let c = 0; c < K; c++) {
      if (sum[c][3] > 0) {
        centroids[c] = [sum[c][0] / sum[c][3], sum[c][1] / sum[c][3], sum[c][2] / sum[c][3]];
      }
    }
  }

  // Cluster sizes + dominant base color
  const clusterCounts = new Array<number>(K).fill(0);
  for (let i = 0; i < assign.length; i++) clusterCounts[assign[i]]++;
  let domIdx = 0;
  for (let c = 1; c < K; c++) if (clusterCounts[c] > clusterCounts[domIdx]) domIdx = c;
  const dominantHex = rgbToHex(...centroids[domIdx]);

  // Layer 0 (Base Silhouette): full outer contour filled with dominant cluster color
  const outerContour = traceMaskContour(fgMask, S, S);
  const outerShape =
    fitBezierFromContour(outerContour, normCenterX, normBottomY, normScale, 26) ??
    cleanShape({
      c: true,
      v: [[0, -110], [58, -55], [0, 0], [-58, -55]],
      i: [[-32, 0], [0, -32], [32, 0], [0, 32]],
      o: [[32, 0], [0, 32], [-32, 0], [0, -32]],
    });

  const layers: TracedColorLayer[] = [
    {
      fillHex: dominantHex,
      shape: outerShape,
      svgPathD: bezierShapeToSvgD(outerShape),
      pixelArea: fgSamples.length,
    },
  ];

  // Interior multi-color detail layers (non-dominant clusters with >= 4% of foreground area!)
  const otherClusters = Array.from({ length: K }, (_, c) => c)
    .filter((c) => c !== domIdx && clusterCounts[c] >= fgSamples.length * 0.04)
    .sort((a, b) => clusterCounts[b] - clusterCounts[a]);

  for (const c of otherClusters) {
    const cMask = new Uint8Array(S * S);
    for (let i = 0; i < fgSamples.length; i++) {
      if (assign[i] === c) {
        cMask[fgSamples[i].y * S + fgSamples[i].x] = 1;
      }
    }
    const cContour = traceMaskContour(cMask, S, S);
    const cShape = fitBezierFromContour(cContour, normCenterX, normBottomY, normScale, 20);
    if (!cShape) continue;
    layers.push({
      fillHex: rgbToHex(...centroids[c]),
      shape: cShape,
      svgPathD: bezierShapeToSvgD(cShape),
      pixelArea: clusterCounts[c],
    });
  }

  return {
    layers,
    dominantHex,
    faceCenterRelY: -bodyHeight * 0.48,
    bodyHeight,
  };
}

function deformRelativeShape(rel: BezierShape, srcDome: BezierShape): BezierShape {
  const m = extractBodyMetrics(srcDome);
  const mapPt = ([x, y]: Vec2): Vec2 => {
    const heightRatio = Math.max(0, Math.min(1.2, -y / 115));
    return [
      r2(m.cx + m.leanX * heightRatio + x * m.sx),
      r2(m.botY + y * m.sy),
    ];
  };
  const mapVec = ([x, y]: Vec2): Vec2 => [r2(x * m.sx), r2(y * m.sy)];
  return {
    c: rel.c,
    v: rel.v.map(mapPt),
    i: rel.i.map(mapVec),
    o: rel.o.map(mapVec),
  };
}

export async function compilePathAMultiColorMascot(opts: {
  imageBuf: Buffer;
  pack?: BlobPackId;
  mountWuggiFace?: boolean;
  colorCount?: number;
  bgTolerance?: number;
}): Promise<PathAResult> {
  const pack: BlobPackId = opts.pack ?? 'core';
  const mountWuggiFace = opts.mountWuggiFace !== false;

  const traced = await traceMultiColorSilhouette(opts.imageBuf, {
    colorCount: opts.colorCount ?? 5,
    bgTolerance: opts.bgTolerance ?? 44,
  });

  const doc = JSON.parse(fs.readFileSync(path.join(TEMPLATES_DIR, TEMPLATE_FILES[pack]), 'utf8'));
  doc.nm = `MascotForge_PathA_${pack}`;

  const bodyRamp = deriveOklchRamp(traced.dominantHex);

  // Extract canonical body keyframes before replacing generic body layers
  const bodyLayer = doc.layers.find((l: any) =>
    l.nm === 'MochiBodyFill' ||
    l.nm === 'WuggiBodyFill' ||
    l.nm === 'WuggiCanonicalSoftBody' ||
    l.nm === 'NormalPeriwinkleWuggiBody',
  );
  const bodyGrp =
    bodyLayer?.shapes?.find((g: any) => /^(Base|BodyBase|BodyFill|B|Pass2Fill)$/i.test(g.nm ?? '')) ??
    bodyLayer?.shapes?.[bodyLayer.shapes.length - 1];
  const bodyShItem = bodyGrp?.it?.find((i: any) => {
    if (i.ty !== 'sh') return false;
    const s0 = i.ks?.a === 1 ? i.ks.k?.[0]?.s?.[0] : i.ks?.k;
    return s0?.v?.length === 8;
  });
  const srcBodyKs = bodyShItem?.ks ? JSON.parse(JSON.stringify(bodyShItem.ks)) : null;
  const rawKfs: Array<{ t: number; s: BezierShape; i?: any; o?: any; h?: number }> =
    srcBodyKs?.a === 1 ? srcBodyKs.k : [{ t: 0, s: [srcBodyKs?.k] }];

  // Build keyframe-deforming multi-color vector groups (strict Skottie front-to-back: top detail first, base last!)
  const tr = { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } };
  const buildDeformingKs = (relShape: BezierShape) => ({
    a: 1,
    k: rawKfs.map((kf) => {
      const dome = Array.isArray(kf.s) ? kf.s[0] : kf.s;
      const next: Record<string, unknown> = { t: kf.t, s: [deformRelativeShape(relShape, dome)] };
      if (kf.h) next.h = 1;
      if (kf.i) next.i = kf.i;
      if (kf.o) next.o = kf.o;
      return next;
    }),
  });

  // Reverse interior layers so smallest highlights/accents render on TOP, outer base fill at BOTTOM, and thick hue-matched outline behind!
  const multiColorShapes: unknown[] = [];
  for (let idx = traced.layers.length - 1; idx >= 0; idx--) {
    const lyr = traced.layers[idx];
    const fillRgba: RGBA = hexToRgba(lyr.fillHex, 1);
    const items: unknown[] = [
      { ty: 'sh', d: 1, ks: buildDeformingKs(lyr.shape), nm: 'Path' },
      ...(idx === 0
        ? [{ ty: 'st', c: { a: 0, k: bodyRamp.edge }, o: { a: 0, k: 100 }, w: { a: 0, k: 4.4 }, lc: 2, lj: 2, ml: 4, bm: 0, nm: 'OuterStroke' }]
        : []),
      { ty: 'fl', c: { a: 0, k: fillRgba }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'Fill' },
      tr,
    ];
    multiColorShapes.push({ ty: 'gr', nm: `TracedLayer_${idx}`, it: items });
  }

  // Replace canonical body silhouette layers with our multi-color traced body!
  const hideGenericBody = new Set([
    'MochiBodyOutline', 'MochiBellyShade', 'MochiLitPatch', 'MochiGloss',
    'CrownTuftSeamlessFill', 'CrownTuftUnionOutline',
    'WuggiUnionOutline', 'WuggiBellyShade', 'WuggiLitPatch', 'WuggiGloss',
    'InnerTuckedWings',
  ]);
  for (const l of doc.layers) {
    if (l === bodyLayer) {
      l.shapes = multiColorShapes;
      continue;
    }
    if (hideGenericBody.has(l.nm ?? '')) {
      l.ks.o = { a: 0, k: 0 };
      continue;
    }
    // Center FaceRigAnchor cleanly on the traced object's visual center — OR hide if user wants pure artwork!
    if (l.nm === 'FaceRigAnchor' || l.nm === 'FacePivot') {
      const targetFaceY = 196 + traced.faceCenterRelY;
      const dy = r2(targetFaceY - 152);
      if (l.ks.p.a === 0 && Array.isArray(l.ks.p.k)) {
        l.ks.p.k = [l.ks.p.k[0], r2(l.ks.p.k[1] + dy), 0];
      } else if (l.ks.p.a === 1 && Array.isArray(l.ks.p.k)) {
        for (const kf of l.ks.p.k) {
          if (Array.isArray(kf.s)) kf.s = [kf.s[0], r2(kf.s[1] + dy), 0];
        }
      }
      if (!mountWuggiFace) {
        l.ks.o = { a: 0, k: 0 };
      }
    }
    // Hide Beak/Face children if mountWuggiFace is false
    if (!mountWuggiFace && (l.parent === 40 || l.parent === 6)) {
      l.ks.o = { a: 0, k: 0 };
    }
  }

  // Build crisp standalone SVG preview string (for side-by-side Studio preview!)
  const svgPaths = traced.layers
    .map((l, idx) =>
      `<path d="${l.svgPathD}" fill="${l.fillHex}" ${idx === 0 ? `stroke="${bodyRamp.hex.edge}" stroke-width="3.6"` : ''} stroke-linejoin="round" />`,
    )
    .join('');
  const svgPreview = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-85 -150 170 165">${svgPaths}</svg>`;

  return {
    engine: 'path_a_multicolor_trace',
    pack,
    mountWuggiFace,
    layerCount: traced.layers.length,
    dominantHex: traced.dominantHex,
    layers: traced.layers,
    svgPreview,
    lottie: doc,
  };
}
