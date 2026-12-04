"""Verify Greedy Lab v2 content (site/js/views/range.js) by RUNNING Python — nothing here is typed by hand.

The lab's data and logic are loaded from range.js through Node (its `_internals` export); everything is then re-derived
here, independently, in CPython. Checks:

  [1] GENERATOR  mulberry32 re-implemented here reproduces the lab's grRng draws; each arena's seeded generator,
                 re-implemented draw for draw, gives exactly the lab's input list (de-duplicated, stably sorted smallest
                 first); every input respects the bounds the arena's TEST line states.
  [2] JUDGES     independent brute forces, by definition (every subset of meetings; every coin multiset that adds up to
                 the amount; every whole number of kg of each item AND, separately, every LP corner with exact
                 fractions; every jump sequence), agree with the lab's judge on every input, and every solution the lab
                 shows is valid and optimal.
  [3] RULES      every rule, re-implemented here from its stated definition, gives the lab's exact output on every input
                 (value and picks, in order); wins and losses match; the smallest loss the lab reports is the FIRST
                 losing input of the sorted list, so no smaller generated input loses.
  [4] TRUTH      "broken" rules lose inside the suite; the "hidden" one survives all of it yet loses on its known
                 counterexample, which the tests can't contain; "proven"/"true" ones survive the suite AND an exhaustive
                 check on every small input beyond it. The coin notes quote the right sums and the Kozen–Zaks bound holds
                 on every small coin set; the jump note's "stays ahead" claim holds on every small array; every number a
                 `why` quotes is recomputed.
  [5] PROOFS     the accepted orders are exactly the orders consistent with `needs` (recomputed here), the listed order
                 among them, beats in template order; every line's claim is tested on every small instance (the exchange
                 steps for meetings and for cut-allowed knapsack); every decoy is shown false by a concrete instance.
  [6] TAGS       every tag names a known misconception and every misconception is reachable; the honest question has
                 exactly one right option and tagged wrong ones; the misconception records are complete.

    python tools/check_greedy_lab.py        (prints ALL OK, or exits 1 listing what failed)
    python tools/check_greedy_lab.py X.js   (check a copy instead, e.g. a deliberately broken one)
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from collections import Counter, deque
from fractions import Fraction as Fr
from itertools import combinations, combinations_with_replacement, product
from math import gcd
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ROOT = Path(__file__).resolve().parents[1]
RANGE_JS = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "site" / "js" / "views" / "range.js"

NODE = r"""
global.window = global;
global.location = { protocol: "file:" };
global.OPT = { util: { h: () => ({}), clamp: (x, a, b) => Math.max(a, Math.min(b, x)), lerp: (a, b, t) => a + (b - a) * t,
  fmtInt: (n) => String(Math.round(n)), shuffle: (a) => a.slice(), debounce: (f) => f,
  escape: (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]) },
  register(n, v) { global.VIEW = v; } };
require(process.argv[1]);
const I = VIEW._internals;
const draws = (seed, n) => { const r = I.grRng(seed); return Array.from({ length: n }, () => r()); };
const out = { mis: I.GRMIS, beats: I.GBEATS.map((b) => b.id), honest: I.GHONEST, ids: I.GT_IDS, arenas: {}, proofs: [], rng: {} };
for (const aid of I.GT_IDS) {
  const A = I.GT[aid];
  const ins = I.grSuite(aid);
  const run = I.grRun(aid);
  const rules = A.rules.map((R) => ({
    id: R.id, name: R.name, sub: R.sub || null, rule: R.rule || null, coins: R.coins || null, cut: R.cut === undefined ? null : R.cut,
    truth: R.truth, m: R.m || null, why: R.why || null, note: R.note || null, ceNote: R.ceNote || null, ce: R.ce || null, proof: R.proof || null,
    outs: ins.map((X) => R.run(X)), bests: ins.map((X) => (R.best ? R.best(X) : A.best(X))), res: run.res[R.id],
    hidden: R.ce ? I.grHidden(aid, R) : null,
  }));
  out.arenas[aid] = { id: A.id, tab: A.tab, title: A.title, task: A.task, judge: A.judge, test: A.test, seed: A.seed === undefined ? null : A.seed, N: A.N, goal: A.goal, ins, rules, runN: run.N };
  if (A.seed !== undefined) out.rng[A.seed] = draws(A.seed, 4000);
}
out.rng[1] = draws(1, 4000);
out.rng[2026] = draws(2026, 4000);
for (const P of I.GPROOFS) out.proofs.push(Object.assign({}, P, { orders: I.grOrders(P) }));
out.fmt = [[20, 3], [9, 3], [7, 2], [1, 3], [12, 1], [0, 5], [45, 6], [27, 3]].map(([v, L]) => [v, L, I.fmtMoney(v, L)]);
process.stdout.write(JSON.stringify(out));
"""

D = json.loads(subprocess.check_output(["node", "-e", NODE, str(RANGE_JS)], text=True, encoding="utf-8"))
A = D["arenas"]
FAILS: list[str] = []
COUNT = Counter()


def check(cond: bool, what: str) -> bool:
    COUNT["checks"] += 1
    if not cond:
        FAILS.append(what)
    return bool(cond)


# ================================================================ [1] GENERATOR
M32 = 0xFFFFFFFF


def i32(x: int) -> int:
    x &= M32
    return x - (1 << 32) if x & 0x80000000 else x


def imul(a: int, b: int) -> int:
    return i32((a & M32) * (b & M32))


def mulberry32(seed: int):
    t = seed & M32

    def rnd() -> float:
        nonlocal t
        t = (t + 0x6D2B79F5) & M32
        r = imul(t ^ (t >> 15), 1 | t)
        r = i32(r ^ i32(r + imul(r ^ ((r & M32) >> 7), 61 | r)))
        return ((r ^ ((r & M32) >> 14)) & M32) / 4294967296

    return rnd


for seed, js in D["rng"].items():
    r = mulberry32(int(seed))
    py = [r() for _ in js]
    check(py == js, f"[1] mulberry32(seed {seed}) differs from the lab's grRng at draw {next((k for k, (a, b) in enumerate(zip(py, js)) if a != b), -1)}")
    COUNT["rng draws compared"] += len(js)


def rint(rnd, k: int) -> int:
    return int(rnd() * k)  # Math.floor of a non-negative number


def gen_meet(rnd):
    n = 1 + rint(rnd, 8)
    ivs = []
    for _ in range(n):
        s = rint(rnd, 8)
        ivs.append((s, s + 1 + rint(rnd, min(4, 8 - s))))
    ivs.sort()
    return {"ivs": [list(x) for x in ivs]}


def gen_knap(rnd):
    n = 1 + rint(rnd, 4)
    items = []
    for _ in range(n):
        w = 1 + rint(rnd, 5)
        v = 1 + rint(rnd, 12)
        items.append([w, v])
    return {"items": items, "W": 1 + rint(rnd, 10)}


def gen_jump(rnd):
    n = 2 + rint(rnd, 7)
    return {"nums": [rint(rnd, 5) for _ in range(n)]}


def bfs_jumps(nums: list[int]):
    n = len(nums)
    d = [None] * n
    d[0] = 0
    q = deque([0])
    while q:
        i = q.popleft()
        for j in range(i + 1, min(n - 1, i + nums[i]) + 1):
            if d[j] is None:
                d[j] = d[i] + 1
                q.append(j)
    return d[n - 1]


GEN = {
    "meet": (gen_meet, lambda I: ",".join(f"{s}-{e}" for s, e in I["ivs"]), lambda I: (len(I["ivs"]), max(e for _, e in I["ivs"])), None),
    "knap": (gen_knap, lambda I: f"{I['W']}|" + ",".join(sorted(f"{w}-{v}" for w, v in I["items"])), lambda I: (len(I["items"]), I["W"], sum(w for w, _ in I["items"])), None),
    "jump": (gen_jump, lambda I: ",".join(map(str, I["nums"])), lambda I: (len(I["nums"]), sum(I["nums"])), lambda I: bfs_jumps(I["nums"]) is not None),
}


def build_suite(aid: str, seed: int, N: int):
    gen, key, size, keep = GEN[aid]
    rnd = mulberry32(seed)
    seen, ins, tries = set(), [], 0
    while len(ins) < N and tries < 100000:
        tries += 1
        I = gen(rnd)
        if keep and not keep(I):
            continue
        k = key(I)
        if k in seen:
            continue
        seen.add(k)
        ins.append(I)
    order = sorted(range(len(ins)), key=lambda k: (size(ins[k]), k))
    return [ins[k] for k in order]


for aid in ("meet", "knap", "jump"):
    X = A[aid]
    mine = build_suite(aid, X["seed"], X["N"])
    check(len(X["ins"]) == X["N"] == X["runN"], f"[1] {aid}: {len(X['ins'])} inputs, N = {X['N']}")
    check(mine == X["ins"], f"[1] {aid}: the lab's inputs are not what seed {X['seed']} generates (first difference at {next((k for k, (a, b) in enumerate(zip(mine, X['ins'])) if a != b), min(len(mine), len(X['ins'])))})")
    sizes = [GEN[aid][2](I) for I in X["ins"]]
    check(all(a <= b for a, b in zip(sizes, sizes[1:])), f"[1] {aid}: inputs not sorted smallest first")
    check(len({GEN[aid][1](I) for I in X["ins"]}) == len(X["ins"]), f"[1] {aid}: duplicate inputs")
    COUNT["generated inputs reproduced"] += len(mine)

meet_ok = all(1 <= len(I["ivs"]) <= 8 and all(0 <= s < e <= 8 and e - s <= 4 for s, e in I["ivs"]) for I in A["meet"]["ins"])
check(meet_ok and "600 random sets of 1–8 meetings, times 0–8" in A["meet"]["test"], "[1] meet: inputs break the stated bounds (1–8 meetings, times 0–8)")
knap_ok = all(1 <= len(I["items"]) <= 4 and 1 <= I["W"] <= 10 and all(1 <= w <= 5 and 1 <= v <= 12 for w, v in I["items"]) for I in A["knap"]["ins"])
check(knap_ok and "600 random bags: 1–4 items, weights 1–5 kg, values $1–$12, capacity 1–10 kg" in A["knap"]["test"], "[1] knap: inputs break the stated bounds")
jump_ok = all(2 <= len(I["nums"]) <= 8 and all(0 <= x <= 4 for x in I["nums"]) and bfs_jumps(I["nums"]) is not None for I in A["jump"]["ins"])
check(jump_ok and "600 random arrays of 2–8 squares, values 0–4, each with the end reachable" in A["jump"]["test"], "[1] jump: inputs break the stated bounds")
check([I["a"] for I in A["coins"]["ins"]] == list(range(1, 100)) and "Every amount from 1¢ to 99¢" in A["coins"]["test"] and A["coins"]["N"] == 99, "[1] coins: the amounts are not 1..99")
for aid in ("meet", "knap", "jump"):
    check(f"{A[aid]['N']} random" in A[aid]["test"], f"[1] {aid}: the TEST line doesn't quote N")


# ================================================================ independent brute forces and rules (by definition)
def ov(a, b) -> bool:
    return a[0] < b[1] and b[0] < a[1]


def no_clash(ivs, idx) -> bool:
    return all(not ov(ivs[a], ivs[b]) for a, b in combinations(idx, 2))


def meet_opt(ivs) -> int:
    for k in range(len(ivs), 0, -1):
        if any(no_clash(ivs, c) for c in combinations(range(len(ivs)), k)):
            return k
    return 0


def meet_all_best(ivs) -> list[tuple]:
    k = meet_opt(ivs)
    return [c for c in combinations(range(len(ivs)), k) if no_clash(ivs, c)]


MEET_KEY = {"start": lambda iv, i: (iv[0], iv[1], i), "short": lambda iv, i: (iv[1] - iv[0], iv[0], i), "end": lambda iv, i: (iv[1], iv[0], i)}


def meet_rule(ivs, rid: str) -> list[int]:
    if rid == "conf":  # fewest conflicts among the meetings still in play; ties: earlier start, earlier end, index
        rem, taken = list(range(len(ivs))), []
        while rem:
            best = min(rem, key=lambda x: (sum(1 for y in rem if y != x and ov(ivs[x], ivs[y])), ivs[x][0], ivs[x][1], x))
            taken.append(best)
            rem = [y for y in rem if y != best and not ov(ivs[y], ivs[best])]
        return taken
    taken = []
    for i in sorted(range(len(ivs)), key=lambda i: MEET_KEY[rid](ivs[i], i)):
        if all(not ov(ivs[i], ivs[j]) for j in taken):
            taken.append(i)
    return taken


def coin_greedy(coins, a):
    used = []
    for c in sorted(set(coins), reverse=True):
        while a >= c:
            a -= c
            used.append(c)
    return used if a == 0 else None


def coin_min_brute(coins, a):
    """every multiset of coins that adds up to a, enumerated by a count per coin (biggest coin first)"""
    cs = sorted(set(coins), reverse=True)
    best = None

    def go(k, rem, used):
        nonlocal best
        if k == len(cs) - 1:
            if rem % cs[k] == 0 and (best is None or used + rem // cs[k] < best):
                best = used + rem // cs[k]
            return
        for cnt in range(rem // cs[k] + 1):
            go(k + 1, rem - cnt * cs[k], used + cnt)

    go(0, a, 0)
    return best


def coin_min_dp(coins, limit):
    INF = 10**9
    dp = [0] + [INF] * limit
    for x in range(1, limit + 1):
        for c in coins:
            if c <= x and dp[x - c] + 1 < dp[x]:
                dp[x] = dp[x - c] + 1
    return dp


def knap_whole_opt(items, W) -> Fr:
    best = 0
    for k in range(len(items) + 1):
        for S in combinations(range(len(items)), k):
            if sum(items[i][0] for i in S) <= W:
                best = max(best, sum(items[i][1] for i in S))
    return Fr(best)


def knap_cut_opt_kg(items, W) -> Fr:
    """every whole number of kg of every item that fits"""
    best = Fr(0)
    for ks in product(*[range(w + 1) for w, _ in items]):
        if sum(ks) <= W:
            best = max(best, sum((Fr(v * k, w) for (w, v), k in zip(items, ks)), Fr(0)))
    return best


def knap_cut_opt_lp(items, W) -> Fr:
    """every corner of the LP: a set of whole items plus a slice of at most one more"""
    best = Fr(0)
    n = len(items)
    for k in range(n + 1):
        for S in combinations(range(n), k):
            w = sum(items[i][0] for i in S)
            if w > W:
                continue
            v = Fr(sum(items[i][1] for i in S))
            best = max(best, v)
            for j in range(n):
                if j not in S:
                    best = max(best, v + items[j][1] * min(Fr(1), Fr(W - w, items[j][0])))
    return best


def knap_order(items, key):
    n = len(items)
    if key == "ratio":
        return sorted(range(n), key=lambda i: (-Fr(items[i][1], items[i][0]), -items[i][0], i))
    if key == "value":
        return sorted(range(n), key=lambda i: (-items[i][1], items[i][0], i))
    return sorted(range(n), key=lambda i: (items[i][0], -items[i][1], i))


def knap_rule(items, W, key, cut):
    cap, val, take, part = W, Fr(0), [], None
    for i in knap_order(items, key):
        w, v = items[i]
        if w <= cap:
            cap -= w
            val += v
            take.append(i)
        elif cut:
            if cap > 0:
                val += Fr(v * cap, w)
                part = [i, cap]
                cap = 0
            break
    return val, take, part


KNAP_RULE = {"rcut": ("ratio", True), "rwhole": ("ratio", False), "vcut": ("value", True), "lwhole": ("light", False)}


def jump_brute(nums):
    """every jump sequence (depth-first): the fewest jumps that land on the last square, None if none does"""
    n = len(nums)
    best = None

    def go(i, k):
        nonlocal best
        if best is not None and k >= best:
            return
        if i == n - 1:
            best = k
            return
        for j in range(i + 1, min(n - 1, i + nums[i]) + 1):
            go(j, k + 1)

    go(0, 0)
    return best


def jump_rule(nums, rid):
    n, i, path = len(nums), 0, [0]
    while i < n - 1:
        if nums[i] <= 0:
            return None, path, i
        reach = min(n - 1, i + nums[i])
        if reach == n - 1:
            j = n - 1
        elif rid == "far":
            j = reach
        elif rid == "nonzero":
            c = [q for q in range(i + 1, reach + 1) if nums[q] > 0]
            if not c:
                return None, path, i
            j = max(c)
        elif rid == "pad":
            j = max(range(i + 1, reach + 1), key=lambda q: (nums[q], q))
        else:  # next
            j = max(range(i + 1, reach + 1), key=lambda q: (q + nums[q], q))
        i = j
        path.append(j)
    return len(path) - 1, path, None


def jump_path_ok(nums, path) -> bool:
    return path[0] == 0 and path[-1] == len(nums) - 1 and all(0 < b - a <= nums[a] for a, b in zip(path, path[1:]))


# ================================================================ [2] JUDGES + [3] RULES
def js_frac(o) -> Fr:
    return Fr(o["v"], o["L"])


SUMMARY = {}
for aid in D["ids"]:
    X = A[aid]
    goal = X["goal"]
    for R in X["rules"]:
        rid = R["id"]
        mine_loss = []
        for k, I in enumerate(X["ins"]):
            g, b = R["outs"][k], R["bests"][k]
            where = f"{aid}/{rid} input {k + 1} {json.dumps(I)}"
            if aid == "meet":
                ivs = I["ivs"]
                opt = meet_opt(ivs)
                check(b["v"] == opt and len(b["pick"]) == opt and len(set(b["pick"])) == opt and no_clash(ivs, b["pick"]), f"[2] {where}: judge {b} vs brute {opt}")
                picks = meet_rule(ivs, rid)
                check(g["pick"] == picks and g["v"] == len(picks), f"[3] {where}: rule gives {g}, by definition {picks}")
                lost = len(picks) < opt
            elif aid == "coins":
                cs, a = R["coins"], I["a"]
                opt = coin_min_brute(cs, a)
                check(b["v"] == opt and sum(b["used"]) == a and len(b["used"]) == opt and set(b["used"]) <= set(cs), f"[2] {where}: judge {b} vs brute {opt}")
                used = coin_greedy(cs, a)
                check(g["used"] == used and g["v"] == len(used), f"[3] {where}: rule gives {g}, by definition {used}")
                lost = used is None or len(used) > opt
            elif aid == "knap":
                items, W, cut = I["items"], I["W"], R["cut"]
                opt = knap_cut_opt_kg(items, W) if cut else knap_whole_opt(items, W)
                if cut:
                    check(opt == knap_cut_opt_lp(items, W), f"[2] {where}: the two cut-allowed brute forces disagree")
                L = 1
                for w, _ in items:
                    L = L * w // gcd(L, w)
                check(b["L"] == L and g["L"] == L, f"[2] {where}: L = {b['L']}, lcm = {L}")
                shown = sum((Fr(items[i][1]) for i in b["take"]), Fr(0)) + (Fr(items[b["part"][0]][1] * b["part"][1], items[b["part"][0]][0]) if b["part"] else 0)
                wt = sum(items[i][0] for i in b["take"]) + (b["part"][1] if b["part"] else 0)
                part_ok = not b["part"] or (cut and b["part"][0] not in b["take"] and 0 < b["part"][1] < items[b["part"][0]][0])
                check(js_frac(b) == opt and shown == opt and wt <= W and part_ok and len(set(b["take"])) == len(b["take"]), f"[2] {where}: judge {b} vs brute {opt}")
                key, kcut = KNAP_RULE[rid]
                val, take, part = knap_rule(items, W, key, kcut)
                check(js_frac(g) == val and g["take"] == take and g["part"] == part, f"[3] {where}: rule gives {g}, by definition {val} {take} {part}")
                lost = val < opt
            else:  # jump
                nums = I["nums"]
                opt = jump_brute(nums)
                check(opt is not None and b["v"] == opt and opt == bfs_jumps(nums) and jump_path_ok(nums, b["path"]) and len(b["path"]) - 1 == opt, f"[2] {where}: judge {b} vs brute {opt}")
                v, path, stuck = jump_rule(nums, rid)
                check(g["v"] == v and g["path"] == path and g.get("stuck") == stuck, f"[3] {where}: rule gives {g}, by definition {v} {path} stuck {stuck}")
                lost = v is None or v > opt
            if lost:
                mine_loss.append(k)
        res = R["res"]
        COUNT["rule × input runs"] += len(X["ins"])
        check(res["lossAt"] == mine_loss, f"[3] {aid}/{rid}: the lab's losses {res['lossAt'][:6]}… differ from the recomputed {mine_loss[:6]}…")
        check(res["wins"] == len(X["ins"]) - len(mine_loss) and res["N"] == len(X["ins"]), f"[3] {aid}/{rid}: wins {res['wins']}")
        if mine_loss:
            k0 = mine_loss[0]
            f = res["first"]
            check(f is not None and f["k"] == k0 and f["I"] == X["ins"][k0] and f["g"] == R["outs"][k0] and f["b"] == R["bests"][k0], f"[3] {aid}/{rid}: the reported smallest loss is not input {k0 + 1}")
            size = GEN[aid][2] if aid in GEN else (lambda I: (I["a"],))
            check(size(X["ins"][k0]) == min(size(X["ins"][k]) for k in mine_loss), f"[3] {aid}/{rid}: a smaller generated input also loses")
            check(all(k not in mine_loss for k in range(k0)), f"[3] {aid}/{rid}: an earlier input loses")
            COUNT["smallest losses reproduced"] += 1
        else:
            check(res["first"] is None, f"[3] {aid}/{rid}: a smallest loss is reported but nothing loses")
        SUMMARY[(aid, rid)] = (len(X["ins"]) - len(mine_loss), len(X["ins"]), mine_loss[0] if mine_loss else None)


# ================================================================ [4] TRUTH
def rule_of(aid, rid):
    return next(R for R in A[aid]["rules"] if R["id"] == rid)


for aid in D["ids"]:
    for R in A[aid]["rules"]:
        wins, N, first = SUMMARY[(aid, R["id"])]
        where = f"[4] {aid}/{R['id']} ({R['truth']})"
        check(R["truth"] in ("broken", "hidden", "proven", "true"), f"{where}: unknown truth")
        if R["truth"] == "broken":
            check(first is not None, f"{where}: never loses inside the suite")
            check(R["m"] in D["mis"], f"{where}: a wrong rule needs a misconception tag for a SURVIVES call")
        elif R["truth"] == "hidden":
            check(first is None, f"{where}: loses inside the suite, so it isn't hidden")
            check(R["m"] in D["mis"] and R["ce"] is not None and R["ceNote"], f"{where}: needs a tag, a counterexample and a note")
        else:
            check(first is None, f"{where}: loses inside the suite")
            check(R["m"] is None, f"{where}: a correct rule carries a SURVIVES tag")
        check(bool(R["why"]), f"{where}: no why")
        if R["truth"] == "proven":
            P = next((P for P in D["proofs"] if P["id"] == R["proof"]), None)
            check(P is not None and P["arena"] == aid and P["rule"] == R["id"], f"{where}: proof {R['proof']} doesn't point back")
        if R["truth"] == "true":
            check(bool(R["note"]), f"{where}: no note saying how it's proved")

# the hidden rule: FEWEST CONFLICTS
conf = rule_of("meet", "conf")
ce = conf["ce"]["ivs"]
c_pick, c_opt = meet_rule(ce, "conf"), meet_opt(ce)
check(len(c_pick) < c_opt, f"[4] meet/conf: its counterexample doesn't beat it ({len(c_pick)} vs {c_opt})")
check(conf["hidden"]["g"]["pick"] == c_pick and conf["hidden"]["b"]["v"] == c_opt and no_clash(ce, conf["hidden"]["b"]["pick"]) and conf["hidden"]["lost"], f"[4] meet/conf: the lab's live judging of the counterexample differs: {conf['hidden']}")
check(len(ce) > 8 and f"these {len(ce)} meetings" in conf["ceNote"] and "never use more than 8" in conf["ceNote"], f"[4] meet/conf: the note must quote {len(ce)} meetings and the tests' limit of 8")
check(SUMMARY[("meet", "conf")][0] == 600 and "beat all 600 tests" in conf["why"], "[4] meet/conf: 'beat all 600 tests' must be true")
COUNT["hidden counterexamples"] += 1

# beyond the suite: earliest end on every multiset of up to 5 meetings in 0..5 and of 6 meetings in 0..4
small_meets = []
for T, ns in ((5, range(1, 6)), (4, (6,))):
    allv = [(s, e) for s in range(T) for e in range(s + 1, T + 1)]
    for n in ns:
        small_meets += [list(c) for c in combinations_with_replacement(allv, n)]
bad = [ivs for ivs in small_meets if len(meet_rule(ivs, "end")) != meet_opt(ivs)]
check(not bad, f"[4] meet/end: loses on {bad[:2]}")
COUNT["exhaustive meeting sets"] += len(small_meets)

# beyond the suite: cut-allowed ratio-first on every bag of up to 3 items, weights 1–4, values 1–6, capacity 1–7
cnt = 0
for n in (1, 2, 3):
    for items in product([(w, v) for w in range(1, 5) for v in range(1, 7)], repeat=n):
        items = [list(x) for x in items]
        for W in range(1, 8):
            cnt += 1
            if knap_rule(items, W, "ratio", True)[0] != knap_cut_opt_lp(items, W):
                check(False, f"[4] knap/rcut: loses on {items} cap {W}")
COUNT["exhaustive knapsack bags"] += cnt

# beyond the suite: farthest next reach on every array of 2–7 squares, values 0–4, end reachable; and 'stays ahead'
cnt = 0
for n in range(2, 8):
    for nums in product(range(5), repeat=n):
        nums = list(nums)
        opt = bfs_jumps(nums)
        if opt is None:
            continue
        cnt += 1
        v, path, _ = jump_rule(nums, "next")
        check(v == opt, f"[4] jump/next: {nums} takes {v}, best {opt}")
        exact = {0}  # squares where SOME plan stands after k jumps
        for k, p in enumerate(path[:-1]):
            mine = min(n - 1, p + nums[p])
            others = max(min(n - 1, q + nums[q]) for q in exact)
            check(mine >= others, f"[4] jump/next: stays-ahead fails on {nums} after {k} jumps ({mine} < {others})")
            exact = {j for q in exact if q < n - 1 for j in range(q + 1, min(n - 1, q + nums[q]) + 1)}
            if not exact:
                break
COUNT["exhaustive jump arrays"] += cnt
check("greedy stays ahead" in rule_of("jump", "next")["note"] and "any plan with the same number of jumps" in rule_of("jump", "next")["note"], "[4] jump/next: the note must state the checked claim")

# coins: the canonical sets on every amount up to 500; the notes' sums; the Kozen–Zaks bound on every small coin set
for R in A["coins"]["rules"]:
    cs = sorted(R["coins"], reverse=True)
    dp = coin_min_dp(R["coins"], 500)
    fails = [a for a in range(1, 501) if (lambda u: u is None or len(u) > dp[a])(coin_greedy(R["coins"], a))]
    if R["truth"] == "true":
        check(not fails, f"[4] coins/{R['id']}: biggest-first fails at {fails[:3]}")
        s = cs[0] + cs[1]
        check(f"{cs[0]} + {cs[1]} = {s}" in R["note"] and s <= 99 and "every amount up to 99" in R["note"] and "Kozen & Zaks, 1994" in R["note"], f"[4] coins/{R['id']}: the note must quote {cs[0]} + {cs[1]} = {s} (inside the tested range)")
        check(not [a for a in range(1, 100) if coin_greedy(R["coins"], a) is None or len(coin_greedy(R["coins"], a)) > dp[a]], f"[4] coins/{R['id']}: fails inside the test")
    else:
        check(fails and fails[0] < cs[0] + cs[1], f"[4] coins/{R['id']}: smallest failure {fails[:1]} not below {cs[0]} + {cs[1]}")
kz = 0
for m in (3, 4):
    for rest in combinations(range(2, 31 if m == 3 else 26), m - 1):
        cs = (1,) + rest
        top = cs[-1] + cs[-2]
        lim = 3 * top + 20
        dp = coin_min_dp(cs, lim)
        fails = [a for a in range(1, lim + 1) if len(coin_greedy(cs, a)) > dp[a]]
        kz += 1
        check(not fails or fails[0] < top, f"[4] Kozen–Zaks: coins {cs} first fail at {fails[:1]}, not below {top}")
COUNT["coin sets checked against Kozen–Zaks"] += kz

# the numbers the whys quote
toy, us20 = rule_of("coins", "toy"), rule_of("coins", "us20")
for R, amt, gu, bu, txt in ((toy, 6, [4, 1, 1], [3, 3], ["6 = 4 + 1 + 1", "3 + 3 is fewer"]), (us20, 40, [25, 10, 5], [20, 20], ["40 = 25 + 10 + 5", "20 + 20 is fewer"])):
    f = R["res"]["first"]
    check(f and f["I"]["a"] == amt and coin_greedy(R["coins"], amt) == gu and sorted(f["b"]["used"], reverse=True) == bu and coin_min_brute(R["coins"], amt) == len(bu) and all(t in R["why"] for t in txt), f"[4] coins/{R['id']}: the why's numbers don't match the smallest loss")
COUNT["quoted numbers"] += 2

# fmtMoney shows exact values
for v, L, s in D["fmt"]:
    fr = Fr(v, L)
    w, r = divmod(fr.numerator, fr.denominator)
    want = f"${fr.numerator}" if fr.denominator == 1 else "$" + (f"{w} " if w else "") + f"{r}/{fr.denominator}"
    check(s == want, f"[4] fmtMoney({v}, {L}) = {s}, want {want}")


# ================================================================ [5] PROOFS
def linear_extensions(lines):
    out, cur, used = [], [], set()

    def go():
        if len(cur) == len(lines):
            out.append(tuple(cur))
            return
        for l in lines:
            if l["id"] not in used and all(d in used for d in l["needs"]):
                used.add(l["id"])
                cur.append(l["id"])
                go()
                cur.pop()
                used.discard(l["id"])

    go()
    return out


BEAT = {b: k for k, b in enumerate(D["beats"])}
for P in D["proofs"]:
    where = f"[5] proof {P['id']}"
    ids = [l["id"] for l in P["lines"]]
    dids = [d["id"] for d in P["decoys"]]
    check(len(set(ids)) == len(ids) and len(set(dids)) == len(dids) and not set(ids) & set(dids), f"{where}: duplicate ids")
    check(all(d in ids and d != l["id"] for l in P["lines"] for d in l["needs"]), f"{where}: a need points nowhere")
    ext = linear_extensions(P["lines"])
    lab = [tuple(o) for o in P["orders"]]
    check(len(ext) > 0 and set(ext) == set(lab) and len(lab) == len(set(lab)), f"{where}: the lab accepts {len(lab)} orders, the needs allow {len(ext)}")
    check(tuple(ids) in ext, f"{where}: the listed order isn't valid")
    check(all(all(BEAT[a] <= BEAT[b] for a, b in zip(o, o[1:])) for o in ([P["lines"][ids.index(i)]["beat"] for i in o] for o in ext)), f"{where}: an accepted order breaks the template order")
    check({l["beat"] for l in P["lines"]} == set(D["beats"]), f"{where}: not every beat of the template is used")
    check(all(l["t"] and l["why"] for l in P["lines"]) and all(d["t"] and d["why"] and d["m"] in D["mis"] for d in P["decoys"]), f"{where}: a line or decoy lacks text, why or tag")
    check(1 <= len(P["decoys"]) <= 2 and 6 <= len(P["lines"]) <= 9, f"{where}: {len(P['lines'])} lines + {len(P['decoys'])} decoys")
    COUNT["proof orders validated"] += len(ext)

# EARLIEST END: every line's claim on every small instance (every best schedule B of every set)
endP = next(P for P in D["proofs"] if P["id"] == "end")
cases = 0
for ivs in small_meets:
    opt = meet_opt(ivs)
    g = min(range(len(ivs)), key=lambda i: (ivs[i][1], ivs[i][0], i))  # 'the meeting that ends first' = greedy's first pick
    check(meet_rule(ivs, "end")[0] == g, f"[5] end/g: greedy's first pick isn't the earliest end on {ivs}")
    left = [i for i in range(len(ivs)) if i != g and not ov(ivs[i], ivs[g])]
    rest_opt = meet_opt([ivs[i] for i in left])
    for B in meet_all_best(ivs):
        cases += 1
        Bt = sorted(B, key=lambda i: (ivs[i][0], ivs[i][1]))  # B in time order
        b = Bt[0]
        check(all(ivs[i][0] >= ivs[b][1] for i in Bt[1:]), f"[5] end/fits: in B, a meeting starts before b ends ({ivs}, {B})")
        if b != g:
            check(ivs[b][1] >= ivs[g][1], f"[5] end/diff: b ends before g ({ivs}, {B})")
            check(g not in B, f"[5] end/same: g is in B but not first ({ivs}, {B})")
        S = [g] + [i for i in Bt if i != b]
        check(no_clash(ivs, S), f"[5] end/fits: the swapped schedule clashes ({ivs}, {B})")
        check(len(set(S)) == len(B) == opt, f"[5] end/same: the swap changes the size ({ivs}, {B})")
        Sg = [i for i in S if i != g]
        check(all(i in left for i in Sg) and len(Sg) == rest_opt, f"[5] end/rest: without g, S isn't a best schedule of what's left ({ivs}, {B})")
    check(len(meet_rule(ivs, "end")) == opt, f"[5] end/ind: greedy isn't optimal on {ivs}")
COUNT["exchange steps checked (meetings)"] += cases


# BEST VALUE PER KG (cut allowed): every best packing (in whole kg) of every small bag walks to G by the proof's swaps
def kg_vector(items, take, part):
    x = [0] * len(items)
    for i in take:
        x[i] = items[i][0]
    if part:
        x[part[0]] = part[1]
    return x


cases = 0
for n in (1, 2, 3):
    for items in product([(w, v) for w in range(1, 5) for v in range(1, 5)], repeat=n):
        items = [list(x) for x in items]
        L = 1
        for w, _ in items:
            L = L * w // gcd(L, w)
        per = [v * L // w for w, v in items]  # value per kg in units of $1/L
        order = knap_order(items, "ratio")
        for W in range(1, 7):
            val, take, part = knap_rule(items, W, "ratio", True)
            G = kg_vector(items, take, part)
            vec = list(product(*[range(w + 1) for w, _ in items]))
            vals = {y: sum(p * k for p, k in zip(per, y)) for y in vec if sum(y) <= W}
            best = max(vals.values())
            check(Fr(best, L) == val, f"[5] knap/rep: G isn't a best packing ({items}, {W})")
            for y0 in [y for y, v in vals.items() if v == best]:
                y = list(y0)
                steps = 0
                while y != G:
                    cases += 1
                    steps += 1
                    p = next(q for q in range(n) if y[order[q]] != G[order[q]])  # the first item on the list where they differ
                    i = order[p]
                    if not check(y[i] < G[i], f"[5] knap/less: B takes more of item {i} than G ({items}, {W}, {y0})"):
                        break
                    delta = G[i] - y[i]
                    free = W - sum(y)
                    later = sum(y[order[q]] for q in range(p + 1, n))
                    if not check(free + later >= delta, f"[5] knap/move: not enough kg to move ({items}, {W}, {y0})"):
                        break
                    y2 = y[:]
                    y2[i] += delta
                    need = delta - min(free, delta)
                    for q in range(n - 1, p, -1):  # take the rest from the items furthest down the list
                        j = order[q]
                        t = min(need, y2[j])
                        y2[j] -= t
                        need -= t
                    check(need == 0 and sum(y2) <= W and all(0 <= y2[j] <= items[j][0] for j in range(n)), f"[5] knap/move: the moved packing doesn't fit ({items}, {W}, {y0})")
                    v2 = sum(pp * k for pp, k in zip(per, y2))
                    check(v2 >= vals[tuple(y)] and v2 == best, f"[5] knap/keep: moving kg lowered the value ({items}, {W}, {y0})")
                    check(all(y2[order[q]] == G[order[q]] for q in range(p + 1)), f"[5] knap/rep: the new packing doesn't match G further down ({items}, {W}, {y0})")
                    y = y2
                    if not check(steps <= n, f"[5] knap/rep: more swaps than items ({items}, {W}, {y0})"):
                        break
COUNT["exchange steps checked (knapsack)"] += cases

# the decoys are false, shown by concrete instances
dec = {(P["id"], d["id"]): d for P in D["proofs"] for d in P["decoys"]}
d = dec[("end", "tests")]
check(SUMMARY[("meet", "end")][0] == 600 and SUMMARY[("meet", "conf")][0] == 600 and len(c_pick) < c_opt and "600" in d["t"] and "FEWEST CONFLICTS also matched the judge on all 600 tests" in d["why"], "[5] decoy end/tests: FEWEST CONFLICTS must pass all 600 tests and still lose")
d = dec[("end", "short")]
ivs = [[0, 3], [2, 4]]
gi = min(range(2), key=lambda i: (ivs[i][1], ivs[i][0], i))
si = min(range(2), key=lambda i: (ivs[i][1] - ivs[i][0], ivs[i][0], i))
check(gi == 0 and si == 1 and "[0, 3) and [2, 4), [0, 3) ends first but [2, 4) is shorter" in d["why"], "[5] decoy end/short: the quoted pair doesn't show it")
d = dec[("knap", "whole")]
items, W = [[1, 2], [2, 3]], 2
check(knap_rule(items, W, "ratio", False)[0] == 2 and knap_whole_opt(items, W) == 3 and "a 2 kg bag with 1 kg for $2 and 2 kg for $3 — greedy packs $2, the best is $3" in d["why"], "[5] decoy knap/whole: the quoted bag doesn't break whole-item ratio-first")
d = dec[("knap", "value")]
items, W = [[1, 2], [3, 3]], 1
check(knap_order(items, "ratio")[0] == 0 and max(range(2), key=lambda i: items[i][1]) == 1 and knap_rule(items, W, "value", True)[0] == 1 and knap_cut_opt_lp(items, W) == 2
      and "1 kg for $2 comes before 3 kg for $3" in d["why"] and "with a 1 kg bag: $1 against $2" in d["why"], "[5] decoy knap/value: the quoted bag doesn't show it")
COUNT["decoys disproved"] += 4
check(len(dec) == 4, f"[5] {len(dec)} decoys, 4 checked")


# ================================================================ [6] TAGS
for m, M in D["mis"].items():
    check(all(M.get(k) for k in ("name", "short", "what", "say", "fix")), f"[6] misconception {m} incomplete")
used = Counter(R["m"] for X in A.values() for R in X["rules"] if R["m"])
used.update(o["m"] for o in D["honest"]["options"] if o.get("m"))
used.update(d["m"] for P in D["proofs"] for d in P["decoys"])
if any(R["truth"] in ("proven", "true") for X in A.values() for R in X["rules"]):
    used["never"] += 1  # calling a correct rule BREAKS is tagged "never"
check(set(used) == set(D["mis"]), f"[6] misconceptions never reachable: {set(D['mis']) - set(used)}; unknown: {set(used) - set(D['mis'])}")
opts = D["honest"]["options"]
check(sum(1 for o in opts if o.get("ok")) == 1 and all(o.get("m") in D["mis"] for o in opts if not o.get("ok")) and all(not o.get("m") for o in opts if o.get("ok")), "[6] honest question: needs exactly one right option and tagged wrong ones")
check(len({o["v"] for o in opts}) == len(opts) and bool(D["honest"]["why"]), "[6] honest question: duplicate options or no why")
check(all(len(X["rules"]) == 4 for X in A.values()), "[6] every arena needs 4 contenders (keys 1–4)")
check(all(any(R["truth"] in ("proven", "true") for R in X["rules"]) and any(R["truth"] in ("broken", "hidden") for R in X["rules"]) for X in A.values()), "[6] every arena needs a survivor and a broken rule")


# ================================================================ report
print(f"[1] generator: {COUNT['rng draws compared']} mulberry32 draws match; {COUNT['generated inputs reproduced']} seeded inputs regenerated draw for draw, sorted smallest first, inside their stated bounds")
print(f"[2] judges + [3] rules: {COUNT['rule × input runs']} rule × input runs — brute force = the lab's judge, rule by definition = the lab's rule; {COUNT['smallest losses reproduced']} smallest losses reproduced")
for aid in D["ids"]:
    print("      " + aid.ljust(6) + "  ".join(f"{rid} {w}/{N}" + (f" (first loss #{f + 1})" if f is not None else "") for (a, rid), (w, N, f) in SUMMARY.items() if a == aid))
print(f"[4] truth: {COUNT['hidden counterexamples']} hidden counterexample; beyond the suite {COUNT['exhaustive meeting sets']} meeting sets, {COUNT['exhaustive knapsack bags']} bags, {COUNT['exhaustive jump arrays']} jump arrays; {COUNT['coin sets checked against Kozen–Zaks']} coin sets obey Kozen–Zaks; {COUNT['quoted numbers']} quoted counterexamples")
print(f"[5] proofs: {COUNT['proof orders validated']} accepted orders = the orders the needs allow; {COUNT['exchange steps checked (meetings)']} best schedules and {COUNT['exchange steps checked (knapsack)']} knapsack swaps checked step by step; {COUNT['decoys disproved']} decoys disproved")
print(f"[6] tags: {sum(used.values())} uses across {len(used)} misconceptions; honest question checked")
if FAILS:
    print(f"\n{len(FAILS)} FAILED of {COUNT['checks']} checks:")
    for f in FAILS[:80]:
        print("  ✗", f)
    if len(FAILS) > 80:
        print(f"  … and {len(FAILS) - 80} more")
    sys.exit(1)
print(f"\nALL OK ({COUNT['checks']} checks)")
