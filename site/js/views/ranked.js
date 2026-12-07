/* RANKED — Elo matchmaking on real LeetCode problems: queue → match found → in-match HUD → result.
   Research roadmap Phase 1 (docs/DSA_LEARNING_RESEARCH.md §4):
   · only a FIRST attempt is rated (Elo v2, uncertainty-based K); rematches and replays are unrated
   · hint ladder v2: a 5-minute "new idea?" check-in (two "no" in a row → next hint early), a one-line
     self-explanation after each hint before the next unlocks, coach prompts in tutor mode while the match is live
   · editorial mode: staged reveal → blank editor (paste off) → accepted → required "missing insight" note that
     becomes a flashcard and hint 1 of the rematch
   · rematch ladder (roadmap #8, C F6): 3 clean rematches on different days retire a problem (rules in core.js);
     a due rematch can be played as a SIBLING (same pattern family, unplayed, ±150) that counts as its review
   · mock contest + upsolve queue (roadmap #14, C F9): 3 unplayed problems on one 90-minute clock; the 1–2 misses
     nearest your rating become upsolves (Editorial mode, then the rematch ladder) — see "Mock contest" below
   · Mock Room (roadmap #16, views/mock.js): a 45-minute interview's problem is recorded through R.recordMock →
     recordMatch (rated first attempt); Ranked waits while an interview is open (mode card: MOCK INTERVIEW) */
(function () {
  "use strict";
  const { h, fmtClock } = OPT.util;
  const S = () => OPT.store.state;
  const PROBLEMS = OPT_DATA.problems || [];
  const byId = Object.fromEntries(PROBLEMS.map((p) => [p.id, p]));
  const inline = (t) => OPT.ui.inlineCode(t || "");

  const HINT_CAP = [1, 0.75, 0.55, 0.35];
  const HINT_AT = [15, 25, 35]; // suggested minutes
  const CHECK_MIN = 5; // "new idea since the last check?" every 5 minutes
  const EXPLAIN_MIN = 8; // characters that count as a one-line self-explanation
  const INSIGHT_MIN = 10;
  const OUTCOMES = [
    { id: "clean", label: "CLEAN WIN", desc: "Accepted · ≤ 2 wrong submissions", score: 1, kind: "mint" },
    { id: "win", label: "WIN", desc: "Accepted after 3+ wrong submissions", score: 0.85, kind: "mint" },
    { id: "solution", label: "STUDIED", desc: "Editorial mode: read → re-typed → accepted", score: 0.15, kind: "amber" },
    { id: "forfeit", label: "FORFEIT", desc: "Couldn't crack it — that's data, not failure", score: 0, kind: "dark" },
    { id: "unsolved", label: "UNSOLVED", desc: "Opened in a mock contest, still unsolved when it ended", score: 0, kind: "dark" }, // never a button: the contest's end records it
    { id: "partial", label: "PARTIAL", desc: "Mock interview: the key idea or most of the code, not a working solution", score: 0.35, kind: "amber" }, // the Mock Room's debrief records it (views/mock.js)
  ];
  const UNSOLVED = OUTCOMES[4];
  const PARTIAL = OUTCOMES[5];

  const R = (OPT.ranked = {});
  R.problem = (id) => byId[id];
  /** Has this problem been played before (any ranked match, rematch or replay)? */
  const played = (pid) => S().matches.some((m) => m.pid === pid);
  R.played = played;

  /* ------------------------------------------------------------------ *
   * Hidden labels + "name the pattern" (research B §2.3.3, C F2)        *
   * After a briefing, its first LEARN_N problems are played labelled;   *
   * after that topic, episode and pattern stay hidden until you submit, *
   * and the MATCH step asks you to name the pattern before hint 1.      *
   * ------------------------------------------------------------------ */
  const FAMS = OPT_DATA.patternFamilies || [];
  const famById = Object.fromEntries(FAMS.map((f) => [f.id, f]));
  const famOf = (p) => (p && FAMS.find((f) => f.prefixes.some((x) => String(p.pattern || "").startsWith(x)))) || null;
  const LEARN_N = 3;
  R.famOf = famOf;
  R.families = FAMS;
  /** learn mode: a first play of a problem from a watched briefing, while fewer than LEARN_N of its problems were played */
  R.labelled = function (p) {
    const st = S();
    if (!p || !p.episode || !(st.episodes[p.episode] && st.episodes[p.episode].watched)) return false;
    const done = new Set(st.matches.filter((m) => byId[m.pid] && byId[m.pid].episode === p.episode).map((m) => m.pid));
    return !done.has(p.id) && done.size < LEARN_N;
  };
  /** the 8 MATCH-step choices: the right family, up to 3 confusables, the rest at random — fixed per match by `seed`.
   *  (tools/check_patterns.js runs the same chooser.) */
  R.patternChoices = function (p, seed) {
    const right = famOf(p);
    if (!right) return [];
    const rnd = OPT.util.rng(seed || 1);
    const conf = right.confusable.map((id) => famById[id]).filter(Boolean).slice(0, 3);
    const rest = OPT.util.shuffle(FAMS.filter((f) => f !== right && !conf.includes(f)), rnd);
    return OPT.util.shuffle([right, ...conf, ...rest].slice(0, 8), rnd);
  };
  /** pattern-ID accuracy over the last `n` matches where you named one: {made, right, pct, fams: {id: {made, right}}, confused: [[said, was, n]]} */
  R.patternStats = function (n) {
    const calls = S().matches.filter((m) => m.pick && m.fam).slice(-(n || 1e9));
    const fams = {};
    const conf = {};
    for (const m of calls) {
      const f = (fams[m.fam] = fams[m.fam] || { made: 0, right: 0 });
      f.made++;
      if (m.pick === m.fam) f.right++;
      else conf[`${m.pick}>${m.fam}`] = (conf[`${m.pick}>${m.fam}`] || 0) + 1;
    }
    const right = calls.filter((m) => m.pick === m.fam).length;
    const confused = Object.entries(conf)
      .map(([k, v]) => [...k.split(">"), v])
      .sort((a, b) => b[2] - a[2]);
    return { made: calls.length, right, pct: calls.length ? Math.round((right / calls.length) * 100) : null, fams, confused };
  };
  R.famName = (id) => (famById[id] ? famById[id].name : id);

  /* ------------------------------------------------------------------ *
   * Rematch ladder: sibling problems (research C F6, roadmap #8)        *
   * A due rematch can be played as a SIBLING — an unplayed problem from *
   * the same pattern family within ±150 rating. It counts as the        *
   * original's review (its card is scheduled; the sibling just joins    *
   * the matchmaker's pool as played), tests whether the idea transfers  *
   * and catches a memorised answer. Only ever offered, never swapped in.*
   * ------------------------------------------------------------------ */
  const SIB_RANGE = 150;
  R.SIB_RANGE = SIB_RANGE;
  /** p's sibling: unplayed, same family, |Δrating| ≤ 150; the closest rating wins, then the lower rating, then the lower id,
   *  so the pick only changes when your history does. pool / isPlayed / fam default to the live bank, history and families. */
  R.pickSibling = function (p, pool, isPlayed, fam) {
    pool = pool || PROBLEMS;
    isPlayed = isPlayed || played;
    fam = fam || famOf;
    const fid = (q) => (fam(q) || {}).id || null;
    const f = p ? fid(p) : null;
    if (!f) return null;
    const near = (q) => Math.abs(q.rating - p.rating);
    return pool.filter((q) => q && q.id !== p.id && near(q) <= SIB_RANGE && fid(q) === f && !isPlayed(q.id)).sort((a, b) => near(a) - near(b) || a.rating - b.rating || a.id - b.id)[0] || null;
  };
  /** The sibling to offer for problem `pid`'s rematch, or null. Offered once the rematch is due and in rotation, from its
   *  second rematch on (re-solve the original once first — F6) and not straight after a miss (relearn the original). */
  R.siblingOffer = function (pid) {
    const p = byId[pid];
    const it = OPT.srs.get(`p:${pid}`);
    if (!p || !it || it.retired || !it.due || it.due > OPT.util.todayKey() || (it.reps || 0) < 2) return null;
    const last = OPT.srs.lastReview(`p:${pid}`);
    if (!last || !(last.grade >= 2)) return null;
    return R.pickSibling(p);
  };

  /* ------------------------------------------------------------------ *
   * Mock contest + upsolve queue (roadmap #14; research C F9)           *
   * Three unplayed problems around your rating — COMFORTABLE (~75% win  *
   * chance), EVEN (~50%), STRETCH (~35%) — on ONE 90-minute clock, in   *
   * any order. While it runs: no hints, no editorial, no coach prompts. *
   * A problem you OPEN is a rated first attempt with the usual Elo and  *
   * FSRS effects (still unsolved when the contest ends = a loss); one   *
   * you never open goes back to the pool, unrated. When it ends, the    *
   * 1–2 misses NEAREST your rating become UPSOLVES — never one more     *
   * than 200 above you: the rematch card a miss already has (due        *
   * tomorrow) moves to your next training day, opens straight into      *
   * Editorial mode, then carries on along the rematch ladder (core.js:  *
   * OPT.srs.markUpsolve / upsolves; they count toward the 2-rematch     *
   * daily cap and go first in it). Everything here is DOM-free so       *
   * tools/check_contest.js can drive it headless.                       *
   * ------------------------------------------------------------------ */
  const CONTEST = {
    N: 3,
    MIN: 90,
    SLOTS: [
      { id: "comfort", letter: "A", name: "COMFORTABLE", e: 0.75 },
      { id: "even", letter: "B", name: "EVEN", e: 0.5 },
      { id: "stretch", letter: "C", name: "STRETCH", e: 0.35 },
    ],
    TOP: 4, // each slot draws (seeded) from its 4 best fits
    SPREAD: 0.08, // bell-curve width around a slot's win chance: tighter than the matchmaker's 0.13, so the stated chances hold
    STEP: 0.05, // each slot's pick should be at least 5 points harder than the one before it …
    OFF_STEP: 0.02, // … or it is very unlikely (a soft rule: a thin pool still fills the contest)
    SAME_FAM: 0.15, // a pattern family already in the contest is unlikely (interleaving)
    UPSOLVE: 2, // at most 2 upsolves per contest
    FAR: 200, // a miss more than 200 above your topic rating (win chance under ~24%) is never an upsolve
    XP: 30, // for finishing a contest, on top of each problem's own XP
    KEEP: 20, // finished contests kept in state.contests.log (core.js normalize keeps the same)
  };
  R.CONTEST = CONTEST;
  const slotOf = (id) => CONTEST.SLOTS.find((s) => s.id === id) || CONTEST.SLOTS[0];
  R.slotOf = slotOf;
  /** The contest's problems — pure and deterministic for a seed. o: {pool, ratingOf(topic), isPlayed(pid), weight(p), fam(p)}
   *  (defaults: the live bank, ratings, history, 1, families). Slot by slot (comfortable → even → stretch), the unplayed
   *  problems are ranked by a bell curve around the slot's win chance × weight, × SAME_FAM for a family already in the
   *  contest and × OFF_STEP unless clearly harder (STEP) than the previous pick; the TOP best go into a seeded draw. The picks
   *  are then labelled by their ACTUAL win chance (highest = COMFORTABLE), so a label never contradicts its number.
   *  → [{p, e, slot}] (fewer than N when not enough unplayed problems are left) */
  R.contestPick = function (seed, o) {
    o = o || {};
    const pool = o.pool || PROBLEMS;
    const ratingOf = o.ratingOf || ((t) => OPT.player.rating(t));
    const isPlayed = o.isPlayed || played;
    const weight = o.weight || (() => 1);
    const fam = o.fam || famOf;
    const rnd = OPT.util.rng(seed >>> 0 || 1);
    const out = [];
    const fams = new Set();
    for (const slot of CONTEST.SLOTS) {
      const list = pool
        .filter((p) => p && p.id != null && !isPlayed(p.id) && !out.some((c) => c.p.id === p.id))
        .map((p) => {
          const e = OPT.elo.expected(ratingOf(p.topic), p.rating);
          const f = (fam(p) || {}).id || null;
          const prev = out[out.length - 1];
          const w = weight(p) * Math.exp(-Math.pow((e - slot.e) / CONTEST.SPREAD, 2)) * (f && fams.has(f) ? CONTEST.SAME_FAM : 1) * (prev && !(e <= prev.e - CONTEST.STEP) ? CONTEST.OFF_STEP : 1);
          return { p, e, f, w };
        })
        .filter((c) => c.w > 0)
        .sort((a, b) => b.w - a.w || a.p.id - b.p.id)
        .slice(0, CONTEST.TOP);
      if (!list.length) break;
      let x = rnd() * list.reduce((s, c) => s + c.w, 0);
      let pick = list[list.length - 1];
      for (const c of list) {
        x -= c.w;
        if (x <= 0) {
          pick = c;
          break;
        }
      }
      out.push(pick);
      if (pick.f) fams.add(pick.f);
    }
    return out.sort((a, b) => b.e - a.e || a.p.id - b.p.id).map((c, i) => ({ p: c.p, e: c.e, slot: CONTEST.SLOTS[i] }));
  };
  /** the matchmaker's preferences for contest picks: watched briefings first, and a fresh briefing's labelled learn-mode
   *  problems left for its blocked practice */
  R.contestWeight = function () {
    const st = S();
    const watched = new Set(Object.keys(st.episodes).filter((k) => st.episodes[k] && st.episodes[k].watched));
    return (p) => {
      let w = 1;
      if (p.episode) w *= watched.has(p.episode) ? 3 : 0.45;
      if (!p.episode && (p.topic === "foundations" || p.topic === "trees")) w *= 0.9;
      if (R.labelled(p)) w *= 0.05;
      return w;
    };
  };
  /** Which unsolved contest problems to upsolve — pure. misses: [{pid, gap}], gap = the problem's rating − your rating in its
   *  topic when the contest began. Nearest first: a miss at or below your rating was within reach (distance 0; the one closer
   *  to your rating first); above it, the smallest gap wins. More than `far` above you is skipped.
   *  → {pick: ≤ n nearest misses, extra: near misses past n (plain rematches), far: the skipped ones} */
  R.upsolvePick = function (misses, n, far) {
    n = n == null ? CONTEST.UPSOLVE : n;
    far = far == null ? CONTEST.FAR : far;
    const ok = (misses || []).filter((m) => m && Number.isFinite(m.gap));
    const dist = (m) => Math.max(0, m.gap);
    const near = ok.filter((m) => m.gap <= far).sort((a, b) => dist(a) - dist(b) || Math.abs(a.gap) - Math.abs(b.gap) || a.pid - b.pid);
    return { pick: near.slice(0, n), extra: near.slice(n), far: ok.filter((m) => m.gap > far).sort((a, b) => a.gap - b.gap || a.pid - b.pid) };
  };
  /** An upsolve's due day — pure: the day after `day`, moved past your rest days. The research's weekly plan: Saturday's
   *  contest → upsolve "Sun/Mon" with Sunday a rest day; with OPTIMAL's default rest day (Sunday) that is Monday, and it
   *  follows your own rest days if you moved them. */
  R.upsolveDue = function (day, restDays) {
    const rest = Array.isArray(restDays) ? restDays : [];
    let d = OPT.util.addDays(day, 1);
    for (let i = 0; i < 7 && rest.includes(OPT.util.keyToDate(d).getDay()); i++) d = OPT.util.addDays(d, 1);
    return d;
  };
  const contestsOf = () => S().contests || { active: null, log: [] };
  /** the running contest (or null) and the finished ones (oldest first) */
  R.contest = () => contestsOf().active || null;
  R.contestLog = () => contestsOf().log || [];
  const contestEnd = (c) => c.startedAt + c.ms;
  /** ms left on contest `c`'s clock */
  R.contestLeft = (c, now) => Math.max(0, contestEnd(c) - (now == null ? Date.now() : now));
  const isSolved = (cp) => !!(cp && cp.result && (cp.result.outcome === "clean" || cp.result.outcome === "win"));
  const isMissed = (cp) => !!(cp && cp.result) && !isSolved(cp);
  R.contestSolved = isSolved;
  /** Start a contest with contestPick()'s picks. Returns it, or null (one is running, a match is live, a Mock Room
   *  interview is open, or too few picks). */
  R.startContest = function (picks, seed) {
    if (R.contest() || S().activeMatch || mockOpen() || !Array.isArray(picks) || picks.length < CONTEST.N) return null;
    const now = Date.now();
    const c = {
      id: `cx-${now.toString(36)}`,
      seed: seed >>> 0,
      day: OPT.util.todayKey(),
      startedAt: now,
      ms: CONTEST.MIN * 60000,
      overall0: OPT.player.overall(),
      problems: picks.slice(0, CONTEST.N).map((x) => ({ pid: x.p.id, slot: x.slot.id, e0: Math.round(x.e * 1000) / 1000, r0: OPT.player.rating(x.p.topic), rating: x.p.rating, topic: x.p.topic, opened: null, secs: 0, work: null, result: null })),
    };
    OPT.store.update((s) => {
      s.contests = s.contests && typeof s.contests === "object" ? s.contests : { active: null, log: [] };
      s.contests.active = c;
    });
    return R.contest();
  };
  /** Put contest problem `pid` on the clock: it becomes the active match, its own time resuming where it was parked
   *  (the contest clock never stops). Opening it makes it a rated first attempt. */
  R.openContestProblem = function (pid) {
    const c = R.contest();
    const p = byId[pid];
    const cp = c && c.problems.find((x) => x.pid === pid);
    if (!c || !p || !cp || cp.result || S().activeMatch || R.contestLeft(c) <= 0) return false;
    const now = Date.now();
    const w = cp.work || {};
    OPT.store.update((s) => {
      const k = s.contests.active;
      const x = k.problems.find((q) => q.pid === pid);
      if (!x.opened) x.opened = now;
      s.activeMatch = {
        pid,
        startedAt: now - (x.secs || 0) * 1000,
        hints: 0,
        mode: "contest",
        expected: w.expected != null ? w.expected : OPT.elo.expected(OPT.player.rating(p.topic), p.rating),
        budget: w.budget || "",
        contract: w.contract || "",
        notes: w.notes || "",
        protocol: w.protocol || {},
        rematch: false,
        rated: !played(pid),
        ownHint: null,
        explain: [],
        checks: { last: now, no: 0, early: -1, log: [] },
        editorial: null,
        labelled: false,
        pick: w.pick || null,
        pickAt: w.pickAt || undefined,
        patSeed: w.patSeed || ((pid * 7919) ^ k.seed) >>> 0,
        contest: k.id,
        slot: x.slot,
      };
    });
    return true;
  };
  /** what a contest problem keeps while it's off the clock */
  const workOf = (m) => ({ budget: m.budget || "", contract: m.contract || "", notes: m.notes || "", protocol: m.protocol || {}, pick: m.pick || null, pickAt: m.pickAt || null, patSeed: m.patSeed, expected: m.expected });
  /** Take the active contest problem off the clock (back to the board), no later than `end`: its notes and its time so far stay
   *  with the contest. */
  R.parkContestProblem = function (end) {
    const c = R.contest();
    const a = S().activeMatch;
    if (!c || !a || a.contest !== c.id) return false;
    const stop = Math.min(end || Date.now(), contestEnd(c));
    OPT.store.update((s) => {
      const m = s.activeMatch;
      const x = s.contests.active.problems.find((q) => q.pid === m.pid);
      if (x) Object.assign(x, { secs: Math.max(0, Math.round((stop - m.startedAt) / 1000)), work: workOf(m) });
      s.activeMatch = null;
    });
    return true;
  };
  /** a contest problem's result, as its board card and the summary show it */
  const contestResult = (o, r, seconds, a, p) => {
    const f = famOf(p);
    return { outcome: o.id, score: r.score, seconds, rated: !!r.res, delta: r.res ? r.res.delta : 0, before: r.res ? r.res.before : null, after: r.res ? r.res.after : null, fam: f ? f.id : null, pick: a.pick || null, due: r.srs ? r.srs.due : null };
  };
  /** Report outcome `o` (CLEAN WIN · WIN · FORFEIT) for the active contest problem: the usual rated first attempt (Elo, XP,
   *  FSRS + ladder, match log), timed by its own clock. Returns {r, p} or null. */
  R.reportContestProblem = function (o) {
    const c = R.contest();
    const a = S().activeMatch;
    const p = a && byId[a.pid];
    if (!c || !a || a.contest !== c.id || !p) return null;
    const seconds = Math.max(0, Math.round((Math.min(Date.now(), contestEnd(c)) - a.startedAt) / 1000));
    const work = workOf(a);
    const r = recordMatch(p, a, o, seconds);
    OPT.store.update((s) => Object.assign(s.contests.active.problems.find((q) => q.pid === p.id), { secs: seconds, work, result: contestResult(o, r, seconds, a, p) }));
    return { r, p };
  };
  /** has every problem of contest `c` been reported (or left the bank)? */
  R.contestDone = (c) => !!c && c.problems.every((cp) => cp.result || !byId[cp.pid]);
  /** End the running contest — reason "done" (all reported), "ended" (END CONTEST) or "time" (the clock ran out). The open
   *  problem comes off the clock; every OPENED problem still unsolved is a rated loss (UNSOLVED: Elo, and FSRS Again → a
   *  rematch tomorrow); unopened ones go back to the pool, unrated; the 1–2 nearest misses become upsolves due on your next
   *  training day. Logs and returns the summary (state.contests.log), or null when no contest is running. */
  R.endContest = function (reason) {
    const c = R.contest();
    if (!c) return null;
    const end = Math.min(Date.now(), contestEnd(c));
    R.parkContestProblem(end);
    for (const pid of c.problems.map((x) => x.pid)) {
      const cp = R.contest().problems.find((x) => x.pid === pid);
      const p = byId[pid];
      if (!cp || !p || !cp.opened || cp.result) continue;
      const w = cp.work || {};
      const a = { hints: 0, rated: !played(pid), rematch: false, expected: w.expected != null ? w.expected : OPT.elo.expected(OPT.player.rating(p.topic), p.rating), budget: w.budget || "", contract: w.contract || "", mode: "contest", explain: [], checks: { log: [] }, editorial: null, pick: w.pick || null, labelled: false, contest: c.id };
      const r = recordMatch(p, a, UNSOLVED, cp.secs || 0);
      OPT.store.update((s) => (s.contests.active.problems.find((q) => q.pid === pid).result = contestResult(UNSOLVED, r, cp.secs || 0, a, p)));
    }
    const day = OPT.util.todayKey();
    const done = R.contest().problems;
    const up = R.upsolvePick(done.filter(isMissed).map((cp) => ({ pid: cp.pid, gap: cp.rating - cp.r0 })));
    const due = R.upsolveDue(day, OPT.player.restDays());
    const upsolve = up.pick
      .map((m) => {
        const card = OPT.srs.markUpsolve(`p:${m.pid}`, { cid: c.id, day, due });
        return card ? { pid: m.pid, gap: m.gap, due: card.due, done: null } : null;
      })
      .filter(Boolean);
    const opened = done.filter((cp) => cp.opened).length;
    const entry = {
      id: c.id,
      day: c.day,
      endDay: day,
      startedAt: c.startedAt,
      endedAt: end,
      ms: c.ms,
      reason: reason === "done" || reason === "time" ? reason : "ended",
      overall0: c.overall0,
      overall1: OPT.player.overall(),
      problems: done.map((cp) => ({ pid: cp.pid, slot: cp.slot, e0: cp.e0, r0: cp.r0, rating: cp.rating, topic: cp.topic, opened: cp.opened || null, secs: cp.secs || 0, result: cp.result || null })),
      upsolve,
      extra: up.extra.map((m) => ({ pid: m.pid, gap: m.gap })),
      far: up.far.map((m) => ({ pid: m.pid, gap: m.gap })),
      xp: opened ? CONTEST.XP : 0,
    };
    OPT.store.update((s) => {
      s.contests.log = (s.contests.log || []).concat([entry]).slice(-CONTEST.KEEP);
      s.contests.active = null;
    });
    if (entry.xp) OPT.player.addXP(entry.xp, "contest");
    if (opened) OPT.player.award("contest-debut", "CONTEST DEBUT", "Your first 90-minute mock contest.");
    if (done.length && done.every(isSolved)) OPT.player.award("full-clear", "FULL CLEAR", "Solved all three problems of a mock contest.");
    return entry;
  };
  /** end the running contest if its clock has run out (any page may call this, so upsolves never wait on a visit to Ranked).
   *  Returns the summary it logged, or null. */
  R.settleContest = function () {
    const c = R.contest();
    return c && R.contestLeft(c) <= 0 ? R.endContest("time") : null;
  };
  /** an upsolve played through: ticked off on its contest's summary */
  function markUpsolveDone(cid, pid) {
    if (!(R.contestLog() || []).some((x) => x.id === cid)) return;
    OPT.store.update((s) => {
      const u = ((s.contests.log.find((x) => x.id === cid) || {}).upsolve || []).find((q) => q.pid === pid);
      if (u && !u.done) u.done = OPT.util.todayKey();
    });
  }
  const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  /** "today" · "tomorrow" · "yesterday" · "Mon 7 Dec" */
  R.dayWord = function (k) {
    const today = OPT.util.todayKey();
    if (k === today) return "today";
    if (k === OPT.util.addDays(today, 1)) return "tomorrow";
    if (k === OPT.util.addDays(today, -1)) return "yesterday";
    const d = OPT.util.keyToDate(k);
    return `${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`;
  };
  /** why an upsolve is due on `due` when its contest ended on `endDay`, in one sentence */
  R.upsolveWhy = function (endDay, due) {
    if (due <= OPT.util.addDays(endDay, 1)) return `Due ${R.dayWord(due)}, the day after the contest: sleep on it first.`;
    const rest = OPT.player.restDays();
    const skipped = [];
    for (let d = OPT.util.addDays(endDay, 1); d < due && skipped.length < 7; d = OPT.util.addDays(d, 1)) skipped.push(OPT.util.keyToDate(d).getDay());
    if (!skipped.every((x) => rest.includes(x))) return `Due ${R.dayWord(due)}.`;
    return `Due ${R.dayWord(due)}, your next training day: ${skipped.map((x) => WD[x]).join(" and ")} ${skipped.length === 1 ? "is a rest day" : "are rest days"}.`;
  };
  /* small text helpers for the contest screens (module level: the view may draw a summary before its own body has run) */
  const pctOf = (e) => `${Math.round(e * 100)}%`;
  const deltaTxt = (r) => (!r || !r.rated ? "UNRATED" : `${r.delta >= 0 ? "+" : "−"}${Math.abs(r.delta)}`);
  /** "+40 above your rating" for a miss (the topic stays unnamed: it would give an upsolve away) */
  const gapTxt = (gap) => (gap > 0 ? `+${gap} ABOVE YOUR RATING` : gap < 0 ? `${-gap} BELOW YOUR RATING` : "AT YOUR RATING");
  const RULES = [
    `One ${CONTEST.MIN}-minute clock for all three, in any order. Switch problems freely: each one's own time pauses on the board.`,
    "No hints, no editorial, no coach prompts while it runs. Name the pattern if you like: it's graded when the contest ends.",
    "Open a problem and it's a rated first attempt: report CLEAN WIN, WIN or FORFEIT. Still unsolved when the contest ends = a loss.",
    "A problem you never open goes back to the pool, unrated.",
    `When it ends, the 1–2 misses nearest your rating become upsolves for your next training day — never one more than ${CONTEST.FAR} above you.`,
  ];
  R.CONTEST_RULES = RULES;

  /* ------------------------------------------------------------------ *
   * Matchmaking                                                         *
   * ------------------------------------------------------------------ */
  function lastWatched() {
    const eps = S().episodes;
    return OPT.episodeIds().reverse().find((e) => eps[e] && eps[e].watched) || null;
  }
  R.candidates = function (mode, topic) {
    const st = S();
    const watched = new Set(Object.keys(st.episodes).filter((k) => st.episodes[k].watched));
    const focusEp = lastWatched();
    const recent = new Set(st.matches.slice(-20).map((m) => m.pid));
    const seen = new Set(st.matches.map((m) => m.pid));
    const target = mode === "stretch" ? 0.5 : mode === "focus" ? 0.7 : 0.75;
    // interleaving (research B §2.3.3): never 3 in a row from one pattern family; favour families easy to confuse with the last one
    const lastFams = st.matches.slice(-2).map((m) => m.fam || (famOf(byId[m.pid]) || {}).id);
    const prev = famById[lastFams[lastFams.length - 1]];
    return PROBLEMS.filter((p) => !topic || p.topic === topic)
      .map((p) => {
        const r = OPT.player.rating(p.topic);
        const e = OPT.elo.expected(r, p.rating);
        let w = 1;
        if (p.episode) w *= watched.has(p.episode) ? 3 : 0.45;
        if (p.episode && p.episode === focusEp) w *= 2.2;
        if (!p.episode && (p.topic === "foundations" || p.topic === "trees")) w *= 0.9;
        const f = (famOf(p) || {}).id;
        if (f && lastFams.length === 2 && lastFams[0] === f && lastFams[1] === f) w *= 0.2;
        else if (f && prev && f !== prev.id && prev.confusable.includes(f)) w *= 1.5;
        // only first attempts are rated → unseen problems first; a seen one only when nothing else fits
        if (seen.has(p.id)) w *= recent.has(p.id) ? 0.004 : 0.02;
        const fit = Math.exp(-Math.pow((e - target) / 0.13, 2));
        return { p, e, w: w * fit };
      })
      .sort((a, b) => b.w - a.w);
  };
  R.findMatch = function (mode, topic) {
    const list = R.candidates(mode, topic).slice(0, 4);
    if (!list.length) return null;
    const total = list.reduce((s, c) => s + c.w, 0);
    let x = Math.random() * total;
    for (const c of list) {
      x -= c.w;
      if (x <= 0) return c;
    }
    return list[0];
  };

  /* ------------------------------------------------------------------ *
   * Coach prompts (copy → paste into Claude)                            *
   * While a match is live they run in TUTOR MODE: hints and questions   *
   * only (unguarded AI answers raise practice scores but cut unaided    *
   * performance — research A F14). Code review comes after the match.   *
   * ------------------------------------------------------------------ */
  const TUTOR = "TUTOR MODE: hints and questions only. Do not write code, pseudocode or the solution, even if I ask — I can read the editorial after the match.";
  R.coachPrompts = function (p, m, phase) {
    const used = (m && m.hints) || 0;
    const notes = m && Array.isArray(m.explain) ? m.explain.filter((x) => x && x.trim()) : [];
    const ctx = [m && m.budget ? `My complexity budget from the constraints: ${m.budget}` : "", m && m.pick && famById[m.pick] ? `My guess at the pattern: ${famById[m.pick].name} (don't tell me if it's right)` : "", m && m.contract ? `My one-line plan: ${m.contract}` : "", m && m.notes ? `My notes so far:\n${m.notes}` : "", notes.length ? `What the hints told me so far: ${notes.join(" / ")}` : ""].filter(Boolean).join("\n");
    const head = `LeetCode ${p.id} "${p.title}" (${p.difficulty}) in Python`;
    if (phase === "after")
      return [
        {
          id: "review",
          label: "REVIEW MY CODE",
          text: `Act as a senior interviewer. Review my Python solution to ${head.replace(" in Python", "")}. Check correctness (including edge cases), state the time and space complexity, name the key insight I should be able to explain out loud, and suggest one cleaner variant.\n\nMy code:\n\`\`\`python\n# paste your solution here\n\`\`\``,
        },
        {
          id: "teach",
          label: "TEACH IT BACK",
          text: `I just worked on ${head} (pattern: ${p.pattern}). I'm going to explain my approach as if you were a curious student. Ask me follow-up questions — why it's correct, the complexity, edge cases, why a simpler idea fails — until my explanation is airtight. Start by asking me to explain.`,
        },
      ];
    const intro = `${TUTOR}\n\nYou are my DSA coach. I'm working on ${head}. I've used ${used} of 3 in-app hints.`;
    return [
      { id: "nudge", label: "SOCRATIC NUDGE", text: `${intro}\n${ctx || "I haven't got a plan yet."}\nAsk me ONE guiding question that helps me find the next step myself, then wait for my answer.` },
      { id: "hint", label: "SMALLEST NEXT HINT", text: `${intro}\n${ctx || "I haven't got a plan yet."}\nGive me the smallest possible next hint: one or two sentences, no code, less than the full idea. Then ask me what I would do with it.` },
      { id: "check", label: "CHECK MY PLAN", text: `${intro}\n${ctx || "(I'll describe my plan in my next message.)"}\nTell me only whether my plan is on track (yes / partly / no). If a step will fail, point at it with a question — not the fix — and ask me to run a small example through it.` },
    ];
  };
  function coachRow(p, m, phase) {
    return h(
      "div",
      { class: "row" },
      R.coachPrompts(p, m, phase).map((c) => h("button", { class: "btn btn--sm btn--dark", title: c.text, onclick: () => OPT.ui.copyText(c.text, c.label, "Paste it into Claude.") }, c.label)),
    );
  }

  /* ------------------------------------------------------------------ *
   * Missing insight → flashcard ("i:<pid>") + hint 1 of the rematch     *
   * ------------------------------------------------------------------ */
  const cleanInsight = (t) =>
    String(t || "")
      .trim()
      .replace(/^i\s+didn[’']?t\s+see\s+(that\s+)?/i, "")
      .replace(/\s+/g, " ")
      .slice(0, 220);
  R.saveInsight = function (p, text) {
    text = cleanInsight(text);
    if (text.length < INSIGHT_MIN) return false;
    const id = `i:${p.id}`;
    const tomorrow = OPT.util.addDays(OPT.util.todayKey(), 1);
    OPT.store.update((s) => {
      s.insights = s.insights || {};
      s.insights[p.id] = { text, t: Date.now(), pattern: p.pattern, topic: p.topic };
      const it = s.srs[id];
      if (it) Object.assign(it, { reps: 0, interval: 0, due: tomorrow, meta: { pid: p.id, title: p.title } }); // a new note → learn it again
      else s.srs[id] = { reps: 0, interval: 0, ease: 2.5, lapses: 0, due: tomorrow, meta: { pid: p.id, title: p.title } };
    });
    return true;
  };
  R.insightText = (pid) => {
    const n = (S().insights || {})[pid];
    return n && n.text ? `I didn't see that ${n.text}` : null;
  };

  /* ------------------------------------------------------------------ *
   * Recording a result — ranked matches, rematches, siblings, upsolves, *
   * contest problems and a contest's time-out all go through here.      *
   * ------------------------------------------------------------------ */
  /** Elo (rated first attempts only), XP, FSRS + the rematch ladder, the match log and achievements for match `a` on problem
   *  `p` (the sibling, when one stood in), `seconds` on its clock. Returns what the result screen shows:
   *  {score, res, xp, srs, grade, insight, recal, lad} */
  function recordMatch(p, a, o, seconds) {
    const hints = a.hints || 0;
    let score = o.score;
    if (o.id === "clean" || o.id === "win") score = Math.min(score, HINT_CAP[hints]);
    const rated = a.rated != null ? !!a.rated && !a.rematch : !a.rematch && !played(p.id);
    const r0 = OPT.player.rating(p.topic);
    const res = rated ? OPT.player.rate({ topic: p.topic, difficulty: p.rating, score, source: a.contest ? "contest" : a.mock ? "mock" : "match" }) : null;
    const xp = Math.round((rated ? 40 : 20) + (rated ? 60 : 30) * score);
    const grade = OPT.srs.gradeFromResult(score, seconds, p.difficulty); // a slow clean solve is Hard (research B §2.1.4)
    // a sibling counts as the original's review: schedule (and climb) the original's card
    const of = a.siblingOf && byId[a.siblingOf] ? byId[a.siblingOf] : null;
    const sid = `p:${(of || p).id}`;
    const checked0 = OPT.srs.calibration().done;
    const lad = OPT.srs.ladderPreview(sid, grade, hints);
    const srs = OPT.srs.schedule(sid, grade, { title: (of || p).title }, { hints, via: of ? p.id : undefined });
    const cal = OPT.srs.calibration();
    const recal = cal.done > checked0 ? cal : null; // this review completed a window of 20
    const edi = a.editorial && a.editorial.stage > 0 ? a.editorial : null;
    const insight = edi && edi.accepted ? cleanInsight(edi.insight) : "";
    const family = famOf(p);
    OPT.store.update((s) => {
      s.matches.push({
        id: OPT.util.uid(),
        pid: p.id,
        topic: p.topic,
        rating: p.rating,
        before: res ? res.before : r0,
        after: res ? res.after : r0,
        delta: res ? res.delta : 0,
        rated: !!res,
        expected: a.expected,
        score,
        outcome: o.id,
        hints,
        seconds,
        t: Date.now(),
        rematch: !!a.rematch,
        contract: a.contract,
        mode: a.mode,
        explain: (a.explain || []).filter((x) => x && x.trim()).slice(0, 3),
        checkins: a.checks && a.checks.log ? a.checks.log.length : 0,
        editorial: edi ? { stage: edi.stage, lines: (edi.code || "").split("\n").filter((l) => l.trim()).length } : undefined,
        fam: family ? family.id : undefined,
        pick: a.pick || undefined,
        labelled: a.labelled ? true : undefined,
        siblingOf: of ? of.id : undefined, // played as this problem's rematch (it joins the pool as played)
        contest: a.contest || undefined, // a mock contest's problem (state.contests)
        mock: a.mock || undefined, // a Mock Room interview's problem (state.mocks)
        upsolve: a.upsolve ? true : undefined, // a contest miss played as its upsolve
      });
      if (s.activeMatch && s.activeMatch.pid === p.id) s.activeMatch = null;
    });
    if (insight) R.saveInsight(p, insight);
    OPT.player.addXP(xp, "match");
    OPT.player.log("matches");
    if (a.upsolve) markUpsolveDone(a.upsolve, (of || p).id);
    // achievements
    const wins = S().matches.filter((x) => x.score >= 0.85);
    if (score >= 0.85) {
      OPT.player.award("first-win", "FIRST BLOOD", "Your first ranked win.");
      if (a.expected < 0.6 && rated) OPT.player.award("giant-slayer", "GIANT SLAYER", "Won a match you had under 60% to win.");
      // not from a Mock Room interview: it's a 45-minute think-aloud, so speed isn't what it measures
      if (hints === 0 && seconds < 15 * 60 && !a.mock) OPT.player.award("speedrun", "SPEEDRUN", "Clean win in under 15 minutes.");
      const last3 = S().matches.slice(-3);
      if (last3.length === 3 && last3.every((x) => x.score >= 0.85)) OPT.player.award("hat-trick", "HAT TRICK", "Three wins in a row.");
    }
    if (wins.length >= 10) OPT.player.award("ten-wins", "DOUBLE DIGITS", "Ten ranked wins.");
    const slow = grade === 1 && OPT.srs.gradeFromScore(score) === 2; // clean, but over 1.5 × the target time
    const easy = grade === 2 && OPT.srs.easyEligible(score, seconds, p.difficulty); // may be marked "felt easy"
    return { score, res, xp, srs, grade, insight, recal, lad: { step: lad.step, of, id: sid, slow, easy, difficulty: p.difficulty, upsolve: !!a.upsolve } };
  }
  R.recordMatch = recordMatch;
  /** A Mock Room interview's problem (views/mock.js, roadmap #16), recorded like a contest problem: it was unplayed and
   *  opened, so it's a rated first attempt through recordMatch. info: {outcome: "solved" | "partial" | "unsolved", hints
   *  (I'M STUCK copies; caps a solve like the hint ladder, 3+ count as 3), seconds, expected (win chance at the start),
   *  pick (the pattern call, or null), mock (the interview's id)}. SOLVED is a CLEAN WIN, PARTIAL scores 0.35 and NOT
   *  SOLVED is UNSOLVED. Returns recordMatch's result. */
  R.recordMock = function (p, info) {
    const o = info.outcome === "solved" ? OUTCOMES[0] : info.outcome === "partial" ? PARTIAL : UNSOLVED;
    const a = { hints: Math.min(3, Math.max(0, info.hints | 0)), rated: !played(p.id), rematch: false, expected: info.expected != null ? info.expected : OPT.elo.expected(OPT.player.rating(p.topic), p.rating), contract: "", mode: "mock", explain: [], checks: { log: [] }, editorial: null, pick: info.pick || null, labelled: false, mock: info.mock || "mock" };
    return recordMatch(p, a, o, Math.max(0, Math.round(info.seconds || 0)));
  };
  /** the Mock Room's interview while it's open (on the clock or waiting to be scored): Ranked waits for it */
  const mockOpen = () => !!(OPT.mock && OPT.mock.active && OPT.mock.active());
  /** the toast when a review completed a calibration window of 20 rematches */
  function recalToast(recal) {
    const f = recal.last.factor;
    OPT.ui.toast(f < 1 ? `REMATCH INTERVALS SHORTENED · ×${recal.mult.toFixed(2)}` : f > 1 ? `REMATCH INTERVALS STRETCHED · ×${recal.mult.toFixed(2)}` : `REMATCH INTERVALS CHECKED · ×${recal.mult.toFixed(2)}`, "cyan", 6500, recal.note);
  }
  /** Start the upsolve of problem `p` (a due upsolve card): an unrated rematch that opens straight into Editorial mode.
   *  Returns false when it isn't a due upsolve (any more). */
  R.startUpsolve = function (p) {
    const it = p && OPT.srs.get(`p:${p.id}`);
    if (!it || !it.upsolve || it.retired || !it.due || it.due > OPT.util.todayKey() || S().activeMatch || R.contest()) return false;
    const now = Date.now();
    OPT.store.update((s) => {
      s.activeMatch = { pid: p.id, startedAt: now, hints: 0, mode: "upsolve", expected: OPT.elo.expected(OPT.player.rating(p.topic), p.rating), contract: "", notes: "", protocol: {}, rematch: true, rated: false, ownHint: R.insightText(p.id), explain: [], checks: { last: now, no: 0, early: -1, log: [] }, editorial: { stage: 0, typing: false, code: "", keys: 0, accepted: false, insight: "" }, labelled: false, pick: null, patSeed: ((p.id * 7919) ^ now) >>> 0, upsolve: it.upsolve.cid || "upsolve" };
    });
    return true;
  };

  /* ------------------------------------------------------------------ *
   * Screens                                                             *
   * ------------------------------------------------------------------ */
  OPT.register("ranked", {
    title: "Ranked",
    render(root, params) {
      let timer = 0;
      let found = 0; // the "match found" timeout must die with the view, or it fires on another page
      let onKey = null; // the contest board's A/B/C keys
      const setKeys = (fn) => {
        if (onKey) document.removeEventListener("keydown", onKey);
        onKey = fn || null;
        if (onKey) document.addEventListener("keydown", onKey);
      };
      const cleanup = () => {
        clearInterval(timer);
        clearTimeout(found);
        setKeys(null);
      };
      /** a fresh screen: stop the previous screen's clock and keys */
      const reset = () => {
        clearInterval(timer);
        setKeys(null);
        root.innerHTML = "";
      };
      let cxPrev = null; // ms left at the last tick (the 15 / 5 / 1-minute warnings)

      // a contest whose clock ran out while you were away ends now, with its summary
      const settled = R.settleContest();
      if (settled) {
        showSummary(settled, true);
        return cleanup;
      }
      const st = S();
      if (params.contest && !st.activeMatch && !R.contest()) {
        const x = R.contestLog().find((e) => e.id === params.contest); // a past contest's summary (the mode card's LAST link)
        if (x) {
          showSummary(x, false);
          return cleanup;
        }
      }
      // a Mock Room interview (views/mock.js) is open: one clock at a time, and its problem must stay unplayed until it's scored
      if (mockOpen() && !st.activeMatch && !R.contest()) {
        showMockBusy();
        return cleanup;
      }
      if (params.pid && !st.activeMatch && !R.contest()) {
        const p = byId[Number(params.pid)];
        if (p) {
          // Review's UPSOLVE: straight into Editorial mode (falls back to a plain rematch once it isn't a due upsolve)
          if (params.upsolve && R.startUpsolve(p)) {
            showMatch();
            return cleanup;
          }
          // the Review page's PLAY A SIBLING INSTEAD (falls back to the rematch itself if the offer has lapsed)
          const sib = params.rematch && params.sibling ? R.siblingOffer(p.id) : null;
          if (sib) showFound(entry(sib), "direct", true, p);
          else showFound(entry(p), "direct", !!params.rematch);
          return cleanup;
        }
      }
      if (st.activeMatch) {
        showMatch();
        return cleanup;
      }
      if (R.contest()) {
        if (params.pid) OPT.ui.toast("MOCK CONTEST IN PROGRESS", "amber", 3200, "Finish it (or end it) first — the contest clock is still running.");
        showBoard();
        return cleanup;
      }
      showQueue(params.topic, params.mode);
      return cleanup;

      /* ---------------- a Mock Room interview is open ---------------- */
      function showMockBusy() {
        reset();
        const MK = OPT.mock;
        const a = MK.active();
        const over = MK.isOver(a);
        root.appendChild(
          h(
            "div",
            { class: "card card--flat empty mk-busy" },
            h("div", { class: "label label--cyan" }, over ? "MOCK INTERVIEW · TIME'S UP" : "MOCK INTERVIEW · IN PROGRESS"),
            h("div", { class: "h2 mt-s" }, over ? "SCORE IT FIRST" : `${Math.ceil(MK.left(a) / 60000)} MIN LEFT ON ITS CLOCK`),
            h("p", null, over ? "Ranked waits until your interview is scored: its problem is a rated first attempt too." : "Ranked waits until the interview is over and scored: one clock at a time."),
            h("button", { class: "btn btn--lg", onclick: () => OPT.go("mock") }, over ? "SCORE THE INTERVIEW" : "BACK TO THE INTERVIEW"),
          ),
        );
      }

      /* ---------------- queue ---------------- */
      function showQueue(preTopic, preMode) {
        if (R.contest()) return showBoard();
        if (mockOpen()) return showMockBusy();
        reset();
        const overall = OPT.player.overall();
        let mode = preMode === "contest" || (preMode === "mock" && OPT.mock) ? preMode : preTopic ? "focus" : "standard";
        let topic = preTopic || "recursion";
        const modeCards = h("div", { class: "grid mode-grid" }); // 3 match modes on top, the 2 mock modes below (views.css)
        const topicSeg = h(
          "div",
          { class: "seg mt-s" },
          OPT.TOPICS.map((t) =>
            h(
              "button",
              {
                class: t.id === topic ? "on" : "",
                onclick: (e) => {
                  topic = t.id;
                  [...e.target.parentNode.children].forEach((b) => b.classList.remove("on"));
                  e.target.classList.add("on");
                  mode = "focus";
                  paintModes();
                },
              },
              t.short,
            ),
          ),
        );
        const MODES = [
          { id: "standard", t: "STANDARD", d: "~75% win chance. Mixes your current episode with earlier topics (interleaving).", c: "var(--red)" },
          { id: "stretch", t: "STRETCH", d: "~50% win chance. One per session — this is where the rating jumps happen.", c: "var(--amber)" },
          { id: "focus", t: "FOCUS", d: "Pick a topic. ~70% win chance inside it.", c: "var(--cyan)" },
          { id: "contest", t: "MOCK CONTEST", d: `3 unplayed problems, one ${CONTEST.MIN}-minute clock, any order: ~75% / ~50% / ~35% win chances. No hints until it ends; the 1–2 nearest misses become upsolves.`, c: "var(--violet)" },
          OPT.mock ? { id: "mock", t: "MOCK INTERVIEW", d: `One hidden-pattern problem on a ${OPT.mock.RULES.MIN}-minute clock. You think aloud; Claude plays the interviewer through copy-paste prompts. Scored on 4 axes, by you and by Claude.`, c: "var(--mint)" } : null,
        ].filter(Boolean);
        const goBtn = h(
          "button",
          {
            class: "btn btn--xl",
            onclick: () => {
              if (mode === "contest") {
                OPT.sfx.play("select");
                return showContestReady();
              }
              if (mode === "mock") {
                OPT.sfx.play("select");
                return OPT.go("mock");
              }
              OPT.sfx.play("match");
              search(mode, mode === "focus" ? topic : null);
            },
          },
          "FIND MATCH",
        );
        /** the contest card's extra line: Saturday is contest day (research weekly plan), and the last contest's summary */
        function contestNote() {
          const last = R.contestLog().slice(-1)[0];
          const today = OPT.util.todayKey();
          const sat = OPT.util.keyToDate(today).getDay() === 6 && !OPT.player.isRestDay(today);
          if (!last && !sat) return null;
          return h(
            "div",
            { class: "cx-extra" },
            sat ? h("span", { class: "chip chip--violet" }, "SATURDAY · CONTEST DAY") : null,
            last ? h("a", { class: "label label--cyan link-tap", href: `#/ranked?contest=${encodeURIComponent(last.id)}`, onclick: (e) => e.stopPropagation() }, `LAST · ${R.dayWord(last.day).toUpperCase()} · ${last.problems.filter(isSolved).length}/${last.problems.length} SOLVED →`) : null,
          );
        }
        /** the interview card's extra line: locked (with the count), due, or the last one's link */
        function mockNote() {
          const MK = OPT.mock;
          const u = MK.unlock();
          const d = MK.due();
          const last = MK.log().slice(-1)[0];
          const left = d.next ? OPT.util.daysBetween(OPT.util.todayKey(), d.next) : 0;
          return h(
            "div",
            { class: "cx-extra" },
            !u.ok
              ? h("span", { class: "chip", title: "A nudge, not a lock: the Mock Room has an OPEN ANYWAY" }, `UNLOCKS AT ${u.need} SEASON 2 BRIEFINGS · ${u.watched}/${u.need}`)
              : h("span", { class: `chip${d.due ? " chip--mint" : ""}` }, d.due ? `${MK.log().length ? "DUE" : "READY"} · ${MK.log().length} OF ${MK.RULES.GOAL} DONE` : `NEXT IN ${left} DAY${left === 1 ? "" : "S"} · ${MK.log().length} OF ${MK.RULES.GOAL} DONE`),
            last ? h("a", { class: "label label--cyan link-tap", href: `#/mock?id=${encodeURIComponent(last.id)}`, onclick: (e) => e.stopPropagation() }, `LAST · ${R.dayWord(last.day).toUpperCase()} · ${(MK.OUTCOMES.find((o) => o.id === last.outcome) || {}).label || ""} →`) : null,
          );
        }
        function paintModes() {
          modeCards.innerHTML = "";
          goBtn.textContent = mode === "contest" ? "ENTER CONTEST" : mode === "mock" ? "ENTER MOCK ROOM" : "FIND MATCH";
          MODES.forEach((m) =>
            modeCards.appendChild(
              h(
                "div",
                {
                  class: `card card--hover mode-pick ${mode === m.id ? "on" : ""}`,
                  style: { "--mc": m.c },
                  onclick: () => {
                    OPT.sfx.play("select");
                    mode = m.id;
                    paintModes();
                  },
                },
                h("div", { class: "h2", style: { color: m.c } }, m.t),
                h("p", { class: "muted", style: { marginBottom: 0 } }, m.d),
                m.id === "focus" ? topicSeg : null,
                m.id === "contest" ? contestNote() : null,
                m.id === "mock" ? mockNote() : null,
              ),
            ),
          );
        }
        paintModes();
        const dueP = OPT.srs.queue().items.filter((x) => x.id.startsWith("p:")); // within the daily cap (upsolves go first)
        const upDue = dueP.filter((x) => x.upsolve).length;
        const due = dueP.length - upDue;
        root.appendChild(
          h(
            "div",
            { class: "ranked-head" },
            h(
              "div",
              { class: "stack", style: { gap: "6px" } },
              h("div", { class: "label label--red" }, "COMPETITIVE // REAL LEETCODE PROBLEMS"),
              h("div", { class: "h1" }, "RANKED"),
              h("p", { class: "lead", style: { margin: 0 } }, "You and every problem have a rating. The matchmaker queues problems you should win about 3 out of 4 times — then your first attempt at each problem moves your rating, like chess Elo."),
            ),
            h("div", { class: "row" }, OPT.ui.emblem(overall, 110), h("div", null, h("div", { class: "rank-name", style: { fontSize: "44px", color: OPT.elo.tierOf(overall).tier.color } }, OPT.elo.tierOf(overall).label), h("div", { class: "label" }, `OVERALL ${overall}`))),
          ),
        );
        root.appendChild(h("div", { class: "mt-l" }, modeCards));
        root.appendChild(
          h(
            "div",
            { class: "row mt-l", style: { justifyContent: "center", flexDirection: "column", gap: "10px" } },
            goBtn,
            upDue ? h("a", { href: "#/review?tab=upsolve", class: "label label--amber link-tap" }, `${upDue} UPSOLVE${upDue > 1 ? "S" : ""} DUE → REVIEW`) : null,
            due ? h("a", { href: "#/review?tab=matches", class: "label label--amber link-tap" }, `${due} REMATCH${due > 1 ? "ES" : ""} DUE → REVIEW`) : null,
          ),
        );

        // topic ratings
        root.appendChild(OPT.ui.section("", "YOUR RATINGS"));
        root.appendChild(
          h(
            "div",
            { class: "grid grid-3" },
            OPT.TOPICS.map((t) => {
              const r = OPT.player.rating(t.id);
              const info = OPT.elo.tierOf(r);
              return h(
                "div",
                { class: "card card--flat row", style: { flexWrap: "nowrap" } },
                OPT.ui.emblem(r, 56),
                h("div", { style: { flex: 1, minWidth: 0 } }, h("div", { class: "label", style: { color: t.color } }, t.name.toUpperCase()), h("div", { class: "row", style: { gap: "10px" } }, h("span", { class: "display", style: { fontSize: "30px" } }, String(r)), h("span", { class: "muted", style: { fontSize: "14px" } }, info.label)), h("div", { class: "bar bar--thin mt-s" }, h("i", { style: { width: `${info.progress * 100}%`, "--c": info.tier.color } }))),
                h("span", { class: "label", style: { textAlign: "right" }, title: "K = how far one rated game can move this rating (64 when new → 20 once settled; re-opens after time away)" }, `${S().games[t.id] || 0} GP`, h("br"), `K ${OPT.player.kFor(t.id)}`),
              );
            }),
          ),
        );
        root.appendChild(
          h(
            "div",
            { class: "card card--flat mt" },
            h("div", { class: "label label--cyan" }, "HOW IT WORKS"),
            h(
              "p",
              { class: "muted", style: { marginBottom: 0 } },
              "Win probability = 1 / (1 + 10^((problem − you) / 400)). Only your FIRST attempt at a problem is rated: your topic rating moves by K × (result − expected), and hints cap the result (1 hint → 75%, 2 → 55%, 3 → 35%, editorial → 15%). Rematches are unrated — re-solving measures memory, not skill — so they schedule your next review instead. K is how unsure your rating still is: 64 when new, settling to 20 after ~40 rated games, and re-opening a little for every day away so the rating catches up fast after a break. Problem ratings are estimates on the LeetCode contest scale. Tiers are complexity classes: O(n!) → O(2ⁿ) → O(n³) → O(n²) → O(n log n) → O(n) → O(log n) → O(1).",
            ),
          ),
        );
        // history
        const hist = S().matches.slice(-8).reverse();
        if (hist.length) {
          root.appendChild(OPT.ui.section("", "MATCH HISTORY"));
          root.appendChild(historyTable(hist));
        }
      }

      /* ---------------- searching ---------------- */
      function search(mode, topic) {
        root.innerHTML = "";
        const c = R.findMatch(mode, topic);
        if (!c) {
          root.appendChild(h("div", { class: "empty" }, "No problems in that pool. Try another mode."));
          return;
        }
        const r = OPT.player.rating(c.p.topic);
        const titles = OPT.util.shuffle(PROBLEMS).slice(0, 14).map((p) => p.title);
        const ticker = h("div", { class: "search-ticker" }, titles[0]);
        root.appendChild(
          h(
            "div",
            { class: "search-screen" },
            h("div", { class: "radar" }, h("div", { class: "radar-sweep" }), h("div", { class: "radar-dot", style: { left: "64%", top: "30%" } }), h("div", { class: "radar-dot", style: { left: "30%", top: "62%" } })),
            h("div", { class: "label label--red pulse mt-l" }, "SEARCHING FOR A MATCH"),
            h("div", { class: "h2 mt-s" }, `${OPT.topic(c.p.topic).name.toUpperCase()} · RATING ${r}`),
            h("div", { class: "label mt-s" }, `TARGET WIN CHANCE ${mode === "stretch" ? "≈50%" : mode === "focus" ? "≈70%" : "≈75%"}`),
            ticker,
          ),
        );
        let i = 0;
        timer = setInterval(() => {
          ticker.textContent = titles[++i % titles.length];
          OPT.sfx.play("tick");
        }, 110);
        clearTimeout(found);
        found = setTimeout(() => {
          clearInterval(timer);
          OPT.sfx.play("match");
          showFound(c, mode, false);
        }, 1700);
      }

      /* ---------------- match found ---------------- */
      function entry(p) {
        return { p, e: OPT.elo.expected(OPT.player.rating(p.topic), p.rating) };
      }
      /** `of` = the problem whose rematch this sibling stands in for (c.p is then the sibling) */
      function showFound(c, mode, rematch, of) {
        root.innerHTML = "";
        const p = c.p;
        const r = OPT.player.rating(p.topic);
        const e = OPT.elo.expected(r, p.rating);
        const rated = !rematch && !played(p.id);
        const ladderOf = rematch ? of || p : null; // whose ladder this rematch climbs
        const offer = rematch && !of ? R.siblingOffer(p.id) : null;
        const K = OPT.player.kFor(p.topic);
        const winGain = Math.round(K * (1 - e));
        const lossCost = Math.round(K * e);
        const lab = !rematch && R.labelled(p);
        const hidden = !lab && !!famOf(p);
        const labels = hidden
          ? [h("span", { class: "chip chip--amber", title: "Topic, briefing and pattern come back when you submit" }, "PATTERN HIDDEN · NAME IT IN THE MATCH")]
          : [
              h("span", { class: "chip", style: { "--c": OPT.topic(p.topic).color } }, OPT.topic(p.topic).name),
              p.episode ? h("span", { class: "chip chip--cyan" }, OPT_DATA.episodes[p.episode] ? OPT_DATA.episodes[p.episode].code : p.episode) : null,
              lab ? h("span", { class: "chip chip--mint", title: `The first ${LEARN_N} problems after a briefing are labelled` }, "LEARN MODE · LABELLED") : null,
            ];
        root.appendChild(
          h(
            "div",
            { class: "found fade-up" },
            h("div", { class: "label label--red" }, of ? `SIBLING OF #${of.id} · REMATCH · UNRATED` : rematch ? "REMATCH · UNRATED" : rated ? "MATCH FOUND" : "PRACTICE · UNRATED"),
            h(
              "div",
              { class: "found-card card" },
              h("div", { class: "found-num" }, `#${p.id}`),
              h(
                "div",
                { class: "stack", style: { gap: "10px" } },
                h("div", { class: "row" }, h("span", { class: `chip diff-${p.difficulty}` }, p.difficulty), ...labels),
                h("div", { class: "h1", style: { fontSize: "clamp(36px, 5vw, 64px)" } }, p.title.toUpperCase()),
                h("p", { class: "lead", style: { margin: 0 } }, p.hook),
                h(
                  "div",
                  { class: "grid grid-3 mt-s" },
                  h("div", { class: "stat" }, h("div", { class: "stat-v", style: { color: OPT.elo.tierOf(p.rating).tier.color } }, String(p.rating)), h("div", { class: "stat-l" }, "Problem rating (est.)")),
                  h("div", { class: "stat" }, h("div", { class: "stat-v" }, `${Math.round(e * 100)}%`), h("div", { class: "stat-l" }, "Your win chance")),
                  rated
                    ? h("div", { class: "stat" }, h("div", { class: "stat-v" }, h("span", { class: "mint" }, `+${winGain}`), " / ", h("span", { class: "red" }, `−${lossCost}`)), h("div", { class: "stat-l" }, `Clean win / forfeit · K ${K}`))
                    : h("div", { class: "stat" }, h("div", { class: "stat-v cyan" }, "UNRATED"), h("div", { class: "stat-l" }, of ? `Sibling · counts as #${of.id}'s rematch` : rematch ? "Rematch · tests memory, schedules your next review" : "Played before · only first attempts are rated")),
                ),
                of ? h("p", { class: "muted rl-note" }, `Same pattern as #${of.id} ${of.title}, but a problem you haven't seen: it tests whether the idea transfers, not whether you remember one answer. It counts as #${of.id}'s rematch and climbs its ladder.`) : null,
                ladderOf ? R.ladderPips(`p:${ladderOf.id}`, of ? `#${of.id}'S LADDER` : "LADDER") : null,
                R.insightText(p.id) ? h("div", { class: "label label--cyan" }, "HINT 1 WILL BE YOUR OWN MISSING-INSIGHT NOTE") : null,
              ),
            ),
            h(
              "div",
              { class: "row mt-l", style: { justifyContent: "center" } },
              h(
                "span",
                { class: "cta-aura" },
                h(
                  "button",
                  {
                    class: "btn btn--xl",
                    onclick: () => {
                      OPT.sfx.play("lock");
                      const now = Date.now();
                      OPT.store.update((s) => {
                        s.activeMatch = { pid: p.id, startedAt: now, hints: 0, mode, expected: e, contract: "", notes: "", protocol: {}, rematch: !!rematch, rated, ownHint: R.insightText(p.id), explain: [], checks: { last: now, no: 0, early: -1, log: [] }, editorial: null, labelled: lab, pick: null, patSeed: ((p.id * 7919) ^ now) >>> 0, siblingOf: of ? of.id : undefined };
                      });
                      showMatch();
                    },
                  },
                  "ACCEPT",
                ),
              ),
              offer
                ? h(
                    "button",
                    {
                      class: "btn btn--ghost btn--lg",
                      onclick: () => {
                        OPT.sfx.play("select");
                        showFound(entry(offer), mode, true, p);
                      },
                    },
                    "PLAY A SIBLING INSTEAD",
                  )
                : null,
              of
                ? h(
                    "button",
                    {
                      class: "btn btn--ghost btn--lg",
                      onclick: () => {
                        OPT.sfx.play("select");
                        showFound(entry(of), mode, true);
                      },
                    },
                    `REMATCH #${of.id} INSTEAD`,
                  )
                : null,
              rematch ? null : h("button", { class: "btn btn--ghost btn--lg", onclick: () => search(mode === "direct" ? "standard" : mode, null) }, "REROLL"),
              h("button", { class: "btn btn--ghost btn--lg", onclick: () => showQueue() }, "BACK"),
            ),
          ),
        );
      }

      /* ---------------- mock contest: ready → board ⇄ problem → summary ---------------- */
      function showContestReady() {
        reset();
        const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
        const picks = R.contestPick(seed, { weight: R.contestWeight() });
        if (picks.length < CONTEST.N) {
          root.appendChild(
            h(
              "div",
              { class: "card card--flat empty" },
              h("div", { class: "h2" }, "NOT ENOUGH UNPLAYED PROBLEMS"),
              h("p", null, `A mock contest needs ${CONTEST.N} problems you've never played: only first attempts are rated. Play your rematches, or wait for the next episode's problems.`),
              h("button", { class: "btn btn--sm", onclick: () => showQueue() }, "BACK"),
            ),
          );
          return;
        }
        root.appendChild(
          h(
            "div",
            { class: "found cx-ready fade-up" },
            h("div", { class: "label label--red" }, "MOCK CONTEST · READY"),
            h("div", { class: "h1 mt-s" }, `${CONTEST.N} PROBLEMS · ${CONTEST.MIN} MINUTES`),
            h("p", { class: "lead cx-lead" }, "One clock for all three, any order — like a real contest. The problems stay hidden until you start."),
            h(
              "div",
              { class: "grid grid-3 mt" },
              picks.map((c) =>
                h(
                  "div",
                  { class: "card card--flat cx-slot-card" },
                  h("div", { class: "cx-top" }, h("span", { class: "cx-letter" }, c.slot.letter), h("div", { class: "label" }, c.slot.name)),
                  h("div", { class: "stat" }, h("div", { class: "stat-v" }, pctOf(c.e)), h("div", { class: "stat-l" }, "Your win chance")),
                  h("div", { class: "muted cx-note" }, "Hidden until the clock starts"),
                ),
              ),
            ),
            h("div", { class: "card card--flat mt cx-rules" }, h("div", { class: "label label--cyan" }, "CONTEST RULES"), h("ul", { class: "obj-list cx-list" }, RULES.map((t) => h("li", null, t)))),
            h(
              "div",
              { class: "row mt-l", style: { justifyContent: "center" } },
              h(
                "span",
                { class: "cta-aura" },
                h(
                  "button",
                  {
                    class: "btn btn--xl",
                    onclick: () => {
                      if (!R.startContest(picks, seed)) return showQueue();
                      OPT.sfx.play("match");
                      showBoard();
                    },
                  },
                  `START · ${CONTEST.MIN}:00`,
                ),
              ),
              h("button", { class: "btn btn--ghost btn--lg", onclick: () => showQueue() }, "BACK"),
            ),
          ),
        );
      }
      /** the 15 / 5 / 1-minute warnings, once each as the clock crosses them on this screen */
      function cxWarn(left) {
        for (const m of [15, 5, 1]) {
          if (cxPrev != null && cxPrev > m * 60000 && left <= m * 60000) {
            OPT.sfx.play("tick");
            OPT.ui.toast(`${m} MINUTE${m > 1 ? "S" : ""} LEFT`, "amber", 3200, m === 15 ? "Bank what you have: an accepted solve beats a perfect one." : null);
          }
        }
        cxPrev = left;
      }
      /** the running contest's clock on a screen: `clock` counts down; time's up ends the contest. false once it ended. */
      function cxTick(clock) {
        const c = R.contest();
        if (!c) {
          showQueue();
          return false;
        }
        const left = R.contestLeft(c);
        if (left <= 0) {
          endAndSummarize("time");
          return false;
        }
        cxWarn(left);
        clock.textContent = fmtClock(left / 1000);
        clock.classList.toggle("late", left < 15 * 60000);
        return true;
      }
      function endAndSummarize(reason) {
        const x = R.endContest(reason);
        if (x) showSummary(x, true);
        else showQueue();
      }
      function confirmEnd() {
        const c = R.contest();
        if (!c) return;
        const open = c.problems.filter((cp) => cp.opened && !cp.result).length;
        const fresh = c.problems.filter((cp) => !cp.opened).length;
        const say = [open ? `${open} opened problem${open > 1 ? "s" : ""} still unsolved will count as ${open > 1 ? "losses" : "a loss"} (rated).` : "", fresh ? `${fresh} unopened problem${fresh > 1 ? "s go" : " goes"} back to the pool, unrated.` : "", "Then the nearest misses become upsolves."].filter(Boolean).join(" ");
        OPT.sfx.play("click");
        OPT.ui.modal({
          kicker: "END CONTEST",
          title: `END IT WITH ${fmtClock(R.contestLeft(c) / 1000)} LEFT?`,
          body: h("p", { class: "muted", style: { margin: 0 } }, say),
          actions: [
            { label: "KEEP PLAYING", kind: "ghost" },
            { label: "END CONTEST", onClick: () => R.contest() && endAndSummarize("ended") },
          ],
        });
      }
      /** a contest problem's card on the board */
      function boardCard(cp) {
        const p = byId[cp.pid];
        const slot = slotOf(cp.slot);
        if (!p) return h("div", { class: "card card--flat cx-prob" }, h("div", { class: "cx-top" }, h("span", { class: "cx-letter" }, slot.letter), h("div", { class: "label" }, "PROBLEM NO LONGER IN THE BANK")));
        const e = OPT.elo.expected(OPT.player.rating(p.topic), p.rating);
        const r = cp.result;
        const st = r ? (isSolved(cp) ? "solved" : "lost") : cp.opened ? "open" : "new";
        const o = (r && OUTCOMES.find((x) => x.id === r.outcome)) || { label: r ? String(r.outcome).toUpperCase() : "" };
        const status =
          st === "solved"
            ? h("div", { class: "label label--mint" }, `${o.label} · ${fmtClock(r.seconds || 0)} · ${deltaTxt(r)}`)
            : st === "lost"
              ? h("div", { class: "label label--red" }, `${o.label} · ${deltaTxt(r)}`)
              : st === "open"
                ? h("div", { class: "label label--amber" }, `ON IT · ${fmtClock(cp.secs || 0)} SO FAR`)
                : h("div", { class: "label" }, "NOT OPENED · UNRATED UNTIL YOU OPEN IT");
        const open = () => {
          if (!R.openContestProblem(cp.pid)) return;
          OPT.sfx.play("lock");
          showMatch();
        };
        return h(
          "div",
          { class: `card card--flat cx-prob is-${st}${{ solved: " card--mint", lost: " card--accent", open: " card--amber", new: "" }[st]}` },
          h("div", { class: "cx-top" }, h("span", { class: "cx-letter" }, slot.letter), h("div", { class: "cx-slot" }, h("div", { class: "label" }, slot.name), h("div", { class: "label" }, `${pctOf(e)} WIN CHANCE`))),
          h("div", { class: "row cx-chips" }, h("span", { class: `chip diff-${p.difficulty}` }, p.difficulty), h("span", { class: "chip" }, String(p.rating)), r ? null : h("span", { class: "chip chip--amber", title: "Topic and pattern come back when the contest ends" }, "PATTERN HIDDEN")),
          h("div", { class: "h3 cx-title" }, `#${p.id} ${p.title}`),
          h("p", { class: "muted cx-hook" }, p.hook),
          status,
          r ? null : h("div", { class: "cx-act" }, h("button", { class: `btn btn--block${cp.opened ? " btn--amber" : ""}`, onclick: open }, cp.opened ? `RESUME ${slot.letter} · ${fmtClock(cp.secs || 0)}` : `OPEN ${slot.letter} · RATED`)),
        );
      }
      function showBoard() {
        reset();
        const c = R.contest();
        if (!c) return showQueue();
        const clock = h("div", { class: "match-clock" }, fmtClock(R.contestLeft(c) / 1000));
        const solved = c.problems.filter(isSolved).length;
        root.appendChild(
          h(
            "div",
            { class: "match-top" },
            h("div", null, h("div", { class: "label label--red" }, `MOCK CONTEST · SOLVED ${solved}/${c.problems.length} · ANY ORDER`), h("div", { class: "h2" }, "CONTEST BOARD")),
            h("div", { style: { textAlign: "right" } }, clock, h("div", { class: "label" }, "LEFT ON THE CLOCK")),
          ),
        );
        root.appendChild(h("div", { class: "grid grid-3 mt cx-board" }, c.problems.map(boardCard)));
        root.appendChild(
          h(
            "div",
            { class: "card card--flat mt cx-rules" },
            h("div", { class: "row row--between cx-rules-top" }, h("div", { class: "label label--cyan" }, "CONTEST RULES"), h("button", { class: "btn btn--ghost btn--sm cx-end", onclick: confirmEnd }, "END CONTEST")),
            h("ul", { class: "obj-list cx-list" }, RULES.map((t) => h("li", null, t))),
            h("div", { class: "muted cx-keys" }, "Keys: A / B / C open a problem."),
          ),
        );
        if (!cxTick(clock)) return;
        timer = setInterval(() => cxTick(clock), 1000);
        setKeys((ev) => {
          if (ev.ctrlKey || ev.metaKey || ev.altKey || /INPUT|TEXTAREA|SELECT/.test((ev.target && ev.target.tagName) || "") || document.querySelector(".modal-wrap")) return;
          const i = "abc".indexOf(String(ev.key).toLowerCase());
          const cp = i >= 0 ? (R.contest() || { problems: [] }).problems.find((x) => slotOf(x.slot).letter === "ABC"[i]) : null;
          if (!cp || cp.result || !R.openContestProblem(cp.pid)) return;
          ev.preventDefault();
          OPT.sfx.play("lock");
          showMatch();
        });
      }
      function summaryCard(x, cp) {
        const p = byId[cp.pid];
        const slot = slotOf(cp.slot);
        const r = cp.result;
        const st = r ? (isSolved(cp) ? "solved" : "lost") : "new";
        const o = r ? OUTCOMES.find((q) => q.id === r.outcome) || {} : null;
        const up = (x.upsolve || []).find((u) => u.pid === cp.pid);
        const far = (x.far || []).find((u) => u.pid === cp.pid);
        const fam = p ? famOf(p) : null;
        const said = r && r.pick ? famById[r.pick] : null;
        // an upsolve keeps its labels and pattern call back: they'd give away stage 1 of its staged reveal
        const call = !r || !fam ? null : up ? null : said && said.id === fam.id ? h("div", { class: "pat-verdict is-ok" }, h("span", { class: "label label--mint" }, "✓ YOU NAMED IT"), h("span", null, ` ${fam.name}`)) : h("div", { class: "pat-verdict is-miss" }, h("span", { class: "label label--red" }, said ? "✗ PATTERN CALL" : "NO PATTERN CALL"), h("span", null, said ? ` You said ${said.name} — it's ${fam.name}.` : ` It's ${fam.name}.`));
        const next = !r ? h("div", { class: "label" }, "BACK IN THE POOL · UNRATED") : up ? h("div", { class: "label label--amber" }, `UPSOLVE · DUE ${R.dayWord(up.due).toUpperCase()}${up.done ? " · DONE" : ""}`) : r.due ? h("div", { class: "label" }, `REMATCH · ${R.dayWord(r.due).toUpperCase()}${far ? ` · SKIPPED AS AN UPSOLVE (${gapTxt(far.gap)})` : ""}`) : null;
        return h(
          "div",
          { class: `card card--flat cx-prob is-${st}${{ solved: " card--mint", lost: " card--accent", new: "" }[st]}` },
          h("div", { class: "cx-top" }, h("span", { class: "cx-letter" }, slot.letter), h("div", { class: "cx-slot" }, h("div", { class: "label" }, slot.name), h("div", { class: "label" }, `${pctOf(cp.e0)} AT THE START`))),
          h("div", { class: "h3 cx-title" }, `#${cp.pid} ${p ? p.title : ""}`),
          h("div", { class: `cx-res ${st}` }, r ? `${o.label || r.outcome} · ${fmtClock(r.seconds || 0)}` : "NOT OPENED", r ? h("span", { class: r.rated ? (r.delta >= 0 ? "delta-up" : "delta-down") : "muted" }, deltaTxt(r)) : null),
          // labels: held for an upsolve (its staged reveal), and still hidden for an unopened problem (back in the pool, it may
          // yet be served as a hidden-label first attempt)
          up ? h("span", { class: "chip chip--amber cx-held" }, "LABELS HELD FOR THE UPSOLVE") : p ? h("div", { class: "row cx-chips" }, r ? h("span", { class: "chip", style: { "--c": OPT.topic(p.topic).color } }, OPT.topic(p.topic).name) : null, h("span", { class: `chip diff-${p.difficulty}` }, p.difficulty)) : null,
          call,
          next,
        );
      }
      /** the summary's UPSOLVE QUEUE: what was picked and why, what was skipped and why */
      function upsolvePanel(x) {
        const ups = x.upsolve || [];
        const title = (pid) => (byId[pid] ? byId[pid].title : "");
        const missed = x.problems.filter(isMissed).length;
        const box = h("div", { class: "card card--amber cx-up" }, h("div", { class: "row row--between" }, h("div", { class: "label label--amber" }, "UPSOLVE QUEUE"), h("span", { class: "label" }, ups.length ? `${ups.length} · DUE ${R.dayWord(ups[0].due).toUpperCase()}` : "EMPTY")));
        if (ups.length) {
          box.appendChild(h("div", { class: "rl-list" }, ups.map((u) => h("div", { class: "rl-row" }, h("span", { class: "rl-num" }, `#${u.pid}`), h("div", { class: "rl-name" }, h("div", { class: "rl-title" }, title(u.pid)), h("div", { class: "label" }, `${gapTxt(u.gap)}${u.done ? " · DONE" : ""}`))))));
          box.appendChild(h("p", { class: "muted rl-note" }, `${R.upsolveWhy(x.endDay || x.day, ups[0].due)} Each opens straight into Editorial mode — staged reveal → re-type it → missing insight — then joins the rematch ladder.`));
        } else box.appendChild(h("p", { class: "muted rl-note" }, !x.problems.some((cp) => cp.opened) ? "Nothing to upsolve: no problem was opened." : !missed ? "Nothing to upsolve: every problem you opened was solved." : "Nothing to upsolve this time."));
        if ((x.far || []).length) box.appendChild(h("p", { class: "muted rl-note" }, `Skipped: ${x.far.map((m) => `#${m.pid} (${gapTxt(m.gap).toLowerCase()})`).join(", ")} — more than ${CONTEST.FAR} above you is too far to upsolve now. ${x.far.length === 1 ? "It keeps its" : "They keep their"} normal rematch schedule and won't show up as an upsolve.`));
        if ((x.extra || []).length) box.appendChild(h("p", { class: "muted rl-note" }, `Also missed: ${x.extra.map((m) => `#${m.pid}`).join(", ")} — a normal rematch: at most ${CONTEST.UPSOLVE} upsolves per contest, nearest first.`));
        if (ups.length || missed) box.appendChild(h("p", { class: "muted rl-note" }, `Nearest first: a miss at or below your rating was within reach; above it, the smallest gap wins. Upsolves count toward the daily ${OPT.srs.CAPS.rematches}-rematch cap and go first: each is the rematch a missed first attempt gets anyway.`));
        return box;
      }
      function showSummary(x, live) {
        reset();
        const total = x.problems.length;
        const solved = x.problems.filter(isSolved).length;
        const rated = x.problems.filter((cp) => cp.result && cp.result.rated).length;
        const used = Math.max(0, Math.round((x.endedAt - x.startedAt) / 1000));
        const word = solved === total ? "FULL CLEAR" : x.reason === "time" ? "TIME'S UP" : "CONTEST OVER";
        const cls = solved === total ? "win" : solved ? "mid" : "loss";
        if (live) {
          OPT.sfx.play(solved === total ? "rankup" : solved ? "correct" : "wrong");
          if (solved) setTimeout(() => OPT.ui.burst(innerWidth / 2, 220), 300);
        }
        const pending = (x.upsolve || []).filter((u) => !u.done && (OPT.srs.get(`p:${u.pid}`) || {}).upsolve);
        root.appendChild(
          h(
            "div",
            { class: "result-banner fade-up" },
            h("div", { class: `result-word ${cls}`, style: { fontSize: "clamp(56px, 10vw, 130px)" } }, word),
            h("div", { class: "label" }, `MOCK CONTEST · ${R.dayWord(x.day).toUpperCase()} · SOLVED ${solved}/${total} · ${fmtClock(used)} OF ${fmtClock(x.ms / 1000)}${x.reason === "ended" ? " · ENDED EARLY" : ""}`),
          ),
        );
        root.appendChild(h("div", { class: "grid grid-3 mt-l cx-board" }, x.problems.map((cp) => summaryCard(x, cp))));
        root.appendChild(
          h(
            "div",
            { class: "grid grid-2 mt cx-after" },
            upsolvePanel(x),
            OPT.ui.ratingDelta({ topic: "foundations", before: x.overall0, after: x.overall1, delta: Math.round(x.overall1) - Math.round(x.overall0) }, `OVERALL RATING · ${rated} RATED FIRST ATTEMPT${rated === 1 ? "" : "S"}${x.xp ? ` · +${x.xp} XP CONTEST BONUS` : ""}`),
          ),
        );
        root.appendChild(
          h(
            "div",
            { class: "row mt-l", style: { justifyContent: "center" } },
            pending.length ? h("button", { class: "btn btn--lg btn--amber", onclick: () => OPT.go("review", { tab: "upsolve" }) }, "UPSOLVE QUEUE") : null,
            h("button", { class: `btn btn--lg${pending.length ? " btn--ghost" : ""}`, onclick: () => showQueue() }, "RANKED"),
            h("button", { class: "btn btn--ghost btn--lg", onclick: () => OPT.go("lobby") }, "LOBBY"),
          ),
        );
      }

      /* ---------------- in match ---------------- */
      function showMatch() {
        reset();
        const m0 = S().activeMatch;
        const p = byId[m0.pid];
        if (!p) {
          OPT.store.update((s) => (s.activeMatch = null));
          return showQueue();
        }
        // a contest problem whose contest is gone (ended on another device): its result was recorded when it ended
        if (m0.contest && !(R.contest() && R.contest().id === m0.contest)) {
          OPT.store.update((s) => (s.activeMatch = null));
          return showQueue();
        }
        const isCx = !!m0.contest;
        const isUp = !!m0.upsolve;
        // a match saved before hint ladder v2 / first-attempt rating: fill in the new fields
        if (!m0.checks || !Array.isArray(m0.explain) || m0.rated == null)
          OPT.store.update((s) => {
            const a = s.activeMatch;
            a.explain = Array.isArray(a.explain) ? a.explain : [];
            a.checks = a.checks || { last: Date.now(), no: 0, early: -1, log: [] };
            if (a.rated == null) a.rated = !a.rematch && !played(a.pid);
          });
        const am = () => S().activeMatch;
        const R2 = OPT_DATA.routine;
        const clock = h("div", { class: "match-clock" }, "00:00");
        const phase = h("div", { class: "label" }, "");
        const hintBox = h("div", { class: "stack", style: { gap: "10px" } });
        const ideaBox = h("div", { class: "idea-check" });
        const edCard = h("div", { class: "card card--amber ed-card hidden" });
        const outBox = h("div", { class: "stack mt-s", style: { gap: "8px" } });
        const patCard = h("div", { class: "card card--flat pat-card" });
        const save = OPT.util.debounce(() => OPT.store.update(() => {}), 400);
        const family = famOf(p);
        /** hidden-label matches must name the pattern before hint 1 (learn mode and unmapped problems skip it) */
        const needsPick = () => !!family && !am().labelled && !am().pick;

        /* ---- 2 · MATCH: name the pattern (graded when you submit) ---- */
        function paintPattern() {
          const a = am();
          patCard.innerHTML = "";
          patCard.classList.toggle("hidden", !family);
          if (!family) return;
          if (a.labelled) {
            patCard.append(
              h("div", { class: "label label--mint" }, "2 · MATCH — LEARN MODE (LABELLED)"),
              h("div", { class: "h3 mt-s" }, family.name),
              h("p", { class: "muted pat-signal" }, `Signal: ${family.signal} Put it in your own words in the scratchpad. After ${LEARN_N} problems from a briefing, labels hide and you name the pattern yourself.`),
            );
            return;
          }
          const locked = a.hints > 0;
          const choices = R.patternChoices(p, a.patSeed || p.id);
          // a contest has no hints, so the call is optional there and stays open until you report the result
          const status = isCx ? (a.pick ? "PICKED · GRADED WHEN THE CONTEST ENDS" : "OPTIONAL · GRADED WHEN IT ENDS") : !a.pick ? "BEFORE YOUR FIRST HINT" : locked ? "LOCKED · GRADED WHEN YOU SUBMIT" : "PICKED · CHANGE IT UNTIL HINT 1";
          patCard.append(
            h("div", { class: "row row--between" }, h("div", { class: "label label--red" }, "2 · MATCH — NAME THE PATTERN"), h("span", { class: `label ${a.pick ? "label--cyan" : "label--amber"}` }, status)),
            h("p", { class: "muted pat-signal" }, isCx ? "Which pattern cracks it? Choosing it yourself is the skill contests and interviews test — the labels stay hidden until the contest ends." : "Which pattern cracks it? Choosing it yourself is the skill interviews test — the labels stay hidden until you submit."),
            h(
              "div",
              { class: "seg pat-seg", role: "radiogroup", "aria-label": "Name the pattern" },
              choices.map((f) =>
                h(
                  "button",
                  {
                    type: "button",
                    class: a.pick === f.id ? "on" : "",
                    role: "radio",
                    "aria-checked": a.pick === f.id ? "true" : "false",
                    disabled: locked && a.pick !== f.id,
                    onclick: () => {
                      if (am().hints > 0) return;
                      OPT.sfx.play("select");
                      OPT.store.update((s) => {
                        s.activeMatch.pick = f.id;
                        s.activeMatch.pickAt = Date.now();
                      });
                      paintPattern();
                      paintNext();
                    },
                  },
                  f.name,
                ),
              ),
            ),
          );
        }
        const elapsedMin = () => (Date.now() - am().startedAt) / 60000;
        const explained = (i) => ((am().explain || [])[i] || "").trim().length >= EXPLAIN_MIN;
        const studied = () => !!(am().editorial && am().editorial.stage > 0);

        /* ---- hint ladder v2 ---- */
        let nextBtn = null;
        function paintNext() {
          if (!nextBtn) return;
          const a = am();
          const i = a.hints;
          const pickFirst = i === 0 && needsPick();
          const gate = pickFirst || (i > 0 && !explained(i - 1));
          const early = a.checks && a.checks.early === i;
          const ready = early || elapsedMin() >= HINT_AT[i];
          const label = pickFirst ? "FIRST: NAME THE PATTERN (CARD 2)" : gate ? `FIRST: ONE LINE ON WHAT HINT ${i} TOLD YOU` : `UNLOCK HINT ${i + 1}${early ? " · READY (NO NEW IDEA × 2)" : ready ? "" : ` · SUGGESTED AT ${HINT_AT[i]}:00`}`;
          const cls = `btn ${!gate && ready ? "btn--cyan" : "btn--dark"} btn--block`;
          if (nextBtn.className !== cls) nextBtn.className = cls;
          if (nextBtn.textContent !== label) nextBtn.textContent = label;
          nextBtn.disabled = gate;
        }
        function takeHint() {
          const a = am();
          const i = a.hints;
          if (i >= 3 || (i > 0 && !explained(i - 1)) || (i === 0 && needsPick())) return;
          const early = a.checks && a.checks.early === i;
          if (!early && elapsedMin() < HINT_AT[i] && !confirm(`Suggested after ${HINT_AT[i]} min of struggle — struggling first makes the hint stick. Take it anyway?`)) return;
          OPT.sfx.play("select");
          OPT.store.update((s) => {
            s.activeMatch.hints = i + 1;
            if (s.activeMatch.checks.early === i) s.activeMatch.checks.early = -1;
          });
          paintHints();
          paintCap();
          paintPattern(); // the pick locks once a hint is out
          const inp = hintBox.querySelectorAll(".hint-ex")[i];
          if (inp) setTimeout(() => inp.focus({ preventScroll: true }), 30);
        }
        function hintCard(i) {
          const a = am();
          const own = i === 0 && a.ownHint;
          const ok = h("span", { class: `label label--mint ${explained(i) ? "" : "hidden"}` }, "✓ LOCKED IN");
          const inp = h("input", { class: "input hint-ex", maxlength: 180, placeholder: "One line: what did this hint tell you — which step does it complete?", value: (a.explain || [])[i] || "", "aria-label": `What hint ${i + 1} told you` });
          inp.addEventListener("input", () => {
            const s = S().activeMatch;
            s.explain = Array.isArray(s.explain) ? s.explain : [];
            s.explain[i] = inp.value;
            save();
            ok.classList.toggle("hidden", !explained(i));
            paintNext();
          });
          return h(
            "div",
            { class: "feedback feedback--info" },
            h("div", { class: "label label--cyan" }, own ? "HINT 1 · YOUR MISSING INSIGHT FROM LAST TIME" : `HINT ${i + 1}`),
            h("div", { class: "mt-s", html: inline(own ? a.ownHint : p.hints[i]) }),
            own ? h("div", { class: "muted mt-s", style: { fontSize: "14px" }, html: "Nudge: " + inline(p.hints[0]) }) : null,
            h("div", { class: "row row--between mt-s" }, h("span", { class: "label" }, "SELF-EXPLAIN · ONE LINE"), ok),
            inp,
          );
        }
        function paintHints() {
          hintBox.innerHTML = "";
          nextBtn = null;
          const used = am().hints;
          for (let i = 0; i < Math.min(used, 3); i++) hintBox.appendChild(hintCard(i));
          if (used < 3) {
            nextBtn = h("button", { class: "btn btn--dark btn--block", onclick: takeHint });
            hintBox.appendChild(nextBtn);
            paintNext();
          } else hintBox.appendChild(h("div", { class: "muted", style: { fontSize: "14px" } }, "All three hints used. Two check-ins without a new idea? Editorial mode is the next step."));
        }
        const cap = h("div", { class: "label" });
        function paintCap() {
          const used = am().hints;
          if (studied()) {
            cap.textContent = "RESULT: STUDIED · 15%";
            cap.className = "label label--amber";
            return;
          }
          cap.textContent = `MAX RESULT WITH ${used} HINT${used === 1 ? "" : "S"}: ${Math.round(HINT_CAP[used] * 100)}%`;
          cap.className = `label ${used ? "label--amber" : "label--mint"}`;
        }

        /* ---- 5-minute "new idea?" check-in (Benjamin Qi's rule: keep going while ideas come) ---- */
        let ideaState = "";
        const checkDue = () => Date.now() - am().checks.last >= CHECK_MIN * 60000;
        function paintIdea(force) {
          const due = checkDue();
          const c = am().checks;
          const key = `${due}:${c.no}`;
          if (!force && key === ideaState) return;
          if (due && !ideaState.startsWith("true")) OPT.sfx.play("tick");
          ideaState = key;
          ideaBox.innerHTML = "";
          ideaBox.className = `idea-check${due ? " is-due" : ""}`;
          if (!due) {
            ideaBox.appendChild(
              h(
                "div",
                { class: "row row--between", style: { gap: "8px" } },
                h("span", { class: "muted", style: { fontSize: "13px" } }, "Every 5 min: “new idea since the last check-in?” Two no's in a row unlock the next hint early."),
                c.no ? h("span", { class: "chip chip--amber" }, "NO × 1") : null,
              ),
            );
            return;
          }
          ideaBox.appendChild(h("div", { class: "label label--amber" }, "5-MIN CHECK-IN"));
          ideaBox.appendChild(h("div", { class: "idea-q" }, "Any new idea since the last check-in?"));
          ideaBox.appendChild(
            h(
              "div",
              { class: "row mt-s", style: { gap: "8px" } },
              h("button", { class: "btn btn--sm btn--mint", onclick: () => answerIdea(true) }, "YES — KEEP GOING"),
              h("button", { class: "btn btn--sm btn--dark", onclick: () => answerIdea(false) }, c.no ? "NO NEW IDEA (2ND)" : "NO NEW IDEA"),
            ),
          );
        }
        function answerIdea(yes) {
          let unlocked = -1;
          let editorialNext = false;
          OPT.store.update((s) => {
            const a = s.activeMatch;
            const c = a.checks;
            c.last = Date.now();
            c.log = (c.log || []).concat([{ t: c.last, idea: yes }]).slice(-24);
            if (yes) c.no = 0;
            else if (++c.no >= 2) {
              c.no = 0;
              if (a.hints < 3) unlocked = c.early = a.hints;
              else editorialNext = c.suggestEditorial = true;
            }
          });
          OPT.sfx.play(yes ? "select" : "click");
          if (unlocked >= 0) {
            OPT.ui.toast(`HINT ${unlocked + 1} READY`, "cyan", 3600, "Two check-ins without a new idea — take it, then write one line on what it told you.");
            paintNext();
          }
          if (editorialNext) {
            OPT.ui.toast("TIME FOR EDITORIAL MODE", "amber", 3600, "Read only until you're unstuck, then close it and re-type it yourself.");
            paintOutcomes();
          }
          paintIdea(true);
        }

        /* ---- editorial mode: staged reveal → re-type (paste off) → accepted → missing insight ---- */
        const STAGES = [
          { name: "THE IDEA", body: () => h("div", null, h("div", { class: "h3" }, p.pattern), h("div", { class: "mt-s", html: inline(p.insight) })) },
          { name: "THE KEY STEP", body: () => h("div", { html: inline(p.hints[1]) }) },
          { name: "THE SKELETON", body: () => h("div", { html: inline(p.hints[2]) }) },
          {
            name: "FULL WALKTHROUGH",
            body: () =>
              h(
                "div",
                { class: "stack", style: { gap: "8px" } },
                h("div", { class: "muted", style: { fontSize: "14px" } }, "The ladder stops at the skeleton. For the full write-up read LeetCode's editorial or a community solution — only until you're unstuck."),
                h("div", { class: "row" }, h("a", { class: "btn btn--sm btn--dark", href: `${OPT.util.lcUrl(p.slug)}editorial/`, target: "_blank", rel: "noopener" }, "EDITORIAL ↗"), h("a", { class: "btn btn--sm btn--dark", href: `${OPT.util.lcUrl(p.slug)}solutions/`, target: "_blank", rel: "noopener" }, "SOLUTIONS ↗")),
              ),
          },
        ];
        const ed = () => am().editorial;
        function openEditorial() {
          OPT.sfx.play("click");
          if (!ed()) OPT.store.update((s) => (s.activeMatch.editorial = { stage: 0, typing: false, code: "", keys: 0, accepted: false, insight: "" }));
          paintEditorial();
          paintOutcomes();
          edCard.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        function closeEditorial() {
          OPT.sfx.play("click");
          OPT.store.update((s) => (s.activeMatch.editorial = null));
          paintEditorial();
          paintOutcomes();
        }
        function reveal(i) {
          OPT.sfx.play("whoosh");
          OPT.store.update((s) => {
            const e = s.activeMatch.editorial;
            e.stage = Math.max(e.stage, i + 1);
            e.typing = false; // after any reveal the editor starts blank again
            e.code = "";
            e.keys = 0;
            e.accepted = false;
          });
          paintEditorial();
          paintOutcomes();
          paintCap();
        }
        function stageGate(i) {
          const box = h("div", { class: "ed-gate" });
          const closed = () => {
            box.replaceChildren(h("button", { class: "btn btn--dark btn--block", onclick: ask }, `STAGE ${i + 1} · ${STAGES[i].name} — REVEAL…`));
          };
          function ask() {
            OPT.sfx.play("click");
            box.replaceChildren(
              h("div", { class: "idea-q" }, i === 0 ? "Reading the solution makes this match STUDIED (15%). One more idea first?" : "Try again with what you have first?"),
              h(
                "div",
                { class: "row mt-s", style: { gap: "8px" } },
                h(
                  "button",
                  {
                    class: "btn btn--sm btn--mint",
                    onclick: () => {
                      OPT.sfx.play("select");
                      closed();
                    },
                  },
                  "I'LL TRY AGAIN",
                ),
                h("button", { class: "btn btn--sm btn--amber", onclick: () => reveal(i) }, `SHOW STAGE ${i + 1}`),
              ),
            );
          }
          closed();
          return box;
        }
        function paintEditorial() {
          const e = ed();
          edCard.innerHTML = "";
          edCard.classList.toggle("hidden", !e);
          if (!e) return;
          edCard.appendChild(h("div", { class: "row row--between" }, h("div", { class: "label label--amber" }, isUp ? "EDITORIAL MODE · UPSOLVE" : "EDITORIAL MODE"), h("span", { class: "chip chip--amber" }, e.stage ? "RESULT: STUDIED" : "NOTHING REVEALED YET")));
          edCard.appendChild(h("p", { class: "muted", style: { margin: "6px 0 0", fontSize: "14px" } }, isUp ? "You missed this one in the mock contest. Read only until you're unstuck → close it → re-type the solution from a blank editor (paste is off) → get it accepted on LeetCode → write the one thing you didn't see. Then it joins the rematch ladder." : "Read only until you're unstuck → close it → re-type the solution from a blank editor (paste is off) → get it accepted on LeetCode → write the one thing you didn't see."));
          if (!e.typing) {
            const list = h("div", { class: "stack mt", style: { gap: "8px" } });
            STAGES.forEach((stg, i) => {
              if (i < e.stage) list.appendChild(h("div", { class: "ed-stage" }, h("div", { class: "label" }, `STAGE ${i + 1} · ${stg.name}`), h("div", { class: "mt-s" }, stg.body())));
              else if (i === e.stage) list.appendChild(stageGate(i));
            });
            edCard.appendChild(list);
            edCard.appendChild(
              e.stage
                ? h(
                    "div",
                    { class: "row mt" },
                    h(
                      "button",
                      {
                        class: "btn btn--amber",
                        onclick: () => {
                          OPT.sfx.play("lock");
                          OPT.store.update((s) => (s.activeMatch.editorial.typing = true));
                          paintEditorial();
                          const ta = edCard.querySelector(".ed-code");
                          if (ta) ta.focus({ preventScroll: true });
                        },
                      },
                      "I'M UNSTUCK · CLOSE IT & RE-TYPE",
                    ),
                  )
                : h("div", { class: "row mt" }, h("button", { class: "btn btn--ghost btn--sm", onclick: closeEditorial }, isUp ? "CLOSE · TRY IT COLD FIRST" : "CLOSE · KEEP TRYING")),
            );
            return;
          }
          paintTyping(e);
        }
        function paintTyping(e) {
          const ta = h("textarea", { class: "textarea ed-code", spellcheck: "false", autocomplete: "off", autocapitalize: "off", wrap: "off", rows: 12, placeholder: "class Solution:\n    def …", "aria-label": "Re-type the solution from memory" });
          ta.value = e.code || "";
          ta.readOnly = !!e.accepted;
          const counter = h("span", { class: "label" });
          const accept = h("button", { class: "btn btn--mint" }, "ACCEPTED ON LEETCODE ✓");
          const lines = () => (ed().code || "").split("\n").filter((l) => l.trim()).length;
          const typedEnough = () => ed().keys >= Math.max(40, (ed().code || "").replace(/\s/g, "").length * 0.6);
          const upd = () => {
            const n = lines();
            accept.disabled = !(n >= 3 && typedEnough());
            counter.textContent = `${n} LINE${n === 1 ? "" : "S"} · ${ed().keys} KEYS TYPED`;
          };
          const block = (ev) => {
            ev.preventDefault();
            OPT.sfx.play("wrong");
            OPT.ui.toast("PASTE IS OFF", "amber", 2400, "Type it from memory — that rep is what makes it stick.");
          };
          const record = () => {
            const s = S().activeMatch.editorial;
            s.code = ta.value;
            save();
            upd();
          };
          ta.addEventListener("paste", block);
          ta.addEventListener("drop", block);
          ta.addEventListener("beforeinput", (ev) => /^insertFrom(Paste|Drop|Yank)/.test(ev.inputType || "") && block(ev));
          ta.addEventListener("keydown", (ev) => {
            if (ev.key !== "Tab" || ta.readOnly) return;
            ev.preventDefault();
            ta.setRangeText("    ", ta.selectionStart, ta.selectionEnd, "end");
            S().activeMatch.editorial.keys += 1;
            record();
          });
          ta.addEventListener("input", (ev) => {
            if (/^insert/.test(ev.inputType || "")) S().activeMatch.editorial.keys += ev.data ? ev.data.length : 1;
            record();
          });
          accept.addEventListener("click", () => {
            if (accept.disabled) return;
            OPT.sfx.play("correct");
            OPT.store.update((s) => (s.activeMatch.editorial.accepted = true));
            paintEditorial();
          });
          edCard.appendChild(h("div", { class: "row row--between mt" }, h("div", { class: "label label--red" }, "RE-TYPE IT · SOLUTION HIDDEN · PASTE OFF"), counter));
          edCard.appendChild(ta);
          if (!e.accepted) {
            edCard.appendChild(
              h(
                "div",
                { class: "row mt-s", style: { gap: "8px" } },
                h("button", { class: "btn btn--sm btn--dark", onclick: () => OPT.ui.copyText(ed().code || "", "YOUR CODE", "Paste it into LeetCode and submit.") }, "COPY MY CODE"),
                h("a", { class: "btn btn--sm", href: OPT.util.lcUrl(p.slug), target: "_blank", rel: "noopener" }, "SUBMIT ON LEETCODE ↗"),
                h(
                  "button",
                  {
                    class: "btn btn--sm btn--ghost",
                    onclick: () => {
                      if (!confirm("Peek again? Your typed code is cleared — after any reveal you re-type from scratch.")) return;
                      OPT.store.update((s) => Object.assign(s.activeMatch.editorial, { typing: false, code: "", keys: 0 }));
                      paintEditorial();
                    },
                  },
                  "PEEK AGAIN (CLEARS CODE)",
                ),
              ),
            );
            edCard.appendChild(h("div", { class: "row mt-s" }, accept, h("span", { class: "muted", style: { fontSize: "13px" } }, "Unlocks once you've typed it (3+ lines).")));
            upd();
            return;
          }
          upd();
          const ins = h("input", { class: "input", maxlength: 220, placeholder: "…the one idea that would have cracked it", value: e.insight || "", "aria-label": "Missing insight" });
          const fin = h("button", { class: "btn btn--amber btn--lg", onclick: () => !fin.disabled && finish(OUTCOMES[2]) }, "FINISH · STUDIED");
          const gate = () => (fin.disabled = cleanInsight(ins.value).length < INSIGHT_MIN);
          ins.addEventListener("input", () => {
            S().activeMatch.editorial.insight = ins.value;
            save();
            gate();
          });
          edCard.appendChild(
            h(
              "div",
              { class: "feedback feedback--good mt" },
              h("div", { class: "label label--mint" }, "ACCEPTED · RE-TYPED FROM MEMORY"),
              h("div", { class: "idea-q mt-s" }, "MISSING INSIGHT — I didn't see that…"),
              ins,
              h("div", { class: "muted mt-s", style: { fontSize: "13px" } }, "Required. It becomes a flashcard and hint 1 of tomorrow's rematch."),
              h("div", { class: "row mt-s" }, fin),
            ),
          );
          gate();
        }

        /* ---- report result ---- */
        function paintOutcomes() {
          outBox.innerHTML = "";
          if (isCx) {
            // a contest problem: the usual result buttons, minus editorial mode (that's what the upsolve is for)
            OUTCOMES.slice(0, 2).forEach((o) => outBox.appendChild(h("button", { class: `btn btn--${o.kind} btn--block outcome-btn`, onclick: () => finish(o) }, h("span", null, o.label), h("span", { class: "outcome-desc" }, o.desc))));
            outBox.appendChild(h("button", { class: "btn btn--dark btn--block outcome-btn", onclick: confirmForfeit }, h("span", null, OUTCOMES[3].label), h("span", { class: "outcome-desc" }, "Give up on it: a rated loss now, and it can't be reopened")));
            return;
          }
          const locked = studied();
          OUTCOMES.slice(0, 2).forEach((o) =>
            outBox.appendChild(h("button", { class: `btn btn--${o.kind} btn--block outcome-btn`, disabled: locked, onclick: () => !locked && finish(o) }, h("span", null, o.label), h("span", { class: "outcome-desc" }, locked ? "Off — you opened the editorial" : o.desc))),
          );
          const nudge = am().checks && am().checks.suggestEditorial && !ed();
          outBox.appendChild(h("button", { class: `btn btn--amber btn--block outcome-btn${nudge ? " pulse" : ""}`, onclick: openEditorial }, h("span", null, ed() ? "EDITORIAL MODE ↑" : "STUCK? EDITORIAL MODE"), h("span", { class: "outcome-desc" }, "Staged reveal → re-type it → missing insight")));
          outBox.appendChild(h("button", { class: "btn btn--dark btn--block outcome-btn", onclick: () => finish(OUTCOMES[3]) }, h("span", null, OUTCOMES[3].label), h("span", { class: "outcome-desc" }, OUTCOMES[3].desc)));
        }

        // protocol step 1: constraints → complexity budget, before any idea
        const budget = h("input", { class: "input", placeholder: "e.g. n ≤ 10⁵, 1 s → O(n log n)", value: m0.budget || "", "aria-label": "Complexity budget from the constraints" });
        budget.addEventListener("input", () => {
          S().activeMatch.budget = budget.value;
          save();
        });
        const contract = h("input", { class: "input", placeholder: "Promise / DP state / greedy choice — in ONE sentence", value: m0.contract || "" });
        contract.addEventListener("input", () => {
          S().activeMatch.contract = contract.value;
          save();
        });
        const notes = h("textarea", { class: "textarea", placeholder: "Scratchpad: your hand-worked example, brute force idea, edge cases…" });
        notes.value = m0.notes || "";
        notes.addEventListener("input", () => {
          S().activeMatch.notes = notes.value;
          save();
        });

        const protocol = h(
          "div",
          { class: "stack", style: { gap: "6px" } },
          R2.protocol.map((s) => {
            const on = !!(m0.protocol && m0.protocol[s.step]);
            const box = h("span", { class: `check ${on ? "on" : ""}` }, on ? "✓" : "");
            return h(
              "button",
              {
                class: "proto-step",
                title: s.text,
                onclick: () => {
                  OPT.store.update((st2) => {
                    st2.activeMatch.protocol = st2.activeMatch.protocol || {};
                    st2.activeMatch.protocol[s.step] = !st2.activeMatch.protocol[s.step];
                  });
                  const now = S().activeMatch.protocol[s.step];
                  box.classList.toggle("on", now);
                  box.textContent = now ? "✓" : "";
                  OPT.sfx.play("click");
                },
              },
              box,
              h("span", { class: "h3", style: { fontSize: "16px" } }, s.step),
              h("span", { class: "muted", style: { fontSize: "13px", textAlign: "left" } }, s.text),
            );
          }),
        );

        const a0 = am();
        root.appendChild(
          h(
            "div",
            { class: "match-top" },
            h("div", null, h("div", { class: "label label--red" }, isCx ? `MOCK CONTEST · ${slotOf(a0.slot).letter} · ${slotOf(a0.slot).name} · ${a0.rated ? "RATED" : "UNRATED"}` : isUp ? "UPSOLVE · UNRATED · EDITORIAL MODE" : a0.siblingOf ? `SIBLING OF #${a0.siblingOf} · UNRATED · ON THE CLOCK` : a0.rematch ? "REMATCH · UNRATED · ON THE CLOCK" : a0.rated ? "RANKED · RATED · ON THE CLOCK" : "PRACTICE · UNRATED · ON THE CLOCK"), h("div", { class: "h2" }, `#${p.id} ${p.title.toUpperCase()}`)),
            h("div", { style: { textAlign: "right" } }, clock, phase),
          ),
        );
        /* a contest problem's side: the rules, the A/B/C strip and the way back to the board (no hints, no coach) */
        function backToBoard() {
          OPT.sfx.play("click");
          R.parkContestProblem();
          showBoard();
        }
        function confirmForfeit() {
          OPT.sfx.play("click");
          OPT.ui.modal({
            kicker: "FORFEIT",
            title: `GIVE UP ON ${slotOf(am().slot).letter}?`,
            body: h("p", { class: "muted", style: { margin: 0 } }, "It's a rated loss now and can't be reopened. Going back to the board keeps it open instead: an unsolved problem only counts as a loss when the contest ends."),
            actions: [
              { label: "BACK TO IT", kind: "ghost" },
              { label: "FORFEIT", kind: "dark", onClick: () => am() && am().contest && finish(OUTCOMES[3]) },
            ],
          });
        }
        function contestSide() {
          const c = R.contest();
          const solved = c.problems.filter(isSolved).length;
          return h(
            "div",
            { class: "card card--flat cx-side" },
            h("div", { class: "row row--between" }, h("div", { class: "label label--red" }, "CONTEST RULES"), h("span", { class: "label" }, `SOLVED ${solved}/${c.problems.length}`)),
            h("p", { class: "muted cx-note" }, "No hints, editorial or coach prompts while the clock runs: the misses nearest your rating get the full editorial treatment in their upsolve."),
            h(
              "div",
              { class: "row cx-chips" },
              c.problems.map((cp) => {
                const L = slotOf(cp.slot).letter;
                const here = cp.pid === p.id;
                const kind = isSolved(cp) ? "chip--mint" : cp.result ? "chip--red" : here || cp.opened ? "chip--amber" : "";
                return h("span", { class: `chip ${kind}` }, `${L} · ${isSolved(cp) ? "SOLVED" : cp.result ? "LOST" : here ? "ON IT" : cp.opened ? "OPENED" : "NOT OPENED"}`);
              }),
            ),
            h("div", { class: "cx-act" }, h("button", { class: "btn btn--ghost btn--block", onclick: backToBoard }, "← BOARD · SWITCH PROBLEM")),
            h("p", { class: "muted cx-note" }, "On the board this problem's own clock pauses. The contest clock never does."),
          );
        }
        root.appendChild(
          h(
            "div",
            { class: "match-grid mt" },
            h(
              "div",
              { class: "stack" },
              h(
                "div",
                { class: "card card--accent" },
                h("p", { class: "lead", style: { marginTop: 0 } }, p.hook),
                h("div", { class: "row" }, h("a", { class: "btn btn--lg", href: OPT.util.lcUrl(p.slug), target: "_blank", rel: "noopener" }, "OPEN ON LEETCODE ↗"), h("span", { class: `chip diff-${p.difficulty}` }, p.difficulty), h("span", { class: "chip" }, `${p.rating}`)),
              ),
              edCard,
              h("div", { class: "card card--flat" }, h("div", { class: "row row--between" }, h("div", { class: "label label--red" }, "1 · CONSTRAINTS → BUDGET"), h("a", { class: "label label--cyan link-tap", href: "#/drills?mode=constraint" }, "PRACTISE IT →")), budget, h("div", { class: "label label--cyan mt" }, "THE CONTRACT"), contract, h("div", { class: "label mt" }, "SCRATCHPAD"), notes),
              patCard,
              h("div", { class: "card card--flat" }, h("div", { class: "label" }, "PROTOCOL — TICK AS YOU GO"), protocol),
            ),
            isCx
              ? h("div", { class: "stack" }, contestSide(), h("div", { class: "card card--flat" }, h("div", { class: "label" }, "REPORT RESULT"), outBox))
              : h(
                  "div",
                  { class: "stack" },
                  h("div", { class: "card card--flat" }, h("div", { class: "row row--between" }, h("div", { class: "label" }, "HINT LADDER"), cap), h("div", { class: "mt-s" }, ideaBox, hintBox)),
                  h("div", { class: "card card--flat" }, h("div", { class: "label" }, "ASK YOUR COACH (CLAUDE) · TUTOR MODE"), h("p", { class: "muted", style: { fontSize: "14px" } }, "Copies a ready-made prompt: hints and questions only, never code — unguarded answers feel like progress but cost you the unaided solve. Code review unlocks after the match."), coachRow(p, a0, "live")),
                  h("div", { class: "card card--flat" }, h("div", { class: "label" }, "REPORT RESULT"), outBox),
                ),
          ),
        );
        if (!isCx) {
          paintHints();
          paintCap();
          paintIdea(true);
        }
        paintPattern();
        paintEditorial();
        paintOutcomes();
        const tickClock = () => {
          const a = am();
          if (!a) return;
          if (isCx) {
            // the contest clock counts down; this problem's own time shows underneath
            if (!cxTick(clock)) return;
            phase.textContent = `LEFT ON THE CLOCK · ${fmtClock((Date.now() - a.startedAt) / 1000)} ON ${slotOf(a.slot).letter}`;
            return;
          }
          const sec = (Date.now() - a.startedAt) / 1000;
          clock.textContent = fmtClock(sec);
          const mins = sec / 60;
          phase.textContent = mins < 1 ? "CONSTRAINTS → COMPLEXITY BUDGET" : mins < 5 ? "UNDERSTAND · SMALL CASES · BRUTE FORCE" : mins < 12 ? "MATCH THE PATTERN · PLAN" : mins < 30 ? "IMPLEMENT · THEN TEST" : "CONSIDER A HINT — OR FINISH STRONG";
          clock.classList.toggle("late", mins >= HINT_AT[0]);
          paintNext();
          paintIdea();
        };
        tickClock();
        timer = setInterval(tickClock, 1000);

        function finish(o) {
          const a = am();
          if (!a) return;
          clearInterval(timer);
          if (isCx) return finishContest(o, a);
          const seconds = Math.round((Date.now() - a.startedAt) / 1000);
          const r = recordMatch(p, a, o, seconds);
          OPT.sfx.play(r.score >= 0.5 ? "correct" : "wrong");
          showResult(p, o, r.score, r.res, r.xp, r.srs, a, seconds, r.insight, r.lad);
          if (r.recal) recalToast(r.recal);
        }
        /** a contest problem reported: back to the board (the details wait for the summary), or the summary if it was the last */
        function finishContest(o, a) {
          const out = R.reportContestProblem(o);
          if (!out) return showBoard();
          const won = o.id === "clean" || o.id === "win";
          const L = slotOf(a.slot).letter;
          OPT.sfx.play(won ? "correct" : "wrong");
          OPT.ui.toast(won ? `${L} · ACCEPTED · ${deltaTxt({ rated: !!out.r.res, delta: out.r.res ? out.r.res.delta : 0 })}` : `${L} · FORFEIT · ${deltaTxt({ rated: !!out.r.res, delta: out.r.res ? out.r.res.delta : 0 })}`, won ? "mint" : "red", 2800, won ? "On to the next one — the clock is still running." : "Logged as a loss. Its rematch is scheduled.");
          if (out.r.recal) recalToast(out.r.recal);
          if (R.contestDone(R.contest())) return endAndSummarize("done");
          showBoard();
        }
      }

      /* ---------------- result ---------------- */
      function unratedCard(p, am) {
        const r = OPT.player.rating(p.topic);
        return h(
          "div",
          { class: "card card--flat", style: { borderTop: "3px solid var(--cyan)" } },
          h("div", { class: "label" }, `${OPT.topic(p.topic).name.toUpperCase()} RATING`),
          h("div", { class: "row", style: { gap: "18px", marginTop: "6px" } }, OPT.ui.emblem(r, 64), h("div", null, h("div", { class: "display cyan", style: { fontSize: "40px" } }, "UNRATED"), h("div", { class: "label" }, `${r} · UNCHANGED`))),
          h("p", { class: "muted", style: { margin: "8px 0 0", fontSize: "14px" } }, am.upsolve ? "Upsolves are unrated: the contest already rated your first attempt. This one sets your next rematch." : am.rematch ? "Rematches test memory, not skill, so they don't move your rating — they set your next review." : "You've played this one before. Only first attempts are rated."),
        );
      }
      /** what this review did to the ladder, in one line */
      function stepNote(step, L, lad) {
        const more = L.of - L.rungs;
        const toGo = more === 1 ? "One more clean rematch on a later day retires it." : `${more} more clean rematches on later days retire it.`;
        const slowNote = lad && lad.slow ? `Clean, but slower than 1.5 × the ${OPT.srs.TARGET_MIN[lad.difficulty] || 35}-minute target for ${lad.difficulty || "Medium"}, so FSRS counts it as Hard` : "";
        const notes = {
          first: slowNote ? `${slowNote} and brings it back sooner. ${L.of} clean rematches (no hints), each on its own day, retire it.` : `${L.of} clean rematches (no hints), each on its own day, retire it.`,
          miss: `It comes back soon. ${L.of} clean rematches (no hints), each on its own day, retire it.`,
          reset: `A miss restarts the ladder: ${L.of} new clean rematches on different days retire it.`,
          unretire: "A miss on a retired problem puts it back on the ladder.",
          assisted: slowNote ? `${slowNote}, and the ladder holds. ${toGo}` : `A pass, but not a clean one (a hint, or 3+ wrong submissions), so the ladder holds. ${toGo}`,
          early: `It wasn't due yet, so FSRS logged it but the ladder didn't move: only spaced rematches climb. ${toGo}`,
          kept: `Back on the ladder: it stays in the queue until ${L.of} new clean rematches on different days.`,
        };
        return notes[step] || toGo;
      }
      /** REMATCH SCHEDULED, with the ladder: a rung, a reset — or RETIRED (with KEEP IT IN ROTATION) */
      function ladderCard(srs, lad) {
        const box = h("div", { class: "card card--flat rl-res" });
        const paint = () => {
          const L = OPT.srs.ladder(lad.id);
          const card = OPT.srs.get(lad.id) || srs;
          box.innerHTML = "";
          box.style.borderTop = `3px solid ${L.retired ? "var(--mint)" : "var(--cyan)"}`;
          if (lad.of) box.appendChild(h("div", { class: "label label--cyan" }, `SIBLING · COUNTED AS #${lad.of.id}'S REMATCH`));
          if (lad.upsolve) box.appendChild(h("div", { class: "label label--amber" }, "UPSOLVED · NOW ON THE REMATCH LADDER"));
          if (L.retired) {
            box.append(
              h("div", { class: "label label--mint" }, "RETIRED · OUT OF THE QUEUE"),
              h("div", { class: "display mint rl-big" }, "RETIRED"),
              R.ladderPips(lad.id),
              h("p", { class: "muted rl-note" }, lad.step === "retire" ? "3 clean solves on different days — this one's in long-term memory." : "Still retired: this solve was logged, and it stays out of the queue."),
              h(
                "div",
                { class: "rl-keep" },
                h(
                  "button",
                  {
                    class: "btn btn--sm btn--ghost",
                    onclick: () =>
                      R.confirmUnretire(lad.id, () => {
                        lad.step = "kept";
                        paint();
                      }),
                  },
                  "KEEP IT IN ROTATION",
                ),
              ),
            );
            return;
          }
          // research B §2.1.4: Easy needs a clean solve within 0.6 × the target time AND the learner's say-so
          const easyIn = lad.easy && !lad.felt ? OPT.srs.easyPreview(lad.id) : null;
          const parts = [
            h("div", { class: "label" }, "REMATCH SCHEDULED"),
            h("div", { class: "display cyan rl-big" }, `${card.interval}D`),
            h("div", { class: "label" }, `ON ${card.due}`),
            R.ladderPips(lad.id),
            h("p", { class: "muted rl-note" }, stepNote(lad.step, L, lad)),
            lad.felt ? h("p", { class: "muted rl-note" }, "Marked easy: FSRS spaced the next rematch out further.") : null,
            easyIn && easyIn > card.interval
              ? h(
                  "div",
                  { class: "rl-keep" },
                  h(
                    "button",
                    {
                      class: "btn btn--sm btn--ghost",
                      title: "Solved clean in well under the target time. Only if it really felt easy: it comes back later.",
                      onclick: () => {
                        if (!OPT.srs.feltEasy(lad.id)) return;
                        OPT.sfx.play("select");
                        lad.felt = true;
                        paint();
                      },
                    },
                    `FELT EASY → ${easyIn}D`,
                  ),
                )
              : null,
          ];
          box.append(...parts.filter(Boolean)); // append() would print a null as the text "null"
        };
        paint();
        return box;
      }
      function showResult(p, o, score, res, xp, srs, am, seconds, insight, lad) {
        root.innerHTML = "";
        const accepted = o.id === "clean" || o.id === "win";
        const word = accepted ? (am.hints ? "ASSISTED WIN" : "VICTORY") : o.id === "solution" ? "STUDIED" : "DEFEAT";
        const wordCls = accepted && !am.hints ? "win" : accepted || o.id === "solution" ? "mid" : "loss";
        if (accepted) setTimeout(() => OPT.ui.burst(innerWidth / 2, 220), 300);
        if (lad && lad.step === "retire") setTimeout(() => OPT.sfx.play("rankup"), 650);
        // the MATCH-step call, graded now that the labels are back
        const fam = famOf(p);
        const said = am.pick && famById[am.pick];
        const verdict = !fam
          ? null
          : am.labelled
            ? h("div", { class: "pat-verdict" }, h("span", { class: "label label--mint" }, "LEARN MODE"), h("span", null, ` ${fam.name}`))
            : said && said.id === fam.id
              ? h("div", { class: "pat-verdict is-ok" }, h("span", { class: "label label--mint" }, "✓ YOU NAMED IT"), h("span", null, ` ${fam.name}`))
              : h(
                  "div",
                  { class: "pat-verdict is-miss" },
                  h("span", { class: "label label--red" }, said ? "✗ PATTERN CALL" : "NO PATTERN CALL"),
                  h("span", null, said ? ` You said ${said.name} — it's ${fam.name}.` : ` It's ${fam.name}.`),
                  h("div", { class: "muted pat-signal" }, `The signal: ${fam.signal}`),
                );
        const note = h("textarea", { class: "textarea", style: { minHeight: "90px" } });
        note.value = (S().notes[p.id] && S().notes[p.id].text) || `Constraints → budget: ${am.budget || ""}\nSignal: \nPattern: ${p.pattern}\nKey step: ${insight ? `\nMissing insight: I didn't see that ${insight}` : ""}`;
        const explains = (am.explain || []).filter((x) => x && x.trim());
        root.appendChild(
          h(
            "div",
            { class: "result-banner fade-up" },
            h("div", { class: `result-word ${wordCls}`, style: word.length > 8 ? { fontSize: "clamp(56px, 10vw, 130px)" } : null }, word),
            h("div", { class: "label" }, `#${p.id} ${p.title.toUpperCase()} · ${o.label} · ${fmtClock(seconds)} · ${am.hints} HINT${am.hints === 1 ? "" : "S"} · ${res ? "RATED" : "UNRATED"}${am.upsolve ? " · UPSOLVE" : ""}`),
          ),
        );
        root.appendChild(
          h(
            "div",
            { class: "grid grid-3 mt-l" },
            res ? OPT.ui.ratingDelta(res, `${OPT.topic(p.topic).name.toUpperCase()} RATING · FIRST ATTEMPT · K ${res.k}`) : unratedCard(p, am),
            h("div", { class: "card card--flat", style: { borderTop: "3px solid var(--amber)" } }, h("div", { class: "label" }, "EXPERIENCE"), h("div", { class: "display amber", style: { fontSize: "56px" } }, `+${xp}`), h("div", { class: "label" }, `LEVEL ${OPT.player.levelInfo().level}`)),
            lad ? ladderCard(srs, lad) : h("div", { class: "card card--flat", style: { borderTop: "3px solid var(--cyan)" } }, h("div", { class: "label" }, "REMATCH SCHEDULED"), h("div", { class: "display cyan", style: { fontSize: "56px" } }, `${srs.interval}D`), h("div", { class: "label" }, `ON ${srs.due}`)),
          ),
        );
        // the optional missing-insight line for a hard result that didn't go through editorial mode
        let insightBox = null;
        if (insight) {
          insightBox = h("div", { class: "feedback feedback--good" }, h("div", { class: "label label--mint" }, "MISSING INSIGHT → FLASHCARD + REMATCH HINT 1"), h("div", { class: "mt-s" }, `I didn't see that ${insight}`));
        } else if (!accepted || am.hints) {
          const ins = h("input", { class: "input", maxlength: 220, placeholder: "I didn't see that …", value: "", "aria-label": "Missing insight" });
          const saveBtn = h(
            "button",
            {
              class: "btn btn--sm btn--cyan",
              onclick: () => {
                if (!R.saveInsight(p, ins.value)) {
                  OPT.sfx.play("wrong");
                  return OPT.ui.toast("ONE SHORT LINE, PLEASE", "amber", 2400, "What would have cracked it?");
                }
                OPT.sfx.play("lock");
                OPT.ui.toast("INSIGHT SAVED", "cyan", 3000, "It's a flashcard now, and hint 1 of your rematch.");
                insightBox.replaceChildren(h("div", { class: "label label--mint" }, "MISSING INSIGHT → FLASHCARD + REMATCH HINT 1"), h("div", { class: "mt-s" }, R.insightText(p.id)));
                insightBox.className = "feedback feedback--good";
              },
            },
            "SAVE INSIGHT",
          );
          insightBox = h("div", { class: "feedback feedback--info" }, h("div", { class: "label label--cyan" }, "MISSING INSIGHT (OPTIONAL)"), h("div", { class: "muted mt-s", style: { fontSize: "14px" } }, "One line: what didn't you see? It becomes a flashcard and hint 1 of the rematch."), h("div", { class: "row mt-s", style: { flexWrap: "nowrap", gap: "8px" } }, ins, saveBtn));
        }
        root.appendChild(
          h(
            "div",
            { class: "grid grid-2 mt" },
            h(
              "div",
              { class: "card card--accent" },
              verdict,
              h("div", { class: `label label--red${verdict ? " mt" : ""}` }, "KEY INSIGHT"),
              h("div", { class: "h3 mt-s" }, p.pattern),
              h("p", null, p.insight),
              h("div", { class: "label mt" }, "FULL HINT LADDER"),
              p.hints.map((t, i) => h("div", { class: "muted mt-s", style: { fontSize: "15px" }, html: `<b>${i + 1}.</b> ${inline(t)}` })),
              explains.length ? h("div", { class: "label mt" }, "WHAT YOUR HINTS TOLD YOU") : null,
              explains.map((t, i) => h("div", { class: "mt-s", style: { fontSize: "15px" } }, `${i + 1}. ${t}`)),
            ),
            h(
              "div",
              { class: "card card--flat stack" },
              insightBox,
              h("div", { class: "label label--cyan" }, "PATTERN NOTE (SELF-EXPLANATION)"),
              note,
              h(
                "div",
                { class: "row" },
                h(
                  "button",
                  {
                    class: "btn btn--sm btn--cyan",
                    onclick: () => {
                      OPT.store.update((s) => (s.notes[p.id] = { text: note.value, t: Date.now(), pattern: p.pattern, topic: p.topic }));
                      OPT.player.log("notes");
                      OPT.player.addXP(10, "note");
                      OPT.ui.toast("NOTE SAVED TO YOUR PLAYBOOK", "cyan");
                    },
                  },
                  "SAVE NOTE",
                ),
              ),
              h("div", { class: "divider" }),
              h("div", { class: "label" }, accepted ? "LOCK IT IN — TEACH IT BACK" : "BEFORE THE REMATCH"),
              h("p", { class: "muted", style: { margin: 0, fontSize: "14px" } }, accepted ? "Explaining a solution out loud is one of the best ways to keep it." : "It comes back as a rematch — re-solve it cold from a blank editor. Now that the match is over, a full code review is fine."),
              coachRow(p, am, "after"),
            ),
          ),
        );
        root.appendChild(
          h(
            "div",
            { class: "row mt-l", style: { justifyContent: "center" } },
            h("button", { class: "btn btn--lg", onclick: () => showQueue() }, "NEXT MATCH"),
            h("button", { class: "btn btn--ghost btn--lg", onclick: () => OPT.go("lobby") }, "LOBBY"),
          ),
        );
      }

      function historyTable(rows) {
        return h(
          "div",
          { class: "card card--flat", style: { overflowX: "auto" } },
          h(
            "table",
            { class: "table" },
            h("thead", null, h("tr", null, ["WHEN", "PROBLEM", "RESULT", "HINTS", "TIME", "Δ"].map((x) => h("th", null, x)))),
            h(
              "tbody",
              null,
              rows.map((m) => {
                const p = byId[m.pid];
                return h(
                  "tr",
                  null,
                  h("td", { class: "muted" }, OPT.util.timeAgo(m.t)),
                  h(
                    "td",
                    null,
                    `#${m.pid} ${p ? p.title : ""}`,
                    m.siblingOf
                      ? h("span", { class: "chip chip--cyan", style: { marginLeft: "6px" }, title: `Played as #${m.siblingOf}'s rematch` }, `SIBLING · #${m.siblingOf}`)
                      : m.upsolve
                        ? h("span", { class: "chip chip--amber", style: { marginLeft: "6px" }, title: "A mock-contest miss, upsolved" }, "UPSOLVE")
                        : m.rematch
                          ? h("span", { class: "chip chip--cyan", style: { marginLeft: "6px" } }, "REMATCH")
                          : m.contest
                            ? h("span", { class: "chip chip--violet", style: { marginLeft: "6px" }, title: "A mock contest problem (rated first attempt)" }, "CONTEST")
                            : m.mock
                              ? h("span", { class: "chip chip--mint", style: { marginLeft: "6px" }, title: "A Mock Room interview's problem (rated first attempt)" }, "INTERVIEW")
                              : null,
                  ),
                  h("td", null, (OUTCOMES.find((o) => o.id === m.outcome) || {}).label || m.outcome),
                  h("td", null, String(m.hints)),
                  h("td", null, fmtClock(m.seconds)),
                  R.deltaCell(m),
                );
              }),
            ),
          ),
        );
      }
      R.historyTable = historyTable;
    },
  });
  /** ◆◆◇ pips for a problem card's rematch ladder (reuses .calib-pips, which depth.css already lights) */
  R.ladderPips = function (id, label) {
    const L = OPT.srs.ladder(id);
    const n = L.retired ? L.of : L.rungs;
    const pre = label ? `${label} · ` : "";
    return h(
      "div",
      { class: "rl-pips" },
      h("span", { class: "calib-pips", role: "img", "aria-label": `${L.retired ? "Retired: " : ""}${n} of ${L.of} clean rematches` }, Array.from({ length: L.of }, (_, i) => h("span", { class: i < n ? "ok" : null }))),
      h("span", { class: `label${L.retired ? " label--mint" : ""}` }, `${pre}CLEAN ${n}/${L.of}`),
    );
  };
  /** confirm, then put a retired problem back on the ladder; `done` repaints the caller */
  R.confirmUnretire = function (id, done) {
    const it = OPT.srs.get(id);
    if (!it || !it.retired) return;
    const pid = Number(id.slice(2));
    const p = byId[pid];
    const today = OPT.util.todayKey();
    const when = it.due && it.due > today ? `on ${it.due}` : "today";
    OPT.ui.modal({
      kicker: "UN-RETIRE",
      title: `#${pid} BACK ON THE LADDER?`,
      body: h("p", { class: "muted", style: { margin: 0 } }, `${p ? p.title : "This problem"} rejoins your rematch queue ${when} (its FSRS date). Retiring it again takes ${OPT.srs.LADDER.RUNGS} new clean rematches on different days.`),
      actions: [
        { label: "KEEP RETIRED", kind: "ghost" },
        {
          label: "UN-RETIRE",
          kind: "cyan",
          onClick: () => {
            OPT.srs.unretire(id);
            OPT.sfx.play("select");
            OPT.ui.toast(`#${pid} IS BACK ON THE LADDER`, "cyan", 3200, `Due ${when}.`);
            if (done) done();
          },
        },
      ],
    });
  };
  /** Δ cell for history tables: "—" for unrated matches. */
  R.deltaCell = (m) =>
    m.rated === false ? h("td", { class: "muted", title: "Unrated (rematch / replay)" }, "—") : h("td", { class: m.delta >= 0 ? "delta-up" : "delta-down", style: { fontSize: "18px" } }, (m.delta >= 0 ? "+" : "") + m.delta);
  R.OUTCOMES = OUTCOMES;
})();
