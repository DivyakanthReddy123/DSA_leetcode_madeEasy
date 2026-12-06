#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E14 (WHO'S CONNECTED?) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep14\\compute_numbers.py

Recomputes every graph, trace, count and checkpoint answer with assertions, runs every code listing the video shows
in a fresh CPython process (each must be valid Python that solves its problem), checks each listing against
independent oracles that never use union-find (remove edges from the back and search what's left -- the statement,
word for word; peel leaves until only the cycle is left; every spanning tree of a small point set; Prim's
algorithm; a breadth-first search over whole cable layouts ...), checks every checkpoint option (exactly one is
right), the narration's numbers, the flashcards, the pattern card, the match cards against site/data/problems.js and
studio/src/lib/problems.ts, and every T.word phrase in scenes.tsx, then writes numbers.json next to this file
(scenes.tsx imports it for its graphs, traces and code). Exit code 1 if anything disagrees.

Conventions: LC 684 nodes are 1..n and every edge is written [a, b] with a < b; "parent" arrays are indexed by node
(index 0 unused); union(a, b) in the episode's listings hangs b's root under a's root (union by size: the bigger
root stays on top, a's root on a tie).
"""
import itertools
import json
import math
import random
import re
import subprocess
import sys
from collections import defaultdict, deque
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
FAILS = []


def check(cond, what):
    if not cond:
        FAILS.append(what)
        print("  FAIL:", what)
    return cond


def run_listing(code, tail, timeout=300):
    """run a code listing + a test tail in a fresh CPython process; return (stdout, returncode)"""
    p = subprocess.run([sys.executable, "-I", "-c", code + "\n" + tail], capture_output=True, text=True, timeout=timeout)
    if p.returncode != 0:
        print(p.stderr[-1500:])
    return p.stdout.strip(), p.returncode


def load(code, name, extra=None):
    ns = dict(extra or {})
    exec(code, ns)
    return ns[name]


def line_of(code, needle, nth=0):
    """1-based line number of the nth line containing needle"""
    hits = [i + 1 for i, l in enumerate(code.split("\n")) if needle in l]
    return hits[nth] if len(hits) > nth else -1


out = {}
RATE = 10**7  # simple Python steps per second (the site's Constraint Flick model)
script = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
cps = script["checkpoints"]


# --------------------------------------------------------------------------------------------------
# graph helpers + independent oracles (none of them uses union-find)
# --------------------------------------------------------------------------------------------------
def reach(nodes, pairs, start):
    """the set of nodes a search from `start` reaches over the undirected pairs"""
    adj = defaultdict(list)
    for a, b in pairs:
        adj[a].append(b)
        adj[b].append(a)
    seen, q = {start}, deque([start])
    while q:
        u = q.popleft()
        for v in adj[u]:
            if v not in seen:
                seen.add(v)
                q.append(v)
    return seen


def is_tree(n, pairs):
    """n - 1 pairs that connect nodes 1..n"""
    return len(pairs) == n - 1 and reach(range(1, n + 1), pairs, 1) == set(range(1, n + 1))


def oracle_remove(edges):
    """the statement, word for word: try removing edges from the back; the first removal that leaves a tree wins"""
    n = len(edges)
    for skip in range(n - 1, -1, -1):
        if is_tree(n, [e for i, e in enumerate(edges) if i != skip]):
            return edges[skip]
    return None


def cycle_nodes(edges):
    """peel degree-1 nodes until only the cycle is left"""
    n = len(edges)
    adj = defaultdict(set)
    for a, b in edges:
        adj[a].add(b)
        adj[b].add(a)
    deg = {v: len(adj[v]) for v in range(1, n + 1)}
    alive = set(range(1, n + 1))
    q = deque(v for v in alive if deg[v] == 1)
    while q:
        v = q.popleft()
        if v not in alive:
            continue
        alive.discard(v)
        for u in adj[v]:
            if u in alive:
                deg[u] -= 1
                if deg[u] == 1:
                    q.append(u)
    return alive


def oracle_peel(edges):
    cyc = cycle_nodes(edges)
    on = [e for e in edges if e[0] in cyc and e[1] in cyc]
    return on[-1] if on else None


def valid_684(edges):
    n = len(edges)
    return (
        3 <= n <= 1000
        and all(1 <= a < b <= n for a, b in edges)
        and len({tuple(e) for e in edges}) == n
        and reach(range(1, n + 1), edges, 1) == set(range(1, n + 1))
    )


def rand_684(rng, n):
    """a random labelled tree on 1..n + one extra edge, every edge [small, big], in a random order"""
    perm = list(range(1, n + 1))
    rng.shuffle(perm)
    es = set()
    for i in range(1, n):
        a, b = perm[i], perm[rng.randrange(i)]
        es.add((min(a, b), max(a, b)))
    while True:
        a, b = rng.sample(range(1, n + 1), 2)
        if (min(a, b), max(a, b)) not in es:
            es.add((min(a, b), max(a, b)))
            break
    es = sorted(es)
    rng.shuffle(es)
    return [list(e) for e in es]


def manhattan(p, q):
    return abs(p[0] - q[0]) + abs(p[1] - q[1])


def mst_trees(points):
    """the cheapest of all spanning trees (every set of n - 1 pairs that connects), n <= 7"""
    n = len(points)
    if n == 1:
        return 0
    pairs = list(itertools.combinations(range(n), 2))
    best = None
    for tree in itertools.combinations(pairs, n - 1):
        if reach(range(n), tree, 0) == set(range(n)):
            c = sum(manhattan(points[a], points[b]) for a, b in tree)
            best = c if best is None else min(best, c)
    return best


def mst_prim(points):
    n = len(points)
    best = [math.inf] * n
    best[0] = 0
    done = [False] * n
    total = 0
    for _ in range(n):
        u = min((i for i in range(n) if not done[i]), key=lambda i: best[i])
        done[u] = True
        total += best[u]
        for v in range(n):
            if not done[v]:
                best[v] = min(best[v], manhattan(points[u], points[v]))
    return total


# --------------------------------------------------------------------------------------------------
# the code listings (exactly what the video shows)
# --------------------------------------------------------------------------------------------------
BRUTE = """def find_redundant_brute(edges):
    n = len(edges)
    for skip in range(n - 1, -1, -1):   # the last edge first
        adj = [[] for _ in range(n + 1)]
        for i, (a, b) in enumerate(edges):
            if i != skip:               # leave this one out
                adj[a].append(b)
                adj[b].append(a)
        seen, stack = {1}, [1]
        while stack:                    # search what's left
            u = stack.pop()
            for v in adj[u]:
                if v not in seen:
                    seen.add(v)
                    stack.append(v)
        if len(seen) == n:              # every node reached
            return edges[skip]"""

UF_MIN = """def find_redundant_connection(edges):
    parent = list(range(len(edges) + 1))   # nodes 1..n

    def find(x):
        while parent[x] != x:   # not a root yet:
            x = parent[x]       # walk up
        return x                # the root: the group

    for a, b in edges:
        ra, rb = find(a), find(b)
        if ra == rb:            # same root: same group
            return [a, b]       # the redundant edge
        parent[rb] = ra         # link root under root"""

DSU = """class DSU:
    def __init__(self, n):
        self.parent, self.size = list(range(n)), [1] * n

    def find(self, x):
        while self.parent[x] != x:      # halve the path
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def union(self, a, b):
        a, b = self.find(a), self.find(b)
        if a == b: return False         # already joined
        if self.size[a] < self.size[b]:
            a, b = b, a                 # a: bigger root
        self.parent[b] = a
        self.size[a] += self.size[b]
        return True"""

USE684 = """def find_redundant_connection(edges):
    dsu = DSU(len(edges) + 1)       # nodes 1..n
    for a, b in edges:
        if not dsu.union(a, b):     # same root
            return [a, b]"""

KRUSKAL = """def min_cost_connect_points(points):
    n = len(points)
    edges = sorted((abs(xa - xb) + abs(ya - yb), a, b)
                   for a, (xa, ya) in enumerate(points)
                   for b, (xb, yb) in enumerate(points[:a]))
    dsu, total = DSU(n), 0
    for cost, a, b in edges:        # cheapest first
        if dsu.union(a, b):         # joins two groups
            total += cost
    return total"""

DRAFT = """def find_redundant_connection(edges):
    parent = list(range(len(edges) + 1))

    def find(x):
        while parent[x] != x:
            x = parent[x]
        return x

    for a, b in edges:
        if find(a) == find(b):   # same group: redundant
            return [a, b]
        parent[b] = a            # hang b under a"""

FIX_LINE = "        parent[find(b)] = find(a)   # link the roots"

GEN = """def random_graph(rng, n):      # a tree + one extra edge
    edges = [sorted((v, rng.randint(1, v - 1)))
             for v in range(2, n + 1)]
    extra = sorted(rng.sample(range(1, n + 1), 2))
    while extra in edges:        # no repeated edges
        extra = sorted(rng.sample(range(1, n + 1), 2))
    edges.append(extra)
    rng.shuffle(edges)
    return edges"""

SEED = 14
HARNESS = f"""def stress(fast):
    rng, test = random.Random({SEED}), 0
    for n in range(3, 9):        # small first
        for _ in range(100):
            test += 1
            edges = random_graph(rng, n)
            if fast(edges) != brute(edges):  # the oracle
                return test, n, edges
    return f'all {{test}} tests pass'"""

# --------------------------------------------------------------------------------------------------
# 01 · THE PROBLEM -- the hook, LC 684, step 1 (constraints), step 2 (brute force)
# --------------------------------------------------------------------------------------------------
HOOK_N = 7
HOOK = [[1, 2], [4, 5], [0, 1], [5, 6], [2, 3], [3, 4], [0, 6]]  # cables in the order they are added (computers 0..6)
groups_hook, joined = [], []
for k, (a, b) in enumerate(HOOK):
    before = reach(range(HOOK_N), HOOK[:k], a)
    joined.append(b not in before)
    comps = len({min(reach(range(HOOK_N), HOOK[: k + 1], v)) for v in range(HOOK_N)})
    groups_hook.append(comps)
check(joined == [True] * 6 + [False], f"hook: the first six cables each join two groups, the last one doesn't ({joined})")
check(groups_hook == [6, 5, 4, 3, 2, 1, 1], f"hook: groups 7 -> {groups_hook}")
check(reach(range(HOOK_N), HOOK[:6], 0) == set(range(HOOK_N)), "hook: before the last cable, 0 already reaches 6 (through all seven computers)")
# the loop the redundant cable closes: the path 0 .. 6 among the first six cables
hook_loop = [0, 1, 2, 3, 4, 5, 6]
check(all([min(x, y), max(x, y)] in [sorted(c) for c in HOOK[:6]] for x, y in zip(hook_loop, hook_loop[1:])), "hook: the loop 0-1-2-3-4-5-6 closes with cable 0-6")

LC684_EX = [([[1, 2], [1, 3], [2, 3]], [2, 3]), ([[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]], [1, 4])]
for e_, want in LC684_EX:
    check(valid_684(e_) and oracle_remove(e_) == want == oracle_peel(e_), f"LC 684 example {e_} -> {want} (remove-and-search, peel)")
EX2 = LC684_EX[1][0]
check(cycle_nodes(EX2) == {1, 2, 3, 4} and [e for e in EX2 if e[0] in {1, 2, 3, 4} and e[1] in {1, 2, 3, 4}] == [[1, 2], [2, 3], [3, 4], [1, 4]], "example 2: the cycle is 1-2-3-4 and [1, 4] is its last edge in the input")

NMAX = 1000
SEARCH = NMAX + NMAX + 2 * (NMAX - 1)  # read the n edges, pop n nodes, scan 2(n - 1) neighbour entries
check(SEARCH == 3998, f"one search of the whole graph: {SEARCH:,} steps ('about four thousand')")
check(NMAX - 1 + 1 == NMAX, "n nodes, n edges: one more than a tree's n - 1 -> exactly one cycle")


def brute_count(edges):
    """the brute force instrumented: edges read + nodes popped + neighbours scanned, per removal"""
    n = len(edges)
    steps = tries = 0
    log = []
    for skip in range(n - 1, -1, -1):
        tries += 1
        adj = [[] for _ in range(n + 1)]
        for i, (a, b) in enumerate(edges):
            steps += 1
            if i != skip:
                adj[a].append(b)
                adj[b].append(a)
        seen, stack = {1}, [1]
        while stack:
            u = stack.pop()
            steps += 1
            for v in adj[u]:
                steps += 1
                if v not in seen:
                    seen.add(v)
                    stack.append(v)
        log.append({"skip": skip, "edge": edges[skip], "reached": sorted(seen)})
        if len(seen) == n:
            return edges[skip], steps, tries, log
    return None, steps, tries, log


# the worst case: the cycle is the first three edges, every other edge hangs a leaf off node 1
STAR = [[1, 2], [2, 3], [1, 3]] + [[1, k] for k in range(4, NMAX + 1)]
check(valid_684(STAR), "the star input is a valid LC 684 input with n = 1,000")
ans_s, steps_s, tries_s, _ = brute_count(STAR)
BOUND = (NMAX - 2) * SEARCH  # the answer is at least the third edge, so at most n - 2 removals of at most 4n - 2 steps
check(ans_s == [1, 3] and tries_s == NMAX - 2 and steps_s <= BOUND, f"star: {tries_s} searches, {steps_s:,} steps <= {BOUND:,}")
check(round(steps_s / 1e6) == 4 and round(BOUND / 1e6) == 4, f"brute force: at most {BOUND:,} steps ('four million'; the star makes {steps_s:,})")
BRUTE_SEC = round(BOUND / RATE, 1)
check(BRUTE_SEC == 0.4, f"{BOUND:,} steps ≈ {BRUTE_SEC} s at 10^7 steps/s: it passes")
rng = random.Random(684)
for _ in range(400):
    e_ = rand_684(rng, rng.randint(3, 40))
    a_, st_, tr_, _ = brute_count(e_)
    n_ = len(e_)
    check(a_ == oracle_remove(e_) and tr_ <= n_ - 2 and st_ <= (n_ - 2) * (4 * n_ - 2), "the brute force's steps never pass the bound (n - 2) x (4n - 2)")
KRUSKAL_Q = NMAX * (NMAX - 1) // 2
check(KRUSKAL_Q == 499_500, f"Kruskal on 1,000 points asks 'already connected?' for {KRUSKAL_Q:,} edges ('half a million times')")

got, rc = run_listing(BRUTE, "print(find_redundant_brute([[1, 2], [1, 3], [2, 3]]), find_redundant_brute([[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]]))")
check(rc == 0 and got == "[2, 3] [1, 4]", f"brute.py: both LeetCode examples ({got!r})")
brute = load(BRUTE, "find_redundant_brute")
rng = random.Random(14)
n_rand = 0
for _ in range(2500):
    e_ = rand_684(rng, rng.randint(3, 12))
    n_rand += 1
    check(brute(e_) == oracle_remove(e_) == oracle_peel(e_), f"brute.py == remove-and-search == peel on {e_}")
check(n_rand >= 2500, f"{n_rand} random graphs: brute.py == the oracles")
# the step-2 picture: example 2, removals from the back
_, _, tries_e2, LOG_E2 = brute_count(EX2)
check(tries_e2 == 2 and LOG_E2[0]["edge"] == [1, 5] and LOG_E2[0]["reached"] == [1, 2, 3, 4] and LOG_E2[1]["edge"] == [1, 4] and LOG_E2[1]["reached"] == [1, 2, 3, 4, 5], f"example 2: remove [1, 5] -> node 5 unreached; remove [1, 4] -> all reached ({LOG_E2})")
# the constraints picture: 12 nodes, exactly 12 edges, connected -> exactly one cycle; then one search from node 0
G12_N = 12
G12 = [[0, 1], [1, 2], [2, 3], [0, 4], [1, 5], [5, 6], [3, 7], [4, 8], [5, 9], [9, 10], [10, 11], [7, 11]]
g12_1 = [[a + 1, b + 1] for a, b in G12]  # 1-based for the helpers
check(len(G12) == G12_N and reach(range(1, G12_N + 1), g12_1, 1) == set(range(1, G12_N + 1)), "constraints picture: 12 nodes, 12 edges, connected")
G12_CYCLE = sorted(v - 1 for v in cycle_nodes(g12_1))
G12_CYCLE_EDGES = [i for i, (a, b) in enumerate(G12) if a in G12_CYCLE and b in G12_CYCLE]
check(G12_CYCLE == [1, 2, 3, 5, 7, 9, 10, 11] and len(G12_CYCLE_EDGES) == 8 and G12_CYCLE_EDGES[-1] == len(G12) - 1, f"...exactly one cycle, through {G12_CYCLE}; the last edge drawn closes it")
check(is_tree(G12_N, g12_1[:-1]), "...and the first 11 edges are a tree (n - 1 edges)")
adj12 = defaultdict(list)
for a, b in G12:
    adj12[a].append(b)
    adj12[b].append(a)
lv, seen12, frontier = [], {0}, [0]
while frontier:
    lv.append(frontier)
    nxt = []
    for u in frontier:
        for v in sorted(adj12[u]):
            if v not in seen12:
                seen12.add(v)
                nxt.append(v)
    frontier = sorted(nxt)
G12_LEVELS = lv
check(G12_LEVELS == [[0], [1, 4], [2, 5, 8], [3, 6, 9], [7, 10], [11]], f"one search from node 0, level by level: {G12_LEVELS}")
out["open"] = {
    "hookN": HOOK_N,
    "hook": HOOK,
    "hookGroups": groups_hook,
    "hookLoop": hook_loop,
    "nmax": NMAX,
    "search": SEARCH,
    "bruteBound": BOUND,
    "bruteStar": steps_s,
    "bruteSec": BRUTE_SEC,
    "kruskalQ": KRUSKAL_Q,
    "bruteCode": BRUTE,
    "ex2": EX2,
    "ex2Log": LOG_E2,
    "g12": {"n": G12_N, "edges": G12, "cycle": G12_CYCLE, "cycleEdges": G12_CYCLE_EDGES, "levels": G12_LEVELS},
}

# --------------------------------------------------------------------------------------------------
# 02 · SMALL CASES -- six nodes, cp1, union-find by hand (step 3)
# --------------------------------------------------------------------------------------------------
E6 = [[1, 2], [3, 4], [2, 3], [1, 5], [4, 5], [5, 6]]
N6 = len(E6)
check(valid_684(E6), "the six-edge example is a valid LC 684 input")
ANS6 = oracle_remove(E6)
check(ANS6 == [4, 5] == oracle_peel(E6) == brute(E6), f"the answer is {ANS6}")
CYC6 = cycle_nodes(E6)
CYC6_EDGES = [i for i, e in enumerate(E6) if e[0] in CYC6 and e[1] in CYC6]
check(CYC6 == {1, 2, 3, 4, 5} and CYC6_EDGES == [0, 1, 2, 3, 4], f"one cycle, 1 through 5, made of the first five edges ({sorted(CYC6)}, {CYC6_EDGES})")
removals = {str(e): is_tree(N6, [x for x in E6 if x != e]) for e in E6}
check(removals == {"[1, 2]": True, "[3, 4]": True, "[2, 3]": True, "[1, 5]": True, "[4, 5]": True, "[5, 6]": False}, f"removing any cycle edge leaves a tree; removing [5, 6] doesn't ({removals})")
check(6 not in reach(range(1, 7), E6[:5], 1), "removing [5, 6] cuts node 6 off")
CP1 = cps["cp1"]
cp1_opts = [json.loads(o) for o in CP1["options"]]
cp1_ok = [o == ANS6 for o in cp1_opts]
check(cp1_ok == [False, False, True, False] and CP1["answer"] == 2, f"cp1: exactly one option (C) is the answer ({cp1_ok})")
check(is_tree(N6, [x for x in E6 if x != cp1_opts[0]]) and is_tree(N6, [x for x in E6 if x != cp1_opts[1]]) and E6.index(cp1_opts[0]) < E6.index(ANS6) and E6.index(cp1_opts[1]) < E6.index(ANS6), "A and B leave trees too, but come earlier in the input")
check(not is_tree(N6, [x for x in E6 if x != cp1_opts[3]]) and E6.index(cp1_opts[3]) == N6 - 1, "D is the very last edge, and removing it disconnects node 6")
check(CP1["code"] == "edges = " + json.dumps(E6), "cp1 card shows the six edges")
check("1-2-3-4-5" in CP1["explain"] and "five edges" in CP1["explain"] and "cuts node 6 off" in CP1["explain"], "cp1 explanation")


def uf_trace(edges, by_size=False, halving=False):
    """the episode's union-find, step by step: per edge the two find paths, the roots, and what happens"""
    n = len(edges)
    parent = list(range(n + 1))
    size = [1] * (n + 1)

    def find(x):
        path = [x]
        while parent[x] != x:
            if halving:
                parent[x] = parent[parent[x]]
            x = parent[x]
            path.append(x)
        return x, path

    steps = []
    for i, (a, b) in enumerate(edges):
        ra, pa = find(a)
        rb, pb = find(b)
        st = {"i": i, "a": a, "b": b, "pathA": pa, "pathB": pb, "ra": ra, "rb": rb}
        if ra == rb:
            st["k"] = "same"
            st["parent"] = parent[1:]
            steps.append(st)
            return [a, b], steps
        if by_size and size[ra] < size[rb]:
            ra, rb = rb, ra
        parent[rb] = ra
        size[ra] += size[rb]
        st.update({"k": "link", "child": rb, "root": ra, "parent": parent[1:], "size": size[ra]})
        steps.append(st)
    return None, steps


ANS_T, TRACE6 = uf_trace(E6)
ANS_S, TRACE6S = uf_trace(E6, by_size=True)
short6 = [(s["a"], s["b"], s["pathA"], s["pathB"], s["k"], s.get("child"), s.get("root"), s["parent"]) for s in TRACE6]
check(
    short6
    == [
        (1, 2, [1], [2], "link", 2, 1, [1, 1, 3, 4, 5, 6]),
        (3, 4, [3], [4], "link", 4, 3, [1, 1, 3, 3, 5, 6]),
        (2, 3, [2, 1], [3], "link", 3, 1, [1, 1, 1, 3, 5, 6]),
        (1, 5, [1], [5], "link", 5, 1, [1, 1, 1, 3, 1, 6]),
        (4, 5, [4, 3, 1], [5, 1], "same", None, None, [1, 1, 1, 3, 1, 6]),
    ],
    f"the narrated trace: 2 under 1; 4 under 3; find(2) = 1, 3 under 1; 5 joins; 4 climbs 3 then 1, 5's root is 1: same ({short6})",
)
check(ANS_T == ANS_S == ANS6 and [(s["k"], s.get("child"), s.get("root")) for s in TRACE6S] == [(s["k"], s.get("child"), s.get("root")) for s in TRACE6], "union by size builds the same forest here (ties keep a's root on top)")
check(TRACE6[-1]["i"] == 4 and len(TRACE6) == 5, "the pass stops at edge 5 of 6: edge [5, 6] is never read")
out["small"] = {"edges": E6, "n": N6, "answer": ANS6, "cycle": sorted(CYC6), "cycleEdges": CYC6_EDGES, "trace": TRACE6}

# --------------------------------------------------------------------------------------------------
# 03 · UNION-FIND -- the reduction and the minimal listing (step 4)
# --------------------------------------------------------------------------------------------------
got, rc = run_listing(UF_MIN, "print(find_redundant_connection([[1, 2], [1, 3], [2, 3]]), find_redundant_connection([[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]]), find_redundant_connection(" + json.dumps(E6) + "))")
check(rc == 0 and got == "[2, 3] [1, 4] [4, 5]", f"redundant.py: the LeetCode examples and the six-node example ({got!r})")
uf_min = load(UF_MIN, "find_redundant_connection")
rng = random.Random(4)
for _ in range(2500):
    e_ = rand_684(rng, rng.randint(3, 14))
    check(uf_min(e_) == oracle_remove(e_) == oracle_peel(e_), f"redundant.py == the oracles on {e_}")
UF_LINES = {
    "parent": line_of(UF_MIN, "parent = list(range("),
    "find": [line_of(UF_MIN, "def find(x):"), line_of(UF_MIN, "return x ")],
    "roots": line_of(UF_MIN, "ra, rb = find(a), find(b)"),
    "same": [line_of(UF_MIN, "if ra == rb:"), line_of(UF_MIN, "return [a, b]")],
    "link": line_of(UF_MIN, "parent[rb] = ra"),
}
check(UF_LINES == {"parent": 2, "find": [4, 7], "roots": 10, "same": [11, 12], "link": 13} and len(UF_MIN.split("\n")) == 13, f"redundant.py line map {UF_LINES}")
out["uf"] = {"code": UF_MIN, "lines": UF_LINES}

# --------------------------------------------------------------------------------------------------
# 04 · PROVE IT -- the first shared root is the answer; union by size (cp2); path compression (step 5)
# --------------------------------------------------------------------------------------------------
rng = random.Random(5)
for _ in range(3000):
    e_ = rand_684(rng, rng.randint(3, 16))
    a_, tr_ = uf_trace(e_)
    idx = e_.index(a_)
    # claim 1: every earlier edge joined two different groups (no loop yet), and this edge is the last cycle edge
    check(all(s["k"] == "link" for s in tr_[:-1]) and tr_[-1]["k"] == "same", "claim 1: the edges before it all joined two groups")
    check(is_tree(len(e_), [x for x in e_ if x != a_]) and a_ == oracle_peel(e_) == oracle_remove(e_), "claim 1: it is the last cycle edge in the input (= the statement's answer)")
    cyc = cycle_nodes(e_)
    check(all(e_.index(x) < idx for x in e_ if x[0] in cyc and x[1] in cyc and x != a_), "claim 1: every other cycle edge came earlier")


def careless_depths(n, edges):
    """the minimal listing's linking (b's root under a's root, no sizes): the depth of every node afterwards"""
    parent = list(range(n + 1))

    def find(x):
        while parent[x] != x:
            x = parent[x]
        return x

    for a, b in edges:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    def depth(x):
        d = 0
        while parent[x] != x:
            x = parent[x]
            d += 1
        return d

    return [depth(v) for v in range(1, n + 1)]


CHAIN = [[k, k + 1] for k in range(NMAX - 1, 0, -1)] + [[1, NMAX]]  # the path, from the far end, then the closing edge
check(valid_684(CHAIN), "the chain input is a valid LC 684 input with n = 1,000")
cd = careless_depths(NMAX, CHAIN[:-1])
CHAIN_DEPTH = max(cd)
check(CHAIN_DEPTH == NMAX - 1 == 999, f"careless linking builds a chain {CHAIN_DEPTH} levels deep ('almost a thousand')")
check(uf_min(CHAIN) == [1, NMAX] == oracle_peel(CHAIN), "...and the minimal listing still answers it (after walking 999 levels)")


def size_union_sim(rng, n, ops):
    """union by size with depth tracking; returns the events where a node got deeper"""
    parent = list(range(n))
    size = [1] * n
    events = []

    def root(x):
        while parent[x] != x:
            x = parent[x]
        return x

    def depth(x):
        d = 0
        while parent[x] != x:
            x = parent[x]
            d += 1
        return d

    for _ in range(ops):
        a, b = rng.randrange(n), rng.randrange(n)
        ra, rb = root(a), root(b)
        if ra == rb:
            continue
        if size[ra] < size[rb]:
            ra, rb = rb, ra
        moved = [v for v in range(n) if root(v) == rb]
        before = {v: (depth(v), size[rb]) for v in moved}
        was_root = {v: v == rb for v in moved}
        parent[rb] = ra
        size[ra] += size[rb]
        for v in moved:
            events.append({"v": v, "d0": before[v][0], "d1": depth(v), "s0": before[v][1], "s1": size[ra], "root": was_root[v]})
    return events, max(depth(v) for v in range(n))


rng = random.Random(2)
all_ev = []
max_seen = {}
for _ in range(400):
    n_ = rng.randint(2, 40)
    ev, md = size_union_sim(rng, n_, 3 * n_)
    all_ev += ev
    max_seen[n_] = max(max_seen.get(n_, 0), md)
    check(md <= math.floor(math.log2(n_)), f"union by size: depth {md} <= log2({n_})")
check(all(e["d1"] == e["d0"] + 1 for e in all_ev), "every node of the smaller tree goes exactly one level deeper")
CP2 = cps["cp2"]
grew = {e["v"]: 0 for e in all_ev}
cp2_ok = {
    "A": all(e["s1"] >= 2 * e["s0"] for e in all_ev),
    "B": all(e["s1"] == e["s0"] + 1 for e in all_ev),
    "C": all(e["root"] for e in all_ev),
}
# D: some node gets deeper again later
deeper_twice = False
rng = random.Random(3)
for _ in range(50):
    ev, _ = size_union_sim(rng, 16, 48)
    cnt = defaultdict(int)
    for e in ev:
        cnt[e["v"]] += 1
    deeper_twice = deeper_twice or max(cnt.values(), default=0) >= 2
cp2_ok["D"] = not deeper_twice
check(cp2_ok == {"A": True, "B": False, "C": False, "D": False} and CP2["answer"] == 0, f"cp2: only A holds ({cp2_ok})")
LOG_DEPTH = math.floor(math.log2(NMAX))
check(LOG_DEPTH == 9 and 2**9 == 512 <= NMAX < 1024 == 2**10, f"a group can double only {LOG_DEPTH} times within 1,000 nodes: depth <= 9")


def binomial(k):
    """2^k nodes merged pairwise with union by size: some node ends k levels deep"""
    n = 2**k
    parent = list(range(n))
    size = [1] * n
    width = 1
    while width < n:
        for s in range(0, n, 2 * width):
            ra, rb = s, s + width
            if size[ra] < size[rb]:
                ra, rb = rb, ra
            parent[rb] = ra
            size[ra] += size[rb]
        width *= 2

    def depth(x):
        d = 0
        while parent[x] != x:
            x = parent[x]
            d += 1
        return d

    return max(depth(v) for v in range(n))


check(binomial(9) == 9, "the bound is tight: 512 nodes merged pairwise leave one node 9 levels deep")
CP2_EXPL = CP2["explain"]
check("up to 9 times within 1,000 nodes" in CP2_EXPL and "2⁹ = 512 ≤ 1,000 < 1,024" in CP2_EXPL, "cp2 explanation numbers")


# the doubling picture: 8 nodes merged pairwise; node 8 goes one level deeper each time its group doubles
def doubling8():
    parent = list(range(9))
    size = [1] * 9
    log = []

    def root(x):
        while parent[x] != x:
            x = parent[x]
        return x

    def depth(x):
        d = 0
        while parent[x] != x:
            x = parent[x]
            d += 1
        return d

    for a, b in [(1, 2), (3, 4), (5, 6), (7, 8), (1, 3), (5, 7), (1, 5)]:
        ra, rb = root(a), root(b)
        if size[ra] < size[rb]:
            ra, rb = rb, ra
        parent[rb] = ra
        size[ra] += size[rb]
        log.append({"a": a, "b": b, "root": ra, "child": rb, "depth8": depth(8), "size8": size[root(8)], "parent": parent[1:]})
    return log


D8 = doubling8()
check([(x["depth8"], x["size8"]) for x in D8] == [(0, 1), (0, 1), (0, 1), (1, 2), (1, 2), (2, 4), (3, 8)], f"node 8: depth 1 at size 2, depth 2 at size 4, depth 3 at size 8 ({[(x['depth8'], x['size8']) for x in D8]})")
check(D8[-1]["parent"] == [1, 1, 1, 3, 1, 5, 5, 7], f"the final 8-node tree {D8[-1]['parent']}")


# path compression (halving) on a six-level path: r <- p1 <- ... <- p6
def halving_demo(levels=6):
    nodes = list(range(levels + 1))  # 0 = root, k = p_k
    parent = {k: max(0, k - 1) for k in nodes}
    x = levels
    hops = []
    while parent[x] != x:
        g = parent[parent[x]]
        hops.append([x, parent[x], g])
        parent[x] = g
        x = parent[x]

    def depth(v):
        d = 0
        while parent[v] != v:
            v = parent[v]
            d += 1
        return d

    return hops, {k: parent[k] for k in nodes}, depth(levels)


HOPS, HALVED, D_AFTER = halving_demo()
check(HOPS == [[6, 5, 4], [4, 3, 2], [2, 1, 0]] and D_AFTER == 3 and HALVED == {0: 0, 1: 0, 2: 0, 3: 2, 4: 2, 5: 4, 6: 4}, f"halving: 6 -> 4 -> 2 -> root, six levels -> three ({HOPS}, {HALVED})")
UF_STEPS = 2 * LOG_DEPTH * NMAX
check(UF_STEPS == 18_000 and BOUND // UF_STEPS == 221, f"union-find: at most 2 finds x {LOG_DEPTH} levels x 1,000 edges = {UF_STEPS:,} steps vs {BOUND:,} ({BOUND // UF_STEPS}x)")


# the measured hop count of the template on worst-ish inputs stays under that bound
def dsu_hops(edges):
    n = len(edges)
    parent, size = list(range(n + 1)), [1] * (n + 1)
    hops = 0

    def find(x):
        nonlocal hops
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
            hops += 1
        return x

    for a, b in edges:
        ra, rb = find(a), find(b)
        if ra == rb:
            return [a, b], hops
        if size[ra] < size[rb]:
            ra, rb = rb, ra
        parent[rb] = ra
        size[ra] += size[rb]
    return None, hops


rng = random.Random(9)
worst_hops = 0
for e_ in [STAR, CHAIN] + [rand_684(rng, NMAX) for _ in range(6)]:
    a_, h_ = dsu_hops(e_)
    worst_hops = max(worst_hops, h_)
    check(a_ == oracle_peel(e_) and h_ <= UF_STEPS, f"template hops {h_} <= {UF_STEPS}")
out["prove"] = {
    "chainDepth": CHAIN_DEPTH,
    "logDepth": LOG_DEPTH,
    "doubling": D8,
    "hops": HOPS,
    "halved": [HALVED[k] for k in range(7)],
    "depthAfter": D_AFTER,
    "ufSteps": UF_STEPS,
    "bruteBound": BOUND,
    "ratio": BOUND // UF_STEPS,
    "worstHops": worst_hops,
}

# --------------------------------------------------------------------------------------------------
# 05 · TEMPLATE & KRUSKAL -- the DSU class, counting groups (547, 1319), Kruskal (1584, cp3) (step 6)
# --------------------------------------------------------------------------------------------------
TAIL_T = """
print(find_redundant_connection([[1, 2], [1, 3], [2, 3]]), find_redundant_connection([[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]]))
print(min_cost_connect_points([[0, 0], [2, 2], [3, 10], [5, 2], [7, 0]]), min_cost_connect_points([[3, 12], [-2, 5], [-4, 1]]), min_cost_connect_points([[0, 0]]))
"""
got, rc = run_listing(DSU + "\n\n\n" + USE684 + "\n\n\n" + KRUSKAL, TAIL_T)
check(rc == 0 and got.split("\n") == ["[2, 3] [1, 4]", "20 18 0"], f"dsu.py + redundant.py + kruskal.py: LeetCode examples ({got!r})")
NS = {}
exec(DSU + "\n" + USE684 + "\n" + KRUSKAL, NS)
use684, kruskal, DSUc = NS["find_redundant_connection"], NS["min_cost_connect_points"], NS["DSU"]
rng = random.Random(6)
for _ in range(2500):
    e_ = rand_684(rng, rng.randint(3, 14))
    check(use684(e_) == oracle_remove(e_) == oracle_peel(e_), f"the template's 684 == the oracles on {e_}")
for _ in range(1000):
    k = rng.randint(1, 6)
    pts = rng.sample([[x, y] for x in range(-4, 5) for y in range(-4, 5)], k)
    check(kruskal(pts) == mst_trees(pts) == mst_prim(pts), f"kruskal.py == every spanning tree == Prim on {pts}")
for _ in range(600):
    k = rng.randint(7, 14)
    pts = rng.sample([[x, y] for x in range(-50, 51) for y in range(-50, 51)], k)
    check(kruskal(pts) == mst_prim(pts), f"kruskal.py == Prim on {pts}")
# union returns False exactly when the two are already joined; sizes stay right
for _ in range(300):
    n_ = rng.randint(1, 30)
    d = DSUc(n_)
    comp = {v: {v} for v in range(n_)}
    for _ in range(3 * n_):
        a, b = rng.randrange(n_), rng.randrange(n_)
        joined_ = comp[a] is not comp[b]
        check(d.union(a, b) == joined_, "union returns False exactly when already joined")
        if joined_:
            m = comp[a] | comp[b]
            for v in m:
                comp[v] = m
        r = d.find(a)
        check(d.size[r] == len(comp[a]), "the root's size is its group's size")
DSU_LINES = {
    "init": line_of(DSU, "self.parent, self.size"),
    "find": [line_of(DSU, "def find(self, x):"), line_of(DSU, "return x")],
    "halve": line_of(DSU, "self.parent[x] = self.parent[self.parent[x]]"),
    "union": [line_of(DSU, "def union(self, a, b):"), line_of(DSU, "return True")],
    "joined": line_of(DSU, "if a == b: return False"),
    "bigger": [line_of(DSU, "if self.size[a] < self.size[b]:"), line_of(DSU, "a, b = b, a")],
    "link": [line_of(DSU, "self.parent[b] = a"), line_of(DSU, "self.size[a] += self.size[b]")],
}
check(DSU_LINES == {"init": 3, "find": [5, 9], "halve": 7, "union": [11, 18], "joined": 13, "bigger": [14, 15], "link": [16, 17]} and len(DSU.split("\n")) == 18, f"dsu.py line map {DSU_LINES}")
check(len(USE684.split("\n")) == 5 and USE684.split("\n")[3].strip().startswith("if not dsu.union(a, b):"), "redundant.py with the template: the first edge whose union fails ('three lines' of loop)")
KR_LINES = {"sort": [line_of(KRUSKAL, "edges = sorted("), line_of(KRUSKAL, "enumerate(points[:a]))")], "loop": line_of(KRUSKAL, "for cost, a, b in edges:"), "union": [line_of(KRUSKAL, "if dsu.union(a, b):"), line_of(KRUSKAL, "total += cost")]}
check(KR_LINES == {"sort": [3, 5], "loop": 7, "union": [8, 9]}, f"kruskal.py line map {KR_LINES}")

# counting groups: 1319 example 1 and 547 example 1
C1319 = (4, [[0, 1], [0, 2], [1, 2]])
d = DSUc(4)
res1319 = [d.union(a, b) for a, b in C1319[1]]
groups1319 = [4 - sum(res1319[: k + 1]) for k in range(3)]
check(res1319 == [True, True, False] and groups1319 == [3, 2, 2] and groups1319[-1] - 1 == 1 and len(C1319[1]) >= C1319[0] - 1, f"1319 example 1: unions {res1319}, groups 4 -> {groups1319}: 1 move")


def oracle1319(n, connections):
    """BFS over cable layouts (one move: unplug a cable, plug it between two computers that aren't directly linked)"""
    pairs = [frozenset(p) for p in itertools.combinations(range(n), 2)]
    start = frozenset(frozenset(c) for c in connections)
    seen, q = {start: 0}, deque([start])
    while q:
        s = q.popleft()
        if reach(range(n), [tuple(p) for p in s], 0) == set(range(n)):
            return seen[s]
        for e in s:
            for p in pairs:
                if p not in s:
                    t = (s - {e}) | {p}
                    if t not in seen:
                        seen[t] = seen[s] + 1
                        q.append(t)
    return -1


check(oracle1319(*C1319) == 1, "1319 example 1 -> 1 (BFS over cable layouts agrees)")
M547 = [[1, 1, 0], [1, 1, 0], [0, 0, 1]]
d = DSUc(3)
ok547 = sum(d.union(i, j) for i in range(3) for j in range(i + 1, 3) if M547[i][j])
check(3 - ok547 == 2 == len({min(reach(range(3), [(i, j) for i in range(3) for j in range(3) if M547[i][j] and i != j], v)) for v in range(3)}), "547 example 1: 3 cities - 1 successful union = 2 provinces")

# Kruskal on 1584 example 1
PTS = [[0, 0], [2, 2], [3, 10], [5, 2], [7, 0]]
ALL_E = sorted((manhattan(PTS[a], PTS[b]), a, b) for a in range(5) for b in range(a))
check([c for c, _, _ in ALL_E] == [3, 4, 4, 7, 7, 7, 9, 10, 13, 14], f"the 10 candidate edges, sorted: {[c for c, _, _ in ALL_E]}")
d = DSUc(5)
KR_STEPS = []
total = 0
for c, a, b in ALL_E:
    ra, rb = d.find(a), d.find(b)
    took = d.union(a, b)
    total += c if took else 0
    KR_STEPS.append({"cost": c, "a": a, "b": b, "took": took, "total": total})
MST = total
check(MST == 20 == mst_trees(PTS) == mst_prim(PTS) == kruskal(PTS), f"example 1: Kruskal pays {MST} (every spanning tree, Prim agree)")
check([(s["cost"], s["took"]) for s in KR_STEPS[:7]] == [(3, True), (4, True), (4, True), (7, False), (7, False), (7, False), (9, True)], "3, 4, 4 taken; the three 7s skipped; 9 taken")
check(all(not s["took"] for s in KR_STEPS[7:]) and sum(s["took"] for s in KR_STEPS) == 4 == len(PTS) - 1, "exactly n - 1 = 4 edges kept")
check(KR_STEPS[6]["a"] == 2 or KR_STEPS[6]["b"] == 2, "the 9 is the edge that reaches the last point, (3, 10)")
CHEAP4 = sum(c for c, _, _ in ALL_E[:4])
cheap4_pairs = [(a, b) for _, a, b in ALL_E[:4]]
check(CHEAP4 == 18 and 2 not in reach(range(5), cheap4_pairs, 0), f"the four cheapest edges cost {CHEAP4} and leave (3, 10) out")
STAR_B = sum(manhattan(PTS[1], PTS[v]) for v in range(5) if v != 1)
check(STAR_B == 23, f"joining every point to (2, 2) costs {STAR_B}")
cur, left, walk = 0, set(range(1, 5)), 0
while left:
    nxt = min(left, key=lambda v: (manhattan(PTS[cur], PTS[v]), v))
    walk += manhattan(PTS[cur], PTS[nxt])
    left.discard(nxt)
    cur = nxt
check(walk == 25, f"walking from (0, 0) to the nearest unvisited point each time costs {walk}")
CP3 = cps["cp3"]
cp3_vals = [int(o) for o in CP3["options"]]
check(cp3_vals == sorted([CHEAP4, MST, STAR_B, walk]) == [18, 20, 23, 25] and [v == MST for v in cp3_vals] == [False, True, False, False] and CP3["answer"] == 1, f"cp3: exactly one option (B, 20) ({cp3_vals})")
check(CP3["code"] == "points = " + json.dumps(PTS), "cp3 card shows the five points")
check("takes 3, 4 and 4, skips all three 7s" in CP3["explain"] and "takes 9 to reach (3, 10)" in CP3["explain"] and "give 18" in CP3["explain"] and "costs 23" in CP3["explain"] and "costs 25" in CP3["explain"], "cp3 explanation numbers")
# the cost on 1,000 points
E1000 = KRUSKAL_Q
SORT_STEPS = E1000 * math.log2(E1000)
check(9.4e6 < SORT_STEPS < 9.5e6, f"sorting {E1000:,} edges: E log2 E ≈ {SORT_STEPS:,.0f} ('about ten million steps')")


# a search per edge instead of union-find (worst case: 999 points clustered, one far away -> every edge is checked)
def search_per_edge_steps(points):
    """Kruskal checking each edge with a search of u's current tree: about 3 x (its size) steps per check"""
    n = len(points)
    es = sorted((manhattan(points[a], points[b]), a, b) for a in range(n) for b in range(a))
    parent = list(range(n))
    size = [1] * n

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    steps = checks = kept = 0
    for c, a, b in es:
        ra, rb = find(a), find(b)
        checks += 1
        steps += 3 * size[ra] - 2  # the search pops every node of a's tree and scans its 2(size - 1) entries
        if ra != rb:
            if size[ra] < size[rb]:
                ra, rb = rb, ra
            parent[rb] = ra
            size[ra] += size[rb]
            kept += 1
            if kept == n - 1:
                break
    return steps, checks


rng = random.Random(1584)
cluster = set()
while len(cluster) < NMAX - 1:
    cluster.add((rng.randint(0, 2000), rng.randint(0, 2000)))
OUTLIER_PTS = [list(p) for p in sorted(cluster)] + [[1_000_000, 1_000_000]]
SPE_STEPS, SPE_CHECKS = search_per_edge_steps(OUTLIER_PTS)
check(SPE_CHECKS == E1000 - (NMAX - 2) and 1.4e9 < SPE_STEPS < 1.6e9, f"one far point: every edge but the far point's last {NMAX - 2} is checked ({SPE_CHECKS:,}); a search per check ≈ {SPE_STEPS:,} steps")
out["template"] = {
    "dsu": DSU,
    "use684": USE684,
    "kruskal": KRUSKAL,
    "dsuLines": DSU_LINES,
    "krLines": KR_LINES,
    "c1319": {"n": C1319[0], "cables": C1319[1], "unions": res1319, "groups": groups1319},
    "m547": M547,
    "provinces547": 3 - ok547,
    "points": PTS,
    "edges": [[c, a, b] for c, a, b in ALL_E],
    "kr": KR_STEPS,
    "mst": MST,
    "cheap4": CHEAP4,
    "starB": STAR_B,
    "walk": walk,
    "e1000": E1000,
    "sortSteps": round(SORT_STEPS),
    "searchSteps": SPE_STEPS,
}

# --------------------------------------------------------------------------------------------------
# 06 · STRESS TEST -- a draft that hangs the node, not its root (step 7)
# --------------------------------------------------------------------------------------------------
FIXED = DRAFT.replace("        parent[b] = a            # hang b under a", FIX_LINE)
check(FIXED != DRAFT and FIX_LINE in FIXED, "fixed.py = draft.py with the root-linking line")
PROG = "import random\n\n" + BRUTE.replace("def find_redundant_brute(", "def brute(") + "\n\n\n" + GEN + "\n\n\n" + HARNESS
EX_TAIL = "print(find_redundant_connection([[1, 2], [1, 3], [2, 3]]), find_redundant_connection([[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]]))"
got, rc = run_listing(DRAFT, EX_TAIL)
check(rc == 0 and got == "[2, 3] [1, 4]", f"the draft passes both LeetCode examples ({got!r})")
got, rc = run_listing(DRAFT + "\n\n\n" + PROG, "print(stress(find_redundant_connection))")
check(rc == 0 and got == "(2, 3, [[1, 3], [2, 3], [1, 2]])", f"harness: the draft first fails at test 2, three nodes, [[1, 3], [2, 3], [1, 2]] ({got!r})")
got, rc = run_listing(FIXED + "\n\n\n" + PROG, "print(stress(find_redundant_connection))\n" + EX_TAIL)
check(rc == 0 and got.split("\n") == ["all 600 tests pass", "[2, 3] [1, 4]"], f"harness: the fix passes all 600 and both examples ({got!r})")
draft = load(DRAFT, "find_redundant_connection")
fixed = load(FIXED, "find_redundant_connection")
gen = load(GEN, "random_graph")


def run_harness(fast):
    rng_, test, first, per = random.Random(SEED), 0, None, []
    for n in range(3, 9):
        bad = 0
        for _ in range(100):
            test += 1
            e_ = gen(rng_, n)
            check(valid_684(e_), f"the generator makes valid LC 684 inputs ({e_})")
            if fast(e_) != brute(e_):
                bad += 1
                if first is None:
                    first = {"test": test, "n": n, "edges": e_, "draft": fast(e_), "brute": brute(e_)}
        per.append({"n": n, "bad": bad})
    return first, per, test


first, per_size, total_tests = run_harness(draft)
check(first == {"test": 2, "n": 3, "edges": [[1, 3], [2, 3], [1, 2]], "draft": None, "brute": [1, 2]} and total_tests == 600, f"first mismatch: test 2, [[1, 3], [2, 3], [1, 2]]: draft None vs [1, 2] ({first})")
check(all(p["bad"] > 0 for p in per_size), f"the draft fails at every size ({[p['bad'] for p in per_size]})")
ffix, per_fix, _ = run_harness(fixed)
check(ffix is None and all(p["bad"] == 0 for p in per_fix), "the fix never disagrees with the brute force")
rng = random.Random(7)
for _ in range(3000):
    e_ = rand_684(rng, rng.randint(3, 14))
    check(fixed(e_) == oracle_remove(e_), f"the fix == the oracle on {e_}")
# every 3-node input: the draft fails exactly on the orders that re-point a non-root
tri = [list(p) for p in itertools.permutations([[1, 2], [1, 3], [2, 3]])]
tri_fail = [p for p in tri if draft(p) != oracle_remove(p)]
check(len(tri_fail) == 2 and [[1, 3], [2, 3], [1, 2]] in tri_fail, f"of the 6 orders of the triangle, the draft fails 2 ({tri_fail})")


def draft_trace(edges):
    parent = list(range(len(edges) + 1))

    def find(x):
        while parent[x] != x:
            x = parent[x]
        return x

    log = []
    for a, b in edges:
        ra, rb = find(a), find(b)
        if ra == rb:
            log.append({"a": a, "b": b, "k": "same", "parent": parent[1:]})
            return log, [a, b]
        was_root = parent[b] == b
        old = parent[b]
        parent[b] = a
        log.append({"a": a, "b": b, "k": "hang", "bWasRoot": was_root, "old": old, "parent": parent[1:], "roots": [find(v) for v in range(1, len(edges) + 1)]})
    return log, None


DTR, dres = draft_trace(first["edges"])
dshort = [(x["a"], x["b"], x["k"], x.get("bWasRoot"), x.get("old"), x["parent"]) for x in DTR]
check(dshort == [(1, 3, "hang", True, 3, [1, 2, 1]), (2, 3, "hang", False, 1, [1, 2, 2]), (1, 2, "hang", True, 2, [1, 1, 2])] and dres is None, f"draft trace: 3 under 1; 3 re-pointed from 1 to 2 (node 1 cut off); [1, 2]: roots 1 != 2 ({dshort})")
check(DTR[1]["roots"] == [1, 2, 2], "after [2, 3]: node 1 is alone, 3 hangs under 2")
# the fix on the same input: [1, 3] hangs 3 under 1; [2, 3] hangs 3's root 1 under 2; [1, 2] finds root 2 twice


def fixed_trace(edges):
    parent = list(range(len(edges) + 1))

    def find(x):
        while parent[x] != x:
            x = parent[x]
        return x

    log = []
    for a, b in edges:
        ra, rb = find(a), find(b)
        if ra == rb:
            log.append({"a": a, "b": b, "k": "same", "root": ra, "parent": parent[1:]})
            return log, [a, b]
        parent[rb] = ra
        log.append({"a": a, "b": b, "k": "link", "child": rb, "root": ra, "parent": parent[1:]})
    return log, None


FTR, fres = fixed_trace(first["edges"])
fshort = [(x["k"], x.get("child"), x["root"], x["parent"]) for x in FTR]
check(fshort == [("link", 3, 1, [1, 2, 1]), ("link", 1, 2, [2, 2, 1]), ("same", None, 2, [2, 2, 1])] and fres == [1, 2], f"fixed trace: 3 under 1; root 1 under 2; [1, 2]: same root 2 ({fshort})")
# the LC examples only ever hung nodes that were still roots
for e_, _ in LC684_EX:
    tr_, _ = draft_trace(e_)
    check(all(x["bWasRoot"] for x in tr_ if x["k"] == "hang"), f"example {e_}: every node the draft hung was still a root")
# cp4: only D explains it
CP4 = cps["cp4"]
sorted_first = sorted(first["edges"])
cp4_ok = {
    "A": not cycle_nodes(first["edges"]),
    "B": False,
    "C": draft(sorted_first) == oracle_remove(first["edges"]),
    "D": DTR[1]["old"] == 1 and DTR[1]["parent"][2] == 2 and DTR[1]["roots"][0] == 1 and fixed(first["edges"]) == [1, 2],
}
# B: the draft's find always stops at a node that is its own parent (a root of the draft's own forest)
p_ = [0, 1, 2, 2]  # parent array after [1, 3], [2, 3] (index 0 unused)


def find_b(x):
    while p_[x] != x:
        x = p_[x]
    return x


cp4_ok["B"] = not all(p_[find_b(v)] == find_b(v) for v in (1, 2, 3))
check(draft(sorted_first) == [2, 3], "sorted, the draft returns [2, 3] -- still not the last cycle edge of the input")
check(cp4_ok == {"A": False, "B": False, "C": False, "D": True} and CP4["answer"] == 3, f"cp4: only D explains it ({cp4_ok})")
check(CP4["prompt"].startswith("find_redundant_connection([[1, 3], [2, 3], [1, 2]]): the draft returns None, the brute force [1, 2]"), "cp4 prompt = the failing test")
cp4_code = "\n".join(l[4:] for l in DRAFT.split("\n")[8:12])
check(CP4["code"].replace("    ", "", 0) and [l.split("#")[0].rstrip() for l in CP4["code"].split("\n")] == [l.split("#")[0].rstrip() for l in cp4_code.split("\n")], "cp4 card code = the draft's loop (comments aside)")
check("all 600 tests pass" in CP4["explain"] and "parent[find(b)] = find(a)" in CP4["explain"], "cp4 explanation")
DRAFT_LINES = {"find": [line_of(DRAFT, "def find(x):"), line_of(DRAFT, "return x")], "same": [line_of(DRAFT, "if find(a) == find(b):"), line_of(DRAFT, "return [a, b]")], "hang": line_of(DRAFT, "parent[b] = a")}
check(DRAFT_LINES == {"find": [4, 7], "same": [10, 11], "hang": 12} and len(DRAFT.split("\n")) == 12, f"draft.py line map {DRAFT_LINES}")
STRESS_CODE = GEN + "\n\n" + HARNESS
ST_LINES = {"gen": [1, len(GEN.split("\n"))], "sizes": line_of(STRESS_CODE, "for n in range(3, 9):"), "hundred": line_of(STRESS_CODE, "for _ in range(100):"), "oracle": line_of(STRESS_CODE, "if fast(edges) != brute(edges):")}
check(ST_LINES == {"gen": [1, 9], "sizes": 13, "hundred": 14, "oracle": 17} and len(STRESS_CODE.split("\n")) == 19, f"stress.py line map {ST_LINES}")
out["stress"] = {
    "draft": DRAFT,
    "fixLine": FIX_LINE,
    "stressCode": STRESS_CODE,
    "seed": SEED,
    "first": first,
    "perSize": per_size,
    "total": total_tests,
    "trace": DTR,
    "fixedTrace": FTR,
    "draftLines": DRAFT_LINES,
    "stressLines": ST_LINES,
}


# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30; height = 66 + lines*fs*1.55 + 28
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


WIDTHS = {
    "brute": (BRUTE, 20, 880),
    "uf": (UF_MIN, 24, 920),
    "dsu": (DSU, 21, 860),
    "use684": (USE684, 21, 760),
    "kruskal": (KRUSKAL, 21, 880),
    "draft": (DRAFT, 22, 860),
    "stress": (STRESS_CODE, 20, 800),
}
for name, (code, fs, w) in WIDTHS.items():
    ok_, longest = fits(code, fs, w)
    check(ok_, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")
    h = 66 + len(code.split("\n")) * fs * 1.55 + 28
    check(262 + h <= 946, f"{name} listing ({len(code.split(chr(10)))} lines at {fs}px) ends above the key chip (y {262 + h:.0f})")
out["widths"] = {k_: {"fs": v[1], "w": v[2]} for k_, v in WIDTHS.items()}

# --------------------------------------------------------------------------------------------------
# 07 · OUTRO -- pattern card, checkpoints, matches, problems.ts / problems.js, narration numbers
# --------------------------------------------------------------------------------------------------
tpl = script["patternCard"]["template"]
lines = tpl.split("\n")
longest_tpl = max(map(len, lines))
tpl_fs = max(17, min(26, math.floor(800 / (0.6 * longest_tpl))))
check(len(lines) == 13 and tpl_fs == 24 and len(lines) * tpl_fs * 1.55 <= 502, f"pattern card template: {len(lines)} lines at {tpl_fs}px fit the card (longest {longest_tpl} chars)")
TPL_FN = "def solve(edges):\n    n = len(edges)\n    parent, size = list(range(n + 1)), [1] * (n + 1)\n" + "\n".join("    " + l for l in lines) + "\n    for a, b in edges:\n        if not union(a, b):\n            return [a, b]"
solve = load(TPL_FN, "solve")
rng = random.Random(8)
for _ in range(2000):
    e_ = rand_684(rng, rng.randint(3, 14))
    check(solve(e_) == oracle_remove(e_), "the card's template solves LC 684 (the first union that fails)")
check(all(len(r) <= 46 for r in script["patternCard"]["rules"]), "pattern card rules stay short (<= 46 chars)")
# the card's find / union are the class's methods without "self."
dsu_body = "\n".join(l[4:] for l in DSU.split("\n")[4:] if l.strip())
norm = lambda s: [re.sub(r"\s+#.*$", "", l).replace("self.", "").replace("(self, ", "(").rstrip() for l in s.split("\n") if l.strip()]
check(norm(dsu_body) == norm(tpl), "the card's template = dsu.py's find and union (without self)")
MATCHES = [547, 684, 1319, 990, 721, 1584, 947]
check(script["matches"] == MATCHES, "matches as specified")
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3", "cp4")) == "CABD", "answer letters C, A, B, D (all different)")
for c in ("cp1", "cp2", "cp3", "cp4"):
    check(len(cps[c]["options"]) == 4 and len(set(cps[c]["options"])) == 4, f"{c}: 4 distinct options")
check(cps["cp1"]["kind"] == "prequestion" and all(cps[c]["kind"] == "mcq" for c in ("cp2", "cp3", "cp4")), "1 pre-question + 3 graded checkpoints")
FC = script["flashcards"]
check(len(FC) == 6, "6 flashcards")
check("exactly one cycle" in FC[0]["a"] and "at most 1,000 searches of about 4,000 steps, 4·10⁶ in all" in FC[0]["a"], "flashcard 1 numbers")
check("returns False when they are already the same root" in FC[1]["a"], "flashcard 2")
check("last cycle edge in the input" in FC[2]["a"], "flashcard 3")
check("at most 9 times within 1,000 nodes (2¹⁰ = 1,024 > 1,000)" in FC[3]["a"], "flashcard 4 numbers")
check("exactly n − 1" in FC[4]["a"] and "1,000 points make 499,500 edges" in FC[4]["a"] and "about 10⁷ steps" in FC[4]["a"], "flashcard 5 numbers")
check("Test 2 of 600, three nodes: [[1, 3], [2, 3], [1, 2]]: draft None, brute force [1, 2]" in FC[5]["a"] and "all 600 pass" in FC[5]["a"], "flashcard 6 numbers")
OBJ = script["objectives"]
check("at most 1,000 searches of about 4,000 steps, 4·10⁶ in all" in OBJ[0] and "at most 9 levels in 1,000 nodes" in OBJ[2] and "LC 547, 1319" in OBJ[3] and "LC 1584" in OBJ[3], "objectives numbers")
# problems.ts and the site bank carry the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT_P = {
    547: ("Number of Provinces", "Medium", 1400, "number-of-provinces", "Graph", "ep12"),
    684: ("Redundant Connection", "Medium", 1500, "redundant-connection", "Union-Find", "ep14"),
    1319: ("Number of Operations to Make Network Connected", "Medium", 1650, "number-of-operations-to-make-network-connected", "Union-Find", "ep14"),
    990: ("Satisfiability of Equality Equations", "Medium", 1650, "satisfiability-of-equality-equations", "Union-Find", "ep14"),
    721: ("Accounts Merge", "Medium", 1700, "accounts-merge", "Union-Find", "ep14"),
    1584: ("Min Cost to Connect All Points", "Medium", 1850, "min-cost-to-connect-all-points", "Union-Find", "ep14"),
    947: ("Most Stones Removed with Same Row or Column", "Medium", 2050, "most-stones-removed-with-same-row-or-column", "Union-Find", "ep14"),
}
check(list(WANT_P) == MATCHES and [WANT_P[i][2] for i in MATCHES] == sorted(WANT_P[i][2] for i in MATCHES), "matches are in rating order")
check(script["ratingBand"] == [WANT_P[547][2], WANT_P[947][2]], "rating band = the easiest and the hardest match")
# zerotrac's public contest ratings (github.com/zerotrac/leetcode_problem_rating, ratings.txt, fetched 2026-12-05),
# rounded to the nearest 50 like the bank (802: 1962 -> 1950, 1462: 1693 -> 1700, 2115: 1679 -> 1700); 684 and 721
# predate the contests zerotrac rates, so theirs are estimates (684 next to 207's 1500, 721 between 990 and 1584)
ZEROTRAC = {1319: 1633.14, 990: 1638.01, 1584: 1857.64, 947: 2034.68}
for pid, z in ZEROTRAC.items():
    check(WANT_P[pid][2] == 50 * round(z / 50), f"#{pid}: zerotrac {z} rounds to {50 * round(z / 50)}")
for pid, (title, diff, rating, _, _, _) in WANT_P.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
NODEJS = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify({p:OPT_DATA.problems,f:OPT_DATA.patternFamilies}))"
try:
    J = json.loads(subprocess.check_output(["node", "-e", NODEJS, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))
    BANK = {p["id"]: p for p in J["p"]}
    for pid, (title, diff, rating, slug, pfx, ep) in WANT_P.items():
        p = BANK.get(pid)
        check(bool(p) and (p["title"], p["difficulty"], p["rating"], p["topic"], p.get("episode"), p["slug"]) == (title, diff, rating, script["topic"], ep, slug), f"problems.js #{pid} = {title} / {diff} / {rating} / {script['topic']} / {ep} / {slug}")
        check(bool(p) and len(p["hints"]) == 3 and p["insight"] and p["hook"] and p["pattern"].startswith(pfx), f"#{pid}: hook, 3 hints, insight, a {pfx}… pattern")
    fam = [f for f in J["f"] if f["id"] == "union-find"]
    check(len(fam) == 1 and fam[0]["prefixes"] == ["Union-Find"] and len(fam[0]["confusable"]) == 3 and all(c in {f["id"] for f in J["f"]} for c in fam[0]["confusable"]), "pattern family 'union-find' exists (prefix Union-Find, 3 existing confusables)")
    check(all(len(f["confusable"]) == 3 for f in J["f"]), "every family has exactly 3 confusables")
    check(sorted(p["id"] for p in BANK.values() if p.get("episode") == "ep14") == sorted(m for m in MATCHES if m != 547), "the bank's ep14 problems are exactly the 6 new matches (547 stays in ep12)")
    check(len(BANK) == len(J["p"]), "no duplicate problem ids in the bank")
    check("Union-find works too" in BANK[547]["hints"][1], "547's hint 2 already points at union-find")
except FileNotFoundError:
    check(False, "node is needed to read site/data/problems.js")
# the narration's spoken numbers come from the computations above
beats = {}
for sc in script["scenes"]:
    for b_ in sc["beats"]:
        beats[(sc["id"], b_["id"])] = b_.get("say", "")
        if b_.get("key"):
            check(b_["key"] in b_.get("say", ""), f"key {sc['id']}.{b_['id']} {b_['key']!r} is verbatim")
SAYS = {
    ("open", "c"): ["LeetCode six eighty-four: Redundant Connection", "the one that comes last in the input"],
    ("open", "e"): ["Up to a thousand nodes, with exactly as many edges", "n minus one, so there's exactly one cycle", "about four thousand steps"],
    ("open", "f"): ["At most a thousand searches: four million steps.", "That passes, so keep it as your oracle", "half a million times"],
    ("small", "a"): ["Six nodes, six edges"],
    ("small", "b"): ["C: four-five.", "one cycle, one through five", "any of its five edges", "four-five comes last", "Removing five-six cuts node six off"],
    ("small", "d"): ["hang two under one", "four under three", "two's root is one", "three under one", "five joins", "four climbs to three, then to one", "Five's root is one, too"],
    ("prove", "b"): ["a chain almost a thousand levels deep"],
    ("prove", "c"): ["double only nine times before passing a thousand", "more than nine steps below its root"],
    ("prove", "d"): ["at most eighteen thousand steps", "four million"],
    ("template", "e"): ["Twenty.", "Three, four, and four.", "all three sevens", "nine reaches the last point", "The four cheapest edges give eighteen", "half a million edges", "about ten million steps"],
    ("stress", "b"): ["three to eight nodes", "a hundred per size"],
    ("stress", "c"): ["test two: three nodes", "Edges one-three, two-three, then one-two", "The brute force says one-two"],
    ("stress", "d"): ["all six hundred tests pass"],
    ("stress", "e"): ["Three nodes were enough"],
    ("outro", "c"): ["Seven matches", "Number of Provinces at about fourteen hundred", "Most Stones Removed at about twenty fifty"],
}
for k_, phrases in SAYS.items():
    for ph in phrases:
        check(ph in beats[k_], f"narration {k_[0]}.{k_[1]} says {ph!r}")
check(round(BOUND / 1e6) == 4 and SEARCH < 4000 + 50 and KRUSKAL_Q // 1000 == 499, "spoken: four thousand, four million, half a million")
check(CHAIN_DEPTH == 999 and LOG_DEPTH == 9 and UF_STEPS == 18000, "spoken: almost a thousand levels, nine, eighteen thousand")
check(MST == 20 and CHEAP4 == 18 and [s["cost"] for s in KR_STEPS[:3]] == [3, 4, 4] and round(SORT_STEPS / 1e6) in (9, 10), "spoken: twenty, three-four-four, eighteen, about ten million")
check(first["test"] == 2 and first["n"] == 3 and total_tests == 600 and [p["n"] for p in per_size] == list(range(3, 9)), "spoken: test two, three nodes, six hundred tests, sizes 3 to 8")
check(WANT_P[547][2] == 1400 and WANT_P[947][2] == 2050 and len(MATCHES) == 7, "outro: 'about fourteen hundred' (#547) ... 'about twenty fifty' (#947)")
# every T.word phrase in scenes.tsx is verbatim in its beat
SC = (HERE / "scenes.tsx").read_text(encoding="utf-8") if (HERE / "scenes.tsx").exists() else ""
nword = 0
for sidn, chunk in re.findall(r"/\* @scene (\w+) \*/(.*?)/\* @end \*/", SC, re.S):
    for bid, phrase in re.findall(r'T\.word\("(\w+)",\s*"([^"]+)"', chunk):
        nword += 1
        check(phrase in beats.get((sidn, bid), ""), f"T.word {sidn}.{bid} {phrase!r} is verbatim in its say")
out["outro"] = {"tWordPhrases": nword, "tplFs": tpl_fs}

# --------------------------------------------------------------------------------------------------
(HERE / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"open: one search {SEARCH:,} steps | brute <= {BOUND:,} (star {steps_s:,}) ≈ {BRUTE_SEC} s | Kruskal questions {KRUSKAL_Q:,}")
print(f"small: answer {ANS6}, cycle {sorted(CYC6)} | trace {[(s['a'], s['b'], s['k']) for s in TRACE6]}")
print(f"prove: chain {CHAIN_DEPTH} levels, by size <= {LOG_DEPTH}, union-find <= {UF_STEPS:,} steps (worst measured hops {worst_hops}) vs {BOUND:,}")
print(f"template: Kruskal {MST} (cheap4 {CHEAP4}, star {STAR_B}, walk {walk}) | sort {SORT_STEPS:,.0f} | search per edge {SPE_STEPS:,}")
print("stress:", first, [p["bad"] for p in per_size], "| cp4", cp4_ok)
print("T.word phrases checked:", nword)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
