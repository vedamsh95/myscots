/**
 * myscots v3.1 Master Biomechanical Brand Mascot Compiler (`creatureCompiler.ts`)
 *
 * Rebuilt from the ground up on Duolingo's official 10-step geometric construction rules
 * + Preston Blair / Stephen Silver / Tom Bancroft unified-silhouette character design:
 *   • ONE unified architectural silhouette per species (NEVER circles + pasted parts!)
 *   • Huge expressive white capsule eyes owning ~60-64% of face width + inward-focused
 *     charcoal pill pupils + crisp Pac-Man circular specular notch (zero clutter!)
 *   • Owl's TWO-TONE SCULPTED BEAK *IS* THE MOUTH (lower orange U-cup morphs open to
 *     reveal interior + tongue — zero extra human mouth underneath!)
 *   • Same-color flush curved flipper wings rooted deep inside the torso wall
 *   • 3 crisp D-shaped belly feather scallops (no belly oval splitting the body!)
 *   • Crisp 2.5D top-left crown rim highlight + clean detached "Tic-Tac" capsule feet
 *   • All 5 Art Universes (PopBlock, Vinyl Pop, Bento Cut, Editorial Ink, Storybook)
 *   • All 6 Composable Action Channels + Wide 560x240 Ground-Locked Walk A->B & Swoop Fly!
 */

import {
  animScalar,
  animVec,
  buildOval,
  cleanShape,
  filled,
  grp,
  makeLayer,
  r2,
  shPath,
  st,
  stProp,
  styledShape,
  type BezierShape,
  type Vec2,
} from '../../engine/bezierMath';
import { deriveOklchRamp, hexToRgba, type RGBA } from '../../dna/oklchPalette';
import { buildMorphedMouth } from '../../engine/fluid/actingEngine';
import type { ArtUniverseV2Id } from '../v2/fluidCharacterCompiler';
import { simulateSpringChainTimeline } from '../../engine/creature/springChain';
import { evaluateOcularFrame, type CreatureEyeMoodId } from '../../engine/creature/ocularEngine';
import {
  evaluateAvianWing,
  isFrontOverlapWingAction,
  type WingActionId,
} from '../../engine/creature/avianWingSolver';
import {
  evaluateLocomotionTimeline,
  getLocomotionMeta,
  type BodyPhysicsId,
  type LocomotionPathId,
  type MotionDnaV3,
} from '../../engine/creature/locomotionEngine';

export type CreatureSpeciesId = 'owl_avian' | 'fox_tailed' | 'elephant_trunk' | 'avocado_ocular';
export type CreatureMouthMoodId = 'auto' | 'happy_open' | 'warm_smile' | 'gasp_o' | 'smirk_cool' | 'cheer_wide';

export interface CreatureMascotV3Spec {
  id: string;
  name: string;
  role: string;
  species: CreatureSpeciesId;
  artUniverse: ArtUniverseV2Id;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  eyeIrisHex: string;
  cheekHex: string;
  eyeMood: CreatureEyeMoodId;
  mouthMood: CreatureMouthMoodId;
  wingAction: WingActionId;
  bodyPhysics: BodyPhysicsId;
  locomotion: LocomotionPathId;
  motionDna: MotionDnaV3;
  glasses?: 'none' | 'round_wire' | 'retro_shades';
  showSparkles?: boolean;
}

function animShapeLinear(samples: Array<{ t: number; s: BezierShape }>) {
  return {
    a: 1,
    k: samples.map((kf, idx) =>
      idx === samples.length - 1
        ? { t: kf.t, s: [kf.s] }
        : { t: kf.t, s: [kf.s], i: { x: [1], y: [1] }, o: { x: [0], y: [0] } },
    ),
  };
}

function mkStar(cx: number, cy: number, rad: number): BezierShape {
  const ir = rad * 0.34;
  const v: Vec2[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const radCur = i % 2 === 0 ? rad : ir;
    v.push([cx + Math.cos(a) * radCur, cy + Math.sin(a) * radCur]);
  }
  const z = Array.from({ length: 8 }, () => [0, 0] as Vec2);
  return cleanShape({ c: true, v, i: z, o: z });
}

/** Bold rounded 5-point golden star (exact Duolingo Starry-Eye sticker Row 4 Center!) */
function mk5PointStar(cx: number, cy: number, rad: number): BezierShape {
  const ir = rad * 0.48;
  const v: Vec2[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rCur = i % 2 === 0 ? rad : ir;
    v.push([cx + Math.cos(a) * rCur, cy + Math.sin(a) * rCur]);
  }
  const z = Array.from({ length: 10 }, () => [0, 0] as Vec2);
  return cleanShape({ c: true, v, i: z, o: z });
}

/** Radiant 4-point sharp vertical+horizontal lens-flare streak (exact Row 3 Center Hype sticker!) */
function mkLensFlare(cx: number, cy: number, rx: number, ry: number): BezierShape {
  const c = 4.2;
  const v: Vec2[] = [
    [cx, cy - ry], [cx + c, cy - c], [cx + rx, cy], [cx + c, cy + c],
    [cx, cy + ry], [cx - c, cy + c], [cx - rx, cy], [cx - c, cy - c],
  ];
  const z = Array.from({ length: 8 }, () => [0, 0] as Vec2);
  return cleanShape({ c: true, v, i: z, o: z });
}

function mkHeart(cx: number, cy: number, s: number): BezierShape {
  return cleanShape({
    c: true,
    v: [[cx, cy - s * 0.25], [cx + s * 0.85, cy - s * 0.55], [cx, cy + s * 0.9], [cx - s * 0.85, cy - s * 0.55]],
    i: [[-s * 0.25, -s * 0.55], [0, -s * 0.45], [s * 0.72, -s * 0.2], [0, s * 0.48]],
    o: [[s * 0.25, -s * 0.55], [0, s * 0.48], [-s * 0.72, -s * 0.2], [0, -s * 0.45]],
  });
}

/** Crisp vertical/horizontal rounded capsule ("Tic-Tac" pill / Duo eye sclera!) */
function buildCapsule(cx: number, cy: number, rx: number, ry: number): BezierShape {
  const kx = rx * 0.62;
  const ky = ry * 0.62;
  return cleanShape({
    c: true,
    v: [
      [cx, cy - ry],
      [cx + rx, cy],
      [cx, cy + ry],
      [cx - rx, cy],
    ],
    i: [[-kx, 0], [0, -ky], [kx, 0], [0, ky]],
    o: [[kx, 0], [0, ky], [-kx, 0], [0, -ky]],
  });
}

/** Crisp D-shaped feather scallop (flat top, plump curved semi-circle bottom — official Duo Step 10!) */
function buildBellyScallopD(cx: number, cy: number, halfW: number, h: number): BezierShape {
  return cleanShape({
    c: true,
    v: [
      [cx - halfW, cy],
      [cx + halfW, cy],
      [cx, cy + h],
    ],
    i: [[0, -0.5], [0, 0], [halfW * 0.85, 0]],
    o: [[0, 0], [0, h * 0.85], [-halfW * 0.85, 0]],
  });
}

/**
 * OFFICIAL DUO STEP 1 + STEP 2 UNIFIED ROUNDED-SHIELD / TOOTH SILHOUETTE:
 * Smooth broad M-wave crown (two generous pillowy ear-domes + soft central dip)
 * flowing seamlessly down soft-bowed sides into a circular belly base! Zero sharp corners!
 */
function buildOwlShieldSilhouette(rx: number, ry: number): BezierShape {
  return cleanShape({
    c: true,
    v: [
      [0, -ry * 0.80],            // 0: soft center crown valley
      [rx * 0.64, -ry * 0.99],    // 1: right pillowy head-dome peak
      [rx * 0.98, -ry * 0.36],    // 2: right upper temple/cheek
      [rx * 0.96, ry * 0.24],     // 3: right lower belly curve
      [0, ry * 0.98],             // 4: plump circular bottom belly
      [-rx * 0.96, ry * 0.24],    // 5: left lower belly curve
      [-rx * 0.98, -ry * 0.36],   // 6: left upper temple/cheek
      [-rx * 0.64, -ry * 0.99],   // 7: left pillowy head-dome peak
    ],
    i: [
      [-rx * 0.24, 0],
      [-rx * 0.24, -ry * 0.04],
      [-rx * 0.04, -ry * 0.30],
      [rx * 0.06, -ry * 0.24],
      [rx * 0.56, 0],
      [-rx * 0.14, ry * 0.32],
      [-rx * 0.04, ry * 0.26],
      [-rx * 0.24, ry * 0.14],
    ],
    o: [
      [rx * 0.24, 0],
      [rx * 0.24, ry * 0.14],
      [rx * 0.04, ry * 0.26],
      [-rx * 0.14, ry * 0.32],
      [-rx * 0.56, 0],
      [-rx * 0.06, -ry * 0.24],
      [rx * 0.04, -ry * 0.30],
      [rx * 0.24, -ry * 0.04],
    ],
  });
}

/**
 * OFFICIAL DUO STEP 6 + STEP 7 UNIFIED FIGURE-8 FEATHERED EYE MASK:
 * One smooth continuous graphic spectacle mask wrapping around both giant eyes,
 * complete with Duo's iconic sculpted brow-feather tufts on top!
 */
function buildOwlFigure8Mask(eyeDx: number, eyeY: number, eyeRx: number, eyeRy: number): BezierShape {
  const outerX = eyeDx + eyeRx + 7.5;
  const topY = eyeY - eyeRy - 6.5;
  const botY = eyeY + eyeRy + 6.0;
  const midTopY = eyeY - eyeRy * 0.45;
  const midBotY = eyeY + eyeRy * 0.55;
  const tuftX = eyeDx * 0.88;
  return cleanShape({
    c: true,
    v: [
      [0, midTopY],                     // 0: center brow dip
      [tuftX - 5, topY - 4.5],          // 1: right inner feather crest
      [tuftX + 6, topY - 1.5],          // 2: right outer brow crest
      [outerX, eyeY],                   // 3: right outer cheek wrap
      [eyeDx, botY],                    // 4: right lower eye cup
      [0, midBotY],                     // 5: center under-beak pinch
      [-eyeDx, botY],                   // 6: left lower eye cup
      [-outerX, eyeY],                  // 7: left outer cheek wrap
      [-tuftX - 6, topY - 1.5],         // 8: left outer brow crest
      [-tuftX + 5, topY - 4.5],         // 9: left inner feather crest
    ],
    i: [
      [-6, 0], [-6, 1], [-4, -3], [0, -eyeRy * 0.72], [eyeRx * 0.75, 0],
      [6, 0], [eyeRx * 0.75, 0], [0, eyeRy * 0.72], [-4, 2], [-4, -1],
    ],
    o: [
      [6, 0], [4, -1], [8, 2], [0, eyeRy * 0.72], [-eyeRx * 0.75, 0],
      [-6, 0], [-eyeRx * 0.75, 0], [0, -eyeRy * 0.72], [4, -3], [6, 1],
    ],
  });
}

/**
 * OFFICIAL DUO STEP 8 + STEP 9 SCULPTED TWO-TONE BEAK (THE BEAK *IS* THE MOUTH!):
 * Upper golden dome overhangs gently; lower warm-orange U-cup stretches smoothly downward
 * when open > 0.14 (and plunges down to bottom of belly on `jawDropAmt` Tex Avery shock!).
 */
function buildSculptedOwlBeak(cx: number, cy: number, open: number, jawDropAmt = 0) {
  const drop = open * 17.5 + jawDropAmt * 40.0;
  const upperW = 12.2;
  const upper = cleanShape({
    c: true,
    v: [
      [cx, cy - 6.8],
      [cx + upperW, cy + 1.2],
      [cx, cy + 3.2],
      [cx - upperW, cy + 1.2],
    ],
    i: [[-6.5, 0], [0, -4.6], [6.8, 0], [0, 1.4]],
    o: [[6.5, 0], [0, 1.4], [-6.8, 0], [0, -4.6]],
  });

  const lowerW = 9.0 + open * 1.4 - jawDropAmt * 1.4;
  const lowerBotY = cy + 8.6 + drop;
  const lower = cleanShape({
    c: true,
    v: [
      [cx - lowerW, cy + 0.8],
      [cx + lowerW, cy + 0.8],
      [cx, lowerBotY],
    ],
    i: [[0, -1], [0, -1], [lowerW * 0.85, 0]],
    o: [[0, 6.2 + drop * 0.65], [0, 6.2 + drop * 0.65], [-lowerW * 0.85, 0]],
  });

  const cavW = Math.max(1.5, lowerW - 2.6);
  const cavBotY = cy + 2.0 + drop * 0.90;
  const cavity = cleanShape({
    c: true,
    v: [
      [cx - cavW, cy + 1.6],
      [cx + cavW, cy + 1.6],
      [cx, cavBotY],
    ],
    i: [[0, 0], [0, 0], [cavW * 0.80, 0]],
    o: [[0, drop * 0.62], [0, drop * 0.62], [-cavW * 0.80, 0]],
  });

  const tW = cavW * 0.72;
  const tTop = cavBotY - Math.min(11, Math.max(4, drop * 0.34));
  const tongue = cleanShape({
    c: true,
    v: [
      [cx - tW, cavBotY - 1.5],
      [cx, tTop],
      [cx + tW, cavBotY - 1.5],
      [cx, cavBotY],
    ],
    i: [[0, 0], [-tW * 0.55, 0], [0, -2], [tW * 0.65, 0]],
    o: [[0, -2], [tW * 0.55, 0], [0, 0], [-tW * 0.65, 0]],
  });

  return { upper, lower, cavity, tongue };
}

/**
 * UNIFIED GRAPHIC PEAR-FOX SILHOUETTE:
 * Plump rounded pear body (wider soft cheeks & grounded belly, gentle tapered forehead)
 * so the ears & M-wave cream cheek-mask merge into ONE unmistakable iconic fox!
 */
function buildFoxPearSilhouette(rx: number, ry: number): BezierShape {
  return cleanShape({
    c: true,
    v: [
      [0, -ry * 0.98],
      [rx * 0.86, -ry * 0.46],
      [rx * 1.04, ry * 0.16],
      [rx * 0.78, ry * 0.80],
      [0, ry * 0.99],
      [-rx * 0.78, ry * 0.80],
      [-rx * 1.04, ry * 0.16],
      [-rx * 0.86, -ry * 0.46],
    ],
    i: [
      [-rx * 0.48, 0], [-rx * 0.16, -ry * 0.30], [0, -ry * 0.28], [rx * 0.18, -ry * 0.18],
      [rx * 0.48, 0], [rx * 0.22, ry * 0.16], [0, ry * 0.28], [-rx * 0.14, ry * 0.28],
    ],
    o: [
      [rx * 0.48, 0], [rx * 0.14, ry * 0.28], [0, ry * 0.28], [-rx * 0.22, ry * 0.16],
      [-rx * 0.48, 0], [-rx * 0.18, -ry * 0.18], [0, -ry * 0.28], [rx * 0.16, -ry * 0.30],
    ],
  });
}

/**
 * ICONIC FOX M-WAVE CREAM CHEEK & BELLY MASK:
 * Sweeps gracefully across the lower face & belly with soft furry cheek peaks,
 * dividing the fox's face into a high-craft Kurzgesagt/Pixar 2-tone graphic mask!
 */
function buildFoxCreamMask(rx: number, ry: number): BezierShape {
  return cleanShape({
    c: true,
    v: [
      [0, 1],                       // 0: nose bridge peak
      [rx * 0.56, 7],               // 1: right under-eye sweep
      [rx * 1.01, 4],               // 2: right fluffy cheek tip
      [rx * 0.86, ry * 0.58],       // 3: right lower cheek/belly
      [0, ry * 0.96],               // 4: bottom belly union
      [-rx * 0.86, ry * 0.58],      // 5: left lower cheek/belly
      [-rx * 1.01, 4],              // 6: left fluffy cheek tip
      [-rx * 0.56, 7],              // 7: left under-eye sweep
    ],
    i: [
      [-10, 0], [-14, 2], [-10, -4], [8, -14],
      [rx * 0.52, 0], [-10, 16], [6, 12], [12, 2],
    ],
    o: [
      [10, 0], [12, 2], [6, 12], [-10, 16],
      [-rx * 0.52, 0], [8, -14], [-10, -4], [-14, 2],
    ],
  });
}

/**
 * GROUNDED PRESTON-BLAIR ELEPHANT BELL SILHOUETTE:
 * Heavy-bottomed endearing pear-bell volume (slightly narrower round crown, plush broad lower belly)
 * that communicates lovable baby-elephant weight immediately in pure silhouette!
 */
function buildElephantBellSilhouette(rx: number, ry: number): BezierShape {
  return cleanShape({
    c: true,
    v: [
      [0, -ry * 0.96],
      [rx * 0.86, -ry * 0.44],
      [rx * 1.02, ry * 0.24],
      [rx * 0.78, ry * 0.84],
      [0, ry * 0.98],
      [-rx * 0.78, ry * 0.84],
      [-rx * 1.02, ry * 0.24],
      [-rx * 0.86, -ry * 0.44],
    ],
    i: [
      [-rx * 0.50, 0], [-rx * 0.16, -ry * 0.28], [-rx * 0.02, -ry * 0.30], [rx * 0.16, -ry * 0.16],
      [rx * 0.54, 0], [rx * 0.20, ry * 0.14], [0, ry * 0.30], [-rx * 0.14, ry * 0.28],
    ],
    o: [
      [rx * 0.50, 0], [rx * 0.14, ry * 0.28], [0, ry * 0.30], [-rx * 0.20, ry * 0.14],
      [-rx * 0.54, 0], [-rx * 0.16, -ry * 0.16], [rx * 0.02, -ry * 0.30], [rx * 0.16, -ry * 0.28],
    ],
  });
}

/** Soft-rounded heart-kidney baby elephant ear (NEVER a plain pasted oval!) */
function buildElephantEarShape(side: -1 | 1, w: number, h: number): BezierShape {
  return cleanShape({
    c: true,
    v: [
      [0, -h * 0.42],
      [side * w * 0.72, -h * 0.96],
      [side * w * 1.12, -h * 0.16],
      [side * w * 0.82, h * 0.86],
      [side * w * 0.18, h * 0.80],
      [0, h * 0.32],
    ],
    i: [
      [0, 0], [-side * w * 0.34, 0], [0, -h * 0.44], [side * w * 0.26, -h * 0.26],
      [side * w * 0.26, h * 0.16], [0, h * 0.22],
    ],
    o: [
      [side * w * 0.18, -h * 0.38], [side * w * 0.34, 0], [0, h * 0.48], [-side * w * 0.24, h * 0.22],
      [-side * w * 0.18, -h * 0.14], [0, 0],
    ],
  });
}

/** Sculpted graphic avocado pear silhouette (plush narrow crown, generous balanced belly) */
function buildAvocadoBodySilhouette(rx: number, ry: number): BezierShape {
  return cleanShape({
    c: true,
    v: [
      [0, -ry * 1.02],
      [rx * 0.68, -ry * 0.52],
      [rx * 1.04, ry * 0.24],
      [rx * 0.82, ry * 0.84],
      [0, ry * 1.00],
      [-rx * 0.82, ry * 0.84],
      [-rx * 1.04, ry * 0.24],
      [-rx * 0.68, -ry * 0.52],
    ],
    i: [
      [-rx * 0.42, 0], [-rx * 0.16, -ry * 0.28], [-rx * 0.04, -ry * 0.34], [rx * 0.16, -ry * 0.18],
      [rx * 0.54, 0], [rx * 0.22, ry * 0.16], [0, ry * 0.34], [-rx * 0.14, ry * 0.26],
    ],
    o: [
      [rx * 0.42, 0], [rx * 0.14, ry * 0.26], [0, ry * 0.34], [-rx * 0.22, ry * 0.16],
      [-rx * 0.54, 0], [-rx * 0.16, -ry * 0.18], [rx * 0.04, -ry * 0.34], [rx * 0.16, -ry * 0.28],
    ],
  });
}

/** Crisp razor-clean 2.5D top-left outer crown rim highlight (hugs outer curve cleanly!) */
function buildCrownRimHighlight(rx: number, ry: number): BezierShape {
  return cleanShape({
    c: true,
    v: [
      [-rx * 0.93, -ry * 0.30],
      [-rx * 0.64, -ry * 0.96],
      [-rx * 0.24, -ry * 0.88],
      [-rx * 0.56, -ry * 0.84],
      [-rx * 0.82, -ry * 0.24],
    ],
    i: [
      [-2, 10], [-rx * 0.16, ry * 0.12], [-rx * 0.14, -ry * 0.04], [rx * 0.12, -ry * 0.04], [0, -14],
    ],
    o: [
      [0, -18], [rx * 0.14, -ry * 0.04], [-rx * 0.06, ry * 0.03], [-rx * 0.16, ry * 0.12], [-5, 4],
    ],
  });
}

export function compileCreatureMascotV3(spec: CreatureMascotV3Spec) {
  const locoMeta = getLocomotionMeta(spec.locomotion);
  const { stageW, stageH, totalFrames } = locoMeta;

  const isPopBlock = spec.artUniverse === 'popblock_studio';
  const isVinyl = spec.artUniverse === 'vinyl_pop';
  const isBento = spec.artUniverse === 'bento_cut';
  const isInk = spec.artUniverse === 'editorial_ink';
  const sw = isPopBlock || isVinyl || isBento ? 0 : isInk ? 2.8 : 2.2;

  const primary = deriveOklchRamp(spec.primaryHex);
  const secondary = deriveOklchRamp(spec.secondaryHex);
  const accent = deriveOklchRamp(spec.accentHex);
  const iris = deriveOklchRamp(spec.eyeIrisHex);
  const cheek = hexToRgba(spec.cheekHex, 1);

  const WHITE: RGBA = [1, 1, 1, 1];
  const CHARCOAL_PUPIL: RGBA = [0.22, 0.22, 0.26, 1]; // Duolingo's crisp warm charcoal pupil (softer & cleaner than harsh #000!)
  const VINYL_DARK: RGBA = [0.11, 0.09, 0.20, 1];
  const INK_PLUM: RGBA = [0.19, 0.12, 0.24, 1];
  const BEAK_LOWER_ORANGE: RGBA = [0.96, 0.56, 0.02, 1]; // Official Duo warm lower beak & Tic-Tac feet orange!
  const BEAK_CAVITY: RGBA = [0.72, 0.34, 0.04, 1];
  const MOUTH_DARK: RGBA = [0.36, 0.12, 0.18, 1];
  const TONGUE: RGBA = [0.98, 0.56, 0.64, 1];
  const SHADOW: RGBA = [0.44, 0.38, 0.72, 1];
  const FX_GOLD: RGBA = [1.0, 0.80, 0.24, 1];
  const FX_CORAL: RGBA = [1.0, 0.42, 0.54, 1];
  const FX_MINT: RGBA = [0.20, 0.83, 0.60, 1];
  const edgeOf = (ramp: ReturnType<typeof deriveOklchRamp>): RGBA => (isInk ? INK_PLUM : ramp.edge);

  const isOwl = spec.species === 'owl_avian';
  const isFox = spec.species === 'fox_tailed';
  const isElephant = spec.species === 'elephant_trunk';
  const isAvocado = spec.species === 'avocado_ocular';

  // Bold, chunky, iconic brand-mascot proportions!
  const bodyRx = isElephant ? 55 : isOwl ? 54 : isFox ? 51 : 51;
  const bodyRy = isAvocado ? 60 : isOwl ? 57 : isElephant ? 54 : 53;
  const footSpreadX = isElephant ? 22 : isAvocado ? 15 : 19;
  const bodyRestHeight = bodyRy + 10;

  // 1) Evaluate Ground-Locked Locomotion & Body Acceleration Timeline
  const locoFrames = evaluateLocomotionTimeline({
    pathId: spec.locomotion,
    bodyPhysics: spec.bodyPhysics,
    wingAction: spec.wingAction,
    motionDna: spec.motionDna,
    footSpreadX,
    bodyRestHeightAboveGround: bodyRestHeight,
    sampleStep: 3,
  });

  // 2) Evaluate Ocular & 2.5D Joystick Head/Face State per frame
  const ocularFrames = locoFrames.map((lf) =>
    evaluateOcularFrame({
      t: lf.t,
      cycleLen: totalFrames,
      mood: spec.eyeMood,
      headRx: bodyRx,
      headRy: bodyRy,
      baseYaw: lf.travelYaw,
      basePitch: lf.travelPitch,
      tempo: spec.motionDna.tempo,
    }),
  );

  // 3) Evaluate Lush Flush Curved Flipper Wings (Owl & Fox — rooted DEEP inside torso wall!)
  const hasWings = isOwl || isFox;
  const wingLen = isOwl ? 44 : 21;
  const wingThick = isOwl ? 16.5 : 9.2;
  const isBellyCheekPose =
    spec.wingAction === 'cheek_squish' ||
    spec.wingAction === 'shy_tuck' ||
    spec.wingAction === 'cry_wipe';
  const wingShoulderY = isFox ? 18 : isBellyCheekPose ? 18 : 2;
  const wingLFrames = hasWings
    ? locoFrames.map((lf) =>
        evaluateAvianWing({
          t: lf.t,
          cycleLen: totalFrames,
          side: -1,
          shoulder: [lf.bodyPos[0] - bodyRx * 0.78, lf.bodyPos[1] + wingShoulderY],
          wingLen,
          thickness: wingThick,
          action: lf.dynamicWingAction ?? spec.wingAction,
          tempo: spec.motionDna.tempo,
          elasticity: spec.motionDna.elasticity,
        }),
      )
    : [];
  const wingRFrames = hasWings
    ? locoFrames.map((lf) =>
        evaluateAvianWing({
          t: lf.t,
          cycleLen: totalFrames,
          side: 1,
          shoulder: [lf.bodyPos[0] + bodyRx * 0.78, lf.bodyPos[1] + wingShoulderY],
          wingLen,
          thickness: wingThick,
          action: lf.dynamicWingAction ?? spec.wingAction,
          tempo: spec.motionDna.tempo,
          elasticity: spec.motionDna.elasticity,
        }),
      )
    : [];

  // 4) Real Mass-Spring-Damper Kinematic Chains (Oversized Lush Fox Tail + Seamless 5-Bone Elephant Trunk!)
  const stiffnessBase = 85 + (1 - spec.motionDna.elasticity) * 110;
  const dampingBase = 10 + (1 - spec.motionDna.elasticity) * 9;

  const foxTailFrames = isFox
    ? simulateSpringChainTimeline(
        {
          segCount: 4,
          segLens: [17, 19, 18, 14],
          radii: [12.5, 20.5, 23.0, 18.0, 8.2],
          stiffness: stiffnessBase,
          damping: dampingBase,
          inertiaGain: 1.15,
          maxDeflectRad: 1.1,
        },
        locoFrames.map((lf, idx) => {
          const u = lf.t / totalFrames;
          const wagFreq = (2.2 + lf.excitement * 3.0) * spec.motionDna.tempo;
          const wagAmp = 0.24 + lf.excitement * 0.30;
          const wag = Math.sin(u * Math.PI * 2 * wagFreq) * wagAmp;
          const facing = ocularFrames[idx].yaw >= 0 ? -1 : 1;
          const base = facing === -1 ? -2.35 : -0.78;
          return {
            root: [lf.bodyPos[0] + facing * bodyRx * 0.66, lf.bodyPos[1] + bodyRy * 0.44],
            targetAngles: [
              base + wag * 0.5,
              base - 0.24 * facing + wag * 0.8,
              base - 0.54 * facing + wag * 1.1,
              base - 0.80 * facing + wag * 1.3,
            ],
            bodyAccel: lf.bodyAccel,
          };
        }),
      )
    : [];

  const elephantTrunkFrames = isElephant
    ? simulateSpringChainTimeline(
        {
          segCount: 5,
          segLens: [12.5, 12.0, 11.0, 10.0, 8.5],
          radii: [14.5, 12.2, 10.4, 8.8, 7.2, 5.8],
          stiffness: stiffnessBase * 0.9,
          damping: dampingBase * 1.05,
          inertiaGain: 0.92,
          maxDeflectRad: 1.35,
        },
        locoFrames.map((lf, idx) => {
          const oc = ocularFrames[idx];
          const u = lf.t / totalFrames;
          const act = lf.dynamicWingAction ?? spec.wingAction;
          const isTrumpet = act === 'wave_hi' || act === 'double_flap_cheer' || act === 'point_up_cta' || lf.excitement > 0.78;
          const sway = Math.sin(u * Math.PI * 2 * 2 * spec.motionDna.tempo) * 0.22;
          const dir = oc.yaw >= -0.05 ? 1 : -1;
          const root: Vec2 = [lf.bodyPos[0] + oc.beakDx, lf.bodyPos[1] + 2 + oc.beakDy];

          if (isTrumpet) {
            const pulse = Math.sin(u * Math.PI * 2 * 3) * 0.14;
            return {
              root,
              targetAngles: [
                Math.PI * 0.5 - dir * 0.52 + pulse,
                Math.PI * 0.5 - dir * 1.15 + pulse,
                Math.PI * 0.5 - dir * 1.85 + pulse,
                Math.PI * 0.5 - dir * 2.45 + pulse,
                Math.PI * 0.5 - dir * 2.95 + pulse,
              ],
              bodyAccel: lf.bodyAccel,
            };
          }
          return {
            root,
            targetAngles: [
              Math.PI * 0.5 - dir * 0.20 + sway * 0.5,
              Math.PI * 0.5 - dir * 0.36 + sway * 0.8,
              Math.PI * 0.5 - dir * 0.68 + sway * 1.05,
              Math.PI * 0.5 - dir * 1.12 + sway * 1.25,
              Math.PI * 0.5 - dir * 1.62 + sway * 1.35,
            ],
            bodyAccel: lf.bodyAccel,
          };
        }),
      )
    : [];

  // 5) ICONIC DUOLINGO PROPORTIONS — HUGE CAPSULE EYES OWNING ~62% OF FACE WIDTH!
  const EYE_DX = r2(isOwl ? 23.0 : isElephant ? 22.5 : isFox ? 21.5 : 19.5);
  const EYE_Y = r2(isOwl ? -13.0 : isAvocado ? -19.0 : isElephant ? -15.5 : -13.0);
  const EYE_RX = isOwl ? 16.8 : isFox ? 14.8 : isElephant ? 14.5 : 13.6;
  const EYE_RY = isOwl ? 20.6 : isFox ? 18.2 : isElephant ? 17.8 : 16.8;
  // Owl beak sits snugly RIGHT BETWEEN the lower half of the two giant eyes!
  const BEAK_Y = r2(isOwl ? EYE_Y + 13.5 : isFox ? EYE_Y + 15.5 : EYE_Y + 16.0);
  const MOUTH_Y = r2(isAvocado ? EYE_Y + 21.0 : BEAK_Y + 10.5);

  const buildEyelidTrack = (cx: number, isTop: boolean, isLeft: boolean) =>
    animShapeLinear(
      ocularFrames.map((oc, idx) => {
        const amt = isTop ? (isLeft ? oc.lidTopL : oc.lidTopR) : isLeft ? oc.lidBotL : oc.lidBotR;
        const pad = amt > 0.02 ? 3.5 : 0;
        const y0 = isTop ? EYE_Y - EYE_RY - pad : EYE_Y + EYE_RY + pad;
        const yEdge = isTop ? EYE_Y - EYE_RY + amt * (EYE_RY * 2.08) : EYE_Y + EYE_RY - amt * (EYE_RY * 1.35);
        const rxL = EYE_RX + 3.0;
        return {
          t: locoFrames[idx].t,
          s: cleanShape({
            c: true,
            v: [[cx - rxL, y0], [cx + rxL, y0], [cx + rxL, yEdge], [cx, yEdge + (isTop ? 2.2 * amt : -2.6 * amt)], [cx - rxL, yEdge]],
            i: [[0, 0], [0, 0], [0, 0], [rxL * 0.55, 0], [0, 0]],
            o: [[0, 0], [0, 0], [0, 0], [-rxL * 0.55, 0], [0, 0]],
          }),
        };
      }),
    );

  // Resolve Mouth / Beak open & smile curves across timeline (auto-couples to viral eye moods!)
  const mouthMetrics = locoFrames.map((lf, idx) => {
    const oc = ocularFrames[idx];
    const u = lf.t / totalFrames;
    let open = 0.05;
    let width = 1.0;
    let smile = 0.78;
    const jawDrop = oc.jawDropAmt;
    if (spec.mouthMood === 'happy_open') { open = 0.62 + Math.sin(u * Math.PI * 4) * 0.14; smile = 0.92; }
    else if (spec.mouthMood === 'cheer_wide') { open = 0.85; width = 1.18; smile = 1.0; }
    else if (spec.mouthMood === 'gasp_o') { open = 0.78; width = 0.58; smile = -0.12; }
    else if (spec.mouthMood === 'smirk_cool') { open = 0.03; width = 0.84; smile = 0.18; }
    else if (spec.mouthMood === 'warm_smile') { open = 0.04; width = 0.95; smile = 0.88; }
    else if (jawDrop > 0.2) { open = 0.45; width = 0.65; smile = -0.2; }
    else if (spec.eyeMood === 'laser_hype') { open = 0.96; width = 0.82; smile = 0.6; }
    else if (spec.eyeMood === 'diva_swoon' || spec.eyeMood === 'shy_tiny') { open = 0.48; width = 0.52; smile = 0.1; }
    else if (spec.eyeMood === 'teary_cry') { open = 0.42 + Math.sin(u * Math.PI * 8) * 0.12; width = 0.6; smile = -0.45; }
    else if (spec.eyeMood === 'puppy_plead' || spec.eyeMood === 'smug_half_lid') { open = 0.03; width = 0.88; smile = 0.75; }
    else {
      // `auto`: sleek closed resting beak/smile on normal frames, joyful open during peak waves/jumps!
      open = lf.excitement > 0.78 ? 0.56 + Math.sin(u * Math.PI * 6) * 0.16 : 0.04;
      smile = spec.eyeMood === 'angry_glare' ? -0.35 : 0.88;
    }
    return { t: lf.t, open, width, smile, jawDrop };
  });

  // Owl animated two-tone beak tracks (Upper dome + Lower morphing orange U-cup + extreme jaw drop!)
  const owlBeakLowerTrack = isOwl
    ? animShapeLinear(mouthMetrics.map((m) => ({ t: m.t, s: buildSculptedOwlBeak(0, BEAK_Y, m.open, m.jawDrop).lower })))
    : null;
  const owlBeakCavityTrack = isOwl
    ? animShapeLinear(mouthMetrics.map((m) => ({ t: m.t, s: buildSculptedOwlBeak(0, BEAK_Y, m.open, m.jawDrop).cavity })))
    : null;
  const owlBeakTongueTrack = isOwl
    ? animShapeLinear(mouthMetrics.map((m) => ({ t: m.t, s: buildSculptedOwlBeak(0, BEAK_Y, m.open, m.jawDrop).tongue })))
    : null;

  // Fox & Avocado morphed mouth tracks
  const mouthCavityTrack = animShapeLinear(mouthMetrics.map((m) => ({ t: m.t, s: buildMorphedMouth(0, MOUTH_Y, m.open, m.width, m.smile).cavity })));
  const mouthTeethTrack = animShapeLinear(mouthMetrics.map((m) => ({ t: m.t, s: buildMorphedMouth(0, MOUTH_Y, m.open, m.width, m.smile).teeth })));
  const mouthTongueTrack = animShapeLinear(mouthMetrics.map((m) => ({ t: m.t, s: buildMorphedMouth(0, MOUTH_Y, m.open, m.width, m.smile).tongue })));
  const mouthSmileTrack = animShapeLinear(mouthMetrics.map((m) => ({ t: m.t, s: buildMorphedMouth(0, MOUTH_Y, m.open, m.width, m.smile).smileLine })));

  // OFFICIAL DUOLINGO EYE CONSTRUCTION:
  // Huge clean white capsule + inward-focused charcoal pill pupil + ONE crisp white circular notch!
  const buildEyeShapes = (tag: 'L' | 'R') => {
    const rx = EYE_RX;
    const ry = EYE_RY;
    // Official Duolingo anti-creepy rule: shift pupil slightly INWARD toward the nose/beak bridge!
    const inwardX = tag === 'L' ? rx * 0.16 : -rx * 0.16;

    if (isVinyl) {
      return [
        filled(`GlintA${tag}`, buildOval(inwardX - rx * 0.24, -ry * 0.28, rx * 0.30, rx * 0.30), WHITE),
        filled(`GlintB${tag}`, buildOval(inwardX + rx * 0.24, ry * 0.26, rx * 0.13, rx * 0.13), WHITE, 88),
        filled(`IrisBounce${tag}`, buildOval(inwardX, ry * 0.34, rx * 0.62, ry * 0.30), iris.lit, 92),
        filled(`VinylOrb${tag}`, buildCapsule(0, 0, rx, ry), VINYL_DARK),
      ];
    }
    if (isBento) {
      return [
        filled(`Notch${tag}`, buildOval(inwardX - rx * 0.22, -ry * 0.24, rx * 0.24, rx * 0.24), WHITE),
        filled(`Pupil${tag}`, buildCapsule(inwardX, 0.5, rx * 0.44, ry * 0.52), CHARCOAL_PUPIL),
        filled(`IrisRing${tag}`, buildCapsule(inwardX, 0.5, rx * 0.62, ry * 0.68), iris.base),
        filled(`Sclera${tag}`, buildCapsule(0, 0, rx, ry), [0.99, 0.98, 0.95, 1]),
      ];
    }
    if (isInk) {
      const lashArc: BezierShape = {
        c: false,
        v: [[-rx - 1.5, -2.0], [0, -ry - 1.2], [rx + 1.5, -2.0]],
        i: [[0, 0], [-rx * 0.68, 0], [0, -2.5]],
        o: [[0, -2.5], [rx * 0.68, 0], [0, 0]],
      };
      return [
        grp(`UpperLash${tag}`, [shPath(stProp(cleanShape(lashArc))), st(INK_PLUM, 3.2)]),
        filled(`Notch${tag}`, buildOval(inwardX - rx * 0.22, -ry * 0.24, rx * 0.24, rx * 0.24), WHITE),
        filled(`Pupil${tag}`, buildCapsule(inwardX, 0.5, rx * 0.48, ry * 0.56), CHARCOAL_PUPIL),
        styledShape(`Sclera${tag}`, buildCapsule(0, 0, rx, ry), WHITE, INK_PLUM, sw * 0.78),
      ];
    }
    // `popblock_studio` & `storybook_editorial` — PURE ICONIC DUOLINGO CAPSULE EYES!
    // Crisp solid white capsule + inward charcoal pill pupil + ONE bold white Pac-Man specular circle!
    return [
      filled(`PacNotch${tag}`, buildOval(inwardX - rx * 0.26, -ry * 0.24, rx * 0.27, rx * 0.27), WHITE),
      filled(`CharcoalPill${tag}`, buildCapsule(inwardX, 0.8, rx * 0.48, ry * 0.56), CHARCOAL_PUPIL),
      styledShape(`Sclera${tag}`, buildCapsule(0, 0, rx, ry), WHITE, isPopBlock ? WHITE : primary.edge, isPopBlock ? 0 : sw * 0.72),
    ];
  };

  // CORE UNIFIED BODY VOLUMES (Species × Art Universe — ZERO "Circle + Pasted Parts"!)
  const buildCoreBodyShapes = () => {
    if (isOwl) {
      const outer = buildOwlShieldSilhouette(bodyRx, bodyRy);
      const maskFig8 = buildOwlFigure8Mask(EYE_DX, EYE_Y, EYE_RX, EYE_RY);
      const rim = buildCrownRimHighlight(bodyRx, bodyRy);
      return [
        // 3 Crisp Official Duo D-Shaped Belly Feather Scallops (2 top row + 1 bottom center — NO giant belly oval!)
        filled('BellyD1', buildBellyScallopD(-14.5, 25, 8.8, 7.6), primary.lit),
        filled('BellyD2', buildBellyScallopD(14.5, 25, 8.8, 7.6), primary.lit),
        filled('BellyD3', buildBellyScallopD(0, 36.5, 9.2, 8.0), primary.lit),
        // Unified Continuous Figure-8 Feathered Eye Mask (100% solid `primary.lit` matching eyelid shutter!)
        filled('OwlFigure8Mask', maskFig8, primary.lit),
        // Clean 2.5D Crown Rim Highlight (exact flat-vector signature of `duo-official-3.png`!)
        ...(isPopBlock ? [filled('OwlRim25D', rim, primary.lit, 78)] : []),
        ...(isVinyl ? [filled('OwlVinylSpec', buildOval(-22, -40, 14, 6.2, -0.35), WHITE, 76)] : []),
        ...(isBento ? [filled('OwlBentoFacet', buildOval(bodyRx * 0.48, 6, bodyRx * 0.44, bodyRy * 0.72), primary.shade, 44)] : []),
        styledShape('OwlBodyShield', outer, primary.base, edgeOf(primary), sw),
      ];
    }

    if (isFox) {
      const outer = buildFoxPearSilhouette(bodyRx, bodyRy);
      const creamMask = buildFoxCreamMask(bodyRx, bodyRy);
      const rim = buildCrownRimHighlight(bodyRx, bodyRy);
      return [
        // Crisp 3-tuft soft chest accent inside the cream belly
        filled('FoxChestTuft', buildBellyScallopD(0, 34, 10, 6), primary.lit, 36),
        // Sweeping M-wave cream cheek-fluff & belly mask!
        filled('FoxCreamMask', creamMask, secondary.base),
        ...(isPopBlock ? [filled('FoxRim25D', rim, primary.lit, 72)] : []),
        ...(isVinyl ? [filled('FoxVinylSpec', buildOval(-18, -36, 13, 5.5, -0.35), WHITE, 76)] : []),
        ...(isBento ? [filled('FoxBentoFacet', buildOval(bodyRx * 0.46, -2, bodyRx * 0.42, bodyRy * 0.70), primary.shade, 44)] : []),
        styledShape('FoxBodyPear', outer, primary.base, edgeOf(primary), sw),
      ];
    }

    if (isElephant) {
      const outer = buildElephantBellSilhouette(bodyRx, bodyRy);
      const rim = buildCrownRimHighlight(bodyRx, bodyRy);
      return [
        // Clean soft lower belly highlight (gentle rounded dome, NOT a jarring pasted sticker!)
        filled('EleBellySoft', buildOval(0, 26, bodyRx * 0.58, bodyRy * 0.42), secondary.base, 88),
        ...(isPopBlock ? [filled('EleRim25D', rim, primary.lit, 76)] : []),
        ...(isVinyl ? [filled('EleVinylSpec', buildOval(-20, -36, 14, 6.0, -0.35), WHITE, 78)] : []),
        ...(isBento ? [filled('EleBentoFacet', buildOval(bodyRx * 0.46, 2, bodyRx * 0.44, bodyRy * 0.74), primary.shade, 44)] : []),
        styledShape('EleBodyBell', outer, primary.base, edgeOf(primary), sw),
      ];
    }

    // `avocado_ocular` — Bold Iconic Graphic Pear Avocado!
    const rind = buildAvocadoBodySilhouette(bodyRx, bodyRy);
    const flesh = buildAvocadoBodySilhouette(bodyRx * 0.85, bodyRy * 0.87);
    const rim = buildCrownRimHighlight(bodyRx * 0.82, bodyRy * 0.82);
    return [
      ...(isPopBlock ? [filled('AvoRim25D', rim, WHITE, 26)] : []),
      ...(isVinyl ? [filled('AvoSpec', buildOval(-15, -36, 11, 5.0, -0.4), WHITE, 72)] : []),
      ...(isBento ? [filled('AvoFacet', buildOval(bodyRx * 0.36, 6, bodyRx * 0.34, bodyRy * 0.68), secondary.shade, 40)] : []),
      styledShape('AvoFlesh', flesh, secondary.base, edgeOf(primary), sw * 0.65),
      styledShape('AvoRind', rind, primary.base, edgeOf(primary), sw),
    ];
  };

  // CLEAN DETACHED "TIC-TAC" PILL FEET (Official Duo Step 4!)
  const buildFootShapes = (side: -1 | 1) => {
    if (isOwl) {
      return [styledShape('OwlTicTacFoot', buildCapsule(1.5 * side, 0, 12.2, 6.6), BEAK_LOWER_ORANGE, edgeOf(accent), sw)];
    }
    if (isElephant) {
      return [
        filled('EleNail1', buildBellyScallopD(-4.2, 1.5, 3.0, 3.8), WHITE, 92),
        filled('EleNail2', buildBellyScallopD(4.2, 1.5, 3.0, 3.8), WHITE, 92),
        styledShape('EleFootPill', buildCapsule(1.5 * side, 0, 14.2, 8.2), primary.shade, edgeOf(primary), sw),
      ];
    }
    if (isFox) {
      const pawCol = deriveOklchRamp('#382426');
      return [styledShape('FoxFootPill', buildCapsule(1.5 * side, 0, 11.4, 6.2), pawCol.base, edgeOf(pawCol), sw)];
    }
    return [styledShape('AvoFootPill', buildCapsule(1.5 * side, 0, 10.6, 5.8), accent.base, edgeOf(accent), sw)];
  };

  // Show floating brow strokes ONLY for angry/side-eye OR in `editorial_ink`
  // (Official Duolingo Owl & Chef's Kiss keep foreheads clean with ZERO floating stick-brows!)
  const showExplicitBrows =
    isInk ||
    spec.eyeMood === 'angry_glare' ||
    spec.eyeMood === 'side_eye_sus';

  // Layer Parenting Hierarchy
  const ID_BODY = 100;
  const ID_FACE = 101;
  const ID_BEAK = 102;
  const ID_BACK_PARALLAX = 103;

  // Sparkles only fire crisply on high-joy moments (never cluttering calm resting poses!)
  const sparkleGate = (lfSpark: number) => (lfSpark > 45 ? lfSpark : 0);

  const frontWings = hasWings && isFrontOverlapWingAction(spec.wingAction);
  const wingStrokeW = frontWings ? Math.max(sw, 2.5) : sw;
  const wingStrokeCol = frontWings ? primary.shade : edgeOf(primary);
  const buildWingLayers = (baseInd: number) =>
    hasWings
      ? [
          makeLayer({
            ind: baseInd, nm: 'Wing_Left', op: totalFrames,
            shapes: [
              grp('WingL', [
                shPath(animShapeLinear(wingLFrames.map((wf, i) => ({ t: locoFrames[i].t, s: wf.shape })))),
                ...(wingStrokeW > 0 ? [st(wingStrokeCol, wingStrokeW)] : []),
                { ty: 'fl', c: stProp(primary.base), o: stProp(100), r: 1, bm: 0, nm: 'F' },
              ]),
            ],
          }),
          makeLayer({
            ind: baseInd + 1, nm: 'Wing_Right', op: totalFrames,
            shapes: [
              grp('WingR', [
                shPath(animShapeLinear(wingRFrames.map((wf, i) => ({ t: locoFrames[i].t, s: wf.shape })))),
                ...(wingStrokeW > 0 ? [st(wingStrokeCol, wingStrokeW)] : []),
                { ty: 'fl', c: stProp(primary.base), o: stProp(100), r: 1, bm: 0, nm: 'F' },
              ]),
            ],
          }),
        ]
      : [];

  // Does the active eye mood replace the standard pupil with a viral Duolingo white-sclera-framed overlay?
  const isSpecialEyeOverlay = (oc: (typeof ocularFrames)[number]) =>
    oc.crescentEyeOpa > 50 ||
    oc.heartEyeOpa > 50 ||
    oc.starEyeOpa > 50 ||
    oc.puppyEyeOpa > 50 ||
    oc.pinpointEyeOpa > 50 ||
    oc.laserEyeOpa > 50;

  const TEAR_AQUA: RGBA = [0.28, 0.84, 1.0, 1];
  const STAR_GOLD: RGBA = [1.0, 0.76, 0.08, 1];

  const layers = [
    // FX Sparkles (crisp minimal clean bursts on joy peaks — matching `duo-official-3.png`!)
    ...(spec.showSparkles !== false
      ? [
          makeLayer({
            ind: 1, nm: 'FX_Sparkles', op: totalFrames,
            p: animVec(locoFrames.map((lf) => ({ t: lf.t, s: [lf.bodyPos[0], lf.bodyPos[1], 0], ease: 'linear' }))),
            o: animScalar(locoFrames.map((lf) => ({ t: lf.t, s: sparkleGate(lf.sparkleOpa), ease: 'linear' }))),
            shapes: [
              filled('S1', mkStar(-68, -56, 9.5), FX_GOLD),
              filled('S2', mkStar(70, -48, 10.5), FX_CORAL),
              filled('S3', mkStar(62, 10, 6.5), FX_MINT),
            ],
          }),
        ]
      : []),

    // ── CHEF'S KISS FLOATING HEART FX (Exact Row 4 Right Sticker!) ──
    ...(spec.wingAction === 'chef_kiss'
      ? [
          makeLayer({
            ind: 2, nm: 'FX_ChefKissHeart', parent: ID_BODY, op: totalFrames,
            p: animVec(locoFrames.map((lf) => {
              const u = lf.t / totalFrames;
              const bob = Math.sin(u * Math.PI * 4) * 5;
              return { t: lf.t, s: [-bodyRx * 1.15, -34 + bob, 0], ease: 'linear' };
            })),
            shapes: [filled('KissHeart', mkHeart(0, 0, 10.5), FX_CORAL)],
          }),
        ]
      : []),

    // ── FRONT-OF-BODY EXPRESSIVE WINGS (UwU Cheek Squish / Shy Belly Tuck / Cry Wipe / Chef Kiss!) ──
    ...(frontWings ? buildWingLayers(3) : []),

    // ── ELEPHANT 5-BONE SEAMLESS CURLING TRUNK (Same Hero Blue + Soft Depth Rim + Cute Pink Tip!) ──
    ...(isElephant
      ? [
          makeLayer({
            ind: 5, nm: 'Elephant_TrunkTip', op: totalFrames,
            p: animVec(elephantTrunkFrames.map((tf, i) => ({ t: locoFrames[i].t, s: [tf.tip[0], tf.tip[1], 0], ease: 'linear' }))),
            r: animScalar(elephantTrunkFrames.map((tf, i) => ({ t: locoFrames[i].t, s: tf.tipAngleDeg, ease: 'linear' }))),
            shapes: [
              styledShape('TrunkTipCup', buildOval(0, 0, 4.4, 5.8), accent.base, edgeOf(primary), sw * 0.65),
            ],
          }),
          makeLayer({
            ind: 6, nm: 'Elephant_Trunk5Bone', op: totalFrames,
            shapes: [
              grp('TrunkTube', [
                shPath(animShapeLinear(elephantTrunkFrames.map((tf, i) => ({ t: locoFrames[i].t, s: tf.tube })))),
                ...(sw > 0 ? [st(edgeOf(primary), sw)] : []),
                { ty: 'fl', c: stProp(primary.lit), o: stProp(100), r: 1, bm: 0, nm: 'F' },
              ]),
            ],
          }),
          makeLayer({
            ind: 7, nm: 'Elephant_TrunkDepth', op: totalFrames,
            p: stProp([0, 3.8, 0]),
            o: stProp(56),
            shapes: [
              grp('TrunkShadowTube', [
                shPath(animShapeLinear(elephantTrunkFrames.map((tf, i) => ({ t: locoFrames[i].t, s: tf.tube })))),
                { ty: 'fl', c: stProp(primary.shade), o: stProp(100), r: 1, bm: 0, nm: 'F' },
              ]),
            ],
          }),
        ]
      : []),

    // ── OPTIONAL GLASSES (2.5D Face-Tracked!) ──
    ...(spec.glasses && spec.glasses !== 'none'
      ? [
          makeLayer({
            ind: 18, nm: 'Face_Glasses', parent: ID_FACE, op: totalFrames,
            shapes: (() => {
              const rxG = EYE_RX + 2.8;
              const ryG = EYE_RY * 0.88;
              const col: RGBA = [0.22, 0.18, 0.30, 1];
              const bridge = cleanShape({ c: false, v: [[-EYE_DX + rxG, EYE_Y], [0, EYE_Y - 1.5], [EYE_DX - rxG, EYE_Y]], i: [[0, 0], [-2, 0], [0, 0]], o: [[0, 0], [2, 0], [0, 0]] });
              if (spec.glasses === 'retro_shades') {
                return [
                  grp('Br', [shPath(stProp(bridge)), st(col, 3.2)]),
                  styledShape('ShL', buildCapsule(-EYE_DX, EYE_Y, rxG, ryG), [0.18, 0.15, 0.28, 1], col, 2.4),
                  styledShape('ShR', buildCapsule(EYE_DX, EYE_Y, rxG, ryG), [0.18, 0.15, 0.28, 1], col, 2.4),
                ];
              }
              return [
                grp('Br', [shPath(stProp(bridge)), st(col, 2.8)]),
                grp('GL', [shPath(stProp(buildCapsule(-EYE_DX, EYE_Y, rxG, ryG))), st(col, 2.8)]),
                grp('GR', [shPath(stProp(buildCapsule(EYE_DX, EYE_Y, rxG, ryG))), st(col, 2.8)]),
              ];
            })(),
          }),
        ]
      : []),

    // ── OFFICIAL TWO-TONE SCULPTED OWL BEAK (THE BEAK *IS* THE MOUTH!) / FOX NOSE ──
    ...(isOwl
      ? [
          makeLayer({
            ind: 20, nm: 'Owl_Beak25D', parent: ID_BEAK, op: totalFrames,
            shapes: [
              // Crisp golden-yellow highlight pill on upper beak roof
              filled('BeakGloss', buildOval(-2.8, BEAK_Y - 3.6, 3.6, 1.5, -0.22), [1.0, 0.94, 0.64, 1], 88),
              // Upper golden overhanging beak dome
              styledShape('BeakUpper', buildSculptedOwlBeak(0, BEAK_Y, 0).upper, accent.base, edgeOf(accent), sw * 0.75),
              // Animated Pink Tongue (visible when lower beak opens!)
              grp('BeakTongue', [
                shPath(owlBeakTongueTrack!),
                { ty: 'fl', c: stProp(TONGUE), o: animScalar(mouthMetrics.map((m) => ({ t: m.t, s: m.open > 0.18 ? 100 : 0, ease: 'hold' }))), r: 1, bm: 0, nm: 'F' },
              ]),
              // Animated Dark-Amber Inner Beak Cavity (visible when open!)
              grp('BeakCavity', [
                shPath(owlBeakCavityTrack!),
                { ty: 'fl', c: stProp(BEAK_CAVITY), o: animScalar(mouthMetrics.map((m) => ({ t: m.t, s: m.open > 0.14 ? 100 : 0, ease: 'hold' }))), r: 1, bm: 0, nm: 'F' },
              ]),
              // Animated Warm-Orange Lower U-Beak (stretches open cleanly when cheering/talking!)
              grp('BeakLower', [
                shPath(owlBeakLowerTrack!),
                ...(sw > 0 ? [st(edgeOf(accent), sw * 0.72)] : []),
                { ty: 'fl', c: stProp(BEAK_LOWER_ORANGE), o: stProp(100), r: 1, bm: 0, nm: 'F' },
              ]),
            ],
          }),
        ]
      : isFox
        ? [
            makeLayer({
              ind: 20, nm: 'Fox_SnoutNose25D', parent: ID_BEAK, op: totalFrames,
              shapes: [
                filled('FoxNoseGloss', buildOval(-2.0, BEAK_Y - 2.0, 2.2, 1.2), WHITE, 82),
                styledShape('FoxNose', buildCapsule(0, BEAK_Y - 0.5, 7.6, 5.2), [0.19, 0.14, 0.18, 1], INK_PLUM, sw * 0.65),
              ],
            }),
          ]
        : []),

    // ── EXPRESSIVE EYEBROWS (Only shown for glare/smug/editorial_ink — clean foreheads on happy Duo!) ──
    ...(showExplicitBrows
      ? [
          makeLayer({
            ind: 22, nm: 'Face_BrowL', parent: ID_FACE, op: totalFrames,
            p: animVec(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: [-EYE_DX, EYE_Y - EYE_RY - 4.0 - oc.browLiftL, 0], ease: 'linear' }))),
            r: animScalar(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: oc.browTiltL, ease: 'linear' }))),
            shapes: [
              grp('BL', [shPath(stProp(cleanShape({ c: false, v: [[-9.5, 1.0], [0, -1.8], [9.5, 1.0]], i: [[0, 0], [-4.0, 0], [-2.2, -0.6]], o: [[2.2, -0.6], [4.0, 0], [0, 0]] }))), st(isInk ? INK_PLUM : primary.edge, 3.6)]),
            ],
          }),
          makeLayer({
            ind: 23, nm: 'Face_BrowR', parent: ID_FACE, op: totalFrames,
            p: animVec(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: [EYE_DX, EYE_Y - EYE_RY - 4.0 - oc.browLiftR, 0], ease: 'linear' }))),
            r: animScalar(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: oc.browTiltR, ease: 'linear' }))),
            shapes: [
              grp('BR', [shPath(stProp(cleanShape({ c: false, v: [[-9.5, 1.0], [0, -1.8], [9.5, 1.0]], i: [[0, 0], [-4.0, 0], [-2.2, -0.6]], o: [[2.2, -0.6], [4.0, 0], [0, 0]] }))), st(isInk ? INK_PLUM : primary.edge, 3.6)]),
            ],
          }),
        ]
      : []),

    // ── VIRAL DUO-GRADE WHITE-SCLERA-FRAMED EYE OVERLAYS (Stars / Hearts / UwU / Waterfall Tears / Pinpoint / Laser Flare!) ──
    makeLayer({
      ind: 24, nm: 'Face_EyeOverlayFX', parent: ID_FACE, op: totalFrames,
      o: animScalar(
        ocularFrames.map((oc, i) => ({
          t: locoFrames[i].t,
          s: Math.max(
            oc.starEyeOpa,
            oc.heartEyeOpa,
            oc.crescentEyeOpa,
            oc.puppyEyeOpa,
            oc.pinpointEyeOpa,
            oc.laserEyeOpa,
            oc.divaLashOpa,
          ),
          ease: 'linear',
        })),
      ),
      shapes: [
        ...(spec.eyeMood === 'starry_awe'
          ? [
              // Row 4 Center: White sclera ring stays visible around dark orb + bold 5-point golden-orange star!
              filled('Star5L', mk5PointStar(-EYE_DX + 2, EYE_Y + 0.5, EYE_RX * 0.56), STAR_GOLD),
              filled('Star5R', mk5PointStar(EYE_DX - 2, EYE_Y + 0.5, EYE_RX * 0.56), STAR_GOLD),
              filled('StarDarkL', buildCapsule(-EYE_DX + 2, EYE_Y + 0.5, EYE_RX * 0.72, EYE_RY * 0.72), CHARCOAL_PUPIL),
              filled('StarDarkR', buildCapsule(EYE_DX - 2, EYE_Y + 0.5, EYE_RX * 0.72, EYE_RY * 0.72), CHARCOAL_PUPIL),
              filled('StarScleraL', buildCapsule(-EYE_DX, EYE_Y, EYE_RX, EYE_RY), WHITE),
              filled('StarScleraR', buildCapsule(EYE_DX, EYE_Y, EYE_RX, EYE_RY), WHITE),
            ]
          : spec.eyeMood === 'heart_eyes'
            ? [
                // Row 2 Right: White sclera + dark glossy pupil + crisp WHITE heart & double sparkle dots inside!
                filled('HSparkL', buildOval(-EYE_DX - 4.5, EYE_Y - 5.5, 2.5, 2.5), WHITE),
                filled('HSparkR', buildOval(EYE_DX - 4.5, EYE_Y - 5.5, 2.5, 2.5), WHITE),
                filled('HeartWhiteL', mkHeart(-EYE_DX + 2.0, EYE_Y + 1.5, 7.6), WHITE),
                filled('HeartWhiteR', mkHeart(EYE_DX - 2.0, EYE_Y + 1.5, 7.6), WHITE),
                filled('HeartOrbL', buildCapsule(-EYE_DX + 2.0, EYE_Y + 0.8, EYE_RX * 0.72, EYE_RY * 0.74), CHARCOAL_PUPIL),
                filled('HeartOrbR', buildCapsule(EYE_DX - 2.0, EYE_Y + 0.8, EYE_RX * 0.72, EYE_RY * 0.74), CHARCOAL_PUPIL),
                filled('HeartScleraL', buildCapsule(-EYE_DX, EYE_Y, EYE_RX, EYE_RY), WHITE),
                filled('HeartScleraR', buildCapsule(EYE_DX, EYE_Y, EYE_RX, EYE_RY), WHITE),
              ]
            : spec.eyeMood === 'puppy_plead' || spec.eyeMood === 'teary_cry'
              ? [
                  // Top-Right UwU & Row 5 Right Waterfall Tears: White sclera + giant glossy pupil + 3 white sparkles (+ aqua tear pools!)
                  ...(spec.eyeMood === 'teary_cry'
                    ? [
                        filled('TearShineL', buildOval(-EYE_DX - 4, EYE_Y + EYE_RY * 0.62, 5.5, 2.2), WHITE, 88),
                        filled('TearShineR', buildOval(EYE_DX + 4, EYE_Y + EYE_RY * 0.62, 5.5, 2.2), WHITE, 88),
                        filled('TearDropL', buildOval(-EYE_DX - EYE_RX * 0.65, EYE_Y + EYE_RY * 1.12, 4.8, 7.2, 0.25), TEAR_AQUA, 92),
                        filled('TearDropR', buildOval(EYE_DX + EYE_RX * 0.65, EYE_Y + EYE_RY * 1.12, 4.8, 7.2, -0.25), TEAR_AQUA, 92),
                        filled('TearPoolL', buildOval(-EYE_DX, EYE_Y + EYE_RY * 0.58, EYE_RX * 0.96, EYE_RY * 0.44), TEAR_AQUA, 82),
                        filled('TearPoolR', buildOval(EYE_DX, EYE_Y + EYE_RY * 0.58, EYE_RX * 0.96, EYE_RY * 0.44), TEAR_AQUA, 82),
                      ]
                    : []),
                  filled('UwUGlint1L', buildOval(-EYE_DX - 3.5, EYE_Y - 5.5, 5.4, 5.4), WHITE),
                  filled('UwUGlint2L', buildOval(-EYE_DX + 5.5, EYE_Y + 5.2, 3.0, 3.0), WHITE),
                  filled('UwUGlint3L', buildOval(-EYE_DX + 5.8, EYE_Y - 6.8, 1.8, 1.8), WHITE),
                  filled('UwUGlint1R', buildOval(EYE_DX - 5.5, EYE_Y - 5.5, 5.4, 5.4), WHITE),
                  filled('UwUGlint2R', buildOval(EYE_DX + 3.5, EYE_Y + 5.2, 3.0, 3.0), WHITE),
                  filled('UwUGlint3R', buildOval(EYE_DX + 3.8, EYE_Y - 6.8, 1.8, 1.8), WHITE),
                  filled('UwUOrbL', buildCapsule(-EYE_DX + 1.5, EYE_Y + 0.5, EYE_RX * 0.80, EYE_RY * 0.80), CHARCOAL_PUPIL),
                  filled('UwUOrbR', buildCapsule(EYE_DX - 1.5, EYE_Y + 0.5, EYE_RX * 0.80, EYE_RY * 0.80), CHARCOAL_PUPIL),
                  filled('UwUScleraL', buildCapsule(-EYE_DX, EYE_Y, EYE_RX, EYE_RY), WHITE),
                  filled('UwUScleraR', buildCapsule(EYE_DX, EYE_Y, EYE_RX, EYE_RY), WHITE),
                ]
              : spec.eyeMood === 'jaw_drop_shock' || spec.eyeMood === 'shocked_pinpoint'
                ? [
                    // Top-Center & Bottom-Center-Left: Pure bright white circles + tiny shocked pinpoint dots!
                    filled('PinL', buildOval(-EYE_DX + 1.5, EYE_Y, 3.4, 3.4), CHARCOAL_PUPIL),
                    filled('PinR', buildOval(EYE_DX - 1.5, EYE_Y, 3.4, 3.4), CHARCOAL_PUPIL),
                    filled('PinScleraL', buildOval(-EYE_DX, EYE_Y, EYE_RX * 0.96, EYE_RX * 0.96), WHITE),
                    filled('PinScleraR', buildOval(EYE_DX, EYE_Y, EYE_RX * 0.96, EYE_RX * 0.96), WHITE),
                  ]
                : spec.eyeMood === 'laser_hype'
                  ? [
                      // Row 3 Center: Glowing pure-white eyes with giant 4-point lens-flare rays bursting past the lids!
                      filled('FlareL', mkLensFlare(-EYE_DX, EYE_Y, EYE_RX * 1.55, EYE_RY * 1.95), WHITE),
                      filled('FlareR', mkLensFlare(EYE_DX, EYE_Y, EYE_RX * 1.55, EYE_RY * 1.95), WHITE),
                      filled('FlareOrbL', buildOval(-EYE_DX, EYE_Y, EYE_RX * 0.95, EYE_RX * 0.95), WHITE),
                      filled('FlareOrbR', buildOval(EYE_DX, EYE_Y, EYE_RX * 0.95, EYE_RX * 0.95), WHITE),
                    ]
                  : spec.eyeMood === 'diva_swoon'
                    ? [
                        // Row 2 Center: Dramatic curved outer winged eyelashes on top of rolling eyes!
                        grp('DivaLashL', [shPath(stProp(cleanShape({ c: false, v: [[-EYE_DX - EYE_RX - 5, EYE_Y - 5], [-EYE_DX - EYE_RX * 0.5, EYE_Y - EYE_RY * 0.62], [-EYE_DX + EYE_RX * 0.6, EYE_Y - EYE_RY * 0.45]], i: [[0, 0], [-6, 0], [-4, -3]], o: [[4, 2], [6, 0], [0, 0]] }))), st(CHARCOAL_PUPIL, 4.2)]),
                        grp('DivaLashR', [shPath(stProp(cleanShape({ c: false, v: [[EYE_DX - EYE_RX * 0.6, EYE_Y - EYE_RY * 0.45], [EYE_DX + EYE_RX * 0.5, EYE_Y - EYE_RY * 0.62], [EYE_DX + EYE_RX + 5, EYE_Y - 5]], i: [[0, 0], [-6, 0], [-4, 2]], o: [[4, -3], [6, 0], [0, 0]] }))), st(CHARCOAL_PUPIL, 4.2)]),
                      ]
                    : [
                        grp('CrescL', [shPath(stProp(cleanShape({ c: false, v: [[-EYE_DX - 11, EYE_Y + 3], [-EYE_DX, EYE_Y - 7.5], [-EYE_DX + 11, EYE_Y + 3]], i: [[0, 0], [-5.5, 0], [-2.5, -4]], o: [[2.5, -4], [5.5, 0], [0, 0]] }))), st(CHARCOAL_PUPIL, 4.4)]),
                        grp('CrescR', [shPath(stProp(cleanShape({ c: false, v: [[EYE_DX - 11, EYE_Y + 3], [EYE_DX, EYE_Y - 7.5], [EYE_DX + 11, EYE_Y + 3]], i: [[0, 0], [-5.5, 0], [-2.5, -4]], o: [[2.5, -4], [5.5, 0], [0, 0]] }))), st(CHARCOAL_PUPIL, 4.4)]),
                      ]),
      ],
    }),

    // ── ZERO-ARTIFACT EYELID SHUTTERS (Matches Exact Underlying Eye-Mask Color!) ──
    makeLayer({
      ind: 25, nm: 'Face_Eyelids', parent: ID_FACE, op: totalFrames,
      o: animScalar(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: isSpecialEyeOverlay(oc) ? 0 : 100, ease: 'hold' }))),
      shapes: (() => {
        const lidCol = isAvocado ? secondary.base : isOwl ? primary.lit : primary.base;
        return [
          grp('TopL', [shPath(buildEyelidTrack(-EYE_DX, true, true)), { ty: 'fl', c: stProp(lidCol), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
          grp('TopR', [shPath(buildEyelidTrack(EYE_DX, true, false)), { ty: 'fl', c: stProp(lidCol), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
          grp('BotL', [shPath(buildEyelidTrack(-EYE_DX, false, true)), { ty: 'fl', c: stProp(lidCol), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
          grp('BotR', [shPath(buildEyelidTrack(EYE_DX, false, false)), { ty: 'fl', c: stProp(lidCol), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        ];
      })(),
    }),

    // ── HUGE PERSPECTIVE-FORESHORTENED LEFT & RIGHT CAPSULE EYES ──
    makeLayer({
      ind: 26, nm: 'Face_EyeL', parent: ID_FACE, op: totalFrames,
      p: animVec(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: [-EYE_DX + oc.gazeX * 3.2, EYE_Y + oc.gazeY * 2.8, 0], ease: 'linear' }))),
      s: animVec(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: [oc.eyeLScaleX, oc.eyeScaleY, 100], ease: 'linear' }))),
      o: animScalar(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: isSpecialEyeOverlay(oc) ? 0 : 100, ease: 'hold' }))),
      shapes: buildEyeShapes('L'),
    }),
    makeLayer({
      ind: 27, nm: 'Face_EyeR', parent: ID_FACE, op: totalFrames,
      p: animVec(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: [EYE_DX + oc.gazeX * 3.2, EYE_Y + oc.gazeY * 2.8, 0], ease: 'linear' }))),
      s: animVec(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: [oc.eyeRScaleX, oc.eyeScaleY, 100], ease: 'linear' }))),
      o: animScalar(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: isSpecialEyeOverlay(oc) ? 0 : 100, ease: 'hold' }))),
      shapes: buildEyeShapes('R'),
    }),

    // ── VERTEX-MORPHED EXPRESSIVE MOUTH (Fox & Avocado ONLY — Owl uses its Beak & Elephant uses its Trunk!) ──
    ...(isFox || isAvocado
      ? [
          makeLayer({
            ind: 28, nm: 'Face_MouthOpen', parent: ID_FACE, op: totalFrames,
            o: animScalar(mouthMetrics.map((m) => ({ t: m.t, s: m.open > 0.14 ? 100 : 0, ease: 'hold' }))),
            shapes: [
              grp('Teeth', [shPath(mouthTeethTrack), { ty: 'fl', c: stProp(WHITE), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
              grp('Tongue', [shPath(mouthTongueTrack), { ty: 'fl', c: stProp(TONGUE), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
              grp('Cavity', [shPath(mouthCavityTrack), ...(sw > 0 ? [st(INK_PLUM, sw * 0.65)] : []), { ty: 'fl', c: stProp(MOUTH_DARK), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
            ],
          }),
          makeLayer({
            ind: 29, nm: 'Face_MouthSmile', parent: ID_FACE, op: totalFrames,
            o: animScalar(mouthMetrics.map((m) => ({ t: m.t, s: m.open <= 0.14 ? 100 : 0, ease: 'hold' }))),
            shapes: [grp('Smile', [shPath(mouthSmileTrack), st(CHARCOAL_PUPIL, 3.0)])],
          }),
        ]
      : []),

    // ── EXPRESSIVE WARM CHEEKS & BLUSH DASHES (Auto-lights up on UwU / Shy / Hearts / Diva / Tears!) ──
    makeLayer({
      ind: 30, nm: 'Face_Cheeks', parent: ID_FACE, op: totalFrames,
      o: animScalar(
        ocularFrames.map((oc, i) => ({
          t: locoFrames[i].t,
          s: oc.blushOpa > 0 ? oc.blushOpa : (isOwl && isPopBlock ? 0 : 54),
          ease: 'linear',
        })),
      ),
      shapes: [
        filled('CheekL', buildOval(-EYE_DX - 10, EYE_Y + 18, 7.6, 4.2), cheek, 85),
        filled('CheekR', buildOval(EYE_DX + 10, EYE_Y + 18, 7.6, 4.2), cheek, 85),
      ],
    }),

    // ── AVOCADO GRAPHIC TACTILE WOODEN PIT BELLY (Spring-Lag!) ──
    ...(isAvocado
      ? [
          makeLayer({
            ind: 32, nm: 'Avocado_BouncingPit', parent: ID_BODY, op: totalFrames,
            p: animVec(
              locoFrames.map((lf, i) => {
                const lagLf = locoFrames[Math.max(0, i - 2)];
                const lagDy = r2((lf.bodyPos[1] - lagLf.bodyPos[1]) * 0.52);
                return { t: lf.t, s: [ocularFrames[i].faceDx * 0.42, 23 + lagDy, 0], ease: 'linear' };
              }),
            ),
            shapes: [
              filled('PitGloss', buildOval(-8.5, -8.0, 5.2, 2.8, -0.48), WHITE, 82),
              filled('PitLit', buildOval(-4.2, -4.2, 14.5, 15.2), accent.lit, 62),
              styledShape('PitCore', buildOval(0, 0, 21.5, 23.5), accent.base, edgeOf(accent), sw * 0.85),
            ],
          }),
        ]
      : []),

    // ── CORE UNIFIED CREATURE BODY SILHOUETTE ──
    makeLayer({
      ind: 35, nm: 'Creature_BodyCore', parent: ID_BODY, op: totalFrames,
      shapes: buildCoreBodyShapes(),
    }),

    // ── SIDE/BACK FLUSH CURVED FLIPPER WINGS (Official Duo Rule: Same Hero Color, Seamless Union!) ──
    ...(!frontWings ? buildWingLayers(36) : []),

    // ── SPECIES BACK/CROWN APPENDAGES (Soft-Rounded Fox Ears, Heart-Scalloped Elephant Ears, Avocado Sprout!) ──
    ...(isFox
      ? [
          makeLayer({
            ind: 38, nm: 'Fox_EarL', parent: ID_BACK_PARALLAX, op: totalFrames,
            p: stProp([-27, -42, 0]),
            r: animScalar(locoFrames.map((lf, i) => ({ t: lf.t, s: r2(-18 + Math.sin((lf.t / totalFrames) * Math.PI * 4) * 6 - lf.bodyAccel[1] * 0.012 + ocularFrames[i].browLiftL * 1.2), ease: 'linear' }))),
            shapes: [
              filled('EarInnerL', cleanShape({ c: true, v: [[0, -24], [10, 4], [-10, 4]], i: [[-3, 0], [0, -10], [0, 6]], o: [[3, 0], [0, 6], [0, -10]] }), secondary.base),
              styledShape('EarOuterL', cleanShape({ c: true, v: [[0, -37], [19, 12], [-19, 12]], i: [[-5, 0], [0, -16], [0, 8]], o: [[5, 0], [0, 8], [0, -16]] }), primary.base, edgeOf(primary), sw),
            ],
          }),
          makeLayer({
            ind: 39, nm: 'Fox_EarR', parent: ID_BACK_PARALLAX, op: totalFrames,
            p: stProp([27, -42, 0]),
            r: animScalar(locoFrames.map((lf, i) => ({ t: lf.t, s: r2(18 - Math.sin((lf.t / totalFrames) * Math.PI * 4) * 6 + lf.bodyAccel[1] * 0.012 - ocularFrames[i].browLiftR * 1.2), ease: 'linear' }))),
            shapes: [
              filled('EarInnerR', cleanShape({ c: true, v: [[0, -24], [10, 4], [-10, 4]], i: [[-3, 0], [0, -10], [0, 6]], o: [[3, 0], [0, 6], [0, -10]] }), secondary.base),
              styledShape('EarOuterR', cleanShape({ c: true, v: [[0, -37], [19, 12], [-19, 12]], i: [[-5, 0], [0, -16], [0, 8]], o: [[5, 0], [0, 8], [0, -16]] }), primary.base, edgeOf(primary), sw),
            ],
          }),
        ]
      : []),

    ...(isElephant
      ? [
          // Cute tiny twin crown hair tuft!
          makeLayer({
            ind: 37, nm: 'Elephant_CrownTuft', parent: ID_BACK_PARALLAX, op: totalFrames,
            p: stProp([0, -bodyRy * 0.94, 0]),
            r: animScalar(locoFrames.map((lf) => ({ t: lf.t, s: r2(Math.sin((lf.t / totalFrames) * Math.PI * 4) * 8 - lf.bodyAccel[0] * 0.014), ease: 'linear' }))),
            shapes: [
              filled('Tuft1', buildOval(-4, -6, 4.5, 8.5, -0.35), primary.base),
              filled('Tuft2', buildOval(4, -5, 3.8, 7.2, 0.42), primary.lit),
            ],
          }),
          makeLayer({
            ind: 38, nm: 'Elephant_EarL', parent: ID_BACK_PARALLAX, op: totalFrames,
            p: stProp([-42, -6, 0]),
            r: animScalar(locoFrames.map((lf) => ({ t: lf.t, s: r2(-4 - Math.sin((lf.t / totalFrames) * Math.PI * 6) * (5 + lf.excitement * 12) - lf.bodyAccel[1] * 0.01), ease: 'linear' }))),
            shapes: [
              filled('EleEarInL', buildElephantEarShape(-1, 25, 29), accent.base, 86),
              styledShape('EleEarOutL', buildElephantEarShape(-1, 35, 39), primary.shade, edgeOf(primary), sw),
            ],
          }),
          makeLayer({
            ind: 39, nm: 'Elephant_EarR', parent: ID_BACK_PARALLAX, op: totalFrames,
            p: stProp([42, -6, 0]),
            r: animScalar(locoFrames.map((lf) => ({ t: lf.t, s: r2(4 + Math.sin((lf.t / totalFrames) * Math.PI * 6) * (5 + lf.excitement * 12) + lf.bodyAccel[1] * 0.01), ease: 'linear' }))),
            shapes: [
              filled('EleEarInR', buildElephantEarShape(1, 25, 29), accent.base, 86),
              styledShape('EleEarOutR', buildElephantEarShape(1, 35, 39), primary.shade, edgeOf(primary), sw),
            ],
          }),
        ]
      : []),

    ...(isAvocado
      ? [
          makeLayer({
            ind: 38, nm: 'Avocado_SproutCrown', parent: ID_BACK_PARALLAX, op: totalFrames,
            p: stProp([0, -bodyRy * 1.0, 0]),
            r: animScalar(locoFrames.map((lf) => ({ t: lf.t, s: r2(Math.sin((lf.t / totalFrames) * Math.PI * 4) * 9 - lf.bodyAccel[0] * 0.015), ease: 'linear' }))),
            shapes: [
              styledShape('LeafR', buildOval(10, -12, 9.5, 4.8, -0.45), primary.lit, edgeOf(primary), sw * 0.75),
              styledShape('LeafL', buildOval(-9, -10, 8.2, 4.2, 0.50), primary.base, edgeOf(primary), sw * 0.75),
              grp('Stem', [shPath(stProp(cleanShape({ c: false, v: [[0, 2], [0, -11]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }))), st(edgeOf(primary), 3.2)]),
            ],
          }),
        ]
      : []),

    // ── FOX OVERSIZED LUSH 4-BONE SPRING TAIL (Sweeps behind hip with bold integrated cream tip!) ──
    ...(isFox
      ? [
          makeLayer({
            ind: 44, nm: 'Fox_TailTipCream', op: totalFrames,
            p: animVec(foxTailFrames.map((tf, i) => ({ t: locoFrames[i].t, s: [tf.tip[0], tf.tip[1], 0], ease: 'linear' }))),
            r: animScalar(foxTailFrames.map((tf, i) => ({ t: locoFrames[i].t, s: tf.tipAngleDeg, ease: 'linear' }))),
            shapes: [styledShape('FluffyTip', buildOval(-5, 0, 15.5, 11.5), secondary.base, edgeOf(primary), sw * 0.72)],
          }),
          makeLayer({
            ind: 45, nm: 'Fox_Tail4Bone', op: totalFrames,
            shapes: [
              grp('FoxTailTube', [
                shPath(animShapeLinear(foxTailFrames.map((tf, i) => ({ t: locoFrames[i].t, s: tf.tube })))),
                ...(sw > 0 ? [st(edgeOf(primary), sw)] : []),
                { ty: 'fl', c: stProp(primary.base), o: stProp(100), r: 1, bm: 0, nm: 'F' },
              ]),
            ],
          }),
        ]
      : []),

    // ── GROUND-LOCKED "TIC-TAC" CAPSULE FEET (Zero Ice-Skating!) ──
    makeLayer({
      ind: 50, nm: 'Foot_L', op: totalFrames,
      p: animVec(locoFrames.map((lf) => ({ t: lf.t, s: [lf.footL[0], lf.footL[1], 0], ease: 'linear' }))),
      r: animScalar(locoFrames.map((lf) => ({ t: lf.t, s: lf.footLRotDeg, ease: 'linear' }))),
      shapes: buildFootShapes(-1),
    }),
    makeLayer({
      ind: 51, nm: 'Foot_R', op: totalFrames,
      p: animVec(locoFrames.map((lf) => ({ t: lf.t, s: [lf.footR[0], lf.footR[1], 0], ease: 'linear' }))),
      r: animScalar(locoFrames.map((lf) => ({ t: lf.t, s: lf.footRRotDeg, ease: 'linear' }))),
      shapes: buildFootShapes(1),
    }),

    // ── 2.5D JOYSTICK HIERARCHY PIVOTS ──
    makeLayer({
      ind: ID_BEAK, nm: 'Pivot_Beak25D', parent: ID_BODY, op: totalFrames,
      p: animVec(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: [oc.beakDx, oc.beakDy, 0], ease: 'linear' }))),
      r: animScalar(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: oc.beakPitchDeg, ease: 'linear' }))),
      shapes: [],
    }),
    makeLayer({
      ind: ID_FACE, nm: 'Pivot_Face25D', parent: ID_BODY, op: totalFrames,
      p: animVec(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: [oc.faceDx, oc.faceDy, 0], ease: 'linear' }))),
      shapes: [],
    }),
    makeLayer({
      ind: ID_BACK_PARALLAX, nm: 'Pivot_BackParallax25D', parent: ID_BODY, op: totalFrames,
      p: animVec(ocularFrames.map((oc, i) => ({ t: locoFrames[i].t, s: [oc.backParallaxDx, oc.backParallaxDy, 0], ease: 'linear' }))),
      shapes: [],
    }),
    makeLayer({
      ind: ID_BODY, nm: 'Pivot_BodyRoot', op: totalFrames,
      p: animVec(locoFrames.map((lf) => ({ t: lf.t, s: [lf.bodyPos[0], lf.bodyPos[1], 0], ease: 'linear' }))),
      r: animScalar(locoFrames.map((lf) => ({ t: lf.t, s: lf.bodyRotDeg, ease: 'linear' }))),
      s: animVec(locoFrames.map((lf) => ({ t: lf.t, s: [lf.bodyScale[0], lf.bodyScale[1], 100], ease: 'linear' }))),
      shapes: [],
    }),

    // ── SYNCED GROUND SHADOW ──
    makeLayer({
      ind: 200, nm: 'GroundShadow', op: totalFrames,
      p: animVec(locoFrames.map((lf) => ({ t: lf.t, s: [lf.shadowPos[0], lf.shadowPos[1], 0], ease: 'linear' }))),
      s: animVec(locoFrames.map((lf) => ({ t: lf.t, s: [lf.shadowScale, lf.shadowScale, 100], ease: 'linear' }))),
      o: stProp(16),
      shapes: [filled('Shadow', buildOval(0, 0, bodyRx * 0.88, 7.6), SHADOW)],
    }),
  ];

  return {
    doc: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: totalFrames,
      w: stageW,
      h: stageH,
      nm: `Myscots_v3_${spec.id}_${spec.species}_${spec.locomotion}`,
      ddd: 0,
      assets: [],
      layers,
    },
    spec,
    stageW,
    stageH,
  };
}
