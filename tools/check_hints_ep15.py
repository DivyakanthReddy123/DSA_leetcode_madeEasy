#!/usr/bin/env python3
"""Check the hint-3 near-solutions of the shortest-path problems added with S02 · E15 (site/data/problems.js).

    .venv\\Scripts\\python.exe -I tools\\check_hints_ep15.py            # check
    .venv\\Scripts\\python.exe -I tools\\check_hints_ep15.py --print    # print each transcription, flattened

For each problem (743, 787, 1514, 1631, 1976, 778, 2290):
  1. the hint-3 text is read from site/data/problems.js (via node) and compared with a Python transcription of it
     (the transcription's lines, flattened with "; " -- " " after a line ending in ":" -- must reproduce the hint exactly);
  2. the transcription runs on the LeetCode examples (expected outputs from the problem pages; the independent
     oracles must agree with them too) and on >= 1,000 random small inputs against oracles that never use a heap
     or a deque:
       743   Floyd-Warshall, and every simple path from k (n <= 6);
       787   every simple path with at most k + 1 flights (prices are positive, so a cheapest route never repeats a city);
       1514  every simple path (each probability is at most 1, so a cycle never helps);
       1631  binary search on the effort + a flood fill, and every simple path on grids of at most 9 cells;
       1976  every simple path: the least total time and how many paths reach it (times are at least 1);
       778   binary search on the time + a flood fill, and every simple path on grids of at most 9 cells;
       2290  relax every move until nothing changes (Bellman-Ford on the grid), and every simple path on tiny grids.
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
INF = float("inf")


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
IDS = (743, 787, 1514, 1631, 1976, 778, 2290)
H3 = {pid: BANK[pid]["hints"][2] for pid in IDS if pid in BANK}
if not PRINT:
    check(len(H3) == len(IDS), "all 7 shortest-path problems are in the bank")
    for pid in H3:
        p = BANK[pid]
        check(p["topic"] == "trees" and p.get("episode") == "ep15" and len(p["hints"]) == 3 and (p["pattern"].startswith("Dijkstra") or p["pattern"].startswith("Bellman-Ford")) and p["slug"] and p["hook"] and p["insight"],
              f"#{pid}: trees / ep15 / 3 hints / a Dijkstra… or Bellman-Ford… pattern / slug, hook, insight")


def tied(pid, text):
    """the hint must be exactly this text (the flattened transcription)"""
    if PRINT:
        print(f"{pid}: {text}")
        return
    check(H3.get(pid) == text, f"#{pid} hint 3 == its transcription\n      hint: {H3.get(pid)!r}\n      tran: {text!r}")


def body_fn(name, args, body):
    """a function from a transcribed body"""
    ns = {"heapq": heapq, "deque": deque, "defaultdict": defaultdict}
    exec(f"def {name}({args}):\n" + "\n".join("    " + l for l in body.strip("\n").split("\n")), ns)
    return ns[name]


EX = 0


def example(cond, what):
    global EX
    EX += 1
    check(cond, what)


# ================================================================================================================
# the oracles (no heap, no deque)
# ================================================================================================================
def oracle743_floyd(times, n, k):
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
    best = max(d[k][1:])
    return best if best < INF else -1


def simple_paths(adj, s):
    """every simple path from s: yields (end node, list of edge values along it)"""
    out = []

    def go(u, seen, vals):
        out.append((u, list(vals)))
        for v, w in adj[u]:
            if v not in seen:
                seen.add(v)
                vals.append(w)
                go(v, seen, vals)
                vals.pop()
                seen.discard(v)

    go(s, {s}, [])
    return out


def oracle743_paths(times, n, k):
    adj = defaultdict(list)
    for u, v, w in times:
        adj[u].append((v, w))
    best = {}
    for end, vals in simple_paths(adj, k):
        best[end] = min(best.get(end, INF), sum(vals))
    if len(best) < n:
        return -1
    return max(best.values())


def oracle787(n, flights, src, dst, k):
    adj = defaultdict(list)
    for u, v, w in flights:
        adj[u].append((v, w))
    best = INF
    for end, vals in simple_paths(adj, src):
        if end == dst and len(vals) <= k + 1:
            best = min(best, sum(vals))
    return best if best < INF else -1


def oracle1514(n, edges, succ, s, e):
    adj = defaultdict(list)
    for (a, b), p in zip(edges, succ):
        adj[a].append((b, p))
        adj[b].append((a, p))
    best = 0.0
    for end, vals in simple_paths(adj, s):
        if end == e:
            q = 1.0
            for p in vals:
                q *= p
            best = max(best, q)
    return best


def grid_adj(R, C):
    for r in range(R):
        for c in range(C):
            for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if 0 <= a < R and 0 <= b < C:
                    yield (r, c), (a, b)


def flood(R, C, ok, start, goal):
    """can we walk from start to goal using only moves ok((r, c), (a, b))? (a stack flood, no heap)"""
    seen, st = {start}, [start]
    nbrs = defaultdict(list)
    for x, y in grid_adj(R, C):
        nbrs[x].append(y)
    while st:
        x = st.pop()
        if x == goal:
            return True
        for y in nbrs[x]:
            if y not in seen and ok(x, y):
                seen.add(y)
                st.append(y)
    return goal in seen


def oracle1631_bisect(h):
    R, C = len(h), len(h[0])
    lo, hi = 0, max(max(r) for r in h) - min(min(r) for r in h)
    while lo < hi:
        mid = (lo + hi) // 2
        if flood(R, C, lambda x, y: abs(h[x[0]][x[1]] - h[y[0]][y[1]]) <= mid, (0, 0), (R - 1, C - 1)):
            hi = mid
        else:
            lo = mid + 1
    return lo


def grid_paths(R, C):
    """every simple path of cells from (0, 0) to (R-1, C-1)"""
    nbrs = defaultdict(list)
    for x, y in grid_adj(R, C):
        nbrs[x].append(y)
    out = []

    def go(x, seen, path):
        if x == (R - 1, C - 1):
            out.append(list(path))
            return
        for y in nbrs[x]:
            if y not in seen:
                seen.add(y)
                path.append(y)
                go(y, seen, path)
                path.pop()
                seen.discard(y)

    go((0, 0), {(0, 0)}, [(0, 0)])
    return out


def oracle1631_paths(h):
    R, C = len(h), len(h[0])
    if R * C == 1:
        return 0
    return min(max(abs(h[a[0]][a[1]] - h[b[0]][b[1]]) for a, b in zip(p, p[1:])) for p in grid_paths(R, C))


def oracle1976(n, roads):
    adj = defaultdict(list)
    for u, v, t in roads:
        adj[u].append((v, t))
        adj[v].append((u, t))
    best, ways = INF, 0
    for end, vals in simple_paths(adj, 0):
        if end == n - 1:
            s_ = sum(vals)
            if s_ < best:
                best, ways = s_, 1
            elif s_ == best:
                ways += 1
    return ways % (10**9 + 7)


def oracle778_bisect(g):
    n = len(g)
    lo, hi = max(g[0][0], g[n - 1][n - 1]), n * n - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if flood(n, n, lambda x, y: g[x[0]][x[1]] <= mid and g[y[0]][y[1]] <= mid, (0, 0), (n - 1, n - 1)):
            hi = mid
        else:
            lo = mid + 1
    return lo


def oracle778_paths(g):
    n = len(g)
    return min(max(g[r][c] for r, c in p) for p in grid_paths(n, n))


def oracle2290_relax(grid):
    R, C = len(grid), len(grid[0])
    dist = [[INF] * C for _ in range(R)]
    dist[0][0] = 0
    moves = list(grid_adj(R, C))
    changed = True
    while changed:
        changed = False
        for (r, c), (a, b) in moves:
            if dist[r][c] + grid[a][b] < dist[a][b]:
                dist[a][b] = dist[r][c] + grid[a][b]
                changed = True
    return dist[R - 1][C - 1]


def oracle2290_paths(grid):
    R, C = len(grid), len(grid[0])
    return min(sum(grid[r][c] for r, c in p) for p in grid_paths(R, C))


# ================================================================================================================
# the transcriptions of hint 3
# ================================================================================================================
B743 = """
adj = [[] for _ in range(n + 1)]
for u, v, w in times:
    adj[u].append((v, w))
dist = [float('inf')] * (n + 1)
dist[k] = 0
h = [(0, k)]
while h:
    d, u = heapq.heappop(h)
    if d > dist[u]:
        continue
    for v, w in adj[u]:
        if d + w < dist[v]:
            dist[v] = d + w
            heapq.heappush(h, (dist[v], v))
best = max(dist[1:])
return best if best < float('inf') else -1
"""
tied(743, flatten(B743) + ".")
network_delay = body_fn("network_delay", "times, n, k", B743)

B787 = """
prices = [float('inf')] * n
prices[src] = 0
for _ in range(k + 1):
    nxt = prices[:]
    for u, v, w in flights:
        if prices[u] + w < nxt[v]:
            nxt[v] = prices[u] + w
    prices = nxt
return prices[dst] if prices[dst] < float('inf') else -1
"""
tied(787, flatten(B787) + ".")
cheapest = body_fn("cheapest", "n, flights, src, dst, k", B787)

B1514 = """
graph = defaultdict(list)
for (a, b), p in zip(edges, succProb):
    graph[a].append((b, p))
    graph[b].append((a, p))
best = [0.0] * n
best[start_node] = 1.0
h = [(-1.0, start_node)]
while h:
    q, u = heapq.heappop(h)
    q = -q
    if u == end_node:
        return q
    if q < best[u]:
        continue
    for v, p in graph[u]:
        if q * p > best[v]:
            best[v] = q * p
            heapq.heappush(h, (-best[v], v))
return 0.0
"""
tied(1514, flatten(B1514) + ".")
max_prob = body_fn("max_prob", "n, edges, succProb, start_node, end_node", B1514)

B1631 = """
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
                heapq.heappush(h, (ne, a, b))
"""
tied(1631, flatten(B1631) + ".")
min_effort = body_fn("min_effort", "heights", B1631)

B1976 = """
MOD = 10**9 + 7
graph = defaultdict(list)
for u, v, t in roads:
    graph[u].append((v, t))
    graph[v].append((u, t))
dist = [float('inf')] * n
ways = [0] * n
dist[0], ways[0] = 0, 1
h = [(0, 0)]
while h:
    d, u = heapq.heappop(h)
    if d > dist[u]:
        continue
    for v, t in graph[u]:
        if d + t < dist[v]:
            dist[v], ways[v] = d + t, ways[u]
            heapq.heappush(h, (dist[v], v))
        elif d + t == dist[v]:
            ways[v] = (ways[v] + ways[u]) % MOD
return ways[n - 1]
"""
tied(1976, flatten(B1976) + ".")
count_paths = body_fn("count_paths", "n, roads", B1976)

B778 = """
n = len(grid)
best = [[float('inf')] * n for _ in range(n)]
best[0][0] = grid[0][0]
h = [(grid[0][0], 0, 0)]
while h:
    t, r, c = heapq.heappop(h)
    if (r, c) == (n - 1, n - 1):
        return t
    if t > best[r][c]:
        continue
    for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
        if 0 <= a < n and 0 <= b < n:
            nt = max(t, grid[a][b])
            if nt < best[a][b]:
                best[a][b] = nt
                heapq.heappush(h, (nt, a, b))
"""
tied(778, flatten(B778) + ".")
swim = body_fn("swim", "grid", B778)

B2290 = """
R, C = len(grid), len(grid[0])
dist = [[float('inf')] * C for _ in range(R)]
dist[0][0] = 0
dq = deque([(0, 0)])
while dq:
    r, c = dq.popleft()
    for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
        if 0 <= a < R and 0 <= b < C and dist[r][c] + grid[a][b] < dist[a][b]:
            dist[a][b] = dist[r][c] + grid[a][b]
            if grid[a][b]:
                dq.append((a, b))
            else:
                dq.appendleft((a, b))
return dist[R - 1][C - 1]
"""
tied(2290, flatten(B2290) + ".")
obstacles = body_fn("obstacles", "grid", B2290)

if PRINT:
    sys.exit(0)

# ================================================================================================================
# LeetCode examples (expected outputs from the problem pages; the oracles must agree too)
# ================================================================================================================
for t_, n_, k_, want in [([[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2, 2), ([[1, 2, 1]], 2, 1, 1), ([[1, 2, 1]], 2, 2, -1)]:
    example(network_delay(t_, n_, k_) == want == oracle743_floyd(t_, n_, k_) == oracle743_paths(t_, n_, k_), f"743 example {t_} n={n_} k={k_} -> {want}")
F1 = [[0, 1, 100], [1, 2, 100], [2, 0, 100], [1, 3, 600], [2, 3, 200]]
F2 = [[0, 1, 100], [1, 2, 100], [0, 2, 500]]
for n_, f_, s_, d_, k_, want in [(4, F1, 0, 3, 1, 700), (3, F2, 0, 2, 1, 200), (3, F2, 0, 2, 0, 500)]:
    example(cheapest(n_, f_, s_, d_, k_) == want == oracle787(n_, f_, s_, d_, k_), f"787 example k={k_} -> {want}")
E3 = [[0, 1], [1, 2], [0, 2]]
for n_, e_, p_, s_, t_, want in [(3, E3, [0.5, 0.5, 0.2], 0, 2, 0.25), (3, E3, [0.5, 0.5, 0.3], 0, 2, 0.3), (3, [[0, 1]], [0.5], 0, 2, 0.0)]:
    got = max_prob(n_, e_, p_, s_, t_)
    example(abs(got - want) < 1e-9 and abs(oracle1514(n_, e_, p_, s_, t_) - want) < 1e-9, f"1514 example {p_} -> {want} ({got})")
for h_, want in [([[1, 2, 2], [3, 8, 2], [5, 3, 5]], 2), ([[1, 2, 3], [3, 8, 4], [5, 3, 5]], 1), ([[1, 2, 1, 1, 1], [1, 2, 1, 2, 1], [1, 2, 1, 2, 1], [1, 2, 1, 2, 1], [1, 1, 1, 2, 1]], 0)]:
    example(min_effort(h_) == want == oracle1631_bisect(h_) and (len(h_) * len(h_[0]) > 9 or oracle1631_paths(h_) == want), f"1631 example {h_} -> {want}")
R1 = [[0, 6, 7], [0, 1, 2], [1, 2, 3], [1, 3, 3], [6, 3, 3], [3, 5, 1], [6, 5, 1], [2, 5, 1], [0, 4, 5], [4, 6, 2]]
for n_, r_, want in [(7, R1, 4), (2, [[1, 0, 10]], 1)]:
    example(count_paths(n_, r_) == want == oracle1976(n_, r_), f"1976 example n={n_} -> {want}")
G5 = [[0, 1, 2, 3, 4], [24, 23, 22, 21, 5], [12, 13, 14, 15, 16], [11, 17, 18, 19, 20], [10, 9, 8, 7, 6]]
for g_, want in [([[0, 2], [1, 3]], 3), (G5, 16)]:
    example(swim(g_) == want == oracle778_bisect(g_) and (len(g_) > 3 or oracle778_paths(g_) == want), f"778 example -> {want}")
for g_, want in [([[0, 1, 1], [1, 1, 0], [1, 1, 0]], 2), ([[0, 1, 0, 0, 0], [0, 1, 0, 1, 0], [0, 0, 0, 1, 0]], 0)]:
    example(obstacles(g_) == want == oracle2290_relax(g_) and (len(g_) * len(g_[0]) > 9 or oracle2290_paths(g_) == want), f"2290 example {g_} -> {want}")

# ================================================================================================================
# random tests
# ================================================================================================================
rng = random.Random(15)
counts = {}


def rand_digraph(n, m, wlo, whi):
    pairs = [(a, b) for a in range(1, n + 1) for b in range(1, n + 1) if a != b]
    return [[a, b, rng.randint(wlo, whi)] for a, b in rng.sample(pairs, min(m, len(pairs)))]


n_t = n_unreach = 0
for _ in range(3000):
    n = rng.randint(2, 6)
    times = rand_digraph(n, rng.randint(1, n * (n - 1)), 0, rng.choice((3, 9, 100)))
    k = rng.randint(1, n)
    want = oracle743_floyd(times, n, k)
    n_t += 1
    n_unreach += want == -1
    check(network_delay(times, n, k) == want == oracle743_paths(times, n, k), f"743 random {times} n={n} k={k} -> {want}")
for _ in range(400):  # bigger graphs: Floyd-Warshall only
    n = rng.randint(7, 12)
    times = rand_digraph(n, rng.randint(n, n * (n - 1)), 0, 100)
    k = rng.randint(1, n)
    n_t += 1
    check(network_delay(times, n, k) == oracle743_floyd(times, n, k), f"743 random (big) {times} n={n} k={k}")
check(n_unreach >= 200 and n_t - n_unreach >= 1000, f"743: both cases covered ({n_t - n_unreach} reach all, {n_unreach} don't)")
counts[743] = f"{n_t} graphs ({n_unreach} unreachable), Floyd-Warshall + every simple path"

n_t = n_none = 0
for _ in range(3000):
    n = rng.randint(2, 6)
    pairs = [(a, b) for a in range(n) for b in range(n) if a != b]
    m = rng.randint(0, n * (n - 1) // 2) if rng.random() < 0.25 else rng.randint(n - 1, n * (n - 1) // 2)
    flights = [[a, b, rng.randint(1, rng.choice((5, 20, 10_000)))] for a, b in rng.sample(pairs, m)]
    src, dst = rng.sample(range(n), 2)
    k = rng.randint(0, n - 1)
    want = oracle787(n, flights, src, dst, k)
    n_t += 1
    n_none += want == -1
    check(cheapest(n, flights, src, dst, k) == want, f"787 random n={n} {flights} {src}->{dst} k={k} -> {want}")
check(n_none >= 200 and n_t - n_none >= 1000, f"787: both cases covered ({n_t - n_none} found, {n_none} -1)")
counts[787] = f"{n_t} flight maps ({n_none} with no route), every simple path within k + 1 flights"

n_t = n_zero = 0
for _ in range(2500):
    n = rng.randint(2, 7)
    allp = list(itertools.combinations(range(n), 2))
    edges = [list(p) for p in rng.sample(allp, rng.randint(1, len(allp)))]
    for e in edges:
        if rng.random() < 0.5:
            e.reverse()
    succ = [rng.choice((0.0, 1.0, round(rng.random(), 2), round(rng.random(), 3))) for _ in edges]
    s, t = rng.sample(range(n), 2)
    want = oracle1514(n, edges, succ, s, t)
    got = max_prob(n, edges, succ, s, t)
    n_t += 1
    n_zero += want == 0
    check(abs(got - want) < 1e-9, f"1514 random n={n} {edges} {succ} {s}->{t} -> {want} ({got})")
check(n_zero >= 100 and n_t - n_zero >= 1000, f"1514: both cases covered ({n_t - n_zero} > 0, {n_zero} zero)")
counts[1514] = f"{n_t} graphs ({n_zero} with probability 0), every simple path"

n_t = 0
for _ in range(1500):
    R, C = rng.choice([(1, 1), (1, 2), (2, 1), (2, 2), (1, 5), (2, 3), (3, 2), (3, 3), (2, 4), (4, 2)])
    h = [[rng.randint(1, rng.choice((3, 9, 10**6))) for _ in range(C)] for _ in range(R)]
    want = oracle1631_bisect(h)
    n_t += 1
    check(min_effort(h) == want and (R * C > 9 or oracle1631_paths(h) == want), f"1631 random {h} -> {want}")
for _ in range(500):
    R, C = rng.randint(3, 8), rng.randint(3, 8)
    h = [[rng.randint(1, 20) for _ in range(C)] for _ in range(R)]
    n_t += 1
    check(min_effort(h) == oracle1631_bisect(h), f"1631 random (big) {h}")
counts[1631] = f"{n_t} grids, binary search + flood fill (every simple path up to 9 cells)"

n_t = n_multi = 0
for _ in range(4000):
    n = rng.randint(1, 2) if rng.random() < 0.1 else rng.randint(3, 7)
    allp = list(itertools.combinations(range(n), 2))
    while True:  # LeetCode promises a connected city
        roads = [[a, b, rng.randint(1, rng.choice((1, 2, 2, 3, 10**9)))] for a, b in rng.sample(allp, rng.randint(max(0, n - 1), len(allp)))] if allp else []
        adj = defaultdict(list)
        for a, b, _ in roads:
            adj[a].append(b)
            adj[b].append(a)
        seen, st = {0}, [0]
        while st:
            x = st.pop()
            for y in adj[x]:
                if y not in seen:
                    seen.add(y)
                    st.append(y)
        if len(seen) == n:
            break
    for r_ in roads:
        if rng.random() < 0.5:
            r_[0], r_[1] = r_[1], r_[0]
    want = oracle1976(n, roads)
    n_t += 1
    n_multi += want > 1
    check(count_paths(n, roads) == want, f"1976 random n={n} {roads} -> {want}")
check(n_multi >= 300, f"1976: ties covered ({n_multi} cities with several fastest ways)")
counts[1976] = f"{n_t} cities ({n_multi} with ties), every simple path"

n_t = 0
for _ in range(1500):
    n = rng.randint(1, 3)
    cells = list(range(n * n))
    rng.shuffle(cells)
    g = [cells[i * n:(i + 1) * n] for i in range(n)]
    want = oracle778_bisect(g)
    n_t += 1
    check(swim(g) == want == oracle778_paths(g), f"778 random {g} -> {want}")
for _ in range(500):
    n = rng.randint(4, 8)
    cells = list(range(n * n))
    rng.shuffle(cells)
    g = [cells[i * n:(i + 1) * n] for i in range(n)]
    n_t += 1
    check(swim(g) == oracle778_bisect(g), f"778 random (big) {g}")
counts[778] = f"{n_t} grids, binary search + flood fill (every simple path up to 3 x 3)"

n_t = 0
for _ in range(1500):
    R, C = rng.choice([(1, 2), (2, 1), (2, 2), (1, 4), (2, 3), (3, 2), (3, 3), (2, 4), (4, 2)])
    g = [[rng.randint(0, 1) for _ in range(C)] for _ in range(R)]
    g[0][0] = g[R - 1][C - 1] = 0
    want = oracle2290_relax(g)
    n_t += 1
    check(obstacles(g) == want and (R * C > 9 or oracle2290_paths(g) == want), f"2290 random {g} -> {want}")
for _ in range(500):
    R, C = rng.randint(3, 9), rng.randint(3, 9)
    g = [[rng.randint(0, 1) for _ in range(C)] for _ in range(R)]
    g[0][0] = g[R - 1][C - 1] = 0
    n_t += 1
    check(obstacles(g) == oracle2290_relax(g), f"2290 random (big) {g}")
counts[2290] = f"{n_t} grids, Bellman-Ford relaxation (every simple path up to 9 cells)"

print(f"{EX} LeetCode examples; random tests: {counts}")
if FAILS:
    print(f"{len(FAILS)} FAILED")
    sys.exit(1)
print("ALL OK")
