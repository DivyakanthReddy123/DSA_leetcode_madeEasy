# C — How the best practitioners train DSA, and what OPTIMAL// should copy

Research brief · compiled 2026-11-17 · scope: coding-interview prep **and** competitive-programming (CP) training.
Companion to [LEARNING_SCIENCE.md](../LEARNING_SCIENCE.md) (the verified learning-science references live there),
[CURRICULUM.md](../CURRICULUM.md) and [ROUTINE.md](../ROUTINE.md).

**Evidence tags used on every claim**

- **[EXP]**: controlled experiments or meta-analyses (learning science).
- **[OBS]**: observational platform data (correlations from self-selected users; not causal).
- **[PRAC]**: advice from a named, strong practitioner, coach or platform. This is expert opinion, not tested.
- **[FOLK]**: a community rule of thumb we could not trace to an authoritative source. Treat it as a starting value only.

`[S#]` points to the source list at the end. Every source was opened, or, where a site blocks automated readers,
checked through its official GitHub source or a search index. The list says which.
Everything below is paraphrased; nothing is quoted at length.

---

## TL;DR

1. **The roadmaps agree.** Blind 75 / Grind 75, NeetCode, LeetCode's plans, the "14 patterns" and USACO Guide all use
   **75–170 curated problems in ~15–20 patterns**. The order is: linear patterns first (two pointers, sliding window,
   stack, binary search), then trees, then heaps/tries, then graphs, then advanced graphs. For interviews, DP comes late.
   All of them explicitly discourage solving for volume.
2. **The concrete practice rules come from CP coaches.** Pick problems where you are "missing one small step". Struggle
   while you still have ideas (≈15–40 min, longer for hard problems). Read the solution only until you are unstuck.
   **Always re-implement it yourself**, then ask how you could have found it.
3. **The main failure mode is "I read it, so I know it".** This is a measured metacognitive illusion (Koriat & Bjork).
   Only testing yourself later, by re-solving cold, corrects it.
4. **Interview performance is noisy.** In interviewing.io's data only ~1 in 4 people were consistent. So run
   **several** mock interviews with think-aloud and feedback, and start before you feel ready.
5. **OPTIMAL// already has most of the right pieces.** The biggest gains are in three places:
   - what happens **after** a hint or solution;
   - **hiding pattern labels** so the learner practises *choosing* the pattern;
   - **reordering Season 2** so linear patterns come before trees and graphs.

---

## (a) Findings: practice rule · who · why · what to change

### F1 · Practise a small curated set organised by pattern, not a large pile
- **Who [PRAC]:**
  - Yangshun Tay's Blind 75, then its successor Grind 75 (Tech Interview Handbook, "TIH") [S1–S3].
  - NeetCode: the roadmap plus the 150 list. NeetCode argues against grinding hundreds of problems, because most
    questions reduce to a couple of dozen patterns [S4, S5].
  - LeetCode's own plans: *LeetCode 75* (for 1–3 months of prep) and *Top Interview 150* (for 3+ months) [S6].
  - Fahim ul Haq's "14 patterns" article, the idea behind Grokking [S7].
- **Numbers they agree on:**
  - 75 problems as a minimum, 150–170 for comfort.
  - Grind 75 is the top 75 of a ranked pool of 169 [S2].
  - TIH's full plan is ~3 months at ~11 h/week [S3].
- **Why:** worked examples and subgoal labels build reusable schemas (LEARNING_SCIENCE §5) [EXP]. But worked-example
  gains are strongest on structurally similar problems (Sweller & Cooper). So the set must vary *within* each pattern.
- **Change:**
  - Grow the ranked pool from 70 to **~170 by the end of Season 2**.
  - Tag every problem with one primary pattern from the NeetCode category list.
  - Show coverage per pattern (e.g. "Trees 9/15").
  - Don't add more volume until the rating plateaus.

### F2 · Learn a topic in a block, then switch to mixed, *unlabeled* practice
- **Who [PRAC]:**
  - Errichto: study one topic with tutorials and problems, then go back to random problems so you learn to recognise
    patterns [S12].
  - TIH: go breadth-first, or depth-first then breadth, and keep some breadth so earlier topics aren't forgotten [S3].
  - NeetCode: the pattern-grouped 150 first, then the full mixed list [S5].
- **Why [EXP]:** interleaving improves discrimination between similar categories (g = 0.42, strongest for confusable
  ones), even though it *feels* worse during practice (Brunmair & Richter 2019; Rohrer & Taylor 2007;
  LEARNING_SCIENCE §3). In an interview the hard part is choosing the pattern, and a labelled list gives that away.
- **Change:**
  - Each episode gets a short **blocked** set: 4–6 matches with the pattern visible.
  - After that, the default ranked queue becomes **unlabeled**: topic and pattern tags stay hidden until you submit.
  - In the MATCH step, the learner rates 2–3 candidate patterns *Likely / Neutral / Unlikely*. This is the Match step
    of CodePath's UMPIRE [S9].
  - The app logs **pattern-pick accuracy**.

### F3 · Difficulty: "slightly above you" means missing one small step
- **Who [PRAC]:**
  - Errichto: pick problems slightly above your level, not easy but usually solvable [S12].
  - USACO Guide (Darren Yao): the right level is when you struggle for a while or miss one small step. Missing several
    steps means the problem is too hard [S10].
- **[FOLK]:** fixed offsets like "+200 above your Codeforces rating" circulate in Codeforces blog comments, with values
  from about +100 to +400. We found no authoritative source, so don't hard-code one.
- **Why:** this matches the ~75% success target of Elo-based adaptive practice (Klinkenberg et al.; LEARNING_SCIENCE §1)
  [EXP].
- **Change:**
  - Keep the 75% target (50% for Stretch).
  - Add a one-tap self-report after each match: *"Key steps I was missing: 0 / 1 / 2+"*.
  - Two "2+" answers in a row on the same pattern: drop that pattern's band by ~100 points, or route to its lab.
  - For any pool problem that appeared in a LeetCode weekly or biweekly contest (weekly 63 onward), seed its rating
    from **zerotrac's Elo/MLE problem ratings** [S17] instead of a hand estimate.

### F4 · Struggle until you are *out of ideas*, not until a clock rings
- **Who (USACO Guide coaches [S10]) [PRAC]:** they disagree, and that is useful.

  | Coach | When to look at hints or the editorial |
  |---|---|
  | Darren Yao | After you've run out of ideas: ~15–20 min on a Bronze problem, ~30–40 min on Silver. |
  | Benjamin Qi | Continue while new ideas keep coming. Otherwise peek at the tags, read part of the editorial, or set the problem aside. |
  | Nathan Wang | Sometimes after as little as 15–20 min; stop when frustrated. |
  | Nathan Chen | After 1–5 h of no progress (high-end CP). |
  | Siyong Huang (dissent) | Hints are overrated; read the editorial. |
  | Errichto [S12] | After 20–30 min stuck (~1 h for harder problems). "Stuck" means no ideas left. |

- **Why [EXP]:**
  - Attempting before instruction helps on average (productive failure, g = 0.36; Sinha & Kapur 2021).
  - Even *failed* retrieval attempts improve learning of the answer you see afterwards (Kornell, Hays & Bjork 2009)
    [S25].
  - Time spent stuck with no ideas adds time without adding these benefits.
- **Change:**
  - Keep the 15/25/35-minute hint ladder, but make it **idea-aware**.
  - Every 5 min, a silent check asks: "New idea since the last check? Y/N".
  - Two **N** answers in a row unlock the next hint early. **Y** answers keep the clock running (Qi's rule).
  - Scale the base timer by the rating gap: ≈15 min below your band, 25–30 at your band, 45–60 for Stretch matches
    and Boss Raid rungs.

### F5 · After reading a solution: implement it yourself, then explain how you could have found it
- **Who [PRAC]:** strong agreement.
  - Darren Yao: read the editorial step by step only until you're unstuck, then finish alone. Read code only as a
    last resort [S10].
  - Benjamin Qi: unless you understand it perfectly, always implement it [S10].
  - Michael Cao: implement every editorial you read, and think about how you would have reached it [S10].
  - Errichto: understand, implement, then read other people's code for simpler approaches [S12].
  - NeetCode: review and re-solve [S5].
- **Why [EXP]:**
  - Generating beats reading (generation effect; Slamecka & Graf).
  - Self-explanation prompts: g = 0.55 (Bisra et al.).
  - Judging your learning while the answer is in view causes overconfidence: Koriat & Bjork's **foresight bias**
    [S20].
  - That bias is reduced mainly by test experience [S21].
- **Change:** add an **Editorial mode**.
  1. **Staged reveal:** one-sentence idea → key insight or state → pseudocode → code. Before each stage, the app
     asks "try again first?".
  2. **Re-type:** after any reveal, the editor clears. The code must be **typed (paste disabled)** and must pass
     before the match closes.
  3. **Missing insight:** a required one-line note, *"I didn't see that ___"*. It becomes a flashcard and the first
     hint on the rematch.

### F6 · Re-solve on a schedule; a problem counts as learned only when you can produce it cold
- **Who [PRAC]:**
  - NeetCode: people forget problems within about a month, so review and re-solve [S5].
  - TIH: keep earlier topics in rotation [S3].
  - USACO Guide coaches and Errichto: implement after reading the editorial [S10, S12].
- **Why [EXP]:** successive relearning (Rawson & Dunlosky 2011) and retrieval practice (Roediger & Karpicke 2006);
  see LEARNING_SCIENCE §2.
- **Change:** upgrade rematches.
  - Any match with Hint ≥ 2 or a solution view goes onto a **1 → 3 → 7 → 21-day** ladder.
  - It retires only after **3 clean solves**: no hints, under the target time. This is the successive-relearning
    criterion.
  - From the second rematch on, sometimes serve a **sibling problem** with the same pattern instead of the identical
    one. That tests transfer and catches memorised answers.

### F7 · Use the same explicit framework every time
The sequence: restate → example → constraints → brute force → better idea → complexity → code → test.
- **Who [PRAC]:**
  - **CodePath UMPIRE** [S9]:
    - **Understand:** clarify with test cases, including edge cases.
    - **Match:** list candidate patterns.
    - **Plan:** draw it and write pseudocode.
    - **Implement.**
    - **Review:** trace the code like a bug hunter.
    - **Evaluate:** complexity and trade-offs.
  - **TIH cheatsheet** [S8]:
    - Restate the problem and ask 2–3 clarifying questions.
    - Walk through a small example.
    - Compare approaches and their trade-offs.
    - State time and space *before* coding.
    - Think aloud while coding.
    - Afterwards, scan for bugs, test edge cases and restate the complexity.
- **Why [EXP, moderate]:**
  - Explicit problem-solving stages plus self-monitoring helped programmers (Loksa et al. 2016).
  - Working a test case by hand first reduced misreading errors (Prather et al. 2019; Denny et al. 2019).
  - See LEARNING_SCIENCE §6.
- **Change:** the 6-step match protocol already mirrors UMPIRE. Add two **soft, logged** gates:
  1. **Complexity first:** enter the target Big-O (from the constraints) and the brute-force Big-O before the editor
     unlocks.
  2. **Hand-trace check:** before Submit, type the expected output for your own small example.

### F8 · Mock interviews: think aloud, get feedback, and do several, because single results are noisy
- **Who [PRAC]:**
  - TIH: interviewing is a skill you rehearse until it's second nature [S11].
  - TIH: swap mock interviews with a friend, with feedback in both directions [S11].
  - TIH: start scheduling mocks about **60% of the way through** the study plan [S3].
- **Data [OBS]:**
  - Aline Lerner (interviewing.io; data from Jan 2016, 299 interviews) [S13]:
    - Only about **25%** of people performed consistently across interviews.
    - People whose average score passed still failed a single interview up to ~22% of the time.
  - interviewing.io's "Am I ready for FAANG" survey [S14]:
    - **5+ real interviews** went with higher phone-screen pass rates: Facebook 40% → 71%, Amazon 65% → 81%.
    - The number of mock interviews was the clearest factor for Google.
    - The author says this is correlational: a proxy for feedback and communication practice.
    - The popular claim "5 mocks double your chances" appears on third-party sites; we did **not** find it in the
      analysis we read.
- **Why:** practising under realistic conditions with feedback; explaining to someone else helps retention
  (Fiorella & Mayer 2013) [EXP, moderate]. Because results are noisy, one bad mock tells you little; several tell
  you a lot.
- **Change:** add a **Mock Room** mode.
  - **Format:** 45 min, one unseen medium (or two easies), pattern hidden.
  - **Narration required:** a typed think-aloud box or a voice memo.
  - **Scoring:** Claude, acting as the interviewer, scores four axes (communication · problem solving · code ·
    testing) and lists 3 concrete fixes. This rubric is **our proposal**, built from the TIH cheatsheet behaviours
    [S8].
  - **Schedule:** unlock at 60% of Season 2; aim for **≥ 5 mocks** before real interviews.
  - Add an "interviewer" prompt to the three existing coach prompts.

### F9 · Simulate contests, then upsolve the *nearest* misses
- **Who [PRAC]:**
  - Errichto: after each contest, upsolve one or two unsolved problems and skip the very hard ones [S12].
  - USACO Guide (Siyong Huang): do virtual contests, or time yourself at real-contest speed [S10].
  - USACO Guide (William Lin): practise under real contest time limits [S10].
- **Why [EXP]:** upsolving turns a failed attempt into the "attempt, then study" sequence that helps
  (Kornell et al. [S25]).
- **Change:**
  - After the Saturday mock contest, auto-create an **Upsolve** queue with the 1–2 unsolved problems **closest to
    your rating** (not the hardest), due Sunday or Monday.
  - Each one goes through Editorial mode (F5) and then onto the rematch ladder (F6).

### F10 · Solve problems more than you study algorithms
- **Who [PRAC / opinion]:**
  - Errichto: mostly just solve problems, and look up an algorithm when a problem needs it [S12].
  - Errichto: a small technique needs a few problems; a big topic like DP needs tens; don't spend months on one
    topic [S12].
  - Um_nik's tongue-in-cheek Codeforces post (c. 2021): stop learning fancy algorithms, solve problems, learn binary
    search [S15]. It's a meme, but a widely cited one.
- **Why [EXP]:**
  - What learners *do* with a visualisation matters more than watching it (Hundhausen et al. 2002).
  - Deliberate practice explains only part of performance (Macnamara et al. 2014), so method matters, not just hours.
- **Change:**
  - Show the minutes **watched : solved** ratio; target ≤ 1 : 4.
  - Make ROUTINE house rule 3 explicit: the next briefing unlocks only after ≥ 4 matches in the current episode's set.

### F11 · Train on proven, sequenced problem sets that have editorials
- **Who [PRAC]:**
  - **USACO Guide** [S16]:
    - Each module = starred resources to read first, plus practice problems.
    - Difficulty labels are relative to that module only.
    - You don't need to solve every problem, but starred ones are strongly recommended.
    - Bronze → Gold is meant to be followed in order.
  - **CSES Problem Set:** 400 problems in 18 categories (e.g. 23 DP, 36 graph) [S19], paired with Antti Laaksonen's
    free *Competitive Programmer's Handbook* [S18].
  - **AtCoder Educational DP Contest:** 26 problems (A *Frog 1* … Z *Frog 3*), each a classic DP type [S22].
  - **CP-Algorithms:** a volunteer English reference, translated and extended from e-maxx. Use it for lookups; it
    is not a course [S23].
  - Errichto recommends the Handbook for beginners and prefers problems that have editorials and public
    solutions [S12].
- **Why [EXP]:** varied practice within a category, plus fading from worked examples to independent solving
  (Renkl & Atkinson 2003).
- **Change:**
  - Build a **"DP Gauntlet"** of Boss Raids from AtCoder DP A–Z:

    | AtCoder DP problem | Where it fits |
    |---|---|
    | A/B *Frog* | S1 E02/E04 |
    | D/E *Knapsack* | the knapsack episode |
    | F *LCS* | 2-D DP |
    | G *Longest Path* | after topological sort |
    | H *Grid 1* | grid DP |
    | P *Independent Set*, V *Subtree* | tree DP (Season 3) |

  - Check that each problem passes in Python before adding it.
  - Star the must-do problems in each episode, USACO-style, so the learner knows the rest are optional.

### F12 · Retention mechanics: what works and what backfires
- **What LeetCode does [product facts, mostly from LeetCode's own forum posts]:**
  - One **Daily Challenge** per day; solving it before midnight UTC extends your streak and earns LeetCoins [S24].
  - A **monthly badge** for finishing all non-premium daily problems [S24].
  - **Time Travel Tickets**, bought with coins, to make up a missed day [S24].
  - Study plans with a completion badge [S6].
  - Weekly and biweekly contests.
- **Why / caution [EXP]:**
  - A same-time daily slot and if-then plans help habits form (LEARNING_SCIENCE §7).
  - Gamification effects are small, and controlling rewards can undermine motivation (Sailer & Homner 2020;
    Ryan & Deci 2000).
  - A strict streak can push you to solve easy problems just to keep the count.
- **Change:**
  - OPTIMAL//'s "minimum viable day" already works as streak repair.
  - Add a **monthly season badge** for ≥ 20 active days, each with at least one ranked match or rematch. It rewards
    learning actions, not counts.
  - Never give XP for raw problem count.

### F13 · Avoid the two classic pitfalls: grinding without reflection, and memorising answers
- **Who [PRAC]:**
  - TIH: learn patterns instead of memorising answers [S1].
  - NeetCode: patterns over volume [S5].
  - Fahim ul Haq: the whole point of the 14 patterns is to stop grinding hundreds of problems [S7].
  - Errichto: return to random problems after a topic block [S12].
- **Why [EXP]:**
  - The illusion of competence (Koriat & Bjork) [S20].
  - Self-explanation (Bisra et al.).
  - A pattern list turns into memorisation when the pattern is always given to you (see F2).
- **Change:**
  - Give the debrief note a fixed template: **signal** (what in the statement pointed to it) → **pattern** →
    **key step** → **missing insight**.
  - Feed Pattern Flick from the learner's own signals.
  - Review the week's missing insights every Sunday (see the protocol below).

---

## (b) Consensus topic order for Season 2+

### What each roadmap does (verified)

| Source | Order (abbreviated) |
|---|---|
| **NeetCode** roadmap / 150: category order in the official repo [S4] | Arrays & Hashing → Two Pointers → Sliding Window → Stack → Binary Search → Linked List → Trees → Tries → Heap/PQ → Backtracking → Graphs → Advanced Graphs → 1-D DP → 2-D DP → Greedy → Intervals → Math & Geometry → Bit Manipulation |
| **TIH** 3-month plan [S3] | W1 array, string, hash table, recursion → W2 sorting & searching, matrix, linked list, queue, stack → W3 tree, graph, heap, trie → W4 interval, DP (low priority), binary, math, geometry → W5–12 the Grind 75 questions |
| **Blind 75** 5-week schedule (50 questions) [S1] | arrays & strings → linked lists, strings, matrix → trees, graphs, heaps → advanced heaps, tries → DP (optional, low ROI) |
| **"14 patterns"** (Grokking) [S7] | sliding window, two pointers, fast/slow pointers, merge intervals, cyclic sort, in-place LL reversal, tree BFS, tree DFS, two heaps, subsets, modified binary search, top-K, k-way merge, topological sort |
| **USACO Guide** Silver → Gold [S16] | Silver: prefix sums → two pointers → binary search → custom sorting → greedy with sorting → priority queues → graph traversal → flood fill → intro trees → functional graphs → bitwise. Gold: DP (intro, knapsack, grids, LIS, bitmask, range, digit) → unweighted shortest paths → DSU → topological sort → Dijkstra → MST → stacks, sliding window → tree DP |

### Where they agree
1. **Linear patterns come before trees and graphs in every list:** two pointers, sliding window, stack, binary search.
2. **Trees before graphs.** Graph traversal (BFS/DFS, flood fill) comes before advanced graphs: topological sort,
   union-find, Dijkstra, MST.
3. **Heaps and tries come right after trees.**
4. **DP comes after recursion and backtracking.** For interviews DP is low priority (TIH, Blind). CP puts it earlier:
   USACO Gold opens with DP.
5. **Intervals, bit manipulation and math/geometry come last.**

### Recommended order for OPTIMAL// (our synthesis, not a quoted list)

Season 1 already covers recursion, memoization, backtracking, 1-D DP and greedy (including interval scheduling).
Calibration decides whether Part A runs as a full arc or as one fast "bootcamp" episode.
Problem numbers are LeetCode IDs, chosen to avoid premium problems; "(+…)" means problems already in the pool.

| # | Episode (working title) | Builds on | New problems | Starred examples |
|---|---|---|---|---|
| **A1** | Two Pointers & Sliding Window | arrays | 8–10 | 125, 167, 42, 424, 567, 76 (+3, 11, 15, 121) |
| **A2** | Binary Search: sorted array → "on the answer" | arrays, monotone predicate | 7–8 | 74, 153, 875, 1011, 981, 410 (+704, 33) |
| **A3** | Stacks & Monotonic Stack/Deque | arrays | 6–7 | 155, 150, 853, 84, 239, 496 (+20, 739) |
| **B1** | Trees Think Recursively (DFS return values, BFS levels, BST) | S1 recursion, queue | 12–15 | 102, 199, 572, 235, 230, 105, 1448, 297 (+9 tree problems) |
| **B2** | Tries (short) | trees, hash map | 3 | 208, 211, 212 |
| **B3** | Heaps & Top-K (two heaps, k-way merge) | trees, arrays | 6–7 | 703, 1046, 973, 215, 621, 295, 23 (+347) |
| **C1** | Flood the Map (graph DFS/BFS, multi-source BFS) | trees, queue/stack | 8–10 | 200, 695, 133, 994, 417, 130, 547, 127 |
| **C2** | Order of Operations (topological sort, cycle detection) | C1 | 3–4 | 207, 210, 802, 1462 (+ AtCoder DP *G*) |
| **C3** | Who's Connected? (Union-Find) | C1 | 3–4 | 684, 547 (redo with DSU), 1584 (Kruskal) |
| **C4** | The Weighted Road (Dijkstra; MST optional) | C1 + B3 heap | 4–5 | 743, 1631, 787, 778 |
| **D1** | Two Strings, One Table (2-D DP) | S1 DP | 8–10 | 97, 115, 221, 329 (+62, 64, 1143, 72) |
| **D2** | Knapsack & Interval DP | D1 | 5–6 | 474, 1049, 312 (+416, 518, 494, 322) |
| **D3** | Intervals & Sweep | sorting, S1 greedy | 4–5 | 57, 986, 1851 (+56, 435, 452) |
| **D4** | Bits | — | 5 | 136, 191, 338, 268, 371 |

**Total ≈ 90–110 new problems**, which brings the pool to about 160–180. For scale: Grind 75's full pool is 169 and
NeetCode's list is 150. That is a sensible "interview-ready" stopping point. The per-episode counts are *our*
recommendation, following Errichto's rule of thumb: a few problems for a small technique, tens for a big topic [S12].

**Season 3 ("stronger problem solver", CP-flavoured):**
- AtCoder DP Gauntlet (A–Z).
- DP on trees and bitmask DP.
- Prefix sums and difference arrays.
- The CSES *Sorting & Searching* and *Graph* sections.
- Fenwick and segment trees (CP only).
- String algorithms.

The system-design track stays as planned.

**Why put linear patterns ahead of trees** (this changes the order in CURRICULUM.md, which starts S2 with trees):
- Every roadmap does it, and these are among the most common interview patterns.
- Later material builds on them:
  - A3's monotonic deque is the tool behind sliding-window maximum (239).
  - A2's binary search on the answer is one way to solve graph problems like 1631 and 778.
- After a recursion-heavy Season 1, a lighter arc lets the S1 rematches space out before B1 reuses recursion on trees.
- If calibration shows the learner already wins these problems at their band, compress A1–A3 into one bootcamp
  episode and start at B1.

---

## (c) Top 8 app changes, ranked by impact vs effort

| Rank | Change | Impact | Effort | From |
|---|---|---|---|---|
| **1** | **Editorial mode:** staged reveal → blank editor, no paste, must pass → required "missing insight" note that becomes a flashcard and the rematch's first hint | High | Low–Med | F5, F6, F13 |
| **2** | **Unlabeled interleaved queue** after each episode's blocked set, plus Likely/Neutral/Unlikely pattern chips and a pattern-pick accuracy stat | High | Low | F2, F7 |
| **3** | **Idea-aware hint ladder:** 5-min "new idea?" check; 2× No → next hint early; base timer scaled by rating gap | High | Low | F4 |
| **4** | **Rematch upgrade:** 1-3-7-21-day ladder; retire after 3 clean solves; sibling-problem variants | High | Med | F6 |
| **5** | **Season 2 reorder** (linear patterns first, skip by calibration) and **pool to ~170**, with NeetCode-aligned pattern tags and starred problems | High | High (content) | (b), F1, F11 |
| **6** | **Mock Room:** 45-min hidden-pattern interview with a think-aloud box, Claude as interviewer, 4-axis rubric; unlocks at 60% of S2; counts toward 5 | High (for interviews) | Med | F8 |
| **7** | **Contest → Upsolve queue:** the 1–2 nearest misses, due the next day | Med | Low | F9 |
| **8** | **Rating calibration:** zerotrac ratings for contest problems, plus the "missing steps 0/1/2+" self-report to tune bands | Med | Low | F3 |

Honourable mentions:
- The complexity-first and hand-trace soft gates (F7).
- The monthly season badge (F12).
- The AtCoder DP Gauntlet as a Boss Raid series (F11).

---

## (d) Daily / weekly practice protocol (one page)

**Daily: 75 min, same time and place**

| Min | Do | Rule |
|---|---|---|
| 0–10 | **Rematches + flashcards due** | Re-solve from a blank editor. If it doesn't come back within ~10 min: Editorial mode → re-type → back onto the ladder. |
| 10–13 | **Pattern Flick** (unlabeled) | Name the *signal* before the pattern. |
| 13–23 | **Briefing or lab** | Take a new briefing only once ≥ 60% of the current episode's starred set has been attempted. Otherwise do a lab or a 3rd match. |
| 23–70 | **2 ranked matches** | Unlabeled, except during an episode's blocked set. Follow the match steps below. |
| 70–75 | **Debrief note** | signal → pattern → key step → missing insight |

**Inside a match**
1. **Understand (≤ 5 min).** Restate the problem in one sentence. Work one small example by hand, with its expected
   output. Turn the constraints into a target Big-O.
2. **Match (≤ 3 min).** Rate 2–3 candidate patterns and pick one. Write the contract: the recursive promise, the DP
   state, the greedy choice, or the invariant.
3. **Plan (≤ 4 min).** Say the brute force and its Big-O, then improve it. State the final Big-O *before* typing.
4. **Implement.** Base cases and edge handling first.
5. **Review.** Trace your hand example through the code. Then check edge cases: empty, single element, duplicates,
   negatives, max size.
6. **Evaluate.** Time and space, then the note.

**Stuck rule.** Keep going while new ideas are coming. If two 5-minute check-ins in a row bring no new idea, take
the next hint. Typical ceilings:
- ~15 min below your band;
- ~25–30 min at your band;
- ~45–60 min for a Stretch match or a raid rung.

**Solution rule.** Read only until you're unstuck. Then close the solution, re-type it from scratch, and write one
line on how you could have found it. **Never paste code.**

**Weekly**
- **Mon–Fri:** the daily protocol. At most one Stretch match per day.
- **Sat:** a mock contest: a LeetCode virtual contest, or 3 ranked matches back-to-back in 90 min. Then send the
  1–2 *nearest* misses to the Upsolve queue for Sun/Mon.
- **Sun:** rest. Optionally do 5 reviews. Then a **10-min weekly review**:
  - read the week's missing-insight notes;
  - pick next week's weak pattern;
  - check pattern-pick accuracy and the 2-week rating trend.
- **From 60% of Season 2:** one **Mock Room** every 1–2 weeks: think aloud, rubric, 3 fixes. Aim for ≥ 5 before
  real interviews.

**Targets (quality over quantity)**
- ~8–12 *new* problems a week, plus every rematch that comes due.
- Difficulty: you should be missing about one small step.
- A problem is "learned" after **3 clean solves on different days**.

---

## Sources

Checked on 2026-11-17. "Fetched" means the page itself was read. "GitHub source" means the site returned
403 to automated readers, so the official source file in the site's public repository was read instead.
"Search index" means only the search engine's copy or snippet was seen.

| # | Source | What it supports | How checked |
|---|---|---|---|
| S1 | Yangshun Tay, Tech Interview Handbook: "Blind 75 / best practice questions" — https://www.techinterviewhandbook.org/best-practice-questions/ | Blind 75 history (posted on Blind, then the LeetCode forum); 50-question 5-week schedule; 12-week plan added Apr 2022; learn patterns, don't memorise | GitHub source (`yangshun/tech-interview-handbook`, `apps/website/contents/best-practice-questions.md`) |
| S2 | Yangshun Tay, "About Grind 75" — https://www.techinterviewhandbook.org/grind75/about | Successor to Blind 75; top 75 chosen from a ranked pool of 169; customisable by time, difficulty and topics | Search index (403) |
| S3 | Tech Interview Handbook, "Coding interview study plan" — https://www.techinterviewhandbook.org/coding-interview-study-plan/ | ~3 months at ~11 h/week; week-by-week topics; breadth vs depth; mocks at ~60% | GitHub source |
| S4 | NeetCode, `neetcode-gh/leetcode` README — https://github.com/neetcode-gh/leetcode (roadmap UI: https://neetcode.io/roadmap) | Category order | Fetched (README). neetcode.io is a JS app our reader could not render. |
| S5 | NeetCode newsletter, "How to Prepare for Coding Interviews" (7 Sep 2024) — https://blog.neetcode.io/p/prepare-coding-interviews | Patterns over volume; review and re-solve; forgetting within a month; NeetCode 150 → All | Fetched |
| S6 | LeetCode study plans — https://leetcode.com/studyplan/leetcode-75/ and https://leetcode.com/studyplan/top-interview-150/ | 75 problems for 1–3 months of prep; 150 for 3+ months; completion badge | Search index |
| S7 | Fahim ul Haq, "14 Patterns to Ace Any Coding Interview Question" — https://dev.to/fahimulhaq/14-patterns-to-ace-any-coding-interview-question-d9g | The 14 patterns and their rationale. (Educative's *Grokking the Coding Interview* and Design Gurus' *Grokking … Patterns for Coding Questions* are different products.) | Fetched |
| S8 | Tech Interview Handbook, "Coding interview cheatsheet" — https://www.techinterviewhandbook.org/coding-interview-cheatsheet/ | Before / during / after behaviours | GitHub source |
| S9 | CodePath, "UMPIRE Interview Strategy" — https://guides.codepath.org/compsci/UMPIRE-Interview-Strategy | U-M-P-I-R-E steps; rating patterns Likely/Neutral/Unlikely | Fetched |
| S10 | USACO Guide, "How to Practice" (Darren Yao, Nathan Wang, Benjamin Qi, Siyong Huang, Nathan Chen, William Lin, Eric Wei, Michael Cao) — https://usaco.guide/general/practicing | Difficulty choice; when to read the editorial; re-implementing; virtual contests | Fetched |
| S11 | Tech Interview Handbook, "Mock interviews" — https://www.techinterviewhandbook.org/mock-interviews/ | Why and how to run mocks | GitHub source |
| S12 | Errichto (Kamil Dębowski), "How to practice?" wiki — https://github.com/Errichto/youtube/wiki/How-to-practice%3F | Slightly-above-level problems; 20–30 min (≈1 h for hard) before the editorial; implement after reading; upsolve 1–2 per contest; topic blocks then random; recommends the CP Handbook | Fetched |
| S13 | Aline Lerner, interviewing.io, "Technical interview performance is kind of arbitrary. Here's the data." — https://interviewing.io/blog/technical-interview-performance-is-kind-of-arbitrary-heres-the-data | ~25% of people consistent; up to ~22% single-interview failure at a passing mean (data from Jan 2016, 299 interviews) | Fetched |
| S14 | interviewing.io, "How do I know if I'm ready to interview at FAANG?" — https://interviewing.io/blog/how-know-ready-interview-faang | 5+ real interviews go with higher pass rates; mocks the clearest factor for Google; correlational | Fetched |
| S15 | Um_nik, Codeforces blog entry 92248 — https://codeforces.com/blog/entry/92248 | "Solve problems, learn binary search" (tongue-in-cheek) | Search index |
| S16 | USACO Guide, "Using this Guide" — https://usaco.guide/general/using-this-guide ; Silver — https://usaco.guide/silver ; Gold — https://usaco.guide/gold | Module design; starred problems; relative difficulty labels; division topic order | Fetched |
| S17 | zerotrac, `leetcode_problem_rating` — https://github.com/zerotrac/leetcode_problem_rating (site: https://zerotrac.github.io/leetcode_problem_rating/) | Elo + MLE ratings for LeetCode contest problems (weekly 63 onward), updated weekly | Fetched |
| S18 | Antti Laaksonen, *Competitive Programmer's Handbook* — https://cses.fi/book/ | Free CP textbook; the Springer book *Guide to Competitive Programming* is based on it | Search index |
| S19 | CSES Problem Set — https://cses.fi/problemset/ | 400 problems in 18 categories | Fetched |
| S20 | Koriat, A., & Bjork, R. A. (2005). Illusions of competence in monitoring one's knowledge during study. *JEP: Learning, Memory, and Cognition, 31*(2), 187–194. https://doi.org/10.1037/0278-7393.31.2.187 | Foresight bias / illusion of competence | Search index plus author PDF copies |
| S21 | Koriat, A., & Bjork, R. A. (2006). Illusions of competence during study can be remedied by manipulations that enhance learners' sensitivity to retrieval conditions at test. *Memory & Cognition.* Record: https://cris.haifa.ac.il/en/publications/illusions-of-competence-during-study-can-be-remedied-by-manipulat/ | Bias reduced by test experience and delayed judgments | Search index |
| S22 | AtCoder, Educational DP Contest — https://atcoder.jp/contests/dp (tasks: https://atcoder.jp/contests/dp/tasks) | 26 classic DP types, A–Z | Fetched |
| S23 | CP-Algorithms — https://cp-algorithms.com/ | Volunteer English translation and extension of e-maxx | Fetched |
| S24 | LeetCode Discuss, "Daily LeetCoding Challenge" — https://leetcode.com/discuss/general-discussion/655704/ ; "Different Ways of Earning LeetCoins" — https://leetcode.com/discuss/general-discussion/3620981/ | Daily challenge, streak, LeetCoins, monthly badge, Time Travel Tickets (reward amounts change over time) | Search index |
| S25 | Kornell, N. E., Hays, M. J., & Bjork, R. A. (2009). Unsuccessful retrieval attempts enhance subsequent learning. *JEP: LMC, 35*(4), 989–998. https://doi.org/10.1037/a0015729 (PubMed 19586265) | Failed attempts before study help | Search index (PubMed record) |

All other learning-science citations (Roediger & Karpicke; Rawson & Dunlosky; Brunmair & Richter; Rohrer & Taylor;
Kapur / Sinha & Kapur; Loksa; Prather; Denny; Bisra; Fiorella & Mayer; Renkl & Atkinson; Sweller & Cooper; Hundhausen;
Macnamara; Sailer & Homner; Ryan & Deci; Klinkenberg; Slamecka & Graf) are already verified in
[LEARNING_SCIENCE.md](../LEARNING_SCIENCE.md).

## Not verified / open questions
- **Grind 75 default schedule (weeks, hours/week):** the page blocks automated readers, so we state only what the
  About page says.
- **NeetCode 150 per-category counts:** neetcode.io could not be rendered. The counts in §(b) are **our**
  recommendations, not NeetCode's.
- **"+200 rating above you":** community folklore with a spread of +100 to +400 [FOLK].
- **"5 mock interviews double your pass rate":** repeated by third parties; not found in the interviewing.io analyses
  we read, which are correlational anyway.
- **Codeforces EDU (ITMO Academy pilot course) structure:** the page returned 403, so it isn't used here.
- **AtCoder DP tasks in Python:** time limits are untested. Check each task before it becomes a raid rung.
