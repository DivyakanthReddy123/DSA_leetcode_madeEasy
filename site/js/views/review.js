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
  /** days until the next review for each grade button — FSRS-6 (js/fsrs.js) via OPT.srs.preview */
  const previewInterval = (id, grade) => OPT.srs.preview(id, grade);
  /** where an upsolve card came from: a mock contest (roadmap #14, state.contests) or a Mock Room interview (roadmap #16,
   *  ids "mk-…", state.mocks) → {what, when, how, why(due)} for its card (tools/check_mock.js tests it) */
  function upsolveFrom(u, pid) {
    const R = OPT.ranked;
    const up = (u && u.upsolve) || {};
    const clock = OPT.util.fmtClock;
    if (typeof up.cid === "string" && up.cid.startsWith("mk-")) {
      const x = OPT.mock ? OPT.mock.log().find((e) => e.id === up.cid) : null;
      const o = x ? OPT.mock.OUTCOMES.find((k) => k.id === x.outcome) : null;
      return { what: "Mock interview", when: up.day || (x && x.day) || null, how: o ? `${o.label} after ${clock(Math.round((x.endedAt - x.startedAt) / 1000))}` : "missed", why: () => "Due on your next training day after the interview." };
    }
    const x = (R.contestLog() || []).find((e) => e.id === up.cid);
    const cp = x && x.problems.find((e) => e.pid === pid);
    const res = cp && cp.result;
    const how = res ? `${((R.OUTCOMES || []).find((o) => o.id === res.outcome) || {}).label || res.outcome}${res.seconds ? ` after ${clock(res.seconds)}` : ""}` : "missed";
    return { what: "Mock contest", when: up.day || (x && x.day) || null, how, why: (due) => (x ? R.upsolveWhy(x.endDay || x.day, due) : "Due on your next training day after the contest.") };
  }
  OPT.review = { upsolveFrom };

  OPT.register("review", {
    title: "Review",
    render(root, params) {
      let onKey = null;
      const isCard = (id) => id.startsWith("f:") || id.startsWith("i:");
      // a mock contest whose clock ran out while you were away ends now, so its upsolves show up here
      const settled = OPT.ranked && OPT.ranked.settleContest ? OPT.ranked.settleContest() : null;
      if (settled) OPT.ui.toast("MOCK CONTEST OVER · TIME'S UP", "amber", 4200, `${(settled.upsolve || []).length} upsolve${(settled.upsolve || []).length === 1 ? "" : "s"} queued. The full summary is in Ranked (its LAST link).`);
      // today's queue keeps to the daily caps (2 rematches, 30 cards — research B §2.1.5); ?all=1 shows everything due
      const q = OPT.srs.queue();
      const showAll = params.all === "1";
      const dueList = showAll ? OPT.srs.due() : q.items;
      const held = showAll ? 0 : q.held.rematches + q.held.cards;
      const dueCards = dueList.filter((x) => isCard(x.id)).map((x) => cardFor(x.id)).filter(Boolean);
      // upsolves (roadmap #14) are rematch cards with a flag: they get their own tab, the other rematches keep theirs
      const ups = OPT.srs.upsolves ? OPT.srs.upsolves() : []; // every pending upsolve, due or not yet
      const dueUps = dueList.filter((x) => x.id.startsWith("p:") && x.upsolve); // due and inside today's rematch cap
      const dueMatches = dueList.filter((x) => x.id.startsWith("p:") && !x.upsolve);
      const dueTpl = dueList.filter((x) => x.id.startsWith("t:")).map((x) => (OPT_DATA.templates || []).find((t) => `t:${t.id}` === x.id)).filter(Boolean);
      let tab = params.tab || (dueCards.length || (!dueUps.length && !dueMatches.length && !dueTpl.length) ? "cards" : dueUps.length ? "upsolve" : dueMatches.length ? "matches" : "templates");
      const goTab = (t) => OPT.go("review", showAll ? { tab: t, all: "1" } : { tab: t });

      root.appendChild(
        h(
          "div",
          { class: "stagger" },
          h("div", { class: "label label--red" }, "SPACED REPETITION // RECALL BEATS RE-READING"),
          h("div", { class: "h1" }, "REVIEW"),
          h("p", { class: "lead" }, "Each item comes back just as you're about to forget it — the FSRS memory model times it from your own answers: sooner for the hard ones, weeks later for the easy ones. Recalling it (not re-reading it) is what makes it stick."),
        ),
      );
      const tabs = h(
        "div",
        { class: "seg mt" },
        h("button", { class: tab === "cards" ? "on" : "", onclick: () => goTab("cards") }, `FLASHCARDS · ${dueCards.length}`),
        h("button", { class: tab === "matches" ? "on" : "", onclick: () => goTab("matches") }, `REMATCHES · ${dueMatches.length}`),
        h("button", { class: tab === "templates" ? "on" : "", onclick: () => goTab("templates") }, `TEMPLATES · ${dueTpl.length}`),
        ups.length || tab === "upsolve" ? h("button", { class: tab === "upsolve" ? "on" : "", onclick: () => goTab("upsolve") }, `UPSOLVE · ${dueUps.length}`) : null, // only while a contest's misses wait
      );
      root.appendChild(tabs);
      if (held) {
        const parts = [q.held.rematches ? `${q.held.rematches} rematch${q.held.rematches === 1 ? "" : "es"}` : "", q.held.cards ? `${q.held.cards} card${q.held.cards === 1 ? "" : "s"}` : ""].filter(Boolean).join(" and ");
        root.appendChild(
          h(
            "div",
            { class: "feedback feedback--info mt rv-cap" },
            h("div", { class: "label label--cyan" }, `DAILY CAP · ${q.caps.rematches} REMATCHES · ${q.caps.cards} CARDS`),
            h("p", { class: "muted", style: { margin: "6px 0 0", fontSize: "14px" } }, `${parts} ${held === 1 ? "is" : "are"} still due. ${held === 1 ? "It waits" : "They wait"} for tomorrow: FSRS counts the real gap, so a late review costs nothing, and a short daily queue keeps each re-solve cold.`),
            h("div", { class: "row mt-s" }, h("a", { href: "#/review?tab=" + tab + "&all=1", class: "label label--cyan link-tap" }, "SHOW ALL DUE →")),
          ),
        );
      }
      const stage = h("div", { class: "mt-l" });
      root.appendChild(stage);

      if (tab === "matches") renderMatches();
      else if (tab === "templates") renderTemplates();
      else if (tab === "upsolve") renderUpsolves();
      else renderCards(dueCards, false);

      /* ---- upsolves (roadmap #14, research C F9): a mock contest's nearest misses, each straight into Editorial mode ---- */
      function renderUpsolves() {
        const cap = q.caps.rematches;
        stage.appendChild(h("p", { class: "muted rl-intro" }, `Upsolve: when a mock contest ends, the 1–2 misses nearest your rating land here — never one far above you — and so does a missed mock interview. Each opens straight into Editorial mode (staged reveal → re-type it → missing insight), then joins the rematch ladder. They count toward the ${cap}-rematch daily cap and go first: each one is the rematch a missed first attempt gets anyway, so a contest adds no extra load.`));
        if (!ups.length) {
          stage.appendChild(
            h(
              "div",
              { class: "card card--flat empty" },
              h("div", { class: "h2" }, "NO UPSOLVES"),
              h("p", null, "Play a mock contest or a mock interview in Ranked: the misses nearest your rating land here on your next training day."),
              h("button", { class: "btn btn--sm", onclick: () => OPT.go("ranked", { mode: "contest" }) }, "MOCK CONTEST"),
            ),
          );
          return;
        }
        const inQueue = new Set(dueUps.map((x) => x.id));
        const order = { due: 0, held: 1, later: 2 };
        const rows = ups.map((u) => ({ u, st: inQueue.has(u.id) ? "due" : u.isDue ? "held" : "later" })).sort((a, b) => order[a.st] - order[b.st]);
        stage.appendChild(h("div", { class: "grid grid-auto stagger" }, rows.map(({ u, st }) => upsolveCard(u, st))));
      }
      /** a pending upsolve: due (play it), held (today's rematch slots are used) or later (not due yet) */
      function upsolveCard(u, st) {
        const R = OPT.ranked;
        const pid = Number(u.id.slice(2));
        const p = R.problem(pid);
        if (!p) return null;
        const src = upsolveFrom(u, pid); // a mock contest's miss, or a mock interview's
        return h(
          "div",
          { class: `card card--amber rl-due up-card is-${st}` },
          h("div", { class: "row row--between" }, h("span", { class: "display", style: { fontSize: "34px" } }, `#${pid}`), h("span", { class: `chip diff-${p.difficulty}` }, p.difficulty)),
          h("div", { class: "h3" }, p.title),
          h("div", { class: "muted", style: { fontSize: "14px" } }, `${src.what}${src.when ? ` · ${R.dayWord(src.when)}` : ""} · ${src.how}`),
          R.ladderPips(u.id),
          h(
            "div",
            { class: "rl-actions" },
            st === "due"
              ? [
                  h("button", { class: "btn btn--amber btn--sm btn--block", onclick: () => OPT.go("ranked", { pid, rematch: 1, upsolve: 1 }) }, "UPSOLVE · EDITORIAL MODE"),
                  h("div", { class: "muted rl-note" }, "Staged reveal → re-type it from a blank editor → the one thing you didn't see. Then it's a rematch like any other."),
                ]
              : st === "held"
                ? h("div", { class: "label label--amber" }, `WAITS FOR TOMORROW · TODAY'S ${q.caps.rematches} REMATCH SLOTS ARE USED`)
                : [h("div", { class: "label label--amber" }, `DUE ${R.dayWord(u.due).toUpperCase()}`), h("div", { class: "muted rl-note" }, src.why(u.due))],
          ),
        );
      }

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

      /* ---- rematches: the ladder (research C F6) — due rematches, retired problems, interval calibration ---- */
      function renderMatches() {
        const L = OPT.srs.LADDER;
        stage.appendChild(h("p", { class: "muted rl-intro" }, `The rematch ladder: ${L.RUNGS} clean rematches (no hints), each on a different day, retire a problem. A miss restarts its ladder; a pass that needed help holds it.`));
        const heldUps = ups.filter((u) => u.isDue && !dueUps.some((x) => x.id === u.id)).length;
        const heldMatches = q.held.rematches - heldUps; // plain rematches the cap left for tomorrow
        if (!dueMatches.length && !showAll && heldMatches > 0 && dueUps.length)
          stage.appendChild(h("div", { class: "card card--flat empty" }, h("div", { class: "h2" }, "UPSOLVES GO FIRST"), h("p", null, `${dueUps.length === 1 ? "Your upsolve takes today's last rematch slot" : `Your upsolves take today's ${dueUps.length} rematch slots`}. ${heldMatches} due rematch${heldMatches === 1 ? " waits" : "es wait"} for tomorrow — FSRS counts the real gap, so a late review costs nothing.`), h("button", { class: "btn btn--sm btn--amber", onclick: () => goTab("upsolve") }, "UPSOLVE")));
        else if (!dueMatches.length && !showAll && heldMatches > 0) stage.appendChild(h("div", { class: "card card--flat empty" }, h("div", { class: "h2" }, "TODAY'S REMATCHES ARE DONE"), h("p", null, `${q.done.rematches} rematch${q.done.rematches === 1 ? "" : "es"} today. The rest wait for tomorrow.`)));
        else if (!dueMatches.length) stage.appendChild(h("div", { class: "card card--flat empty" }, h("div", { class: "h2" }, "NO REMATCHES DUE"), h("p", null, "Every ranked match schedules its own rematch. Keep playing.")));
        else stage.appendChild(h("div", { class: "grid grid-auto stagger" }, dueMatches.map(dueCard)));
        stage.appendChild(h("div", { class: "grid grid-2 mt-l rl-panels" }, retiredCard(), calibrationCard()));
      }
      function dueCard(it) {
        const pid = Number(it.id.slice(2));
        const p = OPT.ranked.problem(pid);
        if (!p) return null;
        const last = S().matches.filter((m) => m.pid === pid || m.siblingOf === pid).slice(-1)[0];
        const sib = OPT.ranked.siblingOffer(pid);
        const outcome = last ? (OPT.ranked.OUTCOMES.find((o) => o.id === last.outcome) || {}).label || last.outcome : "";
        return h(
          "div",
          { class: "card card--cyan rl-due" },
          h("div", { class: "row row--between" }, h("span", { class: "display", style: { fontSize: "34px" } }, `#${pid}`), h("span", { class: `chip diff-${p.difficulty}` }, p.difficulty)),
          h("div", { class: "h3" }, p.title),
          last ? h("div", { class: "muted", style: { fontSize: "14px" } }, `Last: ${outcome}${last.siblingOf === pid ? ` (as sibling #${last.pid})` : ""} · ${OPT.util.timeAgo(last.t)}`) : null,
          OPT.ranked.ladderPips(it.id),
          h(
            "div",
            { class: "rl-actions" },
            h("button", { class: "btn btn--cyan btn--sm btn--block", onclick: () => OPT.go("ranked", { pid, rematch: 1 }) }, "REMATCH · UNRATED"),
            sib ? h("button", { class: "btn btn--dark btn--sm btn--block", onclick: () => OPT.go("ranked", { pid, rematch: 1, sibling: 1 }) }, "PLAY A SIBLING INSTEAD") : null,
            sib ? h("div", { class: "muted rl-note" }, "An unseen problem with the same pattern. It counts as this rematch.") : null,
          ),
        );
      }
      function retiredCard() {
        const rows = OPT.srs
          .retired("p:")
          .map((it) => ({ it, p: OPT.ranked.problem(Number(it.id.slice(2))) }))
          .filter((x) => x.p);
        const box = h("div", { class: "card card--flat", style: { borderTop: "3px solid var(--mint)" } }, h("div", { class: "row row--between" }, h("div", { class: "label label--mint" }, "RETIRED"), h("span", { class: "label" }, String(rows.length))));
        if (!rows.length) {
          box.appendChild(h("p", { class: "muted rl-note" }, `Nothing retired yet. ${OPT.srs.LADDER.RUNGS} clean rematches on different days retire a problem: it leaves the queue, and you can bring it back any time.`));
          return box;
        }
        box.appendChild(
          h(
            "div",
            { class: "rl-list" },
            rows.map(({ it, p }) =>
              h(
                "div",
                { class: "rl-row" },
                h("span", { class: "rl-num" }, `#${p.id}`),
                h("div", { class: "rl-name" }, h("div", { class: "rl-title" }, p.title), h("div", { class: "label" }, `RETIRED ${it.retiredOn || ""}`)),
                OPT.ranked.ladderPips(it.id),
                h("button", { class: "btn btn--sm btn--ghost", onclick: () => OPT.ranked.confirmUnretire(it.id, () => OPT.go("review", { tab: "matches" })) }, "UN-RETIRE"),
              ),
            ),
          ),
        );
        return box;
      }
      function calibrationCard() {
        const c = OPT.srs.calibration();
        const tone = c.mult < 1 ? "amber" : c.mult > 1 ? "mint" : "";
        return h(
          "div",
          { class: "card card--flat", style: { borderTop: "3px solid var(--cyan)" } },
          h("div", { class: "row row--between" }, h("div", { class: "label label--cyan" }, "REMATCH INTERVALS"), h("span", { class: "label" }, c.last ? `LAST CHECK ${c.last.day}` : "NO CHECK YET")),
          h("div", { class: `display rl-big ${tone}`, title: "Multiplier on every new rematch interval" }, `×${c.mult.toFixed(2)}`),
          h("p", { class: "muted rl-note" }, c.note),
          h("div", { class: "row row--between mt-s" }, h("span", { class: "label" }, "NEXT CHECK"), h("span", { class: "label" }, `${c.pending} / ${c.window} REMATCHES`)),
          h("div", { class: "bar bar--thin mt-s" }, h("i", { style: { width: `${Math.min(100, (c.pending / c.window) * 100)}%`, "--c": "var(--cyan)" } })),
        );
      }

      function renderCards(queue, ahead) {
        stage.innerHTML = "";
        if (!queue.length && !ahead && !showAll && q.held.cards) {
          stage.appendChild(h("div", { class: "card card--flat empty" }, h("div", { class: "h2" }, "TODAY'S CARDS ARE DONE"), h("p", null, `${q.done.cards} card${q.done.cards === 1 ? "" : "s"} today. The rest wait for tomorrow.`)));
          return;
        }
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
          if (dueUps.length) controls.appendChild(h("button", { class: "btn btn--amber", onclick: () => OPT.go("review", { tab: "upsolve" }) }, `${dueUps.length} UPSOLVE${dueUps.length === 1 ? "" : "S"}`));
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
