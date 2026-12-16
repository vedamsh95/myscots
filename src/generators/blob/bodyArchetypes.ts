/**
 * Multi-Body Wuggi-Grade Blob Archetypes (`bodyArchetypes.ts`)
 *
 * Transforms the canonical 8-vertex Wuggi soft-body dome across ALL 42 states
 * (core 18, physics 8, streaks 11, evolve 5 films) into 5 radically distinct
 * silhouettes while preserving 100% of squash-and-stretch, cheek pull, jelly
 * jiggle, balloon puff, tumble flip, and puddle melt choreography:
 *
 *   1. `tall_bean`      — Sleek tall pill-bean (104×132 vs 149×99 dome: ~1.9× taller aspect!)
 *   2. `floating_ghost` — Levitating spirit hovering above shadow with 3-scallop rippling hem
 *   3. `plush_cube`     — Crisp soft-rounded bento/toast/Tamagotchi cushion cube
 *   4. `fluffy_cloud`   — 12-lobe scalloped puffy cloud / lamb silhouette
 *   5. `mochi_dome`     — Canonical Wuggi plush pudding dome (1:1 passthrough)
 */

import type { BlobArchetypeId } from '../../dna/characterDna';
import { cleanShape, r2, type BezierShape, type Vec2 } from '../../engine/bezierMath';

export interface BodyDeformMetrics {
  cx: number;
  botY: number;
  topY: number;
  sxL: number;
  sxR: number;
  sx: number;
  sy: number;
  leanX: number;
  /** Non-zero when Wuggi is melted flat or deeply squished */
  puddleFactor: number;
}

export interface CrownAnchorFrame {
  cx: number;
  cy: number;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  scaleX: number;
  scaleY: number;
  tiltRad: number;
}

export interface ArchetypePlacement {
  faceOffsetY: number;
  faceScale: number;
  wingScaleX: number;
  wingScaleY: number;
  wingOffsetY: number;
  shadowScaleX: number;
  shadowOpacityMult: number;
}

export const ARCHETYPE_PLACEMENT: Record<BlobArchetypeId, ArchetypePlacement> = {
  mochi_dome: {
    faceOffsetY: 0,
    faceScale: 1.0,
    wingScaleX: 1.0,
    wingScaleY: 1.0,
    wingOffsetY: 0,
    shadowScaleX: 1.0,
    shadowOpacityMult: 1.0,
  },
  tall_bean: {
    faceOffsetY: -22,
    faceScale: 0.84,
    wingScaleX: 0.68,
    wingScaleY: 0.92,
    wingOffsetY: -12,
    shadowScaleX: 0.72,
    shadowOpacityMult: 1.0,
  },
  floating_ghost: {
    faceOffsetY: -19,
    faceScale: 0.90,
    wingScaleX: 0.78,
    wingScaleY: 0.88,
    wingOffsetY: -18,
    shadowScaleX: 0.74,
    shadowOpacityMult: 0.65,
  },
  plush_cube: {
    faceOffsetY: -10,
    faceScale: 0.94,
    wingScaleX: 0.86,
    wingScaleY: 0.92,
    wingOffsetY: -4,
    shadowScaleX: 0.96,
    shadowOpacityMult: 1.0,
  },
  fluffy_cloud: {
    faceOffsetY: -12,
    faceScale: 0.92,
    wingScaleX: 0.84,
    wingScaleY: 0.90,
    wingOffsetY: -6,
    shadowScaleX: 1.04,
    shadowOpacityMult: 0.92,
  },
};

/**
 * Extracts exact local animation metrics (position, asymmetric cheek pull,
 * squash/stretch, lean) from ANY keyframe of the canonical 8-vertex Wuggi dome.
 */
export function extractBodyMetrics(dome: BezierShape): BodyDeformMetrics {
  const v = dome.v;
  if (!v || v.length < 8) {
    return { cx: 120, botY: 196, topY: 97, sxL: 1, sxR: 1, sx: 1, sy: 1, leanX: 0, puddleFactor: 0 };
  }
  const top = v[0];
  const rMid = v[2];
  const bot = v[4];
  const lMid = v[6];
  const cx = bot[0] * 0.65 + ((rMid[0] + lMid[0]) * 0.5) * 0.35;
  const botY = bot[1];
  const topY = top[1];
  const rawH = Math.max(12, botY - topY);
  const sy = Math.max(0.14, Math.min(1.6, rawH / 99));
  const sxR = Math.max(0.25, Math.min(1.65, Math.max(12, rMid[0] - cx) / 74.5));
  const sxL = Math.max(0.25, Math.min(1.65, Math.max(12, cx - lMid[0]) / 74.5));
  const sx = (sxR + sxL) * 0.5;
  const leanX = Math.max(-40, Math.min(40, top[0] - bot[0]));
  const puddleFactor = sy < 0.45 ? Math.min(1, (0.45 - sy) / 0.25) : 0;
  return { cx, botY, topY, sxL, sxR, sx, sy, leanX, puddleFactor };
}

/**
 * Builds the exact body silhouette Bézier path for a given archetype at a specific
 * keyframe's metrics & frame timestamp `t`.
 * Every keyframe of a given archetype outputs a CONSTANT vertex count so Lottie
 * interpolates smoothly at 60fps with zero vertex-mismatch glitches.
 */
export function buildArchetypeBodyShape(
  archetype: BlobArchetypeId,
  srcDome: BezierShape,
  t: number,
): BezierShape {
  if (archetype === 'mochi_dome') return srcDome;

  const m = extractBodyMetrics(srcDome);
  const { cx, botY, sxL, sxR, sx, sy, leanX, puddleFactor } = m;

  // ── 1. TALL BEAN (Sleek 104×132 pill-bean capsule — 8 vertices, zero corner kinks!) ──
  if (archetype === 'tall_bean') {
    const H = 132 * sy;
    const rR = 52 * sxR;
    const rL = 52 * sxL;
    const topY = botY - H;
    const leanTop = leanX * 1.15;
    const leanMid = leanX * 0.52;
    const topX = cx + leanTop;

    const shape: BezierShape = {
      c: true,
      v: [
        [topX, topY],                                // 0: crown top
        [cx + leanMid + rR * 0.96, topY + H * 0.25], // 1: upper-right shoulder
        [cx + leanMid * 0.35 + rR, botY - H * 0.24], // 2: lower-right flank
        [cx + rR * 0.68, botY - 2.5 * sy],           // 3: smooth bottom-right curve
        [cx, botY + 1],                              // 4: bottom-center
        [cx - rL * 0.68, botY - 2.5 * sy],           // 5: smooth bottom-left curve
        [cx + leanMid * 0.35 - rL, botY - H * 0.24], // 6: lower-left flank
        [cx + leanMid - rL * 0.96, topY + H * 0.25], // 7: upper-left shoulder
      ],
      i: [
        [-rL * 0.58, 0],
        [-rR * 0.04, -H * 0.17],
        [0, -H * 0.20],
        [rR * 0.24, -4 * sy],
        [rR * 0.40, 0],
        [rL * 0.18, 2 * sy],
        [0, H * 0.16],
        [0, H * 0.18],
      ],
      o: [
        [rR * 0.58, 0],
        [0, H * 0.18],
        [0, H * 0.16],
        [-rR * 0.18, 2 * sy],
        [-rL * 0.40, 0],
        [-rL * 0.24, -4 * sy],
        [0, -H * 0.20],
        [rL * 0.04, -H * 0.17],
      ],
    };
    return cleanShape(shape);
  }

  // ── 2. PLUSH CUBE (Buttery Apple-squircle bento / toast cushion — 8 vertices, zero corner pinches!) ──
  if (archetype === 'plush_cube') {
    const H = 112 * sy;
    const rR = 67 * sxR;
    const rL = 67 * sxL;
    const topY = botY - H;
    const leanTop = leanX * 0.95;
    const topX = cx + leanTop;

    const shape: BezierShape = {
      c: true,
      v: [
        [topX, topY],                                // 0: flat-plush top center
        [topX + rR * 0.88, topY + H * 0.14],         // 1: smooth squircle top-right
        [cx + leanTop * 0.35 + rR, botY - H * 0.24], // 2: plush right flank
        [cx + rR * 0.80, botY - 2 * sy],             // 3: smooth squircle bottom-right
        [cx, botY + 1],                              // 4: flat plush base center
        [cx - rL * 0.80, botY - 2 * sy],             // 5: smooth squircle bottom-left
        [cx + leanTop * 0.35 - rL, botY - H * 0.24], // 6: plush left flank
        [topX - rL * 0.88, topY + H * 0.14],         // 7: smooth squircle top-left
      ],
      i: [
        [-rL * 0.52, 0],
        [-rR * 0.16, -H * 0.12],
        [0, -H * 0.26],
        [rR * 0.18, -H * 0.09],
        [rR * 0.50, 0],
        [rL * 0.22, 1.5 * sy],
        [0, H * 0.16],
        [-rL * 0.06, H * 0.18],
      ],
      o: [
        [rR * 0.52, 0],
        [rR * 0.06, H * 0.18],
        [0, H * 0.16],
        [-rR * 0.22, 1.5 * sy],
        [-rL * 0.50, 0],
        [-rL * 0.18, -H * 0.09],
        [0, -H * 0.26],
        [rL * 0.16, -H * 0.12],
      ],
    };
    return cleanShape(shape);
  }

  // ── 3. FLOATING GHOST (Hovers above shadow + 3-scallop rippling hem — 12 vertices) ──
  if (archetype === 'floating_ghost') {
    const hoverLift = (1 - puddleFactor) * (14 + Math.sin(t * 0.09) * 3.0);
    const H = 114 * sy;
    const hemY = botY - hoverLift;
    const topY = hemY - H;
    const rR = 59 * sxR;
    const rL = 59 * sxL;
    const leanTop = leanX * 1.05;
    const topX = cx + leanTop;
    const waveAmp = (1 - puddleFactor) * 9.5 * Math.min(1.15, sy);
    const phase = Math.sin(t * 0.13) * 3.2;

    const v: Vec2[] = [
      [topX, topY],                                           // 0: ghost dome top
      [topX * 0.55 + cx * 0.45 + rR * 0.88, topY + H * 0.28], // 1: upper-right dome
      [cx + rR * 1.02, hemY - H * 0.24],                      // 2: right flank
      [cx + rR * 0.94 + phase * 0.4, hemY + waveAmp * 0.72],  // 3: right outer tail tip
      [cx + rR * 0.52 + phase * 0.6, hemY - waveAmp * 0.55],  // 4: right valley
      [cx + rR * 0.22 + phase * 0.8, hemY + waveAmp * 0.92],  // 5: center-right tail lobe
      [cx + phase * 0.6, hemY - waveAmp * 0.45],              // 6: center valley
      [cx - rL * 0.26 + phase * 0.8, hemY + waveAmp * 0.92],  // 7: center-left tail lobe
      [cx - rL * 0.56 + phase * 0.6, hemY - waveAmp * 0.55],  // 8: left valley
      [cx - rL * 0.94 + phase * 0.4, hemY + waveAmp * 0.72],  // 9: left outer tail tip
      [cx - rL * 1.02, hemY - H * 0.24],                      // 10: left flank
      [topX * 0.55 + cx * 0.45 - rL * 0.88, topY + H * 0.28], // 11: upper-left dome
    ];
    const i: Vec2[] = [
      [-rL * 0.58, 0],
      [-rR * 0.12, -H * 0.19],
      [-rR * 0.04, -H * 0.22],
      [6 * sx, -waveAmp * 0.9],
      [9 * sx, 0],
      [9 * sx, 0],
      [8 * sx, 0],
      [9 * sx, 0],
      [9 * sx, 0],
      [7 * sx, 1],
      [rL * 0.04, H * 0.18],
      [rL * 0.06, H * 0.20],
    ];
    const o: Vec2[] = [
      [rR * 0.58, 0],
      [rR * 0.06, H * 0.20],
      [rR * 0.04, H * 0.18],
      [-7 * sx, 1],
      [-9 * sx, 0],
      [-9 * sx, 0],
      [-8 * sx, 0],
      [-9 * sx, 0],
      [-9 * sx, 0],
      [-6 * sx, -waveAmp * 0.9],
      [-rL * 0.04, -H * 0.22],
      [rL * 0.12, -H * 0.19],
    ];
    return cleanShape({ c: true, v, i, o });
  }

  // ── 4. FLUFFY CLOUD (8 scalloped puffy cloud lobes around soft core — 12 vertices) ──
  // 6 crisp inward pinch valleys + 6 big billowing outward puffs (using 12 vertices on a radial polar rig!)
  const H = 108 * sy;
  const centerY = botY - H * 0.49;
  const rxR = 76 * sxR;
  const rxL = 76 * sxL;
  const ry = H * 0.53;
  const puffBreath = 1 + Math.sin(t * 0.11) * 0.025;

  // 12 vertices alternating: even = billowing outward puff peaks, odd = soft inward cloud dimples!
  // Starting at top (-90° = -PI/2) going clockwise so v[0] is ALWAYS crown top!
  const N = 12;
  const v: Vec2[] = [];
  const i: Vec2[] = [];
  const o: Vec2[] = [];
  for (let k = 0; k < N; k++) {
    const ang = -Math.PI / 2 + (k * 2 * Math.PI) / N;
    const cs = Math.cos(ang);
    const sn = Math.sin(ang);
    const isPeak = k % 2 === 0;
    // Slight wide bottom + extra fluffy cheek puffs on left/right!
    const sideRx = cs >= 0 ? rxR : rxL;
    const radScale = isPeak ? 1.07 * puffBreath : 0.88;
    const localLean = leanX * Math.max(0, -sn * 0.5 + 0.5);
    const px = cx + localLean + cs * sideRx * radScale;
    // Gently flatten bottom puffs so cloud sits cozy on the floor
    const flatBot = sn > 0.45 ? 0.92 : 1.0;
    const py = centerY + sn * ry * radScale * flatBot;
    v.push([px, py]);

    // Tangent vector perpendicular to radius (clockwise)
    const tx = -sn * sideRx;
    const ty = cs * ry * flatBot;
    // Peaks get wide lush round tangents; valleys get crisp tight inward dimples!
    const tMag = isPeak ? 0.30 : 0.09;
    i.push([-tx * tMag, -ty * tMag]);
    o.push([tx * tMag, ty * tMag]);
  }
  return cleanShape({ c: true, v, i, o });
}

/**
 * Builds the matching belly shade path for any archetype & frame metrics.
 */
export function buildArchetypeBellyShade(
  archetype: BlobArchetypeId,
  srcShade: BezierShape,
  srcDome: BezierShape,
  t: number,
): BezierShape {
  if (archetype === 'mochi_dome') return srcShade;
  const m = extractBodyMetrics(srcDome);
  const { cx, botY, sxL, sxR, sy, puddleFactor } = m;

  if (archetype === 'floating_ghost') {
    const hoverLift = (1 - puddleFactor) * (14 + Math.sin(t * 0.09) * 3.0);
    const hemY = botY - hoverLift;
    const rR = 54 * sxR;
    const rL = 54 * sxL;
    const h = 24 * sy;
    return cleanShape({
      c: true,
      v: [
        [cx + rR, hemY - h],
        [cx + rR * 0.94, hemY + 2],
        [cx, hemY - 2],
        [cx - rL * 0.94, hemY + 2],
        [cx - rL, hemY - h],
        [cx, hemY - h * 0.48],
      ],
      i: [[0, 0], [4, -6], [18, 0], [10, 4], [-4, 6], [-24, 0]],
      o: [[4, 6], [-10, 4], [-18, 0], [-4, -6], [0, 0], [24, 0]],
    });
  }

  const widthMult = archetype === 'tall_bean' ? 0.67 : archetype === 'plush_cube' ? 0.89 : 0.96;
  const rR = 68 * sxR * widthMult;
  const rL = 68 * sxL * widthMult;
  const h = 34 * sy;
  return cleanShape({
    c: true,
    v: [
      [cx + rR * 0.92, botY - h],
      [cx + rR, botY - h * 0.45],
      [cx + rR * 0.72, botY - 2],
      [cx, botY + 1],
      [cx - rL * 0.72, botY - 2],
      [cx - rL, botY - h * 0.45],
      [cx - rL * 0.3, botY - h * 0.25],
      [cx + rR * 0.4, botY - h * 0.35],
    ],
    i: [[0, 0], [0, -8 * sy], [10 * sxR, -4], [24 * sxR, 0], [14 * sxL, 4], [-4, 8 * sy], [-18 * sxL, 2], [-18 * sxR, 4]],
    o: [[4, 8 * sy], [0, 10 * sy], [-14 * sxR, 4], [-24 * sxL, 0], [-10 * sxL, -4], [10 * sxL, 4], [18 * sxL, -2], [18 * sxR, -4]],
  });
}

/**
 * Builds the sunlit upper lit patch & specular gloss bean scaled cleanly to the archetype.
 */
export function remapAccentPatchForArchetype(
  archetype: BlobArchetypeId,
  srcShape: BezierShape,
  srcDome: BezierShape,
  t: number,
): BezierShape {
  if (archetype === 'mochi_dome') return srcShape;
  const m = extractBodyMetrics(srcDome);
  const scaleX = archetype === 'tall_bean' ? 0.72 : archetype === 'floating_ghost' ? 0.82 : archetype === 'plush_cube' ? 0.92 : 0.94;
  const offsetY =
    archetype === 'tall_bean'
      ? -28 * m.sy
      : archetype === 'floating_ghost'
        ? -(26 * m.sy + (1 - m.puddleFactor) * Math.sin(t * 0.09) * 3.0)
        : archetype === 'plush_cube'
          ? -10 * m.sy
          : -10 * m.sy;

  const mapPt = ([x, y]: Vec2): Vec2 => [
    r2(m.cx + (x - m.cx) * scaleX),
    r2(y + offsetY),
  ];
  const mapVec = ([x, y]: Vec2): Vec2 => [r2(x * scaleX), r2(y)];
  return {
    c: srcShape.c,
    v: srcShape.v.map(mapPt),
    i: srcShape.i.map(mapVec),
    o: srcShape.o.map(mapVec),
  };
}

/**
 * Extracts exact Crown Anchor Frame (top center + left/right ear anchor points)
 * directly from the transformed archetype silhouette so species ears, sprouts,
 * and dino plates lock with ZERO gap and ZERO clipping across all 5 body shapes!
 */
export function extractCrownFrameForArchetype(
  archetype: BlobArchetypeId,
  srcDome: BezierShape,
  t: number,
): CrownAnchorFrame {
  const m = extractBodyMetrics(srcDome);
  const { cx, botY, sx, sy, leanX, puddleFactor } = m;
  const tiltRad = Math.max(-0.42, Math.min(0.42, (leanX / 75) * 0.7));

  if (archetype === 'mochi_dome') {
    const v = srcDome.v;
    if (!v || v.length < 8) {
      return { cx: 120, cy: 101, lx: 92, ly: 112, rx: 148, ry: 112, scaleX: 1, scaleY: 1, tiltRad: 0 };
    }
    const top = v[0], ur = v[1], bot = v[4], ul = v[7];
    const width = Math.max(24, Math.hypot(ur[0] - ul[0], ur[1] - ul[1]));
    const height = Math.max(24, Math.hypot(bot[0] - top[0], bot[1] - top[1]));
    return {
      cx: top[0],
      cy: top[1] + 4,
      lx: top[0] * 0.45 + ul[0] * 0.55,
      ly: top[1] * 0.45 + ul[1] * 0.55 + 4,
      rx: top[0] * 0.45 + ur[0] * 0.55,
      ry: top[1] * 0.45 + ur[1] * 0.55 + 4,
      scaleX: Math.max(0.42, Math.min(1.32, width / 95)),
      scaleY: Math.max(0.45, Math.min(1.28, height / 99)),
      tiltRad: Math.atan2(ur[1] - ul[1], Math.max(10, ur[0] - ul[0])),
    };
  }

  if (archetype === 'tall_bean') {
    const H = 132 * sy;
    const topY = botY - H;
    const topX = cx + leanX * 1.15;
    const earSpan = 26 * sx;
    return {
      cx: topX,
      cy: topY + 4,
      lx: topX - earSpan,
      ly: topY + 11 * sy,
      rx: topX + earSpan,
      ry: topY + 11 * sy,
      scaleX: Math.max(0.4, Math.min(1.05, sx * 0.84)),
      scaleY: Math.max(0.4, Math.min(1.05, sy * 0.88)),
      tiltRad,
    };
  }

  if (archetype === 'floating_ghost') {
    const hoverLift = (1 - puddleFactor) * (14 + Math.sin(t * 0.09) * 3.0);
    const topY = botY - hoverLift - 114 * sy;
    const topX = cx + leanX * 1.05;
    const earSpan = 30 * sx;
    return {
      cx: topX,
      cy: topY + 4,
      lx: topX - earSpan,
      ly: topY + 13 * sy,
      rx: topX + earSpan,
      ry: topY + 13 * sy,
      scaleX: Math.max(0.42, Math.min(1.15, sx * 0.90)),
      scaleY: Math.max(0.42, Math.min(1.12, sy * 0.92)),
      tiltRad,
    };
  }

  if (archetype === 'plush_cube') {
    const H = 112 * sy;
    const topY = botY - H;
    const topX = cx + leanX * 0.95;
    // Perch ears right on the iconic rounded bento cube top corners!
    const earSpan = 42 * sx;
    return {
      cx: topX,
      cy: topY + 4,
      lx: topX - earSpan,
      ly: topY + 8 * sy,
      rx: topX + earSpan,
      ry: topY + 8 * sy,
      scaleX: Math.max(0.42, Math.min(1.2, sx * 0.92)),
      scaleY: Math.max(0.42, Math.min(1.18, sy * 0.92)),
      tiltRad,
    };
  }

  // `fluffy_cloud`
  const H = 108 * sy;
  const topY = botY - H * 0.49 - H * 0.53 * 1.06;
  const topX = cx + leanX;
  const earSpan = 35 * sx;
  return {
    cx: topX,
    cy: topY + 7,
    lx: topX - earSpan,
    ly: topY + 16 * sy,
    rx: topX + earSpan,
    ry: topY + 16 * sy,
    scaleX: Math.max(0.42, Math.min(1.2, sx * 0.94)),
    scaleY: Math.max(0.42, Math.min(1.18, sy * 0.94)),
    tiltRad,
  };
}
