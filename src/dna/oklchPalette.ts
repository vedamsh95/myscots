/**
 * Perceptually Uniform OKLCH Palette Harmonizer (`oklchPalette.ts`)
 *
 * Uses exact sRGB ↔ Linear RGB ↔ Oklab ↔ OKLCH transforms (Björn Ottosson) so
 * derived mascot shadows stay rich and chromatic (never muddy gray-brown!) and
 * outlines stay crisp & hue-matched across EVERY skin tone, pastel, and neon color.
 */

export type RGBA = readonly [number, number, number, number];

export interface OklchColor {
  L: number; // perceptual lightness [0..1]
  C: number; // chroma [0..~0.37]
  h: number; // hue degrees [0..360)
}

export interface GouacheRamp {
  base: RGBA;
  shade: RGBA;
  lit: RGBA;
  gloss: RGBA;
  edge: RGBA;
  hex: {
    base: string;
    shade: string;
    lit: string;
    gloss: string;
    edge: string;
  };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const r3 = (v: number) => Math.round(v * 1000) / 1000;

export function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0.525, 0.616, 0.949];
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

export function rgbaToHex(c: RGBA): string {
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0');
  return `#${ch(c[0])}${ch(c[1])}${ch(c[2])}`.toUpperCase();
}

export function hexToRgba(hex: string, alpha = 1): RGBA {
  const [r, g, b] = hexToRgb01(hex);
  return [r3(r), r3(g), r3(b), alpha];
}

function srgbToLinear(x: number): number {
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}
function linearToSrgb(x: number): number {
  const c = clamp01(x);
  return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

export function srgbToOklch(r: number, g: number, b: number): OklchColor {
  const lr = srgbToLinear(r), lg = srgbToLinear(g), lb = srgbToLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const bv = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;

  const C = Math.hypot(a, bv);
  let h = (Math.atan2(bv, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { L, C, h };
}

export function oklchToSrgb(L: number, C: number, hDeg: number): [number, number, number] {
  const rad = (((hDeg % 360) + 360) % 360) * (Math.PI / 180);
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  return [linearToSrgb(lr), linearToSrgb(lg), linearToSrgb(lb)];
}

/**
 * Derives a vibrant, perceptually balanced 5-tone OKLCH storybook ramp from ANY hex color:
 *   - `base`  : cleaned base tone (lifts pure #000000 so contours remain readable)
 *   - `shade` : -0.10 L, +12% C, subtle cool/deep hue shift (-7°) — juicy shadow!
 *   - `lit`   : +0.10 L, -15% C, subtle warm hue shift (+6°) — sunlit highlight!
 *   - `gloss` : +0.20 L, -45% C — crisp jelly specular bean!
 *   - `edge`  : L × 0.62 (clamped >= 0.26), +18% C, -9° hue shift — hue-matched contour!
 */
export function deriveOklchRamp(hex: string): GouacheRamp {
  const [r0, g0, b0] = hexToRgb01(hex);
  const ok = srgbToOklch(r0, g0, b0);
  const L = Math.max(0.28, Math.min(0.95, ok.L));
  const C = Math.min(0.28, ok.C);
  const h = ok.h;

  const mk = (ll: number, cc: number, hh: number): RGBA => {
    const [r, g, b] = oklchToSrgb(clamp01(ll), Math.max(0, cc), hh);
    return [r3(r), r3(g), r3(b), 1];
  };

  const base = mk(L, C, h);
  const shade = mk(Math.max(0.20, L - 0.095), Math.min(0.26, C * 1.12), h - 7);
  const lit = mk(Math.min(0.96, L + 0.095), C * 0.82, h + 6);
  const gloss = mk(Math.min(0.985, L + 0.19), C * 0.45, h + 4);
  const edge = mk(Math.max(0.26, L * 0.62), Math.min(0.24, C * 1.15), h - 9);

  return {
    base,
    shade,
    lit,
    gloss,
    edge,
    hex: {
      base: rgbaToHex(base),
      shade: rgbaToHex(shade),
      lit: rgbaToHex(lit),
      gloss: rgbaToHex(gloss),
      edge: rgbaToHex(edge),
    },
  };
}
