/* =====================================================================
   OPTIMAL// core
   Namespace, utilities, persistent store, Elo + rank tiers, spaced
   repetition, synthesized sound, router and shared UI widgets.
   Classic script (no modules) so the site also works from file://.
   ===================================================================== */
(function () {
  "use strict";
  const OPT = (window.OPT = window.OPT || {});
  const DATA = (window.OPT_DATA = window.OPT_DATA || {});
  OPT.data = DATA;

  /* ------------------------------------------------------------------ *
   * Utilities                                                           *
   * ------------------------------------------------------------------ */
  const U = (OPT.util = {});

  /** Hyperscript: h("div", {class:"x", onclick: fn, style:{...}, html:"<b>"}, child, ...) */
  U.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v === undefined || v === null || v === false) continue;
        if (k === "class") el.className = v;
        else if (k === "style" && typeof v === "object") {
          // custom properties (--c, --mc …) need setProperty; plain assignment silently drops them
          for (const sk in v) {
            if (v[sk] === undefined || v[sk] === null) continue;
            if (sk.startsWith("--")) el.style.setProperty(sk, v[sk]);
            else el.style[sk] = v[sk];
          }
        }
        else if (k === "html") el.innerHTML = v;
        else if (k === "dataset") Object.assign(el.dataset, v);
        else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) el.setAttribute(k, "");
        else el.setAttribute(k, v);
      }
    }
    U.append(el, kids);
    return el;
  };
  U.append = function (el, kids) {
    for (const c of kids.flat(Infinity)) {
      if (c === null || c === undefined || c === false) continue;
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  };
  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  U.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.fmtInt = (n) => Math.round(n).toLocaleString("en-US");
  U.pct = (x) => `${Math.round(x * 100)}%`;
  U.uid = () => Math.random().toString(36).slice(2, 10);
  U.escape = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  U.fmtClock = (sec) => {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };
  U.todayKey = (d) => {
    d = d || new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  U.keyToDate = (k) => {
    const [y, m, d] = k.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  U.addDays = (key, n) => {
    const d = U.keyToDate(key);
    d.setDate(d.getDate() + n);
    return U.todayKey(d);
  };
  U.daysBetween = (a, b) => Math.round((U.keyToDate(b) - U.keyToDate(a)) / 86400000);
  U.rng = (seed) => {
    let t = seed >>> 0;
    return function () {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.shuffle = (arr, rnd) => {
    const a = arr.slice();
    rnd = rnd || Math.random;
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  U.pick = (arr, rnd) => arr[Math.floor((rnd || Math.random)() * arr.length)];
  U.timeAgo = (t) => {
    const s = (Date.now() - t) / 1000;
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  };
  U.copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text); // needs a secure context (localhost / https)
      return true;
    } catch (e) {
      // plain-http LAN address on a phone: no Clipboard API → legacy copy (works on iOS with readonly + range)
      const ta = U.h("textarea", { readonly: true, style: { position: "fixed", top: "0", left: "0", opacity: "0", fontSize: "16px", pointerEvents: "none" } });
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        ta.setSelectionRange(0, text.length);
      } catch (_) {}
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (_) {}
      ta.remove();
      return ok;
    }
  };
  U.debounce = (fn, ms) => {
    let t;
    return (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
  };
  U.lcUrl = (slug) => `https://leetcode.com/problems/${slug}/`;

  /** Python syntax highlighting → HTML (spans with classes k b f n s c d p). */
  const KW = new Set(
    "def return if elif else for while in not and or is None True False import from as class lambda pass break continue with yield global nonlocal try except finally raise del assert".split(" "),
  );
  const BI = new Set(
    "len range min max sum print enumerate list dict set float int str sorted abs any all zip map filter self cache lru_cache tuple reversed heapq deque defaultdict Counter".split(" "),
  );
  U.highlightPy = function (code) {
    return code
      .split("\n")
      .map((line) => {
        let out = "";
        let i = 0;
        let prev = "";
        while (i < line.length) {
          const ch = line[i];
          const rest = line.slice(i);
          if (ch === "#") {
            out += `<span class="c">${U.escape(rest)}</span>`;
            break;
          }
          if (ch === "'" || ch === '"') {
            let j = i + 1;
            while (j < line.length && line[j] !== ch) j += line[j] === "\\" ? 2 : 1;
            out += `<span class="s">${U.escape(line.slice(i, j + 1))}</span>`;
            i = j + 1;
            continue;
          }
          let m;
          if (ch === "@" && (m = /^@[A-Za-z_][\w.]*/.exec(rest))) {
            out += `<span class="d">${m[0]}</span>`;
            i += m[0].length;
            continue;
          }
          if ((m = /^\d+(\.\d+)?/.exec(rest)) && !/[A-Za-z_]/.test(line[i - 1] || "")) {
            out += `<span class="n">${m[0]}</span>`;
            i += m[0].length;
            continue;
          }
          if ((m = /^[A-Za-z_]\w*/.exec(rest))) {
            const w = m[0];
            let cls = "";
            if (KW.has(w)) cls = "k";
            else if (prev === "def" || prev === "class") cls = "f";
            else if (BI.has(w)) cls = "b";
            else if (line[i + w.length] === "(") cls = "f";
            out += cls ? `<span class="${cls}">${w}</span>` : w;
            prev = w;
            i += w.length;
            continue;
          }
          if (/\s/.test(ch)) {
            out += ch;
            i++;
            continue;
          }
          out += `<span class="p">${U.escape(ch)}</span>`;
          i++;
        }
        return out;
      })
      .join("\n");
  };

  /* ------------------------------------------------------------------ *
   * Event bus                                                           *
   * ------------------------------------------------------------------ */
  const listeners = {};
  OPT.bus = {
    on(evt, fn) {
      (listeners[evt] = listeners[evt] || []).push(fn);
      return () => OPT.bus.off(evt, fn);
    },
    off(evt, fn) {
      listeners[evt] = (listeners[evt] || []).filter((f) => f !== fn);
    },
    emit(evt, data) {
      (listeners[evt] || []).slice().forEach((f) => {
        try {
          f(data);
        } catch (e) {
          console.error(e);
        }
      });
    },
  };

  /* ------------------------------------------------------------------ *
   * Topics & rank tiers (named after complexity classes)               *
   * ------------------------------------------------------------------ */
  OPT.TOPICS = [
    { id: "recursion", name: "Recursion", short: "REC", color: "#4FD1FF" },
    { id: "backtracking", name: "Backtracking", short: "BKT", color: "#B9A3FF" },
    { id: "dp", name: "Dynamic Programming", short: "DP", color: "#FFC24B" },
    { id: "greedy", name: "Greedy", short: "GRD", color: "#3EF0B8" },
    { id: "trees", name: "Trees", short: "TRE", color: "#FF8A5B" },
    { id: "foundations", name: "Foundations", short: "FND", color: "#ECE8E1" },
  ];
  OPT.topic = (id) => OPT.TOPICS.find((t) => t.id === id) || { id, name: id, short: id.slice(0, 3).toUpperCase(), color: "#93A4B3" };
  /** Season episode ids in order (ep01 … ep05 = Season 01, ep06 … = Season 02) — derived from whatever
   *  data/episodes/*.js files are loaded. Boss Raid build-up videos (series "raids") are NOT part of any season:
   *  the curriculum, the plan, the lobby and matchmaking all iterate this list, so they never see them. */
  const isRaidVideo = (id) => ((DATA.episodes || {})[id] || {}).series === "raids";
  OPT.episodeIds = () => Object.keys(DATA.episodes || {}).filter((id) => !isRaidVideo(id)).sort();
  /** Boss Raid build-up videos (raid01, …) — their own group on the Briefings page. */
  OPT.raidVideoIds = () => Object.keys(DATA.episodes || {}).filter(isRaidVideo).sort();
  /** The build-up video for a raid id ("fence" → "raid01"), or null. */
  OPT.raidVideoFor = (raidId) => OPT.raidVideoIds().find((id) => DATA.episodes[id].raid === raidId) || null;
  /** Seasons in order. An episode without a `series` is Season 01. `upcoming` = the next planned episodes
   *  (docs/CURRICULUM.md), shown dimmed on the lobby's season track until they exist. */
  OPT.SEASONS = [
    {
      id: "season01",
      code: "SEASON 01",
      name: "FROM RECURSION TO GREEDY",
      short: "RECURSION → DP → GREEDY",
      lead: "Five episodes, each harder than the last. Every briefing pauses itself to quiz you — answer before the explanation plays. Short, segmented, interactive: that's what the research says actually sticks.",
    },
    {
      id: "season02",
      code: "SEASON 02",
      name: "PATTERNS, TREES & GRAPHS",
      short: "LINEAR PATTERNS → TREES → GRAPHS",
      lead: "The interview patterns in the order the major roadmaps teach them: linear patterns first, then trees and graphs. Every episode runs the solver's loop — constraints, brute force, small cases, reduce, prove, template, stress test. New episodes land here as they're made.",
      upcoming: [
        { num: 13, title: "Order of Operations" },
        { num: 14, title: "Who's Connected?" },
        { num: 15, title: "The Weighted Road" },
        { num: 16, title: "Two Strings, One Table" },
        { num: 17, title: "Knapsack & Interval DP" },
        { num: 18, title: "Intervals & Sweep" },
        { num: 19, title: "Bits" },
      ],
    },
  ];
  OPT.seasonOf = (id) => ((DATA.episodes || {})[id] || {}).series || "season01";
  OPT.seasonEpisodeIds = (season) => OPT.episodeIds().filter((id) => OPT.seasonOf(id) === season);
  /** An episode's own number from its id ("ep06" → 6). */
  OPT.episodeNum = (id) => Number(String(id).replace(/\D/g, "")) || 0;

  const ELO = (OPT.elo = {});
  ELO.TIERS = [
    { min: -Infinity, name: "O(n!)", word: "FACTORIAL", color: "#7A8794" },
    { min: 1000, name: "O(2ⁿ)", word: "EXPONENTIAL", color: "#C08457" },
    { min: 1200, name: "O(n³)", word: "CUBIC", color: "#C9CED6" },
    { min: 1400, name: "O(n²)", word: "QUADRATIC", color: "#F2C14E" },
    { min: 1600, name: "O(n log n)", word: "LINEARITHMIC", color: "#4FD1FF" },
    { min: 1800, name: "O(n)", word: "LINEAR", color: "#3EF0B8" },
    { min: 2000, name: "O(log n)", word: "LOGARITHMIC", color: "#B9A3FF" },
    { min: 2200, name: "O(1)", word: "CONSTANT", color: "#FF4655" },
  ];
  /** Probability of solving a problem of difficulty d at rating r (Elo logistic). */
  ELO.expected = (r, d) => 1 / (1 + Math.pow(10, (d - r) / 400));
  /** Difficulty that gives win probability p at rating r. */
  ELO.difficultyFor = (r, p) => r + 400 * Math.log10(1 / p - 1);
  ELO.K = (games) => (games < 5 ? 64 : games < 15 ? 44 : games < 40 ? 30 : 22); // legacy ladder (ranked now uses V2)
  /* Elo v2 (docs/research/B_adaptive_practice.md §2.2): K follows a per-topic uncertainty u ∈ [0, 1] that starts
     at 1, falls by 1/40 per rated first attempt and re-opens by 1/30 per day away (Klinkenberg et al. 2011):
     K = 64 when new → 53 after 10 games → 42 after 20 → 20 after 40; a 15-day break re-opens a settled K to 42. */
  ELO.V2 = { KMAX: 64, KMIN: 20, PER_GAME: 1 / 40, PER_DAY: 1 / 30 };
  ELO.kFromU = (u) => ELO.V2.KMIN + (ELO.V2.KMAX - ELO.V2.KMIN) * U.clamp(u, 0, 1);
  ELO.tierOf = function (r) {
    let idx = 0;
    for (let i = 0; i < ELO.TIERS.length; i++) if (r >= ELO.TIERS[i].min) idx = i;
    const tier = ELO.TIERS[idx];
    const lo = idx === 0 ? 800 : tier.min;
    const hi = idx === ELO.TIERS.length - 1 ? tier.min + 400 : ELO.TIERS[idx + 1].min;
    const prog = U.clamp((r - lo) / (hi - lo), 0, 0.999);
    const div = idx === ELO.TIERS.length - 1 ? "" : ["I", "II", "III"][Math.floor(prog * 3)];
    return {
      tier,
      index: idx,
      division: div,
      label: div ? `${tier.name} · ${div}` : tier.name,
      progress: prog,
      next: ELO.TIERS[idx + 1] || null,
      toNext: ELO.TIERS[idx + 1] ? ELO.TIERS[idx + 1].min - r : 0,
    };
  };

  /* ------------------------------------------------------------------ *
   * Rematch ladder + interval calibration (research C F6, B §2.1.6).    *
   * Pure helpers (no state, no DOM) so normalize() can migrate older    *
   * saves and tools/check_rematch.js can test them in Node; OPT.srs     *
   * applies them to "p:<pid>" cards.                                    *
   * · Ladder: a RUNG is a clean solve (grade Good/Easy, no hints) of a  *
   *   rematch that was due, on a day not already on the ladder. 3 rungs *
   *   RETIRE the problem: it leaves the queue, the card stays. A miss   *
   *   (Again) restarts the ladder and brings a retired problem back; a  *
   *   pass that wasn't clean (Hard) neither climbs nor drops. [ours]    *
   * · Calibration: FSRS's defaults were fitted on flashcards, not       *
   *   re-solves. Every 20 rematch reviews, compare its mean predicted   *
   *   recall with the actual pass rate (grade ≥ Hard); more than 0.10   *
   *   apart → new rematch intervals × 0.8 or × 1.2, kept in [0.5, 2].   *
   * ------------------------------------------------------------------ */
  const LADDER = { RUNGS: 3, WINDOW: 20, BAND: 0.1, DOWN: 0.8, UP: 1.2, MIN: 0.5, MAX: 2, KEEP: 24 };
  const r3 = (x) => (x == null ? null : Math.round(x * 1000) / 1000);
  /** ranked/rematch score → review grade (0 Again · 1 Hard · 2 Good · 3 Easy); see SRS.gradeFromScore */
  function gradeOfScore(score) {
    return score >= 0.95 ? 2 : score >= 0.7 ? 1 : 0;
  }
  /** Interview-like target times per difficulty, in minutes (research B §2.1.4 [ours]). */
  const TARGET_MIN = { Easy: 20, Medium: 35, Hard: 50 };
  const targetSec = (difficulty) => (TARGET_MIN[difficulty] || TARGET_MIN.Medium) * 60;
  /** The full outcome → grade table (research B §2.1.4): a clean solve slower than 1.5 × the target time is Hard; a
   *  clean one within 0.6 × the target that the learner says felt easy is Easy; otherwise the score decides. */
  function gradeOfResult(score, seconds, difficulty, feltEasy) {
    const g = gradeOfScore(score);
    if (g < 2 || !(seconds > 0)) return g;
    if (seconds > 1.5 * targetSec(difficulty)) return 1;
    return feltEasy && seconds <= 0.6 * targetSec(difficulty) ? 3 : 2;
  }
  /** One review's effect on a problem card's ladder.
   *  card {clean: [days], retired, retiredOn} · r {grade 0–3, hints, day, elapsed: days since the previous review (null for
   *  the first attempt), due: was it a scheduled rematch?} → {clean, retired, retiredOn, step}
   *  step: first · miss · reset · unretire · assisted · early · rung · retire · retired */
  function ladderStep(card, r) {
    const out = { clean: Array.isArray(card && card.clean) ? card.clean.slice() : [], retired: !!(card && card.retired), retiredOn: (card && card.retiredOn) || null, step: "" };
    if (!(r.grade >= 1)) {
      out.step = out.retired ? "unretire" : out.clean.length ? "reset" : "miss";
      return Object.assign(out, { clean: [], retired: false, retiredOn: null });
    }
    if (out.retired) out.step = "retired"; // a replay of a retired problem that passed: logged, still retired
    else if (r.elapsed == null) out.step = "first"; // the first attempt enrols the problem; only rematches climb
    else if (r.grade < 2 || r.hints > 0) out.step = "assisted"; // passed, not clean: no rung, no reset
    else if (!r.due || !(r.elapsed >= 1) || out.clean.includes(r.day)) out.step = "early"; // replayed before it was due
    else {
      out.clean.push(r.day);
      out.step = out.clean.length >= LADDER.RUNGS ? "retire" : "rung";
      if (out.step === "retire") Object.assign(out, { retired: true, retiredOn: r.day });
    }
    return out;
  }
  /** write a ladderStep() result onto a card (no `retired` key unless it is retired) */
  function setLadder(it, l) {
    it.clean = l.clean.slice(-LADDER.RUNGS);
    if (l.retired) Object.assign(it, { retired: true, retiredOn: l.retiredOn });
    else {
      delete it.retired;
      delete it.retiredOn;
    }
    return it;
  }
  /** A card from before the ladder rebuilds it from its match history: the first match enrolled the problem, each later one
   *  was a review, and only rematches launched from the Review page (it lists due ones) can climb. */
  function ladderFromHistory(ms) {
    let card = { clean: [] };
    let prev = null;
    ms.filter((m) => m && typeof m.score === "number" && m.t)
      .sort((a, b) => a.t - b.t)
      .forEach((m) => {
        const day = U.todayKey(new Date(m.t));
        card = ladderStep(card, { grade: gradeOfScore(m.score), hints: m.hints || 0, day, elapsed: prev ? U.daysBetween(prev, day) : null, due: !!m.rematch });
        prev = day;
      });
    return card;
  }
  /** a review log row that can calibrate: a rematch, a real grade (migrated rows are 0) and FSRS's predicted recall then */
  const calRow = (e) => !!e && typeof e.id === "string" && e.id.startsWith("p:") && e.grade >= 1 && typeof e.R === "number";
  /** a clean calibration record {mult, done: rows already checked, checks: [...]}; `rows` caps `done` */
  function normCal(c, rows) {
    c = c && typeof c === "object" ? c : {};
    const mult = typeof c.mult === "number" && isFinite(c.mult) ? U.clamp(c.mult, LADDER.MIN, LADDER.MAX) : 1;
    let done = typeof c.done === "number" && isFinite(c.done) && c.done > 0 ? Math.floor(c.done) : 0;
    if (rows != null) done = Math.min(done, rows);
    const ok = (x) => !!x && ["predicted", "actual", "factor", "mult", "n"].every((k) => typeof x[k] === "number" && isFinite(x[k]));
    const checks = Array.isArray(c.checks) ? c.checks.filter(ok).slice(-LADDER.KEEP) : [];
    return { mult, done, checks };
  }
  /** cal + every calibration row so far (oldest first) → a new cal with one check per complete window of 20 */
  function calibrate(cal, rows, day) {
    const c = normCal(cal);
    while (rows.length - c.done >= LADDER.WINDOW) {
      const win = rows.slice(c.done, c.done + LADDER.WINDOW);
      const predicted = win.reduce((a, e) => a + e.R, 0) / win.length;
      const actual = win.filter((e) => e.grade >= 2).length / win.length;
      const gap = Math.round((actual - predicted) * 1e6) / 1e6; // "more than 0.10", not 0.1000000001 of float noise
      const factor = gap < -LADDER.BAND ? LADDER.DOWN : gap > LADDER.BAND ? LADDER.UP : 1;
      c.mult = U.clamp(r3(c.mult * factor), LADDER.MIN, LADDER.MAX);
      c.done += LADDER.WINDOW;
      c.checks.push({ day, n: win.length, predicted: r3(predicted), actual: r3(actual), factor, mult: c.mult });
    }
    c.checks = c.checks.slice(-LADDER.KEEP);
    return c;
  }

  /* ------------------------------------------------------------------ *
   * Mock contests (roadmap #14, research C F9 — ranked.js runs them):  *
   * state.contests = {active: the running contest or null, log: the    *
   * finished summaries, newest last}. A malformed contest is dropped   *
   * rather than patched (its problems' results already live in         *
   * state.matches and their rematch cards).                            *
   * ------------------------------------------------------------------ */
  const CONTEST_KEEP = 20;
  function normContests(c) {
    c = c && typeof c === "object" && !Array.isArray(c) ? c : {};
    const okProblems = (ps) => Array.isArray(ps) && ps.length > 0 && ps.every((p) => p && typeof p === "object" && Number.isFinite(p.pid));
    const a = c.active;
    const active = a && typeof a === "object" && typeof a.id === "string" && Number.isFinite(a.startedAt) && Number.isFinite(a.ms) && a.ms > 0 && okProblems(a.problems) ? a : null;
    const log = (Array.isArray(c.log) ? c.log : []).filter((x) => x && typeof x === "object" && typeof x.id === "string" && okProblems(x.problems)).slice(-CONTEST_KEEP);
    return { active, log };
  }
  /* Mock Room interviews (roadmap #16 — views/mock.js runs them): state.mocks = {active: the interview on the clock or
     waiting to be scored, or null; log: the scored ones, newest last}. A malformed interview is dropped, not patched. */
  const MOCK_KEEP = 30;
  function normMocks(m) {
    m = m && typeof m === "object" && !Array.isArray(m) ? m : {};
    const a = m.active;
    const ok = a && typeof a === "object" && !Array.isArray(a) && typeof a.id === "string" && Number.isFinite(a.pid) && Number.isFinite(a.startedAt) && Number.isFinite(a.ms) && a.ms > 0 && (a.log == null || Array.isArray(a.log)) && (a.code == null || typeof a.code === "string");
    const log = (Array.isArray(m.log) ? m.log : []).filter((x) => x && typeof x === "object" && typeof x.id === "string" && Number.isFinite(x.pid)).slice(-MOCK_KEEP);
    return { active: ok ? a : null, log };
  }

  /* ------------------------------------------------------------------ *
   * Persistent store (localStorage, with export/import)                *
   * ------------------------------------------------------------------ */
  const KEY = "optimal.v1";
  const fresh = () => ({
    version: 1,
    created: Date.now(),
    profile: { callsign: "ROOKIE", calibrated: false, dailyMinutes: 75, sound: true, captions: false, goal: "", onboarded: false, restDays: [0] },
    ratings: Object.fromEntries(OPT.TOPICS.map((t) => [t.id, 1200])),
    games: Object.fromEntries(OPT.TOPICS.map((t) => [t.id, 0])),
    unc: {}, // Elo v2 uncertainty per topic: { u ∈ [0,1], last: "YYYY-MM-DD" } (missing = 1, brand new)
    insights: {}, // "missing insight" notes per problem id (editorial mode): { text, t } → flashcard + rematch hint 1
    ratingHistory: [],
    xp: 0,
    episodes: {},
    matches: [],
    activeMatch: null,
    contests: { active: null, log: [] }, // mock contests (ranked.js, roadmap #14): the running one + finished summaries
    mocks: { active: null, log: [] }, // Mock Room interviews (views/mock.js, roadmap #16): the open one + scored ones
    srs: {},
    revlog: [],
    srsCal: { mult: 1, done: 0, checks: [] }, // rematch interval calibration (see LADDER above)
    activity: {},
    missions: {},
    drills: {},
    range: {},
    notes: {},
    streak: { count: 0, last: null, best: 0, repairs: {} }, // repairs: { missedDay: dayOfTheMakeUpSession }
    achievements: {},
    updatedAt: 0, // ms of the last local save — the sync clock (0 = never saved on this device)
  });
  /** Fill in defaults so older saves / imports / synced copies always have every field. */
  function normalize(obj) {
    if (!obj || typeof obj !== "object" || obj.version !== 1) return fresh();
    const s = Object.assign(fresh(), obj);
    // forward-compatible defaults (one level deep, so new profile/streak fields reach older saves)
    s.profile = Object.assign(fresh().profile, obj.profile || {});
    s.streak = Object.assign(fresh().streak, obj.streak || {});
    s.ratings = Object.assign({}, obj.ratings || {});
    s.games = Object.assign({}, obj.games || {});
    OPT.TOPICS.forEach((t) => {
      if (s.ratings[t.id] == null) s.ratings[t.id] = 1200;
      if (s.games[t.id] == null) s.games[t.id] = 0;
    });
    s.insights = Object.assign({}, obj.insights || {});
    s.contests = normContests(obj.contests); // saves from before mock contests get {active: null, log: []}
    s.mocks = normMocks(obj.mocks); // saves from before the Mock Room get {active: null, log: []}
    s.streak.repairs = Object.assign({}, s.streak.repairs || {});
    if (obj.unc && typeof obj.unc === "object") s.unc = Object.assign({}, obj.unc);
    else {
      // saves from before Elo v2: start each topic's uncertainty where the old games ladder had it (1 − games/40)
      s.unc = {};
      const lastBy = {};
      (s.matches || []).forEach((m) => m && m.topic && m.t && (lastBy[m.topic] = Math.max(lastBy[m.topic] || 0, m.t)));
      OPT.TOPICS.forEach((t) => {
        const g = s.games[t.id] || 0;
        if (g > 0) s.unc[t.id] = { u: U.clamp(1 - g / 40, 0, 1), last: U.todayKey(lastBy[t.id] ? new Date(lastBy[t.id]) : new Date()) };
      });
    }
    // SM-2-lite → FSRS-6 (research B §2.1.5): S = max(1, interval), D = 5, last = the day it was last reviewed
    // (or due − interval), keep `due`; logged with grade 0 so later parameter fitting can skip them
    s.srs = Object.assign({}, obj.srs || {});
    s.revlog = Array.isArray(obj.revlog) ? obj.revlog : [];
    for (const [id, it] of Object.entries(s.srs)) {
      if (!it || typeof it !== "object" || it.S != null) continue;
      if (!((it.reps || 0) > 0 || (it.interval || 0) > 0)) {
        delete it.ease; // enrolled but never reviewed: stays a new card
        continue;
      }
      const last = typeof it.last === "number" ? U.todayKey(new Date(it.last)) : it.due ? U.addDays(it.due, -(it.interval || 1)) : U.todayKey();
      Object.assign(it, { S: Math.max(1, it.interval || 1), D: 5, last });
      delete it.ease;
      s.revlog.push({ id, day: last, grade: 0, migrated: true });
    }
    // rematch ladder: problem cards from before it rebuild their clean days from the match history (a sibling's match
    // counts for the problem it stood in for)
    const hist = {};
    for (const m of Array.isArray(s.matches) ? s.matches : []) {
      const pid = m && (m.siblingOf != null ? m.siblingOf : m.pid);
      if (pid != null) (hist[pid] = hist[pid] || []).push(m);
    }
    for (const [id, it] of Object.entries(s.srs)) {
      if (!id.startsWith("p:") || !it || typeof it !== "object") continue;
      if (!Array.isArray(it.clean)) setLadder(it, ladderFromHistory(hist[id.slice(2)] || []));
      else if (it.retired && !it.retiredOn) it.retiredOn = it.clean[it.clean.length - 1] || U.todayKey();
    }
    // interval calibration: catch up on any complete window of rematch reviews
    const calRows = s.revlog.filter(calRow);
    s.srsCal = calibrate(normCal(obj.srsCal, calRows.length), calRows, U.todayKey());
    return s;
  }
  let state;
  try {
    state = JSON.parse(localStorage.getItem(KEY) || "null");
  } catch (e) {
    state = null;
  }
  state = normalize(state);
  let saveOk = true;
  function writeLocal() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      saveOk = true;
    } catch (e) {
      if (saveOk) console.warn("OPTIMAL//: could not save progress", e);
      saveOk = false;
    }
  }
  OPT.store = {
    get state() {
      return state;
    },
    save() {
      state.updatedAt = Math.max(Date.now(), (state.updatedAt || 0) + 1); // strictly increasing
      writeLocal();
      if (OPT.sync) OPT.sync.changed();
    },
    update(fn) {
      fn(state);
      OPT.store.save();
      OPT.bus.emit("change", state);
    },
    reset() {
      state = fresh();
      OPT.store.save();
      OPT.bus.emit("change", state);
    },
    exportJSON() {
      return JSON.stringify(state, null, 1);
    },
    importJSON(text) {
      const obj = JSON.parse(text);
      if (!obj || obj.version !== 1) throw new Error("Not an OPTIMAL// save file");
      state = normalize(obj);
      OPT.store.save();
      OPT.bus.emit("change", state);
    },
    /** Replace the whole save with a synced copy WITHOUT restamping it (sync only). */
    adopt(obj, stamp) {
      state = normalize(obj);
      state.updatedAt = stamp;
      writeLocal();
      OPT.bus.emit("change", state);
    },
    get canSave() {
      return saveOk;
    },
  };

  /* ------------------------------------------------------------------ *
   * Sync through the local server (tools/serve.py /api/save)           *
   * Newest save wins. A device's first sync never discards its own     *
   * progress (a brand-new device simply adopts the server copy). The   *
   * server keeps backups, and the local copy is kept in BACKUP_KEY     *
   * whenever a synced copy replaces it (Settings can restore it).      *
   * Silently does nothing on file:// or other static servers.          *
   * ------------------------------------------------------------------ */
  const SYNC_KEY = "optimal.sync"; // per-device bookkeeping, never synced itself
  const BACKUP_KEY = "optimal.v1.before-sync";
  const API = "api/save";
  const meta = (() => {
    try {
      const m = JSON.parse(localStorage.getItem(SYNC_KEY) || "null");
      return m && typeof m === "object" ? m : {};
    } catch (e) {
      return {};
    }
  })(); // { base: server updatedAt we last agreed on, at: time of last successful sync }
  const writeMeta = () => {
    try {
      localStorage.setItem(SYNC_KEY, JSON.stringify(meta));
    } catch (e) {}
  };
  const progressed = (s) => !!s && ((s.xp || 0) > 0 || !!(s.profile && s.profile.onboarded) || (Array.isArray(s.matches) && s.matches.length > 0));
  const SY = (OPT.sync = { enabled: false, status: "off", info: null, get lastSync() { return meta.at || 0; } });
  let pushTimer = 0;
  let busy = false;
  let again = false;
  let lastPull = 0;
  const setStatus = (status) => {
    SY.status = status;
    OPT.bus.emit("sync", { status });
  };
  const agree = (stamp) => {
    meta.base = stamp;
    meta.at = Date.now();
    writeMeta();
    setStatus("ok");
  };
  async function getJSON(url, ms) {
    const ctl = window.AbortController ? new AbortController() : null;
    const t = ctl ? setTimeout(() => ctl.abort(), ms || 4000) : 0;
    try {
      const res = await fetch(url, { cache: "no-store", signal: ctl ? ctl.signal : undefined });
      const type = res.headers.get("Content-Type") || "";
      return { status: res.status, body: type.includes("json") ? await res.json() : null };
    } finally {
      clearTimeout(t);
    }
  }
  /** What to do with the server copy: "adopt" it, "push" ours, or "none". */
  function decide(remote) {
    const L = state.updatedAt || 0;
    if (!remote) return progressed(state) || (meta.base != null && L > 0) ? "push" : "none";
    const R = remote.updatedAt || 0;
    if (R === L) return "same";
    const first = meta.base == null; // this device has never synced
    const localChanged = first ? progressed(state) : L > meta.base;
    const remoteChanged = first ? true : R !== meta.base;
    if (remoteChanged && !localChanged) return "adopt";
    if (localChanged && !remoteChanged) return "push";
    // a device's FIRST sync never throws away its own progress: ours goes up, the server keeps a backup
    if (first) return "push";
    return L > R ? "push" : "adopt"; // both changed since the last sync: newest wins
  }
  function adopt(remote) {
    if (progressed(state)) {
      try {
        localStorage.setItem(BACKUP_KEY, JSON.stringify(state));
      } catch (e) {}
    }
    OPT.store.adopt(remote.state, remote.updatedAt);
    agree(remote.updatedAt);
    OPT.bus.emit("sync", { status: "ok", adopted: true });
  }
  async function resolve(remote, depth) {
    const valid = remote && remote.state && remote.state.version === 1 && typeof remote.updatedAt === "number";
    if (remote && !valid) remote = null; // unreadable server copy: ours replaces it (the server keeps a backup)
    const act = decide(remote);
    if (act === "same") return agree(remote.updatedAt);
    if (act === "adopt") return adopt(remote);
    if (act === "push") {
      if (remote) meta.base = remote.updatedAt; // we have seen it and decided ours wins
      return push(false, depth);
    }
    setStatus("ok");
  }
  async function push(keepalive, depth) {
    if (!SY.enabled) return;
    if (busy) {
      again = true;
      return;
    }
    clearTimeout(pushTimer);
    busy = true;
    if (!(state.updatedAt > 0)) {
      state.updatedAt = Date.now(); // a save from before sync existed has no stamp yet
      writeLocal();
    }
    const stamp = state.updatedAt;
    const body = JSON.stringify({ updatedAt: stamp, state, base: meta.base == null ? null : meta.base });
    let conflict = null;
    try {
      const res = await fetch(API, { method: "PUT", headers: { "Content-Type": "application/json" }, body, cache: "no-store", keepalive: !!keepalive && body.length < 60000 });
      if (res.ok) agree(stamp);
      else if (res.status === 409) conflict = await res.json();
      else setStatus("error");
    } catch (e) {
      setStatus("offline");
    } finally {
      busy = false;
    }
    if (conflict && (depth || 0) < 3) await resolve(conflict, (depth || 0) + 1);
    if (again) {
      again = false;
      schedule();
    }
  }
  async function pull() {
    if (!SY.enabled || busy) return;
    lastPull = Date.now();
    try {
      const r = await getJSON(API);
      if (r.status === 404) await resolve(null, 0);
      else if (r.status === 200 && r.body) await resolve(r.body, 0);
      else setStatus("error");
    } catch (e) {
      setStatus("offline");
    }
  }
  const dirty = () => SY.enabled && (meta.base == null ? progressed(state) : (state.updatedAt || 0) > meta.base);
  function schedule() {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => push(false, 0), 2000);
  }
  SY.changed = () => {
    if (SY.enabled) schedule();
  };
  /** Push now (page hidden / closing). */
  SY.flush = () => {
    if (dirty()) push(true, 0);
  };
  /** Check the server for a newer copy (page shown again / focused). */
  SY.refresh = () => {
    if (!SY.enabled || busy) return;
    if (dirty()) return push(false, 0); // a 409 tells us if another device saved meanwhile
    if (Date.now() - lastPull > 4000) pull();
  };
  /** Start syncing; resolves after the first check (or at once when there is no save API). */
  SY.start = async function () {
    if (SY.started) return SY.started;
    SY.started = (async () => {
      if (!/^https?:$/.test(location.protocol) || !window.fetch) return setStatus("off");
      setStatus("connecting");
      try {
        const r = await getJSON("api/info", 2500);
        if (r.status !== 200 || !r.body || r.body.api !== 1) return setStatus("off");
        SY.info = r.body;
      } catch (e) {
        return setStatus("off");
      }
      SY.enabled = true;
      await pull();
      document.addEventListener("visibilitychange", () => (document.visibilityState === "hidden" ? SY.flush() : SY.refresh()));
      window.addEventListener("pagehide", SY.flush);
      window.addEventListener("focus", SY.refresh);
      window.addEventListener("online", SY.refresh);
    })();
    return SY.started;
  };
  /** The local copy a sync replaced (or null). */
  SY.backup = () => {
    try {
      const b = JSON.parse(localStorage.getItem(BACKUP_KEY) || "null");
      return b && b.version === 1 ? b : null;
    } catch (e) {
      return null;
    }
  };
  SY.dropBackup = () => {
    try {
      localStorage.removeItem(BACKUP_KEY);
    } catch (e) {}
  };

  /* ------------------------------------------------------------------ *
   * Player: ratings, XP, streaks, activity                              *
   * ------------------------------------------------------------------ */
  const P = (OPT.player = {});
  P.rating = (topic) => Math.round(state.ratings[topic] ?? 1200);
  P.overall = () => {
    const ids = OPT.TOPICS.map((t) => t.id);
    return Math.round(ids.reduce((s, id) => s + state.ratings[id], 0) / ids.length);
  };
  P.levelInfo = (xp) => {
    xp = xp ?? state.xp;
    let level = 1;
    let need = 120;
    let rest = xp;
    while (rest >= need) {
      rest -= need;
      level++;
      need = 120 + (level - 1) * 30;
    }
    return { level, into: rest, need };
  };
  /** Elo v2 uncertainty of a topic today (time away re-opens it); read-only. */
  P.uncertainty = function (topic, today) {
    const it = (state.unc || {})[topic];
    if (!it || typeof it.u !== "number") return 1;
    const away = it.last ? Math.max(0, U.daysBetween(it.last, today || U.todayKey())) : 0;
    return U.clamp(it.u + away * ELO.V2.PER_DAY, 0, 1);
  };
  /** The K a rated first attempt in this topic would use today. */
  P.kFor = (topic) => Math.round(ELO.kFromU(P.uncertainty(topic)));
  /**
   * Apply a rated result. score ∈ [0,1] (1 = clean solve). difficulty on the contest-rating scale.
   * Without `k`: an Elo v2 update — uncertainty-based K, and the game settles the topic's uncertainty
   * (ranked FIRST attempts; rematches never call this). A fixed `k` (video checkpoints, raid bosses) moves the
   * rating without touching the uncertainty. `topics` = optional weights for multi-topic problems ({dp: .7, greedy: .3}).
   * Returns {topic, before, after, delta, overallBefore, overallAfter, expected, k}.
   */
  P.rate = function ({ topic, difficulty, score, k, source, topics }) {
    const today = U.todayKey();
    const q = topics && Object.keys(topics).length ? topics : { [topic]: 1 };
    const before = state.ratings[topic] ?? 1200;
    const overallBefore = P.overall();
    let rEff = 0;
    for (const t in q) rEff += q[t] * (state.ratings[t] ?? 1200);
    const exp = ELO.expected(rEff, difficulty);
    const plan = {};
    for (const t in q) {
      const u = P.uncertainty(t, today);
      plan[t] = { K: k ?? ELO.kFromU(u), u };
    }
    OPT.store.update((s) => {
      s.unc = s.unc || {};
      for (const t in q) {
        s.ratings[t] = U.clamp((s.ratings[t] ?? 1200) + plan[t].K * q[t] * (score - exp), 600, 3200);
        s.games[t] = (s.games[t] || 0) + 1;
        if (k == null) s.unc[t] = { u: Math.max(0, plan[t].u - q[t] * ELO.V2.PER_GAME), last: today };
      }
      s.ratingHistory.push({ t: Date.now(), overall: P.overall(), topic, source: source || "match" });
      if (s.ratingHistory.length > 800) s.ratingHistory.splice(0, s.ratingHistory.length - 800);
    });
    const after = state.ratings[topic] ?? before;
    const res = {
      topic,
      before: Math.round(before),
      after: Math.round(after),
      delta: Math.round(after) - Math.round(before),
      overallBefore,
      overallAfter: P.overall(),
      expected: exp,
      k: Math.round(plan[topic] ? plan[topic].K : k || 0),
    };
    const tb = ELO.tierOf(overallBefore).index;
    const ta = ELO.tierOf(res.overallAfter).index;
    if (ta > tb) OPT.bus.emit("rankup", res);
    OPT.bus.emit("rating", res);
    return res;
  };
  P.addXP = function (amount, reason) {
    const lvlBefore = P.levelInfo().level;
    OPT.store.update((s) => {
      s.xp += Math.round(amount);
      const k = U.todayKey();
      s.activity[k] = s.activity[k] || {};
      s.activity[k].xp = (s.activity[k].xp || 0) + Math.round(amount);
    });
    P.touchStreak();
    const lvlAfter = P.levelInfo().level;
    OPT.bus.emit("xp", { amount, reason });
    if (lvlAfter > lvlBefore) OPT.bus.emit("levelup", { level: lvlAfter });
  };
  /** Count an activity for today (kind: matches, reviews, drills, episodes, range, minutes …). */
  P.log = function (kind, n) {
    OPT.store.update((s) => {
      const k = U.todayKey();
      s.activity[k] = s.activity[k] || {};
      s.activity[k][kind] = (s.activity[k][kind] || 0) + (n ?? 1);
    });
    P.touchStreak();
    OPT.bus.emit("activity", { kind, n });
  };
  /* ---- Streaks (docs/research/B_adaptive_practice.md §1.6, Silverman & Barasch 2023) ----
     Derived from the activity log: any learning activity keeps a day. Scheduled REST DAYS (≤ 2 weekdays) never
     break the chain (training on one still counts). A missed training day can be REPAIRED within 48 h of its end
     by a make-up session: one extra session on top of the repair day's own. */
  const SESSION_KINDS = ["matches", "drills", "range", "raids", "episodes", "calibration"];
  /** Learning sessions logged on a day (5 reviews count as one session). */
  P.sessions = (k) => {
    const a = state.activity[k] || {};
    return SESSION_KINDS.reduce((n, x) => n + (a[x] || 0), 0) + Math.floor((a.reviews || 0) / 5);
  };
  const activeOn = (k) => {
    const a = state.activity[k];
    if (a) for (const x in a) if (typeof a[x] === "number" && a[x] > 0) return true;
    return false;
  };
  P.activeOn = activeOn;
  P.restDays = () => (Array.isArray(state.profile.restDays) ? state.profile.restDays.filter((d) => d >= 0 && d <= 6).slice(0, 2) : [0]);
  P.isRestDay = (k) => P.restDays().includes(U.keyToDate(k).getDay());
  function chainFrom(k, repairs) {
    let first = null;
    for (const d in state.activity) if (!first || d < first) first = d;
    let n = 0;
    for (let guard = 0; first && k >= first && guard < 3000; guard++) {
      if (activeOn(k) || repairs[k]) n++;
      else if (!P.isRestDay(k)) return { n, broke: k };
      k = U.addDays(k, -1);
    }
    return { n, broke: null };
  }
  /** {count, best, restToday, risk}: risk = {missed:[days, newest first], deadline, saves, need, have} when a
   *  make-up session can still reconnect an older chain. */
  P.streakInfo = function (today) {
    today = today || U.todayKey();
    const st = state.streak;
    const repairs = st.repairs || {};
    const c = chainFrom(activeOn(today) ? today : U.addDays(today, -1), repairs); // today is still open
    const info = { count: c.n, best: Math.max(st.best || 0, c.n), restToday: P.isRestDay(today) && !activeOn(today), risk: null };
    if (c.broke && U.daysBetween(c.broke, today) <= 2) {
      const missed = [c.broke];
      const tmp = Object.assign({}, repairs, { [c.broke]: today });
      let c2 = chainFrom(U.addDays(c.broke, -1), tmp);
      if (c2.broke && U.daysBetween(c2.broke, today) <= 2) {
        missed.push(c2.broke);
        tmp[c2.broke] = today;
        c2 = chainFrom(U.addDays(c2.broke, -1), tmp);
      }
      if (c2.n > 0) {
        const usedToday = Object.values(repairs).filter((d) => d === today).length;
        info.risk = { missed, deadline: U.addDays(missed[missed.length - 1], 2), saves: c.n + missed.length + c2.n, need: 1 + usedToday + missed.length, have: P.sessions(today) };
      }
    }
    return info;
  };
  P.touchStreak = function () {
    const today = U.todayKey();
    const info = P.streakInfo(today);
    const usedToday = Object.values(state.streak.repairs || {}).filter((d) => d === today).length;
    const extra = P.sessions(today) - 1 - usedToday; // make-up sessions available today
    const grant = info.risk && extra > 0 ? info.risk.missed.slice(0, extra) : null;
    const st = state.streak;
    if (!grant && st.last === today && st.count === info.count && (st.best || 0) >= info.count) return;
    OPT.store.update((s) => {
      if (grant) {
        s.streak.repairs = s.streak.repairs || {};
        grant.forEach((d) => (s.streak.repairs[d] = today));
      }
      const now = P.streakInfo(today);
      s.streak.count = now.count;
      s.streak.last = today;
      s.streak.best = Math.max(s.streak.best || 0, now.count);
    });
    if (grant) {
      OPT.ui && OPT.ui.toast(`STREAK REPAIRED · ${state.streak.count} DAYS`, "mint", 3800, "Make-up session done — the missed day is covered.");
      OPT.sfx.play("rankup");
    }
    OPT.bus.emit("streak", state.streak);
  };
  /** Current streak (0 if the chain is broken and can't be repaired any more). */
  P.streak = () => P.streakInfo().count;
  P.today = () => state.activity[U.todayKey()] || {};
  P.award = function (id, title, desc) {
    if (state.achievements[id]) return false;
    OPT.store.update((s) => (s.achievements[id] = Date.now()));
    OPT.ui && OPT.ui.toast(`ACHIEVEMENT · ${title}`, "amber", 3600, desc);
    OPT.sfx.play("rankup");
    return true;
  };

  /* ------------------------------------------------------------------ *
   * Spaced repetition — FSRS-6 (js/fsrs.js; research B §2.1)            *
   * ids: "p:<pid>" rematches · "f:<ep>:<i>" briefing flashcards ·       *
   *      "i:<pid>" missing-insight cards · "t:<id>" templates           *
   * card: {S, D, last, due, interval, reps, lapses, meta}; an enrolled  *
   * card nobody has reviewed yet has no S. Every review → state.revlog. *
   * Problem cards also climb the rematch ladder: {clean: [days],        *
   * retired: true, retiredOn} (rules next to LADDER, above the store);  *
   * their intervals × state.srsCal.mult (the calibration multiplier).   *
   * ------------------------------------------------------------------ */
  const SRS = (OPT.srs = {});
  const RETENTION = 0.9; // desired recall (FSRS's suggested start)
  const maxIntervalFor = (id) => (id.startsWith("p:") ? 90 : 365); // problems come back within 90 days while prepping
  const elapsedDays = (it, today) => (it && it.last ? Math.max(0, U.daysBetween(it.last, today)) : 0);
  const isProblem = (id) => id.startsWith("p:");
  /** what grading `id` with `grade` (0 again · 1 hard · 2 good · 3 easy → FSRS 1–4) would do: {S, D, I, R}.
   *  Rematch intervals carry the calibration multiplier (I = S × mult at r = 0.9); S itself stays pure FSRS. */
  function plan(id, it, grade, today) {
    const card = it && it.S ? { S: it.S, D: it.D } : null;
    const maxI = maxIntervalFor(id);
    const nx = window.FSRS.review(card, U.clamp(grade, 0, 3) + 1, card ? elapsedDays(it, today) : 0, RETENTION, maxI);
    const mult = isProblem(id) && state.srsCal ? state.srsCal.mult : 1;
    if (mult !== 1) nx.I = window.FSRS.interval(nx.S * mult, RETENTION, maxI);
    return nx;
  }
  /** the review a ladder step sees for card `it` today */
  const ladderReview = (it, grade, hints, today) => ({ grade, hints: hints || 0, day: today, elapsed: it && it.S ? elapsedDays(it, today) : null, due: !!(it && it.due && it.due <= today) });
  /** days until the next review if graded `grade` now (the Review buttons show it) */
  SRS.preview = (id, grade) => plan(id, state.srs[id], grade, U.todayKey()).I;
  /** grade: 0 again · 1 hard · 2 good · 3 easy. opts (problem cards): {hints, via: the sibling played instead} */
  SRS.schedule = function (id, grade, meta, opts) {
    const today = U.todayKey();
    const o = opts || {};
    OPT.store.update((s) => {
      const it = s.srs[id] || { reps: 0, lapses: 0 };
      const before = it.S ? { S: it.S, D: it.D, t: elapsedDays(it, today) } : null;
      const step = isProblem(id) ? ladderStep(it, ladderReview(it, grade, o.hints, today)) : null; // before `due` moves
      const nx = plan(id, it, grade, today);
      Object.assign(it, { S: nx.S, D: nx.D, interval: nx.I, last: today, due: U.addDays(today, nx.I), reps: (it.reps || 0) + 1 });
      if (grade === 0) it.lapses = (it.lapses || 0) + 1;
      if (meta) it.meta = Object.assign(it.meta || {}, meta);
      if (step) setLadder(it, step);
      delete it.upsolve; // any review of an upsolve card is its upsolve: from here on it's a plain rematch (see markUpsolve)
      s.srs[id] = it;
      // append-only review log, kept for fitting personal weights later (capped so the save stays small)
      s.revlog = s.revlog || [];
      const row = { id, day: today, grade: grade + 1, elapsed: before ? before.t : null, R: r3(nx.R), S0: before ? r3(before.S) : null, D0: before ? r3(before.D) : null, S1: r3(nx.S), D1: r3(nx.D) };
      if (o.hints != null) row.hints = o.hints;
      if (o.via != null) row.via = o.via; // played as a sibling: a different problem stood in for this one
      s.revlog.push(row);
      s.srsCal = normCal(s.srsCal);
      if (s.revlog.length > 4000) {
        const cut = s.revlog.length - 4000;
        s.srsCal.done = Math.max(0, s.srsCal.done - s.revlog.slice(0, cut).filter(calRow).length); // keep `done` aligned
        s.revlog.splice(0, cut);
      }
      if (isProblem(id)) s.srsCal = calibrate(s.srsCal, s.revlog.filter(calRow), today);
    });
    return state.srs[id];
  };
  /** today's predicted recall for a card (a never-reviewed card counts as 0, so it comes first) */
  SRS.recall = (it, today) => (it && it.S ? window.FSRS.R(elapsedDays(it, today || U.todayKey()), it.S) : 0);
  /** mean predicted recall over every card in rotation that has been reviewed at least once: {n, mean, atRisk, retired} or null */
  SRS.forecast = function () {
    const today = U.todayKey();
    const live = Object.values(state.srs).filter((it) => it && it.S);
    const rs = live.filter((it) => !it.retired).map((it) => SRS.recall(it, today));
    if (!rs.length) return null;
    return { n: rs.length, mean: rs.reduce((a, b) => a + b, 0) / rs.length, atRisk: rs.filter((r) => r < RETENTION).length, retired: live.length - rs.length };
  };
  /* Ranked/rematch result → review grade (0 Again · 1 Hard · 2 Good · 3 Easy).
     Scores: clean 1.0 · win-after-3+-wrong 0.85 · hint caps .75/.55/.35 · read the solution 0.15 · forfeit 0.
     A clean solve is GOOD (not Easy: "Easy" would push it out 5→10+ days before it's been re-solved cold);
     a struggled win or one hint is HARD; 2+ hints, the solution or a forfeit is AGAIN (re-solve tomorrow).
     (Fix from docs/research/B_adaptive_practice.md: the old ≥0.85 → Easy rule rewarded struggled wins.) */
  SRS.gradeFromScore = gradeOfScore;
  SRS.gradeFromResult = gradeOfResult;
  SRS.TARGET_MIN = TARGET_MIN;
  /** may this result be upgraded to Easy? (clean, and within 0.6 × the target time) */
  SRS.easyEligible = (score, seconds, difficulty) => gradeOfScore(score) >= 2 && seconds > 0 && seconds <= 0.6 * targetSec(difficulty);
  /** index of the latest review log row for `id` (−1 if none) */
  const lastRowIndex = (id) => {
    const log = state.revlog || [];
    for (let i = log.length - 1; i >= 0; i--) if (log[i] && log[i].id === id) return i;
    return -1;
  };
  /** today's Good review of `id` regraded Easy, from the state before it (the review log keeps S0, D0 and the elapsed
   *  days): {i: the log row, nx: the new plan} or null when the latest review isn't today's Good */
  function easyRegrade(id) {
    const today = U.todayKey();
    const i = lastRowIndex(id);
    const row = i >= 0 ? state.revlog[i] : null;
    if (!row || row.day !== today || row.grade !== 3 || !state.srs[id]) return null;
    const prev = row.S0 != null ? { S: row.S0, D: row.D0, last: U.addDays(today, -(row.elapsed || 0)) } : null;
    return { i, nx: plan(id, prev, 3, today) };
  }
  /** days until the next review if today's Good review of `id` becomes Easy (null if it can't) */
  SRS.easyPreview = (id) => {
    const e = easyRegrade(id);
    return e ? e.nx.I : null;
  };
  /** "FELT EASY": upgrade today's Good review of `id` to Easy. The ladder and calibration treat Good and Easy alike
   *  (both are clean passes), so only S, D and the next date change. Returns the card, or null if it can't. */
  SRS.feltEasy = function (id) {
    const e = easyRegrade(id);
    if (!e) return null;
    const today = U.todayKey();
    OPT.store.update((s) => {
      Object.assign(s.srs[id], { S: e.nx.S, D: e.nx.D, interval: e.nx.I, due: U.addDays(today, e.nx.I) });
      Object.assign(s.revlog[e.i], { grade: 4, R: r3(e.nx.R), S1: r3(e.nx.S), D1: r3(e.nx.D), felt: "easy" });
    });
    return state.srs[id];
  };
  /** due items in rotation (retired problems are out), most at risk first (lowest predicted recall), then the oldest due date */
  SRS.due = function (prefix) {
    const today = U.todayKey();
    return Object.entries(state.srs)
      .filter(([id, it]) => (!prefix || id.startsWith(prefix)) && it && !it.retired && it.due && it.due <= today)
      .map(([id, it]) => Object.assign({ id, R: SRS.recall(it, today) }, it))
      .sort((a, b) => a.R - b.R || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  };
  /* Daily caps (research B §2.1.5 [ours]): at most 2 rematches and 30 cards (flashcards, insight cards, templates) a day.
     The rest wait for tomorrow (still most at risk first): FSRS uses the real elapsed time, so a late review costs nothing. */
  const CAPS = { rematches: 2, cards: 30 };
  SRS.CAPS = CAPS;
  const capOf = (id) => (isProblem(id) ? "rematches" : "cards");
  /** reviews done today per cap; a problem's first attempt (its enrolment, no elapsed time) isn't a rematch */
  SRS.doneToday = function () {
    const today = U.todayKey();
    const out = { rematches: 0, cards: 0 };
    for (const r of state.revlog || []) if (r && r.day === today && !(isProblem(r.id) && r.elapsed == null)) out[capOf(r.id)]++;
    return out;
  };
  /** today's queue: the due items (most at risk first; due upsolves ahead of other rematches) that fit in what's left of
   *  the daily caps. {items, held: {rematches, cards} still due but left for tomorrow, done: doneToday(), caps} */
  SRS.queue = function () {
    const done = SRS.doneToday();
    const left = { rematches: Math.max(0, CAPS.rematches - done.rematches), cards: Math.max(0, CAPS.cards - done.cards) };
    const held = { rematches: 0, cards: 0 };
    const items = [];
    const due = SRS.due();
    for (const it of due.filter((x) => x.upsolve).concat(due.filter((x) => !x.upsolve))) {
      const k = capOf(it.id);
      if (left[k] > 0) {
        left[k]--;
        items.push(it);
      } else held[k]++;
    }
    return { items, held, done, caps: CAPS };
  };
  SRS.get = (id) => state.srs[id];

  /* ---- upsolves (roadmap #14, research C F9; ranked.js picks them when a mock contest ends) ----
     An upsolve is not a new item: it is the rematch card that a missed first attempt already has (graded Again, due
     tomorrow), flagged {upsolve: {cid, day}} and moved to the upsolve's due day. So it counts toward the 2-rematch
     daily cap like any rematch, goes first within it (queue above), and any review of the card clears the flag
     (schedule above) — the problem then simply carries on along the rematch ladder. */
  /** flag problem card `id` as an upsolve from contest `info.cid` (played on `info.day`), due on `info.due` or later
   *  (never earlier than FSRS has it). Returns the card, or null (no such card, retired, or not a problem). */
  SRS.markUpsolve = function (id, info) {
    const it = state.srs[id];
    if (!isProblem(id) || !it || it.retired || !info || !info.due) return null;
    const due = it.due && it.due > info.due ? it.due : info.due;
    OPT.store.update((s) => Object.assign(s.srs[id], { due, upsolve: { cid: info.cid || null, day: info.day || U.todayKey() } }));
    return state.srs[id];
  };
  /** every pending upsolve card (due or not yet), soonest first: [{id, isDue, …card}] */
  SRS.upsolves = function () {
    const today = U.todayKey();
    return Object.entries(state.srs)
      .filter(([id, it]) => isProblem(id) && it && it.upsolve && !it.retired)
      .map(([id, it]) => Object.assign({ id, isDue: !!it.due && it.due <= today }, it))
      .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.id < b.id ? -1 : 1));
  };

  /* ---- the rematch ladder (pure rules above, next to LADDER) ---- */
  SRS.LADDER = LADDER;
  SRS.ladderStep = ladderStep;
  SRS.calibrate = calibrate;
  /** a problem card's ladder: {rungs, of, clean: [days], retired, retiredOn} */
  SRS.ladder = function (id) {
    const it = state.srs[id] || {};
    const clean = Array.isArray(it.clean) ? it.clean : [];
    return { rungs: Math.min(clean.length, LADDER.RUNGS), of: LADDER.RUNGS, clean, retired: !!it.retired, retiredOn: it.retiredOn || null };
  };
  /** what grading `id` now would do to its ladder (same rule schedule() applies): {clean, retired, retiredOn, step} */
  SRS.ladderPreview = (id, grade, hints) => ladderStep(state.srs[id], ladderReview(state.srs[id], grade, hints, U.todayKey()));
  /** retired problem cards, most recently retired first */
  SRS.retired = function (prefix) {
    return Object.entries(state.srs)
      .filter(([id, it]) => (!prefix || id.startsWith(prefix)) && it && it.retired)
      .map(([id, it]) => Object.assign({ id }, it))
      .sort((a, b) => (a.retiredOn < b.retiredOn ? 1 : a.retiredOn > b.retiredOn ? -1 : 0));
  };
  /** Put a retired problem back on the ladder: it rejoins the queue on its FSRS due date (or now, if that has passed)
   *  and needs 3 new clean rematches to retire again. */
  SRS.unretire = function (id) {
    if (!state.srs[id] || !state.srs[id].retired) return null;
    OPT.store.update((s) => setLadder(s.srs[id], { clean: [], retired: false }));
    return state.srs[id];
  };
  /** the latest review log row for an item (or null) */
  SRS.lastReview = function (id) {
    const log = state.revlog || [];
    for (let i = log.length - 1; i >= 0; i--) if (log[i] && log[i].id === id) return log[i];
    return null;
  };
  /** interval calibration: {mult, window, done (rematch reviews checked), pending (since the last check), checks, last, note} */
  SRS.calibration = function () {
    const c = normCal(state.srsCal);
    const pending = Math.max(0, (state.revlog || []).filter(calRow).length - c.done);
    const last = c.checks[c.checks.length - 1] || null;
    return { mult: c.mult, window: LADDER.WINDOW, done: c.done, pending, checks: c.checks, last, note: calNote(c, last) };
  };
  /** the one honest sentence about the multiplier */
  function calNote(c, last) {
    const m = `×${c.mult.toFixed(2)}`;
    if (!last) return `No adjustment yet: FSRS's default weights come from flashcards, not re-solves, so every ${LADDER.WINDOW} rematches we check the recall it predicted against how often you actually passed.`;
    const P = Math.round(last.predicted * 100);
    const A = Math.round(last.actual * 100);
    const edge = c.mult <= LADDER.MIN ? " (the floor)" : c.mult >= LADDER.MAX ? " (the ceiling)" : "";
    if (last.factor < 1) return `Over your last ${last.n} rematches FSRS predicted ${P}% recall but you passed ${A}%, so rematch intervals were shortened to ${m} of what FSRS alone would set${edge}.`;
    if (last.factor > 1) return `Over your last ${last.n} rematches you passed ${A}% against a predicted ${P}%, so rematch intervals were stretched to ${m} of what FSRS alone would set${edge}.`;
    return `Over your last ${last.n} rematches FSRS predicted ${P}% recall and you passed ${A}%, within 10 points, so rematch intervals stay at ${m}${c.mult === 1 ? " (as FSRS sets them)" : ""}.`;
  }
  /** Enrol an item without grading it (due today, or on `due`); its first review sets S and D. */
  SRS.enrol = function (id, meta, due) {
    if (state.srs[id]) return;
    OPT.store.update((s) => (s.srs[id] = { reps: 0, lapses: 0, due: due || U.todayKey(), meta: meta || {} }));
  };

  /* ------------------------------------------------------------------ *
   * Mastery gate + calibration panel (roadmap #12; research B §2.3.2,   *
   * §2.2.5, §2.1.6). Pure rules over plain data (no state, no DOM) so   *
   * tools/check_mastery.js can test them in Node; OPT.mastery(topic)    *
   * and OPT.calib run them on the live save. Nothing new is stored.     *
   * Every threshold is a CONVENTION [ours], not a finding: the research *
   * says revisit them after 6 weeks of real data (the calibration panel *
   * is how we'll check).                                                *
   * · M1 SKILL: expected score ≥ 0.80 against the topic's reference     *
   *   problem (the median rating of its Medium problems), on a SETTLED  *
   *   rating: Elo v2's per-game uncertainty 1 − results/40 ≤ 0.85, i.e. *
   *   ≥ 6 results (rated first attempts; a placement's 2 answers per    *
   *   topic count, as in Elo v2). Not the live u: that also re-opens by *
   *   1/30 a day and only falls with 4+ rated games in ONE topic every  *
   *   3 days, so at 1–3 matches a day it sits near 1 for good. Its      *
   *   per-game part is the evidence; time away is M3's job.             *
   * · M2 FORM: EMA (m ← 0.7·m + 0.3·S) of first-attempt scores ≥ 0.75   *
   *   over ≥ 6 first attempts. A first attempt = a problem's first play *
   *   (rated, or a sibling standing in for a rematch: unseen either way)*
   * · M3 DURABLE: ≥ 3 rematches graded Good/Easy after ≥ 7 days, and    *
   *   mean recall today ≥ 0.85 over the topic's problems in rotation    *
   *   (retired ones have already proven themselves). 3 delayed passes   *
   *   but recall has slipped → RUSTY, never a demotion.                 *
   * · INTERVIEW-READY: M1 against reference + 150, and a median of      *
   *   ≤ 35 min over the last 5 clean first-attempt solves.              *
   * ------------------------------------------------------------------ */
  const MASTERY = {
    SKILL_E: 0.8, // M1: expected score against the topic's reference problem
    U_MAX: 0.85, // M1: per-game uncertainty ceiling (→ SETTLE results)
    PLACED: 2, // M1: placement answers per topic (calibration view), counted as results
    ALPHA: 0.3, // M2: EMA weight of the newest first attempt
    FORM: 0.75, // M2: EMA bar …
    MIN_FIRST: 6, // … over at least this many first attempts
    DELAY: 7, // M3: days since the previous review for a pass to count as delayed
    PASSES: 3, // M3: delayed Good/Easy rematches needed
    RECALL: 0.85, // M3: mean recall today
    READY_PLUS: 150, // interview-ready: M1 against reference + 150 …
    READY_N: 5, // … and the last 5 clean first-attempt solves …
    READY_SEC: 35 * 60, // … with a median of at most 35 minutes
    CLEAN: 0.95, // a clean solve scores 1 (≤ 2 wrong submissions, no hints); a "win" after 3+ wrong is 0.85
    REVISIT_WEEKS: 6, // revisit every threshold after this much real data
  };
  MASTERY.SETTLE = Math.round((1 - MASTERY.U_MAX) / ELO.V2.PER_GAME); // 6 results
  const EPS = 1e-9;
  const median = (xs) => {
    const s = xs.slice().sort((a, b) => a - b);
    const n = s.length;
    return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null;
  };
  /** the rating whose expected score against `ref` is exactly SKILL_E (ref + 240.8 at 0.80) */
  const skillBar = (ref) => ref + 400 * Math.log10(MASTERY.SKILL_E / (1 - MASTERY.SKILL_E));
  /** a topic's reference problem rating: the median of its Medium problems (else of all its problems, else 1500) */
  function masteryRef(topic, problems) {
    const mine = (problems || []).filter((p) => p && p.topic === topic && typeof p.rating === "number");
    const mid = mine.filter((p) => p.difficulty === "Medium");
    return median((mid.length ? mid : mine).map((p) => p.rating)) ?? 1500;
  }
  /** a rated result: flagged rated, or (older saves, from before the flag) any match that wasn't a rematch */
  const isRated = (m) => m.rated === true || (m.rated == null && !m.rematch);
  /** The mastery evidence for `topic` in save `st` (pure: `today` and the problem bank are passed in):
   *  {rating, ref, results, first: [{score, seconds}] oldest first, delayed, recall (null = nothing in rotation), live, retired, due, nextDue} */
  function masteryInput(topic, st, today, problems) {
    const topicOf = {};
    (problems || []).forEach((p) => p && p.id != null && (topicOf[p.id] = p.topic));
    const ms = (Array.isArray(st.matches) ? st.matches : []).filter((m) => m && m.pid != null && typeof m.score === "number");
    ms.forEach((m) => m.topic && topicOf[m.pid] == null && (topicOf[m.pid] = m.topic)); // a problem that left the bank
    const seen = new Set();
    const first = [];
    let rated = 0;
    ms.slice()
      .sort((a, b) => (a.t || 0) - (b.t || 0))
      .forEach((m) => {
        const isFirst = !seen.has(m.pid);
        seen.add(m.pid);
        if ((m.topic || topicOf[m.pid]) !== topic) return;
        if (isRated(m)) rated++;
        if (isFirst) first.push({ score: m.score, seconds: m.seconds });
      });
    const ofCard = (id) => topicOf[id.slice(2)];
    let delayed = 0;
    for (const e of Array.isArray(st.revlog) ? st.revlog : []) {
      if (e && typeof e.id === "string" && e.id.startsWith("p:") && e.grade >= 3 && e.elapsed >= MASTERY.DELAY && ofCard(e.id) === topic) delayed++;
    }
    let sum = 0;
    let live = 0;
    let retired = 0;
    let due = 0;
    let nextDue = null;
    for (const [id, it] of Object.entries(st.srs || {})) {
      if (!id.startsWith("p:") || !it || !(it.S > 0) || ofCard(id) !== topic) continue;
      if (it.retired) {
        retired++;
        continue;
      }
      live++;
      sum += SRS.recall(it, today);
      if (it.due && it.due <= today) due++;
      if (it.due && (!nextDue || it.due < nextDue)) nextDue = it.due;
    }
    const placed = st.profile && st.profile.calibrated ? MASTERY.PLACED : 0;
    return { rating: (st.ratings || {})[topic] ?? 1200, ref: masteryRef(topic, problems), results: rated + placed, first, delayed, recall: live ? sum / live : null, live, retired, due, nextDue };
  }
  /** Pure: evidence (masteryInput's shape) → {rating, ref, bar, readyBar, m1, m2, m3, ready, met, status}.
   *  status: "new" (nothing played yet) · "building" · "rusty" (skill and form hold and M3's delayed passes are in, but
   *  recall has slipped) · "mastered" (all three). */
  function masteryOf(x) {
    const M = MASTERY;
    const rating = Math.round(x.rating);
    const bar = Math.ceil(skillBar(x.ref) - EPS);
    const readyBar = Math.ceil(skillBar(x.ref + M.READY_PLUS) - EPS);
    const results = Math.max(0, Math.floor(x.results || 0));
    const settled = results >= M.SETTLE;
    const m1 = { ok: settled && rating >= bar, rating, bar, short: Math.max(0, bar - rating), results, settled, need: Math.max(0, M.SETTLE - results), u: U.clamp(1 - results * ELO.V2.PER_GAME, 0, 1) };
    const first = (Array.isArray(x.first) ? x.first : []).filter((f) => f && typeof f.score === "number");
    let ema = null;
    for (const f of first) ema = ema == null ? f.score : (1 - M.ALPHA) * ema + M.ALPHA * f.score;
    const m2 = { ok: first.length >= M.MIN_FIRST && ema >= M.FORM - EPS, ema, n: first.length, need: Math.max(0, M.MIN_FIRST - first.length) };
    const passes = Math.max(0, x.delayed || 0);
    const recall = typeof x.recall === "number" ? x.recall : null;
    const recallOk = recall == null ? (x.retired || 0) > 0 : recall >= M.RECALL - EPS;
    const m3 = { ok: passes >= M.PASSES && recallOk, passes, need: Math.max(0, M.PASSES - passes), recall, recallOk, live: x.live || 0, retired: x.retired || 0, due: x.due || 0, nextDue: x.nextDue || null };
    const solves = first.filter((f) => f.score >= M.CLEAN && f.seconds > 0).slice(-M.READY_N).map((f) => f.seconds);
    const med = median(solves);
    const ready = { ok: settled && rating >= readyBar && solves.length >= M.READY_N && med <= M.READY_SEC, bar: readyBar, short: Math.max(0, readyBar - rating), solves: solves.length, need: Math.max(0, M.READY_N - solves.length), median: med };
    const met = [m1.ok, m2.ok, m3.ok].filter(Boolean).length;
    const started = first.length > 0 || m3.live + m3.retired > 0 || passes > 0;
    const status = met === 3 ? "mastered" : m1.ok && m2.ok && passes >= M.PASSES && !recallOk ? "rusty" : started ? "building" : "new";
    return { rating, ref: x.ref, bar, readyBar, m1, m2, m3, ready, met, status };
  }
  /** what a topic still lacks, as short phrases [{k: "m1"|"m2"|"m3", part: short|settle|first|form|passes|recall, text}]
   *  (Career joins them; the Plan gate leads with one and lists the rest) */
  function masteryMissing(m) {
    const out = [];
    const more = (have) => (have ? "more " : "");
    if (!m.m1.ok) {
      if (m.m1.short > 0) out.push({ k: "m1", part: "short", text: `+${m.m1.short} rating (to ${m.m1.bar})` });
      if (!m.m1.settled) out.push({ k: "m1", part: "settle", text: `${m.m1.need} ${more(m.m1.results)}rated match${m.m1.need === 1 ? "" : "es"} to settle the rating` });
    }
    if (!m.m2.ok) {
      if (m.m2.need > 0) out.push({ k: "m2", part: "first", text: `${m.m2.need} ${more(m.m2.n)}first attempt${m.m2.need === 1 ? "" : "s"}` });
      if (m.m2.ema != null && m.m2.ema < MASTERY.FORM - EPS) out.push({ k: "m2", part: "form", text: `recent form ${m.m2.ema.toFixed(2)} (needs ${MASTERY.FORM.toFixed(2)})` });
    }
    if (!m.m3.ok) {
      if (m.m3.need > 0) out.push({ k: "m3", part: "passes", text: `${m.m3.need} ${more(m.m3.passes)}clean rematch${m.m3.need === 1 ? "" : "es"} after ${MASTERY.DELAY}+ days` });
      if (!m.m3.recallOk && m.m3.recall != null) out.push({ k: "m3", part: "recall", text: `recall ${U.pct(m.m3.recall)} (needs ${U.pct(MASTERY.RECALL)})` });
    }
    return out;
  }
  /** what the interview-ready flag still lacks, as short phrases */
  function readyMissing(m) {
    const r = m.ready;
    const out = [];
    if (r.short > 0) out.push(`+${r.short} rating (to ${r.bar})`);
    if (!m.m1.settled) out.push(`${m.m1.need} more rated match${m.m1.need === 1 ? "" : "es"}`);
    if (r.need > 0) out.push(`${r.need} ${r.solves ? "more " : ""}clean first-attempt solve${r.need === 1 ? "" : "s"}`);
    else if (r.median > MASTERY.READY_SEC) out.push(`median clean solve ${U.fmtClock(r.median)} (needs ≤ ${U.fmtClock(MASTERY.READY_SEC)})`);
    return out;
  }
  /** live mastery of a topic (see masteryOf) */
  OPT.mastery = (topic) => masteryOf(masteryInput(topic, state, U.todayKey(), DATA.problems));
  Object.assign(OPT.mastery, { RULES: MASTERY, of: masteryOf, input: masteryInput, refOf: masteryRef, ref: (topic) => masteryRef(topic, DATA.problems), skillBar, missing: masteryMissing, readyMissing, isRated });

  /* ---- calibration: predicted vs actual, bucketed (research B §2.2.5 for Elo, §2.1.6 for FSRS) ----
     Ranked: Elo's win chance at match start (E) vs the score you got (partial credit, as Elo itself scores it), last 50
     rated matches; the band to watch is where the queue aims (60–80 %). Memory: FSRS's predicted recall at review time vs
     the pass rate (Hard or better) of rematch reviews; other cards (flashcards, insights, templates) get one summary.
     A bucket needs 5 results and a verdict 10 before a gap means anything [ours]. */
  const CAL = { MIN_TOTAL: 10, MIN_BUCKET: 5, BAND: 0.1, LAST: 50, RANKED: [0, 0.5, 0.6, 0.7, 0.8, 1], MEMORY: [0, 0.8, 0.85, 0.9, 0.95, 1], AIM: [0.6, 0.8] };
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  /** n results with predicted sum sp and actual sum sa → {n, predicted, actual, gap, pts, enough, verdict: few|ok|high|low}.
   *  pts = the gap in the whole percentages the panel shows (actual% − predicted%), and the verdict is judged on it, so the
   *  numbers, the sentence and the amber always agree. "high": predictions ran more than BAND above what happened. */
  function calStats(n, sp, sa, min) {
    const predicted = n ? sp / n : null;
    const actual = n ? sa / n : null;
    const gap = n ? r6(actual - predicted) : null;
    const pts = n ? Math.round(actual * 100) - Math.round(predicted * 100) : null;
    const band = Math.round(CAL.BAND * 100);
    const enough = n >= min;
    return { n, predicted, actual, gap, pts, enough, verdict: !enough ? "few" : pts < -band ? "high" : pts > band ? "low" : "ok" };
  }
  const okRow = (r) => !!r && Number.isFinite(r.p) && Number.isFinite(r.a);
  /** Pure: rows [{p: predicted, a: actual}] → [{lo, hi, …calStats}] for each [lo, hi) of `edges`; the last bucket also takes
   *  its top edge, and values outside the edges land in the end buckets */
  function calBuckets(rows, edges, min) {
    const b = [];
    for (let i = 0; i + 1 < edges.length; i++) b.push({ lo: edges[i], hi: edges[i + 1], n: 0, sp: 0, sa: 0 });
    for (const r of rows || []) {
      if (!okRow(r)) continue;
      let i = 0;
      while (i < b.length - 1 && r.p >= b[i].hi) i++;
      b[i].n++;
      b[i].sp += r.p;
      b[i].sa += r.a;
    }
    return b.map((x) => Object.assign({ lo: x.lo, hi: x.hi }, calStats(x.n, x.sp, x.sa, min ?? CAL.MIN_BUCKET)));
  }
  /** Pure: rows → one calStats over all of them */
  function calSummary(rows, min) {
    const ok = (rows || []).filter(okRow);
    return calStats(ok.length, ok.reduce((s, r) => s + r.p, 0), ok.reduce((s, r) => s + r.a, 0), min ?? CAL.MIN_TOTAL);
  }
  /** Pure: ranked calibration of a save → {buckets, total, aim (the 60–80 % band), last} */
  function calRanked(st) {
    const rows = (Array.isArray(st.matches) ? st.matches : [])
      .filter((m) => m && isRated(m) && Number.isFinite(m.expected) && Number.isFinite(m.score))
      .slice(-CAL.LAST)
      .map((m) => ({ p: m.expected, a: m.score }));
    const aim = rows.filter((r) => r.p >= CAL.AIM[0] && r.p < CAL.AIM[1]); // the same [lo, hi) rule as the bands
    return { buckets: calBuckets(rows, CAL.RANKED), total: calSummary(rows), aim: calSummary(aim, CAL.MIN_BUCKET), last: CAL.LAST };
  }
  /** Pure: memory calibration of a save → {buckets, total (rematch reviews), cards (every other card)} */
  function calMemory(st) {
    const log = Array.isArray(st.revlog) ? st.revlog : [];
    const pass = (e) => ({ p: e.R, a: e.grade >= 2 ? 1 : 0 });
    const rows = log.filter(calRow).map(pass);
    const cards = log.filter((e) => e && typeof e.id === "string" && !e.id.startsWith("p:") && e.grade >= 1 && Number.isFinite(e.R)).map(pass);
    return { buckets: calBuckets(rows, CAL.MEMORY), total: calSummary(rows), cards: calSummary(cards) };
  }
  const band = () => Math.round(CAL.BAND * 100);
  /** the one honest sentence about Elo */
  function rankedNote(c) {
    const t = c.total;
    if (!t.enough) return `Not enough data yet: ${t.n} of ${CAL.MIN_TOTAL} rated matches. A gap on a handful of results means nothing, so this fills in as you play.`;
    const s = c.aim.enough ? c.aim : t;
    const head = `${c.aim.enough ? `Where the queue aims (60–80% win chance), over ${s.n} matches,` : `Over your last ${s.n} rated matches`} Elo predicted ${U.pct(s.predicted)} and you averaged ${U.pct(s.actual)}`;
    if (s.verdict === "high") return `${head}: ${-s.pts} points short, so ratings run high. Something is off: the seed ratings, K or the hint caps.`;
    if (s.verdict === "low") return `${head}: ${s.pts} points better, so ratings run low and should keep climbing.`;
    return `${head}: within ${band()} points, so your ratings look honest.`;
  }
  /** the one honest sentence about FSRS */
  function memoryNote(c) {
    const t = c.total;
    if (!t.enough) return `Not enough data yet: ${t.n} of ${CAL.MIN_TOTAL} rematch reviews. First attempts don't count: FSRS has nothing to predict until a problem comes back.`;
    const head = `Over ${t.n} rematches FSRS predicted ${U.pct(t.predicted)} recall and you passed ${U.pct(t.actual)}`;
    if (t.verdict === "high") return `${head}: ${-t.pts} points short. Re-solves fade faster than FSRS's flashcard-fitted defaults expect.`;
    if (t.verdict === "low") return `${head}: ${t.pts} points better. Re-solves stick longer than the defaults expect.`;
    return `${head}: within ${band()} points, so the memory model looks honest.`;
  }
  OPT.calib = {
    RULES: CAL,
    buckets: calBuckets,
    summary: calSummary,
    rankedOf: calRanked,
    memoryOf: calMemory,
    rankedNote,
    memoryNote,
    /** live: {buckets, total, aim, last, note} */
    ranked() {
      const c = calRanked(state);
      c.note = rankedNote(c);
      return c;
    },
    /** live: {buckets, total, cards, note, cal: the rematch interval multiplier (OPT.srs.calibration())} */
    memory() {
      const c = calMemory(state);
      c.note = memoryNote(c);
      c.cal = SRS.calibration();
      return c;
    },
  };

  /* ------------------------------------------------------------------ *
   * Synthesized sound (WebAudio, no assets)                             *
   * ------------------------------------------------------------------ */
  let actx = null;
  const ctx = () => {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
    }
    if (actx.state === "suspended") actx.resume();
    return actx;
  };
  const tone = (freq, dur, type, vol, when, slideTo) => {
    const c = ctx();
    if (!c) return;
    const t0 = c.currentTime + (when || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  };
  const noise = (dur, vol, from, to) => {
    const c = ctx();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(from || 400, c.currentTime);
    f.frequency.exponentialRampToValueAtTime(to || 3000, c.currentTime + dur);
    const g = c.createGain();
    g.gain.value = vol || 0.06;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  };
  const SOUNDS = {
    click: () => tone(1800, 0.04, "square", 0.025),
    hover: () => tone(2600, 0.02, "sine", 0.012),
    select: () => tone(880, 0.07, "triangle", 0.05),
    correct: () => {
      tone(660, 0.12, "triangle", 0.07);
      tone(990, 0.18, "triangle", 0.07, 0.09);
    },
    wrong: () => {
      tone(180, 0.22, "sawtooth", 0.05, 0, 120);
    },
    lock: () => {
      tone(523, 0.1, "square", 0.04);
      tone(784, 0.25, "triangle", 0.06, 0.07);
    },
    tick: () => tone(1200, 0.03, "square", 0.02),
    whoosh: () => noise(0.35, 0.05, 300, 4000),
    rankup: () => {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, "triangle", 0.07, i * 0.08));
    },
    match: () => {
      tone(392, 0.14, "square", 0.04);
      tone(587, 0.14, "square", 0.04, 0.12);
      tone(784, 0.3, "triangle", 0.06, 0.24);
    },
    defuse: () => {
      tone(1400, 0.05, "square", 0.04);
      tone(2100, 0.08, "square", 0.04, 0.06);
    },
    boom: () => {
      noise(0.6, 0.12, 900, 80);
      tone(90, 0.5, "sawtooth", 0.06, 0, 40);
    },
  };
  OPT.sfx = {
    play(name) {
      if (!state.profile.sound) return;
      try {
        (SOUNDS[name] || SOUNDS.click)();
      } catch (e) {}
    },
  };

  /* ------------------------------------------------------------------ *
   * Router                                                              *
   * ------------------------------------------------------------------ */
  OPT.views = OPT.views || {};
  OPT.register = (name, view) => (OPT.views[name] = view);
  OPT.parseHash = () => {
    const raw = location.hash.replace(/^#\/?/, "");
    const [name, q] = raw.split("?");
    const params = {};
    if (q) new URLSearchParams(q).forEach((v, k) => (params[k] = v));
    return { name: name || "lobby", params };
  };
  OPT.go = (name, params) => {
    const q = params ? "?" + new URLSearchParams(params).toString() : "";
    const target = `#/${name}${q}`;
    if (location.hash === target) OPT.bus.emit("route", OPT.parseHash());
    else location.hash = target;
  };

  /* ------------------------------------------------------------------ *
   * UI widgets                                                          *
   * ------------------------------------------------------------------ */
  const h = U.h;
  const UI = (OPT.ui = {});

  UI.toast = function (msg, kind, ms, sub) {
    let wrap = U.$(".toasts");
    if (!wrap) wrap = document.body.appendChild(h("div", { class: "toasts" }));
    const t = h("div", { class: `toast toast--${kind || "red"}` }, msg, sub ? h("div", { class: "muted", style: { fontWeight: 500, letterSpacing: "0.02em", fontFamily: "var(--f-body)", fontSize: "14px", marginTop: "4px" } }, sub) : null);
    wrap.appendChild(t);
    setTimeout(() => {
      t.style.transition = "opacity .3s, transform .3s";
      t.style.opacity = "0";
      t.style.transform = "translateX(30px)";
      setTimeout(() => t.remove(), 320);
    }, ms || 2600);
  };

  /** modal({title, body, actions:[{label, kind, onClick, keepOpen}], wide, onClose}) */
  UI.modal = function ({ title, kicker, body, actions, wide, onClose, dismissable = true }) {
    const close = () => {
      wrap.remove();
      document.removeEventListener("keydown", onKey);
      onClose && onClose();
    };
    const onKey = (e) => {
      if (e.key === "Escape" && dismissable) close();
    };
    const box = h(
      "div",
      { class: `modal ${wide ? "modal--wide" : ""}` },
      kicker ? h("div", { class: "label label--red" }, kicker) : null,
      title ? h("div", { class: "h2", style: { marginBottom: "14px" } }, title) : null,
      typeof body === "string" ? h("div", { html: body }) : body,
      actions && actions.length
        ? h(
            "div",
            { class: "row mt-l", style: { justifyContent: "flex-end" } },
            actions.map((a) =>
              h(
                "button",
                {
                  class: `btn ${a.kind ? "btn--" + a.kind : ""}`,
                  onclick: () => {
                    OPT.sfx.play("click");
                    const r = a.onClick && a.onClick();
                    if (!a.keepOpen && r !== false) close();
                  },
                },
                a.label,
              ),
            ),
          )
        : null,
    );
    const wrap = h("div", { class: "modal-wrap", onclick: (e) => e.target === wrap && dismissable && close() }, box);
    document.body.appendChild(wrap);
    document.addEventListener("keydown", onKey);
    return { close, el: box };
  };

  /** Copy text to the clipboard; if the browser refuses, show it in a box the user can long-press / select. */
  UI.copyText = async function (text, label, sub) {
    const ok = await U.copy(text);
    if (ok) {
      UI.toast(`COPIED${label ? " · " + label : ""}`, "cyan", 2600, sub || null);
      return true;
    }
    const ta = h("textarea", { class: "textarea", readonly: true, rows: 9, style: { fontSize: "15px" } });
    ta.value = text;
    UI.modal({
      kicker: "COPY",
      title: label || "COPY THIS",
      body: h("div", { class: "stack" }, h("p", { class: "muted", style: { margin: 0 } }, "This browser blocked automatic copying. Select the text below (long-press on a phone) and copy it."), ta),
      actions: [{ label: "DONE" }],
    });
    setTimeout(() => {
      try {
        ta.focus();
        ta.select();
      } catch (e) {}
    }, 60);
    return false;
  };

  /** Rank emblem SVG for a rating. */
  UI.emblem = function (rating, size) {
    size = size || 64;
    const info = ELO.tierOf(rating);
    const c = info.tier.color;
    const id = "g" + U.uid();
    const pips = info.division ? ["I", "II", "III"].indexOf(info.division) + 1 : 3;
    const label = info.tier.name;
    const fs = label.length > 6 ? 15 : label.length > 4 ? 19 : 23;
    const svg = `
<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-label="${U.escape(info.label)}">
  <defs>
    <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${c}" stop-opacity="0.38"/>
      <stop offset="1" stop-color="#0A1219" stop-opacity="0.95"/>
    </linearGradient>
  </defs>
  <polygon points="50,3 93,27 93,73 50,97 7,73 7,27" fill="url(#${id})" stroke="${c}" stroke-width="3.5"/>
  <polygon points="50,13 84,32 84,68 50,87 16,68 16,32" fill="none" stroke="${c}" stroke-opacity="0.35" stroke-width="1.5"/>
  <path d="M30 26 L50 15 L70 26" fill="none" stroke="${c}" stroke-width="3"/>
  <text x="50" y="${57 + (fs < 19 ? -1 : 0)}" text-anchor="middle" font-family="Bebas Neue, Impact, sans-serif" font-size="${fs}" fill="#ECE8E1">${U.escape(label)}</text>
  ${[0, 1, 2]
    .map((i) => `<rect x="${38 + i * 9}" y="70" width="6" height="6" transform="rotate(45 ${41 + i * 9} 73)" fill="${i < pips ? c : "none"}" stroke="${c}" stroke-width="1.2"/>`)
    .join("")}
</svg>`;
    const el = h("span", { class: "emblem", html: svg, title: `${info.label} · ${Math.round(rating)}` });
    el.style.setProperty("--glow", c + "88");
    return el;
  };
  UI.rankLabel = (rating) => ELO.tierOf(rating).label;

  /** Animated number. */
  UI.countUp = function (el, from, to, ms, fmt) {
    const t0 = performance.now();
    fmt = fmt || ((v) => U.fmtInt(v));
    ms = ms || 900;
    const step = (now) => {
      const p = U.clamp((now - t0) / ms, 0, 1);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  /** Highlighted code block node. */
  UI.code = function (code, opts) {
    const el = h("pre", { class: "code", html: U.highlightPy(code) });
    if (opts && opts.maxHeight) el.style.maxHeight = opts.maxHeight;
    return el;
  };

  /**
   * Standard multiple-choice block.
   * mcq({prompt, code?, options, answer, explain, kind: "mcq"|"prequestion", onAnswer(correct, idx), columns})
   */
  UI.mcq = function ({ prompt, code, options, answer, explain, kind, onAnswer, columns, compact }) {
    const pre = kind === "prequestion";
    let locked = false;
    const fb = h("div", { class: "mt" });
    const opts = options.map((o, i) =>
      h(
        "button",
        {
          class: "option",
          onclick: () => choose(i),
          onmouseenter: () => !locked && OPT.sfx.play("hover"),
        },
        h("span", { class: "key" }, "ABCDEF"[i]),
        h("span", { html: inlineCode(o) }),
      ),
    );
    function choose(i) {
      if (locked) return;
      locked = true;
      const ok = i === answer;
      opts.forEach((b, j) => {
        b.disabled = true;
        if (j === answer) b.classList.add("correct");
        else if (j === i) b.classList.add(pre ? "selected" : "wrong");
      });
      OPT.sfx.play(ok ? "correct" : pre ? "lock" : "wrong");
      fb.appendChild(
        h(
          "div",
          { class: `feedback ${ok ? "feedback--good" : pre ? "feedback--info" : "feedback--bad"}` },
          h("div", { class: `label ${ok ? "label--mint" : pre ? "label--cyan" : "label--red"}` }, ok ? (pre ? "GOOD INSTINCT" : "CORRECT") : pre ? "LOCKED IN — WATCH FOR THE ANSWER" : "NOT QUITE"),
          h("div", { class: "mt-s", html: inlineCode(explain || "") }),
        ),
      );
      onAnswer && onAnswer(ok, i);
    }
    const longOpts = options.some((o) => o.length > 46);
    return h(
      "div",
      { class: "stack", style: { gap: compact ? "12px" : "16px" } },
      prompt ? h("div", { style: { fontSize: compact ? "19px" : "22px", fontWeight: 600, lineHeight: 1.3 }, html: inlineCode(prompt) }) : null,
      code ? UI.code(code) : null,
      h("div", { class: `options ${!longOpts && (columns || 2) === 2 ? "options--2" : ""}` }, opts),
      fb,
    );
  };
  /** turn `code` spans in plain text into <code> */
  function inlineCode(s) {
    return U.escape(s).replace(/`([^`]+)`/g, "<code>$1</code>");
  }
  UI.inlineCode = inlineCode;

  /** Glyphs for gems (24-unit grid, stroke 2.2; a few are solid so they read as filled shapes). */
  OPT.GLYPHS = {
    play: '<path d="M8 5.2v13.6L19 12z" fill="currentColor" stroke-width="1.6"/>',
    ranked: '<path d="M12 2.8l8 4.5v9.4l-8 4.5-8-4.5V7.3z"/><path d="M8.4 12.6L12 10.4l3.6 2.2"/>',
    range: '<circle cx="12" cy="12" r="7.6"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 1.8v4.4M12 17.8v4.4M1.8 12h4.4M17.8 12h4.4"/>',
    drills: '<path d="M13.2 2.6L5.4 13.4h5.8l-1 8 7.9-10.9h-5.8z" fill="currentColor" stroke-width="1.4"/>',
    review: '<path d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1"/><path d="M19.4 4.4v4.6h-4.6"/>',
    raids: '<path d="M4.6 16.2l-1.1-8.8 4.9 3.6L12 4.6l3.6 6.4 4.9-3.6-1.1 8.8z" fill="currentColor" stroke-width="1.4"/><path d="M4 19.6h16"/>',
    career: '<path d="M5 19.5v-8M11 19.5V5M17 19.5v-6"/><path d="M3 19.5h18"/>',
    plan: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9.6h16M8.4 3v4M15.6 3v4M8.6 14.4l2.4 2.4 4.6-4.6"/>',
    settings: '<circle cx="12" cy="12" r="3.1"/><path d="M12 2.6v2.8M12 18.6v2.8M2.6 12h2.8M18.6 12h2.8M5.4 5.4l2 2M16.6 16.6l2 2M5.4 18.6l2-2M16.6 7.4l2-2"/>',
  };
  /** A glossy 3D icon pill (css/gems.css): gem("drills", "var(--amber)", "lg").
   *  `glyph` is a key of OPT.GLYPHS or raw SVG markup; sizes "xl" | "lg" | "" | "sm" | "xs"; `cls` adds classes. */
  UI.gem = function (glyph, color, size, cls) {
    const inner = OPT.GLYPHS[glyph]
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">${OPT.GLYPHS[glyph]}</svg>`
      : glyph;
    return h("span", { class: `gem${size ? " gem--" + size : ""}${cls ? " " + cls : ""}`, style: { "--gc": color }, html: inner, "aria-hidden": "true" });
  };

  /** ◆◆◇ pips for a topic's mastery (OPT.mastery): skill · form · durable. Reuses .calib-pips (lit by depth.css);
   *  a rusty topic's durable pip is amber (.warn). */
  UI.masteryPips = function (m) {
    const names = ["Skill", "Form", "Durable"];
    const met = [m.m1.ok, m.m2.ok, m.m3.ok];
    const rusty = m.status === "rusty";
    const word = (i) => (met[i] ? "met" : i === 2 && rusty ? "rusty" : "not yet");
    const label = names.map((n, i) => `${n} ${word(i)}`).join(", ");
    return h("span", { class: "calib-pips ms-pips", role: "img", "aria-label": label, title: label }, met.map((ok, i) => h("span", { class: ok ? "ok" : i === 2 && rusty ? "warn" : null })));
  };

  /** Rating change readout: "+18  1432 → 1450  O(n²) · II". */
  UI.ratingDelta = function (res, label) {
    const up = res.delta >= 0;
    const num = h("span", { class: up ? "delta-up" : "delta-down" }, (up ? "+" : "") + "0");
    const after = h("span", { class: "display", style: { fontSize: "40px" } }, String(res.before));
    const el = h(
      "div",
      { class: "card card--flat", style: { borderTop: `3px solid ${up ? "var(--mint)" : "var(--red)"}` } },
      h("div", { class: "label" }, label || `${OPT.topic(res.topic).name.toUpperCase()} RATING`),
      h("div", { class: "row", style: { gap: "18px", marginTop: "6px" } }, UI.emblem(res.after, 64), h("div", null, h("div", { class: "row", style: { gap: "12px", alignItems: "baseline" } }, after, num), h("div", { class: "label" }, ELO.tierOf(res.after).label))),
    );
    setTimeout(() => {
      UI.countUp(after, res.before, res.after, 1100);
      UI.countUp(num, 0, res.delta, 1100, (v) => (v >= 0 ? "+" : "") + Math.round(v));
    }, 250);
    return el;
  };

  /** Small particle burst (wins). */
  UI.burst = function (x, y, colors) {
    colors = colors || ["#FF4655", "#3EF0B8", "#ECE8E1", "#FFC24B"];
    const cvs = h("canvas", { style: { position: "fixed", inset: "0", pointerEvents: "none", zIndex: 130 } });
    cvs.width = innerWidth;
    cvs.height = innerHeight;
    document.body.appendChild(cvs);
    const g = cvs.getContext("2d");
    const parts = Array.from({ length: 70 }, () => ({
      x,
      y,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.9) * 13,
      s: 3 + Math.random() * 6,
      r: Math.random() * Math.PI,
      c: colors[Math.floor(Math.random() * colors.length)],
    }));
    let t = 0;
    const step = () => {
      t++;
      g.clearRect(0, 0, cvs.width, cvs.height);
      parts.forEach((p) => {
        p.vy += 0.42;
        p.x += p.vx;
        p.y += p.vy;
        p.r += 0.2;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.r);
        g.globalAlpha = Math.max(0, 1 - t / 70);
        g.fillStyle = p.c;
        g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
        g.restore();
      });
      if (t < 72) requestAnimationFrame(step);
      else cvs.remove();
    };
    requestAnimationFrame(step);
  };

  /** Section header "01 // TITLE" with optional right-side node. */
  UI.section = function (idx, title, right) {
    return h(
      "div",
      { class: "section-head" },
      h("div", { class: "h2" }, idx ? h("span", { class: "idx" }, idx) : null, title),
      right || null,
    );
  };

  /** Hexagon radar chart of topic ratings (SVG node). */
  UI.radar = function (values, size) {
    size = size || 320;
    const n = values.length;
    const cx = size / 2;
    const cy = size / 2;
    const R = size * 0.36;
    const lo = 800;
    const hi = 2400;
    const pt = (i, r) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    };
    const rings = [0.25, 0.5, 0.75, 1].map((f) => values.map((_, i) => pt(i, R * f).join(",")).join(" "));
    const poly = values.map((v, i) => pt(i, R * U.clamp((v.value - lo) / (hi - lo), 0.04, 1)).join(",")).join(" ");
    const svg = `
<svg viewBox="0 0 ${size} ${size}" style="width:100%;max-width:${size}px;height:auto;display:block">
  ${rings.map((r, k) => `<polygon points="${r}" fill="none" stroke="rgba(236,232,225,${k === 3 ? 0.18 : 0.07})" stroke-width="1"/>`).join("")}
  ${values.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${pt(i, R)[0]}" y2="${pt(i, R)[1]}" stroke="rgba(236,232,225,0.07)"/>`).join("")}
  <polygon points="${poly}" fill="rgba(255,70,85,0.22)" stroke="#FF4655" stroke-width="2.5" style="filter: drop-shadow(0 0 8px rgba(255,70,85,.5))"/>
  ${values.map((v, i) => { const [x, y] = pt(i, R * U.clamp((v.value - lo) / (hi - lo), 0.04, 1)); return `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" transform="rotate(45 ${x} ${y})" fill="${v.color}"/>`; }).join("")}
  ${values
    .map((v, i) => {
      const [x, y] = pt(i, R + 30);
      return `<text x="${x}" y="${y - 4}" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="12" letter-spacing="2" fill="#93A4B3">${U.escape(v.label)}</text><text x="${x}" y="${y + 14}" text-anchor="middle" font-family="Bebas Neue, sans-serif" font-size="18" fill="${v.color}">${Math.round(v.value)}</text>`;
    })
    .join("")}
</svg>`;
    return h("div", { html: svg, style: { display: "flex", justifyContent: "center" } });
  };

  /** Sparkline / line chart for rating history. points: [{x (0..1), y (value)}] */
  UI.lineChart = function (series, w, hgt) {
    w = w || 640;
    hgt = hgt || 200;
    if (!series.length) return h("div", { class: "empty" }, "Play rated matches to see your rating curve.");
    const ys = series.map((p) => p.y);
    let lo = Math.min(...ys) - 40;
    let hi = Math.max(...ys) + 40;
    const X = (i) => 30 + (i / Math.max(1, series.length - 1)) * (w - 50);
    const Y = (v) => 10 + (1 - (v - lo) / (hi - lo)) * (hgt - 30);
    const d = series.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`).join(" ");
    const area = `${d} L${X(series.length - 1)},${hgt - 20} L${X(0)},${hgt - 20} Z`;
    const tierLines = ELO.TIERS.filter((t) => t.min > lo && t.min < hi)
      .map((t) => `<line x1="30" x2="${w - 20}" y1="${Y(t.min)}" y2="${Y(t.min)}" stroke="${t.color}" stroke-opacity=".35" stroke-dasharray="4 6"/><text x="${w - 22}" y="${Y(t.min) - 4}" text-anchor="end" font-family="Bebas Neue" font-size="14" fill="${t.color}" fill-opacity=".8">${t.name}</text>`)
      .join("");
    const svg = `
<svg width="100%" viewBox="0 0 ${w} ${hgt}" preserveAspectRatio="none" style="max-height:${hgt}px">
  <defs><linearGradient id="lcg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#FF4655" stop-opacity=".35"/><stop offset="1" stop-color="#FF4655" stop-opacity="0"/></linearGradient></defs>
  ${tierLines}
  <path d="${area}" fill="url(#lcg)"/>
  <path d="${d}" fill="none" stroke="#FF4655" stroke-width="2.5"/>
  <circle cx="${X(series.length - 1)}" cy="${Y(series[series.length - 1].y)}" r="5" fill="#ECE8E1"/>
</svg>`;
    return h("div", { html: svg });
  };
})();
