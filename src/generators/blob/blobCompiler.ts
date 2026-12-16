/**
 * Multi-Body Wuggi-Grade Blob Mascot Compiler (`blobCompiler.ts`)
 *
 * 100% standalone compiler (reads ONLY from `character-mascots/templates/`).
 * Compiles ANY `CharacterDNA` (5 Body Archetypes × 7 Seamless Species × 3 Render Finishes)
 * across ALL 4 Wuggi-grade animation packs (42 total states + 5 Streak Evolution Films):
 *
 *   • `core`    (18 states, 1860f): 13 Wuggi-Glass Expressions + 5 Acrobatics
 *   • `physics` ( 8 states,  860f): Cheek Pull, Jelly Jiggle, Balloon Puff, Yes/No, Shy Squish, Suction Jump, Melt
 *   • `streaks` (11 states, 1135f): 6 Elemental Streak Tiers (0d→100d) + Evolution Burst + 4 Party FX
 *   • `evolve`  ( 5 films,   900f): All 5 Causal 3.0s Streak Evolution Films (0→3d .. 30→100d)
 */

import fs from 'fs';
import path from 'path';
import {
  normalizeCharacterDna,
  type BlobArchetypeId,
  type BlobPackId,
  type CharacterDNA,
} from '../../dna/characterDna';
import { deriveOklchRamp, hexToRgba, type GouacheRamp, type RGBA } from '../../dna/oklchPalette';
import { cleanShape, r2, type BezierShape, type Vec2 } from '../../engine/bezierMath';
import {
  ARCHETYPE_PLACEMENT,
  buildArchetypeBellyShade,
  buildArchetypeBodyShape,
  extractCrownFrameForArchetype,
  remapAccentPatchForArchetype,
} from './bodyArchetypes';
import {
  applyBlobFinish,
  buildSpeciesCrownParts,
  buildSpeciesMouthLayerShapes,
} from './speciesCrowns';

const TEMPLATES_DIR = path.resolve(path.dirname(__filename), '../../../templates');

const TEMPLATE_FILES: Record<BlobPackId, string> = {
  core: 'blob-core-18.json',
  physics: 'blob-physics-8.json',
  streaks: 'blob-streaks-11.json',
  evolve: 'blob-evolve-5.json',
};

/* ── Canonical Wuggi Source Color Signatures (for Exact OKLCH Remap) ───── */

const SRC_COLORS = {
  bodyBase: [0.525, 0.616, 0.949],
  bodyShade: [0.431, 0.522, 0.871],
  bodyLit: [0.643, 0.714, 0.98],
  bodyEdge: [0.353, 0.427, 0.733],
  gloss: [0.898, 0.929, 1],
  shadow: [0.486, 0.361, 0.882],
  browSoft: [0.282, 0.349, 0.651],
  lash: [0.29, 0.353, 0.651],
  eyeHalo: [0.29, 0.353, 0.667],
  foot: [0.294, 0.357, 0.62],
  irisGlow: [0.549, 0.486, 1],
  cheek: [0.961, 0.557, 0.588],
  cheekHatch: [0.925, 0.424, 0.471],
} as const;

function colorClose(c: number[], target: readonly [number, number, number]): boolean {
  return (
    Math.abs(c[0] - target[0]) < 0.015 &&
    Math.abs(c[1] - target[1]) < 0.015 &&
    Math.abs(c[2] - target[2]) < 0.015
  );
}

function remapDocPalette(
  doc: any,
  bodyRamp: GouacheRamp,
  cheekRamp: GouacheRamp,
  irisGlow: RGBA,
) {
  const skipLayerRegex = /(Burning|Stormfire|Hyper|Ice|SuperSaiyan|Disco|Confetti|Sparkle|Heart|Sweat|Anger)/i;

  function walkItems(node: any) {
    if (!node || typeof node !== 'object') return;
    if ((node.ty === 'fl' || node.ty === 'st') && node.c && node.c.a === 0 && Array.isArray(node.c.k)) {
      const k: number[] = node.c.k;
      const a = k[3] ?? 1;
      const set = (rgba: RGBA) => {
        node.c.k = [rgba[0], rgba[1], rgba[2], a];
      };
      if (colorClose(k, SRC_COLORS.bodyBase)) set(bodyRamp.base);
      else if (colorClose(k, SRC_COLORS.bodyShade)) set(bodyRamp.shade);
      else if (colorClose(k, SRC_COLORS.bodyLit)) set(bodyRamp.lit);
      else if (colorClose(k, SRC_COLORS.bodyEdge)) set(bodyRamp.edge);
      else if (colorClose(k, SRC_COLORS.gloss)) set(bodyRamp.gloss);
      else if (colorClose(k, SRC_COLORS.shadow)) set(bodyRamp.edge);
      else if (
        colorClose(k, SRC_COLORS.browSoft) ||
        colorClose(k, SRC_COLORS.lash) ||
        colorClose(k, SRC_COLORS.eyeHalo) ||
        colorClose(k, SRC_COLORS.foot)
      ) {
        set(bodyRamp.edge);
      } else if (colorClose(k, SRC_COLORS.irisGlow)) set(irisGlow);
      else if (colorClose(k, SRC_COLORS.cheek)) set(cheekRamp.base);
      else if (colorClose(k, SRC_COLORS.cheekHatch)) set(cheekRamp.shade);
    }
    if (Array.isArray(node)) {
      for (const item of node) walkItems(item);
    } else {
      for (const val of Object.values(node)) walkItems(val);
    }
  }

  for (const layer of doc.layers) {
    if (skipLayerRegex.test(layer.nm ?? '')) continue;
    walkItems(layer.shapes);
  }
}

/* ── Keyframe Evaluation & Remapping Utilities ─────────────────────────── */

function evalShapeAt(prop: any, t: number): BezierShape | null {
  if (!prop) return null;
  if (prop.a === 0) return prop.k;
  const kfs: any[] = prop.k;
  if (!kfs || kfs.length === 0) return null;
  if (t <= kfs[0].t) return Array.isArray(kfs[0].s) ? kfs[0].s[0] : kfs[0].s;
  const last = kfs[kfs.length - 1];
  if (t >= last.t) return Array.isArray(last.s) ? last.s[0] : last.s;
  for (let i = 0; i < kfs.length - 1; i++) {
    const k0 = kfs[i], k1 = kfs[i + 1];
    if (t >= k0.t && t < k1.t) {
      const a = Array.isArray(k0.s) ? k0.s[0] : k0.s;
      if (k0.h === 1 || t === k0.t) return a;
      const b = Array.isArray(k1.s) ? k1.s[0] : k1.s;
      if (!a || !b || !a.v || !b.v || a.v.length !== b.v.length) return a;
      const u = (t - k0.t) / Math.max(1e-6, k1.t - k0.t);
      const l2 = (p: Vec2, q: Vec2): Vec2 => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
      return {
        c: a.c,
        v: a.v.map((p: Vec2, idx: number) => l2(p, b.v[idx])),
        i: a.i.map((p: Vec2, idx: number) => l2(p, b.i[idx])),
        o: a.o.map((p: Vec2, idx: number) => l2(p, b.o[idx])),
      };
    }
  }
  return Array.isArray(last.s) ? last.s[0] : last.s;
}

function mapAnimatedShape(
  ks: any,
  transform: (sh: BezierShape, t: number) => BezierShape,
) {
  if (!ks) return;
  if (ks.a === 0 && ks.k?.v) {
    ks.k = transform(ks.k, 0);
  } else if (ks.a === 1 && Array.isArray(ks.k)) {
    for (const kf of ks.k) {
      if (Array.isArray(kf.s) && kf.s[0]?.v) {
        kf.s[0] = transform(kf.s[0], kf.t ?? 0);
      } else if (kf.s?.v) {
        kf.s = transform(kf.s, kf.t ?? 0);
      }
    }
  }
}

function offsetAnimatedPos(ksProp: any, dx: number, dy: number) {
  if (!ksProp) return;
  if (ksProp.a === 0 && Array.isArray(ksProp.k)) {
    ksProp.k = [r2(ksProp.k[0] + dx), r2(ksProp.k[1] + dy), ksProp.k[2] ?? 0];
  } else if (ksProp.a === 1 && Array.isArray(ksProp.k)) {
    for (const kf of ksProp.k) {
      if (Array.isArray(kf.s)) {
        kf.s = [r2(kf.s[0] + dx), r2(kf.s[1] + dy), kf.s[2] ?? 0];
      }
    }
  }
}

function scaleAnimatedScale(ksProp: any, multX: number, multY: number) {
  if (!ksProp) return;
  if (ksProp.a === 0 && Array.isArray(ksProp.k)) {
    ksProp.k = [r2(ksProp.k[0] * multX), r2(ksProp.k[1] * multY), ksProp.k[2] ?? 100];
  } else if (ksProp.a === 1 && Array.isArray(ksProp.k)) {
    for (const kf of ksProp.k) {
      if (Array.isArray(kf.s)) {
        kf.s = [r2(kf.s[0] * multX), r2(kf.s[1] * multY), kf.s[2] ?? 100];
      }
    }
  }
}

function scaleAnimatedOpacity(ksProp: any, mult: number) {
  if (!ksProp || mult === 1) return;
  if (ksProp.a === 0 && typeof ksProp.k === 'number') {
    ksProp.k = r2(ksProp.k * mult);
  } else if (ksProp.a === 1 && Array.isArray(ksProp.k)) {
    for (const kf of ksProp.k) {
      if (Array.isArray(kf.s)) kf.s = [r2(kf.s[0] * mult)];
      else if (typeof kf.s === 'number') kf.s = r2(kf.s * mult);
    }
  }
}

/* ── Apply Multi-Body Archetype Deformation Across ALL 4 Templates ─────── */

function applyBodyArchetypeDeformation(
  doc: any,
  archetype: BlobArchetypeId,
  srcBodyKsClone: any,
  keepChickTuft: boolean,
) {
  if (archetype === 'mochi_dome') return;

  const placement = ARCHETYPE_PLACEMENT[archetype];
  const domeAt = (t: number): BezierShape =>
    evalShapeAt(srcBodyKsClone, t) ?? {
      c: true,
      v: [[121, 97], [168, 123], [194, 170], [175, 193], [120, 196], [64, 193], [45, 169], [73, 122]],
      i: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
      o: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
    };

  // 1. Deform FaceRigAnchor / FacePivot
  const faceLayer = doc.layers.find((l: any) => l.nm === 'FaceRigAnchor' || l.nm === 'FacePivot');
  if (faceLayer) {
    offsetAnimatedPos(faceLayer.ks.p, 0, placement.faceOffsetY);
    scaleAnimatedScale(faceLayer.ks.s, placement.faceScale, placement.faceScale);
  }

  // 2. Deform InnerTuckedWings (tuck neatly inside narrower/taller/floating bodies!)
  const wingsLayer = doc.layers.find((l: any) => l.nm === 'InnerTuckedWings');
  if (wingsLayer?.shapes) {
    for (const g of wingsLayer.shapes) {
      for (const it of g.it ?? []) {
        if (it.ty !== 'sh') continue;
        mapAnimatedShape(it.ks, (sh, t) => {
          const lift = archetype === 'floating_ghost' ? -Math.sin(t * 0.09) * 3.0 : 0;
          const mapP = ([x, y]: Vec2): Vec2 => [
            r2(120 + (x - 120) * placement.wingScaleX),
            r2(175 + (y - 175) * placement.wingScaleY + placement.wingOffsetY + lift),
          ];
          const mapV = ([x, y]: Vec2): Vec2 => [r2(x * placement.wingScaleX), r2(y * placement.wingScaleY)];
          return { c: sh.c, v: sh.v.map(mapP), i: sh.i.map(mapV), o: sh.o.map(mapV) };
        });
      }
    }
  }

  // 3. Adjust GroundShadow for Tall Bean / Floating Ghost (scale vertices around cx=120 so shadow stays dead-center!)
  const shadowLayer = doc.layers.find((l: any) => l.nm === 'GroundShadow');
  if (shadowLayer) {
    for (const g of shadowLayer.shapes ?? []) {
      for (const it of g.it ?? []) {
        if (it.ty !== 'sh') continue;
        mapAnimatedShape(it.ks, (sh) => ({
          c: sh.c,
          v: sh.v.map(([x, y]): Vec2 => [r2(120 + (x - 120) * placement.shadowScaleX), y]),
          i: sh.i.map(([x, y]): Vec2 => [r2(x * placement.shadowScaleX), y]),
          o: sh.o.map(([x, y]): Vec2 => [r2(x * placement.shadowScaleX), y]),
        }));
      }
    }
    scaleAnimatedOpacity(shadowLayer.ks.o, placement.shadowOpacityMult);
  }

  // 4. Deform EVERY canonical body silhouette, outline, belly shade, lit patch, and gloss!
  const bodyLayerNames = new Set([
    'MochiBodyFill',
    'MochiBodyOutline',
    'MochiBellyShade',
    'MochiLitPatch',
    'MochiGloss',
    'WuggiBodyFill',
    'WuggiUnionOutline',
    'WuggiBellyShade',
    'WuggiLitPatch',
    'WuggiGloss',
    'WuggiCanonicalSoftBody',
    'NormalPeriwinkleWuggiBody',
  ]);

  const crownShiftY =
    archetype === 'tall_bean'
      ? -34
      : archetype === 'floating_ghost'
        ? -30
        : archetype === 'plush_cube'
          ? -14
          : -10;

  for (const layer of doc.layers) {
    // If keeping Wuggi's cheeky tuft (`mochi_chick`), shift the tuft layer to perch on the new crown!
    if (keepChickTuft && (layer.nm === 'CrownTuftSeamlessFill' || layer.nm === 'CrownTuftUnionOutline')) {
      offsetAnimatedPos(layer.ks.p, 0, crownShiftY);
      continue;
    }

    if (!bodyLayerNames.has(layer.nm ?? '')) continue;

    for (const grp of layer.shapes ?? []) {
      const gName = String(grp.nm ?? '');
      for (const it of grp.it ?? []) {
        if (it.ty !== 'sh') continue;
        const sh0 = it.ks?.a === 1 ? it.ks.k?.[0]?.s?.[0] : it.ks?.k;
        const vLen = sh0?.v?.length ?? 0;

        // 3-vertex swoop path inside combined layers
        if (vLen === 3 && /Sw|Swoop|Pass1Outline|Pass2Fill/i.test(gName)) {
          if (keepChickTuft) {
            mapAnimatedShape(it.ks, (sh) => ({
              c: sh.c,
              v: sh.v.map(([x, y]): Vec2 => [x, r2(y + crownShiftY)]),
              i: sh.i,
              o: sh.o,
            }));
          }
          continue;
        }

        // Belly shade
        if (/BellyShade|^S$|^Shade$/i.test(gName) || /BellyShade/i.test(layer.nm ?? '')) {
          mapAnimatedShape(it.ks, (sh, t) => buildArchetypeBellyShade(archetype, sh, domeAt(t), t));
          continue;
        }

        // Lit patch or Gloss
        if (/Lit|Gloss|^L$|^G$/i.test(gName) || /LitPatch|Gloss/i.test(layer.nm ?? '')) {
          mapAnimatedShape(it.ks, (sh, t) => remapAccentPatchForArchetype(archetype, sh, domeAt(t), t));
          continue;
        }

        // Primary 8-vertex body silhouette (Fill or Outline)
        if (vLen === 8) {
          mapAnimatedShape(it.ks, (sh, t) => buildArchetypeBodyShape(archetype, sh, t));
        }
      }
    }
  }
}

/* ── Main Compiler ─────────────────────────────────────────────────────── */

export function compileBlobMascot(rawDna: Partial<CharacterDNA>, pack: BlobPackId = 'core') {
  const dna = normalizeCharacterDna(rawDna);
  const b = dna.blob;

  const tplPath = path.join(TEMPLATES_DIR, TEMPLATE_FILES[pack]);
  const doc = JSON.parse(fs.readFileSync(tplPath, 'utf8'));
  doc.nm = `MascotForge_${dna.id}_${b.archetype}_${b.species}_${b.finish}_${pack}`;

  const bodyRamp = deriveOklchRamp(b.bodyHex);
  const accentRamp = deriveOklchRamp(b.accentHex);
  const cheekRamp = deriveOklchRamp(b.cheekHex);
  const irisGlow = hexToRgba(b.irisGlowHex, 1);

  // 1. Remap ALL canonical Wuggi gouache colors via perceptually uniform OKLCH ramps
  remapDocPalette(doc, bodyRamp, cheekRamp, irisGlow);

  // 2. Snapshot canonical 8-vertex body keyframes BEFORE archetype deformation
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
  const srcBodyKsClone = bodyShItem?.ks ? JSON.parse(JSON.stringify(bodyShItem.ks)) : null;

  // 3. Apply Multi-Body Archetype Deformation (tall_bean / floating_ghost / plush_cube / fluffy_cloud / mochi_dome)
  if (srcBodyKsClone) {
    applyBodyArchetypeDeformation(doc, b.archetype, srcBodyKsClone, b.species === 'mochi_chick');
  }

  // 4. Replace Crown Tuft with Double-Pass Union Contour Species Ears/Sprout/Dino Plates
  if (b.species !== 'mochi_chick' && srcBodyKsClone) {
    const rawKfs: Array<{ t: number; s: BezierShape; i?: any; o?: any; h?: number }> =
      srcBodyKsClone.a === 1 ? srcBodyKsClone.k : [{ t: 0, s: [srcBodyKsClone.k] }];

    const cfAtKf = rawKfs.map((kf) => {
      const sh = Array.isArray(kf.s) ? kf.s[0] : kf.s;
      const cf = extractCrownFrameForArchetype(b.archetype, sh, kf.t ?? 0);
      return { kf, parts: buildSpeciesCrownParts(b.species, cf) };
    });

    const tr = { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } };
    const buildAnimGroup = (
      nm: string,
      partCount: number,
      pickShapes: (idx: number) => BezierShape[],
      paint: { fill?: RGBA; stroke?: RGBA; sw?: number },
    ) => {
      const outGroups: unknown[] = [];
      for (let pIdx = 0; pIdx < partCount; pIdx++) {
        const ks = {
          a: 1,
          k: cfAtKf.map(({ kf }, kfIdx) => {
            const sh = pickShapes(kfIdx)[pIdx];
            const next: Record<string, unknown> = { t: kf.t, s: [cleanShape(sh)] };
            if (kf.h) next.h = 1;
            if (kf.i) next.i = kf.i;
            if (kf.o) next.o = kf.o;
            return next;
          }),
        };
        const items: unknown[] = [{ ty: 'sh', d: 1, ks, nm: 'Path' }];
        if (paint.stroke && paint.sw) {
          items.push({ ty: 'st', c: { a: 0, k: paint.stroke }, o: { a: 0, k: 100 }, w: { a: 0, k: paint.sw }, lc: 2, lj: 2, ml: 4, bm: 0, nm: 'Stroke' });
        }
        if (paint.fill) {
          items.push({ ty: 'fl', c: { a: 0, k: paint.fill }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'Fill' });
        }
        items.push(tr);
        outGroups.push({ ty: 'gr', nm: `${nm}_${pIdx}`, it: items });
      }
      return outGroups;
    };

    const sample0 = cfAtKf[0].parts;
    const bodyCount = sample0.unionBodyParts.length;
    const accCount = sample0.accentParts.length;
    const hasAccOutline = Boolean(sample0.accentOutlines?.length);

    const pass1Shapes = [
      ...buildAnimGroup('EarUnionOut', bodyCount, (i) => cfAtKf[i].parts.unionBodyParts, { stroke: bodyRamp.edge, sw: 7.4 }),
      ...(hasAccOutline
        ? buildAnimGroup('AccUnionOut', accCount, (i) => cfAtKf[i].parts.accentParts, { stroke: accentRamp.edge, sw: 6.8 })
        : []),
    ];
    const pass2Shapes = [
      ...buildAnimGroup('EarInnerAcc', accCount, (i) => cfAtKf[i].parts.accentParts, {
        fill: accentRamp.base,
        stroke: hasAccOutline ? accentRamp.edge : undefined,
        sw: hasAccOutline ? 2.4 : 0,
      }),
      ...buildAnimGroup('EarUnionFill', bodyCount, (i) => cfAtKf[i].parts.unionBodyParts, { fill: bodyRamp.base }),
    ];

    const fillLayer = doc.layers.find((l: any) => l.nm === 'CrownTuftSeamlessFill');
    const outLayer = doc.layers.find((l: any) => l.nm === 'CrownTuftUnionOutline');
    if (fillLayer && outLayer) {
      fillLayer.shapes = pass2Shapes;
      outLayer.shapes = pass1Shapes;
      fillLayer.ks.a = { a: 0, k: [0, 0, 0] };
      fillLayer.ks.p = { a: 0, k: [0, 0, 0] };
      fillLayer.ks.r = { a: 0, k: 0 };
      outLayer.ks.a = { a: 0, k: [0, 0, 0] };
      outLayer.ks.p = { a: 0, k: [0, 0, 0] };
      outLayer.ks.r = { a: 0, k: 0 };
      // Ensure CrownTuftSeamlessFill renders ABOVE MochiBodyFill so inner ear accents are NEVER clipped!
      const fillIdx = doc.layers.indexOf(fillLayer);
      const bodyFillIdx = doc.layers.findIndex((l: any) => l.nm === 'MochiBodyFill');
      if (bodyFillIdx >= 0 && fillIdx > bodyFillIdx) {
        doc.layers.splice(fillIdx, 1);
        doc.layers.splice(bodyFillIdx, 0, fillLayer);
      }
    } else {
      for (const l of doc.layers) {
        if (!l.shapes) continue;
        l.shapes = l.shapes.filter((g: any) => !/Tuft|Swoop|^SwF$|^SwO$|^SwE$/i.test(g.nm ?? ''));
        if (l.nm === 'NormalPeriwinkleWuggiBody' || l.nm === 'WuggiUnionOutline' || l.nm === 'WuggiBodyFill') {
          for (const g of l.shapes) {
            if (!Array.isArray(g.it)) continue;
            g.it = g.it.filter((item: any) => {
              if (item.ty !== 'sh') return true;
              const sh0 = item.ks?.a === 1 ? item.ks.k?.[0]?.s?.[0] : item.ks?.k;
              return !(sh0 && Array.isArray(sh0.v) && sh0.v.length === 3);
            });
          }
        }
      }
      const rootInd = doc.layers.find((l: any) => l.nm === 'BodyRootPivot')?.ind ?? 60;
      const bodyIdx = doc.layers.findIndex((l: any) => l === bodyLayer);
      const bodyOpa = bodyLayer.ks?.o ? JSON.parse(JSON.stringify(bodyLayer.ks.o)) : { a: 0, k: 100 };
      const makeCrownL = (ind: number, nm: string, shapes: unknown[]) => ({
        ddd: 0, ind, ty: 4, nm, sr: 1, ao: 0, ip: 0, op: doc.op, st: 0, bm: 0, parent: rootInd,
        ks: { o: JSON.parse(JSON.stringify(bodyOpa)), r: { a: 0, k: 0 }, p: { a: 0, k: [0, 0, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] } },
        shapes,
      });
      doc.layers.splice(bodyIdx + 1, 0, makeCrownL(311, 'SpeciesCrown_Pass1Out', pass1Shapes));
      doc.layers.splice(Math.max(0, bodyIdx), 0, makeCrownL(310, 'SpeciesCrown_Pass2Fill', pass2Shapes));
    }

    // Swap Golden Beak → Animated Species Mouth!
    const beakLayer = doc.layers.find((l: any) => l.nm === 'BeakRig' || l.nm === 'HingedBeak3D' || l.nm === 'BeakUpperRig');
    if (beakLayer) {
      beakLayer.shapes = buildSpeciesMouthLayerShapes(b.species, beakLayer, bodyRamp, accentRamp, b.finish);
      const beakLow = doc.layers.find((l: any) => l.nm === 'BeakLowerRig');
      if (beakLow) beakLow.ks.o = { a: 0, k: 0 };
      const beakOpen = doc.layers.find((l: any) => l.nm === 'BeakOpenMouth');
      if (beakOpen) beakOpen.ks.o = { a: 0, k: 0 };
    }
  }

  // 5. Optional Custom Traced Vector Prop / Buddy / Belly Badge (from `vectorTracer.ts`)!
  if (dna.customPropPath && dna.customPropPath.v.length >= 3) {
    const faceLayer = doc.layers.find((l: any) => l.nm === 'FaceRigAnchor' || l.nm === 'FacePivot');
    const faceInd = faceLayer?.ind;
    if (faceInd !== undefined) {
      const badgeFill = hexToRgba(dna.customPropPath.fillHex || b.accentHex, 1);
      const badgeEdge = deriveOklchRamp(dna.customPropPath.fillHex || b.accentHex).edge;
      const badgeShape = cleanShape({
        c: dna.customPropPath.c,
        v: dna.customPropPath.v,
        i: dna.customPropPath.i,
        o: dna.customPropPath.o,
      });
      const placement = dna.customPropPath.placement ?? 'floating_buddy';
      const userScale = Math.max(25, Math.min(130, dna.customPropPath.scale ?? 64));
      const pos: [number, number] =
        placement === 'belly'
          ? [0, 26]
          : placement === 'crown'
            ? [0, -56]
            : [64, -22]; // floating_buddy right beside the mascot!
      const tr = { ty: 'tr', p: { a: 0, k: pos }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [userScale, userScale] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } };
      const badgeLayer = {
        ddd: 0, ind: 318, ty: 4, nm: 'TracedCustomPropBadge', sr: 1, ao: 0, ip: 0, op: doc.op, st: 0, bm: 0, parent: faceInd,
        ks: { o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 0, k: [0, 0, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] } },
        shapes: [
          {
            ty: 'gr',
            nm: 'TracedProp',
            it: [
              { ty: 'sh', d: 1, ks: { a: 0, k: badgeShape }, nm: 'Path' },
              ...(b.finish !== 'zero_outline_flat'
                ? [{ ty: 'st', c: { a: 0, k: badgeEdge }, o: { a: 0, k: 100 }, w: { a: 0, k: 3.4 }, lc: 2, lj: 2, ml: 4, bm: 0, nm: 'Stroke' }]
                : []),
              { ty: 'fl', c: { a: 0, k: badgeFill }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'Fill' },
              tr,
            ],
          },
          {
            ty: 'gr',
            nm: 'TracedPropHalo',
            it: [
              { ty: 'sh', d: 1, ks: { a: 0, k: badgeShape }, nm: 'HaloPath' },
              { ty: 'st', c: { a: 0, k: [1, 1, 1, 0.92] }, o: { a: 0, k: 100 }, w: { a: 0, k: 8.5 }, lc: 2, lj: 2, ml: 4, bm: 0, nm: 'StickerBorder' },
              tr,
            ],
          },
        ],
      };
      // Place ABOVE Beak/Eyes/Body so the traced sticker prop is ALWAYS unmistakably visible!
      doc.layers.unshift(badgeLayer);
    }
  }

  // 6. Apply Blob Render Finish (`storybook_gouache` | `zero_outline_flat` | `retro_pie_ink`)
  applyBlobFinish(doc, b.finish, bodyRamp);

  return { doc, dna, pack };
}
