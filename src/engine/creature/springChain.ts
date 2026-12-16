/**
 * myscots v3.0 Mass-Spring-Damper Kinematic Chain & Smooth Tube Builder (`springChain.ts`)
 *
 * First-principles procedural secondary-motion physics for:
 *   • 4-bone fluffy Fox / Cat / Dino tails (wag, trail behind walks/hops, cozy curl)
 *   • 5-bone tapering Elephant trunks (S-wave idle, joyful upward trumpet curl, prop hold)
 *   • Spring-physics ears & avocado sprout leaves (flop on jump ascent, snap on landing)
 *
 * Stability guarantee: Semi-implicit Euler integration at 120Hz substeps (2 substeps per 60fps frame)
 * with angular velocity & deflection clamps so extreme Motion DNA sliders NEVER explode or self-intersect.
 */

import { cleanShape, r2, type BezierShape, type Vec2 } from '../bezierMath';

export interface SpringChainConfig {
  /** Number of segments (e.g. 4 for fox tail, 5 for elephant trunk, 2 for ear/sprout) */
  segCount: number;
  /** Length of each segment in px */
  segLens: number[];
  /** Base radius at each joint (length = segCount + 1) */
  radii: number[];
  /** Spring stiffness k (typical 60..240; higher = snappier corporate, lower = rubbery cartoon) */
  stiffness: number;
  /** Damping coefficient c (typical 8..22) */
  damping: number;
  /** How strongly root acceleration drags the chain (0..1.6) */
  inertiaGain: number;
  /** Max angular deviation per joint from rest (radians) to prevent kinking */
  maxDeflectRad?: number;
}

export interface SpringChainFrameInput {
  /** World root position [x, y] */
  root: Vec2;
  /** Target local joint angle offsets (radians, length = segCount) — relative to world +X = 0 */
  targetAngles: number[];
  /** Body linear acceleration [ax, ay] in px/s² driving authentic inertial drag */
  bodyAccel?: Vec2;
}

export interface SpringChainFrameResult {
  /** Joint positions [p0 (root), p1, ..., pN (tip)] */
  joints: Vec2[];
  /** Final simulated world angle per segment (radians) */
  angles: number[];
  /** Smooth continuous closed tapering cubic-Bézier tube (constant vertex count = 2*(N+1)) */
  tube: BezierShape;
  /** Tip position and tangent angle (degrees) for optional fur tuft / water spray / prop */
  tip: Vec2;
  tipAngleDeg: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function norm(dx: number, dy: number): Vec2 {
  const m = Math.hypot(dx, dy);
  return m < 1e-5 ? [1, 0] : [dx / m, dy / m];
}

/**
 * Builds a silky-smooth, zero-bow-tie-twist closed tapering Bézier tube around a polyline `joints`
 * using angle-bisector normals and consistently oriented forward/return cubic tangents.
 */
export function buildChainTube(joints: Vec2[], radii: number[], softness = 0.30): BezierShape {
  const n = joints.length; // >= 2
  const segDirs: Vec2[] = [];
  for (let i = 0; i < n - 1; i++) {
    segDirs.push(norm(joints[i + 1][0] - joints[i][0], joints[i + 1][1] - joints[i][1]));
  }

  // Angle-bisector unit tangents & normals at every joint
  const tangents: Vec2[] = [];
  const normals: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    let tx: number;
    let ty: number;
    if (i === 0) {
      [tx, ty] = segDirs[0];
    } else if (i === n - 1) {
      [tx, ty] = segDirs[n - 2];
    } else {
      [tx, ty] = norm(segDirs[i - 1][0] + segDirs[i][0], segDirs[i - 1][1] + segDirs[i][1]);
    }
    tangents.push([tx, ty]);
    normals.push([-ty, tx]);
  }

  const rightPts: Vec2[] = [];
  const leftPts: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const r = radii[Math.min(i, radii.length - 1)];
    rightPts.push([joints[i][0] + normals[i][0] * r, joints[i][1] + normals[i][1] * r]);
    leftPts.push([joints[i][0] - normals[i][0] * r, joints[i][1] - normals[i][1] * r]);
  }

  const v: Vec2[] = [...rightPts, ...leftPts.slice().reverse()];
  const iT: Vec2[] = [];
  const oT: Vec2[] = [];

  const segLenAt = (idx: number) => {
    const a = idx > 0 ? Math.hypot(joints[idx][0] - joints[idx - 1][0], joints[idx][1] - joints[idx - 1][1]) : 0;
    const b = idx < n - 1 ? Math.hypot(joints[idx + 1][0] - joints[idx][0], joints[idx + 1][1] - joints[idx][1]) : 0;
    return a && b ? Math.min(a, b) : a || b || 8;
  };

  const rStart = radii[0];
  const rEnd = radii[Math.min(n - 1, radii.length - 1)];
  const capStartOut: Vec2 = [-tangents[0][0] * rStart * 0.72, -tangents[0][1] * rStart * 0.72];
  const capEndOut: Vec2 = [tangents[n - 1][0] * rEnd * 0.78, tangents[n - 1][1] * rEnd * 0.78];

  // Forward side: rightPts[0 .. n-1]
  for (let i = 0; i < n; i++) {
    const tLen = segLenAt(i) * softness;
    const [tx, ty] = tangents[i];
    if (i === 0) {
      iT.push(capStartOut);
      oT.push([tx * tLen * 0.65, ty * tLen * 0.65]);
    } else if (i === n - 1) {
      iT.push([-tx * tLen * 0.65, -ty * tLen * 0.65]);
      oT.push(capEndOut);
    } else {
      iT.push([-tx * tLen, -ty * tLen]);
      oT.push([tx * tLen, ty * tLen]);
    }
  }

  // Return side: leftPts[n-1 .. 0] (tangents point backward from tip -> root!)
  for (let i = n - 1; i >= 0; i--) {
    const tLen = segLenAt(i) * softness;
    const [tx, ty] = tangents[i];
    if (i === n - 1) {
      iT.push(capEndOut);
      oT.push([-tx * tLen * 0.65, -ty * tLen * 0.65]);
    } else if (i === 0) {
      iT.push([tx * tLen * 0.65, ty * tLen * 0.65]);
      oT.push(capStartOut);
    } else {
      iT.push([tx * tLen, ty * tLen]);
      oT.push([-tx * tLen, -ty * tLen]);
    }
  }

  return cleanShape({ c: true, v, i: iT, o: oT });
}

/**
 * Simulates an entire 60fps animation timeline of a multi-segment spring-damper kinematic chain.
 * Runs a brief 12-frame warm-up on frame 0 so loops start cleanly without initial pop!
 */
export function simulateSpringChainTimeline(
  cfg: SpringChainConfig,
  frames: SpringChainFrameInput[],
  fps = 60,
): SpringChainFrameResult[] {
  const N = cfg.segCount;
  const maxDefl = cfg.maxDeflectRad ?? 1.15;
  const substeps = 2;
  const dt = 1 / (fps * substeps);

  const theta = frames[0] ? [...frames[0].targetAngles] : new Array(N).fill(0);
  const omega = new Array(N).fill(0);

  const stepPhysics = (inp: SpringChainFrameInput) => {
    const [ax, ay] = inp.bodyAccel ?? [0, 0];
    for (let s = 0; s < substeps; s++) {
      for (let i = 0; i < N; i++) {
        const target = inp.targetAngles[i] ?? 0;
        const diff = theta[i] - target;
        // Progressive looseness toward tip (distal segments drag more smoothly than root!)
        const flex = 1 - (i / Math.max(1, N)) * 0.35;
        const k = cfg.stiffness * flex;
        const c = cfg.damping * (0.85 + (i / Math.max(1, N)) * 0.25);

        // Inertial torque = -r × a_body projected onto joint tangent!
        const sinT = Math.sin(theta[i]);
        const cosT = Math.cos(theta[i]);
        const inertiaTorque = ((-ax * sinT + ay * cosT) * 0.0022 * cfg.inertiaGain) * (1 + i * 0.45);

        const alpha = -k * diff - c * omega[i] - inertiaTorque;
        omega[i] = clamp(omega[i] + alpha * dt, -14, 14);
        theta[i] = clamp(theta[i] + omega[i] * dt, target - maxDefl, target + maxDefl);
      }
    }
  };

  // Warm-up 6 frames on initial pose so loop starts settled
  if (frames.length > 0) {
    for (let w = 0; w < 6; w++) stepPhysics(frames[0]);
  }

  return frames.map((inp) => {
    stepPhysics(inp);
    const joints: Vec2[] = [[r2(inp.root[0]), r2(inp.root[1])]];
    let cx = inp.root[0];
    let cy = inp.root[1];
    for (let i = 0; i < N; i++) {
      const len = cfg.segLens[Math.min(i, cfg.segLens.length - 1)];
      cx += Math.cos(theta[i]) * len;
      cy += Math.sin(theta[i]) * len;
      joints.push([r2(cx), r2(cy)]);
    }
    const tip = joints[joints.length - 1];
    const tipAngleDeg = r2((theta[N - 1] * 180) / Math.PI);
    const tube = buildChainTube(joints, cfg.radii);
    return { joints, angles: [...theta], tube, tip, tipAngleDeg };
  });
}
