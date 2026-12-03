# BOSS RAIDS engine: status (paused 2026-11-17)

## Files (engine side)
- `site/js/views/raids.js`: the whole feature (hub, raid page, rung view, fight page, the five checks, editor, Pyodide runner and judge, rewards). Exposes `OPT.raids = { list, progress, runner, tag() }`.
- `site/js/raid-runner.worker.js`: module worker. Loads Pyodide 314.0.8 from the same jsDelivr path as range.js, and runs one stdin→stdout test per message.
- `site/css/raids.css`: all styles, prefixed `rd-`.
- `site/data/raids/_sample.js`: dev sample "THE STAIRWELL" (AtCoder ABC129 C). It has 5 rungs (one per check type: number, table, line, order, mcq), 1 task, and 12 judge tests, all verified with Python and a brute force. It is NOT linked in index.html. It loads via `#/raids?sample=1`, `#/raids?id=sample`, or automatically when no real raid is registered.

## Verified in Playwright at 1440 px (server on :8766 with `--save-dir` in the scratchpad, so the real save was never touched)
- **Hub:** 3 real raids sorted by `order`, tier-coloured rating chips, topic bar, pips with the boss at the end, and NEW, CLIMBING and DEFEATED states. The sample appears with `?sample=1`.
- **Raid page:** dossier, wall with big numbers, and a pretest that is stored and shows its reveal. The tower shows the boss at the summit, the current rung pulsing, and XP plus hints used on cleared rungs. Locked rungs are refused when deep-linked.
- **Checks, each tested wrong and then right:**
  - number: trimming works.
  - table: checked per cell; correct cells lock in.
  - line: whitespace-insensitive.
  - order: tap-to-add, tap-select + UP/DOWN/REMOVE, and a real mouse drag.
  - mcq: wrong options are struck out; keys A–E and 1–5 work.
- **Rewards:** hint caps of 1, .75, .55 and .35; −10% per miss (floor 50%); REVEAL clears the rung at 20%; `addXP` and `log("raids")` fire. Progress persists across a reload.
- **Rung task runner:** WA shows the first differing line, then AC gives +15 XP once.
- **Judge:** RE shows the traceback's last line and the line number. WA shows the first differing line. TLE kills and restarts the worker, and stops after two time-outs. AC defeats the boss: XP scaled for hints and reveals, `rate({…, k: 24, source: "raid"})`, and achievements fire. The honor-system claim works. DEFEATED marks persist.
- **Shipped content through the worker (Pyodide, Python 3.14.2), all passing:**
  - fence: 21/21. The 5,000-deep staircase test takes 1.16 s.
  - market: 16/16 tests plus 3 examples.
  - digits: 16/16 plus 3, max 1.2 s.
  - sample: 12/12 plus 3.

## Finished (2026-11-17, second pass)
- **Lobby:** BOSS RAIDS mode card added to `modes` in `lobby.js` (violet, live `OPT.raids.tag()`), routes to `#/raids`. With 5 cards the `grid-4` leaves the fifth on its own row on desktop.
- **Phone pass at 375x812 and 390x844** over hub, all 3 raids plus the sample: wall, pretest, tower, every rung page, fight page. Checked `scrollWidth <= innerWidth`, targets >= 44 px (scripted audit), table check (scrolls inside `.rd-tablewrap`, cells 52x44), order check rows >= 44, code blocks scroll in their box, judge Run 3 examples gives AC on the phone.
- **Fixes:** fill-the-blank input now 44 px on phones; the "fighting early" rung link is a 44 px target (`.rd-inline-link`); phones get INDENT / DEDENT buttons under the editor (no Tab key on a phone keyboard) and the keyboard-shortcut hint is hidden at <= 760 px or on coarse pointers (`editorHelp(ed)`, `.rd-touchkeys`).
- **Console sweep:** zero errors across hub, sample, and every raid, rung and fight page, at 1440 and at 390 (error events, unhandled rejections, console).
- Bottom padding for the phone tab bar comes from core's `.view` padding at <= 760 px.

## Known gaps / notes
- The Pyodide version is duplicated in raids.js (`PYO_VERSION`). It would be better as a shared `OPT.PYODIDE_BASE` constant in core.js (a core change, not made).
- Opened as `file://`: the judge shows a clear "use PLAY.bat" message, and the official-judge path still works.
- On the fight page, the "ALL TOGETHER" section stays locked until every rung is cleared. The judge itself is usable early, with a "fighting early" banner.
- Not re-run on a real touch device: drag-to-reorder by finger (tap-select + UP/DOWN/REMOVE is the phone path and was verified).
