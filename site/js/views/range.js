/* =====================================================================
   OPTIMAL// · THE RANGE — hands-on labs
   01 RECURSION X-RAY   run Python (Pyodide, lazy-loaded) or the built-in
                        JS simulator; watch the call tree; predict returns
   02 DP LAB            state first → build the recurrence, judged by a
                        brute force → fill the table by hand; plus
                        misconception probes (research A §F6)
   03 BREAK THE GREEDY  v2: a rule tournament judged by a brute force,
                        exchange-argument proofs as Parsons puzzles, the
                        misconceptions behind wrong calls (research A §F7);
                        plus craft inputs that make greedy strategies fail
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
      // Trust mode, per function (by preset id): tp = last trace predictions on it ("1" right / "0" wrong), traced /
      // trusted / wrote = the day each stage was first done, typed = Trust passed with both parts typed, check counts
      trust: {},
    },
    // DP Lab v2: misconception tally (research A §F6), recipe tests, probes
    dp: { tables: 0, cells: 0, probs: {}, mis: { state: 0, cases: 0, base: 0, order: 0, greedy: 0, alldp: 0, minmax: 0, shape: 0 }, recent: [], tests: 0, probe: { runs: 0, best: 0, clears: 0 } },
    // Greedy Lab v2: misconception tally (research A §F7), tournament records per arena, proofs built
    greedy: { ch: {}, attempts: 0, ebAttempts: 0, ebSeen: [], unbreakable: false, mis: { local: 0, obvious: 0, examples: 0, sibling: 0, never: 0 }, recent: [], tour: {}, proof: {} },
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
      pitch: "Run real recursive Python and watch the call tree grow, then unwind. Predict what prints and what each call sends back, drill the base cases, then trust the smaller call and write it yourself.",
    },
    {
      id: "dp",
      num: "02",
      tab: "DP LAB",
      name: "DP LAB",
      kicker: "STATE · RECURRENCE · TABLE",
      eps: ["E4"],
      pitch: "State first: say what one cell means, build the recurrence and let a brute force judge it on every small input, then fill the table by hand. Plus probes for the classic DP mix-ups.",
    },
    {
      id: "greedy",
      num: "03",
      tab: "GREEDY",
      name: "BREAK THE GREEDY",
      kicker: "TOURNAMENT · PROOF · COUNTEREXAMPLES",
      eps: ["E5"],
      pitch: "Call which greedy rules survive a brute-force judge, assemble the exchange-argument proof for the ones that are right, and build inputs that break the rest.",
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
      id: "largest",
      title: "LARGEST IN A LIST",
      tag: "E1",
      fn: "largest",
      entry: "largest([3, 5, 2, 4])",
      code: [
        "def largest(nums):",
        "    if len(nums) == 1:",
        "        return nums[0]                # BASE: one number is the largest",
        "    rest = largest(nums[1:])          # TRUST: the largest after nums[0]",
        "    return max(nums[0], rest)         # COMBINE on the way back up",
      ].join("\n"),
      note: "total's twin: the combine keeps the bigger number instead of adding. Here the smallest list has ONE number, because an empty list has no largest. Predict what each call sends back up.",
      check: (a) => (a.length === 1 && Array.isArray(a[0]) && a[0].length >= 1 && intList(a[0], 12, -1e6, 1e6) ? null : "The simulator runs largest(list) for 1 to 12 whole numbers."),
      sim(T, nums) {
        const largest = (nums) =>
          T.call("largest", ["nums"], [nums], () => {
            if (nums.length === 1) return nums[0];
            const rest = largest(nums.slice(1));
            return Math.max(nums[0], rest);
          });
        return largest(nums);
      },
      tests: ["largest([7])", "largest([-3, -8])", "largest([2, 9, 4, 1])"],
    },
    {
      id: "rev",
      title: "REVERSE A STRING",
      tag: "E1",
      fn: "rev",
      entry: "rev('top')",
      code: [
        "def rev(s):",
        "    if not s:",
        "        return ''                     # BASE: nothing left to reverse",
        "    rest = rev(s[1:])                 # TRUST: the rest of s, reversed",
        "    return rest + s[0]                # COMBINE: the first letter goes LAST",
      ].join("\n"),
      note: "The call hands back the rest of the string already reversed, so each frame only puts its own first letter at the END. The letters come back in reverse as the calls unwind.",
      check: (a) => (a.length === 1 && typeof a[0] === "string" && a[0].length <= 12 && /^[A-Za-z0-9 ]*$/.test(a[0]) ? null : "The simulator runs rev(text) for up to 12 letters, digits or spaces."),
      sim(T, s) {
        const rev = (s) =>
          T.call("rev", ["s"], [s], () => {
            if (!s.length) return "";
            const rest = rev(s.slice(1));
            return rest + s[0];
          });
        return rev(s);
      },
      tests: ["rev('abc')", "rev('stop')", "rev('level')"],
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
    if (p.id === "largest")
      p.unfold = (n) => {
        const a = parseIntList(n.args[0]);
        return a && a.length > 1 && n.kids.length === 1 ? [`max(${a[0]}, `, { k: 0, bare: true }, ")"] : null;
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
      if (S[i] === "'" || S[i] === '"') {
        const q = S[i++];
        const esc = { n: "\n", t: "\t", "\\": "\\", "'": "'", '"': '"' };
        let str = "";
        while (i < S.length && S[i] !== q) {
          if (S[i] === "\\") {
            if (!Object.prototype.hasOwnProperty.call(esc, S[i + 1])) fail("only simple escapes are simulated");
            str += esc[S[i + 1]];
            i += 2;
          } else str += S[i++];
        }
        if (S[i] !== q) fail("a string is missing its closing quote");
        i++;
        return str;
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
      fail("only whole numbers, strings, lists and names are simulated");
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
    const q = /^'([^'\\]*)'$/.exec(b); // a string answer typed without its quotes: rev('p') returns p
    if (q && !/['"]/.test(a)) return a === q[1];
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

  /* TRUST MODE (research A §F5: "the recursive call becomes a sealed box that returns the right answer; the learner
     writes only the base case and the combine step" — then each pattern runs Trace → Trust → Write). One item per
     pure preset (same id). The judge is TRUST_PY, run in Pyodide through OPT.pyrun; tools/check_trust.py runs the
     very same source in CPython. It checks (a) the base case on every input — right answer where it fires, and
     everywhere else the recursive call must shrink toward it and stay inside the function's domain — then (b) the
     combine ONE level deep, every sealed call answered by the oracle, then the learner's whole function for real.
     `inputs` are Python literals, smallest first (closed under the recursion: check_trust.py proves it). Every
     wrong option declares where it fails (`fail.at`) and how (`fail.kind`), and the checker runs it to prove that;
     `why` is the lesson shown with the verdict (on its own when an option is judged without Python). */
  const TRUST_NODE = [
    "class Node:",
    "    def __init__(self, val, left=None, right=None):",
    "        self.val, self.left, self.right = val, left, right",
    "    def __repr__(self):",
    "        if self.right is not None:",
    '            return f"Node({self.val}, {self.left!r}, {self.right!r})"',
    "        if self.left is not None:",
    '            return f"Node({self.val}, {self.left!r})"',
    '        return f"Node({self.val})"',
    "",
    "def _nodes(t):",
    "    return 0 if t is None else 1 + _nodes(t.left) + _nodes(t.right)",
  ].join("\n");
  const TRUST = [
    {
      id: "sum",
      fn: "total",
      params: ["nums"],
      kicker: "SUM OF A LIST",
      what: "the sum of the numbers in nums",
      oracle: "def _want(nums):\n    return sum(nums)",
      size: "len(nums)",
      small: "len(nums) <= 2",
      boxes: [{ v: "rest", call: "total(nums[1:])", says: "the sum of everything after nums[0]" }],
      inputs: ["[]", "[7]", "[-3]", "[4]", "[1]", "[2, 4]", "[4, 1]", "[-2, 7]", "[5, 2, 4]", "[-1, 4, 1]", "[3, -1, 4, 1]"],
      say: { "[]": "the empty list" },
      base: ["not nums", "0"],
      comb: "nums[0] + rest",
      by: "adding nums[0] to it",
      baseOpts: [
        { c: "not nums", r: "0" },
        { c: "len(nums) == 1", r: "nums[0]", m: "base", fail: { at: "[]", kind: "stuck" }, why: "Fine for every list with something in it, but [] is a list too, and the smallest one. total([]) gets past this base case and calls total([]) again, forever." },
        { c: "not nums", r: "1", m: "base", fail: { at: "[]", kind: "value" }, why: "Right input, wrong answer: total([]), the sum of nothing, is 0. That 1 rides the whole way back up, so every total comes out 1 too big." },
        { c: "not nums", r: "None", m: "base", fail: { at: "[]", kind: "value" }, why: "A base case hands its caller a real answer. total([]) returning None means the caller works out nums[0] + None, which crashes." },
      ],
      combOpts: [
        { v: "nums[0] + rest" },
        { v: "rest", m: "active", fail: { at: "[7]", kind: "wrong" }, why: "The box already holds the sum of the rest; this frame only has to add its own number, and it skipped that. total([7]) comes out 0." },
        { v: "rest + 1", fail: { at: "[7]", kind: "wrong" }, why: "That counts the numbers instead of adding them up: total([7]) comes out 1." },
        { v: "nums[0] + nums[1]", fail: { kind: "nobox" }, why: "This doesn't trust the box: it ignores rest and reaches for the next number by hand, and a one-number list has no nums[1]." },
      ],
      accept: { base: [["len(nums) == 0", "0"], ["nums == []", "0"]], comb: ["rest + nums[0]", "sum([nums[0], rest])"] },
      reject: { base: [{ c: "nums is None", r: "0", at: "[]", kind: "stuck" }], comb: [{ v: "sum(nums)", kind: "nobox" }, { v: "nums[0] + total(nums[1:])", kind: "selfcall" }] },
    },
    {
      id: "largest",
      fn: "largest",
      params: ["nums"],
      kicker: "LARGEST IN A LIST",
      what: "the largest number in nums (it's never empty)",
      oracle: "def _want(nums):\n    return max(nums)",
      size: "len(nums)",
      small: "len(nums) <= 2",
      domain: "len(nums) >= 1",
      nodomain: "The largest of an empty list doesn't exist.",
      boxes: [{ v: "rest", call: "largest(nums[1:])", says: "the largest number after nums[0]" }],
      inputs: ["[7]", "[-3]", "[4]", "[2]", "[-1]", "[5, 2]", "[2, 4]", "[-4, -1]", "[5, 2, 4]", "[-5, -4, -1]", "[3, 5, 2, 4]"],
      say: { "[7]": "one number" },
      base: ["len(nums) == 1", "nums[0]"],
      comb: "max(nums[0], rest)",
      by: "keeping the bigger of nums[0] and it",
      baseOpts: [
        { c: "len(nums) == 1", r: "nums[0]" },
        { c: "not nums", r: "0", m: "base", fail: { at: "[7]", kind: "domain" }, why: "Stopping at [] means inventing an answer for a list that has no largest number. 0 looks harmless, but it beats every negative: largest([-3]) comes out 0. The smallest list with an answer is one number, like [7]." },
        { c: "len(nums) == 1", r: "0", m: "base", fail: { at: "[7]", kind: "value" }, why: "Right input, wrong answer: the largest number in [7] is 7, not 0." },
        { c: "len(nums) == 1", r: "nums", m: "base", fail: { at: "[7]", kind: "value" }, why: "That returns the list [7] itself. The caller needs a number it can compare with max(), not a list." },
      ],
      combOpts: [
        { v: "max(nums[0], rest)" },
        { v: "nums[0] + rest", fail: { at: "[5, 2]", kind: "wrong" }, why: "That's total's combine. Here the box holds the largest of the rest, so adding nums[0] to it gives 7 for [5, 2]." },
        { v: "rest", m: "active", fail: { at: "[5, 2]", kind: "wrong" }, why: "This frame never looks at its own number. For [5, 2] the 5 is lost and the answer comes out 2." },
        { v: "max(nums[0], nums[1])", fail: { kind: "nobox" }, why: "That compares two neighbours and ignores rest, so it never trusts the box: [-5, -4, -1] would come out -4." },
      ],
      accept: { base: [["len(nums) < 2", "nums[0]"], ["len(nums) == 1", "nums[-1]"]], comb: ["nums[0] if nums[0] > rest else rest", "max(rest, nums[0])"] },
      reject: { base: [{ c: "len(nums) == 2", r: "max(nums)", at: "[7]", kind: "domain" }], comb: [{ v: "max(nums)", kind: "nobox" }] },
    },
    {
      id: "rev",
      fn: "rev",
      params: ["s"],
      kicker: "REVERSE A STRING",
      what: "the string s, backwards",
      oracle: "def _want(s):\n    return s[::-1]",
      size: "len(s)",
      small: "len(s) <= 2",
      boxes: [{ v: "rest", call: "rev(s[1:])", says: "s without its first letter, reversed" }],
      inputs: ["''", "'b'", "'c'", "'p'", "'ab'", "'bc'", "'op'", "'abc'", "'top'", "'stop'"],
      say: { "''": "the empty string" },
      base: ["not s", "''"],
      comb: "rest + s[0]",
      by: "putting s[0] at the end of it",
      baseOpts: [
        { c: "not s", r: "''" },
        { c: "len(s) == 1", r: "s", m: "base", fail: { at: "''", kind: "stuck" }, why: "Every one-letter string stops here, but '' is a string too. rev('') gets past this base case and calls rev('') again: ''[1:] is still ''." },
        { c: "not s", r: "s[0]", m: "base", fail: { at: "''", kind: "ret" }, why: "Right input, but '' has no first letter, so s[0] raises IndexError. The empty string reversed is just ''." },
        { c: "len(s) <= 1", r: "''", m: "base", fail: { at: "'b'", kind: "value" }, why: "Catching one-letter strings is fine, but rev('b') is 'b', not ''. This base case deletes the last letter of every answer." },
      ],
      combOpts: [
        { v: "rest + s[0]" },
        { v: "s[0] + rest", fail: { at: "'ab'", kind: "wrong" }, why: "That puts the first letter back at the front, which rebuilds s instead of reversing it: rev('ab') comes out 'ab'. Reversed, the first letter goes last." },
        { v: "rest", m: "active", fail: { at: "'b'", kind: "wrong" }, why: "This frame drops its own letter, so rev('b') comes out ''. Every frame has to put s[0] somewhere." },
        { v: "rest[::-1] + s[0]", fail: { at: "'abc'", kind: "wrong" }, why: "The box is already reversed. Flipping it again undoes the work: for 'abc' the box says 'cb', you turn it back into 'bc' and get 'bca'. Trust the box as it is." },
      ],
      accept: { base: [["s == ''", "''"], ["len(s) <= 1", "s"], ["len(s) == 0", "s"]], comb: ["rest + s[:1]", "''.join([rest, s[0]])"] },
      reject: { base: [], comb: [{ v: "s[::-1]", kind: "nobox" }, { v: "rev(s[1:]) + s[0]", kind: "selfcall" }] },
    },
    {
      id: "depth",
      fn: "depth",
      params: ["node"],
      kicker: "DEPTH OF A TREE",
      what: "how many nodes are on the longest path from node down to a leaf (0 for no tree)",
      hint: "node.left / node.right: the subtrees (None when missing)",
      setup: TRUST_NODE,
      oracle: "def _want(node):\n    level, d = ([node] if node else []), 0\n    while level:\n        d += 1\n        level = [k for n in level for k in (n.left, n.right) if k]\n    return d",
      size: "_nodes(node)",
      small: "_nodes(node) <= 2",
      boxes: [
        { v: "left", call: "depth(node.left)", says: "the depth of the left subtree" },
        { v: "right", call: "depth(node.right)", says: "the depth of the right subtree" },
      ],
      inputs: ["None", "Node(1)", "Node(1, Node(2))", "Node(1, None, Node(2))", "Node(1, Node(2), Node(3))", "Node(1, Node(2, Node(3)))", "Node(1, Node(2), Node(3, Node(4)))", "Node(1, Node(2, Node(4), Node(5)), Node(3))"],
      say: { None: "the empty tree", "Node(1)": "a single node", "Node(1, Node(2))": "a node with one child", "Node(1, None, Node(2))": "a node with only a right child", "Node(1, Node(2), Node(3))": "a node with two leaves" },
      base: ["node is None", "0"],
      comb: "1 + max(left, right)",
      by: "taking the deeper side and adding 1 for this node",
      baseOpts: [
        { c: "node is None", r: "0" },
        { c: "node.left is None and node.right is None", r: "1", m: "base", fail: { at: "None", kind: "cond" }, why: "A leaf check reads node.left, and the empty tree (None) has no .left. Every missing child turns into a depth(None) call, so None is the input to catch; if node is None: return 0 covers the leaves too." },
        { c: "node is None", r: "1", m: "base", fail: { at: "None", kind: "value" }, why: "An empty tree (None) has no nodes, so its depth is 0. With 1, every missing child counts as one more level and every answer comes out 1 too deep." },
        { c: "node is None", r: "None", m: "base", fail: { at: "None", kind: "value" }, why: "The caller takes max(left, right) and adds 1. depth(None) returning None isn't a number: max can't compare it with an int, and 1 + None crashes. The empty tree's depth is 0." },
      ],
      combOpts: [
        { v: "1 + max(left, right)" },
        { v: "max(left, right)", m: "active", fail: { at: "Node(1)", kind: "wrong" }, why: "That's the deeper subtree without this node, so a single node like Node(1) comes out 0. Each frame adds 1 for itself." },
        { v: "1 + left + right", fail: { at: "Node(1, Node(2), Node(3))", kind: "wrong" }, why: "That counts every node, not the levels on the longest path: Node(1, Node(2), Node(3)) has 3 nodes but depth 2. Keep the deeper side; don't add both." },
        { v: "1 + left", fail: { at: "Node(1, None, Node(2))", kind: "wrong" }, why: "This only trusts the left box. Node(1, None, Node(2)) is deep on the right: depth 2, not 1. Use both boxes and keep the deeper one." },
      ],
      accept: { base: [["not node", "0"], ["node == None", "0"]], comb: ["max(left, right) + 1", "1 + (left if left > right else right)", "max(left + 1, right + 1)"] },
      reject: { base: [{ c: "node.left is None", r: "1", at: "None", kind: "cond" }], comb: [{ v: "1 + max(depth(node.left), depth(node.right))", kind: "selfcall" }] },
    },
    {
      id: "fib",
      fn: "fib",
      params: ["n"],
      kicker: "FIBONACCI",
      what: "the nth Fibonacci number: 0, 1, 1, 2, 3, 5, 8, …",
      oracle: "def _want(n):\n    a, b = 0, 1\n    for _ in range(n):\n        a, b = b, a + b\n    return a",
      size: "n",
      small: "n <= 2",
      domain: "n >= 0",
      nodomain: "Fibonacci numbers start at fib(0): there's no fib(-1).",
      boxes: [
        { v: "a", call: "fib(n - 1)", says: "the Fibonacci number just before" },
        { v: "b", call: "fib(n - 2)", says: "the one before that" },
      ],
      inputs: ["0", "1", "2", "3", "4", "5", "6", "7"],
      say: {},
      base: ["n < 2", "n"],
      comb: "a + b",
      by: "adding the two together",
      baseOpts: [
        { c: "n < 2", r: "n" },
        { c: "n == 0", r: "0", m: "base", fail: { at: "1", kind: "domain" }, why: "Two boxes need two base cases. fib(1) gets past this one and asks for fib(0) and fib(-1), and there's no fib(-1). Stop at both 0 and 1." },
        { c: "n == 1", r: "1", m: "base", fail: { at: "0", kind: "domain" }, why: "fib(0) is a real input (it's 0), but it gets past this base case and asks for fib(-1). Catch 0 as well." },
        { c: "n < 2", r: "1", m: "base", fail: { at: "0", kind: "value" }, why: "Right inputs, wrong answer for one of them: fib(0) is 0, not 1. That extra 1 spreads up to every answer: fib(2) comes out 2." },
      ],
      combOpts: [
        { v: "a + b" },
        { v: "a", fail: { at: "3", kind: "wrong" }, why: "That's only the number just before. Each Fibonacci number is the sum of the two before it: fib(3) = fib(2) + fib(1) = 2." },
        { v: "a + b + 1", fail: { at: "2", kind: "wrong" }, why: "The + 1 counts calls, not values. fib(2) = fib(1) + fib(0) = 1 + 0 = 1, nothing extra." },
        { v: "fib(n - 1) + fib(n - 2)", fail: { kind: "selfcall" }, why: "Right sum, but it calls fib twice more instead of using the boxes: a and b already hold those two answers." },
      ],
      accept: { base: [["n <= 1", "n"], ["n in (0, 1)", "n"]], comb: ["b + a", "sum((a, b))"] },
      reject: { base: [{ c: "n < 0", r: "0", at: "0", kind: "domain" }], comb: [{ v: "a * b", at: "2", kind: "wrong" }] },
    },
    {
      id: "power",
      fn: "power",
      params: ["x", "n"],
      kicker: "FAST POWER",
      what: "x to the power n, for n ≥ 0",
      hint: "n // 2 halves n, rounding down: 5 // 2 is 2",
      oracle: "def _want(x, n):\n    return x ** n",
      size: "n",
      small: "n <= 2",
      domain: "n >= 0",
      boxes: [{ v: "half", call: "power(x, n // 2)", says: "x to the power n // 2" }],
      inputs: ["2, 0", "3, 0", "-2, 0", "2, 1", "3, 1", "-2, 1", "2, 2", "3, 2", "2, 3", "-2, 3", "2, 5", "2, 10"],
      say: {},
      base: ["n == 0", "1"],
      comb: "half * half if n % 2 == 0 else half * half * x",
      by: "squaring it, times one more x when n is odd",
      baseOpts: [
        { c: "n == 0", r: "1" },
        { c: "n == 1", r: "x", m: "base", fail: { at: "2, 0", kind: "stuck" }, why: "power(2, 0) gets past this base case, and halving 0 gives 0 again: it calls power(2, 0) forever. Catch n == 0 (x⁰ is 1) and every n reaches it." },
        { c: "n == 0", r: "0", m: "base", fail: { at: "2, 0", kind: "value" }, why: "x⁰ is 1, so power(2, 0) is 1, not 0. A 0 here multiplies through every answer: power(2, 10) comes out 0." },
        { c: "n == 0", r: "x", m: "base", fail: { at: "2, 0", kind: "value" }, why: "x⁰ is 1 for every x, so power(2, 0) must be 1. Returning x throws every bigger answer off too." },
      ],
      combOpts: [
        { v: "half * half if n % 2 == 0 else half * half * x" },
        { v: "half * half", fail: { at: "2, 1", kind: "wrong" }, why: "Right for even n, but an odd n loses its leftover x (n // 2 rounds down): power(2, 1) comes out 1." },
        { v: "half * half * x", fail: { at: "2, 2", kind: "wrong" }, why: "Right for odd n, but an even n gets one x too many: power(2, 2) comes out 8. Only an odd n has a leftover x." },
        { v: "power(x, n - 1) * x", fail: { kind: "selfcall" }, why: "Correct maths, but it ignores the box and makes n calls instead of about log₂ n. half already holds x to the n // 2: square it." },
      ],
      accept: { base: [["not n", "1"]], comb: ["half * half * (x if n % 2 else 1)", "half ** 2 * x ** (n % 2)", "half * half * x if n % 2 else half * half", "(half * half) * (x if n % 2 == 1 else 1)"] },
      reject: { base: [], comb: [{ v: "half * 2", at: "3, 1", kind: "wrong" }, { v: "x ** n", kind: "nobox" }] },
    },
  ];
  const TRUST_BY = {};
  TRUST.forEach((T) => (TRUST_BY[T.id] = T));
  const TRUST_STEPS = 200000;
  const TRUST_DEEP = 100;
  /* The judge (stdin: the config JSON from trustCfg; stdout: one JSON line). sys.settrace guards only the learner's
     code: TRUST_STEPS lines (an infinite loop), TRUST_DEEP frames at once (a recursion that never bottoms out), and
     the most copies of one function open at once (Write must really recurse). check_trust.py runs this same text. */
  const TRUST_PY = String.raw`
import sys, json, ast, io, contextlib, traceback

LIMIT = 200000
DEEP = 100
MINE = ("<base>", "<return>", "<combine>", "<function>")


class _Budget(BaseException):
    pass


class _Deep(BaseException):
    pass


class _Self(Exception):
    pass


class _Guard:
    def __init__(self):
        self.steps = 0
        self.depth = 0
        self.live = {}
        self.rec = 0

    def tr(self, frame, event, arg):
        code = frame.f_code
        if code.co_filename not in MINE:
            return None
        if event == "call":
            self.depth += 1
            k = self.live.get(code, 0) + 1
            self.live[code] = k
            if k > self.rec:
                self.rec = k
            if self.depth > DEEP:
                raise _Deep()
        elif event == "line":
            self.steps += 1
            if self.steps > LIMIT:
                raise _Budget()
        elif event == "return":
            self.depth -= 1
            self.live[code] = self.live.get(code, 1) - 1
        return self.tr

    def run(self, f):
        sys.settrace(self.tr)
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                return f()
        finally:
            sys.settrace(None)


def _err(e):
    line = None
    if isinstance(e, SyntaxError) and e.filename in MINE:
        line = e.lineno
    rows = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == "<function>"]
    if rows:
        # the depth guard fires as a new call starts, while that frame still sits on its def line: blame the caller's line
        line = rows[-2] if isinstance(e, _Deep) and len(rows) >= 2 else rows[-1]
    if isinstance(e, _Budget):
        return {"type": "StepLimit", "msg": "over %d steps" % LIMIT, "line": line}
    if isinstance(e, (_Deep, RecursionError)):
        return {"type": "RecursionError", "msg": "over %d calls deep" % DEEP, "line": line}
    if isinstance(e, _Self):
        return {"type": "SelfCall", "msg": str(e), "line": line}
    msg = e.msg if isinstance(e, SyntaxError) else str(e)
    return {"type": type(e).__name__, "msg": str(msg)[:200], "line": line}


def _r(v):
    try:
        s = repr(v)
    except Exception:
        s = "<" + type(v).__name__ + ">"
    return s if len(s) <= 60 else s[:59] + "\u2026"


def _same(a, b):
    return type(a) is type(b) and a == b


def _names(tree):
    return {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)}


def _calls(tree, fn):
    return any(isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id == fn for n in ast.walk(tree))


def _no_self(*a, **k):
    raise _Self("a base case answers without calling the function")


def _prep(it):
    ns = {"__name__": "trust"}
    exec(it.get("setup") or "", ns)
    exec(it["oracle"], ns)
    pl = ", ".join(it["params"])
    lam = lambda src: eval("lambda %s: (%s)" % (pl, src), ns)
    P = {"ns": ns, "fn": it["fn"], "params": it["params"], "pl": pl, "want": ns["_want"], "inputs": it["inputs"],
         "size": lam(it["size"]), "small": lam(it["small"]), "dom": lam(it.get("domain") or "True")}
    P["boxes"] = []
    for b in it["boxes"]:
        call = ast.parse(b["call"], mode="eval").body
        src = "(" + ", ".join(ast.unparse(a) for a in call.args) + ",)"
        P["boxes"].append({"v": b["v"], "call": b["call"], "args": compile(src, "<box>", "eval")})
    P["canon"] = compile(it["base"][0], "<canon>", "eval")
    return P


def _args(P, lit):
    return eval("(" + lit + ",)", P["ns"])


def _env(P, args):
    env = dict(P["ns"])
    env.update(zip(P["params"], args))
    return env


def _fmt(P, args):
    return "%s(%s)" % (P["fn"], ", ".join(_r(a) for a in args))


def _mismatch(out, got, want):
    out["got"], out["want"] = _r(got), _r(want)
    if type(got) is not type(want):
        out["types"] = [type(got).__name__, type(want).__name__]
    return out


def _base(P, cond, ret):
    fn = P["fn"]
    if _calls(cond[2], fn) or _calls(ret[2], fn):
        return {"ok": False, "kind": "selfcall"}
    fired = []
    for lit in P["inputs"]:
        args = _args(P, lit)
        env = _env(P, args)
        env[fn] = _no_self
        try:
            hit = _Guard().run(lambda: bool(eval(cond[1], env)))
        except BaseException as e:
            return {"ok": False, "kind": "cond", "at": lit, "err": _err(e)}
        if hit:
            try:
                v = _Guard().run(lambda: eval(ret[1], env))
            except BaseException as e:
                return {"ok": False, "kind": "ret", "at": lit, "err": _err(e)}
            w = P["want"](*_args(P, lit))
            if not _same(v, w):
                return _mismatch({"ok": False, "kind": "value", "at": lit}, v, w)
            if not P["small"](*_args(P, lit)):
                return {"ok": False, "kind": "big", "at": lit}
            fired.append(lit)
            continue
        for b in P["boxes"]:
            try:
                sub = eval(b["args"], env)
            except Exception as e:
                return {"ok": False, "kind": "crash", "at": lit, "call": b["call"], "err": _err(e)}
            if not P["dom"](*sub):
                return {"ok": False, "kind": "domain", "at": lit, "sub": _fmt(P, sub)}
            if not P["size"](*sub) < P["size"](*_args(P, lit)):
                return {"ok": False, "kind": "stuck", "at": lit, "sub": _fmt(P, sub)}
    return {"ok": True, "n": len(P["inputs"]), "fired": fired}


def _comb(P, comb):
    fn = P["fn"]
    if _calls(comb[2], fn):
        return {"ok": False, "kind": "selfcall"}
    used = _names(comb[2])
    if not any(b["v"] in used for b in P["boxes"]):
        return {"ok": False, "kind": "nobox"}
    n = 0
    for lit in P["inputs"]:
        env = _env(P, _args(P, lit))
        if eval(P["canon"], env):
            continue
        env[fn] = P["want"]
        boxes = []
        for b in P["boxes"]:
            sub = eval(b["args"], env)
            v = P["want"](*sub)
            env[b["v"]] = v
            boxes.append([_fmt(P, sub), _r(v)])
        try:
            got = _Guard().run(lambda: eval(comb[1], env))
        except BaseException as e:
            return {"ok": False, "kind": "crash", "at": lit, "boxes": boxes, "err": _err(e)}
        w = P["want"](*_args(P, lit))
        if not _same(got, w):
            return _mismatch({"ok": False, "kind": "wrong", "at": lit, "boxes": boxes}, got, w)
        n += 1
    return {"ok": True, "n": n}


def _tests(P, f):
    n, first, rec, res = 0, None, 0, []
    for lit in P["inputs"]:
        g = _Guard()
        try:
            got = g.run(lambda: f(*_args(P, lit)))
        except BaseException as e:
            res.append(0)
            if first is None:
                first = {"kind": "crash", "at": lit, "err": _err(e)}
            continue
        rec = max(rec, g.rec)
        w = P["want"](*_args(P, lit))
        res.append(1 if _same(got, w) else 0)
        if res[-1]:
            n += 1
        elif first is None:
            first = _mismatch({"kind": "wrong", "at": lit}, got, w)
    out = {"ok": first is None, "n": n, "total": len(P["inputs"]), "rec": rec >= 2, "res": res}
    if first:
        out.update(first)
    return out


def _full(P, cond, ret, comb):
    src = "def %s(%s):\n    if %s:\n        return %s\n" % (P["fn"], P["pl"], cond[0], ret[0])
    for b in P["boxes"]:
        src += "    %s = %s\n" % (b["v"], b["call"])
    src += "    return %s\n" % comb[0]
    env = dict(P["ns"])
    exec(compile(src, "<function>", "exec"), env)
    return _tests(P, env[P["fn"]])


def _write(P, code):
    try:
        compiled = compile(code, "<function>", "exec")
    except SyntaxError as e:
        return {"ok": False, "stage": "load", "err": _err(e)}
    env = dict(P["ns"])
    try:
        _Guard().run(lambda: exec(compiled, env))
    except BaseException as e:
        return {"ok": False, "stage": "load", "err": _err(e)}
    f = env.get(P["fn"])
    if not callable(f):
        return {"ok": False, "stage": "load", "err": {"type": "NameError", "msg": "define %s(%s)" % (P["fn"], P["pl"]), "line": None}}
    out = _tests(P, f)
    if out["ok"] and not out["rec"]:
        out["ok"] = False
        out["kind"] = "notrec"
    return out


def _trust_main(cfg):
    try:
        P = _prep(cfg["item"])
    except Exception as e:
        return {"fatal": "item: %r" % (e,)}
    if cfg.get("mode") == "write":
        return _write(P, str(cfg.get("code") or ""))
    parts = {}
    for key, name in (("cond", "<base>"), ("ret", "<return>"), ("comb", "<combine>")):
        src = str(cfg.get(key) or "").strip()
        if not src:
            parts[key] = None
            continue
        try:
            tree = ast.parse(src, filename=name, mode="eval")
            parts[key] = (ast.unparse(tree), compile(tree, name, "eval"), tree)
        except SyntaxError as e:
            return {"syntax": {"part": key, "msg": e.msg, "col": e.offset}}
    out = {}
    if parts["cond"] and parts["ret"]:
        out["base"] = _base(P, parts["cond"], parts["ret"])
    if parts["comb"]:
        out["comb"] = _comb(P, parts["comb"])
    if parts["cond"] and parts["ret"] and parts["comb"]:
        try:
            out["full"] = _full(P, parts["cond"], parts["ret"], parts["comb"])
        except BaseException as e:
            out["full"] = {"ok": False, "kind": "crash", "at": None, "err": _err(e), "n": 0, "total": len(P["inputs"]), "rec": False}
    return out


if __name__ == "__main__":
    print(json.dumps(_trust_main(json.loads(sys.stdin.read()))))
`;
  /** The judge's config for one item: exactly what TRUST_PY reads (check_trust.py builds it through this function). */
  function trustCfg(T, mode, parts) {
    const item = { fn: T.fn, params: T.params, setup: T.setup || "", oracle: T.oracle, size: T.size, small: T.small, domain: T.domain || null, boxes: T.boxes.map((b) => ({ v: b.v, call: b.call })), inputs: T.inputs, base: T.base };
    return Object.assign({ mode, item }, parts || {});
  }
  /* ---- the verdict in plain words (the same text for the live judge and for tools/check_trust.py) ---- */
  const tCall = (T, lit) => `${T.fn}(${lit})`;
  /** the call, plus what it is when it's one of the degenerate inputs: "total([]) (the empty list)" */
  const tWho = (T, lit) => (T.say && T.say[lit] ? `${tCall(T, lit)} (${T.say[lit]})` : tCall(T, lit));
  const tVars = (T) => T.boxes.map((b) => b.v).join(" and ");
  const tBox = (T) => (T.boxes.length > 1 ? "boxes" : "box");
  const tType = (t) => ({ NoneType: "None", int: "an int", str: "a string", list: "a list", float: "a float", bool: "a bool", tuple: "a tuple" })[t] || "a " + t;
  /** "(a list, not an int)" when the answer has the right value-ish but the wrong kind of thing; nothing for None */
  const tTypes = (v) => (v.types && v.types[0] !== "NoneType" ? ` (${tType(v.types[0])}, not ${tType(v.types[1])})` : "");
  function tErr(T, e) {
    if (!e) return "it crashed";
    let s = `${e.type}: ${e.msg}`;
    const nm = /NameError|UnboundLocalError/.test(e.type) ? /'(\w+)'/.exec(e.msg || "") : null;
    if (nm && T.boxes.some((b) => b.v === nm[1])) s += `. ${nm[1]} is the box, and it only opens after the base case`;
    else if (nm && e.type === "NameError" && !T.params.includes(nm[1])) s += `. The parameter${T.params.length > 1 ? "s are" : " is"} called ${T.params.join(" and ")}`;
    else if (e.type === "AttributeError" && /NoneType/.test(e.msg || "")) s += ". None has no attributes: check for None first";
    return s;
  }
  /** a short tag for a failed part */
  const T_HEAD = { selfcall: "CALLS ITSELF", cond: "CRASHES", ret: "CRASHES", value: "WRONG ANSWER", big: "FIRES TOO SOON", crash: "CRASHES", domain: "NO SUCH INPUT", stuck: "NEVER STOPS", nobox: "IGNORES THE BOX", wrong: "WRONG ANSWER", notrec: "NOT RECURSIVE" };
  /** One part's verdict ("base" | "comb" | "full" | "write") as a plain-words sentence. Fields the option path
     doesn't have (got, want, boxes…) are optional. */
  function trustMsg(T, part, v) {
    if (!v) return "";
    const at = v.at != null ? tCall(T, v.at) : "";
    const who = v.at != null ? tWho(T, v.at) : "";
    if (part === "base") {
      if (v.ok) {
        const f = v.fired || [];
        const where = !f.length ? "" : f.length <= 2 ? ` It answers ${f.map((l) => tCall(T, l)).join(" and ")} directly.` : ` It answers ${f.length} small inputs directly, like ${tCall(T, f[0])}.`;
        return `It stops at the right inputs with the right answers, and every other input shrinks toward it.${where}`;
      }
      if (v.kind === "selfcall") return `A base case answers straight away, with no recursion. Yours calls ${T.fn}(): take that out.`;
      if (v.kind === "cond") return `For ${who}, your base condition crashes: ${tErr(T, v.err)}.`;
      if (v.kind === "ret") return `For ${who}, your base case fires, but working out its answer crashes: ${tErr(T, v.err)}.`;
      if (v.kind === "value") return `For ${who}, your base case fires and returns ${v.got}${tTypes(v)}, but ${at} is ${v.want}.`;
      if (v.kind === "big") return `Your base case also answers ${at} directly. Base cases are only for the smallest inputs: leave ${at} to the recursion.`;
      if (v.kind === "crash") return `For ${who}, your base case doesn't fire, so the recursive case runs ${v.call}, which crashes: ${tErr(T, v.err)}. That input has to be a base case.`;
      if (v.kind === "domain") return `For ${who}, your base case doesn't fire, so the box would have to answer ${v.sub}. ${T.nodomain || ""} Stop the recursion one step earlier.`;
      if (v.kind === "stuck") return `For ${who}, your base case never fires: ${at} calls ${v.sub}, an input just as big, so it never stops (RecursionError).`;
    }
    if (part === "comb") {
      if (v.ok) return `Trusting the ${tBox(T)}, your combine builds the right answer on ${v.n != null ? "all " + v.n + " inputs that recurse" : "every input that recurses"}.`;
      const box = (v.boxes || []).map((b) => `${b[0]} = ${b[1]}`).join(" and ");
      if (v.kind === "selfcall") return `Your combine calls ${T.fn}() again. ${T.boxes.length > 1 ? "The boxes already hold those answers" : "The box already holds that answer"}: use ${tVars(T)}.`;
      if (v.kind === "nobox") return `Your combine never uses ${tVars(T)}. Trust the ${tBox(T)}: ${T.boxes.map((b) => `${b.v} is ${b.says}`).join("; ")}. Build your answer from it.`;
      if (v.kind === "crash") return `For ${who}, the ${tBox(T)} say${T.boxes.length > 1 ? "" : "s"} ${box}. Your combine crashes: ${tErr(T, v.err)}.`;
      if (v.kind === "wrong") return `For ${who}, trust the ${tBox(T)}: ${box}. Your combine turns that into ${v.got}${tTypes(v)}, but ${at} is ${v.want}.`;
    }
    if (part === "full" || part === "write") {
      if (v.ok) return part === "write" ? `All ${v.total} tests pass, and ${T.fn}() really calls itself.` : `All ${v.total} inputs right with real recursion: your base case plus your combine, and you never traced it.`;
      if (v.kind === "notrec") return `Every answer is right, but ${T.fn}() never calls itself. This round is about recursion: a base case, then trust ${T.fn}() on a smaller input.`;
      const line = part === "write" && v.err && v.err.line ? ` on line ${v.err.line}` : "";
      if (v.kind === "wrong") return `${at} returned ${v.got}${tTypes(v)}, not ${v.want}.`;
      if (v.kind === "crash" && at) {
        const e = v.err || {};
        if (e.type === "RecursionError") return `${at} never reaches a base case: ${line ? `the call${line} goes` : "it goes"} over ${TRUST_DEEP} calls deep (RecursionError).`;
        if (e.type === "StepLimit") return `${at} ran over ${fmt(TRUST_STEPS)} steps${line}: a loop that never ends?`;
        return `${at} crashed${line}: ${tErr(T, e)}.`;
      }
      if (v.kind === "crash") return `It didn't run: ${tErr(T, v.err)}.`;
    }
    return "";
  }
  /** Write mode: the code didn't load (syntax error, a crash at the top level, no function of that name). */
  function trustLoadMsg(T, e) {
    e = e || {};
    if (e.type === "NameError" && /^define /.test(e.msg || "")) return { head: `NO ${T.fn.toUpperCase()}()`, text: `Define ${T.fn}(${T.params.join(", ")}), with that exact name.` };
    const syn = /SyntaxError|IndentationError|TabError/.test(e.type || "");
    return { head: syn ? "DOESN'T COMPILE" : "CRASHES ON LOAD", text: `${e.line ? `Line ${e.line}: ` : ""}${e.type}: ${e.msg}.` };
  }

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
    const modeSeg = h(
      "div",
      { class: "seg xr-modeseg", role: "tablist", "aria-label": "X-Ray mode" },
      modeBtn("trace", "TRACE", "The call tree (T)"),
      modeBtn("drill", [h("span", { class: "xr-mlong" }, "BASE-CASE "), "DRILL"], "Predict what the smallest inputs do (B)"),
      modeBtn("trust", "TRUST", "Seal the recursive call in a box: write only the base case and the combine, then the whole function (Y)"),
    );
    const misreadsBox = h("div", { class: "xr-misreads" });
    const drillBox = h("div", { class: "xr-drill hidden" });
    const trustBox = h("div", { class: "xr-trust hidden" });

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
    root.appendChild(trustBox);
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

    /* ---------- sub-modes: TRACE · BASE-CASE DRILL · TRUST ---------- */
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
      const trust = id === "trust";
      grid.classList.toggle("hidden", drill || trust);
      drillBox.classList.toggle("hidden", !drill);
      trustBox.classList.toggle("hidden", !trust);
      if (drill || trust) stop();
      else if (HTTP_OK && PY.state === "idle" && !PY.worker) PY.load(); // opened straight into Trust: the tracer's Python loads now
      if (drill) renderDrill();
      if (trust) {
        // coming from the call tree of a Trust function: open that function
        if (user && S.preset && TRUST_BY[S.preset.id] && TS.id !== S.preset.id) trustOpen(S.preset.id);
        trustWarm();
        renderTrust();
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
      if (S.trace.pristine && TRUST_BY[S.preset.id]) trustNoteTrace(S.preset.id, ok); // Trust mode's TRACE mark for this function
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
      if (/^[bBtTyY]$/.test(e.key)) {
        setMode(/[bB]/.test(e.key) ? "drill" : /[yY]/.test(e.key) ? "trust" : "trace", true);
        return;
      }
      if (SESSION.xray.mode === "drill") return drillKey(e, onBtn);
      if (SESSION.xray.mode === "trust") return trustKey(e, onBtn);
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

    /* ---------- TRUST MODE: Trace → Trust → Write, per function (research A §F5; data + judge: TRUST, TRUST_PY) ---------- */
    // the screen in progress lives in SESSION (survives switching modes or labs during this visit)
    const TS = SESSION.xray.trust || (SESSION.xray.trust = { id: null, stage: "trust", drafts: {}, anyway: {}, ver: {}, wver: {}, order: {}, opts: {}, noted: {}, busy: false });
    const PYR = OPT.pyrun || null;
    let tToken = 0; // bumped when the item or stage changes: a check still in flight then answers nobody
    let tUI = null; // handles into the trust screen on show (stage, item, inputs, status line, verdict box)
    const T_REC0 = { tp: "", traced: "", trusted: "", typed: false, wrote: "", checks: 0, wchecks: 0 };
    function tRec(id) {
      const all = RS("xray").trust;
      const r = all && typeof all === "object" && !Array.isArray(all) ? all[id] : null;
      return Object.assign({}, T_REC0, r && typeof r === "object" ? r : {});
    }
    function tStore(id, fn) {
      RSet("xray", (x) => {
        if (!x.trust || typeof x.trust !== "object" || Array.isArray(x.trust)) x.trust = {};
        const r = (x.trust[id] = Object.assign({}, T_REC0, x.trust[id] && typeof x.trust[id] === "object" ? x.trust[id] : {}));
        fn(r, x);
      });
    }
    const tDraft = (id) => TS.drafts[id] || (TS.drafts[id] = { cond: "", ret: "", comb: "", pick: { base: -1, comb: -1 }, code: "" });
    /** TRACE counts as done once your predictions on this preset are mostly right (4 of your last 5, or all of the
       first 3–4), or you trace at 80% overall over 10+ predictions. The per-preset mark is kept once earned. */
    function tTrace(id) {
      const x = RS("xray");
      const r = tRec(id);
      const last = String(r.tp || "").slice(-5);
      const ok = last.split("").filter((c) => c === "1").length;
      const n = last.length;
      const gN = x.predTotal || 0;
      const gOk = x.predOk || 0;
      const global = gN >= 10 && gOk / gN >= 0.8;
      const local = !!r.traced || (n >= 3 && ok / n >= 0.8);
      return { done: local || global, local, global, ok, n, gOk, gN };
    }
    function tStages(id) {
      const tr = tTrace(id);
      const r = tRec(id);
      return { trace: tr.done, trust: !!r.trusted, write: !!r.wrote, tr, r };
    }
    /** the trace's predict mode calls this for every return prediction on a Trust preset's own (unedited) code */
    function trustNoteTrace(pid, ok) {
      const T = TRUST_BY[pid];
      if (!T) return;
      const was = tTrace(pid).done;
      tStore(pid, (r) => {
        r.tp = (String(r.tp || "") + (ok ? "1" : "0")).slice(-8);
        const last = r.tp.slice(-5);
        const k = last.split("").filter((c) => c === "1").length;
        if (!r.traced && last.length >= 3 && k / last.length >= 0.8) r.traced = U.todayKey();
      });
      paintPresetPips();
      if (!was && tTrace(pid).done) OPT.ui.toast(`TRACE ✓ · ${T.fn}()`, "cyan", 3600, "Your predictions on it are mostly right. TRUST mode is ready for it (Y).");
    }
    /** the 3 pips on each Trust preset's loadout button: traced · trusted · written */
    function paintPresetPips() {
      presetGrid.querySelectorAll(".xr-ppips").forEach((el) => {
        const st = tStages(el.getAttribute("data-pips"));
        ["trace", "trust", "write"].forEach((k, i) => el.children[i] && el.children[i].classList.toggle("on", st[k]));
      });
    }
    presetGrid.querySelectorAll(".xr-preset").forEach((b) => {
      const id = b.getAttribute("data-id");
      if (TRUST_BY[id]) b.appendChild(h("span", { class: "xr-ppips", "data-pips": id, title: "TRACE · TRUST · WRITE (Trust mode)" }, h("i"), h("i"), h("i")));
    });
    paintPresetPips();

    if (!TS.id) {
      // first visit this session: the first function that isn't traced, trusted and written yet
      const T0 = TRUST.find((X) => !(tRec(X.id).trusted && tRec(X.id).wrote)) || TRUST[0];
      trustOpen(T0.id);
    }
    const curT = () => TRUST_BY[TS.id] || TRUST[0];
    const tSig = (T) => `${T.fn}(${T.params.join(", ")})`;
    const tStat = (v, l) => h("div", { class: "stat" }, h("div", { class: "stat-v" }, v), h("div", { class: "stat-l" }, l));
    /** a row of pips, one per input: mint = right, red = wrong or crashed */
    const tPips = (res) => h("div", { class: "xr-trespips", "aria-hidden": "true" }, res.map((x) => h("i", { class: x ? "is-ok" : "is-bad" })));
    const tNorm = (s) => String(s || "").replace(/\s+/g, "").replace(/"/g, "'");
    function trustWarm() {
      if (PYR && HTTP_OK && PYR.state === "idle" && !PYR.restarts) PYR.load(); // warm Python up while the code is read
    }
    function renderTrust() {
      const T = curT();
      TS.id = T.id;
      if (TS.stage !== "write") TS.stage = "trust";
      const st = tStages(T.id);
      const gated = !st.trace && !TS.anyway[T.id] && !st.trust;
      const card = h("div", { class: "card card--flat xr-tcard" }, trustTop(T, st, gated));
      card.appendChild(gated ? trustGate(T, st) : TS.stage === "write" ? trustWrite(T, st) : trustForm(T));
      trustBox.replaceChildren(trustHead(), trustPicker(T), card);
      pyTrustStatus();
    }
    function trustHead() {
      const trusted = TRUST.filter((T) => tRec(T.id).trusted).length;
      const wrote = TRUST.filter((T) => tRec(T.id).wrote).length;
      return h(
        "div",
        { class: "card card--flat xr-thead" },
        h(
          "div",
          { class: "xr-theadtxt" },
          h("div", { class: "label label--cyan" }, `TRUST MODE · TRACE → TRUST → WRITE · ${TRUST.length} FUNCTIONS`),
          h("div", { class: "h2 xr-th2" }, "TRUST THE SMALLER CALL"),
          h(
            "p",
            { class: "xr-tlead" },
            "Stop tracing. The recursive call is sealed in a box that hands back the right answer for the smaller input. You write two things: the base case, and one line that builds your answer from the box. Then the whole function, from a blank editor.",
          ),
        ),
        h("div", { class: "xr-tscore" }, tStat(`${trusted}/${TRUST.length}`, "TRUSTED"), tStat(`${wrote}/${TRUST.length}`, "WRITTEN")),
      );
    }
    function trustPicker(T) {
      return h(
        "div",
        { class: "xr-tpicks", role: "tablist", "aria-label": "Function to trust" },
        TRUST.map((X, i) => {
          const st = tStages(X.id);
          const say = `${st.trace ? "traced" : "not traced yet"}, ${st.trust ? "trusted" : "not trusted yet"}, ${st.write ? "written" : "not written yet"}`;
          return h(
            "button",
            {
              class: "xr-tpick" + (X === T ? " on" : "") + (st.write && st.trust ? " is-done" : ""),
              role: "tab",
              "aria-selected": X === T ? "true" : "false",
              title: `${X.fn}() returns ${X.what} · ${say} (${i + 1})`,
              onclick: () => {
                if (X === T) return;
                sfx("select");
                tSelect(X.id);
              },
              onmouseenter: () => sfx("hover"),
            },
            h("span", { class: "xr-tpn" }, String(i + 1).padStart(2, "0")),
            h("span", { class: "xr-tpt" }, h("code", null, X.fn + "()"), h("span", null, X.kicker)),
            h("span", { class: "xr-tpips", role: "img", "aria-label": say }, ["trace", "trust", "write"].map((k) => h("i", { class: st[k] ? "on" : "" }))),
          );
        }),
      );
    }
    /** make id the current function, on the next stage that isn't done */
    function trustOpen(id) {
      if (!TRUST_BY[id]) return;
      TS.id = id;
      const r = tRec(id);
      TS.stage = r.trusted && !r.wrote ? "write" : "trust";
      tToken++;
    }
    function tSelect(id) {
      if (TS.id === id || !TRUST_BY[id]) return;
      trustOpen(id);
      renderTrust();
      trustBox.querySelector(".xr-tcard").scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    function tStage(stage) {
      const T = curT();
      if (TS.stage === stage && (TS.anyway[T.id] || tStages(T.id).trace)) return;
      sfx("click");
      TS.stage = stage;
      tToken++;
      renderTrust();
    }
    function trustTop(T, st, gated) {
      const tr = st.tr;
      const traceSub = tr.local && tr.n ? `${tr.ok}/${tr.n} RIGHT` : tr.local ? "DONE" : tr.global ? `${Math.round((100 * tr.gOk) / tr.gN)}% OVERALL` : tr.n ? `${tr.ok}/${tr.n} RIGHT` : "PREDICT IT";
      const seg = (num, label, sub, on, done, title, onclick) =>
        h(
          "button",
          { class: "xr-tseg" + (on ? " on" : "") + (done ? " is-done" : ""), title, onclick },
          h("span", { class: "xr-tsegn" }, num),
          h("span", { class: "xr-tsegt" }, h("b", null, label), h("span", null, sub)),
          h("span", { class: "xr-tsegk", "aria-hidden": "true" }, done ? "✓" : ""),
        );
      return h(
        "div",
        { class: "xr-ttop" },
        h("div", { class: "xr-tsig" }, h("code", { class: "xr-tsigc" }, tSig(T)), h("span", { class: "xr-tsigw" }, "returns " + T.what)),
        h(
          "div",
          { class: "xr-tstrip" },
          seg("01", "TRACE", traceSub, false, st.trace, `Trace ${T.fn}() with PREDICT on (opens the call tree)`, () => trustGoTrace(T)),
          h("i", { class: "xr-tarrow", "aria-hidden": "true" }),
          seg("02", "TRUST", st.trust ? (st.r.typed ? "TYPED ✓" : "PASSED") : "BASE + COMBINE", !gated && TS.stage === "trust", st.trust, "Write only the base case and the combine; the call is sealed", () => tStage("trust")),
          h("i", { class: "xr-tarrow", "aria-hidden": "true" }),
          seg("03", "WRITE", st.write ? "WRITTEN" : "BLANK EDITOR", !gated && TS.stage === "write", st.write, "Type the whole function from a blank editor", () => tStage("write")),
        ),
      );
    }
    /** TRACE IT FIRST: the call tree for this function's preset, its own code, predictions on */
    function trustGoTrace(T) {
      const P = PRESETS.find((p) => p.id === T.id);
      if (!P) return;
      sfx("select");
      const ed = SESSION.xray.edits[P.id];
      if (ed && normCode(ed.code) !== normCode(P.code)) {
        SESSION.xray.edits[P.id] = { code: P.code, entry: ed.entry || P.entry };
        OPT.ui.toast("ORIGINAL CODE RESTORED", "cyan", 3000, `TRACE counts predictions on ${T.fn}()'s own code.`);
      }
      setMode("trace", false);
      if (!S.predict) tPredict.click();
      S.preset = null;
      selectPreset(P, true);
      modeSeg.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    function trustGate(T, st) {
      const tr = st.tr;
      tUI = { stage: "gate", T };
      const pct = tr.n ? Math.round((100 * tr.ok) / tr.n) : 0;
      const gpct = tr.gN ? Math.round((100 * tr.gOk) / tr.gN) : 0;
      // the headline names what is actually missing: accuracy on this function, more predictions on it, or overall
      let line;
      let sub;
      if (tr.n >= 3) {
        line = `YOU TRACE ${T.fn}() AT ${pct}%`;
        sub = `${tr.ok} of your last ${tr.n} predictions on ${T.fn}() were right.`;
      } else if (tr.n) {
        line = `${tr.ok} OF ${tr.n} RIGHT ON ${T.fn}() SO FAR`;
        sub = `${3 - tr.n} more prediction${3 - tr.n > 1 ? "s" : ""} on ${T.fn}() and it counts.`;
      } else if (tr.gN >= 10) {
        line = `YOU TRACE AT ${gpct}% OVERALL`;
        sub = `${tr.gOk} of your ${tr.gN} predictions were right, none of them on ${T.fn}() yet.`;
      } else {
        line = `NO PREDICTIONS ON ${T.fn}() YET`;
        sub = tr.gN ? `${tr.gOk} of your ${tr.gN} predictions so far were right, none of them on ${T.fn}().` : `Predict a few of ${T.fn}()'s return values in TRACE first.`;
      }
      return h(
        "div",
        { class: "xr-tgate" },
        h("div", { class: "label label--amber" }, "RECOMMENDED FIRST · 01 TRACE"),
        h("div", { class: "xr-tgline" }, line, h("span", null, " — TRUST USUALLY CLICKS AFTER 80%")),
        h("p", { class: "xr-tgsub" }, `${sub} Trace it with PREDICT on until 4 of 5 calls come out right, or reach 80% overall over 10 predictions. Nothing is locked.`),
        h(
          "div",
          { class: "row xr-tgbtns" },
          h("div", { class: "cta-aura" }, h("button", { class: "btn btn--cyan", onclick: () => trustGoTrace(T) }, "TRACE IT FIRST ↵")),
          h(
            "button",
            {
              class: "btn btn--ghost",
              onclick: () => {
                sfx("click");
                TS.anyway[T.id] = true;
                renderTrust();
              },
            },
            "TRY ANYWAY",
          ),
        ),
      );
    }
    const LOCK = '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M5.5 10H7V7.5a5 5 0 0 1 10 0V10h1.5v11h-13zM9.6 10h4.8V7.5a2.4 2.4 0 0 0-4.8 0zM11 14v4h2v-4z"/></svg>';
    const tHl = (code) => h("span", { class: "xr-thl", html: U.highlightPy(code) });
    /** the sealed call: don't trace inside — it returns the right answer for the smaller input */
    const tSeal = (b) =>
      h(
        "div",
        { class: "xr-tseal", title: "Sealed: don't trace inside. It returns the right answer for the smaller input." },
        h("span", { class: "xr-tlock", html: LOCK, "aria-hidden": "true" }),
        h("span", { class: "xr-tsealt" }, h("code", null, b.call), h("span", { class: "xr-tsays" }, "→ " + b.says)),
      );
    const STEPS_TRUST = (T) => [
      ["BASE CASE FIRST.", "Which input is too small to split, and what must it return? Check the degenerate ones: empty, 0, one item, None."],
      [T.boxes.length > 1 ? "TRUST THE BOXES." : "TRUST THE BOX.", `Don't trace inside. ${T.boxes.length > 1 ? "They already return" : "It already returns"} the right answer for the smaller input.`],
      ["COMBINE.", `One expression: your answer, built from ${tVars(T)}.`],
    ];
    function trustForm(T) {
      const d = tDraft(T.id);
      const order = TS.order[T.id] || (TS.order[T.id] = { base: U.shuffle(T.baseOpts.map((_, i) => i)), comb: U.shuffle(T.combOpts.map((_, i) => i)) });
      const inp = (key, label, ph, part) => {
        const el = h("input", {
          class: "xr-tin xr-tin--" + key,
          value: d[key],
          placeholder: ph,
          spellcheck: "false",
          autocomplete: "off",
          autocapitalize: "off",
          autocorrect: "off",
          enterkeyhint: "go",
          maxlength: "160",
          "aria-label": label,
          oninput: () => {
            d[key] = el.value;
            d.pick[part] = -1; // edited: it's your own answer now (judged live)
            el.classList.remove("is-ok", "is-bad");
            paintPicked();
            live();
          },
          onkeydown: (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              trustCheck();
            }
          },
        });
        return el;
      };
      const iCond = inp("cond", "Base case: the condition that stops the recursion", "which input?", "base");
      const iRet = inp("ret", "Base case: what it returns", "its answer", "base");
      const iComb = inp("comb", `Combine: your answer, built from ${tVars(T)}`, `build it from ${tVars(T)}`, "comb");
      const mCond = h("code", { class: "xr-tsv" });
      const mRet = h("code", { class: "xr-tsv" });
      const mComb = h("code", { class: "xr-tsv" });
      const live = () => {
        [
          [mCond, d.cond],
          [mRet, d.ret],
          [mComb, d.comb],
        ].forEach(([m, v]) => {
          m.textContent = String(v || "").trim() || "…";
          m.classList.toggle("is-empty", !String(v || "").trim());
        });
      };
      live();
      const codeCard = h(
        "div",
        { class: "card card--flat xr-tcode" },
        h(
          "div",
          { class: "row xr-tcodeh" },
          h("span", { class: "label label--red" }, "02 · TRUST · THE CALL IS SEALED"),
          h("span", { class: "rg-grow" }),
          h(
            "button",
            {
              class: "rg-link",
              onclick: () => {
                sfx("whoosh");
                Object.assign(d, { cond: "", ret: "", comb: "", pick: { base: -1, comb: -1 } });
                [iCond, iRet, iComb].forEach((x) => {
                  x.value = "";
                  x.classList.remove("is-ok", "is-bad");
                });
                paintPicked();
                live();
              },
            },
            "CLEAR",
          ),
        ),
        h(
          "div",
          { class: "xr-tfn" },
          h("div", { class: "xr-tl" }, tHl(`def ${tSig(T)}:`)),
          T.hint ? h("div", { class: "xr-tl xr-tl--1 xr-tl--hint" }, tHl("# " + T.hint)) : null,
          h("div", { class: "xr-tl xr-tl--1 xr-tl--slot" }, h("span", { class: "xr-ttag" }, "(a) BASE"), tHl("if"), iCond, tHl(":")),
          h("div", { class: "xr-tl xr-tl--2 xr-tl--slot" }, tHl("return"), iRet),
          T.boxes.map((b) => h("div", { class: "xr-tl xr-tl--1 xr-tl--box" }, tHl(b.v + " ="), tSeal(b))),
          h("div", { class: "xr-tl xr-tl--1 xr-tl--slot" }, h("span", { class: "xr-ttag" }, "(b) COMBINE"), tHl("return"), iComb),
        ),
        h(
          "div",
          { class: "xr-tsent", "aria-label": "Your trust sentence" },
          h("div", { class: "xr-tsrow" }, h("span", { class: "xr-tsk" }, "BASE CASE"), h("span", null, "stop when ", mCond, " and return ", mRet)),
          h(
            "div",
            { class: "xr-tsrow" },
            h("span", { class: "xr-tsk" }, "ASSUME"),
            h("span", null, T.boxes.map((b, i) => [i ? "; " : "", h("code", null, b.call), " is ", b.says])),
          ),
          h("div", { class: "xr-tsrow" }, h("span", { class: "xr-tsk" }, "THEN"), h("span", null, h("code", null, tSig(T)), " = ", mComb)),
        ),
      );
      /* options: a fallback (touch screens, or no Python yet); typing your own is the main path */
      const optBtn = (part, j, text) =>
        h(
          "button",
          { class: "xr-topt", "data-part": part, "data-j": String(j), onclick: () => pickOpt(part, j) },
          h("span", { class: "key" }, part === "base" ? "A" + (order.base.indexOf(j) + 1) : "B" + (order.comb.indexOf(j) + 1)),
          h("code", null, text),
        );
      const showOpts = TS.opts[T.id] !== undefined ? TS.opts[T.id] : isCoarse() || !PYR || PYR.state === "failed" || !HTTP_OK;
      const optsBody = h(
        "div",
        { class: "xr-topts" + (showOpts ? "" : " hidden") },
        h("div", { class: "label xr-toptl" }, "(a) PICK A BASE CASE"),
        h("div", { class: "xr-tobtns" }, order.base.map((j) => optBtn("base", j, `if ${T.baseOpts[j].c}: return ${T.baseOpts[j].r}`))),
        h("div", { class: "label xr-toptl" }, "(b) PICK A COMBINE"),
        h("div", { class: "xr-tobtns" }, order.comb.map((j) => optBtn("comb", j, `return ${T.combOpts[j].v}`))),
        h("p", { class: "xr-tonote" }, "Picked answers are judged instantly from the answer key (each one was checked by running it). Typing your own earns full XP."),
      );
      const optsTog = h("button", { class: "rg-link xr-totog", onclick: () => toggleOpts() });
      const setTog = (on) => (optsTog.textContent = on ? "HIDE THE OPTIONS" : "STUCK? PICK FROM OPTIONS · LESS XP");
      setTog(showOpts);
      function toggleOpts(force) {
        const on = force !== undefined ? force : optsBody.classList.contains("hidden");
        TS.opts[T.id] = on;
        optsBody.classList.toggle("hidden", !on);
        setTog(on);
        if (force === undefined) sfx("click");
      }
      function paintPicked() {
        optsBody.querySelectorAll(".xr-topt").forEach((b) => b.classList.toggle("on", d.pick[b.getAttribute("data-part")] === +b.getAttribute("data-j")));
      }
      function pickOpt(part, j) {
        sfx("select");
        if (part === "base") {
          const o = T.baseOpts[j];
          Object.assign(d, { cond: o.c, ret: o.r });
          iCond.value = o.c;
          iRet.value = o.r;
        } else {
          d.comb = T.combOpts[j].v;
          iComb.value = d.comb;
        }
        d.pick[part] = j;
        [iCond, iRet, iComb].forEach((x) => x.classList.remove("is-ok", "is-bad"));
        paintPicked();
        live();
      }
      paintPicked();
      const optsCard = h("div", { class: "card card--flat xr-toptcard" }, h("div", { class: "row xr-toptcardh" }, h("span", { class: "label" }, "OPTIONS · A FALLBACK"), h("span", { class: "rg-grow" }), optsTog), optsBody);
      const how = h(
        "div",
        { class: "card card--flat xr-thow" },
        h("div", { class: "label" }, "HOW TO THINK IT"),
        h(
          "ol",
          { class: "xr-tsteps" },
          STEPS_TRUST(T).map(([b, t]) => h("li", null, h("b", null, b + " "), t)),
        ),
      );
      const checkBtn = h("button", { class: "btn xr-tcheckbtn", onclick: () => trustCheck() }, "CHECK ↵");
      const pyLineEl = h("div", { class: "xr-tpy" });
      const verBox = h("div", { class: "xr-tverwrap", "aria-live": "polite" });
      const act = h("div", { class: "xr-tact" }, h("div", { class: "cta-aura" }, checkBtn), pyLineEl);
      tUI = { stage: "trust", T, d, iCond, iRet, iComb, checkBtn, pyLineEl, verBox, toggleOpts };
      const prev = TS.ver[T.id];
      if (prev) {
        verBox.appendChild(trustVerdict(T, prev));
        paintFields(prev.v);
      }
      if (!isCoarse() && !d.cond) setTimeout(() => !ctx.dead && iCond.isConnected && iCond.focus({ preventScroll: true }), 40);
      return h(
        "div",
        { class: "xr-tgrid" },
        h("div", { class: "xr-tcol xr-tcol--main" }, codeCard, act, verBox),
        h("div", { class: "xr-tcol xr-tcol--side" }, optsCard, how),
      );
    }
    function paintFields(v) {
      const u = tUI;
      if (!u || u.stage !== "trust" || !v) return;
      const mark = (els, pv) =>
        els.forEach((el) => {
          el.classList.toggle("is-ok", !!(pv && pv.ok));
          el.classList.toggle("is-bad", !!(pv && !pv.ok));
        });
      mark([u.iCond, u.iRet], v.base);
      mark([u.iComb], v.comb);
    }
    /** a short line in the verdict box (empty fields, no Python, the runner failed) */
    function tNote(kind, head, text) {
      const u = tUI;
      if (!u || !u.verBox) return;
      u.verBox.replaceChildren(h("div", { class: "xr-tnote xr-tnote--" + kind }, h("div", { class: "label label--" + (kind === "bad" ? "red" : "amber") }, head), text ? h("div", null, text) : null));
    }
    function runnerNote(r, secs) {
      if (r.kind === "timeout") return tNote("bad", `TIME LIMIT · ${secs} S`, "Python ran too long and was restarted: an endless loop? Check again.");
      if (r.kind === "crash") return tNote("bad", "PYTHON CRASHED", PYR.crashText(r.msg));
      if (r.kind === "unavailable") return tNote("bad", "PYTHON DIDN'T LOAD", "Pick from the options instead: they're judged from the answer key.");
      if (r.kind === "error") return tNote("bad", "THE JUDGE FAILED", (r.res && r.res.error && r.res.error.last) || "No verdict came back. Check again.");
      if (r.kind === "json" && r.data && r.data.fatal) return tNote("bad", "THE JUDGE FAILED", r.data.fatal);
      return tNote("warn", "THE RUN DIDN'T FINISH", "Python was restarted. Check again.");
    }
    async function trustCheck() {
      const u = tUI;
      if (!u || u.stage !== "trust" || TS.busy) return;
      const T = u.T;
      const d = u.d;
      d.cond = u.iCond.value;
      d.ret = u.iRet.value;
      d.comb = u.iComb.value;
      const empty = !d.cond.trim() ? u.iCond : !d.ret.trim() ? u.iRet : !d.comb.trim() ? u.iComb : null;
      if (empty) {
        sfx("lock");
        restartAnim(empty, "is-shake");
        if (empty === u.iComb) tNote("warn", "(b) COMBINE IS EMPTY", `One expression that builds ${tSig(T)} from ${tVars(T)}.`);
        else tNote("warn", "(a) BASE CASE FIRST", "Which input stops the recursion, and what does it return? Fill in both halves of the base case.");
        if (!isCoarse()) empty.focus({ preventScroll: true });
        return;
      }
      const meta = { src: "key", typedBase: d.pick.base < 0, typedComb: d.pick.comb < 0 };
      tStore(T.id, (r) => r.checks++);
      if (!meta.typedBase && !meta.typedComb) return trustShow(T, trustFromKey(T, d), meta);
      if (!PYR || PYR.state === "failed" || !HTTP_OK) {
        sfx("lock");
        tNote("warn", "TYPED ANSWERS RUN IN PYTHON", HTTP_OK ? "Python isn't available right now (offline, or the CDN is blocked). Pick from the options instead: they're judged from the answer key." : "This page was opened as a file, where Python can't load. Open OPTIMAL// with PLAY.bat, or pick from the options: they're judged from the answer key.");
        u.toggleOpts(true);
        return;
      }
      meta.src = "py";
      TS.busy = true;
      const tok = tToken;
      u.checkBtn.disabled = true;
      u.checkBtn.textContent = PYR.state === "ready" ? "RUNNING…" : "LOADING PYTHON…";
      if (PYR.state !== "ready") tNote("warn", "LOADING PYTHON", "The first check downloads about 12 MB (cached after). Picked options are judged instantly meanwhile.");
      let r;
      try {
        r = await PYR.runJSON(TRUST_PY, JSON.stringify(trustCfg(T, "trust", { cond: d.cond, ret: d.ret, comb: d.comb })), 9000);
      } catch (e) {
        r = { kind: "crash", msg: String((e && e.message) || e) };
      } finally {
        TS.busy = false;
        if (u.checkBtn.isConnected) {
          u.checkBtn.disabled = false;
          u.checkBtn.textContent = "CHECK ↵";
        }
      }
      if (ctx.dead || tok !== tToken || !tUI || tUI.T !== T || tUI.stage !== "trust") return;
      if (r.kind !== "json" || !r.data || r.data.fatal) {
        sfx("wrong");
        return runnerNote(r, 9);
      }
      if (r.data.syntax) {
        const sx = r.data.syntax;
        const el = sx.part === "cond" ? tUI.iCond : sx.part === "ret" ? tUI.iRet : tUI.iComb;
        const name = sx.part === "cond" ? "(a) THE BASE CONDITION" : sx.part === "ret" ? "(a) THE BASE RETURN" : "(b) THE COMBINE";
        sfx("wrong");
        el.classList.add("is-bad");
        restartAnim(el, "is-shake");
        return tNote("bad", `${name} DOESN'T PARSE`, `${sx.msg}${sx.col ? ` (character ${sx.col})` : ""}. Type one Python expression, like the ones in the options.`);
      }
      trustShow(T, r.data, meta);
    }
    /** a verdict built from the answer key, for two picked options (check_trust.py proves each claim by running it) */
    function trustFromKey(T, d) {
      const part = (o) => (o.fail ? { ok: false, kind: o.fail.kind, at: o.fail.at != null ? o.fail.at : null } : { ok: true });
      const base = part(T.baseOpts[d.pick.base]);
      const comb = part(T.combOpts[d.pick.comb]);
      const full = base.ok && comb.ok ? { ok: true, n: T.inputs.length, total: T.inputs.length, res: T.inputs.map(() => 1) } : null;
      return { base, comb, full };
    }
    /** the option a part's answer is (picked, or typed to the letter): its lesson and misread travel with the verdict */
    function tMatch(T, d, part) {
      if (part === "base") {
        const j = d.pick.base >= 0 ? d.pick.base : T.baseOpts.findIndex((o) => tNorm(o.c) === tNorm(d.cond) && tNorm(o.r) === tNorm(d.ret));
        return j >= 0 ? { j, o: T.baseOpts[j] } : null;
      }
      const j = d.pick.comb >= 0 ? d.pick.comb : T.combOpts.findIndex((o) => tNorm(o.v) === tNorm(d.comb));
      return j >= 0 ? { j, o: T.combOpts[j] } : null;
    }
    function trustShow(T, v, meta) {
      const d = tDraft(T.id);
      ["base", "comb"].forEach((part) => {
        const pv = v[part];
        const hit = pv && !pv.ok ? tMatch(T, d, part) : null;
        if (hit && hit.o.fail && hit.o.fail.kind === pv.kind) {
          pv.why = hit.o.why;
          pv.m = hit.o.m || null;
          const key = `${T.id}:${part}:${hit.j}`;
          if (pv.m && !TS.noted[key]) {
            TS.noted[key] = 1;
            pv.pattern = noteMisread(pv.m, false).pattern;
          }
        }
      });
      const all = !!(v.base && v.base.ok && v.comb && v.comb.ok && v.full && v.full.ok);
      meta.xp = all ? trustPassed(T, meta) : null;
      const prev = TS.ver[T.id];
      const ver = (TS.ver[T.id] = { v, meta, n: (prev ? prev.n : 0) + 1 });
      const u = tUI;
      if (!u || u.stage !== "trust" || u.T !== T) return;
      const view = trustVerdict(T, ver);
      u.verBox.replaceChildren(view);
      paintFields(v);
      if (all) {
        sfx(meta.xp.first ? "rankup" : "correct");
        restartAnim(view, "is-good");
        if (meta.xp.xp) gainXP(meta.xp.xp, "range: trust", view.querySelector(".xr-twinbig") || view);
        if (meta.xp.first) burstAt(view.querySelector(".xr-twinbig") || view, ["#3ef0b8", "#4fd1ff", "#ffc24b"]);
        renderTrustChrome();
      } else {
        sfx("wrong");
        restartAnim(view, "is-shake");
      }
      setTimeout(() => !ctx.dead && view.isConnected && view.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60);
    }
    /** XP and progress for a passed Trust round: typing earns more than picking; a repeat earns nothing */
    function trustPassed(T, meta) {
      const r0 = tRec(T.id);
      const both = meta.typedBase && meta.typedComb;
      let xp = 0;
      if (!r0.trusted) xp = 10 + (meta.typedBase ? 7 : 0) + (meta.typedComb ? 8 : 0);
      else if (both && !r0.typed) xp = 15;
      tStore(T.id, (r) => {
        if (!r.trusted) r.trusted = U.todayKey();
        if (both) r.typed = true;
      });
      if (!r0.trusted) {
        OPT.player.log("range");
        award("range_trust", "LEAP OF FAITH", "Passed a Trust round: the base case and the combine, with the recursive call sealed in a box.");
      }
      paintPresetPips();
      return { xp, first: !r0.trusted, upgraded: !!r0.trusted && xp > 0, typed: both };
    }
    /** the head, picker and strip after progress changes, without rebuilding the screen you're on */
    function renderTrustChrome() {
      const T = curT();
      const st = tStages(T.id);
      const head = trustBox.querySelector(".xr-thead");
      if (head) head.replaceWith(trustHead());
      const picks = trustBox.querySelector(".xr-tpicks");
      if (picks) picks.replaceWith(trustPicker(T));
      const top = trustBox.querySelector(".xr-ttop");
      if (top) top.replaceWith(trustTop(T, st, false));
    }
    function trustVerdict(T, ver) {
      const v = ver.v;
      const meta = ver.meta;
      const all = !!(v.base && v.base.ok && v.comb && v.comb.ok && v.full && v.full.ok);
      const row = (tag, label, pv, part) => {
        const state = !pv ? "skip" : pv.ok ? "ok" : "bad";
        const head = !pv ? "NOT RUN" : pv.ok ? (part === "full" ? `${pv.n}/${pv.total}` : "PASS") : T_HEAD[pv.kind] || "FAILS";
        const at = pv && !pv.ok && pv.at != null ? tCall(T, pv.at) : "";
        let text = "";
        if (!pv) text = "It runs once (a) and (b) both pass.";
        else if (pv.ok || meta.src !== "key" || !pv.why) text = trustMsg(T, part, pv);
        else text = pv.why; // a picked option: its lesson IS the explanation
        if (part === "full" && pv && !pv.ok && pv.n != null) text = `${pv.n} of ${pv.total} inputs right. ${text}`;
        return h(
          "div",
          { class: "xr-trow is-" + state },
          h("span", { class: "xr-tmark", "aria-hidden": "true" }, state === "ok" ? "✓" : state === "bad" ? "✕" : "—"),
          h(
            "div",
            { class: "xr-trowb" },
            h("div", { class: "xr-trowh" }, h("span", { class: "xr-trowt" }, tag ? h("b", null, tag + " ") : null, label), h("span", { class: "xr-trowk" }, head), at ? h("code", { class: "xr-trowat" }, at) : null),
            text ? h("div", { class: "xr-trowm" }, text) : null,
            meta.src !== "key" && pv && !pv.ok && pv.why ? misreadNoteWhy(pv) : null,
            part === "full" && pv && Array.isArray(pv.res) ? tPips(pv.res) : null,
          ),
        );
      };
      let win = null;
      if (all) {
        const x = meta.xp || { xp: 0 };
        const xpTxt = x.xp ? `+${x.xp} XP${x.upgraded ? " · TYPED IT THIS TIME" : !x.typed ? " · TYPE BOTH PARTS YOURSELF FOR +15 MORE" : ""}` : "ALREADY TRUSTED · NO XP";
        win = h(
          "div",
          { class: "xr-twin" },
          h("div", { class: "xr-twinrow" }, h("div", { class: "xr-twinbig" }, "TRUSTED"), h("span", { class: "chip " + (x.xp ? "chip--mint" : "") }, xpTxt)),
          h("p", { class: "xr-twinsub" }, `You never traced ${T.fn}(), and it's right on all ${T.inputs.length} inputs. That's the declarative view: get the base case right, trust the smaller call, combine.`),
          h(
            "div",
            { class: "xr-twinsent" },
            h("span", { class: "label label--cyan" }, "THE TRUST SENTENCE"),
            h("div", null, "Assume ", T.boxes.map((b, i) => [i ? " and " : "", h("code", null, b.call)]), ` ${T.boxes.length > 1 ? "are" : "is"} right; then I combine by ${T.by}.`),
          ),
          h("div", { class: "row xr-twinbtns" }, h("button", { class: "btn btn--mint", onclick: () => tStage("write") }, "NEXT · WRITE IT FROM SCRATCH ↵")),
        );
      }
      return h(
        "div",
        { class: "xr-tver" + (all ? " is-pass" : "") },
        h(
          "div",
          { class: "xr-tverh" },
          h("span", { class: "label" }, `VERDICT · CHECK ${ver.n}`),
          h("span", { class: "chip " + (meta.src === "key" ? "chip--cyan" : "chip--mint") }, meta.src === "key" ? "ANSWER KEY" : "LIVE PYTHON"),
        ),
        row("(a)", "BASE CASE", v.base, "base"),
        row("(b)", "COMBINE · ONE LEVEL DEEP", v.comb, "comb"),
        row("", "FULL RUN · REAL RECURSION", v.full, "full"),
        win,
      );
    }
    /** a typed answer that is exactly a known wrong option: name the misread behind it */
    function misreadNoteWhy(pv) {
      const M = pv.m && MODELS[pv.m];
      return h(
        "div",
        { class: "xr-mnote" + (pv.pattern ? " is-pattern" : "") },
        h("div", { class: "label " + (pv.pattern ? "label--amber" : "label--cyan") }, M ? (pv.pattern ? "PATTERN · " : "A KNOWN MISREAD · ") + M.name : "A KNOWN MISREAD"),
        h("div", { class: "xr-msay" }, pv.why),
        pv.pattern && M ? h("div", { class: "xr-mfix" }, M.fix) : null,
      );
    }

    /* ---- 03 WRITE: the whole function from a blank editor, the same tests, and it has to recurse ---- */
    function tEditor(onRun, onInput) {
      const gut = h("div", { class: "xr-gutter", "aria-hidden": "true" });
      const pre = h("pre", { class: "xr-hl", "aria-hidden": "true" });
      const area = h("textarea", { class: "xr-ta xr-tta", spellcheck: "false", autocomplete: "off", autocapitalize: "off", autocorrect: "off", wrap: "off", "aria-label": "Your whole function, in Python" });
      const el = h("div", { class: "xr-editor xr-teditor" }, gut, h("div", { class: "xr-codebox" }, pre, area));
      let err = null;
      const sync = () => {
        const code = area.value;
        const lines = code.split("\n");
        pre.innerHTML = U.highlightPy(code)
          .split("\n")
          .map((l, i) => `<span class="xr-ln${err === i + 1 ? " is-err" : ""}">${l || " "}</span>`)
          .join("");
        gut.innerHTML = lines.map((_, i) => `<span${err === i + 1 ? ' class="is-err"' : ""}>${i + 1}</span>`).join("");
        area.style.height = Math.max(8, lines.length + 1) * 21 + 30 + "px";
        pre.scrollLeft = area.scrollLeft;
      };
      const ins = (str) => {
        let ok = false;
        try {
          ok = document.execCommand("insertText", false, str);
        } catch (e) {}
        if (!ok) area.setRangeText(str, area.selectionStart, area.selectionEnd, "end");
        sync();
        onInput();
      };
      let escArm = false;
      area.addEventListener("input", () => {
        err = null;
        sync();
        onInput();
      });
      area.addEventListener("scroll", () => (pre.scrollLeft = area.scrollLeft));
      area.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          escArm = true;
          return;
        }
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          onRun();
          return;
        }
        if (e.key === "Tab" && !e.ctrlKey && !e.metaKey && !e.altKey) {
          if (escArm) {
            escArm = false;
            return; // Esc then Tab: let focus leave the editor
          }
          e.preventDefault();
          if (e.shiftKey) {
            const v = area.value;
            const ls = v.lastIndexOf("\n", area.selectionStart - 1) + 1;
            const m = /^ {1,4}/.exec(v.slice(ls));
            if (m) {
              const keep = Math.max(ls, area.selectionStart - m[0].length);
              area.setSelectionRange(ls, ls + m[0].length);
              ins("");
              area.setSelectionRange(keep, keep);
            }
          } else ins("    ");
          return;
        }
        escArm = false;
        if (e.key === "Enter" && !e.shiftKey && !e.altKey) {
          const v = area.value;
          const ls = v.lastIndexOf("\n", area.selectionStart - 1) + 1;
          const line = v.slice(ls, area.selectionStart);
          let ind = /^ */.exec(line)[0];
          if (/:\s*(#.*)?$/.test(line)) ind += "    ";
          e.preventDefault();
          ins("\n" + ind);
        }
      });
      return {
        el,
        area,
        sync,
        setErr(line) {
          err = line || null;
          sync();
        },
      };
    }
    function trustWrite(T, st) {
      const d = tDraft(T.id);
      const ed = tEditor(
        () => writeCheck(),
        () => (d.code = ed.area.value),
      );
      ed.area.value = d.code || "";
      ed.area.placeholder = `def ${tSig(T)}:`;
      ed.sync();
      const checkBtn = h("button", { class: "btn xr-tcheckbtn", onclick: () => writeCheck() }, "CHECK ↵");
      const pyLineEl = h("div", { class: "xr-tpy" });
      const verBox = h("div", { class: "xr-tverwrap", "aria-live": "polite" });
      tUI = { stage: "write", T, d, ed, checkBtn, pyLineEl, verBox };
      const prev = TS.wver[T.id];
      if (prev) {
        verBox.appendChild(writeVerdict(T, prev));
        if (prev.v.err && prev.v.err.line && prev.code === d.code) ed.setErr(prev.v.err.line);
      }
      if (!isCoarse()) setTimeout(() => !ctx.dead && ed.area.isConnected && ed.area.focus({ preventScroll: true }), 40);
      const main = h(
        "div",
        { class: "xr-tcol xr-tcol--main" },
        h(
          "div",
          { class: "card card--flat xr-tcode xr-twcard" },
          h(
            "div",
            { class: "row xr-tcodeh" },
            h("span", { class: "label label--red" }, "03 · WRITE · FROM A BLANK EDITOR"),
            h("span", { class: "rg-grow" }),
            h(
              "button",
              {
                class: "rg-link",
                onclick: () => {
                  sfx("whoosh");
                  d.code = "";
                  ed.area.value = "";
                  ed.setErr(null);
                },
              },
              "CLEAR",
            ),
          ),
          h("p", { class: "xr-twtask" }, "Write ", h("code", null, tSig(T)), `: it returns ${T.what}. The whole function, base case and all.`),
          T.setup ? h("p", { class: "xr-twnote" }, "Node(val, left=None, right=None) is already defined for you: node.val, node.left, node.right.") : null,
          ed.el,
        ),
        h("div", { class: "xr-tact" }, h("div", { class: "cta-aura" }, checkBtn), pyLineEl),
        verBox,
      );
      const side = h(
        "div",
        { class: "xr-tcol xr-tcol--side" },
        h(
          "div",
          { class: "card card--flat xr-thow" },
          h("div", { class: "label" }, "THE SAME THREE MOVES"),
          h(
            "ol",
            { class: "xr-tsteps" },
            h("li", null, h("b", null, "BASE CASE FIRST. "), "The smallest inputs, and what each must return."),
            h("li", null, h("b", null, "TRUST A SMALLER CALL. "), `Call ${T.fn}() on a smaller input and assume it's right. Make sure it really is smaller.`),
            h("li", null, h("b", null, "COMBINE. "), "Build your answer from what it returns."),
          ),
        ),
        h("div", { class: "card card--flat xr-ttests" }, h("div", { class: "label" }, `THE TESTS · ${T.inputs.length} INPUTS · SMALLEST FIRST`), h("div", { class: "xr-ttestl" }, T.inputs.map((l) => h("code", null, tCall(T, l))))),
        !st.trust ? h("div", { class: "xr-ttip" }, h("b", null, "TIP · "), "Trust usually comes first: once the box makes sense, the whole function is a few lines.") : null,
      );
      return h("div", { class: "xr-tgrid xr-tgrid--write" }, main, side);
    }
    async function writeCheck() {
      const u = tUI;
      if (!u || u.stage !== "write" || TS.busy) return;
      const T = u.T;
      const code = u.ed.area.value;
      u.d.code = code;
      if (!code.trim()) {
        sfx("lock");
        restartAnim(u.ed.el, "is-shake");
        tNote("warn", "THE EDITOR IS EMPTY", `Start with def ${tSig(T)}: and the base case.`);
        if (!isCoarse()) u.ed.area.focus({ preventScroll: true });
        return;
      }
      if (!PYR || PYR.state === "failed" || !HTTP_OK) {
        sfx("lock");
        return tNote("warn", "WRITE RUNS YOUR CODE IN PYTHON", HTTP_OK ? "Python isn't available right now (offline, or the CDN is blocked). Try again once it loads." : "This page was opened as a file, where Python can't load. Open OPTIMAL// with PLAY.bat.");
      }
      tStore(T.id, (r) => r.wchecks++);
      TS.busy = true;
      const tok = tToken;
      u.checkBtn.disabled = true;
      u.checkBtn.textContent = PYR.state === "ready" ? "RUNNING…" : "LOADING PYTHON…";
      if (PYR.state !== "ready") tNote("warn", "LOADING PYTHON", "The first check downloads about 12 MB (cached after).");
      let r;
      try {
        r = await PYR.runJSON(TRUST_PY, JSON.stringify(trustCfg(T, "write", { code })), 9000);
      } catch (e) {
        r = { kind: "crash", msg: String((e && e.message) || e) };
      } finally {
        TS.busy = false;
        if (u.checkBtn.isConnected) {
          u.checkBtn.disabled = false;
          u.checkBtn.textContent = "CHECK ↵";
        }
      }
      if (ctx.dead || tok !== tToken || !tUI || tUI.T !== T || tUI.stage !== "write") return;
      if (r.kind !== "json" || !r.data || r.data.fatal) {
        sfx("wrong");
        return runnerNote(r, 9);
      }
      const v = r.data;
      const first = v.ok && !tRec(T.id).wrote;
      let xp = 0;
      if (first) {
        xp = 35;
        tStore(T.id, (rec) => (rec.wrote = U.todayKey()));
        OPT.player.log("range");
        award("range_write", "FROM A BLANK PAGE", "Wrote a whole recursive function from an empty editor and passed every test.");
        if (TRUST.every((X) => tRec(X.id).trusted && tRec(X.id).wrote)) award("range_copies", "THE COPIES MODEL", "Trace, Trust and Write done on every Trust function.");
        paintPresetPips();
      }
      const prev = TS.wver[T.id];
      const ver = (TS.wver[T.id] = { v, n: (prev ? prev.n : 0) + 1, xp, first, code });
      const view = writeVerdict(T, ver);
      tUI.verBox.replaceChildren(view);
      tUI.ed.setErr(v.err && v.err.line ? v.err.line : null);
      if (v.ok) {
        sfx(first ? "rankup" : "correct");
        restartAnim(view, "is-good");
        if (xp) gainXP(xp, "range: write", view.querySelector(".xr-twinbig") || view);
        if (first) burstAt(view.querySelector(".xr-twinbig") || view, ["#3ef0b8", "#4fd1ff", "#ffc24b"]);
        renderTrustChrome();
      } else {
        sfx("wrong");
        restartAnim(view, "is-shake");
      }
      setTimeout(() => !ctx.dead && view.isConnected && view.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60);
    }
    function writeVerdict(T, ver) {
      const v = ver.v;
      let head;
      let text;
      let at = "";
      if (v.stage === "load") {
        const m = trustLoadMsg(T, v.err);
        head = m.head;
        text = m.text;
      } else {
        head = v.ok ? `${v.n}/${v.total}` : T_HEAD[v.kind] || "FAILS";
        at = !v.ok && v.at != null ? tCall(T, v.at) : "";
        text = trustMsg(T, "write", v);
        if (!v.ok && v.kind !== "notrec") text = `${v.n} of ${v.total} tests pass. ${text}`;
        // the smallest input crashing usually means a missing base case
        if (!v.ok && v.kind === "crash" && v.at === T.inputs[0]) text += ` Base case first: what should ${tCall(T, v.at)} return?`;
      }
      const state = v.ok ? "ok" : "bad";
      let win = null;
      if (v.ok) {
        const next = TRUST.find((X) => X !== T && !(tRec(X.id).trusted && tRec(X.id).wrote));
        win = h(
          "div",
          { class: "xr-twin" },
          h("div", { class: "xr-twinrow" }, h("div", { class: "xr-twinbig" }, "WRITTEN"), h("span", { class: "chip " + (ver.xp ? "chip--mint" : "") }, ver.xp ? `+${ver.xp} XP` : "WRITTEN BEFORE · NO XP")),
          h("p", { class: "xr-twinsub" }, `Trace, Trust, Write: done for ${T.fn}(). From a blank editor, it passes all ${v.total} tests and really recurses.`),
          next
            ? h(
                "div",
                { class: "row xr-twinbtns" },
                h(
                  "button",
                  {
                    class: "btn btn--mint",
                    onclick: () => {
                      sfx("select");
                      tSelect(next.id);
                    },
                  },
                  `NEXT · ${next.kicker} ↵`,
                ),
              )
            : h("p", { class: "xr-twinsub" }, "That was the last one: every Trust function traced, trusted and written."),
        );
      }
      return h(
        "div",
        { class: "xr-tver" + (v.ok ? " is-pass" : "") },
        h("div", { class: "xr-tverh" }, h("span", { class: "label" }, `VERDICT · CHECK ${ver.n}`), h("span", { class: "chip chip--mint" }, "LIVE PYTHON")),
        h(
          "div",
          { class: "xr-trow is-" + state },
          h("span", { class: "xr-tmark", "aria-hidden": "true" }, v.ok ? "✓" : "✕"),
          h(
            "div",
            { class: "xr-trowb" },
            h("div", { class: "xr-trowh" }, h("span", { class: "xr-trowt" }, "YOUR FUNCTION · REAL RECURSION"), h("span", { class: "xr-trowk" }, head), at ? h("code", { class: "xr-trowat" }, at) : null),
            h("div", { class: "xr-trowm" }, text),
            Array.isArray(v.res) ? tPips(v.res) : null,
          ),
        ),
        win,
      );
    }
    function pyTrustStatus() {
      const u = tUI;
      if (!u || !u.pyLineEl) return;
      const n = u.T.inputs.length;
      const what = u.stage === "write" ? `${n} TESTS` : `${n} INPUTS`;
      let c = "dim";
      let txt;
      if (!HTTP_OK) {
        c = "amber";
        txt = u.stage === "write" ? "FILE MODE · WRITE NEEDS PYTHON: OPEN VIA PLAY.BAT" : "FILE MODE · TYPED ANSWERS NEED PYTHON (PLAY.BAT) · OPTIONS STILL WORK";
      } else if (!PYR || PYR.state === "failed") {
        c = "red";
        txt = u.stage === "write" ? "PYTHON UNAVAILABLE · OFFLINE OR THE CDN IS BLOCKED" : "PYTHON UNAVAILABLE · PICK FROM THE OPTIONS (ANSWER KEY)";
      } else if (PYR.state === "ready") {
        c = "mint";
        txt = `PYTHON ${PYR.python} READY · CHECK RUNS ${what}`;
      } else if (PYR.state === "loading") {
        c = "cyan pulse";
        txt = `LOADING PYTHON${PYR.bytes ? ` · ${(PYR.bytes / 1e6).toFixed(1)} / ~${PYR.MB} MB` : ""}${u.stage === "write" ? "" : " · OPTIONS ARE JUDGED INSTANTLY"}`;
      } else txt = PYR.restarts ? "PYTHON WAS RESTARTED · IT LOADS AGAIN ON YOUR NEXT CHECK" : `PYTHON LOADS ON YOUR FIRST CHECK · ~${PYR.MB} MB, CACHED AFTER`;
      u.pyLineEl.replaceChildren(h("i", { class: "xr-dot xr-dot--" + c }), h("span", null, txt));
    }
    if (PYR) ctx.add(PYR.on(() => !ctx.dead && pyTrustStatus()));
    function trustKey(e, onBtn) {
      if (/^[1-9]$/.test(e.key) && TRUST[+e.key - 1]) {
        e.preventDefault();
        sfx("select");
        tSelect(TRUST[+e.key - 1].id);
        return;
      }
      if (e.key === "Enter" && !onBtn) {
        const u = tUI;
        if (!u) return;
        e.preventDefault();
        if (u.stage === "gate") trustGoTrace(u.T);
        else if (u.stage === "trust") trustCheck();
        else if (u.stage === "write") writeCheck();
      }
    }

    /* ---------- boot ---------- */
    ctx.add(() => {
      if (S.preset) saveEdits();
    });
    renderMisreads(null);
    if (params.mode === "drill") SESSION.xray.mode = "drill";
    if (params.mode === "trust") {
      SESSION.xray.mode = "trust";
      if (TRUST_BY[params.preset]) trustOpen(params.preset);
    }
    setMode(SESSION.xray.mode, false);
    selectPreset(want, false);
    renderStack(null, null, false);
    updateTransport();
    if (HTTP_OK && SESSION.xray.mode !== "trust") PY.load(); // lazy: only now that the X-Ray lab is open (Trust uses OPT.pyrun)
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

  /* ================================================================== *
   * 02 · DP LAB v2 (research A §F6) — STATE FIRST · the recurrence      *
   * checked against a brute force · misconception probes                *
   * Everything below is checked by tools/check_dp_lab.py, which runs   *
   * the same recipe pieces (their `py` text) and brute forces in        *
   * CPython. Never edit an answer without re-running it.                *
   * ================================================================== */
  /* The misconceptions a wrong DP pick can point to (think-aloud studies + the 2025 DP concept inventory, research A §F6).
     `say` is the plain sentence shown once one repeats. */
  const DPMIS = {
    state: {
      name: "STATE GAP",
      short: "STATE GAP",
      what: "The state leaves out something the next step needs (a second index, where a run ends, a parameter in the memo key), or it measures something other than what the question asks.",
      say: "Your states keep missing something — one cell has to hold everything the next step needs.",
      fix: "Say what ONE cell means, in words. Then check: can the question's answer be read from it, and can two different pasts that give the same cell ever need different futures? If they can, the state needs another index.",
    },
    cases: {
      name: "MISSED LAST MOVE",
      short: "LAST MOVE",
      what: "The transition doesn't try every possible last move exactly once: it forgets a case (skipping the house, the 2-step, dropping a letter from either string), counts one twice, or leaves out what the move itself adds (the +1 coin).",
      say: "Your transitions keep missing a case — list every possible LAST move before you write the formula.",
      fix: "Ask what the last decision was and list every option: a 1-step or a 2-step, rob house i or skip it, which coin, from above or from the left. Each option is one term — none missing, none twice, each with its own cost.",
    },
    base: {
      name: "OFF-BY-ONE BASE",
      short: "OFF BY ONE",
      what: "A base case with the wrong value or at the wrong index (dp[0] = 0 in a counting problem, 1 where 0 belongs), a base that doesn't fit the smallest input, or an answer read one cell off.",
      say: "Check the edges — what does the smallest cell MEAN, and which cell holds the answer?",
      fix: "Read the state at the smallest index out loud: 'ways to stand on step 0' is 1, 'coins to make amount 0' is 0, 'LCS with an empty prefix' is 0. Then check the base fits the smallest legal input, and that the answer cell is the one the question names.",
    },
    order: {
      name: "WRONG FILL ORDER",
      short: "FILL ORDER",
      what: "Fills in a habitual order (left → right, top-left first, the loops nested one way) instead of the order the transition needs, so a cell reads one that isn't filled yet, or an item gets reused.",
      say: "Your fill order is on autopilot — every cell goes after the cells it reads.",
      fix: "Look at which cells the transition reads, then fill so they're always done first. Reading dp[i+1] means right → left; one copy per item in a 1-D knapsack means w goes DOWN; coins in the outer loop counts combinations, not orderings.",
    },
    greedy: {
      name: "GREEDY TRAP",
      short: "GREEDY",
      what: "Trusts the locally best move (the biggest coin, the richer house, a fixed every-other pattern) as if it were the optimum.",
      say: "You're trusting the locally best move — test it against a brute force on tiny inputs first.",
      fix: "A greedy rule needs a proof (an exchange argument), or at least a brute-force test on tiny inputs. When a counterexample exists, the right choice depends on what comes later — and trying every choice is what DP does.",
    },
    alldp: {
      name: "DP EVERYWHERE",
      short: "DP EVERYWHERE",
      what: "Assumes every min/max problem has an efficient DP, or needs one: misses a proven greedy that needs no table, or a state space far too large to fill.",
      say: "Not every best-value problem is a DP — count the states, and look for a proven greedy first.",
      fix: "Count the states before you build: (set of visited cities, current city) is 2ⁿ · n cells, hopeless at n = 40. And when an exchange argument proves a greedy rule (earliest end first), no table is needed at all.",
    },
    minmax: {
      name: "ONLY MIN/MAX",
      short: "ONLY MIN/MAX",
      what: "Thinks DP only finds a best value, so a 'how many ways' question gets a min, a max or a yes/no.",
      say: "This one counts — DP adds up the ways instead of taking the best one.",
      fix: "Counting DP is the same machine: each cell is a number of ways, the transition ADDS the counts of every possible last move, and the empty way counts as 1.",
    },
    shape: {
      name: "DP BY LOOKS",
      short: "DP BY LOOKS",
      what: "Recognises DP by its looks (a 2-D grid, nested loops, a table) instead of by what makes it DP: subproblems that repeat, each solved once and reused.",
      say: "You're judging DP by its looks — a 1-D row, two variables or a cached recursion can all be DP.",
      fix: "DP = overlapping subproblems + a recurrence, each state solved once. A 1-D row, two variables, a top-down @cache or a 2-D grid are just storage. And recursion whose calls never repeat (merge sort) gains nothing from a cache.",
    },
  };
  const DPMIS_IDS = Object.keys(DPMIS);

  /** A recipe piece's verified Python text, made readable (the checker runs the `py` text itself). */
  function dpPretty(py) {
    return py
      .replace(/MIN\(/g, "min(")
      .replace(/INF/g, "∞")
      .replace(/<=/g, "≤")
      .replace(/>=/g, "≥")
      .replace(/!=/g, "≠")
      .replace(/==/g, "=")
      .replace(/ \* /g, " · ")
      .replace(/-/g, "−")
      .replace(/; /g, " · ");
  }
  const iota = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, k) => a + k);
  /** every tuple of `len` values from `vals`, last position fastest (= itertools.product) */
  function tuples(len, vals) {
    let out = [[]];
    for (let k = 0; k < len; k++) {
      const nx = [];
      out.forEach((t) => vals.forEach((v) => nx.push(t.concat([v]))));
      out = nx;
    }
    return out;
  }
  /** k-subsets of arr in itertools.combinations order */
  function combosOf(arr, k) {
    const out = [];
    const go = (start, cur) => {
      if (cur.length === k) return void out.push(cur.slice());
      for (let i = start; i < arr.length; i++) {
        cur.push(arr[i]);
        go(i + 1, cur);
        cur.pop();
      }
    };
    go(0, []);
    return out;
  }
  const isSubseq = (s, t) => {
    let k = 0;
    for (const ch of t) if (k < s.length && s[k] === ch) k++;
    return k === s.length;
  };
  /* The ORACLES: obviously-correct brute forces that try every possibility (the same algorithms as each problem's
     `bruteCode`, which the checker runs in CPython). */
  const DPB = {
    climb(n) {
      const go = (pos) => (pos === n ? 1 : pos > n ? 0 : go(pos + 1) + go(pos + 2));
      return go(0);
    },
    rob(nums) {
      let best = 0;
      for (let mask = 0; mask < 1 << nums.length; mask++) {
        if (mask & (mask >> 1)) continue;
        let cash = 0;
        nums.forEach((x, i) => {
          if ((mask >> i) & 1) cash += x;
        });
        best = Math.max(best, cash);
      }
      return best;
    },
    coin(coins, amount) {
      let best = Infinity;
      const go = (i, left, used) => {
        if (left === 0) best = Math.min(best, used);
        else if (i < coins.length) for (let k = 0; k <= Math.floor(left / coins[i]); k++) go(i + 1, left - k * coins[i], used + k);
      };
      go(0, amount, 0);
      return best;
    },
    paths(m, n) {
      let count = 0;
      const L = m + n - 2;
      for (let mask = 0; mask < 1 << L; mask++) {
        let r = 0;
        let c = 0;
        for (let k = 0; k < L; k++) {
          if ((mask >> k) & 1) c++;
          else r++;
        }
        if (r === m - 1 && c === n - 1) count++;
      }
      return count;
    },
    lcs(a, b) {
      for (let k = a.length; k >= 0; k--) {
        for (const idx of combosOf(iota(0, a.length), k)) if (isSubseq(idx.map((i) => a[i]).join(""), b)) return k;
      }
      return 0;
    },
  };
  /** 2-D fill orders: rows or columns outside, either direction */
  function gridOrder(R, C, colsOut, rDown, cDown) {
    const rs = rDown ? iota(0, R).reverse() : iota(0, R);
    const cs = cDown ? iota(0, C).reverse() : iota(0, C);
    const out = [];
    if (colsOut) cs.forEach((c) => rs.forEach((r) => out.push([r, c])));
    else rs.forEach((r) => cs.forEach((c) => out.push([r, c])));
    return out;
  }
  const ORDER_1D = (ix) => [
    { id: "up", py: "range(lo, L)", t: `${ix} goes UP · small to big`, ok: true, js: ({ lo, L }) => iota(lo, L), why: `Each cell reads cells with a SMALLER ${ix}, so those are filled first.` },
    { id: "down", py: "range(L - 1, lo - 1, -1)", t: `${ix} goes DOWN · big to small`, m: "order", js: ({ lo, L }) => iota(lo, L).reverse(), why: `The transition looks at smaller ${ix}, which a big-to-small fill hasn't reached yet.` },
  ];
  const ORDER_2D = (cell) => [
    { id: "rows", py: "[(r, c) for r in range(R) for c in range(C)]", t: "row by row, left → right", ok: true, js: ({ R, C }) => gridOrder(R, C, false, false, false), why: "The cell above and the cell to the left are always done first." },
    { id: "cols", py: "[(r, c) for c in range(C) for r in range(R)]", t: "column by column, top → bottom", ok: true, js: ({ R, C }) => gridOrder(R, C, true, false, false), why: "Also fine: any order works as long as the cells a transition reads come first." },
    { id: "rtl", py: "[(r, c) for r in range(R) for c in reversed(range(C))]", t: "row by row, right → left", m: "order", js: ({ R, C }) => gridOrder(R, C, false, false, true), why: `${cell} reads its LEFT neighbour, which a right-to-left fill hasn't reached yet.` },
    { id: "rev", py: "[(r, c) for r in reversed(range(R)) for c in reversed(range(C))]", t: "from the bottom-right corner back to the start", m: "order", js: ({ R, C }) => gridOrder(R, C, false, true, true), why: `${cell} reads the row above, which a bottom-up fill reaches last.` },
  ];

  /* Per problem: the state options (one right; each wrong one tagged, with a tiny verified counterexample), the recipe
     pieces (TRANSITION · BASE · ORDER · ANSWER: `py` is what the checker runs, `js` what the browser runs), the oracle,
     the cell-by-cell truth (what each cell MEANS, by brute force) and the test inputs, smallest first. */
  const DP2 = {
    climb: {
      one: true,
      idx: ["i"],
      lhs: "dp[i] =",
      dims: (I) => [1, I.n + 1],
      env: (I) => ({ n: I.n }),
      inputs: () => iota(1, 13).map((n) => ({ n })),
      show: (I) => `n = ${I.n}`,
      domain: "every staircase from n = 1 to n = 12",
      unit: (v) => `${v} way${v === 1 ? "" : "s"}`,
      brute: (I) => DPB.climb(I.n),
      truth: (I) => [iota(0, I.n + 1).map((i) => DPB.climb(i))],
      bruteCode: ["def brute(n):", "    # try every sequence of 1- and 2-steps", "    def go(pos):", "        if pos == n:", "            return 1", "        if pos > n:", "            return 0", "        return go(pos + 1) + go(pos + 2)", "    return go(0)"].join("\n"),
      states: [
        { id: "ways", t: "dp[i] = the number of different ways to reach step i", ok: true, why: "Each cell answers the same question for a shorter staircase, and dp[n] is the question itself. Smaller staircases combine into bigger ones." },
        { id: "fewest", t: "dp[i] = the fewest moves that reach step i", m: "minmax", why: "That's a MINIMUM. The question asks HOW MANY ways there are.", ce: { I: { n: 2 }, says: 1, truth: 2, saysTxt: "dp[2] = 1 (a single 2-step)", truthTxt: "2 ways: 1 + 1, and 2" } },
        { id: "moves", t: "dp[i] = the number of ways to make i moves", m: "state", why: "It forgets WHERE you are, so it counts move sequences that overshoot the top.", ce: { I: { n: 1 }, says: 2, truth: 1, saysTxt: "dp[1] = 2 (a 1-step, or a 2-step)", truthTxt: "1 way: a 2-step overshoots step 1" } },
      ],
      slots: {
        trans: [
          { id: "sum", py: "dp[i-1] + dp[i-2]", ok: true, js: (dp, { i }) => dp(i - 1) + dp(i - 2), why: "The last move was a 1-step (from step i−1) or a 2-step (from step i−2). Every way ends in exactly one of them, so the counts add." },
          { id: "one", py: "dp[i-1]", m: "cases", js: (dp, { i }) => dp(i - 1), why: "Only the 1-step: the ways that end with a 2-step are never counted." },
          { id: "min1", py: "min(dp[i-1], dp[i-2]) + 1", m: "minmax", js: (dp, { i }) => Math.min(dp(i - 1), dp(i - 2)) + 1, why: "min(…) + 1 is the shape of a FEWEST-moves DP. This question counts ways, so the two cases add up." },
          { id: "dbl", py: "2 * dp[i-1]", m: "cases", js: (dp, { i }) => 2 * dp(i - 1), why: "Counts the 1-step case twice and the 2-step case never." },
        ],
        base: [
          { id: "b11", py: "dp[0] = 1; dp[1] = 1", ok: true, js: (put) => (put(0, 1), put(1, 1)), why: "One way to stand on step 0 (make no move), and one way to reach step 1 (a single 1-step)." },
          { id: "b01", py: "dp[0] = 0; dp[1] = 1", m: "base", js: (put) => (put(0, 0), put(1, 1)), why: "dp[0] counts the ways to stand on step 0, and doing nothing is ONE way. With 0, dp[2] loses the single 2-step." },
          { id: "b12", py: "dp[1] = 1; dp[2] = 2", m: "base", js: (put) => (put(1, 1), put(2, 2)), why: "The values are right, but for n = 1 the table is only dp[0..1]: writing dp[2] crashes. A base has to fit the smallest input." },
        ],
        order: ORDER_1D("i"),
        answer: [
          { id: "n", py: "dp[n]", ok: true, js: (dp, { n }) => dp(n), why: "The question is about step n, and dp[n] means exactly that." },
          { id: "n1", py: "dp[n-1]", m: "base", js: (dp, { n }) => dp(n - 1), why: "One cell short: dp[n−1] counts the ways to reach step n−1." },
          { id: "sum", py: "sum(dp[k] for k in range(n + 1))", t: "dp[0] + dp[1] + … + dp[n]", m: "state", js: (dp, { n }) => iota(0, n + 1).reduce((s, k) => s + dp(k), 0), why: "That adds up the ways to reach EVERY step. The question asks about step n only." },
        ],
      },
    },
    robber: {
      one: true,
      idx: ["i"],
      lhs: "dp[i] =",
      dims: (I) => [1, I.nums.length],
      env: (I) => ({ nums: I.nums, n: I.nums.length }),
      inputs: () => iota(2, 7).reduce((acc, n) => acc.concat(tuples(n, [1, 2, 3]).map((t) => ({ nums: t }))), []),
      show: (I) => `nums = [${I.nums.join(", ")}]`,
      domain: "every street of 2–6 houses holding $1–$3 each",
      unit: (v) => `$${v}`,
      brute: (I) => DPB.rob(I.nums),
      truth: (I) => [I.nums.map((_, i) => DPB.rob(I.nums.slice(0, i + 1)))],
      bruteCode: [
        "def brute(nums):",
        "    # every set of houses with no two neighbours",
        "    best = 0",
        "    for mask in range(1 << len(nums)):",
        "        if mask & (mask >> 1):",
        "            continue",
        "        cash = sum(x for i, x in enumerate(nums) if mask >> i & 1)",
        "        best = max(best, cash)",
        "    return best",
      ].join("\n"),
      states: [
        { id: "best", t: "dp[i] = the most cash you can take from houses 0..i", ok: true, why: "House i may be robbed or not; the cell keeps the better of the two, and dp[n−1] covers the whole street." },
        { id: "chain", t: "dp[i] = the cash from robbing houses i, i − 2, i − 4, … back to the start", m: "greedy", why: "A fixed every-other pattern. The best plan may skip TWO houses in a row.", ce: { I: { nums: [2, 1, 1, 2] }, says: 3, truth: 4, saysTxt: "at most $3 (every other house: 2 + 1)", truthTxt: "$4: houses 0 and 3" } },
        { id: "count", t: "dp[i] = the most houses you can rob among houses 0..i", m: "state", why: "That counts houses. The question asks for cash.", ce: { I: { nums: [1, 3, 1] }, says: 2, truth: 3, saysTxt: "2 houses (0 and 2, worth $2)", truthTxt: "$3: house 1 alone" } },
      ],
      slots: {
        trans: [
          { id: "ok", py: "max(dp[i-1], nums[i] + dp[i-2])", ok: true, js: (dp, { i, nums }) => Math.max(dp(i - 1), nums[i] + dp(i - 2)), why: "Skip house i (the best of 0..i−1 stands) or rob it (its cash plus the best of 0..i−2, which can't include house i−1). Take the better." },
          { id: "take", py: "nums[i] + dp[i-2]", m: "cases", js: (dp, { i, nums }) => nums[i] + dp(i - 2), why: "Always robs house i: the plan that skips it never gets a look." },
          { id: "alone", py: "max(dp[i-1], nums[i])", m: "cases", js: (dp, { i, nums }) => Math.max(dp(i - 1), nums[i]), why: "Robbing house i throws away every earlier house. The rob case has to add dp[i−2]." },
          { id: "greedy", py: "dp[i-1] + nums[i] if nums[i] > nums[i-1] else dp[i-1]", m: "greedy", js: (dp, { i, nums }) => (nums[i] > nums[i - 1] ? dp(i - 1) + nums[i] : dp(i - 1)), why: "A local rule — 'rob it if it's richer than its neighbour'. It can rob two neighbours, and it skips houses it should rob." },
        ],
        base: [
          { id: "ok", py: "dp[0] = nums[0]; dp[1] = max(nums[0], nums[1])", ok: true, js: (put, { nums }) => (put(0, nums[0]), put(1, Math.max(nums[0], nums[1]))), why: "dp[0]: one house, so rob it. dp[1]: two neighbours, so only one of them — the richer." },
          { id: "b1", py: "dp[0] = nums[0]; dp[1] = nums[1]", m: "base", js: (put, { nums }) => (put(0, nums[0]), put(1, nums[1])), why: "dp[1] means the best of houses 0..1, which may be house 0 alone." },
          { id: "shift", py: "dp[0] = 0; dp[1] = nums[0]", m: "base", js: (put, { nums }) => (put(0, 0), put(1, nums[0])), why: "That's the base of a SHIFTED table ('the first i houses'). In this state dp[0] is house 0 itself, worth nums[0]." },
        ],
        order: ORDER_1D("i"),
        answer: [
          { id: "n1", py: "dp[n-1]", ok: true, js: (dp, { n }) => dp(n - 1), why: "dp[n−1] covers houses 0..n−1: the whole street." },
          { id: "n2", py: "dp[n-2]", m: "base", js: (dp, { n }) => dp(n - 2), why: "One house short: the last house never counts." },
        ],
      },
    },
    coin: {
      one: true,
      idx: ["a"],
      lhs: "dp[a] =",
      dims: (I) => [1, I.amount + 1],
      env: (I) => ({ coins: I.coins, amount: I.amount }),
      inputs: () => {
        const out = [];
        for (let amount = 1; amount <= 10; amount++) for (let k = 1; k <= 3; k++) combosOf([1, 2, 3, 4, 5], k).forEach((coins) => out.push({ coins, amount }));
        return out;
      },
      show: (I) => `coins [${I.coins.join(", ")}] · amount ${I.amount}`,
      domain: "every amount from 1 to 10, with 1–3 coin values between 1 and 5",
      unit: (v) => (v === Infinity ? "∞ (impossible)" : `${v} coin${v === 1 ? "" : "s"}`),
      brute: (I) => DPB.coin(I.coins, I.amount),
      truth: (I) => [iota(0, I.amount + 1).map((a) => DPB.coin(I.coins, a))],
      bruteCode: [
        "def brute(coins, amount):",
        "    # every count of every coin",
        '    best = float("inf")',
        "    def go(i, left, used):",
        "        nonlocal best",
        "        if left == 0:",
        "            best = min(best, used)",
        "        elif i < len(coins):",
        "            for k in range(left // coins[i] + 1):",
        "                go(i + 1, left - k * coins[i], used + k)",
        "    go(0, amount, 0)",
        "    return best",
      ].join("\n"),
      states: [
        { id: "fewest", t: "dp[a] = the fewest coins that add up to exactly a (∞ if a can't be made)", ok: true, why: "Each cell is the same question for a smaller amount, and dp[amount] is the question itself." },
        { id: "greedy", t: "dp[a] = how many coins you use when you always take the biggest coin that fits", m: "greedy", why: "That's a greedy rule written as a state. The biggest coin first isn't always the fewest.", ce: { I: { coins: [1, 3, 4], amount: 6 }, says: 3, truth: 2, saysTxt: "3 coins (4 + 1 + 1)", truthTxt: "2 coins (3 + 3)" } },
        { id: "ways", t: "dp[a] = the number of ways to make amount a", m: "state", why: "That counts ways. The question asks for the fewest coins.", ce: { I: { coins: [1, 2], amount: 2 }, says: 2, truth: 1, saysTxt: "2 ways (1 + 1, or 2)", truthTxt: "1 coin (a single 2)" } },
        { id: "can", t: "dp[a] = 1 if amount a can be made, else 0", m: "state", why: "A yes/no can't say HOW FEW coins it takes.", ce: { I: { coins: [1, 2], amount: 3 }, says: 1, truth: 2, saysTxt: "1 (yes, 3 can be made)", truthTxt: "2 coins (1 + 2)" } },
      ],
      slots: {
        trans: [
          { id: "ok", py: "1 + MIN(dp[a-c] for c in coins if c <= a)", ok: true, js: (dp, { a, coins }) => 1 + Math.min(...coins.filter((c) => c <= a).map((c) => dp(a - c))), why: "The last coin was some c ≤ a: one coin plus the fewest for the rest, a − c. Try every coin that fits (none fits: ∞)." },
          { id: "greedy", py: "1 + dp[a - max(c for c in coins if c <= a)] if any(c <= a for c in coins) else INF", t: "1 + dp[a − (the biggest coin ≤ a)]", m: "greedy", js: (dp, { a, coins }) => (coins.some((c) => c <= a) ? 1 + dp(a - Math.max(...coins.filter((c) => c <= a))) : Infinity), why: "Only ever tries the biggest coin that fits. A smaller coin can leave a remainder that's cheaper to make — or possible at all." },
          { id: "noplus", py: "MIN(dp[a-c] for c in coins if c <= a)", m: "cases", js: (dp, { a, coins }) => Math.min(...coins.filter((c) => c <= a).map((c) => dp(a - c))), why: "Forgets to count the coin it just used: the + 1." },
          { id: "noguard", py: "1 + MIN(dp[a-c] for c in coins)", m: "base", js: (dp, { a, coins }) => 1 + Math.min(...coins.map((c) => dp(a - c))), why: "No c ≤ a check, so a coin bigger than a reads an amount below 0. (In Python, dp[-1] silently reads the END of the list.)" },
        ],
        base: [
          { id: "ok", py: "dp[0] = 0", ok: true, js: (put) => put(0, 0), why: "Amount 0 takes no coins." },
          { id: "one", py: "dp[0] = 1", m: "base", js: (put) => put(0, 1), why: "1 is the base of the COUNTING version (one way to make 0). Here it adds a phantom coin to every answer." },
          { id: "inf", py: "dp[0] = INF", m: "base", js: (put) => put(0, Infinity), why: "If amount 0 is impossible, everything built on it is too: the whole table stays ∞." },
        ],
        order: ORDER_1D("a"),
        answer: [
          { id: "amt", py: "dp[amount]", ok: true, js: (dp, { amount }) => dp(amount), why: "The question asks about the full amount (report ∞ as −1)." },
          { id: "amt1", py: "dp[amount-1]", m: "base", js: (dp, { amount }) => dp(amount - 1), why: "One cell short: that's amount − 1." },
        ],
      },
    },
    paths: {
      one: false,
      idx: ["r", "c"],
      lhs: "dp[r][c] =",
      dims: (I) => [I.m, I.n],
      env: (I) => ({ m: I.m, n: I.n }),
      inputs: () => {
        const out = [];
        for (let s = 2; s <= 12; s++) for (let m = 1; m <= 6; m++) if (s - m >= 1 && s - m <= 6) out.push({ m, n: s - m });
        return out;
      },
      show: (I) => `${I.m} × ${I.n} grid`,
      domain: "every grid from 1 × 1 up to 6 × 6",
      unit: (v) => `${v} path${v === 1 ? "" : "s"}`,
      brute: (I) => DPB.paths(I.m, I.n),
      truth: (I) => iota(0, I.m).map((r) => iota(0, I.n).map((c) => DPB.paths(r + 1, c + 1))),
      bruteCode: [
        "from itertools import product",
        "",
        "def brute(m, n):",
        "    # walk every string of right/down moves",
        "    count = 0",
        '    for moves in product("RD", repeat=m + n - 2):',
        '        if moves.count("R") == n - 1:   # ends in the corner',
        "            count += 1",
        "    return count",
      ].join("\n"),
      states: [
        { id: "paths", t: "dp[r][c] = the number of paths from the top-left corner to cell (r, c)", ok: true, why: "Each cell is the same question for a smaller grid, and the bottom-right cell is the question itself." },
        { id: "fewest", t: "dp[r][c] = the fewest moves from the top-left corner to (r, c)", m: "minmax", why: "That's a MINIMUM (every path to a cell has the same length anyway). The question counts paths.", ce: { I: { m: 3, n: 3 }, says: 4, truth: 6, saysTxt: "dp[2][2] = 4 moves", truthTxt: "6 different paths" } },
        { id: "walks", t: "dp[k] = the number of ways to make k moves, each one right or down", m: "state", why: "It forgets WHERE you are, so it counts walks that leave the grid.", ce: { I: { m: 2, n: 2 }, says: 4, truth: 2, saysTxt: "dp[2] = 4 (RR, RD, DR, DD)", truthTxt: "2 paths: RD and DR (RR and DD walk off the grid)" } },
        { id: "reach", t: "dp[r][c] = 1 if cell (r, c) can be reached, else 0", m: "minmax", why: "A yes/no. The question asks how many paths.", ce: { I: { m: 2, n: 2 }, says: 1, truth: 2, saysTxt: "dp[1][1] = 1 (yes, it can be reached)", truthTxt: "2 paths: right-down, down-right" } },
      ],
      slots: {
        trans: [
          { id: "ok", py: "dp[r-1][c] + dp[r][c-1]", ok: true, js: (dp, { r, c }) => dp(r - 1, c) + dp(r, c - 1), why: "The last move came from above or from the left. Every path takes exactly one of them, so the counts add." },
          { id: "max", py: "max(dp[r-1][c], dp[r][c-1])", m: "minmax", js: (dp, { r, c }) => Math.max(dp(r - 1, c), dp(r, c - 1)), why: "max picks the better neighbour: the shape of a best-path DP. Counting needs both, added." },
          { id: "mul", py: "dp[r-1][c] * dp[r][c-1]", m: "cases", js: (dp, { r, c }) => dp(r - 1, c) * dp(r, c - 1), why: "From above OR from the left are two separate cases, so their counts add. Multiplying is for choices made one after the other." },
        ],
        base: [
          { id: "ok", py: "for c in range(n): dp[0][c] = 1\nfor r in range(m): dp[r][0] = 1", t: "row 0 and column 0 are all 1", ok: true, js: (put, { m, n }) => (iota(0, n).forEach((c) => put(0, c, 1)), iota(0, m).forEach((r) => put(r, 0, 1))), why: "Along the top row or the left column there's exactly one path: straight." },
          { id: "zero", py: "for c in range(n): dp[0][c] = 0\nfor r in range(m): dp[r][0] = 0", t: "row 0 and column 0 are all 0", m: "base", js: (put, { m, n }) => (iota(0, n).forEach((c) => put(0, c, 0)), iota(0, m).forEach((r) => put(r, 0, 0))), why: "Each edge cell has one path (straight), not none. With 0s every count comes out 0." },
          { id: "steps", py: "for c in range(n): dp[0][c] = c\nfor r in range(m): dp[r][0] = r", t: "edge cells count their steps: dp[0][c] = c, dp[r][0] = r", m: "base", js: (put, { m, n }) => (iota(0, n).forEach((c) => put(0, c, c)), iota(0, m).forEach((r) => put(r, 0, r))), why: "An edge cell is reached by ONE straight path however far away it is, and dp[0][0] = 0 says even the start can't be reached." },
        ],
        order: ORDER_2D("dp[r][c]"),
        answer: [
          { id: "ok", py: "dp[m-1][n-1]", ok: true, js: (dp, { m, n }) => dp(m - 1, n - 1), why: "Rows and columns count from 0, so the bottom-right corner is dp[m−1][n−1]." },
          { id: "mn", py: "dp[m][n]", m: "base", js: (dp, { m, n }) => dp(m, n), why: "Rows and columns count from 0: the bottom-right cell is dp[m−1][n−1]. dp[m][n] is off the table." },
          { id: "row", py: "sum(dp[m-1][c] for c in range(n))", t: "the sum of the bottom row", m: "state", js: (dp, { m, n }) => iota(0, n).reduce((s, c) => s + dp(m - 1, c), 0), why: "That counts the paths to EVERY bottom cell. The question asks about one cell: the corner." },
        ],
      },
    },
    lcs: {
      one: false,
      idx: ["i", "j"],
      lhs: "dp[i][j] =",
      dims: (I) => [I.A.length + 1, I.B.length + 1],
      env: (I) => ({ A: I.A, B: I.B, m: I.A.length, n: I.B.length }),
      inputs: () => {
        const ws = [];
        for (let L = 1; L <= 3; L++) tuples(L, ["A", "B"]).forEach((t) => ws.push(t.join("")));
        const out = [];
        for (let tot = 2; tot <= 6; tot++) ws.forEach((A) => ws.forEach((B) => A.length + B.length === tot && out.push({ A, B })));
        return out;
      },
      show: (I) => `A = "${I.A}" · B = "${I.B}"`,
      domain: "every pair of A/B strings with 1–3 letters each",
      unit: (v) => `length ${v}`,
      brute: (I) => DPB.lcs(I.A, I.B),
      truth: (I) => iota(0, I.A.length + 1).map((i) => iota(0, I.B.length + 1).map((j) => DPB.lcs(I.A.slice(0, i), I.B.slice(0, j)))),
      bruteCode: [
        "from itertools import combinations",
        "",
        "def brute(a, b):",
        "    # every subsequence of a, longest first: is it in b too?",
        "    for k in range(len(a), -1, -1):",
        "        for idx in combinations(range(len(a)), k):",
        '            s = "".join(a[i] for i in idx)',
        "            it = iter(b)",
        "            if all(ch in it for ch in s):",
        "                return k",
      ].join("\n"),
      states: [
        { id: "prefix", t: "dp[i][j] = the LCS length of A[:i] and B[:j] (the first i letters of A, the first j of B)", ok: true, why: "Two indexes, because BOTH strings get used up. dp[m][n] is the whole question." },
        { id: "one", t: "dp[i] = the LCS length of A[:i] and ALL of B", m: "state", why: "One index can't remember how much of B is already used up.", ce: { kind: "pair", B: "ABA", A1: "BB", A2: "AB", v1: [0, 1, 1], v2: [0, 1, 2] } },
        { id: "match", t: "dp[i][j] = 1 if A[i−1] = B[j−1], else 0", m: "state", why: "That only compares two letters. The LCS is built from every earlier match too.", ce: { I: { A: "AB", B: "AB" }, says: 1, truth: 2, saysTxt: "dp[2][2] = 1 (B = B)", truthTxt: "length 2: AB" } },
        { id: "substr", t: "dp[i][j] = the longest run of matching letters ending at A[i−1] and B[j−1] (no gaps)", m: "state", why: "A run can't skip letters: that's a common SUBSTRING. A subsequence may skip.", ce: { I: { A: "ABA", B: "AA" }, says: 1, truth: 2, saysTxt: "1 (no run of 2 matching letters)", truthTxt: "length 2: AA, skipping the B" } },
      ],
      slots: {
        trans: [
          { id: "ok", py: "dp[i-1][j-1] + 1 if A[i-1] == B[j-1] else max(dp[i-1][j], dp[i][j-1])", ok: true, js: (dp, { i, j, A, B }) => (A[i - 1] === B[j - 1] ? dp(i - 1, j - 1) + 1 : Math.max(dp(i - 1, j), dp(i, j - 1))), why: "Equal last letters: match them and extend the diagonal. Different: one of them isn't in the LCS, so drop a letter of A (up) or of B (left) — whichever keeps more." },
          { id: "diag", py: "dp[i-1][j-1] + 1 if A[i-1] == B[j-1] else dp[i-1][j-1]", m: "cases", js: (dp, { i, j, A, B }) => (A[i - 1] === B[j - 1] ? dp(i - 1, j - 1) + 1 : dp(i - 1, j - 1)), why: "On a mismatch it drops a letter from BOTH strings. Only one has to go: try up AND left." },
          { id: "twice", py: "max(dp[i-1][j], dp[i][j-1]) + 1 if A[i-1] == B[j-1] else max(dp[i-1][j], dp[i][j-1])", m: "cases", js: (dp, { i, j, A, B }) => (A[i - 1] === B[j - 1] ? Math.max(dp(i - 1, j), dp(i, j - 1)) + 1 : Math.max(dp(i - 1, j), dp(i, j - 1))), why: "On a match it extends up or left, which may already use that same letter: one letter gets matched twice. A match extends the DIAGONAL." },
          { id: "reset", py: "dp[i-1][j-1] + 1 if A[i-1] == B[j-1] else 0", m: "state", js: (dp, { i, j, A, B }) => (A[i - 1] === B[j - 1] ? dp(i - 1, j - 1) + 1 : 0), why: "Resetting to 0 on a mismatch measures a common SUBSTRING (no gaps). A subsequence may skip letters." },
        ],
        base: [
          { id: "ok", py: "for j in range(n + 1): dp[0][j] = 0\nfor i in range(m + 1): dp[i][0] = 0", t: "row 0 and column 0 are all 0", ok: true, js: (put, { m, n }) => (iota(0, n + 1).forEach((j) => put(0, j, 0)), iota(0, m + 1).forEach((i) => put(i, 0, 0))), why: "Row 0 and column 0 pair a string with an EMPTY prefix: nothing in common." },
          { id: "one", py: "for j in range(n + 1): dp[0][j] = 1\nfor i in range(m + 1): dp[i][0] = 1", t: "row 0 and column 0 are all 1", m: "base", js: (put, { m, n }) => (iota(0, n + 1).forEach((j) => put(0, j, 1)), iota(0, m + 1).forEach((i) => put(i, 0, 1))), why: "An empty prefix shares no letters with anything: 0, not 1." },
          { id: "len", py: "for j in range(n + 1): dp[0][j] = j\nfor i in range(m + 1): dp[i][0] = i", t: "edge cells count their letters: dp[0][j] = j, dp[i][0] = i", m: "base", js: (put, { m, n }) => (iota(0, n + 1).forEach((j) => put(0, j, j)), iota(0, m + 1).forEach((i) => put(i, 0, i))), why: "That's the EDIT-DISTANCE base (delete i letters). For LCS an empty prefix gives 0." },
        ],
        order: ORDER_2D("dp[i][j]"),
        answer: [
          { id: "ok", py: "dp[m][n]", ok: true, js: (dp, { m, n }) => dp(m, n), why: "Row m, column n: all of A and all of B." },
          { id: "m1", py: "dp[m-1][n-1]", m: "base", js: (dp, { m, n }) => dp(m - 1, n - 1), why: "The table has an extra row and column for the empty prefix, so the full strings live at dp[m][n]." },
        ],
      },
    },
  };
  const DP_SLOTS = [
    { id: "trans", label: "TRANSITION", sub: "every possible last move" },
    { id: "base", label: "BASE", sub: "the smallest cells" },
    { id: "order", label: "ORDER", sub: "which cell first" },
    { id: "answer", label: "ANSWER", sub: "the cell the question asks for" },
  ];
  const DP2_CACHE = {};
  /** the test inputs (smallest first) and the oracle's answers, built once per problem */
  function dpSuite(pid) {
    if (!DP2_CACHE[pid]) {
      const V = DP2[pid];
      const ins = V.inputs();
      DP2_CACHE[pid] = { ins, want: ins.map((I) => V.brute(I)) };
    }
    return DP2_CACHE[pid];
  }
  /** Run a recipe {trans, base, order, answer} (option objects) on one input, the way the table would be filled.
     Reading a cell outside the table, or one that's still empty, stops the run with a reason. */
  function dpRun(V, I, pick) {
    const [R, C] = V.dims(I);
    const grid = iota(0, R).map(() => new Array(C).fill(undefined));
    const base = [];
    const seq = [];
    const inside = (r, c) => r >= 0 && r < R && c >= 0 && c < C;
    const put = (r, c, v) => {
      if (!inside(r, c)) throw { dpErr: "outside", cell: [r, c] };
      if (grid[r][c] === undefined) base.push([r, c]);
      grid[r][c] = v;
    };
    const get = (r, c) => {
      if (!inside(r, c)) throw { dpErr: "outside", cell: [r, c] };
      if (grid[r][c] === undefined) throw { dpErr: "empty", cell: [r, c] };
      return grid[r][c];
    };
    const dp = V.one ? (i) => get(0, i) : get;
    const E = Object.assign({}, V.env(I));
    const done = (o) => Object.assign(o, { grid, base, seq, R, C });
    try {
      pick.base.js(V.one ? (i, v) => put(0, i, v) : put, E);
    } catch (e) {
      if (e && e.dpErr) return done({ err: { slot: "base", kind: "outside", cell: null, read: e.cell } });
      throw e;
    }
    const isBase = (r, c) => base.some((b) => b[0] === r && b[1] === c);
    E.R = R;
    E.C = C;
    if (V.one) {
      E.lo = Math.max(...base.map((b) => b[1])) + 1;
      E.L = C;
    }
    const cells = pick.order.js(E).map((x) => (V.one ? [0, x] : x)).filter(([r, c]) => !isBase(r, c));
    for (let k = 0; k < cells.length; k++) {
      const [r, c] = cells[k];
      if (V.one) E[V.idx[0]] = c;
      else {
        E[V.idx[0]] = r;
        E[V.idx[1]] = c;
      }
      let v;
      try {
        v = pick.trans.js(dp, E);
      } catch (e) {
        if (!e || !e.dpErr) throw e;
        if (e.dpErr === "outside") return done({ err: { slot: "trans", kind: "outside", cell: [r, c], read: e.cell } });
        const later = cells.slice(k + 1).some((x) => x[0] === e.cell[0] && x[1] === e.cell[1]);
        return done({ err: later ? { slot: "order", kind: "early", cell: [r, c], read: e.cell } : { slot: "base", kind: "nobase", cell: [r, c], read: e.cell } });
      }
      grid[r][c] = v;
      seq.push([r, c]);
    }
    const ans = []; // the cells the ANSWER reads (shown when every cell is right but the answer isn't)
    const dpA = V.one ? (i) => (ans.push([0, i]), get(0, i)) : (r, c) => (ans.push([r, c]), get(r, c));
    try {
      return done({ v: pick.answer.js(dpA, E), ans });
    } catch (e) {
      if (e && e.dpErr) return done({ err: { slot: "answer", kind: e.dpErr, cell: null, read: e.cell }, ans });
      throw e;
    }
  }
  /** the first filled cell (bases first, then fill order) whose value isn't what the state means */
  function dpFirstWrong(V, I, out) {
    const T = V.truth(I);
    for (const [r, c] of out.base.concat(out.seq)) {
      if (out.grid[r][c] !== T[r][c]) return { cell: [r, c], base: out.base.some((b) => b[0] === r && b[1] === c), yours: out.grid[r][c], truth: T[r][c] };
    }
    return null;
  }
  /** Stress-test a recipe against the oracle on every input, smallest first. */
  function dpTest(pid, pick) {
    const V = DP2[pid];
    const { ins, want } = dpSuite(pid);
    for (let k = 0; k < ins.length; k++) {
      const out = dpRun(V, ins[k], pick);
      if (out.err || out.v !== want[k]) {
        const diag = dpFirstWrong(V, ins[k], out);
        const blame = out.err ? out.err.slot : diag ? (diag.base ? "base" : "trans") : "answer";
        return { ok: false, k, total: ins.length, I: ins[k], out, want: want[k], diag, blame };
      }
    }
    return { ok: true, total: ins.length };
  }
  const dpCellName = (V, cell) => (V.one ? `dp[${cell[1]}]` : `dp[${cell[0]}][${cell[1]}]`).replace(/-/g, "−");

  /* MISCONCEPTION PROBES (research A §F6's list: 1-D DP, counting DP, other fill orders, top-down memo as real DP,
     a min/max problem where greedy suffices, a state too large for DP — plus greedy-looks-like-DP, overlapping vs
     smaller subproblems, loop order, off-by-one bases, a memo key missing a parameter). Every number in a probe comes
     from running its code; check_dp_lab.py re-runs each one. */
  const DPPROBES = [
    {
      id: "count",
      topic: "COUNTING IS DP TOO",
      q: "You climb 1 or 2 steps at a time. How many different ways reach step 5?",
      answer: "8",
      options: [
        { v: "8" },
        { v: "3", m: "minmax", note: "3 is the FEWEST moves (2 + 2 + 1): a minimum, not a count." },
        { v: "5", m: "base", note: "5 is dp[4], the ways to reach step 4: one cell short." },
        { v: "13", m: "base", note: "13 is dp[6]: one cell too far." },
      ],
      why: "dp[i] = dp[i−1] + dp[i−2] counts them: 1, 1, 2, 3, 5, 8. DP answers 'how many' as well as 'how few' — the transition adds the counts instead of taking a min.",
    },
    {
      id: "greedy",
      topic: "GREEDY LOOKS LIKE DP",
      q: "Coins 1, 3 and 4; amount 6. Taking the biggest coin that fits gives 4 + 1 + 1 = 3 coins. What's the real minimum?",
      answer: "2",
      options: [
        { v: "2" },
        { v: "3", m: "greedy", note: "3 is the greedy answer. Biggest-first isn't always fewest." },
        { v: "1", note: "No single coin is worth 6." },
        { v: "4", note: "4 is worse than greedy's 3." },
      ],
      why: "3 + 3 = 6 is 2 coins. The DP tries every last coin instead of only the biggest: dp[6] = 1 + min(dp[5], dp[3], dp[2]) = 1 + min(2, 1, 2) = 2.",
    },
    {
      id: "row",
      topic: "DP ISN'T ALWAYS 2-D",
      q: "Unique Paths is a grid problem, yet this solution keeps ONE row of numbers. Does it give the right count for every grid?",
      code: [
        "def paths(m, n):",
        "    row = [1] * n                  # the top row",
        "    for _ in range(1, m):          # each next row, in place",
        "        for c in range(1, n):",
        "            row[c] += row[c - 1]   # above (old row[c]) + left",
        "    return row[-1]",
      ].join("\n"),
      answer: "Yes — row[c] still holds the cell above when it's read",
      options: [
        { v: "Yes — row[c] still holds the cell above when it's read" },
        { v: "No — a grid problem needs a 2-D table", m: "shape", note: "Storage is a choice. Each cell only reads the row above and its left neighbour, so one row is enough." },
        { v: "No — overwriting row[c] loses the cell above", m: "shape", note: "row[c] is overwritten only AFTER it's read: old row[c] (above) + new row[c − 1] (left)." },
        { v: "Only for square grids", m: "shape", note: "The shape of the grid never matters: it's right for every m and n." },
      ],
      long: true,
      why: "It matches the brute force on every grid up to 7 × 7 — paths(3, 7) = 28, the same as the full table. DP is the recurrence, not the 2-D array.",
    },
    {
      id: "base0",
      topic: "THE BASE CASE",
      q: "Coin change, fewest coins: dp[a] = 1 + min(dp[a − c]) over the coins c ≤ a. What must dp[0] be?",
      answer: "0",
      options: [
        { v: "0" },
        { v: "1", m: "base", note: "1 is the COUNTING base. Here it adds a phantom coin: with coins 1 and 3, dp[3] comes out 2 instead of 1." },
        { v: "∞", m: "base", note: "Then nothing can be built from it: every cell stays ∞." },
        { v: "It doesn't need one", m: "base", note: "dp[c] reads dp[0] for every coin c, so dp[0] has to be set." },
      ],
      why: "Amount 0 takes no coins. Then dp[c] = 1 for every coin c, and everything else builds from there.",
    },
    {
      id: "suffix",
      topic: "NOT ALWAYS TOP-LEFT FIRST",
      q: "This LCS works on SUFFIXES. Row m and column n are 0 (an empty suffix). In which order can you fill the rest?",
      code: [
        "# dp[i][j] = LCS of the suffixes a[i:] and b[j:]",
        "if a[i] == b[j]:",
        "    dp[i][j] = 1 + dp[i + 1][j + 1]",
        "else:",
        "    dp[i][j] = max(dp[i + 1][j], dp[i][j + 1])",
      ].join("\n"),
      answer: "Rows from the bottom up, each right → left",
      options: [
        { v: "Rows from the bottom up, each right → left" },
        { v: "Rows from the top down, each left → right — the usual", m: "order", note: "dp[0][0] would read dp[1][1] before it exists. This transition looks DOWN and RIGHT." },
        { v: "Any order — every cell gets filled eventually", m: "order", note: "A cell can only be computed after every cell it reads." },
        { v: "Column by column, from the left", m: "order", note: "Column 0 reads column 1, which isn't filled yet." },
      ],
      long: true,
      why: "Each cell reads the cell below, the cell to the right and the one diagonally below-right, so those go first: start at the bottom-right corner. 2-D tables don't have to fill top-left to bottom-right.",
    },
    {
      id: "meet",
      topic: "SOMETIMES GREEDY IS ENOUGH",
      q: "Attend as many meetings as possible, none overlapping. Rule: sort by END time; take each meeting that starts once the last one you took has ended. Is that always optimal?",
      answer: "Yes — an exchange argument proves it, so no DP is needed",
      options: [
        { v: "Yes — an exchange argument proves it, so no DP is needed" },
        { v: "No — only a DP over the meetings can guarantee the maximum", m: "alldp", note: "A proven greedy is just as exact as a DP, and it needs no table." },
        { v: "No — sort by START time instead", m: "greedy", note: "A long early meeting blocks short ones: (0, 10), (1, 2), (3, 4) gives 1 meeting instead of 2." },
        { v: "No — take the SHORTEST meetings first", m: "greedy", note: "(0, 5), (4, 7), (6, 11): the short middle one blocks both others — 1 meeting instead of 2." },
      ],
      long: true,
      why: "The meeting that ends first leaves the most room; swap it into any best plan and the plan stays best (the exchange argument). The brute force agrees on every set of up to 5 meetings with times 0–6.",
    },
    {
      id: "cache",
      topic: "TOP-DOWN IS REAL DP",
      q: "No table and no loop. Is this dynamic programming?",
      code: ["from functools import cache", "", "@cache", "def ways(i):              # stairs: 1 or 2 steps", "    if i <= 1:", "        return 1", "    return ways(i - 1) + ways(i - 2)"].join("\n"),
      answer: "Yes — top-down DP: each state ways(i) is solved once, then reused",
      options: [
        { v: "Yes — top-down DP: each state ways(i) is solved once, then reused" },
        { v: "No — DP means filling a table with loops", m: "shape", note: "Bottom-up loops are one way to run a DP; @cache runs the same recurrence top-down." },
        { v: "No — recursion and DP are opposites", m: "shape", note: "Many DPs start life as a recursion. The cache is what turns it into DP." },
        { v: "Only if the cache is a 2-D table", m: "shape", note: "The cache is a dictionary keyed by the state, i. Its shape doesn't matter." },
      ],
      long: true,
      why: "ways(30) runs its body 31 times — once per state 0..30 — and returns 1,346,269, the same as the bottom-up table. Without @cache it would make 2,692,537 calls.",
    },
    {
      id: "combos",
      topic: "LOOP ORDER CHANGES WHAT'S COUNTED",
      q: "Both start from dp = [1, 0, 0, …] (one way to make 0). Coins [1, 2], amount 4. Which one counts COMBINATIONS — where 1 + 1 + 2 and 2 + 1 + 1 are the same way?",
      code: [
        "# A: coins in the OUTER loop",
        "for c in coins:",
        "    for a in range(c, amount + 1):",
        "        dp[a] += dp[a - c]",
        "",
        "# B: amounts in the OUTER loop",
        "for a in range(1, amount + 1):",
        "    for c in coins:",
        "        if c <= a:",
        "            dp[a] += dp[a - c]",
      ].join("\n"),
      answer: "A",
      options: [
        { v: "A" },
        { v: "B", m: "order", note: "B counts ORDERINGS: it returns 5 (1+1+1+1, 1+1+2, 1+2+1, 2+1+1, 2+2)." },
        { v: "Both — the loops just swap", m: "order", note: "A returns 3 and B returns 5: the nesting decides what gets counted." },
        { v: "Neither", note: "A is right: 3 combinations." },
      ],
      why: "With coins outside, every 1 is placed before any 2 joins, so each combination is built in one fixed order: 3 ways ({1,1,1,1}, {1,1,2}, {2,2}). With amounts outside, any coin can come last at every step, so orderings count separately: 5.",
    },
    {
      id: "key",
      topic: "THE MEMO KEY",
      q: "A 0/1 knapsack with a memo. What does best(0, 1) return? (Capacity 1, so only one item fits.)",
      code: [
        "items = [(1, 1), (1, 2)]    # (weight, value)",
        "memo = {}",
        "",
        "def best(i, cap):           # best value from items i.. within cap",
        "    if i == len(items):",
        "        return 0",
        "    if i in memo:           # the key is i alone",
        "        return memo[i]",
        "    w, v = items[i]",
        "    skip = best(i + 1, cap)",
        "    take = v + best(i + 1, cap - w) if w <= cap else 0",
        "    memo[i] = max(skip, take)",
        "    return memo[i]",
      ].join("\n"),
      answer: "3",
      options: [
        { v: "3" },
        { v: "2", m: "state", note: "2 is the RIGHT answer — but the memo hands best(1, 0) the value stored by best(1, 1)." },
        { v: "1", note: "best(0, 1) can at least take the value-2 item." },
        { v: "KeyError", note: "memo[i] is only read after `i in memo` is True." },
      ],
      why: "best(1, 1) runs first and stores memo[1] = 2. Then best(1, 0), with no room left, finds memo[1] and also returns 2 — so best(0, 1) = 1 + 2 = 3: both items in a bag that holds one. The key must include every parameter that changes the answer: (i, cap).",
    },
    {
      id: "merge",
      topic: "OVERLAP, NOT JUST SMALLER",
      q: "nums holds 8 numbers. sort(0, 8) makes 15 calls in all. How many of them does @cache answer from memory?",
      code: [
        "from functools import cache",
        "",
        "@cache",
        "def sort(lo, hi):             # a sorted copy of nums[lo:hi]",
        "    if hi - lo <= 1:",
        "        return nums[lo:hi]",
        "    mid = (lo + hi) // 2",
        "    return merge(sort(lo, mid), sort(mid, hi))",
      ].join("\n"),
      answer: "0 — no (lo, hi) pair ever comes up twice",
      options: [
        { v: "0 — no (lo, hi) pair ever comes up twice" },
        { v: "About half — it's recursion on smaller pieces", m: "shape", note: "A cache only pays when the SAME call repeats. Merge sort's halves never overlap." },
        { v: "14 — every call after the first", m: "shape", note: "All 15 calls are different ranges, so there's nothing to reuse." },
        { v: "It depends on the numbers", note: "The calls depend only on lo and hi, never on the values." },
      ],
      long: true,
      why: "The 15 calls are 15 different ranges. DP needs OVERLAPPING subproblems — naive fib(5) asks for fib(3) twice — not just smaller ones. Merge sort is divide and conquer: no repeats, so a cache saves nothing.",
    },
    {
      id: "knap",
      topic: "ONE COPY OR MANY",
      q: "One item: weight 2, value 3. Capacity W = 4. What does dp[4] end up as?",
      code: [
        "W = 4",
        "items = [(2, 3)]                 # (weight, value)",
        "dp = [0] * (W + 1)               # dp[w] = best value within w",
        "for wt, val in items:",
        "    for w in range(wt, W + 1):   # w goes UP",
        "        dp[w] = max(dp[w], val + dp[w - wt])",
      ].join("\n"),
      answer: "6",
      options: [
        { v: "6" },
        { v: "3", m: "order", note: "3 is what a one-copy (0/1) knapsack should give. This loop gives 6." },
        { v: "0", note: "The item fits, so dp[4] is at least 3." },
        { v: "9", note: "Only two copies of weight 2 fit in 4." },
      ],
      why: "w goes UP, so dp[4] reads dp[2] after this same item already set it to 3: the item is packed twice (3 + 3 = 6). Run w DOWN, from W to wt, and each item is used at most once.",
    },
    {
      id: "tsp",
      topic: "A STATE TOO BIG",
      q: "The shortest round trip through 40 cities, each visited once. A DP state must remember (which cities are visited, the current city). How many states is that?",
      answer: "About 4.4 × 10¹³ (2⁴⁰ × 40) — far too many to fill",
      options: [
        { v: "About 4.4 × 10¹³ (2⁴⁰ × 40) — far too many to fill" },
        { v: "1,600 (40 × 40) — a 2-D table, quick to fill", m: "alldp", note: "(city, city) forgets WHICH cities are done — and the rest of the route depends on exactly that." },
        { v: "40 — one per city", m: "state", note: "The current city alone can't tell which cities are left." },
        { v: "None needed — nearest city first is optimal", m: "greedy", note: "Cities at −2, 0, 1 and 5 on one road, starting at 0: nearest-first drives 0 → 1 → −2 → 5 → 0 = 16, but 0 → 1 → 5 → −2 → 0 is 14." },
      ],
      long: true,
      why: "2⁴⁰ sets × 40 cities = 43,980,465,111,040 states. The DP is correct, but no efficient algorithm is known: not every min/max problem has a DP that fits.",
    },
  ];
  const DPP_N = DPPROBES.length;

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

    /* v2: BUILD (state → recurrence → table) or MISCONCEPTION PROBES; the misconception tally sits beside the tabs */
    SESSION.dp.v2 = SESSION.dp.v2 || {};
    SESSION.dp.mode = params.mode === "probes" ? "probes" : SESSION.dp.mode || "build";
    const modeBtn = (id, label, title) => h("button", { class: SESSION.dp.mode === id ? "on" : "", role: "tab", "aria-selected": SESSION.dp.mode === id ? "true" : "false", title, "data-mode": id, onclick: () => setMode(id, true) }, label);
    const modeSeg = h("div", { class: "seg xr-modeseg", role: "tablist", "aria-label": "DP Lab mode" }, modeBtn("build", "BUILD A RECIPE", "State → recurrence → table (B)"), modeBtn("probes", "MISCONCEPTION PROBES", `${DPP_N} quick questions on the classic DP mix-ups (P)`));
    const misBox = h("div", { class: "xr-misreads dp2-mis" });
    const probeBox = h("div", { class: "xr-drill dp2-probes hidden" });
    const stepper = h("div", { class: "dp2-steps", role: "tablist", "aria-label": "Recipe steps" });
    const statePanel = h("div", { class: "card card--flat dp2-panel dp2-panel--state hidden" });
    const recPanel = h("div", { class: "card card--flat dp2-panel dp2-panel--rec hidden" });
    const tablePanel = h("div", { class: "dp2-tablestep hidden" }, hud, board, h("div", { class: "dp-entry" }, target, input, enterBtn, infBtn, h("span", { class: "rg-grow" }), revealBtn, autoBtn), fb, doneBox);
    const inputCard = h("div", { class: "card card--flat hidden" }, h("div", { class: "label label--red" }, "INPUT"), fieldsBox, fieldErr, h("div", { class: "row dp-inbtns" }, randBtn, loadBtn));
    const recipeLbl = h("div", { class: "label label--amber" }, "YOUR RECIPE");
    const judgeCard = h("div", { class: "card card--flat dp2-judge hidden" });
    codeBox.classList.add("hidden");

    root.appendChild(labHeader("dp"));
    root.appendChild(
      h(
        "p",
        { class: "lead rg-lead" },
        isCoarse()
          ? "State first. Say what one cell means, build the recurrence from its pieces and let a brute force judge it on every small input, smallest first. Then fill the table by hand: tap a cell whose inputs are filled, type your prediction, tap ENTER."
          : "State first. Say what one cell means, build the recurrence from its pieces and let a brute force judge it on every small input, smallest first. Then fill the table by hand: pick a cell whose inputs are filled, type your prediction, press Enter.",
      ),
    );
    root.appendChild(h("div", { class: "xr-modebar" }, modeSeg, misBox));
    root.appendChild(probeBox);
    const dpGrid = h(
      "div",
      { class: "dp-grid" },
      h("div", { class: "dp-side" }, inputCard, h("div", { class: "card card--flat dp-recipecard" }, recipeLbl, recipeBox), judgeCard, codeBox),
      h("div", { class: "dp-main" }, titleBox, statePanel, recPanel, tablePanel),
    );
    const buildBox = root.appendChild(h("div", { class: "dp2-build" }, picker, stepper, dpGrid));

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
      fbMsg("info", "STEP 3 · TABLE", "Your recipe is proven; now run it by hand. Start with the BASE cells — " + (M.kind === "2d" ? "here the base row and column are pre-filled for you." : "they need no other cells."));
      select(firstReady(), true);
      renderHud();
      renderSteps();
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
                openProblem(P);
              },
              onmouseenter: () => sfx("hover"),
            },
            h("span", { class: "dp-pick-dim" }, P.dim),
            h("span", { class: "dp-pick-name" }, P.title),
            h("span", { class: "dp-pick-best" + (r && r.proven ? " mint" : "") }, (r && r.proven ? "✓ PROVEN" : "NOT PROVEN") + (r && r.clears ? ` · TABLE ×${r.clears}` : "")),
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
      if (curStep() !== "table") return; // steps 1–2 show YOUR recipe instead (renderMyRecipe)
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
            openProblem(nextP);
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
      const prev = Object.assign({}, RS("dp").probs[S.P.id]); // a snapshot: RSet below updates the live object (v2 creates it before the first clear)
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
      renderSteps();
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

    /* ================================================================ *
     * v2 · 01 STATE → 02 RECURRENCE (judged by a brute force) → 03 TABLE
     * ================================================================ */
    const V2 = () => DP2[S.P.id];
    const isProven = (pid) => !!(RS("dp").probs[pid] || {}).proven;
    const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const slotOpt = (V, slot, id) => V.slots[slot].find((o) => o.id === id);
    const optText = (o) => o.t || dpPretty(o.py);
    const recipeLine = (V, slot, o) => (slot === "trans" ? V.lhs + " " : slot === "answer" ? "answer = " : "") + optText(o);
    const pickKey = (st) => DP_SLOTS.map((sl) => st.pick[sl.id] || "").join("|");
    const recResult = h("div", { class: "dp2-res hidden", "aria-live": "polite" });
    /** this visit's progress on the current problem (kept in SESSION, so switching problems or labs keeps it) */
    function v2() {
      const pid = S.P.id;
      let st = SESSION.dp.v2[pid];
      if (!st) {
        const V = DP2[pid];
        st = SESSION.dp.v2[pid] = { step: null, shown: false, wrote: "", tried: [], stateDone: false, statePattern: false, stateOrder: U.shuffle(V.states.map((_, j) => j)), slotOrder: {}, pick: {}, active: "trans", tests: 0, passed: false, counted: {}, fails: {}, last: null, lastKey: "", lastPattern: false, lastXP: 0 };
        DP_SLOTS.forEach((sl) => (st.slotOrder[sl.id] = U.shuffle(V.slots[sl.id].map((_, j) => j))));
      }
      return st;
    }
    const curStep = () => (S ? v2().step || "state" : "state");
    function openProblem(P) {
      load(P, SESSION.dp.inputs[P.id] || clone(P.def));
      setStep(v2().step || "state");
    }
    function setStep(step, user) {
      const st = v2();
      const proven = isProven(S.P.id);
      if (step === "rec" && !st.stateDone && !proven) step = "state";
      if (step === "table" && !st.passed && !proven) step = st.stateDone ? "rec" : "state";
      st.step = step;
      if (step !== "table") stopAuto();
      statePanel.classList.toggle("hidden", step !== "state");
      recPanel.classList.toggle("hidden", step !== "rec");
      tablePanel.classList.toggle("hidden", step !== "table");
      inputCard.classList.toggle("hidden", step !== "table");
      codeBox.classList.toggle("hidden", step !== "table");
      judgeCard.classList.toggle("hidden", step !== "rec");
      dpGrid.classList.toggle("dp2-mainfirst", step !== "table"); // phones: the question before the side cards
      if (step === "table") {
        recipeLbl.textContent = "THE RECIPE";
        renderRecipe(S.hot || "state");
      } else renderMyRecipe();
      if (step === "state") renderState();
      else if (step === "rec") {
        renderRec();
        renderJudge();
      } else if (S.phase === "fill") select(S.sel || firstReady(), !user);
      renderSteps();
      if (user) sfx("select");
    }
    function renderSteps() {
      const st = v2();
      const proven = isProven(S.P.id);
      const cur = st.step || "state";
      const steps = [
        ["state", "01", "STATE", st.stateDone, true],
        ["rec", "02", "RECURRENCE", st.passed || proven, st.stateDone || proven],
        ["table", "03", "TABLE", S.phase === "done" && !S.autoUsed, st.passed || proven],
      ];
      stepper.replaceChildren(
        ...steps.map(([id, num, lbl, done, open]) =>
          h(
            "button",
            {
              class: "dp2-step" + (id === cur ? " on" : "") + (done ? " is-done" : "") + (open ? "" : " is-locked"),
              role: "tab",
              "aria-selected": id === cur ? "true" : "false",
              disabled: !open,
              title: open ? "" : id === "rec" ? "Lock in the state first" : "Prove the recurrence first",
              onclick: () => id !== cur && setStep(id, true),
            },
            h("span", { class: "dp2-stepn" }, done ? "✓" : num),
            h("span", { class: "dp2-stepl" }, lbl),
            open ? null : h("span", { class: "dp2-steplock" }, "LOCKED"),
          ),
        ),
      );
    }
    /** the side card in steps 1–2: the recipe as YOU have built it so far */
    function renderMyRecipe() {
      const V = V2();
      const st = v2();
      recipeLbl.textContent = st.passed || isProven(S.P.id) ? "YOUR RECIPE · PROVEN" : "YOUR RECIPE";
      const okState = V.states.find((x) => x.ok);
      const rows = [["state", "STATE", st.stateDone ? okState.t : null]].concat(DP_SLOTS.map((sl) => [sl.id, sl.label, st.pick[sl.id] ? recipeLine(V, sl.id, slotOpt(V, sl.id, st.pick[sl.id])) : null]));
      const hot = (st.step || "state") === "state" ? "state" : st.active;
      recipeBox.replaceChildren(
        ...rows.map(([id, lbl, txt], i) =>
          h(
            "div",
            { class: "dp-rstep" + (id === hot ? " is-hot" : "") + (txt ? "" : " is-empty"), "data-step": id },
            h("span", { class: "dp-rnum" }, String(i + 1)),
            h("div", null, h("div", { class: "dp-rlbl" }, lbl), h("div", { class: "dp-rtxt" + (id !== "state" && txt ? " dp2-mono" : "") }, txt || (id === "state" ? "? — step 1" : "? — step 2"))),
          ),
        ),
      );
    }

    /* ---------- 01 · STATE: say what one cell means; a wrong pick gets a tiny counterexample ---------- */
    function renderState() {
      const V = V2();
      const st = v2();
      const kids = [
        h("div", { class: "dp2-phead" }, h("span", { class: "label label--amber" }, "STEP 1 OF 3 · STATE"), isProven(S.P.id) && !st.stateDone ? h("button", { class: "rg-link dp2-skip", onclick: () => setStep("table", true) }, "PROVEN BEFORE · SKIP TO THE TABLE ›") : null),
        h("div", { class: "h3 dp2-ptitle" }, "WHAT DOES ONE CELL MEAN?"),
        h("p", { class: "dp2-plead" }, "Before any table, say in words what one cell holds. The transition, the base cases and the answer all follow from that one sentence."),
      ];
      if (!st.shown && !st.stateDone) {
        const inp = h("input", { class: "input dp2-write", placeholder: "in your own words…", autocomplete: "off", spellcheck: "false", "aria-label": "Your state, in your own words", value: st.wrote || "" });
        const go = () => {
          st.wrote = inp.value.trim();
          st.shown = true;
          sfx(st.wrote ? "lock" : "click");
          renderState();
          const b = statePanel.querySelector(".dp2-sopt");
          if (b && !isCoarse()) b.focus({ preventScroll: true });
        };
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            go();
          }
        });
        kids.push(
          h(
            "div",
            { class: "dp2-writebox" },
            h("div", { class: "label" }, "FIRST, IN YOUR OWN WORDS · OPTIONAL"),
            h("div", { class: "dp2-writerow" }, h("code", { class: "dp2-lhs" }, V.lhs), inp),
            h(
              "div",
              { class: "row dp2-writebtns" },
              h("button", { class: "btn btn--sm", onclick: go }, "COMPARE ↵"),
              h(
                "button",
                {
                  class: "btn btn--ghost btn--sm",
                  onclick: () => {
                    inp.value = "";
                    go();
                  },
                },
                "SKIP · SHOW THE OPTIONS",
              ),
            ),
          ),
        );
        statePanel.replaceChildren(...kids.filter(Boolean));
        if (!isCoarse()) setTimeout(() => !ctx.dead && inp.isConnected && inp.focus({ preventScroll: true }), 30);
        return;
      }
      const lastId = st.tried[st.tried.length - 1];
      kids.push(
        h("div", { class: "label dp2-soptlbl" }, st.stateDone ? "THE STATE" : "WHICH STATE WORKS? · 1–" + V.states.length),
        h(
          "div",
          { class: "dp2-sopts" },
          st.stateOrder.map((j, pos) => {
            const o = V.states[j];
            const was = st.tried.includes(o.id);
            const cls = "xr-dopt dp2-sopt" + (st.stateDone ? (o.ok ? " is-ok" : was ? " is-bad" : " is-off") : was ? " is-bad" : "");
            return h("button", { class: cls, disabled: st.stateDone || was, onclick: () => pickState(o.id) }, h("span", { class: "key" }, String(pos + 1)), h("span", { class: "xr-dov" }, o.t), was && !o.ok && o.m ? h("span", { class: "xr-otag" }, DPMIS[o.m].short) : null);
          }),
        ),
      );
      if (lastId) {
        const o = V.states.find((x) => x.id === lastId);
        kids.push(o.ok ? stateGood(o, st) : stateBad(V, o, st));
      }
      if (st.stateDone) kids.push(h("div", { class: "row dp2-next" }, h("button", { class: "btn", onclick: () => setStep("rec", true) }, "NEXT · BUILD THE RECURRENCE ↵")));
      statePanel.replaceChildren(...kids.filter(Boolean));
    }
    function stateGood(o, st) {
      const first = st.tried.length === 1;
      return h(
        "div",
        { class: "dp2-fb dp2-fb--good" },
        h("div", { class: "label label--mint" }, first ? "STATE LOCKED · FIRST TRY · +4 XP" : "STATE LOCKED"),
        h("div", { class: "dp2-why" }, o.why),
        st.wrote ? h("div", { class: "dp2-yours" }, h("span", { class: "label" }, "YOU WROTE"), h("q", null, st.wrote), h("span", { class: "muted" }, "Same meaning? Check what your words make the smallest cell, and where they put the answer.")) : null,
      );
    }
    function stateBad(V, o, st) {
      return h("div", { class: "dp2-fb dp2-fb--bad" }, h("div", { class: "label label--red" }, "NOT THAT ONE · TRY ANOTHER"), h("div", { class: "dp2-why" }, o.why), o.ce ? ceBox(V, o.ce) : null, dpMisNote(o.m, st.statePattern));
    }
    function ceBox(V, ce) {
      if (ce.kind === "pair") {
        const row = (a, vals) => h("div", { class: "dp2-cerow" }, h("code", { class: "dp2-cein" }, `A = "${a}"`), h("code", null, vals.map((v, i) => `dp[${i}] = ${v}`).join("  ·  ")));
        return h(
          "div",
          { class: "dp2-ce" },
          h("div", { class: "dp2-cehead" }, h("span", { class: "label label--amber" }, "COUNTEREXAMPLE"), h("code", null, `B = "${ce.B}"`)),
          row(ce.A1, ce.v1),
          row(ce.A2, ce.v2),
          h("div", { class: "dp2-cenote" }, `Same dp[1], same next letter (${ce.A1[1]}) — yet dp[2] is ${ce.v1[2]} for "${ce.A1}" and ${ce.v2[2]} for "${ce.A2}". No rule can fill the next cell from what one index remembers.`),
        );
      }
      return h(
        "div",
        { class: "dp2-ce" },
        h("div", { class: "dp2-cehead" }, h("span", { class: "label label--amber" }, "COUNTEREXAMPLE"), h("code", null, V.show(ce.I))),
        h("div", { class: "dp2-cerow is-bad" }, h("span", { class: "label label--red" }, "THIS STATE"), h("code", null, ce.saysTxt)),
        h("div", { class: "dp2-cerow is-ok" }, h("span", { class: "label label--mint" }, "THE QUESTION"), h("code", null, ce.truthTxt)),
      );
    }
    function pickState(id) {
      const V = V2();
      const st = v2();
      if (st.stateDone || st.tried.includes(id)) return;
      const o = V.states.find((x) => x.id === id);
      if (!o) return;
      st.shown = true;
      st.tried.push(id);
      const first = st.tried.length === 1;
      if (first)
        RSet("dp", (d) => {
          d.stateTotal = (d.stateTotal || 0) + 1;
          if (o.ok) d.stateOk = (d.stateOk || 0) + 1;
        });
      if (o.ok) {
        st.stateDone = true;
        noteDpMis(null, true);
        sfx("correct");
      } else {
        st.statePattern = noteDpMis(o.m || null, false).pattern;
        sfx("wrong");
      }
      renderState();
      renderMyRecipe();
      renderSteps();
      const fbEl = statePanel.querySelector(".dp2-fb");
      if (fbEl) {
        restartAnim(fbEl, o.ok ? "is-good" : "is-shake");
        if (o.ok && first) gainXP(4, "range: dp state", fbEl);
        setTimeout(() => !ctx.dead && fbEl.isConnected && fbEl.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60);
      }
      const nx = statePanel.querySelector(".dp2-next .btn");
      if (nx && !isCoarse()) setTimeout(() => !ctx.dead && nx.isConnected && nx.focus({ preventScroll: true }), 40);
    }

    /* ---------- 02 · RECURRENCE: one piece per row, then the brute force judges it on every small input ---------- */
    function renderRec() {
      const V = V2();
      const st = v2();
      const okState = V.states.find((x) => x.ok);
      const all = DP_SLOTS.every((sl) => st.pick[sl.id]);
      const rows = DP_SLOTS.map((sl) => {
        const active = st.active === sl.id;
        return h(
          "div",
          { class: "dp2-slot" + (active ? " is-active" : "") + (st.pick[sl.id] ? " is-set" : ""), "data-slot": sl.id },
          h("button", { class: "dp2-slothead", onclick: () => setActive(sl.id), title: "Keys 1–4 pick in this row" }, h("span", { class: "dp2-slotl" }, sl.label), h("span", { class: "dp2-slots" }, sl.sub)),
          h(
            "div",
            { class: "dp2-chips" },
            sl.id === "trans" ? h("code", { class: "dp2-lhs" }, V.lhs) : null,
            st.slotOrder[sl.id].map((j, pos) => {
              const o = V.slots[sl.id][j];
              const on = st.pick[sl.id] === o.id;
              return h(
                "button",
                { class: "dp2-chip" + (on ? " on" : "") + (sl.id === "order" || (o.t && sl.id !== "trans") ? " is-prose" : ""), "aria-pressed": on ? "true" : "false", onclick: () => pickSlot(sl.id, o.id) },
                active ? h("span", { class: "key" }, String(pos + 1)) : null,
                h("span", { class: "dp2-chipt" }, optText(o)),
              );
            }),
          ),
        );
      });
      const suite = dpSuite(S.P.id);
      recPanel.replaceChildren(
        h("div", { class: "dp2-phead" }, h("span", { class: "label label--amber" }, "STEP 2 OF 3 · RECURRENCE")),
        h("div", { class: "h3 dp2-ptitle" }, "BUILD IT — THEN LET A BRUTE FORCE JUDGE IT"),
        h("p", { class: "dp2-plead" }, "Pick one piece per row (keys 1–4 pick in the highlighted row). TEST runs your recipe on every small input, smallest first, and compares its answer with a brute force that tries every possibility."),
        h("div", { class: "dp2-stateline" }, h("span", { class: "label label--mint" }, "STATE ✓"), h("span", null, okState.t)),
        h("div", { class: "dp2-slotsbox" }, rows),
        h("div", { class: "dp2-run" }, h("button", { class: "btn dp2-test", disabled: !all, onclick: () => runTest(), title: "Test against the brute force (Enter)" }, "TEST AGAINST THE BRUTE FORCE ▶"), h("span", { class: "dp2-runnote" }, all ? `${fmt(suite.ins.length)} inputs · ${V.domain}` : "pick one piece in every row first")),
        recResult,
      );
      showResult(false);
    }
    function renderJudge() {
      const V = V2();
      const suite = dpSuite(S.P.id);
      judgeCard.replaceChildren(
        h("div", { class: "label label--cyan" }, "THE JUDGE · A BRUTE FORCE"),
        h("p", { class: "dp2-judgep" }, `It tries every possibility, so it's slow but obviously right. TEST runs your recipe on all ${fmt(suite.ins.length)} inputs (${V.domain}) and stops at the first one where the answers differ — the smallest.`),
        h("details", { class: "dp2-judgecode" }, h("summary", null, h("span", { class: "label" }, "THE BRUTE FORCE · PYTHON")), OPT.ui.code(V.bruteCode)),
      );
    }
    function pickSlot(slot, id) {
      const st = v2();
      if (S.testing) return;
      st.pick[slot] = id;
      const nx = DP_SLOTS.find((sl) => !st.pick[sl.id]);
      st.active = nx ? nx.id : slot;
      sfx("select");
      renderRec();
      renderMyRecipe();
    }
    function setActive(slot) {
      const st = v2();
      if (st.active === slot) return;
      st.active = slot;
      sfx("tick");
      renderRec();
      renderMyRecipe();
    }
    function runTest() {
      const V = V2();
      const st = v2();
      if (S.testing || !DP_SLOTS.every((sl) => st.pick[sl.id])) return;
      const pick = {};
      DP_SLOTS.forEach((sl) => (pick[sl.id] = slotOpt(V, sl.id, st.pick[sl.id])));
      const res = dpTest(S.P.id, pick);
      const pid = S.P.id;
      st.tests++;
      st.last = res;
      st.lastKey = pickKey(st);
      st.lastXP = 0;
      st.lastPattern = false;
      RSet("dp", (d) => {
        d.tests = (d.tests || 0) + 1;
        const r = (d.probs[pid] = d.probs[pid] || { clears: 0 });
        r.tests = (r.tests || 0) + 1;
      });
      if (res.ok) {
        const firstProof = !isProven(pid);
        const firstPass = !st.passed;
        st.passed = true;
        if (firstProof) {
          RSet("dp", (d) => (d.probs[pid].proven = Date.now()));
          st.lastXP = 15;
        }
        noteDpMis(null, true);
        if (firstPass) OPT.player.log("range");
      } else {
        const o = pick[res.blame];
        const k = res.blame + ":" + o.id;
        st.fails[k] = (st.fails[k] || 0) + 1;
        if (o.m && !st.counted[k]) {
          st.counted[k] = true; // each wrong piece counts once per visit, not once per re-test
          st.lastPattern = noteDpMis(o.m, false).pattern;
        }
        st.active = res.blame;
      }
      // a short count-up: the judge working through the inputs, smallest first
      const S0 = S;
      S.testing = true;
      const upto = res.ok ? res.total : res.k + 1;
      const frames = 7;
      let f = 0;
      sfx("lock");
      Array.from(recPanel.querySelectorAll(".dp2-chip, .dp2-test")).forEach((b) => (b.disabled = true));
      const tick = () => {
        if (S !== S0) return;
        f++;
        const n = Math.max(1, Math.round((upto * f) / frames));
        recResult.className = "dp2-res is-running";
        recResult.replaceChildren(h("div", { class: "dp2-verdict" }, `JUDGING · INPUT ${fmt(n)} OF ${fmt(res.total)}`), bar(n / res.total, "var(--cyan)", "bar--thin"));
        if (f < frames) ctx.timeout(tick, 55);
        else {
          S.testing = false;
          renderRec();
          renderMyRecipe();
          renderSteps();
          renderPicker();
          showResult(true);
        }
      };
      tick();
    }
    /** paint the last test result (fresh = it just finished: sound, motion, XP) */
    function showResult(fresh) {
      const V = V2();
      const st = v2();
      const res = st.last;
      if (!res) {
        recResult.className = "dp2-res hidden";
        recResult.replaceChildren();
        return;
      }
      const stale = st.lastKey !== pickKey(st);
      recResult.className = "dp2-res " + (res.ok ? "is-good" : "is-bad") + (stale ? " is-stale" : "");
      // replaceChildren would print a null as the text "null" (h() skips them): filter first
      recResult.replaceChildren(...(res.ok ? passView(V, res, st) : failView(V, res, st)).concat([stale ? h("div", { class: "dp2-stale" }, "You've changed the recipe since this test — TEST it again.") : null]).filter(Boolean));
      if (!fresh) return;
      restartAnim(recResult, "is-in");
      if (res.ok) {
        sfx("match");
        if (st.lastXP) {
          gainXP(st.lastXP, "range: dp recurrence proven", recResult.querySelector(".dp2-verdict") || recResult);
          award("range_dp_recipe", "PROVEN", "Built a DP recurrence that matched a brute force on every small input.");
          if (DP.every((p) => isProven(p.id))) award("range_dp_recipes", "RECIPE BOOK", "Proved all five DP recurrences against a brute force.");
        }
        burstAt(recResult, ["#3ef0b8", "#4fd1ff"]);
      } else sfx("wrong");
      setTimeout(() => !ctx.dead && recResult.isConnected && recResult.scrollIntoView({ block: "nearest", behavior: "smooth" }), 40);
      const nx = recResult.querySelector(".dp2-next .btn");
      if (nx && !isCoarse()) setTimeout(() => !ctx.dead && nx.isConnected && nx.focus({ preventScroll: true }), 60);
    }
    function passView(V, res, st) {
      return [
        h("div", { class: "dp2-verdict dp2-verdict--good" }, `✓ MATCHES THE BRUTE FORCE ON ALL ${fmt(res.total)} INPUTS`),
        h("p", { class: "dp2-resp" }, `${cap1(V.domain)} — every one, smallest first. A recipe that survives every small case is one you can trust: you know what a cell means, how it's built, where it starts and where the answer is.`),
        h("div", { class: "row dp2-next" }, h("button", { class: "btn btn--mint", onclick: () => setStep("table", true) }, "FILL THE TABLE ↵"), st.lastXP ? h("span", { class: "chip chip--mint" }, `PROVEN · +${st.lastXP} XP`) : null),
      ];
    }
    function failView(V, res, st) {
      const nm = (cell) => dpCellName(V, cell);
      const out = res.out;
      const e = out.err;
      const span = V.one ? `dp[0..${out.C - 1}]` : `${out.R} × ${out.C}, dp[0..${out.R - 1}][0..${out.C - 1}]`;
      let head;
      let detail;
      if (e && e.slot === "base" && e.kind === "outside") {
        head = `CRASH · THE BASE WRITES ${nm(e.read)}`;
        detail = `For ${V.show(res.I)} the table is only ${span}. A base case has to fit the smallest input.`;
      } else if (e && e.slot === "base") {
        head = `${nm(e.cell)} READS ${nm(e.read)}, WHICH NOTHING FILLS`;
        detail = "No base case sets that cell, and the fill never reaches it.";
      } else if (e && e.slot === "order") {
        head = `${nm(e.cell)} READS ${nm(e.read)} BEFORE IT'S FILLED`;
        detail = "With this ORDER, the cell it needs comes later. Every cell has to come after the cells it reads.";
      } else if (e && e.slot === "trans") {
        head = `CRASH · ${nm(e.cell)} READS ${nm(e.read)}`;
        detail = `That cell is outside the table (${span}).` + (V.one && e.read[1] < 0 ? " In Python a negative index silently reads from the END of the list, so this bug would give a wrong answer instead of a crash." : "");
      } else if (e) {
        head = e.kind === "outside" ? `CRASH · THE ANSWER READS ${nm(e.read)}` : `THE ANSWER READS ${nm(e.read)}, WHICH IS STILL EMPTY`;
        detail = e.kind === "outside" ? `That cell is outside the table (${span}).` : "Nothing ever fills that cell.";
      } else {
        head = `BRUTE FORCE: ${V.unit(res.want)} · YOUR RECIPE: ${V.unit(out.v)}`;
        const d = res.diag;
        const reads = out.ans || [];
        detail = d
          ? d.base
            ? `The first wrong cell is ${nm(d.cell)}, a BASE cell: by your state it should be ${fmtV(d.truth)}, not ${fmtV(d.yours)}.`
            : `The first wrong cell is ${nm(d.cell)}. Every cell it reads is right, yet the TRANSITION makes it ${fmtV(d.yours)} instead of ${fmtV(d.truth)}.`
          : `Every cell matches what your state means — the ANSWER reads ${reads.length > 3 ? reads.slice(0, 2).map(nm).join(" + ") + " + …" : reads.map(nm).join(" + ")}.`;
      }
      const blameTxt = { base: "THE BASE", trans: "THE TRANSITION", order: "THE ORDER", answer: "THE ANSWER" }[res.blame];
      const o = slotOpt(V, res.blame, st.lastKey.split("|")[DP_SLOTS.findIndex((sl) => sl.id === res.blame)]);
      const k = res.blame + ":" + (o ? o.id : "");
      return [
        h("div", { class: "dp2-verdict dp2-verdict--bad" }, `✗ FIRST MISMATCH · INPUT ${fmt(res.k + 1)} OF ${fmt(res.total)}`),
        h("div", { class: "dp2-input" }, h("span", { class: "label" }, "SMALLEST FAILING INPUT"), h("code", null, V.show(res.I))),
        h("div", { class: "dp2-head" }, head),
        miniTables(V, res),
        h("div", { class: "dp2-blame" }, h("span", { class: "label label--amber" }, "LOOK AT · " + blameTxt), h("span", null, detail)),
        o && (st.fails[k] || 0) >= 2 ? h("div", { class: "dp2-hint" }, h("span", { class: "label label--cyan" }, "HINT · 2ND MISS ON THIS PIECE"), h("span", null, o.why)) : null,
        o && o.m ? dpMisNote(o.m, st.lastPattern) : null,
      ];
    }
    /** your cells next to what each cell MEANS (brute force, cell by cell), on the failing input */
    function miniTables(V, res) {
      const out = res.out;
      const T = V.truth(res.I);
      const kk = (cell) => (cell ? cell[0] + ":" + cell[1] : "");
      const bad = res.diag ? kk(res.diag.cell) : "";
      const hot = out.err && out.err.cell ? kk(out.err.cell) : "";
      const read = out.err && out.err.read ? kk(out.err.read) : "";
      const ans = !out.err && !res.diag && out.ans ? new Set(out.ans.map(kk)) : new Set();
      const td = (r, c, val, mine) => {
        const k = r + ":" + c;
        let cls = "";
        if (k === bad) cls = mine ? " is-bad" : " is-want";
        else if (mine && k === hot) cls = " is-hot";
        else if (mine && k === read) cls = " is-read";
        else if (mine && ans.has(k)) cls = " is-read";
        if (mine && val === undefined) cls += " is-empty";
        return h("td", { class: cls.trim() || null }, val === undefined ? "·" : fmtV(val));
      };
      if (V.one) {
        const C = out.C;
        return h(
          "div",
          { class: "dp2-minis" },
          h(
            "div",
            { class: "dp2-miniscroll" },
            h(
              "table",
              { class: "dp2-mini" },
              h("tr", null, h("th", { class: "dp2-mrow" }, V.idx[0]), iota(0, C).map((i) => h("th", null, String(i)))),
              h("tr", null, h("th", { class: "dp2-mrow" }, "YOURS"), iota(0, C).map((i) => td(0, i, out.grid[0][i], true))),
              h("tr", null, h("th", { class: "dp2-mrow" }, "MEANS"), iota(0, C).map((i) => td(0, i, T[0][i], false))),
            ),
          ),
        );
      }
      const lcs = S.P.id === "lcs";
      const rh = (r) => (lcs ? (r === 0 ? "∅" : res.I.A[r - 1]) : String(r));
      const ch = (c) => (lcs ? (c === 0 ? "∅" : res.I.B[c - 1]) : String(c));
      const grid = (lbl, vals, mine) =>
        h(
          "div",
          { class: "dp2-mgrid" },
          h("div", { class: "label" + (mine ? "" : " label--mint") }, lbl),
          h(
            "div",
            { class: "dp2-miniscroll" },
            h(
              "table",
              { class: "dp2-mini dp2-mini--2d" },
              h("tr", null, h("th", { class: "dp2-mrow" }, lcs ? "A\\B" : "r\\c"), iota(0, out.C).map((c) => h("th", null, ch(c)))),
              iota(0, out.R).map((r) => h("tr", null, h("th", { class: "dp2-mrow" }, rh(r)), iota(0, out.C).map((c) => td(r, c, vals[r][c], mine)))),
            ),
          ),
        );
      return h("div", { class: "dp2-minis dp2-minis--2d" }, grid("YOUR CELLS", out.grid, true), grid("WHAT EACH CELL MEANS", T, false));
    }

    /* ---------- misconceptions: the tally (state.range.dp.mis + recent), the note, the modals ---------- */
    function noteDpMis(m, ok) {
      RSet("dp", (d) => {
        d.recent = (Array.isArray(d.recent) ? d.recent : []).concat([ok ? "ok" : m || "x"]).slice(-8);
        d.mis = d.mis || {};
        if (!ok && m) d.mis[m] = (d.mis[m] || 0) + 1;
      });
      // a pattern = the same misconception behind 2 of your last 5 answers
      const pattern = !ok && !!m && RS("dp").recent.slice(-5).filter((v) => v === m).length >= 2;
      renderDpMis(!ok && m ? m : null);
      return { pattern };
    }
    function dpMisNote(m, pattern) {
      const M = m && DPMIS[m];
      if (!M) return null;
      return h(
        "div",
        { class: "xr-mnote" + (pattern ? " is-pattern" : "") },
        h("div", { class: "label " + (pattern ? "label--amber" : "label--cyan") }, (pattern ? "PATTERN · " : "THAT PICK · ") + M.name),
        h("div", { class: "xr-msay" }, pattern ? M.say : M.what),
        pattern ? h("div", { class: "xr-mfix" }, M.fix) : null,
      );
    }
    function renderDpMis(flash) {
      const ms = RS("dp").mis || {};
      const ids = DPMIS_IDS.filter((id) => ms[id] > 0).sort((a, b) => ms[b] - ms[a]);
      const kids = [h("span", { class: "label xr-mrlbl" }, "MISCONCEPTIONS")];
      if (!ids.length) kids.push(h("span", { class: "xr-mrnone" }, "NONE YET · each wrong pick is matched to a known DP misconception"));
      ids.forEach((id, i) => {
        const b = h("button", { class: "xr-mr has" + (i === 0 && ms[id] >= 2 ? " is-top" : ""), title: DPMIS[id].name + ": what it is, and the fix", onclick: () => showDpMis(id) }, h("span", null, DPMIS[id].short), h("b", null, String(ms[id])));
        if (id === flash) restartAnim(b, "is-flash");
        kids.push(b);
      });
      kids.push(h("button", { class: "xr-mr dp2-misall", title: "What each misconception is", onclick: () => showDpMisAll() }, h("span", null, `ALL ${DPMIS_IDS.length}`), h("b", null, "?")));
      misBox.replaceChildren(...kids);
    }
    function showDpMis(id) {
      const M = DPMIS[id];
      const c = (RS("dp").mis || {})[id] || 0;
      sfx("click");
      OPT.ui.modal({
        kicker: `DP MISCONCEPTION · ${c} PICK${c === 1 ? "" : "S"} SO FAR`,
        title: M.name,
        body: h("div", { class: "stack xr-mmodal" }, h("p", { class: "muted", style: { margin: 0 } }, M.what), h("div", { class: "feedback feedback--info" }, M.say), h("p", { style: { margin: 0 } }, h("b", null, "THE FIX · "), M.fix)),
        actions: [{ label: "GOT IT" }],
      });
    }
    function showDpMisAll() {
      const ms = RS("dp").mis || {};
      sfx("click");
      let list = null; // closed before a detail opens, so modals never stack
      list = OPT.ui.modal({
        kicker: "DP LAB · RESEARCH A §F6",
        title: "THE DP MISCONCEPTIONS",
        wide: true,
        body: h(
          "div",
          { class: "stack dp2-misall-list" },
          h("p", { class: "muted", style: { margin: 0 } }, "Every wrong state, recipe piece and probe option in this lab is matched to one of these — the mix-ups that think-aloud studies and a 2025 DP concept inventory found again and again."),
          DPMIS_IDS.map((id) =>
            h(
              "button",
              {
                class: "dp2-misrow",
                onclick: () => {
                  if (list) list.close();
                  showDpMis(id);
                },
              },
              h("span", { class: "dp2-misname" }, h("b", null, DPMIS[id].name), h("span", { class: "chip" + (ms[id] ? " chip--amber" : "") }, `×${ms[id] || 0}`)),
              h("span", { class: "dp2-miswhat" }, DPMIS[id].what),
            ),
          ),
        ),
        actions: [{ label: "GOT IT" }],
      });
    }

    /* ---------- sub-modes: BUILD · MISCONCEPTION PROBES ---------- */
    function setMode(id, user) {
      if (user && SESSION.dp.mode === id) return;
      SESSION.dp.mode = id;
      if (user) sfx("select");
      Array.from(modeSeg.children).forEach((b) => {
        const on = b.getAttribute("data-mode") === id;
        b.classList.toggle("on", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      buildBox.classList.toggle("hidden", id !== "build");
      probeBox.classList.toggle("hidden", id !== "probes");
      if (id === "probes") {
        stopAuto();
        renderProbes();
      }
    }

    /* ---------- MISCONCEPTION PROBES: one question at a time; wrong options carry a misconception tag ---------- */
    function probeStart() {
      const order = DPPROBES.map((p) => U.shuffle(p.options.map((_, j) => j)));
      SESSION.dp.probeRun = { k: 0, picks: [], order, score: 0, xp: 0, done: false, pattern: false };
      sfx("select");
      renderProbes();
      probeBox.scrollIntoView({ block: "nearest" });
    }
    function renderProbes() {
      const R = SESSION.dp.probeRun;
      if (!R) probeIntro();
      else if (R.done) probeResults();
      else probeView();
    }
    function probeIntro() {
      const best = (RS("dp").probe || {}).best || 0;
      probeBox.replaceChildren(
        h(
          "div",
          { class: "card card--flat xr-dhero" },
          h("div", { class: "label label--amber" }, `MICRO-EXERCISE · ${DPP_N} PROBES · ABOUT 4 MIN`),
          h("div", { class: "h2" }, "MISCONCEPTION PROBES"),
          h("p", { class: "xr-dlead" }, "Twelve quick questions, each aimed at a DP mix-up that a 2025 concept inventory found in many students: DP only for min/max, always 2-D, always filled top-left first, greedy that looks like DP, a memo key missing a parameter, a state too big to fill. Every answer here came from running the code."),
          h("div", { class: "dp2-ptopics" }, DPPROBES.map((p, i) => h("div", { class: "xr-dround" }, h("span", { class: "xr-dnum" }, String(i + 1).padStart(2, "0")), h("div", { class: "xr-dround-t" }, h("b", null, p.topic))))),
          h("div", { class: "row xr-dcta" }, h("button", { class: "btn btn--amber", onclick: () => probeStart() }, "START PROBES ↵"), best ? h("span", { class: "chip chip--cyan" }, `BEST ${best}/${DPP_N}`) : null),
        ),
      );
    }
    function probePips() {
      const R = SESSION.dp.probeRun;
      return h(
        "div",
        { class: "xr-dpips", "aria-hidden": "true" },
        DPPROBES.map((p, k) => {
          const j = R.picks[k];
          return h("i", { class: "xr-dpip" + (j === undefined ? (k === R.k ? " is-cur" : "") : p.options[j].v === p.answer ? " is-ok" : " is-bad") });
        }),
      );
    }
    function probeView() {
      const R = SESSION.dp.probeRun;
      const p = DPPROBES[R.k];
      const pick = R.picks[R.k];
      const answered = pick !== undefined;
      const ok = answered && p.options[pick].v === p.answer;
      const last = R.k + 1 === DPP_N;
      const opts = h(
        "div",
        { class: "xr-dopts dp2-popts" + (p.long ? " xr-dopts--long" : "") },
        R.order[R.k].map((j, pos) => {
          const o = p.options[j];
          const isAns = o.v === p.answer;
          const cls = !answered ? "" : isAns ? " is-ok" : j === pick ? " is-bad" : " is-off";
          return h("button", { class: "xr-dopt" + cls, disabled: answered, onclick: () => probePick(j) }, h("span", { class: "key" }, String(pos + 1)), h("span", { class: "xr-dov", html: OPT.ui.inlineCode(o.v) }), answered && j === pick && !isAns && o.m ? h("span", { class: "xr-otag" }, DPMIS[o.m].short) : null);
        }),
      );
      let fbEl = null;
      if (answered) {
        const o = p.options[pick];
        fbEl = h(
          "div",
          { class: "xr-dfb" },
          h("div", { class: "label " + (ok ? "label--mint" : "label--red") }, ok ? "CORRECT · +3 XP" : "NOT QUITE · the mint option is right"),
          !ok && o.note ? h("div", { class: "dp2-pnote", html: OPT.ui.inlineCode(o.note) }) : null,
          h("div", { class: "xr-dwhy", html: OPT.ui.inlineCode(p.why) }),
          !ok && o.m ? dpMisNote(o.m, R.pattern) : null,
          h("div", { class: "row xr-dnext" }, h("button", { class: "btn", onclick: () => probeNext() }, last ? "SEE RESULTS ↵" : "NEXT PROBE ↵")),
        );
      }
      probeBox.replaceChildren(
        h(
          "div",
          { class: "xr-dbar" },
          h("span", { class: "label label--amber" }, `MISCONCEPTION PROBES · ${R.k + 1}/${DPP_N}`),
          probePips(),
          h("span", { class: "xr-dscore" }, h("b", null, String(R.score)), `/${DPP_N}`),
          h("button", { class: "btn btn--ghost btn--sm", onclick: () => setMode("build", true), title: "Back to the recipe builder (B)" }, "← BUILD"),
        ),
        h(
          "div",
          { class: "card card--flat dp2-pcard" + (p.code ? " has-code" : "") },
          p.code ? h("div", { class: "dp2-pcode" }, OPT.ui.code(p.code)) : null,
          h("div", { class: "dp2-pq" }, h("div", { class: "label label--amber" }, `PROBE ${R.k + 1} · ${p.topic}`), h("div", { class: "dp2-pqt", html: OPT.ui.inlineCode(p.q) }), opts, fbEl),
        ),
      );
    }
    function probePick(j) {
      const R = SESSION.dp.probeRun;
      if (!R || R.done || R.picks[R.k] !== undefined) return;
      const p = DPPROBES[R.k];
      const o = p.options[j];
      if (!o) return;
      R.picks[R.k] = j;
      const ok = o.v === p.answer;
      R.pattern = noteDpMis(ok ? null : o.m || null, ok).pattern;
      if (ok) {
        R.score++;
        R.xp += 3;
        sfx("correct");
      } else sfx("wrong");
      renderProbes();
      const card = probeBox.querySelector(".dp2-pcard");
      if (card) {
        restartAnim(card, ok ? "is-good" : "is-shake");
        if (ok) gainXP(3, "range: dp probe", card.querySelector(".xr-dfb") || card);
      }
      const nx = probeBox.querySelector(".xr-dnext .btn");
      if (nx) {
        setTimeout(() => !ctx.dead && nx.isConnected && nx.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60);
        if (!isCoarse()) setTimeout(() => !ctx.dead && nx.isConnected && nx.focus({ preventScroll: true }), 40);
      }
    }
    function probeNext() {
      const R = SESSION.dp.probeRun;
      if (!R || R.done || R.picks[R.k] === undefined) return;
      sfx("whoosh");
      if (R.k + 1 < DPP_N) {
        R.k++;
        renderProbes();
        probeBox.scrollIntoView({ block: "nearest", behavior: "smooth" });
        return;
      }
      R.done = true;
      const perfect = R.score === DPP_N;
      RSet("dp", (d) => {
        d.probe = d.probe || { runs: 0, best: 0, clears: 0 };
        d.probe.runs++;
        if (R.score > d.probe.best) d.probe.best = R.score;
        if (perfect) d.probe.clears++;
      });
      gainXP(15, "range: dp probes");
      R.xp += 15;
      OPT.player.log("range");
      award("range_dp_probes", "MYTH BUSTER", "Finished the DP misconception probes.");
      sfx(perfect ? "rankup" : "lock");
      renderProbes();
      probeBox.scrollIntoView({ block: "nearest", behavior: "smooth" });
      const big = probeBox.querySelector(".xr-dbig");
      if (big && perfect) burstAt(big, ["#3ef0b8", "#ffc24b", "#4fd1ff"]);
    }
    function probeResults() {
      const R = SESSION.dp.probeRun;
      const best = (RS("dp").probe || {}).best || R.score;
      const misses = DPPROBES.map((p, k) => ({ p, o: p.options[R.picks[k]] })).filter((x) => x.o && x.o.v !== x.p.answer);
      const perfect = R.score === DPP_N;
      const stat = (v, l) => h("div", { class: "stat" }, h("div", { class: "stat-v" }, v), h("div", { class: "stat-l" }, l));
      probeBox.replaceChildren(
        h(
          "div",
          { class: "card card--flat xr-dres" + (perfect ? " is-perfect" : "") },
          h("div", { class: "label " + (perfect ? "label--mint" : "label--amber") }, perfect ? "MISCONCEPTION PROBES · NOT ONE TRAP SPRUNG" : "MISCONCEPTION PROBES · DONE"),
          h("div", { class: "xr-dresrow" }, h("div", { class: "xr-dbig" }, h("b", null, String(R.score)), h("span", null, "/" + DPP_N)), h("div", { class: "xr-dstats" }, stat("+" + R.xp, "XP"), stat(`${best}/${DPP_N}`, "BEST"))),
          h(
            "div",
            { class: "xr-drule" },
            h("b", null, "THE RULES · "),
            "DP is overlapping subproblems plus a recurrence, whatever it looks like (one row, two variables, @cache). It counts as happily as it minimises. Fill each cell after the cells it reads. Test a greedy rule against a brute force before you trust it — and count the states before you build a table.",
          ),
          misses.length
            ? h(
                "div",
                { class: "xr-dmiss" },
                h("div", { class: "label" }, "REVIEW · " + misses.length + " MISSED"),
                misses.map((x) =>
                  h(
                    "div",
                    { class: "xr-dmissrow dp2-missrow" },
                    h("span", { class: "xr-dmissf" }, x.p.topic),
                    h("span", { class: "xr-dmissa" }, h("span", { class: "label label--mint" }, "RIGHT"), h("span", { html: OPT.ui.inlineCode(x.p.answer) })),
                    h("span", { class: "xr-dmissa" }, h("span", { class: "label label--red" }, "YOU" + (x.o.m ? " · " + DPMIS[x.o.m].short : "")), h("span", { html: OPT.ui.inlineCode(x.o.v) })),
                  ),
                ),
              )
            : null,
          h("div", { class: "row xr-dcta" }, h("button", { class: "btn btn--amber", onclick: () => probeStart() }, "RUN IT AGAIN ↵"), h("button", { class: "btn btn--ghost", onclick: () => setMode("build", true) }, "BACK TO BUILD")),
        ),
      );
    }

    /* ---------- keys per step (the TABLE keeps its own, below) ---------- */
    function stateKey(e, onBtn) {
      const st = v2();
      if (/^[1-4]$/.test(e.key)) {
        const j = st.stateOrder[+e.key - 1];
        if (!st.shown || st.stateDone || j === undefined) return;
        e.preventDefault();
        pickState(V2().states[j].id);
        return;
      }
      if ((e.key === "Enter" || e.key === " ") && !onBtn) {
        e.preventDefault();
        if (st.stateDone) setStep("rec", true);
        else if (!st.shown) {
          st.shown = true;
          renderState();
        }
      }
    }
    function recKey(e, onBtn) {
      const st = v2();
      if (/^[1-4]$/.test(e.key)) {
        const j = st.slotOrder[st.active][+e.key - 1];
        if (j === undefined || S.testing) return;
        e.preventDefault();
        pickSlot(st.active, V2().slots[st.active][j].id);
        return;
      }
      if (e.key === "Enter" && !onBtn) {
        e.preventDefault();
        if (st.last && st.last.ok && st.lastKey === pickKey(st)) setStep("table", true);
        else runTest();
      }
    }
    function probeKey(e, onBtn) {
      const R = SESSION.dp.probeRun;
      if (/^[1-4]$/.test(e.key)) {
        if (R && !R.done && R.picks[R.k] === undefined) {
          const j = R.order[R.k][+e.key - 1];
          if (j !== undefined) {
            e.preventDefault();
            probePick(j);
          }
        }
        return;
      }
      if ((e.key === "Enter" || e.key === " ") && !onBtn) {
        e.preventDefault();
        if (!R || R.done) probeStart();
        else if (R.picks[R.k] !== undefined) probeNext();
      }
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
      const onBtn = !!e.target && e.target.tagName === "BUTTON";
      if (e.key === "b" || e.key === "B" || e.key === "p" || e.key === "P") {
        setMode(e.key === "p" || e.key === "P" ? "probes" : "build", true);
        return;
      }
      if (SESSION.dp.mode === "probes") return probeKey(e, onBtn);
      const step = curStep();
      if (step === "state") return stateKey(e, onBtn);
      if (step === "rec") return recKey(e, onBtn);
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
    /* ---------- boot ---------- */
    renderDpMis(null);
    openProblem(first);
    setMode(SESSION.dp.mode, false);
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

  /* ================================================================== *
   * 03 · GREEDY LAB v2 (research A §F7) — RULE TOURNAMENT · PROVE IT     *
   * Rules compete against a brute-force judge on seeded random inputs,   *
   * smallest first: each one either survives or shows its smallest loss *
   * and its win rate. Survivors are flagged "survived ≠ proven". The     *
   * correct rules get an exchange-argument proof as a Parsons puzzle.    *
   * Wrong calls are tagged with the misconception behind them.           *
   * Everything below is checked by tools/check_greedy_lab.py: it         *
   * regenerates the inputs, re-runs every rule and judge in CPython and  *
   * validates the proof orders and claims. Never edit an answer, a       *
   * number or a proof line without re-running it.                        *
   * ================================================================== */
  /* The misconceptions a wrong call can point to (research A §F7: the greedy trap, trusting experiments over proof).
     `say` is the plain sentence shown once one repeats. */
  const GRMIS = {
    local: {
      name: "LOOKS LOCALLY BEST",
      short: "LOCALLY BEST",
      what: "Trusts the move that grabs the most right now (the biggest coin, the farthest jump, the most valuable item, the meeting that clashes least) without asking what it blocks later.",
      say: "You keep trusting the move that looks best right now — ask what it blocks later, and test it on tiny inputs first.",
      fix: "Before you trust a 'grab the most now' rule, try to build a tiny input where grabbing the most now blocks two good moves later. If you can't break it, it still needs a proof.",
    },
    obvious: {
      name: "SORT BY THE OBVIOUS KEY",
      short: "OBVIOUS KEY",
      what: "Assumes greedy means 'sort by the first key the problem mentions' (start time, weight, the number on the square) instead of the key an exchange argument can defend.",
      say: "You're sorting by the obvious key — the right key is the one a swap argument can defend.",
      fix: "List two or three candidate keys and test each one against a brute force on tiny inputs. The key that survives is usually the one that leaves the most room for what comes next: earliest END, best value PER KG, farthest NEXT reach.",
    },
    examples: {
      name: "WORKS ON MY EXAMPLES",
      short: "MY EXAMPLES",
      what: "Trusts a rule because it passed the examples tried: the textbook case, a patched counterexample, hundreds of random tests. Passing tests is evidence, not proof.",
      say: "You're treating tests as proof — surviving them only means no counterexample has turned up yet.",
      fix: "Tests can only break a rule. When one survives, either prove it (an exchange argument) or hunt for a counterexample the tests couldn't reach: bigger, or built on purpose.",
    },
    sibling: {
      name: "LOOK-ALIKE PROBLEM",
      short: "LOOK-ALIKE",
      what: "Carries a rule over to a look-alike problem its proof doesn't cover: best value per kg is optimal when items can be cut, not when they can't; biggest coin first works for 1 · 5 · 10 · 25, not for every coin set.",
      say: "A proof covers one problem — check it still holds before you reuse the rule on a look-alike.",
      fix: "Re-run the proof's swap on the new problem. Whole items can't be split, and one new coin changes which swaps are possible: when the swap breaks, the rule can break too.",
    },
    never: {
      name: "GREEDY NEVER WORKS",
      short: "NEVER WORKS",
      what: "Over-corrects after being burned: assumes every greedy rule has a counterexample, so reaches for DP even when a simple rule is provably optimal.",
      say: "Some greedy rules ARE optimal — test first, and when nothing breaks, look for the exchange argument.",
      fix: "Earliest end first, best value per kg when you can cut, the farthest next reach: each one has a proof. A brute-force test on tiny inputs tells you which rules are worth trying to prove.",
    },
  };
  const GRMIS_IDS = Object.keys(GRMIS);

  /** mulberry32, the same generator as OPT.util.rng (inlined so the checker can load the lab without the core) */
  function grRng(seed) {
    let t = seed >>> 0;
    return function () {
      t = (t + 0x6d2b79f5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rint = (rnd, k) => Math.floor(rnd() * k);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const cmpArr = (x, y) => {
    for (let k = 0; k < Math.min(x.length, y.length); k++) if (x[k] !== y[k]) return x[k] - y[k];
    return x.length - y.length;
  };
  /** a money value held as v/L dollars, shown exactly: 20/3 → "$6 2/3" */
  function fmtMoney(v, L) {
    const g = gcd(v, L);
    const n = v / g;
    const d = L / g;
    if (d === 1) return "$" + n;
    const w = Math.floor(n / d);
    return "$" + (w ? w + " " : "") + (n % d) + "/" + d;
  }
  const ivOv = (a, b) => a[0] < b[1] && b[0] < a[1];
  /** THE JUDGE for meetings: every subset, the biggest with no clashes (the first such subset in bitmask order) */
  function meetBrute(ivs) {
    const n = ivs.length;
    let best = [];
    for (let mask = 1; mask < 1 << n; mask++) {
      const pick = [];
      for (let k = 0; k < n; k++) if ((mask >> k) & 1) pick.push(k);
      if (pick.length <= best.length) continue;
      if (pick.every((a, x) => pick.every((b, y) => y <= x || !ivOv(ivs[a], ivs[b])))) best = pick;
    }
    return best;
  }
  const meetRule = (strat) => (I) => {
    const pick = GR.ivGreedy(I.ivs.map(([s, e]) => ({ s, e })), strat).map((x) => x.i);
    return { v: pick.length, pick };
  };
  /* knapsack values are exact: v/L dollars, L = the lcm of the item weights (so value per kg × kg is a whole number) */
  const knapL = (I) => I.items.reduce((a, it) => (a / gcd(a, it[0])) * it[0], 1);
  /** THE JUDGE for knapsack: every set of whole items that fits; with cut allowed, topped up with a slice of ONE more item */
  function knapBest(I, cut) {
    const L = knapL(I);
    const n = I.items.length;
    let best = { v: 0, take: [], part: null, L };
    for (let mask = 0; mask < 1 << n; mask++) {
      let w = 0;
      let v = 0;
      const take = [];
      for (let k = 0; k < n; k++) {
        if ((mask >> k) & 1) {
          w += I.items[k][0];
          v += I.items[k][1] * L;
          take.push(k);
        }
      }
      if (w > I.W) continue;
      if (v > best.v) best = { v, take, part: null, L };
      if (!cut) continue;
      const gap = I.W - w;
      for (let j = 0; j < n; j++) {
        if ((mask >> j) & 1 || I.items[j][0] <= gap) continue; // a whole item that fits is another subset
        const vv = v + ((I.items[j][1] * L) / I.items[j][0]) * gap;
        if (vv > best.v) best = { v: vv, take, part: [j, gap], L };
      }
    }
    return best;
  }
  const KNAP_ORDER = {
    ratio: (it) => (a, b) => it[b][1] * it[a][0] - it[a][1] * it[b][0] || it[b][0] - it[a][0] || a - b, // value per kg ↓, heavier, index
    value: (it) => (a, b) => it[b][1] - it[a][1] || it[a][0] - it[b][0] || a - b, // value ↓, lighter, index
    light: (it) => (a, b) => it[a][0] - it[b][0] || it[b][1] - it[a][1] || a - b, // weight ↑, more valuable, index
  };
  const knapRule = (key, cut) => (I) => {
    const L = knapL(I);
    const order = I.items.map((_, k) => k).sort(KNAP_ORDER[key](I.items));
    let cap = I.W;
    let v = 0;
    const take = [];
    let part = null;
    for (const k of order) {
      const [w, val] = I.items[k];
      if (w <= cap) {
        cap -= w;
        v += val * L;
        take.push(k);
      } else if (cut) {
        if (cap > 0) {
          v += ((val * L) / w) * cap;
          part = [k, cap];
          cap = 0;
        }
        break;
      }
    }
    return { v, take, part, L, order };
  };
  /** jump rules: jump straight to the end when it's in reach, else land where pick() says; null = stuck */
  function jumpRun(nums, pick) {
    const n = nums.length;
    const path = [0];
    let i = 0;
    while (i < n - 1) {
      if (nums[i] <= 0) return { v: null, path, stuck: i };
      const reach = Math.min(n - 1, i + nums[i]);
      const j = reach === n - 1 ? n - 1 : pick(nums, i, reach);
      if (j === null) return { v: null, path, stuck: i };
      i = j;
      path.push(j);
    }
    return { v: path.length - 1, path };
  }
  const argmaxJ = (nums, i, reach, score) => {
    let best = i + 1;
    for (let j = i + 2; j <= reach; j++) if (score(j) >= score(best)) best = j; // ties → the farther square
    return best;
  };
  const JUMP_PICK = {
    far: (nums, i, reach) => reach,
    nonzero: (nums, i, reach) => {
      for (let j = reach; j > i; j--) if (nums[j] > 0) return j;
      return null;
    },
    pad: (nums, i, reach) => argmaxJ(nums, i, reach, (j) => nums[j]),
    next: (nums, i, reach) => argmaxJ(nums, i, reach, (j) => j + nums[j]),
  };

  /* THE ARENAS. Each rule: `truth` is what it really is — "broken" (a test input beats it), "hidden" (wrong, but no
     test input reaches its counterexample: `ce`), "proven" (an exchange-argument proof: `proof`), "true" (correct,
     proved another way: `note`). `m` = the misconception behind calling a wrong rule a survivor (calling a correct
     one broken is always "never"). `why` is shown once the truth is out. */
  const GT = {
    meet: {
      id: "meet",
      tab: "MEETINGS",
      title: "PICK THE MOST MEETINGS",
      task: "Keep as many meetings as you can, no two overlapping. Times are whole hours; [1, 4) and [4, 6) don't clash.",
      judge: "Tries every subset of the meetings and keeps the biggest one with no clashes.",
      test: "600 random sets of 1–8 meetings, times 0–8, smallest first.",
      seed: 88,
      N: 600,
      goal: "max",
      gen(rnd) {
        const n = 1 + rint(rnd, 8);
        const ivs = [];
        for (let k = 0; k < n; k++) {
          const s = rint(rnd, 8);
          ivs.push([s, s + 1 + rint(rnd, Math.min(4, 8 - s))]);
        }
        ivs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        return { ivs };
      },
      key: (I) => I.ivs.map((x) => x.join("-")).join(","),
      size: (I) => [I.ivs.length, Math.max(...I.ivs.map((x) => x[1]))],
      best: (I) => {
        const pick = meetBrute(I.ivs);
        return { v: pick.length, pick };
      },
      unit: (v) => `${v} meeting${v === 1 ? "" : "s"}`,
      rules: [
        { id: "start", name: "EARLIEST START", rule: "Take the meeting that starts first, then the next one that still fits, and so on.", code: "sorted(meetings, key=lambda m: (m.start, m.end))", run: meetRule("start"), truth: "broken", m: "obvious", why: "Starting first says nothing about how long a meeting runs: an early, long one can crowd out several short ones." },
        { id: "short", name: "SHORTEST FIRST", rule: "Take the shortest meeting, then the next shortest that still fits, and so on.", code: "sorted(meetings, key=lambda m: (m.end - m.start, m.start))", run: meetRule("short"), truth: "broken", m: "local", why: "Short looks cheap, but a short meeting can sit across the gap between two longer ones and block both." },
        {
          id: "conf",
          name: "FEWEST CONFLICTS",
          rule: "Take the meeting that clashes with the fewest others still in play, drop everything it clashes with, repeat.",
          code: "min(alive, key=lambda m: (clashes(m), m.start, m.end))",
          run: meetRule("conf"),
          truth: "hidden",
          m: "local",
          ce: {
            ivs: [
              [0, 2], [1, 4], [1, 4], [1, 4], [3, 5], [4, 7], [6, 8], [7, 10], [7, 10], [7, 10], [9, 11],
            ],
          },
          ceNote: "It loses on these 11 meetings. The tests never use more than 8, so they could never find this input.",
          why: "Clashing least looks safest, and it beat all 600 tests. But a meeting can clash with few others and still sit across the best plan.",
        },
        { id: "end", name: "EARLIEST END", rule: "Take the meeting that ends first, then the next one that still fits, and so on.", code: "sorted(meetings, key=lambda m: (m.end, m.start))", run: meetRule("end"), truth: "proven", proof: "end", why: "The meeting that ends first leaves the most room for everything after it, and an exchange argument proves no schedule beats it." },
      ],
    },
    coins: {
      id: "coins",
      tab: "COINS",
      title: "FEWEST COINS · BIGGEST COIN FIRST",
      task: "Make an amount with as few coins as you can. Every contender plays the same rule — take the biggest coin that fits, repeat — with a different coin set.",
      judge: "The coin-change DP from the DP Lab: for every amount it tries every possible last coin, so it always finds the fewest.",
      test: "Every amount from 1¢ to 99¢, smallest first.",
      N: 99,
      goal: "min",
      inputs: () => iota(1, 100).map((a) => ({ a })),
      unit: (v) => `${v} coin${v === 1 ? "" : "s"}`,
      rules: [
        { id: "us", name: "1 · 5 · 10 · 25", sub: "US COINS", coins: [1, 5, 10, 25], truth: "true", why: "For these coins, biggest-first always finds the fewest coins." },
        { id: "toy", name: "1 · 3 · 4", sub: "A TOY SET", coins: [1, 3, 4], truth: "broken", m: "local", why: "Grabbing the biggest coin looks best: 6 = 4 + 1 + 1. But 3 + 3 is fewer." },
        { id: "eu", name: "1 · 2 · 5 · 10 · 20 · 50", sub: "EURO CENTS", coins: [1, 2, 5, 10, 20, 50], truth: "true", why: "For these coins, biggest-first always finds the fewest coins." },
        { id: "us20", name: "1 · 5 · 10 · 20 · 25", sub: "US COINS + A 20¢", coins: [1, 5, 10, 20, 25], truth: "broken", m: "sibling", why: "It's the US set plus one coin, and that's enough to break it: 40 = 25 + 10 + 5, but 20 + 20 is fewer. A rule proven for one coin set says nothing about a look-alike." },
      ],
    },
    knap: {
      id: "knap",
      tab: "KNAPSACK",
      title: "PACK THE MOST VALUE",
      task: "Fill a bag up to its capacity with the most value. Two versions: CUT ALLOWED (take part of an item, like scooping spice) and WHOLE ITEMS only.",
      judge: "WHOLE ITEMS: tries every set of items that fits. CUT ALLOWED: tries every set of whole items, topped up with a slice of one more (a best packing never needs two cut items).",
      test: "600 random bags: 1–4 items, weights 1–5 kg, values $1–$12, capacity 1–10 kg, smallest first.",
      seed: 11,
      N: 600,
      goal: "max",
      gen(rnd) {
        const n = 1 + rint(rnd, 4);
        const items = [];
        for (let k = 0; k < n; k++) items.push([1 + rint(rnd, 5), 1 + rint(rnd, 12)]);
        return { items, W: 1 + rint(rnd, 10) };
      },
      key: (I) => I.W + "|" + I.items.map((x) => x.join("-")).sort().join(","),
      size: (I) => [I.items.length, I.W, I.items.reduce((s, x) => s + x[0], 0)],
      unit: null,
      rules: [
        { id: "rcut", name: "BEST $/KG · CUT ALLOWED", rule: "Take items in order of value per kg, best first; cut the first one that doesn't fit.", code: "sorted(items, key=lambda it: it.value / it.kg, reverse=True)", cut: true, run: knapRule("ratio", true), truth: "proven", proof: "knap", why: "Every kg goes where it's worth the most, and an exchange argument proves no packing beats it." },
        { id: "rwhole", name: "BEST $/KG · WHOLE ITEMS", rule: "The same order, but whole items only: skip any item that doesn't fit.", code: "sorted(items, key=lambda it: it.value / it.kg, reverse=True)", cut: false, run: knapRule("ratio", false), truth: "broken", m: "sibling", why: "Proven when you can cut. With whole items, the best-ratio item can leave a gap that nothing fills." },
        { id: "vcut", name: "MOST VALUABLE · CUT ALLOWED", rule: "Take the most valuable item first; cut the first one that doesn't fit.", code: "sorted(items, key=lambda it: it.value, reverse=True)", cut: true, run: knapRule("value", true), truth: "broken", m: "local", why: "The priciest item can be heavy: each kg of it can be worth less than a kg of something cheaper." },
        { id: "lwhole", name: "LIGHTEST FIRST · WHOLE ITEMS", rule: "Take the lightest items first, skipping any that don't fit.", code: "sorted(items, key=lambda it: it.kg)", cut: false, run: knapRule("light", false), truth: "broken", m: "obvious", why: "Fitting the most items isn't the goal; the value is. Light items can be nearly worthless." },
      ],
    },
    jump: {
      id: "jump",
      tab: "JUMPS",
      title: "JUMP GAME II · FEWEST JUMPS",
      task: "Start on square 0. From square i you can jump up to nums[i] squares forward. Reach the last square in as few jumps as you can. Every rule jumps straight to the end once it's in reach.",
      judge: "Breadth-first search: every square 1 jump away, then 2 jumps away, and so on. The first time it reaches the end is the fewest.",
      test: "600 random arrays of 2–8 squares, values 0–4, each with the end reachable, smallest first.",
      seed: 163,
      N: 600,
      goal: "min",
      gen(rnd) {
        const n = 2 + rint(rnd, 7);
        const nums = [];
        for (let k = 0; k < n; k++) nums.push(rint(rnd, 5));
        return { nums };
      },
      keep: (I) => GR.jumpBFS(I.nums).ok,
      key: (I) => I.nums.join(","),
      size: (I) => [I.nums.length, I.nums.reduce((s, x) => s + x, 0)],
      best: (I) => {
        const o = GR.jumpBFS(I.nums);
        return { v: o.ok ? o.jumps : null, path: o.path };
      },
      unit: (v) => `${v} jump${v === 1 ? "" : "s"}`,
      rules: [
        { id: "far", name: "FARTHEST JUMP", rule: "Always jump the full nums[i].", code: "i = i + nums[i]", run: (I) => jumpRun(I.nums, JUMP_PICK.far), truth: "broken", m: "local", why: "The longest jump can land on a dud, a 0 or a 1, while a shorter hop lands on a launch pad." },
        { id: "nonzero", name: "SKIP THE ZEROS", rule: "Jump as far as possible, but never onto a 0.", code: "i = max(j for j in reach if nums[j] > 0)", run: (I) => jumpRun(I.nums, JUMP_PICK.nonzero), truth: "broken", m: "examples", why: "Patched to dodge the 0 that breaks FARTHEST JUMP, and it still lands on duds. Fixing one counterexample doesn't make a rule right." },
        { id: "pad", name: "BIGGEST PAD", rule: "Land on the square with the biggest number in reach.", code: "i = max(reach, key=lambda j: nums[j])", run: (I) => jumpRun(I.nums, JUMP_PICK.pad), truth: "broken", m: "obvious", why: "A big number close by can reach less far than a smaller number farther along." },
        { id: "next", name: "FARTHEST NEXT REACH", rule: "Land on the square j in reach where j + nums[j] is biggest.", code: "i = max(reach, key=lambda j: j + nums[j])", run: (I) => jumpRun(I.nums, JUMP_PICK.next), truth: "true", why: "It picks the landing that lets the NEXT jump go farthest." },
      ],
    },
  };
  const GT_IDS = ["meet", "coins", "knap", "jump"];
  /* coins: the rule and the judge both depend on the contender's coin set */
  GT.coins.rules.forEach((R) => {
    R.run = (I) => {
      const g = GR.coinGreedy(R.coins, I.a);
      return { v: g.ok ? g.count : null, used: g.used };
    };
    R.best = (I) => {
      const o = GR.coinOptimal(R.coins, I.a);
      return { v: o.ok ? o.count : null, used: o.used };
    };
    const c = R.coins.slice().sort((a, b) => b - a);
    if (R.truth === "true") R.note = `A theorem makes this test a proof: if biggest-first ever fails for a coin set, it already fails below its two biggest coins added together (Kozen & Zaks, 1994). Here ${c[0]} + ${c[1]} = ${c[0] + c[1]}, and every amount up to 99 passed.`;
  });
  GT.knap.rules.forEach((R) => (R.best = (I) => knapBest(I, R.cut)));
  GT.jump.rules.find((R) => R.id === "next").note = "The proof has a different shape, 'greedy stays ahead': after every jump, greedy can reach at least as far as any plan with the same number of jumps, so no plan gets to the end sooner.";
  /** did the greedy lose to the judge on this input? (null = stuck, which loses whenever the judge has an answer) */
  const gtLost = (A, g, b) => b.v !== null && (g.v === null || (A.goal === "max" ? g.v < b.v : g.v > b.v));
  const gtCorrect = (R) => R.truth === "proven" || R.truth === "true";

  const GT_CACHE = {};
  /** the test inputs, smallest first: seeded random draws, de-duplicated, stably sorted by size */
  function grSuite(aid) {
    if (GT_CACHE[aid]) return GT_CACHE[aid];
    const A = GT[aid];
    let ins;
    if (A.inputs) ins = A.inputs();
    else {
      const rnd = grRng(A.seed);
      const seen = new Set();
      ins = [];
      for (let tries = 0; ins.length < A.N && tries < 100000; tries++) {
        const I = A.gen(rnd);
        if (A.keep && !A.keep(I)) continue;
        const k = A.key(I);
        if (seen.has(k)) continue;
        seen.add(k);
        ins.push(I);
      }
      ins = ins.map((I, k) => ({ I, k, s: A.size(I) })).sort((x, y) => cmpArr(x.s, y.s) || x.k - y.k).map((x) => x.I);
    }
    return (GT_CACHE[aid] = ins);
  }
  const GT_RUNS = {};
  /** every rule against the judge on every input: wins, the losses (input indexes) and the smallest loss */
  function grRun(aid) {
    if (GT_RUNS[aid]) return GT_RUNS[aid];
    const A = GT[aid];
    const ins = grSuite(aid);
    const shared = A.best ? ins.map((I) => A.best(I)) : null;
    const res = {};
    A.rules.forEach((R) => {
      const lossAt = [];
      let first = null;
      ins.forEach((I, k) => {
        const g = R.run(I);
        const b = R.best ? R.best(I) : shared[k];
        if (gtLost(A, g, b)) {
          lossAt.push(k);
          if (!first) first = { k, I, g, b };
        }
      });
      res[R.id] = { N: ins.length, wins: ins.length - lossAt.length, lossAt, first };
    });
    return (GT_RUNS[aid] = { N: ins.length, res });
  }
  /** a hidden rule's known counterexample, judged live */
  function grHidden(aid, R) {
    const A = GT[aid];
    const g = R.run(R.ce);
    const b = R.best ? R.best(R.ce) : A.best(R.ce);
    return { I: R.ce, g, b, lost: gtLost(A, g, b) };
  }

  /* PROVE IT: exchange-argument proofs as Parsons puzzles. `needs` = the lines a line relies on; every order that puts
     each line after its needs is accepted (so the two SET UP lines may come in either order). The checker recomputes
     the accepted orders and tests each line's claim on every small input. */
  const GBEATS = [
    { id: "setup", label: "SET UP" },
    { id: "diff", label: "FIRST DIFFERENCE" },
    { id: "swap", label: "SWAP" },
    { id: "keep", label: "NOT WORSE" },
    { id: "repeat", label: "REPEAT" },
  ];
  const GPROOFS = [
    {
      id: "end",
      arena: "meet",
      rule: "end",
      tab: "EARLIEST END",
      title: "EARLIEST END KEEPS THE MOST MEETINGS",
      claim: "Taking the meeting that ends first, again and again (dropping whatever clashes with it), keeps as many meetings as possible.",
      lines: [
        { id: "g", beat: "setup", needs: [], t: "Let g be the meeting that ends first: greedy's first pick.", why: "Name greedy's move, so the argument can talk about it." },
        { id: "B", beat: "setup", needs: [], t: "Take any best schedule B, in time order, and call its first meeting b.", why: "We don't know what a best schedule looks like, so take ANY one: whatever we show then holds for all of them." },
        { id: "diff", beat: "diff", needs: ["g", "B"], t: "If b is g, B already starts the way greedy does. If not, b ends no earlier than g, because g ends first of all.", why: "The first place the two can disagree. 'g ends first of all' is the greedy property doing the work." },
        { id: "swap", beat: "swap", needs: ["diff"], t: "Swap b out and g in. Call the swapped schedule S.", why: "The exchange: replace the best schedule's first choice with greedy's." },
        { id: "fits", beat: "keep", needs: ["swap"], t: "Every other meeting in B starts after b ends, so after g ends too: S has no clashes.", why: "Still valid: b came first, so everything after it starts after b ends, and g ends no later than b." },
        { id: "same", beat: "keep", needs: ["fits"], t: "S has as many meetings as B, so it is a best schedule that starts with g.", why: "Not worse: one out, one in. So some best schedule agrees with greedy's first pick." },
        { id: "rest", beat: "repeat", needs: ["same"], t: "Without g, S is a best schedule for the meetings that don't clash with g: a bigger one, plus g, would beat B.", why: "What's left is a smaller problem of the same kind, and S solves it as well as anything can." },
        { id: "ind", beat: "repeat", needs: ["rest"], t: "Greedy makes the same move on exactly those meetings, so by the same argument (induction) its schedule is a best one.", why: "Repeat the argument on what's left: every greedy pick agrees with some best schedule, all the way to the end." },
      ],
      decoys: [
        { id: "tests", m: "examples", t: "Greedy matched the best schedule on all 600 random tests, so it must be optimal.", why: "Tests can only break a rule. FEWEST CONFLICTS also matched the judge on all 600 tests, and it's wrong." },
        { id: "short", m: "local", t: "g is also the shortest meeting, so it blocks the fewest others.", why: "Ending first doesn't make g short: with [0, 3) and [2, 4), [0, 3) ends first but [2, 4) is shorter. The proof only needs 'ends first'." },
      ],
    },
    {
      id: "knap",
      arena: "knap",
      rule: "rcut",
      tab: "BEST $/KG",
      title: "BEST VALUE PER KG PACKS THE MOST (CUT ALLOWED)",
      claim: "When items can be cut, taking them in order of value per kg (best first) and cutting the first one that doesn't fit packs the most value.",
      lines: [
        { id: "G", beat: "setup", needs: [], t: "List the items by value per kg, best first. Greedy G takes them whole in that order and cuts the first one that doesn't fit.", why: "Greedy's rule, stated exactly: the argument leans on the list order." },
        { id: "B", beat: "setup", needs: [], t: "Take any best packing B: any way to fill the bag that's worth the most.", why: "Any best packing at all, so what we prove holds for every one." },
        { id: "diff", beat: "diff", needs: ["G", "B"], t: "If B is G, we're done. If not, find the first item i on the list where B and G take different amounts.", why: "Walk down the list until the two disagree: the first difference." },
        { id: "less", beat: "diff", needs: ["diff"], t: "B takes less of item i than G: they match before i, and G took all of i or all the room that was left.", why: "Greedy takes as much of item i as fits, so the difference can only go one way." },
        { id: "move", beat: "swap", needs: ["less"], t: "B spends those kg on items further down the list, or leaves them empty. Move them into item i.", why: "The exchange: the missing kg sit in worse items or in empty space, so move them to where greedy put them." },
        { id: "keep", beat: "keep", needs: ["move"], t: "Items further down are worth no more per kg than item i, so the value can't drop: it's still a best packing.", why: "Each kg moved gains (i's value per kg) − (its old item's value per kg) ≥ 0, and B was already a best packing." },
        { id: "rep", beat: "repeat", needs: ["keep"], t: "The new best packing matches G further down the list. Repeat until it IS G, so G is a best packing.", why: "Each swap pushes the first difference further down the list; after at most one swap per item, B has become G." },
      ],
      decoys: [
        { id: "whole", m: "sibling", t: "The same swap works with whole items: trade a later item for item i.", why: "With whole items the swap can fail: item i may not fit, or the later item weighs more. That's why the same order breaks for WHOLE ITEMS: a 2 kg bag with 1 kg for $2 and 2 kg for $3 — greedy packs $2, the best is $3." },
        { id: "value", m: "local", t: "Item i is the most valuable item, so moving weight to it adds the most money.", why: "The list is by value PER KG, not value: 1 kg for $2 comes before 3 kg for $3. MOST VALUABLE first loses there with a 1 kg bag: $1 against $2." },
      ],
    },
  ];
  /** every order of a proof's lines that puts each line after the lines it needs */
  function grOrders(P) {
    const out = [];
    const used = new Set();
    const cur = [];
    const go = () => {
      if (cur.length === P.lines.length) return void out.push(cur.slice());
      for (const l of P.lines) {
        if (used.has(l.id) || !l.needs.every((d) => used.has(d))) continue;
        used.add(l.id);
        cur.push(l.id);
        go();
        cur.pop();
        used.delete(l.id);
      }
    };
    go();
    return out;
  }
  /* the honest question, asked once a run leaves survivors */
  const GHONEST = {
    options: [
      { id: "enough", v: "Yes — not one loss in all those inputs is proof enough", m: "examples" },
      { id: "rivals", v: "Yes — every rival broke, so whatever survived must be right", m: "examples" },
      { id: "notyet", v: "Not yet — a survivor still needs a proof, or a counterexample bigger than the tests", ok: true },
    ],
    why: "Tests can only break a rule. Surviving them means no counterexample turned up among the inputs tested; a proof has to cover every input.",
  };

  /* ---------- 03 v2 · counterexample views (tournament results and reveals) ---------- */
  const gtOut = (A, o) => (o.v === null ? "STUCK" : A.id === "knap" ? fmtMoney(o.v, o.L) : A.unit(o.v));
  const gtVs = (A, g, b) =>
    h("div", { class: "gt-vs" }, h("span", { class: "gt-vsg" }, h("span", { class: "label" }, "GREEDY"), h("b", null, gtOut(A, g))), h("span", { class: "gt-vsb" }, h("span", { class: "label" }, "BEST"), h("b", null, gtOut(A, b))));
  function gtMeetView(ivs, gPick, bPick) {
    const T = Math.max(8, ...ivs.map((x) => x[1]));
    const gs = new Set(gPick);
    const bs = new Set(bPick);
    const rows = h(
      "div",
      { class: "gt-tlrows" },
      ivs.map(([s, e], k) => {
        const bar = h("span", { class: "gt-tlbar" + (gs.has(k) ? " is-g" : "") + (bs.has(k) ? " is-b" : "") }, `${s}–${e}`);
        bar.style.left = (s / T) * 100 + "%";
        bar.style.width = ((e - s) / T) * 100 + "%";
        return h("div", { class: "gt-tlrow" }, bar);
      }),
    );
    rows.style.setProperty("--T", String(T));
    const axis = h(
      "div",
      { class: "gt-tlaxis" },
      iota(0, T + 1).map((t) => {
        const s = h("span", null, String(t));
        s.style.left = (t / T) * 100 + "%";
        return s;
      }),
    );
    return h("div", { class: "gt-tl" }, rows, axis, h("div", { class: "gt-legend" }, h("span", { class: "gt-lg gt-lg--g" }, "GREEDY KEEPS"), h("span", { class: "gt-lg gt-lg--b" }, "THE JUDGE'S BEST")));
  }
  function gtCoinView(a, g, b) {
    const coins = (list, cls) => h("span", { class: "gt-coins" }, list.map((c) => h("span", { class: "gt-coin " + cls }, String(c))));
    return h(
      "div",
      { class: "gt-cv" },
      h("div", { class: "gt-cvamt" }, h("b", null, a + "¢"), h("span", { class: "label" }, "AMOUNT")),
      h("div", { class: "gt-cvrows" }, h("div", { class: "gt-cvrow" }, h("span", { class: "label label--red" }, "GREEDY"), coins(g.used, "is-g")), h("div", { class: "gt-cvrow" }, h("span", { class: "label label--mint" }, "BEST"), coins(b.used, "is-b"))),
    );
  }
  function gtKnapView(I, g, b, cut) {
    const LET = "ABCD";
    const perKg = (w, v) => "$" + (v / w).toFixed(2).replace(/\.00$/, "") + "/kg";
    const desc = (o) => {
      const parts = o.take.map((k) => LET[k]);
      if (o.part) parts.push(`${o.part[1]} kg of ${LET[o.part[0]]}`);
      return parts.length ? parts.join(" + ") : "nothing";
    };
    return h(
      "div",
      { class: "gt-kv" },
      h("span", { class: "label" }, `BAG ${I.W} KG · ${cut ? "CUT ALLOWED" : "WHOLE ITEMS"}`),
      h("div", { class: "gt-kitems" }, I.items.map(([w, v], k) => h("span", { class: "gt-kitem" }, h("b", null, LET[k]), h("span", null, `${w} kg · $${v}`), h("i", null, perKg(w, v))))),
      h("div", { class: "gt-cvrow" }, h("span", { class: "label label--red" }, "GREEDY"), h("span", { class: "gt-kpick" }, desc(g))),
      h("div", { class: "gt-cvrow" }, h("span", { class: "label label--mint" }, "BEST"), h("span", { class: "gt-kpick" }, desc(b))),
    );
  }
  function gtJumpView(nums, g, b) {
    const gs = new Set(g.path);
    const bs = new Set(b.path);
    const tiles = h(
      "div",
      { class: "gt-jt" },
      nums.map((v, i) => h("span", { class: "gt-jtile" + (gs.has(i) ? " is-g" : "") + (bs.has(i) ? " is-b" : "") + (g.stuck === i ? " is-stuck" : "") }, h("b", null, String(v)), h("i", null, i === nums.length - 1 ? "END" : String(i)))),
    );
    tiles.style.gridTemplateColumns = `repeat(${nums.length}, minmax(0, 1fr))`;
    return h(
      "div",
      { class: "gt-jv" },
      tiles,
      h("div", { class: "gt-legend" }, h("span", { class: "gt-lg gt-lg--j" }, "GREEDY LANDS"), h("span", { class: "gt-lg gt-lg--jb" }, "THE JUDGE'S PATH")),
      h("div", { class: "gt-cvrow" }, h("span", { class: "label label--red" }, "GREEDY"), h("code", null, g.path.join(" → ") + (g.v === null ? ` ✕ stuck on a ${nums[g.stuck]}` : ""))),
      h("div", { class: "gt-cvrow" }, h("span", { class: "label label--mint" }, "BEST"), h("code", null, b.path.join(" → "))),
    );
  }
  function gtView(A, R, I, g, b) {
    if (A.id === "meet") return gtMeetView(I.ivs, g.pick, b.pick);
    if (A.id === "coins") return gtCoinView(I.a, g, b);
    if (A.id === "knap") return gtKnapView(I, g, b, R.cut);
    return gtJumpView(I.nums, g, b);
  }
  const gtStat = (v, l) => h("div", { class: "stat" }, h("div", { class: "stat-v" }, v), h("div", { class: "stat-l" }, l));

  /* ---------- 03 v2 · RULE TOURNAMENT: call every contender, the judge runs them, the honest question, the truth ---------- */
  function gtTourney(box, api) {
    const ctx = api.ctx;
    const G = SESSION.greedy;
    G.tour = G.tour || { aid: GT_IDS[0], st: {} };
    const arenaTabs = h("div", { class: "gr-tabs gt-arenas", role: "tablist", "aria-label": "Tournament arenas" });
    const stage = h("div", { class: "gt-stage" });
    box.append(arenaTabs, stage);
    let timer = 0;
    let live = null; // the meters a running tournament paints
    const reduced = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const st = (aid) => {
      aid = aid || G.tour.aid;
      return (G.tour.st[aid] = G.tour.st[aid] || { preds: {}, phase: "predict", honest: null, hOrder: U.shuffle([0, 1, 2]), calls: {}, pattern: null, hPattern: false, score: null });
    };
    const survivors = (aid) => GT[aid].rules.filter((R) => !grRun(aid).res[R.id].first);
    const nextAid = (aid, d) => GT_IDS[(GT_IDS.indexOf(aid) + (d || 1) + GT_IDS.length) % GT_IDS.length];

    function renderTabs() {
      const rec = RS("greedy").tour || {};
      arenaTabs.replaceChildren(
        ...GT_IDS.map((aid) => {
          const r = rec[aid];
          const on = G.tour.aid === aid;
          return h(
            "button",
            {
              class: "gr-tab" + (on ? " on" : ""),
              role: "tab",
              "aria-selected": on ? "true" : "false",
              onclick: () => {
                if (on) return;
                sfx("select");
                openArena(aid);
              },
            },
            h("span", { class: "gr-tabname" }, GT[aid].tab),
            h("span", { class: "chip " + (r ? (r.best === 5 ? "chip--mint" : "chip--amber") : "") }, r ? `BEST ${r.best}/5` : "NEW"),
          );
        }),
      );
    }
    function openArena(aid) {
      if (st().phase === "running") finishRun(G.tour.aid);
      G.tour.aid = aid;
      renderTabs();
      render();
    }
    function paintMeter(bar, cnt, res, done, N) {
      let lost = 0;
      for (const k of res.lossAt) if (k < done) lost++;
      bar.style.width = (100 * done) / N + "%";
      bar.classList.toggle("is-lost", lost > 0);
      if (done < N) cnt.textContent = `TESTED ${done} · LOST ${lost}`;
      else cnt.textContent = lost ? `MATCHED THE JUDGE ON ${res.wins}/${N} · LOST ${lost}` : `SURVIVED ${N}/${N}`;
    }

    function render() {
      const A = GT[G.tour.aid];
      const s = st();
      const run = grRun(A.id);
      live = s.phase === "running" ? { N: run.N, rows: [] } : null;
      const brief = h(
        "div",
        { class: "card card--flat gt-brief" },
        h("div", { class: "gt-btop" }, h("div", null, h("div", { class: "label label--red" }, "ARENA · " + A.tab), h("div", { class: "h3 gt-btitle" }, A.title)), h("span", { class: "chip chip--cyan" }, `${run.N} INPUTS`)),
        h("p", { class: "gt-task" }, A.task),
        h("div", { class: "gt-facts" }, h("div", { class: "gt-fact" }, h("span", { class: "label label--mint" }, "THE JUDGE"), h("span", null, A.judge)), h("div", { class: "gt-fact" }, h("span", { class: "label label--cyan" }, "THE TEST"), h("span", null, A.test))),
        h("p", { class: "gt-def" }, h("b", null, "SURVIVES"), " = never loses to the judge on ANY input, not only the ones tested. ", h("b", null, "BREAKS"), " = some input beats it."),
      );
      const grid = h(
        "div",
        { class: "gt-grid" },
        A.rules.map((R, k) => ruleCard(A, R, k, s, run)),
      );
      const parts = [brief, grid, actionRow(A, s)];
      if ((s.phase === "ran" || s.phase === "revealed") && survivors(A.id).length) parts.push(honestCard(A, s, run));
      if (s.phase === "revealed" && s.score) parts.push(scoreCard(A, s));
      stage.replaceChildren(...parts.filter(Boolean));
    }
    function ruleCard(A, R, k, s, run) {
      const res = run.res[R.id];
      const p = s.preds[R.id];
      const call = s.calls[R.id];
      const out = s.phase === "ran" || s.phase === "revealed";
      const broken = !!res.first;
      let cls = "card card--flat gt-rule";
      if (out) cls += broken ? " is-broken" : " is-alive";
      if (out && !broken && s.phase === "revealed") cls += gtCorrect(R) ? " is-true" : " is-false"; // a survivor's colour follows what it really is
      const kids = [h("div", { class: "gt-rhead" }, h("span", { class: "gt-rkey" }, String(k + 1)), h("div", { class: "gt-rname" }, h("b", null, R.name), R.sub ? h("span", null, R.sub) : null))];
      if (R.rule) kids.push(h("p", { class: "gt-rtext", html: OPT.ui.inlineCode(R.rule) }));
      if (R.code) kids.push(h("code", { class: "gt-rcode" }, R.code));
      let row = null;
      if (s.phase === "predict") {
        const b = (v, label) => h("button", { class: p === v ? "on" : "", "aria-pressed": p === v ? "true" : "false", onclick: () => setPred(R, v) }, label);
        kids.push(h("div", { class: "seg gt-pred", role: "group", "aria-label": "Your call for " + R.name }, b("s", "SURVIVES"), b("b", "BREAKS")));
      } else {
        kids.push(h("div", { class: "gt-callrow" }, h("span", { class: "label" }, "YOUR CALL"), h("span", { class: "gt-callv" + (p === "s" ? " is-s" : " is-b") }, p === "s" ? "SURVIVES" : "BREAKS"), call ? h("span", { class: "gt-callok " + (call.ok ? "is-ok" : "is-bad") }, call.ok ? "✓ RIGHT" : "✗ WRONG") : out && !broken ? h("span", { class: "gt-callok" }, "VERDICT BELOW") : null));
        const bar = h("i");
        const cnt = h("span", { class: "gt-cnt" });
        kids.push(h("div", { class: "gt-meter" }, h("div", { class: "gt-mbar" }, bar), cnt));
        paintMeter(bar, cnt, res, s.phase === "running" ? 0 : res.N, run.N);
        if (live) row = { res, bar, cnt, card: null, flipped: false };
        if (out) kids.push(broken ? brokenBlock(A, R, res) : aliveBlock(A, R, res, s));
        if (call) kids.push(h("div", { class: "gt-why" + (call.ok ? "" : " is-bad") }, !call.ok && call.m ? h("span", { class: "xr-otag" }, GRMIS[call.m].short) : null, h("span", null, R.why)));
      }
      const card = h("div", { class: cls, "data-rid": R.id }, kids);
      if (row) {
        row.card = card;
        live.rows.push(row);
      }
      return card;
    }
    function brokenBlock(A, R, res) {
      const f = res.first;
      return h(
        "div",
        { class: "gt-out gt-out--broken" },
        h("div", { class: "gt-outhead" }, h("span", { class: "gt-stamp" }, "BROKEN"), h("span", { class: "gt-outsub" }, `SMALLEST LOSS · INPUT ${f.k + 1} OF ${res.N}`)),
        gtView(A, R, f.I, f.g, f.b),
        gtVs(A, f.g, f.b),
      );
    }
    function aliveBlock(A, R, res, s) {
      const kids = [h("div", { class: "gt-outhead" }, h("span", { class: "gt-stamp gt-stamp--alive" }, "SURVIVED"), h("span", { class: "chip chip--amber gt-neq", title: "Surviving the tests is not a proof" }, "SURVIVED ≠ PROVEN"))];
      if (s.phase !== "revealed") kids.push(h("p", { class: "gt-outp" }, "No test input beat it. That isn't a proof yet: answer the honest question below to see what it really is."));
      else if (R.truth === "proven") kids.push(h("div", { class: "gt-truth" }, h("span", { class: "label label--mint" }, "PROVEN · EXCHANGE ARGUMENT"), h("p", null, `A proof covers every input, not only these ${res.N}.`), h("div", { class: "row" }, h("button", { class: "btn btn--sm btn--mint", onclick: () => api.openProof(R.proof) }, "BUILD THE PROOF ▸"))));
      else if (R.truth === "true") kids.push(h("div", { class: "gt-truth" }, h("span", { class: "label label--mint" }, "TRUE"), h("p", null, R.note)));
      else {
        const hd = grHidden(A.id, R);
        kids.push(h("div", { class: "gt-truth gt-truth--bad" }, h("span", { class: "label label--red" }, "STILL WRONG"), h("p", null, R.ceNote), gtView(A, R, hd.I, hd.g, hd.b), gtVs(A, hd.g, hd.b)));
      }
      return h("div", { class: "gt-out gt-out--alive" }, kids);
    }
    function actionRow(A, s) {
      if (s.phase === "predict") {
        const n = A.rules.filter((R) => s.preds[R.id]).length;
        const all = n === A.rules.length;
        return h(
          "div",
          { class: "gt-actions" },
          h("div", { class: "row gt-runrow" }, h("button", { class: "btn btn--lg gt-run", disabled: !all, onclick: () => run() }, all ? "RUN THE TOURNAMENT ▶" : `CALL ALL ${A.rules.length} FIRST · ${n}/${A.rules.length}`)),
          h("span", { class: "dim gt-keys" }, isCoarse() ? "TAP SURVIVES OR BREAKS ON EVERY CONTENDER" : "1–4 FLIP A CALL · ENTER RUNS · ← → ARENA"),
        );
      }
      if (s.phase === "running") return h("div", { class: "gt-actions" }, h("button", { class: "btn btn--ghost btn--sm", onclick: () => finishRun(A.id) }, "SKIP ▸▸"), h("span", { class: "dim gt-keys" }, `JUDGING ${grRun(A.id).N} INPUTS, SMALLEST FIRST…`));
      return null;
    }
    function honestCard(A, s, run) {
      const sv = survivors(A.id);
      const answered = s.honest !== null;
      const q = `${sv.map((R) => R.name).join(" and ")} survived all ${run.N} inputs. Can you trust ${sv.length === 1 ? "it" : "them"} now?`;
      const opts = h(
        "div",
        { class: "xr-dopts xr-dopts--long gt-hopts" },
        s.hOrder.map((j, pos) => {
          const o = GHONEST.options[j];
          const cls = !answered ? "" : o.ok ? " is-ok" : j === s.honest ? " is-bad" : " is-off";
          return h("button", { class: "xr-dopt" + cls, disabled: answered, onclick: () => answerHonest(pos) }, h("span", { class: "key" }, String(pos + 1)), h("span", { class: "xr-dov" }, o.v), answered && j === s.honest && !o.ok ? h("span", { class: "xr-otag" }, GRMIS[o.m].short) : null);
        }),
      );
      const kids = [h("div", { class: "label label--amber" }, "THE HONEST QUESTION"), h("div", { class: "gt-hq" }, q), opts];
      if (answered) {
        const o = GHONEST.options[s.honest];
        kids.push(
          h(
            "div",
            { class: "xr-dfb" },
            h("div", { class: "label " + (o.ok ? "label--mint" : "label--red") }, o.ok ? "RIGHT · SURVIVED ≠ PROVEN" : "NOT QUITE · SURVIVED ≠ PROVEN"),
            h("div", { class: "xr-dwhy" }, GHONEST.why),
            o.ok ? null : api.misNote(o.m, s.hPattern),
            h("div", { class: "gt-reveal" }, sv.map((R) => h("div", { class: "gt-revrow " + (gtCorrect(R) ? "is-ok" : "is-bad") }, h("b", null, R.name), h("span", null, R.truth === "proven" ? "PROVEN — its card has the proof" : R.truth === "true" ? "TRUE — its card says why" : "STILL WRONG — its card shows the input that beats it")))),
          ),
        );
      }
      return h("div", { class: "card card--flat gt-honest" + (answered ? " is-done" : "") }, kids);
    }
    function scoreCard(A, s) {
      const sc = s.score;
      const nx = nextAid(A.id);
      const wrong = A.rules.filter((R) => s.calls[R.id] && !s.calls[R.id].ok);
      const note = s.pattern ? api.misNote(s.pattern, true) : wrong.length ? api.misNote(s.calls[wrong[0].id].m, false) : null;
      return h(
        "div",
        { class: "card card--flat xr-dres gt-score" + (sc.total === 5 ? " is-perfect" : "") },
        h("div", { class: "label " + (sc.total === 5 ? "label--mint" : "label--amber") }, sc.total === 5 ? `${A.tab} · EVERY CALL RIGHT` : `${A.tab} · TOURNAMENT OVER`),
        h("div", { class: "xr-dresrow" }, h("div", { class: "xr-dbig" }, h("b", null, String(sc.total)), h("span", null, "/5")), h("div", { class: "xr-dstats" }, gtStat(`${sc.calls}/${A.rules.length}`, "CALLS"), gtStat(sc.honestOk ? "✓" : "✗", "HONEST"), gtStat("+" + sc.xp, "XP"))),
        note,
        h("div", { class: "xr-drule" }, h("b", null, "THE RULE · "), "Test a greedy idea against a brute force on tiny inputs. If it breaks, you have your counterexample. If it survives, it still needs a proof — or treat it as DP."),
        h("div", { class: "row xr-dcta" }, h("button", { class: "btn btn--amber", onclick: () => (sfx("select"), openArena(nx)) }, `NEXT: ${GT[nx].tab} ↵`), h("button", { class: "btn btn--ghost", onclick: () => again() }, "CALL IT AGAIN")),
      );
    }

    function setPred(R, v) {
      const s = st();
      if (s.phase !== "predict") return;
      s.preds[R.id] = v;
      sfx("tick");
      render();
    }
    function resolve(aid, R) {
      const s = st(aid);
      if (s.calls[R.id]) return;
      const correct = gtCorrect(R);
      const ok = (s.preds[R.id] === "s") === correct;
      const m = ok ? null : correct ? "never" : R.m;
      s.calls[R.id] = { ok, m };
      if (api.note(m, ok).pattern) s.pattern = m;
    }
    function run() {
      const aid = G.tour.aid;
      const s = st(aid);
      if (s.phase !== "predict") return;
      if (!GT[aid].rules.every((R) => s.preds[R.id])) {
        sfx("wrong");
        return;
      }
      s.phase = "running";
      sfx("click");
      render();
      if (reduced()) return finishRun(aid);
      const N = grRun(aid).N;
      const per = Math.max(1, Math.ceil(N / 26));
      let done = 0;
      const tick = () => {
        if (st(aid).phase !== "running") return;
        done = Math.min(N, done + per);
        if (live) {
          live.rows.forEach((row) => {
            paintMeter(row.bar, row.cnt, row.res, done, N);
            if (!row.flipped && row.res.first && row.res.first.k < done) {
              row.flipped = true;
              restartAnim(row.card, "is-losing");
              sfx("tick");
            }
          });
        }
        timer = done >= N ? ctx.timeout(() => finishRun(aid), 300) : ctx.timeout(tick, 55);
      };
      timer = ctx.timeout(tick, 180);
    }
    function finishRun(aid) {
      const s = st(aid);
      if (s.phase !== "running") return;
      ctx.clear(timer);
      timer = 0;
      s.phase = "ran";
      GT[aid].rules.forEach((R) => {
        if (grRun(aid).res[R.id].first) resolve(aid, R);
      });
      if (!survivors(aid).length) {
        s.phase = "revealed";
        score(aid);
      }
      if (G.tour.aid !== aid) return;
      render();
      sfx(GT[aid].rules.some((R) => s.calls[R.id] && !s.calls[R.id].ok) ? "wrong" : "lock");
      const hq = stage.querySelector(".gt-honest");
      if (hq) ctx.timeout(() => hq.isConnected && hq.scrollIntoView({ block: "nearest", behavior: "smooth" }), 120);
    }
    function answerHonest(pos) {
      const aid = G.tour.aid;
      const s = st(aid);
      if (s.phase !== "ran" || s.honest !== null) return;
      const j = s.hOrder[pos];
      const o = GHONEST.options[j];
      if (!o) return;
      s.honest = j;
      const r = api.note(o.ok ? null : o.m, !!o.ok);
      s.hPattern = r.pattern;
      if (r.pattern) s.pattern = o.m;
      survivors(aid).forEach((R) => resolve(aid, R));
      s.phase = "revealed";
      score(aid);
      render();
      sfx(o.ok ? "correct" : "wrong");
      const card = stage.querySelector(".gt-score");
      if (card && s.score.xp) gainXP(s.score.xp, "range: greedy tournament", card.querySelector(".xr-dbig") || card);
      if (card && s.score.total === 5) burstAt(card, ["#3ef0b8", "#ffc24b", "#4fd1ff"]);
      const hq = stage.querySelector(".gt-honest");
      if (hq) ctx.timeout(() => hq.isConnected && hq.scrollIntoView({ block: "nearest", behavior: "smooth" }), 120);
    }
    function score(aid) {
      const s = st(aid);
      const A = GT[aid];
      const calls = A.rules.filter((R) => s.calls[R.id] && s.calls[R.id].ok).length;
      const honestOk = s.honest !== null && !!GHONEST.options[s.honest].ok;
      const total = calls + (honestOk ? 1 : 0);
      const rec = (RS("greedy").tour || {})[aid];
      const xp = !rec ? 10 + 3 * calls + (honestOk ? 3 : 0) : total > rec.best ? 4 : 0;
      RSet("greedy", (g) => {
        g.tour = g.tour || {};
        const r = g.tour[aid] || { runs: 0, best: 0, perfect: 0 };
        r.runs++;
        r.best = Math.max(r.best, total);
        if (total === 5) r.perfect++;
        r.t = Date.now();
        g.tour[aid] = r;
      });
      s.score = { calls, honestOk, total, xp };
      OPT.player.log("range");
      award("range_greedy_tour", "TOURNAMENT DIRECTOR", "Ran your first greedy rule tournament against a brute-force judge.");
      if (total === 5) award("range_greedy_oracle", "CALLED IT", "Called every contender in a greedy tournament right, and didn't trust the survivors blindly.");
      renderTabs();
    }
    function again() {
      G.tour.st[G.tour.aid] = null;
      sfx("whoosh");
      render();
      const y = arenaTabs.getBoundingClientRect().top + window.scrollY - 96;
      if (window.scrollY > y) window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    }
    function onKey(e, onBtn) {
      const s = st();
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        sfx("select");
        openArena(nextAid(G.tour.aid, e.key === "ArrowRight" ? 1 : -1));
        return;
      }
      if (/^[1-4]$/.test(e.key)) {
        const k = +e.key - 1;
        if (s.phase === "predict") {
          const R = GT[G.tour.aid].rules[k];
          if (R) {
            e.preventDefault();
            setPred(R, s.preds[R.id] === "s" ? "b" : "s");
          }
        } else if (s.phase === "ran" && s.honest === null && k < GHONEST.options.length) {
          e.preventDefault();
          answerHonest(k);
        }
        return;
      }
      if ((e.key === "Enter" || e.key === " ") && !onBtn) {
        e.preventDefault();
        if (s.phase === "predict") run();
        else if (s.phase === "running") finishRun(G.tour.aid);
        else if (s.phase === "revealed") {
          sfx("select");
          openArena(nextAid(G.tour.aid));
        }
      }
    }
    return {
      onKey,
      show() {
        renderTabs();
        render();
      },
      pause() {
        if (st().phase === "running") finishRun(G.tour.aid);
      },
    };
  }

  /* ---------- 03 v2 · PROVE IT: an exchange argument as a Parsons puzzle (CHECK marks the first line out of place) ---------- */
  function gtProofs(box, api) {
    const ctx = api.ctx;
    const G = SESSION.greedy;
    G.proofs = G.proofs || { pid: GPROOFS[0].id, st: {} };
    const ORD = {};
    GPROOFS.forEach((P) => (ORD[P.id] = grOrders(P)));
    const picker = h("div", { class: "gr-tabs gt-ptabs", role: "tablist", "aria-label": "Proofs" });
    const stage = h("div", { class: "gt-pstage" });
    box.append(picker, stage);
    let kbd = false; // the keyboard cursor shows only once the keys are used
    const PF = () => GPROOFS.find((P) => P.id === G.proofs.pid) || GPROOFS[0];
    function fresh(P) {
      let pool = U.shuffle(P.lines.map((l) => Object.assign({ decoy: false }, l)).concat(P.decoys.map((d) => Object.assign({ decoy: true }, d))));
      if (ORD[P.id].some((o) => o.every((id, k) => pool[k].id === id))) pool = pool.reverse();
      return { pool, sol: [], marks: null, msg: null, done: false, checks: 0, hints: 0, xp: 0, noted: {}, cursor: { zone: "pool", i: 0 }, lift: null };
    }
    const st = () => (G.proofs.st[PF().id] = G.proofs.st[PF().id] || fresh(PF()));

    function renderPicker() {
      const rec = RS("greedy").proof || {};
      picker.replaceChildren(
        ...GPROOFS.map((P, i) => {
          const on = P.id === PF().id;
          const r = rec[P.id];
          return h(
            "button",
            {
              class: "gr-tab" + (on ? " on" : ""),
              role: "tab",
              "aria-selected": on ? "true" : "false",
              onclick: () => {
                if (on) return;
                sfx("select");
                open(P.id);
              },
            },
            h("span", { class: "gr-tabnum" }, String(i + 1)),
            h("span", { class: "gr-tabname" }, P.tab),
            h("span", { class: "chip " + (r && r.solved ? "chip--mint" : "") }, r && r.solved ? "✓ BUILT" : "NEW"),
          );
        }),
      );
    }
    function lineEl(s, l, zone, i) {
      const cls = ["gt-pl"];
      if (kbd && s.cursor.zone === zone && s.cursor.i === i) cls.push("cur");
      if (zone === "sol" && s.marks) {
        if (i < s.marks.upto) cls.push("good");
        else if (i === s.marks.wrongAt) cls.push("bad");
        if (s.marks.hinted === i) cls.push("hinted");
      }
      const el = h(
        "button",
        {
          class: cls.join(" "),
          onclick: () => {
            s.cursor = { zone, i };
            moveAcross(zone, i);
          },
        },
        zone === "sol" ? h("span", { class: "gt-ln" }, String(i + 1)) : null,
        h("span", { class: "gt-plt" }, l.t),
        zone === "sol" && s.marks && i === s.marks.wrongAt ? h("span", { class: "gt-flag" }, l.decoy ? "DECOY" : "FIRST WRONG") : null,
      );
      if (zone !== "sol") return el;
      const lifted = s.lift === l.id;
      return h(
        "div",
        { class: "gt-plrow" + (lifted ? " lifted" : "") },
        el,
        h(
          "button",
          {
            class: "gt-lift",
            type: "button",
            title: lifted ? "Cancel the move" : "Move this line: tap here, then tap where it should go",
            "aria-label": lifted ? `Cancel moving line ${i + 1}` : `Move line ${i + 1}`,
            "aria-pressed": lifted ? "true" : "false",
            onclick: (e) => {
              e.stopPropagation();
              s.lift = lifted ? null : l.id;
              sfx(s.lift ? "select" : "click");
              render();
            },
          },
          lifted ? "✕" : "⇅",
        ),
      );
    }
    function render() {
      const P = PF();
      const s = st();
      renderPicker();
      const head = h(
        "div",
        { class: "gt-phead" },
        h("div", { class: "label label--cyan" }, `PROOF ${GPROOFS.indexOf(P) + 1} · EXCHANGE ARGUMENT · ${P.lines.length} LINES + ${P.decoys.length} DECOYS`),
        h("div", { class: "h3 gt-ptitle" }, P.title),
        h("div", { class: "gt-claim" }, h("span", { class: "label" }, "CLAIM"), h("span", null, P.claim)),
        h("div", { class: "gt-shape" }, h("span", { class: "label" }, "THE SHAPE"), h("div", { class: "gt-beats" }, GBEATS.map((b, k) => h("span", { class: "gt-beatstep" }, h("b", null, String(k + 1)), b.label)))),
      );
      if (s.done) {
        stage.replaceChildren(h("div", { class: "card card--flat gt-pcard is-won" }, head, explain(P, s)));
        return;
      }
      const poolBox = h("div", { class: "gt-plist gt-pool" });
      const solBox = h("div", { class: "gt-plist gt-sol" });
      if (!s.pool.length) poolBox.appendChild(h("div", { class: "gt-pempty" }, "BIN EMPTY"));
      s.pool.forEach((l, i) => poolBox.appendChild(lineEl(s, l, "pool", i)));
      const from = s.lift ? s.sol.findIndex((l) => l.id === s.lift) : -1;
      if (from < 0) s.lift = null;
      const slot = (k) => h("button", { class: "gt-place", type: "button", onclick: () => placeAt(k) }, "▸ PLACE HERE");
      s.sol.forEach((l, i) => {
        if (from >= 0 && i !== from && i !== from + 1) solBox.appendChild(slot(i));
        solBox.appendChild(lineEl(s, l, "sol", i));
      });
      if (from >= 0 && from !== s.sol.length - 1) solBox.appendChild(slot(s.sol.length));
      if (s.sol.length < P.lines.length) solBox.appendChild(h("div", { class: "gt-pslot" + (s.marks && s.marks.wrongAt === -1 && s.marks.upto === s.sol.length ? " next" : "") }, `${P.lines.length - s.sol.length} MORE LINE${P.lines.length - s.sol.length === 1 ? "" : "S"} …`));
      const msg = s.msg ? h("div", { class: "gt-pmsg gt-pmsg--" + s.msg.kind }, s.msg.t) : null;
      const note = s.msg && s.msg.m ? api.misNote(s.msg.m, s.msg.pattern) : null;
      stage.replaceChildren(
        h(
          "div",
          { class: "card card--flat gt-pcard" },
          head,
          h("div", { class: "gt-pgrid" }, h("div", { class: "gt-pcol" }, h("div", { class: "label" }, "PARTS BIN · TAP TO ADD"), poolBox), h("div", { class: "gt-pcol" }, h("div", { class: "label label--cyan" }, "YOUR PROOF · TAP TO REMOVE · ⇅ TO MOVE"), solBox)),
          msg,
          note,
          h(
            "div",
            { class: "row gt-pacts" },
            h("button", { class: "btn btn--cyan", disabled: !s.sol.length, onclick: () => check() }, "CHECK"),
            h("button", { class: "btn btn--ghost btn--sm", onclick: () => hint() }, "HINT"),
            h("button", { class: "btn btn--ghost btn--sm", disabled: !s.sol.length, onclick: () => reset() }, "RESET"),
            isCoarse() ? null : h("span", { class: "dim gt-keys" }, "C CHECK · H HINT · ↑↓ ← → MOVE · ENTER PLACE · ALT ↑↓ REORDER"),
          ),
        ),
      );
    }
    function explain(P, s) {
      const nx = GPROOFS[(GPROOFS.indexOf(P) + 1) % GPROOFS.length];
      return h(
        "div",
        { class: "gt-explain" },
        h("div", { class: "gt-qed" }, h("b", null, "Q.E.D."), h("span", null, `${s.checks} CHECK${s.checks === 1 ? "" : "S"} · ${s.hints} HINT${s.hints === 1 ? "" : "S"}` + (s.xp ? ` · +${s.xp} XP` : ""))),
        h("div", { class: "label label--cyan" }, "WHY EACH STEP"),
        h(
          "ol",
          { class: "gt-steps" },
          s.sol.map((l) => h("li", { class: "gt-step gt-step--" + l.beat }, h("span", { class: "gt-beat" }, GBEATS.find((b) => b.id === l.beat).label), h("div", { class: "gt-steptxt" }, l.t), h("div", { class: "gt-stepwhy" }, l.why))),
        ),
        h("div", { class: "label label--amber" }, "WHY THE DECOYS DON'T BELONG"),
        h("div", { class: "gt-decoys" }, P.decoys.map((d) => h("div", { class: "gt-decoy" }, h("div", { class: "gt-decoyt" }, h("span", { class: "xr-otag" }, GRMIS[d.m].short), h("span", null, d.t)), h("div", { class: "gt-stepwhy" }, d.why)))),
        h(
          "div",
          { class: "row xr-dcta" },
          h("button", { class: "btn btn--cyan", onclick: () => open(nx.id) }, `NEXT PROOF: ${nx.tab} ↵`),
          h(
            "button",
            {
              class: "btn btn--ghost",
              onclick: () => {
                G.tour.aid = P.arena;
                api.setMode("tour", true);
              },
            },
            "BACK TO THE TOURNAMENT",
          ),
          h(
            "button",
            {
              class: "btn btn--ghost",
              onclick: () => {
                G.proofs.st[P.id] = fresh(P);
                sfx("whoosh");
                render();
              },
            },
            "BUILD IT AGAIN",
          ),
        ),
      );
    }
    function changed() {
      const s = st();
      s.marks = null;
      s.msg = null;
      render();
    }
    function moveAcross(zone, i) {
      const s = st();
      if (s.done) return;
      s.lift = null;
      if (zone === "pool" && s.pool[i]) s.sol.push(s.pool.splice(i, 1)[0]);
      else if (zone === "sol" && s.sol[i]) s.pool.push(s.sol.splice(i, 1)[0]);
      else return;
      sfx("select");
      changed();
    }
    function placeAt(k) {
      const s = st();
      const from = s.sol.findIndex((l) => l.id === s.lift);
      s.lift = null;
      if (from < 0 || s.done) return render();
      const [l] = s.sol.splice(from, 1);
      if (from < k) k -= 1;
      s.sol.splice(k, 0, l);
      s.cursor = { zone: "sol", i: k };
      sfx("select");
      changed();
    }
    const prefix = (P, ids) => {
      let best = 0;
      let bestO = ORD[P.id][0];
      ORD[P.id].forEach((o) => {
        let k = 0;
        while (k < ids.length && o[k] === ids[k]) k++;
        if (k > best) {
          best = k;
          bestO = o;
        }
      });
      return { best, bestO };
    };
    function check() {
      const P = PF();
      const s = st();
      if (s.done || !s.sol.length) return;
      s.lift = null;
      s.checks++;
      const ids = s.sol.map((l) => l.id);
      if (ORD[P.id].some((o) => o.length === ids.length && o.every((id, k) => id === ids[k]))) return solved();
      const { best } = prefix(P, ids);
      if (best === ids.length) {
        s.marks = { upto: best, wrongAt: -1 };
        s.msg = { kind: "info", t: `All ${best} placed line${best === 1 ? " is" : "s are"} right — ${P.lines.length - best} to go.` };
        sfx("lock");
      } else {
        s.marks = { upto: best, wrongAt: best };
        const w = s.sol[best];
        if (w.decoy) {
          const first = !s.noted[w.id];
          s.noted[w.id] = true;
          s.msg = { kind: "bad", t: `Line ${best + 1} doesn't belong in this proof: it's a decoy.`, m: w.m, pattern: first ? api.note(w.m, false).pattern : false };
        } else s.msg = { kind: "bad", t: `Line ${best + 1} is the first one out of place.` + (s.sol.some((l) => l.decoy) ? " Heads-up: a decoy is in your proof too." : "") };
        sfx("wrong");
      }
      render();
      if (s.marks.wrongAt >= 0) {
        const bad = stage.querySelector(".gt-sol");
        if (bad) restartAnim(bad, "is-shake");
      }
    }
    function hint() {
      const P = PF();
      const s = st();
      if (s.done) return;
      s.lift = null;
      const { best, bestO } = prefix(P, s.sol.map((l) => l.id));
      s.pool = s.pool.concat(s.sol.splice(best));
      const k = s.pool.findIndex((l) => l.id === bestO[best]);
      if (k < 0) return render();
      const l = s.pool.splice(k, 1)[0];
      s.sol.push(l);
      s.hints++;
      s.marks = { upto: s.sol.length - 1, wrongAt: -1, hinted: s.sol.length - 1 };
      s.msg = { kind: "info", t: `Hint: line ${s.sol.length} placed for you — the ${GBEATS.find((b) => b.id === l.beat).label} step. Anything after it went back to the bin.` };
      sfx("lock");
      s.cursor = { zone: "pool", i: 0 };
      if (s.sol.length === P.lines.length) return solved();
      render();
    }
    function reset() {
      const s = st();
      if (s.done || !s.sol.length) return;
      s.pool = s.pool.concat(s.sol);
      s.sol = [];
      s.cursor = { zone: "pool", i: 0 };
      sfx("whoosh");
      changed();
    }
    function solved() {
      const P = PF();
      const s = st();
      s.done = true;
      s.lift = null;
      s.marks = null;
      s.msg = null;
      const rec = (RS("greedy").proof || {})[P.id];
      const firstTry = s.checks <= 1 && s.hints === 0;
      s.xp = !rec || !rec.solved ? Math.max(10, 25 - 3 * s.hints) + (firstTry ? 10 : 0) : 5; // each hint costs 3 XP on the first build
      RSet("greedy", (g) => {
        g.proof = g.proof || {};
        const r = g.proof[P.id] || { solved: 0, bestChecks: null, firstTry: false };
        r.solved++;
        r.bestChecks = r.bestChecks === null ? s.checks : Math.min(r.bestChecks, s.checks);
        r.firstTry = r.firstTry || firstTry;
        r.t = Date.now();
        g.proof[P.id] = r;
      });
      api.note(null, true);
      OPT.player.log("range");
      award("range_greedy_qed", "Q.E.D.", "Assembled your first exchange-argument proof.");
      if (GPROOFS.every((Q) => ((RS("greedy").proof || {})[Q.id] || {}).solved)) award("range_greedy_qed_all", "PROOF ENGINEER", "Assembled every exchange-argument proof in the Greedy Lab.");
      render();
      sfx("lock");
      ctx.timeout(() => sfx("correct"), 140);
      const q = stage.querySelector(".gt-qed");
      if (q) {
        gainXP(s.xp, "range: greedy proof", q);
        burstAt(q, ["#4FD1FF", "#3EF0B8", "#ECE8E1"]);
        ctx.timeout(() => q.isConnected && q.scrollIntoView({ block: "nearest", behavior: "smooth" }), 120);
      }
    }
    function open(pid) {
      G.proofs.pid = pid;
      kbd = false;
      render();
    }
    function onKey(e, onBtn) {
      const P = PF();
      const s = st();
      if (!e.altKey && /^[1-9]$/.test(e.key)) {
        const Q = GPROOFS[+e.key - 1];
        if (Q) {
          e.preventDefault();
          if (Q.id !== P.id) {
            sfx("select");
            open(Q.id);
          }
        }
        return;
      }
      if (s.done) {
        if ((e.key === "Enter" || e.key === " ") && !onBtn) {
          e.preventDefault();
          open(GPROOFS[(GPROOFS.indexOf(P) + 1) % GPROOFS.length].id);
        }
        return;
      }
      const arr = () => (s.cursor.zone === "pool" ? s.pool : s.sol);
      const fix = () => {
        if (!arr().length) s.cursor = { zone: s.cursor.zone === "pool" ? "sol" : "pool", i: s.cursor.i };
        s.cursor.i = clamp(s.cursor.i, 0, Math.max(0, arr().length - 1));
      };
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!e.altKey && k === "c") {
        e.preventDefault();
        check();
        return;
      }
      if (!e.altKey && k === "h") {
        e.preventDefault();
        hint();
        return;
      }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        kbd = true;
        const d = e.key === "ArrowDown" ? 1 : -1;
        if (e.altKey && s.cursor.zone === "sol") {
          const j = s.cursor.i + d;
          if (j >= 0 && j < s.sol.length) {
            [s.sol[s.cursor.i], s.sol[j]] = [s.sol[j], s.sol[s.cursor.i]];
            s.cursor.i = j;
            sfx("select");
            changed();
          }
          return;
        }
        s.cursor.i += d;
        fix();
        sfx("hover");
        render();
        return;
      }
      if (e.altKey) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        kbd = true;
        s.cursor = { zone: e.key === "ArrowLeft" ? "pool" : "sol", i: s.cursor.i };
        fix();
        sfx("hover");
        render();
        return;
      }
      if ((e.key === "Enter" || e.key === " ") && !onBtn) {
        e.preventDefault();
        kbd = true;
        fix();
        moveAcross(s.cursor.zone, s.cursor.i);
        return;
      }
      if ((e.key === "Backspace" || e.key === "Delete") && s.sol.length) {
        e.preventDefault();
        moveAcross("sol", s.cursor.zone === "sol" ? clamp(s.cursor.i, 0, s.sol.length - 1) : s.sol.length - 1);
      }
    }
    return { onKey, show: () => render(), open };
  }

  function renderGreedy(root, ctx, params) {
    RS("greedy");
    const G = SESSION.greedy;
    const start = CHALLENGES.find((c) => c.id === params.c) || CHALLENGES.find((c) => c.id === G.cid) || CHALLENGES[0];
    const tabs = h("div", { class: "gr-tabs", role: "tablist" });
    const body = h("div", { class: "gr-body" });
    root.appendChild(labHeader("greedy"));
    /* v2: TOURNAMENT (call the rules, then the judge runs them) · PROVE IT (exchange arguments as Parsons puzzles) ·
       BREAK IT (craft your own counterexamples). The misconception tally sits beside the tabs. */
    const MODES = {
      tour: { label: "TOURNAMENT", key: "T", title: "Call which greedy rules survive, then watch a brute-force judge test them (T)", lead: "Greedy rules are tempting, and most of them are wrong. Call which contenders survive, then a brute-force judge runs every one on hundreds of small random inputs, smallest first. A survivor still isn't proven." },
      proof: { label: "PROVE IT", key: "P", title: "Assemble the exchange argument for a rule that's actually right (P)", lead: "Experiments don't prove a rule. For the rules that really are optimal, put the exchange argument together line by line: set up, first difference, swap, not worse, repeat. Two lines are decoys." },
      break: { label: "BREAK IT", key: "B", title: "Craft your own inputs that make greedy rules lose (B)", lead: "Each tab holds a tempting greedy rule. Feed it inputs. We run the greedy AND a correct algorithm side by side. Make the greedy lose and you've BROKEN it. Small, sneaky inputs work best." },
    };
    G.mode = MODES[params.mode] ? params.mode : params.c ? "break" : MODES[G.mode] ? G.mode : "tour";
    const lead = root.appendChild(h("p", { class: "lead rg-lead" }));
    const modeSeg = h(
      "div",
      { class: "seg xr-modeseg gt-modeseg", role: "tablist", "aria-label": "Greedy Lab mode" },
      Object.keys(MODES).map((id) => h("button", { role: "tab", title: MODES[id].title, "data-mode": id, onclick: () => setMode(id, true) }, MODES[id].label)),
    );
    const misBox = h("div", { class: "xr-misreads gt-mis" });
    root.appendChild(h("div", { class: "xr-modebar" }, modeSeg, misBox));
    const tourBox = root.appendChild(h("div", { class: "gt-box hidden" }));
    const proofBox = root.appendChild(h("div", { class: "gt-box hidden" }));
    const breakBox = root.appendChild(h("div", { class: "gr-break hidden" }, tabs, body));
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
        actions: [{ label: "BUILD IT YOURSELF ▸", kind: "ghost", onClick: () => openProof("end") }, { label: first ? "GOT IT" : "CLOSE", kind: first ? "mint" : "" }],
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

    /* ---------- v2 · misconceptions: the tally (state.range.greedy.mis + recent), the note, the modals ---------- */
    function noteGrMis(m, ok) {
      RSet("greedy", (g) => {
        g.recent = (Array.isArray(g.recent) ? g.recent : []).concat([ok ? "ok" : m || "x"]).slice(-8);
        g.mis = g.mis || {};
        if (!ok && m) g.mis[m] = (g.mis[m] || 0) + 1;
      });
      // a pattern = the same misconception behind 2 of your last 5 answers
      const pattern = !ok && !!m && RS("greedy").recent.slice(-5).filter((v) => v === m).length >= 2;
      renderGrMis(!ok && m ? m : null);
      return { pattern };
    }
    function grMisNote(m, pattern) {
      const M = m && GRMIS[m];
      if (!M) return null;
      return h(
        "div",
        { class: "xr-mnote" + (pattern ? " is-pattern" : "") },
        h("div", { class: "label " + (pattern ? "label--amber" : "label--cyan") }, (pattern ? "PATTERN · " : "THAT CALL · ") + M.name),
        h("div", { class: "xr-msay" }, pattern ? M.say : M.what),
        pattern ? h("div", { class: "xr-mfix" }, M.fix) : null,
      );
    }
    function renderGrMis(flash) {
      const ms = RS("greedy").mis || {};
      const ids = GRMIS_IDS.filter((id) => ms[id] > 0).sort((a, b) => ms[b] - ms[a]);
      const kids = [h("span", { class: "label xr-mrlbl" }, "MISCONCEPTIONS")];
      if (!ids.length) kids.push(h("span", { class: "xr-mrnone" }, "NONE YET · each wrong call is matched to the misconception behind it"));
      ids.forEach((id, i) => {
        const b = h("button", { class: "xr-mr has" + (i === 0 && ms[id] >= 2 ? " is-top" : ""), title: GRMIS[id].name + ": what it is, and the fix", onclick: () => showGrMis(id) }, h("span", null, GRMIS[id].short), h("b", null, String(ms[id])));
        if (id === flash) restartAnim(b, "is-flash");
        kids.push(b);
      });
      kids.push(h("button", { class: "xr-mr dp2-misall", title: "What each misconception is", onclick: () => showGrMisAll() }, h("span", null, `ALL ${GRMIS_IDS.length}`), h("b", null, "?")));
      misBox.replaceChildren(...kids);
    }
    function showGrMis(id) {
      const M = GRMIS[id];
      const c = (RS("greedy").mis || {})[id] || 0;
      sfx("click");
      OPT.ui.modal({
        kicker: `GREEDY MISCONCEPTION · ${c} CALL${c === 1 ? "" : "S"} SO FAR`,
        title: M.name,
        body: h("div", { class: "stack xr-mmodal" }, h("p", { class: "muted", style: { margin: 0 } }, M.what), h("div", { class: "feedback feedback--info" }, M.say), h("p", { style: { margin: 0 } }, h("b", null, "THE FIX · "), M.fix)),
        actions: [{ label: "GOT IT" }],
      });
    }
    function showGrMisAll() {
      const ms = RS("greedy").mis || {};
      sfx("click");
      let list = null; // closed before a detail opens, so modals never stack
      list = OPT.ui.modal({
        kicker: "GREEDY LAB · RESEARCH A §F7",
        title: "THE GREEDY MISCONCEPTIONS",
        wide: true,
        body: h(
          "div",
          { class: "stack dp2-misall-list" },
          h("p", { class: "muted", style: { margin: 0 } }, "Every wrong call in the tournament, and every decoy in the proofs, is matched to one of these: trusting the locally best move, trusting experiments as proof, reusing a rule on a look-alike problem — or over-correcting and trusting no greedy at all."),
          GRMIS_IDS.map((id) =>
            h(
              "button",
              {
                class: "dp2-misrow",
                onclick: () => {
                  if (list) list.close();
                  showGrMis(id);
                },
              },
              h("span", { class: "dp2-misname" }, h("b", null, GRMIS[id].name), h("span", { class: "chip" + (ms[id] ? " chip--amber" : "") }, `×${ms[id] || 0}`)),
              h("span", { class: "dp2-miswhat" }, GRMIS[id].what),
            ),
          ),
        ),
        actions: [{ label: "GOT IT" }],
      });
    }

    /* ---------- v2 · modes ---------- */
    const api = { ctx, note: noteGrMis, misNote: grMisNote, setMode: (id, user) => setMode(id, user), openProof: (pid) => openProof(pid) };
    const T = gtTourney(tourBox, api);
    const P = gtProofs(proofBox, api);
    function setMode(id, user) {
      if (user && G.mode === id) return;
      G.mode = id;
      if (user) sfx("select");
      Array.from(modeSeg.children).forEach((b) => {
        const on = b.getAttribute("data-mode") === id;
        b.classList.toggle("on", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      lead.textContent = MODES[id].lead;
      if (id !== "tour") T.pause();
      tourBox.classList.toggle("hidden", id !== "tour");
      proofBox.classList.toggle("hidden", id !== "proof");
      breakBox.classList.toggle("hidden", id !== "break");
      if (id === "tour") T.show();
      if (id === "proof") P.show();
      if (id === "break" && cur && cur.id === "jump") window.dispatchEvent(new Event("resize")); // the arcs measure the tiles
    }
    function openProof(pid) {
      P.open(pid);
      setMode("proof", true);
      const y = modeSeg.getBoundingClientRect().top + window.scrollY - 96; // clear of the sticky top bar
      if (window.scrollY > y) window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    }

    ctx.on(document, "keydown", (e) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || document.querySelector(".modal-wrap")) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!e.altKey && (k === "t" || k === "p" || k === "b")) {
        e.preventDefault();
        setMode(k === "t" ? "tour" : k === "p" ? "proof" : "break", true);
        return;
      }
      const onBtn = !!e.target && e.target.tagName === "BUTTON";
      if (G.mode === "tour") return void (e.altKey || T.onKey(e, onBtn));
      if (G.mode === "proof") return void P.onKey(e, onBtn);
      if (e.altKey) return;
      const i = "1234".indexOf(e.key);
      if (i >= 0 && CHALLENGES[i] !== cur) {
        sfx("select");
        open(CHALLENGES[i]);
      }
    });
    ctx.add(() => cleanup && cleanup());
    open(start);
    renderGrMis(null);
    setMode(G.mode, false);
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
    const dpProven = DP.filter((p) => (ds.probs[p.id] || {}).proven).length;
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
          const tr = xs.trust && typeof xs.trust === "object" ? xs.trust : {};
          const got = (k) => TRUST.filter((T) => tr[T.id] && typeof tr[T.id] === "object" && tr[T.id][k]).length;
          if (got("trusted") || got("wrote")) kids.push(h("span", { class: "rg-mr rg-mr--drill" }, `TRUST ${got("trusted")}/${TRUST.length} · WRITE ${got("wrote")}/${TRUST.length}`));
          return kids;
        })(),
      },
      dp: {
        rows: [
          [`${dpProven}/5`, "RECIPES PROVEN"],
          [`${dpCleared}/5`, "TABLES CLEARED"],
          [ds.probe && ds.probe.runs ? `${ds.probe.best}/${DPP_N}` : "—", "PROBES BEST"],
        ],
        prog: (dpProven + dpCleared) / 10,
        progTxt: `${dpProven}/5 PROVEN · ${dpCleared}/5 CLEARED`,
        // the DP misconceptions behind wrong picks (research A §F6), most frequent first
        note: (() => {
          const ms = ds.mis || {};
          const top = DPMIS_IDS.filter((id) => ms[id] > 0).sort((a, b) => ms[b] - ms[a]);
          const kids = [h("span", { class: "label" }, "MISCONCEPTIONS")];
          if (!top.length) kids.push(h("span", { class: "rg-mrnone" }, "none yet"));
          top.slice(0, 3).forEach((id, i) => kids.push(h("span", { class: "rg-mr" + (i === 0 && ms[id] >= 2 ? " is-top" : "") }, `${DPMIS[id].short} ×${ms[id]}`)));
          return kids;
        })(),
      },
      greedy: (() => {
        const tours = GT_IDS.filter((id) => (gs.tour || {})[id]).length;
        const proofs = GPROOFS.filter((P) => ((gs.proof || {})[P.id] || {}).solved).length;
        const targets = BREAKABLE.length + 1 + GT_IDS.length + GPROOFS.length;
        const got = broken + (gs.unbreakable ? 1 : 0) + tours + proofs;
        return {
          rows: [
            [`${tours}/${GT_IDS.length}`, "TOURNAMENTS"],
            [`${proofs}/${GPROOFS.length}`, "PROOFS BUILT"],
            [`${broken}/${BREAKABLE.length}`, "BROKEN BY HAND"],
          ],
          prog: got / targets,
          progTxt: `${got}/${targets} TARGETS`,
          // the greedy misconceptions behind wrong calls (research A §F7), most frequent first
          note: (() => {
            const ms = gs.mis || {};
            const top = GRMIS_IDS.filter((id) => ms[id] > 0).sort((a, b) => ms[b] - ms[a]);
            const kids = [h("span", { class: "label" }, "MISCONCEPTIONS")];
            if (!top.length) kids.push(h("span", { class: "rg-mrnone" }, "none yet"));
            top.slice(0, 3).forEach((id, i) => kids.push(h("span", { class: "rg-mr" + (i === 0 && ms[id] >= 2 ? " is-top" : "") }, `${GRMIS[id].short} ×${ms[id]}`)));
            return kids;
          })(),
        };
      })(),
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
      // X-Ray Trust mode (checked by tools/check_trust.py)
      TRUST, TRUST_PY, TRUST_STEPS, TRUST_DEEP, trustCfg, trustMsg, trustLoadMsg,
      // DP Lab v2 (checked by tools/check_dp_lab.py)
      DP2, DPB, DPMIS, DP_SLOTS, DPPROBES, dpPretty, dpRun, dpTest, dpSuite, dpFirstWrong,
      // Greedy Lab v2 (checked by tools/check_greedy_lab.py)
      GRMIS, GT, GT_IDS, GPROOFS, GBEATS, GHONEST, grRng, grSuite, grRun, grHidden, grOrders, gtLost, gtCorrect, knapL, knapBest, fmtMoney, meetBrute, jumpRun, JUMP_PICK, KNAP_ORDER,
    },
  });
})();
