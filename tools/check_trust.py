"""Verify Recursion X-Ray TRUST MODE (site/js/views/range.js) by RUNNING its judge — nothing here is typed by hand.

The Trust items, the judge's Python source (TRUST_PY, the exact text Pyodide runs in the browser) and the verdict
messages (trustMsg) are loaded from range.js through Node (its `_internals` export). The judge then runs here in
CPython. Checks:

  [1] DATA      every item pairs with an X-Ray preset; its inputs are Python literals that round-trip through
                repr(), are sorted smallest first, sit inside the function's domain, and are closed under the
                recursion (each sealed call's smaller input is itself an input), so trusting every part on these
                inputs is a real induction; 3-4 distinct options per part, at least one of them right.
  [2] ORACLE    each item's oracle (the sealed box's answers) equals an independent brute force, on every input
                and on extra random ones.
  [3] CANON     the canonical base case + combine pass (a), (b) and the full run on every input; assembled into
                one function it passes Write too, and really recurses.
  [4] OPTIONS   every right option passes its part (and every right x right pair passes the full run); every
                wrong option fails its part on exactly the input it states (fail.at) for the reason it states
                (fail.kind); its `why` names that input; its misread tag is a real model.
  [5] VARIANTS  typed answers the item lists as accepted pass; the listed rejects fail as stated.
  [6] MESSAGES  the plain-words message the UI shows (trustMsg) for every verdict above names the failing call
                and never prints undefined / null / NaN.
  [7] WRITE     Write mode: the canonical function passes; a non-recursive one is refused (notrec); syntax errors,
                crashes and infinite loops report the learner's own line numbers; a missing base case is caught.
  [8] PRESETS   the paired preset's code (what TRACE runs) computes the oracle's answer on every input and uses
                the same function name, so Trace, Trust and Write are one function.
  [9] LIMITS    the step and depth limits in JS match TRUST_PY; TRUST_PY runs as __main__ (stdin -> one JSON line).

    python tools/check_trust.py        (prints ALL OK, or exits 1 listing what failed)
"""
from __future__ import annotations

import ast
import json
import random
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ROOT = Path(__file__).resolve().parents[1]
RANGE_JS = ROOT / "site" / "js" / "views" / "range.js"

STUBS = r"""
global.window = global;
global.location = { protocol: "file:" };
global.OPT = { util: { h: () => ({}), clamp: (x, a, b) => Math.max(a, Math.min(b, x)), lerp: (a, b, t) => a + (b - a) * t,
  fmtInt: (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","), shuffle: (a) => a.slice(), debounce: (f) => f,
  escape: (s) => String(s) },
  register(n, v) { global.VIEW = v; } };
require(process.argv[1]);
const I = VIEW._internals;
"""
LOAD = STUBS + r"""
const out = {
  py: I.TRUST_PY, steps: I.TRUST_STEPS, deep: I.TRUST_DEEP, models: Object.keys(I.MODELS),
  presets: Object.fromEntries(I.PRESETS.map((p) => [p.id, { fn: p.fn, code: p.code }])),
  items: I.TRUST.map((T) => ({ T, cfg: I.trustCfg(T, "trust").item })),
};
process.stdout.write(JSON.stringify(out));
"""
# second pass: render the UI's message for each verdict (stdin: [[item id, part, verdict], ...])
MSGS = STUBS + r"""
let buf = "";
process.stdin.on("data", (d) => (buf += d));
process.stdin.on("end", () => {
  const rows = JSON.parse(buf);
  const out = rows.map(([id, part, v]) => {
    const T = I.TRUST.find((x) => x.id === id);
    if (part === "load") { const m = I.trustLoadMsg(T, v.err); return m.head + " | " + m.text; }
    return I.trustMsg(T, part, v);
  });
  process.stdout.write(JSON.stringify(out));
});
"""

D = json.loads(subprocess.check_output(["node", "-e", LOAD, str(RANGE_JS)], text=True, encoding="utf-8"))
FAILS: list[str] = []
COUNT = Counter()
MESSAGES: list[tuple[str, str, dict, str]] = []  # (item id, part, verdict, what must appear in the message)


def check(cond: bool, what: str) -> bool:
    COUNT["checks"] += 1
    if not cond:
        FAILS.append(what)
    return cond


# ---------------------------------------------------------------- the judge, in CPython
JUDGE: dict = {"__name__": "check_trust"}
exec(compile(D["py"], "trust_judge.py", "exec"), JUDGE)
MAIN = JUDGE["_trust_main"]


def judge(cfg_item: dict, **parts) -> dict:
    return MAIN(dict({"mode": "trust", "item": cfg_item}, **parts))


def write(cfg_item: dict, code: str) -> dict:
    return MAIN({"mode": "write", "item": cfg_item, "code": code})


def call(T: dict, lit: str) -> str:
    return f"{T['fn']}({lit})"


def expect_msg(T: dict, part: str, v: dict) -> None:
    """Queue the UI's message for this verdict; it must name the failing call when there is one."""
    MESSAGES.append((T["id"], part, v, call(T, v["at"]) if v.get("at") is not None else ""))


def assembled(T: dict, cond: str, ret: str, comb: str) -> str:
    src = f"def {T['fn']}({', '.join(T['params'])}):\n    if {cond}:\n        return {ret}\n"
    for b in T["boxes"]:
        src += f"    {b['v']} = {b['call']}\n"
    return src + f"    return {comb}\n"


# ---------------------------------------------------------------- independent brute forces (no recursion tricks)
def bf_sum(nums):
    t = 0
    for x in nums:
        t = t + x
    return t


def bf_largest(nums):
    best = nums[0]
    for x in nums:
        if x > best:
            best = x
    return best


def bf_rev(s):
    out = ""
    for ch in s:
        out = ch + out
    return out


def bf_depth(node):
    best, stack = 0, [(node, 1)] if node is not None else []
    while stack:
        n, d = stack.pop()
        best = max(best, d)
        stack += [(k, d + 1) for k in (n.left, n.right) if k is not None]
    return best


def bf_fib(n):
    f = [0, 1]
    while len(f) <= n:
        f.append(f[-1] + f[-2])
    return f[n]


def bf_power(x, n):
    p = 1
    for _ in range(n):
        p *= x
    return p


BRUTE = {"sum": bf_sum, "largest": bf_largest, "rev": bf_rev, "depth": bf_depth, "fib": bf_fib, "power": bf_power}


def random_inputs(tid: str, ns: dict, rnd: random.Random) -> list[tuple]:
    out = []
    for _ in range(60):
        if tid == "sum":
            out.append(([rnd.randint(-9, 9) for _ in range(rnd.randint(0, 7))],))
        elif tid == "largest":
            out.append(([rnd.randint(-9, 9) for _ in range(rnd.randint(1, 7))],))
        elif tid == "rev":
            out.append(("".join(rnd.choice("abcxyz") for _ in range(rnd.randint(0, 7))),))
        elif tid == "fib":
            out.append((rnd.randint(0, 25),))
        elif tid == "power":
            out.append((rnd.randint(-5, 5), rnd.randint(0, 12)))
        elif tid == "depth":
            def grow(d):
                if d == 0 or rnd.random() < 0.3:
                    return None
                return ns["Node"](rnd.randint(1, 9), grow(d - 1), grow(d - 1))
            out.append((grow(5),))
    return out


def shape(v) -> str:
    """A tree's shape with the values blanked (closure is about structure); other values as their repr."""
    if v is not None and type(v).__name__ == "Node":
        return f"N({shape(v.left)},{shape(v.right)})"
    return repr(v)


# ================================================================ per item
seen_ids = set()
for entry in D["items"]:
    T, C = entry["T"], entry["cfg"]
    tid = T["id"]
    where = f"[{tid}]"
    check(tid not in seen_ids, f"{where} duplicate id")
    seen_ids.add(tid)
    P = JUDGE["_prep"](C)
    ns = P["ns"]

    # ------------------------------------------------------------ [1] DATA
    pre = D["presets"].get(tid)
    check(pre is not None, f"[1] {where} no X-Ray preset with this id (TRACE needs one)")
    lits = T["inputs"]
    check(len(lits) >= 8 and len(set(lits)) == len(lits), f"[1] {where} needs 8+ distinct inputs, has {len(lits)}")
    sizes = []
    for lit in lits:
        args = JUDGE["_args"](P, lit)
        check(", ".join(repr(a) for a in args) == lit, f"[1] {where} input {lit!r} doesn't round-trip through repr ({args!r})")
        check(bool(P["dom"](*args)), f"[1] {where} input {lit} is outside the domain")
        sizes.append(P["size"](*args))
    check(sizes == sorted(sizes), f"[1] {where} inputs aren't smallest first: sizes {sizes}")
    shapes = {", ".join(shape(a) for a in JUDGE["_args"](P, lit)) for lit in lits}
    for lit in lits:
        env = JUDGE["_env"](P, JUDGE["_args"](P, lit))
        if eval(P["canon"], env):
            continue
        for b in P["boxes"]:
            sub = eval(b["args"], env)
            check(", ".join(shape(a) for a in sub) in shapes, f"[1] {where} not closed: {call(T, lit)} calls {T['fn']}{sub!r}, which isn't an input")
    check(set(T.get("say", {})) <= set(lits), f"[1] {where} 'say' names a non-input: {set(T.get('say', {})) - set(lits)}")
    for b in T["boxes"]:
        node = ast.parse(b["call"], mode="eval").body
        check(isinstance(node, ast.Call) and getattr(node.func, "id", None) == T["fn"], f"[1] {where} box {b['call']!r} must call {T['fn']}")
        check(b["v"].isidentifier() and b.get("says"), f"[1] {where} box {b['v']!r} needs a name and a contract")
    for part, opts, key in (("base", T["baseOpts"], lambda o: (o["c"], o["r"])), ("comb", T["combOpts"], lambda o: o["v"])):
        keys = [key(o) for o in opts]
        check(3 <= len(opts) <= 4 and len(set(keys)) == len(keys), f"[1] {where} {part}: needs 3-4 distinct options, has {keys}")
        check(any(not o.get("fail") for o in opts), f"[1] {where} {part}: no right option")
        for o in opts:
            check(o.get("m") in (None, *D["models"]), f"[1] {where} {part} {key(o)!r}: unknown misread tag {o.get('m')!r}")
            check(bool(o.get("fail")) == bool(o.get("why")), f"[1] {where} {part} {key(o)!r}: a wrong option needs a why (and a right one none)")
    check((T["base"][0], T["base"][1]) in [(o["c"], o["r"]) for o in T["baseOpts"] if not o.get("fail")], f"[1] {where} the canonical base case isn't a right option")
    check(T["comb"] in [o["v"] for o in T["combOpts"] if not o.get("fail")], f"[1] {where} the canonical combine isn't a right option")
    COUNT["items"] += 1

    # ------------------------------------------------------------ [2] ORACLE == brute force
    brute = BRUTE.get(tid)
    if check(brute is not None, f"[2] {where} no brute force in the checker"):
        rnd = random.Random(7)
        cases = [JUDGE["_args"](P, lit) for lit in lits] + random_inputs(tid, ns, rnd)
        for args in cases:
            check(P["want"](*args) == brute(*args), f"[2] {where} oracle {P['want'](*args)!r} != brute force {brute(*args)!r} on {args!r}")
            COUNT["oracle runs"] += 1

    # ------------------------------------------------------------ [3] CANON
    cond, ret, comb = T["base"][0], T["base"][1], T["comb"]
    v = judge(C, cond=cond, ret=ret, comb=comb)
    check(v.get("base", {}).get("ok") is True, f"[3] {where} canonical base fails: {v.get('base')}")
    check(v.get("comb", {}).get("ok") is True, f"[3] {where} canonical combine fails: {v.get('comb')}")
    full = v.get("full", {})
    check(full.get("ok") is True and full.get("n") == full.get("total") == len(lits) and full.get("rec"), f"[3] {where} canonical full run: {full}")
    for part in ("base", "comb", "full"):
        expect_msg(T, part, v.get(part, {}))
    w = write(C, assembled(T, cond, ret, comb))
    check(w.get("ok") is True and w.get("rec") is True and w.get("n") == len(lits), f"[3] {where} canonical function fails Write: {w}")
    expect_msg(T, "write", w)

    # ------------------------------------------------------------ [4] OPTIONS
    ok_bases = [o for o in T["baseOpts"] if not o.get("fail")]
    ok_combs = [o for o in T["combOpts"] if not o.get("fail")]

    def says_input(o: dict) -> bool:
        at = o["fail"].get("at")
        if at is None:
            return True
        return call(T, at) in o["why"] or at in o["why"] or (T.get("say", {}).get(at) or "\0") in o["why"]

    for o in T["baseOpts"]:
        r = judge(C, cond=o["c"], ret=o["r"], comb=comb)["base"]
        name = f"[4] {where} base 'if {o['c']}: return {o['r']}'"
        if not o.get("fail"):
            check(r["ok"] is True, f"{name}: labelled right but fails: {r}")
            continue
        f = o["fail"]
        check(r["ok"] is False and r.get("kind") == f["kind"] and r.get("at") == f.get("at"), f"{name}: says it fails at {f.get('at')} ({f['kind']}), the judge says {r.get('at')} ({r.get('kind')})")
        check(says_input(o), f"{name}: its why doesn't name the input it fails on ({f.get('at')})")
        expect_msg(T, "base", r)
        COUNT["wrong options"] += 1
    for o in T["combOpts"]:
        r = judge(C, cond=cond, ret=ret, comb=o["v"])["comb"]
        name = f"[4] {where} combine {o['v']!r}"
        if not o.get("fail"):
            check(r["ok"] is True, f"{name}: labelled right but fails: {r}")
            continue
        f = o["fail"]
        check(r["ok"] is False and r.get("kind") == f["kind"] and r.get("at") == f.get("at"), f"{name}: says it fails at {f.get('at')} ({f['kind']}), the judge says {r.get('at')} ({r.get('kind')})")
        check(says_input(o), f"{name}: its why doesn't name the input it fails on ({f.get('at')})")
        expect_msg(T, "comb", r)
        COUNT["wrong options"] += 1
    for b in ok_bases:
        for c in ok_combs:
            r = judge(C, cond=b["c"], ret=b["r"], comb=c["v"])
            check(r["full"]["ok"] is True and r["full"]["n"] == len(lits), f"[4] {where} right options 'if {b['c']}: return {b['r']}' + {c['v']!r}: full run {r['full']}")
            COUNT["right pairs"] += 1
    # the two parts are judged independently: a base verdict never depends on the combine, and vice versa
    for o in T["baseOpts"]:
        a = judge(C, cond=o["c"], ret=o["r"], comb=T["combOpts"][0]["v"])["base"]
        b2 = judge(C, cond=o["c"], ret=o["r"], comb=T["combOpts"][-1]["v"])["base"]
        check(a == b2, f"[4] {where} base verdict for {o['c']!r} depends on the combine")
    for o in T["combOpts"]:
        a = judge(C, cond=T["baseOpts"][0]["c"], ret=T["baseOpts"][0]["r"], comb=o["v"])["comb"]
        b2 = judge(C, cond=T["baseOpts"][-1]["c"], ret=T["baseOpts"][-1]["r"], comb=o["v"])["comb"]
        check(a == b2, f"[4] {where} combine verdict for {o['v']!r} depends on the base case")

    # ------------------------------------------------------------ [5] VARIANTS
    acc = T.get("accept", {})
    for c2, r2 in acc.get("base", []):
        r = judge(C, cond=c2, ret=r2, comb=comb)
        check(r["base"]["ok"] and r["full"]["ok"], f"[5] {where} accepted base 'if {c2}: return {r2}' fails: {r['base']} / {r['full']}")
        COUNT["variants"] += 1
    for c2 in acc.get("comb", []):
        r = judge(C, cond=cond, ret=ret, comb=c2)
        check(r["comb"]["ok"] and r["full"]["ok"], f"[5] {where} accepted combine {c2!r} fails: {r['comb']} / {r['full']}")
        COUNT["variants"] += 1
    rej = T.get("reject", {})
    for x in rej.get("base", []):
        r = judge(C, cond=x["c"], ret=x["r"], comb=comb)["base"]
        check(not r["ok"] and r.get("kind") == x["kind"] and r.get("at") == x.get("at"), f"[5] {where} rejected base {x}: judge says {r}")
        expect_msg(T, "base", r)
        COUNT["variants"] += 1
    for x in rej.get("comb", []):
        r = judge(C, cond=cond, ret=ret, comb=x["v"])["comb"]
        check(not r["ok"] and r.get("kind") == x["kind"] and r.get("at") == x.get("at"), f"[5] {where} rejected combine {x}: judge says {r}")
        expect_msg(T, "comb", r)
        COUNT["variants"] += 1

    # ------------------------------------------------------------ [7] WRITE (per item: the cheat that never recurses)
    pl = ", ".join(T["params"])
    cheat = f"def {T['fn']}({pl}):\n    return _want({pl})\n"
    r = write(C, cheat)
    check(not r["ok"] and r.get("kind") == "notrec" and r["n"] == len(lits), f"[7] {where} a non-recursive solution isn't refused: {r}")
    expect_msg(T, "write", r)

    # ------------------------------------------------------------ [8] PRESET (Trace runs the same function)
    if pre:
        check(pre["fn"] == T["fn"], f"[8] {where} preset calls {pre['fn']}(), Trust calls {T['fn']}()")
        g: dict = {"__name__": "__main__"}
        exec(compile((T.get("setup") or "") + "\n" + pre["code"], "<preset>", "exec"), g)
        for lit in lits:
            args = JUDGE["_args"](P, lit)
            got = g[T["fn"]](*eval("(" + lit + ",)", g))
            check(got == P["want"](*args) and type(got) is type(P["want"](*args)), f"[8] {where} the preset's code gives {got!r} for {call(T, lit)}, the oracle {P['want'](*args)!r}")
            COUNT["preset runs"] += 1

# ================================================================ [7] WRITE: errors point at the learner's own lines
S = next(e for e in D["items"] if e["T"]["id"] == "sum")
ST, SC = S["T"], S["cfg"]
cases = [
    ("syntax", "def total(nums):\n    if not nums\n        return 0\n    return nums[0] + total(nums[1:])\n", lambda r: r.get("stage") == "load" and r["err"]["type"] == "SyntaxError" and r["err"]["line"] == 2),
    ("indent", "def total(nums):\n    if not nums:\n    return 0\n", lambda r: r.get("stage") == "load" and r["err"]["type"] == "IndentationError" and r["err"]["line"] == 3),
    ("crash line", "def total(nums):\n    if not nums:\n        return 0\n    x = nums[5]\n    return nums[0] + total(nums[1:])\n", lambda r: r.get("kind") == "crash" and r["at"] == "[7]" and r["err"]["type"] == "IndexError" and r["err"]["line"] == 4),
    ("loop", "def total(nums):\n    t = 0\n    while True:\n        t += 1\n", lambda r: r.get("kind") == "crash" and r["err"]["type"] == "StepLimit" and r["err"]["line"] in (3, 4)),
    ("no base", "def total(nums):\n    rest = total(nums[1:])\n    return nums[0] + rest\n", lambda r: r.get("kind") == "crash" and r["at"] == "[]" and r["err"]["type"] == "RecursionError" and r["err"]["line"] == 2),
    ("wrong name", "def tot(nums):\n    return 0\n", lambda r: r.get("stage") == "load" and r["err"]["type"] == "NameError"),
    ("top-level crash", "x = 1 / 0\n", lambda r: r.get("stage") == "load" and r["err"]["type"] == "ZeroDivisionError" and r["err"]["line"] == 1),
    ("helper recursion", "def total(nums):\n    def go(i):\n        if i == len(nums):\n            return 0\n        return nums[i] + go(i + 1)\n    return go(0)\n", lambda r: r.get("ok") is True and r.get("rec") is True),
    ("prints are ignored", "def total(nums):\n    print('hi', end='')\n    if not nums:\n        return 0\n    return nums[0] + total(nums[1:])\nprint(total([1, 2]))\n", lambda r: r.get("ok") is True),
    ("wrong value", "def total(nums):\n    if not nums:\n        return 0\n    return nums[0] * total(nums[1:])\n", lambda r: r.get("kind") == "wrong" and r["at"] == "[7]" and r["got"] == "0" and r["want"] == "7"),
]
for name, code, ok in cases:
    r = write(SC, code)
    check(ok(r), f"[7] write '{name}': {r}")
    MESSAGES.append(("sum", "load" if r.get("stage") == "load" else "write", r, call(ST, r["at"]) if r.get("at") else ""))
    COUNT["write cases"] += 1
# the Trust fields: a syntax error names its field; comments are fine (the template uses the parsed expression)
r = judge(SC, cond="not nums:", ret="0", comb="nums[0] + rest")
check(r.get("syntax", {}).get("part") == "cond", f"[7] a syntax error in the base condition isn't reported for that field: {r}")
r = judge(SC, cond="not nums  # empty", ret="0", comb="nums[0] + rest  # add")
check(r.get("full", {}).get("ok") is True, f"[7] a comment in a field breaks the full run: {r}")
r = judge(SC, cond="not nums", ret="0", comb="sum(1 for _ in iter(int, 1)) + rest")
check(r["comb"].get("err", {}).get("type") == "StepLimit", f"[7] an endless generator in the combine isn't stopped: {r['comb']}")
r = judge(SC, cond="rest == 0", ret="0", comb="nums[0] + rest")
check(r["base"].get("kind") == "cond" and r["base"]["err"]["type"] == "NameError", f"[7] the box used in the base case: {r['base']}")
expect_msg(ST, "base", r["base"])

# ================================================================ [6] MESSAGES (rendered by the page's own trustMsg)
rows = [[tid, part, v] for tid, part, v, _ in MESSAGES]
rendered = json.loads(subprocess.run(["node", "-e", MSGS, str(RANGE_JS)], input=json.dumps(rows), capture_output=True, text=True, encoding="utf-8", check=True).stdout)
for (tid, part, v, need), msg in zip(MESSAGES, rendered):
    check(bool(msg) and len(msg) > 20, f"[6] [{tid}] {part} {v}: empty message")
    check(not re.search(r"\b(undefined|null|NaN)\b|\[object", msg), f"[6] [{tid}] {part}: message prints a JS placeholder: {msg}")
    check(need in msg, f"[6] [{tid}] {part}: message doesn't name {need}: {msg}")
    if v.get("err", {}).get("line") and part == "write":
        check(f"line {v['err']['line']}" in msg, f"[6] [{tid}] write: message doesn't give the line number: {msg}")
    COUNT["messages"] += 1

# ================================================================ [9] LIMITS + the __main__ path
check(f"LIMIT = {D['steps']}" in D["py"] and f"DEEP = {D['deep']}" in D["py"], "[9] TRUST_STEPS / TRUST_DEEP differ from LIMIT / DEEP in TRUST_PY")
cfg = {"mode": "trust", "item": S["cfg"], "cond": "not nums", "ret": "0", "comb": "nums[0] + rest"}
p = subprocess.run([sys.executable, "-I", "-c", D["py"]], input=json.dumps(cfg), capture_output=True, text=True, encoding="utf-8")
try:
    last = json.loads(p.stdout.strip().split("\n")[-1])
except Exception:  # noqa: BLE001
    last = {}
check(last.get("full", {}).get("ok") is True, f"[9] TRUST_PY as __main__ didn't print a passing verdict: {p.stdout[-300:]} {p.stderr[-300:]}")

# ================================================================ report
print(f"[1] data: {COUNT['items']} items, inputs closed under the recursion, options well-formed")
print(f"[2] oracle: {COUNT['oracle runs']} runs equal an independent brute force")
print(f"[3] canon: every canonical base + combine passes (a), (b), the full run and Write")
print(f"[4] options: {COUNT['wrong options']} wrong options fail exactly where and why they say; {COUNT['right pairs']} right pairs pass the full run")
print(f"[5] variants: {COUNT['variants']} typed variants behave as listed")
print(f"[6] messages: {COUNT['messages']} verdicts rendered by trustMsg, each naming its failing call")
print(f"[7] write: {COUNT['write cases']} error cases report the learner's own lines")
print(f"[8] presets: {COUNT['preset runs']} preset runs equal the oracle")
if FAILS:
    print(f"\n{len(FAILS)} FAILED of {COUNT['checks']} checks:")
    for f in FAILS:
        print("  ✗", f)
    sys.exit(1)
print(f"\nALL OK ({COUNT['checks']} checks)")
