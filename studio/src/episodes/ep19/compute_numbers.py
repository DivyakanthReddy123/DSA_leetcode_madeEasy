#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E19 (BITS) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep19\\compute_numbers.py

Recomputes every bit row, XOR, trace, count and checkpoint answer with assertions, runs every code listing the video
shows in a fresh CPython process (each must be valid Python; the solutions must solve their problem), checks every
listing against independent oracles that use no bit tricks (a dictionary of counts, every pair, bin(n).count("1"),
ordinary +, a set difference), checks the proofs on every small input (XOR cancels pairs in any order; i >> 1 < i;
n & (n - 1) clears exactly the lowest 1 bit; in 32 bits the carry is a multiple of 2^k after k rounds, so it dies
within 32 rounds; in Python the unmasked loop never ends exactly when the signs differ and the sum is >= 0), finds the
stress test's first failure with the very harness the video shows, checks every checkpoint option (exactly one is
right) by running it, the narration's numbers, the flashcards, the objectives, the pattern card, the match cards
against site/data/problems.js and studio/src/lib/problems.ts, and every T.word phrase in the scene files, then writes
numbers.json next to this file (the scenes import it for their rows, traces and code).
Exit code 1 if anything disagrees.

Conventions: bit rows are written most significant bit first ("101100" = 44); "steps" are simple Python steps at
10^7 per second (the site's model); a "round" of the addition loop is one a, b = a ^ b, (a & b) << 1.
"""
import itertools
import json
import math
import random
import re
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
    return cond


def run_listing(code, tail, timeout=120):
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


def bits(v, w):
    """v as a w-wide bit string, most significant first (v >= 0)"""
    check(0 <= v < 2**w, f"{v} fits in {w} bits")
    return format(v, f"0{w}b")


def popcount(v):
    return bin(v).count("1")


out = {}
RATE = 10**7
MASK = 0xFFFFFFFF
I32_MIN, I32_MAX = -(2**31), 2**31 - 1
script = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
cps = script["checkpoints"]

# --------------------------------------------------------------------------------------------------
# the code listings (exactly what the video shows)
# --------------------------------------------------------------------------------------------------
COUNT_PY = """from collections import Counter

def single_dict(nums):
    counts = Counter(nums)            # value -> how many times
    return next(v for v, k in counts.items() if k == 1)"""

PAIRS_PY = """def single_pairs(nums):
    for x in nums:
        copies = 0
        for y in nums:                # against every number
            if y == x:
                copies += 1
        if copies == 1:
            return x"""

SINGLE_PY = """def single_number(nums):
    x = 0
    for v in nums:
        x ^= v                        # pairs cancel
    return x"""

BITS_PY = """def count_bits(n):
    dp = [0] * (n + 1)
    for i in range(1, n + 1):
        dp[i] = dp[i >> 1] + (i & 1)  # i >> 1: already counted
    return dp"""

DRAFT_PY = """def get_sum(a, b, cap=100):           # cap: for testing
    for _ in range(cap):
        if b == 0:                    # no carry left
            return a
        a, b = a ^ b, (a & b) << 1    # XOR, then the carries
    return None                       # still carrying: no end"""

SEED = 12
STRESS_PY = f"""def stress(get_sum):
    rng, test = random.Random({SEED}), 0
    for size in range(1, 9):              # small first
        for _ in range(100):
            test += 1
            a = rng.randint(-size, size)
            b = rng.randint(-size, size)
            if get_sum(a, b) != a + b:    # the oracle: plain +
                return test, (a, b), get_sum(a, b)
    return f'all {{test}} tests pass'"""

FIXED_PY = """MASK = 0xFFFFFFFF                     # 32 one bits
def get_sum(a, b, cap=100):
    a, b = a & MASK, b & MASK         # keep 32 bits
    for _ in range(cap):
        if b == 0:                    # bit 31 set: negative
            return a if a <= 0x7FFFFFFF else ~(a ^ MASK)
        a, b = (a ^ b) & MASK, ((a & b) << 1) & MASK
    return None"""

single_dict = load(COUNT_PY, "single_dict")
single_pairs = load(PAIRS_PY, "single_pairs")
single_number = load(SINGLE_PY, "single_number")
count_bits = load(BITS_PY, "count_bits")
draft = load(DRAFT_PY, "get_sum")
fixed = load(FIXED_PY, "get_sum")

EX136 = [([2, 2, 1], 1), ([4, 1, 2, 1, 2], 4), ([1], 1)]
EX338 = [(2, [0, 1, 1]), (5, [0, 1, 1, 2, 1, 2])]
EX371 = [((1, 2), 3), ((2, 3), 5)]
for fn_code, name in ((COUNT_PY, "single_dict"), (PAIRS_PY, "single_pairs"), (SINGLE_PY, "single_number")):
    rc_out, rc = run_listing(fn_code, f"print(*[{name}(nums) for nums, _ in {EX136!r}])")
    check(rc == 0 and rc_out == "1 4 1", f"{name} in a fresh process: the three LeetCode examples ({rc_out!r})")
rc_out, rc = run_listing(BITS_PY, f"print(*[count_bits(n) for n, _ in {EX338!r}], sep='|')")
check(rc == 0 and rc_out == "[0, 1, 1]|[0, 1, 1, 2, 1, 2]", f"bits.py in a fresh process: both LeetCode examples ({rc_out!r})")
for code_, label in ((DRAFT_PY, "draft.py"), (FIXED_PY, "fixed.py")):
    rc_out, rc = run_listing(code_, f"print(*[get_sum(a, b) for (a, b), _ in {EX371!r}])")
    check(rc == 0 and rc_out == "3 5", f"{label} in a fresh process: both LeetCode examples ({rc_out!r})")


def oracle136(nums):
    """a dictionary of counts: the value seen once"""
    c = {}
    for v in nums:
        c[v] = c.get(v, 0) + 1
    (once,) = [v for v, k in c.items() if k == 1]
    return once


for nums, want in EX136:
    check(single_dict(nums) == single_pairs(nums) == single_number(nums) == oracle136(nums) == want, f"LC 136 example {nums} -> {want} (count.py, pairs.py, single.py, the oracle)")

# --------------------------------------------------------------------------------------------------
# 01 · THE HOOK -- thirteen as a row of bits; three moves on it
# --------------------------------------------------------------------------------------------------
H = 13
HB = bits(H, 4)
check(HB == "1101" and H == 8 + 4 + 1, "thirteen is 1101: eight, plus four, plus one")
PLACES = [8, 4, 2, 1]
check(sum(p for p, c in zip(PLACES, HB) if c == "1") == H, "the lit places add up to 13")
XOR_H, AND_H, SHR_H = H ^ H, H & (H - 1), H >> 1
check((XOR_H, AND_H, SHR_H) == (0, 12, 6) and bits(AND_H, 4) == "1100" and bits(SHR_H, 4) == "0110", "13 ^ 13 = 0000, 13 & 12 = 1100 (the lowest 1 bit cleared), 13 >> 1 = 0110")
check(popcount(H) - popcount(AND_H) == 1 and (H ^ AND_H) == (H & -H), "13 & 12 clears exactly the lowest 1 bit (13 & -13 = 1)")
out["hook"] = {"n": H, "bits": HB, "places": PLACES, "xor": bits(XOR_H, 4), "nm1": bits(H - 1, 4), "and": bits(AND_H, 4), "shr": bits(SHR_H, 4), "andV": AND_H, "shrV": SHR_H}

# --------------------------------------------------------------------------------------------------
# 02 · LC 136, CONSTRAINTS, BRUTE FORCE (steps 1-2)
# --------------------------------------------------------------------------------------------------
NMAX = 3 * 10**4
VMAX = 3 * 10**4
N_ODD = max(n for n in range(1, NMAX + 1) if n % 2 == 1)  # every value twice but one: the length is odd
check(N_ODD == 29_999, "the longest valid list has 29,999 numbers (odd: pairs + one)")
KEYS = (N_ODD + 1) // 2
check(KEYS == 15_000 and 2 * VMAX + 1 >= KEYS, "a dictionary of counts holds up to 15,000 keys ('up to fifteen thousand keys'), and the value range has room for them")
PAIR_CHECKS = N_ODD * N_ODD  # pairs.py: the loner last, every x compared with all n numbers


def pairs_checks(nums):
    """pairs.py, instrumented: how many y == x comparisons it makes"""
    n_chk = 0
    for x in nums:
        copies = 0
        for y in nums:
            n_chk += 1
            if y == x:
                copies += 1
        if copies == 1:
            return n_chk, x
    return n_chk, None


for k_ in (0, 1, 2, 5, 20):
    worst = [v for v in range(1, k_ + 1) for _ in (0, 1)] + [0]  # the loner last
    chk_, got_ = pairs_checks(worst)
    check(chk_ == len(worst) ** 2 and got_ == 0, f"pairs.py with the loner last makes n² checks (n = {len(worst)})")
check(PAIR_CHECKS == 899_940_001 and 8.9e8 < PAIR_CHECKS < 9.1e8, f"every number against every other: {PAIR_CHECKS:,} checks ('nine hundred million')")
PAIR_SEC = PAIR_CHECKS / RATE
check(85 <= PAIR_SEC <= 95, f"... about {PAIR_SEC:.0f} s ('about a minute and a half')")
LINES_COUNT = {"counter": line_of(COUNT_PY, "Counter(nums)"), "ret": line_of(COUNT_PY, "return next")}
LINES_PAIRS = {"outer": line_of(PAIRS_PY, "for x in nums"), "inner": line_of(PAIRS_PY, "for y in nums"), "test": line_of(PAIRS_PY, "if y == x"), "ret": line_of(PAIRS_PY, "return x")}
check(LINES_COUNT == {"counter": 4, "ret": 5} and LINES_PAIRS == {"outer": 2, "inner": 4, "test": 5, "ret": 8}, f"line maps {LINES_COUNT} {LINES_PAIRS}")
out["open"] = {
    "ex": [{"in": a, "out": b} for a, b in EX136],
    "nmax": NMAX,
    "vmax": VMAX,
    "nOdd": N_ODD,
    "keys": KEYS,
    "pairChecks": PAIR_CHECKS,
    "pairSec": round(PAIR_SEC),
    "count": COUNT_PY,
    "pairs": PAIRS_PY,
    "countLines": LINES_COUNT,
    "pairsLines": LINES_PAIRS,
}

# --------------------------------------------------------------------------------------------------
# 03 · SMALL CASES -- 4, 1, 2, 1, 2 in binary, column by column (cp1)
# --------------------------------------------------------------------------------------------------
FIVE = [4, 1, 2, 1, 2]
W3 = 3
ROWS = [bits(v, W3) for v in FIVE]
check(ROWS == ["100", "001", "010", "001", "010"], f"the five in binary, three bits each {ROWS}")
COL_COUNT = [sum(int(r[c]) for r in ROWS) for c in range(W3)]  # left (fours) .. right (ones)
check(COL_COUNT == [1, 2, 2], f"1s per column, left to right: {COL_COUNT}")
LONER_BITS = "".join(str(k % 2) for k in COL_COUNT)
check(LONER_BITS == "100" and int(LONER_BITS, 2) == 4 == oracle136(FIVE), "an odd count per column gives 100 = 4, the loner")
# which rows hold each column's 1s (the pairs the answer beat links)
COL_ROWS = [[i for i, r in enumerate(ROWS) if r[c] == "1"] for c in range(W3)]
check(COL_ROWS == [[0], [2, 4], [1, 3]] and FIVE[2] == FIVE[4] == 2 and FIVE[1] == FIVE[3] == 1, "right column: the two 1s (rows 2, 4); middle: the two 2s (rows 3, 5); left: the 4 alone")
CP1R = {
    "A": int("".join("1" if k > 0 else "0" for k in COL_COUNT), 2),  # any
    "B": int("".join("1" if k == len(FIVE) else "0" for k in COL_COUNT), 2),  # all
    "C": sum(FIVE) % 2**W3,  # the low three bits of the sum
    "D": int(LONER_BITS, 2),  # odd count
}
check(CP1R == {"A": 7, "B": 0, "C": 2, "D": 4} and sum(FIVE) == 10 and bits(sum(FIVE), 4) == "1010", f"cp1: any -> 7, all -> 0, the sum 10 = 1010 -> 010 = 2, odd -> 4 ({CP1R})")
check([k_ for k_, v in CP1R.items() if v == 4] == ["D"], "cp1: exactly one rule (D) gives the loner")
CP1 = cps["cp1"]
check(CP1["code"] == "\n".join(f"{v} = {r}" for v, r in zip(FIVE, ROWS)) and len(CP1["code"].split("\n")) == 5, "cp1 card code = the five in binary (5 lines)")
check(CP1["answer"] == 3 and CP1["options"][3].startswith("1 if the column holds an odd number of 1s") and CP1["options"][0].startswith("1 if any") and CP1["options"][1].startswith("1 if all") and "their sum, 10" in CP1["options"][2], "cp1 options A any · B all · C the sum · D odd; answer D")
check("111 = 7" in CP1["explain"] and "000 = 0" in CP1["explain"] and "10 = 1010" in CP1["explain"] and "give 2" in CP1["explain"], "cp1 explain numbers")
out["small"] = {"five": FIVE, "rows": ROWS, "colCount": COL_COUNT, "colRows": COL_ROWS, "loner": LONER_BITS, "cp1": CP1R}

# --------------------------------------------------------------------------------------------------
# 04 · REDUCE + PROVE -- XOR; pairs cancel in any order (steps 4-5)
# --------------------------------------------------------------------------------------------------
TRUTH = [[p, q, p ^ q] for p in (0, 1) for q in (0, 1)]
check(TRUTH == [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]], "the XOR truth table")
check(all(((p + q) % 2) == r for p, q, r in TRUTH), "XOR = the column sum without the carry (an odd count)")
check(H ^ H == 0 and H ^ 0 == H, "13 ^ 13 = 0 and 13 ^ 0 = 13")
for x_ in range(-300, 301):
    check(x_ ^ x_ == 0 and x_ ^ 0 == x_, f"x ^ x = 0 and x ^ 0 = x for {x_} (Python, negatives included)")
for p_, q_, r_ in itertools.product(range(-8, 9), repeat=3):
    check(p_ ^ q_ == q_ ^ p_ and (p_ ^ q_) ^ r_ == p_ ^ (q_ ^ r_), "XOR is commutative and associative")
# the proof on every short list: any order of any list of pairs + one loner XORs to the loner
n_perm = 0
for k_ in range(0, 3):
    for vals in itertools.permutations(range(-3, 4), k_ + 1):
        loner, pairs = vals[0], vals[1:]
        lst = [loner] + list(pairs) * 2
        for perm in set(itertools.permutations(lst)):
            n_perm += 1
            acc = 0
            for v in perm:
                acc ^= v
            check(acc == loner, "every order of pairs + a loner XORs to the loner")
check(n_perm > 1000, f"the any-order proof checked on {n_perm:,} orders")
RUN = [0]
for v in FIVE:
    RUN.append(RUN[-1] ^ v)
check(RUN == [0, 4, 5, 7, 6, 4], f"the running XOR in the given order {RUN}")
SORTED5 = sorted(FIVE)
check(SORTED5 == [1, 1, 2, 2, 4] and (1 ^ 1) == 0 == (2 ^ 2) and 0 ^ 0 ^ 4 == 4, "slid together: 1 1 2 2 4 -> 0, 0, 4")
ORDER5 = sorted(range(5), key=lambda k: (FIVE[k], k))  # input index of each sorted position
check([FIVE[k] for k in ORDER5] == SORTED5 and ORDER5 == [1, 3, 2, 4, 0], f"the slide order {ORDER5}")
out["reduce"] = {"truth": TRUTH, "x": H, "xBits": HB, "run": RUN, "runBits": [bits(v, W3) for v in RUN], "sorted": SORTED5, "order": ORDER5}

# --------------------------------------------------------------------------------------------------
# 05 · TEMPLATE + VARIANTS -- single.py (+ step 7); 268; 260 (cp2)
# --------------------------------------------------------------------------------------------------
rng = random.Random(136)
n_rand = n_neg = 0
for _ in range(1000):
    k_ = rng.randint(0, 9)
    pool = rng.sample(range(-VMAX, VMAX + 1), k_ + 1) if rng.random() < 0.5 else rng.sample(range(-20, 21), k_ + 1)
    nums = [pool[0]] + pool[1:] * 2
    rng.shuffle(nums)
    check(len(nums) <= NMAX and all(-VMAX <= v <= VMAX for v in nums), "a valid LC 136 input")
    n_rand += 1
    n_neg += any(v < 0 for v in nums)
    check(single_number(nums) == single_dict(nums) == oracle136(nums), f"single.py == the dictionary ({nums})")
check(n_rand == 1000 and n_neg >= 700, f"step seven: {n_rand:,} random lists ({n_neg} with negative numbers), every answer matches ('a thousand random lists with negative numbers')")
check((-3) ^ (-3) == 0 and (-3 ^ 5 ^ -3) == 5, "negative numbers XOR as two's complement: -3 ^ -3 = 0")
SL = {"init": line_of(SINGLE_PY, "x = 0"), "loop": line_of(SINGLE_PY, "for v in nums"), "xor": line_of(SINGLE_PY, "x ^= v"), "ret": line_of(SINGLE_PY, "return x")}
check(SL == {"init": 2, "loop": 3, "xor": 4, "ret": 5} and len(SINGLE_PY.split("\n")) == 5, f"single.py line map {SL}")
# 268 Missing Number: LeetCode's example 1
M268 = [3, 0, 1]
N268 = len(M268)
RANGE268 = list(range(N268 + 1))
x268 = 0
for v in RANGE268 + M268:
    x268 ^= v
check(x268 == 2 == (set(RANGE268) - set(M268)).pop(), "268 example 1: [3, 0, 1] -> 2 (XOR 0..3 with the values)")
PAIRS268 = [[v, M268.index(v)] for v in RANGE268 if v in M268]  # range value -> its index in the list
check(PAIRS268 == [[0, 1], [1, 2], [3, 0]], f"268: 0, 1 and 3 appear twice ({PAIRS268})")
missing268 = load("def missing(nums):\n    x = len(nums)\n    for i, v in enumerate(nums):\n        x ^= i ^ v\n    return x", "missing")
for nums, want in [([3, 0, 1], 2), ([0, 1], 2), ([9, 6, 4, 2, 3, 5, 7, 0, 1], 8)]:
    check(missing268(nums) == want, f"268 example {nums} -> {want}")
rng = random.Random(268)
for _ in range(1000):
    n_ = rng.randint(1, 40)
    gap = rng.randint(0, n_)
    nums = [v for v in range(n_ + 1) if v != gap]
    rng.shuffle(nums)
    check(missing268(nums) == gap, "268: XOR 0..n with the values leaves the gap")
# 260 Single Number III: LeetCode's example 1
N260 = [1, 2, 1, 3, 2, 5]
X260 = 0
for v in N260:
    X260 ^= v
LOW260 = X260 & -X260
G_HAS = [v for v in N260 if v & LOW260]
G_NOT = [v for v in N260 if not v & LOW260]


def xor_all(vs):
    acc = 0
    for v in vs:
        acc ^= v
    return acc


check(X260 == 6 == 3 ^ 5 and bits(X260, 3) == "110" and LOW260 == 2 and bits(LOW260, 3) == "010", "260: x = 3 ^ 5 = 6 = 110, x & -x = 2 = 010")
check(G_HAS == [2, 3, 2] and G_NOT == [1, 1, 5] and xor_all(G_HAS) == 3 and xor_all(G_NOT) == 5, "260: split on 2 -> [2, 3, 2] -> 3 and [1, 1, 5] -> 5")
check(bits(3, 3) == "011" and bits(5, 3) == "101" and [c1 != c2 for c1, c2 in zip(bits(3, 3), bits(5, 3))] == [True, True, False], "3 = 011 and 5 = 101 differ in the two columns where x = 110 has a 1")


def split_ok(nums, mask):
    a_, b_ = sorted(v for v, k in Counter(nums).items() if k == 1)
    return bool(a_ & mask) != bool(b_ & mask)


CP2R = {"A": 1, "B": LOW260, "C": X260, "D": 8}
CP2OK = {k_: split_ok(N260, m) for k_, m in CP2R.items()}
check(CP2OK == {"A": False, "B": True, "C": False, "D": False}, f"cp2: only the mask 2 = x & -x separates 3 and 5 ({CP2OK})")
check(3 & 1 and 5 & 1 and (3 & 6) == 2 and (5 & 6) == 4 and not 3 & 8 and not 5 & 8, "cp2 A: both odd · C: 3 & 6 = 2 and 5 & 6 = 4 · D: neither has 8")
check(8 == 2 ** X260.bit_length(), "cp2 D: 8 is the bit just above x's top bit")
check(split_ok(N260, 4), "(the other 1 bit of x, 4, would split them too: any 1 bit of x works; the card offers only the lowest)")
CP2 = cps["cp2"]
check(CP2["answer"] == 1 and CP2["options"][1].startswith("2 = x & −x") and CP2["options"][0].startswith("1:") and CP2["options"][2].startswith("6:") and CP2["options"][3].startswith("8:"), "cp2 options A 1 · B 2 · C 6 · D 8; answer B")
check("[1, 2, 1, 3, 2, 5]" in CP2["prompt"] and "x = 3 ^ 5 = 6" in CP2["prompt"] and "110" in CP2["prompt"] and len(CP2["code"].split("\n")) <= 5, "cp2 prompt numbers, code card <= 5 lines")
for nums, want in [([1, 2, 1, 3, 2, 5], [3, 5]), ([-1, 0], [-1, 0]), ([0, 1], [0, 1])]:
    x_ = xor_all(nums)
    lo_ = x_ & -x_
    a_ = xor_all([v for v in nums if v & lo_])
    check(sorted([a_, x_ ^ a_]) == want, f"260 example {nums} -> {want}")
rng = random.Random(260)
for _ in range(1000):
    vals = rng.sample(range(-50, 51), rng.randint(2, 7)) if rng.random() < 0.7 else rng.sample([I32_MIN, I32_MAX, -1, 0, 1, 7, -7], rng.randint(2, 5))
    nums = vals[:2] + vals[2:] * 2
    rng.shuffle(nums)
    x_ = xor_all(nums)
    lo_ = x_ & -x_
    check(lo_ > 0 and lo_ & (lo_ - 1) == 0 and x_ & lo_, "x & -x is a single 1 bit of x, also for negative x")
    a_ = xor_all([v for v in nums if v & lo_])
    check(sorted([a_, x_ ^ a_]) == sorted(vals[:2]), f"260: the split finds both loners ({nums})")
out["variants"] = {"m268": M268, "range268": RANGE268, "pairs268": PAIRS268, "x268": x268, "n260": N260, "x260": X260, "low260": LOW260, "has": G_HAS, "not": G_NOT, "cp2": CP2R, "code": SINGLE_PY, "lines": SL, "stressN": n_rand}

# --------------------------------------------------------------------------------------------------
# 06 · COUNTING BITS -- 338 (lap 2), 191's n & (n - 1) (cp3), dp over i >> 1
# --------------------------------------------------------------------------------------------------
N338 = 10**5
BITLEN = N338.bit_length()
check(BITLEN == 17 and 2**16 <= N338 < 2**17, "numbers up to 10^5 have at most 17 bits ('about seventeen checks each')")
BIT_BY_BIT = sum(i.bit_length() for i in range(N338 + 1))
check(BIT_BY_BIT <= 17 * (N338 + 1) and 1.5e6 < BIT_BY_BIT < 1.7e6, f"bit by bit, 0..10^5 costs {BIT_BY_BIT:,} checks (<= 17 each, ≈ 1.6·10⁶)")
check(BIT_BY_BIT / RATE < 0.2, "... under 0.2 s: it fits")
# 191 on 44
N191 = 44
B44, B43 = bits(N191, 6), bits(N191 - 1, 6)
AND44 = N191 & (N191 - 1)
check(B44 == "101100" and B43 == "101011" and AND44 == 40 and bits(AND44, 6) == "101000", "44 = 101100, 43 = 101011, 44 & 43 = 101000 = 40")
FLIP = [k for k in range(6) if B44[k] != B43[k]]
check(FLIP == [3, 4, 5], "subtracting 1 flips the lowest 1 bit and the zeros below it (the last three cells)")
TRACE191 = [N191]
while TRACE191[-1]:
    TRACE191.append(TRACE191[-1] & (TRACE191[-1] - 1))
check(TRACE191 == [44, 40, 32, 0] and len(TRACE191) - 1 == popcount(N191) == 3, "the loop: 44 -> 40 -> 32 -> 0: three rounds = three 1 bits")
check(N191.bit_length() == 6, "bit by bit, 44 takes six rounds (one for every bit)")
for v in range(1, 5000):
    check(popcount(v & (v - 1)) == popcount(v) - 1 and (v ^ (v & (v - 1))) == (v & -v), f"n & (n - 1) clears exactly the lowest 1 bit ({v})")
CP3R = {"A": AND44, "B": N191 & ~(1 << (N191.bit_length() - 1)), "C": N191 >> 1, "D": N191 ^ (N191 - 1)}
check(CP3R == {"A": 40, "B": 12, "C": 22, "D": 7} and bits(12, 6) == "001100" and bits(22, 6) == "010110" and bits(7, 6) == "000111", f"cp3: A 101000 = 40 · B 001100 = 12 · C 010110 = 22 · D 000111 = 7 ({CP3R})")
check([k_ for k_, v in CP3R.items() if v == N191 & (N191 - 1)] == ["A"], "cp3: exactly one option is 44 & 43")
CP3 = cps["cp3"]
check(CP3["answer"] == 0 and CP3["options"][0].startswith("101000 = 40") and CP3["options"][1].startswith("001100 = 12") and CP3["options"][2].startswith("010110 = 22") and CP3["options"][3].startswith("000111 = 7"), "cp3 options A 40 · B 12 · C 22 · D 7; answer A")
check("44 is 101100 and 43 is 101011" in CP3["prompt"] and len(CP3["code"].split("\n")) <= 5, "cp3 prompt numbers, code card <= 5 lines")
ones191 = load("def ones(n):\n    count = 0\n    while n:\n        n &= n - 1\n        count += 1\n    return count", "ones")
for n_, want in [(11, 3), (128, 1), (2147483645, 30)]:
    check(ones191(n_) == want == popcount(n_), f"191 example {n_} -> {want}")
# on a negative Python int the same loop never ends: -1 & -2 = -2, -2 & -3 = -4, ... (shown, not run forever)
neg = [-1]
for _ in range(6):
    neg.append(neg[-1] & (neg[-1] - 1))
check(neg == [-1, -2, -4, -8, -16, -32, -64], "a negative n: n & (n - 1) only walks the lowest 1 bit left, it never reaches 0")
# 338: the table 0..8 and the recurrence
T8 = list(range(9))
DP8 = count_bits(8)
check(DP8 == [0, 1, 1, 2, 1, 2, 2, 3, 1] == [popcount(i) for i in T8], f"counts for 0..8 {DP8}")
check(bits(6, 3) == "110" and 6 >> 1 == 3 and bits(3, 2) == "11" and DP8[6] == DP8[3] + (6 & 1), "six, 110, shifted right is three, 11: dp[6] = dp[3] + 0")
for i in range(1, N338 + 1):
    if not (i >> 1) < i:
        check(False, f"i >> 1 < i ({i})")
check(all((i >> 1) < i for i in range(1, N338 + 1)), "i >> 1 < i for every i >= 1: it is already counted")
DP_ALL = count_bits(N338)
MATCH338 = sum(1 for i in range(N338 + 1) if DP_ALL[i] == bin(i).count("1"))
check(MATCH338 == N338 + 1 == 100_001, f"step seven: every number up to 10^5 matches bin(i).count('1') ({MATCH338:,})")
check(all(DP_ALL[i] == DP_ALL[i & (i - 1)] + 1 for i in range(1, N338 + 1)), "dp[i & (i - 1)] + 1 gives the same table")
check(all(i.bit_count() == DP_ALL[i] for i in range(N338 + 1)) and sys.version_info >= (3, 10), "int.bit_count() (Python 3.10+) agrees")
BL = {"init": line_of(BITS_PY, "dp = [0]"), "loop": line_of(BITS_PY, "for i in range"), "rec": line_of(BITS_PY, "dp[i] = dp[i >> 1]"), "ret": line_of(BITS_PY, "return dp")}
check(BL == {"init": 2, "loop": 3, "rec": 4, "ret": 5} and len(BITS_PY.split("\n")) == 5, f"bits.py line map {BL}")
EX5 = count_bits(5)
check(EX5 == [0, 1, 1, 2, 1, 2], "338 example 2: n = 5 -> [0, 1, 1, 2, 1, 2]")
N17 = bits(N338, 17)
check(N17 == "11000011010100000" and len(N17) == BITLEN, "10^5 in binary: seventeen bits")
DP32 = DP_ALL[:32]
check(DP32 == [popcount(i) for i in range(32)] and DP32[31] == 5, "the counts of 0..31 for the strip under bits.py")
out["count"] = {"n": N338, "n17": N17, "dp32": DP32, "bitLen": BITLEN, "bitByBit": BIT_BY_BIT, "ex5": EX5, "n191": N191, "b44": B44, "b43": B43, "and44": bits(AND44, 6), "flip": FLIP, "trace": TRACE191, "traceBits": [bits(v, 6) for v in TRACE191], "cp3": CP3R, "table": [{"i": i, "bits": bits(i, 4), "half": i >> 1, "last": i & 1, "dp": DP8[i]} for i in T8], "match": MATCH338, "code": BITS_PY, "lines": BL}

# --------------------------------------------------------------------------------------------------
# 07 · STRESS TEST -- 371 (lap 3): 2 + 3 by hand, the 32-bit bound, the textbook loop, the trap, the fix
# --------------------------------------------------------------------------------------------------
for (a_, b_), want in EX371:
    check(draft(a_, b_) == want == fixed(a_, b_) == a_ + b_, f"LC 371 example {a_} + {b_} = {want}: draft.py and fixed.py")
# 2 + 3 by hand
ROUNDS23 = []
a_, b_ = 2, 3
while True:
    ROUNDS23.append({"a": a_, "b": b_, "aBits": bits(a_, 3), "bBits": bits(b_, 3), "xor": a_ ^ b_, "and": a_ & b_, "carry": (a_ & b_) << 1})
    if b_ == 0:
        break
    a_, b_ = a_ ^ b_, (a_ & b_) << 1
check([(r["a"], r["b"]) for r in ROUNDS23] == [(2, 3), (1, 4), (5, 0)], "2 + 3: XOR 1, carry 4; 1 XOR 4 = 5, carry 0")
check(ROUNDS23[0]["xor"] == 1 and ROUNDS23[0]["and"] == 2 and ROUNDS23[0]["carry"] == 4 and bits(4, 3) == "100", "round 1: 010 ^ 011 = 001; 010 & 011 = 010, shifted left = 100")
check(ROUNDS23[1]["xor"] == 5 and ROUNDS23[1]["carry"] == 0 and bits(5, 3) == "101", "round 2: 001 ^ 100 = 101 = 5, nothing left to carry")
for p_ in range(-40, 41):
    for q_ in range(-40, 41):
        check((p_ ^ q_) + ((p_ & q_) << 1) == p_ + q_, "x + y = (x ^ y) + ((x & y) << 1) for every Python int, negatives too")
# the 32-bit bound: after k rounds the carry is a multiple of 2^k, so with a 32-bit mask it is 0 within 32 rounds


def masked_rounds(a, b):
    a, b = a & MASK, b & MASK
    k = 0
    while b:
        check(b % (2**k) == 0, "after k rounds the carry is a multiple of 2^k")
        a, b = (a ^ b) & MASK, ((a & b) << 1) & MASK
        k += 1
        if k > 40:
            return None
    return k


MAXR = 0
for a_ in range(-1000, 1001, 7):
    for b_ in range(-1000, 1001, 7):
        r_ = masked_rounds(a_, b_)
        check(r_ is not None and r_ <= 32, "32 bits: every sum ends within 32 rounds")
        MAXR = max(MAXR, r_)
WORST32 = masked_rounds(MASK, 1)
for a_ in range(-64, 65):
    for b_ in range(-64, 65):
        MAXR = max(MAXR, masked_rounds(a_, b_))
check(WORST32 == 32 and masked_rounds(-1, 1) == 32 and MAXR == 32, f"thirty-two 1 bits + 1: the carry walks all 32 places and falls off: exactly 32 rounds, the most any pair needs ({MAXR})")
TRAIL = []  # thirty-two 1 bits + 1, round by round: (a's 32 bits, the carry's bit position)
a_, b_ = MASK, 1
while b_:
    TRAIL.append({"zeros": (MASK ^ a_).bit_length(), "carry": b_.bit_length() - 1})
    a_, b_ = (a_ ^ b_) & MASK, ((a_ & b_) << 1) & MASK
check(len(TRAIL) == 32 and [t_["carry"] for t_ in TRAIL] == list(range(32)) and [t_["zeros"] for t_ in TRAIL] == list(range(32)) and a_ == 0, "round k: the low k bits are 0 and the carry sits at bit k; after round 32, a = 0")
DL = {"loop": line_of(DRAFT_PY, "for _ in range(cap)"), "test": line_of(DRAFT_PY, "if b == 0"), "ret": line_of(DRAFT_PY, "return a"), "step": line_of(DRAFT_PY, "a, b = a ^ b"), "none": line_of(DRAFT_PY, "return None")}
check(DL == {"loop": 2, "test": 3, "ret": 4, "step": 5, "none": 6} and len(DRAFT_PY.split("\n")) == 6, f"draft.py line map {DL}")
# the stress test: the very harness the video shows
TAIL_RUN = "\nimport random\n" + STRESS_PY + "\nprint(stress(get_sum))"
rc_out, rc = run_listing(DRAFT_PY, TAIL_RUN)
check(rc == 0 and rc_out == "(9, (-1, 1), None)", f"harness: the draft first fails at test 9, (-1, 1), still carrying ({rc_out!r})")
rc_out, rc = run_listing(FIXED_PY, TAIL_RUN)
check(rc == 0 and rc_out == "all 800 tests pass", f"harness: fixed.py passes all 800 ({rc_out!r})")


def run_harness(fn):
    rng_ = random.Random(SEED)
    test, first, per, seen = 0, None, [], []
    for size in range(1, 9):
        bad = 0
        for _ in range(100):
            test += 1
            a, b = rng_.randint(-size, size), rng_.randint(-size, size)
            check(-size <= a <= size and -size <= b <= size, "the generator keeps |a|, |b| <= size")
            got = fn(a, b)
            if test <= 9:
                seen.append({"test": test, "a": a, "b": b, "got": got})
            if got != a + b:
                bad += 1
                if first is None:
                    first = {"test": test, "a": a, "b": b, "got": got, "want": a + b}
        per.append({"size": size, "bad": bad})
    return first, per, test, seen


FIRST, PER, TOTAL_T, SEEN = run_harness(draft)
check(FIRST == {"test": 9, "a": -1, "b": 1, "got": None, "want": 0} and TOTAL_T == 800, f"first failure: test 9, -1 + 1: still carrying after 100 rounds, the oracle says 0 ({FIRST})")
check(all(s_["got"] == s_["a"] + s_["b"] for s_ in SEEN[:8]) and len(SEEN) == 9, f"tests 1-8 pass ({[(s_['a'], s_['b']) for s_ in SEEN]})")
FFIX, PER_FIX, _, _ = run_harness(fixed)
check(FFIX is None and all(p["bad"] == 0 for p in PER_FIX), "the fix never disagrees with plain +")
check(all(f_ is None for f_ in [None]) and PER[0]["bad"] > 0, f"draft failures per 100 tests, sizes 1..8: {[p['bad'] for p in PER]}")


def hangs(a, b, cap=3000):
    for _ in range(cap):
        if b == 0:
            return False
        a, b = a ^ b, (a & b) << 1
    return True


# when does the unmasked loop never end? exactly when b != 0, the signs differ and the sum is >= 0
for a_ in range(-60, 61):
    for b_ in range(-60, 61):
        rule = b_ != 0 and ((a_ < 0) != (b_ < 0)) and a_ + b_ >= 0
        check(hangs(a_, b_) == rule, f"the unmasked loop never ends iff the signs differ and the sum >= 0 ({a_}, {b_})")
# ... and why: once one of a, b is negative and the other is not, XOR stays negative and the carry stays >= 0; the loop
# can stop only with b == 0, i.e. a == the sum >= 0, which a negative a never is
for a_ in range(-60, 61):
    for b_ in range(-60, 61):
        if (a_ < 0) != (b_ < 0):
            x_, y_ = a_ ^ b_, (a_ & b_) << 1
            check(x_ < 0 and y_ >= 0 and x_ + y_ == a_ + b_, "one round keeps a negative, the carry non-negative, and the sum")
HANG = [(-1, 1)]
a_, b_ = -1, 1
for _ in range(3):
    a_, b_ = a_ ^ b_, (a_ & b_) << 1
    HANG.append((a_, b_))
check(HANG == [(-1, 1), (-2, 2), (-4, 4), (-8, 8)], f"-1 + 1 in Python: (-1, 1) -> (-2, 2) -> (-4, 4) -> (-8, 8) -> ... ({HANG})")
# cp4: every option, run
c_ = 1000
a_, b_ = -1, 1
for _ in range(c_):
    a_, b_ = a_ ^ b_, (a_ & b_) << 1
check(b_ == 2**1000 and a_ == -(2**1000), "cp4 A: after 1,000 rounds b is 2^1000 (still carrying)")
check(draft(-1, 1, 1000) is None and draft(-1, 1, 5000) is None, "cp4 A: a bigger cap still never finishes")
check((-1 ^ 1) == -2 and (-1 & 1) == 1, "cp4 B is wrong: -1 ^ 1 = -2 and -1 & 1 = 1, exactly two's complement")
shr = load(DRAFT_PY.replace("(a & b) << 1", "(a & b) >> 1"), "get_sum")
check(shr(-1, 1) == -2 and shr(-1, 1) != 0, "cp4 D is wrong: shifting the carry right returns -2 instead of 0")
CP4 = cps["cp4"]
check(CP4["answer"] == 2 and CP4["options"][2].startswith("Python's integers never overflow") and CP4["options"][0].startswith("The cap is too low") and CP4["options"][1].startswith("Python's ^ and &") and CP4["options"][3].startswith("The carry should move right"), "cp4 options A cap · B negatives · C never overflow · D right; answer C")
check("(-1, 1) → (-2, 2) → (-4, 4) → (-8, 8)" in CP4["code"] and len(CP4["code"].split("\n")) <= 5, "cp4 card code = the hang (<= 5 lines)")
check("2¹⁰⁰⁰" in CP4["explain"] and "−1 ^ 1 = −2" in CP4["explain"] and "ends the loop at once, with −2 instead of 0" in CP4["explain"], "cp4 explain numbers")
# the fix: a 32-bit mask and the sign fix
FL = {"mask": line_of(FIXED_PY, "MASK = 0xFFFFFFFF"), "keep": line_of(FIXED_PY, "a, b = a & MASK"), "sign": line_of(FIXED_PY, "~(a ^ MASK)"), "step": line_of(FIXED_PY, "a, b = (a ^ b) & MASK")}
check(FL == {"mask": 1, "keep": 3, "sign": 6, "step": 7} and len(FIXED_PY.split("\n")) == 8, f"fixed.py line map {FL}")
SIGN_EX = (-5, 2)
a_, b_ = SIGN_EX[0] & MASK, SIGN_EX[1] & MASK
while b_:
    a_, b_ = (a_ ^ b_) & MASK, ((a_ & b_) << 1) & MASK
check(a_ == 0xFFFFFFFD and a_ > 0x7FFFFFFF and (a_ ^ MASK) == 2 and ~(a_ ^ MASK) == -3 == sum(SIGN_EX), "the sign fix: -5 + 2 leaves 0xFFFFFFFD (bit 31 set); a ^ MASK = 2, ~2 = -3")
check(all(~v == -v - 1 for v in range(-50, 51)), "~x = -x - 1 in Python")
for a_ in range(-1000, 1001, 3):
    for b_ in range(-1000, 1001, 11):
        check(fixed(a_, b_) == a_ + b_, "fixed.py == plain + on the whole input range (sampled)")
check(fixed(I32_MAX, I32_MIN) == -1 and fixed(I32_MAX, 0) == I32_MAX and fixed(I32_MIN, 0) == I32_MIN and fixed(-1, I32_MIN + 1) == I32_MIN, "fixed.py on 32-bit edges whose sums fit")
check(bin(-5) == "-0b101" and format(-5 & MASK, "032b").count("1") == 31, "bin() of a negative number is sign + magnitude ('-0b101'), not two's complement")
SL7 = {"seed": line_of(STRESS_PY, "random.Random"), "sizes": line_of(STRESS_PY, "for size in range(1, 9)"), "hundred": line_of(STRESS_PY, "for _ in range(100)"), "gen": [line_of(STRESS_PY, "a = rng.randint"), line_of(STRESS_PY, "b = rng.randint")], "oracle": line_of(STRESS_PY, "!= a + b"), "ret": line_of(STRESS_PY, "return test")}
check(SL7 == {"seed": 2, "sizes": 3, "hundred": 4, "gen": [6, 7], "oracle": 8, "ret": 9} and len(STRESS_PY.split("\n")) == 10, f"stress.py line map {SL7}")
out["stress"] = {
    "ex": [{"a": a, "b": b, "out": o} for (a, b), o in EX371],
    "rounds23": ROUNDS23,
    "worst32": WORST32,
    "trail": len(TRAIL),
    "draft": DRAFT_PY,
    "draftLines": DL,
    "stressCode": STRESS_PY,
    "stressLines": SL7,
    "fixed": FIXED_PY,
    "fixedLines": FL,
    "first": FIRST,
    "seen": SEEN,
    "per": PER,
    "total": TOTAL_T,
    "hang": HANG,
    "signEx": {"a": SIGN_EX[0], "b": SIGN_EX[1], "masked": "0xFFFFFFFD", "flip": 2, "out": -3},
}


# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30; height = 66 + lines*fs*1.55 + 28
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


WIDTHS = {
    "count": (COUNT_PY, 19, 860, 262),
    "pairs": (PAIRS_PY, 19, 860, 520),
    "single": (SINGLE_PY, 24, 880, 262),
    "bits": (BITS_PY, 22, 960, 262),
    "draft": (DRAFT_PY, 18, 800, 262),
    "stress": (STRESS_PY, 18, 840, 262),
    "fixed": (FIXED_PY, 18, 800, 262),
}
for name, (code, fs, w, y0) in WIDTHS.items():
    ok_, longest = fits(code, fs, w)
    check(ok_, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")
    h = 66 + len(code.split("\n")) * fs * 1.55 + 28
    check(y0 + h <= 940, f"{name} listing ({len(code.split(chr(10)))} lines at {fs}px) ends above the key chip (y {y0 + h:.0f})")
out["widths"] = {k_: {"fs": v[1], "w": v[2], "h": round(66 + len(v[0].split(chr(10))) * v[1] * 1.55 + 28)} for k_, v in WIDTHS.items()}

# --------------------------------------------------------------------------------------------------
# 08 · OUTRO -- pattern card, checkpoints, matches, problems.ts / problems.js, the season, narration numbers
# --------------------------------------------------------------------------------------------------
tpl = script["patternCard"]["template"]
lines = tpl.split("\n")
longest_tpl = max(map(len, lines))
tpl_fs = max(17, min(26, math.floor(800 / (0.6 * longest_tpl))))
check(len(lines) == 12 and len(lines) * tpl_fs * 1.55 <= 502, f"pattern card template: {len(lines)} lines at {tpl_fs}px fit the card (longest {longest_tpl} chars)")
TPL_FN = "def solve(nums, n, m, a, b):\n    ones = 0\n    dp = [0] * (m + 1)\n    MASK = 0xFFFFFFFF\n" + "\n".join("    " + l for l in lines) + "\n    return x, low, ones, dp, s"
solve = load(TPL_FN, "solve")
rng = random.Random(19)
for _ in range(2000):
    k_ = rng.randint(0, 6)
    vals = rng.sample(range(-50, 51), k_ + 2)
    nums = vals[:2] + vals[2:] * 2  # two loners: x = their XOR, low its lowest 1 bit
    rng.shuffle(nums)
    n_ = rng.randint(1, I32_MAX)
    m_ = rng.randint(0, 300)
    a_, b_ = rng.randint(-1000, 1000), rng.randint(-1000, 1000)
    x_, low_, ones_, dp_, s_ = solve(nums, n_, m_, a_, b_)
    check(x_ == vals[0] ^ vals[1] and low_ == (x_ & -x_) and ones_ == bin(n_).count("1") and dp_ == [bin(i).count("1") for i in range(m_ + 1)] and s_ == a_ + b_, "the card's template: XOR, the lowest 1 bit, the 1 bits of n, the counts of 0..m, a + b")
check(solve(FIVE, N191, 8, -1, 1) == (4, 4, 3, DP8, 0), "the card's template on the video's own numbers (4, 44, 0..8, -1 + 1)")
check(all(len(r) <= 44 for r in script["patternCard"]["rules"]) and len(script["patternCard"]["rules"]) == 5, "pattern card: 5 rules, each <= 44 chars")
TPLH = [{"from": 1, "to": 3}, {"from": 4, "to": 4}, {"from": 5, "to": 6}, {"from": 7, "to": 8}, {"from": 9, "to": 12}]
check(lines[0] == "x = 0" and "x & -x" in lines[3] and lines[4].startswith("while n:") and "dp[i >> 1]" in lines[7] and lines[8].startswith("a, b = a & MASK") and lines[11].startswith("s = a if"), "template highlight ranges: XOR 1-3 · low 4 · clear 5-6 · dp 7-8 · mask 9-12")
MATCHES = [191, 268, 136, 338, 260, 371, 421]
check(script["matches"] == MATCHES, "matches as specified")
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3", "cp4")) == "DBAC", "answer letters D, B, A, C (all different)")
for c in ("cp1", "cp2", "cp3", "cp4"):
    check(len(cps[c]["options"]) == 4 and len(set(cps[c]["options"])) == 4, f"{c}: 4 distinct options")
    check(len(cps[c]["prompt"]) <= 140, f"{c} prompt is short enough for the card")
    check(len(cps[c].get("code", "").split("\n")) <= 5, f"{c} code card has at most 5 lines")
check(cps["cp1"]["kind"] == "prequestion" and all(cps[c]["kind"] == "mcq" for c in ("cp2", "cp3", "cp4")), "1 pre-question + 3 graded checkpoints")
FC = script["flashcards"]
check(len(FC) == 6, "6 flashcards")
check("up to 15,000 keys" in FC[0]["a"] and "about 9·10⁸ checks (≈ 90 s)" in FC[0]["a"], "flashcard 1 numbers")
check("0 → 4 → 5 → 7 → 6 → 4" in FC[1]["a"] and RUN == [0, 4, 5, 7, 6, 4], "flashcard 2 = the running XOR")
check("[3, 0, 1] → 2" in FC[2]["a"] and "[1, 2, 1, 3, 2, 5] → x = 6 → split on 2 → 3 and 5" in FC[2]["a"], "flashcard 3 = the variants")
check("44 = 101100 → 40 = 101000" in FC[3]["a"] and "3 rounds for 44" in FC[3]["a"], "flashcard 4 numbers")
check("6 = 110 → 3 = 11" in FC[4]["a"] and "int.bit_count()" in FC[4]["a"], "flashcard 5 numbers")
check(f"Test {FIRST['test']} of {TOTAL_T}: −1 + 1" in FC[5]["a"] and "100-round cap" in FC[5]["a"] and "all 800 pass" in FC[5]["a"] and "Both LeetCode examples never fired the bug" in FC[5]["a"], "flashcard 6 numbers")
OBJ = script["objectives"]
check("up to 15,000 keys" in OBJ[0] and "about 9·10⁸ checks" in OBJ[0] and "[4, 1, 2, 1, 2]" in OBJ[1] and "all 800 tests pass" in OBJ[3], "objectives numbers")
# problems.ts and the site bank carry the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT_P = {
    191: ("Number of 1 Bits", "Easy", 1200, "number-of-1-bits"),
    268: ("Missing Number", "Easy", 1200, "missing-number"),
    136: ("Single Number", "Easy", 1250, "single-number"),
    338: ("Counting Bits", "Easy", 1300, "counting-bits"),
    260: ("Single Number III", "Medium", 1650, "single-number-iii"),
    371: ("Sum of Two Integers", "Medium", 1700, "sum-of-two-integers"),
    421: ("Maximum XOR of Two Numbers in an Array", "Medium", 2000, "maximum-xor-of-two-numbers-in-an-array"),
}
NEW_IDS = list(WANT_P)
check(list(WANT_P) == MATCHES and [WANT_P[i][2] for i in MATCHES] == sorted(WANT_P[i][2] for i in MATCHES), "matches are in rating order")
check(script["ratingBand"] == [WANT_P[191][2], WANT_P[421][2]], "rating band = the easiest and the hardest match")
# None of the seven has a zerotrac contest rating (they predate the rated contests), so every rating is an estimate,
# placed by zerotrac's public ratings of contest problems with the same idea (github.com/zerotrac/leetcode_problem_rating,
# ratings.txt, read 2026-12-07) and rounded to the nearest 50 like the bank:
ZEROTRAC_NEAR = {
    1342: 1163.6047095526,  # Number of Steps to Reduce a Number to Zero (a shift loop)
    1486: 1180.9236239060,  # XOR Operation in an Array (XOR a known range)
    2595: 1206.5675296817,  # Number of Even and Odd Bits (read a number's bits)
    1720: 1284.4514662456,  # Decode XORed Array (x ^ x = 0)
    2220: 1282.1502428906,  # Minimum Bit Flips to Convert Number (a popcount)
    2425: 1622.3970914116,  # Bitwise XOR of All Pairings (pairs cancel, by parity)
    2317: 1678.6241816708,  # Maximum XOR After Operations (per-bit reasoning)
    2935: 2348.7273357105,  # Maximum Strong Pair XOR II (421 + a window)
    1707: 2358.9669560824,  # Maximum XOR With an Element From Array (421 + offline queries)
}
EST = {
    191: (1342, 2595),  # one number's bits, like a shift loop / reading bits: mean 1185 -> 1200
    268: (1486,),  # XOR a known range against the list: 1181 -> 1200
    136: (1486, 1720),  # pairs cancel: mean 1233 -> 1250
    338: (2220,),  # a popcount per number (the DP is the follow-up): 1282 -> 1300
    260: (2425, 2317),  # split on a bit of the XOR: mean 1650 -> 1650
}
for pid, refs in EST.items():
    mean = sum(ZEROTRAC_NEAR[r] for r in refs) / len(refs)
    check(WANT_P[pid][2] == 50 * round(mean / 50), f"#{pid}: estimate {WANT_P[pid][2]} = the zerotrac neighbours {refs} (mean {mean:.0f}), rounded")
check(WANT_P[260][2] < WANT_P[371][2] < 1800, "#371: an estimate a notch above 260 (the bit idea is easy, Python's unbounded integers are the trap)")
check(WANT_P[421][2] == 2000 and WANT_P[421][2] < min(ZEROTRAC_NEAR[2935], ZEROTRAC_NEAR[1707]) - 300, "#421: an estimate well below 2935 / 1707, which add a window or offline queries to the same bit-by-bit greedy")
for pid, (title, diff, rating, _) in WANT_P.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
NODEJS = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify({p:OPT_DATA.problems,f:OPT_DATA.patternFamilies}))"
try:
    J = json.loads(subprocess.check_output(["node", "-e", NODEJS, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))
    BANK = {p["id"]: p for p in J["p"]}
    fam = {f["id"]: f for f in J["f"]}
    check(fam["bits"]["prefixes"] == ["Bit manipulation", "Bits"] and fam["bits"]["confusable"] == ["hash-map", "prefix", "dp-1d"], "pattern family bits as the lead added it")
    for pid, (title, diff, rating, slug) in WANT_P.items():
        p = BANK.get(pid)
        check(bool(p) and (p["title"], p["difficulty"], p["rating"], p["topic"], p.get("episode"), p["slug"]) == (title, diff, rating, script["topic"], "ep19", slug), f"problems.js #{pid} = {title} / {diff} / {rating} / {script['topic']} / ep19 / {slug}")
        check(bool(p) and len(p["hints"]) == 3 and p["insight"] and p["hook"] and p["pattern"].startswith("Bit manipulation"), f"#{pid}: hook, 3 hints, insight, a Bit manipulation… pattern")
        check(bool(p) and sum(1 for f in J["f"] if any(p["pattern"].startswith(x) for x in f["prefixes"])) == 1, f"#{pid}: its pattern maps to exactly one family")
    check(sorted(p["id"] for p in BANK.values() if p.get("episode") == "ep19") == sorted(NEW_IDS), "the bank's ep19 problems are exactly the 7 new ones")
    check(BANK[78].get("episode") == "ep03" and BANK[1].get("episode") is None and BANK[1]["pattern"] == "Hash map", "78 Subsets and 1 Two Sum stay as they were")
    check(len(BANK) == len(J["p"]), "no duplicate problem ids in the bank")
    ids_ = [p["id"] for p in J["p"]]
    blk = ids_[ids_.index(1851) + 1 : ids_.index(1)]
    check(blk == [136, 268, 260, 191, 338, 371, 421], f"the BITS block sits right after INTERVALS & SWEEP, before FOUNDATIONS ({blk})")
except FileNotFoundError:
    check(False, "node is needed to read site/data/problems.js")
# the season: every Season 02 episode's code and title, straight from its script
SEASON = []
for k_ in range(6, 20):
    s_ = json.loads((HERE.parent / f"ep{k_:02d}" / "script.json").read_text(encoding="utf-8"))
    check(s_.get("series") == "season02" and s_["code"] == f"S02 · E{k_:02d}", f"ep{k_:02d} is Season 02")
    SEASON.append({"code": f"E{k_:02d}", "title": s_["title"]})
check(len(SEASON) == 14 and SEASON[-1]["title"] == "Bits", "fourteen Season 02 episodes, E06-E19")
# the narration's spoken numbers come from the computations above
beats = {}
for sc in script["scenes"]:
    for b_ in sc["beats"]:
        beats[(sc["id"], b_["id"])] = b_.get("say", "")
        if b_.get("key"):
            check(b_["key"] in b_.get("say", ""), f"key {sc['id']}.{b_['id']} {b_['key']!r} is verbatim")
            check(2 <= len(b_["key"].split()) <= 6, f"key {sc['id']}.{b_['id']} has 2-6 words")
        check(not re.search(r"[.!?] [a-z]", b_.get("say", "")), f"{sc['id']}.{b_['id']}: no sentence starts with a lowercase word (it would not be split)")
SAYS = {
    ("open", "b"): ["Thirteen is one one zero one: eight, plus four, plus one.", "XOR cancels equal pairs", "n and n minus one clears the lowest 1 bit", "a shift slides the row"],
    ("open", "c"): ["LeetCode one thirty-six, Single Number", "Every element appears twice, except one", "in linear time, with constant extra space"],
    ("open", "e"): ["Up to thirty thousand numbers, from minus thirty thousand to thirty thousand"],
    ("open", "f"): ["up to fifteen thousand keys", "nine hundred million checks, about a minute and a half", "fine oracles for tiny lists"],
    ("small", "a"): ["four, one, two, one, two", "three bits wide"],
    ("small", "b"): ["D: an odd count", "the two ones on the right, the two twos in the middle", "the loner is one zero zero, four"],
    ("reduce", "a"): ["one XOR one is zero, one XOR zero is one", "a number XOR itself is zero", "a number XOR zero is itself"],
    ("reduce", "b"): ["zero XOR the loner is the loner"],
    ("template", "a"): ["a thousand random lists with negative numbers, every answer matches"],
    ("template", "b"): ["Missing Number", "XOR in every number from zero to n"],
    ("template", "c"): ["Single Number Three", "three and five give six", "wherever six has a 1 bit"],
    ("template", "d"): ["B: x and minus x, the lowest 1 bit", "Three has that bit and five doesn't", "leaving three and five"],
    ("count", "a"): ["LeetCode three thirty-eight, Counting Bits", "up to a hundred thousand", "about seventeen checks each", "one linear pass"],
    ("count", "b"): ["LeetCode one ninety-one", "Take forty-four, one zero one one zero zero", "forty-four and forty-three"],
    ("count", "c"): ["A: the lowest 1 bit is gone", "three rounds for forty-four, not one for every bit"],
    ("count", "d"): ["Six, one one zero, shifted right is three, one one", "plus its last bit"],
    ("count", "e"): ["on every number up to a hundred thousand, it matches Python's own count", "Python three point ten even has bit count built in"],
    ("stress", "a"): ["LeetCode three seventy-one", "between minus a thousand and a thousand"],
    ("stress", "b"): ["two plus three", "drops the carries: one", "moved one place left: four", "one XOR four is five"],
    ("stress", "c"): ["fall off the end within thirty-two rounds", "capped at a hundred rounds", "it passes both LeetCode examples"],
    ("stress", "d"): ["from minus eight to eight, smallest first"],
    ("stress", "e"): ["The first failure is test nine: minus one plus one.", "After a hundred rounds, it's still carrying."],
    ("stress", "f"): ["C: Python's integers never overflow", "Minus one has 1 bits forever", "Keep thirty-two bits with a mask", "all eight hundred tests pass"],
    ("outro", "c"): ["Seven matches", "Number of 1 Bits at about twelve hundred", "Maximum XOR of Two Numbers at about two thousand", "from the top bit down"],
    ("outro", "d"): ["four kinds of graph", "the Mock Room", "forty-five minutes"],
}
for k_, phrases in SAYS.items():
    for ph in phrases:
        check(ph in beats[k_], f"narration {k_[0]}.{k_[1]} says {ph!r}")
check(H == 13 and HB == "1101" and NMAX == 3 * 10**4 and KEYS == 15_000 and 8.9e8 < PAIR_CHECKS < 9.1e8 and 85 <= PAIR_SEC <= 95, "spoken: thirteen = one one zero one, thirty thousand, fifteen thousand keys, nine hundred million, a minute and a half")
check(FIVE == [4, 1, 2, 1, 2] and CP1R["D"] == 4 and LONER_BITS == "100" and n_rand == 1000, "spoken: four, one, two, one, two; one zero zero, four; a thousand random lists")
check(x268 == 2 and X260 == 6 and LOW260 == 2 and xor_all(G_HAS) == 3 and xor_all(G_NOT) == 5, "spoken: three and five give six; three has the bit and five doesn't")
check(N338 == 10**5 and BITLEN == 17 and N191 == 44 and N191 - 1 == 43 and len(TRACE191) - 1 == 3 and 6 >> 1 == 3 and MATCH338 == 100_001, "spoken: a hundred thousand, seventeen, forty-four and forty-three, three rounds, six -> three")
check(WORST32 == 32 and FIRST["test"] == 9 and (FIRST["a"], FIRST["b"]) == (-1, 1) and TOTAL_T == 800 and [p["size"] for p in PER] == list(range(1, 9)), "spoken: thirty-two rounds, test nine, minus one plus one, eight hundred, minus eight to eight")
check(sys.version_info >= (3, 10) and hasattr(int, "bit_count"), "spoken: Python three point ten has bit count built in")
check(WANT_P[191][2] == 1200 and WANT_P[421][2] == 2000 and len(MATCHES) == 7, "outro: 'about twelve hundred' (#191) ... 'about two thousand' (#421)")
# every T.word phrase in the scene files is verbatim in its beat
SC = "".join(p.read_text(encoding="utf-8") for p in sorted(HERE.glob("*.tsx")))
nword = 0
for sidn, chunk in re.findall(r"/\* @scene (\w+) \*/(.*?)/\* @end \*/", SC, re.S):
    for bid, phrase in re.findall(r'T\.word\("(\w+)",\s*"([^"]+)"', chunk):
        nword += 1
        check(phrase in beats.get((sidn, bid), ""), f"T.word {sidn}.{bid} {phrase!r} is verbatim in its say")
out["outro"] = {"tWordPhrases": nword, "tplFs": tpl_fs, "tplH": TPLH, "season": SEASON}

# --------------------------------------------------------------------------------------------------
(HERE / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"open: 13 = {HB}; dict {KEYS:,} keys | pairs {PAIR_CHECKS:,} checks ≈ {PAIR_SEC:.0f} s")
print(f"small: {FIVE} -> {ROWS}, columns {COL_COUNT} -> {LONER_BITS}; cp1 {CP1R}")
print(f"reduce: running XOR {RUN}; any-order proof on {n_perm:,} orders")
print(f"variants: 268 -> {x268}; 260 x {X260} low {LOW260} -> {G_HAS} / {G_NOT}; cp2 {CP2OK}; step 7 {n_rand} lists")
print(f"count: bit by bit {BIT_BY_BIT:,}; 44 trace {TRACE191}; cp3 {CP3R}; 0..8 {DP8}; match {MATCH338:,}")
print(f"stress: 2 + 3 {[(r['a'], r['b']) for r in ROUNDS23]}; worst 32-bit {WORST32} rounds; first {FIRST}; per size {[p['bad'] for p in PER]}")
print("T.word phrases checked:", nword)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
