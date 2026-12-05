// Time-aware grading, "felt easy" and the daily caps (research B §2.1.4–2.1.5) against the real site code, headless:
//   1. the outcome → grade table (target times 20 / 35 / 50 min)   2. who may tap FELT EASY
//   3. SRS.feltEasy regrades today's Good review to Easy            4. SRS.queue keeps to 2 rematches + 30 cards a day
// Run: node tools/check_srs_daily.js
"use strict";
const path = require("path");
const site = (...p) => path.join(__dirname, "..", "site", ...p);

// ---- a headless page: window = global, an in-memory localStorage and a clock we move day by day ----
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
require(site("data", "problems.js"));
require(site("js", "fsrs.js"));
require(site("js", "core.js"));
const { srs, store } = OPT;
const S = () => store.state;

let fails = 0;
let n = 0;
function expect(name, ok, got) {
  n++;
  if (!ok) fails++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${name}${ok || got === undefined ? "" : ` (got ${JSON.stringify(got)})`}`);
}
const fresh = (day) => {
  setDay(day);
  store.reset();
};
const near = (a, b, eps) => Math.abs(a - b) <= (eps || 0.01);
const lastRow = () => S().revlog[S().revlog.length - 1];
const min = (m) => m * 60;

console.log("1 · outcome → grade (0 Again · 1 Hard · 2 Good · 3 Easy)");
{
  const g = srs.gradeFromResult;
  expect("targets are 20 / 35 / 50 minutes", srs.TARGET_MIN.Easy === 20 && srs.TARGET_MIN.Medium === 35 && srs.TARGET_MIN.Hard === 50);
  expect("clean Medium in 10 min + felt easy → Easy", g(1, min(10), "Medium", true) === 3);
  expect("clean Medium in 10 min, not flagged → Good", g(1, min(10), "Medium", false) === 2);
  expect("clean Medium in 21 min (= 0.6 × 35) + felt easy → Easy", g(1, min(21), "Medium", true) === 3);
  expect("clean Medium in 22 min + felt easy → Good (over 0.6 × target)", g(1, min(22), "Medium", true) === 2);
  expect("clean Medium in 52.5 min (= 1.5 × 35) → Good", g(1, min(52.5), "Medium") === 2);
  expect("clean Medium in 53 min → Hard (slow)", g(1, min(53), "Medium") === 1);
  expect("clean Easy in 31 min → Hard (over 30)", g(1, min(31), "Easy") === 1);
  expect("clean Hard in 75 min → Good; 76 min → Hard", g(1, min(75), "Hard") === 2 && g(1, min(76), "Hard") === 1);
  expect("a slow solve never becomes Easy", g(1, min(60), "Easy", true) === 1);
  expect("one hint (score .75) → Hard whatever the time", g(0.75, min(3), "Easy", true) === 1);
  expect("win after 3+ wrong (.85) → Hard", g(0.85, min(5), "Medium") === 1);
  expect("2+ hints / solution / forfeit → Again", g(0.55, min(5), "Medium") === 0 && g(0.15, min(5), "Medium") === 0 && g(0, 0, "Medium") === 0);
  expect("no time recorded → the score alone decides", g(1, 0, "Medium", true) === 2 && g(1, NaN, "Medium") === 2);
  expect("unknown difficulty → the Medium target", g(1, min(53), "Weird") === 1 && g(1, min(52), undefined) === 2);
  expect("the score-only rule is unchanged", srs.gradeFromScore(1) === 2 && srs.gradeFromScore(0.75) === 1 && srs.gradeFromScore(0.5) === 0);
}

console.log("2 · who may tap FELT EASY");
{
  const e = srs.easyEligible;
  expect("clean Medium at exactly 21 min → yes", e(1, min(21), "Medium") === true);
  expect("clean Medium at 21 min + 1 s → no", e(1, min(21) + 1, "Medium") === false);
  expect("clean Easy in 12 min → yes; 13 min → no", e(1, min(12), "Easy") === true && e(1, min(13), "Easy") === false);
  expect("a hinted win → no", e(0.75, min(2), "Easy") === false);
  expect("no time → no", e(1, 0, "Medium") === false);
}

console.log("3 · FELT EASY regrades today's Good review");
{
  // a first attempt graded Good, then upgraded: same as a new card graded Easy (S 8.296, 8 days — research test vector)
  fresh("2026-12-01");
  srs.schedule("p:1", 2, { title: "one" }, { hints: 0 });
  const before = Object.assign({}, srs.get("p:1"));
  const pv = srs.easyPreview("p:1");
  const card = srs.feltEasy("p:1");
  expect("Good first attempt → 2 days before the upgrade", before.interval === 2, before.interval);
  expect("the preview says 8 days", pv === 8, pv);
  expect("upgraded: S = 8.296, interval 8 d, due 12-09", card && near(card.S, 8.296, 0.001) && card.interval === 8 && card.due === "2026-12-09", card);
  expect("D = 1.000 (Easy's D₀)", card && near(card.D, 1, 0.001), card && card.D);
  expect("the review log row says Easy (4), felt easy", lastRow().grade === 4 && lastRow().felt === "easy" && near(lastRow().S1, 8.296, 0.001));
  expect("one row per review: no extra row", S().revlog.length === 1);
  expect("a second tap does nothing", srs.feltEasy("p:1") === null && srs.get("p:1").interval === 8);

  // a due rematch graded Good, upgraded — vs the same history graded Easy directly
  const run = (easyDirect) => {
    fresh("2026-12-01");
    srs.schedule("p:2", 2, { title: "two" }, { hints: 0 }); // first attempt: 2 days
    setDay("2026-12-03");
    srs.schedule("p:2", easyDirect ? 3 : 2, { title: "two" }, { hints: 0 }); // the due rematch
    if (!easyDirect) srs.feltEasy("p:2");
    return { card: Object.assign({}, srs.get("p:2")), ladder: srs.ladder("p:2"), rows: S().revlog.length };
  };
  const direct = run(true);
  const regraded = run(false);
  expect("regraded S matches a direct Easy (within rounding)", near(regraded.card.S, direct.card.S, 0.01), [regraded.card.S, direct.card.S]);
  expect("…same D, interval and due date", near(regraded.card.D, direct.card.D, 0.01) && regraded.card.interval === direct.card.interval && regraded.card.due === direct.card.due, [regraded.card, direct.card]);
  expect("the ladder rung counts either way (Good and Easy are both clean)", regraded.ladder.rungs === 1 && direct.ladder.rungs === 1);
  expect("Easy pushes further than Good would", regraded.card.interval > 2 * 2);

  // refusals
  fresh("2026-12-01");
  srs.schedule("p:3", 1, { title: "three" }, { hints: 1 }); // Hard
  expect("a Hard review can't be upgraded", srs.feltEasy("p:3") === null && srs.easyPreview("p:3") === null);
  srs.schedule("p:4", 2, { title: "four" }, { hints: 0 });
  setDay("2026-12-02");
  expect("yesterday's Good review can't be upgraded today", srs.feltEasy("p:4") === null);
  expect("an unknown id → null", srs.feltEasy("p:404") === null);
}

console.log("4 · daily caps: 2 rematches + 30 cards");
{
  fresh("2026-12-01");
  for (let i = 1; i <= 5; i++) srs.schedule(`p:${100 + i}`, 2, { title: `p${i}` }, { hints: 0 }); // first attempts: due 12-03
  for (let i = 0; i < 35; i++) srs.schedule(`f:ep01:${i}`, 2, { ep: "ep01" }); // flashcards: due 12-03
  expect("first attempts don't count as rematches", srs.doneToday().rematches === 0, srs.doneToday());
  expect("today's 35 flashcard reviews count as cards", srs.doneToday().cards === 35, srs.doneToday());
  setDay("2026-12-03");
  let q = srs.queue();
  const kinds = (items) => ({ p: items.filter((x) => x.id.startsWith("p:")).length, c: items.filter((x) => !x.id.startsWith("p:")).length });
  expect("40 items due", srs.due().length === 40, srs.due().length);
  expect("queue: 2 rematches + 30 cards", kinds(q.items).p === 2 && kinds(q.items).c === 30, kinds(q.items));
  expect("held: 3 rematches + 5 cards", q.held.rematches === 3 && q.held.cards === 5, q.held);
  const dueP = srs.due("p:").map((x) => x.id);
  expect("the queue's rematches are the most at risk first", q.items.filter((x) => x.id.startsWith("p:")).map((x) => x.id).join() === dueP.slice(0, 2).join());
  srs.schedule(dueP[0], 2, { title: "r1" }, { hints: 0 }); // one rematch today
  q = srs.queue();
  expect("after one rematch: 1 left in the queue, 3 held", kinds(q.items).p === 1 && q.held.rematches === 3 && q.done.rematches === 1, [kinds(q.items), q.held]);
  srs.schedule("p:999", 2, { title: "new" }, { hints: 0 }); // a brand-new problem's first attempt today
  expect("a first attempt today leaves the rematch cap alone", srs.queue().done.rematches === 1);
  srs.schedule(dueP[1], 0, { title: "r2" }, { hints: 2 }); // a failed rematch still counts
  q = srs.queue();
  expect("after two rematches: none left, 3 held", kinds(q.items).p === 0 && q.held.rematches === 3, [kinds(q.items), q.held]);
  for (let i = 0; i < 10; i++) srs.schedule(`f:ep01:${i}`, 2, { ep: "ep01" });
  q = srs.queue();
  expect("after 10 cards: 20 left, the other 5 still held", kinds(q.items).c === 20 && q.held.cards === 5, [kinds(q.items), q.held]);
  expect("a template counts against the card cap", (() => {
    srs.schedule("t:bs-first-true", 2, { name: "bs" });
    return srs.doneToday().cards === 11;
  })(), srs.doneToday());
  setDay("2026-12-04");
  q = srs.queue();
  expect("next day: the caps reset", q.done.rematches === 0 && q.done.cards === 0 && kinds(q.items).p === 2, [q.done, kinds(q.items)]);
  const dueNext = srs.due("p:").map((x) => x.id);
  expect("…held rematches are still due (nothing dropped)", dueP.slice(2).every((id) => dueNext.includes(id)), dueNext);
  expect("…and the queue takes the most at risk first (yesterday's miss, then a held one)", q.items.filter((x) => x.id.startsWith("p:")).map((x) => x.id).join() === dueNext.slice(0, 2).join() && dueNext[0] === dueP[1], [dueNext, dueP]);
}

console.log(fails ? `${fails} FAILED of ${n}` : `ALL OK (${n} checks)`);
process.exit(fails ? 1 : 0);
