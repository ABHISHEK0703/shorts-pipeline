"""Bake the procedural PBR surfaces to PNG (albedo + normal) once, so renders load images instead of
computing noise in the browser (that blocked the page and timed out full renders).
Usage: python3 stages/bake_textures.py  -> studio/public/tex/<name>_{albedo,normal}.png (2048 px, tileable)"""
import numpy as np, os
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '..', 'studio', 'public', 'tex')
N = 2048
rng = np.random.default_rng(7)

def vnoise(n, cells, seed):
    r = np.random.default_rng(seed).random((cells, cells))
    x = np.arange(n) * cells / n
    i0 = np.floor(x).astype(int); t = x - i0; t = t * t * (3 - 2 * t); i1 = (i0 + 1) % cells
    a = r[i0][:, i0]; b = r[i0][:, i1]; c = r[i1][:, i0]; d = r[i1][:, i1]
    tx = t[None, :]; ty = t[:, None]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
def fbm(n, cells, octs, seed):
    o = np.zeros((n, n)); amp = 1; tot = 0
    for k in range(octs):
        o += vnoise(n, cells * 2 ** k, seed + k * 13) * amp; tot += amp; amp *= 0.5
    return o / tot
def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255
def normal(h, s):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    nz = np.ones_like(h); l = np.sqrt(dx * dx + dy * dy + 1)
    return np.stack([(-dx / l) * 0.5 + 0.5, (-dy / l) * 0.5 + 0.5, (nz / l) * 0.5 + 0.5], -1)
def save(name, col, nrm):
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{name}_albedo.png')
    Image.fromarray((np.clip(nrm, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{name}_normal.png')
    print('baked', name)

def strata():
    bands = [hexc(c) for c in ['#e0662e', '#c8442a', '#f08a3c', '#f2b04e', '#d95a2c', '#b8382a', '#f59c48']]
    n = fbm(N, 4, 4, 41); fine = fbm(N, 128, 3, 43); streak = fbm(N, 8, 3, 47)
    y = np.arange(N)[:, None] + n * 90; bw = N / 14
    b = np.floor(y / bw).astype(int); f = (y / bw) % 1
    x = np.arange(N)[None, :]
    vs = np.sin(x * 0.06 + streak * 14) * 0.5 + 0.5
    B = np.stack(bands); ca = B[b % 7]; cb = B[(b + 1) % 7]
    k = np.clip((f - 0.7) / 0.3, 0, 1)[..., None]
    col = (ca * (1 - k) + cb * k) * (0.92 + fine * 0.07 + vs * 0.05)[..., None]
    h = vs * 0.35 + fine * 0.3 + np.where(f > 0.93, -0.4, 0)
    save('strata', col, normal(h, 3))

def sand():
    a, b = hexc('#c25a2c'), hexc('#933c20')
    n = fbm(N, 6, 5, 21); fine = fbm(N, 400, 2, 23)
    col = a * (1 - (n * 0.8 + fine * 0.3))[..., None] + b * (n * 0.8 + fine * 0.3)[..., None]
    grain = rng.random((N, N)); col *= (0.9 + fine * 0.15 + (grain - 0.5) * 0.08)[..., None]
    h = n * 0.5 + fine * 0.6 + grain * 0.15
    save('sand', col, normal(h, 2.5))

def wood():
    a, b = hexc('#6e4c38'), hexc('#3a271e')
    n = fbm(N, 6, 4, 3); fine = fbm(N, 256, 2, 9)
    y = np.arange(N)[:, None]
    grain = 0.5 + 0.5 * np.sin((y * 0.045 + n * 6) * 3.0)   # grain runs along x = along the sleeper
    t = np.clip(grain * 0.55 + fine * 0.3, 0, 1)[..., None]
    cracks = (fbm(N, 64, 2, 77) > 0.78).astype(float)
    col = (a * (1 - t) + b * t) * (1 - cracks * 0.35)[..., None]
    save('wood', col, normal(grain * 0.4 + fine * 0.4 - cracks * 0.6, 3))

def ballast():
    col = np.zeros((N, N, 3)) + hexc('#5e3426'); h = np.zeros((N, N))
    yy, xx = np.mgrid[0:N, 0:N]
    for k in range(52000):
        x, y = rng.integers(0, N, 2); r = rng.uniform(5, 16)
        v = rng.uniform(0.32, 0.72); warm = rng.random() > 0.35
        c = np.array([v + 0.2, v - 0.04, v - 0.15]) if warm else np.array([v, v - 0.07, v - 0.1])
        x0, x1, y0, y1 = int(x - r), int(x + r) + 1, int(y - r), int(y + r) + 1
        sx = np.arange(x0, x1) % N; sy = np.arange(y0, y1) % N
        dx = (np.arange(x0, x1) - x)[None, :]; dy = (np.arange(y0, y1) - y)[:, None]
        d = 1 - (dx * dx + dy * dy * 1.4) / (r * r); m = d > 0
        hh = np.sqrt(np.clip(d, 0, 1))
        sub = h[np.ix_(sy, sx)]; top = m & (hh > sub)
        sub[top] = hh[top]; h[np.ix_(sy, sx)] = sub
        cs = col[np.ix_(sy, sx)]; cs[top] = np.clip(c * (0.75 + 0.35 * hh[top][:, None]), 0, 1); col[np.ix_(sy, sx)] = cs
    save('ballast', col, normal(h, 6))

if __name__ == '__main__':
    for f in (strata, sand, wood, ballast): f()
