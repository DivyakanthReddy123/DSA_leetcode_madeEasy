# Motion audit — OPTIMAL// S01 (60 fps pass)

Measured with `tools/motion_audit.py` (usage at the top of the script). It decodes a render at 384×216 grey,
splits the frame into 16×9 blocks and flags, per block:

- **POP** — a block changes a lot in one frame while the frames on both sides are still (an element appears,
  vanishes, recolours or jumps without a transition). Moving edges (sweeps / slides) are filtered out.
- **FLICKER** — a frame that is not "between" its neighbours (prev ≈ next, this one differs). At 60 fps this is
  the odd/even ("half-frame") consistency check.
- **STATIC** — ≥ 5 s in which essentially nothing moves.

Slash wipes, checkpoint-card entrance/exit and the first/last frames are tagged *structural* and not counted.

```
# before: the 30-fps renders in site/media (layouts snapshotted before the narration re-time)
.venv\Scripts\python.exe -I tools\motion_audit.py site\media\ep01.mp4 --layout studio\src\episodes\ep01\layout.json --sheets out\sheets
# after: full 60-fps low-res render of the current code
npx remotion render src/dev/ep01.tsx ep01 out/motion/ep01-60.mp4 --scale=0.25 --muted --concurrency=8
.venv\Scripts\python.exe -I tools\motion_audit.py studio\out\motion\ep01-60.mp4 --layout ...\ep01\layout.json            # 60 fps
.venv\Scripts\python.exe -I tools\motion_audit.py studio\out\motion\ep01-60.mp4 --layout ...\ep01\layout.json --every 2  # same, judged at 30 fps
```

## Numbers

Non-structural events per episode (pops / flicker / static ≥ 5 s):

| episode | before (30-fps render, old timing) | after, 60-fps render judged at 30 fps (`--every 2`) | after at 60 fps (events on odd half-frames) |
|---|---|---|---|
| ep01 | 33 / 7 / 19 (6.4 min) | 27 / 9 / 9 (7.9 min) | 47 / 7 / 9 (34) |
| ep02 | 36 / 45 / 1 (6.2 min) | 28 / 39 / 2 (7.3 min) | 50 / 29 / 2 (35) |
| ep03 | 97 / 27 / 0 (5.7 min) | 83 / 43 / 0 (7.0 min) | 88 / 17 / 0 (50) |
| ep04 | 42 / 12 / 2 (5.9 min) | 36 / 14 / 1 (7.2 min) | 55 / 7 / 5 (25) |
| ep05 | 75 / 18 / 0 (5.2 min) | 48 / 16 / 1 (6.2 min) | 66 / 6 / 1 (46) |
| **total** | **283 / 109 / 22** | **222 / 121 / 13** | 306 / 66 / 17 (190) |

Clearly visible hard cuts (block step ≥ 20 grey levels), pops / flicker:

| | ep01 | ep02 | ep03 | ep04 | ep05 | total |
|---|---|---|---|---|---|---|
| before | 9 / 0 | 10 / 10 | 32 / 3 | 6 / 3 | 23 / 9 | **80 / 25** |
| after (30-fps judged) | 0 / 0 | 3 / 9 | 7 / 2 | 0 / 3 | 1 / 2 | **11 / 16** |

Of the 11 strong pops left in that run, 4 were fixed afterwards and re-checked at full resolution (ep02 stairs.g
chip, ep03 perms.a strike colour, ep03 perms.c tag exit, ep05 lc435.b tag exit: 0 strong pops); the rest are
intentional (ep03 open.e chips toggling in/out, the 3-frame PUSH/SAVE/POP ticker flash, the ep03 call counter
ticking) or real motion (ep02 memo.g chip sliding in, the dp.d window moving).

Caveats when reading the numbers: the "after" renders use the **new, slower narration** (episodes are ~20 %
longer, so there is more time for things to sit still), and they were rendered at `--scale=0.25`. At that scale one
device pixel is 4 CSS px, so slow sub-pixel slides and fades quantise into visible one-pixel steps; that is
where most of the low-res "odd-frame" events come from. Re-rendering the same moments at full resolution as
lossless PNGs gives **0 pops and 0 flickers on half frames** (spot checks below).

Full-resolution 60-fps spot checks (PNG sequences, `--fps 60`), each covering one of the fixed transitions:

| spot | range | pops / flicker (all frames) | half-frame events |
|---|---|---|---|
| ep01 flip card lands | contract.b+10 … +24 | 0 / 0 | 0 |
| ep01 linked-list reorder | reverse.k+4 … +26 | 0 / 0 | 0 |
| ep01 CodeBlock tag + highlight hand-over | sum.d−2 … +14 | 0 / 0 | 0 |
| ep01 match cards entering (low-res showed 6 odd-frame "pops") | outro.c+5 … +30 | 0 / 0 | 0 |
| ep02 `??` → `≈ 60` readout flip | memo.g−2 … +14 | 0 / 0 | 0 |
| ep03 ticker + tag steps | template.g@0.30 … @0.34 | 0 / 0 | 0 |
| ep05 caption + tile + tag hand-over | jump.d@0.50 … @0.56 | 0 / 0 | 0 |

"Remaining" events are dominated by *intentional* one-frame effects that were kept on purpose: rubber-stamp slams
(NO LOOPS, OVERFLOW, BROKEN, EXPLODES, CYCLE …), glitch counters / jitter (now stepping at 30 Hz via
`frameSeed`), the cold-open title slash, fast-counting numbers, flip cards passing edge-on, and the big-title slam
in ep02 *Hello, DP*.

## Fractional-frame fixes (60 fps renders fractional scene frames)

| where | issue | fix |
|---|---|---|
| `Cards.tsx` Counter (glitch) | `rand(f)` re-seeded on every 60-fps frame → jitter at 60 Hz, different from the 30-fps look | `rand(frameSeed(f))` (`frameSeed = Math.floor`, new in `lib/anim.ts`) |
| ep02 `scenes.tsx` ×3 (explosion shake, “passed” shake, readout glitch) | same | `frameSeed(f)` |
| ep03 `open.tsx` (million counter), `template.tsx` ×2 (reference glitch, return-box shake) | same | `frameSeed(f)` |
| everything else | audited: no frame equality checks, no frame-indexed arrays/strings; typewriter (`CodeBlock` `Math.ceil`), stack heights (`Math.round`), ticks (`Math.floor`) were already integer-safe | — |

## Findings → fixes (before = 30-fps renders, old narration timing)

Shared components (fix lands in every episode):

| component | issue (example) | fix |
|---|---|---|
| `CodeBlock` highlight | bar appeared at full strength when there was no previous highlight, vanished in one frame on `hl: []`, colour snapped between keys (ep01 01:45 theater.g+52, 02:26 sum.b+1, 04:58 reverse.m+232; ep02 00:05 open.b+45 …) | bar fades in / out, glides with colour cross-fade; dimming and gutter numbers ease with it |
| `CodeBlock` window-bar tag | old tag vanished in one frame; an *unchanged* tag re-faded from 0 on every key (ep01 sum.d/f/g/h, reverse.d–m; ep02 memo.b ×5; ep03 template.g ×17 “CHOOSE/SAVE” blinks; ep05 jump.d/f, lc435.b/c) | unchanged tags stay; changed tags cross-fade (old lifts out, new slides in) |
| `CodeBlock` edits | replaced line (e.g. the `______` slot) vanished in one frame (ep01 04:12 reverse.h+0) | old text lifts away over 8 frames while the new one types in |
| `CodeBlock` (static stretches) | long explanations over frozen code (ep01: 9 of 19 static stretches) | the highlighted line breathes softly (alpha 0.13↔0.19, 2.7 s) |
| `CallStack` | returned frame lifted with an ease-out (half the move in 1 frame); RUNNING/WAITING/RETURNS colours + labels snapped (ep01 03:02 sum.g+295, 03:18 sum.i+191) | in-out lift (12 f); per-frame state cross-fade of border, fill, glow and label |
| `LinkedList` | node / arrow / label colours snapped (ep01 reverse.e+0, f+0, j+64, m+41); reorder: all arrows vanished in one frame, nodes jumped 38 % on frame 1 and crossed through each other (ep01 04:36 reverse.k+7) | colour + label cross-fades; reorder = in-out travel (16 f), distance-scaled arcs + depth (scale/dim/z-order) like a carousel turn; old arrows fade |
| `Tree` | cursor ease-out jumped ~45 % in a frame and snapped back when keys were < 7 f apart (ep02 tree.d ×13); mark/value borders snapped; mark fill went opaque→translucent in one frame | continuous in-out cursor glide (8 f, starts from where it is); border/fill blends |
| `ArrayRow` | highlight border/text colour snapped; hand-over between two highlights jumped colour (ep05 jump tiles) | colours blend with the highlight ramp; later highlight blends over the earlier one |
| `PatternCardView` rules, `MatchCards` lit | rule lit in one frame (ep01 05:39 outro.b ×3) | 10-frame light-up (+ small diamond pop) |
| `Chip` | `solid` flipped in one frame (ep02 05:22 stairs.g+242 …) | new `fill` 0..1 prop; used in ep02/ep03/ep05 |
| exits (`Reveal`, `KeyLine`, `Counter`, `Stamp`, cards, `CodeBlock`/`ArrayRow`/`CallStack`/`LinkedList` disappear, `Tree` hidden/marks, `CheckpointCard`) | ease-out exits drop ~half their opacity in the first frame | exits use `EASE_IN_OUT` (same duration) |
| `Hud` | scene label vanished at the cut; checkpoint diamonds filled in one frame | label fades out under the wipe; diamond fill eases in |
| `MatchCards`, `Teaser` (static outro stretches, ep01 05:58–06:13) | 5–8 s of frozen cards | slow staggered sheen on the queued cards; teaser dashed ring turns slowly, red ring breathes |

Scene-specific:

| ep · time · scene.beat | issue | fix |
|---|---|---|
| ep01 00:34 why.a+27, why.b ×3 | memory slots: amber border snapped on, red snapped at overflow | border/fill blend with the fill and an 8-f overflow ramp |
| ep01 01:31 theater.e+204/215/230 | “+1” answer arcs appeared ~97 % in one frame (guard `f < at` but ramp from `at-8`) | guard fixed → arcs draw over 10 f; row-1 colour eases to mint; base-case glow breathes (static d–f) |
| ep01 02:24 contract.b/c/d+18 (after-run) | flip cards: text re-rasterised (soft → crisp) the frame the flip landed | `willChange: transform` keeps the card on its own layer |
| ep01 03:12 sum.i+23 | `total([3,1,4]) = 8` vanished in one frame | 10-f fade before the replay |
| ep01 04:40 reverse.l+0 | “4 → 3 → 2 → 1 → NONE” chip hard cut | 10-f fade |
| ep01 05:20 cost.c+138/145 | stack bars popped in one per frame and turned red in one frame | continuous stack level (bars fade in), red blends over 8 f |
| ep02 03:27 memo.g+0 (str 62) | `??` → `≈ 60` → `2,692,537` hard swaps of the 220-px readout | flip transition (old lifts out, new rises in, 9 f) |
| ep03 template.g/i | PUSH/SAVE/POP ticker chips snapped lit; res entries snapped red→mint with a text swap at 50 % | 3-f light-up with eased colours; colour + text cross-fade |
| ep03 perms.c/e | `path = …` / `used = …` chips changed colour + text in one frame | 8-f cross-fade |
| ep03 perms/template/prune/tree | cursor glide jumped back when steps were closer than the glide | `kit.cursorAt` glides continuously from the current position |
| ep03 tree.d ×8 (leaves light up), prune.d/e (candidate call-outs, target) | accent border/fill switched on in one frame; amber call-out snapped on/off | accent eases with the tint ramp; call-outs bloom in over 4 f |
| ep04 00:16–00:30 open.c/e | hopper coin flash snapped to full colour | 4-f bloom, then the existing decay |
| ep05 jump.d/f, lc435 | caption hand-over used a 6-f ease-out (69 % gone in 1 frame); keyed chips vanished in one frame | 8-f in-out hand-over; `KeyedChip` cross-fades |

Not changed (needs `EpisodeShell`, owned elsewhere): nothing required. The slash wipe fully covers the cut at
`sc.from`, sequences start on even 60-fps frames, and checkpoint cards receive scene-frame durations.
