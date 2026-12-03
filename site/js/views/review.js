/* REVIEW — spaced repetition: flashcards from briefings + due rematches. */
(function () {
  "use strict";
  const { h } = OPT.util;
  const S = () => OPT.store.state;

  function cardFor(id) {
    if (id.startsWith("i:")) {
      // a "missing insight" note written in editorial mode / after a hard match
      const pid = Number(id.slice(2));
      const n = (S().insights || {})[pid];
      const p = OPT.ranked && OPT.ranked.problem(pid);
      if (!n || !p) return null;
      return { id, ep: { id: `p${pid}`, code: `#${pid}`, title: `${p.title} · missing insight` }, q: `#${pid} ${p.title} — last time, what was the idea you didn't see? Say it before you flip.`, a: `I didn't see that ${n.text}\n\nPattern: ${p.pattern}. ${p.insight}` };
    }
    const [, ep, i] = id.split(":");
    const e = OPT_DATA.episodes && OPT_DATA.episodes[ep];
    if (!e) return null;
    const fc = e.flashcards[Number(i)];
    return fc ? Object.assign({ id, ep: e }, fc) : null;
  }
  function previewInterval(id, grade) {
    const it = S().srs[id] || { reps: 0, interval: 0, ease: 2.5 };
    if (grade === 0) return 1;
    const reps = it.reps + 1;
    if (reps === 1) return [1, 1, 3, 5][grade];
    if (reps === 2) return [1, 3, 7, 10][grade];
    return Math.max(1, Math.round(it.interval * (it.ease + (grade - 2) * 0.2)));
  }

  OPT.register("review", {
    title: "Review",
    render(root, params) {
      let onKey = null;
      const isCard = (id) => id.startsWith("f:") || id.startsWith("i:");
      const dueCards = OPT.srs.due().filter((x) => isCard(x.id)).map((x) => cardFor(x.id)).filter(Boolean);
      const dueMatches = OPT.srs.due("p:");
      const dueTpl = OPT.srs.due("t:").map((x) => (OPT_DATA.templates || []).find((t) => `t:${t.id}` === x.id)).filter(Boolean);
      let tab = params.tab || (dueCards.length || (!dueMatches.length && !dueTpl.length) ? "cards" : dueMatches.length ? "matches" : "templates");

      root.appendChild(
        h(
          "div",
          { class: "stagger" },
          h("div", { class: "label label--red" }, "SPACED REPETITION // RECALL BEATS RE-READING"),
          h("div", { class: "h1" }, "REVIEW"),
          h("p", { class: "lead" }, "Each item comes back just as you're about to forget it — 1, 3, 7, 16 days and beyond. Recalling it (not re-reading it) is what makes it stick."),
        ),
      );
      const tabs = h(
        "div",
        { class: "seg mt" },
        h("button", { class: tab === "cards" ? "on" : "", onclick: () => OPT.go("review", { tab: "cards" }) }, `FLASHCARDS · ${dueCards.length}`),
        h("button", { class: tab === "matches" ? "on" : "", onclick: () => OPT.go("review", { tab: "matches" }) }, `REMATCHES · ${dueMatches.length}`),
        h("button", { class: tab === "templates" ? "on" : "", onclick: () => OPT.go("review", { tab: "templates" }) }, `TEMPLATES · ${dueTpl.length}`),
      );
      root.appendChild(tabs);
      const stage = h("div", { class: "mt-l" });
      root.appendChild(stage);

      if (tab === "matches") renderMatches();
      else if (tab === "templates") renderTemplates();
      else renderCards(dueCards, false);

      function renderTemplates() {
        if (!dueTpl.length) {
          stage.appendChild(h("div", { class: "card card--flat empty" }, h("div", { class: "h2" }, "NO TEMPLATES DUE"), h("p", null, "Template Sprints bring each core template back just before you'd forget it."), h("button", { class: "btn btn--sm", onclick: () => OPT.go("drills", { mode: "sprint" }) }, "TEMPLATE SPRINT")));
          return;
        }
        stage.appendChild(
          h(
            "div",
            { class: "grid grid-auto stagger" },
            dueTpl.map((t) =>
              h(
                "div",
                { class: "card card--hover card--cyan", onclick: () => OPT.go("drills", { mode: "sprint", play: "1" }) },
                h("div", { class: "row row--between" }, h("span", { class: "h3" }, t.name), h("span", { class: "chip chip--violet" }, `${t.minutes} MIN`)),
                h("div", { class: "muted mt-s", style: { fontSize: "14px" }, html: OPT.ui.inlineCode(t.contract) }),
                h("div", { class: "label label--cyan mt" }, "WRITE IT FROM MEMORY →"),
              ),
            ),
          ),
        );
      }
      return () => onKey && document.removeEventListener("keydown", onKey);

      function renderMatches() {
        if (!dueMatches.length) {
          stage.appendChild(h("div", { class: "card card--flat empty" }, h("div", { class: "h2" }, "NO REMATCHES DUE"), h("p", null, "Every ranked match schedules its own rematch. Keep playing.")));
          return;
        }
        stage.appendChild(
          h(
            "div",
            { class: "grid grid-auto stagger" },
            dueMatches.map((it) => {
              const pid = Number(it.id.slice(2));
              const p = OPT.ranked.problem(pid);
              if (!p) return null;
              const last = S().matches.filter((m) => m.pid === pid).slice(-1)[0];
              return h(
                "div",
                { class: "card card--hover card--cyan", onclick: () => OPT.go("ranked", { pid, rematch: 1 }) },
                h("div", { class: "row row--between" }, h("span", { class: "display", style: { fontSize: "34px" } }, `#${pid}`), h("span", { class: `chip diff-${p.difficulty}` }, p.difficulty)),
                h("div", { class: "h3 mt-s" }, p.title),
                h("div", { class: "muted mt-s", style: { fontSize: "14px" } }, last ? `Last: ${(OPT.ranked.OUTCOMES.find((o) => o.id === last.outcome) || {}).label || last.outcome} · ${OPT.util.timeAgo(last.t)}` : ""),
                h("div", { class: "label label--cyan mt" }, "RE-SOLVE FROM SCRATCH · UNRATED →"),
              );
            }),
          ),
        );
      }

      function renderCards(queue, ahead) {
        stage.innerHTML = "";
        if (!queue.length) {
          const all = Object.keys(S().srs).filter(isCard).map(cardFor).filter(Boolean);
          stage.appendChild(
            h(
              "div",
              { class: "card card--flat empty" },
              h("div", { class: "h2" }, all.length ? "ALL CLEAR" : "NO CARDS YET"),
              h("p", null, all.length ? "Nothing is due. Studying ahead is fine, but spacing works best when you wait." : "Finish a briefing to unlock its flashcards."),
              all.length ? h("button", { class: "btn btn--sm btn--dark", onclick: () => renderCards(OPT.util.shuffle(all).slice(0, 10), true) }, "STUDY AHEAD (10)") : h("button", { class: "btn btn--sm", onclick: () => OPT.go("briefings") }, "BRIEFINGS"),
            ),
          );
          return;
        }
        let i = 0;
        let flipped = false;
        let reviewed = 0;
        const tally = [0, 0, 0, 0];
        const counter = h("div", { class: "label" });
        const card = h("div", { class: "flashcard" });
        const controls = h("div", { class: "row mt", style: { justifyContent: "center" } });
        stage.appendChild(h("div", { class: "row row--between" }, counter, h("span", { class: "muted", style: { fontSize: "14px" } }, "Space = reveal · 1–4 = grade")));
        stage.appendChild(card);
        stage.appendChild(controls);

        function show() {
          if (i >= queue.length) return done();
          flipped = false;
          const c = queue[i];
          counter.textContent = `CARD ${i + 1} / ${queue.length}${ahead ? " · STUDYING AHEAD" : ""}`;
          card.className = "flashcard fade-up";
          card.innerHTML = "";
          card.appendChild(h("div", { class: "label label--red" }, `${c.ep.code} · ${c.ep.title.toUpperCase()}`));
          card.appendChild(h("div", { class: "fc-q", html: OPT.ui.inlineCode(c.q) }));
          controls.innerHTML = "";
          controls.appendChild(h("button", { class: "btn btn--lg", onclick: flip }, "SHOW ANSWER"));
        }
        function flip() {
          if (flipped) return;
          flipped = true;
          OPT.sfx.play("whoosh");
          const c = queue[i];
          card.appendChild(h("div", { class: "fc-a fade-up", html: OPT.ui.inlineCode(c.a) }));
          controls.innerHTML = "";
          ["AGAIN", "HARD", "GOOD", "EASY"].forEach((label, g) => {
            const days = previewInterval(c.id, g);
            controls.appendChild(
              h(
                "button",
                { class: `btn ${["btn--dark", "btn--amber", "btn--mint", "btn--cyan"][g]}`, onclick: () => grade(g) },
                h("span", null, `${g + 1} · ${label}`),
                h("span", { style: { opacity: 0.7, fontSize: "12px", letterSpacing: ".1em" } }, `${days}D`),
              ),
            );
          });
        }
        function grade(g) {
          if (!flipped) return;
          const c = queue[i];
          OPT.srs.schedule(c.id, g, c.id.startsWith("i:") ? null : { ep: c.ep.id });
          OPT.sfx.play(g === 0 ? "wrong" : "correct");
          OPT.player.addXP(5, "review");
          OPT.player.log("reviews");
          tally[g]++;
          reviewed++;
          i++;
          show();
        }
        function done() {
          card.className = "flashcard fade-up";
          card.innerHTML = "";
          card.appendChild(h("div", { class: "label label--mint" }, "SESSION COMPLETE"));
          card.appendChild(h("div", { class: "h1" }, `${reviewed} REVIEWED`));
          card.appendChild(h("div", { class: "row mt", style: { justifyContent: "center" } }, ["AGAIN", "HARD", "GOOD", "EASY"].map((l, g) => h("span", { class: "chip" }, `${l} ${tally[g]}`))));
          controls.innerHTML = "";
          controls.appendChild(h("button", { class: "btn", onclick: () => OPT.go("lobby") }, "LOBBY"));
          if (dueMatches.length) controls.appendChild(h("button", { class: "btn btn--cyan", onclick: () => OPT.go("review", { tab: "matches" }) }, `${dueMatches.length} REMATCHES`));
          if (reviewed >= 10) OPT.player.award("ten-cards", "TOTAL RECALL", "Ten flashcards in one sitting.");
        }
        onKey = (e) => {
          if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            flip();
          } else if (["1", "2", "3", "4"].includes(e.key)) grade(Number(e.key) - 1);
        };
        document.addEventListener("keydown", onKey);
        show();
      }
    },
  });
})();
