/* =====================================================================
   OPTIMAL// BOSS RAIDS — Python judge worker
   A MODULE worker (Pyodide 314 refuses classic workers) started by
   js/views/raids.js. It loads Pyodide from the same CDN build as the
   Range (so the browser cache is shared) and runs stdin → stdout
   programs, one test per message. The page enforces the time limit by
   terminating this worker and starting a fresh one.

   page → worker  { type: "init", base }
                  { type: "run", id, code, input, limit }
   worker → page  { type: "stage", stage } · { type: "bytes", loaded }
                  { type: "ready", python } · { type: "fail", error }
                  { type: "result", id, json }  (json from _raid_run)
                  { type: "result", id, crash } (Pyodide itself broke)
   ===================================================================== */
let py = null;
let loaded = 0;

/* count downloaded bytes so the page can draw a real progress bar */
const realFetch = self.fetch.bind(self);
self.fetch = function (input, init) {
  return realFetch(input, init).then((res) => {
    try {
      if (!res.ok || !res.body || typeof ReadableStream === "undefined") return res;
      const reader = res.body.getReader();
      const stream = new ReadableStream({
        pull(ctrl) {
          return reader.read().then((r) => {
            if (r.done) {
              ctrl.close();
              return;
            }
            loaded += r.value.byteLength;
            self.postMessage({ type: "bytes", loaded });
            ctrl.enqueue(r.value);
          });
        },
        cancel(reason) {
          return reader.cancel(reason);
        },
      });
      return new Response(stream, { status: res.status, statusText: res.statusText, headers: res.headers });
    } catch (e) {
      return res;
    }
  });
};

/* The harness: fresh globals per test, stdin/stdout swapped for in-memory
   files (with .buffer, so sys.stdin.buffer / open(0) templates work),
   tracebacks trimmed to the player's own frames. */
const HARNESS = String.raw`
import sys, io, json, time, traceback, linecache, builtins

_RAID_FILE = "solution.py"

try:
    import threading as _raid_th
    # The browser has no threads. Run Thread targets inline so the common
    # "threading.stack_size(...); Thread(target=main).start()" template works.
    def _raid_start(self):
        self.run()
    def _raid_join(self, timeout=None):
        return None
    _raid_th.Thread.start = _raid_start
    _raid_th.Thread.join = _raid_join
    _raid_th.stack_size = lambda *a, **k: 0
except Exception:
    pass


class _RaidText(io.TextIOWrapper):
    def close(self):
        pass


class _RaidBytes(io.BytesIO):
    def close(self):
        pass


def _raid_err(e):
    out = {"type": type(e).__name__}
    try:
        only = "".join(traceback.format_exception_only(type(e), e)).rstrip("\n").split("\n")
    except Exception:
        only = [type(e).__name__]
    out["last"] = only[-1] if only else type(e).__name__
    frames = []
    try:
        frames = [f for f in traceback.extract_tb(e.__traceback__, limit=-60) if f.filename == _RAID_FILE]
    except Exception:
        frames = []
    line = frames[-1].lineno if frames else getattr(e, "lineno", None)
    out["line"] = line if isinstance(line, int) else None
    rows = ["Traceback (most recent call last):"] if frames else []
    prev = None
    rep = 0
    def flush():
        if rep:
            rows.append("  [previous line repeated %d more time%s]" % (rep, "" if rep == 1 else "s"))
    for f in frames:
        key = (f.lineno, f.name)
        if key == prev:
            rep += 1
            continue
        flush()
        rep = 0
        prev = key
        rows.append('  File "%s", line %s, in %s' % (f.filename, f.lineno, f.name))
        if f.line:
            rows.append("    " + f.line.strip())
    flush()
    out["trace"] = "\n".join(rows + only)[-6000:]
    return out


def _raid_run(code, data, limit):
    limit = int(limit)
    raw_in = _RaidBytes(data.encode("utf-8"))
    stdin = _RaidText(raw_in, encoding="utf-8", newline=None)
    raw_out = _RaidBytes()
    stdout = _RaidText(raw_out, encoding="utf-8", newline="\n", write_through=True)
    stderr = io.StringIO()
    saved = (sys.stdin, sys.stdout, sys.stderr, sys.getrecursionlimit())

    def _open(file, mode="r", *args, **kwargs):
        if isinstance(file, int) and file == 0 or file == "/dev/stdin":
            return stdin.buffer if "b" in mode else stdin
        return builtins.open(file, mode, *args, **kwargs)

    g = {"__name__": "__main__", "__builtins__": builtins, "open": _open}
    res = {"ok": True, "error": None}
    t0 = time.perf_counter()
    try:
        linecache.cache[_RAID_FILE] = (len(code), None, code.splitlines(True), _RAID_FILE)
        compiled = compile(code, _RAID_FILE, "exec")
        sys.stdin, sys.stdout, sys.stderr = stdin, stdout, stderr
        exec(compiled, g)
    except SystemExit as e:
        c = e.code
        if c is not None and c != 0:
            res["ok"] = False
            msg = ("exit code %d" % c) if isinstance(c, int) else str(c)
            res["error"] = {"type": "SystemExit", "last": "SystemExit: " + msg, "line": None, "trace": "SystemExit: " + msg}
    except BaseException as e:
        res["ok"] = False
        res["error"] = _raid_err(e)
    finally:
        try:
            stdout.flush()
        except Exception:
            pass
        sys.stdin, sys.stdout, sys.stderr = saved[0], saved[1], saved[2]
        try:
            sys.setrecursionlimit(saved[3])
        except Exception:
            pass
        g.clear()
    res["ms"] = round((time.perf_counter() - t0) * 1000, 1)
    out = raw_out.getvalue()
    res["truncated"] = len(out) > limit
    res["stdout"] = out[:limit].decode("utf-8", "replace")
    res["stderr"] = stderr.getvalue()[-2000:]
    return json.dumps(res)
`;

self.onmessage = async (e) => {
  const m = e.data || {};
  if (m.type === "init") {
    try {
      self.postMessage({ type: "stage", stage: 1 });
      const mod = await import(m.base + "pyodide.mjs");
      self.postMessage({ type: "stage", stage: 2 });
      py = await mod.loadPyodide({ indexURL: m.base, stdin: () => null, stdout: () => {}, stderr: () => {} });
      self.postMessage({ type: "stage", stage: 3 });
      py.runPython(HARNESS);
      self.postMessage({ type: "ready", python: py.runPython("import sys; sys.version.split()[0]") });
    } catch (err) {
      self.postMessage({ type: "fail", error: String((err && err.message) || err) });
    }
  } else if (m.type === "run") {
    if (!py) {
      self.postMessage({ type: "result", id: m.id, crash: "Python is not loaded" });
      return;
    }
    let fn = null;
    try {
      fn = py.globals.get("_raid_run");
      const json = fn(String(m.code || ""), String(m.input || ""), m.limit || 2097152);
      self.postMessage({ type: "result", id: m.id, json });
    } catch (err) {
      self.postMessage({ type: "result", id: m.id, crash: String((err && err.message) || err).slice(-1500) });
    } finally {
      try {
        if (fn && fn.destroy) fn.destroy();
      } catch (_) {}
    }
  }
};
