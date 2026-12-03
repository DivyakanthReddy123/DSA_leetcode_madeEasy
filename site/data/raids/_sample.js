/* BOSS RAID (DEV SAMPLE): Typical Stairs — a small training-dummy raid that exercises every engine feature
   (all five check types, a coding task, a final with subgoal labels and judge tests).
   NOT linked from index.html: js/views/raids.js injects it for #/raids?sample=1, or when no real raid is registered.
   Every answer, example and test output below was checked by running Python 3 (brute force on 600 random cases). */
window.OPT_DATA = window.OPT_DATA || {};
OPT_DATA.raids = OPT_DATA.raids || {};
OPT_DATA.raids["sample"] = {
  id: "sample",
  order: 99,
  sample: true, // engine-optional flag: shows a DEV SAMPLE chip
  codename: "THE STAIRWELL",
  topic: "dp",
  tagline: "Training dummy: count 10²⁰⁸⁹⁸ climbs without walking a single one.",

  boss: {
    title: "Typical Stairs",
    source: "AtCoder",
    ref: "ABC129 C",
    url: "https://atcoder.jp/contests/abc129/tasks/abc129_c",
    rating: 800,
    ratingNote: "Dev sample: the rating is a rough estimate, not taken from a rating database. Problem id and URL checked on atcoder.jp 2026-11-17.",
    tags: ["dp", "counting", "modulo"],
    story:
      "You stand on the floor (step 0) of a stairwell with N steps. Every move climbs 1 or 2 steps. M of the steps are rotten: put a foot on one and you fall through. Count the different move sequences that end exactly on step N without ever standing on a rotten step. The count explodes, so print it modulo 1,000,000,007.",
    io: "Line 1: N and M. Then M lines, one rotten step each, in increasing order. Print one number: the count of safe climbs modulo 1,000,000,007.",
    constraints: ["1 ≤ N ≤ 10⁵", "0 ≤ M ≤ N − 1", "1 ≤ a₁ < a₂ < … < a_M ≤ N − 1"],
    examples: [
      { input: "4 1\n2\n", output: "1\n", why: "Step 2 is rotten, so the only safe climb is 0 → 1 → 3 → 4." },
      { input: "5 0\n", output: "8\n", why: "No rotten steps: 8 climbs. The counts for N = 1, 2, 3, 4, 5 are 1, 2, 3, 5, 8." },
      { input: "6 2\n2\n3\n", output: "0\n", why: "Steps 2 and 3 are both rotten. From step 1 you can't jump over two steps, so no climb survives." },
    ],
    wall:
      "N can be 100,000. With no rotten steps the number of climbs is a Fibonacci number with 20,899 digits — about 4 × 10²⁰⁸⁹⁸. Listing them is hopeless, and plain recursion is just as dead: it makes about 1.618ᴺ calls. You need the answer in roughly 100,000 operations.",
    pretest: {
      prompt: "Gut call before you climb: how fast can this be solved for N = 100,000?",
      options: ["It can't — there are too many climbs to count", "About N² steps: try every pair of steps", "About N steps: one pass up the stairs"],
      reveal: "One pass. Each step's count is built from the two steps below it, so you never look at a single climb. The ladder below shows how.",
    },
  },

  rungs: [
    {
      id: "r1",
      title: "Count by recursion",
      idea: "Your last move came from step n − 1 or step n − 2, so ways(n) = ways(n − 1) + ways(n − 2).",
      problem: "Forget rotten steps for now. Moving 1 or 2 steps at a time, how many ways reach step n from the floor? Write it as a recursive count.",
      practice: { label: "LeetCode 70 · Climbing Stairs", url: "https://leetcode.com/problems/climbing-stairs/" },
      explain: [
        "Look at the last move of any climb to step n. It is either a 1-step from n − 1 or a 2-step from n − 2 — never both, so the two groups don't overlap.",
        "Count each group recursively and add them. The floor is the base: there is exactly one way to be on step 0 (do nothing) and one way to reach step 1.",
      ],
      example: {
        caption: "ways(4), split on the last move",
        steps: [
          "Base cases: `ways(0) = 1` and `ways(1) = 1`.",
          "`ways(2) = ways(1) + ways(0) = 2` — the climbs 1+1 and 2.",
          "`ways(3) = ways(2) + ways(1) = 3`.",
          "`ways(4) = ways(3) + ways(2) = 5` — 1+1+1+1, 1+1+2, 1+2+1, 2+1+1, 2+2.",
        ],
      },
      code: "def ways(n):\n    if n <= 1:\n        return 1\n    return ways(n - 1) + ways(n - 2)",
      check: {
        type: "number",
        prompt: "Using this function, what does `ways(5)` return?",
        code: "def ways(n):\n    if n <= 1:\n        return 1\n    return ways(n - 1) + ways(n - 2)",
        answer: "8",
        explain: "`ways(5) = ways(4) + ways(3) = 5 + 3 = 8`. The counts are the Fibonacci numbers, shifted by one.",
      },
      hints: [
        "Work upward from the base cases instead of down from 5.",
        "The example already gives you `ways(3) = 3` and `ways(4) = 5`.",
        "`ways(5) = ways(4) + ways(3)`.",
      ],
      xp: 30,
      task: null,
    },
    {
      id: "r2",
      title: "Remember the overlap",
      idea: "The same sub-calls repeat exponentially often, so store each answer the first time you compute it.",
      problem: "Rung 1's recursion is correct but slow: ways(40) takes seconds. Count how many calls it really makes, then make every step computed once.",
      explain: [
        "`ways(5)` calls `ways(4)` and `ways(3)` — but `ways(4)` calls `ways(3)` again. The repeats multiply: the number of calls grows like 1.618ⁿ.",
        "Memoize: keep the finished answers (a dictionary, or `@cache`). Every step is then computed once, so `ways(n)` costs about n calls.",
      ],
      example: {
        caption: "How many calls plain recursion makes",
        steps: [
          "A base case is one call: `calls(0) = calls(1) = 1`.",
          "Any other call is itself plus both children: `calls(n) = 1 + calls(n − 1) + calls(n − 2)`.",
          "`calls(2) = 1 + 1 + 1 = 3` and `calls(3) = 1 + 3 + 1 = 5`.",
          "With `@cache`, each n is computed once: `ways(30)` drops from 2,692,537 calls to 31.",
        ],
      },
      code: "from functools import cache\n\n@cache\ndef ways(n):\n    if n <= 1:\n        return 1\n    return ways(n - 1) + ways(n - 2)",
      check: {
        type: "table",
        prompt: "Fill the blanks: the step counts, and how many calls plain (un-memoized) recursion makes.",
        rows: ["ways(n)", "calls, no memo"],
        cols: ["n=0", "n=1", "n=2", "n=3", "n=4", "n=5", "n=6"],
        cells: [
          ["1", "1", "2", null, "5", null, "13"],
          ["1", "1", "3", "5", null, "15", null],
        ],
        answer: [
          ["1", "1", "2", "3", "5", "8", "13"],
          ["1", "1", "3", "5", "9", "15", "25"],
        ],
        explain: "Counts are Fibonacci: 3 = 2 + 1 and 8 = 5 + 3. Calls follow `1 + calls(n − 1) + calls(n − 2)`: 9 = 1 + 5 + 3 and 25 = 1 + 15 + 9 — they grow even faster than the answers.",
      },
      hints: [
        "Top row: each entry is the sum of the two entries to its left.",
        "Bottom row: 1 for the call itself, plus the two entries to its left.",
        "`ways(3) = 3`, `ways(5) = 8`; `calls(4) = 1 + 5 + 3`.",
      ],
      xp: 40,
      task: null,
    },
    {
      id: "r3",
      title: "Rotten steps are zeros",
      idea: "A rotten step can't be stood on, so its count is 0 — and that zero flows into every step above it.",
      problem: "Now some steps are rotten, given as a set `rotten`. Change the memoized count so no climb ever lands on one.",
      explain: [
        "A climb that touches a rotten step is not a climb, so `ways(r) = 0` for every rotten step r.",
        "Nothing else changes: `ways(i)` still adds the two steps below, and the zeros simply drop out of the sums. Test for rotten first — step 1 can be rotten too.",
      ],
      example: {
        caption: "N = 4 with step 2 rotten",
        steps: [
          "`ways(0) = 1`, `ways(1) = 1`.",
          "Step 2 is rotten: `ways(2) = 0`.",
          "`ways(3) = ways(2) + ways(1) = 0 + 1 = 1`.",
          "`ways(4) = ways(3) + ways(2) = 1 + 0 = 1` — the single climb 0 → 1 → 3 → 4.",
        ],
      },
      code:
        "from functools import cache\n\ndef count(n, rotten):\n    @cache\n    def ways(i):\n        if i in rotten:\n            return 0\n        if i <= 1:\n            return 1\n        return ways(i - 1) + ways(i - 2)\n    return ways(n)",
      check: {
        type: "line",
        prompt: "Fill the blank so a rotten step contributes nothing.",
        code: "@cache\ndef ways(i):\n    if ____:\n        return 0\n    if i <= 1:\n        return 1\n    return ways(i - 1) + ways(i - 2)",
        accept: ["i in rotten", "(i in rotten)", "i in set(rotten)", "rotten.__contains__(i)"],
        explain: "`if i in rotten: return 0` — no climb ends on a rotten step. It has to come before `i <= 1`, because step 1 can be rotten too.",
      },
      hints: [
        "Which steps must have zero ways to reach them?",
        "Test whether `i` belongs to the rotten set.",
        "It's a membership test: `i in …`.",
      ],
      xp: 40,
      task: null,
    },
    {
      id: "r4",
      title: "Climb bottom-up",
      idea: "Fill the counts from the floor upward in one loop: no recursion depth, N steps of work.",
      problem: "Recursing to depth 100,000 crashes Python (the default limit is 1,000). Rewrite the count as a loop that fills an array `ways[0..n]`.",
      explain: [
        "`ways[i]` needs only `ways[i − 1]` and `ways[i − 2]`, and both are already filled if you go upward. So one `for` loop from 1 to n does it.",
        "Rotten steps stay 0: skip them and keep the zero from initialisation.",
      ],
      example: {
        caption: "N = 5, step 3 rotten",
        steps: [
          "Start: `ways = [1, 0, 0, 0, 0, 0]`.",
          "i = 1: `ways[1] = ways[0] = 1`.",
          "i = 2: `ways[2] = ways[1] + ways[0] = 2`.",
          "i = 3 is rotten: skip it, it stays 0.",
          "i = 4: `ways[4] = ways[3] + ways[2] = 0 + 2 = 2`.",
          "i = 5: `ways[5] = ways[4] + ways[3] = 2 + 0 = 2`.",
        ],
      },
      code:
        "def count(n, rotten):\n    ways = [0] * (n + 1)\n    ways[0] = 1\n    for i in range(1, n + 1):\n        if i in rotten:\n            continue\n        ways[i] = ways[i - 1]\n        if i >= 2:\n            ways[i] += ways[i - 2]\n    return ways[n]",
      check: {
        type: "order",
        prompt: "Assemble the loop. Two lines are decoys — leave them out.",
        lines: [
          "ways = [0] * (n + 1)",
          "ways[0] = 1",
          "for i in range(1, n + 1):",
          "    if i in rotten:",
          "        continue",
          "    ways[i] = ways[i - 1]",
          "    if i >= 2:",
          "        ways[i] += ways[i - 2]",
        ],
        distractors: ["    ways[i] = ways[i - 1] * ways[i - 2]", "for i in range(n, 0, -1):"],
        explain: "Initialise, seed the floor, then sweep upward. Skipping a rotten step leaves its 0 in place, so nothing above can borrow from it.",
      },
      hints: [
        "Create the array and seed the floor before the loop.",
        "Inside the loop, handle a rotten step first — then build `ways[i]` from the step below.",
        "Order: `ways = …`, `ways[0] = 1`, the `for`, the rotten skip, `ways[i] = ways[i - 1]`, then the `i >= 2` add.",
      ],
      xp: 50,
      task: null,
    },
    {
      id: "r5",
      title: "Keep the numbers small",
      idea: "Reduce modulo 1,000,000,007 after every addition: same final answer, tiny numbers.",
      problem: "With N = 100,000 the exact count has 20,899 digits. Python can hold it, but every addition crawls. Keep each stored count below 1,000,000,007.",
      explain: [
        "Remainders survive addition: (a + b) mod m = ((a mod m) + (b mod m)) mod m. So you can reduce after every step and the final remainder is unchanged.",
        "Python ints never overflow, so this is about speed: adding two 20,000-digit numbers costs hundreds of machine operations instead of one.",
      ],
      example: {
        caption: "Watch it with m = 10",
        steps: [
          "True counts: 1, 1, 2, 3, 5, 8, 13, 21, 34.",
          "Reduced mod 10 as you go: 1, 1, 2, 3, 5, 8, 3, 1, 4.",
          "Check one: 13 mod 10 = 3, and (5 + 8) mod 10 = 3.",
          "The last one: 34 mod 10 = 4, and (3 + 1) mod 10 = 4 — still exact.",
        ],
      },
      code:
        "MOD = 1_000_000_007\n\ndef count(n, rotten):\n    ways = [0] * (n + 1)\n    ways[0] = 1\n    for i in range(1, n + 1):\n        if i in rotten:\n            continue\n        ways[i] = ways[i - 1]\n        if i >= 2:\n            ways[i] = (ways[i] + ways[i - 2]) % MOD\n    return ways[n]",
      check: {
        type: "mcq",
        prompt: "Why reduce modulo at every step instead of once at the very end?",
        options: ["Python integers overflow past 2⁶³", "The final remainder would come out different", "Huge numbers make every addition slow", "`%` only works on small numbers"],
        answer: 2,
        explain: "Python ints are unbounded and the remainder is identical either way — reducing as you go is purely about speed. Each addition on a 20,899-digit number costs hundreds of word operations.",
      },
      hints: [
        "Would the answer change if you reduced only at the end? Try the m = 10 example.",
        "Python integers never overflow, so it isn't about correctness.",
        "Think about the cost of adding two 20,000-digit numbers — 100,000 times.",
      ],
      xp: 50,
      task: {
        prompt: "Read n (1 ≤ n ≤ 100,000) and print the number of ways to climb n steps with no rotten steps, modulo 1,000,000,007.",
        starter: "n = int(input())\nMOD = 1_000_000_007\n# count the climbs bottom-up, reducing as you go\n",
        tests: [
          { input: "1\n", output: "1\n" },
          { input: "5\n", output: "8\n" },
          { input: "10\n", output: "89\n" },
          { input: "100\n", output: "782204094\n" },
          { input: "100000\n", output: "967618232\n" },
        ],
      },
    },
  ],

  final: {
    assemble: [
      "Rung r1 gives the recurrence: the last move comes from one or two steps below, so `ways[i] = ways[i − 1] + ways[i − 2]`.",
      "Rung r2 says compute every step once, and rung r4 turns that into a single loop from the floor up — 100,000 iterations and no recursion depth.",
      "Rung r3 pins every rotten step to 0, and rung r5 keeps each count below 1,000,000,007.",
    ],
    labels: [
      { rung: "r3", lines: [6, 6], note: "rotten steps in a set: O(1) lookups" },
      { rung: "r4", lines: [8, 10], note: "one array, filled from the floor up" },
      { rung: "r3", lines: [11, 12], note: "a rotten step keeps its 0" },
      { rung: "r1", lines: [13, 14], note: "the last move came from one or two steps below" },
      { rung: "r5", lines: [15, 15], note: "reduce after every addition" },
    ],
    code: "import sys\n\ndef main():\n    data = sys.stdin.read().split()\n    n, m = int(data[0]), int(data[1])\n    rotten = set(int(x) for x in data[2:2 + m])\n    MOD = 1_000_000_007\n    ways = [0] * (n + 1)\n    ways[0] = 1\n    for i in range(1, n + 1):\n        if i in rotten:\n            continue\n        ways[i] = ways[i - 1]\n        if i >= 2:\n            ways[i] = (ways[i] + ways[i - 2]) % MOD\n    print(ways[n])\n\nmain()\n",
    complexity: "O(N + M) time, O(N) memory",
    pitfalls: [
      "Recursing to depth 100,000 blows past Python's default recursion limit of 1,000 — go bottom-up.",
      "Skipping the modulo still prints the right remainder at the end, but every addition crawls through 20,000-digit numbers.",
      "Testing `i in rotten` against a list makes the loop O(N·M). Use a set.",
    ],
    tests: [
      {"input": "1 0\n", "output": "1\n", "name": "single step"},
      {"input": "2 1\n1\n", "output": "1\n", "name": "first step rotten"},
      {"input": "3 2\n1\n2\n", "output": "0\n", "name": "two rotten in a row"},
      {"input": "10 0\n", "output": "89\n", "name": "no rotten steps"},
      {"input": "8 1\n7\n", "output": "13\n", "name": "rotten just below the top"},
      {"input": "9 4\n2\n4\n6\n8\n", "output": "1\n", "name": "every even step rotten"},
      {"input": "10 5\n1\n3\n5\n7\n9\n", "output": "1\n", "name": "every odd step rotten"},
      {"input": "50 12\n2\n6\n11\n13\n16\n18\n22\n26\n30\n33\n36\n48\n", "output": "4272\n", "name": "random, N = 50"},
      {"input": "1000 60\n4\n14\n41\n78\n111\n114\n149\n156\n172\n183\n197\n202\n219\n241\n249\n261\n294\n301\n304\n333\n343\n382\n400\n415\n417\n438\n462\n474\n491\n497\n555\n578\n584\n600\n604\n615\n625\n632\n666\n674\n676\n707\n713\n715\n755\n786\n826\n833\n835\n841\n847\n850\n867\n889\n908\n914\n924\n928\n930\n947\n", "output": "382099799\n", "name": "random, N = 1,000"},
      {"input": "100000 0\n", "output": "967618232\n", "name": "N = 100,000, no rotten"},
      {"input": "100000 1000\n41\n80\n370\n388\n443\n531\n568\n638\n716\n777\n802\n843\n1064\n1243\n1272\n1393\n1526\n1636\n1655\n1861\n1917\n1927\n2085\n2127\n2147\n2192\n2260\n2272\n2280\n2334\n2372\n2382\n2446\n2562\n2792\n2888\n2963\n3014\n3316\n3329\n3423\n3617\n3724\n3873\n4008\n4243\n4358\n4443\n4693\n4719\n4793\n4859\n5078\n5139\n5216\n5258\n5301\n5317\n5319\n5335\n5364\n5393\n5513\n5595\n5612\n5634\n5656\n5693\n5776\n5877\n5890\n6093\n6250\n6478\n6739\n6749\n6770\n6782\n6833\n6917\n7082\n7107\n7140\n7375\n7437\n7468\n7482\n7523\n7526\n7564\n7608\n7706\n7841\n7891\n8002\n8392\n8416\n8462\n8589\n8674\n8729\n8752\n8761\n9009\n9017\n9046\n9297\n9625\n9631\n9652\n9805\n9870\n9934\n9963\n10049\n10084\n10191\n10340\n10700\n10803\n11112\n11216\n11303\n11349\n11423\n11493\n11653\n11709\n11860\n12163\n12397\n12407\n12436\n12565\n12569\n12635\n12673\n12774\n12811\n12861\n12870\n12947\n12953\n13019\n13077\n13164\n13369\n13430\n13470\n13645\n13847\n13941\n14179\n14189\n14368\n14391\n14624\n14665\n14812\n14956\n14999\n15126\n15246\n15453\n15597\n15717\n15835\n16097\n16256\n16398\n16423\n16580\n16592\n16669\n16716\n16808\n16828\n16875\n17317\n17418\n17449\n17491\n17515\n17537\n17563\n17582\n17607\n17878\n18207\n18332\n18534\n18645\n18682\n18844\n18910\n18912\n19024\n19043\n19238\n19293\n19350\n19404\n19430\n19449\n19509\n19545\n19664\n19862\n19866\n19888\n19920\n19934\n19983\n20034\n20307\n20399\n20572\n20587\n20656\n20667\n20768\n20822\n20879\n21089\n21280\n21291\n21481\n21539\n21589\n21833\n21976\n21993\n22162\n22334\n22534\n22548\n22771\n22780\n22912\n23094\n23123\n23300\n23510\n23900\n23976\n24184\n24321\n24499\n24545\n24617\n24640\n24722\n24849\n24905\n24951\n25138\n25306\n25364\n25390\n25690\n25704\n25830\n25934\n26078\n26167\n26310\n26380\n26385\n26604\n26747\n26858\n26887\n27075\n27160\n27503\n27556\n27577\n27654\n27800\n27836\n27965\n28145\n28573\n28655\n28844\n29026\n29125\n29325\n29425\n29431\n29603\n29857\n29907\n29948\n30130\n30375\n30413\n30512\n30525\n30581\n30672\n30685\n30722\n30739\n30785\n30827\n30900\n31066\n31117\n31155\n31196\n31278\n31642\n31653\n31903\n32040\n32133\n32335\n32424\n32592\n33018\n33077\n33184\n33257\n33311\n33480\n33636\n33701\n33787\n33789\n33920\n33924\n34119\n34227\n34422\n34600\n34836\n34838\n34850\n35054\n35116\n35283\n35360\n35470\n35472\n35533\n35661\n35681\n35945\n36048\n36168\n36191\n36234\n36240\n36286\n36596\n36687\n36715\n36761\n36771\n36834\n36867\n36965\n36985\n37087\n37256\n37260\n37354\n37356\n37363\n37381\n37474\n37514\n37641\n37653\n37819\n37828\n37887\n37940\n37947\n38069\n38086\n38479\n38560\n38803\n38837\n38884\n38900\n39147\n39243\n39842\n39895\n39965\n39984\n40056\n40134\n40330\n40373\n40479\n40582\n40668\n40714\n40739\n40813\n40923\n40975\n41017\n41034\n41093\n41217\n41244\n41336\n41377\n41400\n41659\n41683\n41715\n41761\n41804\n41844\n41903\n41944\n41990\n42042\n42048\n42151\n42213\n42255\n42374\n42425\n42599\n42603\n42635\n42644\n42741\n42761\n42795\n43023\n43058\n43139\n43158\n43420\n43478\n43497\n43552\n43671\n44185\n44244\n44254\n44335\n44408\n44481\n44688\n44755\n45047\n45161\n45495\n45511\n45664\n45727\n45880\n46009\n46052\n46287\n46504\n46583\n46594\n46609\n46694\n46750\n46829\n46832\n46881\n46931\n47154\n47175\n47178\n47501\n47572\n47603\n47776\n47856\n47926\n47942\n48058\n48419\n48527\n48541\n48597\n48618\n48655\n48659\n48684\n48727\n48757\n48868\n48999\n49021\n49096\n49099\n49255\n49402\n49431\n49444\n49585\n49650\n49667\n49708\n49762\n49820\n49898\n49918\n49969\n50182\n50257\n50260\n50267\n50367\n50451\n50497\n50804\n50897\n50923\n50970\n50986\n51034\n51036\n51093\n51235\n51729\n51796\n51812\n51822\n52079\n52103\n52190\n52504\n52618\n52686\n52732\n52826\n52849\n52872\n52946\n53003\n53630\n53705\n53749\n53904\n54115\n54293\n54345\n54604\n54806\n54812\n55029\n55120\n55368\n55742\n55754\n55859\n56100\n56146\n56169\n56260\n56454\n56496\n56563\n56668\n56991\n57007\n57052\n57145\n57205\n57357\n57453\n57542\n57726\n57735\n57756\n57829\n57856\n58064\n58105\n58170\n58413\n58632\n58760\n58833\n59030\n59039\n59240\n59391\n59451\n59493\n59554\n59711\n59740\n60209\n60569\n60666\n61059\n61203\n61227\n61242\n61387\n61549\n61608\n61637\n61776\n61936\n61966\n61989\n62013\n62109\n62229\n62625\n62730\n62890\n62910\n63073\n63079\n63152\n63229\n63321\n63376\n63643\n63684\n63856\n63865\n63887\n64449\n64596\n64649\n64721\n64977\n65133\n65234\n65266\n65299\n65311\n65385\n65392\n65516\n65574\n65662\n65694\n65947\n66177\n66186\n66219\n66421\n66427\n66543\n66626\n66816\n66832\n66867\n66886\n66943\n66947\n67084\n67147\n67259\n67416\n67444\n67554\n67574\n67675\n67711\n67721\n67763\n67795\n67848\n67851\n68001\n68161\n68291\n68480\n68511\n68642\n68664\n68671\n68679\n68739\n68797\n68871\n68947\n69011\n69037\n69305\n69325\n69431\n69449\n69534\n69711\n69729\n69818\n69876\n69880\n69935\n70040\n70135\n70160\n70168\n70265\n70327\n70491\n70682\n70854\n70886\n71025\n71167\n71299\n71425\n71453\n71570\n71606\n71750\n71917\n71975\n72034\n72036\n72053\n72250\n72257\n72359\n72404\n72468\n72472\n72480\n72862\n72868\n72877\n73023\n73199\n73278\n73293\n73388\n73454\n73477\n73587\n73615\n73672\n73927\n73997\n74142\n74170\n74322\n74332\n74341\n74353\n74491\n74587\n74596\n74725\n75398\n75455\n75488\n75903\n76002\n76149\n76400\n76403\n76564\n76712\n76861\n76935\n77210\n77226\n77341\n77398\n77430\n77588\n77679\n77702\n77776\n77795\n77898\n77909\n77957\n78125\n78133\n78138\n78259\n78279\n78330\n78344\n78358\n78560\n78733\n78915\n78944\n78978\n79126\n79165\n79265\n79404\n79652\n79715\n79838\n80142\n80349\n80410\n80549\n80570\n80602\n80658\n80914\n80930\n80990\n81063\n81112\n81197\n81237\n81253\n81355\n81409\n81415\n81428\n81449\n81580\n81589\n81685\n81715\n81839\n81884\n81953\n82057\n82074\n82292\n82341\n82380\n82451\n82484\n82705\n82851\n82938\n82962\n83110\n83120\n83244\n83417\n83634\n83690\n83723\n83725\n83924\n84102\n84592\n84646\n84673\n84703\n84883\n84975\n85039\n85123\n85139\n85194\n85310\n85516\n85659\n85701\n85757\n85805\n85855\n85947\n86139\n86174\n86182\n86209\n86234\n86458\n86518\n86525\n86532\n86562\n86698\n86785\n86808\n86855\n87054\n87120\n87151\n87194\n87622\n87653\n87692\n87765\n87890\n87943\n88079\n88130\n88136\n88430\n88509\n88642\n88731\n88756\n88818\n89035\n89063\n89077\n89167\n89229\n89360\n89560\n89578\n89585\n89863\n89986\n90072\n90116\n90152\n90188\n90415\n90523\n90590\n90598\n90652\n90738\n90797\n90892\n91035\n91112\n91165\n91218\n91315\n91398\n91443\n91503\n91691\n91693\n91728\n92212\n92333\n92422\n92475\n92590\n92880\n93080\n93140\n93241\n93309\n93326\n93359\n93388\n93399\n93447\n93465\n93484\n93919\n94048\n94077\n94229\n94381\n94390\n94446\n94929\n95062\n95152\n95220\n95380\n95670\n95686\n95728\n95882\n95946\n96224\n96241\n96264\n96279\n96340\n96365\n96442\n96489\n96662\n96771\n97209\n97286\n97398\n97671\n97737\n97852\n98237\n98379\n98627\n98663\n98880\n98910\n98950\n99275\n99454\n99534\n99547\n99712\n99765\n99842\n99931\n99977\n", "output": "646908479\n", "name": "N = 100,000, 1,000 rotten"},
      {"input": "100000 2\n50000\n50001\n", "output": "0\n", "name": "N = 100,000, a gap of two"},
    ],
    xp: 200,
  },
};
