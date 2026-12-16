/**
 * MascotForge v2.0 Standalone Local Studio Server (`studio/server.ts`)
 *
 * 100% self-contained zero-coupling local server. Run from anywhere:
 *   npm run studio                      (inside character-mascots/)
 *   npx tsx character-mascots/studio/server.ts
 *
 * Smoke check mode (exits cleanly after verifying routes & templates):
 *   npx tsx character-mascots/studio/server.ts --check
 */

import fs from 'fs';
import http from 'http';
import path from 'path';
import {
  ART_STYLE_CATALOG,
  BLOB_ARCHETYPE_CATALOG,
  BLOB_FINISH_CATALOG,
  BLOB_SPECIES_CATALOG,
  listCharacterDnas,
  loadCharacterDna,
  normalizeCharacterDna,
  saveCharacterDna,
  type BlobPackId,
} from '../src/dna/characterDna';
import { exportMascotPack } from '../src/exporters/packExporter';
import { compileBlobMascot } from '../src/generators/blob/blobCompiler';
import { compilePathAMultiColorMascot } from '../src/generators/photoEngines/pathAMultiColorTrace';
import { compilePathBPhotoPuppet } from '../src/generators/photoEngines/pathBPhotoPuppet';
import {
  compileBlueprintToLottie,
  runPathCAgentVectorDesigner,
  type PathCModelTier,
} from '../src/generators/photoEngines/pathCAgentVectorDesigner';
import {
  compileHumanoidBlueprintToLottie,
  runPathCHumanoidDesigner,
  type HumanoidLocalStyleId,
} from '../src/generators/photoEngines/pathCHumanoidCompiler';
import {
  COZY_GRANDPA_BLUEPRINT,
  ROYAL_SAGE_BLUEPRINT,
} from '../src/generators/photoEngines/sampleHumanoidReplicas';
import {
  ART_UNIVERSE_V2_CATALOG,
  compileFluidCharacterV2,
} from '../src/generators/v2/fluidCharacterCompiler';
import { runHybridAiPhotoReplicaV2 } from '../src/generators/v2/hybridAiReplica';
import {
  ALL_V2_CAST,
  ORIGINAL_6_CAST,
  POPBLOCK_6_CAST,
  STORYBOOK_V2_REPLICAS,
} from '../src/generators/v2/sampleCastV2';
import { BODY_ARCHETYPE_V2_CATALOG } from '../src/engine/fluid/spineDeformer';
import {
  compileCreatureMascotV3,
  type CreatureMascotV3Spec,
} from '../src/generators/creature/creatureCompiler';
import { FLAGSHIP_CREATURES_V3 } from '../src/generators/creature/sampleCreaturesV3';
import { CREATURE_EYE_MOOD_CATALOG } from '../src/engine/creature/ocularEngine';
import { WING_ACTION_CATALOG } from '../src/engine/creature/avianWingSolver';
import {
  BODY_PHYSICS_CATALOG,
  LOCOMOTION_PATH_CATALOG,
} from '../src/engine/creature/locomotionEngine';
import { compileRiggedMascot } from '../src/generators/rigged/riggedCompiler';
import { generateMascotFromPhoto } from '../src/generators/trace/photoPipeline';
import { traceImageToBezierPaths } from '../src/generators/trace/vectorTracer';

const PORT = Number(process.env.PORT ?? 4173);
const ASSET_VER = Date.now().toString(36);
const STUDIO_DIR = path.dirname(__filename);
const INDEX_HTML_PATH = path.join(STUDIO_DIR, 'index.html');

function readJsonBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    const LIMIT = 18 * 1024 * 1024;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > LIMIT) {
        reject(new Error('Payload too large (>18MB)'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: http.ServerResponse, status: number, payload: unknown) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function decodeDataUrl(dataUrl: string): { buf: Buffer; mimeType: string } {
  const match = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl);
  if (!match) throw new Error('Expected base64 data URL (data:image/...;base64,...)');
  return { mimeType: match[1], buf: Buffer.from(match[2], 'base64') };
}

if (process.argv.includes('--check')) {
  const sampleBlob = compileBlobMascot(
    { id: 'check_blob', blob: { archetype: 'tall_bean', species: 'cat_blob', finish: 'storybook_gouache', bodyHex: '#FFB5A7', accentHex: '#FF758F', cheekHex: '#F58E96', irisGlowHex: '#8C7CFF', use25DProBase: true } },
    'core',
  );
  const sampleRig = compileRiggedMascot({ id: 'check_rig' }, { styleOverride: 'rubberhose_retro', lipSyncText: 'Hello world!' });
  const sampleCreature = compileCreatureMascotV3(FLAGSHIP_CREATURES_V3[0]);
  console.log(
    `[Myscots Studio Check OK] blobLayers=${sampleBlob.doc.layers.length} rigLayers=${sampleRig.doc.layers.length} creatureLayers=${sampleCreature.doc.layers.length} indexExists=${fs.existsSync(INDEX_HTML_PATH)}`,
  );
  process.exit(0);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);

  try {
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    if (req.method === 'GET' && url.pathname.startsWith('/assets/')) {
      const safeName = path.basename(url.pathname.slice('/assets/'.length));
      const filePath = path.join(STUDIO_DIR, 'assets', safeName);
      if (!fs.existsSync(filePath)) {
        sendJson(res, 404, { error: 'Asset not found' });
        return;
      }
      const ext = path.extname(safeName).toLowerCase();
      const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.svg' ? 'image/svg+xml' : 'image/png';
      res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
      res.end(fs.readFileSync(filePath));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/catalog') {
      sendJson(res, 200, {
        archetypes: BLOB_ARCHETYPE_CATALOG,
        finishes: BLOB_FINISH_CATALOG,
        species: BLOB_SPECIES_CATALOG,
        artStyles: ART_STYLE_CATALOG,
        v2Universes: ART_UNIVERSE_V2_CATALOG,
        v2Bodies: Object.values(BODY_ARCHETYPE_V2_CATALOG),
        v2Cast: [
          ...ORIGINAL_6_CAST.map((s) => ({ ...s, collection: 'original' as const })),
          ...STORYBOOK_V2_REPLICAS.map((s) => ({ ...s, collection: 'storybook' as const })),
          ...POPBLOCK_6_CAST.map((s) => ({ ...s, collection: 'popblock' as const })),
        ].map((s) => ({
          id: s.id,
          name: s.name,
          role: s.role,
          collection: s.collection,
          artUniverse: s.artUniverse,
          bodyArchetype: s.bodyArchetype,
          acting: s.acting,
          thumbUrl: `/assets/v2-${s.id}.png?v=${ASSET_VER}`,
          spec: s,
        })),
        v3Creatures: FLAGSHIP_CREATURES_V3.map((c) => ({
          id: c.id,
          name: c.name,
          role: c.role,
          species: c.species,
          artUniverse: c.artUniverse,
          thumbUrl: `/assets/v3-${c.id}.png?v=${ASSET_VER}`,
          spec: c,
        })),
        v3EyeMoods: CREATURE_EYE_MOOD_CATALOG,
        v3WingActions: WING_ACTION_CATALOG,
        v3BodyPhysics: BODY_PHYSICS_CATALOG,
        v3LocomotionPaths: LOCOMOTION_PATH_CATALOG,
        geminiEnabled: Boolean(process.env.GEMINI_API_KEY),
        vault: listCharacterDnas(),
      });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/vault') {
      sendJson(res, 200, { vault: listCharacterDnas() });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/vault') {
      const body = await readJsonBody(req);
      const saved = saveCharacterDna(body.dna ?? body);
      sendJson(res, 200, { saved, vault: listCharacterDnas() });
      return;
    }

    if (req.method === 'GET' && url.pathname.startsWith('/api/vault/')) {
      const id = decodeURIComponent(url.pathname.slice('/api/vault/'.length));
      const dna = loadCharacterDna(id);
      if (!dna) {
        sendJson(res, 404, { error: 'DNA profile not found' });
        return;
      }
      sendJson(res, 200, { dna });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/compile-blob') {
      const body = await readJsonBody(req);
      const pack: BlobPackId = (['core', 'physics', 'streaks', 'evolve'] as BlobPackId[]).includes(body.pack)
        ? body.pack
        : 'core';
      const compiled = compileBlobMascot(body.dna ?? body, pack);
      sendJson(res, 200, { lottie: compiled.doc, dna: compiled.dna, pack: compiled.pack });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/compile-rigged') {
      const body = await readJsonBody(req);
      const dna = normalizeCharacterDna(body.dna ?? body);
      const compiled = compileRiggedMascot(dna, {
        styleOverride: body.styleOverride,
        lipSyncText: typeof body.lipSyncText === 'string' ? body.lipSyncText : undefined,
      });
      sendJson(res, 200, { lottie: compiled.doc, dna: compiled.dna, style: compiled.style });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/photo-to-mascot') {
      const body = await readJsonBody(req);
      if (!body.imageDataUrl) {
        sendJson(res, 400, { error: 'Missing imageDataUrl' });
        return;
      }
      const { buf, mimeType } = decodeDataUrl(body.imageDataUrl);
      const result = await generateMascotFromPhoto({
        imageBuf: buf,
        mimeType,
        mode: body.mode === 'rigged' ? 'rigged' : 'blob',
        artStyle: body.artStyle,
        archetype: body.archetype,
        species: body.species,
        finish: body.finish,
        blobPack: body.blobPack,
        lipSyncText: body.lipSyncText,
        imagineConcept: Boolean(body.imagineConcept),
        traceCustomProp: Boolean(body.traceCustomProp),
        apiKey: typeof body.apiKey === 'string' ? body.apiKey : undefined,
      });
      sendJson(res, 200, result);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/trace-prop') {
      const body = await readJsonBody(req);
      if (!body.imageDataUrl) {
        sendJson(res, 400, { error: 'Missing imageDataUrl' });
        return;
      }
      const { buf } = decodeDataUrl(body.imageDataUrl);
      const traced = await traceImageToBezierPaths(buf, {
        maxVertices: Number(body.maxVertices ?? 22),
        targetHalfSize: 34,
        bgTolerance: Number(body.bgTolerance ?? 44),
        invertMask: Boolean(body.invertMask),
      });
      sendJson(res, 200, traced);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/path-a') {
      const body = await readJsonBody(req);
      if (!body.imageDataUrl) { sendJson(res, 400, { error: 'Missing imageDataUrl' }); return; }
      const { buf } = decodeDataUrl(body.imageDataUrl);
      const pack: BlobPackId = (['core', 'physics', 'streaks', 'evolve'] as BlobPackId[]).includes(body.pack) ? body.pack : 'core';
      const result = await compilePathAMultiColorMascot({
        imageBuf: buf,
        pack,
        mountWuggiFace: body.mountWuggiFace !== false,
        colorCount: Number(body.colorCount ?? 5),
        bgTolerance: Number(body.bgTolerance ?? 44),
      });
      sendJson(res, 200, result);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/gemini-models') {
      const body = await readJsonBody(req);
      const apiKey = (typeof body.apiKey === 'string' ? body.apiKey.trim() : '') || process.env.GEMINI_API_KEY;
      if (!apiKey) {
        sendJson(res, 400, { error: 'Paste your Gemini API key first to fetch live models.' });
        return;
      }
      const apiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(apiKey)}`,
      );
      if (!apiRes.ok) {
        const txt = await apiRes.text();
        sendJson(res, apiRes.status, { error: `Google Models API HTTP ${apiRes.status}: ${txt.slice(0, 200)}` });
        return;
      }
      const payload: any = await apiRes.json();
      const rawModels: any[] = Array.isArray(payload.models) ? payload.models : [];
      const models = rawModels
        .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map((m) => {
          const id = String(m.name ?? '').replace(/^models\//, '');
          const isImageModel = /image|nano|banana/i.test(id) || /image generation/i.test(String(m.description ?? ''));
          return {
            id,
            displayName: String(m.displayName ?? id),
            description: String(m.description ?? ''),
            isImageModel,
          };
        })
        .filter((m) => /gemini/i.test(m.id))
        .sort((a, b) => {
          // Put highest version numbers (e.g. 3.x > 2.5 > 2.0 > 1.5) and Pro/Flash at top!
          const ver = (s: string) => {
            const match = /gemini-(\d+(?:\.\d+)?)/.exec(s);
            return match ? parseFloat(match[1]) : 0;
          };
          const diff = ver(b.id) - ver(a.id);
          if (diff !== 0) return diff;
          return a.id.localeCompare(b.id);
        });
      sendJson(res, 200, { models });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/path-b') {
      const body = await readJsonBody(req);
      if (!body.imageDataUrl) { sendJson(res, 400, { error: 'Missing imageDataUrl' }); return; }
      const { buf, mimeType } = decodeDataUrl(body.imageDataUrl);
      const result = await compilePathBPhotoPuppet({
        imageBuf: buf,
        mimeType,
        apiKey: typeof body.apiKey === 'string' ? body.apiKey : undefined,
        visionModel: typeof body.visionModel === 'string' ? body.visionModel : undefined,
        imageEditModel: typeof body.imageEditModel === 'string' ? body.imageEditModel : undefined,
        bgTolerance: Number(body.bgTolerance ?? 42),
        overlayAnimatedFace: Boolean(body.overlayAnimatedFace),
        cleanFaceWithAi: Boolean(body.cleanFaceWithAi),
      });
      sendJson(res, 200, result);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/path-c') {
      const body = await readJsonBody(req);
      if (!body.imageDataUrl) { sendJson(res, 400, { error: 'Missing imageDataUrl' }); return; }
      const { buf, mimeType } = decodeDataUrl(body.imageDataUrl);
      const rigType = body.rigType === 'blob' ? 'blob' : 'humanoid';
      if (rigType === 'humanoid') {
        const result = await runPathCHumanoidDesigner({
          imageBuf: buf,
          mimeType,
          apiKey: typeof body.apiKey === 'string' ? body.apiKey : undefined,
          drawModel: typeof body.drawModel === 'string' ? body.drawModel : undefined,
          qaModel: typeof body.qaModel === 'string' ? body.qaModel : undefined,
          runVisualQa: body.runVisualQa !== false,
        });
        sendJson(res, 200, { ...result, rigType: 'humanoid' });
        return;
      }
      const pack: BlobPackId = (['core', 'physics', 'streaks', 'evolve'] as BlobPackId[]).includes(body.pack) ? body.pack : 'core';
      const modelTier: PathCModelTier = body.modelTier === 'pro' || body.modelTier === 'flash' ? body.modelTier : 'hybrid';
      const result = await runPathCAgentVectorDesigner({
        imageBuf: buf,
        mimeType,
        apiKey: typeof body.apiKey === 'string' ? body.apiKey : undefined,
        modelTier,
        drawModel: typeof body.drawModel === 'string' ? body.drawModel : undefined,
        qaModel: typeof body.qaModel === 'string' ? body.qaModel : undefined,
        pack,
        runVisualQa: body.runVisualQa !== false,
      });
      sendJson(res, 200, { ...result, rigType: 'blob' });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/v2-cast') {
      const id = url.searchParams.get('id') || 'orig_kiko';
      const base = ALL_V2_CAST.find((c) => c.id === id) ?? ALL_V2_CAST[0];
      const actOverride = url.searchParams.get('acting') as any;
      const univOverride = url.searchParams.get('universe') as any;
      const validAct = ['energetic', 'cool_deadpan', 'warm_cozy', 'royal_dramatic', 'shy_sweet'];
      const validUniv = ['vinyl_pop', 'bento_cut', 'editorial_ink', 'storybook_editorial', 'popblock_studio'];
      const spec = {
        ...base,
        ...(actOverride && validAct.includes(actOverride) ? { acting: actOverride } : {}),
        ...(univOverride && validUniv.includes(univOverride) ? { artUniverse: univOverride } : {}),
      };
      const compiled = compileFluidCharacterV2(spec);
      sendJson(res, 200, { lottie: compiled.doc, spec: compiled.spec });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/creature-v3') {
      const id = url.searchParams.get('id') || 'creature_ollie_owl';
      const base = FLAGSHIP_CREATURES_V3.find((c) => c.id === id) ?? FLAGSHIP_CREATURES_V3[0];
      const compiled = compileCreatureMascotV3(base);
      sendJson(res, 200, { lottie: compiled.doc, spec: compiled.spec, stageW: compiled.stageW, stageH: compiled.stageH });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/compile-creature-v3') {
      const body = await readJsonBody(req);
      const raw = body.spec ?? body;
      const base = FLAGSHIP_CREATURES_V3.find((c) => c.id === raw?.id || c.species === raw?.species) ?? FLAGSHIP_CREATURES_V3[0];
      const spec: CreatureMascotV3Spec = {
        ...base,
        ...raw,
        motionDna: {
          ...base.motionDna,
          ...(raw?.motionDna ?? {}),
        },
      };
      const compiled = compileCreatureMascotV3(spec);
      sendJson(res, 200, { lottie: compiled.doc, spec: compiled.spec, stageW: compiled.stageW, stageH: compiled.stageH });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/photo-to-v2') {
      const body = await readJsonBody(req);
      if (!body.imageDataUrl) {
        sendJson(res, 400, { error: 'Missing imageDataUrl' });
        return;
      }
      const { buf, mimeType } = decodeDataUrl(body.imageDataUrl);
      const result = await runHybridAiPhotoReplicaV2({
        imageBuf: buf,
        mimeType,
        apiKey: typeof body.apiKey === 'string' ? body.apiKey : undefined,
        preferredUniverse: body.preferredUniverse,
        preferredBody: body.preferredBody,
        preferredActing: body.preferredActing,
        userNote: typeof body.userNote === 'string' ? body.userNote : undefined,
        drawModel: typeof body.drawModel === 'string' ? body.drawModel : undefined,
        qaModel: typeof body.qaModel === 'string' ? body.qaModel : undefined,
        runVisualQa: body.runVisualQa !== false,
      });
      sendJson(res, 200, result);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/compile-v2') {
      const body = await readJsonBody(req);
      const base = ALL_V2_CAST[0];
      const raw = body.spec ?? body;
      const spec = {
        ...base,
        ...raw,
        hair: { ...base.hair, ...(raw.hair ?? {}) },
        face: { ...base.face, ...(raw.face ?? {}) },
        outfit: { ...base.outfit, ...(raw.outfit ?? {}) },
      };
      const compiled = compileFluidCharacterV2(spec);
      sendJson(res, 200, { lottie: compiled.doc, spec: compiled.spec });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/creature-v3') {
      const id = url.searchParams.get('id') || 'creature_ollie_owl';
      const base = FLAGSHIP_CREATURES_V3.find((c) => c.id === id) ?? FLAGSHIP_CREATURES_V3[0];
      const compiled = compileCreatureMascotV3(base);
      sendJson(res, 200, { lottie: compiled.doc, spec: compiled.spec, stageW: compiled.stageW, stageH: compiled.stageH });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/compile-creature-v3') {
      const body = await readJsonBody(req);
      const raw = body.spec ?? body;
      const base = FLAGSHIP_CREATURES_V3.find((c) => c.id === raw?.id || c.species === raw?.species) ?? FLAGSHIP_CREATURES_V3[0];
      const spec: CreatureMascotV3Spec = {
        ...base,
        ...raw,
        motionDna: {
          ...base.motionDna,
          ...(raw?.motionDna ?? {}),
        },
      };
      const compiled = compileCreatureMascotV3(spec);
      sendJson(res, 200, { lottie: compiled.doc, spec: compiled.spec, stageW: compiled.stageW, stageH: compiled.stageH });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/humanoid-replica') {
      const id = url.searchParams.get('id') || 'royal_sage';
      const styleParam = url.searchParams.get('style') as HumanoidLocalStyleId | null;
      const validStyles: HumanoidLocalStyleId[] = ['original', 'neo_duolingo_flat', 'rubberhose_retro', 'chibi_anime_cel', 'clay_plush_3d'];
      const stylePreset: HumanoidLocalStyleId = styleParam && validStyles.includes(styleParam) ? styleParam : 'original';
      const bp = id === 'cozy_grandpa' ? COZY_GRANDPA_BLUEPRINT : ROYAL_SAGE_BLUEPRINT;
      const compiled = compileHumanoidBlueprintToLottie(bp, { stylePreset });
      sendJson(res, 200, { lottie: compiled.doc, blueprint: bp, stylePreset });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/compile-humanoid-blueprint') {
      const body = await readJsonBody(req);
      const validStyles: HumanoidLocalStyleId[] = ['original', 'neo_duolingo_flat', 'rubberhose_retro', 'chibi_anime_cel', 'clay_plush_3d'];
      const stylePreset: HumanoidLocalStyleId = validStyles.includes(body.stylePreset) ? body.stylePreset : 'original';
      const compiled = compileHumanoidBlueprintToLottie(body.blueprint ?? {}, {
        stylePreset,
        lipSyncText: typeof body.lipSyncText === 'string' ? body.lipSyncText : undefined,
      });
      sendJson(res, 200, { lottie: compiled.doc, blueprint: body.blueprint, stylePreset });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/compile-blueprint') {
      const body = await readJsonBody(req);
      const pack: BlobPackId = (['core', 'physics', 'streaks', 'evolve'] as BlobPackId[]).includes(body.pack) ? body.pack : 'core';
      const bp = { ...(body.blueprint ?? {}), ...(body.finish ? { finish: body.finish } : {}) };
      const compiled = compileBlueprintToLottie(bp, pack);
      sendJson(res, 200, { lottie: compiled.doc, blueprint: compiled.blueprint, pack });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/export-pack') {
      const body = await readJsonBody(req);
      const summary = await exportMascotPack({
        dna: body.dna ?? body,
        mode: body.mode === 'rigged' ? 'rigged' : 'blob',
        includeAllBlobPacks: body.includeAllBlobPacks !== false,
        lipSyncText: typeof body.lipSyncText === 'string' ? body.lipSyncText : undefined,
      });
      sendJson(res, 200, summary);
      return;
    }

    sendJson(res, 404, { error: 'Route not found' });
  } catch (err: any) {
    sendJson(res, 500, { error: err?.message ?? 'Internal MascotForge server error' });
  }
});

server.listen(PORT, () => {
  console.log(`\n  myscots Studio v3.0 running at http://localhost:${PORT}\n`);
});
