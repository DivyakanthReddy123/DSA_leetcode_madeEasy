/* BOSS RAID: Painting Fence — content verified by tools/raids/fence/verify.py */
window.OPT_DATA = window.OPT_DATA || {};
OPT_DATA.raids = OPT_DATA.raids || {};
OPT_DATA.raids["fence"] = {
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
  "ratingNote": "Codeforces problem rating 1900, checked 2026-11-17 two ways: the problem page (tags: divide and conquer, dp, greedy, *1900; limits 1 s, 512 MB) and the official API problemset.problems (contestId 448, index C, rating 1900).",
  "tags": [
   "divide and conquer",
   "dp",
   "greedy"
  ],
  "story": "You have to paint a fence. It is n planks standing side by side with no gaps; every plank is 1 wide and plank i is aᵢ tall. Your brush is also 1 wide. Each stroke paints one straight strip: up a single plank (vertical), or sideways along one row across neighbouring planks (horizontal). The brush may never leave the fence, so a horizontal stroke must stop at any plank too short to reach its row. Painting a square twice is allowed. Find the smallest number of strokes that paints every square.",
  "io": "Input: the first line holds n; the second holds the n heights a₁ … aₙ, separated by spaces. Output: one integer, the smallest number of strokes that paints the whole fence.",
  "constraints": [
   "1 ≤ n ≤ 5000",
   "1 ≤ aᵢ ≤ 10⁹",
   "Codeforces limits: 1 second, 512 MB"
  ],
  "examples": [
   {
    "input": "4\n3 3 3 3\n",
    "output": "3\n",
    "why": "A flat block: 3 horizontal strokes, one per row, beat 4 vertical ones."
   },
   {
    "input": "6\n2 2 5 5 2 2\n",
    "output": "4\n",
    "why": "2 horizontal strokes paint the bottom two rows; then the two 5-tall planks take one vertical stroke each. 4 beats both all-vertical (6) and all-horizontal (5)."
   },
   {
    "input": "7\n1 1 1 1 1 1 1000000000\n",
    "output": "2\n",
    "why": "One horizontal stroke along row 1, then one vertical stroke up the tall plank."
   }
  ],
  "wall": "Up to 5,000 planks, each up to 10⁹ tall: that's up to 5 × 10¹² unit squares. Just looking at every square once, at a generous 10⁸ squares per second, takes 50,000 seconds, about 14 hours. The time limit is 1 second. Trying sets of strokes is far worse. You need a method that never walks the rows one by one.",
  "pretest": {
   "prompt": "Seven planks: 1 4 4 1 4 4 1. One vertical stroke per plank costs 7. Painting row by row also costs 7. What's the fewest strokes?",
   "options": [
    "7: the two pure plans can't be beaten",
    "6",
    "5",
    "4"
   ],
   "reveal": "5. One horizontal stroke along row 1, then two vertical strokes on each 4-4 pair. Both pure plans lose. The ladder shows how to find the best mix for any fence, and why nothing beats it."
  }
 },
 "rungs": [
  {
   "id": "r1",
   "title": "Flat Fence: Rows or Planks?",
   "idea": "A flat block of n planks, h tall, needs exactly min(n, h) strokes: if any row lacks a horizontal stroke, every plank needs its own vertical one.",
   "problem": "A flat fence: n planks, all exactly h tall. Return the fewest strokes. Then convince yourself that no mix of vertical and horizontal strokes beats your answer.",
   "explain": [
    "Two pure plans. One vertical stroke per plank: n strokes. That works on any fence, so no answer is ever above n. One horizontal stroke per row: h strokes, which works here because every row is unbroken.",
    "Can a mix beat both? Pick any plan and look at its rows. If some row has no horizontal stroke, each of its n squares needs a vertical stroke, and a vertical stroke covers only one plank: at least n strokes. If every row has one, that's at least h. Either way you need min(n, h)."
   ],
   "example": {
    "caption": "4 planks, all 6 tall",
    "steps": [
     "All vertical: one stroke per plank, `4` strokes.",
     "All horizontal: one stroke per row, `6` strokes.",
     "A mix: rows 1–2 horizontal (`2`), then vertical strokes for the rest: `2 + 4 = 6`.",
     "Row 3 had no horizontal stroke, so all 4 planks needed vertical strokes anyway. The 2 row strokes were wasted.",
     "Best: `min(4, 6) = 4`."
    ]
   },
   "code": "def flat_fence(n, h):\n    \"\"\"Fewest strokes for n planks that are all exactly h tall.\"\"\"\n    vertical = n        # one stroke per plank: works on ANY fence\n    horizontal = h      # one stroke per row: every row is unbroken here\n    return min(vertical, horizontal)\n",
   "check": {
    "type": "number",
    "prompt": "Six planks, all 4 tall. A plan uses no horizontal stroke in row 3. What is the fewest strokes such a plan can use?",
    "answer": "6",
    "explain": "Row 3 has six squares and only vertical strokes can paint them, one plank each: 6 strokes. Full-height vertical strokes then cover everything else too. Plans with a horizontal stroke in every row need at least 4, so the true best is min(6, 4) = 4."
   },
   "hints": [
    "How many planks can one vertical stroke touch?",
    "Row 3 still has 6 squares to paint, and no horizontal stroke will help. What paints them?",
    "Each plank needs its own vertical stroke through row 3, and a full-height vertical stroke paints its whole plank, so nothing else is needed."
   ],
   "xp": 30,
   "task": null
  },
  {
   "id": "r2",
   "title": "Lay the Bottom Band",
   "idea": "m horizontal strokes paint the bottom band up to the shortest height m, and the planks exactly m tall then wall off independent pieces.",
   "problem": "Any fence. Paint the bottom band, every row from 1 up to the shortest height, with horizontal strokes. Return how many strokes that took and the pieces still unpainted: each maximal run of planks taller than the shortest one, as a list of heights.",
   "explain": [
    "Let m be the shortest height (low in the code). Rows 1 to m are unbroken across the whole fence, so m horizontal strokes paint all of them, however many planks there are.",
    "Every plank exactly m tall is now finished. Above it is empty air, and a horizontal stroke can't cross air. So the unpainted runs between finished planks never share a stroke: they are independent pieces. Solve each one alone, then add."
   ],
   "example": {
    "caption": "Fence 3 5 1 4 4 1 2",
    "steps": [
     "Shortest plank: `1`. Row 1 is unbroken, so `1` horizontal stroke paints it.",
     "Planks 3 and 6 are exactly 1 tall: finished. They are walls.",
     "Between and around the walls: `[3 5]`, `[4 4]`, `[2]`. Three pieces.",
     "A stroke above row 1 can't cross a wall, so no stroke serves two pieces.",
     "Starting with the band costs `1` + best(`[3 5]`) + best(`[4 4]`) + best(`[2]`), each piece standing on row 1."
    ]
   },
   "code": "def bottom_band(heights):\n    \"\"\"Paint rows 1..min(heights). Return (strokes used, unpainted pieces).\"\"\"\n    low = min(heights)\n    pieces, piece = [], []\n    for h in heights:\n        if h == low:              # finished plank: a wall between pieces\n            if piece:\n                pieces.append(piece)\n            piece = []\n        else:\n            piece.append(h)       # still unpainted above row low\n    if piece:\n        pieces.append(piece)\n    return low, pieces            # the band took one stroke per row\n",
   "check": {
    "type": "mcq",
    "prompt": "Fence `2 4 2 2 7 7 2 5 3`. After the bottom band, which pieces are left (heights as given)?",
    "options": [
     "[4] · [7 7] · [5]",
     "[4] · [] · [7 7] · [5 3]",
     "[4] · [7 7] · [5 3]",
     "[4] · [7 7] · [5] · [3]"
    ],
    "answer": 2,
    "explain": "The shortest plank is 2, so only the four 2-planks are finished walls. The 3 is not a wall: its third row is still unpainted. Back-to-back walls leave nothing between them, so there is no empty piece."
   },
   "hints": [
    "Which planks are completely painted once the band is done?",
    "Only planks exactly as tall as the shortest one (2) are finished. They are the walls.",
    "The walls sit at positions 1, 3, 4 and 7. Collect the non-empty runs between them."
   ],
   "xp": 40,
   "task": null
  },
  {
   "id": "r3",
   "title": "Same Fence, Higher Floor",
   "idea": "Every piece is the same problem on a raised floor, so paint(lo, hi, floor) can call itself on each piece and trust the answer.",
   "problem": "Only horizontal strokes are allowed. Return the fewest strokes. Write it as paint(lo, hi, floor): the strokes needed for planks lo … hi−1 when everything up to height floor is already painted. The whole fence is paint(0, n, 0).",
   "practice": {
    "label": "LeetCode 1526 · the same count (its n = 10⁵ needs a one-pass idea)",
    "url": "https://leetcode.com/problems/minimum-number-of-increments-on-subarrays-to-form-a-target-array/"
   },
   "explain": [
    "A piece left after the band is just a smaller fence whose floor sits at height low instead of 0. Same problem! So one function, paint(lo, hi, floor), can solve the whole fence and every piece.",
    "Use the E01 contract. BASE: an empty piece costs 0. TRUST: paint(start, i, low) returns that piece's answer, so don't trace inside it. BUILD: this piece costs its band, low − floor, plus what each piece returns.",
    "Each call raises the floor to a real plank height and drops at least one plank, so the recursion always ends."
   ],
   "example": {
    "caption": "Horizontal only: fence 2 3 1 3",
    "steps": [
     "`paint(0, 4, 0)`: the lowest plank is `1`, so the band costs `1 − 0 = 1`.",
     "The wall splits it into `[2 3]` and `[3]`, both on floor `1`.",
     "`[2 3]` on floor `1`: band `2 − 1 = 1`, then `[3]` on floor `2` costs `1`. Total `2`.",
     "`[3]` on floor `1`: band `3 − 1 = 2`, no pieces. Total `2`.",
     "Build: `1 + 2 + 2 = 5` strokes."
    ]
   },
   "code": "def horizontal_only(heights):\n    \"\"\"Fewest strokes when only horizontal strokes are allowed.\"\"\"\n    def paint(lo, hi, floor):\n        if lo == hi:                          # BASE: an empty piece\n            return 0\n        low = min(heights[lo:hi])\n        strokes = low - floor                 # this piece's bottom band\n        start = lo\n        for i in range(lo, hi):\n            if heights[i] == low:             # finished plank: a wall\n                strokes += paint(start, i, low)   # TRUST: same problem, higher floor\n                start = i + 1\n        strokes += paint(start, hi, low)      # the piece after the last wall\n        return strokes                        # BUILD\n    return paint(0, len(heights), 0)\n",
   "check": {
    "type": "number",
    "prompt": "Horizontal strokes only. Fence `3 1 3 2 3`. What does `paint(0, 5, 0)` return?",
    "code": "def paint(lo, hi, floor):          # horizontal strokes only\n    if lo == hi:\n        return 0\n    low = min(heights[lo:hi])\n    strokes = low - floor\n    start = lo\n    for i in range(lo, hi):\n        if heights[i] == low:\n            strokes += paint(start, i, low)\n            start = i + 1\n    strokes += paint(start, hi, low)\n    return strokes",
    "answer": "6",
    "explain": "Band: 1. The pieces stand on floor 1. [3] costs 3 − 1 = 2. [3 2 3] costs 1 for its band up to 2, plus 1 for each single 3 on floor 2: 3. Total 1 + 2 + 3 = 6."
   },
   "hints": [
    "Start with the whole fence: its lowest plank is 1, so its band costs 1 − 0.",
    "The wall leaves [3] and [3 2 3], both on floor 1. Trust paint on each piece.",
    "[3] on floor 1 costs 2. [3 2 3] on floor 1 costs 1 for its band, plus 1 for each 3 on floor 2."
   ],
   "xp": 50,
   "task": {
    "prompt": "Write the whole R3 program. Read n and the heights, then print the fewest strokes when only horizontal strokes are allowed. Your paint(lo, hi, floor) should call itself on every piece.",
    "starter": "import sys\n\ndef main():\n    data = sys.stdin.read().split()\n    n = int(data[0])\n    heights = [int(x) for x in data[1:n + 1]]\n\n    def paint(lo, hi, floor):\n        # BASE: an empty piece costs 0\n        # band: low - floor strokes, then TRUST paint on every piece\n        ...\n\n    print(paint(0, n, 0))\n\nmain()\n",
    "tests": [
     {
      "input": "1\n9\n",
      "output": "9\n"
     },
     {
      "input": "5\n2 2 2 2 2\n",
      "output": "2\n"
     },
     {
      "input": "4\n2 3 1 3\n",
      "output": "5\n"
     },
     {
      "input": "6\n4 1 4 1 4 1\n",
      "output": "10\n"
     },
     {
      "input": "3\n1000000000 1 1000000000\n",
      "output": "1999999999\n"
     },
     {
      "input": "5\n5 4 3 2 1\n",
      "output": "5\n"
     }
    ]
   }
  },
  {
   "id": "r4",
   "title": "Cheaper Plan, Every Piece",
   "idea": "Each piece keeps the cheaper of its two plans, all vertical or band plus pieces, and R1's either/or on the piece's band proves that local choice is optimal.",
   "problem": "Both kinds of strokes are allowed again. Change paint so that every piece keeps the cheaper of two plans: one vertical stroke per plank (hi − lo strokes), or its bottom band plus its sub-pieces. Return the fewest strokes for the whole fence.",
   "explain": [
    "Why may each piece decide on its own? Its band, rows floor+1 to low, is unbroken across its hi − lo planks. Use R1's either/or. If some band row has no horizontal stroke, every plank needs its own vertical stroke there: at least hi − lo, and hi − lo vertical strokes already finish the piece. If every band row has one, those low − floor strokes stay at or below row low, so each sub-piece still needs its own best (R2: no stroke serves two pieces).",
    "Every plan lands in one of the two cases. So best = min(hi − lo, band + sub-pieces): a local choice with a proof, not a guess."
   ],
   "example": {
    "caption": "Fence 1 1 1 1 1 1 1000000000: one choice for the whole fence fails",
    "steps": [
     "All vertical: `7` strokes. All horizontal: `1,000,000,000` strokes.",
     "Per piece: the whole fence has band `1` and one piece, `[1000000000]` on floor `1`.",
     "That piece: vertical `1` vs band `999,999,999`. It keeps `1`.",
     "The whole fence: vertical `7` vs `1 + 1 = 2`. It keeps `2`.",
     "The bottom chose the band, the spike chose vertical. Different pieces, different plans."
    ]
   },
   "code": "def fewest_strokes(heights):\n    \"\"\"Fewest strokes with both kinds of strokes allowed.\"\"\"\n    def paint(lo, hi, floor):\n        if lo == hi:\n            return 0\n        low = min(heights[lo:hi])\n        strokes = low - floor                 # plan B: the band ...\n        start = lo\n        for i in range(lo, hi):\n            if heights[i] == low:\n                strokes += paint(start, i, low)   # ... plus each piece's best\n                start = i + 1\n        strokes += paint(start, hi, low)\n        vertical = hi - lo                    # plan A: one stroke per plank\n        return min(vertical, strokes)         # this piece keeps the cheaper plan\n    return paint(0, len(heights), 0)\n",
   "check": {
    "type": "table",
    "prompt": "Fence `1 3 3 5 3 3 1 8 1`. Fill the table from the top row down: smallest pieces first, like a bottom-up DP table.",
    "rows": [
     "[5] · floor 3",
     "[3 3 5 3 3] · floor 1",
     "[8] · floor 1",
     "whole fence · floor 0"
    ],
    "cols": [
     "all vertical",
     "band + pieces",
     "best"
    ],
    "cells": [
     [
      "1",
      "2",
      "1"
     ],
     [
      "5",
      null,
      null
     ],
     [
      "1",
      null,
      null
     ],
     [
      "9",
      null,
      null
     ]
    ],
    "answer": [
     [
      "1",
      "2",
      "1"
     ],
     [
      "5",
      "3",
      "3"
     ],
     [
      "1",
      "7",
      "1"
     ],
     [
      "9",
      "5",
      "5"
     ]
    ],
    "explain": "[3 3 5 3 3]: band 3 − 1 = 2, plus best([5]) = 1, so 3, cheaper than 5 vertical strokes. [8]: a band of 7 loses to 1 vertical stroke. Whole fence: band 1 + 3 + 1 = 5, cheaper than 9. Two pieces chose different plans, which is why the choice is made per piece."
   },
   "hints": [
    "Band + pieces = (lowest height − floor) + the best of each sub-piece. Work down the table: small pieces first.",
    "[3 3 5 3 3] on floor 1: band 3 − 1 = 2, and its only sub-piece is [5] on floor 3 (best 1). [8] on floor 1 has no sub-pieces.",
    "Middle rows: 2 + 1 = 3, best min(5, 3); [8]: 8 − 1 = 7, best min(1, 7). Whole fence: 1 + best of [3 3 5 3 3] + best of [8]."
   ],
   "xp": 60,
   "task": null
  },
  {
   "id": "r5",
   "title": "How Deep, How Long?",
   "idea": "The total work is the sum of all piece sizes; a staircase makes it n(n+1)/2 and nests n calls deep, so raise Python's recursion limit.",
   "problem": "For any fence, measure the recursion: plank visits (each call looks at its hi − lo planks; add them all up) and depth (the longest chain of pieces inside pieces). Then find the 5000-plank fence that is worst for both.",
   "explain": [
    "Each call scans its own planks, so the total work grows with the sum of all piece sizes. A staircase 1, 2, …, n is the worst: each call peels off a single plank, so the visits are n + (n−1) + … + 1 = n(n+1)/2. For n = 5000 that's 12.5 million: fine. It is O(n²), though: at n = 10⁵ it would be 5 billion.",
    "The staircase also nests 5000 calls deep, but Python stops at 1000 by default, so call sys.setrecursionlimit(10000) first. And @cache? Useless here: no piece is ever solved twice. That's divide and conquer, not overlapping subproblems."
   ],
   "example": {
    "caption": "Staircase 1 2 3 4",
    "steps": [
     "`paint(0, 4, 0)` looks at 4 planks and peels off the 1.",
     "`paint(1, 4, 1)` looks at 3, `paint(2, 4, 2)` at 2, `paint(3, 4, 3)` at 1.",
     "Visits: `4 + 3 + 2 + 1 = 10`, which is `4 · 5 / 2`.",
     "Depth: 4 pieces inside each other. For 5000 planks: 5000, past Python's default 1000."
    ]
   },
   "code": "import sys\nsys.setrecursionlimit(10000)    # a 5000-plank staircase nests 5000 calls\n\ndef recursion_cost(heights):\n    \"\"\"(plank visits, deepest nesting) of paint() on this fence.\"\"\"\n    visits = deepest = 0\n\n    def walk(lo, hi, depth):    # the same splits as paint, measured\n        nonlocal visits, deepest\n        if lo == hi:\n            return\n        visits += hi - lo       # this call looks at hi - lo planks\n        deepest = max(deepest, depth)\n        low = min(heights[lo:hi])\n        start = lo\n        for i in range(lo, hi):\n            if heights[i] == low:\n                walk(start, i, depth + 1)\n                start = i + 1\n        walk(start, hi, depth + 1)\n\n    walk(0, len(heights), 1)\n    return visits, deepest\n",
   "check": {
    "type": "number",
    "prompt": "Staircase `1 2 3 … 5000`. How many plank visits does paint make in total? Type digits only.",
    "answer": "12502500",
    "explain": "The calls look at 5000, 4999, …, 1 planks: 5000 · 5001 / 2 = 12,502,500. That's fine for n = 5000. The real danger is the 5000-deep chain of calls: without sys.setrecursionlimit it crashes with RecursionError."
   },
   "hints": [
    "How many planks does the first call look at, and how many does it hand to the next call?",
    "The calls look at 5000, then 4999, then 4998 planks, and so on down to 1.",
    "Add them up: 1 + 2 + … + n = n(n + 1) / 2, with n = 5000."
   ],
   "xp": 40,
   "task": null
  }
 ],
 "final": {
  "assemble": [
   "R1: hi − lo vertical strokes always work, so they are one side of every min.",
   "R2 gives the other side: a piece's band costs low − floor, and the planks exactly low tall become walls.",
   "R3 solves what lies between the walls with the same function on floor low. Trust it, with the empty piece as the BASE.",
   "R4 keeps the cheaper plan at every piece, and its either/or proof says that's optimal.",
   "R5 adds one line before the first call: raise the recursion limit, because a staircase nests n calls deep."
  ],
  "labels": [
   {
    "rung": "r5",
    "lines": [
     7,
     7
    ],
    "note": "raise the limit: a staircase nests up to 5,000 calls"
   },
   {
    "rung": "r3",
    "lines": [
     9,
     12
    ],
    "note": "one function for the fence and every piece; BASE: an empty piece costs 0"
   },
   {
    "rung": "r2",
    "lines": [
     13,
     17
    ],
    "note": "the band costs low − floor strokes; planks exactly low tall are walls"
   },
   {
    "rung": "r3",
    "lines": [
     18,
     20
    ],
    "note": "TRUST: each piece is the same problem on floor low"
   },
   {
    "rung": "r1",
    "lines": [
     21,
     21
    ],
    "note": "one vertical stroke per plank always works"
   },
   {
    "rung": "r4",
    "lines": [
     22,
     22
    ],
    "note": "each piece keeps the cheaper plan, and the either/or proof says that's optimal"
   }
  ],
  "code": "import sys\n\ndef main():\n    data = sys.stdin.read().split()\n    n = int(data[0])\n    heights = [int(x) for x in data[1:n + 1]]\n    sys.setrecursionlimit(10000)              # a staircase nests n calls deep\n\n    def paint(lo, hi, floor):\n        \"\"\"Fewest strokes for planks lo..hi-1, painted up to height floor.\"\"\"\n        if lo == hi:                          # BASE: an empty piece\n            return 0\n        low = min(heights[lo:hi])             # shortest plank of this piece\n        strokes = low - floor                 # its bottom band: one stroke per row\n        start = lo\n        for i in range(lo, hi):\n            if heights[i] == low:             # finished plank: a wall\n                strokes += paint(start, i, low)   # TRUST: same problem, higher floor\n                start = i + 1\n        strokes += paint(start, hi, low)      # the piece after the last wall\n        vertical = hi - lo                    # one stroke per plank always works\n        return min(vertical, strokes)         # keep the cheaper plan for THIS piece\n\n    print(paint(0, n, 0))\n\nmain()\n",
  "complexity": "O(n²) time in the worst case: a staircase makes n(n+1)/2 plank visits, 12.5 million at n = 5000. O(n) extra memory for the call stack.",
  "pitfalls": [
   "Forgetting the floor: a piece's band costs low − floor, not low. 2 3 3 2 needs 3 strokes; the bug says 4.",
   "Choosing once for the whole fence. 1 1 1 1 1 1 1000000000 needs 2 strokes: the band for the bottom, one vertical stroke for the spike. Neither pure plan gets below 7.",
   "RecursionError on a staircase: the depth reaches n, past Python's default limit of 1000. Raise the limit before the first call.",
   "Using min(heights) of the whole fence inside a piece: the floor never rises and the recursion never ends. Take the minimum of heights[lo:hi]."
  ],
  "tests": [
   {
    "input": "1\n7\n",
    "output": "1\n",
    "name": "one plank"
   },
   {
    "input": "1\n1000000000\n",
    "output": "1\n",
    "name": "one plank, a billion tall"
   },
   {
    "input": "2\n1 3\n",
    "output": "2\n",
    "name": "short then tall"
   },
   {
    "input": "3\n3 2 3\n",
    "output": "3\n",
    "name": "dip in the middle"
   },
   {
    "input": "6\n2 2 2 2 2 2\n",
    "output": "2\n",
    "name": "flat and low: 6 wide, 2 tall"
   },
   {
    "input": "4\n1000000000 1000000000 1000000000 1000000000\n",
    "output": "4\n",
    "name": "flat and tall: 4 wide, a billion tall"
   },
   {
    "input": "5\n5 5 5 5 5\n",
    "output": "5\n",
    "name": "flat square: 5 by 5"
   },
   {
    "input": "8\n1 2 3 4 5 6 7 8\n",
    "output": "8\n",
    "name": "staircase up"
   },
   {
    "input": "8\n8 7 6 5 4 3 2 1\n",
    "output": "8\n",
    "name": "staircase down"
   },
   {
    "input": "9\n1 6 1 6 1 6 1 6 1\n",
    "output": "5\n",
    "name": "zigzag"
   },
   {
    "input": "9\n1 1 1 1 1000000000 1 1 1 1\n",
    "output": "2\n",
    "name": "spike in the middle"
   },
   {
    "input": "4\n2 3 3 2\n",
    "output": "3\n",
    "name": "the floor matters"
   },
   {
    "input": "12\n3 3 3 7 7 3 3 1 1 9 9 9\n",
    "output": "8\n",
    "name": "plateaus and towers"
   },
   {
    "input": "38\n4 2 5 3 1 6 7 2 4 6 6 6 6 8 5 4 6 7 6 2 1 1 5 6 4 1 4 3 3 5 7 7 7 8 7 6 2 1\n",
    "output": "27\n",
    "name": "mixed fence #1 (38 planks)"
   },
   {
    "input": "43\n1 6 4 7 1 7 4 1 6 5 4 5 4 1 4 8 8 6 3 6 3 6 6 5 7 2 5 1 3 2 1 2 1 7 8 2 3 4 5 8 7 1 4\n",
    "output": "35\n",
    "name": "mixed fence #2 (43 planks)"
   },
   {
    "input": "60\n5 4 8 2 7 3 6 6 5 1 3 6 8 6 5 6 7 8 1 3 2 3 5 2 2 6 5 6 5 2 8 6 8 1 8 7 4 6 8 6 5 7 1 5 8 4 8 1 3 1 3 7 4 4 8 5 3 6 6 7\n",
    "output": "51\n",
    "name": "mixed fence #3 (60 planks)"
   },
   {
    "input": "1000\n1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1 1000000000 1\n",
    "output": "501\n",
    "name": "comb: 1,000 planks, every other one a billion tall"
   },
   {
    "input": "5000\n8 8 8 6 3 2 2 1 2 5 1 9 6 2 3 2 2 8 2 8 9 7 5 5 7 8 3 5 5 4 7 9 2 6 8 8 6 6 6 3 8 6 5 8 4 4 2 6 4 3 4 1 3 8 2 1 9 9 8 7 2 8 4 5 5 8 4 2 9 4 6 9 1 5 2 2 4 7 8 2 6 9 9 8 8 6 3 9 5 9 3 7 8 7 3 5 3 4 7 7 7 4 6 4 3 5 6 5 5 7 6 5 7 2 4 2 9 6 4 1 7 5 8 2 9 1 8 5 4 6 8 4 3 5 1 9 9 5 4 8 4 2 7 2 8 9 3 4 5 2 1 5 2 5 7 7 2 8 3 9 4 6 9 1 6 1 7 3 2 4 8 7 4 1 1 5 8 5 6 9 1 3 5 3 8 5 5 7 1 8 7 7 4 3 3 8 7 5 1 8 3 2 1 2 4 9 6 2 5 6 4 1 7 5 7 9 4 6 8 9 6 1 2 3 4 4 5 1 8 4 6 8 8 7 3 6 7 4 7 8 4 3 2 8 9 2 7 7 9 2 9 7 9 7 8 2 8 6 7 5 3 3 4 9 5 4 6 5 6 9 6 7 2 2 8 8 2 5 8 5 1 7 5 6 2 1 6 4 4 8 8 2 6 8 9 7 1 6 6 7 6 8 3 3 6 9 4 6 4 5 3 2 4 9 1 1 6 3 3 2 2 9 2 1 2 2 8 4 1 3 9 3 6 8 5 2 8 9 2 4 6 9 7 7 2 4 2 4 9 8 1 4 5 3 4 8 9 2 3 6 7 6 4 9 7 1 1 8 3 5 3 5 9 8 3 5 7 9 6 3 1 4 8 5 2 6 3 1 8 5 6 2 1 9 1 1 6 1 7 1 6 4 4 4 5 2 9 9 5 3 5 3 3 7 4 1 9 3 3 2 5 3 1 1 6 7 7 1 3 3 3 2 4 9 2 3 1 5 9 7 4 5 8 5 8 8 4 3 4 1 9 1 1 4 8 1 6 5 4 3 1 3 3 8 4 1 9 6 7 8 5 4 8 8 4 4 1 9 4 8 6 1 7 8 7 8 7 7 2 4 4 4 4 3 1 7 8 5 5 6 9 8 4 5 9 8 5 8 2 6 4 3 2 3 3 8 1 1 5 5 3 5 4 2 3 4 7 6 6 9 1 4 7 6 8 8 3 8 7 7 7 9 2 6 6 5 4 9 5 1 5 6 7 5 7 1 4 5 9 7 3 7 8 6 6 4 1 2 9 8 3 7 1 3 8 2 6 9 9 2 8 9 6 7 8 8 7 4 5 1 9 6 8 3 6 8 5 5 2 2 9 6 7 2 7 1 8 1 6 2 5 4 2 8 6 1 4 4 7 3 4 6 4 3 3 8 4 5 3 3 3 4 5 7 8 9 5 9 3 9 6 6 6 3 8 8 7 7 5 8 8 5 2 4 9 6 9 4 1 1 5 8 7 5 3 9 6 4 2 1 7 8 6 9 7 5 7 6 3 1 2 8 3 8 9 2 5 2 7 7 6 3 2 4 5 2 7 5 4 1 9 9 7 2 8 2 8 9 5 3 1 5 3 4 2 1 7 6 2 2 3 6 9 3 6 7 1 6 4 1 4 4 1 4 1 8 3 1 3 9 3 5 4 6 2 9 4 8 5 3 1 7 6 2 5 5 7 1 5 4 6 4 4 9 4 6 3 5 6 8 9 6 7 4 2 5 1 9 3 4 6 6 9 9 1 1 3 7 8 5 3 9 1 7 2 5 9 5 6 4 2 3 4 6 3 3 3 4 2 8 3 2 6 5 1 4 8 8 4 6 9 4 1 9 7 4 7 1 7 9 9 7 9 3 6 4 9 2 3 3 1 9 6 1 4 1 7 9 1 8 9 8 3 6 1 6 7 2 8 2 1 2 5 1 9 7 6 7 9 3 1 2 3 3 6 1 8 2 4 1 8 6 3 7 1 2 7 5 3 6 7 1 5 1 1 5 7 2 8 9 5 9 9 1 4 4 7 8 8 5 8 7 8 4 5 5 6 4 3 3 8 8 9 9 4 4 7 2 1 5 7 7 2 2 3 8 3 5 6 1 4 3 2 2 8 9 6 6 1 7 5 1 7 6 6 8 7 3 4 6 7 5 1 5 1 1 3 2 4 8 1 4 2 1 1 1 2 9 3 8 1 1 9 2 3 3 8 6 5 7 3 3 4 5 8 2 9 4 2 9 8 1 1 7 4 8 5 8 1 9 4 5 9 6 4 1 6 5 8 2 8 8 5 2 4 2 5 9 2 2 2 3 2 3 4 3 1 3 6 4 9 8 7 7 4 5 3 7 1 9 7 6 6 8 5 3 6 2 7 2 4 8 5 5 7 3 9 2 9 3 8 4 9 8 6 2 3 5 4 3 4 4 4 9 5 6 5 6 2 4 1 3 4 6 4 7 2 3 8 1 4 6 5 9 3 4 1 1 3 5 5 7 3 5 9 2 7 4 5 1 4 9 5 6 1 6 2 2 8 3 4 9 5 9 2 9 4 8 1 9 8 1 3 3 9 4 8 4 4 4 4 8 2 7 6 9 6 6 5 9 4 5 8 9 7 2 4 4 5 7 4 2 4 6 5 9 6 1 9 8 1 8 5 3 7 7 1 7 3 2 4 8 3 7 3 4 5 1 2 4 4 3 3 3 1 8 8 4 5 9 2 8 8 1 1 4 9 3 8 4 1 8 2 1 5 7 9 6 9 4 3 2 3 7 8 3 2 9 8 8 1 3 4 7 1 5 3 2 6 7 4 4 2 6 7 5 4 6 9 5 2 3 8 7 4 7 4 3 9 3 6 1 2 9 9 1 2 2 9 9 5 9 3 8 7 2 1 2 5 9 7 5 2 8 3 9 4 4 6 1 2 5 4 3 3 6 7 2 9 3 7 3 3 3 1 4 5 9 6 4 2 1 6 7 3 1 2 7 6 4 6 5 2 5 1 4 5 3 9 8 3 4 2 3 5 4 6 5 3 5 1 3 8 1 1 4 9 6 8 6 4 9 2 1 9 1 1 5 1 5 6 4 2 6 5 1 3 9 9 4 8 3 4 1 4 1 1 3 1 3 4 1 6 3 2 2 7 6 4 2 7 6 1 4 8 3 2 8 6 6 5 1 1 5 9 5 2 8 1 6 3 7 7 2 1 3 9 5 1 6 1 1 9 7 6 2 1 1 4 4 4 7 8 5 5 7 2 5 4 9 4 8 9 4 8 8 4 9 2 8 8 7 6 7 5 4 7 4 4 2 6 9 6 1 9 2 1 8 6 3 2 9 6 1 4 7 2 3 7 6 8 3 3 3 4 2 1 3 3 9 6 2 9 1 8 4 4 1 9 9 6 5 3 1 8 3 2 5 1 4 7 6 9 7 9 2 2 7 7 8 7 7 4 2 8 9 8 2 6 5 2 7 9 4 6 3 8 1 7 6 3 8 1 5 7 8 8 2 5 6 5 3 5 3 3 3 9 4 6 4 6 1 2 4 2 7 2 4 1 4 7 2 9 1 9 7 4 4 7 2 5 6 8 6 9 7 5 8 9 4 8 1 9 9 8 8 6 1 6 1 5 7 3 9 9 6 9 7 2 3 3 7 9 7 4 6 3 1 3 1 9 9 3 3 8 7 7 8 8 5 1 2 8 1 4 7 8 4 4 3 8 2 3 9 8 9 1 9 7 9 5 1 3 3 3 9 9 8 5 9 2 1 6 6 3 6 2 3 9 4 9 5 8 8 3 2 5 4 5 7 4 8 4 1 3 6 8 9 5 2 8 6 2 6 8 3 3 5 3 4 5 8 3 1 2 6 4 9 9 3 5 4 9 2 8 6 3 7 7 7 5 4 8 9 3 4 2 9 1 1 3 5 5 5 4 5 3 5 8 6 2 7 6 9 6 4 5 8 2 3 5 9 3 9 1 8 6 4 1 7 5 5 5 1 2 1 2 6 3 4 8 2 1 1 6 6 7 5 9 3 3 2 5 5 3 5 2 5 5 2 5 4 8 9 1 6 6 8 6 5 4 7 5 7 4 5 7 2 2 1 6 5 6 2 7 5 6 1 3 6 2 5 9 2 1 1 1 7 8 3 7 7 3 7 4 9 7 8 8 6 2 5 7 9 9 4 1 1 3 2 5 8 1 1 4 8 2 3 1 9 7 8 2 7 2 6 2 3 6 6 5 4 8 1 7 9 8 1 8 7 6 6 9 5 4 2 8 3 9 1 7 4 6 9 3 8 2 9 1 1 2 8 4 4 7 9 8 8 4 5 6 9 3 8 1 2 5 4 6 7 6 3 1 4 9 4 7 9 2 3 8 7 5 9 7 4 8 3 9 7 2 1 1 9 4 6 7 1 8 3 5 6 2 3 3 5 9 9 3 5 6 4 6 9 8 3 4 2 9 3 8 4 7 1 8 9 9 7 7 9 6 3 9 8 1 7 1 6 5 5 4 7 6 5 3 5 5 3 6 5 8 4 6 8 5 3 3 2 1 8 1 2 1 6 3 6 6 7 4 3 2 2 5 6 9 8 1 6 1 6 5 5 4 3 9 4 1 9 9 4 1 4 7 5 8 2 4 1 3 2 3 3 3 8 8 5 8 7 7 3 6 9 7 3 2 9 5 8 7 6 5 4 5 6 6 5 5 6 2 6 8 3 3 2 9 7 7 9 2 2 1 1 7 4 8 7 1 9 9 2 5 2 7 2 5 8 7 8 8 9 6 6 5 2 2 3 5 7 4 3 5 7 4 4 1 1 9 4 6 7 9 4 7 5 9 7 1 8 2 3 6 8 7 9 5 2 6 1 3 3 1 1 4 7 5 8 8 3 7 1 9 5 5 8 3 4 4 3 5 7 3 1 1 3 2 9 9 4 1 8 8 4 7 1 8 2 2 5 3 9 3 1 5 3 2 5 4 6 6 1 5 4 2 9 1 3 2 6 3 1 9 2 5 2 9 4 9 5 7 6 6 3 8 5 3 3 3 9 6 4 7 6 6 1 1 7 7 8 6 6 2 1 9 6 8 9 3 5 1 3 2 4 4 4 1 3 7 1 1 9 7 5 9 3 1 5 9 8 6 6 4 3 8 4 8 4 1 3 9 3 9 9 6 2 1 3 9 3 1 5 8 1 9 5 3 1 4 7 6 4 7 3 4 4 8 9 7 4 7 3 2 4 7 1 5 4 5 6 7 8 9 8 9 5 3 7 3 1 3 4 3 6 2 5 9 8 4 9 3 1 5 4 6 8 4 9 5 6 1 1 4 8 8 8 5 3 7 6 3 9 6 4 9 2 2 1 2 6 9 5 3 3 3 4 5 9 8 3 8 8 1 3 9 2 1 9 1 3 1 6 8 9 3 2 9 3 2 4 2 3 8 2 5 2 3 6 1 4 9 5 8 7 3 3 4 9 9 5 6 2 7 6 1 8 3 8 7 2 6 4 5 7 4 4 9 7 7 1 4 9 2 5 1 1 1 4 6 6 6 2 7 5 7 3 6 2 1 5 3 8 2 2 7 2 9 7 5 7 6 7 6 4 2 3 5 6 4 4 5 4 7 1 6 3 7 2 9 3 3 7 3 1 9 6 2 2 3 1 3 4 6 4 5 3 7 6 8 6 4 6 3 3 3 2 7 8 7 5 1 5 8 6 7 3 2 5 9 4 1 9 8 9 5 4 6 8 4 4 6 8 8 2 8 8 4 6 2 8 5 2 8 3 2 4 2 1 7 1 2 9 8 1 8 2 3 5 7 1 3 2 4 3 4 5 3 1 7 5 7 4 7 1 1 2 7 1 1 4 3 3 3 3 1 5 8 2 4 2 2 8 8 1 2 6 1 5 6 5 7 7 4 7 8 2 1 9 8 3 7 3 3 8 5 6 3 4 2 5 7 5 8 3 5 4 4 1 6 1 3 4 9 9 6 7 2 4 9 4 1 9 4 6 4 2 9 8 1 5 3 7 7 1 5 2 2 5 9 6 8 8 6 9 1 2 1 7 7 1 8 5 5 6 8 6 5 7 3 7 5 1 6 2 1 4 5 6 1 3 7 7 9 4 2 1 3 9 6 2 6 1 1 4 1 1 8 6 2 5 7 7 6 5 3 5 9 1 9 6 2 2 8 3 2 6 6 6 1 1 4 5 4 6 5 5 5 4 9 2 7 9 2 6 1 7 6 6 8 9 3 9 8 2 8 7 1 8 7 4 2 2 8 3 7 7 9 2 6 1 9 5 6 5 4 6 4 8 4 6 4 7 4 3 1 7 2 3 9 2 4 1 8 1 2 7 1 6 6 4 7 1 3 8 3 6 9 5 3 6 1 9 5 3 7 2 8 1 3 5 6 9 3 2 1 5 8 5 1 7 3 1 1 6 7 5 8 2 8 8 1 7 5 1 3 6 4 9 9 6 5 5 4 8 9 8 1 2 7 9 2 4 1 7 8 8 7 7 4 8 6 5 5 5 2 4 6 2 2 3 3 2 4 5 8 4 1 4 6 2 1 4 3 6 8 3 5 3 9 8 9 1 9 1 2 5 3 3 1 4 2 5 8 4 8 2 9 1 1 9 9 9 6 7 4 1 7 7 1 9 8 9 4 8 4 5 3 2 5 2 3 3 1 5 4 9 9 1 2 5 3 8 7 3 5 9 4 1 6 3 9 7 3 2 5 6 5 8 6 7 3 4 5 1 8 7 5 8 5 3 5 3 5 8 1 9 7 6 8 3 7 9 2 8 3 5 6 2 1 3 5 1 1 1 4 9 1 1 4 1 7 3 9 4 1 7 2 4 1 3 6 5 6 5 1 6 9 7 4 7 7 6 2 1 2 3 2 4 9 5 7 7 8 1 7 1 8 7 9 6 2 1 5 3 2 7 9 8 6 3 9 6 4 9 9 1 7 3 6 2 9 1 2 6 8 5 1 3 7 7 2 3 8 8 3 8 2 8 6 3 3 2 9 1 9 7 3 5 5 3 3 4 2 1 1 1 2 1 7 8 8 8 5 9 6 1 4 7 4 5 2 3 9 5 6 5 5 7 5 9 9 3 4 6 9 8 6 2 1 2 8 9 6 4 6 6 2 6 1 5 3 2 4 1 1 9 1 8 3 7 2 7 3 5 6 6 6 4 9 4 5 6 3 4 1 1 4 5 2 5 4 7 1 1 3 5 5 4 9 6 2 2 7 5 3 3 9 8 4 2 8 5 3 9 5 9 5 2 2 8 5 1 7 8 6 8 2 5 1 9 1 7 3 5 2 5 3 1 5 1 6 2 7 6 2 1 5 4 7 5 6 7 5 4 8 6 3 1 6 5 9 6 7 7 9 6 8 7 9 4 9 6 2 2 2 1 2 2 6 2 1 2 7 6 2 3 3 1 6 2 4 6 3 4 5 9 3 5 5 7 3 5 9 6 4 8 4 8 6 1 2 2 3 8 7 5 3 8 1 1 2 5 1 6 5 2 6 6 6 7 8 6 1 6 9 9 8 4 3 1 6 3 9 2 7 1 6 6 2 6 3 1 1 6 6 2 7 4 7 7 9 3 3 6 8 9 5 6 6 3 5 8 3 4 6 3 7 3 9 3 9 8 1 3 1 1 2 2 2 1 2 8 7 8 3 2 1 6 5 4 4 2 8 1 7 6 2 8 5 6 8 7 5 1 3 1 7 5 2 4 9 2 9 3 4 7 8 7 8 5 5 6 8 5 9 6 6 1 1 5 8 9 9 2 4 4 2 8 1 8 2 5 7 7 5 8 6 6 7 1 9 1 2 5 2 6 1 4 2 4 3 1 9 6 7 4 4 7 2 8 1 1 8 4 8 7 3 6 6 2 1 9 6 3 3 9 1 4 1 9 3 8 7 5 9 6 3 5 5 8 4 3 8 4 5 9 1 9 2 4 9 6 1 2 2 6 3 4 3 6 9 8 7 9 2 9 7 8 6 2 7 8 6 8 3 2 6 7 5 7 6 7 3 5 2 5 3 4 4 5 3 4 9 2 2 3 1 1 8 4 2 1 5 9 6 3 4 7 2 4 6 4 5 5 1 4 9 7 2 3 3 9 2 3 7 8 5 2 9 4 4 9 1 1 4 3 4 6 5 4 4 2 1 8 7 8 3 4 7 9 6 9 6 6 6 8 7 2 8 5 6 4 5 8 5 7 4 7 4 3 4 2 6 2 7 9 4 2 2 6 2 1 6 4 2 6 3 5 7 7 8 9 6 1 9 3 9 5 1 3 4 5 4 5 6 6 6 1 2 9 4 9 1 7 9 2 3 3 1 9 4 8 7 5 3 8 5 7 8 1 6 4 2 1 7 4 3 8 6 2 2 6 6 5 8 1 7 4 7 7 3 8 7 2 1 8 1 8 4 6 1 1 9 7 9 2 2 4 4 5 5 8 7 5 4 6 9 7 3 1 5 1 4 9 3 6 5 7 8 2 3 5 5 7 6 3 8 7 1 6 2 5 8 8 3 5 5 6 8 1 2 8 4 8 5 7 8 8 1 3 3 4 5 5 9 9 4 6 9 3 3 1 4 3 7 9 2 6 1 8 9 6 3 7 3 6 6 2 7 5 3 1 3 3 9 4 5 9 2 6 7 5 8 2 1 1 1 7 4 6 8 6 7 6 7 5 9 4 6 7 5 7 5 8 8 6 4 4 5 4 4 8 6 9 8 5 5 7 5 2 2 1 2 9 7 6 6 8 2 8 2 3 2 3 3 1 9 4 6 5 4 3 2 9 9 8 5 7 6 1 2 2 2 2 3 6 5 8 5 5 5 6 7 5 5 1 9 2 6 9 5 4 1 6 8 5 6 5 8 2 6 3 6 1 6 9 2 7 7 9 9 8 1 7 4 2 2 3 8 8 6 8 6 2 1 9 9 4 3 2 7 4 6 2 8 8 5 5 9 7 6 3 9 4 7 2 2 5 3 4 6 5 1 4 9 5 8 8 2 9 8 4 3 8 6 5 6 2 9 4 4 3 9 1 7 4 9 1 5 8 1 1 7 1 7 6 3 6 3 3 7 1 7 3 3 6 8 2 8 3 8 7 5 1 7 7 5 7 6 8 2 2 3 4 2 6 7 4 7 5 7 8 4 8 9 8 5 3 9 5 9 6 2 9 5 2 2 6 4 3 2 7 9 7 9 4 6 4 7 4 8 6 8 5 3 8 8 3 5 9 7 9 4 9 4 7 8 2 5 4 5 3 5 5 2 6 7 8 8 4 6 5 3 2 8 5 3 7 4 6 1 7 5 6 2 3 8 9 3 4 8 5 4 2 8 1 6 2 7 4 4 3 3 2 4 8 1 4 1 4 7 6 1 5 2 4 6 5 1 6 2 6 6 5 9 9 9 1 2 7 1 1 7 2 7 7 4 3 2 1 9 4 5 3 3 3 2 7 4 8 5 2 4 4 5 1 4 5 6 4 7 9 6 2 9 9 3 1 9 4 5 5 8 6 1 2 3 2 9 4 3 1 1 4 8 1 4 6 1 4 2 7 8 1 9 3 1 4 8 6 6 4 9 4 6 6 3 8 3 9 4 9 7 6 9 7 2 7 7 9 4 9 2 5 6 5 1 7 5 4 5 5 5 5 3 7 9 5 2 5 5 8 8 7 4 1 8 8 9 5 4 9 7 8 1 4 6 4 3 7 1 6 3 5 3 7 4 4 9 8 6 3 1 3 1 6 1 7 9 3 2 7 6 3 8 4 4 3 4 6 9 3 2 6 2 3 2 7 4 9 5 8 5 3 8 7 5 8 1 4 2 3 1 7 5 3 1 6 2 2 3 4 8 4 4 3 8 7 7 2 4 4 8 3 8 2 7 7 8 1 9 3 5 3 5 4 9 3 3 9 6 2 9 6 7 3 1 6 8 8 4 2 8 4 4 9 5 3 8 8 1 9 8 2 8 4 6 3 6 7 6 4 5 4 2 8 3 1 2 6 6 7 9 8 1 6 8 4 8 5 1 5 7 9 7 1 6 3 9 7 7 4 5 6 4 1 2 4 3 4 3 6 4 2 4 5 6 6 4 9 7 7 5 9 2 9 4 6 1 1 9 9 4 3 2 4 1 3 5 2 4 8 5 1 8 7 7 3 8 3 2 6 7 8 9 1 4 6 5 4 9 3 5 9 5 7 6 7 8 3 6 2 9 1 1 8 2 7 5 6 9 1 1 7 4 6 8 6 4 9 9 8 3 3 4 1 4 6 9 6 3 9 4 1 8 4 5 7 7 2 3 4 9 9 8 9 8 5 9 3 4 7 4 7 3 7 7 2 5 7 9 5 4 2 1 4 2 9 3 1 1 6 7 9 3 9 6 9 8 9 3 3 8 3 3 5 8 8 6 9 6 9 5 4 5 7 8 6 2 3 6 4 6 8 6 8 6 5 4 1 4 6 2 7 9 1 5 3 3 7 3 9 9 9 8 4 2 1 8 3 3 7 7 3 2 6 7 1 6 6 1 5 4 6 9 5 7 1 5 3 6 9 1 5 6 4 2 4 4 5 1 8 9 6 7 7 3 9 4 8 5 8 5 7 4 2 2 3 1 7 6 3 2 9 1 9 8 6 8 1 8 1 7 6 7 5 3 7 8 6 2 2 3 6 1 2 1 1 2 7 4 3 3 1 7 8 5 6 4 5 6 3 4 2 7 6 4 3 9 2 5 5 6 7 5 7 1 2 2 7 2 4 3 8 8 6 4 7 1 1 8 6 4 9 8 5 4 1 9 6 6 1 5 8 2 2 4 1 8 4 1 2 2 8 1 7 3 9 9 9 9 7 1 9 6 8 1 3 6 8 1 1 2 7 1 8 1 6 3 3 5 8 9 3 7 6 5 3 1 6 9 3 8 4 5 6 5 1 6 2 5 3 6 9 7 2 5 7 1 6 4 4 5 5 3 8 7 2 4 1 9 5 9 8 8 1 2 3 5 9 4 8 9 3 7 4 7 9 5 9 8 3 1 8 9 8 4 2 8 4 4 1 1 4 6 1 1 5 9 3 5 7 7 8 5 3 4 2 6 6 3 6 5 6 1 9 8 9 8 8 3 7 2 5 2 1 4 9 6 5 9 4 8 7 3 9 9 8 7 6 9 4 9 6 3 6 5 2 5 9 7 9 1 1 1 5 4 4 5 2 3 6 7 5 5 9 4 8 3 7 9 8 1 8 8 7 3 4 1 9 7 8 5 4 6 9 6 7 1 9 4 6\n",
    "output": "3846\n",
    "name": "5,000 random planks, 1 to 9 tall"
   },
   {
    "input": "2000\n663 361 1556 578 1062 1306 771 1587 471 46 1369 1088 1556 1360 872 1522 1394 1136 1993 1478 720 800 1998 1251 1882 302 1156 161 695 1759 1367 628 1302 1260 1820 184 304 1336 1469 185 256 1720 87 179 784 1034 836 1770 407 660 890 42 1399 1252 589 32 1477 401 1712 1705 1468 1612 24 16 1828 1046 1834 1125 557 1750 964 1919 1964 522 1992 1697 1741 1973 154 275 528 648 819 1882 135 696 954 1798 1796 152 133 1590 1364 882 652 1935 934 1224 1490 1257 1978 1084 587 63 160 1509 753 1037 873 509 446 647 497 653 555 1458 755 757 1593 18 124 919 552 1252 1770 888 1302 58 1354 1382 159 1096 1416 1480 561 663 1245 1858 1148 968 1513 1877 1219 375 1626 1335 493 135 722 1902 363 859 20 355 786 1467 333 1994 48 1556 748 1958 1445 205 1926 1408 432 1897 815 1322 318 1914 762 1892 1366 1799 586 809 513 1721 107 1059 428 735 1826 1403 54 1328 343 860 1774 320 832 1965 1611 1211 1549 173 1782 1148 188 1354 1898 12 1235 69 1516 526 510 1188 538 240 1152 1869 1168 1340 602 253 550 841 1850 1640 908 1576 1031 1182 1380 829 912 890 1252 1528 1046 1604 211 94 263 532 3 212 942 1177 473 279 684 1984 1467 728 574 583 1119 1507 753 1915 628 218 2 1540 1335 1147 111 492 38 1712 789 900 500 973 1166 235 1755 683 1006 506 920 80 435 1040 310 623 1078 1740 613 1055 144 1187 917 1168 629 288 513 737 1244 702 1894 1227 1017 1734 1371 1374 1243 835 349 836 294 611 497 568 1711 1562 497 18 1848 320 264 119 1045 708 1185 767 1867 353 1470 1974 157 1130 451 1480 1054 699 552 1411 463 1146 481 1402 785 969 537 337 1 309 1584 1795 1938 1912 1811 177 891 186 962 437 734 1033 1227 598 577 457 821 1782 547 1621 593 1398 1869 1499 1990 302 1034 1258 1990 937 971 1294 1529 865 1917 423 1992 296 1368 1104 1707 1752 1222 884 724 88 444 146 443 1732 982 1018 484 771 1533 1823 1595 1177 649 1109 548 687 476 1763 1779 1420 1782 1448 1617 1442 1927 1839 1684 71 1032 1765 644 111 433 1453 1123 1522 673 1778 1848 1712 980 231 1585 1235 1146 948 216 1055 1703 1659 1065 1535 1808 490 1519 930 221 722 1166 1522 1914 1854 226 1425 888 929 143 761 1916 94 1951 1509 1654 861 1020 735 1438 306 1638 1385 789 1323 998 1544 1351 361 468 1684 1065 721 203 468 1992 317 1509 366 1754 1855 1430 1578 117 524 1943 393 1262 703 143 1033 1384 662 628 720 1945 284 1627 676 966 931 908 100 1928 59 80 1692 1118 1685 747 558 52 1343 459 1460 1300 1201 1990 1065 422 1129 1202 569 1344 1944 1877 1190 1605 502 1177 952 758 821 1611 1909 703 1611 763 1860 55 177 1442 290 830 54 1906 534 1824 721 1688 1486 753 1954 1417 1428 127 1918 907 1590 558 40 868 1975 198 1957 369 919 1104 1067 996 765 1859 404 1007 1810 128 1628 889 1143 198 1144 1474 769 1748 884 1210 1160 1087 506 1978 1233 777 467 146 601 1866 425 1 1615 1763 1514 1082 1741 467 629 951 118 1479 1791 1716 1570 493 1509 545 996 68 59 1187 523 348 1215 566 1474 1170 475 22 430 880 1570 699 1065 471 1453 1642 1076 2000 591 994 1006 1075 1292 1261 768 856 770 957 332 94 1363 1011 1616 121 1022 383 1353 1196 1939 1944 405 215 1916 100 1568 1303 1164 243 1126 1809 1053 895 967 751 641 1458 1593 1920 1672 603 1511 970 1403 714 140 1455 1426 377 1877 1844 687 1575 597 832 367 1136 522 1719 95 1626 1170 1120 1594 419 427 1014 708 1912 1039 1136 122 1746 1605 831 1731 117 669 610 1779 424 335 640 1235 1312 417 1697 779 598 1141 155 1399 1037 213 219 21 1249 1902 31 349 1178 721 51 1148 1465 1612 219 590 978 738 1572 1497 1031 822 1584 719 1118 107 730 1389 22 1635 532 229 978 695 518 117 1712 575 325 1956 1060 443 98 496 835 926 1881 1181 1099 1411 673 1177 288 304 939 1701 397 514 1302 157 885 1591 820 1683 1937 1978 697 1928 1839 1872 1355 1100 1902 397 1700 1437 1940 1813 165 1276 606 1229 265 1342 968 630 1606 1009 1949 1449 408 903 1123 1415 1367 766 898 1182 862 606 781 1911 170 1483 15 228 812 1370 418 254 1696 1656 534 1210 1403 697 1759 1990 504 1806 935 55 1669 1040 1702 288 1573 1652 694 750 927 231 493 1091 1132 222 1106 677 282 1880 1412 689 113 52 394 1253 961 343 524 582 319 441 827 476 1451 547 324 804 1497 1931 1287 177 372 1714 1595 555 891 41 175 1931 522 605 1956 882 1079 1339 196 1936 706 370 1117 1907 1553 1756 1590 566 1030 467 509 1209 1305 1361 74 975 1363 335 1341 769 89 1917 15 1365 1678 1885 1104 1335 1045 765 69 1191 1024 1353 425 1148 908 511 802 1124 505 1664 1045 1478 805 55 170 529 1986 1087 1887 1704 1540 980 302 54 130 735 885 256 1707 31 521 1724 987 1575 400 439 1904 741 257 491 1998 876 1861 1497 516 949 549 1147 1756 1822 1782 834 1592 1049 1572 10 1115 1532 670 980 1938 141 1762 1096 1532 1392 311 1294 1548 1008 1124 1155 873 1885 380 1115 1052 29 807 1218 1350 880 237 1110 1321 400 1754 1502 526 732 451 1841 973 253 232 1188 1988 629 1146 557 1827 1319 266 1908 200 1717 1986 568 1190 1067 93 869 1183 1162 846 491 650 231 783 1164 1567 1967 244 1965 364 1674 592 53 940 1531 183 350 1973 1657 445 1572 1538 1074 934 1540 1102 653 1857 1990 1668 32 1348 1002 1961 179 1000 1207 1403 1734 407 898 917 1731 418 1796 767 455 904 749 1294 350 1256 507 1197 241 1692 1087 352 207 1925 1369 1679 1955 794 1173 803 1962 1633 990 908 731 1823 1020 650 1409 971 89 1296 223 688 48 497 109 1561 1054 335 932 389 38 1581 1704 1100 1021 1185 74 1850 1156 1529 211 811 1295 1926 1300 418 1458 518 445 655 1877 1030 1425 1613 1272 1226 1657 853 1205 1614 337 372 372 1228 1654 1620 693 939 720 437 28 1334 926 1501 1388 250 641 1307 191 323 1090 921 1653 1002 1774 1031 245 355 657 643 1670 1940 1497 1116 1065 1122 861 855 1430 1297 1026 1273 1810 325 95 475 1384 1951 1320 1131 1338 678 1139 318 1826 1696 1905 1924 558 1361 1773 1150 1356 199 1050 1555 1049 1560 924 547 1723 1595 1668 1621 837 710 804 1341 312 1197 158 59 743 285 1498 1396 897 1893 389 1823 334 1317 1400 245 224 1637 557 442 1864 1850 609 176 1832 9 960 1928 1481 1915 1391 1146 1764 1516 1379 739 105 1453 1172 865 1651 1619 1162 218 180 89 1778 536 1126 1591 681 319 144 1077 808 59 1745 430 1011 684 450 745 1626 1478 1685 1661 1066 494 4 325 140 1765 1368 737 671 1987 1592 466 677 1126 355 620 1365 771 1914 56 1423 1838 1251 958 807 367 1539 318 1372 1506 333 1013 1642 1235 517 86 1779 1128 160 1082 87 299 633 133 441 824 44 1449 1108 1468 390 117 1740 579 1243 291 757 530 1016 78 82 323 1615 1281 66 1708 1909 1175 1424 1290 1022 1852 1784 901 1319 1052 305 372 1349 1734 1462 485 861 260 212 1792 430 227 1018 1698 1905 1513 272 1508 1108 822 1977 225 1170 386 1876 35 175 536 587 1964 364 1862 1841 1977 673 1560 1463 765 1582 336 508 1886 1119 266 1698 198 1955 49 1968 634 659 184 1176 751 57 1896 963 1951 992 1971 1232 217 1313 953 1954 1009 1899 946 183 1780 495 112 1506 64 921 1939 1984 884 1358 505 1488 1062 1911 580 1774 334 1714 147 1684 1470 656 1607 428 1761 1617 193 562 457 237 1831 983 522 1557 131 678 1586 1265 160 1569 1247 855 960 1730 884 1183 317 892 416 1630 1660 1444 861 406 74 1286 856 1882 854 213 590 818 1975 162 196 103 532 1650 1490 1576 320 1580 784 1680 920 1936 107 653 187 739 468 1647 398 1084 683 330 1930 520 356 1490 212 1143 391 1865 1231 83 1699 643 1500 826 1434 34 1128 833 7 580 204 1179 588 862 1733 1670 1733 1986 256 946 1719 605 101 1536 1966 1630 162 1372 462 520 1480 1924 574 1006 107 1495 1059 224 1688 1636 332 1722 1024 1123 1988 1511 1651 1322 1415 1080 1687 1346 1367 76 1912 731 306 1215 1505 146 891 1047 1723 837 1737 655 1824 1908 34 390 1711 484 1656 1329 1293 1651 112 1935 266 506 77 1736 220 1338 1730 1261 1496 682 1828 367 362 1714 1472 1626 667 255 1338 555 96 751 1559 562 1944 1679 966 930 1260 721 333 1325 282 1180 554 481 683 86 745 1432 633 180 1518 705 1481 1102 1375 354 1555 1179 495 204 1047 1590 1068 289 281 1790 501 1952 747 1171 1891 1683 454 1927 324 1533 1633 234 483 1899 199 52 841 596 1224 1881 1434 1759 370 1840 1400 1944 62 193 1630 185 839 32 29 1758 214 620 117 92 1122 1553 373 592 1747 1221 199 367 1080 344 1323 48 594 1137 362 123 592 1858 1892 1014 188 465 826 77 328 957 69 1362 1401 1818 1424 1517 1933 1624 1256 486 1266 417 1188 1369 1282 819 1217 133 715 1297 1353 1135 1116 1683 976 578 594 1594 233 101 669 1632 1112 1075 74 423 394 1571 1249 454 497 1763 775 114 754 567 1850 105 1081 357 911 237 1162 844 1339 676 1232 808 51 531 243 1920 1470 1298 1999 1481 309 473 1299 1803 1117 1690 763 1714 1367 615 1586 1791 1135 130 1448 1058 360 1455 1962 1637 1026 436 491 1183 13 963 631 505 1491 953 385 1408 1257 830 956 1111 747 1010 1650 1285 51 1857 1520 1461 562 409 1733 1958 149 1791 1452 786 383 216 182 976 1027 1254 1684 94 1272 485 1583 1991 1936 430 458 801 82 1076 1503 1502 1493 1435 318 1769 1293 1925 1336 106 1787 1800 212 590 642 122 1945 1756 91 730 1943 1080 1589 166 1120 775 1596 609 531 353 113 510 509 1123 833 1169 927 1216 51 96 677 244 888 560 1167 922 1171 1202 881 694 11 460 934 245 1025 1522 576 1736 1930 58 1496 547 1317 1958 1703 1802 44 1643 169 923 473 1077 1441 1122 687 1428 1334 1727 1485 521 1775 740 320 1643 1001 1619 1180 1344 1177 1758 1316 756 1789 66 1804 1844 1377 395 1662 1785 1858 1844\n",
    "output": "1999\n",
    "name": "2,000 random planks, 1 to 2,000 tall"
   },
   {
    "input": "3000\n1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 7 7 7 8 8 8 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 10 10 10 10 10 10 10 10 10 10 10 10 10 10 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 6 6 6 6 6 6 6 6 6 6 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 3 3 3 3 3 3 3 3 3 3 3 3 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 7 7 7 7 7 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 3 3 3 3 3 3 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 6 6 6 6 6 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1 1 1 1 1 1 1 1 1 1 1 1 1 2 2 2 2 2 2 2 2 2 2 2 2 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 5 5 5 5 5 5 5 5 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 9 9 9 9 9 9 9 9 9 9 9 9 9 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 9 9 9 9 7 7 7 7 7 7 7 7 7 7 7 7 7 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 10 10 10 10 10 10 10 10 10 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 3 3 3 3 3 3 3 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 3 3 3 3 3 3 3 3 3 4 4 4 4 5 5 5 5 5 5 5 5 5 5 9 9 9 9 9 9 9 9 9 9 9 9 10 10 10 10 10 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 12 12 12 12 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 4 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 1 1 1 1 1 1 1 1 1 1 1 1 1 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 8 8 8 8 8 8 8 9 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 1 5 5 5 5 5 5 5 5 5 5 5 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 5 5 5 5 5 5 5 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 10 10 10 10 10 10 2 2 2 2 2 2 2 2 2 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 12 12 12 12 12 12 12 12 12 12 12 12 12 12 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 6 6 6 6 6 6 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 3 3 3 3 3 3 3 3 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 10 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 1000000000 1000000000 1000000000 1000000000 1000000000 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 4 4 4 4 4 4 4 11 11 11 11 11 11 11 11 11 11 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 5 5 5 5 5 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 5 5 5 5 5 5 5 5 5 5 5 5 6 6 6 6 6 6 6 6 6 6 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 7 7 7 7 7 7 7 6 6 6 6 6 6 6 11 2 2 2 2 2 2 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 2 2 5 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 4 4 4 4 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 3 3 3 3 3 3 3 3 3 4 4 4 4 4 4 4 4 4 4 4 11 11 11 11 11 11 11 11 11 11 11 1 1 1 1 1 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 12 12 12 12 12 12 12 12 12 12 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 7 7 7 7 7 7 7 7 7 7 7 7 7 7 10 10 10 7 7 7 7 7 7 7 7 7 7 7 7 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 8 8 8 8 8 8 8 8 8 8 8 8 8 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 1 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 9 9 9 9 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 10 10 10 10 10 10 10 10 10 10 10 10 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 8 8 8 8 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 5 8 8 8 8 8 8 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 7 7 7 7 7 7 7 7 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 11 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 8 8 8 8 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 12 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1 1 1 1 1 1 1 1 1 1 1 1 1 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 3 3 3 3 3 3 3 5 5 5 5 5 5 5 5 5 5 5 5 6 6 6 6 6 6 6 6 6 6 6 6 9 9 9 9 9 9 9 9 9 9 9 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 4 4 4 4 4 4 4 4 4 4 4 4 4 8 8 8 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 3 3 3 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 1000000000 7 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6 4 4 4 4 4 4 4 4 4\n",
    "output": "701\n",
    "name": "3,000 planks of blocks and billion-tall towers"
   },
   {
    "input": "5000\n1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76 77 78 79 80 81 82 83 84 85 86 87 88 89 90 91 92 93 94 95 96 97 98 99 100 101 102 103 104 105 106 107 108 109 110 111 112 113 114 115 116 117 118 119 120 121 122 123 124 125 126 127 128 129 130 131 132 133 134 135 136 137 138 139 140 141 142 143 144 145 146 147 148 149 150 151 152 153 154 155 156 157 158 159 160 161 162 163 164 165 166 167 168 169 170 171 172 173 174 175 176 177 178 179 180 181 182 183 184 185 186 187 188 189 190 191 192 193 194 195 196 197 198 199 200 201 202 203 204 205 206 207 208 209 210 211 212 213 214 215 216 217 218 219 220 221 222 223 224 225 226 227 228 229 230 231 232 233 234 235 236 237 238 239 240 241 242 243 244 245 246 247 248 249 250 251 252 253 254 255 256 257 258 259 260 261 262 263 264 265 266 267 268 269 270 271 272 273 274 275 276 277 278 279 280 281 282 283 284 285 286 287 288 289 290 291 292 293 294 295 296 297 298 299 300 301 302 303 304 305 306 307 308 309 310 311 312 313 314 315 316 317 318 319 320 321 322 323 324 325 326 327 328 329 330 331 332 333 334 335 336 337 338 339 340 341 342 343 344 345 346 347 348 349 350 351 352 353 354 355 356 357 358 359 360 361 362 363 364 365 366 367 368 369 370 371 372 373 374 375 376 377 378 379 380 381 382 383 384 385 386 387 388 389 390 391 392 393 394 395 396 397 398 399 400 401 402 403 404 405 406 407 408 409 410 411 412 413 414 415 416 417 418 419 420 421 422 423 424 425 426 427 428 429 430 431 432 433 434 435 436 437 438 439 440 441 442 443 444 445 446 447 448 449 450 451 452 453 454 455 456 457 458 459 460 461 462 463 464 465 466 467 468 469 470 471 472 473 474 475 476 477 478 479 480 481 482 483 484 485 486 487 488 489 490 491 492 493 494 495 496 497 498 499 500 501 502 503 504 505 506 507 508 509 510 511 512 513 514 515 516 517 518 519 520 521 522 523 524 525 526 527 528 529 530 531 532 533 534 535 536 537 538 539 540 541 542 543 544 545 546 547 548 549 550 551 552 553 554 555 556 557 558 559 560 561 562 563 564 565 566 567 568 569 570 571 572 573 574 575 576 577 578 579 580 581 582 583 584 585 586 587 588 589 590 591 592 593 594 595 596 597 598 599 600 601 602 603 604 605 606 607 608 609 610 611 612 613 614 615 616 617 618 619 620 621 622 623 624 625 626 627 628 629 630 631 632 633 634 635 636 637 638 639 640 641 642 643 644 645 646 647 648 649 650 651 652 653 654 655 656 657 658 659 660 661 662 663 664 665 666 667 668 669 670 671 672 673 674 675 676 677 678 679 680 681 682 683 684 685 686 687 688 689 690 691 692 693 694 695 696 697 698 699 700 701 702 703 704 705 706 707 708 709 710 711 712 713 714 715 716 717 718 719 720 721 722 723 724 725 726 727 728 729 730 731 732 733 734 735 736 737 738 739 740 741 742 743 744 745 746 747 748 749 750 751 752 753 754 755 756 757 758 759 760 761 762 763 764 765 766 767 768 769 770 771 772 773 774 775 776 777 778 779 780 781 782 783 784 785 786 787 788 789 790 791 792 793 794 795 796 797 798 799 800 801 802 803 804 805 806 807 808 809 810 811 812 813 814 815 816 817 818 819 820 821 822 823 824 825 826 827 828 829 830 831 832 833 834 835 836 837 838 839 840 841 842 843 844 845 846 847 848 849 850 851 852 853 854 855 856 857 858 859 860 861 862 863 864 865 866 867 868 869 870 871 872 873 874 875 876 877 878 879 880 881 882 883 884 885 886 887 888 889 890 891 892 893 894 895 896 897 898 899 900 901 902 903 904 905 906 907 908 909 910 911 912 913 914 915 916 917 918 919 920 921 922 923 924 925 926 927 928 929 930 931 932 933 934 935 936 937 938 939 940 941 942 943 944 945 946 947 948 949 950 951 952 953 954 955 956 957 958 959 960 961 962 963 964 965 966 967 968 969 970 971 972 973 974 975 976 977 978 979 980 981 982 983 984 985 986 987 988 989 990 991 992 993 994 995 996 997 998 999 1000 1001 1002 1003 1004 1005 1006 1007 1008 1009 1010 1011 1012 1013 1014 1015 1016 1017 1018 1019 1020 1021 1022 1023 1024 1025 1026 1027 1028 1029 1030 1031 1032 1033 1034 1035 1036 1037 1038 1039 1040 1041 1042 1043 1044 1045 1046 1047 1048 1049 1050 1051 1052 1053 1054 1055 1056 1057 1058 1059 1060 1061 1062 1063 1064 1065 1066 1067 1068 1069 1070 1071 1072 1073 1074 1075 1076 1077 1078 1079 1080 1081 1082 1083 1084 1085 1086 1087 1088 1089 1090 1091 1092 1093 1094 1095 1096 1097 1098 1099 1100 1101 1102 1103 1104 1105 1106 1107 1108 1109 1110 1111 1112 1113 1114 1115 1116 1117 1118 1119 1120 1121 1122 1123 1124 1125 1126 1127 1128 1129 1130 1131 1132 1133 1134 1135 1136 1137 1138 1139 1140 1141 1142 1143 1144 1145 1146 1147 1148 1149 1150 1151 1152 1153 1154 1155 1156 1157 1158 1159 1160 1161 1162 1163 1164 1165 1166 1167 1168 1169 1170 1171 1172 1173 1174 1175 1176 1177 1178 1179 1180 1181 1182 1183 1184 1185 1186 1187 1188 1189 1190 1191 1192 1193 1194 1195 1196 1197 1198 1199 1200 1201 1202 1203 1204 1205 1206 1207 1208 1209 1210 1211 1212 1213 1214 1215 1216 1217 1218 1219 1220 1221 1222 1223 1224 1225 1226 1227 1228 1229 1230 1231 1232 1233 1234 1235 1236 1237 1238 1239 1240 1241 1242 1243 1244 1245 1246 1247 1248 1249 1250 1251 1252 1253 1254 1255 1256 1257 1258 1259 1260 1261 1262 1263 1264 1265 1266 1267 1268 1269 1270 1271 1272 1273 1274 1275 1276 1277 1278 1279 1280 1281 1282 1283 1284 1285 1286 1287 1288 1289 1290 1291 1292 1293 1294 1295 1296 1297 1298 1299 1300 1301 1302 1303 1304 1305 1306 1307 1308 1309 1310 1311 1312 1313 1314 1315 1316 1317 1318 1319 1320 1321 1322 1323 1324 1325 1326 1327 1328 1329 1330 1331 1332 1333 1334 1335 1336 1337 1338 1339 1340 1341 1342 1343 1344 1345 1346 1347 1348 1349 1350 1351 1352 1353 1354 1355 1356 1357 1358 1359 1360 1361 1362 1363 1364 1365 1366 1367 1368 1369 1370 1371 1372 1373 1374 1375 1376 1377 1378 1379 1380 1381 1382 1383 1384 1385 1386 1387 1388 1389 1390 1391 1392 1393 1394 1395 1396 1397 1398 1399 1400 1401 1402 1403 1404 1405 1406 1407 1408 1409 1410 1411 1412 1413 1414 1415 1416 1417 1418 1419 1420 1421 1422 1423 1424 1425 1426 1427 1428 1429 1430 1431 1432 1433 1434 1435 1436 1437 1438 1439 1440 1441 1442 1443 1444 1445 1446 1447 1448 1449 1450 1451 1452 1453 1454 1455 1456 1457 1458 1459 1460 1461 1462 1463 1464 1465 1466 1467 1468 1469 1470 1471 1472 1473 1474 1475 1476 1477 1478 1479 1480 1481 1482 1483 1484 1485 1486 1487 1488 1489 1490 1491 1492 1493 1494 1495 1496 1497 1498 1499 1500 1501 1502 1503 1504 1505 1506 1507 1508 1509 1510 1511 1512 1513 1514 1515 1516 1517 1518 1519 1520 1521 1522 1523 1524 1525 1526 1527 1528 1529 1530 1531 1532 1533 1534 1535 1536 1537 1538 1539 1540 1541 1542 1543 1544 1545 1546 1547 1548 1549 1550 1551 1552 1553 1554 1555 1556 1557 1558 1559 1560 1561 1562 1563 1564 1565 1566 1567 1568 1569 1570 1571 1572 1573 1574 1575 1576 1577 1578 1579 1580 1581 1582 1583 1584 1585 1586 1587 1588 1589 1590 1591 1592 1593 1594 1595 1596 1597 1598 1599 1600 1601 1602 1603 1604 1605 1606 1607 1608 1609 1610 1611 1612 1613 1614 1615 1616 1617 1618 1619 1620 1621 1622 1623 1624 1625 1626 1627 1628 1629 1630 1631 1632 1633 1634 1635 1636 1637 1638 1639 1640 1641 1642 1643 1644 1645 1646 1647 1648 1649 1650 1651 1652 1653 1654 1655 1656 1657 1658 1659 1660 1661 1662 1663 1664 1665 1666 1667 1668 1669 1670 1671 1672 1673 1674 1675 1676 1677 1678 1679 1680 1681 1682 1683 1684 1685 1686 1687 1688 1689 1690 1691 1692 1693 1694 1695 1696 1697 1698 1699 1700 1701 1702 1703 1704 1705 1706 1707 1708 1709 1710 1711 1712 1713 1714 1715 1716 1717 1718 1719 1720 1721 1722 1723 1724 1725 1726 1727 1728 1729 1730 1731 1732 1733 1734 1735 1736 1737 1738 1739 1740 1741 1742 1743 1744 1745 1746 1747 1748 1749 1750 1751 1752 1753 1754 1755 1756 1757 1758 1759 1760 1761 1762 1763 1764 1765 1766 1767 1768 1769 1770 1771 1772 1773 1774 1775 1776 1777 1778 1779 1780 1781 1782 1783 1784 1785 1786 1787 1788 1789 1790 1791 1792 1793 1794 1795 1796 1797 1798 1799 1800 1801 1802 1803 1804 1805 1806 1807 1808 1809 1810 1811 1812 1813 1814 1815 1816 1817 1818 1819 1820 1821 1822 1823 1824 1825 1826 1827 1828 1829 1830 1831 1832 1833 1834 1835 1836 1837 1838 1839 1840 1841 1842 1843 1844 1845 1846 1847 1848 1849 1850 1851 1852 1853 1854 1855 1856 1857 1858 1859 1860 1861 1862 1863 1864 1865 1866 1867 1868 1869 1870 1871 1872 1873 1874 1875 1876 1877 1878 1879 1880 1881 1882 1883 1884 1885 1886 1887 1888 1889 1890 1891 1892 1893 1894 1895 1896 1897 1898 1899 1900 1901 1902 1903 1904 1905 1906 1907 1908 1909 1910 1911 1912 1913 1914 1915 1916 1917 1918 1919 1920 1921 1922 1923 1924 1925 1926 1927 1928 1929 1930 1931 1932 1933 1934 1935 1936 1937 1938 1939 1940 1941 1942 1943 1944 1945 1946 1947 1948 1949 1950 1951 1952 1953 1954 1955 1956 1957 1958 1959 1960 1961 1962 1963 1964 1965 1966 1967 1968 1969 1970 1971 1972 1973 1974 1975 1976 1977 1978 1979 1980 1981 1982 1983 1984 1985 1986 1987 1988 1989 1990 1991 1992 1993 1994 1995 1996 1997 1998 1999 2000 2001 2002 2003 2004 2005 2006 2007 2008 2009 2010 2011 2012 2013 2014 2015 2016 2017 2018 2019 2020 2021 2022 2023 2024 2025 2026 2027 2028 2029 2030 2031 2032 2033 2034 2035 2036 2037 2038 2039 2040 2041 2042 2043 2044 2045 2046 2047 2048 2049 2050 2051 2052 2053 2054 2055 2056 2057 2058 2059 2060 2061 2062 2063 2064 2065 2066 2067 2068 2069 2070 2071 2072 2073 2074 2075 2076 2077 2078 2079 2080 2081 2082 2083 2084 2085 2086 2087 2088 2089 2090 2091 2092 2093 2094 2095 2096 2097 2098 2099 2100 2101 2102 2103 2104 2105 2106 2107 2108 2109 2110 2111 2112 2113 2114 2115 2116 2117 2118 2119 2120 2121 2122 2123 2124 2125 2126 2127 2128 2129 2130 2131 2132 2133 2134 2135 2136 2137 2138 2139 2140 2141 2142 2143 2144 2145 2146 2147 2148 2149 2150 2151 2152 2153 2154 2155 2156 2157 2158 2159 2160 2161 2162 2163 2164 2165 2166 2167 2168 2169 2170 2171 2172 2173 2174 2175 2176 2177 2178 2179 2180 2181 2182 2183 2184 2185 2186 2187 2188 2189 2190 2191 2192 2193 2194 2195 2196 2197 2198 2199 2200 2201 2202 2203 2204 2205 2206 2207 2208 2209 2210 2211 2212 2213 2214 2215 2216 2217 2218 2219 2220 2221 2222 2223 2224 2225 2226 2227 2228 2229 2230 2231 2232 2233 2234 2235 2236 2237 2238 2239 2240 2241 2242 2243 2244 2245 2246 2247 2248 2249 2250 2251 2252 2253 2254 2255 2256 2257 2258 2259 2260 2261 2262 2263 2264 2265 2266 2267 2268 2269 2270 2271 2272 2273 2274 2275 2276 2277 2278 2279 2280 2281 2282 2283 2284 2285 2286 2287 2288 2289 2290 2291 2292 2293 2294 2295 2296 2297 2298 2299 2300 2301 2302 2303 2304 2305 2306 2307 2308 2309 2310 2311 2312 2313 2314 2315 2316 2317 2318 2319 2320 2321 2322 2323 2324 2325 2326 2327 2328 2329 2330 2331 2332 2333 2334 2335 2336 2337 2338 2339 2340 2341 2342 2343 2344 2345 2346 2347 2348 2349 2350 2351 2352 2353 2354 2355 2356 2357 2358 2359 2360 2361 2362 2363 2364 2365 2366 2367 2368 2369 2370 2371 2372 2373 2374 2375 2376 2377 2378 2379 2380 2381 2382 2383 2384 2385 2386 2387 2388 2389 2390 2391 2392 2393 2394 2395 2396 2397 2398 2399 2400 2401 2402 2403 2404 2405 2406 2407 2408 2409 2410 2411 2412 2413 2414 2415 2416 2417 2418 2419 2420 2421 2422 2423 2424 2425 2426 2427 2428 2429 2430 2431 2432 2433 2434 2435 2436 2437 2438 2439 2440 2441 2442 2443 2444 2445 2446 2447 2448 2449 2450 2451 2452 2453 2454 2455 2456 2457 2458 2459 2460 2461 2462 2463 2464 2465 2466 2467 2468 2469 2470 2471 2472 2473 2474 2475 2476 2477 2478 2479 2480 2481 2482 2483 2484 2485 2486 2487 2488 2489 2490 2491 2492 2493 2494 2495 2496 2497 2498 2499 2500 2501 2502 2503 2504 2505 2506 2507 2508 2509 2510 2511 2512 2513 2514 2515 2516 2517 2518 2519 2520 2521 2522 2523 2524 2525 2526 2527 2528 2529 2530 2531 2532 2533 2534 2535 2536 2537 2538 2539 2540 2541 2542 2543 2544 2545 2546 2547 2548 2549 2550 2551 2552 2553 2554 2555 2556 2557 2558 2559 2560 2561 2562 2563 2564 2565 2566 2567 2568 2569 2570 2571 2572 2573 2574 2575 2576 2577 2578 2579 2580 2581 2582 2583 2584 2585 2586 2587 2588 2589 2590 2591 2592 2593 2594 2595 2596 2597 2598 2599 2600 2601 2602 2603 2604 2605 2606 2607 2608 2609 2610 2611 2612 2613 2614 2615 2616 2617 2618 2619 2620 2621 2622 2623 2624 2625 2626 2627 2628 2629 2630 2631 2632 2633 2634 2635 2636 2637 2638 2639 2640 2641 2642 2643 2644 2645 2646 2647 2648 2649 2650 2651 2652 2653 2654 2655 2656 2657 2658 2659 2660 2661 2662 2663 2664 2665 2666 2667 2668 2669 2670 2671 2672 2673 2674 2675 2676 2677 2678 2679 2680 2681 2682 2683 2684 2685 2686 2687 2688 2689 2690 2691 2692 2693 2694 2695 2696 2697 2698 2699 2700 2701 2702 2703 2704 2705 2706 2707 2708 2709 2710 2711 2712 2713 2714 2715 2716 2717 2718 2719 2720 2721 2722 2723 2724 2725 2726 2727 2728 2729 2730 2731 2732 2733 2734 2735 2736 2737 2738 2739 2740 2741 2742 2743 2744 2745 2746 2747 2748 2749 2750 2751 2752 2753 2754 2755 2756 2757 2758 2759 2760 2761 2762 2763 2764 2765 2766 2767 2768 2769 2770 2771 2772 2773 2774 2775 2776 2777 2778 2779 2780 2781 2782 2783 2784 2785 2786 2787 2788 2789 2790 2791 2792 2793 2794 2795 2796 2797 2798 2799 2800 2801 2802 2803 2804 2805 2806 2807 2808 2809 2810 2811 2812 2813 2814 2815 2816 2817 2818 2819 2820 2821 2822 2823 2824 2825 2826 2827 2828 2829 2830 2831 2832 2833 2834 2835 2836 2837 2838 2839 2840 2841 2842 2843 2844 2845 2846 2847 2848 2849 2850 2851 2852 2853 2854 2855 2856 2857 2858 2859 2860 2861 2862 2863 2864 2865 2866 2867 2868 2869 2870 2871 2872 2873 2874 2875 2876 2877 2878 2879 2880 2881 2882 2883 2884 2885 2886 2887 2888 2889 2890 2891 2892 2893 2894 2895 2896 2897 2898 2899 2900 2901 2902 2903 2904 2905 2906 2907 2908 2909 2910 2911 2912 2913 2914 2915 2916 2917 2918 2919 2920 2921 2922 2923 2924 2925 2926 2927 2928 2929 2930 2931 2932 2933 2934 2935 2936 2937 2938 2939 2940 2941 2942 2943 2944 2945 2946 2947 2948 2949 2950 2951 2952 2953 2954 2955 2956 2957 2958 2959 2960 2961 2962 2963 2964 2965 2966 2967 2968 2969 2970 2971 2972 2973 2974 2975 2976 2977 2978 2979 2980 2981 2982 2983 2984 2985 2986 2987 2988 2989 2990 2991 2992 2993 2994 2995 2996 2997 2998 2999 3000 3001 3002 3003 3004 3005 3006 3007 3008 3009 3010 3011 3012 3013 3014 3015 3016 3017 3018 3019 3020 3021 3022 3023 3024 3025 3026 3027 3028 3029 3030 3031 3032 3033 3034 3035 3036 3037 3038 3039 3040 3041 3042 3043 3044 3045 3046 3047 3048 3049 3050 3051 3052 3053 3054 3055 3056 3057 3058 3059 3060 3061 3062 3063 3064 3065 3066 3067 3068 3069 3070 3071 3072 3073 3074 3075 3076 3077 3078 3079 3080 3081 3082 3083 3084 3085 3086 3087 3088 3089 3090 3091 3092 3093 3094 3095 3096 3097 3098 3099 3100 3101 3102 3103 3104 3105 3106 3107 3108 3109 3110 3111 3112 3113 3114 3115 3116 3117 3118 3119 3120 3121 3122 3123 3124 3125 3126 3127 3128 3129 3130 3131 3132 3133 3134 3135 3136 3137 3138 3139 3140 3141 3142 3143 3144 3145 3146 3147 3148 3149 3150 3151 3152 3153 3154 3155 3156 3157 3158 3159 3160 3161 3162 3163 3164 3165 3166 3167 3168 3169 3170 3171 3172 3173 3174 3175 3176 3177 3178 3179 3180 3181 3182 3183 3184 3185 3186 3187 3188 3189 3190 3191 3192 3193 3194 3195 3196 3197 3198 3199 3200 3201 3202 3203 3204 3205 3206 3207 3208 3209 3210 3211 3212 3213 3214 3215 3216 3217 3218 3219 3220 3221 3222 3223 3224 3225 3226 3227 3228 3229 3230 3231 3232 3233 3234 3235 3236 3237 3238 3239 3240 3241 3242 3243 3244 3245 3246 3247 3248 3249 3250 3251 3252 3253 3254 3255 3256 3257 3258 3259 3260 3261 3262 3263 3264 3265 3266 3267 3268 3269 3270 3271 3272 3273 3274 3275 3276 3277 3278 3279 3280 3281 3282 3283 3284 3285 3286 3287 3288 3289 3290 3291 3292 3293 3294 3295 3296 3297 3298 3299 3300 3301 3302 3303 3304 3305 3306 3307 3308 3309 3310 3311 3312 3313 3314 3315 3316 3317 3318 3319 3320 3321 3322 3323 3324 3325 3326 3327 3328 3329 3330 3331 3332 3333 3334 3335 3336 3337 3338 3339 3340 3341 3342 3343 3344 3345 3346 3347 3348 3349 3350 3351 3352 3353 3354 3355 3356 3357 3358 3359 3360 3361 3362 3363 3364 3365 3366 3367 3368 3369 3370 3371 3372 3373 3374 3375 3376 3377 3378 3379 3380 3381 3382 3383 3384 3385 3386 3387 3388 3389 3390 3391 3392 3393 3394 3395 3396 3397 3398 3399 3400 3401 3402 3403 3404 3405 3406 3407 3408 3409 3410 3411 3412 3413 3414 3415 3416 3417 3418 3419 3420 3421 3422 3423 3424 3425 3426 3427 3428 3429 3430 3431 3432 3433 3434 3435 3436 3437 3438 3439 3440 3441 3442 3443 3444 3445 3446 3447 3448 3449 3450 3451 3452 3453 3454 3455 3456 3457 3458 3459 3460 3461 3462 3463 3464 3465 3466 3467 3468 3469 3470 3471 3472 3473 3474 3475 3476 3477 3478 3479 3480 3481 3482 3483 3484 3485 3486 3487 3488 3489 3490 3491 3492 3493 3494 3495 3496 3497 3498 3499 3500 3501 3502 3503 3504 3505 3506 3507 3508 3509 3510 3511 3512 3513 3514 3515 3516 3517 3518 3519 3520 3521 3522 3523 3524 3525 3526 3527 3528 3529 3530 3531 3532 3533 3534 3535 3536 3537 3538 3539 3540 3541 3542 3543 3544 3545 3546 3547 3548 3549 3550 3551 3552 3553 3554 3555 3556 3557 3558 3559 3560 3561 3562 3563 3564 3565 3566 3567 3568 3569 3570 3571 3572 3573 3574 3575 3576 3577 3578 3579 3580 3581 3582 3583 3584 3585 3586 3587 3588 3589 3590 3591 3592 3593 3594 3595 3596 3597 3598 3599 3600 3601 3602 3603 3604 3605 3606 3607 3608 3609 3610 3611 3612 3613 3614 3615 3616 3617 3618 3619 3620 3621 3622 3623 3624 3625 3626 3627 3628 3629 3630 3631 3632 3633 3634 3635 3636 3637 3638 3639 3640 3641 3642 3643 3644 3645 3646 3647 3648 3649 3650 3651 3652 3653 3654 3655 3656 3657 3658 3659 3660 3661 3662 3663 3664 3665 3666 3667 3668 3669 3670 3671 3672 3673 3674 3675 3676 3677 3678 3679 3680 3681 3682 3683 3684 3685 3686 3687 3688 3689 3690 3691 3692 3693 3694 3695 3696 3697 3698 3699 3700 3701 3702 3703 3704 3705 3706 3707 3708 3709 3710 3711 3712 3713 3714 3715 3716 3717 3718 3719 3720 3721 3722 3723 3724 3725 3726 3727 3728 3729 3730 3731 3732 3733 3734 3735 3736 3737 3738 3739 3740 3741 3742 3743 3744 3745 3746 3747 3748 3749 3750 3751 3752 3753 3754 3755 3756 3757 3758 3759 3760 3761 3762 3763 3764 3765 3766 3767 3768 3769 3770 3771 3772 3773 3774 3775 3776 3777 3778 3779 3780 3781 3782 3783 3784 3785 3786 3787 3788 3789 3790 3791 3792 3793 3794 3795 3796 3797 3798 3799 3800 3801 3802 3803 3804 3805 3806 3807 3808 3809 3810 3811 3812 3813 3814 3815 3816 3817 3818 3819 3820 3821 3822 3823 3824 3825 3826 3827 3828 3829 3830 3831 3832 3833 3834 3835 3836 3837 3838 3839 3840 3841 3842 3843 3844 3845 3846 3847 3848 3849 3850 3851 3852 3853 3854 3855 3856 3857 3858 3859 3860 3861 3862 3863 3864 3865 3866 3867 3868 3869 3870 3871 3872 3873 3874 3875 3876 3877 3878 3879 3880 3881 3882 3883 3884 3885 3886 3887 3888 3889 3890 3891 3892 3893 3894 3895 3896 3897 3898 3899 3900 3901 3902 3903 3904 3905 3906 3907 3908 3909 3910 3911 3912 3913 3914 3915 3916 3917 3918 3919 3920 3921 3922 3923 3924 3925 3926 3927 3928 3929 3930 3931 3932 3933 3934 3935 3936 3937 3938 3939 3940 3941 3942 3943 3944 3945 3946 3947 3948 3949 3950 3951 3952 3953 3954 3955 3956 3957 3958 3959 3960 3961 3962 3963 3964 3965 3966 3967 3968 3969 3970 3971 3972 3973 3974 3975 3976 3977 3978 3979 3980 3981 3982 3983 3984 3985 3986 3987 3988 3989 3990 3991 3992 3993 3994 3995 3996 3997 3998 3999 4000 4001 4002 4003 4004 4005 4006 4007 4008 4009 4010 4011 4012 4013 4014 4015 4016 4017 4018 4019 4020 4021 4022 4023 4024 4025 4026 4027 4028 4029 4030 4031 4032 4033 4034 4035 4036 4037 4038 4039 4040 4041 4042 4043 4044 4045 4046 4047 4048 4049 4050 4051 4052 4053 4054 4055 4056 4057 4058 4059 4060 4061 4062 4063 4064 4065 4066 4067 4068 4069 4070 4071 4072 4073 4074 4075 4076 4077 4078 4079 4080 4081 4082 4083 4084 4085 4086 4087 4088 4089 4090 4091 4092 4093 4094 4095 4096 4097 4098 4099 4100 4101 4102 4103 4104 4105 4106 4107 4108 4109 4110 4111 4112 4113 4114 4115 4116 4117 4118 4119 4120 4121 4122 4123 4124 4125 4126 4127 4128 4129 4130 4131 4132 4133 4134 4135 4136 4137 4138 4139 4140 4141 4142 4143 4144 4145 4146 4147 4148 4149 4150 4151 4152 4153 4154 4155 4156 4157 4158 4159 4160 4161 4162 4163 4164 4165 4166 4167 4168 4169 4170 4171 4172 4173 4174 4175 4176 4177 4178 4179 4180 4181 4182 4183 4184 4185 4186 4187 4188 4189 4190 4191 4192 4193 4194 4195 4196 4197 4198 4199 4200 4201 4202 4203 4204 4205 4206 4207 4208 4209 4210 4211 4212 4213 4214 4215 4216 4217 4218 4219 4220 4221 4222 4223 4224 4225 4226 4227 4228 4229 4230 4231 4232 4233 4234 4235 4236 4237 4238 4239 4240 4241 4242 4243 4244 4245 4246 4247 4248 4249 4250 4251 4252 4253 4254 4255 4256 4257 4258 4259 4260 4261 4262 4263 4264 4265 4266 4267 4268 4269 4270 4271 4272 4273 4274 4275 4276 4277 4278 4279 4280 4281 4282 4283 4284 4285 4286 4287 4288 4289 4290 4291 4292 4293 4294 4295 4296 4297 4298 4299 4300 4301 4302 4303 4304 4305 4306 4307 4308 4309 4310 4311 4312 4313 4314 4315 4316 4317 4318 4319 4320 4321 4322 4323 4324 4325 4326 4327 4328 4329 4330 4331 4332 4333 4334 4335 4336 4337 4338 4339 4340 4341 4342 4343 4344 4345 4346 4347 4348 4349 4350 4351 4352 4353 4354 4355 4356 4357 4358 4359 4360 4361 4362 4363 4364 4365 4366 4367 4368 4369 4370 4371 4372 4373 4374 4375 4376 4377 4378 4379 4380 4381 4382 4383 4384 4385 4386 4387 4388 4389 4390 4391 4392 4393 4394 4395 4396 4397 4398 4399 4400 4401 4402 4403 4404 4405 4406 4407 4408 4409 4410 4411 4412 4413 4414 4415 4416 4417 4418 4419 4420 4421 4422 4423 4424 4425 4426 4427 4428 4429 4430 4431 4432 4433 4434 4435 4436 4437 4438 4439 4440 4441 4442 4443 4444 4445 4446 4447 4448 4449 4450 4451 4452 4453 4454 4455 4456 4457 4458 4459 4460 4461 4462 4463 4464 4465 4466 4467 4468 4469 4470 4471 4472 4473 4474 4475 4476 4477 4478 4479 4480 4481 4482 4483 4484 4485 4486 4487 4488 4489 4490 4491 4492 4493 4494 4495 4496 4497 4498 4499 4500 4501 4502 4503 4504 4505 4506 4507 4508 4509 4510 4511 4512 4513 4514 4515 4516 4517 4518 4519 4520 4521 4522 4523 4524 4525 4526 4527 4528 4529 4530 4531 4532 4533 4534 4535 4536 4537 4538 4539 4540 4541 4542 4543 4544 4545 4546 4547 4548 4549 4550 4551 4552 4553 4554 4555 4556 4557 4558 4559 4560 4561 4562 4563 4564 4565 4566 4567 4568 4569 4570 4571 4572 4573 4574 4575 4576 4577 4578 4579 4580 4581 4582 4583 4584 4585 4586 4587 4588 4589 4590 4591 4592 4593 4594 4595 4596 4597 4598 4599 4600 4601 4602 4603 4604 4605 4606 4607 4608 4609 4610 4611 4612 4613 4614 4615 4616 4617 4618 4619 4620 4621 4622 4623 4624 4625 4626 4627 4628 4629 4630 4631 4632 4633 4634 4635 4636 4637 4638 4639 4640 4641 4642 4643 4644 4645 4646 4647 4648 4649 4650 4651 4652 4653 4654 4655 4656 4657 4658 4659 4660 4661 4662 4663 4664 4665 4666 4667 4668 4669 4670 4671 4672 4673 4674 4675 4676 4677 4678 4679 4680 4681 4682 4683 4684 4685 4686 4687 4688 4689 4690 4691 4692 4693 4694 4695 4696 4697 4698 4699 4700 4701 4702 4703 4704 4705 4706 4707 4708 4709 4710 4711 4712 4713 4714 4715 4716 4717 4718 4719 4720 4721 4722 4723 4724 4725 4726 4727 4728 4729 4730 4731 4732 4733 4734 4735 4736 4737 4738 4739 4740 4741 4742 4743 4744 4745 4746 4747 4748 4749 4750 4751 4752 4753 4754 4755 4756 4757 4758 4759 4760 4761 4762 4763 4764 4765 4766 4767 4768 4769 4770 4771 4772 4773 4774 4775 4776 4777 4778 4779 4780 4781 4782 4783 4784 4785 4786 4787 4788 4789 4790 4791 4792 4793 4794 4795 4796 4797 4798 4799 4800 4801 4802 4803 4804 4805 4806 4807 4808 4809 4810 4811 4812 4813 4814 4815 4816 4817 4818 4819 4820 4821 4822 4823 4824 4825 4826 4827 4828 4829 4830 4831 4832 4833 4834 4835 4836 4837 4838 4839 4840 4841 4842 4843 4844 4845 4846 4847 4848 4849 4850 4851 4852 4853 4854 4855 4856 4857 4858 4859 4860 4861 4862 4863 4864 4865 4866 4867 4868 4869 4870 4871 4872 4873 4874 4875 4876 4877 4878 4879 4880 4881 4882 4883 4884 4885 4886 4887 4888 4889 4890 4891 4892 4893 4894 4895 4896 4897 4898 4899 4900 4901 4902 4903 4904 4905 4906 4907 4908 4909 4910 4911 4912 4913 4914 4915 4916 4917 4918 4919 4920 4921 4922 4923 4924 4925 4926 4927 4928 4929 4930 4931 4932 4933 4934 4935 4936 4937 4938 4939 4940 4941 4942 4943 4944 4945 4946 4947 4948 4949 4950 4951 4952 4953 4954 4955 4956 4957 4958 4959 4960 4961 4962 4963 4964 4965 4966 4967 4968 4969 4970 4971 4972 4973 4974 4975 4976 4977 4978 4979 4980 4981 4982 4983 4984 4985 4986 4987 4988 4989 4990 4991 4992 4993 4994 4995 4996 4997 4998 4999 5000\n",
    "output": "5000\n",
    "name": "final blow: staircase 1 to 5,000 (5,000 calls deep)"
   }
  ],
  "xp": 300
 }
};
