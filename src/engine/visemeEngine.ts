/**
 * Text & Audio-Envelope 60fps Viseme Lip-Sync Engine (`visemeEngine.ts`)
 *
 * Converts ANY spoken phrase (English or German) OR audio RMS amplitude array
 * into a crisp 60fps 5-viseme mouth timeline (`closed | smile | eee | aah | ooh`),
 * AND can inject live synchronized mouth keyframes into the `talk` segment of
 * any compiled Rigged or Blob Lottie rig!
 */

export type VisemeId = 'closed' | 'smile' | 'eee' | 'aah' | 'ooh';

export interface VisemeFrame {
  t: number;        // frame index at 60fps
  viseme: VisemeId;
  openAmt: number;  // [0..1]
}

const VOWEL_AAH = /[aäâàá]/i;
const VOWEL_OOH = /[oöuüw]/i;
const VOWEL_EEE = /[eiíy]/i;
const LABIAL_CLOSED = /[bmpfv]/i;

/**
 * Compiles a spoken phrase into a smooth 60fps viseme timeline across `[startFrame, endFrame]`.
 */
export function compileTextToVisemes(
  text: string,
  opts?: { startFrame?: number; endFrame?: number; fps?: number },
): VisemeFrame[] {
  const start = opts?.startFrame ?? 241;
  const end = opts?.endFrame ?? 360;
  const clean = text.trim();
  if (!clean) {
    return [
      { t: start, viseme: 'smile', openAmt: 0 },
      { t: end, viseme: 'smile', openAmt: 0 },
    ];
  }

  // Convert characters into phoneme-level tokens (collapse punctuation/spaces into crisp pauses)
  const tokens: Array<{ viseme: VisemeId; openAmt: number; weight: number }> = [];
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (/\s/.test(ch)) {
      tokens.push({ viseme: 'closed', openAmt: 0.05, weight: 0.8 });
    } else if (/[.,!?;:]/.test(ch)) {
      tokens.push({ viseme: 'smile', openAmt: 0, weight: 1.6 });
    } else if (VOWEL_AAH.test(ch)) {
      tokens.push({ viseme: 'aah', openAmt: 0.92, weight: 1.3 });
    } else if (VOWEL_OOH.test(ch)) {
      tokens.push({ viseme: 'ooh', openAmt: 0.72, weight: 1.25 });
    } else if (VOWEL_EEE.test(ch)) {
      tokens.push({ viseme: 'eee', openAmt: 0.45, weight: 1.15 });
    } else if (LABIAL_CLOSED.test(ch)) {
      tokens.push({ viseme: 'closed', openAmt: 0, weight: 0.75 });
    } else {
      tokens.push({ viseme: 'eee', openAmt: 0.25, weight: 0.65 });
    }
  }

  // Merge consecutive identical visemes so mouth motion feels crisp (not jittery!)
  const merged: typeof tokens = [];
  for (const tok of tokens) {
    const prev = merged[merged.length - 1];
    if (prev && prev.viseme === tok.viseme) {
      prev.weight += tok.weight * 0.55;
      prev.openAmt = Math.max(prev.openAmt, tok.openAmt);
    } else {
      merged.push({ ...tok });
    }
  }

  const totalW = merged.reduce((s, m) => s + m.weight, 0) || 1;
  const span = Math.max(1, end - start);
  const out: VisemeFrame[] = [];
  let acc = 0;
  for (const m of merged) {
    const t = Math.round(start + (acc / totalW) * span);
    if (out.length === 0 || out[out.length - 1].t < t) {
      out.push({ t, viseme: m.viseme, openAmt: m.openAmt });
    }
    acc += m.weight;
  }
  out.push({ t: end, viseme: 'smile', openAmt: 0 });
  return out;
}

/**
 * Converts a normalized audio RMS envelope (`values` in `[0..1]`) into live visemes!
 */
export function compileAmplitudeEnvelopeToVisemes(
  amplitudes: readonly number[],
  opts?: { startFrame?: number; endFrame?: number },
): VisemeFrame[] {
  const start = opts?.startFrame ?? 0;
  const end = opts?.endFrame ?? Math.max(1, amplitudes.length - 1);
  if (amplitudes.length === 0) return [{ t: start, viseme: 'closed', openAmt: 0 }];
  return amplitudes.map((amp, idx) => {
    const t = Math.round(start + (idx / Math.max(1, amplitudes.length - 1)) * (end - start));
    const a = Math.max(0, Math.min(1, amp));
    const viseme: VisemeId =
      a < 0.08 ? 'closed' : a < 0.28 ? 'eee' : a < 0.62 ? 'ooh' : 'aah';
    return { t, viseme, openAmt: a };
  });
}

/**
 * Bakes a compiled viseme timeline directly into the `talk` segment (`[241..360]`)
 * of a Rigged Lottie document (`Face_MouthSmile`, `Face_MouthOpen`, `Face_MouthThink`)!
 */
export function injectVisemesIntoRiggedTalk(doc: any, text: string): VisemeFrame[] {
  const frames = compileTextToVisemes(text, { startFrame: 241, endFrame: 360 });
  const patchOpacity = (layerNm: string, match: (v: VisemeId) => boolean) => {
    const layer = doc.layers?.find((l: any) => l.nm === layerNm);
    if (!layer || !layer.ks?.o || layer.ks.o.a !== 1) return;
    const before = layer.ks.o.k.filter((k: any) => k.t < 241);
    const after = layer.ks.o.k.filter((k: any) => k.t > 360);
    const mid = frames.map((vf) => ({ t: vf.t, s: [match(vf.viseme) ? 100 : 0], h: 1 }));
    layer.ks.o.k = [...before, ...mid, ...after];
  };
  patchOpacity('Face_MouthSmile', (v) => v === 'smile' || v === 'closed' || v === 'eee');
  patchOpacity('Face_MouthOpen', (v) => v === 'aah' || v === 'ooh');
  patchOpacity('Face_MouthThink', () => false);
  return frames;
}
