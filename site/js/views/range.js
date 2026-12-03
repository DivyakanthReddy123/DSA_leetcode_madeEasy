/* =====================================================================
   OPTIMAL// · THE RANGE — hands-on labs
   01 RECURSION X-RAY   run Python (Pyodide, lazy-loaded) or the built-in
                        JS simulator; watch the call tree; predict returns
   02 DP LAB            fill DP tables by hand, recipe first
   03 BREAK THE GREEDY  craft inputs that make greedy strategies fail
   Classic script. Pyodide loads only inside the X-Ray lab and only over
   http(s); from file:// the presets run on the JS simulator.
   ===================================================================== */
(function () {
  "use strict";
  const U = OPT.util;
  const h = U.h;
  const clamp = U.clamp;
  const SVGNS = "http://www.w3.org/2000/svg";

  /* ------------------------------------------------------------------ *
   * helpers                                                             *
   * ------------------------------------------------------------------ */
  function sv(tag, attrs) {
    const el = document.createElementNS(SVGNS, tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        el.setAttribute(k, v);
      }
    }
    const kids = Array.prototype.slice.call(arguments, 2).flat(Infinity);
    for (const c of kids) {
      if (c === null || c === undefined || c === false) continue;
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }
  /** progress bar; h()'s style object can't set custom properties, so set --c by hand */
  function bar(frac, color, cls) {
    const i = h("i");
    i.style.width = Math.round(clamp(frac, 0, 1) * 1000) / 10 + "%";
    i.style.setProperty("--c", color);
    return h("div", { class: "bar " + (cls || "") }, i);
  }
  const sfx = (n) => {
    try {
      OPT.sfx.play(n);
    } catch (e) {}
  };
  const isCoarse = () => !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  const fmtV = (v) => (v === Infinity ? "∞" : String(v));
  const clip = (s, n) => {
    s = String(s);
    return s.length <= n ? s : s.slice(0, n - 1) + "…";
  };
  const fmt = (n) => U.fmtInt(n);
  const isTyping = (t) => !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
  const ICON = {
    first: '<svg viewBox="0 0 24 24"><path d="M5 5h2.6v14H5zM19.5 5v14L9 12z"/></svg>',
    prev: '<svg viewBox="0 0 24 24"><path d="M16.5 5v14L7 12z"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M7.5 5v14l9.5-7z"/></svg>',
    last: '<svg viewBox="0 0 24 24"><path d="M16.4 5H19v14h-2.6zM4.5 5v14L15 12z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M10.5 4h3v6.5H20v3h-6.5V20h-3v-6.5H4v-3h6.5z"/></svg>',
    minus: '<svg viewBox="0 0 24 24"><path d="M4 10.5h16v3H4z"/></svg>',
    fit: '<svg viewBox="0 0 24 24"><path d="M4 4h6v2.5H6.5V10H4zM14 4h6v6h-2.5V6.5H14zM4 14h2.5v3.5H10V20H4zM17.5 14H20v6h-6v-2.5h3.5z"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M12 5C6.5 5 2.5 12 2.5 12S6.5 19 12 19s9.5-7 9.5-7S17.5 5 12 5zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8z"/></svg>',
  };
  const ico = (name) => h("span", { class: "rg-ico", html: ICON[name], "aria-hidden": "true" });
  function floatText(anchor, text, kind) {
    try {
      const r = anchor.getBoundingClientRect();
      const el = h("div", { class: "rg-float rg-float--" + (kind || "mint") }, text);
      el.style.left = r.left + r.width / 2 + "px";
      el.style.top = r.top + "px";
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1200);
    } catch (e) {}
  }
  function burstAt(el, colors) {
    try {
      const r = el.getBoundingClientRect();
      OPT.ui.burst(r.left + r.width / 2, r.top + Math.min(r.height / 2, 160), colors);
    } catch (e) {}
  }
  function restartAnim(el, cls) {
    el.classList.remove(cls);
    void el.getBoundingClientRect();
    el.classList.add(cls);
  }
  function gainXP(n, reason, anchor) {
    if (!(n > 0)) return;
    OPT.player.addXP(n, reason);
    if (anchor) floatText(anchor, "+" + n + " XP", "mint");
  }
  function award(id, title, desc) {
    try {
      return OPT.player.award(id, title, desc);
    } catch (e) {
      return false;
    }
  }
  /** Disposable bag for one rendered view: timers, rAF, listeners. */
  function makeCtx() {
    const fns = [];
    const timers = new Set();
    const rafs = new Set();
    const ctx = {
      dead: false,
      add(fn) {
        fns.push(fn);
      },
      on(t, type, fn, opts) {
        t.addEventListener(type, fn, opts);
        fns.push(() => t.removeEventListener(type, fn, opts));
      },
      timeout(fn, ms) {
        const id = setTimeout(() => {
          timers.delete(id);
          if (!ctx.dead) fn();
        }, ms);
        timers.add(id);
        return id;
      },
      clear(id) {
        if (id) {
          clearTimeout(id);
          timers.delete(id);
        }
      },
      raf(fn) {
        const id = requestAnimationFrame((t) => {
          rafs.delete(id);
          if (!ctx.dead) fn(t);
        });
        rafs.add(id);
        return id;
      },
      unraf(id) {
        if (id) {
          cancelAnimationFrame(id);
          rafs.delete(id);
        }
      },
      dispose() {
        ctx.dead = true;
        timers.forEach(clearTimeout);
        rafs.forEach(cancelAnimationFrame);
        timers.clear();
        rafs.clear();
        while (fns.length) {
          try {
            fns.pop()();
          } catch (e) {
            console.error(e);
          }
        }
      },
    };
    return ctx;
  }

  /* ------------------------------------------------------------------ *
   * persisted stats: state.range.xray / .dp / .greedy                   *
   * ------------------------------------------------------------------ */
  const DEFAULTS = {
    xray: {
      runs: 0, python: 0, completed: 0, predOk: 0, predTotal: 0, bestCombo: 0, speed: 1, predict: true, leaves: false, repeats: false, custom: null, seen: {},
      // X-Ray v2: unfold panel, output-order questions, misconception tally (research A §F4/F5), base-case drill
      unfold: true, orderOk: 0, orderTotal: 0, models: { loop: 0, active: 0, retval: 0, order: 0, base: 0 }, recent: [], drill: { runs: 0, best: 0, clears: 0 },
    },
    dp: { tables: 0, cells: 0, probs: {} },
    greedy: { ch: {}, attempts: 0, ebAttempts: 0, ebSeen: [], unbreakable: false },
  };
  function RS(key) {
    const st = OPT.store.state;
    const cur = st.range && st.range[key];
    let missing = !cur;
    if (cur) for (const k in DEFAULTS[key]) if (cur[k] === undefined) missing = true;
    if (missing) {
      OPT.store.update((s) => {
        s.range = s.range || {};
        const o = s.range[key] || {};
        const d = JSON.parse(JSON.stringify(DEFAULTS[key]));
        for (const k in d) if (o[k] === undefined) o[k] = d[k];
        s.range[key] = o;
      });
    }
    return OPT.store.state.range[key];
  }
  function RSet(key, fn) {
    RS(key);
    OPT.store.update((s) => fn(s.range[key]));
  }
  /* in-memory, survives switching labs within one page session */
  const SESSION = { xray: { preset: null, edits: {}, orderDone: {}, mode: "trace", flagged: {} }, dp: { pid: null, inputs: {} }, greedy: { cid: null, data: {}, hist: {}, revealed: {} } };

  const LABS = [
    {
      id: "xray",
      num: "01",
      tab: "X-RAY",
      name: "RECURSION X-RAY",
      kicker: "RECURSION · MEMO · BACKTRACKING",
      eps: ["E1", "E2", "E3"],
      pitch: "Run real recursive Python and watch the call tree grow, then unwind. Predict what prints and what each call sends back, and drill the base cases.",
    },
    {
      id: "dp",
      num: "02",
      tab: "DP LAB",
      name: "DP LAB",
      kicker: "THE FIVE-STEP RECIPE",
      eps: ["E4"],
      pitch: "State, transition, base, order, answer. Fill the table yourself, one cell at a time. A miss shows you which cells to read.",
    },
    {
      id: "greedy",
      num: "03",
      tab: "GREEDY",
      name: "BREAK THE GREEDY",
      kicker: "COUNTEREXAMPLES · EXCHANGE ARGUMENTS",
      eps: ["E5"],
      pitch: "Four tempting shortcuts. Build the input that makes each one lose to the optimum. One of them can't be broken.",
    },
    {
      id: "stress",
      num: "04",
      tab: "STRESS",
      name: "STRESS TEST LAB",
      kicker: "BRUTE FORCE · RANDOM TESTS · DIFF",
      eps: ["ANY"],
      pitch: "An obviously-right brute force, hundreds of tiny random inputs, a diff against your fast solution — and the smallest input where they disagree.",
    },
  ];
  function labHeader(lab) {
    const L = LABS.find((x) => x.id === lab);
    return h(
      "div",
      { class: "rg-labhead" },
      h(
        "button",
        {
          class: "btn btn--ghost btn--sm rg-back",
          onclick: () => {
            sfx("click");
            OPT.go("range");
          },
        },
        "← RANGE",
      ),
      h("div", { class: "rg-labtitle" }, h("div", { class: "label label--red" }, `LAB ${L.num} // ${L.kicker}`), h("div", { class: "h2" }, L.name)),
      h(
        "div",
        { class: "seg rg-labtabs", role: "tablist" },
        LABS.map((x) =>
          h(
            "button",
            {
              class: x.id === lab ? "on" : "",
              role: "tab",
              "aria-selected": x.id === lab ? "true" : "false",
              onclick: () => {
                if (x.id === lab) return;
                sfx("click");
                OPT.go("range", { lab: x.id });
              },
            },
            x.tab,
          ),
        ),
      ),
    );
  }

  /* ------------------------------------------------------------------ *
   * Python-style repr (JS mirror of _opt_r in the tracer)               *
   * ------------------------------------------------------------------ */
  function pyStr(str) {
    const q = str.includes("'") && !str.includes('"') ? '"' : "'";
    let out = "";
    for (const ch of str) {
      if (ch === "\\") out += "\\\\";
      else if (ch === q) out += "\\" + q;
      else if (ch === "\n") out += "\\n";
      else if (ch === "\t") out += "\\t";
      else if (ch === "\r") out += "\\r";
      else out += ch;
    }
    return q + out + q;
  }
  function pyR(v, lvl) {
    if (lvl === undefined) lvl = 3;
    if (v === null || v === undefined) return "None";
    if (v === true) return "True";
    if (v === false) return "False";
    if (typeof v === "bigint" || (typeof v === "number" && Number.isInteger(v))) {
      const s = String(v);
      return s.length <= 40 ? s : s.slice(0, 18) + "…" + s.slice(-18);
    }
    if (typeof v === "number") return v === Infinity ? "inf" : String(v);
    if (typeof v === "string") return v.length <= 40 ? pyStr(v) : pyStr(v.slice(0, 37)) + "…";
    if (Array.isArray(v)) {
      if (!v.length) return "[]";
      if (lvl <= 0) return "[…]";
      const parts = v.slice(0, 8).map((x) => pyR(x, lvl - 1));
      if (v.length > 8) parts.push("…");
      return "[" + parts.join(", ") + "]";
    }
    const s = String(v);
    return s.length <= 40 ? s : s.slice(0, 39) + "…";
  }
  function pyRR(v) {
    const s = pyR(v);
    return s.length <= 64 ? s : s.slice(0, 63) + "…";
  }

  /* ------------------------------------------------------------------ *
   * The Python tracer (runs inside Pyodide).                            *
   * sys.settrace records call/return of functions defined in the user's *
   * code (filename "<lab>"); functools.cache/lru_cache are swapped for  *
   * pure-Python twins during the run so cache HITS become visible.      *
   * Printed lines become events too ([4, frame, text]), in order with   *
   * the calls and returns, so the unwind's output can be watched live.  *
   * Dunder methods (__init__, __repr__ …) are plumbing: not drawn.      *
   * Caps: 400 recorded nodes, 400k trace steps (infinite-loop guard),   *
   * 300 recorded print lines (stdout itself keeps the first 4000 chars) *
   * ------------------------------------------------------------------ */
  const TRACER_PY = String.raw`
import sys, json, io, functools, collections, builtins, itertools, inspect

_OPT_FN = "<lab>"
_OPT_HOOK = [None]
_OPT_ELL = "…"


class _OptAbort(BaseException):
    pass


def _opt_r(x, lvl=3):
    t = type(x)
    if x is None or t is bool:
        return repr(x)
    if t is int:
        try:
            s = repr(x)
        except ValueError:
            return "<int: %d bits>" % x.bit_length()
        return s if len(s) <= 40 else s[:18] + _OPT_ELL + s[-18:]
    if t is str:
        return repr(x) if len(x) <= 40 else repr(x[:37]) + _OPT_ELL
    if t is dict:
        if not x:
            return "{}"
        if lvl <= 0:
            return "{" + _OPT_ELL + "}"
        parts = [_opt_r(k, lvl - 1) + ": " + _opt_r(v, lvl - 1) for k, v in itertools.islice(x.items(), 8)]
        if len(x) > 8:
            parts.append(_OPT_ELL)
        return "{" + ", ".join(parts) + "}"
    if t is list or t is tuple or t is set or t is frozenset:
        if not x:
            return {list: "[]", tuple: "()", set: "set()", frozenset: "frozenset()"}[t]
        l, r = {list: ("[", "]"), tuple: ("(", ")"), set: ("{", "}"), frozenset: ("frozenset({", "})")}[t]
        if lvl <= 0:
            return l + _OPT_ELL + r
        parts = [_opt_r(v, lvl - 1) for v in itertools.islice(x, 8)]
        if len(x) > 8:
            parts.append(_OPT_ELL)
        if t is tuple and len(x) == 1:
            return "(" + parts[0] + ",)"
        return l + ", ".join(parts) + r
    try:
        s = repr(x)
    except Exception:
        s = "<" + t.__name__ + ">"
    return s if len(s) <= 40 else s[:39] + _OPT_ELL


def _opt_rr(x):
    s = _opt_r(x)
    return s if len(s) <= 64 else s[:63] + _OPT_ELL


class _OptKw:
    pass


_OPT_KW = _OptKw()


def _opt_make_cache(fn, maxsize, typed):
    memo = collections.OrderedDict()
    stats = [0, 0]

    def wrapper(*args, **kw):
        key = args
        if kw:
            key = args + (_OPT_KW,) + tuple(kw.items())
        if typed:
            key = key + tuple(type(a) for a in args) + tuple(type(v) for v in kw.values())
        if key in memo:
            stats[0] += 1
            v = memo[key]
            if maxsize is not None:
                memo.move_to_end(key)
            hook = _OPT_HOOK[0]
            if hook is not None:
                hook(fn, args, kw, v)
            return v
        stats[1] += 1
        v = fn(*args, **kw)
        if maxsize is None or maxsize > 0:
            memo[key] = v
            if maxsize is not None and len(memo) > maxsize:
                memo.popitem(last=False)
        return v

    functools.update_wrapper(wrapper, fn)

    def cache_clear():
        memo.clear()
        stats[0] = stats[1] = 0

    wrapper.cache_info = lambda: functools._CacheInfo(stats[0], stats[1], maxsize, len(memo))
    wrapper.cache_clear = cache_clear
    wrapper.cache_parameters = lambda: {"maxsize": maxsize, "typed": typed}
    return wrapper


def _opt_lru_cache(maxsize=128, typed=False):
    if callable(maxsize) and not isinstance(maxsize, bool):
        return _opt_make_cache(maxsize, 128, False)
    if maxsize is not None and maxsize < 0:
        maxsize = 0

    def deco(fn):
        return _opt_make_cache(fn, maxsize, typed)

    return deco


def _opt_cache(fn):
    return _opt_make_cache(fn, None, False)


def _opt_err(e):
    line, func, where = None, None, None
    tb = e.__traceback__
    while tb is not None:
        f = tb.tb_frame.f_code.co_filename
        if f == _OPT_FN:
            line, func, where = tb.tb_lineno, tb.tb_frame.f_code.co_name, "code"
        elif f == "<entry>":
            where = "entry"
        tb = tb.tb_next
    msg = str(e)
    if len(msg) > 300:
        msg = msg[:300] + _OPT_ELL
    return {"type": type(e).__name__, "msg": msg, "line": line, "func": func, "where": where}


def _opt_run(src, entry, cfg_json):
    cfg = json.loads(cfg_json)
    MAXN = int(cfg.get("maxNodes", 400))
    MAXSTEPS = int(cfg.get("maxSteps", 400000))
    MAXP = int(cfg.get("maxPrints", 300))
    nodes, events, stack = [], [], []
    st = {"steps": 0, "calls": 0, "hits": 0, "maxd": 0, "trunc": False, "prints": 0}

    def nearest():
        i = len(stack) - 1
        while i >= 0:
            if stack[i] >= 0:
                return stack[i]
            i -= 1
        return -1

    def hide():
        p = nearest()
        if p >= 0:
            nodes[p][8] += 1
        st["trunc"] = True

    def step():
        st["steps"] += 1
        if st["steps"] > MAXSTEPS:
            raise _OptAbort()

    def plain(frame, event, arg):
        if event == "line":
            step()
        return plain

    def local_for(nid):
        flag = [False]

        def local(frame, event, arg):
            if event == "line":
                flag[0] = False
                step()
            elif event == "exception":
                flag[0] = True
            elif event == "return":
                if stack:
                    stack.pop()
                if nid >= 0:
                    n = nodes[nid]
                    if flag[0]:
                        n[6] = "raise"
                    else:
                        n[5] = _opt_rr(arg)
                        n[6] = "ok"
                    events.append([1, nid])
            return local

        return local

    def tracer(frame, event, arg):
        if event != "call":
            return None
        code = frame.f_code
        if code.co_filename != _OPT_FN:
            return None
        step()
        name = code.co_name
        flags = code.co_flags
        if name[:1] == "<" or not (flags & 1) or (flags & 0x2A0) or (len(name) > 4 and name[:2] == "__" and name[-2:] == "__"):
            return plain
        st["calls"] += 1
        depth = len(stack) + 1
        if depth > st["maxd"]:
            st["maxd"] = depth
        if len(nodes) < MAXN:
            nid = len(nodes)
            k = code.co_argcount + code.co_kwonlyargcount
            names = list(code.co_varnames[:k])
            if flags & 4:
                names.append("*" + code.co_varnames[k])
                k += 1
            if flags & 8:
                names.append("**" + code.co_varnames[k])
            if names and names[0] in ("self", "cls"):
                names = names[1:]
            loc = frame.f_locals
            vals = [_opt_r(loc.get(nm.lstrip("*"))) for nm in names]
            nodes.append([nid, nearest(), name, vals, names, None, "open", depth, 0])
            events.append([0, nid])
        else:
            nid = -1
            hide()
        stack.append(nid)
        return local_for(nid)

    def on_hit(fn, args, kw, value):
        st["hits"] += 1
        if len(nodes) >= MAXN:
            hide()
            return
        try:
            ba = inspect.signature(fn).bind(*args, **kw)
            ba.apply_defaults()
            items = list(ba.arguments.items())
            if items and items[0][0] in ("self", "cls"):
                items = items[1:]
            vals = [_opt_r(v) for _, v in items]
        except Exception:
            vals = [_opt_r(a) for a in args] + [k + "=" + _opt_r(v) for k, v in kw.items()]
        nid = len(nodes)
        nodes.append([nid, nearest(), getattr(fn, "__name__", "?"), vals, [], _opt_rr(value), "hit", len(stack) + 1, 0])
        events.append([2, nid])

    g = {"__name__": "__main__", "__builtins__": builtins}

    def _no_input(*a, **k):
        raise RuntimeError("input() isn't available in the Range - pass values as arguments instead")

    g["input"] = _no_input
    out = io.StringIO()
    pend = [""]

    def emit(text):
        if st["prints"] < MAXP:
            st["prints"] += 1
            events.append([4, nearest(), text if len(text) <= 160 else text[:159] + _OPT_ELL])

    class _OptSink:
        def write(self, s):
            s = s if isinstance(s, str) else str(s)
            out.write(s)
            parts = (pend[0] + s).split("\n")
            for line in parts[:-1]:
                emit(line)
            pend[0] = parts[-1]
            return len(s)

        def flush(self):
            pass

    sink = _OptSink()
    res = {"ok": False, "result": None, "error": None, "aborted": False}
    old = (sys.stdout, sys.stderr, functools.cache, functools.lru_cache)
    try:
        code = None
        ecode = None
        try:
            code = compile(src, _OPT_FN, "exec")
        except SyntaxError as e:
            res["error"] = {"type": type(e).__name__, "msg": str(e.msg), "line": e.lineno, "func": None, "where": "code"}
        if code is not None:
            try:
                ecode = compile(entry, "<entry>", "eval")
            except SyntaxError as e:
                res["error"] = {"type": "SyntaxError", "msg": str(e.msg), "line": None, "func": None, "where": "entry"}
        if code is not None and ecode is not None:
            sys.stdout = sys.stderr = sink
            functools.cache, functools.lru_cache = _opt_cache, _opt_lru_cache
            _OPT_HOOK[0] = on_hit
            sys.settrace(tracer)
            try:
                exec(code, g)
                val = eval(ecode, g)
                sys.settrace(None)
                res["ok"] = True
                res["result"] = _opt_rr(val)
            except _OptAbort:
                sys.settrace(None)
                res["aborted"] = True
            except BaseException as e:
                sys.settrace(None)
                res["error"] = _opt_err(e)
    finally:
        sys.settrace(None)
        _OPT_HOOK[0] = None
        sys.stdout, sys.stderr, functools.cache, functools.lru_cache = old
    if pend[0]:
        emit(pend[0])  # a last line printed without a newline
    o = out.getvalue()
    return json.dumps({
        "ok": res["ok"], "result": res["result"], "error": res["error"], "aborted": res["aborted"],
        "nodes": nodes, "events": events, "calls": st["calls"], "hits": st["hits"], "maxDepth": st["maxd"],
        "truncated": st["trunc"], "steps": st["steps"],
        "stdout": o[:4000] + ("\n" + _OPT_ELL if len(o) > 4000 else ""), "py": sys.version.split()[0],
    })
`;

  /* ------------------------------------------------------------------ *
   * Pyodide engine — lazy, in a Web Worker (killable on timeout)        *
   * ------------------------------------------------------------------ */
  const PYO_VERSION = "314.0.8"; // checked on jsDelivr 2026-11; CPython 3.14
  const PYO_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYO_VERSION}/full/`;
  const PYO_BYTES = 12.3e6; // wasm + stdlib + lock file (uncompressed)
  const RUN_TIMEOUT = 12000;
  const HTTP_OK = /^https?:$/.test(location.protocol);

  /* worker body — stringified into a MODULE worker (Pyodide 314 refuses
     classic workers), so it must not touch outer scope */
  function workerMain() {
    let py = null;
    let loaded = 0;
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
    self.onmessage = async (e) => {
      const m = e.data || {};
      if (m.type === "init") {
        try {
          self.postMessage({ type: "stage", stage: 1 });
          const mod = await import(m.base + "pyodide.mjs");
          self.postMessage({ type: "stage", stage: 2 });
          py = await mod.loadPyodide({ indexURL: m.base, stdout: () => {}, stderr: () => {} });
          self.postMessage({ type: "stage", stage: 3 });
          py.runPython(m.tracer);
          self.postMessage({ type: "ready", python: py.runPython("import sys; sys.version.split()[0]") });
        } catch (err) {
          self.postMessage({ type: "fail", error: String((err && err.message) || err) });
        }
      } else if (m.type === "run") {
        let json = null;
        let error = null;
        try {
          const fn = py.globals.get("_opt_run");
          json = fn(m.code, m.entry, m.cfg);
          if (fn.destroy) fn.destroy();
        } catch (err) {
          error = String((err && err.message) || err);
        }
        self.postMessage({ type: "result", id: m.id, json, error });
      }
    };
  }

  const PY = {
    state: "idle", // idle | loading | ready | failed
    stage: 0,
    bytes: 0,
    error: "",
    python: "",
    mode: "",
    worker: null,
    py: null,
    seq: 0,
    pending: new Map(),
    subs: new Set(),
    ready: null,
    _resolve: null,
    _timer: 0,
    _emitQ: false,
    on(fn) {
      PY.subs.add(fn);
      return () => PY.subs.delete(fn);
    },
    emit() {
      PY.subs.forEach((fn) => {
        try {
          fn(PY);
        } catch (e) {
          console.error(e);
        }
      });
    },
    set(patch) {
      Object.assign(PY, patch);
      PY.emit();
    },
    load() {
      if (PY.state === "ready") return Promise.resolve(true);
      if (PY.state === "loading") return PY.ready;
      if (!HTTP_OK) {
        PY.set({ state: "failed", error: "file" });
        return Promise.resolve(false);
      }
      PY.ready = new Promise((res) => (PY._resolve = res));
      PY.set({ state: "loading", stage: 1, bytes: 0, error: "" });
      clearTimeout(PY._timer);
      PY._timer = setTimeout(() => PY.state === "loading" && pyFail("timed out after 90 s"), 90000);
      try {
        const url = URL.createObjectURL(new Blob(["(" + workerMain.toString() + ")();"], { type: "text/javascript" }));
        const w = new Worker(url, { type: "module" });
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        PY.worker = w;
        PY.mode = "worker";
        w.onmessage = (e) => pyMsg(e.data || {});
        w.onerror = (e) => {
          if (e && e.preventDefault) e.preventDefault();
          if (PY.state !== "loading") return;
          PY.workerError = (e && e.message) || "worker error";
          if (PY.mode === "worker") workerToMain(); // e.g. no module-worker support: last resort
          else pyFail((e && e.message) || "worker error");
        };
        w.postMessage({ type: "init", base: PYO_BASE, tracer: TRACER_PY });
      } catch (e) {
        pyMain();
      }
      return PY.ready;
    },
    run(code, entry, cfg) {
      if (PY.state !== "ready") return Promise.reject({ kind: "notready" });
      const cfgJ = JSON.stringify(cfg || {});
      if (PY.mode === "main") {
        return new Promise((resolve, reject) => {
          setTimeout(() => {
            try {
              const fn = PY.py.globals.get("_opt_run");
              const out = fn(code, entry, cfgJ);
              if (fn.destroy) fn.destroy();
              resolve(JSON.parse(out));
            } catch (e) {
              reject({ kind: "crash", msg: String((e && e.message) || e) });
            }
          }, 30);
        });
      }
      const id = ++PY.seq;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          PY.pending.delete(id);
          pyKill();
          reject({ kind: "timeout" });
        }, RUN_TIMEOUT);
        PY.pending.set(id, { resolve, reject, timer });
        PY.worker.postMessage({ type: "run", id, code, entry, cfg: cfgJ });
      });
    },
  };
  function pyMsg(m) {
    if (m.type === "stage") PY.set({ stage: m.stage });
    else if (m.type === "bytes") {
      PY.bytes = m.loaded;
      if (!PY._emitQ) {
        PY._emitQ = true;
        setTimeout(() => {
          PY._emitQ = false;
          PY.emit();
        }, 120);
      }
    } else if (m.type === "ready") {
      clearTimeout(PY._timer);
      PY.set({ state: "ready", stage: 4, python: m.python });
      PY._resolve && PY._resolve(true);
    } else if (m.type === "fail") {
      if (PY.mode === "worker" && /import|module|worker/i.test(m.error || "")) {
        PY.workerError = m.error;
        workerToMain();
      } else pyFail(m.error);
    } else if (m.type === "result") {
      const p = PY.pending.get(m.id);
      if (!p) return;
      PY.pending.delete(m.id);
      clearTimeout(p.timer);
      if (m.error) {
        p.reject({ kind: "crash", msg: m.error });
        pyKill(); // a JS-level error means Pyodide itself is unwell: restart fresh
      } else {
        try {
          p.resolve(JSON.parse(m.json));
        } catch (e) {
          p.reject({ kind: "crash", msg: "bad tracer output" });
        }
      }
    }
  }
  /* Main-thread fallback: works, but a run can't be killed there (the 400k-step
     cap still stops ordinary infinite loops). */
  function workerToMain() {
    if (PY.worker) {
      try {
        PY.worker.terminate();
      } catch (e) {}
    }
    PY.worker = null;
    pyMain();
  }
  function pyMain() {
    PY.mode = "main";
    const go = () =>
      window
        .loadPyodide({ indexURL: PYO_BASE, stdout: () => {}, stderr: () => {} })
        .then((py) => {
          PY.py = py;
          PY.set({ stage: 3 });
          py.runPython(TRACER_PY);
          clearTimeout(PY._timer);
          PY.set({ state: "ready", stage: 4, python: py.runPython("import sys; sys.version.split()[0]") });
          PY._resolve && PY._resolve(true);
        })
        .catch((e) => pyFail(String((e && e.message) || e)));
    if (window.loadPyodide) {
      PY.set({ stage: 2 });
      go();
      return;
    }
    const sc = document.createElement("script");
    sc.src = PYO_BASE + "pyodide.js";
    sc.async = true;
    sc.onload = () => {
      PY.set({ stage: 2 });
      go();
    };
    sc.onerror = () => pyFail("couldn't download pyodide.js");
    document.head.appendChild(sc);
  }
  function pyFail(msg) {
    clearTimeout(PY._timer);
    if (PY.worker) {
      try {
        PY.worker.terminate();
      } catch (e) {}
      PY.worker = null;
    }
    PY.set({ state: "failed", error: String(msg || "unknown error") });
    PY._resolve && PY._resolve(false);
  }
  function pyKill() {
    if (PY.worker) {
      try {
        PY.worker.terminate();
      } catch (e) {}
    }
    PY.worker = null;
    PY.pending.forEach((p) => {
      clearTimeout(p.timer);
      p.reject({ kind: "timeout" });
    });
    PY.pending.clear();
    PY.set({ state: "idle", stage: 0, bytes: 0 });
  }

  /* ------------------------------------------------------------------ *
   * JS simulator: replays the presets call-for-call like the tracer     *
   * ------------------------------------------------------------------ */
  const XR = { MAX_NODES: 400, SIM_BUDGET: 20000, MAX_STEPS: 400000, MAX_PRINTS: 300, NH: 28, CH: 7.25, LEVEL: 70, GAP: 16 };
  class SimBudget extends Error {}
  /** Python's str() of a value as print() writes it: no truncation (pyR shortens long values for labels). */
  function pyPrint(v) {
    if (Array.isArray(v)) return "[" + v.map((x) => (typeof x === "string" ? pyStr(x) : pyPrint(x))).join(", ") + "]";
    if (typeof v === "string") return v;
    if (typeof v === "bigint" || (typeof v === "number" && Number.isInteger(v))) return String(v);
    return pyR(v, 99);
  }
  function makeSim(maxNodes, budget) {
    const T = { nodes: [], events: [], stack: [], calls: 0, hits: 0, maxDepth: 0, truncated: false, stdout: "", prints: 0 };
    const nearest = () => {
      for (let i = T.stack.length - 1; i >= 0; i--) if (T.stack[i] >= 0) return T.stack[i];
      return -1;
    };
    const hide = () => {
      const p = nearest();
      if (p >= 0) T.nodes[p][8]++;
      T.truncated = true;
    };
    T.call = function (name, names, args, body) {
      T.calls++;
      if (T.calls + T.hits > budget) throw new SimBudget("budget");
      const depth = T.stack.length + 1;
      if (depth > T.maxDepth) T.maxDepth = depth;
      let id = -1;
      if (T.nodes.length < maxNodes) {
        id = T.nodes.length;
        T.nodes.push([id, nearest(), name, args.map((a) => pyR(a)), names.slice(), null, "open", depth, 0]);
        T.events.push([0, id]);
      } else hide();
      T.stack.push(id);
      const v = body();
      T.stack.pop();
      if (id >= 0) {
        T.nodes[id][5] = pyRR(v);
        T.nodes[id][6] = "ok";
        T.events.push([1, id]);
      }
      return v;
    };
    T.memo = function (cache, name, names, args, body) {
      const key = args.map((a) => (typeof a === "bigint" ? a + "n" : JSON.stringify(a))).join("|");
      if (cache.has(key)) {
        T.hits++;
        if (T.calls + T.hits > budget) throw new SimBudget("budget");
        const v = cache.get(key);
        if (T.nodes.length < maxNodes) {
          const id = T.nodes.length;
          T.nodes.push([id, nearest(), name, args.map((a) => pyR(a)), [], pyRR(v), "hit", T.stack.length + 1, 0]);
          T.events.push([2, id]);
        } else hide();
        return v;
      }
      const v = T.call(name, names, args, body);
      cache.set(key, v);
      return v;
    };
    /** print(*parts): one line, attributed to the running frame (same event as the Python tracer) */
    T.print = function () {
      const text = Array.prototype.map.call(arguments, pyPrint).join(" ");
      T.stdout += text + "\n";
      if (T.prints < XR.MAX_PRINTS) {
        T.prints++;
        T.events.push([4, nearest(), text.length <= 160 ? text : text.slice(0, 159) + "…"]);
      }
    };
    return T;
  }
  const isInt = (v) => typeof v === "number" && Number.isInteger(v);
  const intIn = (v, a, b) => isInt(v) && v >= a && v <= b;
  const intList = (v, maxLen, a, b) => Array.isArray(v) && v.length <= maxLen && v.every((x) => intIn(x, a, b));
  /** "[5, 2, 4]" (a traced arg repr) → [5, 2, 4]; null when it isn't a complete list of ints (e.g. truncated with …) */
  function parseIntList(r) {
    if (typeof r !== "string" || !/^\[(-?\d+(, -?\d+)*)?\]$/.test(r)) return null;
    return JSON.parse(r);
  }

  /* ---- output-order models (research A §F4). Each wrong option in an ORDER question is what one known
     misconception predicts; check_xray.py runs a Python "model program" for each and compares. ---- */
  const printLines = (T) => T.prints.map((e) => e.text);
  /** LOOP: each call does all its work before the next call starts → lines grouped by frame, frames in call order */
  function loopLines(T) {
    const by = new Map();
    T.prints.forEach((e) => {
      if (!by.has(e.id)) by.set(e.id, []);
      by.get(e.id).push(e.text);
    });
    const tc = (id) => (id < 0 ? -1 : T.nodes[id].tc);
    return Array.from(by.keys())
      .sort((a, b) => tc(a) - tc(b))
      .flatMap((id) => by.get(id));
  }
  /** NO UNWIND: the run stops at the base case — nothing after a recursive call ever runs */
  function activeLines(T) {
    const firstRet = T.events.findIndex((e) => e.k === 1);
    return T.prints.filter((e) => firstRet < 0 || e.i < firstRet).map((e) => e.text);
  }
  /** WRONG UNWIND ORDER: the return trip resumes the OLDEST waiting frame first (a queue, not a stack) */
  function fifoLines(T) {
    const up = T.prints.filter((e) => e.phase === "up");
    up.sort((a, b) => T.nodes[a.id].tc - T.nodes[b.id].tc || a.i - b.i);
    return T.prints
      .filter((e) => e.phase !== "up")
      .concat(up)
      .map((e) => e.text);
  }
  /** subsets without the undo (path.pop() never runs): path only ever grows */
  function ssNoUndo(nums) {
    const out = [];
    const path = [];
    const explore = (i) => {
      if (i === nums.length) {
        out.push(pyPrint(path));
        return;
      }
      path.push(nums[i]);
      explore(i + 1);
      explore(i + 1);
    };
    explore(0);
    return out;
  }
  /** subsets unwound oldest-first: the FIRST decision is revisited before the later ones */
  function ssOuterFirst(nums) {
    const out = [];
    const chosen = nums.map(() => false);
    const explore = (i) => {
      if (i < 0) {
        out.push(pyPrint(nums.filter((_, j) => chosen[j])));
        return;
      }
      chosen[i] = true;
      explore(i - 1);
      chosen[i] = false;
      explore(i - 1);
    };
    explore(nums.length - 1);
    return out;
  }

  /* RETURN PHASE presets (X-Ray v2): the interesting work happens AFTER the recursive call returns. */
  const RETURN_PRESETS = [
    {
      id: "unwind",
      group: "return",
      title: "PRINT ON THE UNWIND",
      tag: "E1",
      fn: "countdown",
      entry: "countdown(3)",
      code: [
        "def countdown(n):",
        "    if n == 0:",
        '        print("liftoff")              # BASE',
        "        return",
        '    print("down", n)                  # BEFORE the call: on the way down',
        "    countdown(n - 1)",
        '    print("up", n)                    # AFTER the call: on the way back up',
      ].join("\n"),
      note: "A line after the recursive call waits until that call returns, so it runs on the way back up, newest call first. Predict the print order before it runs.",
      order: true,
      orderWhy: "Lines before the call print on the way down. The line after the call waits, then prints on the way back up, newest call first: up 1 before up 2.",
      orderModels: (T) => [
        { m: "loop", lines: loopLines(T) },
        { m: "active", lines: activeLines(T) },
        { m: "order", lines: fifoLines(T) },
      ],
      insightRun: "Each printed line in the OUTPUT panel is tagged with the frame that printed it, and with whether it ran on the way down or on the way back up.",
      insight: "Each frame printed twice: once on the way down, once on the way back up, and the second half came out in reverse. The call stack is last in, first out.",
      check: (a) => (a.length === 1 && intIn(a[0], 0, 12) ? null : "The simulator runs countdown(n) for 0 ≤ n ≤ 12."),
      sim(T, n) {
        const countdown = (n) =>
          T.call("countdown", ["n"], [n], () => {
            if (n === 0) {
              T.print("liftoff");
              return null;
            }
            T.print("down", n);
            countdown(n - 1);
            T.print("up", n);
            return null;
          });
        return countdown(n);
      },
      tests: ["countdown(0)", "countdown(1)", "countdown(2)", "countdown(5)"],
    },
    {
      id: "sum",
      group: "return",
      title: "SUM ON THE UNWIND",
      tag: "E1",
      fn: "total",
      entry: "total([5, 2, 4])",
      code: [
        "def total(nums):",
        "    if not nums:",
        "        return 0                      # BASE: an empty list sums to 0",
        "    rest = total(nums[1:])            # TRUST: the sum of everything after nums[0]",
        "    return nums[0] + rest             # COMBINE: runs on the way back up",
      ].join("\n"),
      note: "Nothing gets added on the way down. Each frame waits for the sum of the rest, then adds its own first number as the answer travels back up. UNFOLD shows the same run as algebra.",
      /* loop model: a running total kept on the way down (the deeper the frame, the more it has "seen") */
      popModels(n, T) {
        const all = parseIntList(T.roots[0] && T.roots[0].args[0]);
        const mine = parseIntList(n.args[0]);
        if (!all || !mine) return [];
        const k = all.length - mine.length;
        return [
          { v: String(all.slice(0, k + 1).reduce((s, x) => s + x, 0)), m: "loop" },
          { v: "0", m: "retval" },
        ];
      },
      unfold(n) {
        const a = parseIntList(n.args[0]);
        return a && a.length && n.kids.length === 1 ? [String(a[0]), " + ", { k: 0 }] : null;
      },
      insightRun: "Nothing is added while the calls go down. Watch where each + actually happens.",
      insight: "One call per number, and every addition happened on the way back up, innermost first: the last number was added first.",
      check: (a) => (a.length === 1 && intList(a[0], 12, -1e6, 1e6) ? null : "The simulator runs total(list) for up to 12 whole numbers."),
      sim(T, nums) {
        const total = (nums) =>
          T.call("total", ["nums"], [nums], () => {
            if (!nums.length) return 0;
            const rest = total(nums.slice(1));
            return nums[0] + rest;
          });
        return total(nums);
      },
      tests: ["total([])", "total([7])", "total([3, -1, 4, 1])"],
    },
    {
      id: "depth",
      group: "return",
      title: "TREE DEPTH",
      tag: "E1",
      fn: "depth",
      entry: "depth(root)",
      code: [
        "class Node:",
        "    def __init__(self, val, left=None, right=None):",
        "        self.val, self.left, self.right = val, left, right",
        "    def __repr__(self):",
        '        return f"Node({self.val})"',
        "",
        "def depth(node):",
        "    if node is None:",
        "        return 0                      # BASE: an empty tree",
        "    left = depth(node.left)           # TRUST: depth of the left subtree",
        "    right = depth(node.right)         # TRUST: depth of the right subtree",
        "    return 1 + max(left, right)       # COMBINE on the way back up",
        "",
        "#  1",
        "#  +-- 2",
        "#  +-- 3",
        "#      +-- 4",
        "root = Node(1, Node(2), Node(3, Node(4)))",
      ].join("\n"),
      note: "Depth is counted on the way back UP: an empty tree is 0, and each node adds 1 to its deeper child. Predict what each call sends back to its parent.",
      /* loop model: depth counted on the way down (this node's level); no unwind: forgot the +1 */
      popModels(n) {
        const kv = n.kids.map((k) => Number(k.ret));
        const res = [
          { v: String(n.depth), m: "loop" },
          { v: "0", m: "retval" },
        ];
        if (kv.length === 2 && kv.every((x) => Number.isInteger(x))) res.push({ v: String(Math.max(kv[0], kv[1])), m: "active" });
        return res;
      },
      unfold: (n) => (n.kids.length === 2 ? ["1 + max(", { k: 0, bare: true }, ", ", { k: 1, bare: true }, ")"] : null),
      insightRun: "depth(None) appears once per missing child: that is the base case, answered at once. Watch each node wait for both of its children.",
      insight: "Every node was visited once, and its depth was settled only after both children answered: leaves first, the root last.",
      check: (a) => (a.length === 1 && (a[0] === null || (a[0] && a[0].ref === "root")) ? null : "The simulator runs depth(root) or depth(None) for the tree in the code."),
      sim(T, node) {
        const N = (val, left, right) => ({ val, left: left || null, right: right || null, toString: () => `Node(${val})` });
        const root = N(1, N(2), N(3, N(4)));
        const depth = (nd) =>
          T.call("depth", ["node"], [nd], () => {
            if (nd === null) return 0;
            const left = depth(nd.left);
            const right = depth(nd.right);
            return 1 + Math.max(left, right);
          });
        return depth(node && node.ref === "root" ? root : null);
      },
      tests: ["depth(None)"],
    },
    {
      id: "undo",
      group: "return",
      title: "BACKTRACK UNDO",
      tag: "E3",
      fn: "subsets",
      entry: "subsets([1, 2])",
      code: [
        "def subsets(nums):",
        "    def explore(i, path):",
        "        if i == len(nums):",
        "            print(path)               # BASE: one full set of choices",
        "            return",
        "        path.append(nums[i])          # choose nums[i]",
        "        explore(i + 1, path)          # explore WITH it",
        "        path.pop()                    # UNDO: runs on the way back up",
        "        explore(i + 1, path)          # explore WITHOUT it",
        "    explore(0, [])",
      ].join("\n"),
      note: "path is ONE shared list. The undo waits until the call returns, then puts path back the way this frame had it, so the second branch starts clean. Predict the print order.",
      order: true,
      orderWhy: "Each undo runs on the way back up and restores the caller's path, so the WITHOUT branch starts from the path its caller had. The newest decision is the first one undone.",
      orderModels(T, args) {
        const nums = args && intList(args[0], 4, -99, 99) ? args[0] : null;
        if (!nums) return [];
        return [
          { m: "active", lines: ssNoUndo(nums) },
          { m: "order", lines: ssOuterFirst(nums) },
          { m: "base", lines: printLines(T).filter((l) => l !== "[]") },
        ];
      },
      insightRun: "Watch path in each call's label: it grows on the way down, and the undo shrinks it again before the second branch starts.",
      insight: "path grew on the way down and shrank on the way back up. Every leaf printed a different subset because each undo gave the caller back its own path.",
      check: (a) => (a.length === 1 && intList(a[0], 4, -99, 99) ? null : "The simulator runs subsets(list) for up to 4 whole numbers."),
      sim(T, nums) {
        return T.call("subsets", ["nums"], [nums], () => {
          const explore = (i, path) =>
            T.call("explore", ["i", "path"], [i, path], () => {
              if (i === nums.length) {
                T.print(path);
                return null;
              }
              path.push(nums[i]);
              explore(i + 1, path);
              path.pop();
              explore(i + 1, path);
              return null;
            });
          explore(0, []);
          return null;
        });
      },
      tests: ["subsets([])", "subsets([1])", "subsets([1, 2, 3])"],
    },
  ];

  const PRESETS = RETURN_PRESETS.concat([
    {
      id: "fib",
      title: "NAIVE FIB",
      tag: "E2",
      fn: "fib",
      entry: "fib(5)",
      code: ["def fib(n):", "    if n < 2:", "        return n                      # BASE", "    return fib(n - 1) + fib(n - 2)    # TRUST x2, then BUILD"].join("\n"),
      note: "Every call makes two more. Switch on SHOW REPEATS: each amber node is a subproblem being solved from scratch again.",
      check: (a) => (a.length === 1 && intIn(a[0], -10, 20) ? null : "The simulator draws fib(n) for n ≤ 20."),
      sim(T, n) {
        const fib = (n) => T.call("fib", ["n"], [n], () => (n < 2 ? n : fib(n - 1) + fib(n - 2)));
        return fib(n);
      },
    },
    {
      id: "fibmemo",
      title: "FIB + @CACHE",
      tag: "E2",
      fn: "fib",
      entry: "fib(6)",
      code: [
        "from functools import cache",
        "",
        "@cache                                # remember every answer",
        "def fib(n):",
        "    if n < 2:",
        "        return n                      # BASE",
        "    return fib(n - 1) + fib(n - 2)    # repeats now hit the cache",
      ].join("\n"),
      note: "Same function plus one decorator. Dashed amber leaves are cache hits: answered instantly, never explored again. The tree shrinks to a spine.",
      check: (a) => (a.length === 1 && intIn(a[0], -10, 199) ? null : "The simulator draws fib(n) with @cache for n < 200."),
      sim(T, n) {
        const memo = new Map();
        const fib = (n) => T.memo(memo, "fib", ["n"], [n], () => (n < 2 ? BigInt(n) : fib(n - 1) + fib(n - 2)));
        return fib(n);
      },
    },
    {
      id: "climb",
      title: "CLIMBING STAIRS",
      tag: "E4",
      fn: "climb",
      entry: "climb(5)",
      code: [
        "def climb(n):",
        "    if n <= 1:",
        "        return 1                      # BASE: 0 or 1 steps left -> 1 way",
        "    return climb(n - 1) + climb(n - 2)  # last move: 1 step or 2 steps",
      ].join("\n"),
      note: "Same shape as fib: the last move was a 1-step or a 2-step. Each return is the sum of its two children, so predict it.",
      check: (a) => (a.length === 1 && intIn(a[0], -10, 20) ? null : "The simulator draws climb(n) for n ≤ 20."),
      sim(T, n) {
        const climb = (n) => T.call("climb", ["n"], [n], () => (n <= 1 ? 1 : climb(n - 1) + climb(n - 2)));
        return climb(n);
      },
    },
    {
      id: "power",
      title: "FAST POWER",
      tag: "E1",
      fn: "power",
      entry: "power(2, 10)",
      code: [
        "def power(x, n):",
        "    if n == 0:",
        "        return 1                      # BASE: x^0 = 1",
        "    half = power(x, n // 2)           # TRUST: x^(n//2)",
        "    if n % 2 == 0:",
        "        return half * half            # BUILD (even n)",
        "    return half * half * x            # BUILD (odd n)",
      ].join("\n"),
      note: "One recursive call that halves n, so the tree is a single spine log₂(n) deep. Try power(2, 1000): only 11 calls.",
      check: (a) => {
        if (a.length !== 2 || !intIn(a[0], -1000000, 1000000) || !intIn(a[1], 0, 1000000)) return "The simulator runs power(x, n) for whole numbers with n ≥ 0.";
        const ax = Math.abs(a[0]);
        if (ax > 1 && a[1] * Math.log10(ax) > 1000) return "That answer has over 1000 digits. Keep x^n under 10^1000 in the simulator.";
        return null;
      },
      sim(T, x, n) {
        const bx = BigInt(x);
        const power = (x, n) =>
          T.call("power", ["x", "n"], [x, n], () => {
            if (n === 0) return 1n;
            const half = power(x, Math.floor(n / 2));
            if (n % 2 === 0) return half * half;
            return half * half * bx;
          });
        return power(x, n);
      },
    },
    {
      id: "subsets",
      title: "SUBSETS",
      tag: "E3",
      fn: "subsets",
      entry: "subsets([1, 2, 3])",
      code: [
        "def subsets(nums):",
        "    res = []",
        "    def backtrack(i, path):",
        "        if i == len(nums):",
        "            res.append(path[:])       # leaf: save a COPY",
        "            return",
        "        path.append(nums[i])          # choose: take nums[i]",
        "        backtrack(i + 1, path)        # explore",
        "        path.pop()                    # unchoose",
        "        backtrack(i + 1, path)        # explore without it",
        "    backtrack(0, [])",
        "    return res",
      ].join("\n"),
      note: "Backtracking walks a decision tree: each level decides one element, take it (left) or skip it (right). That gives 2ⁿ leaves and no repeats, so a cache wouldn't help.",
      check: (a) => (a.length === 1 && intList(a[0], 8, -1e6, 1e6) ? null : "The simulator runs subsets(list) for up to 8 whole numbers."),
      sim(T, nums) {
        return T.call("subsets", ["nums"], [nums], () => {
          const res = [];
          const backtrack = (i, path) =>
            T.call("backtrack", ["i", "path"], [i, path], () => {
              if (i === nums.length) {
                res.push(path.slice());
                return null;
              }
              path.push(nums[i]);
              backtrack(i + 1, path);
              path.pop();
              backtrack(i + 1, path);
              return null;
            });
          backtrack(0, []);
          return res;
        });
      },
    },
    {
      id: "permute",
      title: "PERMUTATIONS",
      tag: "E3",
      fn: "permute",
      entry: "permute([1, 2, 3])",
      code: [
        "def permute(nums):",
        "    res = []",
        "    def backtrack(path):",
        "        if len(path) == len(nums):",
        "            res.append(path[:])       # leaf: save a COPY",
        "            return",
        "        for x in nums:",
        "            if x in path:             # already used",
        "                continue",
        "            path.append(x)            # choose",
        "            backtrack(path)           # explore",
        "            path.pop()                # unchoose",
        "    backtrack([])",
        "    return res",
      ].join("\n"),
      note: "Each level picks one unused element: n choices, then n−1, and so on, for n! leaves. Watch path grow on the way down and shrink on the way back up.",
      check: (a) => (a.length === 1 && intList(a[0], 6, -1e6, 1e6) ? null : "The simulator runs permute(list) for up to 6 whole numbers."),
      sim(T, nums) {
        return T.call("permute", ["nums"], [nums], () => {
          const res = [];
          const backtrack = (path) =>
            T.call("backtrack", ["path"], [path], () => {
              if (path.length === nums.length) {
                res.push(path.slice());
                return null;
              }
              for (const x of nums) {
                if (path.includes(x)) continue;
                path.push(x);
                backtrack(path);
                path.pop();
              }
              return null;
            });
          backtrack([]);
          return res;
        });
      },
    },
    {
      id: "combo",
      title: "COMBINATION SUM",
      tag: "E3",
      fn: "combination_sum",
      entry: "combination_sum([2, 3, 6, 7], 7)",
      code: [
        "def combination_sum(candidates, target):",
        "    res = []",
        "    def backtrack(start, remain, path):",
        "        if remain == 0:",
        "            res.append(path[:])       # hit the target: save a COPY",
        "            return",
        "        for i in range(start, len(candidates)):",
        "            c = candidates[i]",
        "            if c > remain:            # prune: overshoots",
        "                continue",
        "            path.append(c)            # choose",
        "            backtrack(i, remain - c, path)  # explore (reuse allowed)",
        "            path.pop()                # unchoose",
        "    backtrack(0, target, [])",
        "    return res",
      ].join("\n"),
      note: "The start index stops [2, 3] and [3, 2] from both appearing. Pruned branches never get drawn; that pruning is where backtracking saves its time.",
      check: (a) =>
        a.length === 2 && Array.isArray(a[0]) && a[0].length >= 1 && intList(a[0], 6, 1, 50) && intIn(a[1], 0, 40)
          ? null
          : "The simulator runs combination_sum(candidates, target) with 1–6 positive candidates ≤ 50 and target ≤ 40.",
      sim(T, cands, target) {
        return T.call("combination_sum", ["candidates", "target"], [cands, target], () => {
          const res = [];
          const backtrack = (start, remain, path) =>
            T.call("backtrack", ["start", "remain", "path"], [start, remain, path], () => {
              if (remain === 0) {
                res.push(path.slice());
                return null;
              }
              for (let i = start; i < cands.length; i++) {
                const c = cands[i];
                if (c > remain) continue;
                path.push(c);
                backtrack(i, remain - c, path);
                path.pop();
              }
              return null;
            });
          backtrack(0, target, []);
          return res;
        });
      },
    },
    {
      id: "rob",
      title: "HOUSE ROBBER",
      tag: "E4",
      fn: "rob",
      entry: "rob([2, 7, 9, 3, 1])",
      code: [
        "from functools import cache",
        "",
        "def rob(nums):",
        "    @cache",
        "    def best(i):                      # most loot from houses 0..i",
        "        if i < 0:",
        "            return 0                  # BASE: no houses left",
        "        return max(best(i - 1),               # skip house i",
        "                   nums[i] + best(i - 2))     # rob house i",
        "    return best(len(nums) - 1)",
      ].join("\n"),
      note: "Top-down DP: the recursion from E4's recipe plus @cache. Every best(i) is solved once; the amber leaves are answers being reused.",
      check: (a) => (a.length === 1 && intList(a[0], 14, 0, 10000) ? null : "The simulator runs rob(list) for up to 14 houses with cash 0–10000."),
      sim(T, nums) {
        return T.call("rob", ["nums"], [nums], () => {
          const memo = new Map();
          const best = (i) => T.memo(memo, "best", ["i"], [i], () => (i < 0 ? 0 : Math.max(best(i - 1), nums[i] + best(i - 2))));
          return best(nums.length - 1);
        });
      },
    },
  ]);
  /* pure classics get the UNFOLD (substitution) view too */
  const fibUnfold = (n) => (n.kids.length === 2 ? [{ k: 0 }, " + ", { k: 1 }] : null);
  PRESETS.forEach((p) => {
    if (p.id === "fib" || p.id === "climb") p.unfold = fibUnfold;
    if (p.id === "power")
      p.unfold = (n) => {
        // half = power(x, n // 2) is ONE call used twice, so it's written half² (never two copies of the call)
        if (n.kids.length !== 1 || !/^-?\d+$/.test(n.args[1] || "")) return null;
        return Number(n.args[1]) % 2 === 0 ? [{ k: 0, sq: true }] : [{ k: 0, sq: true }, " * ", n.args[0]];
      };
  });
  const CUSTOM = {
    id: "custom",
    title: "YOUR CODE",
    tag: "PY",
    fn: "solve",
    entry: "solve(4)",
    code: [
      "def solve(n):",
      "    # BASE: the smallest input you can answer instantly",
      "    if n == 0:",
      "        return 0",
      "    # TRUST: assume solve(n - 1) already works",
      "    smaller = solve(n - 1)",
      "    # BUILD: one step from the smaller answer to yours",
      "    return smaller + n",
    ].join("\n"),
    note: "Write any recursive function and set the entry call. It runs in real CPython (Pyodide). Classes, @cache and lru_cache all work.",
  };

  /** Parse "name(1, [2, 3])" — the subset of Python literals the simulator supports. */
  function parseEntry(src) {
    const S = String(src).trim();
    let i = 0;
    const ws = () => {
      while (i < S.length && /\s/.test(S[i])) i++;
    };
    const fail = (m) => {
      throw new Error(m);
    };
    const value = () => {
      ws();
      if (S[i] === "[") {
        i++;
        const arr = [];
        ws();
        if (S[i] === "]") {
          i++;
          return arr;
        }
        for (;;) {
          arr.push(value());
          ws();
          if (S[i] === ",") {
            i++;
            ws();
            if (S[i] === "]") {
              i++;
              return arr;
            }
            continue;
          }
          if (S[i] === "]") {
            i++;
            return arr;
          }
          fail("expected , or ]");
        }
      }
      const m = /^-?\d+/.exec(S.slice(i));
      if (m) {
        i += m[0].length;
        if (/^[.eEjJ_]/.test(S.slice(i))) fail("only whole numbers are simulated");
        if (m[0].replace("-", "").length > 15) fail("number too large for the simulator");
        return parseInt(m[0], 10);
      }
      const nm = /^[A-Za-z_]\w*/.exec(S.slice(i));
      if (nm) {
        i += nm[0].length;
        ws();
        if (S[i] === "(" || S[i] === "[" || S[i] === ".") fail("only plain names are simulated");
        if (nm[0] === "None") return null;
        if (nm[0] === "True" || nm[0] === "False") return nm[0] === "True";
        return { ref: nm[0] }; // a module-level name, e.g. depth(root); the preset's check decides
      }
      fail("only whole numbers, lists and names are simulated");
    };
    ws();
    const nm = /^[A-Za-z_]\w*/.exec(S.slice(i));
    if (!nm) fail("expected a call like fib(5)");
    i += nm[0].length;
    ws();
    if (S[i] !== "(") fail("expected (");
    i++;
    const args = [];
    ws();
    if (S[i] === ")") i++;
    else {
      for (;;) {
        args.push(value());
        ws();
        if (S[i] === ",") {
          i++;
          ws();
          if (S[i] === ")") {
            i++;
            break;
          }
          continue;
        }
        if (S[i] === ")") {
          i++;
          break;
        }
        fail("expected , or )");
      }
    }
    ws();
    if (i < S.length) fail("unexpected text after the call");
    return { fn: nm[0], args };
  }
  function runSim(preset, entry) {
    let p;
    try {
      p = parseEntry(entry);
    } catch (e) {
      return { simError: `The built-in simulator couldn't read that entry (${e.message}).` };
    }
    if (p.fn !== preset.fn) return { simError: `This preset's entry must call ${preset.fn}(…).` };
    const bad = preset.check(p.args);
    if (bad) return { simError: bad };
    const T = makeSim(XR.MAX_NODES, XR.SIM_BUDGET);
    let result;
    try {
      result = preset.sim.apply(null, [T].concat(p.args));
    } catch (e) {
      if (e instanceof SimBudget) return { simError: `That input makes more than ${fmt(XR.SIM_BUDGET)} calls, which is too many for the simulator. Try a smaller input.` };
      if (e instanceof RangeError) return { simError: "That recursion is too deep for the simulator." };
      throw e;
    }
    return { ok: true, result: pyRR(result), error: null, aborted: false, nodes: T.nodes, events: T.events, calls: T.calls, hits: T.hits, maxDepth: T.maxDepth, truncated: T.truncated, steps: 0, stdout: T.stdout, py: null };
  }

  /* ------------------------------------------------------------------ *
   * trace model + tidy tree layout                                      *
   * ------------------------------------------------------------------ */
  function buildTrace(raw, engine) {
    const nodes = (raw.nodes || []).map((a) => ({ id: a[0], pid: a[1], name: a[2], args: a[3], names: a[4], ret: a[5], st: a[6], depth: a[7], hidden: a[8], kids: [], tc: Infinity, tr: Infinity }));
    nodes.forEach((n) => {
      if (n.pid >= 0 && nodes[n.pid]) nodes[n.pid].kids.push(n);
      else n.pid = -1;
    });
    const roots = nodes.filter((n) => n.pid < 0);
    const events = (raw.events || []).map((e) => (e[0] === 4 ? { k: 4, id: nodes[e[1]] ? e[1] : -1, text: String(e[2]) } : { k: e[0], id: e[1] }));
    const open = nodes.filter((n) => n.st === "open");
    if (open.length) events.push({ k: 3, id: -1 });
    const prints = [];
    events.forEach((e, i) => {
      if (e.k === 0) nodes[e.id].tc = i;
      else if (e.k === 1) nodes[e.id].tr = i;
      else if (e.k === 2) nodes[e.id].tc = nodes[e.id].tr = i;
      else if (e.k === 3) open.forEach((n) => (n.tr = i));
      else if (e.k === 4) {
        e.i = i;
        prints.push(e);
      }
    });
    /* where each printed line happened: DOWN (before any of its frame's calls returned), BASE (in a leaf), UP (after a call returned) */
    prints.forEach((e) => {
      const f = e.id >= 0 ? nodes[e.id] : null;
      e.phase = !f ? "top" : !f.kids.length ? "base" : f.kids.some((c) => c.tr < e.i) ? "up" : "down";
    });
    const counts = new Map();
    const distinct = new Set();
    let exec = 0;
    nodes.forEach((n) => {
      n.label = `${n.name}(${n.args.join(", ")})`;
      n.short = n.label.length <= 26 ? n.label : `${n.name}(${n.args.join(", ").slice(0, Math.max(3, 23 - n.name.length))}…)`;
      if (n.st === "ok" || n.st === "hit") n.valShort = n.ret === "None" ? "" : clip(n.ret, 12);
      else n.valShort = "✕";
      distinct.add(n.label);
      if (n.st !== "hit") {
        exec++;
        counts.set(n.label, (counts.get(n.label) || 0) + 1);
      }
    });
    nodes.forEach((n) => (n.rep = n.st === "hit" ? 0 : counts.get(n.label)));
    const callsUpTo = [0];
    const hitsUpTo = [0];
    events.forEach((e, i) => {
      callsUpTo.push(callsUpTo[i] + (e.k === 0 ? 1 : 0));
      hitsUpTo.push(hitsUpTo[i] + (e.k === 2 ? 1 : 0));
    });
    return {
      nodes,
      roots,
      events,
      prints,
      engine,
      exec,
      distinct: distinct.size,
      distinctExec: counts.size,
      callsUpTo,
      hitsUpTo,
      answered: new Set(),
      result: raw.result,
      error: raw.error || null,
      aborted: !!raw.aborted,
      calls: raw.calls || 0,
      hits: raw.hits || 0,
      maxDepth: raw.maxDepth || 0,
      truncated: !!raw.truncated,
      stdout: raw.stdout || "",
      py: raw.py || null,
    };
  }
  function layoutTrace(T) {
    const { CH, GAP, LEVEL, NH } = XR;
    T.nodes.forEach((n) => {
      n.lw = Math.round(Math.max(30, n.short.length * CH + 18));
      n.vw = n.valShort ? Math.round(Math.max(24, n.valShort.length * CH + 14)) : 0;
      n.w = n.lw + n.vw;
    });
    const lay = (n) => {
      const half = n.w / 2;
      if (!n.kids.length) return { l: [-half], r: [half] };
      const subs = n.kids.map(lay);
      const offs = [0];
      const accL = subs[0].l.slice();
      const accR = subs[0].r.slice();
      for (let k = 1; k < subs.length; k++) {
        const c = subs[k];
        let shift = -Infinity;
        const m = Math.min(accR.length, c.l.length);
        for (let d = 0; d < m; d++) shift = Math.max(shift, accR[d] - c.l[d] + GAP);
        offs.push(shift);
        for (let d = 0; d < c.l.length; d++) {
          if (d < accR.length) accR[d] = Math.max(accR[d], c.r[d] + shift);
          else {
            accR.push(c.r[d] + shift);
            accL.push(c.l[d] + shift);
          }
        }
      }
      const mid = (offs[0] + offs[offs.length - 1]) / 2;
      n.kids.forEach((c, k) => (c.dx = offs[k] - mid));
      return { l: [-half].concat(accL.map((v) => v - mid)), r: [half].concat(accR.map((v) => v - mid)) };
    };
    lay({ w: 0, kids: T.roots });
    const st = T.roots.map((r) => ({ n: r, x: r.dx, lv: 0 }));
    while (st.length) {
      const { n, x, lv } = st.pop();
      n.x = x;
      n.y = lv * LEVEL;
      n.kids.forEach((c) => st.push({ n: c, x: x + c.dx, lv: lv + 1 }));
    }
    let x0 = Infinity;
    let x1 = -Infinity;
    let y1 = 0;
    T.nodes.forEach((n) => {
      x0 = Math.min(x0, n.x - n.w / 2);
      x1 = Math.max(x1, n.x + n.w / 2);
      y1 = Math.max(y1, n.y);
    });
    T.bounds = { x0, x1, y0: -NH / 2 - 16, y1: y1 + NH / 2 + 18 };
  }
  const cutPts = (x, y, w, hh, c) => `${x},${y} ${x + w - c},${y} ${x + w},${y + c} ${x + w},${y + hh} ${x + c},${y + hh} ${x},${y + hh - c}`;
  function nodeEl(n) {
    const H = XR.NH;
    const w = n.w;
    const x0 = -w / 2;
    const g = sv("g", { class: "xn", transform: `translate(${n.x.toFixed(1)},${n.y})`, "data-id": n.id });
    const inner = sv("g", { class: "xn-in" });
    inner.appendChild(sv("polygon", { class: "xn-body", points: cutPts(x0, -H / 2, w, H, 7) }));
    if (n.vw) {
      const xv = x0 + n.lw;
      inner.appendChild(sv("polygon", { class: "xn-vbox", points: `${xv},${-H / 2} ${x0 + w - 7},${-H / 2} ${x0 + w},${-H / 2 + 7} ${x0 + w},${H / 2} ${xv},${H / 2}` }));
      inner.appendChild(sv("text", { class: "xn-val", x: xv + n.vw / 2, y: 4.2 }, n.valShort));
      inner.appendChild(sv("text", { class: "xn-ask", x: xv + n.vw / 2, y: 4.2 }, "?"));
    }
    inner.appendChild(sv("text", { class: "xn-lbl", x: x0 + n.lw / 2, y: 4.2 }, n.short));
    if (n.rep > 1) {
      const t = "×" + n.rep;
      const bw = t.length * 7 + 10;
      inner.appendChild(sv("g", { class: "xn-rep" }, sv("polygon", { points: cutPts(w / 2 - bw + 4, -H / 2 - 13, bw, 15, 4) }), sv("text", { x: w / 2 - bw / 2 + 4, y: -H / 2 - 2 }, t)));
    }
    if (n.st === "hit") inner.appendChild(sv("text", { class: "xn-tag", x: x0 + 2, y: -H / 2 - 4 }, "CACHED"));
    if (n.hidden) inner.appendChild(sv("text", { class: "xn-more", x: 0, y: H / 2 + 14 }, `+${fmt(n.hidden)} more`));
    inner.appendChild(sv("title", null, n.label + (n.st === "ok" ? " → " + n.ret : n.st === "hit" ? " → " + n.ret + " (cache hit)" : "")));
    g.appendChild(inner);
    n.cls0 = "xn" + (n.rep > 1 ? " has-rep" : "") + (n.st === "hit" ? " is-hitnode" : "") + (n.vw ? "" : " no-val");
    return g;
  }
  function fibCalls(n) {
    let a = 0n;
    let b = 1n;
    for (let i = 0; i < n + 1; i++) [a, b] = [b, a + b];
    return 2n * a - 1n; // naive fib(n) makes 2·F(n+1) − 1 calls
  }
  function sameValue(input, truth) {
    const a = String(input).trim();
    const b = String(truth).trim();
    if (!a) return false;
    if (/^[+-]?\d+$/.test(a) && /^-?\d+$/.test(b)) {
      try {
        return BigInt(a.replace(/^\+/, "")) === BigInt(b);
      } catch (e) {
        return false;
      }
    }
    if (/^(true|false|none)$/i.test(a)) return a.toLowerCase() === b.toLowerCase();
    const norm = (x) => x.replace(/\s+/g, "").replace(/"/g, "'");
    return norm(a) === norm(b);
  }
  function predictChoices(n, T) {
    const truth = n.ret;
    const out = [truth];
    const seen = new Set([truth]);
    const add = (v) => {
      v = String(v);
      if (!seen.has(v) && out.length < 4) {
        seen.add(v);
        out.push(v);
      }
    };
    if (/^-?\d+$/.test(truth)) {
      const t = BigInt(truth);
      const cand = [];
      n.kids.forEach((k) => k.ret && /^-?\d+$/.test(k.ret) && cand.push(BigInt(k.ret)));
      cand.push(t + 1n, t - 1n, t * 2n, t + 2n);
      if (t === 0n) cand.push(1n, 2n);
      U.shuffle(cand)
        .filter((v) => t < 0n || v >= 0n)
        .forEach((v) => add(v));
      for (let d = 3n; out.length < 4 && d < 50n; d++) add(t + d);
    } else if (truth === "True" || truth === "False") add(truth === "True" ? "False" : "True");
    else {
      n.kids.forEach((k) => k.ret && k.ret !== "None" && k.ret.length <= 16 && add(k.ret));
      U.shuffle(T.nodes.filter((m) => m.ret && m.ret !== "None" && m.ret.length <= 16)).forEach((m) => add(m.ret));
    }
    return U.shuffle(out);
  }
  /** the most common value returned by the leaves under n — what "the base case returns" means for this frame */
  function baseValue(n) {
    const cnt = new Map();
    const walk = (m) => {
      if (m.kids.length) m.kids.forEach(walk);
      else if (m.st === "ok" && m.ret && m.ret !== "None") cnt.set(m.ret, (cnt.get(m.ret) || 0) + 1);
    };
    n.kids.forEach(walk);
    let best = null;
    let bc = 0;
    cnt.forEach((c, v) => {
      if (c > bc) {
        best = v;
        bc = c;
      }
    });
    return best;
  }
  /**
   * Model-diagnostic answers to "what does n send back to its caller?" — [{v, m}], strongest first.
   * A preset may add its own (only for its unedited code); then the generic ones:
   *   active = its call's value passed up unchanged (the combine after the call skipped)
   *   retval = the base case's value, as if it travelled to the top untouched
   */
  function popModels(n, T, P, pristine) {
    const out = [];
    if (pristine && P && P.popModels) {
      try {
        (P.popModels(n, T) || []).forEach((c) => c && c.v != null && out.push({ v: String(c.v), m: c.m }));
      } catch (e) {}
    }
    const has = (m) => out.some((c) => c.m === m);
    const k0 = n.kids.find((k) => k.st === "ok" || k.st === "hit");
    if (!has("active") && k0 && k0.ret) out.push({ v: k0.ret, m: "active" });
    const b = baseValue(n);
    if (!has("retval") && b !== null) out.push({ v: b, m: "retval" });
    return out;
  }
  /** The four options for a return prediction: the truth, model-tagged distractors, then plain slips (untagged). Unshuffled. */
  function popChoices(n, T, P, pristine) {
    const truth = n.ret;
    const out = [{ v: truth, m: null }];
    const seen = new Set([truth]);
    const add = (v, m) => {
      v = String(v);
      if (!seen.has(v) && out.length < 4) {
        seen.add(v);
        out.push({ v, m: m || null });
      }
    };
    const numeric = /^-?\d+$/.test(truth);
    popModels(n, T, P, pristine).forEach((c) => {
      if (!numeric || /^-?\d+$/.test(c.v)) add(c.v, c.m);
    });
    if (numeric) {
      const t = BigInt(truth);
      const cand = [];
      n.kids.forEach((k) => k.ret && /^-?\d+$/.test(k.ret) && cand.push(BigInt(k.ret)));
      cand.push(t + 1n, t - 1n, t * 2n, t + 2n);
      if (t === 0n) cand.push(1n, 2n);
      U.shuffle(cand)
        .filter((v) => t < 0n || v >= 0n)
        .forEach((v) => add(v));
      for (let d = 3n; out.length < 4 && d < 50n; d++) add(t + d);
    } else if (truth === "True" || truth === "False") add(truth === "True" ? "False" : "True");
    else {
      n.kids.forEach((k) => k.ret && k.ret !== "None" && k.ret.length <= 16 && add(k.ret));
      U.shuffle(T.nodes.filter((m) => m.ret && m.ret !== "None" && m.ret.length <= 16)).forEach((m) => add(m.ret));
      let arr = null; // a list answer: plain slips — the order reversed, the last item missing, nothing found
      try {
        arr = /^\[.*\]$/.test(truth) && !truth.includes("'") ? JSON.parse(truth) : null;
      } catch (e) {}
      if (Array.isArray(arr) && arr.length) {
        add(pyPrint(arr.slice().reverse()));
        add(pyPrint(arr.slice(0, -1)));
        add("[]");
      }
    }
    return out;
  }
  /** A returned value as an operand: negative numbers get brackets before ² (Python's -2**2 is -4). */
  const operand = (v, sq) => (sq && /^-/.test(v) ? "(" + v + ")" : v) + (sq ? "²" : "");
  /** This frame's combine step with its calls' answers filled in, e.g. "2 + 4" for total([2, 4]); null if unknown. */
  function combineText(n, P) {
    const parts = P && P.unfold ? P.unfold(n) : null;
    if (!parts) return null;
    let s = "";
    for (const pt of parts) {
      if (typeof pt === "string") s += pt;
      else {
        const c = n.kids[pt.k];
        if (!c || !(c.st === "ok" || c.st === "hit") || !c.ret) return null;
        s += operand(c.ret, pt.sq);
      }
    }
    return s;
  }
  /**
   * UNFOLD (research A §F5: tracing pure recursion by substitution beats the stack model). The entry call is
   * rewritten one step at a time: a call expands into its body (the preset's template, e.g. "5 + total([2, 4])"),
   * and a returned value replaces its call, innermost first. Brackets are kept: each open bracket is a frame still
   * waiting. One line per rewrite; at[s] = the line shown at trace step s. Only for a preset's unedited pure code.
   */
  function unfoldTrace(T, P) {
    if (!P || !P.unfold || !T || !T.pristine || T.error || T.aborted || T.truncated || T.hits || T.prints.length || T.roots.length !== 1) return null;
    for (const n of T.nodes) if (n.kids.length && !P.unfold(n)) return null;
    const esc = (s) => U.escape(String(s));
    const root = T.roots[0];
    /** the expression at step s; askId marks the frame whose return is being predicted */
    const render = (s, askId) => {
      const ev = s > 0 ? T.events[s - 1] : null;
      const mark = ev && (ev.k === 0 || ev.k === 1) ? ev.id : -1;
      const rec = (n) => {
        if (n.tr < s) {
          const v = n.ret;
          return { t: v, h: n.id === mark && ev.k === 1 ? `<b class="uf-val">${esc(v)}</b>` : esc(v), atom: true };
        }
        if (n.tc >= s || !n.kids.length) {
          const lbl = n.label;
          return { t: lbl, h: n.id === mark && ev.k === 0 ? `<b class="uf-run">${esc(lbl)}</b>` : `<span class="uf-call">${esc(lbl)}</span>`, atom: true };
        }
        let t = "";
        let hh = "";
        for (const pt of P.unfold(n)) {
          if (typeof pt === "string") {
            t += pt;
            hh += esc(pt);
            continue;
          }
          const c = rec(n.kids[pt.k]);
          let ct = c.t;
          let ch = c.h;
          if ((!c.atom && !pt.bare) || (c.atom && pt.sq && /^-/.test(c.t))) {
            ct = "(" + ct + ")";
            ch = "(" + ch + ")";
          }
          if (pt.sq) {
            ct += "²";
            ch += "²";
          }
          t += ct;
          hh += ch;
        }
        if (n.id === mark && ev.k === 0) hh = `<span class="uf-new">${hh}</span>`;
        if (n.id === askId) hh = `<span class="uf-ask">${hh}</span>`;
        return { t, h: hh, atom: false };
      };
      return rec(root);
    };
    const lines = [];
    const at = [];
    const html = [];
    for (let s = 0; s <= T.events.length; s++) {
      const r = render(s, -1);
      if (!lines.length || lines[lines.length - 1].text !== r.t) lines.push({ text: r.t, html: r.h, s });
      at.push(lines.length - 1);
      html.push(r.h);
    }
    return { lines, at, html, render };
  }
  /** ORDER question options: the real output plus each model's (distinct, non-empty) prediction. Unshuffled; null if < 2 wrong options. */
  function orderOptions(truth, models) {
    const opts = [{ lines: truth.slice(), m: null, ok: true }];
    const seen = new Set([truth.join("\n")]);
    (models || []).forEach((md) => {
      if (opts.length >= 4 || !md || !Array.isArray(md.lines) || !md.lines.length || md.lines.length > 16) return;
      const key = md.lines.join("\n");
      if (seen.has(key)) return;
      seen.add(key);
      opts.push({ lines: md.lines.slice(), m: md.m, ok: false });
    });
    return opts.length >= 3 ? opts : null;
  }
  /** Which misconception a (typed or clicked) wrong answer points to, or null. */
  function popModelOf(v, n, T, P, pristine, shown) {
    const hit = (shown || []).find((c) => c.m && sameValue(v, c.v));
    if (hit) return hit.m;
    const c = popModels(n, T, P, pristine).find((x) => sameValue(v, x.v) && !sameValue(x.v, n.ret));
    return c ? c.m : null;
  }

  /* The misconceptions an X-Ray pick can point to (research A §F4: copies vs loop / active / step / return-value models).
     `say` is the plain sentence shown once a pattern repeats. */
  const MODELS = {
    loop: {
      name: "LOOP MODEL",
      short: "LOOP",
      what: "Reads recursion as a loop that runs top to bottom: each call does all its work before the next one starts, and nothing comes back up.",
      say: "You're treating this like a loop — watch the unwind.",
      fix: "A call PAUSES its caller. The caller's remaining lines run only after the call returns, on the way back up, newest call first.",
    },
    active: {
      name: "NO UNWIND",
      short: "NO UNWIND",
      what: "Follows the calls down to the base case, then skips the return trip: the prints after the call, the combine (+, max, *) and the undo never happen.",
      say: "You're stopping at the base case — the code after the call still runs, on the way back up.",
      fix: "When a call returns, its caller resumes on the very next line. Every frame finishes its own work as the answer travels up.",
    },
    retval: {
      name: "BASE VALUE EVERYWHERE",
      short: "BASE VALUE",
      what: "Treats the base case's value as every call's answer, as if it travelled to the top unchanged.",
      say: "You're passing the base value straight up — each frame does its own work with what comes back.",
      fix: "Each frame takes what its call sent back and builds on it (adds its number, takes the max, multiplies) before returning.",
    },
    order: {
      name: "WRONG UNWIND ORDER",
      short: "UNWIND ORDER",
      what: "Knows there's a return trip, but runs it oldest-first, like a queue.",
      say: "You're unwinding in call order — the newest call finishes first.",
      fix: "The call stack is last in, first out: the deepest (newest) call returns first, then its caller, up to the very first call.",
    },
    base: {
      name: "BASE-CASE BLIND SPOT",
      short: "BASE CASE",
      what: "Misses what the smallest inputs do: an empty list, 0, a single item, None, a node with one child.",
      say: "Check the smallest inputs — empty, 0, 1, None — before you trust a base case.",
      fix: "List the degenerate inputs first. The base case must catch every one, or the recursion runs past the bottom (RecursionError) or touches something that isn't there.",
    },
  };
  const MODEL_IDS = ["loop", "active", "retval", "order", "base"];

  /* BASE-CASE DRILL (research A §F4: base cases are their own weakness — missing, redundant, or blind to degenerate
     inputs). Each item's answer is the real outcome of running the call: a value's repr, or the exception type
     (+ its message). check_xray.py runs every one. kind "fix": options are base cases, each a full function, and
     exactly one is right for n = 0..20. kind "same": deleting the redundant case changes no answer. */
  const FACT_FIX = (line, ret) => ["def fact(n):", `    if ${line}:`, `        return ${ret}`, "    return n * fact(n - 1)"].join("\n");
  const DRILL = [
    {
      id: "empty",
      title: "THE EMPTY LIST",
      edges: "[] · ONE ITEM",
      brief: "A list can be empty, or hold a single item. Those are the inputs a base case has to catch first.",
      code: ["def total(nums):", "    if not nums:  # BASE: nothing left to add", "        return 0", "    return nums[0] + total(nums[1:])"].join("\n"),
      items: [
        {
          call: "total([])",
          edge: "EMPTY LIST",
          answer: "0",
          options: [{ v: "0" }, { v: "None", m: "base" }, { v: "IndexError", m: "base" }, { v: "RecursionError", m: "base" }],
          why: "not [] is True, so the base case answers at once: 0. No recursive call is made at all.",
        },
        {
          call: "total([7])",
          edge: "ONE ITEM",
          answer: "7",
          options: [{ v: "7" }, { v: "0", m: "retval" }, { v: "14" }, { v: "IndexError", m: "base" }],
          why: "7 + total([]) = 7 + 0 = 7: one recursive step, then the base case. Slicing past the end gives [], it never raises.",
        },
      ],
    },
    {
      id: "nobase",
      title: "NO BASE CASE",
      edges: "ANY INPUT",
      brief: "This version never checks for the bottom. Predict what the smallest call does.",
      code: ["def fact(n):", "    return n * fact(n - 1)  # no base case at all"].join("\n"),
      items: [
        {
          call: "fact(3)",
          edge: "ANY INPUT",
          answer: "RecursionError",
          msg: "maximum recursion depth exceeded",
          options: [{ v: "6", m: "base" }, { v: "0", m: "base" }, { v: "None", m: "base" }, { v: "RecursionError" }],
          why: "Nothing stops it: 3, 2, 1, 0, -1, -2 … until Python's recursion limit (about 1000 frames) raises RecursionError.",
        },
        {
          kind: "fix",
          call: "Which base case makes `fact(n)` right for every n ≥ 0?",
          edge: "THE FIX",
          answer: "if n == 0: return 1",
          options: [
            { v: "if n == 1: return 1", m: "base", code: FACT_FIX("n == 1", "1"), note: "Still misses 0: fact(0) runs on below zero and raises RecursionError." },
            { v: "if n == 0: return 0", m: "retval", code: FACT_FIX("n == 0", "0"), note: "Right place, wrong value: that 0 travels up and every answer becomes 0." },
            { v: "if n == 0: return 1", code: FACT_FIX("n == 0", "1"), note: "Catches the smallest legal input, 0, with the right value: 0! = 1." },
            { v: "if n < 0: return 1", m: "base", code: FACT_FIX("n < 0", "1"), note: "One call too late: every product ends in × 0, so every answer is 0." },
          ],
          why: "The base case must catch the smallest input the function can be given (0) AND return the right answer for it (0! = 1).",
        },
      ],
    },
    {
      id: "miss0",
      title: "A BASE CASE THAT MISSES 0",
      edges: "1 · 0",
      brief: "There is a base case now, but only for 1. Try the two smallest inputs.",
      code: ["def fact(n):", "    if n == 1:  # BASE … but only for 1", "        return 1", "    return n * fact(n - 1)"].join("\n"),
      items: [
        {
          call: "fact(1)",
          edge: "ONE",
          answer: "1",
          options: [{ v: "1" }, { v: "0", m: "base" }, { v: "RecursionError", m: "base" }, { v: "None", m: "base" }],
          why: "n == 1 is the base case: it returns 1 straight away.",
        },
        {
          call: "fact(0)",
          edge: "ZERO",
          answer: "RecursionError",
          msg: "maximum recursion depth exceeded",
          options: [{ v: "1", m: "base" }, { v: "0", m: "base" }, { v: "RecursionError" }, { v: "None", m: "base" }],
          why: "0, -1, -2 … never equals 1, so nothing stops it: RecursionError. Working for 1 doesn't mean it works for 0.",
        },
      ],
    },
    {
      id: "redundant",
      title: "A REDUNDANT BASE CASE",
      edges: "0 · DELETE A CASE",
      brief: "Two base cases. Is the second one doing anything?",
      code: ["def fact(n):", "    if n == 0:", "        return 1", "    if n == 1:  # needed?", "        return 1", "    return n * fact(n - 1)"].join("\n"),
      items: [
        {
          call: "fact(0)",
          edge: "ZERO",
          answer: "1",
          options: [{ v: "1" }, { v: "0", m: "base" }, { v: "RecursionError", m: "base" }, { v: "None", m: "base" }],
          why: "n == 0 catches it first: 1.",
        },
        {
          kind: "same",
          call: "Delete the `if n == 1` case. What changes?",
          edge: "DELETE IT",
          answer: "Nothing breaks: same answers, one more call",
          options: [
            { v: "fact(1) now raises RecursionError", m: "base" },
            { v: "Nothing breaks: same answers, one more call" },
            { v: "fact(0) now returns 0", m: "base" },
            { v: "Every answer shrinks: fact(5) gives 24", m: "base" },
          ],
          why: "n == 0 already covers it: fact(1) becomes 1 * fact(0) = 1. The extra case only saves one call; it changes no answer.",
        },
      ],
    },
    {
      id: "tree",
      title: "NONE AND THE SINGLE NODE",
      edges: "ONE NODE · ONE CHILD · None",
      brief: "A tree's smallest inputs: a single node, a node with one child, and no tree at all.",
      code: [
        "class Node:",
        "    def __init__(self, val, left=None, right=None):",
        "        self.val = val",
        "        self.left, self.right = left, right",
        "",
        "def depth(node):",
        "    if node.left is None and node.right is None:",
        "        return 1  # BASE: a leaf … is that enough?",
        "    return 1 + max(depth(node.left), depth(node.right))",
      ].join("\n"),
      items: [
        {
          call: "depth(Node(5))",
          edge: "SINGLE NODE",
          answer: "1",
          options: [{ v: "1" }, { v: "0", m: "base" }, { v: "AttributeError", m: "base" }, { v: "2" }],
          why: "Both children are None, so the leaf base case answers: 1.",
        },
        {
          call: "depth(Node(1, Node(2)))",
          edge: "ONE CHILD",
          answer: "AttributeError",
          msg: "'NoneType' object has no attribute 'left'",
          options: [{ v: "2", m: "base" }, { v: "1", m: "base" }, { v: "AttributeError" }, { v: "RecursionError", m: "base" }],
          why: "Node(1) isn't a leaf, so it recurses into BOTH children, including the missing right one. depth(None) then reads None.left.",
        },
        {
          call: "depth(None)",
          edge: "EMPTY TREE",
          answer: "AttributeError",
          msg: "'NoneType' object has no attribute 'left'",
          options: [{ v: "0", m: "base" }, { v: "None", m: "base" }, { v: "AttributeError" }, { v: "1", m: "base" }],
          why: "The base case itself reads node.left, and None has no .left. The fix, if node is None: return 0, covers the empty tree, the one-child node and the leaf at once.",
        },
      ],
    },
  ];
  const DRILL_TOTAL = DRILL.reduce((s, r) => s + r.items.length, 0);
  const ERR_HINT = {
    RecursionError: "The recursion never reached a BASE case, or went deeper than Python allows (~1000 calls). Check that every call moves toward the base case.",
    NameError: "A name isn't defined: a typo, or the entry calls a function that doesn't exist.",
    TypeError: "Wrong kind of value somewhere. If it says unhashable 'list', note that @cache needs hashable arguments, so pass a tuple instead of a list.",
    IndexError: "An index ran off the end of a list. Check the base-case bounds.",
    KeyError: "A dictionary lookup missed.",
    ZeroDivisionError: "Division by zero.",
    UnboundLocalError: "A variable was used before it got a value in this call.",
    SyntaxError: "Python couldn't parse the code. Check colons, brackets and indentation.",
    IndentationError: "Indentation is off. Python uses 4 spaces per block.",
  };

  /* ================================================================== *
   * 01 · RECURSION X-RAY                                                *
   * ================================================================== */
  const SPEEDS = [
    { id: 0.5, label: "0.5×", ms: 950 },
    { id: 1, label: "1×", ms: 560 },
    { id: 2, label: "2×", ms: 280 },
    { id: 4, label: "4×", ms: 120 },
    { id: 9, label: "MAX", ms: 30 },
  ];
  function renderXray(root, ctx, params) {
    const X0 = RS("xray");
    const allP = PRESETS.concat([CUSTOM]);
    const want = allP.find((p) => p.id === params.preset) || allP.find((p) => p.id === SESSION.xray.preset) || PRESETS[0];
    const S = {
      preset: null,
      trace: null,
      step: 0,
      playing: false,
      timer: 0,
      speed: SPEEDS.some((s) => s.id === X0.speed) ? X0.speed : 1,
      predict: !SESSION.xray.watch, // predict-first: ON at every visit; turning it off (watch mode) lasts this session only
      leaves: !!X0.leaves,
      repeats: !!X0.repeats,
      follow: true,
      manualCam: false,
      combo: 0,
      pending: null,
      predLock: false,
      running: false,
      inspect: -1,
      cam: { k: 1, x: 0, y: 0 },
      camRaf: 0,
      preds: 0,
      predsOk: 0,
      finished: false,
      errLine: null,
      ranNaive: false,
      ranMemo: false,
      oq: null, // the output-ORDER question for print presets, asked before the run plays
      shown: null, // the options on screen for the pending return prediction ({v, m})
      unfold: X0.unfold !== false,
    };

    /* ---------- left column: presets + editor ---------- */
    const presetGrid = h("div", { class: "xr-presets" });
    const presetNote = h("p", { class: "xr-note" });
    const modChip = h("span", { class: "chip chip--amber hidden" }, "EDITED");
    const resetBtn = h("button", { class: "btn btn--dark btn--sm hidden", onclick: () => resetCode() }, "RESET");
    const gutter = h("div", { class: "xr-gutter", "aria-hidden": "true" });
    const hl = h("pre", { class: "xr-hl", "aria-hidden": "true" });
    const ta = h("textarea", { class: "xr-ta", spellcheck: "false", autocomplete: "off", autocapitalize: "off", wrap: "off", "aria-label": "Python code" });
    const editor = h("div", { class: "xr-editor" }, gutter, h("div", { class: "xr-codebox" }, hl, ta));
    const entryIn = h("input", { class: "xr-entry", spellcheck: "false", autocomplete: "off", autocapitalize: "off", "aria-label": "Entry call to trace" });
    const runBtn = h("button", { class: "btn btn--sm xr-runbtn", onclick: () => run(), title: "Run (Ctrl+Enter)" }, "RUN ▶");
    const pyLine = h("div", { class: "xr-py" });
    const outBody = h("div", { class: "xr-outbody" });
    const outCard = h("div", { class: "card card--flat xr-out hidden" }, outBody);
    const cmpCard = h("div", { class: "card card--flat xr-cmp hidden" });

    /* ---------- right column: transport + stage ---------- */
    const ibtn = (name, title, fn) =>
      h(
        "button",
        {
          class: "xr-ib",
          title,
          "aria-label": title,
          onclick: () => {
            sfx("click");
            fn();
          },
        },
        ico(name),
      );
    const bFirst = ibtn("first", "Restart (Home)", () => {
      stop();
      gotoStep(0);
    });
    const bPrev = ibtn("prev", "Step back (←)", () => {
      stop();
      back();
    });
    const bPlay = ibtn("play", "Play / pause (Space)", () => togglePlay());
    const bNext = ibtn("next", "Step forward (→)", () => {
      stop();
      forward();
    });
    const bLast = ibtn("last", "Jump to end (End)", () => {
      stop();
      toEnd();
    });
    const stepInfo = h("div", { class: "xr-stepinfo" });
    const speedSeg = h(
      "div",
      { class: "seg xr-speed", role: "group", "aria-label": "Playback speed" },
      SPEEDS.map((sp) =>
        h(
          "button",
          {
            class: sp.id === S.speed ? "on" : "",
            onclick: (e) => {
              sfx("click");
              S.speed = sp.id;
              Array.from(speedSeg.children).forEach((b) => b.classList.toggle("on", b === e.currentTarget));
              RSet("xray", (x) => (x.speed = sp.id));
            },
          },
          sp.label,
        ),
      ),
    );
    const mkToggle = (label, key, title, onChange) => {
      const b = h(
        "button",
        {
          class: "rg-tog" + (S[key] ? " on" : ""),
          title,
          "aria-pressed": S[key] ? "true" : "false",
          onclick: () => {
            sfx("select");
            S[key] = !S[key];
            b.classList.toggle("on", S[key]);
            b.setAttribute("aria-pressed", S[key] ? "true" : "false");
            RSet("xray", (x) => (x[key] = S[key]));
            onChange && onChange(S[key]);
          },
        },
        h("i"),
        label,
      );
      return b;
    };
    const tPredict = mkToggle("PREDICT", "predict", "Predict each return value before it's revealed (P) — off = watch mode", (on) => {
      SESSION.xray.watch = !on;
      if (!on) OPT.ui.toast("WATCH MODE", "amber", 2600, "Predictions off for this visit. Predicting is the part that teaches — P turns it back on.");
      if (!on && S.pending) dismissPredict();
      if (!on && S.oq && !S.oq.done) closeOrderQ(true);
      paint(0);
    });
    const tUnfold = mkToggle("UNFOLD", "unfold", "Show the substitution trace next to the tree, for pure functions (U)", () => {
      renderAside(0);
      followCurrent(false);
    });
    const tRepeats = mkToggle("SHOW REPEATS", "repeats", "Colour identical calls amber (R)", (on) => {
      svg.classList.toggle("show-rep", on);
      renderStats();
    });
    const tLeaves = mkToggle("+ BASE CASES", "leaves", "Also predict leaf calls", () => {});
    const engineChip = h("span", { class: "chip xr-engine" }, "ENGINE —");

    const world = sv("g", { class: "xr-world" });
    const defs = sv("defs", null, sv("filter", { id: "xrglow", x: "-30%", y: "-60%", width: "160%", height: "220%" }, sv("feGaussianBlur", { stdDeviation: "4" })));
    const svg = sv("svg", { class: "xr-svg", role: "img", "aria-label": "Recursion call tree" }, defs, world);
    const emptyMsg = h("div", { class: "xr-empty" }, h("div", { class: "label" }, "NO TRACE YET"), h("div", null, "Pick a preset or write a function, then press RUN."));
    const banner = h("div", { class: "xr-banner hidden" });
    const predictBox = h("div", { class: "xr-predict hidden", role: "dialog", "aria-label": "Predict the return value" });
    const pop = h("div", { class: "xr-pop hidden" });
    const followBtn = h(
      "button",
      {
        class: "xr-ib on",
        title: "Camera follows the current call",
        "aria-label": "Follow current call",
        onclick: () => {
          sfx("click");
          S.follow = !S.follow;
          followBtn.classList.toggle("on", S.follow);
          if (S.follow) followCurrent(true);
        },
      },
      ico("eye"),
    );
    const hud = h("div", { class: "xr-hud" }, ibtn("plus", "Zoom in", () => zoomBy(1.25)), ibtn("minus", "Zoom out", () => zoomBy(0.8)), ibtn("fit", "Fit the whole tree (F)", () => fitView(true)), followBtn);
    const legend = h(
      "div",
      { class: "xr-legend" },
      h("span", { class: "lg lg--cur" }, "RUNNING"),
      h("span", { class: "lg lg--stk" }, "WAITING"),
      h("span", { class: "lg lg--ret" }, "RETURNED"),
      h("span", { class: "lg lg--hit" }, "CACHE HIT"),
      h("span", { class: "lg lg--rep" }, "REPEAT"),
    );
    const hint = h("div", { class: "xr-hint" }, isCoarse() ? "DRAG TO PAN · PINCH TO ZOOM · TAP A CALL TO INSPECT" : "DRAG TO PAN · CTRL+SCROLL OR PINCH TO ZOOM · CLICK A CALL TO INSPECT");
    const stage = h("div", { class: "xr-stage" }, svg, emptyMsg, banner, hud, legend, hint, pop, predictBox);
    /* beside the tree: the live OUTPUT of print presets, or the UNFOLD (substitution) trace of pure ones */
    const asideHead = h("div", { class: "xr-ahead" });
    const asideBody = h("div", { class: "xr-abody", "aria-live": "polite" });
    const asideFoot = h("div", { class: "xr-afoot" });
    const aside = h("div", { class: "card card--flat xr-aside hidden" }, asideHead, asideBody, asideFoot);
    const viz = h("div", { class: "xr-viz" }, stage, aside);

    const stackList = h("div", { class: "xr-stack" });
    const depthChip = h("span", { class: "chip chip--cyan" }, "DEPTH 0");
    const statsBox = h("div", { class: "xr-stats" });
    const insight = h("p", { class: "xr-insight" });

    /* sub-modes: the trace (tree) or the base-case drill; the misread tally sits beside them */
    const modeBtn = (id, label, title) =>
      h(
        "button",
        {
          class: SESSION.xray.mode === id ? "on" : "",
          role: "tab",
          "aria-selected": SESSION.xray.mode === id ? "true" : "false",
          title,
          "data-mode": id,
          onclick: () => setMode(id, true),
        },
        label,
      );
    const modeSeg = h("div", { class: "seg xr-modeseg", role: "tablist", "aria-label": "X-Ray mode" }, modeBtn("trace", "TRACE", "The call tree (T)"), modeBtn("drill", "BASE-CASE DRILL", "Predict what the smallest inputs do (B)"));
    const misreadsBox = h("div", { class: "xr-misreads" });
    const drillBox = h("div", { class: "xr-drill hidden" });

    root.appendChild(labHeader("xray"));
    root.appendChild(
      h(
        "p",
        { class: "lead rg-lead" },
        "Pick a function, press RUN, and predict before you watch: what prints, and what each call sends back up. PREDICT is on by default (P switches to watch mode). Red is the call that's running, cyan calls are waiting on it (trusting it), and mint values have returned.",
      ),
    );
    root.appendChild(h("div", { class: "xr-modebar" }, modeSeg, misreadsBox));
    root.appendChild(drillBox);
    const grid = root.appendChild(
      h(
        "div",
        { class: "xr-grid" },
        h(
          "div",
          { class: "xr-side" },
          h("div", { class: "card card--flat xr-loadout" }, h("div", { class: "label label--red" }, "LOADOUT // PICK A FUNCTION"), presetGrid, presetNote),
          h(
            "div",
            { class: "card card--flat xr-codecard" },
            h("div", { class: "row xr-codehead" }, h("span", { class: "label" }, "CODE · PYTHON"), modChip, h("span", { class: "rg-grow" }), resetBtn),
            editor,
            h("div", { class: "xr-entryrow" }, h("span", { class: "xr-prompt" }, ">>>"), entryIn, runBtn),
            pyLine,
          ),
          outCard,
          cmpCard,
        ),
        h(
          "div",
          { class: "xr-main" },
          h(
            "div",
            { class: "xr-bar" },
            h("div", { class: "xr-transport" }, bFirst, bPrev, bPlay, bNext, bLast),
            stepInfo,
            speedSeg,
            h("div", { class: "xr-toggles" }, tPredict, tUnfold, tRepeats, tLeaves),
            engineChip,
          ),
          viz,
          h(
            "div",
            { class: "xr-under" },
            h("div", { class: "card card--flat xr-stackcard" }, h("div", { class: "row row--between" }, h("span", { class: "label" }, "CALL STACK · TOP = NOW"), depthChip), stackList),
            h("div", { class: "card card--flat xr-statscard" }, h("div", { class: "label" }, "X-RAY READOUT"), statsBox, insight),
          ),
        ),
      ),
    );

    /* ---------- editor ---------- */
    const normCode = (c) => c.replace(/\r/g, "").replace(/[ \t]+$/gm, "").trim();
    function syncEditor() {
      const code = ta.value;
      const lines = code.split("\n");
      hl.innerHTML = U.highlightPy(code)
        .split("\n")
        .map((l, i) => `<span class="xr-ln${S.errLine === i + 1 ? " is-err" : ""}">${l || " "}</span>`)
        .join("");
      gutter.innerHTML = lines.map((_, i) => `<span${S.errLine === i + 1 ? ' class="is-err"' : ""}>${i + 1}</span>`).join("");
      ta.style.height = Math.max(6, lines.length) * 21 + 30 + "px";
      hl.scrollLeft = ta.scrollLeft;
      const edited = S.preset && normCode(code) !== normCode(S.preset.code);
      modChip.classList.toggle("hidden", !edited);
      resetBtn.classList.toggle("hidden", !edited);
    }
    function insertText(str) {
      let ok = false;
      try {
        ok = document.execCommand("insertText", false, str);
      } catch (e) {}
      if (!ok) ta.setRangeText(str, ta.selectionStart, ta.selectionEnd, "end");
      syncEditor();
    }
    let escArmed = false;
    ctx.on(ta, "input", () => {
      S.errLine = null;
      syncEditor();
      saveEdits();
    });
    ctx.on(ta, "scroll", () => (hl.scrollLeft = ta.scrollLeft));
    ctx.on(ta, "keydown", (e) => {
      if (e.key === "Escape") {
        escArmed = true;
        return;
      }
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        run();
        return;
      }
      if (e.key === "Tab" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (escArmed) {
          escArmed = false;
          return; // let focus leave the editor
        }
        e.preventDefault();
        if (e.shiftKey) {
          const v = ta.value;
          const ls = v.lastIndexOf("\n", ta.selectionStart - 1) + 1;
          const m = /^ {1,4}/.exec(v.slice(ls));
          if (m) {
            const keep = Math.max(ls, ta.selectionStart - m[0].length);
            ta.setSelectionRange(ls, ls + m[0].length);
            insertText("");
            ta.setSelectionRange(keep, keep);
          }
        } else insertText("    ");
        return;
      }
      escArmed = false;
      if (e.key === "Enter" && !e.shiftKey && !e.altKey) {
        const v = ta.value;
        const ls = v.lastIndexOf("\n", ta.selectionStart - 1) + 1;
        const line = v.slice(ls, ta.selectionStart);
        let ind = /^ */.exec(line)[0];
        if (/:\s*(#.*)?$/.test(line)) ind += "    ";
        e.preventDefault();
        insertText("\n" + ind);
      }
    });
    ctx.on(entryIn, "keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        run();
      }
    });
    ctx.on(entryIn, "input", () => saveEdits());
    const saveCustom = U.debounce(() => {
      if (!ctx.dead && S.preset && S.preset.id === "custom") RSet("xray", (x) => (x.custom = { code: ta.value.slice(0, 20000), entry: entryIn.value.slice(0, 300) }));
    }, 700);
    function saveEdits() {
      if (!S.preset) return;
      SESSION.xray.edits[S.preset.id] = { code: ta.value, entry: entryIn.value };
      if (S.preset.id === "custom") saveCustom();
    }
    function resetCode() {
      sfx("whoosh");
      ta.value = S.preset.code;
      entryIn.value = S.preset.entry;
      S.errLine = null;
      syncEditor();
      saveEdits();
    }

    /* ---------- presets ---------- */
    [
      { id: "return", label: "RETURN PHASE · THE WORK AFTER THE CALL" },
      { id: "classic", label: "CLASSICS · MEMO · BACKTRACKING" },
    ].forEach((g) => {
      presetGrid.appendChild(h("div", { class: "xr-pgroup" + (g.id === "return" ? " xr-pgroup--ret" : "") }, g.label));
      allP
        .filter((p) => (p.group || "classic") === g.id)
        .forEach((p) => {
          presetGrid.appendChild(
            h(
              "button",
              {
                class: "xr-preset" + (p.id === "custom" ? " xr-preset--custom" : "") + (g.id === "return" ? " xr-preset--ret" : ""),
                "data-id": p.id,
                onclick: () => {
                  if (S.preset === p) return;
                  sfx("select");
                  selectPreset(p, true);
                },
                onmouseenter: () => sfx("hover"),
              },
              h("span", { class: "xr-ptag" }, p.tag),
              h("span", { class: "xr-pname" }, p.title),
            ),
          );
        });
    });
    function selectPreset(p, autorun) {
      if (S.preset) saveEdits();
      S.preset = p;
      SESSION.xray.preset = p.id;
      Array.from(presetGrid.children).forEach((b) => b.classList.toggle("on", b.getAttribute("data-id") === p.id));
      let ed = SESSION.xray.edits[p.id];
      if (!ed && p.id === "custom" && RS("xray").custom) ed = RS("xray").custom;
      ta.value = ed ? ed.code : p.code;
      entryIn.value = ed ? ed.entry : p.entry;
      presetNote.textContent = p.note;
      S.errLine = null;
      syncEditor();
      renderCmp();
      if (autorun) run();
    }

    /* ---------- python status ---------- */
    const dot = (c) => h("i", { class: "xr-dot xr-dot--" + c });
    function renderPy() {
      let kids;
      if (!HTTP_OK) {
        kids = [dot("amber"), h("span", null, "FILE MODE. Presets run on the built-in simulator. ", h("b", null, "Open via PLAY.bat for custom Python."))];
      } else if (PY.state === "ready") {
        kids = [dot("mint"), h("span", null, `PYTHON ${PY.python} READY · PYODIDE ${PYO_VERSION}`)];
      } else if (PY.state === "loading") {
        const pct = PY.stage >= 3 ? 0.97 : clamp(PY.bytes / PYO_BYTES, 0.04, 0.95);
        const what = ["", "FETCHING LOADER", "DOWNLOADING CPYTHON", "ARMING TRACER"][PY.stage] || "LOADING";
        kids = [dot("cyan pulse"), h("span", null, `LOADING PYTHON ${Math.min(3, PY.stage)}/3 · ${what}${PY.bytes ? " · " + (PY.bytes / 1e6).toFixed(1) + " / ~12 MB" : ""}`), bar(pct, "var(--cyan)", "bar--thin xr-pybar")];
      } else if (PY.state === "failed") {
        kids = [
          dot("red"),
          h("span", null, "PYTHON UNAVAILABLE (offline or the CDN is blocked). Presets still run on the simulator. "),
          h(
            "button",
            {
              class: "rg-link",
              onclick: () => {
                PY.state = "idle";
                PY.load();
              },
            },
            "RETRY",
          ),
        ];
      } else {
        kids = [dot("dim"), h("span", null, "PYTHON IDLE. "), h("button", { class: "rg-link", onclick: () => PY.load() }, "LOAD")];
      }
      pyLine.replaceChildren(...kids);
    }
    ctx.add(PY.on(renderPy));
    renderPy();

    /* ---------- output panel ---------- */
    function showOut(items) {
      if (!items || !items.length) {
        outCard.classList.add("hidden");
        outBody.replaceChildren();
        return;
      }
      outCard.classList.remove("hidden");
      outBody.replaceChildren(
        ...items.map((it) =>
          h(
            "div",
            { class: "xr-msg xr-msg--" + it.kind },
            h("div", { class: "label " + (it.kind === "err" ? "label--red" : it.kind === "warn" ? "label--amber" : "label--cyan") }, it.title),
            it.msg ? h("div", { class: "xr-msgtxt" }, it.msg) : null,
            it.pre ? h("pre", { class: "xr-stdout" }, it.pre) : null,
            it.btn || null,
          ),
        ),
      );
    }

    /* ---------- run ---------- */
    async function run() {
      if (S.running) return;
      stop();
      dismissPredict(true);
      closePop();
      const code = ta.value;
      const entry = entryIn.value.trim();
      const p = S.preset;
      const pristine = p.id !== "custom" && normCode(code) === normCode(p.code);
      S.errLine = null;
      syncEditor();
      showOut(null);
      if (!entry) {
        showOut([{ kind: "err", title: "NO ENTRY CALL", msg: "Type the call to trace, for example " + p.entry }]);
        return;
      }
      let raw = null;
      let engine = "sim";
      if (pristine && PY.state !== "ready") {
        const r = runSim(p, entry);
        if (!r.simError) raw = r;
        else if (!HTTP_OK || PY.state === "failed") {
          showOut([{ kind: "err", title: "SIMULATOR LIMIT", msg: r.simError + (HTTP_OK ? " Python couldn't load, so only simulator-sized inputs work right now." : " Open the site via PLAY.bat to run real Python.") }]);
          return;
        }
      }
      if (!raw) {
        if (!HTTP_OK) {
          showOut([{ kind: "err", title: "CUSTOM CODE NEEDS PYTHON", msg: "This page was opened as a file, and the Python runtime can't load from a file. Open the site via PLAY.bat to run your own code. The presets still work here on the built-in simulator." }]);
          return;
        }
        if (PY.state === "failed") {
          showOut([
            {
              kind: "err",
              title: "PYTHON UNAVAILABLE",
              msg: "Couldn't reach cdn.jsdelivr.net to load Python (offline or blocked). Unedited presets still run on the built-in simulator.",
              btn: h(
                "button",
                {
                  class: "btn btn--sm btn--dark mt-s",
                  onclick: () => {
                    PY.state = "idle";
                    PY.load();
                    run();
                  },
                },
                "RETRY PYTHON",
              ),
            },
          ]);
          return;
        }
        engine = "python";
        S.running = true;
        runBtn.disabled = true;
        runBtn.textContent = PY.state === "ready" ? "RUNNING…" : "LOADING PY…";
        if (PY.state !== "ready") showOut([{ kind: "info", title: "WAITING FOR PYTHON", msg: "The first load downloads about 12 MB, then it's cached by the browser." }]);
        try {
          const ok = await PY.load();
          if (ctx.dead) return;
          if (!ok || PY.state !== "ready") throw { kind: "failed" };
          runBtn.textContent = "RUNNING…";
          raw = await PY.run(code, entry, { maxNodes: XR.MAX_NODES, maxSteps: XR.MAX_STEPS });
        } catch (err) {
          if (ctx.dead) return;
          runFailed(err || {});
          return;
        } finally {
          if (!ctx.dead) {
            S.running = false;
            runBtn.disabled = false;
            runBtn.textContent = "RUN ▶";
          }
        }
        if (ctx.dead) return;
      }
      const T = buildTrace(raw, engine);
      T.pristine = pristine;
      T.entry = entry;
      try {
        T.args = parseEntry(entry).args;
      } catch (e) {
        T.args = null;
      }
      report(T, p, pristine);
      loadTrace(T);
    }
    function runFailed(err) {
      if (err.kind === "timeout") {
        showOut([{ kind: "err", title: "TIMEOUT · RUN KILLED", msg: `Your code ran for more than ${RUN_TIMEOUT / 1000} s without finishing, probably an infinite loop. Python is restarting in the background.` }]);
        PY.load();
      } else if (err.kind === "failed") {
        showOut([{ kind: "err", title: "PYTHON UNAVAILABLE", msg: "Python couldn't load (offline or the CDN is blocked). Unedited presets still run on the built-in simulator." }]);
      } else {
        showOut([{ kind: "err", title: "PYTHON CRASHED", msg: (err.msg || "unknown error") + ". The runtime is restarting; try again in a moment." }]);
        PY.load();
      }
    }
    function report(T, p, pristine) {
      const items = [];
      const e = T.error;
      if (e) {
        if (e.line && e.where === "code") S.errLine = e.line;
        syncEditor();
        const where = e.where === "entry" ? " · in the entry call" : e.line ? ` · line ${e.line}${e.func && e.func !== "<module>" ? " in " + e.func + "()" : ""}` : "";
        items.push({ kind: "err", title: `${e.type}${where}`, msg: (e.msg ? e.msg + ". " : "") + (ERR_HINT[e.type] || "") });
        if (e.type === "RecursionError") award("range_overflow", "STACK SMASHER", "You blew the call stack. Every recursion needs a BASE case it actually reaches.");
      }
      if (T.aborted) items.push({ kind: "err", title: "STOPPED · STEP LIMIT", msg: `Halted after ${fmt(XR.MAX_STEPS)} traced steps. Infinite loop, or an input that's simply too big. The calls made before the stop are shown.` });
      if (T.truncated) items.push({ kind: "warn", title: "TRACE TRUNCATED", msg: `Showing the first ${XR.MAX_NODES} of ${fmt(T.calls + T.hits)} calls. Grey "+N more" tags mark calls that weren't drawn. That blow-up is the lesson: shrink the input to see the whole tree.` });
      // the OUTPUT panel beside the tree prints each line live (and must not give away the order question), so the
      // full stdout only shows here when the run printed more than the panel records, or nothing was drawn
      const allLive = T.prints.length && T.nodes.length && T.prints.length === T.stdout.replace(/\n$/, "").split("\n").length;
      if (T.stdout && !allLive) items.push({ kind: "info", title: "PRINTED OUTPUT", pre: T.stdout });
      if (!T.nodes.length && !e && !T.aborted) items.push({ kind: "warn", title: "NO CALLS RECORDED", msg: "None of your functions were called. Does the entry call a function defined in the code above?" });
      showOut(items);
      engineChip.textContent = T.engine === "python" ? "ENGINE · CPYTHON " + (T.py || "") : "ENGINE · SIMULATOR";
      engineChip.className = "chip xr-engine " + (T.engine === "python" ? "chip--mint" : "chip--cyan");
      const pid = p.id;
      RSet("xray", (x) => {
        x.runs++;
        if (T.engine === "python") x.python++;
        x.seen[pid] = (x.seen[pid] || 0) + 1;
      });
      if (pristine && pid === "fib") S.ranNaive = true;
      if (pristine && pid === "fibmemo") S.ranMemo = true;
      const seen = RS("xray").seen;
      if (seen.fib && seen.fibmemo) award("range_memo", "CACHE HIT", "Traced fib with and without @cache: same answer, far fewer calls.");
      if (pid === "custom" && T.engine === "python" && T.nodes.length >= 3 && !e) award("range_custom", "OWN CODE", "X-rayed a recursive function you wrote yourself.");
    }

    /* ---------- trace → svg ---------- */
    function loadTrace(T) {
      S.trace = T;
      S.step = 0;
      S.pending = null;
      S.shown = null;
      S.inspect = -1;
      S.finished = false;
      S.preds = 0;
      S.predsOk = 0;
      S.oq = null;
      closePredictBox();
      while (world.firstChild) world.removeChild(world.firstChild);
      closePop();
      banner.classList.add("hidden");
      emptyMsg.classList.toggle("hidden", !!T.nodes.length);
      T.uf = T.nodes.length ? unfoldTrace(T, S.preset) : null;
      renderAside(0); // before the camera: the side panel changes the stage's width
      if (!T.nodes.length) {
        emptyMsg.replaceChildren(h("div", { class: "label" }, "NO CALLS RECORDED"), h("div", null, T.error ? T.error.type + ": " + (T.error.msg || "") : "Nothing to draw."));
        renderStats();
        renderStack(null, null, false);
        updateTransport();
        return;
      }
      layoutTrace(T);
      const eg = sv("g", { class: "xr-edges" });
      const ng = sv("g", { class: "xr-nodes" });
      T.nodes.forEach((n) => {
        n._c = n._e = null;
        if (n.pid >= 0) {
          const pn = T.nodes[n.pid];
          const y0 = pn.y + XR.NH / 2;
          const y1 = n.y - XR.NH / 2;
          const ym = Math.round((y0 + y1) / 2);
          n.edge = sv("path", { class: "xe", d: `M${pn.x.toFixed(1)},${y0} V${ym} H${n.x.toFixed(1)} V${y1}`, pathLength: 1 });
          eg.appendChild(n.edge);
        } else n.edge = null;
        n.el = nodeEl(n);
        ng.appendChild(n.el);
      });
      world.appendChild(eg);
      world.appendChild(ng);
      svg.classList.toggle("show-rep", S.repeats);
      S.manualCam = false;
      S.follow = true;
      followBtn.classList.add("on");
      initialCamera();
      paint(0);
      renderStats();
      updateTransport();
      // print presets: predict the output ORDER first (skipped once you've called this exact run right this visit)
      const q = buildOrderQ(T);
      if (q && !SESSION.xray.orderDone[q.key]) S.oq = q;
      ctx.clear(S.timer);
      S.timer = ctx.timeout(() => (S.oq ? openOrderQ() : play()), S.oq ? 240 : 380); // on S.timer so any transport action (stop) cancels it
    }
    function viewSize() {
      const r = stage.getBoundingClientRect();
      return { W: Math.max(240, r.width), H: Math.max(240, r.height) };
    }
    function fitCam() {
      const B = S.trace.bounds;
      const { W, H } = viewSize();
      const bw = B.x1 - B.x0 + 48;
      const bh = B.y1 - B.y0 + 110;
      const k = clamp(Math.min(W / bw, H / bh), 0.04, 1.3);
      const ch = (B.y1 - B.y0) * k;
      return { k, x: W / 2 - ((B.x0 + B.x1) / 2) * k, y: Math.max(44, (H - ch) / 2) - B.y0 * k };
    }
    function initialCamera() {
      const f = fitCam();
      if (f.k >= 0.55) setCam(f, false);
      else {
        const r = S.trace.roots[0];
        const { W } = viewSize();
        setCam({ k: 0.9, x: W / 2 - r.x * 0.9, y: 62 - r.y * 0.9 }, false);
      }
    }
    function fitView(anim) {
      if (!S.trace || !S.trace.nodes.length) return;
      S.follow = false;
      followBtn.classList.remove("on");
      S.manualCam = true;
      setCam(fitCam(), anim);
    }
    function applyCam() {
      const c = S.cam;
      world.setAttribute("transform", `translate(${c.x.toFixed(1)},${c.y.toFixed(1)}) scale(${c.k.toFixed(4)})`);
      svg.classList.toggle("is-lod", c.k < 0.42);
    }
    function setCam(c, anim) {
      ctx.unraf(S.camRaf);
      if (!anim) {
        S.cam = { k: c.k, x: c.x, y: c.y };
        applyCam();
        return;
      }
      const from = { k: S.cam.k, x: S.cam.x, y: S.cam.y };
      const t0 = performance.now();
      const stepF = (now) => {
        const p = clamp((now - t0) / 320, 0, 1);
        const e = 1 - Math.pow(1 - p, 3);
        S.cam = { k: U.lerp(from.k, c.k, e), x: U.lerp(from.x, c.x, e), y: U.lerp(from.y, c.y, e) };
        applyCam();
        if (p < 1) S.camRaf = ctx.raf(stepF);
      };
      S.camRaf = ctx.raf(stepF);
    }
    function ensureVisible(n, force) {
      if (!n || (!S.follow && !force)) return;
      const { W, H } = viewSize();
      const k = S.cam.k;
      const sx = n.x * k + S.cam.x;
      const sy = n.y * k + S.cam.y;
      const mx = Math.min(130, W * 0.2);
      const my = Math.min(100, H * 0.22);
      const bottomPad = S.pending ? 190 : 60;
      if (force || sx < mx || sx > W - mx || sy < my || sy > H - bottomPad) setCam({ k, x: W / 2 - n.x * k, y: (S.pending ? H * 0.3 : H * 0.42) - n.y * k }, true);
    }
    function zoomBy(f, cx, cy) {
      if (!S.trace) return;
      const { W, H } = viewSize();
      if (cx === undefined) cx = W / 2;
      if (cy === undefined) cy = H / 2;
      const k = clamp(S.cam.k * f, 0.04, 2.6);
      const wx = (cx - S.cam.x) / S.cam.k;
      const wy = (cy - S.cam.y) / S.cam.k;
      ctx.unraf(S.camRaf);
      S.cam = { k, x: cx - wx * k, y: cy - wy * k };
      S.manualCam = true;
      applyCam();
    }
    const manualPan = () => {
      S.manualCam = true;
      if (S.follow) {
        S.follow = false;
        followBtn.classList.remove("on");
      }
    };
    /* pan / pinch / inspect */
    const ptrs = new Map();
    let drag = null;
    ctx.on(svg, "pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      try {
        svg.setPointerCapture(e.pointerId);
      } catch (_) {}
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const ne = e.target.closest ? e.target.closest(".xn") : null;
      drag = { x: e.clientX, y: e.clientY, cam: { k: S.cam.k, x: S.cam.x, y: S.cam.y }, moved: false, node: ne ? +ne.getAttribute("data-id") : -1, pinch: null };
      if (ptrs.size === 2) {
        const [a, b] = Array.from(ptrs.values());
        drag.moved = true;
        drag.pinch = { d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), cam: { k: S.cam.k, x: S.cam.x, y: S.cam.y }, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      }
    });
    ctx.on(svg, "pointermove", (e) => {
      if (!drag || !ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size >= 2 && drag.pinch) {
        const [a, b] = Array.from(ptrs.values());
        const P = drag.pinch;
        const r = svg.getBoundingClientRect();
        const cx = P.cx - r.left;
        const cy = P.cy - r.top;
        const k = clamp((P.cam.k * Math.hypot(a.x - b.x, a.y - b.y)) / P.d, 0.04, 2.6);
        const wx = (cx - P.cam.x) / P.cam.k;
        const wy = (cy - P.cam.y) / P.cam.k;
        S.cam = { k, x: cx - wx * k, y: cy - wy * k };
        applyCam();
        manualPan();
        return;
      }
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (!drag.moved) {
        drag.moved = true;
        manualPan();
        svg.classList.add("is-panning");
        ctx.unraf(S.camRaf);
      }
      S.cam = { k: drag.cam.k, x: drag.cam.x + dx, y: drag.cam.y + dy };
      applyCam();
    });
    const endPtr = (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size) {
        const a = Array.from(ptrs.values())[0];
        drag = { x: a.x, y: a.y, cam: { k: S.cam.k, x: S.cam.x, y: S.cam.y }, moved: true, node: -1, pinch: null };
        return;
      }
      svg.classList.remove("is-panning");
      if (drag && !drag.moved && e.type === "pointerup") {
        if (drag.node >= 0) inspectNode(drag.node);
        else closePop();
      }
      drag = null;
    };
    ctx.on(svg, "pointerup", endPtr);
    ctx.on(svg, "pointercancel", endPtr);
    ctx.on(
      svg,
      "wheel",
      (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const r = svg.getBoundingClientRect();
        zoomBy(Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top);
      },
      { passive: false },
    );
    if (window.ResizeObserver) {
      let lastW = 0;
      const ro = new ResizeObserver(() => {
        const w = stage.getBoundingClientRect().width;
        if (Math.abs(w - lastW) < 2) return;
        lastW = w;
        if (S.trace && S.trace.nodes.length && !S.manualCam && fitCam().k >= 0.55) setCam(fitCam(), false);
      });
      ro.observe(stage);
      ctx.add(() => ro.disconnect());
    }

    /* ---------- painting one step ---------- */
    function focusNodes() {
      const T = S.trace;
      const ev = S.step > 0 ? T.events[S.step - 1] : null;
      let cur = null;
      let popN = null;
      let crash = false;
      if (ev) {
        if (ev.k === 0) cur = T.nodes[ev.id];
        else if (ev.k === 3) crash = true;
        else if (ev.k === 4) cur = ev.id >= 0 ? T.nodes[ev.id] : null; // a print: the frame that printed is running
        else {
          popN = T.nodes[ev.id];
          cur = popN.pid >= 0 ? T.nodes[popN.pid] : null;
        }
      }
      return { ev, cur, popN, crash };
    }
    function paint(dir) {
      const T = S.trace;
      updateTransport();
      if (!T || !T.nodes.length) return;
      const s = S.step;
      const { ev, cur, popN, crash } = focusNodes();
      const onStack = new Set();
      for (let p = cur; p; p = p.pid >= 0 ? T.nodes[p.pid] : null) onStack.add(p.id);
      const askId = S.pending ? S.pending.id : -1;
      const sayId = ev && ev.k === 4 ? ev.id : -1;
      for (const n of T.nodes) {
        const vis = n.tc < s;
        const ret = n.tr < s;
        const good = n.st === "ok" || n.st === "hit";
        let c = n.cls0;
        if (vis) c += " is-vis";
        if (ret) c += good ? " is-ret" : " is-crash";
        if (n.id === sayId) c += " is-say";
        if (n === cur) c += " is-cur";
        else if (onStack.has(n.id) && !ret) c += " is-stk";
        if (n === popN) c += " is-pop";
        if (n.id === askId) c += " is-ask";
        if (n.id === S.inspect) c += " is-sel";
        if (c !== n._c) {
          n.el.setAttribute("class", c);
          n._c = c;
        }
        if (n.edge) {
          let e = "xe";
          if (vis) e += " is-vis";
          if (onStack.has(n.id) && !ret) e += " is-stk";
          else if (ret) e += good ? " is-ret" : " is-crash";
          if (e !== n._e) {
            n.edge.setAttribute("class", e);
            n._e = e;
          }
        }
      }
      if (dir > 0 && popN && popN.edge && (popN.st === "ok" || popN.st === "hit")) {
        restartAnim(popN.edge, "is-flash");
        n_e_reset(popN);
      }
      renderStack(cur, popN, crash);
      renderStats();
      renderAside(dir);
      if (dir > 0 && ev) {
        const fast = S.playing && S.speed >= 9;
        if (ev.k === 0 && !fast) sfx("tick");
        else if (ev.k === 2 && !fast) sfx("defuse");
        else if (ev.k === 4 && !fast) sfx("select");
        else if (ev.k === 3) sfx("boom");
      }
      if (crash) {
        banner.className = "xr-banner xr-banner--bad";
        banner.replaceChildren(h("div", { class: "label label--red" }, T.aborted ? "STOPPED" : "CRASH"), h("div", { class: "xr-bannerv" }, T.aborted ? "STEP LIMIT HIT" : (T.error && T.error.type) || "ERROR"));
      } else if (s >= T.events.length) {
        banner.className = "xr-banner";
        if (T.result === "None" && T.prints.length) banner.replaceChildren(h("div", { class: "label label--mint" }, "OUTPUT · RETURNS None"), h("div", { class: "xr-bannerv" }, `${fmt(T.prints.length)} LINE${T.prints.length > 1 ? "S" : ""} PRINTED`));
        else banner.replaceChildren(h("div", { class: "label label--mint" }, "RESULT"), h("div", { class: "xr-bannerv" }, clip(T.result == null ? "—" : T.result, 30)));
      } else banner.className = "xr-banner hidden";
      if (crash) {
        const open = T.nodes.filter((n) => n.st === "open");
        if (open.length) ensureVisible(open[open.length - 1], true); // fly to the crash site
      } else if (S.follow) ensureVisible(S.pending || cur || popN);
    }
    function n_e_reset(n) {
      n._e = null; // next paint rewrites the class (drops the flash)
    }
    function followCurrent(force) {
      if (!S.trace || !S.trace.nodes.length) return;
      const { cur, popN } = focusNodes();
      const n = S.pending || cur || popN || S.trace.roots[0];
      ensureVisible(n, force);
    }
    function renderStack(cur, popN, crash) {
      const T = S.trace;
      if (!T || !T.nodes.length) {
        stackList.replaceChildren(h("div", { class: "xr-frame xr-frame--empty" }, "Empty. Nothing is running."));
        depthChip.textContent = "DEPTH 0";
        return;
      }
      const frames = [];
      for (let p = cur; p; p = p.pid >= 0 ? T.nodes[p.pid] : null) frames.push(p);
      let rows = [];
      const etype = T.aborted ? "STOPPED" : (T.error && T.error.type) || "ERROR";
      if (crash) {
        const open = T.nodes.filter((n) => n.st === "open").reverse();
        rows = open.map((n) => frameRow(n, "crash", etype));
        depthChip.textContent = "DEPTH " + open.length;
      } else {
        if (popN) rows.push(frameRow(popN, popN.st === "hit" ? "hit" : popN.st === "ok" ? "ret" : "raise", etype));
        frames.forEach((n, i) => rows.push(frameRow(n, i === 0 ? "run" : "wait", etype)));
        depthChip.textContent = "DEPTH " + frames.length;
      }
      if (!rows.length) rows.push(h("div", { class: "xr-frame xr-frame--empty" }, S.step ? "Empty. Every call has returned." : "Empty. Press ▶ to start."));
      if (rows.length > 14) rows = rows.slice(0, 7).concat([h("div", { class: "xr-frame xr-frame--more" }, `… ${rows.length - 13} more frames …`)], rows.slice(-6));
      stackList.replaceChildren(...rows);
    }
    function frameRow(n, kind, etype) {
      const st = {
        run: "RUNNING",
        wait: "WAITING",
        ret: n.ret === "None" ? "RETURNED" : "RETURNED " + clip(n.ret, 14),
        hit: "CACHE HIT " + clip(n.ret, 12),
        raise: "RAISED ✕",
        crash: "✕ " + etype,
      }[kind];
      return h(
        "button",
        { class: "xr-frame xr-frame--" + kind, onclick: () => inspectNode(n.id) },
        h("span", { class: "xr-fd" }, n.depth),
        h("span", { class: "xr-fl" }, n.short),
        h("span", { class: "xr-fs" }, st),
      );
    }
    const statEl = (v, l, cls) => h("div", { class: "stat xr-stat " + (cls || "") }, h("div", { class: "stat-v" }, v), h("div", { class: "stat-l" }, l));
    function renderStats() {
      const T = S.trace;
      if (!T) {
        statsBox.replaceChildren();
        insight.textContent = "";
        return;
      }
      const s = S.step;
      const done = s >= T.events.length;
      const repeats = T.exec - T.distinctExec;
      const items = [
        statEl(done ? fmt(T.callsUpTo[s]) : `${fmt(T.callsUpTo[s])}/${fmt(T.exec)}`, T.truncated ? `CALLS (OF ${fmt(T.calls)})` : "CALLS"),
        statEl(fmt(T.maxDepth), "MAX DEPTH"),
        statEl(fmt(T.distinct), "DISTINCT SUBPROBLEMS"),
        statEl(fmt(repeats), "REPEATED CALLS", repeats ? "amber" : ""),
      ];
      if (T.hits) items.push(statEl(fmt(T.hitsUpTo[s]), "CACHE HITS", "amber"));
      items.push(statEl(done ? clip(T.result == null ? "✕" : T.result, 12) : "?", "RESULT", done && T.result != null ? "mint" : ""));
      statsBox.replaceChildren(...items);
      let msg = "";
      const P = S.preset;
      const own = P && P.insight && T.pristine && !T.error && !T.aborted;
      if (!T.nodes.length) msg = "";
      else if (own) msg = done ? P.insight : P.insightRun || "Watch the return trip: the interesting work happens after each call comes back.";
      else if (repeats > 0)
        msg = `${fmt(repeats)} of ${fmt(T.exec)} calls (${Math.round((100 * repeats) / T.exec)}%) re-solved a subproblem that was already solved. That's overlapping subproblems, and a cache (E2) would kill every one.${S.repeats ? "" : " Turn on SHOW REPEATS to see them."}`;
      else if (T.hits) msg = `The cache answered ${fmt(T.hits)} call${T.hits > 1 ? "s" : ""} instantly. Each distinct subproblem ran exactly once: ${fmt(T.distinctExec)} real calls instead of a full tree.`;
      else if (T.nodes.every((n) => n.kids.length <= 1)) msg = `One recursive call per level, so this is a spine, not a tree. The work is O(depth) = ${fmt(T.maxDepth)} calls.`;
      else msg = "Every call is a different state, so nothing overlaps. Caching wouldn't help; this is backtracking's search tree. Pruning is how you speed it up.";
      insight.textContent = msg;
    }
    function updateTransport() {
      const T = S.trace;
      const n = T ? T.events.length : 0;
      stepInfo.replaceChildren(h("span", { class: "label" }, "STEP"), h("b", null, fmt(S.step)), h("span", { class: "muted" }, "/" + fmt(n)));
      bPlay.replaceChildren(ico(S.playing ? "pause" : "play"));
      bPlay.classList.toggle("on", S.playing);
      const has = !!(T && n);
      [bFirst, bPrev].forEach((b) => (b.disabled = !has || S.step === 0));
      [bNext, bLast].forEach((b) => (b.disabled = !has || S.step >= n));
      bPlay.disabled = !has;
    }

    /* ---------- side panel: live OUTPUT (print presets) · UNFOLD (pure presets) ---------- */
    const PHASE = { down: ["↓", "printed before its call returned"], base: ["●", "printed in a base case"], up: ["↑", "printed after a call returned"], top: ["·", "printed outside the recursion"] };
    function asideMode(T) {
      if (!T || !T.nodes.length) return "";
      if (T.prints.length) return "out";
      if (T.uf && S.unfold) return "uf";
      return "";
    }
    function renderAside(dir) {
      const T = S.trace;
      const mode = asideMode(T);
      viz.classList.toggle("has-aside", !!mode);
      aside.classList.toggle("hidden", !mode);
      aside.setAttribute("data-mode", mode);
      tUnfold.disabled = !(T && T.uf);
      tUnfold.title = T && T.uf ? "Show the substitution trace next to the tree (U)" : "UNFOLD works for pure functions: pick SUM, TREE DEPTH, FIB, CLIMBING STAIRS or FAST POWER";
      if (mode === "out") renderOutput(T, dir);
      else if (mode === "uf") renderUnfold(T, dir);
    }
    function renderOutput(T, dir) {
      const s = S.step;
      const last = s > 0 ? T.events[s - 1] : null;
      const shown = T.prints.filter((e) => e.i < s);
      const lines = T.stdout ? T.stdout.replace(/\n$/, "").split("\n").length : 0;
      asideHead.replaceChildren(h("span", { class: "label label--cyan" }, "OUTPUT · LIVE"), h("span", { class: "xr-acount" }, `${fmt(shown.length)} / ${fmt(T.prints.length)}${lines > T.prints.length ? "+" : ""} LINES`));
      const rows = shown.map((e) => {
        const f = e.id >= 0 ? T.nodes[e.id] : null;
        const ph = PHASE[e.phase] || PHASE.top;
        return h(
          "div",
          { class: "xr-oline xr-oline--" + e.phase + (e === last ? " is-cur" : "") + (e === last && dir > 0 ? " is-new" : "") },
          h("span", { class: "xr-ophase", title: ph[1], "aria-label": ph[1] }, ph[0]),
          h("code", { class: "xr-otext" }, e.text === "" ? " " : e.text),
          f ? h("span", { class: "xr-ofrom" }, f.short) : null,
        );
      });
      if (!rows.length) rows.push(h("div", { class: "xr-oempty" }, S.oq && !S.oq.done ? "Call the order first. The lines appear here as they print." : "Press ▶. Each line appears here the moment it prints."));
      const q = S.oq;
      if (q && q.answered && s >= T.events.length) {
        const pick = q.opts[q.pick];
        rows.push(
          pick.ok
            ? h("div", { class: "xr-overdict is-ok" }, "✓ EXACTLY THE ORDER YOU CALLED")
            : h("div", { class: "xr-overdict" }, h("span", { class: "label label--red" }, "YOU CALLED" + (pick.m ? " · " + MODELS[pick.m].short : "")), h("code", null, pick.lines.join("  ›  "))),
        );
      }
      asideBody.replaceChildren(...rows);
      asideBody.scrollTop = asideBody.scrollHeight;
      asideFoot.replaceChildren(h("span", { class: "xr-key xr-key--down" }, "↓ BEFORE ITS CALL RETURNED"), h("span", { class: "xr-key xr-key--up" }, "↑ AFTER A CALL RETURNED"), h("span", { class: "xr-key xr-key--base" }, "● BASE CASE"));
    }

    function renderUnfold(T, dir) {
      const F = T.uf;
      const s = S.step;
      const li = F.at[s];
      const done = s >= T.events.length;
      asideHead.replaceChildren(h("span", { class: "label label--mint" }, "UNFOLD · SUBSTITUTION"), h("span", { class: "xr-acount" }, `LINE ${fmt(li + 1)} / ${fmt(F.lines.length)}`));
      const cur = S.pending ? F.render(s, S.pending.id).h : F.html[s]; // the frame being predicted is boxed in amber
      const rows = F.lines.slice(0, li + 1).map((l, i) => {
        const isCur = i === li;
        return h(
          "div",
          { class: "xr-ufline" + (isCur ? " is-cur" : "") + (isCur && dir > 0 && l.s === s ? " is-new" : "") + (isCur && done ? " is-final" : "") },
          h("span", { class: "xr-ufeq", "aria-hidden": "true" }, i ? "=" : ""),
          h("code", { class: "xr-uftext", html: isCur ? cur : l.html }),
        );
      });
      asideBody.replaceChildren(...rows);
      asideBody.scrollTop = asideBody.scrollHeight;
      asideFoot.replaceChildren(
        h("span", { class: "xr-ufnote" }, "Every line has the same value. A call expands into its body ", h("b", { class: "uf-new" }, "red"), ", then a returned value replaces its call ", h("b", { class: "uf-val" }, "mint"), ", innermost first. Each open bracket is a call still waiting."),
      );
    }

    /* ---------- the ORDER question (print presets, before the run plays) ---------- */
    function buildOrderQ(T) {
      const P = S.preset;
      if (!S.predict || !P || !P.order || !T.pristine || !T.prints.length || T.error || T.aborted || T.truncated) return null;
      const truth = printLines(T);
      if (truth.length > 12) return null;
      let models = [];
      try {
        models = P.orderModels(T, T.args) || [];
      } catch (e) {
        models = [];
      }
      const opts = orderOptions(truth, models);
      return opts ? { opts: U.shuffle(opts), key: P.id + "|" + T.entry.replace(/\s+/g, ""), answered: false, done: false, pick: -1 } : null;
    }
    function openOrderQ() {
      const q = S.oq;
      if (!q || q.done || !S.trace) return;
      stop();
      if (predictBox.classList.contains("xr-predict--order") && !predictBox.classList.contains("hidden")) return;
      const T = S.trace;
      predictBox.className = "xr-predict xr-predict--order";
      predictBox.setAttribute("aria-label", "Predict the output order");
      predictBox.replaceChildren(
        h("div", { class: "xr-ptop" }, h("span", { class: "label label--amber" }, "PREDICT · OUTPUT ORDER"), h("div", { class: "xr-pq" }, h("code", null, T.entry), h("span", null, " prints, in order …"))),
        h("div", { class: "xr-ph" }, "Read the code first: which lines run on the way down, and which wait for the way back up?"),
        h(
          "div",
          { class: "xr-oopts" },
          q.opts.map((o, i) =>
            h(
              "button",
              { class: "xr-oopt", onclick: () => answerOrder(i) },
              h("span", { class: "key" }, String(i + 1)),
              h(
                "span",
                { class: "xr-oseq" },
                o.lines.map((l, j) => [j ? h("i", { class: "xr-osep", "aria-hidden": "true" }, "›") : null, h("span", { class: "xr-otok" }, l)]),
              ),
            ),
          ),
        ),
        h("div", { class: "xr-ofoot" }, h("button", { class: "btn btn--ghost btn--sm", onclick: () => skipOrder(), title: "Watch without predicting (Esc)" }, "SKIP · JUST WATCH")),
      );
      predictBox.classList.remove("hidden");
      predictBox.scrollTop = 0;
      restartAnim(predictBox, "is-in");
      sfx("select");
      renderAside(0);
    }
    function answerOrder(i) {
      const q = S.oq;
      if (!q || q.done || q.answered || !q.opts[i]) return;
      const o = q.opts[i];
      const ok = o.ok;
      q.answered = true;
      q.pick = i;
      S.preds++;
      if (ok) S.predsOk++;
      RSet("xray", (x) => {
        x.orderTotal++;
        x.predTotal++;
        if (ok) {
          x.orderOk++;
          x.predOk++;
        }
      });
      const diag = noteMisread(ok ? null : o.m, ok);
      if (ok) {
        SESSION.xray.orderDone[q.key] = true;
        sfx("correct");
        gainXP(6, "range: output order", predictBox);
        award("range_unwind", "UNWOUND", "Called the print order of a recursion's return trip before it ran.");
      } else sfx("wrong");
      Array.from(predictBox.querySelectorAll(".xr-oopt")).forEach((b, j) => {
        const oj = q.opts[j];
        b.disabled = true;
        b.classList.add(oj.ok ? "is-ok" : j === i ? "is-bad" : "is-off");
        if (!oj.ok && oj.m) b.appendChild(h("span", { class: "xr-otag" }, MODELS[oj.m].short));
      });
      const cont = h("button", { class: "btn btn--sm", onclick: () => closeOrderQ(true) }, "WATCH IT RUN ↵");
      const fb = h(
        "div",
        { class: "xr-pfb xr-pfb--" + (ok ? "good" : "bad") },
        h("div", { class: "label " + (ok ? "label--mint" : "label--red") }, ok ? "CORRECT · +6 XP" : "NOT QUITE · the mint option is the real order"),
        ok ? h("div", { class: "xr-ph" }, S.preset.orderWhy || "") : misreadNote(o.m, diag.pattern),
        h("div", { class: "xr-prow" }, cont),
      );
      const foot = predictBox.querySelector(".xr-ofoot");
      if (foot) foot.replaceWith(fb);
      else predictBox.appendChild(fb);
      restartAnim(predictBox, ok ? "is-good" : "is-shake");
      predictBox.scrollTop = predictBox.scrollHeight;
      if (!isCoarse()) setTimeout(() => !ctx.dead && cont.focus({ preventScroll: true }), 30);
    }
    function skipOrder() {
      if (!S.oq || S.oq.done) return;
      sfx("whoosh");
      S.oq.skipped = true;
      closeOrderQ(true);
    }
    function closeOrderQ(andPlay) {
      if (!S.oq || S.oq.done) return;
      S.oq.done = true;
      closePredictBox();
      renderAside(0);
      if (andPlay) play();
    }

    /* ---------- misreads: which mental model each wrong pick points to (persisted in state.range.xray) ---------- */
    function noteMisread(m, ok) {
      RSet("xray", (x) => {
        x.recent = (Array.isArray(x.recent) ? x.recent : []).concat([ok ? "ok" : m || "x"]).slice(-8);
        if (!ok && m) x.models[m] = (x.models[m] || 0) + 1;
      });
      // a pattern = the same model behind 2 of your last 5 answers
      const pattern = !ok && !!m && RS("xray").recent.slice(-5).filter((v) => v === m).length >= 2;
      renderMisreads(!ok && m ? m : null);
      return { pattern };
    }
    function misreadNote(m, pattern) {
      const M = m && MODELS[m];
      if (!M) return h("div", { class: "xr-ph" }, "Go one frame at a time: what did its call send back, and what does this frame do with it?");
      return h(
        "div",
        { class: "xr-mnote" + (pattern ? " is-pattern" : "") },
        h("div", { class: "label " + (pattern ? "label--amber" : "label--cyan") }, (pattern ? "PATTERN · " : "THAT PICK · ") + M.name),
        h("div", { class: "xr-msay" }, pattern ? M.say : M.what),
        pattern ? h("div", { class: "xr-mfix" }, M.fix) : null,
      );
    }
    function renderMisreads(flash) {
      const ms = RS("xray").models || {};
      const total = MODEL_IDS.reduce((s, id) => s + (ms[id] || 0), 0);
      const top = MODEL_IDS.reduce((b, id) => ((ms[id] || 0) > (ms[b] || 0) ? id : b), MODEL_IDS[0]);
      const kids = [h("span", { class: "label xr-mrlbl" }, "MISREADS")];
      if (!total) kids.push(h("span", { class: "xr-mrnone" }, "NONE YET · each wrong pick is matched to the mental model behind it"));
      else
        MODEL_IDS.forEach((id) => {
          const c = ms[id] || 0;
          const b = h(
            "button",
            { class: "xr-mr" + (c ? " has" : "") + (id === top && c >= 2 ? " is-top" : ""), title: MODELS[id].name + ": what it is, and the fix", onclick: () => showModel(id) },
            h("span", null, MODELS[id].short),
            h("b", null, String(c)),
          );
          if (id === flash) restartAnim(b, "is-flash");
          kids.push(b);
        });
      misreadsBox.replaceChildren(...kids);
    }
    function showModel(id) {
      const M = MODELS[id];
      const c = (RS("xray").models || {})[id] || 0;
      sfx("click");
      const ex = modelExample(id);
      OPT.ui.modal({
        kicker: `MISREAD · ${c} PICK${c === 1 ? "" : "S"} SO FAR`,
        title: M.name,
        body: h(
          "div",
          { class: "stack xr-mmodal" },
          h("p", { class: "muted", style: { margin: 0 } }, M.what),
          h("div", { class: "feedback feedback--info" }, M.say),
          h("p", { style: { margin: 0 } }, h("b", null, "THE FIX · "), M.fix),
          ex,
        ),
        actions: [{ label: "GOT IT" }],
      });
    }
    /** a worked example for a misread, computed from the (verified) simulator so it can't drift from the presets */
    function modelExample(id) {
      try {
        if (id === "loop" || id === "active" || id === "order") {
          const P = RETURN_PRESETS[0];
          const T = buildTrace(runSim(P, P.entry), "sim");
          const wrong = id === "loop" ? loopLines(T) : id === "active" ? activeLines(T) : fifoLines(T);
          return h(
            "div",
            { class: "xr-mex" },
            h("div", { class: "label" }, "EXAMPLE · " + P.entry),
            h("div", { class: "xr-mexrow is-bad" }, h("span", { class: "label label--red" }, "THIS MODEL SAYS"), h("code", null, wrong.join("  ›  "))),
            h("div", { class: "xr-mexrow is-ok" }, h("span", { class: "label label--mint" }, "PYTHON PRINTS"), h("code", null, printLines(T).join("  ›  "))),
          );
        }
        if (id === "retval") {
          const P = RETURN_PRESETS.find((p) => p.id === "sum");
          const T = buildTrace(runSim(P, P.entry), "sim");
          const n = T.nodes[1];
          return h(
            "div",
            { class: "xr-mex" },
            h("div", { class: "label" }, "EXAMPLE · " + P.entry),
            h("div", { class: "xr-mexrow is-bad" }, h("span", { class: "label label--red" }, "THIS MODEL SAYS"), h("code", null, `${n.label} sends back ${baseValue(n)}`)),
            h("div", { class: "xr-mexrow is-ok" }, h("span", { class: "label label--mint" }, "PYTHON RETURNS"), h("code", null, `${n.label} sends back ${n.ret}`)),
          );
        }
        if (id === "base") {
          const it = DRILL.find((r) => r.id === "miss0").items.find((x) => x.call === "fact(0)");
          return h(
            "div",
            { class: "xr-mex" },
            h("div", { class: "label" }, "EXAMPLE · BASE CASE  if n == 1: return 1"),
            h("div", { class: "xr-mexrow is-ok" }, h("span", { class: "label label--mint" }, "PYTHON"), h("code", null, `fact(0) → ${it.answer}: ${it.msg}`)),
          );
        }
      } catch (e) {}
      return null;
    }

    /* ---------- sub-modes: TRACE · BASE-CASE DRILL ---------- */
    function setMode(id, user) {
      if (user && SESSION.xray.mode === id) return;
      SESSION.xray.mode = id;
      if (user) sfx("select");
      Array.from(modeSeg.children).forEach((b) => {
        const on = b.getAttribute("data-mode") === id;
        b.classList.toggle("on", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      const drill = id === "drill";
      grid.classList.toggle("hidden", drill);
      drillBox.classList.toggle("hidden", !drill);
      if (drill) {
        stop();
        renderDrill();
      }
    }

    /* ---------- playback ---------- */
    const speedMs = () => (SPEEDS.find((x) => x.id === S.speed) || SPEEDS[1]).ms;
    function askable(ev) {
      if (!S.predict || !ev || ev.k !== 1) return null;
      const n = S.trace.nodes[ev.id];
      if (n.st !== "ok" || !n.ret || n.ret === "None" || n.ret.length > 16 || n.ret.includes("…")) return null;
      if (!S.leaves && !n.kids.length) return null;
      if (S.trace.answered.has(n.id)) return null;
      return n;
    }
    function forward() {
      const T = S.trace;
      if (!T || S.step >= T.events.length || S.pending) return false;
      if (S.oq && !S.oq.done) {
        openOrderQ(); // call the output order before anything runs
        return false;
      }
      const n = askable(T.events[S.step]);
      if (n) {
        openPredict(n);
        return false;
      }
      S.step++;
      paint(1);
      if (S.step >= T.events.length) finish();
      return true;
    }
    function back() {
      if (!S.trace || S.step <= 0) return;
      if (S.pending) dismissPredict(true);
      S.step--;
      paint(-1);
    }
    /** jumping around skips an unanswered ORDER question (it would be answered by looking) */
    function dropOrderQ() {
      if (S.oq && !S.oq.done) {
        if (!S.oq.answered) S.oq.skipped = true;
        S.oq.done = true;
        closePredictBox();
      }
    }
    function gotoStep(k) {
      if (!S.trace) return;
      if (S.pending) dismissPredict(true);
      if (k > 0) dropOrderQ();
      S.step = clamp(k, 0, S.trace.events.length);
      paint(0);
    }
    function toEnd() {
      if (!S.trace) return;
      if (S.pending) dismissPredict(true);
      dropOrderQ();
      S.step = S.trace.events.length;
      paint(0);
      finish();
    }
    function play() {
      if (!S.trace || !S.trace.events.length || ctx.dead) return;
      if (S.oq && !S.oq.done) {
        openOrderQ();
        return;
      }
      if (S.step >= S.trace.events.length) {
        S.step = 0;
        paint(0);
      }
      S.playing = true;
      updateTransport();
      schedule(90);
    }
    function schedule(ms) {
      ctx.clear(S.timer);
      S.timer = ctx.timeout(tick, ms);
    }
    function tick() {
      if (!S.playing) return;
      if (!forward()) {
        if (!S.pending) stop();
        return;
      }
      if (S.step >= S.trace.events.length) {
        stop();
        return;
      }
      schedule(speedMs());
    }
    function stop() {
      S.playing = false;
      ctx.clear(S.timer);
      updateTransport();
    }
    function togglePlay() {
      if (S.playing) stop();
      else if (S.pending) {
        S.playing = true;
        updateTransport();
      } else play();
    }
    function finish() {
      if (S.finished || !S.trace) return;
      S.finished = true;
      stop();
      RSet("xray", (x) => x.completed++);
      OPT.player.log("range");
      if (S.preds >= 3) {
        gainXP(15, "range: trace cleared");
        OPT.ui.toast("TRACE CLEARED · +15 XP", "mint", 2600, `${S.predsOk}/${S.preds} predictions correct`);
      }
      award("range_xray", "X-RAY VISION", "Watched a recursion tree build, return and unwind to the end.");
      if (!S.trace.error && !S.trace.aborted) sfx("lock");
    }

    /* ---------- predict mode ---------- */
    function openPredict(n) {
      S.pending = n;
      S.predLock = false;
      paint(0);
      const kids = n.kids;
      const hintTxt = kids.length
        ? "Its calls returned:  " + kids.slice(0, 4).map((k) => `${k.short} → ${k.st === "hit" ? "(cached) " : ""}${k.ret}`).join("   ·   ") + (kids.length > 4 ? "   · …" : "")
        : "No recursive calls inside, so this is a BASE case. Read the code.";
      const numeric = /^-?\d+$/.test(n.ret);
      const input = h("input", {
        class: "xr-pin",
        inputmode: numeric ? "numeric" : "text",
        placeholder: "type it…",
        autocomplete: "off",
        spellcheck: "false",
        "aria-label": "Your prediction",
        onkeydown: (e) => {
          e.stopPropagation();
          if (e.key === "Enter") {
            e.preventDefault();
            submitPredict(input.value);
          } else if (e.key === "Escape") {
            e.preventDefault();
            skipPredict();
          }
        },
      });
      // each wrong option is what a known misconception predicts (popModels); the rest are plain slips
      S.shown = U.shuffle(popChoices(n, S.trace, S.preset, S.trace.pristine));
      const choices = S.shown.map((c, i) => h("button", { class: "xr-choice", onclick: () => submitPredict(c.v) }, h("span", { class: "key" }, String(i + 1)), h("span", null, c.v)));
      predictBox.className = "xr-predict";
      predictBox.setAttribute("aria-label", "Predict the return value");
      predictBox.replaceChildren(
        h(
          "div",
          { class: "xr-ptop" },
          h("span", { class: "label label--amber" }, "PREDICT" + (S.combo ? " · COMBO ×" + S.combo : " · BUILD THE ANSWER")),
          // name the frame the value goes BACK to: the return trip is the part that's easy to skip
          h(
            "div",
            { class: "xr-pq" },
            h("code", null, n.label),
            n.pid >= 0 ? h("span", null, " sends back to ", h("code", { class: "xr-pcaller" }, S.trace.nodes[n.pid].short), " …") : h("span", null, " returns …"),
          ),
        ),
        h("div", { class: "xr-ph" }, hintTxt),
        h(
          "div",
          { class: "xr-prow" },
          input,
          h("button", { class: "btn btn--amber btn--sm", onclick: () => submitPredict(input.value) }, "LOCK IN"),
          h("button", { class: "btn btn--ghost btn--sm", onclick: () => skipPredict(), title: "Reveal without XP (Esc)" }, "SKIP"),
        ),
        h("div", { class: "xr-choices" }, choices),
      );
      predictBox.classList.remove("hidden");
      restartAnim(predictBox, "is-in");
      if (!isCoarse()) setTimeout(() => !ctx.dead && input.focus({ preventScroll: true }), 40);
      ensureVisible(n, false);
      sfx("select");
    }
    function submitPredict(v) {
      const n = S.pending;
      if (!n || S.predLock) return;
      if (!String(v).trim()) {
        restartAnim(predictBox, "is-shake");
        return;
      }
      S.predLock = true;
      const ok = sameValue(v, n.ret);
      S.trace.answered.add(n.id);
      S.preds++;
      let gain = 0;
      if (ok) {
        S.combo++;
        S.predsOk++;
        gain = Math.min(6, 1 + S.combo);
      } else S.combo = 0;
      const combo = S.combo;
      RSet("xray", (x) => {
        x.predTotal++;
        if (ok) x.predOk++;
        if (combo > x.bestCombo) x.bestCombo = combo;
      });
      if (ok) {
        sfx("correct");
        gainXP(gain, "range: prediction", n.el);
        if (combo === 10) award("range_oracle", "ORACLE", "Ten return values predicted in a row.");
      } else sfx("wrong");
      const model = ok ? null : popModelOf(v, n, S.trace, S.preset, S.trace.pristine, S.shown);
      const diag = noteMisread(model, ok);
      const kids = n.kids;
      const comb = S.trace.pristine ? combineText(n, S.preset) : null;
      const why = comb
        ? `${comb} = ${n.ret}: this frame's own work, done after its call${kids.length > 1 ? "s" : ""} returned.`
        : kids.length
          ? `Children returned ${kids.slice(0, 5).map((k) => k.ret).join(", ")}${kids.length > 5 ? ", …" : ""}. The BUILD step turned them into ${n.ret}.`
          : "BASE case: answered without any recursion.";
      const cont = h("button", { class: "btn btn--sm", onclick: () => advancePredict() }, "CONTINUE ↵");
      predictBox.replaceChildren(
        h(
          "div",
          { class: "xr-pfb xr-pfb--" + (ok ? "good" : "bad") },
          h("div", { class: "label " + (ok ? "label--mint" : "label--red") }, ok ? `CORRECT · +${gain} XP${combo > 1 ? " · COMBO ×" + combo : ""}` : "NOT QUITE · COMBO RESET"),
          h("div", { class: "xr-pq" }, h("code", null, n.label), h("span", null, " returns "), h("b", { class: ok ? "mint" : "amber" }, n.ret), ok ? null : h("span", { class: "muted" }, `  (you said ${clip(String(v).trim(), 16)})`)),
          h("div", { class: "xr-ph" }, why),
          ok ? null : misreadNote(model, diag.pattern),
          ok ? null : h("div", { class: "xr-prow" }, cont),
        ),
      );
      restartAnim(predictBox, ok ? "is-good" : "is-shake");
      if (ok) ctx.timeout(() => advancePredict(), 720);
      else setTimeout(() => !ctx.dead && cont.focus({ preventScroll: true }), 30);
    }
    function closePredictBox() {
      predictBox.className = "xr-predict hidden";
      predictBox.replaceChildren();
    }
    function advancePredict() {
      if (!S.pending) return;
      S.pending = null;
      S.predLock = false;
      closePredictBox();
      S.step++;
      paint(1);
      if (S.step >= S.trace.events.length) finish();
      else if (S.playing) schedule(Math.max(160, speedMs()));
    }
    function skipPredict() {
      const n = S.pending;
      if (!n) return;
      sfx("whoosh");
      S.combo = 0;
      S.trace.answered.add(n.id);
      advancePredict();
    }
    /* close without revealing (navigation / mode change) */
    function dismissPredict(silent) {
      if (!S.pending) return;
      S.pending = null;
      S.predLock = false;
      closePredictBox();
      if (!silent) paint(0);
    }

    /* ---------- inspector ---------- */
    function inspectNode(id) {
      const T = S.trace;
      if (!T) return;
      const n = T.nodes[id];
      if (!n) return;
      sfx("click");
      S.inspect = id;
      paint(0);
      const visible = n.tc < S.step;
      const returned = n.tr < S.step;
      const rows = [];
      if (n.names && n.names.length) rows.push(...n.names.map((nm, i) => h("div", { class: "xr-kv" }, h("span", null, nm), h("code", null, n.args[i]))));
      else if (n.args.length) rows.push(h("div", { class: "xr-kv" }, h("span", null, "args"), h("code", null, n.args.join(", "))));
      rows.push(
        h(
          "div",
          { class: "xr-kv" },
          h("span", null, "returns"),
          h(
            "code",
            { class: returned ? (n.st === "ok" || n.st === "hit" ? "mint" : "red") : "muted" },
            !visible ? "(not called yet)" : returned ? (n.st === "ok" || n.st === "hit" ? n.ret : "✕ raised") : S.pending === n ? "? (predict it)" : "(still running)",
          ),
        ),
      );
      rows.push(h("div", { class: "xr-kv" }, h("span", null, "depth"), h("code", null, String(n.depth))));
      if (n.rep > 1) rows.push(h("div", { class: "xr-kv" }, h("span", null, "repeats"), h("code", { class: "amber" }, `×${n.rep} identical calls`)));
      if (n.st === "hit") rows.push(h("div", { class: "xr-kv" }, h("span", null, "cache"), h("code", { class: "amber" }, "hit: the body never ran")));
      if (n.hidden) rows.push(h("div", { class: "xr-kv" }, h("span", null, "hidden"), h("code", null, `${fmt(n.hidden)} calls below (truncated)`)));
      const goCall = h(
        "button",
        {
          class: "btn btn--dark btn--sm",
          onclick: () => {
            stop();
            gotoStep(n.tc + 1);
            closePop();
          },
        },
        "GO TO CALL",
      );
      const goRet = isFinite(n.tr)
        ? h(
            "button",
            {
              class: "btn btn--dark btn--sm",
              onclick: () => {
                stop();
                S.trace.answered.add(n.id);
                gotoStep(n.tr + 1);
                closePop();
              },
            },
            "GO TO RETURN",
          )
        : null;
      pop.replaceChildren(
        h("div", { class: "row row--between" }, h("span", { class: "label label--cyan" }, "INSPECT"), h("button", { class: "rg-x", "aria-label": "Close", onclick: () => closePop() }, "✕")),
        h("div", { class: "xr-poplabel" }, n.label),
        ...rows,
        h("div", { class: "row mt-s", style: { gap: "8px" } }, goCall, goRet),
      );
      pop.classList.remove("hidden");
      const { W, H } = viewSize();
      const sx = n.x * S.cam.k + S.cam.x;
      const sy = n.y * S.cam.k + S.cam.y;
      const pw = Math.min(300, W - 24);
      pop.style.width = pw + "px";
      pop.style.left = clamp(sx + 18, 12, W - pw - 12) + "px";
      pop.style.top = clamp(sy + 22, 12, Math.max(12, H - 260)) + "px";
    }
    function closePop() {
      pop.classList.add("hidden");
      if (S.inspect >= 0) {
        S.inspect = -1;
        if (S.trace) paint(0);
      }
    }

    /* ---------- naive vs memo comparison (fib presets) ---------- */
    let cmpN = 10;
    const cmpSlider = h("input", { type: "range", min: "1", max: "30", value: "10", class: "rg-range", "aria-label": "n for fib(n)" });
    const cmpChip = h("span", { class: "chip chip--amber" });
    const cmpBars = h("div", { class: "xr-cmp-bars" });
    const cmpTxt = h("p", { class: "xr-cmp-txt" });
    const cmpChart = h("div", { class: "xr-cmp-chart" });
    const cmpBtns = h("div", { class: "row", style: { gap: "8px" } });
    cmpCard.append(h("div", { class: "row row--between" }, h("span", { class: "label label--amber" }, "NAIVE vs MEMO · fib(n)"), cmpChip), cmpSlider, cmpBars, cmpTxt, cmpChart, cmpBtns);
    ctx.on(cmpSlider, "input", () => {
      cmpN = +cmpSlider.value;
      renderCmp();
    });
    function renderCmp() {
      const show = !!S.preset && (S.preset.id === "fib" || S.preset.id === "fibmemo");
      cmpCard.classList.toggle("hidden", !show);
      if (!show) return;
      const n = cmpN;
      const naive = Number(fibCalls(n));
      const memo = n >= 2 ? n + 1 : 1; // fib(n..0) each run once (verified against the tracer)
      const hits = n >= 2 ? n - 2 : 0; // fib(n-2) lookups at levels n..3 are cache hits
      const ratio = naive / memo;
      cmpChip.textContent = "n = " + n;
      const L = (v) => Math.log10(Math.max(1, v));
      const top = L(Number(fibCalls(30))) + 0.2;
      const row = (lbl, v, frac, color, cls) => h("div", { class: "xr-cmp-row" }, h("span", { class: "label" }, lbl), bar(frac, color, "bar--thick"), h("b", { class: cls }, fmt(v)));
      cmpBars.replaceChildren(row("NAIVE", naive, Math.max(0.02, L(naive) / top), "var(--red)", "red"), row("MEMO", memo, Math.max(0.02, L(memo + hits) / top), "var(--mint)", "mint"));
      cmpTxt.textContent = `fib(${n}): ${fmt(naive)} calls naive vs ${memo} with @cache (+${hits} instant cache hits). That's ${ratio >= 10 ? fmt(ratio) : ratio.toFixed(1)}× less work. Log scale.`;
      const W = 300;
      const Hh = 112;
      const X = (i) => 14 + ((i - 1) / 29) * (W - 28);
      const Y = (v) => Hh - 14 - (L(v) / 6.6) * (Hh - 28);
      let pn = "";
      let pm = "";
      for (let i = 1; i <= 30; i++) {
        pn += `${i > 1 ? "L" : "M"}${X(i).toFixed(1)},${Y(Number(fibCalls(i))).toFixed(1)} `;
        pm += `${i > 1 ? "L" : "M"}${X(i).toFixed(1)},${Y(i >= 2 ? i + 1 : 1).toFixed(1)} `;
      }
      const grid = [1, 2, 3, 4, 5, 6].map((e) => `<line x1="14" x2="${W - 14}" y1="${Y(Math.pow(10, e)).toFixed(1)}" y2="${Y(Math.pow(10, e)).toFixed(1)}" class="xr-cmp-grid"/><text x="${W - 14}" y="${(Y(Math.pow(10, e)) - 3).toFixed(1)}" text-anchor="end" class="xr-cmp-ax">10^${e}</text>`).join("");
      cmpChart.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" class="xr-cmp-svg" role="img" aria-label="Calls for naive versus memoized fib, log scale">${grid}<path d="${pn}" class="xr-cmp-naive"/><path d="${pm}" class="xr-cmp-memo"/><line x1="${X(n).toFixed(1)}" x2="${X(n).toFixed(1)}" y1="8" y2="${Hh - 10}" class="xr-cmp-cursor"/><circle cx="${X(n).toFixed(1)}" cy="${Y(naive).toFixed(1)}" r="4" class="xr-cmp-dn"/><circle cx="${X(n).toFixed(1)}" cy="${Y(memo).toFixed(1)}" r="4" class="xr-cmp-dm"/><text x="16" y="14" class="xr-cmp-ax">calls (log)</text><text x="${W - 14}" y="${Hh - 2}" text-anchor="end" class="xr-cmp-ax">n = 30</text></svg>`;
      const traceBtn = (pid, label, ok) =>
        h(
          "button",
          {
            class: "btn btn--dark btn--sm",
            disabled: !ok,
            title: ok ? "" : "Too many calls to draw (that's the point)",
            onclick: () => {
              const p = PRESETS.find((x) => x.id === pid);
              sfx("select");
              SESSION.xray.edits[pid] = { code: p.code, entry: `fib(${n})` };
              S.preset = null;
              selectPreset(p, true);
            },
          },
          label,
        );
      cmpBtns.replaceChildren(traceBtn("fib", "TRACE NAIVE fib(" + n + ")", n <= 20), traceBtn("fibmemo", "TRACE MEMO", true));
    }

    /* ---------- keyboard ---------- */
    ctx.on(document, "keydown", (e) => {
      if (document.querySelector(".modal-wrap")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTyping(e.target)) return;
      const onBtn = e.target && e.target.tagName === "BUTTON";
      if (e.key === "b" || e.key === "B" || e.key === "t" || e.key === "T") {
        setMode(e.key === "b" || e.key === "B" ? "drill" : "trace", true);
        return;
      }
      if (SESSION.xray.mode === "drill") return drillKey(e, onBtn);
      if (S.oq && !S.oq.done) {
        if (!S.oq.answered && /^[1-4]$/.test(e.key)) {
          e.preventDefault();
          answerOrder(+e.key - 1);
        } else if (e.key === "Escape") {
          e.preventDefault();
          if (S.oq.answered) closeOrderQ(true);
          else skipOrder();
        } else if (S.oq.answered && (e.key === "Enter" || e.key === " ") && !onBtn) {
          e.preventDefault();
          closeOrderQ(true);
        } else if (e.key === "p" || e.key === "P") tPredict.click();
        return;
      }
      if (S.pending && !S.predLock && /^[1-4]$/.test(e.key)) {
        const b = predictBox.querySelectorAll(".xr-choice")[+e.key - 1];
        if (b) {
          e.preventDefault();
          b.click();
        }
        return;
      }
      if (S.pending && e.key === "Escape") {
        e.preventDefault();
        if (S.predLock) advancePredict();
        else skipPredict();
        return;
      }
      if (S.pending && S.predLock && e.key === "Enter" && !onBtn) {
        e.preventDefault();
        advancePredict();
        return;
      }
      if ((e.key === " " || e.key === "Enter") && onBtn) return;
      if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stop();
        forward();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stop();
        back();
      } else if (e.key === "Home") {
        e.preventDefault();
        stop();
        gotoStep(0);
      } else if (e.key === "End") {
        e.preventDefault();
        stop();
        toEnd();
      } else if (e.key === "r" || e.key === "R") tRepeats.click();
      else if (e.key === "p" || e.key === "P") tPredict.click();
      else if (e.key === "u" || e.key === "U") tUnfold.click();
      else if (e.key === "f" || e.key === "F") fitView(true);
      else if (e.key === "+" || e.key === "=") zoomBy(1.25);
      else if (e.key === "-") zoomBy(0.8);
      else if (e.key === "Escape") closePop();
    });

    /* ---------- BASE-CASE DRILL: one function at a time, its smallest inputs, predict the behaviour ---------- */
    // the run in progress lives in SESSION (survives switching to the trace or another lab during this visit)
    const isErr = (v) => /Error$/.test(v);
    function drillStart() {
      // options are shuffled once per run (the data lists the right answer first for many items)
      const order = DRILL.map((d) => d.items.map((it) => U.shuffle(it.options.map((_, j) => j))));
      SESSION.xray.drillRun = { r: 0, picks: DRILL.map(() => []), order, score: 0, xp: 0, done: false, pattern: false };
      sfx("select");
      renderDrill();
      drillBox.scrollIntoView({ block: "nearest" });
    }
    function renderDrill() {
      const R = SESSION.xray.drillRun;
      if (!R) drillIntro();
      else if (R.done) drillResults();
      else drillRound();
    }
    function drillIntro() {
      const best = (RS("xray").drill || {}).best || 0;
      drillBox.replaceChildren(
        h(
          "div",
          { class: "card card--flat xr-dhero" },
          h("div", { class: "label label--amber" }, `MICRO-EXERCISE · ${DRILL.length} FUNCTIONS · ${DRILL_TOTAL} CALLS · ABOUT 3 MIN`),
          h("div", { class: "h2" }, "BASE-CASE DRILL"),
          h(
            "p",
            { class: "xr-dlead" },
            "Every recursion has to stop somewhere. For each function, take its smallest inputs (0, 1, an empty list, None, a single node) and predict what each one does: a value, or a crash. Every answer here came from running the code.",
          ),
          h(
            "div",
            { class: "xr-drounds" },
            DRILL.map((d, i) => h("div", { class: "xr-dround" }, h("span", { class: "xr-dnum" }, String(i + 1).padStart(2, "0")), h("div", { class: "xr-dround-t" }, h("b", null, d.title), h("span", null, d.edges)))),
          ),
          h("div", { class: "row xr-dcta" }, h("button", { class: "btn btn--amber", onclick: () => drillStart() }, "START DRILL ↵"), best ? h("span", { class: "chip chip--cyan" }, `BEST ${best}/${DRILL_TOTAL}`) : null),
        ),
      );
    }
    function drillOptLabel(it, o) {
      if (it.kind === "fix") return h("code", null, o.v);
      if (it.kind === "same") return h("span", null, o.v);
      return h("span", null, h("span", { class: "xr-dverb" }, isErr(o.v) ? "raises " : "returns "), h("code", { class: isErr(o.v) ? "xr-derr" : "" }, o.v));
    }
    function drillItem(it, k) {
      const R = SESSION.xray.drillRun;
      const picks = R.picks[R.r];
      const pick = picks[k];
      const answered = pick !== undefined;
      const active = !answered && k === picks.length;
      const ok = answered && it.options[pick].v === it.answer;
      const cls = "xr-ditem" + (active ? " is-active" : "") + (!answered && !active ? " is-locked" : "") + (answered ? (ok ? " is-ok" : " is-bad") : "");
      const q = h(
        "div",
        { class: "xr-dq" },
        h("span", { class: "xr-dedge" }, it.edge),
        it.kind ? h("span", { class: "xr-dprompt", html: OPT.ui.inlineCode(it.call) }) : h("code", { class: "xr-dcall" }, it.call),
        !it.kind ? h("span", { class: "xr-dask" }, answered ? "" : "→ ?") : null,
      );
      if (!answered && !active) return h("div", { class: cls }, q);
      const opts = h(
        "div",
        { class: "xr-dopts" + (it.kind ? " xr-dopts--long" : "") },
        R.order[R.r][k].map((j, pos) => {
          const o = it.options[j];
          const isAns = o.v === it.answer;
          const st = !answered ? "" : isAns ? " is-ok" : j === pick ? " is-bad" : " is-off";
          return h(
            "button",
            { class: "xr-dopt" + st, disabled: answered, onclick: () => drillPick(k, j) },
            h("span", { class: "key" }, String(pos + 1)),
            h("span", { class: "xr-dov" }, drillOptLabel(it, o)),
            answered && j === pick && !isAns && o.m ? h("span", { class: "xr-otag" }, MODELS[o.m].short) : null,
          );
        }),
      );
      let fb = null;
      if (answered) {
        const o = it.options[pick];
        const real = it.kind ? null : isErr(it.answer) ? `${it.call}  →  ${it.answer}: ${it.msg}` : `${it.call}  →  ${it.answer}`;
        fb = h(
          "div",
          { class: "xr-dfb" },
          h("div", { class: "label " + (ok ? "label--mint" : "label--red") }, ok ? "CORRECT · +3 XP" : "NOT QUITE"),
          real ? h("code", { class: "xr-dreal" + (isErr(it.answer) ? " is-err" : "") }, real) : null,
          h("div", { class: "xr-dwhy" }, it.kind === "fix" ? o.note + (ok ? "" : " " + it.why) : it.why),
          !ok && o.m && k === picks.length - 1 ? misreadNote(o.m, R.pattern) : null,
        );
      }
      return h("div", { class: cls }, q, opts, fb);
    }
    function drillPips() {
      const R = SESSION.xray.drillRun;
      const pips = [];
      DRILL.forEach((d, r) =>
        d.items.forEach((it, k) => {
          const j = R.picks[r][k];
          const st = j === undefined ? (r === R.r && k === R.picks[r].length ? " is-cur" : "") : it.options[j].v === it.answer ? " is-ok" : " is-bad";
          pips.push(h("i", { class: "xr-dpip" + st + (k === 0 && r ? " is-gap" : "") }));
        }),
      );
      return h("div", { class: "xr-dpips", "aria-hidden": "true" }, pips);
    }
    function drillRound() {
      const R = SESSION.xray.drillRun;
      const d = DRILL[R.r];
      const roundDone = R.picks[R.r].length === d.items.length;
      const last = R.r + 1 === DRILL.length;
      drillBox.replaceChildren(
        h(
          "div",
          { class: "xr-dbar" },
          h("span", { class: "label label--amber" }, `BASE-CASE DRILL · FUNCTION ${R.r + 1}/${DRILL.length}`),
          drillPips(),
          h("span", { class: "xr-dscore" }, h("b", null, String(R.score)), `/${DRILL_TOTAL}`),
          h("button", { class: "btn btn--ghost btn--sm", onclick: () => setMode("trace", true), title: "Back to the call tree (T)" }, "← TRACE"),
        ),
        h(
          "div",
          { class: "xr-dgrid" },
          h("div", { class: "card card--flat xr-dcode" }, h("div", { class: "label" }, "EDGE INPUTS · " + d.edges), h("div", { class: "h3 xr-dname" }, d.title), h("p", { class: "xr-dbrief" }, d.brief), OPT.ui.code(d.code)),
          h(
            "div",
            { class: "xr-dside" },
            h("div", { class: "xr-ditems" }, d.items.map((it, k) => drillItem(it, k))),
            roundDone ? h("div", { class: "row xr-dnext" }, h("button", { class: "btn", onclick: () => drillNext() }, last ? "SEE RESULTS ↵" : "NEXT FUNCTION ↵")) : null,
          ),
        ),
      );
    }
    function drillPick(k, j) {
      const R = SESSION.xray.drillRun;
      if (!R || R.done) return;
      const it = DRILL[R.r].items[k];
      if (!it || !it.options[j] || R.picks[R.r][k] !== undefined || k !== R.picks[R.r].length) return;
      R.picks[R.r][k] = j;
      const o = it.options[j];
      const ok = o.v === it.answer;
      R.pattern = noteMisread(ok ? null : o.m || null, ok).pattern;
      if (ok) {
        R.score++;
        R.xp += 3;
        sfx("correct");
      } else sfx("wrong");
      renderDrill();
      const el = drillBox.querySelectorAll(".xr-ditem")[k];
      if (el) {
        restartAnim(el, ok ? "is-good" : "is-shake");
        if (ok) gainXP(3, "range: base-case drill", el);
      }
      const nextEl = drillBox.querySelector(".xr-ditem.is-active") || drillBox.querySelector(".xr-dnext");
      if (nextEl) setTimeout(() => !ctx.dead && nextEl.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60);
    }
    function drillNext() {
      const R = SESSION.xray.drillRun;
      if (!R || R.done || R.picks[R.r].length < DRILL[R.r].items.length) return;
      sfx("whoosh");
      if (R.r + 1 < DRILL.length) {
        R.r++;
        renderDrill();
        drillBox.scrollIntoView({ block: "nearest", behavior: "smooth" });
        return;
      }
      R.done = true;
      const perfect = R.score === DRILL_TOTAL;
      RSet("xray", (x) => {
        x.drill = x.drill || { runs: 0, best: 0, clears: 0 };
        x.drill.runs++;
        if (R.score > x.drill.best) x.drill.best = R.score;
        if (perfect) x.drill.clears++;
      });
      gainXP(15, "range: base-case drill");
      R.xp += 15;
      OPT.player.log("range");
      award("range_basecase", "BOTTOMED OUT", "Finished the base-case drill: empty lists, 0, 1, None and single nodes.");
      sfx(perfect ? "rankup" : "lock");
      renderDrill();
      drillBox.scrollIntoView({ block: "nearest", behavior: "smooth" });
      const big = drillBox.querySelector(".xr-dbig");
      if (big && perfect) burstAt(big, ["#3ef0b8", "#ffc24b", "#4fd1ff"]);
    }
    function drillResults() {
      const R = SESSION.xray.drillRun;
      const best = (RS("xray").drill || {}).best || R.score;
      const misses = [];
      DRILL.forEach((d, r) =>
        d.items.forEach((it, k) => {
          const o = it.options[R.picks[r][k]];
          if (o && o.v !== it.answer) misses.push({ d, it, o });
        }),
      );
      const perfect = R.score === DRILL_TOTAL;
      drillBox.replaceChildren(
        h(
          "div",
          { class: "card card--flat xr-dres" + (perfect ? " is-perfect" : "") },
          h("div", { class: "label " + (perfect ? "label--mint" : "label--amber") }, perfect ? "BASE-CASE DRILL · EVERY EDGE CAUGHT" : "BASE-CASE DRILL · DONE"),
          h(
            "div",
            { class: "xr-dresrow" },
            h("div", { class: "xr-dbig" }, h("b", null, String(R.score)), h("span", null, "/" + DRILL_TOTAL)),
            h("div", { class: "xr-dstats" }, h("div", { class: "stat" }, h("div", { class: "stat-v" }, "+" + R.xp), h("div", { class: "stat-l" }, "XP")), h("div", { class: "stat" }, h("div", { class: "stat-v" }, `${best}/${DRILL_TOTAL}`), h("div", { class: "stat-l" }, "BEST"))),
          ),
          h(
            "div",
            { class: "xr-drule" },
            h("b", null, "THE RULE · "),
            "Before you trust a recursion, list its degenerate inputs (0, 1, [], '', None, a single node, a node with one child) and check that the base case catches every one, with the right value.",
          ),
          misses.length
            ? h(
                "div",
                { class: "xr-dmiss" },
                h("div", { class: "label" }, "REVIEW · " + misses.length + " MISSED"),
                misses.map((x) =>
                  h(
                    "div",
                    { class: "xr-dmissrow" },
                    h("span", { class: "xr-dmissf" }, x.d.title),
                    x.it.kind ? h("span", { html: OPT.ui.inlineCode(x.it.call) }) : h("code", null, x.it.call),
                    h("span", { class: "xr-dmissa" }, h("span", { class: "label label--mint" }, "REAL"), h("code", null, x.it.answer)),
                    h("span", { class: "xr-dmissa" }, h("span", { class: "label label--red" }, "YOU" + (x.o.m ? " · " + MODELS[x.o.m].short : "")), h("code", null, x.o.v)),
                  ),
                ),
              )
            : null,
          h(
            "div",
            { class: "row xr-dcta" },
            h("button", { class: "btn btn--amber", onclick: () => drillStart() }, "RUN IT AGAIN ↵"),
            h("button", { class: "btn btn--ghost", onclick: () => setMode("trace", true) }, "BACK TO THE TRACE"),
          ),
        ),
      );
    }
    function drillKey(e, onBtn) {
      const R = SESSION.xray.drillRun;
      if (/^[1-4]$/.test(e.key)) {
        const k = R && !R.done ? R.picks[R.r].length : -1;
        if (k >= 0 && k < DRILL[R.r].items.length) {
          e.preventDefault();
          drillPick(k, R.order[R.r][k][+e.key - 1]); // the key is the option's position on screen
        }
        return;
      }
      if ((e.key === "Enter" || e.key === " ") && !onBtn) {
        e.preventDefault();
        if (!R || R.done) drillStart();
        else if (R.picks[R.r].length === DRILL[R.r].items.length) drillNext();
      }
    }

    /* ---------- boot ---------- */
    ctx.add(() => {
      if (S.preset) saveEdits();
    });
    renderMisreads(null);
    if (params.mode === "drill") SESSION.xray.mode = "drill";
    setMode(SESSION.xray.mode, false);
    selectPreset(want, false);
    renderStack(null, null, false);
    updateTransport();
    if (HTTP_OK) PY.load(); // lazy: only now that the X-Ray lab is open
    run();
  }

  /* ================================================================== *
   * 02 · DP LAB                                                          *
   * ================================================================== */
  function dcell(r, c, name) {
    return { r, c, name, v: 0, deps: [], uses: [], win: [], hdr: [], base: false, given: false, f: "", fx: "" };
  }
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const DP = [
    {
      id: "climb",
      title: "CLIMBING STAIRS",
      dim: "1D",
      blurb: "You climb 1 or 2 steps at a time. How many different ways reach step n?",
      fields: [{ key: "n", label: "STEPS · n", kind: "int", min: 2, max: 12 }],
      def: { n: 6 },
      rand: (r) => ({ n: 3 + Math.floor(r() * 10) }),
      recipe: (I) => ({
        state: "dp[i] = number of distinct ways to reach step i",
        transition: "the last move was a 1-step or a 2-step:  dp[i] = dp[i−1] + dp[i−2]",
        base: "dp[0] = 1 (stand still) · dp[1] = 1",
        order: `i = 2 → ${I.n}, left to right`,
        answer: `dp[${I.n}] · O(n) time`,
      }),
      code: [
        "def climb_stairs(n):",
        "    dp = [0] * (n + 1)",
        "    dp[0] = dp[1] = 1                   # BASE",
        "    for i in range(2, n + 1):           # ORDER: small -> big",
        "        dp[i] = dp[i - 1] + dp[i - 2]   # TRANSITION: last move 1 or 2",
        "    return dp[n]                        # ANSWER",
      ].join("\n"),
      build(I) {
        const n = I.n;
        const row = [];
        for (let i = 0; i <= n; i++) {
          const c = dcell(0, i, `dp[${i}]`);
          if (i < 2) {
            c.base = true;
            c.v = 1;
            c.f = i === 0 ? "dp[0] = 1 · BASE: one way to stand on step 0 (do nothing)" : "dp[1] = 1 · BASE: one way (a single 1-step)";
          } else {
            c.deps = [
              [0, i - 1],
              [0, i - 2],
            ];
            c.uses = c.deps.slice();
            c.win = c.uses.slice();
            c.v = row[i - 1].v + row[i - 2].v;
            c.f = `dp[${i}] = dp[${i - 1}] + dp[${i - 2}]`;
            c.fx = `${row[i - 1].v} + ${row[i - 2].v}`;
          }
          row.push(c);
        }
        return { kind: "1d", grid: [row], colHead: row.map((_, i) => String(i)), idxLabel: "i", answer: [0, n], answerText: `dp[${n}] = ${row[n].v}: there are ${row[n].v} ways to climb ${n} steps.` };
      },
    },
    {
      id: "robber",
      title: "HOUSE ROBBER",
      dim: "1D",
      blurb: "Houses in a row, each with cash. Robbing two neighbours trips the alarm. What's the biggest haul?",
      fields: [{ key: "nums", label: "CASH PER HOUSE", kind: "ints", min: 0, max: 30, minLen: 2, maxLen: 9 }],
      def: { nums: [2, 7, 9, 3, 1] },
      rand: (r) => ({ nums: Array.from({ length: 4 + Math.floor(r() * 5) }, () => 1 + Math.floor(r() * 20)) }),
      recipe: () => ({
        state: "dp[i] = most cash you can take from houses 0..i",
        transition: "skip house i → dp[i−1], or rob it → nums[i] + dp[i−2]; take the max",
        base: "dp[0] = nums[0] · dp[1] = max(nums[0], nums[1])",
        order: "left → right",
        answer: "dp[n−1] · O(n) time",
      }),
      code: [
        "def rob(nums):",
        "    n = len(nums)",
        "    if n == 1:",
        "        return nums[0]",
        "    dp = [0] * n",
        "    dp[0] = nums[0]                           # BASE",
        "    dp[1] = max(nums[0], nums[1])             # BASE",
        "    for i in range(2, n):                     # ORDER: left -> right",
        "        dp[i] = max(dp[i - 1],                # skip house i",
        "                    nums[i] + dp[i - 2])      # rob house i",
        "    return dp[n - 1]                          # ANSWER",
      ].join("\n"),
      build(I) {
        const a = I.nums;
        const n = a.length;
        const row = [];
        for (let i = 0; i < n; i++) {
          const c = dcell(0, i, `dp[${i}]`);
          if (i === 0) {
            c.base = true;
            c.v = a[0];
            c.hdr = ["t0"];
            c.f = "dp[0] = nums[0] · BASE: one house, so rob it";
            c.fx = `${a[0]}`;
          } else if (i === 1) {
            c.base = true;
            c.v = Math.max(a[0], a[1]);
            c.hdr = ["t0", "t1"];
            c.f = "dp[1] = max(nums[0], nums[1]) · BASE: rob the richer of the first two";
            c.fx = `max(${a[0]}, ${a[1]})`;
          } else {
            const skip = row[i - 1].v;
            const take = a[i] + row[i - 2].v;
            c.v = Math.max(skip, take);
            c.deps = [
              [0, i - 1],
              [0, i - 2],
            ];
            c.uses = c.deps.slice();
            c.win = skip > take ? [[0, i - 1]] : take > skip ? [[0, i - 2]] : c.uses.slice();
            c.hdr = ["t" + i];
            c.f = `dp[${i}] = max(dp[${i - 1}], nums[${i}] + dp[${i - 2}])`;
            c.fx = `max(${skip}, ${a[i]} + ${row[i - 2].v})`;
          }
          row.push(c);
        }
        return { kind: "1d", grid: [row], colHead: row.map((_, i) => String(i)), idxLabel: "i", topRow: a.map(String), topLabel: "nums", answer: [0, n - 1], answerText: `dp[${n - 1}] = ${row[n - 1].v}: the biggest haul without robbing two neighbours.` };
      },
    },
    {
      id: "coin",
      title: "COIN CHANGE",
      dim: "1D",
      blurb: "Fewest coins that add up to the amount (unlimited coins of each value). Unreachable amounts are ∞.",
      fields: [
        { key: "coins", label: "COINS", kind: "ints", min: 1, max: 9, minLen: 1, maxLen: 4, unique: true },
        { key: "amount", label: "AMOUNT", kind: "int", min: 1, max: 15 },
      ],
      def: { coins: [1, 3, 4], amount: 6 },
      rand: (r) => {
        const pool = U.shuffle([2, 3, 4, 5, 6, 7], r).slice(0, 1 + Math.floor(r() * 2));
        if (r() < 0.65) pool.push(1);
        return { coins: pool.sort((x, y) => x - y), amount: 5 + Math.floor(r() * 9) };
      },
      recipe: (I) => ({
        state: "dp[a] = fewest coins that make amount a (∞ if impossible)",
        transition: `the last coin was some c ≤ a:  dp[a] = 1 + min(dp[a−c]) over coins ${I.coins.join(", ")}`,
        base: "dp[0] = 0",
        order: `a = 1 → ${I.amount}, small amounts first`,
        answer: `dp[${I.amount}] (∞ → return −1) · O(amount × coins)`,
      }),
      code: [
        "def coin_change(coins, amount):",
        "    INF = float(\"inf\")",
        "    dp = [INF] * (amount + 1)",
        "    dp[0] = 0                                 # BASE",
        "    for a in range(1, amount + 1):            # ORDER: small amounts first",
        "        for c in coins:                       # TRANSITION: try each last coin",
        "            if c <= a:",
        "                dp[a] = min(dp[a], 1 + dp[a - c])",
        "    return dp[amount] if dp[amount] != INF else -1   # ANSWER",
      ].join("\n"),
      build(I) {
        const coins = Array.from(new Set(I.coins)).sort((x, y) => x - y);
        const A = I.amount;
        const row = [];
        for (let a = 0; a <= A; a++) {
          const c = dcell(0, a, `dp[${a}]`);
          if (a === 0) {
            c.base = true;
            c.v = 0;
            c.f = "dp[0] = 0 · BASE: zero coins make amount 0";
            c.fx = "0";
          } else {
            const fit = coins.filter((k) => k <= a);
            c.deps = fit.map((k) => [0, a - k]);
            c.uses = c.deps.slice();
            if (!fit.length) {
              c.v = Infinity;
              c.f = `dp[${a}] = ∞ · no coin is ≤ ${a}`;
              c.fx = "∞";
            } else {
              const vals = fit.map((k) => row[a - k].v);
              const m = Math.min.apply(null, vals);
              c.v = m === Infinity ? Infinity : 1 + m;
              c.win = m === Infinity ? [] : fit.filter((k, j) => vals[j] === m).map((k) => [0, a - k]);
              c.f = `dp[${a}] = 1 + min(${fit.map((k) => `dp[${a - k}]`).join(", ")})`;
              c.fx = `1 + min(${vals.map(fmtV).join(", ")})`;
            }
          }
          row.push(c);
        }
        const ans = row[A].v;
        return {
          kind: "1d",
          grid: [row],
          colHead: row.map((_, i) => String(i)),
          idxLabel: "a",
          chips: coins,
          answer: [0, A],
          answerText: ans === Infinity ? `dp[${A}] = ∞: ${A} can't be made from these coins, so the answer is −1.` : `dp[${A}] = ${ans}: ${ans} coin${ans === 1 ? "" : "s"} is the minimum for amount ${A}.`,
        };
      },
    },
    {
      id: "paths",
      title: "UNIQUE PATHS",
      dim: "2D",
      blurb: "A robot starts top-left and moves only right or down. How many different paths reach the bottom-right cell?",
      fields: [
        { key: "m", label: "ROWS · m", kind: "int", min: 2, max: 6 },
        { key: "n", label: "COLUMNS · n", kind: "int", min: 2, max: 7 },
      ],
      def: { m: 4, n: 5 },
      rand: (r) => ({ m: 3 + Math.floor(r() * 3), n: 3 + Math.floor(r() * 4) }),
      recipe: (I) => ({
        state: "dp[r][c] = number of paths from the top-left to cell (r, c)",
        transition: "the last move came from above or from the left:  dp[r][c] = dp[r−1][c] + dp[r][c−1]",
        base: "row 0 and column 0 are all 1 (pre-filled: one straight path)",
        order: "row by row, left → right",
        answer: `dp[${I.m - 1}][${I.n - 1}] · O(m × n)`,
      }),
      code: [
        "def unique_paths(m, n):",
        "    dp = [[1] * n for _ in range(m)]          # BASE: top row & left column",
        "    for r in range(1, m):                     # ORDER: row by row",
        "        for c in range(1, n):",
        "            dp[r][c] = dp[r - 1][c] + dp[r][c - 1]   # from above + from left",
        "    return dp[m - 1][n - 1]                   # ANSWER",
      ].join("\n"),
      build(I) {
        const m = I.m;
        const n = I.n;
        const grid = [];
        for (let r = 0; r < m; r++) {
          const row = [];
          for (let c = 0; c < n; c++) {
            const x = dcell(r, c, `dp[${r}][${c}]`);
            if (r === 0 || c === 0) {
              x.base = x.given = true;
              x.v = 1;
              x.f = `dp[${r}][${c}] = 1 · BASE: one straight path along the edge`;
              x.fx = "1";
            } else {
              x.deps = [
                [r - 1, c],
                [r, c - 1],
              ];
              x.uses = x.deps.slice();
              x.win = x.uses.slice();
              x.v = grid[r - 1][c].v + row[c - 1].v;
              x.f = `dp[${r}][${c}] = dp[${r - 1}][${c}] + dp[${r}][${c - 1}]`;
              x.fx = `${grid[r - 1][c].v} + ${row[c - 1].v}`;
            }
            row.push(x);
          }
          grid.push(row);
        }
        return {
          kind: "2d",
          grid,
          colHead: Array.from({ length: n }, (_, i) => String(i)),
          rowHead: Array.from({ length: m }, (_, i) => String(i)),
          idxLabel: "r\\c",
          answer: [m - 1, n - 1],
          answerText: `dp[${m - 1}][${n - 1}] = ${grid[m - 1][n - 1].v} different paths to the bottom-right.`,
        };
      },
    },
    {
      id: "lcs",
      title: "LONGEST COMMON SUBSEQUENCE",
      dim: "2D",
      blurb: "Length of the longest sequence of letters that appears, in order, in both strings (letters may be skipped).",
      fields: [
        { key: "a", label: "STRING A · ROWS", kind: "word", minLen: 1, maxLen: 7 },
        { key: "b", label: "STRING B · COLUMNS", kind: "word", minLen: 1, maxLen: 7 },
      ],
      def: { a: "ABCB", b: "BDCAB" },
      rand: (r) => {
        const w = (len) => Array.from({ length: len }, () => "ABCD"[Math.floor(r() * 4)]).join("");
        return { a: w(3 + Math.floor(r() * 3)), b: w(3 + Math.floor(r() * 3)) };
      },
      recipe: (I) => ({
        state: "dp[i][j] = LCS length of A[:i] and B[:j]",
        transition: "if A[i−1] = B[j−1]: dp[i−1][j−1] + 1, else max(dp[i−1][j], dp[i][j−1])",
        base: "row 0 and column 0 are 0 (pre-filled: empty prefix)",
        order: "row by row, left → right",
        answer: `dp[${I.a.length}][${I.b.length}] · O(m × n)`,
      }),
      code: [
        "def lcs(a, b):",
        "    m, n = len(a), len(b)",
        "    dp = [[0] * (n + 1) for _ in range(m + 1)]   # BASE: empty prefix -> 0",
        "    for i in range(1, m + 1):                    # ORDER: row by row",
        "        for j in range(1, n + 1):",
        "            if a[i - 1] == b[j - 1]:",
        "                dp[i][j] = dp[i - 1][j - 1] + 1  # match: extend the diagonal",
        "            else:",
        "                dp[i][j] = max(dp[i - 1][j],     # drop a letter of a",
        "                               dp[i][j - 1])     # drop a letter of b",
        "    return dp[m][n]                              # ANSWER",
      ].join("\n"),
      build(I) {
        const a = I.a;
        const b = I.b;
        const m = a.length;
        const n = b.length;
        const grid = [];
        for (let i = 0; i <= m; i++) {
          const row = [];
          for (let j = 0; j <= n; j++) {
            const x = dcell(i, j, `dp[${i}][${j}]`);
            if (i === 0 || j === 0) {
              x.base = x.given = true;
              x.v = 0;
              x.f = `dp[${i}][${j}] = 0 · BASE: LCS with an empty prefix is 0`;
              x.fx = "0";
            } else {
              x.deps = [
                [i - 1, j],
                [i, j - 1],
                [i - 1, j - 1],
              ];
              x.hdr = ["r" + i, "c" + j];
              if (a[i - 1] === b[j - 1]) {
                x.uses = [[i - 1, j - 1]];
                x.win = x.uses.slice();
                x.v = grid[i - 1][j - 1].v + 1;
                x.f = `'${a[i - 1]}' = '${b[j - 1]}' → dp[${i}][${j}] = dp[${i - 1}][${j - 1}] + 1`;
                x.fx = `${grid[i - 1][j - 1].v} + 1`;
              } else {
                const up = grid[i - 1][j].v;
                const left = row[j - 1].v;
                x.uses = [
                  [i - 1, j],
                  [i, j - 1],
                ];
                x.v = Math.max(up, left);
                x.win = up > left ? [[i - 1, j]] : left > up ? [[i, j - 1]] : x.uses.slice();
                x.f = `'${a[i - 1]}' ≠ '${b[j - 1]}' → dp[${i}][${j}] = max(dp[${i - 1}][${j}], dp[${i}][${j - 1}])`;
                x.fx = `max(${up}, ${left})`;
              }
            }
            row.push(x);
          }
          grid.push(row);
        }
        return {
          kind: "2d",
          grid,
          colHead: ["∅"].concat(b.split("")),
          rowHead: ["∅"].concat(a.split("")),
          idxLabel: "A\\B",
          answer: [m, n],
          answerText: `dp[${m}][${n}] = ${grid[m][n].v}: the longest common subsequence has length ${grid[m][n].v}.`,
        };
      },
    },
  ];
  function parseField(f, raw) {
    const s = String(raw).trim();
    if (f.kind === "int") {
      if (!/^-?\d+$/.test(s)) throw new Error(`${f.label}: type a whole number.`);
      const v = parseInt(s, 10);
      if (v < f.min || v > f.max) throw new Error(`${f.label}: keep it between ${f.min} and ${f.max}.`);
      return v;
    }
    if (f.kind === "ints") {
      const parts = s.replace(/[[\]]/g, " ").split(/[\s,]+/).filter(Boolean);
      if (parts.some((p) => !/^-?\d+$/.test(p))) throw new Error(`${f.label}: whole numbers separated by commas.`);
      let v = parts.map((p) => parseInt(p, 10));
      if (f.unique) v = Array.from(new Set(v));
      if (v.length < f.minLen || v.length > f.maxLen) throw new Error(`${f.label}: use ${f.minLen}–${f.maxLen} numbers.`);
      if (v.some((x) => x < f.min || x > f.max)) throw new Error(`${f.label}: each value between ${f.min} and ${f.max}.`);
      return v;
    }
    const w = s.toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z]*$/.test(w)) throw new Error(`${f.label}: letters A–Z only.`);
    if (w.length < f.minLen || w.length > f.maxLen) throw new Error(`${f.label}: ${f.minLen}–${f.maxLen} letters.`);
    return w;
  }
  function parseCellVal(raw) {
    const s = String(raw).trim().toLowerCase();
    if (["∞", "inf", "infinity", "i", "oo", "x"].includes(s)) return Infinity;
    if (/^[+-]?\d+$/.test(s)) return parseInt(s, 10);
    return NaN;
  }

  function renderDP(root, ctx, params) {
    RS("dp");
    const first = DP.find((p) => p.id === params.p) || DP.find((p) => p.id === SESSION.dp.pid) || DP[0];
    let S = null;
    const picker = h("div", { class: "dp-picker" });
    const titleBox = h("div", { class: "dp-head" });
    const fieldsBox = h("div", { class: "dp-fields" });
    const fieldErr = h("div", { class: "dp-ferr", role: "alert" });
    const recipeBox = h("div", { class: "dp-recipe" });
    const codeBox = h("details", { class: "card card--flat dp-code" });
    const hud = h("div", { class: "dp-hud" });
    const chipsBox = h("div", { class: "dp-chips" });
    const wrap = h("div", { class: "dp-wrap" });
    const scroller = h("div", { class: "dp-scroll" }, wrap);
    const peek = h("div", { class: "dp-peek" });
    const target = h("div", { class: "dp-target" }, "dp[?] =");
    const input = h("input", { class: "dp-in", inputmode: "numeric", autocomplete: "off", spellcheck: "false", "aria-label": "Value for the selected cell" });
    const enterBtn = h("button", { class: "btn btn--sm", onclick: () => submit() }, "ENTER ↵");
    const infBtn = h(
      "button",
      {
        class: "btn btn--dark btn--sm",
        title: "Unreachable amount (∞)",
        onclick: () => {
          input.value = "∞";
          submit();
        },
      },
      "∞",
    );
    const revealBtn = h("button", { class: "btn btn--ghost btn--sm", onclick: () => revealCell() }, "REVEAL CELL");
    const autoBtn = h("button", { class: "btn btn--ghost btn--sm", onclick: () => toggleAuto(), title: "Plays the table for you — no XP" }, "WATCH MODE");
    const fb = h("div", { class: "dp-fb", "aria-live": "polite" });
    const doneBox = h("div", { class: "dp-done hidden" });
    const board = h("div", { class: "card card--deep dp-board" }, chipsBox, scroller, peek);
    const arrows = sv(
      "svg",
      { class: "dp-arrows", "aria-hidden": "true" },
      sv(
        "defs",
        null,
        ["w", "d", "h"].map((k) => sv("marker", { id: "dpah-" + k, viewBox: "0 0 10 10", refX: "7", refY: "5", markerWidth: "6", markerHeight: "6", orient: "auto-start-reverse" }, sv("path", { d: "M0,0 L10,5 L0,10 z", class: "dp-ah dp-ah--" + k }))),
      ),
    );
    const loadBtn = h("button", { class: "btn btn--dark btn--sm", onclick: () => applyFields() }, "LOAD TABLE");
    const randBtn = h(
      "button",
      {
        class: "btn btn--sm",
        onclick: () => {
          sfx("whoosh");
          load(S.P, S.P.rand(Math.random));
        },
      },
      "RANDOMISE",
    );

    root.appendChild(labHeader("dp"));
    root.appendChild(h("p", { class: "lead rg-lead" }, isCoarse() ? "Fill the table by hand. Tap any cell whose inputs are already filled, type your prediction and tap ENTER. REVEAL only unlocks after a guess. A wrong value lights up the cells its transition reads; once the table is full, tap any cell to see where its value came from." : "Fill the table by hand. Pick any cell whose inputs are already filled, type your prediction and press Enter. REVEAL only unlocks after a guess. A wrong value lights up the cells its transition reads; hover any filled cell to see where its value came from."));
    root.appendChild(picker);
    root.appendChild(
      h(
        "div",
        { class: "dp-grid" },
        h(
          "div",
          { class: "dp-side" },
          h("div", { class: "card card--flat" }, h("div", { class: "label label--red" }, "INPUT"), fieldsBox, fieldErr, h("div", { class: "row dp-inbtns" }, randBtn, loadBtn)),
          h("div", { class: "card card--flat dp-recipecard" }, h("div", { class: "label label--amber" }, "THE RECIPE"), recipeBox),
          codeBox,
        ),
        h("div", { class: "dp-main" }, titleBox, hud, board, h("div", { class: "dp-entry" }, target, input, enterBtn, infBtn, h("span", { class: "rg-grow" }), revealBtn, autoBtn), fb, doneBox),
      ),
    );

    const key = (c) => c.r + ":" + c.c;
    const cellAt = (r, c) => (S.M.grid[r] ? S.M.grid[r][c] : null);
    const isFilled = (c) => !!c && (c.given || S.filled.has(key(c)));
    const isReady = (c) => c.deps.every(([r, cc]) => isFilled(cellAt(r, cc)));
    const isAns = (c) => c.r === S.M.answer[0] && c.c === S.M.answer[1];

    function load(P, I) {
      if (S) stopAuto();
      SESSION.dp.pid = P.id;
      SESSION.dp.inputs[P.id] = clone(I);
      const M = P.build(I);
      M.order = [];
      M.grid.forEach((row) => row.forEach((c) => !c.given && M.order.push(c)));
      S = { P, I, M, filled: new Map(), miss: new Map(), firstOK: 0, you: 0, reveals: 0, autoUsed: false, auto: false, autoT: 0, t0: 0, tEnd: 0, phase: "fill", ansTries: 0, sel: null, els: new Map(), depSet: new Set(), hdrSet: new Set(), hint: null, hot: null, clockT: 0 };
      input.disabled = false;
      autoBtn.textContent = "WATCH MODE";
      renderPicker();
      renderFields();
      renderRecipe("state");
      codeBox.replaceChildren(h("summary", null, h("span", { class: "label" }, "BOTTOM-UP PYTHON · THE SAME RECIPE AS CODE")), OPT.ui.code(P.code));
      titleBox.replaceChildren(h("div", { class: "row", style: { gap: "10px" } }, h("span", { class: "chip chip--cyan" }, P.dim), h("div", { class: "h3" }, P.title)), h("p", { class: "muted dp-blurb" }, P.blurb));
      chipsBox.replaceChildren(...(M.chips ? [h("span", { class: "label" }, "COINS"), ...M.chips.map((v) => h("span", { class: "dp-coin" }, v))] : []));
      chipsBox.classList.toggle("hidden", !M.chips);
      infBtn.classList.toggle("hidden", P.id !== "coin");
      buildTable();
      doneBox.classList.add("hidden");
      doneBox.replaceChildren();
      fbMsg("info", "STEP 1 · STATE", "Read the STATE line, then start with the BASE cells. " + (M.kind === "2d" ? "Here the base row and column are pre-filled for you." : "They need no other cells."));
      select(firstReady(), true);
      renderHud();
    }

    function renderPicker() {
      const probs = RS("dp").probs;
      picker.replaceChildren(
        ...DP.map((P) => {
          const r = probs[P.id];
          return h(
            "button",
            {
              class: "dp-pick" + (S && S.P === P ? " on" : ""),
              onclick: () => {
                if (S && S.P === P) return;
                sfx("select");
                load(P, SESSION.dp.inputs[P.id] || clone(P.def));
              },
              onmouseenter: () => sfx("hover"),
            },
            h("span", { class: "dp-pick-dim" }, P.dim),
            h("span", { class: "dp-pick-name" }, P.title),
            h("span", { class: "dp-pick-best" + (r && r.clears ? " mint" : "") }, r && r.clears ? `✓ ×${r.clears} · BEST ${Math.round((r.bestAcc || 0) * 100)}%` + (r.bestTime != null ? " · " + U.fmtClock(r.bestTime) : "") : "NOT CLEARED"),
          );
        }),
      );
    }
    function renderFields() {
      fieldErr.textContent = "";
      fieldsBox.replaceChildren(
        ...S.P.fields.map((f) => {
          const val = S.I[f.key];
          const inp = h("input", {
            class: "input dp-field",
            "data-key": f.key,
            value: f.kind === "ints" ? val.join(", ") : String(val),
            inputmode: f.kind === "int" ? "numeric" : "text",
            autocomplete: "off",
            spellcheck: "false",
            onkeydown: (e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyFields();
              }
            },
          });
          const range = f.kind === "word" ? ` (${f.minLen}–${f.maxLen} letters)` : f.kind === "ints" ? ` (${f.minLen}–${f.maxLen} values, ${f.min}–${f.max})` : ` (${f.min}–${f.max})`;
          return h("label", { class: "dp-flabel" }, h("span", { class: "label" }, f.label, h("span", { class: "dim" }, range)), inp);
        }),
      );
    }
    function applyFields() {
      const I = {};
      try {
        S.P.fields.forEach((f) => {
          I[f.key] = parseField(f, fieldsBox.querySelector(`[data-key="${f.key}"]`).value);
        });
      } catch (e) {
        fieldErr.textContent = e.message;
        sfx("wrong");
        return;
      }
      sfx("whoosh");
      load(S.P, I);
    }
    function renderRecipe(hot) {
      if (hot !== undefined) S.hot = hot;
      const R = S.P.recipe(S.I);
      const rows = [
        ["state", "STATE", R.state],
        ["transition", "TRANSITION", R.transition],
        ["base", "BASE", R.base],
        ["order", "ORDER", R.order],
        ["answer", "ANSWER", R.answer],
      ];
      recipeBox.replaceChildren(
        ...rows.map(([id, lbl, txt], i) => h("div", { class: "dp-rstep" + (S.hot === id ? " is-hot" : ""), "data-step": id }, h("span", { class: "dp-rnum" }, String(i + 1)), h("div", null, h("div", { class: "dp-rlbl" }, lbl), h("div", { class: "dp-rtxt" }, txt)))),
      );
    }
    function flashRecipe(id) {
      const el = recipeBox.querySelector(`[data-step="${id}"]`);
      if (el) restartAnim(el, "is-flash");
    }

    /* ---------- table ---------- */
    function cellBtn(c) {
      const b = h(
        "button",
        {
          class: "dp-cell",
          "aria-label": c.name,
          onclick: () => clickCell(c),
          onmouseenter: () => hoverCell(c),
          onmouseleave: () => hoverCell(null),
        },
        h("span", { class: "dp-v" }),
      );
      S.els.set(key(c), b);
      return b;
    }
    function buildTable() {
      const M = S.M;
      const t = h("table", { class: "dp-table dp-table--" + M.kind });
      if (M.kind === "1d") {
        t.appendChild(h("thead", null, h("tr", null, h("th", { class: "dp-corner" }, M.idxLabel), M.colHead.map((x) => h("th", { class: "dp-ch" }, x)))));
        const tb = h("tbody");
        if (M.topRow) tb.appendChild(h("tr", { class: "dp-toprow" }, h("th", { class: "dp-rh" }, M.topLabel), M.topRow.map((v, c) => h("td", null, h("span", { class: "dp-hdr", "data-h": "t" + c }, v)))));
        tb.appendChild(h("tr", null, h("th", { class: "dp-rh" }, "dp"), M.grid[0].map((c) => h("td", null, cellBtn(c)))));
        t.appendChild(tb);
      } else {
        t.appendChild(h("thead", null, h("tr", null, h("th", { class: "dp-corner" }, M.idxLabel), M.colHead.map((x, c) => h("th", { class: "dp-ch" }, h("span", { class: "dp-hdr", "data-h": "c" + c }, x))))));
        t.appendChild(h("tbody", null, M.grid.map((row, r) => h("tr", null, h("th", { class: "dp-rh" }, h("span", { class: "dp-hdr", "data-h": "r" + r }, M.rowHead[r])), row.map((c) => h("td", null, cellBtn(c)))))));
      }
      wrap.replaceChildren(t, arrows);
      clearArrows();
      refresh();
    }
    function refresh() {
      const sel = S.sel;
      S.M.grid.forEach((row) =>
        row.forEach((c) => {
          const el = S.els.get(key(c));
          if (!el) return;
          const how = S.filled.get(key(c));
          let cls = "dp-cell";
          if (c.given) cls += " is-given";
          else if (how) cls += " is-filled is-" + how;
          else cls += isReady(c) ? " is-ready" : " is-locked";
          if (c.base) cls += " is-base";
          if (sel === c) cls += " is-sel";
          if (S.depSet.has(key(c))) cls += " is-dep";
          if (S.phase === "done" && isAns(c)) cls += " is-ans";
          if (S.phase === "answer") cls += " is-pickable";
          if (el._cls !== cls) {
            el.className = cls;
            el._cls = cls;
          }
          const txt = isFilled(c) ? fmtV(c.v) : sel === c && S.phase === "fill" ? "?" : "";
          if (el._txt !== txt) {
            el.firstChild.textContent = txt;
            el._txt = txt;
          }
        }),
      );
      wrap.querySelectorAll(".dp-hdr").forEach((x) => x.classList.toggle("is-ref", S.hdrSet.has(x.getAttribute("data-h"))));
    }
    function clearArrows() {
      Array.from(arrows.querySelectorAll("path.dp-ar")).forEach((p) => p.remove());
    }
    function drawArrows(c, mode) {
      clearArrows();
      if (!c || !c.uses.length) return;
      const wr = wrap.getBoundingClientRect();
      arrows.setAttribute("width", wrap.scrollWidth);
      arrows.setAttribute("height", wrap.scrollHeight);
      const tel = S.els.get(key(c));
      if (!tel) return;
      const tr = tel.getBoundingClientRect();
      const tx = tr.left - wr.left + tr.width / 2;
      const ty = tr.top - wr.top + tr.height / 2;
      c.uses.forEach(([r, cc]) => {
        const el = S.els.get(r + ":" + cc);
        if (!el) return;
        const rr = el.getBoundingClientRect();
        const sx = rr.left - wr.left + rr.width / 2;
        const sy = rr.top - wr.top + rr.height / 2;
        const dx = tx - sx;
        const dy = ty - sy;
        const d = Math.hypot(dx, dy) || 1;
        const ux = dx / d;
        const uy = dy / d;
        const x1 = sx + ux * 12;
        const y1 = sy + uy * 12;
        const x2 = tx - ux * 15;
        const y2 = ty - uy * 15;
        let nx = -uy;
        let ny = ux;
        if (Math.abs(dy) < 2) {
          nx = 0;
          ny = -1;
        } else if (ny > 0) {
          nx = -nx;
          ny = -ny;
        }
        const bend = Math.min(40, d * (Math.abs(dy) < 2 ? 0.32 : 0.18));
        const qx = (x1 + x2) / 2 + nx * bend;
        const qy = (y1 + y2) / 2 + ny * bend;
        const win = c.win.some(([a, b]) => a === r && b === cc);
        const k = mode === "hint" ? "h" : win ? "w" : "d";
        arrows.appendChild(sv("path", { class: "dp-ar dp-ar--" + k, d: `M${x1.toFixed(1)},${y1.toFixed(1)} Q${qx.toFixed(1)},${qy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`, "marker-end": `url(#dpah-${k})` }));
      });
    }
    function hoverCell(c) {
      if (!S) return;
      if (c && isFilled(c)) {
        drawArrows(c, "peek");
        peek.replaceChildren(h("code", null, c.f + (c.fx && !c.given && c.uses.length ? "  =  " + c.fx + "  =  " + fmtV(c.v) : "")));
        S.hdrSet = new Set(c.hdr);
        refresh();
      } else {
        peek.replaceChildren();
        if (S.hint) {
          drawArrows(S.hint, "hint");
          S.hdrSet = new Set(S.hint.hdr);
        } else {
          clearArrows();
          S.hdrSet = new Set();
        }
        refresh();
      }
    }
    function scrollToCell(c) {
      const el = S.els.get(key(c));
      if (!el) return;
      const r = el.getBoundingClientRect();
      const sr = scroller.getBoundingClientRect();
      if (r.left < sr.left + 12) scroller.scrollLeft -= sr.left + 12 - r.left;
      else if (r.right > sr.right - 12) scroller.scrollLeft += r.right - sr.right + 12;
    }

    /* ---------- selection & entry ---------- */
    function firstReady() {
      return S.M.order.find((c) => !isFilled(c) && isReady(c)) || null;
    }
    function nextReady(from, dir) {
      const O = S.M.order;
      const n = O.length;
      let i = from ? O.indexOf(from) : -1;
      for (let k = 0; k < n; k++) {
        i = (i + dir + n) % n;
        const c = O[i];
        if (!isFilled(c) && isReady(c)) return c;
      }
      return null;
    }
    function select(c, quiet) {
      S.sel = c;
      S.hint = null;
      S.depSet.clear();
      S.hdrSet = new Set();
      clearArrows();
      if (c) {
        target.textContent = c.name + " =";
        renderRecipe(c.base ? "base" : "transition");
        scrollToCell(c);
        if (isFilled(c)) peek.replaceChildren(h("code", null, c.f + (c.fx && !c.given && c.uses.length ? "  =  " + c.fx + "  =  " + fmtV(c.v) : "")));
      } else target.textContent = S.phase === "answer" ? "ANSWER?" : "dp[?] =";
      input.value = "";
      refresh();
      if (!quiet && S.phase === "fill") input.focus({ preventScroll: true });
    }
    function moveSel(dr, dc) {
      if (!S.sel) return select(firstReady());
      const c = cellAt(S.sel.r + dr, S.sel.c + dc);
      if (c) {
        sfx("tick");
        select(c);
      }
    }
    function fbMsg(kind, title, msg) {
      fb.className = "dp-fb dp-fb--" + kind;
      fb.replaceChildren(h("span", { class: "label " + (kind === "good" ? "label--mint" : kind === "bad" ? "label--red" : kind === "warn" ? "label--amber" : "label--cyan") }, title), h("span", { class: "dp-fbmsg" }, msg));
      restartAnim(fb, "is-in");
    }
    function lockedMsg(c) {
      const missing = c.deps.filter(([r, cc]) => !isFilled(cellAt(r, cc))).map(([r, cc]) => cellAt(r, cc));
      S.depSet = new Set(missing.map(key));
      refresh();
      flashRecipe("order");
      sfx("tick");
      fbMsg("warn", "ORDER!", `${c.name} reads ${missing.map((x) => x.name).join(" and ")}, and they're still empty. Fill the smaller states first.`);
    }
    function startClock() {
      if (S.t0) return;
      S.t0 = Date.now();
      const tick = () => {
        if (!S.t0 || S.tEnd) return;
        renderHud();
        S.clockT = ctx.timeout(tick, 500);
      };
      tick();
    }
    function submit() {
      if (!S || S.auto) return;
      if (S.phase === "answer") {
        fbMsg("info", "STEP 5 · ANSWER", "The table is full. Click the cell that answers the original question.");
        return;
      }
      if (S.phase !== "fill") return;
      const c = S.sel;
      if (!c) return;
      if (isFilled(c)) {
        const nx = nextReady(c, 1);
        if (nx) select(nx);
        return;
      }
      if (!isReady(c)) {
        lockedMsg(c);
        return;
      }
      const raw = input.value.trim();
      const v = parseCellVal(raw);
      if (raw === "" || Number.isNaN(v)) {
        restartAnim(input, "is-shake");
        fbMsg("bad", "TYPE A NUMBER", S.P.id === "coin" ? "Whole numbers, or ∞ (type inf) for amounts that can't be made." : "Whole numbers only.");
        return;
      }
      startClock();
      const k = key(c);
      if (v === c.v) {
        const clean = !S.miss.has(k);
        if (clean) S.firstOK++;
        S.you++;
        S.filled.set(k, "you");
        sfx("correct");
        S.hint = null;
        S.depSet.clear();
        S.hdrSet = new Set();
        clearArrows();
        refresh();
        restartAnim(S.els.get(k).firstChild, "is-pop");
        fbMsg("good", clean ? "CORRECT" : "GOT IT", c.f + (c.fx && c.uses.length ? "  =  " + c.fx + "  =  " + fmtV(c.v) : ""));
        afterFill(c);
      } else {
        const n = (S.miss.get(k) || 0) + 1;
        S.miss.set(k, n);
        sfx("wrong");
        restartAnim(S.els.get(k), "is-miss");
        S.hint = c;
        S.depSet = new Set(c.uses.map(([r, cc]) => r + ":" + cc));
        S.hdrSet = new Set(c.hdr);
        refresh();
        drawArrows(c, "hint");
        let extra = "";
        if (S.P.id === "coin" && v === -1) extra = " Inside the table, impossible amounts are ∞. −1 is only how the final answer gets reported.";
        const body = c.base ? "That's a BASE case: " + c.f : "Check the TRANSITION: " + c.f + (n >= 2 && c.fx ? "  =  " + c.fx : "") + ". The highlighted cells are the ones it reads.";
        fbMsg("bad", `NOT ${fmtV(v)}`, body + extra);
        input.select();
      }
      renderHud();
    }
    function afterFill(c) {
      if (S.M.order.every(isFilled)) {
        if (S.autoUsed) complete(true);
        else enterAnswer();
        return;
      }
      const nx = nextReady(c, 1);
      select(nx || firstReady());
    }
    function revealCell() {
      if (!S || S.phase !== "fill" || S.auto) return;
      let c = S.sel;
      if (!c || isFilled(c)) c = firstReady();
      if (!c) return;
      if (!isReady(c)) {
        lockedMsg(c);
        return;
      }
      if (!S.miss.has(key(c))) {
        // predict-first: a reveal only comes after your own guess — even a wrong guess makes the answer stick
        select(c, true);
        restartAnim(input, "is-shake");
        fbMsg("info", "GUESS FIRST", "Type your best guess for " + c.name + " and press Enter. Even a wrong guess makes the reveal stick — REVEAL unlocks after it.");
        input.focus({ preventScroll: true });
        return;
      }
      startClock();
      const k = key(c);
      S.filled.set(k, "rev");
      S.reveals++;
      S.miss.set(k, (S.miss.get(k) || 0) + 1);
      sfx("whoosh");
      S.sel = c;
      S.hint = null;
      S.depSet.clear();
      refresh();
      restartAnim(S.els.get(k).firstChild, "is-pop");
      drawArrows(c, "peek");
      fbMsg("warn", "REVEALED", c.f + (c.fx && c.uses.length ? "  =  " + c.fx + "  =  " + fmtV(c.v) : "  =  " + fmtV(c.v)));
      renderHud();
      ctx.timeout(() => S && S.phase === "fill" && afterFill(c), 650);
    }
    function toggleAuto() {
      if (!S || S.phase !== "fill") return;
      if (S.auto) return stopAuto();
      sfx("click");
      S.auto = true;
      S.autoUsed = true;
      autoBtn.textContent = "STOP";
      startClock();
      const stepAuto = () => {
        if (!S.auto) return;
        const c = firstReady();
        if (!c) {
          stopAuto();
          if (S.M.order.every(isFilled)) complete(true);
          return;
        }
        S.filled.set(key(c), "auto");
        S.sel = c;
        S.depSet.clear();
        refresh();
        restartAnim(S.els.get(key(c)).firstChild, "is-pop");
        scrollToCell(c);
        drawArrows(c, "peek");
        renderRecipe(c.base ? "base" : "transition");
        fbMsg("info", "WATCH MODE", c.f + (c.fx && c.uses.length ? "  =  " + c.fx + "  =  " + fmtV(c.v) : ""));
        sfx("tick");
        renderHud();
        S.autoT = ctx.timeout(stepAuto, 420);
      };
      stepAuto();
    }
    function stopAuto() {
      if (!S) return;
      S.auto = false;
      ctx.clear(S.autoT);
      autoBtn.textContent = "WATCH MODE";
    }
    function enterAnswer() {
      S.phase = "answer";
      S.sel = null;
      input.disabled = true;
      target.textContent = "ANSWER?";
      S.depSet.clear();
      clearArrows();
      refresh();
      renderRecipe("answer");
      flashRecipe("answer");
      sfx("lock");
      fbMsg("info", "STEP 5 · ANSWER", "Table full. Now click the cell that answers the original question.");
    }
    function clickCell(c) {
      if (!S || S.auto) return;
      if (S.phase === "answer") {
        if (isAns(c)) {
          sfx("correct");
          gainXP(5, "range: dp answer", S.els.get(key(c)));
          complete(false);
        } else {
          S.ansTries++;
          sfx("wrong");
          restartAnim(S.els.get(key(c)), "is-miss");
          fbMsg("bad", "NOT THAT ONE", S.ansTries >= 2 ? "The recipe's ANSWER line says where it is: " + S.P.recipe(S.I).answer : "Which state matches exactly what the problem asked about?");
        }
        return;
      }
      if (S.phase === "done") {
        hoverCell(c);
        return;
      }
      sfx("tick");
      select(c);
    }
    function complete(auto) {
      stopAuto();
      S.phase = "done";
      S.tEnd = Date.now();
      input.disabled = true;
      S.sel = null;
      S.hint = null;
      S.depSet.clear();
      clearArrows();
      refresh();
      renderRecipe("answer");
      const total = S.M.order.length;
      const acc = total ? S.firstOK / total : 1;
      const secs = S.t0 ? (S.tEnd - S.t0) / 1000 : 0;
      const ansEl = S.els.get(S.M.answer[0] + ":" + S.M.answer[1]);
      const again = h(
        "button",
        {
          class: "btn btn--sm",
          onclick: () => {
            sfx("whoosh");
            load(S.P, S.P.rand(Math.random));
          },
        },
        "RANDOMISE & GO AGAIN",
      );
      const nextP = DP[(DP.indexOf(S.P) + 1) % DP.length];
      const next = h(
        "button",
        {
          class: "btn btn--dark btn--sm",
          onclick: () => {
            sfx("select");
            load(nextP, SESSION.dp.inputs[nextP.id] || clone(nextP.def));
          },
        },
        "NEXT: " + nextP.title + " →",
      );
      if (auto || S.autoUsed) {
        sfx("lock");
        doneBox.replaceChildren(h("div", { class: "label label--cyan" }, "WATCHED · NO PREDICTIONS"), h("p", { class: "dp-anstxt" }, S.M.answerText), h("p", { class: "muted" }, "No XP for a table you watched. Hit RANDOMISE and fill one yourself."), h("div", { class: "row", style: { gap: "10px" } }, again, next));
        doneBox.classList.remove("hidden");
        fbMsg("info", "ANSWER", S.M.answerText);
        renderHud();
        return;
      }
      const gain = 20 + Math.round(20 * acc);
      const prev = RS("dp").probs[S.P.id] || {};
      const pbAcc = prev.bestAcc == null || acc > prev.bestAcc;
      const pbTime = S.reveals === 0 && secs > 0 && (prev.bestTime == null || secs < prev.bestTime);
      const pid = S.P.id;
      const you = S.you;
      RSet("dp", (d) => {
        d.tables++;
        d.cells += you;
        const r = (d.probs[pid] = d.probs[pid] || { clears: 0 });
        r.clears = (r.clears || 0) + 1;
        if (pbAcc) r.bestAcc = acc;
        if (pbTime) r.bestTime = Math.round(secs * 10) / 10;
        r.last = Date.now();
      });
      gainXP(gain, "range: dp table", ansEl || board);
      OPT.player.log("range");
      sfx("match");
      burstAt(board);
      award("range_dp_first", "TABLE TURNER", "Filled your first DP table by hand.");
      if (DP.every((p) => (RS("dp").probs[p.id] || {}).clears)) award("range_dp_all", "FULL RECIPE", "Cleared all five DP tables.");
      if (acc === 1 && S.M.kind === "2d" && S.reveals === 0) award("range_dp_clean", "CLEAN SWEEP", "A 2D table with every cell right on the first try.");
      const st = (v, l, cls) => h("div", { class: "stat" }, h("div", { class: "stat-v " + (cls || "") }, v), h("div", { class: "stat-l" }, l));
      doneBox.replaceChildren(
        h("div", { class: "row row--between" }, h("div", { class: "dp-donetitle" }, "TABLE CLEARED"), h("div", { class: "row", style: { gap: "8px" } }, pbAcc && prev.bestAcc != null ? h("span", { class: "chip chip--mint" }, "NEW BEST ACCURACY") : null, pbTime && prev.bestTime != null ? h("span", { class: "chip chip--mint" }, "NEW BEST TIME") : null)),
        h("div", { class: "dp-donestats" }, st(U.fmtClock(secs), "TIME"), st(Math.round(acc * 100) + "%", "FIRST-TRY ACCURACY", acc === 1 ? "mint" : ""), st(`${you}/${total}`, "CELLS BY YOU"), st("+" + (gain + 5), "XP", "mint")),
        h("p", { class: "dp-anstxt" }, S.M.answerText),
        h("div", { class: "row", style: { gap: "10px" } }, again, next),
      );
      doneBox.classList.remove("hidden");
      restartAnim(doneBox, "is-in");
      fbMsg("good", "ANSWER", S.M.answerText);
      renderPicker();
      renderHud();
    }
    function renderHud() {
      const total = S.M.order.length;
      const done = S.M.order.filter(isFilled).length;
      const tried = S.M.order.filter((c) => S.miss.has(key(c)) || S.filled.has(key(c))).length;
      const secs = S.t0 ? ((S.tEnd || Date.now()) - S.t0) / 1000 : 0;
      const best = RS("dp").probs[S.P.id];
      const st = (v, l, cls) => h("div", { class: "dp-hs" }, h("b", { class: cls || "" }, v), h("span", null, l));
      hud.replaceChildren(
        st(U.fmtClock(secs), "TIME"),
        st(tried ? Math.round((100 * S.firstOK) / tried) + "%" : "—", "FIRST-TRY"),
        st(`${done}/${total}`, "CELLS"),
        st(best && best.bestTime != null ? U.fmtClock(best.bestTime) : "—", "BEST TIME"),
        h("div", { class: "dp-hbar" }, bar(total ? done / total : 0, "var(--mint)", "bar--thin")),
      );
    }

    /* ---------- keyboard ---------- */
    ctx.on(input, "keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submit();
      } else if (e.key === "Tab") {
        e.preventDefault();
        const c = nextReady(S.sel, e.shiftKey ? -1 : 1);
        if (c) {
          sfx("tick");
          select(c);
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        moveSel(0, -1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        moveSel(0, 1);
      } else if (e.key === "ArrowUp" && S.M.kind === "2d") {
        e.preventDefault();
        moveSel(-1, 0);
      } else if (e.key === "ArrowDown" && S.M.kind === "2d") {
        e.preventDefault();
        moveSel(1, 0);
      } else if (e.key === "Escape") input.value = "";
    });
    ctx.on(document, "keydown", (e) => {
      if (!S || isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".modal-wrap")) return;
      if (S.phase === "fill" && /^[0-9]$/.test(e.key) && S.sel) {
        input.focus({ preventScroll: true });
      }
    });
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => {
        if (S && S.hint) drawArrows(S.hint, "hint");
      });
      ro.observe(scroller);
      ctx.add(() => ro.disconnect());
    }
    load(first, SESSION.dp.inputs[first.id] || clone(first.def));
  }

  /* ================================================================== *
   * 03 · BREAK THE GREEDY                                                *
   * ================================================================== */
  const GR = {
    coinGreedy(coins, amount) {
      const cs = Array.from(new Set(coins)).sort((a, b) => b - a);
      let rem = amount;
      const used = [];
      const log = [];
      for (const c of cs) {
        let k = 0;
        while (rem >= c) {
          rem -= c;
          used.push(c);
          k++;
        }
        if (k) log.push(`take ${k}× ${c} → ${rem} left`);
      }
      if (rem) log.push(`stuck: ${rem} left and no coin fits`);
      return { ok: rem === 0, count: used.length, used, rem, log };
    },
    coinOptimal(coins, amount) {
      const cs = Array.from(new Set(coins)).sort((a, b) => a - b);
      const dp = new Array(amount + 1).fill(Infinity);
      const last = new Array(amount + 1).fill(0);
      dp[0] = 0;
      for (let a = 1; a <= amount; a++) {
        for (const c of cs) {
          if (c <= a && dp[a - c] + 1 < dp[a]) {
            dp[a] = dp[a - c] + 1;
            last[a] = c;
          }
        }
      }
      if (dp[amount] === Infinity) return { ok: false, count: Infinity, used: [] };
      const used = [];
      for (let a = amount; a > 0; a -= last[a]) used.push(last[a]);
      used.sort((x, y) => y - x);
      return { ok: true, count: dp[amount], used };
    },
    overlap: (a, b) => a.s < b.e && b.s < a.e,
    /** strategies: start | short | conf | end — returns picked intervals (with original index .i) in pick order */
    ivGreedy(ivs, strat) {
      const L = ivs.map((v, i) => ({ s: v.s, e: v.e, i }));
      const chosen = [];
      if (strat === "conf") {
        let rem = L.slice();
        while (rem.length) {
          let best = null;
          let bc = Infinity;
          for (const x of rem) {
            let c = 0;
            for (const y of rem) if (y !== x && GR.overlap(x, y)) c++;
            if (c < bc || (c === bc && (x.s < best.s || (x.s === best.s && (x.e < best.e || (x.e === best.e && x.i < best.i)))))) {
              best = x;
              bc = c;
            }
          }
          chosen.push(best);
          rem = rem.filter((y) => y !== best && !GR.overlap(y, best));
        }
        return chosen;
      }
      const keyOf = strat === "start" ? (x) => [x.s, x.e, x.i] : strat === "short" ? (x) => [x.e - x.s, x.s, x.i] : (x) => [x.e, x.s, x.i];
      const order = L.slice().sort((a, b) => {
        const ka = keyOf(a);
        const kb = keyOf(b);
        for (let t = 0; t < ka.length; t++) if (ka[t] !== kb[t]) return ka[t] - kb[t];
        return 0;
      });
      for (const x of order) if (chosen.every((y) => !GR.overlap(x, y))) chosen.push(x);
      return chosen;
    },
    /** max set of non-overlapping intervals via DP over intervals sorted by end */
    ivOptimal(ivs) {
      const L = ivs.map((v, i) => ({ s: v.s, e: v.e, i })).sort((a, b) => a.e - b.e || a.s - b.s || a.i - b.i);
      const n = L.length;
      const dp = new Array(n + 1).fill(0);
      const p = new Array(n).fill(0);
      for (let j = 0; j < n; j++) {
        let k = j - 1;
        while (k >= 0 && L[k].e > L[j].s) k--;
        p[j] = k + 1;
      }
      for (let j = 1; j <= n; j++) dp[j] = Math.max(dp[j - 1], 1 + dp[p[j - 1]]);
      const pick = [];
      let j = n;
      while (j > 0) {
        if (1 + dp[p[j - 1]] > dp[j - 1]) {
          pick.push(L[j - 1]);
          j = p[j - 1];
        } else j--;
      }
      return pick.reverse();
    },
    jumpGreedy(nums) {
      const n = nums.length;
      const path = [0];
      let i = 0;
      while (i < n - 1) {
        if (nums[i] <= 0) return { ok: false, jumps: path.length - 1, path, stuck: i };
        i = Math.min(i + nums[i], n - 1);
        path.push(i);
      }
      return { ok: true, jumps: path.length - 1, path };
    },
    jumpBFS(nums) {
      const n = nums.length;
      const dist = new Array(n).fill(-1);
      const par = new Array(n).fill(-1);
      dist[0] = 0;
      const q = [0];
      for (let hd = 0; hd < q.length; hd++) {
        const i = q[hd];
        for (let j = i + 1; j <= Math.min(n - 1, i + nums[i]); j++) {
          if (dist[j] < 0) {
            dist[j] = dist[i] + 1;
            par[j] = i;
            q.push(j);
          }
        }
      }
      if (dist[n - 1] < 0) return { ok: false, jumps: Infinity, path: [] };
      const path = [];
      for (let v = n - 1; v !== -1; v = par[v]) path.push(v);
      return { ok: true, jumps: dist[n - 1], path: path.reverse() };
    },
    knapGreedy(items, W) {
      const order = items.map((it, i) => ({ w: it[0], v: it[1], i })).sort((a, b) => b.v * a.w - a.v * b.w || a.i - b.i);
      let cap = W;
      let val = 0;
      const taken = [];
      const log = [];
      for (const it of order) {
        if (it.w <= cap) {
          cap -= it.w;
          val += it.v;
          taken.push(it.i);
          log.push({ i: it.i, take: true, left: cap });
        } else log.push({ i: it.i, take: false, left: cap });
      }
      return { value: val, weight: W - cap, taken, log };
    },
    knapOptimal(items, W) {
      const n = items.length;
      const dp = Array.from({ length: n + 1 }, () => new Array(W + 1).fill(0));
      for (let k = 1; k <= n; k++) {
        const w = items[k - 1][0];
        const v = items[k - 1][1];
        for (let c = 0; c <= W; c++) {
          dp[k][c] = dp[k - 1][c];
          if (w <= c && dp[k - 1][c - w] + v > dp[k][c]) dp[k][c] = dp[k - 1][c - w] + v;
        }
      }
      const taken = [];
      let c = W;
      for (let k = n; k >= 1; k--) {
        if (dp[k][c] !== dp[k - 1][c]) {
          taken.push(k - 1);
          c -= items[k - 1][0];
        }
      }
      taken.reverse();
      return { value: dp[n][W], weight: taken.reduce((s, i) => s + items[i][0], 0), taken };
    },
  };
  const IV_T = 12;
  const STRATS = [
    {
      id: "start",
      label: "EARLIEST START",
      rule: "Sort by start time (ties: earlier end). Take each interval that doesn't clash with anything already taken.",
      code: "for iv in sorted(intervals, key=lambda iv: (iv[0], iv[1])):",
      hint: "What if the interval that starts first also runs for ages?",
      reveal: [[0, 10], [1, 3], [4, 6], [7, 9]],
    },
    {
      id: "short",
      label: "SHORTEST",
      rule: "Sort by length (ties: earlier start). Take each interval that still fits.",
      code: "for iv in sorted(intervals, key=lambda iv: (iv[1] - iv[0], iv[0])):",
      hint: "A short interval can sit right across the gap between two longer ones.",
      reveal: [[0, 5], [6, 11], [4, 7]],
    },
    {
      id: "conf",
      label: "FEWEST CONFLICTS",
      rule: "Repeatedly take the interval that overlaps the fewest others still in play (ties: earlier start, then earlier end), then discard everything it clashes with.",
      code: "pick = min(alive, key=lambda iv: (conflicts(iv), iv[0], iv[1]))",
      hint: "The hard one. Lay 4 disjoint intervals in a row, then pile overlapping decoys over the joints so a middle interval looks the least crowded.",
      reveal: [[0, 2], [3, 5], [6, 8], [9, 11], [1, 4], [1, 4], [1, 4], [4, 7], [7, 10], [7, 10], [7, 10]],
    },
    {
      id: "end",
      label: "EARLIEST END",
      rule: "Sort by END time (ties: earlier start). Take each interval that still fits.",
      code: "for iv in sorted(intervals, key=lambda iv: (iv[1], iv[0])):",
      hint: "Try anything. Seriously. Try.",
      reveal: null,
    },
  ];
  const BREAKABLE = ["coin", "iv-start", "iv-short", "iv-conf", "jump", "knap"];
  const CHALLENGES = [
    {
      id: "coin",
      tab: "COINS",
      name: "BIGGEST COIN FIRST",
      greedy: "Always grab the largest coin that still fits, then repeat on what's left.",
      truth: "DP over amounts: dp[a] = 1 + min(dp[a − c]). That's the coin table from the DP Lab.",
      mission: "Choose coins and an amount where biggest-first uses MORE coins than needed, or gets stuck.",
      hint: "Greedy is safe for 1 · 5 · 10 · 25. You need a big coin that overshoots a neat pair of medium coins.",
      code: [
        "def greedy_coins(coins, amount):",
        "    used = []",
        "    for c in sorted(coins, reverse=True):   # biggest first",
        "        while amount >= c:",
        "            amount -= c",
        "            used.append(c)",
        "    return used if amount == 0 else None    # None = stuck",
      ].join("\n"),
    },
    {
      id: "iv",
      tab: "INTERVALS",
      name: "PICK THE MOST MEETINGS",
      greedy: "Choose a rule, then keep taking intervals that don't clash (half-open: [1,4) and [4,6) don't touch).",
      truth: "DP over intervals sorted by end finds the true maximum set of non-overlapping intervals.",
      mission: "Draw intervals on the timeline so the chosen rule keeps FEWER intervals than possible.",
      code: "",
    },
    {
      id: "jump",
      tab: "JUMP GAME II",
      name: "ALWAYS JUMP AS FAR AS POSSIBLE",
      greedy: "From index i, always jump the full nums[i] (stop at the last index).",
      truth: "BFS over indices: the fewest jumps that reach the last index.",
      mission: "Build an array where the longest jump lands somewhere worse, or somewhere stuck.",
      hint: "A long jump can land on a tiny number, while a shorter hop lands on a launch pad.",
      reveal: [2, 3, 1, 1, 4],
      code: [
        "def greedy_jumps(nums):",
        "    i, jumps = 0, 0",
        "    while i < len(nums) - 1:",
        "        if nums[i] == 0:",
        "            return None                       # stuck",
        "        i = min(i + nums[i], len(nums) - 1)   # jump as far as possible",
        "        jumps += 1",
        "    return jumps",
      ].join("\n"),
    },
    {
      id: "knap",
      tab: "KNAPSACK",
      name: "BEST VALUE PER KG FIRST",
      greedy: "Sort items by value ÷ weight, then take each one that still fits in the bag.",
      truth: "0/1 knapsack DP over capacity tries every take/skip combination smartly.",
      mission: "Pack a bag where the most 'efficient' item crowds out a better combination.",
      hint: "Make the best-ratio item heavy enough to leave an awkward gap nothing else fits into.",
      reveal: { cap: 5, items: [[1, 6], [2, 10], [3, 12]] },
      code: [
        "def greedy_knapsack(items, cap):            # items: (weight, value)",
        "    total = 0",
        "    for w, v in sorted(items, key=lambda it: it[1] / it[0], reverse=True):",
        "        if w <= cap:",
        "            cap -= w",
        "            total += v",
        "    return total",
      ].join("\n"),
    },
  ];

  function renderGreedy(root, ctx, params) {
    RS("greedy");
    const G = SESSION.greedy;
    const start = CHALLENGES.find((c) => c.id === params.c) || CHALLENGES.find((c) => c.id === G.cid) || CHALLENGES[0];
    const tabs = h("div", { class: "gr-tabs", role: "tablist" });
    const body = h("div", { class: "gr-body" });
    root.appendChild(labHeader("greedy"));
    root.appendChild(h("p", { class: "lead rg-lead" }, "Each tab holds a tempting greedy rule. Feed it inputs. We run the greedy AND a correct algorithm side by side. Make the greedy lose and you've BROKEN it. Small, sneaky inputs work best."));
    root.appendChild(tabs);
    root.appendChild(body);
    let cur = null;
    let cleanup = null;

    const rec = (sid) => RS("greedy").ch[sid] || {};
    function chStatus(ch) {
      if (ch.id === "iv") {
        const k = ["iv-start", "iv-short", "iv-conf"].filter((s) => rec(s).broken).length;
        return { txt: `${k}/3` + (RS("greedy").unbreakable ? " · ★" : ""), cls: k === 3 ? "chip--mint" : k ? "chip--amber" : "" };
      }
      return rec(ch.id).broken ? { txt: "BROKEN", cls: "chip--mint" } : { txt: "INTACT", cls: "" };
    }
    function renderTabs() {
      tabs.replaceChildren(
        ...CHALLENGES.map((ch, i) => {
          const st = chStatus(ch);
          return h(
            "button",
            {
              class: "gr-tab" + (cur === ch ? " on" : ""),
              role: "tab",
              "aria-selected": cur === ch ? "true" : "false",
              onclick: () => {
                if (cur !== ch) {
                  sfx("select");
                  open(ch);
                }
              },
            },
            h("span", { class: "gr-tabnum" }, String(i + 1)),
            h("span", { class: "gr-tabname" }, ch.tab),
            h("span", { class: "chip " + st.cls }, st.txt),
          );
        }),
      );
    }
    function open(ch) {
      if (cleanup) cleanup();
      cleanup = null;
      cur = ch;
      G.cid = ch.id;
      renderTabs();
      body.replaceChildren();
      cleanup = { coin: buildCoins, iv: buildIntervals, jump: buildJump, knap: buildKnap }[ch.id](ch) || null;
    }

    /* ---------- shared pieces ---------- */
    function brief(ch, opts) {
      const box = h("div", { class: "card card--flat gr-brief" });
      const hintBox = h("div", { class: "gr-hint hidden" });
      const fill = () => {
        const o = opts();
        const kids = [
          h("div", { class: "label label--red" }, "THE GREEDY"),
          h("p", { class: "gr-rule" }, o.greedy),
          o.code ? OPT.ui.code(o.code) : null,
          h("div", { class: "label label--mint mt" }, "THE TRUTH"),
          h("p", { class: "gr-truth" }, ch.truth),
          h("div", { class: "label label--amber mt" }, "MISSION"),
          h("p", { class: "gr-mission" }, ch.mission),
          h(
            "div",
            { class: "row gr-briefbtns" },
            h(
              "button",
              {
                class: "btn btn--ghost btn--sm",
                onclick: () => {
                  sfx("click");
                  hintBox.textContent = o.hint;
                  hintBox.classList.remove("hidden");
                  restartAnim(hintBox, "is-in");
                },
              },
              "HINT",
            ),
            o.revealBtn,
          ),
          hintBox,
          o.status,
        ];
        box.replaceChildren(...kids.filter(Boolean)); // replaceChildren would print "null"
        hintBox.classList.add("hidden");
      };
      fill();
      return { el: box, refresh: fill };
    }
    function revealButton(sid, label, doReveal) {
      return h(
        "button",
        {
          class: "btn btn--ghost btn--sm",
          title: "Load a known counterexample (reduced XP)",
          onclick: () => {
            sfx("whoosh");
            if (!rec(sid).broken) G.revealed[sid] = true;
            doReveal();
          },
        },
        label || "REVEAL COUNTEREXAMPLE",
      );
    }
    function resultShell() {
      const stamp = h("div", { class: "gr-stamp", "aria-hidden": "true" }, "BROKEN!");
      const verdict = h("div", { class: "gr-verdict hidden", "aria-live": "polite" });
      const cols = h("div", { class: "gr-cols" });
      const el = h("div", { class: "card gr-results" }, stamp, cols, verdict);
      return {
        el,
        stamp,
        verdict,
        cols,
        clear() {
          cols.replaceChildren(h("div", { class: "gr-idle" }, h("div", { class: "label" }, "AWAITING FIRE"), h("div", { class: "muted" }, "Set up an input and press FIRE to run greedy vs optimal.")));
          verdict.classList.add("hidden");
          stamp.classList.remove("is-on");
          el.classList.remove("is-broken", "is-hold");
        },
      };
    }
    function side(kind, title, big, unit, body) {
      return h(
        "div",
        { class: "gr-side gr-side--" + kind },
        h("div", { class: "label " + (kind === "g" ? "label--red" : "label--mint") }, title),
        h("div", { class: "gr-big" }, h("b", null, big), h("span", null, unit)),
        body,
      );
    }
    function setVerdict(R, broken, title, msg) {
      R.verdict.className = "gr-verdict gr-verdict--" + (broken ? "broken" : "hold");
      R.verdict.replaceChildren(h("div", { class: "label " + (broken ? "label--red" : "label--cyan") }, title), h("div", null, msg));
      R.el.classList.toggle("is-broken", broken);
      R.el.classList.toggle("is-hold", !broken);
      R.stamp.classList.remove("is-on");
    }
    const histEl = (sid) => h("div", { class: "gr-hist", "data-sid": sid });
    function pushHist(sid, el, txt, broken) {
      const H = (G.hist[sid] = G.hist[sid] || []);
      H.unshift({ txt, broken });
      if (H.length > 6) H.pop();
      renderHist(sid, el);
    }
    function renderHist(sid, el) {
      const H = G.hist[sid] || [];
      el.replaceChildren(
        h("div", { class: "label" }, "ATTEMPT LOG"),
        H.length ? h("ol", null, H.map((x) => h("li", { class: x.broken ? "is-broken" : "" }, h("span", null, x.txt), h("b", null, x.broken ? "BROKEN" : "HOLDS")))) : h("div", { class: "muted gr-histempty" }, "No attempts yet."),
      );
    }
    function recordAttempt(sid) {
      RSet("greedy", (g) => {
        g.attempts++;
        const r = (g.ch[sid] = g.ch[sid] || { attempts: 0, broken: false, finds: [] });
        r.attempts = (r.attempts || 0) + 1;
        r.finds = r.finds || [];
      });
    }
    function brokenMoment(sid, hash, R) {
      const r0 = rec(sid);
      const first = !r0.broken;
      const finds = r0.finds || [];
      const isNew = !finds.includes(hash);
      const revealed = !!G.revealed[sid];
      let gain = 0;
      if (first) gain = revealed ? 10 : 30;
      else if (isNew && finds.length < 6) gain = 5;
      RSet("greedy", (g) => {
        const r = g.ch[sid];
        if (first) {
          r.broken = true;
          r.revealed = revealed;
          r.t = Date.now();
        }
        if (isNew) {
          r.finds.push(hash);
          if (r.finds.length > 12) r.finds.shift();
        }
      });
      restartAnim(R.stamp, "is-on");
      restartAnim(R.el, "is-quake");
      sfx("boom");
      setTimeout(() => sfx("correct"), 280);
      setTimeout(() => burstAt(R.stamp, ["#FF4655", "#FFC24B", "#ECE8E1", "#3EF0B8"]), 120);
      if (gain) {
        gainXP(gain, "range: greedy broken", R.stamp);
        OPT.player.log("range");
      }
      OPT.ui.toast(first ? `GREEDY BROKEN · +${gain} XP` : gain ? `NEW COUNTEREXAMPLE · +${gain} XP` : "BROKEN AGAIN", "mint", 2800, first && revealed ? "Revealed counterexample, so reduced XP. Find your own next time." : !first && !isNew ? "Same input as before, so no XP. Try a fresh one." : null);
      if (first) {
        award("range_greedy_first", "SABOTEUR", "Broke your first greedy algorithm with a counterexample.");
        if (BREAKABLE.every((id) => rec(id).broken)) award("range_greedy_all", "GREEDY GRAVEDIGGER", "Broke all six breakable greedy rules.");
      }
      renderTabs();
    }
    function holdMoment(R) {
      sfx("lock");
      restartAnim(R.verdict, "is-in");
    }

    /* ---------- (a) coins ---------- */
    function buildCoins(ch) {
      const D = (G.data.coin = G.data.coin || { coins: [1, 5, 10, 25], amount: 63 });
      const coinsIn = h("input", { class: "input", value: D.coins.join(", "), "aria-label": "Coin values", spellcheck: "false" });
      const amtIn = h("input", { class: "input", inputmode: "numeric", value: String(D.amount), "aria-label": "Amount" });
      const err = h("div", { class: "gr-err", role: "alert" });
      const R = resultShell();
      const hist = histEl("coin");
      const fireBtn = h("button", { class: "btn btn--lg gr-fire", onclick: () => fire() }, "FIRE ▶");
      const B = brief(ch, () => ({
        greedy: ch.greedy,
        code: ch.code,
        hint: ch.hint,
        revealBtn: revealButton("coin", null, () => {
          coinsIn.value = "1, 3, 4";
          amtIn.value = "6";
          fire();
        }),
      }));
      const onKey = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          fire();
        }
      };
      coinsIn.addEventListener("keydown", onKey);
      amtIn.addEventListener("keydown", onKey);
      const coinRow = (list) => h("div", { class: "gr-coins" }, list.slice(0, 18).map((v) => h("span", { class: "gr-coin" }, v)), list.length > 18 ? h("span", { class: "muted" }, ` +${list.length - 18}`) : null);
      function read() {
        const parts = coinsIn.value.replace(/[[\]]/g, " ").split(/[\s,]+/).filter(Boolean);
        if (!parts.length || parts.some((p) => !/^\d+$/.test(p))) return fail("Coins: positive whole numbers separated by commas.");
        const coins = Array.from(new Set(parts.map((p) => parseInt(p, 10))));
        if (coins.length > 6 || coins.some((c) => c < 1 || c > 99)) return fail("Coins: up to 6 different values between 1 and 99.");
        const a = amtIn.value.trim();
        if (!/^\d+$/.test(a) || +a < 1 || +a > 300) return fail("Amount: a whole number from 1 to 300.");
        err.textContent = "";
        return { coins: coins.sort((x, y) => x - y), amount: +a };
      }
      function fail(m) {
        err.textContent = m;
        sfx("wrong");
        return null;
      }
      function fire() {
        const r = read();
        if (!r) return;
        sfx("click");
        D.coins = r.coins;
        D.amount = r.amount;
        coinsIn.value = r.coins.join(", ");
        const g = GR.coinGreedy(r.coins, r.amount);
        const o = GR.coinOptimal(r.coins, r.amount);
        const broken = o.ok && (!g.ok || g.count > o.count);
        R.cols.replaceChildren(
          side("g", "GREEDY · BIGGEST FIRST", g.ok ? String(g.count) : "STUCK", g.ok ? "coins" : `${g.rem} left`, h("div", null, coinRow(g.used), h("ul", { class: "gr-log" }, g.log.map((l) => h("li", null, l))))),
          side("o", "OPTIMAL · DP", o.ok ? String(o.count) : "NONE", o.ok ? "coins" : "impossible", h("div", null, coinRow(o.used))),
        );
        if (!o.ok) setVerdict(R, false, "NOTHING TO BREAK", `No combination of these coins makes ${r.amount}, so no algorithm can. Not a counterexample.`);
        else if (broken) setVerdict(R, true, "BROKEN!", g.ok ? `Greedy needs ${g.count} coins, but ${o.count} will do. Grabbing ${g.used[0]} first was the mistake.` : `Greedy got stuck with ${g.rem} left, yet ${o.count} coins make it.`);
        else setVerdict(R, false, "HOLDS", `Greedy matched the optimum (${g.count} = ${o.count}). Try another coin set or amount.`);
        recordAttempt("coin");
        const hash = JSON.stringify([r.coins, r.amount]);
        if (broken) brokenMoment("coin", hash, R);
        else holdMoment(R);
        pushHist("coin", hist, `[${r.coins.join(", ")}] → ${r.amount}: G ${g.ok ? g.count : "stuck"} · O ${o.ok ? o.count : "—"}`, broken);
      }
      const random = h(
        "button",
        {
          class: "btn btn--dark btn--sm",
          onclick: () => {
            const pool = U.shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10, 12], Math.random).slice(0, 2 + Math.floor(Math.random() * 2));
            if (Math.random() < 0.75) pool.push(1);
            coinsIn.value = pool.sort((x, y) => x - y).join(", ");
            amtIn.value = String(5 + Math.floor(Math.random() * 26));
            sfx("whoosh");
            fire();
          },
        },
        "RANDOM",
      );
      body.appendChild(
        h(
          "div",
          { class: "gr-layout" },
          B.el,
          h(
            "div",
            { class: "gr-arena" },
            h("div", { class: "card card--flat gr-editor" }, h("div", { class: "label" }, "YOUR INPUT"), h("div", { class: "gr-fields" }, h("label", null, h("span", { class: "label" }, "COINS"), coinsIn), h("label", null, h("span", { class: "label" }, "AMOUNT"), amtIn)), err, h("div", { class: "row gr-firerow" }, fireBtn, random)),
            R.el,
            hist,
          ),
        ),
      );
      R.clear();
      renderHist("coin", hist);
    }

    /* ---------- (b) interval scheduling ---------- */
    function buildIntervals(ch) {
      const D = (G.data.iv = G.data.iv || {
        ivs: [
          [1, 4],
          [3, 6],
          [5, 9],
          [8, 11],
        ],
        strat: "start",
      });
      let mark = null;
      const ROW = 30;
      const R = resultShell();
      const err = h("div", { class: "gr-err", role: "alert" });
      const histBox = h("div");
      const bars = h("div", { class: "gr-bars" });
      const ghost = h("div", { class: "gr-iv gr-iv--ghost hidden" });
      const axis = h(
        "div",
        { class: "gr-axis" },
        Array.from({ length: IV_T + 1 }, (_, t) => {
          const s = h("span", null, String(t));
          s.style.left = (t / IV_T) * 100 + "%";
          return s;
        }),
      );
      const board = h("div", { class: "gr-board", "aria-label": "Timeline from 0 to 12. Drag to draw an interval; click an interval to delete it." }, h("div", { class: "gr-boardin" }, bars, ghost), axis);
      const lanes = h("div", { class: "gr-lanes hidden" });
      const stratSeg = h("div", { class: "seg gr-strats", role: "group", "aria-label": "Greedy rule" });
      const addIn = h("input", { class: "input gr-addin", placeholder: "e.g. 2 5", "aria-label": "Add interval start and end", spellcheck: "false" });
      const sidOf = () => "iv-" + D.strat;
      const strat = () => STRATS.find((x) => x.id === D.strat);
      const B = brief(ch, () => {
        const st = strat();
        const unb = RS("greedy").unbreakable;
        return {
          greedy: st.label + ": " + st.rule,
          code: st.code,
          hint: st.hint,
          revealBtn: st.reveal
            ? revealButton(sidOf(), null, () => {
                D.ivs = st.reveal.map((x) => x.slice());
                mark = null;
                renderBoard();
                fire();
              })
            : h(
                "button",
                {
                  class: "btn btn--ghost btn--sm",
                  disabled: !unb,
                  title: unb ? "Review the proof" : "No counterexample on file. Keep attacking.",
                  onclick: () => showProof(false),
                },
                unb ? "REVIEW THE PROOF" : "NO COUNTEREXAMPLE ON FILE",
              ),
          status:
            D.strat === "end"
              ? h("div", { class: "gr-ebstat" }, h("span", { class: "label" }, "HONEST ATTEMPTS ON EARLIEST END"), h("b", null, String(RS("greedy").ebAttempts)), unb ? h("span", { class: "chip chip--mint" }, "★ UNBREAKABLE") : null)
              : null,
        };
      });
      function renderStrats() {
        stratSeg.replaceChildren(
          ...STRATS.map((st) => {
            const r = rec("iv-" + st.id);
            const badge = st.id === "end" ? (RS("greedy").unbreakable ? " ★" : "") : r.broken ? " ✓" : "";
            return h(
              "button",
              {
                class: D.strat === st.id ? "on" : "",
                onclick: () => {
                  if (D.strat === st.id) return;
                  sfx("select");
                  D.strat = st.id;
                  mark = null;
                  renderStrats();
                  renderBoard();
                  R.clear();
                  lanes.classList.add("hidden");
                  B.refresh();
                  renderHist(sidOf(), histBox);
                },
              },
              st.label + badge,
            );
          }),
        );
      }
      function renderBoard() {
        const n = D.ivs.length;
        board.style.setProperty("--rows", String(Math.max(3, n + 1)));
        board.querySelector(".gr-boardin").style.height = Math.max(3, n + 1) * ROW + 6 + "px";
        bars.replaceChildren(
          ...D.ivs.map(([s, e], i) => {
            const isG = mark && mark.g.has(i);
            const isO = mark && mark.o.has(i);
            const b = h(
              "button",
              {
                class: "gr-iv" + (isG ? " is-g" : "") + (isO ? " is-o" : "") + (mark && !isG && !isO ? " is-off" : ""),
                title: `[${s}, ${e}) · click to delete`,
                "aria-label": `Interval ${s} to ${e}. Click to delete.`,
                onclick: (ev) => {
                  ev.stopPropagation();
                  sfx("whoosh");
                  D.ivs.splice(i, 1);
                  stale();
                },
              },
              h("span", null, `${s}–${e}`),
              isG ? h("b", { class: "gr-pick" }, "#" + mark.gOrder.get(i)) : null,
            );
            b.style.left = (s / IV_T) * 100 + "%";
            b.style.width = ((e - s) / IV_T) * 100 + "%";
            b.style.top = 4 + i * ROW + "px";
            return b;
          }),
        );
        ghost.style.top = 4 + n * ROW + "px";
      }
      function stale() {
        mark = null;
        renderBoard();
        lanes.classList.add("hidden");
        R.clear();
      }
      function addIv(s, e) {
        if (D.ivs.length >= 12) {
          OPT.ui.toast("MAX 12 INTERVALS", "amber", 1800, "Delete one first (click it).");
          return;
        }
        s = clamp(s, 0, IV_T - 1);
        e = clamp(e, s + 1, IV_T);
        D.ivs.push([s, e]);
        sfx("select");
        stale();
      }
      /* drag to create */
      let drag = null;
      const tAt = (x) => {
        const r = bars.getBoundingClientRect();
        return clamp(((x - r.left) / Math.max(1, r.width)) * IV_T, 0, IV_T);
      };
      const showGhost = (a, b) => {
        ghost.classList.remove("hidden");
        ghost.style.left = (Math.min(a, b) / IV_T) * 100 + "%";
        ghost.style.width = (Math.max(0.15, Math.abs(b - a)) / IV_T) * 100 + "%";
        ghost.textContent = Math.abs(b - a) >= 1 ? `${Math.min(a, b)}–${Math.max(a, b)}` : "";
      };
      ctx.on(board, "pointerdown", (e) => {
        if (e.target.closest(".gr-iv") || (e.pointerType === "mouse" && e.button !== 0)) return;
        if (D.ivs.length >= 12) {
          OPT.ui.toast("MAX 12 INTERVALS", "amber", 1800, "Delete one first (click it).");
          return;
        }
        try {
          board.setPointerCapture(e.pointerId);
        } catch (_) {}
        const t = tAt(e.clientX);
        drag = { x0: e.clientX, tf: t, t0: Math.round(t), t1: Math.round(t), moved: false, id: e.pointerId };
        showGhost(drag.t0, drag.t0);
      });
      ctx.on(board, "pointermove", (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        drag.t1 = Math.round(tAt(e.clientX));
        if (Math.abs(e.clientX - drag.x0) > 6) drag.moved = true;
        showGhost(drag.t0, drag.t1);
      });
      const endDrag = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        ghost.classList.add("hidden");
        if (e.type !== "pointerup") return;
        if (d.moved) {
          const s = Math.min(d.t0, d.t1);
          const en = Math.max(d.t0, d.t1);
          if (en - s >= 1) addIv(s, en);
        } else {
          const s = clamp(Math.floor(d.tf), 0, IV_T - 2);
          addIv(s, s + 2);
        }
      };
      ctx.on(board, "pointerup", endDrag);
      ctx.on(board, "pointercancel", endDrag);
      addIn.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        addFromText();
      });
      function addFromText() {
        const m = /^\s*\[?\s*(\d+)\s*[\s,–-]\s*(\d+)\s*\)?\]?\s*$/.exec(addIn.value);
        if (!m || +m[2] <= +m[1] || +m[2] > IV_T) {
          err.textContent = `Type a start and an end, like "2 5" (0 ≤ start < end ≤ ${IV_T}).`;
          sfx("wrong");
          return;
        }
        err.textContent = "";
        addIn.value = "";
        addIv(+m[1], +m[2]);
      }
      function laneRow(label, cls, list) {
        return h(
          "div",
          { class: "gr-lane " + cls },
          h("div", { class: "gr-lanel" }, h("span", { class: "label" }, label), h("b", null, String(list.length))),
          h(
            "div",
            { class: "gr-lanet" },
            list.map((x) => {
              const s = h("span", { class: "gr-laneiv" }, `${x.s}–${x.e}`);
              s.style.left = (x.s / IV_T) * 100 + "%";
              s.style.width = ((x.e - x.s) / IV_T) * 100 + "%";
              return s;
            }),
          ),
        );
      }
      function fire() {
        if (!D.ivs.length) {
          err.textContent = "Draw some intervals first: drag across the timeline.";
          sfx("wrong");
          return;
        }
        err.textContent = "";
        sfx("click");
        const ivs = D.ivs.map(([s, e]) => ({ s, e }));
        const g = GR.ivGreedy(ivs, D.strat);
        const o = GR.ivOptimal(ivs);
        const broken = g.length < o.length;
        mark = { g: new Set(g.map((x) => x.i)), o: new Set(o.map((x) => x.i)), gOrder: new Map(g.map((x, k) => [x.i, k + 1])) };
        renderBoard();
        lanes.replaceChildren(laneRow("GREEDY KEEPS", "gr-lane--g", g), laneRow("OPTIMAL KEEPS", "gr-lane--o", o));
        lanes.classList.remove("hidden");
        const st = strat();
        R.cols.replaceChildren(
          side("g", "GREEDY · " + st.label, String(g.length), "intervals", h("p", { class: "gr-small" }, "Pick order: " + g.map((x) => `[${x.s},${x.e})`).join(" → "))),
          side("o", "OPTIMAL · DP", String(o.length), "intervals", h("p", { class: "gr-small" }, o.map((x) => `[${x.s},${x.e})`).join("  "))),
        );
        const sid = sidOf();
        const hash = JSON.stringify(D.ivs.map((x) => x.slice()).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
        recordAttempt(sid);
        if (broken) {
          setVerdict(R, true, "BROKEN!", `${st.label} keeps ${g.length}, but ${o.length} intervals can coexist. Its first pick${g[0] ? ` [${g[0].s},${g[0].e})` : ""} blocked a better set.`);
          brokenMoment(sid, hash, R);
        } else if (D.strat === "end") {
          const honest = ivs.length >= 3 && !RS("greedy").ebSeen.includes(hash);
          if (honest) {
            RSet("greedy", (gg) => {
              gg.ebAttempts++;
              gg.ebSeen.push(hash);
              if (gg.ebSeen.length > 40) gg.ebSeen.shift();
            });
          }
          const k = RS("greedy").ebAttempts;
          setVerdict(R, false, "HOLDS", `Earliest-end kept ${g.length} = optimal ${o.length}. ${honest ? "Honest attempt logged." : ivs.length < 3 ? "Use at least 3 intervals for a real test." : "You tried this exact set already."}`);
          holdMoment(R);
          B.refresh();
          if (k >= 4 && !RS("greedy").unbreakable) ctx.timeout(() => unbreakable(), 650);
        } else {
          setVerdict(R, false, "HOLDS", `${st.label} matched the optimum (${g.length} = ${o.length}). Rearrange and try again.`);
          holdMoment(R);
        }
        pushHist(sid, histBox, `${D.ivs.length} intervals · G ${g.length} vs O ${o.length}`, broken);
        renderStrats();
      }
      function unbreakable() {
        RSet("greedy", (gg) => (gg.unbreakable = true));
        gainXP(40, "range: unbreakable");
        OPT.player.log("range");
        award("range_unbreakable", "EXCHANGE ARGUMENT", "Found the greedy rule nothing can break, and saw why.");
        sfx("rankup");
        renderTabs();
        renderStrats();
        B.refresh();
        showProof(true);
      }
      const randomBtn = h(
        "button",
        {
          class: "btn btn--dark btn--sm",
          onclick: () => {
            const n = 5 + Math.floor(Math.random() * 3);
            D.ivs = Array.from({ length: n }, () => {
              const s = Math.floor(Math.random() * 10);
              const e = Math.min(IV_T, s + 1 + Math.floor(Math.random() * 4));
              return [s, e];
            });
            sfx("whoosh");
            stale();
          },
        },
        "RANDOM",
      );
      const clearBtn = h(
        "button",
        {
          class: "btn btn--dark btn--sm",
          onclick: () => {
            D.ivs = [];
            sfx("whoosh");
            stale();
          },
        },
        "CLEAR",
      );
      body.appendChild(
        h(
          "div",
          { class: "gr-layout" },
          B.el,
          h(
            "div",
            { class: "gr-arena" },
            h(
              "div",
              { class: "card card--flat gr-editor" },
              h("div", { class: "row row--between" }, h("div", { class: "label" }, "THE RULE"), h("span", { class: "dim gr-small" }, "DRAG TO DRAW · TAP TO ADD · CLICK TO DELETE")),
              stratSeg,
              board,
              lanes,
              h("div", { class: "row gr-addrow" }, addIn, h("button", { class: "btn btn--dark btn--sm", onclick: () => addFromText() }, "ADD")),
              err,
              h("div", { class: "row gr-firerow" }, h("button", { class: "btn btn--lg gr-fire", onclick: () => fire() }, "FIRE ▶"), randomBtn, clearBtn),
            ),
            R.el,
            histBox,
          ),
        ),
      );
      renderStrats();
      renderBoard();
      R.clear();
      renderHist(sidOf(), histBox);
    }
    function showProof(first) {
      const diag = `<svg viewBox="0 0 520 190" class="gr-proof" role="img" aria-label="Exchange argument diagram">
  <text x="8" y="24" class="gp-l">ANY OPTIMAL O</text>
  <polygon class="gp-o" points="130,10 296,10 304,18 304,34 138,34 130,26"/><text x="217" y="27" class="gp-t">o₁</text>
  <polygon class="gp-o" points="318,10 384,10 392,18 392,34 326,34 318,26"/><text x="355" y="27" class="gp-t">o₂</text>
  <polygon class="gp-o" points="406,10 500,10 508,18 508,34 414,34 406,26"/><text x="457" y="27" class="gp-t">o₃</text>
  <text x="8" y="84" class="gp-l">GREEDY'S PICK g</text>
  <polygon class="gp-g" points="150,70 236,70 244,78 244,94 158,94 150,86"/><text x="197" y="87" class="gp-t">g</text>
  <line x1="244" x2="244" y1="44" y2="160" class="gp-dash"/><text x="248" y="58" class="gp-n">g ends first</text>
  <line x1="304" x2="304" y1="2" y2="160" class="gp-dash gp-dash--o"/>
  <text x="8" y="144" class="gp-l">SWAP o₁ → g</text>
  <polygon class="gp-g" points="150,130 236,130 244,138 244,154 158,154 150,146"/><text x="197" y="147" class="gp-t">g</text>
  <polygon class="gp-o" points="318,130 384,130 392,138 392,154 326,154 318,146"/><text x="355" y="147" class="gp-t">o₂</text>
  <polygon class="gp-o" points="406,130 500,130 508,138 508,154 414,154 406,146"/><text x="457" y="147" class="gp-t">o₃</text>
  <text x="318" y="182" class="gp-n">still no clashes, same count</text>
</svg>`;
      OPT.ui.modal({
        kicker: first ? "ACHIEVEMENT · +40 XP" : "EARLIEST END · PROOF",
        title: first ? "UNBREAKABLE" : "THE EXCHANGE ARGUMENT",
        wide: true,
        body: h(
          "div",
          { class: "stack gr-proofbody" },
          first ? h("p", { class: "lead", style: { margin: 0 } }, `${RS("greedy").ebAttempts} honest attempts, zero breaks. That isn't luck. Earliest-end-first is provably optimal, and here's the 30-second proof from E5:`) : null,
          h("div", { html: diag }),
          h(
            "ol",
            { class: "gr-proofsteps" },
            h("li", null, h("b", null, "Take ANY optimal schedule O. "), "Let o₁ be its first interval, and g the interval that ends earliest of all (greedy's first pick)."),
            h("li", null, h("b", null, "Swap o₁ for g. "), "g ends no later than o₁, so it can't clash with o₂, o₃, … The schedule stays valid and the same size."),
            h("li", null, h("b", null, "Repeat on what's left. "), "Every greedy pick can be swapped in without losing an interval, so greedy is optimal. That's an exchange argument."),
          ),
          h("p", { class: "muted", style: { margin: 0 } }, "The other three rules fail exactly where this swap fails: their first pick can end late and crowd out more than one interval."),
        ),
        actions: [{ label: first ? "GOT IT" : "CLOSE", kind: first ? "mint" : "" }],
      });
    }

    /* ---------- (c) jump game II ---------- */
    function buildJump(ch) {
      const D = (G.data.jump = G.data.jump || { nums: [1, 2, 1, 1, 1] });
      let res = null;
      const R = resultShell();
      const err = h("div", { class: "gr-err", role: "alert" });
      const hist = histEl("jump");
      const tiles = h("div", { class: "gr-tiles" });
      const arcs = sv("svg", { class: "gr-arcs", "aria-hidden": "true" });
      const jwrap = h("div", { class: "gr-jwrap" }, tiles, arcs);
      const numsIn = h("input", { class: "input", spellcheck: "false", "aria-label": "nums array" });
      const B = brief(ch, () => ({
        greedy: ch.greedy,
        code: ch.code,
        hint: ch.hint,
        revealBtn: revealButton("jump", null, () => {
          D.nums = ch.reveal.slice();
          renderTiles();
          fire();
        }),
      }));
      function renderTiles() {
        numsIn.value = "[" + D.nums.join(", ") + "]";
        tiles.style.gridTemplateColumns = `repeat(${D.nums.length}, minmax(0, 1fr))`;
        tiles.replaceChildren(
          ...D.nums.map((v, i) => {
            const last = i === D.nums.length - 1;
            return h(
              "button",
              {
                class: "gr-tile" + (last ? " is-goal" : "") + (res && res.g.stuck === i ? " is-stuck" : ""),
                title: "Click: +1 · right-click or ↓: −1",
                "aria-label": `nums[${i}] = ${v}. Up/down arrows change it.`,
                onclick: () => bump(i, 1),
                oncontextmenu: (e) => {
                  e.preventDefault();
                  bump(i, -1);
                },
                onkeydown: (e) => {
                  if (e.key === "ArrowUp" || e.key === "+") {
                    e.preventDefault();
                    bump(i, 1);
                  } else if (e.key === "ArrowDown" || e.key === "-") {
                    e.preventDefault();
                    bump(i, -1);
                  }
                },
              },
              h("span", { class: "gr-tilev" }, String(v)),
              h("span", { class: "gr-tilei" }, last ? "GOAL" : String(i)),
            );
          }),
        );
        drawArcs();
      }
      function bump(i, d) {
        D.nums[i] = (D.nums[i] + d + 10) % 10;
        sfx("tick");
        res = null;
        R.clear();
        renderTiles();
        const el = tiles.children[i];
        if (el) el.focus({ preventScroll: true });
      }
      function drawArcs() {
        while (arcs.firstChild) arcs.removeChild(arcs.firstChild);
        if (!res) return;
        const wr = jwrap.getBoundingClientRect();
        arcs.setAttribute("width", wr.width);
        arcs.setAttribute("height", wr.height);
        const ctr = (i) => {
          const r = tiles.children[i].getBoundingClientRect();
          return { x: r.left - wr.left + r.width / 2, top: r.top - wr.top, bot: r.bottom - wr.top };
        };
        const draw = (path, up, cls) => {
          for (let k = 0; k + 1 < path.length; k++) {
            const a = ctr(path[k]);
            const b = ctr(path[k + 1]);
            const hgt = Math.min(46, 16 + Math.abs(b.x - a.x) * 0.22);
            const y = up ? a.top - 2 : a.bot + 2;
            const cy = up ? y - hgt * 1.6 : y + hgt * 1.6;
            arcs.appendChild(sv("path", { class: "gr-arc " + cls, d: `M${a.x.toFixed(1)},${y} Q${((a.x + b.x) / 2).toFixed(1)},${cy.toFixed(1)} ${b.x.toFixed(1)},${y}` }));
            arcs.appendChild(sv("circle", { class: "gr-land " + cls, cx: b.x.toFixed(1), cy: y, r: 4 }));
          }
        };
        draw(res.g.path, true, "gr-arc--g");
        if (res.o.ok) draw(res.o.path, false, "gr-arc--o");
      }
      function readNums() {
        const parts = numsIn.value.replace(/[[\]]/g, " ").split(/[\s,]+/).filter(Boolean);
        if (parts.length < 2 || parts.length > 10 || parts.some((p) => !/^\d$/.test(p))) {
          err.textContent = "nums: 2–10 single digits (0–9), like [2, 3, 1, 1, 4].";
          sfx("wrong");
          return false;
        }
        err.textContent = "";
        D.nums = parts.map(Number);
        return true;
      }
      numsIn.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          if (readNums()) fire();
        }
      });
      function fire() {
        sfx("click");
        const g = GR.jumpGreedy(D.nums);
        const o = GR.jumpBFS(D.nums);
        res = { g, o };
        renderTiles();
        const broken = o.ok && (!g.ok || g.jumps > o.jumps);
        R.cols.replaceChildren(
          side("g", "GREEDY · FARTHEST JUMP", g.ok ? String(g.jumps) : "STUCK", g.ok ? "jumps" : `at index ${g.stuck}`, h("p", { class: "gr-small" }, g.path.join(" → ") + (g.ok ? "" : "  ✕ nums[" + g.stuck + "] = 0"))),
          side("o", "OPTIMAL · BFS", o.ok ? String(o.jumps) : "NONE", o.ok ? "jumps" : "unreachable", h("p", { class: "gr-small" }, o.ok ? o.path.join(" → ") : "The last index can't be reached at all.")),
        );
        if (!o.ok) setVerdict(R, false, "NOTHING TO BREAK", "The goal is unreachable for every algorithm, so it's not a counterexample. Remove the trap first.");
        else if (broken) setVerdict(R, true, "BROKEN!", g.ok ? `Greedy needs ${g.jumps} jumps, BFS does it in ${o.jumps}. The longest jump landed on a weak square.` : `Greedy jumped onto a 0 and got stuck, but BFS reaches the goal in ${o.jumps}.`);
        else setVerdict(R, false, "HOLDS", `Greedy matched BFS (${g.jumps} = ${o.jumps}). Try a launch pad just short of the longest jump.`);
        recordAttempt("jump");
        if (broken) brokenMoment("jump", JSON.stringify(D.nums), R);
        else holdMoment(R);
        pushHist("jump", hist, `[${D.nums.join(", ")}]: G ${g.ok ? g.jumps : "stuck"} · O ${o.ok ? o.jumps : "—"}`, broken);
      }
      const addT = h(
        "button",
        {
          class: "btn btn--dark btn--sm",
          onclick: () => {
            if (D.nums.length >= 10) return;
            D.nums.push(1);
            res = null;
            R.clear();
            sfx("select");
            renderTiles();
          },
        },
        "+ TILE",
      );
      const subT = h(
        "button",
        {
          class: "btn btn--dark btn--sm",
          onclick: () => {
            if (D.nums.length <= 2) return;
            D.nums.pop();
            res = null;
            R.clear();
            sfx("whoosh");
            renderTiles();
          },
        },
        "− TILE",
      );
      const random = h(
        "button",
        {
          class: "btn btn--dark btn--sm",
          onclick: () => {
            const n = 5 + Math.floor(Math.random() * 4);
            D.nums = Array.from({ length: n }, (_, i) => (i === n - 1 ? 1 : 1 + Math.floor(Math.random() * 4)));
            res = null;
            sfx("whoosh");
            fire();
          },
        },
        "RANDOM",
      );
      body.appendChild(
        h(
          "div",
          { class: "gr-layout" },
          B.el,
          h(
            "div",
            { class: "gr-arena" },
            h(
              "div",
              { class: "card card--flat gr-editor" },
              h("div", { class: "row row--between" }, h("div", { class: "label" }, "nums · TILE = MAX JUMP FROM THERE"), h("span", { class: "dim gr-small" }, "CLICK +1 · RIGHT-CLICK −1")),
              jwrap,
              h("div", { class: "gr-legend" }, h("span", { class: "lg-g" }, "GREEDY JUMPS (ABOVE)"), h("span", { class: "lg-o" }, "BFS JUMPS (BELOW)")),
              h("div", { class: "row gr-addrow" }, numsIn, h("button", { class: "btn btn--dark btn--sm", onclick: () => readNums() && fire() }, "SET"), addT, subT),
              err,
              h("div", { class: "row gr-firerow" }, h("button", { class: "btn btn--lg gr-fire", onclick: () => fire() }, "FIRE ▶"), random),
            ),
            R.el,
            hist,
          ),
        ),
      );
      renderTiles();
      R.clear();
      renderHist("jump", hist);
      if (window.ResizeObserver) {
        const ro = new ResizeObserver(() => drawArcs());
        ro.observe(jwrap);
        return () => ro.disconnect();
      }
      return null;
    }

    /* ---------- (d) 0/1 knapsack ---------- */
    function buildKnap(ch) {
      const D = (G.data.knap = G.data.knap || {
        cap: 10,
        items: [
          [2, 12],
          [3, 15],
          [5, 20],
        ],
      });
      const R = resultShell();
      const err = h("div", { class: "gr-err", role: "alert" });
      const hist = histEl("knap");
      const capIn = h("input", { class: "input gr-capin", inputmode: "numeric", value: String(D.cap), "aria-label": "Bag capacity" });
      const rows = h("div", { class: "gr-items" });
      const LET = "ABCDEF";
      const B = brief(ch, () => ({
        greedy: ch.greedy,
        code: ch.code,
        hint: ch.hint,
        revealBtn: revealButton("knap", null, () => {
          D.cap = ch.reveal.cap;
          D.items = ch.reveal.items.map((x) => x.slice());
          capIn.value = String(D.cap);
          renderItems();
          fire();
        }),
      }));
      function renderItems() {
        rows.replaceChildren(
          h("div", { class: "gr-itemh" }, h("span", null, "ITEM"), h("span", null, "WEIGHT"), h("span", null, "VALUE"), h("span", null, "VALUE/KG"), h("span", null, "")),
          ...D.items.map(([w, v], i) => {
            const wi = h("input", { class: "input", inputmode: "numeric", value: String(w), "aria-label": `Item ${LET[i]} weight` });
            const vi = h("input", { class: "input", inputmode: "numeric", value: String(v), "aria-label": `Item ${LET[i]} value` });
            const ratio = h("span", { class: "gr-ratio" }, (v / w).toFixed(2));
            const upd = () => {
              const W2 = parseInt(wi.value, 10);
              const V2 = parseInt(vi.value, 10);
              if (W2 >= 1 && W2 <= 30 && V2 >= 0 && V2 <= 999) {
                D.items[i] = [W2, V2];
                ratio.textContent = (V2 / W2).toFixed(2);
                R.clear();
              }
            };
            wi.addEventListener("input", upd);
            vi.addEventListener("input", upd);
            const onKey = (e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                fire();
              }
            };
            wi.addEventListener("keydown", onKey);
            vi.addEventListener("keydown", onKey);
            return h(
              "div",
              { class: "gr-item" },
              h("span", { class: "gr-itemtag gr-it-" + i }, LET[i]),
              wi,
              vi,
              ratio,
              h(
                "button",
                {
                  class: "rg-x",
                  "aria-label": "Remove item " + LET[i],
                  disabled: D.items.length <= 2,
                  onclick: () => {
                    D.items.splice(i, 1);
                    sfx("whoosh");
                    R.clear();
                    renderItems();
                  },
                },
                "✕",
              ),
            );
          }),
        );
      }
      function readAll() {
        const c = capIn.value.trim();
        if (!/^\d+$/.test(c) || +c < 1 || +c > 50) {
          err.textContent = "Capacity: a whole number from 1 to 50.";
          sfx("wrong");
          return false;
        }
        const bad = Array.from(rows.querySelectorAll(".gr-item")).some((row) => {
          const [wi, vi] = row.querySelectorAll("input");
          return !/^\d+$/.test(wi.value.trim()) || +wi.value < 1 || +wi.value > 30 || !/^\d+$/.test(vi.value.trim()) || +vi.value > 999;
        });
        if (bad) {
          err.textContent = "Each item: weight 1–30 and value 0–999 (whole numbers).";
          sfx("wrong");
          return false;
        }
        err.textContent = "";
        D.cap = +c;
        D.items = Array.from(rows.querySelectorAll(".gr-item")).map((row) => Array.from(row.querySelectorAll("input")).map((x) => parseInt(x.value, 10)));
        return true;
      }
      capIn.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          fire();
        }
      });
      const bag = (taken, cls) => {
        const el = h("div", { class: "gr-bag " + cls });
        taken.forEach((i) => {
          const seg = h("span", { class: "gr-seg gr-it-" + i, title: `${LET[i]}: ${D.items[i][0]} kg, $${D.items[i][1]}` }, LET[i]);
          seg.style.width = (D.items[i][0] / D.cap) * 100 + "%";
          el.appendChild(seg);
        });
        return el;
      };
      function fire() {
        if (!readAll()) return;
        sfx("click");
        const g = GR.knapGreedy(D.items, D.cap);
        const o = GR.knapOptimal(D.items, D.cap);
        const broken = g.value < o.value;
        R.cols.replaceChildren(
          side(
            "g",
            "GREEDY · BEST RATIO FIRST",
            "$" + g.value,
            `${g.weight}/${D.cap} kg`,
            h("div", null, bag(g.taken, "gr-bag--g"), h("ul", { class: "gr-log" }, g.log.map((l) => h("li", { class: l.take ? "" : "dim" }, `${LET[l.i]} (${(D.items[l.i][1] / D.items[l.i][0]).toFixed(2)}/kg): ${l.take ? "TAKE" : "SKIP, too heavy"} → ${l.left} kg left`)))),
          ),
          side("o", "OPTIMAL · DP", "$" + o.value, `${o.weight}/${D.cap} kg`, h("div", null, bag(o.taken, "gr-bag--o"), h("p", { class: "gr-small" }, "Takes: " + (o.taken.map((i) => LET[i]).join(" + ") || "nothing")))),
        );
        if (broken) setVerdict(R, true, "BROKEN!", `Best-ratio-first packs $${g.value}, but $${o.value} fits. The efficient item left space nothing could fill.`);
        else setVerdict(R, false, "HOLDS", `Greedy matched the optimum ($${g.value} = $${o.value}). Try a heavier best-ratio item.`);
        recordAttempt("knap");
        const hash = JSON.stringify([D.cap, D.items.map((x) => x.slice()).sort((a, b) => a[0] - b[0] || a[1] - b[1])]);
        if (broken) brokenMoment("knap", hash, R);
        else holdMoment(R);
        pushHist("knap", hist, `cap ${D.cap} · ${D.items.map(([w, v]) => w + "kg/$" + v).join(", ")}: G $${g.value} · O $${o.value}`, broken);
      }
      const addI = h(
        "button",
        {
          class: "btn btn--dark btn--sm",
          onclick: () => {
            if (D.items.length >= 6) return;
            D.items.push([1 + Math.floor(Math.random() * 5), 1 + Math.floor(Math.random() * 25)]);
            sfx("select");
            R.clear();
            renderItems();
          },
        },
        "+ ITEM",
      );
      const random = h(
        "button",
        {
          class: "btn btn--dark btn--sm",
          onclick: () => {
            D.cap = 6 + Math.floor(Math.random() * 10);
            capIn.value = String(D.cap);
            D.items = Array.from({ length: 3 + Math.floor(Math.random() * 3) }, () => [1 + Math.floor(Math.random() * 7), 1 + Math.floor(Math.random() * 30)]);
            sfx("whoosh");
            renderItems();
            fire();
          },
        },
        "RANDOM",
      );
      body.appendChild(
        h(
          "div",
          { class: "gr-layout" },
          B.el,
          h(
            "div",
            { class: "gr-arena" },
            h("div", { class: "card card--flat gr-editor" }, h("div", { class: "row gr-caprow" }, h("span", { class: "label" }, "BAG CAPACITY (KG)"), capIn), rows, err, h("div", { class: "row gr-firerow" }, h("button", { class: "btn btn--lg gr-fire", onclick: () => fire() }, "FIRE ▶"), addI, random)),
            R.el,
            hist,
          ),
        ),
      );
      renderItems();
      R.clear();
      renderHist("knap", hist);
    }

    ctx.on(document, "keydown", (e) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".modal-wrap")) return;
      const i = "1234".indexOf(e.key);
      if (i >= 0 && CHALLENGES[i] !== cur) {
        sfx("select");
        open(CHALLENGES[i]);
      }
    });
    ctx.add(() => cleanup && cleanup());
    open(start);
  }

  /* ================================================================== *
   * HUB                                                                  *
   * ================================================================== */
  const artNode = (x, y, w, label, cls) => `<g class="a-n ${cls}"><polygon points="${x - w / 2},${y - 11} ${x + w / 2 - 6},${y - 11} ${x + w / 2},${y - 5} ${x + w / 2},${y + 11} ${x - w / 2 + 6},${y + 11} ${x - w / 2},${y + 5}"/><text x="${x}" y="${y + 4}">${label}</text></g>`;
  const ART = {
    xray: `<svg viewBox="0 0 320 150" class="rg-artsvg" aria-hidden="true">
  <g class="a-e"><path d="M160 37V50H88V63M160 50H232V63M88 89V101H50V113M88 101H126V113M232 89V101H196V113M232 101H270V113"/></g>
  ${artNode(160, 26, 64, "fib(4)", "a-stk")}${artNode(88, 76, 64, "fib(3)", "a-cur")}${artNode(232, 76, 64, "fib(2)", "a-rep")}
  ${artNode(50, 126, 58, "fib(2)", "a-rep")}${artNode(126, 126, 58, "fib(1)", "a-ret")}${artNode(196, 126, 58, "fib(1)", "a-ret")}${artNode(270, 126, 58, "fib(0)", "a-ret")}
  <text x="238" y="57" class="a-badge">×2</text><rect class="a-scan" x="0" y="0" width="320" height="26"/>
</svg>`,
    dp: (() => {
      let cells = "";
      const vals = [1, 1, 2, 3, 5, 8, "?"];
      vals.forEach((v, i) => {
        const x = 26 + i * 40;
        const cls = v === "?" ? "a-tgt" : i < 2 ? "a-base" : "a-fill";
        cells += `<g class="a-c ${cls}"><rect x="${x}" y="62" width="34" height="34"/><text x="${x + 17}" y="85">${v}</text></g><text x="${x + 17}" y="114" class="a-idx">${i}</text>`;
      });
      return `<svg viewBox="0 0 320 150" class="rg-artsvg" aria-hidden="true">
  <text x="26" y="40" class="a-lbl">dp[i] = dp[i−1] + dp[i−2]</text>${cells}
  <path class="a-arw" d="M229 58 Q251 30 269 56"/><path class="a-arw" d="M189 58 Q231 14 266 56"/>
</svg>`;
    })(),
    greedy: `<svg viewBox="0 0 320 150" class="rg-artsvg" aria-hidden="true">
  <text x="22" y="34" class="a-lbl">GREEDY  4 + 1 + 1</text>
  ${[0, 1, 2].map((i) => `<g class="a-coin a-coin--g"><polygon points="${48 + i * 46},48 ${66 + i * 46},58 ${66 + i * 46},78 ${48 + i * 46},88 ${30 + i * 46},78 ${30 + i * 46},58"/><text x="${48 + i * 46}" y="74">${["4", "1", "1"][i]}</text></g>`).join("")}
  <text x="22" y="118" class="a-lbl a-lbl--o">OPTIMAL  3 + 3</text>
  ${[0, 1].map((i) => `<g class="a-coin a-coin--o"><polygon points="${178 + i * 46},96 ${196 + i * 46},106 ${196 + i * 46},126 ${178 + i * 46},136 ${160 + i * 46},126 ${160 + i * 46},106"/><text x="${178 + i * 46}" y="122">3</text></g>`).join("")}
  <g class="a-stamp" transform="rotate(-12 238 52)"><rect x="176" y="30" width="124" height="42"/><text x="238" y="61">BROKEN</text></g>
</svg>`,
  };
  // lab 04 card art: the oracle's row (all mint) over FAST's row, one cell red where they first disagree
  ART.stress = `<svg viewBox="0 0 320 150" class="rg-artsvg" aria-hidden="true">
  <text x="24" y="40" class="a-lbl">brute</text><text x="24" y="98" class="a-lbl">fast</text>
  ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${78 + i * 38}" y="24" width="30" height="24" class="a-st a-st--ok"/><rect x="${78 + i * 38}" y="82" width="30" height="24" class="a-st ${i === 3 ? "a-st--bad" : "a-st--ok"}"/>`).join("")}
  <path class="a-st-link" d="M207 50 V80"/><text x="222" y="130" class="a-lbl a-st-txt">n = 4 · first diff</text>
</svg>`;
  function renderHub(root, ctx) {
    const xs = RS("xray");
    const ds = RS("dp");
    const gs = RS("greedy");
    const dpCleared = DP.filter((p) => (ds.probs[p.id] || {}).clears).length;
    const broken = BREAKABLE.filter((id) => (gs.ch[id] || {}).broken).length;
    const STATS = {
      xray: {
        rows: [
          [fmt(xs.runs), "TRACES RUN"],
          [xs.predTotal ? Math.round((100 * xs.predOk) / xs.predTotal) + "%" : "—", "PREDICTIONS RIGHT"],
          [fmt(xs.bestCombo), "BEST COMBO"],
        ],
        prog: Math.min(1, xs.completed / 8),
        progTxt: `${Math.min(8, xs.completed)}/8 TRACES WATCHED TO THE END`,
        // the misconceptions behind wrong picks (research A §F4), most frequent first
        note: (() => {
          const ms = xs.models || {};
          const top = MODEL_IDS.filter((id) => ms[id] > 0).sort((a, b) => ms[b] - ms[a]);
          const kids = [h("span", { class: "label" }, "MISREADS")];
          if (!top.length) kids.push(h("span", { class: "rg-mrnone" }, "none yet"));
          top.slice(0, 3).forEach((id, i) => kids.push(h("span", { class: "rg-mr" + (i === 0 && ms[id] >= 2 ? " is-top" : "") }, `${MODELS[id].short} ×${ms[id]}`)));
          if (xs.drill && xs.drill.best) kids.push(h("span", { class: "rg-mr rg-mr--drill" }, `BASE-CASE DRILL ${xs.drill.best}/${DRILL_TOTAL}`));
          return kids;
        })(),
      },
      dp: {
        rows: [
          [`${dpCleared}/5`, "TABLES CLEARED"],
          [fmt(ds.tables), "RUNS"],
          [fmt(ds.cells), "CELLS FILLED"],
        ],
        prog: dpCleared / 5,
        progTxt: `${dpCleared}/5 PROBLEMS`,
      },
      greedy: {
        rows: [
          [`${broken}/6`, "GREEDIES BROKEN"],
          [gs.unbreakable ? "FOUND" : "???", "THE UNBREAKABLE"],
          [fmt(gs.attempts), "ATTEMPTS"],
        ],
        prog: (broken + (gs.unbreakable ? 1 : 0)) / 7,
        progTxt: `${broken + (gs.unbreakable ? 1 : 0)}/7 TARGETS`,
      },
      stress: (() => {
        const ss = OPT.stressStats ? OPT.stressStats() : { fixed: 0, total: 5, runs: 0, tests: 0 };
        return {
          rows: [
            [`${ss.fixed}/${ss.total}`, "BUGS FIXED"],
            [fmt(ss.runs), "RUNS"],
            [fmt(ss.tests), "TESTS FIRED"],
          ],
          prog: ss.total ? ss.fixed / ss.total : 0,
          progTxt: `${ss.fixed}/${ss.total} TARGETS`,
        };
      })(),
    };
    const openLab = (id) => {
      sfx("select");
      OPT.go("range", { lab: id });
    };
    root.appendChild(
      h(
        "div",
        { class: "rg-hero" },
        h("div", { class: "label label--red" }, "LIVE-FIRE LABS // 4 LANES OPEN"),
        h("div", { class: "h1 rg-title" }, "THE RANGE"),
        h("p", { class: "lead" }, "The briefings showed you the moves. Here you try them yourself: x-ray real recursion, fill DP tables by hand, hunt for inputs that break greedy algorithms, and stress-test your own solutions against a brute force."),
      ),
    );
    root.appendChild(
      h(
        "div",
        { class: "rg-cards stagger" },
        LABS.map((L, i) => {
          const st = STATS[L.id];
          return h(
            "div",
            {
              class: `card card--hover rg-card rg-card--${L.id}`,
              tabindex: "0",
              role: "link",
              "aria-label": `Open ${L.name}`,
              onclick: () => openLab(L.id),
              onkeydown: (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openLab(L.id);
                }
              },
              onmouseenter: () => sfx("hover"),
            },
            h("div", { class: "rg-art", html: ART[L.id] }),
            h(
              "div",
              { class: "rg-cardbody" },
              h("div", { class: "row row--between rg-cardtop" }, h("span", { class: "label label--red" }, `LAB ${L.num} · ${L.kicker}`), h("span", { class: "rg-eps" }, L.eps.map((e) => h("span", { class: "chip chip--cyan" }, e)))),
              h("div", { class: "h2 rg-cardname" }, L.name),
              h("p", { class: "rg-pitch" }, L.pitch),
              h("div", { class: "rg-cardstats" }, st.rows.map(([v, l]) => h("div", { class: "rg-cs" }, h("b", null, v), h("span", null, l)))),
              st.note ? h("div", { class: "rg-cardnote" }, st.note) : null,
              h("div", { class: "rg-prog" }, bar(st.prog, "var(--red)", "bar--thin"), h("span", { class: "label" }, st.progTxt)),
              h("div", { class: "row rg-cta" }, h("span", { class: "btn btn--sm" }, "ENTER LAB"), h("span", { class: "kbd" }, String(i + 1))),
            ),
          );
        }),
      ),
    );
    root.appendChild(
      h(
        "div",
        { class: "rg-manual" },
        h("div", { class: "label label--amber" }, "FIELD MANUAL"),
        h(
          "div",
          { class: "rg-rules" },
          h("div", null, h("b", null, "PREDICT FIRST."), " Guessing a value before you see it (even wrongly) makes the real answer stick far better than watching."),
          h("div", null, h("b", null, "FILL IT BY HAND."), " The table IS the algorithm. Once you can fill it, the code is just a transcript."),
          h("div", null, h("b", null, "ATTACK, THEN PROVE."), " Hunt counterexamples on tiny inputs. If none survive, look for the exchange argument."),
          h("div", null, h("b", null, "TRUST NOTHING UNTESTED."), " A brute force plus random tiny inputs finds your bug before the judge does — and hands you the smallest failing case."),
        ),
      ),
    );
    ctx.on(document, "keydown", (e) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".modal-wrap")) return;
      const i = "1234".indexOf(e.key);
      if (i >= 0 && e.key) openLab(LABS[i].id);
    });
  }

  /* ================================================================== *
   * register                                                             *
   * ================================================================== */
  OPT.register("range", {
    title: "Range",
    render(root, params) {
      const ctx = makeCtx();
      root.classList.add("rg-view");
      const lab = (params && params.lab) || "";
      try {
        if (lab === "xray") renderXray(root, ctx, params);
        else if (lab === "dp") renderDP(root, ctx, params);
        else if (lab === "greedy") renderGreedy(root, ctx, params);
        else if (lab === "stress" && OPT.stressLab) OPT.stressLab(root, { ctx, labHeader, sfx });
        else renderHub(root, ctx);
      } catch (e) {
        ctx.dispose();
        throw e;
      }
      return () => ctx.dispose();
    },
    /* exposed for verification scripts; not used by other views */
    _internals: {
      pyR, pyRR, TRACER_PY, PRESETS, CUSTOM, parseEntry, runSim, buildTrace, layoutTrace, fibCalls, sameValue, predictChoices, DP, GR, STRATS, CHALLENGES, parseField, parseCellVal, PYO_BASE, PY,
      // X-Ray v2 (checked by tools/check_xray.py)
      RETURN_PRESETS, MODELS, popModels, popChoices, popModelOf, orderOptions, printLines, loopLines, activeLines, fifoLines, ssNoUndo, ssOuterFirst, combineText, unfoldTrace, baseValue, pyPrint, DRILL, DRILL_TOTAL,
    },
  });
})();
