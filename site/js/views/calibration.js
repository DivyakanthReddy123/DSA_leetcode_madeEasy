/* CALIBRATION — adaptive placement: 2 rounds per topic (binary-search style), then a rank reveal. */
(function () {
  "use strict";
  const { h } = OPT.util;
  const S = () => OPT.store.state;
  const ORDER = ["recursion", "dp", "greedy", "backtracking", "trees", "foundations"];

  function recommend(r) {
    if (r.recursion < 1500) return "ep01";
    if (r.dp < 1450) return "ep02";
    if (r.backtracking < 1550) return "ep03";
    if (r.dp < 1650) return "ep04";
    if (r.greedy < 1700) return "ep05";
    return "ep04";
  }

  OPT.register("calibration", {
    title: "Calibration",
    render(root) {
      const Q = OPT_DATA.placement;
      const est = Object.fromEntries(ORDER.map((t) => [t, 1450]));
      const asked = new Set();
      const plan = [];
      ORDER.forEach((t) => plan.push(t));
      ORDER.forEach((t) => plan.push(t));
      let round = 0;
      let correct = 0;
      const log = [];

      const intro = h(
        "div",
        { class: "calib-intro stagger" },
        h("div", { class: "label label--red" }, "PLACEMENT // 12 ROUNDS · ~5 MINUTES"),
        h("div", { class: "h1" }, "CALIBRATION"),
        h("p", { class: "lead" }, "Two quick questions per topic. Get one right and the next gets harder; miss and it gets easier — exactly like placement matches. Guess honestly: a wrong answer here only means you won't be bored later."),
        h(
          "div",
          { class: "grid grid-3 mt" },
          OPT.TOPICS.map((t) => h("div", { class: "card card--flat" }, h("div", { class: "label", style: { color: t.color } }, t.short), h("div", { class: "h3" }, t.name))),
        ),
        h(
          "div",
          { class: "row mt-l" },
          h(
            "button",
            {
              class: "btn btn--xl",
              onclick: () => {
                OPT.sfx.play("match");
                start();
              },
            },
            "BEGIN",
          ),
          S().profile.calibrated ? h("span", { class: "muted" }, "Recalibrating overwrites your topic ratings.") : null,
        ),
      );
      root.appendChild(intro);

      const stage = h("div", { class: "calib-stage hidden" });
      root.appendChild(stage);

      function start() {
        intro.classList.add("hidden");
        stage.classList.remove("hidden");
        next();
      }

      function pickQuestion(topic) {
        const pool = Q.filter((q) => q.topic === topic && !asked.has(q.id));
        pool.sort((a, b) => Math.abs(a.rating - est[topic]) - Math.abs(b.rating - est[topic]));
        return pool[0];
      }

      function next() {
        if (round >= plan.length) return finish();
        const topic = plan[round];
        const q = pickQuestion(topic);
        if (!q) {
          round++;
          return next();
        }
        asked.add(q.id);
        stage.innerHTML = "";
        const t = OPT.topic(topic);
        const header = h(
          "div",
          { class: "row row--between" },
          h("div", { class: "row" }, h("span", { class: "chip", style: { "--c": t.color } }, t.name), h("span", { class: "label" }, `ROUND ${round + 1} / ${plan.length}`)),
          h(
            "div",
            { class: "calib-pips" },
            plan.map((_, i) => h("span", { class: i < round ? (log[i] ? "ok" : "no") : i === round ? "cur" : "" })),
          ),
        );
        let answered = false;
        const cont = h(
          "button",
          {
            class: "btn hidden",
            onclick: () => {
              OPT.sfx.play("whoosh");
              round++;
              next();
            },
          },
          round + 1 >= plan.length ? "SEE MY RANK" : "NEXT ROUND",
        );
        const skip = h(
          "button",
          {
            class: "btn btn--ghost btn--sm",
            onclick: () => {
              if (answered) return;
              answered = true;
              record(q, false);
              round++;
              next();
            },
          },
          "I HAVEN'T LEARNED THIS YET",
        );
        const mcq = OPT.ui.mcq({
          prompt: q.prompt.replace(/\*\*/g, ""),
          code: q.code,
          options: q.options,
          answer: q.answer,
          explain: q.explain,
          onAnswer: (ok) => {
            answered = true;
            record(q, ok);
            skip.classList.add("hidden");
            cont.classList.remove("hidden");
            cont.focus();
          },
        });
        stage.appendChild(h("div", { class: "card card--accent fade-up" }, header, h("div", { class: "mt" }, mcq), h("div", { class: "row mt", style: { justifyContent: "space-between" } }, skip, cont)));
      }

      function record(q, ok) {
        const firstOfTopic = log.filter((_, i) => plan[i] === q.topic).length === 0;
        const step = firstOfTopic ? 200 : 120;
        est[q.topic] = OPT.util.clamp(est[q.topic] + (ok ? step : -step), 1050, 1950);
        log.push(ok);
        if (ok) correct++;
      }

      function finish() {
        const before = OPT.player.overall();
        OPT.store.update((s) => {
          s.unc = s.unc || {};
          ORDER.forEach((t) => {
            s.ratings[t] = est[t];
            s.games[t] = Math.max(s.games[t] || 0, 2);
            // a fresh placement is still uncertain: two answers per topic = two games from u = 1 (Elo v2)
            s.unc[t] = { u: 1 - 2 * OPT.elo.V2.PER_GAME, last: OPT.util.todayKey() };
          });
          s.profile.calibrated = true;
          s.ratingHistory.push({ t: Date.now(), overall: OPT.player.overall(), source: "calibration" });
        });
        OPT.player.addXP(20 + correct * 10, "calibration");
        OPT.player.log("calibration");
        const overall = OPT.player.overall();
        const info = OPT.elo.tierOf(overall);
        const rec = recommend(S().ratings);
        OPT.store.update((s) => (s.profile.startEpisode = rec));
        const ep = OPT_DATA.episodes[rec];
        stage.innerHTML = "";
        // dramatic reveal
        const veil = h("div", { class: "reveal-veil" }, h("div", { class: "label label--red pulse" }, "ANALYSING PERFORMANCE"), h("div", { class: "h1 glitch" }, "CALIBRATING…"));
        stage.appendChild(veil);
        OPT.sfx.play("whoosh");
        setTimeout(() => {
          veil.remove();
          OPT.sfx.play("rankup");
          OPT.ui.burst(innerWidth / 2, innerHeight / 3);
          const emb = OPT.ui.emblem(overall, 220);
          emb.classList.add("reveal-emblem");
          const num = h("span", null, "0");
          stage.appendChild(
            h(
              "div",
              { class: "stack", style: { alignItems: "center", textAlign: "center" } },
              h("div", { class: "label label--red" }, "PLACEMENT COMPLETE"),
              emb,
              h("div", { class: "h1", style: { color: info.tier.color } }, info.tier.name),
              h("div", { class: "row", style: { justifyContent: "center" } }, h("span", { class: "label" }, `${info.tier.word}${info.division ? " · " + info.division : ""}`), h("span", { class: "display", style: { fontSize: "40px" } }, num)),
              h("p", { class: "muted" }, `${correct}/${plan.length} correct. Matchmaking now targets problems you can win about 3 times out of 4.`),
            ),
          );
          OPT.ui.countUp(num, 800, overall, 1400);
          stage.appendChild(
            h(
              "div",
              { class: "grid grid-2 mt-l" },
              h("div", { class: "card card--flat" }, OPT.ui.radar(OPT.TOPICS.map((t) => ({ label: t.short, value: OPT.player.rating(t.id), color: t.color })), 320)),
              h(
                "div",
                { class: "card card--accent stack" },
                h("div", { class: "label label--red" }, "RECOMMENDED START"),
                h("div", { class: "h2" }, `${ep.code} — ${ep.title}`),
                h("p", { class: "muted", style: { margin: 0 } }, ep.tagline),
                h("p", { style: { margin: 0 } }, rec === "ep01" ? "Recursion is the foundation everything else stands on — start here." : "You can skip ahead: earlier episodes stay available as refreshers."),
                h(
                  "div",
                  { class: "row" },
                  h("button", { class: "btn btn--lg", onclick: () => OPT.go("briefings", { ep: rec }) }, "PLAY BRIEFING"),
                  h("button", { class: "btn btn--ghost", onclick: () => OPT.go("lobby") }, "LOBBY"),
                ),
              ),
            ),
          );
          if (OPT.elo.tierOf(before).index !== info.index) OPT.refreshChrome && OPT.refreshChrome();
        }, 1700);
      }
    },
  });
})();
