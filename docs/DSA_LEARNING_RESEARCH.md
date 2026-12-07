# How to learn DSA best — research synthesis for you and for OPTIMAL//

*Compiled 2026-11-17 from three independent, source-verified research passes (every reference was checked against
its DOI / official page; unverifiable claims were dropped or flagged). Full evidence, effect sizes and 140+ references:*

- **[research/A_cs_education.md](research/A_cs_education.md)** — computing-education research: how people actually learn
  recursion, DP, greedy; tracing → writing; visualizations; metacognition; Parsons; AI help (14 findings, 78 refs).
- **[research/B_adaptive_practice.md](research/B_adaptive_practice.md)** — scheduling & difficulty: FSRS vs SM-2, Elo in
  education, knowledge tracing, mastery, interleaving, gamification (with implementable specs + test vectors).
- **[research/C_practitioner_methods.md](research/C_practitioner_methods.md)** — what strong coaches and roadmaps do:
  USACO Guide, Codeforces practice rules, NeetCode / Grind 75 / Blind 75, UMPIRE, mock interviews (25 sources).

This file builds on [LEARNING_SCIENCE.md](LEARNING_SCIENCE.md) (retrieval, spacing, interleaving, worked examples…).

---

## 1. The bottom line — ten principles, strongest evidence first

1. **Interleave once a pattern is introduced — and hide the label.** Choosing *which* technique to use is the hard part
   of DSA, and blocked practice hides it. A 4-month randomized classroom trial (787 students) found interleaved practice
   beat blocked 61 % vs 38 % on a delayed test (d = 0.83); a meta-analysis shows the gain is biggest for *confusable*
   categories (two pointers vs sliding window, greedy vs DP, DFS vs BFS vs backtracking). *(B §1.5, C F2)*
2. **Struggle first, then learn — but always follow failure with a debrief.** Problem solving before instruction beats
   instruction first (g = 0.36 across 53 studies). A failed Stretch match only teaches if a worked debrief and a
   scheduled rematch follow. *(B §1.4)*
3. **"I read it, so I know it" is a measured illusion.** Reading a solution creates false confidence; only re-solving
   cold, later, corrects it. Rule: read a solution only until unstuck, then close it, **re-type it from scratch**, and
   write how you could have found it. A problem is *learned* after **3 clean solves on different days**. *(C F5–F6)*
4. **Predict before you see.** Visualizations help only when you do something with them, and *prediction* is the active
   ingredient (prediction with static diagrams helped as much as animation; visualization effect g ≈ 0.44 when engaged).
   Tracing is teachable in minutes: a short trace-table strategy improved tracing ~15 % in a randomized study. *(A F2, F8)*
5. **Recursion is a mental-model problem.** Novices run a "loop model" instead of the "copies model", get the *return
   phase* wrong, and mishandle base cases — and can pass trace questions without understanding. What helps: base-case
   first, the "trust the smaller call" sentence, unfold-style (substitution) traces, many small exercises. *(A F4–F5)*
6. **DP fails at three points:** recognizing it's DP, writing the recurrence, implementing efficiently (replicated
   across institutions; a 2025 concept inventory lists 15 misconceptions such as "DP is always 2-D" or "only for
   min/max"). Path that works: brute-force recursion → see repeats in the call tree → memoize → table. *(A F6)*
7. **Greedy: break it before you trust it.** Learners trust intuition; testing several selection rules against the true
   optimum helps, but *proof* needs its own scaffold (the exchange argument). *(A F7)*
8. **Explain, don't just solve.** Self-explanation prompts *cause* gains; code hints transferred to later unaided work
   only when paired with self-explanation. Comparing two solutions/problems side by side builds transfer (d ≈ 0.50
   across 57 experiments). *(A F9, F12)*
9. **AI help must be a tutor, not an answer key.** In a large study, unguarded GPT-4 help raised practice scores ~48 %
   but **cut later unaided exam scores ~17 %**; a hint-only tutor raised practice 127 % and largely avoided the harm.
   Your real readiness number is **unaided** solves on spaced rematches. *(A F14)*
10. **Small curated set, by pattern — not volume.** Every major roadmap (Blind/Grind 75, NeetCode 150, LeetCode 75 / Top
    Interview 150, USACO Guide) uses ~75–170 problems over ~15–20 patterns and discourages grinding. Interview results
    are noisy (only ~1 in 4 people performed consistently in interviewing.io's data), so do **several** think-aloud mock
    interviews. *(C F1, F8)*

Myths checked: the "85 % rule" is a machine-learning result, not a law for 40-minute problems; "practise +200 rating
above you" is unsourced folklore; "5 mocks double your chances" wasn't found in the source data. *(B §1.4, C F3/F8)*

---

## 2. Your study protocol (what to do every day)

**Daily — 75 min, same time and place**

| Min | Do | Rule |
|---|---|---|
| 0–10 | Due **rematches + flashcards** | Re-solve from a blank editor. Not back in ~10 min → read only until unstuck → re-type → back on the ladder. |
| 10–13 | **Pattern Flick** | Name the *signal* before the pattern. |
| 13–23 | **Briefing or lab** — predict before every reveal | New briefing only once you've attempted ≥ 60 % of the current episode's problems. |
| 23–70 | **2 ranked matches** (labels hidden after the first 2–3 of a new pattern) | Follow the match steps below. |
| 70–75 | **Debrief note** | signal → pattern → key step → missing insight |

**Inside a match (UMPIRE-style)**
1. **Understand (≤ 5 min):** restate in one sentence; work a small example *by hand*; turn constraints into a target Big-O.
2. **Examples first:** 2–4 input → output pairs incl. one edge case, outputs predicted before coding.
3. **Match (≤ 3 min):** rate 2–3 candidate patterns, pick one, write the contract — the recursive promise, the DP
   state *in words*, the greedy choice, or the invariant.
4. **Plan (≤ 4 min):** brute force + its Big-O, then improve; state the final Big-O before typing.
5. **Implement:** base cases and edge handling first.
6. **Review & evaluate:** trace your hand example through the code; edge cases (empty, single, duplicates, negatives,
   max size); time/space; the note.

**Stuck rule:** keep going while new ideas come. Two 5-minute check-ins with no new idea → take the next hint. Typical
ceilings: ~15 min below your band, ~25–30 at your band, ~45–60 for a Stretch match or raid rung.
**Solution rule:** read only until unstuck → close it → re-type from scratch → one line on how you could have found it.
**Never paste code.**

**Topic-specific habits (next 2 weeks: recursion, then DP)**
- *Recursion:* base case first (list 0 / empty / single-node inputs and their returns) → write the trust sentence
  ("assume `f(smaller)` is right; then I combine by …") → unfold one small call by hand **including the unwind**. Draw
  the call tree for your first ~20 recursion problems.
- *DP:* brute-force recursion → spot repeated calls in its tree → memoize → only then a table. State in words before
  code. Check yourself against the misconceptions (not always 2-D, not only min/max, counting problems are DP too).
- *Greedy:* test the idea against brute force on tiny inputs (n ≤ 8); if it survives, write a 3-line exchange argument;
  if you can't, treat it as DP.
- *Claude:* during a match ask for **hints and questions only**; look at full solutions only after you've stopped.

**Weekly:** Mon–Fri the daily protocol (≤ 1 Stretch match/day) · **Sat** a mock contest (virtual contest or 3 ranked
matches in 90 min) then queue the 1–2 *nearest* misses to upsolve · **Sun** rest + a 10-min review (read the week's
missing-insight notes, pick next week's weak pattern) · from ~60 % of Season 2, a think-aloud **mock interview** every
1–2 weeks (≥ 5 before real interviews).

**Targets:** ~8–12 *new* problems/week plus every due rematch · difficulty = "missing about one small step"
(expected score ≈ 0.70) · learned = 3 clean solves on different days · expect it to feel *harder* — predicting,
tracing by hand and unaided rematches are desirable difficulties.

---

## 3. What OPTIMAL// already gets right (validated)

Checkpoint questions inside videos (pretesting + interpolated tests) · Elo matchmaking with hint caps (hint-based
partial credit predicts as well as knowledge tracing) · spaced rematches · Parsons (Code Assembly), tracing (Trace Shot)
and pattern drills · labs where you *predict* (X-Ray) · Boss Raids (worked ladders + subgoal-labelled final code) ·
pattern cards · calibration so you skip what you know · a rating used as competence feedback, with no comparative leaderboards.
The research mostly says: **keep all of it, and sharpen what happens after a hint or a solution.**

---

## 4. Roadmap for the app — one ranked list (deduplicated across A, B, C)

**Done tonight:** ✅ **Review-grade bug fixed** (`core.js` `SRS.gradeFromScore`). A win after 3+ wrong submissions was
scheduled as *Easy* (5 → 10 days away). Now: clean → Good · struggled win or 1 hint → Hard · 2+ hints / solution /
forfeit → Again (re-solve tomorrow). *(B §0.2)*

**Phase 1 — small, high impact (≈ a week)**

| # | Change | Why | Effort |
|---|---|---|---|
| 1 | **Rematches stop moving Elo;** rating moves only on *unaided first attempts* | Re-solving measures memory, not skill (B #1, A #2) | S |
| 2 | **Hint ladder v2:** a 5-min "new idea?" check (2× no → next hint early) + a one-line self-explanation after each hint + Claude coach prompts in hint-only mode | Productive struggle; hints transfer only with self-explanation; unguarded AI hurts (C #3, A #2) | S |
| 3 | **Editorial mode:** staged reveal → blank editor, no paste → must pass → "missing insight" note becomes a flashcard and the rematch's first hint | Fixes the read-it-so-I-know-it illusion (C #1) | S–M |
| 4 | **Predict-first everywhere:** "what's next?" freezes in videos, X-Ray / DP Lab predict by default, trace *tables* | Prediction is the active ingredient (A #1) | S |
| 5 | **Uncertainty-based K** for Elo (falls with games, re-opens after time away) | Fairer ratings after breaks (B #4) | S |
| 6 | **Streak repair** + rest days that don't break the chain | Repairable streaks keep people going; broken ones make them quit (B #8) | S |

**Phase 2 — the learning engine (≈ 2–3 weeks)**

| # | Change | Why | Effort |
|---|---|---|---|
| 7 | ✅ *(2026-12-02)* **Hidden labels + "name the pattern" step + confusable-weighted interleaving** in the ranked queue and rematches | Strongest interleaving evidence (B #3, C #2) | M |
| 8 | ✅ *(2026-12-03/04: scheduler, review log, at-risk-first queue, retirement after 3 clean solves on different days, sibling problems, 20-review calibration multiplier; 2026-12-05: daily caps of 2 rematches + 30 cards, time-aware grading with an opt-in FELT EASY)* **FSRS-6 scheduler** (≈ 70 lines JS, published default weights, test vectors already run) + review log; rematch ladder retires a problem after 3 clean solves on different days, sometimes via a *sibling* problem | Best available memory model: on the open benchmark (~10k Anki collections, ~350M reviews) its maintainer reports it beats SM-2 for 99.6 % of users (B #2, C #4) | M |
| 9 | ✅ *(2026-12-03: return-phase predictions, model-diagnostic distractors + tally, base-case drill, Unfold view; 2026-12-05: Trust mode — sealed recursive calls, typed base case + combine judged one level deep then with real recursion, Trace → Trust → Write for 6 functions; not yet: more sub-skill micro-exercises)* **Recursion X-Ray v2:** unfold (substitution) view, return-phase predictions, distractors that diagnose the loop-vs-copies model, base-case drill, "Trust mode" | Your #1 weakness; targets documented misconceptions (A #3) | M |
| 10 | ✅ *(2026-12-03: state first, recipe judged by a brute force, 12 misconception probes + tally; not yet: typing your own transition, more problems with a missing dimension)* **DP Lab v2:** state first, recurrence auto-checked against brute force, misconception probes | DP's three failure points (A #4) | M |
| 11 | ✅ *(2026-12-04: rule tournament judged by brute force, exchange-argument Parsons proofs, misconception tally; not yet: learner-proposed sort keys, more proofs)* **Greedy Lab v2:** rule tournament + exchange-argument proof as a Parsons puzzle | Proof needs its own scaffold (A #6) | M |
| 12 | ✅ *(2026-12-04: per-topic M1/M2/M3 + interview-ready in Career, gentle gate in Plan/lobby, Elo + FSRS calibration panel; M1 counts settled results because the live uncertainty barely falls at 1–3 matches/day — revisit)* **Mastery gate** (Elo + recent average + ≥ 3 rematches passed after 7+ days) and a **calibration panel** (predicted vs actual) | Mastery needs *delayed* success; check our constants on real data (B #5–6) | M |
| 13 | ✅ *(2026-12-05: Drills' COMPARE — 17 twin pairs, 14 solution pairs across 11 families, principle stated after the call; Code Assembly v2 — 14 faded puzzles, adaptive L1–L3 per pattern, structural help before text hints; not yet: a Pattern Flick "sort" variant, an SRS hook for compare items)* **Comparison modes** (twin problems, two solutions side by side) + **faded / adaptive Parsons** per pattern | Comparison d ≈ 0.50; faded Parsons best for patterns (A #7–8) | S–M |
| 14 | ✅ *(2026-12-06: Ranked's MOCK CONTEST — 3 unplayed problems at ≈ 75 / 50 / 35 % on one 90-minute clock, no hints until it ends, opened = rated; the 1–2 misses nearest your rating, never > 200 above, become upsolves due on your next training day — the miss's own rematch card, first in the 2-rematch cap, opened in Editorial mode; a Saturday nudge in Plan; thresholds are starting values — revisit with the calibration panel)* **Contest → upsolve queue** (the 1–2 nearest misses, due next day) | CP coaches' core habit (C #7) | S |

**Phase 3 — content & interview readiness**

| # | Change | Why | Effort |
|---|---|---|---|
| 15 | **Season 2 reorder:** linear patterns first (two pointers & sliding window → binary search → stacks/monotonic) → trees → tries → heaps → graphs (flood fill → topological sort → union-find → Dijkstra) → 2-D DP → knapsack/interval DP → intervals → bits; pool from 70 → ~170 with pattern tags. Calibration can compress the linear arc into one bootcamp episode. | Every roadmap agrees on this order; full table with LeetCode IDs in C (b) | L |
| 16 | ✅ *(2026-12-06: the Mock Room — `#/mock`, Ranked's MOCK INTERVIEW card. One unplayed problem from briefings you've watched, ≈ 55 % to win, Medium preferred, its title never names a pattern, the pattern hidden, one reroll; a 45-minute clock that survives reloads; an UMPIRE phase strip, a time-stamped think-aloud log and a code box; Claude as the interviewer through 5 copy-paste prompts that never name the pattern; a 4-axis rubric scored by you first, then by Claude, and the gap; a rated first attempt through Ranked's recordMatch (PARTIAL scores 0.35) and a miss becomes an upsolve; opens at ⌈60 % × Season 2's planned briefings⌉ = 9 with OPEN ANYWAY; Plan nudges every 7 days; Career counts toward the 5 before real interviews)* **Mock Room:** 45-min hidden-pattern interview, think-aloud box, Claude as interviewer, 4-axis rubric; unlocks at ~60 % of Season 2 | Interview performance is noisy; practice with feedback (C #6) | M |
| 17 | ✅ *(2026-12-05: 12 items — 4 recursion, 4 DP, 4 greedy — in Career's 4-WEEK CHECK, every one verified by `tools/check_probes.py`; answers never shown)* **Held-out probes every 4 weeks** (recursion / DP / greedy items never practised in between) | Most studies are CS1/CS2 classrooms — measure whether each change works *for you* (A) | S |

**Don't:** implement BKT/deep knowledge tracing (nothing to fit with one learner) · update each problem's rating from
your own results · chase FSRS-7 · optimise for session length · add badges for trivial actions or comparative
leaderboards. *(B §4)*

---

## 5. Caveats

Most computing-education studies are short, single-site CS1/CS2 classes; DP-teaching has almost no controlled trials;
FSRS defaults are fitted on flashcards, not problem re-solves; the strongest AI result is from maths. Constants marked
"ours" in the research files (K range, target scores, mastery thresholds) are reasoned starting points — check them on
the calibration panel and the 4-week probes after a month of real use.
