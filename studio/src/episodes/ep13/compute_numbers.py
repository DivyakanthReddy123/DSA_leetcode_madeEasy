#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E13 (ORDER OF OPERATIONS) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep13\\compute_numbers.py

Recomputes every plan, trace, count and checkpoint answer with assertions, runs every code listing the video shows
in a fresh CPython process (each must be valid Python that solves its problem), checks each listing against
independent oracles that never run Kahn's algorithm (every permutation of the courses for small plans, a Warshall
transitive closure -- "some course reaches itself" -- for bigger ones, a relaxation-until-stable longest path for the
parallel courses, a fixpoint scan for the recipes ...), checks every checkpoint option (exactly one is right), the
narration's numbers, the flashcards, the pattern card, the match cards against site/data/problems.js and
studio/src/lib/problems.ts, and every T.word phrase in scenes.tsx, then writes numbers.json next to this file
(scenes.tsx imports it for its plans, traces and code). Exit code 1 if anything disagrees.

Conventions: a prerequisite pair is LeetCode 207's [course, pre] ("to take course, first take pre"); it is drawn as
the arrow pre -> course; unlocks[pre] lists the courses an arrow leaves pre for, in the order of the pairs.
"""
import itertools
import json
import math
import random
import re
import subprocess
import sys
from collections import deque
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
sys.set_int_max_str_digits(100_000)

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
FAILS = []


def check(cond, what):
    if not cond:
        FAILS.append(what)
        print("  FAIL:", what)
    return cond


def run_listing(code, tail, timeout=300):
    """run a code listing + a test tail in a fresh CPython process; return (stdout, returncode)"""
    p = subprocess.run([sys.executable, "-I", "-c", code + "\n" + tail], capture_output=True, text=True, timeout=timeout)
    if p.returncode != 0:
        print(p.stderr[-1500:])
    return p.stdout.strip(), p.returncode


def load(code, name, extra=None):
    ns = dict(extra or {})
    exec(code, ns)
    return ns[name]


def strip_comments(code):
    """the listing without comments, trailing spaces and blank lines (to compare two listings)"""
    out_ = []
    for l in code.split("\n"):
        l = l.split("#")[0].rstrip()
        if l:
            out_.append(l)
    return out_


def line_of(code, needle, nth=0):
    """1-based line number of the nth line containing needle"""
    hits = [i + 1 for i, l in enumerate(code.split("\n")) if needle in l]
    return hits[nth] if len(hits) > nth else -1


out = {}
RATE = 10**7  # simple Python steps per second (the site's Constraint Flick model)
script = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
cps = script["checkpoints"]


# --------------------------------------------------------------------------------------------------
# graph helpers + independent oracles (none of them runs Kahn's algorithm)
# --------------------------------------------------------------------------------------------------
def build(n, pairs):
    unlocks = [[] for _ in range(n)]
    indeg = [0] * n
    for course, pre in pairs:
        unlocks[pre].append(course)
        indeg[course] += 1
    return unlocks, indeg


def valid_order(n, pairs, order):
    if sorted(order) != list(range(n)):
        return False
    pos = {c: i for i, c in enumerate(order)}
    return all(pos[pre] < pos[course] for course, pre in pairs)


def all_orders(n, pairs):
    """every valid order, by trying every permutation (n <= 8)"""
    return [list(p) for p in itertools.permutations(range(n)) if valid_order(n, pairs, p)]


def perm_possible(n, pairs):
    return any(valid_order(n, pairs, p) for p in itertools.permutations(range(n)))


def closure(n, arrows):
    """Warshall: reach[u][v] = a path of >= 1 arrows from u to v"""
    reach = [[False] * n for _ in range(n)]
    for u, v in arrows:
        reach[u][v] = True
    for k in range(n):
        for i in range(n):
            if reach[i][k]:
                rk = reach[k]
                ri = reach[i]
                for j in range(n):
                    if rk[j]:
                        ri[j] = True
    return reach


def closure_possible(n, pairs):
    """an order exists iff no course reaches itself"""
    reach = closure(n, [(pre, course) for course, pre in pairs])
    return not any(reach[i][i] for i in range(n))


def on_cycle(n, pairs):
    reach = closure(n, [(pre, course) for course, pre in pairs])
    return {i for i in range(n) if reach[i][i]}


def rand_pairs(rng, n, p):
    return [[a, b] for a in range(n) for b in range(n) if a != b and rng.random() < p]


def rand_dag_pairs(rng, n, p):
    """a random plan with no cycle: arrows only go forward in a hidden random order"""
    perm = list(range(n))
    rng.shuffle(perm)
    pairs = [[perm[j], perm[i]] for i in range(n) for j in range(i + 1, n) if rng.random() < p]
    rng.shuffle(pairs)
    return pairs


def kahn_trace(n, pairs):
    """Kahn's algorithm step by step (the listing's order: queue starts in course order, pops from the left)"""
    unlocks, indeg = build(n, pairs)
    indeg = indeg[:]
    queue = deque(c for c in range(n) if indeg[c] == 0)
    steps = [{"k": "init", "indeg": indeg[:], "queue": list(queue)}]
    order = []
    while queue:
        c = queue.popleft()
        order.append(c)
        steps.append({"k": "pop", "c": c, "queue": list(queue), "order": order[:]})
        for nxt in unlocks[c]:
            indeg[nxt] -= 1
            if indeg[nxt] == 0:
                queue.append(nxt)
            steps.append({"k": "dec", "c": c, "x": nxt, "to": indeg[nxt], "push": indeg[nxt] == 0, "queue": list(queue)})
    return order, steps, indeg


# --------------------------------------------------------------------------------------------------
# 01 · THE PROBLEM -- the hook, LC 207, step 1 (constraints), step 2 (brute force)
# --------------------------------------------------------------------------------------------------
HOOK = ["PROGRAMMING", "DATA STRUCTURES", "ALGORITHMS"]
hook_pairs = [[1, 0], [2, 1]]  # data structures needs programming, algorithms needs data structures
check(all_orders(3, hook_pairs) == [[0, 1, 2]], "the hook chain has exactly one order: programming, data structures, algorithms")
check(not perm_possible(3, hook_pairs + [[0, 2]]), "...and the red arrow algorithms -> programming leaves no order at all")

LC207_EX = [(2, [[1, 0]], True), (2, [[1, 0], [0, 1]], False)]
for n_, pr_, want in LC207_EX:
    check(perm_possible(n_, pr_) == want == closure_possible(n_, pr_), f"LC 207 example {pr_} -> {want} (permutations, closure)")

NMAX, EMAX = 2000, 5000
STEPS = NMAX + EMAX
FACT_DIGITS = len(str(math.factorial(NMAX)))
FACT_LEAD = str(math.factorial(NMAX))[:2]
check(FACT_DIGITS == 5736 and FACT_LEAD == "33", f"2,000! has {FACT_DIGITS} digits, ≈ {FACT_LEAD[0]}.{FACT_LEAD[1]}·10^{FACT_DIGITS - 1}")
check(STEPS == 7000 and STEPS / RATE < 0.001, f"one pass over courses and prerequisites: {NMAX:,} + {EMAX:,} = {STEPS:,} steps ('just seven thousand')")

BRUTE = """def can_finish_brute(n, prerequisites):
    taken = [False] * n
    for _ in range(n):                     # one course a round
        missing = [0] * n
        for course, pre in prerequisites:  # recount them all
            if not taken[pre]:
                missing[course] += 1
        ready = [c for c in range(n)
                 if not taken[c] and missing[c] == 0]
        if not ready:
            return False                   # stuck: a cycle
        taken[ready[0]] = True
    return True"""

KAHN = """from collections import deque

def can_finish(n, prerequisites):
    unlocks = [[] for _ in range(n)]
    indeg = [0] * n                    # prerequisites left
    for course, pre in prerequisites:
        unlocks[pre].append(course)    # arrow pre -> course
        indeg[course] += 1
    queue = deque(c for c in range(n) if indeg[c] == 0)
    order = []
    while queue:
        c = queue.popleft()            # a ready course
        order.append(c)
        for nxt in unlocks[c]:         # cross off its arrows
            indeg[nxt] -= 1
            if indeg[nxt] == 0:        # its last prerequisite
                queue.append(nxt)
    return len(order) == n             # short: a cycle"""

TAIL207 = """
print(can_finish_brute(2, [[1, 0]]), can_finish_brute(2, [[1, 0], [0, 1]]), can_finish(2, [[1, 0]]), can_finish(2, [[1, 0], [0, 1]]))
print(can_finish(1, []), can_finish_brute(1, []), can_finish(3, [[1, 0], [2, 1], [0, 2]]), can_finish(3, [[2, 0], [2, 1]]))
"""
got, rc = run_listing(BRUTE + "\n\n" + KAHN, TAIL207)
check(rc == 0 and got.split("\n") == ["True False True False", "True True False True"], f"LC 207 examples (+ tiny plans) for brute.py and kahn.py ({got!r})")
can_finish_brute = load(BRUTE, "can_finish_brute")
can_finish = load(KAHN, "can_finish")
rng = random.Random(207)
n_rand = 0
for _ in range(3000):
    n_ = rng.randint(1, 6)
    pr_ = rand_pairs(rng, n_, rng.choice((0.12, 0.25, 0.4)))
    want = perm_possible(n_, pr_)
    n_rand += 1
    check(can_finish(n_, pr_) == want == can_finish_brute(n_, pr_) == closure_possible(n_, pr_), f"kahn == brute == permutations == closure on {n_} {pr_}")
for _ in range(1500):
    n_ = rng.randint(7, 12)
    pr_ = rand_pairs(rng, n_, rng.choice((0.05, 0.1, 0.18))) if rng.random() < 0.5 else rand_dag_pairs(rng, n_, 0.35)
    want = closure_possible(n_, pr_)
    n_rand += 1
    check(can_finish(n_, pr_) == want == can_finish_brute(n_, pr_), f"kahn == brute == closure on {n_} {pr_}")
check(n_rand >= 4500, f"{n_rand} random plans: kahn.py == brute.py == the oracles")


def brute_checks(n, pairs):
    """the brute force instrumented: per round it reads every pair (the recount) and checks every course (the scan)"""
    taken = [False] * n
    checks = 0
    rounds = []
    for _ in range(n):
        missing = [0] * n
        for course, pre in pairs:
            checks += 1
            if not taken[pre]:
                missing[course] += 1
        checks += n
        ready = [c for c in range(n) if not taken[c] and missing[c] == 0]
        rounds.append({"missing": [missing[c] if not taken[c] else None for c in range(n)], "ready": ready, "take": ready[0] if ready else None})
        if not ready:
            return False, checks, rounds
        taken[ready[0]] = True
    return True, checks, rounds


rng = random.Random(2)
for _ in range(800):
    n_ = rng.randint(1, 9)
    pr_ = rand_dag_pairs(rng, n_, 0.4)
    ok_, ch_, rd_ = brute_checks(n_, pr_)
    check(ok_ and ch_ == n_ * (n_ + len(pr_)) and len(rd_) == n_, "a plan you can finish costs the brute force exactly n rounds x (n + E) checks")
    pr2 = rand_pairs(rng, n_, 0.3)
    ok2, ch2, _ = brute_checks(n_, pr2)
    check(ok2 == closure_possible(n_, pr2) and ch2 <= n_ * (n_ + len(pr2)), "...and never more")
BRUTE_CHECKS = NMAX * (NMAX + EMAX)
check(BRUTE_CHECKS == 14_000_000, f"2,000 rounds x 7,000 checks = {BRUTE_CHECKS:,} ('fourteen million')")
# one full-size plan, really run: 2,000 courses, 5,000 prerequisites, no cycle -> exactly 1.4e7 checks
rng = random.Random(14)
big = set()
while len(big) < EMAX:
    a_, b_ = rng.randrange(NMAX), rng.randrange(NMAX)
    if a_ != b_:
        big.add((max(a_, b_), min(a_, b_)))  # course needs a smaller-numbered course: no cycle
BIG = [list(x) for x in sorted(big)]
ok_big, ch_big, _ = brute_checks(NMAX, BIG)
check(ok_big and ch_big == BRUTE_CHECKS and can_finish(NMAX, BIG), f"a real 2,000-course, 5,000-prerequisite plan: the brute force makes {ch_big:,} checks")
BRUTE_SEC = BRUTE_CHECKS / RATE
check(abs(BRUTE_SEC - 1.4) < 1e-9, f"{BRUTE_CHECKS:,} checks ≈ {BRUTE_SEC} s at 10^7 steps/s")
# the step-2 picture: LC 210's example 2 plan, round by round
MINI_N, MINI = 4, [[1, 0], [2, 0], [3, 1], [3, 2]]
ok_m, ch_m, rounds_m = brute_checks(MINI_N, MINI)
check(ok_m and ch_m == 32 and [r["take"] for r in rounds_m] == [0, 1, 2, 3], f"mini plan: 4 rounds x (4 + 4) = {ch_m} checks, takes 0, 1, 2, 3")
check([r["missing"] for r in rounds_m] == [[0, 1, 1, 2], [None, 0, 0, 2], [None, None, 0, 1], [None, None, None, 0]], f"mini plan recounts {[r['missing'] for r in rounds_m]}")
check([r["ready"] for r in rounds_m] == [[0], [1, 2], [2], [3]], "mini plan ready lists")

# the recursion warning: a recursive search down a chain of 2,000 courses
CHAIN = [[i + 1, i] for i in range(NMAX - 1)]  # course i + 1 needs course i
REC_TAIL = f"""
import sys
depth = [0]
def probe(k):
    depth[0] = k
    probe(k + 1)
try:
    probe(1)
except RecursionError:
    pass
chain = [[i + 1, i] for i in range({NMAX - 1})]
try:
    print("no error", can_finish({NMAX}, chain))
except RecursionError:
    print("RecursionError", sys.getrecursionlimit(), depth[0])
"""

# --------------------------------------------------------------------------------------------------
# 02 · SMALL CASES -- the six-course plan, cp1, Kahn's by hand, the cycle (step 3)
# --------------------------------------------------------------------------------------------------
PLAN_N = 6
PLAN = [[1, 3], [5, 3], [5, 0], [4, 1], [4, 5], [2, 1], [2, 4]]  # [course, pre]
ARROWS = [[pre, course] for course, pre in PLAN]
check(ARROWS == [[3, 1], [3, 5], [0, 5], [1, 4], [5, 4], [1, 2], [4, 2]], f"the plan's arrows {ARROWS}")
P_UNLOCKS, P_INDEG = build(PLAN_N, PLAN)
check(P_INDEG == [0, 1, 2, 0, 2, 2] and P_UNLOCKS == [[5], [4, 2], [], [1, 5], [2], [4]], f"in-degrees {P_INDEG}, unlocks {P_UNLOCKS}")
ORDERS = all_orders(PLAN_N, PLAN)
N_ORDERS = len(ORDERS)
check(N_ORDERS == 5, f"the plan has {N_ORDERS} valid orders ('five valid orders')")
CP1 = cps["cp1"]
cp1_orders = [[int(x) for x in o.split(", ")] for o in CP1["options"]]
cp1_ok = [valid_order(PLAN_N, PLAN, o) for o in cp1_orders]
check(cp1_ok == [False, True, False, False] and CP1["answer"] == 1, f"cp1: exactly one option (B) is a valid order ({cp1_ok})")


def broken(order, arrows):
    pos = {c: i for i, c in enumerate(order)}
    return [[a, b] for a, b in arrows if pos[a] > pos[b]]


cp1_broken = [broken(o, ARROWS) for o in cp1_orders]
check(cp1_broken == [[[3, 1]], [], [[1, 4]], [[4, 2]]], f"each wrong order breaks exactly one arrow: 1 before 3, 4 before 1, 2 before 4 ({cp1_broken})")
cp1_code = "    ".join(f"{a} → {b}" for a, b in ARROWS[:4]) + "\n" + "    ".join(f"{a} → {b}" for a, b in ARROWS[4:])
check(CP1["code"] == cp1_code, f"cp1 card shows the 7 arrows ({cp1_code!r})")
check("The plan has 5 valid orders" in CP1["explain"], "cp1 explanation: 5 orders")
P_ORDER, P_TRACE, _ = kahn_trace(PLAN_N, PLAN)
check(P_ORDER == [0, 3, 1, 5, 4, 2] and valid_order(PLAN_N, PLAN, P_ORDER) and P_ORDER != cp1_orders[1], f"Kahn's order {P_ORDER}: valid, and not B")
p_short = [(s["k"], s.get("c"), s.get("x"), s.get("to"), s.get("push"), s["queue"]) for s in P_TRACE]
check(
    p_short
    == [
        ("init", None, None, None, None, [0, 3]),
        ("pop", 0, None, None, None, [3]),
        ("dec", 0, 5, 1, False, [3]),
        ("pop", 3, None, None, None, []),
        ("dec", 3, 1, 0, True, [1]),
        ("dec", 3, 5, 0, True, [1, 5]),
        ("pop", 1, None, None, None, [5]),
        ("dec", 1, 4, 1, False, [5]),
        ("dec", 1, 2, 1, False, [5]),
        ("pop", 5, None, None, None, []),
        ("dec", 5, 4, 0, True, [4]),
        ("pop", 4, None, None, None, []),
        ("dec", 4, 2, 0, True, [2]),
        ("pop", 2, None, None, None, []),
    ],
    f"the narrated trace: queue [0, 3]; pop 0 (5: 2 -> 1); pop 3 (1 and 5 join); pop 1 (4, 2 -> 1); pop 5 (4 joins); pop 4 (2 joins); pop 2 ({p_short})",
)
CYC = PLAN + [[0, 4]]  # "course zero needs course four"
C_ORDER, C_TRACE, C_LEFT_INDEG = kahn_trace(PLAN_N, CYC)
LEFT = [c for c in range(PLAN_N) if c not in C_ORDER]
check(C_ORDER == [3, 1] and LEFT == [0, 2, 4, 5] and [C_LEFT_INDEG[c] for c in LEFT] == [1, 1, 1, 1], f"with 4 -> 0: the order stops at {C_ORDER}; left {LEFT}, each count 1")
c_short = [(s["k"], s.get("c"), s.get("x"), s.get("to")) for s in C_TRACE]
check(c_short == [("init", None, None, None), ("pop", 3, None, None), ("dec", 3, 1, 0), ("dec", 3, 5, 1), ("pop", 1, None, None), ("dec", 1, 4, 1), ("dec", 1, 2, 1)], f"cycle trace: pop 3 (1 joins, 5 -> 1), pop 1 (4, 2 -> 1), queue empty ({c_short})")
check(C_TRACE[0]["queue"] == [3] and C_TRACE[0]["indeg"][0] == 1, "with the new arrow, course 0's count is 1 and only course 3 starts in the queue")
check(not perm_possible(PLAN_N, CYC), "no permutation of the six courses respects all 8 arrows")
out["small"] = {
    "n": PLAN_N,
    "pairs": PLAN,
    "arrows": ARROWS,
    "indeg": P_INDEG,
    "order": P_ORDER,
    "trace": P_TRACE,
    "nOrders": N_ORDERS,
    "cp1": cp1_orders,
    "cp1Broken": cp1_broken,
    "cyc": [4, 0],
    "cycOrder": C_ORDER,
    "cycTrace": C_TRACE,
    "left": LEFT,
}

# --------------------------------------------------------------------------------------------------
# 03 · KAHN'S ALGORITHM -- reduce + the listing (step 4)
# --------------------------------------------------------------------------------------------------
KL = KAHN.split("\n")
KAHN_LINES = {
    "build": [line_of(KAHN, "unlocks = [[]"), line_of(KAHN, "indeg[course] += 1")],
    "queue": line_of(KAHN, "queue = deque("),
    "pop": [line_of(KAHN, "while queue:"), line_of(KAHN, "order.append(c)")],
    "cross": [line_of(KAHN, "for nxt in unlocks[c]:"), line_of(KAHN, "queue.append(nxt)")],
    "ret": line_of(KAHN, "return len(order) == n"),
}
check(KAHN_LINES == {"build": [4, 8], "queue": 9, "pop": [11, 13], "cross": [14, 17], "ret": 18} and len(KL) == 18, f"kahn.py line map {KAHN_LINES}")
check(len(C_ORDER) == 2 and can_finish(PLAN_N, CYC) is False and can_finish(PLAN_N, PLAN) is True, "kahn.py: the plan -> True; with the cycle len(order) = 2 != 6 -> False")
out["kahn"] = {"code": KAHN, "lines": KAHN_LINES}

# --------------------------------------------------------------------------------------------------
# 04 · PROVE IT -- valid order; stuck => a cycle among the leftovers (cp2); O(V + E) (step 5)
# --------------------------------------------------------------------------------------------------


def kahn_counts(n, pairs, pick=None):
    """Kahn's with counters; pick(ready) chooses which ready course to take next (default: the queue's front)"""
    unlocks, indeg = build(n, pairs)
    indeg = indeg[:]
    ready = [c for c in range(n) if indeg[c] == 0]
    order, pushes, decs = [], len(ready), 0
    while ready:
        c = ready.pop(pick(ready) if pick else 0)
        order.append(c)
        for nxt in unlocks[c]:
            decs += 1
            indeg[nxt] -= 1
            if indeg[nxt] == 0:
                ready.append(nxt)
                pushes += 1
    return order, pushes, decs, indeg


rng = random.Random(5)
for _ in range(2500):
    n_ = rng.randint(1, 9)
    pr_ = rand_pairs(rng, n_, rng.choice((0.1, 0.2, 0.3))) if rng.random() < 0.6 else rand_dag_pairs(rng, n_, 0.4)
    order_, pushes_, decs_, ind_ = kahn_counts(n_, pr_)
    left_ = sorted(set(range(n_)) - set(order_))
    # claim 1: whatever Kahn's outputs respects every arrow among the courses it took
    pos_ = {c: i for i, c in enumerate(order_)}
    check(all(pos_[pre] < pos_[course] for course, pre in pr_ if course in pos_), "claim 1: every arrow between taken courses points forward")
    # claim 2: stuck => the leftovers contain a cycle (closure on the leftover arrows alone); none => all taken
    if left_:
        idx = {c: i for i, c in enumerate(left_)}
        sub = [[idx[course], idx[pre]] for course, pre in pr_ if course in idx and pre in idx]
        check(not closure_possible(len(left_), sub), "claim 2: when Kahn's is stuck, the courses left contain a cycle")
        check(all(ind_[c] >= 1 for c in left_) and all(ind_[c] == sum(1 for course, pre in pr_ if course == c and pre in idx) for c in left_), "each leftover's count = its arrows from other leftovers (>= 1)")
    check((not left_) == closure_possible(n_, pr_) == perm_possible(n_, pr_) if n_ <= 7 else (not left_) == closure_possible(n_, pr_), "Kahn's takes every course exactly when an order exists")
    # the leftover set does not depend on which ready course is taken first (C is false)
    for s_ in range(3):
        r2 = random.Random(s_ * 1000 + n_)
        o2, _, _, _ = kahn_counts(n_, pr_, pick=lambda ready, r2=r2: r2.randrange(len(ready)))
        check(sorted(set(range(n_)) - set(o2)) == left_, "the leftovers are the same whichever ready course is taken first")
    # claim 3: each course pushed at most once, each arrow crossed off at most once; exactly V and E when finishable
    check(pushes_ <= n_ and decs_ <= len(pr_) and (left_ or (pushes_ == n_ and decs_ == len(pr_))), "claim 3: pushes <= V, cross-offs <= E (= V, E when finishable)")
CP2 = cps["cp2"]
CYC_NODES = on_cycle(PLAN_N, CYC)
check(CYC_NODES == {0, 4, 5}, f"the courses on a cycle: {sorted(CYC_NODES)}")
# walk backwards from course 2 among the leftovers (always step to its first untaken prerequisite), until a repeat
c_unl, _ = build(PLAN_N, CYC)
need_left = {c: [pre for course, pre in CYC if course == c and pre in LEFT] for c in LEFT}
walk = [2]
while walk.count(walk[-1]) < 2:
    walk.append(need_left[walk[-1]][0])
check(walk == [2, 4, 5, 0, 4] and all(len(need_left[c]) == 1 for c in LEFT), f"walking backwards from 2: {walk} (each leftover waits on exactly one other leftover)")
cyc_loop = walk[walk.index(walk[-1]):]  # [4, 5, 0, 4] backwards = the arrows 0 -> 5 -> 4 -> 0
check(cyc_loop == [4, 5, 0, 4] and all([b, a] in [[pre, course] for course, pre in CYC] for a, b in zip(cyc_loop, cyc_loop[1:])), "...the repeat closes the cycle 0 -> 5 -> 4 -> 0")
cp2_ok = {
    "A": not closure_possible(len(LEFT), [[LEFT.index(c), LEFT.index(p)] for c, p in CYC if c in LEFT and p in LEFT]),
    "B": set(LEFT) <= CYC_NODES,
    "C": any(not (set(range(PLAN_N)) - set(kahn_counts(PLAN_N, CYC, pick=(lambda r, k=k: k % len(r)))[0])) for k in range(6)) or perm_possible(PLAN_N, CYC),
    "D": any(course == pre for course, pre in CYC),
}
check(cp2_ok == {"A": True, "B": False, "C": False, "D": False} and CP2["answer"] == 0, f"cp2: only A holds ({cp2_ok})")
check(2 in LEFT and 2 not in CYC_NODES, "course 2 is left over but on no cycle ('just waits behind it')")
cp2_code = "    ".join(f"{a} → {b}" for a, b in ARROWS[:4]) + "\n" + "    ".join(f"{a} → {b}" for a, b in ARROWS[4:] + [[4, 0]]) + f"\norder = {C_ORDER}     left: " + ", ".join(str(c) for c in [0, 5, 4, 2])
check(CP2["code"] == cp2_code and sorted([0, 5, 4, 2]) == LEFT, f"cp2 card code ({cp2_code!r})")
check("0 → 5 → 4 → 0" in CP2["explain"] and "course 2 only waits behind the cycle" in CP2["explain"], "cp2 explanation")
KAHN_STEPS = NMAX + EMAX
check(KAHN_STEPS == 7000 and BRUTE_CHECKS // KAHN_STEPS == 2000, f"Kahn's {KAHN_STEPS:,} steps vs the brute force's {BRUTE_CHECKS:,} ({BRUTE_CHECKS // KAHN_STEPS:,}x)")
# course 4's count ticks 2 -> 1 -> 0 as 1 and 5 are taken (claim 1's picture)
c4 = [(s["c"], s["to"]) for s in P_TRACE if s["k"] == "dec" and s["x"] == 4]
check(c4 == [(1, 1), (5, 0)], f"course 4's count: 2 -> 1 (course 1) -> 0 (course 5) {c4}")
out["prove"] = {"walk": walk, "cycle": [0, 5, 4], "c4": c4, "kahnSteps": KAHN_STEPS, "bruteChecks": BRUTE_CHECKS, "ratio": BRUTE_CHECKS // KAHN_STEPS}

# --------------------------------------------------------------------------------------------------
# 05 · THREE COLOURS -- the template, LC 210, DFS with three colours (step 6)
# --------------------------------------------------------------------------------------------------
RET210 = "    return order if len(order) == n else []   # short: a cycle"
KAHN210 = "\n".join(KL[:-1] + [RET210]).replace("def can_finish(", "def find_order(")
TAIL210 = """
print(find_order(2, [[1, 0]]), find_order(4, [[1, 0], [2, 0], [3, 1], [3, 2]]), find_order(1, []))
print(find_order(2, [[1, 0], [0, 1]]), find_order(3, [[1, 2], [2, 1]]))
"""
got, rc = run_listing(KAHN210, TAIL210)
check(rc == 0 and got.split("\n") == ["[0, 1] [0, 1, 2, 3] [0]", "[] []"], f"LC 210 examples -> [0, 1], [0, 1, 2, 3] (a valid order), [0]; cycles -> [] ({got!r})")
find_order = load(KAHN210, "find_order")
rng = random.Random(210)
for _ in range(2000):
    n_ = rng.randint(1, 7)
    pr_ = rand_pairs(rng, n_, rng.choice((0.1, 0.25))) if rng.random() < 0.5 else rand_dag_pairs(rng, n_, 0.4)
    o_ = find_order(n_, pr_)
    check((valid_order(n_, pr_, o_) if perm_possible(n_, pr_) else o_ == []), f"210: a valid order, or [] exactly when none exists ({n_} {pr_} -> {o_})")


def dfs_trace(n, pairs, stop_at_cycle=True):
    """three colours, the listing's order: start at every white course 0..n-1, follow unlocks in pair order"""
    unlocks, _ = build(n, pairs)
    color = [0] * n
    events, finished = [], []

    def go(c, path):
        color[c] = 1
        events.append({"k": "enter", "c": c, "path": path + [c]})
        for x in unlocks[c]:
            if color[x] == 1:
                events.append({"k": "cycle", "c": c, "x": x, "path": path + [c]})
                return True
            if color[x] == 2:
                events.append({"k": "skip", "c": c, "x": x})
                continue
            if go(x, path + [c]):
                return True
        color[c] = 2
        finished.append(c)
        events.append({"k": "finish", "c": c, "finished": finished[:]})
        return False

    for c in range(n):
        if color[c] == 0 and go(c, []) and stop_at_cycle:
            return events, finished, True
    return events, finished, False


D_EVENTS, D_FIN, d_cyc = dfs_trace(PLAN_N, PLAN)
D_REV = D_FIN[::-1]
check(not d_cyc and D_FIN == [2, 4, 5, 0, 1, 3] and D_REV == [3, 1, 0, 5, 4, 2] and valid_order(PLAN_N, PLAN, D_REV), f"DFS finish order {D_FIN}, reversed {D_REV}: valid")
check(D_REV not in (P_ORDER, cp1_orders[1]) and D_REV in ORDERS, "...a third valid order (not Kahn's, not B)")
d_short = [(e["k"], e["c"], e.get("x")) for e in D_EVENTS]
check(
    d_short
    == [("enter", 0, None), ("enter", 5, None), ("enter", 4, None), ("enter", 2, None), ("finish", 2, None), ("finish", 4, None), ("finish", 5, None), ("finish", 0, None), ("enter", 1, None), ("skip", 1, 4), ("skip", 1, 2), ("finish", 1, None), ("enter", 3, None), ("skip", 3, 1), ("skip", 3, 5), ("finish", 3, None)],
    f"the DFS walk: 0 -> 5 -> 4 -> 2 grey, they finish 2, 4, 5, 0; then 1, then 3 ({d_short})",
)
DC_EVENTS, _, dc_cyc = dfs_trace(PLAN_N, CYC)
check(dc_cyc and DC_EVENTS[-1] == {"k": "cycle", "c": 4, "x": 0, "path": [0, 5, 4]}, f"on the cycle plan, 4's arrow into grey 0 closes the cycle ({DC_EVENTS[-1]})")
rng = random.Random(3)
for _ in range(2000):
    n_ = rng.randint(1, 8)
    pr_ = rand_pairs(rng, n_, 0.2) if rng.random() < 0.5 else rand_dag_pairs(rng, n_, 0.4)
    ev_, fin_, cy_ = dfs_trace(n_, pr_)
    check(cy_ == (not closure_possible(n_, pr_)), "three colours: an arrow into grey exactly when there is a cycle")
    if not cy_:
        check(valid_order(n_, pr_, fin_[::-1]), "the reversed finish order is a valid order")
out["colors"] = {"code210": KAHN210, "ret210": RET210, "events": D_EVENTS, "finished": D_FIN, "reversed": D_REV, "cycEvents": DC_EVENTS}

# --------------------------------------------------------------------------------------------------
# 06 · ONE ORDER, MANY PROBLEMS -- 802, 1462, 2050 (cp3), 2115 (step 6)
# --------------------------------------------------------------------------------------------------
G802 = [[1, 2], [2, 3], [5], [0], [5], [], []]  # LC 802 example 1


def safe_kahn_trace(graph):
    n = len(graph)
    rev = [[] for _ in range(n)]
    outd = [len(g) for g in graph]
    for u in range(n):
        for v in graph[u]:
            rev[v].append(u)
    q = deque(u for u in range(n) if outd[u] == 0)
    steps = [{"k": "init", "queue": list(q)}]
    removed = []
    while q:
        v = q.popleft()
        removed.append(v)
        steps.append({"k": "pop", "c": v, "queue": list(q)})
        for u in rev[v]:
            outd[u] -= 1
            if outd[u] == 0:
                q.append(u)
            steps.append({"k": "dec", "c": v, "x": u, "to": outd[u], "push": outd[u] == 0, "queue": list(q)})
    return removed, steps


def safe_oracle(graph):
    """safe = no cycle reachable (closure on the original arrows)"""
    n = len(graph)
    reach = closure(n, [(u, v) for u in range(n) for v in graph[u]])
    cyc_ = {i for i in range(n) if reach[i][i]}
    return [u for u in range(n) if u not in cyc_ and not any(reach[u][w] for w in cyc_)]


R802, S802 = safe_kahn_trace(G802)
check(R802 == [5, 6, 2, 4] and sorted(R802) == [2, 4, 5, 6] == safe_oracle(G802), f"802 example 1: Kahn's on the reversed graph removes {R802} -> safe [2, 4, 5, 6] (the closure agrees)")
check(sorted(safe_kahn_trace([[1, 2, 3, 4], [1, 2], [3, 4], [0, 4], []])[0]) == [4] == safe_oracle([[1, 2, 3, 4], [1, 2], [3, 4], [0, 4], []]), "802 example 2 -> [4]")
check(on_cycle(7, [[v, u] for u in range(7) for v in G802[u]]) == {0, 1, 3}, "802 example 1: the cycle is 0 -> 1 -> 3 -> 0")
rng = random.Random(802)
for _ in range(1500):
    n_ = rng.randint(1, 8)
    g_ = [sorted({rng.randrange(n_) for _ in range(rng.randint(0, 3))}) for _ in range(n_)]
    check(sorted(safe_kahn_trace(g_)[0]) == safe_oracle(g_), f"802: reversed Kahn's == closure on {g_}")


def pre_sets(n, pairs):
    """1462 along Kahn's order (pairs in 207's [course, pre] form): the set of every course that must come first"""
    unlocks, indeg = build(n, pairs)
    indeg = indeg[:]
    pre = [set() for _ in range(n)]
    q = deque(c for c in range(n) if indeg[c] == 0)
    order = []
    while q:
        c = q.popleft()
        order.append(c)
        for x in unlocks[c]:
            pre[x] |= pre[c] | {c}
            indeg[x] -= 1
            if indeg[x] == 0:
                q.append(x)
    return order, pre


O1462, PRE1462 = pre_sets(PLAN_N, PLAN)
reachP = closure(PLAN_N, [tuple(a) for a in ARROWS])
check(all(PRE1462[v] == {u for u in range(PLAN_N) if reachP[u][v]} for v in range(PLAN_N)), "1462 on the plan: the handed-on sets == the closure")
SETS = {c: sorted(PRE1462[c]) for c in O1462}
check(SETS == {0: [], 3: [], 1: [3], 5: [0, 3], 4: [0, 1, 3, 5], 2: [0, 1, 3, 4, 5]}, f"1462 sets along the order {SETS}")
check(3 in PRE1462[2] and 0 not in PRE1462[1], "is 3 a prerequisite of 2? yes (3 -> 1 -> 2); is 0 a prerequisite of 1? no")

# cp3: parallel courses (LC 2050 conventions: courses 1..n, [a, b] = a before b, time[i] for course i + 1)
P3_N, P3_TIME, P3_REL = 5, [4, 2, 4, 1, 2], [[1, 3], [2, 3], [2, 4], [3, 5], [4, 5]]


def finish_times(n, rel, time, combine=max, use_months=False):
    """end of each course along Kahn's order; combine = how prerequisites are combined (max is right)"""
    unl = [[] for _ in range(n)]
    ind = [0] * n
    preds = [[] for _ in range(n)]
    for a, b in rel:
        unl[a - 1].append(b - 1)
        ind[b - 1] += 1
        preds[b - 1].append(a - 1)
    q = deque(c for c in range(n) if ind[c] == 0)
    fin = [None] * n
    order = []
    while q:
        c = q.popleft()
        order.append(c)
        if preds[c]:
            vals = [time[p] if use_months else fin[p] for p in preds[c]]
            fin[c] = combine(vals) + time[c]
        else:
            fin[c] = time[c]
        for x in unl[c]:
            ind[x] -= 1
            if ind[x] == 0:
                q.append(x)
    return fin, order


def finish_oracle(n, rel, time):
    """relax until nothing changes (no topological order used)"""
    fin = time[:]
    for _ in range(n + 1):
        for a, b in rel:
            fin[b - 1] = max(fin[b - 1], fin[a - 1] + time[b - 1])
    return max(fin)


FIN3, ORD3 = finish_times(P3_N, P3_REL, P3_TIME)
ANS3 = max(FIN3)
check(FIN3 == [4, 2, 8, 3, 10] and ANS3 == 10 == finish_oracle(P3_N, P3_REL, P3_TIME), f"cp3 plan: ends {FIN3} -> {ANS3} months (relaxation agrees)")
EARLIEST = max(finish_times(P3_N, P3_REL, P3_TIME, combine=min)[0])
MONTHS_ONLY = max(finish_times(P3_N, P3_REL, P3_TIME, use_months=True)[0])
SUM3 = sum(P3_TIME)
CP3 = cps["cp3"]
cp3_vals = [int(o) for o in CP3["options"]]
check(cp3_vals == sorted([EARLIEST, MONTHS_ONLY, ANS3, SUM3]) == [6, 8, 10, 13] and len(set(cp3_vals)) == 4, f"cp3 options = earliest {EARLIEST} / months only {MONTHS_ONLY} / right {ANS3} / sum {SUM3}")
check([v == ANS3 for v in cp3_vals] == [False, False, True, False] and CP3["answer"] == 2, "cp3: exactly one option (C, 10)")
check(CP3["code"].startswith(f"time = {P3_TIME}") and f"relations = {P3_REL}" in CP3["code"], "cp3 card shows the plan")
check(FIN3[2] == 8 and max(FIN3[0], FIN3[1]) == FIN3[0] == 4 and FIN3[4] - FIN3[2] == 2, "spoken: course 3 waits for course 1, starts at month 4, ends at 8; course 5 ends 2 months later")
LC2050 = [(3, [[1, 3], [2, 3]], [3, 2, 5], 8), (5, [[1, 5], [2, 5], [3, 5], [3, 4], [4, 5]], [1, 2, 3, 4, 5], 12)]
for n_, rel_, t_, want in LC2050:
    check(max(finish_times(n_, rel_, t_)[0]) == want == finish_oracle(n_, rel_, t_), f"LC 2050 example -> {want}")

# 2115 example 3: supplies start in the queue
REC = ["bread", "sandwich", "burger"]
ING = [["yeast", "flour"], ["bread", "meat"], ["sandwich", "meat", "bread"]]
SUP = ["yeast", "flour", "meat"]


def recipes_trace(recipes, ingredients, supplies):
    need = {r: len(i) for r, i in zip(recipes, ingredients)}
    users = {}
    for r, ing in zip(recipes, ingredients):
        for x in ing:
            users.setdefault(x, []).append(r)
    q, made, steps = deque(supplies), [], []
    while q:
        x = q.popleft()
        for r in users.get(x, []):
            need[r] -= 1
            if need[r] == 0:
                made.append(r)
                q.append(r)
        steps.append({"pop": x, "made": made[:]})
    return made, steps


def recipes_oracle(recipes, ingredients, supplies):
    have, made, changed = set(supplies), set(), True
    while changed:
        changed = False
        for r, ing in zip(recipes, ingredients):
            if r not in made and all(x in have for x in ing):
                made.add(r)
                have.add(r)
                changed = True
    return made


M2115, S2115 = recipes_trace(REC, ING, SUP)
check(M2115 == ["bread", "sandwich", "burger"] and set(M2115) == recipes_oracle(REC, ING, SUP), f"2115 example 3: {M2115}")
out["family"] = {
    "g802": G802,
    "removed802": R802,
    "steps802": S802,
    "order1462": O1462,
    "sets1462": [[c, SETS[c]] for c in O1462],
    "p3": {"n": P3_N, "time": P3_TIME, "rel": P3_REL, "fin": FIN3, "order": [c + 1 for c in ORD3], "ans": ANS3, "earliest": EARLIEST, "monthsOnly": MONTHS_ONLY, "sum": SUM3},
    "rec": REC,
    "ing": ING,
    "sup": SUP,
    "made": M2115,
    "steps2115": S2115,
}

# --------------------------------------------------------------------------------------------------
# 07 · STRESS TEST -- a DFS draft with one visited set (two colours) (step 7)
# --------------------------------------------------------------------------------------------------
DRAFT = """def can_finish(n, prerequisites):
    unlocks = [[] for _ in range(n)]
    for course, pre in prerequisites:
        unlocks[pre].append(course)
    visited = set()

    def cycle_from(c):
        if c in visited:
            return True          # seen before: a cycle?
        visited.add(c)
        return any(cycle_from(x) for x in unlocks[c])

    for c in range(n):
        if c not in visited and cycle_from(c):
            return False
    return True"""
FIXED = """def can_finish(n, prerequisites):
    unlocks = [[] for _ in range(n)]
    for course, pre in prerequisites:
        unlocks[pre].append(course)
    color = [0] * n              # 0 white · 1 grey · 2 black

    def cycle_from(c):
        if color[c] != 0:
            return color[c] == 1     # grey: back on the path
        color[c] = 1             # grey: on the current path
        if any(cycle_from(x) for x in unlocks[c]):
            return True
        color[c] = 2             # black: finished
        return False

    for c in range(n):
        if color[c] == 0 and cycle_from(c):
            return False
    return True"""
SEED = 13
HARNESS = f"""def stress(fast):
    rng, test = random.Random({SEED}), 0
    for n in range(1, 7):        # n courses, small first
        for _ in range(100):
            test += 1
            pre = [[a, b] for a in range(n) for b in range(n)
                   if a != b and rng.random() < 0.3]
            if fast(n, pre) != brute(n, pre):    # the oracle
                return test, n, pre
    return f'all {{test}} tests pass'"""
PROG = "import random\n\n" + BRUTE.replace("def can_finish_brute(", "def brute(") + "\n\n" + HARNESS
EX_TAIL = "print(can_finish(2, [[1, 0]]), can_finish(2, [[1, 0], [0, 1]]))"
got, rc = run_listing(DRAFT, EX_TAIL)
check(rc == 0 and got == "True False", f"the draft passes both LeetCode examples ({got!r})")
got, rc = run_listing(DRAFT + "\n\n" + PROG, "print(stress(can_finish))")
check(rc == 0 and got == "(101, 2, [[0, 1]])", f"harness: the draft first fails at test 101, two courses, [[0, 1]] ({got!r})")
got, rc = run_listing(FIXED + "\n\n" + PROG, "print(stress(can_finish))\n" + EX_TAIL)
check(rc == 0 and got.split("\n") == ["all 600 tests pass", "True False"], f"harness: the fix passes all 600 and both examples ({got!r})")
got, rc = run_listing(FIXED, REC_TAIL)
rec_ok = rc == 0 and got.startswith("RecursionError")
rlimit, rprobe = (int(got.split()[1]), int(got.split()[2])) if rec_ok else (-1, -1)
check(rec_ok and rlimit == 1000 and 900 <= rprobe < 1000, f"the recursive search dies with RecursionError down a chain of {NMAX:,} courses (limit {rlimit}, a plain recursion reaches {rprobe}) ({got!r})")
got, rc = run_listing(KAHN, f"print(can_finish({NMAX}, [[i + 1, i] for i in range({NMAX - 1})]))")
check(rc == 0 and got == "True", "...while kahn.py finishes the same chain (no recursion)")
draft = load(DRAFT, "can_finish")
fixed = load(FIXED, "can_finish")
brute = can_finish_brute


def run_harness(fast):
    rng_, test, first, per = random.Random(SEED), 0, None, []
    for n in range(1, 7):
        bad = 0
        for _ in range(100):
            test += 1
            pre = [[a, b] for a in range(n) for b in range(n) if a != b and rng_.random() < 0.3]
            if fast(n, pre) != brute(n, pre):
                bad += 1
                if first is None:
                    first = {"test": test, "n": n, "pre": pre, "draft": fast(n, pre), "brute": brute(n, pre)}
        per.append({"n": n, "bad": bad})
    return first, per, test


first, per_size, total = run_harness(draft)
check(first == {"test": 101, "n": 2, "pre": [[0, 1]], "draft": False, "brute": True} and total == 600, f"first mismatch: test 101, can_finish(2, [[0, 1]]): draft False vs True ({first})")
check(first["test"] == 100 * (first["n"] - 1) + 1, "...the very first two-course plan")
check(per_size[0]["bad"] == 0, "one course: nothing to get wrong")
ffix, per_fix, _ = run_harness(fixed)
check(ffix is None and all(p["bad"] == 0 for p in per_fix), "the fix never disagrees with the brute force")
rng = random.Random(9)
for _ in range(3000):
    n_ = rng.randint(1, 9)
    pr_ = rand_pairs(rng, n_, rng.choice((0.1, 0.2, 0.35))) if rng.random() < 0.5 else rand_dag_pairs(rng, n_, 0.4)
    want = closure_possible(n_, pr_)
    check(fixed(n_, pr_) == want, f"the fix == closure on {n_} {pr_}")
    check(draft(n_, pr_) <= want, "the draft never misses a real cycle (it only cries cycle too often)")
# exhaustive over every plan of 2 courses: the draft fails only on [[0, 1]]
fails2 = [pr for pr in ([], [[0, 1]], [[1, 0]], [[0, 1], [1, 0]]) if draft(2, pr) != brute(2, pr)]
check(fails2 == [[[0, 1]]], f"every 2-course plan: the draft fails only on [[0, 1]] ({fails2})")


def draft_trace(n, pairs):
    unlocks, _ = build(n, pairs)
    visited, events = set(), []

    def go(c, depth):
        if c in visited:
            events.append({"k": "seen", "c": c, "depth": depth})
            return True
        visited.add(c)
        events.append({"k": "visit", "c": c, "depth": depth})
        for x in unlocks[c]:
            if go(x, depth + 1):
                return True
        events.append({"k": "done", "c": c, "depth": depth})
        return False

    for c in range(n):
        if c not in visited:
            events.append({"k": "search", "c": c})
            if go(c, 1):
                return events, False
    return events, True


DTR, dres = draft_trace(2, [[0, 1]])
dk = [(e["k"], e["c"]) for e in DTR]
check(dk == [("search", 0), ("visit", 0), ("done", 0), ("search", 1), ("visit", 1), ("seen", 0)] and dres is False, f"draft trace: search 1 from course 0 finishes it; search 2 from course 1 walks into it -> 'cycle' ({dk})")
check(max(e.get("depth", 0) for e in DTR) == 2, "the draft's recursion is 2 calls deep")


# cp4: only D explains it
def draft_reversed(n, pairs):
    """the same draft with every arrow reversed (unlocks[course].append(pre))"""
    return draft(n, [[pre, course] for course, pre in pairs])


cp4_ok = {
    "A": not perm_possible(2, [[0, 1]]),
    "B": draft_reversed(2, [[1, 0]]) == brute(2, [[1, 0]]) and draft_reversed(2, [[0, 1]]) == brute(2, [[0, 1]]),
    "C": max(e.get("depth", 0) for e in DTR) > 900,
    "D": dk[2] == ("done", 0) and dk[-1] == ("seen", 0) and fixed(2, [[0, 1]]) is True,
}
check(draft_reversed(2, [[0, 1]]) is True and draft_reversed(2, [[1, 0]]) is False, "reversed arrows pass [[0, 1]] but fail example one [[1, 0]] instead")
check(cp4_ok == {"A": False, "B": False, "C": False, "D": True}, f"cp4: only D explains it ({cp4_ok})")
CP4 = cps["cp4"]
check(CP4["answer"] == 3 and CP4["options"][3].startswith("Course 0 was already finished"), "cp4 card: D")
check(CP4["prompt"].startswith("can_finish(2, [[0, 1]]): the draft says False, the brute force says True"), "cp4 prompt = the failing test")
cp4_code = "\n".join(l[4:] for l in DRAFT.split("\n")[6:11])
check(strip_comments(CP4["code"]) == strip_comments(cp4_code), "cp4 card code = the draft's cycle_from (comments aside)")
check("all 600 tests pass" in CP4["explain"] and "2 calls deep" in CP4["explain"], "cp4 explanation numbers")
DL, FL = DRAFT.split("\n"), FIXED.split("\n")
DRAFT_LINES = {"visited": line_of(DRAFT, "visited = set()"), "seen": [line_of(DRAFT, "if c in visited:"), line_of(DRAFT, "return True")], "mark": line_of(DRAFT, "visited.add(c)"), "loop": [line_of(DRAFT, "for c in range(n):"), line_of(DRAFT, "return False")]}
FIXED_LINES = {"color": line_of(FIXED, "color = [0] * n"), "grey": [line_of(FIXED, "if color[c] != 0:"), line_of(FIXED, "return color[c] == 1")], "mark": line_of(FIXED, "color[c] = 1"), "black": line_of(FIXED, "color[c] = 2")}
check(DRAFT_LINES == {"visited": 5, "seen": [8, 9], "mark": 10, "loop": [13, 15]} and FIXED_LINES == {"color": 5, "grey": [8, 9], "mark": 10, "black": 13}, f"listing line maps {DRAFT_LINES} {FIXED_LINES}")
check(strip_comments(DRAFT)[:4] == strip_comments(FIXED)[:4], "the draft and the fix build the same arrows")
out["stress"] = {
    "draft": DRAFT,
    "fixed": FIXED,
    "harness": HARNESS,
    "seed": SEED,
    "first": first,
    "perSize": per_size,
    "total": total,
    "trace": DTR,
    "draftLines": DRAFT_LINES,
    "fixedLines": FIXED_LINES,
}
out["open"] = {
    "hook": HOOK,
    "nmax": NMAX,
    "emax": EMAX,
    "steps": STEPS,
    "factDigits": FACT_DIGITS,
    "factLead": FACT_LEAD,
    "depth": NMAX,
    "limit": rlimit,
    "bruteCode": BRUTE,
    "bruteChecks": BRUTE_CHECKS,
    "bruteSec": BRUTE_SEC,
    "mini": {"n": MINI_N, "pairs": MINI, "rounds": rounds_m, "checks": ch_m},
}


# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


WIDTHS = {
    "brute": (BRUTE, 20, 900),
    "kahn": (KAHN, 21, 900),
    "draft": (DRAFT, 20, 860),
    "fixed": (FIXED, 20, 860),
    "harness": (HARNESS, 20, 860),
}
for name, (code, fs, w) in WIDTHS.items():
    ok_, longest = fits(code, fs, w)
    check(ok_, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")
out["widths"] = {k_: {"fs": v[1], "w": v[2]} for k_, v in WIDTHS.items()}

# --------------------------------------------------------------------------------------------------
# 08 · OUTRO -- pattern card, checkpoints, matches, problems.ts / problems.js, narration numbers
# --------------------------------------------------------------------------------------------------
tpl = script["patternCard"]["template"]
lines = tpl.split("\n")
check(len(lines) <= 12, f"pattern card template has {len(lines)} lines (<= 12 fit the card)")
check(max(map(len, lines)) <= 55, f"pattern card template longest line {max(map(len, lines))} chars (font >= 24 px)")
TPL_FN = "def topo(n, pairs):\n    out = [[] for _ in range(n)]\n    indeg = [0] * n\n    for course, pre in pairs:\n        out[pre].append(course)\n        indeg[course] += 1\n" + "\n".join("    " + l for l in lines) + "\n    return order"
topo = load(TPL_FN, "topo", {"deque": deque})
rng = random.Random(8)
for _ in range(2000):
    n_ = rng.randint(1, 7)
    pr_ = rand_pairs(rng, n_, 0.2) if rng.random() < 0.5 else rand_dag_pairs(rng, n_, 0.4)
    o_ = topo(n_, pr_)
    check(valid_order(n_, pr_, o_) if perm_possible(n_, pr_) else o_ == [], "the card's template: a valid order, or [] for a cycle")
check(all(len(r) <= 46 for r in script["patternCard"]["rules"]), "pattern card rules stay short (<= 46 chars)")
MATCHES = [207, 210, 2115, 1462, 802, 2050]
check(script["matches"] == MATCHES, "matches as specified")
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3", "cp4")) == "BACD", "answer letters B, A, C, D (all different)")
for c in ("cp1", "cp2", "cp3", "cp4"):
    check(len(cps[c]["options"]) == 4 and len(set(cps[c]["options"])) == 4, f"{c}: 4 distinct options")
check(cps["cp1"]["kind"] == "prequestion" and all(cps[c]["kind"] == "mcq" for c in ("cp2", "cp3", "cp4")), "1 pre-question + 3 graded checkpoints")
check(len(script["flashcards"]) == 6, "6 flashcards")
FC = script["flashcards"]
check("V + E = 7,000 steps" in FC[0]["a"] and "2,000! orders" in FC[0]["a"] and "2,000 calls deep" in FC[0]["a"] and "near 1,000" in FC[0]["a"], "flashcard 1 numbers")
check("(7,000 checks)" in FC[1]["a"] and "2,000 rounds: 1.4·10⁷ checks" in FC[1]["a"], "flashcard 2 numbers")
check("shorter than n, there's a cycle" in FC[2]["a"], "flashcard 3")
check("0 → 5 → 4 → 0" in FC[3]["a"] and "course 2 just waits behind the cycle" in FC[3]["a"], "flashcard 4")
check("An arrow into a grey course closes a cycle" in FC[4]["a"], "flashcard 5")
check("Test 101 of 600" in FC[5]["a"] and "can_finish(2, [[0, 1]])" in FC[5]["a"] and "draft False, brute force True" in FC[5]["a"] and "all 600 pass" in FC[5]["a"], "flashcard 6 numbers")
OBJ = script["objectives"]
check("2,000 courses and 5,000 prerequisites" in OBJ[0] and "2,000! orders" in OBJ[0] and "V + E = 7,000 steps" in OBJ[0] and "2,000 calls deep" in OBJ[0] and "near 1,000" in OBJ[0], "objectives numbers")
check("Joining" not in cps["cp1"]["explain"] and "A takes course 1 before course 3, C takes 4 before 1, and D takes 2 before 4" in cps["cp1"]["explain"], "cp1 explanation names each broken arrow")
check("Waiting only for the earlier prerequisite gives 6" in CP3["explain"] and "gives 8" in CP3["explain"] and "gives 13" in CP3["explain"] and "(course 1, month 4) and ends at month 8" in CP3["explain"], "cp3 explanation numbers")
# problems.ts and the site bank carry the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT_P = {
    207: ("Course Schedule", "Medium", 1500, "course-schedule", "Topological"),
    210: ("Course Schedule II", "Medium", 1550, "course-schedule-ii", "Topological"),
    2115: ("Find All Possible Recipes from Given Supplies", "Medium", 1700, "find-all-possible-recipes-from-given-supplies", "Topological"),
    1462: ("Course Schedule IV", "Medium", 1700, "course-schedule-iv", "Topological"),
    802: ("Find Eventual Safe States", "Medium", 1950, "find-eventual-safe-states", "Topological"),
    2050: ("Parallel Courses III", "Hard", 2100, "parallel-courses-iii", "Topological"),
}
check(list(WANT_P) == MATCHES and [WANT_P[i][2] for i in MATCHES] == sorted(WANT_P[i][2] for i in MATCHES), "matches are in rating order")
check(script["ratingBand"] == [WANT_P[207][2], WANT_P[2050][2]], "rating band = the easiest and the hardest match")
for pid, (title, diff, rating, _, _) in WANT_P.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
NODEJS = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify({p:OPT_DATA.problems,f:OPT_DATA.patternFamilies}))"
try:
    J = json.loads(subprocess.check_output(["node", "-e", NODEJS, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))
    BANK = {p["id"]: p for p in J["p"]}
    for pid, (title, diff, rating, slug, pfx) in WANT_P.items():
        p = BANK.get(pid)
        check(bool(p) and (p["title"], p["difficulty"], p["rating"], p["topic"], p.get("episode"), p["slug"]) == (title, diff, rating, script["topic"], "ep13", slug), f"problems.js #{pid} = {title} / {diff} / {rating} / {script['topic']} / ep13 / {slug}")
        check(bool(p) and len(p["hints"]) == 3 and p["insight"] and p["hook"] and p["pattern"].startswith(pfx), f"#{pid}: hook, 3 hints, insight, a {pfx}… pattern")
    fam = [f for f in J["f"] if f["id"] == "topo"]
    check(len(fam) == 1 and fam[0]["prefixes"] == ["Topological"] and len(fam[0]["confusable"]) == 3, "pattern family 'topo' exists (prefix Topological, 3 confusables)")
    check(sorted(p["id"] for p in BANK.values() if p.get("episode") == "ep13") == sorted(MATCHES), "the bank's ep13 problems are exactly the 6 matches")
    check(len(BANK) == len(J["p"]), "no duplicate problem ids in the bank")
except FileNotFoundError:
    check(False, "node is needed to read site/data/problems.js")
# the narration's spoken numbers come from the computations above
beats = {}
for sc in script["scenes"]:
    for b_ in sc["beats"]:
        beats[(sc["id"], b_["id"])] = b_.get("say", "")
        if b_.get("key"):
            check(b_["key"].lower() in b_.get("say", "").lower(), f"key {sc['id']}.{b_['id']} {b_['key']!r} is verbatim")
SAYS = {
    ("open", "c"): ["LeetCode two oh seven: Course Schedule"],
    ("open", "e"): ["Up to two thousand courses, and five thousand prerequisites", "two thousand factorial", "just seven thousand steps", "two thousand calls deep", "Python stops at about a thousand"],
    ("open", "f"): ["rereads all seven thousand courses and prerequisites", "Two thousand rounds: fourteen million checks"],
    ("small", "a"): ["Here are six courses"],
    ("small", "b"): ["B.", "course one before three, four before one, or two before four"],
    ("small", "d"): ["Zero, three, one, five, four, two.", "this plan has five valid orders"],
    ("small", "e"): ["course zero needs course four", "After two courses, nothing is ready", "Four courses are left"],
    ("kahn", "c"): ["the order stops at two courses", "Two isn't six"],
    ("prove", "b"): ["four courses left"],
    ("prove", "c"): ["Course two just waits behind it"],
    ("prove", "d"): ["seven thousand steps", "fourteen million"],
    ("family", "d"): ["Ten.", "Course three waits for course one, so it starts at month four and ends at month eight", "Course five ends two months later", "gives six", "gives thirteen"],
    ("stress", "b"): ["one course, then two, up to six", "A hundred tests per size"],
    ("stress", "c"): ["test one hundred and one", "the very first plan with two courses", "Course zero needs course one"],
    ("stress", "d"): ["all six hundred tests pass"],
    ("stress", "e"): ["Two courses were enough"],
    ("outro", "c"): ["Six matches", "about fifteen hundred", "about twenty-one hundred"],
}
for k_, phrases in SAYS.items():
    for ph in phrases:
        check(ph in beats[k_], f"narration {k_[0]}.{k_[1]} says {ph!r}")
check(first["test"] == 101 and first["n"] == 2 and total == 600 and len(per_size) == 6, "spoken: test 101, two courses, six hundred tests, sizes 1 to 6")
check(N_ORDERS == 5 and len(C_ORDER) == 2 and len(LEFT) == 4 and ANS3 == 10 and EARLIEST == 6 and SUM3 == 13, "spoken: five orders, two courses then stuck, four left, ten months (six, thirteen)")
check(WANT_P[207][2] == 1500 and WANT_P[2050][2] == 2100 and len(MATCHES) == 6, "outro: 'about fifteen hundred' (#207) ... 'about twenty-one hundred' (#2050)")
# every T.word phrase in scenes.tsx is verbatim in its beat
SC = (HERE / "scenes.tsx").read_text(encoding="utf-8") if (HERE / "scenes.tsx").exists() else ""
nword = 0
for sidn, chunk in re.findall(r"/\* @scene (\w+) \*/(.*?)/\* @end \*/", SC, re.S):
    for bid, phrase in re.findall(r'T\.word\("(\w+)",\s*"([^"]+)"', chunk):
        nword += 1
        check(phrase in beats.get((sidn, bid), ""), f"T.word {sidn}.{bid} {phrase!r} is verbatim in its say")
out["outro"] = {"tWordPhrases": nword}

# --------------------------------------------------------------------------------------------------
(HERE / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"open: 2,000! has {FACT_DIGITS} digits | {STEPS:,} steps | brute {BRUTE_CHECKS:,} checks ({BRUTE_SEC} s) | recursion limit {rlimit} (probe {rprobe})")
print(f"small: {N_ORDERS} orders, Kahn {P_ORDER}, cycle order {C_ORDER} left {LEFT} | DFS finish {D_FIN} -> {D_REV}")
print(f"prove: walk {walk}, cycle nodes {sorted(CYC_NODES)} | family: 802 removes {R802}; 1462 {SETS}; cp3 {FIN3} -> {ANS3} (earliest {EARLIEST}, months {MONTHS_ONLY}, sum {SUM3})")
print("stress:", first, [p["bad"] for p in per_size], "| cp4", cp4_ok)
print("T.word phrases checked:", nword)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
