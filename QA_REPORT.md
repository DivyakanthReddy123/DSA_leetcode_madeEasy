# OPTIMAL// — QA report (end-to-end + mobile)

Status: **COMPLETE (2026-11-17)** — see "Final pass" at the bottom.
Tested in the built-in Chromium browser pane (desktop 1104–1280 px, tablet 768×1024, phone 375×590 / 375×812
with touch emulation, landscape 780×380) and in a second automation browser (Playwright) as a "second device".
QA ran on a separate origin/port (`127.0.0.1:8799`, save folder in a scratch dir) so other agents' tabs on
`localhost:8765` and the real `leetcode/save/` were not touched.

## Results

| Area | Test | Result | Fix |
|---|---|---|---|
| Onboarding | Fresh save → welcome modal, callsign, time budget, START CALIBRATION | PASS | — |
| Calibration | 12 rounds, adaptive ±200/±120 estimates, rank reveal, recommended episode | PASS | — |
| Lobby | PLAY picks CALIBRATE → PLAY BRIEFING → RESUME MATCH / WARM UP / FIND MATCH correctly | PASS | — |
| Briefings | Video plays, seeking (HTTP Range 206), auto-pause at checkpoint, answer by key 1–4, Enter → resume at `resumeAt` | PASS | — |
| Briefings | Chapter jump; seeking past a checkpoint marks it SKIPPED | PASS | — |
| Briefings | A SKIPPED checkpoint could never be taken again (clicking it in the list replayed the explanation only) | **BUG** | Skipped checkpoints now fire again when playback reaches them; resume logic still never clamps to a skipped one |
| Briefings | Quiz mode answer for a skipped checkpoint was not recorded | **BUG** | Recorded now (same fix) |
| Briefings | Captions toggle (52 cues), speed 1/1.25/1.5×, resume position + toast | PASS | Speed is now remembered (profile.playbackRate) and 0.75× added |
| Briefings | Completion → +120 XP, 5 flashcards enrolled, debrief, `episodes` logged | PASS | — |
| Briefings | Full screen hid the checkpoint questions (overlay lived outside the full-screen element) | **BUG** | Custom full-screen button (and F / double-click) full-screens a container holding video + overlay; native button hidden (`controlslist=nofullscreen`); overlay moves into the container while full screen; iPhone: native video full screen, and `webkitExitFullscreen()` when a checkpoint fires; Android: tries landscape lock in full screen |
| Briefings | Phone width: debrief pattern-card `<pre>` widened the page to 527 px (layout zoomed out) | **BUG** | Grid tracks use `minmax(0,1fr)` (optimal.css + views.css) |
| Briefings | Phone: tab bar covered the bottom of the checkpoint card | **BUG** (new shell) | Overlay z-index above the tab bar; card scrolls; big full-width CONTINUE; key hints hidden on touch |
| Briefings | Landscape phone: video taller than the screen / under the tab bar | **BUG** (new shell) | Video sized to fit above the tab bar |
| Ranked | Queue → search → found → accept → HUD (clock, phases), contract/notes persist across reload, RESUME MATCH | PASS | — |
| Ranked | Hint ladder (early-hint confirm, cap 75% shown), outcomes VICTORY / ASSISTED WIN / STUDIED / DEFEAT, rematch scheduled (3d/5d/1d/10d) | PASS | — |
| Ranked | "Match found" timeout survived navigation (sound + render on another page) | **BUG** | Timeout cleared in the view cleanup |
| Ranked / Career | Copy coach prompt: on a phone over plain-http LAN there is no Clipboard API; failure toast said "select the text manually" with nothing to select | **BUG** | iOS-safe legacy copy + `OPT.ui.copyText` fallback modal with the text selectable |
| Review | Flashcards: Space reveal, 1–4 grade, intervals AGAIN 1d / HARD 1d / GOOD 3d / EASY 5d, badge clears | PASS | — |
| Range | X-Ray presets, Pyodide "YOUR CODE" (gcd) on CPython 3.14 via Pyodide, predict mode 3/3 | PASS | Touch wording ("tap a call", "pinch") |
| Range | DP Lab by touch (tap cell, type, ENTER button), answer cell, TABLE CLEARED | PASS | 44 px cells on touch; touch wording |
| Range | Break the Greedy: coins broken (1 3 4 / 6); intervals by tap + drag with touch pointer events | PASS | — |
| Drills | Pattern Flick, Defuse, Code Assembly, Trace Shot full rounds; results + PBs; FULL LOADOUT award | PASS | — |
| Drills | Code Assembly could only be re-ordered by drag & drop or Alt+↑↓ (impossible on a phone) | **BUG** | ⇅ handle on each solution line → "PLACE HERE" slots (tap-to-place); verified solve on touch |
| Drills | Slide-in animation widened a phone page to 395 px (page zoomed out) | **BUG** | `.view { overflow-x: clip }` |
| Drills | Sticky HUD offset assumed a 68 px top bar | **BUG** (tablet/phone) | `--sticky-top` per breakpoint |
| Career | Heatmap drew a cell for tomorrow and started columns on Monday | **BUG** | Starts on a Sunday, ends today |
| Plan | Missions, budget switch, daily-complete bonus (+100 XP once) | PASS | — |
| Plan | "Briefing" mission showed tomorrow's episode ticked as done | **BUG** | Shows "Briefing cleared: <today's episode>" |
| Settings | Callsign, budget, sound, captions, export JSON, import (valid + invalid file) | PASS | Callsign also saves on change (Esc no longer loses it) |
| Settings | Import left the form open with the OLD callsign — pressing SAVE overwrote the import | **BUG** | Modal closes after import; same file can be re-imported |
| Settings | RESET dropped the user in the lobby as "ROOKIE" with no onboarding | **BUG** | Onboarding opens after reset |
| Shell (desktop) | At ≤ 1360 px PLAN/CAREER were scrolled out of the top nav (no visible way to reach them) | **BUG** | Compressed nav ≤ 1360 px; two-row top bar ≤ 1100 px (all 9 items visible at 768) |
| Mobile | Bottom tab bar PLAY · BRIEFINGS · RANKED · RAIDS · REVIEW(badge) · MORE sheet (RANGE, DRILLS, CAREER, PLAN, SETTINGS, player card); safe areas; compact top bar | DONE | new |
| Mobile | No horizontal page scroll on every route at 375 px (lobby, briefings, player, ranked, raids, review, range ×4, drills ×5, career, plan) | PASS | — |
| Mobile | Touch targets ≥ 44 px (audit script on every route) | PASS except Greedy interval bars (41 px) and 2D DP cells (40 px, kept smaller so a row fits) | many |
| Mobile | Body text ≥ 15 px on phones | PASS (13–14 px inline copy bumped on phones) | — |
| Server | `serve.py`: `/api/info`, `/api/save` GET/PUT, 409 on stale base, 400 invalid JSON/version, 413 > 2 MB, atomic write, 5 rolling + "keep" backups on XP regression, Range requests still 206 — **21/21 black-box checks** | PASS | new |
| Server | Starting a second server on the same port silently shared it on Windows (SO_REUSEADDR) | **BUG** | `allow_reuse_address` off on Windows → clear "already running" message, opens the browser on the running one |
| Server | `--lan` IP detection (UDP connect, no packets) → 192.168.86.32 (not the WSL 172.x adapter); banner text | PASS (not started with --lan, by request) | new `PLAY-PHONE.bat` |
| Sync | Saves from before this update had `updatedAt = 0` → first upload rejected (status "error") | **BUG** (found in my own new code) | Stamp on first push |
| Sync | Brand-new device (second browser) adopts the PC copy and skips onboarding | PASS | — |
| Manifest | `manifest.webmanifest`, 192/512 + maskable icons, 180 apple-touch-icon, theme-color, viewport-fit=cover (icons drawn by `tools/make_icons.py`, stdlib only) | DONE | new |

Not verifiable here: real full screen (both automation browsers refuse it — verified by simulating the browser's
`:fullscreen` styles + `fullscreenchange`; the iPhone path by faking `webkitDisplayingFullscreen`), real phones
(iPhone Safari / Android Chrome), Firefox, the Windows Firewall prompt for `--lan`.

## Final pass (2026-11-17)
| Area | Test | Result |
|---|---|---|
| Sync | Two origins (`127.0.0.1:8799` vs `localhost:8799`) on one server save: brand-new device adopts the server copy; +100 XP on B appears on A after reload; A keeps the replaced copy | PASS |
| Sync | Stale local edit (older stamp) after the other device pushed: discarded, newer server copy kept | PASS |
| Sync | Newer local edit with stale base: 409 -> resolved, local wins, server updated | PASS |
| Sync | Device with progress doing its first sync pushes its own copy; server kept an auto/keep backup | PASS |
| Sync | Settings "RESTORE IT": local becomes the replaced copy, backup dropped, pushed to server | PASS |
| Install | Brand-new install on a fresh server: no console error. Server now answers `GET /api/save` with 200 `{"updatedAt":0,"state":null}` instead of 404 (client already treated an unusable body as "no server copy") | FIXED |
| Phone 375x812 | lobby, briefings, briefing player, ranked, raids hub, raid page, range, drills, review, career, plan, MORE sheet, Settings modal: scrollWidth = 375, no JS errors, content ends above the tab bar (tab bar top 750 px, content bottom <= 629 px) | PASS |
| Desktop | Same routes: no horizontal overflow (page width equals viewport minus scrollbar), no console errors | PASS |

Not verified: real phones, real Windows Firewall prompt / `--lan` (never started), real full screen, Firefox.
Test servers on :8799 (scratch save dir) can be killed; `leetcode/save/` did not exist during this pass.

## Files changed so far
`site/js/core.js`, `site/js/app.js`, `site/js/views/{briefings,ranked,career,plan,lobby,drills,range}.js`,
`site/css/{optimal,views,drills,range}.css`, `site/index.html`, `tools/serve.py`;
new: `PLAY-PHONE.bat`, `site/manifest.webmanifest`, `site/icons/*.png`, `tools/make_icons.py`, `QA_REPORT.md`.

---

## Evening pass — 2026-11-17, 18:10–21:00 (verified at block end, 20:59–21:02)

| Area | Test | Result | Notes / fix |
|---|---|---|---|
| Finish layer | Apple-style depth on ~70 solid fills, subtle glow (CTA aura, button luminance, bar tips, titles), ambient light | ✅ | `site/css/depth.css`; before/after crops compared |
| Typography | DIN (Windows Bahnschrift) for labels/body/names/stats; Bebas display; Barlow fallback on phones | ✅ | 12 routes at 1280 + 375 px: no overflow, 0 errors |
| Soft cut | 114 cut rules → `corner-shape: superellipse(0.45)`; borders/glows follow the cut; hover border = card's own colour | ✅ | `tools/gen_softcut.py`; caught & fixed: scroll containers (modal, MORE sheet, checkpoint card) keep scrolling |
| Thumbnails | Episode number = real episode number; feathered blurred corner behind it; poster title stays crisp | ✅ | First backdrop-filter attempt had hard edges on phones → replaced with masked blurred poster copy |
| Checkpoints | ep04 cp2 auto-pauses at its time (237.05 vs 236.83 s); overlay + soft-cut card scrollable | ✅ | |
| Videos | All 7 (ep01–05, raid01, raid03) re-rendered with depth + glow; `tools/verify_media.py` OK (sync 0 ms every beat); load + play in the browser at 1920×1080 | ✅ | |
| Reviews | SRS grade mapping bug (struggled wins scheduled as "Easy") | ✅ fixed | clean→Good, struggled/1 hint→Hard, 2+ hints/solution/forfeit→Again |
| Final sweep | 10 routes load with 0 JS errors and an empty error console | ✅ | test servers stopped; port 8765 free; no test data in `save/` |

**Still not verified:** real iPhone/Android hardware, Safari/Firefox (Safari may show rounded corners instead of the
soft cut — intended fallback), the Windows Firewall prompt for `PLAY-PHONE.bat`, listening tests of the narration.
**Left to do:** the research roadmap in `docs/DSA_LEARNING_RESEARCH.md` (Phase 1 awaits the owner's go-ahead),
Season 2 (re-ordered per the research), a build-up video for the Digit Sum raid.

---

## Research roadmap Phase 1 — 2026-11-17, 22:15–23:00 (docs/DSA_LEARNING_RESEARCH.md §4 items 1–6)

Tested on a QA server (`:8799`, scratch save dir, never `--lan`) in the built-in browser at 1280×820 and 375×812
(mobile emulation), with a seeded save (calibrated, one earlier match on #206 with a missing-insight note, yesterday
missed). Logic also unit-tested in Node (`core_test.js` in the session scratchpad, 26 assertions).

| # | Area | Test | Result |
|---|---|---|---|
| 1 | First-attempt rating | Unplayed #21: found screen "MATCH FOUND · +23 / −41 · K 64"; HUD "RANKED · RATED"; the editorial result was rated: Δ −31 = 64 × (0.15 − 0.64) | ✅ |
| 1 | Rematch unrated | #206 from REVIEW → "REMATCH · UNRATED"; CLEAN WIN with 1 hint → "ASSISTED WIN · UNRATED", rating AND uncertainty unchanged, record `rated:false, delta 0`; history / lobby / career show "—" | ✅ |
| 1 | Matchmaking | played problems weighted ×0.02 (recent ×0.004), so first attempts come first; a replay shows "PRACTICE · UNRATED" | ✅ (code + label) |
| 5 | Elo v2 K | K 64/53/42/31/20 after 0/10/20/30/40 games (= research B §2.2.2); 15 days away re-opens u 0 → 0.5 (K 42); fixed-K callers (checkpoints k 8, raid boss k 24) leave u alone; old saves migrate u = 1 − games/40; calibration sets u 0.95; queue shows "GP · K" per topic | ✅ Node + UI |
| 2 | 5-min check-in | due after 5 min (amber card + tick); "NO NEW IDEA" ×2 → toast "HINT 1 READY", button "READY (NO NEW IDEA × 2)" with no confirm; YES resets; after hint 3, two no's pulse EDITORIAL MODE | ✅ |
| 2 | Self-explanation gate | after a hint the next one reads "FIRST: ONE LINE ON WHAT HINT 1 TOLD YOU" (disabled) until ≥ 8 chars; the lines show on the result ("WHAT YOUR HINTS TOLD YOU") and go into the coach prompts | ✅ |
| 2 | Tutor-mode coach | live prompts SOCRATIC NUDGE / SMALLEST NEXT HINT / CHECK MY PLAN all open with the TUTOR MODE rule (no code); REVIEW MY CODE / TEACH IT BACK only on the result screen | ✅ |
| 3 | Editorial mode | stage gates ask "One more idea first?" (I'LL TRY AGAIN goes back); after stage 1 the win buttons lock ("Off — you opened the editorial"), cap "RESULT: STUDIED · 15%"; I'M UNSTUCK hides the stages and opens a blank editor; `paste` and `beforeinput insertFromPaste` blocked (toast PASTE IS OFF); ACCEPTED unlocks only after 3+ typed lines; required missing insight (≥ 10 chars) → FINISH · STUDIED | ✅ |
| 3 | Insight → card + hint | `insights[21]` saved; flashcard `i:21` due tomorrow (reviewed GOOD → +3 d); the rematch's hint 1 = "YOUR MISSING INSIGHT FROM LAST TIME" + the original nudge; optional insight line on DEFEAT / assisted results | ✅ |
| 4 | X-Ray predict-first | PREDICT on even with a stored `predict:false`; turning it off = WATCH MODE toast, lasts this visit only | ✅ |
| 4 | DP Lab predict-first | REVEAL CELL without a guess → "GUESS FIRST"; after one wrong guess it reveals; AUTO-PLAY renamed WATCH MODE (no XP, as before) | ✅ |
| 4 | Trace tables | 9 Trace Shot items carry a table computed by `tools/trace_tables.py` (sys.settrace of the snippet itself; asserts each snippet still prints its marked answer); options hidden and shot clock frozen until CHECK TABLE (25 → 25), then it runs (25 → 24); digits typed in cells don't pick options; wrong cells turn red showing the right value; first table shows a "HOW TO TRACE" note; `drills.trace.ttCells/ttOk` saved | ✅ |
| 6 | Streak repair | missed Monday → lobby banner "STREAK AT RISK · 3 DAYS · REPAIR BY WED … Today: 0/2", hollow flame "3!"; two sessions today → `repairs{Mon: Tue}`, streak 4, toast; two missed days need 3 sessions; > 48 h is final (Node) | ✅ |
| 6 | Rest days | Plan → STREAK card: SUN…SAT toggles (44 px), max 2 (a third → "TWO REST DAYS MAX"), default Sunday; an untrained rest day bridges the chain, a trained one counts | ✅ |
| — | Phone 375 px | lobby (banner), plan (rest toggles fit), found, match with check-in due, editorial editor, result, trace table: scrollWidth 375, no target < 44 px | ✅ |
| — | Regression | 14 routes at 1280 px: no overflow, no "Something broke", 0 console errors | ✅ |

Environment note: the browser pane renders throttled, so `requestAnimationFrame` never fires there (shot clocks and
the page fade-in freeze); the clock checks above patched rAF to a 16 ms timer inside the page.
Not verified: real phones; real LeetCode submissions (ACCEPTED is self-reported — ranked problems have no judge).

---

## TOP_CODER_ROI additions — 2026-11-17, 23:10–23:35 (docs/TOP_CODER_ROI.md §3)

Same QA server and verification bar. Content checked offline first: `tools/check_stress.py` (ALL OK), `tools/check_templates.py`
(ALL OK · 14 templates × 400 random brute-force cross-checks, 12 idioms with real stdout), Node budget test (20 cases,
all clear, all 9 classes).

| Area | Test | Result |
|---|---|---|
| Stress Test Lab | Range hub shows 4 labs in a 2 × 2 grid (key 4 opens it); real Pyodide run 1.6 s; Maximum subarray caught at SIZE 1 `[-3]` (brute −3, fast 0); fixed FAST → "✓ 800 TESTS PASSED", +30 XP, BUG FIXED + STRESS TESTED, lesson + one correct FAST revealed; coins caught at size 2; window caught at size 4 (`'baab'`) | ✅ |
| Stress Test Lab | syntax error → "FAST DIDN'T LOAD · SyntaxError … line 1"; `while True` → TIME LIMIT · 15 S, worker killed, next run recovered in 1.3 s; stats `range.stress.{runs,tests,found,fixed}` | ✅ |
| Stress Test Lab | bug found during QA: `replaceChildren(null)` printed the text "null" in the status line → nulls filtered | ✅ fixed |
| Constraint Flick | hub shows 6 drills + idioms tile; key 5 opens it; briefing budget table (n ≤ 9 → n!, 19 → 2ⁿ·n, 36 → 2^(n/2), 215 → n³ …); 10-item round, feedback shows step counts ("O(n³) 1.0·10⁹ steps ≈ 100 s ✗"), results + shot log saved | ✅ |
| Constraint Flick | bug found: uppercase chips showed "O(N²)" → Big-O spans keep lowercase n | ✅ fixed |
| Template Sprint | new template: study card → GOT IT hides it → blank editor (paste blocked) → hidden tests pass → HARD, due tomorrow (new templates always come back next day); wrong code → "2/7 TESTS PASS · min_capacity([1..10], 5) → got 55 · want 15"; GIVE UP → AGAIN; syntax error with line; results log with next-review dates | ✅ |
| Template Sprint | Review → TEMPLATES tab lists due templates, nav badge counts them; bug found: per-template best times shared `drills.sprint.best` with the round bests → moved to `.times` | ✅ fixed |
| Idioms card | modal with 12 cards (title, when, code, stdin, real PRINTS output, gotcha); scrolls; 351 px wide on a phone | ✅ |
| Protocol step 1 | Plan shows 7 steps starting with CONSTRAINTS; the match HUD's first card "1 · CONSTRAINTS → BUDGET" (+ "PRACTISE IT →" to Constraint Flick), phase "CONSTRAINTS → COMPLEXITY BUDGET" in minute 1, the budget goes into coach prompts and the result note | ✅ |
| Phone 375 px | drills hub, idioms modal, constraint briefing + card + feedback, sprint briefing / study / write, stress lab, range hub (1 column), review templates: scrollWidth 375, no target < 44 px, code editors 16 px (no iOS zoom) | ✅ |
| Regression | 18 routes at 1280 px (incl. range?lab=stress, all drills modes, review templates): no overflow, nothing broken, 0 console errors | ✅ |

## raid02 THE ODOMETER build-up video — 2026-11-17 23:40 → 2026-11-18 01:40

Built by a background agent (its own checks: `compute_numbers.py` ALL NUMBERS CHECKED, `npx tsc --noEmit` clean, a site
check on port 8797), then re-checked here on the QA server (port 8799, scratch save dir, no `--lan`).

| Area | Test | Result |
|---|---|---|
| Render | `verify_media.py raid02` (re-run): `[OK ] raid02: 477.01s  layout 477.00s  sync worst 0 ms over 53 beats` | ✅ |
| Motion | `motion_audit.py` on the final mp4: pops 2 · flicker 7 · static 0 (two flickers are the intended THE WALL / BOSS DOWN stamp slams, the rest weak 5.4–7.5; raid01 was 2 / 5 / 0) | ✅ |
| Frames | 8-frame contact sheet (`studio/out/raid02-contact-sheet.png`): all 7 scenes, same HUD look as raid01 / raid03, solver's-loop ring lit on the right step | ✅ |
| Numbers | `compute_numbers.py` re-run reproduces `numbers.json` (only the measured run time moves); an independent check written from scratch (brute force + top-down digit DP, not the episode's code): 31/31, incl. brute(25, 5) = 4, the K = 254 table (free 1 1 0 → 9 8 8 → 85 85 84, count 84), 25 two-dial codes for D = 4, the exact 10,000-dial count for D = 7 (head, tail, mod 1e9+7), the seed-1 stress rows (first mismatch test 8: K = 1616, D = 7, 227 vs 228) and the on-screen boss code against all 19 verified cases (3 examples + 16 final tests) | ✅ |
| Numbers | worst case (10,000 digits, D = 100) of the on-screen code: 0.48 s for the whole process; the narration says "about half a second" | ✅ |
| Narration | script read beat by beat against the numbers: every claim matches; the rating is called an estimate ("no official rating; we estimate about eighteen hundred") | ✅ |
| Briefings 1280 | R2 THE ODOMETER listed between R1 and R3 (7:57, 4 checkpoints, poster); player loads `raid02.mp4` (477.013 s); chapters + checkpoint list | ✅ |
| Checkpoints | pre-question pauses at 81.40 s (pauseAt 81.233, one timeupdate later in the throttled pane), key 3 → GOOD INSTINCT, Enter resumes at resumeAt; last checkpoint answered wrong → NOT QUITE + the explanation, correct option shown; video end → watched, 6 flashcards `f:raid02:0–5` enrolled, end card "CLIMB THE RAID ▸" | ✅ |
| Raid page | `#/raids?id=digits` shows "▶ WATCH THE BUILD-UP (8 MIN)" → `#/briefings?ep=raid02`; after watching: "BRIEFING WATCHED · REWATCH ANY TIME" | ✅ |
| Bug found | the Briefings card chip and "THE RAID FOR THIS BRIEFING" showed the estimated rating as a plain "1800" / "rated 1800" → "≈1800 EST." / "rated about 1800 (estimate)", matching the raid page | ✅ fixed |
| Phone 375 px | Briefings card, checkpoint overlay (fills the screen, CONTINUE reachable after scrolling), raid page build-up card (button 311 × 56), Review shows the raid02 cards: scrollWidth 375 everywhere | ✅ |
| Console | 0 messages across every page above | ✅ |
| Not covered | nobody has listened to the narration (TTS pronunciation); only the spoken-text rewrites were checked (e.g. "ways[s]" is read "ways of s"). No real-device test. | — |

**Second re-check by the main session (2026-11-18 01:45), using different methods again:** `verify_media.py raid02` OK
(0 ms over 53 beats; ffprobe h264 1920×1080 60/1, 477.0 s, AAC). A third implementation (brute force, a right-to-left
*suffix* digit DP, and cyclic polynomial powers (1+x+…+x⁹)¹⁰⁰⁰⁰ mod (x⁷−1) for the exact 10,000-dial count) checks every
value in `numbers.json`: **49/49**, including the K = 254 trace step by step, the seed-1 stress rows, the on-screen boss code
against brute force (K < 400, D ≤ 30), against the suffix DP (300 random K up to 41 digits), the 16 final tests and the
3 AtCoder examples; worst case 0.44 s. 12 frames reviewed: no layout faults (the near-empty moment at 1:52 is the
3-second lead-in before the tally table fades in). QA server (port 8799, scratch save): Briefings chip "≈1800 EST.",
poster 1920×1080, raid page → `#/briefings?ep=raid02`, video plays (readyState 4, 1920×1080, 477.013 s), 0 console errors.

## S02 · E06 "Squeeze & Slide" + Season 02 on the site — 2026-11-22, 15:50 → 17:20

Video built by a background agent from my brief (its checks: `compute_numbers.py` ALL NUMBERS CHECKED with ~80 assertions,
tsc clean, all 140 `T.word` phrases found, stills of every scene / card / key chip). Site side and the re-checks below are
mine, on the QA server (port 8799, scratch save dir, no `--lan`).

| Area | Test | Result |
|---|---|---|
| Content (before the build) | the examples in Python: 167 trace 12 → 9 → 11 → 9 → 10 (5 checks vs 15 pairs, unique answer); unsorted [1, 3, 2] target 4 is missed by the squeeze; container [1,8,6,2,5,4,8,3,7] → 49 (brute agrees); "abcabcbb" → 3; stress test seed 1, sizes 1–8 over 'ab': first mismatch test 314, 'baab' (draft 3, brute 2); the fix passes every string over 'abc' up to length 8 | ✅ |
| New problems | hint-3 solution of 125, 167, 42, 424, 567, 76 vs brute force: 3,000 random cases each + LeetCode examples; bank: 76 problems, no duplicate ids, every field present; `studio/src/lib/problems.ts` (33 entries) matches the bank exactly | ✅ |
| Review fixes | all four checkpoint answers were option B → C, D, B, A (cp3 keeps 0/1/3/4); empty ~2 s stage before the variant cards → trace holds until they arrive. Stills of the 3 reordered cards + the handover checked; `build_audio.py` re-synthesised 0 sentences, `layout.json` byte-identical, `compute_numbers.py` still ALL NUMBERS CHECKED | ✅ fixed |
| Render | `verify_media.py ep06` on the final file: `[OK ] ep06: 477.33s  layout 477.33s  sync worst 0 ms over 48 beats` | ✅ |
| Motion | final file: pops 4 (weak ease-in entrances, 6.2–7.8) · flicker 1 (the house stamp slam) · static 3 (small moving elements below the detector's threshold) — the same as the agent's final render, nothing new from the fix | ✅ |
| Narration | read beat by beat: every number matches the verified examples; constraint math (3·10⁴ → 4.5·10⁸ pairs ≈ 45 s; 5·10⁴ chars → over a billion substrings) | ✅ |
| Season grouping | with Season 01 only: lobby and Briefings identical to before; Briefings now SEASON 01 → SEASON 02 → BOSS RAIDS; the lobby track shows the season of the next briefing (S01 until it's done, then S02 with E06 + E07–E10 dimmed SOON; a built episode replaces its placeholder — tested with a temporary E07) | ✅ |
| Episode page 1280 | card "06 · S02 · E06 · LEVEL 6 · 1300–1800 · 4 CHECKPOINTS · 10 RANKED MATCHES" with its poster; player loads `ep06.mp4` (477.33 s), topic chip FOUNDATIONS, ◀ PREV to E05; pre-question pauses at 81.83 (pauseAt 81.8), C → GOOD INSTINCT; checkpoint 2 answered A → NOT QUITE, D marked correct; end → watched, 6 flashcards `f:ep06:0–5`, the 10 ranked matches listed | ✅ |
| Matchmaking | after E06 is watched the queue opens with 125, 121, 167 (64–76 % win chance at a 1400 Foundations rating); FIND MATCH with FND → "#125 · S02 · E06 · VALID PALINDROME · 1200 (EST.) · 76 %" | ✅ |
| Review | the ep06 cards render ("S02 · E06 · SQUEEZE & SLIDE — Two Sum II (LC 167)…", answer and grades) | ✅ |
| Phone 375 px | lobby S02 track (2 columns), Briefings S02 card (343 px), checkpoint 4 with its code block (options 58 px tall, CONTINUE reachable after scrolling), ranked found card: scrollWidth 375 everywhere | ✅ |
| Console | one `ERR_CONNECTION_REFUSED` from the minutes my previous test server was stopped while the tab stayed open (a background sync GET); after reloading, no failed requests and no new messages | ✅ |
| Not covered | nobody has listened to the narration (the agent checked the letter names with Kokoro's phonemizer); no real-device test; a learner's own Stress Test Lab run uses a random seed, so it won't necessarily hit test 314 | — |

## Gem icons, git, hidden pattern labels — 2026-12-02, 21:50 → 22:40

QA server (port 8799, scratch save dir, no `--lan`). The repository is now git (`main` + `dev` on
github.com/DivyakanthReddy123/DSA_leetcode_madeEasy); every item below is its own commit on `dev`.

| Area | Test | Result |
|---|---|---|
| Gem material | sample page (`docs/samples/gems.html`) next to the reference layout: aura, body gradient, bottom glow, top sheen, rims, embossed white glyph; then reshaped to our soft cut (`corner-shape: superellipse(0.45)`, glow follows the cut) | ✅ |
| Gem bug found | a page style (`.tile span { color }`) turned the glyphs grey → the gem now forces its own white glyph colour | ✅ fixed |
| Lobby | 6 game-mode tiles (BRIEFINGS added → a 2 × 3 grid), each with a gem; stale tags fixed (4 LABS, 6 GAMES); the RANKED chip read "O(N³)" (chips uppercase) → "O(n³) · III" | ✅ fixed |
| Drills / MORE sheet | 6 drill tiles + the drill briefing use gems tinted by each mode's colour; the phone MORE sheet's 5 rows get small gems (iOS-settings style); sheet descriptions updated (Stress Test, all 6 drills) | ✅ |
| Regression | 14 routes at 1280 px, no overflow, 0 errors; lobby + MORE sheet at 375 px (tiles 343 px, scrollWidth 375) | ✅ |
| Git hygiene | `.gitignore` keeps out `save/` (your progress), `.venv`, `node_modules`, render outputs, the 9 videos (one is over GitHub's 100 MB limit), narration audio and the voice model — README says how to re-create each; `studio/.git` (Remotion's one-commit scaffold) moved to `../_backup/`; secret scan clean; largest tracked file < 1 MB | ✅ |
| E07 problems | hint-3 solutions of 74, 153, 981, 875, 1011, 410 vs brute force (1,500–3,000 random cases each) + LeetCode examples (875 → 4 / 30 / 23, 1011 → 15 / 6 / 3, 410 → 18 / 9); bank 82 problems, no duplicates, all fields | ✅ |
| Pattern families | `node tools/check_patterns.js`: 82 problems → 14 families, each exactly one; confusables exist; 8 distinct choices that always include the answer and its look-alikes; the answer lands in all 8 positions across seeds | ✅ |
| Hidden labels | #1 Two Sum (no briefing) → found card "PATTERN HIDDEN · NAME IT IN THE MATCH"; match: hint button "FIRST: NAME THE PATTERN (CARD 2)" disabled until a pick; pick Hash map → "PICKED · CHANGE IT UNTIL HINT 1", hint button back; clean win → "✓ YOU NAMED IT Hash map", record `fam`/`pick` saved | ✅ |
| Hidden labels | #704 picked Two pointers, forfeit → "✗ PATTERN CALL You said Two pointers — it's Binary search" + the signal; #125 (E06 watched, < 3 of its problems played) → LEARN MODE · LABELLED chips, the card shows the family + signal, no gate | ✅ |
| Career | PATTERN CALLS card: 50 %, "1 of 2 called right", most common confusion, per-family bars | ✅ |
| Phone 375 px | the MATCH card: 343 px, 2 columns, choices 55 px tall, no overflow | ✅ |
| Console | the only errors are `ERR_CONNECTION_REFUSED` "from an earlier page load" (the tab stayed open while the test server was stopped); none from the current pages | ✅ |

## S02 · E07 "Binary Search the Answer" + FSRS-6 — 2026-12-03, 07:45 → 08:40

Video built by a background agent from my brief (it hit the usage limit mid-check at 01:20 and was resumed after the
reset); site side and the re-checks below are mine (QA server, port 8799, scratch save dir, no `--lan`).

| Area | Test | Result |
|---|---|---|
| Render | `verify_media.py ep07`: `[OK ] ep07: 491.58s  layout 491.57s  sync worst 0 ms over 40 beats`; motion audit (agent's final): 0 pops, 6 flickers (2 stamp slams + fast marker glides), 9 narration-paced low-motion stretches | ✅ |
| Numbers | `compute_numbers.py` ALL NUMBERS CHECKED; numbers.json matches my own Python run from before the build: hours 27 15 10 8 8 6 5 5 5 5 4 (first True 4), halving rows mid 15 / 23 / 27 / 29 → 30, every-speed cost 10¹³ steps ≈ 12 days vs 3·10⁵, LC 1011 capacities 10…20 → 15, LC 410 → 18, LC 153 → 0, stress test 8 on piles [7], h 4, fix 600/600 | ✅ |
| Checkpoint fixes by the agent | three options in my brief had a second correct answer (e.g. only switching to `while lo <= hi` also fixes the draft — it becomes the other template); reworded so each has one answer; letters stay C, A, D, B; narration adds "never mix the two templates" | ✅ |
| Site | Briefings: "07 · 08:11 · S02 · E07 · LEVEL 7 · 1400–1900 · 4 CHECKPOINTS · 8 RANKED MATCHES", poster 1920 px; lobby S02 track 1/2 with the real E07 node (its SOON placeholder gone); player loads `ep07.mp4` (491.58 s); pre-question pauses at 107.41 (pauseAt 107.4), C → GOOD INSTINCT; end → 6 flashcards `f:ep07:*`; ranked #875 then opens in LEARN MODE · LABELLED; checkpoint 4 at 375 px: 355 × 754, code 320 / 320, scrollWidth 375 | ✅ |
| FSRS-6 | `node tools/check_fsrs.js`: every research test vector passes (new-card S / D / intervals, Good × 4 → 2 / 11 / 46 / 163 d, the S = 20 cases, R at S / 2S / 5S, intervals at r .90 / .85 / .80) | ✅ |
| FSRS migration | the scratch save's 12 reviewed SM-2 cards → S = interval, D = 5, `last` turned from a timestamp into a day, `due` kept, 12 grade-0 revlog entries; never-reviewed cards stay new | ✅ |
| FSRS in the app | Review buttons for a new card: AGAIN 1D · HARD 1D · GOOD 2D · EASY 8D; GOOD → S 2.307, D 2.118, due in 2 days, revlog entry; due queue ordered by recall (new cards first); 0 console errors | ✅ |

## S02 · E08 "Stacks & Monotonic Stacks" + Recursion X-Ray v2 — 2026-12-03, 09:00 → 13:10

Both built by background agents (both were stopped by the usage limit once and resumed after the reset); the checks
below are mine on the QA server (port 8799, scratch save dir, no `--lan`).

| Area | Test | Result |
|---|---|---|
| E08 render | `verify_media.py ep08`: `[OK ] ep08: 470.27s  layout 470.27s  sync worst 0 ms over 37 beats`; agent's final motion audit: 0 pops (2 real pops from the first render fixed), 2 flickers from shared pieces, 2 narrated quiet stretches | ✅ |
| E08 numbers | `compute_numbers.py` ALL NUMBERS CHECKED; numbers.json matches my own Python run: [1, 1, 4, 2, 1, 1, 0, 0], 4,999,950,000 pairs, 496 → [−1, 3, −1], 239 → [3, 3, 5, 5, 6, 7], the stress case [1, 1, 3] (draft [0, 1, 0] vs [2, 1, 0]) | ✅ |
| E08 checkpoints | letters B, D, A, C; the agent made cp2 B unambiguously false ("bounded, so the stack stays short") and wrote cp4 C without code formatting | ✅ |
| E08 site | lobby track E06 ✓ · E07 ✓ · E08 NEXT · E09–E10 SOON; Briefings card (07:50, level 8, 1300–1900, 4 checkpoints, 8 matches); checkpoint 2 pauses at 214.54 (pauseAt 214.533), D → CORRECT; end → 6 flashcards; #496 opens in LEARN MODE · S02 · E08; 0 console errors | ✅ |
| X-Ray v2 | `tools/check_xray.py`: ALL OK (991 checks: 23 preset traces simulator = CPython, 7 order questions / 19 model distractors, 42 return questions, 11 drill calls, 9 unfold traces) | ✅ |
| X-Ray v2 site 1280 | TRACE / BASE-CASE DRILL tabs, MISREADS tally, RETURN PHASE presets first; countdown(3) order question with model-tagged options; a wrong pick → "WRONG UNWIND ORDER — knows there's a return trip, but runs it oldest-first, like a queue", tally UNWIND ORDER 1, saved in `state.range.xray`; drill opens (5 functions · 11 calls) | ✅ |
| X-Ray v2 375 px | scrollWidth 375, no touch target under 44 px, 0 console errors | ✅ |
| Not covered | nobody has listened to E08's audio; X-Ray v2's Trust mode and further sub-skill micro-exercises are the next pass | — |

## DP Lab v2 + S02 · E09 "Trees Think Recursively" — 2026-12-03, 17:45 → 19:30

Both built by background agents (each cut off once by the usage limit and resumed after the reset); checks below are mine.

| Area | Test | Result |
|---|---|---|
| DP Lab v2 | `tools/check_dp_lab.py` ALL OK (12,639 checks: 372 recipe combinations, every counterexample and probe number in CPython; it catches 5 deliberate faults); `check_xray.py` (991) and `check_stress.py` still pass | ✅ |
| DP Lab v2 site | 1280: BUILD A RECIPE / MISCONCEPTION PROBES tabs, misconception tally, 5 problems, STATE → RECURRENCE → TABLE, "WHAT DOES ONE CELL MEAN?" with an optional own definition; 375: scrollWidth 375, no target under 44 px; 0 console errors | ✅ |
| E09 render | `verify_media.py ep09`: `[OK ] ep09: 463.94s  layout 463.93s  sync worst 0 ms over 35 beats`; agent's final motion audit 0 pops (6 travelling-dot / stamp flickers, 2 low-activity stretches) | ✅ |
| E09 content | `compute_numbers.py` ALL NUMBERS CHECKED (167 `T.word` phrases, every listing in a fresh process, every checkpoint option); `tools/check_hints_ep09.py` ALL OK (8 new problems vs a brute force on 2,000 random trees each + 21 LeetCode examples) | ✅ |
| E09 site | Briefings card (07:43 · level 9 · 1250–1850); player loads `ep09.mp4` (463.94 s); checkpoints C, A, D, B; the pre-question card appears at 95.32 s (pauseAt 95.267) — a first attempt stalled because the page was a background tab, playback resumed fine; lobby track E06–E09 + E10 SOON; 0 console errors | ✅ |
| Pattern families | LC 102 / 199 (level order) moved to a new "Tree BFS (level order)" family; `check_patterns.js`: 96 problems → 15 families, ALL OK | ✅ |

## Greedy Lab v2 + the rematch ladder — 2026-12-03/04, 23:45 → 01:10

| Area | Test | Result |
|---|---|---|
| Greedy Lab v2 | `tools/check_greedy_lab.py` ALL OK (728,259 checks; catches 9 deliberately broken copies); `check_dp_lab.py` (12,639) and `check_xray.py` (991) still pass | ✅ |
| Greedy Lab v2 site | 1280: TOURNAMENT / PROVE IT / BREAK IT tabs, misconception tally, 4 arenas, contender cards with SURVIVES / BREAKS calls; 375: scrollWidth 375, no target under 44 px; 0 console errors | ✅ |
| Rematch ladder | `tools/check_rematch.js` ALL OK (81 checks: retirement on 3 different days, ladder reset on a miss, sibling choice, the ×0.8 / ×1.2 multiplier); `check_fsrs.js` research vectors and `check_patterns.js` still pass | ✅ |
| Rematch ladder site | Review → REMATCHES shows the ladder rule and "CLEAN 0/3" per problem; `state.srsCal` initialised on an existing save `{mult: 1, done: 0}`; the Review intro now describes FSRS (the old "1, 3, 7, 16 days" line was stale); 375 px scrollWidth 375; 0 console errors | ✅ |

## S02 · E10 "Tries", mastery + calibration (#12), S02 · E11 "Heaps & Top-K" — 2026-12-04

| Area | Test | Result |
|---|---|---|
| E10 | `verify_media.py ep10`: sync worst 0 ms over 26 beats (341.25 s); motion audit 0 / 0 / 0; compute_numbers ALL NUMBERS CHECKED; `check_hints_ep10.py` ALL OK (trie-free brute forces); site: Briefings card (05:41, level 10, 3 checkpoints C D B, 4 matches), player, lobby E06–E10, 0 console errors | ✅ |
| E09 checker fix | ep09's compute_numbers asserted every tree-topic problem is E09's — scoped to its own 17; numbers.json byte-identical | ✅ fixed |
| Mastery + calibration | `tools/check_mastery.js` ALL OK (90); `check_fsrs.js`, `check_rematch.js` still pass; Career shows MASTERY ("thresholds are conventions", 0/6 mastered, criteria) and CALIBRATION ("not enough data yet: 8 of 10"); no overflow; the one console error was a transient `ERR_NO_BUFFER_SPACE` on an earlier page load | ✅ |
| E11 | `verify_media.py ep11`: sync worst 0 ms over 31 beats (477.14 s); agent's final motion audit 0 pops; compute_numbers ALL NUMBERS CHECKED; `check_hints_ep11.py` ALL OK; `check_patterns.js` 106 problems → 17 families; E06–E10 numbers.json unchanged | ✅ |

## S02 · E12 "Flood the Map" + the lobby season track — 2026-12-05

| Area | Test | Result |
|---|---|---|
| E12 | `verify_media.py ep12`: sync worst 0 ms over 33 beats (482.07 s); agent's final motion audit 0 pops; compute_numbers ALL NUMBERS CHECKED; `check_hints_ep12.py` ALL OK; `check_patterns.js` 114 problems → 18 families; `check_mastery.js` ALL OK (90); E06–E11 numbers.json unchanged. Site at 1280: Briefings card (08:02, level 12, 1350–1850, 4 checkpoints, 8 matches); the player pauses at the pre-question (94.5 s) and grades C = 5 islands (counted by hand on the 4 × 5 grid); 0 console errors | ✅ |
| Season track | 1280: E06–E12 then dimmed E13–E15 in two rows of five; 375: the 4 nodes around the next briefing (E08–E11) + "SEE ALL 7 BRIEFINGS →" (44 px tap target), no horizontal scroll; 0 console errors from the current page | ✅ |
| Record | Commit 8d7747d calls the new pattern family "Graph traversal"; its name in `problems.js` is "Graph DFS / BFS" (left as is rather than rewrite pushed history) | ℹ️ |

## FSRS daily caps + time-aware grading (#8), the 4-week held-out check (#17) — 2026-12-05

| Area | Test | Result |
|---|---|---|
| Caps + grading | `tools/check_srs_daily.js` ALL OK (49: the grade table at the 0.6× / 1.5× edges, eligibility, FELT EASY = a direct Easy review within rounding, caps across two days, nothing held is dropped); `check_rematch` (81), `check_fsrs`, `check_mastery` (90), `check_patterns` still pass | ✅ |
| Caps in the app | 1280: 36 due → 30 queued (25 flashcards · 2 rematches · 3 templates), 6 rematches held with the DAILY CAP note; SHOW ALL DUE lists all 8 and keeps `all=1` across tabs; the nav badge, lobby WARM UP and mobile nav all read 30. 375: note fits, 44 px link, no horizontal scroll | ✅ |
| FELT EASY | a clean first attempt in 10 s: card shows 2D + FELT EASY → 8D; tapping it sets 8 days, S 8.296 (the research vector), revlog row grade 4 `felt: easy`, the button disappears. A stray "null" (append() of a null child) found and fixed before commit | ✅ fixed |
| Held-out check | `tools/check_probes.py` ALL OK (34): each item has exactly one correct option (run, or brute force), and no item's distinctive lines appear elsewhere on the site; two drafts replaced after spotting near-twins in the calibration test (a call count of 9, `show(n − 1)`) | ✅ |
| Held-out check in the app | 1280: Career 04 shows NO BASELINE YET → the #/probe intro → 12 items → 9/12 with r2, d3, g1 answered wrong on purpose (3/4 per area, as expected) → the table and NEXT CHECK OPENS 2027-01-02; #/probe then says NOT DUE YET. 375: code options overflowed the card (implicit grid track) and a sticky hover hid the amber pick — both fixed (minmax(0, 1fr), letter above the loops, a higher-specificity selected rule); the table fits on one line; 0 console errors | ✅ fixed |

## Research #13 (faded Parsons + COMPARE) and S02 · E13 "Order of Operations" — 2026-12-05

| Area | Test | Result |
|---|---|---|
| #13 checkers | `tools/check_parsons.py` ALL OK (14 faded puzzles: canonical + every accepted answer pass, every decoy version fails, an order passes iff it's listed); `tools/check_compare.py` ALL OK (17 twin pairs, 14 solution pairs across 11 families; every displayed output and step count re-run, 400 random inputs per pair); check_patterns, check_fsrs, check_templates, check_srs_daily, check_rematch still pass | ✅ |
| #13 review | Diff scan: the `eval(` lines run inside the Pyodide test harness (as Template Sprint already does); `depth.css` changed only in the block `gen_softcut.py` regenerates (114 → 117 cut rules) | ✅ |
| #13 in the app | 1280: hub shows 7 drills + the cheat card (COMPARE alone in the last grid row — left as is); a faded L1 "First true" build: CHECK runs all 8 hidden tests in Python → CLEAN BUILD, level 1 → 2; COMPARE twin pair (416 vs 494 → Knapsack DP, same principle, principle shown after the call) and speed pair (#739: 500,500 vs 2,001 comparisons — the 500,500 checked by hand); 375: no page-level horizontal scroll (code scrolls inside its block), clean console. Lobby/nav copy updated from six drills to seven | ✅ |
| E13 | `verify_media.py ep13`: sync worst 0 ms over 34 beats (501.48 s); compute_numbers ep06–ep13 ALL NUMBERS CHECKED; `check_hints_ep13.py` ALL OK; check_patterns (120 problems, 19 families), check_mastery (90), check_rematch (81) pass; diff + new files scanned (no network or file-system calls); contact sheet reviewed | ✅ |
| E13 motion | agent's final audit: 0 pops, 9 mild flickers (one the intended NO ORDER stamp), 2 static holds (~6 s, content on screen) kept rather than a third render; 8:21 — slightly over the 7–8 min target | ⚠️ accepted |
| E13 in the app | 1280: the player pauses at the pre-question (107.0 s); only option B is a valid order for the 7 arrows shown (checked independently); the lobby track reads E06–E13 + dimmed E14, E15. 375: the Briefings card (08:21, level 13, 1500–2100, 4 checkpoints, 6 matches) fits; clean console | ✅ |

## X-Ray Trust mode (#9) and S02 · E14 "Who's Connected?" — 2026-12-05

| Area | Test | Result |
|---|---|---|
| Trust mode | `tools/check_trust.py` ALL OK (1,347), `check_xray.py` ALL OK (1,280, with the new largest/rev presets), check_patterns OK; diff scanned; depth.css untouched | ✅ |
| Trust in the app | 1280: the gate ("no predictions on total() yet — trust usually clicks after 80%", TRY ANYWAY); combine `rest` fails one level deep on total([7]) with the NO UNWIND lesson, full run 1/11; `nums[0] + rest` → TRUSTED 11/11 (+25 XP) with the trust sentence; WRITE from a blank editor 11/11, recursion confirmed. 375: no overflow, no target under 44 px, clean console | ✅ |
| E14 | `verify_media.py ep14`: sync worst 0 ms over 30 beats (475.12 s); compute_numbers ep06–ep14 ALL NUMBERS CHECKED; `check_hints_ep14.py` ALL OK; check_patterns (126 problems, 20 families), check_mastery (90), check_rematch (81); files scanned | ✅ |
| E14 motion | agent's final audit: 1 mild pop (a cross-fade), 1 flicker (the intended REDUNDANT stamp), 0 static holds (six fixed with meaningful motion after render 1) | ✅ |
| E14 in the app | 1280: the player pauses at the pre-question (104.4 s); [4, 5] is the last edge on the 1-2-3-4-5 cycle (checked by hand) = the answer key; 375: the Briefings card (07:55, level 14, 1400–2050) fits; clean console | ✅ |
| Usage cap | the window was capped below 60% (the stricter of the user's evening messages): the contest agent paused at 39%, nothing new started from 35% | ✅ |

## Research #14 (mock contest + upsolve queue) — 2026-12-06

| Area | Test | Result |
|---|---|---|
| Checks | `tools/check_contest.js` ALL OK (113: seeded picks spread around your rating, nearest-miss choice, next-training-day due dates, whole contests through open / park / report / END / time-out, the cap and queue order, old saves and a reload mid-contest); check_srs_daily (49), check_rematch (81), check_mastery (90), check_patterns, check_fsrs, check_trust (1,347), check_xray (1,280), check_parsons (14), check_compare, check_probes (34), check_templates all pass | ✅ |
| Review | the agent's diff (core.js, ranked.js, review.js, plan.js, views.css, check_contest.js) scanned twice — before resuming it and after: contest logic and screens only, no network or storage calls beyond the existing store | ✅ |
| Contest in the app (1280) | READY (A 76 % / B 50 % / C 36 %, problems hidden) → START → board (89:57 counting down, PATTERN HIDDEN chips) → lobby shows RESUME CONTEST → open A (contest side card, no hint ladder or coach) → CLEAN WIN (+15, toast, back to the board) → key B → FORFEIT via its modal (−32) → END CONTEST modal ("1 unopened problem goes back to the pool") → CONTEST OVER summary: A's pattern verdict, B's labels held for its upsolve, C back in the pool, UPSOLVE QUEUE #199 due Mon 7 Dec ("Sun is a rest day" — the QA profile rests Sat + Sun), +30 XP, CONTEST DEBUT award | ✅ |
| Upsolve | Review's UPSOLVE tab shows #199 (due Mon) dimmed; with its due date moved to today it heads the queue (one plain rematch held by the 2-rematch cap) → UPSOLVE · EDITORIAL MODE opens the staged-reveal card → a cold CLEAN WIN → VICTORY · UNRATED · UPSOLVE, "UPSOLVED · NOW ON THE REMATCH LADDER" | ✅ |
| Phone (375) | READY slot cards as compact rows, the board, the lobby's RESUME CONTEST, a contest timed out by moving its start back 91 min → lobby SEE RESULTS → TIME'S UP summary ("Nothing to upsolve: no problem was opened"); no page-level horizontal scroll; 0 console errors across the whole run | ✅ |
| Fixed during QA | the mode cards' SELECTED tag nearly touched the MOCK CONTEST title (moved up 5 px); Career showed the contest awards as auto-named tiles (now listed); the lobby had no way back to a contest's board (RESUME CONTEST / SEE RESULTS); the timed-out sub-line promised upsolves even when none were made (reworded) | ✅ fixed |
| Known limits | a contest that times out while you're away is closed (and its upsolves dated) on the day you come back; the 75/50/35 targets, the 200-point cut-off and 2 upsolves per contest are starting values; the bank has nothing below 1150, so a 1200 player's COMFORTABLE tops out near 57 % | ⚠️ noted |

## Achievements panel — 2026-12-06

| Area | Test | Result |
|---|---|---|
| Names | Career showed Drills / Range / Raids awards as auto-named tiles ("DRILLS ASM FIRSTTRY", "Unlocked in Drills / Range"); every award now has a row with its real title and where it was earned, shown once unlocked (the 9 core ones always show). Two titles were shared (GIANT SLAYER: a ranked upset and the first raid boss; ORACLE: X-Ray and the greedy tournament) — the raid one is now FIRST KILL, the greedy one CALLED IT | ✅ fixed |
| Check | new `tools/check_achievements.py` ALL OK (52): every `award()` call has a Career row with the same title, every row can be unlocked, no shared titles | ✅ |
| In the app | QA save at 1280 and 375: core 9 + STRESS TESTED (RANGE), ASSEMBLED, FIRST TRY (DRILLS), LEAP OF FAITH, FROM A BLANK PAGE (RANGE), oldest first; no horizontal scroll; 0 console errors | ✅ |

## S02 · E15 "The Weighted Road" — 2026-12-06

| Area | Test | Result |
|---|---|---|
| E15 | `verify_media.py ep15`: sync worst 0 ms over 29 beats (478.04 s). compute_numbers ep06–ep15 ALL NUMBERS CHECKED; the earlier numbers.json files are byte-identical. `check_hints_ep15.py` ALL OK: 18 LeetCode examples + 2,000–4,000 random inputs per problem vs Floyd–Warshall, every simple path, binary search + flood fill, Bellman-Ford. ep09–ep14 hint checks ALL OK. check_patterns (133 problems, 21 families), check_mastery (90), check_rematch (81); `tsc --noEmit` clean; files scanned | ✅ |
| E15 narration | "Dijkstra" is respelled for the voice only (say-fix). The rebuild synthesised 0 sentences, the wavs are byte-identical, and only the caption text changed | ✅ |
| E15 motion | the agent's final audit, render 2 of 2: 4 mild pops (3 where the route walker wraps a lap in template.c, 1 ripple starting at full opacity in small.a), 2 flickers (the intended NOT FINAL stamp; the race dot over a weight label for one frame), 1 static stretch of 5.6 s (template.b, while a small staircase animates). Down from 4 / 2 / 8; left as is because both renders are used | ⚠️ minor |
| E15 in the app | tested on a clean copy of the site (HEAD + E15) while another agent edits site/js. 1280: the player pauses at the pre-question (105.8 s). The answer 10 (1→2→3→4→5 = 2+3+1+4) was checked by hand; 13 is the fewest-links route, 23 the sum of the other nodes' times. Enter resumes at 111.9 s and the answer is saved. 375: checkpoint 2 (WHY IS IT FINAL?) fits, the code block scrolls sideways, D is saved as correct. Clean console at both sizes | ✅ |

## Research #16 Mock Room — 2026-12-06

| Area | Test | Result |
|---|---|---|
| Checks | on a clean copy of the site (HEAD + only the Mock Room files): check_mock (133), check_contest (113), check_rematch (81), check_mastery (90), check_srs_daily (49), check_patterns, check_fsrs and check_achievements (54) ALL OK; re-running `gen_softcut.py` changes nothing; files scanned (no network calls, no eval) | ✅ |
| Flow, 1280 + 375 | QA save with 3 of 9 Season 2 briefings: the locked card with OPEN ANYWAY → ready (#122 at 53 %; the reroll gave #496) → live (a think-aloud line stamped 0:10, Tab = 4 spaces, I'M STUCK twice within 30 s = 1 hint) → Ranked shows "one clock at a time", the lobby shows RESUME INTERVIEW, a reload resumes → END (confirmed) → debrief (self 3/3/2/2; the pasted SCORES line locks them; gap +0.5, "over-confident") → PARTIAL + pattern call → results (rated −13, upsolve tomorrow, YOU NAMED IT) → Career's panel and Review's "Mock interview · today · PARTIAL after 01:29". No horizontal scroll at 375; 0 console messages | ✅ |
| Lead fixes | COPY SCORE ME had the red main-action aura (a lone button in a `.row`) beside FINISH's; the chips touched the note under them (`.mk-note { margin: 0 }` beat `.mt-s`); Review's card said 01:28 where the results said 01:29 (floor vs round) | ✅ fixed |
| Known limits | how Claude behaves with the prompts is untested (only their wording is checked); Ranked's own awards can fire from an interview (SPEEDRUN on a very fast clean solve) because the problem goes through recordMatch; `#/mock` highlights no nav tab, like `#/probe` | ⚠️ noted |

## S02 · E16 "Two Strings, One Table" — 2026-12-07

| Area | Test | Result |
|---|---|---|
| E16 | `verify_media.py ep16`: sync worst 0 ms over 29 beats (472.11 s). compute_numbers ep06–ep16 ALL NUMBERS CHECKED; the earlier numbers.json files are byte-identical. `check_hints_ep16.py` ALL OK: 16 LeetCode examples + 1,200–2,500 random inputs per problem vs independent brute forces (every subsequence, set of positions, split of s3 or pair of starts; strings shortest first). ep09–ep15 hint checks ALL OK. check_patterns (140 problems, 21 families), check_mastery (90), check_rematch (81), check_mock (133); `tsc --noEmit` clean; files scanned | ✅ |
| E16 motion | the agent's audit of render 2 of 2: 0 pops, 0 flickers, 0 static stretches (only structural events: the title slam, wipes, checkpoint cards). Render 1 had 7 flickers and 5 static stretches of 5.7–8.1 s | ✅ |
| E16 narration | no say-fix: the agent checked Kokoro's phoneme strings (LCS read as letters, single letters as letter names); nobody has listened to it yet | ⚠️ unheard |
| E16 in the app | clean copy of the site (HEAD + E16). 1280: the player pauses at the pre-question (93.4 s; pauseAt 93.27). The answer 4 ("bead") and the feedback's other numbers were checked by hand (5 = shared letters, 2 = the run "ea", 3 = greedy b, r, d); CONTINUE resumes at 99.4 s and the answer is saved. 375: the same card fits (4 stacked options, CONTINUE in reach); a wrong pick shows LOCKED IN with the right answer; no horizontal scroll. Briefings lists E16 once; the bank has 140. 0 console messages | ✅ |
| Follow-ups fixed | `#/mock`, `#/probe` and `#/calibration` light RANKED, CAREER and PLAY (desktop nav and phone tab bar, with `aria-current`); on a fresh save a 5-minute clean interview solve awards FIRST BLOOD and GIANT SLAYER but not SPEEDRUN, while a 5-minute ranked win still does | ✅ fixed |

## S02 · E17 "Knapsack & Interval DP" — 2026-12-07

| Area | Test | Result |
|---|---|---|
| E17 | `verify_media.py ep17`: sync worst 0 ms over 33 beats (479.57 s). compute_numbers ep06–ep17 ALL NUMBERS CHECKED; the earlier numbers.json files are byte-identical. `check_hints_ep17.py` ALL OK: 14 LeetCode examples + 1,200–1,500 random inputs per problem vs independent brute forces (every subset, multiset or ordered sequence; every burst or cut order; plain recursion for the game). ep09–ep16 hint checks ALL OK. check_patterns (147 problems; knapsack 7, dp-2d 15), check_mastery (90), check_rematch (81), check_mock (133); `tsc --noEmit` clean; files scanned | ✅ |
| E17 motion | `motion_audit.py` re-run by the lead on the final video (render 2 of 2): 0 pops, 0 static stretches, 1 flicker of strength 4.0 (one half-frame at 0:41.8 as the solver's-loop ring docks; the agent's lossless PNG renders of those frames audit clean, so it reads as encoding). Render 1 had 2 static stretches (5.3 s and 8.0 s) | ✅ |
| E17 narration | no say-fix: the agent checked that Kokoro reads "knapsack" with a silent k; nobody has listened to it yet | ⚠️ unheard |
| E17 in the app | clean copy of the site (HEAD + E17) with the QA save. 1280: the player pauses at the pre-question (87.6 s; pauseAt 87.4); B shows GOOD INSTINCT with the explanation (A's greedy 7 and 5, C leaves a 2 out, D's total is 12); CONTINUE resumes and the answer is saved (a second pass plays straight through). 375: the same card fits (355 px wide, 4 stacked options, CONTINUE in reach); no horizontal scroll. 0 console errors on the final load (a 409 from an earlier load was the save sync's conflict guard, set off by clearing the test browser's storage) | ✅ |

## S02 · E18 "Intervals & Sweep" — 2026-12-07

| Area | Test | Result |
|---|---|---|
| E18 | `verify_media.py ep18`: sync worst 0 ms over 30 beats (468.25 s). compute_numbers ep06–ep18 ALL NUMBERS CHECKED; the earlier numbers.json files are byte-identical, and ep18's is the same on a second run. `check_hints_ep18.py` ALL OK: 24 LeetCode examples and touching cases, plus 1,500–2,000 random inputs per problem, against independent brute forces (a number line, every pair, every grouping, every kilometre, every flower, every interval). ep09–ep17 hint checks ALL OK. check_patterns (154 problems; intervals 8, greedy 12), check_mastery (90), check_rematch (81), check_mock (133); `tsc --noEmit` clean. Files scanned before the renders and again at the end | ✅ |
| E18 motion | `motion_audit.py` re-run by the lead on the final video (render 2 of 2): 0 flickers, 0 static stretches, 1 pop of strength 6.0 (the threshold) at 4:32.1 (stress.d+8). The lead's frame strip of 4:32.0–4:32.2 shows the eased start of the [2, 3] / [1, 8] lane swap, with no jump. Render 1 had 5 pops (1 real) and 6 static stretches | ✅ |
| E18 narration | no say-fix: the agent checked Kokoro's phonemes for "sweep line", "inclusive", "disjoint", "twenty-four oh six" and "advance j"; nobody has listened to it yet | ⚠️ unheard |
| E18 in the app | clean copy of the site (HEAD + E18) with the QA save; the test server was restarted with a fresh save between the two widths. 1280: the player pauses at the pre-question (83.14 s; pauseAt 83.07); C shows GOOD INSTINCT with the explanation; CONTINUE resumes playback (92.9 s). 375: the same card fits (4 stacked options; the interval list scrolls sideways inside its code box; CONTINUE in reach); a tap on C works; no page-level horizontal scroll. 0 console errors at both widths | ✅ |

## S02 · E19 "Bits" — 2026-12-07

| Area | Test | Result |
|---|---|---|
| E19 | `verify_media.py ep19`: sync worst 0 ms over 29 beats (475.35 s). compute_numbers ep06–ep19 ALL NUMBERS CHECKED; the earlier numbers.json files are unchanged, and ep19's is the same on a second run. `check_hints_ep19.py` ALL OK: 26 LeetCode examples and edge checks (32-bit limits included), plus at least 1,000 random inputs per problem (36,641 pairs for 371) against brute forces with no bit tricks (a dictionary of counts, a set difference, bin(n).count("1"), ordinary +, every pair), under a line budget that is shown to stop the unmasked 371 loop on −1 + 1. ep09–ep18 hint checks ALL OK. check_patterns (161 problems, 22 families; bits 7), check_mastery (90), check_rematch (81), check_mock (133); `tsc --noEmit` clean. Files scanned before the resume and again at the end | ✅ |
| E19 motion | `motion_audit.py` re-run by the lead on the final video (render 1 of 2): 0 pops, 0 flickers, 0 static stretches, 0 events on in-between frames (structural, not counted: 1 pop, 12 flickers). Nothing was flagged, so no frame strips were needed | ✅ |
| E19 narration | one say-fix: "XOR" → "ex-or" (Kokoro said "zor" alone and spelled the letters mid-sentence); no earlier script contains the word. Nobody has listened to it yet | ⚠️ unheard |
| E19 in the app | clean copy of the site (HEAD + E19) with the QA save; the test server was restarted with a fresh save between the two widths. 1280: the player pauses at the pre-question (93.70 s; pauseAt 93.567); D shows GOOD INSTINCT with the explanation; CONTINUE resumes playback (103.3 s), and the answer reaches the server's save. 375: the same card fits (4 stacked options, D's text on two lines, CONTINUE in reach under the explanation); a tap on D works; no page-level horizontal scroll. 0 console errors at both widths | ✅ |
