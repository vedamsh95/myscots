---
name: mascot-character-designer
description: >-
  Design, draw with sculpted cubic Bézier curves, rig with hierarchical 2-segment
  articulated limbs, visually QA in 1:1 Skottie order, and compile 60fps full-body
  Duolingo/Wuggo-caliber Lottie/Skottie mascot characters — either from scratch or
  from a user-uploaded photo. Use whenever any AI agent is asked to create, rig,
  refine, or generate animated 2D vector mascot characters.
---

# Mascot Character Designer & 60fps Skottie Rigging Skill

Build charming, viral, Duolingo-caliber full-body 2D vector mascot characters rendered as pure-vector 60fps Bodymovin `5.7.4` Lottie/Skottie rigs — with **zero** clipart primitives, **zero** broken joints, and **1:1 WYSIWYG visual QA**.

## Mandatory Pre-Design Thinking (Before Writing Code)

1. **Emotional Role & Viral Hook:** Define the character’s personality polarity (`warm_friendly`, `cool_hype`, or `quirky_nerd`) and design at least one screenshot-worthy meme expression (e.g. half-lidded `deadpan` side-eye, dramatic gasp, or mid-air hype jump).
2. **1-Second Black Silhouette Test:** Give every character an unmistakable top/side silhouette hook (high top-bun + scrunchie, oversized over-ear headphones + tousled curls, tilted knit beanie, wavy bob).
3. **2.9-Head Chunky Mobile Proportions (`240 × 240` canvas):**
   - Sky headroom: `y = 0..36` (reserved for jumps, raised fists, fireworks — never clip top edge!)
   - Big expressive head (~34% height, center `y ≈ 93.5`)
   - Compact plush torso (~26% height, `BodyRootPivot` at `[120, 160]`)
   - Chunky 2-segment legs + oversized grounding shoes (`GROUND_Y = 219`)
4. **4-Tone Hue-Matched Gouache Palette:** Every material derives `base`, `shade` (darker/warmer gouache shadow), `lit` (soft sunlit highlight), and `edge` (darkened `38–48%` from base). **NEVER use harsh `#000000` black outlines.**

## Non-Negotiable Bézier & Skottie Rigging Invariants

1. **100% Sculpted Cubic Béziers (`ty: "sh"`):** NEVER emit `ty: "el"` or `ty: "rc"`. Use `KAPPA = 0.55228475` for 4-vertex ovals and `buildCapsuleY(len, rTop, rBot)` for tapered limbs. Remember Bodymovin `i` and `o` handles are **RELATIVE offsets from `v[k]`**, never absolute coordinates!
2. **CRITICAL — Strict Skottie Front-to-Back Paint Order:**
   In Bodymovin/Skottie, **index `0` paints ON TOP and the last index paints at the BOTTOM** at ALL 3 levels:
   - `doc.layers[]`: index `0` = topmost FX; last index = `GroundShadow` (unparented!).
   - `layer.shapes[]`: index `0` = topmost group! For eyes, ALWAYS order `[Lashes, Catchlights, Pupils, IrisCrescents, Irises, Sclera]` — putting `Sclera` first causes solid-white eyes on device!
   - Inside `grp.it[]`: put `st` (stroke) **BEFORE** `fl` (fill) so outlines always paint on top of fills!
3. **Hierarchical Parent Tree + Z-Index Separation:**
   - Parent `Arm*_Forearm` to `Arm*_UpperSleeve` and `Arm*_WristPivot` to `Arm*_Forearm`, **but** place `Arm*_UpperSleeve` BEHIND the apron straps / vest in `layers[]` while keeping `Arm*_Forearm` & `Arm*_Hand_*` IN FRONT of the torso & chin!
   - Every pivot/null layer MUST still use `ty: 4` with `shapes: []` (never `ty: 3`).
4. **Zero-Wrist-Seam Double-Pass Hands:**
   - Forearms use a zero-stroke skin fill + two open side contour rails (`c: false`).
   - Hands use a zero-stroke unified skin fill overlapping `y = -2.5` into the wrist + an **open** wrist-to-wrist contour path (`c: false`) starting at `[+3.8, 0]` and ending at `[-3.8, 0]` → zero horizontal line slicing across the wrist!
   - Keep hands plush and stylized (4-digit rounded wave hand, plump mitten, clenched fist, sleek point/salute — never 5 spiky triangles).
5. **Seamless Sharp-Bend Elbows (`0°–158°`):**
   - Place a zero-stroke sleeve-colored `ElbowBlendFill` oval at `[0, 0]` on `Arm*_Forearm` + an **open** bottom cuff hem stroke (`c: false`) ONLY along the lower edge where skin emerges — never a fully stroked closed pill cuff!
6. **Morph-Safe Multi-Phoneme Mouths & Loop Seams:**
   - All open mouth phonemes (`aah`, `ooh`, `eee`, `laugh`, `gasp`) MUST share identical 4-vertex cavity/teeth/tongue topology.
   - Use 1-element easing arrays (`o: { x: [ox], y: [oy] }`, `i: { x: [ix], y: [iy] }`, or `h: 1` for instant hold cuts).
   - Looping states MUST match frame `start === end`; one-shot states (`oops`) MUST end on exact `REST_POSE` (`frame 0`).

## Mandatory Workflow: Photo-to-Mascot OR From Scratch

### Path A — From a User Photo (Fastest & Most Reliable!)
1. Inspect the photo using `character-mascots/tool/PHOTO_ANALYSIS_PROMPT.md` and emit a validated `MascotCharacterSpec` JSON.
2. Compile the full 7-state, 60fps Skottie rig + 1:1 preview contact sheet:
   ```bash
   npx tsx character-mascots/tool/generateMascotFromSpec.ts \
     --spec <spec.json> \
     --out <output-rig.json> \
     --preview-svg <preview.svg>
   ```
3. Rasterize the strictly square SVG (`qlmanage -t -s 1656` or `rsvg-convert`) and visually inspect EVERY pose using your image-reading tool.
4. Iterate on `spec.json` (or add a new hair/outfit Bézier module if the photo has a unique feature) until all 10 poses pass the 8-point QA check.

### Path B — Custom Hero Character From Scratch
1. Generate a 4-pose concept model sheet first to lock down silhouette, proportions, and palette.
2. Build a dedicated TypeScript generator modeled on `scripts/motion/generate_frau_oz_fullbody_lottie.ts` or `scripts/motion/generate_otto_fullbody_lottie.ts`.
3. Include a **1:1 Bodymovin-exact SVG evaluator** (`renderDocAtFrameSvg`) that parses the actual generated JSON in reverse Skottie paint order into a strictly square contact sheet.
4. Visually inspect the rendered PNG contact sheet for:
   - Visible pupils, amber iris crescents, and dual catchlights
   - Zero wrist seams & zero protruding elbow bumps at sharp bends (`talk`, `thinking`)
   - Clean headroom at jump apex (`fist_pump`, `victory_dance`)
   - Balanced silhouette with zero hand/face/earcup collisions
5. Validate JSON contracts (Bodymovin `5.7.4`, `60fps`, `ty: 4`, zero `el`/`rc`, valid state bounds & `nextState` chains).
