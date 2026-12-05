---
name: ricks-style-shorts
description: Make a fact-checked ~60s vertical true-story cartoon Short in the Ricks Clips format with three.js + Remotion: outlined flat characters in packed lit 3D sets, SFX on every beat.
---

# Ricks-style animated Shorts

## Use the pipeline project and its knowledge base (always)
The whole workflow lives in the `shorts-pipeline` project: in the creator's GitHub repo `ABHISHEK0703/shorts-pipeline` (attach it with add_repo, push access, and clone it); only if that fails, ask them to attach `shorts-pipeline.zip`. Never start from scratch when it is available.
1. `python pipeline.py setup`, then `python pipeline.py new <slug> "<title>"`.
2. Read `kb/PREFLIGHT.md` before writing anything. Its hard rules override the defaults below.
3. Work through the stages: `lint`, `voice`, `mix`, `stills`, `render`, `qa`, then `check <slug> <id> pass|fail` for every eye check.
4. Log every correction the creator makes the moment it happens: `python pipeline.py feedback <slug> "area | symptom | cause | fix | eye check"`.
5. After delivery, run `python pipeline.py retro <slug>` and report the changes it lists.
6. If `kb/SKILL_UPDATES.md` lists lessons, propose them as an edit to this skill, then set `in_skill: true` on those lessons.
7. When the creator shares views or retention, run `perf` and then `retro` again. Use `kb/INSIGHTS.md` when pitching the next topics.
8. Commit the episode and kb changes and push them to `ABHISHEK0703/shorts-pipeline` main (or send the updated zip), so the next session starts from them.

The sections below are the baseline. The knowledge base is newer and wins where they differ.

Make a 56-68 s, 1080x1920, 30 fps true-story explainer Short in the Ricks Clips format. Copy the format, pacing, look and sound grammar. Never copy his footage, channel name, branding, exact characters or clone his voice.

## 0. Before building
- Pitch 3 true stories with a calm hero, a mocker and a twist. Let the creator pick.
- Fact-check with web search and open the sources. Separate documented facts from popular retelling. Tell the creator which scenes are dramatized.
- One pilot first. Show preview stills before the long render.

## 1. Script (beat map, 220-240 words)
| Beat | Time | Rule |
|---|---|---|
| Hook | 0-4 s | One sentence: the strange thing someone did, reason hidden |
| "You see," | 4-10 s | Stakes, one verified number |
| Setup | 10-25 s | Evidence in short repeated fragments ("The wings? Covered.") |
| Mocker | by ~25 s | 1-8 word sarcastic line; the room laughs |
| Escalation x2-3 | 25-43 s | Weirder each time; mocker cockier; hero calm, repeats himself |
| "But how...?" | ~43 s | The viewer's question out loud |
| "Well, ever...?" | 43-56 s | Everyday analogy, 3-5 short lines |
| Payoff | last 10 s | Lands on the mocker; "X stops laughing." |
| Loop line | final 3 s | Flips the hook's claim; no moral |
Name one person at most (prefer a role). Write `script.json`: `[{id, speaker: narrator|hero|mocker, text}]`.

## 2. Voice and timing
- Kokoro TTS (`pip install kokoro-onnx soundfile`; models: `github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/{kokoro-v1.0.onnx,voices-v1.0.bin}`).
  - Narrator `am_puck` at speed 1.15. Hero `am_michael` at 0.95. Mocker `am_fenrir` at 1.08.
  - Trim each line's silence. Gap 0.12 s, plus 0.1 s on a speaker change.
- faster-whisper `base.en` on each line (pass numpy audio resampled to 16 kHz). Align its words to the script words with difflib, and write `{w, s, e}` per word into `timeline.json`.
- Visemes: Kokoro `tokenizer.phonemize` per word, mapped to shapes: A=mbp, G=fv, F=w/u, E=o, D=a, C=e/i, B=other. Map these to toon mouths: A dash, B o, C grin, D laugh, E O, F o, G teeth.
- Generate laughs with TTS ("Ha ha ha ha!" in mocker and crew voices) and place them at the laugh beats.

## 3. Project setup
- Remotion project with `three@0.175.0`, `@react-three/fiber`, `@remotion/three`, `postprocessing@6.37.2`, `@react-three/postprocessing@3.0.4`. Pin these: newer versions rendered black.
- Render with `--browser-executable=/usr/bin/google-chrome --gl=swiftshader --concurrency=2`.
- Clone `github.com/mromidev/claude-animated-shorts` (MIT). Copy `templates/bridge/{toon,ink,lensblur,grade,shade,cardshade,lights,paint}.ts` into `src/lib`.
- Post chain: InkPass, LensBlur (maxCoC 24), Bloom (threshold 1.0, 0.5), ToneMapping NEUTRAL, Grade golden. Convert every MeshStandardMaterial to `twoTone(Lambert)`.
- Characters are canvas cards: `cardShade(Lambert)`, alphaTest 0.5, a custom depth material so they cast shadows, layer NOINK, billboarded to the camera.

## 4. Look rules
- **Heads:** white (`#fcf8f3`) with a dark plum outline.
- **Limbs:** costume-coloured and outlined; hands are white outlined circles. Patch the `toon.ts` limbs with an ink stroke under the fabric stroke.
- **Accessories:** caps, moustaches and glasses are drawn inside the head transform. Add a `faceFx.head(p, cx, hc, u, facing)` hook at the end of the head drawing. Never draw them after the body.
- **Expressions:** add smug, scoff (asymmetric brows), laughHard (tears, laugh lines), shock (sweat drop), worried and unbothered. Add arm poses point, hips, cross, belly and shrug via `faceFx.arms`.
- **Sitting on a seat:** pass `seat` = seat height in design units (world / 0.00216). Draw thick thighs over the edge, a bent knee, shins straight down, feet planted and hands on knees. Place the card in front of the seat, sunk 2-3 cm into it.
- **Sets:**
  - Build them in three.js and pack them to the topic: posters, carts, drums, tyres, bunting, a second vehicle, windows.
  - Hero props get real modelling: panel-toned skin textures, rivets, glazing, markings.
  - Light with a warm low sun from screen left (`#ffb06a`, 4.5) and cool purple shade. Never pure black; green is never the main colour.
- **Camera:**
  - Low lens, medium close-ups, faces above the caption line. Always gliding; any hold gets a slow FOV creep.
  - Punch-in 12 % over 5 frames on the mocker's sting words. Impact kicks on big hits: a damped ~10 Hz shake over 12 frames, never a per-frame flip (that reads as a strobe).
  - Crossfade between sets. A 4-frame white flash out of the hook.
- **Hook frame 0:** a wide shot of the character doing the hook action. Push into the detail on the punch word and flash it red.
- **Captions:** 1-3 words, Poppins Bold 66, white with an 11 px dark stroke, at 69.5 % height, 12 % pop. Break on punctuation, gaps over 0.22 s, or more than 11 characters.
- **Shot table:** tie every shot's start and end to `wordT(lineId, word)`, so a script change re-times the whole video.

## 5. Sound
Synthesize everything with numpy and place it by word time.
- **Hook:** boom on frame 0; a smaller boom and camera kick on the hook's punch word.
- **Set changes:** whoosh on every cut.
- **Vehicle scenes:** engine drone, flak, falling whistle.
- **Evidence pile-up:** marker squeak, a stamp per repeated fragment, a pop per new mark.
- **Surprise:** sparkle.
- **Confident wrong plan:** brass stab.
- **The hero:** knocks for his actions; a low "dun" under his lines.
- **The mocker:**
  - a scoff before his line and a boom on the sting word
  - a boing and voiced laughs when the room laughs
  - a slide whistle, thud and creak when he collapses (the thud on the action word)
  - a record scratch with the music cut when he is silenced
- **Time skip:** clock ticks.
- **The question:** two-note sting.
- **Analogy:** an ambient cue plus a hit on its key word.
- **Failure:** sputtering drone.
- **Reveal:** riser, clanks, boom, ding.
- **Mix:** pizzicato music bed at 0.32 with 50 % ducking under the voice; SFX bus at 0.5; tanh limiter; about -16 LUFS.

## 6. Render and QA (do not skip)
1. Preview single frames with `renderStill` from `@remotion/renderer` on every shot's start, middle and end. Review them as contact sheets.
2. Full render (about 1.5 h on 2 CPUs) to a silent mp4.
3. Fix pass:
   - Flag any frame whose mean difference from its 9-frame median is above 16 on a 54x96 downscale. Expect about 11 %.
   - Re-render the flagged frames with `renderStill` in two parallel node processes.
   - Splice them back, mux the audio and rerun detection.
4. QA every frame for black, white, frozen (12+ identical frames) and broken frames. Check the loudness with ffmpeg ebur128. Build 3 fps contact sheets and look at all of them.
5. Then check by eye:
   - Frame 0 shows the hook action.
   - No faces under captions. Accessories follow tilts.
   - Sitters are on their seats.
   - The camera is never inside a model or too close to a person.
   - No blocking foreground props.
   - Actions land on their words.
   - The last frame is not blank.
6. For a change, re-render only the affected frame range and splice it in.

## 7. Deliver
Send the mp4 with one line of context. State which scenes are dramatized. Offer one concrete next tweak.

## World 2.0 — the production look (use for every new set)
His worlds are game-engine renders, not toon: realistic light, textured surfaces, dense props, low wide cameras.
- Environments: `studio/src/world.tsx` (HDRI sky light, RailwayPBR, Gravel, BallastBed, Terrain, CanyonWall, Mesa, Tufts, SmokePlume)
  + `scenery.tsx` (SkyDome, Clouds wispy/cumulus, TelegraphLine, Scatter) + `assets.tsx` (Model: CC0 Kenney/Quaternius GLBs in public/models).
- Environments are NOT toonified and NOT inked; EffectComposer = N8AO -> lens blur -> bloom -> ACES. Only the 2D character cards keep outlines.
- Textures are baked once: `python3 stages/bake_textures.py` (public/tex). Never generate noise textures in the browser.
- Outdoor sun: behind/left of camera so cards cast ground shadows; HDRI 'sky' ~0.9; fog pale blue far (90-520 m).
- Camera grammar: one rail/floor-level wide shot per location (0.6-0.8 m, fov 55-62), subject mid-ground, focus on the subject.
- Motion: `motion.tsx` (makePath with fast table + dist, Track, Shot with flash/tracer/rings/impact, SpeedLines, DirArrow, Dust).
- Render with `render/media.mjs` (API, long timeouts). Lab reel `episodes/lab` is the test bed: change -> stills -> compare to his frame.
- Delivery: render 1080p, then `python3 pipeline.py upscale <slug>` -> 2160x3840.
