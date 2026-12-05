// Mastery gate + calibration panel checks (roadmap #12; research B §2.3.2, §2.2.5, §2.1.6) against the real site code,
// loaded headless, on synthetic histories:
//   1. reference problem + skill bar     2. M1 skill (settled rating)      3. M2 form (EMA of first attempts)
//   4. M3 durable (+ rusty)              5. interview-ready                6. status + "what's missing" phrases
//   7. calibration buckets (pure)        8. ranked / memory calibration of a save
//   9. the live store (older saves, nothing stored) and the Plan / lobby gate
// Run: node tools/check_mastery.js   (node tools/check_fsrs.js and node tools/check_rematch.js test FSRS and the ladder)
"use strict";
const fs = require("fs");
const path = require("path");
const site = (...p) => path.join(__dirname, "..", "site", ...p);

// ---- a headless page: window = global, an in-memory localStorage and a clock we can set ----
global.window = global;
const mem = {};
global.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const RealDate = Date;
let NOW = new RealDate(2026, 11, 1, 12).getTime();
global.Date = class extends RealDate {
  constructor(...a) {
    if (a.length) super(...a);
    else super(NOW);
  }
  static now() {
    return NOW;
  }
};
const setDay = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  NOW = new RealDate(y, m - 1, d, 12).getTime();
};
const at = (key, hour) => {
  const [y, m, d] = key.split("-").map(Number);
  return new RealDate(y, m - 1, d, hour || 12).getTime();
};
require(site("data", "problems.js"));
for (const f of fs.readdirSync(site("data", "episodes")).sort()) require(site("data", "episodes", f));
require(site("js", "fsrs.js"));
require(site("js", "core.js"));
require(site("js", "views", "plan.js"));
const { store, util: U, elo: ELO } = OPT;
const MS = OPT.mastery;
const R = MS.RULES;
const CAL = OPT.calib.RULES;
const S = () => store.state;

let fails = 0;
let n = 0;
function expect(name, ok, got) {
  n++;
  if (!ok) fails++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${name}${ok || got === undefined ? "" : ` (got ${JSON.stringify(got)})`}`);
}
const near = (a, b, tol) => a != null && b != null && Math.abs(a - b) <= (tol || 1e-9);
/** a pure evidence record (masteryInput's shape) with defaults that meet nothing */
const ev = (o) => Object.assign({ rating: 1200, ref: 1500, results: 0, first: [], delayed: 0, recall: null, live: 0, retired: 0, due: 0, nextDue: null }, o);
const firsts = (scores, seconds) => scores.map((s, i) => ({ score: s, seconds: Array.isArray(seconds) ? seconds[i] : seconds || 1200 }));
/** the EMA the research specifies, computed here independently: seed with the first score, then m ← 0.7·m + 0.3·S */
const emaOf = (xs) => xs.reduce((m, s, i) => (i === 0 ? s : 0.7 * m + 0.3 * s), null);
const seed = (obj) => store.importJSON(JSON.stringify(Object.assign({ version: 1 }, obj)));
const REC = OPT_DATA.problems.filter((p) => p.topic === "recursion").map((p) => p.id);
const DPS = OPT_DATA.problems.filter((p) => p.topic === "dp").map((p) => p.id);
const median = (xs) => {
  const s = xs.slice().sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

console.log("1 · reference problem + skill bar");
{
  const bank = [
    { id: 1, topic: "x", difficulty: "Medium", rating: 1700 },
    { id: 2, topic: "x", difficulty: "Medium", rating: 1400 },
    { id: 3, topic: "x", difficulty: "Medium", rating: 1500 },
    { id: 4, topic: "x", difficulty: "Hard", rating: 2400 },
    { id: 5, topic: "y", difficulty: "Medium", rating: 1400 },
    { id: 6, topic: "y", difficulty: "Medium", rating: 1700 },
    { id: 7, topic: "z", difficulty: "Easy", rating: 1200 },
    { id: 8, topic: "z", difficulty: "Easy", rating: 1300 },
  ];
  expect("median of the topic's Medium problems (odd count; a Hard doesn't move it)", MS.refOf("x", bank) === 1500);
  expect("even count → the mean of the middle two", MS.refOf("y", bank) === 1550);
  expect("no Medium problems → the median of all its problems", MS.refOf("z", bank) === 1250);
  expect("an empty topic → 1500", MS.refOf("w", bank) === 1500 && MS.refOf("w", null) === 1500);
  let bad = [];
  for (const t of OPT.TOPICS) {
    const mids = OPT_DATA.problems.filter((p) => p.topic === t.id && p.difficulty === "Medium").map((p) => p.rating);
    if (!mids.length || MS.ref(t.id) !== median(mids)) bad.push(t.id);
  }
  expect("real bank: every topic's reference = the median of its Medium ratings", bad.length === 0, bad);
  expect("skill bar: E = 0.80 exactly 240.8 points above the reference", near(MS.skillBar(1500), 1500 + 400 * Math.log10(4)) && near(ELO.expected(MS.skillBar(1500), 1500), 0.8, 1e-12));
  bad = [];
  for (const t of OPT.TOPICS) {
    const m = OPT.mastery(t.id);
    if (!(ELO.expected(m.bar, m.ref) >= 0.8 && ELO.expected(m.bar - 1, m.ref) < 0.8)) bad.push(t.id);
    if (!(ELO.expected(m.readyBar, m.ref + R.READY_PLUS) >= 0.8 && ELO.expected(m.readyBar - 1, m.ref + R.READY_PLUS) < 0.8)) bad.push(t.id + "/ready");
  }
  expect("every topic: the bar is the lowest whole rating with E ≥ 0.80 (and the ready bar at ref + 150)", bad.length === 0, bad);
  const m = MS.of(ev({ ref: 1500 }));
  expect("ref 1500 → bar 1741, interview-ready bar 1891", m.bar === 1741 && m.readyBar === 1891, [m.bar, m.readyBar]);
}

console.log("2 · M1 skill: rating at the bar, on a settled rating");
{
  expect("6 results settle a rating (per-game uncertainty 1 − 6/40 = 0.85)", R.SETTLE === 6);
  let m = MS.of(ev({ rating: 1741, results: 6 }));
  expect("1741 vs ref 1500 with 6 results → M1 met", m.m1.ok && m.m1.settled && m.m1.short === 0 && near(m.m1.u, 0.85), m.m1);
  m = MS.of(ev({ rating: 1740, results: 6 }));
  expect("1740 → 1 short (E 0.7992 < 0.80)", !m.m1.ok && m.m1.short === 1);
  m = MS.of(ev({ rating: 2400, results: 5 }));
  expect("any rating on 5 results → not settled, 1 more needed", !m.m1.ok && !m.m1.settled && m.m1.need === 1);
  m = MS.of(ev({ rating: 1740.6, results: 6 }));
  expect("a stored float rating rounds like the UI shows it (1740.6 → 1741)", m.m1.ok && m.rating === 1741);

  // through the save: rated first attempts + 2 placement answers per topic when calibrated
  setDay("2026-12-01");
  const rm = (pid, day, extra) => Object.assign({ pid, topic: "recursion", t: at(day), score: 1, seconds: 1200, outcome: "clean", hints: 0, expected: 0.7 }, extra);
  seed({
    profile: { calibrated: true },
    ratings: { recursion: 1800 },
    matches: [
      rm(REC[0], "2026-11-01", { rated: true }),
      rm(REC[1], "2026-11-02", { rated: true }),
      rm(REC[2], "2026-11-03", { rated: true }),
      rm(REC[3], "2026-11-04", { rated: true }),
      rm(REC[0], "2026-11-06", { rated: false, rematch: true }),
      rm(REC[1], "2026-11-07", { rated: false }),
      rm(DPS[0], "2026-11-08", { topic: "dp", rated: true }),
    ],
  });
  let x = MS.input("recursion", S(), U.todayKey(), OPT_DATA.problems);
  expect("calibrated + 4 rated → 6 results (rematches, replays and other topics don't count)", x.results === 6 && OPT.mastery("recursion").m1.ok, x.results);
  store.update((s) => (s.profile.calibrated = false));
  expect("not calibrated → just the 4 rated matches (2 more to settle)", OPT.mastery("recursion").m1.need === 2);
  seed({ matches: [rm(REC[0], "2026-11-01"), rm(REC[1], "2026-11-02"), rm(REC[0], "2026-11-05", { rematch: true })] });
  x = MS.input("recursion", S(), U.todayKey(), OPT_DATA.problems);
  expect("older saves without the `rated` flag: non-rematches count, rematches don't", x.results === 2, x.results);
}

console.log("3 · M2 form: EMA of first-attempt scores");
{
  let sc = [1, 1, 0, 1, 1, 1];
  let m = MS.of(ev({ first: firsts(sc) }));
  expect(`[1,1,0,1,1,1] → EMA ${emaOf(sc).toFixed(4)} over 6 → met`, m.m2.ok && near(m.m2.ema, emaOf(sc)) && near(m.m2.ema, 0.8971), m.m2);
  m = MS.of(ev({ first: firsts([1, 1, 1, 1, 1]) }));
  expect("five perfect first attempts → 1 short of the minimum 6", !m.m2.ok && m.m2.need === 1 && m.m2.ema === 1);
  m = MS.of(ev({ first: firsts([0.75, 0.75, 0.75, 0.75, 0.75, 0.75]) }));
  expect("EMA exactly 0.75 → met (the bar is ≥)", m.m2.ok);
  sc = [1, 1, 1, 0.15, 0, 0.55];
  m = MS.of(ev({ first: firsts(sc) }));
  expect(`a slump late weighs most: [1,1,1,.15,0,.55] → ${emaOf(sc).toFixed(4)} → not met`, !m.m2.ok && near(m.m2.ema, emaOf(sc)) && m.m2.need === 0);
  sc = [0, 0, 1, 1, 1, 1, 1];
  m = MS.of(ev({ first: firsts(sc) }));
  expect(`…and an early slump fades: [0,0,1,1,1,1,1] → ${emaOf(sc).toFixed(4)} → met`, m.m2.ok && near(m.m2.ema, emaOf(sc)));

  // through the save: first plays only, oldest first, siblings count, other topics don't
  setDay("2026-12-01");
  const mk = (pid, day, score, extra) => Object.assign({ pid, topic: "recursion", t: at(day), score, seconds: 1500 }, extra);
  const ms = [
    mk(REC[2], "2026-11-03", 0),
    mk(REC[0], "2026-11-01", 1, { rated: true }),
    mk(REC[1], "2026-11-02", 1, { rated: true }),
    mk(REC[0], "2026-11-04", 0, { rematch: true }), // a rematch: not a first attempt
    mk(REC[1], "2026-11-05", 0.15), // a replay: not a first attempt
    mk(REC[3], "2026-11-06", 1, { rematch: true, siblingOf: REC[0] }), // a sibling: an unseen problem, counts
    mk(DPS[1], "2026-11-07", 0, { topic: "dp", rated: true }),
  ];
  seed({ matches: ms });
  const x = MS.input("recursion", S(), U.todayKey(), OPT_DATA.problems);
  expect("first attempts, oldest first: [1 (Nov 1), 1, 0, 1 (sibling)]", JSON.stringify(x.first.map((f) => f.score)) === "[1,1,0,1]", x.first);
  seed({ matches: ms.slice().reverse() });
  expect("…the same whatever order the save lists them in", JSON.stringify(MS.input("recursion", S(), U.todayKey(), OPT_DATA.problems).first) === JSON.stringify(x.first));
}

console.log("4 · M3 durable: delayed passes + recall today (and rusty)");
{
  setDay("2026-12-20");
  const today = U.todayKey();
  const p = (pid) => `p:${pid}`;
  const card = (S, lastDaysAgo, extra) => Object.assign({ S, D: 5, last: U.addDays(today, -lastDaysAgo), due: U.addDays(today, Math.max(1, Math.round(S) - lastDaysAgo)), interval: Math.round(S), reps: 3, lapses: 0, clean: [] }, extra);
  seed({
    matches: REC.slice(0, 3).map((pid, i) => ({ pid, topic: "recursion", t: at(U.addDays(today, -40 + i)), score: 1, seconds: 1200, rated: true })),
    revlog: [
      { id: p(REC[0]), day: "2026-12-01", grade: 3, elapsed: 7, R: 0.9 }, // counts (exactly 7 days)
      { id: p(REC[1]), day: "2026-12-02", grade: 4, elapsed: 30, R: 0.8 }, // counts (Easy)
      { id: p(REC[2]), day: "2026-12-03", grade: 2, elapsed: 12, R: 0.9 }, // Hard: a pass, not a clean one
      { id: p(REC[0]), day: "2026-12-04", grade: 3, elapsed: 6, R: 0.92 }, // too soon
      { id: p(REC[1]), day: "2026-12-05", grade: 3, elapsed: null, R: null }, // a first attempt
      { id: p(REC[2]), day: "2026-11-01", grade: 0, migrated: true }, // migrated
      { id: p(DPS[0]), day: "2026-12-06", grade: 3, elapsed: 9, R: 0.9 }, // another topic
      { id: "f:ep01:0", day: "2026-12-07", grade: 3, elapsed: 9, R: 0.9 }, // a flashcard
    ],
    srs: {
      [p(REC[0])]: card(10, 10), // R = 0.900
      [p(REC[1])]: card(10, 0), // R = 1.000
      [p(REC[2])]: card(5, 40, { retired: true, retiredOn: "2026-11-10", clean: ["2026-10-01", "2026-10-20", "2026-11-10"] }), // retired: left out
      [p(REC[3])]: { reps: 0, lapses: 0, due: today }, // enrolled, never reviewed: left out
      [p(DPS[0])]: card(1, 30), // another topic
    },
  });
  let x = MS.input("recursion", S(), today, OPT_DATA.problems);
  expect("2 delayed passes (Good/Easy after ≥ 7 days; Hard, too-soon, first, migrated, other topic and flashcard rows don't)", x.delayed === 2, x.delayed);
  expect("recall = mean over reviewed recursion cards in rotation: (0.900 + 1.000) / 2", x.live === 2 && x.retired === 1 && near(x.recall, (FSRS.R(10, 10) + FSRS.R(0, 10)) / 2, 1e-12) && near(x.recall, 0.95, 1e-3), x);
  expect("due/next due come from the cards in rotation", x.due === 0 && x.nextDue === U.addDays(today, 1), [x.due, x.nextDue]);
  let m = MS.of(x);
  expect("2 passes → M3 not met, 1 more needed; recall fine", !m.m3.ok && m.m3.need === 1 && m.m3.recallOk);
  store.update((s) => s.revlog.push({ id: p(REC[2]), day: "2026-12-08", grade: 3, elapsed: 21, R: 0.85 }));
  m = OPT.mastery("recursion");
  expect("a 3rd delayed pass → M3 met", m.m3.ok && m.m3.passes === 3, m.m3);
  store.update((s) => (s.srs[p(REC[1])] = card(10, 50))); // R(50, 10) = 0.761 → mean (0.900 + 0.761) / 2 = 0.83
  m = OPT.mastery("recursion");
  expect("recall slips under 0.85 → M3 not met although the passes are in", !m.m3.ok && m.m3.passes === 3 && !m.m3.recallOk && near(m.m3.recall, (FSRS.R(10, 10) + FSRS.R(50, 10)) / 2, 1e-12), m.m3);
  m = MS.of(ev({ rating: 1800, results: 6, first: firsts([1, 1, 1, 1, 1, 1]), delayed: 3, recall: 0.8, live: 2 }));
  expect("skill + form + 3 delayed passes but recall 0.80 → RUSTY (not a demotion)", m.status === "rusty" && m.met === 2, m.status);
  m = MS.of(ev({ rating: 1800, results: 6, first: firsts([1, 1, 1, 1, 1, 1]), delayed: 2, recall: 0.8, live: 2 }));
  expect("…with only 2 passes it was never proven: building, not rusty", m.status === "building");
  m = MS.of(ev({ delayed: 3, recall: null, live: 0, retired: 2 }));
  expect("every card retired → the recall part holds (they proved themselves)", m.m3.ok && m.m3.recallOk);
  m = MS.of(ev({ delayed: 3, recall: null, live: 0, retired: 0 }));
  expect("no card at all → the recall part can't hold", !m.m3.ok && !m.m3.recallOk);
  m = MS.of(ev({ delayed: 3, recall: 0.85, live: 1 }));
  expect("recall exactly 0.85 → met (the bar is ≥)", m.m3.ok);
}

console.log("5 · interview-ready: M1 at reference + 150, median clean first-attempt solve ≤ 35 min");
{
  const base = { rating: 1891, results: 6 };
  const five = [1500, 1800, 2100, 2400, 2700];
  let m = MS.of(ev(Object.assign({ first: firsts([1, 1, 1, 1, 1], five) }, base)));
  expect("rating 1891 (ref 1500) + 5 clean solves with median 35:00 → ready", m.ready.ok && m.ready.median === 2100, m.ready);
  m = MS.of(ev(Object.assign({ first: firsts([1, 1, 1, 1, 1], [1500, 1800, 2101, 2400, 2700]) }, base)));
  expect("median 35:01 → not ready", !m.ready.ok && m.ready.median === 2101);
  expect("…and the phrase says so in mm:ss", MS.readyMissing(m).join() === "median clean solve 35:01 (needs ≤ 35:00)", MS.readyMissing(m));
  m = MS.of(ev(Object.assign({}, base, { rating: 1890, first: firsts([1, 1, 1, 1, 1], five) })));
  expect("rating 1890 → 1 short of the ready bar", !m.ready.ok && m.ready.short === 1);
  m = MS.of(ev(Object.assign({ first: firsts([1, 1, 0.85, 1, 1], [600, 600, 600, 600, 600]) }, base)));
  expect("a 0.85 win isn't clean → 4 solves, 1 more needed", !m.ready.ok && m.ready.solves === 4 && m.ready.need === 1);
  m = MS.of(ev(Object.assign({ first: firsts([1, 1, 1, 1, 1, 1], [9000, 1500, 1800, 2100, 2400, 2700]) }, base)));
  expect("only the last 5 clean solves count (an old 2.5-hour one drops out)", m.ready.ok && m.ready.median === 2100);
  m = MS.of(ev(Object.assign({}, base, { results: 5, first: firsts([1, 1, 1, 1, 1], five) })));
  expect("needs a settled rating too", !m.ready.ok);
  // through the save: a clean REMATCH is memory, not interview speed
  setDay("2026-12-01");
  seed({
    ratings: { recursion: 1900 },
    matches: [
      ...REC.slice(0, 4).map((pid, i) => ({ pid, topic: "recursion", t: at("2026-11-0" + (i + 1)), score: 1, seconds: 1200, rated: true })),
      { pid: REC[0], topic: "recursion", t: at("2026-11-09"), score: 1, seconds: 300, rematch: true },
      { pid: REC[4], topic: "recursion", t: at("2026-11-10"), score: 0, seconds: 2700, rated: true },
      { pid: REC[5], topic: "recursion", t: at("2026-11-11"), score: 0.85, seconds: 2400, rated: true },
    ],
  });
  m = OPT.mastery("recursion");
  expect("4 clean first attempts (+ a clean rematch, a forfeit and a 0.85 win) → 4 solves, not ready", m.ready.solves === 4 && !m.ready.ok, m.ready);
}

console.log("6 · status + what's missing");
{
  let m = MS.of(ev({}));
  expect("nothing played → NEW, nothing met", m.status === "new" && m.met === 0);
  m = MS.of(ev({ rating: 1610, results: 4, first: firsts([1, 1, 0.75, 1]), delayed: 1, recall: 0.93, live: 3 }));
  const txt = MS.missing(m).map((x) => x.text);
  expect("building: rating gap, settling, first attempts, delayed rematches — in that order", m.status === "building" && JSON.stringify(txt) === JSON.stringify(["+131 rating (to 1741)", "2 more rated matches to settle the rating", "2 more first attempts", "2 more clean rematches after 7+ days"]), txt);
  m = MS.of(ev({ rating: 1800, results: 1, first: firsts([0.15]) }));
  expect("singular phrases + no 'more' before any progress on M3", JSON.stringify(MS.missing(m).map((x) => x.text)) === JSON.stringify(["5 more rated matches to settle the rating", "5 more first attempts", "recent form 0.15 (needs 0.75)", "3 clean rematches after 7+ days"]), MS.missing(m).map((x) => x.text));
  m = MS.of(ev({ rating: 1800, results: 5, first: firsts([1, 1, 1, 1, 1]), delayed: 2, recall: 0.8, live: 1 }));
  expect("one of each", JSON.stringify(MS.missing(m).map((x) => x.text)) === JSON.stringify(["1 more rated match to settle the rating", "1 more first attempt", "1 more clean rematch after 7+ days", "recall 80% (needs 85%)"]), MS.missing(m).map((x) => x.text));
  m = MS.of(ev({ rating: 1800, results: 6, first: firsts([1, 1, 1, 1, 1, 1], 1200), delayed: 3, recall: 0.9, live: 2 }));
  expect("all three → MASTERED, nothing missing", m.status === "mastered" && m.met === 3 && MS.missing(m).length === 0);
  expect("…and the ready flag says what it lacks", JSON.stringify(MS.readyMissing(m)) === JSON.stringify(["+91 rating (to 1891)"]) && !m.ready.ok, MS.readyMissing(m));
  m = MS.of(ev({ rating: 1900, results: 6, first: firsts([1, 1, 1], 1200), delayed: 3, recall: 0.9, live: 2 }));
  expect("ready can't hold on 3 clean solves", JSON.stringify(MS.readyMissing(m)) === JSON.stringify(["2 more clean first-attempt solves"]), MS.readyMissing(m));
}

console.log("7 · calibration buckets (pure)");
{
  const { buckets, summary } = OPT.calib;
  const rows = [0.3, 0.5, 0.55, 0.6, 0.65, 0.7, 0.79, 0.8, 0.95, 1, 1.2, -0.1].map((p) => ({ p, a: 1 }));
  let b = buckets(rows, CAL.RANKED, 2);
  expect("edges [0, .5, .6, .7, .8, 1]: lower edge in, upper edge out, last bucket takes 1.0, outliers go to the ends", JSON.stringify(b.map((x) => x.n)) === "[2,2,2,2,4]", b.map((x) => x.n));
  b = buckets([{ p: 0.62, a: 1 }, { p: 0.68, a: 0.55 }], CAL.RANKED, 2);
  const mid = b[2];
  expect("means and gap: predicted .65, actual .775, gap +.125 → predictions run low", near(mid.predicted, 0.65) && near(mid.actual, 0.775) && near(mid.gap, 0.125) && mid.verdict === "low", mid);
  expect("an empty bucket has no means and can't judge", b[0].n === 0 && b[0].predicted === null && b[0].actual === null && b[0].gap === null && b[0].verdict === "few");
  const one = (p, a, min) => buckets([{ p, a }], [0, 1], min)[0];
  expect("exactly 10 points below → ok (needs MORE than 0.10)", one(0.7, 0.6, 1).verdict === "ok");
  expect("11 points below → predictions run high", one(0.7, 0.59, 1).verdict === "high");
  expect("exactly 10 points above → ok", one(0.8, 0.9, 1).verdict === "ok");
  expect("under the minimum count → few, whatever the gap", one(0.7, 0, 2).verdict === "few" && !one(0.7, 0, 2).enough);
  const shown = one(0.6951, 0.8049, 1);
  expect("judged on the percentages shown: 80% vs 70% is 10 points → ok (the exact gap is .1098)", shown.pts === 10 && shown.verdict === "ok" && near(shown.gap, 0.1098), shown);
  const junk = [null, {}, { p: null, a: 1 }, { p: 0.5, a: NaN }, { p: "0.5", a: 1 }, { p: 0.5, a: 1 }];
  expect("malformed rows are skipped", summary(junk, 1).n === 1 && buckets(junk, CAL.RANKED, 1).reduce((s, x) => s + x.n, 0) === 1);
  const s = summary(Array.from({ length: 10 }, (_, i) => ({ p: 0.7, a: i < 6 ? 1 : 0.5 })));
  expect("summary over 10: predicted .70, actual .80 → ok, enough", s.n === 10 && near(s.predicted, 0.7) && near(s.actual, 0.8) && s.enough && s.verdict === "ok", s);
  expect("summary over 9 → not enough (the panel says so)", !summary(Array.from({ length: 9 }, () => ({ p: 0.7, a: 1 }))).enough);
}

console.log("8 · ranked + memory calibration of a save");
{
  const mt = (i, expected, score, extra) => Object.assign({ pid: 10000 + i, topic: "dp", t: at("2026-11-01") + i * 60000, expected, score, hints: 0, seconds: 900 }, extra);
  // 10 old rated matches with a tell-tale prediction, then 50 newer ones: only the newest 50 count
  const ms = [];
  for (let i = 0; i < 10; i++) ms.push(mt(i, 0.2, 0, { rated: true }));
  // 60–70% band (p .65): 1 / .35 alternating → .675 · 70–80% band (p .72): 1 / .55 → .775 · elsewhere clean wins
  const score = (i) => (i % 5 === 1 ? (i % 2 ? 1 : 0.35) : i % 5 === 2 ? (i % 2 ? 1 : 0.55) : 1);
  for (let i = 0; i < 50; i++) ms.push(mt(10 + i, [0.55, 0.65, 0.72, 0.85, 0.4][i % 5], score(i), { rated: true }));
  ms.push(mt(70, 0.7, 1, { rated: false, rematch: true })); // a rematch: memory, not skill
  ms.push(mt(71, 0.7, 1, { rated: false })); // a replay
  ms.push(mt(72, undefined, 1, { rated: true })); // no prediction recorded
  let c = OPT.calib.rankedOf({ matches: ms });
  expect("the last 50 rated matches only (rematches, replays and rows without a prediction are out)", c.total.n === 50 && c.buckets[0].n === 10 && near(c.buckets[0].predicted, 0.4), c.buckets.map((b) => [b.n, b.predicted]));
  expect("five bands of 10", JSON.stringify(c.buckets.map((b) => b.n)) === "[10,10,10,10,10]");
  expect("the aim band is 60–80%: 20 matches, predicted .685, actual .725", c.aim.n === 20 && near(c.aim.predicted, (0.65 + 0.72) / 2) && near(c.aim.actual, (0.675 + 0.775) / 2), c.aim);
  expect("60–70% band: predicted .65, actual .675", near(c.buckets[2].predicted, 0.65) && near(c.buckets[2].actual, 0.675) && c.buckets[2].verdict === "ok", c.buckets[2]);
  const b70 = c.buckets[3];
  expect("70–80% band: predicted .72, actual .775 (five 1s, five .55s)", near(b70.predicted, 0.72) && near(b70.actual, 0.775) && b70.verdict === "ok", b70);
  expect("honest → the sentence says so", /look honest/.test(OPT.calib.rankedNote(c)) && /Where the queue aims/.test(OPT.calib.rankedNote(c)), OPT.calib.rankedNote(c));
  const low = OPT.calib.rankedOf({ matches: Array.from({ length: 12 }, (_, i) => mt(i, 0.7, 0.4, { rated: true })) });
  expect("scores 30 points under the predictions → ratings run high", low.aim.verdict === "high" && /30 points short, so ratings run high/.test(OPT.calib.rankedNote(low)), OPT.calib.rankedNote(low));
  const odd = OPT.calib.rankedOf({ matches: Array.from({ length: 10 }, (_, i) => mt(i, i < 5 ? 0.6946 : 0.7, i < 5 ? 0.8866 : 1, { rated: true })) });
  expect("the sentence's points are the gap between the numbers it shows (70% → 94% = 24, not round(.246) = 25)", /predicted 70% and you averaged 94%: 24 points better/.test(OPT.calib.rankedNote(odd)), OPT.calib.rankedNote(odd));
  const old = OPT.calib.rankedOf({ matches: Array.from({ length: 4 }, (_, i) => mt(i, 0.7, 1)) });
  expect("older saves (no `rated` flag) count; under 10 → 'not enough data yet: 4 of 10'", old.total.n === 4 && /^Not enough data yet: 4 of 10 rated matches/.test(OPT.calib.rankedNote(old)), OPT.calib.rankedNote(old));

  const rv = (id, grade, Rv, extra) => Object.assign({ id, day: "2026-11-20", grade, elapsed: Rv == null ? null : 5, R: Rv }, extra);
  const log = [
    ...Array.from({ length: 8 }, (_, i) => rv(`p:${i}`, i < 6 ? 3 : 1, 0.9)), // 90–95%: 6 of 8 passed
    ...Array.from({ length: 4 }, (_, i) => rv(`p:${20 + i}`, 2, 0.82)), // 80–85%: 4 Hard = 4 passes
    rv("p:30", 3, null), // a first attempt: no prediction
    rv("p:31", 0, 0.9, { migrated: true }), // migrated
    rv("f:ep01:0", 3, 0.9),
    rv("i:5", 1, 0.95),
    rv("t:dfs", 4, 0.97),
  ];
  c = OPT.calib.memoryOf({ revlog: log });
  expect("rematch reviews with a prediction only: 12", c.total.n === 12);
  expect("pass = Hard or better: 90–95% band 6/8, 80–85% band 4/4", c.buckets[3].n === 8 && near(c.buckets[3].actual, 0.75) && c.buckets[1].n === 4 && c.buckets[1].actual === 1, c.buckets.map((b) => [b.n, b.actual]));
  expect("…the 90–95% band is under 5? no: 8 ≥ 5, 15 points under → amber", c.buckets[3].enough && c.buckets[3].verdict === "high");
  expect("flashcards, insights and templates get one summary (3 reviews, 2 passed)", c.cards.n === 3 && near(c.cards.actual, 2 / 3) && !c.cards.enough);
  expect("memory sentence for 12 reviews", /^Over 12 rematches FSRS predicted 87% recall and you passed 83%/.test(OPT.calib.memoryNote(c)), OPT.calib.memoryNote(c));
  expect("under 10 → not enough data yet", /^Not enough data yet: 3 of 10 rematch reviews/.test(OPT.calib.memoryNote(OPT.calib.memoryOf({ revlog: log.slice(0, 3) }))));
}

console.log("9 · the live store: older saves, nothing stored, the Plan / lobby gate");
{
  setDay("2026-12-10");
  store.reset();
  expect("a fresh save: every topic NEW, both panels 'not enough data yet'", OPT.TOPICS.every((t) => OPT.mastery(t.id).status === "new") && /^Not enough data yet: 0 of 10/.test(OPT.calib.ranked().note) && /^Not enough data yet: 0 of 10/.test(OPT.calib.memory().note));
  expect("the memory panel carries the interval multiplier", OPT.calib.memory().cal.mult === 1 && typeof OPT.calib.memory().cal.note === "string");
  // an older save: SM-2-lite card, no `rated` flags, no revlog → normalize + mastery work, and mastery writes nothing
  seed({
    ratings: { recursion: 1500 },
    srs: { [`p:${REC[0]}`]: { reps: 2, interval: 5, ease: 2.5, due: "2026-12-05", last: at("2026-11-30") } },
    matches: [{ id: "a", pid: REC[0], topic: "recursion", t: at("2026-11-30"), score: 1, seconds: 1400, hints: 0, outcome: "clean" }],
    xp: 300,
  });
  const before = store.exportJSON();
  const m = OPT.mastery("recursion");
  OPT.TOPICS.forEach((t) => OPT.mastery(t.id));
  OPT.calib.ranked();
  OPT.calib.memory();
  expect("an older save loads and is BUILDING (1 first attempt, a migrated card)", m.status === "building" && m.m2.n === 1 && m.m3.live === 1, m);
  expect("reading mastery / calibration changes nothing in the save", store.exportJSON() === before);

  // the gate: after ep01 (recursion), the next briefing is ep02 (DP) → recursion's durability is the nudge
  const watched = (ids) => Object.fromEntries(ids.map((id) => [id, { watched: true }]));
  const recBase = (extra) =>
    Object.assign(
      {
        profile: { calibrated: true, startEpisode: "ep01" },
        ratings: { recursion: 1800, dp: 1500 },
        episodes: watched(["ep01"]),
        matches: REC.map((pid, i) => ({ pid, topic: "recursion", t: at("2026-11-0" + (i + 1)), score: 1, seconds: 1300, rated: true })),
        revlog: [{ id: `p:${REC[0]}`, day: "2026-11-20", grade: 3, elapsed: 9, R: 0.9 }],
        srs: { [`p:${REC[0]}`]: { S: 30, D: 4, last: "2026-12-08", due: "2026-12-18", interval: 10, reps: 3, lapses: 0, clean: [] } },
      },
      extra,
    );
  seed(recBase());
  let g = OPT.plan.masteryGate();
  expect("ep01 watched, next ep02 → the gate names recursion for DP", !!g && g.pre === "recursion" && g.topic === "dp" && g.k === "m3", g && { pre: g.pre, topic: g.topic, k: g.k });
  expect("…in the roadmap's words", !!g && g.text.startsWith("Recursion isn't durable yet — 2 more clean rematches after 7+ days before leaning on it in DP."), g && g.text);
  expect("…with the next due date when nothing is due (and no button)", !!g && / The next recursion rematch comes due Fri 18 Dec\.$/.test(g.text) && g.go === null, g && [g.text, g.go]);
  const parts = MS.missing(g.m).map((x) => x.part);
  expect("each missing phrase names its part; the gate's headline covers 'passes', so Plan's 'Also' keeps the rest", g.part === "passes" && parts.includes("passes") && MS.missing(g.m).filter((x) => x.part !== g.part).every((x) => x.part !== "passes"), { part: g.part, parts });
  store.update((s) => (s.srs[`p:${REC[0]}`].due = "2026-12-09"));
  g = OPT.plan.masteryGate();
  expect("a recursion rematch due → 'REC REMATCHES · 1 DUE' opens the rematch queue", !!g && g.go && g.go.view === "review" && g.go.params.tab === "matches" && g.go.label === "REC REMATCHES · 1 DUE", g && g.go);
  seed(recBase({ revlog: [9, 10, 11].map((d) => ({ id: `p:${REC[0]}`, day: `2026-11-${d}`, grade: 3, elapsed: 8, R: 0.9 })), ratings: { recursion: 1700 } }));
  g = OPT.plan.masteryGate();
  expect("durable and in form but 41 points under the bar → a skill nudge + QUEUE REC", !!g && g.k === "m1" && /isn't solid yet — rating 1700 of the 1741/.test(g.text) && g.go.view === "ranked" && g.go.params.topic === "recursion", g && [g.k, g.text, g.go]);
  seed(recBase({ revlog: [9, 10, 11].map((d) => ({ id: `p:${REC[0]}`, day: `2026-11-${d}`, grade: 3, elapsed: 8, R: 0.9 })) }));
  expect("recursion mastered → no gate", OPT.mastery("recursion").status === "mastered" && OPT.plan.masteryGate() === null, OPT.mastery("recursion").status);
  seed(recBase({ revlog: [9, 10, 11].map((d) => ({ id: `p:${REC[0]}`, day: `2026-11-${d}`, grade: 3, elapsed: 8, R: 0.9 })), srs: { [`p:${REC[0]}`]: { S: 3, D: 6, last: "2026-11-11", due: "2026-11-14", interval: 3, reps: 4, lapses: 0, clean: [] } } }));
  g = OPT.plan.masteryGate();
  expect("recall faded (card 29 days past its S) → rusty, with the rematch button", OPT.mastery("recursion").status === "rusty" && !!g && /getting rusty — recall \d+% \(85% keeps it mastered\)/.test(g.text) && g.go && g.go.view === "review", g && g.text);
  seed({ profile: { calibrated: true, startEpisode: "ep02" }, ratings: { recursion: 1600 } });
  expect("placement skipped recursion and it was never played → quiet", OPT.plan.masteryGate() === null);
  seed(recBase({ episodes: watched(["ep01", "ep02", "ep03", "ep04"]), matches: DPS.slice(0, 2).map((pid, i) => ({ pid, topic: "dp", t: at("2026-11-1" + i), score: 1, seconds: 1300, rated: true })).concat(recBase().matches) }));
  g = OPT.plan.masteryGate();
  expect("next briefing ep05 (greedy) → its foundation DP comes first", !!g && g.pre === "dp" && g.topic === "greedy" && /before leaning on it in Greedy/.test(g.text), g && [g.pre, g.topic, g.text]);
  seed(recBase({ episodes: watched(["ep01", "ep02", "ep03", "ep04", "ep05", "ep06"]) }));
  expect("Season 02 foundations (nothing it builds on) → quiet", OPT.plan.masteryGate() === null);
}

console.log(fails ? `${fails} of ${n} FAILED` : `ALL OK (${n} checks)`);
process.exit(fails ? 1 : 0);
