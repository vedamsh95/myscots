/**
 * Vertex-Morphed C-Curve Spine & Diverse Body Archetype Deformer (`spineDeformer.ts`)
 *
 * Replaces stiff rotating torso boxes with an organic 3-point curved spine
 * (`pelvis -> waist -> chest`) across 6 wildly distinct inclusive body archetypes:
 *   1. `mini_pill`    — Compact bouncy kid/buddy pill silhouette (merged head-to-torso flow)
 *   2. `tall_slim`    — Sleek tall athletic rectangle with lively lean
 *   3. `cozy_pear`    — Plump warm pear/bell body with soft cozy belly
 *   4. `broad_hero`   — Sturdy broad-shouldered inverted-barrel silhouette
 *   5. `angular_cool` — Sharp modern trapezoid / edgy asymmetric lean
 *   6. `round_plush`  — Cuddly plump spherical-pill plush body
 *
 * Every frame outputs:
 *   • Deformed 8-vertex closed torso Bézier shape (bends into true C-curves + breath squash!)
 *   • Exact welded anchors `(shoulderL, shoulderR, hipL, hipR, neckBase, chestCenter)`
 *     so curved IK limbs, collars, and the 2.5D head stay mathematically locked!
 */

import { cleanShape, r2, type BezierShape, type Vec2 } from '../bezierMath';

export type BodyArchetypeV2Id =
  | 'mini_pill'
  | 'tall_slim'
  | 'cozy_pear'
  | 'broad_hero'
  | 'angular_cool'
  | 'round_plush';

export interface BodyArchetypeGeometry {
  id: BodyArchetypeV2Id;
  label: string;
  tagline: string;
  /** Torso dimensions */
  torsoH: number;
  shoulderHalfW: number;
  waistHalfW: number;
  hipHalfW: number;
  /** Head dimensions & neck style */
  headRx: number;
  headRy: number;
  neckLen: number;          // 0 for no-neck PopBlock flow, >0 for Storybook/Editorial!
  headStyleShape: 'pill' | 'egg' | 'square_jaw' | 'round' | 'heart';
  /** Limb lengths & radii */
  armLen1: number;
  armLen2: number;
  armRadius: number;
  legLen1: number;
  legLen2: number;
  legRadius: number;
  /** Ground offset */
  pelvisRestY: number;
  /** Tangent plumpness [0.16..0.38] */
  cornerRoundness: number;
}

export const BODY_ARCHETYPE_V2_CATALOG: Record<BodyArchetypeV2Id, BodyArchetypeGeometry> = {
  mini_pill: {
    id: 'mini_pill',
    label: 'Mini Pill',
    tagline: 'Compact bouncy kid/mascot pill with energetic stubby limbs',
    torsoH: 42,
    shoulderHalfW: 23,
    waistHalfW: 24,
    hipHalfW: 23,
    headRx: 23,
    headRy: 24,
    neckLen: 0,
    headStyleShape: 'pill',
    armLen1: 15,
    armLen2: 14,
    armRadius: 5.2,
    legLen1: 14,
    legLen2: 14,
    legRadius: 5.8,
    pelvisRestY: 180,
    cornerRoundness: 0.34,
  },
  tall_slim: {
    id: 'tall_slim',
    label: 'Tall Athletic',
    tagline: 'Sleek tall silhouette with expressive long curved arms & legs',
    torsoH: 60,
    shoulderHalfW: 21,
    waistHalfW: 17,
    hipHalfW: 18,
    headRx: 21,
    headRy: 25,
    neckLen: 5,
    headStyleShape: 'pill',
    armLen1: 23,
    armLen2: 22,
    armRadius: 4.8,
    legLen1: 24,
    legLen2: 25,
    legRadius: 5.5,
    pelvisRestY: 162,
    cornerRoundness: 0.24,
  },
  cozy_pear: {
    id: 'cozy_pear',
    label: 'Cozy Pear',
    tagline: 'Warm wide bell/pear body with soft friendly belly & cozy bounce',
    torsoH: 56,
    shoulderHalfW: 21,
    waistHalfW: 30,
    hipHalfW: 32,
    headRx: 24,
    headRy: 24,
    neckLen: 2,
    headStyleShape: 'round',
    armLen1: 18,
    armLen2: 17,
    armRadius: 5.6,
    legLen1: 16,
    legLen2: 17,
    legRadius: 6.4,
    pelvisRestY: 176,
    cornerRoundness: 0.36,
  },
  broad_hero: {
    id: 'broad_hero',
    label: 'Broad Hero',
    tagline: 'Confident wide-shouldered sturdy silhouette with strong presence',
    torsoH: 58,
    shoulderHalfW: 29,
    waistHalfW: 24,
    hipHalfW: 22,
    headRx: 24,
    headRy: 27,
    neckLen: 5,
    headStyleShape: 'square_jaw',
    armLen1: 21,
    armLen2: 20,
    armRadius: 6.4,
    legLen1: 21,
    legLen2: 22,
    legRadius: 7.0,
    pelvisRestY: 168,
    cornerRoundness: 0.24,
  },
  angular_cool: {
    id: 'angular_cool',
    label: 'Angular Cool',
    tagline: 'Sharp sleek trapezoid coat/hoodie silhouette with cool attitude',
    torsoH: 54,
    shoulderHalfW: 18,
    waistHalfW: 22,
    hipHalfW: 25,
    headRx: 21,
    headRy: 24,
    neckLen: 3,
    headStyleShape: 'heart',
    armLen1: 20,
    armLen2: 19,
    armRadius: 4.4,
    legLen1: 22,
    legLen2: 23,
    legRadius: 4.8,
    pelvisRestY: 166,
    cornerRoundness: 0.16,
  },
  round_plush: {
    id: 'round_plush',
    label: 'Round Plush',
    tagline: 'Cuddly plump soft-rounded body with lovable squash-and-stretch',
    torsoH: 50,
    shoulderHalfW: 26,
    waistHalfW: 29,
    hipHalfW: 26,
    headRx: 27,
    headRy: 26,
    neckLen: 1,
    headStyleShape: 'round',
    armLen1: 17,
    armLen2: 16,
    armRadius: 6.0,
    legLen1: 17,
    legLen2: 17,
    legRadius: 6.6,
    pelvisRestY: 175,
    cornerRoundness: 0.38,
  },
};

export interface SpinePoseInput {
  cx: number;                 // root horizontal center (base 120)
  pelvisY: number;            // root vertical pelvis Y
  hipSwayX: number;           // horizontal contrapposto hip shift
  spineBendRad: number;       // C-curve bend angle (radians, + = leans right)
  breathSquash: number;       // 0 = neutral, +0.08 = squashed wider/shorter, -0.08 = stretched taller
  shrugL: number;             // viewer-right shoulder lift (negative Y = lifted up!)
  shrugR: number;             // viewer-left shoulder lift
}

export interface DeformedSpineOutput {
  torsoShape: BezierShape;
  litPlaneShape: BezierShape;
  lowerBandShape: BezierShape;
  pelvisCenter: Vec2;
  chestCenter: Vec2;
  neckTop: Vec2;
  headRotDeg: number;
  shoulderR: Vec2;            // viewer-left shoulder (-X)
  shoulderL: Vec2;            // viewer-right shoulder (+X)
  hipR: Vec2;                 // viewer-left hip (-X)
  hipL: Vec2;                 // viewer-right hip (+X)
}

export function evaluateDeformedSpine(
  arch: BodyArchetypeGeometry,
  pose: SpinePoseInput,
  forceNoNeck = false,
): DeformedSpineOutput {
  // Volume-preserving squash & stretch: sx * sy ≈ 1
  const sy = Math.max(0.76, Math.min(1.24, 1 - pose.breathSquash));
  const sx = 1 / Math.sqrt(sy);

  const H = arch.torsoH * sy;
  const wTop = arch.shoulderHalfW * sx;
  const wMid = arch.waistHalfW * sx;
  const wBot = arch.hipHalfW * sx;

  const px = pose.cx + pose.hipSwayX;
  const py = pose.pelvisY;

  // 3-point quadratic C-curve spine!
  const bend = pose.spineBendRad;
  const midX = px + Math.sin(bend * 0.5) * (H * 0.5);
  const midY = py - Math.cos(bend * 0.5) * (H * 0.5);
  const topX = px + Math.sin(bend) * H;
  const topY = py - Math.cos(bend) * H;

  // Tangent perpendiculars at bottom, mid, top
  const cB = Math.cos(bend * 0.2), sB = Math.sin(bend * 0.2);
  const cM = Math.cos(bend * 0.65), sM = Math.sin(bend * 0.65);
  const cT = Math.cos(bend), sT = Math.sin(bend);

  // 8-vertex closed torso contour (clockwise from top-center!)
  const vTop: Vec2 = [topX, topY - 2 * sy];
  const vTopR: Vec2 = [topX + cT * wTop, topY + sT * wTop + 5 * sy + pose.shrugL];
  const vMidR: Vec2 = [midX + cM * wMid, midY + sM * wMid];
  const vBotR: Vec2 = [px + cB * wBot, py + sB * wBot - 2 * sy];
  const vBot: Vec2 = [px, py + 4 * sy];
  const vBotL: Vec2 = [px - cB * wBot, py - sB * wBot - 2 * sy];
  const vMidL: Vec2 = [midX - cM * wMid, midY - sM * wMid];
  const vTopL: Vec2 = [topX - cT * wTop, topY - sT * wTop + 5 * sy + pose.shrugR];

  const cr = arch.cornerRoundness;
  const hSide = H * 0.28;

  const torsoShape = cleanShape({
    c: true,
    v: [vTop, vTopR, vMidR, vBotR, vBot, vBotL, vMidL, vTopL],
    i: [
      [-wTop * cr * 1.4, 0],
      [-wTop * cr * 0.8, -H * cr * 0.35],
      [0, -hSide],
      [wBot * cr * 0.5, -H * cr * 0.32],
      [wBot * cr * 1.5, 0],
      [wBot * cr * 0.7, H * cr * 0.22],
      [0, hSide],
      [-wTop * cr * 0.25, H * cr * 0.35],
    ],
    o: [
      [wTop * cr * 1.4, 0],
      [wTop * cr * 0.25, H * cr * 0.35],
      [0, hSide],
      [-wBot * cr * 0.7, H * cr * 0.22],
      [-wBot * cr * 1.5, 0],
      [-wBot * cr * 0.5, -H * cr * 0.32],
      [0, -hSide],
      [wTop * cr * 0.8, -H * cr * 0.35],
    ],
  });

  // Soft tactile left-lit plane (subtle 2.5D lighting volume on left 45% of torso!)
  const litPlaneShape = cleanShape({
    c: true,
    v: [
      [vTop[0], vTop[1] + 2],
      [midX - cM * (wMid * 0.08), midY],
      [vBot[0], vBot[1] - 2],
      [vBotL[0] + 2, vBotL[1]],
      [vMidL[0] + 2, vMidL[1]],
      [vTopL[0] + 2, vTopL[1]],
    ],
    i: [
      [-wTop * 0.4, 0],
      [0, -hSide * 0.8],
      [-wBot * 0.35, 0],
      [wBot * 0.25, 2],
      [0, hSide * 0.8],
      [0, hSide * 0.4],
    ],
    o: [
      [0, hSide * 0.4],
      [0, hSide * 0.8],
      [-wBot * 0.35, 0],
      [-wBot * 0.2, -H * 0.16],
      [0, -hSide * 0.8],
      [wTop * 0.4, -H * 0.16],
    ],
  });

  // Lower shorts / pants waist band (lower 32% of torso for crisp PopBlock color blocking!)
  const bandY = py - H * 0.30;
  const bandX = px + Math.sin(bend * 0.3) * (H * 0.30);
  const wBand = (wMid * 0.45 + wBot * 0.55);
  const lowerBandShape = cleanShape({
    c: true,
    v: [
      [bandX - cB * wBand, bandY],
      [bandX + cB * wBand, bandY],
      vBotR,
      vBot,
      vBotL,
    ],
    i: [
      [0, 0],
      [-wBand * 0.4, 0],
      [0, -H * 0.12],
      [wBot * cr * 1.5, 0],
      [wBot * cr * 0.6, H * cr * 0.2],
    ],
    o: [
      [wBand * 0.4, 0],
      [0, H * 0.12],
      [-wBot * cr * 0.6, H * cr * 0.2],
      [-wBot * cr * 1.5, 0],
      [0, -H * 0.12],
    ],
  });

  const neckGap = forceNoNeck ? 0 : arch.neckLen * sy;
  const neckTop: Vec2 = [r2(topX + Math.sin(bend) * neckGap), r2(topY - Math.cos(bend) * neckGap)];

  return {
    torsoShape,
    litPlaneShape,
    lowerBandShape,
    pelvisCenter: [r2(px), r2(py)],
    chestCenter: [r2(midX), r2(midY)],
    neckTop,
    headRotDeg: r2((bend * 180) / Math.PI),
    shoulderR: [r2(vTopL[0] + 2), r2(vTopL[1] + 5)],
    shoulderL: [r2(vTopR[0] - 2), r2(vTopR[1] + 5)],
    hipR: [r2(px - wBot * 0.46), r2(py - 2)],
    hipL: [r2(px + wBot * 0.46), r2(py - 2)],
  };
}
