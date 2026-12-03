import TL from './timeline.json';

export const FPS = 30;
export type Word = {w: string; s: number; e: number; vis: string[]};
export type Line = {id: string; speaker: string; text: string; start: number; dur: number; words: Word[]};
export const LINES = TL as unknown as Line[];
export const TOTAL = LINES[LINES.length - 1].start + LINES[LINES.length - 1].dur + 0.6;
export const DURATION = Math.ceil(TOTAL * FPS);

export const line = (id: string) => {
  const l = LINES.find((x) => x.id === id);
  if (!l) throw new Error('no line ' + id);
  return l;
};
/** start of the first (or n-th, "word#2") word in line `id` that starts with `starts` */
export const wordT = (id: string, starts: string) => {
  const [pre, nth] = starts.split('#');
  const hits = line(id).words.filter((x) => x.w.toLowerCase().startsWith(pre.toLowerCase()));
  const w = hits[Number(nth ?? 1) - 1];
  if (!w) throw new Error('no word ' + starts + ' in ' + id);
  return w.s;
};

/** Mouth shape for a speaker at time t: 'X' closed, A mbp, B small, C eh, D wide, E oh, F oo, G f/v */
export const mouthAt = (speaker: string, t: number): string => {
  for (const l of LINES) {
    if (l.speaker !== speaker) continue;
    if (t < l.start - 0.02 || t > l.start + l.dur + 0.05) continue;
    for (const w of l.words) {
      if (t >= w.s && t < w.e) {
        const u = (t - w.s) / Math.max(0.01, w.e - w.s);
        const v = w.vis[Math.min(w.vis.length - 1, Math.floor(u * w.vis.length))];
        return v;
      }
    }
    return 'X';
  }
  return 'X';
};

export const speaking = (speaker: string, t: number) =>
  LINES.some((l) => l.speaker === speaker && t >= l.start && t <= l.start + l.dur);

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (t: number) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
export const easeIO = (t: number) => {
  t = clamp(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------------------------------------------------------------- captions (1-3 words, keep punctuation)
export type Cap = {s: number; e: number; text: string};
export const CAPS: Cap[] = (() => {
  const words = LINES.flatMap((l) => l.words);
  const chunks: Word[][] = [];
  let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const nxt = words[i + 1];
    const punct = /[.,?!]$/.test(w.w);
    const chars = cur.map((c) => c.w).join(' ').length;
    if (!nxt || punct || cur.length >= 3 || chars >= 11 || nxt.s - w.e > 0.22 || (cur.length >= 2 && nxt.w.length > 6)) {
      chunks.push(cur);
      cur = [];
    }
  });
  return chunks.map((c, i) => {
    const s = c[0].s;
    const nx = chunks[i + 1];
    const e = Math.min(nx ? nx[0].s : c[c.length - 1].e + 0.4, c[c.length - 1].e + 0.5);
    return {s, e, text: c.map((w) => w.w).join(' ')};
  });
})();

export const blinkAt = (t: number, seed: number) => ((t + seed * 1.37) % 3.9) < 0.11;
