/* =====================================================================
   BOSS RAIDS — one genuinely hard contest problem, climbed through 4–6
   rungs that each add ONE idea, until the boss is beatable.

   Routes   #/raids                     hub
            #/raids?sample=1            hub + the dev sample raid
            #/raids?id=<id>             THE WALL · GUT CHECK · THE CLIMB
            #/raids?id=<id>&rung=<rid>  one rung
            #/raids?id=<id>&fight=1     ALL TOGETHER · BOSS FIGHT (judge)
   Data     OPT_DATA.raids — data/raids/*.js, contract in data/raids/SCHEMA.md
            (engine-optional extras: raid.sample)
   State    OPT.store.state.raids[<id>] — created lazily, wiped by RESET
   Judge    js/raid-runner.worker.js — Pyodide in a killable module worker
   ===================================================================== */
(function () {
  "use strict";
  const U = OPT.util;
  const { h, clamp } = U;
  const IC = (s) => OPT.ui.inlineCode(String(s == null ? "" : s));
  const sfx = (n) => OPT.sfx.play(n);
  const S = () => OPT.store.state;
  const pad2 = (n) => String(n).padStart(2, "0");
  const many = (n, one, more) => `${n} ${n === 1 ? one : more || one + "S"}`;

  /* ---------------- tuning ---------------- */
  const HINT_CAP = [1, 0.75, 0.55, 0.35]; // same ladder as RANKED
  const REVEAL_CAP = 0.2; // a revealed rung pays 20 %
  const MISS_STEP = 0.1; // each wrong check −10 % …
  const MISS_FLOOR = 0.5; // … down to 50 %
  const TASK_XP = 15;
  const KILL = { hint: 0.05, reveal: 0.15, finalReveal: 0.4, floor: 0.3 };
  const TEST_TIMEOUT = 10000;
  const OUT_LIMIT = 2 * 1024 * 1024;
  /* Pyodide: the SAME build and CDN path as js/views/range.js, so the browser
     cache is shared. Keep the two in sync. */
  const PYO_VERSION = "314.0.8";
  const PYO_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYO_VERSION}/full/`;
  const PYO_MB = 12.3;
  const WORKER_URL = "js/raid-runner.worker.js";
  const HTTP_OK = /^https?:$/.test(location.protocol);
  const RUNG_COLORS = ["var(--cyan)", "var(--amber)", "var(--violet)", "var(--mint)", "#FF8A5B", "var(--text)"];
  const rungColor = (i) => RUNG_COLORS[Math.max(0, i) % RUNG_COLORS.length];

  const ICON = {
    boss: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 10.4l2.6 2 2.4-3.7 2.4 3.7 2.6-2-1.1 5.3H8.1z" fill="currentColor"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" fill="none" stroke="currentColor" stroke-width="2"/><path class="rd-shackle" d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="11" y="14.5" width="2" height="3" fill="currentColor"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="3"/></svg>',
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
    wall: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 8h40v32H4zM4 18.7h40M4 29.3h40M17 8v10.7M31 8v10.7M10 18.7v10.6M24 18.7v10.6M38 18.7v10.6M17 29.3V40M31 29.3V40" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
    climb: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 44V4M34 44V4M14 12h20M14 22h20M14 32h20" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M24 40l-6-6M24 40l6-6" fill="none" stroke="currentColor" stroke-width="2.6" transform="rotate(180 24 37)"/></svg>',
    kill: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M24 3v12M24 33v12M3 24h12M33 24h12" stroke="currentColor" stroke-width="2.6"/><circle cx="24" cy="24" r="3.5" fill="currentColor"/></svg>',
  };
  const icon = (name, cls) => h("span", { class: `rd-ic ${cls || ""}`, html: ICON[name] || "" });

  /* ================================================================== *
   * Data + state                                                        *
   * ================================================================== */
  const valid = (r) => r && typeof r === "object" && r.id && r.boss && Array.isArray(r.rungs) && r.rungs.length > 0;
  function allRaids() {
    const o = (OPT.data && OPT.data.raids) || {};
    return Object.keys(o)
      .map((k) => o[k])
      .filter(valid)
      .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999) || String(a.id).localeCompare(String(b.id)));
  }
  const realRaids = () => allRaids().filter((r) => !r.sample);
  const getRaid = (id) => allRaids().find((r) => r.id === id) || null;

  /** read-only view of this raid's save (may be null) */
  function rs(id) {
    const all = S().raids;
    return (all && all[id]) || null;
  }
  /** the only writer: creates state.raids and the raid entry lazily */
  function up(id, fn) {
    OPT.store.update((s) => {
      s.raids = s.raids || {};
      const r = (s.raids[id] = s.raids[id] || {});
      r.rungs = r.rungs || {};
      fn(r, s);
    });
  }
  function rungSt(id, rid) {
    const r = rs(id);
    return (r && r.rungs && r.rungs[rid]) || {};
  }
  function upRung(id, rid, fn) {
    up(id, (r) => fn((r.rungs[rid] = r.rungs[rid] || {}), r));
  }

  /** everything the UI needs to know about one raid's progress */
  function prog(raid) {
    const r = rs(raid.id) || {};
    const rr = r.rungs || {};
    const n = raid.rungs.length;
    let cleared = 0;
    while (cleared < n && rr[raid.rungs[cleared].id] && rr[raid.rungs[cleared].id].cleared) cleared++;
    let hints = 0;
    let reveals = 0;
    let xp = 0;
    raid.rungs.forEach((g) => {
      const x = rr[g.id];
      if (!x) return;
      hints += x.hints || 0;
      reveals += x.revealed ? 1 : 0;
      xp += x.xp || 0;
    });
    const boss = r.boss || {};
    const defeated = !!boss.defeated;
    const started = cleared > 0 || r.pretest != null || hints > 0 || !!boss.attempts;
    return {
      n,
      cleared,
      allClear: cleared >= n,
      hints,
      reveals,
      xp: xp + (boss.xp || 0),
      finalRevealed: !!boss.revealed,
      defeated,
      boss,
      pretest: r.pretest,
      status: defeated ? "DEFEATED" : started ? "CLIMBING" : "NEW",
    };
  }

  function rungXP(rung, x, revealed) {
    const base = Number(rung.xp) || 40;
    let f = HINT_CAP[clamp(x.hints || 0, 0, 3)];
    f = Math.min(f, Math.max(MISS_FLOOR, 1 - MISS_STEP * (x.misses || 0)));
    if (revealed) f = Math.min(f, REVEAL_CAP);
    return Math.max(1, Math.round(base * f));
  }
  function killFactor(P) {
    return clamp(1 - KILL.hint * P.hints - KILL.reveal * P.reveals - (P.finalRevealed ? KILL.finalReveal : 0), KILL.floor, 1);
  }

  /* ---------------- links ---------------- */
  const qs = (p) => "#/raids" + (p && Object.keys(p).length ? "?" + new URLSearchParams(p).toString() : "");
  const hubHref = (raid) => qs(raid && raid.sample && realRaids().length ? { sample: "1" } : null);
  const raidHref = (raid) => qs({ id: raid.id });
  const rungHref = (raid, rung) => qs({ id: raid.id, rung: rung.id });
  const fightHref = (raid) => qs({ id: raid.id, fight: "1" });
  const nav = (href) => {
    if (location.hash === href) OPT.bus.emit("route", OPT.parseHash());
    else location.hash = href;
  };

  /* ---------------- dev sample ---------------- */
  let samplePromise = null;
  function loadSample() {
    if (OPT.data.raids && OPT.data.raids.sample) return Promise.resolve(true);
    if (samplePromise) return samplePromise;
    samplePromise = new Promise((resolve) => {
      const sc = document.createElement("script");
      sc.src = "data/raids/_sample.js";
      sc.async = true;
      sc.onload = () => resolve(!!(OPT.data.raids && OPT.data.raids.sample));
      sc.onerror = () => {
        samplePromise = null;
        resolve(false);
      };
      document.head.appendChild(sc);
    });
    return samplePromise;
  }

  /* ================================================================== *
   * Text helpers                                                        *
   * ================================================================== */
  const NUM_RE = /(^|[^\w&#;])(\d(?:[\d,.]*\d)?(?:\s?[×x]\s?10)?[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ᴺⁿᵏᵐ]*(?:\^\(?[\w+-]+\)?)?)/g;
  /** escape + `code` spans, then optional big numbers / rung chips (never inside code) */
  function rich(s, opts) {
    return String(s == null ? "" : s)
      .split(/(`[^`]+`)/)
      .map((p) => {
        if (p.length > 1 && p[0] === "`" && p[p.length - 1] === "`") return `<code>${U.escape(p.slice(1, -1))}</code>`;
        let t = U.escape(p);
        if (opts && opts.nums) t = t.replace(NUM_RE, (m, pre, num) => `${pre}<b class="rd-big">${num}</b>`);
        if (opts && opts.raid) t = rungify(t, opts.raid);
        return t;
      })
      .join("");
  }
  function rungify(t, raid) {
    const ids = new Map(raid.rungs.map((g, i) => [String(g.id).toLowerCase(), i]));
    return t.replace(/\b(?:[Rr]ung\s+)?([Rr]\d{1,2})\b|\b[Rr]ung\s+(\d{1,2})\b/g, (m, id, num) => {
      const i = id ? ids.get(id.toLowerCase()) : Number(num) - 1;
      if (i == null || !(i >= 0 && i < raid.rungs.length)) return m;
      return `<span class="rd-rref" style="--rc:${rungColor(i)}" title="Rung ${i + 1}: ${U.escape(raid.rungs[i].title || "")}">R${i + 1}</span>`;
    });
  }
  function hashStr(s) {
    let x = 2166136261;
    for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
    return x >>> 0;
  }
  const norm = (s) => String(s == null ? "" : s).trim().replace(/\s+/g, " ").toLowerCase();
  function asNum(s) {
    const t = s.replace(/[,_](?=\d{3}(?!\d))/g, "");
    return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t) ? t : null;
  }
  /** "type a value" comparison: trimmed, case-insensitive, numbers numerically */
  function sameAnswer(got, want) {
    const a = norm(got);
    const b = norm(want);
    if (!a) return false;
    if (a === b || a.replace(/\s+/g, "") === b.replace(/\s+/g, "")) return true;
    const x = asNum(a);
    const y = asNum(b);
    if (x === null || y === null) return false;
    if (/^[+-]?\d+$/.test(x) && /^[+-]?\d+$/.test(y)) {
      try {
        return BigInt(x) === BigInt(y);
      } catch (e) {
        return false;
      }
    }
    const p = Number(x);
    const q = Number(y);
    return p === q || Math.abs(p - q) <= 1e-9 * Math.max(1, Math.abs(q));
  }

  /* ================================================================== *
   * Small UI pieces                                                     *
   * ================================================================== */
  function ratingChip(raid) {
    const r = Number(raid.boss.rating) || 0;
    const t = OPT.elo.tierOf(r).tier;
    return h("span", { class: "chip rd-rate", style: { "--c": t.color }, title: raid.boss.ratingNote || `Rating ${r}` }, raid.boss.ratingIsEstimate ? [`≈${r} `, h("small", { class: "rd-est" }, "EST."), ` · ${t.name}`] : `${r} · ${t.name}`);
  }
  function topicChip(raid) {
    const t = OPT.topic(raid.topic || "foundations");
    return h("span", { class: "chip", style: { "--c": t.color } }, t.name);
  }
  function statusChip(P) {
    if (P.status === "DEFEATED") return h("span", { class: "chip chip--mint chip--solid rd-status" }, icon("check"), "DEFEATED");
    if (P.status === "CLIMBING") return h("span", { class: "chip chip--amber rd-status" }, "CLIMBING");
    return h("span", { class: "chip chip--cyan rd-status" }, "NEW");
  }
  function pips(raid, P) {
    return h(
      "div",
      { class: "rd-pips", role: "img", "aria-label": `${P.cleared} of ${P.n} rungs cleared${P.defeated ? ", boss defeated" : ""}` },
      raid.rungs.map((g, i) => h("i", { class: `rd-pip ${i < P.cleared ? "on" : i === P.cleared ? "cur" : ""}` })),
      h("b", { class: `rd-pip-link ${P.allClear ? "on" : ""}` }),
      h("span", { class: `rd-pip-boss ${P.defeated ? "on" : P.allClear ? "cur" : ""}`, html: ICON.boss }),
    );
  }
  function copyBtn(getText, label) {
    return h(
      "button",
      {
        class: "rd-mini",
        type: "button",
        onclick: async () => {
          const ok = await U.copy(typeof getText === "function" ? getText() : getText);
          sfx("click");
          OPT.ui.toast(ok ? "COPIED" : "COPY FAILED", ok ? "mint" : "red", 1400);
        },
      },
      label || "COPY",
    );
  }
  function panel(label, kind, ...kids) {
    return h("section", { class: `card rd-panel ${kind ? "card--" + kind : ""}` }, label ? h("div", { class: `label ${kind ? "label--" + (kind === "accent" ? "red" : kind) : ""}` }, label) : null, ...kids);
  }
  function feedback(kind, title, html) {
    const lab = kind === "good" ? "mint" : kind === "bad" ? "red" : kind === "warn" ? "amber" : "cyan";
    return h("div", { class: `feedback feedback--${kind === "warn" ? "info" : kind} ${kind === "warn" ? "rd-fb-warn" : ""}` }, h("div", { class: `label label--${lab}` }, title), html ? h("div", { class: "mt-s", html }) : null);
  }
  function flash(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }
  function burstAt(el, colors) {
    if (!el || !el.getBoundingClientRect) return OPT.ui.burst(innerWidth / 2, innerHeight / 2, colors);
    const r = el.getBoundingClientRect();
    OPT.ui.burst(r.left + r.width / 2, clamp(r.top + 30, 40, innerHeight - 40), colors);
  }
  const isTyping = (t) => t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);

  /* ================================================================== *
   * Python runner (Pyodide in a module worker, killable)               *
   * ================================================================== */
  const RUN = {
    state: "idle", // idle | loading | ready | failed
    stage: 0,
    bytes: 0,
    error: "",
    python: "",
    restarts: 0,
    worker: null,
    seq: 0,
    pending: null,
    ready: null,
    _resolve: null,
    _timer: 0,
    _q: false,
    subs: new Set(),
    on(fn) {
      RUN.subs.add(fn);
      return () => RUN.subs.delete(fn);
    },
    emit() {
      RUN.subs.forEach((fn) => {
        try {
          fn(RUN);
        } catch (e) {
          console.error(e);
        }
      });
    },
    set(p) {
      Object.assign(RUN, p);
      RUN.emit();
    },
    load() {
      if (RUN.state === "ready") return Promise.resolve(true);
      if (RUN.state === "loading") return RUN.ready;
      if (!HTTP_OK) {
        RUN.set({ state: "failed", error: "file" });
        return Promise.resolve(false);
      }
      if (typeof Worker === "undefined") {
        RUN.set({ state: "failed", error: "this browser can't run background workers" });
        return Promise.resolve(false);
      }
      RUN.ready = new Promise((res) => (RUN._resolve = res));
      RUN.set({ state: "loading", stage: 1, bytes: 0, error: "" });
      clearTimeout(RUN._timer);
      RUN._timer = setTimeout(() => RUN.state === "loading" && runFail("timed out after 90 s"), 90000);
      let w;
      try {
        w = new Worker(WORKER_URL, { type: "module" });
      } catch (e) {
        runFail((e && e.message) || "couldn't start the worker");
        return RUN.ready;
      }
      RUN.worker = w;
      w.onmessage = (e) => runMsg(w, e.data || {});
      w.onerror = (e) => {
        if (e && e.preventDefault) e.preventDefault();
        if (w !== RUN.worker) return;
        const msg = (e && e.message) || "worker error";
        if (RUN.state === "loading") runFail(msg);
        else runCrash(msg);
      };
      w.postMessage({ type: "init", base: PYO_BASE });
      return RUN.ready;
    },
    /** → {kind:"done", res} | {kind:"timeout"} | {kind:"crash", msg} | {kind:"killed"} */
    run(code, input, ms) {
      if (RUN.state !== "ready" || !RUN.worker) return Promise.resolve({ kind: "crash", msg: "Python isn't ready" });
      const id = ++RUN.seq;
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          if (!RUN.pending || RUN.pending.id !== id) return;
          RUN.pending = null;
          RUN.restarts++;
          RUN.kill();
          resolve({ kind: "timeout" });
        }, ms || TEST_TIMEOUT);
        RUN.pending = { id, resolve, timer };
        RUN.worker.postMessage({ type: "run", id, code, input, limit: OUT_LIMIT });
      });
    },
    kill() {
      if (RUN.worker) {
        try {
          RUN.worker.terminate();
        } catch (e) {}
      }
      RUN.worker = null;
      const p = RUN.pending;
      RUN.pending = null;
      if (p) {
        clearTimeout(p.timer);
        p.resolve({ kind: "killed" });
      }
      clearTimeout(RUN._timer);
      const wasLoading = RUN.state === "loading";
      if (RUN.state !== "failed") RUN.set({ state: "idle", stage: 0, bytes: 0 });
      if (wasLoading && RUN._resolve) RUN._resolve(false);
    },
  };
  function runMsg(w, m) {
    if (w !== RUN.worker) return;
    if (m.type === "stage") RUN.set({ stage: m.stage });
    else if (m.type === "bytes") {
      RUN.bytes = m.loaded;
      if (!RUN._q) {
        RUN._q = true;
        setTimeout(() => {
          RUN._q = false;
          RUN.emit();
        }, 150);
      }
    } else if (m.type === "ready") {
      clearTimeout(RUN._timer);
      RUN.set({ state: "ready", stage: 4, python: m.python || "" });
      RUN._resolve && RUN._resolve(true);
    } else if (m.type === "fail") runFail(m.error);
    else if (m.type === "result") {
      const p = RUN.pending;
      if (!p || p.id !== m.id) return;
      RUN.pending = null;
      clearTimeout(p.timer);
      if (m.crash) {
        p.resolve({ kind: "crash", msg: m.crash });
        RUN.kill(); // Pyodide itself is unwell: a fresh one next run
        return;
      }
      try {
        p.resolve({ kind: "done", res: JSON.parse(m.json) });
      } catch (e) {
        p.resolve({ kind: "crash", msg: "unreadable result from the runner" });
        RUN.kill();
      }
    }
  }
  function runFail(msg) {
    clearTimeout(RUN._timer);
    if (RUN.worker) {
      try {
        RUN.worker.terminate();
      } catch (e) {}
      RUN.worker = null;
    }
    RUN.set({ state: "failed", error: String(msg || "unknown error") });
    RUN._resolve && RUN._resolve(false);
  }
  function runCrash(msg) {
    const p = RUN.pending;
    RUN.pending = null;
    if (p) {
      clearTimeout(p.timer);
      p.resolve({ kind: "crash", msg });
    }
    RUN.kill();
  }

  /* ---------------- judging ---------------- */
  function outLines(s) {
    const lines = String(s == null ? "" : s)
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((l) => l.replace(/\s+$/, ""));
    while (lines.length && lines[lines.length - 1] === "") lines.pop();
    return lines;
  }
  function compareOut(got, want) {
    const a = outLines(got);
    const b = outLines(want);
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) if (a[i] !== b[i]) return { ok: false, line: i + 1, got: a[i], want: b[i] };
    return { ok: true };
  }
  function crashText(msg) {
    if (/stack|recursion/i.test(msg || "")) return "RecursionError: the browser ran out of stack (recursion too deep for the in-browser runner)";
    return "The Python runtime crashed: " + String(msg || "unknown error").split("\n").pop();
  }
  /**
   * Run tests one by one. hooks: cancelled(), onPhase(kind), onStart(i), onResult(i, verdict).
   * Verdict: {v: AC|WA|TLE|RE|SKIP|ERR, ms, …}
   */
  async function judge(code, tests, hooks) {
    const out = [];
    let tles = 0;
    const skipRest = (from, why, v) => {
      for (let j = from; j < tests.length; j++) {
        out[j] = { v: v || "SKIP", why };
        hooks.onResult(j, out[j]);
      }
    };
    for (let i = 0; i < tests.length; i++) {
      if (hooks.cancelled()) {
        skipRest(i, "stopped");
        return { out, python: true, stopped: true };
      }
      if (tles >= 2) {
        skipRest(i, "not run — the judge stopped after two time-outs");
        break;
      }
      if (RUN.state !== "ready") {
        hooks.onPhase(RUN.restarts ? "restart" : "load");
        const ok = await RUN.load();
        if (hooks.cancelled()) {
          skipRest(i, "stopped");
          return { out, python: true, stopped: true };
        }
        if (!ok) {
          skipRest(i, "Python isn't available", "ERR");
          return { out, python: false };
        }
        hooks.onPhase("ready");
      }
      hooks.onStart(i);
      const t = tests[i] || {};
      const r = await RUN.run(code, String(t.input == null ? "" : t.input), TEST_TIMEOUT);
      let v;
      if (r.kind === "timeout") {
        tles++;
        v = { v: "TLE", ms: TEST_TIMEOUT };
      } else if (r.kind === "killed") v = { v: "SKIP", why: "stopped" };
      else if (r.kind === "crash") v = { v: "RE", last: crashText(r.msg), trace: String(r.msg || "") };
      else {
        const res = r.res || {};
        if (!res.ok && res.error) v = { v: "RE", ms: res.ms, last: res.error.last, line: res.error.line, trace: res.error.trace, stdout: res.stdout };
        else {
          const c = compareOut(res.stdout, t.output);
          v = c.ok ? { v: "AC", ms: res.ms, stdout: res.stdout } : { v: "WA", ms: res.ms, line: c.line, got: c.got, want: c.want, stdout: res.stdout, truncated: res.truncated };
        }
        if (res.stderr) v.stderr = res.stderr;
      }
      out[i] = v;
      hooks.onResult(i, v);
    }
    return { out, python: true };
  }

  /* ---------------- Python status pill ---------------- */
  function pyStatus(ctx) {
    const el = h("div", { class: "rd-py", "aria-live": "polite" });
    const paint = () => {
      el.innerHTML = "";
      el.className = `rd-py rd-py--${RUN.state}`;
      const dot = h("i", { class: "rd-py-dot" });
      if (RUN.state === "idle") el.append(dot, h("span", null, RUN.restarts ? "PYTHON WAS STOPPED · IT RESTARTS ON YOUR NEXT RUN" : `PYTHON LOADS ON YOUR FIRST RUN · ~${PYO_MB} MB, CACHED AFTER`));
      else if (RUN.state === "loading") {
        const pct = RUN.stage >= 3 ? 0.97 : clamp(RUN.bytes / (PYO_MB * 1e6), 0.03, 0.95);
        el.append(
          dot,
          h("span", null, `LOADING PYTHON${RUN.bytes ? ` · ${(RUN.bytes / 1e6).toFixed(1)} / ~${PYO_MB} MB` : ""}`),
          h("span", { class: "bar bar--thin rd-py-bar" }, h("i", { style: { width: `${Math.round(pct * 100)}%`, "--c": "var(--cyan)" } })),
        );
      } else if (RUN.state === "ready") el.append(dot, h("span", null, `PYTHON ${RUN.python} READY · ${TEST_TIMEOUT / 1000} S PER TEST`));
      else {
        el.append(
          dot,
          h(
            "span",
            null,
            RUN.error === "file"
              ? "IN-BROWSER JUDGE OFF: THIS PAGE WAS OPENED AS A FILE. START THE SITE WITH PLAY.bat (LOCAL SERVER) TO RUN PYTHON HERE — THE OFFICIAL JUDGE WORKS EITHER WAY."
              : `PYTHON COULDN'T LOAD (${String(RUN.error).slice(0, 80)}). PROBABLY OFFLINE — THE OFFICIAL JUDGE STILL WORKS.`,
          ),
          RUN.error === "file"
            ? null
            : h(
                "button",
                {
                  class: "rd-mini",
                  type: "button",
                  onclick: () => {
                    RUN.set({ state: "idle", error: "" });
                    RUN.load();
                  },
                },
                "RETRY",
              ),
        );
      }
    };
    ctx.subs.push(RUN.on(paint));
    paint();
    return el;
  }

  /* ---------------- results list ---------------- */
  const VWORD = { AC: "ACCEPTED", WA: "WRONG ANSWER", TLE: "TIME LIMIT EXCEEDED", RE: "RUNTIME ERROR", SKIP: "NOT RUN", ERR: "JUDGE UNAVAILABLE" };
  function clip(s, max) {
    s = String(s == null ? "" : s);
    return s.length > max ? s.slice(0, max) + `\n… (${U.fmtInt(s.length - max)} more characters)` : s;
  }
  function headLines(s, n) {
    const L = String(s == null ? "" : s).split("\n");
    return L.length > n ? L.slice(0, n).join("\n") + `\n… (${U.fmtInt(L.length - n)} more lines)` : String(s == null ? "" : s);
  }
  function ioBlock(label, text, cls) {
    return h("div", { class: "rd-io-box" }, h("div", { class: "rd-exio-l" }, label), h("pre", { class: `rd-pre ${cls || ""}` }, text === "" ? " " : text));
  }
  function resultList() {
    const el = h("div", { class: "rd-results" });
    let rows = [];
    function mkRow(i, test, name) {
      const chip = h("span", { class: "rd-vchip rd-v-Q" }, "QUEUED");
      const ms = h("span", { class: "rd-tr-ms" }, "");
      const det = h("div", { class: "rd-tr-det", hidden: true });
      const btn = h(
        "button",
        { class: "rd-tr-btn", type: "button", "aria-expanded": "false", onclick: () => toggle() },
        h("span", { class: "rd-tr-n" }, `#${i + 1}`),
        h("span", { class: "rd-tr-name" }, name),
        ms,
        chip,
        h("span", { class: "rd-tr-car", "aria-hidden": "true" }, "▾"),
      );
      const wrap = h("div", { class: "rd-tr" }, btn, det);
      function toggle(force) {
        const open = force != null ? force : det.hidden;
        det.hidden = !open;
        btn.setAttribute("aria-expanded", String(open));
        wrap.classList.toggle("open", open);
      }
      function setState(state) {
        chip.className = `rd-vchip rd-v-${state}`;
        chip.textContent = state === "RUN" ? "RUNNING" : state;
      }
      function setVerdict(v) {
        setState(v.v);
        chip.textContent = v.v === "SKIP" ? "—" : v.v;
        chip.title = VWORD[v.v] || v.v;
        ms.textContent = v.ms != null && v.v !== "TLE" ? `${Math.round(v.ms)} MS` : v.v === "TLE" ? `> ${TEST_TIMEOUT / 1000} S` : "";
        det.innerHTML = "";
        const input = String(test.input == null ? "" : test.input);
        if (v.v === "WA") {
          det.append(
            h("div", { class: "rd-tr-why" }, h("b", null, `LINE ${v.line}: `), "expected ", h("code", null, v.want == null ? "(nothing)" : v.want || "(empty line)"), " — got ", h("code", null, v.got == null ? "(nothing)" : v.got || "(empty line)")),
            h("div", { class: "rd-io-grid" }, ioBlock("EXPECTED", headLines(test.output, 40), "rd-pre--out"), ioBlock("YOUR OUTPUT", headLines(v.stdout, 40) + (v.truncated ? "\n… (output cut at 2 MB)" : ""), "rd-pre--bad")),
          );
        } else if (v.v === "RE") {
          det.append(
            h("div", { class: "rd-tr-why rd-tr-why--re" }, v.last || "Runtime error", v.line ? h("span", { class: "muted" }, ` · line ${v.line}`) : null),
            v.trace && v.trace !== v.last ? h("pre", { class: "rd-pre rd-pre--bad" }, clip(v.trace, 4000)) : null,
            v.stdout ? ioBlock("OUTPUT BEFORE THE CRASH", headLines(v.stdout, 20)) : null,
          );
        } else if (v.v === "TLE") {
          det.append(h("div", { class: "rd-tr-why" }, `Still running after ${TEST_TIMEOUT / 1000} s, so the judge killed it. Either a loop never ends, or the algorithm is too slow for this input.`));
        } else if (v.v === "SKIP" || v.v === "ERR") {
          det.append(h("div", { class: "rd-tr-why muted" }, v.why || "Not run."));
        } else if (v.v === "AC") {
          det.append(h("div", { class: "rd-tr-why" }, `Passed in ${Math.round(v.ms || 0)} ms.`));
        }
        if (v.v !== "SKIP" && v.v !== "ERR") det.append(ioBlock(`INPUT · ${U.fmtInt(input.length)} BYTES`, clip(input, 1500)));
        if (v.v === "AC") det.append(ioBlock("EXPECTED OUTPUT", headLines(test.output, 20), "rd-pre--out"));
        if (v.stderr) det.append(ioBlock("STDERR", clip(v.stderr, 1500)));
      }
      return { wrap, setState, setVerdict, toggle };
    }
    return {
      el,
      reset(tests, names) {
        el.innerHTML = "";
        rows = tests.map((t, i) => {
          const row = mkRow(i, t, names[i]);
          el.appendChild(row.wrap);
          return row;
        });
      },
      start(i) {
        rows[i] && rows[i].setState("RUN");
      },
      set(i, v) {
        rows[i] && rows[i].setVerdict(v);
      },
      open(i) {
        rows[i] && rows[i].toggle(true);
      },
    };
  }

  /* ================================================================== *
   * Code editor: textarea + line numbers, Tab/Shift-Tab, auto-indent    *
   * ================================================================== */
  function codeEditor({ value, label, onChange, onRun, onSubmit, rows }) {
    const ta = h("textarea", {
      class: "rd-ed-ta",
      spellcheck: "false",
      autocapitalize: "off",
      autocomplete: "off",
      autocorrect: "off",
      wrap: "off",
      rows: rows || 16,
      "aria-label": label || "Python code editor",
    });
    ta.value = value || "";
    const gut = h("pre", { class: "rd-ed-gut", "aria-hidden": "true" });
    let lastN = -1;
    function paintGutter() {
      const n = ta.value.split("\n").length;
      if (n !== lastN) {
        lastN = n;
        let s = "";
        for (let i = 1; i <= n; i++) s += i + "\n";
        gut.textContent = s;
      }
      gut.scrollTop = ta.scrollTop;
    }
    function insert(text, a, b) {
      ta.focus();
      ta.setSelectionRange(a, b);
      let ok = false;
      try {
        ok = text === "" ? document.execCommand("delete") : document.execCommand("insertText", false, text);
      } catch (e) {
        ok = false;
      }
      if (!ok) {
        ta.setRangeText(text, a, b, "end");
        ta.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
    function lineStart(v, i) {
      return v.lastIndexOf("\n", i - 1) + 1;
    }
    function indent(dir) {
      const v = ta.value;
      const s = ta.selectionStart;
      const e = ta.selectionEnd;
      const multi = v.slice(s, e).includes("\n");
      if (dir > 0 && !multi) {
        const col = s - lineStart(v, s);
        insert(" ".repeat(4 - (col % 4)), s, e);
        return;
      }
      const ls = lineStart(v, s);
      let le = v.indexOf("\n", e > s && v[e - 1] === "\n" ? e - 1 : e);
      if (le < 0) le = v.length;
      const block = v.slice(ls, le);
      let first = 0;
      let total = 0;
      const nb = block
        .split("\n")
        .map((l, i) => {
          if (dir > 0) {
            if (i === 0) first = 4;
            total += 4;
            return "    " + l;
          }
          const m = l.match(/^( {1,4}|\t)/);
          const d = m ? m[0].length : 0;
          if (i === 0) first = -d;
          total -= d;
          return l.slice(d);
        })
        .join("\n");
      if (nb === block) return;
      insert(nb, ls, le);
      if (multi) ta.setSelectionRange(ls, ls + nb.length);
      else {
        const ns = Math.max(ls, s + first);
        ta.setSelectionRange(ns, Math.max(ns, e + total));
      }
    }
    function newline() {
      const v = ta.value;
      const s = ta.selectionStart;
      const line = v.slice(lineStart(v, s), s);
      let ind = (line.match(/^[ \t]*/) || [""])[0];
      if (/:\s*(#.*)?$/.test(line)) ind += "    ";
      insert("\n" + ind, s, ta.selectionEnd);
    }
    function smartBackspace() {
      const v = ta.value;
      const s = ta.selectionStart;
      const before = v.slice(lineStart(v, s), s);
      if (!before.length || /[^ ]/.test(before)) return false;
      insert("", s - (before.length % 4 || 4), s);
      return true;
    }
    let escaped = false;
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        escaped = true;
        return;
      }
      if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (escaped) {
          escaped = false;
          return; // ESC then TAB leaves the editor (no keyboard trap)
        }
        e.preventDefault();
        indent(e.shiftKey ? -1 : 1);
        return;
      }
      escaped = false;
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        if (e.shiftKey && onSubmit) onSubmit();
        else if (onRun) onRun();
        return;
      }
      if (e.key === "Enter" && !e.shiftKey && !e.altKey && !e.isComposing) {
        e.preventDefault();
        newline();
        return;
      }
      if (e.key === "Backspace" && ta.selectionStart === ta.selectionEnd && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (smartBackspace()) e.preventDefault();
      }
    });
    ta.addEventListener("input", () => {
      paintGutter();
      onChange && onChange(ta.value);
    });
    ta.addEventListener("scroll", () => (gut.scrollTop = ta.scrollTop));
    const el = h("div", { class: "rd-ed" }, gut, ta);
    paintGutter();
    return {
      el,
      ta,
      indent,
      get: () => ta.value,
      set(v) {
        ta.value = v;
        paintGutter();
        onChange && onChange(v);
      },
    };
  }
  const editorHelp = (ed) =>
    h(
      "div",
      { class: "rd-ed-help muted" },
      h("span", { class: "rd-desk" }, h("span", { class: "kbd" }, "TAB"), " indent · ", h("span", { class: "kbd" }, "SHIFT TAB"), " dedent · ", h("span", { class: "kbd" }, "ESC"), " then ", h("span", { class: "kbd" }, "TAB"), " leaves the editor · ", h("span", { class: "kbd" }, "CTRL ENTER"), " run"),
      ed && ed.indent
        ? h(
            "span",
            { class: "rd-touchkeys" },
            h("button", { class: "rd-mini", type: "button", "aria-label": "Indent", onclick: () => { ed.ta.focus(); ed.indent(1); } }, "⇥ INDENT"),
            h("button", { class: "rd-mini", type: "button", "aria-label": "Dedent", onclick: () => { ed.ta.focus(); ed.indent(-1); } }, "⇤ DEDENT"),
          )
        : null,
    );

  /* ================================================================== *
   * Worked example stepper                                             *
   * ================================================================== */
  function stepper(ex) {
    const steps = (ex && Array.isArray(ex.steps) ? ex.steps : []).map(String);
    let cur = 0;
    const items = steps.map((s, i) => h("li", { class: "rd-step" }, h("span", { class: "rd-step-n", "aria-hidden": "true" }, pad2(i + 1)), h("span", { class: "rd-step-t", html: rich(s) })));
    const list = h("ol", { class: "rd-steps", "aria-live": "polite" }, items);
    const count = h("span", { class: "rd-ex-count" });
    const bar = h("i", null);
    const back = h("button", { class: "btn btn--sm btn--ghost", type: "button", "aria-label": "Previous step", onclick: () => go(-1) }, "◂ BACK");
    const next = h("button", { class: "btn btn--sm btn--cyan", type: "button", "aria-label": "Next step", onclick: () => go(1) }, "NEXT ▸");
    const all = h(
      "button",
      {
        class: "rd-mini",
        type: "button",
        onclick: () => {
          cur = steps.length - 1;
          paint();
        },
      },
      "SHOW ALL",
    );
    function paint() {
      items.forEach((li, i) => {
        li.hidden = i > cur;
        li.classList.toggle("now", i === cur);
      });
      count.textContent = steps.length ? `STEP ${cur + 1} / ${steps.length}` : "";
      bar.style.width = `${steps.length ? ((cur + 1) / steps.length) * 100 : 0}%`;
      back.disabled = cur <= 0;
      next.disabled = cur >= steps.length - 1;
      all.hidden = cur >= steps.length - 1;
    }
    function go(d) {
      const c = clamp(cur + d, 0, Math.max(0, steps.length - 1));
      if (c === cur) return;
      cur = c;
      sfx(d > 0 ? "tick" : "click");
      paint();
    }
    paint();
    const el = h(
      "div",
      { class: "rd-ex" },
      ex && ex.caption ? h("div", { class: "rd-ex-cap", html: rich(ex.caption) }) : null,
      h("div", { class: "bar bar--thin rd-ex-bar" }, bar),
      list,
      h("div", { class: "rd-ex-ctl" }, back, count, next, all),
      h("div", { class: "rd-ex-keys muted" }, h("span", { class: "kbd" }, "←"), " ", h("span", { class: "kbd" }, "→"), " step through"),
    );
    return { el, go, empty: !steps.length };
  }

  /* ================================================================== *
   * The five checks                                                     *
   *   makeCheck(check, {seed, solved, onMiss, onSolve}) → {el, reveal, key}
   * ================================================================== */
  const CHECK_TAG = { mcq: "PICK ONE", number: "PREDICT THE VALUE", table: "FILL THE TABLE", order: "ASSEMBLE THE CODE", line: "FILL THE BLANK" };
  function makeCheck(check, o) {
    const c = check || {};
    const fn = { mcq: mcqCheck, number: numberCheck, table: tableCheck, order: orderCheck, line: lineCheck }[c.type];
    if (!fn) return fallbackCheck(c, o);
    const res = fn(c, o);
    res.el.classList.add("rd-check", `rd-check--${c.type}`);
    return res;
  }
  function checkHead(c) {
    return [c.prompt ? h("div", { class: "rd-q", html: rich(c.prompt) }) : null, c.code && c.type !== "line" ? OPT.ui.code(String(c.code)) : null];
  }
  function explainBox(c, kind) {
    return feedback(kind || "good", kind === "info" ? "THE ANSWER" : "CORRECT", c.explain ? rich(c.explain) : "");
  }
  function fallbackCheck(c, o) {
    const fb = h("div", { "aria-live": "polite" });
    let done = false;
    const btn = h("button", { class: "btn btn--cyan", type: "button", onclick: () => settle("good", true) }, "I'VE GOT IT");
    function settle(kind, notify) {
      if (done) return;
      done = true;
      btn.disabled = true;
      fb.appendChild(explainBox(c, kind));
      if (notify) o.onSolve();
    }
    if (o.solved) settle("good", false);
    return { el: h("div", { class: "stack" }, ...checkHead(c), h("p", { class: "muted" }, "This rung has no interactive check."), btn, fb), reveal: () => settle("info", false), key: () => false };
  }

  /* ---- mcq: pick one; wrong picks are struck out and you go again ---- */
  function mcqCheck(c, o) {
    const options = Array.isArray(c.options) ? c.options : [];
    const answer = Number(c.answer);
    let done = false;
    const fb = h("div", { "aria-live": "polite" });
    const btns = options.map((t, i) =>
      h(
        "button",
        { class: "option", type: "button", onclick: () => pick(i), onmouseenter: () => !done && sfx("hover") },
        h("span", { class: "key" }, "ABCDE"[i] || String(i + 1)),
        h("span", { html: rich(t) }),
      ),
    );
    function settle(kind) {
      done = true;
      btns.forEach((b, j) => {
        b.disabled = true;
        if (j === answer) b.classList.add("correct");
      });
      fb.innerHTML = "";
      fb.appendChild(explainBox(c, kind));
    }
    function pick(i) {
      if (done || btns[i].disabled) return;
      if (i === answer) {
        settle("good");
        o.onSolve();
        return;
      }
      btns[i].disabled = true;
      btns[i].classList.add("wrong");
      sfx("wrong");
      o.onMiss();
      const left = btns.filter((b) => !b.disabled).length;
      fb.innerHTML = "";
      fb.appendChild(feedback("bad", "NOT QUITE", rich(`Struck out. ${left} option${left === 1 ? "" : "s"} left — a hint is cheaper than a guess.`)));
    }
    if (o.solved) settle("good");
    const longOpts = options.some((t) => String(t).length > 46);
    return {
      el: h("div", { class: "stack" }, ...checkHead(c), h("div", { class: `options ${longOpts ? "" : "options--2"}` }, btns), fb),
      reveal: () => !done && settle("info"),
      key(e) {
        if (done) return false;
        const k = e.key.toLowerCase();
        let i = "12345".indexOf(k);
        if (i < 0) i = "abcde".indexOf(k);
        if (i < 0 || i >= btns.length || k.length !== 1) return false;
        pick(i);
        return true;
      },
    };
  }

  /* ---- number: type a value ---- */
  function numberCheck(c, o) {
    const want = String(c.answer == null ? "" : c.answer).trim();
    let done = false;
    const fb = h("div", { "aria-live": "polite" });
    const inp = h("input", {
      class: "input rd-num",
      type: "text",
      autocomplete: "off",
      autocapitalize: "off",
      spellcheck: "false",
      inputmode: /^\d+$/.test(want) ? "numeric" : "text",
      placeholder: "your answer",
      "aria-label": "Your answer",
      onkeydown: (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          go();
        }
      },
      oninput: () => inp.classList.remove("bad"),
    });
    const btn = h("button", { class: "btn btn--cyan", type: "button", onclick: () => go() }, "LOCK IN");
    function settle(kind) {
      done = true;
      inp.value = inp.value.trim() && kind === "good" ? inp.value.trim() : want;
      inp.readOnly = true;
      inp.classList.remove("bad");
      inp.classList.add("good");
      btn.disabled = true;
      fb.innerHTML = "";
      fb.appendChild(explainBox(c, kind));
    }
    function go() {
      if (done) return;
      const v = inp.value;
      if (!v.trim()) {
        flash(inp, "rd-nudge");
        inp.focus();
        return;
      }
      if (sameAnswer(v, want)) {
        settle("good");
        o.onSolve();
        return;
      }
      sfx("wrong");
      o.onMiss();
      inp.classList.add("bad");
      flash(inp, "rd-shake");
      fb.innerHTML = "";
      fb.appendChild(feedback("bad", "NOT QUITE", rich(`\`${v.trim().slice(0, 40)}\` isn't it. Trace it once more by hand — or take a hint.`)));
    }
    if (o.solved) settle("good");
    return { el: h("div", { class: "stack" }, ...checkHead(c), h("div", { class: "rd-num-row" }, inp, btn), fb), reveal: () => !done && settle("info"), key: () => false };
  }

  /* ---- table: fill the blanks of a DP / recursion table ---- */
  function tableCheck(c, o) {
    const rows = c.rows || [];
    const cols = c.cols || [];
    const cells = c.cells || [];
    const ans = c.answer || [];
    let done = false;
    const blanks = [];
    const fb = h("div", { "aria-live": "polite" });
    const allNumeric = (() => {
      let ok = true;
      rows.forEach((_, i) =>
        cols.forEach((__, j) => {
          const g = cells[i] && cells[i][j];
          if (g == null && !/^\d+$/.test(String((ans[i] && ans[i][j]) == null ? "" : ans[i][j]).trim())) ok = false;
        }),
      );
      return ok;
    })();
    /* one width for every blank, so the box size never hints at the answer */
    let cw = 2;
    rows.forEach((_, i) => cols.forEach((__, j) => (cells[i] ? cells[i][j] : null) == null && (cw = Math.max(cw, String((ans[i] && ans[i][j]) == null ? "" : ans[i][j]).length))));
    cw = Math.min(cw + 1, 12);
    const table = h(
      "table",
      { class: "rd-dp" },
      h("thead", null, h("tr", null, h("th", { class: "rd-dp-corner", scope: "col" }, h("span", { class: "sr-only" }, "row")), cols.map((col) => h("th", { scope: "col" }, String(col))))),
      h(
        "tbody",
        null,
        rows.map((row, i) =>
          h(
            "tr",
            null,
            h("th", { scope: "row" }, String(row)),
            cols.map((col, j) => {
              const given = cells[i] ? cells[i][j] : null;
              if (given !== null && given !== undefined) return h("td", { class: "rd-dp-given" }, String(given));
              const want = ans[i] && ans[i][j] != null ? String(ans[i][j]) : "";
              const inp = h("input", {
                class: "rd-cell",
                type: "text",
                autocomplete: "off",
                autocapitalize: "off",
                spellcheck: "false",
                inputmode: allNumeric ? "numeric" : "text",
                "aria-label": `${row}, ${col}`,
                style: { "--cw": String(cw) },
                oninput: () => inp.classList.remove("bad", "empty"),
                onkeydown: (e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  const k = blanks.findIndex((b) => b.inp === inp);
                  const nx = blanks.slice(k + 1).find((b) => !b.ok);
                  if (nx) nx.inp.focus();
                  else go();
                },
              });
              blanks.push({ inp, want, ok: false });
              return h("td", { class: "rd-dp-blank" }, inp);
            }),
          ),
        ),
      ),
    );
    const btn = h("button", { class: "btn btn--cyan", type: "button", onclick: () => go() }, "CHECK TABLE");
    function lockCell(b, kind) {
      b.ok = true;
      if (kind === "info" && !sameAnswer(b.inp.value, b.want)) b.inp.value = b.want;
      b.inp.readOnly = true;
      b.inp.classList.remove("bad", "empty");
      b.inp.classList.add(kind === "info" ? "shown" : "good");
    }
    function settle(kind) {
      done = true;
      blanks.forEach((b) => !b.ok && lockCell(b, kind));
      btn.disabled = true;
      fb.innerHTML = "";
      fb.appendChild(explainBox(c, kind));
    }
    function go() {
      if (done) return;
      let wrong = 0;
      let empty = 0;
      blanks.forEach((b) => {
        if (b.ok) return;
        if (!b.inp.value.trim()) {
          empty++;
          b.inp.classList.add("empty");
          return;
        }
        if (sameAnswer(b.inp.value, b.want)) lockCell(b, "good");
        else {
          wrong++;
          b.inp.classList.add("bad");
          flash(b.inp, "rd-shake");
        }
      });
      if (blanks.every((b) => b.ok)) {
        settle("good");
        o.onSolve();
        return;
      }
      fb.innerHTML = "";
      if (wrong) {
        sfx("wrong");
        o.onMiss();
        fb.appendChild(feedback("bad", "NOT QUITE", rich(`${many(wrong, "cell")} wrong${empty ? `, ${empty} still empty` : ""}. Green cells are locked in — fix the red ones.`)));
      } else {
        sfx("lock");
        fb.appendChild(feedback("info", "SO FAR SO GOOD", rich(`Every filled cell is right. ${many(empty, "blank")} to go.`)));
      }
    }
    if (o.solved) settle("good");
    return {
      el: h("div", { class: "stack" }, ...checkHead(c), h("div", { class: "rd-tablewrap", tabindex: "0", role: "region", "aria-label": "Table — scrolls sideways on small screens" }, table), h("div", { class: "row" }, btn), fb),
      reveal: () => !done && settle("info"),
      key: () => false,
    };
  }

  /* ---- order: Parsons — tap to add, tap to select + up/down, or drag ---- */
  function orderCheck(c, o) {
    const target = (c.lines || []).map(String);
    const items = target.map((t, k) => ({ uid: "L" + k, text: t, decoy: false })).concat((c.distractors || []).map((t, k) => ({ uid: "X" + k, text: String(t), decoy: true })));
    let pool = U.shuffle(items, U.rng(hashStr(String(o.seed || "") + target.join("\n"))));
    if (pool.length > 1 && pool.every((l, k) => l.uid === "L" + k)) pool.reverse();
    let sol = [];
    let sel = null;
    let marks = null;
    let done = false;
    let shownAnswer = false;
    let dragUid = null;
    let focusUid = null;
    const poolBox = h("div", { class: "rd-ord-list rd-ord-pool", role: "list", "aria-label": "Parts bin" });
    const solBox = h("div", { class: "rd-ord-list rd-ord-sol", role: "list", "aria-label": "Your order" });
    const msg = h("div", { class: "rd-ord-msg", "aria-live": "polite" });
    const fb = h("div", { "aria-live": "polite" });
    const selInfo = h("span", { class: "rd-ord-selinfo" });
    const upB = h("button", { class: "rd-tool", type: "button", "aria-label": "Move the selected line up", onclick: () => move(-1) }, icon("up"), "UP");
    const downB = h("button", { class: "rd-tool", type: "button", "aria-label": "Move the selected line down", onclick: () => move(1) }, icon("down"), "DOWN");
    const outB = h("button", { class: "rd-tool", type: "button", "aria-label": "Send the selected line back to the parts bin", onclick: () => removeSel() }, icon("x"), "REMOVE");
    const tools = h("div", { class: "rd-ord-tools", role: "group", "aria-label": "Move the selected line" }, selInfo, upB, downB, outB);
    const checkBtn = h("button", { class: "btn btn--cyan", type: "button", onclick: () => go() }, "CHECK ORDER");
    const resetBtn = h("button", { class: "btn btn--ghost btn--sm", type: "button", onclick: () => reset() }, "RESET");
    const solLabel = h("div", { class: "label label--cyan" }, "YOUR ORDER · TAP A LINE TO SELECT IT");

    const find = (uid) => {
      let i = pool.findIndex((l) => l.uid === uid);
      if (i >= 0) return { zone: "pool", i };
      i = sol.findIndex((l) => l.uid === uid);
      return i >= 0 ? { zone: "sol", i } : null;
    };
    function take(uid) {
      const at = find(uid);
      return at ? (at.zone === "pool" ? pool : sol).splice(at.i, 1)[0] : null;
    }
    function changed(keepFocus) {
      marks = null;
      msg.textContent = "";
      msg.className = "rd-ord-msg";
      draw(keepFocus);
    }
    function add(uid) {
      if (done) return;
      const at = find(uid);
      if (!at || at.zone !== "pool") return;
      const l = pool.splice(at.i, 1)[0];
      sol.push(l);
      sfx("select");
      const nx = pool[Math.min(at.i, pool.length - 1)];
      focusUid = nx ? nx.uid : l.uid;
      changed(true);
    }
    function toggleSel(uid) {
      if (done) return;
      sel = sel === uid ? null : uid;
      sfx("click");
      focusUid = uid;
      draw(true);
    }
    function move(d) {
      if (done || !sel) return;
      const i = sol.findIndex((l) => l.uid === sel);
      const j = i + d;
      if (i < 0 || j < 0 || j >= sol.length) return;
      [sol[i], sol[j]] = [sol[j], sol[i]];
      sfx("select");
      changed(false);
      const el = solBox.querySelector(`[data-uid="${sel}"]`);
      if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
    }
    function removeSel() {
      if (done || !sel) return;
      const l = take(sel);
      if (l) pool.push(l);
      sel = null;
      sfx("whoosh");
      changed(false);
    }
    function lineEl(l, zone, i) {
      const ind = (l.text.match(/^ */) || [""])[0].length;
      const cls = ["rd-pl"];
      if (zone === "sol" && sel === l.uid && !done) cls.push("sel");
      if (zone === "sol" && (done || (marks && i < marks.upto))) cls.push("good");
      if (zone === "sol" && marks && i === marks.wrongAt) cls.push("bad");
      if (zone === "pool" && done) cls.push("out");
      const code = l.text.slice(ind);
      return h(
        "button",
        {
          class: cls.join(" "),
          type: "button",
          role: "listitem",
          "data-uid": l.uid,
          draggable: done ? null : "true",
          disabled: done ? true : null,
          "aria-label": zone === "sol" ? `Line ${i + 1}${sel === l.uid ? ", selected" : ""}: ${code}` : `Add: ${code}`,
          onclick: () => (zone === "pool" ? add(l.uid) : toggleSel(l.uid)),
          onkeydown: (e) => onLineKey(e, l, zone),
          ondragstart: (e) => {
            dragUid = l.uid;
            try {
              e.dataTransfer.setData("text/plain", l.uid);
              e.dataTransfer.effectAllowed = "move";
            } catch (_) {}
            e.currentTarget.classList.add("dragging");
          },
          ondragend: (e) => {
            dragUid = null;
            e.currentTarget.classList.remove("dragging");
            clearDrop();
          },
        },
        zone === "sol" ? h("span", { class: "rd-pl-n" }, String(i + 1)) : null,
        ind ? h("span", { class: "rd-pl-ind", style: { width: `${ind}ch` } }) : null,
        h("span", { class: "rd-pl-src", html: U.highlightPy(code) || "&nbsp;" }),
        zone === "sol" && marks && i === marks.wrongAt ? h("span", { class: "rd-pl-flag" }, "FIRST WRONG") : null,
      );
    }
    function onLineKey(e, l, zone) {
      if (done) return;
      const list = zone === "pool" ? pool : sol;
      const i = list.findIndex((x) => x.uid === l.uid);
      if (zone === "sol" && e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        sel = l.uid;
        focusUid = l.uid;
        const j = i + (e.key === "ArrowDown" ? 1 : -1);
        if (j < 0 || j >= sol.length) return;
        [sol[i], sol[j]] = [sol[j], sol[i]];
        sfx("select");
        changed(true);
        return;
      }
      if (zone === "sol" && (e.key === "Delete" || e.key === "Backspace")) {
        e.preventDefault();
        take(l.uid) && pool.push(l);
        if (sel === l.uid) sel = null;
        const nx = sol[Math.min(i, sol.length - 1)];
        focusUid = nx ? nx.uid : pool.length ? pool[pool.length - 1].uid : null;
        sfx("whoosh");
        changed(true);
        return;
      }
      if (!e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        const nx = list[clamp(i + (e.key === "ArrowDown" ? 1 : -1), 0, list.length - 1)];
        const el = nx && (zone === "pool" ? poolBox : solBox).querySelector(`[data-uid="${nx.uid}"]`);
        if (el) el.focus();
      }
    }
    function clearDrop() {
      root.querySelectorAll(".drop-before").forEach((n) => n.classList.remove("drop-before"));
      solBox.classList.remove("drop-end");
      poolBox.classList.remove("drop-end");
    }
    function dropIndex(e) {
      const kids = [...solBox.querySelectorAll(".rd-pl")];
      for (let k = 0; k < kids.length; k++) {
        const r = kids[k].getBoundingClientRect();
        if (e.clientY < r.top + r.height / 2) return k;
      }
      return kids.length;
    }
    solBox.addEventListener("dragover", (e) => {
      if (!dragUid || done) return;
      e.preventDefault();
      clearDrop();
      const k = dropIndex(e);
      const kids = solBox.querySelectorAll(".rd-pl");
      if (kids[k]) kids[k].classList.add("drop-before");
      else solBox.classList.add("drop-end");
    });
    solBox.addEventListener("dragleave", (e) => e.target === solBox && clearDrop());
    solBox.addEventListener("drop", (e) => {
      if (!dragUid || done) return;
      e.preventDefault();
      let k = dropIndex(e);
      const from = find(dragUid);
      if (from && from.zone === "sol" && from.i < k) k -= 1;
      const l = take(dragUid);
      if (l) sol.splice(k, 0, l);
      dragUid = null;
      clearDrop();
      sfx("select");
      changed(false);
    });
    poolBox.addEventListener("dragover", (e) => {
      if (!dragUid || done) return;
      e.preventDefault();
      poolBox.classList.add("drop-end");
    });
    poolBox.addEventListener("dragleave", (e) => e.target === poolBox && poolBox.classList.remove("drop-end"));
    poolBox.addEventListener("drop", (e) => {
      if (!dragUid || done) return;
      e.preventDefault();
      const from = find(dragUid);
      if (from && from.zone === "sol") {
        pool.push(take(dragUid));
        if (sel === dragUid) sel = null;
      }
      dragUid = null;
      clearDrop();
      sfx("whoosh");
      changed(false);
    });

    function draw(keepFocus) {
      const hadFocus = keepFocus && root.contains(document.activeElement);
      poolBox.innerHTML = "";
      solBox.innerHTML = "";
      if (!pool.length) poolBox.appendChild(h("div", { class: "rd-ord-empty" }, done ? "" : "BIN EMPTY"));
      pool.forEach((l, i) => poolBox.appendChild(lineEl(l, "pool", i)));
      sol.forEach((l, i) => solBox.appendChild(lineEl(l, "sol", i)));
      const left = target.length - sol.length;
      if (!done && left > 0) solBox.appendChild(h("div", { class: "rd-ord-slot" }, `${left} MORE LINE${left === 1 ? "" : "S"} …`));
      if (!done && !sol.length) solBox.prepend(h("div", { class: "rd-ord-empty" }, "TAP LINES IN THE BIN TO ADD THEM HERE"));
      const si = sol.findIndex((l) => l.uid === sel);
      if (si < 0) sel = null;
      selInfo.textContent = sel ? `LINE ${si + 1} SELECTED` : "SELECT A LINE TO MOVE IT";
      upB.disabled = done || !sel || si <= 0;
      downB.disabled = done || !sel || si >= sol.length - 1;
      outB.disabled = done || !sel;
      tools.hidden = done;
      checkBtn.disabled = done || !sol.length;
      resetBtn.disabled = done || !sol.length;
      solLabel.textContent = done ? (shownAnswer ? "THE ORDER" : "YOUR ORDER · LOCKED IN") : "YOUR ORDER · TAP A LINE TO SELECT IT";
      if (hadFocus && focusUid) {
        const el = root.querySelector(`[data-uid="${focusUid}"]`);
        if (el) el.focus();
      }
    }
    function go() {
      if (done || !sol.length) return;
      const texts = sol.map((l) => l.text);
      if (texts.length === target.length && texts.every((t, k) => t === target[k])) {
        settle("good");
        o.onSolve();
        return;
      }
      let k = 0;
      while (k < texts.length && k < target.length && texts[k] === target[k]) k++;
      const decoyIn = sol.some((l) => l.decoy);
      if (k === texts.length) {
        marks = { upto: k, wrongAt: -1 };
        msg.textContent = `All ${k} placed line${k === 1 ? " is" : "s are"} right — ${target.length - k} to go.`;
        msg.className = "rd-ord-msg info";
        sfx("lock");
      } else {
        marks = { upto: k, wrongAt: k };
        msg.textContent = `Line ${k + 1} is the first one out of place.${decoyIn ? " Heads-up: a decoy is in your order." : ""}`;
        msg.className = "rd-ord-msg bad";
        sfx("wrong");
        o.onMiss();
        flash(solBox, "rd-shake");
      }
      draw(false);
    }
    function reset() {
      if (done || !sol.length) return;
      pool = pool.concat(sol);
      sol = [];
      sel = null;
      sfx("whoosh");
      changed(false);
    }
    function settle(kind) {
      done = true;
      shownAnswer = kind === "info";
      sel = null;
      marks = null;
      const byText = new Map();
      items.filter((l) => !l.decoy).forEach((l) => byText.set(l.uid, l));
      sol = target.map((t, k) => byText.get("L" + k));
      pool = items.filter((l) => l.decoy);
      msg.textContent = "";
      fb.innerHTML = "";
      fb.appendChild(explainBox(c, kind));
      draw(false);
    }
    const root = h(
      "div",
      { class: "stack" },
      ...checkHead(c),
      h(
        "div",
        { class: "rd-ord" },
        h("div", { class: "rd-ord-col" }, h("div", { class: "label" }, `PARTS BIN · ${target.length} LINES${(c.distractors || []).length ? ` + ${many(c.distractors.length, "DECOY")}` : ""}`), poolBox),
        h("div", { class: "rd-ord-col" }, solLabel, tools, solBox),
      ),
      msg,
      h("div", { class: "row rd-ord-actions" }, checkBtn, resetBtn, h("span", { class: "muted rd-small rd-desk" }, "Drag works too · ", h("span", { class: "kbd" }, "ALT ↑↓"), " moves a focused line")),
      fb,
    );
    if (o.solved) settle("good");
    else draw(false);
    return { el: root, reveal: () => !done && settle("info"), key: () => false };
  }

  /* ---- line: fill the blank in the code ---- */
  function lineCheck(c, o) {
    const code = String(c.code || "");
    const squash = (s) => String(s == null ? "" : s).replace(/\s+/g, "");
    const accept = (c.accept || []).map(squash).filter(Boolean);
    const longest = Math.max(6, ...(c.accept || []).map((s) => String(s).length));
    let done = false;
    const fb = h("div", { "aria-live": "polite" });
    const inp = h("input", {
      class: "rd-blank",
      type: "text",
      autocomplete: "off",
      autocapitalize: "off",
      spellcheck: "false",
      "aria-label": "Fill the blank",
      size: Math.min(34, longest + 2),
      onkeydown: (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          go();
        }
      },
      oninput: () => inp.classList.remove("bad"),
    });
    const pre = h("pre", { class: "code rd-linecode" });
    const m = /_{4,}/.exec(code);
    if (m) {
      pre.appendChild(h("span", { html: U.highlightPy(code.slice(0, m.index)) }));
      pre.appendChild(inp);
      pre.appendChild(h("span", { html: U.highlightPy(code.slice(m.index + m[0].length)) }));
    } else if (code) pre.innerHTML = U.highlightPy(code);
    const btn = h("button", { class: "btn btn--cyan", type: "button", onclick: () => go() }, "LOCK IN");
    function settle(kind) {
      done = true;
      if (kind === "info" || !inp.value.trim()) inp.value = (c.accept || [""])[0];
      inp.readOnly = true;
      inp.classList.remove("bad");
      inp.classList.add(kind === "info" ? "shown" : "good");
      btn.disabled = true;
      fb.innerHTML = "";
      fb.appendChild(explainBox(c, kind));
    }
    function go() {
      if (done) return;
      const v = squash(inp.value);
      if (!v) {
        flash(inp, "rd-nudge");
        inp.focus();
        return;
      }
      if (accept.includes(v)) {
        settle("good");
        o.onSolve();
        return;
      }
      sfx("wrong");
      o.onMiss();
      inp.classList.add("bad");
      flash(inp, "rd-shake");
      fb.innerHTML = "";
      fb.appendChild(feedback("bad", "NOT QUITE", rich("That doesn't fit. Read the line around the blank once more — or take a hint.")));
    }
    if (o.solved) settle("good");
    return {
      el: h("div", { class: "stack" }, c.prompt ? h("div", { class: "rd-q", html: rich(c.prompt) }) : null, pre, m ? null : h("div", null, inp), h("div", { class: "row" }, btn), fb),
      reveal: () => !done && settle("info"),
      key: () => false,
    };
  }

  /* ================================================================== *
   * Rewards                                                             *
   * ================================================================== */
  function totalClearedRungs() {
    const all = S().raids || {};
    let n = 0;
    Object.keys(all).forEach((id) => Object.values((all[id] && all[id].rungs) || {}).forEach((x) => x && x.cleared && n++));
    return n;
  }
  function defeatBoss(raid, via, after) {
    const P = prog(raid);
    if (P.defeated) {
      OPT.ui.toast("ALREADY DEFEATED", "cyan", 2600, "Rewards are once per boss — this one is a victory lap.");
      return false;
    }
    const clean = P.hints === 0 && P.reveals === 0 && !P.finalRevealed;
    const f = killFactor(P);
    const xp = Math.max(1, Math.round((Number(raid.final && raid.final.xp) || 300) * f));
    const topic = OPT.TOPICS.some((t) => t.id === raid.topic) ? raid.topic : "foundations";
    OPT.player.addXP(xp, `Boss Raid kill · ${raid.codename}`);
    OPT.player.log("raids");
    const res = OPT.player.rate({ topic, difficulty: Number(raid.boss.rating) || 1500, score: clean ? 1 : 0.85, k: 24, source: "raid" });
    up(raid.id, (r) => {
      r.boss = r.boss || {};
      Object.assign(r.boss, { defeated: Date.now(), via, xp, clean, delta: res.delta, early: !P.allClear });
    });
    sfx("boom");
    setTimeout(() => sfx("rankup"), 380);
    OPT.ui.burst(innerWidth / 2, innerHeight * 0.38, ["#3EF0B8", "#ECE8E1", "#FFC24B", "#FF4655"]);
    setTimeout(() => OPT.ui.burst(innerWidth * 0.3, innerHeight * 0.45), 260);
    setTimeout(() => OPT.ui.burst(innerWidth * 0.7, innerHeight * 0.45), 420);
    const xpEl = h("span", { class: "rd-kill-xp" }, "+0");
    const body = h(
      "div",
      { class: "rd-kill" },
      h("div", { class: "result-word win rd-kill-word" }, "DEFEATED"),
      h("div", { class: "rd-kill-name" }, raid.codename, h("span", { class: "muted" }, ` · ${raid.boss.title} · ${raid.boss.source} ${raid.boss.ref}`)),
      h(
        "div",
        { class: "rd-kill-stats" },
        h("div", { class: "stat" }, h("div", { class: "stat-v mint" }, xpEl), h("div", { class: "stat-l" }, "XP")),
        h("div", { class: "stat" }, h("div", { class: "stat-v" }, String(P.hints)), h("div", { class: "stat-l" }, "HINTS")),
        h("div", { class: "stat" }, h("div", { class: "stat-v" }, String(P.reveals + (P.finalRevealed ? 1 : 0))), h("div", { class: "stat-l" }, "REVEALS")),
        h("div", { class: "stat" }, h("div", { class: `stat-v ${clean ? "mint" : "amber"}` }, clean ? "CLEAN" : "ASSISTED"), h("div", { class: "stat-l" }, via === "honor" ? "OFFICIAL JUDGE" : "IN-BROWSER JUDGE")),
      ),
      OPT.ui.ratingDelta(res, `${OPT.topic(topic).name.toUpperCase()} RATING · RATED VS ${raid.boss.ratingIsEstimate ? "≈" : ""}${Number(raid.boss.rating) || 1500}${raid.boss.ratingIsEstimate ? " (EST.)" : ""}`),
      h("p", { class: "muted rd-small" }, clean ? "No hints, no reveals. That's a clean kill." : `XP scaled to ${Math.round(f * 100)}% for hints/reveals; rated as a 0.85 result.`),
    );
    setTimeout(() => OPT.ui.countUp(xpEl, 0, xp, 1100, (v) => "+" + Math.round(v)), 200);
    OPT.ui.modal({
      kicker: "BOSS DOWN",
      body,
      actions: [
        { label: "THE TOWER", kind: "ghost", onClick: () => nav(raidHref(raid)) },
        { label: "ALL RAIDS", onClick: () => nav(hubHref(raid)) },
      ],
      onClose: () => after && after(),
    });
    OPT.player.award("raid-first-kill", "GIANT SLAYER", "Defeated your first Boss Raid boss.");
    if (clean) OPT.player.award("raid-clean-kill", "UNASSISTED", "Defeated a raid boss with zero hints and zero reveals.");
    if (!P.allClear) OPT.player.award("raid-early-kill", "LADDER? WHAT LADDER", "Defeated a raid boss before finishing the climb.");
    return true;
  }

  /* ================================================================== *
   * HUB                                                                 *
   * ================================================================== */
  function viewHub(wrap, showSample) {
    const list = allRaids().filter((r) => showSample || !r.sample);
    const Ps = list.map(prog);
    const rungsTotal = list.reduce((s, r) => s + r.rungs.length, 0);
    const rungsDone = Ps.reduce((s, p) => s + p.cleared, 0);
    const kills = Ps.filter((p) => p.defeated).length;
    const phase = (n, ic, t, d) => h("li", { class: "rd-phase" }, h("span", { class: "rd-phase-n" }, pad2(n)), icon(ic, "rd-phase-ic"), h("div", null, h("div", { class: "rd-phase-t" }, t), h("p", { class: "muted" }, d)));
    wrap.appendChild(
      h(
        "section",
        { class: "rd-hero stagger" },
        h("div", { class: "label label--red" }, "BOSS RAIDS // HARD PROBLEMS, SMALL STEPS"),
        h("h1", { class: "h1 rd-hero-title" }, "BOSS ", h("span", { class: "red" }, "RAIDS")),
        h("p", { class: "lead rd-hero-lead" }, "Every boss is a real contest problem — Codeforces 1900+ territory — that looks impossible on the first read. It isn't. It's four to six small problems stacked on top of each other. Climb them one idea at a time and the boss falls."),
        h("ol", { class: "rd-phases" }, phase(1, "wall", "THE WALL", "Meet the boss and see exactly why brute force dies — with real numbers."), phase(2, "climb", "THE CLIMB", "4–6 rungs. Each is a much smaller problem that adds ONE idea to the rung below."), phase(3, "kill", "THE KILL", "Snap the rungs together, write the full solution, and get Accepted — here or on the official judge.")),
        list.length
          ? h(
              "div",
              { class: "rd-hero-stats" },
              h("div", { class: "stat" }, h("div", { class: "stat-v" }, `${kills}/${list.length}`), h("div", { class: "stat-l" }, "BOSSES DEFEATED")),
              h("div", { class: "stat" }, h("div", { class: "stat-v" }, `${rungsDone}/${rungsTotal}`), h("div", { class: "stat-l" }, "RUNGS CLEARED")),
            )
          : null,
      ),
    );
    wrap.appendChild(OPT.ui.section("", "ACTIVE RAIDS", h("span", { class: "label" }, many(list.length, "BOSS", "BOSSES"))));
    if (!list.length) {
      wrap.appendChild(h("div", { class: "card card--flat rd-empty" }, icon("boss", "rd-empty-ic"), h("div", { class: "h3" }, "NO RAIDS DEPLOYED YET"), h("p", { class: "muted" }, "Boss files live in data/raids/. As soon as one is written, it shows up here.")));
      return;
    }
    wrap.appendChild(h("div", { class: "rd-cards stagger" }, list.map((r, i) => raidCard(r, Ps[i]))));
  }
  function raidCard(raid, P) {
    const tc = OPT.topic(raid.topic || "foundations");
    const cta = P.defeated ? "DEFEATED · REVISIT ▸" : P.allClear ? "FIGHT THE BOSS ▸" : P.status === "CLIMBING" ? `CONTINUE · RUNG ${P.cleared + 1} ▸` : "ENTER THE RAID ▸";
    const b = raid.boss;
    return h(
      "a",
      {
        class: `card card--hover rd-card rd-card--${P.status.toLowerCase()}`,
        href: raidHref(raid),
        style: { "--tc": tc.color },
        onclick: () => sfx("click"),
        "aria-label": `${raid.codename}: ${b.title}, ${b.source} ${b.ref}, rated ${b.ratingIsEstimate ? "about " : ""}${b.rating}. ${P.status}. ${P.cleared} of ${P.n} rungs cleared.`,
      },
      h("span", { class: "rd-card-bar" }),
      h("div", { class: "rd-card-top" }, h("span", { class: "label" }, `RAID ${pad2(Number(raid.order) || 0)}${raid.sample ? " · DEV SAMPLE" : ""}`), statusChip(P)),
      h("div", { class: "rd-codename" }, raid.codename),
      h("div", { class: "rd-card-boss" }, b.title, h("span", { class: "muted" }, ` · ${b.source} ${b.ref}`)),
      h("div", { class: "rd-chips" }, ratingChip(raid), topicChip(raid)),
      raid.tagline ? h("p", { class: "rd-card-tag", html: rich(raid.tagline) }) : null,
      h("div", { class: "rd-card-foot" }, pips(raid, P), h("span", { class: "rd-card-cta" }, cta)),
    );
  }

  /* ================================================================== *
   * RAID OVERVIEW: the wall, the gut check, the tower                   *
   * ================================================================== */
  function raidTop(raid, P, crumb) {
    const b = raid.boss;
    return h(
      "header",
      { class: "rd-head", style: { "--tc": OPT.topic(raid.topic || "foundations").color } },
      h("div", { class: "rd-crumbs" }, crumb, statusChip(P)),
      h("div", { class: "label label--red" }, `BOSS RAID ${pad2(Number(raid.order) || 0)} // ${String(b.source || "").toUpperCase()} ${b.ref || ""}`),
      h("h1", { class: "rd-title glitch" }, raid.codename),
      h("div", { class: "rd-sub" }, h("span", { class: "rd-sub-t" }, b.title), ratingChip(raid), topicChip(raid), raid.sample ? h("span", { class: "chip chip--violet" }, "DEV SAMPLE") : null),
      raid.tagline ? h("p", { class: "lead rd-tagline", html: rich(raid.tagline) }) : null,
    );
  }
  /** The raid's build-up video (series "raids" in data/episodes), as a card with one clear button — or null. */
  function buildUpCard(raid) {
    const vid = OPT.raidVideoFor ? OPT.raidVideoFor(raid.id) : null;
    const ep = vid && OPT_DATA.episodes ? OPT_DATA.episodes[vid] : null;
    if (!ep) return null;
    const mins = Math.max(1, Math.round((Number(ep.duration) || 0) / 30) / 2);
    const watched = !!(S().episodes[vid] && S().episodes[vid].watched);
    const href = "#/briefings?" + new URLSearchParams({ ep: vid }).toString();
    return h(
      "div",
      { class: "card rd-video" },
      h("a", { class: "rd-video-poster", href, "aria-hidden": "true", tabindex: "-1", onclick: () => sfx("click") }, h("img", { src: ep.poster, alt: "", loading: "lazy", onerror: (e) => (e.target.style.display = "none") }), h("span", { class: "rd-video-play" }, "▶")),
      h(
        "div",
        { class: "rd-video-body" },
        h("div", { class: "label label--cyan" }, watched ? "BRIEFING WATCHED · REWATCH ANY TIME" : "NEW TO THIS BOSS? START HERE"),
        h("p", { class: "rd-video-text" }, `A ${mins}-minute video builds the boss up from much smaller problems, one rung at a time, with ${ep.checkpoints.length} checkpoints that pause for you.`),
        h("a", { class: "btn btn--lg rd-video-btn", href, onclick: () => sfx("click") }, `▶ WATCH THE BUILD-UP (${mins} MIN)`),
      ),
    );
  }
  function crumbLink(href, text) {
    return h("a", { class: "rd-crumb", href, onclick: () => sfx("click") }, text);
  }
  function dossier(raid) {
    const b = raid.boss;
    const exs = Array.isArray(b.examples) ? b.examples : [];
    return h(
      "div",
      { class: "rd-dossier" },
      h(
        "div",
        { class: "card rd-brief" },
        h("div", { class: "rd-brief-top" }, h("div", { class: "label label--cyan" }, "THE TASK — IN OUR WORDS"), b.url ? h("a", { class: "rd-ext", href: b.url, target: "_blank", rel: "noopener noreferrer" }, `ORIGINAL ON ${String(b.source || "").toUpperCase()} ↗`) : null),
        h("p", { class: "rd-story", html: rich(b.story) }),
        b.io ? h("div", { class: "label mt" }, "INPUT → OUTPUT") : null,
        b.io ? h("p", { class: "rd-iotext", html: rich(b.io) }) : null,
        (b.constraints || []).length ? h("div", { class: "label mt" }, "CONSTRAINTS") : null,
        (b.constraints || []).length ? h("ul", { class: "rd-cons" }, b.constraints.map((c) => h("li", { html: rich(c) }))) : null,
        (b.tags || []).length ? h("div", { class: "rd-tags" }, b.tags.map((t) => h("span", { class: "chip" }, String(t)))) : null,
        b.ratingNote ? h("p", { class: "rd-note muted" }, h("b", null, "RATING · "), String(b.ratingNote)) : null,
      ),
      exs.length
        ? h(
            "div",
            { class: "rd-exs" },
            exs.map((ex, i) =>
              h(
                "div",
                { class: "card card--flat rd-exc" },
                h("div", { class: "rd-brief-top" }, h("div", { class: "label" }, `EXAMPLE ${i + 1}`), copyBtn(String(ex.input || ""), "COPY INPUT")),
                h("div", { class: "rd-io-grid" }, ioBlock("INPUT", String(ex.input || "")), ioBlock("OUTPUT", String(ex.output || ""), "rd-pre--out")),
                ex.why ? h("p", { class: "rd-why", html: rich(ex.why) }) : null,
              ),
            ),
          )
        : null,
    );
  }
  function wallCard(raid) {
    return h(
      "div",
      { class: "card rd-wall" },
      h("div", { class: "rd-wall-bg", "aria-hidden": "true" }, "IMPOSSIBLE?"),
      h("div", { class: "label label--red" }, "THE WALL · WHY BRUTE FORCE DIES"),
      h("p", { class: "rd-wall-text", html: rich(raid.boss.wall, { nums: true }) }),
    );
  }
  function pretestCard(raid, onPick) {
    const pt = raid.boss.pretest;
    if (!pt || !Array.isArray(pt.options) || !pt.options.length) return null;
    let picked = rs(raid.id) && rs(raid.id).pretest != null ? rs(raid.id).pretest : null;
    const fb = h("div", { "aria-live": "polite" });
    const opts = pt.options.map((t, i) =>
      h(
        "button",
        { class: "option", type: "button", onclick: () => pick(i), onmouseenter: () => picked == null && sfx("hover") },
        h("span", { class: "key" }, "ABCDE"[i] || String(i + 1)),
        h("span", { html: rich(t) }),
      ),
    );
    function paint(anim) {
      opts.forEach((b, i) => {
        b.disabled = picked != null;
        b.classList.toggle("selected", i === picked);
      });
      fb.innerHTML = "";
      if (picked != null) {
        const f = feedback("info", "LOCKED IN — NOW THE TRUTH", rich(pt.reveal || ""));
        if (!anim) f.style.animation = "none";
        fb.appendChild(f);
      }
    }
    function pick(i) {
      if (picked != null) return;
      picked = i;
      up(raid.id, (r) => (r.pretest = i));
      sfx("lock");
      paint(true);
      onPick && onPick(i);
    }
    paint(false);
    return h(
      "div",
      { class: "card rd-pretest" },
      h("div", { class: "rd-brief-top" }, h("div", { class: "label label--amber" }, "GUT CHECK · UNGRADED"), h("span", { class: "label" }, "ANY ANSWER IS FINE")),
      h("div", { class: "rd-q", html: rich(pt.prompt) }),
      h("div", { class: `options ${pt.options.some((t) => String(t).length > 46) ? "" : "options--2"}` }, opts),
      fb,
      h("p", { class: "muted rd-small" }, "Committing to a guess before you learn makes the real answer stick."),
    );
  }

  function tower(raid, P, fresh) {
    const rr = (rs(raid.id) || {}).rungs || {};
    const n = raid.rungs.length;
    const nodes = [];
    /* summit: the boss */
    const bState = P.defeated ? "done" : P.allClear ? "cur" : "locked";
    const bossCard = h(
      "a",
      {
        class: "rd-node-card rd-boss-card",
        href: fightHref(raid),
        onclick: () => sfx(P.allClear ? "match" : "click"),
        "aria-label": `Boss: ${raid.codename}, ${raid.boss.title}. ${P.defeated ? "Defeated." : P.allClear ? "Ready to fight." : `Locked until all ${n} rungs are cleared — you can still fight early.`}`,
      },
      h("div", { class: "rd-node-top" }, h("span", { class: "rd-node-num" }, "SUMMIT · THE BOSS"), P.defeated ? h("span", { class: "chip chip--mint chip--solid" }, "DEFEATED") : P.allClear ? h("span", { class: "chip chip--red chip--solid pulse" }, "FIGHT ▸") : h("span", { class: "chip" }, `${n - P.cleared} RUNG${n - P.cleared === 1 ? "" : "S"} TO GO`)),
      h("div", { class: "rd-boss-name" }, raid.codename),
      h("div", { class: "rd-node-idea" }, `${raid.boss.title} · ${raid.boss.source} ${raid.boss.ref} · `, ratingChip(raid)),
      P.defeated
        ? h("div", { class: "rd-node-meta mint" }, `+${P.boss.xp || 0} XP · ${P.boss.clean ? "CLEAN KILL" : "ASSISTED KILL"}${P.boss.via === "honor" ? " · OFFICIAL JUDGE" : ""}`)
        : P.allClear
          ? h("div", { class: "rd-node-meta" }, "Every rung is yours. Time to fight.")
          : h("div", { class: "rd-node-meta muted" }, "Locked behind the climb — or fight it early if you dare ▸"),
    );
    nodes.push(h("div", { class: `rd-node rd-node--boss rd-node--${bState} ${P.allClear || P.defeated ? "lit" : ""} ${fresh === n ? "rd-node--fresh" : ""}`, role: "listitem" }, h("span", { class: "rd-node-mark rd-node-mark--boss", html: ICON.boss }), bossCard));
    /* rungs, top to bottom */
    for (let i = n - 1; i >= 0; i--) {
      const g = raid.rungs[i];
      const x = rr[g.id] || {};
      const state = i < P.cleared ? "done" : i === P.cleared ? "cur" : "locked";
      const inner = [
        h(
          "div",
          { class: "rd-node-top" },
          h("span", { class: "rd-node-num" }, `RUNG ${pad2(i + 1)}`),
          state === "done" ? h("span", { class: `chip chip--mint ${x.revealed ? "" : "chip--solid"}` }, x.revealed ? "PASSED" : "CLEARED") : state === "cur" ? h("span", { class: "chip chip--red chip--solid pulse" }, "CLIMB ▲") : h("span", { class: "chip" }, "LOCKED"),
        ),
        h("div", { class: "rd-node-title" }, g.title),
        state !== "locked" ? h("div", { class: "rd-node-idea", html: rich(g.idea) }) : h("div", { class: "rd-node-idea muted" }, `Clear rung ${i} to unlock.`),
        state === "done" ? h("div", { class: "rd-node-meta" }, `+${x.xp || 0} XP · ${many(x.hints || 0, "HINT")}${x.revealed ? " · SOLUTION REVEALED" : ""}`) : null,
        state === "cur" && (x.hints || x.misses) ? h("div", { class: "rd-node-meta amber" }, `IN PROGRESS · ${many(x.hints || 0, "HINT")} USED`) : null,
      ];
      const label = `Rung ${i + 1}: ${g.title}. ${state === "done" ? `Cleared, ${x.xp || 0} XP, ${x.hints || 0} hints.` : state === "cur" ? "Your current rung." : "Locked."}`;
      const card = state === "locked" ? h("div", { class: "rd-node-card", "aria-label": label, role: "group" }, inner) : h("a", { class: "rd-node-card", href: rungHref(raid, g), onclick: () => sfx("click"), "aria-label": label }, inner);
      nodes.push(
        h(
          "div",
          { class: `rd-node rd-node--${state} ${state !== "locked" ? "lit" : ""} ${fresh === i ? "rd-node--fresh" : ""}`, role: "listitem" },
          h("span", { class: "rd-node-mark", html: state === "done" ? ICON.check : state === "locked" ? ICON.lock : "" }, state === "cur" ? h("span", { class: "rd-you" }, "YOU") : null),
          card,
        ),
      );
    }
    nodes.push(h("div", { class: "rd-node rd-node--base", role: "listitem" }, h("span", { class: "rd-node-mark rd-node-mark--base" }), h("div", { class: "rd-base" }, h("span", { class: "label" }, "BASE CAMP"), h("span", { class: "muted" }, P.pretest == null ? " · answer the gut check, then climb" : " · every raid starts here"))));
    return h("div", { class: "rd-tower", role: "list", "aria-label": "The climb, from the boss at the top down to base camp" }, nodes);
  }

  function viewRaid(wrap, raid) {
    const P = prog(raid);
    const st = rs(raid.id) || {};
    const unlocked = P.allClear ? raid.rungs.length : P.cleared;
    const fresh = st.seen != null && unlocked > st.seen ? unlocked : -1;
    if (st.seen !== unlocked || !st.opened) {
      up(raid.id, (r) => {
        r.seen = unlocked;
        r.opened = r.opened || Date.now();
      });
    }
    const wallSec = h("div", { id: "rd-wall" });
    const climbSec = h("div", { id: "rd-climb" });
    const ctaSlot = h("div", { class: "rd-progress-cta" });
    const towerSlot = h("div");
    function paintCta() {
      const Q = prog(raid);
      let cta;
      if (Q.defeated) cta = h("a", { class: "btn btn--mint btn--lg", href: fightHref(raid), onclick: () => sfx("click") }, "REVISIT THE FIGHT ▸");
      else if (Q.allClear) cta = h("a", { class: "btn btn--lg", href: fightHref(raid), onclick: () => sfx("match") }, "FIGHT THE BOSS ▸");
      else if (Q.cleared > 0 || Q.pretest != null) cta = h("a", { class: "btn btn--lg", href: rungHref(raid, raid.rungs[Q.cleared]), onclick: () => sfx("click") }, `${Q.cleared ? "CONTINUE" : "START"} · RUNG ${Q.cleared + 1} ▲`);
      else
        cta = h(
          "button",
          {
            class: "btn btn--lg",
            type: "button",
            onclick: () => {
              sfx("whoosh");
              wallSec.scrollIntoView({ behavior: "smooth", block: "start" });
            },
          },
          "FACE THE WALL ▼",
        );
      ctaSlot.innerHTML = "";
      ctaSlot.appendChild(cta);
    }
    wrap.appendChild(raidTop(raid, P, crumbLink(hubHref(raid), "◂ ALL RAIDS")));
    wrap.appendChild(
      h(
        "div",
        { class: "rd-progress" },
        pips(raid, P),
        h("span", { class: "label" }, `${P.cleared}/${P.n} RUNGS${P.defeated ? " · BOSS DOWN" : ""}${P.xp ? ` · ${U.fmtInt(P.xp)} XP EARNED` : ""}`),
        ctaSlot,
      ),
    );
    paintCta();
    const video = buildUpCard(raid);
    if (video) wrap.appendChild(video);
    wallSec.append(OPT.ui.section("01", "THE WALL"), h("div", { class: "rd-wallgrid" }, dossier(raid), wallCard(raid)));
    wrap.appendChild(wallSec);
    const pre = pretestCard(raid, () => {
      paintCta();
      towerSlot.innerHTML = "";
      towerSlot.appendChild(tower(raid, prog(raid), -1));
    });
    if (pre) wrap.append(OPT.ui.section("02", "GUT CHECK"), pre);
    towerSlot.appendChild(tower(raid, P, fresh));
    climbSec.append(OPT.ui.section(pre ? "03" : "02", "THE CLIMB", h("span", { class: "label" }, "BOTTOM TO TOP · ONE IDEA PER RUNG")), towerSlot);
    wrap.appendChild(climbSec);
    if (fresh >= 0) {
      setTimeout(() => {
        const el = climbSec.querySelector(".rd-node--fresh");
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "center" });
        sfx("defuse");
      }, 450);
    }
  }

  /* ================================================================== *
   * RUNG VIEW                                                           *
   * ================================================================== */
  function rungHud(raid, P, idx) {
    return h(
      "div",
      { class: "rd-hud" },
      crumbLink(raidHref(raid), "◂ THE CLIMB"),
      h("div", { class: "rd-hud-mid" }, h("span", { class: "rd-hud-code" }, raid.codename), h("span", { class: "label" }, `RUNG ${idx + 1} / ${raid.rungs.length}`)),
      pips(raid, P),
    );
  }
  function lockedRung(wrap, raid, idx, P) {
    const cur = raid.rungs[Math.min(P.cleared, raid.rungs.length - 1)];
    wrap.append(
      rungHud(raid, P, idx),
      h(
        "div",
        { class: "card card--flat rd-locked" },
        icon("lock", "rd-locked-ic"),
        h("div", { class: "h2" }, `RUNG ${pad2(idx + 1)} IS LOCKED`),
        h("p", { class: "muted" }, `Rungs unlock in order — each one builds on the rung below. Clear rung ${P.cleared + 1} first.`),
        h("a", { class: "btn", href: rungHref(raid, cur), onclick: () => sfx("click") }, `GO TO RUNG ${P.cleared + 1} ▲`),
      ),
    );
  }
  function viewRung(wrap, raid, idx, ctx) {
    const rung = raid.rungs[idx];
    let P = prog(raid);
    if (idx > P.cleared) return lockedRung(wrap, raid, idx, P);
    let cleared = !!rungSt(raid.id, rung.id).cleared;
    let hudEl = rungHud(raid, P, idx);
    wrap.appendChild(hudEl);
    wrap.appendChild(
      h(
        "header",
        { class: "rd-rhead" },
        h("div", { class: "label label--red" }, `RUNG ${pad2(idx + 1)} // ${String(rung.title || "").toUpperCase()}`),
        h("div", { class: "rd-idea" }, h("span", { class: "rd-idea-tag" }, "THE ONE NEW IDEA"), h("p", { class: "rd-idea-text", html: rich(rung.idea) })),
      ),
    );

    /* ---- learn column ---- */
    const learn = h("div", { class: "rd-col" });
    learn.appendChild(
      panel(
        "THE PROBLEM",
        "",
        h("p", { class: "rd-problem", html: rich(rung.problem) }),
        rung.practice && rung.practice.url
          ? h("a", { class: "rd-practice", href: rung.practice.url, target: "_blank", rel: "noopener noreferrer" }, h("span", { class: "label label--cyan" }, "PRACTICE"), h("span", null, rung.practice.label || rung.practice.url), " ↗")
          : null,
      ),
    );
    const explain = Array.isArray(rung.explain) ? rung.explain : rung.explain ? [rung.explain] : [];
    if (explain.length) learn.appendChild(panel("THE 1-MINUTE BRIEFING", "", explain.map((p) => h("p", { class: "rd-para", html: rich(p) }))));
    const st = stepper(rung.example);
    if (!st.empty) learn.appendChild(panel("WORKED EXAMPLE", "", st.el));

    /* ---- prove column ---- */
    const prove = h("div", { class: "rd-col" });
    const worth = h("span", { class: "label" });
    const clearSlot = h("div", { class: "rd-clear-slot" });
    const chk = makeCheck(rung.check, {
      seed: raid.id + ":" + rung.id,
      solved: cleared,
      onMiss: () => {
        upRung(raid.id, rung.id, (x) => (x.misses = (x.misses || 0) + 1));
        paintWorth();
      },
      onSolve: () => clear(false),
    });
    const checkCard = h(
      "section",
      { class: "card card--accent rd-panel rd-checkcard" },
      h("div", { class: "rd-brief-top" }, h("div", { class: "label label--red" }, `PROVE IT · ${CHECK_TAG[(rung.check || {}).type] || "CHECK"}`), worth),
      chk.el,
      clearSlot,
    );
    prove.appendChild(checkCard);
    const hintsBox = h("div", { class: "rd-hints" });
    prove.appendChild(h("section", { class: "card rd-panel" }, hintsBox));
    const codeBox = h("div", { class: "rd-codebox" });
    prove.appendChild(h("section", { class: "card rd-panel" }, codeBox));
    if (rung.task && rung.task.tests) prove.appendChild(taskCard(raid, rung, ctx));
    wrap.appendChild(h("div", { class: "rd-rgrid" }, learn, prove));

    function paintWorth() {
      if (cleared) {
        const x = rungSt(raid.id, rung.id);
        worth.textContent = `EARNED ${x.xp || 0} XP`;
        worth.className = "label label--mint";
        return;
      }
      const x = rungSt(raid.id, rung.id);
      const xp = rungXP(rung, x, false);
      const full = Number(rung.xp) || 40;
      worth.textContent = xp < full ? `WORTH ${xp} / ${full} XP` : `WORTH ${full} XP`;
      worth.className = `label ${xp < full ? "label--amber" : "label--mint"}`;
    }
    function paintHints() {
      const hs = Array.isArray(rung.hints) ? rung.hints : [];
      const used = clamp(rungSt(raid.id, rung.id).hints || 0, 0, hs.length);
      hintsBox.innerHTML = "";
      hintsBox.appendChild(
        h(
          "div",
          { class: "rd-brief-top" },
          h("div", { class: "label label--cyan" }, "HINT LADDER"),
          cleared ? h("span", { class: "label" }, "FREE TO READ NOW") : h("span", { class: `label ${used ? "label--amber" : ""}` }, `${used}/${hs.length} USED · MAX ${Math.round(HINT_CAP[clamp(used, 0, 3)] * 100)}% XP`),
        ),
      );
      hs.forEach((t, i) => {
        if (cleared || i < used) hintsBox.appendChild(h("div", { class: `rd-hint ${i < used ? "used" : ""}` }, h("span", { class: "rd-hint-n" }, `HINT ${i + 1}`), h("div", { html: rich(t) })));
        else if (i === used)
          hintsBox.appendChild(
            h(
              "button",
              {
                class: "btn btn--ghost btn--block rd-hint-btn",
                type: "button",
                onclick: () => {
                  upRung(raid.id, rung.id, (x) => (x.hints = Math.max(x.hints || 0, i + 1)));
                  sfx("lock");
                  paintHints();
                  paintWorth();
                  const shown = hintsBox.querySelectorAll(".rd-hint");
                  const last = shown[shown.length - 1];
                  if (last) flash(last, "rd-pop");
                },
              },
              `TAKE HINT ${i + 1} · MAX XP → ${Math.round(HINT_CAP[clamp(i + 1, 0, 3)] * 100)}%`,
            ),
          );
        else hintsBox.appendChild(h("div", { class: "rd-hint rd-hint--locked", "aria-hidden": "true" }, h("span", { class: "rd-hint-n" }, `HINT ${i + 1}`), h("span", { class: "muted" }, i === hs.length - 1 ? "almost the answer" : "stronger")));
      });
    }
    function paintCode() {
      codeBox.innerHTML = "";
      if (!rung.code) return;
      if (cleared) {
        codeBox.append(h("div", { class: "rd-brief-top" }, h("div", { class: "label label--mint" }, "REFERENCE SOLUTION · THIS RUNG"), copyBtn(String(rung.code))), OPT.ui.code(String(rung.code)));
        return;
      }
      codeBox.append(
        h(
          "div",
          { class: "rd-lockbox" },
          icon("lock", "rd-lockbox-ic"),
          h("div", null, h("div", { class: "label" }, "REFERENCE SOLUTION · LOCKED"), h("p", { class: "muted rd-small" }, "Unlocks when you clear this rung. Stuck for good? Reveal it — the rung counts as passed, at 20% XP.")),
          h("button", { class: "btn btn--sm btn--amber", type: "button", onclick: () => askReveal() }, "REVEAL"),
        ),
      );
    }
    function askReveal() {
      OPT.ui.modal({
        kicker: "REVEAL SOLUTION",
        title: "SHOW THE ANSWER?",
        body: h(
          "div",
          { class: "stack" },
          h("p", { style: { margin: 0 } }, "You'll see the answer to the check and this rung's reference code. The rung counts as passed so the next one unlocks."),
          h("p", { class: "muted", style: { margin: 0 } }, `Cost: this rung pays ${Math.round(REVEAL_CAP * 100)}% XP, and the boss kill will count as assisted (−${Math.round(KILL.reveal * 100)}% kill XP, rated 0.85).`),
        ),
        actions: [
          { label: "KEEP TRYING", kind: "ghost" },
          {
            label: "REVEAL",
            kind: "amber",
            onClick: () => {
              chk.reveal();
              clear(true);
            },
          },
        ],
      });
    }
    function clear(viaReveal) {
      if (cleared) return;
      cleared = true;
      const x = rungSt(raid.id, rung.id);
      const xp = rungXP(rung, x, viaReveal);
      upRung(raid.id, rung.id, (y) => {
        y.cleared = Date.now();
        y.xp = xp;
        if (viaReveal) y.revealed = true;
      });
      OPT.player.addXP(xp, `Boss Raid · ${raid.codename} · rung ${idx + 1}`);
      OPT.player.log("raids");
      if (totalClearedRungs() === 1) OPT.player.award("raid-first-rung", "FIRST HOLD", "Cleared your first Boss Raid rung.");
      P = prog(raid);
      sfx(viaReveal ? "lock" : "defuse");
      ctx.later(() => sfx("correct"), 160);
      paintAfter(true);
    }
    function paintAfter(anim) {
      const x = rungSt(raid.id, rung.id);
      const next = raid.rungs[idx + 1];
      clearSlot.innerHTML = "";
      const misses = x.misses || 0;
      const banner = h(
        "div",
        { class: `rd-clear ${anim ? "anim" : ""} ${x.revealed ? "rd-clear--rev" : ""}` },
        h("div", { class: "rd-clear-word" }, x.revealed ? "RUNG PASSED" : "RUNG CLEARED"),
        h("div", { class: "rd-clear-sub" }, `+${x.xp || 0} XP · ${many(x.hints || 0, "HINT")} · ${many(misses, "MISS", "MISSES")}${x.revealed ? " · REVEALED" : ""}`),
        next
          ? h("div", { class: "rd-unlock" }, h("span", { class: "rd-unlock-ic", html: ICON.lock }), h("div", null, h("div", { class: "label label--mint" }, `RUNG ${pad2(idx + 2)} UNLOCKED`), h("div", { class: "rd-unlock-t" }, next.title)))
          : h("div", { class: "rd-unlock rd-unlock--boss" }, h("span", { class: "rd-unlock-ic", html: ICON.boss }), h("div", null, h("div", { class: "label label--red" }, "THE CLIMB IS DONE"), h("div", { class: "rd-unlock-t" }, `${raid.codename} is exposed.`))),
        h(
          "div",
          { class: "rd-clear-go" },
          next ? h("a", { class: "btn btn--mint", href: rungHref(raid, next), onclick: () => sfx("whoosh") }, `CLIMB TO RUNG ${idx + 2} ▲`) : h("a", { class: "btn", href: fightHref(raid), onclick: () => sfx("match") }, "FACE THE BOSS ▲"),
          h("a", { class: "btn btn--ghost btn--sm", href: raidHref(raid), onclick: () => sfx("click") }, "THE TOWER"),
        ),
      );
      clearSlot.appendChild(banner);
      paintWorth();
      paintHints();
      paintCode();
      P = prog(raid);
      const nh = rungHud(raid, P, idx);
      hudEl.replaceWith(nh);
      hudEl = nh;
      if (anim) {
        ctx.later(() => {
          banner.scrollIntoView && banner.scrollIntoView({ behavior: "smooth", block: "nearest" });
          burstAt(banner, x.revealed ? ["#FFC24B", "#ECE8E1"] : ["#3EF0B8", "#ECE8E1", "#4FD1FF", "#FFC24B"]);
        }, 60);
      }
    }
    paintWorth();
    paintHints();
    paintCode();
    if (cleared) paintAfter(false);

    ctx.keys = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector(".modal-wrap") || isTyping(e.target)) return;
      if (e.key === "ArrowRight" && !st.empty) {
        st.go(1);
        e.preventDefault();
      } else if (e.key === "ArrowLeft" && !st.empty) {
        st.go(-1);
        e.preventDefault();
      } else if (chk.key && chk.key(e)) e.preventDefault();
    };
  }

  /* ---- optional coding task on a rung ---- */
  function taskCard(raid, rung, ctx) {
    const task = rung.task;
    const tests = Array.isArray(task.tests) ? task.tests : [];
    const saved = ((rs(raid.id) || {}).tasks || {})[rung.id] || {};
    let passed = !!saved.passed;
    const upTask = (fn) =>
      up(raid.id, (r) => {
        r.tasks = r.tasks || {};
        fn((r.tasks[rung.id] = r.tasks[rung.id] || {}));
      });
    const saveDraft = U.debounce((v) => upTask((t) => (t.draft = v)), 500);
    const ed = codeEditor({ value: saved.draft != null ? saved.draft : String(task.starter || ""), label: `Code task for rung ${rung.title}`, rows: 9, onChange: saveDraft, onRun: () => go() });
    const results = resultList();
    const verdict = h("div", { class: "rd-verdict", "aria-live": "polite" });
    const runBtn = h("button", { class: "btn btn--cyan", type: "button", onclick: () => go() }, `RUN ${many(tests.length, "TEST")}`);
    const stopBtn = h("button", { class: "btn btn--ghost btn--sm", type: "button", hidden: true, onclick: () => stop() }, "STOP");
    const badge = h("span", { class: `chip ${passed ? "chip--mint chip--solid" : "chip--amber"}` }, passed ? "COMPLETE" : `+${TASK_XP} XP`);
    let running = false;
    let cancelled = false;
    ed.ta.addEventListener("focus", () => RUN.state === "idle" && HTTP_OK && RUN.load(), { once: true });
    function stop() {
      if (!running) return;
      cancelled = true;
      RUN.kill();
    }
    async function go() {
      if (running) return;
      const code = ed.get();
      if (!code.trim()) return OPT.ui.toast("WRITE SOME CODE FIRST", "amber", 1800);
      running = true;
      cancelled = false;
      runBtn.disabled = true;
      stopBtn.hidden = false;
      verdict.innerHTML = "";
      verdict.appendChild(h("div", { class: "rd-vbar rd-vbar--run" }, "JUDGING…"));
      results.reset(tests, tests.map((t, i) => t.name || `TEST ${i + 1}`));
      sfx("click");
      const res = await judge(code, tests, {
        cancelled: () => cancelled || !ctx.alive,
        onPhase: (k) => k !== "ready" && (verdict.firstChild.textContent = k === "restart" ? "RESTARTING PYTHON…" : "LOADING PYTHON…"),
        onStart: (i) => {
          results.start(i);
          verdict.firstChild.textContent = `JUDGING · TEST ${i + 1} / ${tests.length}`;
        },
        onResult: (i, v) => results.set(i, v),
      });
      running = false;
      runBtn.disabled = false;
      stopBtn.hidden = true;
      if (!ctx.alive) return;
      showVerdict(verdict, res, tests, "TEST", results);
      const all = res.python && !res.stopped && res.out.length === tests.length && res.out.every((v) => v && v.v === "AC");
      if (all && !passed) {
        passed = true;
        upTask((t) => (t.passed = Date.now()));
        OPT.player.addXP(TASK_XP, `Boss Raid · ${raid.codename} · code task`);
        OPT.player.log("raids");
        badge.className = "chip chip--mint chip--solid";
        badge.textContent = "COMPLETE";
        burstAt(verdict, ["#3EF0B8", "#4FD1FF", "#ECE8E1"]);
        OPT.ui.toast(`TASK COMPLETE · +${TASK_XP} XP`, "mint", 2400);
      }
    }
    ctx.cleanups.push(() => {
      if (!running) return;
      cancelled = true;
      RUN.kill();
    });
    return h(
      "section",
      { class: "card card--cyan rd-panel rd-task" },
      h("div", { class: "rd-brief-top" }, h("div", { class: "label label--cyan" }, "BONUS OP · CODE IT"), badge),
      h("p", { class: "rd-para", html: rich(task.prompt) }),
      ed.el,
      editorHelp(ed),
      h("div", { class: "rd-jbar" }, runBtn, stopBtn, pyStatus(ctx)),
      verdict,
      results.el,
    );
  }
  function showVerdict(el, res, tests, unit, results) {
    el.innerHTML = "";
    if (!res.python) {
      el.appendChild(h("div", { class: "rd-vbar rd-vbar--warn" }, h("b", null, "JUDGE UNAVAILABLE"), h("span", null, "Python couldn't start in this browser. Use the official judge.")));
      return { all: false };
    }
    const n = tests.length;
    const ok = res.out.filter((v) => v && v.v === "AC").length;
    if (ok === n && !res.stopped) {
      const maxMs = Math.max(0, ...res.out.map((v) => v.ms || 0));
      el.appendChild(h("div", { class: "rd-vbar rd-vbar--ac" }, h("b", null, "ACCEPTED"), h("span", null, `${n}/${n} ${unit}S · SLOWEST ${Math.round(maxMs)} MS`)));
      sfx("correct");
      return { all: true };
    }
    const k = res.out.findIndex((v) => !v || v.v !== "AC");
    const v = res.out[k] || { v: "SKIP" };
    const word = res.stopped && v.v === "SKIP" ? "STOPPED" : `${VWORD[v.v] || v.v} ON ${unit} ${k + 1}`;
    el.appendChild(h("div", { class: `rd-vbar rd-vbar--${v.v}` }, h("b", null, word), h("span", null, `${ok}/${n} PASSED`)));
    if (!res.stopped) sfx("wrong");
    if (results && k >= 0 && v.v !== "SKIP") results.open(k);
    return { all: false };
  }

  /* ================================================================== *
   * FIGHT VIEW: all together + the judge                               *
   * ================================================================== */
  function viewFight(wrap, raid, ctx) {
    const b = raid.boss;
    const fin = raid.final || {};
    let P = prog(raid);
    const headSlot = h("div");
    const togetherSlot = h("div");
    function paintHead() {
      P = prog(raid);
      headSlot.innerHTML = "";
      headSlot.appendChild(raidTop(raid, P, crumbLink(raidHref(raid), "◂ THE CLIMB")));
      if (P.defeated)
        headSlot.appendChild(
          h(
            "div",
            { class: "rd-banner rd-banner--won" },
            icon("check"),
            h("div", null, h("b", null, "DEFEATED"), ` · ${new Date(P.boss.defeated).toLocaleDateString()} · +${P.boss.xp || 0} XP · ${P.boss.clean ? "clean kill" : "assisted kill"}${P.boss.via === "honor" ? " · official judge" : ""}. The judge still runs — rewards are once per boss.`),
          ),
        );
      else if (!P.allClear)
        headSlot.appendChild(
          h(
            "div",
            { class: "rd-banner rd-banner--early" },
            icon("climb"),
            h("div", null, h("b", null, "FIGHTING EARLY. "), `You've cleared ${P.cleared} of ${P.n} rungs. Bold — the ladder is still there if the boss hits back. `, h("a", { class: "rd-inline-link", href: rungHref(raid, raid.rungs[P.cleared]) }, `Rung ${P.cleared + 1} ▸`)),
          ),
        );
    }
    paintHead();
    wrap.appendChild(headSlot);
    const det = h("details", { class: "rd-details" }, h("summary", null, h("span", { class: "label label--cyan" }, "BOSS DOSSIER"), h("span", { class: "muted" }, " the task, I/O, constraints, examples")), dossier(raid));
    if (window.matchMedia && matchMedia("(min-width: 1000px)").matches) det.open = true;
    wrap.appendChild(det);

    function paintTogether() {
      P = prog(raid);
      togetherSlot.innerHTML = "";
      togetherSlot.appendChild(OPT.ui.section("04", "ALL TOGETHER"));
      if (!P.allClear && !P.defeated) {
        togetherSlot.appendChild(
          h(
            "div",
            { class: "card card--flat rd-locked rd-locked--row" },
            icon("lock", "rd-locked-ic"),
            h("div", null, h("div", { class: "h3" }, "THE ASSEMBLY BRIEF IS LOCKED"), h("p", { class: "muted" }, `Clear all ${P.n} rungs to see how they click together — the blueprint, the pitfalls and the full solution.`)),
            h("a", { class: "btn btn--sm", href: rungHref(raid, raid.rungs[P.cleared]) }, `RUNG ${P.cleared + 1} ▲`),
          ),
        );
        return;
      }
      const assemble = Array.isArray(fin.assemble) ? fin.assemble : fin.assemble ? [fin.assemble] : [];
      const left = h(
        "div",
        { class: "rd-col" },
        h("section", { class: "card rd-panel" }, h("div", { class: "label label--cyan" }, "HOW THE RUNGS CLICK TOGETHER"), assemble.map((p) => h("p", { class: "rd-para", html: rich(p, { raid }) })), fin.complexity ? h("div", { class: "rd-cx" }, h("span", { class: "label" }, "COMPLEXITY"), h("span", { html: rich(fin.complexity) })) : null),
        (fin.pitfalls || []).length ? h("section", { class: "card rd-panel card--amber" }, h("div", { class: "label label--amber" }, "PITFALLS THAT KILL RUNS"), h("ul", { class: "rd-pitfalls" }, fin.pitfalls.map((p) => h("li", { html: rich(p) })))) : null,
      );
      const right = h("div", { class: "rd-col" });
      const labels = Array.isArray(fin.labels) ? fin.labels : [];
      const nLines = String(fin.code || "").replace(/\n+$/, "").split("\n").length;
      const showCode = P.finalRevealed || P.defeated;
      right.appendChild(
        h(
          "section",
          { class: "card rd-panel" },
          h("div", { class: "rd-brief-top" }, h("div", { class: "label label--red" }, "BLUEPRINT · WHERE EACH RUNG LIVES"), h("span", { class: "label" }, `${nLines} LINES`)),
          labels.length ? legend(raid, labels) : h("p", { class: "muted" }, "No blueprint for this raid."),
          showCode
            ? finalCode(raid)
            : h(
                "div",
                { class: "rd-lockbox" },
                icon("lock", "rd-lockbox-ic"),
                h("div", null, h("div", { class: "label" }, "THE FULL SOLUTION · LOCKED"), h("p", { class: "muted rd-small" }, `Try to write it from the blueprint first. Revealing it makes your kill assisted (−${Math.round(KILL.finalReveal * 100)}% kill XP, rated 0.85). It opens for free once the boss is down.`)),
                h("button", { class: "btn btn--sm btn--amber", type: "button", onclick: () => askFinal() }, "REVEAL"),
              ),
        ),
      );
      togetherSlot.appendChild(h("div", { class: "rd-rgrid rd-rgrid--even" }, left, right));
    }
    function askFinal() {
      OPT.ui.modal({
        kicker: "REVEAL THE FULL SOLUTION",
        title: "SHOW THE BOSS CODE?",
        body: h("div", { class: "stack" }, h("p", { style: { margin: 0 } }, "You'll see the complete reference solution, line by line, tagged with the rung that taught each part."), h("p", { class: "muted", style: { margin: 0 } }, `Your kill then counts as assisted: −${Math.round(KILL.finalReveal * 100)}% kill XP and a 0.85 rated result instead of 1.`)),
        actions: [
          { label: "I'LL WRITE IT", kind: "ghost" },
          {
            label: "REVEAL",
            kind: "amber",
            onClick: () => {
              up(raid.id, (r) => ((r.boss = r.boss || {}).revealed = Date.now()));
              sfx("lock");
              paintTogether();
              paintFightTools();
            },
          },
        ],
      });
    }
    paintTogether();
    wrap.appendChild(togetherSlot);

    /* ---- the fight ---- */
    wrap.appendChild(OPT.ui.section("05", "BOSS FIGHT", h("span", { class: "label" }, `${String(b.source || "").toUpperCase()} ${b.ref || ""} · RATED ${b.ratingIsEstimate ? "≈" : ""}${b.rating}${b.ratingIsEstimate ? " EST." : ""}`)));
    const official = h(
      "section",
      { class: "card card--cyan rd-panel rd-official" },
      h("div", { class: "label label--cyan" }, "OFFICIAL JUDGE"),
      h("p", { class: "rd-para" }, `The real thing: ${b.source}'s own tests and limits. Paste your Python there (pick a Python 3 or PyPy 3 compiler).`),
      h(
        "div",
        { class: "row" },
        b.url ? h("a", { class: "btn btn--cyan", href: b.url, target: "_blank", rel: "noopener noreferrer", onclick: () => sfx("click") }, `FIGHT ON ${String(b.source || "").toUpperCase()} ↗`) : null,
        h("button", { class: "btn btn--ghost btn--sm", type: "button", onclick: () => honor() }, "I GOT ACCEPTED THERE"),
      ),
    );
    const STARTER = "import sys\n\ndef main():\n    data = sys.stdin.read().split()\n    # parse the input, solve, print the answer\n\n\nmain()\n";
    const draft0 = (rs(raid.id) || {}).draft;
    const saveDraft = U.debounce((v) => up(raid.id, (r) => (r.draft = v)), 600);
    const ed = codeEditor({ value: draft0 != null ? draft0 : STARTER, label: `Your solution for ${b.title}`, rows: 18, onChange: saveDraft, onRun: () => go("examples"), onSubmit: () => go("submit") });
    ed.ta.addEventListener("focus", () => RUN.state === "idle" && HTTP_OK && RUN.load(), { once: true });
    const exN = (b.examples || []).length;
    const tN = (fin.tests || []).length;
    const runBtn = h("button", { class: "btn btn--cyan", type: "button", disabled: exN ? null : true, onclick: () => go("examples") }, `RUN ${many(exN, "EXAMPLE")}`);
    const subBtn = h("button", { class: "btn", type: "button", disabled: tN ? null : true, onclick: () => go("submit") }, `SUBMIT · ${many(tN, "TEST")}`);
    const stopBtn = h("button", { class: "btn btn--ghost btn--sm", type: "button", hidden: true, onclick: () => stop() }, "STOP");
    const toolsRow = h("div", { class: "rd-edtools" });
    const verdict = h("div", { class: "rd-verdict", "aria-live": "polite" });
    const results = resultList();
    function paintFightTools() {
      P = prog(raid);
      toolsRow.innerHTML = "";
      toolsRow.append(
        h("span", { class: "label" }, "SOLUTION.PY"),
        h(
          "span",
          { class: "rd-edtools-r" },
          P.finalRevealed || P.defeated
            ? h(
                "button",
                {
                  class: "rd-mini",
                  type: "button",
                  onclick: () => {
                    ed.set(String(fin.code || ""));
                    sfx("select");
                    OPT.ui.toast("REFERENCE LOADED", "amber", 1800, "Run it, read it, then try writing it yourself.");
                  },
                },
                "LOAD REFERENCE",
              )
            : null,
          copyBtn(() => ed.get(), "COPY CODE"),
          h(
            "button",
            {
              class: "rd-mini",
              type: "button",
              onclick: () => {
                if (ed.get() !== STARTER && !confirm("Replace your code with the empty template?")) return;
                ed.set(STARTER);
                sfx("whoosh");
              },
            },
            "RESET",
          ),
        ),
      );
    }
    paintFightTools();
    let running = false;
    let cancelled = false;
    function stop() {
      if (!running) return;
      cancelled = true;
      RUN.kill();
    }
    async function go(kind) {
      if (running) return;
      const submit = kind === "submit";
      const tests = submit ? fin.tests || [] : b.examples || [];
      if (!tests.length) return;
      const code = ed.get();
      if (!code.trim() || code === STARTER) {
        OPT.ui.toast("WRITE YOUR SOLUTION FIRST", "amber", 2200, "The template only reads the input.");
        return;
      }
      running = true;
      cancelled = false;
      runBtn.disabled = subBtn.disabled = true;
      stopBtn.hidden = false;
      if (submit) up(raid.id, (r) => ((r.boss = r.boss || {}).attempts = ((r.boss || {}).attempts || 0) + 1));
      verdict.innerHTML = "";
      verdict.appendChild(h("div", { class: "rd-vbar rd-vbar--run" }, submit ? "SUBMITTING…" : "RUNNING EXAMPLES…"));
      results.reset(tests, tests.map((t, i) => (submit ? t.name || `TEST ${i + 1}` : `EXAMPLE ${i + 1}`)));
      sfx("click");
      const res = await judge(code, tests, {
        cancelled: () => cancelled || !ctx.alive,
        onPhase: (k) => k !== "ready" && (verdict.firstChild.textContent = k === "restart" ? "RESTARTING PYTHON AFTER A TIME-OUT…" : "LOADING PYTHON…"),
        onStart: (i) => {
          results.start(i);
          verdict.firstChild.textContent = `${submit ? "JUDGING" : "RUNNING"} · ${submit ? "TEST" : "EXAMPLE"} ${i + 1} / ${tests.length}`;
        },
        onResult: (i, v) => results.set(i, v),
      });
      running = false;
      runBtn.disabled = !exN;
      subBtn.disabled = !tN;
      stopBtn.hidden = true;
      if (!ctx.alive) return;
      const sv = showVerdict(verdict, res, tests, submit ? "TEST" : "EXAMPLE", results);
      const okCount = res.out.filter((v) => v && v.v === "AC").length;
      if (submit) up(raid.id, (r) => ((r.boss = r.boss || {}).best = Math.max((r.boss || {}).best || 0, okCount)));
      if (sv.all && submit) {
        if (prog(raid).defeated) OPT.ui.toast("ACCEPTED", "mint", 2400, "Already defeated — clean replay.");
        else
          setTimeout(
            () =>
              defeatBoss(raid, "judge", () => {
                if (!ctx.alive) return;
                paintHead();
                paintTogether();
                paintFightTools();
              }),
            350,
          );
      } else if (sv.all) OPT.ui.toast("EXAMPLES PASS", "mint", 2600, `Now SUBMIT — ${many(tN, "test")}, edge cases first.`);
    }
    function honor() {
      if (prog(raid).defeated) {
        OPT.ui.toast("ALREADY DEFEATED", "cyan", 2200);
        return;
      }
      const Pn = prog(raid);
      const xp = Math.round((Number(fin.xp) || 300) * killFactor(Pn));
      OPT.ui.modal({
        kicker: "HONOR SYSTEM",
        title: "CLAIM THE KILL?",
        body: h(
          "div",
          { class: "stack" },
          h("p", { style: { margin: 0 } }, `Only claim it if ${b.source} showed `, h("b", { class: "mint" }, "Accepted"), ` for ${b.ref} · ${b.title}.`),
          h("p", { class: "muted", style: { margin: 0 } }, `Same reward as the in-browser judge: +${xp} XP and a rated result in ${OPT.topic(raid.topic || "foundations").name}.`),
        ),
        actions: [
          { label: "NOT YET", kind: "ghost" },
          {
            label: "CLAIM THE KILL",
            kind: "mint",
            onClick: () =>
              setTimeout(
                () =>
                  defeatBoss(raid, "honor", () => {
                    if (!ctx.alive) return;
                    paintHead();
                    paintTogether();
                    paintFightTools();
                  }),
                60,
              ),
          },
        ],
      });
    }
    ctx.cleanups.push(() => {
      if (!running) return;
      cancelled = true;
      RUN.kill();
    });
    wrap.appendChild(
      h(
        "div",
        { class: "rd-fight" },
        official,
        h(
          "section",
          { class: "card card--accent rd-panel rd-judge" },
          h("div", { class: "rd-brief-top" }, h("div", { class: "label label--red" }, "IN-BROWSER JUDGE · PYTHON 3"), h("span", { class: "label" }, `${TEST_TIMEOUT / 1000} S PER TEST · STDIN → STDOUT`)),
          toolsRow,
          ed.el,
          editorHelp(ed),
          h("div", { class: "rd-jbar" }, runBtn, subBtn, stopBtn),
          pyStatus(ctx),
          verdict,
          results.el,
        ),
      ),
    );
  }
  function legend(raid, labels) {
    return h(
      "ol",
      { class: "rd-legend" },
      labels.map((lab) => {
        const i = raid.rungs.findIndex((g) => g.id === lab.rung);
        const [a, z] = Array.isArray(lab.lines) ? lab.lines : [0, 0];
        return h(
          "li",
          { style: { "--rc": rungColor(i) } },
          h("span", { class: "rd-rref", title: i >= 0 ? raid.rungs[i].title : "" }, i >= 0 ? `R${i + 1}` : String(lab.rung || "?").toUpperCase()),
          h("span", { class: "rd-legend-l" }, a === z ? `LINE ${a}` : `LINES ${a}–${z}`),
          h("span", { class: "rd-legend-t" }, h("span", { html: rich(lab.note) }), i >= 0 ? h("span", { class: "muted" }, ` · ${raid.rungs[i].title}`) : null),
        );
      }),
    );
  }
  function finalCode(raid) {
    const fin = raid.final || {};
    const lines = String(fin.code || "").replace(/\n+$/, "").split("\n");
    const tag = new Array(lines.length).fill(null);
    (fin.labels || []).forEach((lab) => {
      const i = raid.rungs.findIndex((g) => g.id === lab.rung);
      const [a, z] = Array.isArray(lab.lines) ? lab.lines : [0, -1];
      for (let ln = a; ln <= z; ln++) if (ln >= 1 && ln <= lines.length && !tag[ln - 1]) tag[ln - 1] = { i, first: ln === a };
    });
    return h(
      "div",
      { class: "rd-final" },
      h("div", { class: "rd-brief-top" }, h("div", { class: "label label--mint" }, "THE FULL SOLUTION"), copyBtn(String(fin.code || ""))),
      h(
        "div",
        { class: "rd-final-scroll", tabindex: "0", role: "region", "aria-label": "Full solution code" },
        h(
          "div",
          { class: "rd-final-in code" },
          lines.map((src, j) => {
            const t = tag[j];
            return h(
              "div",
              { class: `rd-fl ${t ? "tagged" : ""} ${t && t.first ? "first" : ""}`, style: t ? { "--rc": rungColor(t.i) } : null },
              h("span", { class: "rd-fl-n" }, String(j + 1)),
              h("span", { class: "rd-fl-tag" }, t && t.first ? (t.i >= 0 ? `R${t.i + 1}` : "") : ""),
              h("span", { class: "rd-fl-src", html: U.highlightPy(src) || " " }),
            );
          }),
        ),
      ),
    );
  }

  /* ================================================================== *
   * Register                                                            *
   * ================================================================== */
  function notFound(wrap, id) {
    wrap.appendChild(
      h(
        "div",
        { class: "card card--flat rd-locked" },
        icon("boss", "rd-locked-ic"),
        h("div", { class: "h2" }, "NO SUCH RAID"),
        h("p", { class: "muted" }, `Nothing is registered as “${String(id).slice(0, 40)}”.`),
        h("a", { class: "btn", href: qs(null) }, "ALL RAIDS"),
      ),
    );
  }
  OPT.register("raids", {
    title: "Boss Raids",
    render(root, params) {
      root.classList.add("rd-root");
      const timers = [];
      const ctx = {
        alive: true,
        subs: [],
        cleanups: [],
        keys: null,
        later(fn, ms) {
          timers.push(setTimeout(() => ctx.alive && fn(), ms));
        },
      };
      function draw() {
        root.innerHTML = "";
        const wrap = h("div", { class: "rd" });
        root.appendChild(wrap);
        try {
          if (!params.id) return viewHub(wrap, params.sample === "1" || !realRaids().length);
          const raid = getRaid(params.id);
          if (!raid) return notFound(wrap, params.id);
          document.title = `${raid.codename} — Boss Raids — OPTIMAL//`;
          if (params.rung) {
            const idx = raid.rungs.findIndex((g) => g.id === params.rung);
            if (idx < 0) return notFound(wrap, `${params.id} / ${params.rung}`);
            return viewRung(wrap, raid, idx, ctx);
          }
          if (params.fight) return viewFight(wrap, raid, ctx);
          return viewRaid(wrap, raid, ctx);
        } catch (e) {
          console.error(e);
          wrap.appendChild(h("div", { class: "card card--accent" }, h("div", { class: "h3" }, "This raid screen broke."), h("pre", { class: "code" }, String(e && e.stack ? e.stack : e))));
        }
      }
      const wantSample = !(OPT.data.raids && OPT.data.raids.sample) && (params.sample === "1" || params.id === "sample" || !realRaids().length);
      if (wantSample) {
        root.appendChild(h("div", { class: "rd" }, h("div", { class: "label label--red pulse rd-loading" }, "DEPLOYING RAIDS…")));
        loadSample().then(() => ctx.alive && draw());
      } else draw();
      const onKey = (e) => ctx.keys && ctx.keys(e);
      document.addEventListener("keydown", onKey);
      return () => {
        ctx.alive = false;
        document.removeEventListener("keydown", onKey);
        timers.forEach(clearTimeout);
        ctx.subs.forEach((off) => off());
        ctx.cleanups.forEach((fn) => {
          try {
            fn();
          } catch (e) {
            console.error(e);
          }
        });
        setTimeout(() => {
          if (OPT.parseHash().name !== "raids") RUN.kill(); // free Pyodide's memory once you leave raids
        }, 0);
      };
    },
  });

  /* tiny API for the lobby card + debugging */
  OPT.raids = {
    list: allRaids,
    progress: prog,
    runner: RUN,
    tag() {
      const L = realRaids();
      if (!L.length) return "NEW";
      const d = L.filter((r) => prog(r).defeated).length;
      return d ? `${d}/${L.length} DOWN` : many(L.length, "BOSS", "BOSSES");
    },
  };
})();
