/**
 * Zero-JSON Automated Photo-to-Mascot Pipeline (`photoPipeline.ts`)
 *
 * Accepts a raw uploaded photo buffer (JPG / PNG / WebP) and automatically builds
 * a locked `CharacterDNA` v2.0 + LIVE 60fps Lottie/Skottie rig in either:
 *   • Multi-Body Wuggi-Grade Blob Mode (5 Body Archetypes × 7 Species × 3 Finishes × 42 States!)
 *   • Seamless-Joint Rigged Mode (5 contrasting art styles + Phase B IK + Viseme Lip-Sync!)
 *
 * Extraction tiers (zero manual JSON editing):
 *   1. If `GEMINI_API_KEY` is set → calls Gemini Vision (`gemini-2.5-flash`) in JSON mode
 *   2. Offline / No API Key → decodes photo via `canvaskit-wasm` and extracts dominant
 *      spatial hair, skin, outfit, pants & accent hex colors directly from the pixels!
 *   3. Optional `imagineConcept: true` (with `GEMINI_API_KEY`) → generates a matching 2D concept
 *   4. Optional `traceCustomProp: true` → runs real `traceImageToBezierPaths` contour tracer!
 */

import {
  ART_STYLE_CATALOG,
  BLOB_ARCHETYPE_CATALOG,
  BLOB_SPECIES_CATALOG,
  normalizeCharacterDna,
  type ArtStyleId,
  type BlobArchetypeId,
  type BlobFinishId,
  type BlobPackId,
  type BlobSpeciesId,
  type CharacterDNA,
} from '../../dna/characterDna';
import { loadCanvasKit } from '../../engine/canvasKitLoader';
import { compileBlobMascot } from '../blob/blobCompiler';
import { compileRiggedMascot } from '../rigged/riggedCompiler';
import { traceImageToBezierPaths } from './vectorTracer';

export interface PhotoGenerationResult {
  source: 'gemini_vision' | 'pixel_sampler';
  dna: CharacterDNA;
  mode: 'blob' | 'rigged';
  blobPack: BlobPackId;
  lottie: Record<string, unknown>;
  conceptImageDataUrl?: string;
  sampledPalette: {
    hairHex: string;
    skinHex: string;
    outerHex: string;
    pantsHex: string;
    accentHex: string;
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

function colorSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

export async function samplePhotoColorsOffline(imageBuf: Buffer): Promise<{
  hairHex: string;
  skinHex: string;
  outerHex: string;
  pantsHex: string;
  accentHex: string;
}> {
  const fallback = {
    hairHex: '#46352E',
    skinHex: '#E4AB81',
    outerHex: '#7C5CFC',
    pantsHex: '#3B4268',
    accentHex: '#F0647A',
  };
  try {
    const ck = await loadCanvasKit();
    const img = ck.MakeImageFromEncoded(new Uint8Array(imageBuf));
    if (!img) return fallback;
    const S = 48;
    const surf = ck.MakeSurface(S, S);
    if (!surf) { img.delete(); return fallback; }
    const canvas = surf.getCanvas();
    const paint = new ck.Paint();
    canvas.drawImageRect(img, ck.LTRBRect(0, 0, img.width(), img.height()), ck.LTRBRect(0, 0, S, S), paint);
    const snap = surf.makeImageSnapshot();
    const pixels: Uint8Array | null = snap.readPixels(0, 0, {
      width: S,
      height: S,
      colorType: ck.ColorType.RGBA_8888,
      alphaType: ck.AlphaType.Unpremul,
      colorSpace: ck.ColorSpace.SRGB,
    });
    paint.delete();
    snap.delete();
    img.delete();
    surf.delete();
    if (!pixels) return fallback;

    const avgRegion = (x0: number, x1: number, y0: number, y1: number) => {
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = Math.floor(y0 * S); y < Math.floor(y1 * S); y++) {
        for (let x = Math.floor(x0 * S); x < Math.floor(x1 * S); x++) {
          const i = (y * S + x) * 4;
          if (pixels[i + 3] < 128) continue;
          r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2]; n++;
        }
      }
      if (n === 0) return null;
      return [r / n, g / n, b / n] as [number, number, number];
    };

    const hairRgb = avgRegion(0.30, 0.70, 0.06, 0.24);
    const skinRgb = avgRegion(0.35, 0.65, 0.26, 0.48);
    const shirtRgb = avgRegion(0.28, 0.72, 0.54, 0.78);
    const pantsRgb = avgRegion(0.30, 0.70, 0.80, 0.96);

    let bestSat = -1, accRgb: [number, number, number] = [240, 100, 122];
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 200) continue;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const lum = (r + g + b) / 3;
      if (lum < 45 || lum > 235) continue;
      const sat = colorSaturation(r, g, b);
      if (sat > bestSat) { bestSat = sat; accRgb = [r, g, b]; }
    }

    return {
      hairHex: hairRgb ? rgbToHex(...hairRgb) : fallback.hairHex,
      skinHex: skinRgb ? rgbToHex(...skinRgb) : fallback.skinHex,
      outerHex: shirtRgb ? rgbToHex(...shirtRgb) : fallback.outerHex,
      pantsHex: pantsRgb ? rgbToHex(...pantsRgb) : fallback.pantsHex,
      accentHex: bestSat > 0.28 ? rgbToHex(...accRgb) : fallback.accentHex,
    };
  } catch {
    return fallback;
  }
}

async function extractDnaWithGeminiVision(
  imageBuf: Buffer,
  mimeType: string,
  prefs: {
    mode: 'blob' | 'rigged';
    artStyle: ArtStyleId;
    archetype: BlobArchetypeId;
    species: BlobSpeciesId;
    finish: BlobFinishId;
    apiKey?: string;
  },
): Promise<CharacterDNA | null> {
  const apiKey = prefs.apiKey?.trim() || process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const prompt = `Analyze this photo and extract a structured JSON CharacterDNA profile for BOTH a full-body rigged character and a soft-body blob mascot inspired by the subject.
Return STRICT JSON ONLY:
{
  "name": "Short memorable name",
  "role": "2-3 word vibe/role",
  "rigged": {
    "personality": "warm_friendly" | "cool_hype" | "quirky_nerd",
    "skinHex": "#RRGGBB",
    "eyeIrisHex": "#RRGGBB",
    "cheekHex": "#EE7E78",
    "hair": { "style": "top_bun"|"fluffy_curls"|"wavy_bob"|"short_crop"|"knit_beanie", "baseHex": "#RRGGBB", "accessoryHex": "#RRGGBB", "cheekTendrils": false },
    "face": { "glasses": "none"|"round"|"square", "glassesHex": "#3F3155", "headphones": false, "headphonesHex": "#2EB88B", "facialHair": "none"|"stubble"|"mustache"|"beard" },
    "outfit": { "style": "apron"|"puffer_vest"|"hoodie"|"jacket_tee", "innerHex": "#FAF5ED", "outerHex": "#RRGGBB", "accentHex": "#RRGGBB", "pantsHex": "#RRGGBB", "shoeStyle": "clogs"|"sneakers", "shoeHex": "#RRGGBB", "shoeAccentHex": "#RRGGBB" }
  },
  "blob": {
    "bodyHex": "#RRGGBB",
    "accentHex": "#RRGGBB",
    "irisGlowHex": "#RRGGBB"
  }
}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: imageBuf.toString('base64') } },
              ],
            },
          ],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.35 },
        }),
      },
    );
    if (!res.ok) return null;
    const data: any = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    const parsed = JSON.parse(rawText);
    return normalizeCharacterDna({
      id: `photo_${Date.now().toString(36)}`,
      name: parsed.name,
      role: parsed.role,
      primaryMode: prefs.mode,
      blob: {
        archetype: prefs.archetype,
        species: prefs.species,
        finish: prefs.finish,
        bodyHex: parsed?.blob?.bodyHex ?? parsed?.rigged?.outfit?.outerHex ?? '#FFB5A7',
        accentHex: parsed?.blob?.accentHex ?? parsed?.rigged?.outfit?.accentHex ?? '#FF758F',
        cheekHex: '#F58E96',
        irisGlowHex: parsed?.blob?.irisGlowHex ?? '#8C7CFF',
        use25DProBase: true,
      },
      rigged: {
        ...parsed.rigged,
        artStyle: prefs.artStyle,
      },
    });
  } catch {
    return null;
  }
}

async function generateConceptIllustration(
  imageBuf: Buffer,
  mimeType: string,
  dna: CharacterDNA,
  apiKeyOverride?: string,
): Promise<string | undefined> {
  const apiKey = apiKeyOverride?.trim() || process.env.GEMINI_API_KEY;
  if (!apiKey) return undefined;
  const styleInfo = ART_STYLE_CATALOG.find((s) => s.id === dna.rigged.artStyle) ?? ART_STYLE_CATALOG[0];
  const spInfo = BLOB_SPECIES_CATALOG.find((s) => s.id === dna.blob.species) ?? BLOB_SPECIES_CATALOG[0];
  const archInfo = BLOB_ARCHETYPE_CATALOG.find((a) => a.id === dna.blob.archetype) ?? BLOB_ARCHETYPE_CATALOG[0];

  const prompt =
    dna.primaryMode === 'blob'
      ? `Transform this photo into an adorable ${archInfo.label} ${spInfo.label} squishy mascot (${archInfo.tagline}; ${spInfo.tagline}), clean isolated solid pastel background, matching their vibe and colors, luminous eyes, front hero pose, zero text.`
      : `Transform the person in this photo into a full-body mascot in this exact style: ${styleInfo.conceptPromptDirective}. Preserve hair, glasses/accessories, and outfit colors. Clean isolated solid background, front hero pose, zero text.`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: imageBuf.toString('base64') } },
              ],
            },
          ],
          generationConfig: { responseModalities: ['IMAGE'] },
        }),
      },
    );
    if (!res.ok) return undefined;
    const data: any = await res.json();
    const parts: any[] = data?.candidates?.[0]?.content?.parts ?? [];
    const imgPart = parts.find((p) => p.inlineData?.data || p.inline_data?.data);
    const b64 = imgPart?.inlineData?.data ?? imgPart?.inline_data?.data;
    const outMime = imgPart?.inlineData?.mimeType ?? imgPart?.inline_data?.mime_type ?? 'image/png';
    return b64 ? `data:${outMime};base64,${b64}` : undefined;
  } catch {
    return undefined;
  }
}

export async function generateMascotFromPhoto(opts: {
  imageBuf: Buffer;
  mimeType: string;
  mode: 'blob' | 'rigged';
  artStyle?: ArtStyleId;
  archetype?: BlobArchetypeId;
  species?: BlobSpeciesId;
  finish?: BlobFinishId;
  blobPack?: BlobPackId;
  lipSyncText?: string;
  imagineConcept?: boolean;
  traceCustomProp?: boolean;
  apiKey?: string;
}): Promise<PhotoGenerationResult> {
  const artStyle: ArtStyleId = opts.artStyle ?? 'rubberhose_retro';
  const archetype: BlobArchetypeId = opts.archetype ?? 'tall_bean';
  const species: BlobSpeciesId = opts.species ?? 'cat_blob';
  const finish: BlobFinishId = opts.finish ?? 'storybook_gouache';
  const blobPack: BlobPackId = opts.blobPack ?? 'core';

  const sampled = await samplePhotoColorsOffline(opts.imageBuf);
  let source: 'gemini_vision' | 'pixel_sampler' = 'gemini_vision';
  let dna = await extractDnaWithGeminiVision(opts.imageBuf, opts.mimeType, {
    mode: opts.mode,
    artStyle,
    archetype,
    species,
    finish,
    apiKey: opts.apiKey,
  });

  if (!dna) {
    source = 'pixel_sampler';
    const spInfo = BLOB_SPECIES_CATALOG.find((s) => s.id === species) ?? BLOB_SPECIES_CATALOG[0];
    dna = normalizeCharacterDna({
      id: `photo_${Date.now().toString(36)}`,
      name: opts.mode === 'blob' ? `My ${spInfo.label}` : 'Photo Mascot',
      role: 'Custom Companion',
      primaryMode: opts.mode,
      blob: {
        archetype,
        species,
        finish,
        bodyHex: sampled.outerHex,
        accentHex: sampled.accentHex,
        cheekHex: '#F58E96',
        irisGlowHex: spInfo.defaultIrisHex,
        use25DProBase: true,
      },
      rigged: {
        artStyle,
        personality: 'warm_friendly',
        skinHex: sampled.skinHex,
        eyeIrisHex: '#4B2B20',
        cheekHex: '#EE7E78',
        hair: { style: 'fluffy_curls', baseHex: sampled.hairHex, accessoryHex: sampled.accentHex, cheekTendrils: false },
        face: { glasses: 'none', glassesHex: '#3F3155', headphones: false, headphonesHex: '#2EB88B', facialHair: 'none' },
        outfit: {
          style: 'hoodie',
          innerHex: '#FAF5ED',
          outerHex: sampled.outerHex,
          accentHex: sampled.accentHex,
          pantsHex: sampled.pantsHex,
          shoeStyle: 'sneakers',
          shoeHex: sampled.accentHex,
          shoeAccentHex: sampled.outerHex,
        },
      },
    });
  }

  if (opts.traceCustomProp) {
    try {
      const traced = await traceImageToBezierPaths(opts.imageBuf, { maxVertices: 20, targetHalfSize: 34 });
      dna.customPropPath = { ...traced.shape, fillHex: traced.fillHex, placement: 'floating_buddy', scale: 64 };
    } catch {
      // Non-fatal if image couldn't be traced
    }
  }

  const conceptImageDataUrl = opts.imagineConcept
    ? await generateConceptIllustration(opts.imageBuf, opts.mimeType, dna, opts.apiKey)
    : undefined;

  const lottie =
    opts.mode === 'blob'
      ? compileBlobMascot(dna, blobPack).doc
      : compileRiggedMascot(dna, { styleOverride: artStyle, lipSyncText: opts.lipSyncText }).doc;

  return {
    source,
    dna,
    mode: opts.mode,
    blobPack,
    lottie,
    conceptImageDataUrl,
    sampledPalette: sampled,
  };
}
