/**
 * myscots v3.0 Disney Ocular & Rive 2.5D Joystick Engine (`ocularEngine.ts`)
 *
 * Implements researched Duolingo Duo + Rive 2.5D Joystick + Disney Ocular principles:
 *   • Third-Eye Rule spacing (leaves room for 1 invisible eye between the 2 big ovals)
 *   • 2-Axis Look Up / Down / Left / Right 2.5D depth parallax:
 *       - Beak/Snout shifts +1.40x and pitches upward when looking UP
 *       - Eyes shift +1.00x with far-eye perspective foreshortening (`farEyeScaleX ~ 0.85`)
 *       - Top ear-tufts / crown / back hair shift -0.65x opposite parallax!
 *   • 16 Composable Eye Moods + saccadic lead darts + pupil dilation + Duchenne cheek lift!
 */

import { r2 } from '../bezierMath';

export type CreatureEyeMoodId =
  | 'blink_warm'
  | 'wide_joy'
  | 'happy_crescents'
  | 'starry_awe'
  | 'heart_eyes'
  | 'puppy_plead'
  | 'jaw_drop_shock'
  | 'laser_hype'
  | 'teary_cry'
  | 'shy_tiny'
  | 'diva_swoon'
  | 'smug_half_lid'
  | 'side_eye_sus'
  | 'sleepy_droop'
  | 'angry_glare'
  | 'wink_playful'
  | 'look_up'
  | 'look_down'
  | 'scan_ui'
  | 'shocked_pinpoint'
  | 'zen_closed';

export const CREATURE_EYE_MOOD_CATALOG: readonly { id: CreatureEyeMoodId; label: string }[] = [
  { id: 'wide_joy', label: 'Wide Joy' },
  { id: 'puppy_plead', label: 'UwU Glossy Plead' },
  { id: 'jaw_drop_shock', label: 'Extreme Jaw-Drop' },
  { id: 'laser_hype', label: 'Laser Flare Hype' },
  { id: 'starry_awe', label: '5-Point Gold Stars' },
  { id: 'heart_eyes', label: 'Sparkle Heart Pupils' },
  { id: 'teary_cry', label: 'Waterfall Kawaii Tears' },
  { id: 'shy_tiny', label: 'Tiny Bashful Eyes' },
  { id: 'diva_swoon', label: 'Diva Lash Swoon' },
  { id: 'smug_half_lid', label: 'Smug Cool Half-Lid' },
  { id: 'happy_crescents', label: 'Happy ^ ^' },
  { id: 'blink_warm', label: 'Warm Blink' },
  { id: 'side_eye_sus', label: 'Side-Eye Sus' },
  { id: 'sleepy_droop', label: 'Sleepy Droop' },
  { id: 'angry_glare', label: 'Angry Glare' },
  { id: 'wink_playful', label: 'Playful Wink' },
  { id: 'look_up', label: 'Look Up (2.5D)' },
  { id: 'look_down', label: 'Look Down' },
  { id: 'scan_ui', label: 'Scan UI L/R' },
  { id: 'shocked_pinpoint', label: 'Shocked Pinpoint' },
  { id: 'zen_closed', label: 'Zen Calm' },
];

export interface OcularFrameState {
  /** 2-Axis head look angles [-1..+1] (yaw: -1 left, +1 right; pitch: -1 UP, +1 DOWN) */
  yaw: number;
  pitch: number;
  /** Saccadic pupil gaze offset (leads head by 3 frames!) */
  gazeX: number;
  gazeY: number;
  /** 2.5D Depth Parallax Offsets */
  faceDx: number;
  faceDy: number;
  beakDx: number;
  beakDy: number;
  beakPitchDeg: number;
  backParallaxDx: number;
  backParallaxDy: number;
  /** Perspective Eye Foreshortening (far eye scales slightly narrower on 3/4 turn!) */
  eyeLScaleX: number;
  eyeRScaleX: number;
  eyeScaleY: number;
  /** Pupil dilation multiplier (0.55 shocked pinpoint .. 1.32 puppy plead / awe) */
  pupilScale: number;
  /** Top eyelid drop [0..1] (independent L/R for playful wink!) */
  lidTopL: number;
  lidTopR: number;
  /** Bottom Duchenne happy cheek-lid lift [0..0.65] */
  lidBotL: number;
  lidBotR: number;
  /** Asymmetric eyebrow lift & tilt */
  browLiftL: number;
  browLiftR: number;
  browTiltL: number;
  browTiltR: number;
  /** Special overlay flags (0..100 opacity) */
  starEyeOpa: number;
  heartEyeOpa: number;
  crescentEyeOpa: number;
  puppyEyeOpa: number;
  pinpointEyeOpa: number;
  laserEyeOpa: number;
  tearyEyeOpa: number;
  divaLashOpa: number;
  /** Extreme jaw-drop beak extension [0..1] */
  jawDropAmt: number;
  /** Blush cheek intensity [0..100] */
  blushOpa: number;
}

const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function evaluateOcularFrame(params: {
  t: number;
  cycleLen: number;
  mood: CreatureEyeMoodId;
  headRx: number;
  headRy: number;
  /** Optional externally driven locomotion gaze (e.g. facing direction during Walk A->B!) */
  baseYaw?: number;
  basePitch?: number;
  tempo?: number;
}): OcularFrameState {
  const { t, cycleLen, mood, headRx, headRy } = params;
  const tempo = params.tempo ?? 1.0;
  const localT = ((t % cycleLen) + cycleLen) % cycleLen;
  const u = localT / Math.max(1, cycleLen);

  // Natural rhythmic double-blink curve
  const blinkPulse = (centerF: number, dur = 8) => {
    const d = Math.abs(localT - centerF);
    if (d >= dur) return 0;
    const x = 1 - d / dur;
    return x * x * (3 - 2 * x);
  };
  const naturalBlink = Math.max(blinkPulse(56, 7), blinkPulse(112, 6));

  // Charming default slight 3/4 perspective turn (+0.16) like official Duo brand art!
  const defaultYaw = 0.16 + Math.sin(u * TAU * tempo) * 0.14;
  let yaw = params.baseYaw !== undefined && Math.abs(params.baseYaw) > 0.01 ? params.baseYaw : defaultYaw;
  let pitch = params.basePitch ?? Math.cos(u * TAU * tempo) * 0.06;
  // Saccade leads head turn by ~3 frames!
  const leadU = (((localT + 3) % cycleLen) + cycleLen) % cycleLen / Math.max(1, cycleLen);
  let gazeX = params.baseYaw !== undefined && Math.abs(params.baseYaw) > 0.01 ? params.baseYaw : (0.16 + Math.sin(leadU * TAU * tempo) * 0.28);
  let gazeY = params.basePitch ?? Math.cos(leadU * TAU * tempo) * 0.12;

  let lidTopL = naturalBlink;
  let lidTopR = naturalBlink;
  let lidBotL = 0.0;
  let lidBotR = 0.0;
  let browLiftL = 0;
  let browLiftR = 0;
  let browTiltL = 0;
  let browTiltR = 0;
  let pupilScale = 1.0;
  let starEyeOpa = 0;
  let heartEyeOpa = 0;
  let crescentEyeOpa = 0;
  let puppyEyeOpa = 0;
  let pinpointEyeOpa = 0;
  let laserEyeOpa = 0;
  let tearyEyeOpa = 0;
  let divaLashOpa = 0;
  let jawDropAmt = 0;
  let blushOpa = 0;
  let eyeScaleMult = 1.0;

  switch (mood) {
    case 'wide_joy':
      lidTopL = naturalBlink * 0.85;
      lidTopR = naturalBlink * 0.85;
      lidBotL = 0;
      lidBotR = 0;
      browLiftL = 2.4;
      browLiftR = 2.4;
      pupilScale = 1.08;
      break;
    case 'happy_crescents':
      crescentEyeOpa = 100;
      browLiftL = 2.4;
      browLiftR = 2.4;
      break;
    case 'starry_awe':
      pitch = -0.32;
      gazeY = -0.45;
      pupilScale = 1.24;
      browLiftL = 3.2;
      browLiftR = 3.2;
      starEyeOpa = 100;
      lidTopL = 0;
      lidTopR = 0;
      break;
    case 'heart_eyes':
      browLiftL = 2.2;
      browLiftR = 2.2;
      lidBotL = 0.25;
      lidBotR = 0.25;
      heartEyeOpa = 100;
      lidTopL = 0;
      lidTopR = 0;
      break;
    case 'side_eye_sus':
      yaw = -0.38;
      gazeX = 0.92;
      gazeY = -0.05;
      lidTopL = Math.max(0.42, naturalBlink);
      lidTopR = Math.max(0.28, naturalBlink);
      browLiftL = -1.6;
      browLiftR = 2.4;
      browTiltL = 9;
      browTiltR = -6;
      break;
    case 'sleepy_droop':
      pitch = 0.28 + Math.sin(u * TAU) * 0.12;
      lidTopL = 0.68 + Math.sin(u * TAU) * 0.16;
      lidTopR = 0.68 + Math.sin(u * TAU) * 0.16;
      browLiftL = -1.2;
      browLiftR = -1.2;
      browTiltL = -8;
      browTiltR = 8;
      break;
    case 'angry_glare':
      pitch = 0.18;
      lidTopL = 0.32;
      lidTopR = 0.32;
      lidBotL = 0.24;
      lidBotR = 0.24;
      browLiftL = -2.8;
      browLiftR = -2.8;
      browTiltL = 16;
      browTiltR = -16;
      pupilScale = 0.84;
      break;
    case 'wink_playful': {
      const wink = Math.sin(u * TAU) > -0.25 ? 1 : 0;
      lidTopR = wink ? 0.96 : naturalBlink;
      lidBotR = wink ? 0.42 : 0.12;
      lidBotL = 0.26;
      browLiftL = 2.4;
      browLiftR = wink ? -1.0 : 1.5;
      yaw = 0.18;
      break;
    }
    case 'look_up': {
      // Authentic Duo-style Look UP! Eyes + beak pitch strongly skyward while crown tufts drop!
      const up = 0.72 + Math.sin(u * TAU) * 0.22;
      pitch = -up;
      gazeY = -0.95;
      yaw = Math.sin(u * TAU * 0.5) * 0.28;
      gazeX = Math.sin(leadU * TAU * 0.5) * 0.45;
      browLiftL = 3.4 * up;
      browLiftR = 3.4 * up;
      pupilScale = 1.12;
      break;
    }
    case 'look_down': {
      const dn = 0.68 + Math.sin(u * TAU) * 0.18;
      pitch = dn;
      gazeY = 0.85;
      lidTopL = Math.max(0.24, naturalBlink);
      lidTopR = Math.max(0.24, naturalBlink);
      break;
    }
    case 'scan_ui': {
      // Rapid crisp saccadic left-right UI reading scan!
      const sweep = Math.sin(u * TAU * 2);
      const leadSweep = Math.sin(leadU * TAU * 2);
      yaw = sweep * 0.58;
      gazeX = clamp(leadSweep * 1.1, -1, 1);
      pitch = -0.15 + Math.cos(u * TAU * 2) * 0.12;
      gazeY = pitch;
      break;
    }
    case 'shocked_pinpoint':
      pupilScale = 0.48;
      pinpointEyeOpa = 100;
      lidTopL = 0;
      lidTopR = 0;
      lidBotL = 0;
      lidBotR = 0;
      browLiftL = 4.6;
      browLiftR = 4.6;
      pitch = -0.14;
      break;
    case 'jaw_drop_shock':
      // Viral Tex Avery Extreme Jaw-Drop! Huge white eyes + tiny pinpoint dots + 44px jaw drop!
      pupilScale = 0.42;
      pinpointEyeOpa = 100;
      jawDropAmt = 0.88 + Math.sin(u * TAU * 4) * 0.12;
      lidTopL = 0;
      lidTopR = 0;
      lidBotL = 0;
      lidBotR = 0;
      pitch = -0.18;
      yaw = -0.10;
      break;
    case 'laser_hype':
      // Viral Glowing White Lens-Flare Hype Eyes bursting past the eyelids!
      laserEyeOpa = 100;
      lidTopL = 0;
      lidTopR = 0;
      lidBotL = 0;
      lidBotR = 0;
      pitch = -0.12;
      yaw = 0;
      break;
    case 'teary_cry':
      // Viral Kawaii Waterfall Tears! Glossy pleading eyes + shimmering aqua teardrops!
      puppyEyeOpa = 100;
      tearyEyeOpa = 100;
      blushOpa = 85;
      lidTopL = 0;
      lidTopR = 0;
      lidBotL = 0;
      lidBotR = 0;
      pitch = -0.16;
      break;
    case 'shy_tiny':
      // Viral Tiny Bashful Eyes! Cute mini 0.56x eyes + rosy blush!
      eyeScaleMult = 0.56;
      blushOpa = 92;
      lidTopL = naturalBlink * 0.6;
      lidTopR = naturalBlink * 0.6;
      yaw = 0.08;
      break;
    case 'diva_swoon':
      // Viral Diva Lash Swoon! Eyes rolled high up + thick dramatic curved eyelashes + blush!
      divaLashOpa = 100;
      blushOpa = 90;
      pitch = -0.42;
      gazeY = -0.92;
      lidTopL = 0.28;
      lidTopR = 0.28;
      lidBotL = 0.16;
      lidBotR = 0.16;
      yaw = 0.22;
      break;
    case 'smug_half_lid':
      lidTopL = Math.max(0.46, naturalBlink);
      lidTopR = Math.max(0.46, naturalBlink);
      browLiftL = -0.6;
      browLiftR = 1.8;
      browTiltR = -8;
      yaw = -0.18;
      break;
    case 'puppy_plead':
      // Viral UwU Glossy Plead! Huge dark glossy pupils + 3 white sparkle dots + pink cheek blush!
      puppyEyeOpa = 100;
      blushOpa = 90;
      pitch = -0.16;
      gazeY = -0.25;
      pupilScale = 1.32;
      lidTopL = 0;
      lidTopR = 0;
      lidBotL = 0;
      lidBotR = 0;
      break;
    case 'zen_closed':
      crescentEyeOpa = 100;
      browLiftL = 0.8;
      browLiftR = 0.8;
      break;
    default:
      break;
  }

  yaw = clamp(yaw, -1, 1);
  pitch = clamp(pitch, -1, 1);

  // Rive 2.5D Joystick Depth Parallax Calculations
  const faceDx = r2(yaw * headRx * 0.26);
  const faceDy = r2(pitch * headRy * 0.24);
  const beakDx = r2(yaw * headRx * 0.36);
  const beakDy = r2(pitch * headRy * 0.34);
  const beakPitchDeg = r2(pitch * 14);
  const backParallaxDx = r2(-yaw * headRx * 0.18);
  const backParallaxDy = r2(-pitch * headRy * 0.16);

  // Far-eye perspective foreshortening on 3/4 turn!
  const eyeLScaleX = r2((100 - Math.max(0, -yaw) * 16 - Math.abs(yaw) * 4) * eyeScaleMult);
  const eyeRScaleX = r2((100 - Math.max(0, yaw) * 16 - Math.abs(yaw) * 4) * eyeScaleMult);
  const eyeScaleY = r2((100 - Math.abs(pitch) * 10) * eyeScaleMult);

  return {
    yaw: r2(yaw),
    pitch: r2(pitch),
    gazeX: r2(clamp(gazeX, -1, 1)),
    gazeY: r2(clamp(gazeY, -1, 1)),
    faceDx,
    faceDy,
    beakDx,
    beakDy,
    beakPitchDeg,
    backParallaxDx,
    backParallaxDy,
    eyeLScaleX,
    eyeRScaleX,
    eyeScaleY,
    pupilScale: r2(pupilScale),
    lidTopL: r2(clamp(lidTopL, 0, 1)),
    lidTopR: r2(clamp(lidTopR, 0, 1)),
    lidBotL: r2(clamp(lidBotL, 0, 0.65)),
    lidBotR: r2(clamp(lidBotR, 0, 0.65)),
    browLiftL: r2(browLiftL),
    browLiftR: r2(browLiftR),
    browTiltL: r2(browTiltL),
    browTiltR: r2(browTiltR),
    starEyeOpa,
    heartEyeOpa,
    crescentEyeOpa,
    puppyEyeOpa,
    pinpointEyeOpa,
    laserEyeOpa,
    tearyEyeOpa,
    divaLashOpa,
    jawDropAmt: r2(jawDropAmt),
    blushOpa: r2(blushOpa || (heartEyeOpa > 50 ? 85 : 0)),
  };
}
