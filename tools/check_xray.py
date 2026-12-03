"""Verify Recursion X-Ray v2 content (site/js/views/range.js) by RUNNING Python — nothing here is typed by hand.

The lab's own data and logic are loaded from range.js through Node (its `_internals` export), and the lab's own
tracer (TRACER_PY, the code Pyodide runs in the browser) is executed here in CPython. Checks:

  [1] TRACES   every preset × every test entry: the JS simulator (used before Pyodide loads / from file://)
               produces exactly the CPython tracer's nodes, events (calls, returns, printed lines), result, stdout.
  [2] ORDER    output-order questions: the true option is the real printed output, and each wrong option is
               exactly what its misconception's MODEL PROGRAM prints (run here) — loop / no unwind / unwind
               order / base case — and differs from the truth.
  [3] RETURNS  return-value predictions: the truth is the real return; every model-tagged distractor equals that
               misconception's value computed independently from the real run; the combine text shown in the
               feedback (e.g. "2 + 4") evaluates to the real return.
  [4] DRILL    base-case drill: every item's answer is the real outcome of running the call (value or exception
               type + message); fix / redundant-case claims hold for n = 0..20.
  [5] UNFOLD   substitution traces: first line is the call, last line the result, every line in between
               evaluates (in CPython) to the same result, and each line is one rewrite away from the last.

    python tools/check_xray.py        (prints ALL OK, or exits 1 listing what failed)
"""
from __future__ import annotations

import ast
import contextlib
import io
import json
import re
import subprocess
import sys
import textwrap
from collections import Counter
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ROOT = Path(__file__).resolve().parents[1]
RANGE_JS = ROOT / "site" / "js" / "views" / "range.js"

# Load range.js in Node with the few OPT.util stubs it needs at load time. shuffle is the identity: the lab
# only shuffles options for display, so the checker sees them in their built order.
NODE = r"""
global.window = global;
global.location = { protocol: "file:" };
global.OPT = { util: { h: () => ({}), clamp: (x, a, b) => Math.max(a, Math.min(b, x)), lerp: (a, b, t) => a + (b - a) * t,
  fmtInt: (n) => String(Math.round(n)), shuffle: (a) => a.slice(), debounce: (f) => f,
  escape: (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]) },
  register(n, v) { global.VIEW = v; } };
require(process.argv[1]);
const I = VIEW._internals;
const out = { tracer: I.TRACER_PY, presets: [], drill: I.DRILL || null, models: Object.keys(I.MODELS) };
for (const p of I.PRESETS) {
  const runs = [];
  for (const entry of [p.entry].concat(p.tests || [])) {
    const raw = I.runSim(p, entry);
    if (raw.simError) { runs.push({ entry, simError: raw.simError }); continue; }
    const T = I.buildTrace(raw, "sim");
    T.pristine = true; T.entry = entry; T.args = I.parseEntry(entry).args;
    const run = { entry, raw, prints: T.prints.map((e) => ({ text: e.text, id: e.id, phase: e.phase })) };
    if (p.order) run.order = I.orderOptions(I.printLines(T), p.orderModels(T, T.args));
    run.pops = T.nodes
      .filter((n) => n.st === "ok" && n.ret && n.ret !== "None" && n.ret.length <= 16 && !n.ret.includes("…")) // = the lab's askable()
      .map((n) => ({ id: n.id, label: n.label, ret: n.ret, leaf: !n.kids.length,
        choices: I.popChoices(n, T, p, true), models: I.popModels(n, T, p, true), combine: I.combineText(n, p) }));
    const uf = I.unfoldTrace(T, p);
    if (uf) {
      run.unfold = uf.lines.map((l) => l.text);
      // the HTML shown is the same text plus highlight spans; strip tags + unescape and compare
      run.unfoldHtmlText = uf.lines.map((l) => l.html.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&"));
      run.unfoldAt = uf.at;
    }
    runs.push(run);
  }
  out.presets.push({ id: p.id, group: p.group || "classic", fn: p.fn, code: p.code, order: !!p.order, unfold: !!p.unfold, runs });
}
process.stdout.write(JSON.stringify(out));
"""
D = json.loads(subprocess.check_output(["node", "-e", NODE, str(RANGE_JS)], text=True, encoding="utf-8"))
PRESETS = {p["id"]: p for p in D["presets"]}

FAILS: list[str] = []
COUNT = Counter()


def check(cond: bool, what: str) -> bool:
    COUNT["checks"] += 1
    if not cond:
        FAILS.append(what)
    return cond


# ---------------------------------------------------------------- the lab's tracer, in CPython
TRACER: dict = {}
exec(D["tracer"], TRACER)


def trace(code: str, entry: str) -> dict:
    return json.loads(TRACER["_opt_run"](code, entry, json.dumps({"maxNodes": 400, "maxSteps": 400000})))


def stdout_of(code: str, entry: str) -> list[str]:
    """Plain CPython: exec the code, eval the entry, return the printed lines."""
    g: dict = {"__name__": "__main__"}
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        exec(compile(code, "<model>", "exec"), g)
        eval(entry, g)
    return out.getvalue().splitlines()


def outcome(code: str, call: str) -> tuple[str, str]:
    """('value', repr) or (exception type, message) for running `call` after `code`."""
    g: dict = {"__name__": "__main__"}
    exec(compile(code, "<drill>", "exec"), g)
    try:
        return "value", repr(eval(call, g))
    except Exception as e:  # noqa: BLE001 - the drill is about which exception
        return type(e).__name__, str(e)


PY = {}  # (preset, entry) -> CPython trace


# ================================================================ [1] TRACES: simulator == CPython tracer
for p in D["presets"]:
    for r in p["runs"]:
        key = (p["id"], r["entry"])
        if not check("simError" not in r, f"[1] {key}: the simulator refused its own test entry: {r.get('simError')}"):
            continue
        py = trace(p["code"], r["entry"])
        PY[key] = py
        sim = r["raw"]
        check(py["error"] is None and not py["aborted"], f"[1] {key}: CPython run failed: {py['error']}")
        for field in ("nodes", "events", "result", "stdout", "calls", "maxDepth", "truncated"):
            check(py[field] == sim[field], f"[1] {key}: {field} differs\n      cpython {str(py[field])[:300]}\n      sim     {str(sim[field])[:300]}")
        COUNT["traces"] += 1
# the tracer must not draw dunder plumbing (Node.__init__ / __repr__)
check(not any(n[2].startswith("__") for n in PY[("depth", "depth(root)")]["nodes"]), "[1] depth(root): a dunder method was drawn as a call")
check(all(e[0] != 4 for k, t in PY.items() for e in t["events"] if not PRESETS[k[0]]["order"]), "[1] a preset without prints recorded a print event")


# ================================================================ [2] ORDER: each wrong option = its model program's output
def dedent(s: str) -> str:
    return textwrap.dedent(s).strip("\n")


def without_line(code: str, needle: str) -> str:
    lines = code.split("\n")
    hit = [i for i, l in enumerate(lines) if needle in l]
    assert len(hit) == 1, f"model mutation: {needle!r} found {len(hit)}×"
    return "\n".join(l for i, l in enumerate(lines) if i != hit[0])


UNWIND = PRESETS["unwind"]["code"]
UNDO = PRESETS["undo"]["code"]
MODEL_PROGRAMS = {
    "unwind": {
        # LOOP: each call does ALL its work before the next call starts (no pausing)
        "loop": dedent('''
            def countdown(n):
                for k in range(n, 0, -1):
                    print("down", k)
                    print("up", k)
                print("liftoff")
        '''),
        # NO UNWIND: the line after the recursive call never runs
        "active": without_line(UNWIND, 'print("up", n)'),
        # WRONG UNWIND ORDER: the return trip resumes the OLDEST frame first
        "order": dedent('''
            def countdown(n):
                def down(k):
                    if k == 0:
                        print("liftoff")
                        return
                    print("down", k)
                    down(k - 1)
                down(n)
                for k in range(n, 0, -1):
                    print("up", k)
        '''),
    },
    "undo": {
        # NO UNWIND: the undo after the call never runs (path only grows)
        "active": without_line(UNDO, "path.pop()"),
        # WRONG UNWIND ORDER: the oldest open decision is revisited first (the first element varies fastest)
        "order": dedent('''
            def subsets(nums):
                def explore(i, chosen):
                    if i < 0:
                        print([x for x, c in zip(nums, chosen) if c])
                        return
                    chosen[i] = True
                    explore(i - 1, chosen)
                    chosen[i] = False
                    explore(i - 1, chosen)
                explore(len(nums) - 1, [False] * len(nums))
        '''),
        # BASE-CASE BLIND SPOT: the degenerate (empty) subset is never reported
        "base": UNDO.replace("            print(path)", "            if path:\n                print(path)", 1),
    },
}
for pid, progs in MODEL_PROGRAMS.items():
    p = PRESETS[pid]
    check(p["order"], f"[2] {pid}: expected an ORDER preset")
    for r in p["runs"]:
        key = (pid, r["entry"])
        truth = stdout_of(p["code"], r["entry"])
        check(truth == [x["text"] for x in r["prints"]], f"[2] {key}: printed lines differ from CPython")
        opts = r.get("order")
        if opts is None:
            # skipped only when fewer than two distinct wrong options exist — confirm that
            distinct = {tuple(stdout_of(code, r["entry"])) for code in progs.values()} - {tuple(truth)} - {()}
            check(len(distinct) < 2, f"[2] {key}: no ORDER question, but {len(distinct)} distinct wrong options exist")
            continue
        COUNT["order questions"] += 1
        check(opts[0]["ok"] and opts[0]["lines"] == truth and opts[0]["m"] is None, f"[2] {key}: the true option isn't the real output")
        seen = set()
        for o in opts:
            k = tuple(o["lines"])
            check(k not in seen, f"[2] {key}: duplicate option {o['lines']}")
            seen.add(k)
        for o in opts[1:]:
            m = o["m"]
            check(not o["ok"] and m in progs, f"[2] {key}: wrong option without a known model: {o}")
            if m in progs:
                model_out = stdout_of(progs[m], r["entry"])
                check(o["lines"] == model_out, f"[2] {key}: {m} option {o['lines']} but the model program prints {model_out}")
                check(o["lines"] != truth, f"[2] {key}: {m} option equals the truth")
                COUNT["order distractors"] += 1
        check(3 <= len(opts) <= 4, f"[2] {key}: {len(opts)} options")


# ================================================================ [3] RETURNS: truth + model-tagged distractors
def kids_of(t: dict) -> dict[int, list[list]]:
    by: dict[int, list[list]] = {}
    for n in t["nodes"]:
        by.setdefault(n[1], []).append(n)
    return by


def leaves_under(nid: int, kids: dict) -> list[list]:
    out, st = [], list(kids.get(nid, []))
    while st:
        n = st.pop()
        if kids.get(n[0]):
            st.extend(kids[n[0]])
        else:
            out.append(n)
    return out


def safe_eval(expr: str) -> object:
    """Evaluate a combine/unfold line: ints, + * max, ² → **2. Calls are resolved by the caller's namespace."""
    return eval(expr.replace("²", "**2"), {"__builtins__": {"max": max}})


for p in D["presets"]:
    for r in p["runs"]:
        key = (p["id"], r["entry"])
        t = PY.get(key)
        if not t:
            continue
        nodes = {n[0]: n for n in t["nodes"]}
        kids = kids_of(t)
        root = t["nodes"][0]
        for q in r["pops"]:
            n = nodes[q["id"]]
            check(q["ret"] == n[5] and q["label"] == f"{n[2]}({', '.join(n[3])})", f"[3] {key} {q['label']}: truth {q['ret']} vs CPython {n[5]}")
            ch = q["choices"]
            vals = [c["v"] for c in ch]
            check(ch[0]["v"] == n[5] and ch[0]["m"] is None, f"[3] {key} {q['label']}: first choice isn't the truth")
            check(len(set(vals)) == len(vals) == 4, f"[3] {key} {q['label']}: choices {vals}")
            if q["combine"] is not None:
                check(str(safe_eval(q["combine"])) == n[5], f"[3] {key} {q['label']}: combine {q['combine']!r} != {n[5]}")
                COUNT["combine texts"] += 1
            if q["leaf"]:
                continue
            COUNT["return questions"] += 1
            ks = kids.get(n[0], [])
            for c in ch[1:]:
                m, v = c["m"], c["v"]
                if m is None:
                    continue
                check(v != n[5], f"[3] {key} {q['label']}: {m} distractor equals the truth")
                if m == "active":  # its call's value passed up unchanged (the combine after the call skipped)
                    want = str(max(int(k[5]) for k in ks)) if p["id"] == "depth" else ks[0][5]
                elif m == "retval":  # the base case's real value, straight up (fib's base cases return 0 and 1: either)
                    leaf_vals = Counter(l[5] for l in leaves_under(n[0], kids) if l[6] == "ok" and l[5] != "None")
                    top = max(leaf_vals.values())
                    want = v if leaf_vals.get(v) == top else leaf_vals.most_common(1)[0][0]
                elif m == "loop":  # the answer "built on the way down"
                    if p["id"] == "sum":
                        allv, mine = ast.literal_eval(root[3][0]), ast.literal_eval(n[3][0])
                        want = str(sum(allv[: len(allv) - len(mine) + 1]))
                    elif p["id"] == "depth":
                        want = str(n[7])  # this node's level, counted from the root
                    else:
                        want = None
                else:
                    want = None
                check(want is not None and v == want, f"[3] {key} {q['label']}: {m} distractor {v} but the model gives {want}")
                COUNT["return distractors"] += 1
        # return-phase presets: on the default entry at least 2 of the 3 wrong options are model-diagnostic
        # (tiny test inputs can make models coincide with the truth or each other; then at least 1)
        if p["group"] == "return":
            need = 2 if r is p["runs"][0] else 1
            for q in r["pops"]:
                if not q["leaf"]:
                    tagged = [c for c in q["choices"][1:] if c["m"]]
                    check(len(tagged) >= need, f"[3] {key} {q['label']}: only {len(tagged)} model-tagged distractors")
# base values are real: run the base cases themselves
check(stdout_of(PRESETS["sum"]["code"] + "\nprint(total([]))", "None") == ["0"], "[3] total([]) isn't 0")
check(stdout_of(PRESETS["depth"]["code"] + "\nprint(depth(None))", "None") == ["0"], "[3] depth(None) isn't 0")


# ================================================================ [4] DRILL: every answer is the real outcome
def calls_and_values(code: str, fn: str, ns: range) -> list[tuple[object, int]]:
    """(value or exception name, number of calls to fn) for fn(n), n in ns."""
    out = []
    for n in ns:
        g: dict = {}
        exec(compile(code, "<drill>", "exec"), g)
        cnt = [0]

        def tr(frame, event, arg):
            if event == "call" and frame.f_code.co_name == fn:
                cnt[0] += 1
            return None

        sys.settrace(tr)
        try:
            v: object = g[fn](n)
        except Exception as e:  # noqa: BLE001
            v = type(e).__name__
        finally:
            sys.settrace(None)
        out.append((v, cnt[0]))
    return out


DRILL = D["drill"] or []
check(len(DRILL) >= 4, "[4] the drill has fewer than 4 functions")
covered = set()
for rnd in DRILL:
    for it in rnd["items"]:
        where = f"[4] {rnd['id']}: {it['call']}"
        vals = [o["v"] for o in it["options"]]
        check(len(vals) == 4 and len(set(vals)) == 4, f"{where}: options {vals}")
        check(vals.count(it["answer"]) == 1, f"{where}: the answer appears {vals.count(it['answer'])}× among the options")
        check(all(o.get("m") in (None, *D["models"]) for o in it["options"]), f"{where}: unknown misread tag")
        check(all(o.get("m") is None for o in it["options"] if o["v"] == it["answer"]), f"{where}: the right answer carries a misread tag")
        check(sum(1 for o in it["options"] if o["v"] != it["answer"] and o.get("m")) >= 2, f"{where}: fewer than 2 wrong options name a misread")
        kind = it.get("kind")
        if kind is None:
            typ, msg = outcome(rnd["code"], it["call"])
            real = msg if typ == "value" else typ
            check(real == it["answer"], f"{where}: the drill says {it['answer']} but CPython gives {real} ({msg})")
            if typ != "value":
                check(it.get("msg") == msg, f"{where}: message {it.get('msg')!r} but CPython says {msg!r}")
            covered.add(it["edge"])
            COUNT["drill calls"] += 1
        elif kind == "fix":
            import math

            passing = []
            for o in it["options"]:
                res = calls_and_values(o["code"], "fact", range(0, 21))
                if all(v == math.factorial(n) for n, (v, _) in enumerate(res)):
                    passing.append(o["v"])
                # each wrong fix's note states what it does — check that claim
                if o["v"] == "if n == 1: return 1":
                    check(res[0][0] == "RecursionError" and all(v == math.factorial(n) for n, (v, _) in enumerate(res) if n), f"{where}: '{o['v']}' claim")
                if o["v"] in ("if n == 0: return 0", "if n < 0: return 1"):
                    check(all(v == 0 for v, _ in res), f"{where}: '{o['v']}' should make every answer 0, got {[v for v, _ in res][:6]}")
            check(passing == [it["answer"]], f"{where}: correct fixes {passing}, drill says {it['answer']!r}")
            COUNT["drill fixes"] += 1
        elif kind == "same":
            code = rnd["code"]
            lines = code.split("\n")
            i = next(k for k, l in enumerate(lines) if l.strip().startswith("if n == 1"))
            trimmed = "\n".join(lines[:i] + lines[i + 2 :])  # the case and its return
            a, b = calls_and_values(code, "fact", range(0, 21)), calls_and_values(trimmed, "fact", range(0, 21))
            check([v for v, _ in a] == [v for v, _ in b], f"{where}: deleting the case changes answers")
            check(all(cb - ca == (1 if n else 0) for n, ((_, ca), (_, cb)) in enumerate(zip(a, b))), f"{where}: call counts {[(ca, cb) for (_, ca), (_, cb) in zip(a, b)][:6]}")
            check(it["answer"].startswith("Nothing breaks"), f"{where}: answer {it['answer']!r}")
            # the wrong claims really are wrong once the case is gone
            check(outcome(trimmed, "fact(1)") == ("value", "1"), f"{where}: fact(1) after deleting")
            check(outcome(trimmed, "fact(0)") == ("value", "1"), f"{where}: fact(0) after deleting")
            check(outcome(trimmed, "fact(5)") == ("value", "120"), f"{where}: fact(5) after deleting")
            COUNT["drill claims"] += 1
        else:
            check(False, f"{where}: unknown kind {kind}")
# the degenerate inputs the research names are all covered
for edge in ("EMPTY LIST", "ONE ITEM", "ZERO", "ONE", "SINGLE NODE", "ONE CHILD", "EMPTY TREE"):
    check(edge in covered, f"[4] no drill item for the {edge} edge")
# the misread modal's base-case example reuses a drill item: make sure it exists
check(any(it["call"] == "fact(0)" and it["answer"] == "RecursionError" for r in DRILL if r["id"] == "miss0" for it in r["items"]), "[4] miss0 fact(0) example missing")
check(sum(len(r["items"]) for r in DRILL) == 11, "[4] DRILL_TOTAL changed — update the hub/intro copy if intended")


# ================================================================ [5] UNFOLD: every line is the same value, one rewrite apart
def unfold_env(p: dict) -> tuple[dict, callable]:
    g: dict = {"__name__": "__main__"}
    exec(compile(p["code"], "<unfold>", "exec"), g)
    fix = lambda s: s.replace("²", "**2")  # noqa: E731
    if p["id"] == "depth":  # Node(k) in a label means THAT node of the preset's tree, not a fresh childless one
        nodes, st = {}, [g["root"]]
        while st:
            n = st.pop()
            if n is not None:
                check(n.val not in nodes, "[5] depth: node values must be unique for the unfold check")
                nodes[n.val] = n
                st += [n.left, n.right]
        g["__N"] = nodes
        fix = lambda s: re.sub(r"Node\((\d+)\)", r"__N[\1]", s.replace("²", "**2"))  # noqa: E731
    return g, fix


for p in D["presets"]:
    for r in p["runs"]:
        key = (p["id"], r["entry"])
        t = PY.get(key)
        if not t:
            continue
        if not p["unfold"]:
            check("unfold" not in r, f"[5] {key}: an UNFOLD appeared for a preset without one")
            continue
        if not check("unfold" in r, f"[5] {key}: pure preset without an UNFOLD"):
            continue
        lines = r["unfold"]
        root = t["nodes"][0]
        result = t["result"]
        check(lines[0] == f"{root[2]}({', '.join(root[3])})", f"[5] {key}: first line {lines[0]!r}")
        check(lines[-1] == result, f"[5] {key}: last line {lines[-1]!r} but the result is {result}")
        check(r["unfoldHtmlText"] == lines, f"[5] {key}: the highlighted HTML doesn't spell the same lines")
        g, fix = unfold_env(p)
        for ln in lines:
            try:
                v = eval(fix(ln), g)
            except Exception as e:  # noqa: BLE001
                v = f"{type(e).__name__}: {e}"
            check(str(v) == result, f"[5] {key}: {ln!r} evaluates to {v}, not {result}")
            COUNT["unfold lines"] += 1
        # one line per rewrite: each call with calls expands once and collapses once, each base case collapses once
        has_kids = {n[1] for n in t["nodes"]}
        internal = sum(1 for n in t["nodes"] if n[0] in has_kids)
        leaves = len(t["nodes"]) - internal
        check(len(lines) == 1 + 2 * internal + leaves, f"[5] {key}: {len(lines)} lines, expected {1 + 2 * internal + leaves}")
        check(len(set(lines)) == len(lines), f"[5] {key}: a line repeats")
        check(len(r["unfoldAt"]) == len(t["events"]) + 1 and r["unfoldAt"][-1] == len(lines) - 1 and r["unfoldAt"] == sorted(r["unfoldAt"]), f"[5] {key}: step → line map")
        COUNT["unfolds"] += 1


# ================================================================ report
print(f"[1] traces: {COUNT['traces']} preset runs, simulator == CPython tracer")
print(f"[2] order: {COUNT['order questions']} questions, {COUNT['order distractors']} distractors each matching its model program")
print(f"[3] returns: {COUNT['return questions']} questions, {COUNT['return distractors']} model distractors, {COUNT['combine texts']} combine texts")
print(f"[4] drill: {len(DRILL)} functions · {COUNT['drill calls']} calls run, {COUNT['drill fixes']} fix question, {COUNT['drill claims']} redundant-case claim (n = 0..20)")
print(f"[5] unfold: {COUNT['unfolds']} substitution traces, {COUNT['unfold lines']} lines each evaluated in CPython")
if FAILS:
    print(f"\n{len(FAILS)} FAILED of {COUNT['checks']} checks:")
    for f in FAILS:
        print("  ✗", f)
    sys.exit(1)
print(f"\nALL OK ({COUNT['checks']} checks)")
