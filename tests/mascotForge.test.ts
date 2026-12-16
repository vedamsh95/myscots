import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  ART_STYLE_CATALOG,
  BLOB_ARCHETYPE_CATALOG,
  BLOB_FINISH_CATALOG,
  listCharacterDnas,
  loadCharacterDna,
  saveCharacterDna,
  type BlobPackId,
} from '../src/dna/characterDna';
import { deriveOklchRamp, srgbToOklch } from '../src/dna/oklchPalette';
import { loadCanvasKit } from '../src/engine/canvasKitLoader';
import { compileTextToVisemes } from '../src/engine/visemeEngine';
import { exportMascotPack } from '../src/exporters/packExporter';
import { compileBlobMascot } from '../src/generators/blob/blobCompiler';
import { compilePathAMultiColorMascot } from '../src/generators/photoEngines/pathAMultiColorTrace';
import { compilePathBPhotoPuppet } from '../src/generators/photoEngines/pathBPhotoPuppet';
import { compileBlueprintToLottie } from '../src/generators/photoEngines/pathCAgentVectorDesigner';
import { compileHumanoidBlueprintToLottie } from '../src/generators/photoEngines/pathCHumanoidCompiler';
import { COZY_GRANDPA_BLUEPRINT, ROYAL_SAGE_BLUEPRINT } from '../src/generators/photoEngines/sampleHumanoidReplicas';
import { compileRiggedMascot } from '../src/generators/rigged/riggedCompiler';
import { ART_UNIVERSE_V2_CATALOG, compileFluidCharacterV2 } from '../src/generators/v2/fluidCharacterCompiler';
import { normalizeFluidV2Spec } from '../src/generators/v2/hybridAiReplica';
import { ALL_V2_CAST, ORIGINAL_6_CAST } from '../src/generators/v2/sampleCastV2';
import { compileCreatureMascotV3 } from '../src/generators/creature/creatureCompiler';
import { FLAGSHIP_CREATURES_V3 } from '../src/generators/creature/sampleCreaturesV3';
import { LOCOMOTION_PATH_CATALOG } from '../src/engine/creature/locomotionEngine';
import { traceImageToBezierPaths } from '../src/generators/trace/vectorTracer';

const PACKAGE_ROOT = path.resolve(path.dirname(__filename), '..');

function assertStrictSkottieDoc(doc: any, label: string) {
  assert.equal(doc.v, '5.7.4', `${label}: Bodymovin version must be 5.7.4`);
  assert.equal(doc.fr, 60, `${label}: framerate must be 60fps`);
  assert.ok(Array.isArray(doc.layers) && doc.layers.length > 5, `${label}: must contain shape layers`);

  const json = JSON.stringify(doc);
  assert.equal(json.includes('NaN'), false, `${label}: contains NaN`);
  assert.equal(json.includes('null'), false, `${label}: contains null`);

  for (const l of doc.layers) {
    assert.equal(l.ty, 4, `${label}: layer ${l.nm} must be ty: 4`);
  }

  // Zero geometric el/rc primitives anywhere in shape trees!
  const walk = (node: any) => {
    if (!node || typeof node !== 'object') return;
    assert.notEqual(node.ty, 'el', `${label}: forbidden el primitive found`);
    assert.notEqual(node.ty, 'rc', `${label}: forbidden rc primitive found`);
    if (Array.isArray(node)) node.forEach(walk);
    else Object.values(node).forEach(walk);
  };
  walk(doc.layers);
}

test('1. Zero-coupling guard: src/, studio/, tests/ contain ZERO imports or paths escaping character-mascots/', () => {
  const dirsToScan = ['src', 'studio', 'tests'].map((d) => path.join(PACKAGE_ROOT, d));
  const violations: string[] = [];

  const scan = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scan(full);
      } else if (entry.name.endsWith('.ts')) {
        const content = fs.readFileSync(full, 'utf8');
        const rel = path.relative(PACKAGE_ROOT, full);
        if (rel !== 'tests/mascotForge.test.ts' && /assets\/animations|components\/motion|scripts\/motion|\/tool\//i.test(content)) {
          violations.push(`${rel} (forbidden parent reference)`);
        }
        // Check every relative path literal (`../...`) resolves strictly INSIDE character-mascots/!
        for (const m of content.matchAll(/['"`](\.\.[^'"`\n]+)['"`]/g)) {
          const target = m[1];
          const resolved = path.resolve(path.dirname(full), target);
          if (!resolved.startsWith(PACKAGE_ROOT)) {
            violations.push(`${rel} -> ${target} escapes package root!`);
          }
        }
      }
    }
  };
  dirsToScan.forEach(scan);
  assert.deepEqual(violations, [], `Found forbidden external/parent coupling in: ${violations.join(', ')}`);
});

test('2. OKLCH palette harmonizer produces perceptually ordered, non-muddy ramps', () => {
  for (const hex of ['#FFB5A7', '#8AE2A2', '#7C5CFC', '#F59E0B', '#111111']) {
    const ramp = deriveOklchRamp(hex);
    const lBase = srgbToOklch(ramp.base[0], ramp.base[1], ramp.base[2]).L;
    const lShade = srgbToOklch(ramp.shade[0], ramp.shade[1], ramp.shade[2]).L;
    const lLit = srgbToOklch(ramp.lit[0], ramp.lit[1], ramp.lit[2]).L;
    const lEdge = srgbToOklch(ramp.edge[0], ramp.edge[1], ramp.edge[2]).L;
    assert.ok(lLit > lBase, `${hex}: lit must be brighter than base`);
    assert.ok(lShade < lBase, `${hex}: shade must be darker than base`);
    assert.ok(lEdge < lBase && lEdge >= 0.24, `${hex}: edge must be hue-matched & darker than base`);
  }
});

test('3. Character DNA Vault save / load / list round-trip works in isolated temp vault', () => {
  const tmpVault = fs.mkdtempSync(path.join(os.tmpdir(), 'mascotforge-vault-'));
  try {
    const saved = saveCharacterDna(
      {
        id: 'Test Bean!',
        name: 'Matcha Bean',
        primaryMode: 'blob',
        blob: {
          archetype: 'tall_bean',
          species: 'sprout_blob',
          finish: 'retro_pie_ink',
          bodyHex: '#8AE2A2',
          accentHex: '#22C55E',
          cheekHex: '#F58E96',
          irisGlowHex: '#34D399',
          use25DProBase: true,
        },
      },
      tmpVault,
    );
    assert.equal(saved.id, 'test_bean_');
    const loaded = loadCharacterDna('test_bean_', tmpVault);
    assert.ok(loaded);
    assert.equal(loaded!.blob.archetype, 'tall_bean');
    assert.equal(loaded!.blob.finish, 'retro_pie_ink');
    assert.equal(listCharacterDnas(tmpVault).length, 1);
  } finally {
    fs.rmSync(tmpVault, { recursive: true, force: true });
  }
});

test('4. All 5 Blob Body Archetypes × 3 Finishes × 4 Packs pass strict Skottie contract', () => {
  const packs: BlobPackId[] = ['core', 'physics', 'streaks', 'evolve'];
  for (const arch of BLOB_ARCHETYPE_CATALOG) {
    for (const pack of packs) {
      const { doc } = compileBlobMascot(
        {
          id: `blob_${arch.id}_${pack}`,
          blob: {
            archetype: arch.id,
            species: 'cat_blob',
            finish: 'storybook_gouache',
            bodyHex: '#FFB5A7',
            accentHex: '#FF758F',
            cheekHex: '#F58E96',
            irisGlowHex: '#8C7CFF',
            use25DProBase: true,
          },
        },
        pack,
      );
      assertStrictSkottieDoc(doc, `Blob ${arch.id}/${pack}`);
    }
  }

  for (const fin of BLOB_FINISH_CATALOG) {
    const { doc } = compileBlobMascot(
      {
        id: `fin_${fin.id}`,
        blob: {
          archetype: 'plush_cube',
          species: 'bear_blob',
          finish: fin.id,
          bodyHex: '#E8B37C',
          accentHex: '#FFF1DC',
          cheekHex: '#F58E96',
          irisGlowHex: '#F59E0B',
          use25DProBase: true,
        },
      },
      'core',
    );
    assertStrictSkottieDoc(doc, `Blob finish ${fin.id}`);
  }
});

test('5. All 5 Seamless-Joint Rigged Styles + Text Viseme Lip-Sync pass strict Skottie contract', () => {
  const cues = compileTextToVisemes('Welcome to MascotForge!', { startFrame: 241, endFrame: 360 });
  assert.ok(cues.length >= 6, 'Viseme compiler must produce multi-syllable cues');

  for (const st of ART_STYLE_CATALOG) {
    const { doc } = compileRiggedMascot(
      { id: `rig_${st.id}`, primaryMode: 'rigged' },
      { styleOverride: st.id, lipSyncText: 'Hello MascotForge!' },
    );
    assertStrictSkottieDoc(doc, `Rigged ${st.id}`);
  }
});

test('6. Real Image-to-Cubic-Bézier Vector Contour Tracer extracts valid Lottie path', async () => {
  const ck = await loadCanvasKit();
  const surf = ck.MakeSurface(96, 96);
  const canvas = surf.getCanvas();
  canvas.clear(ck.TRANSPARENT);
  const paint = new ck.Paint();
  paint.setColor(ck.Color4f(0.49, 0.36, 0.99, 1));
  canvas.drawCircle(48, 48, 30, paint);
  const img = surf.makeImageSnapshot();
  const pngBytes = Buffer.from(img.encodeToBytes());
  paint.delete();
  img.delete();
  surf.delete();

  const traced = await traceImageToBezierPaths(pngBytes, { maxVertices: 20, targetHalfSize: 36 });
  assert.equal(traced.shape.c, true);
  assert.ok(traced.vertexCount >= 6 && traced.vertexCount <= 20, `Expected 6..20 vertices, got ${traced.vertexCount}`);
  assert.equal(traced.shape.v.length, traced.shape.i.length);
  assert.equal(traced.shape.v.length, traced.shape.o.length);
  assert.ok(traced.coverageRatio > 0.15);
});

test('7. One-Click App + Transparent Skia Skottie Sticker Pack Exporter builds complete bundle', async () => {
  const tmpExport = fs.mkdtempSync(path.join(os.tmpdir(), 'mascotforge-export-'));
  try {
    const res = await exportMascotPack({
      dna: {
        id: 'pack_test_ghost',
        name: 'Ghost Kitty',
        primaryMode: 'blob',
        blob: {
          archetype: 'floating_ghost',
          species: 'cat_blob',
          finish: 'storybook_gouache',
          bodyHex: '#9BE7FF',
          accentHex: '#FF758F',
          cheekHex: '#F58E96',
          irisGlowHex: '#38BDF8',
          use25DProBase: true,
        },
      },
      mode: 'blob',
      includeAllBlobPacks: false,
      exportsDir: tmpExport,
    });

    assert.ok(fs.existsSync(path.join(res.packDir, 'character.dna.json')));
    assert.ok(fs.existsSync(path.join(res.packDir, 'mascot-core.json')));
    assert.ok(fs.existsSync(path.join(res.packDir, 'MascotWidget.tsx')));
    assert.ok(fs.existsSync(path.join(res.packDir, 'stickers.png')));
    assert.ok(fs.statSync(path.join(res.packDir, 'stickers.png')).size > 5000, 'stickers.png must be non-empty PNG');
    assert.ok(res.stickerDataUrl.startsWith('data:image/png;base64,'));
  } finally {
    fs.rmSync(tmpExport, { recursive: true, force: true });
  }
});

test('8. Path A (Multi-Color Vector Tracer) compiles synthetic multi-color mascot into strict 42-state Skottie', async () => {
  const ck = await loadCanvasKit();
  const surf = ck.MakeSurface(120, 120);
  const canvas = surf.getCanvas();
  canvas.clear(ck.Color4f(1, 1, 1, 1));
  const p1 = new ck.Paint(); p1.setColor(ck.Color4f(0.95, 0.72, 0.35, 1));
  canvas.drawCircle(60, 68, 38, p1);
  const p2 = new ck.Paint(); p2.setColor(ck.Color4f(0.25, 0.78, 0.45, 1));
  canvas.drawRect(ck.XYWHRect(38, 22, 44, 24), p2);
  const img = surf.makeImageSnapshot();
  const pngBuf = Buffer.from(img.encodeToBytes());
  p1.delete(); p2.delete(); img.delete(); surf.delete();

  const res = await compilePathAMultiColorMascot({ imageBuf: pngBuf, pack: 'core', mountWuggiFace: true, colorCount: 4 });
  assert.ok(res.layerCount >= 2, `Expected >=2 color layers, got ${res.layerCount}`);
  assert.ok(res.svgPreview.includes('<path'));
  assertStrictSkottieDoc(res.lottie, 'Path A Core');
});

test('9. Path B (Photo-to-Puppet Split Head/Body) builds valid 8-state embedded-asset Lottie rig', async () => {
  const ck = await loadCanvasKit();
  const surf = ck.MakeSurface(128, 128);
  const canvas = surf.getCanvas();
  canvas.clear(ck.Color4f(1, 1, 1, 1));
  const p = new ck.Paint(); p.setColor(ck.Color4f(0.55, 0.42, 0.96, 1));
  canvas.drawCircle(64, 68, 44, p);
  const img = surf.makeImageSnapshot();
  const pngBuf = Buffer.from(img.encodeToBytes());
  p.delete(); img.delete(); surf.delete();

  const res = await compilePathBPhotoPuppet({ imageBuf: pngBuf, mimeType: 'image/png', overlayAnimatedFace: true });
  const doc: any = res.lottie;
  assert.equal(doc.v, '5.7.4');
  assert.equal(doc.fr, 60);
  assert.equal(doc.assets.length, 2, 'Must embed articulated head + body PNG assets');
  assert.ok(res.cutoutPreviewDataUrl.startsWith('data:image/png;base64,'));
});

test('10. Path C (Autonomous AI Vector Designer Blueprint Compiler) compiles custom shapes into strict 42-state Skottie', () => {
  const { doc } = compileBlueprintToLottie(
    {
      name: 'Croissant Chef',
      bodyHex: '#F3B664',
      accentHex: '#FFF8EC',
      mouthStyle: 'happy_grin',
      bodyContour: [[0, -96], [56, -78], [68, -32], [44, -4], [0, 0], [-44, -4], [-68, -32], [-56, -78]],
      frontParts: [
        { name: 'ChefHat', fillHex: '#FFFFFF', points: [[-26, -90], [-30, -124], [0, -138], [30, -124], [26, -90]] },
      ],
      backParts: [
        { name: 'LeftHorn', fillHex: '#D98E32', points: [[-56, -54], [-78, -38], [-62, -16], [-44, -30]] },
      ],
    },
    'core',
  );
  assertStrictSkottieDoc(doc, 'Path C Blueprint Core');
});

test('11. Path C Humanoid Skeleton Compiler + all 5 $0 local restyles pass strict Phase B Skottie contract', () => {
  const styles = ['original', 'neo_duolingo_flat', 'rubberhose_retro', 'chibi_anime_cel', 'clay_plush_3d'] as const;
  for (const stylePreset of styles) {
    const sage = compileHumanoidBlueprintToLottie(ROYAL_SAGE_BLUEPRINT, { stylePreset, lipSyncText: 'Greetings young traveler!' });
    assertStrictSkottieDoc(sage.doc, `Path C Humanoid Royal Sage (${stylePreset})`);
  }

  const grandpa = compileHumanoidBlueprintToLottie(COZY_GRANDPA_BLUEPRINT, { stylePreset: 'rubberhose_retro', lipSyncText: 'Welcome back friend!' });
  assertStrictSkottieDoc(grandpa.doc, 'Path C Humanoid Cozy Grandpa (rubberhose_retro)');
});

test('12. Fluid v2 Engine (All 5 Art Universes + 15 Characters across Male/Female Wardrobe) passes strict Skottie', () => {
  assert.equal(ALL_V2_CAST.length, 15, 'Should preserve all 15 v2 characters (6 Original + 3 Storybook incl. Meera + 6 PopBlock)');
  for (const spec of ALL_V2_CAST) {
    const { doc } = compileFluidCharacterV2(spec);
    assertStrictSkottieDoc(doc, `Fluid v2 ${spec.id}`);
  }
  for (const univ of ART_UNIVERSE_V2_CATALOG) {
    const { doc } = compileFluidCharacterV2({ ...ORIGINAL_6_CAST[0], artUniverse: univ.id });
    assertStrictSkottieDoc(doc, `Fluid v2 Universe ${univ.id}`);
  }
});

test('13. Hybrid AI Photo Replica v2 Normalizer + Surgical Bespoke Accents + User Locks pass strict Skottie', () => {
  const normalized = normalizeFluidV2Spec(
    {
      name: 'Royal Crown Baker',
      artUniverse: 'popblock_studio', // should be overridden by user lock below!
      bodyArchetype: 'tall_slim',
      acting: 'energetic',
      skinHex: '#f1b993',
      eyeIrisHex: '#2563eb',
      hair: { style: 'chef_beret', baseHex: '#3b241d', accentHex: '#d93b58' },
      outfit: { style: 'apron_pocket', topHex: '#fff4dc', accentHex: '#1d8a6b', bottomHex: '#313e68', shoeHex: '#d93b58' },
      customAccents: [
        { name: 'Gold Crown', slot: 'head_front', fillHex: '#ffd23f', closed: true, points: [[-12, -28], [-8, -42], [0, -34], [8, -42], [12, -28]] },
        { name: 'Chest Star', slot: 'torso', fillHex: '#ff5e6c', closed: true, points: [[0, -8], [3, -2], [9, 0], [3, 2], [0, 8], [-3, 2], [-9, 0], [-3, -2]] },
        { name: 'Mini Wand Line', slot: 'right_hand', fillHex: '#ffd23f', closed: false, points: [[0, 4], [0, 28]] },
      ],
    },
    { artUniverse: 'vinyl_pop', bodyArchetype: 'cozy_pear', acting: 'warm_cozy' },
  );
  assert.equal(normalized.artUniverse, 'vinyl_pop', 'User locked artUniverse must be enforced');
  assert.equal(normalized.bodyArchetype, 'cozy_pear', 'User locked bodyArchetype must be enforced');
  assert.equal(normalized.acting, 'warm_cozy', 'User locked acting must be enforced');
  assert.equal(normalized.customAccents?.length, 3, 'All 3 surgical bespoke accents must be preserved');

  const { doc } = compileFluidCharacterV2(normalized);
  assertStrictSkottieDoc(doc, 'Hybrid AI v2 with Bespoke Accents');
});

test('14. Brand Mascot Creature Rig v3.0 (4 Species × 5 Art Universes × 6 Locomotion Paths incl. Wide 560x240 Walk A->B) passes strict Skottie', () => {
  assert.equal(FLAGSHIP_CREATURES_V3.length, 4, 'Must include all 4 flagship biomechanical species');
  // 1) All 4 flagship species
  for (const creature of FLAGSHIP_CREATURES_V3) {
    const compiled = compileCreatureMascotV3(creature);
    assertStrictSkottieDoc(compiled.doc, `Creature v3 ${creature.id}`);
    assert.equal(compiled.doc.w, 240);
    assert.equal(compiled.doc.h, 240);
  }
  // 2) All 5 Art Universes on Owl & Elephant
  for (const univ of ART_UNIVERSE_V2_CATALOG) {
    const owlRes = compileCreatureMascotV3({ ...FLAGSHIP_CREATURES_V3[0], artUniverse: univ.id });
    assertStrictSkottieDoc(owlRes.doc, `Creature v3 Owl (${univ.id})`);
    const eleRes = compileCreatureMascotV3({ ...FLAGSHIP_CREATURES_V3[2], artUniverse: univ.id });
    assertStrictSkottieDoc(eleRes.doc, `Creature v3 Elephant (${univ.id})`);
  }
  // 3) All 6 Locomotion Paths (including wide 560x240 Walk A->B, Swoop Fly & Land, Hop A->B!)
  for (const pathMeta of LOCOMOTION_PATH_CATALOG) {
    const res = compileCreatureMascotV3({
      ...FLAGSHIP_CREATURES_V3[0],
      locomotion: pathMeta.id,
      eyeMood: pathMeta.id === 'fly_swoop_land' ? 'look_up' : 'wide_joy',
      wingAction: pathMeta.id === 'fly_swoop_land' ? 'figure8_fly' : 'wave_hi',
    });
    assertStrictSkottieDoc(res.doc, `Creature v3 Path ${pathMeta.id}`);
    assert.equal(res.doc.w, pathMeta.stageW, `Stage width mismatch for ${pathMeta.id}`);
    assert.equal(res.doc.h, pathMeta.stageH, `Stage height mismatch for ${pathMeta.id}`);
  }
});
