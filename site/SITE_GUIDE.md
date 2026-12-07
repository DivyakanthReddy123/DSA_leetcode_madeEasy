# OPTIMAL// website — build guide

Single-page training site, **plain HTML + CSS + classic `<script>` files** (no build step, no ES modules) so it works
both from `file://` and from a local server (`python -m http.server 8765 --directory site`). Everything hangs off
the global `OPT` namespace defined in `js/core.js`. Read `js/core.js` and `css/optimal.css` before writing code.

## Views (pages)
A view registers itself and renders into a root element; `render` may return a cleanup function (clear timers, stop media,
remove global listeners). Navigation is hash-based: `#/range?lab=xray`.

```js
(function () {
  const { h } = OPT.util;
  OPT.register("range", {
    title: "Range",
    render(root, params) {           // params from the hash query string
      root.appendChild(h("div", { class: "h1" }, "THE RANGE"));
      const timer = setInterval(() => {}, 1000);
      return () => clearInterval(timer); // cleanup on navigation
    },
  });
})();
```
`OPT.go("range", { lab: "dp" })` navigates. Views must never assume another view's DOM exists.

## Core API (js/core.js)
- `OPT.util`: `h(tag, attrs, ...children)` (attrs: `class`, `style` object, `html`, `on*` handlers, `dataset`), `$`, `$$`, `clamp`, `lerp`,
  `fmtInt`, `fmtClock(sec)`, `todayKey()`, `shuffle(arr, rnd)`, `rng(seed)`, `pick`, `escape`, `copy(text)`, `debounce`, `highlightPy(code)` → HTML, `lcUrl(slug)`.
- `OPT.store.state` — the persisted save object. Mutate ONLY via `OPT.store.update(s => { ... })` (auto-saves + emits `change`).
  Your module may own `state.drills.<yourKey>` / `state.range.<yourKey>` (create them lazily). Don't touch other keys.
- `OPT.player`: `addXP(amount, reason)`, `log(kind, n)` (kinds: `drills`, `range`, `reviews`, `matches`, `episodes`, `minutes`),
  `award(id, title, desc)` (one-time achievement toast; add every new id + title to Career's ACH or MORE list — `python tools/check_achievements.py`), `rating(topic)`, `overall()`, `levelInfo()`, `streak()`, `today()`.
  `rate({topic, difficulty, score, k, source, topics})` changes Elo — **drills and labs must NOT call it** (interleaved practice is
  supposed to feel harder; research says don't punish it). They award XP only. Without `k` it is an Elo v2 update (K from the topic's
  uncertainty `state.unc[t].u`, which the game then settles) — only ranked FIRST attempts call it that way; rematches never move Elo.
  A fixed `k` (checkpoints, raid bosses) leaves the uncertainty alone. Also `kFor(topic)`, `uncertainty(topic)`.
  Streaks: `streakInfo()` → `{count, best, restToday, risk}` (rest days via `restDays()`, 48-hour repair, `sessions(day)`).
- `OPT.srs`: `enrol(id, meta, due?)`, `schedule(id, grade 0-3, meta)`, `due(prefix)` (most at risk first), `preview(id, grade)`,
  `recall(item)`, `forecast()` — spaced repetition with **FSRS-6** (`js/fsrs.js`, default weights; `node tools/check_fsrs.js`
  runs the research's test vectors). Cards keep `{S, D, last, due, interval}`; every review is appended to `state.revlog`. `schedule(id, grade, meta, {hints, via})`
  also drives the **rematch ladder** (3 clean due rematches on different days retire a problem — `retired`, un-retire in
  Review; a sibling from the same pattern family within ±150 can stand in, `via`) and `state.srsCal` (every 20 rematch
  reviews, predicted vs actual recall moves a 0.5–2× interval multiplier). `node tools/check_rematch.js` tests both.
  `queue()` = today's due items within the **daily caps** (2 rematches + 30 cards; a first attempt isn't a rematch) →
  `{items, held, done, caps}` — badges, the lobby, Plan and Review use it (`#/review?all=1` shows everything due).
  `gradeFromResult(score, seconds, difficulty)`: a clean solve over 1.5 × the target time (20 / 35 / 50 min) is Hard;
  `easyEligible` + `feltEasy(id)` upgrade today's Good review to Easy (the result card's FELT EASY button).
  `node tools/check_srs_daily.js` tests both.
  Ids: `p:<pid>` rematches, `f:<ep>:<i>` briefing flashcards, `i:<pid>` missing-insight cards (text in `state.insights`).
- `OPT.sfx.play(name)`: `click hover select correct wrong lock tick whoosh rankup match defuse boom`.
- `OPT.ui`: `toast(msg, kind, ms, sub)`, `modal({kicker, title, body, actions, wide})`, `mcq({prompt, code, options, answer, explain, kind, onAnswer})`,
  `code(src)` (highlighted `<pre>`), `emblem(rating, size)`, `section(idx, title, rightNode)`, `burst(x, y)` (confetti), `countUp(el, from, to, ms)`, `inlineCode(str)`.
- `OPT.TOPICS` (`recursion backtracking dp greedy trees foundations`), `OPT.topic(id)`.
- Ranked labels (research B §2.3.3): every problem's `pattern` belongs to one of 14 families in
  `OPT_DATA.patternFamilies` (end of `data/problems.js`; `node tools/check_patterns.js` checks the mapping). The first 3
  problems after a briefing are labelled (`OPT.ranked.labelled(p)`); after that the found card hides topic, briefing and
  pattern, the match asks you to name the family before hint 1 (`OPT.ranked.patternChoices`), and the result grades
  it. `OPT.ranked.patternStats(n)` → Career's PATTERN CALLS card. The matchmaker never serves 3 in a row from one family
  and favours families that are easy to confuse with the last one (×1.5).
- Mastery & calibration (research B §2.3): `OPT.mastery(topic)` → M1 skill / M2 form / M3 durable + rusty + interview-ready
  and what's missing (thresholds are conventions — revisit after 6 weeks); `OPT.calib` → predicted vs actual for Elo win
  chances and FSRS recall; `OPT.plan.masteryGate()` → a gentle note in Plan/lobby, never a lock. `node tools/check_mastery.js`.
- Held-out probes (roadmap #17): `data/probes.js` = 12 recursion / DP / greedy items used nowhere else, retaken every 28
  days from Career's 4-WEEK CHECK (the `#/probe` view lives in `views/career.js`). Options are shuffled per run, nothing is
  marked and answers are never shown; runs go to `state.probes` (`{day, set, picks, score, seconds}`; bump `set` when items
  change). `python tools/check_probes.py` runs every item and checks it stays held out — keep these items out of other content.
- Mock contests (roadmap #14, `views/ranked.js`): 3 unplayed problems (COMFORTABLE / EVEN / STRETCH ≈ 75 / 50 / 35 %,
  `OPT.ranked.contestPick(seed)`) on one 90-minute clock; `startContest`, `openContestProblem`, `parkContestProblem`,
  `reportContestProblem`, `endContest(reason)`, `settleContest()` (any page may call it: a clock that ran out ends the
  contest). State: `state.contests = {active, log}` (normalize drops a malformed contest). Opened problems are rated first
  attempts through the shared `OPT.ranked.recordMatch`; still unsolved at the end = UNSOLVED (a rated loss). The 1–2 misses
  nearest your rating (never > 200 above, `upsolvePick`) become **upsolves**: `OPT.srs.markUpsolve(id, {cid, day, due})`
  flags the miss's own rematch card and moves it to the next training day (`upsolveDue`, past your rest days);
  `OPT.srs.upsolves()` lists them; they count toward the 2-rematch cap and go first in `queue()`; any review clears the
  flag. Review's UPSOLVE tab opens them in Editorial mode (`#/ranked?pid=…&rematch=1&upsolve=1`).
  `node tools/check_contest.js` tests all of it.
- Mock Room (roadmap #16, `views/mock.js`, route `#/mock`, Ranked's MOCK INTERVIEW card): a 45-minute think-aloud interview
  on one unplayed, title-safe problem from briefings you've watched (Medium preferred, ≈ 50–60 % win chance, pattern
  hidden, one reroll; `OPT.mock.pick(seed)` / `offer`). Opens at ⌈60 % × Season 2's planned briefings⌉ (built + `upcoming`)
  with an OPEN ANYWAY nudge. UMPIRE phase strip (5 / 10 / 20 / 10 min), a time-stamped think-aloud log, a code box (Tab =
  4 spaces) and Claude as the interviewer through copy-paste prompts (`OPT.mock.prompts`: START · I'M STUCK (logs a hint) ·
  CHECK MY APPROACH · WRAP UP · SCORE ME; none names the pattern, topic or family). Debrief: self-score 4 axes first, then
  Claude's (they lock yours), the gap, SOLVED / PARTIAL / NOT SOLVED, an optional pattern call. The problem is a rated first
  attempt through `OPT.ranked.recordMock` → `recordMatch`; a miss becomes an upsolve (Review's UPSOLVE card says "Mock
  interview" for `mk-` ids, `OPT.review.upsolveFrom`). While an interview is open Ranked waits. State: `state.mocks =
  {active, log}` (normalize drops a malformed interview, keeps 30). `node tools/check_mock.js`.
- Episodes: `OPT.episodeIds()` (every season in order, never the raid videos), `OPT.SEASONS` (code, name, lead text,
  `upcoming` planned episodes), `OPT.seasonOf(id)` (an episode's `series`, default `season01`), `OPT.seasonEpisodeIds(season)`,
  `OPT.episodeNum(id)`. Briefings shows one group per season; the lobby track shows the season of your next briefing.
- `OPT.bus.on/emit`. Events: `change rating rankup xp levelup activity streak route`.

## Running Python (Pyodide)
- `js/pyrun.js` → `OPT.pyrun`: one shared, killable Pyodide worker (`js/raid-runner.worker.js`, the Boss Raid judge).
  `runJSON(driverCode, stdin, ms)` runs a stdin → stdout driver and parses its last stdout line as JSON; a run that
  overruns `ms` kills the worker (the next run starts a fresh one). Needs http(s) (PLAY.bat), not `file://`.
- Users: Range lab 04 **Stress Test Lab** (`js/views/stress.js`, content + driver in `data/stress.js`, checked by
  `tools/check_stress.py`) and Drills' **Template Sprint** (`data/templates.js`, idioms card `data/idioms.js`, both checked by
  `tools/check_templates.py`). Trace Shot's trace tables come from `tools/trace_tables.py --write`. The Range labs have their own checkers too:
  `tools/check_xray.py` (Recursion X-Ray v2), `tools/check_trust.py` (the X-Ray's Trust mode: options, oracles, failure messages;
  progress in `state.range.xray.trust`), `tools/check_dp_lab.py` (DP Lab v2) and `tools/check_greedy_lab.py` (Greedy Lab v2). Drills' faded
  Code Assembly (`OPT_DATA.drills.faded`: per-pattern levels L1 order → L2 fill the key token → L3 type the key line, in
  `state.drills.assembly`) is checked by `tools/check_parsons.py`; COMPARE (`OPT_DATA.drills.twins` / `.solpairs`) by
  `tools/check_compare.py`, which re-runs every displayed output and step count. Re-run the checkers after
  editing any of that content.

## XP conventions
Correct drill answer +2…+6 (combo-scaled), round completed +15, lab challenge solved +20…+40, greedy broken +30, first-time achievements via `award`.
Always `OPT.player.log("drills"|"range")` once per completed round/challenge so streaks and daily missions update.

## Look & feel (css/optimal.css)
Tokens: `--bg --panel --panel-2 --line --text --muted --red --mint --amber --cyan --violet`, fonts `--f-display` (Bebas Neue),
`--f-head` (Barlow Condensed), `--f-body` (Barlow), `--f-mono` (JetBrains Mono), clip-paths `--cut-s --cut --cut-l`.
Classes: `.h1 .h2 .h3 .label(.label--red/mint/amber/cyan) .lead .muted`, `.card(.card--accent/mint/amber/cyan/flat/deep/hover) .corner`,
`.btn(.btn--ghost/mint/amber/cyan/dark/sm/lg/xl/block)`, `.chip(.chip--red/mint/amber/cyan/violet/solid)`, `.seg` (segmented control, `.on`),
`.options .option .key` (MCQ, states `.correct .wrong .selected`), `.feedback(--good/bad/info)`, `.code` (with highlightPy spans),
`.grid .grid-2/3/4 .grid-auto .row .stack .section-head`, `.bar > i` (progress), `.stat .stat-v .stat-l`, `.table`, `.input .textarea .select`,
fx: `.glitch .pulse .scan .stagger .fade-up`.
Semantic colours: red = action/danger/focus · mint = correct · amber = attention/cached · cyan = trust/info.
Module-specific CSS goes in your own file (`css/range.css` / `css/drills.css`, already linked). Keep it consistent: angled cut corners,
condensed uppercase labels, no rounded pill shapes, no new colours, dark only. Must work at phone width (≥ 360 px) with no horizontal scroll.

## Quality bar
- It should feel like a game client: snappy feedback (sound + motion) on every interaction, keyboard shortcuts where natural
  (1–4 / A–D for options, Space/Enter to continue), clear win/lose moments, personal bests.
- Content must be **correct**. Verify every code snippet, expected output, bug and fix by actually running Python
  (`python` is installed). Never guess an output.
- No external network calls except fonts and (Range only) the Pyodide CDN. No trackers, no analytics.
- Fail gracefully: if Pyodide or audio is unavailable, the rest still works.
- `node --check <file>` must pass for every JS file you write.

## Phone play, sync, install
- Mobile shell: below ~900 px a bottom tab bar (PLAY, BRIEFINGS, RANKED, RAIDS, REVIEW) plus a MORE sheet (RANGE, DRILLS, CAREER, PLAN, SETTINGS). Views must keep content clear of the bar (padding-bottom + safe areas), use `minmax(0,1fr)` grid tracks, and never scroll horizontally (`.view` clips x). Touch targets >= 44 px; no hover-only or drag-only interactions (Code Assembly has tap-to-place).
- Run for phones: `PLAY-PHONE.bat` = `python tools/serve.py --lan` (prints the LAN URL; first run triggers a Windows Firewall prompt: allow Python on **private** networks). Never start `--lan` from automated tests.
- Sync (`OPT.sync` in js/core.js, API in tools/serve.py): `GET /api/info`, `GET/PUT /api/save` (GET answers 200 `{"state": null}` when nothing is saved yet; PUT sends `base` and gets 409 when stale). Newest `updatedAt` wins; a device's first sync keeps its own progress; a replaced local copy is kept (`optimal.v1.before-sync`) and Settings offers RESTORE IT. Without the API (file://, static server) it silently turns off. Always change state via `OPT.store.update/save` so `updatedAt` advances.
- Install: `manifest.webmanifest` + icons in `site/icons/` (regenerate with `tools/make_icons.py`); users use Add to Home Screen.

## Typography, depth and glow (the "finish")
- **Type roles** (tokens in `css/optimal.css`), modelled on how Valorant's UI uses its two families:
  `--f-display` (Bebas Neue, the Tungsten role: page titles, hero numbers, big buttons) ·
  `--f-head` (DIN: tracked uppercase labels, nav, tags, button text) ·
  `--f-body` (DIN: text, the player's name as typed, stat numbers) · `--f-mono` (code).
  Valorant's own DIN Next / Tungsten are licensed fonts, so the DIN role uses **Bahnschrift** (the DIN 1451 that
  ships with Windows) when present and falls back to Barlow / Barlow Condensed elsewhere (phones).
- **Depth** (`css/depth.css`, loaded last): solid colour fills get a barely-visible "lit from above" finish —
  warm light on top, cool shade below, 1 px rims on shapes ≥ 18 px. Add new solid-fill selectors to its lists.
- **Glow** (same file): inner luminance on filled buttons; a soft aura only around each screen's main action
  (`.cta-aura` wrapper, or a row holding a single button); light at the tip of progress fills; faint light on
  page titles, your tier and hero numbers; an ambient stage light at the top of every page. Keep it subtle.
- **Gems** (`css/gems.css`, `OPT.ui.gem(glyph, color, size)`): glossy, lit-from-above icon tiles for the big tappable
  choices (lobby game modes, drill modes, the phone MORE sheet). One `--gc` hue drives everything: a coloured aura, a
  vertical body gradient, light glowing up from the bottom edge, a soft sheen on top, bright rims and an embossed
  white glyph. The shape is our soft cut. Glyphs: `OPT.GLYPHS` (24-unit grid) or raw SVG (`gem--s48` for 48-unit icons).
  Use them for choices, not for every icon — the glow only works because it's rare.
- **Soft cut** (same file, generated block): every box cut (`clip-path: var(--cut-s|--cut|--cut-l)`) is drawn by the
  browser instead — `border-radius` on the cut corners + `corner-shape: superellipse(0.45)` — so borders, outlines and
  glows follow the softened cut. Hover/selected borders use the card's own colour (`--hc` / `--mc` / `--tc`, else red).
  Browsers without `corner-shape` show gently rounded corners. After adding new cut rules, run
  `python tools/gen_softcut.py` (it rewrites only the marked block in `css/depth.css`).
