/* CAREER — stats, rating curve, hexagon, mastery gate, calibration, the 4-week held-out check (+ its #/probe view),
   the Mock Room panel, heatmap, playbook (pattern notes), achievements, history. */
(function () {
  "use strict";
  const { h, fmtClock } = OPT.util;
  const S = () => OPT.store.state;
  const pct = (x) => (x == null ? "—" : OPT.util.pct(x));

  const ACH = [
    ["first-win", "FIRST BLOOD", "Your first ranked win."],
    ["hat-trick", "HAT TRICK", "Three ranked wins in a row."],
    ["giant-slayer", "GIANT SLAYER", "Won a match you had under 60% to win."],
    ["speedrun", "SPEEDRUN", "Clean win in under 15 minutes."],
    ["ten-wins", "DOUBLE DIGITS", "Ten ranked wins."],
    ["contest-debut", "CONTEST DEBUT", "Your first 90-minute mock contest."],
    ["full-clear", "FULL CLEAR", "Solved all three problems of a mock contest."],
    ["mock-first", "FIRST INTERVIEW", "Your first 45-minute mock interview, scored."],
    ["mock-five", "FULL LOOP", "Five mock interviews scored: the research's minimum before real ones."],
    ["ten-cards", "TOTAL RECALL", "Ten flashcards in one sitting."],
    ["season1", "SEASON 01 COMPLETE", "All five briefings cleared."],
  ];
  /* every other achievement, listed once unlocked under its real name and where it was earned.
     tools/check_achievements.py keeps ACH + MORE in step with every award() call on the site. */
  const MORE = [
    ["drills-loadout", "FULL LOADOUT", "Finished a round in every drill.", "DRILLS"],
    ["drills-flick-combo5", "COMBO ×5", "Five patterns in a row in Pattern Flick.", "DRILLS"],
    ["drills-flick-combo10", "TEN STRAIGHT", "A 10-combo in Pattern Flick — a flawless round.", "DRILLS"],
    ["drills-trace-perfect", "DEAD EYE", "A perfect Trace Shot round — every output called.", "DRILLS"],
    ["drills-constraint-perfect", "BIG-O RADAR", "A perfect Constraint Flick round.", "DRILLS"],
    ["drills-sprint-clean", "MUSCLE MEMORY", "A Template Sprint with every template on time.", "DRILLS"],
    ["drills-defuse-first", "FIRST DEFUSE", "Found the bug and cut the right wire.", "DRILLS"],
    ["drills-defuse-clean", "SURGEON", "Defused a bomb without a single wrong line or wire.", "DRILLS"],
    ["drills-defuse-sweep", "BOMB SQUAD", "Defused every bomb in a round.", "DRILLS"],
    ["drills-asm-first", "ASSEMBLED", "Rebuilt your first solution from parts.", "DRILLS"],
    ["drills-asm-firsttry", "FIRST TRY", "Solved a Code Assembly puzzle on the first check, no hints.", "DRILLS"],
    ["drills-asm-all", "MASTER BUILDER", "Solved every Code Assembly puzzle.", "DRILLS"],
    ["drills-asm-fadeout", "FADED OUT", "Typed a pattern's key line yourself and passed every hidden test on the first check.", "DRILLS"],
    ["drills-compare-perfect", "SIDE BY SIDE", "A perfect COMPARE round: every pattern, every principle, every why.", "DRILLS"],
    ["range_overflow", "STACK SMASHER", "Blew the call stack: every recursion needs a base case it actually reaches.", "RANGE"],
    ["range_memo", "CACHE HIT", "Traced fib with and without @cache: same answer, far fewer calls.", "RANGE"],
    ["range_custom", "OWN CODE", "X-rayed a recursive function you wrote yourself.", "RANGE"],
    ["range_unwind", "UNWOUND", "Called the print order of a recursion's return trip before it ran.", "RANGE"],
    ["range_xray", "X-RAY VISION", "Watched a recursion tree build, return and unwind to the end.", "RANGE"],
    ["range_oracle", "ORACLE", "Ten return values predicted in a row.", "RANGE"],
    ["range_basecase", "BOTTOMED OUT", "Finished the base-case drill: empty lists, 0, 1, None and single nodes.", "RANGE"],
    ["range_trust", "LEAP OF FAITH", "Passed a Trust round: the base case and the combine, with the recursive call sealed in a box.", "RANGE"],
    ["range_write", "FROM A BLANK PAGE", "Wrote a whole recursive function from an empty editor and passed every test.", "RANGE"],
    ["range_copies", "THE COPIES MODEL", "Trace, Trust and Write done on every Trust function.", "RANGE"],
    ["range_dp_first", "TABLE TURNER", "Filled your first DP table by hand.", "RANGE"],
    ["range_dp_all", "FULL RECIPE", "Cleared all five DP tables.", "RANGE"],
    ["range_dp_clean", "CLEAN SWEEP", "A 2D table with every cell right on the first try.", "RANGE"],
    ["range_dp_recipe", "PROVEN", "Built a DP recurrence that matched a brute force on every small input.", "RANGE"],
    ["range_dp_recipes", "RECIPE BOOK", "Proved all five DP recurrences against a brute force.", "RANGE"],
    ["range_dp_probes", "MYTH BUSTER", "Finished the DP misconception probes.", "RANGE"],
    ["range_greedy_tour", "TOURNAMENT DIRECTOR", "Ran your first greedy rule tournament against a brute-force judge.", "RANGE"],
    ["range_greedy_oracle", "CALLED IT", "Called every contender in a greedy tournament right, and didn't trust the survivors blindly.", "RANGE"],
    ["range_greedy_qed", "Q.E.D.", "Assembled your first exchange-argument proof.", "RANGE"],
    ["range_greedy_qed_all", "PROOF ENGINEER", "Assembled every exchange-argument proof in the Greedy Lab.", "RANGE"],
    ["range_greedy_first", "SABOTEUR", "Broke your first greedy algorithm with a counterexample.", "RANGE"],
    ["range_greedy_all", "GREEDY GRAVEDIGGER", "Broke all six breakable greedy rules.", "RANGE"],
    ["range_unbreakable", "EXCHANGE ARGUMENT", "Found the greedy rule nothing can break, and saw why.", "RANGE"],
    ["range_stress_fix", "STRESS TESTED", "Fixed a bug your own stress test found.", "RANGE"],
    ["range_stress_all", "FUZZER", "Fixed every Stress Test Lab target.", "RANGE"],
    ["raid-first-rung", "FIRST HOLD", "Cleared your first Boss Raid rung.", "RAIDS"],
    ["raid-first-kill", "FIRST KILL", "Defeated your first Boss Raid boss.", "RAIDS"],
    ["raid-clean-kill", "UNASSISTED", "Defeated a raid boss with zero hints and zero reveals.", "RAIDS"],
    ["raid-early-kill", "LADDER? WHAT LADDER", "Defeated a raid boss before finishing the climb.", "RAIDS"],
  ];
  const MORE_BY_ID = Object.fromEntries(MORE.map((a) => [a[0], a]));

  /* ------------------------------------------------------------------ *
   * Mastery gate per topic (roadmap #12; the rules live in core.js next *
   * to OPT.mastery): M1 skill · M2 form · M3 durable pips and, in one   *
   * line, what each topic still needs. The thresholds are conventions.  *
   * ------------------------------------------------------------------ */
  const STATUS = { mastered: ["MASTERED", "chip--mint"], rusty: ["RUSTY", "chip--amber"], building: ["BUILDING", ""], new: ["NOT STARTED", ""] };
  /** one topic's line: what it still needs, or that it holds */
  function masteryLine(m) {
    const R = OPT.mastery.RULES;
    if (m.status === "new") return "Not started: your first ranked match here starts the count.";
    if (m.status === "mastered") return m.ready.ok ? "Mastered: skill, form and memory all hold." : `Mastered. Interview-ready needs ${OPT.mastery.readyMissing(m).join(" · ")}.`;
    if (m.status === "rusty") return `Rusty: recall ${pct(m.m3.recall)} (needs ${pct(R.RECALL)}) after ${m.m3.passes} delayed passes. Its due rematches bring it back.`;
    return `Needs ${OPT.mastery.missing(m).map((x) => x.text).join(" · ")}.`;
  }
  function masteryRow(t, m) {
    const [word, cls] = STATUS[m.status] || STATUS.building;
    return h(
      "div",
      { class: `ms-row is-${m.status}` },
      h("span", { class: "ms-topic", style: { color: t.color } }, t.name.toUpperCase()),
      OPT.ui.masteryPips(m),
      h("span", { class: "ms-state" }, h("span", { class: `chip ${cls}` }, word)),
      h("span", { class: "ms-need" }, m.ready.ok ? h("span", { class: "chip chip--violet ms-ready" }, "INTERVIEW-READY") : null, masteryLine(m)),
    );
  }
  function masteryPanel() {
    const R = OPT.mastery.RULES;
    const rows = OPT.TOPICS.map((t) => ({ t, m: OPT.mastery(t.id) }));
    const done = rows.filter((r) => r.m.status === "mastered").length;
    const ready = rows.filter((r) => r.m.ready.ok).length;
    const keys = [
      ["SKILL", `${pct(R.SKILL_E)} expected score on the topic's median Medium, on a settled rating (${R.SETTLE}+ results)`],
      ["FORM", `recent first attempts average ${R.FORM.toFixed(2)}+ (at least ${R.MIN_FIRST})`],
      ["DURABLE", `${R.PASSES} clean rematches after ${R.DELAY}+ days, recall ${pct(R.RECALL)}+`],
    ];
    return h(
      "div",
      { class: "card card--flat ms-panel", id: "mastery" },
      h("div", { class: "row row--between" }, h("div", { class: "label label--mint" }, "MASTERY GATE · PER TOPIC"), h("span", { class: "label" }, `${done}/${rows.length} MASTERED${ready ? ` · ${ready} INTERVIEW-READY` : ""}`)),
      // each key lights its own pip, so the legend also teaches the order
      h(
        "div",
        { class: "ms-legend" },
        keys.map(([k, v], i) => h("div", { class: "ms-key" }, h("span", { class: "calib-pips", "aria-hidden": "true" }, [0, 1, 2].map((j) => h("span", { class: j === i ? "ok" : null }))), h("b", null, k), h("span", { class: "muted" }, v))),
      ),
      h("div", { class: "ms-list" }, rows.map(({ t, m }) => masteryRow(t, m))),
      h(
        "p",
        { class: "dim ms-foot" },
        `Every threshold here is a convention, not a finding (research B §2.3.2): we revisit them after ${R.REVISIT_WEEKS} weeks of your data, using the calibration panel below. Interview-ready = skill against the median Medium + ${R.READY_PLUS}, and a median of ${R.READY_SEC / 60} min or less over your last ${R.READY_N} clean first-attempt solves. Nothing is ever locked: the gate only nudges.`,
      ),
    );
  }

  /* ------------------------------------------------------------------ *
   * Calibration panel (roadmap #12; research B §2.2.5, §2.1.6): is Elo  *
   * honest about your win chance, is FSRS honest about your memory?     *
   * Bucketed predicted vs actual, with counts; "not enough data" below  *
   * the minimums (OPT.calib.RULES).                                     *
   * ------------------------------------------------------------------ */
  const bandLabel = (b, i, n) => (i === 0 ? `<${Math.round(b.hi * 100)}%` : i === n - 1 ? `≥${Math.round(b.lo * 100)}%` : `${Math.round(b.lo * 100)}–${Math.round(b.hi * 100)}%`);
  /** one band: the bar is what happened, the tick what was predicted; amber when they're more than 10 points apart */
  function bandRow(b, i, n, did, unit) {
    const lbl = bandLabel(b, i, n);
    const c = !b.n ? null : b.verdict === "few" ? "var(--dim)" : b.verdict === "ok" ? "var(--mint)" : "var(--amber)";
    const aria = b.n ? `${lbl}: predicted ${pct(b.predicted)}, ${did} ${pct(b.actual)}, ${b.n} ${unit}${b.enough ? "" : ", too few to judge"}` : `${lbl}: nothing yet`;
    return h(
      "div",
      { class: `cal-row${b.enough ? "" : " is-few"}` },
      h("span", { class: "cal-lbl" }, lbl),
      h("div", { class: "cal-track", role: "img", "aria-label": aria }, h("div", { class: "bar bar--thick" }, b.n ? h("i", { style: { width: pct(b.actual), "--c": c } }) : null), b.n ? h("span", { class: "cal-tick", style: { left: pct(b.predicted) } }) : null),
      h("span", { class: "cal-num" }, h("b", null, b.n ? `${pct(b.actual)} vs ${pct(b.predicted)}` : "—"), h("small", null, `${b.n} ${b.n === 1 ? unit.replace(/e?s$/, "") : unit}${b.n && !b.enough ? " · too few" : ""}`)),
    );
  }
  function rankedCard(c) {
    const n = c.total.n;
    return h(
      "div",
      { class: "card card--flat cal-card" },
      h("div", { class: "row row--between" }, h("div", { class: "label label--cyan" }, "RANKED · ELO PREDICTED vs ACTUAL"), h("span", { class: "label" }, n >= c.last ? `LAST ${c.last} RATED` : `${n} RATED`)),
      h("p", { class: "cal-note" }, c.note),
      h("div", { class: "cal-list" }, c.buckets.map((b, i, a) => bandRow(b, i, a.length, "scored", "matches"))),
      h("p", { class: "dim cal-legend" }, "Bands of predicted win chance. Bar: your average score there (clean win 1 · win .85 · hint caps .75 / .55 / .35 · interview partial .35 · studied .15 · forfeit 0). Tick: what Elo predicted. Amber: more than 10 points apart. A band needs 5 matches before it counts."),
    );
  }
  function memoryCard(c) {
    const cal = c.cal;
    const left = Math.max(1, cal.window - cal.pending);
    return h(
      "div",
      { class: "card card--flat cal-card" },
      h("div", { class: "row row--between" }, h("div", { class: "label label--cyan" }, "MEMORY · FSRS PREDICTED vs ACTUAL"), h("span", { class: "label" }, `${c.total.n} REMATCH REVIEWS`)),
      h("p", { class: "cal-note" }, c.note),
      h("div", { class: "cal-list" }, c.buckets.map((b, i, a) => bandRow(b, i, a.length, "passed", "reviews"))),
      h("p", { class: "dim cal-legend" }, "Bands of predicted recall at review time. Bar: how often you passed (Hard or better: solved with at most one hint). Tick: what FSRS predicted."),
      c.cards.n ? h("p", { class: "muted cal-cards" }, `Flashcards, insights and templates: predicted ${pct(c.cards.predicted)}, passed ${pct(c.cards.actual)} over ${c.cards.n} review${c.cards.n === 1 ? "" : "s"}${c.cards.enough ? "." : " (too few to judge)."}`) : null,
      h(
        "div",
        { class: "cal-mult" },
        h("div", { class: "display cyan cal-x" }, `×${cal.mult.toFixed(2)}`),
        h("div", { style: { minWidth: 0 } }, h("div", { class: "label" }, "REMATCH INTERVAL MULTIPLIER"), h("p", { class: "muted cal-note" }, cal.note), h("div", { class: "label" }, `NEXT CHECK IN ${left} REMATCH${left === 1 ? "" : "ES"} · ${cal.checks.length} CHECK${cal.checks.length === 1 ? "" : "S"} SO FAR`)),
      ),
    );
  }
  /* ------------------------------------------------------------------ *
   * Held-out probes (roadmap #17; research A, "Measuring honestly"):   *
   * 12 recursion / DP / greedy items used nowhere else in the app      *
   * (site/data/probes.js, checked by tools/check_probes.py), retaken   *
   * every 4 weeks. Answers are never shown, so the next check still    *
   * measures skill rather than memory of the items.                    *
   * state.probes = [{day, set, picks: {itemId: option}, score:         *
   * {area: correct}, seconds}] — only runs of the current set count.   *
   * ------------------------------------------------------------------ */
  const PB = () => (window.OPT_DATA && OPT_DATA.probes) || null;
  const probeRuns = () => (PB() ? (S().probes || []).filter((r) => r && r.set === PB().set && r.score) : []);
  const probeTotal = (r) => Object.values(r.score).reduce((a, b) => a + b, 0);
  const areaSize = (area) => PB().items.filter((it) => it.area === area).length;
  /** {last, prev, runs, due, next: the day the next check opens, daysLeft} */
  function probeStatus() {
    const runs = probeRuns();
    const last = runs[runs.length - 1] || null;
    if (!last) return { last: null, prev: null, runs, due: true, next: null, daysLeft: 0 };
    const next = OPT.util.addDays(last.day, PB().everyDays);
    const daysLeft = Math.max(0, OPT.util.daysBetween(OPT.util.todayKey(), next));
    return { last, prev: runs[runs.length - 2] || null, runs, due: daysLeft === 0, next, daysLeft };
  }
  OPT.probes = { status: probeStatus }; // Plan's missions card nudges when a check is due
  const signed = (d) => (d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "±0");
  function probePanel() {
    const P = PB();
    if (!P) return h("div", { class: "card card--flat empty" }, "The held-out check isn't loaded.");
    const s = probeStatus();
    const n = P.items.length;
    const box = h(
      "div",
      { class: "card card--flat pb-card" },
      h("div", { class: "row row--between" }, h("div", { class: "label label--cyan" }, `HELD-OUT CHECK · ${n} ITEMS · EVERY ${Math.round(P.everyDays / 7)} WEEKS`), h("span", { class: "label" }, s.last ? `${s.runs.length} RUN${s.runs.length === 1 ? "" : "S"}` : "NO BASELINE YET")),
      h("p", { class: "cal-note" }, `${n} recursion, DP and greedy items that appear nowhere else in the app. Retaking them every ${Math.round(P.everyDays / 7)} weeks shows whether your training carries over to problems you haven't practised. The answers stay hidden, so the next check still measures skill, not memory of these ${n}.`),
    );
    if (s.last) {
      const cols = P.areas.map((a) => a.short || a.name);
      box.appendChild(
        h(
          "div",
          { style: { overflowX: "auto" } },
          h(
            "table",
            { class: "table pb-table" },
            h("thead", null, h("tr", null, ["DATE", ...cols, "TOTAL"].map((x) => h("th", null, x)))),
            h(
              "tbody",
              null,
              s.runs.slice(-6).map((r, i, a) => {
                const before = i > 0 ? a[i - 1] : s.runs[s.runs.length - a.length - 1];
                return h(
                  "tr",
                  { class: i === a.length - 1 ? "is-last" : "" },
                  h("td", null, r.day),
                  P.areas.map((ar) => h("td", null, `${r.score[ar.id] || 0}/${areaSize(ar.id)}`)),
                  h("td", null, h("b", null, `${probeTotal(r)}/${n}`), before ? h("span", { class: "pb-delta" }, ` ${signed(probeTotal(r) - probeTotal(before))}`) : null),
                );
              }),
            ),
          ),
        ),
      );
    }
    box.appendChild(
      h(
        "div",
        { class: "row row--between pb-foot" },
        h("div", { class: "label" }, s.last ? (s.due ? "DUE NOW" : `NEXT CHECK OPENS ${s.next} · IN ${s.daysLeft} DAY${s.daysLeft === 1 ? "" : "S"}`) : `TAKES ABOUT ${Math.round(n * 0.8)} MINUTES`),
        s.due
          ? h(
              "button",
              {
                class: "btn btn--sm",
                onclick: () => {
                  OPT.sfx.play("click");
                  OPT.go("probe");
                },
              },
              s.last ? "TAKE THE CHECK" : "TAKE THE BASELINE",
            )
          : null,
      ),
    );
    return box;
  }

  /* ------------------------------------------------------------------ *
   * Mock Room (roadmap #16; views/mock.js): interviews done against the *
   * 5 the research suggests before real ones, the last interview's four *
   * axes (you vs Claude), a small per-axis trend and the calibration    *
   * gap (your score − Claude's).                                        *
   * ------------------------------------------------------------------ */
  function mockPanel() {
    const MK = OPT.mock;
    if (!MK) return h("div", { class: "card card--flat empty" }, "The Mock Room isn't loaded.");
    const s = MK.summary();
    const u = MK.unlock();
    const d = MK.due();
    const G = s.goal;
    const left = d.next ? Math.max(0, OPT.util.daysBetween(OPT.util.todayKey(), d.next)) : 0;
    const status = !u.ok ? `UNLOCKS AT ${u.need} SEASON 2 BRIEFINGS · ${u.watched}/${u.need}` : d.due ? (s.done ? "NEXT ONE DUE" : "READY") : `NEXT IN ${left} DAY${left === 1 ? "" : "S"}`;
    const open = h(
      "button",
      {
        class: "btn btn--sm btn--dark",
        onclick: () => {
          OPT.sfx.play("click");
          OPT.go("mock");
        },
      },
      "OPEN THE MOCK ROOM",
    );
    const box = h("div", { class: "card card--flat mk-career" }, h("div", { class: "row row--between" }, h("div", { class: "label label--cyan" }, "MOCK ROOM · THINK-ALOUD INTERVIEWS"), h("span", { class: `label${d.due ? " label--mint" : ""}` }, status)));
    if (!s.done) {
      box.append(
        h("p", { class: "cal-note" }, u.ok ? `No interviews yet: 45 minutes on one hidden-pattern problem, thinking aloud, with Claude as the interviewer, then a 4-axis score from you and from Claude. The research suggests at least ${G} before real interviews, one every 1–2 weeks.` : `It opens at about 60% of Season 2: ${u.watched} of ${u.need} briefings so far. A nudge, not a lock: the Mock Room has an OPEN ANYWAY.`),
        h("div", { class: "row pb-foot" }, open),
      );
      return box;
    }
    const last = s.last;
    const p = OPT.ranked && OPT.ranked.problem(last.pid);
    const o = MK.OUTCOMES.find((x) => x.id === last.outcome) || { label: String(last.outcome || "").toUpperCase() };
    const trendRow = (ax) =>
      h(
        "div",
        { class: "mk-trend-row" },
        h("span", { class: "mk-trend-name" }, ax.name),
        h(
          "span",
          { class: "mk-spark", role: "img", "aria-label": `${ax.name}: ${s.trend[ax.id].map((t) => t.v || "—").join(", ")} (oldest first)` },
          s.trend[ax.id].map((t) => h("i", { class: t.claude ? "is-claude" : null, style: { height: `${t.v ? t.v * 25 : 6}%` }, title: t.v ? `${t.v} · ${t.claude ? "Claude" : "you"}` : "not scored" })),
        ),
      );
    box.append(
      h(
        "div",
        { class: "grid mk-c-grid" },
        h(
          "div",
          { class: "mk-c-done" },
          h("div", { class: "display mk-c-big" }, String(s.done), h("span", { class: "dim" }, ` / ${G}`)),
          h("span", { class: "calib-pips", role: "img", "aria-label": `${Math.min(s.done, G)} of ${G} interviews` }, Array.from({ length: G }, (_, i) => h("span", { class: i < s.done ? "ok" : null }))),
          h("div", { class: "label mt-s" }, `INTERVIEWS · ${G} BEFORE REAL ONES`),
        ),
        h("div", { style: { minWidth: 0 } }, h("div", { class: "label" }, `LAST · ${OPT.ranked ? OPT.ranked.dayWord(last.day).toUpperCase() : last.day} · #${last.pid} ${p ? p.title.toUpperCase() : ""} · ${o.label}`), MK.gapTable(last.self, last.claude, { note: false })),
        h("div", { style: { minWidth: 0 } }, h("div", { class: "label" }, `TREND · LAST ${s.trend.comm.length}`), h("div", { class: "mk-trend" }, MK.AXES.map(trendRow)), h("p", { class: "dim mk-note" }, "Bars: Claude's score where you entered it (cyan), else yours.")),
      ),
      h("p", { class: "cal-note" }, s.gapN ? MK.gapSentence(s.meanGap, s.gapN) : "No Claude scores yet: paste the SCORES line from SCORE ME in the debrief to see your calibration."),
      h("div", { class: "row pb-foot" }, h("a", { class: "label label--cyan link-tap", href: `#/mock?id=${encodeURIComponent(last.id)}` }, "LAST INTERVIEW →"), open),
    );
    return box;
  }

  /** the numbers behind both panels as Markdown, for the 6-week revisit */
  function calibrationReport() {
    const R = OPT.mastery.RULES;
    const out = [`# OPTIMAL// mastery + calibration · ${OPT.util.todayKey()}`, "", `Thresholds are conventions (research B §2.3.2): revisit after ${R.REVISIT_WEEKS} weeks of data.`, "", "## Mastery", "", "| Topic | Rating / bar | Results | Form (first attempts) | Delayed passes | Recall | Status | Interview-ready |", "|---|---|---|---|---|---|---|---|"];
    OPT.TOPICS.forEach((t) => {
      const m = OPT.mastery(t.id);
      out.push(`| ${t.name} | ${m.rating} / ${m.bar} | ${m.m1.results} | ${m.m2.ema == null ? "—" : m.m2.ema.toFixed(2)} (${m.m2.n}) | ${m.m3.passes} | ${pct(m.m3.recall)} | ${m.status} | ${m.ready.ok ? "yes" : "no"} |`);
    });
    const table = (title, c) => ["", `## ${title}`, "", c.note, "", "| Band | n | Predicted | Actual | Gap |", "|---|---|---|---|---|", ...c.buckets.map((b, i, a) => `| ${bandLabel(b, i, a.length)} | ${b.n} | ${pct(b.predicted)} | ${pct(b.actual)} | ${b.pts == null ? "—" : `${b.pts >= 0 ? "+" : "−"}${Math.abs(b.pts)}`} |`)];
    const rk = OPT.calib.ranked();
    const mem = OPT.calib.memory();
    out.push(...table("Ranked: Elo's predicted win chance vs your score (rated matches)", rk), ...table("Memory: FSRS's predicted recall vs your pass rate (rematch reviews)", mem), "", `Rematch interval multiplier ×${mem.cal.mult.toFixed(2)}: ${mem.cal.note}`);
    if (mem.cards.n) out.push(`Other cards: predicted ${pct(mem.cards.predicted)}, passed ${pct(mem.cards.actual)} over ${mem.cards.n} reviews.`);
    return out.join("\n") + "\n";
  }

  OPT.register("career", {
    title: "Career",
    render(root, params) {
      const st = S();
      const overall = OPT.player.overall();
      const info = OPT.elo.tierOf(overall);
      const lv = OPT.player.levelInfo();
      const matches = st.matches;
      const wins = matches.filter((m) => m.score >= 0.85);
      const avgTime = matches.length ? matches.reduce((s, m) => s + m.seconds, 0) / matches.length : 0;
      const hintRate = matches.length ? matches.reduce((s, m) => s + m.hints, 0) / matches.length : 0;
      let cpTotal = 0;
      let cpRight = 0;
      Object.values(st.episodes).forEach((e) =>
        Object.values(e.checkpoints || {}).forEach((c) => {
          if (c.answered) {
            cpTotal++;
            if (c.correct) cpRight++;
          }
        }),
      );

      /* header */
      root.appendChild(
        h(
          "div",
          { class: "career-head" },
          OPT.ui.emblem(overall, 150),
          h(
            "div",
            { class: "stack", style: { gap: "6px" } },
            h("div", { class: "label label--red" }, "CAREER"),
            h("div", { class: "h1" }, st.profile.callsign),
            h("div", { class: "row" }, h("span", { class: "rank-name", style: { fontSize: "36px", color: info.tier.color } }, info.label), h("span", { class: "display", style: { fontSize: "36px" } }, String(overall))),
            h("div", { class: "row" }, h("span", { class: "chip chip--amber" }, `LV ${lv.level}`), h("span", { class: "chip" }, `${OPT.util.fmtInt(st.xp)} XP`), h("span", { class: "chip chip--amber" }, `STREAK ${OPT.player.streak()} · BEST ${st.streak.best}`)),
          ),
        ),
      );
      root.appendChild(
        h(
          "div",
          { class: "grid grid-4 mt-l stagger" },
          [
            [String(matches.length), "Ranked matches"],
            // score ≥ 0.85 only happens with 0 hints and no editorial → this IS the unaided solve rate (research A F14)
            [matches.length ? OPT.util.pct(wins.length / matches.length) : "—", "Unaided win rate"],
            [matches.length ? fmtClock(avgTime) : "—", "Avg match time"],
            [cpTotal ? OPT.util.pct(cpRight / cpTotal) : "—", "Checkpoint accuracy"],
          ].map(([v, l]) => h("div", { class: "card card--flat stat" }, h("div", { class: "stat-v" }, v), h("div", { class: "stat-l" }, l))),
        ),
      );

      /* rating curve + hexagon */
      root.appendChild(OPT.ui.section("01", "RATING"));
      const series = st.ratingHistory.map((r, i) => ({ x: i, y: r.overall }));
      root.appendChild(
        h(
          "div",
          { class: "grid grid-2" },
          h("div", { class: "card card--flat" }, h("div", { class: "label" }, "OVERALL RATING OVER TIME"), OPT.ui.lineChart(series, 640, 220)),
          h("div", { class: "card card--flat" }, OPT.ui.radar(OPT.TOPICS.map((t) => ({ label: t.short, value: OPT.player.rating(t.id), color: t.color })), 320)),
        ),
      );
      root.appendChild(
        h(
          "div",
          { class: "grid grid-3 mt" },
          OPT.TOPICS.map((t) => {
            const r = OPT.player.rating(t.id);
            const tm = matches.filter((m) => m.topic === t.id);
            const tw = tm.filter((m) => m.score >= 0.85).length;
            return h("div", { class: "card card--flat row", style: { flexWrap: "nowrap" } }, OPT.ui.emblem(r, 52), h("div", { style: { flex: 1 } }, h("div", { class: "label", style: { color: t.color } }, t.name.toUpperCase()), h("div", null, h("b", null, String(r)), h("span", { class: "muted" }, ` · ${OPT.elo.tierOf(r).label}`)), h("div", { class: "muted", style: { fontSize: "13px" } }, `${tm.length} matches · ${tw} wins`)));
          }),
        ),
      );

      /* pattern-ID accuracy — the discrimination skill interleaving trains (ranked MATCH step, research B §2.3.3) */
      const ps = OPT.ranked && OPT.ranked.patternStats ? OPT.ranked.patternStats(40) : null;
      if (ps) {
        const famRows = Object.entries(ps.fams)
          .sort((a, b) => b[1].made - a[1].made)
          .slice(0, 6)
          .map(([id, f]) =>
            h(
              "div",
              { class: "pat-row" },
              h("span", { class: "pat-name" }, OPT.ranked.famName(id)),
              h("div", { class: "bar" }, h("i", { style: { width: `${Math.round((f.right / f.made) * 100)}%`, "--c": "var(--cyan)" } })),
              h("span", { class: "label" }, `${f.right}/${f.made}`),
            ),
          );
        const top = ps.confused[0];
        root.appendChild(
          h(
            "div",
            { class: "card card--flat mt" },
            h("div", { class: "row row--between" }, h("div", { class: "label label--cyan" }, "PATTERN CALLS · NAMED BEFORE HINT 1"), ps.made ? h("span", { class: "label" }, `LAST ${ps.made} MATCHES`) : null),
            ps.made
              ? h(
                  "div",
                  { class: "grid grid-2 mt-s" },
                  h("div", null, h("div", { class: "display", style: { fontSize: "56px", lineHeight: 1 } }, `${ps.pct}%`), h("p", { class: "muted", style: { margin: "6px 0 0" } }, `${ps.right} of ${ps.made} called right.`), top ? h("p", { class: "muted", style: { margin: "6px 0 0" } }, `Most often you said ${OPT.ranked.famName(top[0])} when it was ${OPT.ranked.famName(top[1])} (${top[2]}×).`) : null),
                  h("div", { class: "stack", style: { gap: "8px" } }, famRows),
                )
              : h("p", { class: "muted", style: { margin: "8px 0 0" } }, "After a briefing's first 3 labelled problems, ranked matches hide the topic and pattern and you name the pattern before your first hint. Your hit rate shows up here: picking the technique is the part interviews actually test."),
          ),
        );
      }

      /* mastery gate (roadmap #12) */
      const msHead = OPT.ui.section("02", "MASTERY", h("span", { class: "chip chip--amber", title: "Research B §2.3.2: revisit the thresholds after 6 weeks of real data" }, "THRESHOLDS ARE CONVENTIONS"));
      msHead.classList.add("ms-anchor");
      root.appendChild(msHead);
      root.appendChild(masteryPanel());

      /* calibration: are the predictions honest? */
      root.appendChild(
        OPT.ui.section(
          "03",
          "CALIBRATION",
          h(
            "button",
            {
              class: "btn btn--sm btn--dark",
              onclick: async () => {
                OPT.sfx.play("click");
                await OPT.ui.copyText(calibrationReport(), "CALIBRATION (MARKDOWN)", "Mastery table + both calibration tables, for the 6-week revisit.");
              },
            },
            "COPY NUMBERS",
          ),
        ),
      );
      root.appendChild(h("div", { class: "grid grid-2 cal-grid" }, rankedCard(OPT.calib.ranked()), memoryCard(OPT.calib.memory())));

      /* held-out probes (roadmap #17): does the training carry over to items you never practised? */
      root.appendChild(OPT.ui.section("04", "4-WEEK CHECK"));
      root.appendChild(probePanel());

      /* mock interviews (roadmap #16): several, with feedback, because one interview says little */
      root.appendChild(OPT.ui.section("05", "MOCK ROOM"));
      root.appendChild(mockPanel());

      /* heatmap */
      root.appendChild(OPT.ui.section("06", "ACTIVITY"));
      // 16 week-columns, Sunday on top, ending with today (no future cells)
      const today = OPT.util.todayKey();
      const start = OPT.util.addDays(today, -new Date().getDay() - 7 * 15);
      const cells = OPT.util.daysBetween(start, today) + 1;
      const grid = h("div", { class: "heatmap" });
      let maxXp = 1;
      for (let i = 0; i < cells; i++) {
        const k = OPT.util.addDays(start, i);
        if (st.activity[k] && st.activity[k].xp) maxXp = Math.max(maxXp, st.activity[k].xp);
      }
      for (let i = 0; i < cells; i++) {
        const k = OPT.util.addDays(start, i);
        const xp = (st.activity[k] && st.activity[k].xp) || 0;
        const lvl = xp === 0 ? 0 : xp < maxXp * 0.25 ? 1 : xp < maxXp * 0.5 ? 2 : xp < maxXp * 0.75 ? 3 : 4;
        grid.appendChild(h("span", { class: `hm l${lvl} ${k === today ? "today" : ""}`, title: `${k}: ${xp} XP` }));
      }
      root.appendChild(h("div", { class: "card card--flat", style: { overflowX: "auto" } }, grid, h("div", { class: "row mt-s muted", style: { fontSize: "13px" } }, "Less ", [0, 1, 2, 3, 4].map((l) => h("span", { class: `hm l${l}` })), " More")));

      /* playbook */
      root.appendChild(
        OPT.ui.section(
          "07",
          "YOUR PLAYBOOK",
          h(
            "button",
            {
              class: "btn btn--sm btn--dark",
              onclick: async () => {
                const md = Object.entries(S().notes)
                  .map(([pid, n]) => {
                    const p = OPT.ranked.problem(Number(pid));
                    return `## #${pid} ${p ? p.title : ""}\n_${n.pattern || ""}_\n\n${n.text}\n`;
                  })
                  .join("\n");
                await OPT.ui.copyText(`# OPTIMAL// Playbook\n\n${md}`, "PLAYBOOK (MARKDOWN)");
              },
            },
            "COPY AS MARKDOWN",
          ),
        ),
      );
      const notes = Object.entries(st.notes).sort((a, b) => b[1].t - a[1].t);
      if (!notes.length) root.appendChild(h("div", { class: "card card--flat empty" }, "After each ranked match, write a 3-line pattern note (signal → pattern → key step). They collect here."));
      else
        root.appendChild(
          h(
            "div",
            { class: "grid grid-2" },
            notes.map(([pid, n]) => {
              const p = OPT.ranked.problem(Number(pid));
              return h("div", { class: "card card--flat" }, h("div", { class: "row row--between" }, h("span", { class: "h3" }, `#${pid} ${p ? p.title : ""}`), h("span", { class: "chip", style: { "--c": OPT.topic(n.topic || "foundations").color } }, n.pattern || "")), h("pre", { class: "code mt-s", style: { whiteSpace: "pre-wrap" } }, n.text));
            }),
          ),
        );

      /* achievements */
      root.appendChild(OPT.ui.section("08", "ACHIEVEMENTS"));
      const known = new Set(ACH.map((a) => a[0]));
      // the core list always shows (locked ones as "?"); the rest appear once unlocked, oldest first
      const extra = Object.keys(st.achievements)
        .filter((k) => !known.has(k))
        .sort((a, b) => st.achievements[a] - st.achievements[b])
        .map((k) => MORE_BY_ID[k] || [k, k.replace(/[-_]/g, " ").toUpperCase(), "Unlocked elsewhere on the site.", ""]);
      root.appendChild(
        h(
          "div",
          { class: "grid grid-4" },
          [...ACH, ...extra].map(([id, title, desc, where]) => {
            const got = st.achievements[id];
            return h("div", { class: `card card--flat ach ${got ? "got" : ""}` }, h("div", { class: "ach-icon" }, got ? "★" : "?"), h("div", { class: "h3", style: { fontSize: "18px" } }, title), h("div", { class: "muted", style: { fontSize: "13px" } }, desc), got ? h("div", { class: "label label--amber mt-s" }, `${where ? `${where} · ` : ""}${new Date(got).toLocaleDateString()}`) : null);
          }),
        ),
      );

      /* history */
      root.appendChild(OPT.ui.section("09", "MATCH HISTORY"));
      if (!matches.length) root.appendChild(h("div", { class: "card card--flat empty" }, "No matches yet."));
      else
        root.appendChild(
          h(
            "div",
            { class: "card card--flat", style: { overflowX: "auto" } },
            h(
              "table",
              { class: "table" },
              h("thead", null, h("tr", null, ["DATE", "PROBLEM", "WIN %", "RESULT", "HINTS", "TIME", "Δ"].map((x) => h("th", null, x)))),
              h(
                "tbody",
                null,
                matches
                  .slice()
                  .reverse()
                  .map((m) => {
                    const p = OPT.ranked.problem(m.pid);
                    return h(
                      "tr",
                      null,
                      h("td", { class: "muted" }, new Date(m.t).toLocaleDateString()),
                      h("td", null, `#${m.pid} ${p ? p.title : ""}`),
                      h("td", null, m.expected ? `${Math.round(m.expected * 100)}%` : "—"),
                      h("td", null, ((OPT.ranked.OUTCOMES || []).find((o) => o.id === m.outcome) || {}).label || m.outcome),
                      h("td", null, String(m.hints)),
                      h("td", null, fmtClock(m.seconds)),
                      OPT.ranked.deltaCell(m),
                    );
                  }),
              ),
            ),
          ),
        );

      // #/career?focus=mastery (the Plan / lobby gate links here): bring the MASTERY heading under the top bar, after the
      // router's scroll-to-top. The view is still sliding in (14 px, css viewIn), so aim at where the heading will REST:
      // its measured position minus the view's current translateY.
      if (params && params.focus === "mastery") {
        const t = setTimeout(() => {
          if (!msHead.isConnected) return;
          let ty = 0;
          try {
            const tf = getComputedStyle(root).transform;
            if (tf && tf !== "none") ty = new DOMMatrixReadOnly(tf).m42;
          } catch (e) {}
          const margin = parseFloat(getComputedStyle(msHead).scrollMarginTop) || 0;
          window.scrollTo({ top: Math.max(0, msHead.getBoundingClientRect().top + window.scrollY - ty - margin), behavior: "smooth" });
        }, 60);
        return () => clearTimeout(t);
      }
    },
  });

  /* ---------------- #/probe — taking the held-out check: one item at a time, nothing marked on screen ---------------- */
  OPT.register("probe", {
    title: "4-Week Check",
    render(root) {
      const P = PB();
      const st0 = probeStatus();
      const back = () => OPT.go("career");
      root.appendChild(h("div", { class: "stagger" }, h("div", { class: "label label--red" }, "HELD-OUT CHECK // MEASURE, DON'T PRACTISE"), h("div", { class: "h1" }, "4-WEEK CHECK")));
      if (!P || !st0.due) {
        root.appendChild(
          h(
            "div",
            { class: "card card--flat empty mt" },
            h("div", { class: "h2" }, P ? "NOT DUE YET" : "NOT LOADED"),
            h("p", null, P ? `The next check opens ${st0.next}, in ${st0.daysLeft} day${st0.daysLeft === 1 ? "" : "s"}. Spacing the checks is what makes the trend honest.` : "The held-out items didn't load."),
            h("button", { class: "btn btn--sm", onclick: back }, "BACK TO CAREER"),
          ),
        );
        return;
      }
      const items = P.items;
      const rnd = OPT.util.rng((st0.runs.length + 1) * 7919 + 17);
      // options are shuffled per run so positions can't be remembered; picks keep the ORIGINAL option index
      const orders = items.map((it) => OPT.util.shuffle(it.options.map((_, i) => i), rnd));
      const picks = {};
      let startedAt = 0;
      let onKey = null;
      const stage = h("div", { class: "mt-l" });
      root.appendChild(stage);
      const keyHandler = (e) => onKey && onKey(e);
      document.addEventListener("keydown", keyHandler);

      const counts = P.areas.map((a) => `${areaSize(a.id)} ${a.word || a.name}`).join(", ");
      stage.appendChild(
        h(
          "div",
          { class: "card pb-intro" },
          h("div", { class: "label label--cyan" }, st0.last ? `RUN ${st0.runs.length + 1} · LAST ONE ${st0.last.day}` : "YOUR BASELINE"),
          h("p", { class: "lead pb-lead" }, `${items.length} items: ${counts}. No hints and no clock — about ${Math.round(items.length * 0.8)} minutes. Answer on your own: no editor, no search.`),
          h("p", { class: "muted" }, "Nothing is marked as you go, and the answers stay hidden afterwards. These items are kept out of every other part of the app, so each check measures what carries over from your training — not what you remember of these questions."),
          h(
            "div",
            { class: "row mt" },
            h(
              "button",
              {
                class: "btn btn--lg",
                onclick: () => {
                  OPT.sfx.play("click");
                  startedAt = Date.now();
                  show(0);
                },
              },
              "START",
            ),
            h("button", { class: "btn btn--ghost btn--lg", onclick: back }, "NOT NOW"),
          ),
        ),
      );

      function show(i) {
        const it = items[i];
        const area = P.areas.find((a) => a.id === it.area);
        let sel = null;
        const lock = h("button", { class: "btn btn--lg", disabled: true, onclick: () => commit() }, i === items.length - 1 ? "LOCK IN · FINISH" : "LOCK IN →");
        const opts = orders[i].map((oi, j) =>
          h(
            "button",
            { class: `option${it.codeOptions ? " pb-code-opt" : ""}`, onclick: () => choose(j), onmouseenter: () => OPT.sfx.play("hover") },
            h("span", { class: "key" }, "ABCD"[j]),
            it.codeOptions ? h("pre", { class: "pb-opt-code", html: OPT.util.highlightPy(it.options[oi].t) }) : h("span", { html: OPT.ui.inlineCode(it.options[oi].t) }),
          ),
        );
        function choose(j) {
          sel = j;
          opts.forEach((b, x) => b.classList.toggle("selected", x === j));
          lock.disabled = false;
          OPT.sfx.play("select");
        }
        function commit() {
          if (sel == null) return;
          picks[it.id] = orders[i][sel];
          OPT.sfx.play("lock");
          if (i + 1 < items.length) show(i + 1);
          else finish();
        }
        onKey = (e) => {
          const n = Number(e.key);
          if (n >= 1 && n <= opts.length) choose(n - 1);
          else if (e.key === "Enter" && sel != null) commit();
        };
        const two = !it.codeOptions && it.options.every((o) => o.t.length <= 46);
        stage.replaceChildren(
          h(
            "div",
            { class: "card pb-q" },
            h("div", { class: "row row--between" }, h("div", { class: "label label--cyan" }, `${i + 1} / ${items.length} · ${area.name}`), h("div", { class: "bar pb-prog", role: "img", "aria-label": `${i} of ${items.length} answered` }, h("i", { style: { width: `${(i / items.length) * 100}%` } }))),
            h("div", { class: "pb-prompt", html: OPT.ui.inlineCode(it.prompt) }),
            it.code ? (it.plain ? h("pre", { class: "code pb-plain" }, it.code) : OPT.ui.code(it.code)) : null,
            h("div", { class: `options ${two ? "options--2" : ""}` }, opts),
            h("div", { class: "row row--between pb-foot" }, h("span", { class: "dim pb-keys" }, "1–4 to choose · Enter to lock in"), lock),
          ),
        );
      }

      function finish() {
        onKey = null;
        const score = {};
        P.areas.forEach((a) => (score[a.id] = 0));
        items.forEach((it) => {
          if (picks[it.id] === it.answer) score[it.area]++;
        });
        const run = { day: OPT.util.todayKey(), set: P.set, picks: Object.assign({}, picks), score, seconds: Math.round((Date.now() - startedAt) / 1000) };
        const prev = st0.last;
        OPT.store.update((s) => {
          s.probes = (Array.isArray(s.probes) ? s.probes : []).concat([run]);
        });
        OPT.player.addXP(40, "probe");
        const total = probeTotal(run);
        stage.replaceChildren(
          h(
            "div",
            { class: "card pb-done" },
            h("div", { class: "label label--mint" }, prev ? "CHECK SAVED" : "BASELINE SAVED"),
            h("div", { class: "display pb-total" }, `${total}/${items.length}`),
            h("div", { class: "label" }, prev ? `LAST TIME ${probeTotal(prev)}/${items.length} · ${signed(total - probeTotal(prev))}` : "THE NUMBER TO BEAT IN 4 WEEKS"),
            h(
              "div",
              { class: "pb-areas" },
              P.areas.map((a) =>
                h(
                  "div",
                  { class: "pb-area" },
                  h("div", { class: "label" }, a.name),
                  h("div", { class: "bar bar--thick" }, h("i", { style: { width: `${(score[a.id] / areaSize(a.id)) * 100}%` } })),
                  h("b", null, `${score[a.id]}/${areaSize(a.id)}${prev ? ` (${signed(score[a.id] - (prev.score[a.id] || 0))})` : ""}`),
                ),
              ),
            ),
            h("p", { class: "muted pb-note" }, `The answers stay hidden — that keeps the next check honest. It opens ${OPT.util.addDays(run.day, P.everyDays)}; your results live in Career.`),
            h("button", { class: "btn", onclick: back }, "BACK TO CAREER"),
          ),
        );
      }
      return () => document.removeEventListener("keydown", keyHandler);
    },
  });
})();
