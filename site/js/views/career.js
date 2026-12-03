/* CAREER — stats, rating curve, hexagon, heatmap, playbook (pattern notes), achievements, history. */
(function () {
  "use strict";
  const { h, fmtClock } = OPT.util;
  const S = () => OPT.store.state;

  const ACH = [
    ["first-win", "FIRST BLOOD", "Your first ranked win."],
    ["hat-trick", "HAT TRICK", "Three ranked wins in a row."],
    ["giant-slayer", "GIANT SLAYER", "Won a match you had under 60% to win."],
    ["speedrun", "SPEEDRUN", "Clean win in under 15 minutes."],
    ["ten-wins", "DOUBLE DIGITS", "Ten ranked wins."],
    ["ten-cards", "TOTAL RECALL", "Ten flashcards in one sitting."],
    ["season1", "SEASON 01 COMPLETE", "All five briefings cleared."],
  ];

  OPT.register("career", {
    title: "Career",
    render(root) {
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

      /* heatmap */
      root.appendChild(OPT.ui.section("02", "ACTIVITY"));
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
          "03",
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
      root.appendChild(OPT.ui.section("04", "ACHIEVEMENTS"));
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
      root.appendChild(OPT.ui.section("05", "MATCH HISTORY"));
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
    },
  });
})();
