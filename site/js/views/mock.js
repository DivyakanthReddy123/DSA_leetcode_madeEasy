/* MOCK ROOM — research roadmap #16 (docs/DSA_LEARNING_RESEARCH.md: principle 10, the weekly protocol, row 16).
   Interview results are noisy (only ~1 in 4 people performed consistently in interviewing.io's data), so the research
   says: several think-aloud mock interviews with feedback, one every 1–2 weeks from ~60 % of Season 2, at least 5
   before real interviews. One unplayed problem whose pattern stays hidden, on a 45-minute clock that survives reloads;
   a think-aloud log and a code box; Claude plays the interviewer through copy-paste prompts (there is no API: nothing
   leaves the PC except what you paste); a 4-axis rubric, scored by you first and then by Claude. The problem is a rated
   first attempt through Ranked's shared recordMatch (OPT.ranked.recordMock) and a miss becomes an upsolve (roadmap #14).
   State: state.mocks = {active, log} (core.js normalize). Everything above the view is DOM-free, so
   tools/check_mock.js can drive it headless. */
(function () {
  "use strict";
  const { h, fmtClock } = OPT.util;
  const S = () => OPT.store.state;
  const PROBLEMS = (window.OPT_DATA && OPT_DATA.problems) || [];
  const byId = Object.fromEntries(PROBLEMS.map((p) => [p.id, p]));
  const today = () => OPT.util.todayKey();
  const r3 = (x) => Math.round(x * 1000) / 1000;

  const M = (OPT.mock = {});
  const MOCK = {
    MIN: 45,
    SEASON: "season02",
    UNLOCK: 0.6, // of Season 2's PLANNED briefings (built + upcoming), so the bar doesn't move as episodes land
    AIM: 0.55, // the pick aims at a 55 % win chance for your rating …
    BAND: [0.5, 0.6], // … inside 50–60 %
    SPREAD: 0.05, // bell-curve width: the band's edges weigh e^-1, ±0.1 out weighs e^-4
    OFF: 0.25, // an Easy or a Hard weighs a quarter of a Medium (Medium preferred)
    LEARN: 0.05, // a fresh briefing's labelled learn-mode problems stay for its blocked practice (as contests do)
    TOP: 4, // a seeded draw among the 4 best fits
    EVERY: 7, // days between interviews: the research says every 1–2 weeks
    GOAL: 5, // at least 5 before real interviews
    PARTIAL: 0.35, // PARTIAL's Elo score (= a 3-hint solve's cap) [ours]
    HINT_GAP: 30, // seconds: copying I'M STUCK again this soon is the same hint request, not a new one
    XP: 30, // for a scored interview, on top of the problem's own XP
    KEEP: 30, // finished interviews kept in state.mocks.log (core.js normalize keeps the same)
    LINES: 200, // think-aloud lines kept per interview
    LINE_MAX: 400, // characters per line
    CODE_MAX: 20000,
    WARN: [15, 5, 1], // minutes left
  };
  M.RULES = MOCK;
  /* UMPIRE-style phases: gentle nudges on the clock, never a hard stop (5 + 10 + 20 + 10 = 45) */
  const PHASES = [
    { id: "understand", name: "UNDERSTAND", min: 5, say: "Clarify the problem and work an example." },
    { id: "plan", name: "PLAN", min: 10, say: "Brute force first, then a better idea and its complexity." },
    { id: "code", name: "CODE", min: 20, say: "Write it while you talk it through." },
    { id: "test", name: "TEST", min: 10, say: "Dry-run an example, try edge cases, state the complexity." },
  ];
  M.PHASES = PHASES;
  /* the 4-axis rubric: a short behavioural anchor per level */
  const AXES = [
    { id: "comm", name: "COMMUNICATION", what: "Thinks aloud, clarifies, explains trade-offs.", levels: ["Mostly silent: the interviewer has to guess.", "Narrates now and then; few clarifying questions.", "Thinks aloud, clarifies, explains the plan.", "Clear all the way; weighs trade-offs out loud."] },
    { id: "solve", name: "PROBLEM SOLVING", what: "Brute force first, finds the key idea, reasons about complexity.", levels: ["No working approach.", "A brute force, but stuck there or unsure of its cost.", "Brute force first, then the key idea and its complexity.", "Reaches the key idea fast and says why it's optimal."] },
    { id: "code", name: "CODING", what: "Correct, clean, idiomatic Python.", levels: ["Far from working.", "Mostly works; messy, or bugs left in.", "Correct and readable.", "Correct, clean, idiomatic Python in one pass."] },
    { id: "test", name: "TESTING", what: "Dry-runs an example, finds edge cases, fixes their own bugs.", levels: ["No testing.", "Only the given example.", "Dry-runs an example and checks edge cases.", "Finds and fixes their own bugs before being asked."] },
  ];
  M.AXES = AXES;
  /* how it ended; Ranked records SOLVED as a clean win (hint caps apply), PARTIAL at 0.35, NOT SOLVED as UNSOLVED */
  const OUTCOMES = [
    { id: "solved", label: "SOLVED", desc: "Works on the examples and the edge cases you were asked about.", kind: "mint" },
    { id: "partial", label: "PARTIAL", desc: "The key idea or most of the code, but not a working solution.", kind: "amber" },
    { id: "unsolved", label: "NOT SOLVED", desc: "No working approach by the end.", kind: "dark" },
  ];
  M.OUTCOMES = OUTCOMES;
  const outcomeOf = (id) => OUTCOMES.find((o) => o.id === id) || null;

  const mocksOf = () => S().mocks || { active: null, log: [] };
  /** the interview on the clock or waiting to be scored (or null), and the finished ones (oldest first) */
  M.active = () => mocksOf().active || null;
  M.log = () => mocksOf().log || [];
  const played = (pid) => S().matches.some((m) => m.pid === pid);

  /* ------------------------------------------------------------------ *
   * Unlock: ~60 % of Season 2's planned briefings                       *
   * ------------------------------------------------------------------ */
  /** watched, or before the calibrated start point (plan.nextEpisode skips those: "so you don't redo basics") */
  M.covered = function (st) {
    st = st || S();
    const all = OPT.episodeIds();
    const at = all.indexOf((st.profile && st.profile.startEpisode) || "ep01");
    const pre = new Set(at > 0 ? all.slice(0, at) : []);
    return (id) => !!(st.episodes[id] && st.episodes[id].watched) || pre.has(id);
  };
  /** a season's planned briefings: the built episodes' numbers ∪ its `upcoming` numbers (a built one replaces its
   *  placeholder, as on the lobby's track) → {ids: the built ones, total} */
  M.seasonPlan = function (season) {
    season = season || MOCK.SEASON;
    const ids = OPT.seasonEpisodeIds(season);
    const nums = new Set(ids.map((id) => OPT.episodeNum(id)));
    const s = OPT.SEASONS.find((x) => x.id === season) || {};
    (s.upcoming || []).forEach((u) => u && u.num > 0 && nums.add(u.num));
    return { ids, total: nums.size };
  };
  /** {watched, total, need, ok, left}: need = ceil(60 % × planned total) (today ceil(0.6 × 14) = 9) */
  M.unlock = function (st) {
    st = st || S();
    const plan = M.seasonPlan();
    const watched = plan.ids.filter(M.covered(st)).length;
    const need = Math.max(1, Math.ceil(MOCK.UNLOCK * plan.total - 1e-9));
    return { watched, total: plan.total, need, ok: watched >= need, left: Math.max(0, need - watched) };
  };

  /* ------------------------------------------------------------------ *
   * The pick: one unplayed problem, Medium preferred, ~50–60 % to win,  *
   * from briefings you've covered, pattern hidden                       *
   * ------------------------------------------------------------------ */
  const norm = (s) => ` ${String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
  const famsOf = () => (window.OPT_DATA && OPT_DATA.patternFamilies) || [];
  const famOf = (p) => (OPT.ranked && OPT.ranked.famOf ? OPT.ranked.famOf(p) : famsOf().find((f) => f.prefixes.some((x) => String(p.pattern || "").startsWith(x))) || null);
  /** the words that would give a problem away: its own pattern and topic, and every family's name parts and prefixes */
  M.leakTerms = function (p) {
    const out = [p.pattern, p.topic, OPT.topic(p.topic).name];
    for (const f of famsOf()) out.push(...f.name.split(/[/()]/), ...(f.prefixes || []));
    return [...new Set(out.map((x) => norm(x)).filter((x) => x.trim()))];
  };
  /** does `text` contain any of the terms (whole words, case and punctuation ignored)? */
  M.leaks = (text, terms) => {
    const t = norm(text);
    return terms.filter((x) => t.includes(x)).map((x) => x.trim());
  };
  /** a title that names a pattern ("Sliding Window Maximum", "Clone Graph") would give the game away: never picked */
  M.titleSafe = (p) => !M.leaks(p.title, M.leakTerms(p)).length;
  /** the live inputs; check_mock.js overrides them */
  function liveOpts() {
    const st = S();
    const cov = M.covered(st);
    const eps = (window.OPT_DATA && OPT_DATA.episodes) || {};
    const topics = new Set(OPT.episodeIds().filter(cov).map((id) => eps[id] && eps[id].topic).filter(Boolean));
    return {
      pool: PROBLEMS,
      ratingOf: (t) => OPT.player.rating(t),
      isPlayed: played,
      inScope: (p) => (p.episode ? cov(p.episode) : topics.has(p.topic)), // its briefing, or (no briefing) its topic's
      learn: (p) => !!(OPT.ranked && OPT.ranked.labelled && OPT.ranked.labelled(p)),
      exclude: [],
    };
  }
  /** the problems an interview may use: unplayed, in scope, mapped to a pattern family, title-safe */
  M.eligible = function (o) {
    o = Object.assign(liveOpts(), o || {});
    const ex = new Set(o.exclude || []);
    return o.pool.filter((p) => p && p.id != null && !ex.has(p.id) && !o.isPlayed(p.id) && o.inScope(p) && !!famOf(p) && M.titleSafe(p));
  };
  /** One problem — pure and deterministic for a seed (and the inputs). Ranked by a bell curve around AIM × (Medium 1, else
   *  OFF) × (learn mode LEARN); a seeded draw among the TOP best. → {p, e} or null */
  M.pick = function (seed, o) {
    o = Object.assign(liveOpts(), o || {});
    const list = M.eligible(o)
      .map((p) => {
        const e = OPT.elo.expected(o.ratingOf(p.topic), p.rating);
        const w = Math.exp(-Math.pow((e - MOCK.AIM) / MOCK.SPREAD, 2)) * (p.difficulty === "Medium" ? 1 : MOCK.OFF) * (o.learn(p) ? MOCK.LEARN : 1);
        return { p, e, w };
      })
      .filter((c) => c.w > 0)
      .sort((a, b) => b.w - a.w || a.p.id - b.p.id)
      .slice(0, MOCK.TOP);
    if (!list.length) return null;
    const rnd = OPT.util.rng(seed >>> 0 || 1);
    let x = rnd() * list.reduce((s, c) => s + c.w, 0);
    let pick = list[list.length - 1];
    for (const c of list) {
      x -= c.w;
      if (x <= 0) {
        pick = c;
        break;
      }
    }
    return { p: pick.p, e: pick.e };
  };
  const fnv = (s) => {
    let x = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 0x01000193) >>> 0;
    return x >>> 0;
  };
  /** the day's seed for interview number n, before (0) or after (1) the reroll */
  M.seedFor = (day, n, reroll) => fnv(`mock|${day}|${n}|${reroll ? 1 : 0}`) || 1;
  /** today's offer: the first pick, or after the one reroll a different one. Both are fixed for the day and your history,
   *  so reloading the page can't buy more rerolls. → {p, e, seed, rerolled} or null */
  M.offer = function (reroll, o) {
    const day = today();
    const n = M.log().length;
    const s0 = M.seedFor(day, n, 0);
    const first = M.pick(s0, o);
    if (!first || !reroll) return first ? Object.assign({ seed: s0, rerolled: false }, first) : null;
    const s1 = M.seedFor(day, n, 1);
    const second = M.pick(s1, Object.assign({}, o || {}, { exclude: [first.p.id].concat((o && o.exclude) || []) }));
    return second ? Object.assign({ seed: s1, rerolled: true }, second) : null;
  };

  /* ------------------------------------------------------------------ *
   * The clock (from the start time, so it survives reloads and keeps    *
   * running with the tab closed) and its phases                         *
   * ------------------------------------------------------------------ */
  const endOf = (a) => a.startedAt + a.ms;
  const nowOr = (now) => (now == null ? Date.now() : now);
  /** ms left on interview `a`'s clock */
  M.left = (a, now) => Math.max(0, endOf(a) - nowOr(now));
  /** ms into the interview (frozen once it ended) */
  M.elapsed = (a, now) => Math.max(0, Math.min(a.ms, (a.endedAt || nowOr(now)) - a.startedAt));
  /** over: ended, or the clock ran out (scoring still to do) */
  M.isOver = (a, now) => !!a && (!!a.endedAt || M.left(a, now) <= 0);
  /** the phase at `sec` seconds in → {i, phase, start, end, left, frac} (past the end: the last phase) */
  M.phaseAt = function (sec) {
    let start = 0;
    for (let i = 0; i < PHASES.length; i++) {
      const end = start + PHASES[i].min * 60;
      if (sec < end || i === PHASES.length - 1) return { i, phase: PHASES[i], start, end, left: Math.max(0, end - sec), frac: OPT.util.clamp((sec - start) / (end - start), 0, 1) };
      start = end;
    }
    return null;
  };
  /** what stops an interview from starting: "mock" (one is on), "match" (a ranked match is live), "contest", or null */
  M.blocker = function () {
    if (M.active()) return "mock";
    if (S().activeMatch) return "match";
    if (OPT.ranked && OPT.ranked.contest && OPT.ranked.contest()) return "contest";
    return null;
  };
  /** Start an interview on offer `o` ({p, e, seed, rerolled}). Returns it, or null (something else is on, or the problem
   *  has been played). */
  M.start = function (o) {
    if (!o || !o.p || !byId[o.p.id] || M.blocker() || played(o.p.id)) return null;
    const p = o.p;
    const now = Date.now();
    const a = {
      id: `mk-${now.toString(36)}`,
      pid: p.id,
      day: today(),
      startedAt: now,
      ms: MOCK.MIN * 60000,
      e0: r3(o.e),
      r0: OPT.player.rating(p.topic),
      rating: p.rating,
      topic: p.topic,
      seed: (o.seed >>> 0) || 0,
      rerolled: !!o.rerolled,
      patSeed: ((p.id * 7919) ^ now) >>> 0,
      log: [],
      code: "",
      hints: 0,
      hintAt: [],
      endedAt: null,
      reason: null,
      self: null,
      claude: null,
      outcome: null,
      pick: null,
      named: false,
    };
    OPT.store.update((s) => {
      s.mocks = s.mocks && typeof s.mocks === "object" ? s.mocks : { active: null, log: [] };
      s.mocks.active = a;
    });
    return M.active();
  };
  const live = () => {
    const a = M.active();
    return a && !M.isOver(a) ? a : null;
  };
  /** a think-aloud line, stamped with the seconds into the interview → {t, text} or null */
  M.addLine = function (text) {
    const a = live();
    const t = String(text || "").replace(/\s+/g, " ").trim().slice(0, MOCK.LINE_MAX);
    if (!a || !t) return null;
    const line = { t: Math.floor(M.elapsed(a) / 1000), text: t };
    OPT.store.update((s) => {
      const x = s.mocks.active;
      x.log = (Array.isArray(x.log) ? x.log : []).concat([line]).slice(-MOCK.LINES);
    });
    return line;
  };
  /** the code box (kept until the interview is ended, so the last keystrokes before time's up still count) */
  M.setCode = function (code) {
    const a = M.active();
    if (!a || a.endedAt) return false;
    const c = String(code == null ? "" : code).slice(0, MOCK.CODE_MAX);
    if (c !== a.code) OPT.store.update((s) => (s.mocks.active.code = c));
    return true;
  };
  /** I'M STUCK was copied: one more hint, unless it's a re-copy within HINT_GAP seconds. Returns the hints so far. */
  M.useHint = function () {
    const a = live();
    if (!a) return (M.active() || {}).hints || 0;
    const t = Math.floor(M.elapsed(a) / 1000);
    const at = Array.isArray(a.hintAt) ? a.hintAt : [];
    if (at.length && t - at[at.length - 1] < MOCK.HINT_GAP) return a.hints || 0;
    OPT.store.update((s) => {
      const x = s.mocks.active;
      x.hints = (x.hints || 0) + 1;
      x.hintAt = at.concat([t]).slice(-20);
    });
    return M.active().hints;
  };
  /** the clock ran out: freeze it at 45:00 (any page may call this). true if it settled now. */
  M.settle = function () {
    const a = M.active();
    if (!a || a.endedAt || M.left(a) > 0) return false;
    OPT.store.update((s) => Object.assign(s.mocks.active, { endedAt: endOf(a), reason: "time" }));
    return true;
  };
  /** END INTERVIEW (after the view's confirm): stop the clock now; scoring comes next */
  M.end = function () {
    const a = M.active();
    if (!a || a.endedAt) return false;
    if (M.left(a) <= 0) return M.settle();
    OPT.store.update((s) => Object.assign(s.mocks.active, { endedAt: Date.now(), reason: "ended" }));
    return true;
  };

  /* ------------------------------------------------------------------ *
   * Debrief: self-score first, then (optionally) Claude's, the gap,     *
   * the outcome, the pattern call                                       *
   * ------------------------------------------------------------------ */
  const okScore = (n) => Number.isInteger(n) && n >= 1 && n <= 4;
  /** all four axes scored 1–4? */
  M.complete = (sc) => !!sc && typeof sc === "object" && AXES.every((x) => okScore(sc[x.id]));
  const any = (sc) => !!sc && AXES.some((x) => okScore(sc[x.id]));
  /** your self-scores lock once any of Claude's is in, so the gap stays honest */
  M.selfLocked = (a) => !!a && any(a.claude);
  /** who: "self" | "claude"; n 1–4 (null clears). Claude's need all four of yours first. */
  M.setScore = function (who, axis, n) {
    const a = M.active();
    if (!a || !a.endedAt || !AXES.some((x) => x.id === axis) || !(n == null || okScore(n))) return false;
    if (who === "claude" ? !M.complete(a.self) : M.selfLocked(a)) return false;
    const key = who === "claude" ? "claude" : "self";
    OPT.store.update((s) => {
      const x = s.mocks.active;
      x[key] = Object.assign({}, x[key] || {});
      if (n == null) delete x[key][axis];
      else x[key][axis] = n;
    });
    return true;
  };
  /** all of Claude's scores at once (from its SCORES line) */
  M.setClaude = function (sc) {
    const a = M.active();
    if (!a || !a.endedAt || !M.complete(a.self) || !M.complete(sc)) return false;
    OPT.store.update((s) => (s.mocks.active.claude = Object.fromEntries(AXES.map((x) => [x.id, sc[x.id]]))));
    return true;
  };
  M.setOutcome = function (id) {
    const a = M.active();
    if (!a || !a.endedAt || !outcomeOf(id)) return false;
    OPT.store.update((s) => (s.mocks.active.outcome = id));
    return true;
  };
  /** the pattern call before the reveal: a family id, or null to skip */
  M.setPick = function (fam) {
    const a = M.active();
    if (!a || !a.endedAt || (fam != null && !famsOf().some((f) => f.id === fam))) return false;
    OPT.store.update((s) => Object.assign(s.mocks.active, { pick: fam || null, named: true }));
    return true;
  };
  /** "SCORES: COMMUNICATION 3, PROBLEM SOLVING 2, CODING 4, TESTING 1" (any case, ":" or "=" or "/4" welcome; the
   *  last mention of each axis wins, so a whole pasted reply works too) → {comm, solve, code, test} or null */
  M.parseScores = function (text) {
    const s = String(text || "").toUpperCase();
    const out = {};
    for (const x of AXES) {
      const re = new RegExp(`${x.name.replace(/ /g, "[\\s_-]*")}\\W{0,4}([1-4])(?![0-9.])`, "g");
      let m;
      while ((m = re.exec(s))) out[x.id] = Number(m[1]);
    }
    return M.complete(out) ? out : null;
  };
  /** self vs Claude → {axes: [{id, name, self, claude, gap}], mean, word: over|under|matched} (gap = self − Claude;
   *  ± half a level on average or more is a lean [ours]) or null without both */
  M.gap = function (self, claude) {
    if (!M.complete(self) || !M.complete(claude)) return null;
    const axes = AXES.map((x) => ({ id: x.id, name: x.name, self: self[x.id], claude: claude[x.id], gap: self[x.id] - claude[x.id] }));
    const mean = axes.reduce((s, x) => s + x.gap, 0) / axes.length;
    return { axes, mean, word: mean >= 0.5 ? "over" : mean <= -0.5 ? "under" : "matched" };
  };
  const gapWord = (g) => (g > 0 ? "OVER" : g < 0 ? "UNDER" : "MATCHED");
  const signed = (x) => (x > 0 ? `+${x}` : x < 0 ? `−${-x}` : "0");
  /** 0.5 → "half a level" · 0.75 → "0.75 of a level" · 1 → "a full level" · 1.5 → "1.5 levels" */
  const levels = (x) => {
    const v = Math.round(Math.abs(x) * 100) / 100;
    return v === 0.5 ? "half a level" : v < 1 ? `${v} of a level` : v === 1 ? "a full level" : `${v} levels`;
  };
  M.levels = levels;
  /** a mean gap (self − Claude) in one honest sentence; `over` = how many interviews it covers (Career) */
  M.gapSentence = function (mean, over) {
    const where = over ? `Over ${over} interview${over === 1 ? "" : "s"} with Claude's scores, you` : "You";
    if (mean >= 0.5) return `${where} scored yourself ${levels(mean)} above Claude on average: over-confident.`;
    if (mean <= -0.5) return `${where} scored yourself ${levels(mean)} below Claude on average: under-confident.`;
    return `${where} stayed within half a level of Claude on average: you read yourself well.`;
  };
  /** the gap in one honest sentence, with the axis furthest apart */
  M.gapLine = function (g) {
    if (!g) return "Add Claude's scores to see how well you read yourself.";
    const far = g.axes.slice().sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))[0];
    return `${M.gapSentence(g.mean)}${far && far.gap ? ` Biggest gap: ${far.name} (${signed(far.gap)}).` : ""}`;
  };

  /* ------------------------------------------------------------------ *
   * Claude as the interviewer: copy-paste prompts (the R.coachPrompts   *
   * pattern). None of them names the pattern, topic or family.          *
   * ------------------------------------------------------------------ */
  function context(a, withCode, label) {
    const lines = Array.isArray(a.log) ? a.log : [];
    const log = lines.length ? lines.map((l) => `${fmtClock(l.t)}  ${l.text}`).join("\n") : "(nothing yet)";
    const code = String(a.code || "").replace(/\s+$/, "");
    return [`${label || "My think-aloud so far"} (mm:ss into the interview):`, log, ...(withCode ? ["", a.endedAt ? "My final code:" : "My code so far:", code.trim() ? "```python\n" + code + "\n```" : "(no code yet)"] : [])].join("\n");
  }
  M.prompts = function (a, p) {
    const prob = `LeetCode ${p.id} "${p.title}"`;
    const at = fmtClock(M.elapsed(a) / 1000);
    const hints = a.hints || 0;
    const hintAt = (Array.isArray(a.hintAt) ? a.hintAt : []).map((t) => fmtClock(t)).join(", ");
    const lower1 = (t) => t.charAt(0).toLowerCase() + t.slice(1).replace(/\.$/, "");
    const rubric = AXES.map((x) => `${x.name} (${lower1(x.what)}): ${x.levels.map((t, i) => `${i + 1} ${t.replace(/\.$/, "")}`).join(" · ")}`).join("\n");
    const stay = "Still in character as my interviewer:";
    return [
      {
        id: "start",
        label: "START",
        text: [
          `You are my interviewer for a ${MOCK.MIN}-minute mock coding interview in Python. Stay in character until I say "end of interview".`,
          "",
          `The problem is ${prob}. Present it the way a real interviewer would: in your own words, with one small example. Never name the pattern, topic or technique that solves it, and don't hint at one, even if I ask.`,
          "",
          "How to run it:",
          "- Ask me to think out loud the whole time, starting by restating the problem.",
          "- Answer my clarifying questions briefly. Don't volunteer hints.",
          "- When I propose an approach, ask for its time and space complexity.",
          "- Press me on edge cases, before and after I code.",
          "- If I ask for a hint, keep it minimal and say that it counts against me.",
          "- Don't write code for me, and don't judge my code until I say I'm done.",
          "",
          "Start now: greet me in one line, then present the problem.",
        ].join("\n"),
      },
      {
        id: "stuck",
        label: "I'M STUCK",
        text: [`${stay} I'm stuck on ${prob} (${at} into the interview).`, "Give me the smallest hint a real interviewer would: one sentence or one question, no code, less than the full idea. Don't name the pattern, topic or technique. Say that it counts against me, then let me carry on.", "", context(a, true)].join("\n"),
      },
      {
        id: "check",
        label: "CHECK MY APPROACH",
        text: [`${stay} here is where I am on ${prob} (${at} into the interview).`, "Reply only with the probing questions an interviewer would ask about my approach: why it's correct, what it costs in time and space, where it could break. Don't confirm or reject it, and don't point me to a better idea.", "", context(a, true)].join("\n"),
      },
      {
        id: "wrap",
        label: "WRAP UP",
        text: [`${stay} we're near the end of the interview on ${prob} (${at} in).`, "Ask me one follow-up question (a variation or a changed constraint). Then ask me to state the final time and space complexity, and give me one edge case to walk through. No feedback yet.", "", context(a, true)].join("\n"),
      },
      {
        id: "score",
        label: "SCORE ME",
        text: [
          `Step out of the interviewer role and score my mock interview on ${prob}: ${at} used of ${fmtClock(a.ms / 1000)}, ${hints} hint${hints === 1 ? "" : "s"} taken${hints ? ` (at ${hintAt})` : ""}. Use our conversation above too, if you have it.`,
          "",
          "Score each axis from 1 to 4 with these anchors:",
          rubric,
          "",
          "For each axis: the score, one short quote from my log or code as evidence, and one concrete fix for next time. Then one line on what to practise before the next mock.",
          "End with exactly one line in this format, so I can paste it back into my app:",
          "SCORES: COMMUNICATION n, PROBLEM SOLVING n, CODING n, TESTING n",
          "",
          context(a, true, "My think-aloud log"),
        ].join("\n"),
      },
    ];
  };

  /* ------------------------------------------------------------------ *
   * Finish: the rated first attempt, the upsolve, the log               *
   * ------------------------------------------------------------------ */
  /** Record the scored interview: the problem as a rated first attempt through Ranked's recordMatch, a miss as an upsolve
   *  on your next training day (roadmap #14), the log entry, XP and awards. Needs the self-scores and the outcome.
   *  Returns {entry, r} or null. */
  M.finish = function () {
    const a = M.active();
    if (!a || !a.endedAt || !M.complete(a.self) || !outcomeOf(a.outcome)) return null;
    const R = OPT.ranked;
    const p = byId[a.pid];
    const day = today();
    const seconds = Math.round(M.elapsed(a) / 1000);
    const r = p && R && R.recordMock ? R.recordMock(p, { outcome: a.outcome, hints: a.hints || 0, seconds, expected: a.e0, pick: a.pick || null, mock: a.id }) : null;
    let upsolve = null;
    if (p && R && a.outcome !== "solved") {
      const up = R.upsolvePick([{ pid: a.pid, gap: a.rating - a.r0 }], 1); // never one far above you (it isn't, at ~55 %)
      const card = up.pick.length ? OPT.srs.markUpsolve(`p:${a.pid}`, { cid: a.id, day, due: R.upsolveDue(day, OPT.player.restDays()) }) : null;
      if (card) upsolve = { due: card.due };
    }
    const f = p ? famOf(p) : null;
    const res = r && r.res;
    const entry = {
      id: a.id,
      pid: a.pid,
      day: a.day,
      endDay: day,
      startedAt: a.startedAt,
      endedAt: a.endedAt,
      ms: a.ms,
      reason: a.reason === "time" ? "time" : "ended",
      e0: a.e0,
      r0: a.r0,
      rating: a.rating,
      topic: a.topic,
      hints: a.hints || 0,
      lines: Array.isArray(a.log) ? a.log.length : 0,
      codeLines: String(a.code || "").split("\n").filter((l) => l.trim()).length,
      self: Object.fromEntries(AXES.map((x) => [x.id, a.self[x.id]])),
      claude: M.complete(a.claude) ? Object.fromEntries(AXES.map((x) => [x.id, a.claude[x.id]])) : null,
      outcome: a.outcome,
      score: r ? r.score : null,
      rated: !!res,
      delta: res ? res.delta : 0,
      before: res ? res.before : a.r0,
      after: res ? res.after : a.r0,
      pick: a.pick || null,
      fam: f ? f.id : null,
      upsolve,
      rerolled: !!a.rerolled,
      xp: MOCK.XP,
    };
    OPT.store.update((s) => {
      s.mocks.log = (s.mocks.log || []).concat([entry]).slice(-MOCK.KEEP);
      s.mocks.active = null;
    });
    OPT.player.addXP(MOCK.XP, "mock interview");
    OPT.player.award("mock-first", "FIRST INTERVIEW", "Your first 45-minute mock interview, scored.");
    if (M.log().length >= MOCK.GOAL) OPT.player.award("mock-five", "FULL LOOP", "Five mock interviews scored: the research's minimum before real ones.");
    return { entry, r };
  };
  /** an interview whose problem left the bank can't be rated: drop it */
  M.drop = function () {
    if (!M.active()) return false;
    OPT.store.update((s) => (s.mocks.active = null));
    return true;
  };

  /* ------------------------------------------------------------------ *
   * Cadence + Career                                                    *
   * ------------------------------------------------------------------ */
  /** {unlocked, days since the last interview (null = none yet), due, next: the day the next one is due} */
  M.due = function () {
    const u = M.unlock();
    const last = M.log().slice(-1)[0];
    const lastDay = last ? last.endDay || last.day : null;
    const days = lastDay ? OPT.util.daysBetween(lastDay, today()) : null;
    return { unlocked: u.ok, days, due: u.ok && (days == null || days >= MOCK.EVERY), next: lastDay ? OPT.util.addDays(lastDay, MOCK.EVERY) : null };
  };
  /** Career's panel: {done, goal, last, gap: the last interview's, meanGap over interviews with both scores (n), trend} —
   *  trend per axis = the last 8 interviews' scores, Claude's where you entered them, else yours */
  M.summary = function () {
    const log = M.log();
    const last = log.slice(-1)[0] || null;
    const gaps = log.map((x) => M.gap(x.self, x.claude)).filter(Boolean);
    const trend = {};
    for (const ax of AXES)
      trend[ax.id] = log.slice(-8).map((x) => {
        const c = x.claude && okScore(x.claude[ax.id]) ? x.claude[ax.id] : null;
        return { v: c || (x.self && okScore(x.self[ax.id]) ? x.self[ax.id] : null), claude: !!c };
      });
    return { done: log.length, goal: MOCK.GOAL, last, gap: last ? M.gap(last.self, last.claude) : null, meanGap: gaps.length ? gaps.reduce((s, g) => s + g.mean, 0) / gaps.length : null, gapN: gaps.length, trend };
  };
  M.gapWord = gapWord;
  M.signed = signed;
  /** self vs Claude per axis, with the gap and its sentence (the debrief, the results and Career's panel, which passes
   *  {note: false}: it has its own sentence over every interview) */
  M.gapTable = function (self, claude, opts) {
    const g = M.gap(self, claude);
    return h(
      "div",
      { class: "mk-gap" },
      h(
        "table",
        { class: "table" },
        h("thead", null, h("tr", null, ["AXIS", "YOU", "CLAUDE", "GAP"].map((x) => h("th", null, x)))),
        h(
          "tbody",
          null,
          AXES.map((ax) => {
            const s = self && okScore(self[ax.id]) ? self[ax.id] : null;
            const c = claude && okScore(claude[ax.id]) ? claude[ax.id] : null;
            const d = s != null && c != null ? s - c : null;
            return h("tr", null, h("td", null, ax.name), h("td", null, s == null ? "—" : String(s)), h("td", null, c == null ? "—" : String(c)), h("td", { class: d == null ? "muted" : d > 0 ? "amber" : d < 0 ? "cyan" : "mint" }, d == null ? "—" : `${signed(d)} ${gapWord(d)}`));
          }),
        ),
      ),
      opts && opts.note === false ? null : h("p", { class: "muted mk-note" }, M.gapLine(g)),
    );
  };
  const gapTable = M.gapTable;

  /* ------------------------------------------------------------------ *
   * Screens: locked → ready → live → debrief → results                  *
   * ------------------------------------------------------------------ */
  const RULES_TEXT = [
    `One ${MOCK.MIN}-minute clock. It keeps running if you close the tab.`,
    `Four phases as a guide, never a stop: ${PHASES.map((x) => `${x.name} ~${x.min}`).join(" · ")} minutes.`,
    "Think aloud: say it out loud, and type the gist in the THINK-ALOUD box. Each line gets a timestamp.",
    "Claude is the interviewer: copy START into a new chat. I'M STUCK asks for the smallest hint, and each one counts against you.",
    "When it ends, score yourself on 4 axes, then let Claude score you. It's a rated first attempt, and a miss becomes an upsolve.",
    "Nothing leaves this PC except what you paste into Claude. No speech recognition: the browser's version sends your audio to a server.",
  ];
  /** "1 LINE" · "3 LINES" · "2 hints" (the plural follows the word's case) */
  const plural = (n, one) => `${n} ${n === 1 ? one : one + (one === one.toUpperCase() ? "S" : "s")}`;

  OPT.register("mock", {
    title: "Mock Room",
    render(root, params) {
      let timer = 0;
      let flushCode = () => {};
      const cleanup = () => {
        clearInterval(timer);
        flushCode();
      };
      let first = true;
      /** a new screen: stop the clock, save the code, start at the top (the router only scrolls on navigation) */
      const reset = () => {
        clearInterval(timer);
        flushCode();
        flushCode = () => {};
        root.innerHTML = "";
        if (!first) window.scrollTo({ top: 0 });
        first = false;
      };
      const head = (kicker, title, lead) => h("div", { class: "stack mk-head", style: { gap: "6px" } }, h("div", { class: "label label--red" }, kicker), h("div", { class: "h1" }, title), lead ? h("p", { class: "lead", style: { margin: 0 } }, lead) : null);
      if (params.id && !M.active()) {
        const x = M.log().find((e) => e.id === params.id); // a past interview (Career's LAST INTERVIEW link)
        if (x) {
          showResults(x, false, null);
          return cleanup;
        }
      }
      route();
      return cleanup;

      function route() {
        const a = M.active();
        if (a) {
          if (!byId[a.pid]) {
            M.drop();
            OPT.ui.toast("INTERVIEW DROPPED", "amber", 3600, "Its problem is no longer in the bank, so it can't be rated.");
            return route();
          }
          M.settle();
          return M.isOver(M.active()) ? showDebrief() : showLive();
        }
        const b = M.blocker();
        if (b) return showBlocked(b);
        const u = M.unlock();
        if (!u.ok && params.anyway !== "1") return showLocked(u);
        showReady(false, u);
      }

      /* ---------------- locked: a nudge, not a lock ---------------- */
      function showLocked(u) {
        reset();
        root.appendChild(head("MOCK ROOM // THINK-ALOUD INTERVIEWS", "MOCK ROOM", "A 45-minute interview on one problem whose pattern stays hidden. You think out loud; Claude plays the interviewer."));
        root.appendChild(
          h(
            "div",
            { class: "card card--flat mt-l mk-lock" },
            h("div", { class: "label label--cyan" }, "OPENS AT ≈60% OF SEASON 2 · A NUDGE, NOT A LOCK"),
            h("div", { class: "h2 mt-s" }, `${u.watched}/${u.need} SEASON 2 BRIEFINGS — UNLOCKS AT ${u.need}`),
            h("div", { class: "bar bar--thick mt-s" }, h("i", { style: { width: `${Math.round((Math.min(u.watched, u.need) / u.need) * 100)}%`, "--c": "var(--cyan)" } })),
            h("p", { class: "muted mk-why" }, `Why it waits: an interview tests picking the pattern yourself, and that needs a few patterns to pick from. The research starts mock interviews at about 60% of Season 2 (${u.need} of its ${u.total} planned briefings), then one every 1–2 weeks, at least ${MOCK.GOAL} before real interviews.`),
            h(
              "div",
              { class: "row mk-lock-act" }, // three items, so no main-action aura: this is a nudge
              h(
                "button",
                {
                  class: "btn btn--sm btn--dark",
                  onclick: () => {
                    OPT.sfx.play("click");
                    OPT.go("briefings");
                  },
                },
                "BRIEFINGS",
              ),
              h(
                "button",
                {
                  class: "btn btn--sm btn--ghost",
                  onclick: () => {
                    OPT.sfx.play("select");
                    OPT.go("mock", { anyway: 1 });
                  },
                },
                "OPEN ANYWAY",
              ),
              h("a", { class: "label label--cyan link-tap", href: "#/ranked" }, "BACK TO RANKED →"),
            ),
          ),
        );
      }

      /* ---------------- blocked: one clock at a time ---------------- */
      function showBlocked(b) {
        reset();
        const what = b === "contest" ? "MOCK CONTEST" : "RANKED MATCH";
        root.appendChild(head("MOCK ROOM", "ONE CLOCK AT A TIME"));
        root.appendChild(
          h(
            "div",
            { class: "card card--flat empty mt-l" },
            h("div", { class: "h2" }, `FINISH YOUR ${what} FIRST`),
            h("p", null, b === "contest" ? "A mock contest is still on its clock. The interview needs its own 45 minutes." : "A ranked match is still on the clock. Report it, then come back for the interview."),
            h("button", { class: "btn btn--sm", onclick: () => OPT.go("ranked") }, b === "contest" ? "BACK TO THE BOARD" : "BACK TO THE MATCH"),
          ),
        );
      }

      /* ---------------- ready: the problem (pattern hidden), one reroll ---------------- */
      function showReady(rerolled, u) {
        reset();
        let o = M.offer(rerolled);
        if (rerolled && !o) {
          o = M.offer(false); // nothing else fits: keep the first one
          OPT.ui.toast("NOTHING ELSE FITS", "amber", 3200, "No other unplayed problem matches, so this one stays.");
        }
        root.appendChild(head("MOCK INTERVIEW // READY", `ONE PROBLEM · ${MOCK.MIN} MINUTES`, "Talk it through like a real interview. Claude plays the interviewer: you copy its prompts from here."));
        if (!u.ok) root.appendChild(h("div", { class: "gate-note" }, h("div", { class: "gate-top" }, h("span", { class: "label label--cyan" }, "OPENED EARLY")), h("div", { class: "gate-text" }, `${u.watched}/${u.need} Season 2 briefings. It works now; it gets more useful with more patterns to tell apart.`)));
        if (!o) {
          root.appendChild(
            h(
              "div",
              { class: "card card--flat empty mt-l" },
              h("div", { class: "h2" }, "NO PROBLEM FITS YET"),
              h("p", null, "An interview needs an unplayed problem from a briefing you've watched, whose title doesn't give its pattern away. Watch another briefing: its problems join the pool."),
              h("button", { class: "btn btn--sm", onclick: () => OPT.go("ranked") }, "BACK TO RANKED"),
            ),
          );
          return;
        }
        const p = o.p;
        const firstOffer = rerolled ? null : o;
        root.appendChild(
          h(
            "div",
            { class: "found mk-ready fade-up" },
            h(
              "div",
              { class: "found-card card" },
              h("div", { class: "found-num" }, `#${p.id}`),
              h(
                "div",
                { class: "stack", style: { gap: "10px" } },
                h("div", { class: "row" }, h("span", { class: `chip diff-${p.difficulty}` }, p.difficulty), h("span", { class: "chip" }, String(p.rating)), h("span", { class: "chip chip--amber", title: "Topic and pattern come back when you finish" }, "PATTERN HIDDEN")),
                h("div", { class: "h1", style: { fontSize: "clamp(34px, 5vw, 60px)" } }, p.title.toUpperCase()),
                h(
                  "div",
                  { class: "grid grid-3 mt-s" },
                  h("div", { class: "stat" }, h("div", { class: "stat-v" }, `${Math.round(o.e * 100)}%`), h("div", { class: "stat-l" }, "Your win chance")),
                  h("div", { class: "stat" }, h("div", { class: "stat-v" }, `${MOCK.MIN}:00`), h("div", { class: "stat-l" }, "On one clock")),
                  h("div", { class: "stat" }, h("div", { class: "stat-v cyan" }, "RATED"), h("div", { class: "stat-l" }, "First attempt, as in Ranked")),
                ),
                h("p", { class: "muted mk-note" }, rerolled ? "Reroll used: this one is yours." : "Seen this one before, anywhere? Reroll once: a remembered answer isn't an interview."),
              ),
            ),
            h("div", { class: "card card--flat mt cx-rules" }, h("div", { class: "label label--cyan" }, "HOW IT RUNS"), h("ul", { class: "obj-list cx-list" }, RULES_TEXT.map((t) => h("li", null, t)))),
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
                      if (!M.start(o)) return route();
                      OPT.sfx.play("match");
                      OPT.ui.toast("CLOCK STARTED · 45:00", "cyan", 3600, "Copy START into a new Claude chat, then think out loud.");
                      showLive();
                    },
                  },
                  `START · ${MOCK.MIN}:00`,
                ),
              ),
              firstOffer
                ? h(
                    "button",
                    {
                      class: "btn btn--ghost btn--lg",
                      onclick: () => {
                        OPT.sfx.play("select");
                        showReady(true, u);
                      },
                    },
                    "REROLL · 1 LEFT",
                  )
                : null,
              h("button", { class: "btn btn--ghost btn--lg", onclick: () => OPT.go("ranked") }, "BACK"),
            ),
          ),
        );
      }

      /* ---------------- the phase strip ---------------- */
      function phaseStrip() {
        const box = h("div", { class: "mk-phases", role: "list", "aria-label": "Interview phases" });
        const say = h("p", { class: "muted mk-ph-say" });
        const cells = PHASES.map((ph) => {
          const fill = h("i");
          const el = h("div", { class: "mk-ph", role: "listitem" }, h("div", { class: "mk-ph-bar" }, fill), h("div", { class: "mk-ph-name" }, ph.name), h("div", { class: "mk-ph-min" }, `≈${ph.min} MIN`));
          box.appendChild(el);
          return { el, fill };
        });
        const paint = (sec) => {
          const cur = M.phaseAt(sec);
          cells.forEach((c, i) => {
            const st = i < cur.i ? "done" : i === cur.i ? "now" : "next";
            const cls = `mk-ph is-${st}`;
            if (c.el.className !== cls) c.el.className = cls;
            c.el.setAttribute("aria-current", st === "now" ? "step" : "false");
            c.fill.style.width = st === "done" ? "100%" : st === "now" ? `${Math.round(cur.frac * 100)}%` : "0%";
          });
          const t = `${cur.phase.name}: ${cur.phase.say}`;
          if (say.textContent !== t) say.textContent = t;
          return cur;
        };
        return { box, say, paint };
      }

      /* ---------------- live: clock, think-aloud, code, Claude ---------------- */
      function showLive() {
        reset();
        const a0 = M.active();
        const p = byId[a0.pid];
        const clock = h("div", { class: "match-clock" }, fmtClock(M.left(a0) / 1000));
        const under = h("div", { class: "label" }, "LEFT ON THE CLOCK");
        const strip = phaseStrip();
        root.appendChild(
          h(
            "div",
            { class: "match-top" },
            h("div", { style: { minWidth: 0 } }, h("div", { class: "label label--red" }, `MOCK INTERVIEW · ${played(p.id) ? "UNRATED" : "RATED"} · ON THE CLOCK`), h("div", { class: "h2 mk-title" }, `#${p.id} ${p.title.toUpperCase()}`)),
            h("div", { style: { textAlign: "right" } }, clock, under),
          ),
        );
        root.appendChild(strip.box);
        root.appendChild(strip.say);

        /* think-aloud */
        const say = h("textarea", { class: "textarea mk-say", rows: 2, maxlength: MOCK.LINE_MAX, placeholder: "Say it out loud, then type the gist: what are you thinking right now?", "aria-label": "Think-aloud line" });
        const count = h("span", { class: "label" });
        const logBox = h("div", { class: "mk-log", "aria-live": "polite" });
        const paintLog = () => {
          const lines = (M.active() || {}).log || [];
          count.textContent = plural(lines.length, "LINE");
          logBox.replaceChildren(...(lines.length ? lines.slice().reverse().map((l) => h("div", { class: "mk-line" }, h("span", { class: "mk-t" }, fmtClock(l.t)), h("span", { class: "mk-txt" }, l.text))) : [h("div", { class: "muted mk-empty" }, "Your lines show up here, newest first, each stamped with the time into the interview.")]));
        };
        const addLine = () => {
          const line = M.addLine(say.value);
          if (!line) {
            if (say.value.trim()) return;
            OPT.sfx.play("wrong");
            return say.focus();
          }
          OPT.sfx.play("tick");
          say.value = "";
          paintLog();
        };
        say.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
            e.preventDefault();
            addLine();
          }
        });

        /* code */
        const code = h("textarea", { class: "textarea ed-code mk-code", spellcheck: "false", autocomplete: "off", autocapitalize: "off", wrap: "off", rows: 14, placeholder: "# Python 3\n# Tab = 4 spaces · Shift+Tab = back 4 · Esc, then Tab, leaves the box", "aria-label": "Your code (Python)" });
        code.value = a0.code || "";
        let pending = false;
        const saveSoon = OPT.util.debounce(() => flushCode(), 500);
        flushCode = () => {
          if (!pending) return;
          pending = false;
          M.setCode(code.value);
        };
        code.addEventListener("input", () => {
          pending = true;
          saveSoon();
        });
        code.addEventListener("keydown", (e) => {
          if (e.key === "Escape") return code.blur();
          if (e.key !== "Tab" || e.ctrlKey || e.metaKey || e.altKey) return;
          e.preventDefault();
          const s0 = code.selectionStart;
          const v = code.value;
          if (e.shiftKey) {
            const ls = v.lastIndexOf("\n", s0 - 1) + 1; // back 4 spaces on the caret's line
            const n = (/^ {1,4}/.exec(v.slice(ls)) || [""])[0].length;
            if (!n) return;
            code.setRangeText("", ls, ls + n, "preserve");
            code.selectionStart = code.selectionEnd = Math.max(ls, s0 - n);
          } else code.setRangeText("    ", s0, code.selectionEnd, "end");
          pending = true;
          saveSoon();
        });

        /* Claude */
        const hintLbl = h("span", { class: "label" });
        const paintHints = () => {
          const n = (M.active() || {}).hints || 0;
          hintLbl.textContent = `HINTS TAKEN · ${n}`;
          hintLbl.className = `label ${n ? "label--amber" : ""}`;
        };
        const SUB = { start: "Paste it into a new Claude chat.", check: "Paste it into the same chat.", wrap: "Paste it into the same chat.", score: "Paste it when you're done: it carries your log and code." };
        const copyPrompt = (id) => {
          const a = M.active();
          if (!a) return;
          flushCode();
          OPT.sfx.play("click");
          if (id === "stuck") {
            const before = a.hints || 0;
            const n = M.useHint();
            paintHints();
            const pr = M.prompts(M.active(), p).find((x) => x.id === id);
            return OPT.ui.copyText(pr.text, "I'M STUCK", n > before ? `Hint ${n} logged: it counts in the debrief. Paste it into the same chat.` : "Same hint request, not counted twice. Paste it into the same chat.");
          }
          const pr = M.prompts(M.active(), p).find((x) => x.id === id);
          OPT.ui.copyText(pr.text, pr.label, SUB[id]);
        };
        const btn = (id, label, cls) => h("button", { class: `btn btn--sm ${cls || "btn--dark"}`, onclick: () => copyPrompt(id) }, label);
        const confirmEnd = () => {
          const a = M.active();
          if (!a || M.isOver(a)) return;
          OPT.sfx.play("click");
          OPT.ui.modal({
            kicker: "END INTERVIEW",
            title: `END IT WITH ${fmtClock(M.left(a) / 1000)} LEFT?`,
            body: h("p", { class: "muted", style: { margin: 0 } }, "The clock stops and you score it next: yourself first, then Claude. It's a rated first attempt either way."),
            actions: [
              { label: "KEEP GOING", kind: "ghost" },
              {
                label: "END INTERVIEW",
                onClick: () => {
                  flushCode();
                  if (M.end()) showDebrief();
                },
              },
            ],
          });
        };

        // two columns on wide screens; on phones the columns dissolve (display: contents) and the cards reorder so START
        // (the Claude card) comes first, then the think-aloud box and the code, and END last
        root.appendChild(
          h(
            "div",
            { class: "mk-grid mt" },
            h(
              "div",
              { class: "stack mk-col" },
              h(
                "div",
                { class: "card card--accent mk-say-card" },
                h("div", { class: "row row--between" }, h("div", { class: "label label--red" }, "THINK ALOUD · SAY IT, THEN TYPE THE GIST"), count),
                h("div", { class: "mk-say-row mt-s" }, say, h("button", { class: "btn btn--sm btn--cyan", onclick: addLine }, "ADD LINE")),
                h("p", { class: "muted mk-note" }, "Enter adds the line. Keep talking out loud as you type: speaking while you think is the skill. There's no speech recognition here, so nothing is recorded."),
                logBox,
              ),
              h(
                "div",
                { class: "card card--flat mk-code-card" },
                h("div", { class: "row row--between" }, h("div", { class: "label" }, "YOUR CODE · PYTHON"), h("a", { class: "label label--cyan link-tap", href: OPT.util.lcUrl(p.slug), target: "_blank", rel: "noopener" }, "RUN IT ON LEETCODE ↗")),
                code,
                h("div", { class: "row mt-s", style: { gap: "8px" } }, h("button", { class: "btn btn--sm btn--dark", onclick: () => OPT.ui.copyText(code.value, "YOUR CODE", "Paste it into LeetCode to run it.") }, "COPY MY CODE"), h("span", { class: "muted mk-note" }, "Tab = 4 spaces. Esc, then Tab, leaves the box.")),
              ),
            ),
            h(
              "div",
              { class: "stack mk-col" },
              h(
                "div",
                { class: "card card--flat mk-claude-card" },
                h("div", { class: "row row--between" }, h("div", { class: "label label--cyan" }, "CLAUDE AS INTERVIEWER"), hintLbl),
                h("div", { class: "row mk-chips mt-s" }, h("span", { class: `chip diff-${p.difficulty}` }, p.difficulty), h("span", { class: "chip" }, String(p.rating)), h("span", { class: "chip chip--amber", title: "Topic and pattern come back when you finish" }, "PATTERN HIDDEN")),
                h("p", { class: "muted mk-note mt-s" }, "Each button copies a prompt to paste into Claude; nothing is sent from here. START has Claude present the problem. The full statement is on LeetCode too."),
                h("div", { class: "mk-prompts mt-s" }, btn("start", "START", "btn--cyan"), btn("stuck", "I'M STUCK"), btn("check", "CHECK MY APPROACH"), btn("wrap", "WRAP UP"), btn("score", "SCORE ME")),
                h("p", { class: "muted mk-note mt-s" }, "I'M STUCK asks for the smallest hint and logs it: hints count against you, as in a real interview."),
                h("div", { class: "mt-s" }, h("a", { class: "label label--cyan link-tap", href: OPT.util.lcUrl(p.slug), target: "_blank", rel: "noopener" }, "OPEN THE PROBLEM ON LEETCODE ↗")),
              ),
              h("div", { class: "card card--flat mk-end-card" }, h("div", { class: "label" }, "DONE EARLY?"), h("p", { class: "muted mk-note mt-s" }, "Ending stops the clock. You score it straight after."), h("button", { class: "btn btn--ghost btn--block mt-s", onclick: confirmEnd }, "END INTERVIEW")),
            ),
          ),
        );
        paintLog();
        paintHints();

        let prevLeft = null;
        let prevPhase = null;
        const tick = () => {
          const a = M.active();
          if (!a) return route();
          const left = M.left(a);
          if (left <= 0 || a.endedAt) {
            flushCode();
            M.settle();
            OPT.sfx.play("lock");
            OPT.ui.toast("TIME'S UP", "amber", 4200, "Score yourself first, then ask Claude.");
            return showDebrief();
          }
          for (const m of MOCK.WARN) {
            if (prevLeft != null && prevLeft > m * 60000 && left <= m * 60000) {
              OPT.sfx.play("tick");
              OPT.ui.toast(`${m} MINUTE${m > 1 ? "S" : ""} LEFT`, "amber", 3400, m === 15 ? "Get a working version down, then improve it." : m === 5 ? "Test it: dry-run an example and say the complexity." : "Wrap up out loud: what works, what you'd do next.");
            }
          }
          prevLeft = left;
          const cur = strip.paint(M.elapsed(a) / 1000);
          if (prevPhase != null && cur.i !== prevPhase) {
            OPT.sfx.play("select");
            OPT.ui.toast(`${cur.phase.name} · ≈${cur.phase.min} MIN`, "cyan", 3600, cur.phase.say);
          }
          prevPhase = cur.i;
          clock.textContent = fmtClock(left / 1000);
          clock.classList.toggle("late", left < 15 * 60000);
          under.textContent = `LEFT · ${cur.phase.name}`;
        };
        tick();
        timer = setInterval(tick, 1000);
      }

      /* ---------------- the rubric grid ---------------- */
      function rubric(who, scores, locked, onPick) {
        return h(
          "div",
          { class: `mk-rubric is-${who}` },
          AXES.map((ax) =>
            h(
              "div",
              { class: "mk-axis" },
              h("div", { class: "mk-axis-head" }, h("div", { class: `label${who === "claude" ? " label--cyan" : ""}` }, ax.name), h("div", { class: "muted mk-axis-what" }, ax.what)),
              h(
                "div",
                { class: "mk-levels", role: "radiogroup", "aria-label": `${ax.name}: ${who === "claude" ? "Claude's score" : "your score"}` },
                ax.levels.map((txt, i) => {
                  const n = i + 1;
                  const on = !!scores && scores[ax.id] === n;
                  return h(
                    "button",
                    { type: "button", class: `option mk-lvl${on ? " selected" : ""}`, role: "radio", "aria-checked": on ? "true" : "false", disabled: locked, onclick: () => !locked && onPick(ax.id, n) },
                    h("span", { class: "key" }, String(n)),
                    h("span", { class: "mk-lvl-txt" }, txt),
                  );
                }),
              ),
            ),
          ),
        );
      }
      /* ---------------- debrief: score it, then the outcome ---------------- */
      function showDebrief() {
        reset();
        M.settle();
        const a0 = M.active();
        if (!a0) return route();
        const p = byId[a0.pid];
        const used = Math.round(M.elapsed(a0) / 1000);
        root.appendChild(
          h(
            "div",
            { class: "result-banner fade-up" },
            h("div", { class: "result-word mid", style: { fontSize: "clamp(56px, 10vw, 120px)" } }, a0.reason === "time" ? "TIME'S UP" : "INTERVIEW OVER"),
            h("div", { class: "label" }, `#${p.id} ${p.title.toUpperCase()} · ${fmtClock(used)} OF ${fmtClock(a0.ms / 1000)} · ${plural((a0.log || []).length, "LINE")} · ${plural(a0.hints || 0, "HINT")}`),
          ),
        );
        const am = () => M.active();
        const repaint = [];
        const paintAll = () => repaint.forEach((f) => f());

        /* 1 · self */
        const selfBody = h("div");
        const selfChip = h("span", { class: "label" });
        repaint.push(() => {
          const a = am();
          const locked = M.selfLocked(a);
          selfChip.textContent = locked ? "LOCKED · CLAUDE'S SCORES ARE IN" : M.complete(a.self) ? "✓ ALL FOUR SCORED" : `${AXES.filter((x) => a.self && okScore(a.self[x.id])).length}/4`;
          selfChip.className = `label ${locked ? "label--cyan" : M.complete(a.self) ? "label--mint" : "label--amber"}`;
          selfBody.replaceChildren(
            rubric("self", a.self, locked, (axis, n) => {
              if (!M.setScore("self", axis, n)) return;
              OPT.sfx.play("select");
              paintAll();
            }),
          );
        });

        /* 2 · Claude (optional) */
        const paste = h("input", { class: "input", placeholder: "Paste Claude's last line: SCORES: COMMUNICATION 3, PROBLEM SOLVING 2, …", "aria-label": "Claude's SCORES line" });
        const useBtn = h(
          "button",
          {
            class: "btn btn--sm btn--cyan",
            onclick: () => {
              const sc = M.parseScores(paste.value);
              if (!sc) {
                OPT.sfx.play("wrong");
                return OPT.ui.toast("NO SCORES FOUND", "amber", 3200, "Paste the line that starts with SCORES:, or click the four scores below.");
              }
              if (!M.setClaude(sc)) return;
              OPT.sfx.play("lock");
              paste.value = "";
              paintAll();
            },
          },
          "USE IT",
        );
        paste.addEventListener("keydown", (e) => e.key === "Enter" && useBtn.click());
        const claudeTop = h(
          "div",
          { class: "stack", style: { gap: "10px" } },
          h("p", { class: "muted mk-note", style: { margin: 0 } }, "Copy SCORE ME into the same Claude chat: it carries your think-aloud log and code. Then paste its SCORES line here, or click the scores."),
          h(
            "div",
            null, // not a .row: a lone filled button in a .row gets the screen's main-action aura (depth.css), and FINISH has it
            h(
              "button",
              {
                class: "btn btn--sm btn--dark",
                onclick: () => {
                  OPT.sfx.play("click");
                  const pr = M.prompts(am(), p).find((x) => x.id === "score");
                  OPT.ui.copyText(pr.text, "SCORE ME", "Paste it into the same chat as the interview.");
                },
              },
              "COPY SCORE ME",
            ),
          ),
          h("div", { class: "mk-say-row" }, paste, useBtn),
        );
        const claudeBody = h("div");
        const claudeChip = h("span", { class: "label" });
        const claudeCard = h("div", { class: "card card--flat mk-step" }, h("div", { class: "row row--between" }, h("div", { class: "label label--cyan" }, "2 · CLAUDE'S SCORES · OPTIONAL"), claudeChip), claudeTop, claudeBody);
        repaint.push(() => {
          const a = am();
          const ready = M.complete(a.self);
          claudeCard.classList.toggle("is-off", !ready);
          claudeTop.querySelectorAll("button, input").forEach((el) => (el.disabled = !ready));
          claudeChip.textContent = !ready ? "AFTER YOUR OWN" : M.complete(a.claude) ? "✓ IN" : "SKIP IT IF YOU LIKE";
          claudeChip.className = `label ${M.complete(a.claude) ? "label--mint" : ""}`;
          const parts = [
            rubric("claude", a.claude, !ready, (axis, n) => {
              if (!M.setScore("claude", axis, n)) return;
              OPT.sfx.play("select");
              paintAll();
            }),
          ];
          if (ready && any(a.claude)) parts.push(gapTable(a.self, a.claude)); // (replaceChildren would print a null as "null")
          claudeBody.replaceChildren(...parts);
        });

        /* 3 · outcome */
        const outBody = h("div", { class: "stack", style: { gap: "8px" } });
        repaint.push(() => {
          const a = am();
          const off = !M.complete(a.self);
          outBody.replaceChildren(
            ...OUTCOMES.map((o) =>
              h(
                "button",
                {
                  class: `option mk-out${a.outcome === o.id ? " selected" : ""}`,
                  disabled: off,
                  "aria-pressed": a.outcome === o.id ? "true" : "false",
                  onclick: () => {
                    if (!M.setOutcome(o.id)) return;
                    OPT.sfx.play("select");
                    paintAll();
                  },
                },
                h("span", { class: `mk-out-name is-${o.kind}` }, o.label),
                h("span", { class: "mk-lvl-txt" }, o.desc),
              ),
            ),
            h("p", { class: "muted mk-note", style: { margin: "4px 0 0" } }, (a.hints || 0) ? `${plural(a.hints, "hint")} taken: a solve after hints is capped as in Ranked (1 → 75%, 2 → 55%, 3 or more → 35%). PARTIAL scores 35%, NOT SOLVED 0, and both become an upsolve.` : "No hints taken. PARTIAL scores 35% for your rating, NOT SOLVED 0, and both become an upsolve for your next training day."),
          );
        });

        /* 4 · name the pattern (optional, before the reveal) */
        const patBody = h("div");
        repaint.push(() => {
          const a = am();
          const R = OPT.ranked;
          const choices = R && R.patternChoices ? R.patternChoices(p, a.patSeed || p.id) : [];
          if (!choices.length) return patBody.replaceChildren(h("p", { class: "muted mk-note" }, "This problem has no pattern family to name."));
          patBody.replaceChildren(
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
                    onclick: () => {
                      if (!M.setPick(f.id)) return;
                      OPT.sfx.play("select");
                      paintAll();
                    },
                  },
                  f.name,
                ),
              ),
            ),
            h("p", { class: "muted mk-note", style: { margin: "8px 0 0" } }, a.pick ? "Locked in when you finish. It counts toward Career's pattern hit rate." : "Optional: name it before the reveal and it counts toward Career's pattern hit rate."),
          );
        });

        const fin = h("button", { class: "btn btn--xl", onclick: finish }, "FINISH · REVEAL");
        const finNote = h("div", { class: "muted mk-note", style: { textAlign: "center" } });
        repaint.push(() => {
          const a = am();
          const ok = M.complete(a.self) && !!outcomeOf(a.outcome);
          fin.disabled = !ok;
          finNote.textContent = ok ? "Records it in Ranked as a rated first attempt, then reveals the pattern." : !M.complete(a.self) ? "Score all four axes yourself first." : "Then pick the outcome.";
        });
        function finish() {
          const out = M.finish();
          if (!out) return;
          OPT.sfx.play(out.entry.outcome === "solved" ? "correct" : "wrong");
          showResults(out.entry, true, out.r);
        }

        root.appendChild(
          h(
            "div",
            { class: "stack mt-l mk-debrief" },
            h("div", { class: "card card--flat mk-step" }, h("div", { class: "row row--between" }, h("div", { class: "label label--red" }, "1 · SCORE YOURSELF FIRST"), selfChip), h("p", { class: "muted mk-note" }, "Before Claude does: comparing the two shows how well you read yourself. One click per row."), selfBody),
            claudeCard,
            h("div", { class: "card card--flat mk-step" }, h("div", { class: "label" }, "3 · OUTCOME"), outBody),
            h("div", { class: "card card--flat mk-step" }, h("div", { class: "label" }, "4 · NAME THE PATTERN · OPTIONAL"), h("p", { class: "muted mk-note" }, "Which pattern cracks it? The labels come back after you finish."), patBody),
            // a .row holding only FINISH gets the main-action aura, and loses it while FINISH is disabled (depth.css)
            h("div", { class: "stack", style: { alignItems: "center", gap: "8px" } }, h("div", { class: "row", style: { justifyContent: "center" } }, fin), finNote),
          ),
        );
        paintAll();
      }

      /* ---------------- results: rated, upsolve, the reveal ---------------- */
      function showResults(x, isLive, r) {
        reset();
        const p = byId[x.pid];
        const o = outcomeOf(x.outcome) || OUTCOMES[2];
        const used = Math.round((x.endedAt - x.startedAt) / 1000);
        const cls = x.outcome === "solved" ? (x.hints ? "mid" : "win") : x.outcome === "partial" ? "mid" : "loss";
        if (isLive && x.outcome === "solved") setTimeout(() => OPT.ui.burst(innerWidth / 2, 220), 300);
        const R = OPT.ranked;
        root.appendChild(
          h(
            "div",
            { class: "result-banner fade-up" },
            h("div", { class: `result-word ${cls}`, style: { fontSize: "clamp(56px, 10vw, 130px)" } }, o.label),
            h("div", { class: "label" }, `MOCK INTERVIEW · ${R && R.dayWord ? R.dayWord(x.day).toUpperCase() : x.day} · #${x.pid} ${p ? p.title.toUpperCase() : ""} · ${fmtClock(used)} · ${plural(x.hints || 0, "HINT")} · ${x.rated ? "RATED" : "UNRATED"}`),
          ),
        );
        const topicName = OPT.topic(x.topic).name.toUpperCase();
        const ratingCard = x.rated
          ? OPT.ui.ratingDelta({ topic: x.topic, before: x.before, after: x.after, delta: x.delta }, `${topicName} RATING · FIRST ATTEMPT${x.score != null ? ` · SCORE ${Math.round(x.score * 100)}%` : ""}`)
          : h("div", { class: "card card--flat", style: { borderTop: "3px solid var(--cyan)" } }, h("div", { class: "label" }, `${topicName} RATING`), h("div", { class: "display cyan", style: { fontSize: "40px" } }, "UNRATED"), h("p", { class: "muted mk-note" }, "Played before this interview, so it wasn't a first attempt."));
        const next = x.upsolve
          ? h("div", { class: "card card--amber mk-next" }, h("div", { class: "label label--amber" }, "UPSOLVE"), h("div", { class: "display amber", style: { fontSize: "40px" } }, R ? R.dayWord(x.upsolve.due).toUpperCase() : x.upsolve.due), h("p", { class: "muted mk-note" }, "It waits in Review's UPSOLVE tab for your next training day and opens straight into Editorial mode, then joins the rematch ladder."))
          : h("div", { class: "card card--flat mk-next", style: { borderTop: "3px solid var(--mint)" } }, h("div", { class: "label" }, "NEXT"), h("div", { class: "display mint", style: { fontSize: "40px" } }, "REMATCH"), h("p", { class: "muted mk-note" }, x.outcome === "solved" ? "Solved: it comes back as a spaced rematch like any first attempt." : "It comes back as a normal rematch."));
        root.appendChild(h("div", { class: "grid mk-res-grid mt-l" }, ratingCard, h("div", { class: "card card--flat" }, h("div", { class: "label label--cyan" }, "RUBRIC · YOU vs CLAUDE"), gapTable(x.self, x.claude)), next));

        // the reveal: the call, the pattern, the key idea
        const fam = p ? famOf(p) : null;
        const said = x.pick ? famsOf().find((f) => f.id === x.pick) : null;
        const verdict = !fam ? null : said && said.id === fam.id ? h("div", { class: "pat-verdict is-ok" }, h("span", { class: "label label--mint" }, "✓ YOU NAMED IT"), h("span", null, ` ${fam.name}`)) : h("div", { class: "pat-verdict is-miss" }, h("span", { class: "label label--red" }, said ? "✗ PATTERN CALL" : "NO PATTERN CALL"), h("span", null, said ? ` You said ${said.name}: it's ${fam.name}.` : ` It's ${fam.name}.`), h("div", { class: "muted pat-signal" }, `The signal: ${fam.signal}`));
        root.appendChild(
          h(
            "div",
            { class: "grid grid-2 mt" },
            p
              ? h(
                  "div",
                  { class: "card card--accent" },
                  verdict,
                  h("div", { class: `label label--red${verdict ? " mt" : ""}` }, "THE REVEAL"),
                  h("div", { class: "row mt-s" }, h("span", { class: "chip", style: { "--c": OPT.topic(p.topic).color } }, OPT.topic(p.topic).name), p.episode && OPT_DATA.episodes && OPT_DATA.episodes[p.episode] ? h("span", { class: "chip chip--cyan" }, OPT_DATA.episodes[p.episode].code) : null),
                  h("div", { class: "h3 mt-s" }, p.pattern),
                  h("p", { html: OPT.ui.inlineCode(p.insight || "") }),
                )
              : h("div", { class: "card card--flat empty" }, "This problem is no longer in the bank."),
            h(
              "div",
              { class: "card card--flat stack" },
              h("div", { class: "label" }, "AFTER THE INTERVIEW"),
              h("p", { class: "muted mk-note", style: { margin: 0 } }, x.outcome === "solved" ? "Now a full code review is fine: ask for one, or teach it back." : "Before the upsolve: a code review now is fine, and teaching it back makes the idea stick."),
              p && R && R.coachPrompts ? h("div", { class: "row" }, R.coachPrompts(p, null, "after").map((c) => h("button", { class: "btn btn--sm btn--dark", title: c.text, onclick: () => OPT.ui.copyText(c.text, c.label, "Paste it into Claude.") }, c.label))) : null,
              h("div", { class: "label mt-s" }, `${plural(x.lines || 0, "THINK-ALOUD LINE")} · ${plural(x.codeLines || 0, "LINE")} OF CODE${x.xp ? ` · +${x.xp} XP INTERVIEW BONUS` : ""}`),
            ),
          ),
        );
        root.appendChild(
          h(
            "div",
            { class: "row mt-l", style: { justifyContent: "center" } },
            h("button", { class: "btn btn--lg", onclick: () => OPT.go("career") }, "CAREER"),
            h("button", { class: "btn btn--ghost btn--lg", onclick: () => OPT.go("ranked") }, "RANKED"),
            h("button", { class: "btn btn--ghost btn--lg", onclick: () => OPT.go("lobby") }, "LOBBY"),
          ),
        );
        void r;
      }
    },
  });
})();
