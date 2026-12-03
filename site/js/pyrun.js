/* =====================================================================
   OPTIMAL// shared Python runner — Pyodide in the killable module worker
   js/raid-runner.worker.js (the Boss Raid judge), used by the Range's
   Stress Test Lab and the Drills' Template Sprints. One worker per page;
   a run that overruns its time limit terminates the worker and the next
   run starts a fresh one (the browser keeps Pyodide cached).
   Boss Raids keep their own copy of this lifecycle (js/views/raids.js).

   OPT.pyrun.load()                    → Promise<boolean>
   OPT.pyrun.run(code, input, ms)      → {kind:"done", res} | {kind:"timeout"} | {kind:"crash", msg} | {kind:"killed"}
                                         res = {ok, error, stdout, stderr, ms, truncated} (worker's _raid_run)
   OPT.pyrun.runJSON(code, input, ms)  → like run, but parses the LAST stdout line: {kind:"json", data, res}
                                         | {kind:"error", res} (no JSON: the driver itself failed) | {kind:"unavailable", msg}
   OPT.pyrun.on(fn) → unsubscribe · state: idle | loading | ready | failed · statusText() · progress()
   ===================================================================== */
(function () {
  "use strict";
  const VERSION = "314.0.8"; // same CDN build as the Range and the raids → one browser cache
  const BASE = `https://cdn.jsdelivr.net/pyodide/v${VERSION}/full/`;
  const WORKER_URL = "js/raid-runner.worker.js";
  const MB = 12.3;
  const OUT_LIMIT = 262144;
  const HTTP_OK = /^https?:$/.test(location.protocol);
  const subs = new Set();
  const R = (OPT.pyrun = { state: "idle", stage: 0, bytes: 0, python: "", error: "", restarts: 0, MB, worker: null, pending: null, seq: 0, ready: null });
  const emit = () =>
    subs.forEach((f) => {
      try {
        f(R);
      } catch (e) {
        console.error(e);
      }
    });
  const set = (o) => {
    Object.assign(R, o);
    emit();
  };
  let resolveReady = null;
  let loadTimer = 0;
  let bytesQ = false;
  R.on = (fn) => {
    subs.add(fn);
    return () => subs.delete(fn);
  };

  R.load = function () {
    if (R.state === "ready") return Promise.resolve(true);
    if (R.state === "loading") return R.ready;
    if (!HTTP_OK) {
      set({ state: "failed", error: "Python needs the local server — open OPTIMAL// with PLAY.bat" });
      return Promise.resolve(false);
    }
    if (typeof Worker === "undefined") {
      set({ state: "failed", error: "this browser can't run background workers" });
      return Promise.resolve(false);
    }
    R.ready = new Promise((res) => (resolveReady = res));
    set({ state: "loading", stage: 1, bytes: 0, error: "" });
    clearTimeout(loadTimer);
    loadTimer = setTimeout(() => R.state === "loading" && fail("timed out after 90 s"), 90000);
    let w;
    try {
      w = new Worker(WORKER_URL, { type: "module" });
    } catch (e) {
      fail((e && e.message) || "couldn't start the worker");
      return R.ready;
    }
    R.worker = w;
    w.onmessage = (e) => onMsg(w, e.data || {});
    w.onerror = (e) => {
      if (e && e.preventDefault) e.preventDefault();
      if (w !== R.worker) return;
      const msg = (e && e.message) || "worker error";
      if (R.state === "loading") fail(msg);
      else crash(msg);
    };
    w.postMessage({ type: "init", base: BASE });
    return R.ready;
  };

  R.run = function (code, input, ms) {
    if (R.state !== "ready" || !R.worker) return Promise.resolve({ kind: "crash", msg: "Python isn't ready" });
    const id = ++R.seq;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (!R.pending || R.pending.id !== id) return;
        R.pending = null;
        R.restarts++;
        R.kill();
        resolve({ kind: "timeout" });
      }, ms || 10000);
      R.pending = { id, resolve, timer };
      R.worker.postMessage({ type: "run", id, code, input, limit: OUT_LIMIT });
    });
  };

  R.runJSON = async function (code, input, ms) {
    const ok = await R.load();
    if (!ok) return { kind: "unavailable", msg: R.error || "Python didn't load" };
    const r = await R.run(code, input, ms);
    if (r.kind !== "done") return r;
    const lines = String(r.res.stdout || "").trim().split("\n");
    try {
      return { kind: "json", data: JSON.parse(lines[lines.length - 1]), res: r.res };
    } catch (e) {
      return { kind: "error", res: r.res };
    }
  };

  R.kill = function () {
    if (R.worker) {
      try {
        R.worker.terminate();
      } catch (e) {}
    }
    R.worker = null;
    const p = R.pending;
    R.pending = null;
    if (p) {
      clearTimeout(p.timer);
      p.resolve({ kind: "killed" });
    }
    clearTimeout(loadTimer);
    const wasLoading = R.state === "loading";
    if (R.state !== "failed") set({ state: "idle", stage: 0, bytes: 0 });
    if (wasLoading && resolveReady) resolveReady(false);
  };

  function onMsg(w, m) {
    if (w !== R.worker) return;
    if (m.type === "stage") set({ stage: m.stage });
    else if (m.type === "bytes") {
      R.bytes = m.loaded;
      if (!bytesQ) {
        bytesQ = true;
        setTimeout(() => {
          bytesQ = false;
          emit();
        }, 150);
      }
    } else if (m.type === "ready") {
      clearTimeout(loadTimer);
      set({ state: "ready", stage: 4, python: m.python || "" });
      if (resolveReady) resolveReady(true);
    } else if (m.type === "fail") fail(m.error);
    else if (m.type === "result") {
      const p = R.pending;
      if (!p || p.id !== m.id) return;
      R.pending = null;
      clearTimeout(p.timer);
      if (m.crash) {
        p.resolve({ kind: "crash", msg: m.crash });
        R.kill(); // Pyodide itself is unwell: a fresh one next run
        return;
      }
      try {
        p.resolve({ kind: "done", res: JSON.parse(m.json) });
      } catch (e) {
        p.resolve({ kind: "crash", msg: "unreadable result from the runner" });
        R.kill();
      }
    }
  }
  function fail(msg) {
    clearTimeout(loadTimer);
    if (R.worker) {
      try {
        R.worker.terminate();
      } catch (e) {}
      R.worker = null;
    }
    set({ state: "failed", error: String(msg || "unknown error") });
    if (resolveReady) resolveReady(false);
  }
  function crash(msg) {
    const p = R.pending;
    R.pending = null;
    if (p) {
      clearTimeout(p.timer);
      p.resolve({ kind: "crash", msg });
    }
    R.kill();
  }

  R.statusText = () =>
    R.state === "ready"
      ? `PYTHON ${R.python} READY`
      : R.state === "loading"
        ? `LOADING PYTHON${R.bytes ? ` · ${(R.bytes / 1e6).toFixed(1)} / ~${MB} MB` : ""}`
        : R.state === "failed"
          ? `PYTHON UNAVAILABLE · ${R.error}`
          : R.restarts
            ? "PYTHON WAS STOPPED · IT RESTARTS ON YOUR NEXT RUN"
            : `PYTHON LOADS ON YOUR FIRST RUN · ~${MB} MB, CACHED AFTER`;
  R.progress = () => (R.state === "ready" ? 1 : R.state === "loading" ? (R.stage >= 3 ? 0.97 : Math.min(0.95, Math.max(0.03, R.bytes / (MB * 1e6)))) : 0);
  /** A crash message in plain words. */
  R.crashText = (msg) => (/stack|recursion/i.test(msg || "") ? "RecursionError: the browser ran out of stack — the recursion is too deep for the in-browser runner." : "The Python runtime crashed: " + String(msg || "unknown error").split("\n").pop());
})();
