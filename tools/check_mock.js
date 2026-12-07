// Mock Room checks (roadmap #16; docs/DSA_LEARNING_RESEARCH.md principle 10 + the weekly protocol) against the real
// site code, loaded headless:
//   1. the unlock: ceil(60 % × Season 2's PLANNED briefings), a bar that doesn't move as episodes land
//   2. the pick: unplayed, pattern hidden (title-safe), in the 50–60 % band, Medium preferred, watched briefings only
//   3. the clock and its phases across a real reload; think-aloud stamps; hints; time's up; END
//   4. the prompts: START (and every other) never names the pattern, topic or family; the log and code go in
//   5. the rubric: scores, Claude's SCORES line, the gap; self first, then Claude (which locks yours)
//   6. finishing: recordMatch (rated first attempt), an upsolve on a miss, the log, XP, awards, Career's summary
//   7. older and malformed saves
// Run: node tools/check_mock.js
"use strict";
const fs = require("fs");
const path = require("path");
const site = (...p) => path.join(__dirname, "..", "site", ...p);

// ---- a headless page: window = global, an in-memory localStorage and a clock we move by hand ----
global.window = global;
const mem = {};
global.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const RealDate = Date;
let NOW = new RealDate(2026, 11, 5, 10).getTime(); // Saturday 5 Dec 2026, 10:00
global.Date = class extends RealDate {
  constructor(...a) {
    if (a.length) super(...a);
    else super(NOW);
  }
  static now() {
    return NOW;
  }
};
const setDay = (key, hour) => {
  const [y, m, d] = key.split("-").map(Number);
  NOW = new RealDate(y, m - 1, d, hour == null ? 10 : hour).getTime();
};
const MIN = 60000;
const advance = (ms) => (NOW += ms);
const CODE = [site("js", "core.js"), site("js", "views", "ranked.js"), site("js", "views", "mock.js"), site("js", "views", "review.js")];
const load = () => {
  for (const f of CODE) delete require.cache[require.resolve(f)];
  CODE.forEach((f) => require(f));
  OPT.ui.toast = () => {}; // award() toasts; the checks have no DOM
};
require(site("data", "problems.js"));
for (const f of fs.readdirSync(site("data", "episodes")).sort()) require(site("data", "episodes", f));
require(site("js", "fsrs.js"));
load();
const U = OPT.util;
const S = () => OPT.store.state;
const M = () => OPT.mock;
const byId = Object.fromEntries(OPT_DATA.problems.map((p) => [p.id, p]));

let fails = 0;
let n = 0;
function expect(name, ok, got) {
  n++;
  if (!ok) fails++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${name}${ok || got === undefined ? "" : ` (got ${JSON.stringify(got)})`}`);
}
const S1 = ["ep01", "ep02", "ep03", "ep04", "ep05"];
const S2 = OPT.seasonEpisodeIds("season02");
const watch = (ids) => OPT.store.update((s) => ids.forEach((id) => (s.episodes[id] = { watched: true })));
/** a fresh save on `day`, every topic at `rating`, and `eps` watched (default: Season 1 + Season 2's first 9) */
const fresh = (day, rating, eps) => {
  setDay(day);
  OPT.store.reset();
  if (rating != null) OPT.store.update((s) => OPT.TOPICS.forEach((t) => (s.ratings[t.id] = rating)));
  watch(eps || S1.concat(S2.slice(0, 9)));
};
const matchOf = (pid) => S().matches.filter((m) => m.pid === pid);
const SELF = { comm: 3, solve: 2, code: 3, test: 2 };
/** start → `mins` minutes → END → self-scores → outcome (→ pick) → finish; returns {a, out} */
function interview(outcome, opts) {
  opts = opts || {};
  const o = opts.offer || M().offer(false);
  const a = M().start(o);
  if (!a) return { a: null, out: null };
  for (let i = 0; i < (opts.hints || 0); i++) {
    advance(MIN); // hints a minute apart (re-copies within 30 s don't count)
    M().useHint();
  }
  advance((opts.mins == null ? 30 : opts.mins) * MIN - (opts.hints || 0) * MIN);
  if (opts.line) M().addLine(opts.line);
  M().end();
  Object.entries(opts.self || SELF).forEach(([k, v]) => M().setScore("self", k, v));
  if (opts.claude) M().setClaude(opts.claude);
  M().setOutcome(outcome);
  if (opts.pick !== undefined) M().setPick(opts.pick);
  return { a, out: M().finish() };
}

console.log("1 · the unlock: ~60 % of Season 2's planned briefings");
{
  fresh("2026-12-06", 1500, []);
  const plan = M().seasonPlan();
  const nums = new Set(S2.map((id) => OPT.episodeNum(id)));
  OPT.SEASONS.find((s) => s.id === "season02").upcoming.forEach((u) => nums.add(u.num));
  expect("planned total = built ∪ upcoming (a built episode replaces its placeholder)", plan.total === nums.size && plan.ids.join() === S2.join(), { total: plan.total, size: nums.size });
  expect("today: E06–E19 = 14 planned → unlocks at ceil(0.6 × 14) = 9", plan.total === 14 && M().unlock().need === 9, M().unlock());
  let u = M().unlock();
  expect("a fresh save: 0/9, locked, 9 to go", u.watched === 0 && !u.ok && u.left === 9, u);
  watch(S1);
  expect("Season 1 briefings don't count", M().unlock().watched === 0);
  watch(S2.slice(0, 6));
  u = M().unlock();
  expect("6 Season 2 briefings → 6/9, still locked (the locked card says 6/9 — unlocks at 9)", u.watched === 6 && !u.ok && u.left === 3, u);
  watch(S2.slice(6, 8));
  expect("8 → still locked", !M().unlock().ok && M().unlock().watched === 8);
  watch([S2[8]]);
  u = M().unlock();
  expect("9 → unlocked", u.watched === 9 && u.ok && u.left === 0, u);
  // the bar doesn't move as episodes land: take away the newest built episode that replaced a placeholder (it's still
  // planned), or build the next planned one (a stand-in) — the planned total stays. Whatever episodes exist when this runs
  // (others are being made in parallel), the real data is put back exactly as it was.
  const s2 = OPT.SEASONS.find((s) => s.id === "season02");
  const builtNums = new Set(S2.map((id) => OPT.episodeNum(id)));
  const newest = S2.filter((id) => s2.upcoming.some((x) => x.num === OPT.episodeNum(id))).pop();
  const nextUp = s2.upcoming.find((x) => !builtNums.has(x.num));
  let before = null;
  let after = null;
  if (newest) {
    const keep = OPT_DATA.episodes[newest];
    delete OPT_DATA.episodes[newest];
    before = M().seasonPlan();
    OPT_DATA.episodes[newest] = keep;
  }
  if (nextUp) {
    const id = `ep${String(nextUp.num).padStart(2, "0")}`;
    OPT_DATA.episodes[id] = { code: `S02 · E${nextUp.num}`, title: nextUp.title, topic: "dp", series: "season02", duration: 600, level: nextUp.num };
    after = M().seasonPlan();
    delete OPT_DATA.episodes[id];
  }
  expect(`without ${newest || "—"} built (still planned), or with E${nextUp ? nextUp.num : "—"} built: still ${plan.total} planned (a built episode replaces its placeholder)`, (before || after) && (!before || (before.total === plan.total && before.ids.length === S2.length - 1)) && (!after || (after.total === plan.total && after.ids.length === S2.length + 1)) && M().seasonPlan().total === plan.total, { before: before && before.total, after: after && after.total });
  expect("raid build-up videos are never part of a season", !OPT.seasonEpisodeIds("season02").some((id) => /^raid/.test(id)));
  // the calibrated start point: plan.nextEpisode() skips earlier episodes ("so you don't redo basics") — they count as covered
  fresh("2026-12-06", 1500, []);
  OPT.store.update((s) => (s.profile.startEpisode = "ep04")); // a real placement result (calibration recommends ep01–ep05)
  expect("a Season 1 start point (all placement can recommend today) adds nothing to Season 2's count", M().unlock().watched === 0);
  expect("…but its earlier briefings count as covered for the pick (ep01–ep03)", ["ep01", "ep02", "ep03"].every(M().covered()) && !M().covered()("ep04"));
  OPT.store.update((s) => (s.profile.startEpisode = "ep08")); // hypothetical: a start point inside Season 2
  expect("a start point inside Season 2 would count the Season 2 episodes before it (E06, E07)", M().unlock().watched === 2);
}

console.log("2 · the pick");
{
  const leaksOwn = (p) => M().leaks(p.title, M().leakTerms(p));
  expect("titles that name a pattern are never picked: Sliding Window Maximum, Clone Graph, Binary Search, Merge Intervals, Implement Trie", [239, 133, 704, 56, 208].every((id) => !byId[id] || !M().titleSafe(byId[id])));
  expect("…but a word inside another word isn't a leak (\"Cheapest\" ⊅ heap)", !byId[787] || M().titleSafe(byId[787]));
  let bad = { played: 0, leak: 0, band: 0, scope: 0, fam: 0, medium: 0, none: 0 };
  let total = 0;
  for (const r of [1400, 1500, 1600, 1700]) {
    fresh("2026-12-06", r);
    const cov = M().covered();
    const topics = new Set(OPT.episodeIds().filter(cov).map((id) => OPT_DATA.episodes[id].topic));
    for (let seed = 1; seed <= 60; seed++) {
      const o = M().pick(seed);
      total++;
      if (!o) {
        bad.none++;
        continue;
      }
      const p = o.p;
      if (OPT.ranked.played(p.id)) bad.played++;
      if (leaksOwn(p).length) bad.leak++;
      if (!(o.e >= 0.5 && o.e <= 0.6)) bad.band++;
      if (!(p.episode ? cov(p.episode) : topics.has(p.topic))) bad.scope++;
      if (!OPT.ranked.famOf(p)) bad.fam++;
      if (p.difficulty !== "Medium") bad.medium++;
      if (Math.abs(OPT.elo.expected(OPT.player.rating(p.topic), p.rating) - o.e) > 1e-9) bad.band++;
    }
  }
  expect(`${total} picks at ratings 1400–1700: always one`, bad.none === 0, bad);
  expect("…never played before", bad.played === 0, bad);
  expect("…pattern hidden: the title names no pattern, family or topic", bad.leak === 0, bad);
  expect("…win chance within 50–60 % for your rating in its topic", bad.band === 0, bad);
  expect("…only from briefings you've watched (or, without a briefing, a topic you've watched one for)", bad.scope === 0, bad);
  expect("…always a problem with a pattern family to name at the end", bad.fam === 0, bad);
  expect("…Medium every time (Medium preferred)", bad.medium === 0, bad);
  fresh("2026-12-06", 1500);
  const a1 = M().pick(77);
  const a2 = M().pick(77);
  expect("deterministic: the same seed and history give the same problem", a1.p.id === a2.p.id);
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) seen.add(M().pick(seed).p.id);
  expect("different seeds draw from the best few (≥ 3 distinct over 60 seeds, at most TOP = 4)", seen.size >= 3 && seen.size <= M().RULES.TOP, seen.size);
  // a built briefing past the 9 watched here, with problems an interview could use (whichever exists when this runs)
  const later = S2.slice(9).find((ep) => OPT_DATA.problems.some((p) => p.episode === ep && M().titleSafe(p) && OPT.ranked.famOf(p)));
  const fromEp = (ep) => OPT_DATA.problems.filter((p) => p.episode === ep).some((p) => M().eligible().includes(p));
  expect(`a briefing you haven't watched (${later || "none built"}) never comes up`, !!later && !fromEp(later));
  watch([later]);
  expect("…until you watch it", !!later && fromEp(later));
  // played problems: two thirds of the bank played → never one of them
  fresh("2026-12-06", 1500);
  const playedIds = new Set(OPT_DATA.problems.filter((p, i) => i % 3 !== 0).map((p) => p.id));
  OPT.store.update((s) => playedIds.forEach((pid) => s.matches.push({ pid, t: Date.now(), score: 1, outcome: "clean" })));
  let leaked = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const o = M().pick(seed);
    if (o && playedIds.has(o.p.id)) leaked++;
  }
  expect("with 2/3 of the bank played: never a played problem", leaked === 0, leaked);
  OPT.store.update((s) => OPT_DATA.problems.forEach((p) => s.matches.push({ pid: p.id, t: Date.now(), score: 1 })));
  expect("everything played → no pick, no offer", M().pick(1) === null && M().offer(false) === null);
  // the weights on a synthetic pool: Medium beats Easy at the same win chance; learn mode is left for blocked practice
  const fam = OPT_DATA.patternFamilies[0];
  const mk = (id, rating, difficulty, title) => ({ id, rating, difficulty, title: title || `Problem ${id}`, topic: "dp", pattern: `${fam.prefixes[0]} — synthetic` });
  const pool = [mk(9001, 1465, "Easy"), mk(9002, 1465, "Medium"), mk(9003, 1300, "Medium"), mk(9004, 1700, "Medium"), mk(9005, 1465, "Medium", "Sliding Window Thing")];
  const o = { pool, ratingOf: () => 1500, isPlayed: () => false, inScope: () => true, learn: (p) => p.id === 9002 };
  const ids = new Set();
  for (let seed = 1; seed <= 40; seed++) ids.add(M().pick(seed, Object.assign({}, o, { learn: () => false })).p.id);
  expect("synthetic: an in-band Medium beats an in-band Easy and the far ones", ids.has(9002) && !ids.has(9005), [...ids]);
  expect("synthetic: the same Medium in learn mode (×0.05) mostly gives way to the Easy (×0.25)", (() => {
    let easy = 0;
    for (let seed = 1; seed <= 200; seed++) if (M().pick(seed, o).p.id === 9001) easy++;
    return easy > 100;
  })());
  expect("synthetic: a title that names a family is never eligible", !M().eligible(o).some((p) => p.id === 9005));
  // the offer: one reroll, fixed for the day, so a reload can't buy more
  fresh("2026-12-06", 1500);
  const f0 = M().offer(false);
  const f1 = M().offer(true);
  expect("the reroll gives a different problem", !!f0 && !!f1 && f0.p.id !== f1.p.id && f1.rerolled && !f0.rerolled, { f0: f0 && f0.p.id, f1: f1 && f1.p.id });
  expect("…and both are fixed for the day (a reload shows the same two)", M().offer(false).p.id === f0.p.id && M().offer(true).p.id === f1.p.id);
  setDay("2026-12-07");
  const g0 = M().offer(false);
  expect("a new day draws again (the seed includes the day)", !!g0 && (g0.seed !== f0.seed));
  setDay("2026-12-06");
}

console.log("3 · the clock and its phases, across a reload");
{
  fresh("2026-12-05", 1500);
  const o = M().offer(false);
  const a = M().start(o);
  expect("an interview starts: 45 minutes, saved in state.mocks.active, nothing logged", !!a && a.ms === 45 * MIN && S().mocks.active.id === a.id && a.pid === o.p.id && !a.log.length && a.hints === 0 && !a.endedAt);
  expect("…its start: the win chance in the band and your topic rating", a.e0 >= 0.5 && a.e0 <= 0.6 && a.r0 === 1500 && a.rating === o.p.rating);
  expect("one at a time", M().start(M().offer(true)) === null && M().blocker() === "mock");
  expect("Ranked waits: no mock contest while an interview is open", OPT.ranked.startContest(OPT.ranked.contestPick(3), 3) === null && OPT.ranked.contest() === null);
  const ph = (sec) => M().phaseAt(sec).phase.id;
  expect("phases: UNDERSTAND 0–5 · PLAN 5–15 · CODE 15–35 · TEST 35–45 min", ph(0) === "understand" && ph(299) === "understand" && ph(300) === "plan" && ph(899) === "plan" && ph(900) === "code" && ph(2099) === "code" && ph(2100) === "test" && ph(2699) === "test");
  expect("…past the end it stays on TEST, full", ph(3000) === "test" && M().phaseAt(3000).frac === 1 && M().phaseAt(450).frac === 0.25);
  expect("the minutes add up to the clock", M().PHASES.reduce((s, x) => s + x.min, 0) === M().RULES.MIN);
  advance(7 * MIN + 5000);
  const line = M().addLine("  brute force:\n all pairs, O(n^2)  ");
  expect("a think-aloud line is stamped 07:05 into the interview (whitespace tidied)", line && line.t === 425 && U.fmtClock(line.t) === "07:05" && line.text === "brute force: all pairs, O(n^2)", line);
  expect("an empty line is ignored", M().addLine("   ") === null && M().active().log.length === 1);
  expect("the phase now: PLAN", M().phaseAt(M().elapsed(M().active()) / 1000).phase.id === "plan");
  M().setCode("def solve(nums):\n    pass");
  expect("I'M STUCK logs a hint", M().useHint() === 1 && M().active().hintAt[0] === 425);
  advance(10000);
  expect("…copying it again within 30 s is the same hint request", M().useHint() === 1);
  advance(21000);
  expect("…after that it's a second hint", M().useHint() === 2);
  const startedAt = a.startedAt;
  load(); // ← a real reload: core.js re-reads the save from localStorage, ranked.js and mock.js load again
  const b = M().active();
  expect("after a reload: the same interview, start time and problem", !!b && b.id === a.id && b.startedAt === startedAt && b.pid === a.pid);
  expect("…its log, code and hints kept", b.log.length === 1 && b.log[0].t === 425 && b.code === "def solve(nums):\n    pass" && b.hints === 2);
  expect("…and the clock kept running: 37:24 left, still in PLAN", M().left(b) === 45 * MIN - (7 * MIN + 36000) && M().phaseAt(M().elapsed(b) / 1000).phase.id === "plan", M().left(b));
  advance(40 * MIN); // the tab was closed: the clock ran out meanwhile
  expect("time ran out while away: over, waiting to be scored", M().isOver(M().active()) && !M().active().endedAt && M().left(M().active()) === 0);
  expect("no more lines or hints once it's over", M().addLine("too late") === null && M().useHint() === 2 && M().active().log.length === 1);
  expect("settle() freezes it at 45:00 (any page may call it)", M().settle() === true && M().active().endedAt === startedAt + 45 * MIN && M().active().reason === "time" && M().elapsed(M().active()) === 45 * MIN);
  expect("…once", M().settle() === false);
  expect("the code box is frozen too", M().setCode("x") === false && M().active().code === "def solve(nums):\n    pass");
  load();
  expect("a reload after time's up still has it waiting to be scored", !!M().active() && M().active().endedAt === startedAt + 45 * MIN && M().isOver(M().active()));
  // END early
  fresh("2026-12-05", 1500);
  M().start(M().offer(false));
  advance(10 * MIN);
  expect("END after 10 minutes: the clock stops there", M().end() === true && M().active().reason === "ended" && M().elapsed(M().active()) === 10 * MIN);
  advance(60 * MIN);
  expect("…and stays stopped", M().elapsed(M().active()) === 10 * MIN && M().end() === false);
  // what blocks a start
  fresh("2026-12-05", 1500);
  OPT.store.update((s) => (s.activeMatch = { pid: 206, startedAt: Date.now(), hints: 0 }));
  expect("no interview while a ranked match is live", M().blocker() === "match" && M().start(M().offer(false)) === null);
  OPT.store.update((s) => (s.activeMatch = null));
  OPT.ranked.startContest(OPT.ranked.contestPick(9), 9);
  expect("…or while a mock contest runs", M().blocker() === "contest" && M().start(M().offer(false)) === null);
  fresh("2026-12-05", 1500);
  const op = M().offer(false);
  OPT.store.update((s) => s.matches.push({ pid: op.p.id, t: Date.now(), score: 1, outcome: "clean" }));
  expect("…or on a problem you've played", M().start(op) === null);
}

console.log("4 · the prompts never name the pattern, topic or family");
{
  fresh("2026-12-05", 1500);
  const blank = { log: [], code: "", hints: 0, hintAt: [], startedAt: Date.now(), ms: 45 * MIN, endedAt: null };
  const safe = OPT_DATA.problems.filter((p) => M().titleSafe(p) && OPT.ranked.famOf(p));
  let startBad = [];
  let allBad = [];
  let named = 0;
  for (const p of safe) {
    const ps = M().prompts(blank, p);
    const start = ps.find((x) => x.id === "start").text;
    const fam = OPT.ranked.famOf(p);
    const low = start.toLowerCase();
    // the literal names first (what a reader would call a leak), then every whole-word term
    if (low.includes(String(p.pattern).toLowerCase()) || low.includes(fam.name.toLowerCase()) || low.includes(OPT.topic(p.topic).name.toLowerCase()) || M().leaks(start, M().leakTerms(p)).length) startBad.push(p.id);
    for (const x of ps) if (M().leaks(x.text, M().leakTerms(p)).length) allBad.push(`${p.id}:${x.id}`);
    if (start.includes(`LeetCode ${p.id} "${p.title}"`)) named++;
  }
  expect(`START for all ${safe.length} pickable problems: never the pattern, its family or its topic`, !startBad.length, startBad.slice(0, 5));
  expect("…and it does name the problem (LeetCode id + title) for Claude to paraphrase", named === safe.length);
  expect("I'M STUCK, CHECK MY APPROACH, WRAP UP and SCORE ME never name them either", !allBad.length, allBad.slice(0, 5));
  // the shared wording itself: no family name or prefix and no topic, whatever the problem
  const neutral = { id: 1, title: "Placeholder Problem", topic: "zzz", pattern: "Zzz" };
  const every = [];
  for (const f of OPT_DATA.patternFamilies) every.push(...f.name.split(/[/()]/), ...f.prefixes);
  OPT.TOPICS.forEach((t) => every.push(t.id, t.name));
  const terms = [...new Set(every.map((x) => ` ${x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `).filter((x) => x.trim()))];
  const hits = M().prompts(blank, neutral).flatMap((x) => M().leaks(x.text, terms).map((t) => `${x.id}:${t}`));
  expect("the prompts' own wording contains no family or topic word at all", !hits.length, hits);
  // what goes in
  const live = Object.assign({}, blank, { log: [{ t: 65, text: "restating: return the indices" }, { t: 425, text: "brute force: all pairs" }], code: "def solve(nums):\n    return []", hints: 1, hintAt: [600] });
  advance(20 * MIN);
  const p0 = safe[0];
  const ps = M().prompts(live, p0);
  const T = Object.fromEntries(ps.map((x) => [x.id, x.text]));
  expect("five prompts: START · I'M STUCK · CHECK MY APPROACH · WRAP UP · SCORE ME", ps.map((x) => x.label).join(" · ") === "START · I'M STUCK · CHECK MY APPROACH · WRAP UP · SCORE ME");
  expect("START: an interviewer persona that asks me to think aloud, wants the complexity, presses on edge cases, keeps hints minimal and says they count", /You are my interviewer/.test(T.start) && /think out loud/.test(T.start) && /complexity/.test(T.start) && /edge cases/.test(T.start) && /minimal and say that it counts against me/.test(T.start) && /Don't volunteer hints/.test(T.start) && /in your own words/.test(T.start));
  expect("START carries no log or code (it opens the interview)", !/think-aloud/.test(T.start) && !/```/.test(T.start));
  expect("SCORE ME carries the stamped log and the code automatically", T.score.includes("01:05  restating: return the indices") && T.score.includes("07:05  brute force: all pairs") && T.score.includes("```python\ndef solve(nums):\n    return []\n```"));
  expect("…the four axes with their anchors, quoted evidence, one fix each, and the SCORES line to paste back", M().AXES.every((ax) => T.score.includes(ax.name) && ax.levels.every((l) => T.score.includes(l.replace(/\.$/, "")))) && /quote/.test(T.score) && /one concrete fix/.test(T.score) && T.score.includes("SCORES: COMMUNICATION n, PROBLEM SOLVING n, CODING n, TESTING n"));
  expect("…and the hints taken, with their times", /1 hint taken \(at 10:00\)/.test(T.score));
  expect("I'M STUCK, CHECK and WRAP UP carry the log and code too, and the time so far", ["stuck", "check", "wrap"].every((id) => T[id].includes("07:05  brute force: all pairs") && T[id].includes("def solve(nums):") && T[id].includes("20:00")));
  expect("CHECK MY APPROACH asks for probing questions only; WRAP UP for a follow-up, the complexity and one edge case", /only with the probing questions/.test(T.check) && /follow-up question/.test(T.wrap) && /complexity/.test(T.wrap) && /one edge case/.test(T.wrap));
  expect("with nothing typed yet the prompts say so", M().prompts(blank, p0).find((x) => x.id === "stuck").text.includes("(nothing yet)") && M().prompts(blank, p0).find((x) => x.id === "stuck").text.includes("(no code yet)"));
  console.log("       first lines:");
  ps.forEach((x) => console.log(`         ${x.label.padEnd(18)} ${x.text.split("\n")[0]}`));
}

console.log("5 · the rubric and the gap");
{
  const P = (t) => M().parseScores(t);
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  expect("Claude's SCORES line parses", eq(P("SCORES: COMMUNICATION 3, PROBLEM SOLVING 2, CODING 4, TESTING 1"), { comm: 3, solve: 2, code: 4, test: 1 }));
  expect("…in any case, with ':' or '/4' or a hyphen", eq(P("communication: 2/4 · problem-solving = 3/4 · Coding: 4 · testing 1"), { comm: 2, solve: 3, code: 4, test: 1 }));
  expect("…from a whole pasted reply: the last mention of each axis wins", eq(P("COMMUNICATION — 2. Evidence…\nCODING: 2 because…\n\nSCORES: COMMUNICATION 3, PROBLEM SOLVING 2, CODING 3, TESTING 2"), { comm: 3, solve: 2, code: 3, test: 2 }));
  expect("…a missing axis or an out-of-range score → nothing", P("SCORES: COMMUNICATION 3, PROBLEM SOLVING 2, CODING 4") === null && P("SCORES: COMMUNICATION 5, PROBLEM SOLVING 2, CODING 4, TESTING 1") === null && P("COMMUNICATION 0, PROBLEM SOLVING 2, CODING 4, TESTING 1") === null && P("") === null);
  const g = M().gap({ comm: 3, solve: 3, code: 3, test: 3 }, { comm: 2, solve: 3, code: 4, test: 1 });
  expect("the gap per axis is you − Claude", g.axes.map((x) => x.gap).join() === "1,0,-1,2" && g.axes.map((x) => M().gapWord(x.gap)).join() === "OVER,MATCHED,UNDER,OVER");
  expect("…mean +0.5 → over-confident", g.mean === 0.5 && g.word === "over" && /half a level above Claude on average: over-confident/.test(M().gapLine(g)) && /Biggest gap: TESTING \(\+2\)/.test(M().gapLine(g)), M().gapLine(g));
  const gu = M().gap({ comm: 1, solve: 2, code: 2, test: 1 }, { comm: 2, solve: 3, code: 3, test: 2 });
  expect("…mean −1 → under-confident", gu.mean === -1 && gu.word === "under" && /a full level below Claude on average: under-confident/.test(M().gapLine(gu)), M().gapLine(gu));
  const gm = M().gap({ comm: 2, solve: 3, code: 2, test: 3 }, { comm: 3, solve: 3, code: 2, test: 2 });
  expect("…within half a level → read yourself well", gm.word === "matched" && /read yourself well/.test(M().gapLine(gm)));
  expect("no gap without all four of both", M().gap({ comm: 3, solve: 3, code: 3 }, { comm: 2, solve: 3, code: 4, test: 1 }) === null && M().gap(SELF, null) === null);
  expect("every axis has 4 short anchors", M().AXES.length === 4 && M().AXES.every((ax) => ax.levels.length === 4 && ax.levels.every((l) => l.length > 5 && l.length <= 60)));
  // the debrief's order: yourself first, then Claude, which locks yours
  fresh("2026-12-05", 1500);
  M().start(M().offer(false));
  advance(20 * MIN);
  expect("no scoring while the clock runs", M().setScore("self", "comm", 3) === false && M().setOutcome("solved") === false);
  M().end();
  expect("Claude's scores wait for all four of yours", M().setScore("claude", "comm", 2) === false && M().setClaude({ comm: 2, solve: 2, code: 2, test: 2 }) === false);
  expect("a score must be 1–4 on a real axis", M().setScore("self", "comm", 5) === false && M().setScore("self", "style", 3) === false && M().setScore("self", "comm", 2.5) === false);
  Object.entries(SELF).forEach(([k, v]) => M().setScore("self", k, v));
  expect("yours can change until Claude's come in", M().complete(M().active().self) && M().setScore("self", "comm", 4) === true && M().active().self.comm === 4);
  expect("then Claude's can be clicked in…", M().setScore("claude", "comm", 2) === true && M().active().claude.comm === 2);
  expect("…and yours are locked from then on (an honest gap)", M().selfLocked(M().active()) && M().setScore("self", "comm", 2) === false && M().active().self.comm === 4);
  expect("Claude's SCORES line sets all four at once", M().setClaude(P("SCORES: COMMUNICATION 2, PROBLEM SOLVING 2, CODING 3, TESTING 1")) && JSON.stringify(M().active().claude) === JSON.stringify({ comm: 2, solve: 2, code: 3, test: 1 }));
  expect("FINISH needs an outcome", M().finish() === null && !!M().active());
  expect("the pattern call is a real family or a skip", M().setPick("not-a-family") === false && M().setPick(null) === true && M().active().named && M().active().pick === null);
}

console.log("6 · finishing: a rated first attempt, an upsolve on a miss, Career");
{
  // 6a · Saturday, NOT SOLVED with one hint and the wrong pattern call
  fresh("2026-12-05", 1500);
  const R = OPT.ranked;
  const xp0 = S().xp;
  const o = M().offer(false);
  const p = o.p;
  const r0 = Object.fromEntries(OPT.TOPICS.map((t) => [t.id, OPT.player.rating(t.id)]));
  const right = R.famOf(p);
  const wrong = OPT_DATA.patternFamilies.find((f) => f.id !== right.id);
  const { a, out } = interview("unsolved", { offer: o, hints: 1, mins: 30, line: "I'd try all pairs first", pick: wrong.id, claude: { comm: 2, solve: 2, code: 2, test: 1 } });
  const x = out && out.entry;
  const m = matchOf(p.id);
  expect("finished: the interview is logged and closed", !!x && M().active() === null && M().log().slice(-1)[0].id === a.id);
  expect("recorded in Ranked like a contest problem: one rated first attempt, mode \"mock\", its interview id", m.length === 1 && m[0].rated === true && m[0].mode === "mock" && m[0].mock === a.id && m[0].outcome === "unsolved" && m[0].score === 0, m[0]);
  expect("…timed by the interview (30 min), with its starting win chance and its hint", m[0].seconds === 1800 && m[0].expected === a.e0 && m[0].hints === 1);
  const dOwn = OPT.player.rating(p.topic) - r0[p.topic];
  expect("Elo moved by exactly the recorded delta (a loss), only in its topic", out.r.res && dOwn === out.r.res.delta && dOwn < 0 && x.delta === dOwn && OPT.TOPICS.filter((t) => t.id !== p.topic).every((t) => OPT.player.rating(t.id) === r0[t.id]), { dOwn, res: out.r.res });
  expect("…rated with Ranked's Elo (the rating history says \"mock\")", S().ratingHistory.slice(-1)[0].source === "mock");
  const card = OPT.srs.get(`p:${p.id}`);
  expect("a miss becomes an upsolve: its rematch card moves to Monday (Saturday, Sunday rest) and is flagged with the interview", !!card && card.due === "2026-12-07" && card.upsolve && card.upsolve.cid === a.id && x.upsolve && x.upsolve.due === "2026-12-07", { card, up: x.upsolve });
  expect("the pattern call feeds Career's pattern hit rate (graded wrong here)", m[0].pick === wrong.id && m[0].fam === right.id && R.patternStats().made === 1 && R.patternStats().right === 0);
  expect("the log keeps the scores, the outcome and the numbers, not the transcript", JSON.stringify(x.self) === JSON.stringify(SELF) && JSON.stringify(x.claude) === JSON.stringify({ comm: 2, solve: 2, code: 2, test: 1 }) && x.outcome === "unsolved" && x.hints === 1 && x.lines === 1 && x.rated && !("log" in x) && !("code" in x));
  expect("+30 XP for the interview on top of the match's own", S().xp - xp0 === out.r.xp + 30 && x.xp === 30, { gained: S().xp - xp0, match: out.r.xp });
  expect("FIRST INTERVIEW unlocked", !!S().achievements["mock-first"] && !S().achievements["mock-five"]);
  setDay("2026-12-06");
  expect("Sunday: the upsolve waits", OPT.srs.upsolves().some((u) => u.id === `p:${p.id}` && !u.isDue));
  setDay("2026-12-07");
  expect("Monday: it's due, first in the rematch cap, and opens as an upsolve (Editorial mode)", OPT.srs.queue().items.some((it) => it.id === `p:${p.id}` && it.upsolve) && R.startUpsolve(p) === true && S().activeMatch.upsolve === a.id);
  OPT.store.update((s) => (s.activeMatch = null));
  const upCard = OPT.srs.upsolves().find((u) => u.id === `p:${p.id}`);
  const src = OPT.review.upsolveFrom(upCard, p.id);
  expect("Review's UPSOLVE card says where it came from: \"Mock interview · NOT SOLVED after 30:00\"", src.what === "Mock interview" && src.when === "2026-12-05" && src.how === "NOT SOLVED after 30:00" && /after the interview/.test(src.why(upCard.due)), src);
  const cxSrc = OPT.review.upsolveFrom({ id: "p:1", upsolve: { cid: "cx-gone", day: "2026-12-05" } }, 1);
  expect("…while a mock contest's upsolve still says \"Mock contest\"", cxSrc.what === "Mock contest" && cxSrc.when === "2026-12-05" && cxSrc.how === "missed" && /after the contest/.test(cxSrc.why("2026-12-07")), cxSrc);
  // 6b · a weekday PARTIAL: 0.35, an upsolve the next day
  fresh("2026-12-09", 1500);
  const pb = interview("partial", { mins: 45 });
  const mb = matchOf(pb.a.pid)[0];
  expect("PARTIAL: score 0.35, a rated result, an upsolve due tomorrow (a Wednesday)", mb.outcome === "partial" && mb.score === 0.35 && mb.rated && pb.out.entry.upsolve && pb.out.entry.upsolve.due === "2026-12-10", { mb, up: pb.out.entry.upsolve });
  expect("…labelled PARTIAL in Ranked's history tables", (R.OUTCOMES.find((x) => x.id === "partial") || {}).label === "PARTIAL");
  // 6c · SOLVED clean: a win, no upsolve
  fresh("2026-12-09", 1500);
  const pc = interview("solved", { mins: 25, pick: null });
  const mc = matchOf(pc.a.pid)[0];
  expect("SOLVED, no hints: a CLEAN WIN (score 1), Elo up, no upsolve, a normal rematch later", mc.outcome === "clean" && mc.score === 1 && pc.out.r.res.delta > 0 && !pc.out.entry.upsolve && !OPT.srs.get(`p:${pc.a.pid}`).upsolve && OPT.srs.get(`p:${pc.a.pid}`).due > "2026-12-10");
  expect("…no pattern call made, so none is graded", !mc.pick && R.patternStats().made === 0);
  // 6d · SOLVED after hints: Ranked's hint caps; 5 hints count as 3
  fresh("2026-12-09", 1500);
  const pd = interview("solved", { hints: 2, mins: 30 });
  expect("SOLVED after 2 hints: capped at 0.55, like the hint ladder", matchOf(pd.a.pid)[0].score === 0.55 && matchOf(pd.a.pid)[0].hints === 2 && !pd.out.entry.upsolve);
  fresh("2026-12-09", 1500);
  const pe = interview("solved", { hints: 5, mins: 40 });
  expect("SOLVED after 5 hints: counted as 3 (0.35); the log keeps the real 5", matchOf(pe.a.pid)[0].score === 0.35 && matchOf(pe.a.pid)[0].hints === 3 && pe.out.entry.hints === 5);
  // 6e · five interviews → FULL LOOP, Career's summary, the cadence
  fresh("2026-11-02", 1500);
  expect("unlocked, none yet → due", M().due().due && M().due().days === null);
  const claudes = [{ comm: 2, solve: 2, code: 2, test: 1 }, null, { comm: 3, solve: 2, code: 3, test: 2 }, { comm: 3, solve: 3, code: 3, test: 3 }, null];
  for (let i = 0; i < 5; i++) {
    setDay(U.addDays("2026-11-02", i * 7));
    interview(i % 2 ? "solved" : "unsolved", { mins: 30, claude: claudes[i] || undefined });
    if (i === 0) expect("right after one: not due, the next in 7 days", !M().due().due && M().due().days === 0 && M().due().next === "2026-11-09");
  }
  const sm = M().summary();
  expect("five interviews → FULL LOOP, and Career counts 5 of 5", !!S().achievements["mock-five"] && sm.done === 5 && sm.goal === 5);
  expect("Career's trend: per axis the last 5, Claude's score where entered, else yours", sm.trend.comm.length === 5 && sm.trend.comm.map((t) => t.v).join() === "2,3,3,3,3" && sm.trend.comm.map((t) => t.claude).join() === "true,false,true,true,false", sm.trend.comm);
  // SELF = 3,2,3,2 against Claude 2,2,2,1 (+0.75) · 3,2,3,2 (0) · 3,3,3,3 (−0.5) → mean of the three = +0.083
  expect("…the calibration gap over the 3 interviews with Claude's scores", sm.gapN === 3 && Math.abs(sm.meanGap - (0.75 + 0 - 0.5) / 3) < 1e-9 && /Over 3 interviews with Claude's scores, you stayed within half a level/.test(M().gapSentence(sm.meanGap, sm.gapN)), { n: sm.gapN, mean: sm.meanGap });
  expect("…and the last interview's four axes, yours vs Claude's (none entered)", sm.last && JSON.stringify(sm.last.self) === JSON.stringify(SELF) && sm.last.claude === null && sm.gap === null);
  setDay(U.addDays("2026-11-30", 6));
  expect("6 days after the last: not due; 7 days: due", !M().due().due && (setDay(U.addDays("2026-11-30", 7)), M().due().due));
  expect("each interview's problem was a different, unplayed one", new Set(M().log().map((x) => x.pid)).size === 5);
}

console.log("7 · older and malformed saves");
{
  fresh("2026-12-05", 1500);
  const legacy = { version: 1, xp: 120, matches: [{ id: "m1", pid: 206, t: Date.now() - 86400000, score: 1, outcome: "clean", hints: 0 }], contests: { active: null, log: [] } };
  OPT.store.importJSON(JSON.stringify(legacy));
  expect("a save from before the Mock Room gets {active: null, log: []}", JSON.stringify(S().mocks) === JSON.stringify({ active: null, log: [] }), S().mocks);
  expect("…and keeps everything else", S().xp === 120 && S().matches.length === 1 && M().active() === null && !M().log().length);
  OPT.store.importJSON(JSON.stringify({ version: 1, mocks: "nope" }));
  expect("a malformed mocks value → the default", S().mocks.active === null && Array.isArray(S().mocks.log) && !S().mocks.log.length);
  const good = { id: "mk-1", pid: 206, startedAt: Date.now(), ms: 45 * MIN, log: [], code: "" };
  for (const [what, act] of [
    ["no id", Object.assign({}, good, { id: 5 })],
    ["no real start time", Object.assign({}, good, { startedAt: "noon" })],
    ["a zero-length clock", Object.assign({}, good, { ms: 0 })],
    ["a pid that isn't a number", Object.assign({}, good, { pid: "206" })],
    ["a log that isn't a list", Object.assign({}, good, { log: "x" })],
    ["code that isn't text", Object.assign({}, good, { code: 7 })],
    ["an array", [good]],
  ]) {
    OPT.store.importJSON(JSON.stringify({ version: 1, mocks: { active: act, log: [] } }));
    expect(`a broken open interview (${what}) is dropped`, S().mocks.active === null);
  }
  OPT.store.importJSON(JSON.stringify({ version: 1, mocks: { active: good, log: [null, { id: "x" }, { id: "mk-2", pid: 1 }, "junk", { id: 3, pid: 2 }] } }));
  expect("a well-formed one survives; only well-formed log entries stay", S().mocks.active && S().mocks.active.id === "mk-1" && S().mocks.log.length === 1 && S().mocks.log[0].id === "mk-2");
  OPT.store.importJSON(JSON.stringify({ version: 1, mocks: { log: Array.from({ length: 40 }, (_, i) => ({ id: `mk-${i}`, pid: i + 1 })) } }));
  expect("the log keeps the last 30", S().mocks.log.length === 30 && S().mocks.log[0].id === "mk-10" && S().mocks.active === null);
  // a scored interview and an open one survive export → import unchanged
  fresh("2026-12-05", 1500);
  interview("unsolved", { mins: 20 });
  M().start(M().offer(false));
  advance(3 * MIN);
  M().addLine("thinking about the edge cases");
  const a1 = OPT.store.exportJSON();
  OPT.store.importJSON(a1);
  const A1 = JSON.parse(a1);
  const B1 = JSON.parse(OPT.store.exportJSON());
  delete A1.updatedAt;
  delete B1.updatedAt;
  expect("export → import keeps the Mock Room as is (idempotent)", JSON.stringify(A1) === JSON.stringify(B1) && B1.mocks.log.length === 1 && B1.mocks.active.log.length === 1);
}

console.log(fails ? `${fails} of ${n} FAILED` : `ALL OK (${n} checks)`);
process.exit(fails ? 1 : 0);
