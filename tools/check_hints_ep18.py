#!/usr/bin/env python3
"""Check the hint-3 near-solutions of the interval and sweep problems added with S02 · E18 (site/data/problems.js).

    .venv\\Scripts\\python.exe -I tools\\check_hints_ep18.py            # check
    .venv\\Scripts\\python.exe -I tools\\check_hints_ep18.py --print    # print each transcription, flattened

For each problem (57, 986, 1288, 2406, 1094, 2251, 1851):
  1. the hint-3 text is read from site/data/problems.js (via node) and compared with a Python transcription of it
     (the transcription's lines, flattened with "; " -- " " after a line ending in ":" -- must reproduce the hint exactly);
  2. the transcription runs on the LeetCode examples (expected outputs from the problem pages; the independent
     oracles must agree with them too) and on >= 1,000 random small inputs against oracles that never sort or sweep:
       57    a boolean number line on doubled coordinates (point 2x is x, 2x + 1 the gap after it), read off in runs;
       986   the same number line for each list, ANDed point by point;
       1288  every pair of intervals compared;
       2406  every assignment of the intervals to k groups, k = 1, 2, ... (and, separately, every point's cover);
       1094  the load at every kilometre, trip by trip;
       2251  every person checks every flower;
       1851  every query checks every interval.
     Touching ends are tested on purpose, in the convention each problem uses: 57 / 986 / 2406 / 2251 / 1851 have
     inclusive ends (a shared end point overlaps), 1094's drop-off comes before a pick-up at the same kilometre, 1288's
     intervals are half-open and covering allows equal ends.
Exit code 1 on any failure; prints ALL OK otherwise.
"""
import itertools
import json
import random
import subprocess
import sys
from bisect import bisect_left, bisect_right
from heapq import heappop, heappush
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ROOT = Path(__file__).resolve().parents[1]
FAILS = []
PRINT = "--print" in sys.argv


def check(cond, what):
    if not cond:
        FAILS.append(what)
        print("  FAIL:", what)
    return cond


def flatten(body):
    """the transcription's statements, joined the way the hints write them: ';' between, ' ' after a ':' header"""
    lines = [l.strip() for l in body.strip("\n").split("\n") if l.strip()]
    out = lines[0]
    for prev, cur in zip(lines, lines[1:]):
        out += (" " if prev.endswith(":") else "; ") + cur
    return out


NODE = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify(OPT_DATA.problems))"
BANK = {p["id"]: p for p in json.loads(subprocess.check_output(["node", "-e", NODE, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))}
IDS = (57, 986, 1288, 2406, 1094, 2251, 1851)
H3 = {pid: BANK[pid]["hints"][2] for pid in IDS if pid in BANK}
if not PRINT:
    check(len(H3) == len(IDS), "all 7 interval / sweep problems are in the bank")
    for pid in H3:
        p = BANK[pid]
        check(p["topic"] == "greedy" and p.get("episode") == "ep18" and len(p["hints"]) == 3 and p["pattern"].startswith("Intervals") and p["slug"] and p["hook"] and p["insight"],
              f"#{pid}: greedy / ep18 / 3 hints / an Intervals… pattern / slug, hook, insight")


def tied(pid, text):
    """the hint must be exactly this text (the flattened transcription)"""
    if PRINT:
        print(f"{pid}: {text}")
        return
    check(H3.get(pid) == text, f"#{pid} hint 3 == its transcription\n      hint: {H3.get(pid)!r}\n      tran: {text!r}")


def body_fn(name, args, body, extra=None):
    """a function from a transcribed body"""
    ns = dict(extra or {})
    exec(f"def {name}({args}):\n" + "\n".join("    " + l for l in body.strip("\n").split("\n")), ns)
    return ns[name]


EX = 0


def example(cond, what):
    global EX
    EX += 1
    check(cond, what)


def cp(iv):
    return [list(x) for x in iv]


# ================================================================================================================
# the oracles (no sorting of intervals, no sweep anywhere)
# ================================================================================================================
def line(iv, lo, hi):
    """booleans for the doubled coordinates lo..hi covered by the closed intervals"""
    marked = [False] * (hi - lo + 1)
    for s, e in iv:
        for p in range(2 * s, 2 * e + 1):
            marked[p - lo] = True
    return marked


def runs(marked, lo):
    res, start = [], None
    for k, m in enumerate(marked + [False]):
        if m and start is None:
            start = k
        if not m and start is not None:
            res.append([(start + lo) // 2, (k - 1 + lo) // 2])
            start = None
    return res


def oracle57(intervals, new):
    every = intervals + [new]
    lo, hi = min(2 * s for s, _ in every), max(2 * e for _, e in every)
    return runs(line(every, lo, hi), lo)


def oracle986(a, b):
    if not a or not b:
        return []
    lo, hi = min(2 * s for s, _ in a + b), max(2 * e for _, e in a + b)
    return runs([x and y for x, y in zip(line(a, lo, hi), line(b, lo, hi))], lo)


def oracle1288(intervals):
    return sum(1 for k, (a, b) in enumerate(intervals) if not any(j != k and c <= a and b <= d for j, (c, d) in enumerate(intervals)))


def shares(p, q):
    return p[0] <= q[1] and q[0] <= p[1]


def oracle2406(iv):
    """the fewest groups: k = 1, 2, ... with every assignment of the intervals to k groups"""
    n = len(iv)
    for k in range(1, n + 1):
        for assign in itertools.product(range(k), repeat=n):
            if all(not (assign[a] == assign[b] and shares(iv[a], iv[b])) for a in range(n) for b in range(a + 1, n)):
                return k
    return 0


def deepest2406(iv):
    return max(sum(1 for l, r in iv if l <= x <= r) for x in range(min(l for l, _ in iv), max(r for _, r in iv) + 1))


def oracle1094(trips, capacity):
    for km in range(0, 1001):
        if sum(p for p, a, b in trips if a <= km < b) > capacity:
            return False
    return True


def oracle2251(flowers, people):
    return [sum(1 for s, e in flowers if s <= t <= e) for t in people]


def oracle1851(intervals, queries):
    return [min((r - l + 1 for l, r in intervals if l <= q <= r), default=-1) for q in queries]


# ================================================================================================================
# the transcriptions of hint 3
# ================================================================================================================
B57 = """
s, e = newInterval
before = [iv for iv in intervals if iv[1] < s]
after = [iv for iv in intervals if iv[0] > e]
middle = [iv for iv in intervals if iv[1] >= s and iv[0] <= e]
if middle:
    s, e = min(s, middle[0][0]), max(e, middle[-1][1])
return before + [[s, e]] + after
"""
tied(57, flatten(B57) + ".")
insert = body_fn("insert", "intervals, newInterval", B57)

B986 = """
A, B = firstList, secondList
i = j = 0
out = []
while i < len(A) and j < len(B):
    lo = max(A[i][0], B[j][0])
    hi = min(A[i][1], B[j][1])
    if lo <= hi:
        out.append([lo, hi])
    if A[i][1] < B[j][1]:
        i += 1
    else:
        j += 1
return out
"""
tied(986, flatten(B986) + ".")
intersect = body_fn("intersect", "firstList, secondList", B986)

B1288 = """
intervals.sort(key=lambda iv: (iv[0], -iv[1]))
kept = 0
far = -1
for l, r in intervals:
    if r > far:
        kept += 1
        far = r
return kept
"""
tied(1288, flatten(B1288) + ".")
remove_covered = body_fn("remove_covered", "intervals", B1288)

B2406 = """
events = []
for l, r in intervals:
    events.append((l, 1))
    events.append((r + 1, -1))
events.sort()
count = peak = 0
for x, d in events:
    count += d
    peak = max(peak, count)
return peak
"""
tied(2406, flatten(B2406) + ".")
min_groups = body_fn("min_groups", "intervals", B2406)

B1094 = """
diff = [0] * 1001
for p, a, b in trips:
    diff[a] += p
    diff[b] -= p
load = 0
for x in range(1001):
    load += diff[x]
    if load > capacity:
        return False
return True
"""
tied(1094, flatten(B1094) + ".")
car_pooling = body_fn("car_pooling", "trips, capacity", B1094)

B2251 = """
starts = sorted(s for s, e in flowers)
ends = sorted(e for s, e in flowers)
return [bisect_right(starts, t) - bisect_left(ends, t) for t in people]
"""
tied(2251, flatten(B2251) + ".")
full_bloom = body_fn("full_bloom", "flowers, people", B2251, {"bisect_left": bisect_left, "bisect_right": bisect_right})

B1851 = """
intervals.sort()
ans = [-1] * len(queries)
heap = []
i = 0
for q, k in sorted((q, k) for k, q in enumerate(queries)):
    while i < len(intervals) and intervals[i][0] <= q:
        l, r = intervals[i]
        heappush(heap, (r - l + 1, r))
        i += 1
    while heap and heap[0][1] < q:
        heappop(heap)
    if heap:
        ans[k] = heap[0][0]
return ans
"""
tied(1851, flatten(B1851) + ".")
min_interval = body_fn("min_interval", "intervals, queries", B1851, {"heappush": heappush, "heappop": heappop})

if PRINT:
    sys.exit(0)

# ================================================================================================================
# LeetCode examples (expected outputs from the problem pages; the oracles must agree too)
# ================================================================================================================
for iv, new, want in [([[1, 3], [6, 9]], [2, 5], [[1, 5], [6, 9]]), ([[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]], [4, 8], [[1, 2], [3, 10], [12, 16]])]:
    example(insert(cp(iv), new) == want == oracle57(iv, new), f"57 example {iv}, {new} -> {want}")
for a, b, want in [([[0, 2], [5, 10], [13, 23], [24, 25]], [[1, 5], [8, 12], [15, 24], [25, 26]], [[1, 2], [5, 5], [8, 10], [15, 23], [24, 24], [25, 25]]), ([[1, 3], [5, 9]], [], [])]:
    example(intersect(a, b) == want == oracle986(a, b), f"986 example {a}, {b} -> {want}")
for iv, want in [([[1, 4], [3, 6], [2, 8]], 2), ([[1, 4], [2, 3]], 1)]:
    example(remove_covered(cp(iv)) == want == oracle1288(iv), f"1288 example {iv} -> {want}")
for iv, want in [([[5, 10], [6, 8], [1, 5], [2, 3], [1, 10]], 3), ([[1, 3], [5, 6], [8, 10], [11, 13]], 1)]:
    example(min_groups(cp(iv)) == want == oracle2406(iv) == deepest2406(iv), f"2406 example {iv} -> {want}")
for trips, cap, want in [([[2, 1, 5], [3, 3, 7]], 4, False), ([[2, 1, 5], [3, 3, 7]], 5, True)]:
    example(car_pooling(trips, cap) == want == oracle1094(trips, cap), f"1094 example {trips}, {cap} -> {want}")
for fl, pe, want in [([[1, 6], [3, 7], [9, 12], [4, 13]], [2, 3, 7, 11], [1, 2, 2, 2]), ([[1, 10], [3, 3]], [3, 3, 2], [2, 2, 1])]:
    example(full_bloom(fl, pe) == want == oracle2251(fl, pe), f"2251 example {fl}, {pe} -> {want}")
for iv, qs, want in [([[1, 4], [2, 4], [3, 6], [4, 4]], [2, 3, 4, 5], [3, 3, 1, 4]), ([[2, 3], [2, 5], [1, 8], [20, 25]], [2, 19, 5, 22], [2, -1, 4, 6])]:
    example(min_interval(cp(iv), qs) == want == oracle1851(iv, qs), f"1851 example {iv}, {qs} -> {want}")

# touching cases, written out
example(insert([[1, 2], [5, 7]], [2, 5]) == [[1, 7]] == oracle57([[1, 2], [5, 7]], [2, 5]), "57: the new interval touches both neighbours -> one block")
example(insert([[1, 2], [6, 7]], [3, 5]) == [[1, 2], [3, 5], [6, 7]] == oracle57([[1, 2], [6, 7]], [3, 5]), "57: 2 | 3 and 5 | 6 do not touch")
example(intersect([[1, 5]], [[5, 9]]) == [[5, 5]] == oracle986([[1, 5]], [[5, 9]]), "986: a single shared end point is an intersection")
example(remove_covered([[1, 4], [1, 6]]) == 1 == oracle1288([[1, 4], [1, 6]]) and remove_covered([[1, 6], [1, 4]]) == 1, "1288: equal starts, longer first, either input order")
example(remove_covered([[1, 4], [2, 4]]) == 1 == oracle1288([[1, 4], [2, 4]]), "1288: equal ends: [2, 4) is covered by [1, 4)")
example(min_groups([[1, 5], [5, 8]]) == 2 == oracle2406([[1, 5], [5, 8]]), "2406: [1, 5] and [5, 8] share 5 -> 2 groups")
example(min_groups([[1, 5], [6, 8]]) == 1 == oracle2406([[1, 5], [6, 8]]), "2406: [1, 5] and [6, 8] share nothing -> 1 group")
example(car_pooling([[2, 1, 5], [3, 5, 7]], 3) is True and oracle1094([[2, 1, 5], [3, 5, 7]], 3) is True, "1094: drop-off at 5 before the pick-up at 5")
example(full_bloom([[3, 5]], [2, 3, 5, 6]) == [0, 1, 1, 0] == oracle2251([[3, 5]], [2, 3, 5, 6]), "2251: arriving on the first or last day counts")
example(min_interval([[3, 5]], [2, 3, 5, 6]) == [-1, 3, 3, -1] == oracle1851([[3, 5]], [2, 3, 5, 6]), "1851: a query on an end point is inside")


# ================================================================================================================
# random tests (small coordinates, so shared end points are common)
# ================================================================================================================
def rand_disjoint(rng, n, hi, minlen=0):
    """n sorted intervals inside 0..hi with a gap of at least one between neighbours"""
    pts = sorted(rng.sample(range(0, hi + 1), 2 * n))
    res = []
    for k in range(n):
        s, e = pts[2 * k], pts[2 * k + 1]
        if minlen == 0 and rng.random() < 0.25:
            e = s
        res.append([s, e])
    return res


rng = random.Random(18)
counts = {}

n_t = n_touch = 0
for _ in range(2000):
    iv = rand_disjoint(rng, rng.randint(0, 6), 30)
    s = rng.randint(0, 30)
    new = [s, rng.randint(s, min(30, s + rng.choice((0, 3, 10, 30))))]
    n_t += 1
    n_touch += any(new[0] == e or new[1] == s_ for s_, e in iv)
    check(insert(cp(iv), new) == oracle57(iv, new), f"57 random {iv}, {new} -> {oracle57(iv, new)}")
check(n_touch >= 100, f"57: {n_touch} cases where the new interval shares an end point with one in the list")
counts[57] = f"{n_t} cases ({n_touch} touching), the number line"

n_t = n_point = 0
for _ in range(2000):
    a = rand_disjoint(rng, rng.randint(0, 6), 30, minlen=1)
    b = rand_disjoint(rng, rng.randint(0, 6), 30, minlen=1)
    want = oracle986(a, b)
    n_t += 1
    n_point += any(lo == hi for lo, hi in want)
    check(intersect(a, b) == want, f"986 random {a}, {b} -> {want}")
check(n_point >= 100, f"986: {n_point} cases with a one-point intersection")
counts[986] = f"{n_t} pairs of lists ({n_point} with one-point overlaps), the number line"

n_t = n_tie = 0
for _ in range(2000):
    pool = [(l, r) for l in range(0, 8) for r in range(l + 1, 9)]
    iv = [list(x) for x in rng.sample(pool, rng.randint(1, 8))]
    n_t += 1
    n_tie += len({l for l, _ in iv}) < len(iv) or len({r for _, r in iv}) < len(iv)
    want = oracle1288(iv)
    check(remove_covered(cp(iv)) == want, f"1288 random {iv} -> {want}")
check(n_tie >= 500, f"1288: {n_tie} cases with equal starts or equal ends")
counts[1288] = f"{n_t} lists ({n_tie} with equal starts or ends), every pair"

n_t = n_touch = 0
for _ in range(1500):
    iv = []
    for _ in range(rng.randint(1, 6)):
        l = rng.randint(1, 9)
        iv.append([l, rng.randint(l, 9)])
    n_t += 1
    n_touch += any(p[1] == q[0] for p in iv for q in iv if p is not q)
    want = oracle2406(iv)
    check(min_groups(cp(iv)) == want == deepest2406(iv), f"2406 random {iv} -> {want}")
check(n_touch >= 300, f"2406: {n_touch} cases where one interval ends where another starts")
counts[2406] = f"{n_t} lists ({n_touch} touching), every assignment"

n_t = n_true = n_touch = 0
for _ in range(1500):
    trips = []
    for _ in range(rng.randint(1, 6)):
        a = rng.randint(0, 9)
        trips.append([rng.randint(1, 6), a, rng.randint(a + 1, 10)])
    cap = rng.randint(1, 15)
    want = oracle1094(trips, cap)
    n_t += 1
    n_true += want
    n_touch += any(p[2] == q[1] for p in trips for q in trips if p is not q)
    check(car_pooling(trips, cap) == want, f"1094 random {trips}, {cap} -> {want}")
check(n_true >= 300 and n_t - n_true >= 300 and n_touch >= 300, f"1094: both answers covered ({n_true} true), {n_touch} with a drop-off where another trip boards")
counts[1094] = f"{n_t} cases ({n_true} true, {n_touch} touching), every kilometre"

n_t = n_edge = 0
for _ in range(1500):
    fl = []
    for _ in range(rng.randint(1, 7)):
        s = rng.randint(1, 12)
        fl.append([s, rng.randint(s, 12)])
    pe = [rng.randint(1, 13) for _ in range(rng.randint(1, 6))]
    n_t += 1
    n_edge += any(t == s or t == e for t in pe for s, e in fl)
    check(full_bloom(fl, pe) == oracle2251(fl, pe), f"2251 random {fl}, {pe} -> {oracle2251(fl, pe)}")
check(n_edge >= 500, f"2251: {n_edge} cases with an arrival on a first or last day")
counts[2251] = f"{n_t} cases ({n_edge} on an end day), every flower"

n_t = n_edge = 0
for _ in range(1500):
    iv = []
    for _ in range(rng.randint(1, 7)):
        l = rng.randint(1, 12)
        iv.append([l, rng.randint(l, 12)])
    qs = [rng.randint(1, 13) for _ in range(rng.randint(1, 6))]
    n_t += 1
    n_edge += any(q == l or q == r for q in qs for l, r in iv)
    check(min_interval(cp(iv), qs) == oracle1851(iv, qs), f"1851 random {iv}, {qs} -> {oracle1851(iv, qs)}")
check(n_edge >= 500, f"1851: {n_edge} cases with a query on an end point")
counts[1851] = f"{n_t} cases ({n_edge} on an end point), every interval"

print(f"{EX} LeetCode examples + touching cases; random tests: {counts}")
if FAILS:
    print(f"{len(FAILS)} FAILED")
    sys.exit(1)
print("ALL OK")
