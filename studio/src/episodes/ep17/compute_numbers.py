#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E17 (KNAPSACK & INTERVAL DP) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep17\\compute_numbers.py

Recomputes every table, trace, count and checkpoint answer with assertions, runs every code listing the video shows
in a fresh CPython process (each must be valid Python that solves its problem), checks each listing and every on-screen
recurrence against independent oracles that never build a table (every subset of the numbers; every burst order of the
balloons; every multiset / sequence of coins by plain recursion; every subset of the strings ...), checks both proofs on
every short input (skip or take covers every subset; a balloon that bursts last splits an order into two independent
halves), finds the stress test's first failure with the very harness the video shows, checks every checkpoint option
(exactly one is right) by running it, the narration's numbers, the flashcards, the objectives, the pattern card, the
match cards against site/data/problems.js and studio/src/lib/problems.ts, and every T.word phrase in the scene files,
then writes numbers.json next to this file (the scenes import it for their tables, traces and code).
Exit code 1 if anything disagrees.

Conventions: knapsack tables have one row per number (row 0 = no numbers yet) and one column per sum c = 0..half;
ok[i][c] = "some of the first i numbers add up to c"; "up" = (i - 1, c), "take" = (i - 1, c - x) for the row's number x.
Balloon tables use p = [1] + nums + [1] (index 0..n+1); dp[i][j] = the most coins from the balloons strictly between
i and j. "Steps" are simple Python steps at 10^7 per second (the site's model).
"""
import itertools
import json
import math
import random
import re
import subprocess
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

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


def line_of(code, needle, nth=0):
    """1-based line number of the nth line containing needle"""
    hits = [i + 1 for i, l in enumerate(code.split("\n")) if needle in l]
    return hits[nth] if len(hits) > nth else -1


out = {}
RATE = 10**7
script = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
cps = script["checkpoints"]


# --------------------------------------------------------------------------------------------------
# oracles (none of them builds a table)
# --------------------------------------------------------------------------------------------------
def subset_sums(nums):
    """every subset of the positions, as a list of (positions, sum)"""
    res = []
    for k in range(len(nums) + 1):
        for keep in itertools.combinations(range(len(nums)), k):
            res.append((keep, sum(nums[i] for i in keep)))
    return res


def partition_oracle(nums):
    """some subset of the positions sums to exactly half the total"""
    total = sum(nums)
    return any(2 * s == total for _, s in subset_sums(nums))


def reachable_oracle(nums, c):
    return any(s == c for _, s in subset_sums(nums))


def count_subsets_oracle(nums, c):
    return sum(1 for _, s in subset_sums(nums) if s == c)


def orders_oracle(nums, t):
    """sequences (order matters, repeats allowed) of the numbers that add up to t: plain recursion, no memo"""
    if t == 0:
        return 1
    return sum(orders_oracle(nums, t - x) for x in nums if x <= t)


def combos_oracle(nums, t, start=0):
    """multisets of the numbers (order ignored, repeats allowed) that add up to t: non-decreasing index sequences"""
    if t == 0:
        return 1
    return sum(combos_oracle(nums, t - nums[i], i) for i in range(start, len(nums)) if nums[i] <= t)


def min_coins_oracle(coins, amount):
    """fewest coins (repeats allowed): breadth-first over amounts reached with k coins"""
    seen, frontier, k = {0}, {0}, 0
    while frontier:
        if amount in frontier:
            return k
        nxt = {a + c for a in frontier for c in coins if a + c <= amount} - seen
        seen |= nxt
        frontier, k = nxt, k + 1
    return -1


def burst_orders(nums):
    """every burst order of the balloons: (total coins, order of values, coins of each burst), best first"""
    res = []
    for order in itertools.permutations(range(len(nums))):
        alive, coins, each = list(range(len(nums))), 0, []
        for k in order:
            p = alive.index(k)
            left = nums[alive[p - 1]] if p > 0 else 1
            right = nums[alive[p + 1]] if p + 1 < len(alive) else 1
            each.append(left * nums[k] * right)
            coins += each[-1]
            alive.pop(p)
        res.append((coins, [nums[k] for k in order], each, list(order)))
    res.sort(key=lambda r: (-r[0], r[3]))
    return res


def burst_oracle(nums):
    return max(r[0] for r in burst_orders(nums)) if nums else 0


def rand_list(rng, lo, hi, vlo, vhi):
    return [rng.randint(vlo, vhi) for _ in range(rng.randint(lo, hi))]


# --------------------------------------------------------------------------------------------------
# the recurrences the video shows (on screen as cells reading their neighbours)
# --------------------------------------------------------------------------------------------------
def reach_table(nums, half):
    """0/1: skip (up) or take (up, x to the left)"""
    ok = [[False] * (half + 1) for _ in range(len(nums) + 1)]
    ok[0][0] = True
    for i in range(1, len(nums) + 1):
        x = nums[i - 1]
        for c in range(half + 1):
            ok[i][c] = ok[i - 1][c] or (c >= x and ok[i - 1][c - x])
    return ok


def count_table(nums, half):
    """counting: or becomes plus"""
    cnt = [[0] * (half + 1) for _ in range(len(nums) + 1)]
    cnt[0][0] = 1
    for i in range(1, len(nums) + 1):
        x = nums[i - 1]
        for c in range(half + 1):
            cnt[i][c] = cnt[i - 1][c] + (cnt[i - 1][c - x] if c >= x else 0)
    return cnt


def reuse_table(nums, half):
    """unbounded: the take reads THIS row (left by x), so x can be taken again"""
    ok = [[False] * (half + 1) for _ in range(len(nums) + 1)]
    ok[0][0] = True
    for i in range(1, len(nums) + 1):
        x = nums[i - 1]
        for c in range(half + 1):
            ok[i][c] = ok[i - 1][c] or (c >= x and ok[i][c - x])
    return ok


def min_coins_table(coins, amount):
    """unbounded minimum (Coin Change): skip = up, take = 1 + this row, x to the left"""
    INF = float("inf")
    best = [[INF] * (amount + 1) for _ in range(len(coins) + 1)]
    best[0][0] = 0
    for i in range(1, len(coins) + 1):
        x = coins[i - 1]
        for a in range(amount + 1):
            best[i][a] = min(best[i - 1][a], best[i][a - x] + 1 if a >= x else INF)
    return best


def interval_table(nums):
    p = [1] + list(nums) + [1]
    n = len(p)
    dp = [[0] * n for _ in range(n)]
    arg = [[None] * n for _ in range(n)]
    for length in range(2, n):
        for i in range(n - length):
            j = i + length
            for k in range(i + 1, j):
                v = dp[i][k] + p[i] * p[k] * p[j] + dp[k][j]
                if arg[i][j] is None or v > dp[i][j]:
                    dp[i][j], arg[i][j] = v, k
    return p, dp, arg


# --------------------------------------------------------------------------------------------------
# the code listings (exactly what the video shows)
# --------------------------------------------------------------------------------------------------
BRUTE = """def can_partition_brute(nums):
    n, total = len(nums), sum(nums)
    for mask in range(1 << n):          # every subset
        s = sum(nums[i] for i in range(n) if mask >> i & 1)
        if 2 * s == total:              # exactly half
            return True
    return False"""

TEMPLATE = """def can_partition(nums):
    total = sum(nums)
    if total % 2:                       # odd: no halves
        return False
    half, n = total // 2, len(nums)
    ok = [[False] * (half + 1) for _ in range(n + 1)]
    ok[0][0] = True                     # no numbers: only 0
    for i in range(1, n + 1):
        x = nums[i - 1]
        for c in range(half + 1):
            ok[i][c] = ok[i - 1][c]             # skip x
            if c >= x and ok[i - 1][c - x]:     # take x
                ok[i][c] = True
    return ok[n][half]"""

DRAFT = """def can_partition(nums):
    total = sum(nums)
    if total % 2:
        return False
    half = total // 2
    ok = [True] + [False] * half        # one row
    for x in nums:
        for c in range(x, half + 1):    # sums upward
            if ok[c - x]:
                ok[c] = True
    return ok[half]"""

FIXED = """def can_partition(nums):
    total = sum(nums)
    if total % 2:
        return False
    half = total // 2
    ok = [True] + [False] * half        # one row
    for x in nums:
        for c in range(half, x - 1, -1):    # sums DOWNWARD
            if ok[c - x]:
                ok[c] = True
    return ok[half]"""

GEN = """def random_nums(rng, n):            # n numbers, 1 to 9
    return [rng.randint(1, 9) for _ in range(n)]"""

SEED = 17
HARNESS = f"""def stress(fast):
    rng, test = random.Random({SEED}), 0
    for n in range(1, 9):               # small first
        for _ in range(100):
            test += 1
            nums = random_nums(rng, n)
            if fast(nums) != can_partition_brute(nums):
                return test, nums
    return f'all {{test}} tests pass'"""
STRESS_CODE = GEN + "\n\n" + HARNESS

BURST = """def max_coins(nums):
    p = [1] + nums + [1]                # a wall of 1 at each end
    n = len(p)
    dp = [[0] * n for _ in range(n)]
    for length in range(2, n):          # shortest first
        for i in range(n - length):
            j = i + length
            for k in range(i + 1, j):   # k bursts last
                last = p[i] * p[k] * p[j]
                dp[i][j] = max(dp[i][j], dp[i][k] + last + dp[k][j])
    return dp[0][n - 1]"""

brute = load(BRUTE, "can_partition_brute")
template = load(TEMPLATE, "can_partition")
draft = load(DRAFT, "can_partition")
fixed = load(FIXED, "can_partition")
max_coins = load(BURST, "max_coins")
EX416 = [([1, 5, 11, 5], True), ([1, 2, 3, 5], False)]
for nums_, want in EX416:
    check(partition_oracle(nums_) == want == brute(nums_) == template(nums_), f"LC 416 example {nums_} -> {want} (oracle, brute.py, partition.py)")
EX312 = [([3, 1, 5, 8], 167), ([1, 5], 10)]
for nums_, want in EX312:
    check(burst_oracle(nums_) == want == max_coins(nums_), f"LC 312 example {nums_} -> {want} (every order, burst.py)")

# --------------------------------------------------------------------------------------------------
# 01 · THE PROBLEM -- the servers hook, LC 416, step 1 (constraints), step 2 (brute force)
# --------------------------------------------------------------------------------------------------
JOBS = [6, 2, 5, 3, 4, 4]
JT = sum(JOBS)
JH = JT // 2
splits = [keep for keep, s in subset_sums(JOBS) if s == JH and 0 in keep]
check(JT == 24 and JH == 12 and (0, 1, 4) in splits, f"hook: jobs {JOBS} total {JT}, half {JH}; 6 + 2 + 4 is one way ({splits})")
LANE_A = [0, 1, 4]
LANE_B = [k for k in range(len(JOBS)) if k not in LANE_A]
check(sum(JOBS[k] for k in LANE_A) == sum(JOBS[k] for k in LANE_B) == JH and [JOBS[k] for k in LANE_B] == [5, 3, 4], "hook: 6 + 2 + 4 | 5 + 3 + 4 = 12 | 12")
out["open"] = {"jobs": JOBS, "total": JT, "half": JH, "laneA": LANE_A, "laneB": LANE_B}

# LC 416 example 1 on the card: [1, 5, 11, 5] -> true: {11} | {1, 5, 5}
EXN = [1, 5, 11, 5]
EXH = sum(EXN) // 2
ex_splits = sorted(keep for keep, s in subset_sums(EXN) if s == EXH)
check(sum(EXN) == 22 and EXH == 11 and ex_splits == [(0, 1, 3), (2,)], f"example 1: half 11 = 11 = 1 + 5 + 5 ({ex_splits})")
out["open"]["ex1"] = {"nums": EXN, "total": sum(EXN), "half": EXH, "group": [2], "rest": [0, 1, 3]}

# step 1: constraints (1 <= n <= 200, 1 <= nums[i] <= 100)
NMAX, VMAX = 200, 100
SUM_MAX = NMAX * VMAX
HALF_MAX = SUM_MAX // 2
CELLS = NMAX * HALF_MAX
check(SUM_MAX == 20_000 and HALF_MAX == 10_000 and CELLS == 2 * 10**6 and CELLS / RATE == 0.2, "200 x 100 = 20,000; half 10,000; 200 x 10,000 = 2·10^6 steps ≈ 0.2 s")
check(NMAX * (HALF_MAX + 1) == 2_000_200 and (NMAX + 1) * (HALF_MAX + 1) == 2_010_201, "the table with its row 0 and column 0: about 2·10^6 cells either way")

# step 2: brute force -- 2^n masks, each summed in n steps (brute.py scans every index for every mask)
BR = {}
for n_ in (20, 25, 30, 35, 40):
    BR[n_] = {"subs": 2**n_, "steps": 2**n_ * n_, "sec": 2**n_ * n_ / RATE}
check(BR[25]["steps"] == 838_860_800 and 60 < BR[25]["sec"] < 120 and round(BR[25]["sec"]) == 84, f"25 numbers: {BR[25]['steps']:,} steps ≈ {BR[25]['sec']:.1f} s ('over a minute')")
H35 = BR[35]["sec"] / 3600
check(BR[35]["steps"] == 1_202_590_842_880 and 24 < H35 < 48 and round(H35) == 33, f"35 numbers: {BR[35]['steps']:,} steps ≈ {H35:.1f} h ('more than a day')")
DIG200 = len(str(2**200))
check(DIG200 == 61, f"2^200 has {DIG200} digits")
check(len(str(2**200 * 200)) == 63, "2^200 x 200 steps: a 63-digit number")
# the take / skip tree of three numbers: 8 subsets, take before skip at every number
TREE = [3, 1, 2]
LEAVES = []
for bits in itertools.product((1, 0), repeat=3):
    LEAVES.append(sum(x for x, b_ in zip(TREE, bits) if b_))
check(LEAVES == [6, 4, 5, 3, 3, 1, 2, 0] and len(LEAVES) == 2**3, f"take/skip tree of {TREE}: subset sums {LEAVES}")
rc_out, rc = run_listing(BRUTE, "print(*[can_partition_brute(n) for n, _ in " + repr(EX416) + "])")
check(rc == 0 and rc_out == "True False", f"brute.py: the LeetCode examples ({rc_out!r})")
rng = random.Random(2)
for _ in range(1500):
    l_ = rand_list(rng, 1, 9, 1, rng.choice((3, 6, 12)))
    check(brute(l_) == partition_oracle(l_), f"brute.py == every subset ({l_})")
BRL = {"mask": line_of(BRUTE, "range(1 << n)"), "sum": line_of(BRUTE, "s = sum("), "half": line_of(BRUTE, "if 2 * s == total"), "found": line_of(BRUTE, "return True")}
check(BRL == {"mask": 3, "sum": 4, "half": 5, "found": 6} and len(BRUTE.split("\n")) == 7, f"brute.py line map {BRL}")
out["open"].update({"nmax": NMAX, "vmax": VMAX, "sumMax": SUM_MAX, "halfMax": HALF_MAX, "cells": CELLS, "cellSec": CELLS / RATE, "brute": BRUTE, "bruteLines": BRL, "br": {str(k): v for k, v in BR.items()}, "h35": round(H35), "dig200": DIG200, "tree": TREE, "leaves": LEAVES})

# --------------------------------------------------------------------------------------------------
# 02 · SMALL CASES -- 3, 3, 2, 2, 2 (cp1), the table (step 3)
# --------------------------------------------------------------------------------------------------
NUMS = [3, 3, 2, 2, 2]
TOTAL = sum(NUMS)
HALF = TOTAL // 2
check(TOTAL == 12 and HALF == 6 and TOTAL % 2 == 0, "3, 3, 2, 2, 2: total 12 (even), half 6")
SOL = sorted(keep for keep, s in subset_sums(NUMS) if s == HALF)
check(SOL == [(0, 1), (2, 3, 4)] and partition_oracle(NUMS), f"the only ways to make 6: 3 + 3 and 2 + 2 + 2 ({SOL})")


def greedy_lighter(nums):
    """biggest first, each number onto the lighter side (ties: side A)"""
    a, b, steps = 0, 0, []
    for k in sorted(range(len(nums)), key=lambda q: -nums[q]):
        side = "A" if a <= b else "B"
        if side == "A":
            a += nums[k]
        else:
            b += nums[k]
        steps.append({"k": k, "x": nums[k], "side": side, "a": a, "b": b})
    return a, b, steps


GA, GB, GSTEPS = greedy_lighter(NUMS)
check((GA, GB) == (7, 5) and [s["side"] for s in GSTEPS] == ["A", "B", "A", "B", "A"], f"greedy biggest-first onto the lighter side: {GA} | {GB} ({[(s['x'], s['side']) for s in GSTEPS]})")
check([NUMS[s["k"]] for s in GSTEPS if s["side"] == "A"] == [3, 2, 2] and [NUMS[s["k"]] for s in GSTEPS if s["side"] == "B"] == [3, 2], "the greedy ends 3, 2, 2 against 3, 2")
# option C: 3 + 2 and 3 + 2 is a pair of equal groups that leaves one 2 out
check(3 + 2 == 3 + 2 and NUMS.count(2) == 3 and sum([3, 2]) * 2 == TOTAL - 2, "C: 3 + 2 | 3 + 2 uses four numbers and leaves a 2 out")
CP1 = cps["cp1"]
c1 = CP1["options"]
cp1_truth = [False, True, False, False]
check(c1[0].startswith("No: biggest first onto the lighter side ends at 7 and 5") and (GA, GB) == (7, 5) and partition_oracle(NUMS), "cp1 A: the greedy fact is true but the conclusion (No) is wrong")
check(c1[1] == "Yes: 3 + 3 and 2 + 2 + 2" and (0, 1) in SOL and (2, 3, 4) in SOL, "cp1 B: right")
check(c1[2] == "Yes: 3 + 2 and 3 + 2" and not any(set(keep) == {0, 2} for keep in SOL), "cp1 C: not a split of all five numbers")
check(c1[3] == "No: the total is odd" and TOTAL % 2 == 0, "cp1 D: the total 12 is even")
check(CP1["answer"] == cp1_truth.index(True) == 1 and cp1_truth.count(True) == 1, "cp1: exactly one option (B) is right")
check(CP1["code"] == "jobs = [3, 3, 2, 2, 2]" and "3 + 3 = 6 = 2 + 2 + 2" in CP1["explain"] and "(3, 2, 2 against 3, 2)" in CP1["explain"] and "the total is 12" in CP1["explain"], "cp1 card and explanation")

# the table: one row per number, one column per sum 0..half
OK = reach_table(NUMS, HALF)
check(OK == [[True, False, False, False, False, False, False], [True, False, False, True, False, False, False], [True, False, False, True, False, False, True], [True, False, True, True, False, True, True], [True, False, True, True, True, True, True], [True, False, True, True, True, True, True]], f"the 3, 3, 2, 2, 2 table {OK}")
check(all(OK[i][c] == reachable_oracle(NUMS[:i], c) for i in range(6) for c in range(7)), "every one of the 42 cells == 'some subset of the first i numbers sums to c' (every subset)")
check(len(OK) == len(NUMS) + 1 == 6 and len(OK[0]) == HALF + 1 == 7, "six rows (row 0 = no numbers) and seven columns (sums 0..6)")
check(OK[0] == [True] + [False] * HALF, "row 0: only 0 is reachable")
PROBE = [3, 5]
check(NUMS[:3] == [3, 3, 2] and OK[3][5] is True, "probe cell (3, 5): can some of 3, 3, 2 make 5? yes (3 + 2)")
out["small"] = {"nums": NUMS, "total": TOTAL, "half": HALF, "sol": [list(s) for s in SOL], "greedy": GSTEPS, "ga": GA, "gb": GB, "ok": OK, "probe": PROBE}

# --------------------------------------------------------------------------------------------------
# 03 · SKIP OR TAKE -- the lens, the fill, the proof (steps 4 and 5)
# --------------------------------------------------------------------------------------------------
LI, LC_ = PROBE
LX = NUMS[LI - 1]
LENS = {"cell": [LI, LC_], "x": LX, "up": [LI - 1, LC_], "upv": OK[LI - 1][LC_], "take": [LI - 1, LC_ - LX], "takev": OK[LI - 1][LC_ - LX], "v": OK[LI][LC_]}
check(LENS == {"cell": [3, 5], "x": 2, "up": [2, 5], "upv": False, "take": [2, 3], "takev": True, "v": True}, f"lens: (3, 5), x = 2: skip (2, 5) = no, take (2, 3) = yes -> yes ({LENS})")
check(not reachable_oracle([3, 3], 5) and reachable_oracle([3, 3], 3), "lens: 3, 3 can't make 5, can make 3")
FILL = []
for i in range(1, len(NUMS) + 1):
    x = NUMS[i - 1]
    for c in range(HALF + 1):
        up = OK[i - 1][c]
        tk = OK[i - 1][c - x] if c >= x else None
        win = "both" if up and tk else "up" if up else "take" if tk else "none"
        FILL.append({"i": i, "c": c, "x": x, "up": up, "take": tk, "v": OK[i][c], "win": win})
check(len(FILL) == 35 and sum(1 for f in FILL if f["v"]) == 22, "35 cells to fill (rows 1..5), 22 reachable")
check(sum(1 for f in FILL if f["win"] == "take") == 5 and sum(1 for f in FILL if f["win"] == "up") == 10 and sum(1 for f in FILL if f["win"] == "both") == 7 and sum(1 for f in FILL if f["win"] == "none") == 13, "reachable by take only 5, by skip only 10, by both 7; 13 not reachable")
check(OK[5][6] is True and OK[2][6] is True, "the bottom row reaches 6 (already from row 2: 3 + 3)")
NEW_BY_ROW = [[c for c in range(HALF + 1) if OK[i][c] and not OK[i - 1][c]] for i in range(1, 6)]
check(NEW_BY_ROW == [[3], [6], [2, 5], [4], []], f"new sums per row: {NEW_BY_ROW}")
# step 5: the two cases cover every subset -- the recurrence == every subset, exhaustively on small lists
n_cells = 0
for ln in range(0, 6):
    for nums_ in itertools.product(range(1, 5), repeat=ln):
        t_ = reach_table(list(nums_), 12)
        for i in range(ln + 1):
            for c in range(13):
                n_cells += 1
                check(t_[i][c] == reachable_oracle(nums_[:i], c), f"skip-or-take == every subset ({nums_}, i={i}, c={c})")
check(n_cells > 100_000, f"skip or take checked on {n_cells:,} cells (every list of up to 5 numbers from 1 to 4, sums 0..12)")
out["reduce"] = {"lens": LENS, "fill": FILL, "newByRow": NEW_BY_ROW, "proofCells": n_cells}

# --------------------------------------------------------------------------------------------------
# 04 · TEMPLATE & VARIANTS -- partition.py; count (Target Sum), reuse (Coin Change), two limits (Ones and Zeroes)
# --------------------------------------------------------------------------------------------------
rc_out, rc = run_listing(TEMPLATE, "print(*[can_partition(n) for n, _ in " + repr(EX416) + "], can_partition([3, 3, 2, 2, 2]))")
check(rc == 0 and rc_out == "True False True", f"partition.py: the LeetCode examples + 3, 3, 2, 2, 2 ({rc_out!r})")
rng = random.Random(6)
for _ in range(2500):
    l_ = rand_list(rng, 1, 10, 1, rng.choice((3, 6, 12, 20)))
    check(template(l_) == partition_oracle(l_), f"partition.py == every subset ({l_})")
TL = {"total": line_of(TEMPLATE, "total = sum"), "odd": [line_of(TEMPLATE, "if total % 2"), line_of(TEMPLATE, "return False")], "sizes": line_of(TEMPLATE, "half, n ="), "table": line_of(TEMPLATE, "ok = [[False]"), "base": line_of(TEMPLATE, "ok[0][0] = True"), "rows": [line_of(TEMPLATE, "for i in range"), line_of(TEMPLATE, "x = nums[i - 1]")], "cols": line_of(TEMPLATE, "for c in range"), "skip": line_of(TEMPLATE, "# skip x"), "take": [line_of(TEMPLATE, "# take x"), line_of(TEMPLATE, "ok[i][c] = True")], "answer": line_of(TEMPLATE, "return ok[n][half]")}
check(TL == {"total": 2, "odd": [3, 4], "sizes": 5, "table": 6, "base": 7, "rows": [8, 9], "cols": 10, "skip": 11, "take": [12, 13], "answer": 14} and len(TEMPLATE.split("\n")) == 14, f"partition.py line map {TL}")

# count: or becomes plus -- 3, 3, 2, 2, 2 makes 6 in 2 ways; Target Sum (LC 494) example 1 by the same counting table
CNT = count_table(NUMS, HALF)
check(CNT[5][6] == 2 == count_subsets_oracle(NUMS, 6), "count: 3, 3, 2, 2, 2 makes 6 in 2 ways (3 + 3, 2 + 2 + 2)")
rng = random.Random(7)
for _ in range(1500):
    l_ = rand_list(rng, 0, 8, 1, 6)
    c_ = rng.randint(0, 15)
    check(count_table(l_, max(c_, 0))[-1][c_] == count_subsets_oracle(l_, c_), f"count recurrence == every subset ({l_}, {c_})")
T494, TT494 = [1, 1, 1, 1, 1], 3
P494 = (sum(T494) + TT494) // 2


def target_sum_oracle(nums, t):
    return sum(1 for signs in itertools.product((1, -1), repeat=len(nums)) if sum(s * x for s, x in zip(signs, nums)) == t)


check(target_sum_oracle(T494, TT494) == 5 == count_table(T494, P494)[-1][P494] and P494 == 4, "Target Sum example 1: [1, 1, 1, 1, 1], target 3 -> subsets summing to 4 -> 5 ways (every sign choice agrees)")
rng = random.Random(8)
for _ in range(1200):
    l_ = rand_list(rng, 1, 8, 0, 5)
    t_ = rng.randint(-6, 6)
    tot = sum(l_)
    want = target_sum_oracle(l_, t_)
    got = 0 if (tot + t_) % 2 or abs(t_) > tot else count_table(l_, (tot + t_) // 2)[-1][(tot + t_) // 2]
    check(got == want, f"Target Sum by subset counting == every sign choice ({l_}, {t_})")
# reuse: the take reads this row -- Coin Change (E04's coins 1, 3, 4 and 6: two coins, 3 + 3)
COINS, AMT = [1, 3, 4], 6
MC = min_coins_table(COINS, AMT)
check(MC[-1][AMT] == 2 == min_coins_oracle(COINS, AMT), "reuse: coins 1, 3, 4 make 6 with 2 coins (3 + 3) -- the same-row table == breadth-first search")
check(reuse_table([3], 6)[1][6] and not reach_table([3], 6)[1][6], "reuse: one 3 reaches 6 only if it can be taken twice (same row)")
rng = random.Random(9)
for _ in range(1200):
    cs = sorted(set(rand_list(rng, 1, 4, 1, 7)))
    a_ = rng.randint(0, 20)
    check((min_coins_table(cs, a_)[-1][a_] if min_coins_table(cs, a_)[-1][a_] != float("inf") else -1) == min_coins_oracle(cs, a_), f"Coin Change same-row recurrence == breadth-first search ({cs}, {a_})")
    check(reuse_table(cs, a_)[-1][a_] == (min_coins_oracle(cs, a_) >= 0), f"reuse reachability ({cs}, {a_})")
# two limits: Ones and Zeroes example 1 -> 4 (every subset of the strings)
S474, M474, N474 = ["10", "0001", "111001", "1", "0"], 5, 3


def ones_zeroes_oracle(strs, m, n):
    best = 0
    for k in range(len(strs) + 1):
        for keep in itertools.combinations(range(len(strs)), k):
            if sum(strs[i].count("0") for i in keep) <= m and sum(strs[i].count("1") for i in keep) <= n:
                best = max(best, k)
    return best


def ones_zeroes_grid(strs, m, n, full=False):
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for s in strs:
        zc, oc = s.count("0"), s.count("1")
        for z in range(m, zc - 1, -1):
            for o in range(n, oc - 1, -1):
                dp[z][o] = max(dp[z][o], dp[z - zc][o - oc] + 1)
    return dp if full else dp[m][n]


check(ones_zeroes_oracle(S474, M474, N474) == 4 == ones_zeroes_grid(S474, M474, N474), "Ones and Zeroes example 1: 4 strings (every subset == the two-capacity grid)")
G474 = ones_zeroes_grid(S474, M474, N474, full=True)
check(all(G474[z][o] == ones_zeroes_oracle(S474, z, o) for z in range(M474 + 1) for o in range(N474 + 1)), "every cell of the Ones and Zeroes grid == every subset with those two limits")
check(G474[M474][N474] == 4 and len(G474) == 6 and len(G474[0]) == 4, "the grid has 6 x 4 cells (zeros 0..5, ones 0..3), its corner is 4")
MCT = [[None if v == float("inf") else int(v) for v in row] for row in MC]
check(MCT == [[0, None, None, None, None, None, None], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 1, 2, 3, 2], [0, 1, 2, 1, 1, 2, 2]], f"Coin Change same-row table for 1, 3, 4 {MCT}")
check(MCT[2][6] == MCT[2][3] + 1 == 2 and MCT[1][6] == 6, "6 = 3 + 3: cell (3-row, 6) takes 1 + the same row's (3-row, 3)")
Z474 = [[s.count("0"), s.count("1")] for s in S474]
check(Z474 == [[1, 1], [3, 1], [2, 4], [0, 1], [1, 0]], f"each string costs (zeros, ones): {Z474}")
VARIANTS = [
    {"id": 416, "combine": "or", "take": "row above", "caps": 1, "answer": "the corner"},
    {"id": 494, "combine": "+", "take": "row above", "caps": 1, "answer": "a count"},
    {"id": 322, "combine": "min", "take": "this row", "caps": 1, "answer": "fewest coins"},
    {"id": 474, "combine": "max", "take": "row above", "caps": 2, "answer": "most strings"},
]
out["template"] = {"code": TEMPLATE, "lines": TL, "count": CNT, "ways6": CNT[5][6], "t494": {"nums": T494, "target": TT494, "p": P494, "ways": 5}, "coins": COINS, "amount": AMT, "minCoins": MC[-1][AMT], "s474": S474, "m474": M474, "n474": N474, "z474": Z474, "a474": 4, "g474": G474, "mc": MCT, "variants": VARIANTS}

# --------------------------------------------------------------------------------------------------
# 05 · STRESS TEST -- a one-row draft that loops the sums upward (step 7)
# --------------------------------------------------------------------------------------------------
check("range(x, half + 1)" in DRAFT and "range(half, x - 1, -1)" in FIXED and DRAFT.replace("range(x, half + 1):    # sums upward", "") != DRAFT, "fixed.py differs from draft.py by the loop direction")
EXTAIL = "print(*[can_partition(n) for n, _ in " + repr(EX416) + "])"
rc_out, rc = run_listing(DRAFT, EXTAIL)
check(rc == 0 and rc_out == "True False", f"the draft passes both LeetCode examples ({rc_out!r})")
BRUTE_RUN = "import random\n" + BRUTE
TAIL_RUN = "\n" + STRESS_CODE + "\nprint(stress(can_partition))"
rc_out, rc = run_listing(BRUTE_RUN + "\n" + DRAFT, TAIL_RUN)
check(rc == 0 and rc_out == "(103, [1, 3])", f"harness: the draft first fails at test 103, nums = [1, 3] ({rc_out!r})")
rc_out, rc = run_listing(BRUTE_RUN + "\n" + FIXED, TAIL_RUN + "\n" + EXTAIL)
check(rc == 0 and rc_out.split("\n") == ["all 800 tests pass", "True False"], f"harness: the fix passes all 800 and the examples ({rc_out!r})")


def run_harness(fn):
    gen = load(GEN, "random_nums")
    rng_ = random.Random(SEED)
    test, first, per, seen = 0, None, [], []
    for n_ in range(1, 9):
        bad = 0
        for _ in range(100):
            test += 1
            nums_ = gen(rng_, n_)
            check(len(nums_) == n_ and all(1 <= v <= 9 for v in nums_), "the generator makes valid inputs (n numbers from 1 to 9)")
            want = partition_oracle(nums_)
            check(brute(nums_) == want == template(nums_), "the oracle (brute force) == every subset == the 2-D table on every test")
            got = fn(nums_)
            seen.append(nums_)
            if got != want:
                bad += 1
                if first is None:
                    first = {"test": test, "n": n_, "nums": nums_, "draft": got, "brute": want}
        per.append({"n": n_, "bad": bad})
    return first, per, test, seen


FIRST, PER, TOTAL_T, SEEN = run_harness(draft)
check(FIRST == {"test": 103, "n": 2, "nums": [1, 3], "draft": True, "brute": False} and TOTAL_T == 800, f"first mismatch: test 103, [1, 3]: draft True vs False ({FIRST})")
check([p["bad"] for p in PER] == [0, 14, 23, 20, 13, 5, 1, 0], f"draft mismatches per 100 tests, sizes 1..8: {[p['bad'] for p in PER]}")
FFIX, PER_FIX, _, _ = run_harness(fixed)
check(FFIX is None and all(p["bad"] == 0 for p in PER_FIX), "the fix never disagrees with the oracle")
# the bug can only fire on an even total that can't be split; bigger lists rarely are both
POOL = []
rng_t = random.Random(SEED)
gen_t = load(GEN, "random_nums")
for n_ in range(1, 9):
    lists = [gen_t(rng_t, n_) for _ in range(100)]
    POOL.append(sum(1 for l_ in lists if sum(l_) % 2 == 0 and not partition_oracle(l_)))
check(all(p["bad"] <= q for p, q in zip(PER, POOL)), f"mismatches only among even totals that can't be split: {POOL}")
TRUE_PER = POOL
rng = random.Random(11)
for _ in range(3000):
    l_ = rand_list(rng, 1, 12, 1, rng.choice((5, 9, 30)))
    check(fixed(l_) == template(l_) and (len(l_) > 10 or fixed(l_) == partition_oracle(l_)), "the fix == the 2-D table (== every subset)")
# the draft computes the UNBOUNDED reachability: it equals the same-row table on every input
for l_ in SEEN:
    tot = sum(l_)
    if tot % 2 == 0:
        check(draft(l_) == reuse_table(l_, tot // 2)[-1][tot // 2], f"the upward draft == the unbounded (same-row) table ({l_})")


def draft_trace(nums_, down):
    half = sum(nums_) // 2
    ok = [True] + [False] * half
    ev = [{"k": "start", "row": ok[:]}]
    for x in nums_:
        rng_c = range(half, x - 1, -1) if down else range(x, half + 1)
        if not len(rng_c):
            ev.append({"k": "skip", "x": x, "row": ok[:]})
        for c in rng_c:
            r = ok[c - x]
            if r:
                ok[c] = True
            ev.append({"k": "cell", "x": x, "c": c, "read": c - x, "readv": r, "row": ok[:]})
    return ev


DTR = draft_trace([1, 3], down=False)
FTR = draft_trace([1, 3], down=True)
check([(e["k"], e.get("c"), e.get("readv"), e["row"]) for e in DTR] == [("start", None, None, [True, False, False]), ("cell", 1, True, [True, True, False]), ("cell", 2, True, [True, True, True]), ("skip", None, None, [True, True, True])], f"draft trace on [1, 3]: {DTR}")
check([(e["k"], e.get("c"), e.get("readv"), e["row"]) for e in FTR] == [("start", None, None, [True, False, False]), ("cell", 2, False, [True, False, False]), ("cell", 1, True, [True, True, False]), ("skip", None, None, [True, True, False])], f"fixed trace on [1, 3]: {FTR}")
OK13 = reach_table([1, 3], 2)
check(OK13 == [[True, False, False], [True, True, False], [True, True, False]] and OK13[0][1] is False and OK13[1][1] is True, "the 2-D table for [1, 3]: (1, 2) should read the row above's (0, 1) = no; this row's (1, 1) is yes")
# the LeetCode examples never fire the bug: example 1 really can be split, example 2's total is odd
check(partition_oracle([1, 5, 11, 5]) and sum([1, 2, 3, 5]) % 2 == 1, "example 1 can be split anyway; example 2's total (11) is odd, so the loop never runs")
# cp2: only D explains it
CP2 = cps["cp2"]
check(CP2["answer"] == 3 and CP2["prompt"].startswith("can_partition([1, 3]): the draft returns True, brute force False"), "cp2 = the failing test, answer D")
check(not partition_oracle([1, 3]) and sum([1, 3]) // 2 == 2 and 1 != 3, "A is false: each half must be 2, and {1}, {3} are unequal (brute force is right)")
check(all(brute(l_) == partition_oracle(l_) for l_ in SEEN), "A is false: brute force == every subset on all 800 tests")
check(FIXED.count("[True] + [False] * half") == 1 and DRAFT.count("[True] + [False] * half") == 1, "B is false: draft and fix keep the same half + 1 cells, and the fix passes")
check(sum([1, 3]) % 2 == 0, "C is false: the total 4 is even, so the odd check never fired")
cp2_code = [l for l in DRAFT.split("\n")[5:10]]
check([l.rstrip() for l in CP2["code"].split("\n")] == [re.sub(r"\s+#.*$", "", l.strip() if k == 0 else l[4:]) + ("    # half = 2" if k == 0 else "") for k, l in enumerate(cp2_code)], "cp2 card code = the draft's row and loops")
check("all 800 tests pass" in CP2["explain"] and "1 + 1 = 2" in CP2["explain"] and "the total, 4, is even" in CP2["explain"], "cp2 explanation")
DRL = {"row": line_of(DRAFT, "ok = [True]"), "items": line_of(DRAFT, "for x in nums"), "up": line_of(DRAFT, "range(x, half + 1)"), "set": [line_of(DRAFT, "if ok[c - x]"), line_of(DRAFT, "ok[c] = True")], "answer": line_of(DRAFT, "return ok[half]")}
check(DRL == {"row": 6, "items": 7, "up": 8, "set": [9, 10], "answer": 11} and len(DRAFT.split("\n")) == 11, f"draft.py line map {DRL}")
FXL = {"down": line_of(FIXED, "range(half, x - 1, -1)"), "set": [line_of(FIXED, "if ok[c - x]"), line_of(FIXED, "ok[c] = True")], "answer": line_of(FIXED, "return ok[half]")}
check(FXL == {"down": 8, "set": [9, 10], "answer": 11} and len(FIXED.split("\n")) == 11, f"fixed.py line map {FXL}")
STL = {"gen": [1, 2], "seed": line_of(STRESS_CODE, "random.Random"), "sizes": line_of(STRESS_CODE, "range(1, 9)"), "hundred": line_of(STRESS_CODE, "range(100)"), "oracle": line_of(STRESS_CODE, "can_partition_brute(nums)")}
check(STL == {"gen": [1, 2], "seed": 5, "sizes": 6, "hundred": 7, "oracle": 10} and len(STRESS_CODE.split("\n")) == 12, f"stress.py line map {STL}")

# beat e: unbounded = upward; numbers outside counts combinations, amounts outside counts orders
OC_NUMS, OC_T = [1, 2], 3
COMBOS = sorted(tuple(sorted(c)) for c in {tuple(sorted(s)) for r in range(1, 4) for s in itertools.product(OC_NUMS, repeat=r) if sum(s) == OC_T})
ORDERS = sorted(s for r in range(1, 4) for s in itertools.product(OC_NUMS, repeat=r) if sum(s) == OC_T)
check(COMBOS == [(1, 1, 1), (1, 2)] and ORDERS == [(1, 1, 1), (1, 2), (2, 1)], f"[1, 2] -> 3: combinations {COMBOS}, orders {ORDERS}")


def loop_items_outside(nums, t):
    dp = [1] + [0] * t
    for x in nums:
        for a in range(x, t + 1):
            dp[a] += dp[a - x]
    return dp[t]


def loop_amounts_outside(nums, t):
    dp = [1] + [0] * t
    for a in range(1, t + 1):
        for x in nums:
            if x <= a:
                dp[a] += dp[a - x]
    return dp[t]


check(loop_items_outside(OC_NUMS, OC_T) == len(COMBOS) == 2 and loop_amounts_outside(OC_NUMS, OC_T) == len(ORDERS) == 3, "numbers outside -> 2 combinations, amounts outside -> 3 orders")
check(loop_amounts_outside([1, 2, 3], 4) == 7 == orders_oracle([1, 2, 3], 4) and loop_items_outside([1, 2, 5], 5) == 4 == combos_oracle([1, 2, 5], 5), "LC 377 example 1 (7) and LC 518 example 1 (4)")
rng = random.Random(12)
for _ in range(1500):
    cs = sorted(set(rand_list(rng, 1, 4, 1, 6)))
    t_ = rng.randint(0, 12)
    check(loop_items_outside(cs, t_) == combos_oracle(cs, t_) and loop_amounts_outside(cs, t_) == orders_oracle(cs, t_), f"loop order: combinations / orders == plain recursion ({cs}, {t_})")
out["stress"] = {"draft": DRAFT, "fixed": FIXED, "stressCode": STRESS_CODE, "first": FIRST, "perSize": PER, "truePerSize": TRUE_PER, "total": TOTAL_T, "draftTrace": DTR, "fixedTrace": FTR, "ok13": OK13, "draftLines": DRL, "fixedLines": FXL, "stressLines": STL, "ocNums": OC_NUMS, "ocT": OC_T, "combos": [list(c) for c in COMBOS], "orders": [list(o) for o in ORDERS]}

# --------------------------------------------------------------------------------------------------
# 06 · BURST BALLOONS -- the rules, every order (step 2), the obvious split fails (step 3), the last balloon (cp3)
# --------------------------------------------------------------------------------------------------
BN = [3, 1, 5, 8]
ORD = burst_orders(BN)
check(len(ORD) == 24 == math.factorial(4), "four balloons: 24 orders")
BEST = ORD[0]
check(BEST[0] == 167 and BEST[1] == [1, 5, 3, 8] and BEST[2] == [15, 120, 24, 8] and ORD[1][0] < 167, f"the best order: burst 1, 5, 3, 8 -> 15 + 120 + 24 + 8 = 167, the only one ({BEST})")
check(min(r[0] for r in ORD) == 49 and len({r[0] for r in ORD}) == 14, "the 24 orders pay 14 different totals, from 49 to 167")
FIRST_BURST = {"k": 1, "coins": 3 * 1 * 5}
check(BN[0] * BN[1] * BN[2] == 15 and FIRST_BURST["coins"] == 15, "the rule on the card: bursting the 1 pays 3 x 1 x 5 = 15, then 3 and 5 touch")
BC = {}
for n_ in (4, 10, 13):
    BC[n_] = {"orders": math.factorial(n_), "steps": math.factorial(n_) * n_, "sec": math.factorial(n_) * n_ / RATE}
check(BC[10]["orders"] == 3_628_800 and 1 < BC[10]["sec"] < 10, f"10 balloons: 3,628,800 orders x 10 bursts ≈ {BC[10]['sec']:.1f} s ('seconds')")
H13 = BC[13]["sec"] / 3600
check(2 < H13 < 3 and BC[13]["steps"] == 80_951_270_400, f"13 balloons: {BC[13]['steps']:,} bursts ≈ {H13:.2f} h ('over two hours')")
DIG300 = len(str(math.factorial(300)))
check(DIG300 == 615, f"300! has {DIG300} digits")


def split_first(nums):
    """the obvious split: burst k first, then solve the left and right sides as if they were separate rows"""
    def go(a):
        if not a:
            return 0, []
        best = None
        for k in range(len(a)):
            l_ = a[k - 1] if k > 0 else 1
            r_ = a[k + 1] if k + 1 < len(a) else 1
            lv, lo = go(a[:k])
            rv, ro = go(a[k + 1 :])
            v = l_ * a[k] * r_ + lv + rv
            if best is None or v > best[0]:
                best = (v, [a[k]] + lo + ro)
        return best
    return go(list(nums))


SN = [3, 1, 5]
SF, SF_ORDER = split_first(SN)
SB = burst_orders(SN)
check(SF == 23 and SB[0][0] == 35 and SB[0][1] == [1, 3, 5] and SB[0][2] == [15, 15, 5], f"3, 1, 5: the obvious split says {SF}, every order says 35 (burst 1, 3, 5: 15 + 15 + 5)")
check(split_first(SN[:1])[0] == burst_oracle([3]) and all(split_first(list(a))[0] == burst_oracle(list(a)) for n_ in (1, 2) for a in itertools.product(range(0, 6), repeat=n_)), "one or two balloons: the split is still right (the smallest counterexample has 3)")
SPLIT_AFTER_1 = {"burst": 15, "left": 3, "right": 5}
check(3 * 1 * 5 + 1 * 3 * 1 + 1 * 5 * 1 == SF, "the split after the 1: 15 + 3 (the 3 alone) + 5 (the 5 alone) = 23")
check(SB[0][2][1] == 1 * 3 * 5 == 15, "the real second burst: the 3 pays 1 x 3 x 5 = 15 because it now touches the 5")
check(split_first(BN)[0] == 66 and burst_oracle(BN) == 167, "3, 1, 5, 8: the split says 66, the best is 167")
# cp3: the 8 bursts last -> 1 x 8 x 1
P_, DPB, ARG = interval_table(BN)
check(P_ == [1, 3, 1, 5, 8, 1] and DPB[0][5] == 167 and ARG[0][5] == 4, "padded p = [1, 3, 1, 5, 8, 1]; dp[0][5] = 167 with k = 4 (the 8) last")
LASTS = {k: DPB[0][k] + P_[0] * P_[k] * P_[5] + DPB[k][5] for k in range(1, 5)}
check(LASTS == {1: 162, 2: 52, 3: 75, 4: 167} and max(LASTS, key=LASTS.get) == 4, f"each last balloon k: {LASTS} -- only the 8 reaches 167")
CP3 = cps["cp3"]
cp3_vals = [int(o) for o in CP3["options"]]
check(cp3_vals == [1 * 8 * 1, 3 * 8 * 1, 5 * 8 * 1, 167] == [8, 24, 40, 167], f"cp3 options = walls, the 3 beside it, its start neighbours, the total ({cp3_vals})")
check([v == P_[0] * P_[4] * P_[5] for v in cp3_vals] == [True, False, False, False] and CP3["answer"] == 0, "cp3: exactly one option (A) is right")
check(all(r[2][-1] == 8 for r in ORD if r[1][-1] == 8), "in every order that ends with the 8, the last burst pays exactly 8")
check(CP3["code"] == "1 | 3  1  5  8 | 1\n             ^ last" and CP3["code"].split("\n")[1].index("^") == CP3["code"].split("\n")[0].index("8"), "cp3 card: the caret sits under the 8")
check("1 × 8 × 1 = 8" in CP3["explain"] and "24 = 3 × 8 × 1" in CP3["explain"] and "40 = 5 × 8 × 1" in CP3["explain"], "cp3 explanation")
out["balloons"] = {"nums": BN, "orders": [{"total": r[0], "order": r[1], "each": r[2]} for r in ORD], "best": {"total": BEST[0], "order": BEST[1], "each": BEST[2]}, "first": FIRST_BURST, "cost": {str(k): v for k, v in BC.items()}, "h13": round(H13, 2), "h13s": f"{H13:.1f}", "dig300": DIG300, "split": {"nums": SN, "says": SF, "best": SB[0][0], "bestOrder": SB[0][1], "bestEach": SB[0][2], "after1": SPLIT_AFTER_1, "orders": [{"total": r[0], "order": r[1], "each": r[2]} for r in SB]}, "lasts": LASTS}

# --------------------------------------------------------------------------------------------------
# 07 · SHORTEST FIRST -- the recurrence, the proof (independent halves), the fill order (cp4), burst.py, the cost
# --------------------------------------------------------------------------------------------------
check(DPB[0][2] == 3 and DPB[1][3] == 15 and DPB[2][4] == 40 and DPB[3][5] == 40, "length 2: 3, 15, 40, 40")
check(DPB[0][3] == 30 and DPB[1][4] == 135 and DPB[2][5] == 48, "length 3: 30, 135, 48")
check(DPB[0][4] == 159 and DPB[1][5] == 159 and DPB[0][5] == 167, "length 4: 159, 159; length 5: 167")
CELLS_I = []
for length in range(2, 6):
    for i in range(6 - length):
        j = i + length
        cands = [{"k": k, "left": DPB[i][k], "burst": P_[i] * P_[k] * P_[j], "right": DPB[k][j], "v": DPB[i][k] + P_[i] * P_[k] * P_[j] + DPB[k][j]} for k in range(i + 1, j)]
        best = max(c["v"] for c in cands)
        check(sum(1 for c in cands if c["v"] == best) == 1 and best == DPB[i][j], f"cell ({i}, {j}): one best k")
        CELLS_I.append({"i": i, "j": j, "len": length, "v": DPB[i][j], "k": ARG[i][j], "cands": cands})
check(len(CELLS_I) == 10 and [c["len"] for c in CELLS_I] == [2, 2, 2, 2, 3, 3, 3, 4, 4, 5], "10 cells, by length 4 + 3 + 2 + 1")
check(all(c["v"] == burst_oracle(BN[c["i"] : c["j"] - 1]) if c["i"] == 0 and c["j"] == 5 else True for c in CELLS_I), "the corner == every order")
# every cell == the best over every order of its own balloons, with the walls p[i] and p[j]


def walled_oracle(p, i, j):
    """best coins for bursting the balloons strictly between i and j, every order, with p[i] and p[j] as fixed walls"""
    inner = list(range(i + 1, j))
    best = 0
    for order in itertools.permutations(inner):
        alive, coins = [i] + inner + [j], 0
        for k in order:
            q = alive.index(k)
            coins += p[alive[q - 1]] * p[k] * p[alive[q + 1]]
            alive.pop(q)
        best = max(best, coins)
    return best


check(all(DPB[c["i"]][c["j"]] == walled_oracle(P_, c["i"], c["j"]) for c in CELLS_I), "every one of the 10 cells == every order of its balloons between its two walls")
# step 5: the proof -- if k bursts last between i and j, an order's coins split into left + k's burst + right, exactly
n_orders = 0
for n_ in range(1, 6):
    for nums_ in itertools.product(range(0, 4), repeat=n_):
        p = [1] + list(nums_) + [1]
        N_ = len(p)
        for order in itertools.permutations(range(1, N_ - 1)):
            n_orders += 1
            k = order[-1]
            alive, coins = list(range(N_)), 0
            for b in order:
                q = alive.index(b)
                coins += p[alive[q - 1]] * p[b] * p[alive[q + 1]]
                alive.pop(q)

            def sub(lo, hi):
                al, cs = list(range(lo, hi + 1)), 0
                for b in [x for x in order if lo < x < hi]:
                    q = al.index(b)
                    cs += p[al[q - 1]] * p[b] * p[al[q + 1]]
                    al.pop(q)
                return cs

            check(coins == sub(0, k) + p[0] * p[k] * p[N_ - 1] + sub(k, N_ - 1), f"the last balloon splits the order into independent halves ({nums_}, {order})")
check(n_orders == 129_444, f"proof checked on {n_orders:,} orders (every row of up to 5 balloons from 0 to 3, every order)")
rng = random.Random(13)
for _ in range(1500):
    l_ = rand_list(rng, 1, 6, 0, rng.choice((3, 9, 20)))
    check(interval_table(l_)[1][0][len(l_) + 1] == burst_oracle(l_) == max_coins(l_), f"the recurrence == burst.py == every order ({l_})")


# cp4: run every option's fill order with a guard that records a read of a cell that is not final yet
def fill_with(order_cells, nums):
    p = [1] + list(nums) + [1]
    n = len(p)
    dp = [[0] * n for _ in range(n)]
    done = {(i, i + 1) for i in range(n - 1)}
    early = []
    for i, j in order_cells:
        for k in range(i + 1, j):
            for cell in ((i, k), (k, j)):
                if cell not in done:
                    early.append(((i, j), cell))
            dp[i][j] = max(dp[i][j], dp[i][k] + p[i] * p[k] * p[j] + dp[k][j])
        done.add((i, j))
    return dp[0][n - 1], early


def order_rows(n):
    return [(i, j) for i in range(n) for j in range(i + 2, n)]


def order_cols(n):
    return [(i, j) for j in range(n) for i in range(0, j - 1)]


def order_len(n):
    return [(i, i + L) for L in range(2, n) for i in range(n - L)]


def order_longest(n):
    return [(i, i + L) for L in range(n - 1, 1, -1) for i in range(n - L)]


ORDERS4 = {"A": order_rows, "B": order_cols, "C": order_len, "D": order_longest}
CP4R = {}
for key_, fn_ in ORDERS4.items():
    v, early = fill_with(fn_(6), BN)
    CP4R[key_] = {"v": v, "early": len(early), "first": early[0] if early else None}
check(CP4R["C"] == {"v": 167, "early": 0, "first": None}, f"cp4 C (by length): 167, no early read ({CP4R['C']})")
check(CP4R["A"]["v"] == 63 and CP4R["A"]["first"] == ((0, 3), (1, 3)), f"cp4 A (row by row): 63, first early read (0, 3) <- (1, 3) ({CP4R['A']})")
check(CP4R["B"]["v"] != 167 and CP4R["B"]["first"] == ((0, 3), (1, 3)), f"cp4 B (columns, top to bottom): {CP4R['B']['v']}, (0, 3) reads (1, 3) early")
check(CP4R["D"]["v"] != 167 and CP4R["D"]["early"] > 0, f"cp4 D (longest first): {CP4R['D']['v']}")
rng = random.Random(14)
for _ in range(400):
    l_ = rand_list(rng, 1, 6, 0, 9)
    n_ = len(l_) + 2
    check(fill_with(order_len(n_), l_)[1] == [] and fill_with(order_len(n_), l_)[0] == burst_oracle(l_), "by length: never an early read, always right")
    if len(l_) >= 2:
        check(fill_with(order_rows(n_), l_)[1] != [] and fill_with(order_cols(n_), l_)[1] != [] and fill_with(order_longest(n_), l_)[1] != [], "the other three orders always read a cell too early (2+ balloons)")
CP4 = cps["cp4"]
check(CP4["answer"] == 2 and CP4["options"][2].startswith("By length") and CP4["options"][0].startswith("Row by row") and CP4["options"][1].startswith("Column by column") and CP4["options"][3].startswith("Longest"), "cp4: options A rows, B columns, C length, D longest; answer C")
check(sum(1 for k_ in "ABCD" if CP4R[k_]["early"] == 0 and CP4R[k_]["v"] == 167) == 1, "cp4: exactly one option (C) is right")
check("that draft returns 63, not 167" in CP4["explain"] and "dp[0][3] needs dp[1][3]" in CP4["explain"], "cp4 explanation")
check(CP4["code"] == "dp[i][j] = max(dp[i][k] + p[i] * p[k] * p[j] + dp[k][j]\n               for k in range(i + 1, j))", "cp4 card code")
cp4_fn = load("def f(p, dp, i, j):\n    return " + CP4["code"].replace("\n", "\n    ").replace("dp[i][j] = ", ""), "f")
check(cp4_fn(P_, DPB, 0, 5) == 167, "cp4 card code computes dp[0][5] = 167 from the table")
# burst.py, the cost
rc_out, rc = run_listing(BURST, "print(*[max_coins(n) for n, _ in " + json.dumps(EX312) + "])")
check(rc == 0 and rc_out == "167 10", f"burst.py: the LeetCode examples ({rc_out!r})")
BL = {"pad": line_of(BURST, "p = [1] + nums"), "table": line_of(BURST, "dp = [[0]"), "length": line_of(BURST, "for length in range"), "start": [line_of(BURST, "for i in range"), line_of(BURST, "j = i + length")], "last": [line_of(BURST, "for k in range"), line_of(BURST, "last = p[i]"), line_of(BURST, "dp[i][j] = max")], "answer": line_of(BURST, "return dp[0][n - 1]")}
check(BL == {"pad": 2, "table": 4, "length": 5, "start": [6, 7], "last": [8, 9, 10], "answer": 11} and len(BURST.split("\n")) == 11, f"burst.py line map {BL}")
TRIPLES = math.comb(302, 3)
check(TRIPLES == 4_545_100 and 4.4e6 < TRIPLES < 4.6e6 and round(TRIPLES / RATE, 2) == 0.45, "300 balloons: C(302, 3) = 4,545,100 (i, k, j) triples ≈ 4.5·10^6 steps ≈ 0.45 s ('about four and a half million')")


def count_inner(n):
    c = 0
    p_n = n + 2
    for length in range(2, p_n):
        for i in range(p_n - length):
            c += length - 1
    return c


check(count_inner(300) == TRIPLES and count_inner(4) == math.comb(6, 3) == 20, "burst.py's innermost loop runs exactly C(n + 2, 3) times")
out["interval"] = {"p": P_, "dp": DPB, "arg": ARG, "cells": CELLS_I, "code": BURST, "lines": BL, "triples": TRIPLES, "tripleSec": round(TRIPLES / RATE, 2), "cp4": {k_: {"v": v_["v"], "early": v_["early"], "first": v_["first"]} for k_, v_ in CP4R.items()}, "proofOrders": n_orders}


# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30; height = 66 + lines*fs*1.55 + 28
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


WIDTHS = {
    "brute": (BRUTE, 20, 900, 262),
    "template": (TEMPLATE, 19, 900, 262),
    "draft": (DRAFT, 20, 860, 262),
    "fixed": (FIXED, 20, 860, 262),
    "stress": (STRESS_CODE, 18, 800, 262),
    "burst": (BURST, 19, 920, 262),
}
for name, (code, fs, w, y0) in WIDTHS.items():
    ok_, longest = fits(code, fs, w)
    check(ok_, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")
    h = 66 + len(code.split("\n")) * fs * 1.55 + 28
    check(y0 + h <= 946, f"{name} listing ({len(code.split(chr(10)))} lines at {fs}px) ends above the key chip (y {y0 + h:.0f})")
out["widths"] = {k_: {"fs": v[1], "w": v[2]} for k_, v in WIDTHS.items()}

# --------------------------------------------------------------------------------------------------
# 08 · OUTRO -- pattern card, checkpoints, matches, problems.ts / problems.js, narration numbers
# --------------------------------------------------------------------------------------------------
tpl = script["patternCard"]["template"]
lines = tpl.split("\n")
longest_tpl = max(map(len, lines))
tpl_fs = max(17, min(26, math.floor(800 / (0.6 * longest_tpl))))
check(len(lines) == 11 and tpl_fs == 24 and len(lines) * tpl_fs * 1.55 <= 502, f"pattern card template: {len(lines)} lines at {tpl_fs}px fit the card (longest {longest_tpl} chars)")
TPL_FN = "def solve(nums):\n    half = sum(nums) // 2\n    p = [1] + nums + [1]\n    n = len(p)\n    dp = [[0] * n for _ in range(n)]\n    w = lambda i, k, j: p[i] * p[k] * p[j]\n" + "\n".join("    " + l for l in lines) + "\n    return sum(nums) % 2 == 0 and ok[half], dp[0][n - 1]"
solve = load(TPL_FN, "solve")
rng = random.Random(15)
for _ in range(1500):
    l_ = rand_list(rng, 1, 6, 1, 9)
    check(solve(l_) == (partition_oracle(l_), burst_oracle(l_)), "the card's template solves LC 416 (knapsack half) and LC 312 (interval half)")
check(solve(NUMS) == (True, burst_oracle(NUMS)) and solve(BN)[1] == 167, "the card's template on 3, 3, 2, 2, 2 (yes) and 3, 1, 5, 8 (167)")
check(all(len(r) <= 44 for r in script["patternCard"]["rules"]), "pattern card rules stay short (<= 44 chars)")
MATCHES = [377, 416, 474, 1049, 312, 1547, 879]
check(script["matches"] == MATCHES, "matches as specified")
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3", "cp4")) == "BDAC", "answer letters B, D, A, C (all different)")
for c in ("cp1", "cp2", "cp3", "cp4"):
    check(len(cps[c]["options"]) == 4 and len(set(cps[c]["options"])) == 4, f"{c}: 4 distinct options")
check(cps["cp1"]["kind"] == "prequestion" and all(cps[c]["kind"] == "mcq" for c in ("cp2", "cp3", "cp4")), "1 pre-question + 3 graded checkpoints")
FC = script["flashcards"]
check(len(FC) == 6, "6 flashcards")
check("about 2·10⁶ cells (≈ 0.2 s)" in FC[0]["a"] and "25 numbers ≈ 84 s, 35 ≈ 33 hours" in FC[0]["a"], "flashcard 1 numbers")
check("For 3, 3, 2, 2, 2 the bottom row reaches 6: yes." in FC[1]["a"], "flashcard 2 = the worked table")
check("Coin Change II" in FC[2]["a"] and "Combination Sum IV" in FC[2]["a"], "flashcard 3 = the variants")
check("Test 103 of 800: nums = [1, 3]: draft True, brute force False." in FC[3]["a"] and "all 800 pass" in FC[3]["a"], "flashcard 4 numbers")
check("(3, 1, 5: the split says 23, the best is 35)" in FC[4]["a"], "flashcard 5 numbers")
check("(3, 1, 5, 8 gives 63 instead of 167)" in FC[5]["a"] and "about 4.5 million steps for 300 balloons (≈ 0.45 s)" in FC[5]["a"], "flashcard 6 numbers")
OBJ = script["objectives"]
check("about 2·10⁶ cells (≈ 0.2 s)" in OBJ[0] and "(25 numbers ≈ 84 s, 35 ≈ 33 hours)" in OBJ[0] and "fill 3, 3, 2, 2, 2 by hand" in OBJ[1] and "(3, 1, 5: 23 instead of 35)" in OBJ[3] and "(3, 1, 5, 8 → 167)" in OBJ[3], "objectives numbers")
# problems.ts and the site bank carry the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT_P = {
    377: ("Combination Sum IV", "Medium", 1750, "combination-sum-iv"),
    416: ("Partition Equal Subset Sum", "Medium", 1800, "partition-equal-subset-sum"),
    474: ("Ones and Zeroes", "Medium", 1850, "ones-and-zeroes"),
    1049: ("Last Stone Weight II", "Medium", 2100, "last-stone-weight-ii"),
    312: ("Burst Balloons", "Hard", 2100, "burst-balloons"),
    1547: ("Minimum Cost to Cut a Stick", "Hard", 2100, "minimum-cost-to-cut-a-stick"),
    879: ("Profitable Schemes", "Hard", 2200, "profitable-schemes"),
}
# one more added to the bank with this episode (practice, not on the match cards)
EXTRA_P = {486: ("Predict the Winner", "Medium", 1750, "predict-the-winner")}
NEW_IDS = [377, 474, 1049, 879, 312, 1547, 486]
KNAP_IDS = [377, 474, 1049, 879]
check(list(WANT_P) == MATCHES and [WANT_P[i][2] for i in MATCHES] == sorted(WANT_P[i][2] for i in MATCHES), "matches are in rating order")
check(script["ratingBand"] == [WANT_P[377][2], WANT_P[879][2]], "rating band = the easiest and the hardest match")
# zerotrac's public contest ratings (github.com/zerotrac/leetcode_problem_rating, ratings.txt, fetched 2026-12-07), rounded to
# the nearest 50 like the bank. 377, 474, 312 and 486 predate the contests zerotrac rates, so theirs are estimates:
# 377 between Coin Change (bank 1700) and Coin Change II (1800) -- the natural amounts-outside loop answers it;
# 486 next to Stone Game (877, zerotrac 1590: its even-length case, always true) and below Stone Game VII (1690, 1951);
# 474 a notch above the bank's one-capacity knapsacks (416 / 494 / 518 = 1800), near zerotrac's 2787 (1818) and 3180 (1849);
# 312 with its interval siblings 1547 (2116) and 1039 (2130, the same recurrence with min): their mean rounds to 2100.
ZEROTRAC = {1049: 2092.4861692502, 1547: 2116.4935282950, 879: 2204.3524370174}
ZEROTRAC_NEAR = {1039: 2130.1135718486, 877: 1590.0463215721, 1690: 1951.2096212775, 2787: 1817.5282352022, 3180: 1848.5480405143}
for pid, z in ZEROTRAC.items():
    check(WANT_P[pid][2] == 50 * round(z / 50), f"#{pid}: zerotrac {z} rounds to {50 * round(z / 50)}")
check(WANT_P[312][2] == 50 * round((ZEROTRAC[1547] + ZEROTRAC_NEAR[1039]) / 2 / 50), "312's estimate = its interval siblings' mean (1547, 1039), rounded")
check(ZEROTRAC_NEAR[877] < EXTRA_P[486][2] < ZEROTRAC_NEAR[1690], "486's estimate sits between Stone Game and Stone Game VII")
check(WANT_P[416][2] < WANT_P[474][2] and abs(WANT_P[474][2] - ZEROTRAC_NEAR[3180]) < 50, "474's estimate: above 416, next to 3180")
check(1700 < WANT_P[377][2] < WANT_P[416][2], "377's estimate between Coin Change (1700) and the 1800 knapsacks")
for pid, (title, diff, rating, _) in WANT_P.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
NODEJS = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify({p:OPT_DATA.problems,f:OPT_DATA.patternFamilies}))"
BANKV = {}
try:
    J = json.loads(subprocess.check_output(["node", "-e", NODEJS, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))
    BANK = {p["id"]: p for p in J["p"]}
    fam = {f["id"]: f for f in J["f"]}
    check(fam["dp-2d"]["prefixes"] == ["2D", "Interval DP"] and fam["dp-2d"]["confusable"] == ["dp-1d", "knapsack", "backtracking"], "pattern family dp-2d unchanged (prefixes 2D / Interval DP)")
    check(fam["knapsack"]["prefixes"] == ["Knapsack"] and fam["knapsack"]["confusable"] == ["dp-1d", "backtracking", "greedy"], "pattern family knapsack unchanged (prefix Knapsack)")
    for pid, (title, diff, rating, slug) in {**WANT_P, **EXTRA_P}.items():
        p = BANK.get(pid)
        want_ep = "ep17" if pid in NEW_IDS else None
        check(bool(p) and (p["title"], p["difficulty"], p["rating"], p["topic"], p.get("episode"), p["slug"]) == (title, diff, rating, script["topic"], want_ep, slug), f"problems.js #{pid} = {title} / {diff} / {rating} / {script['topic']} / {want_ep} / {slug}")
        pre = "Knapsack" if pid in KNAP_IDS or pid == 416 else "Interval DP"
        check(bool(p) and len(p["hints"]) == 3 and p["insight"] and p["hook"] and p["pattern"].startswith(pre), f"#{pid}: hook, 3 hints, insight, a {pre}… pattern")
        check(bool(p) and sum(1 for f in J["f"] if any(p["pattern"].startswith(x) for x in f["prefixes"])) == 1, f"#{pid}: its pattern maps to exactly one family")
    check(sorted(p["id"] for p in BANK.values() if p.get("episode") == "ep17") == sorted(NEW_IDS), "the bank's ep17 problems are exactly the 7 new ones")
    check(all(BANK[i].get("episode") is None for i in (416, 518, 494, 5)) and BANK[322].get("episode") == "ep04", "416, 518, 494, 5 and 322 stay as they were")
    check([BANK[i]["pattern"] for i in (416, 518, 494, 322, 5)] == ["Knapsack DP", "Knapsack DP (counting)", "Knapsack DP (counting)", "1D DP (unbounded)", "Interval DP / expand"], "the existing knapsack / interval patterns are untouched")
    check(len(BANK) == len(J["p"]), "no duplicate problem ids in the bank")
    # the scenes show these bank problems by name (only the match cards are in problems.ts)
    for pid in (494, 518, 322, 377, 474, 486, 1547):
        if pid not in BANK:
            continue
        BANKV[str(pid)] = {"title": BANK[pid]["title"], "difficulty": BANK[pid]["difficulty"], "rating": BANK[pid]["rating"]}
except FileNotFoundError:
    check(False, "node is needed to read site/data/problems.js")
# the narration's spoken numbers come from the computations above
beats = {}
for sc in script["scenes"]:
    for b_ in sc["beats"]:
        beats[(sc["id"], b_["id"])] = b_.get("say", "")
        if b_.get("key"):
            check(b_["key"] in b_.get("say", ""), f"key {sc['id']}.{b_['id']} {b_['key']!r} is verbatim")
            check(2 <= len(b_["key"].split()) <= 6, f"key {sc['id']}.{b_['id']} has 2-6 words")
SAYS = {
    ("open", "b"): ["each needs exactly half the work"],
    ("open", "c"): ["LeetCode four sixteen: Partition Equal Subset Sum", "does some subset hit exactly half?"],
    ("open", "e"): ["Up to two hundred numbers, each at most a hundred", "half the total is at most ten thousand", "Two hundred times ten thousand is two million steps"],
    ("open", "f"): ["Try all two to the n subsets", "Twenty-five numbers take over a minute", "Thirty-five, more than a day", "the number of subsets has sixty-one digits", "a perfect oracle"],
    ("small", "a"): ["three, three, two, two, two"],
    ("small", "b"): ["B: yes", "Three plus three is six, and so is two plus two plus two", "ends at seven and five", "leaves a two out", "And twelve is even"],
    ("small", "c"): ["one column per sum up to half, which is six", "only zero is reachable"],
    ("reduce", "a"): ["the cell straight above", "x columns to the left"],
    ("reduce", "b"): ["The bottom row reaches six, so the answer is yes"],
    ("template", "b"): ["Target Sum", "Coin Change", "Ones and Zeroes"],
    ("stress", "a"): ["passes both LeetCode examples", "looping the sums upward"],
    ("stress", "b"): ["one number, then two, up to eight", "A hundred per size"],
    ("stress", "c"): ["test one hundred and three: just one and three", "The draft says true", "Brute force says false"],
    ("stress", "d"): ["Half is two", "the one was used twice", "All eight hundred tests pass"],
    ("stress", "e"): ["numbers outside counts combinations, amounts outside counts orders", "Combination Sum Four"],
    ("balloons", "a"): ["LeetCode three twelve: Burst Balloons", "its number times both neighbours"],
    ("balloons", "b"): ["Four balloons have twenty-four", "the best pays one hundred sixty-seven", "ten balloons take seconds", "thirteen take over two hours"],
    ("balloons", "c"): ["On three, one, five, that gives twenty-three, but the best is thirty-five"],
    ("balloons", "d"): ["Say the eight goes last in three, one, five, eight"],
    ("balloons", "e"): ["A: eight", "the walls, one and one"],
    ("interval", "d"): ["C: by length", "The whole row holds one hundred sixty-seven"],
    ("interval", "e"): ["about four and a half million steps", "Three hundred balloons"],
    ("outro", "c"): ["Seven matches", "Combination Sum Four at about seventeen fifty", "Profitable Schemes at about twenty-two hundred"],
}
for k_, phrases in SAYS.items():
    for ph in phrases:
        check(ph in beats[k_], f"narration {k_[0]}.{k_[1]} says {ph!r}")
check(NMAX == 200 and VMAX == 100 and HALF_MAX == 10_000 and CELLS == 2 * 10**6, "spoken: two hundred, a hundred, ten thousand, two million")
check(60 < BR[25]["sec"] < 120 and 24 < H35 < 48 and DIG200 == 61, "spoken: over a minute, more than a day, sixty-one digits")
check(HALF == 6 and (GA, GB) == (7, 5) and TOTAL == 12 and OK[5][6], "spoken: six, seven and five, twelve, yes")
check(FIRST["test"] == 103 and FIRST["nums"] == [1, 3] and FIRST["draft"] is True and FIRST["brute"] is False and TOTAL_T == 800 and [p["n"] for p in PER] == list(range(1, 9)) and sum([1, 3]) // 2 == 2, "spoken: test 103, one and three, true vs false, eight hundred, sizes 1 to 8, half is two")
check(len(ORD) == 24 and BEST[0] == 167 and 1 < BC[10]["sec"] < 60 and 2 < H13 < 3, "spoken: twenty-four, one hundred sixty-seven, seconds, over two hours")
check(SF == 23 and SB[0][0] == 35 and P_[0] * P_[4] * P_[5] == 8, "spoken: twenty-three, thirty-five, eight")
check(4.4e6 < TRIPLES < 4.6e6, "spoken: about four and a half million")
check(WANT_P[377][2] == 1750 and WANT_P[879][2] == 2200 and len(MATCHES) == 7, "outro: 'about seventeen fifty' (#377) ... 'about twenty-two hundred' (#879)")
# every T.word phrase in the scene files is verbatim in its beat
SC = "".join(p.read_text(encoding="utf-8") for p in sorted(HERE.glob("*.tsx")))
nword = 0
for sidn, chunk in re.findall(r"/\* @scene (\w+) \*/(.*?)/\* @end \*/", SC, re.S):
    for bid, phrase in re.findall(r'T\.word\("(\w+)",\s*"([^"]+)"', chunk):
        nword += 1
        check(phrase in beats.get((sidn, bid), ""), f"T.word {sidn}.{bid} {phrase!r} is verbatim in its say")
out["outro"] = {"tWordPhrases": nword, "tplFs": tpl_fs, "bank": BANKV}

# --------------------------------------------------------------------------------------------------
(HERE / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"open: half {HALF_MAX:,}, table {CELLS:,} steps | brute 25 numbers {BR[25]['sec']:.1f} s, 35 numbers {H35:.1f} h | 2^200: {DIG200} digits")
print(f"small: {NUMS} -> half {HALF}: {OK[5][6]} ({SOL}); greedy {GA} | {GB}")
print(f"reduce: lens {LENS['cell']} x={LENS['x']} up {LENS['upv']} take {LENS['takev']}; proof cells {n_cells:,}")
print(f"template: count 6 -> {CNT[5][6]}, coin change 1,3,4 -> 6 = {MC[-1][AMT]} coins, ones and zeroes -> 4")
print("stress:", FIRST, [p["bad"] for p in PER], "true per size", TRUE_PER)
print(f"balloons: best {BEST[1]} = {BEST[0]}; split on {SN} says {SF} vs {SB[0][0]}; 10 balloons {BC[10]['sec']:.1f} s, 13 {H13:.2f} h; 300!: {DIG300} digits")
print(f"interval: dp[0][5] = {DPB[0][5]}, cp4 {CP4R}; proof orders {n_orders:,}; triples {TRIPLES:,}")
print("T.word phrases checked:", nword)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
