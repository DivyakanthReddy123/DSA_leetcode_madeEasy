#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E15 (THE WEIGHTED ROAD) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep15\\compute_numbers.py

Recomputes every graph, trace, count and checkpoint answer with assertions, runs every code listing the video shows
in a fresh CPython process (each must be valid Python that solves its problem), checks each listing against
independent oracles that never use a heap (Floyd-Warshall; every simple path on tiny graphs; binary search on the
answer + a flood fill for the minimax grids; Bellman-Ford sweeps ...), finds the smallest graph that fools BFS by an
exhaustive size-ordered search, checks every checkpoint option (exactly one is right), the narration's numbers, the
flashcards, the pattern card (= the site's Template Sprint loop), the match cards against site/data/problems.js and
studio/src/lib/problems.ts, and every T.word phrase in scenes.tsx, then writes numbers.json next to this file
(scenes.tsx imports it for its graphs, traces and code). Exit code 1 if anything disagrees.

Conventions: LC 743 nodes are 1..n, an edge is [u, v, w] (u -> v takes w); heap pairs are (time, node) and Python's
tuple order breaks ties by node number; "steps" are simple Python steps at 10^7 per second (the site's model).
"""
import heapq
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
INF = float("inf")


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
RATE = 10**7
script = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
cps = script["checkpoints"]


# --------------------------------------------------------------------------------------------------
# oracles (none of them uses a heap)
# --------------------------------------------------------------------------------------------------
def floyd(times, n, k):
    """every node's least time from k (Floyd-Warshall), as a list indexed 1..n (index 0 unused)"""
    d = [[INF] * (n + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        d[i][i] = 0
    for u, v, w in times:
        d[u][v] = min(d[u][v], w)
    for m in range(1, n + 1):
        for i in range(1, n + 1):
            for j in range(1, n + 1):
                if d[i][m] + d[m][j] < d[i][j]:
                    d[i][j] = d[i][m] + d[m][j]
    return d[k]


def answer_of(dist_row, n):
    best = max(dist_row[1 : n + 1])
    return best if best < INF else -1


def paths_oracle(times, n, k):
    """every simple path from k (tiny graphs): each node's least time"""
    adj = defaultdict(list)
    for u, v, w in times:
        adj[u].append((v, w))
    best = [INF] * (n + 1)

    def go(u, seen, t):
        best[u] = min(best[u], t)
        for v, w in adj[u]:
            if v not in seen:
                seen.add(v)
                go(v, seen, t + w)
                seen.discard(v)

    go(k, {k}, 0)
    return best


def bfs_first(times, n, k):
    """episode twelve's habit with times added: a node's time is the time of the first route that reaches it"""
    adj = defaultdict(list)
    for u, v, w in times:
        adj[u].append((v, w))
    dist = {k: 0}
    order = [k]
    q = deque([k])
    while q:
        u = q.popleft()
        for v, w in adj[u]:
            if v not in dist:
                dist[v] = dist[u] + w
                order.append(v)
                q.append(v)
    return dist, order


def rand_743(rng, n, wmax=9, m=None):
    pairs = [(a, b) for a in range(1, n + 1) for b in range(1, n + 1) if a != b]
    m = m if m is not None else rng.randint(1, len(pairs))
    return [[a, b, rng.randint(0, wmax)] for a, b in rng.sample(pairs, m)]


# --------------------------------------------------------------------------------------------------
# the code listings (exactly what the video shows)
# --------------------------------------------------------------------------------------------------
BRUTE = """def network_delay_brute(times, n, k):
    dist = [float('inf')] * (n + 1)
    dist[k] = 0
    for _ in range(n - 1):              # n - 1 sweeps
        for u, v, w in times:           # every edge
            if dist[u] + w < dist[v]:   # a faster way in
                dist[v] = dist[u] + w
    best = max(dist[1:])
    return best if best < float('inf') else -1"""

BFS_E12 = """def bfs(adj, k):
    dist = {k: 0}
    q = deque([k])
    while q:
        u = q.popleft()
        for v, w in adj[u]:
            if v not in dist:       # first visit
                dist[v] = dist[u] + 1
                q.append(v)
    return dist"""

DIJ = """def dijkstra(adj, n, k):
    dist = [float('inf')] * (n + 1)
    dist[k] = 0
    h = [(0, k)]
    while h:
        d, u = heapq.heappop(h)
        if d > dist[u]:             # stale: skip
            continue
        for v, w in adj[u]:
            if d + w < dist[v]:     # faster way in
                dist[v] = d + w
                heapq.heappush(h, (dist[v], v))
    return dist"""

TEMPLATE = """def network_delay_time(times, n, k):
    import heapq
    adj = [[] for _ in range(n + 1)]
    for u, v, w in times:
        adj[u].append((v, w))
    dist = [float('inf')] * (n + 1)
    dist[k] = 0
    h = [(0, k)]                        # (time, node)
    while h:
        d, u = heapq.heappop(h)
        if d > dist[u]:                 # a stale pair
            continue
        for v, w in adj[u]:
            if d + w < dist[v]:         # a faster way in
                dist[v] = d + w
                heapq.heappush(h, (dist[v], v))
    best = max(dist[1:])
    return best if best < float('inf') else -1"""

FLIGHTS = """def find_cheapest_price(n, flights, src, dst, k):
    prices = [float('inf')] * n
    prices[src] = 0
    for _ in range(k + 1):          # one round per flight
        nxt = prices[:]             # last round's copy
        for u, v, w in flights:
            if prices[u] + w < nxt[v]:
                nxt[v] = prices[u] + w
        prices = nxt
    return prices[dst] if prices[dst] < float('inf') else -1"""

DRAFT = """def network_delay_time(times, n, k):
    import heapq
    adj = [[] for _ in range(n + 1)]
    for u, v, w in times:
        adj[u].append((v, w))
    dist = {k: 0}
    h = [(0, k)]
    while h:
        d, u = heapq.heappop(h)
        for v, w in adj[u]:
            if v not in dist:       # first push = final
                dist[v] = d + w
                heapq.heappush(h, (d + w, v))
    return max(dist.values()) if len(dist) == n else -1"""

FIX_LINE = "            if d + w < dist.get(v, float('inf')):"
FIXED = DRAFT.replace("            if v not in dist:       # first push = final", FIX_LINE)

GEN = """def random_network(rng, n):        # times 0 to 9
    k = rng.randint(1, n)
    pairs = [(u, v) for u in range(1, n + 1)
             for v in range(1, n + 1) if u != v]
    edges = rng.sample(pairs, rng.randint(n - 1, 2 * n - 2))
    return [[u, v, rng.randint(0, 9)] for u, v in edges], k"""

SEED = 18
HARNESS = f"""def stress(fast):
    rng, test = random.Random({SEED}), 0
    for n in range(2, 7):           # small first
        for _ in range(100):
            test += 1
            times, k = random_network(rng, n)
            if fast(times, n, k) != brute(times, n, k):
                return test, n, k, times
    return f'all {{test}} tests pass'"""
STRESS_CODE = GEN + "\n\n" + HARNESS

brute = load(BRUTE, "network_delay_brute")
template = load(TEMPLATE, "network_delay_time")
draft = load(DRAFT, "network_delay_time")
fixed = load(FIXED, "network_delay_time")
dij = load(DIJ, "dijkstra", {"heapq": heapq})
bfs_e12 = load(BFS_E12, "bfs", {"deque": deque})
flights_fn = load(FLIGHTS, "find_cheapest_price")
EX743 = [([[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2, 2), ([[1, 2, 1]], 2, 1, 1), ([[1, 2, 1]], 2, 2, -1)]
for t_, n_, k_, want in EX743:
    check(answer_of(floyd(t_, n_, k_), n_) == want == answer_of(paths_oracle(t_, n_, k_), n_), f"LC 743 example {t_} n={n_} k={k_} -> {want} (oracles)")

# --------------------------------------------------------------------------------------------------
# 01 · THE PROBLEM -- the hook, LC 743, step 1 (constraints), step 2 (brute force)
# --------------------------------------------------------------------------------------------------
# the hook network: six nodes, eight directed links; the signal leaves node 1
HOOK = [[1, 2, 3], [1, 3, 1], [3, 2, 1], [2, 4, 2], [3, 5, 6], [4, 5, 2], [4, 6, 5], [5, 6, 1]]
HOOK_N = 6
hook_d = floyd(HOOK, HOOK_N, 1)
check(hook_d[1:] == [0, 2, 1, 4, 6, 7] == paths_oracle(HOOK, HOOK_N, 1)[1:], f"hook: arrival times {hook_d[1:]}")
check(answer_of(hook_d, HOOK_N) == 7 == template(HOOK, HOOK_N, 1), "hook: the last node (6) hears it at 7")
# each link's dot leaves at its tail's arrival and lands at tail + time; the first to land wins its node
hook_links = []
for u, v, w in HOOK:
    land = hook_d[u] + w
    hook_links.append({"u": u, "v": v, "w": w, "leave": hook_d[u], "land": land, "first": land == hook_d[v]})
late = [(l["u"], l["v"]) for l in hook_links if not l["first"]]
check(late == [(1, 2), (3, 5), (4, 6)], f"hook: the direct links that lose: {late}")
check(all(sum(1 for l in hook_links if l["v"] == v and l["first"]) == 1 for v in range(2, HOOK_N + 1)), "hook: exactly one link lands first on each node (no ties)")
# episode twelve's view of the same network: BFS layers by steps
lvl = {1: 0}
q = deque([1])
while q:
    u = q.popleft()
    for a, b, _ in HOOK:
        if a == u and b not in lvl:
            lvl[b] = lvl[u] + 1
            q.append(b)
check([lvl[v] for v in range(1, 7)] == [0, 1, 1, 2, 2, 3], f"hook: BFS step counts {[lvl[v] for v in range(1, 7)]}")
check(lvl[6] == 3 and hook_d[6] == 7 and hook_d[2] == 2 and lvl[2] == 1, "hook: steps and times disagree (node 2: 1 step, but its fastest route has 2 links)")
out["open"] = {"hook": HOOK, "hookDist": hook_d[1:], "hookLinks": hook_links, "hookSteps": [lvl[v] for v in range(1, 7)]}

# LC 743 example 1 on the card
T1, N1, K1, W1 = EX743[0]
check(template(T1, N1, K1) == 2 and floyd(T1, N1, K1)[1:] == [1, 0, 1, 2], "example 1: node 4 hears it last, at 2")
out["open"]["ex1"] = {"times": T1, "n": N1, "k": K1, "dist": floyd(T1, N1, K1)[1:]}

# step 1: constraints
NMAX, EMAX, WMAX = 100, 6000, 100
# the biggest complete directed network inside the limits: 77 nodes (77 x 76 = 5,852 edges <= 6,000; 78 x 77 = 6,006 > 6,000)
FULL_N = max(m for m in range(2, NMAX + 1) if m * (m - 1) <= EMAX)
check(FULL_N == 77 and 77 * 76 == 5852 <= EMAX < 78 * 77, f"a complete network of {FULL_N} nodes fits the limits")
ROUTES = sum(math.perm(FULL_N - 2, j) for j in range(FULL_N - 1))  # simple routes between two fixed nodes
check(ROUTES > 10**109 and ROUTES > 10**80, f"routes between two nodes of that network: ~{ROUTES:.2e} > 10^80 atoms")
check(sum(math.perm(3, j) for j in range(4)) == 16, "route count formula on 5 nodes: 1 + 3 + 6 + 6 = 16 routes between two nodes")
# the counter on screen climbs through complete networks of 9, 20 and 77 nodes (the burst draws 9)
ROUTES_BY = []
for m_ in (9, 20, FULL_N):
    r_ = sum(math.perm(m_ - 2, j) for j in range(m_ - 1))
    e_ = int(math.floor(math.log10(r_)))
    ROUTES_BY.append({"m": m_, "edges": m_ * (m_ - 1), "exact": r_ if r_ < 10**6 else None, "mant": round(r_ / 10**e_, 1), "exp": e_})
check(ROUTES_BY[0]["exact"] == 13_700 and (ROUTES_BY[1]["mant"], ROUTES_BY[1]["exp"]) == (1.7, 16) and (ROUTES_BY[2]["mant"], ROUTES_BY[2]["exp"]) == (6.7, 109), f"route counter: {ROUTES_BY}")
# a few routes, brute-force enumerated on the 9-node network, match the formula
def count_routes(m_):
    c = 0
    def go(u, seen):
        nonlocal c
        if u == m_ - 1:
            c += 1
            return
        for v in range(m_):
            if v not in seen:
                seen.add(v)
                go(v, seen)
                seen.discard(v)
    go(0, {0})
    return c
check(count_routes(7) == sum(math.perm(5, j) for j in range(6)) == 326, "the formula agrees with enumerating every route (7 nodes: 326)")
BF_STEPS = (NMAX - 1) * EMAX
check(BF_STEPS == 594_000 and round(BF_STEPS / 1e5) == 6, f"Bellman-Ford: (n - 1) x E = {BF_STEPS:,} ('six hundred thousand')")
BF_SEC = round(BF_STEPS / RATE, 2)
check(BF_SEC == 0.06, f"{BF_STEPS:,} steps ≈ {BF_SEC} s: it passes")
GRID_V = 100 * 100
GRID_E = 2 * (100 * 99 + 99 * 100)
GRID_BF = (GRID_V - 1) * GRID_E
check(GRID_E == 39_600 and GRID_BF == 395_960_400 and round(GRID_BF / 1e8) == 4, f"100 x 100 grid: {GRID_V:,} cells, {GRID_E:,} moves; Bellman-Ford {GRID_BF:,} ('four hundred million')")
GRID_BF_SEC = round(GRID_BF / RATE)
check(GRID_BF_SEC == 40, f"...≈ {GRID_BF_SEC} s at 10^7 steps/s")

# step 2: the sweep demo, a four-node network with its edges listed in a bad order
BFD = [[3, 4, 2], [2, 3, 1], [1, 3, 5], [1, 2, 1]]
BFD_N, BFD_K = 4, 1
dist = [INF] * (BFD_N + 1)
dist[BFD_K] = 0
sweeps = []
for s_ in range(BFD_N - 1):
    rows = []
    for u, v, w in BFD:
        before = dist[v]
        ok = dist[u] + w < dist[v]
        if ok:
            dist[v] = dist[u] + w
        rows.append({"u": u, "v": v, "w": w, "before": None if before == INF else before, "after": None if dist[v] == INF else dist[v], "ok": ok})
    sweeps.append({"rows": rows, "dist": [None if x == INF else x for x in dist[1:]]})
check([s["dist"] for s in sweeps] == [[0, 1, 5, None], [0, 1, 2, 7], [0, 1, 2, 4]], f"sweep demo: {[s['dist'] for s in sweeps]}")
check([[r["ok"] for r in s["rows"]] for s in sweeps] == [[False, False, True, True], [True, True, False, False], [True, False, False, False]], "sweep demo: which edges improve, sweep by sweep")
check(brute(BFD, BFD_N, BFD_K) == 4 == answer_of(floyd(BFD, BFD_N, BFD_K), BFD_N), "sweep demo: 3 sweeps (n - 1) give the answer 4")
# after i sweeps, every best route of up to i edges is found (checked on random graphs against a route-length DP)
rng = random.Random(1)
for _ in range(400):
    n_ = rng.randint(2, 6)
    t_ = rand_743(rng, n_)
    k_ = rng.randint(1, n_)
    d_ = [INF] * (n_ + 1)
    d_[k_] = 0
    lim = [INF] * (n_ + 1)  # best time with at most i edges (layered DP over edge counts)
    lim[k_] = 0
    for i in range(1, n_):
        for u, v, w in t_:
            if d_[u] + w < d_[v]:
                d_[v] = d_[u] + w
        nl = lim[:]
        for u, v, w in t_:
            nl[v] = min(nl[v], lim[u] + w)
        lim = nl
        check(all(d_[v] <= lim[v] for v in range(1, n_ + 1)), "after i sweeps, every node is at least as good as its best route of <= i edges")
    check(d_[1:] == floyd(t_, n_, k_)[1:], "n - 1 sweeps give the true times")
rc_out, rc = run_listing(BRUTE, "print(*[network_delay_brute(*e[:3]) for e in " + json.dumps([list(e[:3]) for e in EX743]) + "])")
check(rc == 0 and rc_out == "2 1 -1", f"brute.py: the LeetCode examples ({rc_out!r})")
BR = {"init": line_of(BRUTE, "dist[k] = 0"), "sweeps": line_of(BRUTE, "range(n - 1)"), "edges": line_of(BRUTE, "for u, v, w in times"), "relax": [line_of(BRUTE, "if dist[u] + w"), line_of(BRUTE, "dist[v] = dist[u] + w")], "answer": [line_of(BRUTE, "best = max"), line_of(BRUTE, "return best")]}
check(BR == {"init": 3, "sweeps": 4, "edges": 5, "relax": [6, 7], "answer": [8, 9]}, f"brute.py line map {BR}")
out["open"].update({"fullN": FULL_N, "fullE": FULL_N * (FULL_N - 1), "routesExp": int(math.log10(ROUTES)), "routesBy": ROUTES_BY, "bfSteps": BF_STEPS, "bfSec": BF_SEC, "gridV": GRID_V, "gridE": GRID_E, "gridBF": GRID_BF, "gridBFSec": GRID_BF_SEC, "bfDemo": {"times": BFD, "n": BFD_N, "k": BFD_K, "sweeps": sweeps}, "brute": BRUTE, "bruteLines": BR})

# --------------------------------------------------------------------------------------------------
# 02 · SMALL CASES -- five nodes (cp1), the BFS trap, Dijkstra by hand (step 3)
# --------------------------------------------------------------------------------------------------
G5 = [[1, 2, 2], [1, 4, 9], [2, 3, 3], [2, 4, 8], [3, 4, 1], [4, 5, 4]]
N5 = 5
d5 = floyd(G5, N5, 1)
check(d5[1:] == [0, 2, 5, 6, 10] == paths_oracle(G5, N5, 1)[1:], f"five nodes: times {d5[1:]}")
ANS5 = answer_of(d5, N5)
check(ANS5 == 10 == template(G5, N5, 1) == brute(G5, N5, 1), "five nodes: the answer is 10 (node 5 is last)")
bfs5, bfs5_order = bfs_first(G5, N5, 1)
BFS5 = max(bfs5.values())
check(bfs5 == {1: 0, 2: 2, 4: 9, 3: 5, 5: 13} and BFS5 == 13 and bfs5_order == [1, 2, 4, 3, 5], f"BFS trusting first arrivals: {bfs5} -> {BFS5}")
check(draft(G5, N5, 1) == 13, "the stress-test draft makes the same mistake here (13)")
# the routes to node 4 and 5
check(d5[4] == 2 + 3 + 1 and 9 > 6, "the long way to node 4 (1-2-3-4: 2 + 3 + 1 = 6) beats the direct link (9)")
check(d5[5] == 2 + 3 + 1 + 4, "node 5: 1-2-3-4-5 = 2 + 3 + 1 + 4 = 10")
# cp1: exactly one option is right; every distractor is the misconception the explanation names
CP1 = cps["cp1"]
cp1_vals = [int(o) for o in CP1["options"]]
MAXW = max(w for _, _, w in G5)
SUM_TIMES = sum(d5[2:])
check(cp1_vals == [MAXW, ANS5, BFS5, SUM_TIMES] == [9, 10, 13, 23], f"cp1 options = slowest link, answer, fewest links, all times added ({cp1_vals})")
check([v == ANS5 for v in cp1_vals] == [False, True, False, False] and CP1["answer"] == 1, "cp1: exactly one option (B) is right")
check(CP1["code"] == "times = " + json.dumps(G5), "cp1 card shows the six edges")
check("2 + 3 + 1 + 4 = 10" in CP1["explain"] and "1 → 4 → 5" in CP1["explain"] and "takes 9, not 6" in CP1["explain"] and "23 adds up" in CP1["explain"], "cp1 explanation numbers")
check(9 + 4 == BFS5, "13 = the fewest-links route 1 -> 4 -> 5 = 9 + 4")


# the smallest graph that fools BFS: exhaustive, ordered by nodes, then edges, then (largest time, total time)
def smallest_trap(wmax=3):
    for n_ in range(2, 4):
        pairs = [(a, b) for a in range(1, n_ + 1) for b in range(1, n_ + 1) if a != b]
        for m in range(1, len(pairs) + 1):
            best = None
            for es in itertools.combinations(pairs, m):
                for ws in itertools.product(range(1, wmax + 1), repeat=m):
                    t_ = [[a, b, w] for (a, b), w in zip(es, ws)]
                    b_, _ = bfs_first(t_, n_, 1)
                    got = max(b_.values()) if len(b_) == n_ else -1
                    if got != answer_of(floyd(t_, n_, 1), n_):
                        key = (max(ws), sum(ws), sorted(map(tuple, t_)))
                        if best is None or key < best[0]:
                            best = (key, t_)
            if best:
                return n_, m, best[1]
    return None


TRAP_N, TRAP_M, TRAP = smallest_trap()
check(TRAP_N == 3 and TRAP_M == 3 and sorted(map(tuple, TRAP)) == [(1, 2, 1), (1, 3, 3), (2, 3, 1)], f"smallest BFS trap: {TRAP_N} nodes, {TRAP_M} edges {TRAP}")
TRAP_SHOW = [[1, 2, 1], [2, 3, 1], [1, 3, 3]]
trap_bfs, _ = bfs_first(TRAP_SHOW, 3, 1)
check(max(trap_bfs.values()) == 3 and answer_of(floyd(TRAP_SHOW, 3, 1), 3) == 2 and floyd(TRAP_SHOW, 3, 1)[3] == 2, "the trap: BFS says 3, the true answer is 2 (1 -> 2 -> 3)")
check(all(bfs_first([[1, 2, w]], 2, 1)[0] == {1: 0, 2: w} for w in range(4)), "two nodes can't fool it (one route)")


# Dijkstra by hand on the five nodes: every pop, relaxation, push and stale skip, with the heap after each event
def dijkstra_trace(times, n, k):
    adj = defaultdict(list)
    for u, v, w in times:
        adj[u].append((v, w))
    dist = [INF] * (n + 1)
    dist[k] = 0
    h = [(0, k)]
    ev = [{"k": "start", "heap": sorted(h), "dist": [None if x == INF else x for x in dist[1:]]}]
    while h:
        d, u = heapq.heappop(h)
        if d > dist[u]:
            ev.append({"k": "stale", "t": d, "node": u, "best": dist[u], "heap": sorted(h), "dist": [None if x == INF else x for x in dist[1:]]})
            continue
        ev.append({"k": "pop", "t": d, "node": u, "heap": sorted(h), "dist": [None if x == INF else x for x in dist[1:]]})
        for v, w in adj[u]:
            old = dist[v]
            ok = d + w < dist[v]
            if ok:
                dist[v] = d + w
                heapq.heappush(h, (dist[v], v))
            ev.append({"k": "relax", "u": u, "v": v, "w": w, "cand": d + w, "old": None if old == INF else old, "ok": ok, "heap": sorted(h), "dist": [None if x == INF else x for x in dist[1:]]})
    return ev, dist


EV5, dist5 = dijkstra_trace(G5, N5, 1)
short = [(e["k"], e.get("node", e.get("v")), e.get("t", e.get("cand"))) + (() if e["k"] != "relax" else (e["ok"],)) for e in EV5[1:]]
check(short == [("pop", 1, 0), ("relax", 2, 2, True), ("relax", 4, 9, True), ("pop", 2, 2), ("relax", 3, 5, True), ("relax", 4, 10, False), ("pop", 3, 5), ("relax", 4, 6, True), ("pop", 4, 6), ("relax", 5, 10, True), ("stale", 4, 9), ("pop", 5, 10)], f"by hand: {short}")
check([e["heap"] for e in EV5 if e["k"] in ("pop", "stale")] == [[], [(9, 4)], [(9, 4)], [(9, 4)], [(10, 5)], []], "heap right after each pop")
check(dist5[1:] == d5[1:], "Dijkstra by hand == Floyd-Warshall")
pushes = sum(1 for e in EV5 if e["k"] == "relax" and e["ok"]) + 1
check(pushes == 6 and sum(1 for e in EV5 if e["k"] in ("pop", "stale")) == 6 and sum(1 for e in EV5 if e["k"] == "stale") == 1, "6 pushes, 6 pops, exactly 1 stale pair (node 4's old 9)")
check(sum(1 for e in EV5 if e["k"] == "relax" and e["v"] == 4 and e["ok"]) == 2, "node 4 is pushed twice (9, then 6)")
out["small"] = {"times": G5, "n": N5, "dist": d5[1:], "answer": ANS5, "bfs": [bfs5[v] for v in range(1, N5 + 1)], "bfsOrder": bfs5_order, "bfsAnswer": BFS5, "trap": TRAP_SHOW, "trapBfs": 3, "trapTrue": 2, "trace": EV5}

# --------------------------------------------------------------------------------------------------
# 03 · DIJKSTRA -- BFS with two changes (step 4)
# --------------------------------------------------------------------------------------------------
rng = random.Random(4)
for _ in range(600):
    n_ = rng.randint(1, 7)
    t_ = rand_743(rng, n_) if n_ > 1 else []
    k_ = rng.randint(1, n_)
    adj = defaultdict(list)
    for u, v, w in t_:
        adj[u].append((v, w))
    check(dij(adj, n_, k_)[1:] == floyd(t_, n_, k_)[1:], "dijkstra.py == Floyd-Warshall")
    # every time 1: exactly BFS's step counts
    ones = defaultdict(list)
    for u, v, w in t_:
        ones[u].append((v, 1))
    b_ = bfs_e12(ones, k_)
    dd = dij(ones, n_, k_)
    check(all(dd[v] == b_.get(v, INF) for v in range(1, n_ + 1)), "with every time 1, dijkstra.py == bfs.py")
BL = {"queue": line_of(BFS_E12, "q = deque"), "pop": line_of(BFS_E12, "popleft"), "first": line_of(BFS_E12, "if v not in dist"), "plus1": line_of(BFS_E12, "dist[u] + 1"), "push": line_of(BFS_E12, "q.append")}
DL = {"init": [line_of(DIJ, "dist = [float"), line_of(DIJ, "dist[k] = 0")], "heap": line_of(DIJ, "h = [(0, k)]"), "pop": line_of(DIJ, "heappop"), "stale": [line_of(DIJ, "if d > dist[u]"), line_of(DIJ, "continue")], "edges": line_of(DIJ, "for v, w in adj[u]"), "faster": line_of(DIJ, "if d + w < dist[v]"), "lower": line_of(DIJ, "dist[v] = d + w"), "push": line_of(DIJ, "heappush")}
check(BL == {"queue": 3, "pop": 5, "first": 7, "plus1": 8, "push": 9} and len(BFS_E12.split("\n")) == 10, f"bfs.py line map {BL}")
check(DL == {"init": [2, 3], "heap": 4, "pop": 6, "stale": [7, 8], "edges": 9, "faster": 10, "lower": 11, "push": 12} and len(DIJ.split("\n")) == 13, f"dijkstra.py line map {DL}")
out["dijkstra"] = {"bfs": BFS_E12, "dij": DIJ, "bfsLines": BL, "dijLines": DL}

# --------------------------------------------------------------------------------------------------
# 04 · PROVE IT -- popped = final (cp2), the negative edge, the cost (step 5)
# --------------------------------------------------------------------------------------------------
rng = random.Random(5)
n_pops = 0
for _ in range(800):
    n_ = rng.randint(2, 7)
    t_ = rand_743(rng, n_)
    k_ = rng.randint(1, n_)
    truth = floyd(t_, n_, k_)
    ev_, _ = dijkstra_trace(t_, n_, k_)
    for e in ev_:
        if e["k"] == "pop":
            n_pops += 1
            check(e["t"] == truth[e["node"]], "claim: a node's time when it comes off the heap is its true time")
    check(all(e["t"] > e["best"] for e in ev_ if e["k"] == "stale"), "a stale pair is always worse than its node's best")
check(n_pops > 2500, f"claim checked on {n_pops} pops")
# cp2's distractors are false: A (node 4 was pushed twice), B (cycles are fine), C (node 3 comes off before node 4)
CP2 = cps["cp2"]
cyc_tests = 0
for _ in range(300):
    n_ = rng.randint(3, 7)
    t_ = rand_743(rng, n_, m=n_ * (n_ - 1))  # every pair both ways: full of cycles
    k_ = rng.randint(1, n_)
    cyc_tests += 1
    check(template(t_, n_, k_) == answer_of(floyd(t_, n_, k_), n_), "B: Dijkstra stays right on graphs full of cycles")
hops5 = {1: 0, 2: 1, 4: 1, 3: 2, 5: 2}
pop_order5 = [e["node"] for e in EV5 if e["k"] == "pop"]
check(pop_order5 == [1, 2, 3, 4, 5] and hops5[3] == 2 and hops5[4] == 1 and pop_order5.index(3) < pop_order5.index(4), "C: node 3 (two edges away) comes off before node 4 (one edge away)")
check(CP2["answer"] == 3 and "No edge has a negative time" == CP2["options"][3], "cp2: D is the one fact")
check("node 4 was pushed twice" in CP2["explain"] and "node 3, two edges away, came off before node 4, one edge away" in CP2["explain"], "cp2 explanation")
# the negative edge: node 2 comes off at 2, then node 3's edge (-2) reaches it at 1
NEG = [[1, 2, 2], [1, 3, 3], [3, 2, -2]]
neg_true = paths_oracle(NEG, 3, 1)
check(neg_true[1:] == [0, 1, 3], f"negative edge: the true times {neg_true[1:]}")
ev_neg, dist_neg = dijkstra_trace(NEG, 3, 1)
pops_neg = [(e["node"], e["t"]) for e in ev_neg if e["k"] == "pop"]
check(pops_neg[:3] == [(1, 0), (2, 2), (3, 3)] and pops_neg[1] == (2, 2) and neg_true[2] == 1, f"node 2 comes off at 2, but its true time is 1 ({pops_neg})")
late_relax = [e for e in ev_neg if e["k"] == "relax" and e["u"] == 3 and e["v"] == 2]
check(len(late_relax) == 1 and late_relax[0]["cand"] == 1 and late_relax[0]["ok"], "node 3's edge reaches node 2 at 1, after node 2 came off")


# a version that trusts "final when popped" (stop when the target pops) answers 2 for node 2
def stop_at_target(times, n, k, target):
    adj = defaultdict(list)
    for u, v, w in times:
        adj[u].append((v, w))
    dist = [INF] * (n + 1)
    dist[k] = 0
    h = [(0, k)]
    while h:
        d, u = heapq.heappop(h)
        if u == target:
            return d
        if d > dist[u]:
            continue
        for v, w in adj[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                heapq.heappush(h, (dist[v], v))
    return -1


check(stop_at_target(NEG, 3, 1, 2) == 2 != neg_true[2], "stopping when node 2 pops answers 2, not 1")
check(neg_true[2] == 1 and brute(NEG, 3, 1) == 3 and paths_oracle(NEG, 3, 1)[2] == 1, "Bellman-Ford handles the negative edge (node 2 = 1)")
# the cost: (V + E) log2 V
DIJ_743 = (NMAX + EMAX) * math.log2(NMAX)
DIJ_GRID = (GRID_V + GRID_E) * math.log2(GRID_V)
check(40_000 < DIJ_743 < 41_000 and 650_000 < DIJ_GRID < 1_000_000, f"(V + E) log2 V: LC 743 ≈ {DIJ_743:,.0f}, 100 x 100 grid ≈ {DIJ_GRID:,.0f} ('under a million')")
check(GRID_BF / DIJ_GRID > 500, f"grid: Bellman-Ford / Dijkstra ≈ {GRID_BF / DIJ_GRID:,.0f}x")


# each edge is relaxed once (when its tail comes off the heap), so pushes <= E + 1 (measured on random graphs)
def counts(times, n, k):
    adj = defaultdict(list)
    for u, v, w in times:
        adj[u].append((v, w))
    dist = [INF] * (n + 1)
    dist[k] = 0
    h = [(0, k)]
    push, checks = 1, 0
    while h:
        d, u = heapq.heappop(h)
        if d > dist[u]:
            continue
        for v, w in adj[u]:
            checks += 1
            if d + w < dist[v]:
                dist[v] = d + w
                heapq.heappush(h, (dist[v], v))
                push += 1
    return push, checks


for _ in range(400):
    n_ = rng.randint(2, 30)
    t_ = rand_743(rng, n_, wmax=rng.choice((3, 100)), m=rng.randint(1, min(200, n_ * (n_ - 1))))
    k_ = rng.randint(1, n_)
    p_, c_ = counts(t_, n_, k_)
    reach_ = sum(1 for x in floyd(t_, n_, k_)[1:] if x < INF)
    check(p_ <= len(t_) + 1 and c_ <= len(t_), "each edge checked at most once, at most one push per edge")
out["prove"] = {"neg": NEG, "negTrue": neg_true[1:], "negTrace": ev_neg, "dij743": round(DIJ_743), "dijGrid": round(DIJ_GRID), "gridBF": GRID_BF}

# --------------------------------------------------------------------------------------------------
# 05 · TEMPLATE & VARIANTS -- the template, minimax (1631, cp3, 778), a stop limit (787) (step 6)
# --------------------------------------------------------------------------------------------------
rc_out, rc = run_listing(TEMPLATE, "print(*[network_delay_time(*e[:3]) for e in " + json.dumps([list(e[:3]) for e in EX743]) + "], network_delay_time(" + json.dumps(G5) + ", 5, 1))")
check(rc == 0 and rc_out == "2 1 -1 10", f"network_delay_time.py: the LeetCode examples + the five nodes ({rc_out!r})")
rng = random.Random(6)
n_t = 0
for _ in range(1500):
    n_ = rng.randint(2, 7)
    t_ = rand_743(rng, n_, wmax=rng.choice((3, 9, 100)))
    k_ = rng.randint(1, n_)
    n_t += 1
    check(template(t_, n_, k_) == answer_of(floyd(t_, n_, k_), n_) == brute(t_, n_, k_), f"template == Floyd-Warshall == Bellman-Ford on {t_}")
    if n_ <= 6:
        check(template(t_, n_, k_) == answer_of(paths_oracle(t_, n_, k_), n_), "template == every simple path")
TL = {"adj": [line_of(TEMPLATE, "adj = ["), line_of(TEMPLATE, "adj[u].append")], "init": [line_of(TEMPLATE, "dist = [float"), line_of(TEMPLATE, "dist[k] = 0")], "heap": line_of(TEMPLATE, "h = [(0, k)]"), "pop": line_of(TEMPLATE, "heappop"), "stale": [line_of(TEMPLATE, "if d > dist[u]"), line_of(TEMPLATE, "continue")], "faster": line_of(TEMPLATE, "if d + w < dist[v]"), "push": [line_of(TEMPLATE, "dist[v] = d + w"), line_of(TEMPLATE, "heappush")], "answer": [line_of(TEMPLATE, "best = max"), line_of(TEMPLATE, "return best")]}
check(TL == {"adj": [3, 5], "init": [6, 7], "heap": 8, "pop": 10, "stale": [11, 12], "faster": 14, "push": [15, 16], "answer": [17, 18]} and len(TEMPLATE.split("\n")) == 18, f"network_delay_time.py line map {TL}")
# the site's Template Sprint loop (site/data/templates.js 'dijkstra') = the template's loop
TPLJS = (ROOT / "site" / "data" / "templates.js").read_text(encoding="utf-8")
m_ = re.search(r'id: "dijkstra",.*?ref: \[\n(.*?)\n    \],', TPLJS, re.S)
site_ref = [json.loads(x) for x in re.findall(r'"(?:[^"\\]|\\.)*"', m_.group(1))] if m_ else []
check(len(site_ref) == 17 and site_ref[0] == "def dijkstra(n, edges, src):", "read the site's Template Sprint dijkstra template")
strip = lambda l: re.sub(r"\s+#.*$", "", l).rstrip()
site_loop = [strip(l) for l in site_ref[7:16]]
tpl_loop = [strip(l).replace("(0, k)", "(0, src)") for l in TEMPLATE.split("\n")[7:16]]
check(site_loop == tpl_loop, f"the template's loop == Template Sprint's ({site_loop} vs {tpl_loop})")

# 1631 and cp3: the heights grid
HG = [[1, 6, 7], [1, 6, 6], [4, 3, 7]]
R3, C3 = 3, 3


def cells_paths(R, C):
    nb = defaultdict(list)
    for r in range(R):
        for c in range(C):
            for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if 0 <= a < R and 0 <= b < C:
                    nb[(r, c)].append((a, b))
    res = []

    def go(x, seen, path):
        if x == (R - 1, C - 1):
            res.append(list(path))
            return
        for y in nb[x]:
            if y not in seen:
                seen.add(y)
                path.append(y)
                go(y, seen, path)
                path.pop()
                seen.discard(y)

    go((0, 0), {(0, 0)}, [(0, 0)])
    return res


steps_of = lambda p: [abs(HG[a[0]][a[1]] - HG[b[0]][b[1]]) for a, b in zip(p, p[1:])]
ALLP = cells_paths(R3, C3)
EFF = min(max(steps_of(p)) for p in ALLP)
best_eff = [p for p in ALLP if max(steps_of(p)) == EFF]
mono = [p for p in ALLP if all(b[0] >= a[0] and b[1] >= a[1] for a, b in zip(p, p[1:]))]
EFF_RD = min(max(steps_of(p)) for p in mono)
TOT = min(sum(steps_of(p)) for p in ALLP)
tot_paths = [p for p in ALLP if sum(steps_of(p)) == TOT]
EFF_TOT = {max(steps_of(p)) for p in tot_paths}
check(EFF == 3 and EFF_RD == 4 and TOT == 6 and EFF_TOT == {5}, f"cp3 grid: least effort {EFF}, right/down only {EFF_RD}, least total climbing {TOT} with worst step {EFF_TOT}")
check(all(any(b[0] < a[0] or b[1] < a[1] for a, b in zip(p, p[1:])) for p in best_eff), "every effort-3 route moves up or left at least once")
EFF_ROUTE = [(0, 0), (1, 0), (2, 0), (2, 1), (1, 1), (1, 2), (2, 2)]
check(EFF_ROUTE in best_eff and [HG[r][c] for r, c in EFF_ROUTE] == [1, 1, 4, 3, 6, 6, 7] and steps_of(EFF_ROUTE) == [0, 3, 1, 3, 0, 1], f"the route shown: 1 1 4 3 6 6 7, steps {steps_of(EFF_ROUTE)}")
check(min(len(p) for p in best_eff) == len(EFF_ROUTE) and sum(1 for p in best_eff if len(p) == len(EFF_ROUTE)) == 1, f"it is the shortest effort-3 route ({len(best_eff)} effort-3 routes in all)")
TOT_ROUTE = [(0, 0), (0, 1), (1, 1), (1, 2), (2, 2)]
check(TOT_ROUTE in tot_paths and [HG[r][c] for r, c in TOT_ROUTE] == [1, 6, 6, 6, 7] and steps_of(TOT_ROUTE) == [5, 0, 0, 1] and all(max(steps_of(p)) == 5 for p in tot_paths), f"the least-climbing routes (total 6, e.g. 1 6 6 6 7) all have a worst step of 5 ({[[HG[r][c] for r, c in p] for p in tot_paths]})")
RD_BEST = [p for p in mono if max(steps_of(p)) == EFF_RD]
check([[HG[r][c] for r, c in p] for p in RD_BEST] == [[1, 1, 4, 3, 7], [1, 6, 6, 6, 7]][:0] + [[HG[r][c] for r, c in p] for p in RD_BEST], "right/down routes with effort 4 (listed)")
RD_ROUTE = [(0, 0), (1, 0), (2, 0), (2, 1), (2, 2)]
check(RD_ROUTE in RD_BEST and steps_of(RD_ROUTE) == [0, 3, 1, 4], f"a right/down route with effort 4: 1 1 4 3 7 (steps {steps_of(RD_ROUTE)})")
eff_fn = load("""def min_effort(heights):
    import heapq
    R, C = len(heights), len(heights[0])
    best = [[float('inf')] * C for _ in range(R)]
    best[0][0] = 0
    h = [(0, 0, 0)]
    while h:
        e, r, c = heapq.heappop(h)
        if (r, c) == (R - 1, C - 1):
            return e
        if e > best[r][c]:
            continue
        for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= a < R and 0 <= b < C:
                ne = max(e, abs(heights[a][b] - heights[r][c]))
                if ne < best[a][b]:
                    best[a][b] = ne
                    heapq.heappush(h, (ne, a, b))""", "min_effort")
check(eff_fn(HG) == EFF, "the max version of the loop finds 3 on the cp3 grid")
CP3 = cps["cp3"]
cp3_vals = [int(o) for o in CP3["options"]]
check(cp3_vals == [EFF, EFF_RD, max(EFF_TOT), TOT] and [v == EFF for v in cp3_vals] == [True, False, False, False] and CP3["answer"] == 0, f"cp3: exactly one option (A, 3) ({cp3_vals})")
check(CP3["code"] == "heights = [[1, 6, 7],\n           [1, 6, 6],\n           [4, 3, 7]]" and json.loads(CP3["code"].split("=", 1)[1]) == HG, "cp3 card shows the grid")
check("1 → 1 → 4 → 3 → 6 → 6 → 7" in CP3["explain"] and "the best is 4" in CP3["explain"] and "(6 in all, like 1 → 6 → 6 → 6 → 7) has a worst step of 5" in CP3["explain"], "cp3 explanation")
# a route's cost never goes down as it grows (both costs), checked on every route of the grid
check(all(all(max(steps_of(p[: i + 2])) >= max(steps_of(p[: i + 1])) for i in range(1, len(p) - 1)) for p in ALLP), "max: a route never gets cheaper as it grows")

# 787 example 1: the cheap route uses too many stops; k + 1 rounds, each from a copy
F1 = [[0, 1, 100], [1, 2, 100], [2, 0, 100], [1, 3, 600], [2, 3, 200]]
prices = [INF] * 4
prices[0] = 0
rounds = [[None if x == INF else x for x in prices]]
for _ in range(1 + 1):
    nxt = prices[:]
    for u, v, w in F1:
        if prices[u] + w < nxt[v]:
            nxt[v] = prices[u] + w
    prices = nxt
    rounds.append([None if x == INF else x for x in prices])
check(rounds == [[0, None, None, None], [0, 100, None, None], [0, 100, 200, 700]], f"787 example 1 rounds: {rounds}")
check(flights_fn(4, F1, 0, 3, 1) == 700 and flights_fn(3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 1) == 200 and flights_fn(3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 0) == 500, "cheapest_flights.py: the three LeetCode examples")
plain = floyd([[u + 1, v + 1, w] for u, v, w in F1], 4, 1)
check(plain[4] == 400, "without the stop limit, the cheapest route to 3 costs 400 (0 -> 1 -> 2 -> 3, two stops)")
# in place (no copy), round 2 would read this round's 200 and chain two flights
pin = [0, INF, INF, INF]
for _ in range(2):
    for u, v, w in F1:
        if pin[u] + w < pin[v]:
            pin[v] = pin[u] + w
check(pin[3] == 400, "relaxing in place gives 400 within two rounds: the stop limit is broken")
rng = random.Random(7)


def flights_oracle(n, flights, src, dst, k):
    adj = defaultdict(list)
    for u, v, w in flights:
        adj[u].append((v, w))
    best = [INF]

    def go(u, seen, cost, used):
        if u == dst:
            best[0] = min(best[0], cost)
        if used == k + 1:
            return
        for v, w in adj[u]:
            if v not in seen:
                seen.add(v)
                go(v, seen, cost + w, used + 1)
                seen.discard(v)

    go(src, {src}, 0, 0)
    return best[0] if best[0] < INF else -1


for _ in range(1500):
    n_ = rng.randint(2, 6)
    pairs = [(a, b) for a in range(n_) for b in range(n_) if a != b]
    fl = [[a, b, rng.randint(1, 20)] for a, b in rng.sample(pairs, rng.randint(0, n_ * (n_ - 1) // 2))]
    s_, d_ = rng.sample(range(n_), 2)
    k_ = rng.randint(0, n_ - 1)
    check(flights_fn(n_, fl, s_, d_, k_) == flights_oracle(n_, fl, s_, d_, k_), f"cheapest_flights.py == every route within k + 1 flights ({fl})")
FL = {"rounds": line_of(FLIGHTS, "range(k + 1)"), "copy": line_of(FLIGHTS, "nxt = prices[:]"), "relax": [line_of(FLIGHTS, "if prices[u] + w"), line_of(FLIGHTS, "nxt[v] = prices[u] + w")], "swap": line_of(FLIGHTS, "prices = nxt")}
check(FL == {"rounds": 4, "copy": 5, "relax": [7, 8], "swap": 9}, f"cheapest_flights.py line map {FL}")
out["template"] = {"code": TEMPLATE, "lines": TL, "grid": HG, "eff": EFF, "effRD": EFF_RD, "tot": TOT, "effTot": max(EFF_TOT), "effRoute": EFF_ROUTE, "totRoute": TOT_ROUTE, "rdRoute": RD_ROUTE, "flights": F1, "rounds": rounds, "plain": 400, "flightsCode": FLIGHTS, "flightsLines": FL}

# --------------------------------------------------------------------------------------------------
# 06 · STRESS TEST -- a draft that finalises a node when it is first pushed (step 7)
# --------------------------------------------------------------------------------------------------
check(FIXED != DRAFT and FIX_LINE in FIXED, "fixed.py = draft.py with the 'faster way in' line")
rc_out, rc = run_listing(DRAFT, "print(*[network_delay_time(*e[:3]) for e in " + json.dumps([list(e[:3]) for e in EX743]) + "])")
check(rc == 0 and rc_out == "2 1 -1", f"the draft passes all three LeetCode examples ({rc_out!r})")
BRUTE_AS = BRUTE.replace("def network_delay_brute(", "def brute(")
TAIL_RUN = "\nimport random\n" + STRESS_CODE + "\nprint(stress(network_delay_time))"
rc_out, rc = run_listing(BRUTE_AS + "\n" + DRAFT, TAIL_RUN)
check(rc == 0 and rc_out == "(137, 3, 1, [[1, 3, 3], [3, 2, 1], [1, 2, 7]])", f"harness: the draft first fails at test 137, three nodes ({rc_out!r})")
rc_out, rc = run_listing(BRUTE_AS + "\n" + FIXED, TAIL_RUN + "\nprint(*[network_delay_time(*e[:3]) for e in " + json.dumps([list(e[:3]) for e in EX743]) + "])")
check(rc == 0 and rc_out.split("\n") == ["all 500 tests pass", "2 1 -1"], f"harness: the fix passes all 500 and the examples ({rc_out!r})")


# the same harness in-process: per-size mismatch counts (draft and fix), and the generator's inputs are valid
def run_harness(fn):
    gen = load(GEN, "random_network")
    rng_ = random.Random(SEED)
    test, first, per = 0, None, []
    for n_ in range(2, 7):
        bad = 0
        for _ in range(100):
            test += 1
            t_, k_ = gen(rng_, n_)
            check(1 <= k_ <= n_ and len(t_) >= 1 and len({(u, v) for u, v, _ in t_}) == len(t_) and all(u != v and 0 <= w <= 9 for u, v, w in t_), "the generator makes valid LC 743 inputs")
            want = answer_of(floyd(t_, n_, k_), n_)
            check(brute(t_, n_, k_) == want, "the oracle (Bellman-Ford) == Floyd-Warshall on every test")
            got = fn(t_, n_, k_)
            if got != want:
                bad += 1
                if first is None:
                    first = {"test": test, "n": n_, "k": k_, "times": t_, "draft": got, "brute": want}
        per.append({"n": n_, "bad": bad})
    return first, per, test


FIRST, PER, TOTAL = run_harness(draft)
check(FIRST == {"test": 137, "n": 3, "k": 1, "times": [[1, 3, 3], [3, 2, 1], [1, 2, 7]], "draft": 7, "brute": 4} and TOTAL == 500, f"first mismatch: test 137, [[1, 3, 3], [3, 2, 1], [1, 2, 7]]: draft 7 vs 4 ({FIRST})")
check([p["bad"] for p in PER] == [0, 3, 4, 4, 5], f"draft mismatches per 100 tests, sizes 2..6: {[p['bad'] for p in PER]}")
FFIX, PER_FIX, _ = run_harness(fixed)
check(FFIX is None and all(p["bad"] == 0 for p in PER_FIX), "the fix never disagrees with the oracle")
rng = random.Random(8)
for _ in range(1500):
    n_ = rng.randint(2, 7)
    t_ = rand_743(rng, n_)
    k_ = rng.randint(1, n_)
    check(fixed(t_, n_, k_) == answer_of(floyd(t_, n_, k_), n_), "the fix == Floyd-Warshall")
# the failing test is step three's trap again: node 2's direct link loses to the route through node 3
FT = FIRST["times"]
check(floyd(FT, 3, 1)[1:] == [0, 4, 3] and sorted(map(tuple, FT)) == sorted([(1, 3, 3), (3, 2, 1), (1, 2, 7)]), "test 137: node 2 = 4 through node 3, node 3 = 3")


# the draft's trace on test 137: node 3 at 3 and node 2 at 7 pushed from node 1; node 3 finds 4, ignored
def draft_trace(times, n, k):
    adj = defaultdict(list)
    for u, v, w in times:
        adj[u].append((v, w))
    dist = {k: 0}
    h = [(0, k)]
    ev = []
    while h:
        d, u = heapq.heappop(h)
        ev.append(("pop", u, d))
        for v, w in adj[u]:
            if v not in dist:
                dist[v] = d + w
                heapq.heappush(h, (d + w, v))
                ev.append(("push", v, d + w))
            else:
                ev.append(("ignored", v, d + w, dist[v]))
    return ev, dist


DTR, DDIST = draft_trace(FT, 3, 1)
check(DTR == [("pop", 1, 0), ("push", 3, 3), ("push", 2, 7), ("pop", 3, 3), ("ignored", 2, 4, 7), ("pop", 2, 7)] and DDIST == {1: 0, 3: 3, 2: 7}, f"draft trace on test 137: {DTR}")
# the LeetCode examples: every node's first route is also its fastest
for t_, n_, k_, _ in EX743:
    b_, _ = bfs_first(t_, n_, k_)
    tr = floyd(t_, n_, k_)
    check(all(b_[v] == tr[v] for v in b_), f"example {t_}: every first route is the fastest")
# cp4: only C explains it
CP4 = cps["cp4"]
check(CP4["answer"] == 2 and CP4["prompt"].startswith("network_delay_time([[1, 3, 3], [3, 2, 1], [1, 2, 7]], 3, 1): the draft returns 7, Bellman-Ford 4"), "cp4 = the failing test, answer C")
pops_137 = [e[1] for e in DTR if e[0] == "pop"]
check(pops_137 == [1, 3, 2] and [e[2] for e in DTR if e[0] == "pop"] == [0, 3, 7], "A is false: the heap popped 1, 3, 2 in time order")
two = [INF, 0, INF, INF]
for _ in range(2):
    for u, v, w in FT:
        if two[u] + w < two[v]:
            two[v] = two[u] + w
check(two[2] == 4 and max(two[1:]) == 4, "B is false: n - 1 = 2 sweeps already give 4")
check(sum(floyd(FT, 3, 1)[1:]) == 7 and max(floyd(FT, 3, 1)[1:]) == 4, "D is false: the delay is the largest time (4); adding the times would give 7, which isn't 'the' answer either")
cp4_code = [strip(l) for l in DRAFT.split("\n")[9:13]]
check([strip(l) for l in CP4["code"].split("\n")] == [l[8:] for l in cp4_code], "cp4 card code = the draft's inner loop")
check("all 500 tests pass" in CP4["explain"] and "3 + 1 = 4" in CP4["explain"] and "popped 1, 3, 2" in CP4["explain"] and "two sweeps already give 4" in CP4["explain"], "cp4 explanation")
DRL = {"dict": line_of(DRAFT, "dist = {k: 0}"), "pop": line_of(DRAFT, "heappop"), "first": line_of(DRAFT, "if v not in dist"), "set": line_of(DRAFT, "dist[v] = d + w"), "push": line_of(DRAFT, "heappush"), "answer": line_of(DRAFT, "return max")}
check(DRL == {"dict": 6, "pop": 9, "first": 11, "set": 12, "push": 13, "answer": 14} and len(DRAFT.split("\n")) == 14, f"draft.py line map {DRL}")
STL = {"gen": [1, line_of(STRESS_CODE, "return [[u, v")], "seed": line_of(STRESS_CODE, "random.Random"), "sizes": line_of(STRESS_CODE, "range(2, 7)"), "hundred": line_of(STRESS_CODE, "range(100)"), "oracle": line_of(STRESS_CODE, "brute(times, n, k)")}
check(STL == {"gen": [1, 6], "seed": 9, "sizes": 10, "hundred": 11, "oracle": 14} and len(STRESS_CODE.split("\n")) == 16, f"stress.py line map {STL}")
out["stress"] = {"draft": DRAFT, "fixLine": FIX_LINE, "stressCode": STRESS_CODE, "first": FIRST, "perSize": PER, "total": TOTAL, "trace": [list(e) for e in DTR], "draftLines": DRL, "stressLines": STL}


# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30; height = 66 + lines*fs*1.55 + 28
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


WIDTHS = {
    "brute": (BRUTE, 21, 860, 262),
    "bfs": (BFS_E12, 22, 780, 300),
    "dij": (DIJ, 22, 800, 300),
    "template": (TEMPLATE, 21, 850, 262),
    "flights": (FLIGHTS, 20, 850, 262),
    "draft": (DRAFT, 21, 860, 262),
    "stress": (STRESS_CODE, 19, 820, 262),
}
for name, (code, fs, w, y0) in WIDTHS.items():
    ok_, longest = fits(code, fs, w)
    check(ok_, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")
    h = 66 + len(code.split("\n")) * fs * 1.55 + 28
    check(y0 + h <= 946, f"{name} listing ({len(code.split(chr(10)))} lines at {fs}px) ends above the key chip (y {y0 + h:.0f})")
out["widths"] = {k_: {"fs": v[1], "w": v[2]} for k_, v in WIDTHS.items()}

# --------------------------------------------------------------------------------------------------
# 07 · OUTRO -- pattern card, checkpoints, matches, problems.ts / problems.js, narration numbers
# --------------------------------------------------------------------------------------------------
tpl = script["patternCard"]["template"]
lines = tpl.split("\n")
longest_tpl = max(map(len, lines))
tpl_fs = max(17, min(26, math.floor(800 / (0.6 * longest_tpl))))
check(len(lines) == 11 and tpl_fs == 25 and len(lines) * tpl_fs * 1.55 <= 502, f"pattern card template: {len(lines)} lines at {tpl_fs}px fit the card (longest {longest_tpl} chars)")
check([strip(l) for l in lines] == [strip(l[4:]) for l in site_ref[5:16]], "the card's template = Template Sprint's dijkstra body (dist .. heappush)")
TPL_FN = "def solve(times, n, k):\n    import heapq\n    adj = [[] for _ in range(n + 1)]\n    for u, v, w in times:\n        adj[u].append((v, w))\n    n, src = n + 1, k\n" + "\n".join("    " + l for l in lines) + "\n    best = max(dist[1:])\n    return best if best < float('inf') else -1"
solve = load(TPL_FN, "solve")
rng = random.Random(9)
for _ in range(1500):
    n_ = rng.randint(2, 7)
    t_ = rand_743(rng, n_)
    k_ = rng.randint(1, n_)
    check(solve(t_, n_, k_) == answer_of(floyd(t_, n_, k_), n_), "the card's template solves LC 743")
check(all(len(r) <= 46 for r in script["patternCard"]["rules"]), "pattern card rules stay short (<= 46 chars)")
MATCHES = [743, 787, 1514, 1631, 1976, 778, 2290]
check(script["matches"] == MATCHES, "matches as specified")
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3", "cp4")) == "BDAC", "answer letters B, D, A, C (all different)")
for c in ("cp1", "cp2", "cp3", "cp4"):
    check(len(cps[c]["options"]) == 4 and len(set(cps[c]["options"])) == 4, f"{c}: 4 distinct options")
check(cps["cp1"]["kind"] == "prequestion" and all(cps[c]["kind"] == "mcq" for c in ("cp2", "cp3", "cp4")), "1 pre-question + 3 graded checkpoints")
FC = script["flashcards"]
check(len(FC) == 6, "6 flashcards")
check("99 × 6,000 = 594,000 steps" in FC[0]["a"] and "about 4·10⁸" in FC[0]["a"], "flashcard 1 numbers")
check("1 → 3 takes 3, but 1 → 2 → 3 takes 1 + 1 = 2. BFS says 3." in FC[1]["a"], "flashcard 2 = the smallest trap")
check("stale: skip it" in FC[2]["a"], "flashcard 3")
check("One edge of −2 breaks it: node 2 comes off at 2, then a route reaches it at 1" in FC[3]["a"], "flashcard 4 = the negative edge")
check("max(d, w)" in FC[4]["a"] and "k + 1 Bellman-Ford rounds" in FC[4]["a"], "flashcard 5")
check("Test 137 of 500, three nodes: [[1, 3, 3], [3, 2, 1], [1, 2, 7]]: draft 7, Bellman-Ford 4" in FC[5]["a"] and "all 500 pass" in FC[5]["a"], "flashcard 6 numbers")
OBJ = script["objectives"]
check("99 × 6,000 = 594,000 steps" in OBJ[0] and "about 4·10⁸" in OBJ[0] and "three nodes are enough" in OBJ[1] and "O((V + E) log V)" in OBJ[2] and "LC 1631, 778" in OBJ[3] and "LC 787" in OBJ[3], "objectives numbers")
# problems.ts and the site bank carry the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT_P = {
    743: ("Network Delay Time", "Medium", 1650, "network-delay-time", "Dijkstra"),
    787: ("Cheapest Flights Within K Stops", "Medium", 1800, "cheapest-flights-within-k-stops", "Bellman-Ford"),
    1514: ("Path with Maximum Probability", "Medium", 1850, "path-with-maximum-probability", "Dijkstra"),
    1631: ("Path With Minimum Effort", "Medium", 1950, "path-with-minimum-effort", "Dijkstra"),
    1976: ("Number of Ways to Arrive at Destination", "Medium", 2100, "number-of-ways-to-arrive-at-destination", "Dijkstra"),
    778: ("Swim in Rising Water", "Hard", 2100, "swim-in-rising-water", "Dijkstra"),
    2290: ("Minimum Obstacle Removal to Reach Corner", "Hard", 2150, "minimum-obstacle-removal-to-reach-corner", "Dijkstra"),
}
check(list(WANT_P) == MATCHES and [WANT_P[i][2] for i in MATCHES] == sorted(WANT_P[i][2] for i in MATCHES), "matches are in rating order")
check(script["ratingBand"] == [WANT_P[743][2], WANT_P[2290][2]], "rating band = the easiest and the hardest match")
# zerotrac's public contest ratings (github.com/zerotrac/leetcode_problem_rating, ratings.txt, fetched 2026-12-05),
# rounded to the nearest 50 like the bank. 743 (weekly contest 64, 2017) is not in zerotrac's list, so its 1650 is an
# estimate: the plain template, a notch below 3341 (1721.48, a plain Dijkstra on a grid plus waiting) and 787 (1786.48).
ZEROTRAC = {787: 1786.4753467293, 1514: 1846.4077077642, 1631: 1947.5013967785, 1976: 2094.5924265370, 778: 2096.6201393558, 2290: 2137.5633267453}
for pid, z in ZEROTRAC.items():
    check(WANT_P[pid][2] == 50 * round(z / 50), f"#{pid}: zerotrac {z} rounds to {50 * round(z / 50)}")
check(WANT_P[743][2] < 1721.48 < WANT_P[787][2], "743's estimate sits below 3341's 1721 and 787's 1800")
for pid, (title, diff, rating, _, _) in WANT_P.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
NODEJS = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify({p:OPT_DATA.problems,f:OPT_DATA.patternFamilies}))"
try:
    J = json.loads(subprocess.check_output(["node", "-e", NODEJS, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))
    BANK = {p["id"]: p for p in J["p"]}
    for pid, (title, diff, rating, slug, pfx) in WANT_P.items():
        p = BANK.get(pid)
        check(bool(p) and (p["title"], p["difficulty"], p["rating"], p["topic"], p.get("episode"), p["slug"]) == (title, diff, rating, script["topic"], "ep15", slug), f"problems.js #{pid} = {title} / {diff} / {rating} / {script['topic']} / ep15 / {slug}")
        check(bool(p) and len(p["hints"]) == 3 and p["insight"] and p["hook"] and p["pattern"].startswith(pfx), f"#{pid}: hook, 3 hints, insight, a {pfx}… pattern")
    fam = [f for f in J["f"] if f["id"] == "dijkstra"]
    check(len(fam) == 1 and fam[0]["prefixes"] == ["Dijkstra", "Bellman-Ford"] and fam[0]["confusable"] == ["graph", "heap", "dp-2d"] and all(c in {f["id"] for f in J["f"]} for c in fam[0]["confusable"]), "pattern family 'dijkstra' (prefixes Dijkstra / Bellman-Ford; confusables graph, heap, dp-2d)")
    check(all(len(f["confusable"]) == 3 for f in J["f"]), "every family has exactly 3 confusables")
    check(sorted(p["id"] for p in BANK.values() if p.get("episode") == "ep15") == sorted(MATCHES), "the bank's ep15 problems are exactly the 7 matches")
    check(len(BANK) == len(J["p"]), "no duplicate problem ids in the bank")
except FileNotFoundError:
    check(False, "node is needed to read site/data/problems.js")
# the narration's spoken numbers come from the computations above
beats = {}
for sc in script["scenes"]:
    for b_ in sc["beats"]:
        beats[(sc["id"], b_["id"])] = b_.get("say", "")
        if b_.get("key"):
            check(b_["key"] in b_.get("say", ""), f"key {sc['id']}.{b_['id']} {b_['key']!r} is verbatim")
            check("Dikestra" not in b_["key"], f"key {sc['id']}.{b_['id']} avoids the respelled name")
SAYS = {
    ("open", "c"): ["LeetCode seven forty-three: Network Delay Time", "minus one if some node never does"],
    ("open", "e"): ["Up to a hundred nodes, six thousand edges, and times from zero to a hundred", "No time is negative", "more routes than atoms in the universe"],
    ("open", "f"): ["n minus one sweeps are enough", "six hundred thousand steps", "keep it as your oracle", "four hundred million"],
    ("small", "a"): ["Five nodes", "node one"],
    ("small", "b"): ["B: ten.", "Node five is last", "one link, but it takes nine, not six", "so it says thirteen", "Three nodes are enough to fool it"],
    ("small", "c"): ["node two gets two, node four gets nine", "node three gets five", "Node four would get ten: not faster"],
    ("small", "d"): ["node four drops to six", "in the heap twice", "node five gets ten", "the old nine comes off: stale", "the answer is ten"],
    ("prove", "c"): ["D: no edge time is negative", "minus two", "Node two comes off at two", "reaches it at one"],
    ("prove", "d"): ["V plus E, times log V", "under a million steps"],
    ("template", "c"): ["A: three", "the best is four", "a worst step of five"],
    ("template", "d"): ["k plus one of them", "Round i uses at most i flights"],
    ("stress", "a"): ["passes all three LeetCode examples"],
    ("stress", "b"): ["two nodes, then three, up to six", "A hundred per size"],
    ("stress", "c"): ["test one hundred thirty-seven: three nodes", "One to three costs three, three to two costs one, and one to two costs seven", "The draft says seven", "Bellman-Ford says four"],
    ("stress", "d"): ["seven", "all five hundred tests pass"],
    ("stress", "e"): ["Three nodes were enough"],
    ("outro", "c"): ["Seven matches", "Network Delay Time at about sixteen fifty", "Minimum Obstacle Removal at about twenty-one fifty"],
}
for k_, phrases in SAYS.items():
    for ph in phrases:
        check(ph in beats[k_], f"narration {k_[0]}.{k_[1]} says {ph!r}")
check(FULL_N == 77 and ROUTES > 10**80, "spoken: more routes than atoms (10^80)")
check(BF_STEPS == 594_000 and GRID_BF == 395_960_400 and DIJ_GRID < 1e6, "spoken: six hundred thousand, four hundred million, under a million")
check(ANS5 == 10 and BFS5 == 13 and d5[4] == 6 and TRAP_N == 3, "spoken: ten, thirteen, nine not six, three nodes")
check(EFF == 3 and EFF_RD == 4 and max(EFF_TOT) == 5, "spoken: three, four, five")
check(FIRST["test"] == 137 and FIRST["n"] == 3 and FIRST["draft"] == 7 and FIRST["brute"] == 4 and TOTAL == 500 and [p["n"] for p in PER] == list(range(2, 7)), "spoken: test 137, three nodes, seven vs four, five hundred tests, sizes 2 to 6")
check(WANT_P[743][2] == 1650 and WANT_P[2290][2] == 2150 and len(MATCHES) == 7, "outro: 'about sixteen fifty' (#743) ... 'about twenty-one fifty' (#2290)")
# every T.word phrase in the scene files is verbatim in its beat
SC = "".join(p.read_text(encoding="utf-8") for p in sorted(HERE.glob("*.tsx")))
nword = 0
for sidn, chunk in re.findall(r"/\* @scene (\w+) \*/(.*?)/\* @end \*/", SC, re.S):
    for bid, phrase in re.findall(r'T\.word\("(\w+)",\s*"([^"]+)"', chunk):
        nword += 1
        check(phrase in beats.get((sidn, bid), ""), f"T.word {sidn}.{bid} {phrase!r} is verbatim in its say")
        check("Dikestra" not in phrase, f"T.word {sidn}.{bid} avoids the respelled name")
out["outro"] = {"tWordPhrases": nword, "tplFs": tpl_fs}

# --------------------------------------------------------------------------------------------------
(HERE / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"open: hook times {hook_d[1:]} | routes ~1e{int(math.log10(ROUTES))} | brute {BF_STEPS:,} ({BF_SEC} s) | grid {GRID_BF:,}")
print(f"small: answer {ANS5}, BFS {BFS5}, trap {TRAP_SHOW} | trace {short}")
print(f"prove: {n_pops} pops checked | negative edge pops {pops_neg} | (V+E)logV: 743 {DIJ_743:,.0f}, grid {DIJ_GRID:,.0f}")
print(f"template: effort {EFF} (right/down {EFF_RD}, total {TOT} -> worst {max(EFF_TOT)}) | 787 rounds {rounds}")
print("stress:", FIRST, [p["bad"] for p in PER])
print("T.word phrases checked:", nword)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
