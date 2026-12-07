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
    const dueAtStart = OPT.srs.queue().items.length; // within the daily caps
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

  /* ------------------------------------------------------------------ *
   * Mastery gate (roadmap #12, research B §2.3.2; rules in core.js next *
   * to OPT.mastery). When the topic you're about to lean on builds on   *
   * one that isn't mastered yet, say so gently and say what's missing.  *
   * Never a lock: the next topic stays playable (mastery gates help,    *
   * stalls don't; Kulik et al. 1990). Shared with the lobby.            *
   * ------------------------------------------------------------------ */
  const BUILDS_ON = { dp: "recursion", backtracking: "recursion", trees: "recursion", greedy: "dp" }; // [ours], from the season order
  plan.BUILDS_ON = BUILDS_ON;
  const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const gateName = (id) => (id === "dp" ? "DP" : OPT.topic(id).name);
  const dueWord = (k) => {
    const today = OPT.util.todayKey();
    if (k <= today) return "today";
    if (k === OPT.util.addDays(today, 1)) return "tomorrow";
    const d = OPT.util.keyToDate(k);
    return `${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`;
  };
  /** topics you're about to lean on: the next briefing's, then the one you're working in (the last briefing watched) */
  function leaningOn() {
    const eps = OPT_DATA.episodes || {};
    const out = [];
    const add = (id) => id && eps[id] && eps[id].topic && !out.includes(eps[id].topic) && out.push(eps[id].topic);
    add(plan.nextEpisode());
    add(EP_ORDER_FN().filter((id) => S().episodes[id] && S().episodes[id].watched).pop());
    return out;
  }
  /** the gate's sentence, led by the most useful missing piece: durability first (it can't be rushed, only kept up),
   *  then form, then skill → {k: "m1"|"m2"|"m3", part (the missing phrase it covers), text, go: {label, view, params} | null} */
  function gateLine(topic, pre, m) {
    const R = OPT.mastery.RULES;
    const P = OPT.topic(pre).name;
    const lean = `before leaning on it in ${gateName(topic)}`;
    const pc = OPT.util.pct;
    const s = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    const queue = { label: `QUEUE ${OPT.topic(pre).short}`, view: "ranked", params: { topic: pre } };
    const review = m.m3.due ? { label: `${OPT.topic(pre).short} REMATCHES · ${m.m3.due} DUE`, view: "review", params: { tab: "matches" } } : null; // this topic's, of all due
    const next = !m.m3.due && m.m3.nextDue ? ` The next ${P.toLowerCase()} rematch comes due ${dueWord(m.m3.nextDue)}.` : "";
    if (m.status === "rusty") return { k: "m3", part: "recall", text: `${P} is getting rusty — recall ${pc(m.m3.recall)} (${pc(R.RECALL)} keeps it mastered). Clear its due rematches ${lean}.${next}`, go: review };
    if (!m.m3.ok && m.m3.need > 0) return { k: "m3", part: "passes", text: `${P} isn't durable yet — ${m.m3.need} ${m.m3.passes ? "more " : ""}clean ${m.m3.need === 1 ? "rematch" : "rematches"} after ${R.DELAY}+ days ${lean}.${next}`, go: review };
    if (!m.m3.ok && m.m3.recall != null) return { k: "m3", part: "recall", text: `${P}'s recall has dipped to ${pc(m.m3.recall)} (needs ${pc(R.RECALL)}) — clear its due rematches ${lean}.${next}`, go: review };
    if (!m.m2.ok)
      return {
        k: "m2",
        part: m.m2.need > 0 ? "first" : "form",
        text: m.m2.need > 0 ? `${P} needs more evidence — ${s(m.m2.need, "more first attempt", "more first attempts")} ${lean}.` : `${P}'s recent form is ${m.m2.ema.toFixed(2)} (${R.FORM.toFixed(2)} marks mastery) — steady it ${lean}.`,
        go: queue,
      };
    if (!m.m1.ok)
      return {
        k: "m1",
        part: m.m1.short > 0 ? "short" : "settle",
        text: m.m1.short > 0 ? `${P} isn't solid yet — rating ${m.m1.rating} of the ${m.m1.bar} that marks mastery ${lean}.` : `${P}'s rating isn't settled yet — ${s(m.m1.need, "more rated match", "more rated matches")} ${lean}.`,
        go: queue,
      };
    return { k: "", part: "", text: `${P} isn't mastered yet ${lean}.`, go: null };
  }
  /** {topic, pre, m, k, part, text, go} for the first topic you're leaning on whose foundation is started but not mastered, or null.
   *  A foundation you never played (e.g. placement skipped it) stays quiet. */
  plan.masteryGate = function () {
    for (const topic of leaningOn()) {
      const pre = BUILDS_ON[topic];
      if (!pre) continue;
      const m = OPT.mastery(pre);
      if (m.status === "mastered" || m.status === "new") continue;
      return Object.assign({ topic, pre, m }, gateLine(topic, pre, m));
    }
    return null;
  };
  /** the gate as a note (Plan's missions card; the lobby's in `compact` form, without the "also" line) */
  plan.gateNote = function (g, opts) {
    const also = opts && opts.compact ? [] : OPT.mastery.missing(g.m).filter((x) => x.part !== g.part).map((x) => x.text);
    return h(
      "div",
      { class: "gate-note" },
      h("div", { class: "gate-top" }, h("span", { class: "label label--cyan" }, "MASTERY GATE · A NUDGE, NOT A LOCK"), OPT.ui.masteryPips(g.m)),
      h("div", { class: "gate-text" }, g.text),
      also.length ? h("div", { class: "muted gate-also" }, `Also: ${also.join(" · ")}.`) : null,
      h(
        "div",
        { class: "row gate-act" },
        g.go
          ? h(
              "button",
              {
                class: "btn btn--sm btn--dark",
                onclick: () => {
                  OPT.sfx.play("click");
                  OPT.go(g.go.view, g.go.params);
                },
              },
              g.go.label,
            )
          : null,
        h("a", { href: "#/career?focus=mastery", class: "label label--cyan link-tap" }, "SEE MASTERY →"),
      ),
    );
  };

  /* ------------------------------------------------------------------ *
   * Mock contest day (roadmap #14, research C F9 weekly plan: "Sat: a   *
   * mock contest … then send the 1–2 nearest misses to the Upsolve      *
   * queue"). A nudge on Saturdays (unless it's one of your rest days or *
   * you've played one today), and a pointer while one is running. Never *
   * a mission.                                                          *
   * ------------------------------------------------------------------ */
  plan.contestNote = function () {
    const RK = OPT.ranked;
    if (!RK || !RK.contest) return null;
    const live = RK.contest();
    const today = OPT.util.todayKey();
    const note = (label, text, btn, params) =>
      h(
        "div",
        { class: "gate-note" },
        h("div", { class: "gate-top" }, h("span", { class: "label label--cyan" }, label)),
        h("div", { class: "gate-text" }, text),
        h(
          "div",
          { class: "gate-act" }, // not a .row: a lone filled button in a .row gets the main-action aura (depth.css), and this is a nudge
          h(
            "button",
            {
              class: "btn btn--sm btn--dark",
              onclick: () => {
                OPT.sfx.play("click");
                OPT.go("ranked", params);
              },
            },
            btn,
          ),
        ),
      );
    if (live) {
      const left = RK.contestLeft(live);
      return left > 0 ? note("MOCK CONTEST · IN PROGRESS", `${Math.ceil(left / 60000)} minutes left on the clock.`, "BACK TO THE BOARD", null) : null;
    }
    const sat = OPT.util.keyToDate(today).getDay() === 6;
    const playedToday = RK.contestLog().some((x) => x.day === today || x.endDay === today);
    if (!sat || OPT.player.isRestDay(today) || playedToday) return null;
    return note("SATURDAY · MOCK CONTEST DAY", `3 unplayed problems on one ${RK.CONTEST.MIN}-minute clock, in any order. The 1–2 misses nearest your rating become upsolves for your next training day.`, "MOCK CONTEST", { mode: "contest" });
  };

  /* ------------------------------------------------------------------ *
   * Mock interview (roadmap #16, research weekly plan: "from ~60 % of   *
   * Season 2, a think-aloud mock interview every 1–2 weeks (≥ 5 before  *
   * real interviews)"). A nudge once the Mock Room is unlocked and 7+   *
   * days have passed since the last interview (not on rest days), and a *
   * pointer while one is open. Never a mission.                         *
   * ------------------------------------------------------------------ */
  plan.mockNote = function () {
    const MK = OPT.mock;
    if (!MK || !MK.active) return null;
    const note = (label, text, btn) =>
      h(
        "div",
        { class: "gate-note" },
        h("div", { class: "gate-top" }, h("span", { class: "label label--cyan" }, label)),
        h("div", { class: "gate-text" }, text),
        h(
          "div",
          { class: "gate-act" }, // not a .row: a lone filled button in a .row gets the main-action aura (depth.css), and this is a nudge
          h(
            "button",
            {
              class: "btn btn--sm btn--dark",
              onclick: () => {
                OPT.sfx.play("click");
                OPT.go("mock");
              },
            },
            btn,
          ),
        ),
      );
    const a = MK.active();
    if (a) return MK.isOver(a) ? note("MOCK INTERVIEW · WAITING TO BE SCORED", "Time's up. Score it while it's fresh: yourself first, then Claude.", "SCORE IT") : note("MOCK INTERVIEW · IN PROGRESS", `${Math.ceil(MK.left(a) / 60000)} minutes left on the clock.`, "BACK TO IT");
    const d = MK.due();
    if (!d.due || OPT.player.isRestDay(OPT.util.todayKey())) return null;
    const n = MK.log().length;
    const G = MK.RULES.GOAL;
    return note(
      n ? `MOCK INTERVIEW · ${d.days} DAYS SINCE THE LAST` : "MOCK INTERVIEW · UNLOCKED",
      `${MK.RULES.MIN} minutes on one hidden-pattern problem, thinking aloud, with Claude as the interviewer. ${n < G ? `${n} of ${G} done: the research suggests at least ${G} before real interviews, one every 1–2 weeks.` : `${n} done. Keep one every 1–2 weeks while you prepare.`}`,
      "MOCK INTERVIEW",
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
      const gate = plan.masteryGate();
      if (gate) today.appendChild(plan.gateNote(gate));
      // the 4-week held-out check (roadmap #17), once you're calibrated: a nudge when it's due, never a mission
      const pb = st.profile.calibrated && OPT.probes ? OPT.probes.status() : null;
      if (pb && pb.due)
        today.appendChild(
          h(
            "div",
            { class: "gate-note" },
            h("div", { class: "gate-top" }, h("span", { class: "label label--cyan" }, pb.last ? "4-WEEK CHECK · DUE" : "4-WEEK CHECK · NO BASELINE YET")),
            h("div", { class: "gate-text" }, pb.last ? `Four weeks since ${pb.last.day}: retake the 12 held-out items and see what carried over.` : "Take the 12-item baseline: retaking it every 4 weeks shows whether your training carries over to problems you never practised."),
            h(
              "div",
              { class: "row gate-act" },
              h(
                "button",
                {
                  class: "btn btn--sm btn--dark",
                  onclick: () => {
                    OPT.sfx.play("click");
                    OPT.go("probe");
                  },
                },
                "TAKE THE CHECK · ≈ 10 MIN",
              ),
              h("a", { href: "#/career", class: "label label--cyan link-tap" }, "SEE RESULTS →"),
            ),
          ),
        );
      const cx = plan.contestNote();
      if (cx) today.appendChild(cx);
      const mk = plan.mockNote();
      if (mk) today.appendChild(mk);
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
          R.weekly.map((w) =>
            h(
              "div",
              { class: "card card--flat" },
              h("div", { class: "h3" }, w.day),
              h("p", { class: "muted", style: { marginBottom: 0 } }, w.plan),
              // Saturday: the in-app version of that contest (roadmap #14)
              /^sat/i.test(w.day) && OPT.ranked && OPT.ranked.CONTEST ? h("a", { class: "label label--cyan link-tap plan-cx", href: "#/ranked?mode=contest" }, `SATURDAY: MOCK CONTEST IN RANKED · ${OPT.ranked.CONTEST.N} PROBLEMS · ${OPT.ranked.CONTEST.MIN} MIN →`) : null,
            ),
          ),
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
