/**
 * PATH C (HUMANOID SKELETON ENGINE) — Bone-Attached Custom Vector Blueprint Compiler
 * (`pathCHumanoidCompiler.ts`)
 *
 * Solves "Upload ANY full-body human/character mascot photo -> Exact Replica on Phase B IK Skeleton"!
 * Instead of forcing characters onto a blob or 4 generic outfits, EVERY bone in our
 * 7-state 820-frame Phase B Skeleton accepts custom Catmull-Rom cubic Bézier vector slots:
 *   • `headBackParts` / `headFrontParts` (bald gloss, hair, tilak, earrings, hats, turbans)
 *   • `faceParts` (giant handlebar mustaches, round glasses, bulbous noses, thick brows, beards)
 *   • `torsoBackParts` (flowing capes with spring-physics sway, wings, backpacks)
 *   • `torsoFrontParts` (kurtas, gold trim, sashes, scarves, puffer vests, sweaters, pins)
 *   • `pelvisParts` (dhoti drapes, belts, cuffed trousers, skirts)
 *   • `rightHandProp` / `leftHandProp` (royal scepters, wands, coffee mugs — follows 2-Bone IK!)
 *   • `shoeParts` (curled mojari slippers, Crocs clogs + rainbow socks, sneakers — Grounded Flat-Floor IK!)
 */

import { deriveOklchRamp, hexToRgba, type RGBA } from '../../dna/oklchPalette';
import {
  animScalar,
  animVec,
  buildOval,
  buildSeamlessLimb,
  cleanShape,
  filled,
  grp,
  makeLayer,
  mirrorX,
  shPath,
  st,
  stProp,
  styledShape,
  type BezierShape,
  type EasePreset,
  type Vec2,
} from '../../engine/bezierMath';
import {
  computeHeadTurn25D,
  simulateSpringSecondaryTrack,
  solveGroundedFootIK,
  solveTwoBoneIK,
  type Vec2Obj,
} from '../../engine/rigPhysicsEngine';
import { injectVisemesIntoRiggedTalk } from '../../engine/visemeEngine';
import { renderStickerSheetPng } from '../../exporters/stickerExporter';
import { pointsToSmoothBezier, type CustomVectorPart, type PathCQAPass } from './pathCAgentVectorDesigner';
import { COZY_GRANDPA_BLUEPRINT, ROYAL_SAGE_BLUEPRINT } from './sampleHumanoidReplicas';

export type HumanoidEyeStyle = 'cartoon_sclera' | 'storybook_glass' | 'anime_jewel' | 'pie_cut' | 'bead_3d';
export type HumanoidLocalStyleId =
  | 'original'
  | 'neo_duolingo_flat'
  | 'rubberhose_retro'
  | 'chibi_anime_cel'
  | 'clay_plush_3d';

export interface HumanoidVectorBlueprint {
  name: string;
  role: string;
  designNotes: string;
  personality: 'warm_friendly' | 'cool_hype' | 'quirky_nerd';
  eyeStyle: HumanoidEyeStyle;
  strokeWidth: number;
  inkHex?: string; // optional dark ink override; omitted = hue-matched OKLCH edges!
  skinHex: string;
  eyeIrisHex: string;
  cheekHex: string;
  sleeveHex: string;
  sleeveCuffHex?: string;
  pantsHex: string;
  sockHex?: string;
  baldHead: boolean;
  headRx: number;
  headRy: number;
  torsoHalfW: number;
  waistHalfW: number;
  /** Optional custom head silhouette contour in head-local space (center = [0, headCy]) */
  customHeadContour?: Vec2[];
  headBackParts: CustomVectorPart[];
  headFrontParts: CustomVectorPart[];
  faceParts: CustomVectorPart[];
  /** Placed ABOVE open/closed mouth (e.g. giant handlebar mustache!) */
  mustacheParts: CustomVectorPart[];
  torsoBackParts: CustomVectorPart[];
  torsoFrontParts: CustomVectorPart[];
  pelvisParts: CustomVectorPart[];
  rightHandProp: CustomVectorPart[];
  leftHandProp: CustomVectorPart[];
  /** Authored for the LEFT foot (+X = toe pointing right); automatically mirrored for RIGHT foot! */
  shoeParts: CustomVectorPart[];
}

export interface PathCHumanoidResult {
  engine: 'path_c_humanoid_designer';
  blueprint: HumanoidVectorBlueprint;
  passes: PathCQAPass[];
  totalInputTokens: number;
  totalOutputTokens: number;
  estimatedCostUsd: number;
  lottie: Record<string, unknown>;
}

const W = 240;
const H = 240;
const FPS = 60;
const TOTAL_FRAMES = 820;
const CX = 120;

const STATE_SEGMENTS = [
  { start: 0, end: 120, loop: true },
  { start: 121, end: 240, loop: true },
  { start: 241, end: 360, loop: true },
  { start: 361, end: 480, loop: true },
  { start: 481, end: 600, loop: true },
  { start: 601, end: 720, loop: true },
  { start: 721, end: 820, loop: false },
] as const;

function validHex(v: unknown, fb: string): string {
  if (typeof v === 'string' && /^#?[0-9a-fA-F]{6}$/.test(v.trim())) {
    const s = v.trim();
    return (s.startsWith('#') ? s : `#${s}`).toUpperCase();
  }
  return fb;
}

function sanitizeParts(arr: unknown, maxCount = 16): CustomVectorPart[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object' && Array.isArray((p as any).points) && (p as any).points.length >= 2))
    .slice(0, maxCount)
    .map((p, idx) => ({
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : `Part_${idx}`,
      fillHex: validHex(p.fillHex, '#7C5CFC'),
      strokeHex: typeof p.strokeHex === 'string' && /^#?[0-9a-fA-F]{6}$/.test(p.strokeHex.trim()) ? validHex(p.strokeHex, '#3D2B56') : undefined,
      strokeWidth: typeof p.strokeWidth === 'number' && Number.isFinite(p.strokeWidth) ? Math.max(0, Math.min(8, p.strokeWidth)) : 2.2,
      points: (p.points as unknown[])
        .filter((pt): pt is [number, number] => Array.isArray(pt) && pt.length >= 2 && typeof pt[0] === 'number' && typeof pt[1] === 'number')
        .slice(0, 28),
      smoothness: typeof p.smoothness === 'number' ? Math.max(0.02, Math.min(0.35, p.smoothness)) : 0.22,
      closed: p.closed !== false,
      noFill: Boolean(p.noFill),
    }))
    .filter((p) => p.points.length >= 2);
}

export function normalizeHumanoidBlueprint(raw: Partial<HumanoidVectorBlueprint>): HumanoidVectorBlueprint {
  return {
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Custom Character',
    role: typeof raw.role === 'string' && raw.role.trim() ? raw.role.trim() : 'Animated Mascot',
    designNotes: typeof raw.designNotes === 'string' ? raw.designNotes : '',
    personality: raw.personality === 'cool_hype' || raw.personality === 'quirky_nerd' ? raw.personality : 'warm_friendly',
    eyeStyle:
      raw.eyeStyle === 'storybook_glass' || raw.eyeStyle === 'anime_jewel' || raw.eyeStyle === 'pie_cut' || raw.eyeStyle === 'bead_3d'
        ? raw.eyeStyle
        : 'cartoon_sclera',
    strokeWidth: typeof raw.strokeWidth === 'number' ? Math.max(0, Math.min(4.2, raw.strokeWidth)) : 2.6,
    inkHex: typeof raw.inkHex === 'string' && /^#?[0-9a-fA-F]{6}$/.test(raw.inkHex.trim()) ? validHex(raw.inkHex, '#3B2820') : undefined,
    skinHex: validHex(raw.skinHex, '#E8A87C'),
    eyeIrisHex: validHex(raw.eyeIrisHex, '#2E8B57'),
    cheekHex: validHex(raw.cheekHex, '#EE7E78'),
    sleeveHex: validHex(raw.sleeveHex, '#8CE0B4'),
    sleeveCuffHex: raw.sleeveCuffHex ? validHex(raw.sleeveCuffHex, '#D9A74A') : undefined,
    pantsHex: validHex(raw.pantsHex, '#2A9D63'),
    sockHex: raw.sockHex ? validHex(raw.sockHex, '#FAF5ED') : undefined,
    baldHead: Boolean(raw.baldHead),
    headRx: typeof raw.headRx === 'number' ? Math.max(20, Math.min(36, raw.headRx)) : 27,
    headRy: typeof raw.headRy === 'number' ? Math.max(22, Math.min(38, raw.headRy)) : 28,
    torsoHalfW: typeof raw.torsoHalfW === 'number' ? Math.max(15, Math.min(28, raw.torsoHalfW)) : 22,
    waistHalfW: typeof raw.waistHalfW === 'number' ? Math.max(14, Math.min(28, raw.waistHalfW)) : 21,
    customHeadContour: Array.isArray(raw.customHeadContour) && raw.customHeadContour.length >= 4 ? raw.customHeadContour : undefined,
    headBackParts: sanitizeParts(raw.headBackParts),
    headFrontParts: sanitizeParts(raw.headFrontParts),
    faceParts: sanitizeParts(raw.faceParts),
    mustacheParts: sanitizeParts(raw.mustacheParts),
    torsoBackParts: sanitizeParts(raw.torsoBackParts),
    torsoFrontParts: sanitizeParts(raw.torsoFrontParts, 20),
    pelvisParts: sanitizeParts(raw.pelvisParts),
    rightHandProp: sanitizeParts(raw.rightHandProp),
    leftHandProp: sanitizeParts(raw.leftHandProp),
    shoeParts: sanitizeParts(raw.shoeParts),
  };
}

function renderPartsList(
  parts: CustomVectorPart[],
  defaultSw: number,
  inkOverride?: RGBA,
  mirror = false,
): unknown[] {
  // Skottie reverse draw order: later items in blueprint array appear ON TOP, so reverse here!
  return [...parts].reverse().map((part, idx) => {
    let bez = pointsToSmoothBezier(part.points, part.smoothness ?? 0.22, part.closed !== false);
    if (mirror) bez = mirrorX(bez);
    const ramp = deriveOklchRamp(part.fillHex);
    const fillC = hexToRgba(part.fillHex, 1);
    const strokeC: RGBA = part.strokeHex ? hexToRgba(part.strokeHex, 1) : (inkOverride ?? ramp.edge);
    const sw = part.strokeWidth !== undefined ? part.strokeWidth : defaultSw;

    const items: unknown[] = [shPath(stProp(cleanShape(bez)))];
    if (sw > 0.05) items.push(st(strokeC, sw));
    if (part.closed !== false && !part.noFill) items.push(flOrFill(fillC));
    return grp(`${part.name}_${idx}`, items);
  });
}

function flOrFill(c: RGBA, o = 100) {
  return { ty: 'fl', c: stProp(c), o: stProp(o), r: 1, bm: 0, nm: 'Fill' };
}

function scalePartPoints(part: CustomVectorPart, sx: number, sy: number, swOverride?: number, inkHexOverride?: string): CustomVectorPart {
  return {
    ...part,
    points: part.points.map(([x, y]): Vec2 => [Math.round(x * sx * 100) / 100, Math.round(y * sy * 100) / 100]),
    ...(swOverride !== undefined
      ? { strokeWidth: part.noFill || part.closed === false ? (swOverride === 0 ? Math.min(2.0, part.strokeWidth ?? 1.8) : swOverride) : swOverride }
      : {}),
    ...(inkHexOverride && (part.strokeWidth ?? 2) > 0 ? { strokeHex: inkHexOverride } : {}),
  };
}

/**
 * Deterministically transforms ANY saved `HumanoidVectorBlueprint` into 5 radically
 * distinct art styles locally in <5ms for $0.00 — preserving every custom accessory
 * (mustache, glasses, tilak, kurta, cape, scepter, Crocs, puffer vest)!
 */
export function restyleHumanoidBlueprintLocal(
  rawBp: Partial<HumanoidVectorBlueprint>,
  styleId: HumanoidLocalStyleId = 'original',
): {
  bp: HumanoidVectorBlueprint;
  armRadius: number;
  legRadius: number;
  upperArmLen: number;
  forearmLen: number;
  thighLen: number;
  shinLen: number;
  rubberhose: boolean;
  vinylGloss: boolean;
} {
  const base = normalizeHumanoidBlueprint(rawBp);
  if (styleId === 'original') {
    return {
      bp: base,
      armRadius: 6.2,
      legRadius: 7.4,
      upperArmLen: 18.5,
      forearmLen: 17.5,
      thighLen: 20,
      shinLen: 21,
      rubberhose: false,
      vinylGloss: false,
    };
  }

  const mapList = (list: CustomVectorPart[], sx: number, sy: number, sw?: number, ink?: string) =>
    list.map((p) => scalePartPoints(p, sx, sy, sw, ink));

  if (styleId === 'neo_duolingo_flat') {
    // Sleek zero-outline modern geometric editorial proportions!
    const bp: HumanoidVectorBlueprint = {
      ...base,
      strokeWidth: 0,
      inkHex: undefined,
      eyeStyle: 'bead_3d',
      headRx: Math.round(base.headRx * 0.88),
      headRy: Math.round(base.headRy * 0.96),
      torsoHalfW: Math.round(base.torsoHalfW * 0.88),
      waistHalfW: Math.round(base.waistHalfW * 0.84),
      customHeadContour: base.customHeadContour?.map(([x, y]): Vec2 => [x * 0.88, y * 0.96]),
      headBackParts: mapList(base.headBackParts, 0.88, 0.96, 0),
      headFrontParts: mapList(base.headFrontParts, 0.88, 0.96, 0),
      faceParts: mapList(base.faceParts, 0.88, 0.96, 0),
      mustacheParts: mapList(base.mustacheParts, 0.92, 0.94, 0),
      torsoBackParts: mapList(base.torsoBackParts, 0.90, 1.04, 0),
      torsoFrontParts: mapList(base.torsoFrontParts, 0.88, 1.04, 0),
      pelvisParts: mapList(base.pelvisParts, 0.88, 1.0, 0),
      rightHandProp: mapList(base.rightHandProp, 0.96, 0.96, 0),
      leftHandProp: mapList(base.leftHandProp, 0.96, 0.96, 0),
      shoeParts: mapList(base.shoeParts, 0.94, 0.95, 0),
    };
    return { bp, armRadius: 5.0, legRadius: 6.0, upperArmLen: 21, forearmLen: 19.5, thighLen: 22.5, shinLen: 23, rubberhose: false, vinylGloss: false };
  }

  if (styleId === 'rubberhose_retro') {
    // 1930s Cuphead / Fleischer cartoon: bold #1B1626 vintage ink, pie-cut Pac-Man eyes, black noodle limbs & puffy white gloves!
    const INK = '#1B1626';
    const bp: HumanoidVectorBlueprint = {
      ...base,
      strokeWidth: 3.3,
      inkHex: INK,
      eyeStyle: 'pie_cut',
      sleeveHex: INK,
      pantsHex: INK,
      headRx: Math.min(35, Math.round(base.headRx * 1.12)),
      headRy: Math.max(22, Math.round(base.headRy * 0.88)),
      torsoHalfW: Math.max(16, Math.round(base.torsoHalfW * 0.86)),
      waistHalfW: Math.round(base.waistHalfW * 0.96),
      customHeadContour: base.customHeadContour?.map(([x, y]): Vec2 => [x * 1.10, y * 0.88]),
      headBackParts: mapList(base.headBackParts, 1.10, 0.88, 3.0, INK),
      headFrontParts: mapList(base.headFrontParts, 1.10, 0.88, 2.8, INK),
      faceParts: mapList(base.faceParts, 1.06, 0.96, 2.2, INK),
      mustacheParts: mapList(base.mustacheParts, 1.12, 0.92, 3.0, INK),
      torsoBackParts: mapList(base.torsoBackParts, 0.92, 0.95, 3.0, INK),
      torsoFrontParts: mapList(base.torsoFrontParts, 0.88, 0.95, 3.0, INK),
      pelvisParts: mapList(base.pelvisParts, 0.92, 0.95, 2.8, INK),
      rightHandProp: mapList(base.rightHandProp, 1.05, 1.05, 2.8, INK),
      leftHandProp: mapList(base.leftHandProp, 1.05, 1.05, 2.8, INK),
      shoeParts: mapList(base.shoeParts, 1.18, 1.14, 3.0, INK),
    };
    return { bp, armRadius: 3.8, legRadius: 4.1, upperArmLen: 20, forearmLen: 19, thighLen: 21, shinLen: 22, rubberhose: true, vinylGloss: false };
  }

  if (styleId === 'chibi_anime_cel') {
    // Super-deformed 1:1.2 kawaii anime chibi: giant head, sparkling jewel eyes, crisp thin 1.8px lines, petite torso!
    const bp: HumanoidVectorBlueprint = {
      ...base,
      strokeWidth: 1.8,
      eyeStyle: 'anime_jewel',
      headRx: Math.min(36, Math.round(base.headRx * 1.18)),
      headRy: Math.min(37, Math.round(base.headRy * 1.15)),
      torsoHalfW: Math.max(15, Math.round(base.torsoHalfW * 0.80)),
      waistHalfW: Math.max(14, Math.round(base.waistHalfW * 0.78)),
      customHeadContour: base.customHeadContour?.map(([x, y]): Vec2 => [x * 1.16, y * 1.12]),
      headBackParts: mapList(base.headBackParts, 1.16, 1.12, 1.8),
      headFrontParts: mapList(base.headFrontParts, 1.16, 1.12, 1.7),
      faceParts: mapList(base.faceParts, 1.14, 1.12, 1.7),
      mustacheParts: mapList(base.mustacheParts, 1.12, 1.08, 1.8),
      torsoBackParts: mapList(base.torsoBackParts, 0.82, 0.85, 1.8),
      torsoFrontParts: mapList(base.torsoFrontParts, 0.80, 0.86, 1.8),
      pelvisParts: mapList(base.pelvisParts, 0.80, 0.86, 1.8),
      rightHandProp: mapList(base.rightHandProp, 0.92, 0.92, 1.8),
      leftHandProp: mapList(base.leftHandProp, 0.92, 0.92, 1.8),
      shoeParts: mapList(base.shoeParts, 0.88, 0.92, 1.8),
    };
    return { bp, armRadius: 4.8, legRadius: 5.8, upperArmLen: 15, forearmLen: 14, thighLen: 16, shinLen: 17, rubberhose: false, vinylGloss: false };
  }

  // `clay_plush_3d`: Zero-outline chubby designer vinyl toy with softbox highlights & glossy bead eyes!
  const bp: HumanoidVectorBlueprint = {
    ...base,
    strokeWidth: 0,
    inkHex: undefined,
    eyeStyle: 'bead_3d',
    headRx: Math.min(36, Math.round(base.headRx * 1.12)),
    headRy: Math.min(35, Math.round(base.headRy * 1.06)),
    torsoHalfW: Math.min(28, Math.round(base.torsoHalfW * 1.10)),
    waistHalfW: Math.min(28, Math.round(base.waistHalfW * 1.12)),
    customHeadContour: base.customHeadContour?.map(([x, y]): Vec2 => [x * 1.10, y * 1.04]),
    headBackParts: mapList(base.headBackParts, 1.10, 1.04, 0),
    headFrontParts: mapList(base.headFrontParts, 1.10, 1.04, 0),
    faceParts: mapList(base.faceParts, 1.08, 1.04, 0),
    mustacheParts: mapList(base.mustacheParts, 1.10, 1.08, 0),
    torsoBackParts: mapList(base.torsoBackParts, 1.08, 1.02, 0),
    torsoFrontParts: mapList(base.torsoFrontParts, 1.10, 1.02, 0),
    pelvisParts: mapList(base.pelvisParts, 1.10, 1.02, 0),
    rightHandProp: mapList(base.rightHandProp, 1.08, 1.05, 0),
    leftHandProp: mapList(base.leftHandProp, 1.08, 1.05, 0),
    shoeParts: mapList(base.shoeParts, 1.14, 1.16, 0),
  };
  return { bp, armRadius: 7.4, legRadius: 8.6, upperArmLen: 16.5, forearmLen: 15.5, thighLen: 17.5, shinLen: 18, rubberhose: false, vinylGloss: true };
}

/* ── Main Compiler: HumanoidVectorBlueprint -> 7-State 820f Phase B IK Rig ─ */

export function compileHumanoidBlueprintToLottie(
  rawBp: Partial<HumanoidVectorBlueprint>,
  opts?: { lipSyncText?: string; stylePreset?: HumanoidLocalStyleId },
) {
  const styled = restyleHumanoidBlueprintLocal(rawBp, opts?.stylePreset ?? 'original');
  const bp = styled.bp;

  const skin = deriveOklchRamp(bp.skinHex);
  const iris = deriveOklchRamp(bp.eyeIrisHex);
  const sleeve = deriveOklchRamp(bp.sleeveHex);
  const pants = deriveOklchRamp(bp.pantsHex);
  const cheek = hexToRgba(bp.cheekHex, 1);
  const inkOverride = bp.inkHex ? hexToRgba(bp.inkHex, 1) : undefined;
  const ink = (ramp: ReturnType<typeof deriveOklchRamp>): RGBA => inkOverride ?? ramp.edge;

  const WHITE: RGBA = [1, 1, 1, 1];
  const PUPIL: RGBA = [0.11, 0.09, 0.14, 1];
  const MOUTH_DARK: RGBA = [0.42, 0.14, 0.17, 1];
  const TONGUE: RGBA = [0.94, 0.45, 0.49, 1];
  const SHADOW: RGBA = [0.46, 0.36, 0.80, 1];
  const FX_GOLD: RGBA = [1.0, 0.80, 0.28, 1];
  const FX_CORAL: RGBA = [1.0, 0.42, 0.55, 1];
  const FX_MINT: RGBA = [0.20, 0.83, 0.60, 1];
  const FX_SKY: RGBA = [0.22, 0.74, 0.97, 1];

  // Canonical Proportions tuned to 240×240 full-body framing (responsive to local art-style restyler!)
  const sw = bp.strokeWidth;
  const ROOT_Y = styled.thighLen + styled.shinLen > 43 ? 148 : styled.thighLen + styled.shinLen < 35 ? 166 : 156;
  const TORSO_TOP_Y = -42;
  const TORSO_BOT_Y = 14;
  const HEAD_PIVOT_Y = -45;
  const HEAD_CY = -bp.headRy - 1;
  const EYE_DX = Math.round(bp.headRx * 0.41 * 10) / 10;
  const EYE_Y = HEAD_CY + 1.5;
  const MOUTH_Y = HEAD_CY + bp.headRy * 0.46;
  const SHOULDER_DX = bp.torsoHalfW + 1.5;
  const SHOULDER_Y = -33;
  const UPPER_ARM_LEN = styled.upperArmLen;
  const FOREARM_LEN = styled.forearmLen;
  const ARM_R = styled.armRadius;
  const HIP_DX = Math.max(9.5, bp.waistHalfW * 0.54);
  const HIP_Y = 11;
  const THIGH_LEN = styled.thighLen;
  const SHIN_LEN = styled.shinLen;
  const LEG_R = styled.legRadius;
  const GROUND_Y = ROOT_Y + HIP_Y + THIGH_LEN + SHIN_LEN + 9;
  const NEUTRAL_ANKLE_Y = HIP_Y + THIGH_LEN + SHIN_LEN - 1.5;

  type EyeMode = 'normal' | 'blink' | 'happy' | 'wink' | 'wince';
  type MouthMode = 'smile' | 'eee' | 'aah' | 'ooh' | 'laugh' | 'think' | 'gasp';
  interface KF {
    t: number; ease?: EasePreset;
    rootDx?: number; rootDy?: number; rootRot?: number; bodySx?: number; bodySy?: number;
    torsoRot?: number; headRot?: number; headDy?: number; headTurn?: number;
    armRUpper?: number; armRFore?: number; armRHandRot?: number; armRTarget?: Vec2Obj; armRBend?: 1 | -1;
    armLUpper?: number; armLFore?: number; armLHandRot?: number; armLTarget?: Vec2Obj; armLBend?: 1 | -1;
    groundedFeet?: boolean; stanceSpreadX?: number;
    legRUpper?: number; legRLower?: number; legLUpper?: number; legLLower?: number;
    eyeMode?: EyeMode; gazeX?: number; gazeY?: number; browLift?: number; mouth?: MouthMode;
    sparkOpa?: number; thinkOpa?: number; sweatOpa?: number;
  }

  const hasRightProp = bp.rightHandProp.length > 0;
  const rest: Omit<KF, 't'> = {
    rootDx: 0, rootDy: 0, rootRot: 0, bodySx: 100, bodySy: 100,
    torsoRot: 0, headRot: 0, headDy: 0, headTurn: 0,
    armRUpper: hasRightProp ? 42 : 18, armRFore: hasRightProp ? 58 : -14, armRHandRot: hasRightProp ? -24 : -4,
    armLUpper: -22, armLFore: 18, armLHandRot: 4,
    groundedFeet: true, stanceSpreadX: 0,
    eyeMode: 'normal', gazeX: 0, gazeY: 0, browLift: 0, mouth: 'smile',
    sparkOpa: 0, thinkOpa: 0, sweatOpa: 0,
  };
  const p = (t: number, ov: Partial<KF> = {}): KF => ({ ...rest, ...ov, t });

  const hipTargetL: Vec2Obj = { x: bp.torsoHalfW - 1, y: 2 };
  const hipTargetR: Vec2Obj = { x: -(bp.torsoHalfW - 1), y: 2 };

  const rawKfs: KF[] = [
    // 1. IDLE [0..120]
    p(0),
    p(30, { rootDy: 1.5, bodySx: 101.4, bodySy: 98.6, torsoRot: -1.4, headRot: 2.0, headTurn: 0.45, armRUpper: hasRightProp ? 46 : 22, armRFore: hasRightProp ? 64 : -18, gazeX: 1.8 }),
    p(48, { rootDy: 0.6, headTurn: 0.25, eyeMode: 'blink', ease: 'hold' }),
    p(53, { rootDy: 0.3, headTurn: 0.15, eyeMode: 'normal' }),
    p(76, { rootDy: -1.2, bodySx: 99.0, bodySy: 101.0, torsoRot: 1.6, headRot: -2.0, headTurn: -0.45, armLUpper: -26, armLFore: 24, gazeX: -1.8 }),
    p(120),

    // 2. WAVE_HELLO [121..240]
    p(121, { torsoRot: 3, headRot: -4, headTurn: -0.30, armRUpper: 108, armRFore: 46, armLTarget: hipTargetL, armLBend: -1, mouth: 'eee', browLift: 1.8, ease: 'snappy' }),
    p(146, { rootDy: -2.0, torsoRot: 4.5, headRot: -5.5, headTurn: -0.45, armRUpper: 120, armRFore: 22, armRHandRot: -18, armLTarget: hipTargetL, armLBend: -1, eyeMode: 'happy', mouth: 'aah', browLift: 2.4 }),
    p(174, { rootDy: 1.2, torsoRot: 2, headRot: -2, headTurn: -0.20, armRUpper: 106, armRFore: 60, armRHandRot: 14, armLTarget: hipTargetL, armLBend: -1, mouth: 'smile', browLift: 1.4 }),
    p(202, { rootDy: -1.8, torsoRot: 4.5, headRot: -5.5, headTurn: -0.42, armRUpper: 120, armRFore: 22, armRHandRot: -18, armLTarget: hipTargetL, armLBend: -1, eyeMode: 'happy', mouth: 'eee', browLift: 2.2 }),
    p(240, { torsoRot: 3, headRot: -4, headTurn: -0.30, armRUpper: 108, armRFore: 46, armLTarget: hipTargetL, armLBend: -1, mouth: 'eee', browLift: 1.8 }),

    // 3. TALK [241..360]
    p(241, { torsoRot: -2.5, headRot: 3, headTurn: 0.35, armRUpper: 52, armRFore: 68, armLUpper: -58, armLFore: -42, mouth: 'aah', browLift: 1.4, ease: 'snappy' }),
    p(266, { rootDy: -1.5, torsoRot: -4, headRot: 4.5, headTurn: 0.55, armRUpper: 64, armRFore: 76, armLUpper: -74, armLFore: -34, mouth: 'ooh', browLift: 2.2 }),
    p(296, { rootDy: 1.2, torsoRot: 3, headRot: -3, headTurn: -0.45, armRUpper: 76, armRFore: 34, armLUpper: -42, armLFore: 72, mouth: 'eee', browLift: 1.4 }),
    p(328, { rootDy: -1.2, torsoRot: -3, headRot: 3.5, headTurn: 0.40, armRUpper: 54, armRFore: 72, armLUpper: -68, armLFore: -36, mouth: 'aah', browLift: 1.8 }),
    p(360, { torsoRot: -2.5, headRot: 3, headTurn: 0.35, armRUpper: 52, armRFore: 68, armLUpper: -58, armLFore: -42, mouth: 'aah', browLift: 1.4 }),

    // 4. FIST_PUMP [361..480]
    p(361, { rootDy: 6.5, bodySx: 103, bodySy: 97, stanceSpreadX: 3.5, armRUpper: 54, armRFore: 72, armLUpper: -54, armLFore: -72, mouth: 'eee', ease: 'snappy' }),
    p(384, { rootDy: -12, bodySx: 97, bodySy: 103, torsoRot: -3, headRot: 4, headTurn: 0.35, groundedFeet: false, legRUpper: 24, legRLower: -40, legLUpper: -22, legLLower: 36, armRUpper: 124, armRFore: 20, armLUpper: -124, armLFore: -20, eyeMode: 'happy', browLift: 3.2, mouth: 'laugh', sparkOpa: 100, ease: 'bounce' }),
    p(412, { rootDy: 6.0, bodySx: 103, bodySy: 97, stanceSpreadX: 3.2, armRUpper: 86, armRFore: 52, armLUpper: -86, armLFore: -52, mouth: 'aah', sparkOpa: 50, ease: 'snappy' }),
    p(440, { rootDy: -10.5, bodySx: 97, bodySy: 103, torsoRot: 3.5, headRot: -4.5, headTurn: -0.35, groundedFeet: false, legRUpper: 20, legRLower: -36, legLUpper: -24, legLLower: 40, armRUpper: 126, armRFore: 18, armLUpper: -126, armLFore: -18, eyeMode: 'happy', browLift: 3.4, mouth: 'laugh', sparkOpa: 100, ease: 'bounce' }),
    p(480, { rootDy: 6.5, bodySx: 103, bodySy: 97, stanceSpreadX: 3.5, armRUpper: 54, armRFore: 72, armLUpper: -54, armLFore: -72, mouth: 'eee' }),

    // 5. VICTORY_DANCE [481..600]
    p(481, { rootDx: -4, rootDy: -7, rootRot: -4, torsoRot: -5, headRot: 7, headTurn: 0.55, groundedFeet: false, legRUpper: 14, legRLower: -24, legLUpper: -26, legLLower: 44, armRUpper: 132, armRFore: 22, armLTarget: hipTargetL, armLBend: -1, eyeMode: 'happy', mouth: 'laugh', sparkOpa: 100, ease: 'bounce' }),
    p(512, { rootDx: 0, rootDy: 4.5, bodySx: 102, bodySy: 98, stanceSpreadX: 3.0, armRUpper: 92, armRFore: 46, armLUpper: -92, armLFore: -46, eyeMode: 'happy', mouth: 'eee', sparkOpa: 70 }),
    p(540, { rootDx: 5, rootDy: -7.5, rootRot: 4, torsoRot: 5, headRot: -7, headTurn: -0.55, groundedFeet: false, legRUpper: 26, legRLower: -44, legLUpper: -14, legLLower: 24, armRTarget: hipTargetR, armRBend: 1, armLUpper: -132, armLFore: -22, eyeMode: 'happy', mouth: 'laugh', sparkOpa: 100, ease: 'bounce' }),
    p(572, { rootDx: 0, rootDy: 4.2, bodySx: 102, bodySy: 98, stanceSpreadX: 3.0, armRUpper: 92, armRFore: 46, armLUpper: -92, armLFore: -46, eyeMode: 'happy', mouth: 'eee', sparkOpa: 70 }),
    p(600, { rootDx: -4, rootDy: -7, rootRot: -4, torsoRot: -5, headRot: 7, headTurn: 0.55, groundedFeet: false, legRUpper: 14, legRLower: -24, legLUpper: -26, legLLower: 44, armRUpper: 132, armRFore: 22, armLTarget: hipTargetL, armLBend: -1, eyeMode: 'happy', mouth: 'laugh', sparkOpa: 100 }),

    // 6. THINKING [601..720]
    p(601, { rootDx: 1.5, rootDy: 1.5, torsoRot: 4, headRot: -6, headTurn: 0.65, armRUpper: 42, armRFore: -136, armLTarget: hipTargetL, armLBend: -1, gazeX: 2.5, gazeY: -2.0, mouth: 'think', thinkOpa: 100 }),
    p(660, { rootDx: 2.2, rootDy: 2.0, torsoRot: 5.5, headRot: -8, headTurn: 0.78, armRUpper: 40, armRFore: -142, armLTarget: hipTargetL, armLBend: -1, gazeX: 2.8, gazeY: -2.2, mouth: 'think', thinkOpa: 100 }),
    p(720, { rootDx: 1.5, rootDy: 1.5, torsoRot: 4, headRot: -6, headTurn: 0.65, armRUpper: 42, armRFore: -136, armLTarget: hipTargetL, armLBend: -1, gazeX: 2.5, gazeY: -2.0, mouth: 'think', thinkOpa: 100 }),

    // 7. OOPS [721..820]
    p(721, { rootDy: -5.5, bodySx: 98, bodySy: 102, groundedFeet: false, legRUpper: 6, legRLower: -6, legLUpper: -6, legLLower: 6, armRUpper: 62, armRFore: 40, armLUpper: -62, armLFore: -40, browLift: 3.2, mouth: 'gasp', ease: 'snappy' }),
    p(746, { rootDy: 5.5, bodySx: 102.5, bodySy: 97.5, torsoRot: -3, headRot: 5, headTurn: -0.45, stanceSpreadX: 3.4, armRUpper: 54, armRFore: 72, armLUpper: -54, armLFore: -72, eyeMode: 'wince', mouth: 'ooh', sweatOpa: 100, ease: 'bounce' }),
    p(782, { rootDy: 4.0, torsoRot: 2, headRot: -4, headTurn: 0.40, stanceSpreadX: 2.8, armRUpper: 48, armRFore: 62, armLUpper: -48, armLFore: -62, eyeMode: 'wince', mouth: 'ooh', sweatOpa: 85 }),
    p(820),
  ];

  // Solve 2-Bone IK + Grounded Flat-Floor Foot IK across every keyframe!
  const KFS = rawKfs.map((kf) => {
    let rArmRUpper = kf.armRUpper ?? rest.armRUpper!, rArmRFore = kf.armRFore ?? rest.armRFore!;
    if (kf.armRTarget) {
      const ik = solveTwoBoneIK({ x: -SHOULDER_DX, y: SHOULDER_Y }, kf.armRTarget, UPPER_ARM_LEN, FOREARM_LEN, kf.armRBend ?? 1);
      rArmRUpper = ik.upperDeg; rArmRFore = ik.lowerDeg;
    }
    let rArmLUpper = kf.armLUpper ?? rest.armLUpper!, rArmLFore = kf.armLFore ?? rest.armLFore!;
    if (kf.armLTarget) {
      const ik = solveTwoBoneIK({ x: SHOULDER_DX, y: SHOULDER_Y }, kf.armLTarget, UPPER_ARM_LEN, FOREARM_LEN, kf.armLBend ?? -1);
      rArmLUpper = ik.upperDeg; rArmLFore = ik.lowerDeg;
    }
    let rLegRUpper = kf.legRUpper ?? 4, rLegRLower = kf.legRLower ?? -4;
    let rLegLUpper = kf.legLUpper ?? -4, rLegLLower = kf.legLLower ?? 4;
    let rShoeRRot = 0, rShoeLRot = 0;
    if (kf.groundedFeet !== false) {
      const ikR = solveGroundedFootIK({ side: 'R', hipX: -HIP_DX, hipY: HIP_Y, thighLen: THIGH_LEN, shinToAnkleLen: SHIN_LEN, rootDx: kf.rootDx ?? 0, rootDy: kf.rootDy ?? 0, bodySx: kf.bodySx ?? 100, bodySy: kf.bodySy ?? 100, stanceSpreadX: kf.stanceSpreadX ?? 0, neutralAnkleY: NEUTRAL_ANKLE_Y });
      const ikL = solveGroundedFootIK({ side: 'L', hipX: HIP_DX, hipY: HIP_Y, thighLen: THIGH_LEN, shinToAnkleLen: SHIN_LEN, rootDx: kf.rootDx ?? 0, rootDy: kf.rootDy ?? 0, bodySx: kf.bodySx ?? 100, bodySy: kf.bodySy ?? 100, stanceSpreadX: kf.stanceSpreadX ?? 0, neutralAnkleY: NEUTRAL_ANKLE_Y });
      rLegRUpper = ikR.upperDeg; rLegRLower = ikR.lowerDeg;
      rLegLUpper = ikL.upperDeg; rLegLLower = ikL.lowerDeg;
      rShoeRRot = -(rLegRUpper + rLegRLower + (kf.rootRot ?? 0));
      rShoeLRot = -(rLegLUpper + rLegLLower + (kf.rootRot ?? 0));
    }
    return { ...kf, rArmRUpper, rArmRFore, rArmLUpper, rArmLFore, rLegRUpper, rLegRLower, rLegLUpper, rLegLLower, rShoeRRot, rShoeLRot };
  });

  type ResolvedKF = (typeof KFS)[number];
  const scalarT = (fn: (k: ResolvedKF) => number, hold = false) =>
    animScalar(KFS.map((k) => ({ t: k.t, s: fn(k), ease: hold ? 'hold' : k.ease })));
  const vecT = (fn: (k: ResolvedKF) => number[]) =>
    animVec(KFS.map((k) => ({ t: k.t, s: fn(k), ease: k.ease })));

  // Procedural Spring-Damper cape/accessory secondary physics!
  const springCape = simulateSpringSecondaryTrack(
    KFS.map((k) => ({ t: k.t, s: (k.torsoRot ?? 0) * 1.4 + (k.rootDx ?? 0) * 0.9 })),
    { totalFrames: TOTAL_FRAMES, stateBoundaries: STATE_SEGMENTS, stiffness: 120, damping: 11, impulseGain: 0.45, maxAbs: 22, sampleStep: 6 },
  );
  const springCapeRot = animScalar(springCape.map((p) => ({ t: p.t, s: p.s, ease: 'linear' })));

  // Eye Builder supporting expressive Cartoon Sclera (matches BOTH uploaded characters!), Wuggi-Glass, Anime, Pie-Cut, Bead!
  const buildEyesNormal = () => {
    if (bp.eyeStyle === 'cartoon_sclera') {
      const mkEye = (cx: number, tag: string) => [
        filled(`Glint${tag}`, buildOval(cx - 1.8, EYE_Y - 2.4, 1.8, 1.8), WHITE),
        filled(`Pupil${tag}`, buildOval(cx, EYE_Y + 0.3, 2.8, 3.2), PUPIL),
        filled(`Iris${tag}`, buildOval(cx, EYE_Y + 0.4, 4.7, 5.2), iris.base),
        styledShape(`Sclera${tag}`, buildOval(cx, EYE_Y, 6.8, 7.6), WHITE, ink(skin), Math.max(1.8, sw * 0.78)),
      ];
      return [...mkEye(-EYE_DX, 'L'), ...mkEye(EYE_DX, 'R')];
    }
    if (bp.eyeStyle === 'pie_cut') {
      const wedge = (cx: number): BezierShape => cleanShape({ c: true, v: [[cx, EYE_Y], [cx + 5.8, EYE_Y - 3.8], [cx + 6.4, EYE_Y + 1.2]], i: [[0, 0], [0, 0], [0, 0]], o: [[0, 0], [0, 0], [0, 0]] });
      return [
        filled('WL', wedge(-EYE_DX), skin.base), filled('WR', wedge(EYE_DX), skin.base),
        filled('EL', buildOval(-EYE_DX, EYE_Y, 5.2, 7.2), PUPIL), filled('ER', buildOval(EYE_DX, EYE_Y, 5.2, 7.2), PUPIL),
      ];
    }
    if (bp.eyeStyle === 'bead_3d') {
      return [
        filled('GL', buildOval(-EYE_DX - 1.5, EYE_Y - 2.2, 2.2, 2.2), WHITE), filled('GR', buildOval(EYE_DX - 1.5, EYE_Y - 2.2, 2.2, 2.2), WHITE),
        filled('EL', buildOval(-EYE_DX, EYE_Y, 4.8, 5.4), PUPIL), filled('ER', buildOval(EYE_DX, EYE_Y, 4.8, 5.4), PUPIL),
      ];
    }
    // storybook_glass / anime_jewel
    const rx = bp.eyeStyle === 'anime_jewel' ? 7.2 : 6.0;
    const ry = bp.eyeStyle === 'anime_jewel' ? 8.6 : 7.0;
    return [
      filled('GL', buildOval(-EYE_DX - 1.8, EYE_Y - 2.4, 2.2, 2.2), WHITE), filled('GR', buildOval(EYE_DX - 1.8, EYE_Y - 2.4, 2.2, 2.2), WHITE),
      filled('GlowL', buildOval(-EYE_DX, EYE_Y + 2.8, rx * 0.62, ry * 0.36), iris.lit, 88),
      filled('GlowR', buildOval(EYE_DX, EYE_Y + 2.8, rx * 0.62, ry * 0.36), iris.lit, 88),
      filled('BaseL', buildOval(-EYE_DX, EYE_Y, rx, ry), iris.edge),
      filled('BaseR', buildOval(EYE_DX, EYE_Y, rx, ry), iris.edge),
    ];
  };

  // Seamless Hand (zero wrist seam! Puffy white cartoon gloves in 1930s Rubberhose mode!)
  const buildHand = (side: 'R' | 'L') => {
    const gloveScale = styled.rubberhose ? 1.48 : 1.0;
    const basePalm: BezierShape = {
      c: true,
      v: [[-4.4 * gloveScale, -2.5], [4.4 * gloveScale, -2.5], [5.8 * gloveScale, 2.5 * gloveScale], [5.2 * gloveScale, 9.2 * gloveScale], [0, 11.4 * gloveScale], [-5.2 * gloveScale, 9.0 * gloveScale], [-5.8 * gloveScale, 2.5 * gloveScale]],
      i: [[0, 0], [0, 0], [-0.4, -2], [1.4 * gloveScale, -2], [3.0 * gloveScale, 0], [-1.4 * gloveScale, 2], [0.4, 2]],
      o: [[0, 0], [0.6, 2], [0.4, 2], [-1.4 * gloveScale, 2], [-3.0 * gloveScale, 0], [-1.4 * gloveScale, -2], [0.4, -2]],
    };
    const openOut: BezierShape = {
      c: false,
      v: [[4.4 * gloveScale, 0], [5.8 * gloveScale, 2.5 * gloveScale], [5.2 * gloveScale, 9.2 * gloveScale], [0, 11.4 * gloveScale], [-5.2 * gloveScale, 9.0 * gloveScale], [-5.8 * gloveScale, 2.5 * gloveScale], [-4.4 * gloveScale, 0]],
      i: [[0, 0], [-0.4, -2], [1.4 * gloveScale, -2], [3.0 * gloveScale, 0], [-1.4 * gloveScale, 2], [0.4, 2], [0, 0]],
      o: [[0.6, 1.5], [0.4, 2], [-1.4 * gloveScale, 2], [-3.0 * gloveScale, 0], [-1.4 * gloveScale, -2], [0.4, -2], [0, 0]],
    };
    const palm = side === 'R' ? basePalm : mirrorX(basePalm);
    const out = side === 'R' ? openOut : mirrorX(openOut);
    const fillCol = styled.rubberhose ? WHITE : skin.base;
    const strokeCol = styled.rubberhose ? PUPIL : ink(skin);
    return [
      ...(styled.rubberhose
        ? [grp('GloveDarts', [shPath(stProp(cleanShape({ c: false, v: [[-2.5, 2], [-2.5, 6]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }))), shPath(stProp(cleanShape({ c: false, v: [[2.5, 2], [2.5, 6]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }))), st(PUPIL, 1.8)])]
        : []),
      ...(sw > 0.05 ? [grp('HandOut', [shPath(stProp(cleanShape(out))), st(strokeCol, sw * 0.9)])] : []),
      filled('HandFill', palm, fillCol),
    ];
  };

  // Default fallback shoe if blueprint didn't provide custom shoes
  const buildDefaultShoe = (side: -1 | 1) => {
    const sh: BezierShape = {
      c: true,
      v: [[-7, 0], [7, 0], [13.5, 5.5], [13, 10.5], [0, 11.5], [-8.5, 9.5]],
      i: [[-1, 0], [-3, 1], [-2, -2.5], [1, -1.5], [6.5, 0], [-1, 2]],
      o: [[3, 1], [3, 0.5], [1.5, 2], [-2.5, 1], [-5, 0], [0, -3]],
    };
    return [styledShape('Shoe', side === 1 ? sh : mirrorX(sh), pants.shade, ink(pants), sw)];
  };

  // Head silhouette (custom polygon or sculpted smooth egg/dome head!)
  const headShape: BezierShape = bp.customHeadContour
    ? pointsToSmoothBezier(bp.customHeadContour, 0.25, true)
    : buildOval(0, HEAD_CY, bp.headRx, bp.headRy);

  const defaultTorsoShape: BezierShape = {
    c: true,
    v: [
      [-bp.torsoHalfW * 0.58, TORSO_TOP_Y],
      [0, TORSO_TOP_Y - 2],
      [bp.torsoHalfW * 0.58, TORSO_TOP_Y],
      [bp.torsoHalfW, TORSO_TOP_Y + 14],
      [bp.waistHalfW, TORSO_BOT_Y - 2],
      [0, TORSO_BOT_Y + 3],
      [-bp.waistHalfW, TORSO_BOT_Y - 2],
      [-bp.torsoHalfW, TORSO_TOP_Y + 14],
    ],
    i: [[-3, 0], [-6, 0], [-3, 0], [-2, -8], [1, -8], [12, 0], [-1, 8], [2, 8]],
    o: [[3, 0], [6, 0], [3, 0], [2, 8], [-1, 8], [-12, 0], [-1, -8], [2, -8]],
  };

  const ID_ROOT = 100, ID_TORSO = 101, ID_HEAD = 102;
  const ID_FACE_25D = 104, ID_HAIR_F_25D = 105, ID_HAIR_B_25D = 106;
  const ID_ARM_R_UP = 110, ID_ARM_R_FORE = 111, ID_ARM_R_HAND = 112;
  const ID_ARM_L_UP = 120, ID_ARM_L_FORE = 121, ID_ARM_L_HAND = 122;
  const ID_LEG_R_UP = 130, ID_LEG_R_LOW = 131, ID_LEG_R_SHOE = 132;
  const ID_LEG_L_UP = 140, ID_LEG_L_LOW = 141, ID_LEG_L_SHOE = 142;

  const mkStar = (cx: number, cy: number, r: number): BezierShape => {
    const s = r * 0.32;
    return cleanShape({
      c: true,
      v: [[cx, cy - r], [cx + s, cy - s], [cx + r, cy], [cx + s, cy + s], [cx, cy + r], [cx - s, cy + s], [cx - r, cy], [cx - s, cy - s]],
      i: Array(8).fill([0, 0]) as Vec2[],
      o: Array(8).fill([0, 0]) as Vec2[],
    });
  };

  const cuffRamp = bp.sleeveCuffHex ? deriveOklchRamp(bp.sleeveCuffHex) : null;
  const buildForearm = () => [
    ...(cuffRamp
      ? [styledShape('Cuff', buildOval(0, FOREARM_LEN - 2.2, ARM_R * 0.92, 3.2), cuffRamp.base, ink(cuffRamp), sw * 0.78)]
      : []),
    ...buildSeamlessLimb('Fore', FOREARM_LEN, ARM_R * 0.95, ARM_R * 0.80, sleeve.base, ink(sleeve), sw),
  ];

  const sockRamp = bp.sockHex ? deriveOklchRamp(bp.sockHex) : null;
  const buildShin = () => [
    ...(sockRamp
      ? [styledShape('Sock', buildOval(0, SHIN_LEN - 2.5, LEG_R * 0.76, 4.2), sockRamp.base, ink(sockRamp), sw * 0.7)]
      : []),
    ...buildSeamlessLimb('Shin', SHIN_LEN, LEG_R * 0.92, LEG_R * 0.78, pants.base, ink(pants), sw),
  ];

  const mouthStroke = inkOverride ?? skin.edge;

  const layers = [
    // FX Overlays
    makeLayer({
      ind: 1, nm: 'FX_Sparkles', op: TOTAL_FRAMES, o: scalarT((k) => k.sparkOpa ?? 0),
      shapes: [
        filled('S1', mkStar(46, 48, 10), FX_GOLD),
        filled('S2', mkStar(196, 46, 11), FX_CORAL),
        filled('S3', mkStar(188, 98, 7.5), FX_MINT),
      ],
    }),
    makeLayer({
      ind: 2, nm: 'FX_ThinkDots', op: TOTAL_FRAMES, o: scalarT((k) => k.thinkOpa ?? 0),
      shapes: [filled('D1', buildOval(184, 48, 6.2, 6.2), FX_SKY), filled('D2', buildOval(172, 62, 4.4, 4.4), FX_SKY), filled('D3', buildOval(162, 72, 3.0, 3.0), FX_SKY)],
    }),
    makeLayer({
      ind: 3, nm: 'FX_Sweat', op: TOTAL_FRAMES, o: scalarT((k) => k.sweatOpa ?? 0),
      shapes: [filled('Hi', buildOval(180, 56, 1.5, 2.4), WHITE), styledShape('Drop', buildOval(182, 60, 5.2, 8.0), FX_SKY, [0.16, 0.48, 0.72, 1], 1.8)],
    }),

    // Right & Left Forearms, Seamless Hands + Custom Bone-Attached Hand Props!
    ...(bp.rightHandProp.length > 0
      ? [makeLayer({ ind: 10, nm: 'Prop_RightHand', parent: ID_ARM_R_HAND, op: TOTAL_FRAMES, shapes: renderPartsList(bp.rightHandProp, sw * 0.85, inkOverride) })]
      : []),
    makeLayer({ ind: 11, nm: 'ArmR_Hand', parent: ID_ARM_R_HAND, op: TOTAL_FRAMES, shapes: buildHand('R') }),
    makeLayer({ ind: ID_ARM_R_HAND, nm: 'ArmR_WristPivot', parent: ID_ARM_R_FORE, op: TOTAL_FRAMES, p: stProp([0, FOREARM_LEN, 0]), r: scalarT((k) => k.armRHandRot ?? 0), shapes: [] }),
    makeLayer({ ind: ID_ARM_R_FORE, nm: 'ArmR_Forearm', parent: ID_ARM_R_UP, op: TOTAL_FRAMES, p: stProp([0, UPPER_ARM_LEN, 0]), r: scalarT((k) => k.rArmRFore), shapes: buildForearm() }),

    ...(bp.leftHandProp.length > 0
      ? [makeLayer({ ind: 14, nm: 'Prop_LeftHand', parent: ID_ARM_L_HAND, op: TOTAL_FRAMES, shapes: renderPartsList(bp.leftHandProp, sw * 0.85, inkOverride) })]
      : []),
    makeLayer({ ind: 15, nm: 'ArmL_Hand', parent: ID_ARM_L_HAND, op: TOTAL_FRAMES, shapes: buildHand('L') }),
    makeLayer({ ind: ID_ARM_L_HAND, nm: 'ArmL_WristPivot', parent: ID_ARM_L_FORE, op: TOTAL_FRAMES, p: stProp([0, FOREARM_LEN, 0]), r: scalarT((k) => k.armLHandRot ?? 0), shapes: [] }),
    makeLayer({ ind: ID_ARM_L_FORE, nm: 'ArmL_Forearm', parent: ID_ARM_L_UP, op: TOTAL_FRAMES, p: stProp([0, UPPER_ARM_LEN, 0]), r: scalarT((k) => k.rArmLFore), shapes: buildForearm() }),

    // Custom Mustache / Front Facial Features (ABOVE mouth so giant handlebar mustache overlaps cleanly!)
    ...(bp.mustacheParts.length > 0
      ? [makeLayer({ ind: 20, nm: 'Face_Mustache25D', parent: ID_FACE_25D, op: TOTAL_FRAMES, shapes: renderPartsList(bp.mustacheParts, sw * 0.85, inkOverride) })]
      : []),

    // Head Front Parts (Hair, Tilak, Earrings, Hats, Bald Gloss!)
    makeLayer({
      ind: 21, nm: 'Head_FrontCustom25D', parent: ID_HAIR_F_25D, op: TOTAL_FRAMES,
      shapes: [
        ...renderPartsList(bp.headFrontParts, sw * 0.9, inkOverride),
        ...(bp.baldHead
          ? [filled('BaldShine', buildOval(-bp.headRx * 0.34, HEAD_CY - bp.headRy * 0.56, bp.headRx * 0.24, bp.headRy * 0.14, -0.35), skin.gloss, 72)]
          : []),
      ],
    }),

    // Custom Face Parts (Glasses, Prominent Nose, Custom Brows)
    ...(bp.faceParts.length > 0
      ? [makeLayer({ ind: 22, nm: 'Face_CustomParts25D', parent: ID_FACE_25D, op: TOTAL_FRAMES, shapes: renderPartsList(bp.faceParts, sw * 0.82, inkOverride) })]
      : []),

    // Animated Mouth Layers (compatible with `injectVisemesIntoRiggedTalk`!)
    makeLayer({
      ind: 24, nm: 'Face_MouthSmile', parent: ID_FACE_25D, op: TOTAL_FRAMES,
      o: scalarT((k) => (k.mouth === 'smile' || k.mouth === 'eee' ? 100 : 0), true),
      shapes: [grp('Smile', [shPath(stProp(cleanShape({ c: false, v: [[-7.5, MOUTH_Y - 0.5], [0, MOUTH_Y + 4.8], [7.5, MOUTH_Y - 0.5]], i: [[0, 0], [-4.2, 0], [-1.8, 2.2]], o: [[1.8, 2.2], [4.2, 0], [0, 0]] }))), st(mouthStroke, 2.5)])],
    }),
    makeLayer({
      ind: 25, nm: 'Face_MouthOpen', parent: ID_FACE_25D, op: TOTAL_FRAMES,
      o: scalarT((k) => (k.mouth === 'aah' || k.mouth === 'laugh' || k.mouth === 'ooh' || k.mouth === 'gasp' ? 100 : 0), true),
      shapes: [
        filled('Tongue', buildOval(0, MOUTH_Y + 4.4, 5.2, 2.8), TONGUE),
        filled('Teeth', buildOval(0, MOUTH_Y - 1.2, 6.2, 1.8), WHITE),
        styledShape('Cavity', buildOval(0, MOUTH_Y + 2.2, 8.2, 5.8), MOUTH_DARK, mouthStroke, sw * 0.72),
      ],
    }),
    makeLayer({
      ind: 26, nm: 'Face_MouthThink', parent: ID_FACE_25D, op: TOTAL_FRAMES,
      o: scalarT((k) => (k.mouth === 'think' ? 100 : 0), true),
      shapes: [grp('Think', [shPath(stProp(cleanShape({ c: false, v: [[-4.8, MOUTH_Y + 1.4], [0, MOUTH_Y - 0.6], [4.8, MOUTH_Y + 1.0]], i: [[0, 0], [-2.2, 0], [-1.2, 0.6]], o: [[1.2, -0.6], [2.2, 0], [0, 0]] }))), st(mouthStroke, 2.4)])],
    }),

    // Animated Eyes (Normal, Happy, Blink, Wince)
    makeLayer({
      ind: 27, nm: 'Face_EyesNormal25D', parent: ID_FACE_25D, op: TOTAL_FRAMES,
      p: vecT((k) => [(k.gazeX ?? 0) * 0.65, (k.gazeY ?? 0) * 0.55, 0]),
      o: scalarT((k) => (k.eyeMode === 'normal' ? 100 : 0), true),
      shapes: buildEyesNormal(),
    }),
    makeLayer({
      ind: 28, nm: 'Face_EyesHappy25D', parent: ID_FACE_25D, op: TOTAL_FRAMES,
      o: scalarT((k) => (k.eyeMode === 'happy' || k.eyeMode === 'wink' ? 100 : 0), true),
      shapes: [grp('Happy', [shPath(stProp(cleanShape({ c: false, v: [[-EYE_DX - 5.5, EYE_Y + 1.5], [-EYE_DX, EYE_Y - 3.6], [-EYE_DX + 5.5, EYE_Y + 1.5]], i: [[0, 0], [-3, 0], [-1.5, -1.8]], o: [[1.5, -1.8], [3, 0], [0, 0]] }))), shPath(stProp(cleanShape({ c: false, v: [[EYE_DX - 5.5, EYE_Y + 1.5], [EYE_DX, EYE_Y - 3.6], [EYE_DX + 5.5, EYE_Y + 1.5]], i: [[0, 0], [-3, 0], [-1.5, -1.8]], o: [[1.5, -1.8], [3, 0], [0, 0]] }))), st(PUPIL, 2.8)])],
    }),
    makeLayer({
      ind: 29, nm: 'Face_EyesBlink25D', parent: ID_FACE_25D, op: TOTAL_FRAMES,
      o: scalarT((k) => (k.eyeMode === 'blink' ? 100 : 0), true),
      shapes: [grp('Blink', [shPath(stProp(cleanShape({ c: false, v: [[-EYE_DX - 5.4, EYE_Y + 0.5], [-EYE_DX, EYE_Y + 2.4], [-EYE_DX + 5.4, EYE_Y + 0.5]], i: [[0, 0], [-2.8, 0], [-1.5, 1]], o: [[1.5, 1], [2.8, 0], [0, 0]] }))), shPath(stProp(cleanShape({ c: false, v: [[EYE_DX - 5.4, EYE_Y + 0.5], [EYE_DX, EYE_Y + 2.4], [EYE_DX + 5.4, EYE_Y + 0.5]], i: [[0, 0], [-2.8, 0], [-1.5, 1]], o: [[1.5, 1], [2.8, 0], [0, 0]] }))), st(PUPIL, 2.6)])],
    }),
    makeLayer({
      ind: 30, nm: 'Face_EyesWince25D', parent: ID_FACE_25D, op: TOTAL_FRAMES,
      o: scalarT((k) => (k.eyeMode === 'wince' ? 100 : 0), true),
      shapes: [grp('Wince', [shPath(stProp(cleanShape({ c: false, v: [[-EYE_DX - 4, EYE_Y - 3.2], [-EYE_DX + 3.5, EYE_Y + 0.2], [-EYE_DX - 4, EYE_Y + 3.4]], i: [[0, 0], [-1.2, -1], [0, 0]], o: [[0, 0], [-1.2, 1], [0, 0]] }))), shPath(stProp(cleanShape({ c: false, v: [[EYE_DX + 4, EYE_Y - 3.2], [EYE_DX - 3.5, EYE_Y + 0.2], [EYE_DX + 4, EYE_Y + 3.4]], i: [[0, 0], [1.2, -1], [0, 0]], o: [[0, 0], [1.2, 1], [0, 0]] }))), st(PUPIL, 2.8)])],
    }),

    // Cheeks
    makeLayer({
      ind: 31, nm: 'Face_Cheeks25D', parent: ID_FACE_25D, op: TOTAL_FRAMES,
      shapes: [
        filled('CheekL', buildOval(-bp.headRx * 0.62, EYE_Y + 8.5, 5.4, 3.2), cheek, 52),
        filled('CheekR', buildOval(bp.headRx * 0.62, EYE_Y + 8.5, 5.4, 3.2), cheek, 52),
      ],
    }),

    // Head Base & 2.5D Ears (adds softbox vinyl shine in 3D Plush mode!)
    makeLayer({
      ind: 32, nm: 'Head_Base', parent: ID_HEAD, op: TOTAL_FRAMES,
      shapes: [
        ...(styled.vinylGloss
          ? [filled('VinylSoftbox', buildOval(-bp.headRx * 0.36, HEAD_CY - bp.headRy * 0.42, bp.headRx * 0.32, bp.headRy * 0.18, -0.35), WHITE, 55)]
          : []),
        styledShape('HeadMain', headShape, skin.base, ink(skin), sw),
      ],
    }),
    makeLayer({
      ind: 33, nm: 'Head_EarL25D', parent: ID_HEAD, op: TOTAL_FRAMES,
      p: vecT((k) => [-bp.headRx + 1 + computeHeadTurn25D(k.headTurn ?? 0).leftEarDx, HEAD_CY + 4, 0]),
      s: vecT((k) => [computeHeadTurn25D(k.headTurn ?? 0).leftEarSx, 100, 100]),
      shapes: [filled('InL', buildOval(-1, 0, 2.8, 3.6), skin.shade, 65), styledShape('EarL', buildOval(0, 0, 5.8, 7.2), skin.base, ink(skin), sw * 0.85)],
    }),
    makeLayer({
      ind: 34, nm: 'Head_EarR25D', parent: ID_HEAD, op: TOTAL_FRAMES,
      p: vecT((k) => [bp.headRx - 1 + computeHeadTurn25D(k.headTurn ?? 0).rightEarDx, HEAD_CY + 4, 0]),
      s: vecT((k) => [computeHeadTurn25D(k.headTurn ?? 0).rightEarSx, 100, 100]),
      shapes: [filled('InR', buildOval(1, 0, 2.8, 3.6), skin.shade, 65), styledShape('EarR', buildOval(0, 0, 5.8, 7.2), skin.base, ink(skin), sw * 0.85)],
    }),

    // Custom Torso Outfit (Front Layer: kurta wrap, gold borders, scarves, puffer vest, sweater, pins!)
    makeLayer({
      ind: 40, nm: 'Torso_CustomOutfitFront', parent: ID_TORSO, op: TOTAL_FRAMES,
      shapes: bp.torsoFrontParts.length > 0
        ? renderPartsList(bp.torsoFrontParts, sw * 0.9, inkOverride)
        : [styledShape('TorsoDefault', defaultTorsoShape, sleeve.base, ink(sleeve), sw)],
    }),

    // Seamless Upper Arms
    makeLayer({ ind: ID_ARM_R_UP, nm: 'ArmR_Upper', parent: ID_TORSO, op: TOTAL_FRAMES, p: stProp([-SHOULDER_DX, SHOULDER_Y, 0]), r: scalarT((k) => k.rArmRUpper), shapes: buildSeamlessLimb('UpR', UPPER_ARM_LEN, ARM_R, ARM_R * 0.92, sleeve.base, ink(sleeve), sw, { closeTop: true }) }),
    makeLayer({ ind: ID_ARM_L_UP, nm: 'ArmL_Upper', parent: ID_TORSO, op: TOTAL_FRAMES, p: stProp([SHOULDER_DX, SHOULDER_Y, 0]), r: scalarT((k) => k.rArmLUpper), shapes: buildSeamlessLimb('UpL', UPPER_ARM_LEN, ARM_R, ARM_R * 0.92, sleeve.base, ink(sleeve), sw, { closeTop: true }) }),
    makeLayer({ ind: 43, nm: 'Torso_Neck', parent: ID_TORSO, op: TOTAL_FRAMES, shapes: [styledShape('Neck', buildOval(0, TORSO_TOP_Y - 1, 7.4, 7.2), skin.shade, ink(skin), sw * 0.8)] }),

    // Pelvis / Dhoti / Belt / Trousers
    makeLayer({
      ind: 50, nm: 'Pelvis_Custom', parent: ID_ROOT, op: TOTAL_FRAMES,
      shapes: [
        ...renderPartsList(bp.pelvisParts, sw * 0.9, inkOverride),
        styledShape('PelvisBase', buildOval(0, HIP_Y, bp.waistHalfW, 9.5), pants.base, ink(pants), sw),
      ],
    }),

    // Seamless IK Legs + Grounded Flat-Floor Custom Shoes (Crocs / Mojari / Sneakers!)
    makeLayer({ ind: ID_LEG_R_LOW, nm: 'LegR_LowerIK', parent: ID_LEG_R_UP, op: TOTAL_FRAMES, p: stProp([0, THIGH_LEN, 0]), r: scalarT((k) => k.rLegRLower), shapes: buildShin() }),
    makeLayer({ ind: ID_LEG_R_SHOE, nm: 'LegR_ShoeFlatIK', parent: ID_LEG_R_LOW, op: TOTAL_FRAMES, p: stProp([0, SHIN_LEN, 0]), r: scalarT((k) => k.rShoeRRot), shapes: bp.shoeParts.length > 0 ? renderPartsList(bp.shoeParts, sw * 0.85, inkOverride, true) : buildDefaultShoe(-1) }),
    makeLayer({ ind: ID_LEG_R_UP, nm: 'LegR_ThighIK', parent: ID_ROOT, op: TOTAL_FRAMES, p: stProp([-HIP_DX, HIP_Y, 0]), r: scalarT((k) => k.rLegRUpper), shapes: buildSeamlessLimb('ThighR', THIGH_LEN, LEG_R, LEG_R * 0.90, pants.base, ink(pants), sw, { closeTop: true }) }),

    makeLayer({ ind: ID_LEG_L_LOW, nm: 'LegL_LowerIK', parent: ID_LEG_L_UP, op: TOTAL_FRAMES, p: stProp([0, THIGH_LEN, 0]), r: scalarT((k) => k.rLegLLower), shapes: buildShin() }),
    makeLayer({ ind: ID_LEG_L_SHOE, nm: 'LegL_ShoeFlatIK', parent: ID_LEG_L_LOW, op: TOTAL_FRAMES, p: stProp([0, SHIN_LEN, 0]), r: scalarT((k) => k.rShoeLRot), shapes: bp.shoeParts.length > 0 ? renderPartsList(bp.shoeParts, sw * 0.85, inkOverride, false) : buildDefaultShoe(1) }),
    makeLayer({ ind: ID_LEG_L_UP, nm: 'LegL_ThighIK', parent: ID_ROOT, op: TOTAL_FRAMES, p: stProp([HIP_DX, HIP_Y, 0]), r: scalarT((k) => k.rLegLUpper), shapes: buildSeamlessLimb('ThighL', THIGH_LEN, LEG_R, LEG_R * 0.90, pants.base, ink(pants), sw, { closeTop: true }) }),

    // Flowing Back Cape / Back Hair (driven by procedural Spring-Damper physics!)
    ...(bp.torsoBackParts.length > 0
      ? [makeLayer({ ind: 60, nm: 'Torso_BackCapeSpring', parent: ID_TORSO, op: TOTAL_FRAMES, p: stProp([0, TORSO_TOP_Y + 6, 0]), a: stProp([0, TORSO_TOP_Y + 6, 0]), r: springCapeRot, shapes: renderPartsList(bp.torsoBackParts, sw * 0.9, inkOverride) })]
      : []),
    ...(bp.headBackParts.length > 0
      ? [makeLayer({ ind: 61, nm: 'Head_BackCustom25D', parent: ID_HAIR_B_25D, op: TOTAL_FRAMES, shapes: renderPartsList(bp.headBackParts, sw * 0.9, inkOverride) })]
      : []),

    // 2.5D & Kinematic Skeleton Pivots
    makeLayer({ ind: ID_FACE_25D, nm: 'Pivot_FaceRig25D', parent: ID_HEAD, op: TOTAL_FRAMES, p: vecT((k) => { const ht = computeHeadTurn25D(k.headTurn ?? 0); return [ht.faceDx, ht.faceDy, 0]; }), s: vecT((k) => [computeHeadTurn25D(k.headTurn ?? 0).faceSx, 100, 100]), shapes: [] }),
    makeLayer({ ind: ID_HAIR_F_25D, nm: 'Pivot_HairFront25D', parent: ID_HEAD, op: TOTAL_FRAMES, p: vecT((k) => [computeHeadTurn25D(k.headTurn ?? 0).hairFrontDx, 0, 0]), shapes: [] }),
    makeLayer({ ind: ID_HAIR_B_25D, nm: 'Pivot_HairBack25D', parent: ID_HEAD, op: TOTAL_FRAMES, p: vecT((k) => [computeHeadTurn25D(k.headTurn ?? 0).backHairDx, 0, 0]), shapes: [] }),
    makeLayer({ ind: ID_HEAD, nm: 'Pivot_Head', parent: ID_TORSO, op: TOTAL_FRAMES, p: vecT((k) => [0, HEAD_PIVOT_Y + (k.headDy ?? 0), 0]), r: scalarT((k) => k.headRot ?? 0), shapes: [] }),
    makeLayer({ ind: ID_TORSO, nm: 'Pivot_Torso', parent: ID_ROOT, op: TOTAL_FRAMES, p: stProp([0, 0, 0]), r: scalarT((k) => k.torsoRot ?? 0), shapes: [] }),
    makeLayer({ ind: ID_ROOT, nm: 'Pivot_BodyRoot', op: TOTAL_FRAMES, p: vecT((k) => [CX + (k.rootDx ?? 0), ROOT_Y + (k.rootDy ?? 0), 0]), r: scalarT((k) => k.rootRot ?? 0), s: vecT((k) => [k.bodySx ?? 100, k.bodySy ?? 100, 100]), shapes: [] }),

    // Grounded Shadow
    makeLayer({
      ind: 200, nm: 'GroundShadow', op: TOTAL_FRAMES,
      p: vecT((k) => [CX + (k.rootDx ?? 0) * 0.4, GROUND_Y + 1, 0]),
      s: vecT((k) => { const sc = Math.max(64, 100 - Math.max(0, -(k.rootDy ?? 0)) * 2.0); return [sc, sc, 100]; }),
      o: scalarT((k) => Math.max(12, 24 - Math.max(0, -(k.rootDy ?? 0)) * 0.6)),
      shapes: [filled('Shadow', buildOval(0, 0, 44, 7.5), SHADOW)],
    }),
  ];

  const doc = {
    v: '5.7.4',
    fr: FPS,
    ip: 0,
    op: TOTAL_FRAMES,
    w: W,
    h: H,
    nm: `MascotForge_PathCHumanoid_${bp.name.replace(/[^a-zA-Z0-9]+/g, '_')}`,
    ddd: 0,
    assets: [],
    layers,
  };

  if (opts?.lipSyncText && opts.lipSyncText.trim()) {
    injectVisemesIntoRiggedTalk(doc, opts.lipSyncText);
  }

  return { doc, blueprint: bp };
}

/* ── Autonomous Gemini Humanoid Skeleton Designer + Real Skia Visual QA ── */

function estimateCost(model: string, inTok: number, outTok: number): number {
  const m = model.toLowerCase();
  const isPro = m.includes('pro') && !m.includes('flash');
  const isLite = m.includes('lite');
  return inTok * (isPro ? 1.25e-6 : isLite ? 0.10e-6 : 0.30e-6) + outTok * (isPro ? 10.0e-6 : isLite ? 0.40e-6 : 2.50e-6);
}

async function callGeminiHumanoidJson(opts: {
  apiKey: string;
  model: string;
  prompt: string;
  images: Array<{ mimeType: string; dataB64: string }>;
  temperature?: number;
}) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(opts.model)}:generateContent?key=${encodeURIComponent(opts.apiKey)}`,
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
        generationConfig: { responseMimeType: 'application/json', temperature: opts.temperature ?? 0.3 },
      }),
    },
  );
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Gemini ${opts.model} HTTP ${res.status}: ${t.slice(0, 260)}`);
  }
  const data: any = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) throw new Error(`Gemini ${opts.model} returned empty JSON.`);
  const u = data?.usageMetadata ?? {};
  const inputTokens = Number(u.promptTokenCount ?? 0);
  const outputTokens = Number(u.candidatesTokenCount ?? 0) + Number(u.thoughtsTokenCount ?? 0);
  return { parsed: JSON.parse(rawText), inputTokens, outputTokens, costUsd: estimateCost(opts.model, inputTokens, outputTokens) };
}

const HUMANOID_SCHEMA_GUIDE = `EXACT BONE COORDINATE SYSTEM (CRITICAL — FOLLOW THESE EXACT PIXEL ANCHORS!):
- HEAD (` + '`headFrontParts`' + `, ` + '`headBackParts`' + `, ` + '`faceParts`' + `, ` + '`mustacheParts`' + `):
  Head center is [0, -headRy - 1] (for headRy=28, center=[0, -29], crown top≈-57, chin≈-1, ears at ±headRx).
  Eyes sit at [±(headRx*0.41), -headRy+0.5]. Mouth sits at [0, -headRy+12].
  Put giant handlebar mustaches in ` + '`mustacheParts`' + ` right around y = -headRy + 7 to -headRy + 12 (sweeping wide to x=±58 if big!).
  Put glasses (ALWAYS set "closed": true, "noFill": true on lens rings so lenses stay transparent over eyes!), bulbous nose, thick eyebrows in ` + '`faceParts`' + `.
  Put hair, forehead marks/tilak, earrings, hats/turbans in ` + '`headFrontParts`' + `. Put back hair / long curls in ` + '`headBackParts`' + `.
- TORSO (` + '`torsoFrontParts`' + ` and ` + '`torsoBackParts`' + `):
  Neck/collar top is y = -42, shoulders at x = ±torsoHalfW (≈±22), waist/belt at y = -4..+6, tunic/hem down to y = +18..+24.
  Draw layered clothing in order from BACK to FRONT inside ` + '`torsoFrontParts`' + ` (e.g. shirt/kurta/sweater base FIRST, then vest panels/sash/scarves/gold trim/pins/zippers ON TOP!).
  Put flowing capes/wings in ` + '`torsoBackParts`' + ` (they animate automatically with spring-damper physics!).
- PELVIS (` + '`pelvisParts`' + `): Hip center y = +11, width ±24 (draw dhoti drapes, skirt, belt buckles here).
- HAND PROPS (` + '`rightHandProp`' + ` / ` + '`leftHandProp`' + `): Origin [0, 0] is the wrist! +Y extends OUTWARD past the palm/fingers! Draw held wands/scepters/mugs pointing OUTWARD toward y = +25..+44 (handle near y = -16..+10).
- SHOES (` + '`shoeParts`' + `): Authored for the LEFT foot only (automatically mirrored for right!). Ankle is [0, 0], sole sits at y = +9..+12, toe points RIGHT to x = +15..+21 (curl tip upward to y=-2 for mojari slippers, or draw Crocs/sneakers + striped socks at y=-5..0!).

GOLD-STANDARD VERIFIED FEW-SHOT EXAMPLES (MATCH THIS LEVEL OF CRAFT, LAYERING & PRECISION!):
EXAMPLE 1 (Royal Advisor with Scepter, Tilak, Sweeping Mustache, Kurta, Cape & Mojari Shoes):
${JSON.stringify(ROYAL_SAGE_BLUEPRINT)}

EXAMPLE 2 (Grandpa with Round Glasses noFill:true, Giant Ginger Mustache, Puffer Vest, Star Pin & Crocs):
${JSON.stringify(COZY_GRANDPA_BLUEPRINT)}

RETURN STRICT JSON ONLY matching HumanoidVectorBlueprint (same structure as Examples 1 & 2 above).`;

export async function runPathCHumanoidDesigner(opts: {
  imageBuf: Buffer;
  mimeType: string;
  apiKey?: string;
  drawModel?: string;
  qaModel?: string;
  runVisualQa?: boolean;
}): Promise<PathCHumanoidResult> {
  const apiKey = opts.apiKey?.trim() || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Path C Humanoid Designer requires a Gemini API key.');
  }
  const drawModel = opts.drawModel?.trim().replace(/^models\//, '') || 'gemini-2.5-pro';
  const qaModel = opts.qaModel?.trim().replace(/^models\//, '') || 'gemini-2.5-flash';
  const userImgB64 = opts.imageBuf.toString('base64');
  const passes: PathCQAPass[] = [];

  const drawPrompt = `You are a Principal 2D Vector Character Rigger (Pixar / Duolingo / Adobe Animate studio quality).
Study the uploaded full-body character carefully and replicate EVERY iconic visual detail onto our articulated Phase B Humanoid IK Skeleton:
- Exact head shape (bald vs hair), forehead marks, earrings, glasses, nose shape, eyebrows, and mustache/beard!
- Exact layered outfit (kurta/vest/sweater/jacket, gold trim, waist sash, scarves, cape, pins, dhoti/cuffed pants)!
- Exact held hand prop (scepter/wand/mug) and exact shoes (curled mojari slippers, Crocs, sneakers)!

${HUMANOID_SCHEMA_GUIDE}`;

  const p1 = await callGeminiHumanoidJson({
    apiKey,
    model: drawModel,
    prompt: drawPrompt,
    images: [{ mimeType: opts.mimeType, dataB64: userImgB64 }],
  });

  let bp = normalizeHumanoidBlueprint(p1.parsed);
  let compiled = compileHumanoidBlueprintToLottie(bp);
  const p1Png = await renderStickerSheetPng(compiled.doc, {
    frames: [15, 148, 266, 481],
    cellSize: 220,
    cols: 2,
    transparent: false,
    bgRgba: [0.97, 0.96, 1, 1],
  });
  passes.push({
    pass: 1,
    model: drawModel,
    inputTokens: p1.inputTokens,
    outputTokens: p1.outputTokens,
    costUsd: Math.round(p1.costUsd * 10000) / 10000,
    previewPngDataUrl: `data:image/png;base64,${p1Png.toString('base64')}`,
  });

  if (opts.runVisualQa !== false) {
    const qaPrompt = `Visual QA Pass on your Humanoid Vector Replica!
IMAGE 1 = user's target character photo.
IMAGE 2 = REAL Skia Skottie 2×2 render of your Pass 1 HumanoidVectorBlueprint.
Pass 1 JSON:
${JSON.stringify(bp)}

Compare IMAGE 2 against IMAGE 1 critically: fix any misaligned mustache, glasses, nose, outfit drape, cape, hand prop, or shoe shape, and enrich missing details so it looks like a faithful studio replica!
Return STRICT JSON ONLY:
{
  "likenessScore": 8.8,
  "critique": "1-2 sentences describing exact visual improvements made",
  "blueprint": { ...complete updated HumanoidVectorBlueprint... }
}

${HUMANOID_SCHEMA_GUIDE}`;

    const p2 = await callGeminiHumanoidJson({
      apiKey,
      model: qaModel,
      prompt: qaPrompt,
      images: [
        { mimeType: opts.mimeType, dataB64: userImgB64 },
        { mimeType: 'image/png', dataB64: p1Png.toString('base64') },
      ],
      temperature: 0.25,
    });

    bp = normalizeHumanoidBlueprint(p2.parsed?.blueprint ?? p2.parsed);
    compiled = compileHumanoidBlueprintToLottie(bp);
    const p2Png = await renderStickerSheetPng(compiled.doc, {
      frames: [15, 148, 266, 481],
      cellSize: 220,
      cols: 2,
      transparent: false,
      bgRgba: [0.97, 0.96, 1, 1],
    });
    passes.push({
      pass: 2,
      model: qaModel,
      likenessScore: typeof p2.parsed?.likenessScore === 'number' ? p2.parsed.likenessScore : undefined,
      critique: typeof p2.parsed?.critique === 'string' ? p2.parsed.critique : 'Refined character likeness & accessories.',
      inputTokens: p2.inputTokens,
      outputTokens: p2.outputTokens,
      costUsd: Math.round(p2.costUsd * 10000) / 10000,
      previewPngDataUrl: `data:image/png;base64,${p2Png.toString('base64')}`,
    });
  }

  return {
    engine: 'path_c_humanoid_designer',
    blueprint: bp,
    passes,
    totalInputTokens: passes.reduce((s, x) => s + x.inputTokens, 0),
    totalOutputTokens: passes.reduce((s, x) => s + x.outputTokens, 0),
    estimatedCostUsd: Math.round(passes.reduce((s, x) => s + x.costUsd, 0) * 10000) / 10000,
    lottie: compiled.doc,
  };
}
