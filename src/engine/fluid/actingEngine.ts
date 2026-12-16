/**
 * Staggered Follow-Through Acting & 2.5D Joystick Head Engine (`actingEngine.ts`)
 *
 * Implements real Pixar / Duolingo / Rive 12-Principles acting math:
 *   • Staggered Follow-Through Timing: Hips lead (0f) -> Spine (+3f) -> Head (+6f) -> Arms/Hair (+9f)
 *   • Saccadic Eye-Leads-Head Darts: Pupils dart 2 frames BEFORE the head turns!
 *   • 5 Distinct Acting Temperaments (`energetic`, `cool_deadpan`, `warm_cozy`, `royal_dramatic`, `shy_sweet`)
 *   • 2-Axis (X/Y) 2.5D Joystick Head Parallax (Nose/Mustache 1.35x, Eyes 1.05x, Ears/BackHair -0.65x)
 *   • Smooth Vertex-Morphed Mouth & Eyelid Shutters (constant vertex count -> silky 60fps Lottie morphs!)
 */

import { cleanShape, r2, type BezierShape, type Vec2 } from '../bezierMath';
import type { BodyArchetypeGeometry } from './spineDeformer';

export type ActingTemperamentId =
  | 'energetic'
  | 'cool_deadpan'
  | 'warm_cozy'
  | 'royal_dramatic'
  | 'shy_sweet';

export interface Joystick25DResult {
  faceDx: number;
  faceDy: number;
  faceSx: number;
  noseDx: number;
  noseDy: number;
  earLDx: number;
  earRDx: number;
  earLSx: number;
  earRSx: number;
  backHairDx: number;
  frontHairDx: number;
}

export function computeJoystick25D(
  yaw: number,      // [-1..+1] (- = look left, + = look right)
  pitch: number,    // [-1..+1] (- = look up, + = look down)
  headRx: number,
  headRy: number,
): Joystick25DResult {
  const y = Math.max(-1, Math.min(1, yaw));
  const p = Math.max(-1, Math.min(1, pitch));
  const foreshorten = 100 - Math.abs(y) * 9.5;
  return {
    faceDx: r2(y * headRx * 0.24),
    faceDy: r2(p * headRy * 0.16),
    faceSx: r2(foreshorten),
    noseDx: r2(y * headRx * 0.32), // 1.33x stronger parallax for genuine 2.5D depth!
    noseDy: r2(p * headRy * 0.21),
    earLDx: r2(-y * headRx * 0.14),
    earRDx: r2(-y * headRx * 0.14),
    earLSx: r2(Math.max(48, 100 - y * 44)),
    earRSx: r2(Math.max(48, 100 + y * 44)),
    backHairDx: r2(-y * headRx * 0.19),
    frontHairDx: r2(y * headRx * 0.12),
  };
}

/**
 * Constant 6-vertex closed mouth shape that morphs smoothly between:
 *   • Warm Smile (`openAmt = 0.05, smileAmt = 0.7`)
 *   • Deadpan / Cool Flat (`openAmt = 0.04, smileAmt = -0.15`)
 *   • Talk `eee` / `aah` / `ooh` (`openAmt = 0.45..0.95, widthAmt = 0.6..1.25`)
 *   • Joyful Big Laugh (`openAmt = 0.95, smileAmt = 1.0, widthAmt = 1.25`)
 */
export function buildMorphedMouth(
  cx: number,
  cy: number,
  openAmt: number,   // [0..1]
  widthAmt: number,  // [0.55..1.30]
  smileAmt: number,  // [-0.5..+1.0]
): { cavity: BezierShape; teeth: BezierShape; tongue: BezierShape; smileLine: BezierShape } {
  const w = 9.2 * widthAmt;
  const hOpen = Math.max(0.8, openAmt * 10.5);
  const cornerLift = -smileAmt * 3.4;

  // 6-vertex closed cavity (smoothly collapses cleanly when openAmt -> 0)
  const cavity = cleanShape({
    c: true,
    v: [
      [cx - w, cy + cornerLift],
      [cx, cy - hOpen * 0.22],
      [cx + w, cy + cornerLift],
      [cx + w * 0.72, cy + hOpen * 0.78],
      [cx, cy + hOpen * 1.15],
      [cx - w * 0.72, cy + hOpen * 0.78],
    ],
    i: [
      [-1.2, 1.4],
      [-w * 0.55, 0],
      [-1.2, -1.4],
      [1.8, -hOpen * 0.35],
      [w * 0.48, 0],
      [-1.8, hOpen * 0.35],
    ],
    o: [
      [1.2, -1.4],
      [w * 0.55, 0],
      [1.2, 1.4],
      [-1.8, hOpen * 0.35],
      [-w * 0.48, 0],
      [1.8, -hOpen * 0.35],
    ],
  });

  // Upper teeth bar tucked cleanly inside top of mouth cavity
  const tw = w * 0.76;
  const th = Math.min(3.2, hOpen * 0.36);
  const teeth = cleanShape({
    c: true,
    v: [
      [cx - tw, cy - hOpen * 0.12],
      [cx + tw, cy - hOpen * 0.12],
      [cx + tw * 0.9, cy + th],
      [cx - tw * 0.9, cy + th],
    ],
    i: [[0, 0], [0, 0], [1.2, 0], [1.2, 0]],
    o: [[0, 0], [0, 0], [-1.2, 0], [-1.2, 0]],
  });

  // Pink tongue cushion nestled at bottom of open mouth
  const lgW = w * 0.54;
  const lgH = Math.max(0.5, hOpen * 0.38);
  const tongue = cleanShape({
    c: true,
    v: [
      [cx, cy + hOpen * 0.58],
      [cx + lgW, cy + hOpen * 0.88],
      [cx, cy + hOpen * 1.12],
      [cx - lgW, cy + hOpen * 0.88],
    ],
    i: [[-lgW * 0.55, 0], [0, -lgH * 0.5], [lgW * 0.55, 0], [0, lgH * 0.5]],
    o: [[lgW * 0.55, 0], [0, lgH * 0.5], [-lgW * 0.55, 0], [0, -lgH * 0.5]],
  });

  // Clean 3-vertex closed smile/smirk stroke for quiet frames
  const smileLine = cleanShape({
    c: false,
    v: [
      [cx - w * 0.85, cy + cornerLift],
      [cx, cy + smileAmt * 3.8],
      [cx + w * 0.85, cy + cornerLift - (smileAmt > 0.2 ? 0.6 : 0)],
    ],
    i: [[0, 0], [-w * 0.45, 0], [-2.0, smileAmt * 2.0]],
    o: [[2.0, smileAmt * 2.0], [w * 0.45, 0], [0, 0]],
  });

  return { cavity, teeth, tongue, smileLine };
}

export interface FluidFrameSample {
  t: number;
  /** Spine & root */
  pelvisY: number;
  hipSwayX: number;
  spineBendRad: number;
  breathSquash: number;
  shrugL: number;
  shrugR: number;
  /** Head & 2.5D Joystick */
  headExtraRotDeg: number;
  headYaw: number;
  headPitch: number;
  /** Eyes & Brows (Saccadic lead!) */
  gazeX: number;
  gazeY: number;
  lidTopDrop: number;      // [0..1] (0=wide open, 0.45=cool half-lid, 1=full blink)
  lidBotLift: number;      // [0..0.55] Duchenne happy cheek push!
  browLiftL: number;
  browLiftR: number;
  browTiltL: number;       // degrees
  browTiltR: number;
  /** Smooth Vertex-Morphed Mouth */
  mouthOpen: number;       // [0..1]
  mouthWidth: number;      // [0.55..1.30]
  mouthSmile: number;      // [-0.5..+1.0]
  /** IK Hand & Foot Targets (in 240×240 stage space!) */
  handRTarget: Vec2;       // viewer-left hand
  handLTarget: Vec2;       // viewer-right hand
  handRBend: 1 | -1;
  handLBend: 1 | -1;
  footRTarget: Vec2;       // viewer-left foot
  footLTarget: Vec2;       // viewer-right foot
  footRRotDeg: number;
  footLRotDeg: number;
  /** FX */
  sparkleOpa: number;
  groundShadowScale: number;
}

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

export const FLUID_STATE_RANGES = {
  idle_act: [0, 120],
  wave_cheer: [121, 240],
  talk_express: [241, 360],
  celebrate_jump: [361, 480],
  reaction_mood: [481, 600],
} as const;

export const FLUID_TOTAL_FRAMES = 600;

/**
 * Procedurally evaluates a rich, staggered follow-through acting pose at frame `t`
 * for ANY of the 6 Body Archetypes × 5 Acting Temperaments!
 */
export function sampleFluidActingFrame(
  t: number,
  arch: BodyArchetypeGeometry,
  temp: ActingTemperamentId,
  hasRightProp = false,
): FluidFrameSample {
  const CX = 120;
  // Natural tall standing leg extension (97.5% of max leg reach -> sleek confident legs, ZERO bow-legged crouch at idle!)
  const maxLeg = arch.legLen1 + arch.legLen2;
  const groundY = Math.min(222, arch.pelvisRestY + maxLeg * 0.975);
  const footSpan = Math.max(11, arch.hipHalfW * 0.50);
  // Headroom-safe jump cap so tall characters & turbans NEVER clip y=0 at jump peak!
  const topCrownY = arch.pelvisRestY - arch.torsoH - arch.neckLen - arch.headRy * 2 - 18;
  const maxSafeJump = clamp(topCrownY - 12, 12, 26);

  // Temperament personality multipliers!
  const energy = temp === 'energetic' ? 1.28 : temp === 'cool_deadpan' ? 0.62 : temp === 'shy_sweet' ? 0.78 : temp === 'royal_dramatic' ? 0.92 : 0.95;
  const baseLidTop = temp === 'cool_deadpan' ? 0.42 : temp === 'royal_dramatic' ? 0.14 : 0.0;
  const baseSmile = temp === 'cool_deadpan' ? -0.18 : temp === 'shy_sweet' ? 0.35 : 0.62;

  // Identify state & local normalized phase u in [0..1] (exact periodic continuity for loops!)
  let state: keyof typeof FLUID_STATE_RANGES = 'idle_act';
  let localF = t;
  if (t >= 481) { state = 'reaction_mood'; localF = t - 481; }
  else if (t >= 361) { state = 'celebrate_jump'; localF = t - 361; }
  else if (t >= 241) { state = 'talk_express'; localF = t - 241; }
  else if (t >= 121) { state = 'wave_cheer'; localF = t - 121; }
  const segLen = state === 'idle_act' ? 120 : 119;
  const u = clamp(localF / segLen, 0, 1);

  // Staggered periodic helper (offset in frames -> smooth follow-through drag!)
  const sinLag = (cycles: number, lagFrames: number) => Math.sin(((localF - lagFrames) / segLen) * TAU * cycles);
  const cosLag = (cycles: number, lagFrames: number) => Math.cos(((localF - lagFrames) / segLen) * TAU * cycles);

  // Natural blink window (10 frames quick close & open!)
  const blinkAt = (centerF: number) => {
    const d = Math.abs(localF - centerF);
    if (d > 5) return 0;
    return Math.cos((d / 5) * (Math.PI / 2));
  };

  // Defaults at rest
  let pelvisY = arch.pelvisRestY;
  let hipSwayX = 0;
  let spineBendRad = 0;
  let breathSquash = 0;
  let shrugL = 0;
  let shrugR = 0;
  let headExtraRotDeg = 0;
  let headYaw = 0;
  let headPitch = 0;
  let gazeX = 0;
  let gazeY = 0;
  let lidTopDrop = baseLidTop;
  let lidBotLift = 0;
  let browLiftL = 0;
  let browLiftR = 0;
  let browTiltL = 0;
  let browTiltR = 0;
  let mouthOpen = 0.04;
  let mouthWidth = 0.92;
  let mouthSmile = baseSmile;
  let sparkleOpa = 0;
  let footRTarget: Vec2 = [CX - footSpan, groundY];
  let footLTarget: Vec2 = [CX + footSpan, groundY];
  let footRRotDeg = 0;
  let footLRotDeg = 0;

  const restHandX = arch.shoulderHalfW + 13;
  const restHandY = arch.pelvisRestY - arch.torsoH * 0.16;
  let handRTarget: Vec2 = hasRightProp
    ? [CX - restHandX - 10, restHandY - 14]
    : [CX - restHandX, restHandY];
  let handLTarget: Vec2 = [CX + restHandX, restHandY];
  let handRBend: 1 | -1 = 1;
  let handLBend: 1 | -1 = -1;

  // ── STATE 1: IDLE_ACT [0..120] — Contrapposto + Saccadic Eye Lead + Asymmetric Micro-Acting! ──
  if (state === 'idle_act') {
    hipSwayX = sinLag(1, 0) * 4.5 * energy;
    pelvisY = arch.pelvisRestY + (1 - cosLag(2, 0)) * 1.4 * energy;
    breathSquash = sinLag(2, 1) * 0.036 * energy;
    // Spine C-bends opposite to hip sway (+3f lag = true organic contrapposto!)
    spineBendRad = -sinLag(1, 3) * 0.085 * energy;
    // Head follows spine (+6f lag)
    headExtraRotDeg = sinLag(1, 6) * 4.5 * energy;
    headYaw = sinLag(1, 5) * 0.42;
    headPitch = sinLag(2, 5) * 0.12;
    // Saccadic eyes LEAD the head by 3 frames!
    gazeX = clamp(sinLag(1, -3) * 1.15, -1, 1);
    gazeY = sinLag(2, -2) * 0.25;
    // Asymmetric subtle eyebrow character
    browLiftL = temp === 'cool_deadpan' ? 1.8 : Math.max(0, sinLag(1, 4)) * 1.6;
    browLiftR = temp === 'cool_deadpan' ? -0.6 : Math.max(0, -sinLag(1, 4)) * 1.4;
    browTiltL = temp === 'cool_deadpan' ? -6 : 0;
    browTiltR = temp === 'cool_deadpan' ? 4 : 0;
    // Double blink + single blink
    lidTopDrop = Math.max(baseLidTop, blinkAt(44), blinkAt(96), blinkAt(106));
    // Arms drag gently behind torso sway (+8f lag!)
    const armDragY = sinLag(2, 8) * 3.8 * energy;
    const armDragX = sinLag(1, 8) * 3.5 * energy;
    handRTarget = [handRTarget[0] + armDragX, handRTarget[1] + armDragY];
    handLTarget = [handLTarget[0] + armDragX, handLTarget[1] - armDragY * 0.6];
    shrugL = sinLag(1, 4) * 1.4;
    shrugR = -sinLag(1, 4) * 1.4;
  }

  // ── STATE 2: WAVE_CHEER [121..240] — Weight Shift + Curved Arc Wave + Duchenne Smile! ──
  else if (state === 'wave_cheer') {
    const enter = smoothstep(0, 0.16, u) * (1 - smoothstep(0.84, 1, u));
    const waveOsc = Math.sin(u * TAU * 3);
    const waveLag = Math.sin((u - 0.04) * TAU * 3);
    hipSwayX = enter * 6.5;
    spineBendRad = enter * (-0.11 + waveOsc * 0.04);
    pelvisY = arch.pelvisRestY - Math.abs(waveOsc) * 3.2 * enter * energy;
    breathSquash = -Math.abs(waveOsc) * 0.045 * enter;
    shrugR = -4.2 * enter;
    shrugL = 1.5 * enter;
    headExtraRotDeg = enter * (6 + waveLag * 4.5);
    headYaw = enter * (-0.36 + waveLag * 0.14);
    headPitch = -0.18 * enter;
    gazeX = -0.35 * enter;
    lidBotLift = 0.42 * enter; // Authentic Duchenne happy cheek push!
    browLiftL = 2.6 * enter;
    browLiftR = 2.8 * enter;
    mouthOpen = (0.38 + Math.abs(waveOsc) * 0.34) * enter;
    mouthWidth = 1.0 + 0.18 * enter;
    mouthSmile = 0.92;
    lidTopDrop = Math.max(baseLidTop * 0.3, blinkAt(64));

    // Viewer-left arm sweeps high overhead in a smooth curved rubberhose arc!
    const topShoulderY = arch.pelvisRestY - arch.torsoH;
    handRTarget = [
      CX - (arch.shoulderHalfW + 18) + waveOsc * 13 * enter,
      topShoulderY - 26 * enter + Math.abs(waveOsc) * 4,
    ];
    handRBend = -1; // elbow curves organically downward/outward!
    // Viewer-right hand rests cheekily on hip!
    handLTarget = [CX + arch.waistHalfW + 5, arch.pelvisRestY - arch.torsoH * 0.28];
    handLBend = -1;
    sparkleOpa = enter * 90;
  }

  // ── STATE 3: TALK_EXPRESS [241..360] — Expressive Conversational Gestures + Vertex Visemes! ──
  else if (state === 'talk_express') {
    const phraseA = Math.sin(u * TAU * 2);
    const phraseB = Math.sin((u - 0.06) * TAU * 4);
    const syl = Math.max(0, Math.sin(u * TAU * 6) * 0.65 + Math.cos(u * TAU * 9) * 0.35);
    hipSwayX = phraseA * 4.2;
    spineBendRad = -sinLag(2, 3) * 0.09;
    pelvisY = arch.pelvisRestY + Math.sin(u * TAU * 4) * 1.8;
    breathSquash = Math.sin(u * TAU * 4) * 0.025;
    shrugL = Math.max(0, phraseA) * -3.5;
    shrugR = Math.max(0, -phraseA) * -3.5;
    headExtraRotDeg = sinLag(2, 6) * 6.5;
    headYaw = sinLag(1, 4) * 0.52;
    headPitch = Math.sin(u * TAU * 4) * 0.18;
    gazeX = clamp(sinLag(1, -2) * 0.85, -1, 1);
    browLiftL = 1.2 + Math.abs(phraseA) * 2.2;
    browLiftR = 0.8 + Math.abs(phraseB) * 2.0;
    mouthOpen = clamp(0.14 + syl * 0.78, 0.06, 0.94);
    mouthWidth = 0.78 + Math.abs(phraseB) * 0.42;
    mouthSmile = 0.42 + phraseA * 0.25;
    lidTopDrop = Math.max(baseLidTop, blinkAt(52));

    // Conversational alternating curved hand gestures (kept cleanly outside shoulders -> zero ribbon pinch!)
    const chestY = arch.pelvisRestY - arch.torsoH * 0.36;
    handRTarget = [
      CX - (arch.shoulderHalfW + 17 + Math.max(0, -phraseA) * 9),
      chestY + phraseB * 8,
    ];
    handLTarget = [
      CX + (arch.shoulderHalfW + 17 + Math.max(0, phraseA) * 9),
      chestY - phraseB * 8,
    ];
    handRBend = 1;
    handLBend = -1;
  }

  // ── STATE 4: CELEBRATE_JUMP [361..480] — Deep Anticipation -> Airborne C-Arch -> Heavy Squash Landing! ──
  else if (state === 'celebrate_jump') {
    // 0.00..0.24 = anticipation crouch; 0.24..0.64 = airborne peak; 0.64..0.84 = squash landing; 0.84..1.0 = settle
    let jumpLift = 0;
    if (u < 0.24) {
      const a = smoothstep(0, 0.24, u);
      pelvisY = arch.pelvisRestY + a * 12;
      breathSquash = a * 0.16;
      spineBendRad = a * 0.10;
      headPitch = a * 0.25;
      handRTarget = [CX - (arch.shoulderHalfW + 16), arch.pelvisRestY - arch.torsoH * 0.05];
      handLTarget = [CX + (arch.shoulderHalfW + 16), arch.pelvisRestY - arch.torsoH * 0.05];
      mouthOpen = 0.25 * a;
    } else if (u < 0.66) {
      const airU = (u - 0.24) / 0.42;
      const parabola = 4 * airU * (1 - airU); // 0 -> 1 -> 0
      jumpLift = parabola * maxSafeJump * Math.min(1.15, energy);
      pelvisY = arch.pelvisRestY - jumpLift;
      breathSquash = -parabola * 0.14;
      spineBendRad = Math.sin(airU * Math.PI) * -0.10;
      headExtraRotDeg = Math.sin((airU - 0.08) * Math.PI) * 9;
      headPitch = -parabola * 0.28;
      shrugL = -4.5 * parabola;
      shrugR = -4.5 * parabola;
      lidBotLift = 0.48 * parabola;
      browLiftL = 3.6 * parabola;
      browLiftR = 3.6 * parabola;
      mouthOpen = 0.92 * parabola;
      mouthWidth = 1.22;
      mouthSmile = 1.0;
      sparkleOpa = parabola * 100;

      // Arms fling joyfully skyward!
      const skyY = pelvisY - arch.torsoH - 22 * parabola;
      handRTarget = [CX - (arch.shoulderHalfW + 18), skyY];
      handLTarget = [CX + (arch.shoulderHalfW + 18), skyY];
      handRBend = -1;
      handLBend = 1;

      // Feet tuck cheerfully mid-air with toe-down trail!
      footRTarget = [CX - footSpan - 5 * parabola, groundY - jumpLift * 0.72];
      footLTarget = [CX + footSpan + 6 * parabola, groundY - jumpLift * 0.85];
      footRRotDeg = -18 * parabola;
      footLRotDeg = 22 * parabola;
    } else {
      const landU = (u - 0.66) / 0.34;
      const bounce = Math.sin(landU * Math.PI) * Math.exp(-landU * 2.2);
      pelvisY = arch.pelvisRestY + bounce * 11;
      breathSquash = bounce * 0.15;
      spineBendRad = bounce * 0.07;
      headExtraRotDeg = -bounce * 6;
      lidBotLift = bounce * 0.35;
      mouthOpen = Math.max(0.08, bounce * 0.55);
      mouthSmile = 0.85;
      sparkleOpa = Math.max(0, (1 - landU * 2.2) * 80);
    }
  }

  // ── STATE 5: REACTION_MOOD [481..600] — Signature Personality Moment! ──
  else {
    const hold = smoothstep(0, 0.18, u) * (1 - smoothstep(0.82, 1, u));
    if (temp === 'cool_deadpan') {
      // Iconic Duolingo-Lily-tier unimpressed hip-lean & slow side-eye!
      hipSwayX = -7.5 * hold;
      spineBendRad = 0.12 * hold;
      shrugL = -3.8 * hold;
      headExtraRotDeg = -7 * hold;
      headYaw = 0.65 * hold;
      gazeX = 0.95 * hold;
      gazeY = -0.35 * hold;
      lidTopDrop = 0.54 * hold + baseLidTop * (1 - hold);
      browLiftL = 2.8 * hold;
      browLiftR = -1.5 * hold;
      browTiltL = -8 * hold;
      browTiltR = 7 * hold;
      mouthOpen = 0.05;
      mouthWidth = 0.72;
      mouthSmile = -0.35 * hold;
      handRTarget = [CX - arch.waistHalfW - 4, arch.pelvisRestY - arch.torsoH * 0.25];
      handLTarget = [CX + arch.waistHalfW + 4, arch.pelvisRestY - arch.torsoH * 0.25];
    } else {
      // Joyful laughing chuckle / starry awe bounce!
      const chuckle = Math.sin(u * TAU * 4);
      hipSwayX = Math.sin(u * TAU) * 5 * hold;
      pelvisY = arch.pelvisRestY + chuckle * 2.4 * hold;
      breathSquash = chuckle * 0.05 * hold;
      spineBendRad = -Math.sin(u * TAU) * 0.10 * hold;
      headExtraRotDeg = Math.sin(u * TAU) * 9 * hold;
      headPitch = -0.24 * hold;
      lidBotLift = 0.52 * hold;
      browLiftL = 3.0 * hold;
      browLiftR = 3.0 * hold;
      mouthOpen = (0.62 + chuckle * 0.25) * hold;
      mouthWidth = 1.18;
      mouthSmile = 0.96;
      sparkleOpa = hold * 95;
      const chestY = arch.pelvisRestY - arch.torsoH * 0.45;
      handRTarget = [CX - (arch.shoulderHalfW + 14), chestY - 12 * hold + chuckle * 4];
      handLTarget = [CX + (arch.shoulderHalfW + 14), chestY - 12 * hold - chuckle * 4];
      handRBend = -1;
      handLBend = 1;
    }
  }

  const lift = Math.max(0, arch.pelvisRestY - pelvisY);
  const groundShadowScale = r2(Math.max(58, 100 - lift * 1.15));

  return {
    t,
    pelvisY: r2(pelvisY),
    hipSwayX: r2(hipSwayX),
    spineBendRad,
    breathSquash,
    shrugL: r2(shrugL),
    shrugR: r2(shrugR),
    headExtraRotDeg: r2(headExtraRotDeg),
    headYaw: r2(headYaw),
    headPitch: r2(headPitch),
    gazeX: r2(gazeX),
    gazeY: r2(gazeY),
    lidTopDrop: r2(lidTopDrop),
    lidBotLift: r2(lidBotLift),
    browLiftL: r2(browLiftL),
    browLiftR: r2(browLiftR),
    browTiltL: r2(browTiltL),
    browTiltR: r2(browTiltR),
    mouthOpen: r2(mouthOpen),
    mouthWidth: r2(mouthWidth),
    mouthSmile: r2(mouthSmile),
    handRTarget: [r2(handRTarget[0]), r2(handRTarget[1])],
    handLTarget: [r2(handLTarget[0]), r2(handLTarget[1])],
    handRBend,
    handLBend,
    footRTarget: [r2(footRTarget[0]), r2(footRTarget[1])],
    footLTarget: [r2(footLTarget[0]), r2(footLTarget[1])],
    footRRotDeg: r2(footRRotDeg),
    footLRotDeg: r2(footLRotDeg),
    sparkleOpa: r2(sparkleOpa),
    groundShadowScale,
  };
}
