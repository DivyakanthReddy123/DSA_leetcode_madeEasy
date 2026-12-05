/* CAREER — stats, rating curve, hexagon, mastery gate, calibration, heatmap, playbook (pattern notes), achievements, history. */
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
    ["ten-cards", "TOTAL RECALL", "Ten flashcards in one sitting."],
    ["season1", "SEASON 01 COMPLETE", "All five briefings cleared."],
  ];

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
      h("p", { class: "dim cal-legend" }, "Bands of predicted win chance. Bar: your average score there (clean win 1 · win .85 · hint caps .75 / .55 / .35 · studied .15 · forfeit 0). Tick: what Elo predicted. Amber: more than 10 points apart. A band needs 5 matches before it counts."),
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

      /* heatmap */
      root.appendChild(OPT.ui.section("04", "ACTIVITY"));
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
          "05",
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
      root.appendChild(OPT.ui.section("06", "ACHIEVEMENTS"));
      const known = new Set(ACH.map((a) => a[0]));
      const extra = Object.keys(st.achievements).filter((k) => !known.has(k)).map((k) => [k, k.replace(/[-_]/g, " ").toUpperCase(), "Unlocked in Drills / Range"]);
      root.appendChild(
        h(
          "div",
          { class: "grid grid-4" },
          [...ACH, ...extra].map(([id, title, desc]) => {
            const got = st.achievements[id];
            return h("div", { class: `card card--flat ach ${got ? "got" : ""}` }, h("div", { class: "ach-icon" }, got ? "★" : "?"), h("div", { class: "h3", style: { fontSize: "18px" } }, title), h("div", { class: "muted", style: { fontSize: "13px" } }, desc), got ? h("div", { class: "label label--amber mt-s" }, new Date(got).toLocaleDateString()) : null);
          }),
        ),
      );

      /* history */
      root.appendChild(OPT.ui.section("07", "MATCH HISTORY"));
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
})();
