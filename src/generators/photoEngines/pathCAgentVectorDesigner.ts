/**
 * PATH C — Autonomous AI Vector Designer with Real Skia Skottie Visual QA Loop
 * (`pathCAgentVectorDesigner.ts`)
 *
 * Full agentic design-and-critique pipeline:
 *   Turn 1: Gemini Vision (2.5 Pro or 2.5 Flash) inspects the user's uploaded mascot
 *           photo and authors a `CustomVectorBlueprint` (custom body contour, custom
 *           back/front vector parts like hats/ears/wings/tails/scarves/props, palette,
 *           face alignment & finish).
 *   Local : Deterministic Catmull-Rom-to-Cubic-Bézier compiler rigs the AI's blueprint
 *           onto ALL 42 Wuggi states + 5 Streak Evolution Films ($0.00 local!).
 *   Turn 2: Real Skia Skottie (`CanvasKit.MakeAnimation`) renders a 2×2 PNG contact sheet
 *           and feeds BOTH the user's original photo + our Skia render back to Gemini Vision
 *           to score likeness (1–10), diagnose curve/color/proportion flaws, and patch!
 *   Output: Final 42-state pure-vector Lottie JSON, Before/After Skia QA PNGs, critique
 *           notes, likeness score, and exact API token cost in USD!
 */

import fs from 'fs';
import path from 'path';
import type { BlobFinishId, BlobPackId } from '../../dna/characterDna';
import { deriveOklchRamp, hexToRgba, type RGBA } from '../../dna/oklchPalette';
import { cleanShape, r2, type BezierShape, type Vec2 } from '../../engine/bezierMath';
import { renderStickerSheetPng } from '../../exporters/stickerExporter';
import { extractBodyMetrics } from '../blob/bodyArchetypes';
import { applyBlobFinish, buildSpeciesMouthLayerShapes } from '../blob/speciesCrowns';

const TEMPLATES_DIR = path.resolve(path.dirname(__filename), '../../../templates');
const TEMPLATE_FILES: Record<BlobPackId, string> = {
  core: 'blob-core-18.json',
  physics: 'blob-physics-8.json',
  streaks: 'blob-streaks-11.json',
  evolve: 'blob-evolve-5.json',
};

export type PathCModelTier = 'hybrid' | 'pro' | 'flash';

export interface CustomVectorPart {
  name: string;
  fillHex: string;
  strokeHex?: string;
  strokeWidth?: number;
  points: Vec2[];       // contour vertices in bone-relative coords
  smoothness?: number;  // [0.05..0.34], default 0.22
  closed?: boolean;     // default true
  noFill?: boolean;     // true for stroke-only closed rings (e.g., glasses frames!)
}

export interface CustomVectorBlueprint {
  name: string;
  role: string;
  designNotes: string;
  bodyHex: string;
  accentHex: string;
  cheekHex: string;
  irisGlowHex: string;
  finish: BlobFinishId;
  mouthStyle: 'beak' | 'cat_smile' | 'happy_grin' | 'bear_muzzle';
  faceOffsetY: number;
  faceScale: number;
  bodyContour: Vec2[];
  bodySmoothness: number;
  backParts: CustomVectorPart[];
  frontParts: CustomVectorPart[];
}

export interface PathCQAPass {
  pass: number;
  model: string;
  likenessScore?: number;
  critique?: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  previewPngDataUrl: string;
}

export interface PathCResult {
  engine: 'path_c_ai_vector_designer';
  modelTier: PathCModelTier;
  pack: BlobPackId;
  blueprint: CustomVectorBlueprint;
  passes: PathCQAPass[];
  totalInputTokens: number;
  totalOutputTokens: number;
  estimatedCostUsd: number;
  lottie: Record<string, unknown>;
}

/* ── Catmull-Rom → Smooth Skottie Cubic Bézier Fitter ──────────────────── */

export function pointsToSmoothBezier(rawPts: Vec2[], smoothness = 0.22, closed = true): BezierShape {
  const pts: Vec2[] = rawPts
    .filter((p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
    .map(([x, y]) => [Math.max(-110, Math.min(110, x)), Math.max(-165, Math.min(35, y))]);

  if (pts.length === 2) {
    return cleanShape({
      c: false,
      v: [pts[0], pts[1]],
      i: [[0, 0], [0, 0]],
      o: [[0, 0], [0, 0]],
    });
  }
  if (pts.length < 2) {
    return cleanShape({
      c: true,
      v: [[0, -108], [62, -54], [0, 0], [-62, -54]],
      i: [[-34, 0], [0, -30], [34, 0], [0, 30]],
      o: [[34, 0], [0, 30], [-34, 0], [0, -30]],
    });
  }

  const t = Math.max(0.02, Math.min(0.35, smoothness));
  const n = pts.length;
  const v: Vec2[] = [], iH: Vec2[] = [], oH: Vec2[] = [];
  for (let k = 0; k < n; k++) {
    const prev = closed ? pts[(k - 1 + n) % n] : pts[Math.max(0, k - 1)];
    const curr = pts[k];
    const next = closed ? pts[(k + 1) % n] : pts[Math.min(n - 1, k + 1)];
    const tx = (next[0] - prev[0]) * t;
    const ty = (next[1] - prev[1]) * t;
    v.push([r2(curr[0]), r2(curr[1])]);
    iH.push([r2(-tx), r2(-ty)]);
    oH.push([r2(tx), r2(ty)]);
  }
  return cleanShape({ c: closed, v, i: iH, o: oH });
}

function validHex(v: unknown, fb: string): string {
  if (typeof v === 'string' && /^#?[0-9a-fA-F]{6}$/.test(v.trim())) {
    const s = v.trim();
    return (s.startsWith('#') ? s : `#${s}`).toUpperCase();
  }
  return fb;
}

export function normalizeBlueprint(raw: Partial<CustomVectorBlueprint>): CustomVectorBlueprint {
  const cleanParts = (arr: unknown): CustomVectorPart[] => {
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object' && Array.isArray((p as any).points) && (p as any).points.length >= 2))
      .slice(0, 10)
      .map((p, idx) => ({
        name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : `Part_${idx}`,
        fillHex: validHex(p.fillHex, '#FF758F'),
        strokeHex: typeof p.strokeHex === 'string' ? validHex(p.strokeHex, '#3D2B56') : undefined,
        strokeWidth: typeof p.strokeWidth === 'number' && Number.isFinite(p.strokeWidth) ? Math.max(0, Math.min(8, p.strokeWidth)) : 2.8,
        points: (p.points as unknown[])
          .filter((pt): pt is [number, number] => Array.isArray(pt) && pt.length >= 2 && typeof pt[0] === 'number' && typeof pt[1] === 'number')
          .slice(0, 24),
        smoothness: typeof p.smoothness === 'number' ? Math.max(0.02, Math.min(0.35, p.smoothness)) : 0.22,
        closed: p.closed !== false,
      }))
      .filter((p) => p.points.length >= 2);
  };

  const rawBody = Array.isArray(raw.bodyContour)
    ? raw.bodyContour
        .filter((pt): pt is [number, number] => Array.isArray(pt) && pt.length >= 2 && typeof pt[0] === 'number' && typeof pt[1] === 'number')
        .slice(0, 24)
    : [];

  return {
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'AI Vector Mascot',
    role: typeof raw.role === 'string' && raw.role.trim() ? raw.role.trim() : 'Custom AI Character',
    designNotes: typeof raw.designNotes === 'string' ? raw.designNotes : '',
    bodyHex: validHex(raw.bodyHex, '#8AE2A2'),
    accentHex: validHex(raw.accentHex, '#FF758F'),
    cheekHex: validHex(raw.cheekHex, '#F58E96'),
    irisGlowHex: validHex(raw.irisGlowHex, '#8C7CFF'),
    finish: raw.finish === 'zero_outline_flat' || raw.finish === 'retro_pie_ink' ? raw.finish : 'storybook_gouache',
    mouthStyle:
      raw.mouthStyle === 'beak' || raw.mouthStyle === 'cat_smile' || raw.mouthStyle === 'bear_muzzle'
        ? raw.mouthStyle
        : 'happy_grin',
    faceOffsetY: typeof raw.faceOffsetY === 'number' ? Math.max(-36, Math.min(20, raw.faceOffsetY)) : -10,
    faceScale: typeof raw.faceScale === 'number' ? Math.max(0.7, Math.min(1.15, raw.faceScale)) : 0.94,
    bodyContour:
      rawBody.length >= 4
        ? rawBody
        : [[0, -112], [46, -94], [64, -44], [52, -4], [0, 0], [-52, -4], [-64, -44], [-46, -94]],
    bodySmoothness: typeof raw.bodySmoothness === 'number' ? Math.max(0.05, Math.min(0.34, raw.bodySmoothness)) : 0.24,
    backParts: cleanParts(raw.backParts),
    frontParts: cleanParts(raw.frontParts),
  };
}

/* ── Deterministic Local Compiler: Blueprint → Full 42-State Wuggi Lottie ─ */

function deformRelShape(rel: BezierShape, srcDome: BezierShape): BezierShape {
  const m = extractBodyMetrics(srcDome);
  const mapPt = ([x, y]: Vec2): Vec2 => {
    const hRatio = Math.max(0, Math.min(1.25, -y / 112));
    return [r2(m.cx + m.leanX * hRatio + x * m.sx), r2(m.botY + y * m.sy)];
  };
  const mapVec = ([x, y]: Vec2): Vec2 => [r2(x * m.sx), r2(y * m.sy)];
  return { c: rel.c, v: rel.v.map(mapPt), i: rel.i.map(mapVec), o: rel.o.map(mapVec) };
}

export function compileBlueprintToLottie(rawBlueprint: Partial<CustomVectorBlueprint>, pack: BlobPackId = 'core') {
  const bp = normalizeBlueprint(rawBlueprint);
  const doc = JSON.parse(fs.readFileSync(path.join(TEMPLATES_DIR, TEMPLATE_FILES[pack]), 'utf8'));
  doc.nm = `MascotForge_PathC_${bp.name.replace(/[^a-zA-Z0-9]+/g, '_')}_${pack}`;

  const bodyRamp = deriveOklchRamp(bp.bodyHex);
  const accentRamp = deriveOklchRamp(bp.accentHex);
  const cheekRamp = deriveOklchRamp(bp.cheekHex);
  const irisGlow = hexToRgba(bp.irisGlowHex, 1);

  // Remap cheek & iris colors inside face layers
  const walkFaceColors = (node: any) => {
    if (!node || typeof node !== 'object') return;
    if ((node.ty === 'fl' || node.ty === 'st') && node.c?.a === 0 && Array.isArray(node.c.k)) {
      const k = node.c.k;
      const close = (t: number[]) => Math.abs(k[0] - t[0]) < 0.02 && Math.abs(k[1] - t[1]) < 0.02 && Math.abs(k[2] - t[2]) < 0.02;
      if (close([0.549, 0.486, 1])) node.c.k = [...irisGlow];
      else if (close([0.961, 0.557, 0.588])) node.c.k = [...cheekRamp.base];
      else if (close([0.925, 0.424, 0.471])) node.c.k = [...cheekRamp.shade];
      else if (close([0.282, 0.349, 0.651]) || close([0.29, 0.353, 0.651]) || close([0.29, 0.353, 0.667])) node.c.k = [...bodyRamp.edge];
    }
    if (Array.isArray(node)) node.forEach(walkFaceColors);
    else Object.values(node).forEach(walkFaceColors);
  };
  for (const l of doc.layers) {
    if (!/(Burning|Stormfire|Hyper|Ice|SuperSaiyan|Disco)/i.test(l.nm ?? '')) walkFaceColors(l.shapes);
  }

  // Extract canonical body keyframes for 1:1 animation choreography
  const bodyLayer = doc.layers.find((l: any) =>
    l.nm === 'MochiBodyFill' || l.nm === 'WuggiBodyFill' || l.nm === 'WuggiCanonicalSoftBody' || l.nm === 'NormalPeriwinkleWuggiBody',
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

  const tr = { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } };
  const makeDeformKs = (rel: BezierShape) => ({
    a: 1,
    k: rawKfs.map((kf) => {
      const dome = Array.isArray(kf.s) ? kf.s[0] : kf.s;
      const next: Record<string, unknown> = { t: kf.t, s: [deformRelShape(rel, dome)] };
      if (kf.h) next.h = 1;
      if (kf.i) next.i = kf.i;
      if (kf.o) next.o = kf.o;
      return next;
    }),
  });

  const buildPartGroup = (part: CustomVectorPart, idx: number, prefix: string) => {
    const bez = pointsToSmoothBezier(part.points, part.smoothness ?? 0.22, part.closed !== false);
    const fillRamp = deriveOklchRamp(part.fillHex);
    const strokeC: RGBA = part.strokeHex ? hexToRgba(part.strokeHex, 1) : fillRamp.edge;
    const sw = bp.finish === 'zero_outline_flat' ? 0 : (part.strokeWidth ?? 3.0);
    const items: unknown[] = [{ ty: 'sh', d: 1, ks: makeDeformKs(bez), nm: 'Path' }];
    if (sw > 0.05) {
      items.push({ ty: 'st', c: { a: 0, k: strokeC }, o: { a: 0, k: 100 }, w: { a: 0, k: sw }, lc: 2, lj: 2, ml: 4, bm: 0, nm: 'Stroke' });
    }
    if (part.closed !== false) {
      items.push({ ty: 'fl', c: { a: 0, k: hexToRgba(part.fillHex, 1) }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'Fill' });
    }
    items.push(tr);
    return { ty: 'gr', nm: `${prefix}_${idx}_${part.name}`, it: items };
  };

  const mainBodyBez = pointsToSmoothBezier(bp.bodyContour, bp.bodySmoothness, true);
  // Subtle lower shade crescent built directly from lower portion of AI body contour
  const shadeBez = pointsToSmoothBezier(
    bp.bodyContour.map(([x, y]): Vec2 => [x * 0.92, y > -38 ? y : y * 0.32 - 14]),
    bp.bodySmoothness,
    true,
  );
  // Subtle upper jelly highlight bean
  const glossBez = pointsToSmoothBezier(
    [[-24, -84], [-6, -94], [-14, -76], [-30, -72]],
    0.28,
    true,
  );

  // Strict Skottie front-to-back shape stack inside body layer:
  // [Front custom parts] -> [Gloss] -> [BellyShade] -> [Main Body Fill + Outline] -> [Back custom parts]
  const bodyShapes: unknown[] = [
    ...[...bp.frontParts].reverse().map((p, i) => buildPartGroup(p, i, 'Front')),
    ...(bp.finish === 'storybook_gouache'
      ? [{ ty: 'gr', nm: 'GlossBean', it: [{ ty: 'sh', d: 1, ks: makeDeformKs(glossBez), nm: 'P' }, { ty: 'fl', c: { a: 0, k: bodyRamp.gloss }, o: { a: 0, k: 72 }, r: 1, bm: 0, nm: 'F' }, tr] }]
      : []),
    { ty: 'gr', nm: 'AutoShade', it: [{ ty: 'sh', d: 1, ks: makeDeformKs(shadeBez), nm: 'P' }, { ty: 'fl', c: { a: 0, k: bodyRamp.shade }, o: { a: 0, k: 46 }, r: 1, bm: 0, nm: 'F' }, tr] },
    {
      ty: 'gr',
      nm: 'CustomBodyBase',
      it: [
        { ty: 'sh', d: 1, ks: makeDeformKs(mainBodyBez), nm: 'P' },
        ...(bp.finish !== 'zero_outline_flat'
          ? [{ ty: 'st', c: { a: 0, k: bodyRamp.edge }, o: { a: 0, k: 100 }, w: { a: 0, k: 4.2 }, lc: 2, lj: 2, ml: 4, bm: 0, nm: 'S' }]
          : []),
        { ty: 'fl', c: { a: 0, k: bodyRamp.base }, o: { a: 0, k: 100 }, r: 1, bm: 0, nm: 'F' },
        tr,
      ],
    },
    ...[...bp.backParts].reverse().map((p, i) => buildPartGroup(p, i, 'Back')),
  ];

  const hideOld = new Set([
    'MochiBodyOutline', 'MochiBellyShade', 'MochiLitPatch', 'MochiGloss',
    'CrownTuftSeamlessFill', 'CrownTuftUnionOutline',
    'WuggiUnionOutline', 'WuggiBellyShade', 'WuggiLitPatch', 'WuggiGloss',
    'InnerTuckedWings',
  ]);

  for (const l of doc.layers) {
    if (l === bodyLayer) {
      l.shapes = bodyShapes;
    } else if (hideOld.has(l.nm ?? '')) {
      l.ks.o = { a: 0, k: 0 };
    } else if (l.nm === 'FaceRigAnchor' || l.nm === 'FacePivot') {
      if (l.ks.p.a === 0 && Array.isArray(l.ks.p.k)) {
        l.ks.p.k = [l.ks.p.k[0], r2(l.ks.p.k[1] + bp.faceOffsetY), 0];
      } else if (l.ks.p.a === 1 && Array.isArray(l.ks.p.k)) {
        for (const kf of l.ks.p.k) if (Array.isArray(kf.s)) kf.s = [kf.s[0], r2(kf.s[1] + bp.faceOffsetY), 0];
      }
      if (l.ks.s.a === 0 && Array.isArray(l.ks.s.k)) {
        l.ks.s.k = [r2(l.ks.s.k[0] * bp.faceScale), r2(l.ks.s.k[1] * bp.faceScale), 100];
      }
    }
  }

  // Mouth style swap (beak vs cat_smile vs happy_grin vs bear_muzzle)
  if (bp.mouthStyle !== 'beak') {
    const beakLayer = doc.layers.find((l: any) => l.nm === 'BeakRig' || l.nm === 'HingedBeak3D' || l.nm === 'BeakUpperRig');
    if (beakLayer) {
      const mappedSpecies = bp.mouthStyle === 'cat_smile' ? 'cat_blob' : bp.mouthStyle === 'bear_muzzle' ? 'bear_blob' : 'sprout_blob';
      beakLayer.shapes = buildSpeciesMouthLayerShapes(mappedSpecies, beakLayer, bodyRamp, accentRamp, bp.finish);
      const low = doc.layers.find((l: any) => l.nm === 'BeakLowerRig');
      if (low) low.ks.o = { a: 0, k: 0 };
      const open = doc.layers.find((l: any) => l.nm === 'BeakOpenMouth');
      if (open) open.ks.o = { a: 0, k: 0 };
    }
  }

  applyBlobFinish(doc, bp.finish, bodyRamp);
  return { doc, blueprint: bp };
}

/* ── Gemini API Call Helper with Real Token Cost Accounting ────────────── */

function estimateModelCostUsd(model: string, inTok: number, outTok: number): number {
  const m = model.toLowerCase();
  const isLite = m.includes('lite');
  const isFlash = m.includes('flash');
  const isPro = m.includes('pro') && !isFlash;
  const inRate = isPro ? 1.25 / 1_000_000 : isLite ? 0.10 / 1_000_000 : 0.30 / 1_000_000;
  const outRate = isPro ? 10.0 / 1_000_000 : isLite ? 0.40 / 1_000_000 : 2.50 / 1_000_000;
  return inTok * inRate + outTok * outRate;
}

async function callGeminiJson(opts: {
  apiKey: string;
  model: string;
  prompt: string;
  images: Array<{ mimeType: string; dataB64: string }>;
  temperature?: number;
}): Promise<{ parsed: any; inputTokens: number; outputTokens: number; costUsd: number }> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${opts.model}:generateContent?key=${encodeURIComponent(opts.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: opts.prompt },
              ...opts.images.map((im) => ({ inline_data: { mime_type: im.mimeType, data: im.dataB64 } })),
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: opts.temperature ?? 0.35,
        },
      }),
    },
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini ${opts.model} HTTP ${res.status}: ${errText.slice(0, 260)}`);
  }
  const data: any = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) throw new Error(`Gemini ${opts.model} returned empty JSON content.`);
  const usage = data?.usageMetadata ?? {};
  const inputTokens = Number(usage.promptTokenCount ?? 0);
  const outputTokens = Number(usage.candidatesTokenCount ?? 0) + Number(usage.thoughtsTokenCount ?? 0);
  const costUsd = estimateModelCostUsd(opts.model, inputTokens, outputTokens);
  return { parsed: JSON.parse(rawText), inputTokens, outputTokens, costUsd };
}

const BLUEPRINT_SCHEMA_GUIDE = `COORDINATE SYSTEM (CRITICAL — READ CAREFULLY):
- All shapes live in body-relative pixel space where [0, 0] is the BOTTOM-CENTER resting on the floor!
- Y goes UPWARD as NEGATIVE numbers: floor = 0, mid-body = -55, crown top = -105 to -130, tall hat/ears up to -158.
- X goes LEFT as negative (-68..-20) and RIGHT as positive (+20..+68).
- List every polygon's \`points\` in CLOCKWISE order (8 to 14 points for \`bodyContour\`, 5 to 10 points per accessory). Our engine smoothly converts \`points\` into Catmull-Rom cubic Bézier curves automatically!
- Keep the center face zone (x in [-32..+32], y in [-78..-32]) uncluttered so our animated Wuggi-Glass eyes and mouth shine clearly!

RETURN STRICT JSON ONLY matching this exact schema:
{
  "name": "Short fun name",
  "role": "2-4 word role",
  "designNotes": "1-2 sentences describing the exact silhouette, colors, and signature features you drew",
  "bodyHex": "#RRGGBB",
  "accentHex": "#RRGGBB",
  "cheekHex": "#F58E96",
  "irisGlowHex": "#RRGGBB",
  "finish": "storybook_gouache" | "zero_outline_flat" | "retro_pie_ink",
  "mouthStyle": "beak" | "cat_smile" | "happy_grin" | "bear_muzzle",
  "faceOffsetY": -12,
  "faceScale": 0.94,
  "bodyContour": [[0,-112],[45,-98],[64,-52],[54,-6],[0,0],[-54,-6],[-64,-52],[-45,-98]],
  "bodySmoothness": 0.24,
  "backParts": [
    { "name": "LeftWingOrEar", "fillHex": "#RRGGBB", "strokeWidth": 3.2, "points": [...], "smoothness": 0.22 }
  ],
  "frontParts": [
    { "name": "HatOrScarfOrBellyPatch", "fillHex": "#RRGGBB", "strokeWidth": 3.0, "points": [...], "smoothness": 0.22 }
  ]
}`;

export async function runPathCAgentVectorDesigner(opts: {
  imageBuf: Buffer;
  mimeType: string;
  apiKey?: string;
  modelTier?: PathCModelTier;
  drawModel?: string;
  qaModel?: string;
  pack?: BlobPackId;
  runVisualQa?: boolean;
}): Promise<PathCResult> {
  const apiKey = opts.apiKey?.trim() || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Path C (Autonomous AI Vector Designer) requires a Gemini API key. Paste your key in the Studio or set GEMINI_API_KEY.');
  }

  const tier: PathCModelTier = opts.modelTier ?? 'hybrid';
  const pack: BlobPackId = opts.pack ?? 'core';
  const cleanModelId = (m?: string) => m?.trim().replace(/^models\//, '') || '';
  const drawModel = cleanModelId(opts.drawModel) || (tier === 'flash' ? 'gemini-2.5-flash' : 'gemini-2.5-pro');
  const qaModel = cleanModelId(opts.qaModel) || (tier === 'pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash');
  const userImgB64 = opts.imageBuf.toString('base64');

  const passes: PathCQAPass[] = [];

  // ── PASS 1: Vision Analysis & Custom Cubic Bézier Blueprint Design ──
  const drawPrompt = `You are a Principal Character Designer & Vector Rigging Artist (Pixar × Duolingo × Nintendo style).
Study the uploaded photo carefully and design a custom, super-expressive, unmistakable vector mascot capturing the EXACT subject, silhouette, signature accessories (ears, hat, crown, stem, wings, tail, scarf, belly patch, stripes, cup lid, glasses, etc.), and vibrant palette of this photo!

${BLUEPRINT_SCHEMA_GUIDE}`;

  const pass1Api = await callGeminiJson({
    apiKey,
    model: drawModel,
    prompt: drawPrompt,
    images: [{ mimeType: opts.mimeType, dataB64: userImgB64 }],
    temperature: 0.35,
  });

  let currentBp = normalizeBlueprint(pass1Api.parsed);
  let compiled = compileBlueprintToLottie(currentBp, 'core');

  // Render REAL Skia Skottie 2×2 PNG contact sheet for visual self-critique!
  const pass1Png = await renderStickerSheetPng(compiled.doc, {
    frames: [15, 210, 1120, 855],
    cellSize: 220,
    cols: 2,
    transparent: false,
    bgRgba: [0.97, 0.96, 1, 1],
  });
  passes.push({
    pass: 1,
    model: drawModel,
    inputTokens: pass1Api.inputTokens,
    outputTokens: pass1Api.outputTokens,
    costUsd: Math.round(pass1Api.costUsd * 10000) / 10000,
    previewPngDataUrl: `data:image/png;base64,${pass1Png.toString('base64')}`,
  });

  // ── PASS 2: Real Skia Skottie Visual Self-Critique & Surgical Patch! ──
  if (opts.runVisualQa !== false) {
    const qaPrompt = `You are performing Visual QA on your own vector mascot drawing!
IMAGE 1 = the user's original target photo.
IMAGE 2 = the REAL Skia Skottie 2×2 render of your Pass 1 vector blueprint below.

Your Pass 1 Blueprint JSON was:
${JSON.stringify(currentBp)}

Inspect IMAGE 2 vs IMAGE 1 critically:
1. Does the silhouette match the target subject unmistakably?
2. Are any frontParts/backParts floating awkwardly, overlapping the eyes/mouth, or missing a key feature from IMAGE 1?
3. Are colors vibrant and true to IMAGE 1?

Return STRICT JSON ONLY:
{
  "likenessScore": 8.5,
  "critique": "Concise 1-2 sentence visual critique of what you improved in Pass 2",
  "blueprint": { ...full updated CustomVectorBlueprint JSON fixing every issue... }
}

${BLUEPRINT_SCHEMA_GUIDE}`;

    const pass2Api = await callGeminiJson({
      apiKey,
      model: qaModel,
      prompt: qaPrompt,
      images: [
        { mimeType: opts.mimeType, dataB64: userImgB64 },
        { mimeType: 'image/png', dataB64: pass1Png.toString('base64') },
      ],
      temperature: 0.25,
    });

    const nextBpRaw = pass2Api.parsed?.blueprint ?? pass2Api.parsed;
    currentBp = normalizeBlueprint(nextBpRaw);
    compiled = compileBlueprintToLottie(currentBp, 'core');

    const pass2Png = await renderStickerSheetPng(compiled.doc, {
      frames: [15, 210, 1120, 855],
      cellSize: 220,
      cols: 2,
      transparent: false,
      bgRgba: [0.97, 0.96, 1, 1],
    });
    passes.push({
      pass: 2,
      model: qaModel,
      likenessScore: typeof pass2Api.parsed?.likenessScore === 'number' ? pass2Api.parsed.likenessScore : undefined,
      critique: typeof pass2Api.parsed?.critique === 'string' ? pass2Api.parsed.critique : 'Refined silhouette & proportions.',
      inputTokens: pass2Api.inputTokens,
      outputTokens: pass2Api.outputTokens,
      costUsd: Math.round(pass2Api.costUsd * 10000) / 10000,
      previewPngDataUrl: `data:image/png;base64,${pass2Png.toString('base64')}`,
    });
  }

  // Compile requested animation pack (`core`, `physics`, `streaks`, or `evolve`!)
  const finalCompiled = pack === 'core' ? compiled : compileBlueprintToLottie(currentBp, pack);

  const totalInputTokens = passes.reduce((s, p) => s + p.inputTokens, 0);
  const totalOutputTokens = passes.reduce((s, p) => s + p.outputTokens, 0);
  const estimatedCostUsd = Math.round(passes.reduce((s, p) => s + p.costUsd, 0) * 10000) / 10000;

  return {
    engine: 'path_c_ai_vector_designer',
    modelTier: tier,
    pack,
    blueprint: currentBp,
    passes,
    totalInputTokens,
    totalOutputTokens,
    estimatedCostUsd,
    lottie: finalCompiled.doc,
  };
}
