/* BOSS RAID: Buy Low Sell High — content verified by tools/raids/market/verify.py */
window.OPT_DATA = window.OPT_DATA || {};
OPT_DATA.raids = OPT_DATA.raids || {};
OPT_DATA.raids["market"] = {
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
  "ratingNote": "Codeforces difficulty *2400: read from the tag box on the official problem page and confirmed by the problemset.problems API (rating 2400; tags constructive algorithms, data structures, greedy), both checked 2026-11-17. The same page gives the limits: 2 ≤ N ≤ 3·10⁵, 1 ≤ pᵢ ≤ 10⁶, 2 s, 256 MB.",
  "tags": [
   "constructive algorithms",
   "data structures",
   "greedy"
  ],
  "story": "A crystal ball shows you exactly what one stock will cost on each of the next N days. Every day you get one move: buy one share, sell one share you own, or sit out. You can hold as many shares as you like at once. You start with zero shares and must end with zero, so every share you buy gets sold on a later day. Sales add their price to your money; buys subtract theirs. What is the biggest profit you can make?",
  "io": "Input: the first line holds N, the number of days. The second line holds the N prices in day order, separated by spaces. Output: one integer, the maximum profit (money from sales minus money spent on buys). Doing nothing earns 0, so the answer is never negative.",
  "constraints": [
   "2 ≤ N ≤ 3·10⁵",
   "1 ≤ pᵢ ≤ 10⁶",
   "2 s time limit, 256 MB memory"
  ],
  "examples": [
   {
    "input": "5\n4 3 9 8 2\n",
    "output": "10\n",
    "why": "Buy on days 1 and 2, sell on days 3 and 4: −4 − 3 + 9 + 8 = 10. You hold two shares at once. Day 5's cheap price is useless: no later day to sell on."
   },
   {
    "input": "6\n5 1 3 2 8 6\n",
    "output": "11\n",
    "why": "Buy at 1 and 2, sell at 8 and 6: −1 − 2 + 8 + 6 = 11. Selling at 3 for a quick +2 looks smart, but the best plan that sells on day 3 only reaches 9."
   },
   {
    "input": "3\n9 6 2\n",
    "output": "0\n",
    "why": "Prices only fall, so every trade loses money. Sit out all three days: 0."
   }
  ],
  "wall": "Each day has 3 moves, so brute force tries 3^N move lists: 1.2·10¹⁹ at N = 40, and a number with 143,137 digits at N = 3·10⁵. A DP over (day, shares held) is correct but still visits N²/4 ≈ 2.25·10¹⁰ states — over half an hour in Python at about 10⁷ steps per second. You get 2 seconds.",
  "pretest": {
   "prompt": "Before you climb: prices for 4 days are 1, 2, 10, 10. One move per day (buy one share, sell one, or sit out), and you must end with no shares. Best profit?",
   "options": [
    "1",
    "9",
    "17",
    "18"
   ],
   "reveal": "17: buy on days 1 and 2, sell on days 3 and 4 (−1 − 2 + 10 + 10). Two surprises: you may hold two shares at once, and the quick +1 sale on day 2 is a trap. 18 would need two buys on day 1. By the top of this ladder, your greedy dodges that trap on its own."
  }
 },
 "rungs": [
  {
   "id": "r1",
   "title": "One Trade",
   "idea": "To sell on day i, your best buy is the cheapest price before day i — carry that minimum in one variable instead of re-scanning.",
   "problem": "You get a list of daily prices. Buy one share on some day and sell it on a later day, or don't trade at all. Return the largest profit. Example: `[4, 2, 9, 1, 5]` gives 7 — buy at 2, sell at 9. The cheapest day (1) is useless here: the big price came before it.",
   "practice": {
    "label": "LeetCode 121 · Best Time to Buy and Sell Stock",
    "url": "https://leetcode.com/problems/best-time-to-buy-and-sell-stock/"
   },
   "explain": [
    "Fix the sell day first. If you sell today, the best buy is simply the cheapest price before today. Checking every earlier day for every sell day is O(n²).",
    "Instead, walk left to right and carry `low`, the cheapest price so far. Today's best sale is `p - low`; keep the biggest in `best`. Then let today join the past: `low = min(low, p)`. One pass, O(n) time, O(1) memory — the same running-variable move as `reach` in E05's Jump Game.",
    "Keep the shape in mind: every sale wants the cheapest earlier buy. The boss needs exactly that, with many shares at once."
   ],
   "example": {
    "caption": "One pass over `[4, 2, 9, 1, 5]`",
    "steps": [
     "Price 4: nothing to sell yet. `low = 4`, `best = 0`.",
     "Price 2: selling gives 2 − 4 = −2, so skip. `low = 2`.",
     "Price 9: selling gives 9 − 2 = 7. `best = 7`.",
     "Price 1: 1 − 2 = −1. `low = 1`: a great buy, but only for later days.",
     "Price 5: 5 − 1 = 4, less than 7. Answer 7: buy at 2, sell at 9."
    ]
   },
   "code": "def max_profit(prices):\n    low = prices[0]      # cheapest price seen so far\n    best = 0             # not trading earns 0\n    for p in prices[1:]:\n        best = max(best, p - low)   # sell today, bought at the cheapest earlier day\n        low = min(low, p)           # today may be the cheapest buy for later days\n    return best\n",
   "check": {
    "type": "table",
    "prompt": "Trace one pass over `[6, 9, 2, 7, 4]`. `low` = the cheapest price before today. `best` = the best profit after today's update.",
    "rows": [
     "day 1",
     "day 2",
     "day 3",
     "day 4",
     "day 5"
    ],
    "cols": [
     "price",
     "low",
     "best"
    ],
    "cells": [
     [
      "6",
      "—",
      "0"
     ],
     [
      "9",
      null,
      null
     ],
     [
      "2",
      null,
      null
     ],
     [
      "7",
      null,
      null
     ],
     [
      "4",
      null,
      null
     ]
    ],
    "answer": [
     [
      "6",
      "—",
      "0"
     ],
     [
      "9",
      "6",
      "3"
     ],
     [
      "2",
      "6",
      "3"
     ],
     [
      "7",
      "2",
      "5"
     ],
     [
      "4",
      "2",
      "5"
     ]
    ],
    "explain": "`low` stays 6 until day 3's price 2 joins the past, so it reads 6, 6, 2, 2. The best sale is day 4: 7 − 2 = 5. Day 5 offers only 4 − 2 = 2, so `best` stays 5."
   },
   "hints": [
    "Pretend you already know the sell day. Which buy day would you pick?",
    "The cheapest day before it. Can you keep that number up to date while you walk left to right, instead of searching for it every time?",
    "Keep `low` and `best`. For each price `p`: first `best = max(best, p - low)`, then `low = min(low, p)`."
   ],
   "xp": 30,
   "task": null
  },
  {
   "id": "r2",
   "title": "Every Rise Counts",
   "idea": "Selling at a price and buying back at that same price changes nothing — so any long trade is a chain of one-day steps, and the best plan collects every rise.",
   "problem": "Same prices, new rules: trade as often as you like, but hold at most one share at a time. You may sell and buy again on the same day. Return the largest total profit. Example: `[2, 5, 9, 4, 6]` gives 9 — ride 2 → 9 for 7, sit out the drop, then ride 4 → 6 for 2.",
   "practice": {
    "label": "LeetCode 122 · Best Time to Buy and Sell Stock II",
    "url": "https://leetcode.com/problems/best-time-to-buy-and-sell-stock-ii/"
   },
   "explain": [
    "Take one trade: buy at 2, sell at 9, profit 7. Now split it: buy 2, sell 5, buy back at 5, sell 9. Profit (5 − 2) + (9 − 5) = 7. The 5s cancel: selling and buying back at the same price is a no-op.",
    "So every trade is a chain of one-day steps, and you get to pick steps freely: take each step that goes up, skip each step that goes down. Answer: the sum of every positive `p[i] - p[i-1]`. O(n).",
    "Pin that no-op to the wall. In rung 4 it becomes an undo button."
   ],
   "example": {
    "caption": "`[2, 5, 9, 4, 6]` as one-day steps",
    "steps": [
     "Steps: 2 → 5 is +3, 5 → 9 is +4, 9 → 4 is −5, 4 → 6 is +2.",
     "Keep the up-steps: 3 + 4 + 2 = 9.",
     "As real trades, +3 and +4 glue into one: buy 2, sell 9 for +7. Selling at 5 and buying back at 5 cancels out.",
     "Then buy 4, sell 6 for +2. During the −5 step you hold nothing. Total 7 + 2 = 9."
    ]
   },
   "code": "def max_profit(prices):\n    total = 0\n    for i in range(1, len(prices)):\n        step = prices[i] - prices[i - 1]\n        if step > 0:          # ride every up-step;\n            total += step     # glued up-steps = one longer trade\n    return total\n",
   "check": {
    "type": "mcq",
    "prompt": "Prices go 3, 7, 12. You bought at 3 and sold at 7, then watched it climb to 12. Which extra trade makes your total exactly what holding from 3 to 12 would have earned?",
    "options": [
     "Buy back at 7, sell at 12",
     "Buy at 3 again, sell at 12",
     "Buy at 12, sell at 12",
     "None — a sale is final"
    ],
    "answer": 0,
    "explain": "(7 − 3) + (12 − 7) = 9 = 12 − 3. Buying back at the price you sold at erases the sale, as if you never sold. Buying at 3 again would mean two shares from day 1 — not allowed here. Rung 4 turns this repair into an undo ticket."
   },
   "hints": [
    "Compare buy 2 → sell 9 with buy 2 → sell 5, buy 5 → sell 9. Which earns more?",
    "They earn the same, so any trade can be cut into one-day steps. Which steps would you keep?",
    "Add `prices[i] - prices[i - 1]` to the total whenever it is positive."
   ],
   "xp": 35,
   "task": null
  },
  {
   "id": "r3",
   "title": "Cheapest Offer First",
   "idea": "With many open buys, give each sale the cheapest one — and let a min-heap (`heapq`) find it in O(log n) instead of scanning the whole pile.",
   "problem": "You know a list of events in time order. `(\"buy\", x)`: a seller offers one share at x — you may take it. `(\"sell\", y)`: a customer you promised arrives and pays y for one share — you must hand one over. You can hold many shares, and there are always enough earlier offers. Return the largest profit.",
   "practice": {
    "label": "LeetCode 2233 · Maximum Product After K Increments",
    "url": "https://leetcode.com/problems/maximum-product-after-k-increments/"
   },
   "explain": [
    "Give each customer the cheapest offer that is still open. Why that's safe (E05's exchange argument): if a best plan gives this customer a pricier share, swap in the cheapest open one. If a later customer was using it, hand them the pricier share instead: it was also bought before them. Still legal, never more expensive.",
    "The catch: the pile of open offers keeps changing, and `min()` on a list costs O(n) every time. A min-heap keeps the smallest item at `h[0]`: `heapq.heappush(h, x)` adds and `heapq.heappop(h)` removes the smallest, each in O(log n). Only change the list through `heapq` calls."
   ],
   "example": {
    "caption": "`buy 5, buy 2, buy 8, sell 6, buy 3, sell 1, sell 9`",
    "steps": [
     "`buy 5`, `buy 2`, `buy 8`: the heap holds 2, 5, 8, and `h[0]` is 2.",
     "`sell 6`: pop the cheapest, 2. Profit 6 − 2 = 4. Heap: 5, 8.",
     "`buy 3`: the heap holds 3, 5, 8. Print it and you see `[3, 8, 5]`: a heap only promises that `h[0]` is the smallest.",
     "`sell 1`: you must deliver. Pop 3: profit 4 + (1 − 3) = 2. A forced loss, but the smallest one possible.",
     "`sell 9`: pop 5. Profit 2 + (9 − 5) = 6. The offer at 8 is never bought."
    ]
   },
   "code": "import heapq\n\ndef contract_profit(events):\n    open_offers = []        # min-heap of prices you could still buy at\n    profit = 0\n    for kind, price in events:\n        if kind == \"buy\":\n            heapq.heappush(open_offers, price)\n        else:               # a customer must get a share now\n            profit += price - heapq.heappop(open_offers)\n    return profit\n",
   "check": {
    "type": "order",
    "prompt": "Build the loop: put the lines in order and leave out the three impostors.",
    "code": "import heapq\n\ndef contract_profit(events):\n    open_offers = []        # min-heap of prices you could still buy at\n    profit = 0\n    # <- your loop goes here\n    return profit\n",
    "lines": [
     "    for kind, price in events:",
     "        if kind == \"buy\":",
     "            heapq.heappush(open_offers, price)",
     "        else:",
     "            profit += price - heapq.heappop(open_offers)"
    ],
    "distractors": [
     "            open_offers.append(price)",
     "            profit += price - open_offers[0]",
     "            profit += price - min(open_offers)"
    ],
    "explain": "Offers go in with `heappush`; a customer takes the cheapest with `heappop`, which also removes it. `append` skips the heap's bookkeeping, so later pops can return the wrong price. `open_offers[0]` and `min()` only look: the offer stays, and you would sell the same share twice."
   },
   "hints": [
    "For each customer, which open offer should they get? Try swapping a pricier one for the cheapest. Does the plan ever get worse?",
    "Always the cheapest open offer. You need the minimum of a pile that keeps changing — that is exactly a heap's job.",
    "`heapq.heappush(open_offers, price)` for an offer; `profit += price - heapq.heappop(open_offers)` for a customer."
   ],
   "xp": 45,
   "task": null
  },
  {
   "id": "r4",
   "title": "The Undo Ticket",
   "idea": "Never make a sale final: after selling at y, push y back as an undo ticket, so a later customer paying z > y can take that sale over for z − y more.",
   "problem": "Same events as rung 3, but now every customer is optional: skip any you like. The obvious greedy sells whenever the cheapest open offer is below the customer's price. On `buy 1, sell 2, sell 10` it sells at 2 for +1, and the customer paying 10 finds nothing left. The best is 9: skip the 2, sell at 10. Fix the greedy.",
   "practice": {
    "label": "LeetCode 1642 · Furthest Building You Can Reach",
    "url": "https://leetcode.com/problems/furthest-building-you-can-reach/"
   },
   "explain": [
    "After every sale at y, push y onto the heap: an undo ticket. If a later customer pays z and the ticket is the cheapest item, popping it earns z − y. The customer at y is skipped; their share goes to the customer at z.",
    "Why is that allowed? Check the money: (y − x) + (z − y) = z − x. The y's cancel — rung 2's no-op. So every profit the code prints is a real, legal plan. And selling early stops being a mistake: if a better plan kept that share for z, the ticket swaps our sale for theirs. Rung 3's exchange, with an undo button.",
    "E05's attack test passes too: brute force over every plan agrees on hundreds of random markets."
   ],
   "example": {
    "caption": "The trap, then the fix, on `buy 1, sell 2, sell 10`",
    "steps": [
     "Plain greedy: `buy 1` → heap [1]. `sell 2`: 1 < 2, so sell. Profit 1. Heap empty.",
     "`sell 10`: the heap is empty, nothing to sell. Final profit 1. It sold too early.",
     "With tickets: same start, but after selling at 2, push 2. Heap [2].",
     "`sell 10`: the ticket 2 is cheapest and 2 < 10. Pop it: profit 1 + (10 − 2) = 9. Push the new ticket 10.",
     "Read it back: (2 − 1) + (10 − 2) = 10 − 1. The customer at 2 got skipped; the share bought at 1 went to the customer at 10."
    ]
   },
   "code": "import heapq\n\ndef market_profit(events):\n    heap = []         # open offers AND undo tickets; heap[0] is the cheapest\n    profit = 0\n    for kind, price in events:\n        if kind == \"buy\":\n            heapq.heappush(heap, price)\n        elif heap and heap[0] < price:        # selling here beats the cheapest option\n            profit += price - heapq.heappop(heap)\n            heapq.heappush(heap, price)       # undo ticket for this sale\n    return profit\n",
   "check": {
    "type": "table",
    "prompt": "Trace `market_profit` on `buy 4, buy 1, sell 3, sell 6, sell 5`. For each event: the price popped, the cheapest item `heap[0]` afterwards, and the profit so far.",
    "rows": [
     "buy 4",
     "buy 1",
     "sell 3",
     "sell 6",
     "sell 5"
    ],
    "cols": [
     "popped",
     "heap[0] after",
     "profit"
    ],
    "cells": [
     [
      "—",
      "4",
      "0"
     ],
     [
      "—",
      "1",
      "0"
     ],
     [
      null,
      null,
      null
     ],
     [
      null,
      null,
      null
     ],
     [
      null,
      null,
      null
     ]
    ],
    "answer": [
     [
      "—",
      "4",
      "0"
     ],
     [
      "—",
      "1",
      "0"
     ],
     [
      "1",
      "3",
      "2"
     ],
     [
      "3",
      "4",
      "5"
     ],
     [
      "4",
      "5",
      "6"
     ]
    ],
    "explain": "Row 3 sells the share bought at 1 and leaves ticket 3 on top. Row 4 pops that ticket, not offer 4: moving the sale from 3 to 6 earns 3, while selling offer 4 would earn only 2. Row 5 sells offer 4 normally. Final plan: 1 → 6 and 4 → 5, profit 6. The customer at 3 is skipped."
   },
   "hints": [
    "The plain greedy's mistake is permanent: once it sells, it can never change its mind. What if a sale could be taken back later?",
    "Taking back a sale at y and selling to a customer at z instead is worth exactly z − y. Store that option in the heap, at price y.",
    "Right after `profit += price - heapq.heappop(heap)`, add `heapq.heappush(heap, price)`."
   ],
   "xp": 60,
   "task": {
    "prompt": "Write the undo-ticket greedy as a full program. Input: n, then n lines, each `buy x` or `sell y`, in time order. Customers are optional. Print the largest profit.",
    "starter": "import sys\nimport heapq\n\ndef main():\n    data = sys.stdin.read().split()\n    n = int(data[0])\n    heap = []\n    profit = 0\n    for i in range(n):\n        kind, price = data[1 + 2 * i], int(data[2 + 2 * i])\n        # your code: \"buy\" = an offer you may take, \"sell\" = an optional customer\n    print(profit)\n\nmain()\n",
    "tests": [
     {
      "input": "3\nbuy 1\nsell 2\nsell 10\n",
      "output": "9\n"
     },
     {
      "input": "5\nbuy 4\nbuy 1\nsell 3\nsell 6\nsell 5\n",
      "output": "6\n"
     },
     {
      "input": "2\nsell 5\nbuy 1\n",
      "output": "0\n"
     },
     {
      "input": "4\nbuy 3\nbuy 3\nsell 3\nsell 2\n",
      "output": "0\n"
     },
     {
      "input": "6\nbuy 2\nbuy 7\nsell 5\nbuy 1\nsell 9\nsell 4\n",
      "output": "11\n"
     },
     {
      "input": "7\nbuy 6\nsell 8\nbuy 2\nsell 3\nsell 12\nbuy 5\nsell 7\n",
      "output": "14\n"
     }
    ]
   }
  }
 ],
 "final": {
  "assemble": [
   "Every boss day is two rung-4 events at the same price p: first a customer (`sell p`), then an offer (`buy p`). The customer step: if `heap[0] < p`, sell against the cheapest price in the heap (rung 1's idea, rung 3's heap) and push p as an undo ticket (rung 4). The offer step: push p once more, as a possible buy for later days.",
   "Can one day both sell and buy? On paper, yes. But selling and buying at the same price is rung 2's no-op, so that day really does nothing. One move per day: rule kept. The whole loop is five lines."
  ],
  "labels": [
   {
    "rung": "r3",
    "lines": [
     7,
     7
    ],
    "note": "a min-heap of every price you could still buy at"
   },
   {
    "rung": "r1",
    "lines": [
     10,
     11
    ],
    "note": "sell today against the cheapest earlier price"
   },
   {
    "rung": "r4",
    "lines": [
     12,
     12
    ],
    "note": "undo ticket: a later, higher price can take this sale over"
   },
   {
    "rung": "r2",
    "lines": [
     13,
     13
    ],
    "note": "today is also an offer; selling and buying at p on one day is a no-op"
   }
  ],
  "code": "import sys\nimport heapq\n\ndef main():\n    data = sys.stdin.read().split()\n    n = int(data[0])\n    heap = []         # open buys + undo tickets; heap[0] is the cheapest\n    profit = 0\n    for p in map(int, data[1:n + 1]):\n        if heap and heap[0] < p:              # today as a customer\n            profit += p - heapq.heappop(heap)\n            heapq.heappush(heap, p)           # undo ticket for this sale\n        heapq.heappush(heap, p)               # today as an offer\n    print(profit)\n\nmain()\n",
  "complexity": "O(N log N) time: at most three heap operations per day. O(N) memory: the heap grows by exactly one item per day.",
  "pitfalls": [
   "No undo ticket: the plain greedy sells at the first profit and can never take it back. On `1 2 10` it prints 1 instead of 9.",
   "Pushing today's price only once: a day that sold can then never turn into a buy. On `1 4 10 10` you get 9 instead of 15.",
   "Summing every rise (LeetCode 122): that rule holds one share at a time. On `1 2 3 4 5 6` it gives 5, but holding three shares earns 9.",
   "Calling `min()` on a plain list every day: O(N²), about 4.5·10¹⁰ element checks at N = 3·10⁵. Use `heapq`, and read the input in one go with `sys.stdin.read()`."
  ],
  "tests": [
   {
    "input": "2\n3 8\n",
    "output": "5\n",
    "name": "two days, rising"
   },
   {
    "input": "2\n8 3\n",
    "output": "0\n",
    "name": "two days, falling"
   },
   {
    "input": "6\n4 4 4 4 4 4\n",
    "output": "0\n",
    "name": "all prices equal"
   },
   {
    "input": "7\n13 11 8 6 5 3 2\n",
    "output": "0\n",
    "name": "strictly falling"
   },
   {
    "input": "6\n1 2 3 4 5 6\n",
    "output": "9\n",
    "name": "strictly rising (not LC 122!)"
   },
   {
    "input": "3\n1 2 10\n",
    "output": "9\n",
    "name": "the sell-too-early trap"
   },
   {
    "input": "4\n1 4 10 10\n",
    "output": "15\n",
    "name": "two shares at once"
   },
   {
    "input": "9\n1 3 5 7 9 7 5 3 1\n",
    "output": "14\n",
    "name": "mountain"
   },
   {
    "input": "9\n9 7 5 3 1 3 5 7 9\n",
    "output": "14\n",
    "name": "valley"
   },
   {
    "input": "8\n2 9 2 9 2 9 2 9\n",
    "output": "28\n",
    "name": "zigzag"
   },
   {
    "input": "4\n1 1000000 1 1000000\n",
    "output": "1999998\n",
    "name": "extreme prices"
   },
   {
    "input": "12\n13 17 18 1 15 1 9 1 15 19 5 12\n",
    "output": "58\n",
    "name": "random, 12 days"
   },
   {
    "input": "300\n205 486 984 598 778 739 877 238 250 674 432 661 494 791 723 338 725 282 719 233 175 132 480 254 857 598 71 524 755 359 552 78 425 580 19 64 316 859 336 961 513 320 683 383 167 108 533 739 121 627 340 502 90 303 245 675 255 60 582 238 392 933 42 689 458 549 375 557 155 229 802 185 389 728 150 485 293 672 256 467 379 207 278 919 344 235 536 868 918 201 703 821 109 942 940 834 56 520 697 584 757 59 799 361 277 154 296 199 718 713 575 802 356 753 682 549 781 57 477 699 707 367 952 748 325 263 215 905 926 249 822 148 626 810 710 460 488 160 706 10 513 264 862 495 118 308 481 806 646 556 915 188 50 664 14 619 772 682 921 209 7 46 878 220 208 379 618 508 604 887 192 454 174 398 734 494 137 464 791 765 734 427 589 200 850 264 6 7 441 150 811 772 86 387 60 200 620 684 926 519 264 582 955 814 590 319 995 190 135 975 976 7 30 486 960 500 770 825 457 515 330 703 466 596 921 727 810 667 134 713 129 239 330 943 597 983 80 567 801 73 945 422 883 256 998 200 298 800 511 86 217 528 272 195 956 250 26 549 719 206 234 902 831 775 199 441 642 69 191 422 688 134 318 502 648 541 865 952 412 781 308 179 725 926 420 581 888 770 791 435 767 961 9 223 355 997 311 984 458 777\n",
    "output": "73505\n",
    "name": "random, 300 days"
   },
   {
    "input": "2000\n254367 850151 841713 709841 633461 275587 522124 355418 178943 755770 64497 692231 190578 483300 432078 148700 4874 563957 630237 890860 777073 130049 25638 629678 622660 867227 936169 501314 425765 728785 946703 221766 274744 630201 863429 877094 672743 169219 531863 626358 612170 590770 826056 518799 803668 583859 949387 193538 945325 572012 589008 113163 829524 139942 314718 168734 47132 762125 855074 45954 317482 570672 73867 823778 580793 517242 313013 861861 499558 694880 827591 158802 129383 72032 95058 576160 165380 659526 188346 297794 345218 541532 239524 827155 982347 383975 712401 207724 40889 720329 518650 899165 408194 540201 882093 3198 220930 956324 506313 386452 196328 894664 306963 453345 915899 78077 628746 946461 126118 232451 219536 191959 792410 68819 301000 975459 902270 216685 177419 958769 758025 960499 271372 7056 225500 970341 420022 62144 858896 251763 797838 800169 571965 461197 690954 497446 813484 637653 78685 112880 327137 5373 374666 722553 199411 884393 633515 568999 769544 838601 421682 260746 62837 608639 240287 709119 21942 786782 679435 518244 313688 409935 699706 786111 651511 589431 381928 384496 601130 250865 708885 313821 430008 845393 469939 122715 743875 401357 219607 592977 763095 685472 657700 788462 284487 689414 645663 373191 911446 109387 765051 519664 19895 7421 71947 417263 346115 489830 700998 647204 588838 513452 266266 298510 183731 527399 509041 100184 843847 319784 594317 80169 402849 493977 306836 652151 313900 546743 582040 114528 536647 703442 755690 437409 927666 969650 502885 611578 638963 29238 709176 956888 529989 949356 951971 778674 532799 234955 214158 856822 944596 325138 509393 612415 108117 558566 1999 578558 773937 495548 339891 544693 885708 264091 102180 207128 482177 880546 428926 344448 137602 454449 749777 245075 516334 916887 117164 872117 127754 864902 936288 366914 507608 922933 55834 466745 907260 72920 446551 429532 954440 553801 101708 561364 465042 689741 935881 122044 997139 211220 869271 863564 116983 859060 342486 288033 238059 17513 196489 829327 274386 305364 428261 206365 107726 637450 38635 302321 553376 527543 181424 951433 548414 591601 280395 612262 318520 33215 657879 473923 872212 627693 901034 83580 57876 258085 535214 683359 660976 214334 220354 371095 132815 512155 679451 157456 113163 221894 853478 69942 743984 67622 122707 393934 423439 431787 215160 707154 719240 140385 432932 521244 590322 732759 417971 452881 694815 864308 559564 463519 492737 264970 353092 937587 166348 438934 858091 3923 225270 781429 651898 651750 910884 488898 800369 476027 685995 687660 575710 666565 155679 381419 585202 633883 217978 601393 239424 770742 928780 302449 889663 302292 634156 205323 873026 577052 505774 636723 456789 936153 961401 927692 842192 980718 592346 861701 17192 369799 374142 897484 298455 528894 687467 37965 64925 222437 296389 231692 825914 499196 264685 208903 344675 861240 354999 809291 65075 963491 206384 152809 970883 554184 243857 958318 178606 909676 443324 127348 841388 115186 790078 367257 139710 904397 88158 70992 478078 18588 265786 361808 673917 300531 571262 636112 730921 251598 456366 78027 124628 357461 7950 227029 554824 211545 526014 223756 805665 581675 172484 458615 122159 541202 957470 946867 411693 363651 515162 677916 6174 52494 776891 195974 167090 512415 114724 324716 751115 455065 947112 795729 164898 279743 149175 502047 852942 609854 587098 641319 839542 932409 304713 735989 665288 565289 91419 547779 839362 565992 608437 875180 298658 644135 308179 534165 69229 75003 920428 666230 568467 808483 557359 871540 18280 228433 764389 179416 803780 516505 497598 274813 919501 149334 864342 574704 698715 612626 974107 514836 599629 862364 199814 591105 563460 122405 821859 724679 67257 3276 844192 911094 933890 846957 749012 563650 770262 934796 377831 131357 364244 734148 969997 330901 260902 198051 436760 819840 806350 728325 882402 958904 38986 571541 658783 705320 396668 950652 971035 587758 612104 885804 876638 609968 839068 389822 127317 429956 155927 386282 16192 878247 692208 118081 165549 64594 621174 489349 841572 648572 473288 198240 279624 930965 288602 444910 338679 558388 423888 746769 882935 668340 446083 761704 341255 903722 705176 122818 887353 26697 827358 557629 859319 100584 712409 75271 348511 579903 493096 416728 430342 807548 764581 221186 404513 503895 100117 808025 710846 934973 324791 365709 456552 49328 259327 639319 873463 854813 38761 216298 705236 991788 215534 691975 553621 592138 476970 649274 157516 873319 958631 827695 46842 457295 517469 783588 185569 694208 603474 913147 330854 341334 131219 568741 43205 709060 613863 416796 480107 165351 197002 843851 981420 965804 466731 37209 819103 41698 915468 617393 575150 363015 494197 207802 278908 151881 506567 415226 924043 721174 154757 947133 325026 909893 922408 51810 873402 555628 159798 654487 327954 686574 693825 879027 373904 533180 439436 607975 407009 311230 696677 834572 719655 604221 359692 307116 361117 137278 830798 477363 397077 360227 834866 834044 393242 713611 563117 746371 662802 499625 800733 323455 832337 822868 209676 728901 690451 815981 796000 644880 299532 728325 42805 28765 204394 773648 141956 702761 891307 829991 311473 922309 873426 983113 443175 485128 972523 622415 48390 461573 238852 797085 321196 298824 216943 702693 508571 83335 56157 851641 684442 414929 110845 429872 97646 894190 682459 71792 669281 714696 458924 86042 941489 112931 207830 772675 494117 461461 288174 324620 713443 878019 842726 112063 319473 686454 540230 922735 56514 529976 798869 802240 106531 650859 992148 189630 356500 930454 520000 819890 393389 360324 799006 71090 190986 498387 50235 494269 24670 304462 327261 715999 557764 131754 948367 304207 348735 617632 268658 250789 894059 755261 531261 117687 769033 104958 35038 174421 252262 283028 834822 844082 920577 914593 114809 678475 685952 599405 928416 621805 80502 894229 500465 60504 147629 669478 94996 463370 31194 441110 110954 416289 401424 481623 536709 911839 538133 539391 955537 604439 963420 177278 220048 667054 995256 9204 399776 518546 775369 171131 310996 543905 890404 327452 32858 813388 644118 118203 946099 385844 560763 859300 48508 512047 159362 187323 804723 276322 266735 236086 491959 716771 540006 566485 18314 72683 544941 139400 476298 284615 327920 606796 116862 446099 439174 279208 345416 359069 915239 40982 349101 167849 382807 729466 54619 261098 136651 544954 3077 80811 941608 527337 154008 487946 733847 855004 988516 624737 682404 149702 969655 837833 197090 266946 134182 237120 618313 193068 436752 936499 36363 499705 417521 152277 971881 336640 17350 153530 349245 278064 355155 579327 389225 409026 621399 726486 434275 777264 251766 940755 432542 401043 584391 862501 876897 19318 950976 837291 661617 40773 959925 584893 107480 237889 9011 167835 438083 687481 885256 92752 145668 111817 479147 645578 277435 738250 386962 242029 171147 622064 884379 354453 500372 258991 632625 755939 899068 452704 940404 266193 47000 585644 332717 323329 52836 508456 685973 244925 780344 426951 619886 563901 41802 821903 149424 270673 764456 877979 1404 36342 514831 707971 246922 722636 188132 509206 86551 596809 567376 571699 893986 667691 801883 445117 288959 432282 250704 897656 696372 485781 203950 283267 532892 284146 491382 272316 503206 108136 776393 503858 606946 599012 887361 698756 17320 644941 619515 372228 53685 741032 436483 824941 102685 403581 104635 233674 592599 599704 511663 181067 834611 666719 920491 502686 216655 397321 839371 942340 699347 155800 550690 891510 303254 340601 23119 408694 934076 61059 152479 576198 640299 440373 614440 435074 25791 209302 247931 4104 483755 579605 168958 587574 54119 639339 426945 730423 384475 951330 859682 984429 280847 481757 182404 875044 896046 880560 966082 50001 646079 465758 23755 827922 945742 650181 34049 590995 314725 891399 464372 184685 861657 893418 830576 307730 268449 183478 941059 355266 116533 104840 539467 645950 298201 887395 817669 56590 27265 682529 138962 50228 142294 869042 844439 115093 989606 545935 70555 838944 600985 521981 39583 435402 108857 423523 96941 228549 380605 311383 940412 900581 862303 809768 607955 632375 263725 461472 673090 87402 26750 450394 206399 20770 713811 726727 524742 842044 300870 254258 609523 493300 106164 940439 605286 677948 425387 762103 581599 176175 365269 349214 777162 589132 930668 936705 744555 123425 143984 943453 537301 145641 303606 5013 526007 822994 109799 888567 897318 278751 40880 530574 58897 212707 709229 451412 469515 33178 662411 918178 19440 244568 481371 409188 356778 181993 474739 549839 57380 144767 698818 301232 713745 436537 968866 164181 730287 276761 837262 577252 524977 799123 440259 25401 714523 70550 246747 16432 459857 375410 421894 186935 330168 281626 558922 797826 496175 948749 553138 488113 889324 44018 879681 751127 184536 610211 436628 309066 574249 278822 46065 144643 538536 160786 541900 86751 368609 189597 171119 288493 442718 252949 923728 829708 477558 7966 128234 650900 617236 224639 706065 516957 88320 133074 890094 943349 240956 160706 346303 935044 101740 195338 83951 906509 292598 766296 977976 965803 435038 371738 144630 277416 675298 423791 671672 23247 273131 806035 581582 76902 958669 762585 720569 404941 377823 423061 642370 422965 977410 891552 214295 39670 207748 548930 715298 139394 553649 569936 867858 104001 394297 10664 968792 785665 901389 674512 939339 472114 411995 492377 234760 949077 536746 918968 411527 275514 175057 168684 496198 801401 194751 588850 601477 71079 20208 94472 49379 712113 697682 294141 920303 282060 69528 729261 527894 698845 473328 189737 584903 42958 21131 806760 198043 145493 938620 709425 148829 672454 616941 15819 140366 846124 508376 453744 163751 66568 393287 532126 364025 164322 39488 840606 466665 200043 125888 582917 870221 758705 426196 27678 90221 343640 784269 752725 125709 211964 746906 543056 348532 687635 26740 823471 833352 689271 723722 604049 971214 708384 458303 387525 594569 3465 592469 742563 982771 743457 3284 75369 235145 430640 359540 58965 205706 997031 713996 673351 352380 587002 827217 53783 32128 982687 284038 758800 788182 335663 667791 381251 507060 561199 717047 971191 3841 767673 578430 507813 577128 24160 496165 473361 814553 658970 178392 717235 72792 440094 749601 579581 180450 156176 148438 498916 896650 308192 127836 531019 4696 543569 935294 766705 179795 443897 409832 912924 272843 538341 798763 232256 582235 24472 690019 121927 920637 426937 656255 434548 500398 423389 232023 99341 441876 803437 252107 889404 534181 244475 37529 899072 230498 855478 905319 953380 182715 664218 260412 548199 58671 46390 581267 371448 998587 91354 807502 411909 977224 493814 49277 39276 663239 813839 633584 464809 18820 857234 391156 559798 267089 556026 476426 970571 345396 552700 33670 464551 716952 387459 940872 435535 854079 505548 811628 839411 425698 880426 27112 682454 966300 377413 941671 495774 974447 840943 783803 674397 334911 572695 806632 150443 415081 589757 222422 629030 408388 410239 77565 174001 732776 641490 952845 268152 301285 48812 835050 581566 973703 681216 537814 717108 781277 146289 660507 282033 430337 790565 945652 359499 917837 270924 17155 859795 437570 302171 120180 954802 424385 769078 283932 611935 396459 636876 978729 694446 260173 312480 737357 94872 475343 480949 13720 898201 704887 922204 878206 217312 969242 20889 396539 833769 765408 162483 719072 112713 481977 43272 427643 331823 218289 935957 285169 501630 295643 568066 410370 188713 395037 155801 391574 501044 25952 525417 939968 976702 137388 104836 809232 63328 153788 664558 525935 482346 337080 255977 641222 551344 981105 418944 53618 779899 93497 111404 245680 111923 507461 925138 20413 673325 958633 725037 634004 688995 886936 499605 83140 302039 465754 823865 291603 23160 77840 630658 972633 984893 167108 62897 940462 687457 43273 284440 23295 95102 700276 827126 80024 851433 471358 42726 460795 980727 642904 200712 143509 472354 367964 200876 578030 911554 151714 146381 82747 886104 833251 306681 870137 321735 730789 30159 806633 711564 329745 828834 386228 732372 623789 305580 283306 522410 97156 384635 499520 838463 458672 567575 834606 356579 944901 983923 858002 546255 799313 77454 105626 996590 267341 638961 643161 162972 978234 873242 94307 997806 486463 263004 381991 775633 59969 695991 656229 677968 651290 561358 317473 436838 859740 93390 493317 8824 60648 892048 793684 906468 93316 383757 698324 216715 844578 520939 854815 788201 852177 698554 432356 357555 321384 894151 143342 665241 432400 828117 557031 541405 922545 291190 751311 799079 626056 195277 415412 821052 806802 266759 961530 655595 34744 307275 200986 417688 708204 516793 804469 292323 401671 446838 761709 599869 729091 190369 574634 500284 73277 679035 391755 919957 245517 853761 17329 685295 122937 595812 611726 570812 495116 249797 110682 763782 897009 771710 351230 918846 107005 407132 206531 221882 316216 566961 164203 595029 395073 865868 937927 172346 540404 931568 937699 651017 854555 132599 58785 9198 422145 103498 4761 544864 309883 928691 508557 836811 35701 147008 639871 447771 126336 550809 594043 866145 903632 424025 123257 310016 819355 454125 227163 620932 585270 435246 216693 534117 741507 673860 790449 968018 155977 862502 454398 163064 203736 822350 866546 951267 337399 642606 176379 442017 276359 335581 489261 819099 794072 156707 81458 856134 324065 352528 63491 692628 447717 846537 175346 827922 714323 875276 306581 718588 108650 445800 744288 991435 163595 114647 834433 713257 942859 403515 402525 858351 498712 30541 731791 854208 286812 165177 597383 277530 446401 163480 794100 157936 709579 892987 377210 124869 26852 853111 799687 418177\n",
    "output": "497411901\n",
    "name": "random, 2000 days, big prices"
   },
   {
    "input": "4500\n1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000 1 1 1 1000000 1000000 1000000\n",
    "output": "2249997750\n",
    "name": "saw-tooth, answer above 2^31"
   },
   {
    "input": "12000\n7 61 4 1 48 41 29 76 17 56 37 33 34 49 50 89 87 76 81 2 29 85 36 16 48 19 18 78 19 67 95 36 81 27 18 58 68 11 40 49 24 21 27 29 9 17 15 1 15 99 18 52 4 63 85 72 80 31 47 55 5 84 39 58 73 37 3 45 88 7 41 25 2 64 24 66 72 75 21 16 94 70 56 71 1 24 2 95 68 50 19 98 59 84 42 81 92 69 96 74 24 2 83 28 86 70 75 31 32 34 88 53 62 93 5 60 79 82 18 77 15 56 85 63 31 79 40 8 61 20 44 62 61 12 96 55 70 5 56 62 34 39 20 6 33 83 70 52 85 80 87 12 96 20 59 63 20 93 81 45 59 60 15 80 29 18 38 88 50 28 74 58 18 71 92 32 63 10 79 41 78 97 43 93 26 2 57 99 19 1 49 11 77 30 95 89 96 10 65 77 73 80 82 96 91 47 75 64 63 2 62 65 72 60 90 78 44 19 13 88 26 48 62 92 78 48 33 44 63 24 2 36 59 51 78 84 74 87 5 44 16 15 78 27 65 36 66 69 92 77 45 64 36 85 87 28 89 73 57 37 63 47 60 22 30 30 94 62 13 21 2 69 80 59 66 69 6 88 3 42 54 15 40 28 86 79 24 91 32 74 87 54 5 44 1 20 14 5 58 21 83 3 18 16 97 14 77 39 51 84 35 27 23 89 72 97 48 28 2 57 14 34 92 11 55 78 24 88 45 99 9 95 72 91 87 18 4 43 88 31 6 97 85 16 85 5 44 26 96 32 68 32 70 59 48 9 17 9 79 65 88 4 65 87 6 53 98 85 72 32 97 26 28 59 93 97 2 89 62 9 36 18 57 2 76 62 90 68 61 38 88 47 27 84 7 69 10 38 42 94 40 96 66 44 42 92 54 89 85 94 54 95 61 27 8 8 88 90 65 78 93 73 56 4 5 59 64 12 90 88 68 46 25 13 37 45 31 28 22 35 61 3 92 19 38 98 43 39 38 30 94 78 68 40 18 96 77 64 35 20 65 64 44 3 45 38 29 67 6 84 60 8 28 73 42 88 46 89 46 37 58 31 13 76 86 46 41 29 80 47 38 29 31 23 91 55 86 82 4 36 11 86 51 46 98 82 14 13 64 54 35 50 81 56 95 58 28 95 26 83 17 69 15 31 40 12 90 62 14 15 13 67 68 92 28 75 6 99 65 72 4 15 82 2 98 36 37 39 33 85 32 69 75 28 11 2 72 71 14 91 41 98 94 39 57 60 63 15 2 47 60 11 56 34 13 34 93 18 14 38 95 11 7 70 8 65 46 41 78 3 96 82 7 23 76 98 50 24 63 2 1 83 88 54 71 73 98 59 5 4 7 51 77 67 91 63 58 45 65 48 69 48 84 83 46 55 19 56 64 88 92 68 18 17 18 26 30 77 87 19 53 13 7 91 78 85 70 30 50 25 35 56 68 51 18 75 93 53 85 30 24 86 89 20 13 25 26 1 61 42 85 64 90 6 23 18 52 77 72 82 77 73 3 37 16 23 77 32 8 39 42 33 14 65 88 32 21 48 1 39 14 31 10 63 10 40 10 33 47 37 19 12 48 43 52 42 23 41 42 53 82 29 88 69 66 74 80 40 60 20 39 16 59 59 93 69 73 95 12 21 1 11 59 73 79 82 65 81 2 37 69 69 16 90 87 12 3 84 57 25 28 37 67 4 56 75 27 92 24 15 4 7 65 35 16 47 61 74 58 77 90 44 74 53 10 72 31 77 15 3 72 28 97 60 75 3 4 72 26 9 78 54 11 25 84 36 12 1 97 39 35 36 66 12 85 33 75 42 60 88 39 45 2 11 42 82 43 89 89 38 90 20 21 5 77 83 45 28 85 12 4 32 34 55 68 21 9 82 94 56 97 50 2 32 3 69 54 68 6 74 48 63 6 89 24 57 34 73 76 66 24 85 75 19 12 31 81 57 92 32 41 55 57 59 11 87 23 92 86 74 90 54 67 27 69 54 5 67 3 2 77 44 47 37 5 93 9 94 62 3 90 56 25 61 25 2 72 50 84 57 74 46 75 60 32 1 5 24 39 40 30 64 55 52 74 38 2 44 68 55 12 73 43 90 46 37 12 15 56 27 32 9 66 36 89 52 77 14 82 17 28 28 86 73 36 69 76 74 71 50 26 29 69 60 29 30 20 56 19 26 17 15 71 17 66 35 13 97 59 42 4 11 76 75 55 10 97 42 50 83 87 37 40 48 79 20 95 79 21 10 98 77 94 27 76 87 13 69 43 44 72 97 58 69 6 22 35 48 7 79 3 46 29 93 30 11 17 20 77 21 9 43 37 76 30 20 83 80 83 46 98 57 65 67 48 11 9 3 48 19 68 28 97 46 78 30 18 99 15 52 1 3 18 44 69 69 95 9 1 73 45 87 63 87 4 45 11 52 19 97 40 84 25 6 51 14 94 57 57 14 62 37 35 50 97 49 2 54 47 98 8 69 86 13 79 16 1 69 49 71 53 87 19 69 56 22 2 79 44 70 25 89 48 89 28 6 6 85 83 19 76 22 56 39 2 82 13 6 85 20 53 86 88 64 99 10 44 78 33 93 25 65 43 47 74 27 18 84 18 87 57 44 75 70 87 77 77 65 56 38 55 34 70 89 83 10 47 9 96 17 81 17 95 88 88 33 61 66 2 73 5 51 77 11 93 32 32 43 54 40 63 42 38 59 32 20 92 66 25 14 89 91 14 68 47 61 62 54 53 33 16 5 16 74 13 72 3 17 85 4 11 38 56 88 47 92 74 67 89 61 33 33 84 66 55 84 65 82 42 43 87 37 80 29 35 79 65 22 8 45 97 73 53 48 43 49 81 70 77 56 8 60 86 49 81 88 79 50 36 71 25 4 70 38 71 96 40 93 3 42 57 34 23 67 68 46 69 6 5 46 55 83 37 17 85 48 67 77 8 32 7 20 59 82 53 33 47 64 6 46 87 94 39 92 34 48 43 66 71 32 72 64 97 59 99 29 24 88 31 32 26 59 82 58 75 17 33 43 83 85 9 14 99 17 12 70 76 44 96 12 88 30 40 4 51 33 89 31 43 67 80 62 96 72 98 15 96 31 80 2 92 49 52 76 95 75 50 54 87 50 30 45 85 24 37 84 2 84 63 68 82 7 99 68 75 22 18 13 70 37 72 53 84 69 55 67 21 17 35 78 69 60 98 74 18 2 95 3 62 74 65 18 99 28 60 25 18 2 57 29 20 82 94 88 43 31 8 24 67 62 88 95 53 81 31 6 35 80 73 56 26 97 3 43 79 42 39 16 21 24 84 61 55 66 9 70 91 26 79 13 66 12 19 26 73 96 6 22 6 1 25 45 8 42 53 4 36 6 32 73 31 37 56 23 84 15 83 18 47 33 67 47 83 12 87 11 95 63 94 16 54 83 49 12 35 34 33 23 40 70 79 62 68 85 79 83 14 64 60 85 86 95 20 86 71 70 10 38 96 27 49 51 72 15 95 23 98 33 18 41 88 88 69 82 90 24 23 70 64 51 59 80 16 65 41 73 12 46 61 31 26 78 35 16 5 96 87 72 16 81 93 25 62 77 25 20 28 51 31 75 3 61 39 92 3 4 33 21 97 34 66 5 38 11 31 24 58 79 83 33 21 70 86 53 93 42 73 22 98 80 14 26 74 59 19 29 41 12 49 12 2 50 18 46 2 17 82 13 58 56 57 47 88 70 14 88 22 64 95 43 50 62 69 75 3 53 16 61 30 81 46 81 26 96 43 82 15 42 99 97 23 93 86 81 44 79 28 34 61 29 97 86 67 18 45 9 66 59 51 89 36 88 34 97 36 28 67 87 7 50 14 94 82 51 37 8 3 70 16 93 98 88 38 59 71 93 52 43 49 99 53 26 33 72 31 17 66 47 39 32 57 47 8 47 57 49 81 19 20 90 23 10 37 18 30 93 82 99 68 53 39 37 27 19 82 61 10 16 5 37 12 43 99 99 53 16 64 31 3 16 3 67 51 56 28 27 68 25 41 50 30 28 33 39 36 50 15 4 43 62 19 15 26 50 73 85 74 99 23 71 11 19 18 56 72 70 26 79 58 52 66 38 49 38 59 16 84 96 88 50 83 18 8 31 1 23 82 7 34 96 85 96 17 88 52 63 27 97 43 58 51 95 89 54 57 3 49 84 59 41 34 76 97 74 21 5 37 53 89 44 86 4 55 68 49 11 90 72 78 12 29 12 18 37 20 80 88 60 70 68 22 33 27 16 91 22 52 99 23 69 75 73 29 29 21 36 43 54 65 97 64 81 63 77 7 13 24 74 61 79 10 42 32 7 19 47 44 48 45 86 13 89 13 38 30 93 31 56 19 56 59 71 89 25 19 73 45 7 87 86 90 71 53 58 5 54 80 98 47 3 96 30 4 28 37 84 23 18 79 38 96 11 39 73 86 87 38 53 99 4 22 79 30 47 41 4 47 25 90 33 56 4 64 24 88 41 39 20 92 93 34 42 28 17 89 51 62 77 75 93 56 92 28 48 76 9 38 28 76 82 44 76 27 77 35 55 69 52 31 95 79 43 84 2 4 58 52 8 93 92 48 27 25 39 97 26 83 78 17 55 94 36 8 69 88 24 52 36 45 19 41 45 40 55 59 19 15 21 44 56 37 37 45 95 15 95 35 53 16 60 33 8 66 57 33 51 83 16 72 14 61 1 33 20 22 50 88 74 2 86 77 47 98 98 84 20 73 55 97 80 1 28 57 33 28 92 61 91 23 32 41 60 39 89 6 4 24 34 77 4 96 12 20 71 35 22 19 73 59 3 15 51 68 50 76 35 43 48 37 24 64 84 15 22 92 49 20 31 18 91 18 44 81 61 85 23 48 37 57 4 81 77 99 14 23 72 19 91 55 8 62 98 99 79 46 5 65 38 91 41 24 49 52 20 65 87 92 43 23 47 28 29 72 13 99 64 15 61 95 57 77 12 24 81 29 28 24 4 53 90 22 47 23 80 39 12 3 41 73 67 67 11 58 3 34 12 13 73 57 87 25 76 74 49 20 11 3 90 5 46 8 35 80 76 5 99 26 2 63 13 89 22 89 45 4 63 35 69 50 54 62 85 16 59 34 28 98 69 62 72 20 92 48 85 92 92 52 66 68 14 3 85 79 76 47 30 11 4 46 1 92 96 71 19 92 75 87 92 96 54 25 57 57 26 8 70 98 45 32 4 84 29 37 51 77 5 29 49 53 82 33 13 22 83 89 7 84 33 94 86 50 46 84 31 96 5 93 40 86 96 13 39 41 84 73 46 78 42 72 66 28 89 86 99 69 1 61 77 47 48 69 9 53 13 24 17 41 45 43 57 61 85 10 45 39 28 35 42 55 19 60 11 29 28 98 70 78 7 6 89 3 43 7 56 58 69 79 20 81 34 51 61 32 73 60 47 38 90 20 23 99 51 96 92 78 75 49 74 95 52 42 56 30 62 50 3 80 76 90 65 72 6 53 94 92 2 73 60 41 56 42 86 85 45 45 87 67 49 68 72 21 2 75 38 66 73 60 1 91 1 13 53 97 2 61 29 9 2 80 13 57 92 72 42 22 83 92 96 27 51 3 63 94 27 29 97 66 36 28 94 3 1 37 75 76 11 75 45 31 14 6 20 62 85 82 52 46 92 35 54 7 13 73 80 32 72 88 92 10 32 53 7 53 75 54 92 21 86 48 18 84 93 42 90 12 12 96 62 75 92 79 39 7 50 92 13 89 96 85 54 96 61 88 3 31 25 40 36 90 29 99 49 80 72 71 66 64 76 10 96 35 66 77 69 17 13 4 3 46 28 89 8 81 70 93 65 5 67 12 97 14 78 32 48 10 88 45 38 96 77 92 12 95 11 19 14 43 37 59 7 29 42 49 90 47 62 40 34 44 79 61 15 77 96 22 35 70 11 96 20 6 32 33 86 75 55 75 19 67 55 59 28 76 10 83 36 42 25 99 73 85 62 24 99 18 29 75 10 31 50 82 10 84 53 31 10 85 61 63 55 99 23 58 83 77 84 33 38 73 66 8 14 1 4 4 90 95 54 78 94 10 82 9 31 50 72 87 4 9 20 90 5 84 91 6 20 88 92 30 99 71 7 23 63 1 50 86 14 87 20 14 25 27 18 73 84 56 84 84 95 21 64 84 65 23 76 4 88 87 17 34 30 71 49 12 53 12 80 15 77 48 88 57 77 18 75 48 20 26 2 1 14 77 71 82 76 1 89 91 29 6 70 97 27 86 29 86 98 89 6 68 9 19 45 68 58 42 89 18 79 69 5 95 98 95 13 38 5 66 3 31 5 71 74 72 2 1 4 8 90 65 57 10 91 3 8 46 17 75 41 57 35 66 41 68 97 90 28 91 41 67 91 63 3 24 75 71 66 96 74 98 43 95 57 23 77 35 92 89 16 2 56 1 65 75 21 52 55 1 96 14 96 85 35 43 70 98 33 43 27 81 86 90 17 91 79 11 57 20 97 39 95 56 22 10 22 99 82 63 70 67 57 42 46 81 42 4 12 91 3 4 9 25 5 73 42 84 18 96 53 64 68 98 55 41 11 46 49 94 97 22 5 5 14 91 60 5 33 27 98 15 37 29 4 65 76 62 96 22 14 12 19 82 55 63 37 4 76 96 45 50 48 84 44 13 18 29 55 92 78 99 73 72 37 98 83 59 28 71 27 42 50 2 80 82 42 8 74 4 67 51 22 34 22 99 9 79 3 48 75 8 90 71 40 77 17 49 35 18 70 47 37 75 39 1 5 83 69 94 91 89 87 8 62 54 77 28 87 22 20 44 99 16 87 45 6 67 20 83 9 44 39 96 13 41 48 32 9 33 37 70 33 15 88 1 73 32 1 86 26 92 36 58 70 89 93 90 97 18 33 8 59 53 26 92 58 95 79 17 76 14 17 62 90 89 8 84 96 94 78 27 55 19 23 68 49 72 26 36 39 88 37 64 56 46 3 41 89 53 79 51 27 48 99 86 15 67 32 37 59 7 84 65 8 47 23 42 40 66 9 16 89 4 82 33 46 37 56 57 57 81 34 13 14 13 7 96 75 57 73 52 10 11 21 25 15 70 12 6 86 58 10 99 66 36 40 85 97 60 48 65 85 38 93 40 33 54 69 23 47 24 88 48 86 90 11 61 32 52 22 40 72 56 60 82 90 87 57 55 40 67 17 99 69 58 86 74 37 58 27 20 26 85 42 65 74 74 42 6 3 53 54 66 75 94 9 99 10 6 45 2 59 48 91 47 29 7 34 61 59 28 46 30 71 50 81 7 40 47 66 46 89 38 10 79 74 37 12 50 98 13 59 15 97 1 68 59 35 1 54 65 42 72 42 30 85 5 89 21 23 88 35 73 18 73 58 74 51 84 90 82 54 73 79 82 54 38 2 26 84 60 78 36 37 28 57 14 13 24 36 67 49 76 74 33 69 95 15 44 98 17 14 40 35 18 44 86 46 11 75 42 64 59 43 7 11 15 55 70 86 19 77 22 33 47 77 20 13 53 8 36 77 62 92 30 13 55 53 1 90 56 98 20 21 19 44 68 26 48 43 42 33 77 32 39 37 97 60 58 66 20 67 34 58 41 78 62 33 39 50 97 41 54 84 57 62 26 75 15 52 55 20 48 4 88 1 20 92 9 74 53 52 90 32 52 68 1 71 2 78 59 83 57 87 59 71 67 50 20 37 57 6 97 50 33 22 82 7 18 50 32 34 69 22 30 17 97 71 37 30 35 15 84 26 32 98 16 24 34 76 40 69 83 90 26 94 14 92 26 35 21 99 66 88 61 9 79 99 61 48 55 32 14 13 95 64 86 95 68 53 29 99 21 48 68 94 23 47 41 21 24 30 42 95 8 91 13 75 1 37 35 1 26 67 77 52 24 55 31 69 68 5 6 48 76 86 84 96 84 99 25 2 4 53 35 79 77 27 83 65 33 38 1 46 67 41 68 27 19 43 51 96 95 88 28 97 30 32 53 32 33 17 96 88 49 75 6 48 80 7 44 18 84 16 44 30 83 83 10 12 75 73 59 65 92 23 29 91 55 60 18 48 50 27 83 36 40 24 8 48 68 36 22 68 71 40 25 18 24 62 64 21 54 81 23 82 20 19 34 30 42 25 48 37 2 22 99 80 24 26 50 27 45 60 58 9 3 8 88 58 99 61 27 90 39 99 29 82 97 19 45 63 7 67 6 71 12 49 6 68 80 26 7 70 18 1 58 27 68 56 1 51 20 27 67 23 84 36 91 25 85 16 2 15 88 49 83 7 31 77 58 66 19 93 99 59 8 77 18 33 37 20 75 12 4 85 68 7 50 62 44 65 21 68 74 94 9 97 47 86 97 57 99 11 65 72 12 7 68 62 84 47 25 91 80 67 4 89 20 65 52 29 27 59 48 75 72 58 27 32 10 76 54 96 5 93 86 15 73 72 22 40 90 65 67 99 82 17 16 15 98 25 51 95 76 6 49 20 99 27 31 55 15 62 4 39 68 45 32 96 92 74 40 91 90 68 93 83 8 69 19 60 40 75 41 88 89 89 50 91 98 58 31 32 7 35 81 18 13 35 61 28 13 79 83 28 53 40 20 21 20 80 67 55 90 91 81 56 29 75 15 83 55 4 84 13 45 43 82 67 91 52 77 96 65 80 25 34 98 66 9 86 44 14 78 7 62 5 93 43 97 22 2 52 42 75 8 27 51 56 35 20 26 25 5 81 38 28 4 47 33 24 80 82 61 76 57 69 52 62 29 18 87 17 57 35 66 24 27 65 9 17 97 19 93 14 40 15 11 12 81 44 29 31 38 7 69 27 93 63 2 34 38 24 48 13 85 89 99 51 14 57 74 68 85 35 52 5 48 60 38 72 61 96 22 43 53 81 81 79 38 84 38 53 52 12 98 77 4 66 13 95 64 26 66 91 21 67 54 7 73 40 16 84 12 58 49 5 66 78 97 29 61 92 16 74 63 51 90 90 23 34 98 32 19 34 27 79 8 88 5 10 84 54 82 88 69 53 60 43 36 14 49 68 45 63 87 55 95 10 2 39 22 77 44 79 43 63 15 39 56 77 38 17 54 30 14 54 96 77 37 36 37 22 93 44 97 26 99 68 47 18 94 62 19 63 93 25 31 48 90 65 67 44 96 25 72 81 98 60 50 59 78 27 8 23 57 10 19 93 4 43 11 95 20 42 6 34 6 51 84 98 14 50 56 25 55 88 60 35 64 20 55 27 73 31 57 24 87 4 87 52 34 40 73 51 65 54 56 29 3 8 75 5 82 79 77 30 73 59 29 33 56 92 36 8 36 22 77 73 87 17 19 58 75 51 58 53 62 22 40 40 14 82 79 83 76 15 10 90 25 54 43 4 21 43 68 24 55 47 31 39 57 87 21 34 79 50 18 34 69 30 8 58 19 61 65 67 32 50 85 91 75 53 26 46 61 67 32 81 46 67 84 16 50 28 92 80 23 72 65 94 39 19 33 72 57 99 89 84 90 69 25 13 55 48 51 92 46 77 27 85 96 85 44 4 63 33 91 15 44 11 30 21 77 69 68 4 70 16 58 80 15 7 20 70 41 84 5 78 28 82 89 3 39 70 91 56 20 19 91 91 3 92 86 4 95 53 77 79 40 88 52 3 51 43 27 61 90 78 26 40 48 34 32 10 31 53 55 60 82 26 4 22 83 49 26 95 24 9 49 16 41 37 93 72 68 4 51 79 94 36 9 81 34 96 75 18 15 90 36 90 37 75 84 32 97 64 53 92 35 74 11 11 48 66 33 10 86 31 98 12 46 1 39 70 97 43 54 35 78 48 60 67 73 14 44 76 79 33 57 51 81 94 99 27 96 58 63 62 42 35 52 83 25 75 70 98 9 61 70 2 26 91 26 14 85 67 66 6 54 26 95 4 86 17 56 22 59 23 94 98 92 22 14 45 81 71 97 75 51 11 72 20 17 72 28 55 8 70 13 40 92 41 21 77 6 30 71 84 87 5 8 60 29 85 40 73 35 13 80 19 47 81 14 49 27 96 48 27 62 27 57 10 59 63 85 32 84 33 82 55 28 78 51 60 84 49 89 4 90 36 89 48 16 88 92 39 37 55 79 75 87 22 84 64 63 80 41 50 32 8 32 7 38 36 89 37 97 68 75 59 29 14 1 84 82 62 68 13 44 79 58 47 29 64 54 31 45 77 21 97 57 23 83 36 64 57 20 81 64 97 16 41 11 74 1 33 56 39 96 61 93 37 32 79 25 9 59 80 37 72 34 54 88 41 47 7 46 99 85 56 58 9 50 63 99 57 59 52 2 45 32 90 45 17 10 53 68 84 55 49 41 92 27 9 57 99 66 73 78 42 45 92 19 69 15 26 22 90 99 18 16 9 81 84 40 14 85 81 99 8 92 5 43 20 4 20 86 27 17 17 65 62 17 26 83 89 59 47 21 7 23 63 23 58 7 77 53 79 29 4 15 79 38 27 24 51 24 61 80 35 99 20 84 90 81 23 6 27 15 84 54 7 47 12 53 61 63 23 54 97 81 76 7 63 32 27 80 91 55 78 17 56 84 96 51 83 89 88 51 40 20 79 35 36 62 91 86 91 25 77 67 90 96 21 88 36 67 84 79 66 45 97 34 2 74 71 15 33 93 22 74 49 5 10 73 7 79 7 46 89 60 13 15 93 85 16 82 74 5 67 24 56 43 46 94 46 65 27 8 27 47 51 86 27 86 63 45 61 61 57 12 4 75 13 79 83 60 25 87 69 20 93 30 44 37 4 47 17 51 23 4 3 38 22 88 2 86 93 6 11 6 68 96 84 54 32 51 73 87 27 47 56 70 4 60 31 69 72 31 76 50 33 65 58 96 83 65 94 63 97 89 14 81 13 14 11 29 41 92 67 70 63 26 44 70 15 58 33 15 3 62 37 92 75 72 9 65 60 10 2 27 6 18 47 3 2 22 84 8 10 93 30 2 44 42 92 3 57 12 46 5 44 68 28 80 32 74 23 58 34 26 19 92 27 6 33 32 70 62 63 62 49 62 57 61 63 55 63 16 41 73 24 71 65 26 44 34 66 47 99 18 65 72 82 89 26 37 87 90 69 83 40 16 83 47 53 21 78 72 68 1 44 4 38 48 81 28 2 58 65 45 59 91 13 12 31 27 9 40 77 54 67 89 36 83 65 41 75 46 1 59 88 37 76 6 96 50 60 68 48 75 42 70 27 17 54 35 64 21 98 80 87 56 33 42 69 20 48 97 36 50 24 79 22 76 90 35 31 38 71 14 25 87 22 12 9 41 68 74 14 57 16 62 70 4 30 94 37 70 20 90 80 33 24 98 12 68 9 5 6 49 67 79 49 19 70 68 45 72 22 84 77 36 13 83 65 48 52 49 63 96 25 14 35 12 2 1 42 68 18 19 24 93 62 36 66 13 98 49 39 57 93 81 60 3 61 24 81 45 5 77 13 19 84 75 23 3 24 11 24 53 60 42 32 20 70 74 70 76 23 67 80 78 97 19 73 62 38 12 82 9 18 85 48 51 31 34 82 97 8 90 90 92 77 27 6 59 58 91 90 33 66 86 87 44 5 92 59 30 56 45 82 30 16 57 18 62 14 94 20 29 20 29 83 85 74 64 3 77 87 98 23 20 86 18 11 65 14 55 10 88 22 2 94 71 43 5 57 30 56 74 83 66 80 12 49 27 67 56 85 61 91 1 25 42 19 24 47 27 2 47 48 98 87 49 34 21 47 30 28 64 96 35 59 66 23 5 61 64 94 50 59 79 44 77 98 91 17 53 96 20 59 23 3 10 69 30 21 49 57 50 28 63 12 50 35 70 24 20 28 44 32 28 66 18 6 58 54 50 9 4 30 6 94 14 69 70 13 15 14 54 96 36 77 31 22 29 24 91 21 89 88 14 45 52 18 57 95 21 29 33 51 2 15 35 66 90 78 88 29 77 77 60 72 62 82 12 68 15 9 13 64 20 55 27 44 1 83 94 91 56 18 99 75 58 52 6 3 74 75 35 12 31 92 32 74 72 71 19 96 52 97 33 6 25 35 11 62 29 69 95 83 55 57 17 84 51 24 26 51 85 94 1 22 98 87 33 35 89 21 16 29 88 35 32 24 68 71 11 99 49 98 76 47 86 96 49 49 60 19 79 37 19 75 86 91 85 3 67 93 48 25 66 40 18 41 15 27 13 71 3 98 47 17 64 38 86 92 49 2 51 41 29 4 4 69 52 77 96 82 71 61 53 81 20 97 62 31 14 24 77 57 96 94 53 35 57 26 90 56 75 20 90 41 65 99 41 40 82 15 28 9 42 67 67 21 40 83 26 72 18 58 51 1 39 66 70 97 65 22 41 69 85 7 75 54 51 93 22 28 42 42 41 65 92 26 74 4 91 14 3 54 76 13 87 13 45 94 53 46 35 13 45 13 85 6 16 90 47 23 71 31 27 18 13 33 49 11 16 36 50 53 40 63 23 65 72 57 16 39 23 25 88 11 88 77 58 22 86 70 69 13 69 67 32 19 82 96 69 70 80 55 99 35 40 73 52 84 66 8 54 19 94 48 86 55 33 2 99 31 43 43 16 55 12 37 44 68 94 63 36 3 74 60 79 21 15 43 69 90 77 80 12 62 82 49 73 41 16 82 16 42 81 98 65 56 18 36 77 67 59 59 71 39 85 53 58 42 40 84 21 86 79 28 71 15 7 53 23 29 53 72 30 29 65 88 40 91 52 48 5 66 17 61 77 60 63 99 9 23 18 60 30 45 50 40 32 68 40 61 31 77 67 97 83 63 87 34 37 94 77 72 76 55 63 68 8 71 47 75 20 37 54 98 49 64 70 54 61 82 12 87 64 4 6 85 97 70 68 65 13 9 79 19 56 26 76 15 22 1 96 81 24 75 84 59 66 11 4 35 74 59 88 82 23 96 90 77 27 82 71 53 65 2 95 79 57 96 23 77 4 70 72 41 8 15 15 59 47 87 92 40 28 84 34 52 45 79 54 26 69 69 97 45 6 67 27 38 77 67 75 35 8 17 52 77 86 10 36 11 57 36 29 78 2 13 28 22 51 16 93 3 81 1 61 76 76 52 74 98 38 47 83 19 59 36 78 46 2 98 24 22 76 67 54 64 84 9 69 39 16 7 89 17 90 40 38 77 12 65 1 83 13 3 30 13 68 21 38 48 70 22 28 85 29 83 77 46 76 36 82 48 9 75 98 29 68 66 20 31 36 51 51 29 73 17 8 6 28 90 67 72 78 64 44 25 44 92 38 41 92 98 49 22 86 66 56 26 51 37 61 77 36 94 69 19 99 29 57 89 50 82 84 91 33 64 97 44 94 41 11 8 22 2 84 85 94 21 44 63 75 43 58 7 76 16 70 42 57 89 28 14 4 56 60 73 34 22 4 50 26 62 47 6 46 72 84 28 22 31 20 67 36 40 89 76 79 62 62 82 26 46 74 73 83 30 80 24 39 53 44 20 83 3 14 74 48 13 86 46 23 92 22 41 65 37 72 50 35 79 99 82 70 92 30 85 80 48 47 70 88 18 83 21 71 15 86 87 65 75 31 16 86 49 69 49 23 42 25 56 10 65 19 62 56 42 86 27 42 83 78 4 54 61 28 21 5 66 63 23 39 98 66 94 8 48 38 36 94 32 3 65 96 14 85 6 4 27 2 18 8 17 22 99 65 35 24 22 97 83 52 41 27 94 24 57 61 89 83 64 47 16 23 42 68 10 30 55 72 88 89 58 43 12 2 43 75 35 53 27 1 60 78 7 72 17 44 34 89 89 34 31 74 58 4 50 83 29 8 8 55 78 50 95 21 15 48 56 14 77 1 93 10 17 29 35 29 81 11 48 88 29 74 83 85 85 80 44 68 71 30 22 97 5 20 68 94 17 77 44 78 59 79 99 51 51 1 85 94 34 66 44 76 48 72 60 63 14 65 1 30 82 87 34 33 99 18 87 19 59 54 92 84 6 84 25 77 38 84 12 1 66 52 40 22 58 93 3 67 90 87 48 9 95 48 49 89 40 3 76 33 18 72 33 13 75 82 24 81 15 57 7 31 79 85 95 85 45 67 9 77 28 73 44 63 85 69 90 32 20 56 51 67 15 3 54 47 40 94 33 58 30 59 14 27 69 84 13 4 24 97 34 9 1 75 77 61 22 23 16 6 3 30 21 76 56 26 23 47 23 63 17 13 45 71 52 75 15 85 8 48 65 39 32 72 91 77 36 67 92 35 70 47 38 84 83 45 42 93 65 54 63 71 20 52 24 26 24 18 56 25 97 12 37 67 46 71 91 80 89 32 12 83 95 59 35 26 23 25 49 43 60 67 37 81 9 86 18 9 12 16 6 79 6 39 46 86 22 6 33 46 71 71 86 51 98 66 38 76 31 18 90 95 47 59 38 84 99 32 82 99 65 61 81 7 20 37 71 91 37 50 25 67 25 8 21 82 18 42 49 86 42 84 57 20 5 2 26 19 29 15 93 68 22 7 78 91 88 94 84 93 91 34 23 96 48 26 61 98 37 33 53 6 27 6 4 45 60 97 24 21 11 49 27 78 63 76 58 11 9 54 82 34 40 50 26 43 7 78 38 90 73 35 98 10 63 61 59 70 11 53 90 72 7 23 62 19 18 33 60 76 41 97 51 95 50 32 87 55 23 93 92 55 59 55 63 4 56 92 62 41 13 8 44 51 82 88 48 14 37 91 63 58 2 91 60 10 50 86 99 99 47 8 66 1 5 92 92 68 22 27 96 8 9 79 32 4 39 50 67 81 87 96 12 8 89 61 57 82 80 79 95 25 4 11 1 22 57 96 37 14 13 75 83 74 48 28 66 78 78 49 16 94 50 68 75 75 78 41 10 53 90 62 76 80 22 40 56 29 66 24 95 70 40 88 56 41 58 51 18 37 43 43 15 65 54 74 69 39 59 45 19 30 48 22 66 4 76 40 38 80 59 75 90 85 95 36 78 10 86 85 58 24 11 3 2 45 65 98 78 5 75 11 1 27 94 38 97 34 19 65 53 59 62 28 50 16 22 68 13 11 91 33 46 47 10 43 42 97 82 54 36 89 72 16 42 86 76 85 37 37 75 53 38 85 6 95 72 2 62 97 29 97 17 14 65 60 51 41 2 5 76 57 78 39 32 40 11 87 92 56 12 23 20 21 49 11 61 86 44 86 43 75 63 51 37 73 6 65 71 59 91 44 94 4 92 50 28 41 78 17 65 94 63 53 36 9 47 24 45 7 88 9 12 38 32 94 26 17 33 69 11 14 95 39 6 77 40 10 77 61 88 87 87 99 98 7 19 90 36 75 13 51 89 63 8 61 68 35 55 27 93 83 31 46 57 31 67 53 23 92 55 3 15 85 65 62 90 40 95 7 29 26 35 58 16 4 79 16 91 91 37 80 69 98 87 93 97 96 79 72 44 35 10 40 24 14 20 64 74 96 84 40 65 33 57 75 86 1 36 96 39 89 11 60 76 2 64 14 49 64 98 91 62 11 49 60 3 40 71 12 83 24 95 13 26 52 94 53 29 72 31 86 17 34 33 68 41 28 8 95 6 65 32 17 38 21 99 23 34 87 14 62 41 96 27 32 19 87 76 42 93 30 46 21 20 57 51 45 55 8 85 98 55 42 63 27 90 64 73 12 36 96 86 24 26 70 38 61 56 73 23 95 34 65 47 10 18 8 27 71 60 67 79 22 82 43 96 29 32 14 76 93 98 5 38 94 15 63 22 63 19 21 46 82 50 24 25 94 4 85 64 75 26 45 83 18 32 46 84 21 89 17 26 99 54 38 82 79 87 57 76 83 90 13 34 42 48 75 15 56 20 30 52 64 66 28 62 70 29 22 47 24 54 23 75 58 61 72 81 92 66 76 25 1 40 71 82 21 66 40 30 29 78 32 90 76 39 31 65 15 30 76 38 87 57 5 14 10 50 46 67 90 4 96 30 45 96 27 39 19 47 43 79 78 22 5 9 31 3 17 79 24 52 46 3 62 45 46 85 13 19 14 84 86 39 24 79 82 24 47 92 62 92 38 24 34 50 73 27 14 19 24 45 81 25 90 51 27 66 99 2 3 51 62 95 77 6 25 20 75 34 22 67 59 81 64 85 66 19 55 10 32 73 29 87 1 70 85 31 67 41 62 46 51 46 80 32 71 44 85 71 63 88 5 40 20 94 41 21 89 45 25 88 54 76 37 50 28 5 55 22 37 40 17 79 4 5 56 78 10 87 21 78 20 53 6 43 9 71 21 57 1 67 70 56 88 20 7 60 18 64 30 82 19 5 92 47 59 24 91 66 49 62 33 96 32 39 60 48 23 80 41 12 45 16 70 69 92 21 13 53 32 8 61 35 51 45 88 56 53 65 83 34 51 16 16 65 98 62 30 45 76 52 60 68 42 51 7 13 92 85 2 10 48 24 8 16 44 23 55 96 94 69 26 64 21 78 13 35 93 11 69 45 12 95 52 51 89 54 44 13 28 10 94 32 19 51 78 93 78 25 28 5 18 32 62 88 92 74 96 79 33 52 56 31 26 50 69 79 54 16 4 16 44 55 87 48 20 48 17 19 60 54 1 79 10 14 66 92 66 9 1 25 34 14 76 44 3 94 15 81 47 11 60 4 92 12 70 75 83 41 89 99 32 47 55 84 71 32 56 86 42 50 97 12 72 48 33 17 91 83 26 23 4 38 46 37 68 44 45 65 73 45 19 84 46 5 83 2 64 12 7 75 5 53 94 69 80 28 83 90 64 55 81 84 96 75 91 72 19 97 41 25 44 15 67 19 26 6 98 19 56 58 82 68 40 9 74 13 95 78 83 4 89 8 16 96 54 95 29 24 55 66 77 97 4 18 84 61 72 62 67 69 4 88 73 16 55 18 71 48 87 94 48 23 19 81 48 39 23 6 15 64 3 70 70 25 99 41 70 6 9 57 5 30 91 18 83 79 82 81 7 67 66 47 82 26 82 56 25 88 84 27 24 62 37 27 41 38 83 70 73 24 46 87 91 80 69 32 45 3 77 3 41 18 54 85 9 57 18 24 84 89 8 40 30 77 49 95 3 50 21 14 36 1 99 59 6 12 20 35 45 55 94 81 53 49 6 84 22 61 69 57 22 5 65 52 84 97 41 1 70 49 5 33 61 15 85 51 81 7 59 64 5 76 26 94 32 55 48 50 25 77 85 46 15 5 80 53 92 52 66 21 14 40 95 87 97 52 65 26 36 69 9 49 94 60 88 25 59 6 34 83 69 26 58 11 46 78 42 11 53 9 84 19 96 44 79 92 14 69 81 20 90 26 42 60 53 63 15 80 97 10 87 42 46 11 12 86 61 89 6 77 44 2 8 83 93 38 58 59 49 55 27 4 18 63 6 33 59 73 80 64 50 13 12 28 55 16 90 89 59 14 56 93 32 9 19 36 1 86 18 27 66 66 91 38 7 23 22 43 48 43 38 90 54 8 56 60 30 63 73 58 54 29 94 75 99 12 13 82 52 49 35 45 26 79 46 21 74 67 52 5 41 93 53 12 95 54 66 23 95 71 62 26 15 38 96 81 13 97 65 55 36 54 86 11 1 14 45 48 70 23 19 88 87 1 63 9 47 44 26 98 46 78 46 81 12 54 18 7 87 54 90 24 8 71 28 73 11 54 62 25 67 65 25 88 31 13 83 4 70 93 74 7 17 42 7 84 94 25 67 44 90 91 85 40 26 74 4 32 32 19 24 12 18 89 54 93 13 25 67 13 97 75 51 88 26 24 11 4 9 68 81 64 89 35 32 70 27 75 19 99 59 47 83 10 58 49 89 96 40 21 1 22 60 22 40 17 70 90 42 30 46 23 95 9 75 65 42 53 27 22 14 72 63 18 13 85 10 48 22 42 26 92 68 58 95 80 75 90 99 31 54 50 35 17 95 15 2 83 46 64 40 83 86 98 84 9 81 60 47 2 67 58 47 25 12 33 79 94 82 9 41 99 41 41 58 85 93 9 8 28 52 36 33 73 37 98 31 68 67 79 76 22 41 15 15 65 97 54 27 73 94 67 1 4 51 35 47 45 87 55 41 56 55 98 77 83 27 59 10 13 79 78 15 8 16 72 64 48 96 63 95 12 2 49 61 57 32 21 77 9 6 9 65 31 60 45 2 86 40 99 39 84 53 91 68 54 54 4 81 90 97 45 42 34 51 13 73 27 73 74 98 7 72 93 89 45 66 84 86 79 24 17 85 84 6 55 22 37 2 23 44 76 73 85 99 13 33 97 68 42 89 22 32 21 49 61 77 67 46 15 3 35 85 2 79 1 18 36 40 92 24 86 25 83 68 97 51 42 65 9 12 40 81 63 6 27 17 60 42 38 36 36 51 76 4 4 83 59 78 67 9 99 37 69 80 89 61 24 26 63 51 63 58 50 41 59 6 70 62 67 22 36 71 11 41 6 33 26 82 61 17 73 13 24 98 85 83 65 83 58 19 5 39 1 22 36 28 2 83 86 85 31 7 96 69 23 99 10 18 51 59 45 1 39 81 9 85 43 34 36 2 76 47 24 20 73 34 22 34 8 73 17 23 99 15 15 33 69 48 20 35 16 17 13 12 60 70 91 7 32 84 92 29 83 12 54 51 49 78 54 77 10 18 96 96 72 29 8 41 98 42 53 17 76 7 12 52 10 33 88 17 69 90 68 95 98 97 76 66 77 81 45 61 33 70 9 62 70 64 62 31 22 98 45 77 35 48 11 9 11 37 94 28 88 1 89 34 90 24 66 78 43 14 80 66 29 37 94 39 70 49 95 55 95 56 53 78 20 76 20 29 15 69 52 85 56 78 9 56 11 69 45 17 34 45 20 67 75 6 80 11 36 19 54 46 85 71 82 87 85 61 75 14 61 32 11 12 48 84 66 95 90 76 84 69 7 46 33 74 54 81 55 45 25 84 70 13 49 63 20 28 76 87 77 28 75 62 26 55 91 39 94 79 19 2 57 13 62 13 91 13 82 83 74 54 36 22 72 61 85 47 94 43 74 85 9 41 7 42 30 35 14 42 2 46 57 31 86 85 14 67 10 7 14 99 26 49 98 22 8 88 56 11 53 57 58 63 80 27 85 23 34 11 53 82 16 72 81 59 3 67 93 59 10 18 67 90 35 36 25 42 67 2 33 77 40 50 18 28 69 95 37 22 50 67 76 4 5 21 62 64 12 18 93 82 7 14 32 90 84 51 38 11 79 42 27 12 35 81 60 66 52 13 57 31 72 2 28 45 56 6 68 73 12 8 62 39 62 1 83 6 9 8 85 56 62 8 66 80 76 53 3 20 80 46 53 72 5 52 63 73 98 89 43 93 76 44 62 91 67 1 54 45 98 23 47 4 80 88 76 38 17 19 45 32 55 59 79 93 48 63 40 39 68 68 30 82 73 49 9 9 38 89 47 46 32 32 69 64 79 49 35 67 33 6 69 6 78 40 29 91 4 83 49 33 13 37 50 90 85 78 10 28 76 9 86 55 21 89 35 42 7 88 89 15 34 55 43 93 42 20 15 38 95 81 30 15 58 31 27 59 1 68 7 98 91 81 63 91 25 89 94 28 81 34 25 58 55 38 92 73 28 40 44 88 6 97 11 22 84 71 87 20 75 92 96 45 18 41 48 71 67 81 24 57 94 59 50 47 41 36 11 19 83 11 95 36 42 53 13 75 36 19 8 52 29 61 10 18 99 79 8 3 60 31 74 54 7 89 25 57 86 31 91 14 4 88 91 72 96 70 78 39 12 98 45 63 83 90 66 82 27 48 95 59 67 35 97 78 99 37 85 75 7 48 1 55 85 42 67 30 30 81 58 3 25 59 6 44 79 13 64 77 88 12 16 38 90 63 25 29 20 24 67 50 42 4 85 49 7 69 34 46 71 76 98 46 81 14 96 36 73 19 32 99 79 7 32 98 88 36 99 29 43 21 96 28 5 42 95 26 60 59 20 72 58 69 85 94 25 72 66 4 7 14 58 52 65 35 86 15 36 69 83 60 42 78 75 31 42 65 53 26 9 35 37 20 26 15 28 41 93 47 50 67 46 75 59 52 6 58 76 98 9 40 17 24 34 54 38 84 6 82 20 48 80 71 25 14 25 97 89 64 78 70 2 97 60 92 69 21 37 15 49 8 4 54 13 64 55 78 59 38 24 69 47 69 85 54 77 84 36 37 59 74 94 4 37 88 92 97 26 4 95 35 30 64 81 39 19 24 66 60 7 17 95 58 54 37 52 11 37 7 89 15 38 76 29 94 9 81 92 53 82 44 11 52 60 23 71 13 79 58 27 14 11 19 72 82 98 10 31 99 29 45 86 12 35 60 16 29 12 17 59 16 76 81 9 63 56 37 96 14 64 33 71 40 60 48 22 53 12 14 42 4 90 81 84 94 88 18 31 96 86 87 35 77 77 80 52 99 27 43 80 6 96 11 91 61 64 73 22 84 54 81 70 35 45 72 8 62 93 51 27 89 28 50 13 88 59 96 42 11 24 3 9 1 26 4 90 90 84 66 62 17 81 10 4 4 75 45 7 15 68 90 90 90 34 75 43 79 93 34 97 33 5 25 11 39 47 34 83 62 91 52 91 99 25 78 89 28 65 28 79 41 94 51 26 50 93 17 28 41 36 89 39 66 67 79 99 38 97 1 3 26 57 71 68 43 88 85 77 32 76 37 44 67 42 77 9 16 99 2 49 36 79 23 33 20 58 59 16 62 75 54 97 15 68 63 88 67 30 36 35 29 41 64 6 58 31 36 68 64 87 67 22 54 62 84 96 26 36 52 96 2 47 72 98 35 53 7 35 31 20 94 30 85 45 40 67 98 82 78 38 8 63 53 65 41 30 53 24 23 48 83 12 91 99 63 75 3 13 57 21 81 18 82 90 97 67 70 57 98 41 55 75 59 51 1 64 97 71 19 85 71 29 11 11 11 96 97 72 43 44 16 55 68 48 78 42 15 57 97 44 94 29 35 21 1 49 98 70 1 22 18 48 52 66 16 76 61 81 45 93 56 57 95 10 85 99 6 54 60 44 26 45 32 61 9 27 88 52 74 3 14 33 55 51 11 48 86 19 85 49 70 60 1 25 21 72 86 50 46 69 33 12 40 59 47 9 5 15 71 92 56 64 98 36 2 16 73 75 85 19 6 34 66 30 26 9 48 23 53 63 75 5 72 68 31 33 57 92 19 62 26 97 83 66 80 73 92 32 94 84 50 37 82 89 4 85 90 10 82 85 89 29 73 10 7 11 38 52 59 48 47 7 58 57 34 57 32 47 51 70 77 33 50 27 5 40 94 95 44 80 86 69 35 93 40 72 59 28 84 71 74 94 35 93 95 76 75 5 79 81 36 94 4 83 8 35 55 20 7 4 45 68 54 50 11 10 39 54 75 86 28 86 22 79 73 29 19 42 17 80 40 80 25 8 3 97 41 41 67 75 95 18 30 34 98 4 89 56 24 4 13 39 58 92 71 98 76 15 83 14 36 25 32 58 6 25 21 36 44 59 46 23 49 2 43 17 97 94 48 32 97 17 28 39 14 80 87 23 44 78 3 15 20 16 45 58 17 73 6 84 81 12 17 17 91 60 91 79 15 63 65 96 27 94 43 83 16 11 80 86 55 77 37 54 6 13 98 47 47 23 20 52 18 19 4 29 53 4 5 56 40 51 80 40 65 53 93 90 69 2 60 52 21 84 31 5 38 47 84 23 29 26 26 23 64 89 20 93 48 68 61 54 94 11 38 5 7 78 91 43 49 12 82 8 50 62 48 71 24 41 68 37 89 94 77 96 70 11 57 93 83 55 20 40 59 19 85 30 30 90 43 43 24 20 52 74 9 30 75 65 76 92 65 4 41 18 22 69 60 84 93 44 68 77 52 86 80 8 14 96 25 86 58 76 66 73 39 60 14 33 33 99 39 29 36 26 3 36 71 31 31 18 10 68 62 17 67 71 2 2 43 47 47 49 8 43 68 55 80 41 2 18 44 99 86 98 7 37 94 10 15 57 76 57 7 17 38 80 72 68 56 89 10 45 67 96 12 74 27 57 66 34 12 40 90 19 6 87 78 61 42 65 23 36 32 78 62 57 39 23 31 31 54 21 57 84 7 42 97 57 2 3 34 59 9 15 89 6 94 18 69 94 57 12 63 80 25 41 52 99 21 61 49 45 33 5 50 80 20 53 69 7 78 93 8 72 4 78 52 63 98 61 35 49 81 35 96 14 16 93 97 64 76 64 31 32 23 87 66 78 53 16 94 44 48 10 14 21 88 33 68 11 27 65 13 52 38 57 13 17 73 77 66 33 28 79 83 98 36 71 87 98 46 53 8 38 96 57 27 79 68 16 57 44 73 8 53 89 25 6 66 50 88 71 40 51 65 71 93 20 49 10 51 73 46 62 2 26 18 83 59 21 32 56 17 34 80 34 79 39 27 54 80 58 57 13 28 66 96 75 18 93 35 49 56 68 44 77 88 51 48 50 27 47 13 17 13 95 4 81 93 40 42 50 2 94 35 59 92 32 22 57 12 64 95 35 85 43 6 72 65 7 10 39 74 89 96 99 40 34 15 41 46 70 2 90 41 75 79 38 55 25 65 70 17 72 99 23 45 16 46 52 52 12 74 83 18 83 32 62 20 66 66 11 57 26 37 54 41 82 3 80 40 51 49 28 34 8 34 21 78 94 40 87 58 18 95 37 54 23 77 85 50 57 17 56 63 71 14 8 14 52 16 13 42 4 67 51 7 46 38 15 30 46 21 63 67 49 53 7 90 10 10 23 45 41 30 23 6 27 92 41 23 76 38 5 39 19 29 34 99 24 85 11 5 91 21 41 73 93 45 96 94 41 44 13 33 80 60 87 47 69 99 1 98 1 2 83 86 68 97 31 2 99 37 55 32 18 32 1 42 53 67 59 63 20 58 32 11 81 57 43 1 28 32 97 93 32 98 89 29 82 7 32 26 70 19 39 41 24 86 6 18 10 81 86 84 36 62 42 42 92 39 53 51 58 37 45 10 91 80 86 39 74 80 23 45 18 29 54 72 64 59 5 71 11 23 59 87 6 34 17 70 27 79 34 46 64 85 13 23 90 68 82 92 69 87 75 93 13 97 14 3 63 41 8 68 63 53 54 92 77 74 86 96 93 88 6 63 28 16 6 86 62 87 22 80 63 27 66 58 58 20 7 22 4 22 1 80 25 49 87 70 88 98 9 15 29 95 87 32 12 32 8 72 32 9 41 16 18 52 78 63 79 23 15 39 43 9 47 12 13 18 60 72 82 49 25 85 52 54 85 62 51 87 41 23 15 53 87 66 21 52 75 38 18 72 55 10 48 9 46 66 39 87 35 15 87 70 65 7 9 94 75 96 35 91 3 17 83 74 99 11 82 81 15 62 59 4 36 20 72 1 49 3 94 34 17 50 9 29 15 27 69 84 44 82 91 2 4 5 25 3 69 70 23 26 79 33 85 50 65 30 34 70 82 51 67 3 9 57 31 24 18 95 73 73 43 94 59 85 94 11 11 52 71 41 15 15 3 54 36 78 13 62 30 86 30 13 20 23 9 53 9 69 47 77 28 1 5 47 81 10 43 26 53 68 97 20 30 77 60 89 10 20 84 41 13 63 58 23 61 90 20 57 60 55 41 62 26 16 90 4 58 95 17 48 71 78 72 27 55 47 59 8 69 37 96 82 24 30 16 47 76 6 74 74 6 9 84 7 15 44 15 7 32 40 63 46 24 76 2 76 3 66 74 66 81 52 65 51 13 47 45 19 89 58 62 7 33 32 39 55 27 50 31 15 36 98 12 95 47 45 49 62 37 9 88 1 26 27 85 65 62 38 97 77 84 56 16 83 95 45 72 35 23 97 50 18 9 42 52 32 68 52 79 48 51 4 49 28 59 1 54 29 98 13 1 9 47 26 44 30 69 97 9 94 91 99 53 8 2 7 62 91 22 63 84 1 90 14 11 18 55 1 54 5 28 30 70 21 71 25 71 38 95 38 77 34 72 93 38 58 24 61 48 40 70 56 87 90 5 82 55 76 73 49 12 75 18 92 67 16 31 57 92 99 52 55 95 42 36 81 47 64 71 66 19 88 13 10 28 46 89 20 40 24 72 46 28 7 34 73 99 21 59 95 68 59 36 8 21 86 68 13 7 26 87 61 5 2 14 57 44 1 54 60 99 21 72 23 38 5 85 12 94 75 9 73 24 7 94 27 46 26 78 45 37 89 56 34 5 88 26 25 98 22 80 24 37 89 89 5 69 47 49 49 62 39 34 58 2 49 36 9 76 81 51 49 57 92 60 12 22 92 30 54 47 54 4 85 92 90 1 39 2 46 56 88 91 97 51 81 20 21 88 2 90 54 8 58 21 91 95 16 87 14 22 20 32 87 25 40 51 50 9 80 15 12 89 49 72 79 35 44 68 40 73 49 26 94 12 40 76 60 3 89 12 87 63 82 27 9 17 78 63 4 24 1 3 23 83 26 21 87 25 71 82 93 27 95 23 10 10 92 29 97 4 6 53 38 10 67 63 75 42 1 14 32 26 2 74 46 95 28 65 92 82 58 6 8 94 1 30 35 1 72 31 21 59 1 40 20 61 35 34 39 67 65 24 82 56 76 43 89 32 60 51 44 16 31 83 11 7 4 66 86 38 5 62 85 53 20 18 8 72 2 37 26 36 69 33 84 56 48 29 25 95 73 25 95 99 42 39 83 97 51 70 84 49 42 42 98 10 39 56 79 59 13 4 26 62 68 69 94 15 91 94 9 17 3 4 79 62 56 70 17 7 67 46 22 84 3 66 62 47 89 61 80 22 4 33 45 7 24 42 4 70 10 34 72 75 44 31 66 44 56 58 25 10 60 47 81 21 24 43 31 34 88 47 49 31 82 82 29 47 70 12 37 11 61 6 23 39 30 61 38 73 12 5 10 56 15 16 59 99 88 40 70 96 76 7 87 84 70 2 2 7 34 96 6 30 67 88 63 90 67 72 98 23 26 88 92 57 74 55 63 43 49 41 95 93 25 91 64 45 11 47 49 25 85 43 66 81 60 19 3 60 30 78 78 18 45 1 83 42 8 12 55 80 29 59 10 49 98 13 20 41 36 76 75 61 47 33 17 79 58 1 15 34 96 3 50 41 63 65 10 82 3 24 77 45 88 65 68 30 44 98 86 98 80 3 43 63 41 83 55 77 17 88 4 74 98 63 61 47 46 59 31 57 6 5 5 53 66 2 4 40 11 46 98 19 2 15 66 19 73 69 38 98 90 86 99 91 8 39 60 28 38 24 63 15 23 58 72 13 36 21 12 59 26 98 55 19 59 13 91 86 58 84 73 21 95 43 70 78 43 89 53 52 35 32 77 70 31 90 27 40 92 73 59 36 8 92 70 61 61 47 16 51 64 36 27 48 21 33 32 45 5 3 62 93 42 12 7 72 97 45 46 99 44 92 17 33 52 59 61 76 53 47 30 89 85 35 12 68 13 55 98 37 19 57 37 42 79 5 42 13 42 75 82 13 60 37 29 6 88 41 20 16 79 40 28 26 95 19 83 80 38 10 24 2 1 56 4 12 83 82 19 82 24 54 71 97 52 54 75 79 7 5 25 45 17 3 59 47 97 48 86 9 38 70 54 62 70 73 71 34 79 63 31 23 91 35 27 13 30 49 38 21 68 74 56 78 69 56 83 79 88 29 54 14 48 68 31 65 33 1 6 87 97 38 9 38 50 43 17 94 45 87 24 50 90 19 46 3 73 18 25 5 82 73 34 29 71 79 8 57 9 42 17 4 58 31 92 50 61 26 34 60 49 98 95 7 39 29 75 25 22 47 26 65 72 13 19 68 32 97 50 4 10 81 20 66 23 7 47 98 51 17 56 4 36 91 24 84 8 19 64 97 67 25 90 40 99 45 38 29 62 36 29 4 11 94 42 52 59 70 17 77 65 49 6 36 58 69 96 56 46 25 75 45 3 39 11 70 16 64 11 14 26 58 29 91 45 51 34 66 70 80 88 92 27 98 48 6 78 3 27 51 17 88 40 98 59 96 25 97 78 54 21 42 41 50 78 82 41 78 64 48 44 85 78 49 72 49 86 68 78 75 90 70 77 94 87 51 96 40 99 95 66 14 65 61 1 68 38 3 94 94 71 63 74 81 71 24 12 42 71 36 70 34 42 72 17 36 54 32 15 43 18 88 28 37 69 10 75 70 9 76 27 79 40 13 56 54 98 33 65 41 71 66 58 99 42 62 91 32 94 62 80 81 91 50 75 1 83 56 30 11 25 66 13 17 73 60 32 4 44 33 96 81 35 99 83 33 12 78 55 87 7 66 75 22 35 39 40 43 80 94 23 14 48 11 1 51 88 93 14 67 32 74 39 5 80 80 41 28 36 71 85 55 91 44 38 91 18 99 90 85 98 59 29 32 9 70 25 47 83 26 84 61 24 74 32 29 43 42 44 86 52 76 98 61 8 40 46 16 28 2 74 75 35 84 30 36 74 62 28 66 59 31 50 87 20 55 57 83 72 33 34 42 59 19 65 78 58 54 9 25 11 71 3 23 71 36 44 55 79 83 69 26 11 86 58 39 37 35 64 7 3 72 25 93 46 3 49 75 22 29 86 36 70 82 61 27 24 84 22 84 54 93 78 8 18 80 86 81 45 56 99 49 1 18 10 66 2 79 3 32 11 12 73 82 86 43 90 66 28 26 77 20 99 23 28 87 94 17 39 49 76 70 75 10 62 26 63 15 45 67 26 3 53 27 20 97 20 31 76 22 97 90 26 91 53 82 14 36 14 36 72 69 13 96 80 62 72 62 67 17 28 69 24 81 1 5 40 96 68 85 76 71 29 60 96 90 64 99 24 44 56 31 20 47 59 86 16 95 57 41 25 88 9 85 62 98 77 72 54 39 1 95 12 71 55 95 19 90 88 13\n",
    "output": "300195\n",
    "name": "12000 days (speed check)"
   }
  ],
  "xp": 300
 }
};
