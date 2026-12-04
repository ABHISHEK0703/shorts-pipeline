"""Synthesised sound library. Every function returns float32 mono at SR. Add new sounds here; name them in cues.json."""
import math
import numpy as np

SR = 24000
rng = np.random.default_rng(3)
T = lambda d: np.arange(int(d * SR)) / SR
f32 = lambda x: np.asarray(x, np.float32)


def whoosh(d=0.42, up=True):
    tt = T(d); x = rng.standard_normal(len(tt)).astype(np.float32); y = 0.0; out = np.zeros_like(x)
    for i in range(len(x)):
        a = 0.02 + 0.3 * math.sin(math.pi * tt[i] / d) * (tt[i] / d if up else 1 - tt[i] / d + 0.3); y += a * (x[i] - y); out[i] = y
    return out * np.sin(np.pi * tt / d) * 1.1
def boom(d=0.9):
    tt = T(d); f = 70 * np.exp(-tt * 3) + 38
    return f32(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 4.5) * 0.9 + rng.standard_normal(len(tt)) * np.exp(-tt * 40) * 0.25)
def pop():
    tt = T(0.09); return f32(np.sin(2 * np.pi * np.cumsum(950 - 5200 * tt) / SR) * np.exp(-tt * 42) * 0.4)
def tick():
    tt = T(0.05); return f32(rng.standard_normal(len(tt)) * np.exp(-tt * 120) * 0.35)
def clank():
    tt = T(0.45); return f32(sum(np.sin(2 * np.pi * f * tt) for f in (290, 517, 803, 1250, 1710)) / 5 * np.exp(-tt * 11) * 0.55)
def ding():
    tt = T(1.4); return f32((np.sin(2 * np.pi * 1320 * tt) + 0.5 * np.sin(2 * np.pi * 1980 * tt) + 0.2 * np.sin(2 * np.pi * 2640 * tt)) * np.exp(-tt * 3.5) * 0.24)
def thud():
    tt = T(0.35); return f32(np.sin(2 * np.pi * (95 - 140 * tt) * tt) * np.exp(-tt * 16) * 0.9)
def scratch():
    tt = T(0.42); f = 900 + 700 * np.sin(2 * np.pi * 7 * tt)
    s = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.25 + rng.standard_normal(len(tt)) * 0.25
    return f32(np.convolve(s, np.ones(6) / 6, 'same') * np.exp(-tt * 3) * 0.6)
def boing():
    tt = T(0.5); f = 220 + 140 * np.sin(2 * np.pi * 9 * tt) * np.exp(-tt * 5)
    return f32(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 5) * 0.45)
def riser(d=1.0):
    tt = T(d); f = 200 + 900 * (tt / d) ** 2
    return f32((np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.3 + rng.standard_normal(len(tt)) * 0.15 * (tt / d)) * (tt / d) ** 1.5 * 0.5)
def drone(d=4.0):
    tt = T(d); s = 0.5 * np.sin(2 * np.pi * 82 * tt) * (0.7 + 0.3 * np.sin(2 * np.pi * 21 * tt)) + 0.3 * np.sin(2 * np.pi * 123 * tt) + 0.1 * rng.standard_normal(len(tt))
    return f32(s * np.minimum(1, np.minimum(tt / 0.4, (d - tt) / 0.4)) * 0.2)
def sputter(d=4.0):
    base = drone(d); env = (np.sin(2 * np.pi * 3.3 * T(d)) > -0.3).astype(np.float32)
    return f32(base * np.convolve(env, np.ones(400) / 400, 'same'))
def flak():
    tt = T(0.5); b = rng.standard_normal(len(tt)) * np.exp(-tt * 10); return f32(np.convolve(b, np.ones(50) / 50, 'same') * 0.9)
def chime_q():
    tt = T(0.9); return f32((np.sin(2 * np.pi * 784 * tt) * (tt < 0.3) + np.sin(2 * np.pi * 988 * tt) * (tt >= 0.3)) * np.exp(-(tt % 0.3) * 6) * 0.18)
def heartbeat():
    out = np.zeros(int(0.9 * SR), np.float32)
    for o in (0.0, 0.22):
        tt = T(0.18); s = f32(np.sin(2 * np.pi * 55 * tt) * np.exp(-tt * 25) * 0.8); i = int(o * SR); out[i:i + len(s)] += s
    return out
def whistle_down(d=0.9):
    tt = T(d); f = 1400 * (1 - 0.7 * tt / d)
    return f32(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, tt * 20) * np.exp(-tt * 1.2) * 0.25)
def squeak():
    tt = T(0.18); f = 2200 + 600 * np.sin(2 * np.pi * 18 * tt)
    return f32(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 14) * 0.18 + rng.standard_normal(len(tt)) * 0.03 * np.exp(-tt * 20))
def stamp():
    return thud()[: int(0.12 * SR)] * 0.7
def sparkle():
    out = np.zeros(int(0.8 * SR), np.float32)
    for k, f in enumerate([2093, 2637, 3136, 4186]):
        tt = T(0.5); s = f32(np.sin(2 * np.pi * f * tt) * np.exp(-tt * 9) * 0.12); i = int(k * 0.06 * SR); out[i:i + len(s)] += s
    return out
def stab(notes=(48, 55, 60), d=0.5):
    tt = T(d); s = sum(np.sign(np.sin(2 * np.pi * (440 * 2 ** ((n - 69) / 12)) * tt)) for n in notes) / len(notes)
    return f32(np.convolve(s, np.ones(30) / 30, 'same') * np.exp(-tt * 5) * 0.22)
def dun():
    return stab((43, 50), 0.6)
def knock():
    tt = T(0.12); return f32(np.sin(2 * np.pi * 180 * tt) * np.exp(-tt * 45) * 0.7 + rng.standard_normal(len(tt)) * np.exp(-tt * 90) * 0.2)
def clocktick():
    out = np.zeros(int(0.9 * SR), np.float32)
    for k in range(4):
        tt = T(0.04); s = f32(rng.standard_normal(len(tt)) * np.exp(-tt * 150) * 0.4); i = int(k * 0.2 * SR); out[i:i + len(s)] += s
    return out
def pfft():
    tt = T(0.25); return f32(np.convolve(rng.standard_normal(len(tt)), np.ones(8) / 8, 'same') * np.exp(-tt * 12) * 0.35)
def creak():
    tt = T(0.5); f = 140 + 40 * np.sin(2 * np.pi * 3 * tt)
    return f32(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-tt * 4) * 0.08)
def beep():
    return f32(np.sin(2 * np.pi * 1000 * T(0.12)) * 0.08)

def _lp(x, a):
    from scipy.signal import lfilter
    return f32(lfilter([a], [1, a - 1], x))
def hiss(d=1.0):
    """steam hiss: high-passed noise with a soft swell"""
    tt = T(d); n = rng.standard_normal(len(tt)).astype(np.float32); hp = n - _lp(n, 0.25)
    return f32(hp * np.minimum(1, tt / 0.06) * np.minimum(1, (d - tt) / 0.15) * 0.22)
def cooker_whistle(d=1.6):
    """pressure-cooker whistle: shrill rising tone with flutter, riding on steam"""
    tt = T(d); f = 2350 + 600 * np.minimum(1, tt / 0.35) + 60 * np.sin(2 * np.pi * 23 * tt)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(2 * np.pi * np.cumsum(2 * f) / SR)
    env = np.minimum(1, tt / 0.12) * np.minimum(1, (d - tt) / 0.2)
    return f32(tone * env * 0.16 + hiss(d) * 0.8)
def rattle(d=0.7):
    """lid rattling on a pressurised pot"""
    out = np.zeros(int(d * SR), np.float32); k = 0
    while k * 0.055 < d - 0.06:
        i = int(k * 0.055 * SR); c = clank()[: int(0.06 * SR)] * (0.6 + 0.4 * rng.random()); out[i:i + len(c)] += c[: len(out) - i]; k += 1
    return out * 0.8
def burst():
    """steam blowing out sideways: boom + loud hiss"""
    h = hiss(1.1) * 2.2; b = boom(0.6); h[: len(b)] += b * 0.6; return f32(h)
def slap():
    """sticker slapped on"""
    tt = T(0.12); return f32(rng.standard_normal(len(tt)) * np.exp(-tt * 60) * 0.7 + np.sin(2 * np.pi * 180 * tt) * np.exp(-tt * 40) * 0.5)

def ffwd(d=3.0):
    """tape fast-forward: warbling high whirr with chipmunk chatter blips"""
    tt = T(d); f = 900 + 260 * np.sin(2 * np.pi * 7 * tt) + 120 * np.sin(2 * np.pi * 31 * tt)
    w = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.08 + rng.standard_normal(len(tt)).astype(np.float32) * 0.03
    blip = np.zeros(len(tt), np.float32)
    for k in range(int(d * 9)):
        i = int((k / 9 + 0.03 * rng.random()) * SR); n = int(0.05 * SR); seg = T(0.05)
        blip[i:i + n] += (np.sin(2 * np.pi * (1500 + 900 * rng.random()) * seg) * np.exp(-seg * 50) * 0.12)[: len(blip) - i]
    env = np.minimum(1, tt / 0.15) * np.minimum(1, (d - tt) / 0.2)
    return f32((w + blip) * env)


LIB = {k: v for k, v in globals().items() if callable(v) and not k.startswith('_') and k not in ('T', 'f32', '_lp')}


def music_bed(total, bpm=118):
    beat = 60 / bpm
    chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]
    mf = lambda m: 440 * 2 ** ((m - 69) / 12)
    def pluck(f, d, a):
        tt = T(d); env = np.exp(-tt * 7) * np.minimum(1, tt * 400)
        return f32((np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(4 * np.pi * f * tt) + 0.12 * np.sin(6 * np.pi * f * tt)) * env * a)
    out = np.zeros(int((total + 2) * SR), np.float32)
    def put(s, t):
        i = int(t * SR); j = min(len(out), i + len(s)); out[i:j] += s[:j - i]
    tm, k, pat = 0.0, 0, [0, 2, 1, 2, 0, 2, 1, 2]
    while tm < total:
        ch = chords[(k // 8) % 4]
        put(pluck(mf(ch[pat[k % 8] % 3] + (12 if k % 8 in (3, 7) else 0)), 0.6, 0.22), tm)
        if k % 4 == 0: put(pluck(mf(ch[0] - 24), 1.2, 0.38), tm)
        if k % 2 == 1: put(f32(rng.standard_normal(int(0.05 * SR)) * np.exp(-np.arange(int(0.05 * SR)) / SR * 80) * 0.05), tm)
        tm += beat / 2; k += 1
    return out
