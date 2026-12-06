#!/usr/bin/env python3
"""Check the hint-3 near-solutions of the union-find problems added with S02 · E14 (site/data/problems.js).

    .venv\\Scripts\\python.exe -I tools\\check_hints_ep14.py            # check
    .venv\\Scripts\\python.exe -I tools\\check_hints_ep14.py --print    # print each transcription, flattened

For each problem (684, 1319, 990, 721, 1584, 947):
  1. the hint-3 text is read from site/data/problems.js (via node) and compared with a Python transcription of it
     (the transcription's lines, flattened with "; " -- " " after a line ending in ":" -- must reproduce the hint exactly);
  2. the transcription runs on the LeetCode examples (expected outputs from the problem pages; the independent
     oracle must agree with them too) and on >= 1,000 random small inputs against an oracle that never uses
     union-find:
       684   remove edges from the back and search what's left (the video's brute force), and, separately, peel
             leaves until only the cycle is left and take its last edge in the input;
       1319  a breadth-first search over whole cable layouts (one move = unplug a cable, plug it between two
             computers that aren't directly linked) for the fewest moves to a connected network;
       990   every assignment of numbers to the letters used;
       721   merge any two groups of accounts that share an email until nothing changes;
       1584  the cheapest of all spanning trees (every set of n - 1 links that connects, n <= 6) and Prim's
             algorithm (n <= 12);
       947   a memoised search over every removal order (the set of stones left).
Exit code 1 on any failure; prints ALL OK otherwise.
"""
import itertools
import json
import random
import subprocess
import sys
from collections import defaultdict, deque
from functools import lru_cache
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
IDS = (684, 1319, 990, 721, 1584, 947)
H3 = {pid: BANK[pid]["hints"][2] for pid in IDS if pid in BANK}
if not PRINT:
    check(len(H3) == len(IDS), "all 6 union-find problems are in the bank")
    for pid in H3:
        p = BANK[pid]
        check(p["topic"] == "trees" and p.get("episode") == "ep14" and len(p["hints"]) == 3 and p["pattern"].startswith("Union-Find") and p["slug"] and p["hook"] and p["insight"],
              f"#{pid}: trees / ep14 / 3 hints / a Union-Find… pattern / slug, hook, insight")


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
# the oracles (none of them uses union-find)
# ================================================================================================================
def connected(n, pairs, nodes):
    """BFS: do the pairs connect every node in `nodes`?"""
    nodes = list(nodes)
    if not nodes:
        return True
    adj = defaultdict(list)
    for a, b in pairs:
        adj[a].append(b)
        adj[b].append(a)
    seen, q = {nodes[0]}, deque([nodes[0]])
    while q:
        u = q.popleft()
        for v in adj[u]:
            if v not in seen:
                seen.add(v)
                q.append(v)
    return all(x in seen for x in nodes)


def oracle684_remove(edges):
    """the statement, word for word: try removing edges from the back; the first removal that leaves a tree wins"""
    n = len(edges)
    for skip in range(n - 1, -1, -1):
        rest = [e for i, e in enumerate(edges) if i != skip]
        if connected(n, rest, range(1, n + 1)):
            return edges[skip]
    return None


def oracle684_peel(edges):
    """peel leaves (degree-1 nodes) until only the cycle is left; answer = its edge that comes last in the input"""
    n = len(edges)
    deg = [0] * (n + 1)
    adj = defaultdict(set)
    for a, b in edges:
        adj[a].add(b)
        adj[b].add(a)
        deg[a] += 1
        deg[b] += 1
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
    cyc = [e for e in edges if e[0] in alive and e[1] in alive]
    return cyc[-1] if cyc else None


def oracle1319(n, connections):
    """BFS over cable layouts: one move unplugs a cable and plugs it between two computers that aren't directly linked"""
    pairs = [frozenset(p) for p in itertools.combinations(range(n), 2)]
    start = frozenset(frozenset(c) for c in connections)

    def ok(state):
        return connected(n, [tuple(p) for p in state], range(n))

    seen, q = {start: 0}, deque([start])
    while q:
        s = q.popleft()
        if ok(s):
            return seen[s]
        for e in s:
            for p in pairs:
                if p not in s:
                    t = (s - {e}) | {p}
                    if t not in seen:
                        seen[t] = seen[s] + 1
                        q.append(t)
    return -1


def oracle990(equations):
    """try every assignment of the numbers 0..k-1 to the k letters used"""
    letters = sorted({e[0] for e in equations} | {e[3] for e in equations})
    k = len(letters)
    for vals in itertools.product(range(k), repeat=k):
        v = dict(zip(letters, vals))
        if all((v[e[0]] == v[e[3]]) == (e[1] == "=") for e in equations):
            return True
    return False


def oracle721(accounts):
    """merge any two groups that share an email until nothing changes"""
    groups = [[i] for i in range(len(accounts))]
    emails = [set(a[1:]) for a in accounts]
    changed = True
    while changed:
        changed = False
        for x in range(len(groups)):
            for y in range(x + 1, len(groups)):
                ex = set().union(*(emails[i] for i in groups[x]))
                ey = set().union(*(emails[i] for i in groups[y]))
                if ex & ey:
                    groups[x] += groups[y]
                    del groups[y]
                    changed = True
                    break
            if changed:
                break
    out = []
    for g in groups:
        out.append([accounts[g[0]][0]] + sorted(set().union(*(emails[i] for i in g))))
    return out


def canon721(res):
    return sorted([r[0]] + list(r[1:]) for r in res)


def dist(p, q):
    return abs(p[0] - q[0]) + abs(p[1] - q[1])


def oracle1584_trees(points):
    """the cheapest of all spanning trees: every set of n - 1 links that connects all the points"""
    n = len(points)
    if n == 1:
        return 0
    pairs = list(itertools.combinations(range(n), 2))
    best = None
    for tree in itertools.combinations(pairs, n - 1):
        if connected(n, tree, range(n)):
            c = sum(dist(points[a], points[b]) for a, b in tree)
            best = c if best is None else min(best, c)
    return best


def oracle1584_prim(points):
    n = len(points)
    INF = float("inf")
    best = [INF] * n
    best[0] = 0
    done = [False] * n
    total = 0
    for _ in range(n):
        u = min((i for i in range(n) if not done[i]), key=lambda i: best[i])
        done[u] = True
        total += best[u]
        for v in range(n):
            if not done[v]:
                best[v] = min(best[v], dist(points[u], points[v]))
    return total


def oracle947(stones):
    """memoised search over the set of stones left: the most removals"""
    n = len(stones)

    @lru_cache(maxsize=None)
    def best(mask):
        out = 0
        for i in range(n):
            if mask >> i & 1:
                if any(j != i and (mask >> j & 1) and (stones[i][0] == stones[j][0] or stones[i][1] == stones[j][1]) for j in range(n)):
                    out = max(out, 1 + best(mask & ~(1 << i)))
        return out

    return best((1 << n) - 1)


# ================================================================================================================
# 684 Redundant Connection
# ================================================================================================================
B684 = """
n = len(edges)
parent, size = list(range(n + 1)), [1] * (n + 1)
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
for a, b in edges:
    ra, rb = find(a), find(b)
    if ra == rb:
        return [a, b]
    if size[ra] < size[rb]:
        ra, rb = rb, ra
    parent[rb] = ra
    size[ra] += size[rb]
"""
tied(684, flatten(B684) + ".")
redundant = body_fn("redundant", "edges", B684)

# ================================================================================================================
# 1319 Number of Operations to Make Network Connected
# ================================================================================================================
B1319 = """
if len(connections) < n - 1:
    return -1
parent = list(range(n))
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
groups = n
for a, b in connections:
    ra, rb = find(a), find(b)
    if ra != rb:
        parent[ra] = rb
        groups -= 1
return groups - 1
"""
tied(1319, flatten(B1319) + ".")
make_connected = body_fn("make_connected", "n, connections", B1319)

# ================================================================================================================
# 990 Satisfiability of Equality Equations
# ================================================================================================================
B990 = """
parent = list(range(26))
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
for e in equations:
    if e[1] == '=':
        parent[find(ord(e[0]) - 97)] = find(ord(e[3]) - 97)
return all(find(ord(e[0]) - 97) != find(ord(e[3]) - 97) for e in equations if e[1] == '!')
"""
tied(990, flatten(B990) + ".")
equations_possible = body_fn("equations_possible", "equations", B990)

# ================================================================================================================
# 721 Accounts Merge
# ================================================================================================================
B721 = """
parent = list(range(len(accounts)))
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
owner = {}
for i, acc in enumerate(accounts):
    for email in acc[1:]:
        if email in owner:
            parent[find(i)] = find(owner[email])
        else:
            owner[email] = i
groups = defaultdict(list)
for email, i in owner.items():
    groups[find(i)].append(email)
return [[accounts[r][0]] + sorted(emails) for r, emails in groups.items()]
"""
tied(721, flatten(B721) + ".")
accounts_merge = body_fn("accounts_merge", "accounts", B721)

# ================================================================================================================
# 1584 Min Cost to Connect All Points (Kruskal)
# ================================================================================================================
B1584 = """
n = len(points)
parent = list(range(n))
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
edges = sorted((abs(points[i][0] - points[j][0]) + abs(points[i][1] - points[j][1]), i, j) for i in range(n) for j in range(i + 1, n))
total = 0
for w, i, j in edges:
    ri, rj = find(i), find(j)
    if ri != rj:
        parent[ri] = rj
        total += w
return total
"""
tied(1584, flatten(B1584) + ".")
min_cost = body_fn("min_cost", "points", B1584)

# ================================================================================================================
# 947 Most Stones Removed with Same Row or Column
# ================================================================================================================
B947 = """
parent = {}
def find(x):
    parent.setdefault(x, x)
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
for r, c in stones:
    parent[find(r)] = find(c + 10001)
return len(stones) - len({find(r) for r, c in stones})
"""
tied(947, flatten(B947) + ".")
remove_stones = body_fn("remove_stones", "stones", B947)

if PRINT:
    sys.exit(0)

# ================================================================================================================
# LeetCode examples (expected outputs from the problem pages; the oracles must agree too)
# ================================================================================================================
for e_, want in [([[1, 2], [1, 3], [2, 3]], [2, 3]), ([[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]], [1, 4])]:
    example(redundant(e_) == want == oracle684_remove(e_) == oracle684_peel(e_), f"684 example {e_} -> {want}")
for n_, c_, want in [(4, [[0, 1], [0, 2], [1, 2]], 1), (6, [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3]], 2), (6, [[0, 1], [0, 2], [0, 3], [1, 2]], -1)]:
    example(make_connected(n_, c_) == want == oracle1319(n_, c_), f"1319 example {n_} {c_} -> {want}")
# examples 1-2 of the current page, 3-5 from the original version of the page
for eq_, want in [(["a==b", "b!=a"], False), (["b==a", "a==b"], True), (["a==b", "b==c", "a==c"], True), (["a==b", "b!=c", "c==a"], False), (["c==c", "b==d", "x!=z"], True)]:
    example(equations_possible(eq_) == want == oracle990(eq_), f"990 example {eq_} -> {want}")
A1 = [["John", "johnsmith@mail.com", "john_newyork@mail.com"], ["John", "johnsmith@mail.com", "john00@mail.com"], ["Mary", "mary@mail.com"], ["John", "johnnybravo@mail.com"]]
W1 = [["John", "john00@mail.com", "john_newyork@mail.com", "johnsmith@mail.com"], ["Mary", "mary@mail.com"], ["John", "johnnybravo@mail.com"]]
A2 = [["Gabe", "Gabe0@m.co", "Gabe3@m.co", "Gabe1@m.co"], ["Kevin", "Kevin3@m.co", "Kevin5@m.co", "Kevin0@m.co"], ["Ethan", "Ethan5@m.co", "Ethan4@m.co", "Ethan0@m.co"], ["Hanzo", "Hanzo3@m.co", "Hanzo1@m.co", "Hanzo0@m.co"], ["Fern", "Fern5@m.co", "Fern1@m.co", "Fern0@m.co"]]
W2 = [["Ethan", "Ethan0@m.co", "Ethan4@m.co", "Ethan5@m.co"], ["Gabe", "Gabe0@m.co", "Gabe1@m.co", "Gabe3@m.co"], ["Hanzo", "Hanzo0@m.co", "Hanzo1@m.co", "Hanzo3@m.co"], ["Kevin", "Kevin0@m.co", "Kevin3@m.co", "Kevin5@m.co"], ["Fern", "Fern0@m.co", "Fern1@m.co", "Fern5@m.co"]]
for a_, want in [(A1, W1), (A2, W2)]:
    got = accounts_merge(a_)
    example(canon721(got) == canon721(want) == canon721(oracle721(a_)) and all(r[1:] == sorted(r[1:]) for r in got), f"721 example -> {want} ({got})")
# examples 1-2 of the current page, 3-5 from the original version of the page
for p_, want in [([[0, 0], [2, 2], [3, 10], [5, 2], [7, 0]], 20), ([[3, 12], [-2, 5], [-4, 1]], 18), ([[0, 0], [1, 1], [1, 0], [-1, 1]], 4), ([[-1000000, -1000000], [1000000, 1000000]], 4000000), ([[0, 0]], 0)]:
    example(min_cost(p_) == want == oracle1584_prim(p_) == (oracle1584_trees(p_) if len(p_) <= 6 else want), f"1584 example {p_} -> {want}")
for s_, want in [([[0, 0], [0, 1], [1, 0], [1, 2], [2, 1], [2, 2]], 5), ([[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]], 3), ([[0, 0]], 0)]:
    example(remove_stones(s_) == want == oracle947(s_), f"947 example {s_} -> {want}")

# ================================================================================================================
# random tests
# ================================================================================================================
rng = random.Random(14)
counts = {}


def rand_684(n):
    """a random tree on 1..n plus one extra edge, every edge written [small, big], in a random order"""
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
    es = [list(e) for e in es]
    rng.shuffle(es)
    return es


n = 0
for _ in range(3000):
    k = rng.randint(3, 12)
    e_ = rand_684(k)
    want = oracle684_remove(e_)
    n += 1
    check(redundant(e_) == want == oracle684_peel(e_), f"684 random {e_}")
counts[684] = f"{n} graphs (remove-and-search == leaf peeling)"

n = n_neg = 0
for _ in range(1700):
    k = rng.randint(1, 5)
    allp = list(itertools.combinations(range(k), 2))
    m = rng.randint(1, len(allp)) if allp else 0
    if m == 0:
        continue
    c_ = [list(p) for p in rng.sample(allp, m)]
    for p in c_:
        if rng.random() < 0.5:
            p.reverse()
    want = oracle1319(k, c_)
    n += 1
    n_neg += want == -1
    check(make_connected(k, c_) == want, f"1319 random {k} {c_} -> {want}")
check(n_neg >= 100 and n - n_neg >= 400, f"1319: both cases covered ({n - n_neg} possible, {n_neg} impossible)")
counts[1319] = f"{n} networks ({n_neg} impossible), BFS over cable layouts"

n = n_true = 0
for _ in range(2500):
    letters = rng.sample("abcdefgh", rng.randint(1, 5))
    eq_ = [rng.choice(letters) + rng.choice(("==", "!=")) + rng.choice(letters) for _ in range(rng.randint(1, 7))]
    want = oracle990(eq_)
    n += 1
    n_true += want
    check(equations_possible(eq_) == want, f"990 random {eq_} -> {want}")
check(n_true >= 300 and n - n_true >= 300, f"990: both answers covered ({n_true} true, {n - n_true} false)")
counts[990] = f"{n} systems ({n_true} satisfiable), every assignment"

n = 0
NAMES = ["Ann", "Bo", "Cy", "Ann"]
for _ in range(1500):
    people = rng.randint(1, 4)
    accounts = []
    for p in range(people):
        name = NAMES[p]  # two different people may share the name "Ann"
        pool = [f"{name.lower()}{p}_{k}@x.io" for k in range(rng.randint(1, 5))]
        for _ in range(rng.randint(1, 3)):
            accounts.append([name] + rng.sample(pool, rng.randint(1, len(pool))))
    rng.shuffle(accounts)
    got = accounts_merge(accounts)
    n += 1
    check(canon721(got) == canon721(oracle721(accounts)) and all(r[1:] == sorted(r[1:]) for r in got), f"721 random {accounts}")
counts[721] = f"{n} account lists (merge-until-stable)"

n = 0
for _ in range(1200):
    k = rng.randint(1, 6)
    pts = rng.sample([[x, y] for x in range(-4, 5) for y in range(-4, 5)], k)
    n += 1
    check(min_cost(pts) == oracle1584_trees(pts) == oracle1584_prim(pts), f"1584 random {pts}")
for _ in range(800):
    k = rng.randint(7, 12)
    pts = rng.sample([[x, y] for x in range(-30, 31) for y in range(-30, 31)], k)
    n += 1
    check(min_cost(pts) == oracle1584_prim(pts), f"1584 random {pts}")
counts[1584] = f"{n} point sets (all spanning trees for n <= 6, Prim's above)"

n = 0
for _ in range(2000):
    k = rng.randint(1, 8)
    st = rng.sample([[x, y] for x in range(4) for y in range(4)], k)
    n += 1
    check(remove_stones(st) == oracle947(st), f"947 random {st}")
counts[947] = f"{n} stone sets (search over removal orders)"

print(f"{EX} LeetCode examples; random tests: {counts}")
if FAILS:
    print(f"{len(FAILS)} FAILED")
    sys.exit(1)
print("ALL OK")
