"""Build site/data/raids/fence.js, the BOSS RAID for Codeforces 448C "Painting Fence".

All raid content lives here as Python data. Running this script:
  1. generates the judge tests deterministically (fixed seeds),
  2. computes every expected output by running the shipped boss solution (FINAL_CODE),
  3. writes the .js file as strict JSON after  OPT_DATA.raids["fence"] = .

Then run verify.py: it re-reads the .js file and checks everything against brute force.

    python -I tools/raids/fence/build.py
    python -I tools/raids/fence/verify.py
"""
import contextlib
import io
import json
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
OUT = os.path.join(ROOT, "site", "data", "raids", "fence.js")

# --------------------------------------------------------------------------------------------
# Code shown to the player. Every string below is executed and tested by verify.py.
# --------------------------------------------------------------------------------------------

R1_CODE = '''def flat_fence(n, h):
    """Fewest strokes for n planks that are all exactly h tall."""
    vertical = n        # one stroke per plank: works on ANY fence
    horizontal = h      # one stroke per row: every row is unbroken here
    return min(vertical, horizontal)
'''

R2_CODE = '''def bottom_band(heights):
    """Paint rows 1..min(heights). Return (strokes used, unpainted pieces)."""
    low = min(heights)
    pieces, piece = [], []
    for h in heights:
        if h == low:              # finished plank: a wall between pieces
            if piece:
                pieces.append(piece)
            piece = []
        else:
            piece.append(h)       # still unpainted above row low
    if piece:
        pieces.append(piece)
    return low, pieces            # the band took one stroke per row
'''

R3_CODE = '''def horizontal_only(heights):
    """Fewest strokes when only horizontal strokes are allowed."""
    def paint(lo, hi, floor):
        if lo == hi:                          # BASE: an empty piece
            return 0
        low = min(heights[lo:hi])
        strokes = low - floor                 # this piece's bottom band
        start = lo
        for i in range(lo, hi):
            if heights[i] == low:             # finished plank: a wall
                strokes += paint(start, i, low)   # TRUST: same problem, higher floor
                start = i + 1
        strokes += paint(start, hi, low)      # the piece after the last wall
        return strokes                        # BUILD
    return paint(0, len(heights), 0)
'''

R4_CODE = '''def fewest_strokes(heights):
    """Fewest strokes with both kinds of strokes allowed."""
    def paint(lo, hi, floor):
        if lo == hi:
            return 0
        low = min(heights[lo:hi])
        strokes = low - floor                 # plan B: the band ...
        start = lo
        for i in range(lo, hi):
            if heights[i] == low:
                strokes += paint(start, i, low)   # ... plus each piece's best
                start = i + 1
        strokes += paint(start, hi, low)
        vertical = hi - lo                    # plan A: one stroke per plank
        return min(vertical, strokes)         # this piece keeps the cheaper plan
    return paint(0, len(heights), 0)
'''

R5_CODE = '''import sys
sys.setrecursionlimit(10000)    # a 5000-plank staircase nests 5000 calls

def recursion_cost(heights):
    """(plank visits, deepest nesting) of paint() on this fence."""
    visits = deepest = 0

    def walk(lo, hi, depth):    # the same splits as paint, measured
        nonlocal visits, deepest
        if lo == hi:
            return
        visits += hi - lo       # this call looks at hi - lo planks
        deepest = max(deepest, depth)
        low = min(heights[lo:hi])
        start = lo
        for i in range(lo, hi):
            if heights[i] == low:
                walk(start, i, depth + 1)
                start = i + 1
        walk(start, hi, depth + 1)

    walk(0, len(heights), 1)
    return visits, deepest
'''

FINAL_CODE = '''import sys

def main():
    data = sys.stdin.read().split()
    n = int(data[0])
    heights = [int(x) for x in data[1:n + 1]]
    sys.setrecursionlimit(10000)              # a staircase nests n calls deep

    def paint(lo, hi, floor):
        """Fewest strokes for planks lo..hi-1, painted up to height floor."""
        if lo == hi:                          # BASE: an empty piece
            return 0
        low = min(heights[lo:hi])             # shortest plank of this piece
        strokes = low - floor                 # its bottom band: one stroke per row
        start = lo
        for i in range(lo, hi):
            if heights[i] == low:             # finished plank: a wall
                strokes += paint(start, i, low)   # TRUST: same problem, higher floor
                start = i + 1
        strokes += paint(start, hi, low)      # the piece after the last wall
        vertical = hi - lo                    # one stroke per plank always works
        return min(vertical, strokes)         # keep the cheaper plan for THIS piece

    print(paint(0, n, 0))

main()
'''

R3_TASK_STARTER = '''import sys

def main():
    data = sys.stdin.read().split()
    n = int(data[0])
    heights = [int(x) for x in data[1:n + 1]]

    def paint(lo, hi, floor):
        # BASE: an empty piece costs 0
        # band: low - floor strokes, then TRUST paint on every piece
        ...

    print(paint(0, n, 0))

main()
'''

# The check for R3 shows this snippet above the question.
R3_CHECK_CODE = '''def paint(lo, hi, floor):          # horizontal strokes only
    if lo == hi:
        return 0
    low = min(heights[lo:hi])
    strokes = low - floor
    start = lo
    for i in range(lo, hi):
        if heights[i] == low:
            strokes += paint(start, i, low)
            start = i + 1
    strokes += paint(start, hi, low)
    return strokes'''


def line_of(code, anchor):
    """1-based line number of the unique line containing anchor."""
    hits = [k for k, line in enumerate(code.split("\n"), 1) if anchor in line]
    if len(hits) != 1:
        raise SystemExit(f"anchor {anchor!r} matched lines {hits}")
    return hits[0]


def run_program(code, stdin_text):
    """Run a stdin->stdout program in-process; return its stdout."""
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


def fence_input(heights):
    return f"{len(heights)}\n{' '.join(map(str, heights))}\n"


# --------------------------------------------------------------------------------------------
# Judge tests: edge cases first, the full-size staircase last.
# --------------------------------------------------------------------------------------------

def _horizontal_only(h):
    return sum(max(0, b - a) for a, b in zip([0] + h, h))


def _root_only_choice(h):
    return min(len(h), _horizontal_only(h))


def _floor_bug(h):
    def paint(lo, hi, floor):
        if lo == hi:
            return 0
        low = min(h[lo:hi])
        strokes = low                       # BUG: forgot "- floor"
        start = lo
        for i in range(lo, hi):
            if h[i] == low:
                strokes += paint(start, i, low)
                start = i + 1
        strokes += paint(start, hi, low)
        return min(hi - lo, strokes)
    return paint(0, len(h), 0)


def _solve(h):
    return int(run_program(FINAL_CODE, fence_input(h)))


def make_tests():
    B = 10 ** 9
    small = [
        ("one plank", [7]),
        ("one plank, a billion tall", [B]),
        ("short then tall", [1, 3]),
        ("dip in the middle", [3, 2, 3]),
        ("flat and low: 6 wide, 2 tall", [2] * 6),
        ("flat and tall: 4 wide, a billion tall", [B] * 4),
        ("flat square: 5 by 5", [5] * 5),
        ("staircase up", list(range(1, 9))),
        ("staircase down", list(range(8, 0, -1))),
        ("zigzag", [1, 6, 1, 6, 1, 6, 1, 6, 1]),
        ("spike in the middle", [1, 1, 1, 1, B, 1, 1, 1, 1]),
        ("the floor matters", [2, 3, 3, 2]),
        ("plateaus and towers", [3, 3, 3, 7, 7, 3, 3, 1, 1, 9, 9, 9]),
    ]
    tests = [(name, h) for name, h in small]

    # Medium fences where every shortcut gives a wrong answer.
    rng = random.Random(448)
    found = 0
    while found < 3:
        n = rng.randint(30, 60)
        h = [rng.randint(1, 8) for _ in range(n)]
        ans = _solve(h)
        if ans < n and ans < _horizontal_only(h) and ans != _root_only_choice(h) and ans != _floor_bug(h):
            found += 1
            tests.append((f"mixed fence #{found} ({n} planks)", h))

    tests.append(("comb: 1,000 planks, every other one a billion tall", [B, 1] * 500))
    rng = random.Random(4481)
    tests.append(("5,000 random planks, 1 to 9 tall", [rng.randint(1, 9) for _ in range(5000)]))
    rng = random.Random(4482)
    tests.append(("2,000 random planks, 1 to 2,000 tall", [rng.randint(1, 2000) for _ in range(2000)]))
    rng = random.Random(4483)
    blocks = []
    while len(blocks) < 3000:
        height = B if rng.random() < 0.08 else rng.randint(1, 12)
        blocks += [height] * rng.randint(1, 30)
    tests.append(("3,000 planks of blocks and billion-tall towers", blocks[:3000]))
    tests.append(("final blow: staircase 1 to 5,000 (5,000 calls deep)", list(range(1, 5001))))

    out = []
    for name, h in tests:
        inp = fence_input(h)
        out.append({"input": inp, "output": run_program(FINAL_CODE, inp), "name": name})
    return out


def make_task_tests():
    fences = [[9], [2, 2, 2, 2, 2], [2, 3, 1, 3], [4, 1, 4, 1, 4, 1], [10 ** 9, 1, 10 ** 9], [5, 4, 3, 2, 1]]
    return [{"input": fence_input(h), "output": f"{_horizontal_only(h)}\n"} for h in fences]


# --------------------------------------------------------------------------------------------
# The raid
# --------------------------------------------------------------------------------------------

def build():
    labels = [
        {"rung": "r5", "lines": [line_of(FINAL_CODE, "setrecursionlimit")] * 2,
         "note": "raise the limit: a staircase nests up to 5,000 calls"},
        {"rung": "r3", "lines": [line_of(FINAL_CODE, "def paint"), line_of(FINAL_CODE, "return 0")],
         "note": "one function for the fence and every piece; BASE: an empty piece costs 0"},
        {"rung": "r2", "lines": [line_of(FINAL_CODE, "low = min("), line_of(FINAL_CODE, "if heights[i] == low")],
         "note": "the band costs low − floor strokes; planks exactly low tall are walls"},
        {"rung": "r3", "lines": [line_of(FINAL_CODE, "strokes += paint(start, i, low)"),
                                 line_of(FINAL_CODE, "strokes += paint(start, hi, low)")],
         "note": "TRUST: each piece is the same problem on floor low"},
        {"rung": "r1", "lines": [line_of(FINAL_CODE, "vertical = hi - lo")] * 2,
         "note": "one vertical stroke per plank always works"},
        {"rung": "r4", "lines": [line_of(FINAL_CODE, "return min(vertical, strokes)")] * 2,
         "note": "each piece keeps the cheaper plan, and the either/or proof says that's optimal"},
    ]

    raid = {
        "id": "fence",
        "order": 1,
        "codename": "THE FENCE",
        "topic": "recursion",
        "tagline": "5,000 planks, up to a billion rows tall, one brush. Fewest strokes wins.",
        "boss": {
            "title": "Painting Fence",
            "source": "Codeforces",
            "ref": "448C",
            "url": "https://codeforces.com/problemset/problem/448/C",
            "rating": 1900,
            "ratingNote": ("Codeforces problem rating 1900, checked 2026-11-17 two ways: the problem page "
                           "(tags: divide and conquer, dp, greedy, *1900; limits 1 s, 512 MB) and the official API "
                           "problemset.problems (contestId 448, index C, rating 1900)."),
            "tags": ["divide and conquer", "dp", "greedy"],
            "story": ("You have to paint a fence. It is n planks standing side by side with no gaps; every plank "
                      "is 1 wide and plank i is aᵢ tall. Your brush is also 1 wide. Each stroke paints one straight "
                      "strip: up a single plank (vertical), or sideways along one row across neighbouring planks "
                      "(horizontal). The brush may never leave the fence, so a horizontal stroke must stop at any "
                      "plank too short to reach its row. Painting a square twice is allowed. Find the smallest "
                      "number of strokes that paints every square."),
            "io": ("Input: the first line holds n; the second holds the n heights a₁ … aₙ, separated by spaces. "
                   "Output: one integer, the smallest number of strokes that paints the whole fence."),
            "constraints": ["1 ≤ n ≤ 5000", "1 ≤ aᵢ ≤ 10⁹", "Codeforces limits: 1 second, 512 MB"],
            "examples": [
                {"input": "4\n3 3 3 3\n", "output": "3\n",
                 "why": "A flat block: 3 horizontal strokes, one per row, beat 4 vertical ones."},
                {"input": "6\n2 2 5 5 2 2\n", "output": "4\n",
                 "why": ("2 horizontal strokes paint the bottom two rows; then the two 5-tall planks take one "
                         "vertical stroke each. 4 beats both all-vertical (6) and all-horizontal (5).")},
                {"input": "7\n1 1 1 1 1 1 1000000000\n", "output": "2\n",
                 "why": "One horizontal stroke along row 1, then one vertical stroke up the tall plank."},
            ],
            "wall": ("Up to 5,000 planks, each up to 10⁹ tall: that's up to 5 × 10¹² unit squares. Just looking "
                     "at every square once, at a generous 10⁸ squares per second, takes 50,000 seconds, about "
                     "14 hours. The time limit is 1 second. Trying sets of strokes is far worse. You need a method "
                     "that never walks the rows one by one."),
            "pretest": {
                "prompt": ("Seven planks: 1 4 4 1 4 4 1. One vertical stroke per plank costs 7. Painting row by "
                           "row also costs 7. What's the fewest strokes?"),
                "options": ["7: the two pure plans can't be beaten", "6", "5", "4"],
                "reveal": ("5. One horizontal stroke along row 1, then two vertical strokes on each 4-4 pair. "
                           "Both pure plans lose. The ladder shows how to find the best mix for any fence, and "
                           "why nothing beats it."),
            },
        },
        "rungs": [
            {
                "id": "r1",
                "title": "Flat Fence: Rows or Planks?",
                "idea": ("A flat block of n planks, h tall, needs exactly min(n, h) strokes: if any row lacks a "
                         "horizontal stroke, every plank needs its own vertical one."),
                "problem": ("A flat fence: n planks, all exactly h tall. Return the fewest strokes. Then convince "
                            "yourself that no mix of vertical and horizontal strokes beats your answer."),
                "explain": [
                    ("Two pure plans. One vertical stroke per plank: n strokes. That works on any fence, so no "
                     "answer is ever above n. One horizontal stroke per row: h strokes, which works here because "
                     "every row is unbroken."),
                    ("Can a mix beat both? Pick any plan and look at its rows. If some row has no horizontal "
                     "stroke, each of its n squares needs a vertical stroke, and a vertical stroke covers only one "
                     "plank: at least n strokes. If every row has one, that's at least h. Either way you need "
                     "min(n, h)."),
                ],
                "example": {
                    "caption": "4 planks, all 6 tall",
                    "steps": [
                        "All vertical: one stroke per plank, `4` strokes.",
                        "All horizontal: one stroke per row, `6` strokes.",
                        "A mix: rows 1–2 horizontal (`2`), then vertical strokes for the rest: `2 + 4 = 6`.",
                        ("Row 3 had no horizontal stroke, so all 4 planks needed vertical strokes anyway. "
                         "The 2 row strokes were wasted."),
                        "Best: `min(4, 6) = 4`.",
                    ],
                },
                "code": R1_CODE,
                "check": {
                    "type": "number",
                    "prompt": ("Six planks, all 4 tall. A plan uses no horizontal stroke in row 3. What is the "
                               "fewest strokes such a plan can use?"),
                    "answer": "6",
                    "explain": ("Row 3 has six squares and only vertical strokes can paint them, one plank each: "
                                "6 strokes. Full-height vertical strokes then cover everything else too. Plans "
                                "with a horizontal stroke in every row need at least 4, so the true best is "
                                "min(6, 4) = 4."),
                },
                "hints": [
                    "How many planks can one vertical stroke touch?",
                    "Row 3 still has 6 squares to paint, and no horizontal stroke will help. What paints them?",
                    ("Each plank needs its own vertical stroke through row 3, and a full-height vertical stroke "
                     "paints its whole plank, so nothing else is needed."),
                ],
                "xp": 30,
                "task": None,
            },
            {
                "id": "r2",
                "title": "Lay the Bottom Band",
                "idea": ("m horizontal strokes paint the bottom band up to the shortest height m, and the planks "
                         "exactly m tall then wall off independent pieces."),
                "problem": ("Any fence. Paint the bottom band, every row from 1 up to the shortest height, with "
                            "horizontal strokes. Return how many strokes that took and the pieces still unpainted: "
                            "each maximal run of planks taller than the shortest one, as a list of heights."),
                "explain": [
                    ("Let m be the shortest height (low in the code). Rows 1 to m are unbroken across the whole "
                     "fence, so m horizontal strokes paint all of them, however many planks there are."),
                    ("Every plank exactly m tall is now finished. Above it is empty air, and a horizontal stroke "
                     "can't cross air. So the unpainted runs between finished planks never share a stroke: they "
                     "are independent pieces. Solve each one alone, then add."),
                ],
                "example": {
                    "caption": "Fence 3 5 1 4 4 1 2",
                    "steps": [
                        "Shortest plank: `1`. Row 1 is unbroken, so `1` horizontal stroke paints it.",
                        "Planks 3 and 6 are exactly 1 tall: finished. They are walls.",
                        "Between and around the walls: `[3 5]`, `[4 4]`, `[2]`. Three pieces.",
                        "A stroke above row 1 can't cross a wall, so no stroke serves two pieces.",
                        ("Starting with the band costs `1` + best(`[3 5]`) + best(`[4 4]`) + best(`[2]`), each "
                         "piece standing on row 1."),
                    ],
                },
                "code": R2_CODE,
                "check": {
                    "type": "mcq",
                    "prompt": ("Fence `2 4 2 2 7 7 2 5 3`. After the bottom band, which pieces are left "
                               "(heights as given)?"),
                    "options": [
                        "[4] · [7 7] · [5]",
                        "[4] · [] · [7 7] · [5 3]",
                        "[4] · [7 7] · [5 3]",
                        "[4] · [7 7] · [5] · [3]",
                    ],
                    "answer": 2,
                    "explain": ("The shortest plank is 2, so only the four 2-planks are finished walls. The 3 is "
                                "not a wall: its third row is still unpainted. Back-to-back walls leave nothing "
                                "between them, so there is no empty piece."),
                },
                "hints": [
                    "Which planks are completely painted once the band is done?",
                    "Only planks exactly as tall as the shortest one (2) are finished. They are the walls.",
                    "The walls sit at positions 1, 3, 4 and 7. Collect the non-empty runs between them.",
                ],
                "xp": 40,
                "task": None,
            },
            {
                "id": "r3",
                "title": "Same Fence, Higher Floor",
                "idea": ("Every piece is the same problem on a raised floor, so paint(lo, hi, floor) can call "
                         "itself on each piece and trust the answer."),
                "problem": ("Only horizontal strokes are allowed. Return the fewest strokes. Write it as "
                            "paint(lo, hi, floor): the strokes needed for planks lo … hi−1 when everything up to "
                            "height floor is already painted. The whole fence is paint(0, n, 0)."),
                "practice": {
                    "label": "LeetCode 1526 · the same count (its n = 10⁵ needs a one-pass idea)",
                    "url": "https://leetcode.com/problems/minimum-number-of-increments-on-subarrays-to-form-a-target-array/",
                },
                "explain": [
                    ("A piece left after the band is just a smaller fence whose floor sits at height low instead "
                     "of 0. Same problem! So one function, paint(lo, hi, floor), can solve the whole fence and "
                     "every piece."),
                    ("Use the E01 contract. BASE: an empty piece costs 0. TRUST: paint(start, i, low) returns "
                     "that piece's answer, so don't trace inside it. BUILD: this piece costs its band, "
                     "low − floor, plus what each piece returns."),
                    ("Each call raises the floor to a real plank height and drops at least one plank, so the "
                     "recursion always ends."),
                ],
                "example": {
                    "caption": "Horizontal only: fence 2 3 1 3",
                    "steps": [
                        "`paint(0, 4, 0)`: the lowest plank is `1`, so the band costs `1 − 0 = 1`.",
                        "The wall splits it into `[2 3]` and `[3]`, both on floor `1`.",
                        "`[2 3]` on floor `1`: band `2 − 1 = 1`, then `[3]` on floor `2` costs `1`. Total `2`.",
                        "`[3]` on floor `1`: band `3 − 1 = 2`, no pieces. Total `2`.",
                        "Build: `1 + 2 + 2 = 5` strokes.",
                    ],
                },
                "code": R3_CODE,
                "check": {
                    "type": "number",
                    "prompt": "Horizontal strokes only. Fence `3 1 3 2 3`. What does `paint(0, 5, 0)` return?",
                    "code": R3_CHECK_CODE,
                    "answer": "6",
                    "explain": ("Band: 1. The pieces stand on floor 1. [3] costs 3 − 1 = 2. [3 2 3] costs 1 for "
                                "its band up to 2, plus 1 for each single 3 on floor 2: 3. Total 1 + 2 + 3 = 6."),
                },
                "hints": [
                    "Start with the whole fence: its lowest plank is 1, so its band costs 1 − 0.",
                    "The wall leaves [3] and [3 2 3], both on floor 1. Trust paint on each piece.",
                    "[3] on floor 1 costs 2. [3 2 3] on floor 1 costs 1 for its band, plus 1 for each 3 on floor 2.",
                ],
                "xp": 50,
                "task": {
                    "prompt": ("Write the whole R3 program. Read n and the heights, then print the fewest strokes "
                               "when only horizontal strokes are allowed. Your paint(lo, hi, floor) should call "
                               "itself on every piece."),
                    "starter": R3_TASK_STARTER,
                    "tests": make_task_tests(),
                },
            },
            {
                "id": "r4",
                "title": "Cheaper Plan, Every Piece",
                "idea": ("Each piece keeps the cheaper of its two plans, all vertical or band plus pieces, and "
                         "R1's either/or on the piece's band proves that local choice is optimal."),
                "problem": ("Both kinds of strokes are allowed again. Change paint so that every piece keeps the "
                            "cheaper of two plans: one vertical stroke per plank (hi − lo strokes), or its bottom "
                            "band plus its sub-pieces. Return the fewest strokes for the whole fence."),
                "explain": [
                    ("Why may each piece decide on its own? Its band, rows floor+1 to low, is unbroken across its "
                     "hi − lo planks. Use R1's either/or. If some band row has no horizontal stroke, every plank "
                     "needs its own vertical stroke there: at least hi − lo, and hi − lo vertical strokes already "
                     "finish the piece. If every band row has one, those low − floor strokes stay at or below row "
                     "low, so each sub-piece still needs its own best (R2: no stroke serves two pieces)."),
                    ("Every plan lands in one of the two cases. So best = min(hi − lo, band + sub-pieces): a local "
                     "choice with a proof, not a guess."),
                ],
                "example": {
                    "caption": "Fence 1 1 1 1 1 1 1000000000: one choice for the whole fence fails",
                    "steps": [
                        "All vertical: `7` strokes. All horizontal: `1,000,000,000` strokes.",
                        "Per piece: the whole fence has band `1` and one piece, `[1000000000]` on floor `1`.",
                        "That piece: vertical `1` vs band `999,999,999`. It keeps `1`.",
                        "The whole fence: vertical `7` vs `1 + 1 = 2`. It keeps `2`.",
                        "The bottom chose the band, the spike chose vertical. Different pieces, different plans.",
                    ],
                },
                "code": R4_CODE,
                "check": {
                    "type": "table",
                    "prompt": ("Fence `1 3 3 5 3 3 1 8 1`. Fill the table from the top row down: smallest pieces "
                               "first, like a bottom-up DP table."),
                    "rows": ["[5] · floor 3", "[3 3 5 3 3] · floor 1", "[8] · floor 1", "whole fence · floor 0"],
                    "cols": ["all vertical", "band + pieces", "best"],
                    "cells": [["1", "2", "1"], ["5", None, None], ["1", None, None], ["9", None, None]],
                    "answer": [["1", "2", "1"], ["5", "3", "3"], ["1", "7", "1"], ["9", "5", "5"]],
                    "explain": ("[3 3 5 3 3]: band 3 − 1 = 2, plus best([5]) = 1, so 3, cheaper than 5 vertical "
                                "strokes. [8]: a band of 7 loses to 1 vertical stroke. Whole fence: band 1 + 3 + 1 "
                                "= 5, cheaper than 9. Two pieces chose different plans, which is why the choice is "
                                "made per piece."),
                },
                "hints": [
                    ("Band + pieces = (lowest height − floor) + the best of each sub-piece. Work down the "
                     "table: small pieces first."),
                    ("[3 3 5 3 3] on floor 1: band 3 − 1 = 2, and its only sub-piece is [5] on floor 3 "
                     "(best 1). [8] on floor 1 has no sub-pieces."),
                    ("Middle rows: 2 + 1 = 3, best min(5, 3); [8]: 8 − 1 = 7, best min(1, 7). Whole fence: "
                     "1 + best of [3 3 5 3 3] + best of [8]."),
                ],
                "xp": 60,
                "task": None,
            },
            {
                "id": "r5",
                "title": "How Deep, How Long?",
                "idea": ("The total work is the sum of all piece sizes; a staircase makes it n(n+1)/2 and nests n "
                         "calls deep, so raise Python's recursion limit."),
                "problem": ("For any fence, measure the recursion: plank visits (each call looks at its hi − lo "
                            "planks; add them all up) and depth (the longest chain of pieces inside pieces). "
                            "Then find the 5000-plank fence that is worst for both."),
                "explain": [
                    ("Each call scans its own planks, so the total work grows with the sum of all piece sizes. A "
                     "staircase 1, 2, …, n is the worst: each call peels off a single plank, so the visits are "
                     "n + (n−1) + … + 1 = n(n+1)/2. For n = 5000 that's 12.5 million: fine. It is O(n²), though: "
                     "at n = 10⁵ it would be 5 billion."),
                    ("The staircase also nests 5000 calls deep, but Python stops at 1000 by default, so call "
                     "sys.setrecursionlimit(10000) first. And @cache? Useless here: no piece is ever solved "
                     "twice. That's divide and conquer, not overlapping subproblems."),
                ],
                "example": {
                    "caption": "Staircase 1 2 3 4",
                    "steps": [
                        "`paint(0, 4, 0)` looks at 4 planks and peels off the 1.",
                        "`paint(1, 4, 1)` looks at 3, `paint(2, 4, 2)` at 2, `paint(3, 4, 3)` at 1.",
                        "Visits: `4 + 3 + 2 + 1 = 10`, which is `4 · 5 / 2`.",
                        "Depth: 4 pieces inside each other. For 5000 planks: 5000, past Python's default 1000.",
                    ],
                },
                "code": R5_CODE,
                "check": {
                    "type": "number",
                    "prompt": ("Staircase `1 2 3 … 5000`. How many plank visits does paint make in total? "
                               "Type digits only."),
                    "answer": "12502500",
                    "explain": ("The calls look at 5000, 4999, …, 1 planks: 5000 · 5001 / 2 = 12,502,500. That's "
                                "fine for n = 5000. The real danger is the 5000-deep chain of calls: without "
                                "sys.setrecursionlimit it crashes with RecursionError."),
                },
                "hints": [
                    "How many planks does the first call look at, and how many does it hand to the next call?",
                    "The calls look at 5000, then 4999, then 4998 planks, and so on down to 1.",
                    "Add them up: 1 + 2 + … + n = n(n + 1) / 2, with n = 5000.",
                ],
                "xp": 40,
                "task": None,
            },
        ],
        "final": {
            "assemble": [
                "R1: hi − lo vertical strokes always work, so they are one side of every min.",
                ("R2 gives the other side: a piece's band costs low − floor, and the planks exactly low tall "
                 "become walls."),
                ("R3 solves what lies between the walls with the same function on floor low. Trust it, with the "
                 "empty piece as the BASE."),
                "R4 keeps the cheaper plan at every piece, and its either/or proof says that's optimal.",
                ("R5 adds one line before the first call: raise the recursion limit, because a staircase nests n "
                 "calls deep."),
            ],
            "labels": labels,
            "code": FINAL_CODE,
            "complexity": ("O(n²) time in the worst case: a staircase makes n(n+1)/2 plank visits, 12.5 million "
                           "at n = 5000. O(n) extra memory for the call stack."),
            "pitfalls": [
                "Forgetting the floor: a piece's band costs low − floor, not low. 2 3 3 2 needs 3 strokes; the bug says 4.",
                ("Choosing once for the whole fence. 1 1 1 1 1 1 1000000000 needs 2 strokes: the band for the "
                 "bottom, one vertical stroke for the spike. Neither pure plan gets below 7."),
                ("RecursionError on a staircase: the depth reaches n, past Python's default limit of 1000. "
                 "Raise the limit before the first call."),
                ("Using min(heights) of the whole fence inside a piece: the floor never rises and the recursion "
                 "never ends. Take the minimum of heights[lo:hi]."),
            ],
            "tests": make_tests(),
            "xp": 300,
        },
    }
    return raid


HEADER = (
    "/* BOSS RAID: Painting Fence — content verified by tools/raids/fence/verify.py */\n"
    "window.OPT_DATA = window.OPT_DATA || {};\n"
    "OPT_DATA.raids = OPT_DATA.raids || {};\n"
    'OPT_DATA.raids["fence"] = '
)


def main():
    raid = build()
    body = json.dumps(raid, ensure_ascii=False, indent=1)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(HEADER + body + ";\n")
    size = os.path.getsize(OUT)
    print(f"wrote {OUT} ({size:,} bytes, {len(raid['final']['tests'])} judge tests)")


if __name__ == "__main__":
    main()
