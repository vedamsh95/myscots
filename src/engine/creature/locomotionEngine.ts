/**
 * myscots v3.0 Ground-Locked Locomotion, Screen Traversal (A → B) & Motion DNA Engine (`locomotionEngine.ts`)
 *
 * Implements:
 *   • True 4-beat ground-locked walk cycle (supporting foot locks to world X -> ZERO ice-skating!)
 *   • Motion DNA Coupling (`weight`, `elasticity`, `tempo`):
 *       - Heavy weight (e.g. Elephant) -> deeper anticipation squat, wider waddle roll, heavier squash
 *       - Light elastic (e.g. Avocado / Owl) -> snappy high hops, bright overshoot, springy rhythm
 *   • 6 Stage Choreography Modes across Square (`240×240`) and Wide Banner (`560×240`) canvases:
 *       1. `in_place`         — Centered showcase loop (180 frames)
 *       2. `walk_a_to_b`      — Continuous ground-locked walk across wide 560×240 banner (180 frames)
 *       3. `walk_stop_wave`   — Walk Left -> Center, brake cleanly, turn to camera & wave! (210 frames)
 *       4. `hop_a_to_b`       — 3 bouncy squash-and-stretch parabolic hops across banner (180 frames)
 *       5. `fly_swoop_land`   — Figure-8 swoop flight from upper-left -> flare brake -> soft landing! (210 frames)
 *       6. `edge_peek`        — Peek eyes/ears from bottom edge -> scan L/R -> hop onto stage! (180 frames)
 */

import { r2, type Vec2 } from '../bezierMath';
import type { WingActionId } from './avianWingSolver';

export type LocomotionPathId =
  | 'in_place'
  | 'walk_a_to_b'
  | 'walk_stop_wave'
  | 'hop_a_to_b'
  | 'fly_swoop_land'
  | 'edge_peek';

export type BodyPhysicsId =
  | 'squash_breathe'
  | 'happy_bounce'
  | 'jelly_jiggle'
  | 'proud_puff'
  | 'shy_shrink'
  | 'dance_groove'
  | 'excited_vibrate'
  | 'spin_pop';

export interface MotionDnaV3 {
  /** 0.1 (light floaty) .. 1.0 (heavy chunky elephant) */
  weight: number;
  /** 0.1 (crisp corporate) .. 1.0 (rubbery cartoon bounce) */
  elasticity: number;
  /** 0.6 (calm zen) .. 1.5 (hyper energetic) */
  tempo: number;
}

export const LOCOMOTION_PATH_CATALOG: readonly {
  id: LocomotionPathId;
  label: string;
  tagline: string;
  stageW: number;
  stageH: number;
  totalFrames: number;
}[] = [
  { id: 'in_place', label: 'Center Stage', tagline: '240×240 icon/card showcase loop', stageW: 240, stageH: 240, totalFrames: 180 },
  { id: 'walk_stop_wave', label: 'Walk A→B & Wave', tagline: '560×240 walks in, brakes, faces camera & waves!', stageW: 560, stageH: 240, totalFrames: 210 },
  { id: 'walk_a_to_b', label: 'Walk Left → Right', tagline: '560×240 ground-locked continuous walk across banner', stageW: 560, stageH: 240, totalFrames: 180 },
  { id: 'hop_a_to_b', label: 'Hop A → B', tagline: '560×240 3 bouncy squash-and-stretch hops across screen', stageW: 560, stageH: 240, totalFrames: 180 },
  { id: 'fly_swoop_land', label: 'Swoop Fly & Land', tagline: '560×240 Figure-8 aerial swoop -> wing flare -> touchdown!', stageW: 560, stageH: 240, totalFrames: 210 },
  { id: 'edge_peek', label: 'Edge Peek & Pop', tagline: '240×240 peeks over bottom edge, scans L/R & hops out!', stageW: 240, stageH: 240, totalFrames: 180 },
];

export const BODY_PHYSICS_CATALOG: readonly { id: BodyPhysicsId; label: string }[] = [
  { id: 'squash_breathe', label: 'Squash Breathe' },
  { id: 'happy_bounce', label: 'Happy Bounce' },
  { id: 'jelly_jiggle', label: 'Jelly Jiggle' },
  { id: 'proud_puff', label: 'Proud Puff-Up' },
  { id: 'shy_shrink', label: 'Shy Squish' },
  { id: 'dance_groove', label: 'Dance Groove' },
  { id: 'excited_vibrate', label: 'Excited Buzz' },
  { id: 'spin_pop', label: 'Joy Hop Pop' },
];

export interface LocomotionFrameState {
  t: number;
  /** World body center [x, y] */
  bodyPos: Vec2;
  /** Body tilt rotation in degrees (waddle roll / forward lean / flight pitch!) */
  bodyRotDeg: number;
  /** Volume-preserving squash & stretch scales [sx%, sy%] */
  bodyScale: [number, number];
  /** World left & right foot positions + rotations (ground-locked during stance!) */
  footL: Vec2;
  footR: Vec2;
  footLRotDeg: number;
  footRRotDeg: number;
  /** Ground shadow position & scale % (shrinks smoothly when airborne!) */
  shadowPos: Vec2;
  shadowScale: number;
  /** Optional gaze/yaw override driven by travel direction (undefined = let ocularEngine lead) */
  travelYaw?: number;
  travelPitch?: number;
  /** Optional dynamic wing action override (e.g. walk -> wave, fly -> swoop_brake -> cheer!) */
  dynamicWingAction?: WingActionId;
  /** Excitement factor [0..1] driving faster tail wag / trunk trumpet / sparkles */
  excitement: number;
  /** Sparkle FX opacity [0..100] */
  sparkleOpa: number;
  /** Approximate linear body acceleration [ax, ay] (px/s²) for springChain inertia! */
  bodyAccel: Vec2;
}

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smoothstep = (e0: number, e1: number, x: number) => {
  const s = clamp((x - e0) / Math.max(1e-5, e1 - e0), 0, 1);
  return s * s * (3 - 2 * s);
};

export function getLocomotionMeta(pathId: LocomotionPathId) {
  return LOCOMOTION_PATH_CATALOG.find((p) => p.id === pathId) ?? LOCOMOTION_PATH_CATALOG[0];
}

/**
 * Evaluates the full timeline of body position, volume-preserving squash/stretch,
 * ground-locked feet, shadow, and body acceleration for spring-damper chains.
 */
export function evaluateLocomotionTimeline(params: {
  pathId: LocomotionPathId;
  bodyPhysics: BodyPhysicsId;
  wingAction: WingActionId;
  motionDna: MotionDnaV3;
  footSpreadX: number;
  bodyRestHeightAboveGround: number;
  sampleStep?: number;
}): LocomotionFrameState[] {
  const meta = getLocomotionMeta(params.pathId);
  const { stageW, totalFrames } = meta;
  const step = params.sampleStep ?? 3;
  const groundY = 204;
  const restBodyY = groundY - params.bodyRestHeightAboveGround;
  const { weight, elasticity, tempo } = params.motionDna;
  const footDx = params.footSpreadX;

  const sampleTs: number[] = [];
  for (let f = 0; f < totalFrames; f += step) sampleTs.push(f);
  if (sampleTs[sampleTs.length - 1] !== totalFrames) sampleTs.push(totalFrames);

  // Helper: computes ground-locked 2-foot stride offsets relative to current bodyX!
  const computeWalkFeet = (
    bodyX: number,
    phase: number, // advances +1 per half-stride (2 = full L+R cycle)
    strideAmp: number,
    liftH: number,
    activeAmt: number, // [0..1] smoothly blends walk into planted stand
  ) => {
    const evalFoot = (pRaw: number, baseSide: -1 | 1): { pos: Vec2; rot: number } => {
      const cyc = ((pRaw % 2) + 2) % 2;
      if (cyc < 1) {
        // STANCE PHASE: foot moves backward relative to body (-strideAmp -> +strideAmp inverted = +stride -> -stride)
        // so in WORLD space it remains LOCKED to the ground!
        const s = cyc;
        const relX = (0.5 - s) * strideAmp * 2 * activeAmt;
        const toePush = s > 0.78 ? ((s - 0.78) / 0.22) * 14 * activeAmt : 0;
        return { pos: [bodyX + baseSide * footDx + relX, groundY], rot: toePush };
      } else {
        // SWING PHASE: parabolic foot lift advancing forward to next ground contact!
        const s = cyc - 1;
        const relX = (-0.5 + s) * strideAmp * 2 * activeAmt;
        const lift = Math.sin(s * Math.PI) * liftH * activeAmt;
        const rot = -Math.sin(s * Math.PI) * 18 * activeAmt;
        return { pos: [bodyX + baseSide * footDx + relX, groundY - lift], rot };
      }
    };
    const L = evalFoot(phase, -1);
    const R = evalFoot(phase + 1, 1);
    return { footL: L.pos, footR: R.pos, footLRot: L.rot, footRRot: R.rot };
  };

  // First pass: evaluate raw pose per sample frame
  const raw = sampleTs.map((t) => {
    const u = t / totalFrames;
    let bx = stageW * 0.5;
    let by = restBodyY;
    let rot = 0;
    let squash = 0; // positive = wide/flat squash, negative = tall/thin stretch!
    let footL: Vec2 = [bx - footDx, groundY];
    let footR: Vec2 = [bx + footDx, groundY];
    let footLRot = 0;
    let footRRot = 0;
    let travelYaw: number | undefined;
    let travelPitch: number | undefined;
    let dynamicWingAction: WingActionId | undefined;
    let excitement = 0.25;
    let sparkleOpa = 0;

    if (params.pathId === 'in_place') {
      const cyc = u * TAU * tempo;
      if (params.bodyPhysics === 'squash_breathe') {
        squash = Math.sin(cyc * 2) * (0.045 + elasticity * 0.03);
        by = restBodyY + squash * 16;
        rot = Math.sin(cyc) * (2.5 + elasticity * 2.5);
      } else if (params.bodyPhysics === 'happy_bounce') {
        const b = Math.abs(Math.sin(cyc * 2));
        const jumpH = (18 + (1 - weight) * 16) * (0.7 + elasticity * 0.4);
        by = restBodyY - b * jumpH;
        squash = b < 0.18 ? (0.18 - b) * (0.7 + weight * 0.4) : -Math.sin(b * Math.PI) * 0.09;
        rot = Math.sin(cyc) * 6;
        footL = [bx - footDx, groundY - Math.max(0, b - 0.15) * jumpH * 0.72];
        footR = [bx + footDx, groundY - Math.max(0, b - 0.15) * jumpH * 0.72];
        footLRot = b * 14;
        footRRot = -b * 14;
        excitement = 0.85;
        sparkleOpa = b * 85;
      } else if (params.bodyPhysics === 'jelly_jiggle') {
        squash = Math.sin(cyc * 4) * (0.11 * (0.6 + elasticity * 0.5));
        by = restBodyY + squash * 18;
        rot = Math.cos(cyc * 2) * 8 * elasticity;
        excitement = 0.7;
      } else if (params.bodyPhysics === 'proud_puff') {
        const puff = 0.5 + 0.5 * Math.sin(cyc);
        squash = -0.06 - puff * 0.05;
        by = restBodyY - puff * 6;
        rot = Math.sin(cyc * 2) * 2.5;
        excitement = 0.65;
      } else if (params.bodyPhysics === 'shy_shrink') {
        const sh = 0.5 + 0.5 * Math.sin(cyc);
        squash = 0.09 + sh * 0.06;
        by = restBodyY + 5 + sh * 5;
        rot = -4 - sh * 4;
        excitement = 0.1;
      } else if (params.bodyPhysics === 'dance_groove') {
        const g = Math.sin(cyc * 2);
        bx = stageW * 0.5 + g * 10;
        const bob = Math.abs(Math.sin(cyc * 4));
        by = restBodyY - bob * 10;
        squash = (0.5 - bob) * 0.10;
        rot = g * 10;
        const wf = computeWalkFeet(bx, u * 4 * tempo, 5, 9, 1);
        footL = wf.footL; footR = wf.footR; footLRot = wf.footLRot; footRRot = wf.footRRot;
        excitement = 0.9;
        sparkleOpa = 70;
      } else if (params.bodyPhysics === 'excited_vibrate') {
        bx = stageW * 0.5 + Math.sin(cyc * 12) * 2.4;
        by = restBodyY - 4 + Math.cos(cyc * 12) * 2.2;
        squash = Math.sin(cyc * 6) * 0.06;
        excitement = 1.0;
        sparkleOpa = 95;
      } else if (params.bodyPhysics === 'spin_pop') {
        const jump = Math.max(0, Math.sin(u * Math.PI * 2));
        const h = 34 * (1.15 - weight * 0.35);
        by = restBodyY - jump * h;
        squash = jump > 0.1 ? -0.10 * jump : 0.12 * Math.sin(u * TAU * 2);
        rot = jump * Math.sin(u * TAU * 2) * 16;
        footL = [bx - footDx, groundY - jump * h * 0.78];
        footR = [bx + footDx, groundY - jump * h * 0.78];
        excitement = 0.95;
        sparkleOpa = jump * 100;
      }
      // If flying in-place (`figure8_fly`), hover smoothly in the air with lifted feet!
      if (params.wingAction === 'figure8_fly') {
        const liftLag = Math.sin((u * 3 * tempo - 0.18) * TAU);
        by = restBodyY - 26 - liftLag * 9;
        rot = Math.sin(u * TAU) * 5;
        squash = -liftLag * 0.05;
        footL = [bx - footDx + 2, by + params.bodyRestHeightAboveGround - 6];
        footR = [bx + footDx + 2, by + params.bodyRestHeightAboveGround - 6];
        footLRot = 24;
        footRRot = 24;
        excitement = 0.85;
      }
    } else if (params.pathId === 'walk_a_to_b') {
      // Continuous ground-locked walk from x = 44 to x = 516 across the 560px banner!
      const xStart = 46;
      const xEnd = stageW - 46;
      bx = xStart + (xEnd - xStart) * u;
      const halfStrides = Math.round(8 * (0.85 + tempo * 0.25));
      const strideAmp = (xEnd - xStart) / (halfStrides * 2);
      const phase = u * halfStrides;
      const wf = computeWalkFeet(bx, phase, strideAmp, 12 + (1 - weight) * 5, 1);
      footL = wf.footL; footR = wf.footR; footLRot = wf.footLRot; footRRot = wf.footRRot;

      const stepBob = Math.abs(Math.sin(phase * Math.PI));
      by = restBodyY - stepBob * (7 + (1 - weight) * 4);
      squash = (0.35 - stepBob) * (0.08 + weight * 0.06);
      rot = Math.sin(phase * Math.PI) * (4.5 + weight * 6.5) + 3.5; // waddle roll + subtle forward walk lean!
      travelYaw = 0.52;
      excitement = 0.55;
    } else if (params.pathId === 'walk_stop_wave') {
      // Phase 1 (0..0.46): Walk cleanly from Left (x=60) -> Center (x=280)!
      // Phase 2 (0.46..1.0): Brake, turn 2.5D head to camera, wave & cheer!
      const walkEndU = 0.46;
      const xStart = 62;
      const xMid = stageW * 0.5;
      if (u <= walkEndU) {
        const p = u / walkEndU;
        const easeP = p < 0.85 ? p / 0.85 * 0.92 : 0.92 + smoothstep(0.85, 1, p) * 0.08;
        bx = xStart + (xMid - xStart) * easeP;
        const walkBlend = 1 - smoothstep(0.84, 1, p);
        const halfStrides = 5;
        const strideAmp = (xMid - xStart) / (halfStrides * 2);
        const phase = easeP * halfStrides;
        const wf = computeWalkFeet(bx, phase, strideAmp, 13, walkBlend);
        footL = wf.footL; footR = wf.footR; footLRot = wf.footLRot; footRRot = wf.footRRot;
        const stepBob = Math.abs(Math.sin(phase * Math.PI)) * walkBlend;
        by = restBodyY - stepBob * 8;
        squash = (0.35 - stepBob) * (0.07 + weight * 0.05) + (1 - walkBlend) * 0.08;
        rot = Math.sin(phase * Math.PI) * (5 + weight * 5) * walkBlend + 3 * walkBlend;
        travelYaw = 0.56 * walkBlend;
        dynamicWingAction = 'idle_breathe';
        excitement = 0.45;
      } else {
        const wU = (u - walkEndU) / (1 - walkEndU);
        const settle = Math.exp(-wU * 8) * Math.sin(wU * 18) * 0.08;
        const happyHop = Math.abs(Math.sin(wU * Math.PI * 2)) * 8;
        bx = xMid;
        by = restBodyY - happyHop + settle * 12;
        squash = settle - happyHop * 0.008;
        rot = -Math.sin(wU * TAU) * 5;
        footL = [bx - footDx, groundY];
        footR = [bx + footDx, groundY];
        travelYaw = -0.15 * Math.sin(wU * Math.PI);
        travelPitch = -0.18 * Math.sin(wU * Math.PI);
        dynamicWingAction = 'wave_hi';
        excitement = 0.95;
        sparkleOpa = Math.sin(wU * Math.PI) * 95;
      }
    } else if (params.pathId === 'hop_a_to_b') {
      // 3 distinct bouncy parabolic hops from x=66 -> 208 -> 350 -> 494!
      const hops = 3;
      const xStart = 66;
      const xEnd = stageW - 66;
      const hopIdx = Math.min(hops - 1, Math.floor(u * hops));
      const hU = (u * hops) - hopIdx;
      const segW = (xEnd - xStart) / hops;
      const hStart = xStart + hopIdx * segW;
      const hEnd = hStart + segW;

      if (hU < 0.20) {
        // Anticipation crouch before takeoff!
        const c = Math.sin((hU / 0.20) * Math.PI);
        bx = hStart;
        squash = c * (0.14 + weight * 0.08);
        by = restBodyY + squash * 22;
        rot = 6 * c;
        footL = [bx - footDx, groundY];
        footR = [bx + footDx, groundY];
      } else if (hU < 0.84) {
        // Airborne parabolic hop arc!
        const a = (hU - 0.20) / 0.64;
        const arc = 4 * a * (1 - a); // 0 -> 1 -> 0
        const maxH = 54 * (1.1 - weight * 0.35);
        bx = hStart + (hEnd - hStart) * a;
        by = restBodyY - arc * maxH;
        squash = -arc * (0.12 + elasticity * 0.06);
        rot = (0.5 - a) * -22;
        footL = [bx - footDx - 2, Math.min(groundY, by + params.bodyRestHeightAboveGround - 4)];
        footR = [bx + footDx - 2, Math.min(groundY, by + params.bodyRestHeightAboveGround - 4)];
        footLRot = 18;
        footRRot = 18;
        sparkleOpa = arc * 85;
      } else {
        // Landing impact squash!
        const l = (hU - 0.84) / 0.16;
        const sq = Math.sin(l * Math.PI);
        bx = hEnd;
        squash = sq * (0.16 + weight * 0.08);
        by = restBodyY + squash * 24;
        footL = [bx - footDx, groundY];
        footR = [bx + footDx, groundY];
      }
      travelYaw = 0.55;
      dynamicWingAction = hU >= 0.20 && hU < 0.84 ? 'double_flap_cheer' : 'idle_breathe';
      excitement = 0.9;
    } else if (params.pathId === 'fly_swoop_land') {
      // Swoop in from upper-left (68, 76) with Figure-8 wings -> flare brake -> land at (380, ground)!
      if (u < 0.58) {
        const p = u / 0.58;
        bx = 64 + p * 310;
        const swoopY = 72 + Math.sin(p * Math.PI * 1.1) * 42 + p * 34;
        const beatLift = Math.sin(u * TAU * 4.5) * 6;
        by = Math.min(restBodyY - 12, swoopY - beatLift);
        rot = 14 - p * 22;
        squash = -0.05;
        footL = [bx - footDx - 5, by + params.bodyRestHeightAboveGround - 8];
        footR = [bx + footDx - 5, by + params.bodyRestHeightAboveGround - 8];
        footLRot = 30;
        footRRot = 30;
        travelYaw = 0.55;
        travelPitch = 0.15;
        dynamicWingAction = 'figure8_fly';
        excitement = 0.85;
        sparkleOpa = 55;
      } else if (u < 0.76) {
        // Flare braking descent!
        const p = (u - 0.58) / 0.18;
        const ease = smoothstep(0, 1, p);
        bx = 374 + ease * 36;
        by = (restBodyY - 38) + ease * 38;
        rot = -12 * (1 - ease);
        squash = ease > 0.85 ? (ease - 0.85) * 0.9 : -0.06 * (1 - ease);
        const fy = Math.min(groundY, by + params.bodyRestHeightAboveGround);
        footL = [bx - footDx, fy];
        footR = [bx + footDx, fy];
        footLRot = -18 * (1 - ease);
        footRRot = -18 * (1 - ease);
        travelYaw = 0.45 * (1 - ease);
        dynamicWingAction = 'swoop_brake';
        excitement = 0.8;
      } else {
        // Grounded triumphant wave & landing settle!
        const p = (u - 0.76) / 0.24;
        const settle = Math.exp(-p * 9) * Math.sin(p * 16) * 0.14;
        bx = 410;
        by = restBodyY + settle * 20;
        squash = settle;
        footL = [bx - footDx, groundY];
        footR = [bx + footDx, groundY];
        travelYaw = 0;
        travelPitch = -0.15;
        dynamicWingAction = 'wave_hi';
        excitement = 1.0;
        sparkleOpa = 95;
      }
    } else if (params.pathId === 'edge_peek') {
      // Peeks eyes & crown over bottom edge (0..0.48) -> scans L/R -> hops cleanly onto stage (0.48..1.0)!
      bx = stageW * 0.5;
      if (u < 0.46) {
        const rise = smoothstep(0, 0.22, u);
        by = 236 - rise * 48;
        travelYaw = Math.sin(u * TAU * 2.5) * 0.72;
        travelPitch = -0.35;
        footL = [bx - footDx, by + 56];
        footR = [bx + footDx, by + 56];
        dynamicWingAction = 'hands_on_hips';
        excitement = 0.35;
      } else if (u < 0.72) {
        // Energetic pop-out hop!
        const a = (u - 0.46) / 0.26;
        const arc = Math.sin(a * Math.PI);
        by = (188 * (1 - a) + restBodyY * a) - arc * 36;
        squash = -arc * 0.12;
        rot = Math.sin(a * Math.PI) * -8;
        footL = [bx - footDx, Math.min(groundY, by + params.bodyRestHeightAboveGround)];
        footR = [bx + footDx, Math.min(groundY, by + params.bodyRestHeightAboveGround)];
        dynamicWingAction = 'double_flap_cheer';
        excitement = 0.95;
        sparkleOpa = arc * 95;
      } else {
        const s = (u - 0.72) / 0.28;
        const settle = Math.exp(-s * 10) * Math.sin(s * 18) * 0.14;
        by = restBodyY + settle * 20;
        squash = settle;
        footL = [bx - footDx, groundY];
        footR = [bx + footDx, groundY];
        dynamicWingAction = 'wave_hi';
        excitement = 0.9;
        sparkleOpa = (1 - s * 0.4) * 90;
      }
    }

    const sx = r2((1 + squash) * 100);
    const sy = r2((1 / Math.max(0.72, 1 + squash)) * 100);
    const heightAboveGround = Math.max(0, restBodyY - by);
    const shadowScale = r2(clamp(100 - heightAboveGround * 0.65, 38, 108));

    return {
      t,
      bodyPos: [r2(bx), r2(by)] as Vec2,
      bodyRotDeg: r2(rot),
      bodyScale: [sx, sy] as [number, number],
      footL: [r2(footL[0]), r2(footL[1])] as Vec2,
      footR: [r2(footR[0]), r2(footR[1])] as Vec2,
      footLRotDeg: r2(footLRot),
      footRRotDeg: r2(footRRot),
      shadowPos: [r2(bx), groundY + 5] as Vec2,
      shadowScale,
      travelYaw,
      travelPitch,
      dynamicWingAction,
      excitement: r2(excitement),
      sparkleOpa: r2(sparkleOpa),
      bodyAccel: [0, 0] as Vec2,
    };
  });

  // Second pass: compute true central-difference body acceleration (px/s²) for springChain inertia!
  const dt = step / 60;
  for (let i = 0; i < raw.length; i++) {
    const prev = raw[Math.max(0, i - 1)].bodyPos;
    const curr = raw[i].bodyPos;
    const next = raw[Math.min(raw.length - 1, i + 1)].bodyPos;
    const ax = (next[0] - 2 * curr[0] + prev[0]) / (dt * dt);
    const ay = (next[1] - 2 * curr[1] + prev[1]) / (dt * dt);
    raw[i].bodyAccel = [r2(clamp(ax, -2400, 2400)), r2(clamp(ay, -2400, 2400))];
  }

  return raw;
}
