#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E06 (SQUEEZE & SLIDE) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep06\\compute_numbers.py

Recomputes every on-screen number and every checkpoint answer with assertions, runs every code listing the video
shows in a fresh CPython process (each must be valid Python that solves its problem), cross-checks the stress test
against the site's own Stress Test Lab driver + preset (site/data/stress.js), and writes numbers.json next to this
file. scenes.tsx imports numbers.json for its numbers, traces and code. Exit code 1 if anything disagrees.
"""
import json
import math
import random
import subprocess
import sys
from collections import Counter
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


def load(code, name):
    ns = {}
    exec(code, ns)
    return ns[name]


out = {}
RATE = 10**7  # simple Python steps per second (the site's Constraint Flick model)

# --------------------------------------------------------------------------------------------------
# 01 · COLD OPEN — LC 167, steps 1 (constraints) and 2 (brute force)
# --------------------------------------------------------------------------------------------------
A = [1, 3, 4, 6, 8, 11]
TARGET = 10
N_MAX = 3 * 10**4  # LC 167: 2 <= numbers.length <= 3 * 10^4
pairs = N_MAX * (N_MAX - 1) // 2
check(pairs == 449_985_000, f"all pairs at n = 30,000: {pairs:,}")
check(round(pairs / 1e8, 1) == 4.5, "about 4.5 x 10^8 pairs (four hundred fifty million)")
secs = pairs / RATE
check(round(secs) == 45, f"at 10^7 steps/s: {secs:.2f} s ~ 45 s")
nlogn = N_MAX * math.log2(N_MAX)
check(nlogn / RATE < 0.05, f"n log n at n = 30,000: {nlogn:,.0f} steps, {nlogn / RATE:.3f} s")
check(N_MAX / RATE < 0.01, "n steps at n = 30,000: 0.003 s")

BRUTE_PAIR = """def two_sum(a, target):
    for i in range(len(a)):
        for j in range(i + 1, len(a)):
            if a[i] + a[j] == target:
                return [i + 1, j + 1]"""  # LC 167 answers with positions that count from 1
got, rc = run_listing(BRUTE_PAIR, "print(two_sum([1, 3, 4, 6, 8, 11], 10))\nprint(two_sum([2, 7, 11, 15], 9))")
check(rc == 0 and got.split("\n") == ["[3, 4]", "[1, 2]"], f"brute two_sum runs: {got!r} (LC example [2,7,11,15], 9 -> [1, 2])")
brute_pair = load(BRUTE_PAIR, "two_sum")
check(A[2] + A[3] == TARGET and brute_pair(A, TARGET) == [3, 4], "the example's answer: 4 + 6 = 10 at positions 3, 4")
# the brute force scans pairs in loop order until it hits the answer: how many pairs it checks on the example
scan = [(i, j) for i in range(len(A)) for j in range(i + 1, len(A))]
brute_checks = scan.index((2, 3)) + 1
check(brute_checks == 10, f"brute force checks {brute_checks} pairs before it finds 4 + 6 (of 15)")
out["open"] = {
    "A": A,
    "target": TARGET,
    "nMax": N_MAX,
    "pairs": pairs,
    "pairsShort": "4.5 × 10⁸",
    "rate": RATE,
    "seconds": round(secs),
    "nlognMs": round(nlogn / RATE * 1000),
    "linearMs": round(N_MAX / RATE * 1000, 1),
    "brute": {"code": BRUTE_PAIR, "result": brute_pair(A, TARGET), "values": [A[2], A[3]], "checks": brute_checks},
}

# --------------------------------------------------------------------------------------------------
# 02 · SQUEEZE — step 3 (small cases: the pair grid) and step 4 (the template)
# --------------------------------------------------------------------------------------------------
n = len(A)
grid = [(i, j) for i in range(n) for j in range(i + 1, n)]
check(len(grid) == 15 == n * (n - 1) // 2, "6 numbers -> 15 pairs")
sums = {f"{i},{j}": A[i] + A[j] for i, j in grid}

# the squeeze, one check at a time: which cells each check deletes (a row or a column of what is left)
alive = set(grid)
steps = []
L, R = 0, n - 1
while L < R:
    s = A[L] + A[R]
    if s == TARGET:
        steps.append({"L": L, "R": R, "sum": s, "verdict": "found", "removed": [], "alive": len(alive)})
        break
    if s > TARGET:
        gone = sorted((i, R) for i in range(L, R) if (i, R) in alive)  # R's whole column
        verdict = "big"
    else:
        gone = sorted((L, j) for j in range(L + 1, R + 1) if (L, j) in alive)  # L's whole row
        verdict = "small"
    # the discard is safe: every deleted pair really misses the target (and the answer is never deleted)
    check(all(A[i] + A[j] != TARGET for i, j in gone), f"check {len(steps) + 1}: every deleted pair misses the target")
    check(all((A[i] + A[j] > TARGET) if verdict == "big" else (A[i] + A[j] < TARGET) for i, j in gone), f"check {len(steps) + 1}: deleted pairs are all too {verdict}")
    alive -= set(gone)
    steps.append({"L": L, "R": R, "sum": s, "verdict": verdict, "removed": [list(p) for p in gone], "alive": len(alive)})
    if s > TARGET:
        R -= 1
    else:
        L += 1
check([(st["L"], st["R"], st["sum"], st["verdict"]) for st in steps] == [(0, 5, 12, "big"), (0, 4, 9, "small"), (1, 4, 11, "big"), (1, 3, 9, "small"), (2, 3, 10, "found")], "squeeze trace: 12 big, 9 small, 11 big, 9 small, 10 found")
check([len(st["removed"]) for st in steps] == [5, 4, 3, 2, 0], "each check deletes a row or column: 5, 4, 3, 2 cells")
check(len(steps) == 5 == n - 1, "five checks instead of fifteen (at most n - 1)")
check(alive == {(2, 3)}, "only the answer pair (4, 6) is left")
# cp1 (pre-question): L on 1, R on 11, sum 12 -> every pair that uses 11 is too big; pairs that use 1 are not all too big
col11 = [A[i] + A[5] for i in range(5)]
row1 = [A[0] + A[j] for j in range(1, 6)]
check(col11 == [12, 14, 15, 17, 19] and all(x > TARGET for x in col11), "cp1: every pair that uses 11 is too big (12 14 15 17 19)")
check(any(x < TARGET for x in row1), "cp1: the pairs that use 1 can't all be ruled out by a sum that is too big (1 + 3 = 4)")
# worst case for the squeeze: at most n - 1 checks on random sorted arrays (and it always agrees with the brute force)
SQUEEZE = """def two_sum(a, target):
    left, right = 0, len(a) - 1
    while left < right:
        total = a[left] + a[right]
        if total == target:
            return [left + 1, right + 1]
        if total < target:
            left += 1     # drop the left
        else:
            right -= 1    # drop the right"""
TEST_SQUEEZE = """
import random
rng = random.Random(5)
bad = 0
def brute(a, target):
    for i in range(len(a)):
        for j in range(i + 1, len(a)):
            if a[i] + a[j] == target:
                return [i + 1, j + 1]
for t in range(3000):
    n = rng.randint(2, 12)
    a = sorted(rng.sample(range(-30, 31), n))       # distinct values
    i, j = sorted(rng.sample(range(n), 2))
    target = a[i] + a[j]
    hits = [(x, y) for x in range(n) for y in range(x + 1, n) if a[x] + a[y] == target]
    if len(hits) != 1:                                # LC 167: exactly one solution
        continue
    if two_sum(a, target) != brute(a, target):
        bad += 1
print(bad)
print(two_sum([1, 3, 4, 6, 8, 11], 10), two_sum([1, 3, 2], 4))
"""
got, rc = run_listing(SQUEEZE, TEST_SQUEEZE)
check(rc == 0 and got.split("\n") == ["0", "[3, 4] None"], f"squeeze listing: agrees with brute on random sorted inputs; [3, 4] on the example; misses on unsorted [1, 3, 2] ({got!r})")
out["squeeze"] = {"A": A, "target": TARGET, "pairs": len(grid), "sums": sums, "steps": steps, "checks": len(steps), "code": SQUEEZE}

# --------------------------------------------------------------------------------------------------
# 03 · PROVE IT / BREAK IT — the discard argument, an unsorted counterexample, Container With Most Water
# --------------------------------------------------------------------------------------------------
# the discard argument on the real trace: check 3 (L on 3, R on 8, sum 11, too big)
pL, pR = 1, 4
check(A[pL] + A[pR] == 11 > TARGET, "proof instance: 3 + 8 = 11, too big")
need = TARGET - A[pR]
check(need == 2 and need < A[pL], "8 would need a partner of 2, smaller than 3")
check(all(A[i] < A[pL] for i in range(pL)), "everything left of L is smaller than the left number")
ruled_left = {tuple(p) for st in steps[:2] for p in st["removed"]}
check(all((i, j) in ruled_left for i in range(pL) for j in range(i + 1, n)), "at check 3, every pair that uses a number left of L is already ruled out")
# mirror: check 4 (L on 3, R on 6, sum 9, too small): 3 would need 7, bigger than 6; everything right of R already gone
mL, mR = 1, 3
check(A[mL] + A[mR] == 9 < TARGET and TARGET - A[mL] == 7 > A[mR], "mirror instance: 3 + 6 = 9, 3 would need 7 > 6")
ruled_right = {tuple(p) for st in steps[:3] for p in st["removed"]}
check(all((i, j) in ruled_right for j in range(mR + 1, n) for i in range(j)), "at check 4, every pair that uses a number right of R is already ruled out")
# break it: unsorted [1, 3, 2], target 4
U = [1, 3, 2]
UT = 4
ub = []
L, R = 0, len(U) - 1
while L < R:
    s = U[L] + U[R]
    if s == UT:
        ub.append({"L": L, "R": R, "sum": s, "verdict": "found"})
        break
    ub.append({"L": L, "R": R, "sum": s, "verdict": "small" if s < UT else "big"})
    if s < UT:
        L += 1
    else:
        R -= 1
check([(b["L"], b["R"], b["sum"], b["verdict"]) for b in ub] == [(0, 2, 3, "small"), (1, 2, 5, "big")] and L == R == 1, "unsorted: 1 + 2 = 3 small, 3 + 2 = 5 big, pointers meet at index 1")
u_meet = L
check(brute_pair(U, UT) == [1, 2] and U[0] + U[1] == UT, "the pair they missed: 1 + 3 = 4")
# Container With Most Water
H = [1, 8, 6, 2, 5, 4, 8, 3, 7]
CONTAINER = """def max_area(h):
    left, right, best = 0, len(h) - 1, 0
    while left < right:
        best = max(best, min(h[left], h[right]) * (right - left))
        if h[left] < h[right]:
            left += 1      # drop the shorter wall
        else:
            right -= 1
    return best"""
TEST_CONTAINER = """
import random
def brute(h):
    return max(min(h[i], h[j]) * (j - i) for i in range(len(h)) for j in range(i + 1, len(h)))
rng = random.Random(11)
bad = sum(max_area(h) != brute(h) for h in ([rng.randint(0, 9) for _ in range(rng.randint(2, 12))] for _ in range(3000)))
print(bad, max_area([1, 8, 6, 2, 5, 4, 8, 3, 7]), brute([1, 8, 6, 2, 5, 4, 8, 3, 7]))
"""
got, rc = run_listing(CONTAINER, TEST_CONTAINER)
check(rc == 0 and got == "0 49 49", f"container listing agrees with brute force on 3000 random inputs; 49 on the example ({got!r})")
ctr = []
L, R, best = 0, len(H) - 1, 0
while L < R:
    area = min(H[L], H[R]) * (R - L)
    best = max(best, area)
    move = "L" if H[L] < H[R] else "R"
    ctr.append({"L": L, "R": R, "hL": H[L], "hR": H[R], "width": R - L, "water": min(H[L], H[R]), "area": area, "best": best, "move": move})
    if move == "L":
        L += 1
    else:
        R -= 1
check(ctr[0] == {"L": 0, "R": 8, "hL": 1, "hR": 7, "width": 8, "water": 1, "area": 8, "best": 8, "move": "L"}, "cp2: first step L on height 1, R on height 7, width 8, area 8, the left (shorter) wall moves")
check([c["area"] for c in ctr] == [8, 49, 18, 40, 16, 15, 4, 6] and best == 49, f"container trace areas {[c['area'] for c in ctr]}, best 49")
brute_c = max(min(H[i], H[j]) * (j - i) for i in range(len(H)) for j in range(i + 1, len(H)))
best_pairs = [(i, j) for i in range(len(H)) for j in range(i + 1, len(H)) if min(H[i], H[j]) * (j - i) == brute_c]
check(brute_c == 49 and best_pairs == [(1, 8)], "brute force agrees: 49, walls 8 and 7 at distance 7")
# the proof for cp2: every container that keeps the height-1 wall is narrower and no taller -> never beats 8
keep_left = [min(H[0], H[j]) * j for j in range(1, 8)]
check(max(keep_left) <= 8 and all(min(H[0], H[j]) <= 1 for j in range(1, 8)), f"every container keeping the height-1 wall is narrower and at most 1 tall: areas {keep_left}")
# moving the TALLER wall instead (option A) can't help: with the left wall fixed at height 1, any right wall gives <= 7
keep_tall_moved = [min(H[0], H[j]) * j for j in range(1, 8)]
check(max(keep_tall_moved) < 8, "moving the right (taller) wall only ever finds areas < 8 while height 1 stays")
# the formula demo in beat g (before the squeeze starts): walls 2 and 6
DEMO = (2, 6)
demo_area = min(H[DEMO[0]], H[DEMO[1]]) * (DEMO[1] - DEMO[0])
check((H[2], H[6], demo_area) == (6, 8, 24), "formula demo: walls 2 and 6 (heights 6 and 8) hold min(6, 8) x 4 = 24")
out["prove"] = {
    "demo": {"L": DEMO[0], "R": DEMO[1], "hL": H[DEMO[0]], "hR": H[DEMO[1]], "width": DEMO[1] - DEMO[0], "area": demo_area},
    "proofBig": {"L": pL, "R": pR, "sum": A[pL] + A[pR], "need": need},
    "proofSmall": {"L": mL, "R": mR, "sum": A[mL] + A[mR], "need": TARGET - A[mL]},
    "unsorted": {"U": U, "target": UT, "steps": ub, "meet": u_meet, "missed": [U[0], U[1]]},
    "H": H,
    "container": ctr,
    "best": best,
    "brute": brute_c,
    "bestPair": list(best_pairs[0]),
    "keepLeft": keep_left,
    "code": CONTAINER,
}

# --------------------------------------------------------------------------------------------------
# 04 · SLIDE — LC 3 longest substring without repeating characters
# --------------------------------------------------------------------------------------------------
S = "abcabcbb"
S_MAX = 5 * 10**4  # LC 3: 0 <= s.length <= 5 * 10^4
subs = S_MAX * (S_MAX + 1) // 2
check(subs == 1_250_025_000 and subs > 10**9, f"every substring at 50,000 characters: {subs:,} (over a billion)")
BRUTE_SUB = """def brute(s):            # every substring
    best = 0
    for i in range(len(s)):
        for j in range(i, len(s)):
            if len(set(s[i:j + 1])) == j - i + 1:
                best = max(best, j - i + 1)
    return best"""
SLIDE = """def longest(s):
    last = {}   # char -> last index
    left = best = 0
    for right, c in enumerate(s):
        if c in last:
            left = max(left, last[c] + 1)
        last[c] = right
        best = max(best, right - left + 1)
    return best"""
TEST_SLIDE = """
import random
rng = random.Random(3)
bad = 0
for t in range(4000):
    s = ''.join(rng.choice('abcd') for _ in range(rng.randint(0, 14)))
    bad += longest(s) != brute(s)
print(bad, longest('abcabcbb'), longest('bbbbb'), longest('pwwkew'), longest(''), brute('abcabcbb'))
"""
got, rc = run_listing(BRUTE_SUB + "\n" + SLIDE, TEST_SLIDE)
check(rc == 0 and got == "0 3 1 3 0 3", f"slide listing == brute on 4000 random strings; LC examples 3 1 3 0 ({got!r})")
# the trace the scene animates
trace = []
last, left, best = {}, 0, 0
for right, c in enumerate(S):
    lastBefore = dict(last)
    leftBefore = left
    if c in last:
        left = max(left, last[c] + 1)
    last[c] = right
    best = max(best, right - left + 1)
    trace.append({"r": right, "c": c, "leftBefore": leftBefore, "seen": lastBefore.get(c), "left": left, "last": dict(last), "len": right - left + 1, "best": best})
check([t["left"] for t in trace] == [0, 0, 0, 1, 2, 3, 5, 7], f"window left ends {[t['left'] for t in trace]}")
check([t["len"] for t in trace] == [1, 2, 3, 3, 3, 3, 2, 1] and best == 3, "window lengths 1 2 3 3 3 3 2 1, answer 3")
check(trace[3]["c"] == "a" and trace[3]["leftBefore"] == 0 and trace[3]["seen"] == 0 and trace[3]["left"] == 1, "cp3: R at index 3 (second a), L 0, last['a'] 0 -> L jumps to 1")
check(S[trace[3]["left"]: 4] == "bca", "after the jump the window is 'bca'")
# the key fact: validity is monotone (every sub-window of a repeat-free window is repeat-free), so the best left end
# for each right end never moves left -- checked exhaustively on all strings over 'abc' up to length 7
import itertools
mono_ok = True
for k in range(1, 8):
    for tup in itertools.product("abc", repeat=k):
        s = "".join(tup)
        bestL = []
        for r in range(len(s)):
            l = min(l for l in range(r + 1) if len(set(s[l:r + 1])) == r - l + 1)
            bestL.append(l)
            # monotone: any window inside a valid one is valid
            for a in range(l, r + 1):
                for b in range(a, r + 1):
                    if len(set(s[a:b + 1])) != b - a + 1:
                        mono_ok = False
        if any(bestL[i] > bestL[i + 1] for i in range(len(bestL) - 1)):
            mono_ok = False
check(mono_ok, "the best left end only moves right (exhaustive, all strings over 'abc' up to length 7)")


# variants shown as one-liners: each one-liner is the validity test of a working window solution
def lc424(s, k):  # window length - most common count <= k
    count, left, best, most = Counter(), 0, 0, 0
    for right, c in enumerate(s):
        count[c] += 1
        most = max(most, count[c])
        while right - left + 1 - most > k:
            count[s[left]] -= 1
            left += 1
        best = max(best, right - left + 1)
    return best


def lc424_brute(s, k):
    return max((j - i for i in range(len(s)) for j in range(i + 1, len(s) + 1) if (j - i) - max(Counter(s[i:j]).values()) <= k), default=0)


def lc567(p, s):  # fixed window of len(p), compare counts
    w = len(p)
    need = Counter(p)
    return any(Counter(s[i:i + w]) == need for i in range(len(s) - w + 1))


def lc76(s, t):  # grow right; while the window is valid, shrink it to find the minimum
    need, have = Counter(t), Counter()
    missing, left, best = len(t), 0, None
    for right, c in enumerate(s):
        if have[c] < need[c]:
            missing -= 1
        have[c] += 1
        while missing == 0:  # valid: shrink
            if best is None or right - left + 1 < len(best):
                best = s[left:right + 1]
            have[s[left]] -= 1
            if have[s[left]] < need[s[left]]:
                missing += 1
            left += 1
    return best or ""


check(lc424("ABAB", 2) == 4 and lc424("AABABBA", 1) == 4, "424 examples: ABAB k=2 -> 4, AABABBA k=1 -> 4")
# the example windows the variant cards highlight
V424 = ("AABABBA", 1)
w424 = next((i, i + 4) for i in range(len(V424[0]) - 3) if 4 - max(Counter(V424[0][i:i + 4]).values()) <= V424[1])
check(w424 == (0, 4) and V424[0][0:4] == "AABA", "424 card: window AABA (length 4 - most common 3 = 1 <= k = 1)")
V567 = ("ab", "eidbaooo")
w567 = next(i for i in range(len(V567[1]) - 1) if Counter(V567[1][i:i + 2]) == Counter(V567[0]))
check(w567 == 3 and V567[1][3:5] == "ba", "567 card: fixed window 'ba' at index 3 matches the counts of 'ab'")
V76 = ("ADOBECODEBANC", "ABC")
w76 = V76[0].index(lc76(*V76))
check(lc76(*V76) == "BANC" and w76 == 9, "76 card: shortest window BANC at index 9")
rng = random.Random(7)
check(all(lc424(s, k) == lc424_brute(s, k) for s, k in ((''.join(rng.choice('AB') for _ in range(rng.randint(1, 10))), rng.randint(0, 3)) for _ in range(800))), "424 window == brute on random strings")
check(lc567("ab", "eidbaooo") is True and lc567("ab", "eidboaoo") is False, "567 examples: ab in eidbaooo True, eidboaoo False")
check(lc76("ADOBECODEBANC", "ABC") == "BANC" and lc76("a", "a") == "a" and lc76("a", "aa") == "", "76 examples: ADOBECODEBANC/ABC -> BANC")
out["slide"] = {
    "S": S,
    "sMax": S_MAX,
    "substrings": subs,
    "trace": trace,
    "best": best,
    "bruteCode": BRUTE_SUB,
    "code": SLIDE,
    "cp": {"r": 3, "leftBefore": 0, "seen": 0, "left": 1},
    "bestLeft": [t["left"] for t in trace],
    "variants": [
        {"id": 424, "s": V424[0], "k": V424[1], "from": w424[0], "to": w424[1] - 1, "answer": lc424(*V424)},
        {"id": 567, "p": V567[0], "s": V567[1], "from": w567, "to": w567 + len(V567[0]) - 1, "answer": lc567(*V567)},
        {"id": 76, "s": V76[0], "t": V76[1], "from": w76, "to": w76 + 3, "answer": lc76(*V76)},
    ],
}

# --------------------------------------------------------------------------------------------------
# 05 · TEMPLATE — both pointers only move forward: at most 2n moves
# --------------------------------------------------------------------------------------------------
rng = random.Random(9)
max_ratio_slide = 0.0
max_ratio_sq = 0.0
for _ in range(2000):
    s = "".join(rng.choice("abc") for _ in range(rng.randint(1, 30)))
    last, left, moves_left = {}, 0, 0
    for right, c in enumerate(s):
        if c in last:
            nl = max(left, last[c] + 1)
            moves_left += nl - left
            left = nl
        last[c] = right
    check(moves_left <= len(s) and len(s) + moves_left <= 2 * len(s), "slide: left travels at most n, right n -> at most 2n")
    max_ratio_slide = max(max_ratio_slide, (len(s) + moves_left) / len(s))
    a = sorted(rng.sample(range(100), rng.randint(2, 30)))
    t = rng.randint(0, 200)
    L, R, checks = 0, len(a) - 1, 0
    while L < R:
        checks += 1
        if a[L] + a[R] == t:
            break
        if a[L] + a[R] < t:
            L += 1
        else:
            R -= 1
    check(checks <= len(a) - 1, "squeeze: at most n - 1 checks")
    max_ratio_sq = max(max_ratio_sq, checks / (len(a) - 1))
check(max_ratio_slide <= 2 and max_ratio_sq <= 1, f"move bounds hold (slide <= 2n: max {max_ratio_slide:.2f} n; squeeze <= n - 1)")
# the two example traces the template scene replays: how far each pointer travels
sq_travel = {"L": steps[-1]["L"] - steps[0]["L"], "R": steps[0]["R"] - steps[-1]["R"], "n": len(A)}
check(sq_travel == {"L": 2, "R": 2, "n": 6} and sq_travel["L"] + sq_travel["R"] <= len(A) - 1, "squeeze example: L travels 2, R travels 2 (4 <= n - 1 = 5)")
sl_travel = {"L": trace[-1]["left"] - trace[0]["left"], "R": len(S) - 1, "n": len(S)}
check(sl_travel == {"L": 7, "R": 7, "n": 8} and sl_travel["L"] + sl_travel["R"] <= 2 * len(S), "slide example: L travels 7, R travels 7 (14 <= 2n = 16)")
out["template"] = {"squeeze": sq_travel, "slide": sl_travel}

# --------------------------------------------------------------------------------------------------
# 06 · STRESS TEST — brute force vs a draft without max(); sizes 1..8 over 'ab', 100 tests per size, seed 1
# --------------------------------------------------------------------------------------------------
DRAFT_LINE = "            left = last[c] + 1"
FIX_LINE = "            left = max(left, last[c] + 1)"
check(FIX_LINE in SLIDE, "the fix line is exactly the template's line")
DRAFT = SLIDE.replace(FIX_LINE, DRAFT_LINE).replace("def longest(s):", "def draft(s):")
check(DRAFT.count("\n") == SLIDE.count("\n") and "max(left" not in DRAFT, "the draft differs from the template in one line (no max)")
HARNESS = """import random
def gen(rng, n):                 # like the Range lab
    return ''.join(rng.choice('ab') for _ in range(n))
def stress(fast):
    rng, test = random.Random(1), 0
    for n in range(1, 9):        # small sizes first
        for _ in range(100):
            test += 1
            s = gen(rng, n)
            if fast(s) != brute(s):
                return test, s, fast(s), brute(s)
    return f'all {test} tests pass'"""
got, rc = run_listing(BRUTE_SUB + "\n" + DRAFT + "\n" + SLIDE + "\n" + HARNESS, "print(stress(draft))\nprint(stress(longest))")
check(rc == 0 and got.split("\n") == ["(314, 'baab', 3, 2)", "all 800 tests pass"], f"harness listing: draft fails at test 314 'baab' (3 vs 2); the fix passes all 800 ({got!r})")
draft = load(DRAFT, "draft")
brute = load(BRUTE_SUB, "brute")
longest = load(SLIDE, "longest")
# the run, size by size (what the terminal shows)
rngs = random.Random(1)
test, first, per_size = 0, None, []
for size in range(1, 9):
    ok = 0
    for _ in range(100):
        test += 1
        s = "".join(rngs.choice("ab") for _ in range(size))
        if first is None and draft(s) != brute(s):
            first = {"test": test, "n": size, "s": s, "draft": draft(s), "brute": brute(s), "inSize": test - (size - 1) * 100}
        if draft(s) == brute(s):
            ok += 1
    per_size.append({"n": size, "pass": ok})
check(first == {"test": 314, "n": 4, "s": "baab", "draft": 3, "brute": 2, "inSize": 14}, f"first failure: test 314, size 4, 'baab', draft 3, brute 2 ({first})")
check([p["pass"] for p in per_size[:3]] == [100, 100, 100], "sizes 1-3 all pass")
check(test == 800, "8 sizes x 100 tests = 800")
# the smallest failing size really is 4 (exhaustive), so the first failure (size 4) is already a smallest input
fail_by_len = {k: sorted("".join(t) for t in itertools.product("ab", repeat=k) if draft("".join(t)) != brute("".join(t))) for k in range(1, 6)}
check(fail_by_len[1] == fail_by_len[2] == fail_by_len[3] == [] and fail_by_len[4] == ["abba", "baab"], f"smallest failing strings: {fail_by_len[4]} (none shorter)")
# trace 'baab' with the draft and with the fix: left jumps back from 2 to 1
def lefts(fn_fix, s):
    last, left, rows = {}, 0, []
    for right, c in enumerate(s):
        before = left
        if c in last:
            left = max(left, last[c] + 1) if fn_fix else last[c] + 1
        last[c] = right
        rows.append({"r": right, "c": c, "leftBefore": before, "left": left, "len": right - left + 1, "window": s[left:right + 1]})
    return rows
tb = lefts(False, "baab")
tf = lefts(True, "baab")
check([r["left"] for r in tb] == [0, 0, 2, 1] and tb[3]["window"] == "aab" and tb[3]["len"] == 3, "draft on baab: left 0 0 2 1 -> window 'aab' (both a's), length 3")
check([r["left"] for r in tf] == [0, 0, 2, 2] and max(r["len"] for r in tf) == 2, "fixed on baab: left 0 0 2 2, answer 2")
# fixed: every test passes
check(all(longest(s) == brute(s) for s in ("".join(t) for k in range(0, 11) for t in itertools.product("ab", repeat=k))), "the fix == brute on every string over 'ab' up to length 10")

# cross-check with the site: the Stress Test Lab preset 'Longest substring without repeats' ships this exact bug, and
# the site's own driver (seed 1, sizes 1..8, 100 per size) reports the same first failure
NODE = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify({driver:OPT_DATA.stressDriver,presets:OPT_DATA.stress}))"
SITE_PRESET = None
try:
    D = json.loads(subprocess.check_output(["node", "-e", NODE, str(ROOT / "site" / "data" / "stress.js")], text=True, encoding="utf-8"))
    pre = [p for p in D["presets"] if p["title"] == "Longest substring without repeats"]
    SITE_PRESET = pre[0]["title"] if pre else None
    check(len(pre) == 1, "site preset 'Longest substring without repeats' exists")
    if pre:
        p = pre[0]
        check(any("left = seen[ch] + 1" in l for l in p["fast"]) and any("left = max(left, seen[ch] + 1)" in l for l in p["fixed"]), "site preset's FAST has the same bug (no max), its fix adds max")
        check("rng.choice('ab')" in "\n".join(p["gen"]), "site preset generates strings over 'ab'")
        import contextlib
        import io

        cfg = json.dumps({"gen": "\n".join(p["gen"]), "brute": "\n".join(p["brute"]), "fast": "\n".join(p["fast"]), "seed": 1, "maxn": 8, "per": 100})
        buf = io.StringIO()
        old = sys.stdin
        sys.stdin = io.StringIO(cfg)
        try:
            with contextlib.redirect_stdout(buf):
                exec(compile("\n".join(D["driver"]), "driver.py", "exec"), {"__name__": "__main__"})
        finally:
            sys.stdin = old
        site = json.loads(buf.getvalue().strip().splitlines()[-1])
        check(site.get("test") == 314 and site.get("n") == 4 and site.get("input") == "'baab'", f"site driver, seed 1: first failure test {site.get('test')} n {site.get('n')} input {site.get('input')}")
except FileNotFoundError:
    check(False, "node is needed to read site/data/stress.js")

out["stress"] = {
    "draft": DRAFT,
    "draftLine": DRAFT_LINE,
    "fixLine": FIX_LINE,
    "harness": HARNESS,
    "perSize": per_size,
    "first": first,
    "total": test,
    "traceDraft": tb,
    "traceFixed": tf,
    "sitePreset": SITE_PRESET,
}

# --------------------------------------------------------------------------------------------------
# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30
# --------------------------------------------------------------------------------------------------
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest
for name, code, fs, w in (("brute pair", BRUTE_PAIR, 28, 860), ("squeeze", SQUEEZE, 26, 790), ("squeeze (templates)", SQUEEZE, 24, 790),
                          ("slide (templates)", SLIDE, 24, 810), ("brute substrings", BRUTE_SUB, 24, 840), ("draft", DRAFT, 24, 760),
                          ("harness", HARNESS, 22, 850)):
    ok, longest = fits(code, fs, w)
    check(ok, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")

# --------------------------------------------------------------------------------------------------
# 07 · OUTRO — the pattern card template must run too
# --------------------------------------------------------------------------------------------------
script = json.loads((HERE / "script.json").read_text(encoding="utf-8")) if (HERE / "script.json").exists() else None
if script:
    tpl = script["patternCard"]["template"]
    lines = tpl.split("\n")
    check(len(lines) <= 12, f"pattern card template has {len(lines)} lines (<= 12 fit the card)")
    check(max(map(len, lines)) <= 55, f"pattern card template longest line {max(map(len, lines))} chars (font >= 24 px)")
    sq_part = tpl[: tpl.index("# SLIDE")]
    sl_part = tpl[tpl.index("# SLIDE"):]
    for a_, t_ in ([A, TARGET], [[2, 7, 11, 15], 9], [[-3, -1, 0, 2, 5, 9], 4]):
        env = {"a": a_, "target": t_}
        exec(sq_part, env)
        check(env["left"] < env["right"] and a_[env["left"]] + a_[env["right"]] == t_ and [env["left"] + 1, env["right"] + 1] == brute_pair(a_, t_), f"card SQUEEZE finds the pair in {a_} / {t_}")
    env = {"a": U, "target": UT}
    exec(sq_part, env)
    check(env["left"] == env["right"], "card SQUEEZE on unsorted [1, 3, 2]: pointers meet (no pair)")
    for s_ in ("abcabcbb", "bbbbb", "pwwkew", "", "baab", "abba"):
        env = {"s": s_}
        exec(sl_part, env)
        check(env["best"] == brute(s_), f"card SLIDE gives brute's answer on {s_!r}")
    # match cards: the ids the script queues
    check(script["matches"] == [125, 121, 167, 11, 3, 567, 15, 424, 42, 76], "matches as specified")
    # every checkpoint answer agrees with what is computed here
    cps = script["checkpoints"]
    check(cps["cp1"]["options"][cps["cp1"]["answer"]].startswith("Every pair that uses 11"), "cp1 answer: every pair that uses 11")
    check(cps["cp2"]["options"][cps["cp2"]["answer"]].startswith("The left one"), "cp2 answer: the left one (height 1)")
    check(cps["cp3"]["options"][cps["cp3"]["answer"]] == str(trace[3]["left"]), "cp3 answer: 1")
    check("from 2 to 1" in cps["cp4"]["options"][cps["cp4"]["answer"]], "cp4 answer: left jumped backwards, from 2 to 1")
    if "code" in cps["cp4"]:
        # the code on the cp4 card is the draft's loop
        body = [l.strip() for l in cps["cp4"]["code"].split("\n")]
        check(all(any(b == d.strip() or b == d.strip().split("  #")[0].strip() for d in DRAFT.split("\n")) for b in body), "cp4 card code lines all come from the draft")

# --------------------------------------------------------------------------------------------------
(HERE / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print("open:", {k: v for k, v in out["open"].items() if k != "brute"})
print("squeeze:", [(s["L"], s["R"], s["sum"], s["verdict"], len(s["removed"])) for s in steps])
print("unsorted:", ub, "container:", [(c["L"], c["R"], c["area"], c["move"]) for c in ctr])
print("slide:", [(t["r"], t["c"], t["left"], t["len"]) for t in trace], "substrings", f"{subs:,}")
print("stress:", first, per_size)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
