#!/usr/bin/env python3
"""Ricks-style Shorts pipeline. Every video makes the next one better: see kb/ and `retro`.

  python pipeline.py setup                          install deps, fetch voice models, link node_modules
  python pipeline.py new <slug> "<title>"           scaffold an episode from the template (+ studio episode folder)
  python pipeline.py preflight <slug>               print kb/PREFLIGHT.md (hard rules, eye checks, estimates)
  python pipeline.py lint <slug>                    check script.json against kb/script_rules.json
  python pipeline.py voice <slug>                   voice.wav + timeline.json (word times, mouth shapes)
  python pipeline.py mix <slug>                     audio.wav from cues.json
  python pipeline.py stills <slug> 0,120,600        preview frames -> episodes/<slug>/stills/
  python pipeline.py render <slug> [a-b]            full render, or re-render frames a-b into the last clean video
  python pipeline.py qa <slug>                      auto checks + contact sheets -> qa.json
  python pipeline.py check <slug> <check-id> pass|fail ["note"]       record an eye check
  python pipeline.py feedback <slug> "area | symptom | cause | fix | eye check"   log a creator correction
  python pipeline.py perf <slug> views=12000 avg_view_pct=81 retained_3s_pct=74   add performance numbers later
  python pipeline.py retro <slug>                   learn: update kb from qa, feedback, render stats, perf
  python pipeline.py run <slug>                     preflight -> lint -> voice -> mix -> render -> qa
"""
import json, os, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, f'{ROOT}/stages')
EP = lambda slug: f'{ROOT}/episodes/{slug}'


def say(x):
    print(json.dumps(x, indent=1) if isinstance(x, (dict, list)) else x, flush=True)


def setup():
    subprocess.run([sys.executable, '-m', 'pip', 'install', '--break-system-packages', '-q', 'kokoro-onnx', 'soundfile', 'faster-whisper', 'scipy', 'pillow', 'numpy'], check=True)
    os.makedirs(f'{ROOT}/models', exist_ok=True)
    base = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0'
    for src, dst in (('kokoro-v1.0.onnx', 'kokoro.onnx'), ('voices-v1.0.bin', 'voices.bin')):
        if not os.path.exists(f'{ROOT}/models/{dst}'):
            subprocess.run(['curl', '-sL', '-o', f'{ROOT}/models/{dst}', f'{base}/{src}'], check=True)
    if not os.path.exists(f'{ROOT}/studio/node_modules'):
        subprocess.run(['npm', 'install', '--no-audit', '--no-fund'], cwd=f'{ROOT}/studio', check=True)
    say('setup done')


def new(slug, title):
    ep = EP(slug)
    os.makedirs(ep, exist_ok=False)
    tpl = f'{ROOT}/episodes/_template'
    for f in os.listdir(tpl): shutil.copy(f'{tpl}/{f}', ep)
    json.dump({'title': title, 'hook_style': '', 'dramatized': []}, open(f'{ep}/meta.json', 'w'), indent=1)
    sdir = f'{ROOT}/studio/src/episodes/{slug}'
    shutil.copytree(f'{ROOT}/studio/src/episodes/wald-armor', sdir)
    say(f'created {ep} and {sdir}. Next: read kb/PREFLIGHT.md, write script.json + cues.json, restage Video.tsx for this story.')


def feedback(slug, text):
    parts = [p.strip() for p in text.split('|')] + [''] * 5
    row = {'area': parts[0], 'symptom': parts[1], 'cause': parts[2], 'fix': parts[3], 'check': parts[4] or None, 'source': 'creator feedback'}
    with open(f'{EP(slug)}/feedback.jsonl', 'a') as f: f.write(json.dumps(row) + '\n')
    say({'logged': row})


def check(slug, cid, verdict, note=''):
    q = json.load(open(f'{EP(slug)}/qa.json'))
    m = next(x for x in q['manual'] if x['id'] == cid)
    m['ok'] = verdict == 'pass'; m['note'] = note
    json.dump(q, open(f'{EP(slug)}/qa.json', 'w'), indent=1)
    say({cid: m['ok']})


def perf(slug, pairs):
    p = {k: float(v) for k, v in (x.split('=') for x in pairs)}
    json.dump(p, open(f'{EP(slug)}/perf.json', 'w'), indent=1)
    say({'perf': p, 'next': f'python pipeline.py retro {slug}'})


def main(a):
    if not a or a[0] in ('-h', '--help'): return say(__doc__)
    cmd, rest = a[0], a[1:]
    if cmd == 'setup': return setup()
    if cmd == 'new': return new(rest[0], rest[1])
    slug = rest[0]; ep = EP(slug)
    if cmd == 'preflight': return say(open(f'{ROOT}/kb/PREFLIGHT.md').read())
    if cmd == 'lint':
        import lint; return say(lint.run(ep))
    if cmd == 'voice':
        import voice; return say(voice.run(ep))
    if cmd == 'mix':
        import mix; return say(mix.run(ep))
    if cmd == 'stills':
        import render; render.stills(ep, [int(x) for x in rest[1].split(',')]); return say(f'stills in {ep}/stills')
    if cmd == 'render':
        import render
        if len(rest) > 1:
            a0, b0 = map(int, rest[1].split('-')); return say(render.run(ep, frames=(a0, b0), base=f'{ep}/silent.mp4'))
        return say(render.run(ep))
    if cmd == 'upscale':
        import upscale; return say({'4k': upscale.upscale(f'{ep}/{slug}.mp4', f'{ep}/{slug}_4k.mp4')})
    if cmd == 'qa':
        import qa; return say(qa.run(ep, f'{ep}/{slug}.mp4'))
    if cmd == 'check': return check(slug, rest[1], rest[2], rest[3] if len(rest) > 3 else '')
    if cmd == 'feedback': return feedback(slug, rest[1])
    if cmd == 'perf': return perf(slug, rest[1:])
    if cmd == 'retro':
        import retro; return say(retro.run(ep))
    if cmd == 'run':
        import lint, voice, mix, render, qa
        say(open(f'{ROOT}/kb/PREFLIGHT.md').read())
        li = lint.run(ep); say(li)
        if li['issues'] and '--force' not in rest: return say('lint issues: fix the script or pass --force')
        say(voice.run(ep)); say(mix.run(ep)); say(render.run(ep)); return say(qa.run(ep, f'{ep}/{slug}.mp4'))
    say(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
