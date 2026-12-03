"""Verify site/data/raids/fence.js (BOSS RAID: Codeforces 448C "Painting Fence").

Reads the SHIPPED .js file, parses the JSON after  OPT_DATA.raids["fence"] = , executes every code string in it
and checks it against brute force. Exits with code 1 on the first mismatch.

    python -I tools/raids/fence/verify.py            # offline checks (default)
    python -I tools/raids/fence/verify.py --online   # also re-check Codeforces / LeetCode metadata

What is checked
  * schema: every field, type and limit of site/data/raids/SCHEMA.md; no unknown fields
  * three independent exact solvers agree with each other on every tiny fence:
      raw_min     BFS over ALL strokes (every vertical / horizontal sub-strip), no assumptions at all
      opt_brute   exhaustive over which planks get a vertical stroke (rows grouped by distinct height)
      level_dp    a different algorithm: DP over "how high horizontal paint reaches on each plank"
  * each rung's code and the boss code vs those solvers on hundreds of random inputs
  * every check answer, example, pretest and number quoted in the text, recomputed
  * the judge tests: valid inputs, outputs re-derived by an independent algorithm, < 1 s each in CPython,
    and every classic wrong solution (mutant) fails at least one of them
"""
import contextlib
import io
import json
import os
import random
import re
import subprocess
import sys
import time
from itertools import product

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
JS_PATH = os.path.join(ROOT, "site", "data", "raids", "fence.js")
PREFIX = 'OPT_DATA.raids["fence"] = '
B = 10 ** 9
OFFICIAL_SAMPLES = [[2, 2, 1, 2, 1], [2, 2], [5]]       # Codeforces 448C samples: never reuse them
VERIFIED_PRACTICE = {   # checked via leetcode.com/graphql on 2026-11-17 (re-check with --online)
    "https://leetcode.com/problems/minimum-number-of-increments-on-subarrays-to-form-a-target-array/": "1526",
}
STATS = []


class Fail(Exception):
    pass


def ensure(cond, msg):
    if not cond:
        raise Fail(msg)


def note(msg):
    STATS.append(msg)
    print("  ok ·", msg)


# ============================================================================================
# Independent exact solvers
# ============================================================================================

def raw_min(h, allow_vertical=True, allow_horizontal=True):
    """Exact optimum over EVERY possible stroke: any vertical strip of one plank, any horizontal strip of one
    row over planks that all reach that row. BFS over painted-cell bitmasks; each step adds a stroke that
    covers the lowest unpainted cell (every complete set of strokes contains such a stroke)."""
    n = len(h)
    idx = {}
    for i in range(n):
        for y in range(1, h[i] + 1):
            idx[(i, y)] = len(idx)
    full = (1 << len(idx)) - 1
    strokes = set()
    if allow_vertical:
        for i in range(n):
            for y1 in range(1, h[i] + 1):
                m = 0
                for y2 in range(y1, h[i] + 1):
                    m |= 1 << idx[(i, y2)]
                    strokes.add(m)
    if allow_horizontal:
        for y in range(1, max(h) + 1):
            for left in range(n):
                m = 0
                for r in range(left, n):
                    if h[r] < y:
                        break
                    m |= 1 << idx[(r, y)]
                    strokes.add(m)
    by_cell = [[s for s in strokes if s >> c & 1] for c in range(len(idx))]
    seen, frontier, k = {0}, [0], 0
    while full not in seen:
        k += 1
        nxt = []
        for m in frontier:
            free = ~m & full
            c = (free & -free).bit_length() - 1
            for s in by_cell[c]:
                m2 = m | s
                if m2 not in seen:
                    seen.add(m2)
                    nxt.append(m2)
        ensure(nxt, f"raw_min: no progress on {h}")
        frontier = nxt
    return k


def row_groups(h):
    """Rows grouped by distinct heights: (bottom, top, runs) where rows bottom+1..top all have the same
    maximal runs of planks (as bitmasks)."""
    groups, prev = [], 0
    for v in sorted(set(h)):
        runs, cur = [], 0
        for i, x in enumerate(h):
            if x >= v:
                cur |= 1 << i
            elif cur:
                runs.append(cur)
                cur = 0
        if cur:
            runs.append(cur)
        groups.append((prev, v, runs))
        prev = v
    return groups


def opt_brute(h, forced_vertical=(), force_band=False, only_S=None):
    """Exhaustive over S = the set of planks that get a vertical stroke (any vertical stroke can be
    stretched to the full plank, any horizontal stroke to its maximal run). Given S, a row needs one stroke
    per maximal run that still contains a plank outside S.
      forced_vertical: planks that must be in S
      force_band:      every row of the bottom band (1..min h) must carry a horizontal stroke
      only_S:          evaluate a single S"""
    n = len(h)
    groups = row_groups(h)
    fv = 0
    for i in forced_vertical:
        fv |= 1 << i
    best = None
    subsets = [only_S] if only_S is not None else range(1 << n)
    for S in subsets:
        if S & fv != fv:
            continue
        cost = bin(S).count("1")
        for gi, (lo, hi, runs) in enumerate(groups):
            if force_band and gi == 0:
                cost += (hi - lo) * len(runs)
            else:
                cost += (hi - lo) * sum(1 for r in runs if r & ~S)
            if best is not None and cost >= best:
                break
        if best is None or cost < best:
            best = cost
    return best


def level_dp(h):
    """A different algorithm. Let c_i be how high horizontal paint reaches on plank i (paint is a bottom
    prefix of each plank in some optimal plan). Cost = #(planks with c_i < a_i, which need a vertical stroke)
    + sum of max(0, c_i - c_{i-1}) (rows where a new horizontal stroke starts). c_i only needs values in
    {0} ∪ {heights}. O(n · distinct heights), no recursion."""
    V = sorted(set(h) | {0})
    pos = {v: k for k, v in enumerate(V)}
    INF = float("inf")
    prev = [0]                                   # before plank 0: c = 0 costs nothing
    for a in h:
        top = pos[a]
        m = len(prev)
        suf = [INF] * (top + 2)                  # suf[k] = min(prev[k'] for k' >= k)
        run = INF
        for k in range(m - 1, -1, -1):
            if prev[k] < run:
                run = prev[k]
            if k <= top:
                suf[k] = run
        cur = [INF] * (top + 1)
        pre = INF                                # min(prev[k'] - V[k'] for k' < k)
        for k in range(top + 1):
            c = V[k]
            best = suf[k]
            if pre + c < best:
                best = pre + c
            cur[k] = best + (1 if k < top else 0)
            if k < m:
                t = prev[k] - c
                if t < pre:
                    pre = t
        prev = cur
    return min(prev)


def horizontal_rows(h):
    """Horizontal strokes only: one stroke per maximal run per row (rows grouped)."""
    return sum((hi - lo) * len(runs) for lo, hi, runs in row_groups(h))


def pieces_by_rows(h):
    """Pieces after the bottom band, found from the grid: union planks that share a maximal run in some row
    above the band; return the components (as height lists, left to right)."""
    low = min(h)
    parent = list(range(len(h)))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    for lo, hi, runs in row_groups(h):
        if hi <= low:
            continue
        for r in runs:
            members = [i for i in range(len(h)) if r >> i & 1]
            for a, b in zip(members, members[1:]):
                parent[find(a)] = find(b)
    comps = {}
    for i, x in enumerate(h):
        if x > low:
            comps.setdefault(find(i), []).append(i)
    return [[h[i] for i in sorted(c)] for c in sorted(comps.values())]


def calls_by_intervals(h):
    """Non-empty paint() calls = distinct maximal runs of {i : h[i] > v} for v in {0} ∪ heights.
    Returns (sum of sizes, longest nesting chain)."""
    intervals = set()
    for v in {0} | set(h):
        start = None
        for i in range(len(h) + 1):
            if i < len(h) and h[i] > v:
                if start is None:
                    start = i
            elif start is not None:
                intervals.add((start, i))
                start = None
    visits = sum(b - a for a, b in intervals)
    depth = max(sum(1 for (c, d) in intervals if c <= a and b <= d) for (a, b) in intervals)
    return visits, depth


def piece_table(h):
    """Independent piece-by-piece evaluation for the R4 table: rows (label, vertical, band+pieces, best),
    children before parents."""
    rows = []

    def go(lo, hi, floor):
        seg = h[lo:hi]
        low = min(seg)
        subs, start = [], lo
        for i in range(lo, hi + 1):
            if i == hi or h[i] == low:
                if start < i:
                    subs.append((start, i))
                start = i + 1
        sub_best = [go(a, b, low) for a, b in subs]
        band_plus = (low - floor) + sum(sub_best)
        best = min(hi - lo, band_plus)
        label = "whole fence · floor 0" if (lo, hi) == (0, len(h)) else f"[{' '.join(map(str, seg))}] · floor {floor}"
        rows.append((label, hi - lo, band_plus, best))
        return best
    go(0, len(h), 0)
    return rows


# ============================================================================================
# Helpers for running shipped code
# ============================================================================================

def load_function(code, name):
    ns = {"__name__": "rung"}
    exec(compile(code, f"<{name}>", "exec"), ns)
    ensure(callable(ns.get(name)), f"code does not define {name}()")
    return ns[name]


def run_in_process(code, stdin_text):
    out = io.StringIO()
    old_stdin, old_limit = sys.stdin, sys.getrecursionlimit()
    sys.stdin = io.StringIO(stdin_text)
    try:
        with contextlib.redirect_stdout(out):
            exec(compile(code, "<program>", "exec"), {"__name__": "__main__"})
    finally:
        sys.stdin = old_stdin
        sys.setrecursionlimit(old_limit)
    return out.getvalue()


def run_subprocess(code, stdin_text, timeout=20):
    t0 = time.perf_counter()
    p = subprocess.run([sys.executable, "-I", "-c", code], input=stdin_text, capture_output=True,
                       text=True, timeout=timeout)
    return p.returncode, p.stdout, p.stderr, time.perf_counter() - t0


def fence_input(h):
    return f"{len(h)}\n{' '.join(map(str, h))}\n"


def parse_input(text):
    ensure(text.endswith("\n"), "test input must end with a newline")
    lines = text.split("\n")
    ensure(len(lines) == 3 and lines[2] == "", f"test input must be exactly 2 lines: {text[:40]!r}")
    ensure(re.fullmatch(r"[1-9]\d*", lines[0]) is not None, f"bad n line {lines[0]!r}")
    n = int(lines[0])
    ensure(re.fullmatch(r"[1-9]\d*( [1-9]\d*)*", lines[1]) is not None, "heights line must be single-spaced integers")
    h = [int(x) for x in lines[1].split(" ")]
    ensure(len(h) == n, f"n = {n} but {len(h)} heights")
    ensure(1 <= n <= 5000 and all(1 <= x <= B for x in h), "input violates 1 ≤ n ≤ 5000, 1 ≤ a_i ≤ 10^9")
    return h


def random_fence(rng, max_n):
    n = rng.randint(1, max_n)
    mode = rng.randrange(6)
    if mode == 0:
        return [rng.randint(1, 4) for _ in range(n)]
    if mode == 1:
        return [rng.choice([1, 2, 3, B, rng.randint(1, B)]) for _ in range(n)]
    if mode == 2:
        return [rng.randint(1, B) for _ in range(n)]
    if mode == 3:
        base = rng.randint(1, 6)
        return sorted(rng.randint(base, base + 6) for _ in range(n)) if rng.random() < 0.5 else \
            sorted((rng.randint(base, base + 6) for _ in range(n)), reverse=True)
    if mode == 4:
        h = []
        while len(h) < n:
            h += [rng.choice([1, 2, 5, 9, 40, B])] * rng.randint(1, 3)
        return h[:n]
    return [rng.randint(1, 12) for _ in range(n)]


def words(text):
    return len(text.split())


# ============================================================================================
# 1. Load the shipped file
# ============================================================================================

def load():
    with open(JS_PATH, encoding="utf-8") as f:
        src = f.read()
    lines = src.split("\n")
    ensure(lines[0].startswith("/* BOSS RAID: Painting Fence") and lines[0].endswith("*/"), "bad header comment")
    ensure(lines[1] == "window.OPT_DATA = window.OPT_DATA || {};", "line 2 must init OPT_DATA")
    ensure(lines[2] == "OPT_DATA.raids = OPT_DATA.raids || {};", "line 3 must init OPT_DATA.raids")
    ensure(lines[3].startswith(PREFIX), f"line 4 must start with {PREFIX!r}")
    body = "\n".join(lines[3:])[len(PREFIX):].rstrip()
    ensure(body.endswith(";"), "file must end with ';'")
    raid = json.loads(body[:-1])
    size = len(src.encode("utf-8"))
    ensure(size <= 120 * 1024, f"raid file is {size} bytes > 120 KB")
    note(f"parsed {os.path.relpath(JS_PATH, ROOT)} as strict JSON ({size:,} bytes ≤ 120 KB)")
    return raid


# ============================================================================================
# 2. Schema (site/data/raids/SCHEMA.md)
# ============================================================================================

def keys_ok(obj, required, optional, where):
    ensure(isinstance(obj, dict), f"{where} must be an object")
    missing = set(required) - set(obj)
    unknown = set(obj) - set(required) - set(optional)
    ensure(not missing, f"{where}: missing fields {sorted(missing)}")
    ensure(not unknown, f"{where}: fields not in SCHEMA.md {sorted(unknown)}")


def is_str(x):
    return isinstance(x, str) and x.strip() != ""


def one_sentence(text):
    return text.endswith(".") and len(re.findall(r"[.!?](?=\s|$)", text)) == 1


def check_schema(r):
    keys_ok(r, ["id", "order", "codename", "topic", "tagline", "boss", "rungs", "final"], [], "raid")
    ensure(r["id"] == "fence" and re.fullmatch(r"[a-z0-9-]+", r["id"]), "id must be 'fence'")
    ensure(r["order"] == 1, "order must be 1")
    ensure(is_str(r["codename"]) and len(r["codename"]) <= 18 and r["codename"] == r["codename"].upper(),
           "codename: ≤ 18 chars, uppercase")
    ensure(r["topic"] in {"recursion", "backtracking", "dp", "greedy", "trees", "foundations"}, "bad topic")
    ensure(r["topic"] == "recursion", "this raid's topic is recursion")
    ensure(is_str(r["tagline"]) and len(r["tagline"]) <= 90, f"tagline {len(r['tagline'])} chars > 90")

    b = r["boss"]
    keys_ok(b, ["title", "source", "ref", "url", "rating", "ratingNote", "tags", "story", "io", "constraints",
                "examples", "wall", "pretest"], [], "boss")
    ensure(b["title"] == "Painting Fence" and b["source"] == "Codeforces" and b["ref"] == "448C", "boss identity")
    ensure(b["url"] == "https://codeforces.com/problemset/problem/448/C", "boss url")
    ensure(b["rating"] == 1900 and isinstance(b["rating"], int), "boss rating")
    ensure(is_str(b["ratingNote"]) and "2026-11-17" in b["ratingNote"], "ratingNote must say how/when verified")
    ensure(b["tags"] == ["divide and conquer", "dp", "greedy"], "tags must match Codeforces")
    ensure(words(b["story"]) <= 130, f"story {words(b['story'])} words > 130")
    ensure(words(b["io"]) <= 60, f"io {words(b['io'])} words > 60")
    ensure(words(b["wall"]) <= 70, f"wall {words(b['wall'])} words > 70")
    ensure(isinstance(b["constraints"], list) and all(is_str(c) for c in b["constraints"]), "constraints")
    ensure(b["constraints"][:2] == ["1 ≤ n ≤ 5000", "1 ≤ aᵢ ≤ 10⁹"], "constraints must state n and a_i bounds")
    ensure(isinstance(b["examples"], list) and 1 <= len(b["examples"]) <= 4, "1–4 examples")
    for k, ex in enumerate(b["examples"]):
        keys_ok(ex, ["input", "output", "why"], [], f"boss.examples[{k}]")
    p = b["pretest"]
    keys_ok(p, ["prompt", "options", "reveal"], [], "boss.pretest")
    ensure(isinstance(p["options"], list) and 2 <= len(p["options"]) <= 5, "pretest options 2–5")

    rungs = r["rungs"]
    ensure(isinstance(rungs, list) and 4 <= len(rungs) <= 6, "4–6 rungs")
    ensure([g["id"] for g in rungs] == [f"r{k}" for k in range(1, len(rungs) + 1)], "rung ids r1..rN in order")
    tasks = 0
    for g in rungs:
        w = g["id"]
        keys_ok(g, ["id", "title", "idea", "problem", "explain", "example", "code", "check", "hints", "xp"],
                ["practice", "task"], w)
        ensure(is_str(g["title"]) and len(g["title"]) <= 32, f"{w}: title > 32 chars")
        ensure(is_str(g["idea"]) and one_sentence(g["idea"]), f"{w}: idea must be ONE sentence")
        ensure(words(g["problem"]) <= 90, f"{w}: problem {words(g['problem'])} words > 90")
        ensure(isinstance(g["explain"], list) and 1 <= len(g["explain"]) <= 3, f"{w}: explain 1–3 paragraphs")
        ew = sum(words(x) for x in g["explain"])
        ensure(ew <= 130, f"{w}: explain {ew} words > 130")
        keys_ok(g["example"], ["caption", "steps"], [], f"{w}.example")
        ensure(3 <= len(g["example"]["steps"]) <= 7, f"{w}: 3–7 example steps")
        code_lines = g["code"].rstrip("\n").split("\n")
        ensure(len(code_lines) <= 25, f"{w}: code {len(code_lines)} lines > 25")
        compile(g["code"], w, "exec")
        ensure(isinstance(g["hints"], list) and len(g["hints"]) == 3 and all(is_str(x) for x in g["hints"]),
               f"{w}: exactly 3 hints")
        ensure(isinstance(g["xp"], int) and 30 <= g["xp"] <= 60, f"{w}: xp 30–60")
        if "practice" in g:
            keys_ok(g["practice"], ["label", "url"], [], f"{w}.practice")
            ensure(g["practice"]["url"] in VERIFIED_PRACTICE, f"{w}: practice url not in the verified list")
            ensure(VERIFIED_PRACTICE[g["practice"]["url"]] in g["practice"]["label"], f"{w}: practice label id")
        if g.get("task") is not None:
            tasks += 1
            keys_ok(g["task"], ["prompt", "starter", "tests"], [], f"{w}.task")
            for t in g["task"]["tests"]:
                keys_ok(t, ["input", "output"], [], f"{w}.task.tests[]")
        check_check(g["check"], w)
    ensure(tasks <= 2, "at most 2 rung tasks")

    f = r["final"]
    keys_ok(f, ["assemble", "labels", "code", "complexity", "pitfalls", "tests", "xp"], [], "final")
    aw = sum(words(x) for x in f["assemble"])
    ensure(aw <= 120, f"assemble {aw} words > 120")
    ensure(2 <= len(f["pitfalls"]) <= 4, "2–4 pitfalls")
    ensure(len(f["tests"]) >= 12, "≥ 12 judge tests")
    for t in f["tests"]:
        keys_ok(t, ["input", "output", "name"], [], "final.tests[]")
    for lab in f["labels"]:
        keys_ok(lab, ["rung", "lines", "note"], [], "final.labels[]")
    ensure(isinstance(f["xp"], int) and f["xp"] == 300, "final xp")

    # inline `code` is documented only for example steps and check prompts: keep backticks there
    def walk(obj, path):
        if isinstance(obj, str):
            allowed = path.endswith(".steps[]") or path.endswith("check.prompt") or path.endswith("code") \
                or path.endswith("starter") or ".tests[]" in path
            ensure("`" not in obj or allowed, f"backtick outside steps/check prompt at {path}")
        elif isinstance(obj, list):
            for x in obj:
                walk(x, path + "[]")
        elif isinstance(obj, dict):
            for k, v in obj.items():
                walk(v, f"{path}.{k}")
    walk(r, "raid")
    note("schema: all fields, limits and types match SCHEMA.md; no unknown fields; one-sentence ideas")


def check_check(c, w):
    ensure(c.get("type") in {"mcq", "number", "table", "order", "line"}, f"{w}: bad check type")
    base = ["type", "prompt", "explain"]
    extra = {"mcq": ["options", "answer"], "number": ["answer"], "table": ["rows", "cols", "cells", "answer"],
             "order": ["lines"], "line": ["accept"]}[c["type"]]
    optional = ["code"] + (["distractors"] if c["type"] == "order" else [])
    keys_ok(c, base + extra, optional, f"{w}.check")
    ensure(words(c["explain"]) <= 70, f"{w}: check explain {words(c['explain'])} words > 70")
    if c["type"] == "mcq":
        ensure(2 <= len(c["options"]) <= 5 and 0 <= c["answer"] < len(c["options"]), f"{w}: mcq shape")
        ensure(len(set(c["options"])) == len(c["options"]), f"{w}: duplicate mcq options")
    if c["type"] == "number":
        ensure(isinstance(c["answer"], str) and re.fullmatch(r"-?\d+", c["answer"]), f"{w}: number answer")
    if c["type"] == "table":
        R, C = len(c["rows"]), len(c["cols"])
        ensure(len(c["cells"]) == R and all(len(row) == C for row in c["cells"]), f"{w}: cells shape")
        ensure(len(c["answer"]) == R and all(len(row) == C for row in c["answer"]), f"{w}: answer shape")
        blanks = 0
        for i in range(R):
            for j in range(C):
                ensure(isinstance(c["answer"][i][j], str), f"{w}: answer cells are strings")
                if c["cells"][i][j] is None:
                    blanks += 1
                else:
                    ensure(c["cells"][i][j] == c["answer"][i][j], f"{w}: given cell differs from answer")
        ensure(blanks >= 1, f"{w}: table has no blanks")
    if c["type"] == "line":
        ensure(c["code"].count("____") == 1, f"{w}: line check needs exactly one ____")


# ============================================================================================
# 3. The solvers agree with each other
# ============================================================================================

def check_solvers():
    count = 0
    for n in range(1, 5):
        for h in product(range(1, 4), repeat=n):
            h = list(h)
            r = raw_min(h)
            ensure(r == opt_brute(h) == level_dp(h), f"solvers disagree on {h}")
            ensure(raw_min(h, allow_vertical=False) == horizontal_rows(h), f"horizontal-only disagree on {h}")
            count += 1
    for n in (5, 6):
        for h in product(range(1, 3), repeat=n):
            h = list(h)
            ensure(raw_min(h) == opt_brute(h) == level_dp(h), f"solvers disagree on {h}")
            count += 1
    for h in product(range(1, 5), repeat=3):
        h = list(h)
        ensure(raw_min(h) == opt_brute(h) == level_dp(h), f"solvers disagree on {h}")
        count += 1
    note(f"raw BFS over every stroke == exhaustive vertical-subset search == level DP on all {count} tiny fences")
    rng = random.Random(7)
    for _ in range(1500):
        h = random_fence(rng, 11)
        ensure(opt_brute(h) == level_dp(h), f"opt_brute vs level_dp on {h}")
    note("exhaustive search == level DP on 1,500 random fences (n ≤ 11, heights up to 10⁹)")


# ============================================================================================
# 4. Rung code vs brute force
# ============================================================================================

def check_rungs(r):
    g = {x["id"]: x for x in r["rungs"]}
    rng = random.Random(2026)

    flat_fence = load_function(g["r1"]["code"], "flat_fence")
    for n in range(1, 5):
        for hh in range(1, 4):
            ensure(flat_fence(n, hh) == raw_min([hh] * n), f"r1 vs raw on {n}x{hh}")
    for _ in range(400):
        n, hh = rng.randint(1, 10), rng.choice([rng.randint(1, 12), rng.randint(1, B)])
        ensure(flat_fence(n, hh) == opt_brute([hh] * n), f"r1 on {n}x{hh}")
    note("r1 flat_fence == brute force (all tiny blocks + 400 random blocks)")

    bottom_band = load_function(g["r2"]["code"], "bottom_band")
    for k in range(500):
        h = random_fence(rng, 10)
        low, pieces = bottom_band(h)
        ensure(low == min(h) == sum((hi - lo) * len(runs) for lo, hi, runs in row_groups(h) if hi <= min(h)),
               f"r2 band strokes on {h}")
        ensure(pieces == pieces_by_rows(h), f"r2 pieces on {h}")
        if k < 300:   # the pieces really are independent: band forced, the rest = sum of piece optima
            lifted = sum(opt_brute([x - low for x in p]) for p in pieces)
            ensure(opt_brute(h, force_band=True) == low + lifted, f"r2 independence on {h}")
    note("r2 bottom_band == grid components; band-forced optimum == band + Σ piece optima (300 fences)")

    horizontal_only = load_function(g["r3"]["code"], "horizontal_only")
    for n in range(1, 5):
        for h in product(range(1, 4), repeat=n):
            ensure(horizontal_only(list(h)) == raw_min(list(h), allow_vertical=False), f"r3 raw on {h}")
    for _ in range(500):
        h = random_fence(rng, 12)
        ensure(horizontal_only(h) == horizontal_rows(h) == opt_brute(h, only_S=0), f"r3 on {h}")
    note("r3 horizontal_only == BFS with horizontal strokes only (tiny) and row-run count (500 random)")

    fewest = load_function(g["r4"]["code"], "fewest_strokes")
    for n in range(1, 5):
        for h in product(range(1, 4), repeat=n):
            ensure(fewest(list(h)) == raw_min(list(h)), f"r4 raw on {h}")
    for _ in range(600):
        h = random_fence(rng, 11)
        ensure(fewest(h) == opt_brute(h), f"r4 on {h}")
    note("r4 fewest_strokes == exact optimum (all tiny fences + 600 random)")

    old = sys.getrecursionlimit()
    cost = load_function(g["r5"]["code"], "recursion_cost")
    ensure(sys.getrecursionlimit() >= 5100, "r5 code must raise the recursion limit")
    for _ in range(400):
        h = random_fence(rng, 14)
        ensure(cost(h) == calls_by_intervals(h), f"r5 on {h}")
    stair = list(range(1, 5001))
    ensure(cost(stair) == calls_by_intervals(stair) == (12502500, 5000), "r5 staircase 5000")
    sys.setrecursionlimit(old)
    note("r5 recursion_cost == distinct-interval count (400 random) and (12,502,500, 5000) on the 5000 staircase")
    return {"flat_fence": flat_fence, "bottom_band": bottom_band, "horizontal_only": horizontal_only,
            "fewest": fewest, "cost": cost}


# ============================================================================================
# 5. Checks, examples and every number quoted in the text
# ============================================================================================

def check_content(r, fn):
    b, g = r["boss"], {x["id"]: x for x in r["rungs"]}
    final_code = r["final"]["code"]
    solve = lambda h: int(run_in_process(final_code, fence_input(h)))   # noqa: E731

    # boss examples: our own, not the official samples
    for ex in b["examples"]:
        h = parse_input(ex["input"])
        ensure(h not in OFFICIAL_SAMPLES, f"example reuses an official sample: {h}")
        ensure(run_in_process(final_code, ex["input"]) == ex["output"] == f"{opt_brute(h)}\n",
               f"example {h}")
    ensure(solve([2, 2, 5, 5, 2, 2]) == 4 and horizontal_rows([2, 2, 5, 5, 2, 2]) == 5,
           "example 2 'why' numbers")
    note(f"{len(b['examples'])} boss examples == exact optimum; none is an official sample")

    # wall numbers
    ensure("5 × 10¹²" in b["wall"] and 5000 * B == 5 * 10 ** 12, "wall: squares")
    ensure("50,000 seconds" in b["wall"] and 5 * 10 ** 12 // 10 ** 8 == 50000, "wall: seconds")
    ensure("about 14 hours" in b["wall"] and round(50000 / 3600) == 14, "wall: hours")

    # pretest
    pt = [1, 4, 4, 1, 4, 4, 1]
    ensure(raw_min(pt) == opt_brute(pt) == 5 and horizontal_rows(pt) == 7 and len(pt) == 7, "pretest numbers")
    ensure(b["pretest"]["options"][2] == "5" and b["pretest"]["reveal"].startswith("5."), "pretest reveal")
    ensure("4" in b["pretest"]["options"] and opt_brute(pt) > 4, "pretest: 4 is impossible")
    note("pretest 1 4 4 1 4 4 1: optimum 5, both pure plans 7")

    # r1
    c = g["r1"]["check"]
    ensure(opt_brute([4] * 6, forced_vertical=range(6)) == int(c["answer"]) == 6, "r1 check")
    ensure(opt_brute([4] * 6) == 4 and fn["flat_fence"](6, 4) == 4, "r1 check explain (true best 4)")
    ensure(opt_brute([6] * 4) == 4 == fn["flat_fence"](4, 6), "r1 example best")
    ensure(opt_brute([6] * 4, forced_vertical=range(4)) == 4 and 2 + 4 == 6, "r1 example: the mix costs 2 + 4")
    note("r1 check: no horizontal stroke in row 3 forces 6 strokes (true best 4); example 4×6 → 4")

    # r2
    c = g["r2"]["check"]
    fence = [2, 4, 2, 2, 7, 7, 2, 5, 3]
    expect = " · ".join("[" + " ".join(map(str, p)) + "]" for p in pieces_by_rows(fence))
    ensure(c["options"][c["answer"]] == expect, f"r2 check answer should be {expect}")
    ensure(fn["bottom_band"](fence) == (2, [[4], [7, 7], [5, 3]]), "r2 check vs rung code")
    ensure(fn["bottom_band"]([3, 5, 1, 4, 4, 1, 2]) == (1, [[3, 5], [4, 4], [2]]), "r2 example")
    ensure([i + 1 for i, x in enumerate([3, 5, 1, 4, 4, 1, 2]) if x == 1] == [3, 6], "r2 example walls")
    ensure([i + 1 for i, x in enumerate(fence) if x == 2] == [1, 3, 4, 7], "r2 hint wall positions")
    note(f"r2 check answer '{expect}' recomputed from the grid; example pieces [3 5] [4 4] [2]")

    # r3
    c = g["r3"]["check"]
    ensure(raw_min([3, 1, 3, 2, 3], allow_vertical=False) == fn["horizontal_only"]([3, 1, 3, 2, 3]) ==
           int(c["answer"]) == 6, "r3 check")
    ns = {"heights": [3, 1, 3, 2, 3]}
    exec(c["code"], ns)
    ensure(ns["paint"](0, 5, 0) == 6 and ns["paint"](0, 1, 1) == 2 and ns["paint"](2, 5, 1) == 3,
           "r3 check snippet / explain numbers")
    ns = {"heights": [2, 3, 1, 3]}
    exec(c["code"], ns)
    ensure(ns["paint"](0, 4, 0) == 5 and ns["paint"](0, 2, 1) == 2 and ns["paint"](1, 2, 2) == 1
           and ns["paint"](3, 4, 1) == 2, "r3 example steps")
    note("r3 check 3 1 3 2 3 → 6 (pieces 2 and 3); example 2 3 1 3 → 5 (pieces 2 and 2)")

    # r4
    c = g["r4"]["check"]
    tfence = [1, 3, 3, 5, 3, 3, 1, 8, 1]
    rows = piece_table(tfence)
    ensure(c["rows"] == [x[0] for x in rows], f"r4 table rows should be {[x[0] for x in rows]}")
    ensure(c["answer"] == [[str(v), str(bp), str(best)] for _, v, bp, best in rows], "r4 table answer")
    ensure(rows[-1][3] == opt_brute(tfence) == fn["fewest"](tfence) == 5, "r4 table whole fence")
    spike = [1] * 6 + [B]
    ensure(fn["fewest"](spike) == raw_min([1] * 6 + [3]) == 2 and opt_brute(spike) == 2, "r4 example")
    ensure(min(7, horizontal_rows(spike)) == 7 and horizontal_rows(spike) == B, "r4 example pure plans")
    note("r4 table recomputed piece by piece; whole fence 5 == exact optimum; spike example → 2")

    # r5
    c = g["r5"]["check"]
    ensure(int(c["answer"]) == 5000 * 5001 // 2 == 12502500, "r5 check")
    ensure(fn["cost"]([1, 2, 3, 4]) == (10, 4), "r5 example")
    ensure(10 ** 5 * (10 ** 5 + 1) // 2 == 5000050000, "r5 explain: 5 billion at n = 10^5")
    rc, out, _, _ = run_subprocess("import sys; print(sys.getrecursionlimit())", "")
    ensure(out.strip() == "1000", "default recursion limit is 1000")
    note("r5: 5000·5001/2 = 12,502,500; staircase 1 2 3 4 → (10, 4); default recursion limit 1000")

    # text claims checked by instrumenting the boss recursion on random fences:
    # every child call has a strictly smaller range and a floor equal to a real plank height (R3),
    # and no (lo, hi, floor) call ever repeats, so @cache cannot help (R5)
    rng = random.Random(5)
    for _ in range(300):
        h = random_fence(rng, 40)
        seen = set()

        def paint(lo, hi, floor, parent=None):
            if lo == hi:
                return 0
            ensure((lo, hi, floor) not in seen, "a piece was solved twice")
            seen.add((lo, hi, floor))
            ensure(parent is None or (hi - lo < parent and floor in h), "floor/size claim")
            low = min(h[lo:hi])
            s, start = low - floor, lo
            for i in range(lo, hi):
                if h[i] == low:
                    s += paint(start, i, low, hi - lo)
                    start = i + 1
            s += paint(start, hi, low, hi - lo)
            return min(hi - lo, s)
        ensure(paint(0, len(h), 0) == level_dp(h), "instrumented recursion")
    note("claims: no piece is solved twice; every call raises the floor to a real height and shrinks")

    # pitfalls
    floor_bug = final_code.replace("strokes = low - floor", "strokes = low")
    ensure(floor_bug != final_code, "mutant anchor")
    ensure(solve([2, 3, 3, 2]) == 3 and int(run_in_process(floor_bug, fence_input([2, 3, 3, 2]))) == 4,
           "pitfall 1 numbers")
    ensure(solve(spike) == 2, "pitfall 2 numbers")
    ensure("12.5 million" in r["final"]["complexity"] and "12.5 million" in g["r5"]["explain"][0], "12.5 million")
    note("pitfalls: 2 3 3 2 → 3 (floor bug says 4); spike → 2 (pure plans ≥ 7)")

    # continuity: the paint() the player builds in R3/R4 is, line for line, the one inside the boss code
    def statements(code):
        return [ln.split("#")[0].strip() for ln in code.split("\n") if ln.split("#")[0].strip()]
    boss_lines = set(statements(final_code))
    for rid in ("r3", "r4"):
        body = [s for s in statements(g[rid]["code"])
                if not s.startswith(("def horizontal_only", "def fewest_strokes", '"""', "return paint(0"))]
        missing = [s for s in body if s not in boss_lines and s not in ("return strokes", "vertical = hi - lo")]
        ensure(not missing, f"{rid} code drifted from the boss code: {missing}")
    note("continuity: every statement of the R3/R4 paint() appears verbatim in the boss code")

    # labels: in range, ordered, non-overlapping, pointing at the right lines
    code_lines = final_code.rstrip("\n").split("\n")
    expect = {"r5": ["setrecursionlimit"], "r3": ["paint"], "r2": ["low = min(", "low - floor"],
              "r1": ["vertical = hi - lo"], "r4": ["min(vertical, strokes)"]}
    last = 0
    for lab in r["final"]["labels"]:
        a, z = lab["lines"]
        ensure(lab["rung"] in g, f"label rung {lab['rung']}")
        ensure(isinstance(a, int) and isinstance(z, int) and last < a <= z <= len(code_lines),
               f"label lines {lab['lines']}")
        text = "\n".join(code_lines[a - 1:z])
        ensure(all(s in text for s in expect[lab["rung"]]), f"label {lab} does not cover {expect[lab['rung']]}")
        last = z
    note(f"{len(r['final']['labels'])} code labels cover the right lines, in order, without overlap")


# ============================================================================================
# 6. Boss code vs brute force, judge tests, mutants, task
# ============================================================================================

def check_boss(r):
    final_code = r["final"]["code"]
    rng = random.Random(448)
    for n in range(1, 5):
        for h in product(range(1, 4), repeat=n):
            h = list(h)
            ensure(run_in_process(final_code, fence_input(h)) == f"{raw_min(h)}\n", f"boss vs raw on {h}")
    for _ in range(800):
        h = random_fence(rng, 11)
        ensure(run_in_process(final_code, fence_input(h)) == f"{opt_brute(h)}\n", f"boss vs brute on {h}")
    for _ in range(200):
        h = random_fence(rng, 300)
        ensure(run_in_process(final_code, fence_input(h)) == f"{level_dp(h)}\n", f"boss vs level DP on {h}")
    note("boss final.code == exact optimum on all tiny fences + 800 random (n ≤ 11) + 200 random (n ≤ 300)")


def check_tests(r):
    final_code = r["final"]["code"]
    tests = r["final"]["tests"]
    total = 0
    slowest = (0, "")
    for k, t in enumerate(tests):
        h = parse_input(t["input"])
        ensure(h not in OFFICIAL_SAMPLES, f"test {t['name']} reuses an official sample")
        ensure(is_str(t["name"]) and t["output"].endswith("\n"), f"test {k} name/output format")
        want = f"{level_dp(h)}\n"
        if len(h) <= 12:
            ensure(want == f"{opt_brute(h)}\n", f"test {t['name']} level DP vs brute")
        ensure(t["output"] == want, f"test '{t['name']}': stored {t['output']!r}, independent DP says {want!r}")
        rc, out, err, dt = run_subprocess(final_code, t["input"])
        ensure(rc == 0 and out == t["output"], f"test '{t['name']}': program gave {out!r} {err[-200:]}")
        ensure(dt < 1.0, f"test '{t['name']}' took {dt:.2f} s ≥ 1 s")
        total += len(t["input"]) + len(t["output"])
        slowest = max(slowest, (dt, t["name"]))
    ensure(all(len(parse_input(t["input"])) <= 13 for t in tests[:12]), "the first 12 tests are small edge cases")
    note(f"{len(tests)} judge tests: valid inputs, outputs == independent level DP (and brute force when n ≤ 12), "
         f"each < 1 s as a fresh CPython process (slowest {slowest[0]:.2f} s: {slowest[1]}); {total:,} bytes")


MUTANTS = {   # edits of the SHIPPED final code: [(old, new), ...]
    "forgot the floor (strokes = low)": [("strokes = low - floor", "strokes = low")],
    "never chooses vertical (no min)": [("return min(vertical, strokes)", "return strokes")],
    "no recursion limit": [("sys.setrecursionlimit(10000)", "pass")],
    "whole-fence min inside a piece": [("low = min(heights[lo:hi])", "low = min(heights)")],
    "vertical off by one": [("vertical = hi - lo ", "vertical = hi - lo + 1 ")],
    "children keep the old floor": [("paint(start, i, low)", "paint(start, i, floor)"),
                                    ("paint(start, hi, low)", "paint(start, hi, floor)")],
}

OTHER_MUTANTS = {
    "all vertical: print(n)": "n = int(input())\nprint(n)\n",
    "choose once for the whole fence": (
        "n = int(input())\nh = list(map(int, input().split()))\n"
        "print(min(n, sum(max(0, b - a) for a, b in zip([0] + h, h))))\n"),
    "decide by band vs width, without the pieces": (
        "import sys\nsys.setrecursionlimit(10000)\n"
        "n = int(input())\nh = list(map(int, input().split()))\n"
        "def paint(lo, hi, floor):\n"
        "    if lo == hi:\n        return 0\n"
        "    low = min(h[lo:hi])\n"
        "    if low - floor >= hi - lo:\n        return hi - lo\n"
        "    s, start = low - floor, lo\n"
        "    for i in range(lo, hi):\n"
        "        if h[i] == low:\n            s += paint(start, i, low)\n            start = i + 1\n"
        "    return s + paint(start, hi, low)\n"
        "print(paint(0, n, 0))\n"),
}


def check_mutants(r):
    final_code = r["final"]["code"]
    tests = r["final"]["tests"]
    programs = {}
    for name, edits in MUTANTS.items():
        code = final_code
        for old, new in edits:
            ensure(code.count(old) == 1, f"mutant anchor must match once: {old}")
            code = code.replace(old, new)
        programs[name] = code
    programs.update(OTHER_MUTANTS)
    caught = []
    for name, code in programs.items():
        killer = None
        for t in tests:
            try:
                rc, out, err, _ = run_subprocess(code, t["input"], timeout=20)
            except subprocess.TimeoutExpired:
                killer = (t["name"], "timeout")
                break
            if rc != 0 or out != t["output"]:
                killer = (t["name"], "RecursionError" if "RecursionError" in err else ("crash" if rc else "wrong"))
                break
        ensure(killer is not None, f"mutant '{name}' passes every judge test")
        caught.append(f"{name} → {killer[1]} on '{killer[0]}'")
    rc, out, err, _ = run_subprocess(programs["no recursion limit"], tests[-1]["input"])
    ensure(rc != 0 and "RecursionError" in err, "without the limit the staircase must raise RecursionError")
    note(f"all {len(programs)} classic wrong solutions fail the judge:\n        " + "\n        ".join(caught))


def check_task(r):
    g = {x["id"]: x for x in r["rungs"]}
    task = g["r3"]["task"]
    ensure(task is not None and 3 <= len(task["tests"]) <= 8, "r3 task with a few tiny tests")
    reference = ("import sys\n" + g["r3"]["code"] +
                 "data = sys.stdin.read().split()\n"
                 "print(horizontal_only([int(x) for x in data[1:int(data[0]) + 1]]))\n")
    for t in task["tests"]:
        h = parse_input(t["input"])
        ensure(h not in OFFICIAL_SAMPLES, "task test reuses an official sample")
        ensure(t["output"] == f"{horizontal_rows(h)}\n", f"task test {h}")
        ensure(run_in_process(reference, t["input"]) == t["output"], f"task reference on {h}")
    compile(task["starter"], "starter", "exec")
    ensure(run_in_process(task["starter"], task["tests"][0]["input"]) != task["tests"][0]["output"],
           "the starter should not already pass")
    note(f"r3 task: {len(task['tests'])} tests == row-run count; reference passes; starter compiles and fails")


# ============================================================================================
# 7. Optional online re-check
# ============================================================================================

def check_online(r):
    import urllib.request
    ua = {"User-Agent": "Mozilla/5.0 (compatible; raid-verify-script)"}
    req = urllib.request.Request("https://codeforces.com/api/problemset.problems", headers=ua)
    data = json.loads(urllib.request.urlopen(req, timeout=60).read())
    p = [x for x in data["result"]["problems"] if x.get("contestId") == 448 and x.get("index") == "C"]
    ensure(len(p) == 1 and p[0]["name"] == r["boss"]["title"] and p[0].get("rating") == r["boss"]["rating"]
           and p[0]["tags"] == r["boss"]["tags"], f"Codeforces API says {p}")
    note(f"online: Codeforces API 448C = {p[0]['name']!r}, rating {p[0]['rating']}, tags {p[0]['tags']}")
    q = "query q($s: String!) { question(titleSlug: $s) { questionFrontendId title isPaidOnly } }"
    for url, qid in VERIFIED_PRACTICE.items():
        slug = url.rstrip("/").split("/")[-1]
        body = json.dumps({"query": q, "variables": {"s": slug}}).encode()
        req = urllib.request.Request("https://leetcode.com/graphql", data=body,
                                     headers={**ua, "Content-Type": "application/json", "Referer": url})
        ans = json.loads(urllib.request.urlopen(req, timeout=30).read())["data"]["question"]
        ensure(ans and ans["questionFrontendId"] == qid, f"LeetCode {slug}: {ans}")
        note(f"online: LeetCode {qid} '{ans['title']}' exists (paid only: {ans['isPaidOnly']})")


def main():
    global JS_PATH
    if "--file" in sys.argv:              # verify another copy (used to self-test this script)
        JS_PATH = os.path.abspath(sys.argv[sys.argv.index("--file") + 1])
    t0 = time.time()
    try:
        print("[1] load");               raid = load()
        print("[2] schema");             check_schema(raid)
        print("[3] solvers agree");      check_solvers()
        print("[4] rungs");              fns = check_rungs(raid)
        print("[5] checks and numbers"); check_content(raid, fns)
        print("[6] boss");               check_boss(raid)
        print("[7] judge tests");        check_tests(raid)
        print("[8] mutants");            check_mutants(raid)
        print("[9] r3 task");            check_task(raid)
        if "--online" in sys.argv:
            print("[10] online");        check_online(raid)
    except Fail as e:
        print(f"\nVERIFY FAILED: {e}")
        sys.exit(1)
    print(f"\nALL CHECKS PASSED ({len(STATS)} groups, {time.time() - t0:.1f} s)")


if __name__ == "__main__":
    main()
