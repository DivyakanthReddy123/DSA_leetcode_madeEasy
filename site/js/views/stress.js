/* =====================================================================
   RANGE · LAB 04 — STRESS TEST LAB
   The top-coder habit (docs/TOP_CODER_ROI.md §1.7): an obviously-correct
   BRUTE force + a GENERATOR of tiny random inputs, diffed against your
   FAST solution. Sizes go up from 1, so the first mismatch is the
   smallest failing input the generator can reach. Each preset ships one
   realistic bug (verified: tools/check_stress.py, same driver).
   Mounted by js/views/range.js: OPT.stressLab(root, {ctx, labHeader, sfx}).
   Python runs through OPT.pyrun (the Boss Raid judge worker).
   ===================================================================== */
(function () {
  "use strict";
  const { h } = OPT.util;
  const inline = (t) => OPT.ui.inlineCode(t || "");
  const PRESETS = () => OPT_DATA.stress || [];
  const CUSTOM = () => OPT_DATA.stressCustom;
  const DRIVER = () => (OPT_DATA.stressDriver || []).join("\n");
  const ROLES = [
    { key: "gen", label: "GENERATOR", sub: "gen(rng, n) → one random input of size n", rows: 5 },
    { key: "brute", label: "BRUTE FORCE · THE ORACLE", sub: "obviously correct — slow is fine", rows: 9 },
    { key: "fast", label: "FAST · YOUR SOLUTION", sub: "the code under test", rows: 9 },
  ];
  const MAXNS = [4, 6, 8, 10];
  const PERS = [30, 100, 200];
  const TIME_MS = 15000;
  const SESSION = { pid: null, edits: {}, maxn: 8, per: 100, seed: 1 + Math.floor(Math.random() * 99999) };

  const stats = () => (OPT.store.state.range && OPT.store.state.range.stress) || {};
  function saveStats(fn) {
    OPT.store.update((s) => {
      s.range = s.range || {};
      const r = (s.range.stress = s.range.stress || {});
      r.runs = r.runs || 0;
      r.tests = r.tests || 0;
      r.found = r.found || {};
      r.fixed = r.fixed || {};
      fn(r);
    });
  }
  /** for the Range hub card */
  OPT.stressStats = () => {
    const r = stats();
    const fixed = PRESETS().filter((p) => (r.fixed || {})[p.id]).length;
    return { fixed, total: PRESETS().length, runs: r.runs || 0, tests: r.tests || 0 };
  };

  OPT.stressLab = function (root, env) {
    const { ctx, labHeader, sfx } = env;
    const all = () => PRESETS().concat([CUSTOM()]);
    let P = all().find((p) => p.id === SESSION.pid) || PRESETS()[0];
    let busy = false;
    const editors = {};

    const picker = h("div", { class: "st-picks" });
    const taskBox = h("div", { class: "st-task" });
    const pyLine = h("div", { class: "st-py" });
    const result = h("div", { class: "st-result", "aria-live": "polite" });
    const runBtn = h("button", { class: "btn st-run", onclick: () => run(), title: "Run (Ctrl+Enter)" }, "RUN STRESS TEST ▶");
    const seedChip = h("span", { class: "chip" });
    const seg = (vals, cur, fmt, onPick) =>
      h(
        "div",
        { class: "seg st-seg" },
        vals.map((v) =>
          h(
            "button",
            {
              class: v === cur ? "on" : "",
              onclick: (e) => {
                sfx("click");
                Array.from(e.currentTarget.parentNode.children).forEach((b) => b.classList.toggle("on", b === e.currentTarget));
                onPick(v);
              },
            },
            fmt(v),
          ),
        ),
      );
    const code = () => SESSION.edits[P.id] || (SESSION.edits[P.id] = { gen: P.gen.join("\n"), brute: P.brute.join("\n"), fast: P.fast.join("\n") });

    root.appendChild(labHeader("stress"));
    root.appendChild(
      h(
        "p",
        { class: "lead rg-lead" },
        "Write an obviously-correct BRUTE force, a GENERATOR of tiny random inputs, and diff both against your FAST solution — hundreds of tests in a second. Sizes go up from 1, so the first mismatch is the smallest failing input the generator can find. Each preset hides one realistic bug: find it, fix FAST, run again.",
      ),
    );
    const editorCards = ROLES.map((r) => {
      const ta = h("textarea", { class: "st-code", spellcheck: "false", autocomplete: "off", autocapitalize: "off", wrap: "off", rows: r.rows, "aria-label": r.label });
      ta.addEventListener("input", () => (code()[r.key] = ta.value));
      ta.addEventListener("keydown", (e) => {
        if (e.key === "Tab" && !e.shiftKey) {
          e.preventDefault();
          ta.setRangeText("    ", ta.selectionStart, ta.selectionEnd, "end");
          code()[r.key] = ta.value;
        }
      });
      editors[r.key] = ta;
      return h("div", { class: `card card--flat st-ed st-ed--${r.key}` }, h("div", { class: "row row--between" }, h("span", { class: `label ${r.key === "fast" ? "label--red" : r.key === "brute" ? "label--mint" : "label--cyan"}` }, r.label), h("span", { class: "muted st-edsub" }, r.sub)), ta);
    });
    root.appendChild(
      h(
        "div",
        { class: "st-grid" },
        h(
          "div",
          { class: "st-side" },
          h("div", { class: "card card--flat" }, h("div", { class: "label label--red" }, "PICK A TARGET"), picker),
          h("div", { class: "card card--flat" }, taskBox),
          h(
            "div",
            { class: "card card--flat st-loop" },
            h("div", { class: "label label--amber" }, "THE LOOP"),
            h(
              "ol",
              null,
              h("li", null, h("b", null, "Brute force first"), " — the simplest code that's obviously right. It's your oracle."),
              h("li", null, h("b", null, "Tiny random inputs"), " — sizes 1, 2, 3… so a failure is small enough to trace by hand."),
              h("li", null, h("b", null, "Diff"), " — the first input where FAST ≠ BRUTE is your bug report."),
              h("li", null, h("b", null, "Fix, re-run"), " — until hundreds of tests pass. Then submit."),
            ),
          ),
        ),
        h(
          "div",
          { class: "st-main" },
          h(
            "div",
            { class: "card card--flat st-bar" },
            h("div", { class: "row", style: { gap: "10px" } }, runBtn, h("button", { class: "btn btn--ghost btn--sm", onclick: () => resetCode() }, "RESET CODE")),
            h(
              "div",
              { class: "row st-opts", style: { gap: "14px" } },
              h("div", null, h("div", { class: "label" }, "SIZES 1…n"), seg(MAXNS, SESSION.maxn, (v) => `n ≤ ${v}`, (v) => (SESSION.maxn = v))),
              h("div", null, h("div", { class: "label" }, "TESTS PER SIZE"), seg(PERS, SESSION.per, String, (v) => (SESSION.per = v))),
              h(
                "div",
                null,
                h("div", { class: "label" }, "SEED"),
                h(
                  "div",
                  { class: "row", style: { gap: "8px" } },
                  seedChip,
                  h(
                    "button",
                    {
                      class: "btn btn--dark btn--sm",
                      onclick: () => {
                        sfx("click");
                        SESSION.seed = 1 + Math.floor(Math.random() * 99999);
                        paintSeed();
                      },
                    },
                    "NEW",
                  ),
                ),
              ),
            ),
            pyLine,
          ),
          result,
          editorCards,
        ),
      ),
    );

    function paintSeed() {
      seedChip.textContent = `#${SESSION.seed}`;
    }
    function status(p) {
      const r = stats();
      if (p.id === "custom") return null;
      if ((r.fixed || {})[p.id]) return h("span", { class: "chip chip--mint" }, "FIXED");
      if ((r.found || {})[p.id]) return h("span", { class: "chip chip--amber" }, "BUG FOUND");
      return h("span", { class: "chip" }, "BUGGED");
    }
    function paintPicker() {
      picker.replaceChildren(
        ...all().map((p) =>
          h(
            "button",
            {
              class: `st-pick${p === P ? " on" : ""}`,
              onclick: () => {
                if (p === P || busy) return;
                sfx("select");
                P = p;
                SESSION.pid = p.id;
                load();
              },
            },
            h("span", { class: "st-pick-name" }, p.title),
            status(p),
          ),
        ),
      );
    }
    function paintTask() {
      const r = stats();
      const fixed = (r.fixed || {})[P.id];
      const hintBtn = P.hint
        ? h(
            "button",
            {
              class: "btn btn--ghost btn--sm",
              onclick: (e) => {
                sfx("select");
                e.currentTarget.replaceWith(h("div", { class: "feedback feedback--info" }, h("div", { class: "label label--cyan" }, "HINT"), h("div", { class: "mt-s", html: inline(P.hint) })));
              },
            },
            "HINT",
          )
        : null;
      taskBox.replaceChildren(...[
        h("div", { class: "h3" }, P.title),
        h("p", { class: "st-tasktxt", html: inline(P.task) }),
        P.id === "custom" ? null : h("div", { class: "row", style: { gap: "8px" } }, hintBtn),
        fixed && P.lesson ? h("div", { class: "feedback feedback--good mt" }, h("div", { class: "label label--mint" }, "THE LESSON"), h("div", { class: "mt-s", html: inline(P.lesson) })) : null,
        fixed && P.fixed ? h("details", { class: "st-fix mt-s" }, h("summary", null, h("span", { class: "label" }, "ONE CORRECT FAST")), OPT.ui.code(P.fixed.join("\n"))) : null,
      ].filter(Boolean));
    }
    function load() {
      const c = code();
      ROLES.forEach((r) => (editors[r.key].value = c[r.key]));
      paintPicker();
      paintTask();
      paintSeed();
      result.replaceChildren(h("div", { class: "muted st-idle" }, P.id === "custom" ? "Write all three functions, then RUN STRESS TEST." : "FAST has one bug. Press RUN STRESS TEST and let the brute force find it for you."));
      result.className = "st-result";
    }
    function resetCode() {
      if (busy) return;
      sfx("whoosh");
      delete SESSION.edits[P.id];
      load();
    }
    function paintPy() {
      const R = OPT.pyrun;
      const pct = R.progress();
      pyLine.replaceChildren(...[h("span", { class: `st-dot st-dot--${R.state}` }), h("span", { class: "st-pytxt" }, R.statusText()), R.state === "loading" ? h("span", { class: "bar bar--thin st-pybar" }, h("i", { style: { width: `${Math.round(pct * 100)}%`, "--c": "var(--cyan)" } })) : null].filter(Boolean));
    }
    const off = OPT.pyrun.on(paintPy);
    ctx.add(off);
    paintPy();

    function row(label, value, cls) {
      return h("div", { class: "st-diffrow" }, h("span", { class: "label" }, label), h("code", { class: `st-val ${cls || ""}` }, value));
    }
    function errBox(title, e, extra) {
      return h(
        "div",
        null,
        h("div", { class: "st-verdict st-verdict--bad" }, title),
        extra || null,
        e ? row("ERROR", `${e.type}: ${e.msg}${e.line ? `  (line ${e.line} of ${e.where.toUpperCase()})` : ""}`, "red") : null,
      );
    }
    async function run() {
      if (busy) return;
      const c = code();
      busy = true;
      runBtn.disabled = true;
      sfx("lock");
      result.className = "st-result is-running";
      result.replaceChildren(h("div", { class: "label label--cyan pulse" }, OPT.pyrun.state === "ready" ? `FIRING ${SESSION.maxn * SESSION.per} TESTS…` : "LOADING PYTHON…"));
      const cfg = { gen: c.gen, brute: c.brute, fast: c.fast, seed: SESSION.seed, maxn: SESSION.maxn, per: SESSION.per };
      const t0 = performance.now();
      const r = await OPT.pyrun.runJSON(DRIVER(), JSON.stringify(cfg), TIME_MS);
      busy = false;
      if (ctx.dead) return;
      runBtn.disabled = false;
      show(r, (performance.now() - t0) / 1000);
    }
    function show(r, secs) {
      const pid = P.id;
      result.className = "st-result";
      if (r.kind === "unavailable") return result.replaceChildren(errBox("PYTHON DIDN'T LOAD", null, h("p", { class: "muted" }, r.msg)));
      if (r.kind === "timeout") {
        sfx("wrong");
        result.className = "st-result is-bad";
        return result.replaceChildren(errBox(`TIME LIMIT · ${TIME_MS / 1000} S`, null, h("p", { class: "muted" }, "Something never finished: an infinite loop, or a brute force that's too slow for these sizes (try a smaller n). Python was restarted.")));
      }
      if (r.kind === "crash" || r.kind === "killed") return result.replaceChildren(errBox("PYTHON CRASHED", null, h("p", { class: "muted" }, OPT.pyrun.crashText(r.msg))));
      if (r.kind === "error") return result.replaceChildren(errBox("THE RUNNER FAILED", null, h("pre", { class: "code" }, (r.res && r.res.error && r.res.error.trace) || "no output")));
      const d = r.data;
      saveStats((s) => {
        s.runs++;
        s.tests += d.tests || d.test || 0;
      });
      if (d.ok) {
        sfx("match");
        result.className = "st-result is-good";
        const r0 = stats();
        const wasFound = !!(r0.found || {})[pid];
        const firstFix = pid !== "custom" && !(r0.fixed || {})[pid];
        if (firstFix) {
          saveStats((s) => (s.fixed[pid] = Date.now()));
          OPT.player.addXP(wasFound ? 30 : 20, "range: stress fix");
          OPT.player.log("range");
          OPT.ui.toast("BUG FIXED", "mint", 3200, wasFound ? "Found by the stress test, fixed by you. That's the loop." : "Fixed before the stress test even caught it.");
          OPT.player.award("range_stress_fix", "STRESS TESTED", "Fixed a bug your own stress test found.");
          if (PRESETS().every((p) => (stats().fixed || {})[p.id])) OPT.player.award("range_stress_all", "FUZZER", "Fixed every Stress Test Lab target.");
        } else if (pid === "custom") OPT.player.log("range");
        result.replaceChildren(h("div", { class: "st-verdict st-verdict--good" }, `✓ ${d.tests} TESTS PASSED`), h("div", { class: "muted" }, `Sizes 1…${d.maxn} · seed #${SESSION.seed} · ${secs.toFixed(1)} s. ${firstFix ? "+" + (wasFound ? 30 : 20) + " XP." : ""} Try a new seed or bigger sizes before you trust it completely.`));
        paintPicker();
        paintTask();
        return;
      }
      if (d.stage === "load") {
        sfx("wrong");
        result.className = "st-result is-bad";
        return result.replaceChildren(errBox(`${d.error.where.toUpperCase()} DIDN'T LOAD`, d.error));
      }
      if (d.stage === "gen" || d.stage === "brute") {
        sfx("wrong");
        result.className = "st-result is-bad";
        return result.replaceChildren(errBox(d.stage === "gen" ? `THE GENERATOR CRASHED AT SIZE ${d.n}` : `THE BRUTE FORCE CRASHED AT SIZE ${d.n}`, d.error, d.input ? row("INPUT", d.input) : h("p", { class: "muted" }, "Fix the oracle first — a stress test is only as good as its brute force.")));
      }
      // FAST disagreed with (or crashed on) the brute force
      sfx("boom");
      result.className = "st-result is-bad";
      const first = pid !== "custom" && !(stats().found || {})[pid];
      if (first) {
        saveStats((s) => (s.found[pid] = Date.now()));
        OPT.player.addXP(10, "range: stress caught");
      }
      result.replaceChildren(
        h("div", { class: "st-verdict st-verdict--bad" }, d.kind === "crash" ? `✗ FAST CRASHED · TEST #${d.test} · SIZE ${d.n}` : `✗ MISMATCH · TEST #${d.test} · SIZE ${d.n}`),
        h(
          "div",
          { class: "st-diff" },
          row("INPUT", d.input),
          row("BRUTE", d.want, "mint"),
          d.kind === "crash" ? row("FAST", `${d.error.type}: ${d.error.msg}${d.error.line ? `  (line ${d.error.line})` : ""}`, "red") : row("FAST", d.got, "red"),
        ),
        h("p", { class: "muted st-note" }, `${d.n > 2 ? `Sizes 1…${d.n - 1} all passed, so this is` : d.n === 2 ? "Size 1 passed, so this is" : "This is"} the smallest failing size the generator reached. Trace FAST on this input by hand${first ? " · bug found +10 XP" : ""}.`),
      );
      paintPicker();
    }

    ctx.on(document, "keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        run();
      }
    });
    load();
  };
})();
