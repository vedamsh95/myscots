# 02 — Cubic Bézier Drawing Mastery (Every Curve Explained)

> **Why other AI agents draw broken, spiky, or exploded Lottie vectors:**
> 1. They emit geometric primitives (`ty: "el"` / `ty: "rc"`), which look like lifeless PowerPoint clipart and fail organic character styling.
> 2. They misunderstand Bodymovin’s **relative tangent format** (`i` and `o`) and pass absolute canvas coordinates — turning smooth curves into wild spaghetti loops!
> 3. They change vertex counts between keyframes, causing Skottie to crash or snap harshly instead of morphing.

This guide explains the **exact math** we use to sculpt every curve by hand in code.

---

## 1. How Bodymovin Cubic Béziers Actually Work

A Bodymovin shape (`BezierShape`) is a list of anchor vertices `v`, incoming handles `i`, outgoing handles `o`, and a closed flag `c`:

```ts
interface BezierShape {
  c: boolean;   // true = closed loop, false = open stroke (brows, lashes, cuffs, hand outlines!)
  v: Vec2[];    // ABSOLUTE anchor coordinates [x, y] in layer-local space
  i: Vec2[];    // RELATIVE incoming handle offset from v[k] (NOT absolute!)
  o: Vec2[];    // RELATIVE outgoing handle offset from v[k] (NOT absolute!)
}
```

Between vertex `k` and vertex `k + 1`, the SVG/Skottie cubic Bézier segment is:
- **Start point:** `P0 = v[k]`
- **Control point 1:** `C1 = [v[k][0] + o[k][0], v[k][1] + o[k][1]]`
- **Control point 2:** `C2 = [v[k+1][0] + i[k+1][0], v[k+1][1] + i[k+1][1]]`
- **End point:** `P1 = v[k+1]`

### The 3 Golden Handle Rules
1. **Smooth curves have collinear opposite handles:** If `o[k] = [dx, dy]`, then `i[k] ≈ [-dx, -dy]`. That guarantees a silky C1-continuous tangent with zero sharp kinks!
2. **Sharp corners set handle to `[0, 0]`:** For the start/end of an open curve (like an eyebrow or smile), set `i[0] = [0, 0]` and `o[last] = [0, 0]`.
3. **The Magic Circle Constant (`KAPPA = 0.55228475`):**
   A mathematically perfect oval centered at `(cx, cy)` with radii `(rx, ry)` uses **4 vertices** with handles scaled by `KAPPA`:
   ```ts
   const KAPPA = 0.55228475;
   function buildOval(cx: number, cy: number, rx: number, ry: number): BezierShape {
     const kx = rx * KAPPA;
     const ky = ry * KAPPA;
     return {
       c: true,
       v: [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]], // Top, Right, Bottom, Left
       i: [[-kx, 0],      [0, -ky],      [kx, 0],       [0, ky]],
       o: [[kx, 0],       [0, ky],       [-kx, 0],      [0, -ky]],
     };
   }
   ```
   **Why this matters:** It renders identically to an ellipse, uses `ty: "sh"`, AND can be freely warped (wider cheeks, flatter bottom, tilted bean) by nudging any of the 4 vertices!

---

## 2. Building Every Anatomical Piece Mathematically

### A. Tapered Limbs (`buildCapsuleY`)
Every upper arm, forearm, thigh, and shin is drawn in **local bone space**:
- Joint origin (shoulder, elbow, hip, knee) sits at **`[0, 0]`**.
- The limb extends downward along **`+Y`** to `[0, len]`.
- Rounded caps of radius `rTop` at `[0, 0]` and `rBot` at `[0, len]` keep joints seamlessly circular at any rotation angle:

```ts
function buildCapsuleY(len: number, rTop: number, rBot: number): BezierShape {
  const kt = rTop * KAPPA;
  const kb = rBot * KAPPA;
  return {
    c: true,
    v: [[0, -rTop], [rTop, 0], [rBot, len], [0, len + rBot], [-rBot, len], [-rTop, 0]],
    i: [[-kt, 0],   [0, -kt],  [0, -len * 0.28], [kb, 0],    [0, kb],      [0, len * 0.28]],
    o: [[kt, 0],    [0, len * 0.28], [0, kb],    [-kb, 0],   [0, -len * 0.28], [0, -kt]],
  };
}
```
Notice how the side handles (`len * 0.28`) make the limb taper softly like soft clay/dough instead of a rigid metal pipe.

### B. Sculpting a Warm Stylized Head (6-Vertex Weighted Silhouette)
A plain 4-vertex circle looks robotic. A charming human head uses **6 vertices** where the lower cheeks are slightly fuller than the temples:
- `[0, cy - 29.5]` — Crown (wide horizontal handles `±17.5` so the forehead is never pointy!)
- `[±30.5, cy - 3.5]` — Temples
- `[±26.5, cy + 18.5]` — Soft rounded cheeks/jaw
- `[0, cy + 28.0]` — Rounded chin (horizontal handles `±15`)

Then layer **3 Wuggo gouache shading passes** on top of the base skin fill:
1. **`HeadJawShade`:** Curved crescent hugging the lower third (`52%` opacity, `skinShade`) — immediately gives 3D volume!
2. **`HeadBrowLit`:** Soft sunlit oval on the upper forehead (`46%` opacity, `skinLit`) — kept **above** the eye zone so blinking/deadpan eyelids (`skinBase`) blend with zero visible edge!
3. **`HeadOutline`:** Crisp `3.4–3.6px` hue-matched umber stroke (`skinEdge`).

### C. Signature Wuggi-Glass Human Eyes (6-Part Stack)
Plain black dots look dead. Our eyes feel alive because of **layered depth + lower iris glow + dual catchlights**:
1. **White Sclera:** `buildOval(±EYE_DX, EYE_Y, 6.6..7.2, 6.4..6.8)`
2. **Colored Iris:** `buildOval(±EYE_DX + gazeX, EYE_Y + 0.2 + gazeY, 4.5..4.8, 5.0..5.4)`
3. **Luminous Lower Iris Crescent (`buildIrisCrescent`):** 4-vertex banana crescent hugging the bottom of the iris in a warm sunlit tone (`90%` opacity) — this creates the "glassy / soulful" glow!
4. **Deep Pupil:** `buildOval(±EYE_DX + gazeX, EYE_Y + 0.3 + gazeY, 2.5..2.7, 2.8..3.0)`
5. **Dual Specular Catchlights:** One crisp upper-left dot (`r = 1.6..1.8`) + one tiny lower-right reflection dot (`r = 0.85..0.9`) moving at `0.65×` gaze parallax!
6. **Sweeping Upper Lash Arc:** Open 3-vertex curve hugging the top rim of the sclera (`2.8px` stroke).

**Expression Eye Modes (Zero-Cost Opacity Cuts):**
Keep alternate eye modes on dedicated sibling layers toggled with `ease: 'hold'` (`h: 1`):
- **`happy`:** Joyful `^ ^` upward arches (`buildHappyEyeArc`)
- **`blink`:** Soft downward `u u` curves (`buildBlinkArc`) — used in `idle` for natural single + 4-frame double-blinks!
- **`wince`:** Crisp `> <` chevrons (`buildWinceEye`) for `oops`
- **`wink`:** Left eye normal Wuggi-Glass + right eye happy arch
- **`deadpan`:** Keep `Eyes_Normal` visible, and drop a flat **skin-colored upper eyelid cap (`buildDeadpanLid`)** + **flat horizontal lid line (`buildDeadpanLidLine`)** across the top 42% of the eyes while shifting `gazeX = +3.2`! Instant viral side-eye!

### D. Multi-Phoneme Lip-Sync Mouth Engine (Morph-Safe Topology!)
To make `talk`, `laugh`, `gasp`, and `smile` morph smoothly without Skottie glitches:
- **Closed mouths** (`smile`, `smirk`, `think`, `deadpan`) all share an identical **3-vertex open curve** on `Face_Mouth_Closed`.
- **Open mouths** (`aah`, `ooh`, `eee`, `laugh`, `gasp`) all share an identical **4-vertex closed cavity**, **4-vertex upper teeth bar**, and **4-vertex rounded tongue** on `Face_Mouth_Open`!
- Because every open phoneme has **exactly 4 vertices** for cavity, teeth, and tongue, Skottie smoothly interpolates `AAH → OOH → EEE → LAUGH` at 60fps with zero popping!

### E. Plush Stylized 4-Digit Hands (Zero Spiky Starfish!)
**Critical visual lesson:** Drawing 5 skinny pointy fingers on a `200px` character looks spiky and spindly.
- Use **plump stylized 4-digit hands** (rounded thumb + 3 soft curved fingers with wide rounded tips) for `open` waves/gestures!
- Give each character 4 distinct gesture silhouettes (`relaxed`, `open`, `fist`, `point` or `salute`) toggled cleanly at the wrist pivot (`ease: 'hold'`).
- Add a single delicate interior palm/knuckle crease curve (`2.0px` `skinEdge`) on `fist`, `open`, and `point` to give instant hand-drawn dimension.

### F. Mirroring Symmetry Helper (`mirrorShapeX`)
Always design viewer-left shapes once (`APRON_STRAP_L`, `VEST_PANEL_L`, `HAND_*_R`, `SMALL_TENDRIL_L`, `GLASSES_L`), then call:
```ts
function mirrorShapeX(s: BezierShape): BezierShape {
  return {
    c: s.c,
    v: s.v.map(([x, y]) => [-x, y]),
    i: s.i.map(([x, y]) => [-x, y]),
    o: s.o.map(([x, y]) => [-x, y]),
  };
}
```
This cuts authoring bugs in half and guarantees mathematically crisp bilateral symmetry.
