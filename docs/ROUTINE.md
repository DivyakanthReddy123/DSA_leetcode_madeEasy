# Your routine

Built for you specifically: you already have arrays, strings and linked lists; recursion, DP and greedy are the wall.
So we start at recursion (not at "what is an array"), level up one idea per episode, and keep every practice problem
in the zone where you win about 3 out of 4. Why each piece exists is in [LEARNING_SCIENCE.md](LEARNING_SCIENCE.md).

## The one-line version

**Same time, same place, every day: open OPTIMAL// → press PLAY → finish your daily missions.**
PLAY always picks the next best thing (calibrate → warm up → briefing → ranked).

## A normal day (75 minutes — change it in Settings: 30 / 45 / 75 / 120)

| Min | Mission | Why |
|---|---|---|
| 8 | **Warm-up** — clear the review queue (flashcards + due rematches) | Recall what you learned before adding anything new (retrieval + spacing). |
| 3 | **Pattern Flick** — one round | Mixed pattern recognition: the skill of *choosing* the technique. |
| 10 | **Briefing** — next episode, answer every checkpoint | Short video, questions every ~90 s, a guess before the explanation. |
| ~50 | **Ranked** — 2 matches | Real LeetCode problems at ~75% win chance. One may be a *Stretch* (~50%) at most once per session. |
| 3 | **Debrief** — write one pattern note | Signal → pattern → key step, in your own words. |

On days when there's no new briefing (because you're consolidating, or Season 1 is done), that slot becomes a
**Range** lab — predict the recursion tree, fill the DP table, break a greedy algorithm.

**Bad day?** 5 reviews or 1 Flick round keeps your streak alive. Missing one day doesn't reset a habit — quitting does.

## Inside every ranked match (the protocol)

1. **UNDERSTAND (0–5 min)** — restate it in one sentence; work ONE small example by hand; read constraints → target complexity (n ≤ 20 → exponential is fine, n ≤ 10⁵ → O(n log n)).
2. **MATCH (5–8)** — name the pattern and the *signal* that points to it. Write the contract in one line: the recursive **promise**, the DP **state**, or the **greedy choice**.
3. **PLAN (8–12)** — say the brute force out loud, then improve it. Don't type until you can explain the plan.
4. **IMPLEMENT (12–30)** — base cases first.
5. **REVIEW** — run your hand example through the code; then edge cases (empty, one element, duplicates, negatives, max size).
6. **EVALUATE** — time + space; then the 3-line pattern note.

**Hint ladder** (unlocks are suggested, not forced): ~15 min stuck → Hint 1 (a nudge) · ~25 → Hint 2 (the approach) ·
~35–40 → Hint 3 or a full solution. If you read a solution: **close it and re-solve from scratch right away** — it comes
back as a rematch tomorrow. Each hint caps the match result (100% → 75% → 55% → 35%), so your rating stays honest.

## The week

- **Mon–Fri** — daily missions.
- **Sat** — mock contest: 2–3 ranked matches back-to-back under a 60–90 min timer (or a LeetCode *virtual contest*), then review every miss.
- **Sun** — rest. Optional 5 reviews. Sleep is when it consolidates.

## The 12-week roadmap

| Weeks | Phase | Exit criteria |
|---|---|---|
| 1–2 | **Recursion Rising** — E1 + E2 (contract, recursion trees, memoization) | recursion & tree problems feel routine |
| 3–4 | **Decision Trees** — E3 (backtracking) + tree recursion | subsets / permutations / combination sum from memory |
| 5–7 | **The DP Dungeon** — E4 + DP Lab (1D → 2D → knapsack) | you can say STATE + TRANSITION out loud for any classic DP |
| 8–9 | **Greedy Gauntlet** — E5 + Break the Greedy | decide greedy vs DP in under 2 minutes |
| 10–12 | **Ranked Season** — interleaved ranked play + weekly mock contests | one tier above your calibration rank |

Then: **Season 2 (graphs + advanced patterns)** and the **system design** track — see [CURRICULUM.md](CURRICULUM.md).

## House rules

1. **Don't skip calibration** — it's what keeps you out of the boring basics.
2. **Answer checkpoints before the explanation.** Wrong guesses still help; skipping doesn't.
3. **Move to the next briefing only when the current episode's matches feel winnable** (at least one win).
4. **One stretch match per session, max.** The rest at ~75%: winning most of the time is what keeps you coming back.
5. **Never stare at a problem for an hour.** Productive struggle ≠ floundering. Use the ladder.
6. **Write the pattern note every time.** It's 60 seconds and it's where the learning sets.
7. **Rest days count as training.**

## How to tell it's working

- Career → **rating curve** trending up over 2-week windows (single matches are noisy — that's normal).
- **Rematch** wins: problems you once needed hints for, solved clean.
- **Checkpoint accuracy** climbing episode to episode.
- The match clock: time to a first real idea (step 2) getting shorter.

## Using Claude as your coach

Inside every match there are three copy-paste prompts:
- **Socratic nudge** — one guiding question, never the answer.
- **Review my code** — interviewer-style review: correctness, complexity, edge cases, a cleaner variant.
- **Teach it back** — Claude plays a curious student until your explanation is airtight.

You can also just ask me in this project, e.g. *"Quiz me on S01·E02, five questions, one at a time"* or
*"I'm stuck on LC 322 — ask me one question"* or *"Grade my solution to 198"*.
