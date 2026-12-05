#!/usr/bin/env python3
"""Check the hint-3 near-solutions of the topological-sort problems added with S02 · E13 (site/data/problems.js).

    .venv\\Scripts\\python.exe -I tools\\check_hints_ep13.py            # check
    .venv\\Scripts\\python.exe -I tools\\check_hints_ep13.py --print    # print each transcription, flattened

For each problem (207, 210, 2115, 1462, 802, 2050):
  1. the hint-3 text is read from site/data/problems.js (via node) and compared with a Python transcription of it
     (the transcription's lines, flattened with "; " -- " " after a line ending in ":" -- must reproduce the hint exactly);
  2. the transcription runs on the LeetCode examples (expected outputs from the problem pages; the independent
     oracle must agree with them too) and on >= 1,000 random small inputs against an oracle that never runs Kahn's
     algorithm: every permutation of the courses (n <= 6) and a Warshall transitive closure ("some course reaches
     itself") for 207 / 210, a closure for 1462 (u reaches v) and 802 (safe = no cycle reachable), a fixpoint
     re-scan of every recipe for 2115, and an event-by-event schedule simulation for 2050.
     210 accepts any valid order, so its output is checked for validity (a permutation that respects every pair),
     and for [] exactly when no order exists.
Exit code 1 on any failure; prints ALL OK otherwise.
"""
import heapq
import itertools
import json
import random
import subprocess
import sys
from collections import defaultdict, deque
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ROOT = Path(__file__).resolve().parents[1]
FAILS = []
PRINT = "--print" in sys.argv


def check(cond, what):
    if not cond:
        FAILS.append(what)
        print("  FAIL:", what)
    return cond


def flatten(body):
    """the transcription's statements, joined the way the hints write them: ';' between, ' ' after a ':' header"""
    lines = [l.strip() for l in body.strip("\n").split("\n") if l.strip()]
    out = lines[0]
    for prev, cur in zip(lines, lines[1:]):
        out += (" " if prev.endswith(":") else "; ") + cur
    return out


NODE = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify(OPT_DATA.problems))"
BANK = {p["id"]: p for p in json.loads(subprocess.check_output(["node", "-e", NODE, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))}
IDS = (207, 210, 2115, 1462, 802, 2050)
H3 = {pid: BANK[pid]["hints"][2] for pid in IDS if pid in BANK}
if not PRINT:
    check(len(H3) == len(IDS), "all 6 topological-sort problems are in the bank")
    for pid in H3:
        p = BANK[pid]
        check(p["topic"] == "trees" and p.get("episode") == "ep13" and len(p["hints"]) == 3 and p["pattern"].startswith("Topological") and p["slug"] and p["hook"] and p["insight"],
              f"#{pid}: trees / ep13 / 3 hints / a Topological… pattern / slug, hook, insight")


def tied(pid, text):
    """the hint must be exactly this text (the flattened transcription)"""
    if PRINT:
        print(f"{pid}: {text}")
        return
    check(H3.get(pid) == text, f"#{pid} hint 3 == its transcription\n      hint: {H3.get(pid)!r}\n      tran: {text!r}")


def body_fn(name, args, body, extra=None):
    """a function from a transcribed body"""
    ns = {"deque": deque, "defaultdict": defaultdict}
    ns.update(extra or {})
    exec(f"def {name}({args}):\n" + "\n".join("    " + l for l in body.strip("\n").split("\n")), ns)
    return ns[name]


EX = 0


def example(cond, what):
    global EX
    EX += 1
    check(cond, what)


# ================================================================================================================
# the oracles (none of them runs Kahn's algorithm)
# ================================================================================================================
def valid_order(n, pairs, order):
    """pairs in 207's form [course, pre]"""
    if sorted(order) != list(range(n)):
        return False
    pos = {c: i for i, c in enumerate(order)}
    return all(pos[pre] < pos[course] for course, pre in pairs)


def perm_possible(n, pairs):
    return any(valid_order(n, pairs, p) for p in itertools.permutations(range(n)))


def closure(n, arrows):
    """Warshall: reach[u][v] = a path of >= 1 arrows from u to v"""
    reach = [[False] * n for _ in range(n)]
    for u, v in arrows:
        reach[u][v] = True
    for k in range(n):
        for i in range(n):
            if reach[i][k]:
                for j in range(n):
                    if reach[k][j]:
                        reach[i][j] = True
    return reach


def possible(n, pairs):
    """207 oracle: permutations for n <= 6, else 'no course reaches itself'"""
    if n <= 6:
        return perm_possible(n, pairs)
    reach = closure(n, [(pre, course) for course, pre in pairs])
    return not any(reach[i][i] for i in range(n))


def oracle802(graph):
    n = len(graph)
    reach = closure(n, [(u, v) for u in range(n) for v in graph[u]])
    cyc = {i for i in range(n) if reach[i][i]}
    return [u for u in range(n) if u not in cyc and not any(reach[u][w] for w in cyc)]


def oracle1462(n, pairs, queries):
    """1462's pairs are [a, b] = a before b"""
    reach = closure(n, [(a, b) for a, b in pairs])
    return [reach[u][v] for u, v in queries]


def oracle2115(recipes, ingredients, supplies):
    """re-scan every recipe until nothing new can be made"""
    have, made, changed = set(supplies), set(), True
    while changed:
        changed = False
        for r, ing in zip(recipes, ingredients):
            if r not in made and all(x in have for x in ing):
                made.add(r)
                have.add(r)
                changed = True
    return made


def oracle2050(n, relations, time):
    """simulate the schedule event by event: at each moment start every course whose prerequisites have all ended"""
    preds = [set() for _ in range(n + 1)]
    for a, b in relations:
        preds[b].add(a)
    ended, started, running, now = {}, set(), [], 0
    while len(ended) < n:
        for c in range(1, n + 1):
            if c not in started and all(p in ended and ended[p] <= now for p in preds[c]):
                started.add(c)
                heapq.heappush(running, (now + time[c - 1], c))
        if not running:
            return None  # a cycle (never generated: LC guarantees none)
        now, c = heapq.heappop(running)
        ended[c] = now
        while running and running[0][0] == now:
            _, c2 = heapq.heappop(running)
            ended[c2] = now
    return max(ended.values())


# ================================================================================================================
# 207 Course Schedule
# ================================================================================================================
B207 = """
graph, indeg = [[] for _ in range(numCourses)], [0] * numCourses
for a, b in prerequisites:
    graph[b].append(a)
    indeg[a] += 1
q = deque(c for c in range(numCourses) if indeg[c] == 0)
taken = 0
while q:
    c = q.popleft()
    taken += 1
    for nxt in graph[c]:
        indeg[nxt] -= 1
        if indeg[nxt] == 0:
            q.append(nxt)
return taken == numCourses
"""
tied(207, flatten(B207) + ".")
can_finish = body_fn("can_finish", "numCourses, prerequisites", B207)

# ================================================================================================================
# 210 Course Schedule II
# ================================================================================================================
B210 = """
graph, indeg = [[] for _ in range(numCourses)], [0] * numCourses
for a, b in prerequisites:
    graph[b].append(a)
    indeg[a] += 1
q = deque(c for c in range(numCourses) if indeg[c] == 0)
order = []
while q:
    c = q.popleft()
    order.append(c)
    for nxt in graph[c]:
        indeg[nxt] -= 1
        if indeg[nxt] == 0:
            q.append(nxt)
return order if len(order) == numCourses else []
"""
tied(210, flatten(B210) + ".")
find_order = body_fn("find_order", "numCourses, prerequisites", B210)

# ================================================================================================================
# 2115 Find All Possible Recipes from Given Supplies
# ================================================================================================================
B2115 = """
need = {r: len(ing) for r, ing in zip(recipes, ingredients)}
users = defaultdict(list)
for r, ing in zip(recipes, ingredients):
    for x in ing:
        users[x].append(r)
q, made = deque(supplies), []
while q:
    x = q.popleft()
    for r in users[x]:
        need[r] -= 1
        if need[r] == 0:
            made.append(r)
            q.append(r)
return made
"""
tied(2115, flatten(B2115) + ".")
find_recipes = body_fn("find_recipes", "recipes, ingredients, supplies", B2115)

# ================================================================================================================
# 1462 Course Schedule IV
# ================================================================================================================
B1462 = """
graph, indeg = [[] for _ in range(numCourses)], [0] * numCourses
for a, b in prerequisites:
    graph[a].append(b)
    indeg[b] += 1
pre = [set() for _ in range(numCourses)]
q = deque(c for c in range(numCourses) if indeg[c] == 0)
while q:
    c = q.popleft()
    for nxt in graph[c]:
        pre[nxt] |= pre[c] | {c}
        indeg[nxt] -= 1
        if indeg[nxt] == 0:
            q.append(nxt)
return [u in pre[v] for u, v in queries]
"""
tied(1462, flatten(B1462) + ".")
check_prereq = body_fn("check_prereq", "numCourses, prerequisites, queries", B1462)

# ================================================================================================================
# 802 Find Eventual Safe States
# ================================================================================================================
B802 = """
n = len(graph)
rev, out = [[] for _ in range(n)], [len(g) for g in graph]
for u in range(n):
    for v in graph[u]:
        rev[v].append(u)
q = deque(u for u in range(n) if out[u] == 0)
safe = [False] * n
while q:
    v = q.popleft()
    safe[v] = True
    for u in rev[v]:
        out[u] -= 1
        if out[u] == 0:
            q.append(u)
return [u for u in range(n) if safe[u]]
"""
tied(802, flatten(B802) + ".")
safe_nodes = body_fn("safe_nodes", "graph", B802)

# ================================================================================================================
# 2050 Parallel Courses III
# ================================================================================================================
B2050 = """
graph, indeg = [[] for _ in range(n)], [0] * n
for a, b in relations:
    graph[a - 1].append(b - 1)
    indeg[b - 1] += 1
finish = time[:]
q = deque(c for c in range(n) if indeg[c] == 0)
while q:
    c = q.popleft()
    for nxt in graph[c]:
        finish[nxt] = max(finish[nxt], finish[c] + time[nxt])
        indeg[nxt] -= 1
        if indeg[nxt] == 0:
            q.append(nxt)
return max(finish)
"""
tied(2050, flatten(B2050) + ".")
minimum_time = body_fn("minimum_time", "n, relations, time", B2050)

if PRINT:
    sys.exit(0)

# ================================================================================================================
# LeetCode examples (expected outputs from the problem pages; the oracle must agree too)
# ================================================================================================================
for n_, pr_, want in [(2, [[1, 0]], True), (2, [[1, 0], [0, 1]], False)]:
    example(can_finish(n_, pr_) == want == possible(n_, pr_), f"207 example {n_} {pr_} -> {want}")
o_ = find_order(2, [[1, 0]])
example(o_ == [0, 1] and valid_order(2, [[1, 0]], o_), f"210 example 1 -> [0, 1] ({o_})")
o_ = find_order(4, [[1, 0], [2, 0], [3, 1], [3, 2]])
example(o_ in ([0, 1, 2, 3], [0, 2, 1, 3]) and valid_order(4, [[1, 0], [2, 0], [3, 1], [3, 2]], o_), f"210 example 2 -> [0, 2, 1, 3] or [0, 1, 2, 3] ({o_})")
example(find_order(1, []) == [0], "210 example 3 -> [0]")
example(find_order(2, [[1, 0], [0, 1]]) == [] and not perm_possible(2, [[1, 0], [0, 1]]), "210 with a cycle -> []")
R2115 = [
    (["bread"], [["yeast", "flour"]], ["yeast", "flour", "corn"], ["bread"]),
    (["bread", "sandwich"], [["yeast", "flour"], ["bread", "meat"]], ["yeast", "flour", "meat"], ["bread", "sandwich"]),
    (["bread", "sandwich", "burger"], [["yeast", "flour"], ["bread", "meat"], ["sandwich", "meat", "bread"]], ["yeast", "flour", "meat"], ["bread", "sandwich", "burger"]),
]
for rec, ing, sup, want in R2115:
    got = find_recipes(rec, ing, sup)
    example(sorted(got) == sorted(want) and set(got) == oracle2115(rec, ing, sup), f"2115 example -> {want} ({got})")
for n_, pr_, qs, want in [(2, [[1, 0]], [[0, 1], [1, 0]], [False, True]), (2, [], [[1, 0], [0, 1]], [False, False]), (3, [[1, 2], [1, 0], [2, 0]], [[1, 0], [1, 2]], [True, True])]:
    example(check_prereq(n_, pr_, qs) == want == oracle1462(n_, pr_, qs), f"1462 example {pr_} {qs} -> {want}")
for g_, want in [([[1, 2], [2, 3], [5], [0], [5], [], []], [2, 4, 5, 6]), ([[1, 2, 3, 4], [1, 2], [3, 4], [0, 4], []], [4])]:
    example(safe_nodes(g_) == want == oracle802(g_), f"802 example {g_} -> {want}")
for n_, rel_, t_, want in [(3, [[1, 3], [2, 3]], [3, 2, 5], 8), (5, [[1, 5], [2, 5], [3, 5], [3, 4], [4, 5]], [1, 2, 3, 4, 5], 12)]:
    example(minimum_time(n_, rel_, t_) == want == oracle2050(n_, rel_, t_), f"2050 example -> {want}")

# ================================================================================================================
# random tests
# ================================================================================================================
rng = random.Random(13)
counts = {}


def rand_pairs(n, p):
    """207 / 210 form [course, pre], any arrows (cycles welcome), no self-loops, no repeats"""
    return [[a, b] for a in range(n) for b in range(n) if a != b and rng.random() < p]


def rand_dag(n, p):
    """[a, b] = a before b along a hidden random order (no cycle)"""
    perm = list(range(n))
    rng.shuffle(perm)
    pairs = [[perm[i], perm[j]] for i in range(n) for j in range(i + 1, n) if rng.random() < p]
    rng.shuffle(pairs)
    return pairs


n = 0
for _ in range(3000):
    k = rng.randint(1, 9)
    pr_ = rand_pairs(k, rng.choice((0.08, 0.15, 0.3))) if rng.random() < 0.6 else [[b, a] for a, b in rand_dag(k, 0.4)]
    n += 1
    check(can_finish(k, pr_) == possible(k, pr_), f"207 random {k} {pr_}")
counts[207] = f"{n} plans (permutations for n <= 6, closure above)"

n = n_empty = 0
for _ in range(3000):
    k = rng.randint(1, 9)
    pr_ = rand_pairs(k, rng.choice((0.08, 0.15, 0.3))) if rng.random() < 0.6 else [[b, a] for a, b in rand_dag(k, 0.4)]
    o_ = find_order(k, pr_)
    n += 1
    if possible(k, pr_):
        check(valid_order(k, pr_, o_), f"210 random {k} {pr_}: {o_} must be a valid order")
    else:
        n_empty += 1
        check(o_ == [], f"210 random {k} {pr_}: no order exists, so [] (got {o_})")
check(n_empty >= 300 and n - n_empty >= 300, f"210: both cases well covered ({n - n_empty} with an order, {n_empty} without)")
counts[210] = f"{n} plans ({n - n_empty} checked for validity, {n_empty} for [])"

n = 0
WORDS = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]
for _ in range(2500):
    pool = WORDS[:]
    rng.shuffle(pool)
    nr = rng.randint(1, 5)
    rec = pool[:nr]
    others = pool[nr:]
    sup = [x for x in others if rng.random() < 0.6]
    ing = []
    for r in rec:
        cand = [x for x in rec if x != r] + others  # recipes may need recipes (cycles too) or missing items
        ing.append(rng.sample(cand, rng.randint(1, min(4, len(cand)))))
    got = find_recipes(rec, ing, sup)
    n += 1
    check(len(got) == len(set(got)) and set(got) == oracle2115(rec, ing, sup), f"2115 random {rec} {ing} {sup}: {got}")
counts[2115] = f"{n} recipe books (fixpoint re-scan)"

n = 0
for _ in range(2500):
    k = rng.randint(2, 9)
    pr_ = rand_dag(k, rng.choice((0.2, 0.4, 0.6)))
    qs = [[u, v] for u in range(k) for v in range(k) if u != v and rng.random() < 0.5] or [[0, 1]]
    n += 1
    check(check_prereq(k, pr_, qs) == oracle1462(k, pr_, qs), f"1462 random {k} {pr_} {qs}")
counts[1462] = f"{n} plans (closure)"

n = 0
for _ in range(3000):
    k = rng.randint(1, 9)
    g_ = [sorted({rng.randrange(k) for _ in range(rng.randint(0, 3))}) for _ in range(k)]  # self-loops allowed (LC 802)
    n += 1
    check(safe_nodes(g_) == oracle802(g_), f"802 random {g_}")
counts[802] = f"{n} graphs, self-loops included (closure: no cycle reachable)"

n = 0
for _ in range(2500):
    k = rng.randint(1, 8)
    rel = [[a + 1, b + 1] for a, b in rand_dag(k, rng.choice((0.2, 0.4, 0.6)))]
    t_ = [rng.randint(1, 9) for _ in range(k)]
    n += 1
    check(minimum_time(k, rel, t_) == oracle2050(k, rel, t_), f"2050 random {k} {rel} {t_}")
counts[2050] = f"{n} plans (event-by-event schedule)"

print(f"{EX} LeetCode examples; random tests: {counts}")
if FAILS:
    print(f"{len(FAILS)} FAILED")
    sys.exit(1)
print("ALL OK")
