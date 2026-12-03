# A — What computing-education research says about learning DSA, and what OPTIMAL// should do about it

Research brief · compiled 2026-11-17 · scope: peer-reviewed computing-education research (ICER, SIGCSE, ITiCSE, ACE,
Koli Calling, ACM TOCE, *Computer Science Education*, CHI) plus a few cognitive-science anchors. Focus: **recursion,
dynamic programming (DP) and greedy**, and the skills underneath them (reading, tracing, explaining, writing, and the
problem-solving process).

Companion to [LEARNING_SCIENCE.md](../LEARNING_SCIENCE.md). That file already covers retrieval practice, spacing,
interleaving, pretesting, worked examples and fading, productive failure, Hundhausen's visualization meta-study,
Loksa 2016, Prather/Denny 2019, Parsons (Ericson 2017), subgoal labels (Margulieux 2012/2020) and the self-explanation
meta-analysis (Bisra 2018). **This brief does not repeat those.** It adds the CS-specific evidence on how people learn
to read, trace, explain and design algorithms.

**How sources were checked.** Every reference was resolved by DOI against OpenAlex and/or CrossRef (title, authors,
year, venue). Claims come from each paper's abstract. Where the abstract isn't public (common for ACM papers), they come
from the indexed summary or a secondary source, marked *(secondary)*. Everything is paraphrased.

**Strength tags.** **Strong** = meta-analysis or replicated experiments. **Moderate** = controlled or quasi-experiments
with limits (small n, one site, short term), or large replicated correlational data. **Weak** = a single small study,
qualitative work or self-report. **Heuristic** = theory or an expert's proposal, not tested.

---

## TL;DR

1. **Reading → tracing → explaining → writing** is a real dependency, though not a strict ladder. Tracing can be taught
   in minutes: a 10-minute strategy produced ~15% better tracing.
2. **Recursion failures are mental-model failures**: the loop model, a broken picture of the *return phase*, and
   base cases. What helps: concrete models, many small targeted exercises, and "unfold" (substitution) traces before
   "trust the call" abstraction.
3. **DP**: students fail at *choosing* DP, *building the recurrence* and *implementing it efficiently*. A 2025 concept
   inventory lists 15 misconceptions, such as "DP needs a 2-D table" and "DP is only for min/max".
4. **Greedy**: students trust intuition. Experimenting with several selection rules against the true optimum boosts
   learning, but not proof or analysis skill, so proofs need their own scaffold.
5. **Visualizations work only with engagement.** *Prediction* is the active ingredient: prediction with static
   diagrams helped as much as with animation.
6. **Self-explanation and self-regulation training** cause gains. Hints transfer to unaided work only when paired with
   self-explanation. Unguarded AI answers raise practice scores and can lower real learning.
7. **For transfer**, use faded Parsons for patterns and side-by-side comparison of solutions (d ≈ 0.5).

---

## (a) Key findings

### F1 · Reading → tracing → explaining → writing is a real dependency, not a strict ladder

**Claim.** Students who can't trace code usually can't explain it. Students who write code well have usually acquired
both tracing and explaining. In a regression on exam data, tracing plus explaining accounted for roughly **46%** of
the variance in code-writing scores. But the "hierarchy" is a tendency, not a gate. By CS2 the tracing–writing gap had
largely closed, a *reverse* gap (writes but can't trace) was just as common, and a gap that persisted in either
direction marked weak students.

**Strength.** Moderate. The data are large, multi-institutional and replicated (the BRACElet studies), but correlational:
they show the skills go together, not that training tracing *causes* better writing.

**Sources.**
- Lister et al. 2004: tested students in 7 countries; many students at the end of CS1 couldn't reliably predict what
  short code does.
- Lopez et al. 2008.
- Lister, Fidge & Teague 2009.
- Venables, Tan & Lister 2009: the explain → write link depends on which questions are asked.
- Harrington & Cheng 2018.

**For OPTIMAL//.**
- **Keep** the tracing and predict-the-output drills: they measure a real prerequisite.
- **Add** a per-pattern **skill profile** with four bars: *Trace / Explain / Assemble / Write*, instead of one number.
  Route on mismatches:
  - low Trace and low Write → that pattern's trace drills;
  - high Trace, low Write → faded Parsons and worked examples;
  - high Write, low Trace → "explain your own code" checks (Harrington & Cheng's warning sign).
- **Change** what happens when a pattern unlocks: give 3–5 trace items of that pattern before its first ranked match.
  It's a readiness check, not a lock.

### F2 · Tracing is teachable in minutes; "comprehension first" has causal support

**Claim.**
- A block-randomized experiment taught novices a line-by-line tracing strategy with an external memory table in
  5–10 minutes. They scored ~15% higher on tracing and ~7% higher on the course midterm.
- A comprehension-first tutor (PLTutor) gave ~60% larger gains on a validated CS1 test than Codecademy (small study).
- Instruction that sequences tracing → syntax → templates → writing-with-templates raised exercise completion and
  lowered error rates.
- Sketching alone isn't magic: what students draw varies by problem type and isn't always linked to success.

**Strength.** Moderate: small randomized studies plus an exploratory mixed-methods study, all pointing the same way.

**Sources.** Xie, Nelson & Ko 2018 · Nelson, Xie & Ko 2017 · Xie et al. 2019 · Cunningham et al. 2017 · Guo 2013
(Python Tutor, the standard memory/stack visualizer for Python).

**For OPTIMAL//.**
- **Change** trace drills from "type the final output" to **"fill the trace table"**. Rows are executed lines; columns
  are variables (for recursion, one block per stack frame). Grade the table, not only the output: the external memory
  table is the scaffold that produced the gain.
- **Add** a one-time 90-second "how to trace" lesson. Then fade the table: headers given at first, blank later.

### F3 · "Explain in plain English" (EiPE) is its own skill, and LLMs now make it gradeable

**Claim.** The ability to state the *purpose* of a code fragment correlates strongly with code-writing ability,
including for data-structure code. The failures aren't about wording. Offering students multiple-choice purposes
helped only slightly: they genuinely couldn't see what the code was for.

New since 2024: an LLM can grade explanations by turning the student's sentence into code and running tests
("code-generation-based grading"). Its agreement with human graders is moderate, and it is too lenient on line-by-line
narration.

**Strength.** Moderate for the EiPE–writing link (replicated). Weak/early for LLM grading (two 2024 studies).

**Sources.** Murphy et al. 2012 · Corney et al. 2014 · Simon & Snowdon 2011 · Smith & Zilles 2024 · Denny et al. 2024.

**For OPTIMAL//.**
- **Add** an **Explain-it** drill. Show a 6–15-line solution (a monotonic stack, prefix sums, a memoized DFS). The
  learner writes ONE sentence about its purpose. Claude generates code from that sentence alone and the hidden tests
  run against it.
- Reject line-by-line narration ("loop over i, then…") with a nudge: *say what it computes, not how*. This guards the
  known leniency.
- **Change** the post-match pattern note so it is occasionally graded the same way.

### F4 · Recursion failures are mental-model failures, especially the return phase and base cases

**Claim.**
- Experts hold a **copies** model: every call is a fresh instance, and control passes forward to new calls and back
  from finished ones.
- Novices often hold non-viable models: the **loop** model (recursion as iteration), and the *active*, *step*,
  *magic* and *return-value* models.
- Students can answer trace questions correctly by mechanical methods while still not understanding the **passive
  flow**: what happens after a call returns.
- **Base cases** are a separate weakness: missing, redundant, or ignoring degenerate and boundary inputs.
- Transfer was one-way in early work: learning iteration helped with recursion, but not the reverse.

**Strength.** Strong that these models exist and recur: found repeatedly from 1983 to 2017 in several languages, and a
validated recursion concept inventory exists. Moderate on how common each model is.

**Sources.**
- Kahney 1983.
- Götschi, Sanders & Galpin 2003.
- Sanders, Galpin & Götschi 2006: after the authors changed their teaching, more students built the copies model.
- Scholtz & Sanders 2010.
- Haberman & Averbuch 2002.
- Hamouda et al. 2017 (Basic Recursion Concept Inventory).
- Kessler & Anderson 1986 *(secondary for the transfer result)*.
- McCauley, Grissom, Fitzgerald & Murphy 2015 (review).

**For OPTIMAL//.**
- **Change** Recursion X-Ray's predictions to target the **return phase**: put work *after* the recursive call
  (print-after, combine on unwind, backtracking undo). Ask for the output **order**, and at each pop ask what value
  goes back to the caller's frame.
- **Add model-diagnostic distractors**: each wrong option matches a known model, e.g. output in call order only means
  the loop model. Track which model the learner's errors point to and say so: "you're treating this like a loop —
  watch the unwind."
- **Add a base-case drill**: for each function, list the degenerate inputs (0, 1, empty, single node, `None`) and
  predict the behaviour. Include redundant-base-case and missing-base-case (infinite recursion) variants.

### F5 · What measurably helps with recursion: concrete models, unfold-style traces, many small exercises, then abstraction

**Claim.**
- For novices, **concrete** conceptual models beat abstract ones.
- **RecurTutor** gave better recursion exam grades than typical instruction. It combined examples, visualizations and
  *many small auto-graded exercises on recursion sub-skills*.
- Tracing with a **substitution** model (rewrite `f(3)` → `3*f(2)` → …) was more accurate than a traditional
  imperative/stack model, though it gets unwieldy with compound data.
- *Writing* recursion benefits from the declarative view: decompose the problem and trust the smaller call, rather
  than only following the execution model.
- Recursion isn't uniformly harder than iteration. Recursive versions can be *easier* to understand on recursive data
  (a linked-list search) or on array classification.

**Strength.** Moderate: several controlled or quasi-experimental studies, mostly at one site each. Weak for the
declarative-emphasis claim (one older study, known through secondary summaries).

**Sources.**
- Wu, Dale & Bethel 1998.
- Hamouda et al. 2018 (RecurTutor).
- Tunnell Wilson, Fisler & Krishnamurthi 2018.
- Ginat & Shifroni 1999 *(secondary)*.
- Lewis 2014: four distinct correct ways of tracing linear recursion, each supporting a different understanding.
- Endres, Weimer & Kamil 2021.
- McCauley, Hanks, Fitzgerald & Murphy 2015.
- Pirolli & Anderson 1985: novices acquire recursive skill largely by analogy to examples.
- Bernstein et al. 2024: students liked and remembered personally relevant LLM-generated recursion analogies.
  Self-report only, so Weak.

**For OPTIMAL//.**
- **Add an Unfold view** to the X-Ray for pure functions: a substitution trace as successive rewrite lines. Keep the
  Stack/Tree view for mutation and backtracking.
- **Add a Trust mode**, unlocked once trace accuracy is ≥ 80%. The recursive call becomes a sealed box that returns
  the right answer; the learner writes only the base case and the combine step. Each recursion pattern then runs
  **Trace (concrete) → Trust (declarative) → Write**.
- **Change** the first recursion content to naturally recursive structures (tree depth, reversing a linked list,
  subsets), not only factorial and Fibonacci.
- **Add** 2–5-minute micro-exercises per sub-skill: base case, combine step, shrinking the argument, accumulator. This
  was RecurTutor's active ingredient.

### F6 · DP: students fail at choosing DP, building the recurrence and implementing it efficiently

**Claim.** Think-aloud studies found three recurring struggles: **technique selection** (DP vs greedy vs brute
force), **recurrence building** (choosing subproblems and transitions) and **inefficient implementations**. The first
study was at one university; the replication covered public and private universities and liberal-arts colleges.

A 2025 **DP concept inventory** (two universities, ~160 students, α ≈ 0.76) catalogues 15 misconceptions, including:
- "DP always uses a 2-D array";
- "2-D DP always fills top-left to bottom-right";
- "DP is only for min/max";
- "every min/max problem has an efficient DP solution" (and its mirror, "none does");
- "DP needs nested loops";
- conflating recursion with DP;
- attributing greedy properties to DP;
- not knowing which subproblems you actually need.

9 of the 15 were chosen by at least 40% of students.

DP is hard partly because it rests on recursion and has many ingredients. Teaching that forced students to commit to a
position, then practise in programming assignments, had positive evaluations.

**Strength.** Moderate for the misconception catalogue: qualitative but replicated, plus an instrument with acceptable
reliability. Weak for interventions: there are almost no controlled studies of how to teach DP (a real gap).

**Sources.** Zehra et al. 2018 · Shindler et al. 2022 · Ferland et al. 2025 · Enström & Kann 2017 ·
Forišek 2015 (Heuristic: critiques textbook expositions and splits DP into simpler conceptual steps).

**For OPTIMAL//.**
- **Change** the DP Lab to **state-first**. Before any table, the learner writes `dp[…] = <meaning in words>`, the
  transition, the base case and the answer cell. The lab runs that recurrence on random small inputs against a
  brute-force solver and shows the first mismatch. This gives feedback on the *recurrence*, not the code.
- **Add misconception probes** built from the inventory list:
  - 1-D DP;
  - counting DP (not min/max);
  - right-to-left and bottom-up fill orders;
  - top-down memoization counted as real DP;
  - a min/max problem where greedy suffices;
  - a problem whose state is too large for DP.
- **Keep** the brute force → memo → table progression. Make recursion mastery (F4/F5) the gate for DP ranked matches.

### F7 · Greedy: intuition over rigour. Experiments help, but proof skill needs its own scaffold

**Claim.**
- Students over-trust intuitive greedy choices ("the greedy trap"). Confronting them with their own failing cases is
  an effective lever.
- In a structured-inquiry method, students experimented with alternative selection functions on many inputs (the
  GreedEx tool). It produced significantly larger short-term gains than traditional teaching, which produced little
  gain. But the gains were at Bloom's *knowledge* and *comprehension* levels, **not analysis**.
- A catalogue of optimization-algorithm misconceptions lists 8 misunderstandings in 5 themes. They include confusion
  about basic optimization concepts and about problems versus algorithms.

**Strength.** Moderate to Weak: one research group, quasi-experimental, short term. It is consistent with the broader
error-learning evidence in F13.

**Sources.** Ginat 2003 · Velázquez-Iturbide 2013 · Velázquez-Iturbide et al. 2013 (GreedEx) ·
Esteban-Sánchez, Pizarro & Velázquez-Iturbide 2014 · Velázquez-Iturbide 2019.

**For OPTIMAL//.**
- **Keep** Break-the-Greedy: it is exactly the "learn from the failing case" lever.
- **Add a selection-rule tournament.** The learner proposes 2–4 greedy rules (earliest end, shortest, fewest
  conflicts…). The lab runs each against the brute-force optimum on hundreds of random small inputs and reports each
  rule's win rate and smallest counterexample.
- **Add a proof scaffold** for the rule that survives: an exchange-argument template assembled Parsons-style (first
  difference → swap → not worse → induction). Experimenting alone did not produce analysis-level gains.

### F8 · Visualizations help only when the learner does something; prediction is the active ingredient

**Claim.**
- The **engagement taxonomy** runs: no viewing → viewing → responding → changing → constructing → presenting.
  Learning rose with the engagement level.
- Across 18 systems and 33 evaluations, half the systems had only been usability-tested. The rest were evaluated for
  learning, and engagement levels beyond plain viewing were well represented among them.
- Learners who **predicted** an algorithm's behaviour learned more, and prediction with **static diagrams** helped as
  much as with animation.
- Most program-visualization tools still offer only user-controlled viewing.
- A 2020 meta-analysis of programming instruction found a moderate effect for visualization (g = 0.44).
- In schools, Predict–Run–Investigate–Modify–Make lessons beat controls on a post-test (13 schools, 493 pupils aged
  11–14).

**Strength.** Strong for "engagement beats viewing" (a meta-study, several experiments and a meta-analysis). Moderate
for the exact ordering of the higher levels.

**Sources.**
- Naps et al. 2002.
- Grissom, McNally & Naps 2003.
- Byrne, Catrambone & Stasko 1999.
- Urquiza-Fuentes & Velázquez-Iturbide 2009.
- Myller et al. 2009: an extended taxonomy with finer levels such as controlled viewing, entering input and modifying.
- Sorva, Karavirta & Malmi 2013.
- Scherer, Siddiq & Sánchez Viveros 2020.
- Sentance, Waite & Kallia 2019.

**For OPTIMAL//.**
- **Change** the videos: before each animated algorithm step, freeze for a 3-second "what happens next?" where the
  learner taps the next cell, pointer or frame. This adds to the end-of-chapter concept questions.
- **Change** the X-Ray and DP Lab to **predict by default**: reveal only after a guess, with "watch mode" as the
  fallback.
- **Add the "changing" level**: the learner edits inputs to make something happen (quicksort's worst case, a greedy
  failure, a different DP fill order).
- **Add the "constructing" level**: the learner draws the recursion tree or fills the DP table before the reveal.

### F9 · Self-explanation and self-regulation strategies *cause* better programming learning; hints transfer only with self-explanation

**Claim.**
- In Lisp-tutor studies, learners who linked examples to the abstract concepts, monitored their own understanding and
  reflected on solutions improved more. *Training* those strategies, compared with a matched control, led to more
  strategy use and larger problem-solving gains (24 novices).
- For subgoals: learners who constructed their own subgoal explanations beat those given labels passively, but only
  with **either** hints **or** correct explanations as feedback, not both.
- Automated next-step code hints with explanations improved immediate performance. They improved a later unaided task
  **only when combined with self-explanation prompts**.

**Strength.** Strong for self-explanation in general (meta-analysis in LEARNING_SCIENCE.md), plus Moderate
programming-specific causal evidence (small randomized studies).

**Sources.** Pirolli & Recker 1994 · Bielaczyc, Pirolli & Brown 1995 · Margulieux & Catrambone 2019 ·
Marwan, Williams & Price 2019.

**For OPTIMAL//.**
- **Change** the hint ladder: after each hint, ask one line ("what did that hint tell you — which subgoal does it
  complete?") before the next hint unlocks. It's cheap, and it's what made hints transfer.
- **Change** Boss Raid subgoal labels from given to **learner-written**, with **one** kind of support: label hints *or*
  the reference label shown afterwards, not both.

### F10 · Tool-supported problem-solving scaffolds help, and self-regulation pays off only with enough knowledge

**Claim.**
- Novices do self-regulate, but it only pays off when they know enough about the problem's domain.
- Two known metacognitive traps: building a wrong model of the problem, and feeling false progress after tests pass.
- Scaffolds that check *problem understanding* separately from the code help. One gave instant feedback on
  student-written input→output examples, checked against correct and deliberately buggy implementations. It had
  several positive effects and no negative ones.
- An environment combining stage-by-stage scaffolds improved code-writing performance.
- In a meta-analysis, metacognition instruction combined with collaboration was among the most effective approaches.

**Strength.** Moderate: several studies and two systematic reviews, mostly in CS1.

**Sources.** Loksa & Ko 2016 · Prather et al. 2018 (traps as summarized in Prather et al. 2024) ·
Wrenn & Krishnamurthi 2019 · Pechorina, Anderson & Denny 2023 · Loksa et al. 2022 and Prather et al. 2020 (reviews) ·
Scherer et al. 2020.

**For OPTIMAL//.**
- **Change** protocol step 1 ("work one example by hand") from a checkbox into an **example check**. The learner enters
  2–4 input→output examples. The app validates them against the reference solution and against 3–5 **"chaff"**
  solutions (an off-by-one, a wrong greedy, a missed edge case), and says which chaffs the examples catch.
- **Keep** the 6-step protocol. On problems far above the learner's rating, prefer pattern retrieval (F12) over
  generic checklist prompts, because self-regulation without enough knowledge doesn't help.

### F11 · Parsons problems: efficient practice. *Faded* Parsons are best for patterns, and adapting the puzzle beats text hints

**Claim.**
- **Adaptive Parsons** (made easier when the learner is stuck, with the next puzzle tuned to performance) were more
  efficient than writing the equivalent code and just as effective. The exception: puzzles whose solution is unusual.
- **Faded Parsons** (rearrange the lines *and* fill in blanks) beat both code-writing and code-tracing exercises for
  learning programming patterns (237 students). They matched code writing for general writing skill.
- Offered as optional scaffolds during write-code problems, Parsons saved time but added no measurable learning
  (81 students).

**Strength.** Moderate: several controlled studies. The efficiency result is consistent; learning-gain results are
mixed.

**Sources.** Ericson, Foley & Rick 2018 · Haynes-Magyar & Ericson 2021 · Weinman, Fox & Hearst 2021 ·
Hou, Ericson & Wang 2022 · Ericson et al. 2022 (review) · Müldner, Jennings & Chiarelli 2022 (worked-examples review) ·
Denny, Luxton-Reilly & Simon 2008.

**For OPTIMAL//.**
- **Change** Code Assembly to **faded** Parsons for each pattern template: the sliding-window shrink loop, the
  two-pointer move rule, the DP transition line, backtracking's choose/unchoose. Some lines are blanks to type.
- **Add intra-problem adaptation**: when the learner is stuck, merge two blocks or remove a distractor instead of
  showing a text hint.
- **Keep** solutions canonical. Avoid clever one-liners in Parsons.

### F12 · Comparing solutions side by side and teaching named patterns builds transfer

**Claim.**
- Across 57 experiments, **comparing cases** beat studying them one at a time (d = 0.50). It worked best when learners
  looked for *similarities* and the principle was stated *after* the comparison.
- Comparing solution methods side by side improved procedural knowledge and flexibility.
- A CS replication (comparing algorithms) found more learning for students who had some prior conceptual knowledge,
  and no difference for those with none *(secondary)*.
- Experts group problems by **solution principle**; novices group them by **surface story**.
- **Pattern-oriented instruction**, which names algorithmic patterns and organizes practice around them, improved
  problem decomposition and solution construction.

**Strength.** Strong (a meta-analysis and classic experiments). Moderate for the CS-specific studies.

**Sources.** Alfieri, Nokes-Malach & Schunn 2013 · Rittle-Johnson & Star 2007 · Patitsas, Craig & Easterbrook 2013 ·
Gick & Holyoak 1983 · Gentner, Loewenstein & Thompson 2003 · Chi, Feltovich & Glaser 1981 · Weiser & Shertz 1983 ·
Muller 2005 · Muller, Ginat & Haberman 2007.

**For OPTIMAL//.**
- **Add Twin problems.** After a ranked match, show a structurally identical problem with a different story side by
  side (e.g. Coin Change ↔ Perfect Squares). Ask "what's the same?" first, then reveal the named principle.
- **Add Two solutions, one problem.** Show brute force, memo and greedy side by side and ask "why does this one fail
  here?" (e.g. Jump Game greedy vs Jump Game DP).
- **Change** Pattern Flick to add a *sort* variant: drag 6 problem cards into pattern bins, with deliberately
  misleading surface features (strings, grids, money).

### F13 · Errors are learning events, if the feedback addresses the reasoning

**Claim.** Making errors and then getting corrective feedback beats avoiding errors. Errors made with *high confidence*
are corrected especially well (hypercorrection), and feedback should address the reasoning that produced the error.
Mixing correct and incorrect worked examples helped learners with stronger prior knowledge (and changed the quality of
their self-explanations), but not weaker learners.

**Strength.** Strong for learning from errors (review of experimental work). Moderate for incorrect worked examples.

**Sources.** Metcalfe 2017 · Große & Renkl 2007 · Ginat 2003.

**For OPTIMAL//.**
- **Change** Bug Hunt and the predict drills: ask for a 1–3 confidence rating before the reveal. Schedule
  high-confidence misses for a spaced re-test, and name the *reasoning* bug (which mental model, F4), not just the
  right line.
- **Keep** incorrect examples for patterns the learner already passes (≥ 60% success). Don't use them as a first
  exposure.

### F14 · AI help: unguarded answers boost practice scores and can cut learning; guardrailed tutoring doesn't

**Claim.**
- A field experiment with nearly 1,000 high-school students tested GPT-4 in two forms:
  - Unrestricted access raised practice grades by 48%, but lowered later *unaided* exam grades by 17%.
  - A tutor version that gave teacher-designed hints instead of answers raised practice grades by 127% and largely
    avoided the harm.
- Among novice programmers, generative AI helped those already doing well. It deepened metacognitive difficulties for
  those who struggled, who often finished with an illusion of competence.
- Not all AI access hurts. In one controlled study (69 novices aged 10–17), access to a code generator raised authoring
  performance without hurting manual code modification. One-week retention was no worse (and slightly better, though
  not significantly).
- On-demand help in tutoring systems helps, but only so much.

**Strength.** Moderate to Strong: one large field RCT (in maths, not programming) plus several CS lab and controlled
studies. Transfer to DSA practice is plausible but untested.

**Sources.** Bastani et al. 2025 · Prather et al. 2024 · Kazemitabaar et al. 2023 · Aleven et al. 2016.

**For OPTIMAL//.**
- **Keep** the hint ladder's score cap and timed unlocks.
- **Change** every Claude interaction during a live match to **tutor mode**: ladder hints and Socratic questions, and
  no full code before the final rung.
- **Add an "unaided" flag**: rating moves only on solves with at most one hint. Show the **unaided solve rate** per
  pattern as the honest readiness metric; it counters the illusion of competence.

---

## (b) Top 8 app changes, ranked by impact ÷ effort

Effort: **S** = days, **M** = about a week or two, **L** = more.

| # | Change | Based on | Impact | Effort | How you'll know it worked |
|---|---|---|---|---|---|
| 1 | **Predict-first everywhere**: "what's next?" freezes in videos; X-Ray and DP Lab predict by default; trace *tables* instead of final-output-only | F2, F8 | High | S | Trace-table accuracy rises; first-try prediction accuracy on a *new* pattern rises |
| 2 | **Hint ladder v2**: a one-line self-explanation gate after each hint, Claude in tutor mode during matches, rating moves only on unaided solves | F9, F14 | High | S | Unaided solve rate on spaced rematches rises, and the gap between hinted and unaided performance shrinks |
| 3 | **Recursion X-Ray v2**: Unfold (substitution) view, return-phase predictions, model-diagnostic distractors, base-case drill, Trust mode | F4, F5 | High (the learner's #1 weakness) | M | A 10-item recursion check every 4 weeks, written to target the inventory's misconception types; the "diagnosed model" moves to *copies* |
| 4 | **DP Lab v2**: state-first, recurrence auto-checked against brute force, misconception probes from the 2025 inventory | F6 | High | M | Probe accuracy rises; fewer mismatches before the recurrence is right |
| 5 | **Example check with chaff solutions** in protocol step 1 | F10, F7 | High | M | Fewer wrong answers from a misread problem; more chaffs caught per problem |
| 6 | **Greedy Lab v2**: selection-rule tournament plus exchange-argument proof as a Parsons puzzle | F7, F13 | Medium–High | M | "Prove or break" accuracy on unseen greedy/DP look-alikes |
| 7 | **Comparison modes**: Twin problems, Two solutions, one problem, and a Pattern Flick *sort* variant | F12 | Medium–High | S–M | First-attempt pattern identification on unseen problems |
| 8 | **Code Assembly v2**: faded and adaptive Parsons for each pattern template | F11 | Medium | S–M | Time-to-solve drops, *and* the first unaided write of that pattern succeeds |

**Next tier (worth doing after the eight):**
- the Explain-it drill with code-generation grading (F3);
- confidence-rated Bug Hunt with spaced re-tests of high-confidence misses (F13);
- the four-bar Trace / Explain / Assemble / Write skill profile (F1).

**Measuring honestly.** Most effects above come from CS1/CS2 classrooms, so check them here. Keep a small fixed set of
held-out items (recursion, DP and greedy probes) and re-take it every ~4 weeks. Don't practise those items in between.

---

## (c) How the learner should study

1. **Read before you write.** For each new pattern, in order:
   - watch the episode, predicting before every reveal;
   - do 3–5 trace tables;
   - write a one-sentence "what does this compute";
   - solve a faded Parsons puzzle;
   - play a ranked problem.

   Don't skip trace tables because they feel easy: they are the cheapest proven gain.
2. **Recursion first, DP second.** Spend the next ~2 weeks on recursion over trees, linked lists and subsets. For every
   recursive function:
   - **Base case first.** List the degenerate inputs (0, empty, a single node) and what each must return.
   - **Write the trust sentence.** "Assume `f(smaller)` is right; then I combine by …".
   - **Unfold one small call by hand**, including the unwind (what happens *after* each return).

   Draw the call tree by hand for your first ~20 recursion problems.
3. **DP is recursion plus memory.** Write the brute-force recursion, draw its tree to spot repeated calls, memoize, and
   only then build a table. Write the **state in words** before coding. Check yourself against the misconception list:
   not every DP is 2-D, min/max, or filled top-left to bottom-right; counting problems are DP too.
4. **Greedy: try to break it first.** Test any greedy idea against brute force on tiny inputs (n ≤ 8). If it survives,
   write a 3-line exchange argument. If you can't write one, treat the problem as DP.
5. **Examples before code.** Write 2–4 input→output examples, including one edge case, and predict the outputs. Only
   then code.
6. **After every solve: compare and explain.** Put one alternative solution side by side and note what's the same and
   what's different. Write the one-line pattern note. For every hint you used, write what it told you.
7. **Use Claude as a tutor, not an answer key.** During a match, ask for hints and questions only; look at full
   solutions after you've stopped. Your real readiness number is **unaided** solves on spaced rematches.
8. **Expect it to feel harder.** Predicting, tracing by hand and unaided rematches feel slower than watching or reading
   solutions. That's the point: these are desirable difficulties (see LEARNING_SCIENCE.md).

---

## Caveats and evidence gaps

- Almost all of these studies involve CS1/CS2 students at one or a few universities, measured over the short term.
  Very few test transfer to interview-style problems.
- The read → trace → explain → write evidence is mostly **correlational**. The causal evidence (F2) comes from small
  studies.
- **DP and greedy teaching** have very few controlled studies. The misconception catalogues are solid; evidence about
  which interventions work is thin. OPTIMAL//'s DP and greedy labs are reasonable bets, not proven designs, so measure
  them (section b).
- **Deliberate practice** has no strong programming-specific evidence beyond the general findings in
  LEARNING_SCIENCE.md. The closest analogue is RecurTutor's many small, targeted, auto-graded sub-skill exercises.
- The **LLM** findings (2023–2025) are new and moving fast. The strongest one (Bastani et al.) is from maths.
- Could not verify, so left out: exact sample sizes for Lister et al. 2004 and Kahney 1983, the specific themes of
  Zehra et al. 2018 (only the replication's themes are cited), and the full text of Forišek 2015 (cited only for its
  abstract-level claim).

---

## References

All resolved by DOI against OpenAlex / CrossRef on 2026-11-17.

- Aleven, V., Roll, I., McLaren, B. M., & Koedinger, K. R. (2016). Help helps, but only so much: Research on help seeking with intelligent tutoring systems. *International Journal of Artificial Intelligence in Education, 26*, 205–223. https://doi.org/10.1007/s40593-015-0089-1
- Alfieri, L., Nokes-Malach, T. J., & Schunn, C. D. (2013). Learning through case comparisons: A meta-analytic review. *Educational Psychologist, 48*(2). https://doi.org/10.1080/00461520.2013.775712
- Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R. (2025). Generative AI without guardrails can harm learning: Evidence from high school mathematics. *PNAS, 122*, e2422633122. https://doi.org/10.1073/pnas.2422633122
- Bernstein, S., Denny, P., Leinonen, J., Kan, L., Hellas, A., Littlefield, M., et al. (2024). "Like a nesting doll": Analyzing recursion analogies generated by CS students using large language models. *ITiCSE '24*. https://doi.org/10.1145/3649217.3653533
- Bielaczyc, K., Pirolli, P. L., & Brown, A. L. (1995). Training in self-explanation and self-regulation strategies: Investigating the effects of knowledge acquisition activities on problem solving. *Cognition and Instruction, 13*(2), 221–252. https://doi.org/10.1207/s1532690xci1302_3
- Byrne, M. D., Catrambone, R., & Stasko, J. T. (1999). Evaluating animations as student aids in learning computer algorithms. *Computers & Education, 33*(4), 253–278. https://doi.org/10.1016/S0360-1315(99)00023-8
- Chi, M. T. H., Feltovich, P. J., & Glaser, R. (1981). Categorization and representation of physics problems by experts and novices. *Cognitive Science, 5*(2), 121–152. https://doi.org/10.1207/s15516709cog0502_2
- Corney, M., Fitzgerald, S., Hanks, B., Lister, R., McCauley, R., & Murphy, L. (2014). 'Explain in plain English' questions revisited: Data structures problems. *SIGCSE '14*. https://doi.org/10.1145/2538862.2538911
- Cunningham, K., Blanchard, S., Ericson, B., & Guzdial, M. (2017). Using tracing and sketching to solve programming problems: Replicating and extending an analysis of what students draw. *ICER '17*. https://doi.org/10.1145/3105726.3106190
- Denny, P., Luxton-Reilly, A., & Simon, B. (2008). Evaluating a new exam question: Parsons problems. *ICER '08*. https://doi.org/10.1145/1404520.1404532
- Denny, P., Smith, D. H., Fowler, M., Prather, J., Becker, B. A., & Leinonen, J. (2024). Explaining code with a purpose: An integrated approach for developing code comprehension and prompting skills. *ITiCSE '24*. https://doi.org/10.1145/3649217.3653587
- Endres, M., Weimer, W., & Kamil, A. (2021). An analysis of iterative and recursive problem performance. *SIGCSE '21*. https://doi.org/10.1145/3408877.3432391
- Enström, E., & Kann, V. (2017). Iteratively intervening with the "most difficult" topics of an algorithms and complexity course. *ACM Transactions on Computing Education*. https://doi.org/10.1145/3018109
- Ericson, B. J., Denny, P., Prather, J., Duran, R., Hellas, A., Leinonen, J., et al. (2022). Parsons problems and beyond: Systematic literature review and empirical study designs. *ITiCSE-WGR '22*. https://doi.org/10.1145/3571785.3574127
- Ericson, B. J., Foley, J. D., & Rick, J. (2018). Evaluating the efficiency and effectiveness of adaptive Parsons problems. *ICER '18*. https://doi.org/10.1145/3230977.3231000
- Esteban-Sánchez, N., Pizarro, C., & Velázquez-Iturbide, J. Á. (2014). Evaluation of a didactic method for the active learning of greedy algorithms. *IEEE Transactions on Education, 57*(2), 83–91. https://doi.org/10.1109/TE.2013.2275154
- Ferland, M., Nagaraj Rao, V., Arora, A., van der Poel, D., Luu, M., Huynh, R., Reiber, F., Ossman, S., Poulsen, S., & Shindler, M. (2025). Construction and preliminary validation of a dynamic programming concept inventory. *SIGCSE TS 2025*, 325–331. https://doi.org/10.1145/3641554.3701918
- Forišek, M. (2015). Towards a better way to teach dynamic programming. *Olympiads in Informatics, 9*, 45–55. https://doi.org/10.15388/ioi.2015.05
- Gentner, D., Loewenstein, J., & Thompson, L. (2003). Learning and transfer: A general role for analogical encoding. *Journal of Educational Psychology, 95*(2). https://doi.org/10.1037/0022-0663.95.2.393
- Gick, M. L., & Holyoak, K. J. (1983). Schema induction and analogical transfer. *Cognitive Psychology, 15*(1), 1–38. https://doi.org/10.1016/0010-0285(83)90002-6
- Ginat, D. (2003). The greedy trap and learning from mistakes. *SIGCSE '03*. https://doi.org/10.1145/611892.611920
- Ginat, D., & Shifroni, E. (1999). Teaching recursion in a procedural environment — how much should we emphasize the computing model? *SIGCSE '99* (SIGCSE Bulletin 31(1), 127–131). https://doi.org/10.1145/299649.299718
- Götschi, T., Sanders, I., & Galpin, V. (2003). Mental models of recursion. *SIGCSE '03*. https://doi.org/10.1145/611892.612004
- Grissom, S., McNally, M. F., & Naps, T. (2003). Algorithm visualization in CS education: Comparing levels of student engagement. *SoftVis '03*. https://doi.org/10.1145/774833.774846
- Große, C. S., & Renkl, A. (2007). Finding and fixing errors in worked examples: Can this foster learning outcomes? *Learning and Instruction, 17*(6). https://doi.org/10.1016/j.learninstruc.2007.09.008
- Guo, P. J. (2013). Online Python Tutor: Embeddable web-based program visualization for CS education. *SIGCSE '13*. https://doi.org/10.1145/2445196.2445368
- Haberman, B., & Averbuch, H. (2002). The case of base cases: Why are they so difficult to recognize? Student difficulties with recursion. *ITiCSE '02*. https://doi.org/10.1145/544414.544441
- Hamouda, S., Edwards, S. H., Elmongui, H. G., Ernst, J. V., & Shaffer, C. A. (2017). A basic recursion concept inventory. *Computer Science Education*. https://doi.org/10.1080/08993408.2017.1414728
- Hamouda, S., Edwards, S. H., Elmongui, H. G., Ernst, J. V., & Shaffer, C. A. (2018). RecurTutor: An interactive tutorial for learning recursion. *ACM Transactions on Computing Education*. https://doi.org/10.1145/3218328
- Harrington, B., & Cheng, N. (2018). Tracing vs. writing code: Beyond the learning hierarchy. *SIGCSE '18*. https://doi.org/10.1145/3159450.3159530
- Haynes-Magyar, C. C., & Ericson, B. J. (2021). Problem-solving efficiency and cognitive load for adaptive Parsons problems vs. writing the equivalent code. *CHI '21*. https://doi.org/10.1145/3411764.3445292
- Hou, X., Ericson, B. J., & Wang, X. (2022). Using adaptive Parsons problems to scaffold write-code problems. *ICER '22*. https://doi.org/10.1145/3501385.3543977
- Kahney, H. (1983). What do novice programmers know about recursion? *CHI '83*. https://doi.org/10.1145/800045.801618
- Kazemitabaar, M., Chow, J., et al. (2023). Studying the effect of AI code generators on supporting novice learners in introductory programming. *CHI '23*. https://doi.org/10.1145/3544548.3580919
- Kessler, C. M., & Anderson, J. R. (1986). Learning flow of control: Recursive and iterative procedures. *Human–Computer Interaction, 2*(2), 135–166. https://doi.org/10.1207/s15327051hci0202_2
- Lewis, C. M. (2014). Exploring variation in students' correct traces of linear recursion. *ICER '14*. https://doi.org/10.1145/2632320.2632355
- Lister, R., Adams, E. S., Fitzgerald, S., Fone, W., Hamer, J., Lindholm, M., et al. (2004). A multi-national study of reading and tracing skills in novice programmers. *ITiCSE-WGR '04* (SIGCSE Bulletin 36(4), 119–150). https://doi.org/10.1145/1044550.1041673
- Lister, R., Fidge, C., & Teague, D. (2009). Further evidence of a relationship between explaining, tracing and writing skills in introductory programming. *ITiCSE '09*. https://doi.org/10.1145/1562877.1562930
- Loksa, D., & Ko, A. J. (2016). The role of self-regulation in programming problem solving process and success. *ICER '16*. https://doi.org/10.1145/2960310.2960334
- Loksa, D., Margulieux, L., Becker, B. A., Craig, M., Denny, P., Pettit, R., et al. (2022). Metacognition and self-regulation in programming education: Theories and exemplars of use. *ACM Transactions on Computing Education*. https://doi.org/10.1145/3487050
- Lopez, M., Whalley, J., Robbins, P., & Lister, R. (2008). Relationships between reading, tracing and writing skills in introductory programming. *ICER '08*. https://doi.org/10.1145/1404520.1404531
- Margulieux, L. E., & Catrambone, R. (2019; online 2018). Finding the best types of guidance for constructing self-explanations of subgoals in programming. *Journal of the Learning Sciences*. https://doi.org/10.1080/10508406.2018.1491852
- Marwan, S., Williams, J. J., & Price, T. (2019). An evaluation of the impact of automated programming hints on performance and learning. *ICER '19*. https://doi.org/10.1145/3291279.3339420
- McCauley, R., Grissom, S., Fitzgerald, S., & Murphy, L. (2015). Teaching and learning recursive programming: A review of the research literature. *Computer Science Education*. https://doi.org/10.1080/08993408.2015.1033205
- McCauley, R., Hanks, B., Fitzgerald, S., & Murphy, L. (2015). Recursion vs. iteration: An empirical study of comprehension revisited. *SIGCSE '15*. https://doi.org/10.1145/2676723.2677227
- Metcalfe, J. (2017). Learning from errors. *Annual Review of Psychology, 68*. https://doi.org/10.1146/annurev-psych-010416-044022
- Müldner, K., Jennings, J., & Chiarelli, V. (2022). A review of worked examples in programming activities. *ACM Transactions on Computing Education*. https://doi.org/10.1145/3560266
- Muller, O. (2005). Pattern oriented instruction and the enhancement of analogical reasoning. *ICER '05*. https://doi.org/10.1145/1089786.1089792
- Muller, O., Ginat, D., & Haberman, B. (2007). Pattern-oriented instruction and its influence on problem decomposition and solution construction. *ITiCSE '07*. https://doi.org/10.1145/1268784.1268830
- Murphy, L., Fitzgerald, S., Lister, R., & McCauley, R. (2012). Ability to 'explain in plain English' linked to proficiency in computer-based programming. *ICER '12*. https://doi.org/10.1145/2361276.2361299
- Myller, N., Bednarik, R., Sutinen, E., & Ben-Ari, M. (2009). Extending the engagement taxonomy: Software visualization and collaborative learning. *ACM Transactions on Computing Education*. https://doi.org/10.1145/1513593.1513600
- Naps, T. L., Rößling, G., Almstrum, V., Dann, W., Fleischer, R., Hundhausen, C., et al. (2002). Exploring the role of visualization and engagement in computer science education. *ITiCSE-WGR '02* (SIGCSE Bulletin, 2003). https://doi.org/10.1145/960568.782998
- Nelson, G. L., Xie, B., & Ko, A. J. (2017). Comprehension first: Evaluating a novel pedagogy and tutoring system for program tracing in CS1. *ICER '17*. https://doi.org/10.1145/3105726.3106178
- Patitsas, E., Craig, M., & Easterbrook, S. (2013). Comparing and contrasting different algorithms leads to increased student learning. *ICER '13*. https://doi.org/10.1145/2493394.2493409 (the author's own summary of the prior-knowledge result: https://patitsas.blogspot.ca/2013/08/comparing-and-contrasting-algorithms-is.html)
- Pechorina, Y., Anderson, K., & Denny, P. (2023). Metacodenition: Scaffolding the problem-solving process for novice programmers. *ACE '23*. https://doi.org/10.1145/3576123.3576130
- Pirolli, P. L., & Anderson, J. R. (1985). The role of learning from examples in the acquisition of recursive programming skills. *Canadian Journal of Psychology*. https://doi.org/10.1037/h0080061
- Pirolli, P., & Recker, M. (1994). Learning strategies and transfer in the domain of programming. *Cognition and Instruction*. https://doi.org/10.1207/s1532690xci1203_2
- Prather, J., Becker, B. A., Craig, M., Denny, P., Loksa, D., & Margulieux, L. (2020). What do we think we think we are doing? Metacognition and self-regulation in programming. *ICER '20*. https://doi.org/10.1145/3372782.3406263
- Prather, J., Pettit, R., McMurry, K. H., Peters, A., Homer, J., & Cohen, M. (2018). Metacognitive difficulties faced by novice programmers in automated assessment tools. *ICER '18*. https://doi.org/10.1145/3230977.3230981
- Prather, J., Reeves, B. N., Leinonen, J., MacNeil, S., Randrianasolo, A. S., Becker, B. A., et al. (2024). The widening gap: The benefits and harms of generative AI for novice programmers. *ICER '24*. https://doi.org/10.1145/3632620.3671116
- Rittle-Johnson, B., & Star, J. R. (2007). Does comparing solution methods facilitate conceptual and procedural knowledge? An experimental study on learning to solve equations. *Journal of Educational Psychology, 99*(3). https://doi.org/10.1037/0022-0663.99.3.561
- Sanders, I., Galpin, V., & Götschi, T. (2006). Mental models of recursion revisited. *ITiCSE '06*. https://doi.org/10.1145/1140124.1140162
- Scherer, R., Siddiq, F., & Sánchez Viveros, B. (2020). A meta-analysis of teaching and learning computer programming: Effective instructional approaches and conditions. *Computers in Human Behavior, 109*, 106349. https://doi.org/10.1016/j.chb.2020.106349
- Scholtz, T. L., & Sanders, I. (2010). Mental models of recursion: Investigating students' understanding of recursion. *ITiCSE '10*. https://doi.org/10.1145/1822090.1822120
- Sentance, S., Waite, J., & Kallia, M. (2019). Teaching computer programming with PRIMM: A sociocultural perspective. *Computer Science Education, 29*(2–3). https://doi.org/10.1080/08993408.2019.1608781
- Shindler, M., Pinpin, N., Markovic, M., Reiber, F., Kim, J. H., Carlos, G. P. N., et al. (2022). Student misconceptions of dynamic programming: A replication study. *Computer Science Education, 32*(3). https://doi.org/10.1080/08993408.2022.2079865
- Simon, & Snowdon, S. (2011). Explaining program code: Giving students the answer helps — but only just. *ICER '11*. https://doi.org/10.1145/2016911.2016931
- Smith, D. H., & Zilles, C. (2024). Code generation based grading: Evaluating an auto-grading mechanism for "explain-in-plain-English" questions. *ITiCSE '24*. https://doi.org/10.1145/3649217.3653582
- Sorva, J., Karavirta, V., & Malmi, L. (2013). A review of generic program visualization systems for introductory programming education. *ACM Transactions on Computing Education*. https://doi.org/10.1145/2490822
- Tunnell Wilson, P., Fisler, K., & Krishnamurthi, S. (2018). Evaluating the tracing of recursion in the substitution notional machine. *SIGCSE '18*, 1023–1028. https://doi.org/10.1145/3159450.3159479
- Urquiza-Fuentes, J., & Velázquez-Iturbide, J. Á. (2009). A survey of successful evaluations of program visualization and algorithm animation systems. *ACM Transactions on Computing Education*. https://doi.org/10.1145/1538234.1538236
- Velázquez-Iturbide, J. Á. (2013). An experimental method for the active learning of greedy algorithms. *ACM Transactions on Computing Education*. https://doi.org/10.1145/2534972
- Velázquez-Iturbide, J. Á. (2019). Students' misconceptions of optimization algorithms. *ITiCSE '19*. https://doi.org/10.1145/3304221.3319749
- Velázquez-Iturbide, J. Á., Debdi, O., Esteban-Sánchez, N., & Pizarro, C. (2013). GreedEx: A visualization tool for experimentation and discovery learning of greedy algorithms. *IEEE Transactions on Learning Technologies*. https://doi.org/10.1109/TLT.2013.8
- Venables, A., Tan, G., & Lister, R. (2009). A closer look at tracing, explaining and code writing skills in the novice programmer. *ICER '09*. https://doi.org/10.1145/1584322.1584336
- Weinman, N., Fox, A., & Hearst, M. A. (2021). Improving instruction of programming patterns with faded Parsons problems. *CHI '21*. https://doi.org/10.1145/3411764.3445228
- Weiser, M., & Shertz, J. (1983). Programming problem representation in novice and expert programmers. *International Journal of Man-Machine Studies, 19*(4). https://doi.org/10.1016/S0020-7373(83)80061-3
- Wrenn, J., & Krishnamurthi, S. (2019). Executable examples for programming problem comprehension. *ICER '19*. https://doi.org/10.1145/3291279.3339416
- Wu, C.-C., Dale, N. B., & Bethel, L. J. (1998). Conceptual models and cognitive learning styles in teaching recursion. *SIGCSE '98*. https://doi.org/10.1145/273133.274315
- Xie, B., Loksa, D., Nelson, G. L., Davidson, M. J., Dong, D., Kwik, H., et al. (2019). A theory of instruction for introductory programming skills. *Computer Science Education, 29*(2–3). https://doi.org/10.1080/08993408.2019.1565235
- Xie, B., Nelson, G. L., & Ko, A. J. (2018). An explicit strategy to scaffold novice program tracing. *SIGCSE '18*. https://doi.org/10.1145/3159450.3159527
- Zehra, S., Ramanathan, A., Zhang, L. Y., & Zingaro, D. (2018). Student misconceptions of dynamic programming. *SIGCSE '18*. https://doi.org/10.1145/3159450.3159528
