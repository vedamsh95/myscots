/**
 * Seamless Double-Pass Union Species Crowns, Animated Mouths & Blob Finishes (`speciesCrowns.ts`)
 *
 *   • 7 Seamless Species: `cat_blob`, `bunny_blob`, `sprout_blob`, `bear_blob`, `fox_blob`, `dino_blob`, `mochi_chick`
 *   • 3 Blob Render Finishes:
 *       - `storybook_gouache` (hue-matched outlines, jelly gloss, Wuggi-Glass eyes)
 *       - `zero_outline_flat` (0px outlines, crisp editorial color blocking)
 *       - `retro_pie_ink`     (#1B1626 vintage ink contours + 1930s pie-cut Pac-Man eyes!)
 */

import type { BlobFinishId, BlobSpeciesId } from '../../dna/characterDna';
import type { GouacheRamp, RGBA } from '../../dna/oklchPalette';
import { buildOval, cleanShape, type BezierShape, type Vec2 } from '../../engine/bezierMath';
import type { CrownAnchorFrame } from './bodyArchetypes';

export const RETRO_INK_RGBA: RGBA = [0.106, 0.086, 0.149, 1];

function buildPointedEar(
  ax: number,
  ay: number,
  dir: -1 | 1,
  sx: number,
  sy: number,
  tilt: number,
  tall: number,
  wide: number,
): BezierShape {
  const rad = tilt + dir * 0.34;
  const cs = Math.cos(rad), sn = Math.sin(rad);
  const pt = (lx: number, ly: number): Vec2 => [ax + lx * sx * cs - ly * sy * sn, ay + lx * sx * sn + ly * sy * cs];
  const vt = (lx: number, ly: number): Vec2 => [lx * sx * cs - ly * sy * sn, lx * sx * sn + ly * sy * cs];
  return {
    c: true,
    v: [pt(-wide, 6), pt(0, -tall), pt(wide, 6)],
    i: [vt(-wide * 0.4, 2), vt(-wide * 0.55, tall * 0.35), vt(wide * 0.4, -tall * 0.3)],
    o: [vt(-wide * 0.4, -tall * 0.3), vt(wide * 0.55, tall * 0.35), vt(wide * 0.4, 2)],
  };
}

export function buildSpeciesCrownParts(species: BlobSpeciesId, cf: CrownAnchorFrame): {
  unionBodyParts: BezierShape[];
  accentParts: BezierShape[];
  accentOutlines?: BezierShape[];
} {
  const { cx, cy, lx, ly, rx, ry, scaleX: sx, scaleY: sy, tiltRad: tilt } = cf;

  if (species === 'cat_blob') {
    return {
      unionBodyParts: [
        buildPointedEar(lx, ly, -1, sx, sy, tilt, 28, 15.5),
        buildPointedEar(rx, ry, 1, sx, sy, tilt, 28, 15.5),
      ],
      accentParts: [
        buildPointedEar(lx + 1.5 * sx, ly - 1.5 * sy, -1, sx * 0.56, sy * 0.58, tilt, 23, 12.2),
        buildPointedEar(rx - 1.5 * sx, ry - 1.5 * sy, 1, sx * 0.56, sy * 0.58, tilt, 23, 12.2),
      ],
    };
  }

  if (species === 'fox_blob') {
    return {
      unionBodyParts: [
        buildPointedEar(lx - 2 * sx, ly + 1 * sy, -1, sx, sy, tilt, 35, 16.0),
        buildPointedEar(rx + 2 * sx, ry + 1 * sy, 1, sx, sy, tilt, 35, 16.0),
      ],
      accentParts: [
        buildPointedEar(lx + 0.5 * sx, ly - 1 * sy, -1, sx * 0.54, sy * 0.58, tilt, 28, 11.8),
        buildPointedEar(rx - 0.5 * sx, ry - 1 * sy, 1, sx * 0.54, sy * 0.58, tilt, 28, 11.8),
      ],
    };
  }

  if (species === 'bunny_blob') {
    const earL = buildOval(lx - 3.5 * sx, ly - 17.5 * sy, 10.2 * sx, 19.2 * sy, tilt - 0.18);
    const earR = buildOval(rx + 6.5 * sx, ry - 15.0 * sy, 10.2 * sx, 18.8 * sy, tilt + 0.34);
    const inL = buildOval(lx - 3.0 * sx, ly - 17.0 * sy, 5.0 * sx, 12.6 * sy, tilt - 0.18);
    const inR = buildOval(rx + 6.0 * sx, ry - 14.5 * sy, 5.0 * sx, 12.2 * sy, tilt + 0.34);
    return { unionBodyParts: [earL, earR], accentParts: [inL, inR] };
  }

  if (species === 'bear_blob') {
    const earL = buildOval(lx - 4 * sx, ly - 5 * sy, 15.0 * sx, 14.5 * sy, tilt);
    const earR = buildOval(rx + 4 * sx, ry - 5 * sy, 15.0 * sx, 14.5 * sy, tilt);
    const inL = buildOval(lx - 3.5 * sx, ly - 4.5 * sy, 7.8 * sx, 7.5 * sy, tilt);
    const inR = buildOval(rx + 3.5 * sx, ry - 4.5 * sy, 7.8 * sx, 7.5 * sy, tilt);
    return { unionBodyParts: [earL, earR], accentParts: [inL, inR] };
  }

  if (species === 'sprout_blob') {
    const leafL = buildOval(cx - 14 * sx, cy - 19 * sy, 14.2 * sx, 7.6 * sy, tilt - 0.45);
    const leafR = buildOval(cx + 14 * sx, cy - 21 * sy, 15.2 * sx, 8.0 * sy, tilt + 0.38);
    const stem: BezierShape = {
      c: true,
      v: [[cx - 2.6 * sx, cy + 2], [cx + 2.6 * sx, cy + 2], [cx + 2.2 * sx, cy - 16 * sy], [cx - 2.2 * sx, cy - 16 * sy]],
      i: [[0, 0], [0, 0], [0, 4], [0, -4]],
      o: [[0, -4], [0, 4], [0, 0], [0, 0]],
    };
    return { unionBodyParts: [], accentParts: [stem, leafL, leafR], accentOutlines: [stem, leafL, leafR] };
  }

  if (species === 'dino_blob') {
    const p1 = buildOval(cx - 17 * sx, cy - 3 * sy, 9.2 * sx, 12.0 * sy, tilt - 0.48);
    const p2 = buildOval(cx, cy - 11.5 * sy, 10.2 * sx, 14.0 * sy, tilt);
    const p3 = buildOval(cx + 17 * sx, cy - 3 * sy, 9.2 * sx, 12.0 * sy, tilt + 0.48);
    return { unionBodyParts: [], accentParts: [p1, p2, p3], accentOutlines: [p1, p2, p3] };
  }

  return { unionBodyParts: [], accentParts: [] };
}

/* ── Animated Species Mouths ───────────────────────────────────────────── */

function buildCatSmilePath(openAmt: number, smirkAmt: number): BezierShape {
  const y0 = 6.0 - smirkAmt * 1.2;
  const dip = 10.2 + openAmt * 2.2;
  return {
    c: false,
    v: [[-10.2, y0 + 1.5], [-5.2, dip], [0, y0 + 0.8], [5.2, dip - smirkAmt * 1.4], [10.2, y0 + 1.2 - smirkAmt * 2.0]],
    i: [[0, 0], [-2.8, 0], [-1.8, 1.8], [-2.8, 0], [-1.8, 2.2]],
    o: [[1.8, 2.2], [2.8, 0], [1.8, 1.8], [2.8, 0], [0, 0]],
  };
}

function buildHappyGrinPath(openAmt: number, smirkAmt: number): BezierShape {
  const y = 7.0;
  const dip = 11.4 + openAmt * 2.5;
  return {
    c: false,
    v: [[-9.2, y + smirkAmt * 1.2], [0, dip], [9.2, y - smirkAmt * 2.2]],
    i: [[0, 0], [-4.8, 0], [-2.2, 2.2]],
    o: [[2.2, 2.2], [4.8, 0], [0, 0]],
  };
}

export function buildSpeciesMouthLayerShapes(
  species: BlobSpeciesId,
  beakLayer: any,
  bodyRamp: GouacheRamp,
  accentRamp: GouacheRamp,
  finish: BlobFinishId,
) {
  const upperGrp = beakLayer.shapes?.find((g: any) => g.nm === 'BeakUpper') ?? beakLayer.shapes?.[0];
  const upperKs = upperGrp?.it?.find((i: any) => i.ty === 'sh')?.ks;
  const kfs: Array<{ t: number; s: BezierShape; i?: any; o?: any; h?: number }> =
    upperKs?.a === 1 ? upperKs.k : [{ t: 0, s: [upperKs?.k] }];

  const extractMetrics = (sh: BezierShape | undefined) => {
    if (!sh || !sh.v || sh.v.length < 4) return { openAmt: 0, smirkAmt: 0 };
    const openAmt = Math.max(0, Math.min(1, (-2.5 - sh.v[0][1]) / 5.2));
    const smirkAmt = Math.max(-0.5, Math.min(1, (sh.v[3][1] - sh.v[1][1]) / 4.2));
    return { openAmt, smirkAmt };
  };

  const mapShapeKfs = (fn: (openAmt: number, smirkAmt: number) => BezierShape) => ({
    a: 1,
    k: kfs.map((kf) => {
      const sh = Array.isArray(kf.s) ? kf.s[0] : kf.s;
      const { openAmt, smirkAmt } = extractMetrics(sh);
      const next: Record<string, unknown> = { t: kf.t, s: [cleanShape(fn(openAmt, smirkAmt))] };
      if (kf.h) next.h = 1;
      if (kf.i) next.i = kf.i;
      if (kf.o) next.o = kf.o;
      return next;
    }),
  });

  const noseCol: RGBA =
    finish === 'retro_pie_ink'
      ? RETRO_INK_RGBA
      : species === 'bear_blob' || species === 'fox_blob'
        ? [0.18, 0.14, 0.22, 1]
        : [0.95, 0.45, 0.56, 1];
  const lineCol: RGBA = finish === 'retro_pie_ink' ? RETRO_INK_RGBA : bodyRamp.edge;
  const tr = { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } };
  const mkStrokeGrp = (nm: string, ks: unknown, c: RGBA, w: number) => ({
    ty: 'gr',
    nm,
    it: [
      { ty: 'sh', d: 1, ks, nm: 'Path' },
      { ty: 'st', c: { a: 0, k: c }, o: { a: 0, k: 100 }, w: { a: 0, k: w }, lc: 2, lj: 2, ml: 4, bm: 0, nm: 'Stroke' },
      tr,
    ],
  });
  const mkFillGrp = (nm: string, shape: BezierShape, c: RGBA, strokeC?: RGBA, sw = 0) => ({
    ty: 'gr',
    nm,
    it: [
      { ty: 'sh', d: 1, ks: { a: 0, k: cleanShape(shape) }, nm: 'Path' },
      ...(sw > 0 && strokeC
        ? [{ ty: 'st', c: { a: 0, k: strokeC }, o: { a: 0, k: 100 }, w: { a: 0, k: sw }, lc: 2, lj: 2, ml: 4, bm: 0, nm: 'Stroke' }]
        : []),
      { ty: 'fl', c: { a: 0, k: c }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'Fill' },
      tr,
    ],
  });

  const out: unknown[] = [];

  if (species === 'cat_blob' || species === 'fox_blob') {
    const wPaths: BezierShape[] = [
      { c: false, v: [[-27, 3], [-40, 0.5]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] },
      { c: false, v: [[-27, 8], [-39, 10]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] },
      { c: false, v: [[27, 3], [40, 0.5]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] },
      { c: false, v: [[27, 8], [39, 10]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] },
    ];
    out.push({
      ty: 'gr',
      nm: 'Whiskers',
      it: [
        ...wPaths.map((wp, idx) => ({ ty: 'sh', d: 1, ks: { a: 0, k: cleanShape(wp) }, nm: `W${idx}` })),
        { ty: 'st', c: { a: 0, k: lineCol }, o: { a: 0, k: 84 }, w: { a: 0, k: 2.2 }, lc: 2, lj: 2, ml: 4, bm: 0, nm: 'Stroke' },
        tr,
      ],
    });
  }

  if (species === 'cat_blob' || species === 'bunny_blob' || species === 'bear_blob' || species === 'fox_blob') {
    out.push(mkFillGrp('Nose', buildOval(0, 2.2, species === 'bear_blob' ? 5.2 : 3.8, species === 'bear_blob' ? 3.8 : 2.8), noseCol));
  }

  if (species === 'sprout_blob' || species === 'dino_blob') {
    out.push(mkStrokeGrp('SmileLine', mapShapeKfs(buildHappyGrinPath), lineCol, 3.0));
  } else {
    out.push(mkStrokeGrp('CatSmile', mapShapeKfs(buildCatSmilePath), lineCol, 2.8));
  }

  if (species === 'bear_blob') {
    out.push(
      mkFillGrp(
        'BearMuzzle',
        buildOval(0, 7.2, 14.5, 10.2),
        accentRamp.base,
        finish === 'zero_outline_flat' ? undefined : lineCol,
        finish === 'zero_outline_flat' ? 0 : 1.8,
      ),
    );
  }

  return out;
}

/* ── Blob Render Finish Transformer (`zero_outline_flat`, `retro_pie_ink`) ─ */

function buildPieCutWedge(cx: number, cy: number, r: number): BezierShape {
  return cleanShape({
    c: true,
    v: [[cx, cy], [cx + r * 0.95, cy - r * 0.65], [cx + r * 1.05, cy + r * 0.15]],
    i: [[0, 0], [0, 0], [0, 0]],
    o: [[0, 0], [0, 0], [0, 0]],
  });
}

export function applyBlobFinish(doc: any, finish: BlobFinishId, bodyRamp: GouacheRamp) {
  if (finish === 'storybook_gouache') return;

  const skipElemental = /(Burning|Stormfire|Hyper|Ice|SuperSaiyan|Disco|Confetti|Sparkle|Heart|Sweat|Anger|Film)/i;

  if (finish === 'zero_outline_flat') {
    for (const layer of doc.layers) {
      if (skipElemental.test(layer.nm ?? '')) continue;
      // Hide pure union-outline silhouette layers completely!
      if (/^(MochiBodyOutline|WuggiUnionOutline|CrownTuftUnionOutline|SpeciesCrown_Pass1Out)$/i.test(layer.nm ?? '')) {
        layer.ks.o = { a: 0, k: 0 };
        continue;
      }
      // Strip outline strokes inside combined body/wing/crown layers (but preserve face line art like eyes/brows/mouths!)
      if (/(Body|Wing|Crown|Tuft)/i.test(layer.nm ?? '')) {
        for (const g of layer.shapes ?? []) {
          if (!Array.isArray(g.it)) continue;
          if (/Outline|UnionOut/i.test(g.nm ?? '')) {
            g.it = g.it.filter((it: any) => it.ty !== 'st');
          } else {
            for (const it of g.it) {
              if (it.ty === 'st') it.o = { a: 0, k: 0 };
            }
          }
        }
      }
      // Tone down soft jelly gloss for crisp flat editorial polish
      if (/Gloss/i.test(layer.nm ?? '')) {
        layer.ks.o = { a: 0, k: 22 };
      }
    }
    return;
  }

  // `retro_pie_ink` — Bold #1B1626 vintage ink contours + 1930s Pac-Man pie-cut eyes!
  if (finish === 'retro_pie_ink') {
    const tr = { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } };
    for (const layer of doc.layers) {
      if (skipElemental.test(layer.nm ?? '')) continue;
      // Hide soft gloss & lit patch for authentic vintage flat ink cel look
      if (/Gloss|LitPatch/i.test(layer.nm ?? '')) {
        layer.ks.o = { a: 0, k: 0 };
        continue;
      }
      // Deepen all strokes to crisp #1B1626 vintage ink
      const walkInk = (node: any) => {
        if (!node || typeof node !== 'object') return;
        if (node.ty === 'st' && node.c?.a === 0) {
          node.c.k = [...RETRO_INK_RGBA];
          if (node.w?.a === 0 && typeof node.w.k === 'number') {
            node.w.k = Math.min(9.5, node.w.k + 0.8);
          }
        }
        if (Array.isArray(node)) node.forEach(walkInk);
        else Object.values(node).forEach(walkInk);
      };
      walkInk(layer.shapes);

      // Convert Wuggi-Glass eyes into iconic 1930s black pie-cut Pac-Man eyes!
      if (layer.nm === 'WuggiGlassEyeL' || layer.nm === 'WuggiGlassEyeR') {
        const cx = layer.nm === 'WuggiGlassEyeL' ? -24 : 24;
        const cy = -8;
        layer.shapes = [
          {
            ty: 'gr',
            nm: 'PieWedge',
            it: [
              { ty: 'sh', d: 1, ks: { a: 0, k: buildPieCutWedge(cx, cy - 1, 12) }, nm: 'Path' },
              { ty: 'fl', c: { a: 0, k: bodyRamp.base }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'Fill' },
              tr,
            ],
          },
          {
            ty: 'gr',
            nm: 'PieIris',
            it: [
              { ty: 'sh', d: 1, ks: { a: 0, k: cleanShape(buildOval(cx, cy, 9.8, 14.5)) }, nm: 'Path' },
              { ty: 'fl', c: { a: 0, k: RETRO_INK_RGBA }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'Fill' },
              tr,
            ],
          },
        ];
      } else if (layer.nm === 'WuggiGlassEyes' || layer.nm === 'WuggiGlassEyes3D' || layer.nm === 'GlassEyes') {
        layer.shapes = [
          {
            ty: 'gr',
            nm: 'PieWedges',
            it: [
              { ty: 'sh', d: 1, ks: { a: 0, k: buildPieCutWedge(-24, -9, 11.5) }, nm: 'WL' },
              { ty: 'sh', d: 1, ks: { a: 0, k: buildPieCutWedge(24, -9, 11.5) }, nm: 'WR' },
              { ty: 'fl', c: { a: 0, k: bodyRamp.base }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'Fill' },
              tr,
            ],
          },
          {
            ty: 'gr',
            nm: 'PieIrises',
            it: [
              { ty: 'sh', d: 1, ks: { a: 0, k: cleanShape(buildOval(-24, -8, 9.6, 14.2)) }, nm: 'IL' },
              { ty: 'sh', d: 1, ks: { a: 0, k: cleanShape(buildOval(24, -8, 9.6, 14.2)) }, nm: 'IR' },
              { ty: 'fl', c: { a: 0, k: RETRO_INK_RGBA }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'Fill' },
              tr,
            ],
          },
        ];
      }
    }
  }
}
