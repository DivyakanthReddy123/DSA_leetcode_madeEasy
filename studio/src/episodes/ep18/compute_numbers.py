#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E18 (INTERVALS & SWEEP) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep18\\compute_numbers.py

Recomputes every merge, trace, count and checkpoint answer with assertions, runs every code listing the video shows in a
fresh CPython process (each must be valid Python that solves its problem), checks each listing and every on-screen rule
against independent oracles that never sort or sweep (a boolean number line on doubled coordinates for merging,
inserting and intersecting; every assignment of the intervals to groups for LC 2406; the count over every point),
checks both proofs on every short input (a block that sorting closes never grows again; the peak is both a lower and an
upper bound on the groups), finds the stress test's first failure with the very harness the video shows, checks every
checkpoint option (exactly one is right) by running it, the narration's numbers, the flashcards, the objectives, the
pattern card, the match cards against site/data/problems.js and studio/src/lib/problems.ts, and every T.word phrase in
the scene files, then writes numbers.json next to this file (the scenes import it for their bars, traces and code).
Exit code 1 if anything disagrees.

Conventions: intervals are closed [s, e] with integer ends (LeetCode 56, 57, 986, 2406: touching intervals share a
point, so they overlap). A merge block is [start, end]; "joins" = s <= end. Sweep events are (x, +1) at a start and
(x, -1) at r + 1, just after an end. "Steps" are simple Python steps at 10^7 per second (the site's model).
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


def cp(iv):
    return [list(x) for x in iv]


out = {}
RATE = 10**7
script = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
cps = script["checkpoints"]


# --------------------------------------------------------------------------------------------------
# oracles (none of them sorts intervals or sweeps events)
# --------------------------------------------------------------------------------------------------
def runs(marked, lo):
    """maximal runs of True in a boolean list that starts at doubled coordinate lo -> closed intervals"""
    res, start = [], None
    for k, m in enumerate(marked + [False]):
        if m and start is None:
            start = k
        if not m and start is not None:
            res.append([(start + lo) // 2, (k - 1 + lo) // 2])
            start = None
    return res


def line_cover(iv, lo=None, hi=None):
    """the boolean number line on doubled coordinates: point 2x is x, 2x + 1 is the gap between x and x + 1"""
    if not iv:
        return [], 0
    lo = min(2 * s for s, _ in iv) if lo is None else lo
    hi = max(2 * e for _, e in iv) if hi is None else hi
    marked = [False] * (hi - lo + 1)
    for s, e in iv:
        for p in range(2 * s, 2 * e + 1):
            marked[p - lo] = True
    return marked, lo


def merge_oracle(iv):
    marked, lo = line_cover(iv)
    return runs(marked, lo)


def intersect_oracle(a, b):
    if not a or not b:
        return []
    lo = min(2 * s for s, _ in a + b)
    hi = max(2 * e for _, e in a + b)
    ma, _ = line_cover(a, lo, hi)
    mb, _ = line_cover(b, lo, hi)
    return runs([x and y for x, y in zip(ma, mb)], lo)


def overlaps(p, q):
    return p[0] <= q[1] and q[0] <= p[1]


def cover_at(iv, x):
    """how many intervals contain the point x (inclusive ends)"""
    return sum(1 for l, r in iv if l <= x <= r)


def max_cover(iv):
    return max(cover_at(iv, x) for x in range(min(l for l, _ in iv), max(r for _, r in iv) + 1))


def groups_oracle(iv):
    """the fewest groups (no two intervals in a group share a number): try k = 1, 2, ... with every assignment"""
    n = len(iv)
    for k in range(1, n + 1):
        grp = [[] for _ in range(k)]

        def place(i):
            if i == n:
                return True
            for g in range(k):
                if all(not overlaps(iv[i], iv[j]) for j in grp[g]):
                    grp[g].append(i)
                    if place(i + 1):
                        return True
                    grp[g].pop()
                if not grp[g]:  # every empty group is the same: try only the first one
                    break
            return False

        if place(0):
            return k
    return 0


def rand_iv(rng, n, lo=0, hi=9):
    res = []
    for _ in range(n):
        s = rng.randint(lo, hi)
        res.append([s, rng.randint(s, hi)])
    return res


def rand_disjoint(rng, n, lo=0, hi=30, minlen=0):
    """a sorted list of n intervals with a gap of at least 1 between neighbours (LC 57 / 986 inputs)"""
    pts = sorted(rng.sample(range(lo, hi + 1), 2 * n))
    res = []
    for k in range(n):
        s, e = pts[2 * k], pts[2 * k + 1]
        if minlen == 0 and rng.random() < 0.25:
            e = s
        res.append([s, e])
    return res


def bell(n):
    """Bell numbers by the Bell triangle"""
    row = [1]
    for _ in range(n):
        nxt = [row[-1]]
        for v in row:
            nxt.append(nxt[-1] + v)
        row = nxt
    return row[0]


def set_partitions(items):
    if not items:
        yield []
        return
    first, rest = items[0], items[1:]
    for part in set_partitions(rest):
        for k in range(len(part)):
            yield part[:k] + [[first] + part[k]] + part[k + 1 :]
        yield [[first]] + part


# --------------------------------------------------------------------------------------------------
# the code listings (exactly what the video shows)
# --------------------------------------------------------------------------------------------------
BRUTE = """from itertools import combinations

def merge_brute(intervals):
    blocks = [list(iv) for iv in intervals]
    merged = True
    while merged:                       # until nothing merges
        merged = False
        for i, j in combinations(range(len(blocks)), 2):
            (a, b), (c, d) = blocks[i], blocks[j]
            if a <= d and c <= b:       # they overlap
                blocks[i] = [min(a, c), max(b, d)]
                del blocks[j]
                merged = True
                break                   # start over
    return sorted(blocks)"""

TEMPLATE = """def merge(intervals):
    intervals.sort()                    # by start
    out = []
    for s, e in intervals:
        if out and s <= out[-1][1]:     # overlaps the block
            out[-1][1] = max(out[-1][1], e)
        else:
            out.append([s, e])          # a new block
    return out"""

DRAFT = TEMPLATE.replace("            out[-1][1] = max(out[-1][1], e)", "            out[-1][1] = e              # the new end")
FIXED_LINE = "            out[-1][1] = max(out[-1][1], e)"

GEN = """def random_interval(rng):            # inside 0..9
    s = rng.randint(0, 9)
    return [s, rng.randint(s, 9)]"""

SEED = 11
HARNESS = f"""def stress(fast):
    rng, test = random.Random({SEED}), 0
    for n in range(1, 9):                # small first
        for _ in range(100):
            test += 1
            iv = [random_interval(rng) for _ in range(n)]
            if fast([x[:] for x in iv]) != merge_brute(iv):
                return test, iv
    return f'all {{test}} tests pass'"""
STRESS_CODE = GEN + "\n\n" + HARNESS

GROUPS = """def min_groups(intervals):
    events = []
    for l, r in intervals:
        events.append((l, 1))           # +1 at the start
        events.append((r + 1, -1))      # -1 just after the end
    events.sort()                       # ties: (x, -1) first
    count = peak = 0
    for x, d in events:
        count += d
        peak = max(peak, count)
    return peak"""

INSERT = """def insert(intervals, new):
    s, e = new
    before = [iv for iv in intervals if iv[1] < s]
    after = [iv for iv in intervals if iv[0] > e]
    middle = [iv for iv in intervals if iv[1] >= s and iv[0] <= e]
    if middle:
        s, e = min(s, middle[0][0]), max(e, middle[-1][1])
    return before + [[s, e]] + after"""

INTERSECT = """def intersect(A, B):
    i = j = 0
    out = []
    while i < len(A) and j < len(B):
        lo = max(A[i][0], B[j][0])      # the later start
        hi = min(A[i][1], B[j][1])      # the earlier end
        if lo <= hi:
            out.append([lo, hi])
        if A[i][1] < B[j][1]:           # A[i] ends first
            i += 1
        else:
            j += 1
    return out"""

merge_brute = load(BRUTE, "merge_brute")
merge = load(TEMPLATE, "merge")
draft = load(DRAFT, "merge")
min_groups = load(GROUPS, "min_groups")
insert = load(INSERT, "insert")
intersect = load(INTERSECT, "intersect")
check(DRAFT != TEMPLATE and DRAFT.count("\n") == TEMPLATE.count("\n"), "draft.py = merge.py with one line changed")
check(FIXED_LINE in TEMPLATE and FIXED_LINE not in DRAFT, "the fix restores the max line")

EX56 = [([[1, 3], [2, 6], [8, 10], [15, 18]], [[1, 6], [8, 10], [15, 18]]), ([[1, 4], [4, 5]], [[1, 5]]), ([[4, 7], [1, 4]], [[1, 7]])]
for iv_, want in EX56:
    check(merge_oracle(iv_) == want == merge_brute(iv_) == merge(cp(iv_)), f"LC 56 example {iv_} -> {want} (number line, brute.py, merge.py)")
rng = random.Random(1)
for _ in range(4000):
    iv_ = rand_iv(rng, rng.randint(1, 9), 0, rng.choice((5, 9, 20)))
    want = merge_oracle(iv_)
    check(merge_brute(iv_) == want and merge(cp(iv_)) == want, f"brute.py == merge.py == the number line ({iv_})")
rc_out, rc = run_listing(TEMPLATE, "print(*[merge(iv) for iv, _ in " + repr(EX56) + "], sep='|')")
check(rc == 0 and rc_out == "[[1, 6], [8, 10], [15, 18]]|[[1, 5]]|[[1, 7]]", f"merge.py in a fresh process: the three LeetCode examples ({rc_out!r})")
rc_out, rc = run_listing(BRUTE, "print(*[merge_brute(iv) for iv, _ in " + repr(EX56) + "], sep='|')")
check(rc == 0 and rc_out == "[[1, 6], [8, 10], [15, 18]]|[[1, 5]]|[[1, 7]]", f"brute.py in a fresh process: the three LeetCode examples ({rc_out!r})")

# --------------------------------------------------------------------------------------------------
# 01 · THE HOOK -- five meetings: busy stretches (merge) and rooms (sweep)
# --------------------------------------------------------------------------------------------------
MEET = [[9, 11], [10, 12], [13, 16], [14, 17], [15, 16]]
BUSY = merge(cp(MEET))
check(BUSY == [[9, 12], [13, 17]] == merge_oracle(MEET), f"hook: busy stretches 9-12 and 13-17 ({BUSY})")
starts = {s for s, _ in MEET}
ends = {e for _, e in MEET}
check(not (starts & ends), "hook: no meeting starts where another ends (closed and half-open rooms agree)")
# the live count while the sweep line crosses the day (half-open meetings: a room is busy on [s, e))
SEGS = []
for t in range(8, 18):
    c = sum(1 for s, e in MEET if s <= t and t + 1 <= e)
    SEGS.append({"from": t, "to": t + 1, "count": c})
ROOMS = max(sg["count"] for sg in SEGS)
check(ROOMS == 3 == groups_oracle(MEET) and [sg["count"] for sg in SEGS] == [0, 1, 2, 1, 0, 1, 2, 3, 1, 0], f"hook: rooms 3 (the count by hour {[sg['count'] for sg in SEGS]})")
check(min_groups(cp(MEET)) == 3, "hook: groups.py agrees: 3 rooms")
check(len(MEET) == 5, "spoken: five meetings")
out["hook"] = {"meet": MEET, "busy": BUSY, "segs": SEGS, "rooms": ROOMS}

# --------------------------------------------------------------------------------------------------
# 02 · LC 56, CONSTRAINTS, BRUTE FORCE (steps 1-2)
# --------------------------------------------------------------------------------------------------
NMAX = 10**4
VMAX = 10**4
SORT_STEPS = round(NMAX * math.log2(NMAX))
check(SORT_STEPS == 132_877 and 125_000 <= SORT_STEPS < 135_000, f"sorting 10^4 intervals: n log2 n = {SORT_STEPS:,} ('about a hundred and thirty thousand')")
SORT_SEC = SORT_STEPS / RATE
check(round(SORT_SEC, 2) == 0.01, f"... about {SORT_SEC:.3f} s")
PAIRS = math.comb(NMAX, 2)
check(PAIRS == 49_995_000 and round(PAIRS / 1e7, 1) == 5.0, f"one pass: C(10^4, 2) = {PAIRS:,} pairs ≈ 5·10^7 ≈ 5 s ('fifty million pairs')")


def brute_checks(iv):
    """the pair checks brute.py makes on an input (instrumented copy of the listing)"""
    blocks = [list(x) for x in iv]
    n_chk, merged = 0, True
    while merged:
        merged = False
        for i, j in itertools.combinations(range(len(blocks)), 2):
            n_chk += 1
            (a, b), (c, d) = blocks[i], blocks[j]
            if a <= d and c <= b:
                blocks[i] = [min(a, c), max(b, d)]
                del blocks[j]
                merged = True
                break
    return n_chk, sorted(blocks)


def worst_input(n):
    """m points that touch nothing first, then n - m copies of one point that all overlap: every pass rescans the
    m isolated ones before it finds the one merge it makes"""
    m = n // 2
    return [[2 * k, 2 * k] for k in range(m)] + [[2 * m - 1, 2 * m - 1]] * (n - m)


def worst_checks(n):
    """the same count in closed form, pass by pass"""
    m, c = n // 2, n - n // 2
    total = 0
    for cc in range(c, 1, -1):  # passes that find a merge: the m isolated rows, then (m, m + 1)
        L = m + cc
        total += m * (L - 1) - m * (m - 1) // 2 + 1
    L = m + 1  # the last pass finds nothing
    total += m * (L - 1) - m * (m - 1) // 2
    return total


for n_ in (2, 3, 4, 7, 10, 21, 40, 64):
    wi = worst_input(n_)
    chk, res = brute_checks(wi)
    check(chk == worst_checks(n_) and res == merge_oracle(wi), f"the worst-case count's closed form matches brute.py at n = {n_} ({chk})")
W_IN = worst_input(NMAX)
check(all(0 <= s <= e <= VMAX for s, e in W_IN) and len(W_IN) == NMAX, "the worst case is a valid LC 56 input (10^4 intervals inside 0..10^4)")
WORST = worst_checks(NMAX)
WORST_H = WORST / RATE / 3600
check(1.2e11 < WORST < 1.3e11 and 3 < WORST_H < 4, f"a worst case: {WORST:,} checks ≈ {WORST_H:.1f} h ('the worst case takes hours')")
UPPER = math.comb(NMAX + 1, 3)
check(WORST <= UPPER and UPPER / RATE / 3600 < 5, f"... and no input needs more than C(n + 1, 3) = {UPPER:,} checks ({UPPER / RATE / 3600:.1f} h)")
# a merge can create a new overlap: [1, 3] [5, 7] [2, 6]
NEWOV = [[1, 3], [5, 7], [2, 6]]
check(not overlaps(NEWOV[0], NEWOV[1]) and overlaps(NEWOV[0], NEWOV[2]) and overlaps([1, 6], NEWOV[1]), "[1, 3] misses [5, 7]; [1, 3] + [2, 6] = [1, 6] overlaps [5, 7]")
b_ = [list(x) for x in NEWOV]
passes = []
merged_ = True
while merged_:
    merged_ = False
    for i, j in itertools.combinations(range(len(b_)), 2):
        (a, b), (c, d) = b_[i], b_[j]
        if a <= d and c <= b:
            passes.append({"i": i, "j": j, "a": [a, b], "b": [c, d], "into": [min(a, c), max(b, d)]})
            b_[i] = [min(a, c), max(b, d)]
            del b_[j]
            merged_ = True
            break
check(passes == [{"i": 0, "j": 2, "a": [1, 3], "b": [2, 6], "into": [1, 6]}, {"i": 0, "j": 1, "a": [1, 6], "b": [5, 7], "into": [1, 7]}] and merge_brute(NEWOV) == [[1, 7]], f"brute.py on [1, 3] [5, 7] [2, 6]: pass 1 -> [1, 6], pass 2 -> [1, 7] ({passes})")
check(len(BRUTE.split("\n")) == 15, "brute.py has 15 lines")
BRL = {"copy": line_of(BRUTE, "blocks = [list"), "loop": line_of(BRUTE, "while merged"), "pairs": line_of(BRUTE, "for i, j in combinations"), "test": line_of(BRUTE, "if a <= d and c <= b"), "merge": [line_of(BRUTE, "blocks[i] = [min"), line_of(BRUTE, "del blocks[j]")], "again": line_of(BRUTE, "break"), "ret": line_of(BRUTE, "return sorted")}
check(BRL == {"copy": 4, "loop": 6, "pairs": 8, "test": 10, "merge": [11, 12], "again": 14, "ret": 15}, f"brute.py line map {BRL}")
out["open"] = {
    "ex": [{"in": a, "out": b} for a, b in EX56],
    "nmax": NMAX,
    "vmax": VMAX,
    "sortSteps": SORT_STEPS,
    "sortSec": round(SORT_SEC, 2),
    "pairs": PAIRS,
    "passSec": round(PAIRS / RATE, 1),
    "worst": WORST,
    "worstH": round(WORST_H, 1),
    "newov": NEWOV,
    "passes": passes,
    "brute": BRUTE,
    "bruteLines": BRL,
}

# --------------------------------------------------------------------------------------------------
# 03 · SMALL CASES -- six intervals by hand (cp1)
# --------------------------------------------------------------------------------------------------
SIX = [[6, 8], [1, 3], [9, 11], [5, 6], [13, 14], [2, 5]]
BLOCKS = merge(cp(SIX))
check(BLOCKS == [[1, 8], [9, 11], [13, 14]] == merge_oracle(SIX) == merge_brute(SIX), f"the six merge into [1, 8] [9, 11] [13, 14] ({BLOCKS})")
check(all(e > s or True for s, e in SIX) and len(SIX) == 6 and max(e for _, e in SIX) <= 15, "six intervals on a 0..15 line")


def merge_rule(iv, joins):
    """one pass over the sorted list with a custom join rule"""
    res = []
    for s, e in sorted(cp(iv)):
        if res and joins(s, res[-1][1]):
            res[-1][1] = max(res[-1][1], e)
        else:
            res.append([s, e])
    return res


adj_pairs = [(SIX[k], SIX[k + 1]) for k in range(len(SIX) - 1) if overlaps(SIX[k], SIX[k + 1])]
CP1A = len(SIX) - len(adj_pairs)  # merging only neighbours in the given order
CP1B = merge_rule(SIX, lambda s, end: s <= end + 1)  # 8 and 9 joined as if they touched
CP1D = merge_rule(SIX, lambda s, end: s < end)  # touching does not count
check(adj_pairs == [] and CP1A == 6, "cp1 A: no two neighbours in the given order overlap: 6 blocks that way")
check(CP1B == [[1, 11], [13, 14]], f"cp1 B: joining 8 and 9 gives [1, 11] and [13, 14] ({CP1B})")
check(len(CP1D) == 5 and [5, 6] in CP1D, f"cp1 D: if touching didn't count, 5 blocks ({CP1D})")
CP1 = cps["cp1"]
check(CP1["code"] == ", ".join(f"[{s}, {e}]" for s, e in SIX), "cp1 card shows the six in their given order")
check(CP1["answer"] == 2 and CP1["options"][2].startswith(f"{len(BLOCKS)}: [1, 8], [9, 11] and [13, 14]") and CP1["options"][0].startswith(f"{CP1A}:") and CP1["options"][1].startswith(f"{len(CP1B)}: [1, 11] and [13, 14]") and CP1["options"][3].startswith(f"{len(CP1D)}:"), "cp1 options A 6 · B 2 · C 3 · D 5; answer C")
check(sum(1 for o in CP1["options"] if o.startswith(f"{len(BLOCKS)}:")) == 1, "cp1: exactly one option has the right count")
# the links the answer beat draws (sorted neighbours): overlap (shares more than a point) or touch (shares one end point)
SORTED_SIX = sorted(cp(SIX))
LINKS = []
for p, q in zip(SORTED_SIX, SORTED_SIX[1:]):
    if overlaps(p, q):
        LINKS.append({"a": p, "b": q, "kind": "touch" if p[1] == q[0] else "overlap"})
check(LINKS == [{"a": [1, 3], "b": [2, 5], "kind": "overlap"}, {"a": [2, 5], "b": [5, 6], "kind": "touch"}, {"a": [5, 6], "b": [6, 8], "kind": "touch"}], f"links: [1, 3]-[2, 5] overlap, then two touches ({LINKS})")
check(SORTED_SIX[3] == [6, 8] and SORTED_SIX[4] == [9, 11] and SORTED_SIX[4][0] - SORTED_SIX[3][1] == 1, "the gap: 8 | 9 (different points)")
out["small"] = {"six": SIX, "blocks": BLOCKS, "links": LINKS, "cp1": {"A": CP1A, "B": CP1B, "D": CP1D}}

# --------------------------------------------------------------------------------------------------
# 04 · REDUCE + PROVE -- sort by start, one open block (steps 4-5)
# --------------------------------------------------------------------------------------------------
ORDER = sorted(range(len(SIX)), key=lambda k: SIX[k])  # input index of each sorted position
check([SIX[k] for k in ORDER] == SORTED_SIX, "the sort order")
TRACE = []
blk = None
for k in ORDER:
    s, e = SIX[k]
    if blk is not None and s <= blk[1]:
        TRACE.append({"k": k, "iv": [s, e], "act": "join", "endBefore": blk[1], "endAfter": max(blk[1], e), "block": len(BLK_LIST) - 1})
        blk[1] = max(blk[1], e)
    else:
        if blk is None:
            BLK_LIST = []
        TRACE.append({"k": k, "iv": [s, e], "act": "new", "endBefore": blk[1] if blk else None, "endAfter": e, "block": len(BLK_LIST)})
        blk = [s, e]
        BLK_LIST.append(blk)
check([t["act"] for t in TRACE] == ["new", "join", "join", "join", "new", "new"] and [t["endAfter"] for t in TRACE] == [3, 5, 6, 8, 11, 14], f"trace: new 3, join 5, 6, 8, new 11, new 14 ({TRACE})")
check(BLK_LIST == BLOCKS, "the trace ends with the three blocks")
check(all(t["endAfter"] > (t["endBefore"] or -1) for t in TRACE), "on the six, every join pushes the end further (no interval sits inside a block)")
# the proof, on every short input: once an interval starts past the open block's end, no later one overlaps that block
n_lists = 0
for n_ in range(1, 5):
    for combo in itertools.product([(s, e) for s in range(5) for e in range(s, 5)], repeat=n_):
        iv_ = [list(x) for x in combo]
        n_lists += 1
        srt = sorted(iv_)
        open_ = None
        for k, (s, e) in enumerate(srt):
            if open_ is not None and s > open_[1]:
                check(all(not overlaps(open_, q) for q in srt[k:]), f"a closed block never grows again ({iv_})")
            if open_ is not None and s <= open_[1]:
                open_ = [open_[0], max(open_[1], e)]
            else:
                open_ = [s, e]
        check(merge(cp(iv_)) == merge_oracle(iv_), "one pass == the number line")
check(n_lists == 15 + 15**2 + 15**3 + 15**4, f"proof checked on {n_lists:,} lists (up to 4 intervals inside 0..4)")
CLOSER = TRACE[4]
check(CLOSER["iv"] == [9, 11] and CLOSER["endBefore"] == 8 and all(SORTED_SIX[k][0] >= 9 for k in range(4, 6)), "[9, 11] closed [1, 8]: every later start >= 9 > 8")
out["reduce"] = {"order": ORDER, "sorted": SORTED_SIX, "trace": TRACE, "proofLists": n_lists}

# --------------------------------------------------------------------------------------------------
# 05 · TEMPLATE + VARIANTS -- merge.py; 57 insert; 986 intersect (cp2); 435 / 452 sort by end
# --------------------------------------------------------------------------------------------------
TL = {"sort": line_of(TEMPLATE, "intervals.sort()"), "test": line_of(TEMPLATE, "if out and s <= out[-1][1]"), "grow": line_of(TEMPLATE, "max(out[-1][1], e)"), "new": [line_of(TEMPLATE, "else:"), line_of(TEMPLATE, "out.append")], "ret": line_of(TEMPLATE, "return out")}
check(TL == {"sort": 2, "test": 5, "grow": 6, "new": [7, 8], "ret": 9} and len(TEMPLATE.split("\n")) == 9, f"merge.py line map {TL}")
# 57: LeetCode's second example
INS = [[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]]
NEW = [4, 8]
ZONES = {"before": [iv for iv in INS if iv[1] < NEW[0]], "middle": [iv for iv in INS if iv[1] >= NEW[0] and iv[0] <= NEW[1]], "after": [iv for iv in INS if iv[0] > NEW[1]]}
INS_OUT = insert(cp(INS), NEW)
check(ZONES == {"before": [[1, 2]], "middle": [[3, 5], [6, 7], [8, 10]], "after": [[12, 16]]}, f"57 zones: before [1, 2] · overlap [3, 5] [6, 7] [8, 10] · after [12, 16] ({ZONES})")
check(INS_OUT == [[1, 2], [3, 10], [12, 16]] == merge_oracle(INS + [NEW]), f"57 example 2 -> [[1, 2], [3, 10], [12, 16]] ({INS_OUT})")
check(insert([[1, 3], [6, 9]], [2, 5]) == [[1, 5], [6, 9]], "57 example 1 -> [[1, 5], [6, 9]]")
rng = random.Random(57)
for _ in range(3000):
    lst = rand_disjoint(rng, rng.randint(0, 6), 0, 30)
    s = rng.randint(0, 30)
    nw = [s, rng.randint(s, 30)]
    check(insert(cp(lst), nw) == merge_oracle(lst + [nw]), f"insert.py == the number line ({lst}, {nw})")
check(" for iv in intervals if " in INSERT and "sort" not in INSERT, "insert.py never sorts: three linear passes, O(n)")
# 986: LeetCode's first example; the walk
A986 = [[0, 2], [5, 10], [13, 23], [24, 25]]
B986 = [[1, 5], [8, 12], [15, 24], [25, 26]]
WANT986 = [[1, 2], [5, 5], [8, 10], [15, 23], [24, 24], [25, 25]]


def walk(A, B, rule, force=None):
    """two pointers; rule(a, b) -> 'i' / 'j' / 'both'; force = {step: move} overrides (the checkpoint's options)"""
    i = j = 0
    steps, res = [], []
    while i < len(A) and j < len(B):
        lo, hi = max(A[i][0], B[j][0]), min(A[i][1], B[j][1])
        if lo <= hi:
            res.append([lo, hi])
        mv = force.get(len(steps), None) if force else None
        mv = mv or rule(A[i], B[j])
        steps.append({"i": i, "j": j, "lo": lo, "hi": hi, "keep": lo <= hi, "move": mv})
        if mv in ("i", "both"):
            i += 1
        if mv in ("j", "both"):
            j += 1
    return res, steps


ends_first = lambda a, b: "i" if a[1] < b[1] else "j"
RES986, STEPS986 = walk(A986, B986, ends_first)
check(RES986 == WANT986 == intersect(A986, B986) == intersect_oracle(A986, B986), f"986 example 1 -> {WANT986} (the walk, intersect.py, the number line)")
check([s_["move"] for s_ in STEPS986] == ["i", "j", "i", "j", "i", "j", "i"] and [s_["keep"] for s_ in STEPS986] == [True, True, True, False, True, True, True], f"986 walk moves {[s_['move'] for s_ in STEPS986]}")
check(intersect([[1, 3], [5, 9]], []) == [] == intersect_oracle([[1, 3], [5, 9]], []), "986 example 2 -> []")
rng = random.Random(986)
for _ in range(3000):
    A_ = rand_disjoint(rng, rng.randint(0, 5), 0, 30, minlen=1)
    B_ = rand_disjoint(rng, rng.randint(0, 5), 0, 30, minlen=1)
    check(intersect(A_, B_) == intersect_oracle(A_, B_) == walk(A_, B_, ends_first)[0], f"intersect.py == the number line ({A_}, {B_})")
# cp2: the state at step 2 (i = 1, j = 0): [5, 10] and [1, 5] overlap in [5, 5]
CP2S = STEPS986[1]
check((CP2S["i"], CP2S["j"], CP2S["lo"], CP2S["hi"], CP2S["move"]) == (1, 0, 5, 5, "j") and A986[1] == [5, 10] and B986[0] == [1, 5], "cp2 state: A[1] = [5, 10], B[0] = [1, 5] -> [5, 5]; the rule moves j")
check(STEPS986[0]["lo"] == 1 and STEPS986[0]["hi"] == 2 and STEPS986[0]["move"] == "i", "step 1: [0, 2] ∩ [1, 5] = [1, 2], A ends first -> i")
CP2R = {}
for key_, mv in {"A": "j", "B": "i", "C": "both", "D": "i"}.items():
    res_, _ = walk(A986, B986, ends_first, force={1: mv})
    CP2R[key_] = res_
check(CP2R["A"] == WANT986 and all(CP2R[k_] != WANT986 and [8, 10] not in CP2R[k_] for k_ in "BCD"), f"cp2: only A (move j) keeps [8, 10]; B, C, D lose it ({CP2R})")
check(A986[1][0] > B986[0][0] and A986[1][1] > B986[0][1], "cp2 B and D: [5, 10] does start later and end later than [1, 5] (true facts, wrong rule)")
check(all(a_[0] > A986[1][1] >= B986[0][1] for a_ in A986[2:]), "every later interval in A starts after 10, past 5: [1, 5] is done")
check(overlaps(A986[1], B986[1]) and [max(A986[1][0], B986[1][0]), min(A986[1][1], B986[1][1])] == [8, 10], "[5, 10] still meets [8, 12] in [8, 10]")
CP2 = cps["cp2"]
check(CP2["answer"] == 0 and CP2["options"][0].startswith("j: [1, 5] ends first") and CP2["options"][1].startswith("i:") and CP2["options"][2].startswith("Both") and CP2["options"][3].startswith("i:"), "cp2 options A j · B i · C both · D i; answer A")
check(CP2["code"] == f"A = {A986}\nB = {B986}", "cp2 card code = LeetCode's example 1")
# as whole rules on random lists: only "advance the one that ends first" is always right
RULES = {"B": lambda a, b: "i" if a[0] > b[0] else "j", "C": lambda a, b: "both", "D": lambda a, b: "i" if a[1] > b[1] else "j"}
for key_, rule in RULES.items():
    bad = 0
    rng = random.Random(9860 + ord(key_))
    for _ in range(2000):
        A_ = rand_disjoint(rng, rng.randint(1, 5), 0, 30, minlen=1)
        B_ = rand_disjoint(rng, rng.randint(1, 5), 0, 30, minlen=1)
        bad += walk(A_, B_, rule)[0] != intersect_oracle(A_, B_)
    check(bad > 100, f"cp2 {key_} as a rule fails on {bad} of 2000 random pairs of lists")
out["variants"] = {"ins": INS, "new": NEW, "zones": ZONES, "insOut": INS_OUT, "A": A986, "B": B986, "res": RES986, "steps": STEPS986}

# --------------------------------------------------------------------------------------------------
# 06 · STRESS TEST -- the draft forgets the max (step 7)
# --------------------------------------------------------------------------------------------------
for iv_, want in EX56:
    check(draft(cp(iv_)) == want, f"the draft passes LeetCode's example {iv_}")
rc_out, rc = run_listing(DRAFT, "print(*[merge(iv) for iv, _ in " + repr(EX56) + "], sep='|')")
check(rc == 0 and rc_out == "[[1, 6], [8, 10], [15, 18]]|[[1, 5]]|[[1, 7]]", f"draft.py passes all three LeetCode examples in a fresh process ({rc_out!r})")
check(draft(cp(SIX)) == BLOCKS and all(t["endAfter"] > t["endBefore"] for t in TRACE if t["act"] == "join"), "on the six, every join's new end was the bigger one, so the draft agrees")
for iv_, _ in EX56:
    srt_ = sorted(cp(iv_))
    check(all(q[1] > p[1] for p, q in zip(srt_, srt_[1:]) if q[0] <= p[1]), f"... and on LeetCode's example {iv_}")
TAIL_RUN = "\nimport random\n" + STRESS_CODE + "\nprint(stress(merge))"
rc_out, rc = run_listing(BRUTE + "\n" + DRAFT, TAIL_RUN)
check(rc == 0 and rc_out == "(105, [[2, 3], [1, 8]])", f"harness: the draft first fails at test 105, [[2, 3], [1, 8]] ({rc_out!r})")
rc_out, rc = run_listing(BRUTE + "\n" + TEMPLATE, TAIL_RUN)
check(rc == 0 and rc_out == "all 800 tests pass", f"harness: merge.py (the fix) passes all 800 ({rc_out!r})")


def run_harness(fn):
    gen = load(GEN, "random_interval")
    rng_ = random.Random(SEED)
    test, first, per = 0, None, []
    for n_ in range(1, 9):
        bad = 0
        for _ in range(100):
            test += 1
            iv_ = [gen(rng_) for _ in range(n_)]
            check(all(0 <= s <= e <= 9 for s, e in iv_) and len(iv_) == n_, "the generator makes valid inputs (n intervals inside 0..9)")
            want = merge_oracle(iv_)
            check(merge_brute(iv_) == want, "the oracle (brute force) == the number line on every test")
            got = fn(cp(iv_))
            if got != want:
                bad += 1
                if first is None:
                    first = {"test": test, "n": n_, "iv": iv_, "draft": got, "brute": want}
        per.append({"n": n_, "bad": bad})
    return first, per, test


FIRST, PER, TOTAL_T = run_harness(draft)
check(FIRST == {"test": 105, "n": 2, "iv": [[2, 3], [1, 8]], "draft": [[1, 3]], "brute": [[1, 8]]} and TOTAL_T == 800, f"first mismatch: test 105, [[2, 3], [1, 8]]: draft [[1, 3]] vs [[1, 8]] ({FIRST})")
check([p["bad"] for p in PER] == [0, 9, 27, 39, 59, 62, 70, 73], f"draft mismatches per 100 tests, sizes 1..8: {[p['bad'] for p in PER]}")
FFIX, PER_FIX, _ = run_harness(merge)
check(FFIX is None and all(p["bad"] == 0 for p in PER_FIX), "the fix never disagrees with the oracle")
# the bug fires exactly when a sorted interval ends before the open block's end (it sits inside the block)
rng = random.Random(12)
for _ in range(3000):
    iv_ = rand_iv(rng, rng.randint(1, 8))
    srt, end_, inside = sorted(cp(iv_)), None, False
    for s, e in srt:
        if end_ is not None and s <= end_:
            inside |= e < end_
            end_ = max(end_, e)
        else:
            end_ = e
    check((draft(cp(iv_)) != merge(cp(iv_))) <= inside, f"the draft only goes wrong when an interval sits inside a block ({iv_})")
# cp3: run every option
CP3 = cps["cp3"]
F_IV = FIRST["iv"]
check(overlaps(F_IV[0], F_IV[1]) and merge_oracle(F_IV) == [[1, 8]], "cp3 A is wrong: [1, 8] and [2, 3] overlap; brute force is right")
by_end = sorted(cp(F_IV), key=lambda x: x[1])
res_b = []
for s, e in by_end:
    if res_b and s <= res_b[-1][1]:
        res_b[-1][1] = e
    else:
        res_b.append([s, e])
check(res_b == [[2, 8]] and res_b != [[1, 8]], f"cp3 B is wrong: sorted by end the draft returns {res_b}")
strict = load(DRAFT.replace("s <= out[-1][1]", "s < out[-1][1]"), "merge")
check(strict(cp(F_IV)) == [[1, 3]], "cp3 C is wrong: with < the draft still returns [[1, 3]] (2 < 8)")
check(merge(cp(F_IV)) == [[1, 8]] and draft(cp(F_IV)) == [[1, 3]], "cp3 D: [2, 3] inside [1, 8]; end = e cut it to 3, the max keeps 8")
check(CP3["answer"] == 3 and CP3["options"][3].startswith("[2, 3] sits inside the block") and CP3["options"][0].startswith("Brute force is wrong") and CP3["options"][1].startswith("The list should be sorted by end") and CP3["options"][2].startswith("With < instead of <="), "cp3 options A brute · B by end · C strict · D inside; answer D")
uncomment = lambda l: l.split("#")[0].rstrip()
check([uncomment(l) for l in CP3["code"].split("\n")] == [uncomment(l)[4:] for l in DRAFT.split("\n")[3:8]] and CP3["code"].split("\n")[0].endswith("# sorted by start") and len(CP3["code"].split("\n")) == 5, "cp3 card code = the draft's loop (5 lines), its comments off but 'sorted by start'")
check("[[1, 3]]" in CP3["prompt"] and "[[1, 8]]" in CP3["prompt"] and "[[2, 3], [1, 8]]" in CP3["prompt"], "cp3 prompt numbers")
DL = {"sort": line_of(DRAFT, "intervals.sort()"), "test": line_of(DRAFT, "if out and s <= out[-1][1]"), "set": line_of(DRAFT, "out[-1][1] = e"), "ret": line_of(DRAFT, "return out")}
check(DL == {"sort": 2, "test": 5, "set": 6, "ret": 9}, f"draft.py line map {DL}")
SL = {"gen": [line_of(STRESS_CODE, "def random_interval"), line_of(STRESS_CODE, "s = rng.randint"), line_of(STRESS_CODE, "return [s, rng")], "sizes": line_of(STRESS_CODE, "for n in range(1, 9)"), "hundred": line_of(STRESS_CODE, "for _ in range(100)"), "oracle": line_of(STRESS_CODE, "merge_brute(iv)")}
check(SL == {"gen": [1, 2, 3], "sizes": 7, "hundred": 8, "oracle": 11} and len(STRESS_CODE.split("\n")) == 13, f"stress.py line map {SL}")
out["stress"] = {"draft": DRAFT, "fixedLine": FIXED_LINE.strip(), "stressCode": STRESS_CODE, "draftLines": DL, "stressLines": SL, "first": FIRST, "per": PER, "total": TOTAL_T, "code": TEMPLATE, "lines": TL}

# --------------------------------------------------------------------------------------------------
# 07 · THE SWEEP -- LC 2406 (second lap: steps 1-4, cp4)
# --------------------------------------------------------------------------------------------------
EX2406 = [([[5, 10], [6, 8], [1, 5], [2, 3], [1, 10]], 3), ([[1, 3], [5, 6], [8, 10], [11, 13]], 1)]
for iv_, want in EX2406:
    check(groups_oracle(iv_) == want == max_cover(iv_) == min_groups(cp(iv_)), f"LC 2406 example {iv_} -> {want} (every assignment, every point, groups.py)")
rc_out, rc = run_listing(GROUPS, "print(*[min_groups(iv) for iv, _ in " + repr(EX2406) + "])")
check(rc == 0 and rc_out == "3 1", f"groups.py in a fresh process: the LeetCode examples ({rc_out!r})")
EX1 = EX2406[0][0]
INCL = [[1, 5], [5, 8]]
check(overlaps(INCL[0], INCL[1]) and groups_oracle(INCL) == 2 == min_groups(cp(INCL)), "[1, 5] and [5, 8] share 5: two groups")
N2406, R2406 = 10**5, 10**6
EVERY_POINT = N2406 * R2406
check(EVERY_POINT == 10**11, "every point: 10^5 intervals × 10^6 points = 10^11 ('a hundred billion steps')")
B12 = bell(12)
check(B12 == 4_213_597 and B12 > 4_000_000, f"every way to split 12 intervals into groups: Bell(12) = {B12:,} ('over four million')")
for n_ in range(0, 8):
    check(sum(1 for _ in set_partitions(list(range(n_)))) == bell(n_), f"Bell({n_}) == the partitions counted one by one")
COVER5 = [iv for iv in EX1 if iv[0] <= 5 <= iv[1]]
check(COVER5 == [[5, 10], [1, 5], [1, 10]] and len(COVER5) == 3 and all(overlaps(p, q) for p, q in itertools.combinations(COVER5, 2)), "three intervals cover 5, pairwise sharing it")
COVER_ALL = {x: cover_at(EX1, x) for x in range(0, 12)}
check(max(COVER_ALL.values()) == 3 and COVER_ALL[5] == 3, f"no point is covered more than 3 times ({COVER_ALL})")
# the events of example 1, in input order, then sorted; the running count after each
EVENTS_IN = []
for k, (l, r) in enumerate(EX1):
    EVENTS_IN.append({"x": l, "d": 1, "k": k})
    EVENTS_IN.append({"x": r + 1, "d": -1, "k": k})
EVENTS = sorted(EVENTS_IN, key=lambda ev: (ev["x"], ev["d"]))
count = 0
for ev in EVENTS:
    count += ev["d"]
    ev["count"] = count
check([(ev["x"], ev["d"]) for ev in EVENTS] == sorted((ev["x"], ev["d"]) for ev in EVENTS_IN), "the events sort as Python sorts the tuples")
check([ev["count"] for ev in EVENTS] == [1, 2, 3, 2, 3, 2, 3, 2, 1, 0], f"running count {[ev['count'] for ev in EVENTS]}")
PEAK = max(ev["count"] for ev in EVENTS)
check(PEAK == 3, "the peak is 3")
# the tie at x = 6: [1, 5]'s -1 and [6, 8]'s +1
TIE = [ev for ev in EVENTS if ev["x"] == 6]
check([(ev["d"], EX1[ev["k"]]) for ev in TIE] == [(-1, [1, 5]), (1, [6, 8])], f"the tie at 6: -1 from [1, 5], then +1 from [6, 8] ({TIE})")
check(not overlaps([1, 5], [6, 8]), "[1, 5] and [6, 8] share no number")


def peak_with(order_key):
    c = p = 0
    for ev in sorted(EVENTS_IN, key=order_key):
        c += ev["d"]
        p = max(p, c)
    return p


CP4R = {"A": peak_with(lambda ev: (ev["x"], -ev["d"])), "B": peak_with(lambda ev: (ev["x"], ev["d"])), "D": peak_with(lambda ev: ev["x"])}
check(CP4R == {"A": 4, "B": 3, "D": 4}, f"cp4: +1 first -> 4, -1 first -> 3, input order -> 4 ({CP4R})")
check([EX1[ev["k"]] for ev in sorted(EVENTS_IN, key=lambda ev: ev["x"]) if ev["x"] == 6] == [[6, 8], [1, 5]], "cp4 D: stable sort by x keeps [6, 8]'s +1 (input 2nd) before [1, 5]'s -1 (input 3rd)")
check(CP4R["A"] != CP4R["B"], "cp4 C is wrong: the two orders give different peaks")
check(sorted([(6, 1), (6, -1)]) == [(6, -1), (6, 1)], "Python's tuple sort puts (6, -1) before (6, 1)")
CP4 = cps["cp4"]
check(CP4["answer"] == 1 and CP4["options"][1].startswith("The −1") and CP4["options"][0].startswith("The +1") and CP4["options"][2].startswith("Either: the peak is 3") and CP4["options"][3].startswith("Whichever interval comes first"), "cp4 options A +1 · B -1 · C either · D input order; answer B")
check(sum(1 for k_ in "ABD" if CP4R[k_] == groups_oracle(EX1)) == 1, "cp4: exactly one order (B) gives the true answer 3")
check("[[5, 10], [6, 8], [1, 5], [2, 3], [1, 10]]" in CP4["code"], "cp4 card code = example 1")
# with -1 at r (not r + 1), the inclusive pair [1, 5], [5, 8] would look like one group: why the -1 goes just after
at_r = sorted([(l, 1) for l, r in INCL] + [(r, -1) for l, r in INCL])
c_ = p_ = 0
for _, d_ in at_r:
    c_ += d_
    p_ = max(p_, c_)
check(p_ == 1 and groups_oracle(INCL) == 2, "a -1 at r itself would undercount [1, 5] + [5, 8] (1 instead of 2): it goes at r + 1")
GL = {"loop": line_of(GROUPS, "for l, r in intervals"), "plus": line_of(GROUPS, "events.append((l, 1))"), "minus": line_of(GROUPS, "events.append((r + 1, -1))"), "sort": line_of(GROUPS, "events.sort()"), "sweep": [line_of(GROUPS, "for x, d in events"), line_of(GROUPS, "count += d")], "peak": line_of(GROUPS, "peak = max"), "ret": line_of(GROUPS, "return peak")}
check(GL == {"loop": 3, "plus": 4, "minus": 5, "sort": 6, "sweep": [8, 9], "peak": 10, "ret": 11} and len(GROUPS.split("\n")) == 11, f"groups.py line map {GL}")
out["sweep"] = {"ex": [{"in": a, "out": b} for a, b in EX2406], "incl": INCL, "n": N2406, "r": R2406, "bell12": B12, "cover5": COVER5, "events": EVENTS, "peak": PEAK, "cp4": CP4R, "code": GROUPS, "lines": GL}

# --------------------------------------------------------------------------------------------------
# 08 · WHY THE PEAK -- both directions, the template, the stress test, the cousins
# --------------------------------------------------------------------------------------------------


def greedy_groups(iv):
    """by start: reuse the group that frees up first if it is free (its last end < this start), else open one"""
    import heapq

    order = sorted(range(len(iv)), key=lambda k: iv[k])
    heap, assign, opened = [], {}, 0
    for k in order:
        l, r = iv[k]
        if heap and heap[0][0] < l:
            _, g = heapq.heappop(heap)
        else:
            busy = len(heap)
            check(all(e_ >= l for e_, _ in heap), "a new group opens only when every open group is busy")
            check(cover_at(iv, l) >= busy + 1, "... so the count at this start is at least the groups so far + 1")
            g = opened
            opened += 1
        assign[k] = g
        heapq.heappush(heap, (r, g))
    return opened, assign


G_N, G_AS = greedy_groups(EX1)
GROUPS_OF = [[EX1[k] for k in sorted(G_AS, key=lambda k: EX1[k]) if G_AS[k] == g] for g in range(G_N)]
check(G_N == 3 and GROUPS_OF == [[[1, 5], [6, 8]], [[1, 10]], [[2, 3], [5, 10]]], f"greedy on example 1: G1 [1, 5] [6, 8] · G2 [1, 10] · G3 [2, 3] [5, 10] ({GROUPS_OF})")
GREEDY_STEPS = []
for k in sorted(range(len(EX1)), key=lambda k: EX1[k]):
    GREEDY_STEPS.append({"k": k, "iv": EX1[k], "g": G_AS[k]})
check([s_["g"] for s_ in GREEDY_STEPS] == [0, 1, 2, 2, 0] and [s_["iv"] for s_ in GREEDY_STEPS] == [[1, 5], [1, 10], [2, 3], [5, 10], [6, 8]], "greedy order: [1, 5] G1, [1, 10] G2, [2, 3] G3, [5, 10] reuses G3, [6, 8] reuses G1")
rng = random.Random(2406)
n_t = 0
for _ in range(1000):
    iv_ = rand_iv(rng, rng.randint(1, 7), 1, 9)
    want = groups_oracle(iv_)
    n_t += 1
    check(min_groups(cp(iv_)) == want == max_cover(iv_) == greedy_groups(iv_)[0], f"groups.py == every assignment == the deepest point == the greedy ({iv_})")
check(n_t == 1000, "step seven: 1,000 tiny lists, every answer matches ('a thousand tiny lists')")
# the cousins on the cards: LeetCode's examples
TRIPS = [[2, 1, 5], [3, 3, 7]]
LOAD = {x: sum(p for p, a, b in TRIPS if a <= x < b) for x in range(0, 8)}
check(max(LOAD.values()) == 5 and [x for x, v in LOAD.items() if v == 5] == [3, 4], f"1094: the car holds 5 between km 3 and 5 ({LOAD})")
check((max(LOAD.values()) <= 4, max(LOAD.values()) <= 5) == (False, True), "1094 examples: capacity 4 -> false, 5 -> true")
FLOW = [[1, 6], [3, 7], [9, 12], [4, 13]]
PEOPLE = [2, 3, 7, 11]
import bisect

S_ = sorted(s for s, _ in FLOW)
E_ = sorted(e for _, e in FLOW)
BLOOM = [bisect.bisect_right(S_, t) - bisect.bisect_left(E_, t) for t in PEOPLE]
check(BLOOM == [1, 2, 2, 2] == [cover_at(FLOW, t) for t in PEOPLE], f"2251 example 1: [1, 2, 2, 2] ({BLOOM})")
QIV = [[1, 4], [2, 4], [3, 6], [4, 4]]
QS = [2, 3, 4, 5]
MINIV = [min((r - l + 1 for l, r in QIV if l <= q <= r), default=-1) for q in QS]
check(MINIV == [3, 3, 1, 4], f"1851 example 1: [3, 3, 1, 4] ({MINIV})")
out["peak"] = {"greedy": GREEDY_STEPS, "groups": GROUPS_OF, "stressN": n_t, "trips": TRIPS, "load": [LOAD[x] for x in range(8)], "flowers": FLOW, "people": PEOPLE, "bloom": BLOOM, "qiv": QIV, "qs": QS, "miniv": MINIV}


# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30; height = 66 + lines*fs*1.55 + 28
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


WIDTHS = {
    "brute": (BRUTE, 19, 880, 262),
    "template": (TEMPLATE, 22, 940, 262),
    "draft": (DRAFT, 20, 860, 262),
    "stress": (STRESS_CODE, 18, 800, 262),
    "groups": (GROUPS, 21, 940, 262),
}
for name, (code, fs, w, y0) in WIDTHS.items():
    ok_, longest = fits(code, fs, w)
    check(ok_, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")
    h = 66 + len(code.split("\n")) * fs * 1.55 + 28
    check(y0 + h <= 946, f"{name} listing ({len(code.split(chr(10)))} lines at {fs}px) ends above the key chip (y {y0 + h:.0f})")
out["widths"] = {k_: {"fs": v[1], "w": v[2]} for k_, v in WIDTHS.items()}

# --------------------------------------------------------------------------------------------------
# 09 · OUTRO -- pattern card, checkpoints, matches, problems.ts / problems.js, narration numbers
# --------------------------------------------------------------------------------------------------
tpl = script["patternCard"]["template"]
lines = tpl.split("\n")
longest_tpl = max(map(len, lines))
tpl_fs = max(17, min(26, math.floor(800 / (0.6 * longest_tpl))))
check(len(lines) == 13 and tpl_fs == 24 and len(lines) * tpl_fs * 1.55 <= 502, f"pattern card template: {len(lines)} lines at {tpl_fs}px fit the card (longest {longest_tpl} chars)")
TPL_FN = "def solve(iv):\n" + "\n".join("    " + l for l in lines) + "\n    return out, peak"
solve = load(TPL_FN, "solve")
rng = random.Random(18)
for _ in range(2000):
    iv_ = rand_iv(rng, rng.randint(1, 7), 1, 9)
    want_m, want_g = merge_oracle(iv_), groups_oracle(iv_)
    check(solve(cp(iv_)) == (want_m, want_g), "the card's template merges (LC 56) and sweeps (LC 2406)")
check(solve(cp(SIX))[0] == BLOCKS and solve(cp(EX1))[1] == 3, "the card's template on the six and on example 1")
check(all(len(r) <= 44 for r in script["patternCard"]["rules"]), "pattern card rules stay short (<= 44 chars)")
MATCHES = [1094, 56, 986, 57, 2406, 2251, 1851]
check(script["matches"] == MATCHES, "matches as specified")
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3", "cp4")) == "CADB", "answer letters C, A, D, B (all different)")
for c in ("cp1", "cp2", "cp3", "cp4"):
    check(len(cps[c]["options"]) == 4 and len(set(cps[c]["options"])) == 4, f"{c}: 4 distinct options")
check(cps["cp1"]["kind"] == "prequestion" and all(cps[c]["kind"] == "mcq" for c in ("cp2", "cp3", "cp4")), "1 pre-question + 3 graded checkpoints")
FC = script["flashcards"]
check(len(FC) == 6, "6 flashcards")
check("about 1.3·10⁵ steps" in FC[0]["a"] and "about 5·10⁷ pairs (≈ 5 s)" in FC[0]["a"] and "takes hours" in FC[0]["a"], "flashcard 1 numbers")
check("[6, 8], [1, 3], [9, 11], [5, 6], [13, 14], [2, 5] → [1, 8], [9, 11], [13, 14]" in FC[1]["a"], "flashcard 2 = the worked six")
check("advance the one that ends first" in FC[2]["a"] and "O(n), no sort" in FC[2]["a"], "flashcard 3 = the variants")
check(f"Test {FIRST['test']} of {TOTAL_T}: [[2, 3], [1, 8]]: draft [[1, 3]], brute force [[1, 8]]." in FC[3]["a"] and "all 800 pass" in FC[3]["a"] and "All three LeetCode examples" in FC[3]["a"], "flashcard 4 numbers")
check("[[5, 10], [6, 8], [1, 5], [2, 3], [1, 10]] → 3" in FC[4]["a"], "flashcard 5 = example 1")
check("Counting the +1 first gives 4 instead of 3 on example 1" in FC[5]["a"], "flashcard 6 numbers")
OBJ = script["objectives"]
check("sorting costs about 1.3·10⁵ steps" in OBJ[0] and "checks 5·10⁷ pairs per pass and takes hours" in OBJ[0] and "Merge six intervals by hand" in OBJ[1], "objectives numbers")
for k_ in ("cp1", "cp2", "cp3", "cp4"):
    check(len(cps[k_]["prompt"]) <= 140, f"{k_} prompt is short enough for the card")
# problems.ts and the site bank carry the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT_P = {
    1094: ("Car Pooling", "Medium", 1450, "car-pooling"),
    56: ("Merge Intervals", "Medium", 1550, "merge-intervals"),
    986: ("Interval List Intersections", "Medium", 1550, "interval-list-intersections"),
    57: ("Insert Interval", "Medium", 1600, "insert-interval"),
    2406: ("Divide Intervals Into Minimum Number of Groups", "Medium", 1700, "divide-intervals-into-minimum-number-of-groups"),
    2251: ("Number of Flowers in Full Bloom", "Hard", 2000, "number-of-flowers-in-full-bloom"),
    1851: ("Minimum Interval to Include Each Query", "Hard", 2300, "minimum-interval-to-include-each-query"),
}
# one more added to the bank with this episode (practice, not on the match cards)
EXTRA_P = {1288: ("Remove Covered Intervals", "Medium", 1400, "remove-covered-intervals")}
NEW_IDS = [57, 986, 1288, 2406, 1094, 2251, 1851]
check(list(WANT_P) == MATCHES and [WANT_P[i][2] for i in MATCHES] == sorted(WANT_P[i][2] for i in MATCHES), "matches are in rating order")
check(script["ratingBand"] == [WANT_P[1094][2], WANT_P[1851][2]], "rating band = the easiest and the hardest match")
# zerotrac's public contest ratings (github.com/zerotrac/leetcode_problem_rating, ratings.txt, read 2026-12-07), rounded to
# the nearest 50 like the bank. 57 predates the contests zerotrac rates, so its rating is an estimate: a notch above the
# bank's 56 (1550, also an estimate), at the mean of its merge-and-split siblings 1272 Remove Interval (1525) and
# 2580 Count Ways to Group Overlapping Ranges (1632).
ZEROTRAC = {986: 1541.6944600975, 2406: 1713.3954468582, 1094: 1441.4290319373, 1288: 1375.0234414965, 2251: 2022.3137128296, 1851: 2286.1378742318}
ZEROTRAC_NEAR = {1272: 1524.8218282113, 2580: 1631.5850830561, 3169: 1483.4886780300, 1353: 2015.7291888336}
ALL_P = {**WANT_P, **EXTRA_P}
for pid, z in ZEROTRAC.items():
    check(ALL_P[pid][2] == 50 * round(z / 50), f"#{pid}: zerotrac {z} rounds to {50 * round(z / 50)}")
check(WANT_P[57][2] == 50 * round((ZEROTRAC_NEAR[1272] + ZEROTRAC_NEAR[2580]) / 2 / 50) and WANT_P[57][2] > WANT_P[56][2], "57's estimate = the mean of 1272 and 2580, rounded; above 56")
for pid, (title, diff, rating, _) in WANT_P.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
NODEJS = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify({p:OPT_DATA.problems,f:OPT_DATA.patternFamilies}))"
BANKV = {}
try:
    J = json.loads(subprocess.check_output(["node", "-e", NODEJS, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))
    BANK = {p["id"]: p for p in J["p"]}
    fam = {f["id"]: f for f in J["f"]}
    check(fam["intervals"]["prefixes"] == ["Intervals"] and fam["intervals"]["confusable"] == ["greedy", "two-pointers", "prefix"], "pattern family intervals unchanged (prefix Intervals)")
    check(fam["greedy"]["prefixes"] == ["Greedy"] and fam["greedy"]["confusable"] == ["dp-1d", "intervals", "binary-search"], "pattern family greedy unchanged")
    for pid, (title, diff, rating, slug) in ALL_P.items():
        p = BANK.get(pid)
        want_ep = "ep18" if pid in NEW_IDS else None
        check(bool(p) and (p["title"], p["difficulty"], p["rating"], p["topic"], p.get("episode"), p["slug"]) == (title, diff, rating, script["topic"], want_ep, slug), f"problems.js #{pid} = {title} / {diff} / {rating} / {script['topic']} / {want_ep} / {slug}")
        check(bool(p) and len(p["hints"]) == 3 and p["insight"] and p["hook"] and p["pattern"].startswith("Intervals"), f"#{pid}: hook, 3 hints, insight, an Intervals… pattern")
        check(bool(p) and sum(1 for f in J["f"] if any(p["pattern"].startswith(x) for x in f["prefixes"])) == 1, f"#{pid}: its pattern maps to exactly one family")
    check(sorted(p["id"] for p in BANK.values() if p.get("episode") == "ep18") == sorted(NEW_IDS), "the bank's ep18 problems are exactly the 7 new ones")
    check(BANK[56].get("episode") is None and BANK[56]["pattern"] == "Intervals (sort + sweep)" and BANK[56]["topic"] == "greedy", "56 stays as it was")
    check(all(BANK[i].get("episode") == "ep05" and BANK[i]["pattern"] == "Greedy (earliest end)" for i in (435, 452)), "435 and 452 stay as they were")
    check(len(BANK) == len(J["p"]), "no duplicate problem ids in the bank")
    for pid in (435, 452, 1288):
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
    ("open", "b"): ["Five meetings", "Merge the bars that overlap", "how many rooms do they need?"],
    ("open", "c"): ["LeetCode fifty-six: Merge Intervals", "Touching counts: one to four and four to five become one to five."],
    ("open", "e"): ["Up to ten thousand intervals", "about a hundred and thirty thousand steps"],
    ("open", "f"): ["a merge can create a new overlap", "fifty million pairs", "the worst case takes hours", "a perfect oracle"],
    ("small", "a"): ["Six intervals"],
    ("small", "b"): ["C: three", "One to three and two to five overlap", "Five to six and six to eight only touch", "one block runs from one to eight", "Nine to eleven starts after eight", "thirteen to fourteen stands alone", "no neighbours overlap"],
    ("reduce", "a"): ["Sort by start", "starts at or before the block's end"],
    ("template", "a"): ["O(n log n)"],
    ("template", "b"): ["Insert Interval", "No sort: O(n)."],
    ("template", "c"): ["Interval List Intersections", "from the later start to the earlier end"],
    ("template", "d"): ["A: advance j", "One to five ends first", "sort by end instead"],
    ("stress", "a"): ["On our six, the new end was always the bigger one", "it passes all three LeetCode examples"],
    ("stress", "b"): ["one interval, then two, up to eight", "A hundred per size"],
    ("stress", "c"): ["test one hundred and five: just two to three, and one to eight", "The draft says one to three", "Brute force says one to eight"],
    ("stress", "d"): ["D: sorted, one to eight comes first", "cut the end back to three", "all eight hundred tests pass"],
    ("sweep", "a"): ["LeetCode twenty-four oh six", "one to five and five to eight share the five"],
    ("sweep", "b"): ["Up to a hundred thousand intervals", "twelve intervals already have over four million", "three intervals cover the point five", "they need three groups"],
    ("sweep", "c"): ["a hundred billion steps", "plus one at its start, and minus one just after its end", "keep the peak"],
    ("sweep", "d"): ["its minus one sits at six, right where six to eight starts"],
    ("sweep", "e"): ["B: the minus one", "the peak says four, not three"],
    ("peak", "b"): ["O(n log n)", "a thousand tiny lists, every answer matches"],
    ("peak", "c"): ["Car Pooling", "Flowers in Full Bloom", "Minimum Interval to Include Each Query", "with a heap"],
    ("outro", "c"): ["Seven matches", "Car Pooling at about fourteen fifty", "Minimum Interval to Include Each Query at about twenty-three hundred"],
}
for k_, phrases in SAYS.items():
    for ph in phrases:
        check(ph in beats[k_], f"narration {k_[0]}.{k_[1]} says {ph!r}")
check(len(MEET) == 5 and NMAX == 10**4 and 125_000 <= SORT_STEPS < 135_000 and 49e6 < PAIRS < 51e6 and WORST_H > 1, "spoken: five, ten thousand, a hundred and thirty thousand, fifty million, hours")
check(len(SIX) == 6 and len(BLOCKS) == 3 and BLOCKS[0] == [1, 8] and SORTED_SIX[4] == [9, 11] and BLOCKS[2] == [13, 14], "spoken: six, three, one to eight, nine to eleven, thirteen to fourteen")
check(STEPS986[1]["move"] == "j" and B986[0] == [1, 5], "spoken: advance j, one to five ends first")
check(FIRST["test"] == 105 and FIRST["iv"] == [[2, 3], [1, 8]] and FIRST["draft"] == [[1, 3]] and FIRST["brute"] == [[1, 8]] and TOTAL_T == 800 and [p["n"] for p in PER] == list(range(1, 9)), "spoken: test 105, two to three and one to eight, one to three, eight hundred, sizes 1 to 8")
check(N2406 == 10**5 and EVERY_POINT == 10**11 and B12 > 4 * 10**6 and len(COVER5) == 3 and CP4R == {"A": 4, "B": 3, "D": 4}, "spoken: a hundred thousand, a hundred billion, over four million, three, four not three")
check(TIE[0]["x"] == 6 and EX1[TIE[1]["k"]] == [6, 8], "spoken: its minus one sits at six, where six to eight starts")
check(WANT_P[1094][2] == 1450 and WANT_P[1851][2] == 2300 and len(MATCHES) == 7, "outro: 'about fourteen fifty' (#1094) ... 'about twenty-three hundred' (#1851)")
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
print(f"open: sort {SORT_STEPS:,} steps | one pass {PAIRS:,} pairs | worst {WORST:,} checks ≈ {WORST_H:.1f} h (bound {UPPER:,})")
print(f"small: {SIX} -> {BLOCKS}; cp1 A {CP1A} B {CP1B} D {CP1D}")
print(f"reduce: trace {[(t['act'], t['endAfter']) for t in TRACE]}; proof lists {n_lists:,}")
print(f"variants: 57 -> {INS_OUT}; 986 -> {RES986}; cp2 {CP2R}")
print("stress:", FIRST, [p["bad"] for p in PER])
print(f"sweep: events {[(e['x'], e['d'], e['count']) for e in EVENTS]}; peak {PEAK}; cp4 {CP4R}; Bell(12) {B12:,}")
print(f"peak: greedy {GROUPS_OF}; 1094 load {LOAD}; 2251 {BLOOM}; 1851 {MINIV}")
print("T.word phrases checked:", nword)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
