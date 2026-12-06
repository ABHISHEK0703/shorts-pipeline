"""Tighten narration pacing like Ricks Clips (near-continuous delivery): shrink silences between lines and long
pauses inside lines, only where the audio is actually quiet, then shift every word/line time to match.
usage: python3 stages/tighten.py episodes/<slug>"""
import json, sys, numpy as np, soundfile as sf

def run(ep, same=0.16, change=0.26, inner=0.32):
    y, sr = sf.read(f'{ep}/voice.wav'); y = y.astype(np.float32)
    L = json.load(open(f'{ep}/timeline.json')); S = {l['id']: l for l in json.load(open(f'{ep}/script.json'))}
    hop = int(0.01 * sr); env = np.sqrt(np.convolve(y ** 2, np.ones(2 * hop) / (2 * hop), 'same'))
    quiet = env < 0.012
    cand = []  # (a, b, keep)
    for i, l in enumerate(L):
        ws = l['words']
        for a, b in zip(ws, ws[1:]):
            if b['s'] - a['e'] > inner: cand.append((a['e'], b['s'], inner))
        if i + 1 < len(L):
            keep = (change if L[i + 1]['speaker'] != l['speaker'] else same) + S.get(l['id'], {}).get('pause_after', 0)
            cand.append((ws[-1]['e'], L[i + 1]['words'][0]['s'], keep))
    cuts = []
    for a, b, keep in cand:
        ia, ib = int(a * sr), int(b * sr)
        q = quiet[ia:ib]
        if len(q) == 0: continue
        # longest quiet run inside the gap
        best, cur, bs, s0 = 0, 0, 0, 0
        for k, v in enumerate(q):
            if v: cur += 1; s0 = k - cur + 1 if cur == 1 else s0
            else: cur = 0
            if cur > best: best, bs = cur, s0
        rem = best - int(keep * sr) - int(0.02 * sr)
        if rem > int(0.03 * sr):
            st = ia + bs + (best - rem) // 2
            cuts.append((st, st + rem))
    cuts.sort()
    out, last, fade = [], 0, int(0.008 * sr)
    for st, en in cuts:
        seg = y[last:st].copy()
        if len(seg) > fade: seg[-fade:] *= np.linspace(1, 0, fade)
        out.append(seg); last = en
        nxt = y[last:last + fade].copy()
    out.append(y[last:])
    for k in range(1, len(out)):
        if len(out[k]) > fade: out[k][:fade] *= np.linspace(0, 1, fade)
    y2 = np.concatenate(out)
    starts = np.array([c[0] / sr for c in cuts]); lens = np.array([(c[1] - c[0]) / sr for c in cuts])
    def m(t):
        r = 0.0
        for s, ln in zip(starts, lens):
            if t >= s + ln: r += ln
            elif t > s: r += t - s
        return round(t - r, 3)
    for l in L:
        e0 = l['start'] + l['dur']
        l['start'] = m(l['start']); l['dur'] = round(m(e0) - l['start'], 4)
        for w in l['words']: w['s'] = m(w['s']); w['e'] = m(w['e'])
    sf.write(f'{ep}/voice.wav', y2, sr)
    json.dump(L, open(f'{ep}/timeline.json', 'w'))
    print(json.dumps({'before_s': round(len(y) / sr, 2), 'after_s': round(len(y2) / sr, 2), 'cuts': len(cuts)}))

if __name__ == '__main__':
    run(sys.argv[1])
