#!/usr/bin/env python3
"""Check the hint-3 near-solutions of the graph problems added with S02 · E12 (site/data/problems.js).

    .venv\\Scripts\\python.exe -I tools\\check_hints_ep12.py            # check
    .venv\\Scripts\\python.exe -I tools\\check_hints_ep12.py --print    # print each transcription, flattened

For each problem (200, 695, 547, 133, 994, 130, 417, 127):
  1. the hint-3 text is read from site/data/problems.js (via node) and compared with a Python transcription of it
     (the transcription's lines, flattened with "; " -- " " after a line ending in ":" -- must reproduce the hint exactly);
  2. the transcription runs on the LeetCode examples (expected outputs typed from the problem pages; the independent
     oracle must agree with them too) and on >= 1,000 random small inputs against an oracle that does NOT flood:
     union-find for islands, areas and provinces (200, 695, 547), union-find with a virtual border node (130),
     a minute-by-minute simulation on grid copies (994), a separate downhill search from every cell (417),
     a layer-by-layer search on an explicit word graph built by comparing every pair of words (127), and a
     structural walk of both graphs for the clone (133: same lists, no shared node).
Exit code 1 on any failure; prints ALL OK otherwise.
"""
import json
import random
import subprocess
import sys
from collections import deque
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
IDS = (200, 695, 547, 133, 994, 130, 417, 127)
H3 = {pid: BANK[pid]["hints"][2] for pid in IDS if pid in BANK}
if not PRINT:
    check(len(H3) == len(IDS), "all 8 graph problems are in the bank")
    for pid in H3:
        p = BANK[pid]
        check(p["topic"] == "trees" and p.get("episode") == "ep12" and len(p["hints"]) == 3 and p["pattern"].startswith("Graph") and p["slug"] and p["hook"] and p["insight"],
              f"#{pid}: trees / ep12 / 3 hints / a Graph… pattern / slug, hook, insight")


def tied(pid, text):
    """the hint must be exactly this text (the flattened transcription)"""
    if PRINT:
        print(f"{pid}: {text}")
        return
    check(H3.get(pid) == text, f"#{pid} hint 3 == its transcription\n      hint: {H3.get(pid)!r}\n      tran: {text!r}")


def body_fn(name, args, body, extra=None):
    """a function from a transcribed body"""
    ns = {"deque": deque}
    ns.update(extra or {})
    exec(f"def {name}({args}):\n" + "\n".join("    " + l for l in body.strip("\n").split("\n")), ns)
    return ns[name]


class DSU:
    def __init__(self, items):
        self.p = {x: x for x in items}

    def find(self, x):
        while self.p[x] != x:
            self.p[x] = self.p[self.p[x]]
            x = self.p[x]
        return x

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.p[ra] = rb


def grid_components(grid, land):
    """union-find over the land cells (no flood): {root: [cells]}"""
    cells = [(r, c) for r, row in enumerate(grid) for c, v in enumerate(row) if v == land]
    d = DSU(cells)
    s = set(cells)
    for r, c in cells:
        for nb in ((r + 1, c), (r, c + 1)):
            if nb in s:
                d.union((r, c), nb)
    comps = {}
    for x in cells:
        comps.setdefault(d.find(x), []).append(x)
    return comps


EX = 0


def example(cond, what):
    global EX
    EX += 1
    check(cond, what)


# ================================================================================================================
# 200 Number of Islands
# ================================================================================================================
B200 = """
R, C = len(grid), len(grid[0])
seen, count = set(), 0
for r in range(R):
    for c in range(C):
        if grid[r][c] == '1' and (r, c) not in seen:
            count += 1
            seen.add((r, c))
            stack = [(r, c)]
            while stack:
                i, j = stack.pop()
                for a, b in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
                    if 0 <= a < R and 0 <= b < C and grid[a][b] == '1' and (a, b) not in seen:
                        seen.add((a, b))
                        stack.append((a, b))
return count
"""
tied(200, flatten(B200) + ".")
num_islands = body_fn("num_islands", "grid", B200)

# ================================================================================================================
# 695 Max Area of Island
# ================================================================================================================
B695 = """
R, C = len(grid), len(grid[0])
seen, best = set(), 0
for r in range(R):
    for c in range(C):
        if grid[r][c] == 1 and (r, c) not in seen:
            seen.add((r, c))
            stack, area = [(r, c)], 0
            while stack:
                i, j = stack.pop()
                area += 1
                for a, b in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
                    if 0 <= a < R and 0 <= b < C and grid[a][b] == 1 and (a, b) not in seen:
                        seen.add((a, b))
                        stack.append((a, b))
            best = max(best, area)
return best
"""
tied(695, flatten(B695) + ".")
max_area = body_fn("max_area", "grid", B695)

# ================================================================================================================
# 547 Number of Provinces
# ================================================================================================================
B547 = """
n, seen, count = len(isConnected), set(), 0
for s in range(n):
    if s not in seen:
        count += 1
        seen.add(s)
        stack = [s]
        while stack:
            i = stack.pop()
            for j in range(n):
                if isConnected[i][j] and j not in seen:
                    seen.add(j)
                    stack.append(j)
return count
"""
tied(547, flatten(B547) + ".")
provinces = body_fn("provinces", "isConnected", B547)

# ================================================================================================================
# 133 Clone Graph
# ================================================================================================================


class Node:
    def __init__(self, val=0, neighbors=None):
        self.val = val
        self.neighbors = neighbors if neighbors is not None else []


B133 = """
if not node:
    return None
copy = {node: Node(node.val)}
stack = [node]
while stack:
    old = stack.pop()
    for nb in old.neighbors:
        if nb not in copy:
            copy[nb] = Node(nb.val)
            stack.append(nb)
        copy[old].neighbors.append(copy[nb])
return copy[node]
"""
tied(133, flatten(B133) + ".")
clone = body_fn("clone", "node", B133, {"Node": Node})

# ================================================================================================================
# 994 Rotting Oranges
# ================================================================================================================
B994 = """
R, C = len(grid), len(grid[0])
q = deque((r, c) for r in range(R) for c in range(C) if grid[r][c] == 2)
fresh = sum(row.count(1) for row in grid)
minutes = 0
while q and fresh:
    minutes += 1
    for _ in range(len(q)):
        r, c = q.popleft()
        for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= a < R and 0 <= b < C and grid[a][b] == 1:
                grid[a][b] = 2
                fresh -= 1
                q.append((a, b))
return minutes if fresh == 0 else -1
"""
tied(994, flatten(B994) + ".")
rotting = body_fn("rotting", "grid", B994)

# ================================================================================================================
# 130 Surrounded Regions
# ================================================================================================================
B130 = """
R, C = len(board), len(board[0])
stack = [(r, c) for r in range(R) for c in range(C) if board[r][c] == 'O' and (r in (0, R - 1) or c in (0, C - 1))]
safe = set(stack)
while stack:
    r, c = stack.pop()
    for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
        if 0 <= a < R and 0 <= b < C and board[a][b] == 'O' and (a, b) not in safe:
            safe.add((a, b))
            stack.append((a, b))
for r in range(R):
    for c in range(C):
        if board[r][c] == 'O' and (r, c) not in safe:
            board[r][c] = 'X'
"""
tied(130, flatten(B130) + ".")
solve130 = body_fn("solve130", "board", B130)

# ================================================================================================================
# 417 Pacific Atlantic Water Flow
# ================================================================================================================
B417 = """
R, C = len(heights), len(heights[0])
def climb(starts):
    seen, stack = set(starts), list(starts)
    while stack:
        r, c = stack.pop()
        for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= a < R and 0 <= b < C and (a, b) not in seen and heights[a][b] >= heights[r][c]:
                seen.add((a, b))
                stack.append((a, b))
    return seen
pac = climb([(0, c) for c in range(C)] + [(r, 0) for r in range(R)])
atl = climb([(R - 1, c) for c in range(C)] + [(r, C - 1) for r in range(R)])
return [[r, c] for r, c in pac & atl]
"""
tied(417, flatten(B417) + ".")
pacific = body_fn("pacific", "heights", B417)

# ================================================================================================================
# 127 Word Ladder
# ================================================================================================================
B127 = """
words = set(wordList)
dist, q = {beginWord: 1}, deque([beginWord])
while q:
    w = q.popleft()
    if w == endWord:
        return dist[w]
    for i in range(len(w)):
        for ch in 'abcdefghijklmnopqrstuvwxyz':
            nxt = w[:i] + ch + w[i + 1:]
            if nxt in words and nxt not in dist:
                dist[nxt] = dist[w] + 1
                q.append(nxt)
return 0
"""
tied(127, flatten(B127) + ".")
ladder = body_fn("ladder", "beginWord, endWord, wordList", B127)

if PRINT:
    sys.exit(0)


# ================================================================================================================
# independent oracles (none of them floods)
# ================================================================================================================
def oracle200(grid):
    return len(grid_components(grid, "1"))


def oracle695(grid):
    return max((len(v) for v in grid_components(grid, 1).values()), default=0)


def oracle547(m):
    d = DSU(range(len(m)))
    for i in range(len(m)):
        for j in range(len(m)):
            if m[i][j]:
                d.union(i, j)
    return len({d.find(i) for i in range(len(m))})


def build(adj):
    nodes = [Node(i + 1) for i in range(len(adj))]
    for i, nbs in enumerate(adj):
        nodes[i].neighbors = [nodes[j - 1] for j in nbs]
    return nodes[0] if nodes else None


def walk(node):
    """the adjacency list (by value) of everything reachable, and the node identities"""
    if node is None:
        return [], set()
    seen, order = {id(node)}, [node]
    for x in order:
        for nb in x.neighbors:
            if id(nb) not in seen:
                seen.add(id(nb))
                order.append(nb)
    return [[nb.val for nb in x.neighbors] for x in sorted(order, key=lambda x: x.val)], seen


def oracle994(grid):
    """minute by minute on copies: everything fresh next to something rotten rots at once"""
    g = [row[:] for row in grid]
    t = 0
    while any(v == 1 for row in g for v in row):
        nxt = [row[:] for row in g]
        for r, row in enumerate(g):
            for c, v in enumerate(row):
                if v == 1 and any(0 <= a < len(g) and 0 <= b < len(row) and g[a][b] == 2 for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1))):
                    nxt[r][c] = 2
        if nxt == g:
            return -1
        g, t = nxt, t + 1
    return t


def oracle130(board):
    """union-find with a virtual BORDER node: an O survives iff it is joined to the border"""
    R, C = len(board), len(board[0])
    cells = [(r, c) for r in range(R) for c in range(C) if board[r][c] == "O"]
    d = DSU(cells + ["BORDER"])
    for r, c in cells:
        if r in (0, R - 1) or c in (0, C - 1):
            d.union((r, c), "BORDER")
        for nb in ((r + 1, c), (r, c + 1)):
            if nb in d.p and nb != "BORDER":
                d.union((r, c), nb)
    return [["X" if v == "O" and d.find((r, c)) != d.find("BORDER") else v for c, v in enumerate(row)] for r, row in enumerate(board)]


def oracle417(h):
    """from every cell, follow the water downhill (to neighbours no higher), breadth-first, and see which edges it hits"""
    R, C = len(h), len(h[0])
    res = []
    for r0 in range(R):
        for c0 in range(C):
            q, seen, pac, atl = deque([(r0, c0)]), {(r0, c0)}, False, False
            while q:
                r, c = q.popleft()
                pac = pac or r == 0 or c == 0
                atl = atl or r == R - 1 or c == C - 1
                for a, b in ((r - 1, c), (r, c - 1), (r + 1, c), (r, c + 1)):
                    if 0 <= a < R and 0 <= b < C and (a, b) not in seen and h[a][b] <= h[r][c]:
                        seen.add((a, b))
                        q.append((a, b))
            if pac and atl:
                res.append([r0, c0])
    return res


def oracle127(begin, end, wl):
    """an explicit graph (every pair of words compared letter by letter), then layer by layer"""
    if end not in wl:
        return 0
    nodes = list(dict.fromkeys([begin] + wl))
    adj = {a: [b for b in nodes if sum(x != y for x, y in zip(a, b)) == 1] for a in nodes}
    layer, seen, k = [begin], {begin}, 1
    while layer:
        if end in layer:
            return k
        nxt = []
        for a in layer:
            for b in adj[a]:
                if b not in seen:
                    seen.add(b)
                    nxt.append(b)
        layer, k = nxt, k + 1
    return 0


# ================================================================================================================
# LeetCode examples (expected outputs from the problem pages; the oracles must agree too)
# ================================================================================================================
G200 = [[["1", "1", "1", "1", "0"], ["1", "1", "0", "1", "0"], ["1", "1", "0", "0", "0"], ["0", "0", "0", "0", "0"]], [["1", "1", "0", "0", "0"], ["1", "1", "0", "0", "0"], ["0", "0", "1", "0", "0"], ["0", "0", "0", "1", "1"]]]
for g, want in zip(G200, (1, 3)):
    example(num_islands([r[:] for r in g]) == want == oracle200(g), f"200 example -> {want}")
G695 = [[0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0], [0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0], [0, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0], [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0]]
example(max_area(G695) == 6 == oracle695(G695), "695 example 1 -> 6")
example(max_area([[0, 0, 0, 0, 0, 0, 0, 0]]) == 0 == oracle695([[0] * 8]), "695 example 2 -> 0")
example(provinces([[1, 1, 0], [1, 1, 0], [0, 0, 1]]) == 2 == oracle547([[1, 1, 0], [1, 1, 0], [0, 0, 1]]), "547 example 1 -> 2")
example(provinces([[1, 0, 0], [0, 1, 0], [0, 0, 1]]) == 3 == oracle547([[1, 0, 0], [0, 1, 0], [0, 0, 1]]), "547 example 2 -> 3")
src = build([[2, 4], [1, 3], [2, 4], [1, 3]])
cl = clone(src)
example(walk(cl)[0] == [[2, 4], [1, 3], [2, 4], [1, 3]] and not (walk(cl)[1] & walk(src)[1]), "133 example 1: same lists, new nodes")
example(walk(clone(build([[]])))[0] == [[]] and clone(None) is None, "133 examples 2, 3: [[]], []")
for g, want in (([[2, 1, 1], [1, 1, 0], [0, 1, 1]], 4), ([[2, 1, 1], [0, 1, 1], [1, 0, 1]], -1), ([[0, 2]], 0)):
    example(rotting([r[:] for r in g]) == want == oracle994(g), f"994 example -> {want}")
B = [["X", "X", "X", "X"], ["X", "O", "O", "X"], ["X", "X", "O", "X"], ["X", "O", "X", "X"]]
W = [["X", "X", "X", "X"], ["X", "X", "X", "X"], ["X", "X", "X", "X"], ["X", "O", "X", "X"]]
b1 = [r[:] for r in B]
solve130(b1)
example(b1 == W == oracle130(B), "130 example 1")
b2 = [["X"]]
solve130(b2)
example(b2 == [["X"]] == oracle130([["X"]]), "130 example 2")
H = [[1, 2, 2, 3, 5], [3, 2, 3, 4, 4], [2, 4, 5, 3, 1], [6, 7, 1, 4, 5], [5, 1, 1, 2, 4]]
WH = [[0, 4], [1, 3], [1, 4], [2, 2], [3, 0], [3, 1], [4, 0]]
example(sorted(pacific(H)) == WH == sorted(oracle417(H)), "417 example 1 -> 7 cells")
example(pacific([[1]]) == [[0, 0]] == oracle417([[1]]), "417 example 2")
WL = ["hot", "dot", "dog", "lot", "log", "cog"]
example(ladder("hit", "cog", WL) == 5 == oracle127("hit", "cog", WL), "127 example 1 -> 5")
example(ladder("hit", "cog", WL[:-1]) == 0 == oracle127("hit", "cog", WL[:-1]), "127 example 2 -> 0")

# ================================================================================================================
# random tests (>= 1,000 each)
# ================================================================================================================
rng = random.Random(12)
counts = {}
n = 0
for _ in range(3000):
    R, C = rng.randint(1, 7), rng.randint(1, 7)
    p = rng.choice((0.3, 0.5, 0.7))
    g = [["1" if rng.random() < p else "0" for _ in range(C)] for _ in range(R)]
    n += 1
    check(num_islands([r[:] for r in g]) == oracle200(g), f"200 random {g}")
counts[200] = f"{n} grids (union-find)"

n = 0
for _ in range(3000):
    R, C = rng.randint(1, 7), rng.randint(1, 7)
    p = rng.choice((0.3, 0.5, 0.7))
    g = [[1 if rng.random() < p else 0 for _ in range(C)] for _ in range(R)]
    n += 1
    check(max_area([r[:] for r in g]) == oracle695(g), f"695 random {g}")
counts[695] = f"{n} grids (union-find sizes)"

n = 0
for _ in range(2000):
    k = rng.randint(1, 9)
    m = [[1 if i == j else 0 for j in range(k)] for i in range(k)]
    for i in range(k):
        for j in range(i + 1, k):
            if rng.random() < rng.choice((0.15, 0.3, 0.5)):
                m[i][j] = m[j][i] = 1
    n += 1
    check(provinces(m) == oracle547(m), f"547 random {m}")
counts[547] = f"{n} tables (union-find)"

n = 0
for _ in range(1500):
    k = rng.randint(1, 9)
    adj = [set() for _ in range(k)]
    for v in range(1, k):  # connected (LC: the graph is connected), plus extra edges -> cycles
        u = rng.randrange(v)
        adj[u].add(v + 1)
        adj[v].add(u + 1)
    for _ in range(rng.randint(0, 2 * k)):
        u, v = rng.randrange(k), rng.randrange(k)
        if u != v:
            adj[u].add(v + 1)
            adj[v].add(u + 1)
    lists = [sorted(s, key=lambda _: rng.random()) for s in adj]  # any neighbour order
    g0 = build(lists)
    c0 = clone(g0)
    w0, ids0 = walk(g0)
    w1, ids1 = walk(c0)
    n += 1
    check(w0 == w1 == lists and not (ids0 & ids1) and len(ids1) == k, f"133 random {lists}")
counts[133] = f"{n} graphs (structural walk: same lists, no shared node)"

n = 0
for _ in range(3000):
    R, C = rng.randint(1, 6), rng.randint(1, 6)
    g = [[rng.choice((0, 1, 1, 1, 2)) for _ in range(C)] for _ in range(R)]
    n += 1
    check(rotting([r[:] for r in g]) == oracle994(g), f"994 random {g}")
counts[994] = f"{n} grids (minute-by-minute simulation)"

n = 0
for _ in range(3000):
    R, C = rng.randint(1, 7), rng.randint(1, 7)
    bd = [[rng.choice("XOO") for _ in range(C)] for _ in range(R)]
    b = [r[:] for r in bd]
    solve130(b)
    n += 1
    check(b == oracle130(bd), f"130 random {bd}")
counts[130] = f"{n} boards (union-find with a border node)"

n = 0
for _ in range(2000):
    R, C = rng.randint(1, 6), rng.randint(1, 6)
    h = [[rng.randint(0, 5) for _ in range(C)] for _ in range(R)]
    n += 1
    check(sorted(pacific(h)) == sorted(oracle417(h)), f"417 random {h}")
counts[417] = f"{n} height maps (downhill search from every cell)"

n = 0
for _ in range(3000):
    L = rng.randint(1, 3)
    letters = "abcd"[: rng.randint(2, 4)]
    wl = ["".join(rng.choice(letters) for _ in range(L)) for _ in range(rng.randint(1, 9))]
    begin = "".join(rng.choice(letters) for _ in range(L))
    end = rng.choice(wl) if rng.random() < 0.85 else "".join(rng.choice(letters) for _ in range(L))
    if begin == end:
        continue
    n += 1
    check(ladder(begin, end, wl) == oracle127(begin, end, wl), f"127 random {begin} -> {end} {wl}")
check(n >= 1000, f"127: {n} random ladders")
counts[127] = f"{n} word lists (explicit graph, layer by layer)"

print(f"{EX} LeetCode examples; random tests: {counts}")
if FAILS:
    print(f"{len(FAILS)} FAILED")
    sys.exit(1)
print("ALL OK")
