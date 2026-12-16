/**
 * myscots v3.1 Flagship Biomechanical Brand Mascots (`sampleCreaturesV3.ts`)
 *
 * 4 Unified-Silhouette Flagship Species built on Duolingo Feather-Geometry & Pixar Shape Language:
 *   1. Ollie the Plump Owl    (`owl_avian`      — Official Shield Body + Giant Capsule Eyes + Beak-is-Mouth + Flush Flipper Wings)
 *   2. Fenn the Chubby Fox    (`fox_tailed`     — Unified Pear-Fox + M-Wave Cream Mask + Oversized 4-Bone Spring Tail)
 *   3. Bumbo the Baby Elephant (`elephant_trunk` — Grounded Bell Weight + Heart-Scalloped Ears + Seamless 5-Bone Trunk)
 *   4. Avo the Kawaii Avocado (`avocado_ocular` — Bold Graphic Pear + Tactile Wooden Pit + Zero-Arm Disney Ocular)
 */

import type { CreatureMascotV3Spec } from './creatureCompiler';

export const FLAGSHIP_CREATURES_V3: readonly CreatureMascotV3Spec[] = [
  {
    id: 'creature_ollie_owl',
    name: 'Ollie the Plump Owl',
    role: 'Figure-8 Wings · 2.5D Look-Up Beak',
    species: 'owl_avian',
    artUniverse: 'popblock_studio',
    primaryHex: '#58CC02',
    secondaryHex: '#89E219',
    accentHex: '#FFC800',
    eyeIrisHex: '#2563EB',
    cheekHex: '#FF8599',
    eyeMood: 'wide_joy',
    mouthMood: 'auto',
    wingAction: 'wave_hi',
    bodyPhysics: 'happy_bounce',
    locomotion: 'in_place',
    motionDna: { weight: 0.45, elasticity: 0.72, tempo: 1.0 },
    glasses: 'none',
    showSparkles: true,
  },
  {
    id: 'creature_fenn_fox',
    name: 'Fenn the Chubby Fox',
    role: '4-Bone Spring Tail · Perking Ears',
    species: 'fox_tailed',
    artUniverse: 'popblock_studio',
    primaryHex: '#F26B2B',
    secondaryHex: '#FFF4E0',
    accentHex: '#3A2322',
    eyeIrisHex: '#18A878',
    cheekHex: '#FF9285',
    eyeMood: 'blink_warm',
    mouthMood: 'auto',
    wingAction: 'wave_hi',
    bodyPhysics: 'squash_breathe',
    locomotion: 'in_place',
    motionDna: { weight: 0.40, elasticity: 0.78, tempo: 1.1 },
    glasses: 'none',
    showSparkles: true,
  },
  {
    id: 'creature_bumbo_elephant',
    name: 'Bumbo the Baby Elephant',
    role: '5-Bone Trumpet Trunk · Flapping Ears',
    species: 'elephant_trunk',
    artUniverse: 'popblock_studio',
    primaryHex: '#6F9BFF',
    secondaryHex: '#DCE8FF',
    accentHex: '#FFAEC4',
    eyeIrisHex: '#2D3A6E',
    cheekHex: '#FF8AA8',
    eyeMood: 'wide_joy',
    mouthMood: 'auto',
    wingAction: 'double_flap_cheer',
    bodyPhysics: 'happy_bounce',
    locomotion: 'in_place',
    motionDna: { weight: 0.88, elasticity: 0.58, tempo: 0.88 },
    glasses: 'none',
    showSparkles: true,
  },
  {
    id: 'creature_avo_avocado',
    name: 'Avo the Kawaii Avocado',
    role: 'Zero-Arm Ocular · Bouncing Pit Belly',
    species: 'avocado_ocular',
    artUniverse: 'popblock_studio',
    primaryHex: '#267347',
    secondaryHex: '#C5EB5C',
    accentHex: '#7E4627',
    eyeIrisHex: '#267347',
    cheekHex: '#FF858D',
    eyeMood: 'wide_joy',
    mouthMood: 'happy_open',
    wingAction: 'idle_breathe',
    bodyPhysics: 'jelly_jiggle',
    locomotion: 'in_place',
    motionDna: { weight: 0.35, elasticity: 0.92, tempo: 1.05 },
    glasses: 'none',
    showSparkles: true,
  },
];
