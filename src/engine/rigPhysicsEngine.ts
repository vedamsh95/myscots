/**
 * Phase B — Studio-Grade Procedural Rig Physics Engine (`rigPhysicsEngine.ts`)
 *
 * Pure, zero-dependency math module used at rig-generation time (0% runtime CPU cost!)
 * to elevate 2D Lottie/Skottie rigs to Duolingo / Rive studio polish:
 *
 *   1. `solveTwoBoneIK` — Analytic Law-of-Cosines 2-bone Inverse Kinematics solver:
 *      - Locks feet pixel-for-pixel to `GROUND_Y` during squats, bounces, and breathing
 *      - Snaps hands to exact anatomical targets (chin corner, glasses temple, hip, clap)
 *   2. `computeHeadTurn25D` — 2.5D fake-3D spherical head-turn parallax:
 *      - Slides face rig along a curved front hemisphere with cosine foreshortening
 *      - Shifts back-hair, top-bun & far ear/earcup in counter-parallax with depth scaling
 *   3. `simulateSpringTrack` — Procedural damped spring-damper secondary dynamics:
 *      - Automatically computes organic follow-through lag on buns, curls, tendrils & hoodie
 *        drawstrings directly from body/head motion velocity & acceleration!
 */

export interface Vec2Obj {
  x: number;
  y: number;
}

export interface TwoBoneIKResult {
  /** Upper bone rotation in Lottie clockwise degrees (0° = straight down +Y). */
  upperDeg: number;
  /** Lower bone local rotation relative to upper bone in Lottie clockwise degrees. */
  lowerDeg: number;
  /** Resulting joint position (elbow / knee) in parent space. */
  mid: Vec2Obj;
  /** Resulting end-effector position (wrist / ankle) in parent space. */
  end: Vec2Obj;
}

const RAD2DEG = 180 / Math.PI;
const DEG2RAD = Math.PI / 180;

/**
 * Analytic 2-Bone Inverse Kinematics Solver for Lottie's `+Y = 0°` clockwise bone convention.
 *
 * Lottie forward kinematics reminder:
 *   mid = [root.x - sin(upper) * L1, root.y + cos(upper) * L1]
 *   end = [mid.x  - sin(upper + lower) * L2, mid.y + cos(upper + lower) * L2]
 *
 * @param root    Shoulder or hip socket position in parent space
 * @param target  Desired wrist or ankle target position in parent space
 * @param L1      Upper bone length (thigh or upper arm)
 * @param L2      Lower bone length (shin or forearm)
 * @param bendDir `+1` bends knee/elbow toward `-X` (viewer-left); `-1` bends toward `+X` (viewer-right)
 */
export function solveTwoBoneIK(
  root: Vec2Obj,
  target: Vec2Obj,
  L1: number,
  L2: number,
  bendDir: 1 | -1,
): TwoBoneIKResult {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const rawDist = Math.hypot(dx, dy);

  // Clamp reach safely inside [|L1 - L2| + 0.5, L1 + L2 - 0.25] to avoid NaN / knee-snap singularities
  const minDist = Math.abs(L1 - L2) + 0.5;
  const maxDist = L1 + L2 - 0.25;
  const d = Math.max(minDist, Math.min(maxDist, rawDist));

  // Angle from +Y axis (Lottie clockwise: positive angles go toward -X!)
  // Wait: x = -sin(theta) * r, y = cos(theta) * r  =>  theta = atan2(-dx, dy)
  const baseAngle = Math.atan2(-dx, dy);

  // Law of Cosines for shoulder/hip offset angle (alpha) and interior elbow/knee bend (beta)
  const cosAlpha = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const alpha = Math.acos(cosAlpha);

  const cosBeta = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)));
  const beta = Math.acos(cosBeta); // interior angle in [0, pi]

  const upperRad = baseAngle + bendDir * alpha;
  // Exterior bend at elbow/knee: when straight, beta = pi => lowerRad = 0
  const lowerRad = -bendDir * (Math.PI - beta);

  const mid: Vec2Obj = {
    x: root.x - Math.sin(upperRad) * L1,
    y: root.y + Math.cos(upperRad) * L1,
  };
  const end: Vec2Obj = {
    x: mid.x - Math.sin(upperRad + lowerRad) * L2,
    y: mid.y + Math.cos(upperRad + lowerRad) * L2,
  };

  return {
    upperDeg: Math.round(upperRad * RAD2DEG * 100) / 100,
    lowerDeg: Math.round(lowerRad * RAD2DEG * 100) / 100,
    mid,
    end,
  };
}

/**
 * Computes exact grounded leg IK angles so feet stay glued to `groundAnkleY`
 * across any pelvis squash (`rootDy`), horizontal sway (`rootDx`), or body stretch (`bodySx`/`bodySy`).
 */
export function solveGroundedFootIK(params: {
  side: 'R' | 'L'; // 'R' = viewer-left (-X), 'L' = viewer-right (+X)
  hipX: number;
  hipY: number;
  thighLen: number;
  shinToAnkleLen: number;
  rootDx: number;
  rootDy: number;
  bodySx: number;
  bodySy: number;
  /** Desired world-relative foot X offset from neutral hipX (default 0 = straight planted!). */
  stanceSpreadX?: number;
  /** Foot lift above ground (0 = planted on floor, > 0 = lifted in air). */
  footLiftY?: number;
  /** Ground ankle Y in unscaled neutral BodyRoot local space (typically `hipY + thighLen + shinToAnkleLen`). */
  neutralAnkleY: number;
}): { upperDeg: number; lowerDeg: number } {
  const isViewerLeft = params.side === 'R';
  const sx = Math.max(0.5, params.bodySx / 100);
  const sy = Math.max(0.5, params.bodySy / 100);

  // Target ankle in BodyRoot's scaled local coordinates so world ankle stays planted!
  const spread = params.stanceSpreadX ?? 0;
  const lift = params.footLiftY ?? 0;

  // World ankle target relative to neutral CX:
  const worldAnkleOffsetX = params.hipX + (isViewerLeft ? -spread : spread);
  // Convert world target back into BodyRoot's local space (undo rootDx/rootDy and bodySx/bodySy)
  const localTargetX = (worldAnkleOffsetX - params.rootDx * 0.35) / sx;
  const localTargetY = (params.neutralAnkleY - params.rootDy - lift) / sy;

  // Knees bow gently outward (`+1` for viewer-left knee going outward `-X`, `-1` for viewer-right knee going outward `+X`)
  const bendDir: 1 | -1 = isViewerLeft ? 1 : -1;
  const res = solveTwoBoneIK(
    { x: params.hipX, y: params.hipY },
    { x: localTargetX, y: localTargetY },
    params.thighLen,
    params.shinToAnkleLen,
    bendDir,
  );
  return { upperDeg: res.upperDeg, lowerDeg: res.lowerDeg };
}

/* ── 2.5D Fake-3D Spherical Head Turn Parallax ─────────────────────────── */

export interface HeadTurn25DTransform {
  /** Horizontal shift of eyes, brows, nose, mouth, cheeks & glasses (`px`). */
  faceDx: number;
  /** Subtle vertical spherical arc drop on turn extremes (`px`). */
  faceDy: number;
  /** Subtle horizontal cosine foreshortening of the face rig (`%`, 86..100). */
  faceSx: number;
  /** Front hair crown shift (`px`, tracks face at 55% for volumetric depth). */
  hairFrontDx: number;
  /** Back hair / top-bun / headphone band counter-parallax shift (`px`, moves opposite!). */
  backHairDx: number;
  /** Left ear / earcup horizontal shift & foreshortening scale (`%`). */
  leftEarDx: number;
  leftEarSx: number;
  /** Right ear / earcup horizontal shift & foreshortening scale (`%`). */
  rightEarDx: number;
  rightEarSx: number;
}

/**
 * Computes cohesive 2.5D fake-3D head parallax transforms from a normalized `turn ∈ [-1, 1]`
 * (`-1` = looking viewer-left, `0` = straight front, `+1` = looking viewer-right).
 */
export function computeHeadTurn25D(turn: number): HeadTurn25DTransform {
  const t = Math.max(-1, Math.min(1, turn));
  const absT = Math.abs(t);
  return {
    faceDx: Math.round(t * 7.8 * 100) / 100,
    faceDy: Math.round(absT * absT * 1.4 * 100) / 100,
    faceSx: Math.round((100 - absT * 11.5) * 100) / 100,
    hairFrontDx: Math.round(t * 4.2 * 100) / 100,
    backHairDx: Math.round(-t * 5.2 * 100) / 100,
    // Viewer-left ear comes forward & widens when turning right (`t > 0`), tucks behind when turning left (`t < 0`)
    leftEarDx: Math.round(t * 2.4 * 100) / 100,
    leftEarSx: Math.round((100 + t * 14) * 100) / 100,
    rightEarDx: Math.round(t * 2.4 * 100) / 100,
    rightEarSx: Math.round((100 - t * 14) * 100) / 100,
  };
}

/* ── Procedural Spring-Damper Secondary Physics Integrator ─────────────── */

export interface ScalarSample {
  t: number;
  s: number;
}

/**
 * Evaluates a piecewise-smooth scalar keyframe track at arbitrary frame `f`.
 */
function sampleSmoothTrack(kfs: readonly ScalarSample[], f: number): number {
  if (kfs.length === 0) return 0;
  if (f <= kfs[0].t) return kfs[0].s;
  const last = kfs[kfs.length - 1];
  if (f >= last.t) return last.s;

  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (f >= a.t && f <= b.t) {
      const span = Math.max(1e-6, b.t - a.t);
      const u = (f - a.t) / span;
      // Smoothstep interpolation matches Bodymovin's smooth ease closely
      const smooth = u * u * (3 - 2 * u);
      return a.s + (b.s - a.s) * smooth;
    }
  }
  return last.s;
}

export interface SpringSecondaryOptions {
  /** Total timeline frames (default 820). */
  totalFrames: number;
  /** Frame rate (default 60). */
  fps?: number;
  /** Spring stiffness (higher = snappier recovery, e.g. 160..280). */
  stiffness?: number;
  /** Damping coefficient (lower = bouncier overshoot, e.g. 10..18). */
  damping?: number;
  /** Velocity-to-impulse gain controlling how dramatically acceleration kicks the appendage. */
  impulseGain?: number;
  /** Clamp output magnitude to keep geometry clean. */
  maxAbs?: number;
  /** Sparse keyframe step interval (default 6 frames) to keep Skottie JSON compact. */
  sampleStep?: number;
  /** State boundary frames where the spring resets cleanly so looping states never drift! */
  stateBoundaries: ReadonlyArray<{ start: number; end: number; loop?: boolean }>;
}

/**
 * Procedurally simulates damped harmonic spring-oscillator secondary physics
 * (for hair buns, cheek tendrils, hoodie drawstrings, scarves) driven by any parent
 * motion track (e.g. `rootDy`, `torsoRot`, or `headRot`)!
 *
 * Guarantees exact loop continuity (`start === end`) on every looping state segment!
 */
export function simulateSpringSecondaryTrack(
  driverKFs: readonly ScalarSample[],
  opts: SpringSecondaryOptions,
): ScalarSample[] {
  const fps = opts.fps ?? 60;
  const dt = 1 / fps;
  const k = opts.stiffness ?? 210;
  const c = opts.damping ?? 13.5;
  const gain = opts.impulseGain ?? 0.36;
  const maxAbs = opts.maxAbs ?? 16;
  const step = Math.max(2, opts.sampleStep ?? 6);

  const out: ScalarSample[] = [];

  for (const seg of opts.stateBoundaries) {
    const segLen = seg.end - seg.start;
    if (segLen <= 0) continue;

    // Warm up 1 full cycle for looping segments so frame `start` already carries steady-state velocity!
    let x = 0;
    let v = 0;
    let prevDriver = sampleSmoothTrack(driverKFs, seg.start);
    let prevVel = 0;

    const runPass = (record: boolean) => {
      const recorded: ScalarSample[] = [];
      for (let f = seg.start; f <= seg.end; f++) {
        const curDriver = sampleSmoothTrack(driverKFs, f);
        const curVel = (curDriver - prevDriver) / dt;
        const accel = (curVel - prevVel) / dt;
        prevDriver = curDriver;
        prevVel = curVel;

        // Spring-damper ODE driven by inverse parent acceleration (inertial lag!)
        const target = Math.max(-maxAbs, Math.min(maxAbs, -accel * gain * 0.0045));
        const force = k * (target - x) - c * v;
        v += force * dt;
        x += v * dt;
        x = Math.max(-maxAbs, Math.min(maxAbs, x));

        const isEdge = f === seg.start || f === seg.end;
        if (record && (isEdge || (f - seg.start) % step === 0)) {
          recorded.push({ t: f, s: Math.round(x * 100) / 100 });
        }
      }
      return recorded;
    };

    if (seg.loop) {
      // Pre-roll 1 cycle so looping start & end match naturally
      runPass(false);
    }
    const segSamples = runPass(true);
    if (seg.loop && segSamples.length >= 2) {
      // Enforce exact loop seam parity (`end === start`)
      segSamples[segSamples.length - 1].s = segSamples[0].s;
    } else if (!seg.loop && segSamples.length >= 1) {
      // One-shot settles cleanly to 0 at end
      segSamples[segSamples.length - 1].s = 0;
    }

    for (const pt of segSamples) {
      // Avoid duplicate timestamp if previous segment ended on same frame
      if (out.length === 0 || out[out.length - 1].t < pt.t) {
        out.push(pt);
      }
    }
  }

  return out;
}

/** Utility: converts angle degrees to radians (exported for generators). */
export const degToRad = (d: number) => d * DEG2RAD;
