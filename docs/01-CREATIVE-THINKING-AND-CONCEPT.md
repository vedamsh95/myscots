# 01 — Creative Thinking, Proportions & Concept Design

> **Why most AI agents fail at mascot design:** They jump straight from a prompt ("draw a baker woman") into emitting crude circles and rectangles. Great character design happens **before a single coordinate is written**. This guide documents the exact thinking process used to design **Frau Öz** and **Otto**.

---

## 1. The 5-Question Pre-Design Thinking Protocol

Before drawing a single shape, run through these 5 creative decisions in order:

### Question 1 — What is the character’s *Emotional Role* in the app?
Every cast member needs a **distinct emotional polarity** so the cast feels like a real TV show, not clones in different shirts:
- **Wuggi (Flagship Creature):** Squishy, chaotic-cute, pure joy & tactile bounce.
- **Frau Öz (Neighborhood Baker):** Warm, encouraging, comforting — the emotional heart who cheers when you succeed and smiles gently when you slip.
- **Otto (Berlin Vinyl-DJ & Hype Coach):** Effortlessly cool, slightly dramatic, meme-able — gives you a deadpan side-eye when you pick the wrong article, then explodes into a mid-air bass-drop jump when you hit a streak.

> **Rule for Viral Mascot Apps:** Always design at least one **high-meme reaction pose** (e.g., Otto’s half-lidded `deadpan` side-eye adjusting his glasses). Warm smiles build retention; funny/dramatic reactions get screenshotted and shared on TikTok/Reels.

### Question 2 — Does it pass the *1-Second Black Silhouette Test*?
Fill your character completely solid black (`#000`) and shrink it to `48×48 px`. Can a stranger tell *who* it is in 1 second?
- **Frau Öz’s silhouette hooks:** High plush top-bun + puffy scrunchie + flared pear-shaped bakery apron.
- **Otto’s silhouette hooks:** Oversized over-ear headphones + asymmetrical tousled curls popping over the band + wide-shoulder puffer vest + chunky high-top sneakers.
- **What fails the test:** Generic oval head + generic t-shirt + straight stick pants + no headgear/hair volume.

### Question 3 — What is the *Functional Symbolism*?
Tie visual props directly to what the app does:
- Otto’s **oversized mint-teal headphones** instantly communicate *"audio, listening, rhythm, speaking"* without a single word of UI copy.
- Frau Öz’s **apron + Bavarian pretzel pin** instantly anchor her in a real German neighborhood bakery (*Bäckerei Öz*).

### Question 4 — What Proportion System Gives Maximum Charm at Mobile Sizes?
Mobile screens render characters at `96px–210px`. Realistic 7-head human anatomy looks tiny, spindly, and unreadable on phones. Duolingo, Pixar 2D, and Wuggo use the **Chunky 2.9-Head System**:

```text
Canvas: 240 × 240 px (Origin top-left [0, 0], center X = 120)
─────────────────────────────────────────────────────────────
y =   0..36   Sky Headroom (reserved for jumps, raised fists, fireworks, bun bounce)
y =  36..62   Hair Crown / Top-Bun / Headphones
y =  62..118  BIG EXPRESSIVE HEAD (~34% of character height!)
              ├── Eyes centered at y ≈ 95  (large enough to read gaze at 80dp!)
              └── Mouth centered at y ≈ 109 (room for teeth + tongue phonemes!)
y = 118..162  Compact Plush Torso (~26% of height; shoulders at x = 120 ± 22)
              └── Pelvis / BodyRootPivot at [120, 160]
y = 162..204  Short Chunky 2-Segment Legs (~24% of height; hips at x = 120 ± 12.5)
y = 204..219  Oversized Chunky Shoes / Sneakers (grounds the character solidly!)
y = 219       GROUND_Y (Unparented soft ground shadow centered at [120, 220])
```

**Why this exact ratio works:**
- The big head (~34% height) keeps **eyes, eyebrows, and mouth readable even inside a small drill bubble**.
- Oversized chunky shoes (`~21px` wide) make the character feel planted and weighty rather than floating.
- Leaving `~36px` of empty sky above the head in `idle` guarantees that jumping (`-14px` lift), pumping fists overhead, and popping fireworks **never clip the top edge of the `240×240` frame**.

### Question 5 — What Is the *4-Tone Gouache Color Formula*?
Flat vector characters with pure black (`#000000`) outlines look harsh, cheap, and dated. Wuggo’s warm hand-illustrated look comes from **Hue-Matched 4-Tone Ramps** for every material (skin, hair, fabric, shoes):

| Role | Derivation Formula (from Base Color) | Example (Frau Öz Skin) | Example (Otto Vest) |
| :--- | :--- | :--- | :--- |
| **1. Base** | Warm, slightly softened mid-tone | `#E4AB81` | `#7C5CFC` |
| **2. Gouache Shade** | Shift hue slightly warmer/cooler + darken `14–18%` + saturate `+8%` | `#CC8E64` (lower jaw crescent) | `#6142DF` (lower panel shade) |
| **3. Sunlit Highlight** | Lighten `14–20%`, keep warm | `#F4C7A2` (brow glow) | `#A48BFE` (upper-left puff lit) |
| **4. Hue-Matched Outline** | Darken `35–48%` from base, **NEVER `#000000`** | `#9B623F` (warm umber) | `#41299E` (deep indigo-violet) |

**Palette Discipline Rules:**
- **Maximum 3–4 hero colors per character** (e.g. Otto = Electric Violet + Mint-Teal + Warm Cream + Coral-Rose micro-accents).
- **High-contrast silhouette separation:** Never put dark hair directly against a dark shirt without a light neck/collar separating them (Otto’s cream hoodie collar cleanly separates his dark espresso hair from his violet vest!).
- **Respect brand bans:** In Wuggo, yellow/butter is banned — so even pretzels use warm baked terracotta-cinnamon (`#D0764A`), and FX use Candy Pop Coral (`#FF6B8B`), Violet (`#8B5CF6`), Mint (`#34D399`), and Sky (`#38BDF8`).

---

## 2. The Concept-Sheet-First Workflow

Never guess all 10 poses blind in code. Follow this 2-step bridge:

1. **Generate a 4-Pose Horizontal Model Sheet** (using an image generator or sketch) showing:
   - Pose 1: Signature Greeting (`wave_hello` / `salute`)
   - Pose 2: Storytelling Gesture (`talk`)
   - Pose 3: High-Energy Celebration (`fist_pump` / `bass_drop`)
   - Pose 4: Comedic/Thinking Character Beat (`thinking` / `deadpan`)
2. **Audit the Concept Sheet Before Coding:**
   - Look at the *head-to-shoulder ratio*, *sleeve length* (3/4 rolled sleeves are a huge rigging gift — they turn the elbow into a natural cloth-to-skin transition!), *shoe bulk*, and *prop placement*.
   - **Real lesson from Frau Öz (`v1` vs `v2` vs `v3`):**
     - On a head-only blob avatar, a **low side-bun** + **wide squished cheeks** looks adorable.
     - On a **full-body** character, a low side-bun sat awkwardly near her shoulder and collided with raised arms, while the squished head looked slightly flat on a human torso.
     - Merging **`v1`’s round full-body head + high top-bun** with **`v2`’s Wuggi-Glass eyes, small delicate tendrils, gouache shading, and seamless joints** produced the 10/10 **`v3`** result.
   - **Takeaway:** Head-only avatars and full-body characters need slightly different silhouette gravity! Full-body characters shine with balanced upward/outward silhouette anchors (high top-bun, over-ear headphones, tilted beanie, fluffy crown curls).
