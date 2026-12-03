# Shorts pipeline (Ricks-style true-story cartoons)

**Home:** github.com/ABHISHEK0703/shorts-pipeline (private). Every session clones it, makes the video, runs `retro`, then commits and pushes so the knowledge base keeps growing.

One command per stage, from script to an upload-ready 1080×1920 mp4. Every video also teaches the pipeline something: a
retrospective after each one turns QA results and the creator's corrections into lessons, checks and rules that the next
video starts from.

## Quick start

```bash
python pipeline.py setup                       # deps, voice models, node_modules
python pipeline.py new pump-handle "The Doctor Who Stopped a Plague With a Wrench"
python pipeline.py preflight pump-handle       # read this first: what past videos taught us
# write episodes/pump-handle/script.json, cues.json, notes.md; stage studio/src/episodes/pump-handle/Video.tsx
python pipeline.py lint pump-handle
python pipeline.py voice pump-handle && python pipeline.py mix pump-handle
python pipeline.py stills pump-handle 0,120,600,1200      # look before the long render
python pipeline.py render pump-handle                     # ~90 min, includes the broken-frame fix pass
python pipeline.py qa pump-handle                         # auto checks + contact sheets; then eye checks:
python pipeline.py check pump-handle hook-action-frame0 pass
```

Each creator correction is logged as it happens, then the retro learns from everything:

```bash
python pipeline.py feedback pump-handle "characters | Nurse's cap slid off when she turned | cap drawn outside head | draw in head space | Caps stay on during turns"
python pipeline.py render pump-handle 1210-1975           # partial re-render after a fix, spliced into the last clean video
python pipeline.py retro pump-handle
# days later, when the numbers are in:
python pipeline.py perf pump-handle views=48000 avg_view_pct=79 retained_3s_pct=71 && python pipeline.py retro pump-handle
```

## Layout

| Path | What it is |
| --- | --- |
| `pipeline.py` | The commands above |
| `stages/` | `voice` (Kokoro + whisper + mouth shapes), `mix` (cue sheet → audio), `sfxlib` (synthesised sounds), `render` (Remotion + fix pass + splice), `qa` (auto checks, contact sheets), `lint` (script rules), `retro` (learning) |
| `studio/` | Remotion + three.js project: shared sets, bomber, characters (`src/lib/toon.ts`), one folder per episode in `src/episodes/` |
| `episodes/<slug>/` | `script.json`, `cues.json`, `notes.md` (sources, what is dramatized), `meta.json`, `feedback.jsonl`, outputs |
| `episodes/_template/` | Starting script on the beat map + default cue sheet |
| `kb/` | The knowledge base (below) |

## The knowledge base and how it improves

| File | Holds | Updated by |
| --- | --- | --- |
| `lessons.jsonl` / `LESSONS.md` | Every mistake: symptom, cause, fix, which episodes hit it | retro (merges repeats, even when worded differently) |
| `checks.json` | Auto checks (measured on every video) + eye checks (each from a real mistake) + detector tuning | retro (each new lesson becomes a check) |
| `script_rules.json` | Word count, pace, hook length, required beats, number limits | edited when a lesson is about the script |
| `voices.json` | Voice, speed and gaps per speaker | edited when voice feedback comes in |
| `stats.json` | Render speed, broken-frame rate, fix time | retro (running averages → better time estimates) |
| `episodes.jsonl` | One row per video: length, pace, hook style, feedback count, performance | retro |
| `PREFLIGHT.md` | Hard rules, eye checks, estimates: read before every video | retro |
| `INSIGHTS.md` | What performs, once 2+ videos have numbers | retro |
| `SKILL_UPDATES.md` | Lessons that recurred in 2+ videos and are not yet in the skill | retro; Claude proposes the skill edit, then marks them `in_skill` |
| `CHANGELOG.md` | What each retro changed | retro |

The loop: **preflight → make → QA + eye checks → creator feedback → retro → next preflight is stricter.**
Recurring problems climb to the top of the pre-flight list, then into the skill itself.

## Requirements

Python 3.10+, Node 18+, ffmpeg, Google Chrome. No GPU needed (renders with SwiftShader, about 2.8 s a frame on 2 CPUs).
Pinned: three 0.175.0, postprocessing 6.37.2, @react-three/postprocessing 3.0.4 (newer versions render black frames here).

## Credits

Render core in `studio/src/lib` adapted from github.com/mromidev/claude-animated-shorts (MIT). Format inspired by
Ricks Clips; no footage, characters, branding or voice copied.
