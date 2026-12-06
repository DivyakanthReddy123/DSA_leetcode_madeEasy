// Mock contest + upsolve queue checks (roadmap #14; research C F9) against the real site code, loaded headless:
//   1. contest selection: unplayed, spread around your rating, deterministic for a seed
//   2. the upsolve choice: nearest misses, at most 2, the hardest never over a nearer one, far-above skipped
//   3. due dates: the next training day (Saturday's contest → Monday with Sunday a rest day)
//   4. whole contests through OPT.ranked: open / park / report / END / time-out → Elo, FSRS, upsolves, the log
//   5. upsolves and the daily caps: they count toward the 2 rematches and go first; a review clears the flag
//   6. older saves load; a running contest survives a reload (a real one: core.js re-read from localStorage)
// Run: node tools/check_contest.js
"use strict";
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
const load = () => {
  for (const f of [site("js", "core.js"), site("js", "views", "ranked.js")]) delete require.cache[require.resolve(f)];
  require(site("js", "core.js"));
  require(site("js", "views", "ranked.js"));
  OPT.ui.toast = () => {}; // award() and streak repairs toast; the checks have no DOM
};
require(site("data", "problems.js"));
require(site("js", "fsrs.js"));
load();
const U = OPT.util;
const S = () => OPT.store.state;
const byId = Object.fromEntries(OPT_DATA.problems.map((p) => [p.id, p]));

let fails = 0;
let n = 0;
function expect(name, ok, got) {
  n++;
  if (!ok) fails++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${name}${ok || got === undefined ? "" : ` (got ${JSON.stringify(got)})`}`);
}
const fresh = (day, rating) => {
  setDay(day);
  OPT.store.reset();
  if (rating != null) OPT.store.update((s) => OPT.TOPICS.forEach((t) => (s.ratings[t.id] = rating)));
};
const ids = (picks) => picks.map((c) => c.p.id).join();
const near = (a, b, eps) => Math.abs(a - b) <= eps;
const OUT = (id) => OPT.ranked.OUTCOMES.find((o) => o.id === id);
const matchOf = (pid) => S().matches.filter((m) => m.pid === pid);

console.log("1 · contest selection");
{
  const R = OPT.ranked;
  fresh("2026-12-05", 1500);
  const a = R.contestPick(12345);
  const b = R.contestPick(12345);
  expect("3 problems", a.length === 3, a.length);
  expect("deterministic: the same seed (and history) gives the same problems in the same order", ids(a) === ids(b) && a.length === 3);
  expect("3 different problems", new Set(a.map((c) => c.p.id)).size === 3);
  expect("A/B/C = COMFORTABLE/EVEN/STRETCH, labelled by the actual win chance", a.map((c) => c.slot.letter + c.slot.id).join() === "Acomfort,Beven,Cstretch" && a[0].e >= a[1].e && a[1].e >= a[2].e);
  expect("spread around a 1500 rating: ≈75% / ≈50% / ≈35% (each within 0.12)", near(a[0].e, 0.75, 0.12) && near(a[1].e, 0.5, 0.12) && near(a[2].e, 0.35, 0.12), a.map((c) => +c.e.toFixed(3)));
  const sets = new Set();
  let spread = 0;
  let fams = 0;
  let unplayed = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const c = R.contestPick(seed);
    sets.add(ids(c));
    if (c.length === 3 && c[0].e - c[1].e >= R.CONTEST.STEP && c[1].e - c[2].e >= R.CONTEST.STEP && near(c[0].e, 0.75, 0.1) && near(c[1].e, 0.5, 0.1) && near(c[2].e, 0.35, 0.1)) spread++;
    if (new Set(c.map((x) => (R.famOf(x.p) || {}).id)).size === 3) fams++;
    if (c.every((x) => !R.played(x.p.id))) unplayed++;
  }
  expect("80 seeds: different seeds give different contests (≥ 15 distinct)", sets.size >= 15, sets.size);
  expect("80 seeds: always spread out — each slot ≥ 5 points harder than the last, each within 0.10 of its target", spread === 80, spread);
  expect("80 seeds: three different pattern families (interleaving)", fams === 80, fams);
  // only problems you've never played (only first attempts are rated)
  const playedIds = new Set(OPT_DATA.problems.filter((p, i) => i % 3 !== 0).map((p) => p.id)); // two thirds of the bank
  OPT.store.update((s) => playedIds.forEach((pid) => s.matches.push({ pid, t: Date.now(), score: 1, outcome: "clean" })));
  let leaked = 0;
  for (let seed = 1; seed <= 40; seed++) R.contestPick(seed).forEach((c) => playedIds.has(c.p.id) && leaked++);
  expect("40 seeds with 2/3 of the bank played: never a played problem", leaked === 0, leaked);
  expect("…still three per contest", R.contestPick(9).length === 3);
  const c1500 = R.contestPick(77);
  OPT.store.update((s) => s.matches.push({ pid: c1500[1].p.id, t: Date.now(), score: 0, outcome: "forfeit" }));
  expect("playing one of them changes the draw (history is part of the input)", ids(R.contestPick(77)) !== ids(c1500));
  // fewer than 3 unplayed → fewer picks, and no contest starts
  const keep = OPT_DATA.problems.filter((p) => !R.played(p.id)).slice(0, 2).map((p) => p.id);
  OPT.store.update((s) => OPT_DATA.problems.filter((p) => !keep.includes(p.id) && !R.played(p.id)).forEach((p) => s.matches.push({ pid: p.id, t: Date.now(), score: 1 })));
  const few = R.contestPick(5);
  expect("only 2 unplayed problems left → 2 picks (exactly those two)", few.length === 2 && few.map((c) => c.p.id).sort().join() === keep.slice().sort().join(), few.map((c) => c.p.id));
  expect("…and startContest refuses", R.startContest(few, 5) === null && R.contest() === null);
  // the pure rule on a synthetic pool: each slot draws from its TOP best fits
  const pool = [];
  for (let i = 0; i < 40; i++) pool.push({ id: 1000 + i, rating: 1100 + i * 20, topic: "dp", pattern: `Fam${i % 8} — synthetic` });
  const famOf = (p) => ({ id: p.pattern.split(" ")[0] });
  const o = { pool, ratingOf: () => 1500, isPlayed: () => false, fam: famOf };
  const s1 = R.contestPick(31, o);
  const s2 = R.contestPick(31, o);
  expect("synthetic pool: deterministic for a seed", ids(s1) === ids(s2));
  const fit = (p, t) => Math.exp(-Math.pow((OPT.elo.expected(1500, p.rating) - t) / R.CONTEST.SPREAD, 2));
  const top = (t) => pool.slice().sort((x, y) => fit(y, t) - fit(x, t)).slice(0, R.CONTEST.TOP + 2).map((p) => p.id); // + a little slack for the family penalty
  expect("synthetic pool: each pick comes from the best fits of some slot", s1.every((c) => [0.75, 0.5, 0.35].some((t) => top(t).includes(c.p.id))), s1.map((c) => c.p.id));
  expect("synthetic pool: three families", new Set(s1.map((c) => famOf(c.p).id)).size === 3);
  // a low rating: the bank's floor squeezes the spread, but the labels stay honest
  fresh("2026-12-05", 1200);
  let lowOk = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const low = R.contestPick(seed, { weight: R.contestWeight() });
    if (low.length === 3 && low[0].e - low[1].e >= R.CONTEST.STEP && low[1].e - low[2].e >= R.CONTEST.STEP && near(low[1].e, 0.5, 0.1) && near(low[2].e, 0.35, 0.1)) lowOk++;
  }
  expect("at 1200 (a fresh save; the bank's floor caps COMFORTABLE near 57%): 40 seeds, still three distinct levels and an honest EVEN / STRETCH", lowOk === 40, lowOk);
  // the matchmaker's preferences: watched briefings ×3, a fresh briefing's labelled problems kept for learn mode
  fresh("2026-12-05", 1500);
  const w0 = R.contestWeight();
  const ep = OPT_DATA.problems.find((p) => p.episode === "ep04");
  const before = w0(ep);
  OPT.store.update((s) => (s.episodes.ep04 = { watched: true }));
  const w1 = R.contestWeight()(ep);
  expect("a just-watched briefing's first problems (learn mode) are nearly never contest picks", R.labelled(ep) && w1 < before, { before, w1 });
  OPT.store.update((s) => OPT_DATA.problems.filter((p) => p.episode === "ep04").slice(0, 3).forEach((p) => s.matches.push({ pid: p.id, t: Date.now(), score: 1 })));
  const ep2 = OPT_DATA.problems.filter((p) => p.episode === "ep04" && !R.played(p.id))[0];
  expect("after its learn set, a watched briefing's problems weigh ×3 (×0.45 unwatched)", !!ep2 && near(R.contestWeight()(ep2), 3, 1e-9) && near(before, 0.45, 1e-9), { w: ep2 && R.contestWeight()(ep2), before });
}

console.log("2 · the upsolve choice");
{
  const P = (m, k, far) => OPT.ranked.upsolvePick(m, k, far);
  const pids = (xs) => xs.map((m) => m.pid).join();
  let r = P([{ pid: 1, gap: -190 }, { pid: 2, gap: 0 }, { pid: 3, gap: 108 }]);
  expect("all three missed (−190, 0, +108) → the two within reach; the hardest stays a plain rematch", pids(r.pick) === "2,1" && pids(r.extra) === "3" && !r.far.length, r);
  r = P([{ pid: 1, gap: 150 }, { pid: 2, gap: 40 }]);
  expect("+40 before +150 (the nearer miss first)", pids(r.pick) === "2,1");
  r = P([{ pid: 1, gap: 150 }, { pid: 2, gap: 40 }, { pid: 3, gap: 90 }]);
  expect("three above you → the two nearest (+40, +90), never the hardest (+150)", pids(r.pick) === "2,3" && pids(r.extra) === "1");
  r = P([{ pid: 1, gap: 260 }, { pid: 2, gap: 120 }]);
  expect("+260 is far above (> 200): skipped and reported; +120 picked", pids(r.pick) === "2" && pids(r.far) === "1");
  r = P([{ pid: 1, gap: 201 }]);
  expect("201 above → skipped, even when it's the only miss", !r.pick.length && pids(r.far) === "1");
  r = P([{ pid: 1, gap: 200 }]);
  expect("exactly 200 above → still an upsolve", pids(r.pick) === "1");
  r = P([{ pid: 5, gap: 300 }, { pid: 6, gap: 250 }, { pid: 7, gap: 220 }]);
  expect("all far above → no upsolve, all three reported (nearest first)", !r.pick.length && pids(r.far) === "7,6,5");
  r = P([]);
  expect("no misses → nothing", !r.pick.length && !r.extra.length && !r.far.length);
  r = P([{ pid: 9, gap: -50 }, { pid: 8, gap: -50 }]);
  expect("a tie → the lower id first (deterministic)", pids(r.pick) === "8,9");
  r = P([{ pid: 1, gap: -300 }, { pid: 2, gap: -20 }, { pid: 3, gap: -120 }]);
  expect("all below you → the ones closest to your rating first (−20, −120)", pids(r.pick) === "2,3" && pids(r.extra) === "1");
  r = P([{ pid: 1, gap: 40 }, { pid: 2, gap: -150 }]);
  expect("a miss below your rating (within reach) comes before one above it", pids(r.pick) === "2,1");
  r = P([{ pid: 1, gap: 10 }, { pid: 2, gap: NaN }, null]);
  expect("junk rows are ignored", pids(r.pick) === "1" && !r.extra.length && !r.far.length);
  const rnd = U.rng(7);
  let bad = 0;
  for (let k = 0; k < 3000; k++) {
    const cnt = 1 + Math.floor(rnd() * 5);
    const ms = Array.from({ length: cnt }, (_, i) => ({ pid: 100 + i, gap: Math.round(rnd() * 760 - 380) }));
    const out = P(ms);
    const d = (m) => Math.max(0, m.gap);
    const nearMs = ms.filter((m) => m.gap <= 200);
    if (out.pick.length > 2) bad++;
    if (out.far.some((m) => m.gap <= 200) || out.pick.concat(out.extra).some((m) => m.gap > 200)) bad++;
    if (out.pick.length + out.extra.length + out.far.length !== cnt) bad++;
    if (out.pick.length && out.extra.length && Math.max(...out.pick.map(d)) > Math.min(...out.extra.map(d))) bad++;
    if (nearMs.length && out.pick.length !== Math.min(2, nearMs.length)) bad++;
    const hardest = nearMs.reduce((x, y) => (!x || y.gap > x.gap ? y : x), null);
    if (hardest && out.pick.includes(hardest) && nearMs.some((m) => d(m) < d(hardest) && !out.pick.includes(m))) bad++;
  }
  expect("3000 random miss sets: ≤ 2 picked, far ⇔ > 200, nothing lost, nearest first, the hardest never over a nearer one", bad === 0, bad);
}

console.log("3 · due dates");
{
  const R = OPT.ranked;
  const D = R.upsolveDue;
  expect("2026-12-05 is a Saturday", U.keyToDate("2026-12-05").getDay() === 6);
  expect("Saturday's contest, Sunday a rest day (the default) → Monday", D("2026-12-05", [0]) === "2026-12-07");
  expect("a weekday contest → the next day", D("2026-12-02", [0]) === "2026-12-03");
  expect("Saturday with no rest days → Sunday", D("2026-12-05", []) === "2026-12-06");
  expect("Friday with Saturday + Sunday off → Monday", D("2026-12-04", [6, 0]) === "2026-12-07");
  expect("a Sunday contest (on a rest day) → Monday", D("2026-12-06", [0]) === "2026-12-07");
  expect("Tuesday with Wednesday off → Thursday", D("2026-12-01", [3]) === "2026-12-03");
  expect("across a year end (Thu 31 Dec, Friday off) → Sat 2 Jan", D("2026-12-31", [5]) === "2027-01-02");
  fresh("2026-12-05");
  expect("a fresh profile rests on Sunday", OPT.player.restDays().join() === "0");
  expect("the one-line reason names the rest day", /next training day: Sun is a rest day/.test(R.upsolveWhy("2026-12-05", "2026-12-07")) && /day after the contest/.test(R.upsolveWhy("2026-12-02", "2026-12-03")));
  OPT.srs.schedule("p:206", 0, { title: "x" }, { hints: 0 }); // a missed first attempt
  expect("a missed first attempt is due tomorrow (FSRS Again)", OPT.srs.get("p:206").due === "2026-12-06", OPT.srs.get("p:206").due);
  const c206 = OPT.srs.markUpsolve("p:206", { cid: "cx-t", day: "2026-12-05", due: "2026-12-07" });
  expect("markUpsolve moves the card to the upsolve day and flags it", c206.due === "2026-12-07" && c206.upsolve.cid === "cx-t" && c206.upsolve.day === "2026-12-05", c206);
  OPT.srs.schedule("p:21", 2, { title: "y" }, { hints: 0 }); // Good → due in 2 days (12-07)
  expect("…but never earlier than FSRS has it", OPT.srs.markUpsolve("p:21", { cid: "cx-t", day: "2026-12-05", due: "2026-12-06" }).due === "2026-12-07");
  expect("no card / not a problem card → nothing flagged", OPT.srs.markUpsolve("p:424242", { due: "2026-12-07" }) === null && OPT.srs.markUpsolve("f:ep01:0", { due: "2026-12-07" }) === null);
  OPT.store.update((s) => (s.srs["p:50"] = { S: 30, D: 5, last: "2026-11-01", due: "2026-12-01", interval: 30, reps: 4, lapses: 0, clean: ["a", "b", "c"], retired: true, retiredOn: "2026-11-01" }));
  expect("a retired card can't become an upsolve", OPT.srs.markUpsolve("p:50", { due: "2026-12-07" }) === null && !OPT.srs.get("p:50").upsolve);
  setDay("2026-12-06");
  expect("Sunday: listed as pending, not due, not in the queue", OPT.srs.upsolves().some((u) => u.id === "p:206" && !u.isDue) && !OPT.srs.queue().items.some((x) => x.id === "p:206"));
  setDay("2026-12-07");
  expect("Monday: due, and in the queue", OPT.srs.upsolves().some((u) => u.id === "p:206" && u.isDue) && OPT.srs.queue().items.some((x) => x.id === "p:206" && x.upsolve));
}

console.log("4 · whole contests through OPT.ranked");
{
  const R = OPT.ranked;
  // 4a · Saturday: A opened, parked, reopened and still open when the clock runs out; B solved; C never opened
  fresh("2026-12-05", 1500);
  const t0 = Date.now();
  const picks = R.contestPick(4242);
  const c = R.startContest(picks, 4242);
  expect("a contest starts: 3 problems, 90 minutes, nothing opened, saved in state.contests.active", !!c && c.problems.length === 3 && c.ms === 90 * MIN && c.problems.every((cp) => !cp.opened && !cp.result) && S().contests.active.id === c.id);
  expect("one at a time", R.startContest(picks, 1) === null);
  const [A, B, C] = c.problems.map((cp) => cp.pid);
  const topicOf = (pid) => byId[pid].topic;
  const r0 = Object.fromEntries(OPT.TOPICS.map((t) => [t.id, OPT.player.rating(t.id)]));
  expect("opening a problem makes it the active (rated) match, on the contest's clock", R.openContestProblem(A) && S().activeMatch.pid === A && S().activeMatch.contest === c.id && S().activeMatch.rated === true && S().activeMatch.hints === 0);
  expect("…while one is open, no other can be", R.openContestProblem(B) === false);
  OPT.store.update((s) => Object.assign(s.activeMatch, { notes: "two pointers?", pick: "two-pointers" }));
  advance(10 * MIN);
  R.parkContestProblem();
  const pa = R.contest().problems.find((cp) => cp.pid === A);
  expect("back to the board: A's 10 minutes and notes stay with the contest, no match is live", pa.secs === 600 && pa.work.notes === "two pointers?" && pa.work.pick === "two-pointers" && S().activeMatch === null && !!pa.opened);
  R.openContestProblem(B);
  advance(12 * MIN);
  const rb = R.reportContestProblem(OUT("clean"));
  const pb = R.contest().problems.find((cp) => cp.pid === B);
  expect("B reported CLEAN WIN after its own 12 minutes: a rated first attempt", !!rb && pb.result.outcome === "clean" && pb.result.seconds === 720 && pb.result.rated && pb.result.delta > 0, pb.result);
  expect("…recorded like any ranked match (rated, contest id, its rematch card scheduled)", matchOf(B).length === 1 && matchOf(B)[0].rated === true && matchOf(B)[0].contest === c.id && !!OPT.srs.get(`p:${B}`) && OPT.srs.get(`p:${B}`).due > U.todayKey());
  expect("a reported problem can't be reopened", R.openContestProblem(B) === false);
  R.openContestProblem(A);
  expect("reopening A resumes its own clock where it was parked", near(Date.now() - S().activeMatch.startedAt, 600000, 1) && S().activeMatch.notes === "two pointers?" && S().activeMatch.pick === "two-pointers");
  advance(80 * MIN); // the contest ended 68 minutes into this stretch
  expect("no time left", R.contestLeft(R.contest()) === 0);
  const x = R.settleContest(); // what any page does once the clock has run out
  const xa = x.problems.find((cp) => cp.pid === A);
  const xc = x.problems.find((cp) => cp.pid === C);
  expect("time's up: logged as reason \"time\", the contest is over, no match left open", x.reason === "time" && R.contest() === null && S().activeMatch === null && R.contestLog().slice(-1)[0].id === c.id);
  expect("A (opened, unsolved) is a rated loss: UNSOLVED, timed to the contest's end (10 + 68 min)", xa.result.outcome === "unsolved" && xa.result.rated && xa.result.delta < 0 && xa.secs === 4680 && xa.result.seconds === 4680, xa);
  expect("…with the usual FSRS effect (Again: a first-attempt card) and a match record", matchOf(A).length === 1 && matchOf(A)[0].outcome === "unsolved" && matchOf(A)[0].contest === c.id && OPT.srs.lastReview(`p:${A}`).grade === 1);
  expect("C (never opened) went back to the pool: unrated, no match, no card, still unplayed", !xc.result && !xc.opened && !matchOf(C).length && !OPT.srs.get(`p:${C}`) && !R.played(C));
  const dB = OPT.player.rating(topicOf(B)) - r0[topicOf(B)];
  const dA = OPT.player.rating(topicOf(A)) - r0[topicOf(A)];
  expect("Elo moved by exactly the reported deltas (and only for A's and B's topics)", topicOf(A) === topicOf(B) ? near(dA, pb.result.delta + xa.result.delta, 1) : near(dB, pb.result.delta, 1) && near(dA, xa.result.delta, 1) && OPT.TOPICS.filter((t) => ![topicOf(A), topicOf(B)].includes(t.id)).every((t) => OPT.player.rating(t.id) === r0[t.id]), { dA, dB });
  expect("contest problems are first attempts: they don't use up today's rematch cap", OPT.srs.doneToday().rematches === 0);
  expect("the one miss (within reach) is the upsolve, due Monday (Saturday contest, Sunday rest)", x.upsolve.length === 1 && x.upsolve[0].pid === A && x.upsolve[0].due === "2026-12-07" && !x.far.length && !x.extra.length, x.upsolve);
  expect("…its rematch card moved to Monday and flagged; B's card is a plain rematch", OPT.srs.get(`p:${A}`).due === "2026-12-07" && OPT.srs.get(`p:${A}`).upsolve.cid === c.id && !OPT.srs.get(`p:${B}`).upsolve);
  expect("the log keeps results, not scratchpads", x.problems.every((cp) => !("work" in cp)) && x.overall0 != null && x.overall1 != null && x.endedAt === t0 + 90 * MIN);
  expect("+30 XP for the contest, the debut award", x.xp === 30 && !!S().achievements["contest-debut"]);
  expect("settling again does nothing", R.settleContest() === null);
  // 4a (cont.) · Monday: the upsolve, straight into Editorial mode, then onto the rematch ladder
  setDay("2026-12-06");
  expect("Sunday: the upsolve isn't playable yet", R.startUpsolve(byId[A]) === false);
  setDay("2026-12-07");
  expect("Monday: it opens as an unrated rematch with Editorial mode already open", R.startUpsolve(byId[A]) === true && S().activeMatch.rematch && S().activeMatch.rated === false && S().activeMatch.upsolve === c.id && S().activeMatch.editorial && S().activeMatch.editorial.stage === 0);
  OPT.store.update((s) => Object.assign(s.activeMatch.editorial, { stage: 2, typing: true, code: "def f():\n    pass\n    return", keys: 60, accepted: true, insight: "the window only ever grows from the right" }));
  advance(25 * MIN);
  const ru = R.recordMatch(byId[A], S().activeMatch, OUT("solution"), 1500);
  expect("STUDIED → grade Again: unrated, a match marked upsolve", !ru.res && ru.grade === 0 && matchOf(A).slice(-1)[0].upsolve === true && matchOf(A).slice(-1)[0].rated === false);
  expect("…the flag is gone and it carries on along the ladder: due tomorrow, a miss so far", !OPT.srs.get(`p:${A}`).upsolve && OPT.srs.get(`p:${A}`).due === "2026-12-08" && ru.lad.step === "miss" && ru.lad.upsolve);
  expect("…the missing insight became a flashcard and tomorrow's hint 1", !!OPT.srs.get(`i:${A}`) && /grows from the right/.test(OPT.ranked.insightText(A)));
  expect("…the contest's summary ticks it off", R.contestLog().slice(-1)[0].upsolve[0].done === "2026-12-07");
  expect("…and the upsolve counted as one of today's 2 rematches", OPT.srs.doneToday().rematches === 1);
  expect("no longer an upsolve, so it can't be started as one again", R.startUpsolve(byId[A]) === false);

  // 4b · a Wednesday: FORFEIT, WIN and a far-above FORFEIT → the far one is skipped (it keeps its normal rematch)
  fresh("2026-12-09", 1500);
  const pick = (r, not) => OPT_DATA.problems.find((p) => p.rating === r && !(not || []).includes(p.id) && R.famOf(p));
  const lo = pick(1300);
  const mid = pick(1500, [lo.id]);
  const hi = OPT_DATA.problems.filter((p) => p.rating >= 1750 && R.famOf(p)).sort((a, b) => b.rating - a.rating)[0];
  const mk = (p, i) => ({ p, e: OPT.elo.expected(1500, p.rating), slot: R.CONTEST.SLOTS[i] });
  const c2 = R.startContest([mk(lo, 0), mk(mid, 1), mk(hi, 2)], 99);
  for (const [pid, o] of [[lo.id, "forfeit"], [mid.id, "win"], [hi.id, "forfeit"]]) {
    R.openContestProblem(pid);
    advance(5 * MIN);
    R.reportContestProblem(OUT(o));
  }
  expect("all three reported → the contest is done", R.contestDone(R.contest()));
  const x2 = R.endContest("done");
  expect("reason \"done\"; the WIN counts as solved", x2.reason === "done" && x2.problems.filter(R.contestSolved).map((cp) => cp.pid).join() === String(mid.id));
  expect(`the far-above miss (#${hi.id}, +${hi.rating - 1500}) is skipped and reported; the near one is the upsolve`, x2.upsolve.map((u) => u.pid).join() === String(lo.id) && x2.far.map((u) => u.pid).join() === String(hi.id) && x2.far[0].gap === hi.rating - 1500, { up: x2.upsolve, far: x2.far });
  expect("a weekday contest's upsolve is due the next day", x2.upsolve[0].due === "2026-12-10");
  expect("the far miss keeps its normal FSRS schedule (due tomorrow) and no upsolve flag", OPT.srs.get(`p:${hi.id}`).due === "2026-12-10" && !OPT.srs.get(`p:${hi.id}`).upsolve);
  setDay("2026-12-10");
  expect("next day: it's a plain rematch in the queue — never listed as an upsolve", OPT.srs.queue().items.some((it) => it.id === `p:${hi.id}` && !it.upsolve) && !OPT.srs.upsolves().some((u) => u.id === `p:${hi.id}`));
  expect("…and the upsolve goes first in the cap", OPT.srs.queue().items.filter((it) => it.id.startsWith("p:"))[0].id === `p:${lo.id}`);
  void c2;

  // 4c · END CONTEST early: the open problem is a loss, the unopened ones go back; 3 misses → only the 2 nearest
  fresh("2026-12-09", 1500);
  const c3 = R.startContest(R.contestPick(5150), 5150);
  const [P1, P2, P3] = c3.problems.map((cp) => cp.pid);
  R.openContestProblem(P1);
  advance(7 * MIN);
  R.reportContestProblem(OUT("forfeit"));
  R.openContestProblem(P2);
  advance(3 * MIN);
  const x3 = R.endContest("ended");
  expect("END CONTEST: reason \"ended\", P2 (open) is UNSOLVED after its 3 minutes, P3 unopened", x3.reason === "ended" && x3.problems[1].result.outcome === "unsolved" && x3.problems[1].secs === 180 && !x3.problems[2].result && !R.played(P3));
  expect("both misses are within reach → both are upsolves (at most 2)", x3.upsolve.map((u) => u.pid).join() === [P1, P2].map(String).join() || x3.upsolve.map((u) => u.pid).sort().join() === [P1, P2].sort().join());
  fresh("2026-12-09", 1500);
  const c4 = R.startContest(R.contestPick(808), 808);
  for (const cp of c4.problems) {
    R.openContestProblem(cp.pid);
    advance(4 * MIN);
    R.reportContestProblem(OUT("forfeit"));
  }
  const x4 = R.endContest("done");
  const setOf = (xs) => xs.map((u) => u.pid).sort((a, b) => a - b).join();
  const nearerOrSame = (u, v) => Math.max(0, u.gap) < Math.max(0, v.gap) || (Math.max(0, u.gap) === Math.max(0, v.gap) && Math.abs(u.gap) <= Math.abs(v.gap));
  expect("all three missed → the 2 nearest (A and B, nearest first); C (the stretch) stays a plain rematch", setOf(x4.upsolve) === setOf([c4.problems[0], c4.problems[1]]) && nearerOrSame(x4.upsolve[0], x4.upsolve[1]) && x4.extra.map((u) => u.pid).join() === String(c4.problems[2].pid), { up: x4.upsolve, extra: x4.extra, gaps: c4.problems.map((cp) => cp.rating - cp.r0) });
  expect("no clean sweep award for that", !S().achievements["full-clear"]);
  fresh("2026-12-09", 1500);
  const c5 = R.startContest(R.contestPick(11), 11);
  for (const cp of c5.problems) {
    R.openContestProblem(cp.pid);
    advance(6 * MIN);
    R.reportContestProblem(OUT("clean"));
  }
  const x5 = R.endContest("done");
  expect("three clean wins → FULL CLEAR, nothing to upsolve", !x5.upsolve.length && !x5.far.length && !!S().achievements["full-clear"]);
  fresh("2026-12-09", 1500);
  const c6 = R.startContest(R.contestPick(12), 12);
  advance(91 * MIN);
  const x6 = R.settleContest();
  expect("a contest left untouched until time's up: no ratings, no matches, no XP, nothing to upsolve", x6.reason === "time" && !S().matches.length && x6.overall1 === x6.overall0 && x6.xp === 0 && !x6.upsolve.length);
  expect("opening after the clock ran out is refused", (() => {
    const c7 = R.startContest(R.contestPick(13), 13);
    advance(95 * MIN);
    return R.openContestProblem(c7.problems[0].pid) === false;
  })());
  void c6;
}

console.log("5 · upsolves and the daily caps");
{
  fresh("2026-10-01");
  OPT.srs.schedule("p:1001", 2, { title: "old" }, { hints: 0 }); // a plain card nobody has touched for 2 months: very much at risk
  setDay("2026-12-05");
  for (const id of ["p:1002", "p:1003"]) OPT.srs.schedule(id, 2, { title: id }, { hints: 0 }); // plain, due Monday
  for (const id of ["p:2001", "p:2002"]) {
    OPT.srs.schedule(id, 0, { title: id }, { hints: 0 }); // contest misses: due Sunday …
    OPT.srs.markUpsolve(id, { cid: "cx-q", day: "2026-12-05", due: "2026-12-07" }); // … moved to Monday
  }
  setDay("2026-12-07");
  const q = OPT.srs.queue();
  const P = (items) => items.filter((it) => it.id.startsWith("p:")).map((it) => it.id);
  const due = OPT.srs.due("p:").map((it) => it.id);
  expect("by recall alone the 2-month-old card is the most at risk", due[0] === "p:1001", due);
  expect("Monday: the 2 upsolves fill the 2-rematch cap, first", P(q.items).join() === "p:2001,p:2002" || P(q.items).join() === "p:2002,p:2001", P(q.items));
  expect("…the 3 plain rematches wait for tomorrow (held), nothing dropped", q.held.rematches === 3 && due.length === 5);
  OPT.srs.schedule("p:2001", 0, { title: "u" }, { hints: 0 }); // played (studied → Again)
  const q2 = OPT.srs.queue();
  expect("one upsolve played: flag cleared, 1 rematch done, the other upsolve still first", !OPT.srs.get("p:2001").upsolve && q2.done.rematches === 1 && P(q2.items).join() === "p:2002");
  expect("the played one is a plain rematch now (due tomorrow)", OPT.srs.get("p:2001").due === "2026-12-08" && !OPT.srs.upsolves().some((u) => u.id === "p:2001"));
  OPT.srs.schedule("p:1001", 2, { title: "old" }, { hints: 0 }); // a plain rematch played today too
  expect("the cap is shared: 2 done → the other upsolve waits for tomorrow", OPT.srs.queue().done.rematches === 2 && !P(OPT.srs.queue().items).length && OPT.srs.upsolves().some((u) => u.id === "p:2002" && u.isDue));
  setDay("2026-12-08");
  expect("next day: the waiting upsolve is still an upsolve, and first", P(OPT.srs.queue().items)[0] === "p:2002" && OPT.srs.get("p:2002").upsolve.cid === "cx-q");
  expect("flashcards keep their own 30-card cap", (() => {
    for (let i = 0; i < 3; i++) OPT.srs.enrol(`f:ep01:${i}`, { ep: "ep01" });
    return OPT.srs.queue().items.filter((it) => it.id.startsWith("f:")).length === 3;
  })());
}

console.log("6 · older saves and reloads");
{
  fresh("2026-12-05");
  const legacy = { version: 1, xp: 120, matches: [{ id: "m1", pid: 206, t: Date.now() - 86400000, score: 1, outcome: "clean", hints: 0 }], srs: { "p:206": { S: 2.3, D: 2.1, last: "2026-12-04", due: "2026-12-06", interval: 2, reps: 1, lapses: 0, clean: [] } }, activeMatch: { pid: 21, startedAt: Date.now() - 60000, hints: 0, rematch: false } };
  OPT.store.importJSON(JSON.stringify(legacy));
  expect("a save from before contests gets {active: null, log: []}", JSON.stringify(S().contests) === JSON.stringify({ active: null, log: [] }), S().contests);
  expect("…and keeps everything else (XP, matches, cards, its live match)", S().xp === 120 && S().matches.length === 1 && S().srs["p:206"].due === "2026-12-06" && S().activeMatch.pid === 21);
  expect("…its live match isn't a contest match, and nothing is running or pending", !S().activeMatch.contest && OPT.ranked.contest() === null && OPT.ranked.settleContest() === null && !OPT.srs.upsolves().length);
  expect("no contest while a match is live", OPT.ranked.startContest(OPT.ranked.contestPick(1), 1) === null);
  OPT.store.importJSON(JSON.stringify({ version: 1, contests: "nope" }));
  expect("a malformed contests value → the default", S().contests.active === null && Array.isArray(S().contests.log) && !S().contests.log.length);
  OPT.store.importJSON(JSON.stringify({ version: 1, contests: { active: { id: 5 }, log: [null, { id: "x" }, { id: "cx-1", problems: [{ pid: 1 }] }, "junk"] } }));
  expect("a broken running contest is dropped; only well-formed log entries stay", S().contests.active === null && S().contests.log.length === 1 && S().contests.log[0].id === "cx-1");
  OPT.store.importJSON(JSON.stringify({ version: 1, contests: { active: { id: "cx-a", startedAt: "noon", ms: 5400000, problems: [{ pid: 1 }] } } }));
  expect("a running contest without a real start time is dropped", S().contests.active === null);
  OPT.store.importJSON(JSON.stringify({ version: 1, contests: { log: Array.from({ length: 30 }, (_, i) => ({ id: `cx-${i}`, problems: [{ pid: i + 1 }] })) } }));
  expect("the log keeps the last 20", S().contests.log.length === 20 && S().contests.log[0].id === "cx-10");
  // a real reload mid-contest: the save goes to localStorage, core.js + ranked.js load it again from scratch
  fresh("2026-12-05", 1500);
  const c = OPT.ranked.startContest(OPT.ranked.contestPick(2024), 2024);
  OPT.ranked.openContestProblem(c.problems[1].pid);
  OPT.store.update((s) => (s.activeMatch.notes = "brute force first"));
  advance(4 * MIN);
  const startedAt = c.startedAt;
  load(); // ← the reload
  const R = OPT.ranked;
  expect("after a reload: the same contest, start time and problems", !!R.contest() && R.contest().id === c.id && R.contest().startedAt === startedAt && R.contest().problems.map((cp) => cp.pid).join() === c.problems.map((cp) => cp.pid).join());
  expect("…the open problem is still the live match, notes and all", OPT.store.state.activeMatch && OPT.store.state.activeMatch.contest === c.id && OPT.store.state.activeMatch.pid === c.problems[1].pid && OPT.store.state.activeMatch.notes === "brute force first");
  expect("…and the contest clock kept running (86 minutes left)", R.contestLeft(R.contest()) === 86 * MIN);
  advance(100 * MIN);
  load(); // reloading after the end: the page settles it
  const x = OPT.ranked.settleContest();
  expect("a reload after the end settles it: time's up, the open problem a loss", x && x.reason === "time" && x.problems[1].result.outcome === "unsolved" && x.problems[1].secs === 90 * MIN / 1000 && OPT.ranked.contest() === null);
  const a1 = OPT.store.exportJSON();
  OPT.store.importJSON(a1);
  const A1 = JSON.parse(a1);
  const B1 = JSON.parse(OPT.store.exportJSON());
  delete A1.updatedAt;
  delete B1.updatedAt;
  expect("export → import keeps a contest log as is (idempotent)", JSON.stringify(A1) === JSON.stringify(B1));
}

console.log(fails ? `${fails} of ${n} FAILED` : `ALL OK (${n} checks)`);
process.exit(fails ? 1 : 0);
