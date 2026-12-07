#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E16 (TWO STRINGS, ONE TABLE) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep16\\compute_numbers.py

Recomputes every table, trace, count and checkpoint answer with assertions, runs every code listing the video shows
in a fresh CPython process (each must be valid Python that solves its problem), checks each listing and every on-screen
recurrence against independent oracles that never build a table (every subsequence of both strings as sets; every
alignment of index pairs; a breadth-first search over single edits; every set of positions; every split of the third
string ...), checks the two proofs on every pair of short strings, finds the stress test's first failure with the very
harness the video shows, checks every checkpoint option (exactly one is right), the narration's numbers, the
flashcards, the pattern card, the match cards against site/data/problems.js and studio/src/lib/problems.ts, and every
T.word phrase in the scene files, then writes numbers.json next to this file (the scenes import it for their tables,
traces and code). Exit code 1 if anything disagrees.

Conventions: text1 indexes the rows (i = 0..n), text2 the columns (j = 0..m); cell (i, j) is the pair of prefixes
text1[:i], text2[:j]; "up" = (i - 1, j), "left" = (i, j - 1), "diagonal" = (i - 1, j - 1); "steps" are simple Python
steps at 10^7 per second (the site's model).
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
def subseqs(s):
    """every subsequence of s (a string or a tuple), as a set of the same type"""
    res = set()
    for k in range(len(s) + 1):
        for keep in itertools.combinations(range(len(s)), k):
            res.add(type(s)(s[i] for i in keep) if not isinstance(s, str) else "".join(s[i] for i in keep))
    return res


def lcs_enum(a, b):
    """length of the longest common subsequence: the longest member of both subsequence sets"""
    return max(len(x) for x in subseqs(a) & subseqs(b))


def lcs_strings(a, b):
    common = subseqs(a) & subseqs(b)
    best = max(len(x) for x in common)
    return sorted(x for x in common if len(x) == best)


def alignments(a, b):
    """every set of index pairs (p, q), increasing in both, with a[p] == b[q] (a common subsequence, by position)"""
    res = []

    def go(p0, q0, cur):
        res.append(tuple(cur))
        for p in range(p0, len(a)):
            for q in range(q0, len(b)):
                if a[p] == b[q]:
                    cur.append((p, q))
                    go(p + 1, q + 1, cur)
                    cur.pop()

    go(0, 0, [])
    return res


def longest_alignments(a, b):
    al = alignments(a, b)
    best = max(len(x) for x in al)
    return [x for x in al if len(x) == best]


def ed_bfs(a, b):
    """fewest single-letter inserts / deletes / replaces from a to b: breadth-first search over strings"""
    alpha = sorted(set(a + b))
    seen, frontier, d = {a}, [a], 0
    while True:
        if b in seen:
            return d
        nxt = []
        for s in frontier:
            outs = set()
            for k in range(len(s)):
                outs.add(s[:k] + s[k + 1 :])
                for c in alpha:
                    outs.add(s[:k] + c + s[k + 1 :])
            for k in range(len(s) + 1):
                for c in alpha:
                    outs.add(s[:k] + c + s[k:])
            for t in outs:
                if t not in seen and len(t) <= max(len(a), len(b)) + 1:
                    seen.add(t)
                    nxt.append(t)
        frontier, d = nxt, d + 1


def one_edit(s, alpha):
    outs = set()
    for k in range(len(s)):
        outs.add(s[:k] + s[k + 1 :])
        for c in alpha:
            outs.add(s[:k] + c + s[k + 1 :])
    for k in range(len(s) + 1):
        for c in alpha:
            outs.add(s[:k] + c + s[k:])
    outs.discard(s)
    return outs


def count_enum(s, t):
    """ways t appears in s: every set of len(t) positions of s, counted when it spells t"""
    return sum(1 for keep in itertools.combinations(range(len(s)), len(t)) if all(s[p] == c for p, c in zip(keep, t)))


def interleave_enum(s1, s2, s3):
    """can s3 interleave s1 and s2: try every set of positions of s3 that could hold s1"""
    if len(s1) + len(s2) != len(s3):
        return False
    for keep in itertools.combinations(range(len(s3)), len(s1)):
        ks = set(keep)
        if "".join(s3[p] for p in keep) == s1 and "".join(s3[p] for p in range(len(s3)) if p not in ks) == s2:
            return True
    return False


def run_enum(a, b):
    """longest common contiguous run: every start pair, extended while equal"""
    best = 0
    for p in range(len(a)):
        for q in range(len(b)):
            k = 0
            while p + k < len(a) and q + k < len(b) and a[p + k] == b[q + k]:
                k += 1
            best = max(best, k)
    return best


def rand_str(rng, lo, hi, alpha):
    return "".join(rng.choice(alpha) for _ in range(rng.randint(lo, hi)))


# --------------------------------------------------------------------------------------------------
# the recurrences the video shows (on screen as cells reading their neighbours)
# --------------------------------------------------------------------------------------------------
def lcs_table(a, b):
    n, m = len(a), len(b)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            dp[i][j] = dp[i - 1][j - 1] + 1 if a[i - 1] == b[j - 1] else max(dp[i - 1][j], dp[i][j - 1])
    return dp


def ed_table(a, b):
    """Edit Distance: a match takes the diagonal for free, a mismatch 1 + min(diagonal, up, left); base 0, 1, 2 ..."""
    n, m = len(a), len(b)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        dp[i][0] = i
    for j in range(m + 1):
        dp[0][j] = j
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            dp[i][j] = dp[i - 1][j - 1] if a[i - 1] == b[j - 1] else 1 + min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1])
    return dp


def count_table(s, t):
    """Distinct Subsequences: a match adds the diagonal and up, a mismatch takes up; column 0 = 1"""
    n, m = len(s), len(t)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        dp[i][0] = 1
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            dp[i][j] = dp[i - 1][j] + (dp[i - 1][j - 1] if s[i - 1] == t[j - 1] else 0)
    return dp


def inter_table(s1, s2, s3):
    """Interleaving String: s3's letter i + j - 1 comes from s1 (up) or from s2 (left)"""
    n, m = len(s1), len(s2)
    if n + m != len(s3):
        return None
    dp = [[False] * (m + 1) for _ in range(n + 1)]
    dp[0][0] = True
    for i in range(n + 1):
        for j in range(m + 1):
            if i and dp[i - 1][j] and s1[i - 1] == s3[i + j - 1]:
                dp[i][j] = True
            if j and dp[i][j - 1] and s2[j - 1] == s3[i + j - 1]:
                dp[i][j] = True
    return dp


def run_table(a, b):
    """contiguous runs: a match extends the diagonal run, a mismatch resets the cell to 0; the answer is the largest cell"""
    n, m = len(a), len(b)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            dp[i][j] = dp[i - 1][j - 1] + 1 if a[i - 1] == b[j - 1] else 0
    return dp


# --------------------------------------------------------------------------------------------------
# the code listings (exactly what the video shows)
# --------------------------------------------------------------------------------------------------
BRUTE = """def lcs_brute(text1, text2):
    a, b = sorted((text1, text2), key=len)  # a is shorter
    for k in range(len(a), 0, -1):          # longest first
        for keep in combinations(range(len(a)), k):
            i = 0                           # two pointers
            for ch in b:
                if i < k and a[keep[i]] == ch:
                    i += 1
            if i == k:                      # all k found
                return k
    return 0"""

TEMPLATE = """def longest_common_subsequence(text1, text2):
    n, m = len(text1), len(text2)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            if text1[i - 1] == text2[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    return dp[n][m]"""

DRAFT = """def longest_common_subsequence(text1, text2):
    dp = [0] * (len(text2) + 1)         # one row
    for i in range(1, len(text1) + 1):
        for j in range(1, len(text2) + 1):
            if text1[i - 1] == text2[j - 1]:
                dp[j] = dp[j - 1] + 1   # the diagonal?
            else:
                dp[j] = max(dp[j], dp[j - 1])
    return dp[-1]"""

FIXED = """def longest_common_subsequence(text1, text2):
    dp = [0] * (len(text2) + 1)         # one row
    for i in range(1, len(text1) + 1):
        prev = 0                        # old dp[j - 1]
        for j in range(1, len(text2) + 1):
            old = dp[j]                 # save it first
            if text1[i - 1] == text2[j - 1]:
                dp[j] = prev + 1        # the real diagonal
            else:
                dp[j] = max(dp[j], dp[j - 1])
            prev = old
    return dp[-1]"""

GEN = """def random_pair(rng, n):            # letters a and b
    t1 = ''.join(rng.choices('ab', k=rng.randint(1, n)))
    t2 = ''.join(rng.choices('ab', k=rng.randint(1, n)))
    return t1, t2"""

SEED = 16
HARNESS = f"""def stress(fast):
    rng, test = random.Random({SEED}), 0
    for n in range(1, 7):               # small first
        for _ in range(100):
            test += 1
            t1, t2 = random_pair(rng, n)
            if fast(t1, t2) != lcs_brute(t1, t2):
                return test, t1, t2
    return f'all {{test}} tests pass'"""
STRESS_CODE = GEN + "\n\n" + HARNESS

lcs_brute = load(BRUTE, "lcs_brute", {"combinations": itertools.combinations})
template = load(TEMPLATE, "longest_common_subsequence")
draft = load(DRAFT, "longest_common_subsequence")
fixed = load(FIXED, "longest_common_subsequence")
EX1143 = [("abcde", "ace", 3), ("abc", "abc", 3), ("abc", "def", 0)]
for a_, b_, want in EX1143:
    check(lcs_enum(a_, b_) == want == lcs_table(a_, b_)[-1][-1], f"LC 1143 example {a_!r}, {b_!r} -> {want} (oracle)")

# --------------------------------------------------------------------------------------------------
# 01 · THE PROBLEM -- the diff hook, LC 1143, step 1 (constraints), step 2 (brute force)
# --------------------------------------------------------------------------------------------------
V1 = ["def mean(xs):", "    n = len(xs)", "    total = 0", "    for x in xs:", "        total += x", "    return total / n"]
V2 = ["def mean(xs):", "    if not xs:", "        return 0", "    total = 0", "    for x in xs:", "        total += x", "    return total / len(xs)"]
DIFF_L = lcs_enum(tuple(V1), tuple(V2))
dal = longest_alignments(V1, V2)
check(DIFF_L == 4 and len(dal) == 1, f"diff hook: the two versions share {DIFF_L} lines in order, one way only ({len(dal)})")
KEPT = [list(p) for p in dal[0]]
check(KEPT == [[0, 0], [2, 3], [3, 4], [4, 5]] and all(q - p in (0, 1) for p, q in KEPT), f"diff hook: kept lines {KEPT} (each slants down at most a row)")
DELETED = [p for p in range(len(V1)) if p not in {k[0] for k in KEPT}]
INSERTED = [q for q in range(len(V2)) if q not in {k[1] for k in KEPT}]
check(DELETED == [1, 5] and INSERTED == [1, 2, 6], f"diff hook: deleted {DELETED}, inserted {INSERTED}")
check(len(DELETED) + len(INSERTED) == len(V1) + len(V2) - 2 * DIFF_L, "deleted + inserted = n + m - 2 x shared")
for code_ in ("\n".join(V1), "\n".join(V2)):
    ns_ = {}
    exec(code_, ns_)
    check(ns_["mean"]([1, 2, 3, 6]) == 3, "the hook's two versions are valid Python that compute a mean")
out["open"] = {"v1": V1, "v2": V2, "kept": KEPT, "deleted": DELETED, "inserted": INSERTED, "shared": DIFF_L}

# LC 1143 example 1 on the card: a c e is a subsequence of abcde (positions 0, 2, 4); "aec" is not
EXA, EXB = "abcde", "ace"
ex_pos = [EXA.index(c) for c in EXB]
check(ex_pos == [0, 2, 4] and lcs_strings(EXA, EXB) == ["ace"], "example 1: ace sits at positions 0, 2, 4 of abcde")
check("aec" not in subseqs(EXA) and sorted(set(EXA)) == sorted(set("aec" + "bd")), "example 1: aec uses the same letters but is not a subsequence")
out["open"]["ex1"] = {"a": EXA, "b": EXB, "pos": ex_pos, "skipped": [1, 3]}

# step 1: constraints (both strings up to 1,000 lowercase letters)
NMAX = 1000
CELLS = NMAX * NMAX
check(CELLS == 10**6 and CELLS / RATE == 0.1, "n x m = 1,000 x 1,000 = 10^6 steps ≈ 0.1 s")
check((NMAX + 1) ** 2 == 1_002_001, "the table with its empty row and column: 1,001 x 1,001 cells")

# step 2: brute force -- 2^n subsequences of the shorter string, each checked in m steps
BR = {}
for n_ in (10, 20, 30):
    BR[n_] = {"subs": 2**n_, "steps": 2**n_ * n_, "sec": 2**n_ * n_ / RATE}
check(BR[10]["subs"] == 1024 and BR[20]["subs"] == 1_048_576 and BR[30]["subs"] == 1_073_741_824, "2^10, 2^20, 2^30")
check(BR[20]["steps"] == 20_971_520 and round(BR[20]["sec"], 1) == 2.1, f"20 letters each: {BR[20]['steps']:,} steps ≈ {BR[20]['sec']:.1f} s ('about two seconds')")
MIN30 = BR[30]["sec"] / 60
check(BR[30]["steps"] == 32_212_254_720 and 50 < MIN30 < 60 and round(MIN30) == 54, f"30 letters each: {BR[30]['steps']:,} steps ≈ {MIN30:.1f} min ('almost an hour')")
DIG1000 = len(str(2**1000))
check(DIG1000 == 302, f"2^1000 has {DIG1000} digits")
# the keep/skip tree of "ace": 8 leaves, keep before skip at every letter
LEAVES = []
for bits in itertools.product((1, 0), repeat=3):
    LEAVES.append("".join(c for c, b_ in zip(EXB, bits) if b_))
check(LEAVES == ["ace", "ac", "ae", "a", "ce", "c", "e", ""] and len(set(LEAVES)) == 8 == 2**3 and set(LEAVES) == subseqs(EXB), f"keep/skip tree of ace: {LEAVES}")
check(sum(1 for x in LEAVES if x in subseqs(EXA)) == 8, "every subsequence of ace is in abcde (the longest, ace, is found first)")
rc_out, rc = run_listing("from itertools import combinations\n" + BRUTE, "print(*[lcs_brute(a, b) for a, b, _ in " + json.dumps(EX1143) + "])")
check(rc == 0 and rc_out == "3 3 0", f"brute.py: the LeetCode examples ({rc_out!r})")
rng = random.Random(2)
for _ in range(1500):
    a_, b_ = rand_str(rng, 0, 7, "abc"), rand_str(rng, 0, 7, "abc")
    check(lcs_brute(a_, b_) == lcs_enum(a_, b_), f"brute.py == every subsequence ({a_!r}, {b_!r})")
BRL = {"shorter": line_of(BRUTE, "sorted((text1"), "longest": line_of(BRUTE, "range(len(a), 0, -1)"), "subsets": line_of(BRUTE, "combinations(range"), "pointers": [line_of(BRUTE, "i = 0"), line_of(BRUTE, "i += 1")], "found": [line_of(BRUTE, "if i == k"), line_of(BRUTE, "return k")]}
check(BRL == {"shorter": 2, "longest": 3, "subsets": 4, "pointers": [5, 8], "found": [9, 10]} and len(BRUTE.split("\n")) == 11, f"brute.py line map {BRL}")
out["open"].update({"nmax": NMAX, "cells": CELLS, "cellSec": CELLS / RATE, "brute": BRUTE, "bruteLines": BRL, "br": {str(k): v for k, v in BR.items()}, "min30": round(MIN30), "dig1000": DIG1000, "leaves": LEAVES})

# --------------------------------------------------------------------------------------------------
# 02 · SMALL CASES -- bread and beard (cp1), the prefix table (step 3)
# --------------------------------------------------------------------------------------------------
A, B = "bread", "beard"
check(sorted(A) == sorted(B) and A != B, "bread and beard have the same five letters")
L = lcs_enum(A, B)
SOLS = lcs_strings(A, B)
check(L == 4 and SOLS == ["bead"], f"bread / beard: LCS {L} = {SOLS} (the only one)")
BEAD_A = [A.index(c) for c in "bead"]
BEAD_B = [B.index(c) for c in "bead"]
check(BEAD_A == [0, 2, 3, 4] and BEAD_B == [0, 1, 2, 4], f"bead sits at {BEAD_A} in bread and {BEAD_B} in beard")
check(longest_alignments(A, B) == [tuple(zip(BEAD_A, BEAD_B))], "exactly one way to link bead")
SHARED = sum(min(A.count(c), B.count(c)) for c in set(A))
RUN = run_enum(A, B)
RUN_AT = [(p, q) for p in range(len(A) - RUN + 1) for q in range(len(B) - RUN + 1) if A[p : p + RUN] == B[q : q + RUN]]
check(SHARED == 5 and RUN == 2 and RUN_AT == [(2, 1)] and A[2:4] == "ea", f"shared letters {SHARED}; longest run of touching letters {RUN} (ea at {RUN_AT})")


def greedy(a, b):
    """match each letter of a to the next copy in b, from the left"""
    pos, pairs, skipped = 0, [], []
    for p, ch in enumerate(a):
        q = b.find(ch, pos)
        if q >= 0:
            pairs.append((p, q))
            pos = q + 1
        else:
            skipped.append(p)
    return pairs, skipped


GPAIRS, GSKIP = greedy(A, B)
check(GPAIRS == [(0, 0), (1, 3), (4, 4)] and GSKIP == [2, 3] and len(GPAIRS) == 3, f"greedy from the left: {GPAIRS} (b, r, d), skips bread's e and a {GSKIP}")
check(B.index("e") < 3 and B.index("a") < 3, "after the r (beard position 3), beard's e and a are behind")
CP1 = cps["cp1"]
cp1_vals = [int(o) for o in CP1["options"]]
check(cp1_vals == [RUN, len(GPAIRS), L, SHARED] == [2, 3, 4, 5], f"cp1 options = run, greedy, LCS, shared letters ({cp1_vals})")
check([v == L for v in cp1_vals] == [False, False, True, False] and CP1["answer"] == 2, "cp1: exactly one option (C) is right")
check(CP1["code"] == 'text1 = "bread"\ntext2 = "beard"', "cp1 card shows the two words")
check("bead (b, e, a, d)" in CP1["explain"] and "5 counts the shared letters" in CP1["explain"] and "2 is the longest run of touching letters (e a)" in CP1["explain"] and "takes b, r, d" in CP1["explain"] and "so 3" in CP1["explain"], "cp1 explanation")

# the table: one cell per pair of prefixes
DP = lcs_table(A, B)
check(DP == [[0, 0, 0, 0, 0, 0], [0, 1, 1, 1, 1, 1], [0, 1, 1, 1, 2, 2], [0, 1, 2, 2, 2, 2], [0, 1, 2, 3, 3, 3], [0, 1, 2, 3, 3, 4]], f"bread x beard table {DP}")
check(all(DP[i][j] == lcs_enum(A[:i], B[:j]) for i in range(6) for j in range(6)), "every one of the 36 cells == the LCS of its two prefixes (every subsequence)")
check(len(DP) == len(A) + 1 and len(DP[0]) == len(B) + 1 == 6, "six rows and six columns with the empty prefix")
check(all(DP[0][j] == 0 for j in range(6)) and all(DP[i][0] == 0 for i in range(6)), "row 0 and column 0 are zeros")
PROBE = [3, 2]
check(A[:3] == "bre" and B[:2] == "be", "probe cell (3, 2) = bre x be")
out["small"] = {"a": A, "b": B, "lcs": L, "bead": SOLS[0], "beadA": BEAD_A, "beadB": BEAD_B, "shared": SHARED, "run": RUN, "runAt": list(RUN_AT[0]), "greedy": [list(p) for p in GPAIRS], "greedySkip": GSKIP, "dp": DP, "probe": PROBE}

# --------------------------------------------------------------------------------------------------
# 03 · THE LAST LETTERS -- the rule on two cells, the fill, the walk back (step 4)
# --------------------------------------------------------------------------------------------------
# lens 1: bre x be both end in e -> 1 + (br x b); lens 2: bre x bea end in e / a -> max(br x bea, bre x be)
check(A[2] == B[1] == "e" and lcs_enum("br", "b") == 1 and DP[2][1] == 1 and DP[3][2] == 1 + DP[2][1] == 2, "lens 1: e = e, so 1 + (br x b = 1) = 2")
check(A[2] != B[2] and lcs_enum("br", "bea") == 1 == DP[2][3] and lcs_enum("bre", "be") == 2 == DP[3][2] and DP[3][3] == max(DP[2][3], DP[3][2]) == 2, "lens 2: e != a, so max(br x bea = 1, bre x be = 2) = 2")
LENS = {"match": {"cell": [3, 2], "diag": [2, 1], "a": "bre", "b": "be", "inner": 1, "val": 2}, "miss": {"cell": [3, 3], "up": [2, 3], "left": [3, 2], "a": "bre", "b": "bea", "upv": 1, "leftv": 2, "val": 2}}
# the fill, row by row: what each cell reads and which neighbour wins
FILL = []
for i in range(1, 6):
    for j in range(1, 6):
        if A[i - 1] == B[j - 1]:
            FILL.append({"i": i, "j": j, "k": "match", "v": DP[i][j], "win": "diag"})
        else:
            up, left = DP[i - 1][j], DP[i][j - 1]
            FILL.append({"i": i, "j": j, "k": "miss", "v": DP[i][j], "win": "up" if up > left else "left" if left > up else "tie"})
check(len(FILL) == 25 and [c["k"] for c in FILL].count("match") == 5, "25 cells to fill, 5 of them matches (b, r, e, a, d each meet once)")
check(sum(1 for c in FILL if c["win"] == "up") == 7 and sum(1 for c in FILL if c["win"] == "left") == 8 and sum(1 for c in FILL if c["win"] == "tie") == 5, "mismatches: 7 won by up, 8 by left, 5 ties")
check(DP[5][5] == 4, "the corner holds 4")


def walk_back(a, b, dp):
    i, j, path, letters = len(a), len(b), [], []
    while i and j:
        if a[i - 1] == b[j - 1]:
            path.append({"from": [i, j], "to": [i - 1, j - 1], "k": "diag"})
            letters.append(a[i - 1])
            i, j = i - 1, j - 1
        elif dp[i - 1][j] >= dp[i][j - 1]:
            path.append({"from": [i, j], "to": [i - 1, j], "k": "up"})
            i -= 1
        else:
            path.append({"from": [i, j], "to": [i, j - 1], "k": "left"})
            j -= 1
    return path, letters


PATH, LETTERS = walk_back(A, B, DP)
check([p["k"] for p in PATH] == ["diag", "left", "diag", "diag", "up", "diag"] and LETTERS == ["d", "a", "e", "b"] and "".join(reversed(LETTERS)) == "bead", f"walk back: {[p['k'] for p in PATH]}, letters {LETTERS} -> bead")
check(all(DP[p["from"][0] - 1][p["from"][1]] != DP[p["from"][0]][p["from"][1] - 1] for p in PATH if p["k"] != "diag"), "no tie on the walk back (the path is forced)")
out["reduce"] = {"lens": LENS, "fill": FILL, "path": PATH, "letters": LETTERS}

# --------------------------------------------------------------------------------------------------
# 04 · PROVE IT -- mismatch: one last letter is unused; match: some longest answer pairs them (cp2); the cost
# --------------------------------------------------------------------------------------------------
PA, PB = "bre", "bea"
pal = longest_alignments(PA, PB)
check(pal == [((0, 0), (2, 1))], f"bre x bea: the longest answer links b-b and e-e only ({pal})")
check(all((len(PA) - 1 not in {p for p, _ in al}) or (len(PB) - 1 not in {q for _, q in al}) for al in pal), "bre x bea: a longest answer never uses both last letters (bea's a is unused)")
check(lcs_enum(PA, PB[:-1]) == lcs_enum(PA, PB) == DP[3][2], "dropping bea's a loses nothing: bre x be is still 2 (the left cell)")
# both claims on every pair of strings over {a, b, c} up to length 4 (exhaustive), plus random longer ones
n_mis = n_mat = 0
pairs_ = [("".join(x), "".join(y)) for lx in range(1, 5) for ly in range(1, 5) for x in itertools.product("abc", repeat=lx) for y in itertools.product("abc", repeat=ly)]
rng = random.Random(4)
pairs_ += [(rand_str(rng, 5, 7, "abc"), rand_str(rng, 5, 7, "abc")) for _ in range(150)]
for a_, b_ in pairs_:
    if len(a_) > 4 and rng.random() < 0.5:
        continue
    la = longest_alignments(a_, b_)
    best = len(la[0])
    check(best == lcs_enum(a_, b_), "alignments agree with the subsequence sets")
    n_, m_ = len(a_), len(b_)
    if a_[-1] != b_[-1]:
        n_mis += 1
        check(all((n_ - 1 not in {p for p, _ in al}) or (m_ - 1 not in {q for _, q in al}) for al in la), f"mismatch: no longest answer uses both last letters ({a_}, {b_})")
        check(best == max(lcs_enum(a_[:-1], b_), lcs_enum(a_, b_[:-1])), f"mismatch: LCS == max(up, left) ({a_}, {b_})")
    else:
        n_mat += 1
        check(any((n_ - 1, m_ - 1) in al for al in la), f"match: some longest answer pairs the two last letters ({a_}, {b_})")
        check(best == 1 + lcs_enum(a_[:-1], b_[:-1]) if n_ > 1 and m_ > 1 else best == 1, f"match: LCS == 1 + diagonal ({a_}, {b_})")
        for al in la:
            # the exchange: re-pair (or add) so the last pair is (n - 1, m - 1); same length, still increasing
            ps = list(al)
            if (n_ - 1, m_ - 1) not in ps:
                check(ps and (ps[-1][0] == n_ - 1 or ps[-1][1] == m_ - 1), "a longest answer always uses at least one of the two last letters")
                ps[-1] = (n_ - 1, m_ - 1)
            ok = all(a_[p] == b_[q] for p, q in ps) and all(p1 < p2 and q1 < q2 for (p1, q1), (p2, q2) in zip(ps, ps[1:])) and len(ps) == best
            check(ok, f"the exchange keeps a valid longest answer ({a_}, {b_}, {al})")
check(n_mis > 3000 and n_mat > 1500, f"proof checked on {n_mis} mismatched and {n_mat} matched pairs")
# cp2: A is the exchange (checked above); B is false (ad x add); C is false (the diagonal is never the largest); D is false (greedy)
CA, CB = "ad", "add"
cal = longest_alignments(CA, CB)
check(len(cal[0]) == 2 and ((0, 0), (1, 1)) in cal and ((0, 0), (1, 2)) in cal, f"ad x add: one longest answer links d to add's middle d, another to the last d ({cal})")
check(all(DP[i - 1][j - 1] <= min(DP[i - 1][j], DP[i][j - 1]) for i in range(1, 6) for j in range(1, 6)), "the diagonal is never bigger than up or left (bread x beard)")
for a_, b_ in pairs_[:4000]:
    t_ = lcs_table(a_, b_)
    check(all(t_[i - 1][j - 1] <= min(t_[i - 1][j], t_[i][j - 1]) for i in range(1, len(a_) + 1) for j in range(1, len(b_) + 1)), "diagonal <= up, left everywhere")
check(DP[1][4] == 1 and DP[2][4] == 2 and DP[1][5] == 1 and A[:2] == "br", "br x beard: diagonal 1, left 2, up 1")
check(len(GPAIRS) == 3 < L, "D is false: grabbing the r early gave 3, not 4")
CP2 = cps["cp2"]
check(CP2["answer"] == 0 and CP2["options"][0].startswith("Some longest common subsequence pairs") and CP2["options"][1].startswith("Every longest"), "cp2: A is the one right option")
check(CP2["code"] == "bread   b r e a d\nbeard   b e a r d\ndp[5][5] = 1 + dp[4][4]" and DP[5][5] == 1 + DP[4][4] and A[-1] == B[-1] == "d", "cp2 card: both end in d, dp[5][5] = 1 + dp[4][4]")
check("for ad and add" in CP2["explain"] and "(br vs beard: diagonal 1, left 2)" in CP2["explain"] and "taking the r early gave 3, not 4" in CP2["explain"], "cp2 explanation")
STEPS1000_EXP = len(str(2**1000 * 1000)) - 1
check(STEPS1000_EXP == 304 and 10**304 <= 2**1000 * 1000 < 2 * 10**304, "brute force at 1,000 letters: 2^1000 x 1,000 ≈ 1.07·10^304 steps")
out["prove"] = {"pa": PA, "pb": PB, "palign": [list(p) for p in pal[0]], "ca": CA, "cb": CB, "cells": CELLS, "sec": CELLS / RATE, "dig1000": DIG1000, "steps1000exp": STEPS1000_EXP}

# --------------------------------------------------------------------------------------------------
# 05 · TEMPLATE & VARIANTS -- lcs.py, Edit Distance (cp3), counting (115), yes/no (97), runs (718) (step 6)
# --------------------------------------------------------------------------------------------------
rc_out, rc = run_listing(TEMPLATE, "print(*[longest_common_subsequence(a, b) for a, b, _ in " + json.dumps(EX1143) + "], longest_common_subsequence('bread', 'beard'))")
check(rc == 0 and rc_out == "3 3 0 4", f"lcs.py: the LeetCode examples + bread x beard ({rc_out!r})")
rng = random.Random(6)
for _ in range(2000):
    a_, b_ = rand_str(rng, 1, 8, rng.choice(("ab", "abc", "abcd"))), rand_str(rng, 1, 8, rng.choice(("ab", "abc", "abcd")))
    check(template(a_, b_) == lcs_enum(a_, b_), f"lcs.py == every subsequence ({a_!r}, {b_!r})")
TL = {"sizes": line_of(TEMPLATE, "n, m = len"), "table": line_of(TEMPLATE, "dp = [[0]"), "rows": line_of(TEMPLATE, "for i in range"), "cols": line_of(TEMPLATE, "for j in range"), "match": [line_of(TEMPLATE, "if text1[i - 1]"), line_of(TEMPLATE, "dp[i - 1][j - 1] + 1")], "miss": [line_of(TEMPLATE, "else:"), line_of(TEMPLATE, "max(dp[i - 1][j]")], "answer": line_of(TEMPLATE, "return dp[n][m]")}
check(TL == {"sizes": 2, "table": 3, "rows": 4, "cols": 5, "match": [6, 7], "miss": [8, 9], "answer": 10} and len(TEMPLATE.split("\n")) == 10, f"lcs.py line map {TL}")

# Edit Distance on bread -> beard
ED = ed_table(A, B)
check(ED == [[0, 1, 2, 3, 4, 5], [1, 0, 1, 2, 3, 4], [2, 1, 1, 2, 2, 3], [3, 2, 1, 2, 3, 3], [4, 3, 2, 1, 2, 3], [5, 4, 3, 2, 2, 2]], f"edit table bread -> beard {ED}")
EDV = ED[5][5]
check(EDV == 2 == ed_bfs(A, B), "bread -> beard: 2 edits (table == breadth-first search over single edits)")
check(all(ED[i][j] == ed_bfs(A[:i], B[:j]) for i in range(6) for j in range(6) if i + j <= 7), "the edit table's cells == the search (small prefixes)")
ALPHA = sorted(set(A + B))
check(B not in one_edit(A, ALPHA), "1 is wrong: no single edit turns bread into beard")
STEP1 = A[:1] + A[2:]
check(STEP1 == "bead" and STEP1[:3] + "r" + STEP1[3:] == B, "delete the r (bead), insert an r after the a (beard)")
HAM = sum(1 for x, y in zip(A, B) if x != y)
REPL = [(k, A[k], B[k]) for k in range(5) if A[k] != B[k]]
check(HAM == 3 and REPL == [(1, "r", "e"), (2, "e", "a"), (3, "a", "r")], f"three replaces, position by position: {REPL}")
CP3 = cps["cp3"]
cp3_vals = [int(o) for o in CP3["options"]]
check(cp3_vals == [1, EDV, HAM, L] and [v == EDV for v in cp3_vals] == [False, True, False, False] and CP3["answer"] == 1, f"cp3 options = a move, the answer, three replaces, the LCS ({cp3_vals}); exactly one (B) is right")
check(CP3["code"] == 'word1 = "bread"\nword2 = "beard"', "cp3 card shows the two words")
check("Delete the r (bead), then insert an r after the a (beard): 2" in CP3["explain"] and "costs 3" in CP3["explain"] and "4 is the LCS length" in CP3["explain"], "cp3 explanation")
rng = random.Random(7)
for _ in range(1200):
    a_, b_ = rand_str(rng, 0, 4, "abc"), rand_str(rng, 0, 4, "abc")
    check(ed_table(a_, b_)[-1][-1] == ed_bfs(a_, b_), f"edit recurrence == the search ({a_!r}, {b_!r})")
check(all(ED[i][0] == i for i in range(6)) and ED[0] == list(range(6)), "edit base: row 0 and column 0 count 0..5")

# Distinct Subsequences (115): ban in banana
CS, CT = "banana", "ban"
CNT = count_table(CS, CT)
WAYS = [list(k) for k in itertools.combinations(range(len(CS)), len(CT)) if "".join(CS[p] for p in k) == CT]
check(CNT[-1][-1] == 3 == count_enum(CS, CT) and WAYS == [[0, 1, 2], [0, 1, 4], [0, 3, 4]], f"ban in banana: 3 ways {WAYS}")
rng = random.Random(8)
for _ in range(1500):
    s_, t_ = rand_str(rng, 0, 8, "ab"), rand_str(rng, 0, 3, "ab")
    check(count_table(s_, t_)[-1][-1] == count_enum(s_, t_), f"counting recurrence == every set of positions ({s_!r}, {t_!r})")
# Interleaving String (97)
rng = random.Random(9)
n_true = 0
for _ in range(1500):
    s1, s2 = rand_str(rng, 0, 4, "ab"), rand_str(rng, 0, 4, "ab")
    if rng.random() < 0.6:  # a real interleaving half the time
        pool, s3, p1, p2 = [], "", 0, 0
        while p1 < len(s1) or p2 < len(s2):
            if p2 >= len(s2) or (p1 < len(s1) and rng.random() < 0.5):
                s3, p1 = s3 + s1[p1], p1 + 1
            else:
                s3, p2 = s3 + s2[p2], p2 + 1
        if rng.random() < 0.3 and s3:
            k = rng.randrange(len(s3))
            s3 = s3[:k] + ("a" if s3[k] == "b" else "b") + s3[k + 1 :]
    else:
        s3 = rand_str(rng, 0, 8, "ab")
    want = interleave_enum(s1, s2, s3)
    t_ = inter_table(s1, s2, s3)
    got = False if t_ is None else t_[-1][-1]
    n_true += want
    check(got == want, f"interleaving recurrence == every split ({s1!r}, {s2!r}, {s3!r})")
check(n_true > 400, f"interleaving: both answers covered ({n_true} true)")
# the mini example on screen: s3 = a c b d takes a (s1), c (s2), b (s1), d (s2)
IS1, IS2, IS3 = "ab", "cd", "acbd"
IT = inter_table(IS1, IS2, IS3)
check(IT[-1][-1] is True and interleave_enum(IS1, IS2, IS3), "a c b d interleaves ab and cd")
ISTEPS, ii, jj = [], 0, 0
for ch in IS3:
    if ii < len(IS1) and IS1[ii] == ch and IT[ii + 1][jj]:
        ISTEPS.append({"from": "s1", "k": ii, "cell": [ii + 1, jj]})
        ii += 1
    else:
        ISTEPS.append({"from": "s2", "k": jj, "cell": [ii, jj + 1]})
        jj += 1
check([x["from"] for x in ISTEPS] == ["s1", "s2", "s1", "s2"] and all(IT[x["cell"][0]][x["cell"][1]] for x in ISTEPS), f"a c b d: the letters come from s1, s2, s1, s2 ({ISTEPS})")
check(not interleave_enum(IS1, IS2, "abdc") and inter_table(IS1, IS2, "abdc")[-1][-1] is False, "a b d c does not interleave ab and cd (d before c)")
# contiguous runs (718): bread x beard as runs -> e a = 2 (step three's option 2)
RT = run_table(A, B)
RMAX = max(max(r) for r in RT)
RCELL = [[i, j] for i in range(6) for j in range(6) if RT[i][j] == RMAX]
check(RMAX == 2 == RUN and RCELL == [[4, 3]] and A[2:4] == B[1:3] == "ea", f"runs: the largest cell is {RMAX} at {RCELL} (e a)")
check(RT[5][5] == 1 and RT[5][5] != RMAX, "the corner (1) is not the answer for runs: the largest cell anywhere is")
rng = random.Random(10)
for _ in range(1500):
    a_, b_ = rand_str(rng, 1, 7, "abc"), rand_str(rng, 1, 7, "abc")
    check(max(max(r) for r in run_table(a_, b_)) == run_enum(a_, b_), f"run recurrence == every start pair ({a_!r}, {b_!r})")
VARIANTS = [
    {"id": 1143, "match": "↖ + 1", "miss": "max(↑, ←)", "base": "0s", "answer": "the corner"},
    {"id": 72, "match": "↖", "miss": "1 + min(↖, ↑, ←)", "base": "0, 1, 2 …", "answer": "the corner"},
    {"id": 115, "match": "↖ + ↑", "miss": "↑", "base": "column 0 = 1", "answer": "the corner"},
    {"id": 97, "match": "↑ or ←", "miss": "if s3's letter fits", "base": "dp[0][0] = True", "answer": "the corner"},
    {"id": 718, "match": "↖ + 1", "miss": "0", "base": "0s", "answer": "the largest cell"},
]
out["template"] = {"inter": {"s1": IS1, "s2": IS2, "s3": IS3, "steps": ISTEPS}, "code": TEMPLATE, "lines": TL, "ed": ED, "edv": EDV, "step1": STEP1, "ham": HAM, "repl": REPL, "cs": CS, "ct": CT, "ways": WAYS, "cnt": CNT, "runs": RT, "rmax": RMAX, "rcell": RCELL[0], "variants": VARIANTS}

# --------------------------------------------------------------------------------------------------
# 06 · STRESS TEST -- a one-row draft that reads an overwritten cell (step 7)
# --------------------------------------------------------------------------------------------------
check(draft.__code__ is not fixed.__code__ and "prev + 1" in FIXED and "dp[j - 1] + 1" in DRAFT, "fixed.py differs from draft.py by the saved diagonal")
EXTAIL = "print(*[longest_common_subsequence(a, b) for a, b, _ in " + json.dumps(EX1143) + "])"
rc_out, rc = run_listing(DRAFT, EXTAIL)
check(rc == 0 and rc_out == "3 3 0", f"the draft passes all three LeetCode examples ({rc_out!r})")
BRUTE_RUN = "import random\nfrom itertools import combinations\n" + BRUTE
TAIL_RUN = "\n" + STRESS_CODE + "\nprint(stress(longest_common_subsequence))"
rc_out, rc = run_listing(BRUTE_RUN + "\n" + DRAFT, TAIL_RUN)
check(rc == 0 and rc_out == "(102, 'a', 'aa')", f"harness: the draft first fails at test 102, 'a' vs 'aa' ({rc_out!r})")
rc_out, rc = run_listing(BRUTE_RUN + "\n" + FIXED, TAIL_RUN + "\n" + EXTAIL)
check(rc == 0 and rc_out.split("\n") == ["all 600 tests pass", "3 3 0"], f"harness: the fix passes all 600 and the examples ({rc_out!r})")


def run_harness(fn):
    gen = load(GEN, "random_pair")
    rng_ = random.Random(SEED)
    test, first, per, pairs_seen = 0, None, [], []
    for n_ in range(1, 7):
        bad = 0
        for _ in range(100):
            test += 1
            t1, t2 = gen(rng_, n_)
            check(1 <= len(t1) <= n_ and 1 <= len(t2) <= n_ and set(t1 + t2) <= {"a", "b"}, "the generator makes valid inputs (1..n letters of a and b)")
            want = lcs_enum(t1, t2)
            check(lcs_brute(t1, t2) == want == template(t1, t2), "the oracle (brute force) == every subsequence == the 2-D table on every test")
            got = fn(t1, t2)
            pairs_seen.append((t1, t2))
            if got != want:
                bad += 1
                if first is None:
                    first = {"test": test, "n": n_, "t1": t1, "t2": t2, "draft": got, "brute": want}
        per.append({"n": n_, "bad": bad})
    return first, per, test, pairs_seen


FIRST, PER, TOTAL, SEEN = run_harness(draft)
check(FIRST == {"test": 102, "n": 2, "t1": "a", "t2": "aa", "draft": 2, "brute": 1} and TOTAL == 600, f"first mismatch: test 102, 'a' vs 'aa': draft 2 vs 1 ({FIRST})")
check([p["bad"] for p in PER] == [0, 13, 23, 23, 29, 45], f"draft mismatches per 100 tests, sizes 1..6: {[p['bad'] for p in PER]}")
FFIX, PER_FIX, _, _ = run_harness(fixed)
check(FFIX is None and all(p["bad"] == 0 for p in PER_FIX), "the fix never disagrees with the oracle")
rng = random.Random(11)
for _ in range(2000):
    a_, b_ = rand_str(rng, 1, 9, rng.choice(("ab", "abc"))), rand_str(rng, 1, 9, rng.choice(("ab", "abc")))
    check(fixed(a_, b_) == template(a_, b_) == lcs_enum(a_, b_) if len(a_) + len(b_) <= 14 else fixed(a_, b_) == template(a_, b_), "the fix == the 2-D table")


# the draft computes "left + 1" on a match: wrong exactly when the left cell is ahead of the diagonal
def draft_trace(t1, t2):
    dp = [0] * (len(t2) + 1)
    ev = [{"k": "start", "row": dp[:]}]
    for i in range(1, len(t1) + 1):
        for j in range(1, len(t2) + 1):
            if t1[i - 1] == t2[j - 1]:
                ev.append({"k": "match", "i": i, "j": j, "read": dp[j - 1], "v": dp[j - 1] + 1})
                dp[j] = dp[j - 1] + 1
            else:
                ev.append({"k": "miss", "i": i, "j": j, "v": max(dp[j], dp[j - 1])})
                dp[j] = max(dp[j], dp[j - 1])
            ev[-1]["row"] = dp[:]
    return ev


def fixed_trace(t1, t2):
    dp = [0] * (len(t2) + 1)
    ev = [{"k": "start", "row": dp[:]}]
    for i in range(1, len(t1) + 1):
        prev = 0
        for j in range(1, len(t2) + 1):
            old = dp[j]
            if t1[i - 1] == t2[j - 1]:
                dp[j] = prev + 1
                ev.append({"k": "match", "i": i, "j": j, "prev": prev, "old": old, "v": dp[j]})
            else:
                dp[j] = max(dp[j], dp[j - 1])
                ev.append({"k": "miss", "i": i, "j": j, "prev": prev, "old": old, "v": dp[j]})
            prev = old
            ev[-1]["row"] = dp[:]
    return ev


DTR = draft_trace("a", "aa")
FTR = fixed_trace("a", "aa")
check([(e["k"], e.get("j"), e.get("read"), e["row"]) for e in DTR] == [("start", None, None, [0, 0, 0]), ("match", 1, 0, [0, 1, 0]), ("match", 2, 1, [0, 1, 2])], f"draft trace on 'a' x 'aa': {DTR}")
check([(e["k"], e.get("j"), e.get("prev"), e["row"]) for e in FTR] == [("start", None, None, [0, 0, 0]), ("match", 1, 0, [0, 1, 0]), ("match", 2, 0, [0, 1, 1])], f"fixed trace on 'a' x 'aa': {FTR}")
check(lcs_table("a", "aa") == [[0, 0, 0], [0, 1, 1]] and lcs_table("a", "aa")[0][1] == 0, "the real diagonal for cell (1, 2) is dp[0][1] = 0; the left cell dp[1][1] = 1")
for t1, t2 in SEEN:
    t_ = lcs_table(t1, t2)
    wrong = any(t1[i - 1] == t2[j - 1] and t_[i][j - 1] > t_[i - 1][j - 1] for i in range(1, len(t1) + 1) for j in range(1, len(t2) + 1))
    check((draft(t1, t2) != template(t1, t2)) <= wrong, "the draft can only go wrong at a match whose left cell is ahead of the diagonal")
# the LeetCode examples: at every match the left cell equals the diagonal, so 'left + 1' happens to be right
for a_, b_, _ in EX1143:
    t_ = lcs_table(a_, b_)
    ms = [(i, j) for i in range(1, len(a_) + 1) for j in range(1, len(b_) + 1) if a_[i - 1] == b_[j - 1]]
    check(all(t_[i][j - 1] == t_[i - 1][j - 1] for i, j in ms), f"example {a_!r}, {b_!r}: at every match, left == diagonal ({len(ms)} matches)")
t1_ = lcs_table("abcde", "ace")
EX1M = [{"ch": "abcde"[i - 1], "cell": [i, j], "left": t1_[i][j - 1], "diag": t1_[i - 1][j - 1]} for i in range(1, 6) for j in range(1, 4) if "abcde"[i - 1] == "ace"[j - 1]]
check([(m["ch"], m["left"], m["diag"]) for m in EX1M] == [("a", 0, 0), ("c", 1, 1), ("e", 2, 2)], f"example 1's matches: left = diagonal at a, c, e ({EX1M})")
# cp4: only D explains it
CP4 = cps["cp4"]
check(CP4["answer"] == 3 and CP4["prompt"].startswith('longest_common_subsequence("a", "aa"): the draft returns 2, brute force 1'), "cp4 = the failing test, answer D")
check(lcs_brute("a", "aa") == 1 == lcs_enum("a", "aa") and "aa" not in subseqs("a"), "A is false: brute force is right (aa is not a subsequence of a)")
check(all(lcs_brute(t1, t2) == lcs_enum(t1, t2) for t1, t2 in SEEN), "A is false: brute force == every subsequence on all 600 tests (repeats included)")
check(FIXED.count("[0] * (len(text2) + 1)") == 1 and DRAFT.count("[0] * (len(text2) + 1)") == 1, "B is false: draft and fix both keep one cell per prefix of text2 (len + 1), and the fix passes")


def plus_one_max(t1, t2):
    dp = [[0] * (len(t2) + 1) for _ in range(len(t1) + 1)]
    for i in range(1, len(t1) + 1):
        for j in range(1, len(t2) + 1):
            dp[i][j] = max(dp[i - 1][j], dp[i][j - 1]) + 1 if t1[i - 1] == t2[j - 1] else max(dp[i - 1][j], dp[i][j - 1])
    return dp[-1][-1]


check(plus_one_max("a", "aa") == 2 and sum(plus_one_max(t1, t2) != lcs_enum(t1, t2) for t1, t2 in SEEN) > 100, "C is false: max(up, left) + 1 also gives 2, and fails over a hundred of the tests")
cp4_code = [l.strip() for l in DRAFT.split("\n")[3:8]]
check([l.strip() for l in CP4["code"].split("\n")] == [re.sub(r"\s+#.*$", "", l) for l in cp4_code], "cp4 card code = the draft's inner loop")
check("all 600 tests pass" in CP4["explain"] and "at j = 2 it already holds this row's 1" in CP4["explain"] and "max(up, left) + 1 also gives 2" in CP4["explain"], "cp4 explanation")
DRL = {"row": line_of(DRAFT, "dp = [0]"), "rows": line_of(DRAFT, "for i in range"), "cols": line_of(DRAFT, "for j in range"), "match": [line_of(DRAFT, "if text1[i - 1]"), line_of(DRAFT, "dp[j - 1] + 1")], "bug": line_of(DRAFT, "dp[j - 1] + 1"), "miss": [line_of(DRAFT, "else:"), line_of(DRAFT, "max(dp[j], dp[j - 1])")], "answer": line_of(DRAFT, "return dp[-1]")}
check(DRL == {"row": 2, "rows": 3, "cols": 4, "match": [5, 6], "bug": 6, "miss": [7, 8], "answer": 9} and len(DRAFT.split("\n")) == 9, f"draft.py line map {DRL}")
FXL = {"prev0": line_of(FIXED, "prev = 0"), "old": line_of(FIXED, "old = dp[j]"), "diag": line_of(FIXED, "dp[j] = prev + 1"), "prevOld": line_of(FIXED, "prev = old"), "answer": line_of(FIXED, "return dp[-1]")}
check(FXL == {"prev0": 4, "old": 6, "diag": 8, "prevOld": 11, "answer": 12} and len(FIXED.split("\n")) == 12, f"fixed.py line map {FXL}")
STL = {"gen": [1, line_of(STRESS_CODE, "return t1, t2")], "seed": line_of(STRESS_CODE, "random.Random"), "sizes": line_of(STRESS_CODE, "range(1, 7)"), "hundred": line_of(STRESS_CODE, "range(100)"), "oracle": line_of(STRESS_CODE, "lcs_brute(t1, t2)")}
check(STL == {"gen": [1, 4], "seed": 7, "sizes": 8, "hundred": 9, "oracle": 12} and len(STRESS_CODE.split("\n")) == 14, f"stress.py line map {STL}")
out["stress"] = {"ex1Matches": EX1M, "draft": DRAFT, "fixed": FIXED, "stressCode": STRESS_CODE, "first": FIRST, "perSize": PER, "total": TOTAL, "draftTrace": DTR, "fixedTrace": FTR, "draftLines": DRL, "fixedLines": FXL, "stressLines": STL}


# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30; height = 66 + lines*fs*1.55 + 28
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


WIDTHS = {
    "brute": (BRUTE, 20, 880, 262),
    "template": (TEMPLATE, 20, 860, 262),
    "draft": (DRAFT, 20, 860, 262),
    "fixed": (FIXED, 20, 860, 262),
    "stress": (STRESS_CODE, 18, 800, 262),
}
for name, (code, fs, w, y0) in WIDTHS.items():
    ok_, longest = fits(code, fs, w)
    check(ok_, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")
    h = 66 + len(code.split("\n")) * fs * 1.55 + 28
    check(y0 + h <= 946, f"{name} listing ({len(code.split(chr(10)))} lines at {fs}px) ends above the key chip (y {y0 + h:.0f})")
out["widths"] = {k_: {"fs": v[1], "w": v[2]} for k_, v in WIDTHS.items()}

# --------------------------------------------------------------------------------------------------
# 07 · OUTRO -- pattern card, checkpoints, matches, problems.ts / problems.js, narration numbers
# --------------------------------------------------------------------------------------------------
tpl = script["patternCard"]["template"]
lines = tpl.split("\n")
longest_tpl = max(map(len, lines))
tpl_fs = max(17, min(26, math.floor(800 / (0.6 * longest_tpl))))
check(len(lines) == 8 and tpl_fs == 24 and len(lines) * tpl_fs * 1.55 <= 502, f"pattern card template: {len(lines)} lines at {tpl_fs}px fit the card (longest {longest_tpl} chars)")
TPL_FN = "def solve(a, b):\n    n, m = len(a), len(b)\n" + "\n".join("    " + l for l in lines)
solve = load(TPL_FN, "solve")
rng = random.Random(12)
for _ in range(1500):
    a_, b_ = rand_str(rng, 1, 8, "abc"), rand_str(rng, 1, 8, "abc")
    check(solve(a_, b_) == lcs_enum(a_, b_), "the card's template solves LC 1143")
check(solve(A, B) == 4, "the card's template on bread x beard = 4")
check(all(len(r) <= 46 for r in script["patternCard"]["rules"]), "pattern card rules stay short (<= 46 chars)")
MATCHES = [1143, 718, 1035, 97, 72, 115, 1092]
check(script["matches"] == MATCHES, "matches as specified")
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3", "cp4")) == "CABD", "answer letters C, A, B, D (all different)")
for c in ("cp1", "cp2", "cp3", "cp4"):
    check(len(cps[c]["options"]) == 4 and len(set(cps[c]["options"])) == 4, f"{c}: 4 distinct options")
check(cps["cp1"]["kind"] == "prequestion" and all(cps[c]["kind"] == "mcq" for c in ("cp2", "cp3", "cp4")), "1 pre-question + 3 graded checkpoints")
FC = script["flashcards"]
check(len(FC) == 6, "6 flashcards")
check("about 10⁶ cells (≈ 0.1 s)" in FC[0]["a"] and "20 letters each ≈ 2 s, 30 ≈ 54 minutes" in FC[0]["a"], "flashcard 1 numbers")
check("(n + 1) × (m + 1) cells" in FC[1]["a"], "flashcard 2")
check("For bread and beard it's 4: bead." in FC[2]["a"], "flashcard 3 = the worked table")
check("Not every longest answer does: ad and add." in FC[3]["a"], "flashcard 4 = the counterexample")
check("(bread → beard = 2)" in FC[4]["a"] and "(ban in banana: 3)" in FC[4]["a"], "flashcard 5 numbers")
check('Test 102 of 600: text1 = "a", text2 = "aa": draft 2, brute force 1' in FC[5]["a"] and "all 600 pass" in FC[5]["a"], "flashcard 6 numbers")
OBJ = script["objectives"]
check("n × m ≈ 10⁶" in OBJ[0] and "(about 0.1 s)" in OBJ[0] and "20 letters each ≈ 2 s, 30 ≈ 54 min" in OBJ[0] and "read bead back from the corner" in OBJ[1] and "LC 115" in OBJ[3] and "LC 97" in OBJ[3] and "LC 718" in OBJ[3], "objectives numbers")
# problems.ts and the site bank carry the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT_P = {
    1143: ("Longest Common Subsequence", "Medium", 1700, "longest-common-subsequence"),
    718: ("Maximum Length of Repeated Subarray", "Medium", 1700, "maximum-length-of-repeated-subarray"),
    1035: ("Uncrossed Lines", "Medium", 1800, "uncrossed-lines"),
    97: ("Interleaving String", "Medium", 1850, "interleaving-string"),
    72: ("Edit Distance", "Medium", 1900, "edit-distance"),
    115: ("Distinct Subsequences", "Hard", 1900, "distinct-subsequences"),
    1092: ("Shortest Common Supersequence", "Hard", 2000, "shortest-common-supersequence"),
}
# two more added to the bank with this episode (practice, not on the match cards)
EXTRA_P = {
    583: ("Delete Operation for Two Strings", "Medium", 1650, "delete-operation-for-two-strings"),
    516: ("Longest Palindromic Subsequence", "Medium", 1750, "longest-palindromic-subsequence"),
}
NEW_IDS = [583, 718, 516, 1035, 97, 115, 1092]
check(list(WANT_P) == MATCHES and [WANT_P[i][2] for i in MATCHES] == sorted(WANT_P[i][2] for i in MATCHES), "matches are in rating order")
check(script["ratingBand"] == [WANT_P[1143][2], WANT_P[1092][2]], "rating band = the easiest and the hardest match")
# zerotrac's public contest ratings (github.com/zerotrac/leetcode_problem_rating, ratings.txt, fetched 2026-12-06), rounded to
# the nearest 50 like the bank. The rest predate the contests zerotrac rates (weekly 63 on) or were never contest problems,
# so theirs are estimates: 583 (deletions = n + m - 2 LCS) a notch below 1143's bank 1700; 718 next to it; 516 at zerotrac's
# palindrome cousins 1216 (1753.91) and 1312 (1786.69); 97 between 1035 and 72; 115 next to 72 (bank 1900), below 1092.
ZEROTRAC = {1035: 1805.5947071171, 1092: 1976.7214151234}
ZEROTRAC_NEAR = {1216: 1753.9062487685, 1312: 1786.6885430540, 1458: 1823.5831437787}
for pid, z in ZEROTRAC.items():
    check(WANT_P[pid][2] == 50 * round(z / 50), f"#{pid}: zerotrac {z} rounds to {50 * round(z / 50)}")
check(ZEROTRAC_NEAR[1216] < 1775 < ZEROTRAC_NEAR[1312] and EXTRA_P[516][2] == 50 * round(ZEROTRAC_NEAR[1216] / 50), "516's estimate sits with its palindrome cousins (1216 -> 1750)")
check(EXTRA_P[583][2] < WANT_P[1143][2] <= WANT_P[718][2] < WANT_P[1035][2] < WANT_P[97][2] < WANT_P[72][2] <= WANT_P[115][2] < WANT_P[1092][2], "the estimates keep the order 583 < 1143 <= 718 < 1035 < 97 < 72 <= 115 < 1092")
for pid, (title, diff, rating, _) in WANT_P.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
NODEJS = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify({p:OPT_DATA.problems,f:OPT_DATA.patternFamilies}))"
try:
    J = json.loads(subprocess.check_output(["node", "-e", NODEJS, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))
    BANK = {p["id"]: p for p in J["p"]}
    fam2d = [f for f in J["f"] if f["id"] == "dp-2d"]
    check(len(fam2d) == 1 and fam2d[0]["prefixes"] == ["2D", "Interval DP"] and fam2d[0]["confusable"] == ["dp-1d", "knapsack", "backtracking"], "pattern family dp-2d unchanged (prefixes 2D / Interval DP)")
    for pid, (title, diff, rating, slug) in {**WANT_P, **EXTRA_P}.items():
        p = BANK.get(pid)
        want_ep = "ep16" if pid in NEW_IDS else None
        check(bool(p) and (p["title"], p["difficulty"], p["rating"], p["topic"], p.get("episode"), p["slug"]) == (title, diff, rating, script["topic"], want_ep, slug), f"problems.js #{pid} = {title} / {diff} / {rating} / {script['topic']} / {want_ep} / {slug}")
        check(bool(p) and len(p["hints"]) == 3 and p["insight"] and p["hook"] and p["pattern"].startswith("2D"), f"#{pid}: hook, 3 hints, insight, a 2D… pattern")
        check(bool(p) and sum(1 for f in J["f"] if any(p["pattern"].startswith(x) for x in f["prefixes"])) == 1, f"#{pid}: its pattern maps to exactly one family")
    check(sorted(p["id"] for p in BANK.values() if p.get("episode") == "ep16") == sorted(NEW_IDS), "the bank's ep16 problems are exactly the 7 new ones")
    check(set(MATCHES) - set(NEW_IDS) == {1143, 72} and all(BANK[i].get("episode") is None for i in (1143, 72, 62, 64, 5)), "1143 and 72 stay as they were (no episode field), like 62, 64 and 5")
    check(len(BANK) == len(J["p"]), "no duplicate problem ids in the bank")
except FileNotFoundError:
    check(False, "node is needed to read site/data/problems.js")
# the narration's spoken numbers come from the computations above
beats = {}
for sc in script["scenes"]:
    for b_ in sc["beats"]:
        beats[(sc["id"], b_["id"])] = b_.get("say", "")
        if b_.get("key"):
            check(b_["key"] in b_.get("say", ""), f"key {sc['id']}.{b_['id']} {b_['key']!r} is verbatim")
SAYS = {
    ("open", "c"): ["LeetCode eleven forty-three: Longest Common Subsequence", "keeps the order, but may skip letters"],
    ("open", "e"): ["up to a thousand lowercase letters", "about a million pairs of positions", "Anything exponential won't"],
    ("open", "f"): ["two to the n subsequences", "longest first", "With twenty letters each, that's about two seconds", "With thirty, almost an hour", "a perfect oracle"],
    ("small", "a"): ["the same five letters: bread and beard"],
    ("small", "b"): ["C: four", "Bead appears in both words", "Five ignores the order", "Two is only the longest run of touching letters", "grabs the r, which skips the e and the a: just three"],
    ("small", "c"): ["six rows and six columns", "the first row and column are all zeros"],
    ("reduce", "a"): ["both end in e", "add one to the answer without them", "the last letters differ"],
    ("reduce", "b"): ["the whole words: four"],
    ("reduce", "c"): ["you get bead"],
    ("prove", "c"): ["A: some longest answer pairs them", "same length, still in order"],
    ("prove", "d"): ["n times m steps", "a million when both strings have a thousand letters", "about a tenth of a second"],
    ("template", "b"): ["How many edits turn bread into beard?"],
    ("template", "c"): ["B: two", "Delete the r, then insert it after the a", "three replaces cost three", "add the diagonal and the cell above"],
    ("stress", "a"): ["passes all three LeetCode examples", "D P of j minus one"],
    ("stress", "b"): ["one letter, then two, up to six", "A hundred per size"],
    ("stress", "c"): ["test one hundred and two: text one is a, and text two is a, a.", "The draft says two", "Brute force says one"],
    ("stress", "d"): ["all six hundred tests pass"],
    ("stress", "e"): ["One letter against two was enough", "the cell to the left still equalled the diagonal"],
    ("outro", "c"): ["Seven matches", "Longest Common Subsequence at about seventeen hundred", "Shortest Common Supersequence at about two thousand"],
}
for k_, phrases in SAYS.items():
    for ph in phrases:
        check(ph in beats[k_], f"narration {k_[0]}.{k_[1]} says {ph!r}")
check(CELLS == 10**6 and round(BR[20]["sec"]) == 2 and 50 < MIN30 < 60, "spoken: a million, about two seconds, almost an hour")
check(L == 4 and SHARED == 5 and RUN == 2 and len(GPAIRS) == 3 and len(A) + 1 == 6, "spoken: four, five, two, three, six rows")
check(EDV == 2 and HAM == 3, "spoken: two edits, three replaces")
check(FIRST["test"] == 102 and FIRST["t1"] == "a" and FIRST["t2"] == "aa" and FIRST["draft"] == 2 and FIRST["brute"] == 1 and TOTAL == 600 and [p["n"] for p in PER] == list(range(1, 7)), "spoken: test 102, a vs a a, two vs one, six hundred tests, sizes 1 to 6")
check(WANT_P[1143][2] == 1700 and WANT_P[1092][2] == 2000 and len(MATCHES) == 7, "outro: 'about seventeen hundred' (#1143) ... 'about two thousand' (#1092)")
# every T.word phrase in the scene files is verbatim in its beat
SC = "".join(p.read_text(encoding="utf-8") for p in sorted(HERE.glob("*.tsx")))
nword = 0
for sidn, chunk in re.findall(r"/\* @scene (\w+) \*/(.*?)/\* @end \*/", SC, re.S):
    for bid, phrase in re.findall(r'T\.word\("(\w+)",\s*"([^"]+)"', chunk):
        nword += 1
        check(phrase in beats.get((sidn, bid), ""), f"T.word {sidn}.{bid} {phrase!r} is verbatim in its say")
out["outro"] = {"tWordPhrases": nword, "tplFs": tpl_fs}

# --------------------------------------------------------------------------------------------------
(HERE / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"open: diff shares {DIFF_L} lines | brute 20 letters {BR[20]['steps']:,} steps ({BR[20]['sec']:.1f} s), 30 letters {MIN30:.1f} min | 2^1000: {DIG1000} digits")
print(f"small: bread x beard LCS {L} {SOLS}, greedy {len(GPAIRS)}, shared {SHARED}, run {RUN}")
print(f"reduce: corner {DP[5][5]}, walk back {[p['k'] for p in PATH]} -> {''.join(reversed(LETTERS))}")
print(f"prove: {n_mis} mismatched + {n_mat} matched pairs checked")
print(f"template: edit bread -> beard {EDV}, ban in banana {CNT[-1][-1]}, runs max {RMAX} at {RCELL}")
print("stress:", FIRST, [p["bad"] for p in PER])
print("T.word phrases checked:", nword)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
