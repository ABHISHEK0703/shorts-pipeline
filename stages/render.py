"""Render + fix pass. Points the studio at the episode, renders silent video, finds broken frames, re-renders them in
parallel browsers, splices them in, muxes the audio. Records timing so the kb can learn render speed and glitch rate."""
import glob, json, os, re, shutil, subprocess, sys, time
import numpy as np

ROOT = __file__.rsplit('/', 2)[0]
STUDIO = f'{ROOT}/studio'
CHROME = ['--browser-executable=/usr/bin/google-chrome', '--gl=swiftshader']
sys.path.insert(0, f'{ROOT}/stages')
from qa import detect


def activate(ep):
    slug = os.path.basename(ep.rstrip('/'))
    if not os.path.exists(f'{STUDIO}/src/episodes/{slug}/Video.tsx'):
        raise SystemExit(f'missing studio/src/episodes/{slug}/Video.tsx (copy the template episode and stage your shots)')
    shutil.copy(f'{ep}/timeline.json', f'{STUDIO}/src/timeline.json')
    open(f'{STUDIO}/src/active.ts', 'w').write(f"export {{Video}} from './episodes/{slug}/Video';\n")
    shutil.copy(f'{ep}/audio.wav', f'{STUDIO}/public/audio.wav')
    return slug


def stills(ep, frames):
    activate(ep)
    os.makedirs(f'{ep}/stills', exist_ok=True)
    subprocess.run(['node', 'render/stills.mjs', ','.join(map(str, frames)), f'{os.path.abspath(ep)}/stills/v_'], cwd=STUDIO, check=True)


def render_range(ep, out, frames=None):
    cmd = ['npx', 'remotion', 'render', 'src/index.ts', 'Video', out, '--props={"noAudio":true}', *CHROME, '--concurrency=2', '--crf=17', '--x264-preset=veryfast', '--log=error']
    if frames: cmd.append(f'--frames={frames[0]}-{frames[1]}')
    subprocess.run(cmd, cwd=STUDIO, check=True)


def fix_frames(ep, bad, fixdir):
    os.makedirs(fixdir, exist_ok=True)
    json.dump({'single': bad}, open(f'{ep}/redo.json', 'w'))
    env = {**os.environ, 'REDO': os.path.abspath(f'{ep}/redo.json'), 'FIXDIR': os.path.abspath(fixdir)}
    ps = [subprocess.Popen(['node', 'render/fixstills.mjs', str(i), '2'], cwd=STUDIO, env=env) for i in range(2)]
    for p in ps: p.wait()


def splice(base, repl, out, W=1080, H=1920):
    from PIL import Image
    dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', base, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-',
                            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    n = 0
    while True:
        b = dec.stdout.read(W * H * 3)
        if len(b) < W * H * 3: break
        if n in repl: b = np.asarray(Image.open(repl[n]).convert('RGB').resize((W, H))).tobytes()
        enc.stdin.write(b); n += 1
    enc.stdin.close(); enc.wait()
    return n


def run(ep, frames=None, base=None):
    """Full render (frames=None) or a partial re-render of [a, b] spliced into `base` (the last clean silent video)."""
    slug = activate(ep)
    t0 = time.time()
    raw = os.path.abspath(f'{ep}/raw.mp4' if not frames else f'{ep}/part.mp4')
    render_range(ep, raw, frames)
    t_render = time.time() - t0
    off = frames[0] if frames else 0
    bad, n = detect(raw, offset=off)
    t1 = time.time()
    fixdir = f'{ep}/fix'
    shutil.rmtree(fixdir, ignore_errors=True)
    fix_frames(ep, bad, fixdir)
    t_fix = time.time() - t1
    repl = {int(re.findall(r'f_(\d+)', f)[0]): f for f in glob.glob(f'{fixdir}/f_*.png')}
    silent = os.path.abspath(f'{ep}/silent.mp4')
    if frames:
        # unpack the partial render into frame files, then splice into the base
        tmp = f'{ep}/partframes'; shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
        subprocess.run(['ffmpeg', '-v', 'error', '-i', raw, '-start_number', str(off), f'{tmp}/p_%04d.png'], check=True)
        part = {int(re.findall(r'p_(\d+)', f)[0]): f for f in glob.glob(f'{tmp}/p_*.png')}
        part.update(repl)
        splice(base or silent, part, silent + '.tmp.mp4'); os.replace(silent + '.tmp.mp4', silent)
    else:
        splice(raw, repl, silent)
    final = f'{ep}/{slug}.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', silent, '-i', f'{ep}/audio.wav', '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
                    '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', final], check=True)
    stats = {'frames_rendered': n, 'render_sec_per_frame': round(t_render / max(1, n), 2), 'glitch_rate': round(len(bad) / max(1, n), 3),
             'fixpass_sec_per_frame': round(t_fix / max(1, len(bad)), 2), 'partial': bool(frames)}
    json.dump(stats, open(f'{ep}/render_stats.json', 'w'), indent=1)
    return {'video': final, **stats}


if __name__ == '__main__':
    print(run(sys.argv[1]))
