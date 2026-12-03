/* OPTIMAL// calibration ("placement matches") question bank.
 * Two adaptive rounds per topic: the first question sits near the middle of the scale; the second is harder
 * if you got the first right, easier if not (binary-search style). Ratings are on the same scale as problems.
 * Every snippet's answer was checked by running it.
 */
window.OPT_DATA = window.OPT_DATA || {};
OPT_DATA.placement = [
  /* ---------------- foundations ---------------- */
  { id: "F1", topic: "foundations", rating: 1150, prompt: "Average time to check `x in s` when `s` is a Python **set**?",
    options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"], answer: 0,
    explain: "Sets are hash tables: membership is O(1) on average (O(n) only in pathological collision cases)." },
  { id: "F2", topic: "foundations", rating: 1400, prompt: "Two Sum solved with a dictionary of value → index. Time and extra space?",
    options: ["O(n) time, O(n) space", "O(n²) time, O(1) space", "O(n log n) time, O(1) space", "O(n) time, O(1) space"], answer: 0,
    explain: "One pass, one dict lookup per element: O(n) time, and the dict can hold up to n entries." },
  { id: "F3", topic: "foundations", rating: 1550, prompt: "Longest substring without repeating characters, sliding window. `s[r]` already appears inside the window. What do you do with `left`?",
    options: ["Move left to one past the previous occurrence of s[r]", "Reset left to r", "Shrink left by exactly one", "Restart the whole scan from left + 1"], answer: 0,
    explain: "Everything up to that previous occurrence is now invalid; jump past it in O(1) (left only ever moves forward → O(n) total)." },
  { id: "F4", topic: "foundations", rating: 1700, prompt: "Time complexity of this loop?",
    code: "i = 1\nwhile i < n:\n    for j in range(n):\n        pass\n    i *= 2",
    options: ["O(n log n)", "O(n²)", "O(log n)", "O(n)"], answer: 0,
    explain: "The outer loop doubles i → about log₂ n iterations; each runs the inner loop n times." },

  /* ---------------- recursion ---------------- */
  { id: "R1", topic: "recursion", rating: 1250, prompt: "What does this print?",
    code: "def f(n):\n    if n <= 1:\n        return 1\n    return n * f(n - 2)\n\nprint(f(5))",
    options: ["15", "120", "60", "8"], answer: 0,
    explain: "f(5) = 5 · f(3) = 5 · 3 · f(1) = 15." },
  { id: "R2", topic: "recursion", rating: 1450, prompt: "What does this print?",
    code: "def show(n):\n    if n == 0:\n        return\n    show(n - 1)\n    print(n, end=\" \")\n\nshow(3)",
    options: ["3 2 1", "1 2 3", "3", "0 1 2 3"], answer: 1,
    explain: "The print happens AFTER the recursive call returns, so the deepest call (n = 1) prints first: 1 2 3." },
  { id: "R3", topic: "recursion", rating: 1600, prompt: "How many times is `g` called in total for `g(4)` (including the first call)?",
    code: "def g(n):\n    if n < 2:\n        return n\n    return g(n - 1) + g(n - 2)",
    options: ["5", "8", "9", "16"], answer: 2,
    explain: "calls(n) = 1 + calls(n−1) + calls(n−2) with calls(0) = calls(1) = 1 → 1, 1, 3, 5, 9." },
  { id: "R4", topic: "recursion", rating: 1800, prompt: "`pow(x, n)` written as `return pow(x, n // 2) * pow(x, n // 2)` (two calls, no caching, same base cases). Time complexity?",
    options: ["O(log n)", "O(n)", "O(n log n)", "O(2ⁿ)"], answer: 1,
    explain: "T(n) = 2T(n/2) + O(1) = O(n). Computing the half ONCE and squaring it gives O(log n)." },

  /* ---------------- trees ---------------- */
  { id: "T1", topic: "trees", rating: 1300, prompt: "Which traversal of a binary SEARCH tree visits the values in sorted order?",
    options: ["In-order (left, node, right)", "Pre-order (node, left, right)", "Post-order (left, right, node)", "Level-order (BFS)"], answer: 0,
    explain: "Everything left of a node is smaller and everything right is larger, so left → node → right is sorted." },
  { id: "T2", topic: "trees", rating: 1550, prompt: "Validating a BST by only checking `node.left.val < node.val < node.right.val` at every node is…",
    options: ["Wrong — a deeper node can violate an ancestor's bound", "Correct and O(n)", "Correct but O(n²)", "Correct only for balanced trees"], answer: 0,
    explain: "e.g. root 5, left child 3 with right child 7: every parent/child check passes, but 7 sits in 5's left subtree. Pass (low, high) bounds down instead." },
  { id: "T3", topic: "trees", rating: 1750, prompt: "Diameter of a binary tree (longest path between any two nodes). What should the recursive helper RETURN to its parent?",
    options: ["The height of its subtree (and update a global best with left + right)", "The diameter of its subtree", "The number of nodes in its subtree", "The longest path that passes through the parent"], answer: 0,
    explain: "A parent can only extend a downward chain, so return the height; record the 'bent' path left + right on the side." },

  /* ---------------- backtracking ---------------- */
  { id: "B1", topic: "backtracking", rating: 1300, prompt: "How many subsets (including the empty set) does [1, 2, 3, 4] have?",
    options: ["16", "24", "8", "15"], answer: 0,
    explain: "Each element is in or out: 2⁴ = 16." },
  { id: "B2", topic: "backtracking", rating: 1550, prompt: "What does this print?",
    code: "res, path = [], []\ndef dfs(i):\n    if i == 3:\n        res.append(path)\n        return\n    path.append(i); dfs(i + 1); path.pop()\n    dfs(i + 1)\n\ndfs(0)\nprint(res[:2])",
    options: ["[[0, 1, 2], [0, 1]]", "[[], []]", "[[0], [1]]", "It raises an error"], answer: 1,
    explain: "`res` holds 8 references to the SAME list object, which is empty after all the pops. Save `path[:]`." },
  { id: "B3", topic: "backtracking", rating: 1750, prompt: "Combination Sum (reuse allowed) recurses with `dfs(i, remaining - c)` — the same index i. Why?",
    options: ["It allows reusing c while never revisiting earlier candidates (no duplicate orderings)", "It's faster than i + 1", "Using 0 would overflow the stack", "It keeps the output sorted"], answer: 0,
    explain: "i → reuse allowed; never going back → [2,2,3] is found once, never as [3,2,2]. i + 1 would forbid reuse." },

  /* ---------------- dynamic programming ---------------- */
  { id: "D1", topic: "dp", rating: 1300, prompt: "Climbing Stairs (1 or 2 steps at a time): how many distinct ways to climb 5 stairs?",
    options: ["8", "5", "13", "10"], answer: 0,
    explain: "ways(n) = ways(n−1) + ways(n−2): 1, 2, 3, 5, 8." },
  { id: "D2", topic: "dp", rating: 1500, prompt: "House Robber with houses [2, 7, 9, 3, 1] (no two neighbours). Maximum loot?",
    options: ["12", "11", "10", "13"], answer: 0,
    explain: "dp = [2, 7, 11, 11, 12] → rob 2 + 9 + 1 = 12." },
  { id: "D3", topic: "dp", rating: 1700, prompt: "Coins [1, 3, 4], amount 6. Fewest coins?",
    options: ["1", "2", "3", "4"], answer: 1,
    explain: "3 + 3. Greedy (4 + 1 + 1) uses 3 — this is why Coin Change needs DP." },
  { id: "D4", topic: "dp", rating: 1900, prompt: "Coin Change II (count ways to make an amount): `for c in coins:` OUTSIDE and `for a in range(c, amount + 1): dp[a] += dp[a - c]` inside counts…",
    options: ["Combinations (order doesn't matter)", "Permutations (order matters)", "The minimum number of coins", "It double-counts and is wrong"], answer: 0,
    explain: "Each coin type is introduced once, so every multiset is built in one canonical order. Swap the loops and you count sequences." },

  /* ---------------- greedy ---------------- */
  { id: "G1", topic: "greedy", rating: 1350, prompt: "To fit the MOST non-overlapping meetings into one room, sort the meetings by…",
    options: ["End time", "Start time", "Duration", "Number of conflicts"], answer: 0,
    explain: "Earliest finish leaves the most room; an exchange argument proves it optimal. The others all have counterexamples." },
  { id: "G2", topic: "greedy", rating: 1550, prompt: "Jump Game: nums = [3, 2, 1, 0, 4] (each value = max jump). Can you reach the last index?",
    options: ["No", "Yes, in 2 jumps", "Yes, in 3 jumps", "Yes, in 1 jump"], answer: 0,
    explain: "Every path lands on index 3 (value 0); the farthest reach stays 3 < 4." },
  { id: "G3", topic: "greedy", rating: 1750, prompt: "'Always take the biggest coin that fits' gives the minimum number of coins for…",
    options: ["Some coin systems (e.g. 1, 5, 10, 25) but not all", "Every coin system", "No coin system", "Only systems whose coins are all prime"], answer: 0,
    explain: "It works for 'canonical' systems like US coins, but fails for e.g. [1, 3, 4] with amount 6." },
  { id: "G4", topic: "greedy", rating: 1900, prompt: "An exchange argument proves a greedy algorithm optimal by showing that…",
    options: ["Swapping an optimal solution's choice for greedy's choice never makes it worse", "Greedy is faster than DP", "Greedy explores every option", "The greedy choice is unique"], answer: 0,
    explain: "Repeat the swap and any optimal solution turns into greedy's without losing value — so greedy is optimal." },
];
