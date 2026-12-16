# myscots v3.0 — Brand Mascot Creature Rig, 100+ Movements & Biomechanics Master Blueprint

> **Status:** Saved Planning Blueprint (Ready to resume at Phase M1)
> **Repository:** `https://github.com/vedamsh95/myscots`
> **Goal:** Expand `myscots` from human rigs into an **Anatomically Intelligent Brand Mascot Engine** — inspired by Duolingo's Duo the Owl, Rive's 2.5D Joystick State Machines, avian Figure-8 flight mechanics, spring-damper kinematic chains, and Disney ocular acting — where businesses can turn any animal, creature, brand object, or uploaded photo into a 60fps animated mascot with **100+ composable movements** and true **`A → B` screen traversal**.

---

## 1. Strategic Product Pivot: Why Brand Mascot Creatures?

While full-body human rigs (v2.0) are great for tutors and coaches, **most mobile apps and businesses want an iconic Brand Mascot Creature** (like Duo the Owl, Wuggi, a chubby fox, a baby elephant, a cute SaaS bot, or a living avocado/coffee cup):
- Compact, grounded cute walking feet (not long human legs)
- Big, instantly readable iconic body silhouette (readable at 48px app icon scale)
- **Species-specific signature anatomy** (wings for owls/birds, spring tail + ears for foxes/cats, curling trunk + flapping ears for elephants, pure ocular + elastic volume physics for armless objects like avocados/cups/flames)
- **100+ composable movements** across Eyes, Mouth/Beak, Signature Appendages, Body Physics, Walking/Flying Feet, and FX — including **walking & flying from Point A to Point B across the screen**!

---

## 2. Research Findings: What Makes Duo the Owl & Rive Mascots Feel Alive Every Frame

Synthesized from Duolingo's *Design Guidelines* & *World Characters* engineering teardowns, Rive's 2.5D Joystick State Machine architecture, avian wing biomechanics, and Disney's *Illusion of Life* + procedural eye-motion papers:

### A. Duo the Owl's Exact Geometric & Animation Mechanics
1. **Soft Pill & Circle Construction:** Built from soft pill volumes + a single wavy top-head contour forming the tufted owl ears, keeping silhouettes razor-clean across every angle.
2. **The "Third-Eye Rule" & 2.5D Perspective Foreshortening:** Eyes are spaced with room for one invisible third oval between them. On 3/4 head turns, the **far eye scales down (`~0.86×`)** while shifting inward — creating instant 3D head volume without 3D meshes.
3. **2-Axis Rive Joystick Looking (`Look Up / Down / Left / Right`):**
   - Looking **UP**: beak/snout shifts up `+1.4×` & pitches upward; eyes shift up `+1.0×` & compress slightly vertically; eye-mask/cheeks lift; top ear-tufts/crown shift **DOWN (`-0.65×`)** in opposite depth parallax.
   - Looking **LEFT/RIGHT**: beak shifts `±1.35×`, eyes `±1.0×` with far-eye scale reduction, ears/back tufts shift `∓0.65×`.
4. **True Avian Figure-8 Wing Physics (Zero "Jumping-Jack" Flapping):**
   - **Downstroke (Power):** Wing unfolds wide and sweeps **downward + forward** (front half of a sideways `∞` Figure-8). Primary wingtips **drag upward/backward (`+3–4` frames behind the shoulder)** from air resistance; body rises slightly *after* downstroke peaks.
   - **Upstroke (Recovery):** Wing **folds/collapses inward** close to the body to cut air resistance; wingtips trail downward briefly before snapping up and fanning out at apex.
   - **Dual-Purpose Hand Acting:** Those exact same curved "shark-fin" wings act as expressive hands (wave, point at UI buttons, clap on belly, cover eyes, rest on hips, hug, hold props).
5. **Ground-Locked Walk Cycles (`Walk A → B` with Zero Ice-Skating):**
   - 4-beat contact cycle (`Contact → Squash Down → Passing → Push Up`) where the planted supporting foot stays **locked to a fixed screen X** while weight transfers, paired with body waddle roll (`±7°`), counter-swinging wings/arms, and a synced moving shadow.

### B. Species-Specific Biomechanical Plug-In Modules (NOT One-Size-Fits-All)

| Mascot Class | Example Species | Signature Anatomical Module(s) | Real Procedural Physics |
| :--- | :--- | :--- | :--- |
| **Avian / Winged** | Owl, Bird, Penguin, Bee, Bat, Dragon | `wings_avian` (3-node curved shark-fin mesh) + `beak_25d` + `pill_bird_feet` | Figure-8 flight cycle, downstroke fan-out, upstroke fold-in, `+3f` wingtip air-drag, plus wing-as-hand acting (wave, point, clap, hug, facepalm). |
| **Tailed Quadruped / Woodland** | Fox, Cat, Shiba, Bear, Red Panda, Dino | `tail_physics` (4-bone chain) + `ears_spring` + `snout_nose` + `stubby_paws` | Damped harmonic spring-damper chain ($F = -kx - cv$): trails behind walks/hops, rapid excitement wag, cozy curl-around when sleepy, asymmetric ear perks & landing flop. |
| **Trunked / Big-Eared** | Elephant, Baby Mammoth, Octopus | `trunk_pendulum` (5-bone tapering tube) + `giant_flapping_ears` + `stomp_feet` | Multi-segment curling tube for joyful upward trumpet, smooth S-wave idle sway, prop pickup, shy curl-under, paired with fanning side ears & heavy squash-stomp walk! |
| **Armless Ocular Object** | Avocado, Coffee Cup, Flame, Cloud, Water Drop, Pill, Gem | `ocular_body_master` + optional `belly_feature_spring` (e.g., glossy avocado pit, leaf sprout, coffee steam) | **100% Disney Ocular + Elastic Volume Acting:** spherical eyelid wrapping, anticipatory saccadic eye darts, pupil dilation (awe vs. shock), brow/cheek flesh squash, volume-preserving jelly hops/rolls, and secondary pit/leaf bobble. |
| **Friendly SaaS / AI Bot** | Cute Robot, Hover Companion | `screen_or_gloss_eyes` + `spring_antenna` + `flipper_arms` + `hover_thruster_or_feet` | Spring antenna lag, glowing eye mood swaps, smooth levitation hover OR cute walk cycle. |
| **Wuggi Plush+** | Classic Wuggi, Tall Bean, Ghost, Cloud, Cube | Existing Wuggi silhouettes + toggleable `flipper_arms` + `walking_feet` | Unlocks Walk `A → B`, UI CTA pointing, waving, and prop holding for existing Wuggi blobs! |

---

## 3. The 6-Channel Composable Action Engine (100+ Movements Without Hardcoding 100 Clips)

Instead of static monolithic animations, every creature rig blends **6 independent 60fps animation channels** (yielding thousands of combinations, all compiled into lightweight Skottie `5.7.4` Lottie JSONs):

### Channel 1 — Eyes & Ocular Gaze (20+ Behaviors)
1. `blink_warm` (natural double-blink & micro-saccades)
2. `wide_joy` (bright expanded eyes + Duchenne cheek push)
3. `happy_crescents` (laughing `^ ^` closed arches)
4. `starry_awe` (spinning 4-point sparkle highlights + dilated pupils)
5. `heart_eyes` (pulsing love hearts)
6. `side_eye_sus` (skeptical sideways dart + asymmetric half-lid)
7. `sleepy_droop` (heavy slow-closing lids)
8. `angry_glare` (angled sharp brows + narrowed lower lids)
9. `dizzy_spiral` (orbiting spiral pupils)
10. `wink_playful` (single-eye snappy wink + cheek lift)
11. `cry_shimmer` (glossy shimmering lower tear meniscus)
12. `look_up` (true 2.5D upward pitch + perspective compression)
13. `look_down` (true 2.5D downward curiosity)
14. `look_left_right` (scanning the screen / reading UI)
15. `shocked_pinpoint` (wide sclera + tiny trembling pupils)
16. `smug_half_lid` (cool deadpan half-lids)
17. `laser_focus` (intense narrowed determination)
18. `puppy_plead` (oversized glossy begging eyes — retention nudge!)
19. `glasses_glint` (diagonal specular flash across lenses)
20. `zen_closed` (calm serene downward arcs)

### Channel 2 — Mouth / Beak / Snout (16+ Behaviors)
1. `warm_smile` · 2. `happy_open` · 3. `talk_visemes` (real text & live mic lip-sync!) · 4. `gasp_o` · 5. `laugh_chuckle` · 6. `chewing_snack` · 7. `whistle_o` · 8. `grumpy_frown` · 9. `smirk_side` · 10. `cat_w` (`:3`) · 11. `blep_tongue` · 12. `yawn_big` · 13. `shock_zigzag` · 14. `cheer_wide` · 15. `kiss_puck` · 16. `panting_excited` *(automatically adapted to 2-part hinged beak for Owls, snout mouth for Fox/Elephant, expressive mouth for Avocado/Objects!)*

### Channel 3 — Signature Appendages: Wings / Paws / Tail / Trunk (24+ Behaviors)
- **Universal Wing / Flipper / Paw Actions:**
  1. `idle_breathe` · 2. `wave_hi` · 3. `double_flap_cheer` · 4. `clap_happy` · 5. `hands_on_hips_sass` · 6. `facepalm_oops` · 7. `thinking_chin_tap` · 8. `point_left_cta` · 9. `point_right_cta` · 10. `point_up_cta` · 11. `shrug_idk` · 12. `hug_open` · 13. `flex_strong` · 14. `cover_eyes_shy` · 15. `drum_excited` · 16. `fist_pump` · 17. `jazz_hands` · 18. `hold_prop` · 19. `salute` · 20. `tiptoe_balance` · 21. `swim_paddle` · 22. `figure8_fly_flap` · 23. `swoop_glide_flare` · 24. `superhero_pose`
- **Species-Exclusive Signature Overrides:**
  - *Fox / Cat / Dino Tail:* `tail_wag_fast`, `tail_curious_swish`, `tail_cozy_curl`, `tail_startle_puff`
  - *Elephant Trunk:* `trunk_trumpet_up`, `trunk_s_wave`, `trunk_pickup_wave`, `trunk_shy_curl`, `trunk_water_spray`
  - *Avocado / Armless Object:* `pit_belly_jiggle`, `leaf_sprout_boing`, `cheek_squish_bounce`, `shell_wobble`

### Channel 4 — Body Physics & Acrobatics (18+ Behaviors)
1. `squash_breathe` · 2. `jelly_jiggle` · 3. `happy_bounce` · 4. `excited_vibrate` · 5. `shy_shrink` · 6. `proud_puff_up` · 7. `lean_curious` · 8. `head_tilt_question` · 9. `spin_360_joy` · 10. `backflip` · 11. `somersault_roll` · 12. `melt_puddle_reform` · 13. `float_hover` · 14. `shiver_cold` · 15. `dance_groove` · 16. `sneak_crouch` · 17. `hero_landing` · 18. `peek_pop_up`

### Channel 5 — Feet, Locomotion & True Screen Traversal (`A → B`, 16+ Behaviors)
- **In-Place (`240×240` Square):** `stand_planted`, `happy_tiptoes`, `waddle_in_place`, `march_in_place`, `run_cycle`, `hop_bounce`, `stomp_tantrum`, `tiptoe_sneak`, `jump_squat_land`, `glide_hover`
- **True Screen-Space Traversal (`560×240` Wide Banner / Stage Paths):**
  1. `walk_left_to_right`: Walks smoothly from left edge (`x = -40`) to right edge (`x = 600`) with ground-locked 2-foot contact cycle, waddle roll, counter-swinging wings/tail/trunk, and synced moving shadow.
  2. `walk_stop_wave`: Walks from left edge → brakes cleanly at center → turns 2.5D head toward the viewer → waves & smiles! *(The #1 onboarding & hero-banner mascot scene.)*
  3. `walk_stop_point_cta`: Walks in → stops → points clearly at a UI button on the right/top!
  4. `hop_a_to_b`: Bounces across 3 squash-and-stretch parabolic arcs from `A → B → C` with celebratory landing confetti.
  5. `fly_swoop_land` *(winged creatures / hover bots)*: Swoops in from upper-left with authentic Figure-8 wing flaps → flares wings to brake → lands softly with foot squash!
  6. `edge_peek_and_pop`: Peeks up from behind a bottom card edge, looks left & right, then hops cleanly onto the stage!

### Channel 6 — FX & Props (12+ Overlays)
`confetti_burst`, `sparkles_orbit`, `hearts_float`, `sweat_drop`, `anger_vein`, `lightbulb_idea`, `zzz_sleep`, `fire_streak_aura`, `water_spray_trunk`, `trophy_cup`, `coffee_cup`, `megaphone_cta`.

---

## 4. AI Photo-to-Creature Anatomy Recognition (How Users Get Their First Set Perfectly)

When a user uploads **any photo, sketch, or brand logo** into `Photo Lab → Brand Mascot Creature`:
1. **Pass 1 — AI Anatomical Classifier & Rig Mapper (Gemini Vision):**
   - Recognizes the exact `speciesClass` (`avian_winged` | `tailed_quadruped` | `trunked_elephant` | `ocular_object` | `cute_bot` | `wuggi_plus`).
   - Activates the matching **Biomechanical Modules** (e.g., Elephant → `trunk_pendulum` + `giant_flapping_ears` + `stomp_feet`; Fox → `tail_physics` + `ears_spring` + `stubby_paws`; Owl → `wings_avian` + `beak_25d` + `pill_bird_feet`; Avocado → `ocular_body_master` + `seed_pit_bobble` + `leaf_sprout_spring`).
   - Samples exact brand hex colors, respects the user's chosen **Art Universe** (`Auto` / `Random` / `Vinyl Pop` / `Bento Cut` / `Editorial Ink` / `Storybook` / `PopBlock`), and adds surgical bespoke accents only for unique photo items (crown, scarf, glasses, brand logo).
   - Selects a **tailored First Animation Pack** matching that creature's signature moves!
2. **Pass 2 — Real Skia Skottie Visual QA:** Renders a 2×2 Skia sheet and compares against the uploaded photo to refine proportions, colors, and accents.
3. **Auto-Save + 100% Live Customization:** Auto-saves straight to `My Showcases` and opens **Creature Lab** so the user can tweak every part, color, Art Universe, mix any of the **100+ movements**, or generate **Walk `A → B` banners** for **\$0.00**!

---

## 5. Phased Build Roadmap (Pick Up Here Next Session!)

- **Phase M1 — Core Creature Physics & Locomotion Kernel (`src/engine/creature/`):**
  - `springChain.ts` (damped harmonic spring-damper chain for tails, trunks, floppy ears, primary wingtip drag)
  - `ocularEngine.ts` (third-eye rule, 2-axis Look-Up/Down/L/R 2.5D foreshortening, spherical lid wrap, pupil dilation, saccades, 20 eye moods)
  - `avianWingSolver.ts` (Figure-8 flight cycle + wing-as-hand acting poses)
  - `locomotionEngine.ts` (ground-locked 2-foot walk cycle + `560×240` wide-stage `A → B` traversal paths)
- **Phase M2 — 4 Flagship Biomechanical Proof-of-Concept Creatures (`src/generators/creature/`):**
  1. **Ollie the Plump Owl** (`owl_avian` — Figure-8 wings, 2.5D look-up beak/eyes, Walk `A → B`)
  2. **Fenn the Chubby Fox** (`fox_tailed` — 4-bone spring tail, perking ears, bouncy trot `A → B`)
  3. **Bumbo the Baby Elephant** (`elephant_trunk` — 5-bone curling trumpet trunk, flapping ears, stomp walk `A → B`)
  4. **Avo the Expressive Avocado** (`avocado_ocular` — zero-arm ocular acting masterclass, pit bobble, jelly hop `A → B`)
  - *Mandatory Visual QA Gate:* Real Skia Skottie contact sheets for all 4 creatures + wide `560×240` Walk `A → B` strip!
- **Phase M3 — Creature Lab Theater, 6-Channel Action Mixer & Wide `A → B` Banner Stage (`studio/index.html`)**
- **Phase M4 — AI Photo-to-Creature Anatomy Recognizer (`POST /api/photo-to-creature`) + Auto-Save + Live Customization + Business Kit Exporter**
- **Phase M5 — Parametric Motion DNA Engine + AI Story-Beat Motion Director & Visual Beat Tweaker UI**

---

## 6. Solving the Commercial "Cookie-Cutter" Roadblock: 3-Layer Uniqueness Architecture

> **Core Product Rule:** If two apps ship the exact same 40 canned keyframes on the exact same 6 rigs, customers recognize them as stock templates and will not pay premium prices. Presets are only the **10-second onboarding hook** — true commercial differentiation comes from **3 architectural uniqueness layers**:

### Layer 1 — Parametric Anatomy DNA (Not Fixed Templates)
Every creature is generated from **continuous anatomical parameters + swappable modules**, never a single rigid silhouette:
- **Continuous Proportions:** `torsoAspect` (compact pug ↔ tall pill ↔ long dachshund), `headToBodyRatio`, `legLength`, `bellyRoundness`, `snoutProjection`, `eyeScale`, `eyeSpacing`.
- **Parametric Appendages:** e.g., for a dog, `earType` (`pointed_upright` | `floppy_pendulum` | `half_fold`), `tailType` (`curled_shiba` | `sweeping_retriever` | `stubby_wiggle_corgi`), `tailLength`, `tailFluffiness`.
- **Custom Brand Silhouette Mounting:** For non-animal objects (croissant, tooth, kettlebell, flame, custom logo), extract/build the brand's **exact vector silhouette** and mount our ocular + parametric appendage physics directly onto it.

### Layer 2 — Parametric Motion DNA (Same Intent ≠ Identical Movement)
Every animation is a **procedural physics recipe** driven by **5 Brand Motion DNA Dials + a Per-Brand Seed**, never static hardcoded `(x, y)` keyframes:
1. **Weight & Gravity (`light_floaty` ↔ `heavy_chunky`):** Controls jump anticipation depth, air-time curve, landing squash magnitude, and walk waddle roll.
2. **Elasticity & Damping (`crisp_corporate` ↔ `rubbery_cartoon`):** Tunes spring stiffness ($k$) and damping ($c$) so a fintech mascot feels sharp and refined while a game mascot feels delightfully bouncy.
3. **Tempo & Cadence (`calm_zen` ↔ `hyper_energetic`):** Modulates breath cycle, blink frequency, tail/wing oscillation speed, and pose hold spacing.
4. **Posture & Attitude (`shy_tucked` ↔ `confident_swagger`):** Controls chest puff, shoulder/wing flare, head tilt, and asymmetric lean.
5. **Gesture Variant & Brand Seed:** Selects distinct gesture trajectories (e.g., circle wave vs. double-paw wave vs. subtle royal nod) with subtle timing offsets so **no two customers ever receive byte-identical motion curves.**

### Layer 3 — AI "Motion Director" + Visual Story-Beat Tweaker (Truly Custom Choreography)
- **Natural-Language Prompt → Semantic Rig Beats:** While LLMs are weak at drawing raw `(x, y)` body polygons from scratch, they excel at directing **high-level semantic rig choreography** (e.g., *"dog sniffs ground left-to-right, perks ears in surprise, jumps happily, and wags tail"* → 4–6 structured semantic beats: `x`, `y`, `crouch`, `gazeX/Y`, `eyeMood`, `earPerk`, `tailWag`, `jumpY`).
- **Physics Kernel Fills All 60fps Frames:** Our biomechanical physics solvers (spring-damper tails/ears/trunks, Figure-8 wings, ground-locked feet, volume-preserving squash/stretch) interpolate every frame between beats at 10/10 Disney smoothness.
- **Simple Visual Story-Beat Tweaker UI:** Users click any beat on a simple 3–5 beat bar to drag screen position (`A → B`), drag a 2D **Look Pad** (eye/head aim), adjust jump height/speed/bounciness, or swap expressions — creating **100% unique choreography in 30 seconds** with zero After Effects complexity.

---

## 7. Mandatory Engineering & Research Covenant (Non-Negotiable Quality Standard!)

> **STRONG DIRECTIVE FOR EVERY FUTURE PHASE & AGENT WORKING ON `myscots`:**
>
> **NEVER guess, shortcut, or ship "good enough" math for any anatomical or motion parameter.**
>
> Before implementing **every single parametric system** (wing aerodynamics, spring-damper tail/ear/trunk chains, eye-socket/lid kinematics, walk-cycle foot-plant arcs, squash-and-stretch volume math, Motion DNA curves, or AI Motion Director beat grammars), we MUST follow this 4-step studio discipline:
>
> 1. **Deep First-Principles Research First:** Research real animation literature, SIGGRAPH / Disney / Pixar / Rive technical papers, biomechanics studies, and studio breakdowns for that exact parameter (e.g., exact quadruped vs. biped contact phases, exact Figure-8 wing lift/drag timing ratios, exact mass-spring-damper stability bounds, exact ocular saccade velocity curves).
> 2. **Original Critical Synthesis (Think Ourselves & Enhance):** Do NOT blindly copy any single reference (never clone Duolingo or any third-party brand). Analyze *why* the principle works mathematically and artistically, identify where existing industry rigs fall short, and **invent enhancements** that push `myscots` beyond static templates.
> 3. **Parametric Analysis Before Coding:** Explicitly define every parameter's physical meaning, safe visual bounds (so extreme slider combinations NEVER cause bow-tie twists, detached limbs, clipping, or robotic stiffness), and how parameters couple together (e.g., increasing `weight` automatically deepens anticipation crouch, slows rise time, and increases landing squash + ear flop!).
> 4. **Mandatory Real Skia Skottie Visual QA Gate:** Render multi-frame PNG contact sheets (including extreme parameter values and wide `A → B` strips) in real CanvasKit Skottie, visually inspect every single frame with brutal art-director honesty, and iterate until the craft genuinely hits **9–10/10** before moving to the next phase.

