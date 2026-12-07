/* LOBBY — the home screen: rank, PLAY, daily missions, season track, modes, skill hexagon. */
(function () {
  "use strict";
  const { h } = OPT.util;
  const S = () => OPT.store.state;

  /** The single best next action. */
  function nextAction() {
    const st = S();
    if (!st.profile.calibrated) return { label: "CALIBRATE", sub: "12 quick rounds set your starting rank — skip the basics you already know", go: ["calibration"] };
    // a mock contest (ranked.js, roadmap #14) comes before its open problem: Ranked brings back the problem or the board
    const RK = OPT.ranked;
    const cx = RK && RK.contest ? RK.contest() : null;
    if (cx) {
      const left = RK.contestLeft(cx);
      return left > 0
        ? { label: "RESUME CONTEST", sub: `Mock contest · ${Math.ceil(left / 60000)} min left on the clock`, go: ["ranked"] }
        : { label: "SEE RESULTS", sub: "Time ran out on your mock contest — its summary is ready", go: ["ranked"] };
    }
    // a Mock Room interview (views/mock.js, roadmap #16): its clock keeps running with the tab closed, then it waits to be scored
    const MK = OPT.mock;
    const mk = MK && MK.active ? MK.active() : null;
    if (mk)
      return !MK.isOver(mk)
        ? { label: "RESUME INTERVIEW", sub: `Mock interview · ${Math.ceil(MK.left(mk) / 60000)} min left on the clock`, go: ["mock"] }
        : { label: "SCORE INTERVIEW", sub: "Your mock interview is over — score it while it's fresh", go: ["mock"] };
    if (st.activeMatch) return { label: "RESUME MATCH", sub: `#${st.activeMatch.pid} is still on the clock`, go: ["ranked"] };
    const today = OPT.player.today();
    const due = OPT.srs.queue().items.length; // within the daily caps
    if (due >= 5 && (today.reviews || 0) < 5) return { label: "WARM UP", sub: `${due} reviews due — recall before you learn`, go: ["review"] };
    const nx = OPT.plan.nextEpisode();
    if (nx && (today.episodes || 0) < 1) {
      const ep = OPT_DATA.episodes[nx];
      return { label: "PLAY BRIEFING", sub: `${ep.code} — ${ep.title}`, go: ["briefings", { ep: nx }] };
    }
    return { label: "FIND MATCH", sub: "Ranked queue · problems matched to your rating", go: ["ranked"] };
  }

  OPT.register("lobby", {
    title: "Lobby",
    render(root) {
      const st = S();
      const overall = OPT.player.overall();
      const info = OPT.elo.tierOf(overall);
      const lv = OPT.player.levelInfo();
      const act = nextAction();

      /* ---------------- hero ---------------- */
      const ratingNum = h("span", null, String(overall));
      const emb = OPT.ui.emblem(overall, 230);
      const hero = h(
        "div",
        { class: "lobby-hero" },
        h(
          "div",
          { class: "stack", style: { gap: "10px" } },
          h("div", { class: "label label--red" }, `WELCOME BACK, ${st.profile.callsign}`),
          h("div", { class: "lobby-rank", style: { color: info.tier.color } }, info.tier.name),
          h("div", { class: "row", style: { gap: "14px" } }, h("span", { class: "label" }, `${info.tier.word}${info.division ? " · DIVISION " + info.division : ""}`), h("span", { class: "label" }, "RATING "), h("span", { class: "display", style: { fontSize: "34px" } }, ratingNum)),
          info.next
            ? h(
                "div",
                { style: { maxWidth: "460px" } },
                h("div", { class: "bar bar--thick" }, h("i", { style: { width: `${Math.round(info.progress * 100)}%`, "--c": info.tier.color } })),
                h("div", { class: "row row--between mt-s" }, h("span", { class: "muted", style: { fontSize: "14px" } }, `${info.toNext} to `, h("b", { style: { color: info.next.color } }, info.next.name)), h("span", { class: "muted", style: { fontSize: "14px" } }, `LV ${lv.level} · ${lv.into}/${lv.need} XP`)),
              )
            : h("div", { class: "label label--red" }, "MAX TIER — CONSTANT TIME. LEGENDARY."),
          h(
            "div",
            { class: "row mt", style: { gap: "18px" } },
            h(
              "span",
              { class: "cta-aura" }, // soft glow around the screen's main call to action
              h(
              "button",
              {
                class: "btn btn--xl",
                id: "play-btn",
                onclick: () => {
                  OPT.sfx.play("match");
                  OPT.go(...act.go);
                },
              },
              act.label,
            ),
            ),
            h("div", { class: "muted", style: { maxWidth: "300px", fontSize: "15px" } }, act.sub),
          ),
          st.profile.intention && (st.profile.intention.when || st.profile.intention.where)
            ? h("div", { class: "label mt-s", style: { color: "var(--cyan)" } }, `YOUR PLAN: ${[st.profile.intention.when, st.profile.intention.where].filter(Boolean).join(" · ").toUpperCase()}`)
            : null,
        ),
        h("div", { class: "lobby-emblem" }, h("div", { class: "lobby-ring" }), emb),
      );
      root.appendChild(hero);
      OPT.ui.countUp(ratingNum, Math.max(0, overall - 120), overall, 900);

      /* ---------------- missions + season ---------------- */
      const p = OPT.plan.progress();
      const risk = OPT.player.streakInfo().risk;
      const gate = OPT.plan.masteryGate(); // roadmap #12: a nudge when today's topic builds on one that isn't mastered yet
      const missions = h(
        "div",
        { class: "card card--accent" },
        risk ? OPT.plan.streakBanner(risk) : null,
        h("div", { class: "row row--between" }, h("div", { class: "h3" }, "DAILY MISSIONS"), h("span", { class: "label" }, `${p.done}/${p.total}`)),
        h("div", { class: "bar mt-s" }, h("i", { style: { width: `${(p.done / Math.max(1, p.total)) * 100}%`, "--c": "var(--mint)" } })),
        p.list.map((m) => OPT.plan.missionRow(m)),
        gate ? OPT.plan.gateNote(gate, { compact: true }) : null,
        h("div", { class: "row mt" }, h("a", { href: "#/plan", class: "label label--cyan link-tap" }, "SEE THE FULL ROUTINE →")),
      );

      // the season you're in: the one holding your next briefing (or the latest season once everything is watched)
      const next = OPT.plan.nextEpisode();
      const cur = OPT.SEASONS.find((s) => next && OPT.seasonOf(next) === s.id) || [...OPT.SEASONS].reverse().find((s) => OPT.seasonEpisodeIds(s.id).length) || OPT.SEASONS[0];
      const sIds = OPT.seasonEpisodeIds(cur.id).filter((id) => OPT_DATA.episodes && OPT_DATA.episodes[id]);
      const pad2 = (n) => String(n).padStart(2, "0");
      const season = h("div", { class: "card" }, h("div", { class: "row row--between" }, h("div", { class: "h3" }, `${cur.code} // ${cur.short}`), h("span", { class: "label" }, `${sIds.filter((e) => st.episodes[e] && st.episodes[e].watched).length}/${sIds.length}`)));
      const track = h("div", { class: "season-track" });
      // built episodes, then planned ones (docs/CURRICULUM.md) in rows of 5, always ending on at least one planned slot.
      // Phones keep 4 nodes around your next briefing (`sn-far` hides the rest there); the link below opens them all.
      const builtNums = new Set(sIds.map((id) => OPT.episodeNum(id)));
      const soon = (cur.upcoming || []).filter((u) => !builtNums.has(u.num)); // a built episode replaces its placeholder
      const nSoon = Math.max(0, Math.min(soon.length, Math.ceil((sIds.length + 1) / 5) * 5 - sIds.length));
      const atNext = sIds.indexOf(next);
      const nearFrom = atNext >= 0 ? Math.max(0, Math.min(atNext - 1, sIds.length + nSoon - 4)) : Math.max(0, sIds.length - 4);
      const far = (i) => (i < nearFrom || i >= nearFrom + 4 ? "sn-far" : "");
      sIds.forEach((id, i) => {
        const ep = OPT_DATA.episodes && OPT_DATA.episodes[id];
        if (!ep) return;
        const done = st.episodes[id] && st.episodes[id].watched;
        const isNext = id === next;
        track.appendChild(
          h(
            "div",
            {
              class: `season-node ${done ? "done" : ""} ${isNext ? "next" : ""} ${far(i)}`,
              onclick: () => {
                OPT.sfx.play("click");
                OPT.go("briefings", { ep: id });
              },
              title: `${ep.code} — ${ep.title}`,
            },
            h("div", { class: "sn-num" }, `E${pad2(OPT.episodeNum(id))}`),
            h("div", { class: "sn-title" }, ep.title),
            h("div", { class: "sn-meta" }, `LV ${ep.level} · ${Math.round(ep.duration / 60)} MIN`),
            done ? h("span", { class: "chip chip--mint" }, "CLEARED") : isNext ? h("span", { class: "chip chip--red chip--solid pulse" }, "NEXT") : h("span", { class: "chip" }, "OPEN"),
          ),
        );
      });
      // planned episodes, dimmed and not clickable
      soon.slice(0, nSoon).forEach((u, j) =>
        track.appendChild(
          h(
            "div",
            { class: `season-node soon ${far(sIds.length + j)}`, title: `Coming next: E${pad2(u.num)} — ${u.title}` },
            h("div", { class: "sn-num" }, `E${pad2(u.num)}`),
            h("div", { class: "sn-title" }, u.title),
            h("div", { class: "sn-meta" }, "IN PRODUCTION"),
            h("span", { class: "chip" }, "SOON"),
          ),
        ),
      );
      season.appendChild(track);
      if (sIds.length > 4) season.appendChild(h("div", { class: "row mt" }, h("a", { href: "#/briefings", class: "label label--cyan link-tap" }, `SEE ALL ${sIds.length} BRIEFINGS →`)));

      root.appendChild(h("div", { class: "grid lobby-grid mt-l" }, missions, season));

      /* ---------------- modes ---------------- */
      root.appendChild(OPT.ui.section("", "GAME MODES"));
      const due = OPT.srs.queue().items.length; // within the daily caps
      const nEps = OPT.episodeIds().length;
      const modes = [
        { id: "ranked", g: "ranked", t: "RANKED", d: "Real LeetCode problems matched to your rating. Win → climb.", tag: `${info.label}`, c: "var(--red)" },
        { id: "briefings", g: "play", t: "BRIEFINGS", d: "The video series. Every episode pauses itself to quiz you before it explains.", tag: `${nEps} EPISODES`, c: OPT.topic("trees").color },
        { id: "range", g: "range", t: "THE RANGE", d: "X-ray your recursion, fill DP tables by hand, break greedy, stress test your code.", tag: "4 LABS", c: "var(--cyan)" },
        { id: "drills", g: "drills", t: "DRILLS", d: "Seven short rounds: patterns, bugs, faded Parsons, traces, constraints, templates, side-by-side comparisons.", tag: "7 GAMES", c: "var(--amber)" },
        { id: "review", g: "review", t: "REVIEW", d: "Spaced rematches, flashcards and templates. Remember what you won.", tag: due ? `${due} DUE` : "ALL CLEAR", c: "var(--mint)" },
        { id: "raids", g: "raids", t: "BOSS RAIDS", d: "Climb a rung tower of ideas, then fight the boss problem with the judge.", tag: OPT.raids ? OPT.raids.tag() : "NEW", c: "var(--violet)" },
      ];
      root.appendChild(
        h(
          "div",
          { class: "grid grid-3 stagger" },
          modes.map((m) =>
            h(
              "div",
              {
                class: "card card--hover mode-tile",
                style: { "--mc": m.c },
                onclick: () => {
                  OPT.sfx.play("click");
                  OPT.go(m.id);
                },
              },
              h("div", { class: "mode-bar" }),
              // the tier name is a Big-O ("O(n³) · III"): keep its lowercase n
              h("div", { class: "row row--between mode-top" }, OPT.ui.gem(m.g, m.c), h("span", { class: "chip", style: m.id === "ranked" ? { "--c": m.c, textTransform: "none" } : { "--c": m.c } }, m.tag)),
              h("div", { class: "h2 mode-name" }, m.t),
              h("p", { class: "muted", style: { marginBottom: 0 } }, m.d),
            ),
          ),
        ),
      );

      /* ---------------- skills ---------------- */
      root.appendChild(OPT.ui.section("", "SKILL HEXAGON"));
      const vals = OPT.TOPICS.map((t) => ({ label: t.short, value: OPT.player.rating(t.id), color: t.color }));
      const weakest = OPT.TOPICS.slice().sort((a, b) => OPT.player.rating(a.id) - OPT.player.rating(b.id))[0];
      const recent = st.matches.slice(-5).reverse();
      root.appendChild(
        h(
          "div",
          { class: "grid grid-2" },
          h("div", { class: "card card--flat" }, OPT.ui.radar(vals, 340)),
          h(
            "div",
            { class: "card card--flat stack" },
            h("div", { class: "label" }, "WEAKEST TOPIC"),
            h("div", { class: "row" }, h("span", { class: "h2", style: { color: weakest.color } }, weakest.name.toUpperCase()), h("span", { class: "display", style: { fontSize: "30px" } }, String(OPT.player.rating(weakest.id)))),
            h("p", { class: "muted", style: { margin: 0 } }, "Matchmaking favours your current episode, but one focused match here per day closes the gap fastest."),
            h("div", null, h("button", { class: "btn btn--sm btn--dark", onclick: () => OPT.go("ranked", { topic: weakest.id }) }, `QUEUE ${weakest.short}`)),
            h("div", { class: "divider" }),
            h("div", { class: "label" }, "RECENT MATCHES"),
            recent.length
              ? recent.map((m) =>
                  h(
                    "div",
                    { class: "row row--between", style: { padding: "6px 0", borderBottom: "1px solid var(--line-faint)" } },
                    h("span", null, `#${m.pid} `, h("span", { class: "muted" }, (OPT.ranked && OPT.ranked.problem(m.pid) ? OPT.ranked.problem(m.pid).title : ""))),
                    m.rated === false
                      ? h("span", { class: "muted", title: "Unrated (rematch / replay)" }, "—")
                      : h("span", { class: m.delta >= 0 ? "delta-up" : "delta-down", style: { fontSize: "18px" } }, (m.delta >= 0 ? "+" : "") + m.delta),
                  ),
                )
              : h("div", { class: "muted" }, "No matches yet. Your first win is one click away."),
          ),
        ),
      );
    },
  });
})();
