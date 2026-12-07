#!/usr/bin/env python3
"""Check the hint-3 near-solutions of the bit-manipulation problems added with S02 · E19 (site/data/problems.js).

    .venv\\Scripts\\python.exe -I tools\\check_hints_ep19.py            # check
    .venv\\Scripts\\python.exe -I tools\\check_hints_ep19.py --print    # print each transcription, flattened

For each problem (136, 268, 260, 191, 338, 371, 421):
  1. the hint-3 text is read from site/data/problems.js (via node) and compared with a Python transcription of it
     (the transcription's lines, flattened with "; " -- " " after a line ending in ":" -- must reproduce the hint exactly);
  2. the transcription runs on the LeetCode examples (expected outputs from the problem pages; the independent
     oracles must agree with them too) and on >= 1,000 random small inputs against brute forces that use no bit tricks:
       136   a dictionary of counts (collections.Counter): the value seen once;
       268   a set difference: set(range(n + 1)) - set(nums);
       260   a dictionary of counts: the two values seen once (compared in any order);
       191   bin(n).count("1");
       338   [bin(i).count("1") for i in range(n + 1)];
       371   ordinary +;
       421   every pair, max(a ^ b);
     including negative numbers and the 32-bit edges (0, -1, 2^31 - 1, -2^31) wherever the problem allows them.
  3. No test can hang: every transcription with a while loop (191, 371) runs under a line budget (sys.settrace), and
     the guard is shown to work on the one loop that really never ends (the unmasked 371 loop on -1 + 1).
Exit code 1 on any failure; prints ALL OK otherwise.
"""
import json
import random
import subprocess
import sys
from collections import Counter
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ROOT = Path(__file__).resolve().parents[1]
FAILS = []
PRINT = "--print" in sys.argv
I32_MIN, I32_MAX = -(2**31), 2**31 - 1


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
IDS = (136, 268, 260, 191, 338, 371, 421)
H3 = {pid: BANK[pid]["hints"][2] for pid in IDS if pid in BANK}
if not PRINT:
    check(len(H3) == len(IDS), "all 7 bit-manipulation problems are in the bank")
    for pid in H3:
        p = BANK[pid]
        check(p["topic"] == "foundations" and p.get("episode") == "ep19" and len(p["hints"]) == 3 and p["pattern"].startswith("Bit manipulation") and p["slug"] and p["hook"] and p["insight"],
              f"#{pid}: foundations / ep19 / 3 hints / a Bit manipulation… pattern / slug, hook, insight")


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


class Hang(Exception):
    pass


def capped(fn, *args, budget=20_000):
    """call fn under a line budget: a loop that never ends raises Hang instead of hanging the check"""
    left = [budget]

    def local(frame, event, arg):
        if event == "line":
            left[0] -= 1
            if left[0] < 0:
                raise Hang()
        return local

    sys.settrace(lambda frame, event, arg: local)
    try:
        return fn(*args)
    finally:
        sys.settrace(None)


EX = 0


def example(cond, what):
    global EX
    EX += 1
    check(cond, what)


# ================================================================================================================
# the brute forces (no bit tricks)
# ================================================================================================================
def oracle136(nums):
    return next(v for v, k in Counter(nums).items() if k == 1)


def oracle268(nums):
    (gap,) = set(range(len(nums) + 1)) - set(nums)
    return gap


def oracle260(nums):
    return sorted(v for v, k in Counter(nums).items() if k == 1)


def oracle191(n):
    return bin(n).count("1")


def oracle338(n):
    return [bin(i).count("1") for i in range(n + 1)]


def oracle421(nums):
    return max(a ^ b for a in nums for b in nums)


# ================================================================================================================
# the transcriptions of hint 3
# ================================================================================================================
B136 = """
x = 0
for v in nums:
    x ^= v
return x
"""
tied(136, flatten(B136) + ".")
single = body_fn("single", "nums", B136)

B268 = """
x = len(nums)
for i, v in enumerate(nums):
    x ^= i ^ v
return x
"""
tied(268, flatten(B268) + ".")
missing = body_fn("missing", "nums", B268)

B260 = """
x = 0
for v in nums:
    x ^= v
low = x & -x
a = 0
for v in nums:
    if v & low:
        a ^= v
return [a, x ^ a]
"""
tied(260, flatten(B260) + ".")
single3 = body_fn("single3", "nums", B260)

B191 = """
count = 0
while n:
    n &= n - 1
    count += 1
return count
"""
tied(191, flatten(B191) + ".")
ones = body_fn("ones", "n", B191)

B338 = """
ans = [0] * (n + 1)
for i in range(1, n + 1):
    ans[i] = ans[i >> 1] + (i & 1)
return ans
"""
tied(338, flatten(B338) + ".")
count_bits = body_fn("count_bits", "n", B338)

B371 = """
mask = 0xFFFFFFFF
a, b = a & mask, b & mask
while b:
    a, b = (a ^ b) & mask, ((a & b) << 1) & mask
return a if a <= 0x7FFFFFFF else ~(a ^ mask)
"""
tied(371, flatten(B371) + ".")
get_sum = body_fn("get_sum", "a, b", B371)

B421 = """
ans = 0
for bit in range(30, -1, -1):
    ans <<= 1
    prefixes = {v >> bit for v in nums}
    if any((ans | 1) ^ p in prefixes for p in prefixes):
        ans |= 1
return ans
"""
tied(421, flatten(B421) + ".")
max_xor = body_fn("max_xor", "nums", B421)

if PRINT:
    sys.exit(0)

# the guard works: the unmasked textbook loop really never ends on -1 + 1, and the line budget stops it
textbook = body_fn("textbook", "a, b", "while b:\n    a, b = a ^ b, (a & b) << 1\nreturn a")
try:
    capped(textbook, -1, 1, budget=5_000)
    check(False, "the line budget must stop the unmasked loop on -1 + 1")
except Hang:
    pass
check(capped(textbook, 2, 3) == 5, "...while the same loop on 2 + 3 finishes under the budget")

# ================================================================================================================
# LeetCode examples (expected outputs from the problem pages; the oracles must agree too)
# ================================================================================================================
for nums, want in [([2, 2, 1], 1), ([4, 1, 2, 1, 2], 4), ([1], 1)]:
    example(single(nums) == want == oracle136(nums), f"136 example {nums} -> {want}")
for nums, want in [([3, 0, 1], 2), ([0, 1], 2), ([9, 6, 4, 2, 3, 5, 7, 0, 1], 8)]:
    example(missing(nums) == want == oracle268(nums), f"268 example {nums} -> {want}")
for nums, want in [([1, 2, 1, 3, 2, 5], [3, 5]), ([-1, 0], [-1, 0]), ([0, 1], [0, 1])]:
    example(sorted(single3(nums)) == want == oracle260(nums), f"260 example {nums} -> {want} (any order)")
for n, want in [(11, 3), (128, 1), (2147483645, 30)]:
    example(capped(ones, n) == want == oracle191(n), f"191 example {n} -> {want}")
for n, want in [(2, [0, 1, 1]), (5, [0, 1, 1, 2, 1, 2])]:
    example(count_bits(n) == want == oracle338(n), f"338 example {n} -> {want}")
for a, b, want in [(1, 2, 3), (2, 3, 5)]:
    example(capped(get_sum, a, b) == want == a + b, f"371 example {a} + {b} -> {want}")
for nums, want in [([3, 10, 5, 25, 2, 8], 28), ([14, 70, 53, 83, 49, 91, 36, 80, 92, 51, 66, 70], 127)]:
    example(max_xor(nums) == want == oracle421(nums), f"421 example {nums} -> {want}")

# edges, written out
example(single([-30000, 30000, -30000]) == 30000 and single([0, -1, -1]) == 0 and single([-1]) == -1, "136: the value range's ends, 0 and -1")
example(missing([1, 2, 3]) == 0 and missing([0, 1, 2]) == 3 and missing([0]) == 1 and missing([1]) == 0, "268: the missing number is 0 or n")
example(sorted(single3([I32_MIN, I32_MAX])) == [I32_MIN, I32_MAX] and sorted(single3([I32_MIN, 0, 5, 5])) == [I32_MIN, 0] and sorted(single3([-1, I32_MIN, 7, 7])) == [I32_MIN, -1], "260: -2^31, 2^31 - 1, 0 and -1 (x & -x works on negative x)")
example(capped(ones, 1) == 1 and capped(ones, I32_MAX) == 31 and capped(ones, 2**30) == 1, "191: 1, 2^31 - 1 and 2^30")
example(count_bits(0) == [0] and count_bits(10**5) == oracle338(10**5), "338: n = 0 and n = 10^5")
example(all(capped(get_sum, a, b) == a + b for a, b in [(-1, 1), (1, -1), (0, -1), (-1, 0), (-1, -1), (-1000, 1000), (1000, 1000), (-1000, -1000), (0, 0)]), "371: -1 + 1 and the constraint edges")
# beyond the constraints: the mask gives the right answer for any two 32-bit numbers whose sum is still a 32-bit number
example(all(capped(get_sum, a, b) == a + b for a, b in [(I32_MAX, 0), (I32_MIN, 0), (I32_MAX, I32_MIN), (-1, I32_MIN + 1), (I32_MAX - 1, 1), (I32_MIN + 1, -1), (0, -1)]), "371: 32-bit edges (0, -1, 2^31 - 1, -2^31) with in-range sums")
example(max_xor([0]) == 0 and max_xor([0, I32_MAX]) == I32_MAX and max_xor([I32_MAX, I32_MAX]) == 0, "421: 0 and 2^31 - 1")

# ================================================================================================================
# random tests (small inputs, negatives and 32-bit edges mixed in)
# ================================================================================================================
rng = random.Random(19)
counts = {}

EDGE136 = [-30000, 30000, 0, -1, 1]
n_t = n_neg = 0
for _ in range(2000):
    pool = rng.sample(range(-60, 61), rng.randint(1, 9)) if rng.random() < 0.7 else rng.sample(range(-30000, 30001), rng.randint(1, 9))
    if rng.random() < 0.2:
        pool = list(dict.fromkeys(pool + rng.sample(EDGE136, 2)))
    single_v, pairs = pool[0], pool[1:]
    nums = [single_v] + pairs + pairs
    rng.shuffle(nums)
    n_t += 1
    n_neg += any(v < 0 for v in nums)
    check(single(nums) == oracle136(nums), f"136 random {nums} -> {oracle136(nums)}")
check(n_neg >= 500, f"136: {n_neg} lists with negative numbers")
counts[136] = f"{n_t} lists ({n_neg} with negatives), a dictionary of counts"

n_t = n_end = 0
for _ in range(2000):
    n = rng.randint(1, 60)
    gap = rng.choice([0, n, rng.randint(0, n)])
    nums = [v for v in range(n + 1) if v != gap]
    rng.shuffle(nums)
    n_t += 1
    n_end += gap in (0, n)
    check(missing(nums) == oracle268(nums), f"268 random {nums} -> {oracle268(nums)}")
check(n_end >= 500, f"268: {n_end} cases with 0 or n missing")
counts[268] = f"{n_t} lists ({n_end} missing 0 or n), a set difference"

EDGE32 = [I32_MIN, I32_MAX, 0, -1, 1, I32_MIN + 1, I32_MAX - 1]
n_t = n_neg = n_edge = 0
for _ in range(2000):
    k = rng.randint(2, 9)
    if rng.random() < 0.6:
        pool = rng.sample(range(-40, 41), k)
    else:
        pool = list(dict.fromkeys(rng.sample(EDGE32, rng.randint(1, 3)) + [rng.randint(I32_MIN, I32_MAX) for _ in range(k)]))[:k]
        if len(pool) < 2:
            continue
    a, b, pairs = pool[0], pool[1], pool[2:]
    nums = [a, b] + pairs + pairs
    rng.shuffle(nums)
    n_t += 1
    n_neg += a < 0 or b < 0
    n_edge += any(v in (I32_MIN, I32_MAX) for v in nums)
    check(sorted(single3(nums)) == oracle260(nums), f"260 random {nums} -> {oracle260(nums)}")
check(n_t >= 1000 and n_neg >= 500 and n_edge >= 200, f"260: {n_t} lists, {n_neg} with a negative loner, {n_edge} with -2^31 or 2^31 - 1")
counts[260] = f"{n_t} lists ({n_neg} with a negative loner, {n_edge} with a 32-bit edge), a dictionary of counts"

n_t = 0
for _ in range(3000):
    n = rng.choice([rng.randint(1, 64), rng.randint(1, I32_MAX), 2 ** rng.randint(0, 30), 2 ** rng.randint(1, 31) - 1])
    n_t += 1
    check(capped(ones, n) == oracle191(n), f"191 random {n} -> {oracle191(n)}")
counts[191] = f"{n_t} numbers in 1..2^31 - 1 (powers of two and 2^k - 1 mixed in), bin(n).count('1'), under a line budget"

n_t = 0
for _ in range(1000):
    n = rng.randint(0, 3000)
    n_t += 1
    check(count_bits(n) == oracle338(n), f"338 random n = {n}")
counts[338] = f"{n_t} values of n in 0..3000 (and n = 10^5), bin(i).count('1') for every i"

n_t = n_mixed = 0
for a in range(-64, 65):
    for b in range(-64, 65):
        n_t += 1
        n_mixed += (a < 0) != (b < 0)
        check(capped(get_sum, a, b) == a + b, f"371 sweep {a} + {b}")
for _ in range(20000):
    a, b = rng.randint(-1000, 1000), rng.randint(-1000, 1000)
    n_t += 1
    n_mixed += (a < 0) != (b < 0)
    check(capped(get_sum, a, b) == a + b, f"371 random {a} + {b}")
check(n_mixed >= 10000, f"371: {n_mixed} pairs with one negative operand")
counts[371] = f"{n_t} pairs (all of -64..64 squared + 20,000 random in -1000..1000; {n_mixed} with mixed signs), ordinary +, under a line budget"

n_t = n_edge = 0
for _ in range(1500):
    k = rng.randint(1, 25)
    if rng.random() < 0.5:
        nums = [rng.randint(0, 63) for _ in range(k)]
    else:
        nums = [rng.choice([rng.randint(0, I32_MAX), rng.randint(0, 2**rng.randint(1, 31) - 1)]) for _ in range(k)]
    if rng.random() < 0.15:
        nums.append(rng.choice([0, I32_MAX]))
    n_t += 1
    n_edge += 0 in nums or I32_MAX in nums
    check(max_xor(nums) == oracle421(nums), f"421 random {nums} -> {oracle421(nums)}")
check(n_edge >= 100, f"421: {n_edge} lists with 0 or 2^31 - 1")
counts[421] = f"{n_t} lists ({n_edge} with 0 or 2^31 - 1), every pair"

for pid in IDS:
    print(f"  #{pid}: {counts[pid]}")
print(f"  {EX} LeetCode examples and edge checks")
if FAILS:
    print(f"{len(FAILS)} FAILED")
    sys.exit(1)
print("ALL OK")
