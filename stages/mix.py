"""Cue-driven mix. episodes/<slug>/cues.json places every sound by word time:
  {"sfx": "boom", "at": "hook:never", "offset": 0, "gain": 0.3, "args": {"d": 0.4}}
  {"sfx": "pop", "spread": {"from": "more1:More", "to": "more1:He", "n": 24}, "gain": 0.55}
  {"laugh": "Ha ha ha!", "voice": "am_fenrir", "speed": 1.25, "at": "laugh_room", "gain": 0.45}
  {"music_cut": ["stops", "final:deadliest"]}
`at` = "<line id>" (line start) | "<line id>:<word prefix>[#n]" (n-th match) | "<line id>:end" | seconds."""
import json, sys
import numpy as np, soundfile as sf
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from sfxlib import LIB, SR, music_bed


def run(ep):
    tl = json.load(open(f'{ep}/timeline.json'))
    L = {l['id']: l for l in tl}
    def at(spec, off=0.0):
        if isinstance(spec, (int, float)): return spec + off
        lid, _, word = spec.partition(':')
        l = L[lid]
        if not word: return l['start'] + off
        if word == 'end': return l['start'] + l['dur'] + off
        word, _, nth = word.partition('#')
        hits = [w for w in l['words'] if w['w'].lower().startswith(word.lower())]
        if len(hits) >= int(nth or 1): return hits[int(nth or 1) - 1]['s'] + off
        raise KeyError(f'cue word "{word}" not in line {lid}')
    total = tl[-1]['start'] + tl[-1]['dur'] + 0.6
    N = int(total * SR)
    voice, _ = sf.read(f'{ep}/voice.wav', dtype='float32')
    vox = np.zeros(N + SR, np.float32); vox[:min(len(voice), len(vox))] += voice[:len(vox)]
    fx = np.zeros_like(vox)
    def put(bus, s, t, g):
        i = int(t * SR); j = min(len(bus), i + len(s))
        if 0 <= i < len(bus): bus[i:j] += s[:j - i] * g
    cues = json.load(open(f'{ep}/cues.json'))
    cut = None
    kokoro = None
    for c in cues:
        if 'music_cut' in c:
            cut = (at(c['music_cut'][0], -0.05), at(c['music_cut'][1], -0.2)); continue
        if 'laugh' in c:
            if kokoro is None:
                from kokoro_onnx import Kokoro
                root = __file__.rsplit('/', 2)[0]
                kokoro = Kokoro(f'{root}/models/kokoro.onnx', f'{root}/models/voices.bin')
            a, _ = kokoro.create(c['laugh'], voice=c['voice'], speed=c.get('speed', 1.2), lang='en-us')
            idx = np.where(np.abs(a) > 0.01)[0]; a = a[idx[0]:idx[-1] + 200]
            put(vox, a, at(c['at'], c.get('offset', 0)), c.get('gain', 0.4)); continue
        fn = LIB[c['sfx']]
        args = dict(c.get('args', {}))
        if c.get('span_line'): args['d'] = L[c['span_line']]['dur'] + 0.4
        if 'spread' in c:
            a0, a1, n = at(c['spread']['from'], 0.15), at(c['spread']['to'], -0.1), c['spread']['n']
            for i in range(n): put(fx, fn(**args), a0 + (a1 - a0) * i / n, c.get('gain', 1))
        else:
            for r in range(c.get('repeat', 1)):
                put(fx, fn(**args), at(c['at'], c.get('offset', 0)) + r * c.get('every', 0), c.get('gain', 1))
    music = music_bed(total)[:len(vox)]
    if len(music) < len(vox): music = np.pad(music, (0, len(vox) - len(music)))
    if cut:
        music[int(cut[0] * SR):int(cut[1] * SR)] = 0; music[int(cut[1] * SR):] *= 0.8
    env = np.convolve(np.abs(vox), np.ones(3600) / 3600, 'same'); duck = 1 - 0.5 * np.clip(env / 0.05, 0, 1)
    out = (vox + music * 0.32 * duck + fx * 0.5)[:N]
    out = np.tanh(out / np.abs(out).max() * 1.6) / np.tanh(1.6) * 0.9
    # loudness target: Shorts sit around -15 LUFS. Measure, add gain, soft-limit, repeat (quiet voices fell to -18.7)
    for _ in range(3):
        sf.write(f'{ep}/audio.wav', out.astype(np.float32), SR)
        l = lufs(f'{ep}/audio.wav')
        if l is None or abs(l - TARGET_LUFS) < 0.5: break
        g = 10 ** ((TARGET_LUFS - l) / 20)
        out = np.tanh(out * g * 1.2) / np.tanh(1.2) * 0.95 if g > 1 else out * g
    return {'audio_s': round(len(out) / SR, 2), 'cues': len(cues), 'lufs': l}


TARGET_LUFS = -15.0
def lufs(path):
    import subprocess
    lo = subprocess.run(['ffmpeg', '-v', 'info', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return next((float(x.split('I:')[1].split()[0]) for x in reversed(lo.splitlines()) if 'I:' in x), None)


if __name__ == '__main__':
    print(run(sys.argv[1]))
