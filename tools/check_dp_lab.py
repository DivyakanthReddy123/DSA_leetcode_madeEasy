"""Verify DP Lab v2 content (site/js/views/range.js) by RUNNING Python — nothing here is typed by hand.

The lab's data and logic are loaded from range.js through Node (its `_internals` export). Every recipe piece carries
the Python text (`py`) that this checker runs; the browser runs the piece's JS twin. Checks:

  [1] ORACLES   each problem's test inputs (smallest first) are exactly the ones the checker builds; the lab's JS brute
                force, the Python brute force SHOWN in the lab (`bruteCode`) and an independent brute force here agree on
                every input; the lab's cell-by-cell truth tables (what each cell MEANS) match independent ones.
  [2] STATES    one right state per problem; every wrong state is tagged and its counterexample is real: what that state
                gives (computed here from its own definition) vs the question's answer on that input. The LCS pair
                counterexample (one index) is checked cell by cell.
  [3] RECIPES   every combination TRANSITION × BASE × ORDER × ANSWER, run by a Python interpreter of the same fill rules
                on the pieces' `py` text, gives the lab's exact verdict (first failing input, the value or the reason it
                stopped, the cells filled, the first wrong cell, the blamed piece). All-right combinations match the
                brute force on EVERY input; any wrong piece makes a combination fail; the blamed piece is always wrong.
  [4] PROBES    every probe's answer, and every number in its feedback, comes from running its code here.
  [5] TAGS      every tag is a known misconception; each question's answer appears once and carries no tag; every
                wrong option of a state, recipe piece or probe that names a misconception names a real one.

    python tools/check_dp_lab.py        (prints ALL OK, or exits 1 listing what failed)
    python tools/check_dp_lab.py X.js   (check a copy instead, e.g. a deliberately broken one)
"""
from __future__ import annotations

import io
import json
import math
import re
import subprocess
import sys
import textwrap
from collections import Counter
from contextlib import redirect_stdout
from functools import cache
from itertools import combinations, permutations, product
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
sys.setrecursionlimit(10000)
ROOT = Path(__file__).resolve().parents[1]
RANGE_JS = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "site" / "js" / "views" / "range.js"  # a path = check another copy (mutation tests)
INF = float("inf")

NODE = r"""
global.window = global;
global.location = { protocol: "file:" };
global.OPT = { util: { h: () => ({}), clamp: (x, a, b) => Math.max(a, Math.min(b, x)), lerp: (a, b, t) => a + (b - a) * t,
  fmtInt: (n) => String(Math.round(n)), shuffle: (a) => a.slice(), debounce: (f) => f,
  escape: (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]) },
  register(n, v) { global.VIEW = v; } };
require(process.argv[1]);
const I = VIEW._internals;
const out = { mis: Object.keys(I.DPMIS), misData: I.DPMIS, slots: I.DP_SLOTS.map((s) => s.id), probes: I.DPPROBES, problems: {}, dpIds: I.DP.map((p) => p.id) };
for (const pid of Object.keys(I.DP2)) {
  const V = I.DP2[pid];
  const { ins, want } = I.dpSuite(pid);
  const slots = {};
  for (const sl of I.DP_SLOTS) slots[sl.id] = V.slots[sl.id].map((o) => ({ id: o.id, py: o.py, t: o.t || null, ok: !!o.ok, m: o.m || null, why: o.why, pretty: I.dpPretty(o.py) }));
  const lists = I.DP_SLOTS.map((sl) => V.slots[sl.id]);
  const combos = [];
  const walk = (k, cur) => {
    if (k === lists.length) {
      const pick = {};
      I.DP_SLOTS.forEach((sl, j) => (pick[sl.id] = cur[j]));
      const r = I.dpTest(pid, pick);
      const c = { ids: cur.map((o) => o.id), ok: r.ok, total: r.total };
      if (!r.ok) Object.assign(c, { k: r.k, v: r.out.err ? null : r.out.v, err: r.out.err || null, diag: r.diag, blame: r.blame, ans: r.out.ans || [], grid: r.out.grid, base: r.out.base, seq: r.out.seq, want: r.want });
      combos.push(c);
      return;
    }
    for (const o of lists[k]) walk(k + 1, cur.concat([o]));
  };
  walk(0, []);
  out.problems[pid] = { ins, want, truth: ins.map((x) => V.truth(x)), dims: ins.map((x) => V.dims(x)), slots, combos, states: V.states, bruteCode: V.bruteCode, one: V.one, idx: V.idx, lhs: V.lhs, domain: V.domain };
}
process.stdout.write(JSON.stringify(out, (k, v) => (v === Infinity ? "INF" : v === undefined ? null : v)));
"""


def unjson(x):
    if x == "INF":
        return INF
    if isinstance(x, list):
        return [unjson(v) for v in x]
    if isinstance(x, dict):
        return {k: unjson(v) for k, v in x.items()}
    return x


D = unjson(json.loads(subprocess.check_output(["node", "-e", NODE, str(RANGE_JS)], text=True, encoding="utf-8")))
FAILS: list[str] = []
COUNT = Counter()


def check(cond: bool, what: str) -> bool:
    COUNT["checks"] += 1
    if not cond:
        FAILS.append(what)
    return bool(cond)


# ================================================================ independent brute forces (by definition)
def ways_to(n: int) -> int:
    """sequences of 1- and 2-steps that land exactly on n"""
    return sum(1 for k in range(n + 1) for s in product((1, 2), repeat=k) if sum(s) == n)


def fewest_moves(n: int) -> int:
    return min(k for k in range(n + 1) for s in product((1, 2), repeat=k) if sum(s) == n)


def rob_best(nums: list[int]) -> int:
    n = len(nums)
    return max(sum(nums[i] for i in S) for k in range(n + 1) for S in combinations(range(n), k) if all(b - a > 1 for a, b in zip(S, S[1:])))


def coin_plans(coins: list[int], a: int) -> list[tuple]:
    """every multiset of coins (as a count per coin) that adds up to a"""
    return [cnt for cnt in product(*[range(a // c + 1) for c in coins]) if sum(k * c for k, c in zip(cnt, coins)) == a]


def coin_min(coins: list[int], a: int) -> float:
    plans = coin_plans(coins, a)
    return min(sum(p) for p in plans) if plans else INF


def paths_to(m: int, n: int) -> int:
    """walk every right/down string and keep those that stay on the grid and end in the corner"""
    cnt = 0
    for seq in product("RD", repeat=(m - 1) + (n - 1)):
        r = c = 0
        ok = True
        for s in seq:
            r, c = (r, c + 1) if s == "R" else (r + 1, c)
            ok = ok and r < m and c < n
        cnt += ok and (r, c) == (m - 1, n - 1)
    return cnt


def is_subseq(s: str, t: str) -> bool:
    it = iter(t)
    return all(ch in it for ch in s)


def lcs_len(a: str, b: str) -> int:
    return max(k for k in range(len(a) + 1) for idx in combinations(range(len(a)), k) if is_subseq("".join(a[i] for i in idx), b))


def inputs(pid: str) -> list[dict]:
    if pid == "climb":
        return [{"n": n} for n in range(1, 13)]
    if pid == "robber":
        return [{"nums": list(t)} for n in range(2, 7) for t in product((1, 2, 3), repeat=n)]
    if pid == "coin":
        return [{"coins": list(cs), "amount": a} for a in range(1, 11) for k in range(1, 4) for cs in combinations(range(1, 6), k)]
    if pid == "paths":
        return [{"m": m, "n": s - m} for s in range(2, 13) for m in range(1, 7) if 1 <= s - m <= 6]
    ws = ["".join(t) for L in range(1, 4) for t in product("AB", repeat=L)]
    return [{"A": a, "B": b} for tot in range(2, 7) for a in ws for b in ws if len(a) + len(b) == tot]


def brute(pid: str, I: dict) -> float:
    return {"climb": lambda: ways_to(I["n"]), "robber": lambda: rob_best(I["nums"]), "coin": lambda: coin_min(I["coins"], I["amount"]),
            "paths": lambda: paths_to(I["m"], I["n"]), "lcs": lambda: lcs_len(I["A"], I["B"])}[pid]()


def truth_table(pid: str, I: dict) -> list[list]:
    """what each cell MEANS, cell by cell, by brute force (= the right state's definition)"""
    if pid == "climb":
        return [[ways_to(i) for i in range(I["n"] + 1)]]
    if pid == "robber":
        return [[rob_best(I["nums"][: i + 1]) for i in range(len(I["nums"]))]]
    if pid == "coin":
        return [[coin_min(I["coins"], a) for a in range(I["amount"] + 1)]]
    if pid == "paths":
        return [[paths_to(r + 1, c + 1) for c in range(I["n"])] for r in range(I["m"])]
    return [[lcs_len(I["A"][:i], I["B"][:j]) for j in range(len(I["B"]) + 1)] for i in range(len(I["A"]) + 1)]


def brute_args(pid: str, I: dict) -> tuple:
    return {"climb": (I.get("n"),), "robber": (I.get("nums"),), "coin": (I.get("coins"), I.get("amount")), "paths": (I.get("m"), I.get("n")), "lcs": (I.get("A"), I.get("B"))}[pid]


# ================================================================ [1] ORACLES
P = D["problems"]
check(sorted(P) == sorted(D["dpIds"]), f"[1] DP Lab v2 covers {sorted(P)}, the lab has {D['dpIds']}")
for pid, V in P.items():
    ins = inputs(pid)
    check(V["ins"] == ins, f"[1] {pid}: the lab's test inputs differ from the checker's (count {len(V['ins'])} vs {len(ins)})")
    g: dict = {}
    exec(compile(V["bruteCode"], f"<{pid} bruteCode>", "exec"), g)
    for k, I in enumerate(ins):
        want = brute(pid, I)
        check(V["want"][k] == want, f"[1] {pid} {I}: JS brute {V['want'][k]} vs {want}")
        shown = g["brute"](*brute_args(pid, I))
        check(shown == want, f"[1] {pid} {I}: the Python brute force shown in the lab gives {shown}, not {want}")
        T = truth_table(pid, I)
        check(V["truth"][k] == T, f"[1] {pid} {I}: JS truth table {V['truth'][k]} vs {T}")
        R, C = len(T), len(T[0])
        check(V["dims"][k] == [R, C], f"[1] {pid} {I}: table size {V['dims'][k]} vs {[R, C]}")
        check(T[{"climb": 0, "robber": 0, "coin": 0, "paths": R - 1, "lcs": R - 1}[pid]][C - 1] == want, f"[1] {pid} {I}: the answer cell of the truth table isn't the brute-force answer")
        COUNT["oracle inputs"] += 1
    COUNT["problems"] += 1


# ================================================================ [2] STATES
def chains(nums):  # robbing i, i-2, i-4 ... : the best of the two every-other chains that end the street
    return max(sum(nums[len(nums) - 1 :: -2]), sum(nums[len(nums) - 2 :: -2]))


def most_houses(nums):
    n = len(nums)
    plans = [S for k in range(n + 1) for S in combinations(range(n), k) if all(b - a > 1 for a, b in zip(S, S[1:]))]
    km = max(len(S) for S in plans)
    return km, sorted({sum(nums[i] for i in S) for S in plans if len(S) == km})


def coin_greedy(coins, a):
    used = 0
    for c in sorted(coins, reverse=True):
        while a >= c:
            a -= c
            used += 1
    return used if a == 0 else INF


def longest_run_end(a, b):  # common substring that ends at the last letters of both
    k = 0
    while k < min(len(a), len(b)) and a[-1 - k] == b[-1 - k]:
        k += 1
    return k


def longest_run(a, b):
    return max([0] + [L for i in range(len(a)) for L in range(1, len(a) - i + 1) if a[i : i + L] in b])


WRONG_STATE = {  # (problem, state id) -> what that state's cell holds on the counterexample input
    ("climb", "fewest"): lambda I: fewest_moves(I["n"]),
    ("climb", "moves"): lambda I: sum(1 for s in product((1, 2), repeat=I["n"])),
    ("robber", "chain"): lambda I: chains(I["nums"]),
    ("robber", "count"): lambda I: most_houses(I["nums"])[0],
    ("coin", "greedy"): lambda I: coin_greedy(I["coins"], I["amount"]),
    ("coin", "ways"): lambda I: len(coin_plans(I["coins"], I["amount"])),
    ("coin", "can"): lambda I: int(bool(coin_plans(I["coins"], I["amount"]))),
    ("paths", "fewest"): lambda I: (I["m"] - 1) + (I["n"] - 1),
    ("paths", "walks"): lambda I: 2 ** ((I["m"] - 1) + (I["n"] - 1)),
    ("paths", "reach"): lambda I: 1,
    ("lcs", "match"): lambda I: int(I["A"][-1] == I["B"][-1]),
    ("lcs", "substr"): lambda I: longest_run_end(I["A"], I["B"]),
}
for pid, V in P.items():
    S = V["states"]
    check(sum(1 for s in S if s.get("ok")) == 1, f"[2] {pid}: {sum(1 for s in S if s.get('ok'))} right states")
    check(3 <= len(S) <= 4 and len({s["id"] for s in S}) == len(S) and len({s["t"] for s in S}) == len(S), f"[2] {pid}: states not 3–4 distinct options")
    for s in S:
        where = f"[2] {pid}.{s['id']}"
        if s.get("ok"):
            check(not s.get("m") and not s.get("ce"), f"{where}: the right state carries a tag or a counterexample")
            continue
        check(s.get("m") in D["mis"], f"{where}: tag {s.get('m')!r} isn't a known misconception")
        ce = s.get("ce")
        if not check(bool(ce), f"{where}: no counterexample"):
            continue
        if ce.get("kind") == "pair":
            B, A1, A2 = ce["B"], ce["A1"], ce["A2"]
            v1 = [lcs_len(A1[:i], B) for i in range(len(A1) + 1)]
            v2 = [lcs_len(A2[:i], B) for i in range(len(A2) + 1)]
            check(ce["v1"] == v1 and ce["v2"] == v2, f"{where}: pair values {ce['v1']} {ce['v2']} vs {v1} {v2}")
            check(len(A1) == len(A2) == 2 and A1[1] == A2[1] and v1[:2] == v2[:2] and v1[2] != v2[2], f"{where}: not a pair with the same past and next letter but different next cells")
            COUNT["state counterexamples"] += 1
            continue
        fn = WRONG_STATE.get((pid, s["id"]))
        if not check(fn is not None, f"{where}: no definition in the checker"):
            continue
        says, truth = fn(ce["I"]), brute(pid, ce["I"])
        check(says == ce["says"], f"{where}: the state gives {says} on {ce['I']}, the lab says {ce['says']}")
        check(truth == ce["truth"], f"{where}: the answer on {ce['I']} is {truth}, the lab says {ce['truth']}")
        check(says != truth, f"{where}: not a counterexample ({says} = {truth})")
        check(str(ce["says"]) in ce["saysTxt"] and str(ce["truth"]) in ce["truthTxt"], f"{where}: the texts don't show the numbers")
        COUNT["state counterexamples"] += 1
# the extra claims inside the texts
check(most_houses([1, 3, 1]) == (2, [2]), "[2] robber.count: [1, 3, 1] has one 2-house plan, worth $2")
check(coin_plans([1, 2], 2) == [(0, 1), (2, 0)], "[2] coin.ways: amount 2 from [1, 2] is 1 + 1 or 2")
check(longest_run("ABA", "AA") == 1, "[2] lcs.substr: no common run of 2 letters in ABA / AA")
check(sorted("".join(s) for s in product("RD", repeat=2)) == ["DD", "DR", "RD", "RR"] and paths_to(2, 2) == 2, "[2] paths.walks: RR, RD, DR, DD; 2 stay inside")


# ================================================================ [3] RECIPES: a Python interpreter of the same fill rules
class Stop(Exception):
    def __init__(self, kind, cell):
        self.kind, self.cell = kind, cell


class Grid:
    def __init__(self, R, C, one):
        self.R, self.C, self.one, self.v, self.base, self.reads = R, C, one, {}, [], None

    def get(self, cell):
        if self.reads is not None:
            self.reads.append(list(cell))
        r, c = cell
        if not (0 <= r < self.R and 0 <= c < self.C):
            raise Stop("outside", cell)
        if cell not in self.v:
            raise Stop("empty", cell)
        return self.v[cell]

    def put(self, cell, x):
        r, c = cell
        if not (0 <= r < self.R and 0 <= c < self.C):
            raise Stop("outside", cell)
        if cell not in self.v:
            self.base.append(list(cell))
        self.v[cell] = x

    def __getitem__(self, k):
        return self.get((0, k)) if self.one else Row(self, k)

    def __setitem__(self, k, x):
        assert self.one, "2-D bases write dp[r][c]"
        self.put((0, k), x)


class Row:
    def __init__(self, g, r):
        self.g, self.r = g, r

    def __getitem__(self, c):
        return self.g.get((self.r, c))

    def __setitem__(self, c, x):
        self.g.put((self.r, c), x)


def run_py(pid, V, I, pick):
    """the lab's dpRun, on the pieces' Python text"""
    T = truth_table(pid, I)
    R, C = len(T), len(T[0])
    g = Grid(R, C, V["one"])
    env = {"__builtins__": {}, "dp": g, "INF": INF, "MIN": lambda it: min(it, default=INF), "min": min, "max": max, "sum": sum, "any": any, "range": range, "reversed": reversed, "len": len}
    env.update({"n": I["n"]} if pid == "climb" else {"nums": I["nums"], "n": len(I["nums"])} if pid == "robber" else {"coins": I["coins"], "amount": I["amount"]} if pid == "coin" else {"m": I["m"], "n": I["n"]} if pid == "paths" else {"A": I["A"], "B": I["B"], "m": len(I["A"]), "n": len(I["B"])})
    out = {"grid": None, "base": g.base, "seq": [], "ans": [], "err": None, "v": None}

    def grid():
        return [[g.v.get((r, c)) for c in range(C)] for r in range(R)]

    try:
        exec(pick["base"], env)
    except Stop as e:
        out.update(err={"slot": "base", "kind": "outside", "cell": None, "read": list(e.cell)}, grid=grid())
        return out
    env.update(R=R, C=C)
    if V["one"]:
        env.update(lo=max(c for _, c in g.base) + 1, L=C)
    seq = [(0, x) if V["one"] else tuple(x) for x in eval(pick["order"], env)]
    cells = [c for c in seq if list(c) not in g.base]
    for k, cell in enumerate(cells):
        env.update(zip(V["idx"], cell[1:] if V["one"] else cell))
        try:
            val = eval(pick["trans"], env)
        except Stop as e:
            if e.kind == "outside":
                out["err"] = {"slot": "trans", "kind": "outside", "cell": list(cell), "read": list(e.cell)}
            elif tuple(e.cell) in cells[k + 1 :]:
                out["err"] = {"slot": "order", "kind": "early", "cell": list(cell), "read": list(e.cell)}
            else:
                out["err"] = {"slot": "base", "kind": "nobase", "cell": list(cell), "read": list(e.cell)}
            out["grid"] = grid()
            return out
        g.v[cell] = val
        out["seq"].append(list(cell))
    g.reads = out["ans"]
    try:
        out["v"] = eval(pick["answer"], env)
    except Stop as e:
        out["err"] = {"slot": "answer", "kind": e.kind, "cell": None, "read": list(e.cell)}
    out["grid"] = grid()
    return out


def first_wrong(pid, I, out):
    T = truth_table(pid, I)
    for r, c in out["base"] + out["seq"]:
        if out["grid"][r][c] != T[r][c]:
            return {"cell": [r, c], "base": [r, c] in out["base"], "yours": out["grid"][r][c], "truth": T[r][c]}
    return None


def pretty(py: str) -> str:  # the lab's dpPretty, re-implemented
    s = py.replace("MIN(", "min(").replace("INF", "∞").replace("<=", "≤").replace(">=", "≥").replace("!=", "≠").replace("==", "=")
    return s.replace(" * ", " · ").replace("-", "−").replace("; ", " · ")


SLOTS = D["slots"]
check(SLOTS == ["trans", "base", "order", "answer"], f"[3] slots {SLOTS}")
for pid, V in P.items():
    ins = V["ins"]
    want = [brute(pid, I) for I in ins]
    opts = {s: {o["id"]: o for o in V["slots"][s]} for s in SLOTS}
    for s in SLOTS:
        L = V["slots"][s]
        check(2 <= len(L) <= 4 and len({o["id"] for o in L}) == len(L), f"[3] {pid}.{s}: {len(L)} options")
        check(any(o["ok"] for o in L), f"[3] {pid}.{s}: no right option")
        for o in L:
            where = f"[3] {pid}.{s}.{o['id']}"
            check(o["pretty"] == pretty(o["py"]), f"{where}: dpPretty {o['pretty']!r} vs {pretty(o['py'])!r}")
            check(len({(x.get("t") or x["pretty"]) for x in L}) == len(L), f"[3] {pid}.{s}: two options read the same")
            if o["ok"]:
                check(o["m"] is None, f"{where}: a right piece carries a tag")
            else:
                check(o["m"] in D["mis"], f"{where}: tag {o['m']!r} isn't a known misconception")
            check(bool(o["why"]), f"{where}: no explanation")
    check(len(V["combos"]) == math.prod(len(V["slots"][s]) for s in SLOTS), f"[3] {pid}: {len(V['combos'])} combinations exported")
    for cb in V["combos"]:
        ids = dict(zip(SLOTS, cb["ids"]))
        pick = {s: opts[s][ids[s]]["py"] for s in SLOTS}
        allok = all(opts[s][ids[s]]["ok"] for s in SLOTS)
        where = f"[3] {pid} {ids}"
        fail = None
        for k, I in enumerate(ins):
            out = run_py(pid, V, I, pick)
            if out["err"] or out["v"] != want[k]:
                fail = (k, I, out)
                break
        COUNT["combinations"] += 1
        if allok:
            check(fail is None, f"{where}: an all-right recipe fails in Python on {fail[1] if fail else ''}: {(fail[2]['err'] or fail[2]['v']) if fail else ''}")
            check(cb["ok"], f"{where}: an all-right recipe fails in the LAB (JS) at input {cb.get('k')}: {cb.get('err') or cb.get('v')} — Python passes it")
            COUNT["right combinations (every input)"] += 1
            continue
        if not check(fail is not None, f"{where}: a recipe with a wrong piece matches the brute force on every input"):
            continue
        k, I, out = fail
        check(not cb["ok"] and cb["k"] == k, f"{where}: first failure at input {k} in Python, {cb.get('k')} in the lab")
        if cb["ok"] or cb["k"] != k:
            continue
        diag = first_wrong(pid, I, out)
        blame = out["err"]["slot"] if out["err"] else ("base" if diag["base"] else "trans") if diag else "answer"
        check(cb["err"] == out["err"], f"{where}: stop reason {cb['err']} vs {out['err']}")
        check(cb["v"] == (None if out["err"] else out["v"]), f"{where}: value {cb['v']} vs {out['v']}")
        check(cb["grid"] == out["grid"], f"{where}: cells {cb['grid']} vs {out['grid']}")
        check(cb["base"] == out["base"] and cb["seq"] == out["seq"], f"{where}: base/fill order differ")
        check(cb["ans"] == out["ans"], f"{where}: answer reads {cb['ans']} vs {out['ans']}")
        check(cb["diag"] == diag, f"{where}: first wrong cell {cb['diag']} vs {diag}")
        check(cb["blame"] == blame, f"{where}: blame {cb['blame']} vs {blame}")
        check(cb["want"] == want[k], f"{where}: want {cb['want']} vs {want[k]}")
        check(not opts[blame][ids[blame]]["ok"], f"{where}: the blamed piece ({blame} = {ids[blame]}) is a right one")
        COUNT["wrong combinations (caught, same verdict)"] += 1
    # every wrong piece, with every other piece right, is caught (the case a learner meets most)
    rights = {s: [o["id"] for o in V["slots"][s] if o["ok"]][0] for s in SLOTS}
    for s in SLOTS:
        for o in V["slots"][s]:
            if not o["ok"]:
                ids = [o["id"] if t == s else rights[t] for t in SLOTS]
                cb = next(c for c in V["combos"] if c["ids"] == ids)
                check(not cb["ok"] and cb["blame"] == s, f"[3] {pid}: alone, the wrong {s} piece {o['id']} is blamed on {cb.get('blame')}")


# ================================================================ [4] PROBES: run every probe's code
PROBES = {p["id"]: p for p in D["probes"]}
check(len(PROBES) == len(D["probes"]) == 12, f"[4] {len(D['probes'])} probes (the intro text says twelve)")


def run(code: str, extra: dict | None = None) -> dict:
    g = {"__name__": "__probe__"}
    g.update(extra or {})
    with redirect_stdout(io.StringIO()):
        exec(compile(code, "<probe>", "exec"), g)
    return g


def calls_of(fn, name: str):
    """run fn() and count the frames of the function `name` it enters"""
    cnt = [0]

    def tr(frame, event, arg):
        if event == "call" and frame.f_code.co_name == name:
            cnt[0] += 1
        return None

    sys.settrace(tr)
    try:
        v = fn()
    finally:
        sys.settrace(None)
    return v, cnt[0]


def coin_table(coins, A, d0):
    dp = [INF] * (A + 1)
    dp[0] = d0
    for a in range(1, A + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], 1 + dp[a - c])
    return dp


def probe_count(p):
    seq = [ways_to(i) for i in range(6)]
    check(seq == [1, 1, 2, 3, 5, 8] and "1, 1, 2, 3, 5, 8" in p["why"], "[4] count: the sequence")
    check(ways_to(5) == int(p["answer"]), "[4] count: ways(5)")
    vals = {o["v"]: o for o in p["options"]}
    check(fewest_moves(5) == 3 and "3" in vals and "2 + 2 + 1" in vals["3"]["note"], "[4] count: 3 = the fewest moves")
    check(ways_to(4) == 5 and ways_to(6) == 13 and "5" in vals and "13" in vals, "[4] count: 5 = dp[4], 13 = dp[6]")


def probe_greedy(p):
    dp = coin_table([1, 3, 4], 6, 0)
    check(dp[6] == 2 == coin_min([1, 3, 4], 6) and int(p["answer"]) == 2, "[4] greedy: the minimum is 2")
    check(coin_greedy([1, 3, 4], 6) == 3, "[4] greedy: biggest-first gives 3")
    check((dp[5], dp[3], dp[2]) == (2, 1, 2) and "1 + min(2, 1, 2) = 2" in p["why"], "[4] greedy: dp[5], dp[3], dp[2]")
    check(6 not in (1, 3, 4) and coin_greedy([1, 3, 4], 6) < 4, "[4] greedy: no single coin is 6; 4 is worse than 3")


def probe_row(p):
    f = run(p["code"])["paths"]
    check(all(f(m, n) == paths_to(m, n) for m in range(1, 8) for n in range(1, 8)), "[4] row: one row matches the brute force on every grid up to 7 × 7")
    check(f(3, 7) == 28 and "paths(3, 7) = 28" in p["why"], "[4] row: paths(3, 7) = 28")


def probe_base0(p):
    suite = inputs("coin")
    check(all(coin_table(I["coins"], I["amount"], 0)[I["amount"]] == coin_min(I["coins"], I["amount"]) for I in suite), "[4] base0: dp[0] = 0 matches the brute force")
    check(all(coin_table(I["coins"], I["amount"], 1)[I["amount"]] == coin_min(I["coins"], I["amount"]) + 1 for I in suite), "[4] base0: dp[0] = 1 adds exactly one coin to every answer")
    check(coin_table([1, 3], 3, 1)[3] == 2 and coin_table([1, 3], 3, 0)[3] == 1, "[4] base0: coins 1 and 3, dp[3] is 2 instead of 1")
    check(all(v == INF for I in suite for v in coin_table(I["coins"], I["amount"], INF)), "[4] base0: dp[0] = ∞ leaves every cell ∞")
    check(p["answer"] == "0", "[4] base0: answer")


def probe_suffix(p):
    body = [ln for ln in p["code"].split("\n") if not ln.startswith("#")]
    g = run("def cell(a, b, dp, i, j):\n" + textwrap.indent("\n".join(body), "    "))
    orders = {
        "Rows from the bottom up, each right → left": lambda R, C: [(i, j) for i in reversed(range(R)) for j in reversed(range(C))],
        "Rows from the top down, each left → right — the usual": lambda R, C: [(i, j) for i in range(R) for j in range(C)],
        "Column by column, from the left": lambda R, C: [(i, j) for j in range(C) for i in range(R)],
    }
    words = ["".join(t) for L in range(1, 4) for t in product("AB", repeat=L)]

    def fill(a, b, order):
        m, n = len(a), len(b)
        dp = Grid(m + 1, n + 1, False)
        for j in range(n + 1):
            dp.put((m, j), 0)
        for i in range(m + 1):
            dp.put((i, n), 0)
        try:
            for i, j in order(m, n):
                g["cell"](a, b, Row2(dp), i, j)
        except Stop:
            return None
        return dp.v[(0, 0)]

    class Row2:  # dp[i][j] = … writes into the grid
        def __init__(self, grid):
            self.grid = grid

        def __getitem__(self, i):
            return Row(self.grid, i)

    works = {name: all(fill(a, b, o) == lcs_len(a, b) for a in words for b in words) for name, o in orders.items()}
    check(works == {name: name == p["answer"] for name in orders}, f"[4] suffix: which orders work {works}")
    check(any(not w for w in works.values()), "[4] suffix: 'any order' is false because some order fails")
    vals = [o["v"] for o in p["options"]]
    check(set(orders) <= set(vals) and any(v.startswith("Any order") for v in vals), "[4] suffix: options")


def probe_meet(p):
    def best(iv):
        return max(k for k in range(len(iv) + 1) for S in combinations(sorted(iv), k) if all(S[t][1] <= S[t + 1][0] for t in range(len(S) - 1)))

    def by(iv, key):
        chosen = []
        for s, e in sorted(iv, key=key):
            if all(e <= s2 or e2 <= s for s2, e2 in chosen):
                chosen.append((s, e))
        return len(chosen)

    def by_end(iv):
        last, k = -INF, 0
        for s, e in sorted(iv, key=lambda x: x[1]):
            if s >= last:
                k, last = k + 1, e
        return k

    def by_start(iv):
        last, k = -INF, 0
        for s, e in sorted(iv):
            if s >= last:
                k, last = k + 1, e
        return k

    ivs = [(s, e) for s in range(7) for e in range(s + 1, 7)]
    sets = [S for k in range(6) for S in combinations(ivs, k)]
    check(all(by_end(list(S)) == best(list(S)) for S in sets), "[4] meet: earliest end = the brute force on every set of up to 5 meetings, times 0–6")
    COUNT["meeting sets checked"] += len(sets)
    check("up to 5 meetings with times 0–6" in p["why"], "[4] meet: the why names the checked domain")
    a = [(0, 10), (1, 2), (3, 4)]
    check(by_start(a) == 1 and best(a) == 2, "[4] meet: sort-by-start counterexample")
    b = [(0, 5), (4, 7), (6, 11)]
    check(by(b, key=lambda x: (x[1] - x[0], x)) == 1 and best(b) == 2, "[4] meet: shortest-first counterexample")
    notes = " ".join(o.get("note", "") for o in p["options"])
    check("(0, 10), (1, 2), (3, 4)" in notes and "(0, 5), (4, 7), (6, 11)" in notes, "[4] meet: notes quote the checked counterexamples")


def probe_cache(p):
    g = run(p["code"])
    v, body = calls_of(lambda: g["ways"](30), "ways")
    check(v == 1346269 and body == 31, f"[4] cache: ways(30) = {v}, body runs {body}")
    naive = run(p["code"].replace("@cache\n", ""))
    v2, calls = calls_of(lambda: naive["ways"](30), "ways")
    check(v2 == v and calls == 2692537, f"[4] cache: without @cache {calls} calls")
    check("31 times" in p["why"] and "1,346,269" in p["why"] and "2,692,537" in p["why"], "[4] cache: the why quotes the numbers")


def probe_combos(p):
    cut = p["code"].index("# B:")
    code_a, code_b = p["code"][:cut], p["code"][cut:]
    A = run(code_a, {"coins": [1, 2], "amount": 4, "dp": [1, 0, 0, 0, 0]})["dp"][4]
    B = run(code_b, {"coins": [1, 2], "amount": 4, "dp": [1, 0, 0, 0, 0]})["dp"][4]
    orderings = sorted("+".join(map(str, s)) for k in range(5) for s in product((1, 2), repeat=k) if sum(s) == 4)
    check((A, B) == (3, 5) and len(coin_plans([1, 2], 4)) == 3 and len(orderings) == 5, f"[4] combos: A {A}, B {B}")
    note = next(o["note"] for o in p["options"] if o["v"] == "B")
    check(all(s in note for s in orderings) and "returns 5" in note, f"[4] combos: the B note lists {orderings}")
    check(p["answer"] == "A", "[4] combos: answer")
    for coins in ([1, 2], [1, 3], [2, 3], [1, 2, 3], [2, 5]):
        for amt in range(0, 9):
            a = run(code_a, {"coins": coins, "amount": amt, "dp": [1] + [0] * amt})["dp"][amt]
            b = run(code_b, {"coins": coins, "amount": amt, "dp": [1] + [0] * amt})["dp"][amt]
            seqs = sum(1 for k in range(amt + 1) for s in product(coins, repeat=k) if sum(s) == amt)
            check(a == len(coin_plans(coins, amt)) and b == seqs, f"[4] combos: coins {coins} amount {amt}: A {a} vs combinations, B {b} vs orderings")


def probe_key(p):
    g = run(p["code"])
    check(g["best"](0, 1) == 3 and p["answer"] == "3", "[4] key: the buggy memo returns 3")
    check(g["memo"] == {1: 2, 0: 3}, f"[4] key: memo {g['memo']} (memo[1] = 2, stored by best(1, 1))")
    items = g["items"]

    @cache
    def right(i, cap):
        if i == len(items):
            return 0
        w, v = items[i]
        return max(right(i + 1, cap), v + right(i + 1, cap - w) if w <= cap else 0)

    check(right(0, 1) == 2, "[4] key: the right answer is 2")


def probe_merge(p):
    def merge(a, b):
        out, i, j = [], 0, 0
        while i < len(a) and j < len(b):
            if a[i] <= b[j]:
                out.append(a[i])
                i += 1
            else:
                out.append(b[j])
                j += 1
        return out + a[i:] + b[j:]

    nums = [5, 2, 7, 1, 8, 3, 6, 4]
    g = run(p["code"], {"merge": merge, "nums": nums})
    check(g["sort"](0, 8) == sorted(nums), "[4] merge: it sorts")
    info = g["sort"].cache_info()
    check(info.hits == 0 and info.misses == 15, f"[4] merge: {info}")
    for n in range(1, 65):  # never a repeat, whatever the length
        g = run(p["code"], {"merge": merge, "nums": list(range(n))})
        g["sort"](0, n)
        check(g["sort"].cache_info().hits == 0, f"[4] merge: n = {n} has a cache hit")
    asked = Counter()

    def fib(k):
        asked[k] += 1
        return k if k < 2 else fib(k - 1) + fib(k - 2)

    fib(5)
    check(asked[3] == 2 and "fib(5) asks for fib(3) twice" in p["why"], "[4] merge: naive fib(5) asks for fib(3) twice")


def probe_knap(p):
    g = run(p["code"])
    check(g["dp"][4] == 6 and p["answer"] == "6", f"[4] knap: dp[4] = {g['dp'][4]}")
    down = run(p["code"].replace("range(wt, W + 1)", "range(W, wt - 1, -1)"))
    check(down["dp"][4] == 3, "[4] knap: w going down gives 3")


def probe_tsp(p):
    n = 2**40 * 40
    check(n == 43980465111040 and f"{n:,}" in p["why"] and round(n / 1e13, 1) == 4.4, "[4] tsp: 2^40 × 40")
    check(40 * 40 == 1600, "[4] tsp: 40 × 40")
    xs = [0, -2, 1, 5]  # start at 0
    order, left, ties = [0], {1, 2, 3}, False
    while left:
        ds = sorted((abs(xs[order[-1]] - xs[j]), j) for j in left)
        ties = ties or (len(ds) > 1 and ds[0][0] == ds[1][0])
        order.append(ds[0][1])
        left.remove(ds[0][1])
    tour = lambda o: sum(abs(xs[o[k]] - xs[o[(k + 1) % len(o)]]) for k in range(len(o)))  # noqa: E731
    best = min(tour((0,) + q) for q in permutations((1, 2, 3)))
    check([xs[i] for i in order] == [0, 1, -2, 5] and tour(order) == 16 and best == 14 and not ties, f"[4] tsp: nearest-first {[xs[i] for i in order]} = {tour(order)}, best {best}")
    check(tour([0, 2, 3, 1]) == 14, "[4] tsp: 0 → 1 → 5 → −2 → 0 is 14")
    note = next(o["note"] for o in p["options"] if o.get("m") == "greedy")
    check("0 → 1 → −2 → 5 → 0 = 16" in note and "0 → 1 → 5 → −2 → 0 is 14" in note, "[4] tsp: the note quotes the checked tours")


for pid, fn in {"count": probe_count, "greedy": probe_greedy, "row": probe_row, "base0": probe_base0, "suffix": probe_suffix, "meet": probe_meet,
                "cache": probe_cache, "combos": probe_combos, "key": probe_key, "merge": probe_merge, "knap": probe_knap, "tsp": probe_tsp}.items():
    if check(pid in PROBES, f"[4] probe {pid} missing"):
        fn(PROBES[pid])
        COUNT["probes run"] += 1
check(set(PROBES) == {"count", "greedy", "row", "base0", "suffix", "meet", "cache", "combos", "key", "merge", "knap", "tsp"}, f"[4] unchecked probes: {set(PROBES)}")


# ================================================================ [5] TAGS
for p in D["probes"]:
    where = f"[5] probe {p['id']}"
    vals = [o["v"] for o in p["options"]]
    check(3 <= len(vals) <= 4 and len(set(vals)) == len(vals), f"{where}: options {vals}")
    check(vals.count(p["answer"]) == 1, f"{where}: the answer appears {vals.count(p['answer'])}×")
    check(all(o.get("m") is None for o in p["options"] if o["v"] == p["answer"]), f"{where}: the answer carries a tag")
    check(all(o.get("m") in (None, *D["mis"]) for o in p["options"]), f"{where}: unknown tag")
    check(any(o.get("m") for o in p["options"] if o["v"] != p["answer"]), f"{where}: no wrong option names a misconception")
    check(all(o.get("note") for o in p["options"] if o["v"] != p["answer"]), f"{where}: a wrong option has no note")
    check(bool(p.get("why")) and bool(p.get("topic")), f"{where}: no why/topic")
used = Counter(o["m"] for p in D["probes"] for o in p["options"] if o.get("m"))
used.update(s["m"] for V in P.values() for s in V["states"] if s.get("m"))
used.update(o["m"] for V in P.values() for s in SLOTS for o in V["slots"][s] if o["m"])
check(set(used) == set(D["mis"]), f"[5] misconceptions never used: {set(D['mis']) - set(used)}")
for m, M in D["misData"].items():
    check(all(M.get(k) for k in ("name", "short", "what", "say", "fix")), f"[5] misconception {m} incomplete")


# ================================================================ report
print(f"[1] oracles: {COUNT['problems']} problems, {COUNT['oracle inputs']} inputs — JS brute = shown Python brute = independent brute; truth tables match")
print(f"[2] states: {COUNT['state counterexamples']} wrong-state counterexamples recomputed from their definitions")
print(f"[3] recipes: {COUNT['combinations']} combinations — {COUNT['right combinations (every input)']} right ones pass every input, {COUNT['wrong combinations (caught, same verdict)']} wrong ones caught with the lab's exact verdict")
print(f"[4] probes: {COUNT['probes run']} probes run ({COUNT['meeting sets checked']} meeting sets for the greedy one)")
print(f"[5] tags: {sum(used.values())} tagged wrong options across {len(used)} misconceptions")
if FAILS:
    print(f"\n{len(FAILS)} FAILED of {COUNT['checks']} checks:")
    for f in FAILS[:80]:
        print("  ✗", f)
    if len(FAILS) > 80:
        print(f"  … and {len(FAILS) - 80} more")
    sys.exit(1)
print(f"\nALL OK ({COUNT['checks']} checks)")
