# myscots

**Turn any photo into your own 60fps animated mascot** — standalone Node/TypeScript vector animation engine + local Web Studio.

Outputs 100% Skottie-safe Bodymovin `5.7.4` Lottie JSON that runs natively across **React Native (Skia Skottie / `lottie-react-native`)**, **Web (`lottie-web`)**, **iOS**, and **Android**.

---

## Quick Start

```bash
cd /Users/vedamsh/dev/myscots
npm install
npm run studio
# -> Opens myscots Studio at http://localhost:4173
```

---

## Core Capabilities

1. **Photo Lab (All 3 Photo-to-Animated-Mascot Engines)**
   - **Human / Character Replica (Path C Humanoid IK):** Few-shot gold-standard Gemini blueprint authoring + Pass 2 real Skia Skottie visual self-critique → full 7-state Phase B IK skeleton (2-Bone IK arms, Grounded Foot IK shoes, 2.5D head turns, spring capes, held hand props).
   - **Multi-Body Wuggi-Grade Blobs (Path A Offline Trace & Path C Blob):** 5 body silhouettes (`tall_bean`, `floating_ghost`, `plush_cube`, `fluffy_cloud`, `mochi_dome`) × 7 seamless species × 3 finishes × **42 Wuggi states + all 5 Streak Evolution Films**.
   - **Exact Photo Split-Layer Puppet (Path B):** Preserves 100% of uploaded 3D / Pixar / Nano Banana pixels split into articulated Head + Body layers across 8 elastic puppet states.
   - **Live Model Discovery:** Paste your Gemini API key and click **Fetch Latest Models** to pick any live Gemini 3 / 2.5 / Image model.

2. **Path C + Local \$0.00 Multi-Style Restyler**
   - Once any character is generated or saved in **My Showcases** (browser local storage / IndexedDB), switch between **Storybook Gouache**, **Neo-Flat Tall**, **1930s Rubberhose**, **Anime Cel Chibi**, and **3D Vinyl Plush** locally in `<20ms` with **zero additional AI calls**.

3. **One-Click App + Transparent Sticker Exporter**
   - Generates `exports/<id>-pack/` with compiled Lottie JSON(s), `character.dna.json`, drop-in `MascotWidget.tsx`, and a real Skia Skottie transparent PNG sticker sheet (`stickers.png`).

---

## Commands

```bash
npm run studio        # Launch myscots Studio at http://localhost:4173
npm run typecheck     # Strict TypeScript check
npm test              # Full 11-test engine + Skottie contract + zero-coupling suite
```
