/**
 * Continuous Curved Cubic-Bézier IK Limb Solver (`curvedLimbSolver.ts`)
 *
 * Eliminates rigid, straight-stick 2-piece puppet limbs forever!
 * Given a shoulder/hip root, an IK target (hand/foot), bone lengths `(len1, len2)`,
 * and bend direction, solves the exact 2-Bone IK joint (elbow/knee) AND constructs:
 *   1. `strokeCenterline` — 1 continuous 3-vertex curved cubic Bézier stroke (`PopBlock Studio` style!)
 *   2. `taperedRibbon`    — 1 continuous 6-vertex closed tapering Bézier sleeve/leg (`Storybook Editorial` style!)
 *   3. `endPos` & `endAngleDeg` — exact wrist/ankle position & tangent for welded hands/props/shoes!
 */

import { cleanShape, r2, type BezierShape, type Vec2 } from '../bezierMath';

export interface CurvedLimbInput {
  root: Vec2;
  target: Vec2;
  len1: number;
  len2: number;
  bendDir: 1 | -1;          // +1 bends clockwise, -1 bends counter-clockwise
  rStart: number;           // radius at shoulder / hip
  rMid: number;             // radius at elbow / knee
  rEnd: number;             // radius at wrist / ankle
  softness?: number;        // curve handle factor [0.22..0.46], default 0.34
}

export interface CurvedLimbResult {
  root: Vec2;
  mid: Vec2;
  end: Vec2;
  endAngleDeg: number;      // angle of lower limb pointing down/outward (+Y = 0°)
  strokeCenterline: BezierShape;
  taperedRibbon: BezierShape;
}

function norm(x: number, y: number): Vec2 {
  const m = Math.hypot(x, y);
  return m < 1e-5 ? [0, 1] : [x / m, y / m];
}

export function solveCurvedLimb(inp: CurvedLimbInput): CurvedLimbResult {
  const [rx, ry] = inp.root;
  const [tx, ty] = inp.target;
  const dx = tx - rx;
  const dy = ty - ry;
  const rawDist = Math.hypot(dx, dy);

  const minReach = Math.max(2, Math.abs(inp.len1 - inp.len2) + 1.5);
  const maxReach = Math.max(minReach + 1, (inp.len1 + inp.len2) * 0.992);
  const dist = Math.max(minReach, Math.min(maxReach, rawDist));

  const [ux, uy] = rawDist < 1e-4 ? [0, 1] : [dx / rawDist, dy / rawDist];
  const end: Vec2 = [rx + ux * dist, ry + uy * dist];

  // Law of cosines for exact elbow/knee position
  const cosA = Math.max(
    -1,
    Math.min(1, (inp.len1 * inp.len1 + dist * dist - inp.len2 * inp.len2) / (2 * inp.len1 * dist)),
  );
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  // Perpendicular to root->end
  const px = -uy * inp.bendDir;
  const py = ux * inp.bendDir;
  const mid: Vec2 = [
    rx + (ux * cosA + px * sinA) * inp.len1,
    ry + (uy * cosA + py * sinA) * inp.len1,
  ];

  // Smooth tangent at `mid` parallel to chord (root -> end), creating true organic rubberhose curvature!
  const soft = inp.softness ?? 0.34;
  const midTanLen = Math.min(inp.len1, inp.len2) * soft;
  const [cUx, cUy] = norm(end[0] - rx, end[1] - ry);
  const midIn: Vec2 = [-cUx * midTanLen, -cUy * midTanLen];
  const midOut: Vec2 = [cUx * midTanLen, cUy * midTanLen];

  const [u1x, u1y] = norm(mid[0] - rx, mid[1] - ry);
  const [u2x, u2y] = norm(end[0] - mid[0], end[1] - mid[1]);
  const rootOut: Vec2 = [u1x * inp.len1 * (soft * 0.6), u1y * inp.len1 * (soft * 0.6)];
  const endIn: Vec2 = [-u2x * inp.len2 * (soft * 0.6), -u2y * inp.len2 * (soft * 0.6)];

  // 1. Open 3-vertex smooth cubic Bézier centerline (for crisp rounded-cap PopBlock / Duolingo limbs!)
  const strokeCenterline = cleanShape({
    c: false,
    v: [inp.root, mid, end],
    i: [[0, 0], midIn, endIn],
    o: [rootOut, midOut, [0, 0]],
  });

  // 2. Closed 6-vertex continuous tapering Bézier ribbon (angle-bisector normal at mid -> ZERO bow-tie twists!)
  const n0: Vec2 = [-u1y, u1x];
  const n2: Vec2 = [-u2y, u2x];
  const [bx, by] = norm(u1x + u2x, u1y + u2y);
  const nM: Vec2 = [-by, bx];

  // Clamp ribbon tangent lengths so inner bend NEVER self-intersects!
  const ribTan = Math.min(inp.len1, inp.len2) * Math.min(0.28, soft * 0.78);
  const ribMidIn: Vec2 = [-bx * ribTan, -by * ribTan];
  const ribMidOut: Vec2 = [bx * ribTan, by * ribTan];
  const ribRootOut: Vec2 = [u1x * ribTan * 0.65, u1y * ribTan * 0.65];
  const ribEndIn: Vec2 = [-u2x * ribTan * 0.65, -u2y * ribTan * 0.65];

  const r0 = inp.rStart;
  const rM = inp.rMid;
  const r2r = inp.rEnd;

  const p0R: Vec2 = [rx + n0[0] * r0, ry + n0[1] * r0];
  const pMR: Vec2 = [mid[0] + nM[0] * rM, mid[1] + nM[1] * rM];
  const p2R: Vec2 = [end[0] + n2[0] * r2r, end[1] + n2[1] * r2r];
  const p2L: Vec2 = [end[0] - n2[0] * r2r, end[1] - n2[1] * r2r];
  const pML: Vec2 = [mid[0] - nM[0] * rM, mid[1] - nM[1] * rM];
  const p0L: Vec2 = [rx - n0[0] * r0, ry - n0[1] * r0];

  const capEndOut: Vec2 = [u2x * r2r * 0.75, u2y * r2r * 0.75];
  const capStartOut: Vec2 = [-u1x * r0 * 0.75, -u1y * r0 * 0.75];

  const taperedRibbon = cleanShape({
    c: true,
    v: [p0R, pMR, p2R, p2L, pML, p0L],
    i: [
      capStartOut,
      ribMidIn,
      ribEndIn,
      capEndOut,
      ribMidOut,
      ribRootOut,
    ],
    o: [
      ribRootOut,
      ribMidOut,
      capEndOut,
      ribEndIn,
      ribMidIn,
      capStartOut,
    ],
  });

  // Angle of lower bone relative to straight down (+Y = 0°; +deg = clockwise)
  const endAngleDeg = r2((Math.atan2(-(end[0] - mid[0]), end[1] - mid[1]) * 180) / Math.PI);

  return {
    root: [r2(rx), r2(ry)],
    mid: [r2(mid[0]), r2(mid[1])],
    end: [r2(end[0]), r2(end[1])],
    endAngleDeg,
    strokeCenterline,
    taperedRibbon,
  };
}
