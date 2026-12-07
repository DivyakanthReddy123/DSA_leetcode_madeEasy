# OPTIMAL//  — ranked DSA training in Python

> Climb from **O(n!)** to **O(1)**. A video series + an interactive training site built around one idea from
> games and learning science: keep every problem in your sweet spot — hard enough to grow, winnable enough to keep you hooked.

## ▶ Start here

1. Double-click **`PLAY.bat`** (or run `python tools\serve.py`). Your browser opens **http://localhost:8765**.
2. Pick a callsign and your daily time budget.
3. Play the **12 calibration rounds** → see your starting rank → hit **PLAY**. From then on, PLAY always picks the next best thing.

Progress is saved in your browser (export/import it from ⚙ Settings). Nothing is uploaded anywhere.

### Play on your phone

1. On the PC, double-click **`PLAY-PHONE.bat`** (same as `python tools\serve.py --lan`). It prints an address like `http://192.168.x.y:8765`.
2. **First time only:** Windows Firewall asks whether Python may use the network. Tick **Private networks** only and press *Allow*. (If you missed the prompt: Windows Security > Firewall > allow an app > Python, private.)
3. Phone on the **same Wi-Fi** > open that address (Settings > LOADOUT > *Play on your phone* shows it too).
4. Optional: **Add to Home Screen** (iPhone: Share > Add to Home Screen; Android Chrome: menu > Install app / Add to Home screen) for a full-screen app icon.

Keep the PC window open while you play. Everything stays on your own network; nothing goes to the internet.

### Sync and backups

While served by `tools/serve.py`, every device syncs through the PC to `save/progress.json`: **the newest save wins**,
and a device's first sync never discards its own progress (a brand-new device simply adopts the PC copy). The server keeps rolling
backups in `save/backups/`. If a sync ever replaces progress on a device, Settings shows **RESTORE IT** for the replaced copy.
With `file://` or a plain static server there is no sync; progress stays in that browser (export/import in Settings).

## What's inside

| | |
|---|---|
| **Briefings** (`site/media/ep0X.mp4`) | Season 01 — five ~7-minute animated episodes (1080p, 60 fps), each harder than the last: **Trust the Recursion → The Explosion (memoization) → Choose·Explore·Unchoose (backtracking) → The DP Recipe → Prove It or Lose It (greedy)**. Season 02 — fourteen more (E06–E19): the interview patterns in roadmap order, from two pointers and sliding windows through binary search, stacks, trees, tries, heaps, four kinds of graph, and DP on strings and knapsacks, to intervals and bits, each worked through the same seven-step solver's loop (constraints → brute force → small cases → reduce → prove → template → stress test). Free, offline neural narration at a calm ~140 words/min with real pauses, short **key phrases on screen** as they're spoken, and sentence-by-sentence closed captions (CC). On the site the video **auto-pauses** at every checkpoint and quizzes you before the explanation plays. |
| **Boss Raids** | Three genuinely hard contest problems that look impossible — **THE FENCE** (Codeforces 448C, 1900, recursion), **THE ODOMETER** (AtCoder EDPC S, ≈1800 est., digit DP), **THE MARKET** (Codeforces 865D, 2400, greedy) — each climbed through 4–5 small rungs that add one idea at a time (explanation, worked example, a check, hints, XP), then beaten in an **in-browser Python judge**. Each raid also has a 7–8-minute **build-up video** (`site/media/raid01.mp4` … `raid03.mp4`) with checkpoints; THE ODOMETER's walks through the strong solver's loop step by step, ending with a stress test that catches a buggy draft. Every number and solution is checked against brute force by `tools/raids/<id>/verify.py`. |
| **Calibration** | Adaptive placement (2 rounds × 6 topics) so you skip what you already know. |
| **Ranked** | 161 real LeetCode problems with Elo ratings. The matchmaker queues ~75% win-chance problems (Stretch: ~50%). Only your **first attempt** at a problem is rated (K follows how settled your rating is); rematches are unrated memory checks. Step 1 of every match: **constraints → complexity budget**. Step 2: **name the pattern** — after a briefing's first 3 labelled problems, topic and pattern stay hidden until you submit, you pick the pattern before your first hint, and the matchmaker interleaves look-alike patterns (Career tracks your hit rate). An idea-aware hint ladder (5-minute "new idea?" check-ins, a one-line self-explanation after each hint), coach prompts in **tutor mode**, and **Editorial mode** (staged reveal → re-type it with paste off → the insight you missed becomes a flashcard and hint 1 of the rematch). **Mock contest:** 3 unplayed problems on one 90-minute clock, no hints until it ends; the 1–2 misses nearest your rating become **upsolves** for your next training day. **Mock interview** (the Mock Room): one unplayed problem with its pattern hidden, on a 45-minute clock. You think aloud in a time-stamped log while Claude plays the interviewer through copy-paste prompts. Then you score yourself on 4 axes (communication, problem solving, coding, testing), Claude scores you, and the gap shows how well you read yourself. It opens at ~60 % of Season 2 (with an OPEN ANYWAY); the problem is a rated first attempt, and a miss becomes an upsolve. Ranks are complexity classes: O(n!) → O(2ⁿ) → O(n³) → O(n²) → O(n log n) → O(n) → O(log n) → O(1). |
| **The Range** | Hands-on labs: **Recursion X-Ray** (run Python, see the call tree, predict every return — including the output order on the unwind; wrong answers are matched to the misconception behind them; a base-case drill, an Unfold substitution view, and **Trust mode**: each recursive call becomes a sealed box that returns the right answer, you write only the base case and the combine step — judged one level deep against an oracle, then with real recursion — and then the whole function from a blank editor: Trace → Trust → Write for six functions), **DP Lab** (state first — say what one cell means — then build the recurrence from its pieces and let a brute force judge it on every small input; then fill the table by hand; plus 12 misconception probes), **Break the Greedy** (a rule tournament — call which greedy rules survive, a brute-force judge finds each loser's smallest counterexample, "survived ≠ proven" — plus exchange-argument proofs as Parsons puzzles, and building inputs that defeat greedy strategies), **Stress Test Lab** (brute force vs your fast solution on hundreds of tiny random inputs → the smallest failing input; five bugged presets). |
| **Drills** | 3-minute arcade rounds: **Pattern Flick**, **Defuse** (bug hunt on a timer), **Code Assembly** (faded, adaptive Parsons: one puzzle per pattern template that moves from ordering lines → filling the key token → typing the key line as you solve it cleanly, judged by hidden tests in the browser; the original 14 stay as CLASSIC), **Trace Shot** (fill a trace table, then predict the output), **Constraint Flick** (n + time limit → complexity budget, Python-calibrated), **Template Sprint** (14 core templates typed from memory, hidden tests in the browser, spaced like flashcards), **Compare** (twin problems — name both patterns, call same or different principle, then see it — and two solutions side by side: which is right or faster, and why, with an input that separates them) · the **Python CP idioms** cheat card. |
| **Review** | Spaced repetition scheduled by **FSRS-6** (the memory model that beats SM-2 for ~99.6 % of users on the open benchmark), most-at-risk first: flashcards from every briefing + missing-insight cards + due rematches (upsolves from mock contests and mock interviews first) + due templates, within daily caps (2 rematches + 30 cards). Streaks survive rest days and can be repaired within 48 h. |
| **Career / Plan** | Rating curve, skill hexagon, mastery + calibration panels, a **4-week held-out check** (12 recursion / DP / greedy items you never practise anywhere else, answers never shown, so the trend measures transfer), activity heatmap, your playbook of pattern notes, achievements · daily missions, the match protocol, weekly rhythm, 12-week roadmap. |

## Read next

- **[docs/ROUTINE.md](docs/ROUTINE.md)** — your daily / weekly / 12-week routine.
- **[docs/TOP_CODER_ROI.md](docs/TOP_CODER_ROI.md)** — the strong solver's loop and the highest-ROI skills, in order (start here).
- **[docs/DSA_LEARNING_RESEARCH.md](docs/DSA_LEARNING_RESEARCH.md)** — the best way to learn DSA (3 verified research passes): ten principles, your daily protocol, and the app roadmap.
- **[docs/LEARNING_SCIENCE.md](docs/LEARNING_SCIENCE.md)** — the research behind every mechanic (verified references with DOIs).
- **[docs/CURRICULUM.md](docs/CURRICULUM.md)** — Season 01 in detail, Season 02 (graphs & patterns), then the system-design track.
- **[docs/PRODUCTION.md](docs/PRODUCTION.md)** — how the videos are made, how to change the narrator, how to add episodes.

## Folder map

```
leetcode/
├─ PLAY.bat                 double-click to play
├─ PLAY-PHONE.bat           play on your phone over home Wi-Fi (progress syncs)
├─ site/                    the OPTIMAL// website (plain HTML/CSS/JS — no build step)
│  ├─ media/                rendered episodes + raid videos + posters (1080p60)
│  └─ data/                 problem bank, calibration, routine, episode data (auto-generated), raids/
├─ studio/                  Remotion project that renders the videos (React/TypeScript)
├─ tools/
│  ├─ serve.py              local server: video seeking, --lan for phones, /api/save sync
│  ├─ tts/build_audio.py    narration + timing builder (Kokoro TTS, sentence timing, key phrases)
│  ├─ tts/voice-samples/    listen and pick a different narrator
│  ├─ models/kokoro/        the open-source voice model (downloaded)
│  ├─ raids/<id>/           build.py (raid content) + verify.py (brute-force checks) per Boss Raid
│  ├─ render_queue.ps1      render episodes at 1080p60 in the background (-Episodes "ep01,ep02")
│  ├─ verify_media.py       check a render: format, length, and measured narration sync
│  ├─ motion_audit.py       find pops / flicker / frozen stretches in a render
│  └─ render_all.ps1        regenerate narration + re-render every episode
├─ docs/                    routine, learning science, curriculum, production, MOTION_AUDIT
├─ QA_REPORT.md             what was tested end to end and what was fixed
├─ WORKLOG.md               what was built when
└─ .venv/                   Python environment for the TTS
```

## What isn't in git

The repository holds the code, content, docs and tools. These stay on your PC (see `.gitignore`) because they are large
or personal, and each can be re-created:

| Not in git | Size | How to get it back |
|---|---|---|
| `save/` (your progress + backups) | small | it's yours: back it up with Settings → export, or copy the folder |
| `site/media/*.mp4` (rendered videos; one is over GitHub's 100 MB file limit) | ≈ 770 MB | `tools\render_all.ps1`, or one episode with `tools\render_queue.ps1 -Episodes "ep06"` (Git LFS is installed if you'd rather version them) |
| `studio/public/audio/` (narration) | ≈ 155 MB | `.venv\Scripts\python.exe -I tools\tts\build_audio.py all` |
| `tools/models/kokoro/` (`kokoro-v1.0.onnx` + `voices-v1.0.bin`) | ≈ 340 MB | the model-files release of the `kokoro-onnx` project (Kokoro-82M, Apache-2.0) |
| `.venv/`, `studio/node_modules/` | — | `python -m venv .venv` then `.venv\Scripts\pip install kokoro-onnx soundfile numpy`; `cd studio` then `npm install` |

## Talk to your coach

Every ranked match has copy-paste prompts (Socratic nudge · review my code · teach it back). Or just ask Claude in this
folder: *"quiz me on S01·E03, five questions, one at a time"*, *"I'm stuck on LC 322 — ask me one question"*,
*"grade my solution to 198"*.

## Credits

Narration: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0) via kokoro-onnx · Video: [Remotion](https://www.remotion.dev)
(free for individuals) · Fonts: Bebas Neue, Barlow, Barlow Condensed, JetBrains Mono (SIL OFL) · Problems belong to
LeetCode — summaries here are paraphrased; solve them on leetcode.com. The look is an original tactical-HUD design.
