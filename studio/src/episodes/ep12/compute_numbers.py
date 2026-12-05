#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E12 (FLOOD THE MAP) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep12\\compute_numbers.py

Recomputes every map, flood, trace, count and checkpoint answer with assertions, runs every code listing the video
shows in a fresh CPython process (each must be valid Python that solves its problem), checks each listing against an
independent oracle that does not flood (union-find for islands / areas / provinces, a minute-by-minute simulation for
the oranges, explicit word graphs for the ladder ...), checks every checkpoint option (exactly one is right), the
narration's numbers, the flashcards, the pattern card, the match cards against site/data/problems.js and
studio/src/lib/problems.ts, and every T.word phrase in scenes.tsx, then writes numbers.json next to this file
(scenes.tsx imports it for its maps, traces and code). Exit code 1 if anything disagrees.

Cells are (row, col); the neighbour order everywhere is the listings' order: down, up, right, left.
"""
import itertools
import json
import math
import random
import re
import subprocess
import sys
import time
from collections import deque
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


def strip_comments(code):
    """the listing without comments, trailing spaces and blank lines (to compare two listings)"""
    out_ = []
    for l in code.split("\n"):
        l = l.split("#")[0].rstrip()
        if l:
            out_.append(l)
    return out_


out = {}
RATE = 10**7  # simple Python steps per second (the site's Constraint Flick model)
script = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
cps = script["checkpoints"]


# --------------------------------------------------------------------------------------------------
# grid helpers + an independent oracle: union-find never floods anything
# --------------------------------------------------------------------------------------------------
def N4(r, c):
    return [(r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)]  # down, up, right, left (the listings' order)


def N8(r, c):
    return N4(r, c) + [(r + 1, c + 1), (r + 1, c - 1), (r - 1, c + 1), (r - 1, c - 1)]


def land_cells(grid, v="1"):
    return [(r, c) for r, row in enumerate(grid) for c, x in enumerate(row) if x == v]


class DSU:
    def __init__(self, items):
        self.p = {x: x for x in items}

    def find(self, x):
        while self.p[x] != x:
            self.p[x] = self.p[self.p[x]]
            x = self.p[x]
        return x

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.p[max(ra, rb)] = min(ra, rb)


def dsu_islands(grid, v="1", diag=False):
    """the islands as sets of cells, ordered by their first cell (reading order) -- by union-find"""
    cells = land_cells(grid, v)
    land = set(cells)
    d = DSU(cells)
    for (r, c) in cells:
        for nb in (N8(r, c) if diag else N4(r, c)):
            if nb in land:
                d.union((r, c), nb)
    groups = {}
    for x in cells:
        groups.setdefault(d.find(x), set()).add(x)
    return sorted(groups.values(), key=min)


def comp_grid(grid, v="1"):
    """island number (1, 2, ... in reading order of first cells) per cell, 0 = water"""
    isl = dsu_islands(grid, v)
    g = [[0] * len(grid[0]) for _ in grid]
    for k, s in enumerate(isl):
        for (r, c) in s:
            g[r][c] = k + 1
    return g


def rand_grid(rng, R, C, p=0.55, v=("0", "1")):
    return ["".join(v[1] if rng.random() < p else v[0] for _ in range(C)) for _ in range(R)]


def as_lists(grid):
    return [list(row) for row in grid]


def int_grid(grid):
    return [[int(x) for x in row] for row in grid]


# --------------------------------------------------------------------------------------------------
# 01 · THE PROBLEM -- the teaser map, LC 200, step 1 (constraints), step 2 (brute force)
# --------------------------------------------------------------------------------------------------
TEASER = [
    "0011000000001110",
    "0111100110001100",
    "0011000111000000",
    "0000000010000110",
    "1100110000001111",
    "1100111000000110",
    "0000011000110000",
    "0011000000111000",
    "0111100100000011",
    "0010000110000001",
]
t_isl = dsu_islands(TEASER)
TEASER_COUNT = len(t_isl)
check(TEASER_COUNT == 10 and len(TEASER) == 10 and all(len(r) == 16 for r in TEASER), f"teaser map 10 x 16 has {TEASER_COUNT} islands")
LC200_EX = [
    ([list("11110"), list("11010"), list("11000"), list("00000")], 1),
    ([list("11000"), list("11000"), list("00100"), list("00011")], 3),
]
for g, want in LC200_EX:
    check(len(dsu_islands(["".join(r) for r in g])) == want, f"union-find agrees with LC 200's example ({want})")

BRUTE = """def num_islands_brute(grid):
    cells = [(r, c) for r, row in enumerate(grid)
             for c, v in enumerate(row) if v == "1"]
    land = set(cells)

    def island(cell):                # search from scratch
        found, stack = {cell}, [cell]
        while stack:
            r, c = stack.pop()
            for nb in (r+1,c), (r-1,c), (r,c+1), (r,c-1):
                if nb in land and nb not in found:
                    found.add(nb)
                    stack.append(nb)
        return found

    # count the cells that come first in their island
    return sum(min(island(cell)) == cell for cell in cells)"""

ISLANDS = """def num_islands(grid):
    cells = [(r, c) for r, row in enumerate(grid)
             for c, v in enumerate(row) if v == "1"]
    land, seen, count = set(cells), set(), 0
    for start in cells:                  # reading order
        if start in seen:
            continue                     # already flooded
        count += 1                       # a new island
        seen.add(start)                  # mark when pushed
        stack = [start]
        while stack:                     # flood it
            r, c = stack.pop()
            for nb in (r+1,c), (r-1,c), (r,c+1), (r,c-1):
                if nb in land and nb not in seen:
                    seen.add(nb)         # mark when pushed
                    stack.append(nb)
    return count"""

LC200_TAIL = """
ex1 = [["1","1","1","1","0"],["1","1","0","1","0"],["1","1","0","0","0"],["0","0","0","0","0"]]
ex2 = [["1","1","0","0","0"],["1","1","0","0","0"],["0","0","1","0","0"],["0","0","0","1","1"]]
print(num_islands_brute(ex1), num_islands_brute(ex2), num_islands(ex1), num_islands(ex2))
print(num_islands([["0"]]), num_islands([["1"]]), num_islands_brute([["0", "1"]]))
"""
got, rc = run_listing(BRUTE + "\n\n" + ISLANDS, LC200_TAIL)
check(rc == 0 and got.split("\n") == ["1 3 1 3", "0 1 1"], f"LC 200 examples 1, 2 (+ tiny grids) for brute.py and islands.py ({got!r})")
num_islands_brute = load(BRUTE, "num_islands_brute")
num_islands = load(ISLANDS, "num_islands")
rng = random.Random(200)
n_rand = 0
for _ in range(4000):
    R, C = rng.randint(1, 7), rng.randint(1, 7)
    g = rand_grid(rng, R, C, rng.choice((0.35, 0.5, 0.65)))
    want = len(dsu_islands(g))
    n_rand += 1
    check(num_islands(as_lists(g)) == want == num_islands_brute(as_lists(g)), f"islands.py == brute.py == union-find on {g}")
check(n_rand >= 4000, f"{n_rand} random grids: islands.py == brute.py == union-find")

# step 1: constraints (LC 200: m, n <= 300, grid[i][j] is '0' or '1')
MMAX = 300
CELLS = MMAX * MMAX
SCAN = CELLS
CHECKS = 4 * CELLS
FLOOD_STEPS = SCAN + CHECKS
check(CELLS == 90_000 and FLOOD_STEPS == 450_000 and FLOOD_STEPS / RATE < 0.05, f"300 x 300 = {CELLS:,} cells; scan + 4 checks per cell = {FLOOD_STEPS:,} steps = {FLOOD_STEPS / RATE:.3f} s ('well under a second')")
ALL_LAND = [["1"] * MMAX for _ in range(MMAX)]
t0 = time.perf_counter()
check(num_islands(ALL_LAND) == 1, "all-land 300 x 300: one island")
t_all = time.perf_counter() - t0
CHECKER = [["1" if (r + c) % 2 == 0 else "0" for c in range(MMAX)] for r in range(MMAX)]
t0 = time.perf_counter()
n_checker = num_islands(CHECKER)
t_chk = time.perf_counter() - t0
check(n_checker == 45_000 == len(dsu_islands(["".join(r) for r in CHECKER])), f"300 x 300 checkerboard: {n_checker:,} islands (union-find agrees)")
check(max(t_all, t_chk) < 1.0, f"islands.py on 300 x 300 really runs well under a second ({t_all:.3f} s all land, {t_chk:.3f} s checkerboard)")


# the recursive flood: simulated with an explicit stack of neighbour iterators (no Python recursion here)
def recursive_depth(R, C):
    land = {(r, c) for r in range(R) for c in range(C)}
    seen = {(0, 0)}
    stack = [iter(N4(0, 0))]
    order = [(0, 0)]
    path = [(0, 0)]
    best = 1
    while stack:
        for nb in stack[-1]:
            if nb in land and nb not in seen:
                seen.add(nb)
                order.append(nb)
                stack.append(iter(N4(*nb)))
                path.append(nb)
                best = max(best, len(stack))
                break
        else:
            stack.pop()
            path.pop()
    return best, order


DEPTH, rec_order = recursive_depth(MMAX, MMAX)
check(DEPTH == CELLS == 90_000, f"a recursive flood (down first) on the all-land 300 x 300 grid goes {DEPTH:,} calls deep")
snake = [(r if c % 2 == 0 else MMAX - 1 - r, c) for c in range(MMAX) for r in range(MMAX)]
check(rec_order == snake, "...it snakes down column 0, up column 1, ... (the path the constraints beat draws)")
REC = """def flood(r, c):                         # one call per cell
    seen.add((r, c))
    for nb in (r+1,c), (r-1,c), (r,c+1), (r,c-1):
        if nb in land and nb not in seen:
            flood(*nb)"""
REC_TAIL = f"""
import sys
R = C = {MMAX}
land = {{(r, c) for r in range(R) for c in range(C)}}
seen = set()
depth = [0]
def probe(n):
    depth[0] = n
    probe(n + 1)
try:
    probe(1)
except RecursionError:
    pass
try:
    flood(0, 0)
    print("no error", len(seen))
except RecursionError:
    print("RecursionError", len(seen), sys.getrecursionlimit(), depth[0])
land = {{(0, 0), (0, 1), (1, 0), (1, 1), (3, 3)}}
seen = set()
flood(0, 0)
print(sorted(seen))
"""
got, rc = run_listing(REC, REC_TAIL)
lines_ = got.split("\n")
rec_ok = rc == 0 and len(lines_) == 2 and lines_[0].startswith("RecursionError")
if rec_ok:
    _, rseen, rlimit, rprobe = lines_[0].split()
    rseen, rlimit, rprobe = int(rseen), int(rlimit), int(rprobe)
else:
    rseen = rlimit = rprobe = -1
check(rec_ok and rlimit == 1000 and 900 <= rprobe < 1000 and rseen < 1000, f"the recursive flood dies with RecursionError on 300 x 300 (limit {rlimit}, a plain recursion reaches depth {rprobe}: 'Python stops at about a thousand')")
check(rec_ok and lines_[1] == "[(0, 0), (0, 1), (1, 0), (1, 1)]", "...and floods a small island correctly")

# step 2: brute force -- each land cell searches its island from scratch: an island of k cells costs k^2
BRUTE_STEPS = CELLS * CELLS
BRUTE_SEC = BRUTE_STEPS / RATE
check(BRUTE_STEPS == 8_100_000_000 and round(BRUTE_STEPS / 1e9) == 8 and 13 * 60 < BRUTE_SEC < 14 * 60, f"all-land 300 x 300: {CELLS:,} searches x {CELLS:,} cells = {BRUTE_STEPS:.2e} steps = {BRUTE_SEC:.0f} s ('up to eight billion', 13.5 minutes)")


def brute_visits(grid, v="1"):
    """instrumented brute force: total cells found over all searches (= sum of k^2)"""
    cells = land_cells(grid, v)
    land = set(cells)
    total = 0
    for cell in cells:
        found, stack = {cell}, [cell]
        while stack:
            r, c = stack.pop()
            for nb in N4(r, c):
                if nb in land and nb not in found:
                    found.add(nb)
                    stack.append(nb)
        total += len(found)
    return total


rng = random.Random(2)
for _ in range(500):
    g = rand_grid(rng, rng.randint(1, 6), rng.randint(1, 6))
    check(brute_visits(g) == sum(len(s) ** 2 for s in dsu_islands(g)), "brute force visits = sum of k^2 over the islands")
# the step-2 picture: a 3 x 4 map, one C-shaped island + one lone cell; every land cell searches from scratch
BMINI = ["1100", "1001", "1100"]
bm_cells = land_cells(BMINI)
bm_land = set(bm_cells)
bm_search = []
for cell in bm_cells:
    found, stack, order = {cell}, [cell], [cell]
    while stack:
        r, c = stack.pop()
        for nb in N4(r, c):
            if nb in bm_land and nb not in found:
                found.add(nb)
                order.append(nb)
                stack.append(nb)
    bm_search.append({"cell": list(cell), "order": [list(x) for x in order], "first": min(found) == cell})
check([s["first"] for s in bm_search] == [True, False, False, True, False, False] and sum(s["first"] for s in bm_search) == 2 == num_islands(as_lists(BMINI)), f"step-2 mini map: 6 searches, 2 first cells -> 2 islands ({[s['first'] for s in bm_search]})")
check(sum(len(s["order"]) for s in bm_search) == 5 * 5 + 1 == brute_visits(BMINI), "step-2 mini map: 26 cell visits (5 x 5 + 1)")
out["open"] = {
    "teaser": TEASER,
    "teaserComp": comp_grid(TEASER),
    "teaserCount": TEASER_COUNT,
    "mmax": MMAX,
    "cells": CELLS,
    "checks": CHECKS,
    "floodSteps": FLOOD_STEPS,
    "floodSec": FLOOD_STEPS / RATE,
    "depth": DEPTH,
    "limit": rlimit,
    "bruteSteps": BRUTE_STEPS,
    "bruteSec": BRUTE_SEC,
    "bruteCode": BRUTE,
    "recCode": REC,
    "bmini": BMINI,
    "bminiSearch": bm_search,
}

# --------------------------------------------------------------------------------------------------
# 02 · SMALL CASES -- the 4 x 5 map: cp1, why five, the brute force's waste (step 3)
# --------------------------------------------------------------------------------------------------
M = ["11001", "11011", "00100", "10011"]
m_isl = dsu_islands(M)
SIZES = [len(s) for s in m_isl]
FIRSTS = [min(s) for s in m_isl]
check(SIZES == [4, 3, 1, 1, 2] and FIRSTS == [(0, 0), (0, 4), (2, 2), (3, 0), (3, 3)], f"the 4 x 5 map: islands of {SIZES} cells, first cells {FIRSTS}")
DIAG = len(dsu_islands(M, diag=True))
LAND_N = len(land_cells(M))
NO_SINGLES = sum(1 for s in m_isl if len(s) > 1)
check(DIAG == 2 and LAND_N == 11 and NO_SINGLES == 3, f"joining at corners -> {DIAG}; skipping single cells -> {NO_SINGLES}; land cells {LAND_N}")
MID = (2, 2)
corner = [nb for nb in N8(*MID)[4:] if nb in set(land_cells(M))]
check(sorted(corner) == [(1, 1), (1, 3), (3, 3)] and all(nb not in set(land_cells(M)) for nb in N4(*MID)), "the middle cell touches three islands, only at corners (no up/down/left/right land)")
check(len({comp_grid(M)[r][c] for r, c in corner}) == 3, "...three different islands")
CP1 = cps["cp1"]
cp1_vals = [int(o) for o in CP1["options"]]
check(cp1_vals == [DIAG, NO_SINGLES, len(m_isl), LAND_N] == [2, 3, 5, 11], f"cp1 options = corners / no singles / the count / every land cell ({cp1_vals})")
check([v == num_islands(as_lists(M)) for v in cp1_vals] == [False, False, True, False] and CP1["answer"] == 2, "cp1: exactly one option (C, 5) is the number of islands")
check(CP1["code"] == "\n".join(" ".join(r) for r in M), "cp1 card shows the map")
VISITS = brute_visits(M)
check(VISITS == 31 == sum(k * k for k in SIZES) and [k * k for k in SIZES] == [16, 9, 1, 1, 4], f"brute force on the map: {VISITS} cell visits (16 + 9 + 1 + 1 + 4) for {LAND_N} land cells")
SQ = sorted(m_isl[0])
m_landset = set(land_cells(M))
square_search = []
for cell in SQ:
    found, stack, order = {cell}, [cell], [cell]
    while stack:
        r, c = stack.pop()
        for nb in N4(r, c):
            if nb in m_landset and nb not in found:
                found.add(nb)
                order.append(nb)
                stack.append(nb)
    square_search.append([list(x) for x in order])
check(len(square_search) == 4 and all(len(o) == 4 for o in square_search) and [o[0] for o in square_search] == [[0, 0], [0, 1], [1, 0], [1, 1]], "the square is searched 4 times, 4 cells each (16 visits)")
REPEATS = VISITS - LAND_N
check(REPEATS == 20, f"{REPEATS} of the {VISITS} visits are repeats (wasted work)")
out["small"] = {"squareSearch": square_search, "repeats": REPEATS, "grid": M, "comp": comp_grid(M), "sizes": SIZES, "firsts": [list(x) for x in FIRSTS], "diag": DIAG, "noSingles": NO_SINGLES, "land": LAND_N, "mid": list(MID), "corner": [list(x) for x in sorted(corner)], "visits": VISITS, "cp1": cp1_vals}

# --------------------------------------------------------------------------------------------------
# 03 · FLOOD -- grid = graph; islands.py traced on the map (step 4)
# --------------------------------------------------------------------------------------------------
m_land = set(land_cells(M))
EDGES = sorted({tuple(sorted([(r, c), nb])) for (r, c) in m_land for nb in N4(r, c) if nb in m_land})
check(len(EDGES) == 7 and ((0, 0), (0, 1)) in EDGES and ((1, 0), (1, 1)) in EDGES, f"the map as a graph: {len(EDGES)} edges (the square is a 4-cycle)")
ADJ00 = [nb for nb in N4(0, 0) if nb in m_land]
check(ADJ00 == [(1, 0), (0, 1)], f"(0, 0)'s neighbours in the graph: {ADJ00}")


def trace_islands(grid, v="1"):
    """islands.py, step by step (same order as the listing):
    scan {cell, seen}  count {n, cell}  push {cell}  pop {cell}  skip {cell, nb} (a land neighbour already marked)
    every step records the stack after it"""
    cells = land_cells(grid, v)
    land, seen, count, steps = set(cells), set(), 0, []
    for start in cells:
        steps.append({"k": "scan", "cell": list(start), "seen": start in seen, "stack": []})
        if start in seen:
            continue
        count += 1
        steps.append({"k": "count", "n": count, "cell": list(start), "stack": []})
        seen.add(start)
        stack = [start]
        steps.append({"k": "push", "cell": list(start), "stack": [list(x) for x in stack]})
        while stack:
            r, c = stack.pop()
            steps.append({"k": "pop", "cell": [r, c], "stack": [list(x) for x in stack]})
            for nb in N4(r, c):
                if nb in land and nb not in seen:
                    seen.add(nb)
                    stack.append(nb)
                    steps.append({"k": "push", "cell": list(nb), "by": [r, c], "stack": [list(x) for x in stack]})
                elif nb in land:
                    steps.append({"k": "skip", "cell": [r, c], "nb": list(nb), "stack": [list(x) for x in stack]})
    return count, steps


m_count, FTRACE = trace_islands(M)
check(m_count == 5 == num_islands(as_lists(M)), "the trace counts 5, like islands.py")
first_isl = []
for s in FTRACE:
    if s["k"] == "count" and s["n"] == 2:
        break
    first_isl.append((s["k"], tuple(s["cell"]), tuple(s["nb"]) if "nb" in s else None, [tuple(x) for x in s["stack"]]))
want_first = [
    ("scan", (0, 0), None, []),
    ("count", (0, 0), None, []),
    ("push", (0, 0), None, [(0, 0)]),
    ("pop", (0, 0), None, []),
    ("push", (1, 0), None, [(1, 0)]),
    ("push", (0, 1), None, [(1, 0), (0, 1)]),
    ("pop", (0, 1), None, [(1, 0)]),
    ("push", (1, 1), None, [(1, 0), (1, 1)]),
    ("skip", (0, 1), (0, 0), [(1, 0), (1, 1)]),
    ("pop", (1, 1), None, [(1, 0)]),
    ("skip", (1, 1), (0, 1), [(1, 0)]),
    ("skip", (1, 1), (1, 0), [(1, 0)]),
    ("pop", (1, 0), None, []),
    ("skip", (1, 0), (0, 0), []),
    ("skip", (1, 0), (1, 1), []),
    ("scan", (0, 1), None, []),
    ("scan", (0, 4), None, []),
]
check(first_isl == want_first, f"the square's flood: push (0,0); pop it, push (1,0), (0,1); pop (0,1), push (1,1); pop (1,1): its LEFT neighbour (1,0) is already marked -> skipped; pop (1,0) ({first_isl})")
check(("skip", (1, 1), (1, 0), [(1, 0)]) in first_isl and N4(1, 1)[3] == (1, 0), "'when the bottom-right cell is popped, its left neighbour is already marked, so it's skipped'")
scans = [s for s in FTRACE if s["k"] == "scan"]
check([tuple(s["cell"]) for s in scans] == land_cells(M) and sum(1 for s in scans if s["seen"]) == LAND_N - 5, f"the scan meets all {LAND_N} land cells; {LAND_N - 5} are already marked and skipped")
check(max(len(s["stack"]) for s in FTRACE) == 2, "the stack never holds more than 2 cells on this map")
out["flood"] = {"code": ISLANDS, "edges": [[list(a), list(b)] for a, b in EDGES], "adj00": [list(x) for x in ADJ00], "trace": FTRACE, "count": m_count}

# --------------------------------------------------------------------------------------------------
# 04 · PROVE IT -- counted once; pushes <= cells (cp2); the totals (step 5)
# --------------------------------------------------------------------------------------------------


def instrumented(grid, v="1", marks=True, cap=None):
    """islands.py counting pushes per cell, pops and neighbour checks; marks=False forgets the marks (with a cap)"""
    cells = land_cells(grid, v)
    land, seen, count = set(cells), set(), 0
    pushes, pops, checks_ = {}, 0, 0
    for start in cells:
        if start in seen:
            continue
        count += 1
        seen.add(start)
        stack = [start]
        pushes[start] = pushes.get(start, 0) + 1
        while stack:
            r, c = stack.pop()
            pops += 1
            if cap and pops > cap:
                return None
            for nb in N4(r, c):
                checks_ += 1
                if nb in land and (nb not in seen or not marks):
                    if marks:
                        seen.add(nb)
                    stack.append(nb)
                    pushes[nb] = pushes.get(nb, 0) + 1
    return {"count": count, "pushes": pushes, "pops": pops, "checks": checks_}


rng = random.Random(5)
for _ in range(3000):
    g = rand_grid(rng, rng.randint(1, 8), rng.randint(1, 8))
    st = instrumented(g)
    nl = len(land_cells(g))
    check(sum(st["pushes"].values()) == nl == st["pops"] and max(st["pushes"].values(), default=0) <= 1 and st["checks"] == 4 * nl, "every land cell pushed exactly once (all floods together); 4 checks per pop")
    # counted once: each flood marks exactly one island (the union-find one)
for g in (M, TEASER):
    cells = land_cells(g)
    seen = set()
    for s in dsu_islands(g):
        check(min(s) not in seen, "each island's first cell is unmarked when the scan meets it")
        seen |= s
FLOOD_ALL = instrumented(ALL_LAND)
check(FLOOD_ALL["count"] == 1 and FLOOD_ALL["pops"] == CELLS, f"one flood can cover all {CELLS:,} cells (D is false)")
check(n_checker == 45_000, "a grid can hold 45,000 islands (C is false)")
NOMARK = instrumented(["11"], marks=False, cap=10_000)
check(NOMARK is None, "without marks, two land cells push each other forever (A -- four neighbours -- is not the reason)")
check(all(len([nb for nb in N4(r, c) if 0 <= nb[0] < MMAX and 0 <= nb[1] < MMAX]) <= 4 for r in (0, 5, 299) for c in (0, 7, 299)), "A is a true statement (at most four neighbours) ...")
CP2 = cps["cp2"]
cp2_ok = {"A": NOMARK is not None, "B": True, "C": n_checker < 100, "D": FLOOD_ALL["pops"] < 100}
check(cp2_ok == {"A": False, "B": True, "C": False, "D": False} and CP2["answer"] == 1 and CP2["options"][1].startswith("Marks never come off"), f"cp2: only B explains it ({cp2_ok})")
check("45,000 islands" in CP2["explain"] and "90,000 cells" in CP2["explain"], "cp2 explanation numbers")
PUSH_MAX = CELLS
CHECK_MAX = 4 * CELLS
check(CHECK_MAX == 360_000 and BRUTE_STEPS / CHECK_MAX == 22_500, f"at most {PUSH_MAX:,} pushes and {CHECK_MAX:,} checks vs the brute force's {BRUTE_STEPS:.1e} ({BRUTE_STEPS / CHECK_MAX:,.0f}x)")
CB8 = ["".join("1" if (r + c) % 2 == 0 else "0" for c in range(8)) for r in range(6)]
check(num_islands(as_lists(CB8)) == 24 == len(dsu_islands(CB8)), "the 6 x 8 checkerboard thumbnail: 24 islands, one flood each")
out["prove"] = {"cb8": CB8, "cb8Count": 24, "pushMax": PUSH_MAX, "checkMax": CHECK_MAX, "checker": n_checker, "floodAll": FLOOD_ALL["pops"], "ratio": BRUTE_STEPS / CHECK_MAX}

# --------------------------------------------------------------------------------------------------
# 05 · LAYERS -- swap the stack for a queue (BFS rings); LC 994 with two sources (cp3) (step 6)
# --------------------------------------------------------------------------------------------------
RINGS = """from collections import deque

def rings(start, land):              # BFS from one cell
    dist = {start: 0}                # marked when pushed
    q = deque([start])
    while q:
        r, c = q.popleft()           # the oldest cell first
        for nb in (r+1,c), (r-1,c), (r,c+1), (r,c-1):
            if nb in land and nb not in dist:
                dist[nb] = dist[(r, c)] + 1
                q.append(nb)
    return dist"""
rings = load(RINGS, "rings")


def shortest_brute(start, land):
    """distances by relaxing every edge until nothing changes (Bellman-Ford style, no queue)"""
    d = {x: math.inf for x in land}
    d[start] = 0
    changed = True
    while changed:
        changed = False
        for (r, c) in land:
            for nb in N4(r, c):
                if nb in land and d[(r, c)] + 1 < d[nb]:
                    d[nb] = d[(r, c)] + 1
                    changed = True
    return {x: v for x, v in d.items() if v < math.inf}


rng = random.Random(6)
for _ in range(1500):
    g = rand_grid(rng, rng.randint(1, 7), rng.randint(1, 7), 0.7)
    cells = land_cells(g)
    if not cells:
        continue
    land = set(cells)
    s = rng.choice(cells)
    d = rings(s, land)
    check(d == shortest_brute(s, land), f"BFS ring = shortest distance on {g} from {s}")
    isl = next(x for x in dsu_islands(g) if s in x)
    check(set(d) == isl, "BFS marks exactly the same cells as the flood (the island)")
OPEN = ["1111111", "1001011", "1111011", "1010001", "1111111"]
OPEN_START = (2, 3)
o_land = set(land_cells(OPEN))
check(OPEN_START in o_land, "the BFS start is land")
o_dist = rings(OPEN_START, o_land)
check(set(o_dist) == o_land, "BFS from the start reaches every land cell of the open map")
o_max = max(o_dist.values())
o_ring_sizes = [sum(1 for v in o_dist.values() if v == k) for k in range(o_max + 1)]
check(o_max == 8 and o_ring_sizes[0] == 1 and sum(o_ring_sizes) == len(o_land), f"rings 0..{o_max}: {o_ring_sizes} cells")
# the queue holds one ring, then the next: distances along the pop order never decrease, and differ by <= 1
q_order, dq, seen_ = [], deque([OPEN_START]), {OPEN_START}
while dq:
    x = dq.popleft()
    q_order.append(x)
    for nb in N4(*x):
        if nb in o_land and nb not in seen_:
            seen_.add(nb)
            dq.append(nb)
check(all(o_dist[a] <= o_dist[b] <= o_dist[a] + 1 for a, b in zip(q_order, q_order[1:])), "BFS pops ring 0, then ring 1, then ring 2 ...")
par, dq2 = {OPEN_START: None}, deque([OPEN_START])
while dq2:
    x = dq2.popleft()
    for nb in N4(*x):
        if nb in o_land and nb not in par:
            par[nb] = x
            dq2.append(nb)
FAR = max(sorted(o_dist), key=lambda x: o_dist[x])
far_path = [FAR]
while par[far_path[-1]] is not None:
    far_path.append(par[far_path[-1]])
far_path.reverse()
check(o_dist[FAR] == o_max and len(far_path) == o_max + 1 and all(abs(a[0] - b[0]) + abs(a[1] - b[1]) == 1 and b in o_land for a, b in zip(far_path, far_path[1:])), f"a shortest path of {o_max} steps to the farthest cell {FAR}")
o_grid = [[o_dist.get((r, c), -1) for c in range(len(OPEN[0]))] for r in range(len(OPEN))]

ORANGES = """from collections import deque

def oranges_rotting(grid):
    state = {(r, c): v for r, row in enumerate(grid)
             for c, v in enumerate(row) if v}
    q = deque(cell for cell, v in state.items() if v == 2)
    fresh = sum(v == 1 for v in state.values())
    minutes = 0
    while q and fresh:
        minutes += 1                 # one round = one minute
        for _ in range(len(q)):
            r, c = q.popleft()
            for nb in (r+1,c), (r-1,c), (r,c+1), (r,c-1):
                if state.get(nb) == 1:
                    state[nb] = 2    # rots when pushed
                    fresh -= 1
                    q.append(nb)
    return minutes if fresh == 0 else -1"""
LC994_TAIL = """
print(oranges_rotting([[2,1,1],[1,1,0],[0,1,1]]), oranges_rotting([[2,1,1],[0,1,1],[1,0,1]]), oranges_rotting([[0,2]]))
print(oranges_rotting([[2,1,1,1],[1,1,1,1],[1,1,1,2]]), oranges_rotting([[1]]), oranges_rotting([[0]]))
"""
got, rc = run_listing(ORANGES, LC994_TAIL)
check(rc == 0 and got.split("\n") == ["4 -1 0", "2 -1 0"], f"LC 994 examples 1-3 -> 4, -1, 0 (+ the two-source grid -> 2) ({got!r})")
oranges = load(ORANGES, "oranges_rotting")


def rot_sim(grid):
    """minute by minute, on copies of the grid: every fresh orange next to a rotten one rots (no queue)"""
    g = [row[:] for row in grid]
    t = 0
    while True:
        if not any(v == 1 for row in g for v in row):
            return t
        new = [row[:] for row in g]
        changed = False
        for r, row in enumerate(g):
            for c, v in enumerate(row):
                if v == 1 and any(0 <= a < len(g) and 0 <= b < len(row) and g[a][b] == 2 for a, b in N4(r, c)):
                    new[r][c] = 2
                    changed = True
        if not changed:
            return -1
        g = new
        t += 1


rng = random.Random(994)
n994 = 0
for _ in range(3000):
    R, C = rng.randint(1, 6), rng.randint(1, 6)
    g = [[rng.choice((0, 1, 1, 1, 2)) for _ in range(C)] for _ in range(R)]
    n994 += 1
    check(oranges([row[:] for row in g]) == rot_sim(g), f"994: oranges.py == minute-by-minute simulation on {g}")
check(n994 >= 3000, f"{n994} random orange grids")
CP3G = [[2, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 2]]


def minute_of(grid):
    """multi-source BFS minute per cell (-1 water / never), as a grid"""
    R, C = len(grid), len(grid[0])
    srcs = [(r, c) for r in range(R) for c in range(C) if grid[r][c] == 2]
    d = {s: 0 for s in srcs}
    q = deque(srcs)
    while q:
        x = q.popleft()
        for nb in N4(*x):
            if 0 <= nb[0] < R and 0 <= nb[1] < C and grid[nb[0]][nb[1]] == 1 and nb not in d:
                d[nb] = d[x] + 1
                q.append(nb)
    return [[d.get((r, c), -1) for c in range(C)] for r in range(R)]


cp3_min = minute_of(CP3G)
MULTI = oranges([row[:] for row in CP3G])
check(MULTI == 2 == rot_sim(CP3G) == max(max(r) for r in cp3_min), f"cp3 grid: both rotten oranges spread at once -> {MULTI} minutes")
ring1 = sorted((r, c) for r in range(3) for c in range(4) if cp3_min[r][c] == 1)
ring2 = sorted((r, c) for r in range(3) for c in range(4) if cp3_min[r][c] == 2)
check(len(ring1) == 4 and len(ring2) == 6, f"minute 1 rots {len(ring1)} oranges, minute 2 the other {len(ring2)}")
one_corner = [[2 if (r, c) == (0, 0) else (1 if v else 0) for c, v in enumerate(row)] for r, row in enumerate(CP3G)]
alone = minute_of([[2 if (r, c) == (0, 0) else 0 if v == 0 else 1 for c, v in enumerate(row)] for r, row in enumerate(CP3G)])
SINGLE = max(alone[r][c] for r in range(3) for c in range(4) if CP3G[r][c] == 1)
check(SINGLE == 4, f"the top-left orange alone (the other one not spreading): the farthest fresh orange rots at minute {SINGLE}")
alone_br = minute_of([[2 if (r, c) == (2, 3) else 0 if v == 0 else 1 for c, v in enumerate(row)] for r, row in enumerate(CP3G)])
check(max(alone_br[r][c] for r in range(3) for c in range(4) if CP3G[r][c] == 1) == 4, "...the bottom-right one alone: 4 too ('one corner alone would take four')")
WALK = abs(2 - 0) + abs(3 - 0)
check(WALK == 5 and alone[2][3] == 5, "the walk from one rotten orange to the other: 5 steps")
CP3 = cps["cp3"]
cp3_vals = [int(o) for o in CP3["options"]]
check(cp3_vals == [MULTI, MULTI + 1, SINGLE, WALK] == [2, 3, 4, 5], f"cp3 options = the answer / minute zero counted / one corner alone / the walk between ({cp3_vals})")
check([v == rot_sim(CP3G) for v in cp3_vals] == [True, False, False, False] and CP3["answer"] == 0, "cp3: exactly one option (A, 2) is right")
check(CP3["code"] == "\n".join(" ".join(str(v) for v in row) for row in CP3G), "cp3 card shows the grid")
# the rule, demonstrated on two small strips (not the checkpoint grid): one finishes, one never can
RULE_A = [[2, 1, 1, 1]]
RULE_B = [[2, 1, 0, 1]]
check(oranges([r[:] for r in RULE_A]) == 3 == rot_sim(RULE_A) and minute_of(RULE_A) == [[0, 1, 2, 3]], "rule demo A: [2, 1, 1, 1] rots one orange a minute -> 3 minutes")
check(oranges([r[:] for r in RULE_B]) == -1 == rot_sim(RULE_B) and minute_of(RULE_B) == [[0, 1, -1, -1]], "rule demo B: [2, 1, 0, 1] -> the last orange is walled off -> -1")
EX2 = [[2, 1, 1], [0, 1, 1], [1, 0, 1]]
ex2_min = minute_of(EX2)
cut_off = [(r, c) for r in range(3) for c in range(3) if EX2[r][c] == 1 and ex2_min[r][c] == -1]
check(cut_off == [(2, 0)] and oranges([row[:] for row in EX2]) == -1, "LC 994 example 2: the orange at (2, 0) is cut off -> -1")
EX1 = [[2, 1, 1], [1, 1, 0], [0, 1, 1]]
check(max(max(r) for r in minute_of(EX1)) == 4 == oranges([row[:] for row in EX1]), "LC 994 example 1: 4 minutes")
OL = ORANGES.split("\n")
check(OL[5].strip().startswith("q = deque(cell for cell, v in state.items() if v == 2)") and OL[9].strip().startswith("minutes += 1") and OL[17].strip() == "return minutes if fresh == 0 else -1", "oranges.py: line 6 every rotten orange first, line 10 one round = one minute, line 18 -1 if fresh is left")
out["layers"] = {
    "ringsCode": RINGS,
    "open": OPEN,
    "start": list(OPEN_START),
    "dist": o_grid,
    "maxDist": o_max,
    "ringSizes": o_ring_sizes,
    "qOrder": [list(x) for x in q_order],
    "far": list(FAR),
    "farPath": [list(x) for x in far_path],
    "orangesCode": ORANGES,
    "cp3": CP3G,
    "cp3Min": cp3_min,
    "alone": alone,
    "multi": MULTI,
    "single": SINGLE,
    "walk": WALK,
    "ruleA": RULE_A,
    "ruleAMin": minute_of(RULE_A),
    "ruleB": RULE_B,
    "ruleBMin": minute_of(RULE_B),
    "ex2": EX2,
    "ex2Min": ex2_min,
    "cutOff": [list(x) for x in cut_off],
}

# --------------------------------------------------------------------------------------------------
# 06 · ONE FLOOD, MANY MAPS -- 547, 133, 130, 417, 127 (step 6)
# --------------------------------------------------------------------------------------------------
PROVINCES = """def find_circle_num(is_connected):
    n, seen, count = len(is_connected), set(), 0
    for start in range(n):
        if start in seen:
            continue
        count += 1                       # a new province
        seen.add(start)
        stack = [start]
        while stack:
            i = stack.pop()
            for j in range(n):
                if is_connected[i][j] and j not in seen:
                    seen.add(j)
                    stack.append(j)
    return count"""
got, rc = run_listing(PROVINCES, "print(find_circle_num([[1,1,0],[1,1,0],[0,0,1]]), find_circle_num([[1,0,0],[0,1,0],[0,0,1]]))")
check(rc == 0 and got == "2 3", f"LC 547 examples -> 2, 3 ({got!r})")
provinces = load(PROVINCES, "find_circle_num")
rng = random.Random(547)
for _ in range(2000):
    n = rng.randint(1, 8)
    mtx = [[1 if i == j else 0 for j in range(n)] for i in range(n)]
    for i in range(n):
        for j in range(i + 1, n):
            if rng.random() < 0.3:
                mtx[i][j] = mtx[j][i] = 1
    d = DSU(range(n))
    for i in range(n):
        for j in range(n):
            if mtx[i][j]:
                d.union(i, j)
    check(provinces(mtx) == len({d.find(i) for i in range(n)}), f"547 == union-find on {mtx}")
P547 = [[1, 1, 0], [1, 1, 0], [0, 0, 1]]
CLONE = """def clone_graph(node):
    if not node:
        return None
    copy = {node: Node(node.val)}        # old -> new: the marks
    stack = [node]
    while stack:
        old = stack.pop()
        for nb in old.neighbors:
            if nb not in copy:
                copy[nb] = Node(nb.val)  # marked when pushed
                stack.append(nb)
            copy[old].neighbors.append(copy[nb])
    return copy[node]"""
NODE = """class Node:
    def __init__(self, val=0, neighbors=None):
        self.val, self.neighbors = val, neighbors if neighbors is not None else []"""
cl_ns = {}
exec(NODE + "\n" + CLONE, cl_ns)
Node, clone_graph = cl_ns["Node"], cl_ns["clone_graph"]


def build_graph(adj):
    nodes = [Node(i + 1) for i in range(len(adj))]
    for i, nbs in enumerate(adj):
        nodes[i].neighbors = [nodes[j - 1] for j in nbs]
    return nodes[0] if nodes else None


def walk_graph(node):
    """adjacency list (1-based values) reachable from node, and the set of node ids"""
    if not node:
        return [], set()
    seen, order = {id(node): node}, [node]
    for x in order:
        for nb in x.neighbors:
            if id(nb) not in seen:
                seen[id(nb)] = nb
                order.append(nb)
    by_val = sorted(order, key=lambda x: x.val)
    return [[nb.val for nb in x.neighbors] for x in by_val], set(seen)


ADJ133 = [[2, 4], [1, 3], [2, 4], [1, 3]]
src = build_graph(ADJ133)
cp_ = clone_graph(src)
a1, ids1 = walk_graph(src)
a2, ids2 = walk_graph(cp_)
check(a1 == a2 == ADJ133 and not (ids1 & ids2) and cp_ is not src, "LC 133 example 1: the clone has the same adjacency list and shares no node")
check(walk_graph(clone_graph(build_graph([[]])))[0] == [[]] and clone_graph(None) is None, "LC 133 examples 2, 3: [[]] -> [[]], [] -> []")
rng = random.Random(133)
for _ in range(1500):
    n = rng.randint(1, 8)
    adj = [set() for _ in range(n)]
    for v in range(1, n):  # connected: a random tree, plus random extra edges
        u = rng.randrange(v)
        adj[u].add(v + 1)
        adj[v].add(u + 1)
    for _ in range(rng.randint(0, n)):
        u, v = rng.sample(range(n), 2) if n > 1 else (0, 0)
        if u != v:
            adj[u].add(v + 1)
            adj[v].add(u + 1)
    adjl = [sorted(s) for s in adj]
    g0 = build_graph(adjl)
    c0 = clone_graph(g0)
    w1, i1 = walk_graph(g0)
    w2, i2 = walk_graph(c0)
    check(w1 == w2 == adjl and not (i1 & i2), f"133: deep copy, same lists, no shared node on {adjl}")
# the clone's order on the example (the scene builds the copies in this order)
order133, copy_ = [], {1: True}
st_ = [1]
while st_:
    o = st_.pop()
    order133.append(o)
    for nb in ADJ133[o - 1]:
        if nb not in copy_:
            copy_[nb] = True
            st_.append(nb)
made133, mk, st2 = [1], {1}, [1]
while st2:
    o2 = st2.pop()
    for nb in ADJ133[o2 - 1]:
        if nb not in mk:
            mk.add(nb)
            made133.append(nb)
            st2.append(nb)
check(made133 == [1, 2, 4, 3], f"copies are made in the order {made133} (1, then 2 and 4 when 1 is popped, then 3)")
check(order133 == [1, 4, 3, 2], f"clone order on the 4-cycle: copies made for 1, then 2 and 4 when pushed; popped 1, 4, 3, 2 ({order133})")

B130 = [["X", "X", "X", "X"], ["X", "O", "O", "X"], ["X", "X", "O", "X"], ["X", "O", "X", "X"]]
W130 = [["X", "X", "X", "X"], ["X", "X", "X", "X"], ["X", "X", "X", "X"], ["X", "O", "X", "X"]]


def surround(board):
    """flood inward from every border O; the O's it never reaches are captured"""
    R, C = len(board), len(board[0])
    stack = [(r, c) for r in range(R) for c in range(C) if board[r][c] == "O" and (r in (0, R - 1) or c in (0, C - 1))]
    safe = set(stack)
    while stack:
        r, c = stack.pop()
        for a, b in N4(r, c):
            if 0 <= a < R and 0 <= b < C and board[a][b] == "O" and (a, b) not in safe:
                safe.add((a, b))
                stack.append((a, b))
    res = [["X" if v == "O" and (r, c) not in safe else v for c, v in enumerate(row)] for r, row in enumerate(board)]
    return res, safe


def surround_brute(board):
    """an O survives iff some path of O's reaches the border (searched separately from every O)"""
    R, C = len(board), len(board[0])
    res = [row[:] for row in board]
    for r0 in range(R):
        for c0 in range(C):
            if board[r0][c0] != "O":
                continue
            seen, stack, edge = {(r0, c0)}, [(r0, c0)], False
            while stack:
                r, c = stack.pop()
                if r in (0, R - 1) or c in (0, C - 1):
                    edge = True
                for a, b in N4(r, c):
                    if 0 <= a < R and 0 <= b < C and board[a][b] == "O" and (a, b) not in seen:
                        seen.add((a, b))
                        stack.append((a, b))
            if not edge:
                res[r0][c0] = "X"
    return res


r130, safe130 = surround(B130)
check(r130 == W130 == surround_brute(B130) and sorted(safe130) == [(3, 1)], "LC 130 example 1: only the border O at (3, 1) is safe; the other three are captured")
check(surround([["X"]])[0] == [["X"]], "LC 130 example 2")
rng = random.Random(130)
for _ in range(2000):
    R, C = rng.randint(1, 6), rng.randint(1, 6)
    bd = [[rng.choice("XO") for _ in range(C)] for _ in range(R)]
    check(surround(bd)[0] == surround_brute(bd), f"130 border flood == per-O search on {bd}")
CAPTURED = sorted((r, c) for r in range(4) for c in range(4) if B130[r][c] == "O" and (r, c) not in safe130)
check(CAPTURED == [(1, 1), (1, 2), (2, 2)], f"captured: {CAPTURED}")

H417 = [[1, 2, 2, 3, 5], [3, 2, 3, 4, 4], [2, 4, 5, 3, 1], [6, 7, 1, 4, 5], [5, 1, 1, 2, 4]]
W417 = [[0, 4], [1, 3], [1, 4], [2, 2], [3, 0], [3, 1], [4, 0]]


def climb(h, starts):
    """every cell an ocean reaches, flooding uphill (to a neighbour at least as high)"""
    R, C = len(h), len(h[0])
    seen, stack = set(starts), list(starts)
    while stack:
        r, c = stack.pop()
        for a, b in N4(r, c):
            if 0 <= a < R and 0 <= b < C and (a, b) not in seen and h[a][b] >= h[r][c]:
                seen.add((a, b))
                stack.append((a, b))
    return seen


def pacific_atlantic(h):
    R, C = len(h), len(h[0])
    pac = climb(h, [(0, c) for c in range(C)] + [(r, 0) for r in range(R)])
    atl = climb(h, [(R - 1, c) for c in range(C)] + [(r, C - 1) for r in range(R)])
    return pac, atl, sorted([r, c] for r, c in pac & atl)


def pa_brute(h):
    """from every cell, flow downhill (to a neighbour no higher) and see which oceans it reaches"""
    R, C = len(h), len(h[0])
    res = []
    for r0 in range(R):
        for c0 in range(C):
            seen, stack, p, a_ = {(r0, c0)}, [(r0, c0)], False, False
            while stack:
                r, c = stack.pop()
                p |= r == 0 or c == 0
                a_ |= r == R - 1 or c == C - 1
                for a, b in N4(r, c):
                    if 0 <= a < R and 0 <= b < C and (a, b) not in seen and h[a][b] <= h[r][c]:
                        seen.add((a, b))
                        stack.append((a, b))
            if p and a_:
                res.append([r0, c0])
    return res


PAC, ATL, BOTH = pacific_atlantic(H417)
check(BOTH == W417 == pa_brute(H417), f"LC 417 example 1: {len(BOTH)} cells reach both oceans")
check(pacific_atlantic([[1]])[2] == [[0, 0]], "LC 417 example 2")
rng = random.Random(417)
for _ in range(1500):
    R, C = rng.randint(1, 6), rng.randint(1, 6)
    h = [[rng.randint(0, 4) for _ in range(C)] for _ in range(R)]
    check(pacific_atlantic(h)[2] == pa_brute(h), f"417 reverse floods == per-cell downhill search on {h}")

LADDER = """from collections import deque

def ladder_length(begin, end, word_list):
    words = set(word_list)
    dist, q = {begin: 1}, deque([begin])
    while q:
        w = q.popleft()
        if w == end:
            return dist[w]                 # words in the chain
        for i in range(len(w)):
            for ch in "abcdefghijklmnopqrstuvwxyz":
                nxt = w[:i] + ch + w[i + 1:]
                if nxt in words and nxt not in dist:
                    dist[nxt] = dist[w] + 1
                    q.append(nxt)
    return 0"""
got, rc = run_listing(LADDER, 'print(ladder_length("hit", "cog", ["hot","dot","dog","lot","log","cog"]), ladder_length("hit", "cog", ["hot","dot","dog","lot","log"]))')
check(rc == 0 and got == "5 0", f"LC 127 examples -> 5, 0 ({got!r})")
ladder = load(LADDER, "ladder_length")
W127 = ["hot", "dot", "dog", "lot", "log", "cog"]


def ladder_brute(begin, end, wl):
    """explicit graph: compare every pair of words letter by letter, then BFS layer by layer on the edge list"""
    nodes = [begin] + [w for w in dict.fromkeys(wl) if w != begin]
    if end not in wl:
        return 0
    adj = {a: [b for b in nodes if sum(x != y for x, y in zip(a, b)) == 1] for a in nodes}
    layer, seen, k = [begin], {begin}, 1
    while layer:
        if end in layer:
            return k
        nxt = []
        for a in layer:
            for b in adj[a]:
                if b not in seen and b != begin:
                    seen.add(b)
                    nxt.append(b)
        layer, k = nxt, k + 1
    return 0


rng = random.Random(127)
n127 = 0
for _ in range(1500):
    L = rng.randint(1, 3)
    alpha_ = "abc"
    wl = ["".join(rng.choice(alpha_) for _ in range(L)) for _ in range(rng.randint(1, 8))]
    b = "".join(rng.choice(alpha_) for _ in range(L))
    e = rng.choice(wl)
    if b == e:
        continue
    n127 += 1
    check(ladder(b, e, wl) == ladder_brute(b, e, wl), f"127 BFS == explicit-graph BFS on {b} -> {e} {wl}")
check(n127 >= 1000, f"{n127} random ladders")
lay127, dq = {"hit": 1}, deque(["hit"])
while dq:
    w = dq.popleft()
    for i in range(3):
        for ch in "abcdefghijklmnopqrstuvwxyz":
            nx = w[:i] + ch + w[i + 1 :]
            if nx in W127 and nx not in lay127:
                lay127[nx] = lay127[w] + 1
                dq.append(nx)
LAYERS127 = [[w for w in ["hit"] + W127 if lay127.get(w) == k] for k in range(1, 6)]
check(LAYERS127 == [["hit"], ["hot"], ["dot", "lot"], ["dog", "log"], ["cog"]], f"127 layers: {LAYERS127}")
ALLW = ["hit"] + W127
EDGES127 = [[a, b] for i, a in enumerate(ALLW) for b in ALLW[i + 1 :] if sum(x != y for x, y in zip(a, b)) == 1]
check(len(EDGES127) == 9 and ["hit", "hot"] in EDGES127 and ["dog", "cog"] in EDGES127 and ["log", "cog"] in EDGES127, f"127: {len(EDGES127)} one-letter edges {EDGES127}")
out["template"] = {
    "p547": P547,
    "provincesCode": PROVINCES,
    "adj133": ADJ133,
    "order133": order133,
    "made133": made133,
    "edges127": EDGES127,
    "cloneCode": CLONE,
    "b130": B130,
    "w130": W130,
    "safe130": [list(x) for x in sorted(safe130)],
    "captured": [list(x) for x in CAPTURED],
    "h417": H417,
    "pac": [list(x) for x in sorted(PAC)],
    "atl": [list(x) for x in sorted(ATL)],
    "both": BOTH,
    "words127": W127,
    "layers127": LAYERS127,
    "ladderCode": LADDER,
}

# --------------------------------------------------------------------------------------------------
# 07 · STRESS TEST -- LC 695: a draft that marks a cell when it POPS it (step 7)
# --------------------------------------------------------------------------------------------------
DRAFT = """def max_area(grid):
    cells = [(r, c) for r, row in enumerate(grid)
             for c, v in enumerate(row) if v == 1]
    land, seen, best = set(cells), set(), 0
    for start in cells:                  # reading order
        if start in seen:
            continue
        area, stack = 0, [start]
        while stack:                     # flood it
            r, c = stack.pop()
            seen.add((r, c))             # mark it
            area += 1
            for nb in (r+1,c), (r-1,c), (r,c+1), (r,c-1):
                if nb in land and nb not in seen:
                    stack.append(nb)
        best = max(best, area)
    return best"""
FIXED = """def max_area(grid):
    cells = [(r, c) for r, row in enumerate(grid)
             for c, v in enumerate(row) if v == 1]
    land, seen, best = set(cells), set(), 0
    for start in cells:                  # reading order
        if start in seen:
            continue
        area, stack = 0, [start]
        seen.add(start)                  # mark when pushed
        while stack:                     # flood it
            r, c = stack.pop()
            area += 1
            for nb in (r+1,c), (r-1,c), (r,c+1), (r,c-1):
                if nb in land and nb not in seen:
                    seen.add(nb)         # mark when pushed
                    stack.append(nb)
        best = max(best, area)
    return best"""
BRUTE_AREA = """def brute(grid):                         # step two's search, per cell
    cells = [(r, c) for r, row in enumerate(grid)
             for c, v in enumerate(row) if v == 1]
    land = set(cells)

    def island(cell):
        found, stack = {cell}, [cell]
        while stack:
            r, c = stack.pop()
            for nb in (r+1,c), (r-1,c), (r,c+1), (r,c-1):
                if nb in land and nb not in found:
                    found.add(nb)
                    stack.append(nb)
        return found

    return max((len(island(c)) for c in cells), default=0)"""
DL, FL = DRAFT.split("\n"), FIXED.split("\n")
check(DL[10].strip().startswith("seen.add((r, c))") and DL[14].strip() == "stack.append(nb)" and DL[11].strip() == "area += 1", "draft lines 11-15: mark when popped, count, push unmarked neighbours")
check(strip_comments(BRUTE_AREA)[4:13] == strip_comments(BRUTE)[4:13], "the stress oracle's island() IS step two's search")
fixed_lines = [l for l in FL if "seen.add" in l]
check(len(fixed_lines) == 2 and "seen.add(start)" in fixed_lines[0] and "seen.add(nb)" in fixed_lines[1] and not any("seen.add((r, c))" in l for l in FL), "the fix: mark the start and every neighbour when pushed; no mark at pop")
SEED = 12
HARNESS = f"""def stress(fast):
    rng, test = random.Random({SEED}), 0
    for n in range(1, 5):        # n x n, small first
        for _ in range(100):
            test += 1
            grid = [[rng.randint(0, 1) for _ in range(n)]
                    for _ in range(n)]
            if fast(grid) != brute(grid):   # the oracle
                return test, grid
    return f'all {{test}} tests pass'"""
PROG = "import random\n\n" + BRUTE_AREA + "\n\n" + HARNESS
LC695_EX1 = [[0,0,1,0,0,0,0,1,0,0,0,0,0],[0,0,0,0,0,0,0,1,1,1,0,0,0],[0,1,1,0,1,0,0,0,0,0,0,0,0],[0,1,0,0,1,1,0,0,1,0,1,0,0],[0,1,0,0,1,1,0,0,1,1,1,0,0],[0,0,0,0,0,0,0,0,0,0,1,0,0],[0,0,0,0,0,0,0,1,1,1,0,0,0],[0,0,0,0,0,0,0,1,1,0,0,0,0]]
got, rc = run_listing(DRAFT + "\n\n" + PROG, "print(stress(max_area))")
check(rc == 0 and got == "(134, [[1, 1], [1, 1]])", f"harness: the draft first fails at test 134, a 2 x 2 block ({got!r})")
got, rc = run_listing(FIXED + "\n\n" + PROG, f"print(stress(max_area))\nprint(max_area({LC695_EX1}), max_area([[0,0,0,0,0,0,0,0]]))")
check(rc == 0 and got.split("\n") == ["all 400 tests pass", "6 0"], f"harness: the fix passes all 400; LC 695 examples -> 6, 0 ({got!r})")
draft = load(DRAFT, "max_area")
fixed = load(FIXED, "max_area")
brute = load(BRUTE_AREA, "brute")


def dsu_area(grid):
    return max((len(s) for s in dsu_islands(grid, 1)), default=0)


check(dsu_area(LC695_EX1) == 6 and brute(LC695_EX1) == 6, "LC 695 example 1: 6 (union-find, brute force)")
rng = random.Random(695)
for _ in range(3000):
    R, C = rng.randint(1, 7), rng.randint(1, 7)
    g = [[1 if rng.random() < 0.55 else 0 for _ in range(C)] for _ in range(R)]
    check(fixed(g) == brute(g) == dsu_area(g), f"695: the fix == the brute force == union-find on {g}")
EX1_BIG = max(dsu_islands(LC695_EX1, 1), key=len)
check(len(EX1_BIG) == 6, "LC 695 example 1: its largest island has 6 cells")
BLOCK = [[1, 1], [1, 1]]
check(draft(BLOCK) == 5 and brute(BLOCK) == 4 == fixed(BLOCK), "the 2 x 2 block: draft 5, brute force 4, the fix 4")


def run_harness(fast):
    rng_, test, first, per = random.Random(SEED), 0, None, []
    for n in range(1, 5):
        bad = 0
        for _ in range(100):
            test += 1
            g = [[rng_.randint(0, 1) for _ in range(n)] for _ in range(n)]
            if fast(g) != brute(g):
                bad += 1
                if first is None:
                    first = {"test": test, "n": n, "grid": g, "draft": fast(g), "brute": brute(g)}
        per.append({"n": n, "bad": bad})
    return first, per, test


first, per_size, total = run_harness(draft)
check(first == {"test": 134, "n": 2, "grid": BLOCK, "draft": 5, "brute": 4} and total == 400, f"first mismatch: test 134, the 2 x 2 block, draft 5 vs 4 ({first})")
check([p["bad"] for p in per_size] == [0, 9, 16, 43], f"mismatches per 100 tests by size: {[p['bad'] for p in per_size]}")
ffix, per_fix, _ = run_harness(fixed)
check(ffix is None and all(p["bad"] == 0 for p in per_fix), "the fixed version never disagrees with the brute force")
# exhaustive: every grid with at most 4 cells -- the draft fails ONLY on the 2 x 2 block (the smallest cycle)
fails_small = []
for R in range(1, 5):
    for C in range(1, 5):
        if R * C > 4:
            continue
        for bits in itertools.product((0, 1), repeat=R * C):
            g = [list(bits[r * C : (r + 1) * C]) for r in range(R)]
            if draft(g) != brute(g):
                fails_small.append(g)
check(fails_small == [BLOCK], f"exhaustive over every grid of <= 4 cells: the draft fails only on the 2 x 2 block ({fails_small})")
# the draft overcounts exactly when a cell is pushed twice before its first pop (random check)
rng = random.Random(7)
for _ in range(2000):
    R, C = rng.randint(1, 5), rng.randint(1, 5)
    g = [[1 if rng.random() < 0.6 else 0 for _ in range(C)] for _ in range(R)]
    check(draft(g) >= brute(g), "the draft never undercounts (it only counts some cells twice)")


def trace_area(grid, mark_on_push):
    """the flood of the first island, step by step: push / pop / dup (a push of a cell already in the stack)"""
    cells = [(r, c) for r, row in enumerate(grid) for c, v in enumerate(row) if v == 1]
    land, seen, steps = set(cells), set(), []
    start = cells[0]
    area, stack = 0, [start]
    if mark_on_push:
        seen.add(start)
    steps.append({"k": "push", "cell": list(start), "stack": [list(start)], "area": 0})
    while stack:
        r, c = stack.pop()
        if not mark_on_push:
            seen.add((r, c))
        area += 1
        steps.append({"k": "pop", "cell": [r, c], "stack": [list(x) for x in stack], "area": area})
        for nb in N4(r, c):
            if nb in land and nb not in seen:
                dup = nb in stack
                if mark_on_push:
                    seen.add(nb)
                stack.append(nb)
                steps.append({"k": "dup" if dup else "push", "cell": list(nb), "by": [r, c], "stack": [list(x) for x in stack], "area": area})
    return steps, area


DTRACE, d_area = trace_area(BLOCK, False)
FTRACE2, f_area = trace_area(BLOCK, True)
dk = [(s["k"], tuple(s["cell"])) for s in DTRACE]
check(dk == [("push", (0, 0)), ("pop", (0, 0)), ("push", (1, 0)), ("push", (0, 1)), ("pop", (0, 1)), ("push", (1, 1)), ("pop", (1, 1)), ("dup", (1, 0)), ("pop", (1, 0)), ("pop", (1, 0))] and d_area == 5, f"draft trace: the top-left pushes both neighbours; the bottom-right pushes the bottom-left AGAIN; it's popped twice -> 5 ({dk})")
fk = [(s["k"], tuple(s["cell"])) for s in FTRACE2]
check(fk == [("push", (0, 0)), ("pop", (0, 0)), ("push", (1, 0)), ("push", (0, 1)), ("pop", (0, 1)), ("push", (1, 1)), ("pop", (1, 1)), ("pop", (1, 0))] and f_area == 4, f"fixed trace: no second push -> 4 ({fk})")


# cp4: only D explains it
def draft_queue(grid):
    """the same draft with a queue (BFS): still marks when popped"""
    cells = [(r, c) for r, row in enumerate(grid) for c, v in enumerate(row) if v == 1]
    land, seen, best = set(cells), set(), 0
    for start in cells:
        if start in seen:
            continue
        area, q = 0, deque([start])
        while q:
            r, c = q.popleft()
            seen.add((r, c))
            area += 1
            for nb in N4(r, c):
                if nb in land and nb not in seen:
                    q.append(nb)
        best = max(best, area)
    return best


nbr_line = DL[12].strip()
check(nbr_line == "for nb in (r+1,c), (r-1,c), (r,c+1), (r,c-1):" and nbr_line.count("(") == 4, "the draft checks exactly four neighbours (no diagonals)")
area8 = max(len(s) for s in dsu_islands([[1, 1], [1, 1]], 1, diag=True))
cp4_ok = {
    "A": area8 == 5,  # diagonals can't make 5: the block has 4 cells either way
    "B": draft_queue(BLOCK) == 4,  # a queue doesn't fix it: it says 5 too
    "C": dsu_area(BLOCK) == 5,
    "D": d_area == 5 and sum(1 for s in DTRACE if s["k"] == "dup") == 1 and sum(1 for s in DTRACE if s["k"] == "pop" and tuple(s["cell"]) == (1, 0)) == 2,
}
check(draft_queue(BLOCK) == 5, "the draft with a queue also says 5")
check(cp4_ok == {"A": False, "B": False, "C": False, "D": True}, f"cp4: only D explains it ({cp4_ok})")
CP4 = cps["cp4"]
check(CP4["answer"] == 3 and CP4["options"][3].startswith("A cell is pushed twice"), "cp4 card: D")
cp4_code = "\n".join(l[8:] for l in DL[8:15])
check(strip_comments(CP4["code"]) == strip_comments(cp4_code), "cp4 card code = the draft's lines 9-15 (comments aside)")
check(CP4["prompt"].startswith("max_area([[1, 1], [1, 1]]): the draft says 5, the brute force says 4"), "cp4 prompt = the failing test")
check("all 400 tests pass" in CP4["explain"] and "also says 5" in CP4["explain"], "cp4 explanation numbers")
out["stress"] = {
    "draft": DRAFT,
    "fixed": FIXED,
    "harness": HARNESS,
    "seed": SEED,
    "first": first,
    "perSize": per_size,
    "total": total,
    "ex1": LC695_EX1,
    "ex1Big": [list(x) for x in sorted(EX1_BIG)],
    "dtrace": DTRACE,
    "ftrace": FTRACE2,
}


# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


WIDTHS = {
    "brute": (BRUTE, 21, 880),
    "islands": (ISLANDS, 21, 900),
    "rings": (RINGS, 21, 880),
    "oranges": (ORANGES, 20, 860),
    "draft": (DRAFT, 20, 830),
    "fixed": (FIXED, 20, 830),
    "harness": (HARNESS, 20, 800),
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
flood_t = load(tpl, "flood")


def by_template(grid, v):
    cells = land_cells(grid, v)
    land, seen, count, best = set(cells), set(), 0, 0
    for s in cells:
        if s not in seen:
            count += 1
            best = max(best, flood_t(s, land, seen))
    return count, best


rng = random.Random(8)
for _ in range(2000):
    g = rand_grid(rng, rng.randint(1, 7), rng.randint(1, 7))
    isl = dsu_islands(g)
    check(by_template(g, "1") == (len(isl), max((len(s) for s in isl), default=0)), "the card's flood() counts islands and areas like union-find")
check(strip_comments(tpl)[1:] != [] and "seen.add(nb)" in tpl and "seen.add(start)" in tpl, "the card's template marks when pushed")
check(all(len(r) <= 46 for r in script["patternCard"]["rules"]), "pattern card rules stay short (<= 46 chars)")
MATCHES = [200, 695, 547, 133, 994, 130, 417, 127]
check(script["matches"] == MATCHES, "matches as specified")
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3", "cp4")) == "CBAD", "answer letters C, B, A, D (all different)")
for c in ("cp1", "cp2", "cp3", "cp4"):
    check(len(cps[c]["options"]) == 4 and len(set(cps[c]["options"])) == 4, f"{c}: 4 distinct options")
check(cps["cp1"]["kind"] == "prequestion" and all(cps[c]["kind"] == "mcq" for c in ("cp2", "cp3", "cp4")), "1 pre-question + 3 graded checkpoints")
check(len(script["flashcards"]) == 6, "6 flashcards")
FC = script["flashcards"]
check("9·10⁴ cells" in FC[0]["a"] and "4.5·10⁵ steps" in FC[0]["a"] and "9·10⁴ calls deep" in FC[0]["a"] and "near 1,000" in FC[0]["a"], "flashcard 1 numbers")
check("k² cell visits" in FC[1]["a"] and "≈ 8.1·10⁹ steps" in FC[1]["a"] and "13.5 minutes" in FC[1]["a"] and "31 visits for 11 land cells" in FC[1]["a"], "flashcard 2 numbers")
check("connected pieces" in FC[2]["a"] and "marking it as you push" in FC[2]["a"], "flashcard 3")
check("45,000" in FC[3]["q"] and "9·10⁴ pushes and 3.6·10⁵ checks" in FC[3]["a"], "flashcard 4 numbers")
check("2 minutes (one corner alone: 4)" in FC[4]["a"] and "return −1" in FC[4]["a"], "flashcard 5 numbers")
check("Test 134 of 400" in FC[5]["a"] and "draft 5, brute force 4" in FC[5]["a"] and "all 400 pass" in FC[5]["a"], "flashcard 6 numbers")
OBJ = script["objectives"]
check("300 × 300 = 9·10⁴ cells" in OBJ[0] and "9·10⁴ calls deep" in OBJ[0] and "near 1,000" in OBJ[0], "objectives numbers")
check("45,000" in cps["cp2"]["explain"] and "4 oranges in minute 1, the other 6 in minute 2" in cps["cp3"]["explain"], "checkpoint explanation numbers")
check(len(ring1) == 4 and len(ring2) == 6, "cp3 explanation: 4 then 6")
check("Joining at corners gives 2, skipping single cells gives 3, and 11 counts every land cell" in cps["cp1"]["explain"], "cp1 explanation numbers")
# problems.ts and the site bank carry the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT_P = {
    200: ("Number of Islands", "Medium", 1350, "number-of-islands"),
    695: ("Max Area of Island", "Medium", 1400, "max-area-of-island"),
    547: ("Number of Provinces", "Medium", 1400, "number-of-provinces"),
    133: ("Clone Graph", "Medium", 1450, "clone-graph"),
    994: ("Rotting Oranges", "Medium", 1500, "rotting-oranges"),
    130: ("Surrounded Regions", "Medium", 1550, "surrounded-regions"),
    417: ("Pacific Atlantic Water Flow", "Medium", 1650, "pacific-atlantic-water-flow"),
    127: ("Word Ladder", "Hard", 1850, "word-ladder"),
}
check(list(WANT_P) == MATCHES and [WANT_P[i][2] for i in MATCHES] == sorted(WANT_P[i][2] for i in MATCHES), "matches are in rating order")
check(script["ratingBand"] == [WANT_P[200][2], WANT_P[127][2]], "rating band = the easiest and the hardest match")
for pid, (title, diff, rating, _) in WANT_P.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
NODEJS = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify({p:OPT_DATA.problems,f:OPT_DATA.patternFamilies}))"
try:
    J = json.loads(subprocess.check_output(["node", "-e", NODEJS, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))
    BANK = {p["id"]: p for p in J["p"]}
    for pid, (title, diff, rating, slug) in WANT_P.items():
        p = BANK.get(pid)
        check(bool(p) and (p["title"], p["difficulty"], p["rating"], p["topic"], p.get("episode"), p["slug"]) == (title, diff, rating, script["topic"], "ep12", slug), f"problems.js #{pid} = {title} / {diff} / {rating} / {script['topic']} / ep12 / {slug}")
        check(bool(p) and len(p["hints"]) == 3 and p["insight"] and p["hook"] and p["pattern"].startswith("Graph"), f"#{pid}: hook, 3 hints, insight, a Graph… pattern")
    fam = [f for f in J["f"] if f["id"] == "graph"]
    check(len(fam) == 1 and fam[0]["prefixes"] == ["Graph"] and len(fam[0]["confusable"]) == 3, "pattern family 'graph' exists (prefix Graph, 3 confusables)")
    check(sorted(p["id"] for p in BANK.values() if p.get("episode") == "ep12") == sorted(MATCHES), "the bank's ep12 problems are exactly the 8 matches")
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
    ("open", "c"): ["LeetCode two hundred", "ones for land, and zeros for water", "up, down, left or right"],
    ("open", "e"): ["three hundred by three hundred: ninety thousand cells", "well under a second", "ninety thousand calls deep", "Python stops at about a thousand"],
    ("open", "f"): ["up to eight billion steps"],
    ("small", "a"): ["four by five map", "never diagonally"],
    ("small", "b"): ["Five.", "touches three islands, but only at their corners", "the single cell at the bottom left"],
    ("small", "c"): ["the square island four times", "costs k squared", "thirty-one cell visits", "eleven land cells"],
    ("flood", "c"): ["When the bottom-right cell is popped, its left neighbour is already marked"],
    ("flood", "d"): ["Five floods: five islands"],
    ("prove", "c"): ["Ninety thousand cells make at most three hundred sixty thousand checks", "eight billion"],
    ("layers", "b"): ["LeetCode nine ninety-four", "two oranges start rotten"],
    ("layers", "c"): ["Two.", "Spreading from one corner alone would take four"],
    ("stress", "a"): ["LeetCode six ninety-five"],
    ("stress", "b"): ["one by one, then two by two, up to four by four", "A hundred tests per size"],
    ("stress", "c"): ["test one hundred thirty-four", "a two by two block of land", "The draft says five", "The brute force says four"],
    ("stress", "d"): ["The top-left cell pushes both of its neighbours", "the bottom-right cell pushes the bottom-left one again", "all four hundred tests pass"],
    ("stress", "e"): ["Four cells were enough"],
    ("outro", "c"): ["Eight matches", "about thirteen fifty", "about eighteen fifty"],
}
for k_, phrases in SAYS.items():
    for ph in phrases:
        check(ph in beats[k_], f"narration {k_[0]}.{k_[1]} says {ph!r}")
check(TEASER_COUNT == 10, "the teaser map (no number is spoken for it)")
check(first["test"] == 134 and first["n"] == 2 and total == 400 and len(per_size) == 4, "spoken: test 134, a 2 x 2 block, four hundred tests, sizes 1 x 1 to 4 x 4")
check(round(BRUTE_STEPS / 1e9) == 8 and DEPTH == 90_000 and rlimit == 1000 and CHECK_MAX == 360_000, "spoken: eight billion, ninety thousand deep, about a thousand, 360,000 checks")
check(len(m_isl) == 5 and VISITS == 31 and LAND_N == 11 and SIZES[0] == 4, "spoken: five islands, 31 visits, 11 land cells, the square searched four times")
check(MULTI == 2 and SINGLE == 4, "spoken: two minutes; one corner alone four")
check(WANT_P[200][2] == 1350 and WANT_P[127][2] == 1850 and len(MATCHES) == 8, "outro: 'about thirteen fifty' (#200) ... 'about eighteen fifty' (#127)")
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
print(f"open: teaser {TEASER_COUNT} islands | {CELLS:,} cells, flood {FLOOD_STEPS:,} steps ({FLOOD_STEPS / RATE:.3f} s; measured {t_all:.3f} s) | recursion {DEPTH:,} deep, limit {rlimit} | brute {BRUTE_STEPS:.2e} = {BRUTE_SEC:.0f} s")
print(f"small: islands {SIZES}, corners -> {DIAG}, no singles -> {NO_SINGLES}, land {LAND_N}, brute visits {VISITS}")
print(f"flood: {len(FTRACE)} trace steps, {len(EDGES)} edges | prove: checkerboard {n_checker:,} islands, one flood {FLOOD_ALL['pops']:,} cells, checks <= {CHECK_MAX:,}")
print(f"layers: rings {o_ring_sizes} | cp3 multi {MULTI}, one corner {SINGLE}, walk {WALK} | ex2 cut off {cut_off}")
print(f"template: 547 -> 2 | 133 order {order133} | 130 captured {CAPTURED} | 417 both {len(BOTH)} | 127 layers {LAYERS127}")
print("stress:", first, [p["bad"] for p in per_size], "| cp4", cp4_ok)
print("T.word phrases checked:", nword)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
