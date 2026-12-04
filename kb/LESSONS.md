# Lessons (ranked by how often they recur)

| Lesson | Area | Episodes | Symptom | Fix |
| --- | --- | --- | --- | --- |
| camera-inside-model | camera | 1 | Camera glided through the bomber's nose | Plan paths around model bounds; preview start, middle and end frames |
| faces-under-captions | camera | 1 | Captions covered speakers' mouths in close-ups | Aim close-ups so faces sit above the 69.5 % caption line |
| frozen-hold | camera | 1 | Last 3 s held perfectly still and read as a freeze | Every hold gets a slow FOV creep |
| blocking-props | camera | 1 | Oil drums and clouds blocked the frame or flew through the lens | Keep the lens path clear; push clouds back from the camera corridor |
| person-cut-by-camera | camera | 1 | Camera glided so close to the bench it cut a patient in half | Shoot rows of people head-on from 3+ m |
| impact-kick-strobe | camera | 1 | Impact kicks flipped the camera direction every frame and read as a one-frame strobe | Damped ~10 Hz shake over 12 frames |
| characters-lost-legs-or-bodies-at | camera | 1 | Characters lost legs or bodies at frame edges while the camera moved between people | Keep groups within the vertical frame (compress the lineup, pull back), loosen close-ups, keep faces above captions |
| double-punch-ins-on-a-close-up-pushed | camera | 1 | Double punch-ins on a close-up pushed the head off the top of the frame | One push per close-up, 7% when the face is already large |
| static-holds-before-and-after-a | camera | 1 | Static holds before and after a timed camera move froze the picture | Every shot drifts slowly outside its timed move |
| accessories-head | characters | 1 | Officer's moustache/cap stayed put while the head tilted; face showed without it | Draw caps, moustaches, glasses through faceFx.head inside the head transform |
| sit-pose | characters | 1 | Sitting characters' legs vanished or they looked like they stood in front of the seat | Chair pose with seat height: thighs over the edge, bent knee, shins down, feet planted, hands on knees |
| limb-outlines | characters | 1 | Arms and legs were plain dark sticks while body and face had outlines | Outlined limbs in costume colour; white outlined hands |
| seated-legs-looked-bent-splayed-and-sofa | characters | 1 | Seated legs looked bent/splayed and sofa, chair or table edges cut across them | Seated cards stand 0.2 m in front of the seat; natural front-view sit (knees hip-width, trouser shins straight down); only a solid desk front may hide legs |
| every-object-and-character-cast-a | look | 1 | Every object and character cast a full shadow all the time | Characters get a soft floor contact patch only; only big furniture casts shadows |
| glitch-frames | render | 1 | About 11 % of frames render as a tiled garbage image or black | Pin three 0.175.0 / postprocessing 6.37.2; always run the fix pass (median detector, re-render, splice) |
| blank-last-frame | render | 1 | Video ended on a blank frame | Final shot runs to TOTAL; QA checks the last frame |
| words-were-too-heavy-for-everyone | script | 1 | Words were too heavy for everyone to follow | Write for a 12-year-old: everyday words, short lines, explain with what people already know |
| hook-frame0 | script/camera | 1 | Hook felt late: frame 0 showed an empty detail shot; the character appeared at 2.6 s | Open wide on the character doing the hook action; push into the detail on the punch word |
| empty-sets | sets | 1 | Sets looked empty next to the reference | Pack every visible corner with props that fit the topic |
| mix-came-out-at-18-7-lufs | sound | 1 | Mix came out at -18.7 LUFS, too quiet for Shorts | Mix stage now normalises to -15 LUFS |
| a-change-over-time-getting-better | story | 1 | A change over time (getting better) was only said, not shown | Show time passing as a fast-forward montage: clock spinning, calendar flipping, day/night in the window, a play-speed badge, then the payoff |
| action-on-word | timing | 1 | Colonel sat a second before the word "sit" | Tie every action and its SFX to wordT(line, word) |
| story-needed-a-female-lead-but | voices | 1 | Story needed a female lead but the pipeline only had male voices | Added hero_f and mocker_f in kb/voices.json; episodes cast them in meta.json voices |
