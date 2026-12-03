# The learning science behind OPTIMAL//

Every mechanic in the site and the videos exists because of a specific finding. This page lists them, says how strong
the evidence is, and links the source. All 40+ references were checked against publisher / CrossRef metadata and
the papers' own abstracts — where a popular claim overstates a paper, the corrected version is what's written here.

> **How to read the strength column.** *Strong* = replicated experiments or meta-analyses. *Moderate* = solid
> experiments with limits (small samples, narrow tasks). *Heuristic* = theory or observational data we use as a
> design guide, not a guarantee.

---

## 1. Difficulty: the "matchmaking" idea

| Finding | Strength | What we built |
|---|---|---|
| Math Garden, a large adaptive-practice system, updates **both** learner ability and item difficulty with an Elo-style rating after every answer, and serves items at a mean success probability of **≈ .75**. (Klinkenberg et al., 2011; review of Elo in education: Pelánek, 2016) | Strong (in deployment) | Ranked matchmaking: you and every problem have a rating; the standard queue targets ~75% win probability, *Stretch* targets ~50%. |
| For gradient-descent learners on binary tasks, the optimal training error is ≈ 15.87% (≈ 85% accuracy). It's a result about **machine** learners (simulations), not a human experiment. (Wilson et al., 2019) | Heuristic | Supports the same "mostly-winnable, never trivial" target. We use 75% (validated with people) rather than 85%. |
| Help that benefits novices can hurt learners who already know the material — the *expertise reversal effect*. (Kalyuga et al., 2003) | Strong | 12-question adaptive **Calibration** before anything else, and a recommended starting episode, so you skip basics you already have. |
| Flow — absorption in an activity — shows up when challenge is matched to skill, with clear goals and immediate feedback. (Csikszentmihalyi, 1990) | Heuristic (descriptive) | Rank tiers, instant feedback on every interaction, clear daily missions. |

## 2. Practising recall instead of re-reading

| Finding | Strength | What we built |
|---|---|---|
| Testing beats re-studying for delayed retention (restudy wins at 5 minutes; testing wins at 2 days and 1 week). (Roediger & Karpicke, 2006) | Strong | Review queue, flashcards, rematches. |
| Retrieval practice beat elaborative studying with concept maps — even on concept-map and inference tests. (Karpicke & Blunt, 2011) | Strong | Flashcards are recall prompts, not notes to re-read. |
| A 10-technique review rated **practice testing** and **distributed practice** as the two "high utility" techniques. (Dunlosky et al., 2013) | Strong | They're the backbone of the daily warm-up. |
| Successive relearning: recall to a criterion, then relearn in spaced sessions (≈ 3 correct recalls, then 3 spaced relearning sessions). (Rawson & Dunlosky, 2011) | Strong | Rematches re-solve problems from scratch on a schedule, instead of re-reading solutions. |

## 3. Spacing and interleaving

| Finding | Strength | What we built |
|---|---|---|
| Distributed practice beats massed practice across 839 assessments; the best gap grows with how long you need to remember. (Cepeda et al., 2006) | Strong | Spaced repetition on every flashcard and problem. |
| The best gap as a fraction of the retention interval **shrinks** as the interval grows: ~20–40% of a 1-week delay, ~5–10% of a 1-year delay. (Cepeda et al., 2008) | Strong | Expanding intervals (1 → 3 → 7 → 16 → … days), not one fixed ratio. |
| Mixed ("shuffled") math practice: worse during practice (60% vs 89%) but far better a week later (63% vs 20%). Small sample. (Rohrer & Taylor, 2007) | Moderate | Interleaved ranked queue; Pattern Flick drill. |
| Interleaving meta-analysis: g = 0.42 overall; benefits are biggest when categories are **similar/confusable** and items within a category vary (and it can hurt for e.g. vocabulary). (Brunmair & Richter, 2019) | Strong | Pattern Flick deliberately mixes confusable patterns (greedy vs DP, sliding window vs two pointers). Because interleaving *feels* worse, drills never cost you rating. |

## 4. Video, questions and guessing first

| Finding | Strength | What we built |
|---|---|---|
| Short tests between segments of an online lecture cut mind-wandering (19% vs ~40%), increased note-taking and raised final scores (90% vs 68–76%). Small samples. (Szpunar, Khan & Schacter, 2013) | Moderate | Every briefing **auto-pauses** for checkpoint questions roughly every 90 seconds. |
| Across 6.9 M edX sessions, median engagement time was at most ~6 minutes regardless of video length; Khan-style drawing beat slides and code screencasts. Observational; measures watching, not learning. (Guo, Kim & Rubin, 2014) | Heuristic | Episodes are ~5–6 min of narration, segmented into chapters, drawn/animated rather than screen-recorded. |
| Attempting to answer *before* instruction — even unsuccessfully — improves learning of the material that follows. (Richland, Kornell & Kao, 2009) | Strong | Each episode opens with a pre-question ("guess first, no penalty"). |
| Prequestions before a ~6-minute video helped both prequestioned and non-prequestioned material (Carpenter & Toftness, 2017); in longer (20+ min) lectures the benefit for non-prequestioned material mostly disappeared (Toftness et al., 2018). | Moderate | Pre-questions + short episodes. |
| Background music and irrelevant sounds reduced retention and transfer in multimedia lessons. (Moreno & Mayer, 2000; Mayer, *Multimedia Learning*, 3rd ed., 2020) | Strong | No background music in the videos. Sound effects are limited to signals (checkpoint chime, scene transition). Visuals follow Mayer's signalling, segmenting and personalisation principles (conversational narration). |

## 5. Worked examples, struggle, and doing (not watching)

| Finding | Strength | What we built |
|---|---|---|
| Studying worked examples beat unguided problem solving for novices — but gains were on structurally identical problems. (Sweller & Cooper, 1985) | Strong (with limits) | Briefings show complete worked solutions… |
| Fading — replacing worked steps with problem steps one at a time — eases the transition to independent solving. (Renkl & Atkinson, 2003) | Strong | …then checkpoints ask you to supply the missing line, Code Assembly gives you the lines, and ranked matches give you nothing. |
| Parsons problems (re-ordering given lines) took significantly less time than writing or fixing code with no significant difference in learning or 1-week retention. (Ericson, Margulieux & Rick, 2017) | Moderate | Code Assembly drill. |
| Subgoal-labelled worked examples improved performance on novel tasks (Margulieux, Guzdial & Catrambone, 2012) and, in a semester course (N = 265), quiz scores and drop/fail rates (Margulieux, Morrison & Decker, 2020). | Moderate | Code is always labelled with its subgoals: BASE / TRUST / BUILD, CHOOSE / EXPLORE / UNCHOOSE, STATE / TRANSITION / BASE / ORDER / ANSWER. |
| Problem solving **before** instruction beat instruction-first on average (53 studies, g = 0.36), more when designed around Productive Failure principles; it reversed for very young learners. (Kapur, 2008; Sinha & Kapur, 2021) | Strong | You attempt the match first; hints unlock on a timer (15 / 25 / 35 min). |
| Across 24 algorithm-visualisation experiments, **what learners do** with a visualisation (predicting, constructing) mattered more than what it shows — passive watching is weak. (Hundhausen, Douglas & Stasko, 2002) | Strong | Recursion X-Ray *predict mode*, DP Lab (you fill the table), Break-the-Greedy (you build the counterexample). |

## 6. Problem-solving process and explaining

| Finding | Strength | What we built |
|---|---|---|
| Explicitly teaching problem-solving stages plus self-monitoring raised programmers' productivity, independence and self-efficacy. (Loksa et al., 2016) | Moderate | The 6-step match protocol: UNDERSTAND → MATCH → PLAN → IMPLEMENT → REVIEW → EVALUATE, as a checklist inside every match. |
| Working a test case by hand before coding improved understanding of the prompt (Prather et al., 2019); a large replication (n = 976) found fewer errors from misreading the problem (Denny et al., 2019). | Moderate | Step 1 of the protocol: "work ONE small example by hand". |
| Self-explanation prompts: g = 0.55 across 64 studies (Bisra et al., 2018). The classic Chi et al. (1989) study was correlational. | Strong | After each match: a 3-line pattern note (signal → pattern → key step). |
| Actually teaching (not just expecting to) improved retention a week later. (Fiorella & Mayer, 2013) | Moderate | "Teach it back" prompt that turns Claude into a curious student. |

## 7. Motivation and habits

| Finding | Strength | What we built |
|---|---|---|
| Intrinsic motivation is sustained by competence, autonomy and relatedness; controlling rewards can undermine it. (Ryan & Deci, 2000) | Strong (theory + evidence) | Visible competence (rating, tiers), real choice (pick your queue), coaching/teach-back. XP never replaces skill rating. |
| Gamification meta-analysis: small positive effects on cognitive (g = .49), motivational (.36) and behavioural (.25) outcomes; only the cognitive effect held in high-rigour studies. (Sailer & Homner, 2020) | Strong | The game layer is a wrapper around evidence-based practice, not a substitute for it. |
| If-then plans ("when X, then I'll do Y") reliably improve goal attainment: d = .65 (Gollwitzer & Sheeran, 2006); a 2025 update across 642 tests found d = .27–.66, larger with specific if-then wording. | Strong | PLAN → "Lock in when & where", shown on your lobby every day. |
| Habit formation took a median of ~66 days in one study, with huge individual variation (18–254 days); missing one day didn't materially affect it. (Lally et al., 2010) | Moderate | Streaks + a "minimum viable day" (5 reviews or 1 Flick round) so a bad day doesn't break the chain. |
| Sleep actively consolidates new memories. (Diekelmann & Born, 2010) | Strong (review) | A weekly rest day; train at a consistent time. |

## 8. What we deliberately avoid or don't overclaim

- **Learning styles.** There's no good evidence that matching instruction to a "visual / auditory" style helps (Pashler et al., 2008). There is no learning-style quiz.
- **Deliberate practice isn't the whole story.** In education it explained about **4%** of performance variance (Macnamara, Hambrick & Oswald, 2014). Practice matters, but so do method, spacing and sleep.
- **Bloom's "2 sigma".** The famous 2-SD tutoring effect came from two dissertations combining tutoring with mastery-learning feedback. Later reviews find roughly **0.3–0.8 SD** (VanLehn, 2011; Nickow, Oreopoulos & Quan, 2024). A good tutor (or tutoring system) helps a lot — just not magically.
- **The 85% rule** is a machine-learning result (see §1); we treat it as a heuristic.

---

## References

- Bisra, K., Liu, Q., Nesbit, J. C., Salimi, F., & Winne, P. H. (2018). Inducing self-explanation: A meta-analysis. *Educational Psychology Review, 30*(3), 703–725. https://doi.org/10.1007/s10648-018-9434-x
- Bjork, E. L., & Bjork, R. A. (2011). Making things hard on yourself, but in a good way: Creating desirable difficulties to enhance learning. In M. A. Gernsbacher et al. (Eds.), *Psychology and the real world* (pp. 56–64). Worth.
- Bloom, B. S. (1984). The 2 sigma problem. *Educational Researcher, 13*(6), 4–16. https://doi.org/10.3102/0013189X013006004
- Brunmair, M., & Richter, T. (2019). Similarity matters: A meta-analysis of interleaved learning and its moderators. *Psychological Bulletin, 145*(11), 1029–1052. https://doi.org/10.1037/bul0000209
- Carpenter, S. K., & Toftness, A. R. (2017). The effect of prequestions on learning from video presentations. *JARMAC, 6*(1), 104–109. https://doi.org/10.1016/j.jarmac.2016.07.014
- Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks. *Psychological Bulletin, 132*(3), 354–380. https://doi.org/10.1037/0033-2909.132.3.354
- Cepeda, N. J., Vul, E., Rohrer, D., Wixted, J. T., & Pashler, H. (2008). Spacing effects in learning: A temporal ridgeline of optimal retention. *Psychological Science, 19*(11), 1095–1102. https://doi.org/10.1111/j.1467-9280.2008.02209.x
- Chi, M. T. H., Bassok, M., Lewis, M. W., Reimann, P., & Glaser, R. (1989). Self-explanations. *Cognitive Science, 13*(2), 145–182. https://doi.org/10.1207/s15516709cog1302_1
- Corbett, A. T., & Anderson, J. R. (1994/1995). Knowledge tracing. *User Modeling and User-Adapted Interaction, 4*(4), 253–278. https://doi.org/10.1007/BF01099821
- Cowan, N. (2001). The magical number 4 in short-term memory. *Behavioral and Brain Sciences, 24*(1), 87–114. https://doi.org/10.1017/S0140525X01003922
- Csikszentmihalyi, M. (1990). *Flow: The psychology of optimal experience.* Harper & Row.
- Demaine, E., Ku, J., & Solomon, J. (2020). *6.006 Introduction to Algorithms* (Lectures 15–18: the SRTBOT framework for dynamic programming). MIT OpenCourseWare.
- Denny, P., Prather, J., Becker, B. A., Albrecht, Z., Loksa, D., & Pettit, R. (2019). A closer look at metacognitive scaffolding: Solving test cases before programming. *Koli Calling '19.* https://doi.org/10.1145/3364510.3366170
- Diekelmann, S., & Born, J. (2010). The memory function of sleep. *Nature Reviews Neuroscience, 11*(2), 114–126. https://doi.org/10.1038/nrn2762
- Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving students' learning with effective learning techniques. *PSPI, 14*(1), 4–58. https://doi.org/10.1177/1529100612453266
- Ericson, B. J., Margulieux, L. E., & Rick, J. (2017). Solving Parsons problems versus fixing and writing code. *Koli Calling '17*, 20–29. https://doi.org/10.1145/3141880.3141895
- Ericsson, K. A., Krampe, R. T., & Tesch-Römer, C. (1993). The role of deliberate practice in the acquisition of expert performance. *Psychological Review, 100*(3), 363–406. https://doi.org/10.1037/0033-295X.100.3.363
- Fiorella, L., & Mayer, R. E. (2013). The relative benefits of learning by teaching and teaching expectancy. *Contemporary Educational Psychology, 38*(4), 281–288. https://doi.org/10.1016/j.cedpsych.2013.06.001
- Gollwitzer, P. M., & Sheeran, P. (2006). Implementation intentions and goal achievement: A meta-analysis. *Advances in Experimental Social Psychology, 38*, 69–119. https://doi.org/10.1016/S0065-2601(06)38002-1
- Guo, P. J., Kim, J., & Rubin, R. (2014). How video production affects student engagement. *L@S '14*, 41–50. https://doi.org/10.1145/2556325.2566239
- Hundhausen, C. D., Douglas, S. A., & Stasko, J. T. (2002). A meta-study of algorithm visualization effectiveness. *Journal of Visual Languages & Computing, 13*(3), 259–290. https://doi.org/10.1006/jvlc.2002.0237
- Kalyuga, S., Ayres, P., Chandler, P., & Sweller, J. (2003). The expertise reversal effect. *Educational Psychologist, 38*(1), 23–31. https://doi.org/10.1207/S15326985EP3801_4
- Kapur, M. (2008). Productive failure. *Cognition and Instruction, 26*(3), 379–424. https://doi.org/10.1080/07370000802212669
- Karpicke, J. D., & Blunt, J. R. (2011). Retrieval practice produces more learning than elaborative studying with concept mapping. *Science, 331*(6018), 772–775. https://doi.org/10.1126/science.1199327
- Klinkenberg, S., Straatemeier, M., & van der Maas, H. L. J. (2011). Computer adaptive practice of Maths ability using a new item response model for on the fly ability and difficulty estimation. *Computers & Education, 57*(2), 1813–1824. https://doi.org/10.1016/j.compedu.2011.02.003
- Lally, P., van Jaarsveld, C. H. M., Potts, H. W. W., & Wardle, J. (2010). How are habits formed. *European Journal of Social Psychology, 40*(6), 998–1009. https://doi.org/10.1002/ejsp.674
- Loksa, D., Ko, A. J., Jernigan, W., Oleson, A., Mendez, C. J., & Burnett, M. M. (2016). Programming, problem solving, and self-awareness: Effects of explicit guidance. *CHI '16*, 1449–1461. https://doi.org/10.1145/2858036.2858252
- Macnamara, B. N., Hambrick, D. Z., & Oswald, F. L. (2014). Deliberate practice and performance in music, games, sports, education, and professions: A meta-analysis. *Psychological Science, 25*(8), 1608–1618. https://doi.org/10.1177/0956797614535810
- Margulieux, L. E., Guzdial, M., & Catrambone, R. (2012). Subgoal-labeled instructional material improves performance and transfer. *ICER '12*, 71–78. https://doi.org/10.1145/2361276.2361291
- Margulieux, L. E., Morrison, B. B., & Decker, A. (2020). Reducing withdrawal and failure rates in introductory programming with subgoal labeled worked examples. *International Journal of STEM Education, 7*, 19. https://doi.org/10.1186/s40594-020-00222-7
- Mayer, R. E. (2020). *Multimedia learning* (3rd ed.). Cambridge University Press. https://doi.org/10.1017/9781316941355
- Moreno, R., & Mayer, R. E. (2000). A coherence effect in multimedia learning. *Journal of Educational Psychology, 92*(1), 117–125. https://doi.org/10.1037/0022-0663.92.1.117
- Nickow, A., Oreopoulos, P., & Quan, V. (2024). The promise of tutoring for PreK–12 learning. *American Educational Research Journal, 61*(1), 74–107. https://doi.org/10.3102/00028312231208687
- Pashler, H., McDaniel, M., Rohrer, D., & Bjork, R. (2008). Learning styles: Concepts and evidence. *PSPI, 9*(3), 105–119. https://doi.org/10.1111/j.1539-6053.2009.01038.x
- Pelánek, R. (2016). Applications of the Elo rating system in adaptive educational systems. *Computers & Education, 98*, 169–179. https://doi.org/10.1016/j.compedu.2016.03.017
- Prather, J., Pettit, R., Becker, B. A., Denny, P., Loksa, D., Peters, A., Albrecht, Z., & Masci, K. (2019). First things first: Providing metacognitive scaffolding for interpreting problem prompts. *SIGCSE '19*, 531–537. https://doi.org/10.1145/3287324.3287374
- Rawson, K. A., & Dunlosky, J. (2011). Optimizing schedules of retrieval practice for durable and efficient learning. *JEP: General, 140*(3), 283–302. https://doi.org/10.1037/a0023956
- Renkl, A., & Atkinson, R. K. (2003). Structuring the transition from example study to problem solving. *Educational Psychologist, 38*(1), 15–22. https://doi.org/10.1207/S15326985EP3801_3
- Richland, L. E., Kornell, N., & Kao, L. S. (2009). The pretesting effect. *JEP: Applied, 15*(3), 243–257. https://doi.org/10.1037/a0016496
- Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning. *Psychological Science, 17*(3), 249–255. https://doi.org/10.1111/j.1467-9280.2006.01693.x
- Rohrer, D., & Taylor, K. (2007). The shuffling of mathematics problems improves learning. *Instructional Science, 35*(6), 481–498. https://doi.org/10.1007/s11251-007-9015-8
- Ryan, R. M., & Deci, E. L. (2000). Self-determination theory and the facilitation of intrinsic motivation, social development, and well-being. *American Psychologist, 55*(1), 68–78. https://doi.org/10.1037/0003-066X.55.1.68
- Sailer, M., & Homner, L. (2020). The gamification of learning: A meta-analysis. *Educational Psychology Review, 32*(1), 77–112. https://doi.org/10.1007/s10648-019-09498-w
- Sheeran, P., Listrom, O., & Gollwitzer, P. M. (2025). The when and how of planning: Meta-analysis of the scope and components of implementation intentions in 642 tests. *European Review of Social Psychology, 36*(1), 162–194. https://doi.org/10.1080/10463283.2024.2334563
- Sinha, T., & Kapur, M. (2021). When problem solving followed by instruction works: Evidence for productive failure. *Review of Educational Research, 91*(5), 761–798. https://doi.org/10.3102/00346543211019105
- Slamecka, N. J., & Graf, P. (1978). The generation effect. *JEP: Human Learning and Memory, 4*(6), 592–604. https://doi.org/10.1037/0278-7393.4.6.592
- Sweller, J., & Cooper, G. A. (1985). The use of worked examples as a substitute for problem solving in learning algebra. *Cognition and Instruction, 2*(1), 59–89. https://doi.org/10.1207/s1532690xci0201_3
- Szpunar, K. K., Khan, N. Y., & Schacter, D. L. (2013). Interpolated memory tests reduce mind wandering and improve learning of online lectures. *PNAS, 110*(16), 6313–6317. https://doi.org/10.1073/pnas.1221764110
- Toftness, A. R., Carpenter, S. K., Lauber, S., & Mickes, L. (2018). The limited effects of prequestions on learning from authentic lecture videos. *JARMAC, 7*(3), 370–378. https://doi.org/10.1016/j.jarmac.2018.06.003
- VanLehn, K. (2011). The relative effectiveness of human tutoring, intelligent tutoring systems, and other tutoring systems. *Educational Psychologist, 46*(4), 197–221. https://doi.org/10.1080/00461520.2011.611369
- Wilson, R. C., Shenhav, A., Straccia, M., & Cohen, J. D. (2019). The eighty five percent rule for optimal learning. *Nature Communications, 10*, 4646. https://doi.org/10.1038/s41467-019-12552-4
- Ye, J., Su, J., & Cao, Y. (2022). A stochastic shortest path algorithm for optimizing spaced repetition scheduling. *KDD '22*, 4381–4390. https://doi.org/10.1145/3534678.3539081
