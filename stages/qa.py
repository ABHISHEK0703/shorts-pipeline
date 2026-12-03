"""Measure the finished video and the timeline, score every auto check in kb/checks.json, write qa.json + contact sheets.
Also exposes detect() used by the fix pass (glitch threshold comes from the kb, so the retro can tune it)."""
import json, os, subprocess, sys
import numpy as np

ROOT = __file__.rsplit('/', 2)[0]


def frames(src, w=54, h=96):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', f'scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3).astype(np.float32)


def detect(src, threshold=None, offset=0):
    threshold = threshold or json.load(open(f'{ROOT}/kb/checks.json'))['glitch_threshold']
    fr = frames(src); n = len(fr); bad = []
    for i in range(n):
        a, b = max(0, i - 4), min(n, i + 5)
        if np.abs(fr[i] - np.median(fr[a:b], axis=0)).mean() > threshold: bad.append(i + offset)
    return bad, n


def broken(src, W=108, H=192):
    """Strict test for QA: a frame far from BOTH neighbours while the frames around it agree, and not explained by a
    camera shift. Catches render garbage and strobe-like camera jumps; ignores fast but continuous motion."""
    fr = frames(src, W, H); n = len(fr); bad = []
    D = lambda a, b: np.abs(fr[a] - fr[b]).mean()
    def aligned(i, j):
        best = 1e9
        for dy in range(-6, 7):
            for dx in range(-4, 5):
                a = fr[i][max(0, dy):H + min(0, dy), max(0, dx):W + min(0, dx)]
                b = fr[j][max(0, -dy):H + min(0, -dy), max(0, -dx):W + min(0, -dx)]
                best = min(best, np.abs(a - b).mean())
        return best
    for i in range(1, n - 1):
        for k in (1, 2):
            if i - k < 0 or i + k >= n: continue
            l, r = D(i, i - 1), D(i, i + 1)
            if min(l, r) > 14 and D(i - k, i + k) < 0.45 * min(l, r):
                if aligned(i, i - 1) > 8: bad.append(i)
                break
    return bad


def measure(ep, video):
    tl = json.load(open(f'{ep}/timeline.json'))
    fr = frames(video, 108, 192)
    luma = fr.mean(axis=(1, 2, 3))
    diff = np.r_[0, np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2, 3))]
    frozen, run = 0, 0
    for d in diff[1:]:
        run = run + 1 if d < 0.15 else 0
        if run == 12: frozen += 1
    bad = broken(video)
    lo = subprocess.run(['ffmpeg', '-v', 'info', '-i', video, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    lufs = next((float(l.split('I:')[1].split()[0]) for l in reversed(lo.splitlines()) if 'I:' in l), None)
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video], capture_output=True, text=True).stdout or 0)
    words = sum(len(l['words']) for l in tl)
    speech = tl[-1]['start'] + tl[-1]['dur']
    mock = [l['start'] for l in tl if l['speaker'] == 'mocker']
    return {
        'duration_s': round(dur, 2), 'wpm': round(words / speech * 60), 'words': words,
        'mocker_first_s': round(mock[0], 2) if mock else None,
        'first_word_s': tl[0]['words'][0]['s'],
        'glitch_frames': len(bad), 'glitch_list': bad,
        'black_white_frames': int(((luma < 12) | (luma > 245)).sum()),
        'frozen_runs': frozen, 'last_frame_luma': round(float(luma[-1]), 1), 'lufs': lufs, 'frames': len(fr),
    }


def score(m):
    checks = json.load(open(f'{ROOT}/kb/checks.json'))
    out = []
    for c in checks['auto']:
        v = m.get(c['metric'])
        if v is None: ok = None
        elif c['op'] == 'between': ok = c['value'][0] <= v <= c['value'][1]
        elif c['op'] == '<=': ok = v <= c['value']
        elif c['op'] == '>=': ok = v >= c['value']
        else: ok = v == c['value']
        out.append({'id': c['id'], 'value': v, 'ok': ok, 'why': c['why']})
    return out, checks['manual']


def sheets(video, outdir):
    from PIL import Image, ImageDraw
    os.makedirs(outdir, exist_ok=True)
    big = subprocess.run(['ffmpeg', '-v', 'error', '-i', video, '-vf', 'fps=3,scale=180:320', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    th = np.frombuffer(big, np.uint8).reshape(-1, 320, 180, 3)
    for s in range(0, len(th), 30):
        S = Image.new('RGB', (1800, 1020), 'white'); d = ImageDraw.Draw(S)
        for j, im in enumerate(th[s:s + 30]):
            x, y = (j % 10) * 180, (j // 10) * 340
            S.paste(Image.fromarray(im), (x, y + 20)); d.text((x + 4, y + 4), f'{(s + j) / 3:.1f}s', fill='black')
        S.save(f'{outdir}/sheet_{s // 30:02d}.png')


def run(ep, video):
    m = measure(ep, video)
    auto, manual = score(m)
    sheets(video, f'{ep}/qa_sheets')
    rep = {'video': video, 'metrics': {k: v for k, v in m.items() if k != 'glitch_list'}, 'auto': auto,
           'manual': [{'id': x['id'], 'text': x['text'], 'ok': None} for x in manual]}
    json.dump(rep, open(f'{ep}/qa.json', 'w'), indent=1)
    fails = [a['id'] for a in auto if a['ok'] is False]
    return {'auto_failed': fails, 'manual_to_confirm': len(manual), **{k: m[k] for k in ('duration_s', 'wpm', 'glitch_frames', 'lufs')}}


if __name__ == '__main__':
    print(run(sys.argv[1], sys.argv[2]))
