# B · Adaptive practice for DSA: scheduling, difficulty, mastery, learner modelling

*Research brief for OPTIMAL//, written 2026-11-17. Question: which adaptive-practice algorithms should a single-learner,
localStorage, vanilla-JS DSA trainer run? It builds on `docs/LEARNING_SCIENCE.md` and doesn't repeat that file except
where a number matters.*

**Strength key.** *Strong* = replicated experiments or meta-analyses. *Moderate* = large deployments, big open
benchmarks, single well-run experiments, or simulations checked against real data. *Heuristic* = theory, convention, or
our own engineering choice. I checked every number below against the primary source, its official repository, or (for
paywalled papers) its abstract and indexing record, on 2026-11-17. Anything I couldn't confirm is marked
*(unverified)*. Constants marked **[ours]** are design choices for OPTIMAL//, not findings.

---

## 0. Summary

1. **Replace SM-2-lite with FSRS-6** for flashcards and rematches. It's about 70 lines of plain JS with 21 published
   default weights and no dependencies. It gives each problem a probability that you could still re-solve it today,
   which is exactly what the daily queue needs. The evidence is an open benchmark (about 10k Anki collections, about
   350M reviews). That rates as moderate: it covers flashcards, not problem solving.
2. **Fix the current grade mapping.** In `core.js`, `SRS.gradeFromScore` maps a score of 0.85 or more to grade 3 (Easy),
   so every clean solve gets the *Easy* interval. Change it so a clean solve maps to Good, Easy needs a fast solve plus
   your own "easy" rating, a tier-1 hint maps to Hard, and a key-idea hint or the solution maps to Again.
3. **Rematches must not move Elo.** Re-solving a problem you've already seen measures memory, not problem-solving skill.
4. **Elo v2.** Replace the games-played K ladder (64/44/30/22) with Klinkenberg-style uncertainty: it falls by 1/40 per
   graded game and rises by 1/30 per day away. Weight multi-topic problems. **Don't** learn per-problem difficulty from
   one learner, because each problem gets about one first attempt, so its difficulty can't be estimated. Calibrate at
   the group level instead.
5. **Learner model.** Elo (skill) + FSRS (memory) + an exponential moving average (EMA, for mastery evidence) is enough.
   Bayesian Knowledge Tracing (BKT) needs parameters fitted on many learners, and Deep Knowledge Tracing (DKT) needs big
   datasets. Neither adds anything with one learner.
6. **Difficulty.** Target an expected score of about 0.70 in the standard queue, 0.80 while a topic is new, and 0.50
   for *Stretch*, but only with a mandatory debrief. The human evidence conflicts across domains, so measure the success
   rate you actually get and correct for drift.
7. **Mastery** requires performance, recent evidence, *and* success on a delayed rematch. Hide topic labels during
   ranked matches and rematches so you have to recognise the pattern yourself. Interleave mostly among confusable topics.
8. **Motivation.** Keep rating and tiers as competence feedback. Make streaks repairable. Never let XP or badges replace
   the rating, and never reward time spent for its own sake.

---

## 1. Findings by topic

### 1.1 Spaced repetition: FSRS vs SM-2

| Claim | Strength | Sources | For OPTIMAL// |
|---|---|---|---|
| SM-2 is a hand-tuned rule. The first two intervals are fixed (1 day, then 6 days), and after that each interval is the previous one × an E-Factor. The E-Factor starts at 2.5, can't go below 1.3, and is adjusted by a 0–5 grade. A grade below 3 restarts the repetitions. SM-2 has no model of recall probability. | Heuristic (algorithm description) | Wozniak (1990) | Our SM-2-lite has custom first intervals ([1,1,3,5] / [1,3,7,10]), ease steps of ±0.1–0.2 and a 180-day cap. It has the same blind spot: it can't tell you how likely you are to remember an item *today*. |
| FSRS tracks three variables per item. **D**ifficulty runs from 1 to 10. **S**tability is the number of days until recall probability falls to 90%. **R**etrievability is the current recall probability. All three update after every review, and the next interval is the time until R drops to your desired retention. FSRS-6 has 21 parameters, including a trainable decay for the forgetting curve (w20). | Strong as a specification (official docs + reference code) | FSRS algorithm wiki; py-fsrs `scheduler.py` | About 70 lines to implement (§2.1). Gives an R for every rematch, so the due queue can be sorted by risk and the app can show a retention forecast. |
| The open SRS benchmark used 9,999 Anki collections and 349,923,850 reviews (same-day reviews excluded). On it, optimised **FSRS-6** predicts recall better than its predecessors and better than HLR (Duolingo's half-life regression model). Log-loss: FSRS-6 0.3460, FSRS-5 0.3561, FSRS-4.5 0.3625, HLR 0.4694. RMSE(bins): 0.0653, 0.0742, 0.0764, 0.1275. AUC: 0.7034, 0.7010, 0.6891, 0.6369. **FSRS-7** (34 parameters, a two-component forgetting curve, intervals found iteratively) scores 0.3401 / 0.0634 / 0.7167. FSRS-7 with *default* parameters scores 0.3620 / 0.0910 / 0.7029. | Moderate: huge, open and reproducible, but not peer-reviewed. It covers flashcards and measures *prediction*, not learning. | srs-benchmark README | Use FSRS-6, not FSRS-7. FSRS-7's accuracy gain is small, and it is much more complex and needs an iterative solver for intervals. FSRS-6 is what the reference library py-fsrs currently ships. |
| The benchmark maintainer reports two results. FSRS beats Anki's SM-2 on log-loss for 99.6% of users. Per-user optimised FSRS-6 beats its own default parameters for 84.3% of users, and optimisation is more likely to fail to generalise when there are few reviews. SM-2 has no probability output, so it doesn't appear in the README tables and comparing it needs a conversion. The author says no comparison with SM-2 can be fully fair. | Moderate–weak (blog by the maintainer) | Expertium, "Benchmark of Spaced Repetition Algorithms" | Start with the default weights. Log every review from day one so we can personalise later. |
| FSRS grew out of this work. A scheduler built on a Markov-property memory model, fitted to 220M MaiMemo learning logs and optimised with a stochastic-shortest-path algorithm, reported a 12.6% improvement over the previous state of the art and was deployed in production. | Moderate (peer-reviewed; vocabulary) | Ye, Su & Cao (2022) | Supports scheduling from a fitted memory model rather than a fixed ladder. |
| In a semester-long middle-school language course, personalised model-based review raised scores on a cumulative exam a month after the semester. The gain was 16.5% over massed study and 10.0% over one-size-fits-all spacing. | Strong–moderate (classroom experiment; vocabulary) | Lindsey, Shroyer, Pashler & Mozer (2014) | The best direct evidence that *personalised* spacing beats generic spacing for real learners. |
| Spacing also helps maths problem solving. Spreading practice problems across two sessions a week apart beat doing them all in one session on a test 4 weeks later, though there was no difference at 1 week. Extra "overlearning" problems within a session didn't help. | Moderate (2 lab experiments, 216 college students) | Rohrer & Taylor (2006) | Supports re-solving problems on a schedule, not just flashcards. Don't judge rematches by 1-week results, and don't re-grind the same problem in one sitting. |
| Desired retention trades workload against forgetting. The FSRS docs suggest 0.90 as the starting value, with an allowed range of 0.70–0.97 (up to 0.99 in newer Anki). Higher values mean more reviews. Very low values mean more forgetting and relearning. FSRS-6's default curve is flat, so small changes move intervals a lot: with S = 10 days the interval is 10 d at 0.90 retention and 19 d at 0.85 (computed from the formulas in §2.1). | Moderate (docs + arithmetic) | FSRS4Anki "The optimal retention" wiki; our calculation | Use r = 0.90 for problems and flashcards. While preparing for interviews, cap the maximum interval at 90 days **[ours]** rather than lowering retention. |

**Caveat for problem items.** FSRS's defaults were fitted on flashcards. A rematch is a re-solve from scratch: you have
to remember the approach *and* carry it out. The D/S/R model still makes sense here. The chance of a successful re-solve
decays over time, and an effortful success when R was low raises stability more. But the default curve may be
miscalibrated for this kind of item, so compare predicted R with your actual rematch results and correct with one
multiplier (§2.1.6) until there's enough data to fit your own parameters.

### 1.2 Elo and item response models in education

| Claim | Strength | Sources | For OPTIMAL// |
|---|---|---|---|
| Elo treats each answer as a match between learner skill θ and item difficulty d: P = 1/(1+e^−(θ−d)), θ += K(R − P), d −= K(R − P). It is close to the Rasch model (the simplest item-response model) but tracks a changing skill. In a geography system its difficulty estimates matched joint maximum-likelihood IRT estimates (r = 0.97) while using a single online pass. | Moderate (review + deployments + simulation) | Pelánek (2016); Papoušek, Pelánek & Stanislav (2014) | Our 400-point formula is the same model (1 logit ≈ 400/ln 10 ≈ 174 points). Keep Elo. Offline IRT would add nothing. |
| A constant K is a poor compromise: a small K converges slowly and a large K is noisy. The fix is an **uncertainty function**. One form is U(n) = a/(1+bn) with a = 1 and b = 0.05, fitted by grid search, and many other values worked about as well. Another is Klinkenberg's U, which starts at 1, falls by 1/40 per answer, and rises by 1/30 per day since the previous attempt. Pelánek recommends basic Elo plus this simple uncertainty as the starting point. In student modelling, more principled uncertainty handling (Bayesian, Glicko-style) didn't bring significant gains. | Moderate | Pelánek (2016), summarising Papoušek et al. (2014), Nižnan et al. (2015) and Klinkenberg et al. (2011); Glickman (1999) for the formal alternative | Our K-by-games ladder is a crude uncertainty function, and it never *re-opens* after a long break. Use Klinkenberg's time-aware form (§2.2). |
| Items and learners deserve different uncertainty functions. Items get many answers and stay roughly constant, while learners change. A new item can start at a default difficulty and be learned from answers. | Moderate | Pelánek (2016) | **Single-learner caveat (our analysis).** Each problem gets one *first* attempt from one learner, so its difficulty can't be estimated. Updating it just shifts error between "you" and "the problem". Keep the seed ratings fixed and correct systematic bias at the group level (§2.2.5). |
| For multi-skill items, update every related skill, scaled by a weight or correlation: θ_j += c_ij·K·(R − P). Hierarchical and multivariate versions improved prediction only slightly in geography. | Moderate (small gains) | Pelánek (2016). The Q-matrix in PFA (Performance Factors Analysis) does the same job (Pavlik et al., 2009; Pelánek, 2017). | Many LeetCode problems span two topics (e.g. binary search + greedy). Give each problem weights over one or two topics: 0.7 / 0.3 **[ours]**. |
| Response time can be built into the score. Math Garden's "high speed, high stakes" rule scores S = (2·correct − 1)(a·d − a·t) with time limit d. A fast answer carries high stakes; as time runs out the score shrinks toward 0. The rule suits interfaces that show the deadline. | Moderate (deployed for short maths items) | Klinkenberg et al. (2011), as summarised in Pelánek (2016) | Our items are 20–45-minute problems, not 20-second sums, so don't copy this rule. A mild time multiplier (§2.2.4), plus using time to separate Good from Easy in FSRS, is enough. |
| A learning-aware variant (PFAE) uses different step sizes for correct and wrong answers, because answering is itself practice. With timing information added, it predicted best of the BKT and PFA variants in one geography app (AUC 0.714 vs 0.668 for BKT). | Moderate (one system) | Papoušek et al. (2014); Pelánek (2016) | Optional. We already approximate it: "saw solution" scores 0.15 and forfeit scores 0. |

### 1.3 Learner modelling: BKT, PFA, IRT, DKT

| Model | What it is | Evidence | Fit for a single-learner app |
|---|---|---|---|
| **BKT** (Corbett & Anderson, 1994) | A hidden Markov model for each knowledge component (KC). The skill is binary (known or unknown) and there are 4 parameters: initial knowledge, learning, guess and slip, usually fitted with EM across *many* learners. A common mastery rule is P(known) ≥ 0.95. | A long track record. Across nine datasets, though, Markov models like BKT predicted worse than logistic regression or DKT (Gervet et al., 2020). BKT extended with forgetting, ability and skill similarity matched DKT (Khajah, Lindsey & Mozer, 2016). | **Poor.** The parameters can't be fitted from one learner. "Recursion" and "DP" aren't single knowledge components. A binary known/unknown state misrepresents a skill that keeps improving. |
| **PFA** (Pavlik, Cen & Koedinger, 2009) | Logistic regression: logit = Σ over knowledge components of (β + γ·successes + ρ·failures). | Competitive with BKT. The logistic family is the workhorse of learner modelling (Pelánek, 2017). | Its useful ideas (several knowledge components per item, separate credit for success and failure) are already covered by Elo with topic weights. |
| **IRT / Rasch** | A static ability vs. item difficulty, fitted offline. | Strong in testing. | Elo is its online, skill-tracking cousin (r = 0.97 with joint maximum-likelihood IRT estimates in Papoušek et al., 2014). It adds nothing for us. |
| **DKT** (Piech et al., 2015) | A recurrent neural network (RNN) over interaction sequences. | Large gains reported, but shallow models catch up (Khajah et al., 2016). DKT wins mainly on large datasets or where precise timing matters (Gervet et al., 2020). | **Unusable** with one learner: there's no training data and it's opaque. |
| **EMA of outcomes** | An exponentially weighted average of recent scores. | For mastery decisions, *which data you use and where you set the threshold* matter more than the choice of model, and a simple EMA works well (Pelánek & Řihák, 2017, 2018; Pelánek, 2017). | **Excellent.** One line of code, easy to interpret, nothing to fit. Use it as mastery evidence. |

**Recommendation:** Elo for per-topic skill (uncertainty-based K, topic weights), FSRS for per-problem memory, and an EMA
for mastery evidence. There's nothing to fit, everything is interpretable, and the whole state fits in localStorage.

### 1.4 Optimal difficulty, productive struggle, hints

| Claim | Strength | Sources | For OPTIMAL// |
|---|---|---|---|
| The "85% rule": for gradient-descent learners on binary classification, the optimal training error is about 15.87%. That's a theorem plus simulations, not a human experiment, and it's about fast classification trials. | Heuristic for humans | Wilson, Shenhav, Straccia & Cohen (2019) | Don't port 85% to 40-minute problems. |
| Math Garden targets about 75% success on adaptive maths items. A 6-week experiment with 207 children in grades 3–6 varied the preset success rate. Higher success rates led to more problems attempted and larger maths gains. | Moderate (deployment + one field experiment; children; short items) | Klinkenberg et al. (2011); Jansen et al. (2013) | Supports a fairly high success target when the *volume* of practice drives learning. |
| An adaptive geography app (about 37,000 learners, 3.3M answers) randomised target error rates of 5, 20, 35 and 50%. Easy questions kept more learners in the short term: 89.2% vs 81.2% still active after 10 answers. Harder questions gave better long-term engagement and learning, with the main gap between the 5%-error condition and the rest. The authors note this conflicts with Math Garden (perhaps declarative vs procedural knowledge) and warn that short-term engagement is a misleading proxy. | Moderate (large randomised experiment; facts) | Papoušek, Stanislav & Pelánek (2016) | Very easy practice is a trap; 65–80% success looks safe. Judge success by delayed rematch results, not session length. |
| Productive failure: problem solving *before* instruction beats instruction first (g = 0.36 across 53 studies), with larger effects when the activity is designed well. | Strong | Sinha & Kapur (2021) | A *Stretch* match at about 50% is fine **if** every failure is followed by a worked debrief and a scheduled rematch. Without that, it's just failure. |
| Help seeking: feedback on *how* to use help changed how students used it but not how much they learned. On-demand help gives modest benefit. | Moderate | Aleven, Roll, McLaren & Koedinger (2016) | Don't over-engineer the hint UX. Keep timed unlocks and make hints cost points. |
| Partial credit built from hints and attempts, combined with problem difficulty, predicted next-problem correctness about as well as knowledge tracing. | Moderate | Ostrow, Donnelly, Adjei & Heffernan (2015) | Hint-capped scores are legitimate Elo outcomes; Elo handles fractional results the way chess handles draws. Keep them. |

**Recommended success targets for problem solving [ours, evidence-informed]:**
- Standard queue: expected score E\* = **0.70**, i.e. problem rating about r − 147.
- "Hook" phase: **0.80** for the first 10 ranked games in a topic, following the "start easy, then raise" suggestion in Papoušek et al. (2016).
- *Stretch*: **0.50**, only with a mandatory debrief.

The expected score includes partial credit, so E\* = 0.70 corresponds to clean solves roughly 50–60% of the time. That
sits in the productive-struggle range without many forfeits.

**Hint scoring.** Keep the current caps [1, .75, .55, .35]. Saw-solution stays at 0.15 and forfeit at 0. What changes is
how each outcome maps to an FSRS grade (§2.1.4): a tier-1 "which pattern" nudge still counts as remembering, but a hint
that gives away the key idea means the approach wasn't recalled.

### 1.5 Mastery learning and interleaving

| Claim | Strength | Sources | For OPTIMAL// |
|---|---|---|---|
| Mastery learning means advancing only once a criterion is met, with corrective feedback. Across 108 controlled evaluations it improved exam performance. The average is often quoted as about 0.5 SD *(I couldn't confirm the exact figure in the primary text)*. Self-paced versions reduced course completion in college. | Strong (direction of the effect) | Kulik, Kulik & Bangert-Drowns (1990); Bloom (1984) | Use mastery gates, but never let a gate stall you: the next topic stays playable. |
| Common mastery rules are "N correct in a row" or BKT's P(known) ≥ 0.95. Which data you use and the threshold matter more than the model, and an EMA works well. | Moderate | Pelánek (2017); Pelánek & Řihák (2017, 2018) | Three-part mastery gate using an EMA (§2.3). |
| Retrieving to a criterion and then relearning in spaced sessions gives durable retention. | Strong | Rawson & Dunlosky (2011), see LEARNING_SCIENCE.md | Mastery requires **delayed** success: rematches passed after 7 or more days. |
| Interleaving helps learners tell similar problem types apart. Blocked practice hides the hard part, which is choosing the strategy. The author notes that ecologically valid studies are scarce. | Strong (review) | Rohrer (2012) | Hide the topic tag until after the attempt, and ask "name the pattern" before coding. |
| A pre-registered cluster-randomised trial (787 students, 54 classes, 4 months) compared interleaved and blocked practice assignments. On an unannounced test a month later, interleaved scored 61% vs 38% for blocked (d = 0.83). Interleaved assignments took more time. | Strong | Rohrer, Dedrick, Hartwig & Cheung (2020) | The strongest evidence for mixing during review. |
| Meta-analysis: g = 0.42 overall. The benefit is larger when categories are similar or easy to confuse, and interleaving can hurt for some materials (e.g. word lists). | Strong | Brunmair & Richter (2019) | Weight the mix toward confusable pairs: two pointers vs sliding window, greedy vs DP, DFS vs backtracking vs BFS. |

**When to block and when to mix [heuristic].** The trial interleaved *practice assignments*, not the initial teaching.
So block (and label) the first 2–3 problems after a pattern is introduced. After that, interleave every ranked match and
rematch, with labels hidden.

### 1.6 Gamification and motivation

| Claim | Strength | Sources | For OPTIMAL// |
|---|---|---|---|
| Gamification has small positive effects: cognitive g = .49, motivational .36, behavioural .25. Only the cognitive effect held up in high-rigour studies. | Strong | Sailer & Homner (2020) | The game layer wraps the practice; it doesn't replace it. |
| In a 16-week course (71 students), the section gamified with a leaderboard and badges ended with lower intrinsic motivation, satisfaction and empowerment, and lower final-exam scores. The effect on exam scores ran through intrinsic motivation. | Moderate (one quasi-experiment) | Hanus & Fox (2015) | No badges for trivial actions and no comparative leaderboards. |
| A meta-analysis of 128 experiments found tangible rewards substantially undermined intrinsic motivation. Competence, autonomy and relatedness sustain it. | Strong | Deci, Koestner & Ryan (1999); Ryan & Deci (2000) | XP should tell you what you learned and never become the goal. The rating stays a competence signal. |
| Across 7 studies, highlighting an intact streak increased continued engagement compared with highlighting a broken one. The drop after a break was bigger when people blamed themselves and smaller when the streak could be **repaired**. | Moderate (consumer-behaviour experiments) | Silverman & Barasch (2023) | Keep streaks, add a repair (e.g. a make-up session within 48 h **[ours]**), and make scheduled rest days not break the chain. |
| Short-term engagement isn't learning. Easier items kept more learners at first but didn't improve long-term learning. | Moderate | Papoušek et al. (2016) | Judge features by delayed rematch success, not by minutes per day. |

---

## 2. Spec: the top 3 algorithm upgrades

### 2.1 Upgrade A: FSRS-6 scheduler for rematches and flashcards

**2.1.1 State (replaces `{reps, interval, ease, lapses}` in `state.srs[id]`).**

```js
// state.srs[id]  (ids unchanged: "p:<problemId>" rematches, "f:<ep>:<i>" flashcards)
{ S: 2.31, D: 2.12, last: "2026-11-17", due: "2026-11-19", reps: 1, lapses: 0, meta: {...} }
// state.revlog (new, append-only, keep for later parameter fitting):
// { id, day, grade, elapsed, R, S0, D0, S1, D1, minutes, hints }
```

**2.1.2 Formulas (FSRS-6).** Grades G: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy. t = whole days since the last review.

- Forgetting curve: R(t, S) = (1 + F·t/S)^(−w20), where F = 0.9^(−1/w20) − 1. This makes R = 0.9 when t = S.
- Interval for desired retention r: I = (S/F)·(r^(−1/w20) − 1). Round it and clamp to [1, maxInterval]. At r = 0.9, I = S.
- First review: S = w[G−1]. D = clamp(D0(G), 1, 10), where D0(G) = w4 − e^(w5·(G−1)) + 1.
- Success (G ≥ 2): S′ = S·(1 + e^w8·(11 − D)·S^(−w9)·(e^(w10·(1−R)) − 1)·h·b), with hard penalty h = w15 if G = 2 (else 1) and easy bonus b = w16 if G = 4 (else 1).
- Lapse (G = 1): S′ = min( w11·D^(−w12)·((S+1)^w13 − 1)·e^(w14·(1−R)), S / e^(w17·w18) ).
- Same-day review (t < 1): S′ = S·e^(w17·(G − 3 + w18))·S^(−w19), with the factor floored at 1 when G ≥ 2. Rematches never use this path, because a same-day rematch is blocked.
- Difficulty: first D′ = D − w6·(G − 3)·(10 − D)/9 (linear damping). Then D″ = w7·D0(4) + (1 − w7)·D′ (mean reversion to the *unclamped* D0(4)). Clamp D″ to [1, 10].
- The stability update uses the **old** D. Keep S ≥ 0.001.
- Default weights w0…w20 (FSRS-6, identical in the official wiki and py-fsrs):
  `[0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542]`

**2.1.3 Reference implementation** (ported from py-fsrs, day granularity, no learning steps; tested with Node 24 and
produces the vectors in §2.1.7):

```js
const FSRS = (() => {
  const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666,
    0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
  const DECAY = -W[20], FACTOR = Math.pow(0.9, 1 / DECAY) - 1;
  const clampD = (d) => Math.min(10, Math.max(1, d)), clampS = (s) => Math.max(0.001, s);
  const D0 = (g) => W[4] - Math.exp(W[5] * (g - 1)) + 1;                 // unclamped
  const R = (t, S) => Math.pow(1 + (FACTOR * t) / S, DECAY);
  const interval = (S, r = 0.9, maxI = 365) =>
    Math.min(maxI, Math.max(1, Math.round((S / FACTOR) * (Math.pow(r, 1 / DECAY) - 1))));
  const nextD = (D, g) => clampD(W[7] * D0(4) + (1 - W[7]) * (D - (W[6] * (g - 3) * (10 - D)) / 9));
  /** card = {S, D} or null (new); g ∈ 1..4; t = whole days since last review */
  function review(card, g, t, r = 0.9, maxI = 365) {
    if (!card) { const S = clampS(W[g - 1]); return { S, D: clampD(D0(g)), I: interval(S, r, maxI), R: null }; }
    const { S, D } = card; let S2, Rv = null;
    if (t < 1) {
      let inc = Math.exp(W[17] * (g - 3 + W[18])) * Math.pow(S, -W[19]);
      S2 = S * (g >= 2 ? Math.max(inc, 1) : inc);
    } else if (g === 1) {
      Rv = R(t, S);
      S2 = Math.min(W[11] * Math.pow(D, -W[12]) * (Math.pow(S + 1, W[13]) - 1) * Math.exp(W[14] * (1 - Rv)),
                    S / Math.exp(W[17] * W[18]));
    } else {
      Rv = R(t, S);
      const h = g === 2 ? W[15] : 1, b = g === 4 ? W[16] : 1;
      S2 = S * (1 + Math.exp(W[8]) * (11 - D) * Math.pow(S, -W[9]) * (Math.exp(W[10] * (1 - Rv)) - 1) * h * b);
    }
    S2 = clampS(S2);
    return { S: S2, D: nextD(D, g), I: interval(S2, r, maxI), R: Rv };   // D update uses the OLD D (as py-fsrs)
  }
  return { W, R, interval, review };
})();
```

**2.1.4 Mapping outcomes to grades.** This replaces `SRS.gradeFromScore`, which currently sends a 0.85 score to Easy.

| Rematch / ranked-solve outcome | FSRS grade |
|---|---|
| Clean (no hints), in ≤ 0.6 × target time, **and** you tap "felt easy" | 4 Easy |
| Clean, in ≤ 1.5 × target time | 3 Good |
| Clean but slow (> 1.5 × target), **or** one tier-1 "which pattern" hint, **or** 3+ failed submissions | 2 Hard |
| Tier-2/3 hint (key idea or skeleton), saw solution, forfeit, timed out | 1 Again |

- Target times **[ours]**, interview-like: Easy 20 min, Medium 35 min, Hard 50 min.
- Flashcards: G = button + 1 (the existing 0–3 buttons become 1–4).
- The first ranked attempt enrols the problem with the grade from this table, so a clean first solve comes back in 2
  days and a failed one in 1 day.

**2.1.5 Queue and parameters.**
- **Due set:** items with `due ≤ today`, sorted by today's R ascending (most at risk first). Cap at 2 rematches and 30
  flashcards per day **[ours]**, and leave the rest for tomorrow.
- **Overdue items:** no special case. FSRS uses the real elapsed t, so a late success raises S more.
- **Retention and caps:** desired retention r = 0.90. `maxInterval` = 90 days for problems while interview-prepping,
  365 otherwise **[ours]**.
- **Same-day rule:** never schedule a same-day rematch. After an Again, show the worked solution, ask for the "key step"
  note, and let FSRS set the next date (usually 1–2 days).
- **Migration from SM-2-lite:** for each existing item set S = max(1, interval), D = 5, `last` = due − interval, and
  keep `due`. Log migrated items with `grade: 0` so they can be excluded from later parameter fitting.

**2.1.6 Calibration for problem items (because the defaults come from flashcards).**
- Every 20 rematches, compare the mean predicted R at review time with the actual pass rate (G ≥ 2).
- If the actual rate is more than 0.10 below predicted, multiply new intervals by 0.8. If it's more than 0.10 above,
  multiply them by 1.2 **[ours]**.
- Once the revlog holds a few hundred problem reviews, fit personal weights offline with the official optimiser (py-fsrs
  ships one) and paste them in.
- Per the benchmark maintainer, personalised weights beat the defaults for most users, but generalisation fails more
  often when data is thin. Until then, keep the defaults plus the multiplier.

**2.1.7 Test vectors** (default weights; computed with the code above):

| Case | Expected |
|---|---|
| New item graded Again / Hard / Good / Easy | S = 0.212 / 1.293 / 2.307 / 8.296; D = 6.413 / 5.112 / 2.118 / 1.000; interval at r = .9: 1 / 1 / 2 / 8 d |
| Good each time it falls due | 2 d → 11 d → 46 d → 163 d (S = 10.964, 46.28, 162.862) |
| S = 20, D = 5, reviewed at t = 20 (R = .900), graded Again / Hard / Good / Easy | S′ = 1.944 / 43.604 / 59.249 / 93.509; D′ = 8.342 / 6.666 / 4.990 / 3.314 |
| R at t = S, 2S, 5S | 0.900, 0.846, 0.761 |
| S = 10, interval at r = .90 / .85 / .80 | 10 / 19 / 33 d |

### 2.2 Upgrade B: Elo v2 (uncertainty-based K, multi-topic, first attempts only)

**2.2.1 State.**
- Per topic t: `ratings[t]` (as now), plus `unc[t] = {U, last}` with U in [0, 1].
- Per problem i: seed rating `d_i` (fixed) and topic weights `q_i` (summing to 1), e.g. `{ dp: 0.7, greedy: 0.3 }`.
  Single-topic problems use `{ topic: 1 }`.

**2.2.2 Update after a ranked *first* attempt.**

1. Time re-opens uncertainty: for each topic with q_t > 0, U_t ← min(1, U_t + days(last_t → today)/30).
2. r_eff = Σ q_t·r_t, and E = 1/(1 + 10^((d_i − r_eff)/400)).
3. S = hint-capped outcome score × time multiplier m (§2.2.4).
4. K_t = K_min + (K_max − K_min)·U_t, with K_max = 64 and K_min = 20 **[ours]**. These constants keep today's 64 → 22
   range; the *shape* (−1/40 per game, +1/30 per idle day) is Klinkenberg's.
5. r_t ← clamp(r_t + K_t·q_t·(S − E), 600, 3200).
6. U_t ← max(0, U_t − q_t/40), and last_t ← today.

```js
const ELO2 = { KMAX: 64, KMIN: 20, PER_GAME: 1 / 40, PER_DAY: 1 / 30 };
function rateFirstAttempt(s, problem, score, today) {           // s = store state
  const q = problem.topics; let rEff = 0;
  for (const t in q) {
    const u = (s.unc[t] ||= { U: 1, last: today });
    u.U = Math.min(1, u.U + U.daysBetween(u.last, today) * ELO2.PER_DAY);
    rEff += q[t] * (s.ratings[t] ?? 1200);
  }
  const E = ELO.expected(rEff, problem.rating);
  for (const t in q) {
    const u = s.unc[t], K = ELO2.KMIN + (ELO2.KMAX - ELO2.KMIN) * u.U;
    s.ratings[t] = U.clamp((s.ratings[t] ?? 1200) + K * q[t] * (score - E), 600, 3200);
    u.U = Math.max(0, u.U - q[t] * ELO2.PER_GAME); u.last = today;
  }
  return E;
}
```

Resulting K values: 64 when new, 53 after 10 games, 42 after 20, 31 after 30, 20 after 40. A 15-day break from U = 0
brings U back to 0.5, i.e. K = 42, so the rating catches up quickly after time away.

**2.2.3 What counts as a game.**
- **Ranked first attempts:** count, as above.
- **Calibration placement:** each question counts as one game with q = 1, so 2 answers per topic bring U to 0.95 and the
  early matches still move the rating fast.
- **Rematches:** go to FSRS only, with **no Elo change**. If you want them to count at all, use K × 0.25 at most.
- **Drills:** no rating change, as now.

**2.2.4 Time multiplier [ours].** m = 1 if minutes ≤ target. Above target it falls linearly to 0.85 at 2 × target and
stays at 0.85. Apply it only when the outcome score is above 0.5. It's a mild nod to interview time pressure. The
high-speed/high-stakes rule isn't validated for long problems, so the multiplier stays small.

**2.2.5 Problem difficulty: don't update per problem.**
- With one learner, each problem's difficulty rests on about one observation, so updating it is unidentifiable noise.
  This is why Pelánek's item updates rely on many students.
- Keep the seed ratings fixed.
- *Optional:* if seed ratings come from more than one source (e.g. contest-derived vs. hand-assigned), learn one offset
  per source, b_s ← clamp(b_s + 8·(E − S), −200, 200) **[ours]**, and use d_i + b_s everywhere. A source offset pools
  dozens of problems, so it can actually be estimated.
- Add a calibration panel: predicted E vs actual S in 5 bins over the last 50 first attempts. If the 0.6–0.8 bin is off
  by more than 0.1, something is miscalibrated (seed ratings, K, or hint caps).

### 2.3 Upgrade C: matchmaking target, mastery gate, interleaving policy

**2.3.1 Matchmaking.** The target rating is d\* = r_eff + 400·log10(1/E\* − 1), using `ELO.difficultyFor`.
- At r = 1500, E\* = 0.70 gives 1353, 0.60 gives 1430, and 0.50 gives 1500.
- **Hook** (first 10 ranked games in a topic): E\* = 0.80.
- **Standard:** E\* = 0.70.
- **Stretch:** E\* = 0.50. The debrief screen (worked solution + "key step" note) is mandatory, and the problem is
  auto-enrolled in FSRS.
- Pick an *unseen* problem with |d_i − d\*| ≤ 75. Widen the window by 50 at a time if none is found.

**2.3.2 Mastery gate per topic.** All three conditions must hold. Mastery is re-checked weekly, and if M3 fails the
topic shows as **"rusty"** rather than being demoted.

- **M1 Skill:** E(r_t, d_ref,t) ≥ 0.80, where d_ref,t is the median rating of the topic's core Medium set.
- **M2 Recent:** the EMA of first-attempt scores is ≥ 0.75 over at least 6 first attempts, updated as
  m ← 0.7·m + 0.3·S **[ours]**.
- **M3 Durable:** at least 3 rematches in the topic graded Good or Easy after an elapsed time of 7 days or more, **and**
  the mean of today's R over the topic's enrolled problems is ≥ 0.85.

There's also an **interview-ready** flag per topic: M1 holds at d_ref + 150, and the median time over the last 5 clean
solves is ≤ 35 minutes.

The thresholds are conventions **[ours]**, set in the spirit of the 0.95 known-probability rule and Pelánek & Řihák's
point that thresholds and input data dominate. Revisit them after 6 weeks of data.

**2.3.3 Interleaving and daily mix.**
- **Session order:** due rematches first (R ascending), then new ranked problems.
- **Topic weights:** w_t = (1.15 − progress_t) × (1.5 if t is confusable with the previous problem's topic, else 1)
  **[ours]**. progress_t ∈ [0, 1] is the fraction of mastery criteria met.
- **Mixing limits:** no more than 2 problems in a row from the same topic. Once 3 or more topics are introduced, cover at
  least 3 topics per day.
- **Labels hidden:** topic labels stay hidden during ranked matches and rematches. Protocol step 2 (MATCH) asks you to
  pick the pattern from a list of about 8 before the editor unlocks. Log "pattern-ID accuracy" per topic; it's the
  direct measure of the discrimination skill that interleaving trains.
- **Blocking for new patterns:** the first 2–3 problems after a pattern is introduced are blocked and labelled ("learn"
  mode). After that they join the interleaved pool.

---

## 3. Top 8 app changes, ranked by impact vs effort

| # | Change | Impact | Effort | Why (evidence) |
|---|---|---|---|---|
| 1 | **Fix the grade mapping** (clean = Good, not Easy; hints map to Hard/Again) and **stop rematches moving Elo** | High | S (1–2 h) | Today every clean solve gets the Easy interval, and memory gets counted as skill. Pure correctness fixes (FSRS grade semantics; Pelánek 2016 on what a rating measures). |
| 2 | **FSRS-6 scheduler** replacing SM-2-lite, plus a revlog, R-sorted due queue and retention forecast | High | M (~1 day incl. migration + tests) | Best-available memory model (srs-benchmark); personalised spacing beats generic (Lindsey et al., 2014); spacing helps maths problems (Rohrer & Taylor, 2006). |
| 3 | **Hidden labels + "name the pattern" step + confusable-weighted interleaving** | High | M | Interleaving d = 0.83 RCT (Rohrer et al., 2020); similarity moderator (Brunmair & Richter, 2019); discrimination mechanism (Rohrer, 2012). |
| 4 | **Uncertainty-based K** that re-opens after time away | Medium–High | S (~1 h) | Pelánek (2016); Klinkenberg et al. (2011). Faster, fairer ratings after breaks or calibration. |
| 5 | **Three-part mastery gate** + "rusty" state + interview-ready flag | Medium–High | M | Mastery learning (Kulik et al., 1990); EMA criterion (Pelánek & Řihák, 2017/2018); delayed criterion (Rawson & Dunlosky, 2011). |
| 6 | **Calibration panel** (Elo predicted vs actual; FSRS predicted R vs rematch pass rate) + interval multiplier | Medium | S–M | FSRS defaults are untested on problem re-solves; catches miscalibration early (§1.1 caveat). |
| 7 | **Multi-topic problem weights** (Q-matrix with 1–2 topics) | Medium | M (tagging ~150 problems) | Multivariate Elo / PFA Q-matrix (Pelánek, 2016, 2017); prediction gains are small, but credit goes to the right topic. |
| 8 | **Streak repair + rest days that don't break streaks; no controlling rewards** | Medium | S | Silverman & Barasch (2023); Hanus & Fox (2015); Deci et al. (1999); Sailer & Homner (2020). |

Suggested order: 1 → 4 → 2 → 6 → 3 → 5 → 8 → 7. Do 1 and 4 together as one small PR. Ship 2 with its test vectors.
Start 6 in the same week so the FSRS defaults get checked against your real data.

## 4. What not to do, and open questions

- **Don't** implement BKT or DKT. With one learner there's nothing to fit them on (Gervet et al., 2020; Khajah et al.,
  2016).
- **Don't** update individual problem ratings from your own results (§2.2.5).
- **Don't** adopt FSRS-7 yet. Its gain is small, it needs an iterative interval solver and 34 parameters, and the wiki
  doesn't describe it as shipped in Anki.
- **Don't** treat 85% as a law for problem solving (Wilson et al., 2019 is about machine learners), and **don't**
  optimise for session length (Papoušek et al., 2016).
- **Open question:** the FSRS default weights are fitted on flashcards. Whether re-solving a DSA problem decays faster
  or slower than a flashcard is untested, which is why §2.1.6 exists.
- **Open question:** every **[ours]** constant (K range, E\* targets, mastery thresholds, time multiplier) is a
  reasoned starting point. Check them against the calibration panel after 4–6 weeks.

---

## References

*New sources for this brief. Earlier sources (Bloom 1984, Brunmair & Richter 2019, Corbett & Anderson 1994,
Klinkenberg et al. 2011, Pelánek 2016, Rawson & Dunlosky 2011, Rohrer & Taylor 2007, Ryan & Deci 2000, Sailer & Homner
2020, Sinha & Kapur 2021, Wilson et al. 2019, Ye et al. 2022) are listed with DOIs in `docs/LEARNING_SCIENCE.md`.*

- Aleven, V., Roll, I., McLaren, B. M., & Koedinger, K. R. (2016). Help helps, but only so much: Research on help seeking with intelligent tutoring systems. *International Journal of Artificial Intelligence in Education, 26*(1), 205–223. https://doi.org/10.1007/s40593-015-0089-1
- Deci, E. L., Koestner, R., & Ryan, R. M. (1999). A meta-analytic review of experiments examining the effects of extrinsic rewards on intrinsic motivation. *Psychological Bulletin, 125*(6), 627–668. https://doi.org/10.1037/0033-2909.125.6.627
- Expertium. (n.d., accessed 2026-11-17). Benchmark of spaced repetition algorithms [blog]. https://expertium.github.io/Benchmark.html
- Gervet, T., Koedinger, K., Schneider, J., & Mitchell, T. (2020). When is deep learning the best approach to knowledge tracing? *Journal of Educational Data Mining, 12*(3), 31–54. https://doi.org/10.5281/zenodo.4143614
- Glickman, M. E. (1999). Parameter estimation in large dynamic paired comparison experiments. *Journal of the Royal Statistical Society: Series C (Applied Statistics), 48*(3), 377–394. https://doi.org/10.1111/1467-9876.00159
- Hanus, M. D., & Fox, J. (2015). Assessing the effects of gamification in the classroom: A longitudinal study on intrinsic motivation, social comparison, satisfaction, effort, and academic performance. *Computers & Education, 80*, 152–161. https://doi.org/10.1016/j.compedu.2014.08.019
- Jansen, B. R. J., Louwerse, J., Straatemeier, M., Van der Ven, S. H. G., Klinkenberg, S., & Van der Maas, H. L. J. (2013). The influence of experiencing success in math on math anxiety, perceived math competence, and math performance. *Learning and Individual Differences, 24*, 190–197. https://doi.org/10.1016/j.lindif.2012.12.014
- Khajah, M., Lindsey, R. V., & Mozer, M. C. (2016). How deep is knowledge tracing? *Proceedings of the 9th International Conference on Educational Data Mining (EDM 2016)*. https://arxiv.org/abs/1604.02416
- Kulik, C.-L. C., Kulik, J. A., & Bangert-Drowns, R. L. (1990). Effectiveness of mastery learning programs: A meta-analysis. *Review of Educational Research, 60*(2), 265–299. https://doi.org/10.3102/00346543060002265
- Lindsey, R. V., Shroyer, J. D., Pashler, H., & Mozer, M. C. (2014). Improving students' long-term knowledge retention through personalized review. *Psychological Science, 25*(3), 639–647. https://doi.org/10.1177/0956797613504302
- Open Spaced Repetition. (accessed 2026-11-17). The Algorithm (FSRS v4 → FSRS-7 formulas and default parameters) [wiki]. https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm
- Open Spaced Repetition. (accessed 2026-11-17). py-fsrs `fsrs/scheduler.py` (reference implementation; FSRS-6 defaults, update order, fuzz, clamps). https://github.com/open-spaced-repetition/py-fsrs
- Open Spaced Repetition. (accessed 2026-11-17). SRS benchmark (README results tables). https://github.com/open-spaced-repetition/srs-benchmark
- Open Spaced Repetition. (accessed 2026-11-17). The optimal retention [FSRS4Anki wiki]. https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-optimal-retention
- Ostrow, K., Donnelly, C., Adjei, S., & Heffernan, N. (2015). Improving student modeling through partial credit and problem difficulty. *Proceedings of the Second ACM Conference on Learning @ Scale (L@S '15)*, 11–20. https://doi.org/10.1145/2724660.2724667
- Papoušek, J., Pelánek, R., & Stanislav, V. (2014). Adaptive practice of facts in domains with varied prior knowledge. *Proceedings of the 7th International Conference on Educational Data Mining (EDM 2014)*, 6–13. https://www.fi.muni.cz/~xpelanek/publications/EDM14-adaptive-facts.pdf
- Papoušek, J., Stanislav, V., & Pelánek, R. (2016). Impact of question difficulty on engagement and learning. *Intelligent Tutoring Systems (ITS 2016), LNCS 9684*, 267–272. https://doi.org/10.1007/978-3-319-39583-8_28
- Pavlik, P. I., Jr., Cen, H., & Koedinger, K. R. (2009). Performance factors analysis: A new alternative to knowledge tracing. *Proceedings of the 14th International Conference on Artificial Intelligence in Education (AIED 2009)*, 531–538. https://researchr.org/publication/PavlikCK09
- Pelánek, R. (2017). Bayesian knowledge tracing, logistic models, and beyond: An overview of learner modeling techniques. *User Modeling and User-Adapted Interaction, 27*, 313–350. https://doi.org/10.1007/s11257-017-9193-2
- Pelánek, R., & Řihák, J. (2017). Experimental analysis of mastery learning criteria. *Proceedings of UMAP '17*, 156–163. https://doi.org/10.1145/3079628.3079667
- Pelánek, R., & Řihák, J. (2018). Analysis and design of mastery learning criteria. *New Review of Hypermedia and Multimedia, 24*(3), 133–159. https://doi.org/10.1080/13614568.2018.1476596
- Piech, C., Bassen, J., Huang, J., Ganguli, S., Sahami, M., Guibas, L. J., & Sohl-Dickstein, J. (2015). Deep knowledge tracing. *Advances in Neural Information Processing Systems 28 (NIPS 2015)*, 505–513. https://papers.neurips.cc/paper/2015/hash/bac9162b47c56fc8a4d2a519803d51b3-Abstract.html
- Rohrer, D. (2012). Interleaving helps students distinguish among similar concepts. *Educational Psychology Review, 24*(3), 355–367. https://doi.org/10.1007/s10648-012-9201-3
- Rohrer, D., Dedrick, R. F., Hartwig, M. K., & Cheung, C.-N. (2020). A randomized controlled trial of interleaved mathematics practice. *Journal of Educational Psychology, 112*(1), 40–52. https://doi.org/10.1037/edu0000367
- Rohrer, D., & Taylor, K. (2006). The effects of overlearning and distributed practise on the retention of mathematics knowledge. *Applied Cognitive Psychology, 20*(9), 1209–1224. https://doi.org/10.1002/acp.1266
- Silverman, J., & Barasch, A. (2023). On or off track: How (broken) streaks affect consumer decisions. *Journal of Consumer Research, 49*(6), 1095–1117. https://doi.org/10.1093/jcr/ucac029
- Wozniak, P. A. (1990). SuperMemo 2: Algorithm (from *Optimization of learning*, master's thesis). https://super-memory.com/english/ol/sm2.htm
