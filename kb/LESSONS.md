# Lessons (ranked by how often they recur)

| Lesson | Area | Episodes | Symptom | Fix |
| --- | --- | --- | --- | --- |
| glitch-frames | render | 2 | About 11 % of frames render as a tiled garbage image or black | Pin three 0.175.0 / postprocessing 6.37.2; always run the fix pass (median detector, re-render, splice) |
| empty-sets | sets | 2 | Sets looked empty next to the reference | Pack every visible corner with props that fit the topic | World 2.0 for environments: PBR materials with baked textures, HDRI sky light, soft sun shadows, AO, haze, bloom, depth of field; no ink on environments (only the 2D character cards keep outlines); thousands of instanced details (stones, grass) and real CC0 models |
| camera-inside-model | camera | 1 | Camera glided through the bomber's nose | Plan paths around model bounds; preview start, middle and end frames |
| faces-under-captions | camera | 1 | Captions covered speakers' mouths in close-ups | Aim close-ups so faces sit above the 69.5 % caption line |
| frozen-hold | camera | 1 | Last 3 s held perfectly still and read as a freeze | Every hold gets a slow FOV creep |
| blocking-props | camera | 1 | Oil drums and clouds blocked the frame or flew through the lens | Keep the lens path clear; push clouds back from the camera corridor |
| person-cut-by-camera | camera | 1 | Camera glided so close to the bench it cut a patient in half | Shoot rows of people head-on from 3+ m |
| impact-kick-strobe | camera | 1 | Impact kicks flipped the camera direction every frame and read as a one-frame strobe | Damped ~10 Hz shake over 12 frames |
| characters-lost-legs-or-bodies-at | camera | 1 | Characters lost legs or bodies at frame edges while the camera moved between people | Keep groups within the vertical frame (compress the lineup, pull back), loosen close-ups, keep faces above captions |
| double-punch-ins-on-a-close-up-pushed | camera | 1 | Double punch-ins on a close-up pushed the head off the top of the frame | One push per close-up, 7% when the face is already large |
| static-holds-before-and-after-a | camera | 1 | Static holds before and after a timed camera move froze the picture | Every shot drifts slowly outside its timed move |
| his-railroad-shots-sit-at-rail | camera | 1 | His railroad shots sit at rail level between the rails with a wide lens and the subject mid-ground | Default outdoor hero shot: lens 0.6-0.8 m high, wide (55-62 fov), strong perspective lines (rails, walls) converging on the subject |
| accessories-head | characters | 1 | Officer's moustache/cap stayed put while the head tilted; face showed without it | Draw caps, moustaches, glasses through faceFx.head inside the head transform |
| sit-pose | characters | 1 | Sitting characters' legs vanished or they looked like they stood in front of the seat | Chair pose with seat height: thighs over the edge, bent knee, shins down, feet planted, hands on knees |
| limb-outlines | characters | 1 | Arms and legs were plain dark sticks while body and face had outlines | Outlined limbs in costume colour; white outlined hands |
| seated-legs-looked-bent-splayed-and-sofa | characters | 1 | Seated legs looked bent/splayed and sofa, chair or table edges cut across them | Seated cards stand 0.2 m in front of the seat; natural front-view sit (knees hip-width, trouser shins straight down); only a solid desk front may hide legs |
| wanted-4k-highest-quality-output | delivery | 1 | Wanted 4K / highest quality output | Render 1080p, then stages/upscale.py (lanczos 2x + unsharp, crf 15) to 2160x3840 |
| every-object-and-character-cast-a | look | 1 | Every object and character cast a full shadow all the time | Characters get a soft floor contact patch only; only big furniture casts shadows |
| smoke-from-the-train-looked-like | look | 1 | Smoke from the train looked like a flat dark blob, not his billowing plume | SmokePlume: 50+ soft self-shadowed puffs, lit top / dark underside, rising and spreading, trailing back along the route |
| auto-check-duration-failed-71-84-referen | qa | 1 | Auto check "duration" failed (71.84): Reference Shorts run 56-78 s; ours target about 60-66 |  |
| auto-check-wpm-failed-197-reference | qa | 1 | Auto check "wpm" failed (197): Reference narration pace 210-230 wpm |  |
| blank-last-frame | render | 1 | Video ended on a blank frame | Final shot runs to TOTAL; QA checks the last frame |
| full-renders-timed-out-and-models-textur | render | 1 | Full renders timed out and models/textures silently missing | Bake textures offline (stages/bake_textures.py); per-asset delayRender created in effects, one batched redraw then release; timers not rAF; render via render/media.mjs API with long timeouts |
| words-were-too-heavy-for-everyone | script | 1 | Words were too heavy for everyone to follow | Write for a 12-year-old: everyday words, short lines, explain with what people already know |
| hook-frame0 | script/camera | 1 | Hook felt late: frame 0 showed an empty detail shot; the character appeared at 2.6 s | Open wide on the character doing the hook action; push into the detail on the punch word |
| mix-came-out-at-18-7-lufs | sound | 1 | Mix came out at -18.7 LUFS, too quiet for Shorts | Mix stage now normalises to -15 LUFS |
| a-change-over-time-getting-better | story | 1 | A change over time (getting better) was only said, not shown | Show time passing as a fast-forward montage: clock spinning, calendar flipping, day/night in the window, a play-speed badge, then the payoff |
| action-on-word | timing | 1 | Colonel sat a second before the word "sit" | Tie every action and its SFX to wordT(line, word) |
| story-needed-a-female-lead-but | voices | 1 | Story needed a female lead but the pipeline only had male voices | Added hero_f and mocker_f in kb/voices.json; episodes cast them in meta.json voices |
- SmokePlume has a `size` prop: puff base 0.8 m is for trains; steam jets need size ~0.14 (whistle) / ~0.3 (burst). Spread scales with size.
- USER VERDICT (19:38): the v3 PBR "dark Ricks-style" look + Chatterbox voice was WORSE than v2. Keep v2's bright, saturated toon sets, original characters and calm Kokoro narrator. Keep from v3 only: stick limbs, writing hand, no-blur sharp zone. Shadows: only big furniture, soft (PCFSoft, intensity 0.35); characters get contact patches only. Lesson: do not overturn a look the user liked while chasing a reference — change one thing at a time and show stills first.
- CAMERA GRAMMAR (from his Storm Oil / Astronauts / Brain refs): low angles (cam ~0.6-0.85 m looking up), foreground props framing the subject (table glass/tissue), top-down inserts (report card, cooker lid), tight low wides with a wide lens (fov ~70, cam ~3 m), dutch tilts (roll 0.1-0.14) on mocking/twist beats. Cut rate ~0.7 cuts/s already matched.
- USER FINAL MIX (19:57): v3 realistic sets (sunlit principal's office, sofa/table, steel cooker + steam, kitchen props, night study) + v2 calm Kokoro narrator + v2 script + stick limbs + writing hand + his camera grammar. Characters never blurred.
- POLISH CHECKLIST vs his frames (user 20:02 "look at every minute detail yourself"): vivid colour (NEUTRAL tone + saturation +0.22 + contrast +0.14, never ACES wash), ink outlines on sets too (InkPass in PBR chain; light cones/shafts/smoke on NOINK layer 3), satin sheen on costumes (scaled down on dark cloth) + button glints, background blur light (PBR cInf x0.25), captions Montserrat 800 76px with 15px stroke, tag text clear of holes. Run this checklist on stills BEFORE every full render.
- Tags/labels: never put a ring or circle right after a word (the PROBLEM tag read as "PROBLEMO"); eyelet at the tip with clear space, text centred with margin.
- Blender check (2026-12-06): bpy 5.3 installs, but CPU-only (2 cores) Cycles ~1-3 min/frame at 1080p for real sets (35-100 h/video); Eevee needs a GPU (software 73 s at 1/4 res). Only revisit Blender with a GPU machine.
- Never run any heavy job (Blender, TTS, stills) while a full render runs: 7 GB RAM -> OOM kills the render browser.

## 2026-12-07 director review (black-sheep v5) — checklist to run on EVERY episode before rendering
- Seated cards sit ON the seat: card plane at the seat's front edge (+0.02-0.03 m), centred on the seat (rotated chairs: offset along the chair's facing). Never push cards forward "so legs aren't cut" — that makes them hover.
- Hard cuts only (no crossfades: they ghost and wash out); his edits cut.
- Wides: characters >= ~35% of frame height; avoid >30% empty floor; tighter trio rather than tiny whole room.
- Reactions must match the line: the mocked kid never laughs along; "blows up" needs big shake; "watches X" needs open eyes looking at X.
- Every narrated action is SHOWN (block the whistle -> a hand presses it). Every payoff noun gets a visual (black sheep bubble).
- Pop-up icons above the character they belong to, inside the frame.
- No overlay effects that read as glitches (VHS scanlines/rolling bands).
- Light colour must not change a character's colours (black hair stays black under bulbs).
- Camera moves must not pass through props; split into two shots instead.
- Mind prop scale (CK=1.55 cooker) when aiming close-ups.
- No white flash transitions: a flash placed before a cut washes out the outgoing frames (read as a glitch). Hard cuts.
- SEATING RULE (user 2026-12-07, after I sank the therapist into the armchair): the card goes just IN FRONT of the furniture's frontmost face (base/arms), never inside it — legs and lower body must always be fully visible. Seated legs: knees forward and apart, shins angling back under them (visible bend). Check every seated character on a still BEFORE rendering.
- OUTLINES (user 2026-12-07 "dashed outlines on curtains/frames/book rack"): interiors need ink.set({depthLo 0.0015, depthHi 0.004, angleLo 18, angleHi 28, distNear 1.5, distFar 12}) — outdoor thresholds break wall-hugging objects and rounded edges into dashes. Thin wood-textured edges at grazing angles streak: use plain colour; add shadow-normalBias (0.03) to shadow-casting lights (acne stripes).
- Additive light-cone haze between camera and a character tints the character (black hair -> brown). No cones in front of characters; check character colours match across sets with a pixel sample.
- FULL-BODY RULE (user, repeated 3x — never again): every character in frame shows head to FEET. Implemented in the camera: per frame, project each visible actor's feet/head; if cut, bisect a dolly-back along the view axis (study desk excepted: closed desk). ALSO check OCCLUSION: furniture between camera and seated legs (coffee table) hides legs -> no furniture in front of seated characters (table only in the report-card insert); dad shots from the side. Legs must contrast with chair legs (light oak chair vs dark stick legs).
- WINDOW SHIMMER: window picture plane was coplanar with the wall -> z-fighting crawl; keep any picture/glass plane >= 2 cm off the wall, bars fully in front of it (no intersection), square bar edges, no shadows on bars. Ink over semi-transparent steam flickers -> steam puffs write depth (alphaTest 0.3).
- Calendar/report/cooker close-ups are exempt from the full-body dolly (people only partly in frame). Pose switches must happen BEFORE the cut (1-frame pops). After partial re-renders, verify the spliced frames against fresh stills.
- SHORTS SAFE ZONE (user 2026-12-08: "legs still disappear"): feet "in frame" is not enough — the bottom ~20% of a Short/Reel is covered by title/channel/buttons on the phone. Every character's FULL body must sit between NDC y -0.6 and +0.84 (head heights incl. hair: adult sit 1.72 / stand 2.0, kid sit 1.38 / stand 1.6, +0.12 for buns). Camera rule: tilt first (subjects stay big), dolly back only if needed. Check stills with the bottom 20% shaded red.
- Safe-zone fit: widen the lens from the same spot BEFORE dollying back (a 3 m dolly carried the camera past the therapist into frame mid-line).
- Cards turn to face the camera: seated cards need ~12 cm clearance in front of furniture faces, or the swivelled lower half (legs) sinks into the sofa/chair for off-centre and edge characters. Check EDGE neighbours' hands+legs on zoomed crops, not only the centred character.
