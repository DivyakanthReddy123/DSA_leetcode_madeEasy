#!/usr/bin/env python3
"""Build site/data/raids/digits.js -- BOSS RAID "THE ODOMETER" (AtCoder EDPC S "Digit Sum").

All raid content lives here as plain Python data. This script only *writes* the file; it computes the
boss test outputs by running the shipped reference solution. Afterwards run verify.py, which re-reads the
written .js and re-checks every answer, example, test and number against brute force / independent code.

    python tools/raids/digits/build.py
    python tools/raids/digits/verify.py
"""
import contextlib
import io
import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "site" / "data" / "raids" / "digits.js"

# --------------------------------------------------------------------------------------------------
# Reference code shipped in the raid (ASCII only, so it can be pasted into any judge)
# --------------------------------------------------------------------------------------------------
R1_CODE = '''\
def codes_with_sum(n, S):
    # ways[s] = number of codes so far whose digits add up to s
    ways = [0] * (S + 1)
    ways[0] = 1                       # base: 0 dials, the empty code
    for _ in range(n):                # add one dial at a time
        new = [0] * (S + 1)
        for s in range(S + 1):
            for d in range(10):       # the new dial shows d
                if s + d <= S:
                    new[s + d] += ways[s]
        ways = new
    return ways[S]
'''

R2_CODE = '''\
def codes_divisible(n, D):
    # ways[r] = number of codes so far whose digit sum % D == r
    ways = [0] * D
    ways[0] = 1                       # base: the empty code, sum 0
    for _ in range(n):                # add one dial at a time
        new = [0] * D
        for r in range(D):
            for d in range(10):       # digit d moves r to (r + d) % D
                new[(r + d) % D] += ways[r]
        ways = new
    return ways[0]
'''

R3_CODE = '''\
MOD = 10**9 + 7

def numbers_divisible(n, D):
    # numbers 1 .. 10**n - 1  =  n-dial codes (leading zeros) minus 00...0
    ways = [0] * D
    ways[0] = 1
    for _ in range(n):
        new = [0] * D
        for r in range(D):
            for d in range(10):
                new[(r + d) % D] += ways[r]
        ways = [x % MOD for x in new]   # reduce after every dial
    return (ways[0] - 1) % MOD          # drop the zero code, never negative
'''

R4_CODE = '''\
def count_up_to(K, D):
    # numbers 1..K (K is a string) whose digit sum is divisible by D
    free = [0] * D     # free[r]: prefixes already below K, digit sum % D == r
    tight = 0          # digit sum % D of K's own prefix (the one tight prefix)
    for ch in K:
        k = int(ch)
        new = [0] * D
        for r in range(D):              # free -> free: any digit
            for d in range(10):
                new[(r + d) % D] += free[r]
        for d in range(k):              # tight -> free: a digit below k
            new[(tight + d) % D] += 1
        free = new
        tight = (tight + k) % D         # tight -> tight: copy k
    count = free[0] + (1 if tight == 0 else 0)   # below K, plus K itself
    return count - 1                             # drop the zero code
'''

FINAL_CODE = '''\
import sys

MOD = 10**9 + 7

def solve(K, D):
    free = [0] * D     # free[r]: prefixes already below K, digit sum % D == r
    tight = 0          # digit sum % D of K's own prefix (the one tight prefix)
    for ch in K:       # walk K's digits left to right
        k = int(ch)
        new = [0] * D
        for r in range(D):              # free -> free: any digit
            for d in range(10):
                new[(r + d) % D] += free[r]
        for d in range(k):              # tight -> free: a digit below k
            new[(tight + d) % D] += 1
        free = [x % MOD for x in new]   # keep every count below MOD
        tight = (tight + k) % D         # tight -> tight: copy k
    count = free[0] + (1 if tight == 0 else 0)   # below K, plus K itself
    return (count - 1) % MOD                     # drop the zero code 00...0

K, D = sys.stdin.read().split()   # K stays a string: up to 10,000 digits
print(solve(K, int(D)))
'''

R2_TASK_STARTER = '''\
import sys

def codes_divisible(n, D):
    ways = [0] * D
    ways[0] = 1                  # 0 dials: the empty code, digit sum 0
    for _ in range(n):           # add one dial at a time
        new = [0] * D
        # TODO: for every remainder r and every digit d,
        #       add ways[r] into the right slot of new
        ways = new
    return ways[0]

n, D = map(int, sys.stdin.read().split())
print(codes_divisible(n, D))
'''


def run_final(stdin_text: str) -> str:
    """Run FINAL_CODE as a program: feed stdin, capture stdout."""
    old_stdin = sys.stdin
    sys.stdin = io.StringIO(stdin_text)
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            exec(compile(FINAL_CODE, "final.py", "exec"), {"__name__": "__main__"})
    finally:
        sys.stdin = old_stdin
    return out.getvalue()


def r2_reference(n: int, D: int) -> int:
    ns = {}
    exec(R2_CODE, ns)
    return ns["codes_divisible"](n, D)


def line_of(code: str, marker: str) -> int:
    """1-based line number of the first line containing marker."""
    for i, line in enumerate(code.splitlines(), 1):
        if marker in line:
            return i
    raise SystemExit(f"marker not found in final code: {marker!r}")


# --------------------------------------------------------------------------------------------------
# Boss tests (edge cases first). Outputs come from the shipped reference; verify.py re-checks them.
# --------------------------------------------------------------------------------------------------
def boss_tests():
    rng = random.Random(20261117)

    def rand_digits(length):
        return str(rng.randint(1, 9)) + "".join(rng.choice("0123456789") for _ in range(length - 1))

    cases = [
        ("K = 1, D = 1", "1", 1),
        ("K = 1, D = 2: digit sum 1 misses", "1", 2),
        ("K below D: answer 0, not 1", "50", 100),
        ("D = 1 counts everything", "10", 1),
        ("K itself counts", "61", 7),
        ("power of ten: K = 1000", "1000", 10),
        ("all nines, D = 9", "99999", 9),
        ("the -1 trap: count hits MOD", "1000000006", 1),
        ("D = 100: only sum 100 fits", "9" * 12, 100),
        ("10^18: 32 years of brute force", "1" + "0" * 18, 7),
        ("beyond 64-bit: K = 2^64", str(2 ** 64), 13),
        ("300 digits", rand_digits(300), 97),
        ("4,301 nines: int(K) refuses", "9" * 4301, 9),
        ("max D: 2,000 digits, D = 100", rand_digits(2000), 100),
        ("10,000 digits: 1 then 9,999 zeros", "1" + "0" * 9999, 1),
        ("max length: 10,000 digits, D = 23", rand_digits(10000), 23),
    ]
    # Sizing: the work is len(K) * D * 10 steps. The two big random tests stay near 2 million steps each
    # (about 0.1 s in desktop CPython) so a correct solution also passes in Pyodide on a phone. The full
    # worst case (10,000 digits AND D = 100) is 10 million steps; the texts describe it, the judge skips it.
    tests = []
    for name, K, D in cases:
        inp = f"{K}\n{D}\n"
        tests.append({"input": inp, "output": run_final(inp), "name": name})
    return tests


def build():
    final_lines = FINAL_CODE.splitlines()
    L = lambda marker: line_of(FINAL_CODE, marker)  # noqa: E731

    labels = [
        {"rung": "r3", "lines": [L("MOD = 10**9 + 7"), L("MOD = 10**9 + 7")],
         "note": "the modulus: every count is kept below 1,000,000,007"},
        {"rung": "r2", "lines": [L("free = [0] * D"), L("free = [0] * D")],
         "note": "the state is a remainder: D counters instead of 90,001 possible sums"},
        {"rung": "r4", "lines": [L("tight = 0"), L("k = int(ch)")],
         "note": "the tight track: one remainder that walks along K's own digits"},
        {"rung": "r1", "lines": [L("new = [0] * D"), L("new[(r + d) % D] += free[r]")],
         "note": "every free prefix grows by each digit 0-9 (rung 1's push, indexed by rung 2's remainder)"},
        {"rung": "r4", "lines": [L("for d in range(k):"), L("new[(tight + d) % D] += 1")],
         "note": "tight drops into free with any digit below K's digit"},
        {"rung": "r3", "lines": [L("free = [x % MOD for x in new]"), L("free = [x % MOD for x in new]")],
         "note": "reduce mod 1,000,000,007 after every digit"},
        {"rung": "r4", "lines": [L("tight = (tight + k) % D"), L("count = free[0]")],
         "note": "tight copies K's digit; K itself counts if its digit sum fits"},
        {"rung": "r3", "lines": [L("return (count - 1) % MOD"), L("return (count - 1) % MOD")],
         "note": "drop the zero code with a subtraction that can't go negative"},
        {"rung": "r4", "lines": [L("K, D = sys.stdin"), len(final_lines)],
         "note": "K stays text and is read digit by digit: never `int(K)`"},
    ]

    r2_task_tests = []
    for n, D in [(1, 1), (1, 3), (2, 10), (3, 3), (2, 4), (60, 97)]:
        r2_task_tests.append({"input": f"{n} {D}\n", "output": f"{r2_reference(n, D)}\n"})

    raid = {
        "id": "digits",
        "order": 2,
        "codename": "THE ODOMETER",
        "topic": "dp",
        "tagline": "K can have 10,000 digits. Count up to it anyway, without visiting a single number.",

        "boss": {
            "title": "Digit Sum",
            "source": "AtCoder",
            "ref": "EDPC S",
            "url": "https://atcoder.jp/contests/dp/tasks/dp_s",
            "rating": 1800,
            "ratingIsEstimate": True,
            "ratingNote": (
                "Estimate, not an official rating. AtCoder doesn't rate problems, and AtCoder Problems has no "
                "difficulty estimate for this task: the Educational DP Contest was unrated (its problem-models.json "
                "entry has no difficulty field, checked 2026-11-17). 1800 is our conservative guess on the "
                "Codeforces scale. For comparison, Codeforces rates two problems built on the same digit walk at "
                "1900 (1036C Classy Numbers) and 2200 (628D Magic Numbers)."
            ),
            "tags": ["digit dp", "dp", "modular arithmetic"],
            "story": (
                "An odometer has rolled through every whole number from 1 up to K, and K is gigantic: it can have "
                "10,000 digits. Call a reading lucky when its digits add up to a multiple of D. With D = 5, the "
                "reading 23 is lucky (2 + 3 = 5) and so is 19 (1 + 9 = 10), but 24 is not (2 + 4 = 6). How many "
                "lucky readings were there? The count is astronomically large, so report it modulo 1,000,000,007."
            ),
            "io": (
                "Input: K on the first line (up to 10,000 digits, no leading zeros), D on the second. "
                "Output: one line with the number of integers x, 1 ≤ x ≤ K, whose digit sum is divisible by D, "
                "taken modulo 1,000,000,007."
            ),
            "constraints": ["1 ≤ K < 10¹⁰⁰⁰⁰ (K has at most 10,000 digits)", "1 ≤ D ≤ 100"],
            "examples": [
                {"input": "25\n5\n", "output": "4\n",
                 "why": "5, 14, 19 and 23: digit sums 5, 5, 10 and 5."},
                {"input": "100\n10\n", "output": "9\n",
                 "why": "19, 28, 37, …, 91 have digit sum 10. Nothing up to 100 reaches 20, and 100 itself sums to 1."},
                {"input": "1000000000000\n3\n", "output": "333331002\n",
                 "why": "For D = 3 a number and its digit sum leave the same remainder, so you are counting multiples "
                        "of 3: 333,333,333,333 of them, which is 333,331,002 modulo 1,000,000,007."},
            ],
            "wall": (
                "Brute force checks every number from 1 to K. At a billion checks per second, K = 10¹⁸ already "
                "takes about 32 years. A K with 10,000 digits takes about 3 × 10⁹⁹⁸³ years, and the universe is "
                "about 1.4 × 10¹⁰ years old. Even the true count can have 10,000 digits. You have to count the numbers "
                "without visiting them."
            ),
            "pretest": {
                "prompt": "You build a number digit by digit, with D = 3. So far you have written 4 7. "
                          "What is the least you must remember about that prefix to keep counting correctly?",
                "options": ["The digits themselves: 4 and 7", "Their sum: 11", "Only 11 mod 3, which is 2"],
                "reveal": "Only the remainder, plus one yes/no flag you'll meet in rung 4. The prefixes 47 and 2 "
                          "both leave remainder 2, so every tail treats them alike: append a 1 and both sums become "
                          "multiples of 3 (12 and 3). That's how 10,000 digits fold into a table only D wide.",
            },
        },

        "rungs": [
            {
                "id": "r1",
                "title": "Count, don't list",
                "idea": "Grow the code one dial at a time and keep a tally per digit sum, instead of listing codes.",
                "problem": (
                    "A lock has n dials, each showing 0–9, so it has 10ⁿ codes. How many codes have digits that add "
                    "up to exactly S? Example: n = 3, S = 2 → 6 (002, 011, 020, 101, 110, 200). Your method must "
                    "survive n = 50, where listing 10⁵⁰ codes is hopeless."
                ),
                "practice": {"label": "LeetCode 1155 · Number of Dice Rolls With Target Sum",
                             "url": "https://leetcode.com/problems/number-of-dice-rolls-with-target-sum/"},
                "explain": [
                    "Listing dies fast: 50 dials means 10⁵⁰ codes. You only need how many codes there are of each "
                    "kind, so build them one dial at a time and keep a tally: `ways[s]` = codes so far with digit "
                    "sum s.",
                    "That's the E04 recipe. State: `ways[s]` after i dials. Transition: think about the last dial. "
                    "If it shows d, the earlier dials sum to s − d, so "
                    "`new[s] = ways[s] + ways[s - 1] + ... + ways[s - 9]`. In code it's easier to push: add "
                    "`ways[s]` into `new[s + d]` for d = 0…9. Base: `ways[0] = 1` (zero dials, the empty code). "
                    "Order: dial by dial. Answer: `ways[S]`, in n × (S + 1) × 10 steps instead of 10ⁿ.",
                ],
                "example": {
                    "caption": "n = 2 dials, digit sum S = 3",
                    "steps": [
                        "Base: no dials yet. `ways = [1, 0, 0, 0]` for sums 0…3: only the empty code, sum 0.",
                        "Dial 1 shows one digit, so each sum from 0 to 3 has exactly one code: `ways = [1, 1, 1, 1]`. "
                        "Sums above 3 can never shrink back, so the table stops at 3.",
                        "Dial 2: a code with sum 3 ends in some digit d, so dial 1 sums to 3 − d: "
                        "`ways[3] + ways[2] + ways[1] + ways[0] = 4`.",
                        "Those 4 codes are 03, 12, 21 and 30: counted, never listed.",
                    ],
                },
                "code": R1_CODE,
                "check": {
                    "type": "number",
                    "prompt": "After 2 dials, `ways[s]` for s = 0…10 is `[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 9]`. "
                              "How many 3-dial codes have digit sum 10?",
                    "code": "for s in range(len(ways)):\n    for d in range(10):        # dial 3 shows d\n"
                            "        new[s + d] += ways[s]",
                    "answer": "63",
                    "explain": "Dial 3 shows d = 0…9, so the first two dials sum to 10 − d: "
                               "`ways[10] + ways[9] + ... + ways[1]` = 9 + 10 + 9 + 8 + 7 + 6 + 5 + 4 + 3 + 2 = 63. "
                               "`ways[0]` can't be used: dial 3 would have to show 10.",
                },
                "hints": [
                    "Use the E04 move: think about the last dial. Which digits can it show?",
                    "If dial 3 shows d, the first two dials must add up to 10 − d, and `ways[10 - d]` counts "
                    "exactly those codes.",
                    "Add `ways[10] + ways[9] + ... + ways[1]` from the list. `ways[0]` is out: dial 3 can't "
                    "show 10.",
                ],
                "xp": 40,
                "task": None,
            },
            {
                "id": "r2",
                "title": "Only the remainder matters",
                "idea": "Keep only what the future needs, the digit sum mod D, so the state shrinks to D remainders.",
                "problem": (
                    "How many n-dial codes have a digit sum divisible by D? You could run rung 1 for every multiple "
                    "of D, but sums go up to 9n. Find a smaller state. Example: n = 2, D = 10 → 10 "
                    "(00, 19, 28, …, 91)."
                ),
                "practice": {"label": "LeetCode 1262 · Greatest Sum Divisible by Three",
                             "url": "https://leetcode.com/problems/greatest-sum-divisible-by-three/"},
                "explain": [
                    "Two prefixes whose digit sums leave the same remainder mod D are twins: append the same "
                    "digits and they hit a multiple of D together. That was the pretest: with D = 3, 47 (sum 11) "
                    "and 2 (sum 2) both leave 2, and appending a 1 makes both sums multiples of 3 (12 and 3).",
                    "So the state is `ways[r]` = codes so far with digit sum ≡ r (mod D), and a digit d moves r to "
                    "`(r + d) % D`. For 10,000 digits the sums reach 90,000: 90,001 columns. Remainders: at most "
                    "100. A good state stores exactly what the future needs.",
                ],
                "example": {
                    "caption": "n = 2 dials, D = 3",
                    "steps": [
                        "State: `ways[r]` = codes whose digit sum leaves remainder r. Base: `ways = [1, 0, 0]`.",
                        "Dial 1: 0, 3, 6, 9 → r 0; 1, 4, 7 → r 1; 2, 5, 8 → r 2. `ways = [4, 3, 3]`.",
                        "Dial 2, remainder 0: stay at r 0 with 0/3/6/9 (4 × 4), come from r 1 with 2/5/8 (3 × 3) "
                        "or from r 2 with 1/4/7 (3 × 3): 16 + 9 + 9 = 34.",
                        "Remainders 1 and 2 work the same way: `ways = [34, 33, 33]`, 100 codes in all.",
                        "Answer: 34. For D = 3 a number and its digit sum share their remainder, so these are the "
                        "multiples of 3 from 00 to 99, and there are 34 of them. ✓",
                    ],
                },
                "code": R2_CODE,
                "check": {
                    "type": "table",
                    "prompt": "D = 4. How many codes with 1 dial, and with 2 dials, have a digit sum ≡ r (mod 4)? "
                              "Fill the table.",
                    "code": "new[(r + d) % 4] += ways[r]    # for every r and every digit d",
                    "rows": ["0 dials", "1 dial", "2 dials"],
                    "cols": ["r = 0", "r = 1", "r = 2", "r = 3"],
                    "cells": [["1", "0", "0", "0"], [None, None, None, None], [None, None, None, None]],
                    "answer": [["1", "0", "0", "0"], ["3", "3", "2", "2"], ["25", "26", "25", "24"]],
                    "explain": "1 dial: 0, 4, 8 → r 0; 1, 5, 9 → r 1; 2, 6 → r 2; 3, 7 → r 3. 2 dials, r = 0: "
                               "from r 0 with 0/4/8 (3·3), r 1 with 3/7 (3·2), r 2 with 2/6 (2·2), r 3 with "
                               "1/5/9 (2·3) = 25. Other cells work alike; the 2-dial row adds up to 100.",
                },
                "hints": [
                    "Row '1 dial': sort the digits 0–9 by their remainder mod 4.",
                    "For '2 dials', push every remainder r forward: a digit d sends `ways[r]` codes to "
                    "remainder `(r + d) % 4`.",
                    "r = 0 after 2 dials collects (r 0, d in 0/4/8), (r 1, d in 3/7), (r 2, d in 2/6) and "
                    "(r 3, d in 1/5/9): 3·3 + 3·2 + 2·2 + 2·3.",
                ],
                "xp": 50,
                "task": {
                    "prompt": "Code it: read n and D (1 ≤ n ≤ 60, 1 ≤ D ≤ 100) and print how many n-dial codes "
                              "have a digit sum divisible by D. Python's integers hold the exact count, so no "
                              "modulo yet.",
                    "starter": R2_TASK_STARTER,
                    "tests": r2_task_tests,
                },
            },
            {
                "id": "r3",
                "title": "Huge counts, tiny numbers",
                "idea": "Keep counts modulo 1,000,000,007: reduce after every step, and subtract with `%` so the "
                        "result never goes negative.",
                "problem": (
                    "How many positive numbers with at most n digits have a digit sum divisible by D? n can be "
                    "10,000, so the count itself has about 10,000 digits: print it modulo 1,000,000,007. "
                    "Example: n = 1, D = 3 → 3 (3, 6, 9)."
                ),
                "practice": {"label": "LeetCode 935 · Knight Dialer",
                             "url": "https://leetcode.com/problems/knight-dialer/"},
                "explain": [
                    "Pad with zeros, like an odometer: 42 shows as 00042 on five dials, and zeros add nothing to a "
                    "digit sum. So the numbers 0 … 10ⁿ − 1 are exactly rung 2's n-dial codes. One code, 00…0, is "
                    "the number 0, which isn't positive: subtract 1.",
                    "With n = 10,000 the count has about 10,000 digits. Keep only its remainder mod "
                    "p = 1,000,000,007 and reduce after every dial. That's safe because "
                    "`(a + b) % p == ((a % p) + (b % p)) % p`: the final remainder comes out the same, and every "
                    "number stays below p, so each addition stays cheap.",
                ],
                "example": {
                    "caption": "n = 2, D = 5: positive numbers below 100",
                    "steps": [
                        "Pad: 7 → 07. Every number from 0 to 99 is a 2-dial code with the same digit sum.",
                        "Rung 2 with D = 5: `[1, 0, 0, 0, 0]` → `[2, 2, 2, 2, 2]` → `[20, 20, 20, 20, 20]`.",
                        "20 codes have a digit sum divisible by 5, and one of them is 00, the number 0. "
                        "Answer: 20 − 1 = 19.",
                        "For n = 10,000, reduce as you go: `ways = [x % MOD for x in new]` keeps every count "
                        "below 1,000,000,007.",
                    ],
                },
                "code": R3_CODE,
                "check": {
                    "type": "mcq",
                    "prompt": "`ways` has been reduced mod MOD after every dial, so `ways[0]` can be 0 (the true "
                              "count was a multiple of MOD). Which return line is always right?",
                    "code": "ways = [x % MOD for x in new]   # after every dial\n...\nreturn ____",
                    "options": [
                        "return ways[0] - 1",
                        "return ways[0] % MOD - 1",
                        "return (ways[0] - 1) % MOD",
                        "return abs(ways[0] - 1)",
                    ],
                    "answer": 2,
                    "explain": "If `ways[0]` is 0, both `ways[0] - 1` and `ways[0] % MOD - 1` give -1, and `abs` "
                               "gives 1. The true answer is a multiple of MOD minus 1, which leaves remainder "
                               "MOD − 1. Python's `%` maps -1 to 1,000,000,006. In C++ or Java, `-1 % MOD` stays -1: "
                               "write `(x - 1 + MOD) % MOD`.",
                },
                "hints": [
                    "Test each line on the worst case: `ways[0] == 0`.",
                    "The true answer is (a multiple of MOD) − 1, so its remainder is MOD − 1.",
                    "In Python, `-1 % MOD == MOD - 1`, while `0 % MOD - 1 == -1` and `abs(-1) == 1`.",
                ],
                "xp": 40,
                "task": None,
            },
            {
                "id": "r4",
                "title": "Stop at K: the tight flag",
                "idea": "Walk K's digits with two tracks: one tight prefix that copies K, and free prefixes, "
                        "already below K, that take any digit.",
                "problem": (
                    "How many numbers from 1 to K have a digit sum divisible by D? K comes as a string with up to "
                    "18 digits, far too many numbers to loop over. Print the exact count. Example: K = 52, D = 7 "
                    "→ 6 (7, 16, 25, 34, 43 and 52 itself)."
                ),
                "practice": {"label": "LeetCode 2719 · Count of Integers",
                             "url": "https://leetcode.com/problems/count-of-integers/"},
                "explain": [
                    "Pad every number to `len(K)` digits (rung 3). Any x ≤ K copies K's digits for a while, then "
                    "either matches K to the end or takes a smaller digit somewhere. After that, every digit "
                    "is free.",
                    "So walk K with two tracks. Tight: the one prefix still equal to K's prefix; keep its "
                    "remainder. Free: prefixes already below K, counted per remainder (rung 2). At each digit "
                    "k of K, free takes any digit, tight drops into free with each d < k, and tight copies k to "
                    "stay tight. Finish with `free[0]`, plus 1 if `tight` ends at 0 (K itself counts), minus the "
                    "zero code.",
                    "Tutorials call this the tight flag, `dp[pos][rem][tight]`. With tight = 1 only one state is "
                    "alive: here, a single number.",
                ],
                "example": {
                    "caption": "K = 254, D = 3",
                    "steps": [
                        "Start: `free = [0, 0, 0]` (nothing below K yet), `tight = 0` (the empty prefix).",
                        "Digit 2: tight drops with 0 or 1, giving the prefixes 0 and 1: `free = [1, 1, 0]`. "
                        "Tight copies the 2: `tight = 2`.",
                        "Digit 5: free grows by any digit → `[7, 7, 6]` (`[4, 3, 3]` from the prefix 0 plus "
                        "`[3, 4, 3]` from the prefix 1). Tight (r = 2) drops with 0…4 → remainders 2, 0, 1, 2, 0 "
                        "→ + `[2, 1, 2]`. `free = [9, 8, 8]`: the 25 prefixes 00…24. `tight = 7 % 3 = 1`.",
                        "Digit 4: rung 2's step turns `[9, 8, 8]` into `[84, 83, 83]`; tight (r = 1) drops with "
                        "0…3 → + `[1, 2, 1]` → `free = [85, 85, 84]`. `tight = 5 % 3 = 2`.",
                        "Count: `free[0] + (tight == 0) = 85 + 0`, minus the zero code: 84.",
                        "Check: for D = 3 you're counting multiples of 3, and `254 // 3 = 84`. ✓",
                    ],
                },
                "code": R4_CODE,
                "check": {
                    "type": "table",
                    "prompt": "Walk K = 25 with D = 4. After each digit, fill in the free counts per remainder "
                              "and the tight prefix's remainder.",
                    "code": "free -> free  : any digit d    new[(r + d) % 4] += free[r]\n"
                            "tight -> free : any d < k      new[(tight + d) % 4] += 1\n"
                            "tight -> tight: d = k          tight = (tight + k) % 4",
                    "rows": ["start", "after 2", "after 5"],
                    "cols": ["free r0", "free r1", "free r2", "free r3", "tight r"],
                    "cells": [["0", "0", "0", "0", "0"], [None, None, None, None, None],
                              [None, None, None, None, None]],
                    "answer": [["0", "0", "0", "0", "0"], ["1", "1", "0", "0", "2"], ["6", "7", "7", "5", "3"]],
                    "explain": "After 2: tight drops with 0 or 1 → free `[1, 1, 0, 0]`; `tight = 2`. After 5: free "
                               "grows by any digit → `[5, 6, 5, 4]`; tight drops with 0…4 → + `[1, 1, 2, 1]` → "
                               "`[6, 7, 7, 5]`; `tight = 7 % 4 = 3`. Count = 6 + 0, minus the zero code: 5 "
                               "(4, 8, 13, 17, 22).",
                },
                "hints": [
                    "Start: nothing is below K yet (free is all 0), and the empty prefix is tight with remainder 0.",
                    "Digit 2: tight can drop with d = 0 or 1, giving the prefixes 0 and 1. Then tight copies "
                    "the 2.",
                    "Digit 5: free `[1, 1, 0, 0]` grows by any digit → `[5, 6, 5, 4]`; tight (r = 2) drops with "
                    "d = 0…4, landing on remainders 2, 3, 0, 1, 2.",
                ],
                "xp": 60,
                "task": None,
            },
        ],

        "final": {
            "assemble": [
                "Rung 4's walk is the skeleton: one pass over K's digits, carrying a tight remainder and a free "
                "table.",
                "The free table grows exactly like rung 1, every prefix taking each digit 0–9, but it is indexed "
                "by rung 2's remainder, so it is only D numbers wide.",
                "Rung 3 adds the finish: `% MOD` after every digit, and `(count - 1) % MOD` at the end to drop "
                "the zero code. Keep K as text. 10,000 digits × 100 remainders × 10 digits is about 10⁷ simple "
                "steps.",
            ],
            "labels": labels,
            "code": FINAL_CODE,
            "complexity": "O(len(K) · D · 10) time, at most 10,000 × 100 × 10 = 10⁷ simple steps, "
                          "and O(D) extra memory.",
            "pitfalls": [
                "Calling `int(K)`: Python 3.11+ refuses to convert strings longer than 4,300 digits "
                "(ValueError). You only need K's digits, so loop over the string.",
                "Top-down recursion goes one call deeper per digit: 10,000 digits blow past Python's default "
                "limit of 1,000 calls. Raising it isn't a safe fix: in our CPython 3.12 test the `@cache` "
                "version still hit RecursionError at 3,000 digits. Loop bottom-up (E04).",
                "Forgetting the zero code 00…0: its digit sum 0 is divisible by every D. K = 50, D = 100 must "
                "print 0, not 1.",
                "Subtracting after reducing: if the reduced count is 0, `count % MOD - 1` prints -1. Write "
                "`(count - 1) % MOD` (C++/Java: add MOD first). Test it with K = 1000000006, D = 1.",
            ],
            "tests": boss_tests(),
            "xp": 300,
        },
    }
    return raid


def main():
    raid = build()
    header = (
        "/* BOSS RAID: Digit Sum (AtCoder EDPC S) — content verified by tools/raids/digits/verify.py\n"
        "   GENERATED by tools/raids/digits/build.py — edit the content there, then run build.py and verify.py. */\n"
        "window.OPT_DATA = window.OPT_DATA || {};\n"
        "OPT_DATA.raids = OPT_DATA.raids || {};\n"
        'OPT_DATA.raids["digits"] = '
    )
    body = json.dumps(raid, ensure_ascii=False, indent=1)
    OUT.write_text(header + body + ";\n", encoding="utf-8", newline="\n")
    size = OUT.stat().st_size
    print(f"wrote {OUT.relative_to(ROOT)}  ({size:,} bytes, {len(raid['rungs'])} rungs, "
          f"{len(raid['final']['tests'])} boss tests)")


if __name__ == "__main__":
    main()
