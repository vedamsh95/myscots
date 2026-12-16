# 00 — The Extreme AI Agent Thinking Blueprint (How to Think Like a Lead Mascot Director)

> **Why other AI agents produce flat, stiff, generic mascots — even when given the same tools:**
> Other agents treat character creation as **code generation** ("write JSON that has a head and two arms").
> A 10/10 character designer treats it as **4 distinct cognitive phases**:
> 1. **Viral Psychology & Visual Exaggeration**
> 2. **Mental Coordinate & Collision Simulation**
> 3. **Sculptural Curve Intuition (Feeling Béziers Without a GUI)**
> 4. **Ruthless Adversarial Visual Self-Critique**

Drop this entire thinking protocol into the system prompt of any AI agent inside your Mascot Generator App.

---

## Phase 1 — Extreme Pre-Design Thinking (The "Viral Character Director" Brain)

Before an agent picks a single color or writes a single line of code, it MUST run this **6-step deep creative interrogation**:

### 1. Find the Character’s *Contradiction* (Never Build a 1-Note Cliché!)
Single-trait characters are forgettable ("happy baker", "cool guy", "smart student"). Viral mascots ALWAYS have a **charming emotional contradiction**:
- **Frau Öz:** Cozy, maternal neighborhood baker *WHO ALSO* throws wild overhead fist-pumps and points at the sky like a rockstar when you nail a lesson.
- **Otto:** Ultra-chill Berlin vinyl DJ with oversized headphones *WHO ALSO* gives you a devastating, half-lidded deadpan side-eye when you mess up a tiny detail — then explodes into a mid-air knee-tuck bass-drop jump when you redeem yourself.
- **Agent Rule:** Always write a 1-sentence *Contradiction Hook* first:
  > *"Looks like `[archetype A]`, secretly reacts like `[unexpected energy B]`."*

### 2. Photo-to-Mascot Visual Triage (What to Exaggerate · What to Simplify · What to Delete)
When an agent receives a **real user photo**, beginners try to trace every wrinkle, shirt button, collar fold, and hair strand — which creates an ugly, noisy mess at mobile scale.
Instead, force the agent to sort every detail in the photo into **3 buckets**:

| Bucket | Rule | Example from a Real Photo |
| :--- | :--- | :--- |
| **EXAGGERATE (`1.4×–1.8×`)** | Pick **2–3 signature identity anchors** and make them bold & iconic! | Curly hair volume → big fluffy sculpted cloud; glasses → thick readable rounded frames; headphones → oversized mint earcups; bun → plush high top-bun! |
| **SIMPLIFY (to 1–2 curves)** | Reduce complex clothing/anatomy to clean, chunky color blocks. | Intricate denim jacket with 12 pockets → 2 clean sculpted vest/jacket panels + 1 lapel pin + 2 quilt lines. |
| **DELETE (`0%`)** | Ruthlessly remove micro-noise that breaks below `150px`. | Nostril holes, lower eyelashes, individual fingernails, shoelace knots, shirt wrinkles, ear cartilage lines. |

### 3. Shape Language Psychology (Every Silhouette Sends a Subconscious Signal)
Before sketching coordinates, assign a **primary geometric grammar** to the character:
- **Circles & Pears (Warm · Safe · Approachable):** Soft round cheeks, curved apron skirt, high round bun, pillowy clogs → *Frau Öz*.
- **Rounded Squares + Bouncy Tufts (Cool · Confident · Sturdy):** Structured puffy vest panels, chunky high-top sneakers, bold glasses frames, bouncy hair puffs → *Otto*.
- **Diagonals & Asymmetric Swoops (Quirky · Chaotic · Playful):** Tilted knit beanie, asymmetrical wavy bob, lopsided smirk, dynamic lean → *Maya / Leo*.

### 4. The *3-Color + 1-Pop* Palette Budget
If a character has 7 random colors, it looks amateur. Force this exact discipline:
1. **1 Neutral Anchor** (e.g., Warm Cream `#FAF5ED` blouse/hoodie — acts as visual breathing room!)
2. **1 Hero Brand/Outfit Color** (e.g., Sage `#44A27F` or Electric Violet `#7C5CFC` — owns 40% of torso silhouette)
3. **1 Grounding Dark Tone** (e.g., Indigo-Plum `#5D5494` or Charcoal `#43486B` — anchors the legs & separates shoes)
4. **1 High-Energy Pop Accent** (e.g., Coral-Rose `#F0647A` or Mint `#2EB88B` — repeats in **2 places**: top + bottom, like Coral Scrunchie + Coral Clogs, or Mint Headphones + Mint Sneakers! That top-to-bottom color echo is a classic Pixar/Disney trick that makes a design feel instantly "professional"!)

### 5. The *1-Second Squint & Thumbnail Test*
Ask mentally: *"If I blur this character and shrink them to `64×64 px` on a phone notification, what 3 shapes do I see?"*
- If the answer is *"just a beige circle on a rectangle"*, **STOP AND REDESIGN** before writing any code!
- Add a clear silhouette protrusion: top bun, headphones, tilted beanie, wavy bob flare, puffy collar, or chunky sneakers.

### 6. Emotional Range Mapping (The 7-State Story Arc)
Never treat animations as random disconnected poses. Design all 7 states as a **complete micro-drama**:
1. `idle` — Who are they when nobody is watching? (Breathing, subtle rhythm, blink + 4-frame double-blink)
2. `wave_hello` — How do *they specifically* say hi? (Warm open wave vs. cool 2-finger salute + wink)
3. `talk` — How do their hands move when explaining something? (Alternating open palms, never frozen arms!)
4. `fist_pump` — What is their maximum hype explosion? (Coiled anticipation squat → airborne bounce + custom FX!)
5. `victory_dance` — How do they celebrate a 100% score next to another mascot? (Side-to-side groove + sky point + fireworks)
6. `thinking` — What is their **memeable screenshot pose**? (Hand-on-chin curiosity vs. deadpan side-eye adjusting glasses!)
7. `oops` — How do they react sympathetically to a mistake without feeling mean? (Playful mini-hop + palms-up shrug + sweat drop → warm recovery to `idle`)

---

## Phase 2 — Mental Coordinate & Collision Simulation (Think Like a 2D Physics Engine)

Most AI agents write numbers blindly (`armRUpper: 155`), never realizing the hand just stabbed straight through the character's eyeball. Before emitting keyframes, the agent MUST **mentally simulate 4 geometric checks**:

### Check 1 — Vertical Sky Headroom Math
Compute the **exact highest pixel** at jump apex:
```text
HighestY = ROOT_Y + min(rootDy) + HEAD_PIVOT_Y + HEAD_CY - maxCrownHeight
```
- Example (Otto): `160 + (-14) + (-41) + (-25.5) - 43 = 36.5 px` → **36.5 px of safe margin** below `y = 0`!
- **Rule:** `HighestY` MUST stay `>= 12 px` so hair/bun/beanie NEVER slices against the top of the `240×240` viewport!

### Check 2 — Forward Kinematics Hand-Position Check
Where does the hand actually land when you set `armUpper` and `armFore`?
Remember Lottie rotates **clockwise** from `+Y` (straight down = `0°`):
```text
Elbow = [ShoulderX - sin(upper) * UPPER_LEN, ShoulderY + cos(upper) * UPPER_LEN]
Wrist = [ElbowX - sin(upper + fore) * FORE_LEN, ElbowY + cos(upper + fore) * FORE_LEN]
```
- **Head/Ear Clearance Check:** If the character has earcups at `x = ±35` or a low side-bun at `x = -38`, verify `|WristX| > 46` during `fist_pump` (`armUpper ≈ ±122°..132°`, NEVER `±155°` which slams the fist into the temple!).
- **Chin/Glasses Touch Check:** For `thinking`, verify `Wrist` lands right around `[±22..28, HEAD_CY + 14..24]` (chin/glasses corner — NOT floating in mid-air and NOT covering the mouth!).

### Check 3 — Joint Bend Continuity Check
Ask: *"What happens at my sharpest elbow bend (`140°–158°`)?"*
- If the elbow cuff has a closed top border, it will stick out like a floating white tic-tac!
- Solution: Zero-stroke cream blend cap + open bottom hem stroke ONLY.
- If the wrist has closed borders on both forearm and hand, a black line will chop off the hand!
- Solution: Open forearm side rails + open wrist-to-wrist hand outline + overlapping zero-stroke fills.

### Check 4 — Mental Painter’s Algorithm + Lottie Reversal
Write down the visual stack **BACK-TO-FRONT** (the way humans think):
```text
Back → 1. GroundShadow
       2. BackHair / HeadphoneBand / TopBun
       3. Pelvis & Legs (Thigh → Shin → Ankle → Shoe)
       4. UpperSleeves (BEHIND apron/vest straps!)
       5. Neck & Inner Blouse/Hoodie
       6. Outer Apron/Vest & Pretzel/Strings
       7. Ears & Head Skin (Fill → JawShade → BrowLit → Gloss → Outline)
       8. Cheeks & Nose
       9. Eyes (Sclera → Iris → GlowCrescent → Pupil → Catchlights → Lashes)
      10. Mouth (Cavity → Tongue → Teeth → LipRim)
      11. Brows & Glasses & Headphone Earcups & Front Hair/Tendrils
      12. Forearms & Hands (IN FRONT of torso & lower chin!)
Front → 13. World-Space FX (Fireworks, Soundwaves, Sweat, Dots)
```
Then **REVERSE EVERY ARRAY** (`layers[]`, `shapes[]`, and `grp.it[]` putting `st` before `fl`) when serializing to Bodymovin JSON!

---

## Phase 3 — Sculptural Curve Intuition (How to "Feel" Béziers Without Seeing a Canvas)

How do you write organic Bézier coordinates in pure text that look hand-drawn? Use these **5 sculptural heuristics**:

1. **The "Dough Gravity" Rule:** Real soft characters have weight pulled gently downward. On heads, torsos, buns, and aprons, place the **widest horizontal vertex slightly BELOW the vertical midpoint** (`55–65%` down) — never at exact `50%`! That single trick replaces stiff geometric symmetry with cozy Disney/Wuggo softness.
2. **The Tangent Plumpness Dial (`KAPPA` tuning):**
   - `handle = 0.55 × r` → crisp circle (eyes, buttons, earrings)
   - `handle = 0.62–0.68 × r` → **plush squircle / mochi pillow** (heads, pockets, cuffs, clogs, fists!)
   - `handle = 0.25–0.35 × r` → subtle organic taper (sleeves, thighs, hair tips)
3. **Never Leave a Straight Line Flat:** Even a waistband, apron hem, or collar should bow gently downward by `2–3px` at the center (`[0, y + 2.5]`) — straight horizontal lines look like 2D cardboard; gentle curved bands wrap around a 3D cylinder!
4. **The "3-Detail Cap" Per Body Zone:**
   - Head: 1 hair highlight + 1 brow lit patch + 1 jaw shade crescent (DONE — stop adding lines!).
   - Torso: 1 gouache lower shade + 1 upper lit patch + 1 signature emblem/pocket/quilt seam (DONE!).
   - Shoes: 1 chunky sole + 1 heel tab or gloss highlight (DONE!).
5. **Stroke Weight Hierarchy:**
   - Outer body/head/hair contours: **`3.0–3.6px`** (bold, confident silhouette!)
   - Limbs, hands, sleeves, shoes: **`2.6–2.8px`**
   - Interior details (pockets, waist seams, quilt lines, collars): **`2.2–2.5px`**
   - Micro creases (knuckles, palm smile, cheek `///` hatches): **`1.4–2.0px`**
   This 4-tier line-weight hierarchy is why professional vector illustrations look crisp and readable instead of muddy!

---

## Phase 4 — Adversarial Visual Self-Critique Protocol (Never Ship Draft #1!)

An agent MUST treat its first generated render as a **rough sketch**, not a finished product. After rendering the **1:1 Bodymovin-exact square SVG → PNG contact sheet**, the agent MUST inspect the image as a **ruthless art director** asking these 8 adversarial questions:

1. **Draw-Order Audit:** Are pupils, amber iris crescents, dual catchlights, pockets, highlights, and cuffs ALL visibly painted on top (zero accidental occlusion)?
2. **Silhouette & Appeal Audit:** Step back and squint — does this character feel *genuinely lovable and charismatic*, or slightly awkward/flattened/bottom-heavy? *(Real example: caught Frau Öz v2’s flattened head + low shoulder bun and merged v1 + v2 into v3!)*
3. **Joint Seam Audit:** Zoom into `IDLE`, `TALK`, `THINKING`, and `OOPS` — is there ANY dark horizontal line cutting a wrist, or ANY oval bump poking out of a bent elbow?
4. **Head/Hand Collision Audit:** In `FIST_PUMP` and `VICTORY_DANCE`, do raised hands clear hair buns, earcups, and glasses cleanly?
5. **Sky Headroom Audit:** At the highest jump frame, is there at least `10–15px` of clean margin above the top of the bun/hair/beanie?
6. **Grounding Audit:** In `IDLE`, do both shoes sit cleanly ON the ground shadow without floating above or sinking below?
7. **Brand & Color Audit:** Are outlines hue-matched (zero harsh black)? Are colors harmonious (zero banned colors)?
8. **Emotional Punch Audit:** Does the `THINKING` / `HYPE` pose actually make you smile or laugh? If it looks bland, push the brow tilt `+1.5px`, exaggerate the jump `-4px`, or tilt the head `±3°` more!

---

## Copy-Pasteable System Prompt Block (For Any AI Agent in Your Mascot App)

Paste this directly into your other agents’ system prompt:

```xml
<character_design_thinking_protocol>
Before writing any character spec or Lottie/Skottie Bézier code, execute these 4 phases explicitly:

PHASE 1 — CONCEPT & VIRAL HOOKS:
- Define a 2-trait emotional contradiction (e.g., "cozy baker + rockstar celebration", "chill DJ + deadpan critic").
- Pick 2-3 signature silhouette anchors that pass a 48x48 solid-black silhouette test (top-bun, oversized headphones, tilted beanie, wavy bob).
- If working from a user photo: EXAGGERATE 2-3 iconic features (1.5x), SIMPLIFY outfits into 2-3 bold color blocks, DELETE micro-clutter (wrinkles, nostrils, fingernails).
- Enforce a 3-Color + 1-Pop Palette with top-to-bottom color echo (e.g., mint headphones + mint sneakers). Derive hue-matched 4-tone gouache ramps (base, shade, lit, edge). NEVER use #000000 outlines.

PHASE 2 — SPATIAL & KINEMATIC SIMULATION (240x240, 2.9-Head Proportions):
- Budget: Sky headroom y=0..36, Head y=62..118, Torso y=118..162, Legs y=162..204, Chunky Shoes y=204..219, GroundShadow y=220 (unparented!).
- Mentally verify HighestY >= 12px at jump apex and ensure raised fists clear ears/earcups/buns.
- Separate Z-index from parent hierarchy: UpperSleeves sit BEHIND outer vest/apron straps; Forearms & Hands sit IN FRONT of torso & lower chin.
- Apply STRICT SKOTTIE REVERSE PAINT ORDER everywhere: layers[0]=top, shapes[0]=top, and inside every group put stroke (`st`) BEFORE fill (`fl`).

PHASE 3 — SEAMLESS SCULPTURAL BÉZIERS:
- 100% `ty: "sh"` cubic Béziers, 100% `ty: 4` layers (even empty pivots), ZERO `el`/`rc`.
- Bodymovin `i` and `o` handles are RELATIVE offsets from `v[k]`. Use KAPPA=0.5523 for ovals and 0.62..0.68 for plush mochi softness.
- Zero-Wrist-Seam Hands: open forearm rails + open wrist-to-wrist hand contour + overlapping zero-stroke skin fills.
- Seamless Elbows: zero-stroke sleeve-colored blend cap at [0,0] + open bottom hem stroke ONLY.
- Wuggi-Glass Eyes ordered strictly front-to-back: [Lashes, Dual Catchlights, Pupils, Lower Iris Glow, Irises, Sclera].

PHASE 4 — ADVERSARIAL 1:1 VISUAL QA (MANDATORY):
- Render a strictly SQUARE 10-pose SVG contact sheet by evaluating the ACTUAL generated Bodymovin JSON in reverse Skottie order.
- Rasterize to PNG, inspect every single pose visually, list at least 2 concrete imperfections, fix them, and re-verify before shipping.
</character_design_thinking_protocol>
```
