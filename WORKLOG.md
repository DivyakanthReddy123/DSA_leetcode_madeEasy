# OPTIMAL// work log

## Afternoon block — 2026-11-17, 12:30 pm → 9:00 pm (quality over quantity)

The user's requests for this block, in priority order:

1. **Explainer videos that are easy to follow and smooth**
   - Narration easier to understand: slower default pace (speed ≈ 0.85 instead of 0.92), longer pauses between
     sentences and clauses, pick the clearest Kokoro voice (samples in `tools/tts/voice-samples`), regenerate.
   - On-screen **key-phrase captions** synced to the voice (short phrases, not a wall of transcript) so the audio is
     easy to follow; keep the full CC track in the site player.
   - **60 fps smooth motion** without changing timing (time-remap so scene code keeps 30-fps frame units;
     Sequence/audio offsets scaled; check spring/random helpers with fractional frames). Audit for abrupt pops /
     teleporting elements (ffmpeg scene-change detection inside scenes + targeted stills) and long static stretches;
     fix them. Re-render all five episodes; verify audio sync and durations.
2. **End-to-end QA** of every site feature as a brand-new user (fresh save): onboarding → calibration → lobby/PLAY →
   briefings (video, auto-pause checkpoints, captions, chapters, speed, resume, quiz mode, completion → flashcards) →
   ranked (queue, match, hints, coach prompts, every outcome, rematch scheduling) → review → Range (X-Ray incl.
   Pyodide + predict, DP Lab, Break the Greedy) → Drills (all four) → career → plan/missions/streak →
   settings export/import/reset → phone width. Fix every bug; record results in `QA_REPORT.md`.
   **+ Mobile (user request): make the app work great at phone aspect ratio** — portrait-first layouts, a
   thumb-friendly nav, touch targets ≥ 44 px, Range/Drills touch controls; the briefing player must show checkpoint
   questions even in full screen (custom full-screen container holding video + overlay; on iOS exit native
   full screen when a checkpoint fires); make it reachable from the phone: `tools/serve.py --lan` serves on the home
   network and prints the URL (+ QR code), progress sync between phone and PC through the local server
   (small save API, newest-wins), and a web-app manifest for add-to-home-screen.
3. **New section — BOSS RAIDS** (the user's words: take a problem that *seems impossible but is solvable* —
   e.g. a hard Codeforces problem — and climb to it through much smaller problems, understanding each level
   clearly, until the hard one becomes solvable).
   - Bosses: genuinely hard problems (Codeforces ≈ 2000–2400 or AtCoder hard, e.g. Educational DP Contest
     Z "Frog 3" — DP + convex hull trick; S "Digit Sum" — K has 10,000 digits; or a Codeforces interval-DP /
     greedy+DP problem). **Verify every problem ID, title, link and rating online before using it**; paraphrase
     statements (never copy them) and link to the original.
   - Each raid = 4–6 rungs. Every rung is a much smaller problem that adds exactly ONE idea the boss needs, reuses
     the previous rung, and has: a 1-minute explanation, a tiny worked example, an interactive check (predict /
     fill the table / pick the transition / complete a line), hints, and XP. Rungs unlock in order; the final rung
     assembles everything and beats the boss, with the "why brute force is impossible" moment up front.
   - Every rung's and boss's reference solution is written in Python and tested against brute force on random
     inputs before it goes in the site.
   - Start with **three excellent raids** (mix DP / greedy / recursion; at least one from Codeforces). If time
     allows, one short "build-up" explainer video for a raid.
4. **Stretch:** Season 2 · Episode 06 (graphs: BFS/DFS on grids), following `docs/PRODUCTION.md` and
   `studio/EPISODE_BUILD_GUIDE.md`.

Rules: big independent chunks go to background subagents; check usage (`get_usage`) and pace to avoid the
5-hour limit; keep this log updated; stop starting new work at 9 pm.

## Status

- [x] 1 · Clearer narration + key-phrase captions + 60 fps + smoothness audit + re-render (all five verified)
- [x] 2 · End-to-end QA + fixes (`QA_REPORT.md`) + mobile aspect ratio, phone access, sync
- [x] 3 · Boss Raids section (3 raids) + build-up video for THE FENCE (raid01)
- [ ] 4 · Season 2 · E06 (stretch) — deferred: research now says start Season 2 with linear patterns (see docs/DSA_LEARNING_RESEARCH.md)

## Log
(times are local, EST; from 13:24 on they come from the system clock)
- 04:00 — Season 01 complete: 5 episodes rendered, site + Range + Drills built, docs written. Block scheduled.
- 04:10 — Added the user's requests: Boss Raids section, easier-to-follow narration with captions.
- 12:33 — Block started. Usage 5 % (window resets 13:10). Machine: Ryzen 7 9800X3D, 16 threads.
- 12:40 — Raids pre-registered (nav entry, index.html tags, placeholders) + data contract `site/data/raids/SCHEMA.md`.
  Bosses chosen: **fence** = Codeforces 448C Painting Fence (recursion), **digits** = AtCoder EDPC S Digit Sum
  (digit DP), **market** = Codeforces 865D Buy Low Sell High (greedy + heap regret). Agents verify online.
- 12:42 — 60 fps foundation: `studio/src/lib/time.ts` (scene frames stay 30-fps units; `useCurrentFrame` returns
  fractional scene frames; `toReal()` for Sequences), EpisodeShell/Root/dev entries at 60 fps, frames.mjs prints
  60-fps frames. Verified in-between frames animate. 1080p60 renders at ~35 frames/s (600 frames in 17 s).
- 12:45 — Background agents (file ownership split so nobody collides):
  1. site QA + mobile + LAN/sync + manifest (owns core/app/existing views/CSS/index.html/serve.py)
  2. raids engine UI + Pyodide judge (owns views/raids.js, css/raids.css, worker)
  3–5. raid content fence / digits / market (own data/raids/<id>.js + tools/raids/<id>/verify.py)
  6. narration: speed 0.85, sentence-level synthesis + gaps, sentence `segments` → exact `T.word`, per-sentence
     site captions, key-phrase caption chips (`key` per beat), EP03 cues re-derived (owns tts, timeline.ts, scripts)
  7. motion: fractional-frame safety + measured pop/static audit (`tools/motion_audit.py`) + scene fixes
  Then: final 1080p60 renders of all five episodes (~1 h) + verification.
- 12:58 — `tools/verify_media.py` written: probes codec/size/fps/duration and MEASURES A/V sync by correlating the
  rendered audio with the layout-placed beat WAVs (sanity-checked: reports 0 ms on EP05, catches a fake 60 ms shift).
- 13:10 — Raid **fence** done (CF 448C, rating 1900 verified via page + API): 5 rungs, 21 judge tests, verify.py
  26 groups pass (independent exact solvers, 9 wrong-solution mutants caught). Raid **market** done (CF 865D,
  rating 2400 verified): 4 rungs ("undo ticket" regret trick), 16 tests, all checks pass. I re-ran both verifiers
  (fence also `--online`) and read every rung's text. SCHEMA.md got a Clarifications section (inline code in every
  prose field, 1-based labels, stdin, deep recursion) and the engine agent was told.
- 13:17 — Heartbeat. Usage 15 % six minutes into the new window (≈ 2.5 %/min with 5 agents → would stall work
  until 18:10). Paused the QA agent gracefully (progress → QA_REPORT.md) so narration + motion (which gate the
  CPU-only renders) get the budget; asked all agents to work economically. Resume QA when the video agents finish.
- 13:20 — QA agent paused cleanly: desktop QA of every flow done, ~20 bugs fixed, bottom tab bar + MORE sheet,
  touch targets ≥ 44 px, full-screen checkpoints (incl. iPhone path), LAN serve + `/api/save` sync (21/21 API
  checks), manifest + icons. Left: two-device sync test, fresh-install 404, final screenshots, docs.
  Usage still ≈ 2.7 %/min (23 %) → also pausing the raids engine (priority 3) so narration + motion can finish.
  WRAP-UP TODO: delete test data in `leetcode/save/` before the owner's first real use.
- 13:21 — Raids engine paused cleanly (notes in `site/data/raids/ENGINE_STATUS.md`): hub, raid page, climb tower,
  all 5 check types (order by tap/up-down/drag), hints/XP caps, unlocks, persistence, Pyodide judge (AC/WA/RE/TLE
  with worker restart) all verified at 1440 px. Real raids pass in-browser: fence 21/21 (5,000-deep staircase
  1.16 s), market 16/16, digits 16/16. Left: lobby RAIDS card, 375 px pass, console sweep. Usage 26 %.
- 13:22 — Narration DONE (agent): speed 0.80 (0.85 measured 159 wpm), sentence-level synthesis with 0.32/0.44/0.22 s
  gaps, matched clause pauses +0.1 s, word onsets per sentence → `T.word` exact at sentence starts; per-sentence
  site captions; EP03 cues auto-re-measured; 96 key-phrase chips (48 % of beats, dropped where the words are already
  on screen). wpm while speaking 161–176 → 132–144; episodes 29.4 → 35.6 min total. 836/836 synced phrases still
  found; 40 sync stills + key contact sheets checked (I reviewed `studio/out/narration-qa/final_keys_01.png`).
  Launched two fresh, cheap (Sonnet) finishing agents instead of resuming the 450–500k-token paused ones:
  QA remainder (sync test, fresh-install 404, phone pass, docs) and raids remainder (lobby card, phone pass).
- 13:27 — Raid **digits** done (AtCoder EDPC S "THE ODOMETER"; no official/estimated rating exists — contest is
  unrated — so 1800 is a labelled estimate, compared with CF 1036C=1900 and 628D=2200): 4 rungs, 16 tests, I re-ran
  verify (760 assertions). Added optional `boss.ratingIsEstimate` (SCHEMA + digits build/verify) → UI shows "≈1800 EST.".
- 13:28 — QA remainder DONE: two-origin sync test passed (adopt, newest-wins, stale-never-wins, 409 conflict path,
  first-sync keeps local progress, RESTORE IT); fresh-install console error fixed (`GET /api/save` → 200 null);
  375 px pass on every route: no overflow, no console errors, tab bar never covers content; README/SITE_GUIDE updated.
  WRAP-UP TODO: stop leftover test servers (:8765 old serve.py, :8766, :8798, :8799) so PLAY.bat can bind 8765.
- 13:24 — Raids remainder DONE: lobby BOSS RAIDS card, phone pass at 375/390 (no overflow, all targets ≥ 44 px,
  INDENT/DEDENT buttons for the editor on phones), zero console errors; "≈1800 EST." marker for estimated ratings.
- 13:25 — Motion DONE: fractional-frame hazard fixed (`frameSeed()` for rand jitter, 7 sites); measured audit
  (`tools/motion_audit.py`, `docs/MOTION_AUDIT.md`): clearly visible pops 80 → 11 (7 deliberate), root-cause fixes in
  CodeBlock/CallStack/LinkedList/Tree/ArrayRow/Cards/Frame/CheckpointCard + scenes; 11 full-res 60 fps spot checks
  with 0 pops / 0 flicker / 0 half-frame glitches. tsc passes.
- 13:26 — FINAL RENDERS started (1080p60, crf 20, all five + posters; log `tools/render_log.txt`). Usage 34 %.
- 13:27 — Launched the raid build-up explainer video agent: "BOSS RAID 01 · THE FENCE" (raid01, series "raids"),
  built from the verified fence raid content, plus site integration (own briefings group, raid page button).
  Season 2 E06 is dropped for today (budget) — quality first.
- 13:31 — Render queue made robust: the bash loop could be cut by the 10-min tool limit, so ep02–ep05 now run in a
  detached PowerShell queue (`tools/render_queue.ps1 -Episodes "ep02,ep03,ep04,ep05"`, per-episode output in
  `tools/render_out/`); ep01 keeps rendering in its own process. Checked the raids section myself at 375 px (hub,
  cards incl. ≈1800 EST., fence wall/constraints/examples, climb tower, rung 1) — clean, no overflow.
- 13:47 — Heartbeat. ep02 rendered (647 s, 89 MB) and VERIFIED: h264 1080p 60 fps, 436.65 s = layout, A/V sync
  worst 0 ms over 42 beats; 8-frame contact sheet looks right (3¹⁰ counter settles at 59,049). The orphaned ep01
  render had died without output → re-queued ep01 (detached) alongside ep03 → ep04 → ep05. Usage 42 %.
- 14:25 — All five 1080p60 renders DONE and VERIFIED with tools/verify_media.py: ep01 473.45 s, ep02 436.65 s,
  ep03 417.07 s, ep04 432.53 s, ep05 374.02 s — every one matches its layout and A/V sync worst = 0 ms on every beat.
  Final ep03 motion audit: 7 visible pops (was 32; the big "flicker" at 0:45.9 is the deliberate glitch counter).
  Contact sheets look right. Website player + new ep05 video: checkpoint paused at exactly pauseAt 150.70 s, overlay
  shown; 112 per-sentence captions. Found 7 scene OPENINGS with 2.5–6.5 s of near-empty stage while the narrator talks
  (slower narration stretched them) → launched a scoped fix agent; those episodes get re-rendered after. Usage 58 %.
- 14:31 — Opening-gap fix DONE (agent): each of the 7 openings now shows its main visual ghosted from the beat start
  (ep01 stack slots + count sweep, ep02 ghost fib tree + memo window, ep03 IN/OUT pair + ghost candidates/target,
  ep04 both editors, ep05 jump row); every original cue unchanged; tsc passes; I reviewed the ep01 + ep03 sheets.
  Re-render of all five queued (detached); raid01 video agent is rendering its own episode in parallel.
- 14:45 — Heartbeat. ep01 re-render done + verified (473.45 s, sync 0 ms / 52 beats); ep02–ep05 rendering. raid01.mp4
  exists (agent still finishing). Usage 68 % with 3 h 25 m left in this window → keeping my turns lean until 18:10.
- 14:52 — Raid explainer video DONE: "BOSS RAID 01 · THE FENCE" (raid01, 7.50 min, 873 words, 141 wpm, 4 checkpoints,
  35 key chips, 8 scenes: the wall → R1–R5 → boss code wired to rungs → your turn). Every number from fence.js; the
  on-screen boss code passes all 21 judge tests. I re-ran verify_media: OK, 450.05 s, sync 0 ms / 58 beats; final
  motion audit 2 borderline pops; I reviewed contact sheet final_02. Site: `OPT.episodeIds()` = Season 01 only,
  new `OPT.raidVideoIds()/raidVideoFor()`, BOSS RAID BRIEFINGS group, "WATCH THE BUILD-UP (7.5 MIN)" on the fence raid.
- 15:16 — Heartbeat. Re-renders with filled openings: ep01–ep04 done + VERIFIED (sync 0 ms on every beat, durations
  match); ep05 finishing. No agents running. Usage 71 % (resets 18:10).
- 15:22 — ep05 re-render VERIFIED (374.02 s, sync 0 ms / 33 beats). Re-scan of all six final videos for empty stage
  while speaking: ep03 clean; the few remaining hits are the intentionally dim "ghost" establishing visuals (checked
  by eye: stack slots, memo window, both editors, jump row, raid staircase). VIDEO WORK COMPLETE.
- 15:30 — My regression pass after the raid-video agent's core.js/briefings.js changes: 14 routes (incl. 3 raid
  pages, ep01 + raid01 players) render with 0 JS errors, 0 console errors, no overflow; `OPT.episodeIds()` = Season 01
  only, `raidVideoIds()` = [raid01]; phone width: BOSS RAID BRIEFINGS group + raid01 player look right; a cleared
  device adopted the server save (sync working). Cleanup: stopped the 3 leftover test servers (8765/8766/8799) so
  PLAY.bat can bind 8765; `leetcode/save/` does not exist (no test data). WRAP-UP TODOs done.
- 15:36 — README updated (Boss Raids row, 60 fps / key phrases / CC in Briefings, raid video, new tools + folder map).
  PLAN for the rest of the block: usage 72 % until the 18:10 reset, so no new agent before then (it would hit the cap).
  At the 18:12 heartbeat: launch a build-up video for THE MARKET (raid02; content already verified; same proven
  pipeline as raid01) → render → verify_media/motion_audit → my review → wrap-up by 21:00.
  Season 2 E06 stays out of scope today: it needs a new "graphs" topic across ratings/calibration/ranked/radar,
  too much to do well in the time left.
- 15:46 — Changed plan: launched THE MARKET video agent now (raid03, modelled on raid01) instead of waiting — unused
  window budget expires at 18:10 anyway; if the agent hits the cap it stops and I resume it after the reset. Usage 77 %.
- 16:15 — Heartbeat. raid03 agent has script/narration/layout + scenes (75 KB) after 30 min. Usage 89 % → likely cap
  ~16:40. AT 18:12: if the raid03 agent stopped on the usage limit, resume it (SendMessage) and then review its output.
- 16:45 — Heartbeat. raid03 first full render exists (16:39, 88 MB); agent is fixing motion-audit findings. Usage 98 % → cap imminent; resume at 18:12.
- 17:15 — Heartbeat. raid03 agent DONE (7:12, sync 0 ms, 16/16 boss tests, site wired). Usage at 100 % until 18:10 → my own review of raid03 + final wrap-up after the reset.
- 17:45 — Heartbeat: waiting for the 18:10 usage reset (100 %); nothing running.
- 18:10 — Window reset. NEW USER REQUEST (with Apple Fitness + Valorant screenshots): Apple-style subtle 3D gradient on
  solid fills; a subtle, seamless glow where it matters most; the Valorant player-name font and role-based fonts;
  "our app should be an immersive experience".
- 18:40 — FINISH LAYER DONE (site): `site/css/depth.css` (loaded last). Depth = universal "lit from above" overlay
  (warm pale-yellow light on top → hue drifts toward the light, cool deep-blue shade below, 1 px rims on shapes
  ≥ 18 px) on ~70 inventoried solid fills; light-only on dots/pips/slim bars; hairlines stay flat. Prototyped and
  tuned against flat versions first. Glow = inner luminance on filled buttons (+hover), a soft aura only around each
  screen's main action (lobby CTA wrapper `.cta-aura`; rows holding a single button), light at the tip of progress
  fills, faint light on titles/tier/hero numbers, ambient stage light at the top of pages. Type system = Valorant's
  roles: DISPLAY Bebas Neue (Tungsten role, unchanged — also matches the videos), HEAD/BODY = DIN via Windows'
  Bahnschrift (SemiCondensed for labels so widths hold; Barlow fallback on phones); player name = mixed-case DIN;
  stat values = DIN tabular numbers. Valorant's DIN Next/Tungsten are licensed, so not bundled. Verified: 12 routes
  at 1280 and 375 px — no overflow, no JS errors; lobby/career visuals checked. SITE_GUIDE.md documents it.
- 18:45 — raid03 (THE MARKET video) VERIFIED by me: verify_media OK (432.51 s, sync 0 ms / 48 beats), 8-frame sheet
  from the final mp4 looks right. Told the user where the videos are (site/media; PLAY.bat → Briefings).
- 18:46 — Heartbeat. All block items done (E06 deferred). Waiting on the user's answer about giving the videos the same finish (~80 min of re-renders). Saved the user's design taste + project state to memory. Usage 7 % (fresh window).
- 18:47 — User: "Yes, videos too". VIDEO FINISH: `studio/src/lib/finish.css` (same lit-from-above light on every SOLID
  palette fill, matched via the serialised inline style `background: rgb(...)`; light only, no rims) imported in
  Root + all dev entries + posters; glow on the HUD progress line and the slash-wipe blade (Frame.tsx). Proven on a
  frame (scene-number box: flat red → lit coral/crimson). Fonts in videos unchanged (would shift timed layouts).
  18:49 — all 7 videos re-rendering in two detached queues (ep01,ep03,ep05,raid03 | ep02,ep04,raid01).
- 18:52 — User: cut-corner borders look broken ("endings of the box cut"), hover border should use the card's OWN
  colour (not red), and the cuts feel too sharp — wants SAMPLES before implementation. Found Chrome 156 supports CSS
  `corner-shape` (bevel / superellipse): borders + glows follow the cut natively. Built 4 options from clones of the
  real cards (A now · B clean cut · C soft cut · D round) → `docs/samples/corner-options.png`, sent for approval.
- 18:57 — User chose C · SOFT CUT. `tools/gen_softcut.py` parses all site CSS (incl. @media) and generates the soft-cut
  block in depth.css: 114 cut rules → clip-path none + border-radius on the cut corners + corner-shape
  superellipse(0.45) (rounded fallback elsewhere); card-sized cuts get overflow:clip EXCEPT scroll containers (modal,
  MORE sheet, checkpoint card keep scrolling — caught before shipping); 9 full-size overlay pseudo-elements follow the
  shape; 1 phone media reset kept square. Hover border now uses the card's own colour (+ soft glow); selected mode card
  glows in its colour. Verified: hovered Market card = mint border following the soft corners; Standard selected =
  red border around the corners; Focus hover = its own cyan; 11 routes at 1280 and 375 px: no overflow, no errors;
  MORE sheet still scrolls.
- 19:15 — Heartbeat. Finish re-render: ep01 + ep02 done and VERIFIED (sync 0 ms; 473.45 s / 436.65 s); the finish is visible in the real video (lit scene-number box). ep03/ep04 rendering, then ep05/raid01, raid03 (~19:40).
- 19:21 — User: briefing thumbnails look off — the big "01/02" overlay sits on the poster's tagline. Fixes: (1) the number
  is now the episode's own number (it showed the list position: E05 said "02"); (2) a feathered, dimmed blur of the
  poster's bottom-left corner sits behind the number (a blurred copy of the poster via `--poster` + radial mask; a
  first try with backdrop-filter showed hard edges on phones and also blurred the title — replaced), capped below the
  poster's red line so titles stay crisp. Verified at 1100 and 375 px.
- 19:36 — FINISH RE-RENDER COMPLETE: all 7 videos (ep01–ep05, raid01, raid03) re-rendered with the depth finish + glow
  and VERIFIED with verify_media: durations = layout, A/V sync worst 0 ms on every beat of every video. Spot frames:
  lit scene-number boxes, glowing progress line, fence planks with the subtle depth.
- 19:45 — Heartbeat. Final regression pass after the evening's CSS changes: 12 routes at 1280 px — no overflow, 0 errors; checkpoint overlay on ep04 paused at its time (237.05 vs 236.83 s), question shown on the soft-cut card (still scrollable). (An ep02 test didn't pause only because that test profile already answered ep02 — by design.)
- 19:50 — User: "research heavily on the best approach to learn DSA ... whatever can help us and our app". Launched 3 parallel research agents (verified sources only): A CS-education science of DSA (recursion/DP/greedy, tracing→writing, visualization, metacognition) · B adaptive practice tech (FSRS vs SM-2, Elo per Pelánek, knowledge tracing, mastery, difficulty, gamification) · C practitioner/competitive training (USACO Guide, Codeforces practice rules, NeetCode/Grind/Blind roadmaps, UMPIRE, editorial policy, Season 2 order). Raw notes → docs/research/; synthesis → docs/DSA_LEARNING_RESEARCH.md.
- 20:14 — Heartbeat. Research C (practitioner methods, 25 sources) done → docs/research/C_practitioner_methods.md; A (CS-ed science) and B (adaptive practice) still running; synthesis follows.
- 20:19 — RESEARCH DONE (3 verified passes, 140+ references): docs/research/A_cs_education.md (14 findings),
  B_adaptive_practice.md (FSRS-6 spec + test vectors, Elo v2, mastery gate), C_practitioner_methods.md (25 sources,
  Season 2 order, daily protocol). Synthesis: docs/DSA_LEARNING_RESEARCH.md — 10 principles, the learner's protocol,
  what the app already gets right, and ONE deduplicated 17-item roadmap in 3 phases. Fixed a real bug the research
  found: SRS.gradeFromScore mapped struggled wins (≥0.85) to "Easy" → now clean=Good, struggled/1 hint=Hard,
  2+ hints/solution/forfeit=Again. README links the new doc.
- 21:00 — BLOCK END. Final checks: all 7 videos pass verify_media (sync 0 ms) and load + play in the browser
  (1920×1080); 10 routes load with 0 errors; heartbeat cron 2bfe7c67 cancelled; test servers stopped (port 8765 free
  for PLAY.bat); no test data in save/. QA_REPORT.md has an evening section.

## Block summary (12:30 → 21:00)
Done: 60 fps re-renders with calmer narration (~140 wpm), key-phrase chips, per-sentence CC, smoothness fixes and
filled scene openings · full site QA (~20 bugs) + phone layout, LAN play and sync, home-screen app · Boss Raids
(fence / digits / market, verified vs brute force) + build-up videos for fence and market · finish layer (depth,
glow, DIN typography, soft-cut corners, own-colour borders, thumbnail fix) on site and videos · DSA learning research
(3 verified passes) + roadmap; SRS grade bug fixed.
Left: research roadmap Phase 1–3 (awaiting go-ahead) · Season 2 (linear patterns first) · digits raid video ·
real-device phone testing.
- 21:05 — User approved: start Phase 1 of the research roadmap NEXT SESSION (docs/DSA_LEARNING_RESEARCH.md §4, items 1–6). Recorded in memory.
- 21:15 — User direction: "teach like a top coder (tourist or more), best ROI". Wrote docs/TOP_CODER_ROI.md (the solver's loop, constraint→complexity table, ROI-ranked skills, core templates, app additions: Constraint Flick, Stress Test Lab, Template Sprints, Python idioms card). Forwarded to the optimal-next session (after Phase 1, before raid02); saved to memory; README links it.

## Next session — 2026-11-17 (late): research Phase 1 → raid02 video → Season 2
- 22:15 — Started. Usage 80 % (window resets 23:10) → no subagents; read the worklog, the three research reports
  and the site code first.
- 22:55 — **PHASE 1 DONE + VERIFIED** (items 1–6 of docs/DSA_LEARNING_RESEARCH.md §4; QA_REPORT.md "Research roadmap
  Phase 1"; Node unit test 26/26; browser at 1280 + 375 px, 0 console errors):
  1. Only a problem's FIRST attempt is rated (`OPT.player.rate` without `k`); rematches and replays are UNRATED
     (found screen, HUD label, result card, "—" in histories); matchmaking prefers unseen problems.
  2. Hint ladder v2: 5-min "new idea?" check-ins (two no's → next hint early), a required one-line self-explanation
     before the next hint, live coach prompts in TUTOR MODE (hints/questions only; code review after the match).
  3. Editorial mode: 4 staged reveals with "try again first?" → wins locked (STUDIED, 15 %) → blank editor, paste
     blocked → ACCEPTED (self-reported LeetCode verdict, needs 3+ typed lines) → required missing-insight note →
     flashcard `i:<pid>` due tomorrow + hint 1 of the rematch. Optional insight line on other hard results.
  4. Predict-first: X-Ray PREDICT on at every visit (watch mode = this visit only); DP Lab REVEAL needs a guess;
     AUTO-PLAY → WATCH MODE; Trace Shot trace tables for 9 snippets (`tools/trace_tables.py`, values from
     sys.settrace runs) before the options, shot clock starts after CHECK.
  5. Elo v2: K = 20 + 44·u, u −1/40 per rated first attempt, +1/30 per day away (B §2.2); migration u = 1 − games/40;
     calibration u = 0.95; checkpoints / raid bosses keep their fixed K and don't touch u. Not done: B's time
     multiplier, and per-problem topic weights (`rate({topics})` supports them; no problem uses them yet).
  6. Streaks derived from the activity log: ≤ 2 rest weekdays (default Sunday) bridge the chain; a missed day can be
     repaired within 48 h by one extra session on a single day; lobby banner, hollow flame "n!", Plan → STREAK card.
  Also: career "Win rate" → "Unaided win rate" (it already counted only hint-free wins), routine hint-ladder text,
  two new "why it works" principles (Bastani et al. 2025; Koriat & Bjork 2005/2006 + Marwan et al. 2019).
- 22:58 — Peer session forwarded the owner's new direction ("teach like a top coder, best ROI", docs/TOP_CODER_ROI.md):
  build its §3 additions BEFORE raid02, highest ROI first. Paused at 93 % usage until the 23:10 reset.
- 23:35 — **TOP_CODER_ROI ADDITIONS DONE + VERIFIED** (QA_REPORT.md "TOP_CODER_ROI additions"; 1280 + 375 px, 0 errors):
  1. **Stress Test Lab** (Range lab 04, `js/views/stress.js`): generator + brute force + fast solution, sizes 1…n with
     100 tests each in Pyodide through the new shared runner `js/pyrun.js` (the raid judge worker; killed and restarted on a
     15 s time limit); the first mismatch = the smallest failing input. 5 bugged presets (Kadane init, first-True range,
     greedy coins, sliding-window left edge, meetings sorted by start) + YOUR OWN. `tools/check_stress.py` runs the same
     driver over 200 seeds: every bug caught at its smallest size, every fix passes 800/800.
  2. **Constraint Flick** (drill 5): n + time limit → the slowest class that still fits, Python-calibrated (≈ 10⁷ steps/s);
     20 curated cases, served only when the call is clear (Node test); feedback shows the step counts; budget table.
  3. **Template Sprint** (drill 6): 14 core templates (subagent-written `data/templates.js`, verified by
     `tools/check_templates.py` against brute force on 400 random inputs each) typed from memory, paste off, hidden tests
     in Pyodide, graded like flashcards (`t:<id>`); new ones are studied first; Review → TEMPLATES tab.
  4. **Python CP idioms card** (`data/idioms.js`, 12 snippets, outputs are real stdout) in the Drills hub + sprint briefing.
  5. Match protocol step 1 = CONSTRAINTS → budget (routine, Plan, match HUD budget field → coach prompts + note).
  Three bugs found and fixed in QA (printed "null", uppercase O(N²), sprint times sharing `best`).
- 2026-11-18 01:40 — **raid02 THE ODOMETER BUILD-UP VIDEO DONE + VERIFIED** (QA_REPORT.md "raid02"; built by a background
  agent 23:40 → 01:21, then re-checked here). 7:57 at 1080p60, 7 scenes (The Wall, rungs 1–4, The Boss, Your Turn),
  53 beats, 4 checkpoints (a pre-question + 3), 6 flashcards. First video built on the **solver's loop**: a 7-step ring
  in the corner lights the current step (constraints → brute force → small cases → reduce → prove → template → stress
  test); the stress-test scene catches a draft that forgot "K itself" (test 8, K = 1616, D = 7: 227 vs 228; shrunk to
  K = 1, D = 1). Every on-screen number comes from `studio/src/episodes/raid02/compute_numbers.py` → `numbers.json`
  (ALL NUMBERS CHECKED; digits.js untouched). My own independent check (fresh brute force + top-down DP): 31/31, including
  the on-screen boss code against all 19 verified cases. verify_media: sync worst 0 ms over 53 beats; motion audit
  2 pops / 7 flickers / 0 static (two are the intended stamp slams). Site: Briefings R2, player checkpoints, raid page
  "WATCH THE BUILD-UP", Review cards; 1280 + 375 px, 0 console errors. Fixed in QA: Briefings showed the estimated
  rating as a plain "1800" → "≈1800 EST." like the raid page. PRODUCTION.md "Built so far" updated.
  Not done: nobody has listened to the narration yet (only the spoken-text rewrites were checked).

## Season 02 starts — 2026-11-22
- 17:20 — **S02 · E06 "SQUEEZE & SLIDE" (two pointers & sliding window) DONE + VERIFIED** (QA_REPORT.md "S02 · E06").
  The first Season 02 episode, built on the solver's loop (the 7-step ring lights each step): constraints (LC 167,
  3·10⁴ numbers → 4.5·10⁸ pairs ≈ 45 s in Python → budget O(n)) → brute force oracle → small cases (a 15-pair grid
  where each check deletes a row or column: 5 checks) → reduce → prove / break (the discard argument; unsorted
  [1, 3, 2] breaks it; Container With Most Water → 49) → slide (LC 3, monotone validity, the last-seen map) →
  two templates → stress test (a draft without `max` fails first at size 4, 'baab', 3 vs 2 — the same bug as the
  Stress Test Lab preset). 7:57 at 1080p60, 140 wpm, 4 checkpoints, 6 flashcards; built by a background agent from
  my brief, numbers in `studio/src/episodes/ep06/compute_numbers.py` (ALL NUMBERS CHECKED).
  Fixed after review, then re-rendered once: all four checkpoint answers were option B (my brief listed them that
  way) → now C, D, B, A (the 0/1/3/4 one keeps numeric order); a ~2 s empty stage before the variant cards → the
  finished window trace now holds until they arrive. Site: Season 02 group on Briefings, the lobby track shows the
  season of your next briefing (E07–E10 as dimmed SOON placeholders), `OPT.SEASONS` in core.js; 6 new ranked
  problems (125, 167, 567, 424, 42, 76 — each final hint checked against brute force on 3,000 random inputs) and
  3, 11, 15, 121 tagged to the episode: 76 problems, all rated under Foundations (ratings, calibration and the
  hexagon unchanged). CURRICULUM.md: Season 02 reordered to research C(b) (linear patterns → trees → graphs).
  Not done: nobody has listened to the narration; motion audit still lists 4 weak pops and 3 low-motion stretches.

## 2026-12-02 — gems, git, hidden labels, E07
- 22:10 — **Gem icons** (owner's request, from a screenshot of an Apple-style health app's glossy status buttons):
  `site/css/gems.css` + `OPT.ui.gem()`: coloured aura, body gradient, glow rising from the bottom edge, top sheen,
  rims, embossed white glyph — reshaped to our soft cut at the owner's OK. On the lobby game modes (now 6 tiles, 2 × 3),
  the drill modes and the phone MORE sheet. Sample: `docs/samples/gems.html`.
- 22:20 — **Git**: the project is a repository now (`main` = the import, `dev` = ongoing work), pushed to
  github.com/DivyakanthReddy123/DSA_leetcode_madeEasy after the owner's one-time sign-in. Conventional Commits from here
  on. Big media, narration, the voice model and `save/` stay out (README "What isn't in git").
- 22:30 — **Research Phase 2 #7 — hidden labels + "name the pattern"** (B §2.3.3, C F2): 14 pattern families
  (`OPT_DATA.patternFamilies`, `tools/check_patterns.js`); the first 3 problems after a briefing stay labelled, then the
  match hides topic / briefing / pattern and asks you to name the family before hint 1; graded on the result screen;
  interleaving (no 3 in a row from one family, ×1.5 for look-alikes); Career → PATTERN CALLS.
- 22:00 → — **S02 · E07 "Binary Search the Answer"**: examples checked in Python (Koko [3, 6, 7, 11], h 8 → 4; the
  30-speed halving in 4 checks; the `hi = mid - 1` draft caught at test 8 on piles [7], h 4), 6 new ranked problems
  (74, 153, 981, 875, 1011, 410; hints checked against brute force), video being built by a background agent.

## 2026-12-03 — E07 done, FSRS-6
- 07:45 — Window reset; the E07 agent (stopped by the usage limit at 01:20) resumed and finished. New standing rule from
  the owner: stop starting work at 50 % of the 5-hour window and resume automatically after the reset (a session
  cron checks twice an hour; memory `feedback-auto-resume-after-limit`).
- 08:30 — **S02 · E07 "Binary Search the Answer"** verified + committed (8:12, sync 0 ms, 0 pops; numbers re-checked;
  the agent fixed three checkpoint options that had a second right answer). QA_REPORT.md "S02 · E07".
- 08:35 — **Research Phase 2 #8 — FSRS-6** replaces SM-2-lite (`site/js/fsrs.js`, the research's test vectors pass in
  `tools/check_fsrs.js`): at-risk-first queue, 90-day cap for problems, an append-only `state.revlog`, `forecast()`,
  migration of existing cards on load. Not yet: retiring a problem after 3 clean solves (+ sibling problems), the
  20-rematch calibration multiplier.

- 09:00 → 13:10 — **S02 · E08 "Stacks & Monotonic Stacks"** (7:50, sync 0 ms, 0 pops) and **Research Phase 2 #9 —
  Recursion X-Ray v2** (return-phase predictions with an output-order question, wrong options matched to the mental
  model behind them + a saved tally, a base-case drill, an Unfold substitution view; `tools/check_xray.py` 991 checks)
  verified and committed. Both agents were cut off by the usage limit once and resumed after the reset. The owner
  corrected the usage rule to "use the whole window" (no 50 % stop). Next: FSRS rematch retirement, DP Lab v2,
  Greedy Lab v2, S02 · E09 "Trees Think Recursively", X-Ray Trust mode.

- 17:45 → 19:30 — **Research Phase 2 #10 — DP Lab v2** (state first, recipe judged by a brute force, 12 misconception
  probes; `tools/check_dp_lab.py` 12,639 checks) and **S02 · E09 "Trees Think Recursively"** (7:44, sync 0 ms, 0 pops;
  8 new tree problems, all 17 tagged; hints checked on 2,000 random trees) verified and committed; a new "Tree BFS (level
  order)" pattern family for 102 / 199. Greedy Lab v2 (#11) is being built by an agent. Next: Greedy Lab v2, FSRS
  rematch retirement, X-Ray Trust mode, S02 · E10 "Tries".

- 23:45 → 01:10 — **Research Phase 2 #11 — Greedy Lab v2** (rule tournament judged by a brute force with "survived ≠
  proven", exchange-argument Parsons proofs, misconception tally; `tools/check_greedy_lab.py` 728,259 checks) and the
  **rematch ladder** finishing #8 (retire after 3 clean due rematches on different days, sibling problems, 20-review
  calibration multiplier; `tools/check_rematch.js`) verified and committed. All three lab upgrades (X-Ray, DP, Greedy)
  are in. E10 "Tries" is being built. Next: #12 mastery gate + calibration panel, then E11 "Heaps & Top-K".

## 2026-12-04 — E10, mastery + calibration, E11
- **S02 · E10 "Tries"** (5:41; 208, 211, 212; a new trie family) and a fix to E09's tree-bank check; **Research Phase 2
  #12 — mastery gate + calibration panel** (Career MASTERY / CALIBRATION, a gentle Plan/lobby note; `check_mastery.js`);
  **S02 · E11 "Heaps & Top-K"** (7:57; 7 new heap problems + 347; a new heap family; 106 problems) — all verified and
  committed. Agents were cut off by the usage limit several times and resumed after each reset. Next: S02 · E12
  "Flood the Map", X-Ray Trust mode, comparison modes / faded Parsons (#13).

## 2026-12-05 — E12, the season track; E13 and comparison modes started
- **S02 · E12 "Flood the Map"** (8:02; 200, 695, 547, 133, 994, 130, 417, 127; a new "Graph DFS / BFS" family;
  114 problems) — verified and committed. 547 left E14's planned list (E14 re-solves it with Union-Find).
- **Lobby season track** fits a long season: rows of five with the next planned episodes dimmed on desktop, the 4 nodes
  around the next briefing on phones; `OPT.SEASONS` lists E13–E19 as planned. CURRICULUM's E10 row is now marked built.
- Started (agents): **S02 · E13 "Order of Operations"** (topological sort) and **research #13 — comparison modes +
  faded / adaptive Parsons** in Drills.
- **FSRS daily caps + time-aware grading** (research #8 finished): 2 rematches + 30 cards a day, most at risk first,
  with SHOW ALL DUE; a clean solve over 1.5 × the target time is Hard, and FELT EASY (≤ 0.6 × target) regrades a Good
  review to Easy. `tools/check_srs_daily.js`.
- **4-week held-out check** (research #17): 12 recursion / DP / greedy items used nowhere else, in Career section 04 and
  the `#/probe` view; answers never shown. `tools/check_probes.py`.
- The usage limit stopped both agents at ~00:55; they were resumed at 04:21 after checking their files on disk.
- **Research #13** — faded, adaptive Code Assembly (14 per-pattern puzzles, L1–L3, structural help first) and the
  COMPARE drill (17 twin pairs, 14 solution pairs) — verified and committed. **S02 · E13 "Order of Operations"**
  (8:21; 207, 210, 2115, 1462, 802, 2050; a new topo family; 120 problems) — verified and committed.
- Started (agents): **X-Ray Trust mode** (the last piece of #9) and **S02 · E14 "Who's Connected?"** (Union-Find).
- **X-Ray Trust mode** (research #9 done): sealed recursive calls, typed base case + combine judged one level deep then
  with real recursion, Trace → Trust → Write for 6 functions. **S02 · E14 "Who's Connected?"** (7:55; 684, 1319, 990,
  721, 1584, 947; a union-find family; 126 problems). Both verified and committed.
- Usage: the user capped each 5-hour window (80% here, 60% in another session's note — the stricter 60% applies); a
  5-minute monitor pauses agents (research #14's contest + upsolve agent is paused mid-test with its edits on disk)
  and a one-shot job resumes them after each reset.

## 2026-12-06 — research #14 (mock contest + upsolve queue); S02 · E15 started
- After the 23:20 reset the 5-minute monitor came back on and the paused #14 agent was resumed (its uncommitted edits
  were scanned first). **Research #14 — mock contest + upsolve queue** is done: Ranked's MOCK CONTEST mode (3 unplayed
  problems at ≈ 75 / 50 / 35 % on one 90-minute clock, any order, no hints/editorial/coach until it ends; opened =
  a rated first attempt, still unsolved at the end = a rated loss, unopened = back to the pool), a summary with an
  UPSOLVE QUEUE (the 1–2 misses nearest your rating, never > 200 above, due on your next training day), Review's
  UPSOLVE tab (straight into Editorial mode; first in the 2-rematch cap — each is the miss's own rematch card), a
  Saturday nudge in Plan. One shared `recordMatch` now records every ranked result. `tools/check_contest.js` (113).
- Lead fixes on top: Career lists the two contest awards (CONTEST DEBUT, FULL CLEAR) instead of auto-named tiles; the
  lobby's main button resumes a running contest (RESUME CONTEST · minutes left) or opens a timed-out one (SEE RESULTS);
  the mode cards' SELECTED tag moved up 5 px so it clears the longer MOCK CONTEST title.
- Started (agent): **S02 · E15 "The Weighted Road"** (Dijkstra with a heap; when BFS stops working).

## 2026-12-06 — S02 · E15 "The Weighted Road"; research #16 started
- The 04:25 resume job fired at 14:51, when the app was next open (the window had long reset). The 5-minute monitor came
  back on, and the paused E15 agent was resumed after its uncommitted edits were scanned.
- **S02 · E15 "The Weighted Road"** is done: Dijkstra with a heap, worked on LC 743. The solver's loop, step by step:
  - constraints
  - a Bellman-Ford baseline
  - the smallest graph that fools BFS, found by exhaustive search: 3 nodes, `[[1,2,1],[2,3,1],[1,3,3]]`; BFS says 3,
    the true time is 2
  - Dijkstra by hand on 5 nodes
  - reduce: BFS is Dijkstra when every edge costs 1
  - prove: a popped time is final because no edge is negative, and one negative edge breaks it
  - template: skip stale entries; minimax and stop-limit variants
  - stress test: the draft finalises a node on push, E12's habit. First mismatch at test 137 of 500,
    `[[1,3,3],[3,2,1],[1,2,7]]`: the draft says 7, Bellman-Ford 4.
  - 7:58 long, 142 wpm, 4 checkpoints, 6 flashcards.
- 7 new problems (bank 126 → 133): 743 (1650, an estimate), 787, 1514, 1631, 1976, 778 and 2290 (STRETCH). Ratings
  are zerotrac's, rounded to 50.
  - New pattern family "Shortest path (Dijkstra)" (Dijkstra / Bellman-Ford). Its look-alikes: BFS, heaps, 2-D DP.
  - `tools/check_hints_ep15.py` checks every hint-3 solution against oracles that never use a heap.
- Lead fix: Kokoro reads "Dijkstra" as DAYK-struh, so a say-fix in `build_audio.py` respells it for the voice only.
  The caption the agent had respelled ("Dikestra") reads Dijkstra again. The rebuild synthesised 0 sentences, so the
  audio and timings are unchanged.
- Started (agent): **research #16 Mock Room**, a 45-minute think-aloud interview on a hidden-pattern problem, with
  Claude as the interviewer through copied prompts and a 4-axis rubric.

## 2026-12-06 (evening) — research #16 Mock Room; S02 · E16 started
- After the 19:50 reset the monitor came back on. The paused Mock Room agent's edits were scanned (its `depth.css`
  change is only the block `gen_softcut.py` regenerates for the new `.mk-ph` cut), then the agent was resumed.
- **Research #16 — Mock Room** is done (`#/mock`; Ranked's fifth mode card, MOCK INTERVIEW):
  - the pick: one unplayed problem from briefings you've watched, ≈ 55 % to win (a bell curve, Medium preferred),
    never one whose title names a pattern (12 of 133 today), a seeded draw among the 4 best fits; one reroll, fixed
    for the day so reloading can't buy more
  - a 45-minute clock kept from the start time (it survives reloads and keeps running with the tab closed), an UMPIRE
    phase strip (5 / 10 / 20 / 10 min), a time-stamped think-aloud log and a code box (Tab = 4 spaces)
  - Claude as the interviewer through 5 copy-paste prompts (START, I'M STUCK, CHECK MY APPROACH, WRAP UP, SCORE ME).
    None names the pattern, topic or family, checked for all 121 problems that can be picked. Each I'M STUCK copy is
    a hint; a re-copy within 30 s isn't counted twice
  - the debrief: score yourself on 4 axes first, then Claude (paste its SCORES line); yours lock once Claude's are in;
    the gap, the outcome (SOLVED / PARTIAL / NOT SOLVED) and an optional pattern call
  - recorded through Ranked's shared `recordMatch` as a rated first attempt (PARTIAL is a new outcome scoring 0.35);
    a miss becomes an upsolve; Ranked and contests wait while an interview is open
  - opens at ⌈60 % × Season 2's planned briefings⌉ = 9, with OPEN ANYWAY. The lobby resumes or scores an open
    interview, Plan nudges every 7 days (not on rest days), and Career has a new section 05 MOCK ROOM (interviews
    toward the 5 before real ones, the last rubric, a trend per axis, the calibration gap); 2 awards, FIRST INTERVIEW
    and FULL LOOP
  - `tools/check_mock.js` (133 checks), independent of the bank's size
- Lead fixes on top: COPY SCORE ME no longer gets the main-action glow (FINISH has it); `.mk-note`'s margin reset no
  longer swallows `.mt-s`; Review's upsolve card rounds the interview time like the results screen (01:29, not
  01:28); Review's empty UPSOLVE state mentions interviews too.
- Started (agent): **S02 · E16 "Two Strings, One Table"** (2-D DP on two strings: LCS, edit distance, counting and
  yes/no variants).

## 2026-12-07 — S02 · E16 "Two Strings, One Table"; two Mock Room fixes
- The 00:55 resume job fired after the reset. The 5-minute monitor came back on; the paused E16 agent's files were
  scanned (7 new problems, unique ids, topic "dp", "2D" patterns) and the agent was resumed.
- Lead fixes while it rendered:
  - nav: views without a tab of their own light the tab they live under (`#/mock` → RANKED, `#/probe` → CAREER,
    `#/calibration` → PLAY), on desktop and in the phone tab bar (88bb73f)
  - Ranked: SPEEDRUN no longer fires from a Mock Room interview, a 45-minute think-aloud; its win awards still count
    (59599cb)
- **S02 · E16 "Two Strings, One Table"** is done: 2-D DP on two strings, worked on LC 1143. The solver's loop, step by
  step:
  - constraints: both strings up to 1,000 letters
  - brute force: every subsequence of one string checked against the other (2ⁿ × m)
  - small cases: bread × beard by hand, one index per prefix, row 0 and column 0 for the empty prefix; the corner is
    4 and walking back gives "bead"
  - reduce: compare the last letters; a match takes 1 + the diagonal, a mismatch max(up, left)
  - prove: some longest answer pairs a matching last pair (not every one: ad vs add); when they differ, one of them is
    unused
  - template: bottom-up, then the one-row table that must save the old diagonal; variants for edit distance (bread →
    beard is 2 edits), counting (115), yes/no (97), runs that reset to 0 (718) and walking the table back (1092)
  - stress test: the one-row draft writes `dp[j] = dp[j − 1] + 1` on a match. It passes all three LeetCode examples;
    the first mismatch is test 102 of 600, "a" vs "aa": the draft says 2, brute force 1.
  - 7:52 long, 141 wpm, 4 checkpoints (answers C, A, B, D), 6 flashcards.
- 7 new problems (bank 133 → 140): 583 (1650), 718 (1700), 516 (1750), 1035 (1800, zerotrac), 97 (1850), 115 (1900)
  and 1092 (2000, zerotrac, STRETCH); the rest are estimates. All topic "dp", in the existing 2-D DP family; 583 and
  516 are practice extras (not on the match cards). The curriculum's 221 and 329 were left out: grid tables, not two
  strings.
- Motion: render 1 had 7 flickers and 5 static stretches of 5.7–8.1 s. The agent replaced jumping cursors with a pulse
  wave, kept the scan box steady, let the probe walk neighbouring cells, swept soft sheen bands over the panel being
  discussed and used fading overlays for highlights; render 2 audits at 0 pops, 0 flickers, 0 static stretches.
- Next: **S02 · E17 "Knapsack & Interval DP"**.

## 2026-12-07 (morning) — S02 · E17 "Knapsack & Interval DP"
- The resume job ran after the usage reset (08:35). The 5-minute monitor came back on; the paused E17 agent's files
  were scanned (7 new problems, unique ids, topic "dp", "Knapsack…" / "Interval DP…" patterns; the scripts run hint
  code in `python -I`, no network calls) and the agent was resumed.
- **S02 · E17 "Knapsack & Interval DP"** is done: two laps of the solver's loop.
  - Knapsack, worked on LC 416 Partition Equal Subset Sum:
    - constraints: up to 200 numbers of at most 100, so half the total is at most 10,000 and the table has about
      2·10⁶ cells
    - brute force: every subset (25 numbers ≈ 84 s, 35 ≈ 33 hours)
    - small cases: 3, 3, 2, 2, 2 by hand (half 6), one row per number, one column per sum; the bottom row reaches 6
    - reduce: skip (straight up) or take (up and x to the left); prove: every subset uses the newest number or not
    - template: the table, then one row with the sums looped downward; each cousin is one change: + to count (494),
      the same row to reuse (322, 518), a second capacity (474), amounts outside to count orders (377)
    - stress test: the one-row draft loops the sums upward. It passes both LeetCode examples; the first mismatch is
      test 103 of 800, [1, 3]: the draft says True, brute force False.
  - Interval DP, worked on LC 312 Burst Balloons (lap 2):
    - brute force: every burst order (4 balloons: 24 orders, the best pays 167)
    - small cases: bursting first breaks the sides apart (3, 1, 5: 23 instead of 35)
    - reduce and prove: choose the balloon that bursts last, so it walls the two sides off from each other
    - template: fill by length (row by row would give 63)
  - 7:59.6 long, 139 wpm, 4 checkpoints (answers B, D, A, C), 6 flashcards.
- 7 new problems (bank 140 → 147): 377 (1750), 474 (1850), 1049 (2100, zerotrac), 879 (2200, zerotrac, STRETCH),
  312 (2100), 1547 (2100, zerotrac) and 486 (1750); the rest are estimates. All topic "dp": the knapsack ones in the
  Knapsack family, the interval ones in the 2-D DP family; 486 is a practice extra (not on the match cards).
- Motion: before any full render, a quarter-scale draft plus full-resolution spot renders caught two problems:
  - a 5.8 s static stretch, fixed by letting the balloons float under a sheen
  - a likely pop, fixed by fading the row headers in under the flying tiles
- Render 1 had 0 pops, 0 flickers and 2 static stretches: the solver's-loop ring (5.3 s) and the pre-question
  (8.0 s). A radar sweep and feathered sheens fixed both.
- Render 2: 0 pops, 0 static stretches and one weak flicker (one half-frame as the ring docks), which the same
  frames rendered as lossless PNGs don't show.
- Next: **S02 · E18 "Intervals & Sweep"**.

## 2026-12-07 (midday) — S02 · E18 "Intervals & Sweep"
- The E18 agent started at 09:25 and paused at 49% usage (10:18), after its quarter-scale draft. The resume job ran
  after the usage reset (11:35). Before resuming the agent, the lead scanned its uncommitted files:
  - 7 new problems with unique ids, topic "greedy" and "Intervals…" patterns
  - no premium problems, and no edits to 56, 435, 452, 763, 55 or 45
  - the scripts run hint code in `python -I`, with no network calls
  - the narration, checkpoints and flashcards checked out as written
- **S02 · E18 "Intervals & Sweep"** is done: two laps of the solver's loop.
  - Merge, worked on LC 56 Merge Intervals:
    - constraints: up to 10⁴ intervals, so sorting costs about 1.3·10⁵ steps
    - brute force: merge any overlapping pair until nothing changes. One pass checks 5·10⁷ pairs; a worst case
      needs about 1.25·10¹¹ checks (3.5 hours)
    - small cases: [6, 8] [1, 3] [9, 11] [5, 6] [13, 14] [2, 5] by hand → 3 blocks. No neighbours overlap in the
      given order, and touching counts
    - reduce: sort by start and keep one open block; prove: a finished block never grows again
    - template: grow the end to max(end, e). Each cousin is one change:
      - insert into a sorted list, with no sort (57)
      - two pointers over two sorted lists, advancing the one that ends first (986)
      - sort by end to keep the most (435 and 452, from S01 · E05)
    - stress test: a draft sets the end to e. It passes all three LeetCode examples; the first mismatch is test
      105 of 800, [[2, 3], [1, 8]]: the draft says [[1, 3]], brute force [[1, 8]].
  - Sweep line, worked on LC 2406 Divide Intervals Into Minimum Number of Groups (lap 2):
    - brute force: every grouping (12 intervals already have over 4 million)
    - small cases: in example 1, 3 intervals cover the point 5
    - reduce: +1 at each start and −1 just after each end (r + 1), sorted, keeping the running count's peak. On a
      tie the −1 goes first; counting the +1 first gives 4 instead of 3
    - prove: the peak is a lower bound, and reusing any freed group never needs more groups than the peak
    - the same sweep, three more ways: Car Pooling (against a capacity), Flowers in Full Bloom (binary search on
      the starts and ends), Minimum Interval to Include Each Query (sorted queries and a heap)
  - 7:48 long (468.2 s), 959 words, 142 wpm while speaking, 4 checkpoints (answers C, A, D, B), 6 flashcards.
- 7 new problems (bank 147 → 154):
  - from zerotrac: 1094 (1450), 986 (1550), 2406 (1700), 2251 (2000), 1851 (2300, STRETCH) and 1288 (1400)
  - an estimate: 57 (1600, the mean of 1272 and 2580)
  - all topic "greedy", in the intervals family. 1288 is a practice extra (not on the match cards); the existing
    LC 56 is on the match cards.
- Motion: the quarter-scale draft flagged 75 pops and 2 flickers. All 77 events, re-rendered at full resolution,
  measured clean, so they were draft artifacts.
- Render 1 had 5 pops and 6 static stretches that the draft missed:
  - one real pop: a probe whose keyframes were out of order jumped 3 units in one frame (fixed)
  - four pops from a thin line crossing the Car Pooling chart, now a soft scan band
  - the static stretches got feathered sheens; the small-cases stretch also got glows on the bars being discussed
- cp3's code card was trimmed to the 5-line loop: at full resolution, the 7-line card ran under the progress bar.
- Render 2: 0 flickers, 0 static stretches and 1 pop exactly at the threshold (strength 6.0 at 4:32.1). It is the
  eased start of a lane swap, and the frames show no jump.
- Next: **S02 · E19 "Bits"**. The bank has no bit-manipulation pattern family yet, so one is added first.

## 2026-12-07 (afternoon) — S02 · E19 "Bits", the Season 02 finale
- Before E19, the lead added a "Bit manipulation" pattern family (`bits`): prefixes "Bit manipulation" and "Bits"
  (the second keeps titles like "Counting Bits" out of the Mock Room), confusable with hash-map, prefix and dp-1d.
- The E19 agent started at 12:25 and paused at 50% usage (13:13), after 48 full-resolution stills. The resume job
  ran after the usage reset (16:35). Before resuming the agent, the lead scanned its uncommitted files:
  - 7 new problems with unique ids, topic "foundations" and "Bit manipulation…" patterns
  - no premium problems, and nothing already in the bank edited
  - every hint checked by hand, including 371's 32-bit mask and sign fix and the operator precedence in 421's
    set lookup
  - the scripts run hint code in `python -I`, with no network calls
  - one voice-only say-fix, "XOR" → "ex-or"; no earlier script contains the word, so no cached audio changes
  - three small fixes sent back: tag every match the video works through IN THIS VIDEO (191, 268 and 260 were
    untagged), reword cp4's option-D explanation, and correct a stale rating in an unspoken note
- **S02 · E19 "Bits"** is done: three laps of the solver's loop.
  - XOR, worked on LC 136 Single Number:
    - constraints: up to 3·10⁴ numbers, in linear time and constant extra space
    - brute force: a dictionary of counts (up to 15,000 keys) or every pair (about 9·10⁸ checks, ≈ 90 s); both
      stay as oracles for tiny lists
    - small cases: [4, 1, 2, 1, 2] in binary, column by column. A pair's 1 bits come in twos, so the loner has a
      1 wherever a column holds an odd number of 1s → 100 = 4
    - reduce: that column rule is XOR, so x ^ x = 0 and x ^ 0 = x; prove: order and grouping don't matter, and
      the running XOR goes 0 → 4 → 5 → 7 → 6 → 4
    - template: one running XOR, matched against the dictionary on 1,000 random lists with negatives. Each
      cousin is one change:
      - XOR in 0..n too (268)
      - split on the lowest 1 bit of x = a ^ b, x & −x, and XOR each group (260)
  - Counting bits, worked on LC 338 (lap 2):
    - n & (n − 1) clears the lowest 1 bit (44 & 43 = 40), so LC 191's loop runs once per 1 bit: 3 rounds for 44,
      not 6
    - dp[i] = dp[i >> 1] + (i & 1) fills 0..n in one pass; it matches bin(i).count("1") on all 100,001 numbers
      up to 10⁵
  - Bitwise addition, worked on LC 371 Sum of Two Integers (lap 3):
    - XOR adds without the carries, and (a & b) << 1 is the carries; in 32 bits they fall off the end within 32
      rounds
    - stress test: the textbook loop, capped at 100 rounds, passes both LeetCode examples. The first failure is
      test 9 of 800, (−1, 1), still carrying, because Python's integers never overflow. A 32-bit mask every round
      and a sign fix, `a if a <= 0x7FFFFFFF else ~(a ^ MASK)`, pass all 800
  - The outro shows the pattern card and the seven matches (421 Maximum XOR as the stretch), then lights the
    fourteen Season 02 episodes and points to the Mock Room. No teaser.
  - 7:55 long (475.3 s), 950 words, 137 wpm while speaking, 4 checkpoints (answers D, B, A, C), 6 flashcards.
- 7 new problems (bank 154 → 161), all topic "foundations", in the bits family. None has a zerotrac rating, so all
  are estimates:
  - 191 and 268 (1200), 136 (1250), 338 (1300) and 260 (1650): each the mean of zerotrac's ratings for one or two
    contest problems with the same idea (LC 1342, 2595, 1486, 1720, 2220, 2425, 2317), rounded to 50
  - judgement calls: 371 (1700, a notch above 260) and 421 (2000, STRETCH; well below LC 2935 and 1707, which add
    a window or offline queries to the same greedy)
- Motion:
  - the quarter-scale draft flagged 57 pops, 2 flickers and 3 static holds. Re-rendered at full resolution, 53 of
    54 events were draft artifacts. The real one: a right-aligned round counter jumped one character going from
    ROUND 9 to ROUND 10 (counters are now fixed-width)
  - two more were fixed from the audit's timings alone: a scan band that jumped from bit 16 back to bit 0 (it now
    sweeps back and forth) and the outro clock's digits (they now cross-fade)
  - every hold of 4 s or more and every chart with moving lines was checked at full resolution before render 1
    (24 windows, 10,283 frames): 5 static stretches, fixed with reading waves and stronger sheens
  - render 1 of 2 was clean (0 pops, 0 flickers, 0 static stretches), so render 2 wasn't needed
- Season 02 is complete: 14 episodes (E06–E19), 161 ranked problems, 22 pattern families. Nothing else is queued.
