#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E07 (BINARY SEARCH THE ANSWER) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep07\\compute_numbers.py

Recomputes every on-screen number and every checkpoint answer with assertions, runs every code listing the video
shows in a fresh CPython process (each must be valid Python that solves its problem), cross-checks the template with
the site's Template Sprint (site/data/templates.js), and writes numbers.json next to this file. scenes.tsx imports
numbers.json for its numbers, traces and code. Exit code 1 if anything disagrees.
"""
import bisect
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


def run_listing(code, tail):
    """run a code listing + a test tail in a fresh CPython process; return stdout"""
    p = subprocess.run([sys.executable, "-I", "-c", code + "\n" + tail], capture_output=True, text=True, timeout=120)
    if p.returncode != 0:
        print(p.stderr[-800:])
    return p.stdout.strip(), p.returncode


def load(code, name, extra=None):
    ns = dict(extra or {})
    exec(code, ns)
    return ns[name]


def first_true(lo, hi, ok):
    """the reference: smallest x in [lo, hi] with ok(x) True (ok flips once and ok(hi) is True)"""
    while lo < hi:
        mid = (lo + hi) // 2
        if ok(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo


def search_trace(lo, hi, ok, keep_mid=True):
    """the template, step by step: [(lo, hi, mid, ok(mid), new lo, new hi)]; keep_mid=False is the draft (hi = mid - 1)"""
    rows = []
    while lo < hi:
        mid = (lo + hi) // 2
        good = ok(mid)
        nlo, nhi = (lo, mid if keep_mid else mid - 1) if good else (mid + 1, hi)
        rows.append({"lo": lo, "hi": hi, "mid": mid, "ok": good, "lo2": nlo, "hi2": nhi})
        lo, hi = nlo, nhi
    return rows, lo


out = {}
RATE = 10**7  # simple Python steps per second (the site's Constraint Flick model)


def hours(piles, k):
    return sum((p + k - 1) // k for p in piles)


# --------------------------------------------------------------------------------------------------
# 01 · COLD OPEN — LC 875, step 1 (constraints) and step 2 (brute force)
# --------------------------------------------------------------------------------------------------
N_MAX = 10**4  # LC 875: 1 <= piles.length <= 10^4
P_MAX = 10**9  # 1 <= piles[i] <= 10^9 ; piles.length <= h <= 10^9
every = P_MAX * N_MAX
check(every == 10**13, "every speed: 10^9 speeds x 10^4 piles = 10^13 steps")
days = every / RATE / 86400
check(round(days) == 12, f"10^13 steps at 10^7/s = {days:.2f} days ~ 12 days")
checks = math.ceil(math.log2(P_MAX))
check(checks == 30, f"halving 10^9 speeds: about {checks} checks")
halving = checks * N_MAX
check(halving == 3 * 10**5, "30 checks x 10^4 piles = 3 x 10^5 steps")
check(halving / RATE < 0.05, f"3 x 10^5 steps: {halving / RATE:.3f} s")
check(2**checks >= P_MAX and 2**(checks - 1) < P_MAX, "30 halvings cover 10^9 speeds (2^29 < 10^9 <= 2^30)")

HOURS = """def hours(piles, k):      # p / k, rounded up
    return sum((p + k - 1) // k for p in piles)"""
BRUTE = """def brute(piles, h):      # try k = 1, 2, 3, ...
    k = 1
    while hours(piles, k) > h:
        k += 1
    return k"""
got, rc = run_listing(HOURS + "\n" + BRUTE, "print(brute([3, 6, 7, 11], 8), brute([30, 11, 23, 4, 20], 5), brute([30, 11, 23, 4, 20], 6))")
check(rc == 0 and got == "4 30 23", f"brute runs; LC 875 examples 4, 30, 23 ({got!r})")
brute = load(BRUTE, "brute", {"hours": hours})
BP = [30, 11, 23, 4, 20]  # LC 875 example 2
BH = 5
brute_rows = [{"k": k, "hours": hours(BP, k), "ok": hours(BP, k) <= BH} for k in range(1, brute(BP, BH) + 1)]
check(len(brute_rows) == 30 and [r["ok"] for r in brute_rows] == [False] * 29 + [True], "brute force on [30, 11, 23, 4, 20], 5 tries 30 speeds: 29 fail, 30 fits")
check(brute_rows[0]["hours"] == sum(BP) == 88, "speed 1 on the five piles: 88 hours")
out["open"] = {
    "nMax": N_MAX,
    "pMax": P_MAX,
    "every": every,
    "days": round(days),
    "rate": RATE,
    "checks": checks,
    "halving": halving,
    "halvingMs": round(halving / RATE * 1000),
    "pow30": 2**checks,
    "piles": [3, 6, 7, 11],
    "h": 8,
    "bruteCode": HOURS + "\n" + BRUTE,
    "bruteP": BP,
    "bruteH": BH,
    "bruteRows": brute_rows,
}

# --------------------------------------------------------------------------------------------------
# 02 · SMALL CASES — piles [3, 6, 7, 11], h = 8 (LC 875 example 1)
# --------------------------------------------------------------------------------------------------
P = [3, 6, 7, 11]
H = 8
KMAX = max(P)
line = [{"k": k, "hours": hours(P, k), "ok": hours(P, k) <= H, "per": [(p + k - 1) // k for p in P]} for k in range(1, KMAX + 1)]
check([r["hours"] for r in line] == [27, 15, 10, 8, 8, 6, 5, 5, 5, 5, 4], f"hours at speeds 1..11: {[r['hours'] for r in line]}")
check(["T" if r["ok"] else "F" for r in line] == list("FFFTTTTTTTT"), "the yes/no line: F F F T T T T T T T T")
check(first_true(1, KMAX, lambda k: hours(P, k) <= H) == 4 == brute(P, H), "the first True is 4 (= brute force)")
check(line[0]["per"] == P and line[0]["hours"] == 27, "speed 1: every banana is an hour, 3 + 6 + 7 + 11 = 27")
check(line[5]["per"] == [1, 1, 2, 2] and line[5]["hours"] == 6, "speed 6: 1 + 1 + 2 + 2 = 6 hours, fits")
check(line[3]["per"] == [1, 2, 2, 3] and line[3]["hours"] == 8, "speed 4: 1 + 2 + 2 + 3 = 8 hours, exactly fits")
# cp1: speed 6 works -> 7, 8, 9 ... all work; slower speeds are not guaranteed (speed 1: 27 hours)
check(all(r["ok"] for r in line[5:]) and [r["hours"] for r in line[6:]] == [5, 5, 5, 5, 4], "cp1: speeds 7..11 take 5 5 5 5 4 hours, all within 8")
check(not line[0]["ok"], "cp1 option D is false: speed 1 (slower) takes 27 hours")
check(sum(1 for r in line if r["ok"]) > 1, "cp1 option B is false: more than one speed works")
out["small"] = {"P": P, "h": H, "line": line, "answer": 4}

# --------------------------------------------------------------------------------------------------
# 03 · HALVE IT — the five piles again: 30 speeds, 4 checks
# --------------------------------------------------------------------------------------------------
rows, ans = search_trace(1, max(BP), lambda k: hours(BP, k) <= BH)
check([(r["mid"], hours(BP, r["mid"]), r["ok"]) for r in rows] == [(15, 8, False), (23, 6, False), (27, 6, False), (29, 6, False)], f"halving trace mids {[(r['mid'], hours(BP, r['mid'])) for r in rows]}")
check(ans == 30 == brute(BP, BH) and len(rows) == 4, "lo = hi = 30 after 4 checks (brute force: 30 tries)")
check(hours(BP, max(BP)) == len(BP) <= BH, "at the biggest pile's speed every pile takes one hour: 5 hours <= h (h >= number of piles, always)")
# in general: hi = max(piles) always works because h >= len(piles)
rng = random.Random(4)
for _ in range(500):
    n = rng.randint(1, 8)
    ps = [rng.randint(1, 50) for _ in range(n)]
    hh = rng.randint(n, sum(ps))
    check(hours(ps, max(ps)) == n <= hh, "max(piles) is always fast enough")
out["reduce"] = {"P": BP, "h": BH, "rows": [dict(r, hours=hours(BP, r["mid"])) for r in rows], "answer": ans, "checks": len(rows), "hoursAtMax": hours(BP, max(BP))}

# --------------------------------------------------------------------------------------------------
# 04 · PROVE IT / BREAK IT
# --------------------------------------------------------------------------------------------------
# ceil(p / k) never grows when k grows -> the total never grows -> the line flips once (exhaustive, small range)
check(all((p + k) // (k + 1) <= (p + k - 1) // k for p in range(1, 121) for k in range(1, 121)), "ceil(p / (k + 1)) <= ceil(p / k) for p, k <= 120")
stair = [(11 + k - 1) // k for k in range(1, 12)]
check(stair == [11, 6, 4, 3, 3, 2, 2, 2, 2, 2, 1], f"one pile of 11 at speeds 1..11: {stair}")
check(all(stair[i] >= stair[i + 1] for i in range(len(stair) - 1)), "the staircase never goes up")
rng = random.Random(8)
for _ in range(400):
    ps = [rng.randint(1, 40) for _ in range(rng.randint(1, 6))]
    hh = rng.randint(len(ps), sum(ps))
    oks = [hours(ps, k) <= hh for k in range(1, max(ps) + 1)]
    flips = sum(1 for i in range(len(oks) - 1) if oks[i] != oks[i + 1])
    check(flips <= 1 and oks[-1], "Koko's line flips at most once (F..F T..T), and the last speed is True")
# break it: a line that flips back
BAD = [False, True, False, False, True, True]  # speeds 1..6
brows, bans = search_trace(1, 6, lambda x: BAD[x - 1])
check([r["mid"] for r in brows] == [3, 5, 4] and [r["ok"] for r in brows] == [False, True, False], "break it: binary search checks 3 (no), 5 (yes), 4 (no)")
check(bans == 5 and BAD.index(True) + 1 == 2, "it returns 5, but the first yes is 2")
# cp2: LC 1011 -- which yes/no question about capacity c flips once?
W = list(range(1, 11))
D = 5


def ship_days(w, c):
    """days the greedy needs at capacity c (c >= max(w)): load in order, start a new day when the next one doesn't fit"""
    need, load = 1, 0
    for x in w:
        if load + x > c:
            need, load = need + 1, 0
        load += x
    return need


def ships(w, c, d):
    return max(w) <= c and ship_days(w, c) <= d


def is_prime(x):
    return x > 1 and all(x % q for q in range(2, int(x**0.5) + 1))


CS = list(range(10, 21))
strips = {
    "ships": [ships(W, c, D) for c in CS],
    "prime": [is_prime(c) for c in CS],
    "even": [ship_days(W, c) % 2 == 0 for c in CS],
    "square": [math.isqrt(c) ** 2 == c for c in CS],
}


def nflips(a):
    return sum(1 for i in range(len(a) - 1) if a[i] != a[i + 1])


check(strips["ships"] == [False] * 5 + [True] * 6, f"cp2 A: ships within 5 days at c = 10..20: {strips['ships']}")
check(all(ships(W, c, D) <= ships(W, c + 1, D) for c in range(1, 56)), "cp2 A is monotone over every capacity 1..55")
check(nflips(strips["prime"]) > 1 and nflips(strips["even"]) > 1 and nflips(strips["square"]) > 1, f"cp2 B, C, D flip back and forth on 10..20 ({nflips(strips['prime'])}, {nflips(strips['even'])}, {nflips(strips['square'])} flips)")
check(first_true(max(W), sum(W), lambda c: ship_days(W, c) <= D) == 15, "LC 1011 example: weights 1..10, 5 days -> 15")
out["prove"] = {
    "stair": stair,
    "stairP": 11,
    "totals": [r["hours"] for r in line],
    "bad": BAD,
    "badRows": brows,
    "badAnswer": bans,
    "badFirst": BAD.index(True) + 1,
    "W": W,
    "D": D,
    "cs": CS,
    "strips": strips,
    "days": [ship_days(W, c) for c in CS],
}

# --------------------------------------------------------------------------------------------------
# 05 · VARIANTS — each one-liner is the yes/no question of a working binary search (checked vs brute force)
# --------------------------------------------------------------------------------------------------
# 410 split array largest sum: can every part stay <= X using at most k parts?
def parts_needed(nums, x):
    need, cur = 1, 0
    for v in nums:
        if cur + v > x:
            need, cur = need + 1, 0
        cur += v
    return need


def lc410(nums, k):
    return first_true(max(nums), sum(nums), lambda x: parts_needed(nums, x) <= k)


def lc410_brute(nums, k):
    best = None
    n = len(nums)
    import itertools

    for cuts in itertools.combinations(range(1, n), k - 1):
        b = [0, *cuts, n]
        worst = max(sum(nums[b[i]:b[i + 1]]) for i in range(k))
        best = worst if best is None else min(best, worst)
    return best


check(lc410([7, 2, 5, 10, 8], 2) == 18 and lc410([1, 2, 3, 4, 5], 2) == 9, "410 LC examples: 18, 9")
rng = random.Random(10)
for _ in range(300):
    nums = [rng.randint(0, 9) for _ in range(rng.randint(1, 7))]
    k = rng.randint(1, len(nums))
    if max(nums) == 0:
        continue
    check(lc410(nums, k) == lc410_brute(nums, k), f"410 binary search == brute on {nums}, k={k}")
X410 = list(range(14, 23))
s410 = [parts_needed([7, 2, 5, 10, 8], x) <= 2 for x in X410]
check(s410 == [False] * 4 + [True] * 5, f"410 card strip X = 14..22: {s410}")

# 153 / 33: rotated sorted array, 'a[i] <= a[-1]?' is F..F T..T and its first True is the minimum
ROT = [4, 5, 6, 7, 0, 1, 2]
s153 = [x <= ROT[-1] for x in ROT]
check(s153 == [False] * 4 + [True] * 3, "153 card: [4,5,6,7,0,1,2], a[i] <= a[-1]: F F F F T T T")
for n in range(1, 9):
    base = list(range(n))
    for r in range(n):
        a = base[r:] + base[:r]
        flags = [x <= a[-1] for x in a]
        i = first_true(0, n - 1, lambda j: a[j] <= a[-1])
        check(nflips(flags) <= 1 and a[i] == min(a), f"153: every rotation of a sorted list flips once at its minimum ({a})")


def lc33(a, t):
    i = first_true(0, len(a) - 1, lambda j: a[j] <= a[-1])  # the minimum: where the rotation starts
    lo, hi = (i, len(a) - 1) if t <= a[-1] else (0, i - 1)  # the sorted half that can hold t
    if lo > hi:
        return -1
    j = first_true(lo, hi + 1, lambda m: m > hi or a[m] >= t)
    return j if j <= hi and a[j] == t else -1


check(lc33(ROT, 0) == 4 and lc33(ROT, 3) == -1 and lc33([1], 0) == -1, "33 LC examples: 4, -1, -1")
for n in range(1, 8):
    base = [2 * x for x in range(n)]
    for r in range(n):
        a = base[r:] + base[:r]
        for t in range(-1, 2 * n + 1):
            check(lc33(a, t) == (a.index(t) if t in a else -1), "33: pivot + search == index()")

# 74: a sorted matrix is one sorted list (index i -> row i // cols, col i % cols)
MAT = [[1, 3, 5, 7], [10, 11, 16, 20], [23, 30, 34, 60]]
flat = [v for row in MAT for v in row]


def lc74(m, t):
    rows_, cols = len(m), len(m[0])
    i = first_true(0, rows_ * cols, lambda j: j == rows_ * cols or m[j // cols][j % cols] >= t)
    return i < rows_ * cols and m[i // 4 if cols == 4 else i // cols][i % cols] == t


check(flat == sorted(flat), "74: the matrix read row by row is sorted")
check(lc74(MAT, 3) is True and lc74(MAT, 13) is False, "74 LC examples: 3 -> true, 13 -> false")
s74 = [v >= 3 for v in flat]
check(s74 == [False] + [True] * 11 and divmod(s74.index(True), 4) == (0, 1), "74 card: first value >= 3 at flat index 1 = row 0, col 1")
rng = random.Random(74)
for _ in range(300):
    r_, c_ = rng.randint(1, 4), rng.randint(1, 4)
    vals = sorted(rng.sample(range(60), r_ * c_))
    m = [vals[i * c_:(i + 1) * c_] for i in range(r_)]
    t = rng.randint(-1, 61)
    check(lc74(m, t) == (t in vals), "74: flat binary search == membership")

# 981: time-based key-value store -- the last timestamp <= t (timestamps are set in increasing order)
TIMES = [1, 4]
VALS = ["bar", "bar2"]


def get981(times, vals, t):
    i = bisect.bisect_right(times, t)  # first index with time > t
    return vals[i - 1] if i else ""


check([get981(TIMES, VALS, t) for t in (1, 3, 4, 5)] == ["bar", "bar", "bar2", "bar2"], "981 LC example: get foo at 1, 3, 4, 5 -> bar bar bar2 bar2")
s981 = [x > 3 for x in TIMES]
check(s981 == [False, True], "981 card: 'time > 3?' over [1, 4] -> F T, so the answer is the value before it")
rng = random.Random(981)
for _ in range(300):
    ts = sorted(rng.sample(range(1, 40), rng.randint(1, 8)))
    vs = [f"v{x}" for x in ts]
    t = rng.randint(0, 41)
    want = next((vs[i] for i in range(len(ts) - 1, -1, -1) if ts[i] <= t), "")
    check(get981(ts, vs, t) == want, "981: bisect == the last timestamp <= t")
out["variants"] = {
    "w1011": W,
    "d1011": D,
    "cs1011": CS,
    "s1011": strips["ships"],
    "nums410": [7, 2, 5, 10, 8],
    "k410": 2,
    "x410": X410,
    "s410": s410,
    "a410": lc410([7, 2, 5, 10, 8], 2),
    "rot": ROT,
    "s153": s153,
    "min153": min(ROT),
    "mat": MAT,
    "s74": s74,
    "times": TIMES,
    "vals": VALS,
    "s981": s981,
    "q981": 3,
    "a981": get981(TIMES, VALS, 3),
}

# --------------------------------------------------------------------------------------------------
# 06 · TEMPLATE — step 6 (bounds first: cp3), the code, the LC 1011 run
# --------------------------------------------------------------------------------------------------
TEMPLATE = """def min_speed(piles, h):
    def ok(k):                # done in h hours?
        return hours(piles, k) <= h
    lo, hi = 1, max(piles)    # smallest, largest
    while lo < hi:
        mid = (lo + hi) // 2
        if ok(mid):
            hi = mid          # works: keep mid
        else:
            lo = mid + 1      # fails: drop mid
    return lo"""
TEST_TEMPLATE = """
import random
rng = random.Random(2)
bad = 0
for _ in range(3000):
    n = rng.randint(1, 8)
    piles = [rng.randint(1, 60) for _ in range(n)]
    h = rng.randint(n, sum(piles) + 3)
    bad += min_speed(piles, h) != brute(piles, h)
print(bad, min_speed([3, 6, 7, 11], 8), min_speed([30, 11, 23, 4, 20], 5), min_speed([30, 11, 23, 4, 20], 6), min_speed([10**9], 1), min_speed([10**9] * 3, 10**9), min_speed([10**9] * 3, 3 * 10**9))
"""
got, rc = run_listing(HOURS + "\n" + BRUTE + "\n" + TEMPLATE, TEST_TEMPLATE)
check(rc == 0 and got == "0 4 30 23 1000000000 4 1", f"template listing == brute on 3000 random inputs; LC examples 4 30 23; big piles ({got!r})")
# cp3: bounds for LC 1011
check(max(W) == 10 and sum(W) == 55, "cp3: max(weights) = 10, sum(weights) = 55")
check(not any(max(W) <= c for c in range(1, 10)), "cp3: no capacity below 10 can carry the 10-package")
check(ship_days(W, 55) == 1, "cp3: capacity 55 ships everything in one day")
check(first_true(10, 55, lambda c: ship_days(W, c) <= D) == 15, "the search over 10..55 lands on 15")
ship_rows, ship_ans = search_trace(10, 55, lambda c: ship_days(W, c) <= D)
check([(r["lo"], r["hi"], r["mid"], r["ok"]) for r in ship_rows] == [(10, 55, 32, True), (10, 32, 21, True), (10, 21, 15, True), (10, 15, 12, False), (13, 15, 14, False)] and ship_ans == 15, f"LC 1011 run: {[(r['lo'], r['hi'], r['mid'], r['ok']) for r in ship_rows]} -> {ship_ans}")
# the same template, shipping: the two lines that change
_tl = TEMPLATE.split("\n")
_tl[0] = "def min_capacity(weights, D):"
_tl[1] = "    def ok(c):                # ships in D days?"
_tl[2] = "        return days(weights, c) <= D"
_tl[3] = "    lo, hi = max(weights), sum(weights)"
SHIP = "\n".join(_tl)
DAYS = """def days(weights, c):
    need, load = 1, 0
    for w in weights:
        if load + w > c:
            need, load = need + 1, 0
        load += w
    return need"""
got, rc = run_listing(DAYS + "\n" + SHIP, "print(min_capacity(list(range(1, 11)), 5), min_capacity([3, 2, 2, 4, 1, 4], 3), min_capacity([1, 2, 3, 1, 1], 4))")
check(rc == 0 and got == "15 6 3", f"the shipping version (same template, two lines changed): LC 1011 examples 15 6 3 ({got!r})")
check(SHIP.count("\n") == TEMPLATE.count("\n"), "shipping listing has the same shape")
# the listing's line numbers the scene highlights
tl = TEMPLATE.split("\n")
LN = {
    "ok": [2, 3],
    "bounds": [4],
    "loop": [5],
    "mid": [6],
    "keep": [7, 8],
    "drop": [9, 10],
    "ret": [11],
}
check(tl[3].strip().startswith("lo, hi = 1, max(piles)") and tl[4].strip() == "while lo < hi:" and tl[5].strip() == "mid = (lo + hi) // 2", "template line numbers 4, 5, 6")
check(tl[7].strip().startswith("hi = mid ") and tl[9].strip().startswith("lo = mid + 1") and tl[10].strip() == "return lo", "template line numbers 8, 10, 11")
out["template"] = {
    "code": TEMPLATE,
    "lines": LN,
    "W": W,
    "D": D,
    "lo": max(W),
    "hi": sum(W),
    "shipRows": ship_rows,
    "shipAnswer": ship_ans,
    "shipBounds": "lo, hi = max(weights), sum(weights)",
    "shipOk": "return days(weights, c) <= D",
}

# --------------------------------------------------------------------------------------------------
# 07 · STRESS TEST — brute force vs a draft with hi = mid - 1; sizes 1..6 piles, values 1..9, h in [n, sum], seed 1
# --------------------------------------------------------------------------------------------------
KEEP_LINE = "            hi = mid          # works: keep mid"
DRAFT_LINE = "            hi = mid - 1"
check(KEEP_LINE in TEMPLATE, "the fix line is exactly the template's line")
DRAFT = TEMPLATE.replace(KEEP_LINE, DRAFT_LINE)
check(DRAFT.count("\n") == TEMPLATE.count("\n") and DRAFT != TEMPLATE, "the draft differs from the template in one line")
HARNESS = """import random
def gen(rng, n):        # n piles of 1-9
    piles = [rng.randint(1, 9) for _ in range(n)]
    return piles, rng.randint(n, sum(piles))
def stress(fast):
    rng, test = random.Random(1), 0
    for n in range(1, 7):   # small sizes first
        for _ in range(100):
            test += 1
            piles, h = gen(rng, n)
            if fast(piles, h) != brute(piles, h):
                return test, piles, h
    return f'all {test} tests pass'"""
got, rc = run_listing(HOURS + "\n" + BRUTE + "\n" + DRAFT.replace("def min_speed", "def draft") + "\n" + TEMPLATE + "\n" + HARNESS, "print(stress(draft))\nprint(stress(min_speed))")
check(rc == 0 and got.split("\n") == ["(8, [7], 4)", "all 600 tests pass"], f"harness: the draft first fails at test 8, piles [7], h = 4; the fix passes all 600 ({got!r})")
draft = load(DRAFT.replace("def min_speed", "def draft"), "draft", {"hours": hours})
fixed = load(TEMPLATE, "min_speed", {"hours": hours})
rngs = random.Random(1)
test, first, per_size = 0, None, []
for size in range(1, 7):
    ok_n = 0
    for _ in range(100):
        test += 1
        piles = [rngs.randint(1, 9) for _ in range(size)]
        hh = rngs.randint(size, sum(piles))
        d_, b_ = draft(piles, hh), brute(piles, hh)
        if first is None and d_ != b_:
            first = {"test": test, "n": size, "piles": piles, "h": hh, "draft": d_, "brute": b_}
        ok_n += d_ == b_
        check(fixed(piles, hh) == b_, "the fixed template passes every stress test")
    per_size.append({"n": size, "pass": ok_n})
check(first == {"test": 8, "n": 1, "piles": [7], "h": 4, "draft": 1, "brute": 2}, f"first mismatch: test 8, size 1, piles [7], h = 4, draft 1, brute 2 ({first})")
check(test == 600, "6 sizes x 100 tests = 600")
check(hours([7], 1) == 7 > 4, "the draft's answer 1 doesn't even work: 7 hours > 4")
# the trace, both ways
TP, TH = [7], 4
tline = [{"k": k, "hours": hours(TP, k), "ok": hours(TP, k) <= TH} for k in range(1, 8)]
check([r["hours"] for r in tline] == [7, 4, 3, 2, 2, 2, 1], "piles [7], h = 4: hours 7 4 3 2 2 2 1")
d_rows, d_ans = search_trace(1, 7, lambda k: hours(TP, k) <= TH, keep_mid=False)
f_rows, f_ans = search_trace(1, 7, lambda k: hours(TP, k) <= TH, keep_mid=True)
check([(r["mid"], r["ok"], r["hi2"]) for r in d_rows] == [(4, True, 3), (2, True, 1)] and d_ans == 1, "draft trace: mid 4 works -> hi 3; mid 2 works -> hi 1; returns 1")
check(all(r["lo2"] == 1 for r in d_rows), "cp4 option A is false: lo never moved (stayed 1)")
check([(r["mid"], r["ok"]) for r in f_rows] == [(4, True), (2, True), (1, False)] and f_ans == 2, "fixed trace: mid 4 -> hi 4, mid 2 -> hi 2, mid 1 fails -> lo 2; returns 2")
# cp4 distractors: rounding mid up doesn't fix it; the brute force starts at 1 (the slowest speed) and is right
up = DRAFT.replace("mid = (lo + hi) // 2", "mid = (lo + hi + 1) // 2")
check(load(up, "min_speed", {"hours": hours})([7], 4) == 1, "cp4 option D is false: rounding mid up still returns 1")
check(brute([7], 4) == 2 and hours([7], 2) == 4 and hours([7], 1) == 7, "cp4 option C is false: brute starts at speed 1, the slowest, and says 2")
# the other correct template (lo <= hi with hi = mid - 1) -- mixing halves of the two is the bug
OTHER = DRAFT.replace("while lo < hi:", "while lo <= hi:")
other = load(OTHER, "min_speed", {"hours": hours})
rngs = random.Random(1)
ok_other = 0
for size in range(1, 7):
    for _ in range(100):
        piles = [rngs.randint(1, 9) for _ in range(size)]
        hh = rngs.randint(size, sum(piles))
        ok_other += other(piles, hh) == brute(piles, hh)
check(ok_other == 600, "while lo <= hi + hi = mid - 1 is the other correct template (passes all 600)")
# the two loop bodies on the stress scene's cards ("never mix the two"): each is a correct first-True search on its own
CARD_A = """while lo < hi:
    mid = (lo + hi) // 2
    if ok(mid): hi = mid
    else: lo = mid + 1
return lo"""
CARD_B = """while lo <= hi:
    mid = (lo + hi) // 2
    if ok(mid): hi = mid - 1
    else: lo = mid + 1
return lo"""


def as_def(body):
    return "def search(lo, hi, ok):\n" + "\n".join("    " + l for l in body.split("\n"))


for card in (CARD_A, CARD_B):
    fn = load(as_def(card), "search")
    rng = random.Random(5)
    for _ in range(500):
        lo_, hi_ = sorted(rng.sample(range(-20, 40), 2))
        cut_ = rng.randint(lo_, hi_)  # first True; ok(hi) is True
        check(fn(lo_, hi_, lambda x: x >= cut_) == cut_, "template card finds the first True")
mixed = load(as_def(CARD_A.replace("hi = mid", "hi = mid - 1")), "search")
check(mixed(1, 7, lambda k: hours([7], k) <= 4) == 1, "mixing the two (lo < hi with hi = mid - 1) is the draft's bug: 1 on piles [7], h = 4")
out_cards = {"a": CARD_A, "b": CARD_B}
# the smallest failing input really is size 1 (sizes start at 1)
check(first["n"] == 1, "the first failure is already the smallest size")
out["stress"] = {
    "draft": DRAFT,
    "draftLine": DRAFT_LINE,
    "fixLine": KEEP_LINE,
    "fixLineNo": DRAFT.split("\n").index(DRAFT_LINE) + 1,
    "harness": HARNESS,
    "perSize": per_size,
    "first": first,
    "total": test,
    "tline": tline,
    "draftRows": d_rows,
    "draftAnswer": d_ans,
    "fixedRows": f_rows,
    "fixedAnswer": f_ans,
    "cards": out_cards,
}

# the site: Template Sprint has both templates (bs-answer = this one; bs-first-true = the lo <= hi twin)
NODE = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify(OPT_DATA.templates))"
try:
    TPL = json.loads(subprocess.check_output(["node", "-e", NODE, str(ROOT / "site" / "data" / "templates.js")], text=True, encoding="utf-8"))
    by = {t["id"]: t for t in TPL}
    check("bs-answer" in by and "bs-first-true" in by, "site Template Sprint has bs-answer and bs-first-true")
    if "bs-answer" in by:
        ref = [l.strip() for l in by["bs-answer"]["ref"]]
        check("while lo < hi:" in ref and "hi = mid" in ref and "lo = mid + 1" in ref and "return lo" in ref, "bs-answer is this template: lo < hi, hi = mid, lo = mid + 1")
        check("lo, hi = max(weights), sum(weights)" in ref, "bs-answer uses the LC 1011 bounds max(weights), sum(weights)")
    if "bs-first-true" in by:
        ref = [l.strip() for l in by["bs-first-true"]["ref"]]
        check("while lo <= hi:" in ref and "hi = mid - 1" in ref, "bs-first-true is the other template: lo <= hi with hi = mid - 1")
    out["stress"]["sprint"] = [by[i]["name"] for i in ("bs-answer", "bs-first-true") if i in by]
except FileNotFoundError:
    check(False, "node is needed to read site/data/templates.js")

# --------------------------------------------------------------------------------------------------
# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30
# --------------------------------------------------------------------------------------------------
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


for name, code, fs, w in (("brute", HOURS + "\n" + BRUTE, 26, 900), ("template", TEMPLATE, 26, 900), ("draft", DRAFT, 24, 850), ("harness", HARNESS, 22, 790)):
    ok_, longest = fits(code, fs, w)
    check(ok_, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")

# --------------------------------------------------------------------------------------------------
# 08 · OUTRO — the pattern card template must run; checkpoints, matches and problems.ts agree
# --------------------------------------------------------------------------------------------------
script = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
tpl = script["patternCard"]["template"]
lines = tpl.split("\n")
check(len(lines) <= 12, f"pattern card template has {len(lines)} lines (<= 12 fit the card)")
check(max(map(len, lines)) <= 55, f"pattern card template longest line {max(map(len, lines))} chars (font >= 24 px)")
for piles_, h_ in (([3, 6, 7, 11], 8), ([30, 11, 23, 4, 20], 5), ([30, 11, 23, 4, 20], 6), ([7], 4), ([1, 1, 1], 3)):
    env = {"piles": piles_, "h": h_}
    exec(tpl, env)
    check(env["speed"] == brute(piles_, h_), f"pattern card template finds {brute(piles_, h_)} on {piles_}, h = {h_}")
check(script["matches"] == [704, 74, 153, 981, 33, 875, 1011, 410], "matches as specified")
cps = script["checkpoints"]
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3", "cp4")) == "CADB", "answer letters C, A, D, B")
check(cps["cp1"]["options"][cps["cp1"]["answer"]] == "They all work too", "cp1 answer: they all work too")
check(cps["cp2"]["options"][cps["cp2"]["answer"]].startswith("All packages ship within D days"), "cp2 answer: ships within D days")
check(cps["cp3"]["options"][cps["cp3"]["answer"]] == f"{max(W)} to {sum(W)}", "cp3 answer: 10 to 55")
check(cps["cp4"]["options"][cps["cp4"]["answer"]].startswith("hi = mid - 1 threw away mid"), "cp4 answer: hi = mid - 1 threw away mid")
# the code on the cp4 card is the draft's search loop (written compactly): it behaves exactly like the draft
card4 = load(as_def(cps["cp4"]["code"]), "search")
check(card4(1, 7, lambda k: hours([7], k) <= 4) == 1, "cp4 card code returns 1 on piles [7], h = 4, like the draft")
rng = random.Random(1)
for size in range(1, 7):
    for _ in range(100):
        piles = [rng.randint(1, 9) for _ in range(size)]
        hh = rng.randint(size, sum(piles))
        check(card4(1, max(piles), lambda k: hours(piles, k) <= hh) == draft(piles, hh), "cp4 card code == the draft on every stress input")
check("lo = 1, hi = 7" in cps["cp4"]["prompt"] and max([7]) == 7, "cp4 prompt states the draft's bounds lo = 1, hi = max(piles) = 7")
# problems.ts carries the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT = {
    704: ("Binary Search", "Easy", 1150),
    74: ("Search a 2D Matrix", "Medium", 1400),
    153: ("Find Minimum in Rotated Sorted Array", "Medium", 1500),
    981: ("Time Based Key-Value Store", "Medium", 1600),
    33: ("Search in Rotated Sorted Array", "Medium", 1650),
    875: ("Koko Eating Bananas", "Medium", 1750),
    1011: ("Capacity To Ship Packages Within D Days", "Medium", 1750),
    410: ("Split Array Largest Sum", "Hard", 1950),
}
for pid, (title, diff, rating) in WANT.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
# every key phrase is verbatim (build_audio enforces it too) and every T.word phrase exists
SC = (HERE / "scenes.tsx").read_text(encoding="utf-8") if (HERE / "scenes.tsx").exists() else ""
beats = {}
for sc in script["scenes"]:
    for b in sc["beats"]:
        beats[(sc["id"], b["id"])] = b.get("say", "")
# scenes.tsx: each scene component's T.word("beat", "phrase") must find its phrase in that scene's beat
for comp, sid in re.findall(r"//\s*scene:(\w+)\s*=\s*(\w+)", SC):
    pass
for sid, chunk in re.findall(r"/\* @scene (\w+) \*/(.*?)/\* @end \*/", SC, re.S):
    for bid, phrase in re.findall(r'T\.word\("(\w+)",\s*"([^"]+)"', chunk):
        check(phrase in beats.get((sid, bid), ""), f"T.word {sid}.{bid} {phrase!r} is verbatim in its say")

# --------------------------------------------------------------------------------------------------
(HERE / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print("open:", {k: v for k, v in out["open"].items() if k not in ("bruteCode", "bruteRows")})
print("small:", [(r["k"], r["hours"], r["ok"]) for r in line])
print("reduce:", [(r["mid"], r["hours"], r["ok"]) for r in out["reduce"]["rows"]], "->", ans)
print("break:", [(r["mid"], r["ok"]) for r in brows], "->", bans, "first yes", BAD.index(True) + 1)
print("strips:", {k: "".join("T" if x else "F" for x in v) for k, v in strips.items()}, "days", out["prove"]["days"])
print("ship run:", [(r["lo"], r["hi"], r["mid"], r["ok"]) for r in ship_rows], "->", ship_ans)
print("stress:", first, per_size)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
