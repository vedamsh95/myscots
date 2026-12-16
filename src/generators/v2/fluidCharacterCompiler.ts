/**
 * myscots v2.0 Fluid Character Compiler (`fluidCharacterCompiler.ts`)
 *
 * Compiles ANY `MyscotV2Spec` into a 60fps, 240×240, 600-frame, 5-state Skottie-safe
 * Bodymovin 5.7.4 Lottie character featuring:
 *   • Continuous Curved Cubic-Bézier IK Arms & Legs (ZERO straight-stick robotic hinges!)
 *   • Vertex-Morphed C-Curve Spine Torso across 6 Diverse Body Archetypes
 *   • 2-Axis (X/Y) 2.5D Joystick Head Parallax (Nose/Mustache 1.35x, Eyes 1.05x, Ears/BackHair -0.65x)
 *   • Staggered Follow-Through Acting + Saccadic Eye-Leads-Head + Vertex-Morphed Mouths & Eyelids
 *   • 2 Original Flagship Art Universes: `popblock_studio` (0px zero-outline tactile geometric)
 *     and `storybook_editorial` (hue-matched OKLCH contours, tapered curved sleeves & tailored detail)
 */

import { deriveOklchRamp, hexToRgba, type RGBA } from '../../dna/oklchPalette';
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
import {
  buildMorphedMouth,
  computeJoystick25D,
  FLUID_STATE_RANGES,
  FLUID_TOTAL_FRAMES,
  sampleFluidActingFrame,
  type ActingTemperamentId,
} from '../../engine/fluid/actingEngine';
import { solveCurvedLimb } from '../../engine/fluid/curvedLimbSolver';
import {
  BODY_ARCHETYPE_V2_CATALOG,
  evaluateDeformedSpine,
  type BodyArchetypeV2Id,
} from '../../engine/fluid/spineDeformer';

export type ArtUniverseV2Id =
  | 'vinyl_pop'
  | 'bento_cut'
  | 'editorial_ink'
  | 'storybook_editorial'
  | 'popblock_studio';

export const ART_UNIVERSE_V2_CATALOG: readonly {
  id: ArtUniverseV2Id;
  name: string;
  tagline: string;
  badge: string;
}[] = [
  { id: 'vinyl_pop', name: 'Vinyl Pop', tagline: 'Sculpted 2.5D designer toy, dual-catchlight glossy eyes & soft specular sheen', badge: 'NEW • 2.5D Toy' },
  { id: 'bento_cut', name: 'Bento Cut', tagline: 'Tactile paper-cut geometric planes, bold block brows & tapered contrast cuffs', badge: 'NEW • Neo-Geo' },
  { id: 'editorial_ink', name: 'Editorial Ink', tagline: 'Warm espresso-plum indie ink, upper lash caps, cel shadows & cheek hatch marks', badge: 'NEW • Indie Ink' },
  { id: 'storybook_editorial', name: 'Storybook', tagline: 'Hue-matched tailored illustration with tapered ribbon limbs & storybook warmth', badge: 'Classic Fluid' },
  { id: 'popblock_studio', name: 'PopBlock', tagline: '0px zero-outline bright color-block geometric cast with chunky hair volumes', badge: 'Classic Geo' },
];

export type HairV2Id =
  | 'bald_gloss'
  | 'curly_cloud'
  | 'angular_waterfall'
  | 'fluffy_quiff'
  | 'top_bun'
  | 'turban'
  | 'knit_beanie'
  | 'side_part'
  | 'short_fade'
  | 'space_buns'
  | 'swoop_bob'
  | 'afro_puff'
  | 'chef_beret'
  | 'low_side_bun_flowers'
  | 'long_wavy'
  | 'braid_ribbon';

export type HeadShapeV2Id = 'auto' | 'round' | 'pear_cheek' | 'pill' | 'square_jaw' | 'heart' | 'teardrop';
export type EyeStyleV2Id = 'auto' | 'vinyl_gloss' | 'bento_iris' | 'editorial_spark' | 'pop_glass' | 'minimal_dot';
export type FacialHairV2Id = 'none' | 'handlebar_grand' | 'full_beard' | 'chevron_stache';
export type GlassesV2Id = 'none' | 'round' | 'square' | 'retro_shades';
export type ForeheadMarkV2Id = 'none' | 'tilak' | 'bindi_red' | 'bindi_gold';
export type EarringsV2Id = 'none' | 'gold_hoop_single' | 'jhumka_pair' | 'pearl_studs' | 'hoop_pair';
export type EyelashesV2Id = 'auto' | 'none' | 'winged_soft';
export type SleeveStyleV2Id = 'auto' | 'long' | 'short_bare' | 'sleeveless';

export type OutfitV2Id =
  | 'colorblock_tee'
  | 'coat_collar'
  | 'puffer_vest'
  | 'royal_kurta'
  | 'hoodie_zip'
  | 'apron_pocket'
  | 'varsity_stripe'
  | 'silk_saree'
  | 'pleated_dress'
  | 'lehenga_set'
  | 'blazer_tie'
  | 'denim_overalls';

export type ShoeV2Id =
  | 'pill_sneakers'
  | 'ballet_flats'
  | 'royal_mojari'
  | 'chunky_boots'
  | 'loafers_dress'
  | 'crocs_clogs';

export type PropV2Id = 'none' | 'royal_scepter' | 'coffee_cup' | 'star_wand' | 'vinyl_disc' | 'paint_brush';

export type BespokeAccentSlotV2 = 'head_front' | 'head_back' | 'torso' | 'right_hand';

export interface BespokeAccentV2 {
  name: string;
  slot: BespokeAccentSlotV2;
  fillHex: string;
  strokeHex?: string;
  strokeWidth?: number;
  noFill?: boolean;
  closed?: boolean;
  points: Array<[number, number]>;
  offsetX?: number;
  offsetY?: number;
  scale?: number;
  hidden?: boolean;
}

export interface MyscotV2Spec {
  id: string;
  name: string;
  role: string;
  artUniverse: ArtUniverseV2Id;
  bodyArchetype: BodyArchetypeV2Id;
  acting: ActingTemperamentId;
  skinHex: string;
  eyeIrisHex: string;
  eyelidHex?: string;       // e.g. purple eyeshadow or skin-matched lid!
  browHex?: string;         // independent eyebrow color!
  cheekHex: string;
  hair: {
    style: HairV2Id;
    baseHex: string;
    accentHex?: string;     // headband, scrunchie, turban jewel, beanie cuff!
  };
  face: {
    headShape?: HeadShapeV2Id;
    eyeStyle?: EyeStyleV2Id;
    eyelashes?: EyelashesV2Id;
    glasses: GlassesV2Id;
    glassesHex?: string;
    facialHair: FacialHairV2Id;
    facialHairHex?: string;
    foreheadMark?: ForeheadMarkV2Id;
    earringGold?: boolean;
    earrings?: EarringsV2Id;
  };
  outfit: {
    style: OutfitV2Id;
    sleeveStyle?: SleeveStyleV2Id;
    bangles?: boolean;
    topHex: string;
    accentHex: string;      // vest / scarf / collar / lapel / gold border trim
    bottomHex: string;
    shoeStyle: ShoeV2Id;
    shoeHex: string;
    shoeAccentHex?: string;
    capeHex?: string;
  };
  rightProp?: PropV2Id;
  customAccents?: BespokeAccentV2[];
}

/* ── Compact Animated Shape Track Builder ──────────────────────────────── */

function animShapeLinear(samples: Array<{ t: number; s: BezierShape }>) {
  return {
    a: 1,
    k: samples.map((kf, idx) => {
      const cleaned = cleanShape(kf.s);
      if (idx === samples.length - 1) return { t: kf.t, s: [cleaned] };
      return { t: kf.t, s: [cleaned], i: { x: [0.5], y: [0.5] }, o: { x: [0.5], y: [0.5] } };
    }),
  };
}

function buildSampleFrames(): number[] {
  const out: number[] = [];
  const segs = Object.values(FLUID_STATE_RANGES);
  for (const [start, end] of segs) {
    for (let f = start; f < end; f += 4) out.push(f);
    out.push(end);
  }
  return out;
}

/* ── Sculpted Head Silhouettes (Distinct Character Geometry!) ──────────── */

function buildHeadSilhouette(
  shape: 'pill' | 'egg' | 'square_jaw' | 'round' | 'heart' | 'pear_cheek' | 'diamond_jaw' | 'teardrop',
  rx: number,
  ry: number,
  cy: number,
): BezierShape {
  if (shape === 'pear_cheek') {
    // Plush wide lower cheeks (Pixar Bean / Mochi warmth!)
    return cleanShape({
      c: true,
      v: [[0, cy - ry * 0.96], [rx * 0.88, cy - ry * 0.36], [rx * 1.12, cy + ry * 0.36], [0, cy + ry], [-rx * 1.12, cy + ry * 0.36], [-rx * 0.88, cy - ry * 0.36]],
      i: [[-rx * 0.56, 0], [-rx * 0.08, -ry * 0.38], [0, -ry * 0.42], [rx * 0.72, 0], [0, ry * 0.42], [rx * 0.08, ry * 0.38]],
      o: [[rx * 0.56, 0], [rx * 0.14, ry * 0.36], [0, ry * 0.42], [-rx * 0.72, 0], [0, -ry * 0.42], [-rx * 0.14, -ry * 0.36]],
    });
  }
  if (shape === 'diamond_jaw') {
    // High-fashion sculpted cheekbones tapering to a crisp angular chin!
    return cleanShape({
      c: true,
      v: [[0, cy - ry], [rx * 1.06, cy - ry * 0.12], [rx * 0.92, cy + ry * 0.42], [0, cy + ry * 1.04], [-rx * 0.92, cy + ry * 0.42], [-rx * 1.06, cy - ry * 0.12]],
      i: [[-rx * 0.58, 0], [0, -ry * 0.44], [rx * 0.14, -ry * 0.24], [rx * 0.34, 0], [-rx * 0.22, ry * 0.26], [0, ry * 0.34]],
      o: [[rx * 0.58, 0], [0, ry * 0.34], [-rx * 0.22, ry * 0.26], [-rx * 0.34, 0], [-rx * 0.14, -ry * 0.24], [0, -ry * 0.44]],
    });
  }
  if (shape === 'teardrop') {
    // Smooth Scandinavian ceramic egg — sleek narrow crown, gentle warm jaw!
    return cleanShape({
      c: true,
      v: [[0, cy - ry * 1.02], [rx * 0.92, cy - ry * 0.14], [rx * 0.98, cy + ry * 0.46], [0, cy + ry], [-rx * 0.98, cy + ry * 0.46], [-rx * 0.92, cy - ry * 0.14]],
      i: [[-rx * 0.48, 0], [0, -ry * 0.46], [0, -ry * 0.30], [rx * 0.62, 0], [0, ry * 0.36], [0, ry * 0.44]],
      o: [[rx * 0.48, 0], [0, ry * 0.44], [0, ry * 0.36], [-rx * 0.62, 0], [0, -ry * 0.30], [0, -ry * 0.46]],
    });
  }
  if (shape === 'pill') {
    // Sleek rounded capsule head (modern geometric clarity!)
    const kr = rx * 0.62;
    return cleanShape({
      c: true,
      v: [[0, cy - ry], [rx, cy - ry * 0.34], [rx, cy + ry * 0.42], [0, cy + ry], [-rx, cy + ry * 0.42], [-rx, cy - ry * 0.34]],
      i: [[-kr, 0], [0, -ry * 0.36], [0, -ry * 0.38], [kr, 0], [0, ry * 0.36], [0, ry * 0.38]],
      o: [[kr, 0], [0, ry * 0.38], [0, ry * 0.36], [-kr, 0], [0, -ry * 0.38], [0, -ry * 0.36]],
    });
  }
  if (shape === 'square_jaw') {
    // Broad confident jaw with curved dome top
    return cleanShape({
      c: true,
      v: [[0, cy - ry], [rx, cy - ry * 0.25], [rx * 0.94, cy + ry * 0.68], [0, cy + ry], [-rx * 0.94, cy + ry * 0.68], [-rx, cy - ry * 0.25]],
      i: [[-rx * 0.6, 0], [0, -ry * 0.42], [rx * 0.08, -ry * 0.45], [rx * 0.68, 0], [-rx * 0.16, ry * 0.24], [0, ry * 0.45]],
      o: [[rx * 0.6, 0], [0, ry * 0.45], [-rx * 0.16, ry * 0.24], [-rx * 0.68, 0], [-rx * 0.08, -ry * 0.45], [0, -ry * 0.42]],
    });
  }
  if (shape === 'heart') {
    // Stylish tapered chin (cool angular character!)
    return cleanShape({
      c: true,
      v: [[0, cy - ry], [rx * 1.04, cy - ry * 0.18], [rx * 0.72, cy + ry * 0.72], [0, cy + ry], [-rx * 0.72, cy + ry * 0.72], [-rx * 1.04, cy - ry * 0.18]],
      i: [[-rx * 0.62, 0], [0, -ry * 0.42], [rx * 0.22, -ry * 0.42], [rx * 0.42, 0], [-rx * 0.26, ry * 0.22], [0, ry * 0.42]],
      o: [[rx * 0.62, 0], [0, ry * 0.42], [-rx * 0.26, ry * 0.22], [-rx * 0.42, 0], [-rx * 0.22, -ry * 0.42], [0, -ry * 0.42]],
    });
  }
  return buildOval(0, cy, rx, ry);
}

/* ── Bold Single-Volume Graphic Hair & Headgear Library ────────────────── */

function buildHairLayers(
  spec: MyscotV2Spec,
  rx: number,
  ry: number,
  cy: number,
  sw: number,
) {
  const hairRamp = deriveOklchRamp(spec.hair.baseHex);
  const accRamp = deriveOklchRamp(spec.hair.accentHex ?? spec.outfit.accentHex);
  const s = spec.hair.style;
  const isVinyl = spec.artUniverse === 'vinyl_pop';
  const isBento = spec.artUniverse === 'bento_cut';
  const isInk = spec.artUniverse === 'editorial_ink';
  const front: unknown[] = [];
  const back: unknown[] = [];

  if (s === 'bald_gloss') {
    front.push(filled('BaldGloss', buildOval(-rx * 0.34, cy - ry * 0.56, rx * 0.26, ry * 0.14, -0.32), [1, 1, 1, 1], isVinyl ? 84 : 56));
  } else if (s === 'fluffy_quiff') {
    const quiff: BezierShape = {
      c: true,
      v: [[-rx * 0.78, cy - ry * 0.62], [-rx * 0.25, cy - ry * 1.38], [rx * 0.48, cy - ry * 1.46], [rx * 0.85, cy - ry * 0.85], [rx * 0.15, cy - ry * 0.72]],
      i: [[-4, 5], [-10, 4], [-10, -4], [4, -10], [10, 2]],
      o: [[-2, -10], [10, -6], [12, 4], [-6, 8], [-12, 0]],
    };
    front.push(
      ...(isVinyl ? [filled('QuiffSpec', buildOval(-rx * 0.08, cy - ry * 1.24, rx * 0.32, ry * 0.11, -0.22), [1, 1, 1, 1], 76)] : []),
      filled('QuiffHi', buildOval(rx * 0.12, cy - ry * 1.18, rx * 0.34, ry * 0.15, -0.15), hairRamp.lit, isBento ? 78 : 60),
      styledShape('Quiff', quiff, hairRamp.base, hairRamp.edge, sw),
    );
  } else if (s === 'curly_cloud') {
    const cloudBack: BezierShape = {
      c: true,
      v: [[-rx * 1.45, cy - ry * 0.35], [-rx * 1.12, cy - ry * 1.35], [rx * 0.15, cy - ry * 1.38], [rx * 1.32, cy - ry * 0.72], [rx * 1.48, cy + ry * 0.65], [rx * 0.65, cy + ry * 1.55], [-rx * 1.25, cy + ry * 1.45], [-rx * 1.62, cy + ry * 0.55]],
      i: [[-6, 12], [-14, 6], [-18, -4], [-12, -12], [6, -16], [18, 0], [16, 12], [-4, 16]],
      o: [[-6, -16], [14, -8], [18, 2], [12, 14], [4, 18], [-18, 8], [-16, -12], [4, -14]],
    };
    back.push(
      ...(isVinyl ? [filled('CloudSpec', buildOval(-rx * 0.52, cy - ry * 1.05, rx * 0.42, ry * 0.18, -0.3), [1, 1, 1, 1], 45)] : []),
      styledShape('CurlyCloud', cloudBack, hairRamp.base, hairRamp.edge, sw),
    );
    const band: BezierShape = {
      c: true,
      v: [[-rx * 0.96, cy - ry * 0.52], [0, cy - ry * 0.82], [rx * 0.96, cy - ry * 0.52], [rx * 0.92, cy - ry * 0.28], [0, cy - ry * 0.56], [-rx * 0.92, cy - ry * 0.28]],
      i: [[-2, 2], [-12, 0], [-2, -2], [2, -3], [12, 0], [-2, 3]],
      o: [[2, -2], [12, 0], [2, 2], [-2, 3], [-12, 0], [-2, -3]],
    };
    front.push(styledShape('Headband', band, accRamp.base, accRamp.edge, sw * 0.85));
  } else if (s === 'angular_waterfall') {
    const drape: BezierShape = {
      c: true,
      v: [[-rx * 1.15, cy - ry * 0.5], [-rx * 0.35, cy - ry * 1.22], [rx * 0.95, cy - ry * 0.92], [rx * 1.18, cy + ry * 0.2], [rx * 0.72, cy - ry * 0.25], [-rx * 0.22, cy - ry * 0.42], [-rx * 0.65, cy + ry * 1.35], [-rx * 1.25, cy + ry * 1.28]],
      i: [[0, 12], [-14, 0], [-14, -8], [4, -14], [4, 6], [10, 0], [6, -12], [0, 16]],
      o: [[0, -14], [14, -2], [10, 10], [-2, 12], [-8, -6], [-8, 12], [-6, 8], [0, -18]],
    };
    front.push(
      ...(isVinyl ? [filled('DrapeSpec', buildOval(-rx * 0.28, cy - ry * 0.94, rx * 0.36, ry * 0.12, -0.18), [1, 1, 1, 1], 68)] : []),
      styledShape('AngularDrape', drape, hairRamp.base, hairRamp.edge, sw),
    );
    back.push(styledShape('AngularBack', buildOval(0, cy + 4, rx * 1.18, ry * 1.12), hairRamp.shade, hairRamp.edge, sw));
  } else if (s === 'top_bun') {
    const cap: BezierShape = {
      c: true,
      v: [[-rx * 1.06, cy - ry * 0.12], [-rx * 0.92, cy - ry * 0.96], [0, cy - ry * 1.12], [rx * 0.92, cy - ry * 0.96], [rx * 1.06, cy - ry * 0.12], [rx * 0.72, cy - ry * 0.48], [0, cy - ry * 0.62], [-rx * 0.72, cy - ry * 0.48]],
      i: [[-2, 8], [-6, 10], [-14, 0], [-10, -6], [2, -10], [4, 4], [10, 0], [4, -4]],
      o: [[-2, -10], [10, -6], [14, 0], [6, 10], [2, 8], [-6, -4], [-10, 0], [-6, 4]],
    };
    front.push(
      ...(isVinyl ? [filled('BunSpec', buildOval(-rx * 0.12, cy - ry * 1.56, rx * 0.18, ry * 0.10, -0.25), [1, 1, 1, 1], 72)] : []),
      styledShape('BunCap', cap, hairRamp.base, hairRamp.edge, sw),
      styledShape('Scrunchie', buildOval(0, cy - ry * 1.12, rx * 0.38, ry * 0.16), accRamp.base, accRamp.edge, sw * 0.8),
      styledShape('TopBun', buildOval(0, cy - ry * 1.48, rx * 0.46, ry * 0.42), hairRamp.base, hairRamp.edge, sw),
    );
  } else if (s === 'space_buns') {
    // Iconic sculpted twin space buns + contrasting geometric hair clips + center bangs!
    const bangs: BezierShape = {
      c: true,
      v: [[-rx * 1.08, cy - ry * 0.08], [-rx * 0.92, cy - ry * 1.02], [0, cy - ry * 1.16], [rx * 0.92, cy - ry * 1.02], [rx * 1.08, cy - ry * 0.08], [rx * 0.78, cy - ry * 0.46], [0, cy - ry * 0.36], [-rx * 0.78, cy - ry * 0.46]],
      i: [[-2, 8], [-6, 10], [-14, 0], [-10, -6], [2, -10], [6, 4], [8, -4], [4, -4]],
      o: [[-2, -10], [10, -6], [14, 0], [6, 10], [2, 8], [-6, -4], [-8, -4], [-6, 4]],
    };
    front.push(
      ...(isVinyl
        ? [
            filled('SBunSpecL', buildOval(-rx * 0.92, cy - ry * 1.32, rx * 0.16, ry * 0.09, -0.35), [1, 1, 1, 1], 72),
            filled('SBunSpecR', buildOval(rx * 0.74, cy - ry * 1.32, rx * 0.16, ry * 0.09, -0.2), [1, 1, 1, 1], 72),
          ]
        : []),
      filled('ClipL', buildOval(-rx * 0.64, cy - ry * 0.62, 5.4, 2.2, -0.35), accRamp.base),
      filled('ClipR', buildOval(rx * 0.64, cy - ry * 0.62, 5.4, 2.2, 0.35), accRamp.base),
      styledShape('BangsCap', bangs, hairRamp.base, hairRamp.edge, sw),
    );
    back.push(
      styledShape('SpaceBunL', buildOval(-rx * 0.86, cy - ry * 1.18, rx * 0.44, ry * 0.42), hairRamp.base, hairRamp.edge, sw),
      styledShape('SpaceBunR', buildOval(rx * 0.86, cy - ry * 1.18, rx * 0.44, ry * 0.42), hairRamp.base, hairRamp.edge, sw),
      styledShape('SpaceTieL', buildOval(-rx * 0.72, cy - ry * 0.94, rx * 0.28, ry * 0.14, -0.6), accRamp.base, accRamp.edge, sw * 0.75),
      styledShape('SpaceTieR', buildOval(rx * 0.72, cy - ry * 0.94, rx * 0.28, ry * 0.14, 0.6), accRamp.base, accRamp.edge, sw * 0.75),
    );
  } else if (s === 'swoop_bob') {
    // Designer asymmetrical swoop bob — sculptural, sleek, super modern!
    const swoop: BezierShape = {
      c: true,
      v: [[-rx * 1.16, cy + ry * 0.15], [-rx * 1.05, cy - ry * 1.05], [rx * 0.18, cy - ry * 1.24], [rx * 1.18, cy - ry * 0.68], [rx * 1.26, cy + ry * 0.58], [rx * 0.84, cy + ry * 0.68], [rx * 0.74, cy - ry * 0.36], [-rx * 0.36, cy - ry * 0.46], [-rx * 0.84, cy + ry * 0.35]],
      i: [[-4, 14], [-8, 12], [-16, 0], [-10, -10], [4, -16], [8, 4], [4, 10], [12, 2], [4, -6]],
      o: [[-2, -16], [12, -10], [16, 0], [8, 14], [-4, 10], [-6, -2], [-6, -12], [-10, 6], [-8, 4]],
    };
    front.push(
      ...(isVinyl ? [filled('BobSpec', buildOval(-rx * 0.22, cy - ry * 0.96, rx * 0.42, ry * 0.13, -0.18), [1, 1, 1, 1], 74)] : []),
      ...(isBento ? [filled('BobPlane', buildOval(rx * 0.32, cy - ry * 0.82, rx * 0.48, ry * 0.22, 0.18), hairRamp.lit, 56)] : []),
      styledShape('SwoopBob', swoop, hairRamp.base, hairRamp.edge, sw),
    );
    back.push(styledShape('BobBack', buildOval(0, cy + ry * 0.14, rx * 1.18, ry * 0.92), hairRamp.shade, hairRamp.edge, sw));
  } else if (s === 'afro_puff') {
    // Sculptural halo puff with crisp star hair pin — bold & joyful!
    const puff: BezierShape = {
      c: true,
      v: [[-rx * 1.32, cy - ry * 0.28], [-rx * 1.18, cy - ry * 1.24], [0, cy - ry * 1.56], [rx * 1.18, cy - ry * 1.24], [rx * 1.32, cy - ry * 0.28], [rx * 0.94, cy + ry * 0.28], [0, cy - ry * 0.48], [-rx * 0.94, cy + ry * 0.28]],
      i: [[-6, 12], [-14, 6], [-18, 0], [-12, -10], [6, -14], [10, -4], [14, 0], [-4, 8]],
      o: [[-6, -14], [14, -10], [18, 0], [14, 8], [6, 12], [-8, 4], [-14, 0], [-10, -4]],
    };
    const starPin = cleanShape({
      c: true,
      v: [[rx * 0.62, cy - ry * 0.92 - 6], [rx * 0.62 + 2.2, cy - ry * 0.92 - 2.2], [rx * 0.62 + 6, cy - ry * 0.92], [rx * 0.62 + 2.2, cy - ry * 0.92 + 2.2], [rx * 0.62, cy - ry * 0.92 + 6], [rx * 0.62 - 2.2, cy - ry * 0.92 + 2.2], [rx * 0.62 - 6, cy - ry * 0.92], [rx * 0.62 - 2.2, cy - ry * 0.92 - 2.2]],
      i: Array(8).fill([0, 0]) as Vec2[],
      o: Array(8).fill([0, 0]) as Vec2[],
    });
    front.push(
      styledShape('StarClip', starPin, accRamp.base, accRamp.edge, sw * 0.65),
      ...(isVinyl ? [filled('PuffSpec', buildOval(-rx * 0.36, cy - ry * 1.18, rx * 0.36, ry * 0.14, -0.28), [1, 1, 1, 1], 62)] : []),
    );
    back.push(
      ...(isBento ? [filled('PuffLit', buildOval(-rx * 0.32, cy - ry * 1.05, rx * 0.64, ry * 0.44, -0.22), hairRamp.lit, 52)] : []),
      styledShape('AfroPuff', puff, hairRamp.base, hairRamp.edge, sw),
    );
  } else if (s === 'chef_beret') {
    // Jaunty slanted editorial beret over warm forehead curls!
    const beret: BezierShape = {
      c: true,
      v: [[-rx * 1.16, cy - ry * 0.72], [-rx * 0.55, cy - ry * 1.48], [rx * 0.68, cy - ry * 1.38], [rx * 1.22, cy - ry * 0.86], [rx * 0.88, cy - ry * 0.54], [-rx * 0.86, cy - ry * 0.44]],
      i: [[-4, 6], [-14, 4], [-14, -4], [4, -10], [10, 4], [-8, 4]],
      o: [[-4, -12], [14, -6], [14, 4], [2, 10], [-12, -4], [-8, -6]],
    };
    const curls: BezierShape = {
      c: true,
      v: [[-rx * 1.04, cy - ry * 0.16], [-rx * 0.94, cy - ry * 0.62], [rx * 0.94, cy - ry * 0.66], [rx * 1.04, cy - ry * 0.16], [rx * 0.68, cy - ry * 0.44], [0, cy - ry * 0.52], [-rx * 0.68, cy - ry * 0.42]],
      i: [[0, 6], [-6, 6], [-12, 0], [0, -6], [6, 4], [8, 0], [6, -4]],
      o: [[0, -6], [8, -4], [6, 6], [0, 6], [-6, -4], [-8, 0], [-6, 4]],
    };
    front.push(
      ...(isVinyl ? [filled('BeretSpec', buildOval(-rx * 0.25, cy - ry * 1.18, rx * 0.36, ry * 0.12, -0.2), [1, 1, 1, 1], 72)] : []),
      styledShape('BeretStem', buildOval(rx * 0.04, cy - ry * 1.54, 3.2, 5.2, 0.2), accRamp.shade, accRamp.edge, sw * 0.75),
      styledShape('BeretMain', beret, accRamp.base, accRamp.edge, sw),
      styledShape('BeretCurls', curls, hairRamp.base, hairRamp.edge, sw * 0.85),
    );
  } else if (s === 'low_side_bun_flowers') {
    // Graceful center-parted soft waves + framing left cheek tendril + lush low side bun + white jasmine gajra!
    const partCap: BezierShape = {
      c: true,
      v: [
        [-rx * 1.12, cy + ry * 0.12],
        [-rx * 1.04, cy - ry * 0.88],
        [0, cy - ry * 1.18],
        [rx * 1.04, cy - ry * 0.88],
        [rx * 1.12, cy + ry * 0.14],
        [rx * 0.84, cy - ry * 0.36],
        [0, cy - ry * 0.72],
        [-rx * 0.84, cy - ry * 0.36],
      ],
      i: [[-3, 10], [-6, 12], [-14, 0], [-10, -8], [3, -12], [6, 6], [8, 2], [6, -6]],
      o: [[-3, -12], [10, -8], [14, 0], [6, 12], [3, 10], [-8, -6], [-8, 2], [-8, 6]],
    };
    const tendril: BezierShape = cleanShape({
      c: false,
      v: [[-rx * 1.02, cy - ry * 0.15], [-rx * 1.16, cy + ry * 0.25], [-rx * 0.92, cy + ry * 0.56]],
      i: [[0, 0], [0, -6], [-4, 0]],
      o: [[-3, 6], [0, 6], [0, 0]],
    });
    const cream = deriveOklchRamp('#FFF8E7');
    const jasmineCoords: Array<[number, number, number]> = [
      [rx * 1.02, cy - ry * 0.12, 4.4],
      [rx * 1.24, cy + ry * 0.10, 4.8],
      [rx * 1.32, cy + ry * 0.36, 4.6],
      [rx * 1.20, cy + ry * 0.62, 4.2],
      [rx * 0.96, cy + ry * 0.80, 3.8],
    ];
    front.push(
      ...(isVinyl ? [filled('LowBunSpec', buildOval(-rx * 0.35, cy - ry * 0.92, rx * 0.28, ry * 0.10, -0.22), [1, 1, 1, 1], 70)] : []),
      grp('HairTendrilL', [shPath(stProp(tendril)), st(hairRamp.edge, Math.max(2.2, sw))]),
      filled('HairWaveHiL', buildOval(-rx * 0.44, cy - ry * 0.82, rx * 0.30, ry * 0.10, -0.35), hairRamp.lit, 46),
      filled('HairWaveHiR', buildOval(rx * 0.44, cy - ry * 0.82, rx * 0.30, ry * 0.10, 0.35), hairRamp.lit, 46),
      styledShape('PartedCrown', partCap, hairRamp.base, hairRamp.edge, sw),
    );
    back.push(
      ...jasmineCoords.map(([fx, fy, fr], idx) =>
        styledShape(`GajraBloom${idx}`, buildOval(fx, fy, fr, fr * 0.92), cream.base, [0.76, 0.72, 0.58, 1], Math.max(1.2, sw * 0.55)),
      ),
      styledShape('LowSideBun', buildOval(rx * 0.82, cy + ry * 0.56, rx * 0.54, ry * 0.48), hairRamp.base, hairRamp.edge, sw),
      styledShape('LowHairBack', buildOval(0, cy + ry * 0.12, rx * 1.08, ry * 0.96), hairRamp.shade, hairRamp.edge, sw),
    );
  } else if (s === 'long_wavy') {
    const crown: BezierShape = {
      c: true,
      v: [[-rx * 1.12, cy + ry * 0.18], [-rx * 1.02, cy - ry * 0.96], [0, cy - ry * 1.22], [rx * 1.02, cy - ry * 0.96], [rx * 1.12, cy + ry * 0.18], [rx * 0.82, cy - ry * 0.38], [-rx * 0.22, cy - ry * 0.58], [-rx * 0.84, cy - ry * 0.32]],
      i: [[-3, 10], [-6, 12], [-14, 0], [-10, -8], [3, -12], [6, 6], [10, 2], [6, -6]],
      o: [[-3, -12], [10, -8], [14, 0], [6, 12], [3, 10], [-8, -6], [-10, 2], [-8, 6]],
    };
    const backWaves: BezierShape = {
      c: true,
      v: [[-rx * 1.22, cy - ry * 0.2], [rx * 1.22, cy - ry * 0.2], [rx * 1.42, cy + ry * 1.45], [rx * 0.55, cy + ry * 1.72], [-rx * 0.55, cy + ry * 1.72], [-rx * 1.42, cy + ry * 1.45]],
      i: [[-4, 14], [-14, -8], [8, -18], [12, 4], [12, -4], [-8, 18]],
      o: [[-8, -12], [8, 18], [-6, 16], [-12, 4], [-12, -4], [6, -18]],
    };
    front.push(
      ...(isVinyl ? [filled('WavySpec', buildOval(-rx * 0.25, cy - ry * 0.95, rx * 0.35, ry * 0.11, -0.2), [1, 1, 1, 1], 72)] : []),
      styledShape('LongCrown', crown, hairRamp.base, hairRamp.edge, sw),
    );
    back.push(styledShape('LongWavesBack', backWaves, hairRamp.shade, hairRamp.edge, sw));
  } else if (s === 'braid_ribbon') {
    const crown: BezierShape = {
      c: true,
      v: [[-rx * 1.08, cy + ry * 0.08], [-rx * 0.98, cy - ry * 0.96], [0, cy - ry * 1.18], [rx * 0.98, cy - ry * 0.96], [rx * 1.08, cy + ry * 0.08], [rx * 0.78, cy - ry * 0.42], [0, cy - ry * 0.64], [-rx * 0.78, cy - ry * 0.42]],
      i: [[-2, 10], [-6, 10], [-14, 0], [-10, -6], [2, -10], [6, 4], [10, 0], [6, -4]],
      o: [[-2, -10], [10, -6], [14, 0], [6, 10], [2, 10], [-6, -4], [-10, 0], [-6, 4]],
    };
    front.push(styledShape('BraidCrown', crown, hairRamp.base, hairRamp.edge, sw));
    back.push(
      styledShape('BraidBowL', buildOval(rx * 0.76, cy + ry * 1.46, 5.2, 3.0, -0.35), accRamp.base, accRamp.edge, sw * 0.7),
      styledShape('BraidBowR', buildOval(rx * 1.10, cy + ry * 1.46, 5.2, 3.0, 0.35), accRamp.base, accRamp.edge, sw * 0.7),
      styledShape('BraidLink3', buildOval(rx * 0.94, cy + ry * 1.24, 6.2, 7.0), hairRamp.base, hairRamp.edge, sw),
      styledShape('BraidLink2', buildOval(rx * 0.96, cy + ry * 0.86, 7.2, 7.6), hairRamp.base, hairRamp.edge, sw),
      styledShape('BraidLink1', buildOval(rx * 0.92, cy + ry * 0.46, 8.0, 8.2), hairRamp.base, hairRamp.edge, sw),
      styledShape('BraidBack', buildOval(0, cy + ry * 0.06, rx * 1.08, ry * 0.94), hairRamp.shade, hairRamp.edge, sw),
    );
  } else if (s === 'turban') {
    const domeL = buildOval(-rx * 0.24, cy - ry * 0.82, rx * 0.98, ry * 0.68, -0.26);
    const domeR = buildOval(rx * 0.24, cy - ry * 0.82, rx * 0.98, ry * 0.68, 0.26);
    front.push(
      styledShape('TurbanJewel', buildOval(0, cy - ry * 0.85, 5.2, 6.4), accRamp.base, accRamp.edge, sw * 0.75),
      styledShape('TurbanR', domeR, hairRamp.base, hairRamp.edge, sw),
      styledShape('TurbanL', domeL, hairRamp.lit, hairRamp.edge, sw),
    );
  } else if (s === 'knit_beanie') {
    front.push(
      ...(isVinyl ? [filled('BeanieSpec', buildOval(-rx * 0.28, cy - ry * 1.24, rx * 0.26, ry * 0.10, -0.25), [1, 1, 1, 1], 68)] : []),
      styledShape('BeanieCuff', buildOval(0, cy - ry * 0.66, rx * 1.08, ry * 0.24), accRamp.shade, accRamp.edge, sw),
      styledShape('BeanieDome', buildOval(0, cy - ry * 1.04, rx * 0.96, ry * 0.56), accRamp.base, accRamp.edge, sw),
      styledShape('BeaniePom', buildOval(0, cy - ry * 1.62, 6.8, 6.2), accRamp.lit, accRamp.edge, sw * 0.8),
    );
  } else {
    // `side_part` / `short_fade`
    const wave: BezierShape = {
      c: true,
      v: [[-rx * 1.04, cy - ry * 0.18], [-rx * 0.94, cy - ry * 1.05], [rx * 0.22, cy - ry * 1.24], [rx * 1.06, cy - ry * 0.82], [rx * 1.02, cy - ry * 0.14], [rx * 0.68, cy - ry * 0.54], [-rx * 0.25, cy - ry * 0.48]],
      i: [[-2, 8], [-6, 10], [-14, 0], [-8, -8], [2, -8], [6, 4], [10, 4]],
      o: [[-2, -10], [10, -8], [14, 0], [4, 10], [-2, 6], [-10, -4], [-10, 0]],
    };
    front.push(
      ...(isVinyl ? [filled('HairSpec', buildOval(-rx * 0.26, cy - ry * 1.02, rx * 0.34, ry * 0.11, -0.2), [1, 1, 1, 1], 72)] : []),
      filled('HairLit', buildOval(-rx * 0.15, cy - ry * 0.96, rx * 0.42, ry * 0.15, -0.1), hairRamp.lit, isInk ? 42 : 55),
      styledShape('SidePartHair', wave, hairRamp.base, hairRamp.edge, sw),
    );
  }

  return { front, back };
}

/* ── Main v2 Fluid Character Compiler ──────────────────────────────────── */

export function compileFluidCharacterV2(spec: MyscotV2Spec) {
  const arch = BODY_ARCHETYPE_V2_CATALOG[spec.bodyArchetype];
  const isPopBlock = spec.artUniverse === 'popblock_studio';
  const isVinyl = spec.artUniverse === 'vinyl_pop';
  const isBento = spec.artUniverse === 'bento_cut';
  const isInk = spec.artUniverse === 'editorial_ink';
  const isNoOutline = isPopBlock || isVinyl || isBento;
  const sw = isNoOutline ? 0 : isInk ? 2.85 : 2.3;

  const skin = deriveOklchRamp(spec.skinHex);
  const iris = deriveOklchRamp(spec.eyeIrisHex);
  const eyelidC: RGBA = spec.eyelidHex ? hexToRgba(spec.eyelidHex, 1) : skin.shade;
  const cheek = hexToRgba(spec.cheekHex, 1);
  const top = deriveOklchRamp(spec.outfit.topHex);
  const accent = deriveOklchRamp(spec.outfit.accentHex);
  const bottom = deriveOklchRamp(spec.outfit.bottomHex);
  const shoe = deriveOklchRamp(spec.outfit.shoeHex);
  const shoeAcc = deriveOklchRamp(spec.outfit.shoeAccentHex ?? spec.outfit.accentHex);
  const hair = deriveOklchRamp(spec.hair.baseHex);
  const facialHair = deriveOklchRamp(spec.face.facialHairHex ?? spec.hair.baseHex);
  const cape = spec.outfit.capeHex ? deriveOklchRamp(spec.outfit.capeHex) : null;
  const glassesCol = hexToRgba(spec.face.glassesHex ?? '#2E2640', 1);

  const WHITE: RGBA = [1, 1, 1, 1];
  const PUPIL: RGBA = [0.11, 0.09, 0.15, 1];
  const VINYL_DARK: RGBA = [0.11, 0.08, 0.19, 1];
  const INK_PLUM: RGBA = [0.20, 0.12, 0.24, 1];
  const MOUTH_DARK: RGBA = [0.38, 0.13, 0.18, 1];
  const TONGUE: RGBA = [0.95, 0.45, 0.50, 1];
  const SHADOW: RGBA = [0.46, 0.36, 0.80, 1];
  const FX_GOLD: RGBA = [1.0, 0.80, 0.28, 1];
  const FX_CORAL: RGBA = [1.0, 0.42, 0.55, 1];
  const FX_MINT: RGBA = [0.20, 0.83, 0.60, 1];
  const edgeOf = (ramp: ReturnType<typeof deriveOklchRamp>): RGBA => (isInk ? INK_PLUM : ramp.edge);

  const sampleFrames = buildSampleFrames();
  const hasRightProp = Boolean(spec.rightProp && spec.rightProp !== 'none');

  // Pre-evaluate ALL fluid acting + C-curve spine + curved IK limb geometry across every sample frame!
  const evaluated = sampleFrames.map((t) => {
    const act = sampleFluidActingFrame(t, arch, spec.acting, hasRightProp);
    const spine = evaluateDeformedSpine(
      arch,
      {
        cx: 120,
        pelvisY: act.pelvisY,
        hipSwayX: act.hipSwayX,
        spineBendRad: act.spineBendRad,
        breathSquash: act.breathSquash,
        shrugL: act.shrugL,
        shrugR: act.shrugR,
      },
      isPopBlock && arch.neckLen <= 2,
    );

    const armR = solveCurvedLimb({
      root: spine.shoulderR,
      target: act.handRTarget,
      len1: arch.armLen1,
      len2: arch.armLen2,
      bendDir: act.handRBend,
      rStart: arch.armRadius * (isVinyl ? 1.14 : isBento ? 1.12 : 1.05),
      rMid: arch.armRadius * (isVinyl ? 0.98 : 0.94),
      rEnd: arch.armRadius * (isBento ? 0.72 : 0.78),
      softness: isPopBlock ? 0.38 : isVinyl ? 0.36 : 0.32,
    });
    const armL = solveCurvedLimb({
      root: spine.shoulderL,
      target: act.handLTarget,
      len1: arch.armLen1,
      len2: arch.armLen2,
      bendDir: act.handLBend,
      rStart: arch.armRadius * (isVinyl ? 1.14 : isBento ? 1.12 : 1.05),
      rMid: arch.armRadius * (isVinyl ? 0.98 : 0.94),
      rEnd: arch.armRadius * (isBento ? 0.72 : 0.78),
      softness: isPopBlock ? 0.38 : isVinyl ? 0.36 : 0.32,
    });
    const legR = solveCurvedLimb({
      root: spine.hipR,
      target: act.footRTarget,
      len1: arch.legLen1,
      len2: arch.legLen2,
      bendDir: 1,
      rStart: arch.legRadius * (isVinyl ? 1.16 : 1.08),
      rMid: arch.legRadius * 0.94,
      rEnd: arch.legRadius * (isBento ? 0.72 : 0.78),
      softness: 0.30,
    });
    const legL = solveCurvedLimb({
      root: spine.hipL,
      target: act.footLTarget,
      len1: arch.legLen1,
      len2: arch.legLen2,
      bendDir: -1,
      rStart: arch.legRadius * (isVinyl ? 1.16 : 1.08),
      rMid: arch.legRadius * 0.94,
      rEnd: arch.legRadius * (isBento ? 0.72 : 0.78),
      softness: 0.30,
    });

    const joy = computeJoystick25D(act.headYaw, act.headPitch, arch.headRx, arch.headRy);
    return { t, act, spine, armR, armL, legR, legL, joy };
  });

  const browCol: RGBA = spec.browHex ? hexToRgba(spec.browHex, 1) : isInk ? INK_PLUM : hair.edge;
  const headRx = arch.headRx * (isVinyl ? 1.06 : 1.0);
  const headRy = arch.headRy * (isVinyl ? 1.04 : 1.0);
  const HEAD_CY = -headRy + (isPopBlock && arch.neckLen <= 2 ? 4 : -1);
  const resolvedEyeStyle: Exclude<EyeStyleV2Id, 'auto'> =
    spec.face.eyeStyle && spec.face.eyeStyle !== 'auto'
      ? spec.face.eyeStyle
      : isVinyl
        ? 'vinyl_gloss'
        : isBento
          ? 'bento_iris'
          : isInk
            ? 'editorial_spark'
            : isPopBlock
              ? 'pop_glass'
              : 'editorial_spark';

  const EYE_DX = r2(headRx * (isPopBlock ? 0.36 : isBento ? 0.43 : isVinyl ? 0.42 : 0.40));
  const EYE_Y = r2(HEAD_CY + (isVinyl ? 2.4 : 1.0));
  const EYE_RX = resolvedEyeStyle === 'vinyl_gloss' ? 6.9 : resolvedEyeStyle === 'bento_iris' ? 5.9 : resolvedEyeStyle === 'minimal_dot' ? 4.4 : isPopBlock ? 6.2 : 6.6;
  const EYE_RY = resolvedEyeStyle === 'vinyl_gloss' ? 7.9 : resolvedEyeStyle === 'bento_iris' ? 6.2 : resolvedEyeStyle === 'minimal_dot' ? 5.2 : isPopBlock ? 7.8 : 7.2;
  const MOUTH_Y = r2(HEAD_CY + headRy * (isVinyl ? 0.54 : 0.48));

  const effectiveHeadShape: 'pill' | 'egg' | 'square_jaw' | 'round' | 'heart' | 'pear_cheek' | 'diamond_jaw' | 'teardrop' =
    spec.face.headShape && spec.face.headShape !== 'auto'
      ? spec.face.headShape
      : isVinyl
        ? 'round'
        : isBento && arch.headStyleShape === 'pill'
          ? 'square_jaw'
          : arch.headStyleShape;
  const headShape = buildHeadSilhouette(effectiveHeadShape, headRx, headRy, HEAD_CY);
  const hairMods = buildHairLayers(spec, headRx, headRy, HEAD_CY, sw);

  const isDressOrSaree =
    spec.outfit.style === 'silk_saree' ||
    spec.outfit.style === 'pleated_dress' ||
    spec.outfit.style === 'lehenga_set';
  const resolvedSleeves: Exclude<SleeveStyleV2Id, 'auto'> =
    spec.outfit.sleeveStyle && spec.outfit.sleeveStyle !== 'auto'
      ? spec.outfit.sleeveStyle
      : spec.outfit.style === 'silk_saree' || spec.outfit.style === 'lehenga_set'
        ? 'short_bare'
        : 'long';
  const armRamp = resolvedSleeves === 'long' ? top : skin;
  const resolvedEarrings: EarringsV2Id =
    spec.face.earrings ?? (spec.face.earringGold ? 'gold_hoop_single' : 'none');
  const showWingedLashes =
    spec.face.eyelashes === 'winged_soft' ||
    (spec.face.eyelashes !== 'none' &&
      (spec.outfit.style === 'silk_saree' || spec.outfit.style === 'pleated_dress' || spec.outfit.style === 'lehenga_set' || spec.hair.style === 'low_side_bun_flowers'));

  // Build vertex-morphed mouth & eyelid shutters across all sampled frames!
  const mouthCavityTrack = animShapeLinear(evaluated.map((e) => ({ t: e.t, s: buildMorphedMouth(0, MOUTH_Y, e.act.mouthOpen, e.act.mouthWidth, e.act.mouthSmile).cavity })));
  const mouthTeethTrack = animShapeLinear(evaluated.map((e) => ({ t: e.t, s: buildMorphedMouth(0, MOUTH_Y, e.act.mouthOpen, e.act.mouthWidth, e.act.mouthSmile).teeth })));
  const mouthTongueTrack = animShapeLinear(evaluated.map((e) => ({ t: e.t, s: buildMorphedMouth(0, MOUTH_Y, e.act.mouthOpen, e.act.mouthWidth, e.act.mouthSmile).tongue })));
  const mouthSmileTrack = animShapeLinear(evaluated.map((e) => ({ t: e.t, s: buildMorphedMouth(0, MOUTH_Y, e.act.mouthOpen, e.act.mouthWidth, e.act.mouthSmile).smileLine })));

  const buildEyelidTrack = (cx: number, isTop: boolean) =>
    animShapeLinear(
      evaluated.map((e) => {
        const amt = isTop ? e.act.lidTopDrop : e.act.lidBotLift;
        const y0 = isTop ? EYE_Y - EYE_RY - 2.5 : EYE_Y + EYE_RY + 2.5;
        const yEdge = isTop ? EYE_Y - EYE_RY + amt * (EYE_RY * 2.08) : EYE_Y + EYE_RY - amt * (EYE_RY * 1.48);
        const rxL = EYE_RX + 2.0;
        return {
          t: e.t,
          s: cleanShape({
            c: true,
            v: [[cx - rxL, y0], [cx + rxL, y0], [cx + rxL, yEdge], [cx, yEdge + (isTop ? 1.2 * amt : -1.8 * amt)], [cx - rxL, yEdge]],
            i: [[0, 0], [0, 0], [0, 0], [rxL * 0.5, 0], [0, 0]],
            o: [[0, 0], [0, 0], [0, 0], [-rxL * 0.5, 0], [0, 0]],
          }),
        };
      }),
    );

  // Curved limb shape builder:
  // • PopBlock: thick rounded-cap smooth stroke
  // • Vinyl Pop: glossy tapered 2.5D ribbon + specular centerline sheen
  // • Bento Cut: crisp tapered geometric ribbon (0px outline, zero rubberhose noodles!)
  // • Editorial Ink / Storybook: tapered closed ribbon with warm colored ink outline!
  const makeCurvedLimbShapes = (
    nm: string,
    pick: (e: (typeof evaluated)[number]) => ReturnType<typeof solveCurvedLimb>,
    ramp: ReturnType<typeof deriveOklchRamp>,
    strokeW: number,
    isBackShade = false,
  ) => {
    const col = isBackShade ? ramp.shade : ramp.base;
    if (isPopBlock) {
      const ks = animShapeLinear(evaluated.map((e) => ({ t: e.t, s: pick(e).strokeCenterline })));
      return [grp(nm, [shPath(ks), st(col, strokeW)])];
    }
    const ribbonKs = animShapeLinear(evaluated.map((e) => ({ t: e.t, s: pick(e).taperedRibbon })));
    if (isVinyl) {
      const shineKs = animShapeLinear(evaluated.map((e) => ({ t: e.t, s: pick(e).strokeCenterline })));
      return [
        grp(`${nm}Gloss`, [shPath(shineKs), { ty: 'st', c: stProp(ramp.lit), o: stProp(isBackShade ? 28 : 54), w: stProp(r2(strokeW * 0.24)), lc: 2, lj: 2, ml: 4, nm: 'S' }]),
        grp(nm, [shPath(ribbonKs), { ty: 'fl', c: stProp(col), o: stProp(100), r: 1, bm: 0, nm: 'Fill' }]),
      ];
    }
    if (isBento) {
      return [grp(nm, [shPath(ribbonKs), { ty: 'fl', c: stProp(col), o: stProp(100), r: 1, bm: 0, nm: 'Fill' }])];
    }
    return [grp(nm, [shPath(ribbonKs), st(edgeOf(ramp), sw), { ty: 'fl', c: stProp(col), o: stProp(100), r: 1, bm: 0, nm: 'Fill' }])];
  };

  // Natural Front-3/4 Sculpted Shoes (6 Male & Female styles — centered cleanly under ankle, ZERO sideways duck-feet!)
  const buildShoeShapes = (dir: -1 | 1) => {
    const cx = 1.6 * dir;
    if (spec.outfit.shoeStyle === 'royal_mojari') {
      // Graceful front-3/4 embroidered mojari with delicate curled tip!
      const vamp: BezierShape = {
        c: true,
        v: [[-6.2 * dir, -0.5], [4.2 * dir, -0.5], [10.8 * dir, 2.2], [12.4 * dir, -2.0], [10.4 * dir, 6.2], [cx, 8.2], [-6.6 * dir, 6.2]],
        i: [[0, 0], [-2.5 * dir, 0], [-1.8 * dir, 0], [0.8 * dir, 2.2], [1.6 * dir, -1.6], [4.2 * dir, 0], [-1.0 * dir, 1.8]],
        o: [[2.5 * dir, 0], [2.4 * dir, 0], [1.4 * dir, -0.8], [0.8 * dir, 2.2], [-2.4 * dir, 1.6], [-4.2 * dir, 0], [0, -2.4]],
      };
      return [
        styledShape('MojariEmbroid', buildOval(2.4 * dir, 3.0, 4.2, 1.6, 0.12 * dir), shoeAcc.base, edgeOf(shoeAcc), sw * 0.5),
        filled('MojariSole', buildOval(cx, 7.6, 8.2, 1.6), [0.35, 0.22, 0.14, 1]),
        styledShape('Mojari', vamp, shoe.base, edgeOf(shoe), sw),
      ];
    }
    if (spec.outfit.shoeStyle === 'ballet_flats') {
      // Cute feminine front-3/4 ballet flats with instep curve + tiny bow!
      return [
        styledShape('FlatBow', buildOval(3.2 * dir, 2.0, 2.8, 1.6), shoeAcc.base, edgeOf(shoeAcc), sw * 0.55),
        filled('FlatInstep', buildOval(0.5 * dir, 0.4, 4.4, 2.2), skin.base),
        filled('FlatSole', buildOval(cx, 7.2, 8.2, 1.5), shoe.edge),
        styledShape('FlatBody', buildOval(cx, 3.8, 8.4, 4.4), shoe.base, edgeOf(shoe), sw),
      ];
    }
    if (spec.outfit.shoeStyle === 'chunky_boots') {
      // Sturdy male/unisex front-3/4 boots with thick lug sole & ankle cuff!
      return [
        styledShape('BootLace', buildOval(1.8 * dir, 1.6, 3.8, 1.4), shoeAcc.base, edgeOf(shoeAcc), sw * 0.5),
        styledShape('BootSole', buildOval(cx, 7.6, 9.0, 2.4), [0.20, 0.18, 0.24, 1], edgeOf(shoe), sw * 0.65),
        styledShape('BootUpper', buildOval(cx, 2.6, 8.6, 5.8), shoe.base, edgeOf(shoe), sw),
      ];
    }
    if (spec.outfit.shoeStyle === 'loafers_dress') {
      // Polished front-3/4 dress loafers with crisp gold buckle!
      return [
        styledShape('LoaferBuckle', buildOval(2.2 * dir, 2.2, 3.4, 1.6), [0.95, 0.78, 0.30, 1], [0.55, 0.38, 0.12, 1], sw * 0.55),
        filled('LoaferSole', buildOval(cx, 7.4, 8.6, 1.8), [0.24, 0.18, 0.18, 1]),
        styledShape('LoaferBody', buildOval(cx, 3.8, 8.8, 4.6), shoe.base, edgeOf(shoe), sw),
      ];
    }
    if (spec.outfit.shoeStyle === 'crocs_clogs') {
      return [
        styledShape('Strap', buildOval(-3.0 * dir, 1.2, 4.0, 2.4), shoeAcc.base, edgeOf(shoeAcc), sw * 0.7),
        styledShape('Sole', buildOval(cx, 7.6, 9.0, 2.0), [0.98, 0.95, 0.90, 1], edgeOf(shoe), sw * 0.65),
        styledShape('Clog', buildOval(cx, 3.8, 9.0, 4.8), shoe.base, edgeOf(shoe), sw),
      ];
    }
    if (isBento) {
      return [
        filled('KicksToe', buildOval(5.6 * dir, 3.8, 4.2, 3.2), shoeAcc.base),
        filled('KicksMidsole', buildOval(cx, 6.8, 8.8, 2.4), WHITE),
        filled('KicksBody', buildOval(cx, 3.4, 8.8, 4.8), shoe.base),
      ];
    }
    if (isVinyl) {
      return [
        filled('VinylShoeSpec', buildOval(0.8 * dir, 1.2, 3.4, 1.4, -0.15 * dir), WHITE, 76),
        filled('VinylShoeSole', buildOval(cx, 6.8, 8.6, 2.2), shoeAcc.lit),
        filled('VinylShoeUpper', buildOval(cx - 0.3 * dir, 3.2, 8.4, 4.8), shoe.base),
        filled('VinylShoeShade', buildOval(cx + 0.3 * dir, 4.0, 8.9, 5.2), shoe.shade),
      ];
    }
    return [
      filled('SneakerCap', buildOval(5.0 * dir, 3.8, 3.4, 2.8), WHITE, 78),
      filled('SneakerSole', buildOval(cx, 6.6, 8.6, 2.0), WHITE, isPopBlock ? 90 : 100),
      styledShape('Sneaker', buildOval(cx, 3.6, 8.8, 4.6), shoe.base, edgeOf(shoe), sw),
    ];
  };

  const mkStar = (cx: number, cy: number, r: number): BezierShape => {
    const s = r * 0.32;
    return cleanShape({
      c: true,
      v: [[cx, cy - r], [cx + s, cy - s], [cx + r, cy], [cx + s, cy + s], [cx, cy + r], [cx - s, cy + s], [cx - r, cy], [cx - s, cy - s]],
      i: Array(8).fill([0, 0]) as Vec2[],
      o: Array(8).fill([0, 0]) as Vec2[],
    });
  };

  // Optional Hand Prop (welded cleanly to right curved hand end!)
  const buildPropShapes = () => {
    if (spec.rightProp === 'royal_scepter') {
      const gold = deriveOklchRamp('#F5C954');
      const wood = deriveOklchRamp('#7A4C2C');
      return [
        styledShape('Tip', buildOval(0, 32, 6.4, 7.6), gold.base, edgeOf(gold), sw * 0.8),
        styledShape('Band', buildOval(0, 23, 4.4, 2.4), gold.base, edgeOf(gold), sw * 0.7),
        styledShape('Shaft', cleanShape({ c: true, v: [[-2.4, -14], [2.4, -14], [3.0, 24], [-3.0, 24]], i: Array(4).fill([0, 0]) as Vec2[], o: Array(4).fill([0, 0]) as Vec2[] }), wood.base, edgeOf(wood), sw * 0.8),
      ];
    }
    if (spec.rightProp === 'coffee_cup') {
      const cup = deriveOklchRamp('#EFE3CE');
      const sleeveC = deriveOklchRamp('#A8633A');
      return [
        styledShape('Lid', buildOval(0, -10, 8.2, 2.8), [0.22, 0.18, 0.24, 1], [0.12, 0.10, 0.15, 1], sw * 0.7),
        styledShape('Sleeve', buildOval(0, 1, 7.2, 4.4), sleeveC.base, edgeOf(sleeveC), sw * 0.7),
        styledShape('Cup', buildOval(0, 0, 7.4, 9.6), cup.base, edgeOf(cup), sw * 0.8),
      ];
    }
    if (spec.rightProp === 'star_wand') {
      const gold = deriveOklchRamp('#FFD23F');
      const stick = deriveOklchRamp('#FF6B9D');
      return [
        styledShape('WandStar', mkStar(0, 28, 11.5), gold.base, edgeOf(gold), sw * 0.75),
        filled('WandGlow', buildOval(0, 28, 4.2, 4.2), WHITE, 82),
        styledShape('WandShaft', cleanShape({ c: true, v: [[-2.2, -10], [2.2, -10], [2.4, 20], [-2.4, 20]], i: Array(4).fill([0, 0]) as Vec2[], o: Array(4).fill([0, 0]) as Vec2[] }), stick.base, edgeOf(stick), sw * 0.75),
      ];
    }
    if (spec.rightProp === 'vinyl_disc') {
      const label = deriveOklchRamp(spec.outfit.accentHex);
      return [
        filled('VinylHole', buildOval(0, 12, 2.0, 2.0), WHITE),
        styledShape('VinylLabel', buildOval(0, 12, 5.2, 5.2), label.base, edgeOf(label), sw * 0.6),
        grp('VinylGroove', [shPath(stProp(cleanShape(buildOval(0, 12, 9.2, 9.2)))), st([0.32, 0.30, 0.42, 1], 1.1)]),
        styledShape('VinylRecord', buildOval(0, 12, 13.0, 13.0), [0.12, 0.11, 0.16, 1], [0.05, 0.04, 0.08, 1], sw * 0.75),
      ];
    }
    if (spec.rightProp === 'paint_brush') {
      const wood = deriveOklchRamp('#E6A15C');
      const paint = deriveOklchRamp(spec.outfit.accentHex);
      return [
        styledShape('BrushTip', buildOval(0, 28, 4.4, 7.6), paint.base, edgeOf(paint), sw * 0.7),
        styledShape('BrushFerrule', buildOval(0, 19, 3.6, 3.2), [0.80, 0.84, 0.90, 1], [0.35, 0.38, 0.44, 1], sw * 0.65),
        styledShape('BrushHandle', cleanShape({ c: true, v: [[-2.2, -12], [2.2, -12], [3.2, 18], [-3.2, 18]], i: Array(4).fill([0, 0]) as Vec2[], o: Array(4).fill([0, 0]) as Vec2[] }), wood.base, edgeOf(wood), sw * 0.75),
      ];
    }
    return [];
  };

  // Outfit front overlay details (puffer vest, kurta, collar, barista/baker apron, varsity stripe!)
  const buildTorsoOverlayTrack = () => {
    if (spec.outfit.style === 'puffer_vest') {
      const panelTrack = (side: -1 | 1) =>
        animShapeLinear(
          evaluated.map((e) => {
            const c = e.spine.chestCenter;
            const s = side === -1 ? e.spine.shoulderR : e.spine.shoulderL;
            const h = side === -1 ? e.spine.hipR : e.spine.hipL;
            const inX = c[0] + side * 6.5;
            const outX = s[0] + side * 2;
            const topY = s[1] - 7;
            const botY = h[1] + 2;
            return {
              t: e.t,
              s: cleanShape({
                c: true,
                v: [[inX, topY], [outX, topY + 2], [outX + side * 3, (topY + botY) * 0.5], [outX + side * 1, botY - 1], [inX, botY]],
                i: [[0, 0], [-side * 4, 0], [0, -10], [side * 2, -6], [side * 4, 0]],
                o: [[side * 4, 0], [side * 2, 8], [0, 10], [-side * 4, 2], [0, -12]],
              }),
            };
          }),
        );
      return [
        grp('VestL', [shPath(panelTrack(-1)), ...(sw > 0 ? [st(edgeOf(accent), sw)] : []), { ty: 'fl', c: stProp(accent.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        grp('VestR', [shPath(panelTrack(1)), ...(sw > 0 ? [st(edgeOf(accent), sw)] : []), { ty: 'fl', c: stProp(accent.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
      ];
    }
    if (spec.outfit.style === 'royal_kurta') {
      const sashTrack = animShapeLinear(
        evaluated.map((e) => {
          const [mx, my] = e.spine.chestCenter;
          const w = arch.waistHalfW * 1.02;
          return {
            t: e.t,
            s: cleanShape({
              c: true,
              v: [[mx - w, my + 4], [mx, my + 7], [mx + w, my + 4], [mx + w, my + 12], [mx, my + 15], [mx - w, my + 12]],
              i: [[0, 0], [-10, 0], [0, 0], [0, -3], [10, 0], [0, 3]],
              o: [[0, 0], [10, 0], [0, 3], [0, 0], [-10, 0], [0, -3]],
            }),
          };
        }),
      );
      const trimTrack = animShapeLinear(
        evaluated.map((e) => {
          const sR = e.spine.shoulderR;
          const [cx, cy] = e.spine.chestCenter;
          return {
            t: e.t,
            s: cleanShape({
              c: false,
              v: [[sR[0] + 6, sR[1] - 5], [cx + 3, cy + 4], [cx + 3, cy + 24]],
              i: [[0, 0], [-4, -4], [0, -6]],
              o: [[4, 4], [0, 6], [0, 0]],
            }),
          };
        }),
      );
      return [
        grp('KurtaSash', [shPath(sashTrack), ...(sw > 0 ? [st(edgeOf(bottom), sw * 0.85)] : []), { ty: 'fl', c: stProp(bottom.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        grp('KurtaGoldTrim', [shPath(trimTrack), st(accent.base, 4.2)]),
      ];
    }
    if (spec.outfit.style === 'apron_pocket') {
      // Barista / Baker / Artist apron bib + stitched front pocket + straps!
      const bibTrack = animShapeLinear(
        evaluated.map((e) => {
          const [cx, cy] = e.spine.chestCenter;
          const [px, py] = e.spine.pelvisCenter;
          const wTop = arch.shoulderHalfW * 0.66;
          const wBot = arch.hipHalfW * 0.84;
          return {
            t: e.t,
            s: cleanShape({
              c: true,
              v: [[cx - wTop, cy - 8], [cx + wTop, cy - 8], [px + wBot, py + 4], [px - wBot, py + 4]],
              i: [[-3, 0], [-3, 0], [0, -6], [0, 6]],
              o: [[3, 0], [0, 6], [-3, 0], [0, -6]],
            }),
          };
        }),
      );
      const pocketTrack = animShapeLinear(
        evaluated.map((e) => {
          const [px, py] = e.spine.pelvisCenter;
          const w = arch.waistHalfW * 0.56;
          return {
            t: e.t,
            s: cleanShape({
              c: true,
              v: [[px - w, py - 11], [px + w, py - 11], [px + w, py - 2], [px - w, py - 2]],
              i: [[0, 0], [0, 0], [0, -2], [-2, 0]],
              o: [[0, 0], [0, 2], [-2, 0], [0, -2]],
            }),
          };
        }),
      );
      return [
        grp('ApronPocket', [shPath(pocketTrack), ...(sw > 0 ? [st(edgeOf(accent), sw * 0.75)] : []), { ty: 'fl', c: stProp(accent.lit), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        grp('ApronBib', [shPath(bibTrack), ...(sw > 0 ? [st(edgeOf(accent), sw * 0.85)] : []), { ty: 'fl', c: stProp(accent.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
      ];
    }
    if (spec.outfit.style === 'varsity_stripe') {
      // Modern retro varsity jacket chest stripe + contrast collar V!
      const stripeTrack = animShapeLinear(
        evaluated.map((e) => {
          const [cx, cy] = e.spine.chestCenter;
          const w = arch.shoulderHalfW * 0.92;
          return {
            t: e.t,
            s: cleanShape({
              c: true,
              v: [[cx - w, cy - 3], [cx, cy + 3], [cx + w, cy - 3], [cx + w, cy + 5], [cx, cy + 11], [cx - w, cy + 5]],
              i: [[0, 0], [-6, 0], [0, 0], [0, 0], [6, 0], [0, 0]],
              o: [[0, 0], [6, 0], [0, 0], [0, 0], [-6, 0], [0, 0]],
            }),
          };
        }),
      );
      const collarTrack = animShapeLinear(
        evaluated.map((e) => {
          const [nx, ny] = e.spine.neckTop;
          return {
            t: e.t,
            s: cleanShape({
              c: true,
              v: [[nx - 11, ny + 1], [nx, ny + 11], [nx + 11, ny + 1], [nx + 7, ny + 14], [nx, ny + 11], [nx - 7, ny + 14]],
              i: Array(6).fill([0, 0]) as Vec2[],
              o: Array(6).fill([0, 0]) as Vec2[],
            }),
          };
        }),
      );
      return [
        grp('VarsityCollar', [shPath(collarTrack), ...(sw > 0 ? [st(edgeOf(accent), sw * 0.75)] : []), { ty: 'fl', c: stProp(accent.lit), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        grp('VarsityStripe', [shPath(stripeTrack), ...(sw > 0 ? [st(edgeOf(accent), sw * 0.75)] : []), { ty: 'fl', c: stProp(accent.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
      ];
    }
    if (spec.outfit.style === 'silk_saree') {
      // Diagonal silk pallu drape across chest with twin gold borders + blouse neckline!
      const palluDrapeTrack = animShapeLinear(
        evaluated.map((e) => {
          const sL = e.spine.shoulderL;
          const hR = e.spine.hipR;
          const [cx, cy] = e.spine.chestCenter;
          return {
            t: e.t,
            s: cleanShape({
              c: true,
              v: [[sL[0] - 11, sL[1] - 7], [sL[0] + 3, sL[1] - 4], [cx + 8, cy + 16], [hR[0] - 1, hR[1] + 5], [hR[0] - 3, hR[1] - 11], [cx - 6, cy - 2]],
              i: [[-3, 0], [-3, -2], [3, -6], [4, 2], [2, 6], [-4, 4]],
              o: [[3, 0], [3, 6], [-4, 6], [-3, -2], [-2, -6], [4, -4]],
            }),
          };
        }),
      );
      const borderTopTrack = animShapeLinear(
        evaluated.map((e) => {
          const sL = e.spine.shoulderL;
          const hR = e.spine.hipR;
          return {
            t: e.t,
            s: cleanShape({
              c: false,
              v: [[sL[0] - 9, sL[1] - 6], [(sL[0] + hR[0]) * 0.5 - 4, (sL[1] + hR[1]) * 0.5 - 4], [hR[0] - 2, hR[1] - 9]],
              i: [[0, 0], [4, -4], [4, -4]],
              o: [[-4, 4], [-4, 4], [0, 0]],
            }),
          };
        }),
      );
      const borderBotTrack = animShapeLinear(
        evaluated.map((e) => {
          const sL = e.spine.shoulderL;
          const hR = e.spine.hipR;
          return {
            t: e.t,
            s: cleanShape({
              c: false,
              v: [[sL[0] + 2, sL[1] - 1], [(sL[0] + hR[0]) * 0.5 + 6, (sL[1] + hR[1]) * 0.5 + 5], [hR[0], hR[1] + 4]],
              i: [[0, 0], [4, -4], [4, -4]],
              o: [[-4, 4], [-4, 4], [0, 0]],
            }),
          };
        }),
      );
      return [
        grp('SareeGoldTop', [shPath(borderTopTrack), st(accent.base, 3.6)]),
        grp('SareeGoldBot', [shPath(borderBotTrack), st(accent.base, 3.6)]),
        grp('SareePalluFront', [shPath(palluDrapeTrack), ...(sw > 0 ? [st(edgeOf(bottom), sw * 0.75)] : []), { ty: 'fl', c: stProp(bottom.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
      ];
    }
    if (spec.outfit.style === 'pleated_dress') {
      const beltTrack = animShapeLinear(
        evaluated.map((e) => {
          const [px, py] = e.spine.pelvisCenter;
          const w = arch.waistHalfW * 1.02;
          return {
            t: e.t,
            s: cleanShape({
              c: true,
              v: [[px - w, py - 11], [px, py - 9], [px + w, py - 11], [px + w, py - 4], [px, py - 2], [px - w, py - 4]],
              i: [[0, 0], [-8, 0], [0, 0], [0, -2], [8, 0], [0, 2]],
              o: [[0, 0], [8, 0], [0, 2], [0, 0], [-8, 0], [0, -2]],
            }),
          };
        }),
      );
      const collarTrack = animShapeLinear(
        evaluated.map((e) => {
          const [nx, ny] = e.spine.neckTop;
          return {
            t: e.t,
            s: cleanShape({
              c: true,
              v: [[nx - 11, ny + 1], [nx, ny + 9], [nx + 11, ny + 1], [nx + 6, ny + 12], [nx, ny + 9], [nx - 6, ny + 12]],
              i: Array(6).fill([0, 0]) as Vec2[],
              o: Array(6).fill([0, 0]) as Vec2[],
            }),
          };
        }),
      );
      return [
        grp('DressCollar', [shPath(collarTrack), ...(sw > 0 ? [st(edgeOf(accent), sw * 0.7)] : []), { ty: 'fl', c: stProp(accent.lit), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        grp('DressBelt', [shPath(beltTrack), ...(sw > 0 ? [st(edgeOf(accent), sw * 0.75)] : []), { ty: 'fl', c: stProp(accent.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
      ];
    }
    if (spec.outfit.style === 'lehenga_set') {
      const dupattaTrack = animShapeLinear(
        evaluated.map((e) => {
          const sR = e.spine.shoulderR;
          const hL = e.spine.hipL;
          return {
            t: e.t,
            s: cleanShape({
              c: false,
              v: [[sR[0] + 4, sR[1] - 4], [(sR[0] + hL[0]) * 0.5, (sR[1] + hL[1]) * 0.5 + 2], [hL[0] - 2, hL[1] + 2]],
              i: [[0, 0], [-4, -3], [-4, -3]],
              o: [[4, 3], [4, 3], [0, 0]],
            }),
          };
        }),
      );
      return [grp('LehengaDupatta', [shPath(dupattaTrack), st(accent.base, 5.2)])];
    }
    if (spec.outfit.style === 'blazer_tie') {
      const shirtVTrack = animShapeLinear(
        evaluated.map((e) => {
          const [nx, ny] = e.spine.neckTop;
          const [cx, cy] = e.spine.chestCenter;
          return {
            t: e.t,
            s: cleanShape({
              c: true,
              v: [[nx - 9, ny + 1], [nx + 9, ny + 1], [cx, cy + 16]],
              i: Array(3).fill([0, 0]) as Vec2[],
              o: Array(3).fill([0, 0]) as Vec2[],
            }),
          };
        }),
      );
      const tieTrack = animShapeLinear(
        evaluated.map((e) => {
          const [nx, ny] = e.spine.neckTop;
          const [cx, cy] = e.spine.chestCenter;
          return {
            t: e.t,
            s: cleanShape({
              c: true,
              v: [[nx - 2.6, ny + 4], [nx + 2.6, ny + 4], [cx + 3.4, cy + 12], [cx, cy + 18], [cx - 3.4, cy + 12]],
              i: Array(5).fill([0, 0]) as Vec2[],
              o: Array(5).fill([0, 0]) as Vec2[],
            }),
          };
        }),
      );
      return [
        grp('BlazerTie', [shPath(tieTrack), ...(sw > 0 ? [st(edgeOf(accent), sw * 0.7)] : []), { ty: 'fl', c: stProp(accent.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        grp('BlazerShirtV', [shPath(shirtVTrack), ...(sw > 0 ? [st(edgeOf(top), sw * 0.75)] : []), { ty: 'fl', c: stProp(WHITE), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
      ];
    }
    if (spec.outfit.style === 'denim_overalls') {
      const bibTrack = animShapeLinear(
        evaluated.map((e) => {
          const [cx, cy] = e.spine.chestCenter;
          const [px, py] = e.spine.pelvisCenter;
          const wTop = arch.shoulderHalfW * 0.62;
          const wBot = arch.hipHalfW * 0.90;
          return {
            t: e.t,
            s: cleanShape({
              c: true,
              v: [[cx - wTop, cy - 6], [cx + wTop, cy - 6], [px + wBot, py + 4], [px - wBot, py + 4]],
              i: Array(4).fill([0, 0]) as Vec2[],
              o: Array(4).fill([0, 0]) as Vec2[],
            }),
          };
        }),
      );
      const strapL = animShapeLinear(
        evaluated.map((e) => {
          const s = e.spine.shoulderR;
          const [cx, cy] = e.spine.chestCenter;
          return { t: e.t, s: cleanShape({ c: false, v: [[s[0] + 5, s[1] - 6], [cx - arch.shoulderHalfW * 0.45, cy - 4]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }) };
        }),
      );
      const strapR = animShapeLinear(
        evaluated.map((e) => {
          const s = e.spine.shoulderL;
          const [cx, cy] = e.spine.chestCenter;
          return { t: e.t, s: cleanShape({ c: false, v: [[s[0] - 5, s[1] - 6], [cx + arch.shoulderHalfW * 0.45, cy - 4]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }) };
        }),
      );
      return [
        grp('OverallStrapL', [shPath(strapL), st(bottom.base, 4.6)]),
        grp('OverallStrapR', [shPath(strapR), st(bottom.base, 4.6)]),
        grp('OverallBib', [shPath(bibTrack), ...(sw > 0 ? [st(edgeOf(bottom), sw * 0.85)] : []), { ty: 'fl', c: stProp(bottom.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
      ];
    }
    if (spec.outfit.style === 'coat_collar') {
      const collarTrack = animShapeLinear(
        evaluated.map((e) => {
          const [nx, ny] = e.spine.neckTop;
          return {
            t: e.t,
            s: cleanShape({
              c: true,
              v: [[nx - 12, ny + 1], [nx, ny + 9], [nx + 12, ny + 1], [nx + 7, ny + 13], [nx, ny + 9], [nx - 7, ny + 13]],
              i: Array(6).fill([0, 0]) as Vec2[],
              o: Array(6).fill([0, 0]) as Vec2[],
            }),
          };
        }),
      );
      return [grp('Collar', [shPath(collarTrack), ...(sw > 0 ? [st(edgeOf(accent), sw * 0.8)] : []), { ty: 'fl', c: stProp(accent.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }])];
    }
    return [];
  };

  // Facial hair (Grand sweeping handlebar mustache or lush beard!)
  const buildFacialHairShapes = () => {
    const fh = spec.face.facialHair;
    if (fh === 'handlebar_grand') {
      const leftW: BezierShape = {
        c: true,
        v: [[1, MOUTH_Y - 5], [-10, MOUTH_Y - 7], [-26, MOUTH_Y - 4], [-42, MOUTH_Y - 2], [-52, MOUTH_Y - 12], [-44, MOUTH_Y + 2], [-25, MOUTH_Y + 4], [-9, MOUTH_Y + 1], [1, MOUTH_Y]],
        i: [[0, 0], [4, 0], [6, -1], [6, 0], [2, 6], [-6, 0], [-7, 0], [-4, 1], [0, 0]],
        o: [[-4, -1], [-6, 1], [-6, 1], [-4, -4], [2, 6], [6, 1], [7, -1], [4, -1], [0, 0]],
      };
      const rightW: BezierShape = {
        c: true,
        v: [[-1, MOUTH_Y - 5], [10, MOUTH_Y - 7], [26, MOUTH_Y - 4], [42, MOUTH_Y - 2], [52, MOUTH_Y - 12], [44, MOUTH_Y + 2], [25, MOUTH_Y + 4], [9, MOUTH_Y + 1], [-1, MOUTH_Y]],
        i: [[0, 0], [-4, 0], [-6, -1], [-6, 0], [-2, 6], [6, 0], [7, 0], [4, 1], [0, 0]],
        o: [[4, -1], [6, 1], [6, 1], [4, -4], [-2, 6], [-6, 1], [-7, -1], [-4, -1], [0, 0]],
      };
      return [
        styledShape('StacheL', leftW, facialHair.base, edgeOf(facialHair), sw * 0.85),
        styledShape('StacheR', rightW, facialHair.base, edgeOf(facialHair), sw * 0.85),
      ];
    }
    if (fh === 'full_beard') {
      return [styledShape('BeardStache', buildOval(0, MOUTH_Y - 5.2, 14.0, 4.0), facialHair.base, edgeOf(facialHair), sw * 0.8)];
    }
    if (fh === 'chevron_stache') {
      return [styledShape('ChevronStache', buildOval(0, MOUTH_Y - 2.6, 12.2, 3.2), facialHair.base, edgeOf(facialHair), sw * 0.72)];
    }
    return [];
  };

  // Glasses (round, square, or tinted retro shades with crisp diagonal shine!)
  const buildGlassesShapes = () => {
    if (spec.face.glasses === 'none') return [];
    const r = EYE_RX + 2.4;
    const bridge: BezierShape = { c: false, v: [[-EYE_DX + r, EYE_Y], [0, EYE_Y - 1.5], [EYE_DX - r, EYE_Y]], i: [[0, 0], [-2, 0], [0, 0]], o: [[0, 0], [2, 0], [0, 0]] };
    if (spec.face.glasses === 'retro_shades') {
      const shadeRect = (cx: number): BezierShape =>
        cleanShape({
          c: true,
          v: [[cx - r * 1.15, EYE_Y - r * 0.72], [cx + r * 1.15, EYE_Y - r * 0.72], [cx + r * 0.95, EYE_Y + r * 0.84], [cx - r * 0.95, EYE_Y + r * 0.84]],
          i: [[-2, 2], [-2, -2], [2, -2], [2, 2]],
          o: [[2, -2], [2, 2], [-2, 2], [-2, -2]],
        });
      const shine = (cx: number): BezierShape =>
        cleanShape({
          c: false,
          v: [[cx - r * 0.55, EYE_Y - r * 0.42], [cx + r * 0.25, EYE_Y + r * 0.46]],
          i: [[0, 0], [0, 0]],
          o: [[0, 0], [0, 0]],
        });
      return [
        grp('ShadeShineL', [shPath(stProp(shine(-EYE_DX))), st(WHITE, 2.0)]),
        grp('ShadeShineR', [shPath(stProp(shine(EYE_DX))), st(WHITE, 2.0)]),
        grp('ShadeBridge', [shPath(stProp(cleanShape(bridge))), st(glassesCol, 2.8)]),
        styledShape('ShadeL', shadeRect(-EYE_DX), [0.16, 0.14, 0.28, 1], glassesCol, 2.4),
        styledShape('ShadeR', shadeRect(EYE_DX), [0.16, 0.14, 0.28, 1], glassesCol, 2.4),
      ];
    }
    if (spec.face.glasses === 'square') {
      const sq = (cx: number): BezierShape =>
        cleanShape({
          c: true,
          v: [[cx - r, EYE_Y - r * 0.82], [cx + r, EYE_Y - r * 0.82], [cx + r, EYE_Y + r * 0.82], [cx - r, EYE_Y + r * 0.82]],
          i: [[-1.8, 1.8], [-1.8, -1.8], [1.8, -1.8], [1.8, 1.8]],
          o: [[1.8, -1.8], [1.8, 1.8], [-1.8, 1.8], [-1.8, -1.8]],
        });
      return [
        grp('GlassBridge', [shPath(stProp(cleanShape(bridge))), st(glassesCol, 2.3)]),
        grp('GlassL', [shPath(stProp(sq(-EYE_DX))), st(glassesCol, 2.3)]),
        grp('GlassR', [shPath(stProp(sq(EYE_DX))), st(glassesCol, 2.3)]),
      ];
    }
    return [
      grp('GlassBridge', [shPath(stProp(cleanShape(bridge))), st(glassesCol, 2.2)]),
      grp('GlassL', [shPath(stProp(cleanShape(buildOval(-EYE_DX, EYE_Y, r, r)))), st(glassesCol, 2.2)]),
      grp('GlassR', [shPath(stProp(cleanShape(buildOval(EYE_DX, EYE_Y, r, r)))), st(glassesCol, 2.2)]),
    ];
  };

  // 5 Distinct Signature Eye Personalities!
  const buildEyesBase = () => {
    const mk = (cx: number, tag: string) => {
      if (resolvedEyeStyle === 'vinyl_gloss') {
        return [
          filled(`GlintA${tag}`, buildOval(cx - 2.3, EYE_Y - 2.8, 2.5, 2.5), WHITE),
          filled(`GlintB${tag}`, buildOval(cx + 2.1, EYE_Y + 2.4, 1.15, 1.15), WHITE, 88),
          filled(`IrisBounce${tag}`, buildOval(cx, EYE_Y + 3.0, EYE_RX * 0.68, EYE_RY * 0.36), iris.lit, 92),
          filled(`VinylOrb${tag}`, buildOval(cx, EYE_Y, EYE_RX, EYE_RY), VINYL_DARK),
        ];
      }
      if (resolvedEyeStyle === 'bento_iris') {
        return [
          filled(`Glint${tag}`, buildOval(cx - 1.6, EYE_Y - 1.9, 1.6, 1.6), WHITE),
          filled(`Pupil${tag}`, buildOval(cx, EYE_Y + 0.2, 2.5, 2.7), PUPIL),
          filled(`Iris${tag}`, buildOval(cx, EYE_Y + 0.2, 4.4, 4.6), iris.base),
          filled(`Sclera${tag}`, buildOval(cx, EYE_Y, EYE_RX, EYE_RY), [0.99, 0.98, 0.96, 1]),
        ];
      }
      if (resolvedEyeStyle === 'minimal_dot') {
        return [
          filled(`DotGlint${tag}`, buildOval(cx - 1.2, EYE_Y - 1.6, 1.4, 1.4), WHITE),
          filled(`DotEye${tag}`, buildOval(cx, EYE_Y, EYE_RX, EYE_RY), PUPIL),
        ];
      }
      if (resolvedEyeStyle === 'editorial_spark') {
        const outerSide = tag === 'L' ? -1 : 1;
        const lashArc: BezierShape = showWingedLashes
          ? {
              c: false,
              v: [
                [cx - EYE_RX * 0.9 * outerSide, EYE_Y - 1.2],
                [cx, EYE_Y - EYE_RY - 0.8],
                [cx + (EYE_RX + 3.2) * outerSide, EYE_Y - 2.6],
              ],
              i: [[0, 0], [-EYE_RX * 0.55 * outerSide, 0], [-2.2 * outerSide, 0.8]],
              o: [[1.6 * outerSide, -1.8], [EYE_RX * 0.55 * outerSide, 0], [0, 0]],
            }
          : {
              c: false,
              v: [[cx - EYE_RX - 1.4, EYE_Y - 1.0], [cx, EYE_Y - EYE_RY - 0.8], [cx + EYE_RX + 1.4, EYE_Y - 1.0]],
              i: [[0, 0], [-EYE_RX * 0.65, 0], [0, -1.8]],
              o: [[0, -1.8], [EYE_RX * 0.65, 0], [0, 0]],
            };
        return [
          ...(isInk || showWingedLashes ? [grp(`UpperLash${tag}`, [shPath(stProp(cleanShape(lashArc))), st(INK_PLUM, showWingedLashes ? 2.8 : 3.1)])] : []),
          filled(`Glint${tag}`, buildOval(cx - 1.8, EYE_Y - 2.3, 1.9, 1.9), WHITE),
          filled(`Pupil${tag}`, buildOval(cx, EYE_Y + 0.4, 2.8, 3.2), PUPIL),
          filled(`Iris${tag}`, buildOval(cx, EYE_Y + 0.5, 4.6, 5.0), iris.base),
          styledShape(`Sclera${tag}`, buildOval(cx, EYE_Y, EYE_RX, EYE_RY), WHITE, edgeOf(skin), sw * 0.72),
        ];
      }
      // `pop_glass`
      return [
        filled(`Glint${tag}`, buildOval(cx - 1.8, EYE_Y - 2.4, 2.0, 2.0), WHITE),
        filled(`Pupil${tag}`, buildOval(cx, EYE_Y + 0.4, 3.2, 3.8), PUPIL),
        filled(`IrisGlow${tag}`, buildOval(cx, EYE_Y + 2.2, 4.2, 2.6), iris.lit, 78),
        styledShape(`Sclera${tag}`, buildOval(cx, EYE_Y, EYE_RX, EYE_RY), WHITE, WHITE, 0),
      ];
    };
    return [...mk(-EYE_DX, 'L'), ...mk(EYE_DX, 'R')];
  };

  // Distinct Style-Matched Nose Builder!
  const buildNoseShapes = () => {
    if (isVinyl) {
      return [
        filled('NoseGloss', buildOval(-1.1, EYE_Y + 6.4, 1.3, 0.9), WHITE, 82),
        filled('NoseVinyl', buildOval(0, EYE_Y + 7.4, 3.6, 2.6), skin.shade),
      ];
    }
    if (isBento) {
      const wedge: BezierShape = cleanShape({
        c: true,
        v: [[-1.0, EYE_Y + 3.0], [3.6, EYE_Y + 9.2], [-2.8, EYE_Y + 9.4]],
        i: [[0, 0], [0, -1], [-1, 0]],
        o: [[1, 1], [-1, 0], [0, -1]],
      });
      return [filled('NoseBento', wedge, skin.shade)];
    }
    if (isInk) {
      const hook: BezierShape = cleanShape({
        c: false,
        v: [[-1.2, EYE_Y + 3.4], [3.2, EYE_Y + 7.4], [-1.4, EYE_Y + 9.4]],
        i: [[0, 0], [0, -2.2], [1.8, 0]],
        o: [[1.4, 1.2], [0, 1.8], [0, 0]],
      });
      return [grp('NoseInk', [shPath(stProp(hook)), st(INK_PLUM, 2.2)])];
    }
    return [styledShape('Nose', buildOval(0, EYE_Y + 7.2, isPopBlock ? 3.8 : 4.6, isPopBlock ? 2.8 : 3.6), skin.shade, edgeOf(skin), sw * 0.72)];
  };

  // Distinct Style-Matched Eyebrow Builder (Bento = bold filled sculpted geometric block!)
  const buildBrowShapes = (nm: string) => {
    if (isBento) {
      return [filled(nm, buildOval(0, -0.4, 6.4, 2.4), browCol)];
    }
    return [
      grp(nm, [
        shPath(stProp(cleanShape({ c: false, v: [[-5.6, 0.5], [0, -1.2], [5.6, 0.5]], i: [[0, 0], [-2.8, 0], [-1.5, -0.5]], o: [[1.5, -0.5], [2.8, 0], [0, 0]] }))),
        st(browCol, isPopBlock ? 3.2 : isVinyl ? 3.4 : 2.8),
      ]),
    ];
  };

  // Distinct Style-Matched Head Volume Stack!
  const buildHeadBaseShapes = () => {
    if (isVinyl) {
      // Genuine 2.5D Sculpted Collectible Vinyl Curvature (base shade → lifted lit dome → soft glow → bright specular pill!)
      const innerDome = buildHeadSilhouette(effectiveHeadShape, headRx * 0.93, headRy * 0.92, HEAD_CY - 1.5);
      return [
        filled('HeadVinylSpec', buildOval(-headRx * 0.42, HEAD_CY - headRy * 0.42, headRx * 0.24, headRy * 0.12, -0.42), WHITE, 76),
        filled('HeadVinylLit', buildOval(-headRx * 0.26, HEAD_CY - headRy * 0.24, headRx * 0.54, headRy * 0.54, -0.2), skin.lit, 46),
        filled('HeadVinylCore', innerDome, skin.base),
        filled('HeadVinylShade', headShape, skin.shade),
      ];
    }
    if (isBento) {
      // Tactile Paper-Cut Diagonal 2-Tone Shadow Plane on right half of head!
      const shadowFacet = cleanShape({
        c: true,
        v: [[headRx * 0.12, HEAD_CY - headRy * 0.92], [headRx * 0.96, HEAD_CY - headRy * 0.22], [headRx * 0.90, HEAD_CY + headRy * 0.66], [0, HEAD_CY + headRy * 0.98], [headRx * 0.22, HEAD_CY + headRy * 0.14]],
        i: [[-4, 0], [0, -headRy * 0.35], [4, -headRy * 0.32], [headRx * 0.45, 0], [0, 10]],
        o: [[headRx * 0.42, 0], [0, headRy * 0.38], [-6, 12], [-2, -14], [0, -14]],
      });
      return [
        filled('HeadBentoLit', buildOval(-headRx * 0.46, HEAD_CY - headRy * 0.36, headRx * 0.28, headRy * 0.42, -0.22), skin.lit, 54),
        filled('HeadBentoFacet', shadowFacet, skin.shade, 52),
        filled('HeadMain', headShape, skin.base),
      ];
    }
    if (isInk) {
      // Warm Indie Ink with crisp lower-jaw cel-shadow crescent!
      const jawShade = cleanShape({
        c: true,
        v: [[-headRx * 0.82, HEAD_CY + headRy * 0.46], [0, HEAD_CY + headRy * 0.72], [headRx * 0.84, HEAD_CY + headRy * 0.36], [headRx * 0.74, HEAD_CY + headRy * 0.78], [0, HEAD_CY + headRy * 0.98], [-headRx * 0.74, HEAD_CY + headRy * 0.78]],
        i: [[0, 0], [-14, 0], [0, 0], [4, -8], [18, 0], [-4, 8]],
        o: [[10, 6], [14, 0], [2, 10], [-6, 8], [-18, 0], [-4, -8]],
      });
      return [
        filled('HeadLit', buildOval(-headRx * 0.28, HEAD_CY - headRy * 0.28, headRx * 0.44, headRy * 0.46, -0.2), skin.lit, 38),
        filled('HeadCelShade', jawShade, skin.shade, 52),
        styledShape('HeadMain', headShape, skin.base, edgeOf(skin), sw),
      ];
    }
    return [
      filled('HeadLit', buildOval(-headRx * 0.28, HEAD_CY - headRy * 0.25, headRx * 0.48, headRy * 0.52, -0.2), skin.lit, isPopBlock ? 38 : 32),
      styledShape('HeadMain', headShape, skin.base, edgeOf(skin), sw),
    ];
  };

  // Style-Matched Cheeks (Editorial Ink adds hand-drawn blush hatch marks; Vinyl adds gloss dot!)
  const buildCheekShapes = () => {
    const cx = headRx * 0.56;
    const cy = EYE_Y + (isVinyl ? 9.8 : 9.2);
    if (isInk) {
      const hatch = (x: number, tag: string) =>
        grp(tag, [
          shPath(stProp(cleanShape({ c: false, v: [[x - 2.2, cy + 1.8], [x + 0.8, cy - 2.0]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }))),
          st(cheek, 1.5),
        ]);
      return [
        hatch(-cx - 2.2, 'HatchL1'),
        hatch(-cx + 1.6, 'HatchL2'),
        hatch(cx - 1.6, 'HatchR1'),
        hatch(cx + 2.2, 'HatchR2'),
        filled('CheekL', buildOval(-cx, cy, 5.6, 3.2), cheek, 48),
        filled('CheekR', buildOval(cx, cy, 5.6, 3.2), cheek, 48),
      ];
    }
    if (isVinyl) {
      return [
        filled('CheekDotL', buildOval(-cx - 1.4, cy - 0.8, 1.4, 0.9), WHITE, 76),
        filled('CheekDotR', buildOval(cx - 1.4, cy - 0.8, 1.4, 0.9), WHITE, 76),
        filled('CheekL', buildOval(-cx, cy, 6.2, 3.8), cheek, 62),
        filled('CheekR', buildOval(cx, cy, 6.2, 3.8), cheek, 62),
      ];
    }
    return [
      filled('CheekL', buildOval(-cx, cy, 5.2, 3.0), cheek, 52),
      filled('CheekR', buildOval(cx, cy, 5.2, 3.0), cheek, 52),
    ];
  };

  // Optional Wrist Cuff OR Colorful Stacked Bangles!
  const buildHandShapes = (tag: string) => [
    ...(spec.outfit.bangles
      ? [
          styledShape(`Bangle3${tag}`, buildOval(0, -5.8, arch.armRadius * 1.02, 1.8), accent.base, edgeOf(accent), sw * 0.45),
          styledShape(`Bangle2${tag}`, buildOval(0, -3.6, arch.armRadius * 1.02, 1.8), bottom.base, edgeOf(bottom), sw * 0.45),
          styledShape(`Bangle1${tag}`, buildOval(0, -1.4, arch.armRadius * 1.02, 1.8), top.base, edgeOf(top), sw * 0.45),
        ]
      : resolvedSleeves === 'long' && (isBento || isVinyl)
        ? [filled(`Cuff${tag}`, buildOval(0, -3.0, arch.armRadius * 0.98, 2.8), accent.base)]
        : resolvedSleeves === 'long' && isInk
          ? [styledShape(`Cuff${tag}`, buildOval(0, -3.0, arch.armRadius * 0.98, 3.0), top.lit, edgeOf(top), sw * 0.72)]
          : []),
    ...(isVinyl ? [filled(`HandGloss${tag}`, buildOval(-1.6, 1.8, 2.2, 1.4), WHITE, 64)] : []),
    styledShape(`Mitten${tag}`, buildOval(0, 3.2, arch.armRadius * 0.96, arch.armRadius * 1.14), skin.base, edgeOf(skin), sw * 0.85),
  ];

  // Earring Helper (supports Jhumka Pair, Pearl Studs, Hoop Pair, Single Gold Hoop!)
  const buildEarringShapes = (side: -1 | 1, tag: string) => {
    const goldFill: RGBA = [0.95, 0.78, 0.30, 1];
    const goldEdge: RGBA = [0.55, 0.36, 0.10, 1];
    if (resolvedEarrings === 'jhumka_pair') {
      const bell = cleanShape({
        c: true,
        v: [[0.6 * side, 5.2], [4.6 * side, 11.4], [0.6 * side, 12.6], [-3.4 * side, 11.4]],
        i: [[-1.5, 0], [0, -2.5], [2.4, 0], [0, 2.5]],
        o: [[1.5, 0], [0, 1.5], [-2.4, 0], [0, -2.5]],
      });
      return [
        filled(`JhumkaBeadL${tag}`, buildOval(-1.8 * side, 13.2, 1.2, 1.2), goldFill),
        filled(`JhumkaBeadM${tag}`, buildOval(0.6 * side, 13.8, 1.2, 1.2), goldFill),
        filled(`JhumkaBeadR${tag}`, buildOval(3.0 * side, 13.2, 1.2, 1.2), goldFill),
        styledShape(`JhumkaBell${tag}`, bell, goldFill, goldEdge, Math.max(1.2, sw * 0.55)),
        styledShape(`JhumkaStud${tag}`, buildOval(0.6 * side, 4.4, 2.0, 2.0), goldFill, goldEdge, Math.max(1.0, sw * 0.5)),
      ];
    }
    if (resolvedEarrings === 'pearl_studs') {
      return [styledShape(`Pearl${tag}`, buildOval(0.8 * side, 5.0, 2.6, 2.6), [0.98, 0.96, 0.92, 1], [0.62, 0.58, 0.54, 1], 1.1)];
    }
    if (resolvedEarrings === 'hoop_pair' || (resolvedEarrings === 'gold_hoop_single' && side === 1)) {
      return [styledShape(`GoldHoop${tag}`, buildOval(1.5 * side, 7.5, 3.2, 3.8), goldFill, goldEdge, 1.5)];
    }
    return [];
  };

  // Short-Sleeve Shoulder Cap Track (clean capped blouse sleeve when sleeveStyle === 'short_bare'!)
  const makeShortSleeveLayer = (ind: number, nm: string, side: -1 | 1) =>
    makeLayer({
      ind,
      nm,
      op: FLUID_TOTAL_FRAMES,
      p: animVec(
        evaluated.map((e) => {
          const arm = side === -1 ? e.armR : e.armL;
          return { t: e.t, s: [arm.root[0], arm.root[1], 0], ease: 'linear' };
        }),
      ),
      r: animScalar(
        evaluated.map((e) => {
          const arm = side === -1 ? e.armR : e.armL;
          const ang = (Math.atan2(-(arm.mid[0] - arm.root[0]), arm.mid[1] - arm.root[1]) * 180) / Math.PI;
          return { t: e.t, s: r2(ang), ease: 'linear' };
        }),
      ),
      shapes: [
        styledShape(`${nm}Trim`, buildOval(0, 12.2, arch.armRadius * 1.16, 2.2), accent.base, edgeOf(accent), sw * 0.55),
        styledShape(`${nm}Cap`, buildOval(0, 5.5, arch.armRadius * 1.24, 9.2), top.base, edgeOf(top), sw * 0.85),
      ],
    });

  // Flowing Animated Skirt / Saree / Lehenga Lower Drape (moves smoothly with hips & ankles!)
  const buildSkirtDrapeShapes = () => {
    const skirtColor = spec.outfit.style === 'pleated_dress' ? top : bottom;
    const flare = spec.outfit.style === 'lehenga_set' ? 19 : 14;
    const skirtTrack = animShapeLinear(
      evaluated.map((e) => {
        const hR = e.spine.hipR;
        const hL = e.spine.hipL;
        const fR = e.legR.end;
        const fL = e.legL.end;
        const hemY = Math.min(fR[1], fL[1]) + 1.5;
        const sway = e.act.hipSwayX * 0.38;
        return {
          t: e.t,
          s: cleanShape({
            c: true,
            v: [
              [hR[0] - 2, hR[1] - 5],
              [hL[0] + 2, hL[1] - 5],
              [Math.max(hL[0] + flare, fL[0] + 13) + sway, hemY],
              [(fR[0] + fL[0]) * 0.5 + sway, hemY + 4],
              [Math.min(hR[0] - flare, fR[0] - 13) + sway, hemY],
            ],
            i: [[0, 0], [-6, 0], [0, -10], [12, 0], [0, 10]],
            o: [[6, 0], [0, 10], [-10, 4], [-12, 0], [0, -10]],
          }),
        };
      }),
    );
    const hemBandTrack = animShapeLinear(
      evaluated.map((e) => {
        const hR = e.spine.hipR;
        const hL = e.spine.hipL;
        const fR = e.legR.end;
        const fL = e.legL.end;
        const hemY = Math.min(fR[1], fL[1]) + 1.5;
        const sway = e.act.hipSwayX * 0.38;
        const xR = Math.min(hR[0] - flare + 0.5, fR[0] - 12.5) + sway;
        const xL = Math.max(hL[0] + flare - 0.5, fL[0] + 12.5) + sway;
        return {
          t: e.t,
          s: cleanShape({
            c: true,
            v: [[xR, hemY - 6.5], [(xR + xL) * 0.5, hemY - 3.5], [xL, hemY - 6.5], [xL, hemY], [(xR + xL) * 0.5, hemY + 3.5], [xR, hemY]],
            i: [[0, 0], [-10, 0], [0, 0], [0, -2], [10, 0], [0, 2]],
            o: [[0, 0], [10, 0], [0, 2], [0, 0], [-10, 0], [0, -2]],
          }),
        };
      }),
    );
    const pleatTrack = animShapeLinear(
      evaluated.map((e) => {
        const [px, py] = e.spine.pelvisCenter;
        const hemY = Math.min(e.legR.end[1], e.legL.end[1]) - 3;
        return {
          t: e.t,
          s: cleanShape({
            c: false,
            v: [[px - 2, py - 2], [px - 3, (py + hemY) * 0.5], [px - 4, hemY]],
            i: [[0, 0], [0, -4], [0, -4]],
            o: [[0, 4], [0, 4], [0, 0]],
          }),
        };
      }),
    );
    return [
      grp('SkirtPleat', [shPath(pleatTrack), st(skirtColor.shade, 2.2)]),
      grp('SkirtHemGold', [shPath(hemBandTrack), ...(sw > 0 ? [st(edgeOf(accent), sw * 0.65)] : []), { ty: 'fl', c: stProp(accent.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
      grp('SkirtMain', [shPath(skirtTrack), ...(sw > 0 ? [st(edgeOf(skirtColor), sw)] : []), { ty: 'fl', c: stProp(skirtColor.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
    ];
  };

  // Style-Matched Bento Cut Torso Right Shadow Plane!
  const buildTorsoBentoFacet = () =>
    isBento
      ? [
          grp('TorsoBentoFacet', [
            shPath(
              animShapeLinear(
                evaluated.map((e) => {
                  const [cx, cy] = e.spine.chestCenter;
                  const [px, py] = e.spine.pelvisCenter;
                  const sL = e.spine.shoulderL;
                  const hL = e.spine.hipL;
                  return {
                    t: e.t,
                    s: cleanShape({
                      c: true,
                      v: [[cx + 2, cy - 12], [sL[0], sL[1] - 3], [hL[0], hL[1] + 2], [px + 2, py + 4]],
                      i: [[0, 0], [-6, -2], [0, -8], [4, 0]],
                      o: [[6, 0], [0, 8], [-4, 2], [0, -8]],
                    }),
                  };
                }),
              ),
            ),
            { ty: 'fl', c: stProp(top.shade), o: stProp(48), r: 1, bm: 0, nm: 'F' },
          ]),
        ]
      : [];

  const ID_HEAD = 100;
  const ID_FACE_25D = 101;
  const ID_NOSE_25D = 102;
  const ID_HAIR_F = 103;
  const ID_HAIR_B = 104;

  // Surgical Bespoke Accent Vector Compiler (Catmull-Rom smooth polygons OR clean 2-point lines!)
  const compileAccentShapes = (slot: BespokeAccentSlotV2, baseOffsetY = 0): unknown[] => {
    const list = (spec.customAccents ?? []).filter((a) => !a.hidden && a.slot === slot && Array.isArray(a.points) && a.points.length >= 2);
    if (!list.length) return [];
    return list.map((acc, idx) => {
      const sc = typeof acc.scale === 'number' && Number.isFinite(acc.scale) && acc.scale > 0.1 ? Math.min(3, acc.scale) : 1;
      const ox = Number.isFinite(acc.offsetX) ? Number(acc.offsetX) : 0;
      const oy = (Number.isFinite(acc.offsetY) ? Number(acc.offsetY) : 0) + baseOffsetY;
      const pts: Vec2[] = acc.points
        .filter((p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
        .map(([px, py]) => [r2(px * sc + ox), r2(py * sc + oy)] as Vec2);
      if (pts.length < 2) return null;

      const closed = acc.closed !== false && pts.length >= 3;
      const n = pts.length;
      const v: Vec2[] = pts;
      const iT: Vec2[] = [];
      const oT: Vec2[] = [];
      if (n === 2) {
        iT.push([0, 0], [0, 0]);
        oT.push([0, 0], [0, 0]);
      } else {
        for (let k = 0; k < n; k++) {
          const prev = closed ? pts[(k - 1 + n) % n] : pts[Math.max(0, k - 1)];
          const next = closed ? pts[(k + 1) % n] : pts[Math.min(n - 1, k + 1)];
          const tx = (next[0] - prev[0]) * 0.16;
          const ty = (next[1] - prev[1]) * 0.16;
          iT.push([r2(-tx), r2(-ty)]);
          oT.push([r2(tx), r2(ty)]);
        }
      }
      const shape = cleanShape({ c: closed, v, i: iT, o: oT });
      const ramp = deriveOklchRamp(acc.fillHex || '#FFD23F');
      const strokeCol = acc.strokeHex ? hexToRgba(acc.strokeHex, 1) : edgeOf(ramp);
      const strokeW = typeof acc.strokeWidth === 'number' && Number.isFinite(acc.strokeWidth) ? acc.strokeWidth : sw > 0 ? sw * 0.8 : acc.noFill || !closed ? 2.4 : 0;
      const nm = `Accent_${slot}_${idx}`;
      if (acc.noFill || !closed) {
        return grp(nm, [shPath(stProp(shape)), st(strokeCol, Math.max(1.2, strokeW))]);
      }
      return styledShape(nm, shape, ramp.base, strokeCol, strokeW);
    }).filter(Boolean);
  };

  const headFrontAccents = compileAccentShapes('head_front', HEAD_CY);
  const headBackAccents = compileAccentShapes('head_back', HEAD_CY);
  const torsoAccents = compileAccentShapes('torso', 0);
  const handAccents = compileAccentShapes('right_hand', 0);

  const headPosTrack = animVec(evaluated.map((e) => ({ t: e.t, s: [e.spine.neckTop[0], e.spine.neckTop[1], 0], ease: 'linear' })));
  const headRotTrack = animScalar(evaluated.map((e) => ({ t: e.t, s: e.spine.headRotDeg + e.act.headExtraRotDeg, ease: 'linear' })));

  const groundY = Math.min(222, arch.pelvisRestY + arch.legLen1 + arch.legLen2 + 4);

  const layers = [
    // FX Sparkles
    makeLayer({
      ind: 1, nm: 'FX_Sparkles', op: FLUID_TOTAL_FRAMES,
      o: animScalar(evaluated.map((e) => ({ t: e.t, s: e.act.sparkleOpa, ease: 'linear' }))),
      shapes: [
        filled('S1', mkStar(46, 52, 9.5), FX_GOLD),
        filled('S2', mkStar(194, 48, 10.5), FX_CORAL),
        filled('S3', mkStar(184, 104, 7.2), FX_MINT),
      ],
    }),

    // Front Right Hand Prop + Bespoke Hand Accents (welded directly to curved IK wrist!)
    ...(hasRightProp || handAccents.length > 0
      ? [
          makeLayer({
            ind: 8, nm: 'Prop_RightHand', op: FLUID_TOTAL_FRAMES,
            p: animVec(evaluated.map((e) => ({ t: e.t, s: [e.armR.end[0], e.armR.end[1], 0], ease: 'linear' }))),
            r: animScalar(evaluated.map((e) => ({
              t: e.t,
              s: spec.rightProp === 'coffee_cup' || spec.rightProp === 'vinyl_disc' ? e.armR.endAngleDeg * 0.16 : e.armR.endAngleDeg,
              ease: 'linear',
            }))),
            shapes: [...handAccents, ...buildPropShapes()],
          }),
        ]
      : []),

    // Front Curved Arm (Viewer-Left / Right Arm) + Optional Short Sleeve Cap + Hand/Bangles
    ...(resolvedSleeves === 'short_bare' ? [makeShortSleeveLayer(9, 'ShortSleeve_R', -1)] : []),
    makeLayer({
      ind: 10, nm: 'Hand_R', op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [e.armR.end[0], e.armR.end[1], 0], ease: 'linear' }))),
      r: animScalar(evaluated.map((e) => ({ t: e.t, s: e.armR.endAngleDeg, ease: 'linear' }))),
      shapes: buildHandShapes('R'),
    }),
    makeLayer({
      ind: 11, nm: 'CurvedArm_R', op: FLUID_TOTAL_FRAMES,
      shapes: makeCurvedLimbShapes('ArmR', (e) => e.armR, armRamp, arch.armRadius * 1.95),
    }),

    // ── 2.5D HEAD & ACTING FACE RIG ──
    makeLayer({
      ind: 20, nm: 'Head_HairFront', parent: ID_HAIR_F, op: FLUID_TOTAL_FRAMES,
      shapes: [
        ...headFrontAccents,
        ...hairMods.front,
        ...(spec.face.foreheadMark === 'tilak'
          ? [
              grp('Tilak', [
                shPath(stProp(cleanShape({ c: false, v: [[-4.8, HEAD_CY - headRy * 0.62], [-3.8, HEAD_CY - headRy * 0.34], [0, HEAD_CY - headRy * 0.28], [3.8, HEAD_CY - headRy * 0.34], [4.8, HEAD_CY - headRy * 0.62]], i: [[0, 0], [-1, -2], [-2, 0], [1, -2], [0, 0]], o: [[0, 2], [1, 2], [2, 0], [1, -2], [0, 0]] }))),
                st([0.62, 0.42, 0.18, 1], 1.7),
              ]),
              filled('TilakDot', buildOval(0, HEAD_CY - headRy * 0.48, 1.8, 3.2), [0.95, 0.80, 0.36, 1]),
            ]
          : []),
        ...(spec.face.foreheadMark === 'bindi_red'
          ? [styledShape('BindiRed', buildOval(0, EYE_Y - EYE_RY - 4.2, 2.7, 2.7), [0.74, 0.12, 0.22, 1], [0.42, 0.05, 0.12, 1], sw * 0.4)]
          : []),
        ...(spec.face.foreheadMark === 'bindi_gold'
          ? [styledShape('BindiGold', buildOval(0, EYE_Y - EYE_RY - 4.2, 2.7, 2.7), [0.96, 0.78, 0.28, 1], [0.58, 0.40, 0.12, 1], sw * 0.4)]
          : []),
      ],
    }),
    ...(spec.face.glasses !== 'none'
      ? [makeLayer({ ind: 21, nm: 'Face_Glasses25D', parent: ID_FACE_25D, op: FLUID_TOTAL_FRAMES, shapes: buildGlassesShapes() })]
      : []),

    // High-Parallax Nose & Mustache Layer (1.35x depth shift during 2.5D turns!)
    makeLayer({
      ind: 22, nm: 'Face_NoseMustache25D', parent: ID_NOSE_25D, op: FLUID_TOTAL_FRAMES,
      shapes: [
        ...buildFacialHairShapes(),
        ...buildNoseShapes(),
      ],
    }),

    // Expressive Asymmetric Brows (independently lifted & tilted!)
    makeLayer({
      ind: 23, nm: 'Face_BrowL', parent: ID_FACE_25D, op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [-EYE_DX, EYE_Y - EYE_RY - 3.6 - e.act.browLiftL, 0], ease: 'linear' }))),
      r: animScalar(evaluated.map((e) => ({ t: e.t, s: e.act.browTiltL, ease: 'linear' }))),
      shapes: buildBrowShapes('BL'),
    }),
    makeLayer({
      ind: 24, nm: 'Face_BrowR', parent: ID_FACE_25D, op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [EYE_DX, EYE_Y - EYE_RY - 3.6 - e.act.browLiftR, 0], ease: 'linear' }))),
      r: animScalar(evaluated.map((e) => ({ t: e.t, s: e.act.browTiltR, ease: 'linear' }))),
      shapes: buildBrowShapes('BR'),
    }),

    // Eyelid Shutters (Top Blink / Cool Half-Lid + Bottom Duchenne Happy Push!)
    makeLayer({
      ind: 25, nm: 'Face_Eyelids25D', parent: ID_FACE_25D, op: FLUID_TOTAL_FRAMES,
      shapes: [
        grp('TopLidL', [shPath(buildEyelidTrack(-EYE_DX, true)), { ty: 'fl', c: stProp(eyelidC), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        grp('TopLidR', [shPath(buildEyelidTrack(EYE_DX, true)), { ty: 'fl', c: stProp(eyelidC), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        grp('BotLidL', [shPath(buildEyelidTrack(-EYE_DX, false)), { ty: 'fl', c: stProp(skin.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        grp('BotLidR', [shPath(buildEyelidTrack(EYE_DX, false)), { ty: 'fl', c: stProp(skin.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
      ],
    }),

    // Eyes with Saccadic Lead Gaze!
    makeLayer({
      ind: 26, nm: 'Face_Eyes25D', parent: ID_FACE_25D, op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [e.act.gazeX * 2.2, e.act.gazeY * 1.6, 0], ease: 'linear' }))),
      shapes: buildEyesBase(),
    }),

    // Smooth Vertex-Morphed Mouth (Open Cavity + Teeth + Tongue OR Quiet Smile Line!)
    makeLayer({
      ind: 27, nm: 'Face_MouthOpenMorphed', parent: ID_FACE_25D, op: FLUID_TOTAL_FRAMES,
      o: animScalar(evaluated.map((e) => ({ t: e.t, s: e.act.mouthOpen > 0.12 ? 100 : 0, ease: 'hold' }))),
      shapes: [
        grp('Teeth', [shPath(mouthTeethTrack), { ty: 'fl', c: stProp(WHITE), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        grp('Tongue', [shPath(mouthTongueTrack), { ty: 'fl', c: stProp(TONGUE), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        grp('Cavity', [shPath(mouthCavityTrack), ...(sw > 0 ? [st(edgeOf(skin), sw * 0.7)] : []), { ty: 'fl', c: stProp(MOUTH_DARK), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
      ],
    }),
    makeLayer({
      ind: 28, nm: 'Face_MouthSmileMorphed', parent: ID_FACE_25D, op: FLUID_TOTAL_FRAMES,
      o: animScalar(evaluated.map((e) => ({ t: e.t, s: e.act.mouthOpen <= 0.12 ? 100 : 0, ease: 'hold' }))),
      shapes: [grp('Smile', [shPath(mouthSmileTrack), st(edgeOf(skin), 2.5)])],
    }),

    // Warm Cheeks (+ Full Beard cleanly behind mouth so bright smiles shine through!)
    makeLayer({
      ind: 29, nm: 'Face_Cheeks25D', parent: ID_FACE_25D, op: FLUID_TOTAL_FRAMES,
      shapes: [
        ...(spec.face.facialHair === 'full_beard'
          ? [
              styledShape(
                'FullBeardPlush',
                cleanShape({
                  c: true,
                  v: [[-headRx * 0.98, HEAD_CY + 3], [0, MOUTH_Y - 5], [headRx * 0.98, HEAD_CY + 3], [headRx * 0.92, HEAD_CY + headRy + 4], [0, HEAD_CY + headRy + 13], [-headRx * 0.92, HEAD_CY + headRy + 4]],
                  i: [[0, 0], [-14, 0], [0, 0], [2, -10], [17, 0], [-2, 10]],
                  o: [[0, 0], [14, 0], [0, 10], [-5, 8], [-17, 0], [-2, -10]],
                }),
                facialHair.base,
                edgeOf(facialHair),
                sw * 0.85,
              ),
            ]
          : []),
        ...buildCheekShapes(),
      ],
    }),

    // Head Base Silhouette + Style-Matched Sculpted Lighting!
    makeLayer({
      ind: 30, nm: 'Head_Base', parent: ID_HEAD, op: FLUID_TOTAL_FRAMES,
      shapes: buildHeadBaseShapes(),
    }),

    // 2.5D Ears (+ Dual Jhumkas / Pearl Studs / Gold Hoops!)
    makeLayer({
      ind: 31, nm: 'Head_EarL', parent: ID_HEAD, op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [-(effectiveHeadShape === 'pear_cheek' ? headRx * 1.07 : headRx - 1) + e.joy.earLDx, HEAD_CY + 3, 0], ease: 'linear' }))),
      s: animVec(evaluated.map((e) => ({ t: e.t, s: [e.joy.earLSx, 100, 100], ease: 'linear' }))),
      shapes: [
        ...buildEarringShapes(-1, 'L'),
        styledShape('EarL', buildOval(0, 0, 5.2, 6.4), skin.base, edgeOf(skin), sw * 0.82),
      ],
    }),
    makeLayer({
      ind: 32, nm: 'Head_EarR', parent: ID_HEAD, op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [(effectiveHeadShape === 'pear_cheek' ? headRx * 1.07 : headRx - 1) + e.joy.earRDx, HEAD_CY + 3, 0], ease: 'linear' }))),
      s: animVec(evaluated.map((e) => ({ t: e.t, s: [e.joy.earRSx, 100, 100], ease: 'linear' }))),
      shapes: [
        ...buildEarringShapes(1, 'R'),
        styledShape('EarR', buildOval(0, 0, 5.2, 6.4), skin.base, edgeOf(skin), sw * 0.82),
      ],
    }),

    // Optional Bespoke Chest Accents (follows C-curve chest center!)
    ...(torsoAccents.length > 0
      ? [
          makeLayer({
            ind: 39, nm: 'Torso_BespokeAccents', op: FLUID_TOTAL_FRAMES,
            p: animVec(evaluated.map((e) => ({ t: e.t, s: [e.spine.chestCenter[0], e.spine.chestCenter[1], 0], ease: 'linear' }))),
            r: animScalar(evaluated.map((e) => ({ t: e.t, s: r2((e.act.spineBendRad * 180) / Math.PI * 0.55), ease: 'linear' }))),
            shapes: torsoAccents,
          }),
        ]
      : []),

    // ── VERTEX-MORPHED C-CURVE SPINE TORSO + OUTFIT OVERLAYS ──
    makeLayer({
      ind: 40, nm: 'Torso_C_CurveDeformed', op: FLUID_TOTAL_FRAMES,
      shapes: [
        ...buildTorsoOverlayTrack(),
        grp('LowerBand', [shPath(animShapeLinear(evaluated.map((e) => ({ t: e.t, s: e.spine.lowerBandShape })))), ...(sw > 0 ? [st(edgeOf(bottom), sw * 0.8)] : []), { ty: 'fl', c: stProp(bottom.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
        ...buildTorsoBentoFacet(),
        grp('TorsoLit', [shPath(animShapeLinear(evaluated.map((e) => ({ t: e.t, s: e.spine.litPlaneShape })))), { ty: 'fl', c: stProp(isVinyl ? WHITE : top.lit), o: stProp(isVinyl ? 34 : isBento ? 44 : isPopBlock ? 36 : 30), r: 1, bm: 0, nm: 'F' }]),
        grp('TorsoMain', [shPath(animShapeLinear(evaluated.map((e) => ({ t: e.t, s: e.spine.torsoShape })))), ...(sw > 0 ? [st(edgeOf(top), sw)] : []), { ty: 'fl', c: stProp(top.base), o: stProp(100), r: 1, bm: 0, nm: 'F' }]),
      ],
    }),

    // Neck (only shown when archetype/style uses a neck!)
    ...(!isPopBlock || arch.neckLen > 2
      ? [
          makeLayer({
            ind: 42, nm: 'Neck', op: FLUID_TOTAL_FRAMES,
            p: animVec(evaluated.map((e) => ({ t: e.t, s: [e.spine.neckTop[0], e.spine.neckTop[1] + 2, 0], ease: 'linear' }))),
            shapes: [styledShape('NeckOval', buildOval(0, 0, 6.8, 7.0), skin.shade, edgeOf(skin), sw * 0.8)],
          }),
        ]
      : []),

    // Back Curved Arm (Viewer-Right / Left Arm — slightly shaded behind torso for instant depth!)
    ...(resolvedSleeves === 'short_bare' ? [makeShortSleeveLayer(44, 'ShortSleeve_L', 1)] : []),
    makeLayer({
      ind: 45, nm: 'Hand_L', op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [e.armL.end[0], e.armL.end[1], 0], ease: 'linear' }))),
      r: animScalar(evaluated.map((e) => ({ t: e.t, s: e.armL.endAngleDeg, ease: 'linear' }))),
      shapes: buildHandShapes('L'),
    }),
    makeLayer({
      ind: 46, nm: 'CurvedArm_L', op: FLUID_TOTAL_FRAMES,
      shapes: makeCurvedLimbShapes('ArmL', (e) => e.armL, armRamp, arch.armRadius * 1.95, true),
    }),

    // Flowing Saree / Dress / Lehenga Skirt Drape (sits cleanly over legs, leaving cute front-3/4 shoes peeking out!)
    ...(isDressOrSaree
      ? [
          makeLayer({
            ind: 49, nm: 'Skirt_Drape', op: FLUID_TOTAL_FRAMES,
            shapes: buildSkirtDrapeShapes(),
          }),
        ]
      : []),

    // Curved IK Legs + Welded Front-3/4 Shoes!
    makeLayer({
      ind: 50, nm: 'Shoe_R', op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [e.legR.end[0], e.legR.end[1], 0], ease: 'linear' }))),
      r: animScalar(evaluated.map((e) => ({ t: e.t, s: e.act.footRRotDeg, ease: 'linear' }))),
      shapes: buildShoeShapes(-1),
    }),
    makeLayer({
      ind: 51, nm: 'CurvedLeg_R', op: FLUID_TOTAL_FRAMES,
      shapes: makeCurvedLimbShapes('LegR', (e) => e.legR, isDressOrSaree ? skin : bottom, arch.legRadius * 1.92),
    }),
    makeLayer({
      ind: 52, nm: 'Shoe_L', op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [e.legL.end[0], e.legL.end[1], 0], ease: 'linear' }))),
      r: animScalar(evaluated.map((e) => ({ t: e.t, s: e.act.footLRotDeg, ease: 'linear' }))),
      shapes: buildShoeShapes(1),
    }),
    makeLayer({
      ind: 53, nm: 'CurvedLeg_L', op: FLUID_TOTAL_FRAMES,
      shapes: makeCurvedLimbShapes('LegL', (e) => e.legL, isDressOrSaree ? skin : bottom, arch.legRadius * 1.92, true),
    }),

    // Trailing Silk Saree Pallu Tail with Gold Border (only for `silk_saree`!)
    ...(spec.outfit.style === 'silk_saree'
      ? [
          makeLayer({
            ind: 57, nm: 'Saree_PalluTailBack', op: FLUID_TOTAL_FRAMES,
            shapes: [
              grp('PalluTail', [
                shPath(
                  animShapeLinear(
                    evaluated.map((e) => {
                      const s = e.spine.shoulderL;
                      const [px, py] = e.spine.pelvisCenter;
                      const sway = Math.sin((e.t / 120) * Math.PI * 2) * 5;
                      return {
                        t: e.t,
                        s: cleanShape({
                          c: true,
                          v: [[s[0] - 4, s[1] - 2], [s[0] + 10, s[1] + 6], [px + 34 + sway, py + 26], [px + 18 + sway, py + 32], [px + 6, py + 12]],
                          i: [[0, 0], [-4, -4], [-4, -10], [6, 2], [4, 4]],
                          o: [[6, 4], [8, 8], [-2, 6], [-8, -2], [-2, -6]],
                        }),
                      };
                    }),
                  ),
                ),
                ...(sw > 0 ? [st(edgeOf(top), sw * 0.85)] : []),
                { ty: 'fl', c: stProp(top.base), o: stProp(100), r: 1, bm: 0, nm: 'F' },
              ]),
            ],
          }),
        ]
      : []),

    // Optional Flowing Back Cape (deforms smoothly behind torso!)
    ...(cape
      ? [
          makeLayer({
            ind: 58, nm: 'Torso_CapeBack', op: FLUID_TOTAL_FRAMES,
            shapes: [
              grp('Cape', [
                shPath(
                  animShapeLinear(
                    evaluated.map((e) => {
                      const s = e.spine.shoulderL;
                      const [px, py] = e.spine.pelvisCenter;
                      const sway = Math.sin((e.t / 120) * Math.PI * 2) * 8;
                      return {
                        t: e.t,
                        s: cleanShape({
                          c: true,
                          v: [[s[0] - 8, s[1] - 4], [s[0] + 14, s[1] + 8], [px + 48 + sway, py + 10], [px + 28 + sway, py + 20], [px, py + 8]],
                          i: [[0, 0], [-6, -6], [-4, -10], [10, 2], [6, 4]],
                          o: [[8, 4], [10, 8], [-4, 8], [-12, -2], [-4, -8]],
                        }),
                      };
                    }),
                  ),
                ),
                ...(sw > 0 ? [st(edgeOf(cape), sw)] : []),
                { ty: 'fl', c: stProp(cape.base), o: stProp(100), r: 1, bm: 0, nm: 'F' },
              ]),
            ],
          }),
        ]
      : []),

    // Back Hair Volume + Bespoke Back Head Accents
    ...(hairMods.back.length > 0 || headBackAccents.length > 0
      ? [makeLayer({ ind: 59, nm: 'Head_HairBack', parent: ID_HAIR_B, op: FLUID_TOTAL_FRAMES, shapes: [...hairMods.back, ...headBackAccents] })]
      : []),

    // 2.5D Joystick Head Pivots (Nested cleanly inside ID_HEAD!)
    makeLayer({
      ind: ID_NOSE_25D, nm: 'Pivot_Nose25D', parent: ID_HEAD, op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [e.joy.noseDx, e.joy.noseDy, 0], ease: 'linear' }))),
      s: animVec(evaluated.map((e) => ({ t: e.t, s: [e.joy.faceSx, 100, 100], ease: 'linear' }))),
      shapes: [],
    }),
    makeLayer({
      ind: ID_FACE_25D, nm: 'Pivot_Face25D', parent: ID_HEAD, op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [e.joy.faceDx, e.joy.faceDy, 0], ease: 'linear' }))),
      s: animVec(evaluated.map((e) => ({ t: e.t, s: [e.joy.faceSx, 100, 100], ease: 'linear' }))),
      shapes: [],
    }),
    makeLayer({
      ind: ID_HAIR_F, nm: 'Pivot_HairFront25D', parent: ID_HEAD, op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [e.joy.frontHairDx, 0, 0], ease: 'linear' }))),
      shapes: [],
    }),
    makeLayer({
      ind: ID_HAIR_B, nm: 'Pivot_HairBack25D', parent: ID_HEAD, op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [e.joy.backHairDx, 0, 0], ease: 'linear' }))),
      shapes: [],
    }),
    makeLayer({
      ind: ID_HEAD, nm: 'Pivot_Head', op: FLUID_TOTAL_FRAMES,
      p: headPosTrack,
      r: headRotTrack,
      shapes: [],
    }),

    // Grounded Shadow
    makeLayer({
      ind: 200, nm: 'GroundShadow', op: FLUID_TOTAL_FRAMES,
      p: animVec(evaluated.map((e) => ({ t: e.t, s: [120 + e.act.hipSwayX * 0.45, groundY, 0], ease: 'linear' }))),
      s: animVec(evaluated.map((e) => ({ t: e.t, s: [e.act.groundShadowScale, e.act.groundShadowScale, 100], ease: 'linear' }))),
      o: stProp(22),
      shapes: [filled('Shadow', buildOval(0, 0, arch.hipHalfW * 1.45, 7.2), SHADOW)],
    }),
  ];

  return {
    doc: {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: FLUID_TOTAL_FRAMES,
      w: 240,
      h: 240,
      nm: `Myscots_v2_${spec.id}_${spec.artUniverse}_${spec.bodyArchetype}`,
      ddd: 0,
      assets: [],
      layers,
    },
    spec,
  };
}
