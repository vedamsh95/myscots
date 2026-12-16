# 03 — Skeleton Rigging, Seamless Joints & 60fps Skottie Secrets

> **This is the exact secret sauce that separates amateur vector rigs from Duolingo-caliber 60fps animations.** Every bug below actually happened during development and was solved mathematically — encode these rules into every mascot generator agent you build.

---

## 1. The Full-Body Parent Hierarchy (Bone Tree)

Never animate limbs by recalculating world coordinates on every frame! Build a **true hierarchical parent tree** using Bodymovin `parent: <ind>` links so rotating a shoulder automatically carries the sleeve, elbow, forearm, wrist, and hand along a true physical arc:

```text
GroundShadow               (UNPARENTED — stays planted at [CX, GROUND_Y + 1]; scales inversely with jump lift!)

Pivot_BodyRoot [120, 160]  (Controls jump rootDy, sway rootDx, squash/stretch bodySx/bodySy, whole-body rootRot)
 ├── Pelvis / Shorts       (Optional pelvis bridge for joggers/pants)
 ├── LegR_Thigh [-12, 9]   (Hip rotation legRUpper)
 │    └── LegR_Lower [0,19](Knee rotation legRLower — carries shin, cuff, ankle & shoe!)
 ├── LegL_Thigh [+12, 9]   (Hip rotation legLUpper)
 │    └── LegL_Lower [0,19](Knee rotation legLLower)
 └── Pivot_Torso [0, 0]    (Spine tilt torsoRot — carries blouse, apron/vest, strings, arms & head!)
      ├── Torso_Neck / Blouse / Apron or Vest / Pretzel or Strings
      ├── ArmR_Upper [-22,-29]  (Shoulder rotation armRUpper — Z-INDEX BEHIND APRON/VEST!)
      │    └── ArmR_Forearm [0,18.5]  (Elbow rotation armRFore — Z-INDEX IN FRONT OF APRON/VEST!)
      │         └── ArmR_WristPivot [0,16.5] (Wrist flick armRHandRot)
      │              ├── ArmR_Hand_Relaxed  (hold-cut opacity)
      │              ├── ArmR_Hand_Open
      │              ├── ArmR_Hand_Fist
      │              └── ArmR_Hand_Point / Salute
      ├── ArmL_Upper [+22,-29]  (Mirrored left arm hierarchy!)
      │    └── ArmL_Forearm [0,18.5]
      │         └── ArmL_WristPivot [0,16.5]
      │              └── [4 Hand Mode layers]
      └── Pivot_Head [0, -41]   (Head tilt headRot + vertical bob headDy)
           ├── Hair_Back / HeadphoneBand
           ├── Head_SkinBase / Ears / Cheeks / Eyes / Brows / Mouth / Glasses / Hair_Front
           ├── Pivot_TopBun [0, -55]      (Secondary lag bunRot + bunDy!)
           └── TendrilL / TendrilR        (Secondary swing tendrilLRot / tendrilRRot!)

FX Layers (UNPARENTED world-space overlays: Fireworks, Bass Soundwaves, Sweat Drop, Thinking Dots)
```

### The Parent vs. Z-Index Superpower!
In Bodymovin/Skottie, **a layer’s `parent` transform hierarchy is completely independent of its Z-index (`layers[]` position)!**
- We place `ArmR_UpperSleeve` and `ArmL_UpperSleeve` **BEHIND** `Torso_SageApron` / `Torso_VioletPufferVest` in `layers[]` → when arms raise high (`fist_pump`, `wave_hello`), the sleeves emerge cleanly from behind the apron straps/vest with **zero shoulder cap overlapping the chest**!
- Meanwhile, their children `ArmR_Forearm`, `ArmR_Hand_*`, `ArmL_Forearm`, `ArmL_Hand_*` sit **IN FRONT OF** the torso and lower chin in `layers[]` → when hands fold across the belly (`talk`), rest on hips (`wave_hello`), touch the chin (`thinking`), or adjust glasses (`deadpan`), they overlap naturally in front!

---

## 2. The 5 Non-Negotiable Skottie Rigging Secrets

### Secret #1 — STRICT REVERSE PAINT ORDER (The #1 AI Agent Bug!)
In SVG, elements draw top-to-bottom (first element at back, last element on top).
**In Bodymovin / Skottie, EVERYTHING draws in REVERSE order (index `0` is TOPMOST, last index is BACKMOST)!**
This applies at **all 3 levels**:
1. **`doc.layers[]`**: `layers[0]` paints ON TOP; `layers[last]` (`GroundShadow`) paints at the BOTTOM.
2. **`layer.shapes[]`**: `shapes[0]` paints ON TOP; `shapes[last]` paints at the BOTTOM.
   - **Wrong (causes pure white eyes on device!):** `[Sclera, Iris, Pupil, Catchlight]` → Sclera covers everything!
   - **Right:** `[Lashes, Catchlights, Pupils, IrisCrescents, Irises, Sclera]` → Sclera at the bottom, lashes & catchlights on top!
3. **Inside a `grp` (`it[]`)**: `st` (stroke) MUST come **BEFORE** `fl` (fill) so the outline paints cleanly ON TOP of the fill:
   ```ts
   function filledStroked(nm: string, shape: BezierShape, fillCol: RGBA, strokeCol: RGBA, strokeW: number) {
     return grp(nm, [
       shPath(stProp(cleanShape(shape))),
       st(strokeCol, strokeW), // Index 1 -> PAINTS ON TOP!
       fl(fillCol),            // Index 2 -> PAINTS UNDERNEATH!
     ]);
   }
   ```

### Secret #2 — Zero-Wrist-Seam Double-Pass Hands
If you stroke a closed capsule for the forearm AND stroke a closed shape for the hand, you get an ugly dark horizontal line slicing right across the wrist.
**Our mathematical fix:**
- **Forearm (`Arm*_Forearm`)**:
  1. `ForeSkinFill` — closed skin fill extending `2px` past the wrist (`y = FOREARM_LEN + 2`), **ZERO stroke**!
  2. `ForeRailL` & `ForeRailR` — two **open** side contour lines (`c: false`) running from elbow (`y = 2`) down to wrist (`y = FOREARM_LEN`).
- **Hand (`Arm*_Hand_*`)**:
  1. `HandFill` — closed skin fill overlapping `y = -2.5` up into the forearm, **ZERO stroke**!
  2. `HandOutline` — **open** contour path (`c: false`) starting at right wrist `[+3.8, 0]`, tracing smoothly around thumb/fingers/palm, and stopping cleanly at left wrist `[-3.8, 0]`!
- **Result:** The forearm’s left & right contour lines meet the hand’s open wrist endpoints seamlessly at `[±3.8, 0]`, while the two zero-stroke skin fills weld invisibly underneath — **zero wrist line at any rotation angle!**

### Secret #3 — Seamless Sharp-Bend Elbows (`0°` to `158°`)
Never put a fully stroked closed oval cuff on a rotating elbow — at a `140°` bend (like touching the chin or adjusting glasses), the top half of the oval pokes awkwardly out of the sleeve!
**Our mathematical fix:**
- On `Arm*_Forearm` (sitting at `ElbowPivot [0, 0]`), stack from front to back:
  1. `ElbowHem` — an **open** curved hem stroke (`c: false`) ONLY along the **bottom edge** (`[-6.2, 1.6] → [0, 3.8] → [+6.2, 1.6]`) where the skin forearm emerges!
  2. `ElbowBlendFill` — a **zero-stroke** cream oval (`rx: 6.4, ry: 3.8`) matching the sleeve fill that seamlessly covers the sleeve-to-forearm bend at any angle!
  3. Forearm rails + Forearm skin fill underneath.
- **Result:** Even at a `158°` chin-rest fold, the cream puff-sleeve bends smoothly and ends in a clean folded hem!

### Secret #4 — 1:1 WYSIWYG Bodymovin-Exact Preview Renderer
Never write a separate hand-coded SVG renderer that guesses what your Lottie looks like! That’s how draw-order bugs hide until you test on an actual phone.
Instead, build a ~90-line **Bodymovin JSON Evaluator (`renderDocAtFrameSvg`)** right inside your generator that:
- Walks `doc.layers` from `length - 1` down to `0`
- Walks `layer.shapes` from `length - 1` down to `0`
- Walks `group.it` from `length - 1` down to `0`
- Evaluates the exact parent transform chain (`translate → rotate → scale`)
- Exports a **strictly SQUARE** multi-pose contact sheet SVG (`totalW === totalH` so macOS `qlmanage -t -s 1656` never crops columns!)
**Rule:** If a pixel is wrong on Android/iOS Skottie, it will be visibly wrong in your PNG contact sheet too!

### Secret #5 — Strict Skottie Runtime Safety Contracts
Every generated JSON must obey:
1. **`v: "5.7.4"`, `fr: 60`, `assets: []`** (100% pure vector, zero bitmaps).
2. **Every single layer MUST use `ty: 4`** — including empty pivot/null layers (`shapes: []`)! Never use `ty: 3` null layers if your test suite enforces `layer.ty === 4`.
3. **Zero `ty: "el"` or `ty: "rc"`** anywhere in the shape tree.
4. **1-element easing arrays** on animated keyframes: `o: { x: [ox], y: [oy] }`, `i: { x: [ix], y: [iy] }`, or `h: 1` for instant hold cuts (blinks, hand swaps, eye swaps).
5. **Loop & One-Shot Seam Rules:**
   - Every looping state (`idle`, `wave_hello`, `talk`, `fist_pump`, `victory_dance`, `thinking`) MUST have **identical pose values on its first and last frame** (e.g. `t = 0` === `t = 120`, `t = 121` === `t = 240`) for butter-smooth infinite looping!
   - Every one-shot state (`oops` → `nextState: 'idle'`) MUST end on the **exact `REST_POSE`** (`frame 0`) on its final frame (`t = 820`)!

---

## 3. Disney Animation Choreography Recipes

What makes keyframes feel *alive* instead of robotic linear tweening:

| Principle | Exact Numeric Recipe in Our Rigs |
| :--- | :--- |
| **Ambient Life (`idle`)** | Gentle `2.2px` vertical breath + `±1.8%` volume-preserving `bodySx/bodySy` + subtle gaze shift (`gazeX: ±1.6`) + 1 single blink (`6f` hold) + 1 snappy **double-blink** (`5f` closed → `5f` open → `5f` closed) near frame `92–107`! |
| **Anticipation (`fist_pump`)** | Before jumping up `-14px` (`bodySx: 95, bodySy: 106`), ALWAYS drop into a coiled squat first (`rootDy: +10, bodySx: 106, bodySy: 93`, bent knees `±24°`, fists tucked low) with `ease: 'snappy'`, then explode upward with `ease: 'bounce'`! |
| **Secondary Follow-Through** | Hair bun (`bunDy`, `bunRot`), tendrils (`tendrilLRot`, `tendrilRRot`), and hoodie drawstrings (`stringRot`) lag opposite the torso tilt (`+10..16°` on jump apex, `-8°` on squat landing). |
| **Wrist Flicks (`wave_hello`)** | Don’t wave with a stiff frozen arm! Oscillate the **forearm** (`+20° ↔ +68°`) AND add extra **wrist lag** (`armRHandRot: -18° ↔ +14°`) so the hand whips playfully! |
| **Expressive Timing** | Use `'snappy'` (`[0.22, 0] → [0.18, 1]`) for pops/squats, `'bounce'` (`[0.18, 0] → [0.14, 1]`) for jumps/reveals, `'smooth'` (`[0.42, 0] → [0.58, 1]`) for swaying/breathing, and `'hold'` (`h: 1`) for crisp blinks & hand mode swaps. |
