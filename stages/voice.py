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


norm = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())


def word_match(want, got):
    a, b = [norm(w) for w in want.split()], [norm(w) for w in got.split()]
    return difflib.SequenceMatcher(None, a, b).ratio()


class Emotive:
    """Chatterbox TTS with per-line emotion (intensity + pacing) cloned onto each character's reference voice.
    Every take is transcribed back; a take that garbles the words (match < 0.85) is re-rolled with a new seed."""
    def __init__(self, V, kokoro, whisper):
        import torch
        from chatterbox.tts import ChatterboxTTS
        torch.set_num_threads(2)
        self.torch, self.V, self.k, self.w = torch, V, kokoro, whisper
        self.m = ChatterboxTTS.from_pretrained(device='cpu')
        self.sr = self.m.sr

    def ref(self, role):
        import os
        path = f'{ROOT}/models/refvoices/{role}.wav'
        if os.path.exists(path): return path
        r = self.V['refs'][role]; os.makedirs(f'{ROOT}/models/refvoices', exist_ok=True)
        a, sr = self.k.create(r['text'], voice=r['kokoro'], speed=r['speed'], lang='en-us')
        sf.write(f'{ROOT}/models/refvoices/{role}_kokoro.wav', a, sr)
        self.torch.manual_seed(7)
        w = self.m.generate(r['text'], audio_prompt_path=f'{ROOT}/models/refvoices/{role}_kokoro.wav', exaggeration=r['bootstrap_ex'], cfg_weight=0.45)
        sf.write(path, w.squeeze(0).numpy(), self.sr)
        return path

    def say(self, text, role, emotion):
        import librosa
        E = self.V['emotions'].get(emotion or 'neutral', self.V['emotions']['neutral'])
        best, best_score = None, -1
        for attempt in range(4):
            self.torch.manual_seed(1000 + attempt * 77 + len(text))
            w = self.m.generate(text, audio_prompt_path=self.ref(role), exaggeration=E['ex'], cfg_weight=E['cfg']).squeeze(0).numpy().astype(np.float32)
            if E.get('stretch', 1.0) != 1.0: w = librosa.effects.time_stretch(w, rate=E['stretch']).astype(np.float32)
            segs, _ = self.w.transcribe(resample_poly(w, 2, 3).astype(np.float32))
            score = word_match(text, ' '.join(s.text for s in segs))
            if score > best_score: best, best_score = w, score
            if score >= 0.85: break
        return best, best_score


def run(ep):
    from kokoro_onnx import Kokoro
    from faster_whisper import WhisperModel
    V = json.load(open(f'{ROOT}/kb/voices.json'))
    k = Kokoro(f'{ROOT}/models/kokoro.onnx', f'{ROOT}/models/voices.bin')
    m = WhisperModel('base.en', device='cpu', compute_type='int8')
    script = json.load(open(f'{ep}/script.json'))
    try: meta = json.load(open(f'{ep}/meta.json'))
    except FileNotFoundError: meta = {}
    cast = meta.get('voices', {})
    engine = meta.get('engine', V.get('engine', 'kokoro'))
    voice_of = lambda spk: V[cast.get(spk, spk)]
    emo = Emotive(V, k, m) if engine == 'chatterbox' else None
    SR = 24000
    chunks, t, tl, takes = [], 0.0, [], []
    for i, line in enumerate(script):
        v = voice_of(line['speaker'])
        if emo:
            audio, score = emo.say(line['text'], cast.get(line['speaker'], line['speaker']), line.get('emotion'))
            takes.append(round(score, 2)); SR = emo.sr
        else:
            audio, SR = k.create(line['text'], voice=v['voice'], speed=v['speed'], lang='en-us')
        idx = np.where(np.abs(audio) > 0.01)[0]
        audio = audio[max(0, idx[0] - 240): idx[-1] + 480]
        tl.append({**line, 'start': t, 'dur': len(audio) / SR, '_audio': audio})
        t += len(audio) / SR
        gap = v['gap'] + (V['speaker_change_gap'] if i + 1 < len(script) and script[i + 1]['speaker'] != line['speaker'] else 0) + line.get('pause_after', 0)
        chunks += [audio, np.zeros(int(gap * SR), np.float32)]
        t += gap
    sf.write(f'{ep}/voice.wav', np.concatenate(chunks), SR)
    # word timings
    unaligned = 0
    for line in tl:
        words = line['text'].split()
        a16 = resample_poly(line.pop('_audio'), 2, 3).astype(np.float32)   # 24k -> 16k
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
    # Ricks Clips pace (~195 wpm): emotive takes run slow, so speed the finished track up (pitch kept) toward target_wpm
    words_n = sum(len(l['words']) for l in tl); raw = tl[-1]['start'] + tl[-1]['dur']
    tempo = min(V.get('max_tempo', 1.12), max(1.0, V.get('target_wpm', 195) / (words_n / raw * 60))) if engine == 'chatterbox' else 1.0
    if tempo > 1.005:
        import subprocess, shutil
        shutil.copy(f'{ep}/voice.wav', f'{ep}/voice_raw.wav')
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{ep}/voice_raw.wav', '-af', f'atempo={tempo:.4f}', '-ar', str(SR), f'{ep}/voice.wav'], check=True)
        for line in tl:
            line['start'] = round(line['start'] / tempo, 4); line['dur'] = round(line['dur'] / tempo, 4)
            for w in line['words']: w['s'] = round(w['s'] / tempo, 3); w['e'] = round(w['e'] / tempo, 3)
    json.dump(tl, open(f'{ep}/timeline.json', 'w'), indent=1)
    words = sum(len(l['words']) for l in tl)
    dur = tl[-1]['start'] + tl[-1]['dur']
    return {'duration_s': round(dur + 0.6, 2), 'words': words, 'wpm': round(words / dur * 60), 'unaligned_words': unaligned, 'engine': engine, 'take_match': takes}


if __name__ == '__main__':
    print(run(sys.argv[1]))
