# Curriculum

Each season is a ladder: one new idea per episode, each episode harder than the last, every episode paired with
ranked matches in your rating band. Ratings are **estimates** on the LeetCode contest-rating scale.

## Season 01 — Recursion → DP → Greedy  ✅ built

| Ep | Title | Level / band | Core idea | Ranked matches (★ = stretch) |
|---|---|---|---|---|
| E01 | **Trust the Recursion** | 1 · 1300–1500 | The recursion contract: **Base · Trust · Build**; call stacks; recursive linked-list reversal | 206 Reverse Linked List · 21 Merge Two Sorted Lists · ★50 Pow(x, n) |
| E02 | **The Explosion** | 2 · 1400–1600 | Recursion trees, *b^d* cost, overlapping subproblems, memoization (`@cache`), bottom-up tables, "think about the last move" | 509 Fibonacci · 70 Climbing Stairs · 746 Min Cost Climbing Stairs · 1137 Tribonacci (bonus) · ★91 Decode Ways |
| E03 | **Choose · Explore · Unchoose** | 3 · 1500–1700 | Backtracking as a walk of the decision tree; the copy-at-the-leaf bug; permutations; pruning; start indices | 78 Subsets · 46 Permutations · 17 Letter Combinations · 39 Combination Sum · ★79 Word Search |
| E04 | **The DP Recipe** | 4 · 1600–1800 | **State · Transition · Base · Order · Answer** (inspired by MIT 6.006's SRTBOT); House Robber; Coin Change; top-down vs bottom-up | 746 · 198 House Robber · 213 House Robber II · 322 Coin Change · ★139 Word Break |
| E05 | **Prove It or Lose It** | 5 · 1700–1900 | Greedy: break tempting rules with counterexamples, prove earliest-finish with an **exchange argument**, Jump Game, greedy vs DP workflow | 455 Assign Cookies · 55 Jump Game · 435 Non-overlapping Intervals · 452 Min Arrows · 763 Partition Labels · ★134 Gas Station |

The ranked pool also contains tree-recursion problems (104, 226, 100, 112, 110, 543, 98, 236, 124), more backtracking
(22, 90, 40, 131, 51), more DP (300, 53, 152, 62, 64, 1143, 72, 5, 416, 518, 494, 309), more greedy (45, 56, 122, 1029,
846, 678, 135) and foundations for interleaving (1, 704, 33, 20, 739, 238, 347).

## Season 02 — Patterns, Trees & Graphs  ✅ built (E06–E19)

Reordered on 2026-11-22 to follow [research C(b)](research/C_practitioner_methods.md): every major roadmap teaches
the linear patterns (two pointers, sliding window, binary search, stacks) before trees and graphs. Every episode is
built on the solver's loop from [TOP_CODER_ROI.md](TOP_CODER_ROI.md): constraints → brute force → small cases →
reduce → prove / break → template → stress test. Problem numbers are LeetCode IDs; ratings stay estimates.

| Ep | Title | Core idea | Ranked matches |
|---|---|---|---|
| E06 | **Squeeze & Slide** ✅ built | Two pointers: each check rules out a whole row of pairs (sorted data); sliding window: validity is monotone, so the left edge only moves right; stress test catches a left edge that jumps backwards | 125 · 121 · 167 · 11 · 3 · 567 · 15 · 424 · 42 · 76 (10; 6 new) |
| E07 | **Binary Search the Answer** ✅ built | Sorted array → monotone predicate → "on the answer": Koko eating bananas, ship packages, split array | 74, 153, 875, 1011, 981, 410 (+704, 33) |
| E08 | **Stacks & Monotonic Stacks** ✅ built | Stack for "most recent unmatched"; monotonic stack/deque: next greater element, largest rectangle, sliding-window maximum | 155, 150, 853, 84, 239, 496 (+20, 739) |
| E09 | **Trees Think Recursively** ✅ built | What each subtree must report back: heights, sentinels, LCA, max path sum; BFS levels; BST | 102, 199, 572, 235, 230, 105, 1448, 297 (+ the 9 tree problems) |
| E10 | **Tries** ✅ built | Prefix trees for word search and autocomplete (short) | 208, 211, 212 |
| E11 | **Heaps & Top-K** ✅ built | k-th largest, merge k lists, two-heap median | 703, 1046, 973, 215, 621, 295, 23 (+347) |
| E12 | **Flood the Map** ✅ built | Graphs as adjacency lists; DFS vs BFS on grids; multi-source BFS = shortest path in unweighted graphs | 200 · 695 · 547 · 133 · 994 · 130 · 417 · 127 (8 new) |
| E13 | **Order of Operations** ✅ built | Topological sort (Kahn's algorithm), cycle detection (three colours) — Course Schedule I/II | 207 · 210 · 2115 · 1462 · 802 · 2050 (6 new) |
| E14 | **Who's Connected?** ✅ built | Union-Find with path halving + union by size; Kruskal | 684 · 1319 · 990 · 721 · 1584 · 947 (6 new; +547 from E12, re-solved with Union-Find) |
| E15 | **The Weighted Road** ✅ built | Dijkstra with a heap (skip stale entries); when BFS stops working; minimax costs, a stop limit (Bellman-Ford rounds), 0-1 BFS | 743 · 787 · 1514 · 1631 · 1976 · 778 · 2290 (7 new) |
| E16 | **Two Strings, One Table** ✅ built | 2-D DP on two strings: one index per prefix, compare the last letters (match → 1 + the diagonal, mismatch → max(up, left)), the one-row table that must save the old diagonal; edit distance, counting (115), yes/no (97), runs that reset to 0 (718), walking the table back (1092) | 1143 · 718 · 1035 · 97 · 72 · 115 · 1092 (+583, 516 for practice; 7 new) |
| E17 | **Knapsack & Interval DP** ✅ built | Knapsack: one row per item, one column per capacity, skip or take (straight up, or up and x to the left); one row with the sums looped downward (upward silently reuses an item = unbounded); one change per cousin: + to count (494), the same row to reuse (322, 518), a second capacity (474), amounts outside to count orders (377). Interval DP on Burst Balloons: choose the balloon that bursts last so the sides stay independent, fill by length | 377 · 416 · 474 · 1049 · 312 · 1547 · 879 (+486 for practice; 7 new) |
| E18 | **Intervals & Sweep** ✅ built | Merge on LC 56: sort by start, then one pass that grows the open block to the farther end (a stress test catches a draft that sets end = e); one change per cousin: insert into a sorted list with no sort (57), two pointers over two sorted lists that advance the one ending first (986), sort by end to keep the most (435, 452). Sweep line on LC 2406: +1 at each start, −1 just after each end (−1 first on ties), and the running count's peak is the fewest groups; the same count against a capacity (1094), read by binary search (2251), over sorted queries with a heap (1851) | 1094 · 56 · 986 · 57 · 2406 · 2251 · 1851 (+1288 for practice; 7 new) |
| E19 | **Bits** ✅ built | XOR on LC 136: in binary, a pair's 1 bits come in twos in every column, so an odd count (XOR) leaves the loner, in any order; one change per cousin: XOR in 0..n too (268), split on the lowest 1 bit, x & −x (260). n & (n − 1) clears the lowest 1 bit, so the loop runs once per 1 bit (191), and dp[i] = dp[i >> 1] + (i & 1) counts every number up to n in one pass (338). Bitwise addition on LC 371: a stress test against + catches the textbook loop still carrying on −1 + 1 (Python's integers never overflow); a 32-bit mask and a sign fix pass all 800. Stretch: the largest XOR, built from the top bit down with a set of prefixes (421). The season finale | 191 · 268 · 136 · 338 · 260 · 371 · 421 (7 new) |

The ranked pool was 76 problems after E06 (70 + 6 new) and is 161 at the end of Season 02 (the plan was about 160–180).
Research C's advice: if you already win E06–E08's problems at your band, skip ahead to E09 (calibration doesn't do
this automatically yet).

## Track 03 — System Design  (after Season 02)

Same format — short briefings with checkpoints, interactive labs, spaced review — for:
1. Back-of-the-envelope estimation (with a "capacity calculator" lab), latency numbers.
2. Building blocks: load balancers, caches & CDNs, SQL vs NoSQL, replication, sharding & consistent hashing, queues & streams.
3. Patterns: rate limiter, URL shortener, news feed, chat, notifications, search autocomplete.
4. An interview framework (requirements → API → data model → high-level design → deep dives → trade-offs) with timed mock rounds.

## How a new episode gets made

See [PRODUCTION.md](PRODUCTION.md): write `script.json` (narration + visual notes + checkpoints) → generate narration
(free, offline) → build the scenes → render → the website picks it up automatically.
