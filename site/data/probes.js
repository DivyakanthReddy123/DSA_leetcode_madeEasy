/* OPTIMAL// held-out probes (research roadmap #17; research A, "Measuring honestly"): a small fixed set of recursion, DP
   and greedy items that appear nowhere else in the app — not in briefings, ranked, the Range labs or drills. Retaken
   every 4 weeks, they show whether the training transfers to items you never practised. Answers are never revealed in
   the app, so the next check still measures skill rather than memory of these items.
   Every option is verified by tools/check_probes.py: output items are run, rule items are tested against brute force,
   and exactly one option per item is correct. `k` is the checker's key for an option (never shown).
   Bump `set` only when items change: results from different sets aren't comparable. */
window.OPT_DATA = window.OPT_DATA || {};
OPT_DATA.probes = {
  set: 1,
  everyDays: 28,
  areas: [
    { id: "recursion", name: "RECURSION", short: "RECURSION", word: "recursion" },
    { id: "dp", name: "DYNAMIC PROGRAMMING", short: "DP", word: "DP" },
    { id: "greedy", name: "GREEDY", short: "GREEDY", word: "greedy" },
  ],
  items: [
    /* ---------------- recursion ---------------- */
    {
      id: "r1",
      area: "recursion",
      kind: "output",
      prompt: "What does `paint(3)` print?",
      code: ["def paint(n):", "    if n == 0:", "        return", "    paint(n - 1)", '    print(n, end=" ")', "    paint(n - 1)", "", "paint(3)"].join("\n"),
      options: [{ t: "1 2 3" }, { t: "3 2 1 1 2 1 1" }, { t: "1 2 1 3 1 2 1" }, { t: "1 2 1 3" }],
      answer: 2,
    },
    {
      id: "r2",
      area: "recursion",
      kind: "output",
      prompt: "What does this print?",
      code: ["def walk(xs, acc=0):", "    if not xs:", "        return acc", "    return walk(xs[1:], acc * 10 + xs[0])", "", "print(walk([4, 0, 2]))"].join("\n"),
      options: [{ t: "204" }, { t: "402" }, { t: "6" }, { t: "42" }],
      answer: 1,
    },
    {
      id: "r3",
      area: "recursion",
      kind: "calls",
      prompt: "Which call never reaches the base case (it recurses until Python stops it)?",
      code: ["def steps_by_two(n):", "    if n == 0:", "        return 0", "    return 1 + steps_by_two(n - 2)"].join("\n"),
      options: [{ t: "`steps_by_two(6)`", k: "steps_by_two(6)" }, { t: "`steps_by_two(0)`", k: "steps_by_two(0)" }, { t: "`steps_by_two(10)`", k: "steps_by_two(10)" }, { t: "`steps_by_two(5)`", k: "steps_by_two(5)" }],
      answer: 3,
    },
    {
      id: "r4",
      area: "recursion",
      kind: "trust",
      prompt: "Trust the recursive call: assume `h(xs[1:])` is right. What does `h(xs)` return for a list of integers?",
      code: ["def h(xs):", "    if not xs:", "        return 0", "    rest = h(xs[1:])", "    return max(rest, xs[0])"].join("\n"),
      options: [
        { t: "The largest element of `xs`", k: "max(xs) if xs else 0" },
        { t: "The first element of `xs`", k: "xs[0] if xs else 0" },
        { t: "The largest element of `xs`, or 0 if that is below 0", k: "max([0] + xs)" },
        { t: "The sum of the positive elements of `xs`", k: "sum(x for x in xs if x > 0)" },
      ],
      answer: 2,
    },
    /* ---------------- dynamic programming ---------------- */
    {
      id: "d1",
      area: "dp",
      kind: "recurrence",
      prompt: "`a[n]` counts the strings of `n` bits with no two 1s next to each other (`a[1] = 2`, `a[2] = 3`). Which line gives `a[n]` for `n ≥ 3`?",
      code: null,
      options: [
        { t: "`a[n] = 2 * a[n - 1]`", k: "2 * a[n - 1]" },
        { t: "`a[n] = a[n - 1] + a[n - 2]`", k: "a[n - 1] + a[n - 2]" },
        { t: "`a[n] = 2 * a[n - 1] - 1`", k: "2 * a[n - 1] - 1" },
        { t: "`a[n] = a[n - 1] + 2`", k: "a[n - 1] + 2" },
      ],
      answer: 1,
    },
    {
      id: "d2",
      area: "dp",
      kind: "value",
      prompt: "Walk from the top-left cell to the bottom-right one, moving only right or down; `#` is blocked. How many different paths are there?",
      code: [". . . .", ". # . .", ". . . ."].join("\n"),
      plain: true, // a picture, not Python: shown without syntax colours
      options: [{ t: "6" }, { t: "10" }, { t: "3" }, { t: "4" }],
      answer: 3,
    },
    {
      id: "d3",
      area: "dp",
      kind: "order",
      prompt: "For `i ≤ j`, `dp[i][j]` reads `dp[i + 1][j - 1]`, `dp[i + 1][j]` and `dp[i][j - 1]`. Which loops fill every cell after the cells it reads?",
      code: null,
      codeOptions: true,
      options: [
        { t: "for i in range(n):\n    for j in range(i, n):", k: "i_up_j_up" },
        { t: "for i in range(n - 1, -1, -1):\n    for j in range(i, n):", k: "i_down_j_up" },
        { t: "for j in range(n - 1, -1, -1):\n    for i in range(j + 1):", k: "j_down_i_up" },
        { t: "for i in range(n):\n    for j in range(n - 1, i - 1, -1):", k: "i_up_j_down" },
      ],
      answer: 1,
    },
    {
      id: "d4",
      area: "dp",
      kind: "states",
      prompt: "How many different `(i, j)` pairs does `f(3, 3)` ever call `f` with (the first call included)?",
      code: ["from functools import cache", "", "@cache", "def f(i, j):", "    if i == 0 or j == 0:", "        return 1", "    return f(i - 1, j) + f(i, j - 1)", "", "f(3, 3)"].join("\n"),
      options: [{ t: "16" }, { t: "9" }, { t: "15" }, { t: "20" }],
      answer: 2,
    },
    /* ---------------- greedy ---------------- */
    {
      id: "g1",
      area: "greedy",
      kind: "rule",
      prompt: "You sell $5 lemonade; customers pay with $5, $10 or $20 bills, in a fixed order, and you start with no money. When a $20 arrives, which rule never gets stuck when some way of giving change would have worked?",
      code: null,
      options: [
        { t: "Give three $5s if you can, otherwise $10 + $5", k: "fives_first" },
        { t: "Give $10 + $5 if you can, otherwise three $5s", k: "ten_first" },
        { t: "Give three $5s whenever you hold more $5s than $10s, otherwise $10 + $5", k: "more_fives" },
        { t: "Either: whenever one way of giving change works out, so does the other", k: "either" },
      ],
      answer: 1,
    },
    {
      id: "g2",
      area: "greedy",
      kind: "rule",
      prompt: "Jobs run one at a time, and each job waits for every job that runs before it. Which order always gives the smallest total waiting time?",
      code: null,
      options: [
        { t: "Longest job first", k: "ljf" },
        { t: "In the order the jobs arrived", k: "fifo" },
        { t: "Shortest job first", k: "sjf" },
        { t: "Alternate: shortest, longest, next shortest, next longest, …", k: "alt" },
      ],
      answer: 2,
    },
    {
      id: "g3",
      area: "greedy",
      kind: "rule",
      prompt: "Each boat carries at most 2 people with a total weight of at most `L` (nobody weighs more than `L`). Which rule always uses the fewest boats?",
      code: null,
      options: [
        { t: "Sort by weight; the heaviest left shares with the lightest left if they fit, otherwise goes alone", k: "two_ends" },
        { t: "Sort by weight; pair neighbours from the lightest up (1st + 2nd, 3rd + 4th, …), alone when they don't fit", k: "neighbours_up" },
        { t: "Sort by weight; pair neighbours from the heaviest down, alone when they don't fit", k: "neighbours_down" },
        { t: "Keep the given order; a person joins the current boat if it has room, otherwise starts a new one", k: "next_fit" },
      ],
      answer: 0,
    },
    {
      id: "g4",
      area: "greedy",
      kind: "rule",
      prompt: "Line up non-negative integers, written side by side, to make the largest possible number (e.g. `[3, 30, 34, 5, 9]`). Which sort puts them in the right order?",
      code: null,
      options: [
        { t: "As strings, in descending order", k: "str_desc" },
        { t: "As integers, in descending order", k: "int_desc" },
        { t: "By first digit (descending), shorter numbers first on a tie", k: "first_digit" },
        { t: "`a` goes before `b` when `str(a) + str(b) > str(b) + str(a)`", k: "concat" },
      ],
      answer: 3,
    },
  ],
};
