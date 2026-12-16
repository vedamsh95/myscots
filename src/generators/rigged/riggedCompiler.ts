/**
 * Multi-Style Phase B Studio Mascot Compiler v2 (`multiStyleMascotCompiler.ts`)
 *
 * Completely rebuilt for:
 *   1. TRUE SEAMLESS UNION JOINTS (zero dark elbow/knee/wrist seam lines!):
 *        • Open side-rail strokes + zero-stroke circular joint-blend fills at every elbow & knee
 *        • Zero-wrist-seam open palm contours overlapping smoothly onto seamless forearms
 *   2. MASSIVE SILHOUETTE & PROPORTION CONTRAST across 5 distinct sellable art styles:
 *        • `neo_duolingo_flat` — Tall sleek 1:2.7 editorial vector, 0px outlines, small pill head, long slender limbs, 50/50 split lighting
 *        • `rubberhose_retro`  — 1930s Cuphead ink cartoon, wide squash head, pie-cut Pac-Man eyes, tiny pear torso, continuous black noodle limbs, GIANT white 4-finger gloves & bulbous shoes
 *        • `chibi_anime_cel`   — Giant 1:1.15 V-chin anime head, massive winged-lash jewel eyes, spiky layered bangs + spring ahoge, tiny petite chibi body
 *        • `clay_plush_3d`     — Zero-outline plump spherical designer vinyl toy, softbox speculars, rim glow, bead-button eyes, chubby stubby plush limbs
 *        • `wuggo_gouache`     — Canonical cozy storybook gouache chibi, hue-matched contours, Wuggi-Glass eyes
 *   3. FULL PHASE B PHYSICS on EVERY style:
 *        • Analytic 2-Bone IK arms + Grounded Flat-Floor 2-Bone IK legs & counter-rotating shoes
 *        • 2.5D Spherical Head Turns + Procedural Spring-Damper Secondary Physics
 *        • 7 Full-Body States (820f @ 60fps), 100% Skottie-safe (all `ty: 4`, zero `el`/`rc`)
 */

import {
  normalizeCharacterDna,
  type ArtStyleId,
  type CharacterDNA,
  type RiggedDnaConfig,
} from '../../dna/characterDna';
import {
  deriveOklchRamp,
  hexToRgba,
  type GouacheRamp,
  type RGBA,
} from '../../dna/oklchPalette';
import {
  computeHeadTurn25D,
  simulateSpringSecondaryTrack,
  solveGroundedFootIK,
  solveTwoBoneIK,
  type Vec2Obj,
} from '../../engine/rigPhysicsEngine';
import { injectVisemesIntoRiggedTalk } from '../../engine/visemeEngine';

const W = 240;
const H = 240;
const FPS = 60;
const TOTAL_FRAMES = 820;

const STATE_SEGMENTS = [
  { start: 0, end: 120, loop: true },
  { start: 121, end: 240, loop: true },
  { start: 241, end: 360, loop: true },
  { start: 361, end: 480, loop: true },
  { start: 481, end: 600, loop: true },
  { start: 601, end: 720, loop: true },
  { start: 721, end: 820, loop: false },
] as const;

type Vec2 = [number, number];
interface BezierShape { c: boolean; v: Vec2[]; i: Vec2[]; o: Vec2[]; }
type EasePreset = 'smooth' | 'snappy' | 'bounce' | 'linear' | 'hold';
type EyeMode = 'normal' | 'blink' | 'happy' | 'wink' | 'wince' | 'deadpan';
type MouthMode = 'smile' | 'eee' | 'aah' | 'ooh' | 'laugh' | 'think' | 'gasp';
type HandMode = 'relaxed' | 'open' | 'fist' | 'special';

const r2 = (n: number) => Math.round(n * 100) / 100;
const stProp = <T,>(k: T) => ({ a: 0, k });

function cleanShape(s: BezierShape): BezierShape {
  return {
    c: s.c,
    v: s.v.map(([x, y]) => [r2(x), r2(y)]),
    i: s.i.map(([x, y]) => [r2(x), r2(y)]),
    o: s.o.map(([x, y]) => [r2(x), r2(y)]),
  };
}
function mirrorX(s: BezierShape): BezierShape {
  return { c: s.c, v: s.v.map(([x, y]) => [-x, y]), i: s.i.map(([x, y]) => [-x, y]), o: s.o.map(([x, y]) => [-x, y]) };
}
function buildOval(cx: number, cy: number, rx: number, ry: number): BezierShape {
  const kx = rx * 0.56, ky = ry * 0.56;
  return {
    c: true,
    v: [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]],
    i: [[-kx, 0], [0, -ky], [kx, 0], [0, ky]],
    o: [[kx, 0], [0, ky], [-kx, 0], [0, -ky]],
  };
}
function buildCapsuleY(len: number, rTop: number, rBot: number): BezierShape {
  const kt = rTop * 0.56, kb = rBot * 0.56;
  return {
    c: true,
    v: [[0, -rTop], [rTop, 0], [rBot, len], [0, len + rBot], [-rBot, len], [-rTop, 0]],
    i: [[-kt, 0], [0, -kt], [0, -len * 0.3], [kb, 0], [0, kb], [0, len * 0.3]],
    o: [[kt, 0], [0, len * 0.3], [0, kb], [-kb, 0], [0, -len * 0.3], [0, -kt]],
  };
}

/**
 * SEAMLESS UNION LIMB BUILDER (ZERO visible elbow / knee / wrist seam lines!):
 *   - Draws ONLY the left and right open side rails as strokes (NO horizontal bar across top or bottom joint!)
 *   - Draws a full smooth zero-stroke fill capsule with rounded joint caps that blend invisibly into adjacent bone!
 */
function buildSeamlessLimb(
  nm: string,
  len: number,
  rTop: number,
  rBot: number,
  fillC: RGBA,
  strokeC: RGBA,
  sw: number,
  opts?: { closeTop?: boolean; glossC?: RGBA; splitShadeC?: RGBA },
) {
  const shapes: unknown[] = [];
  if (sw > 0.05) {
    const railL: BezierShape = { c: false, v: [[-rTop, 0], [-rBot, len]], i: [[0, 0], [0, -len * 0.3]], o: [[0, len * 0.3], [0, 0]] };
    const railR: BezierShape = { c: false, v: [[rTop, 0], [rBot, len]], i: [[0, 0], [0, -len * 0.3]], o: [[0, len * 0.3], [0, 0]] };
    shapes.push(grp(`${nm}_RailL`, [shPath(stProp(cleanShape(railL))), st(strokeC, sw)]));
    shapes.push(grp(`${nm}_RailR`, [shPath(stProp(cleanShape(railR))), st(strokeC, sw)]));
    if (opts?.closeTop) {
      const capTop: BezierShape = { c: false, v: [[-rTop, 0], [0, -rTop], [rTop, 0]], i: [[0, 0], [-rTop * 0.56, 0], [0, -rTop * 0.56]], o: [[0, -rTop * 0.56], [rTop * 0.56, 0], [0, 0]] };
      shapes.push(grp(`${nm}_CapT`, [shPath(stProp(cleanShape(capTop))), st(strokeC, sw)]));
    }
  }
  if (opts?.glossC) {
    shapes.push(filled(`${nm}_Gloss`, buildOval(-rTop * 0.32, len * 0.36, Math.max(1.6, rTop * 0.28), len * 0.34), opts.glossC, 55));
  }
  if (opts?.splitShadeC) {
    const splitHalf: BezierShape = {
      c: true,
      v: [[0, -rTop * 0.8], [rTop, 0], [rBot, len], [0, len + rBot * 0.8]],
      i: [[0, 0], [0, -rTop * 0.4], [0, -len * 0.3], [rBot * 0.5, 0]],
      o: [[rTop * 0.5, 0], [0, len * 0.3], [0, rBot * 0.4], [0, 0]],
    };
    shapes.push(filled(`${nm}_Split`, splitHalf, opts.splitShadeC, 52));
  }
  // Smooth zero-stroke joint-union fill (blends seamlessly at both ends with ZERO dark ring!)
  shapes.push(filled(`${nm}_Fill`, buildCapsuleY(len, rTop, rBot), fillC));
  return shapes;
}

function easePair(preset: EasePreset): { i: [number, number]; o: [number, number] } {
  switch (preset) {
    case 'snappy': return { o: [0.22, 0.0], i: [0.18, 1.0] };
    case 'bounce': return { o: [0.18, 0.0], i: [0.14, 1.0] };
    case 'linear': return { o: [0.5, 0.5], i: [0.5, 0.5] };
    case 'hold': return { o: [0.0, 0.0], i: [1.0, 1.0] };
    default: return { o: [0.42, 0.0], i: [0.58, 1.0] };
  }
}

function pruneConsecutive<T extends { t: number; ease?: EasePreset }>(keys: T[], sig: (k: T) => string): T[] {
  if (keys.length <= 2) return keys;
  const sigs = keys.map(sig);
  const out: T[] = [keys[0]];
  for (let i = 1; i < keys.length - 1; i++) {
    const isHold = keys[i].ease === 'hold' || keys[i - 1].ease === 'hold';
    if (sigs[i] !== sigs[i - 1] || sigs[i] !== sigs[i + 1] || isHold) out.push(keys[i]);
  }
  out.push(keys[keys.length - 1]);
  return out;
}

function animScalar(raw: Array<{ t: number; s: number; ease?: EasePreset }>) {
  const keys = pruneConsecutive(raw.map((k) => ({ ...k, s: r2(k.s) })), (k) => String(k.s));
  if (keys.length <= 1 || keys.every((k) => k.s === keys[0].s)) return stProp(keys[0]?.s ?? 0);
  return {
    a: 1,
    k: keys.map((kf, idx) => {
      if (idx === keys.length - 1) return { t: kf.t, s: [kf.s] };
      if (kf.ease === 'hold') return { t: kf.t, s: [kf.s], h: 1 };
      const ep = easePair(kf.ease ?? 'smooth');
      return { t: kf.t, s: [kf.s], i: { x: [ep.i[0]], y: [ep.i[1]] }, o: { x: [ep.o[0]], y: [ep.o[1]] } };
    }),
  };
}

function animVec(raw: Array<{ t: number; s: number[]; ease?: EasePreset }>) {
  const keys = pruneConsecutive(raw.map((k) => ({ ...k, s: k.s.map(r2) })), (k) => k.s.join(','));
  if (keys.length <= 1 || keys.every((k) => k.s.join(',') === keys[0].s.join(','))) return stProp(keys[0]?.s ?? [0, 0, 0]);
  return {
    a: 1,
    k: keys.map((kf, idx) => {
      if (idx === keys.length - 1) return { t: kf.t, s: kf.s };
      if (kf.ease === 'hold') return { t: kf.t, s: kf.s, h: 1 };
      const ep = easePair(kf.ease ?? 'smooth');
      const d = kf.s.length;
      return { t: kf.t, s: kf.s, i: { x: Array(d).fill(ep.i[0]), y: Array(d).fill(ep.i[1]) }, o: { x: Array(d).fill(ep.o[0]), y: Array(d).fill(ep.o[1]) } };
    }),
  };
}

function shPath(ks: unknown, nm = 'Path') { return { ty: 'sh', d: 1, ks, nm }; }
function fl(c: RGBA, o = 100) { return { ty: 'fl', c: stProp(c), o: stProp(o), r: 1, bm: 0, nm: 'Fill' }; }
function st(c: RGBA, w: number, o = 100) { return { ty: 'st', c: stProp(c), o: stProp(o), w: stProp(w), lc: 2, lj: 2, ml: 4, bm: 0, nm: 'Stroke' }; }
function grp(nm: string, items: unknown[]) {
  return { ty: 'gr', nm, it: [...items, { ty: 'tr', p: stProp([0, 0]), a: stProp([0, 0]), s: stProp([100, 100]), r: stProp(0), o: stProp(100) }] };
}
function filled(nm: string, shape: BezierShape, fillC: RGBA, fillO = 100) {
  return grp(nm, [shPath(stProp(cleanShape(shape))), fl(fillC, fillO)]);
}
function styledShape(nm: string, shape: BezierShape, fillC: RGBA, strokeC: RGBA, sw: number, fillO = 100) {
  const path = shPath(stProp(cleanShape(shape)));
  if (sw <= 0.05) return grp(nm, [path, fl(fillC, fillO)]);
  return grp(nm, [path, st(strokeC, sw), fl(fillC, fillO)]);
}
function makeLayer(opts: {
  ind: number; nm: string; parent?: number;
  p?: unknown; a?: unknown; s?: unknown; r?: unknown; o?: unknown;
  shapes: unknown[];
}) {
  const layer: Record<string, unknown> = {
    ddd: 0, ind: opts.ind, ty: 4, nm: opts.nm, sr: 1, ao: 0, ip: 0, op: TOTAL_FRAMES, st: 0, bm: 0,
    ks: { o: opts.o ?? stProp(100), r: opts.r ?? stProp(0), p: opts.p ?? stProp([0, 0, 0]), a: opts.a ?? stProp([0, 0, 0]), s: opts.s ?? stProp([100, 100, 100]) },
    shapes: opts.shapes,
  };
  if (opts.parent !== undefined) layer.parent = opts.parent;
  return layer;
}

/* ── 5 MASSIVELY CONTRASTING PROPORTION & STYLE PROFILES ───────────────── */

interface StyleAnatomy {
  id: ArtStyleId;
  strokeWidth: number;
  detailStrokeWidth: number;
  inkOverride?: RGBA;
  // Radical skeleton proportions (NOT clones!)
  rootY: number;
  torsoTopY: number;
  torsoBotY: number;
  torsoHalfW: number;
  waistHalfW: number;
  headPivotY: number;
  headCy: number;
  headRx: number;
  headRy: number;
  eyeDx: number;
  eyeYOffset: number;
  shoulderDx: number;
  shoulderY: number;
  hipDx: number;
  hipY: number;
  upperArmLen: number;
  forearmLen: number;
  armRadius: number;
  thighLen: number;
  shinAnkleLen: number;
  legRadius: number;
  rubberhose: boolean;
}

const RETRO_INK: RGBA = [0.106, 0.086, 0.149, 1];
const RETRO_GLOVE: RGBA = [0.992, 0.976, 0.941, 1];
const WHITE: RGBA = [1, 1, 1, 1];
const MOUTH_DARK: RGBA = [0.345, 0.133, 0.141, 1];
const TONGUE: RGBA = [0.941, 0.447, 0.494, 1];
const SOLE: RGBA = [0.973, 0.957, 0.929, 1];
const SHADOW: RGBA = [0.463, 0.365, 0.855, 1];
const FX_CORAL: RGBA = [0.961, 0.408, 0.514, 1];
const FX_VIOLET: RGBA = [0.545, 0.361, 0.965, 1];
const FX_MINT: RGBA = [0.180, 0.769, 0.557, 1];
const FX_SKY: RGBA = [0.369, 0.784, 0.980, 1];

function getStyleAnatomy(style: ArtStyleId): StyleAnatomy {
  switch (style) {
    case 'neo_duolingo_flat':
      // TALL SLEEK 1:2.7 EDITORIAL VECTOR (Small geometric head, LONG slender body & long limbs, 0px outlines!)
      return {
        id: style,
        strokeWidth: 0,
        detailStrokeWidth: 0,
        rootY: 146,
        torsoTopY: -50,
        torsoBotY: 14,
        torsoHalfW: 20,
        waistHalfW: 16,
        headPivotY: -56,
        headCy: -25,
        headRx: 22.5,
        headRy: 26,
        eyeDx: 8.5,
        eyeYOffset: 0.5,
        shoulderDx: 21,
        shoulderY: -40,
        hipDx: 10.5,
        hipY: 10,
        upperArmLen: 24,
        forearmLen: 22,
        armRadius: 5.2,
        thighLen: 24,
        shinAnkleLen: 25,
        legRadius: 6.4,
        rubberhose: false,
      };
    case 'rubberhose_retro':
      // 1930s CUPHEAD RUBBERHOSE (Wide squash head, tiny pinched pear waist, LONG thin black noodle limbs, GIANT white gloves & GIANT shoes!)
      return {
        id: style,
        strokeWidth: 3.4,
        detailStrokeWidth: 2.5,
        inkOverride: RETRO_INK,
        rootY: 148,
        torsoTopY: -36,
        torsoBotY: 14,
        torsoHalfW: 16,
        waistHalfW: 21,
        headPivotY: -40,
        headCy: -26,
        headRx: 33,
        headRy: 24,
        eyeDx: 9.8,
        eyeYOffset: -1.5,
        shoulderDx: 16.5,
        shoulderY: -28,
        hipDx: 11.5,
        hipY: 11,
        upperArmLen: 22,
        forearmLen: 21,
        armRadius: 3.9,
        thighLen: 22,
        shinAnkleLen: 23,
        legRadius: 4.1,
        rubberhose: true,
      };
    case 'chibi_anime_cel':
      // GIANT-HEAD 1:1.15 KAWAII ANIME CHIBI (MASSIVE 37×35 V-chin head + giant jewel eyes on TINY petite body!)
      return {
        id: style,
        strokeWidth: 2.0,
        detailStrokeWidth: 1.7,
        rootY: 166,
        torsoTopY: -29,
        torsoBotY: 11,
        torsoHalfW: 15,
        waistHalfW: 13.5,
        headPivotY: -33,
        headCy: -37,
        headRx: 37.5,
        headRy: 35.5,
        eyeDx: 15.2,
        eyeYOffset: 3.0,
        shoulderDx: 15.5,
        shoulderY: -22,
        hipDx: 8.5,
        hipY: 9,
        upperArmLen: 14,
        forearmLen: 13,
        armRadius: 4.8,
        thighLen: 14,
        shinAnkleLen: 15,
        legRadius: 5.6,
        rubberhose: false,
      };
    case 'clay_plush_3d':
      // CHUBBY SPHERICAL DESIGNER VINYL TOY (Zero outlines, round marshmallow torso, stubby chubby limbs, glossy bead eyes!)
      return {
        id: style,
        strokeWidth: 0,
        detailStrokeWidth: 0,
        rootY: 160,
        torsoTopY: -33,
        torsoBotY: 16,
        torsoHalfW: 25,
        waistHalfW: 25,
        headPivotY: -37,
        headCy: -34,
        headRx: 36,
        headRy: 32,
        eyeDx: 13.0,
        eyeYOffset: 1.8,
        shoulderDx: 24.5,
        shoulderY: -24,
        hipDx: 13.5,
        hipY: 12,
        upperArmLen: 15.5,
        forearmLen: 14,
        armRadius: 7.4,
        thighLen: 15,
        shinAnkleLen: 16,
        legRadius: 8.6,
        rubberhose: false,
      };
    case 'wuggo_gouache':
    default:
      // CANONICAL COZY STORYBOOK GOUACHE CHIBI (Balanced 1:1.65, seamless elbows/knees, Wuggi-Glass eyes!)
      return {
        id: 'wuggo_gouache',
        strokeWidth: 3.0,
        detailStrokeWidth: 2.5,
        rootY: 154,
        torsoTopY: -38,
        torsoBotY: 15,
        torsoHalfW: 22,
        waistHalfW: 21,
        headPivotY: -42,
        headCy: -32,
        headRx: 31.5,
        headRy: 30.5,
        eyeDx: 11.8,
        eyeYOffset: 1.5,
        shoulderDx: 22.0,
        shoulderY: -28,
        hipDx: 12.2,
        hipY: 12,
        upperArmLen: 19,
        forearmLen: 17,
        armRadius: 6.4,
        thighLen: 18,
        shinAnkleLen: 19,
        legRadius: 8.0,
        rubberhose: false,
      };
  }
}

/* ── Phase B Full-Physics 7-State Keyframes (Scaled Automatically to Each Anatomy!) */

interface ProPoseKF {
  t: number; ease?: EasePreset;
  rootDx?: number; rootDy?: number; rootRot?: number; bodySx?: number; bodySy?: number;
  torsoRot?: number; headRot?: number; headDy?: number; headTurn?: number;
  armRUpper?: number; armRFore?: number; armRTarget?: Vec2Obj; armRBend?: 1 | -1; armRHandRot?: number; armRHand?: HandMode;
  armLUpper?: number; armLFore?: number; armLTarget?: Vec2Obj; armLBend?: 1 | -1; armLHandRot?: number; armLHand?: HandMode;
  groundedFeet?: boolean; stanceSpreadX?: number;
  legRUpper?: number; legRLower?: number; legLUpper?: number; legLLower?: number;
  eyeMode?: EyeMode; gazeX?: number; gazeY?: number; browLift?: number; mouth?: MouthMode;
  fwLSc?: number; fwLOpa?: number; fwRSc?: number; fwROpa?: number;
  hypeOpa?: number; hypeSc?: number; sweatOpa?: number; sweatDy?: number; thinkOpa?: number;
}

interface ResolvedKF extends ProPoseKF {
  rArmRUpper: number; rArmRFore: number;
  rArmLUpper: number; rArmLFore: number;
  rLegRUpper: number; rLegRLower: number;
  rLegLUpper: number; rLegLLower: number;
  rShoeRRot: number; rShoeLRot: number;
}

function buildPhysicsKeyframes(spec: RiggedDnaConfig, A: StyleAnatomy): ResolvedKF[] {
  const isCool = spec.personality === 'cool_hype';
  const NEUTRAL_ANKLE_Y = A.hipY + A.thighLen + A.shinAnkleLen - 1.5;
  const reachScale = (A.upperArmLen + A.forearmLen) / 38;

  const base: Omit<ProPoseKF, 't'> = {
    rootDx: 0, rootDy: 0, rootRot: 0, bodySx: 100, bodySy: 100,
    torsoRot: 0, headRot: 0, headDy: 0, headTurn: 0,
    armRUpper: 18, armRFore: -16, armRHandRot: -4, armRHand: 'relaxed',
    armLUpper: -18, armLFore: 16, armLHandRot: 4, armLHand: 'relaxed',
    groundedFeet: true, stanceSpreadX: 0,
    eyeMode: 'normal', gazeX: 0, gazeY: 0, browLift: 0, mouth: 'smile',
    fwLSc: 10, fwLOpa: 0, fwRSc: 10, fwROpa: 0,
    hypeOpa: 0, hypeSc: 76, sweatOpa: 0, sweatDy: 0, thinkOpa: 0,
  };
  const p = (t: number, ov: Partial<ProPoseKF> = {}): ProPoseKF => ({ ...base, ...ov, t });

  const hipTargetL: Vec2Obj = { x: A.torsoHalfW - 2, y: 0 };
  const hipTargetR: Vec2Obj = { x: -(A.torsoHalfW - 2), y: 2 };
  const saluteTargetL: Vec2Obj = { x: A.shoulderDx + 18 * reachScale, y: A.shoulderY - 14 * reachScale };

  const raw: ProPoseKF[] = [
    // 1. IDLE [0, 120]
    p(0, { headTurn: 0 }),
    p(28, { rootDy: 1.4, bodySx: 101.4, bodySy: 98.6, torsoRot: -1.6, headRot: 2.2, headTurn: 0.54, armRUpper: 22, armRFore: -18, armLUpper: -15, armLFore: 12, gazeX: 2.0 }),
    p(46, { rootDy: 0.7, headTurn: 0.36, eyeMode: 'blink', ease: 'hold' }),
    p(51, { rootDy: 0.4, headTurn: 0.22, eyeMode: 'normal' }),
    p(74, { rootDy: -1.0, bodySx: 99, bodySy: 101, torsoRot: 1.8, headRot: -2.2, headTurn: -0.54, armRUpper: 15, armRFore: -12, armLUpper: -22, armLFore: 18, gazeX: -2.0 }),
    p(98, { rootDy: 0.8, headTurn: -0.1, eyeMode: 'blink', ease: 'hold' }),
    p(103, { rootDy: 0.5, eyeMode: 'normal', ease: 'hold' }),
    p(108, { rootDy: 0.2, eyeMode: 'blink', ease: 'hold' }),
    p(113, { rootDy: 0.1, eyeMode: 'normal' }),
    p(120, { headTurn: 0 }),

    // 2. WAVE_HELLO [121, 240]
    ...(isCool
      ? [
          p(121, { torsoRot: -3, headRot: 3.5, headTurn: -0.35, armRTarget: hipTargetR, armRBend: 1, armLTarget: saluteTargetL, armLBend: 1, armLHand: 'special', armLHandRot: -8, browLift: 1.8, mouth: 'smile', ease: 'snappy' }),
          p(144, { rootDy: 1.4, torsoRot: -4.5, headRot: 5, headTurn: -0.55, armRTarget: hipTargetR, armRBend: 1, armLTarget: { x: saluteTargetL.x - 3, y: saluteTargetL.y - 3 }, armLBend: 1, armLHand: 'special', armLHandRot: -12, eyeMode: 'wink', browLift: 2.4, mouth: 'eee' }),
          p(174, { rootDy: -0.8, torsoRot: -2, headRot: 2, headTurn: -0.22, armRTarget: hipTargetR, armRBend: 1, armLTarget: { x: saluteTargetL.x + 4, y: saluteTargetL.y + 2 }, armLBend: 1, armLHand: 'special', armLHandRot: 12, eyeMode: 'normal', browLift: 1.6, mouth: 'smile', ease: 'bounce' }),
          p(204, { rootDy: 1.4, torsoRot: -4.5, headRot: 5, headTurn: -0.52, armRTarget: hipTargetR, armRBend: 1, armLTarget: { x: saluteTargetL.x - 3, y: saluteTargetL.y - 3 }, armLBend: 1, armLHand: 'special', armLHandRot: -12, eyeMode: 'wink', browLift: 2.2, mouth: 'eee' }),
          p(240, { torsoRot: -3, headRot: 3.5, headTurn: -0.35, armRTarget: hipTargetR, armRBend: 1, armLTarget: saluteTargetL, armLBend: 1, armLHand: 'special', armLHandRot: -8, browLift: 1.8, mouth: 'smile' }),
        ]
      : [
          p(121, { torsoRot: 3, headRot: -3.5, headTurn: 0.35, armRUpper: 112, armRFore: 46, armRHand: 'open', armLTarget: hipTargetL, armLBend: -1, browLift: 1.6, mouth: 'eee', ease: 'snappy' }),
          p(144, { rootDy: 1.4, torsoRot: 5, headRot: -5.5, headTurn: 0.56, armRUpper: 122, armRFore: 22, armRHandRot: -16, armRHand: 'open', armLTarget: hipTargetL, armLBend: -1, browLift: 2.4, mouth: 'eee' }),
          p(174, { rootDy: -0.8, torsoRot: 2, headRot: -2, headTurn: 0.22, armRUpper: 114, armRFore: 64, armRHandRot: 14, armRHand: 'open', armLTarget: hipTargetL, armLBend: -1, eyeMode: 'happy', browLift: 1.8, mouth: 'smile' }),
          p(204, { rootDy: 1.2, torsoRot: 5, headRot: -5.5, headTurn: 0.52, armRUpper: 122, armRFore: 22, armRHandRot: -16, armRHand: 'open', armLTarget: hipTargetL, armLBend: -1, eyeMode: 'normal', browLift: 2.2, mouth: 'eee' }),
          p(240, { torsoRot: 3, headRot: -3.5, headTurn: 0.35, armRUpper: 112, armRFore: 46, armRHand: 'open', armLTarget: hipTargetL, armLBend: -1, browLift: 1.6, mouth: 'eee' }),
        ]),

    // 3. TALK [241, 360]
    p(241, { rootDy: 0.8, torsoRot: -3.5, headRot: 3, headTurn: 0.62, armRUpper: 42, armRFore: 74, armRHandRot: -12, armRHand: 'open', armLUpper: -30, armLFore: -42, armLHandRot: 8, armLHand: 'open', gazeX: 2.2, browLift: 1.6, mouth: 'aah', ease: 'snappy' }),
    p(266, { rootDy: 1.8, torsoRot: -5, headRot: 4.5, headTurn: 0.80, armRUpper: 54, armRFore: 66, armRHandRot: -18, armRHand: 'open', armLUpper: -26, armLFore: -34, armLHandRot: 6, armLHand: 'open', gazeX: 2.5, browLift: 2.4, mouth: 'ooh' }),
    p(296, { rootDy: 1.6, torsoRot: 4.5, headRot: -4, headTurn: -0.76, armRUpper: 28, armRFore: 38, armRHandRot: -6, armRHand: 'open', armLUpper: -54, armLFore: -70, armLHandRot: 18, armLHand: 'open', gazeX: -2.2, browLift: 2.0, mouth: 'eee' }),
    p(328, { rootDy: 1.8, torsoRot: -4, headRot: 3.5, headTurn: 0.68, armRUpper: 48, armRFore: 72, armRHandRot: -14, armRHand: 'open', armLUpper: -34, armLFore: -46, armLHandRot: 10, armLHand: 'open', gazeX: 2.0, browLift: 1.8, mouth: 'aah' }),
    p(360, { rootDy: 0.8, torsoRot: -3.5, headRot: 3, headTurn: 0.62, armRUpper: 42, armRFore: 74, armRHandRot: -12, armRHand: 'open', armLUpper: -30, armLFore: -42, armLHandRot: 8, armLHand: 'open', gazeX: 2.2, browLift: 1.6, mouth: 'aah' }),

    // 4. FIST_PUMP [361, 480]
    p(361, { rootDy: 6.5, bodySx: 102.2, bodySy: 97.8, headDy: 1.6, headTurn: 0, groundedFeet: true, stanceSpreadX: 4.0, armRUpper: 56, armRFore: 72, armRHand: 'fist', armLUpper: -56, armLFore: -72, armLHand: 'fist', browLift: 1.2, mouth: 'eee', hypeOpa: 0, hypeSc: 74, ease: 'snappy' }),
    p(384, { rootDy: -12.5, bodySx: 97.5, bodySy: 103, torsoRot: -3, headRot: 4, headTurn: 0.36, groundedFeet: false, legRUpper: 26, legRLower: -42, legLUpper: -22, legLLower: 38, armRUpper: 124, armRFore: 22, armRHand: 'fist', armLUpper: -124, armLFore: -22, armLHand: 'fist', eyeMode: 'happy', browLift: 3.4, mouth: 'laugh', hypeOpa: 98, hypeSc: 108, ease: 'bounce' }),
    p(410, { rootDy: 6.0, bodySx: 102.2, bodySy: 97.8, headTurn: -0.2, groundedFeet: true, stanceSpreadX: 3.8, armRUpper: 90, armRFore: 52, armRHand: 'fist', armLUpper: -90, armLFore: -52, armLHand: 'fist', browLift: 2.4, mouth: 'aah', hypeOpa: 48, hypeSc: 95, ease: 'snappy' }),
    p(438, { rootDy: -11.0, bodySx: 97.5, bodySy: 103, torsoRot: 3.5, headRot: -4.5, headTurn: -0.38, groundedFeet: false, legRUpper: 22, legRLower: -38, legLUpper: -26, legLLower: 42, armRUpper: 126, armRFore: 20, armRHand: 'fist', armLUpper: -124, armLFore: -22, armLHand: 'fist', eyeMode: 'happy', browLift: 3.6, mouth: 'laugh', hypeOpa: 100, hypeSc: 112, ease: 'bounce' }),
    p(480, { rootDy: 6.5, bodySx: 102.2, bodySy: 97.8, headDy: 1.6, headTurn: 0, groundedFeet: true, stanceSpreadX: 4.0, armRUpper: 56, armRFore: 72, armRHand: 'fist', armLUpper: -56, armLFore: -72, armLHand: 'fist', browLift: 1.2, mouth: 'eee', hypeOpa: 0, hypeSc: 74 }),

    // 5. VICTORY_DANCE [481, 600]
    p(481, { rootDx: -4, rootDy: -7.5, rootRot: -4, torsoRot: -6, headRot: 8, headTurn: 0.60, groundedFeet: false, legRUpper: 14, legRLower: -24, legLUpper: -26, legLLower: 46, armRUpper: 132, armRFore: 24, armRHand: 'special', armLUpper: -54, armLFore: -76, armLHand: 'fist', eyeMode: 'happy', browLift: 2.8, mouth: 'laugh', fwLSc: 20, fwLOpa: 0, fwRSc: 104, fwROpa: 96, ease: 'bounce' }),
    p(510, { rootDx: 0, rootDy: 4.5, bodySx: 102, bodySy: 98, headTurn: 0, groundedFeet: true, stanceSpreadX: 3.0, armRUpper: 94, armRFore: 50, armRHand: 'special', armLUpper: -94, armLFore: -50, armLHand: 'fist', eyeMode: 'happy', mouth: 'eee', fwLSc: 74, fwLOpa: 90, fwRSc: 124, fwROpa: 0 }),
    p(538, { rootDx: 5, rootDy: -8.0, rootRot: 4, bodySx: 97.5, bodySy: 102.5, torsoRot: 6, headRot: -8, headTurn: -0.60, groundedFeet: false, legRUpper: 26, legRLower: -46, legLUpper: -14, legLLower: 24, armRUpper: 54, armRFore: 76, armRHand: 'fist', armLUpper: -132, armLFore: -24, armLHand: 'special', eyeMode: 'happy', browLift: 3.0, mouth: 'laugh', fwLSc: 110, fwLOpa: 98, fwRSc: 20, fwROpa: 0, ease: 'bounce' }),
    p(572, { rootDx: 0, rootDy: 4.2, bodySx: 102, bodySy: 98, headTurn: 0, groundedFeet: true, stanceSpreadX: 3.0, armRUpper: 94, armRFore: 50, armRHand: 'fist', armLUpper: -94, armLFore: -50, armLHand: 'special', eyeMode: 'happy', mouth: 'eee', fwLSc: 124, fwLOpa: 0, fwRSc: 74, fwROpa: 90 }),
    p(600, { rootDx: -4, rootDy: -7.5, rootRot: -4, torsoRot: -6, headRot: 8, headTurn: 0.60, groundedFeet: false, legRUpper: 14, legRLower: -24, legLUpper: -26, legLLower: 46, armRUpper: 132, armRFore: 24, armRHand: 'special', armLUpper: -54, armLFore: -76, armLHand: 'fist', eyeMode: 'happy', browLift: 2.8, mouth: 'laugh', fwLSc: 20, fwLOpa: 0, fwRSc: 104, fwROpa: 96 }),

    // 6. THINKING [601, 720]
    p(601, { rootDx: 1.5, rootDy: 1.5, torsoRot: 4.5, headRot: -6, headTurn: 0.76, groundedFeet: true, stanceSpreadX: 1.5, armRUpper: 40, armRFore: -146, armRHandRot: -12, armLTarget: hipTargetL, armLBend: -1, eyeMode: isCool ? 'deadpan' : 'normal', gazeX: 2.6, gazeY: -2.0, mouth: 'think', thinkOpa: 92 }),
    p(652, { rootDx: 2.2, rootDy: 2.2, torsoRot: 6, headRot: -8, headTurn: 0.90, groundedFeet: true, stanceSpreadX: 1.8, armRUpper: 38, armRFore: -150, armRHandRot: -14, armLTarget: hipTargetL, armLBend: -1, eyeMode: isCool ? 'deadpan' : 'normal', gazeX: 3.0, gazeY: -2.4, mouth: 'think', thinkOpa: 100 }),
    p(686, { rootDx: 1.8, rootDy: 1.8, torsoRot: 5, headRot: -7, headTurn: 0.80, groundedFeet: true, stanceSpreadX: 1.5, armRUpper: 40, armRFore: -146, armRHandRot: -12, armLTarget: hipTargetL, armLBend: -1, eyeMode: 'blink', mouth: 'think', thinkOpa: 94, ease: 'hold' }),
    p(692, { rootDx: 1.8, rootDy: 1.8, torsoRot: 5, headRot: -7, headTurn: 0.80, groundedFeet: true, stanceSpreadX: 1.5, armRUpper: 40, armRFore: -146, armRHandRot: -12, armLTarget: hipTargetL, armLBend: -1, eyeMode: isCool ? 'deadpan' : 'normal', gazeX: 2.8, gazeY: -2.2, mouth: 'think', thinkOpa: 94 }),
    p(720, { rootDx: 1.5, rootDy: 1.5, torsoRot: 4.5, headRot: -6, headTurn: 0.76, groundedFeet: true, stanceSpreadX: 1.5, armRUpper: 40, armRFore: -146, armRHandRot: -12, armLTarget: hipTargetL, armLBend: -1, eyeMode: isCool ? 'deadpan' : 'normal', gazeX: 2.6, gazeY: -2.0, mouth: 'think', thinkOpa: 92 }),

    // 7. OOPS [721, 820]
    p(721, { rootDy: -5.5, bodySx: 98, bodySy: 102.2, headTurn: 0, groundedFeet: false, legRUpper: 6, legRLower: -6, legLUpper: -6, legLLower: 6, armRUpper: 62, armRFore: 40, armRHand: 'open', armLUpper: -62, armLFore: -40, armLHand: 'open', browLift: 3.4, mouth: 'gasp', sweatOpa: 0, sweatDy: -8, ease: 'snappy' }),
    p(744, { rootDy: 5.8, bodySx: 102.2, bodySy: 97.8, torsoRot: -3, headRot: 5, headTurn: -0.48, groundedFeet: true, stanceSpreadX: 3.4, armRUpper: 54, armRFore: 72, armRHandRot: -22, armRHand: 'open', armLUpper: -54, armLFore: -72, armLHandRot: 22, armLHand: 'open', eyeMode: 'wince', mouth: 'ooh', sweatOpa: 100, sweatDy: 0, ease: 'bounce' }),
    p(780, { rootDy: 4.6, bodySx: 101.8, bodySy: 98.2, torsoRot: 2, headRot: -4, headTurn: 0.44, groundedFeet: true, stanceSpreadX: 2.8, armRUpper: 48, armRFore: 62, armRHandRot: -18, armRHand: 'open', armLUpper: -48, armLFore: -62, armLHandRot: 18, armLHand: 'open', eyeMode: 'wince', mouth: 'ooh', sweatOpa: 90, sweatDy: 9 }),
    p(820, { headTurn: 0 }),
  ];

  return raw.map((kf) => {
    let rArmRUpper = kf.armRUpper ?? 18, rArmRFore = kf.armRFore ?? -16;
    if (kf.armRTarget) {
      const ik = solveTwoBoneIK({ x: -A.shoulderDx, y: A.shoulderY }, kf.armRTarget, A.upperArmLen, A.forearmLen, kf.armRBend ?? 1);
      rArmRUpper = ik.upperDeg; rArmRFore = ik.lowerDeg;
    }
    let rArmLUpper = kf.armLUpper ?? -18, rArmLFore = kf.armLFore ?? 16;
    if (kf.armLTarget) {
      const ik = solveTwoBoneIK({ x: A.shoulderDx, y: A.shoulderY }, kf.armLTarget, A.upperArmLen, A.forearmLen, kf.armLBend ?? -1);
      rArmLUpper = ik.upperDeg; rArmLFore = ik.lowerDeg;
    }
    let rLegRUpper = kf.legRUpper ?? 4, rLegRLower = kf.legRLower ?? -4;
    let rLegLUpper = kf.legLUpper ?? -4, rLegLLower = kf.legLLower ?? 4;
    let rShoeRRot = 0, rShoeLRot = 0;
    if (kf.groundedFeet !== false) {
      const ikR = solveGroundedFootIK({ side: 'R', hipX: -A.hipDx, hipY: A.hipY, thighLen: A.thighLen, shinToAnkleLen: A.shinAnkleLen, rootDx: kf.rootDx ?? 0, rootDy: kf.rootDy ?? 0, bodySx: kf.bodySx ?? 100, bodySy: kf.bodySy ?? 100, stanceSpreadX: kf.stanceSpreadX ?? 0, neutralAnkleY: NEUTRAL_ANKLE_Y });
      const ikL = solveGroundedFootIK({ side: 'L', hipX: A.hipDx, hipY: A.hipY, thighLen: A.thighLen, shinToAnkleLen: A.shinAnkleLen, rootDx: kf.rootDx ?? 0, rootDy: kf.rootDy ?? 0, bodySx: kf.bodySx ?? 100, bodySy: kf.bodySy ?? 100, stanceSpreadX: kf.stanceSpreadX ?? 0, neutralAnkleY: NEUTRAL_ANKLE_Y });
      rLegRUpper = ikR.upperDeg; rLegRLower = ikR.lowerDeg;
      rLegLUpper = ikL.upperDeg; rLegLLower = ikL.lowerDeg;
      rShoeRRot = -(rLegRUpper + rLegRLower + (kf.rootRot ?? 0));
      rShoeLRot = -(rLegLUpper + rLegLLower + (kf.rootRot ?? 0));
    }
    return { ...kf, rArmRUpper, rArmRFore, rArmLUpper, rArmLFore, rLegRUpper, rLegRLower, rLegLUpper, rLegLLower, rShoeRRot, rShoeLRot };
  });
}

/* ── Main Multi-Style Seamless-Joint Compiler ──────────────────────────── */

export function compileRiggedMascot(
  rawDna: Partial<CharacterDNA>,
  opts?: { styleOverride?: ArtStyleId; lipSyncText?: string },
) {
  const dna = normalizeCharacterDna(rawDna);
  const spec = dna.rigged;
  const style: ArtStyleId = opts?.styleOverride ?? spec.artStyle;
  const A = getStyleAnatomy(style);

  const skin: GouacheRamp = deriveOklchRamp(spec.skinHex);
  const hair: GouacheRamp = deriveOklchRamp(spec.hair.baseHex);
  const hairAcc: GouacheRamp = deriveOklchRamp(spec.hair.accessoryHex ?? '#F0647A');
  const inner: GouacheRamp = deriveOklchRamp(spec.outfit.innerHex);
  const outer: GouacheRamp = deriveOklchRamp(spec.outfit.outerHex);
  const accent: GouacheRamp = deriveOklchRamp(spec.outfit.accentHex);
  const pants: GouacheRamp = deriveOklchRamp(spec.outfit.pantsHex);
  const shoe: GouacheRamp = deriveOklchRamp(spec.outfit.shoeHex);
  const shoeAcc: GouacheRamp = deriveOklchRamp(spec.outfit.shoeAccentHex);
  const iris: GouacheRamp = deriveOklchRamp(spec.eyeIrisHex);
  const cheek = hexToRgba(spec.cheekHex, 1);
  const glassesCol = hexToRgba(spec.face.glassesHex ?? '#3F3155', 1);
  const hpRamp = deriveOklchRamp(spec.face.headphonesHex ?? '#2EB88B');

  const ink = (ramp: GouacheRamp): RGBA => A.inkOverride ?? ramp.edge;
  const sw = A.strokeWidth;
  const dsw = A.detailStrokeWidth;
  const CX = 120;
  const GROUND_Y = A.rootY + A.hipY + A.thighLen + A.shinAnkleLen + 8;
  const HEAD_CY = A.headCy;
  const EYE_Y = HEAD_CY + A.eyeYOffset;
  const EYE_DX = A.eyeDx;

  const KFS = buildPhysicsKeyframes(spec, A);

  const springBounceY = simulateSpringSecondaryTrack(
    KFS.map((k) => ({ t: k.t, s: k.rootDy ?? 0 })),
    { totalFrames: TOTAL_FRAMES, stiffness: 215, damping: 11.5, impulseGain: 0.45, maxAbs: 6.5, sampleStep: 6, stateBoundaries: STATE_SEGMENTS },
  );
  const springRotSway = simulateSpringSecondaryTrack(
    KFS.map((k) => ({ t: k.t, s: (k.torsoRot ?? 0) + (k.headRot ?? 0) + (k.headTurn ?? 0) * 16 })),
    { totalFrames: TOTAL_FRAMES, stiffness: 190, damping: 10.5, impulseGain: 0.52, maxAbs: 20, sampleStep: 6, stateBoundaries: STATE_SEGMENTS },
  );

  const ID_ROOT = 100, ID_TORSO = 101, ID_HEAD = 102, ID_FACE_25D = 103, ID_HAIR_F_25D = 104, ID_HAIR_B_25D = 105;
  const ID_EAR_L_25D = 106, ID_EAR_R_25D = 107, ID_SPRING_TOP = 108;
  const ID_ARM_R_UP = 110, ID_ARM_R_FORE = 111, ID_ARM_R_HAND = 112;
  const ID_ARM_L_UP = 120, ID_ARM_L_FORE = 121, ID_ARM_L_HAND = 122;
  const ID_LEG_R_UP = 130, ID_LEG_R_LOW = 131, ID_LEG_R_SHOE = 132;
  const ID_LEG_L_UP = 140, ID_LEG_L_LOW = 141, ID_LEG_L_SHOE = 142;

  const scalarT = (fn: (k: ResolvedKF) => number, hold = false) =>
    animScalar(KFS.map((k) => ({ t: k.t, s: fn(k), ease: hold ? 'hold' : k.ease })));
  const vecT = (fn: (k: ResolvedKF) => number[], hold = false) =>
    animVec(KFS.map((k) => ({ t: k.t, s: fn(k), ease: hold ? 'hold' : k.ease })));

  /* ── 1. Distinct Head Silhouettes ────────────────────────────────────── */
  const buildHeadLayer = () => {
    const rx = A.headRx, ry = A.headRy;
    let headPath: BezierShape;
    if (style === 'chibi_anime_cel') {
      // Iconic sharp pointed V-chin anime head!
      headPath = {
        c: true,
        v: [[0, HEAD_CY - ry], [rx, HEAD_CY - 6], [rx * 0.78, HEAD_CY + ry * 0.52], [0, HEAD_CY + ry + 3], [-rx * 0.78, HEAD_CY + ry * 0.52], [-rx, HEAD_CY - 6]],
        i: [[-rx * 0.62, 0], [0, -ry * 0.55], [rx * 0.14, -ry * 0.25], [rx * 0.34, -1.5], [-rx * 0.18, ry * 0.22], [0, ry * 0.42]],
        o: [[rx * 0.62, 0], [0, ry * 0.42], [-rx * 0.18, ry * 0.22], [-rx * 0.34, -1.5], [rx * 0.14, -ry * 0.25], [0, -ry * 0.55]],
      };
    } else if (style === 'rubberhose_retro') {
      // Classic wide 1930s horizontal cartoon oval with plump lower cheeks!
      headPath = {
        c: true,
        v: [[0, HEAD_CY - ry], [rx * 0.94, HEAD_CY - 4], [rx * 1.05, HEAD_CY + 9], [0, HEAD_CY + ry], [-rx * 1.05, HEAD_CY + 9], [-rx * 0.94, HEAD_CY - 4]],
        i: [[-rx * 0.62, 0], [-2, -ry * 0.52], [2, -7], [rx * 0.68, 0], [-2, 9], [-2, ry * 0.42]],
        o: [[rx * 0.62, 0], [2, ry * 0.42], [-2, 9], [-rx * 0.68, 0], [2, -7], [2, -ry * 0.52]],
      };
    } else {
      headPath = buildOval(0, HEAD_CY, rx, ry);
    }

    const shapes: unknown[] = [];
    if (sw > 0) shapes.push(grp('HeadOut', [shPath(stProp(cleanShape(headPath))), st(ink(skin), sw + 0.2)]));
    if (style === 'neo_duolingo_flat') {
      const rightHalf: BezierShape = {
        c: true,
        v: [[0, HEAD_CY - ry], [rx, HEAD_CY], [0, HEAD_CY + ry]],
        i: [[0, 0], [0, -ry * 0.56], [rx * 0.56, 0]],
        o: [[rx * 0.56, 0], [0, ry * 0.56], [0, 0]],
      };
      shapes.push(filled('SplitShadow', rightHalf, skin.shade, 68));
      shapes.push(filled('HeadBase', headPath, skin.base));
    } else if (style === 'clay_plush_3d') {
      // Proper Skottie order: Gloss on top → UndersideShade → HeadBase → RimHalo BEHIND!
      shapes.push(filled('SoftboxGloss', buildOval(-12, HEAD_CY - 13, 11, 5.5), skin.gloss, 50));
      shapes.push(filled('SoftboxDot', buildOval(-20, HEAD_CY - 4, 2.8, 3.6), skin.gloss, 45));
      shapes.push(filled('UndersideShade', buildOval(2, HEAD_CY + 16, rx * 0.78, ry * 0.36), skin.shade, 46));
      shapes.push(filled('HeadBase', buildOval(0, HEAD_CY + 1.2, rx * 0.94, ry * 0.95), skin.base));
      shapes.push(filled('RimHalo', buildOval(0, HEAD_CY, rx, ry), skin.lit, 100));
    } else if (style === 'chibi_anime_cel') {
      shapes.push(filled('CelHi', buildOval(-10, HEAD_CY - 16, 15, 5.5), skin.lit, 50));
      shapes.push(filled('CelShadow', buildOval(6, HEAD_CY + 18, rx * 0.68, 10), skin.shade, 52));
      shapes.push(filled('HeadBase', headPath, skin.base));
    } else if (style === 'rubberhose_retro') {
      shapes.push(filled('RetroHi', buildOval(-11, HEAD_CY - 10, 8, 3.6), RETRO_GLOVE, 55));
      shapes.push(filled('HeadBase', headPath, skin.base));
    } else {
      shapes.push(filled('Lit', buildOval(0, HEAD_CY - 12, 16, 6.4), skin.lit, 46));
      shapes.push(filled('JawShade', buildOval(0, HEAD_CY + 15, rx * 0.82, 11), skin.shade, 44));
      shapes.push(filled('HeadBase', headPath, skin.base));
    }
    return makeLayer({ ind: 41, nm: 'Head_SkinBase', parent: ID_HEAD, shapes });
  };

  /* ── 2. Distinct Eye Anatomies ───────────────────────────────────────── */
  const buildEyeNormalShapes = () => {
    const eyes = [-EYE_DX, EYE_DX];
    if (style === 'rubberhose_retro') {
      return [
        ...eyes.map((ex, idx) => filled(`PieNotch${idx}`, { c: true, v: [[ex + 0.4, EYE_Y - 1.2], [ex + 5.8, EYE_Y - 6.8], [ex + 6.4, EYE_Y - 0.5]], i: [[0, 0], [0, 0], [0, 0]], o: [[0, 0], [0, 0], [0, 0]] }, skin.base)),
        ...eyes.map((ex, idx) => filled(`PieOval${idx}`, buildOval(ex, EYE_Y, 5.4, 8.6), RETRO_INK)),
      ];
    }
    if (style === 'neo_duolingo_flat') {
      return [
        grp('FlatCatch', [...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex - 1.5, EYE_Y - 1.8, 1.7, 1.7))))), fl(WHITE)]),
        grp('FlatDot', [...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex, EYE_Y, 4.0, 4.8))))), fl(RETRO_INK)]),
      ];
    }
    if (style === 'chibi_anime_cel') {
      // GIANT SPARKLING WINGED-LASH ANIME JEWEL EYES!
      const lashL: BezierShape = { c: false, v: [[-EYE_DX - 11.2, EYE_Y - 2.0], [-EYE_DX, EYE_Y - 11.8], [-EYE_DX + 9.2, EYE_Y - 5.2]], i: [[0, 0], [-5.2, 0], [-2.4, -3.5]], o: [[3.0, -6.2], [5.2, 0], [0, 0]] };
      return [
        grp('Lashes', [shPath(stProp(cleanShape(lashL))), shPath(stProp(cleanShape(mirrorX(lashL)))), st(ink(hair), 4.0)]),
        grp('StarGlint', [
          ...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex - 3.6, EYE_Y - 4.4, 3.4, 3.8))))),
          ...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex + 3.4, EYE_Y + 4.2, 1.8, 1.8))))),
          fl(WHITE),
        ]),
        grp('Pupils', [...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex, EYE_Y - 0.8, 4.4, 5.4))))), fl(RETRO_INK)]),
        grp('JewelGlow', [...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex, EYE_Y + 3.8, 6.2, 4.4))))), fl(iris.gloss, 96)]),
        grp('Iris', [...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex, EYE_Y + 0.2, 8.2, 9.6))))), fl(iris.base)]),
        grp('Sclera', [...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex, EYE_Y + 0.4, 9.8, 10.6))))), fl(WHITE)]),
      ];
    }
    if (style === 'clay_plush_3d') {
      return [
        grp('Softbox', [
          ...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex - 2.4, EYE_Y - 2.6, 2.7, 2.2))))),
          ...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex + 2.2, EYE_Y + 2.4, 1.1, 1.1))))),
          fl(WHITE, 96),
        ]),
        grp('BeadRim', [...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex, EYE_Y + 2.2, 4.2, 2.2))))), fl(iris.lit, 55)]),
        grp('BeadCore', [...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex, EYE_Y, 6.2, 6.6))))), fl(RETRO_INK)]),
      ];
    }
    return [
      grp('Catch', [
        ...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex - 2.2, EYE_Y - 2.4, 2.1, 2.4))))),
        ...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex + 2.1, EYE_Y + 2.3, 1.0, 1.0))))),
        fl(WHITE),
      ]),
      grp('Pupil', [...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex, EYE_Y, 3.6, 4.0))))), fl(RETRO_INK)]),
      grp('Glow', [...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex, EYE_Y + 2.4, 4.4, 2.6))))), fl(iris.lit, 88)]),
      grp('Iris', [...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex, EYE_Y, 5.8, 6.4))))), fl(iris.base)]),
      grp('Sclera', [...eyes.map((ex) => shPath(stProp(cleanShape(buildOval(ex, EYE_Y, 7.6, 7.8))))), fl(WHITE)]),
    ];
  };

  /* ── 3. Distinct Hair + Spring Secondary Physics ─────────────────────── */
  const buildHairBundle = () => {
    const hStyle = spec.hair.style;
    const hInk = ink(hair);
    const rx = A.headRx, ry = A.headRy;
    const frontShapes: unknown[] = [];

    if (style === 'chibi_anime_cel') {
      const animeCrown: BezierShape = {
        c: true,
        v: [[0, HEAD_CY - ry - 6], [rx * 0.72, HEAD_CY - ry + 2], [rx + 5, HEAD_CY - 4], [rx * 0.90, HEAD_CY + 14], [rx * 0.56, HEAD_CY - 6], [rx * 0.25, HEAD_CY - 13], [0, HEAD_CY - 3], [-rx * 0.28, HEAD_CY - 15], [-rx * 0.58, HEAD_CY - 6], [-rx * 0.90, HEAD_CY + 14], [-rx - 5, HEAD_CY - 4], [-rx * 0.72, HEAD_CY - ry + 2]],
        i: [[-12, 0], [-7, -4], [-2, -12], [3, -5], [2, 3], [2, 2], [3, 3], [2, 2], [2, 3], [-2, 5], [-2, 7], [-7, 4]],
        o: [[12, 0], [9, 4], [2, 7], [-2, 5], [-3, -3], [-2, -2], [-3, 3], [-2, -2], [-3, -3], [3, -5], [2, -12], [7, -4]],
      };
      frontShapes.push(filled('AnimeCelHi', buildOval(0, HEAD_CY - ry + 10, 22, 4.0), hair.gloss, 72));
      frontShapes.push(styledShape('AnimeCrown', animeCrown, hair.base, hInk, sw));
    } else if (style === 'neo_duolingo_flat') {
      const geoHair: BezierShape = {
        c: true,
        v: [[0, HEAD_CY - ry - 4], [rx * 0.96, HEAD_CY - ry + 5], [rx + 2, HEAD_CY - 5], [rx * 0.72, HEAD_CY - 10], [-rx * 0.25, HEAD_CY - 14], [-rx * 0.88, HEAD_CY - 3], [-rx - 2, HEAD_CY - 12], [-rx * 0.65, HEAD_CY - ry + 1]],
        i: [[-8, 0], [-5, -5], [0, -7], [4, 2], [10, 0], [4, 3], [0, 7], [-5, 4]],
        o: [[8, 0], [4, 7], [0, 3], [-8, -2], [-8, 0], [-4, -3], [0, -7], [5, -4]],
      };
      const geoShade: BezierShape = { c: true, v: [[0, HEAD_CY - ry - 4], [rx * 0.96, HEAD_CY - ry + 5], [rx + 2, HEAD_CY - 5], [0, HEAD_CY - 12]], i: [[0, 0], [-5, -5], [0, -7], [7, 0]], o: [[8, 0], [4, 7], [-5, 2], [0, 0]] };
      frontShapes.push(filled('GeoShade', geoShade, hair.shade, 68));
      frontShapes.push(filled('GeoCrown', geoHair, hair.base));
    } else if (style === 'clay_plush_3d') {
      frontShapes.push(filled('VinylGloss', buildOval(-12, HEAD_CY - ry + 2, 11, 4.5), hair.gloss, 70));
      frontShapes.push(filled('VinylClumpC', buildOval(0, HEAD_CY - ry + 5, 22, 12), hair.base));
      frontShapes.push(filled('VinylClumpL', buildOval(-22, HEAD_CY - ry + 12, 15, 11), hair.base));
      frontShapes.push(filled('VinylClumpR', buildOval(22, HEAD_CY - ry + 12, 15, 11), hair.shade));
    } else {
      const crown: BezierShape = {
        c: true,
        v: [[0, HEAD_CY - ry - 5], [19, HEAD_CY - ry - 1], [rx + 3, HEAD_CY - 9], [rx, HEAD_CY + 2], [22, HEAD_CY - 11], [0, HEAD_CY - 19], [-22, HEAD_CY - 11], [-rx, HEAD_CY + 2], [-rx - 3, HEAD_CY - 9], [-19, HEAD_CY - ry - 1]],
        i: [[-8, 0], [-6, -2], [-3, -9], [2, -5], [5, 3], [10, 0], [7, -4], [2, 4], [-3, 7], [-6, 1]],
        o: [[8, 0], [7, 2], [3, 7], [-2, 4], [-7, -4], [-10, 0], [-5, 3], [-2, -5], [3, -9], [6, -2]],
      };
      frontShapes.push(filled('Hi', buildOval(-10, HEAD_CY - ry + 3, 9, 3.2), style === 'rubberhose_retro' ? RETRO_GLOVE : hair.lit, 70));
      frontShapes.push(styledShape('Crown', crown, hair.base, hInk, sw));
    }

    if (hStyle === 'knit_beanie') {
      frontShapes.unshift(styledShape('BeanieCuff', buildOval(0, HEAD_CY - ry + 13, rx * 0.98, 6.2), hairAcc.shade, ink(hairAcc), sw * 0.85));
      frontShapes.unshift(styledShape('BeanieDome', buildOval(0, HEAD_CY - ry + 4, rx * 0.94, 15), hairAcc.base, ink(hairAcc), sw));
    }

    const backLayers: unknown[] = [];
    if (hStyle === 'top_bun') {
      backLayers.push(
        makeLayer({ ind: 70, nm: 'Head_SpringTopBun', parent: ID_SPRING_TOP, shapes: [styledShape('Scrunchie', buildOval(0, 0, 13, 4.4), hairAcc.base, ink(hairAcc), sw * 0.8), styledShape('Bun', buildOval(0, -10.5, 14, 11), hair.base, hInk, sw)] }),
        makeLayer({ ind: ID_SPRING_TOP, nm: 'Pivot_SpringTopBun', parent: ID_HAIR_B_25D, p: animVec(springBounceY.map((s) => ({ t: s.t, s: [0, HEAD_CY - ry + s.s, 0], ease: 'smooth' }))), r: animScalar(springRotSway.map((s) => ({ t: s.t, s: s.s, ease: 'smooth' }))), shapes: [] }),
      );
    } else if (style === 'chibi_anime_cel') {
      const ahoge: BezierShape = { c: true, v: [[-3.5, 0], [4, -18], [15, -14], [5, -4], [3.5, 0]], i: [[0, 0], [-5, 5], [-4, -4], [2, -2], [0, 0]], o: [[-2, -7], [5, -5], [-4, 4], [0, 2], [0, 0]] };
      backLayers.push(
        makeLayer({ ind: 70, nm: 'Head_SpringAhoge', parent: ID_SPRING_TOP, shapes: [styledShape('Ahoge', ahoge, hair.base, hInk, sw)] }),
        makeLayer({ ind: ID_SPRING_TOP, nm: 'Pivot_SpringAhoge', parent: ID_HAIR_B_25D, p: animVec(springBounceY.map((s) => ({ t: s.t, s: [0, HEAD_CY - ry - 3 + s.s * 0.8, 0], ease: 'smooth' }))), r: animScalar(springRotSway.map((s) => ({ t: s.t, s: s.s * 1.3, ease: 'smooth' }))), shapes: [] }),
      );
    }

    if (hStyle === 'wavy_bob' || hStyle === 'top_bun' || style === 'chibi_anime_cel') {
      backLayers.push(makeLayer({ ind: 71, nm: 'Head_BackHair25D', parent: ID_HAIR_B_25D, shapes: [styledShape('BackHalo', buildOval(0, HEAD_CY + (hStyle === 'wavy_bob' ? 7 : 1), rx + 4, ry + (hStyle === 'wavy_bob' ? 6 : 0)), hair.shade, hInk, sw)] }));
    }

    return { frontLayer: makeLayer({ ind: 25, nm: 'Head_HairFront25D', parent: ID_HAIR_F_25D, shapes: frontShapes }), backLayers };
  };

  /* ── 4. TRUE SEAMLESS ZERO-WRIST-SEAM HANDS & UNION LIMBS ────────────── */
  const buildArmShapes = (isUpper: boolean) => {
    const len = isUpper ? A.upperArmLen : A.forearmLen;
    if (A.rubberhose) {
      // Continuous vintage ink noodle limb — 100% seamless at elbow!
      return [filled('Noodle', buildCapsuleY(len, A.armRadius, A.armRadius * 0.96), RETRO_INK)];
    }
    const r = isUpper ? inner : skin;
    const radTop = isUpper ? A.armRadius * 1.15 : A.armRadius * 0.94;
    const radBot = isUpper ? A.armRadius * 0.98 : A.armRadius * 0.86;
    const shapes = buildSeamlessLimb(isUpper ? 'UpArm' : 'ForeArm', len, radTop, radBot, r.base, ink(r), sw * 0.9, {
      closeTop: isUpper,
      glossC: style === 'clay_plush_3d' ? r.gloss : undefined,
      splitShadeC: style === 'neo_duolingo_flat' ? r.shade : undefined,
    });
    // Zero-stroke elbow sleeve blend cap on forearm top so short-sleeve cuff bends with ZERO dark seam!
    if (!isUpper && sw > 0.05) {
      const hemCurve: BezierShape = { c: false, v: [[-radTop - 0.5, 1.5], [0, 3.8], [radTop + 0.5, 1.5]], i: [[0, 0], [-radTop * 0.5, 0], [-1.5, 1]], o: [[1.5, 1], [radTop * 0.5, 0], [0, 0]] };
      shapes.unshift(filled('ElbowBlend', buildOval(0, -1, radTop * 0.98, radTop * 0.85), inner.base));
      shapes.unshift(grp('ElbowHem', [shPath(stProp(cleanShape(hemCurve))), st(ink(inner), sw * 0.85)]));
    }
    return shapes;
  };

  const buildHandLayers = (side: 'R' | 'L', parentInd: number, baseInd: number) => {
    const dir = side === 'R' ? -1 : 1;
    if (A.rubberhose) {
      // GIANT PUFFY 1930s WHITE CARTOON GLOVES with 3 iconic ink darts!
      const glove = buildOval(0, 10.5, 10.5, 10.2);
      const cuff = buildOval(0, 1.5, 8.2, 4.0);
      const darts = [-3.6, 0, 3.6].map((dx) => shPath(stProp(cleanShape({ c: false, v: [[dx, 6.8], [dx * 0.85, 12.2]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }))));
      return [makeLayer({ ind: baseInd, nm: `Arm${side}_RetroGlove`, parent: parentInd, shapes: [grp('Darts', [...darts, st(RETRO_INK, 2.0)]), styledShape('Cuff', cuff, RETRO_GLOVE, RETRO_INK, sw * 0.9), styledShape('Glove', glove, RETRO_GLOVE, RETRO_INK, sw)] })];
    }
    // Zero-wrist-seam open contour mitten/hand (NO dark line across the wrist!)
    const r = A.armRadius * 0.88;
    const openPalmArc: BezierShape = {
      c: false,
      v: [[-r, -0.5], [-r * 1.15, 6.5], [0, 11.8], [r * 1.15, 6.5], [r, -0.5]],
      i: [[0, 0], [0, -3.2], [-r * 0.8, 0], [0, 3.5], [0, 3.0]],
      o: [[0, 3.0], [0, 3.5], [r * 0.8, 0], [0, -3.2], [0, 0]],
    };
    const handShapes: unknown[] = [];
    if (sw > 0.05) {
      handShapes.push(grp('OpenHandArc', [shPath(stProp(cleanShape(openPalmArc))), st(ink(skin), sw * 0.88)]));
    }
    if (style === 'clay_plush_3d') {
      handShapes.push(filled('Gl', buildOval(-2.2, 4.5, 2.6, 2.0), skin.gloss, 65));
      handShapes.push(filled('Sh', buildOval(1.0, 8.5, r * 0.95, 3.8), skin.shade, 46));
    } else if (style === 'neo_duolingo_flat') {
      handShapes.push(filled('Thumb', buildOval(-dir * r * 1.0, 4.5, 2.4, 3.5), skin.base));
    }
    handShapes.push(filled('PalmUnion', buildOval(0, 5.5, r * 1.15, 6.6), skin.base));
    return [makeLayer({ ind: baseInd, nm: `Arm${side}_SeamlessHand`, parent: parentInd, shapes: handShapes })];
  };

  /* ── 5. SEAMLESS UNION LEGS (ZERO dark knee rings!) + Style Shoes ────── */
  const buildLegShapes = (isThigh: boolean) => {
    const len = isThigh ? A.thighLen : A.shinAnkleLen - 3;
    if (A.rubberhose) {
      return [filled('NoodleLeg', buildCapsuleY(len, A.legRadius, A.legRadius * 0.95), RETRO_INK)];
    }
    const radTop = isThigh ? A.legRadius * 1.06 : A.legRadius * 0.94;
    const radBot = isThigh ? A.legRadius * 0.94 : A.legRadius * 0.84;
    return buildSeamlessLimb(isThigh ? 'Thigh' : 'Shin', len, radTop, radBot, pants.base, ink(pants), sw * 0.92, {
      glossC: style === 'clay_plush_3d' ? pants.gloss : undefined,
      splitShadeC: style === 'neo_duolingo_flat' ? pants.shade : undefined,
    });
  };

  const buildShoeShapes = (dir: -1 | 1) => {
    const xf = (s: BezierShape) => (dir === 1 ? s : mirrorX(s));
    if (A.rubberhose) {
      // GIANT BULBOUS 1930s CARTOON SHOES!
      const bigShoe: BezierShape = {
        c: true,
        v: [[-9.5, -3.5], [7, -3.5], [19.5, 3.5], [18.5, 11.5], [0, 12.5], [-10.5, 10.5]],
        i: [[-2, 0], [-4, 0], [-2, -4], [2, -2], [9, 0], [-1, 3]],
        o: [[4, 0], [6, 0], [2, 3], [-4, 2], [-7, 0], [0, -4]],
      };
      return [filled('ShoeHi', buildOval(dir * 9.0, 2.0, 4.8, 2.2), RETRO_GLOVE, 78), styledShape('BigShoe', xf(bigShoe), shoe.base, RETRO_INK, sw)];
    }
    if (style === 'clay_plush_3d') {
      return [filled('ToyHi', buildOval(dir * 3.5, 1.2, 4.6, 2.2), shoe.gloss, 68), filled('ToySole', buildOval(dir * 2.5, 8.6, 11.2, 3.4), shoe.shade, 62), filled('ToyShoe', buildOval(dir * 2.5, 4.2, 11.8, 6.8), shoe.base)];
    }
    if (style === 'neo_duolingo_flat') {
      const flatShoe: BezierShape = { c: true, v: [[-7, -1], [5, -1], [14, 4.5], [14, 9.5], [-7.5, 9.5]], i: [[0, 0], [-3, 0], [-2, -2], [0, -2], [0, 0]], o: [[3, 0], [4, 0], [1, 2], [0, 0], [0, -4]] };
      return [filled('FlatSole', { c: true, v: [[-7.5, 7.5], [14, 7.5], [14, 10.5], [-7.5, 10.5]], i: Array(4).fill([0, 0]) as Vec2[], o: Array(4).fill([0, 0]) as Vec2[] }, SOLE), filled('FlatShoe', xf(flatShoe), shoe.base)];
    }
    const sc = style === 'chibi_anime_cel' ? 0.85 : 1.0;
    const upperBase: BezierShape = { c: true, v: [[-7 * sc, -2.5], [6.5 * sc, -2.5], [12 * sc, 2.8], [12 * sc, 7.4], [0, 8.6], [-7.8 * sc, 7.2]], i: [[-1, 0], [-3, 1.5], [-2, -2], [1, -1.5], [6 * sc, 0], [-1, 2]], o: [[3, 1.5], [3, 0.5], [1.5, 2], [-2.5, 1.2], [-4.5 * sc, 0], [0, -3]] };
    return [
      filled('Tab', buildOval(dir * -3.5 * sc, 2.2, 2.8 * sc, 3.6 * sc), shoeAcc.base),
      styledShape('Upper', xf(upperBase), shoe.base, ink(shoe), sw * 0.9),
      styledShape('Sole', buildOval(dir * 2 * sc, 8.2, 9.5 * sc, 2.5), SOLE, ink(pants), sw * 0.75),
    ];
  };

  /* ── 6. Distinct Style-Specific Torso Silhouettes ────────────────────── */
  const buildTorsoLayers = () => {
    const hw = A.torsoHalfW, ww = A.waistHalfW, topY = A.torsoTopY, botY = A.torsoBotY;
    const bodyPath: BezierShape = style === 'neo_duolingo_flat'
      ? { c: true, v: [[-hw * 0.78, topY], [hw * 0.78, topY], [hw, topY + 12], [ww, botY], [-ww, botY], [-hw, topY + 12]], i: [[0, 0], [0, 0], [0, -6], [0, -8], [0, 0], [0, 8]], o: [[0, 0], [0, 0], [0, 8], [0, 0], [0, -8], [0, -6]] }
      : { c: true, v: [[-hw * 0.58, topY], [0, topY - 2], [hw * 0.58, topY], [hw, topY + 11], [ww, botY], [0, botY + 3], [-ww, botY], [-hw, topY + 11]], i: [[-3, 0], [-6, 0], [-3, 0], [-2, -6], [1, -7], [ww * 0.6, 0], [-1, 5], [2, 6]], o: [[3, 0], [6, 0], [3, 0], [2, 7], [-2, 3], [-ww * 0.6, 0], [-1, -7], [2, -6]] };

    const outShapes: unknown[] = [];
    if (spec.outfit.style === 'apron') {
      const apron: BezierShape = style === 'neo_duolingo_flat'
        ? { c: true, v: [[-hw * 0.78, topY + 12], [hw * 0.78, topY + 12], [ww * 1.04, botY + 5], [-ww * 1.04, botY + 5]], i: Array(4).fill([0, 0]) as Vec2[], o: Array(4).fill([0, 0]) as Vec2[] }
        : { c: true, v: [[-hw * 0.75, topY + 12], [0, topY + 10], [hw * 0.75, topY + 12], [ww * 1.08, botY + 6], [0, botY + 9], [-ww * 1.08, botY + 6]], i: [[0, 0], [-hw * 0.4, 0], [0, 0], [1, -8], [ww * 0.65, 0], [-1, 8]], o: [[0, 0], [hw * 0.4, 0], [0, 6], [-2, 3], [-ww * 0.65, 0], [1, -8]] };
      outShapes.push(styledShape('Pocket', buildOval(0, botY - 5, ww * 0.48, 5.0), outer.lit, ink(outer), dsw, 52));
      outShapes.push(styledShape('Badge', buildOval(hw * 0.42, topY + 20, 4.2, 4.2), accent.base, ink(accent), dsw * 0.8));
      if (style === 'neo_duolingo_flat') {
        outShapes.push(filled('ApronSplit', { c: true, v: [[0, topY + 12], [hw * 0.78, topY + 12], [ww * 1.04, botY + 5], [0, botY + 5]], i: Array(4).fill([0, 0]) as Vec2[], o: Array(4).fill([0, 0]) as Vec2[] }, outer.shade, 62));
      }
      if (style === 'clay_plush_3d') outShapes.push(filled('ApronGloss', buildOval(-hw * 0.35, topY + 22, 6, 4.5), outer.gloss, 55));
      outShapes.push(styledShape('Apron', apron, outer.base, ink(outer), sw));
    } else if (spec.outfit.style === 'puffer_vest' || spec.outfit.style === 'jacket_tee') {
      const pL: BezierShape = { c: true, v: [[-hw * 0.88, topY + 2], [-hw * 0.38, topY + 3], [-hw * 0.34, botY], [-ww * 1.02, botY]], i: Array(4).fill([0, 0]) as Vec2[], o: Array(4).fill([0, 0]) as Vec2[] };
      outShapes.push(styledShape('PanelL', pL, outer.base, ink(outer), sw));
      outShapes.push(styledShape('PanelR', mirrorX(pL), style === 'neo_duolingo_flat' ? outer.shade : outer.base, ink(outer), sw));
    } else {
      if (style === 'neo_duolingo_flat') outShapes.push(filled('HoodSplit', { c: true, v: [[0, topY], [hw * 0.78, topY], [hw, topY + 12], [ww, botY], [0, botY]], i: Array(5).fill([0, 0]) as Vec2[], o: Array(5).fill([0, 0]) as Vec2[] }, outer.shade, 60));
      if (style === 'clay_plush_3d') outShapes.push(filled('HoodGloss', buildOval(-hw * 0.38, topY + 16, 8, 5.5), outer.gloss, 55));
      outShapes.push(styledShape('HoodieBody', bodyPath, outer.base, ink(outer), sw));
    }

    // Vintage 1930s buttons for rubberhose_retro!
    if (style === 'rubberhose_retro') {
      outShapes.unshift(styledShape('Btn2', buildOval(5, botY - 6, 3.0, 3.6), RETRO_GLOVE, RETRO_INK, 2.2));
      outShapes.unshift(styledShape('Btn1', buildOval(-5, botY - 6, 3.0, 3.6), RETRO_GLOVE, RETRO_INK, 2.2));
    }

    return [
      makeLayer({ ind: 50, nm: 'Torso_Outer', parent: ID_TORSO, shapes: outShapes }),
      makeLayer({ ind: 51, nm: 'Torso_Inner', parent: ID_TORSO, shapes: [styledShape('Inner', bodyPath, inner.base, ink(inner), sw)] }),
    ];
  };

  const fireworkLayer = (ind: number, nm: string, cx: number, cy: number, cA: RGBA, cB: RGBA, scFn: (k: ResolvedKF) => number, opFn: (k: ResolvedKF) => number) =>
    makeLayer({
      ind, nm, p: stProp([cx, cy, 0]), s: vecT((k) => [scFn(k), scFn(k), 100]), o: scalarT(opFn),
      shapes: [
        filled('Center', buildOval(0, 0, 3.6, 3.6), cA),
        ...Array.from({ length: 8 }, (_, idx) => {
          const rad = ((idx * 45 + 22.5) * Math.PI) / 180;
          return grp(`R${idx}`, [shPath(stProp(cleanShape({ c: false, v: [[Math.cos(rad) * 6, Math.sin(rad) * 6], [Math.cos(rad) * 16, Math.sin(rad) * 16]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }))), st(idx % 2 === 0 ? cA : cB, 3.2)]);
        }),
      ],
    });

  const hairBundle = buildHairBundle();
  const hasHp = Boolean(spec.face.headphones);
  const earShapesL = hasHp ? [styledShape('HpCupL', buildOval(0, 0, 7.6, 12.2), hpRamp.base, ink(hpRamp), sw)] : [styledShape('EarL', buildOval(0, 0, 4.8, 6.8), skin.base, ink(skin), sw)];
  const earShapesR = hasHp ? [styledShape('HpCupR', buildOval(0, 0, 7.6, 12.2), hpRamp.base, ink(hpRamp), sw)] : [styledShape('EarR', buildOval(0, 0, 4.8, 6.8), skin.base, ink(skin), sw)];
  const glassesLayer = spec.face.glasses !== 'none'
    ? [makeLayer({
        ind: 30, nm: 'Face_Glasses25D', parent: ID_FACE_25D,
        shapes: [
          grp('Bridge', [shPath(stProp(cleanShape({ c: false, v: [[-2.8, EYE_Y - 1], [0, EYE_Y - 2.4], [2.8, EYE_Y - 1]], i: [[0, 0], [-1.2, 0], [-1, -0.5]], o: [[1, -0.5], [1.2, 0], [0, 0]] }))), st(glassesCol, 2.4)]),
          styledShape('LensL', buildOval(-EYE_DX, EYE_Y, EYE_DX * 0.78, spec.face.glasses === 'square' ? 6.8 : 7.8), [0.95, 0.94, 1, 1], glassesCol, 2.4, 14),
          styledShape('LensR', buildOval(EYE_DX, EYE_Y, EYE_DX * 0.78, spec.face.glasses === 'square' ? 6.8 : 7.8), [0.95, 0.94, 1, 1], glassesCol, 2.4, 14),
        ],
      })]
    : [];

  const mouthStrokeCol = A.inkOverride ?? skin.edge;
  const browCol = A.inkOverride ?? hair.edge;
  const hpBand: BezierShape = { c: false, v: [[-A.headRx - 4, HEAD_CY - 1], [-A.headRx + 2, HEAD_CY - A.headRy - 2], [0, HEAD_CY - A.headRy - 10], [A.headRx - 2, HEAD_CY - A.headRy - 2], [A.headRx + 4, HEAD_CY - 1]], i: [[0, 0], [-5, 10], [-16, 0], [-9, -7], [1, -11]], o: [[-1, -11], [9, -7], [16, 0], [5, 10], [0, 0]] };

  const layers = [
    fireworkLayer(1, 'FX_Firework_L', 40, 44, FX_CORAL, FX_VIOLET, (k) => k.fwLSc ?? 10, (k) => k.fwLOpa ?? 0),
    fireworkLayer(2, 'FX_Firework_R', 200, 42, FX_MINT, FX_SKY, (k) => k.fwRSc ?? 10, (k) => k.fwROpa ?? 0),
    makeLayer({
      ind: 3, nm: 'FX_Hype_Burst', p: stProp([CX, 88, 0]), s: vecT((k) => [k.hypeSc ?? 76, k.hypeSc ?? 76, 100]), o: scalarT((k) => k.hypeOpa ?? 0),
      shapes: [
        grp('W1', [shPath(stProp(cleanShape({ c: false, v: [[-82, -24], [-64, -36], [-68, -20], [-50, -38]], i: Array(4).fill([0, 0]) as Vec2[], o: Array(4).fill([0, 0]) as Vec2[] }))), st(FX_CORAL, 3.4)]),
        grp('W2', [shPath(stProp(cleanShape({ c: false, v: [[82, -24], [64, -36], [68, -20], [50, -38]], i: Array(4).fill([0, 0]) as Vec2[], o: Array(4).fill([0, 0]) as Vec2[] }))), st(FX_VIOLET, 3.4)]),
        grp('W3', [shPath(stProp(cleanShape({ c: false, v: [[-82, 48], [-64, 38], [-68, 54], [-50, 44]], i: Array(4).fill([0, 0]) as Vec2[], o: Array(4).fill([0, 0]) as Vec2[] }))), st(FX_MINT, 3.4)]),
        grp('W4', [shPath(stProp(cleanShape({ c: false, v: [[82, 48], [64, 38], [68, 54], [50, 44]], i: Array(4).fill([0, 0]) as Vec2[], o: Array(4).fill([0, 0]) as Vec2[] }))), st(FX_SKY, 3.4)]),
      ],
    }),
    makeLayer({ ind: 4, nm: 'FX_Sweat', p: vecT((k) => [174, 58 + (k.sweatDy ?? 0), 0]), o: scalarT((k) => k.sweatOpa ?? 0), shapes: [filled('Hi', buildOval(-1.5, 1.4, 1.3, 2.2), WHITE, 85), styledShape('Drop', { c: true, v: [[0, -10], [6, 2.4], [0, 8.8], [-6, 2.4]], i: [[0, 0], [-1.2, -5], [3.6, 0], [1.2, 4.2]], o: [[0, 0], [0.5, 4.2], [-3.6, 0], [1.2, -5]] }, FX_SKY, [0.18, 0.56, 0.85, 1], sw * 0.7)] }),
    makeLayer({ ind: 5, nm: 'FX_ThinkDots', p: stProp([178, 48, 0]), o: scalarT((k) => k.thinkOpa ?? 0), shapes: [filled('D3', buildOval(12, -8, 6.2, 6.2), FX_VIOLET, 95), filled('D2', buildOval(-2, 4, 4.5, 4.5), FX_VIOLET, 90), filled('D1', buildOval(-12, 14, 3.2, 3.2), FX_VIOLET, 85)] }),

    // Seamless Forearms & Zero-Wrist-Seam Hands
    ...buildHandLayers('R', ID_ARM_R_HAND, 10),
    makeLayer({ ind: ID_ARM_R_HAND, nm: 'ArmR_WristPivot', parent: ID_ARM_R_FORE, p: stProp([0, A.forearmLen, 0]), r: scalarT((k) => k.armRHandRot ?? 0), shapes: [] }),
    makeLayer({ ind: ID_ARM_R_FORE, nm: 'ArmR_Forearm', parent: ID_ARM_R_UP, p: stProp([0, A.upperArmLen, 0]), r: scalarT((k) => k.rArmRFore), shapes: buildArmShapes(false) }),
    ...buildHandLayers('L', ID_ARM_L_HAND, 20),
    makeLayer({ ind: ID_ARM_L_HAND, nm: 'ArmL_WristPivot', parent: ID_ARM_L_FORE, p: stProp([0, A.forearmLen, 0]), r: scalarT((k) => k.armLHandRot ?? 0), shapes: [] }),
    makeLayer({ ind: ID_ARM_L_FORE, nm: 'ArmL_Forearm', parent: ID_ARM_L_UP, p: stProp([0, A.upperArmLen, 0]), r: scalarT((k) => k.rArmLFore), shapes: buildArmShapes(false) }),

    // 2.5D Head, Hair, Glasses, Eyes & Face
    hairBundle.frontLayer,
    ...(hasHp
      ? [
          makeLayer({ ind: ID_EAR_L_25D, nm: 'Head_HpCupL25D', parent: ID_HEAD, p: vecT((k) => [-A.headRx - 3 + computeHeadTurn25D(k.headTurn ?? 0).leftEarDx, HEAD_CY + 2, 0]), s: vecT((k) => [computeHeadTurn25D(k.headTurn ?? 0).leftEarSx, 100, 100]), shapes: earShapesL }),
          makeLayer({ ind: ID_EAR_R_25D, nm: 'Head_HpCupR25D', parent: ID_HEAD, p: vecT((k) => [A.headRx + 3 + computeHeadTurn25D(k.headTurn ?? 0).rightEarDx, HEAD_CY + 2, 0]), s: vecT((k) => [computeHeadTurn25D(k.headTurn ?? 0).rightEarSx, 100, 100]), shapes: earShapesR }),
        ]
      : []),
    ...glassesLayer,
    makeLayer({
      ind: 31, nm: 'Face_Brows25D', parent: ID_FACE_25D, p: vecT((k) => [0, -(k.browLift ?? 0), 0]),
      shapes: [
        grp('BrowL', [shPath(stProp(cleanShape({ c: false, v: [[-EYE_DX - 5.5, EYE_Y - 9.8], [-EYE_DX, EYE_Y - 11.6], [-EYE_DX + 5.5, EYE_Y - 10.2]], i: [[0, 0], [-2.8, 0], [-1.6, -0.7]], o: [[1.6, -0.7], [2.8, 0], [0, 0]] }))), st(browCol, style === 'chibi_anime_cel' ? 2.1 : 2.8)]),
        grp('BrowR', [shPath(stProp(cleanShape({ c: false, v: [[EYE_DX - 5.5, EYE_Y - 10.2], [EYE_DX, EYE_Y - 11.6], [EYE_DX + 5.5, EYE_Y - 9.8]], i: [[0, 0], [-2.8, 0], [-1.6, -0.7]], o: [[1.6, -0.7], [2.8, 0], [0, 0]] }))), st(browCol, style === 'chibi_anime_cel' ? 2.1 : 2.8)]),
      ],
    }),
    makeLayer({ ind: 33, nm: 'Face_MouthSmile', parent: ID_FACE_25D, o: scalarT((k) => (k.mouth === 'smile' || k.mouth === 'eee' ? 100 : 0), true), shapes: [grp('Sm', [shPath(stProp(cleanShape({ c: false, v: [[-7.2, HEAD_CY + A.headRy * 0.45], [0, HEAD_CY + A.headRy * 0.62], [7.2, HEAD_CY + A.headRy * 0.45]], i: [[0, 0], [-4, 0], [-1.8, 2.0]], o: [[1.8, 2.0], [4, 0], [0, 0]] }))), st(mouthStrokeCol, 2.6)])] }),
    makeLayer({ ind: 34, nm: 'Face_MouthOpen', parent: ID_FACE_25D, o: scalarT((k) => (k.mouth === 'aah' || k.mouth === 'laugh' || k.mouth === 'ooh' || k.mouth === 'gasp' ? 100 : 0), true), shapes: [filled('Tongue', buildOval(0, HEAD_CY + A.headRy * 0.62, 4.6, 2.6), TONGUE), styledShape('OpenM', buildOval(0, HEAD_CY + A.headRy * 0.56, 6.8, 5.2), MOUTH_DARK, mouthStrokeCol, sw * 0.65)] }),
    makeLayer({ ind: 35, nm: 'Face_MouthThink', parent: ID_FACE_25D, o: scalarT((k) => (k.mouth === 'think' ? 100 : 0), true), shapes: [grp('Th', [shPath(stProp(cleanShape({ c: false, v: [[-4.4, HEAD_CY + A.headRy * 0.54], [0, HEAD_CY + A.headRy * 0.49], [4.8, HEAD_CY + A.headRy * 0.53]], i: [[0, 0], [-2.2, 0], [-1.4, 0.5]], o: [[1.4, -0.5], [2.2, 0], [0, 0]] }))), st(mouthStrokeCol, 2.5)])] }),
    makeLayer({ ind: 36, nm: 'Face_EyesNormal25D', parent: ID_FACE_25D, p: vecT((k) => [(k.gazeX ?? 0) * 0.65, (k.gazeY ?? 0) * 0.55, 0]), o: scalarT((k) => (k.eyeMode === 'normal' || k.eyeMode === 'deadpan' ? 100 : 0), true), shapes: buildEyeNormalShapes() }),
    makeLayer({ ind: 37, nm: 'Face_EyesHappy25D', parent: ID_FACE_25D, o: scalarT((k) => (k.eyeMode === 'happy' || k.eyeMode === 'wink' ? 100 : 0), true), shapes: [grp('HappyArcs', [shPath(stProp(cleanShape({ c: false, v: [[-EYE_DX - 5.6, EYE_Y + 1.4], [-EYE_DX, EYE_Y - 3.8], [-EYE_DX + 5.6, EYE_Y + 1.4]], i: [[0, 0], [-3, 0], [-1.6, -1.8]], o: [[1.6, -1.8], [3, 0], [0, 0]] }))), shPath(stProp(cleanShape({ c: false, v: [[EYE_DX - 5.6, EYE_Y + 1.4], [EYE_DX, EYE_Y - 3.8], [EYE_DX + 5.6, EYE_Y + 1.4]], i: [[0, 0], [-3, 0], [-1.6, -1.8]], o: [[1.6, -1.8], [3, 0], [0, 0]] }))), st(RETRO_INK, 3.0)])] }),
    makeLayer({ ind: 38, nm: 'Face_EyesBlink25D', parent: ID_FACE_25D, o: scalarT((k) => (k.eyeMode === 'blink' ? 100 : 0), true), shapes: [grp('BlinkArcs', [shPath(stProp(cleanShape({ c: false, v: [[-EYE_DX - 5.4, EYE_Y + 0.5], [-EYE_DX, EYE_Y + 2.4], [-EYE_DX + 5.4, EYE_Y + 0.5]], i: [[0, 0], [-2.8, 0], [-1.6, 1.0]], o: [[1.6, 1.0], [2.8, 0], [0, 0]] }))), shPath(stProp(cleanShape({ c: false, v: [[EYE_DX - 5.4, EYE_Y + 0.5], [EYE_DX, EYE_Y + 2.4], [EYE_DX + 5.4, EYE_Y + 0.5]], i: [[0, 0], [-2.8, 0], [-1.6, 1.0]], o: [[1.6, 1.0], [2.8, 0], [0, 0]] }))), st(RETRO_INK, 2.8)])] }),
    makeLayer({ ind: 39, nm: 'Face_EyesWince25D', parent: ID_FACE_25D, o: scalarT((k) => (k.eyeMode === 'wince' ? 100 : 0), true), shapes: [grp('Wince', [shPath(stProp(cleanShape({ c: false, v: [[-EYE_DX - 4.0, EYE_Y - 3.4], [-EYE_DX + 3.6, EYE_Y + 0.2], [-EYE_DX - 4.0, EYE_Y + 3.6]], i: [[0, 0], [-1.4, -1.1], [0, 0]], o: [[0, 0], [-1.4, 1.1], [0, 0]] }))), shPath(stProp(cleanShape({ c: false, v: [[EYE_DX + 4.0, EYE_Y - 3.4], [EYE_DX - 3.6, EYE_Y + 0.2], [EYE_DX + 4.0, EYE_Y + 3.6]], i: [[0, 0], [1.4, -1.1], [0, 0]], o: [[0, 0], [1.4, 1.1], [0, 0]] }))), st(RETRO_INK, 3.0)])] }),
    makeLayer({
      ind: 40, nm: 'Face_CheeksNose25D', parent: ID_FACE_25D,
      shapes: [
        ...(style === 'chibi_anime_cel' ? [filled('DotNose', buildOval(0, HEAD_CY + A.headRy * 0.34, 1.3, 1.3), skin.edge)] : [grp('Nose', [shPath(stProp(cleanShape({ c: false, v: [[-2.6, HEAD_CY + A.headRy * 0.28], [0, HEAD_CY + A.headRy * 0.36], [2.6, HEAD_CY + A.headRy * 0.28]], i: [[0, 0], [-1.4, 0], [-0.7, 0.8]], o: [[0.7, 0.8], [1.4, 0], [0, 0]] }))), st(skin.shade, 2.2)])]),
        filled('CheekL', buildOval(-A.headRx * 0.62, HEAD_CY + A.headRy * 0.34, A.headRx * 0.17, 3.2), cheek, style === 'clay_plush_3d' ? 66 : 52),
        filled('CheekR', buildOval(A.headRx * 0.62, HEAD_CY + A.headRy * 0.34, A.headRx * 0.17, 3.2), cheek, style === 'clay_plush_3d' ? 66 : 52),
      ],
    }),
    buildHeadLayer(),
    ...(!hasHp
      ? [
          makeLayer({ ind: ID_EAR_L_25D, nm: 'Head_EarL25D', parent: ID_HEAD, p: vecT((k) => [-A.headRx + 1 + computeHeadTurn25D(k.headTurn ?? 0).leftEarDx, HEAD_CY + 3, 0]), s: vecT((k) => [computeHeadTurn25D(k.headTurn ?? 0).leftEarSx, 100, 100]), shapes: earShapesL }),
          makeLayer({ ind: ID_EAR_R_25D, nm: 'Head_EarR25D', parent: ID_HEAD, p: vecT((k) => [A.headRx - 1 + computeHeadTurn25D(k.headTurn ?? 0).rightEarDx, HEAD_CY + 3, 0]), s: vecT((k) => [computeHeadTurn25D(k.headTurn ?? 0).rightEarSx, 100, 100]), shapes: earShapesR }),
        ]
      : []),

    // Torso, Seamless Upper Arms, Optional Traced Prop / Chest Badge & Neck
    ...(dna.customPropPath && dna.customPropPath.v.length >= 3
      ? [
          makeLayer({
            ind: 49,
            nm: 'TracedCustomPropBadge',
            parent: dna.customPropPath.placement === 'crown' ? ID_HEAD : ID_TORSO,
            p: stProp(
              dna.customPropPath.placement === 'belly'
                ? [0, (A.torsoTopY + A.torsoBotY) * 0.52, 0]
                : dna.customPropPath.placement === 'crown'
                  ? [0, HEAD_CY - A.headRy - 18, 0]
                  : [A.torsoHalfW + 38, A.torsoTopY - 8, 0],
            ),
            s: stProp([
              Math.max(25, Math.min(115, dna.customPropPath.scale ?? 54)),
              Math.max(25, Math.min(115, dna.customPropPath.scale ?? 54)),
              100,
            ]),
            shapes: [
              styledShape(
                'TracedProp',
                {
                  c: dna.customPropPath.c,
                  v: dna.customPropPath.v,
                  i: dna.customPropPath.i,
                  o: dna.customPropPath.o,
                },
                hexToRgba(dna.customPropPath.fillHex || spec.outfit.accentHex),
                A.inkOverride ?? deriveOklchRamp(dna.customPropPath.fillHex || spec.outfit.accentHex).edge,
                sw > 0 ? 4.2 : 0,
              ),
              grp('TracedPropHalo', [
                shPath(stProp(cleanShape({
                  c: dna.customPropPath.c,
                  v: dna.customPropPath.v,
                  i: dna.customPropPath.i,
                  o: dna.customPropPath.o,
                }))),
                st([1, 1, 1, 0.92], 9.0),
              ]),
            ],
          }),
        ]
      : []),
    ...buildTorsoLayers(),
    makeLayer({ ind: ID_ARM_R_UP, nm: 'ArmR_UpperSleeve', parent: ID_TORSO, p: stProp([-A.shoulderDx, A.shoulderY, 0]), r: scalarT((k) => k.rArmRUpper), shapes: buildArmShapes(true) }),
    makeLayer({ ind: ID_ARM_L_UP, nm: 'ArmL_UpperSleeve', parent: ID_TORSO, p: stProp([A.shoulderDx, A.shoulderY, 0]), r: scalarT((k) => k.rArmLUpper), shapes: buildArmShapes(true) }),
    makeLayer({ ind: 52, nm: 'Torso_Neck', parent: ID_TORSO, shapes: [styledShape('Neck', buildOval(0, A.torsoTopY - 2, 6.4, 7.5), skin.base, ink(skin), sw * 0.85)] }),

    // Pelvis & Seamless Union IK Legs (ZERO knee rings!) + Counter-Rotating Flat-Floor Shoes
    makeLayer({ ind: 55, nm: 'Pelvis', parent: ID_ROOT, shapes: [styledShape('Pelvis', buildOval(0, A.hipY, A.waistHalfW, 8.5), pants.base, ink(pants), sw)] }),
    makeLayer({ ind: ID_LEG_R_LOW, nm: 'LegR_LowerIK', parent: ID_LEG_R_UP, p: stProp([0, A.thighLen, 0]), r: scalarT((k) => k.rLegRLower), shapes: buildLegShapes(false) }),
    makeLayer({ ind: ID_LEG_R_SHOE, nm: 'LegR_ShoeFlatIK', parent: ID_LEG_R_LOW, p: stProp([0, A.shinAnkleLen, 0]), r: scalarT((k) => k.rShoeRRot), shapes: buildShoeShapes(-1) }),
    makeLayer({ ind: ID_LEG_R_UP, nm: 'LegR_ThighIK', parent: ID_ROOT, p: stProp([-A.hipDx, A.hipY, 0]), r: scalarT((k) => k.rLegRUpper), shapes: buildLegShapes(true) }),
    makeLayer({ ind: ID_LEG_L_LOW, nm: 'LegL_LowerIK', parent: ID_LEG_L_UP, p: stProp([0, A.thighLen, 0]), r: scalarT((k) => k.rLegLLower), shapes: buildLegShapes(false) }),
    makeLayer({ ind: ID_LEG_L_SHOE, nm: 'LegL_ShoeFlatIK', parent: ID_LEG_L_LOW, p: stProp([0, A.shinAnkleLen, 0]), r: scalarT((k) => k.rShoeLRot), shapes: buildShoeShapes(1) }),
    makeLayer({ ind: ID_LEG_L_UP, nm: 'LegL_ThighIK', parent: ID_ROOT, p: stProp([A.hipDx, A.hipY, 0]), r: scalarT((k) => k.rLegLUpper), shapes: buildLegShapes(true) }),

    // Back Hair / Band
    ...(hasHp ? [makeLayer({ ind: 69, nm: 'Head_Band25D', parent: ID_HAIR_B_25D, shapes: [grp('BandFill', [shPath(stProp(cleanShape(hpBand))), st(hpRamp.base, 6.8)]), ...(sw > 0 ? [grp('BandOut', [shPath(stProp(cleanShape(hpBand))), st(ink(hpRamp), 10.6)])] : [])] })] : []),
    ...hairBundle.backLayers,

    // 2.5D & Skeleton Pivots
    makeLayer({ ind: ID_FACE_25D, nm: 'Pivot_FaceRig25D', parent: ID_HEAD, p: vecT((k) => { const ht = computeHeadTurn25D(k.headTurn ?? 0); return [ht.faceDx, ht.faceDy, 0]; }), s: vecT((k) => { const ht = computeHeadTurn25D(k.headTurn ?? 0); return [ht.faceSx, 100, 100]; }), shapes: [] }),
    makeLayer({ ind: ID_HAIR_F_25D, nm: 'Pivot_HairFront25D', parent: ID_HEAD, p: vecT((k) => [computeHeadTurn25D(k.headTurn ?? 0).hairFrontDx, 0, 0]), shapes: [] }),
    makeLayer({ ind: ID_HAIR_B_25D, nm: 'Pivot_HairBack25D', parent: ID_HEAD, p: vecT((k) => [computeHeadTurn25D(k.headTurn ?? 0).backHairDx, 0, 0]), shapes: [] }),
    makeLayer({ ind: ID_HEAD, nm: 'Pivot_Head', parent: ID_TORSO, p: vecT((k) => [0, A.headPivotY + (k.headDy ?? 0), 0]), r: scalarT((k) => k.headRot ?? 0), shapes: [] }),
    makeLayer({ ind: ID_TORSO, nm: 'Pivot_Torso', parent: ID_ROOT, p: stProp([0, 0, 0]), r: scalarT((k) => k.torsoRot ?? 0), shapes: [] }),
    makeLayer({ ind: ID_ROOT, nm: 'Pivot_BodyRoot', p: vecT((k) => [CX + (k.rootDx ?? 0), A.rootY + (k.rootDy ?? 0), 0]), r: scalarT((k) => k.rootRot ?? 0), s: vecT((k) => [k.bodySx ?? 100, k.bodySy ?? 100, 100]), shapes: [] }),

    // Unparented Ground Shadow
    makeLayer({
      ind: 200, nm: 'GroundShadow',
      p: vecT((k) => [CX + (k.rootDx ?? 0) * 0.4, GROUND_Y + 1, 0]),
      s: vecT((k) => { const sc = Math.max(64, 100 - Math.max(0, -(k.rootDy ?? 0)) * 2.2); return [sc, sc, 100]; }),
      o: scalarT((k) => Math.max(12, 24 - Math.max(0, -(k.rootDy ?? 0)) * 0.7)),
      shapes: [filled('Shadow', buildOval(0, 0, 42, 7.2), SHADOW)],
    }),
  ];

  const doc = {
    v: '5.7.4',
    fr: FPS,
    ip: 0,
    op: TOTAL_FRAMES,
    w: W,
    h: H,
    nm: `MascotForge_${dna.id}_${style}_PhaseB`,
    ddd: 0,
    assets: [],
    layers,
  };

  if (opts?.lipSyncText && opts.lipSyncText.trim().length > 0) {
    injectVisemesIntoRiggedTalk(doc, opts.lipSyncText);
  }

  return { doc, dna, style };
}
