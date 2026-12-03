"""Build site/data/raids/market.js — BOSS RAID 'market' (Codeforces 865D "Buy Low Sell High").

All raid content lives here as Python data. Running this file writes the shipped .js file.
Afterwards run verify.py, which re-reads the .js file and checks every claim in it.

    python tools/raids/market/build.py
    python tools/raids/market/verify.py
"""
import contextlib
import heapq
import io
import json
import os
import random
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT = os.path.join(ROOT, "site", "data", "raids", "market.js")

# --------------------------------------------------------------------------------------------
# Reference code shipped in the raid (exactly these strings end up in the .js file)
# --------------------------------------------------------------------------------------------
R1_CODE = '''def max_profit(prices):
    low = prices[0]      # cheapest price seen so far
    best = 0             # not trading earns 0
    for p in prices[1:]:
        best = max(best, p - low)   # sell today, bought at the cheapest earlier day
        low = min(low, p)           # today may be the cheapest buy for later days
    return best
'''

R2_CODE = '''def max_profit(prices):
    total = 0
    for i in range(1, len(prices)):
        step = prices[i] - prices[i - 1]
        if step > 0:          # ride every up-step;
            total += step     # glued up-steps = one longer trade
    return total
'''

R3_CODE = '''import heapq

def contract_profit(events):
    open_offers = []        # min-heap of prices you could still buy at
    profit = 0
    for kind, price in events:
        if kind == "buy":
            heapq.heappush(open_offers, price)
        else:               # a customer must get a share now
            profit += price - heapq.heappop(open_offers)
    return profit
'''

R4_CODE = '''import heapq

def market_profit(events):
    heap = []         # open offers AND undo tickets; heap[0] is the cheapest
    profit = 0
    for kind, price in events:
        if kind == "buy":
            heapq.heappush(heap, price)
        elif heap and heap[0] < price:        # selling here beats the cheapest option
            profit += price - heapq.heappop(heap)
            heapq.heappush(heap, price)       # undo ticket for this sale
    return profit
'''

FINAL_CODE = '''import sys
import heapq

def main():
    data = sys.stdin.read().split()
    n = int(data[0])
    heap = []         # open buys + undo tickets; heap[0] is the cheapest
    profit = 0
    for p in map(int, data[1:n + 1]):
        if heap and heap[0] < p:              # today as a customer
            profit += p - heapq.heappop(heap)
            heapq.heappush(heap, p)           # undo ticket for this sale
        heapq.heappush(heap, p)               # today as an offer
    print(profit)

main()
'''

# r3's Parsons problem: the frame shown above the question, the correct lines, and impostors.
R3_FRAME = '''import heapq

def contract_profit(events):
    open_offers = []        # min-heap of prices you could still buy at
    profit = 0
    # <- your loop goes here
    return profit
'''
R3_LINES = [
    "    for kind, price in events:",
    "        if kind == \"buy\":",
    "            heapq.heappush(open_offers, price)",
    "        else:",
    "            profit += price - heapq.heappop(open_offers)",
]
R3_DISTRACTORS = [
    "            open_offers.append(price)",
    "            profit += price - open_offers[0]",
    "            profit += price - min(open_offers)",
]

# r4's coding task (stdin -> stdout). The placeholder comment is where the player's code goes.
R4_STARTER = '''import sys
import heapq

def main():
    data = sys.stdin.read().split()
    n = int(data[0])
    heap = []
    profit = 0
    for i in range(n):
        kind, price = data[1 + 2 * i], int(data[2 + 2 * i])
        # your code: "buy" = an offer you may take, "sell" = an optional customer
    print(profit)

main()
'''


# --------------------------------------------------------------------------------------------
# helpers used only to fill in computed values (verify.py recomputes everything independently)
# --------------------------------------------------------------------------------------------
def run_program(code, stdin_text):
    out = io.StringIO()
    old = sys.stdin
    sys.stdin = io.StringIO(stdin_text)
    try:
        with contextlib.redirect_stdout(out):
            exec(compile(code, "<final>", "exec"), {"__name__": "__main__"})
    finally:
        sys.stdin = old
    return out.getvalue()


def r1_trace(prices):
    rows, low, best = [], None, 0
    for p in prices:
        if low is None:
            rows.append([str(p), "—", "0"])
            low = p
            continue
        best = max(best, p - low)
        rows.append([str(p), str(low), str(best)])
        low = min(low, p)
    return rows


def r4_trace(events):
    heap, profit, rows = [], 0, []
    for kind, price in events:
        popped = "—"
        if kind == "buy":
            heapq.heappush(heap, price)
        elif heap and heap[0] < price:
            x = heapq.heappop(heap)
            popped = str(x)
            profit += price - x
            heapq.heappush(heap, price)
        rows.append([popped, str(heap[0]) if heap else "empty", str(profit)])
    return rows


def boss_case(prices):
    return "%d\n%s\n" % (len(prices), " ".join(map(str, prices)))


def events_case(events):
    return "%d\n%s\n" % (len(events), "\n".join("%s %d" % e for e in events))


def r4_reference(events):
    ns = {}
    exec(R4_CODE, ns)
    return ns["market_profit"](events)


# --------------------------------------------------------------------------------------------
# final.tests — edge cases first, then random, then bigger ones (outputs from the shipped code)
# --------------------------------------------------------------------------------------------
def build_tests():
    named = [
        ("two days, rising", [3, 8]),
        ("two days, falling", [8, 3]),
        ("all prices equal", [4, 4, 4, 4, 4, 4]),
        ("strictly falling", [13, 11, 8, 6, 5, 3, 2]),
        ("strictly rising (not LC 122!)", [1, 2, 3, 4, 5, 6]),
        ("the sell-too-early trap", [1, 2, 10]),
        ("two shares at once", [1, 4, 10, 10]),
        ("mountain", [1, 3, 5, 7, 9, 7, 5, 3, 1]),
        ("valley", [9, 7, 5, 3, 1, 3, 5, 7, 9]),
        ("zigzag", [2, 9, 2, 9, 2, 9, 2, 9]),
        ("extreme prices", [1, 1000000, 1, 1000000]),
    ]
    rnd = random.Random(865)
    named.append(("random, 12 days", [rnd.randint(1, 20) for _ in range(12)]))
    named.append(("random, 300 days", [rnd.randint(1, 1000) for _ in range(300)]))
    named.append(("random, 2000 days, big prices", [rnd.randint(1, 10 ** 6) for _ in range(2000)]))
    # saw-tooth: three shares open at once, again and again; the answer passes 2^31 (a 32-bit int overflows)
    saw = [1, 1, 1, 1000000, 1000000, 1000000] * 750
    named.append(("saw-tooth, answer above 2^31", saw))
    named.append(("12000 days (speed check)", [rnd.randint(1, 99) for _ in range(12000)]))
    tests = []
    for name, prices in named:
        inp = boss_case(prices)
        tests.append({"input": inp, "output": run_program(FINAL_CODE, inp), "name": name})
    return tests


def build_task_tests():
    cases = [
        [("buy", 1), ("sell", 2), ("sell", 10)],
        [("buy", 4), ("buy", 1), ("sell", 3), ("sell", 6), ("sell", 5)],
        [("sell", 5), ("buy", 1)],
        [("buy", 3), ("buy", 3), ("sell", 3), ("sell", 2)],
        [("buy", 2), ("buy", 7), ("sell", 5), ("buy", 1), ("sell", 9), ("sell", 4)],
        [("buy", 6), ("sell", 8), ("buy", 2), ("sell", 3), ("sell", 12), ("buy", 5), ("sell", 7)],
    ]
    return [{"input": events_case(ev), "output": "%d\n" % r4_reference(ev)} for ev in cases]


# --------------------------------------------------------------------------------------------
# the raid
# --------------------------------------------------------------------------------------------
def line_of(code, marker):
    for i, line in enumerate(code.split("\n"), 1):
        if marker in line:
            return i
    raise KeyError(marker)


def build():
    r1_prices = [6, 9, 2, 7, 4]
    r1_answer = r1_trace(r1_prices)
    r1_cells = [row[:] if i == 0 else [row[0], None, None] for i, row in enumerate(r1_answer)]

    r4_events = [("buy", 4), ("buy", 1), ("sell", 3), ("sell", 6), ("sell", 5)]
    r4_answer = r4_trace(r4_events)
    r4_cells = [row[:] if i < 2 else [None, None, None] for i, row in enumerate(r4_answer)]

    l_heap = line_of(FINAL_CODE, "heap = []")
    l_sell = line_of(FINAL_CODE, "if heap and heap[0] < p")
    l_ticket = line_of(FINAL_CODE, "undo ticket for this sale")
    l_offer = line_of(FINAL_CODE, "today as an offer")

    raid = {
        "id": "market",
        "order": 3,
        "codename": "THE MARKET",
        "topic": "greedy",
        "tagline": "You see every future price. One move a day. The winning trick: sales you can undo.",
        "boss": {
            "title": "Buy Low Sell High",
            "source": "Codeforces",
            "ref": "865D",
            "url": "https://codeforces.com/problemset/problem/865/D",
            "rating": 2400,
            "ratingNote": (
                "Codeforces difficulty *2400: read from the tag box on the official problem page and "
                "confirmed by the problemset.problems API (rating 2400; tags constructive algorithms, data "
                "structures, greedy), both checked 2026-11-17. The same page gives the limits: "
                "2 ≤ N ≤ 3·10⁵, 1 ≤ pᵢ ≤ 10⁶, 2 s, 256 MB."
            ),
            "tags": ["constructive algorithms", "data structures", "greedy"],
            "story": (
                "A crystal ball shows you exactly what one stock will cost on each of the next N days. "
                "Every day you get one move: buy one share, sell one share you own, or sit out. You can "
                "hold as many shares as you like at once. You start with zero shares and must end with "
                "zero, so every share you buy gets sold on a later day. Sales add their price to your "
                "money; buys subtract theirs. What is the biggest profit you can make?"
            ),
            "io": (
                "Input: the first line holds N, the number of days. The second line holds the N prices "
                "in day order, separated by spaces. Output: one integer, the maximum profit (money from "
                "sales minus money spent on buys). Doing nothing earns 0, so the answer is never negative."
            ),
            "constraints": ["2 ≤ N ≤ 3·10⁵", "1 ≤ pᵢ ≤ 10⁶", "2 s time limit, 256 MB memory"],
            "examples": [
                {
                    "input": "5\n4 3 9 8 2\n",
                    "output": "10\n",
                    "why": "Buy on days 1 and 2, sell on days 3 and 4: −4 − 3 + 9 + 8 = 10. You hold two "
                           "shares at once. Day 5's cheap price is useless: no later day to sell on.",
                },
                {
                    "input": "6\n5 1 3 2 8 6\n",
                    "output": "11\n",
                    "why": "Buy at 1 and 2, sell at 8 and 6: −1 − 2 + 8 + 6 = 11. Selling at 3 for a "
                           "quick +2 looks smart, but the best plan that sells on day 3 only reaches 9.",
                },
                {
                    "input": "3\n9 6 2\n",
                    "output": "0\n",
                    "why": "Prices only fall, so every trade loses money. Sit out all three days: 0.",
                },
            ],
            "wall": (
                "Each day has 3 moves, so brute force tries 3^N move lists: 1.2·10¹⁹ at N = 40, and a number with "
                "143,137 digits at N = 3·10⁵. A DP over (day, shares held) is correct but still visits "
                "N²/4 ≈ 2.25·10¹⁰ states — over half an hour in Python at about 10⁷ steps per second. "
                "You get 2 seconds."
            ),
            "pretest": {
                "prompt": "Before you climb: prices for 4 days are 1, 2, 10, 10. One move per day (buy one "
                          "share, sell one, or sit out), and you must end with no shares. Best profit?",
                "options": ["1", "9", "17", "18"],
                "reveal": "17: buy on days 1 and 2, sell on days 3 and 4 (−1 − 2 + 10 + 10). Two surprises: "
                          "you may hold two shares at once, and the quick +1 sale on day 2 is a trap. 18 "
                          "would need two buys on day 1. By the top of this ladder, your greedy dodges "
                          "that trap on its own.",
            },
        },
        "rungs": [
            {
                "id": "r1",
                "title": "One Trade",
                "idea": "To sell on day i, your best buy is the cheapest price before day i — carry that "
                        "minimum in one variable instead of re-scanning.",
                "problem": "You get a list of daily prices. Buy one share on some day and sell it on a later "
                           "day, or don't trade at all. Return the largest profit. Example: `[4, 2, 9, 1, 5]` "
                           "gives 7 — buy at 2, sell at 9. The cheapest day (1) is useless here: the big "
                           "price came before it.",
                "practice": {
                    "label": "LeetCode 121 · Best Time to Buy and Sell Stock",
                    "url": "https://leetcode.com/problems/best-time-to-buy-and-sell-stock/",
                },
                "explain": [
                    "Fix the sell day first. If you sell today, the best buy is simply the cheapest price "
                    "before today. Checking every earlier day for every sell day is O(n²).",
                    "Instead, walk left to right and carry `low`, the cheapest price so far. Today's best "
                    "sale is `p - low`; keep the biggest in `best`. Then let today join the past: "
                    "`low = min(low, p)`. One pass, O(n) time, O(1) memory — the same running-variable move "
                    "as `reach` in E05's Jump Game.",
                    "Keep the shape in mind: every sale wants the cheapest earlier buy. The boss needs exactly "
                    "that, with many shares at once.",
                ],
                "example": {
                    "caption": "One pass over `[4, 2, 9, 1, 5]`",
                    "steps": [
                        "Price 4: nothing to sell yet. `low = 4`, `best = 0`.",
                        "Price 2: selling gives 2 − 4 = −2, so skip. `low = 2`.",
                        "Price 9: selling gives 9 − 2 = 7. `best = 7`.",
                        "Price 1: 1 − 2 = −1. `low = 1`: a great buy, but only for later days.",
                        "Price 5: 5 − 1 = 4, less than 7. Answer 7: buy at 2, sell at 9.",
                    ],
                },
                "code": R1_CODE,
                "check": {
                    "type": "table",
                    "prompt": "Trace one pass over `[6, 9, 2, 7, 4]`. `low` = the cheapest price before "
                              "today. `best` = the best profit after today's update.",
                    "rows": ["day 1", "day 2", "day 3", "day 4", "day 5"],
                    "cols": ["price", "low", "best"],
                    "cells": r1_cells,
                    "answer": r1_answer,
                    "explain": "`low` stays 6 until day 3's price 2 joins the past, so it reads 6, 6, 2, 2. "
                               "The best sale is day 4: 7 − 2 = 5. Day 5 offers only 4 − 2 = 2, so `best` "
                               "stays 5.",
                },
                "hints": [
                    "Pretend you already know the sell day. Which buy day would you pick?",
                    "The cheapest day before it. Can you keep that number up to date while you walk left to "
                    "right, instead of searching for it every time?",
                    "Keep `low` and `best`. For each price `p`: first `best = max(best, p - low)`, then "
                    "`low = min(low, p)`.",
                ],
                "xp": 30,
                "task": None,
            },
            {
                "id": "r2",
                "title": "Every Rise Counts",
                "idea": "Selling at a price and buying back at that same price changes nothing — so any long "
                        "trade is a chain of one-day steps, and the best plan collects every rise.",
                "problem": "Same prices, new rules: trade as often as you like, but hold at most one share at "
                           "a time. You may sell and buy again on the same day. Return the largest total "
                           "profit. Example: `[2, 5, 9, 4, 6]` gives 9 — ride 2 → 9 for 7, sit out the drop, "
                           "then ride 4 → 6 for 2.",
                "practice": {
                    "label": "LeetCode 122 · Best Time to Buy and Sell Stock II",
                    "url": "https://leetcode.com/problems/best-time-to-buy-and-sell-stock-ii/",
                },
                "explain": [
                    "Take one trade: buy at 2, sell at 9, profit 7. Now split it: buy 2, sell 5, buy back at "
                    "5, sell 9. Profit (5 − 2) + (9 − 5) = 7. The 5s cancel: selling and buying back at the "
                    "same price is a no-op.",
                    "So every trade is a chain of one-day steps, and you get to pick steps freely: take each "
                    "step that goes up, skip each step that goes down. Answer: the sum of every positive "
                    "`p[i] - p[i-1]`. O(n).",
                    "Pin that no-op to the wall. In rung 4 it becomes an undo button.",
                ],
                "example": {
                    "caption": "`[2, 5, 9, 4, 6]` as one-day steps",
                    "steps": [
                        "Steps: 2 → 5 is +3, 5 → 9 is +4, 9 → 4 is −5, 4 → 6 is +2.",
                        "Keep the up-steps: 3 + 4 + 2 = 9.",
                        "As real trades, +3 and +4 glue into one: buy 2, sell 9 for +7. Selling at 5 and "
                        "buying back at 5 cancels out.",
                        "Then buy 4, sell 6 for +2. During the −5 step you hold nothing. Total 7 + 2 = 9.",
                    ],
                },
                "code": R2_CODE,
                "check": {
                    "type": "mcq",
                    "prompt": "Prices go 3, 7, 12. You bought at 3 and sold at 7, then watched it climb to 12. "
                              "Which extra trade makes your total exactly what holding from 3 to 12 would "
                              "have earned?",
                    "options": [
                        "Buy back at 7, sell at 12",
                        "Buy at 3 again, sell at 12",
                        "Buy at 12, sell at 12",
                        "None — a sale is final",
                    ],
                    "answer": 0,
                    "explain": "(7 − 3) + (12 − 7) = 9 = 12 − 3. Buying back at the price you sold at erases "
                               "the sale, as if you never sold. Buying at 3 again would mean two shares from "
                               "day 1 — not allowed here. Rung 4 turns this repair into an undo ticket.",
                },
                "hints": [
                    "Compare buy 2 → sell 9 with buy 2 → sell 5, buy 5 → sell 9. Which earns more?",
                    "They earn the same, so any trade can be cut into one-day steps. Which steps would you "
                    "keep?",
                    "Add `prices[i] - prices[i - 1]` to the total whenever it is positive.",
                ],
                "xp": 35,
                "task": None,
            },
            {
                "id": "r3",
                "title": "Cheapest Offer First",
                "idea": "With many open buys, give each sale the cheapest one — and let a min-heap (`heapq`) "
                        "find it in O(log n) instead of scanning the whole pile.",
                "problem": "You know a list of events in time order. `(\"buy\", x)`: a seller offers one share "
                           "at x — you may take it. `(\"sell\", y)`: a customer you promised arrives and pays y "
                           "for one share — you must hand one over. You can hold many shares, and there are "
                           "always enough earlier offers. Return the largest profit.",
                "practice": {
                    "label": "LeetCode 2233 · Maximum Product After K Increments",
                    "url": "https://leetcode.com/problems/maximum-product-after-k-increments/",
                },
                "explain": [
                    "Give each customer the cheapest offer that is still open. Why that's safe (E05's exchange "
                    "argument): if a best plan gives this customer a pricier share, swap in the cheapest open "
                    "one. If a later customer was using it, hand them the pricier share instead: it was also "
                    "bought before them. Still legal, never more expensive.",
                    "The catch: the pile of open offers keeps changing, and `min()` on a list costs O(n) every "
                    "time. A min-heap keeps the smallest item at `h[0]`: `heapq.heappush(h, x)` adds and "
                    "`heapq.heappop(h)` removes the smallest, each in O(log n). Only change the list through "
                    "`heapq` calls.",
                ],
                "example": {
                    "caption": "`buy 5, buy 2, buy 8, sell 6, buy 3, sell 1, sell 9`",
                    "steps": [
                        "`buy 5`, `buy 2`, `buy 8`: the heap holds 2, 5, 8, and `h[0]` is 2.",
                        "`sell 6`: pop the cheapest, 2. Profit 6 − 2 = 4. Heap: 5, 8.",
                        "`buy 3`: the heap holds 3, 5, 8. Print it and you see `[3, 8, 5]`: a heap only "
                        "promises that `h[0]` is the smallest.",
                        "`sell 1`: you must deliver. Pop 3: profit 4 + (1 − 3) = 2. A forced loss, but the "
                        "smallest one possible.",
                        "`sell 9`: pop 5. Profit 2 + (9 − 5) = 6. The offer at 8 is never bought.",
                    ],
                },
                "code": R3_CODE,
                "check": {
                    "type": "order",
                    "prompt": "Build the loop: put the lines in order and leave out the three impostors.",
                    "code": R3_FRAME,
                    "lines": R3_LINES,
                    "distractors": R3_DISTRACTORS,
                    "explain": "Offers go in with `heappush`; a customer takes the cheapest with `heappop`, "
                               "which also removes it. `append` skips the heap's bookkeeping, so later pops "
                               "can return the wrong price. `open_offers[0]` and `min()` only look: the offer "
                               "stays, and you would sell the same share twice.",
                },
                "hints": [
                    "For each customer, which open offer should they get? Try swapping a pricier one for the "
                    "cheapest. Does the plan ever get worse?",
                    "Always the cheapest open offer. You need the minimum of a pile that keeps changing — "
                    "that is exactly a heap's job.",
                    "`heapq.heappush(open_offers, price)` for an offer; "
                    "`profit += price - heapq.heappop(open_offers)` for a customer.",
                ],
                "xp": 45,
                "task": None,
            },
            {
                "id": "r4",
                "title": "The Undo Ticket",
                "idea": "Never make a sale final: after selling at y, push y back as an undo ticket, so a later "
                        "customer paying z > y can take that sale over for z − y more.",
                "problem": "Same events as rung 3, but now every customer is optional: skip any you like. The "
                           "obvious greedy sells whenever the cheapest open offer is below the customer's "
                           "price. On `buy 1, sell 2, sell 10` it sells at 2 for +1, and the customer paying "
                           "10 finds nothing left. The best is 9: skip the 2, sell at 10. Fix the greedy.",
                "practice": {
                    "label": "LeetCode 1642 · Furthest Building You Can Reach",
                    "url": "https://leetcode.com/problems/furthest-building-you-can-reach/",
                },
                "explain": [
                    "After every sale at y, push y onto the heap: an undo ticket. If a later customer pays z "
                    "and the ticket is the cheapest item, popping it earns z − y. The customer at y is "
                    "skipped; their share goes to the customer at z.",
                    "Why is that allowed? Check the money: (y − x) + (z − y) = z − x. The y's cancel — rung "
                    "2's no-op. So every profit the code prints is a real, legal plan. And selling early stops "
                    "being a mistake: if a better plan kept that share for z, the ticket swaps our sale for "
                    "theirs. Rung 3's exchange, with an undo button.",
                    "E05's attack test passes too: brute force over every plan agrees on hundreds of random "
                    "markets.",
                ],
                "example": {
                    "caption": "The trap, then the fix, on `buy 1, sell 2, sell 10`",
                    "steps": [
                        "Plain greedy: `buy 1` → heap [1]. `sell 2`: 1 < 2, so sell. Profit 1. Heap empty.",
                        "`sell 10`: the heap is empty, nothing to sell. Final profit 1. It sold too early.",
                        "With tickets: same start, but after selling at 2, push 2. Heap [2].",
                        "`sell 10`: the ticket 2 is cheapest and 2 < 10. Pop it: profit 1 + (10 − 2) = 9. "
                        "Push the new ticket 10.",
                        "Read it back: (2 − 1) + (10 − 2) = 10 − 1. The customer at 2 got skipped; the share "
                        "bought at 1 went to the customer at 10.",
                    ],
                },
                "code": R4_CODE,
                "check": {
                    "type": "table",
                    "prompt": "Trace `market_profit` on `buy 4, buy 1, sell 3, sell 6, sell 5`. For each event: "
                              "the price popped, the cheapest item `heap[0]` afterwards, and the profit so far.",
                    "rows": ["buy 4", "buy 1", "sell 3", "sell 6", "sell 5"],
                    "cols": ["popped", "heap[0] after", "profit"],
                    "cells": r4_cells,
                    "answer": r4_answer,
                    "explain": "Row 3 sells the share bought at 1 and leaves ticket 3 on top. Row 4 pops that "
                               "ticket, not offer 4: moving the sale from 3 to 6 earns 3, while selling offer 4 "
                               "would earn only 2. Row 5 sells offer 4 normally. Final plan: 1 → 6 and 4 → 5, "
                               "profit 6. The customer at 3 is skipped.",
                },
                "hints": [
                    "The plain greedy's mistake is permanent: once it sells, it can never change its mind. "
                    "What if a sale could be taken back later?",
                    "Taking back a sale at y and selling to a customer at z instead is worth exactly z − y. "
                    "Store that option in the heap, at price y.",
                    "Right after `profit += price - heapq.heappop(heap)`, add `heapq.heappush(heap, price)`.",
                ],
                "xp": 60,
                "task": {
                    "prompt": "Write the undo-ticket greedy as a full program. Input: n, then n lines, each "
                              "`buy x` or `sell y`, in time order. Customers are optional. Print the largest "
                              "profit.",
                    "starter": R4_STARTER,
                    "tests": build_task_tests(),
                },
            },
        ],
        "final": {
            "assemble": [
                "Every boss day is two rung-4 events at the same price p: first a customer (`sell p`), then "
                "an offer (`buy p`). The customer step: if `heap[0] < p`, sell against the cheapest price in "
                "the heap (rung 1's idea, rung 3's heap) and push p as an undo ticket (rung 4). The offer "
                "step: push p once more, as a possible buy for later days.",
                "Can one day both sell and buy? On paper, yes. But selling and buying at the same price is "
                "rung 2's no-op, so that day really does nothing. One move per day: rule kept. The whole loop "
                "is five lines.",
            ],
            "labels": [
                {"rung": "r3", "lines": [l_heap, l_heap],
                 "note": "a min-heap of every price you could still buy at"},
                {"rung": "r1", "lines": [l_sell, l_sell + 1],
                 "note": "sell today against the cheapest earlier price"},
                {"rung": "r4", "lines": [l_ticket, l_ticket],
                 "note": "undo ticket: a later, higher price can take this sale over"},
                {"rung": "r2", "lines": [l_offer, l_offer],
                 "note": "today is also an offer; selling and buying at p on one day is a no-op"},
            ],
            "code": FINAL_CODE,
            "complexity": "O(N log N) time: at most three heap operations per day. O(N) memory: the heap "
                          "grows by exactly one item per day.",
            "pitfalls": [
                "No undo ticket: the plain greedy sells at the first profit and can never take it back. On "
                "`1 2 10` it prints 1 instead of 9.",
                "Pushing today's price only once: a day that sold can then never turn into a buy. On "
                "`1 4 10 10` you get 9 instead of 15.",
                "Summing every rise (LeetCode 122): that rule holds one share at a time. On `1 2 3 4 5 6` it "
                "gives 5, but holding three shares earns 9.",
                "Calling `min()` on a plain list every day: O(N²), about 4.5·10¹⁰ element checks at "
                "N = 3·10⁵. Use `heapq`, and read the input in one go with `sys.stdin.read()`.",
            ],
            "tests": build_tests(),
            "xp": 300,
        },
    }
    return raid


HEADER = (
    "/* BOSS RAID: Buy Low Sell High — content verified by tools/raids/market/verify.py */\n"
    "window.OPT_DATA = window.OPT_DATA || {};\n"
    "OPT_DATA.raids = OPT_DATA.raids || {};\n"
    "OPT_DATA.raids[\"market\"] = "
)


def main():
    raid = build()
    text = HEADER + json.dumps(raid, ensure_ascii=False, indent=1) + ";\n"
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    print("wrote %s (%d bytes)" % (OUT, len(text.encode("utf-8"))))


if __name__ == "__main__":
    main()
