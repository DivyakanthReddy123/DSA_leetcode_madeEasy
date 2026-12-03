/* =====================================================================
   DRILLS — the arcade: Pattern Flick · Defuse · Code Assembly · Trace Shot · Constraint Flick · Template Sprint
   Hub: #/drills   Deep links: #/drills?mode=flick|defuse|assembly|trace|constraint|sprint
   Progress lives in state.drills.<mode>. Drills award XP only — they
   never touch rating (interleaved practice should feel hard for free).
   ===================================================================== */
(function () {
  "use strict";
  const U = OPT.util;
  const { h, clamp, shuffle, fmtInt } = U;
  const D = () => (OPT.data && OPT.data.drills) || {};
  const sfx = (n) => {
    try { OPT.sfx.play(n); } catch (e) {}
  };
  const now = () => (window.performance && performance.now ? performance.now() : Date.now());

  /* ------------------------------------------------------------------ *
   * Modes                                                               *
   * ------------------------------------------------------------------ */
  const MODES = [
    {
      id: "flick", name: "PATTERN FLICK", tag: "RECOGNITION", color: "red", unit: "10 PROMPTS · 15 S EACH",
      blurb: "A problem flashes up. Flick to the pattern that cracks it before the clock runs dry.",
      rules: ["10 mixed prompts — never the same pattern twice in a row.", "15 seconds each. Faster answers score more.", "Chain correct answers for a combo multiplier (×1.5 at 3, ×2 at 5, ×3 at 8).", "Every answer reveals the TELL: the words in the statement that give the pattern away."],
      keys: [["1–4 / A–D", "pick a pattern"], ["ENTER / SPACE", "next prompt"], ["ESC", "quit the round"]],
      why: "Problem types are mixed on purpose. Interleaved practice trains the skill tests actually demand — choosing the technique — and beats blocked practice on delayed tests, even though it feels harder while you do it.",
    },
    {
      id: "defuse", name: "DEFUSE", tag: "BUG HUNT", color: "amber", unit: "3 BOMBS · 60 S FUSE",
      blurb: "One wrong line is wired to the timer. Find it, then cut the right wire before it blows.",
      rules: ["Each bomb is a short Python function with exactly ONE bug, plus intel: a test it fails.", "Phase 1 — click the buggy line. Wrong line: −8 s.", "Phase 2 — cut the right wire: pick the correct fix. Wrong wire: −10 s.", "Score = 100 + 10 per second left on the fuse."],
      keys: [["↑ ↓ + ENTER", "aim & lock a line"], ["1–4 / A–D", "cut a wire"], ["ENTER / SPACE", "next bomb"], ["ESC", "quit the round"]],
      why: "Debugging is pattern recognition for failure: missing base cases, shared lists, stale memo keys, off-by-one loops. Spotting them fast in someone else's code is how you stop writing them.",
    },
    {
      id: "assembly", name: "CODE ASSEMBLY", tag: "PARSONS", color: "cyan", unit: "2 PUZZLES · NO CLOCK",
      blurb: "A correct solution, shredded. Rebuild it line by line — and leave the decoys on the floor.",
      rules: ["Lines keep their indentation; you choose the order.", "1–2 decoy lines don't belong anywhere.", "CHECK marks the first line that's out of place.", "Fewer checks, no hints and a quick build score highest."],
      keys: [["↑ ↓ ← →", "move the cursor"], ["ENTER / SPACE", "move line across"], ["ALT + ↑ ↓", "reorder your solution"], ["C / CTRL+ENTER", "check"], ["H", "hint"], ["ESC", "quit"]],
      why: "Parsons problems teach as much as writing the code from scratch in a fraction of the time — you rehearse the template's structure without fighting syntax.",
    },
    {
      id: "trace", name: "TRACE SHOT", tag: "PREDICT OUTPUT", color: "mint", unit: "8 SNIPPETS · STREAK",
      blurb: "Read the snippet, call the shot: what prints, what returns, how many calls.",
      rules: ["8 short recursive / DP / greedy snippets.", "Predict the output — every answer was produced by really running the code.", "Streak multiplier: each hit in a row is worth more.", "Timer optional (25 s) — toggle it below."],
      keys: [["1–4 / A–D", "call the shot"], ["ENTER / SPACE", "next snippet"], ["ESC", "quit the round"]],
      why: "Tracing by hand builds the mental model of the call stack: what runs on the way down, what runs on the way back up, and why caches change everything.",
    },
    {
      id: "constraint", name: "CONSTRAINT FLICK", tag: "BIG-O BUDGET", color: "red", unit: "10 CONSTRAINTS · 6 S EACH",
      blurb: "A constraint line flashes up — n and a time limit. Call the complexity budget before you've had a single idea.",
      rules: ["10 constraint lines: n from 8 to 10¹⁸, time limits of 1–2 s, in Python.", "Pick the SLOWEST class that still fits — faster ones pass too, but they're more work than you need.", "6 seconds each; aim for 3. Combo multiplier like Pattern Flick.", "Every answer shows the step counts that decide it (≈ 10⁷ Python steps per second)."],
      keys: [["1–4 / A–D", "pick a class"], ["ENTER / SPACE", "next constraint"], ["ESC", "quit the round"]],
      why: "Top solvers read the constraints first: n ≤ 20 means exponential is fine, n ≤ 2·10⁵ means n log n. That one glance kills wrong approaches on every problem, forever — the highest-ROI hour in DSA.",
    },
    {
      id: "sprint", name: "TEMPLATE SPRINT", tag: "FROM MEMORY", color: "violet", unit: "3 TEMPLATES · HIDDEN TESTS",
      blurb: "Binary search, BFS, Dijkstra, union-find… type the core templates from memory against a clock. Hidden tests decide.",
      rules: ["3 templates per sprint: the ones due for review first, then new ones.", "New template: study it, then it disappears and you write it cold.", "Blank editor, paste off. RUN TESTS runs hidden tests in Python in your browser.", "Pass on the first run within the target → it comes back later; slow, several runs or GIVE UP → sooner."],
      keys: [["CTRL + ENTER", "run the tests"], ["TAB", "indent 4 spaces"], ["ESC", "quit"]],
      why: "Templates you can write in under two minutes make you fast AND correct under pressure: your attention goes to the problem, not to off-by-ones. Spaced, cold rewrites are what move them into long-term memory.",
    },
  ];
  const MODE = (id) => MODES.find((m) => m.id === id);

  const ICONS = {
    flick: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="5"/><path d="M24 2v10M24 36v10M2 24h10M36 24h10"/></svg>',
    defuse: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="22" cy="28" r="14"/><path d="M31 17l5-5M34 8l2-4M40 12l4-2M38 6l3 3"/><path d="M16 28h12M22 22v12" stroke-width="2"/></svg>',
    assembly: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M6 8h22M12 18h26M12 28h20M6 38h28"/><path d="M40 34l4 4-4 4" stroke-width="2.2"/></svg>',
    trace: '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M4 40C14 40 16 10 26 10s10 18 18 18"/><path d="M38 22l6 6-7 4"/><circle cx="4" cy="40" r="2.5" fill="currentColor"/></svg>',
  };

  ICONS.constraint = '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M6 38h36"/><path d="M8 36C16 35 22 28 26 18s8-12 14-13"/><path d="M8 36c10 0 18-2 30-10" stroke-dasharray="3 3"/><circle cx="26" cy="18" r="3" fill="currentColor"/></svg>';
  ICONS.sprint = '<svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="24" cy="27" r="15"/><path d="M24 27l7-6M20 6h8M24 6v6"/><path d="M12 15l-3-3M36 15l3-3"/></svg>';

  /* ------------------------------------------------------------------ *
   * Persistence — state.drills.<mode>                                   *
   * ------------------------------------------------------------------ */
  const st = (mode) => ((OPT.store.state.drills || {})[mode]) || {};
  function save(mode, fn) {
    OPT.store.update((s) => {
      s.drills = s.drills || {};
      const m = (s.drills[mode] = s.drills[mode] || {});
      fn(m);
    });
  }
  /** Remember recently played ids so rounds rotate through the pool. */
  function remember(mode, ids, keep) {
    save(mode, (m) => {
      const r = (m.recent || []).filter((x) => !ids.includes(x)).concat(ids);
      m.recent = r.slice(-keep);
    });
  }
  /** Pick n items, preferring ones not seen recently (and optional priority boost). */
  function pickItems(pool, n, mode, boost) {
    const recent = new Set(st(mode).recent || []);
    return pool
      .map((it) => ({ it, k: (recent.has(it.id) ? 1 : 0) - (boost ? boost(it) : 0) + Math.random() * 0.9 }))
      .sort((a, b) => a.k - b.k)
      .slice(0, n)
      .map((x) => x.it);
  }
  /** Record a finished round: last, bests, XP, activity log. Returns {key: "new"|"first"} for beaten bests. */
  function finishRound(mode, rec, bestKeys) {
    const prev = Object.assign({}, st(mode).best || {});
    const flags = {};
    save(mode, (m) => {
      m.rounds = (m.rounds || 0) + 1;
      m.last = Object.assign({ t: Date.now() }, rec);
      m.best = m.best || {};
      bestKeys.forEach((k) => {
        if (rec[k] == null) return;
        if (m.best[k] == null || rec[k] > m.best[k]) {
          flags[k] = prev[k] == null ? "first" : "new";
          m.best[k] = rec[k];
        }
      });
    });
    OPT.player.addXP(15, `${MODE(mode).name} round`);
    OPT.player.log("drills");
    const all = OPT.store.state.drills || {};
    if (MODES.every((m) => all[m.id] && all[m.id].rounds)) OPT.player.award("drills-loadout", "FULL LOADOUT", "Finished a round in every drill.");
    return flags;
  }

  /* ------------------------------------------------------------------ *
   * Small helpers                                                       *
   * ------------------------------------------------------------------ */
  const pct = (x) => `${Math.round((x || 0) * 100)}%`;
  const ago = (t) => (t && U.timeAgo ? U.timeAgo(t) : "");
  const kbd = (k) => h("span", { class: "kbd" }, k);
  const icon = (id, cls) => h("span", { class: `dr-icon ${cls || ""}`, html: ICONS[id] });
  /** the mode's icon as a glossy gem (css/gems.css), tinted by the tile's --mc */
  const gem = (id, size) => h("span", { class: `gem gem--s48${size ? " gem--" + size : ""}`, style: { "--gc": "var(--mc)" }, html: ICONS[id], "aria-hidden": "true" });
  const stat = (label, value, flag) =>
    h("div", { class: "stat dr-stat" }, h("div", { class: "stat-v" }, value), h("div", { class: "stat-l" }, label, flag ? h("span", { class: `dr-pb dr-pb--${flag}` }, flag === "new" ? "NEW PB" : "FIRST") : null));
  /** Floating "+120" / "−8 S" near an element. */
  function floatText(anchor, text, kind) {
    if (!anchor || !anchor.getBoundingClientRect) return;
    const r = anchor.getBoundingClientRect();
    const el = h("div", { class: `dr-float dr-float--${kind || "mint"}`, style: { left: `${r.left + r.width / 2}px`, top: `${r.top + 4}px` } }, text);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }
  function burstAt(el, colors) {
    if (!el || !OPT.ui.burst) return;
    const r = el.getBoundingClientRect();
    OPT.ui.burst(r.left + r.width / 2, r.top + r.height / 2, colors);
  }
  /** Re-trigger a CSS animation class. */
  function flash(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }
  const optLetter = (i) => "ABCD"[i];
  /** 1–4 or A–D → option index, else -1. */
  function optKey(e) {
    const k = e.key.toLowerCase();
    if (k >= "1" && k <= "4") return +k - 1;
    const i = "abcd".indexOf(k);
    return k.length === 1 ? i : -1;
  }
  const isGo = (e) => e.key === "Enter" || e.key === " " || e.key === "Spacebar";

  /* ------------------------------------------------------------------ *
   * View                                                                *
   * ------------------------------------------------------------------ */
  OPT.register("drills", {
    title: "Drills",
    render(root, params) {
      root.classList.add("drills");
      const ctx = { root, onKey: null, timers: [], clocks: [], dead: false };
      ctx.later = (fn, ms) => {
        const id = setTimeout(() => !ctx.dead && fn(), ms);
        ctx.timers.push(id);
        return id;
      };
      ctx.teardown = () => {
        ctx.timers.forEach(clearTimeout);
        ctx.timers = [];
        ctx.clocks.forEach((c) => c.stop());
        ctx.clocks = [];
        ctx.onKey = null;
        document.body.classList.remove("dr-shake-body");
      };
      /** Clock with absolute deadline; onFrame(msLeft) every frame, onEnd once. */
      ctx.clock = (ms, onFrame, onEnd) => {
        let end = now() + ms;
        let raf = 0;
        let stopped = false;
        const frame = () => {
          if (stopped || ctx.dead) return;
          const left = Math.max(0, end - now());
          onFrame(left);
          if (left <= 0) {
            stopped = true;
            onEnd();
            return;
          }
          raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
        const c = {
          stop() { stopped = true; cancelAnimationFrame(raf); },
          add(d) { end += d; },
          left() { return Math.max(0, end - now()); },
          get stopped() { return stopped; },
        };
        ctx.clocks.push(c);
        return c;
      };
      ctx.screen = (node) => {
        ctx.teardown();
        root.innerHTML = "";
        root.appendChild(node);
        window.scrollTo({ top: 0 });
      };
      ctx.hub = () => showHub(ctx);
      ctx.mode = (id) => showMode(ctx, id);
      ctx.play = (id, opts) => startRound(ctx, id, opts || {});

      const onKey = (e) => {
        if (!ctx.onKey || e.defaultPrevented) return;
        if (document.querySelector(".modal-wrap")) return;
        const t = e.target;
        if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
        if (e.metaKey || (e.ctrlKey && e.key !== "Enter")) return;
        if (ctx.onKey(e) === true) e.preventDefault();
      };
      document.addEventListener("keydown", onKey);

      const mode = MODE(params.mode) ? params.mode : null;
      if (mode && params.play) {
        try { history.replaceState(null, "", `#/drills?mode=${mode}`); } catch (e) {}
        ctx.play(mode, { puzzle: params.puzzle });
      } else if (mode) ctx.mode(mode);
      else ctx.hub();

      return () => {
        ctx.dead = true;
        ctx.teardown();
        document.removeEventListener("keydown", onKey);
        document.querySelectorAll(".dr-float, .dr-boom-flash").forEach((n) => n.remove());
      };
    },
  });

  /* ------------------------------------------------------------------ *
   * Hub                                                                 *
   * ------------------------------------------------------------------ */
  function pbStats(id) {
    const s = st(id);
    const b = s.best || {};
    const d = D();
    if (id === "flick") return [["BEST SCORE", b.score != null ? fmtInt(b.score) : "—"], ["BEST COMBO", b.combo != null ? `×${b.combo}` : "—"], ["BEST ACC", b.acc != null ? pct(b.acc) : "—"]];
    if (id === "defuse") return [["BEST SCORE", b.score != null ? fmtInt(b.score) : "—"], ["DEFUSED", fmtInt(s.defused || 0)], ["ARCHIVE", `${Object.keys(s.ids || {}).length}/${(d.defuse || []).length}`]];
    if (id === "assembly") return [["BEST SCORE", b.score != null ? fmtInt(b.score) : "—"], ["SOLVED", `${Object.keys(s.solved || {}).length}/${(d.parsons || []).length}`], ["FIRST TRY", fmtInt(s.firstTry || 0)]];
    if (id === "constraint") return [["BEST SCORE", b.score != null ? fmtInt(b.score) : "—"], ["BEST COMBO", b.combo != null ? `×${b.combo}` : "—"], ["BEST ACC", b.acc != null ? pct(b.acc) : "—"]];
    if (id === "sprint") {
      const q = OPT.sprintQueue ? OPT.sprintQueue() : { due: [], fresh: [] };
      return [["DUE NOW", fmtInt(q.due.length)], ["LEARNED", `${(OPT_DATA.templates || []).length - q.fresh.length}/${(OPT_DATA.templates || []).length}`], ["PASSED", fmtInt(s.done || 0)]];
    }
    return [["BEST SCORE", b.score != null ? fmtInt(b.score) : "—"], ["BEST STREAK", b.streak != null ? String(b.streak) : "—"], ["BEST ACC", b.acc != null ? pct(b.acc) : "—"]];
  }
  function lastLine(id) {
    const l = st(id).last;
    if (!l) return "NO ROUNDS YET — FIRST ONE SETS YOUR BENCHMARK";
    const when = ago(l.t);
    if (id === "flick") return `LAST · ${l.correct}/${l.total} · ${fmtInt(l.score)} PTS · COMBO ×${l.combo} · ${when}`;
    if (id === "defuse") return `LAST · ${l.defusedCount}/${l.total} DEFUSED · ${fmtInt(l.score)} PTS · ${when}`;
    if (id === "assembly") return `LAST · ${l.solvedCount}/${l.total} BUILT · ${l.checks} CHECKS · ${fmtInt(l.score)} PTS · ${when}`;
    if (id === "constraint") return `LAST · ${l.correct}/${l.total} · ${l.fast}/${l.total} INSIDE 3 S · ${fmtInt(l.score)} PTS · ${when}`;
    if (id === "sprint") return `LAST · ${l.correct}/${l.total} TEMPLATES PASSED · ${when}`;
    return `LAST · ${l.correct}/${l.total} · STREAK ${l.streak} · ${fmtInt(l.score)} PTS · ${when}`;
  }

  function showHub(ctx) {
    const today = OPT.player.today() || {};
    const all = OPT.store.state.drills || {};
    const rounds = MODES.reduce((s, m) => s + ((all[m.id] && all[m.id].rounds) || 0), 0);
    const cards = MODES.map((m, i) =>
      h(
        "div",
        {
          class: `card card--hover dr-mode dr-c-${m.color}`,
          tabindex: "0",
          onclick: () => {
            sfx("click");
            OPT.go("drills", { mode: m.id });
          },
          onmouseenter: () => sfx("hover"),
        },
        h("div", { class: "dr-mode-top" }, gem(m.id), h("div", { class: "dr-mode-tags" }, h("span", { class: "label dr-accent" }, m.tag), h("span", { class: "label" }, m.unit)), h("span", { class: "kbd dr-hotkey" }, String(i + 1))),
        h("div", { class: "h2 dr-mode-name" }, m.name),
        h("p", { class: "muted dr-mode-blurb" }, m.blurb),
        h("div", { class: "dr-pbs" }, pbStats(m.id).map(([l, v]) => stat(l, v))),
        h("div", { class: "dr-last" }, lastLine(m.id)),
        h(
          "div",
          { class: "row dr-mode-actions" },
          h(
            "button",
            {
              class: `btn btn--lg dr-btn-${m.color}`,
              onclick: (e) => {
                e.stopPropagation();
                sfx("match");
                OPT.go("drills", { mode: m.id, play: "1" });
              },
            },
            "▶ PLAY",
          ),
          h("button", { class: "btn btn--ghost btn--sm", onclick: (e) => (e.stopPropagation(), sfx("click"), OPT.go("drills", { mode: m.id })) }, "BRIEFING"),
        ),
      ),
    );
    const node = h(
      "div",
      { class: "dr-hub" },
      h(
        "div",
        { class: "dr-hero" },
        h("div", { class: "label label--red" }, "DRILLS // AIM TRAINER FOR ALGORITHMS"),
        h("div", { class: "h1 dr-title" }, "DRILLS", h("span", { class: "slash" }, "//")),
        h("p", { class: "lead" }, "Short, replayable rounds that build split-second instincts: name the pattern, defuse the bug, assemble the template, call the output, read the constraints, type the templates from memory. Two to four minutes each. Run them cold, run them often."),
        h(
          "div",
          { class: "dr-hero-stats" },
          stat("ROUNDS TODAY", fmtInt(today.drills || 0)),
          stat("ROUNDS ALL-TIME", fmtInt(rounds)),
          stat("DAY STREAK", fmtInt(OPT.player.streak())),
        ),
      ),
      h("div", { class: "grid grid-2 dr-modes stagger" }, cards),
      h(
        "button",
        { class: "card card--hover dr-idioms-tile", onclick: () => (sfx("click"), openIdioms()) },
        h("div", { class: "label label--cyan" }, "CHEAT CARD"),
        h("div", { class: "h3" }, "PYTHON CP IDIOMS"),
        h("p", { class: "muted", style: { margin: 0 } }, `${(OPT_DATA.idioms || []).length} snippets with real outputs: heapq, bisect, deque, Counter, @cache, deep recursion, fast input…`),
      ),
      h("p", { class: "muted dr-foot" }, "Drills award XP and never touch your rating — mixed practice is supposed to feel hard. ", h("span", { class: "kbd-hint" }, kbd("1"), "–", kbd("6"), " open a drill.")),
    );
    ctx.screen(node);
    ctx.onKey = (e) => {
      const i = /^[1-6]$/.test(e.key) ? Number(e.key) - 1 : -1;
      if (i >= 0 && MODES[i]) {
        sfx("click");
        OPT.go("drills", { mode: MODES[i].id });
        return true;
      }
    };
  }

  /* ------------------------------------------------------------------ *
   * Mode briefing screen                                                *
   * ------------------------------------------------------------------ */
  function showMode(ctx, id) {
    const m = MODE(id);
    const s = st(id);
    const extra = modeExtra(ctx, id);
    const play = h("button", { class: `btn btn--xl btn--block dr-btn-${m.color} dr-play`, onclick: () => (sfx("match"), ctx.play(id)) }, "▶ PLAY");
    const node = h(
      "div",
      { class: `dr-brief dr-c-${m.color}` },
      h("button", { class: "dr-back", onclick: () => (sfx("click"), OPT.go("drills")) }, "‹ ALL DRILLS"),
      h(
        "div",
        { class: "dr-brief-head" },
        gem(id, "lg"),
        h("div", null, h("div", { class: "label dr-accent" }, `${m.tag} · ${m.unit}`), h("div", { class: "h1" }, m.name), h("p", { class: "lead", style: { margin: "8px 0 0" } }, m.blurb)),
      ),
      h(
        "div",
        { class: "dr-brief-grid" },
        h(
          "div",
          { class: "stack" },
          h(
            "div",
            { class: "card card--flat" },
            h("div", { class: "label" }, "HOW IT PLAYS"),
            h("ol", { class: "dr-rules" }, m.rules.map((r) => h("li", null, r))),
            h("div", { class: "dr-keys" }, m.keys.map(([k, v]) => h("div", { class: "dr-keyrow" }, kbd(k), h("span", { class: "muted" }, v)))),
          ),
          h("div", { class: "card card--flat dr-why" }, h("div", { class: "label label--cyan" }, "WHY IT WORKS"), h("p", { class: "muted", style: { margin: "6px 0 0" } }, m.why)),
          extra.left || null,
        ),
        h(
          "div",
          { class: "stack" },
          h(
            "div",
            { class: "card card--accent dr-pbcard" },
            h("div", { class: "label" }, "PERSONAL BESTS"),
            h("div", { class: "dr-pbs dr-pbs--big" }, pbStats(id).map(([l, v]) => stat(l, v))),
            h("div", { class: "dr-last" }, lastLine(id)),
            h("div", { class: "dr-last" }, `ROUNDS PLAYED · ${fmtInt(s.rounds || 0)}`),
            extra.beforePlay || null,
            play,
            h("div", { class: "muted dr-hint" }, kbd("ENTER"), " to play · ", kbd("ESC"), " back to all drills"),
          ),
          extra.right || null,
        ),
      ),
    );
    ctx.screen(node);
    ctx.onKey = (e) => {
      if (isGo(e)) {
        sfx("match");
        ctx.play(id);
        return true;
      }
      if (e.key === "Escape") {
        sfx("click");
        OPT.go("drills");
        return true;
      }
    };
  }

  /** Mode-specific briefing panels. */
  function modeExtra(ctx, id) {
    const s = st(id);
    if (id === "constraint") return { right: budgetCard() };
    if (id === "sprint") return sprintExtra();
    if (id === "flick") {
      const conf = Object.entries(s.confusion || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
      return {
        right: h(
          "div",
          { class: "card card--flat" },
          h("div", { class: "label label--amber" }, "MOST CONFUSED PAIRS · ALL-TIME"),
          conf.length
            ? h("div", { class: "dr-conf" }, conf.map(([k, n]) => confRow(k, n)))
            : h("p", { class: "muted", style: { margin: "8px 0 0" } }, "No mix-ups recorded yet. They'll show up here — and the game will start serving them to you more often."),
        ),
        left: h(
          "div",
          { class: "card card--flat" },
          h("div", { class: "label" }, "THE 13 PATTERNS"),
          h("div", { class: "dr-patlist" }, (D().patterns || []).map((p) => h("div", { class: "dr-pat" }, h("b", null, p.name), h("span", { class: "muted" }, p.hint)))),
        ),
      };
    }
    if (id === "defuse") {
      const ids = s.ids || {};
      const list = D().defuse || [];
      return {
        right: h(
          "div",
          { class: "card card--flat" },
          h("div", { class: "label label--amber" }, `BOMB ARCHIVE · ${Object.keys(ids).length}/${list.length} DEFUSED`),
          h("div", { class: "dr-archive" }, list.map((b) => h("span", { class: `dr-arch ${ids[b.id] ? "on" : ""}`, title: ids[b.id] ? `${b.title} — defused` : "Not defused yet" }, ids[b.id] ? b.title : "? ? ?"))),
          h("div", { class: "muted dr-hint" }, `${fmtInt(s.defused || 0)} defused · ${fmtInt(s.booms || 0)} detonations all-time`),
        ),
      };
    }
    if (id === "assembly") {
      const solved = s.solved || {};
      return {
        right: h(
          "div",
          { class: "card card--flat" },
          h("div", { class: "label label--cyan" }, "PUZZLE BAY · PICK ONE TO PRACTISE"),
          h(
            "div",
            { class: "dr-bay" },
            (D().parsons || []).map((p) =>
              h(
                "button",
                { class: `dr-bayitem ${solved[p.id] ? "on" : ""}`, onclick: () => (sfx("select"), ctx.play("assembly", { puzzle: p.id })), onmouseenter: () => sfx("hover") },
                h("span", { class: "dr-bay-check" }, solved[p.id] ? "✓" : ""),
                h("span", { class: "dr-bay-name" }, p.title),
                h("span", { class: `chip chip--${topicChip(p.topic)}` }, OPT.topic(p.topic).short),
                solved[p.id] ? h("span", { class: "muted dr-bay-t" }, U.fmtClock(solved[p.id].time)) : null,
              ),
            ),
          ),
        ),
      };
    }
    // trace: timer toggle
    const timed = s.timed !== false;
    const seg = h(
      "div",
      { class: "seg" },
      [["TIMER ON · 25 S", true], ["TIMER OFF", false]].map(([lab, v]) =>
        h("button", { class: timed === v ? "on" : "", onclick: (e) => {
          sfx("select");
          save("trace", (m) => (m.timed = v));
          [...e.currentTarget.parentNode.children].forEach((b) => b.classList.remove("on"));
          e.currentTarget.classList.add("on");
        } }, lab),
      ),
    );
    return { beforePlay: h("div", { class: "dr-timer-opt" }, h("div", { class: "label" }, "SHOT CLOCK"), seg) };
  }
  const topicChip = (t) => ({ recursion: "cyan", backtracking: "violet", dp: "amber", greedy: "mint" })[t] || "red";
  function confRow(key, n) {
    const [a, b] = key.split(">");
    const P = patName;
    return h("div", { class: "dr-confrow" }, h("span", { class: "chip chip--mint" }, P(a)), h("span", { class: "muted" }, "mistaken for"), h("span", { class: "chip chip--red" }, P(b)), h("span", { class: "dr-confn" }, `×${n}`));
  }
  const patName = (id) => {
    const p = (D().patterns || []).find((x) => x.id === id);
    return p ? p.name : id;
  };

  /* ------------------------------------------------------------------ *
   * Round frame shared by every mode                                    *
   * ------------------------------------------------------------------ */
  function startRound(ctx, id, opts) {
    const d = D();
    const empty = { flick: d.flick, defuse: d.defuse, assembly: d.parsons, trace: d.trace, constraint: [1], sprint: OPT_DATA.templates }[id];
    if (!empty || !empty.length) {
      OPT.ui.toast("DRILL CONTENT MISSING", "red", 3000, "data/drills.js did not load.");
      return ctx.mode(id);
    }
    sfx("whoosh");
    if (id === "flick") return playFlick(ctx);
    if (id === "trace") return playTrace(ctx);
    if (id === "constraint") return playConstraint(ctx);
    if (id === "sprint") return playSprint(ctx);
    if (id === "defuse") return playDefuse(ctx);
    return playAssembly(ctx, opts.puzzle);
  }
  /** HUD bar: mode name, progress pips, score, quit button. */
  function hud(ctx, id, total) {
    const m = MODE(id);
    const pips = h("div", { class: "dr-pips" }, Array.from({ length: total }, () => h("i")));
    const score = h("span", { class: "dr-hud-score" }, "0");
    const extra = h("div", { class: "dr-hud-extra" });
    const el = h(
      "div",
      { class: `dr-hud dr-c-${m.color}` },
      h("div", { class: "dr-hud-l" }, icon(id, "dr-icon--sm"), h("span", { class: "dr-hud-name" }, m.name)),
      pips,
      extra,
      h("div", { class: "dr-hud-r" }, h("span", { class: "label" }, "SCORE"), score, h("button", { class: "btn btn--ghost btn--sm dr-quit", title: "Quit round (Esc)", onclick: () => quit(ctx, id) }, "ESC")),
    );
    let shown = 0;
    return {
      el,
      extra,
      pip(i, cls) {
        const p = pips.children[i];
        if (p) p.className = cls;
      },
      score(v) {
        const from = shown;
        shown = v;
        OPT.ui.countUp(score, from, v, 450);
        flash(score, "dr-bump");
      },
    };
  }
  function quit(ctx, id) {
    sfx("click");
    OPT.ui.toast("ROUND ABORTED", "red", 1600, "No score recorded.");
    ctx.mode(id);
  }

  /** Shared results screen. */
  function results(ctx, id, { verdict, sub, stats, blocks, again }) {
    const m = MODE(id);
    const node = h(
      "div",
      { class: `dr-results dr-c-${m.color}` },
      h("div", { class: "label dr-accent" }, `${m.name} · ROUND COMPLETE`),
      h("div", { class: "h1 dr-verdict glitch" }, verdict),
      sub ? h("p", { class: "lead", style: { margin: "6px 0 0" } }, sub) : null,
      h("div", { class: "dr-res-stats stagger" }, stats),
      blocks,
      h(
        "div",
        { class: "row dr-res-actions" },
        h("button", { class: `btn btn--lg dr-btn-${m.color}`, onclick: () => (sfx("match"), again()) }, "▶ PLAY AGAIN"),
        h("button", { class: "btn btn--ghost", onclick: () => (sfx("click"), ctx.mode(id)) }, "BRIEFING"),
        h("button", { class: "btn btn--ghost", onclick: () => (sfx("click"), OPT.go("drills")) }, "ALL DRILLS"),
      ),
      h("div", { class: "muted dr-hint" }, kbd("ENTER"), " play again · ", kbd("ESC"), " briefing"),
    );
    ctx.screen(node);
    ctx.onKey = (e) => {
      if (isGo(e)) {
        sfx("match");
        again();
        return true;
      }
      if (e.key === "Escape") {
        sfx("click");
        ctx.mode(id);
        return true;
      }
    };
    // animate the headline numbers
    node.querySelectorAll("[data-count]").forEach((el) => OPT.ui.countUp(el, 0, +el.dataset.count, 900));
  }
  /** Stat with an animated number. */
  const countStat = (label, n, flag, fmt) => {
    const s = stat(label, fmt ? fmt(n) : fmtInt(n), flag);
    if (!fmt) s.querySelector(".stat-v").dataset.count = String(Math.round(n));
    return s;
  };

  /* ------------------------------------------------------------------ *
   * Quiz engine (Pattern Flick + Trace Shot)                            *
   * cfg: {id, items, ms, autoMs, prompt(item), options(item) →          *
   *       [{key, html, correct}], score(state, leftFrac), feedback(item, ok, opt), finish(log, run)} *
   * ------------------------------------------------------------------ */
  function quizRound(ctx, cfg) {
    const N = cfg.items.length;
    const run = { i: 0, score: 0, combo: 0, best: 0, correct: 0, log: [] };
    const H = hud(ctx, cfg.id, N);
    const comboEl = h("div", { class: "dr-combo" }, h("span", { class: "dr-combo-n" }, "0"), h("span", { class: "label" }, cfg.comboLabel || "COMBO"), h("span", { class: "dr-combo-x" }, ""));
    H.extra.appendChild(comboEl);
    const stage = h("div", { class: "dr-stage" });
    ctx.screen(h("div", { class: `dr-round dr-c-${MODE(cfg.id).color}` }, H.el, stage));

    function setCombo(broke) {
      comboEl.querySelector(".dr-combo-n").textContent = String(run.combo);
      const m = cfg.mult(run.combo);
      comboEl.querySelector(".dr-combo-x").textContent = m > 1 ? `×${m}` : "";
      comboEl.classList.toggle("hot", m > 1);
      flash(comboEl, broke ? "dr-break" : "dr-pop");
    }

    function show() {
      const it = cfg.items[run.i];
      const opts = cfg.options(it);
      let locked = false;
      let clock = null;
      let t0 = now();
      // optional step before the options (Trace Shot's trace table): options + shot clock wait for it
      const gate = cfg.gate ? cfg.gate(it) : null;
      const gated = () => !!gate && !gate.done();
      const bar = h("i");
      const secs = h("span", { class: "dr-secs" }, cfg.ms ? String(Math.ceil(cfg.ms / 1000)) : "∞");
      const timer = h("div", { class: `dr-timer ${cfg.ms ? "" : "dr-timer--off"}` }, h("div", { class: "dr-timebar" }, bar), secs);
      const fb = h("div", { class: "dr-fb" });
      const next = h("button", { class: "btn dr-next hidden", onclick: () => advance() }, run.i + 1 === N ? "FINISH ▸" : "NEXT ▸");
      const btns = opts.map((o, j) =>
        h(
          "button",
          { class: `option dr-opt ${cfg.optClass || ""}`, onclick: () => choose(j), onmouseenter: () => !locked && sfx("hover") },
          h("span", { class: "key" }, optLetter(j)),
          h("span", { class: "dr-opt-t", html: o.html }),
        ),
      );
      const card = h(
        "div",
        { class: "dr-qcard card" },
        h("div", { class: "dr-qhead" }, h("span", { class: "label" }, `${cfg.qLabel || "PROMPT"} ${run.i + 1} / ${N}`), cfg.tagFor ? cfg.tagFor(it) : null, timer),
        cfg.prompt(it),
        gate ? gate.el : null,
        h("div", { class: `options ${cfg.twoCol ? "options--2" : ""} dr-options${gate ? " hidden" : ""}` }, btns),
        fb,
        h("div", { class: "dr-next-row" }, next, h("span", { class: "muted dr-hint dr-next-hint hidden" }, kbd("ENTER"), " / ", kbd("SPACE"))),
      );
      stage.innerHTML = "";
      stage.appendChild(card);
      flash(card, "dr-slide");

      if (gate)
        gate.onDone(() => {
          const ow = card.querySelector(".dr-options");
          ow.classList.remove("hidden");
          flash(ow, "dr-slide");
          t0 = now();
          startClock();
        });
      else startClock();
      function startClock() {
      if (cfg.ms) {
        let lastSec = null;
        clock = ctx.clock(
          cfg.ms,
          (left) => {
            const f = left / cfg.ms;
            bar.style.width = `${f * 100}%`;
            timer.classList.toggle("low", f < 0.34);
            const s = Math.ceil(left / 1000);
            secs.textContent = String(s);
            if (s !== lastSec) {
              if (s <= 5 && s > 0 && lastSec !== null) sfx("tick");
              lastSec = s;
            }
          },
          () => choose(-1),
        );
      }
      }

      function choose(j) {
        if (locked || gated()) return;
        locked = true;
        if (clock) clock.stop();
        const ms = now() - t0;
        const leftFrac = cfg.ms ? clamp(1 - ms / cfg.ms, 0, 1) : 0;
        const ok = j >= 0 && opts[j].correct;
        btns.forEach((b, k) => {
          b.disabled = true;
          if (opts[k].correct) b.classList.add("correct");
          else if (k === j) b.classList.add("wrong");
          else b.classList.add("dr-dim");
        });
        let pts = 0;
        if (ok) {
          run.combo += 1;
          run.best = Math.max(run.best, run.combo);
          run.correct += 1;
          pts = cfg.points(run.combo, leftFrac);
          run.score += pts;
          OPT.player.addXP(2 + Math.min(4, Math.floor(run.combo / 2)), `${MODE(cfg.id).name} hit`);
          sfx("correct");
          floatText(btns[j], `+${pts}`, "mint");
          H.score(run.score);
          H.pip(run.i, "ok");
          setCombo(false);
          if (cfg.onCombo) cfg.onCombo(run.combo);
        } else {
          const broke = run.combo > 0;
          run.combo = 0;
          sfx("wrong");
          H.pip(run.i, "bad");
          setCombo(broke);
          if (j < 0) flash(timer, "dr-shake");
        }
        run.log.push({ it, ok, chosen: j >= 0 ? opts[j] : null, ms, timeout: j < 0 });
        fb.appendChild(cfg.feedback(it, ok, j >= 0 ? opts[j] : null, j < 0, pts));
        next.classList.remove("hidden");
        next.nextSibling.classList.remove("hidden");
        if (ok) next.classList.add("pulse");
        if (ok && cfg.autoMs) ctx.later(advance, cfg.autoMs);
      }
      let advanced = false;
      function advance() {
        if (!locked || advanced) return;
        advanced = true;
        sfx("whoosh");
        run.i += 1;
        if (run.i >= N) cfg.finish(run);
        else show();
      }
      ctx.onKey = (e) => {
        if (e.key === "Escape") {
          quit(ctx, cfg.id);
          return true;
        }
        if (gated()) return false; // typing in the trace table — keys belong to its cells
        if (!locked) {
          const k = optKey(e);
          if (k >= 0 && k < btns.length) {
            sfx("select");
            choose(k);
            return true;
          }
        } else if (isGo(e)) {
          advance();
          return true;
        }
      };
    }
    show();
  }

  /* ------------------------------------------------------------------ *
   * PATTERN FLICK                                                       *
   * ------------------------------------------------------------------ */
  const FLICK_N = 10;
  const FLICK_MS = 15000;
  const CORE = new Set(["recursion", "backtracking", "dp", "greedy"]);
  const flickMult = (c) => (c >= 8 ? 3 : c >= 5 ? 2 : c >= 3 ? 1.5 : 1);

  function flickDeck() {
    const all = D().flick || [];
    const miss = st("flick").miss || {};
    const pool = pickItems(all, all.length, "flick", (it) => Math.min(2, miss[it.id] || 0) * 0.45);
    const count = {};
    let deck = [];
    for (const it of pool) {
      const cap = CORE.has(it.a) ? 2 : 1; // the hard four may appear twice
      if ((count[it.a] || 0) >= cap) continue;
      count[it.a] = (count[it.a] || 0) + 1;
      deck.push(it);
      if (deck.length === FLICK_N) break;
    }
    // interleave: never the same pattern twice in a row
    for (let tries = 0; tries < 40 && deck.some((x, i) => i && x.a === deck[i - 1].a); tries++) deck = shuffle(deck);
    return deck;
  }
  function flickOptions(it) {
    const pats = (D().patterns || []).map((p) => p.id);
    const conf = st("flick").confusion || {};
    const banned = new Set([it.a].concat(it.also || []));
    const picks = [];
    const add = (p) => {
      if (p && !banned.has(p) && !picks.includes(p) && picks.length < 3) picks.push(p);
    };
    // adaptive: sometimes serve the pattern you most often mistake this one for
    const learned = Object.entries(conf)
      .filter(([k]) => k.split(">")[0] === it.a)
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => k.split(">")[1]);
    if (learned.length && Math.random() < 0.6) add(learned[0]);
    shuffle(it.near || []).forEach(add);
    shuffle(pats).forEach(add);
    return shuffle([it.a].concat(picks)).map((p) => ({ key: p, html: U.escape(patName(p)), correct: p === it.a }));
  }

  function playFlick(ctx) {
    const deck = flickDeck();
    quizRound(ctx, {
      id: "flick",
      items: deck,
      ms: FLICK_MS,
      autoMs: 1300,
      twoCol: true,
      qLabel: "PROMPT",
      mult: flickMult,
      points: (combo, left) => Math.round((100 + 100 * left) * flickMult(combo)),
      options: flickOptions,
      prompt: (it) => h("div", { class: "dr-prompt" }, it.t),
      onCombo: (c) => {
        if (c === 5) OPT.player.award("drills-flick-combo5", "COMBO ×5", "Five patterns in a row in Pattern Flick.");
        if (c === 10) OPT.player.award("drills-flick-combo10", "TEN STRAIGHT", "A 10-combo in Pattern Flick — a flawless round.");
      },
      feedback: (it, ok, chosen, timeout, pts) =>
        h(
          "div",
          { class: `feedback ${ok ? "feedback--good" : "feedback--bad"}` },
          h(
            "div",
            { class: "dr-fb-head" },
            h("span", { class: `label ${ok ? "label--mint" : "label--red"}` }, ok ? `HIT · +${pts}` : timeout ? "TIME — TOO SLOW" : "MISS"),
            !ok ? h("span", { class: "chip chip--mint" }, patName(it.a)) : null,
          ),
          h("div", { class: "dr-tell" }, h("span", { class: "label label--amber" }, "TELL "), it.tell),
        ),
      finish: (run) => finishFlick(ctx, run),
    });
  }

  function finishFlick(ctx, run) {
    const N = run.log.length;
    const acc = N ? run.correct / N : 0;
    const answered = run.log.filter((l) => !l.timeout);
    const avg = answered.length ? answered.reduce((s, l) => s + l.ms, 0) / answered.length / 1000 : 0;
    const pairs = {};
    run.log.forEach((l) => {
      if (!l.ok && l.chosen) {
        const k = `${l.it.a}>${l.chosen.key}`;
        pairs[k] = (pairs[k] || 0) + 1;
      }
    });
    save("flick", (m) => {
      m.confusion = m.confusion || {};
      Object.entries(pairs).forEach(([k, n]) => (m.confusion[k] = (m.confusion[k] || 0) + n));
      m.miss = m.miss || {};
      run.log.forEach((l) => {
        const v = (m.miss[l.it.id] || 0) + (l.ok ? -1 : 1);
        if (v > 0) m.miss[l.it.id] = v;
        else delete m.miss[l.it.id];
      });
    });
    remember("flick", run.log.map((l) => l.it.id), 50);
    const flags = finishRound("flick", { score: run.score, acc, combo: run.best, correct: run.correct, total: N }, ["score", "acc", "combo"]);
    if (Object.keys(flags).some((k) => flags[k] === "new")) sfx("rankup");
    const verdict = acc === 1 ? "FLAWLESS" : acc >= 0.8 ? "SHARPSHOOTER" : acc >= 0.6 ? "ON TARGET" : acc >= 0.4 ? "WARMING UP" : "KEEP FLICKING";
    const pairList = Object.entries(pairs).sort((a, b) => b[1] - a[1]);
    results(ctx, "flick", {
      verdict,
      sub: acc === 1 ? "Ten for ten. Every pattern called." : "Mixed practice feels harder — that's the version that sticks. Read the tells on your misses.",
      stats: [
        countStat("SCORE", run.score, flags.score),
        stat("ACCURACY", `${run.correct}/${N}`, flags.acc),
        stat("BEST COMBO", `×${run.best}`, flags.combo),
        stat("AVG TIME", `${avg.toFixed(1)} S`),
      ],
      blocks: h(
        "div",
        { class: "dr-res-blocks" },
        h(
          "div",
          { class: "card card--flat" },
          h("div", { class: "label label--amber" }, "MOST CONFUSED PAIRS · THIS ROUND"),
          pairList.length ? h("div", { class: "dr-conf" }, pairList.map(([k, n]) => confRow(k, n))) : h("p", { class: "muted", style: { margin: "8px 0 0" } }, run.log.some((l) => l.timeout) ? "No wrong picks — only the clock beat you." : "Clean round — no mix-ups."),
        ),
        h(
          "div",
          { class: "card card--flat" },
          h("div", { class: "label" }, "ROUND REVIEW"),
          h(
            "div",
            { class: "dr-review" },
            run.log.map((l) =>
              h(
                "div",
                { class: `dr-rv ${l.ok ? "ok" : "bad"}` },
                h("span", { class: "dr-rv-mark" }, l.ok ? "✓" : "✗"),
                h(
                  "div",
                  null,
                  h("div", { class: "dr-rv-t" }, l.it.t),
                  h("div", { class: "row gap-s dr-rv-chips" }, h("span", { class: "chip chip--mint" }, patName(l.it.a)), !l.ok && l.chosen ? h("span", { class: "chip chip--red" }, `YOU: ${patName(l.chosen.key)}`) : null, l.timeout ? h("span", { class: "chip chip--red" }, "TIMEOUT") : null),
                  !l.ok ? h("div", { class: "muted dr-rv-tell" }, l.it.tell) : null,
                ),
              ),
            ),
          ),
        ),
      ),
      again: () => ctx.play("flick"),
    });
  }

  /* ------------------------------------------------------------------ *
   * TRACE SHOT                                                          *
   * ------------------------------------------------------------------ */
  const TRACE_N = 8;
  const TRACE_MS = 25000;
  const traceMult = (s) => 1 + 0.25 * Math.min(Math.max(s - 1, 0), 8);

  function playTrace(ctx) {
    const timed = st("trace").timed !== false;
    const items = pickItems(D().trace || [], TRACE_N, "trace");
    quizRound(ctx, {
      id: "trace",
      items,
      ms: timed ? TRACE_MS : 0,
      autoMs: 0,
      twoCol: true,
      qLabel: "SNIPPET",
      comboLabel: "STREAK",
      optClass: "dr-opt--code",
      mult: (s) => +traceMult(s).toFixed(2),
      points: (streak, left) => Math.round(100 * traceMult(streak) + (timed ? 50 * left : 0)),
      tagFor: (it) => h("span", { class: `chip chip--${topicChip(it.topic)}` }, OPT.topic(it.topic).short),
      options: (it) => shuffle(it.options.map((o, j) => ({ key: j, html: `<code>${U.escape(o)}</code>`, correct: j === it.answer }))),
      prompt: (it) => h("div", { class: "dr-trace-q" }, h("div", { class: "dr-prompt dr-prompt--sm" }, it.q), OPT.ui.code(it.code.join("\n"))),
      gate: (it) => (it.table ? traceTable(it) : null),
      feedback: (it, ok, chosen, timeout, pts) =>
        h(
          "div",
          { class: `feedback ${ok ? "feedback--good" : "feedback--bad"}` },
          h("div", { class: "dr-fb-head" }, h("span", { class: `label ${ok ? "label--mint" : "label--red"}` }, ok ? `HIT · +${pts}` : timeout ? "SHOT CLOCK EXPIRED" : "MISS"), h("span", { class: "chip chip--mint" }, `ANSWER: ${it.options[it.answer]}`)),
          h("div", { class: "mt-s", html: OPT.ui.inlineCode(it.explain) }),
        ),
      finish: (run) => finishTrace(ctx, run),
    });
  }

  /* Trace table (research A F2: an external memory table — one row per step, one column per variable —
     made novices ~15 % better at tracing in a randomized study). Fill the blanks, CHECK, then call the output.
     Values come from running each snippet (tools/trace_tables.py). */
  const YES = new Set(["yes", "y", "true", "t", "✓"]);
  const NO = new Set(["no", "n", "false", "f", "✗", "x"]);
  const ttNorm = (v) => {
    const s = String(v).trim().replace(/^['"]|['"]$/g, "").replace(/\s+/g, " ").toLowerCase();
    return YES.has(s) ? "yes" : NO.has(s) ? "no" : s;
  };
  function traceTable(it) {
    const T = it.table;
    let done = false;
    let cb = null;
    const cells = [];
    const body = h(
      "tbody",
      null,
      T.rows.map((row) =>
        h(
          "tr",
          null,
          row.map((cell) => {
            if (cell && typeof cell === "object") {
              const inp = h("input", { class: "dr-tt-in", inputmode: T.text ? "text" : "numeric", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Trace value" });
              cells.push({ inp, a: cell.a });
              return h("td", null, inp);
            }
            return h("td", { class: "dr-tt-given" }, String(cell));
          }),
        ),
      ),
    );
    const status = h("span", { class: "label" }, `${cells.length} BLANKS`);
    const check = h("button", { class: "btn btn--sm btn--cyan", onclick: () => grade() }, "CHECK TABLE ▸");
    const first = !st("trace").ttSeen;
    const el = h(
      "div",
      { class: "dr-tt" },
      h("div", { class: "row row--between" }, h("span", { class: "label label--cyan" }, `TRACE TABLE · ${T.note.toUpperCase()}`), status),
      first ? h("div", { class: "dr-tt-lesson" }, "HOW TO TRACE: one row per step, top to bottom. Work out each value from the row above — or, for calls, from the call it waits on — instead of jumping to the answer. Then CHECK and call the output.") : null,
      h("div", { class: "dr-tt-scroll" }, h("table", { class: "dr-tt-table" }, h("thead", null, h("tr", null, T.cols.map((c) => h("th", null, c)))), body)),
      h("div", { class: "row mt-s" }, check),
    );
    function grade() {
      if (done) return;
      let ok = 0;
      cells.forEach(({ inp, a }) => {
        const right = ttNorm(inp.value) === ttNorm(a);
        if (right) ok++;
        else {
          inp.title = inp.value ? `you wrote ${inp.value}` : "left blank";
          inp.value = a;
        }
        inp.classList.add(right ? "is-ok" : "is-bad");
        inp.readOnly = true;
      });
      done = true;
      check.remove();
      const all = ok === cells.length;
      status.textContent = `TABLE ${ok}/${cells.length}${all ? " · CLEAN" : " · RED = CORRECTED"}`;
      status.className = `label ${all ? "label--mint" : "label--amber"}`;
      sfx(all ? "correct" : "lock");
      if (ok) OPT.player.addXP(Math.min(6, ok), "trace table");
      save("trace", (m) => {
        m.ttSeen = true;
        m.ttCells = (m.ttCells || 0) + cells.length;
        m.ttOk = (m.ttOk || 0) + ok;
      });
      if (cb) cb();
    }
    cells.forEach(({ inp }, i) =>
      inp.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        e.stopPropagation();
        if (i + 1 < cells.length) cells[i + 1].inp.focus();
        else grade();
      }),
    );
    if (!(window.matchMedia && matchMedia("(pointer: coarse)").matches)) setTimeout(() => cells[0] && cells[0].inp.focus({ preventScroll: true }), 80);
    return { el, done: () => done, onDone: (f) => (cb = f) };
  }

  function finishTrace(ctx, run) {
    const N = run.log.length;
    const acc = N ? run.correct / N : 0;
    remember("trace", run.log.map((l) => l.it.id), 14);
    const flags = finishRound("trace", { score: run.score, acc, streak: run.best, correct: run.correct, total: N }, ["score", "acc", "streak"]);
    if (run.correct === N) OPT.player.award("drills-trace-perfect", "DEAD EYE", "A perfect Trace Shot round — every output called.");
    if (Object.keys(flags).some((k) => flags[k] === "new")) sfx("rankup");
    const verdict = acc === 1 ? "DEAD EYE" : acc >= 0.75 ? "MARKSMAN" : acc >= 0.5 ? "ON THE BOARD" : "RECALIBRATE";
    results(ctx, "trace", {
      verdict,
      sub: acc === 1 ? "Every frame, every return value — called." : "Misses are the useful part: trace them once more by hand below.",
      stats: [countStat("SCORE", run.score, flags.score), stat("HITS", `${run.correct}/${N}`, flags.acc), stat("BEST STREAK", String(run.best), flags.streak)],
      blocks: h(
        "div",
        { class: "dr-res-blocks" },
        h(
          "div",
          { class: "card card--flat" },
          h("div", { class: "label" }, "SHOT LOG"),
          h(
            "div",
            { class: "dr-review" },
            run.log.map((l) =>
              h(
                "div",
                { class: `dr-rv ${l.ok ? "ok" : "bad"}` },
                h("span", { class: "dr-rv-mark" }, l.ok ? "✓" : "✗"),
                h(
                  "div",
                  { style: { minWidth: 0 } },
                  h("div", { class: "dr-rv-t" }, l.it.q, " ", h("code", null, l.it.options[l.it.answer])),
                  !l.ok ? h("details", { class: "dr-rv-more" }, h("summary", null, "SHOW SNIPPET + WHY"), OPT.ui.code(l.it.code.join("\n")), h("div", { class: "muted mt-s", html: OPT.ui.inlineCode(l.it.explain) })) : null,
                ),
              ),
            ),
          ),
        ),
      ),
      again: () => ctx.play("trace"),
    });
  }

  /* ------------------------------------------------------------------ *
   * CONSTRAINT FLICK — n + time limit → complexity budget (Python)      *
   * docs/TOP_CODER_ROI.md §1.1: the input size tells you the algorithm  *
   * before you have an idea. Python ≈ 10⁷ simple steps per second, so   *
   * the budget is "the slowest class whose step count still fits".      *
   * Only cases with a clear answer are served (≤ half the budget, and   *
   * the next slower class ≥ 4× over it).                                *
   * ------------------------------------------------------------------ */
  const CON_N = 10;
  const CON_MS = 6000;
  const PY_RATE = 1e7;
  const factN = (n) => {
    if (n > 25) return Infinity;
    let f = 1;
    for (let i = 2; i <= n; i++) f *= i;
    return f;
  };
  const CX = [
    { label: "O(n!)", f: (n) => factN(n) * n, tool: "try every permutation" },
    { label: "O(2ⁿ · n)", f: (n) => Math.pow(2, n) * n, tool: "every subset — bitmasks, backtracking" },
    { label: "O(2^(n/2))", f: (n) => Math.pow(2, n / 2) * n, tool: "meet in the middle: two halves of 2^(n/2) each" },
    { label: "O(n³)", f: (n) => n * n * n, tool: "a triple loop — interval DP, Floyd–Warshall" },
    { label: "O(n²)", f: (n) => n * n, tool: "all pairs — 2-D DP" },
    { label: "O(n log n)", f: (n) => n * Math.log2(n), tool: "sort, heap, binary search per item" },
    { label: "O(n)", f: (n) => n, tool: "one pass — two pointers, prefix sums, hashing" },
    { label: "O(√n)", f: (n) => Math.sqrt(n), tool: "divisors / primes up to √n" },
    { label: "O(log n)", f: (n) => Math.log2(n), tool: "binary search on the answer, fast power" },
  ];
  const CON_CASES = [[8, 1], [9, 1], [16, 1], [18, 1], [34, 2], [36, 2], [120, 1], [200, 2], [1000, 1], [2000, 1], [3000, 2], [1e5, 1], [2e5, 2], [5e5, 2], [2e6, 1], [4e6, 2], [1e9, 1], [1e12, 1], [1e18, 1], [1e18, 2]];
  const CON_FLAVOUR = ["an array of n integers", "a string of length n", "n tasks with deadlines", "n points on a line", "n numbers to pair up", "a list of n words"];
  /** {i, ops, B, slower} — the budget class for n under a time limit; null when the call would be borderline. */
  function budgetFor(n, tl) {
    const B = tl * PY_RATE;
    for (let i = 0; i < CX.length; i++) {
      const ops = CX[i].f(n);
      if (ops <= B) {
        if (ops > B / 2) return null;
        if (i > 0 && CX[i - 1].f(n) < 4 * B) return null;
        return { i, ops, B, slower: i > 0 ? { i: i - 1, ops: CX[i - 1].f(n) } : null };
      }
    }
    return null;
  }
  const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const sup = (k) => String(k).split("").map((d) => SUP[+d]).join("");
  function fmtN(n) {
    if (n < 1e4) return fmtInt(n);
    const e = Math.floor(Math.log10(n));
    const m = Math.round((n / Math.pow(10, e)) * 10) / 10;
    return (m === 1 ? "" : `${m}·`) + `10${sup(e)}`;
  }
  function fmtSteps(x) {
    if (!isFinite(x)) return "∞";
    if (x < 1e4) return fmtInt(Math.max(1, x));
    const e = Math.floor(Math.log10(x));
    return `${(x / Math.pow(10, e)).toFixed(1)}·10${sup(e)}`;
  }
  function fmtTime(sec) {
    if (!isFinite(sec)) return "forever";
    if (sec < 0.01) return "< 0.01 s";
    if (sec < 10) return `${sec.toFixed(2)} s`;
    if (sec < 120) return `${Math.round(sec)} s`;
    if (sec < 7200) return `${Math.round(sec / 60)} min`;
    if (sec < 172800) return `${Math.round(sec / 3600)} h`;
    if (sec < 6.3e7) return `${Math.round(sec / 86400)} days`;
    return `${fmtSteps(sec / 3.156e7)} years`;
  }
  OPT.drillsBudget = { CX, CASES: CON_CASES, budgetFor, PY_RATE }; // for verification scripts
  function constraintDeck() {
    const cases = shuffle(CON_CASES.map(([n, tl]) => ({ n, tl, b: budgetFor(n, tl) })).filter((c) => c.b));
    const deck = [];
    while (deck.length < CON_N && cases.length) {
      // avoid the same budget twice in a row
      let k = cases.findIndex((c) => !deck.length || c.b.i !== deck[deck.length - 1].b.i);
      if (k < 0) k = 0;
      const c = cases.splice(k, 1)[0];
      const start = clamp(c.b.i - Math.floor(Math.random() * 4), 0, CX.length - 4);
      deck.push(Object.assign(c, { id: `${c.n}@${c.tl}`, flavour: CON_FLAVOUR[Math.floor(Math.random() * CON_FLAVOUR.length)], opts: [0, 1, 2, 3].map((j) => start + j) }));
    }
    return deck;
  }
  function conMath(it, chosen) {
    const B = it.b.B;
    const line = (i, ops, ok) => h("div", { class: `dr-con-line ${ok ? "ok" : "bad"}` }, h("b", null, CX[i].label), ` ${fmtSteps(ops)} steps ≈ ${fmtTime(ops / PY_RATE)} ${ok ? "✓" : "✗"}`);
    const rows = [];
    if (it.b.slower) rows.push(line(it.b.slower.i, it.b.slower.ops, false));
    rows.push(line(it.b.i, it.b.ops, true));
    let note = `Budget ${it.tl} s ≈ ${fmtSteps(B)} Python steps → think: ${CX[it.b.i].tool}.`;
    if (chosen && chosen.key !== it.b.i) {
      if (chosen.key < it.b.i && (!it.b.slower || chosen.key !== it.b.slower.i)) rows.unshift(line(chosen.key, CX[chosen.key].f(it.n), false));
      else if (chosen.key > it.b.i) note = `${CX[chosen.key].label} also fits — but it's more than you need: ${CX[it.b.i].label} already passes. ` + note;
    }
    return h("div", null, rows, h("div", { class: "muted mt-s", style: { fontSize: "14px" } }, note));
  }
  /** Largest n each class handles under a time limit (the table the drill trains). */
  function budgetTable(tl) {
    const B = tl * PY_RATE;
    return CX.slice(0, 7).map((c) => {
      let lo = 1;
      let hi = 2;
      while (c.f(hi) <= B && hi < 1e15) hi *= 2;
      while (lo < hi) {
        const mid = Math.floor((lo + hi + 1) / 2);
        if (c.f(mid) <= B) lo = mid;
        else hi = mid - 1;
      }
      return { label: c.label, n: lo, tool: c.tool };
    });
  }
  function budgetCard() {
    return h(
      "div",
      { class: "card card--flat dr-con-table" },
      h("div", { class: "label label--cyan" }, "YOUR PYTHON BUDGET · 1 SECOND"),
      h(
        "table",
        { class: "table" },
        h("tbody", null, budgetTable(1).map((r) => h("tr", null, h("td", null, `n ≤ ${fmtN(r.n)}`), h("td", null, h("b", null, r.label)), h("td", { class: "muted" }, r.tool))), h("tr", null, h("td", null, "bigger"), h("td", null, h("b", null, "O(√n) · O(log n)")), h("td", { class: "muted" }, "math, binary search on the answer"))),
      ),
      h("p", { class: "muted", style: { margin: "8px 0 0", fontSize: "13px" } }, "Model: ≈ 10⁷ simple Python steps per second; 2 s doubles it. C++ runs ~10–50× faster, which is why the classic table says n ≤ 500 for n³. Builtins (sorted, heapq, Counter) run in C — lean on them."),
    );
  }
  function playConstraint(ctx) {
    const items = constraintDeck();
    quizRound(ctx, {
      id: "constraint",
      items,
      ms: CON_MS,
      autoMs: 0,
      twoCol: true,
      qLabel: "CONSTRAINT",
      comboLabel: "COMBO",
      mult: (c) => flickMult(c),
      points: (combo, left) => Math.round(100 * flickMult(combo) + 60 * left),
      tagFor: (it) => h("span", { class: "chip chip--red" }, `${it.tl} S · PYTHON`),
      options: (it) => it.opts.map((ci) => ({ key: ci, html: U.escape(CX[ci].label), correct: ci === it.b.i })),
      prompt: (it) =>
        h(
          "div",
          { class: "dr-con-q" },
          h("div", { class: "dr-con-n" }, "n ≤ ", h("span", null, fmtN(it.n))),
          h("div", { class: "muted dr-con-sub" }, `${it.flavour} · time limit ${it.tl} s`),
          h("div", { class: "dr-prompt dr-prompt--sm" }, "Your complexity budget — the slowest class that still fits?"),
        ),
      feedback: (it, ok, chosen, timeout, pts) =>
        h(
          "div",
          { class: `feedback ${ok ? "feedback--good" : "feedback--bad"}` },
          h("div", { class: "dr-fb-head" }, h("span", { class: `label ${ok ? "label--mint" : "label--red"}` }, ok ? `HIT · +${pts}` : timeout ? "TOO SLOW — AIM FOR 3 S" : "MISS"), h("span", { class: "chip chip--mint" }, "BUDGET ", h("span", { class: "dr-bigo" }, CX[it.b.i].label))),
          h("div", { class: "mt-s" }, conMath(it, chosen)),
        ),
      finish: (run) => finishConstraint(ctx, run),
    });
  }
  function finishConstraint(ctx, run) {
    const N = run.log.length;
    const acc = N ? run.correct / N : 0;
    const fast = run.log.filter((l) => l.ok && l.ms <= 3000).length;
    const flags = finishRound("constraint", { score: run.score, acc, combo: run.best, correct: run.correct, total: N, fast }, ["score", "acc", "combo"]);
    if (run.correct === N) OPT.player.award("drills-constraint-perfect", "BIG-O RADAR", "A perfect Constraint Flick round.");
    if (Object.keys(flags).some((k) => flags[k] === "new")) sfx("rankup");
    results(ctx, "constraint", {
      verdict: acc === 1 ? "BIG-O RADAR" : acc >= 0.8 ? "SHARP" : acc >= 0.5 ? "GETTING THERE" : "RE-READ THE TABLE",
      sub: `${fast}/${N} called inside 3 seconds. The constraint line decides the algorithm before you have an idea.`,
      stats: [countStat("SCORE", run.score, flags.score), stat("HITS", `${run.correct}/${N}`, flags.acc), stat("BEST COMBO", `×${run.best}`, flags.combo)],
      blocks: h(
        "div",
        { class: "dr-res-blocks" },
        budgetCard(),
        h(
          "div",
          { class: "card card--flat" },
          h("div", { class: "label" }, "SHOT LOG"),
          h("div", { class: "dr-review" }, run.log.map((l) => h("div", { class: `dr-rv ${l.ok ? "ok" : "bad"}` }, h("span", { class: "dr-rv-mark" }, l.ok ? "✓" : "✗"), h("div", { class: "dr-rv-t" }, `n ≤ ${fmtN(l.it.n)} · ${l.it.tl} s → `, h("b", null, CX[l.it.b.i].label), l.ok ? ` · ${(l.ms / 1000).toFixed(1)} s` : l.chosen ? ` (you: ${CX[l.chosen.key].label})` : " (time)")))),
        ),
      ),
      again: () => ctx.play("constraint"),
    });
  }

  /* ------------------------------------------------------------------ *
   * TEMPLATE SPRINT — the core templates, from memory, against a timer  *
   * (docs/TOP_CODER_ROI.md §2). New template: study it, then write it   *
   * cold. Hidden tests run in Pyodide (OPT.pyrun); the result grades a  *
   * spaced review "t:<id>" like a flashcard. Content: data/templates.js *
   * (verified by tools/check_templates.py).                             *
   * ------------------------------------------------------------------ */
  const SPRINT_N = 3;
  const TPL = () => OPT_DATA.templates || [];
  const tplItem = (t) => OPT.srs.get(`t:${t.id}`);
  const TPL_DRIVER = [
    "import sys, json, io, contextlib, traceback",
    "def _err(e):",
    "    line = None",
    "    for f in traceback.extract_tb(e.__traceback__):",
    "        if f.filename == 'template.py':",
    "            line = f.lineno",
    "    return {'type': type(e).__name__, 'msg': str(e)[:300], 'line': line}",
    "def _main():",
    "    cfg = json.loads(sys.stdin.read())",
    "    sys.setrecursionlimit(5000)",
    "    ns = {'__name__': 'template'}",
    "    try:",
    "        with contextlib.redirect_stdout(io.StringIO()):",
    "            exec(compile(cfg['code'], 'template.py', 'exec'), ns)",
    "    except Exception as e:",
    "        return {'ok': False, 'stage': 'load', 'error': _err(e)}",
    "    if cfg['fn'] not in ns:",
    "        return {'ok': False, 'stage': 'load', 'error': {'type': 'NameError', 'msg': 'define ' + cfg['fn'] + ' (exact name)', 'line': None}}",
    "    if cfg['setup']:",
    "        exec(cfg['setup'], ns)",
    "    out = []",
    "    for t in cfg['tests']:",
    "        try:",
    "            with contextlib.redirect_stdout(io.StringIO()):",
    "                got = eval(t['call'], ns)",
    "            want = eval(t['expect'], {})",
    "            out.append({'ok': got == want, 'got': repr(got)[:200], 'want': repr(want)[:200]})",
    "        except Exception as e:",
    "            out.append({'ok': False, 'error': _err(e)})",
    "    return {'ok': all(r['ok'] for r in out), 'tests': out}",
    "print(json.dumps(_main()))",
  ].join("\n");
  /** due templates first (most overdue), then never-studied ones in list order; topped up with the next due */
  function sprintQueue() {
    const today = U.todayKey();
    const all = TPL();
    const due = all.filter((t) => tplItem(t) && tplItem(t).due <= today).sort((a, b) => (tplItem(a).due < tplItem(b).due ? -1 : 1));
    const fresh = all.filter((t) => !tplItem(t));
    const later = all.filter((t) => tplItem(t) && tplItem(t).due > today).sort((a, b) => (tplItem(a).due < tplItem(b).due ? -1 : 1));
    return { due, fresh, later, pick: due.concat(fresh, later).slice(0, SPRINT_N) };
  }
  OPT.sprintQueue = sprintQueue;
  function sprintExtra() {
    const q = sprintQueue();
    const best = st("sprint").times || {}; // per-template best times (the engine keeps round bests in .best)
    const row = (t) => {
      const it = tplItem(t);
      const tag = !it ? h("span", { class: "chip" }, "NEW") : it.due <= U.todayKey() ? h("span", { class: "chip chip--amber" }, "DUE") : h("span", { class: "chip chip--mint" }, `NEXT ${it.due.slice(5)}`);
      return h("div", { class: "dr-sp-row" }, h("span", { class: "dr-sp-name" }, t.name), h("span", { class: "muted dr-sp-t" }, best[t.id] ? `${U.fmtClock(best[t.id])} / ${t.minutes}:00` : `${t.minutes}:00`), tag);
    };
    return {
      right: h("div", { class: "card card--flat" }, h("div", { class: "row row--between" }, h("div", { class: "label" }, "THE TEMPLATES"), h("span", { class: "label label--amber" }, `${q.due.length} DUE · ${q.fresh.length} NEW`)), h("div", { class: "dr-sp-list" }, TPL().map(row))),
      left: h("button", { class: "btn btn--dark btn--block", onclick: () => openIdioms() }, "PYTHON CP IDIOMS CARD"),
    };
  }
  function playSprint(ctx) {
    const q = sprintQueue();
    const list = q.pick;
    if (!list.length) return ctx.mode("sprint");
    const done = [];
    let k = 0;
    next();
    function next() {
      if (k >= list.length) return finishSprint(ctx, done);
      sprintOne(ctx, list[k], k, list.length, (rec) => {
        done.push(rec);
        k++;
        next();
      });
    }
  }
  function sprintOne(ctx, t, idx, total, onDone) {
    const fresh = !tplItem(t);
    const m = MODE("sprint");
    let t0 = 0;
    let runs = 0;
    let busy = false;
    let stopped = false;
    let passed = false;
    let keys = 0;
    const clock = h("span", { class: "dr-sp-clock" }, "0:00");
    const target = h("span", { class: "label" }, `TARGET ${t.minutes}:00`);
    const ta = h("textarea", { class: "dr-sp-code", spellcheck: "false", autocomplete: "off", autocapitalize: "off", wrap: "off", rows: 12, placeholder: t.signature + "\n    …", "aria-label": `Write ${t.fn} from memory` });
    const out = h("div", { class: "dr-sp-out", "aria-live": "polite" });
    const runBtn = h("button", { class: "btn dr-btn-violet", onclick: () => run() }, "RUN TESTS ▶");
    const giveUp = h("button", { class: "btn btn--ghost btn--sm", onclick: () => finish(false) }, "GIVE UP · SHOW IT");
    const writeCard = h(
      "div",
      { class: "card card--flat dr-sp-write" },
      h("div", { class: "row row--between" }, h("div", { class: "label label--red" }, "FROM MEMORY · PASTE IS OFF"), h("div", { class: "row", style: { gap: "10px" } }, clock, target)),
      h("pre", { class: "code dr-sp-sig", html: U.highlightPy(t.signature) }),
      h("p", { class: "dr-sp-contract", html: OPT.ui.inlineCode(t.contract) }),
      ta,
      h("div", { class: "row mt-s", style: { gap: "10px" } }, runBtn, giveUp, h("span", { class: "muted dr-hint" }, kbd("CTRL + ENTER"), " run")),
      out,
    );
    const block = (e) => {
      e.preventDefault();
      sfx("wrong");
      OPT.ui.toast("PASTE IS OFF", "amber", 2200, "Type it from memory — that's the rep.");
    };
    ta.addEventListener("paste", block);
    ta.addEventListener("drop", block);
    ta.addEventListener("beforeinput", (e) => /^insertFrom(Paste|Drop|Yank)/.test(e.inputType || "") && block(e));
    ta.addEventListener("input", (e) => /^insert/.test(e.inputType || "") && (keys += e.data ? e.data.length : 1));
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        ta.setRangeText("    ", ta.selectionStart, ta.selectionEnd, "end");
        keys++;
      } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        run();
      }
    });
    const head = h(
      "div",
      { class: "dr-sp-head" },
      h("div", { class: "label dr-accent" }, `${m.name} · ${idx + 1} / ${total}${fresh ? " · NEW: STUDY, THEN WRITE IT COLD" : ""}`),
      h("div", { class: "h2" }, t.name),
      h("div", { class: "muted", html: OPT.ui.inlineCode(t.why) }),
    );
    const stage = h("div", { class: "dr-sp-stage" });
    ctx.screen(h("div", { class: `dr-sprint dr-c-${m.color}` }, h("button", { class: "dr-back", onclick: () => (sfx("click"), ctx.mode("sprint")) }, "‹ BRIEFING"), head, stage));
    ctx.onKey = (e) => {
      if (e.key === "Escape") {
        quit(ctx, "sprint");
        return true;
      }
    };
    if (fresh) {
      stage.appendChild(
        h(
          "div",
          { class: "card card--accent dr-sp-study" },
          h("div", { class: "label label--amber" }, "STUDY IT · THEN IT DISAPPEARS"),
          OPT.ui.code(t.ref.join("\n")),
          h("div", { class: "feedback feedback--info mt-s" }, h("div", { class: "label label--cyan" }, "CLASSIC BUG"), h("div", { class: "mt-s", html: OPT.ui.inlineCode(t.pitfall) })),
          h("div", { class: "row mt" }, h("button", { class: "btn btn--lg dr-btn-violet", onclick: () => (sfx("lock"), startWrite()) }, "GOT IT · HIDE & WRITE ▸")),
        ),
      );
    } else startWrite();

    function startWrite() {
      stage.replaceChildren(writeCard);
      t0 = now();
      tick();
      setTimeout(() => ta.focus({ preventScroll: true }), 40);
    }
    function tick() {
      if (stopped || ctx.dead) return;
      const s = (now() - t0) / 1000;
      clock.textContent = U.fmtClock(s);
      clock.classList.toggle("late", s > t.minutes * 60);
      ctx.later(tick, 500);
    }
    async function run() {
      if (busy || passed || stopped) return;
      if (!ta.value.trim()) return OPT.ui.toast("TYPE IT FIRST", "amber", 1800);
      busy = true;
      runs++;
      runBtn.disabled = true;
      out.className = "dr-sp-out";
      out.replaceChildren(h("div", { class: "label label--cyan pulse" }, OPT.pyrun.state === "ready" ? "RUNNING HIDDEN TESTS…" : OPT.pyrun.statusText()));
      const cfg = { code: ta.value, fn: t.fn, setup: t.setup || "", tests: t.tests };
      const r = await OPT.pyrun.runJSON(TPL_DRIVER, JSON.stringify(cfg), 8000);
      busy = false;
      if (ctx.dead || stopped) return;
      runBtn.disabled = false;
      if (r.kind !== "json") {
        out.className = "dr-sp-out is-bad";
        out.replaceChildren(h("div", { class: "label label--red" }, r.kind === "timeout" ? "TIME LIMIT (8 S) — AN INFINITE LOOP?" : r.kind === "unavailable" ? "PYTHON DIDN'T LOAD" : "RUN FAILED"), h("div", { class: "muted mt-s" }, r.kind === "crash" ? OPT.pyrun.crashText(r.msg) : r.msg || "Python was restarted — run again."));
        return;
      }
      const d = r.data;
      if (d.stage === "load") {
        sfx("wrong");
        out.className = "dr-sp-out is-bad";
        out.replaceChildren(h("div", { class: "label label--red" }, "DOESN'T LOAD"), h("code", { class: "dr-sp-err" }, `${d.error.type}: ${d.error.msg}${d.error.line ? ` (line ${d.error.line})` : ""}`));
        return;
      }
      const okN = d.tests.filter((x) => x.ok).length;
      if (d.ok) {
        passed = true;
        sfx("correct");
        return finish(true);
      }
      sfx("wrong");
      const i = d.tests.findIndex((x) => !x.ok);
      const f = d.tests[i];
      out.className = "dr-sp-out is-bad";
      out.replaceChildren(
        h("div", { class: "label label--red" }, `${okN}/${d.tests.length} TESTS PASS · RUN ${runs}`),
        h("code", { class: "dr-sp-err" }, t.tests[i].call),
        f.error ? h("div", { class: "dr-sp-err red" }, `${f.error.type}: ${f.error.msg}${f.error.line ? ` (line ${f.error.line})` : ""}`) : h("div", { class: "dr-sp-err" }, h("span", { class: "red" }, `got ${f.got}`), "  ·  ", h("span", { class: "mint" }, `want ${f.want}`)),
      );
    }
    function finish(ok) {
      stopped = true;
      const secs = t0 ? (now() - t0) / 1000 : 0;
      const tgt = t.minutes * 60;
      // grade like a flashcard: clean + on time = GOOD (EASY under half the target); slow / several runs = HARD; gave up = AGAIN.
      // A template you just studied always comes back tomorrow (short-term memory isn't recall).
      let g = !ok ? 0 : runs === 1 && secs <= tgt ? (secs <= tgt / 2 ? 3 : 2) : 1;
      if (fresh && g > 1) g = 1;
      const it = OPT.srs.schedule(`t:${t.id}`, g, { name: t.name });
      const prevBest = (st("sprint").times || {})[t.id];
      const pb = ok && (prevBest == null || secs < prevBest);
      save("sprint", (s) => {
        s.times = s.times || {};
        s.done = (s.done || 0) + (ok ? 1 : 0);
        if (pb) s.times[t.id] = Math.round(secs);
      });
      if (ok) OPT.player.addXP(fresh ? 6 : 10, "template sprint");
      const G = ["AGAIN · TOMORROW", "HARD", "GOOD", "EASY"][g];
      stage.replaceChildren(
        h(
          "div",
          { class: `card card--flat dr-sp-result ${ok ? "is-good" : "is-bad"}` },
          h("div", { class: "row row--between" }, h("div", { class: `h2 ${ok ? "mint" : "red"}` }, ok ? "ALL TESTS PASS" : "SHOWN — WRITE IT AGAIN TOMORROW"), h("span", { class: "chip chip--violet" }, `${G} · NEXT ${it.due.slice(5)}`)),
          h("div", { class: "muted" }, ok ? `${U.fmtClock(secs)} (target ${t.minutes}:00) · ${runs} run${runs === 1 ? "" : "s"} · ${keys} keys${pb ? " · NEW BEST" : ""}` : "Read it once more, line by line — then it comes back as a cold rep."),
          h("div", { class: "grid grid-2 mt dr-sp-compare" }, ok ? h("div", null, h("div", { class: "label" }, "YOURS"), OPT.ui.code(ta.value)) : null, h("div", null, h("div", { class: "label label--cyan" }, "REFERENCE"), OPT.ui.code(t.ref.join("\n")))),
          h("div", { class: "feedback feedback--info mt-s" }, h("div", { class: "label label--cyan" }, "CLASSIC BUG"), h("div", { class: "mt-s", html: OPT.ui.inlineCode(t.pitfall) })),
          h("div", { class: "row mt" }, h("button", { class: "btn btn--lg dr-btn-violet", onclick: () => (sfx("whoosh"), onDone({ t, ok, secs, runs, grade: g, due: it.due, pb })) }, idx + 1 < total ? "NEXT TEMPLATE ▸" : "FINISH ▸")),
        ),
      );
      ctx.onKey = (e) => {
        if (isGo(e)) {
          onDone({ t, ok, secs, runs, grade: g, due: it.due, pb });
          return true;
        }
        if (e.key === "Escape") {
          ctx.mode("sprint");
          return true;
        }
      };
    }
  }
  function finishSprint(ctx, done) {
    const okN = done.filter((d) => d.ok).length;
    const flags = finishRound("sprint", { score: okN * 100, acc: done.length ? okN / done.length : 0, correct: okN, total: done.length }, ["acc"]);
    if (okN === done.length && done.every((d) => d.secs <= d.t.minutes * 60)) OPT.player.award("drills-sprint-clean", "MUSCLE MEMORY", "A Template Sprint with every template on time.");
    results(ctx, "sprint", {
      verdict: okN === done.length ? "MUSCLE MEMORY" : okN ? "PARTLY THERE" : "BACK TOMORROW",
      sub: "Templates you can type in under two minutes free your head for the actual problem.",
      stats: [stat("PASSED", `${okN}/${done.length}`, flags.acc), stat("TIME", U.fmtClock(done.reduce((s, d) => s + d.secs, 0))), stat("RUNS", fmtInt(done.reduce((s, d) => s + d.runs, 0)))],
      blocks: h(
        "div",
        { class: "dr-res-blocks" },
        h(
          "div",
          { class: "card card--flat" },
          h("div", { class: "label" }, "SPRINT LOG · NEXT REVIEW"),
          h("div", { class: "dr-review" }, done.map((d) => h("div", { class: `dr-rv ${d.ok ? "ok" : "bad"}` }, h("span", { class: "dr-rv-mark" }, d.ok ? "✓" : "✗"), h("div", { class: "dr-rv-t" }, d.t.name, " · ", d.ok ? `${U.fmtClock(d.secs)} / ${d.t.minutes}:00` : "shown", ` · next ${d.due.slice(5)}${d.pb ? " · NEW BEST" : ""}`)))),
        ),
      ),
      again: () => ctx.play("sprint"),
    });
  }

  /* ------------------------------------------------------------------ *
   * PYTHON CP IDIOMS card (data/idioms.js — every output real stdout)   *
   * ------------------------------------------------------------------ */
  function openIdioms() {
    const I = OPT_DATA.idioms || [];
    OPT.ui.modal({
      kicker: "CHEAT CARD · VERIFIED OUTPUTS",
      title: "PYTHON CP IDIOMS",
      wide: true,
      body: h(
        "div",
        { class: "dr-idioms" },
        I.map((x) =>
          h(
            "div",
            { class: "card card--flat dr-idiom" },
            h("div", { class: "h3" }, x.title),
            h("div", { class: "muted dr-idiom-when" }, x.when),
            OPT.ui.code(x.code.join("\n")),
            x.stdin ? h("div", { class: "dr-idiom-io" }, h("span", { class: "label" }, "STDIN"), h("pre", null, x.stdin)) : null,
            h("div", { class: "dr-idiom-io" }, h("span", { class: "label label--mint" }, "PRINTS"), h("pre", null, x.out)),
            h("div", { class: "dr-idiom-gotcha", html: "⚠ " + OPT.ui.inlineCode(x.gotcha) }),
          ),
        ),
      ),
      actions: [{ label: "CLOSE" }],
    });
  }
  OPT.idiomsCard = openIdioms;

  /* ------------------------------------------------------------------ *
   * DEFUSE                                                              *
   * ------------------------------------------------------------------ */
  const BOMBS = 3;
  const FUSE_MS = 60000;
  const LINE_PEN = 8000;
  const WIRE_PEN = 10000;
  const WIRE_COLORS = ["red", "cyan", "amber", "violet"];
  const fmtFuse = (ms) => {
    const t = Math.max(0, Math.ceil(ms / 100)); // whole tenths of a second
    return `${String(Math.floor(t / 600)).padStart(2, "0")}:${((t % 600) / 10).toFixed(1).padStart(4, "0")}`;
  };
  const indentOf = (t) => t.length - t.replace(/^ +/, "").length;
  const codeLine = (t) => h("span", { class: "dr-src", html: U.highlightPy(t) || "&nbsp;" });

  function playDefuse(ctx) {
    const ids = st("defuse").ids || {};
    const list = pickItems(D().defuse || [], BOMBS, "defuse", (b) => (ids[b.id] ? 0 : 0.5));
    const run = { i: 0, score: 0, log: [] };
    const H = hud(ctx, "defuse", list.length);
    const stage = h("div", { class: "dr-stage" });
    ctx.screen(h("div", { class: "dr-round dr-c-amber" }, H.el, stage));

    function bomb() {
      const b = list[run.i];
      const rec = { b, defused: false, left: 0, wrongLines: 0, wrongWires: 0 };
      let phase = 1;
      let over = false;
      const clockEl = h("span", { class: "dr-clock" }, fmtFuse(FUSE_MS));
      const fbar = h("i");
      const fuse = h("div", { class: "dr-fuse" }, h("span", { class: "dr-led" }), clockEl, h("div", { class: "dr-fusebar" }, fbar));
      const phaseEl = h("div", { class: "dr-phase" }, h("span", { class: "dr-phase-n" }, "PHASE 1"), " FIND THE BUGGY LINE — click it");
      const lineBtns = [];
      const box = h(
        "div",
        { class: "dr-codebox" },
        b.code.map((t, k) => {
          if (!t.trim()) return h("div", { class: "dr-line dr-line--blank" }, h("span", { class: "dr-ln" }, String(k + 1)), h("span", { class: "dr-src" }, " "));
          const btn = h(
            "button",
            { class: "dr-line", dataset: { k: String(k) }, onclick: () => pickLine(k, btn), onmouseenter: () => phase === 1 && !over && aim(lineBtns.indexOf(btn)) },
            h("span", { class: "dr-ln" }, String(k + 1)),
            codeLine(t),
          );
          lineBtns.push(btn);
          return btn;
        }),
      );
      const wires = h("div", { class: "dr-wires hidden" });
      const outcome = h("div", { class: "dr-outcome" });
      const card = h(
        "div",
        { class: "card dr-bomb" },
        h(
          "div",
          { class: "dr-bomb-top" },
          h(
            "div",
            { class: "dr-bomb-id" },
            h("div", { class: "row gap-s" }, h("span", { class: "label label--amber" }, `BOMB ${run.i + 1} / ${list.length}`), h("span", { class: `chip chip--${topicChip(b.topic)}` }, OPT.topic(b.topic).name)),
            h("div", { class: "h3" }, b.title),
            h("div", { class: "muted dr-brieftext" }, b.brief),
          ),
          fuse,
        ),
        h(
          "div",
          { class: "dr-intel" },
          h("span", { class: "label label--cyan" }, "INTEL"),
          h("code", { class: "dr-intel-call" }, b.test.call),
          h("div", { class: "dr-intel-row" }, h("span", { class: "dr-exp" }, "SHOULD BE ", h("code", null, b.test.expect)), h("span", { class: "dr-got" }, "BUT GIVES ", h("code", null, b.test.got))),
        ),
        phaseEl,
        box,
        wires,
        outcome,
      );
      stage.innerHTML = "";
      stage.appendChild(card);
      flash(card, "dr-slide");

      let cur = 0;
      function aim(i) {
        if (i < 0 || i >= lineBtns.length) return;
        cur = i;
        lineBtns.forEach((x, j) => x.classList.toggle("aim", j === i));
      }
      aim(0);

      let lastSec = null;
      const clock = ctx.clock(
        FUSE_MS,
        (left) => {
          clockEl.textContent = fmtFuse(left);
          fbar.style.width = `${(left / FUSE_MS) * 100}%`;
          const s = Math.ceil(left / 1000);
          fuse.classList.toggle("low", left < 10000);
          if (s !== lastSec) {
            if (s <= 10 && lastSec !== null) sfx("tick");
            lastSec = s;
          }
        },
        () => detonate(),
      );

      function pickLine(k, btn) {
        if (phase !== 1 || over || btn.disabled) return;
        if (k === b.bug) {
          sfx("lock");
          btn.classList.add("found");
          lineBtns.forEach((x) => x.classList.remove("aim"));
          phase = 2;
          card.classList.add("phase2");
          phaseEl.innerHTML = '<span class="dr-phase-n">PHASE 2</span> CUT THE RIGHT WIRE — choose the fix for line ' + (k + 1);
          showWires();
        } else {
          rec.wrongLines += 1;
          sfx("wrong");
          btn.disabled = true;
          btn.classList.add("miss");
          clock.add(-LINE_PEN);
          floatText(fuse, "−8 S", "red");
          flash(fuse, "dr-shake");
        }
      }

      let wireBtns = [];
      let order = [];
      function showWires() {
        order = shuffle(b.fixes.map((f, j) => j));
        const ind = indentOf(b.code[b.bug]);
        wireBtns = order.map((j, slot) =>
          h(
            "button",
            { class: `dr-wire dr-wire--${WIRE_COLORS[slot]}`, onclick: () => cut(slot), onmouseenter: () => !over && sfx("hover") },
            h("span", { class: "dr-wire-strip" }),
            h("span", { class: "key" }, optLetter(slot)),
            h("code", { class: "dr-wire-code", html: U.highlightPy(b.fixes[j].slice(Math.min(ind, indentOf(b.fixes[j])))) }),
          ),
        );
        wires.innerHTML = "";
        wires.appendChild(h("div", { class: "label label--amber" }, "WIRES — EACH ONE REPLACES THE LOCKED LINE"));
        wires.appendChild(h("div", { class: "dr-wirelist" }, wireBtns));
        wires.classList.remove("hidden");
        flash(wires, "dr-slide");
      }
      function cut(slot) {
        if (phase !== 2 || over) return;
        const btn = wireBtns[slot];
        if (!btn || btn.disabled) return;
        if (order[slot] === 0) return defused(btn);
        rec.wrongWires += 1;
        sfx("wrong");
        btn.disabled = true;
        btn.classList.add("cut");
        clock.add(-WIRE_PEN);
        floatText(fuse, "−10 S", "red");
        flash(fuse, "dr-shake");
      }

      function reveal(win) {
        // rewrite the buggy line as a diff: old (struck) → fix
        const bugBtn = box.querySelector(`[data-k="${b.bug}"]`);
        if (bugBtn) {
          bugBtn.classList.add("bugline");
          const fixRow = h("div", { class: "dr-line dr-line--fix" }, h("span", { class: "dr-ln" }, "+"), codeLine(b.fixes[0]));
          bugBtn.after(fixRow);
        }
        lineBtns.forEach((x) => (x.disabled = true));
        wireBtns.forEach((x, slot) => {
          x.disabled = true;
          if (order[slot] === 0) x.classList.add("right");
        });
        card.classList.add(win ? "won" : "lost");
      }
      function defused(btn) {
        over = true;
        clock.stop();
        const left = clock.left();
        rec.defused = true;
        rec.left = left;
        const pts = 100 + 10 * Math.floor(left / 1000);
        run.score += pts;
        H.score(run.score);
        H.pip(run.i, "ok");
        sfx("defuse");
        ctx.later(() => sfx("correct"), 160);
        btn.classList.add("right");
        burstAt(fuse, ["#3EF0B8", "#ECE8E1", "#FFC24B"]);
        OPT.player.addXP(3 + Math.min(3, Math.floor(left / 12000)), "Defuse");
        save("defuse", (m) => {
          m.defused = (m.defused || 0) + 1;
          m.ids = m.ids || {};
          m.ids[b.id] = Math.max(m.ids[b.id] || 0, Math.round(left / 100) / 10);
        });
        OPT.player.award("drills-defuse-first", "FIRST DEFUSE", "Found the bug and cut the right wire.");
        if (!rec.wrongLines && !rec.wrongWires) OPT.player.award("drills-defuse-clean", "SURGEON", "Defused a bomb without a single wrong line or wire.");
        reveal(true);
        finishBomb(true, pts);
      }
      function detonate() {
        if (over) return;
        over = true;
        H.pip(run.i, "bad");
        sfx("boom");
        save("defuse", (m) => (m.booms = (m.booms || 0) + 1));
        clockEl.textContent = "00:00.0";
        const fl = h("div", { class: "dr-boom-flash" });
        document.body.appendChild(fl);
        setTimeout(() => fl.remove(), 900);
        document.body.classList.add("dr-shake-body");
        ctx.later(() => document.body.classList.remove("dr-shake-body"), 600);
        reveal(false);
        finishBomb(false, 0);
      }
      function finishBomb(win, pts) {
        run.log.push(rec);
        phase = 3;
        const last = run.i + 1 >= list.length;
        const next = h("button", { class: `btn ${win ? "btn--mint" : ""} dr-next`, onclick: () => advance() }, last ? "DEBRIEF ▸" : "NEXT BOMB ▸");
        outcome.appendChild(
          h(
            "div",
            { class: `dr-verdict-bar ${win ? "win" : "lose"}` },
            h("div", { class: "dr-big" }, win ? "DEFUSED" : "BOOM"),
            h("div", { class: "dr-verdict-sub" }, win ? `+${pts} · ${fmtFuse(rec.left)} LEFT ON THE FUSE` : "The fuse ran out. Here's the bug — learn it, then get the next one."),
          ),
        );
        outcome.appendChild(h("div", { class: `feedback ${win ? "feedback--good" : "feedback--bad"}` }, h("div", { class: "label label--amber" }, `LINE ${b.bug + 1} · WHY IT FAILS`), h("div", { class: "mt-s", html: OPT.ui.inlineCode(b.explain) })));
        outcome.appendChild(h("div", { class: "dr-next-row" }, next, h("span", { class: "muted dr-hint" }, kbd("ENTER"), " / ", kbd("SPACE"))));
        flash(outcome, "dr-slide");
        ctx.later(() => next.scrollIntoView && next.scrollIntoView({ block: "nearest", behavior: "smooth" }), 250);
      }
      let advanced = false;
      function advance() {
        if (phase !== 3 || advanced) return;
        advanced = true;
        sfx("whoosh");
        run.i += 1;
        if (run.i >= list.length) finishDefuse(ctx, run);
        else bomb();
      }

      ctx.onKey = (e) => {
        if (e.key === "Escape") {
          quit(ctx, "defuse");
          return true;
        }
        if (phase === 1 && !over) {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            const dir = e.key === "ArrowDown" ? 1 : -1;
            let i = cur;
            for (let s = 0; s < lineBtns.length; s++) {
              i = (i + dir + lineBtns.length) % lineBtns.length;
              if (!lineBtns[i].disabled) break;
            }
            aim(i);
            sfx("hover");
            lineBtns[i].scrollIntoView && lineBtns[i].scrollIntoView({ block: "nearest" });
            return true;
          }
          if (isGo(e)) {
            const btn = lineBtns[cur];
            if (btn) pickLine(+btn.dataset.k, btn);
            return true;
          }
        } else if (phase === 2 && !over) {
          const k = optKey(e);
          if (k >= 0 && k < wireBtns.length) {
            cut(k);
            return true;
          }
        } else if (phase === 3 && isGo(e)) {
          advance();
          return true;
        }
      };
    }
    bomb();
  }

  function finishDefuse(ctx, run) {
    const n = run.log.filter((r) => r.defused).length;
    const N = run.log.length;
    remember("defuse", run.log.map((r) => r.b.id), 15);
    const flags = finishRound("defuse", { score: run.score, defusedCount: n, total: N }, ["score", "defusedCount"]);
    if (n === N) OPT.player.award("drills-defuse-sweep", "BOMB SQUAD", "Defused every bomb in a round.");
    if (flags.score === "new") sfx("rankup");
    const verdict = n === N ? "AREA SECURED" : n ? "PARTIAL CLEAR" : "CRATER";
    results(ctx, "defuse", {
      verdict,
      sub: n === N ? "Every fuse cut. Those bug patterns will look familiar in your own code now." : "Every detonation taught you a bug shape. Read them once more — they come back.",
      stats: [countStat("SCORE", run.score, flags.score), stat("DEFUSED", `${n}/${N}`, flags.defusedCount), stat("WRONG CALLS", String(run.log.reduce((s, r) => s + r.wrongLines + r.wrongWires, 0)))],
      blocks: h(
        "div",
        { class: "dr-res-blocks" },
        h(
          "div",
          { class: "card card--flat" },
          h("div", { class: "label" }, "AFTER-ACTION REPORT"),
          h(
            "div",
            { class: "dr-review" },
            run.log.map((r) =>
              h(
                "div",
                { class: `dr-rv ${r.defused ? "ok" : "bad"}` },
                h("span", { class: "dr-rv-mark" }, r.defused ? "✓" : "✗"),
                h(
                  "div",
                  { style: { minWidth: 0 } },
                  h("div", { class: "dr-rv-t" }, h("b", null, r.b.title), r.defused ? ` — defused with ${fmtFuse(r.left)} left` : " — detonated"),
                  h("div", { class: "dr-diff" }, h("div", { class: "dr-diff-old" }, h("span", null, "−"), codeLine(r.b.code[r.b.bug].trim())), h("div", { class: "dr-diff-new" }, h("span", null, "+"), codeLine(r.b.fixes[0].trim()))),
                  h("div", { class: "muted dr-rv-tell", html: OPT.ui.inlineCode(r.b.explain) }),
                ),
              ),
            ),
          ),
        ),
      ),
      again: () => ctx.play("defuse"),
    });
  }

  /* ------------------------------------------------------------------ *
   * CODE ASSEMBLY (Parsons)                                             *
   * ------------------------------------------------------------------ */
  const ASM_N = 2;
  function playAssembly(ctx, puzzleId) {
    const all = D().parsons || [];
    const solvedMap = st("assembly").solved || {};
    const one = puzzleId && all.find((p) => p.id === puzzleId);
    const list = one ? [one] : pickItems(all, ASM_N, "assembly", (p) => (solvedMap[p.id] ? 0 : 0.6));
    const run = { i: 0, score: 0, log: [], checks: 0 };
    const H = hud(ctx, "assembly", list.length);
    const stage = h("div", { class: "dr-stage" });
    ctx.screen(h("div", { class: "dr-round dr-c-cyan" }, H.el, stage));
    puzzle();

    function puzzle() {
      const P = list[run.i];
      const real = P.lines.map((t, k) => ({ uid: `L${k}`, text: t, decoy: false }));
      const decoys = (P.distractors || []).map((t, k) => ({ uid: `X${k}`, text: t, decoy: true }));
      let pool = shuffle(real.concat(decoys));
      if (pool.every((l, k) => l.uid === `L${k}`)) pool = pool.reverse();
      let sol = [];
      const accepted = [P.lines].concat((P.alts || []).map((a) => a.map((i) => P.lines[i])));
      const rec = { P, checks: 0, hints: 0, time: 0, pts: 0, firstTry: false };
      let cursor = { zone: "pool", i: 0 };
      let marks = null;
      let done = false;
      let dragUid = null;
      let lift = null; // uid of a solution line picked up with its ⇅ handle (tap-to-place: touch has no drag & drop)
      const t0 = now();

      const clockEl = h("span", { class: "dr-clock dr-clock--sm" }, "00:00");
      const tick = setInterval(() => !done && !ctx.dead && (clockEl.textContent = U.fmtClock((now() - t0) / 1000)), 500);
      ctx.timers.push(tick);
      const msg = h("div", { class: "dr-asm-msg" });
      const poolBox = h("div", { class: "dr-asm-list dr-asm-pool" });
      const solBox = h("div", { class: "dr-asm-list dr-asm-sol" });
      const checkBtn = h("button", { class: "btn btn--cyan", onclick: () => check() }, "CHECK");
      const hintBtn = h("button", { class: "btn btn--ghost btn--sm", onclick: () => hint() }, "HINT (−200)");
      const resetBtn = h("button", { class: "btn btn--ghost btn--sm", onclick: () => reset() }, "RESET");
      const after = h("div", { class: "dr-asm-after" });
      const card = h(
        "div",
        { class: "card dr-asm" },
        h(
          "div",
          { class: "dr-asm-top" },
          h(
            "div",
            null,
            h("div", { class: "row gap-s" }, h("span", { class: "label label--cyan" }, `PUZZLE ${run.i + 1} / ${list.length}`), h("span", { class: `chip chip--${topicChip(P.topic)}` }, OPT.topic(P.topic).name)),
            h("div", { class: "h3" }, P.title),
            h("div", { class: "muted dr-brieftext" }, P.task),
          ),
          h("div", { class: "dr-asm-meta" }, h("span", { class: "label" }, "TIME"), clockEl, h("span", { class: "label" }, `${P.lines.length} LINES · ${decoys.length} DECOY${decoys.length === 1 ? "" : "S"}`)),
        ),
        h(
          "div",
          { class: "dr-asm-grid" },
          h("div", { class: "dr-asm-col" }, h("div", { class: "label" }, "PARTS BIN · TAP TO ADD"), poolBox),
          h("div", { class: "dr-asm-col" }, h("div", { class: "label label--cyan" }, "YOUR SOLUTION · TAP TO REMOVE · ⇅ TO MOVE"), solBox),
        ),
        msg,
        h("div", { class: "row dr-asm-actions" }, checkBtn, hintBtn, resetBtn, h("span", { class: "muted dr-hint" }, kbd("C"), " check · ", kbd("H"), " hint · ", kbd("ALT ↑↓"), " reorder · drag & drop works too")),
        after,
      );
      stage.innerHTML = "";
      stage.appendChild(card);
      flash(card, "dr-slide");

      const findLine = (uid) => {
        let i = pool.findIndex((l) => l.uid === uid);
        if (i >= 0) return { zone: "pool", i };
        i = sol.findIndex((l) => l.uid === uid);
        return i >= 0 ? { zone: "sol", i } : null;
      };
      function take(uid) {
        const at = findLine(uid);
        if (!at) return null;
        return (at.zone === "pool" ? pool : sol).splice(at.i, 1)[0];
      }
      function changed() {
        marks = null;
        msg.textContent = "";
        msg.className = "dr-asm-msg";
        draw();
      }
      /** ⇅ handle: pick a solution line up / put it back down. */
      function toggleLift(uid) {
        if (done) return;
        lift = lift === uid ? null : uid;
        sfx(lift ? "select" : "click");
        draw();
      }
      /** Drop the lifted line in front of solution index k (k = sol.length → at the end). */
      function placeAt(k) {
        const from = sol.findIndex((l) => l.uid === lift);
        lift = null;
        if (from < 0 || done) return draw();
        const [l] = sol.splice(from, 1);
        if (from < k) k -= 1;
        sol.splice(k, 0, l);
        cursor = { zone: "sol", i: k };
        sfx("select");
        changed();
      }
      function moveAcross(zone, i) {
        if (done) return;
        lift = null;
        if (zone === "pool" && pool[i]) sol.push(pool.splice(i, 1)[0]);
        else if (zone === "sol" && sol[i]) pool.push(sol.splice(i, 1)[0]);
        else return;
        sfx("select");
        changed();
      }
      function lineEl(l, zone, i) {
        const ind = indentOf(l.text);
        const cls = ["dr-pl"];
        if (cursor.zone === zone && cursor.i === i && !done) cls.push("cur");
        if (zone === "sol" && marks) {
          if (i < marks.upto) cls.push("good");
          else if (i === marks.wrongAt) cls.push("bad");
        }
        if (marks && marks.hinted === i && zone === "sol") cls.push("hinted");
        const el = h(
          "button",
          {
            class: cls.join(" "),
            draggable: done ? null : "true",
            onclick: () => {
              cursor = { zone, i };
              moveAcross(zone, i);
            },
            onmouseenter: () => !done && sfx("hover"),
            ondragstart: (e) => {
              dragUid = l.uid;
              try {
                e.dataTransfer.setData("text/plain", l.uid);
                e.dataTransfer.effectAllowed = "move";
              } catch (_) {}
              el.classList.add("dragging");
            },
            ondragend: () => {
              dragUid = null;
              el.classList.remove("dragging");
              clearDrop();
            },
          },
          zone === "sol" ? h("span", { class: "dr-ln" }, String(i + 1)) : null,
          ind ? h("span", { class: "dr-ind", style: { width: `${ind}ch` } }) : null,
          h("span", { class: "dr-src", html: U.highlightPy(l.text.slice(ind)) }),
          zone === "sol" && marks && i === marks.wrongAt ? h("span", { class: "dr-flag" }, "FIRST WRONG") : null,
        );
        if (zone !== "sol" || done) return el;
        const lifted = lift === l.uid;
        return h(
          "div",
          { class: `dr-plrow ${lifted ? "lifted" : ""}` },
          el,
          h(
            "button",
            {
              class: "dr-lift",
              type: "button",
              title: lifted ? "Cancel the move" : "Move this line: tap here, then tap where it should go",
              "aria-label": lifted ? `Cancel moving line ${i + 1}` : `Move line ${i + 1}`,
              "aria-pressed": lifted ? "true" : "false",
              onclick: (e) => {
                e.stopPropagation();
                toggleLift(l.uid);
              },
            },
            lifted ? "✕" : "⇅",
          ),
        );
      }
      const slotBtn = (k) => h("button", { class: "dr-place", type: "button", onclick: () => placeAt(k) }, "▸ PLACE HERE");
      function clearDrop() {
        card.querySelectorAll(".drop-before, .drop-end").forEach((n) => n.classList.remove("drop-before", "drop-end"));
      }
      function dropIndex(e) {
        const kids = [...solBox.querySelectorAll(".dr-pl")];
        for (let k = 0; k < kids.length; k++) {
          const r = kids[k].getBoundingClientRect();
          if (e.clientY < r.top + r.height / 2) return k;
        }
        return kids.length;
      }
      solBox.addEventListener("dragover", (e) => {
        if (!dragUid || done) return;
        e.preventDefault();
        clearDrop();
        const k = dropIndex(e);
        const kids = solBox.querySelectorAll(".dr-pl");
        if (kids[k]) kids[k].classList.add("drop-before");
        else solBox.classList.add("drop-end");
      });
      solBox.addEventListener("dragleave", (e) => e.target === solBox && clearDrop());
      solBox.addEventListener("drop", (e) => {
        if (!dragUid || done) return;
        e.preventDefault();
        let k = dropIndex(e);
        const from = findLine(dragUid);
        if (from && from.zone === "sol" && from.i < k) k -= 1;
        const l = take(dragUid);
        if (l) sol.splice(k, 0, l);
        cursor = { zone: "sol", i: k };
        dragUid = null;
        clearDrop();
        sfx("select");
        changed();
      });
      poolBox.addEventListener("dragover", (e) => {
        if (!dragUid || done) return;
        e.preventDefault();
        poolBox.classList.add("drop-end");
      });
      poolBox.addEventListener("dragleave", (e) => e.target === poolBox && poolBox.classList.remove("drop-end"));
      poolBox.addEventListener("drop", (e) => {
        if (!dragUid || done) return;
        e.preventDefault();
        const from = findLine(dragUid);
        if (from && from.zone === "sol") pool.push(take(dragUid));
        dragUid = null;
        clearDrop();
        sfx("select");
        changed();
      });

      function draw() {
        poolBox.innerHTML = "";
        solBox.innerHTML = "";
        if (!pool.length) poolBox.appendChild(h("div", { class: "dr-asm-empty" }, done ? "" : "BIN EMPTY"));
        pool.forEach((l, i) => poolBox.appendChild(lineEl(l, "pool", i)));
        const from = lift && !done ? sol.findIndex((l) => l.uid === lift) : -1;
        if (from < 0) lift = null;
        sol.forEach((l, i) => {
          if (from >= 0 && i !== from && i !== from + 1) solBox.appendChild(slotBtn(i));
          solBox.appendChild(lineEl(l, "sol", i));
        });
        if (from >= 0 && from !== sol.length - 1) solBox.appendChild(slotBtn(sol.length));
        const left = P.lines.length - sol.length;
        if (!done && left > 0) solBox.appendChild(h("div", { class: `dr-asm-slot ${marks && marks.wrongAt === -1 && marks.upto === sol.length ? "next" : ""}` }, `${left} MORE LINE${left === 1 ? "" : "S"} …`));
        checkBtn.disabled = done || !sol.length;
        hintBtn.disabled = done;
        resetBtn.disabled = done;
      }
      function prefixScore(texts) {
        let best = 0;
        let bestA = accepted[0];
        accepted.forEach((a) => {
          let k = 0;
          while (k < texts.length && k < a.length && a[k] === texts[k]) k++;
          if (k > best) {
            best = k;
            bestA = a;
          }
        });
        return { best, bestA };
      }
      function isSolved() {
        const texts = sol.map((l) => l.text);
        return accepted.some((a) => a.length === texts.length && a.every((t, k) => t === texts[k]));
      }
      function check() {
        if (done || !sol.length) return;
        lift = null;
        rec.checks += 1;
        run.checks += 1;
        if (isSolved()) return solved();
        const texts = sol.map((l) => l.text);
        const { best } = prefixScore(texts);
        const decoyIn = sol.some((l) => l.decoy);
        if (best === texts.length) {
          marks = { upto: best, wrongAt: -1 };
          msg.textContent = `All ${best} placed line${best === 1 ? " is" : "s are"} right — ${P.lines.length - best} to go.`;
          msg.className = "dr-asm-msg info";
          sfx("lock");
        } else {
          marks = { upto: best, wrongAt: best };
          msg.textContent = `Line ${best + 1} is the first one out of place.${decoyIn ? " Heads-up: at least one decoy is in your solution." : ""}`;
          msg.className = "dr-asm-msg bad";
          sfx("wrong");
          flash(solBox, "dr-shake");
        }
        draw();
      }
      function hint() {
        if (done) return;
        lift = null;
        rec.hints += 1;
        const { best, bestA } = prefixScore(sol.map((l) => l.text));
        pool = pool.concat(sol.splice(best));
        const want = bestA[best];
        const k = pool.findIndex((l) => !l.decoy && l.text === want);
        if (k >= 0) sol.push(pool.splice(k, 1)[0]);
        marks = { upto: sol.length - 1, wrongAt: -1, hinted: sol.length - 1 };
        msg.textContent = `Hint: line ${sol.length} placed for you (−200). Wrong lines after it went back to the bin.`;
        msg.className = "dr-asm-msg info";
        sfx("lock");
        cursor = { zone: "pool", i: 0 };
        draw();
        if (sol.length === P.lines.length && isSolved()) solved();
      }
      function reset() {
        if (done || !sol.length) return;
        lift = null;
        pool = pool.concat(sol);
        sol = [];
        cursor = { zone: "pool", i: 0 };
        sfx("whoosh");
        changed();
      }
      function solved() {
        done = true;
        clearInterval(tick);
        const secs = (now() - t0) / 1000;
        rec.time = secs;
        rec.firstTry = rec.checks <= 1 && rec.hints === 0;
        rec.pts = Math.max(100, Math.round(1000 - 6 * secs - 120 * Math.max(0, rec.checks - 1) - 200 * rec.hints));
        run.score += rec.pts;
        H.score(run.score);
        H.pip(run.i, "ok");
        run.log.push(rec);
        const xp = rec.firstTry ? 6 : rec.checks <= 3 && rec.hints === 0 ? 4 : 2;
        OPT.player.addXP(xp, "Code Assembly solve");
        const firstEver = !Object.keys(st("assembly").solved || {}).length;
        save("assembly", (m) => {
          m.solved = m.solved || {};
          const prev = m.solved[P.id];
          m.solved[P.id] = { time: Math.round(prev ? Math.min(prev.time, secs) : secs), checks: prev ? Math.min(prev.checks, rec.checks) : rec.checks };
          if (rec.firstTry) m.firstTry = (m.firstTry || 0) + 1;
        });
        if (firstEver) OPT.player.award("drills-asm-first", "ASSEMBLED", "Rebuilt your first solution from parts.");
        if (rec.firstTry) OPT.player.award("drills-asm-firsttry", "FIRST TRY", "Solved a Code Assembly puzzle on the first check, no hints.");
        if (Object.keys(st("assembly").solved || {}).length >= all.length) OPT.player.award("drills-asm-all", "MASTER BUILDER", "Solved every Code Assembly puzzle.");
        sfx("lock");
        ctx.later(() => sfx("correct"), 140);
        burstAt(solBox, ["#4FD1FF", "#3EF0B8", "#ECE8E1"]);
        msg.textContent = "";
        card.classList.add("won");
        draw();
        const lastOne = run.i + 1 >= list.length;
        const next = h("button", { class: "btn btn--cyan dr-next", onclick: () => advance() }, lastOne ? "DEBRIEF ▸" : "NEXT PUZZLE ▸");
        after.appendChild(
          h(
            "div",
            { class: "dr-solved" },
            h("div", { class: "dr-verdict-bar win" }, h("div", { class: "dr-big" }, rec.firstTry ? "FIRST TRY" : "ASSEMBLED"), h("div", { class: "dr-verdict-sub" }, `+${rec.pts} · ${U.fmtClock(secs)} · ${rec.checks} CHECK${rec.checks === 1 ? "" : "S"} · ${rec.hints} HINT${rec.hints === 1 ? "" : "S"} · +${xp} XP`)),
            OPT.ui.code(sol.map((l) => l.text).join("\n")),
            sol.some((l, k) => l.text !== P.lines[k]) ? h("div", { class: "muted dr-hint" }, "YOUR ORDER DIFFERS FROM THE REFERENCE — AND IT'S EQUALLY CORRECT (CHECKED AGAINST TESTS).") : null,
            h("div", { class: "feedback feedback--info" }, h("div", { class: "label label--cyan" }, "KEY IDEA"), h("div", { class: "mt-s", html: OPT.ui.inlineCode(P.idea) })),
            h("div", { class: "dr-next-row" }, next, h("span", { class: "muted dr-hint" }, kbd("ENTER"), " / ", kbd("SPACE"))),
          ),
        );
        flash(after, "dr-slide");
        ctx.later(() => next.scrollIntoView && next.scrollIntoView({ block: "nearest", behavior: "smooth" }), 250);
      }
      let advanced = false;
      function advance() {
        if (!done || advanced) return;
        advanced = true;
        sfx("whoosh");
        run.i += 1;
        if (run.i >= list.length) finishAssembly(ctx, run, list);
        else puzzle();
      }

      ctx.onKey = (e) => {
        if (e.key === "Escape") {
          quit(ctx, "assembly");
          return true;
        }
        if (done) {
          if (isGo(e)) {
            advance();
            return true;
          }
          return;
        }
        const zoneArr = () => (cursor.zone === "pool" ? pool : sol);
        const fix = () => {
          if (!zoneArr().length) cursor = { zone: cursor.zone === "pool" ? "sol" : "pool", i: cursor.i };
          cursor.i = clamp(cursor.i, 0, Math.max(0, zoneArr().length - 1));
        };
        if ((e.key === "Enter" && e.ctrlKey) || e.key === "c" || e.key === "C") {
          check();
          return true;
        }
        if (e.key === "h" || e.key === "H") {
          hint();
          return true;
        }
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          const d = e.key === "ArrowDown" ? 1 : -1;
          if (e.altKey && cursor.zone === "sol") {
            const j = cursor.i + d;
            if (j >= 0 && j < sol.length) {
              [sol[cursor.i], sol[j]] = [sol[j], sol[cursor.i]];
              cursor.i = j;
              sfx("select");
              changed();
            }
            return true;
          }
          cursor.i += d;
          fix();
          sfx("hover");
          draw();
          return true;
        }
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          cursor = { zone: e.key === "ArrowLeft" ? "pool" : "sol", i: cursor.i };
          fix();
          sfx("hover");
          draw();
          return true;
        }
        if (isGo(e)) {
          fix();
          moveAcross(cursor.zone, cursor.i);
          fix();
          draw();
          return true;
        }
        if (e.key === "Backspace" || e.key === "Delete") {
          if (sol.length) {
            const i = cursor.zone === "sol" ? cursor.i : sol.length - 1;
            moveAcross("sol", i);
            fix();
            draw();
          }
          return true;
        }
      };
      draw();
    }
  }

  function finishAssembly(ctx, run, list) {
    const N = list.length;
    remember("assembly", list.map((p) => p.id), 8);
    const flags = finishRound("assembly", { score: run.score, solvedCount: run.log.length, total: N, checks: run.checks }, ["score"]);
    if (flags.score === "new") sfx("rankup");
    const ft = run.log.filter((r) => r.firstTry).length;
    results(ctx, "assembly", {
      verdict: ft === N ? "CLEAN BUILD" : "BUILD COMPLETE",
      sub: "Same skeleton every time: base case, the recursive trust step, the build step — or state, transition, order. Keep assembling until you can see it.",
      stats: [countStat("SCORE", run.score, flags.score), stat("FIRST TRY", `${ft}/${N}`), stat("CHECKS", String(run.checks)), stat("TIME", U.fmtClock(run.log.reduce((s, r) => s + r.time, 0)))],
      blocks: h(
        "div",
        { class: "dr-res-blocks" },
        h(
          "div",
          { class: "card card--flat" },
          h("div", { class: "label" }, "BUILD LOG"),
          h(
            "div",
            { class: "dr-review" },
            run.log.map((r) =>
              h(
                "div",
                { class: `dr-rv ${r.firstTry ? "ok" : "meh"}` },
                h("span", { class: "dr-rv-mark" }, r.firstTry ? "★" : "✓"),
                h("div", { style: { minWidth: 0 } }, h("div", { class: "dr-rv-t" }, h("b", null, r.P.title), ` — ${U.fmtClock(r.time)}, ${r.checks} check${r.checks === 1 ? "" : "s"}, ${r.hints} hint${r.hints === 1 ? "" : "s"}, +${r.pts}`), h("div", { class: "muted dr-rv-tell", html: OPT.ui.inlineCode(r.P.idea) })),
              ),
            ),
          ),
        ),
      ),
      again: () => ctx.play("assembly"),
    });
  }
})();
