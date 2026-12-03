# OPTIMAL// — Episode Build Guide

How to implement the **visuals** for one episode of the OPTIMAL// DSA video series (Remotion 4, React, TypeScript).
Narration, timings and checkpoint cards already exist — you write the animated scenes that sit under the voice.

## The quality bar
`src/episodes/ep01/scenes.tsx` is the reference implementation. Read it fully before writing anything.
Match its feel: tactical-HUD look, everything animated in sync with the narration, no static walls of text,
nothing overlapping, nothing cut off, generous whitespace, one focal point per moment.

## What is already handled for you (do NOT re-draw these)
`EpisodeShell` (src/components/EpisodeShell.tsx) automatically renders, for every scene:
- the background, the top HUD bar and the bottom progress bar
- the big chapter title at top-left (for every scene except the first/cold-open scene)
- the red slash wipe between scenes
- the CHECKPOINT cards (a full-screen dimmed overlay at the checkpoint times) — just keep your scene visible behind it
- all narration audio and sound effects
- the **key-phrase captions** (`KeyCaption`): a small chip with 2–6 words of the narration, for beats that have a
  `key` in script.json. It sits bottom-left just above the progress bar (x 110–~800, y 950–1002), or top-right under
  the HUD bar (x ~1100–1810, y 112–164) when the beat has `"keyPos": "top"`. While a key is up, keep that corner clear —
  if a scene needs it, ask for `keyPos: "top"` on that beat (or for the key to be dropped).

Your scene components only render the **content** in the safe area: x 110–1810, y 236–980.
(The chapter title occupies y≈118–190 at the top-left. The cold-open scene has no chapter title, so it may use the full frame below the HUD, y ≥ 110.)

## Scene time (60 fps)
Everything you write counts in **30-fps scene frames** (layout.json, `T.*`, `prog(…)` durations). The video renders at
60 fps: import `useCurrentFrame` from `src/lib/time.ts` (never from "remotion") — it returns scene frames, fractional
between whole frames (0, 0.5, 1 …), so motion is smooth while every timing number keeps its meaning. If you index an array
or seed `rand()` with a frame-derived number, `Math.floor()` it first. `node tools/frames.mjs` prints 60-fps frames.

## Files
| Path | Role |
|---|---|
| `src/episodes/<ep>/script.json` | narration per beat (`say`), **visual direction per beat (`v`)**, key phrase (`key`, `keyPos`), checkpoints, patternCard, matches |
| `src/episodes/<ep>/layout.json` | generated frame timings (beats → sentence `segments` with word onsets `w`, `key.at`) — read-only, never edit |
| `src/episodes/<ep>/scenes.tsx` | **you write this**: `export const EP0X_SCENES = { <sceneId>: Component, … }` |
| `src/episodes/<ep>/*.tsx` | you may add helper components here |
| `src/dev/<ep>.tsx` | isolated render entry for your episode (already exists) |

Shared library (read-only — if you need different behaviour, write a local component in your episode folder):
- `src/theme.ts` — `C` colours, `FONT` (display = Bebas Neue, head = Barlow Condensed, body = Barlow, mono = JetBrains Mono), `cut(px)` angled-corner clip-path, `SAFE`.
- `src/lib/anim.ts` — `prog(frame, start, dur)` 0→1 eased, `progOut`, `windowed`, `pop` (spring), `pulse`, `countUp`, `fmtInt`, `rand(seed)`, `mix`, `mixColor`, `alpha(hex, a)`, `EASE_OUT`, `EASE_IN_OUT`.
- `src/lib/timeline.ts` — `useScene(scene)` returns `T` with:
  `T.frame`, `T.s.<beat>` (start frame), `T.e.<beat>` (speech end), `T.cp.<cpId>` (checkpoint card start), `T.p(beat, dur)`, `T.after(beat)`,
  `T.word(beat, "phrase", nth?)` = frame when that phrase is spoken, `T.frac(beat, 0..1)`. All frames are scene-relative.
  `T.word` looks the phrase up in the beat's sentence `segments` (measured from the audio): a phrase that starts a
  sentence is exact, one right after a comma pause is exact, anything else is placed by phoneme count inside its own
  sentence (≈ ±0.1 s). So sync to sentence starts when timing matters ("Push. Push. Pop." is three exact cues).
  The phrase must occur **verbatim** (case-sensitive) in the beat's `say`, otherwise it warns and falls back to the beat start.
- `src/components/Frame.tsx` — `Panel`, `Chip`, `Stamp` (slam-in stamp text), `Reveal`, `Wordmark`.
- `src/components/CodeBlock.tsx` — `<CodeBlock x y w code fontSize title appearAt keys marks edits strikes />`
  - `keys: [{at, reveal?: nLinesVisible, hl?: [1-based lines], color?, tag?, dim?}]` — typing reveal + gliding highlight bar; `tag` shows in the window bar.
  - `marks: [{line, text, color, from, to?, label?}]` glowing box around a substring. `edits: [{line, text, at}]` replace a line. `strikes: [{line, at}]`.
  - A line that is only underscores (`    ______`) renders as a pulsing blank slot (fill it later with `edits`).
  - Width rule: JetBrains Mono is 0.6 em per char — make `w` ≥ 30 + gutter(≈fontSize*1.8+18) + longestLine*fontSize*0.6 + 30.
- `src/components/CallStack.tsx` — `<CallStack x baseY w events=[{at, op:"push", label}|{at, op:"pop", value}] />` (grows upward from baseY).
- `src/components/LinkedList.tsx` — keyed pointer states, trust box.
- `src/components/Tree.tsx` — `layoutTree(spec, {x,y,w,h})` (+ `fibTree(n)`, `subsetsTree(nums)`, `permsTree(nums)` builders; node ids are path strings, e.g. fib: "r", "rL", "rR", "rLL"…; subsets: "r", "rT", "rS", "rTT"…; perms: "r", "r1", "r12"…), then
  `<Tree layout appear={{id: frame}} values={{id:{at,text,color?}}} marks={{id:{at,color,badge?,until?}}} pruned={{id: frame}} hidden={{id: frame}} cursor={[{at,id}]} edgeLabels nodeW nodeH fontSize />`
  with helpers `revealAll`, `revealByLevel`, `revealByPre`. `layout.pre` = DFS call order, `layout.post` = return order, `layout.levels`.
- `src/components/ArrayRow.tsx` — `<ArrayRow x y values fillAt={{i: frame}} hl={[{at, until?, cells, color, pulse?}]} arcs={[{at, until?, from, to, color?, label?, below?}]} label indices indexLabels cellW cellH fontSize />` (DP tables, arrays, tiles).
- `src/components/Cards.tsx` — `EpisodeTitle` (cold-open title slam), `Counter` (animated number, optional glitch), `PatternCardView`, `MatchCards` (`ids`, `tags={{91:"STRETCH"}}`, `lit`), `Teaser` (next episode), `RankLadder` (rank tiers), `KeyLine` (one big line of text).

## Hard rules
1. Only create/edit files inside `src/episodes/<your ep>/` (plus renders under `out/stills-<your ep>/`). Never edit shared components, `registry.ts`, `Root.tsx`, `script.json`, `layout.json`, or audio. If narration looks factually wrong, report it — don't change it.
2. Drive every animation from the frame (`useCurrentFrame` / `T`) — never CSS transitions/animations, never `Math.random()` (use `rand(seed)`).
3. CSS has no standalone `skew` property — use `transform: "skewX(...)"`. `translate`, `rotate`, `scale` standalone properties are fine.
4. Any absolutely-positioned wrapper at `left:0, top:0` must have `width: 1920, height: 1080`, otherwise its children's text wraps word-by-word. Add `whiteSpace: "nowrap"` to single-line labels.
5. Keep text readable: body ≥ 30 px, labels ≥ 20 px, code ≥ 24 px. Respect the safe area. No element may overlap another unintentionally or run off-frame.
6. Sync to the voice: element X appears when the narrator mentions X (use `T.s`, `T.word`, `T.frac`). Use the `v` notes in script.json as the storyboard.
7. Correctness matters more than flourish: every tree, table, pointer, number and code line must be what the real algorithm does (trace it). Code shown must be valid Python that solves the problem.
8. Semantic colours: red = current focus / active call / broken; mint = returned value / correct; amber = cached / memo hit / attention; cyan = trust (recursive leap of faith). Don't invent new accent colours.
9. Use `Easing`/`prog` eases — snappy (10–16 frame) entrances, no sluggish fades.
10. Scene 1 (cold open) starts with `<EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={...} until={...} />` exactly like EP01. The outro uses `PatternCardView` → `MatchCards` → `Teaser` (EP05: season-finale `RankLadder` instead of a teaser).

## Workflow
From `studio/`:
1. Type-check: `npx tsc --noEmit -p .`
2. Find frames: `node tools/frames.mjs <ep> open.c:end tree.e@0.5 count.d+30 cp:cp2 outro.c:end` (refs: `scene.beat`, `:end`, `@fraction`, `±N`, `cp:<id>`).
3. Render stills (audio muted, isolated bundle):
   `npx remotion render src/dev/<ep>.tsx <ep> out/stills-<ep> --frames=<list> --image-format=png --muted --log=error --concurrency=4`
   (Git Bash: `F=$(node tools/frames.mjs …) && npx remotion render … --frames=$F …`)
4. Look at every PNG (Read tool). Check each scene at its key beats, every checkpoint card, and the outro. Fix overlaps, cut-offs, wrapping, timing, and anything that doesn't match the narration. Repeat until every frame is clean.
   Key-phrase chips: a key is fully visible ~12 frames after `scene.from + beat.from + key.at`; add `--scale=0.5` and
   tile the stills into contact sheets (`ffmpeg -i out/keys/%03d.png -vf tile=3x3 sheet.png`) to check them all at once.
5. Do NOT render the full video — the lead renders all episodes at the end.

## Pacing (set in tools/tts/build_audio.py — narration owner only)
Kokoro speed 0.80 (≈ 132–144 wpm while speaking), each sentence voiced separately and joined with a 0.32 s gap
(0.44 s after a question, 0.22 s inside a "Two. Three. Four." list), short clause pauses lengthened by 0.1 s, 0.6 s after every beat, 0.7 s scene lead and tail,
7 s CHECKPOINT cards. Changing any of these moves every frame in layout.json — scenes that use `T.*` follow automatically;
hard-coded frame numbers do not.
