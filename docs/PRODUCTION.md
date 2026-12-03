# How the videos are made

Everything is code — no video editor, no paid APIs.

```
studio/src/episodes/epXX/script.json      ← YOU EDIT THIS: narration beats (say, key), visual notes, checkpoints, matches, flashcards
        │  tools/tts/build_audio.py (Kokoro TTS, free & offline)
        ├──► studio/public/audio/epXX/*.wav                 narration, one clip per beat (voiced sentence by sentence)
        ├──► studio/src/episodes/epXX/layout.json            frame-exact timings: beats → sentence segments → word onsets, key phrases
        ├──► site/data/episodes/epXX.js                      checkpoints + per-sentence captions + chapters for the website
        └──► studio/src/episodes/epXX/cues.tsx               (EP03 only) its hand-keyed cue table is re-measured
studio/src/episodes/epXX/scenes.tsx       ← the animated scenes (React / Remotion), synced to layout.json
        │  npx remotion render
        └──► site/media/epXX.mp4 (+ epXX.jpg poster)
```

Because the video and the website read the **same** timings, the in-video CHECKPOINT cards and the website's
auto-pause overlay always line up.

## How the narration is voiced (built for listening, not reading)

`build_audio.py` turns every beat's `say` into audio like this:

1. **Sentence by sentence.** `say` is split into sentences (never inside `O(n)`, `e.g.`, `2.7`, `dp[i]`, brackets).
   Each sentence is synthesised on its own and trimmed to its speech, then the sentences are joined with a deliberate
   gap — `SENTENCE_GAP` 0.32 s (`QUESTION_GAP` 0.44 s after a question, so the viewer can think). The result is
   loudness-normalised on its active speech.
2. **Clause pauses.** Silences inside a sentence are matched to its commas / colons / dashes. A clear clause pause
   (≥ 0.14 s) that is still short (< 0.34 s) gets 0.1 s more silence, spliced into the middle of the existing silence —
   never into speech (stop-consonant closures are too short to qualify and are never matched).
3. **Word timing.** Every sentence's start is exact (it is its own clip); words after a matched clause pause are exact;
   words in between are placed by their phoneme counts. These onsets go into `layout.json` and drive `T.word()`,
   the key-phrase captions, EP03's cue table and the website captions.
4. **Pronunciation.** `SAY_FIXES` rewrites only the *spoken* text (`O(n)` → "O of n", `n-th` → "enth", `dp[i-1]` →
   "D P of i minus one", `==`, `len(…)`, `10^9`, `LeetCode`, the variable "a" …). On-screen text and captions keep the original.
5. **Cache.** Each sentence is cached in `tools/tts/.cache/<voice>/` by hash of (spoken text, voice, speed, `SYNTH_TAG`),
   so editing one sentence re-synthesises one sentence; everything else is re-assembled in seconds. `--force` re-voices all.

Pacing constants (top of `build_audio.py`, seconds):

| Constant | Value | What |
|---|---|---|
| `DEFAULT_SPEED` | 0.80 | Kokoro speed (132–144 wpm while speaking; was 0.92 → 161–176 wpm; 0.85 measured 159 wpm) |
| `SENTENCE_GAP` / `QUESTION_GAP` / `LIST_GAP` | 0.32 / 0.44 / 0.22 | silence between sentences of a beat (after a question / between one-or-two-word sentences like "Two. Three.") |
| `CLAUSE_MIN` / `CLAUSE_FULL` / `CLAUSE_TOPUP` | 0.14 / 0.34 / 0.10 | which clause pauses get lengthened, and by how much |
| `BEAT_PAUSE` | 0.6 | after each beat (per-beat `"pause"` overrides) |
| `SCENE_LEAD` / `SCENE_TAIL` | 0.7 / 0.7 | before the first beat / after the last beat of a scene |
| `CHECKPOINT_DUR` / `CHECKPOINT_AFTER` | 7.0 / 0.5 | CHECKPOINT card length / breathing room after it |

### What `layout.json` holds per beat

```jsonc
{ "id": "b", "from": 265, "durationInFrames": 300, "audio": "audio/ep01/why-b.wav", "text": "…",
  "segments": [ { "text": "Reverse of node one …", "c": 0, "from": 1, "durationInFrames": 120, "w": [0.6, 19.8, …] }, … ],
  "key": { "text": "you've lost track", "at": 212, "pos": "top" } }
```
All frames are **30-fps scene frames**. `from`/`durationInFrames` of a beat are scene-relative; everything inside a beat
(`segments[].from`, `w` word onsets, `key.at`) is beat-relative. `c` is the sentence's char offset in the beat text.

### Key-phrase captions (`key`, `keyPos`)

A beat may carry `"key": "<2–6 words>"` — a **verbatim** span of its `say` that carries the point
(`"stop tracing, and start trusting"`). `KeyCaption` (mounted by `EpisodeShell`) shows it as a small HUD chip that eases
in when the phrase is spoken, holds until just after the beat, and is replaced by the next key. It is *signalling*, not a
transcript: on-screen key phrases help learning, a full on-screen transcript next to the visuals hurts (Mayer & Johnson 2008,
"Revising the redundancy principle") — the full transcript is the website's CC track. Rules:
- aim for roughly 50–75 % of spoken beats; skip transitional beats, checkpoint beats, and beats whose words are already big on screen;
- the chip sits bottom-left just above the progress bar (y 950–1002). If the scene uses that corner, add `"keyPos": "top"`
  (top-right, under the HUD bar, y 112–164) — or drop the key;
- it never shows during a CHECKPOINT card or across a scene transition;
- after adding keys, render one still per key and look at them (`verify` recipe in the build guide).

### The 60-fps scene-time rule

`layout.json`, every scene and every helper count in **30-fps scene frames**; the composition renders at **60 fps**.
`src/lib/time.ts` is the only bridge: scenes call `useCurrentFrame()` from there (fractional between whole frames),
`EpisodeShell` maps layout frames to video frames with `toReal()`. `node tools/frames.mjs …` prints **60-fps** frames
ready for `--frames=`.

## Tools

| Tool | What for | Licence / cost |
|---|---|---|
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) via `kokoro-onnx` | Neural narration voice, runs offline on your CPU (~9× real-time) | Apache-2.0, free |
| [Remotion](https://www.remotion.dev) 4 | Videos written in React, rendered to MP4 | Free for individuals and teams up to 3 |
| Python 3.12 venv (`leetcode/.venv`) | TTS + local web server | free |
| Node 24 | Remotion | free |
| Google Fonts: Bebas Neue, Barlow, Barlow Condensed, JetBrains Mono | Typography | OFL, free |

## Common tasks (run from the `leetcode` folder)

**Regenerate narration** after editing a script (only changed sentences are re-synthesised):
```powershell
.venv\Scripts\python.exe -I tools\tts\build_audio.py ep02
```
It prints minutes, words per minute (while speaking and pure articulation), clause pauses lengthened and keys.
Any `T.word("beat", "phrase")` in scene code must still find its phrase verbatim in that beat's `say`
(a missing phrase falls back to the beat start and breaks the sync) — grep the scene files before editing a line.

**Change the narrator** (samples to listen to: `tools\tts\voice-samples\`):
```powershell
.venv\Scripts\python.exe -I tools\tts\build_audio.py all --voice am_michael --force
```
Good voices: `af_heart` (default, best quality), `af_bella`, `am_michael`, `am_fenrir`, `bm_george`, `bf_emma`.
Speed is per-episode (`"speed"` in `script.json`, default 0.80 — see the pacing table above).

**Preview / tweak an episode live** (Remotion Studio, opens in your browser):
```powershell
cd studio; npm run dev
```

**Render one episode** (and its poster):
```powershell
cd studio
npx remotion render src/dev/ep02.tsx ep02 ../site/media/ep02.mp4 --crf=20
npx remotion still src/dev/posters.tsx poster-ep02 ../site/media/ep02.jpg --image-format=jpeg
```

**Re-render everything**: `tools\render_all.ps1` (≈ 2–3 min per episode on a modern CPU).

## Making a new episode

1. Copy `studio/src/episodes/ep05` → `ep06`; rewrite `script.json`: `scenes[].beats[]` with `say` (narration),
   `v` (what should be on screen), optional `"checkpoint": "cpN"`, optional `"key"` / `"keyPos"` (key-phrase caption),
   plus `checkpoints`, `matches`, `flashcards`, `patternCard`. Write `say` for the ear: short sentences (≤ ~25 words),
   numbers and code spelled the way they should be spoken where `SAY_FIXES` doesn't already cover them.
2. Generate the narration (above). This also writes `layout.json` and the website data file.
3. Write `scenes.tsx` with the shared components (CodeBlock, Tree, ArrayRow, LinkedList, CallStack, Cards…).
   Follow `studio/EPISODE_BUILD_GUIDE.md`. Check frames with `node tools/frames.mjs ep06 …` + `npx remotion render … --frames=…`.
4. Register it: `studio/src/episodes/registry.ts`, `studio/src/Root.tsx`, a dev entry in `studio/src/dev/`,
   and add `<script src="data/episodes/ep06.js">` to `site/index.html`. The site lists episodes automatically.
   Season 02 episodes carry `"series": "season02"` in `script.json` (copied to the site payload); the site groups
   episodes by season with `OPT.SEASONS` in `site/js/core.js` (its `upcoming` placeholders on the lobby track
   disappear by themselves once an episode with that number exists). Add its ranked problems to `site/data/problems.js` (with `episode`) and the same id, title,
   difficulty and rating to `studio/src/lib/problems.ts`.
5. Render.

### Boss Raid build-up videos (`raid01`, …)

A raid briefing is an ordinary episode folder (`studio/src/episodes/raid01/`) whose `script.json` carries
`"series": "raids"` and `"raid": "<raid id>"` (e.g. `"fence"`). `build_audio.py` copies both into the site payload
(`series` defaults to `"season01"`). On the site, `OPT.episodeIds()` returns Season 01 only — the plan, lobby,
calibration and matchmaking never see raid videos; `OPT.raidVideoIds()` lists them in their own
**BOSS RAID BRIEFINGS** group on the Briefings page, and the raid page shows a **WATCH THE BUILD-UP** button
(`OPT.raidVideoFor(raid.id)`). Each raid video has its own poster component (`episodes/raid01/poster.tsx`,
`episodes/raid03/poster.tsx`, …), listed in `RAID_POSTERS` in both `src/Root.tsx` and `src/dev/posters.tsx`:
`npx remotion still src/dev/posters.tsx poster-raid03 ../site/media/raid03.jpg --image-format=jpeg`.
Built so far: `raid01` THE FENCE (CF 448C), `raid02` THE ODOMETER (AtCoder EDPC S), `raid03` THE MARKET (CF 865D).
Every number in the narration comes from the verified raid data (`site/data/raids/<id>.js`).
`raid02` also has `compute_numbers.py` next to its script: it computes every on-screen number (and runs every
code listing) into `numbers.json`, which the scenes import; it prints every failed check and exits with an error.
The one measured value (`boss.worstSeconds`, the worst-case run time) changes slightly on every run. New episodes
should copy that pattern. `raid02` is also the first video built on the solver's loop (constraints → brute force →
small cases → reduce → prove → template → stress test): a ring in the corner lights the current step.
