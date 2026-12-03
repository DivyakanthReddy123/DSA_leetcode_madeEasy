# Learn DSA the way top competitive programmers think — the best-ROI path

*The owner's direction (2026-11-17): "think as if you are a top coder like tourist, or more — teach me in the best ROI way
possible." This page is the lens every episode, drill and raid should teach through. It complements
[DSA_LEARNING_RESEARCH.md](DSA_LEARNING_RESEARCH.md) (how to practise) with what to practise first.*

## 1. The one loop strong solvers run on every problem

1. **Constraints → complexity budget (30 s).** The input size tells you the algorithm before you've had an idea:

   | n up to | target | typical tool |
   |---|---|---|
   | ~10 | O(n!) | try all permutations |
   | ~20 | O(2ⁿ·n) | subsets / bitmask, backtracking |
   | ~40 | O(2^(n/2)) | meet in the middle |
   | ~500 | O(n³) | triple loops, interval DP |
   | ~5 000 | O(n²) | 2-D DP, all pairs |
   | ~10⁵–10⁶ | O(n log n) or O(n) | sort, heap, binary search, two pointers, prefix sums, BFS/DFS |
   | ~10⁹–10¹⁸ | O(log n) / O(√n) / O(1) | binary search on the answer, math, digit DP |

   Python runs roughly 10⁷ simple steps per second, so leave a 5–10× margin versus C++ rules of thumb and lean on
   builtins (`sorted`, `heapq`, `bisect`, `collections`).
2. **Brute force first — always.** It's (a) a correct answer for small inputs, (b) the oracle you test against, and
   (c) the starting point you *optimize*: memoize it → DP; prune it → backtracking; notice what it always picks → greedy.
3. **Small cases by hand.** Solve n = 1, 2, 3, 4 on paper (or print the brute force's answers). Look for the pattern,
   the invariant, the thing that never changes. Most "clever" solutions are an observation from small cases.
4. **Reduce to something you know.** "This is shortest path in disguise", "this is intervals sorted by end",
   "this is a DP over prefixes". A small toolkit you know cold beats a big one you half-know.
5. **Prove it, or break it.** Greedy → exchange argument, or a brute-force counterexample. DP → the state's meaning and
   why the transition covers every case. Two pointers / binary search → the invariant.
6. **Implement from a template you can write in under 2 minutes.**
7. **Stress test:** random small inputs, compare the fast solution with the brute force, shrink the first mismatch.
   This is the habit that separates strong competitive programmers from everyone else, and every Boss Raid's
   `verify.py` already does it — the learner should learn to do it too.

## 2. The 20 % that gives 80 % (ROI-ranked)

| Rank | Skill | Time to learn | Why the ROI is huge |
|---|---|---|---|
| 1 | Constraints → complexity table | 1 hour | Kills wrong approaches instantly on every problem forever |
| 2 | Brute force first + small cases by hand | 1 week of habit | Unlocks recursion, backtracking, DP and greedy as *one* idea |
| 3 | Stress testing | 1–2 sessions | Turns "I think it's right" into "it is right"; finds your bugs for you |
| 4 | Recursion with "trust the smaller call" | 2 weeks | Foundation of trees, backtracking, DP, divide & conquer |
| 5 | DP = memoized brute force → table | 2–3 weeks | The most-feared interview topic becomes mechanical |
| 6 | ~15 core templates written from memory | ongoing, 2 min each | Speed + correctness under pressure |
| 7 | Greedy: break it with brute force, prove with exchange | 1 week | Stops the #1 greedy mistake (trusting intuition) |
| 8 | Pattern recognition with labels hidden | ongoing | Interviews never tell you the topic |

**Core templates (Python) to own:** binary search (first true / on the answer) · two pointers & sliding window ·
prefix sums · monotonic stack · heap top-k · BFS on a grid · DFS (recursive + iterative) with visited ·
backtracking (choose → explore → unchoose) · `@cache` recursion → bottom-up table · knapsack DP · Dijkstra (`heapq`) ·
union-find (path compression + union by size) · topological sort (Kahn) · trie.

## 3. What this changes in OPTIMAL//

- **Every episode teaches through the loop** — constraints → brute force → observation → optimize → prove → stress test.
  Season 01 already does much of this (brute-force recursion → memo in E02, break-the-greedy in E05); make it the
  explicit spine of every new episode and raid.
- **New, cheap, very high-ROI additions** (do right after roadmap Phase 1):
  1. **Constraint Flick** drill: see n and a time limit → pick the complexity class in 3 s (Pattern-Flick style).
  2. **Stress Test Lab** in the Range: write a brute force + a fast solution in the browser (Pyodide), auto-generate
     random small tests, diff the outputs, and show the smallest failing input.
  3. **Template Sprints**: write each core template from memory against a timer; spaced like flashcards.
  4. **Python CP idioms card**: `heapq`, `bisect`, `deque`, `Counter`, `@cache`, recursion limit / iterative DFS,
     fast input (`sys.stdin`).
- **Match protocol gains one line:** "constraints → target complexity" before choosing a pattern (it's step 1).
