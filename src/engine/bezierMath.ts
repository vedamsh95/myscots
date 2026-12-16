/**
 * Shared Cubic Bézier Geometry & Bodymovin/Skottie Layer Builders (`bezierMath.ts`)
 *
 * Enforces strict Skottie front-to-back draw order:
 *   • `layers[0]` topmost, `shapes[0]` topmost
 *   • Inside every `ty: "gr"` group, stroke (`st`) ALWAYS comes BEFORE fill (`fl`)
 *   • ZERO `el` or `rc` geometric primitives — 100% sculpted `ty: "sh"` cubic Bézier paths
 *   • Seamless Union Limbs (open side-rail strokes + zero-stroke rounded joint fills)
 */

import type { RGBA } from '../dna/oklchPalette';

export type Vec2 = [number, number];
export interface BezierShape {
  c: boolean;
  v: Vec2[];
  i: Vec2[];
  o: Vec2[];
}
export type EasePreset = 'smooth' | 'snappy' | 'bounce' | 'linear' | 'hold';

export const r2 = (n: number) => Math.round(n * 100) / 100;
export const stProp = <T,>(k: T) => ({ a: 0, k });

export function cleanShape(s: BezierShape): BezierShape {
  return {
    c: s.c,
    v: s.v.map(([x, y]) => [r2(x), r2(y)]),
    i: s.i.map(([x, y]) => [r2(x), r2(y)]),
    o: s.o.map(([x, y]) => [r2(x), r2(y)]),
  };
}

export function mirrorX(s: BezierShape): BezierShape {
  return {
    c: s.c,
    v: s.v.map(([x, y]) => [-x, y]),
    i: s.i.map(([x, y]) => [-x, y]),
    o: s.o.map(([x, y]) => [-x, y]),
  };
}

export function buildOval(cx: number, cy: number, rx: number, ry: number, rotRad = 0): BezierShape {
  const kx = rx * 0.56, ky = ry * 0.56;
  const cs = Math.cos(rotRad), sn = Math.sin(rotRad);
  const pt = (x: number, y: number): Vec2 => [cx + x * cs - y * sn, cy + x * sn + y * cs];
  const vt = (x: number, y: number): Vec2 => [x * cs - y * sn, x * sn + y * cs];
  return {
    c: true,
    v: [pt(0, -ry), pt(rx, 0), pt(0, ry), pt(-rx, 0)],
    i: [vt(-kx, 0), vt(0, -ky), vt(kx, 0), vt(0, ky)],
    o: [vt(kx, 0), vt(0, ky), vt(-kx, 0), vt(0, -ky)],
  };
}

export function buildCapsuleY(len: number, rTop: number, rBot: number): BezierShape {
  const kt = rTop * 0.56, kb = rBot * 0.56;
  return {
    c: true,
    v: [[0, -rTop], [rTop, 0], [rBot, len], [0, len + rBot], [-rBot, len], [-rTop, 0]],
    i: [[-kt, 0], [0, -kt], [0, -len * 0.3], [kb, 0], [0, kb], [0, len * 0.3]],
    o: [[kt, 0], [0, len * 0.3], [0, kb], [-kb, 0], [0, -len * 0.3], [0, -kt]],
  };
}

export function easePair(preset: EasePreset): { i: [number, number]; o: [number, number] } {
  switch (preset) {
    case 'snappy': return { o: [0.22, 0.0], i: [0.18, 1.0] };
    case 'bounce': return { o: [0.18, 0.0], i: [0.14, 1.0] };
    case 'linear': return { o: [0.5, 0.5], i: [0.5, 0.5] };
    case 'hold': return { o: [0.0, 0.0], i: [1.0, 1.0] };
    default: return { o: [0.42, 0.0], i: [0.58, 1.0] };
  }
}

export function pruneConsecutive<T extends { t: number; ease?: EasePreset }>(keys: T[], sig: (k: T) => string): T[] {
  if (keys.length <= 2) return keys;
  const sigs = keys.map(sig);
  const out: T[] = [keys[0]];
  for (let i = 1; i < keys.length - 1; i++) {
    const isHold = keys[i].ease === 'hold' || keys[i - 1].ease === 'hold';
    if (sigs[i] !== sigs[i - 1] || sigs[i] !== sigs[i + 1] || isHold) out.push(keys[i]);
  }
  out.push(keys[keys.length - 1]);
  return out;
}

export function animScalar(raw: Array<{ t: number; s: number; ease?: EasePreset }>) {
  const keys = pruneConsecutive(raw.map((k) => ({ ...k, s: r2(k.s) })), (k) => String(k.s));
  if (keys.length <= 1 || keys.every((k) => k.s === keys[0].s)) return stProp(keys[0]?.s ?? 0);
  return {
    a: 1,
    k: keys.map((kf, idx) => {
      if (idx === keys.length - 1) return { t: kf.t, s: [kf.s] };
      if (kf.ease === 'hold') return { t: kf.t, s: [kf.s], h: 1 };
      const ep = easePair(kf.ease ?? 'smooth');
      return { t: kf.t, s: [kf.s], i: { x: [ep.i[0]], y: [ep.i[1]] }, o: { x: [ep.o[0]], y: [ep.o[1]] } };
    }),
  };
}

export function animVec(raw: Array<{ t: number; s: number[]; ease?: EasePreset }>) {
  const keys = pruneConsecutive(raw.map((k) => ({ ...k, s: k.s.map(r2) })), (k) => k.s.join(','));
  if (keys.length <= 1 || keys.every((k) => k.s.join(',') === keys[0].s.join(','))) return stProp(keys[0]?.s ?? [0, 0, 0]);
  return {
    a: 1,
    k: keys.map((kf, idx) => {
      if (idx === keys.length - 1) return { t: kf.t, s: kf.s };
      if (kf.ease === 'hold') return { t: kf.t, s: kf.s, h: 1 };
      const ep = easePair(kf.ease ?? 'smooth');
      const d = kf.s.length;
      return { t: kf.t, s: kf.s, i: { x: Array(d).fill(ep.i[0]), y: Array(d).fill(ep.i[1]) }, o: { x: Array(d).fill(ep.o[0]), y: Array(d).fill(ep.o[1]) } };
    }),
  };
}

export function shPath(ks: unknown, nm = 'Path') { return { ty: 'sh', d: 1, ks, nm }; }
export function fl(c: RGBA, o = 100) { return { ty: 'fl', c: stProp(c), o: stProp(o), r: 1, bm: 0, nm: 'Fill' }; }
export function st(c: RGBA, w: number, o = 100) { return { ty: 'st', c: stProp(c), o: stProp(o), w: stProp(w), lc: 2, lj: 2, ml: 4, bm: 0, nm: 'Stroke' }; }
export function grp(nm: string, items: unknown[]) {
  return {
    ty: 'gr',
    nm,
    it: [...items, { ty: 'tr', p: stProp([0, 0]), a: stProp([0, 0]), s: stProp([100, 100]), r: stProp(0), o: stProp(100) }],
  };
}
export function filled(nm: string, shape: BezierShape, fillC: RGBA, fillO = 100) {
  return grp(nm, [shPath(stProp(cleanShape(shape))), fl(fillC, fillO)]);
}
export function styledShape(nm: string, shape: BezierShape, fillC: RGBA, strokeC: RGBA, sw: number, fillO = 100) {
  const path = shPath(stProp(cleanShape(shape)));
  if (sw <= 0.05) return grp(nm, [path, fl(fillC, fillO)]);
  return grp(nm, [path, st(strokeC, sw), fl(fillC, fillO)]);
}

/**
 * SEAMLESS UNION LIMB: open left/right side rails + zero-stroke rounded joint blend fill.
 * Completely eliminates ugly dark oval seam lines at elbows, knees, and wrists!
 */
export function buildSeamlessLimb(
  nm: string,
  len: number,
  rTop: number,
  rBot: number,
  fillC: RGBA,
  strokeC: RGBA,
  sw: number,
  opts?: { closeTop?: boolean; glossC?: RGBA; splitShadeC?: RGBA },
): unknown[] {
  const shapes: unknown[] = [];
  if (sw > 0.05) {
    const railL: BezierShape = { c: false, v: [[-rTop, 0], [-rBot, len]], i: [[0, 0], [0, -len * 0.3]], o: [[0, len * 0.3], [0, 0]] };
    const railR: BezierShape = { c: false, v: [[rTop, 0], [rBot, len]], i: [[0, 0], [0, -len * 0.3]], o: [[0, len * 0.3], [0, 0]] };
    shapes.push(grp(`${nm}_RailL`, [shPath(stProp(cleanShape(railL))), st(strokeC, sw)]));
    shapes.push(grp(`${nm}_RailR`, [shPath(stProp(cleanShape(railR))), st(strokeC, sw)]));
    if (opts?.closeTop) {
      const capTop: BezierShape = { c: false, v: [[-rTop, 0], [0, -rTop], [rTop, 0]], i: [[0, 0], [-rTop * 0.56, 0], [0, -rTop * 0.56]], o: [[0, -rTop * 0.56], [rTop * 0.56, 0], [0, 0]] };
      shapes.push(grp(`${nm}_CapT`, [shPath(stProp(cleanShape(capTop))), st(strokeC, sw)]));
    }
  }
  if (opts?.glossC) {
    shapes.push(filled(`${nm}_Gloss`, buildOval(-rTop * 0.32, len * 0.36, Math.max(1.6, rTop * 0.28), len * 0.34), opts.glossC, 55));
  }
  if (opts?.splitShadeC) {
    const splitHalf: BezierShape = {
      c: true,
      v: [[0, -rTop * 0.8], [rTop, 0], [rBot, len], [0, len + rBot * 0.8]],
      i: [[0, 0], [0, -rTop * 0.4], [0, -len * 0.3], [rBot * 0.5, 0]],
      o: [[rTop * 0.5, 0], [0, len * 0.3], [0, rBot * 0.4], [0, 0]],
    };
    shapes.push(filled(`${nm}_Split`, splitHalf, opts.splitShadeC, 52));
  }
  shapes.push(filled(`${nm}_Fill`, buildCapsuleY(len, rTop, rBot), fillC));
  return shapes;
}

export function makeLayer(opts: {
  ind: number; nm: string; op: number; parent?: number;
  p?: unknown; a?: unknown; s?: unknown; r?: unknown; o?: unknown;
  shapes: unknown[];
}) {
  const layer: Record<string, unknown> = {
    ddd: 0, ind: opts.ind, ty: 4, nm: opts.nm, sr: 1, ao: 0, ip: 0, op: opts.op, st: 0, bm: 0,
    ks: {
      o: opts.o ?? stProp(100),
      r: opts.r ?? stProp(0),
      p: opts.p ?? stProp([0, 0, 0]),
      a: opts.a ?? stProp([0, 0, 0]),
      s: opts.s ?? stProp([100, 100, 100]),
    },
    shapes: opts.shapes,
  };
  if (opts.parent !== undefined) layer.parent = opts.parent;
  return layer;
}
