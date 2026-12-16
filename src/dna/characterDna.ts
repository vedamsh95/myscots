/**
 * Character DNA Lock & Persistent Vault (`characterDna.ts`)
 *
 * Locks a mascot's exact identity (body archetype, species, OKLCH palette,
 * render finish, facial accessories, rigged style & dialogue personality) so
 * you can save, reload, remix outfits/packs, and generate 100+ consistent
 * animations without drifting off-model.
 */

import fs from 'fs';
import path from 'path';

export type BlobArchetypeId =
  | 'mochi_dome'
  | 'tall_bean'
  | 'floating_ghost'
  | 'plush_cube'
  | 'fluffy_cloud';

export type BlobFinishId =
  | 'storybook_gouache'
  | 'zero_outline_flat'
  | 'retro_pie_ink';

export type BlobSpeciesId =
  | 'cat_blob'
  | 'bunny_blob'
  | 'sprout_blob'
  | 'bear_blob'
  | 'fox_blob'
  | 'dino_blob'
  | 'mochi_chick';

export type BlobPackId = 'core' | 'physics' | 'streaks' | 'evolve';

export type ArtStyleId =
  | 'neo_duolingo_flat'
  | 'rubberhose_retro'
  | 'chibi_anime_cel'
  | 'clay_plush_3d'
  | 'wuggo_gouache';

export type MascotPersonality = 'warm_friendly' | 'cool_hype' | 'quirky_nerd';
export type HairStyle = 'top_bun' | 'fluffy_curls' | 'wavy_bob' | 'short_crop' | 'knit_beanie';
export type GlassesStyle = 'none' | 'round' | 'square';
export type FacialHairStyle = 'none' | 'stubble' | 'mustache' | 'beard';
export type OutfitStyle = 'apron' | 'puffer_vest' | 'hoodie' | 'jacket_tee';
export type ShoeStyle = 'clogs' | 'sneakers';

export interface BlobDnaConfig {
  archetype: BlobArchetypeId;
  species: BlobSpeciesId;
  finish: BlobFinishId;
  bodyHex: string;
  accentHex: string;
  cheekHex: string;
  irisGlowHex: string;
  use25DProBase: boolean;
}

export interface RiggedDnaConfig {
  artStyle: ArtStyleId;
  personality: MascotPersonality;
  skinHex: string;
  eyeIrisHex: string;
  cheekHex: string;
  hair: {
    style: HairStyle;
    baseHex: string;
    accessoryHex: string;
    cheekTendrils: boolean;
  };
  face: {
    glasses: GlassesStyle;
    glassesHex: string;
    headphones: boolean;
    headphonesHex: string;
    facialHair: FacialHairStyle;
  };
  outfit: {
    style: OutfitStyle;
    innerHex: string;
    outerHex: string;
    accentHex: string;
    pantsHex: string;
    shoeStyle: ShoeStyle;
    shoeHex: string;
    shoeAccentHex: string;
  };
}

export interface CharacterDNA {
  version: '2.0';
  id: string;
  name: string;
  role: string;
  createdAt: string;
  primaryMode: 'blob' | 'rigged';
  blob: BlobDnaConfig;
  rigged: RiggedDnaConfig;
  customPropPath?: {
    c: boolean;
    v: Array<[number, number]>;
    i: Array<[number, number]>;
    o: Array<[number, number]>;
    fillHex: string;
    placement?: 'floating_buddy' | 'belly' | 'crown';
    scale?: number;
  };
}

/* ── Catalog Metadata ──────────────────────────────────────────────────── */

export const BLOB_ARCHETYPE_CATALOG: ReadonlyArray<{
  id: BlobArchetypeId;
  label: string;
  tagline: string;
}> = [
  { id: 'tall_bean', label: 'Tall Bean', tagline: 'Sleek 1.42× tall pill-bean silhouette with elevated face & big lean whip' },
  { id: 'floating_ghost', label: 'Floating Ghost', tagline: 'Levitating spirit hovering above shadow with rippling scalloped hem' },
  { id: 'plush_cube', label: 'Plush Cube', tagline: 'Soft rounded bento/toast cushion pillow with crisp toy corners' },
  { id: 'fluffy_cloud', label: 'Fluffy Cloud', tagline: 'Scalloped multi-lobe plush cloud silhouette that puffs on every breath' },
  { id: 'mochi_dome', label: 'Mochi Dome', tagline: 'Canonical Wuggi plush pudding dome with resting base' },
];

export const BLOB_FINISH_CATALOG: ReadonlyArray<{
  id: BlobFinishId;
  label: string;
  tagline: string;
}> = [
  { id: 'storybook_gouache', label: 'Storybook Gouache', tagline: 'Hue-matched contours, jelly gloss & Wuggi-Glass eyes' },
  { id: 'zero_outline_flat', label: 'Zero-Outline Flat', tagline: '0px strokes · crisp modern editorial color blocking' },
  { id: 'retro_pie_ink', label: '1930s Pie-Cut Ink', tagline: 'Bold #1B1626 vintage ink contours & classic pie-cut eyes' },
];

export const BLOB_SPECIES_CATALOG: ReadonlyArray<{
  id: BlobSpeciesId;
  label: string;
  defaultBodyHex: string;
  defaultAccentHex: string;
  defaultIrisHex: string;
  tagline: string;
}> = [
  { id: 'cat_blob', label: 'Mochi Kitty', defaultBodyHex: '#FFB5A7', defaultAccentHex: '#FF758F', defaultIrisHex: '#FF85A1', tagline: 'Pointed seamless cat ears · animated :3 mouth · whiskers' },
  { id: 'bunny_blob', label: 'Sakura Bunny', defaultBodyHex: '#F9B4D4', defaultAccentHex: '#FF70A6', defaultIrisHex: '#F472B6', tagline: 'Tall floppy bunny ears · pink nose · bouncy :3 smile' },
  { id: 'sprout_blob', label: 'Matcha Sprout', defaultBodyHex: '#8AE2A2', defaultAccentHex: '#22C55E', defaultIrisHex: '#34D399', tagline: 'Twin botanical leaf sprout · dewy matcha dough · warm grin' },
  { id: 'bear_blob', label: 'Honey Bear', defaultBodyHex: '#E8B37C', defaultAccentHex: '#FFF1DC', defaultIrisHex: '#F59E0B', tagline: 'Round teddy ears · cream muzzle snout · button nose' },
  { id: 'fox_blob', label: 'Kitsune Fox', defaultBodyHex: '#FF9866', defaultAccentHex: '#FFF2E2', defaultIrisHex: '#FB923C', tagline: 'Sharp fox ears · cheek whiskers · cheeky grin' },
  { id: 'dino_blob', label: 'Mint Dino', defaultBodyHex: '#6CE0C6', defaultAccentHex: '#7C5CFC', defaultIrisHex: '#38BDF8', tagline: 'Three scalloped dino crown plates · playful grin' },
  { id: 'mochi_chick', label: 'Custom Wuggi', defaultBodyHex: '#869DF2', defaultAccentHex: '#F7CE59', defaultIrisHex: '#8C7CFF', tagline: 'Canonical Cheeky Swoop + golden diamond beak in your palette' },
];

export const ART_STYLE_CATALOG: ReadonlyArray<{
  id: ArtStyleId;
  label: string;
  tagline: string;
  conceptPromptDirective: string;
}> = [
  {
    id: 'neo_duolingo_flat',
    label: 'Neo-Flat Tall',
    tagline: 'Tall 1:2.7 editorial · 0px outlines · 50/50 split lighting',
    conceptPromptDirective: 'Modern zero-outline tall flat geometric editorial mascot (Kurzgesagt meets Duolingo Studio), 1:2.7 sleek proportions, razor-sharp 50/50 split lighting, bold solid colors, zero dark outlines.',
  },
  {
    id: 'rubberhose_retro',
    label: '1930s Rubberhose',
    tagline: 'Pie-cut Pac-Man eyes · noodle limbs · giant white gloves & shoes',
    conceptPromptDirective: '1930s vintage rubberhose cartoon mascot (Cuphead / Fleischer ink style), bold dark ink lines, pie-cut Pac-Man eyes, thin curved black noodle arms/legs, giant puffy white 4-finger gloves and bulbous shoes.',
  },
  {
    id: 'chibi_anime_cel',
    label: 'Anime Cel Chibi',
    tagline: 'Giant V-chin head · huge winged jewel eyes · spiky hair + ahoge',
    conceptPromptDirective: 'Vibrant kawaii anime chibi cel-shaded character (1:1.15 super-deformed), huge pointed-chin head, massive winged-lash jewel eyes, spiky cel-shaded bangs with bouncing ahoge, tiny petite body.',
  },
  {
    id: 'clay_plush_3d',
    label: '3D Vinyl Plush',
    tagline: 'Zero outlines · chubby vinyl toy · softbox highlights & bead eyes',
    conceptPromptDirective: 'Soft 3D vinyl designer toy / Nintendo plush sticker mascot, zero outlines, chubby spherical proportions, glossy black bead-button eyes with softbox catchlights, bright rim glow.',
  },
  {
    id: 'wuggo_gouache',
    label: 'Wuggo Gouache',
    tagline: 'Storybook gouache chibi · hue-matched outlines · Wuggi-Glass eyes',
    conceptPromptDirective: 'Warm storybook gouache chibi mascot, hue-matched soft contours, balanced 1:1.65 proportions, luminous Wuggi-Glass eyes, seamless limbs.',
  },
];

/* ── Validator / Normalizer & Persistent Vault ─────────────────────────── */

function validHex(v: unknown, fallback: string): string {
  if (typeof v === 'string' && /^#?[0-9a-fA-F]{3,6}$/.test(v.trim())) {
    return (v.trim().startsWith('#') ? v.trim() : `#${v.trim()}`).toUpperCase();
  }
  return fallback;
}

export function normalizeCharacterDna(raw: Partial<CharacterDNA>): CharacterDNA {
  const id = (raw.id ?? `mascot_${Date.now().toString(36)}`).toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  const b = (raw.blob ?? {}) as Partial<BlobDnaConfig>;
  const r = (raw.rigged ?? {}) as Partial<RiggedDnaConfig>;

  return {
    version: '2.0',
    id,
    name: raw.name?.trim() || 'Custom Mascot',
    role: raw.role?.trim() || 'Mascot Companion',
    createdAt: raw.createdAt ?? new Date().toISOString(),
    primaryMode: raw.primaryMode === 'rigged' ? 'rigged' : 'blob',
    blob: {
      archetype: BLOB_ARCHETYPE_CATALOG.some((a) => a.id === b.archetype) ? b.archetype! : 'mochi_dome',
      species: BLOB_SPECIES_CATALOG.some((s) => s.id === b.species) ? b.species! : 'cat_blob',
      finish: BLOB_FINISH_CATALOG.some((f) => f.id === b.finish) ? b.finish! : 'storybook_gouache',
      bodyHex: validHex(b.bodyHex, '#FFB5A7'),
      accentHex: validHex(b.accentHex, '#FF758F'),
      cheekHex: validHex(b.cheekHex, '#F58E96'),
      irisGlowHex: validHex(b.irisGlowHex, '#8C7CFF'),
      use25DProBase: b.use25DProBase !== false,
    },
    rigged: {
      artStyle: ART_STYLE_CATALOG.some((s) => s.id === r.artStyle) ? r.artStyle! : 'rubberhose_retro',
      personality: r.personality === 'cool_hype' || r.personality === 'quirky_nerd' ? r.personality : 'warm_friendly',
      skinHex: validHex(r.skinHex, '#E4AB81'),
      eyeIrisHex: validHex(r.eyeIrisHex, '#4B2B20'),
      cheekHex: validHex(r.cheekHex, '#EE7E78'),
      hair: {
        style: (['top_bun', 'fluffy_curls', 'wavy_bob', 'short_crop', 'knit_beanie'] as HairStyle[]).includes(r.hair?.style as HairStyle)
          ? (r.hair!.style as HairStyle)
          : 'fluffy_curls',
        baseHex: validHex(r.hair?.baseHex, '#46352E'),
        accessoryHex: validHex(r.hair?.accessoryHex, '#F0647A'),
        cheekTendrils: Boolean(r.hair?.cheekTendrils),
      },
      face: {
        glasses: r.face?.glasses === 'round' || r.face?.glasses === 'square' ? r.face.glasses : 'none',
        glassesHex: validHex(r.face?.glassesHex, '#3F3155'),
        headphones: Boolean(r.face?.headphones),
        headphonesHex: validHex(r.face?.headphonesHex, '#2EB88B'),
        facialHair: (['none', 'stubble', 'mustache', 'beard'] as FacialHairStyle[]).includes(r.face?.facialHair as FacialHairStyle)
          ? (r.face!.facialHair as FacialHairStyle)
          : 'none',
      },
      outfit: {
        style: (['apron', 'puffer_vest', 'hoodie', 'jacket_tee'] as OutfitStyle[]).includes(r.outfit?.style as OutfitStyle)
          ? (r.outfit!.style as OutfitStyle)
          : 'hoodie',
        innerHex: validHex(r.outfit?.innerHex, '#FAF5ED'),
        outerHex: validHex(r.outfit?.outerHex, '#7C5CFC'),
        accentHex: validHex(r.outfit?.accentHex, '#F0647A'),
        pantsHex: validHex(r.outfit?.pantsHex, '#3B4268'),
        shoeStyle: r.outfit?.shoeStyle === 'clogs' ? 'clogs' : 'sneakers',
        shoeHex: validHex(r.outfit?.shoeHex, '#2EB88B'),
        shoeAccentHex: validHex(r.outfit?.shoeAccentHex, '#F0647A'),
      },
    },
    ...(raw.customPropPath ? { customPropPath: raw.customPropPath } : {}),
  };
}

const VAULT_DIR = path.resolve(path.dirname(__filename), '../../vault');

export function saveCharacterDna(raw: Partial<CharacterDNA>, vaultDir = VAULT_DIR): CharacterDNA {
  const dna = normalizeCharacterDna(raw);
  fs.mkdirSync(vaultDir, { recursive: true });
  fs.writeFileSync(path.join(vaultDir, `${dna.id}.dna.json`), JSON.stringify(dna, null, 2), 'utf8');
  return dna;
}

export function loadCharacterDna(id: string, vaultDir = VAULT_DIR): CharacterDNA | null {
  const safeId = id.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  const p = path.join(vaultDir, `${safeId}.dna.json`);
  if (!fs.existsSync(p)) return null;
  return normalizeCharacterDna(JSON.parse(fs.readFileSync(p, 'utf8')));
}

export function listCharacterDnas(vaultDir = VAULT_DIR): CharacterDNA[] {
  if (!fs.existsSync(vaultDir)) return [];
  return fs
    .readdirSync(vaultDir)
    .filter((f) => f.endsWith('.dna.json'))
    .map((f) => normalizeCharacterDna(JSON.parse(fs.readFileSync(path.join(vaultDir, f), 'utf8'))))
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
}
