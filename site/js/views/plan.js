/* PLAN — the research-backed routine, daily missions, weekly rhythm, 12-week roadmap, and "why it works". */
(function () {
  "use strict";
  const { h } = OPT.util;
  const S = () => OPT.store.state;

  /* ------------------------------------------------------------------ *
   * Mission engine (shared with the lobby)                              *
   * ------------------------------------------------------------------ */
  const EP_ORDER_FN = () => OPT.episodeIds();
  const plan = (OPT.plan = {});

  /** Next unwatched episode, starting from the calibrated start point (so you don't redo basics), then earlier ones. */
  plan.nextEpisode = function () {
    const eps = S().episodes;
    const start = Math.max(0, EP_ORDER_FN().indexOf(S().profile.startEpisode || "ep01"));
    const order = EP_ORDER_FN().slice(start).concat(EP_ORDER_FN().slice(0, start));
    return order.find((id) => !(eps[id] && eps[id].watched)) || null;
  };
  plan.budget = () => {
    const m = S().profile.dailyMinutes;
    return OPT_DATA.routine.budgets[m] ? m : 75;
  };
  /** Today's missions with live completion state. */
  plan.missionsToday = function () {
    const R = OPT_DATA.routine;
    const today = OPT.player.today();
    const dueAtStart = OPT.srs.due().length;
    const list = [];
    for (const [key, count] of R.budgets[plan.budget()]) {
      const def = R.missions[key];
      let target = def.rule.n * count;
      let have = today[def.rule.kind] || 0;
      let title = def.title;
      let view = def.view;
      let params = def.params;
      if (key === "ranked") title = `Ranked matches × ${target}`;
      if (key === "learn") {
        const nx = plan.nextEpisode();
        const tk = OPT.util.todayKey();
        const cleared = EP_ORDER_FN().find((id) => {
          const e = S().episodes[id];
          return e && e.completedAt && OPT.util.todayKey(new Date(e.completedAt)) === tk;
        });
        if (cleared && have >= target) {
          // done for today: name the briefing that was cleared, not tomorrow's
          const ep = OPT_DATA.episodes && OPT_DATA.episodes[cleared];
          title = `Briefing cleared: ${ep ? ep.code + " — " + ep.title : cleared}`;
          params = { ep: cleared };
        } else if (!nx) {
          // season finished → swap for a Range session
          const r = R.missions.range;
          title = r.title;
          view = r.view;
          target = r.rule.n;
          have = today.range || 0;
        } else {
          const ep = OPT_DATA.episodes && OPT_DATA.episodes[nx];
          title = `Briefing: ${ep ? ep.code + " — " + ep.title : nx}`;
          params = { ep: nx };
        }
      }
      let done = have >= target;
      if (key === "warmup" && def.rule.orEmptyQueue && dueAtStart === 0 && !done) {
        done = true;
        have = target = 1;
        title = "Warm-up: review queue (nothing due — nice)";
      }
      list.push({ key, title, minutes: def.minutes * (key === "ranked" ? count : 1), why: def.why, view, params, have: Math.min(have, target), target, done });
    }
    return list;
  };
  plan.progress = function () {
    const m = plan.missionsToday();
    return { done: m.filter((x) => x.done).length, total: m.length, list: m };
  };
  /** Celebrate once per day when every mission is complete. */
  OPT.bus.on("activity", () => {
    const p = plan.progress();
    const key = OPT.util.todayKey();
    if (p.total && p.done === p.total && !(S().missions[key] && S().missions[key].allDone)) {
      OPT.store.update((s) => {
        s.missions[key] = Object.assign(s.missions[key] || {}, { allDone: true });
      });
      OPT.player.addXP(100, "daily missions");
      OPT.ui.toast("DAILY MISSIONS COMPLETE · +100 XP", "mint", 3600, "Same time tomorrow. That's how habits form.");
      OPT.sfx.play("rankup");
    }
  });

  /* ------------------------------------------------------------------ *
   * Streak: rest days + 48-hour repair (shared with the lobby)          *
   * ------------------------------------------------------------------ */
  const DAY = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const dayName = (k) => DAY[OPT.util.keyToDate(k).getDay()];
  const MAKEUP = "a ranked match or rematch, a drill round, a Range lab, a briefing or 5 reviews";
  /** "Streak at risk" banner: which day was missed, how many sessions in one day repair it, and by when. */
  plan.streakBanner = function (risk) {
    const by = risk.deadline === OPT.util.todayKey() ? "TONIGHT" : dayName(risk.deadline);
    return h(
      "div",
      { class: "streak-risk" },
      h(
        "div",
        { class: "row row--between", style: { gap: "10px", flexWrap: "nowrap" } },
        h(
          "div",
          { style: { minWidth: 0 } },
          h("div", { class: "label label--amber" }, `STREAK AT RISK · ${risk.saves} DAYS · REPAIR BY ${by}`),
          h("div", { style: { fontSize: "15px", marginTop: "2px" } }, `Missed ${risk.missed.map(dayName).join(" + ")}. ${risk.need} sessions in one day repair it — one for that day, ${risk.missed.length > 1 ? "one make-up per missed day" : "one as the make-up"} (${MAKEUP}). Today: ${Math.min(risk.have, risk.need)}/${risk.need}.`),
        ),
        h("button", { class: "btn btn--sm btn--amber", onclick: () => OPT.go("ranked") }, "MAKE UP"),
      ),
    );
  };
  function setRest(i) {
    const rest = OPT.player.restDays();
    let next;
    if (rest.includes(i)) next = rest.filter((d) => d !== i);
    else if (rest.length >= 2) {
      OPT.sfx.play("wrong");
      return OPT.ui.toast("TWO REST DAYS MAX", "amber", 2600, "Untick one first — a rest day every few days keeps the habit, more breaks it.");
    } else next = rest.concat([i]).sort();
    OPT.sfx.play("select");
    OPT.store.update((s) => (s.profile.restDays = next));
    OPT.player.touchStreak();
    OPT.go("plan");
  }
  plan.streakCard = function () {
    const info = OPT.player.streakInfo();
    const rest = OPT.player.restDays();
    return h(
      "div",
      { class: "card card--flat mt", id: "streak-card" },
      info.risk ? plan.streakBanner(info.risk) : null,
      h(
        "div",
        { class: "row row--between", style: { gap: "12px" } },
        h("div", { class: "row", style: { gap: "14px" } }, h("span", { class: "display amber", style: { fontSize: "48px", lineHeight: 1 } }, String(info.count)), h("div", null, h("div", { class: "label label--amber" }, "DAY STREAK"), h("div", { class: "label" }, `BEST ${info.best}`))),
        info.restToday ? h("span", { class: "chip chip--cyan" }, "REST DAY TODAY") : null,
      ),
      h("div", { class: "label mt" }, "REST DAYS · UP TO 2 A WEEK"),
      h(
        "div",
        { class: "seg rest-seg mt-s", role: "group", "aria-label": "Rest days" },
        DAY.map((d, i) => h("button", { class: rest.includes(i) ? "on" : "", "aria-pressed": rest.includes(i) ? "true" : "false", onclick: () => setRest(i) }, d)),
      ),
      h("p", { class: "muted", style: { margin: "10px 0 0", fontSize: "14px" } }, `Rest days never break your streak (training on one still counts). Missed a training day? Within 48 hours a make-up session repairs it: on one day, do one extra session on top of that day's own — ${MAKEUP}.`),
    );
  };

  /** A mission row (used by the lobby and the plan page). */
  plan.missionRow = function (m) {
    return h(
      "div",
      { class: "row", style: { gap: "14px", padding: "12px 0", borderBottom: "1px solid var(--line-faint)", flexWrap: "nowrap" } },
      h("span", { class: `check ${m.done ? "on" : ""}` }, m.done ? "✓" : ""),
      h(
        "div",
        { style: { flex: 1, minWidth: 0 } },
        h("div", { style: { fontWeight: 600, textDecoration: m.done ? "line-through" : "none", color: m.done ? "var(--muted)" : "var(--text)" } }, m.title),
        h("div", { class: "muted", style: { fontSize: "13px" } }, `${m.minutes} min · ${m.why}`),
      ),
      m.target > 1 ? h("span", { class: "label" }, `${m.have}/${m.target}`) : null,
      m.done
        ? null
        : h(
            "button",
            {
              class: "btn btn--sm",
              onclick: () => {
                OPT.sfx.play("click");
                OPT.go(m.view, m.params);
              },
            },
            "GO",
          ),
    );
  };

  /* ------------------------------------------------------------------ *
   * PLAN page                                                           *
   * ------------------------------------------------------------------ */
  OPT.register("plan", {
    title: "Plan",
    render(root) {
      const R = OPT_DATA.routine;
      const st = S();
      root.appendChild(
        h(
          "div",
          { class: "stagger" },
          h("div", { class: "label label--red" }, "TRAINING PLAN // BUILT FROM LEARNING SCIENCE"),
          h("div", { class: "h1" }, "YOUR ROUTINE"),
          h("p", { class: "lead" }, "Short daily sessions beat weekend marathons. Every mechanic below exists because a study says it works — scroll to the bottom for the receipts."),
        ),
      );

      /* today */
      const p = plan.progress();
      const budgetSeg = h(
        "div",
        { class: "seg" },
        [30, 45, 75, 120].map((m) =>
          h(
            "button",
            {
              class: plan.budget() === m ? "on" : "",
              onclick: () => {
                OPT.store.update((s) => (s.profile.dailyMinutes = m));
                OPT.go("plan");
              },
            },
            `${m} MIN`,
          ),
        ),
      );
      root.appendChild(OPT.ui.section("01", "TODAY'S MISSIONS", budgetSeg));
      const today = h("div", { class: "card card--accent" });
      today.appendChild(
        h(
          "div",
          { class: "row row--between" },
          h("div", { class: "label" }, `${p.done} / ${p.total} COMPLETE · ≈ ${p.list.reduce((s, m) => s + m.minutes, 0)} MIN`),
          h("div", { class: "bar", style: { width: "220px" } }, h("i", { style: { width: `${(p.done / p.total) * 100}%`, "--c": "var(--mint)" } })),
        ),
      );
      p.list.forEach((m) => today.appendChild(plan.missionRow(m)));
      today.appendChild(h("p", { class: "muted mt", style: { fontSize: "14px", marginBottom: 0 } }, "⚑ ", R.minimumViableDay));
      root.appendChild(today);
      root.appendChild(plan.streakCard());

      /* implementation intention */
      root.appendChild(OPT.ui.section("02", "LOCK IN WHEN & WHERE"));
      const when = h("input", { class: "input", placeholder: "e.g. after dinner, 8 pm", value: (st.profile.intention && st.profile.intention.when) || "" });
      const where = h("input", { class: "input", placeholder: "e.g. at my desk, phone in the other room", value: (st.profile.intention && st.profile.intention.where) || "" });
      root.appendChild(
        h(
          "div",
          { class: "card" },
          h("p", { class: "muted", style: { marginTop: 0 } }, "People who write a specific if-then plan follow through far more often than people who only set a goal. Fill in the blanks — it shows on your lobby every day."),
          h(
            "div",
            { class: "grid grid-2" },
            h("div", null, h("div", { class: "label" }, "WHEN"), when),
            h("div", null, h("div", { class: "label" }, "WHERE"), where),
          ),
          h(
            "div",
            { class: "row mt" },
            h(
              "button",
              {
                class: "btn btn--sm",
                onclick: () => {
                  OPT.store.update((s) => (s.profile.intention = { when: when.value.trim(), where: where.value.trim() }));
                  OPT.ui.toast("PLAN LOCKED IN", "mint", 2200, `When it's ${when.value || "time"}, ${where.value || "wherever you are"}: open OPTIMAL// and hit PLAY.`);
                  OPT.sfx.play("lock");
                },
              },
              "LOCK IT IN",
            ),
          ),
        ),
      );

      /* protocol */
      root.appendChild(OPT.ui.section("03", "THE MATCH PROTOCOL"));
      root.appendChild(
        h(
          "div",
          { class: "grid grid-3 stagger" },
          R.protocol.map((s, i) =>
            h(
              "div",
              { class: "card card--flat corner" },
              h("div", { class: "row row--between" }, h("span", { class: "pill-num" }, String(i + 1)), s.minutes ? h("span", { class: "label" }, `${s.minutes} MIN`) : null),
              h("div", { class: "h3 mt-s" }, s.step),
              h("p", { class: "muted", style: { marginBottom: 0 } }, s.text),
            ),
          ),
        ),
      );
      root.appendChild(
        h(
          "div",
          { class: "card card--amber mt" },
          h("div", { class: "label label--amber" }, "HINT LADDER — PRODUCTIVE STRUGGLE, NOT FLOUNDERING"),
          R.hintLadder.map((x) => h("div", { class: "row mt-s", style: { flexWrap: "nowrap" } }, h("span", { class: "chip chip--amber" }, `${x.at} MIN`), h("span", null, x.text))),
        ),
      );

      /* weekly */
      root.appendChild(OPT.ui.section("04", "WEEKLY RHYTHM"));
      root.appendChild(
        h(
          "div",
          { class: "grid grid-3" },
          R.weekly.map((w) => h("div", { class: "card card--flat" }, h("div", { class: "h3" }, w.day), h("p", { class: "muted", style: { marginBottom: 0 } }, w.plan))),
        ),
      );

      /* phases */
      root.appendChild(OPT.ui.section("05", "12-WEEK ROADMAP"));
      const watched = EP_ORDER_FN().filter((id) => st.episodes[id] && st.episodes[id].watched).length;
      const currentPhase = Math.min(4, Math.max(0, watched === 0 ? 0 : watched - 1 + (watched >= 5 ? 1 : 0)));
      root.appendChild(
        h(
          "div",
          { class: "stack" },
          R.phases.map((ph, i) =>
            h(
              "div",
              { class: `card ${i === currentPhase ? "card--accent" : "card--flat"}`, style: { opacity: i < currentPhase ? 0.6 : 1 } },
              h(
                "div",
                { class: "row row--between" },
                h("div", { class: "row" }, h("span", { class: "chip" + (i === currentPhase ? " chip--red chip--solid" : "") }, `WEEKS ${ph.weeks}`), h("span", { class: "h3" }, ph.title)),
                i === currentPhase ? h("span", { class: "label label--red pulse" }, "YOU ARE HERE") : i < currentPhase ? h("span", { class: "label label--mint" }, "CLEARED") : null,
              ),
              h("div", { class: "mt-s" }, ph.focus),
              h("div", { class: "muted", style: { fontSize: "14px" } }, "Exit criteria: ", ph.target),
            ),
          ),
        ),
      );

      /* principles */
      root.appendChild(OPT.ui.section("06", "WHY IT WORKS"));
      root.appendChild(
        h(
          "div",
          { class: "grid grid-2" },
          R.principles.map((pr) =>
            h(
              "div",
              { class: "card card--flat" },
              h("div", { class: "h3" }, pr.title),
              h("div", { class: "label label--cyan mt-s" }, pr.mechanic),
              h("p", { style: { marginBottom: "8px" } }, pr.science),
              h("div", { class: "dim", style: { fontSize: "13px", fontFamily: "var(--f-head)", letterSpacing: ".08em" } }, pr.cite),
            ),
          ),
        ),
      );
      root.appendChild(h("p", { class: "muted mt" }, "Full references with DOIs: docs/LEARNING_SCIENCE.md in your leetcode folder."));
    },
  });
})();
