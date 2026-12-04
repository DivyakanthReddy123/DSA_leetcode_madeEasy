// Rematch ladder checks (roadmap #8; research C F6 and B §2.1.6) against the real site code, loaded headless:
//   1. the ladder rule (pure)            2. retirement through OPT.srs.schedule / due / unretire
//   3. sibling choice + offer rules      4. the calibration multiplier      5. migrating older saves
// Run: node tools/check_rematch.js   (node tools/check_fsrs.js still runs the FSRS-6 research vectors)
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
require(site("js", "views", "ranked.js"));
const { srs, store, ranked: R, util: U } = OPT;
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
/** review `id` today as finish() does; returns the card */
const review = (id, grade, hints, via) => srs.schedule(id, grade, { title: id }, { hints: hints || 0, via });

console.log("1 · the ladder rule (pure)");
{
  const { ladderStep, LADDER } = srs;
  let c = { clean: [] };
  const step = (grade, hints, day, elapsed, due) => (c = ladderStep(c, { grade, hints, day, elapsed, due })).step;
  expect("3 rungs retire a problem", LADDER.RUNGS === 3);
  expect("first attempt (clean) is not a rung", step(2, 0, "2026-12-01", null, false) === "first" && c.clean.length === 0);
  expect("clean due rematch → rung 1", step(2, 0, "2026-12-03", 2, true) === "rung" && c.clean.join() === "2026-12-03");
  expect("same-day replay (not due) → no rung", step(2, 0, "2026-12-03", 0, false) === "early" && c.clean.length === 1);
  expect("…even if flagged due, the same day never counts twice", step(2, 0, "2026-12-03", 1, true) === "early" && c.clean.length === 1);
  expect("one hint (Hard) → holds, no reset", step(1, 1, "2026-12-14", 11, true) === "assisted" && c.clean.length === 1);
  expect("grade Good but a hint used → still not clean", step(2, 1, "2026-12-14", 0, true) === "assisted" && c.clean.length === 1);
  expect("clean replay before it was due → no rung", step(2, 0, "2026-12-10", 7, false) === "early" && c.clean.length === 1);
  expect("Easy counts as clean → rung 2", step(3, 0, "2026-12-15", 1, true) === "rung" && c.clean.length === 2);
  expect("a miss restarts the ladder", step(0, 0, "2026-12-20", 5, true) === "reset" && c.clean.length === 0 && !c.retired);
  expect("a miss with nothing on the ladder → miss", step(0, 0, "2026-12-21", 1, true) === "miss" && c.clean.length === 0);
  step(2, 0, "2026-12-23", 2, true);
  step(2, 0, "2027-01-03", 11, true);
  expect("3rd clean day → retire, dated that day", step(2, 0, "2027-02-18", 46, true) === "retire" && c.retired === true && c.retiredOn === "2027-02-18" && c.clean.length === 3);
  expect("a pass on a retired problem → still retired", step(2, 0, "2027-04-01", 42, false) === "retired" && c.retired && c.clean.length === 3);
  expect("a Hard on a retired problem → still retired", step(1, 1, "2027-04-02", 1, false) === "retired" && c.retired);
  expect("a miss on a retired problem → back on the ladder", step(0, 0, "2027-04-03", 1, true) === "unretire" && !c.retired && c.retiredOn === null && c.clean.length === 0);
  const before = { clean: ["2026-12-03"] };
  ladderStep(before, { grade: 2, hints: 0, day: "2026-12-05", elapsed: 2, due: true });
  expect("ladderStep is pure (input card untouched)", before.clean.length === 1);
}

console.log("2 · retirement through OPT.srs");
{
  fresh("2026-12-01");
  let c = review("p:206", 2);
  expect("first ranked attempt enrols with an empty ladder", Array.isArray(c.clean) && c.clean.length === 0 && !c.retired && c.due === "2026-12-03", c);
  const days = [];
  for (let k = 0; k < 3; k++) {
    setDay(srs.get("p:206").due);
    days.push(U.todayKey());
    expect(`rematch ${k + 1}: preview says ${k < 2 ? "rung" : "retire"}`, srs.ladderPreview("p:206", 2, 0).step === (k < 2 ? "rung" : "retire"));
    c = review("p:206", 2);
  }
  expect("3 clean due rematches on 3 days → retired", c.retired === true && c.retiredOn === days[2] && c.clean.join() === days.join(), c);
  expect("the card is kept (FSRS state, due date)", c.S > 40 && !!c.due && c.reps === 4);
  setDay(U.addDays(c.due, 30));
  expect("retired → never in the due queue, even long overdue", !srs.due("p:").some((x) => x.id === "p:206") && !srs.due().some((x) => x.id === "p:206"));
  expect("listed by srs.retired()", srs.retired("p:").length === 1 && srs.retired("p:")[0].id === "p:206");
  expect("forecast leaves retired cards out", srs.forecast() === null);
  const back = srs.unretire("p:206");
  expect("un-retire → back on the ladder (empty), due date kept", !back.retired && !("retiredOn" in back) && back.clean.length === 0 && back.due === c.due);
  expect("…and in the queue again once due", srs.due("p:").some((x) => x.id === "p:206"));
  expect("un-retiring a card that isn't retired → null", srs.unretire("p:206") === null && srs.unretire("p:999") === null);
  // a replay before it's due updates FSRS but not the ladder; hints hold it; a miss resets it
  fresh("2026-12-01");
  review("p:21", 2);
  setDay("2026-12-02");
  c = review("p:21", 2);
  expect("clean replay before due: FSRS counts it (reps 2), ladder doesn't", c.reps === 2 && c.clean.length === 0);
  setDay(c.due);
  c = review("p:21", 1, 1);
  expect("due rematch with 1 hint → holds at 0", c.clean.length === 0 && !c.retired);
  setDay(c.due);
  c = review("p:21", 2);
  expect("clean due rematch → rung 1", c.clean.length === 1);
  setDay(c.due);
  c = review("p:21", 0);
  expect("missed rematch → ladder reset, lapse counted", c.clean.length === 0 && c.lapses === 1);
  const row = S().revlog[S().revlog.length - 1];
  expect("review log keeps the hints used", row.id === "p:21" && row.hints === 0 && row.grade === 1);
  // flashcards never get ladder fields
  review("f:ep01:0", 2);
  expect("flashcards don't climb a ladder", !("clean" in srs.get("f:ep01:0")));
}

console.log("3 · siblings");
{
  fresh("2026-12-01");
  const pool = [
    { id: 1, rating: 1500, pattern: "Sliding window — the one we rematch" },
    { id: 2, rating: 1650, pattern: "Sliding window — +150" },
    { id: 3, rating: 1651, pattern: "Sliding window — +151" },
    { id: 4, rating: 1350, pattern: "Sliding window — −150" },
    { id: 5, rating: 1520, pattern: "Two pointers — other family" },
    { id: 6, rating: 1540, pattern: "Sliding window — +40" },
  ];
  const seen = new Set();
  const pick = () => (R.pickSibling(pool[0], pool, (id) => seen.has(id)) || {}).id || null;
  expect("closest rating in the same family wins", pick() === 6);
  seen.add(6);
  expect("±150 is inside; a tie on distance goes to the lower rating", pick() === 4);
  seen.add(4);
  expect("next: exactly +150", pick() === 2);
  seen.add(2);
  expect("+151 and other families never qualify → null", pick() === null);
  seen.clear();
  expect("never the problem itself", R.pickSibling(pool[0], [pool[0]], () => false) === null);
  expect("a problem with no family has no sibling", R.pickSibling({ id: 9, rating: 1500, pattern: "Mystery" }, pool, () => false) === null);
  store.update((s) => s.matches.push({ pid: 6, t: Date.now(), score: 1 }));
  expect("by default, history decides what's played", (R.pickSibling(pool[0], pool) || {}).id === 4);

  // every real problem: a sibling is unplayed, same family, within ±150, never itself
  let bad = 0;
  let have = 0;
  for (const p of OPT_DATA.problems) {
    const q = R.pickSibling(p, null, () => false);
    if (!q) continue;
    have++;
    if (q.id === p.id || Math.abs(q.rating - p.rating) > R.SIB_RANGE || R.famOf(q) !== R.famOf(p)) bad++;
  }
  expect(`real bank: ${have}/${OPT_DATA.problems.length} problems have a sibling, all valid`, bad === 0 && have > 0, { bad, have });

  // the offer: due, in rotation, from the 2nd rematch on, not straight after a miss
  fresh("2026-12-01");
  const P = OPT_DATA.problems.find((p) => R.pickSibling(p, null, () => false));
  const id = `p:${P.id}`;
  store.update((s) => s.matches.push({ pid: P.id, t: Date.now(), score: 1, outcome: "clean", hints: 0 }));
  review(id, 2);
  expect("not offered before the rematch is due", R.siblingOffer(P.id) === null);
  setDay(srs.get(id).due);
  expect("not offered for the first rematch (re-solve the original once)", R.siblingOffer(P.id) === null);
  review(id, 2);
  setDay(srs.get(id).due);
  const sib = R.siblingOffer(P.id);
  expect("offered from the 2nd rematch on", !!sib && sib.id === R.pickSibling(P).id, sib && sib.id);
  // play it: finish() schedules the ORIGINAL's card and records the sibling's match
  const reps0 = srs.get(id).reps;
  const card = review(id, 2, 0, sib.id);
  store.update((s) => s.matches.push({ pid: sib.id, siblingOf: P.id, rematch: true, t: Date.now(), score: 1, outcome: "clean", hints: 0 }));
  const row = S().revlog[S().revlog.length - 1];
  expect("a sibling counts as the original's review (its card moves, climbs)", card.reps === reps0 + 1 && card.clean.length === 2 && row.id === id && row.via === sib.id);
  expect("the sibling gets no card of its own", !srs.get(`p:${sib.id}`));
  expect("the sibling is now played (never offered again)", R.played(sib.id) && (R.pickSibling(P) || {}).id !== sib.id);
  setDay(srs.get(id).due);
  review(id, 0);
  setDay(srs.get(id).due);
  expect("not offered straight after a miss", R.siblingOffer(P.id) === null);
  review(id, 2);
  setDay(srs.get(id).due);
  expect("offered again after a pass", !!R.siblingOffer(P.id));
  store.update((s) => Object.assign(s.srs[id], { retired: true, retiredOn: U.todayKey() }));
  expect("never for a retired problem", R.siblingOffer(P.id) === null);
}

console.log("4 · calibration multiplier");
{
  const { calibrate, LADDER } = srs;
  const rows = (k, R, passes) => Array.from({ length: k }, (_, i) => ({ id: "p:1", grade: i < passes ? 3 : 1, R }));
  const c0 = { mult: 1, done: 0, checks: [] };
  let c = calibrate(c0, rows(19, 0.9, 10), "d");
  expect("fewer than 20 rematch reviews → no check", c.mult === 1 && c.done === 0 && c.checks.length === 0);
  c = calibrate(c0, rows(20, 0.9, 14), "d");
  expect("passed 70% vs predicted 90% → × 0.8", c.mult === 0.8 && c.done === 20 && c.checks[0].factor === 0.8 && c.checks[0].actual === 0.7 && c.checks[0].predicted === 0.9, c);
  expect("calibrate is pure (input untouched)", c0.mult === 1 && c0.done === 0 && c0.checks.length === 0);
  expect("exactly 0.10 below → no change (needs MORE than 0.10)", calibrate(c0, rows(20, 0.9, 16), "d").mult === 1);
  expect("passed 100% vs predicted 85% → × 1.2", calibrate(c0, rows(20, 0.85, 20), "d").mult === 1.2);
  expect("exactly 0.10 above → no change", calibrate(c0, rows(20, 0.8, 18), "d").mult === 1);
  expect("within the band → the multiplier stays put", calibrate({ mult: 0.8, done: 0, checks: [] }, rows(20, 0.9, 17), "d").mult === 0.8);
  expect("cumulative and clamped at 0.5", calibrate({ mult: 0.55, done: 0, checks: [] }, rows(20, 0.9, 10), "d").mult === LADDER.MIN);
  expect("…and at 2", calibrate({ mult: 1.9, done: 0, checks: [] }, rows(20, 0.7, 20), "d").mult === LADDER.MAX);
  c = calibrate(c0, rows(20, 0.9, 12).concat(rows(25, 0.9, 12)), "d");
  expect("catch-up: 45 rows → 2 checks (0.8 × 0.8), 5 waiting", c.checks.length === 2 && c.done === 40 && c.mult === 0.64, c);
  const mixed = [0.95, 0.85, 0.75, 0.65].flatMap((R) => rows(5, R, 5));
  expect("mean of mixed predictions (0.80) vs 100% passed → × 1.2", calibrate(c0, mixed, "d").mult === 1.2 && calibrate(c0, mixed, "d").checks[0].predicted === 0.8);

  // through OPT.srs: only rematch reviews with a prediction count; the multiplier scales the next rematch intervals
  fresh("2026-12-01");
  const ids = Array.from({ length: 20 }, (_, i) => `p:${9001 + i}`);
  ids.forEach((id) => review(id, 2)); // first attempts: no prediction → not calibration rows
  review("f:ep01:0", 2);
  expect("first attempts and flashcards aren't counted", srs.calibration().pending === 0);
  setDay("2026-12-03");
  ids.forEach((id, i) => review(id, i < 14 ? 2 : 0)); // 70% passed at R ≈ 0.91
  const cal = srs.calibration();
  expect("20 rematches at 70% vs ≈91% predicted → ×0.80 stored", cal.mult === 0.8 && cal.done === 20 && cal.pending === 0 && cal.checks.length === 1, cal);
  expect("the Review page sentence says what happened", /shortened to ×0\.80/.test(cal.note) && /predicted 91% recall but you passed 70%/.test(cal.note), cal.note);
  setDay("2026-12-10");
  const it = srs.get(ids[0]);
  const raw = FSRS.review({ S: it.S, D: it.D }, 3, U.daysBetween(it.last, U.todayKey()), 0.9, 90);
  const want = FSRS.interval(raw.S * 0.8, 0.9, 90);
  expect("preview of a rematch interval carries the multiplier", srs.preview(ids[0], 2) === want && want < raw.I, { want, raw: raw.I });
  const c2 = review(ids[0], 2);
  expect("…and so does the scheduled one (S stays pure FSRS)", c2.interval === want && Math.abs(c2.S - raw.S) < 1e-9, { got: c2.interval, want });
  const f = srs.get("f:ep01:0");
  const rawF = FSRS.review({ S: f.S, D: f.D }, 3, U.daysBetween(f.last, U.todayKey()), 0.9, 365);
  expect("flashcard intervals are not scaled", srs.preview("f:ep01:0", 2) === rawF.I);
  // the 4000-row log cap keeps `done` aligned with the rows that are left
  store.update((s) => {
    s.revlog = rows(5, 0.9, 5).concat(Array.from({ length: 3995 }, () => ({ id: "f:ep01:0", grade: 3, R: 0.9 })));
    s.srsCal = { mult: 1, done: 5, checks: [] };
  });
  review("f:ep01:0", 2);
  expect("trimming a checked row lowers `done` with it", S().revlog.length === 4000 && srs.calibration().done === 4 && srs.calibration().pending === 0, srs.calibration());
}

console.log("5 · older saves (normalize via importJSON)");
{
  fresh("2026-12-01");
  const t = (day) => new RealDate(...day.split("-").map((x, i) => Number(x) - (i === 1 ? 1 : 0)), 12).getTime();
  const m = (pid, day, score, rematch, hints) => ({ id: `${pid}-${day}`, pid, t: t(day), score, rematch, hints: hints || 0, outcome: score >= 1 ? "clean" : score >= 0.85 ? "win" : "forfeit" });
  const legacy = {
    version: 1,
    srs: {
      "p:206": { S: 30, D: 5, last: "2026-11-20", due: "2026-11-30", interval: 10, reps: 5, lapses: 0, meta: { title: "Reverse Linked List" } },
      "p:21": { S: 3, D: 5, last: "2026-10-11", due: "2026-10-14", interval: 3, reps: 4, lapses: 1 },
      "p:50": { S: 2, D: 5, last: "2026-10-03", due: "2026-10-05", interval: 2, reps: 2, lapses: 0 },
      "p:24": { reps: 2, interval: 5, ease: 2.5, due: "2026-11-01", last: t("2026-10-27") },
      "f:ep01:0": { S: 4, D: 5, last: "2026-11-25", due: "2026-11-29", interval: 4, reps: 2, lapses: 0 },
    },
    matches: [
      m(206, "2026-10-01", 1, false), m(206, "2026-10-03", 1, true), m(206, "2026-10-14", 0.85, true), m(206, "2026-10-30", 1, true), m(206, "2026-11-20", 1, true),
      m(21, "2026-10-01", 1, false), m(21, "2026-10-03", 1, true), m(21, "2026-10-10", 0, true), m(21, "2026-10-11", 1, true),
      m(50, "2026-10-01", 1, false), m(50, "2026-10-03", 1, false),
      m(24, "2026-10-20", 1, false), m(24, "2026-10-22", 1, true), m(24, "2026-10-27", 0.75, true, 1),
    ],
    revlog: Array.from({ length: 25 }, (_, i) => ({ id: `p:${8000 + i}`, day: "2026-11-30", grade: i < 20 ? 3 : 1, elapsed: 2, R: 0.9 })).concat([{ id: "p:7", day: "2026-11-30", grade: 0, migrated: true }]),
    xp: 500,
  };
  store.importJSON(JSON.stringify(legacy));
  const st = S();
  expect("ladder rebuilt from history: 3 clean rematches (one Hard in between) → retired", st.srs["p:206"].retired === true && st.srs["p:206"].retiredOn === "2026-11-20" && st.srs["p:206"].clean.join() === "2026-10-03,2026-10-30,2026-11-20", st.srs["p:206"]);
  expect("a forfeit in the history restarted that ladder", st.srs["p:21"].clean.join() === "2026-10-11" && !st.srs["p:21"].retired, st.srs["p:21"]);
  expect("practice replays (not from the Review page) don't count", st.srs["p:50"].clean.length === 0);
  expect("an SM-2-lite card is migrated to FSRS, then gets its ladder", st.srs["p:24"].S === 5 && st.srs["p:24"].clean.join() === "2026-10-22" && !("ease" in st.srs["p:24"]), st.srs["p:24"]);
  expect("flashcards untouched", !("clean" in st.srs["f:ep01:0"]) && st.srs["f:ep01:0"].S === 4);
  expect("other fields kept", st.xp === 500 && st.srs["p:206"].S === 30 && st.srs["p:206"].meta.title === "Reverse Linked List");
  expect("the retired legacy card is out of the queue", !srs.due("p:").some((x) => x.id === "p:206") && srs.due("p:").some((x) => x.id === "p:21"));
  const cal = srs.calibration();
  expect("calibration record created and caught up (25 rows → 1 check: 100% vs 90% → within band)", cal.mult === 1 && cal.done === 20 && cal.pending === 5 && cal.checks.length === 1, cal);
  expect("a re-load keeps everything as is (idempotent)", (() => {
    const a = store.exportJSON();
    store.importJSON(a);
    const b = JSON.parse(store.exportJSON());
    const A = JSON.parse(a);
    delete A.updatedAt;
    delete b.updatedAt;
    return JSON.stringify(A) === JSON.stringify(b);
  })());
  store.importJSON(JSON.stringify({ version: 1, srsCal: { mult: "x", done: 99, checks: "no" }, revlog: legacy.revlog }));
  const bad = srs.calibration();
  expect("a malformed record is repaired: done capped at the rows that exist (none re-checked)", bad.mult === 1 && bad.done === 25 && bad.pending === 0 && bad.checks.length === 0, bad);
  store.importJSON(JSON.stringify({ version: 1, srsCal: { mult: 7, done: 0, checks: [] } }));
  expect("an out-of-range multiplier is clamped to [0.5, 2]", srs.calibration().mult === 2);
  const good = { day: "2026-11-01", n: 20, predicted: 0.9, actual: 0.7, factor: 0.8, mult: 0.8 };
  store.importJSON(JSON.stringify({ version: 1, srsCal: { mult: 0.8, done: 0, checks: [{ day: "x" }, null, good] } }));
  const kept = srs.calibration();
  expect("malformed check entries are dropped; the sentence uses the good one", kept.checks.length === 1 && /predicted 90% recall but you passed 70%/.test(kept.note), kept.note);
}

console.log(fails ? `${fails} of ${n} FAILED` : `ALL OK (${n} checks)`);
process.exit(fails ? 1 : 0);
