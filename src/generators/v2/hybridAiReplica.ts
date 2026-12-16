/**
 * myscots v2.0 Hybrid AI Photo Replica Engine (`hybridAiReplica.ts`)
 *
 * Instead of asking an LLM to type 120 raw polygon points from scratch (which caps quality at 4/10),
 * Gemini Vision selects from our 10/10 Fluid v2 Modular Kit (5 Art Universes, 6 Body Archetypes,
 * 13 Hairstyles, 7 Outfits, 5 Acting Temperaments, exact 15-color palette) AND adds surgical
 * bespoke accents (`customAccents`) ONLY for unique items in the photo (crown, bowtie, scarf,
 * badge, unique hat, held item), followed by Pass 2 real Skia Skottie Visual QA!
 */

import { loadCanvasKit } from '../../engine/canvasKitLoader';
import type { ActingTemperamentId } from '../../engine/fluid/actingEngine';
import type { BodyArchetypeV2Id } from '../../engine/fluid/spineDeformer';
import {
  ART_UNIVERSE_V2_CATALOG,
  compileFluidCharacterV2,
  type ArtUniverseV2Id,
  type BespokeAccentSlotV2,
  type BespokeAccentV2,
  type EarringsV2Id,
  type EyelashesV2Id,
  type EyeStyleV2Id,
  type FacialHairV2Id,
  type ForeheadMarkV2Id,
  type GlassesV2Id,
  type HairV2Id,
  type HeadShapeV2Id,
  type MyscotV2Spec,
  type OutfitV2Id,
  type PropV2Id,
  type ShoeV2Id,
  type SleeveStyleV2Id,
} from './fluidCharacterCompiler';

export type PreferredUniverseOption = 'auto' | 'random' | ArtUniverseV2Id;
export type PreferredBodyOption = 'auto' | BodyArchetypeV2Id;
export type PreferredActingOption = 'auto' | ActingTemperamentId;

export interface HybridAiReplicaV2Input {
  imageBuf: Buffer;
  mimeType: string;
  apiKey?: string;
  preferredUniverse?: PreferredUniverseOption;
  preferredBody?: PreferredBodyOption;
  preferredActing?: PreferredActingOption;
  userNote?: string;
  drawModel?: string;
  qaModel?: string;
  runVisualQa?: boolean;
}

export interface HybridAiReplicaV2Result {
  lottie: ReturnType<typeof compileFluidCharacterV2>['doc'];
  spec: MyscotV2Spec;
  resolvedUniverse: ArtUniverseV2Id;
  previewDataUrl: string;
  thumbDataUrl: string;
  qaNotes: string;
  modelsUsed: { draw: string; qa: string | null };
  estimatedCostUsd: number;
}

const VALID_UNIVERSES: readonly ArtUniverseV2Id[] = [
  'vinyl_pop',
  'bento_cut',
  'editorial_ink',
  'storybook_editorial',
  'popblock_studio',
];
const VALID_BODIES: readonly BodyArchetypeV2Id[] = [
  'mini_pill',
  'tall_slim',
  'cozy_pear',
  'broad_hero',
  'angular_cool',
  'round_plush',
];
const VALID_ACTINGS: readonly ActingTemperamentId[] = [
  'energetic',
  'cool_deadpan',
  'warm_cozy',
  'royal_dramatic',
  'shy_sweet',
];
const VALID_HAIRS: readonly HairV2Id[] = [
  'bald_gloss',
  'curly_cloud',
  'angular_waterfall',
  'fluffy_quiff',
  'top_bun',
  'turban',
  'knit_beanie',
  'side_part',
  'short_fade',
  'space_buns',
  'swoop_bob',
  'afro_puff',
  'chef_beret',
  'low_side_bun_flowers',
  'long_wavy',
  'braid_ribbon',
];
const VALID_HEAD_SHAPES: readonly HeadShapeV2Id[] = ['auto', 'round', 'pear_cheek', 'pill', 'square_jaw', 'heart', 'teardrop'];
const VALID_EYES: readonly EyeStyleV2Id[] = [
  'auto',
  'vinyl_gloss',
  'bento_iris',
  'editorial_spark',
  'pop_glass',
  'minimal_dot',
];
const VALID_LASHES: readonly EyelashesV2Id[] = ['auto', 'none', 'winged_soft'];
const VALID_GLASSES: readonly GlassesV2Id[] = ['none', 'round', 'square', 'retro_shades'];
const VALID_FACIAL_HAIR: readonly FacialHairV2Id[] = ['none', 'handlebar_grand', 'full_beard', 'chevron_stache'];
const VALID_FOREHEAD: readonly ForeheadMarkV2Id[] = ['none', 'tilak', 'bindi_red', 'bindi_gold'];
const VALID_EARRINGS: readonly EarringsV2Id[] = ['none', 'gold_hoop_single', 'jhumka_pair', 'pearl_studs', 'hoop_pair'];
const VALID_OUTFITS: readonly OutfitV2Id[] = [
  'colorblock_tee',
  'coat_collar',
  'puffer_vest',
  'royal_kurta',
  'hoodie_zip',
  'apron_pocket',
  'varsity_stripe',
  'silk_saree',
  'pleated_dress',
  'lehenga_set',
  'blazer_tie',
  'denim_overalls',
];
const VALID_SLEEVES: readonly SleeveStyleV2Id[] = ['auto', 'long', 'short_bare', 'sleeveless'];
const VALID_SHOES: readonly ShoeV2Id[] = [
  'pill_sneakers',
  'ballet_flats',
  'royal_mojari',
  'chunky_boots',
  'loafers_dress',
  'crocs_clogs',
];
const VALID_PROPS: readonly PropV2Id[] = ['none', 'royal_scepter', 'coffee_cup', 'star_wand', 'vinyl_disc', 'paint_brush'];
const VALID_ACCENT_SLOTS: readonly BespokeAccentSlotV2[] = ['head_front', 'head_back', 'torso', 'right_hand'];

function validHex(v: unknown, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  const s = v.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    return ('#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]).toUpperCase();
  }
  return fallback;
}

function pickEnum<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function sanitizeAccents(raw: unknown): BespokeAccentV2[] {
  if (!Array.isArray(raw)) return [];
  const out: BespokeAccentV2[] = [];
  for (const item of raw.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const slot = pickEnum<BespokeAccentSlotV2>(obj.slot, VALID_ACCENT_SLOTS, 'head_front');
    if (!Array.isArray(obj.points)) continue;
    const pts: Array<[number, number]> = [];
    for (const p of obj.points.slice(0, 14)) {
      if (Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1]))) {
        pts.push([clamp(Number(p[0]), -68, 68), clamp(Number(p[1]), -68, 68)]);
      }
    }
    if (pts.length < 2) continue;
    out.push({
      name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 32) : `Accent ${out.length + 1}`,
      slot,
      fillHex: validHex(obj.fillHex, '#FFD23F'),
      strokeHex: obj.strokeHex ? validHex(obj.strokeHex, '#3A2A4D') : undefined,
      strokeWidth: Number.isFinite(Number(obj.strokeWidth)) ? clamp(Number(obj.strokeWidth), 0, 5) : undefined,
      noFill: Boolean(obj.noFill),
      closed: obj.closed !== false,
      points: pts,
      offsetX: Number.isFinite(Number(obj.offsetX)) ? clamp(Number(obj.offsetX), -40, 40) : 0,
      offsetY: Number.isFinite(Number(obj.offsetY)) ? clamp(Number(obj.offsetY), -40, 40) : 0,
      scale: Number.isFinite(Number(obj.scale)) ? clamp(Number(obj.scale), 0.3, 2.4) : 1,
      hidden: Boolean(obj.hidden),
    });
  }
  return out;
}

export function normalizeFluidV2Spec(
  raw: Record<string, unknown>,
  locks?: {
    artUniverse?: ArtUniverseV2Id;
    bodyArchetype?: BodyArchetypeV2Id;
    acting?: ActingTemperamentId;
  },
): MyscotV2Spec {
  const hairObj = (raw.hair && typeof raw.hair === 'object' ? raw.hair : {}) as Record<string, unknown>;
  const faceObj = (raw.face && typeof raw.face === 'object' ? raw.face : {}) as Record<string, unknown>;
  const outfitObj = (raw.outfit && typeof raw.outfit === 'object' ? raw.outfit : {}) as Record<string, unknown>;

  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 48) : 'AI Photo Mascot';
  const id =
    (typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')) || `ai_v2_${Date.now().toString(36)}`;

  const artUniverse = locks?.artUniverse ?? pickEnum(raw.artUniverse, VALID_UNIVERSES, 'vinyl_pop');
  const bodyArchetype = locks?.bodyArchetype ?? pickEnum(raw.bodyArchetype, VALID_BODIES, 'broad_hero');
  const acting = locks?.acting ?? pickEnum(raw.acting, VALID_ACTINGS, 'energetic');

  const topHex = validHex(outfitObj.topHex, '#5B7CF6');
  const accentHex = validHex(outfitObj.accentHex, '#FFD23F');
  const hairBase = validHex(hairObj.baseHex, '#2E2333');

  return {
    id,
    name,
    role: typeof raw.role === 'string' && raw.role.trim() ? raw.role.trim().slice(0, 56) : 'Photo Replica Character',
    artUniverse,
    bodyArchetype,
    acting,
    skinHex: validHex(raw.skinHex, '#E8AE84'),
    eyeIrisHex: validHex(raw.eyeIrisHex, '#2A6F97'),
    eyelidHex: raw.eyelidHex ? validHex(raw.eyelidHex, '#D29274') : undefined,
    browHex: raw.browHex ? validHex(raw.browHex, hairBase) : undefined,
    cheekHex: validHex(raw.cheekHex, '#EE7B74'),
    hair: {
      style: pickEnum(hairObj.style, VALID_HAIRS, 'side_part'),
      baseHex: hairBase,
      accentHex: hairObj.accentHex ? validHex(hairObj.accentHex, accentHex) : accentHex,
    },
    face: {
      headShape: pickEnum(faceObj.headShape, VALID_HEAD_SHAPES, 'auto'),
      eyeStyle: pickEnum(faceObj.eyeStyle, VALID_EYES, 'auto'),
      eyelashes: pickEnum(faceObj.eyelashes, VALID_LASHES, 'auto'),
      glasses: pickEnum(faceObj.glasses, VALID_GLASSES, 'none'),
      glassesHex: faceObj.glassesHex ? validHex(faceObj.glassesHex, '#362B45') : '#362B45',
      facialHair: pickEnum(faceObj.facialHair, VALID_FACIAL_HAIR, 'none'),
      facialHairHex: faceObj.facialHairHex ? validHex(faceObj.facialHairHex, hairBase) : hairBase,
      foreheadMark: pickEnum(faceObj.foreheadMark, VALID_FOREHEAD, 'none'),
      earringGold: Boolean(faceObj.earringGold),
      earrings: pickEnum(faceObj.earrings, VALID_EARRINGS, faceObj.earringGold ? 'gold_hoop_single' : 'none'),
    },
    outfit: {
      style: pickEnum(outfitObj.style, VALID_OUTFITS, 'colorblock_tee'),
      sleeveStyle: pickEnum(outfitObj.sleeveStyle, VALID_SLEEVES, 'auto'),
      bangles: Boolean(outfitObj.bangles),
      topHex,
      accentHex,
      bottomHex: validHex(outfitObj.bottomHex, '#313E68'),
      shoeStyle: pickEnum(outfitObj.shoeStyle, VALID_SHOES, 'pill_sneakers'),
      shoeHex: validHex(outfitObj.shoeHex, '#2E2A3F'),
      shoeAccentHex: outfitObj.shoeAccentHex ? validHex(outfitObj.shoeAccentHex, accentHex) : accentHex,
      capeHex: outfitObj.capeHex ? validHex(outfitObj.capeHex, accentHex) : undefined,
    },
    rightProp: pickEnum(raw.rightProp, VALID_PROPS, 'none'),
    customAccents: sanitizeAccents(raw.customAccents),
  };
}

function extractJsonObject(text: string): Record<string, unknown> {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first === -1 || last === -1 || last <= first) {
    throw new Error('Gemini did not return a JSON object.');
  }
  return JSON.parse(cleaned.slice(first, last + 1));
}

async function callGeminiVisionJson(params: {
  apiKey: string;
  model: string;
  prompt: string;
  images: Array<{ mimeType: string; buf: Buffer }>;
}): Promise<Record<string, unknown>> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent?key=${encodeURIComponent(params.apiKey)}`;
  const parts: any[] = [
    ...params.images.map((img) => ({
      inline_data: { mime_type: img.mimeType, data: img.buf.toString('base64') },
    })),
    { text: params.prompt },
  ];
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.35,
        responseMimeType: 'application/json',
      },
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API HTTP ${res.status} (${params.model}): ${errText.slice(0, 260)}`);
  }
  const payload: any = await res.json();
  const text = payload?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('\n') ?? '';
  return extractJsonObject(text);
}

async function renderSkiaV2Previews(doc: ReturnType<typeof compileFluidCharacterV2>['doc']): Promise<{
  gridBuf: Buffer;
  thumbBuf: Buffer;
}> {
  const ck = await loadCanvasKit();
  const jsonStr = JSON.stringify(doc);
  const anim = ck.MakeAnimation(jsonStr);
  if (!anim) throw new Error('Skia Skottie failed to load compiled Fluid v2 animation.');

  // 1) 2x2 QA Preview Sheet (Idle f=30, Wave f=176, Talk f=290, Jump f=410)
  const cell = 240;
  const gridSurf = ck.MakeSurface(cell * 2, cell * 2)!;
  const gc = gridSurf.getCanvas();
  gc.clear(ck.Color4f(0.97, 0.96, 1.0, 1.0));
  const frames = [30, 176, 290, 410];
  frames.forEach((f, idx) => {
    const x = (idx % 2) * cell;
    const y = Math.floor(idx / 2) * cell;
    anim.seekFrame(f);
    anim.render(gc, ck.XYWHRect(x, y, cell, cell));
  });
  const gridImg = gridSurf.makeImageSnapshot();
  const gridBuf = Buffer.from(gridImg.encodeToBytes()!);
  gridImg.delete();
  gridSurf.delete();

  // 2) Crisp 240x240 Transparent Thumbnail (Wave f=176)
  const thumbSurf = ck.MakeSurface(240, 240)!;
  const tc = thumbSurf.getCanvas();
  tc.clear(ck.TRANSPARENT);
  anim.seekFrame(176);
  anim.render(tc, ck.XYWHRect(0, 0, 240, 240));
  const thumbImg = thumbSurf.makeImageSnapshot();
  const thumbBuf = Buffer.from(thumbImg.encodeToBytes()!);
  thumbImg.delete();
  thumbSurf.delete();
  anim.delete();

  return { gridBuf, thumbBuf };
}

function buildPass1Prompt(opts: {
  lockedUniverse?: ArtUniverseV2Id;
  lockedBody?: BodyArchetypeV2Id;
  lockedActing?: ActingTemperamentId;
  userNote?: string;
}): string {
  const universeDescriptions = ART_UNIVERSE_V2_CATALOG.map((u) => `  - "${u.id}": ${u.name} — ${u.tagline}`).join('\n');
  const selectionBrief = [
    opts.lockedUniverse
      ? `- Art Universe is LOCKED by the user to "${opts.lockedUniverse}". Design colors, eye style ("auto" recommended so it matches "${opts.lockedUniverse}"), and any surgical customAccents to look 10/10 inside "${opts.lockedUniverse}".`
      : `- Art Universe is AUTO: choose whichever of the 5 universes best flatters the uploaded photo:
    • "editorial_ink" — BEST for warm hand-illustrated, storybook, chibi, traditional attire (saree/lehenga/dress), or expressive dark-outlined characters!
    • "storybook_editorial" — BEST for detailed painterly characters with colored outlines (e.g. royal outfits, cozy sweaters, mustaches).
    • "vinyl_pop" — BEST for cute 3D/clay/toy figurines with glossy eyes.
    • "bento_cut" — ONLY for sharp flat geometric/editorial/streetwear characters (NEVER use bento_cut on soft warm chibi or traditional illustrated portraits!).
    • "popblock_studio" — BEST for ultra-clean flat color-block icon mascots.`,
    opts.lockedBody
      ? `- Body Archetype is LOCKED by the user to "${opts.lockedBody}".`
      : `- Body Archetype is AUTO: carefully match the subject's real proportions ("mini_pill" small/compact, "tall_slim" tall/lanky, "cozy_pear" pear/cardigan/soft belly, "broad_hero" broad shoulders/heroic, "angular_cool" sleek edgy coat, "round_plush" round cuddly build).`,
    opts.lockedActing
      ? `- Acting Temperament is LOCKED by the user to "${opts.lockedActing}".`
      : `- Acting Temperament is AUTO: match the subject's vibe ("energetic", "cool_deadpan", "warm_cozy", "royal_dramatic", "shy_sweet").`,
    opts.userNote?.trim() ? `- User creative note: "${opts.userNote.trim()}"` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return `You are a Principal Character Designer at Pixar / Duolingo building a 60fps Fluid v2 animated mascot replica of the uploaded image.

USER'S CURRENT SELECTIONS (MUST RESPECT!):
${selectionBrief}

AVAILABLE 5 ART UNIVERSES:
${universeDescriptions}

AVAILABLE MODULAR ENUMS (pick exact strings!):
- artUniverse: ${JSON.stringify(VALID_UNIVERSES)}
- bodyArchetype: ${JSON.stringify(VALID_BODIES)}
- acting: ${JSON.stringify(VALID_ACTINGS)}
- hair.style: ${JSON.stringify(VALID_HAIRS)} (use "low_side_bun_flowers" for center-parted low side bun + jasmine flowers/gajra; "long_wavy" for long hair; "braid_ribbon" for braided hair!)
- face.headShape: ${JSON.stringify(VALID_HEAD_SHAPES)} (use "round" or "pear_cheek" for cute soft chibi faces!)
- face.eyeStyle: ["auto","vinyl_gloss","bento_iris","editorial_spark","pop_glass","minimal_dot"] (prefer "auto" so eyes harmonize with artUniverse!)
- face.eyelashes: ${JSON.stringify(VALID_LASHES)} (use "winged_soft" if subject has visible feminine eyelashes!)
- face.glasses: ${JSON.stringify(VALID_GLASSES)}
- face.facialHair: ${JSON.stringify(VALID_FACIAL_HAIR)}
- face.foreheadMark: ${JSON.stringify(VALID_FOREHEAD)} (use "bindi_red" / "bindi_gold" for a forehead bindi!)
- face.earrings: ${JSON.stringify(VALID_EARRINGS)} (use "jhumka_pair" for traditional bell jhumkas, "pearl_studs" or "hoop_pair" for earrings!)
- outfit.style: ${JSON.stringify(VALID_OUTFITS)} (CRITICAL: use "silk_saree" for sarees, "pleated_dress" for dresses/skirts, "lehenga_set" for lehengas, "blazer_tie" for suits/blazers, "denim_overalls" for overalls — NEVER force a saree or dress into "royal_kurta" or a cape!)
- outfit.sleeveStyle: ${JSON.stringify(VALID_SLEEVES)} (use "short_bare" when forearms are bare skin; "long" for long sleeves!)
- outfit.bangles: boolean (true when wearing wrist bangles/bracelets!)
- outfit.shoeStyle: ${JSON.stringify(VALID_SHOES)} (use "ballet_flats" for female flats, "royal_mojari" for traditional juttis/mojari, "chunky_boots" or "loafers_dress" for male boots/dress shoes!)
- rightProp: ${JSON.stringify(VALID_PROPS)}

SURGICAL BESPOKE ACCENTS ("customAccents" — OPTIONAL, 0 to 4 items max!):
ONLY add a bespoke accent for iconic signature details in the photo NOT already covered by the modular parts above (e.g., crown, bow tie, scarf tail, chest star badge, flower pin, headphones earcup, halo, magic lantern). Do NOT redraw hair, eyes, mouth, arms, or legs!
Slot coordinate rules (small, crisp local offsets):
- "head_front": (0,0) is face center. Forehead is y=-20, top of head/hat is y=-34, cheeks x=±18 y=+4.
- "head_back": (0,0) is face center behind head (great for halos, horns, wide hat brims).
- "torso": (0,0) is chest center (great for chest logo, bow tie at y=-14, necklace, medal).
- "right_hand": (0,0) is wrist/hand center; +Y points outward past fingers (e.g. y=8..32).

COLOR FIDELITY RULES:
- Sample exact rich #RRGGBB hex colors directly from the uploaded photo for skinHex, eyeIrisHex, cheekHex, hair.baseHex, hair.accentHex, outfit.topHex, outfit.accentHex, outfit.bottomHex, outfit.shoeHex, outfit.shoeAccentHex, and optional outfit.capeHex.
- Keep colors vibrant and faithful to the subject (no muddy greys unless the photo wears grey).

Return ONLY one strict JSON object matching this schema:
{
  "name": "Short Memorable Name",
  "role": "2-4 word character title",
  "artUniverse": "...",
  "bodyArchetype": "...",
  "acting": "...",
  "skinHex": "#RRGGBB",
  "eyeIrisHex": "#RRGGBB",
  "cheekHex": "#RRGGBB",
  "eyelidHex": "#RRGGBB (optional eyeshadow only if visible)",
  "hair": { "style": "...", "baseHex": "#RRGGBB", "accentHex": "#RRGGBB" },
  "face": { "eyeStyle": "auto", "glasses": "...", "glassesHex": "#RRGGBB", "facialHair": "...", "facialHairHex": "#RRGGBB", "foreheadMark": "none", "earringGold": false },
  "outfit": { "style": "...", "topHex": "#RRGGBB", "accentHex": "#RRGGBB", "bottomHex": "#RRGGBB", "shoeStyle": "...", "shoeHex": "#RRGGBB", "shoeAccentHex": "#RRGGBB", "capeHex": "#RRGGBB or null" },
  "rightProp": "...",
  "customAccents": [
    { "name": "Gold Crown", "slot": "head_front", "fillHex": "#FFD23F", "closed": true, "points": [[-14,-28],[-10,-42],[-3,-33],[0,-44],[3,-33],[10,-42],[14,-28]] }
  ]
}`;
}

function buildPass2QaPrompt(spec: MyscotV2Spec, locks: { artUniverse?: ArtUniverseV2Id; bodyArchetype?: BodyArchetypeV2Id; acting?: ActingTemperamentId }): string {
  return `You are a Senior Character Art Director doing Visual QA.
Image 1 is the user's ORIGINAL PHOTO.
Image 2 is our live 2x2 Skia Skottie render (Idle, Wave, Talk, Jump) of the Fluid v2 character built from the JSON spec below.

Compare Image 2 against Image 1 carefully:
1. Does the skin tone, hair color/style, glasses, facial hair, outfit colors/style, shoes, and held prop match Image 1?
2. Are any "customAccents" floating awkwardly, oversized, covering the eyes/mouth, or redundant with hair/clothes? If an accent looks messy or misplaced, fix its points OR remove it!
3. RESPECT LOCKED SELECTIONS:
   ${locks.artUniverse ? `- Keep artUniverse = "${locks.artUniverse}"` : '- artUniverse may be refined if needed.'}
   ${locks.bodyArchetype ? `- Keep bodyArchetype = "${locks.bodyArchetype}"` : '- bodyArchetype may be refined if silhouette feels off.'}
   ${locks.acting ? `- Keep acting = "${locks.acting}"` : '- acting may be refined.'}

CURRENT SPEC JSON:
${JSON.stringify(spec)}

Return ONLY JSON:
{
  "qaNotes": "1 short sentence explaining what you fixed or confirmed",
  "spec": { ...the complete refined MyscotV2Spec JSON... }
}`;
}

export async function runHybridAiPhotoReplicaV2(input: HybridAiReplicaV2Input): Promise<HybridAiReplicaV2Result> {
  const apiKey = input.apiKey?.trim() || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing Gemini API key. Paste your Gemini key in Step 3 to generate an AI Fluid v2 replica.');
  }

  const drawModel = input.drawModel?.trim() || 'gemini-2.5-pro';
  const qaModel = input.qaModel?.trim() || 'gemini-2.5-flash';

  // Resolve preferred Art Universe (if "random", pick a fun flagship style BEFORE calling Gemini so AI knows!)
  let lockedUniverse: ArtUniverseV2Id | undefined;
  if (input.preferredUniverse === 'random') {
    lockedUniverse = VALID_UNIVERSES[Math.floor(Math.random() * VALID_UNIVERSES.length)];
  } else if (input.preferredUniverse && input.preferredUniverse !== 'auto' && VALID_UNIVERSES.includes(input.preferredUniverse)) {
    lockedUniverse = input.preferredUniverse;
  }

  const lockedBody: BodyArchetypeV2Id | undefined =
    input.preferredBody && input.preferredBody !== 'auto' && VALID_BODIES.includes(input.preferredBody)
      ? input.preferredBody
      : undefined;
  const lockedActing: ActingTemperamentId | undefined =
    input.preferredActing && input.preferredActing !== 'auto' && VALID_ACTINGS.includes(input.preferredActing)
      ? input.preferredActing
      : undefined;

  const locks = { artUniverse: lockedUniverse, bodyArchetype: lockedBody, acting: lockedActing };

  // PASS 1: Gemini Vision -> Structured Fluid v2 Spec + Surgical Accents
  const pass1Raw = await callGeminiVisionJson({
    apiKey,
    model: drawModel,
    prompt: buildPass1Prompt({ ...locks, userNote: input.userNote }),
    images: [{ mimeType: input.mimeType, buf: input.imageBuf }],
  });
  let spec = normalizeFluidV2Spec(pass1Raw, locks);
  let compiled = compileFluidCharacterV2(spec);
  let previews = await renderSkiaV2Previews(compiled.doc);
  let qaNotes = `Pass 1 built ${spec.name} in ${spec.artUniverse} (${spec.bodyArchetype}).`;
  let qaModelUsed: string | null = null;

  // PASS 2: Real Skia Skottie Visual QA Critique & Refinement
  if (input.runVisualQa !== false) {
    try {
      const qaRaw = await callGeminiVisionJson({
        apiKey,
        model: qaModel,
        prompt: buildPass2QaPrompt(spec, locks),
        images: [
          { mimeType: input.mimeType, buf: input.imageBuf },
          { mimeType: 'image/png', buf: previews.gridBuf },
        ],
      });
      const refinedCandidate = (qaRaw.spec && typeof qaRaw.spec === 'object' ? qaRaw.spec : qaRaw) as Record<string, unknown>;
      spec = normalizeFluidV2Spec(refinedCandidate, locks);
      compiled = compileFluidCharacterV2(spec);
      previews = await renderSkiaV2Previews(compiled.doc);
      qaNotes = typeof qaRaw.qaNotes === 'string' && qaRaw.qaNotes.trim() ? qaRaw.qaNotes.trim() : 'Pass 2 Skia Visual QA verified and refined character details.';
      qaModelUsed = qaModel;
    } catch (qaErr: any) {
      qaNotes = `Pass 1 succeeded (Pass 2 QA skipped: ${qaErr?.message?.slice(0, 90) ?? 'error'})`;
    }
  }

  const isPro = /pro/i.test(drawModel);
  const estimatedCostUsd = Number(((isPro ? 0.045 : 0.012) + (qaModelUsed ? (/pro/i.test(qaModelUsed) ? 0.035 : 0.008) : 0)).toFixed(3));

  return {
    lottie: compiled.doc,
    spec,
    resolvedUniverse: spec.artUniverse,
    previewDataUrl: `data:image/png;base64,${previews.gridBuf.toString('base64')}`,
    thumbDataUrl: `data:image/png;base64,${previews.thumbBuf.toString('base64')}`,
    qaNotes,
    modelsUsed: { draw: drawModel, qa: qaModelUsed },
    estimatedCostUsd,
  };
}
