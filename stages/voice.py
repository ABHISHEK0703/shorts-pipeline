"""script.json -> voice.wav + timeline.json (line starts, per-word times, mouth visemes). Voices come from kb/voices.json."""
import json, re, difflib, sys
import numpy as np, soundfile as sf
from scipy.signal import resample_poly

ROOT = __file__.rsplit('/', 2)[0]


def vis(ph):
    if ph in 'mbp': return 'A'
    if ph in 'fv': return 'G'
    if ph in 'wuʊ': return 'F'
    if ph in 'oɔO': return 'E'
    if ph in 'aɑæʌAI': return 'D'
    if ph in 'eɛəɜiɪEY': return 'C'
    return 'B'


def run(ep):
    from kokoro_onnx import Kokoro
    from faster_whisper import WhisperModel
    V = json.load(open(f'{ROOT}/kb/voices.json'))
    k = Kokoro(f'{ROOT}/models/kokoro.onnx', f'{ROOT}/models/voices.bin')
    script = json.load(open(f'{ep}/script.json'))
    try: cast = json.load(open(f'{ep}/meta.json')).get('voices', {})
    except FileNotFoundError: cast = {}
    voice_of = lambda spk: V[cast.get(spk, spk)]
    SR = 24000
    chunks, t, tl = [], 0.0, []
    for i, line in enumerate(script):
        v = voice_of(line['speaker'])
        audio, SR = k.create(line['text'], voice=v['voice'], speed=v['speed'], lang='en-us')
        idx = np.where(np.abs(audio) > 0.01)[0]
        audio = audio[max(0, idx[0] - 240): idx[-1] + 480]
        tl.append({**line, 'start': t, 'dur': len(audio) / SR, '_audio': audio})
        t += len(audio) / SR
        gap = v['gap'] + (V['speaker_change_gap'] if i + 1 < len(script) and script[i + 1]['speaker'] != line['speaker'] else 0)
        chunks += [audio, np.zeros(int(gap * SR), np.float32)]
        t += gap
    sf.write(f'{ep}/voice.wav', np.concatenate(chunks), SR)
    # word timings
    m = WhisperModel('base.en', device='cpu', compute_type='int8')
    norm = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())
    unaligned = 0
    for line in tl:
        words = line['text'].split()
        a16 = resample_poly(line.pop('_audio'), 2, 3).astype(np.float32)
        segs, _ = m.transcribe(a16, word_timestamps=True, initial_prompt=line['text'])
        ww = [w for s in segs for w in s.words]
        sm = difflib.SequenceMatcher(None, [norm(w) for w in words], [norm(w.word) for w in ww])
        times = [None] * len(words)
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            if tag in ('equal', 'replace') and i2 - i1 == j2 - j1:
                for q in range(i2 - i1): times[i1 + q] = (ww[j1 + q].start, ww[j1 + q].end)
            elif tag == 'replace' and j2 > j1:
                s0, e0, n = ww[j1].start, ww[j2 - 1].end, i2 - i1
                for q in range(n): times[i1 + q] = (s0 + (e0 - s0) * q / n, s0 + (e0 - s0) * (q + 1) / n)
        for i in range(len(times)):
            if times[i] is None:
                unaligned += 1
                prev = times[i - 1][1] if i and times[i - 1] else 0.0
                nxt = next((x[0] for x in times[i + 1:] if x), line['dur'])
                times[i] = (prev, (prev + nxt) / 2 if nxt > prev else prev + 0.2)
        line['words'] = []
        for w, tt in zip(words, times):
            clean = ''.join(c for c in w if c.isalnum() or c == "'")
            ph = [c for c in k.tokenizer.phonemize(clean or 'a', 'en-us') if c.isalpha() or c in 'ɑæʌɔəɜɛɪʊ']
            line['words'].append({'w': w, 's': round(line['start'] + tt[0], 3), 'e': round(line['start'] + tt[1], 3), 'vis': [vis(c) for c in ph] or ['B']})
    json.dump(tl, open(f'{ep}/timeline.json', 'w'), indent=1)
    words = sum(len(l['words']) for l in tl)
    dur = tl[-1]['start'] + tl[-1]['dur']
    return {'duration_s': round(dur + 0.6, 2), 'words': words, 'wpm': round(words / dur * 60), 'unaligned_words': unaligned}


if __name__ == '__main__':
    print(run(sys.argv[1]))
