#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E09 (TREES THINK RECURSIVELY) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep09\\compute_numbers.py

Recomputes every on-screen number, tree, trace and checkpoint answer with assertions, runs every code listing the
video shows in a fresh CPython process (each must be valid Python that solves its problem), checks every checkpoint
option (exactly one is right), and writes numbers.json next to this file. scenes.tsx imports numbers.json for its
trees, traces and code. Exit code 1 if anything disagrees.
"""
import itertools
import json
import random
import re
import subprocess
import sys
from collections import deque
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
sys.setrecursionlimit(100000)

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
FAILS = []


def check(cond, what):
    if not cond:
        FAILS.append(what)
        print("  FAIL:", what)


def run_listing(code, tail, timeout=300):
    """run a code listing + a test tail in a fresh CPython process; return (stdout, returncode)"""
    p = subprocess.run([sys.executable, "-I", "-c", code + "\n" + tail], capture_output=True, text=True, timeout=timeout)
    if p.returncode != 0:
        print(p.stderr[-1200:])
    return p.stdout.strip(), p.returncode


def load(code, name, extra=None):
    ns = dict(extra or {})
    exec(code, ns)
    return ns[name]


out = {}
RATE = 10**7  # simple Python steps per second (the site's Constraint Flick model)

# --------------------------------------------------------------------------------------------------
# trees: LeetCode level-order lists <-> nodes; node ids are paths ("r", "rL", "rLR", ...)
# --------------------------------------------------------------------------------------------------
TREENODE = """class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right"""
exec(TREENODE)


def build(lst):
    """LeetCode level order (None = missing) -> TreeNode"""
    if not lst or lst[0] is None:
        return None
    it = iter(lst)
    root = TreeNode(next(it))
    q = deque([root])
    while q:
        n = q.popleft()
        for side in ("left", "right"):
            try:
                v = next(it)
            except StopIteration:
                return root
            if v is not None:
                c = TreeNode(v)
                setattr(n, side, c)
                q.append(c)
    return root


def to_list(root):
    res, q = [], deque([root])
    while q:
        n = q.popleft()
        if n is None:
            res.append(None)
            continue
        res.append(n.val)
        q.append(n.left)
        q.append(n.right)
    while res and res[-1] is None:
        res.pop()
    return res


def ids(root):
    """node -> path id"""
    m = {}

    def go(n, p):
        if n:
            m[id(n)] = p
            go(n.left, p + "L")
            go(n.right, p + "R")

    go(root, "r")
    return m


def spec(root):
    """the tree for the scenes: nodes (id, value, children, depth) + pre / post / bfs orders + empty child slots"""
    nid = ids(root)
    nodes, pre, post, empty = [], [], [], []

    def go(n, d, parent):
        i = nid[id(n)]
        pre.append(i)
        nodes.append({"id": i, "v": n.val, "l": nid[id(n.left)] if n.left else None, "r": nid[id(n.right)] if n.right else None, "d": d, "p": parent})
        for side, c in (("L", n.left), ("R", n.right)):
            if c:
                go(c, d + 1, i)
            else:
                empty.append(i + side)
        post.append(i)

    go(root, 0, None)
    bfs, q = [], deque([root])
    while q:
        n = q.popleft()
        bfs.append(nid[id(n)])
        q.extend(c for c in (n.left, n.right) if c)
    return {"nodes": nodes, "pre": pre, "post": post, "bfs": bfs, "empty": empty, "list": to_list(root)}


def all_nodes(root):
    return [] if not root else [root] + all_nodes(root.left) + all_nodes(root.right)


def h_ref(n):
    return 0 if not n else 1 + max(h_ref(n.left), h_ref(n.right))


def diam_ref(root):
    """reference: the longest path between any two nodes, by BFS from every node over the undirected tree (edges)"""
    ns = all_nodes(root)
    if not ns:
        return 0
    adj = {id(n): [] for n in ns}
    for n in ns:
        for c in (n.left, n.right):
            if c:
                adj[id(n)].append(c)
                adj[id(c)].append(n)
    best = 0
    for s in ns:
        dist = {id(s): 0}
        q = deque([s])
        while q:
            u = q.popleft()
            for w in adj[id(u)]:
                if id(w) not in dist:
                    dist[id(w)] = dist[id(u)] + 1
                    q.append(w)
        best = max(best, max(dist.values()))
    return best


def random_shape(rng, n, vals):
    """random shape: each new node takes a random free child slot"""
    if n == 0:
        return None
    root = TreeNode(vals[0])
    slots = [(root, "left"), (root, "right")]
    for v in vals[1:]:
        parent, side = slots.pop(rng.randrange(len(slots)))
        c = TreeNode(v)
        setattr(parent, side, c)
        slots += [(c, "left"), (c, "right")]
    return root


def rand_tree(rng, n, lo=-5, hi=5):
    return random_shape(rng, n, [rng.randint(lo, hi) for _ in range(n)])


def chain(n):
    root = None
    for v in range(n, 0, -1):
        root = TreeNode(v, root)  # every node has only a left child
    return root


# --------------------------------------------------------------------------------------------------
# 01 · COLD OPEN — LC 543, step 1 (constraints), step 2 (brute force)
# --------------------------------------------------------------------------------------------------
EX = [1, 2, 3, 4, 5]  # LC 543 example 1
ex = build(EX)
check(diam_ref(ex) == 3 and diam_ref(build([1, 2])) == 1, "LC 543 examples: [1, 2, 3, 4, 5] -> 3, [1, 2] -> 1")
exs = spec(ex)
by_id = {nd["id"]: nd for nd in exs["nodes"]}
PATH543 = ["rLL", "rL", "r", "rR"]  # 4 -> 2 -> 1 -> 3, as narrated
check([by_id[i]["v"] for i in PATH543] == [4, 2, 1, 3], "the narrated path is 4, 2, 1, 3")
check(all(by_id[PATH543[k + 1]]["id"] in (by_id[PATH543[k]]["p"], by_id[PATH543[k]]["l"], by_id[PATH543[k]]["r"]) for k in range(3)), "4 -> 2 -> 1 -> 3 is a path (each step is an edge)")
check(len(PATH543) - 1 == diam_ref(ex), "that path has 3 edges = the diameter")

# step 1: constraints. 1 <= nodes <= 10^4, -100 <= val <= 100
N_MAX = 10**4
LIMIT_PROBE = """import sys
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right
def height(node):
    if not node:
        return 0
    return 1 + max(height(node.left), height(node.right))
root = None
for v in range(10**4):
    root = TreeNode(v, root)
lim = sys.getrecursionlimit()
try:
    height(root)
    print(lim, 'ok')
except RecursionError:
    print(lim, 'RecursionError')
sys.setrecursionlimit(10**5)
print(height(root))"""
got, rc = run_listing(LIMIT_PROBE, "")
check(rc == 0 and got.split("\n") == ["1000 RecursionError", "10000"], f"plain Python: limit 1000, a 10^4 chain raises RecursionError; with sys.setrecursionlimit(10**5) it returns 10000 ({got!r})")
DEFAULT_LIMIT = 1000

# step 2: brute force -- try every node as the bend, measure both heights from scratch
BRUTE = """def height(node):      # longest path down, in nodes
    if not node:
        return 0
    return 1 + max(height(node.left),
                   height(node.right))

def brute(root):       # try every node as the bend
    if not root:
        return 0
    here = height(root.left) + height(root.right)
    return max(here, brute(root.left),
               brute(root.right))"""
SETUP = TREENODE + """
import random, sys
sys.setrecursionlimit(10**5)
def build(lst):
    if not lst:
        return None
    nodes = [TreeNode(v) if v is not None else None for v in lst]
    kids = iter(nodes[1:])
    for n in nodes:
        if n:
            n.left, n.right = next(kids, None), next(kids, None)
    return nodes[0]
"""
TEST_BRUTE = SETUP + "print(brute(build([1, 2, 3, 4, 5])), brute(build([1, 2])), brute(build([1, 2, None, 3, 4, 5, None, 6, 7])), brute(None))\n"
got, rc = run_listing(BRUTE, TEST_BRUTE)
check(rc == 0 and got == "3 1 4 0", f"brute.py runs: LC 543 examples 3, 1; the 7 nodes -> 4; empty -> 0 ({got!r})")
brute = load(BRUTE, "brute")
height = load(BRUTE, "height")
rng = random.Random(543)
for _ in range(3000):
    t = rand_tree(rng, rng.randint(0, 12))
    check(brute(t) == diam_ref(t), "brute == BFS-from-every-node reference")


def brute_trace(root):
    """the brute force's run: per bend candidate (pre-order of brute calls), the nodes height() visits on each side"""
    nid = ids(root)
    rows, visits = [], {}

    def h_visit(n, acc):
        if not n:
            return 0
        acc.append(nid[id(n)])
        visits[nid[id(n)]] = visits.get(nid[id(n)], 0) + 1
        return 1 + max(h_visit(n.left, acc), h_visit(n.right, acc))

    def b(n):
        if not n:
            return 0
        la, ra = [], []
        l, r = h_visit(n.left, la), h_visit(n.right, ra)
        rows.append({"id": nid[id(n)], "l": l, "r": r, "here": l + r, "left": la, "right": ra})
        return max(l + r, b(n.left), b(n.right))

    best = b(root)
    return rows, visits, best


brows, bvisits, bbest = brute_trace(ex)
check(bbest == 3 and [r["here"] for r in brows] == [3, 2, 0, 0, 0], f"brute on [1,2,3,4,5]: bends 3 2 0 0 0 -> 3 ({[r['here'] for r in brows]})")
check(bvisits == {"rL": 1, "rLL": 2, "rLR": 2, "rR": 1}, f"brute re-measures 4 and 5 twice ({bvisits})")
check(sum(bvisits.values()) == 6, "6 height visits on the 5-node example")


def brute_steps(root):
    _, v, _ = brute_trace(root)
    return sum(v.values())


for n in (10, 100, 2000):
    check(brute_steps(chain(n)) == n * (n - 1) // 2, f"a chain of {n}: the brute force's height() visits n(n-1)/2 nodes")
worst = N_MAX * (N_MAX - 1) // 2
check(worst == 49_995_000 and round(worst / 10**7) == 5, f"a 10^4 chain: n(n-1)/2 = {worst:,} ~ 5*10^7 ('fifty million steps')")
secs = worst / RATE
check(round(secs) == 5, f"5*10^7 steps at 10^7/s = {secs:.2f} s ~ 5 s")
check(N_MAX / RATE * 1000 == 1, "one pass: 10^4 steps ~ 1 ms")
CHAIN_SHOW = 9
out["open"] = {
    "ex": exs,
    "exDiameter": 3,
    "path": PATH543,
    "nMax": N_MAX,
    "valMin": -100,
    "valMax": 100,
    "limit": DEFAULT_LIMIT,
    "worst": worst,
    "rate": RATE,
    "seconds": round(secs),
    "passMs": round(N_MAX / RATE * 1000),
    "bruteCode": BRUTE,
    "bruteRows": brows,
    "bruteVisits": bvisits,
    "chainShow": CHAIN_SHOW,
}

# --------------------------------------------------------------------------------------------------
# 02 · SMALL CASES — the seven nodes: where it bends, what each subtree reports (step 3)
# --------------------------------------------------------------------------------------------------
SEVEN = [1, 2, None, 3, 4, 5, None, 6, 7]
seven = build(SEVEN)
ss = spec(seven)
sid = {nd["id"]: nd for nd in ss["nodes"]}
check([sid[i]["v"] for i in ss["bfs"]] == [1, 2, 3, 4, 5, 6, 7], "the 7 nodes are labelled 1..7 in level order")
check(sid["r"]["l"] == "rL" and sid["r"]["r"] is None, "the root 1 has only a left child, 2")
check((sid["rL"]["l"], sid["rL"]["r"]) == ("rLL", "rLR") and (sid["rLL"]["l"], sid["rLL"]["r"]) == ("rLLL", None) and (sid["rLR"]["l"], sid["rLR"]["r"]) == ("rLRL", "rLRR"), "2 -> (3, 4); 3 -> (5, -); 4 -> (6, 7)")
VAL = {i: sid[i]["v"] for i in sid}
nid7 = ids(seven)
H, BEND = {}, {}
for n in all_nodes(seven):
    H[nid7[id(n)]] = h_ref(n)
    BEND[nid7[id(n)]] = h_ref(n.left) + h_ref(n.right)
check({VAL[i]: H[i] for i in H} == {1: 4, 2: 3, 3: 2, 4: 2, 5: 1, 6: 1, 7: 1}, f"heights: 5 6 7 -> 1, 3 4 -> 2, 2 -> 3, root -> 4 ({ {VAL[i]: H[i] for i in H} })")
check({VAL[i]: BEND[i] for i in BEND} == {1: 3, 2: 4, 3: 1, 4: 2, 5: 0, 6: 0, 7: 0}, f"left + right at every node ({ {VAL[i]: BEND[i] for i in BEND} })")
check(max(BEND.values()) == 4 == diam_ref(seven) == brute(seven) and [i for i in BEND if BEND[i] == 4] == ["rL"], "the best bend is node 2 only: 2 + 2 = 4 = the brute force")
PATH7 = ["rLLL", "rLL", "rL", "rLR", "rLRL"]  # 5 -> 3 -> 2 -> 4 -> 6
check([VAL[i] for i in PATH7] == [5, 3, 2, 4, 6] and len(PATH7) - 1 == 4, "the narrated path 5 3 2 4 6: four edges")
check("r" not in PATH7, "the root isn't on the path")
# cp1: where does it bend? A root (3), B node 3 (1), C node 2 (4), D node 4 (2)
cp1_vals = [BEND["r"], BEND["rLL"], BEND["rL"], BEND["rLR"]]
check(cp1_vals == [3, 1, 4, 2] and max(cp1_vals) == cp1_vals[2] and cp1_vals.count(4) == 1, f"cp1: through 1 / 3 / 2 / 4 = {cp1_vals}; only C (node 2) reaches 4")
check(H["r"] - 1 == 3, "cp1 explain: the longest path through the root is 3 edges (5 3 2 1)")
POST7 = ss["post"]
check([VAL[i] for i in POST7] == [5, 3, 6, 7, 4, 2, 1], "post-order (the order the reports come back): 5 3 6 7 4 2 1")
check(sorted(ss["empty"]) == sorted(["rR", "rLLR", "rLLLL", "rLLLR", "rLRLL", "rLRLR", "rLRRL", "rLRRR"]) and len(ss["empty"]) == 8, "8 empty child slots (n + 1) report 0")
out["small"] = {"seven": ss, "H": H, "bend": BEND, "path": PATH7, "alt": "rLRR", "cp1": cp1_vals}

# --------------------------------------------------------------------------------------------------
# 03 · ONE PASS — reduce (step 4): each call returns its height and records left + right
# --------------------------------------------------------------------------------------------------
_, v7, _ = brute_trace(seven)
check({VAL[i]: v7[i] for i in v7} == {2: 1, 3: 2, 4: 2, 5: 3, 6: 3, 7: 3}, f"brute on the 7 nodes re-measures 5 6 7 three times, 3 4 twice ({ {VAL[i]: v7[i] for i in v7} })")
check(sum(v7.values()) == 14, "14 height visits by the brute force on the 7 nodes, 7 by one pass")
ONEPASS = """def diameter(root):
    best = 0
    def height(node):
        nonlocal best
        if not node:
            return 0
        left = height(node.left)
        right = height(node.right)
        best = max(best, left + right)
        return 1 + max(left, right)
    height(root)
    return best"""
TEST_ONE = SETUP + """
rng = random.Random(9)
def rnd(n):
    if n == 0:
        return None
    root = TreeNode(rng.randint(-100, 100))
    slots = [(root, 'left'), (root, 'right')]
    for _ in range(n - 1):
        p, s = slots.pop(rng.randrange(len(slots)))
        c = TreeNode(rng.randint(-100, 100))
        setattr(p, s, c)
        slots += [(c, 'left'), (c, 'right')]
    return root
bad = 0
for _ in range(3000):
    t = rnd(rng.randint(1, 14))
    bad += diameter(t) != brute(t)
c = None
for v in range(10**4):
    c = TreeNode(v, c)
print(bad, diameter(build([1, 2, 3, 4, 5])), diameter(build([1, 2])), diameter(build([1, 2, None, 3, 4, 5, None, 6, 7])), diameter(c))
"""
got, rc = run_listing(BRUTE + "\n" + ONEPASS, TEST_ONE)
check(rc == 0 and got == "0 3 1 4 9999", f"one pass == brute on 3000 random trees; LC examples 3, 1; the 7 nodes 4; a 10^4 chain -> 9999 with the raised limit ({got!r})")
HEIGHT_CODE = """def height(node):
    if not node:
        return 0
    left = height(node.left)
    right = height(node.right)
    return 1 + max(left, right)"""
got, rc = run_listing(HEIGHT_CODE, SETUP + "print(height(build([1, 2, None, 3, 4, 5, None, 6, 7])), height(build([1, 2, 3, 4, 5])), height(None))\n")
check(rc == 0 and got == "4 3 0", f"height() listing: the 7 nodes 4, [1,2,3,4,5] 3, empty 0 ({got!r})")
hfn = load(HEIGHT_CODE, "height")
rng = random.Random(4)
for _ in range(1000):
    t = rand_tree(rng, rng.randint(0, 12))
    check(hfn(t) == h_ref(t), "height() listing == the reference height")
HL = HEIGHT_CODE.split("\n")
check([HL[k].strip() for k in (1, 2, 3, 4, 5)] == ["if not node:", "return 0", "left = height(node.left)", "right = height(node.right)", "return 1 + max(left, right)"], "height() lines: 2-3 BASE, 4-5 TRUST, 6 BUILD")
check([l[4:] if l.startswith("    ") else l for l in ONEPASS.split("\n")[2:3]] == ["def height(node):"] and all(("    " + l) in ONEPASS.split("\n") for l in HL[1:]), "the one-pass listing contains height() line for line (indented)")
OL = ONEPASS.split("\n")
LN = {"def": [3], "base": [5, 6], "trust": [7, 8], "record": [9], "build": [10], "all": list(range(1, 13))}
check(OL[4].strip() == "if not node:" and OL[5].strip() == "return 0", "listing lines 5-6: BASE")
check(OL[6].strip() == "left = height(node.left)" and OL[7].strip() == "right = height(node.right)", "listing lines 7-8: TRUST")
check(OL[8].strip() == "best = max(best, left + right)" and OL[9].strip() == "return 1 + max(left, right)", "listing lines 9-10: RECORD, BUILD")
RECORD_LINE = OL[8]
BLANK_LINE = RECORD_LINE.replace("left + right", "______")


# the post-order run on the 7 nodes: returns in order, best after each
def one_trace(root):
    nid = ids(root)
    rows, best = [], 0

    def go(n):
        nonlocal best
        if not n:
            return 0
        l = go(n.left)
        r = go(n.right)
        best = max(best, l + r)
        rows.append({"id": nid[id(n)], "l": l, "r": r, "bend": l + r, "best": best, "ret": 1 + max(l, r)})
        return 1 + max(l, r)

    go(root)
    return rows, best


orows, obest = one_trace(seven)
check([r["id"] for r in orows] == POST7 and obest == 4, "one pass returns in post-order; best 4")
bests = [r["best"] for r in orows]
check(bests == [0, 1, 1, 1, 2, 4, 4], f"best after each return: {bests} -> 'one, two, four'")
check([b for k, b in enumerate(bests) if b and (k == 0 or b != bests[k - 1])] == [1, 2, 4], "the best changes 1 -> 2 -> 4, then stays 4")
check(len(orows) == 7, "7 node visits (each node once)")
# cp2: the blank -- only left + right is the diameter
CP2 = ["left + right", "left + right + 1", "max(left, right)", "abs(left - right)"]
variants = {o: load(ONEPASS.replace("left + right)", o + ")"), "diameter") for o in CP2}
check(ONEPASS.count("left + right)") == 1, "the record line is the only 'left + right)'")
on7 = {o: variants[o](seven) for o in CP2}
check(on7 == {"left + right": 4, "left + right + 1": 5, "max(left, right)": 3, "abs(left - right)": 3}, f"cp2 options on the 7 nodes: {on7}")
rng = random.Random(2)
okc = {o: True for o in CP2}
for _ in range(2000):
    t = rand_tree(rng, rng.randint(1, 10))
    ref = diam_ref(t)
    for o in CP2:
        okc[o] &= variants[o](t) == ref
check(okc == {"left + right": True, "left + right + 1": False, "max(left, right)": False, "abs(left - right)": False}, f"cp2: exactly one option (left + right) is always the diameter ({okc})")
BLANK_CODE = "\n".join(BLANK_LINE if k == 8 else l for k, l in enumerate(OL))
check(BLANK_CODE.count("______") == 1 and BLANK_CODE.replace("______", "left + right") == ONEPASS, "the blank listing + 'left + right' = the one-pass listing")
out["reduce"] = {"code": ONEPASS, "blankCode": BLANK_CODE, "heightCode": HEIGHT_CODE, "lines": LN, "blankLine": BLANK_LINE, "recordLine": RECORD_LINE, "rows": orows, "bests": bests, "visits7": v7, "brute7": sum(v7.values()), "cp2": on7}

# --------------------------------------------------------------------------------------------------
# 04 · PROVE IT — induction; pass information down (LC 1448 good nodes, BST ranges)
# --------------------------------------------------------------------------------------------------
# induction, checked: every node's report is its true height, on random trees
rng = random.Random(5)
for _ in range(500):
    t = rand_tree(rng, rng.randint(1, 12))
    rep = {}

    def rec(n):
        if not n:
            return 0
        v = 1 + max(rec(n.left), rec(n.right))
        rep[id(n)] = v
        return v

    rec(t)
    check(all(rep[id(n)] == h_ref(n) for n in all_nodes(t)), "every report == the node's true height")

GOOD = [3, 1, 5, 2, 4, None, 4]
good_t = build(GOOD)
gs = spec(good_t)
gid = {nd["id"]: nd for nd in gs["nodes"]}
check([gid[i]["v"] for i in ("r", "rL", "rR", "rLL", "rLR", "rRR")] == [3, 1, 5, 2, 4, 4] and gid["rR"]["l"] is None, "the good-nodes tree: 3 -> (1, 5); 1 -> (2, 4); 5 -> (-, 4)")


def good_brute(root):
    """reference: walk every root-to-node path; good if nothing on it is bigger"""
    cnt = 0

    def go(n, path):
        nonlocal cnt
        if not n:
            return
        if all(v <= n.val for v in path):
            cnt += 1
        go(n.left, path + [n.val])
        go(n.right, path + [n.val])

    go(root, [])
    return cnt


def good_trace(root):
    """pass the largest value so far down; returns per node: the max it receives, good?"""
    nid = ids(root)
    rows = []

    def go(n, hi):
        if not n:
            return 0
        g = n.val >= hi
        rows.append({"id": nid[id(n)], "hi": None if hi == float("-inf") else hi, "good": g})
        nh = max(hi, n.val)
        return g + go(n.left, nh) + go(n.right, nh)

    return go(root, float("-inf")), rows


def rule_count(root, rule):
    """the other cp3 options as rules: parent's value / root's value / largest value in its own subtree"""
    if not root:
        return 0
    cnt = 0

    def smax(n):
        return float("-inf") if not n else max(n.val, smax(n.left), smax(n.right))

    def go(n, parent):
        nonlocal cnt
        if not n:
            return
        if rule == "parent":
            ok = parent is None or n.val >= parent
        elif rule == "root":
            ok = n.val >= root.val
        else:  # subtree: good if nothing BELOW it is bigger
            ok = n.val >= max(smax(n.left), smax(n.right))
        cnt += ok
        go(n.left, n.val)
        go(n.right, n.val)

    go(root, None)
    return cnt


gcount, grows = good_trace(good_t)
check(gcount == 3 == good_brute(good_t), "good nodes in [3, 1, 5, 2, 4, null, 4]: 3")
gmap = {r["id"]: r for r in grows}
check([i for i in gs["pre"] if gmap[i]["good"]] == ["r", "rLR", "rR"] and [gid[i]["v"] for i in ("r", "rLR", "rR")] == [3, 4, 5], "good: the root 3, the 4 under 1, the 5")
check(gmap["rLL"]["hi"] == 3 and gid["rLL"]["v"] == 2 and gid["rL"]["v"] == 1 and not gmap["rLL"]["good"], "the 2 beats its parent 1, but not the root 3: not good")
check(gmap["rRR"]["hi"] == 5 and not gmap["rRR"]["good"], "the lower-right 4 gets max 5: not good")
check([gmap[i]["hi"] for i in gs["pre"]] == [None, 3, 3, 3, 3, 5], f"max passed down (pre-order) {[gmap[i]['hi'] for i in gs['pre']]}")
for ex_, want in (([3, 1, 4, 3, None, 1, 5], 4), ([3, 3, None, 4, 2], 3), ([1], 1)):
    check(good_trace(build(ex_))[0] == want == good_brute(build(ex_)), f"LC 1448 example {ex_} -> {want}")
CP3 = ["Its parent's value", "The root's value", "The largest value in its own subtree", "The largest value on the path so far"]
cp3_here = [rule_count(good_t, "parent"), rule_count(good_t, "root"), rule_count(good_t, "subtree"), gcount]
check(cp3_here == [4, 4, 4, 3], f"cp3 options on the tree on screen: parent 4, root 4, subtree 4, path max 3 ({cp3_here})")
check(rule_count(good_t, "parent") != good_brute(good_t) and rule_count(good_t, "root") != good_brute(good_t), "cp3 A, B are wrong on the tree on screen")
rng = random.Random(1448)
okg = {"parent": True, "root": True, "subtree": True, "path": True}
for _ in range(2000):
    t = rand_tree(rng, rng.randint(1, 10), 1, 6)
    ref = good_brute(t)
    for r in ("parent", "root", "subtree"):
        okg[r] &= rule_count(t, r) == ref
    okg["path"] &= good_trace(t)[0] == ref
check(okg == {"parent": False, "root": False, "subtree": False, "path": True}, f"cp3: only the path's running max always counts right ({okg})")

BST = [5, 3, 8, 1, 4, None, 9]
bst_t = build(BST)
bs = spec(bst_t)


def ranges(root):
    nid = ids(root)
    rows = {}

    def go(n, lo, hi):
        if n:
            rows[nid[id(n)]] = [lo, hi]
            go(n.left, lo, n.val)
            go(n.right, n.val, hi)

    go(root, None, None)
    return rows


BR = ranges(bst_t)
check(BR == {"r": [None, None], "rL": [None, 5], "rR": [5, None], "rLL": [None, 3], "rLR": [3, 5], "rRR": [8, None]}, f"BST ranges {BR}")
check(BR["rLR"] == [3, 5] and [n["v"] for n in bs["nodes"] if n["id"] == "rLR"] == [4], "four must sit between three and five")
out["prove"] = {"good": gs, "goodRows": grows, "goodCount": gcount, "cp3": cp3_here, "bst": bs, "ranges": BR}

# --------------------------------------------------------------------------------------------------
# 05 · THE TEMPLATES — the report (post-order) + BFS level order (step 6)
# --------------------------------------------------------------------------------------------------
REPORT = """def solve(root):
    best = 0
    def report(node):           # tell the parent
        nonlocal best
        if not node:
            return 0            # BASE: empty tree
        left = report(node.left)    # TRUST both
        right = report(node.right)  # children
        best = max(best, left + right)   # RECORD
        return 1 + max(left, right)      # RETURN
    report(root)
    return best"""
check([l.split("#")[0].rstrip() for l in REPORT.replace("solve", "diameter").replace("report", "height").split("\n")] == [l.rstrip() for l in ONEPASS.split("\n")], "the report template IS the one-pass listing, renamed and annotated")
rl = REPORT.split("\n")
RL = {"def": [3], "base": [5, 6], "trust": [7, 8], "record": [9], "ret": [10]}
check(rl[4].strip() == "if not node:" and "RECORD" in rl[8] and "RETURN" in rl[9] and "TRUST" in rl[6] and "BASE" in rl[5], "report template lines 5-6, 7-8, 9, 10")
solve = load(REPORT, "solve")
rng = random.Random(6)
for _ in range(1000):
    t = rand_tree(rng, rng.randint(0, 12))
    check(solve(t) == diam_ref(t), "report template == the diameter")


# the same shape: 104 height, 110 balanced (-1 = already unbalanced), 124 max path sum (clip negatives at 0)
def balanced_ref(root):
    return all(abs(h_ref(n.left) - h_ref(n.right)) <= 1 for n in all_nodes(root))


def bal_report(n):
    if not n:
        return 0
    l, r = bal_report(n.left), bal_report(n.right)
    if l < 0 or r < 0 or abs(l - r) > 1:
        return -1
    return 1 + max(l, r)


def mps_report(root):
    best = float("-inf")

    def gain(n):
        nonlocal best
        if not n:
            return 0
        l, r = max(gain(n.left), 0), max(gain(n.right), 0)
        best = max(best, n.val + l + r)
        return n.val + max(l, r)

    gain(root)
    return best


def mps_ref(root):
    """reference: every path = every pair of nodes (u, v) joined through their LCA; sum the values on it"""
    ns = all_nodes(root)
    par = {}
    for n in ns:
        for c in (n.left, n.right):
            if c:
                par[id(c)] = n

    def up(n):
        p = [n]
        while id(p[-1]) in par:
            p.append(par[id(p[-1])])
        return p

    best = float("-inf")
    for a in ns:
        for b in ns:
            pa, pb = up(a), up(b)
            sb = {id(x) for x in pb}
            lca = next(x for x in pa if id(x) in sb)
            ia = [id(x) for x in pa].index(id(lca))
            ib = [id(x) for x in pb].index(id(lca))
            best = max(best, sum(x.val for x in pa[: ia + 1]) + sum(x.val for x in pb[:ib]))
    return best


rng = random.Random(124)
for _ in range(1500):
    t = rand_tree(rng, rng.randint(1, 9), -6, 6)
    check(bal_report(t) == (h_ref(t) if balanced_ref(t) else -1), "110: the -1 sentinel report == the balanced check")
    check(mps_report(t) == mps_ref(t), "124: chainable gain report == every-path max sum")
check(mps_report(build([1, 2, 3])) == 6 and mps_report(build([-10, 9, 20, None, None, 15, 7])) == 42, "LC 124 examples 6, 42")
check(bal_report(build([3, 9, 20, None, None, 15, 7])) >= 0 and bal_report(build([1, 2, 2, 3, 3, None, None, 4, 4])) == -1 and bal_report(None) == 0, "LC 110 examples true, false, true")

BFS = """from collections import deque

def level_order(root):        # LC 102
    if not root:
        return []
    levels, q = [], deque([root])
    while q:
        level = []
        for _ in range(len(q)):  # one level
            node = q.popleft()
            level.append(node.val)
            if node.left:
                q.append(node.left)
            if node.right:
                q.append(node.right)
        levels.append(level)
    return levels"""
TEST_BFS = TREENODE + """
def build(lst):
    if not lst:
        return None
    nodes = [TreeNode(v) if v is not None else None for v in lst]
    kids = iter(nodes[1:])
    for n in nodes:
        if n:
            n.left, n.right = next(kids, None), next(kids, None)
    return nodes[0]
side = lambda r: [lv[-1] for lv in level_order(r)]
print(level_order(build([3, 9, 20, None, None, 15, 7])), level_order(build([1])), level_order(None))
print(level_order(build([1, 2, None, 3, 4, 5, None, 6, 7])), side(build([1, 2, None, 3, 4, 5, None, 6, 7])))
print(side(build([1, 2, 3, None, 5, None, 4])), side(build([1, 2, 3, 4, None, None, None, 5])), side(build([1, None, 3])), side(None))
"""
got, rc = run_listing(BFS, TEST_BFS)
check(rc == 0 and got.split("\n") == ["[[3], [9, 20], [15, 7]] [[1]] []", "[[1], [2], [3, 4], [5, 6, 7]] [1, 2, 4, 7]", "[1, 3, 4] [1, 3, 4, 5] [1, 3] []"], f"BFS listing: LC 102 examples; the 7 nodes; LC 199 examples ({got!r})")
level_order = load(BFS, "level_order")


def levels_ref(root):
    """reference: group nodes by depth, left to right by their path ('L' < 'R'), no queue"""
    nid = ids(root)
    rows = sorted(((len(nid[id(n)]), nid[id(n)].replace("L", "0").replace("R", "1"), n.val) for n in all_nodes(root)))
    res = {}
    for d, _, v in rows:
        res.setdefault(d, []).append(v)
    return [res[d] for d in sorted(res)]


rng = random.Random(102)
for _ in range(2000):
    t = rand_tree(rng, rng.randint(0, 14))
    check(level_order(t) == levels_ref(t), "BFS == group-by-depth reference")
# the run on the 7 nodes: the queue at the start of each round (ids), the pops of each round
rounds = []
q = deque([seven])
while q:
    start = [nid7[id(n)] for n in q]
    nxt = []
    for _ in range(len(q)):
        n = q.popleft()
        for c in (n.left, n.right):
            if c:
                q.append(c)
                nxt.append(nid7[id(c)])
    rounds.append({"start": start, "pushed": nxt})
check([[VAL[i] for i in r["start"]] for r in rounds] == [[1], [2], [3, 4], [5, 6, 7]], "the queue at the start of each round = one level")
check([r["start"][-1] for r in rounds] == ["r", "rL", "rLR", "rLRR"] and [VAL[r["start"][-1]] for r in rounds] == [1, 2, 4, 7], "right side view = the last node of each round: 1 2 4 7")
check(sid["rL"]["p"] == "r" and sid["r"]["l"] == "rL", "the 2 in the right side view is a LEFT child (nothing to its right)")
BL = BFS.split("\n")
BLN = {"init": [6], "while": [7], "round": [9], "pop": [10, 11], "push": [12, 13, 14, 15], "level": [16]}
check(BL[5].strip() == "levels, q = [], deque([root])" and BL[8].strip().startswith("for _ in range(len(q)):") and BL[9].strip() == "node = q.popleft()" and BL[15].strip() == "levels.append(level)", "BFS listing line numbers")
out["template"] = {"report": REPORT, "reportLines": RL, "bfs": BFS, "bfsLines": BLN, "rounds": rounds, "levels": [[VAL[i] for i in r["start"]] for r in rounds], "side": [VAL[r["start"][-1]] for r in rounds]}

# --------------------------------------------------------------------------------------------------
# 06 · STRESS TEST — LC 98: a draft that checks parent-child pairs only (step 7)
# --------------------------------------------------------------------------------------------------
BRUTE98 = """def values(node):          # every value in a subtree
    if not node:
        return []
    return values(node.left) + [node.val] + values(node.right)

def brute(root):            # the definition, at every node
    if not root:
        return True
    return (all(v < root.val for v in values(root.left))
            and all(v > root.val for v in values(root.right))
            and brute(root.left) and brute(root.right))"""
DRAFT = """def valid(node):
    if not node:
        return True
    if node.left and node.left.val >= node.val:
        return False
    if node.right and node.right.val <= node.val:
        return False
    return valid(node.left) and valid(node.right)"""
FIXED = """def valid(node, lo=float('-inf'), hi=float('inf')):
    if not node:
        return True
    if not lo < node.val < hi:
        return False
    return (valid(node.left, lo, node.val) and
            valid(node.right, node.val, hi))"""
GEN = """import random

def random_tree(rng, n):    # random shape, values 1..n shuffled
    vals = rng.sample(range(1, n + 1), n)
    root = TreeNode(vals[0])
    slots = [(root, 'left'), (root, 'right')]
    for v in vals[1:]:
        parent, side = slots.pop(rng.randrange(len(slots)))
        child = TreeNode(v)
        setattr(parent, side, child)
        slots += [(child, 'left'), (child, 'right')]
    return root"""
SEED = 3
HARNESS = f"""def stress(fast):
    rng, test = random.Random({SEED}), 0
    for n in range(1, 8):   # small first
        for _ in range(100):
            test += 1
            root = random_tree(rng, n)
            if fast(root) != brute(root):
                return test, root
    return f'all {{test}} tests pass'"""
SHOW = TREENODE + """
def to_list(root):
    res, q = [], [root]
    while q:
        n = q.pop(0)
        res.append(n.val if n else None)
        if n:
            q += [n.left, n.right]
    while res and res[-1] is None:
        res.pop()
    return res
"""
PROG = SHOW + "\n" + GEN + "\n" + BRUTE98 + "\n" + HARNESS
got, rc = run_listing(PROG + "\n" + DRAFT, "r = stress(valid)\nprint(r[0], to_list(r[1]), valid(r[1]), brute(r[1]))")
check(rc == 0 and got == "205 [2, 1, None, None, 3] True False", f"harness: the draft first fails at test 205, [2, 1, null, null, 3]: draft True, brute False ({got!r})")
got, rc = run_listing(PROG + "\n" + FIXED, "print(stress(valid))\nprint(valid(None), valid(TreeNode(2, TreeNode(1), TreeNode(3))))")
check(rc == 0 and got.split("\n") == ["all 700 tests pass", "True True"], f"harness: the fixed version passes all 700 ({got!r})")
for ex_, want in (([2, 1, 3], True), ([5, 1, 4, None, None, 3, 6], False), ([2, 2, 2], False), ([5, 4, 6, None, None, 3, 7], False)):
    t = build(ex_)
    check(load(FIXED, "valid")(t) == want == load(BRUTE98, "brute")(t), f"LC 98 {ex_} -> {want} (fixed == brute)")
check(load(DRAFT, "valid")(build([5, 4, 6, None, None, 3, 7])) is True, "the draft also accepts the classic [5, 4, 6, null, null, 3, 7]")
valid_d = load(DRAFT, "valid")
valid_f = load(FIXED, "valid")
brute98 = load(BRUTE98, "brute")
gen = load(GEN, "random_tree", {"TreeNode": TreeNode})


def run_harness(fast):
    rng_, test_, first_, per = random.Random(SEED), 0, None, []
    for n in range(1, 8):
        okn = 0
        for _ in range(100):
            test_ += 1
            t = gen(rng_, n)
            same = fast(t) == brute98(t)
            okn += same
            if not same and first_ is None:
                first_ = {"test": test_, "n": n, "tree": to_list(t)}
        per.append({"n": n, "pass": okn})
    return first_, per, test_


first, per_size, total = run_harness(valid_d)
check(first == {"test": 205, "n": 3, "tree": [2, 1, None, None, 3]} and total == 700, f"first mismatch: test 205, 3 nodes ({first})")
check(per_size[0]["pass"] == 100 and per_size[1]["pass"] == 100 and per_size[2]["pass"] < 100, f"sizes 1 and 2 pass all 200; size 3 fails some ({per_size})")
ffix, _, _ = run_harness(valid_f)
check(ffix is None, "the fixed version never disagrees with the brute force")
# exhaustively: no tree of 1 or 2 nodes can fool the draft; at 3 nodes only the two zigzags (2, 1, -, -, 3) and (2, -, 3, 1)


def shapes(n):
    if n == 0:
        yield None
        return
    for k in range(n):
        for l in shapes(k):
            for r in shapes(n - 1 - k):
                yield (l, r)


def label(shape, vals):
    it = iter(vals)

    def mk(s):
        if s is None:
            return None
        n = TreeNode(0)
        n.left = mk(s[0])
        n.val = next(it)  # in-order labelling
        n.right = mk(s[1])
        return n

    return mk(shape)


fool = {1: [], 2: [], 3: []}
for n in (1, 2, 3):
    for s in shapes(n):
        for perm in itertools.permutations(range(1, n + 1)):
            t = label(s, perm)
            if valid_d(t) != brute98(t):
                fool[n].append(to_list(t))
check(fool[1] == [] and fool[2] == [], "exhaustive: no 1- or 2-node tree fools the draft (there's no grandchild)")
check(sorted(map(str, fool[3])) == sorted(map(str, [[2, 1, None, None, 3], [2, None, 3, 1]])), f"exhaustive: at 3 nodes exactly two trees fool it ({fool[3]})")
# the trace: the pairs the draft checks, the pair it never checks; the ranges the fix passes down
FT = build(first["tree"])
pairs = [(1, "<", 2, True), (3, ">", 1, True)]
check(FT.left.val == 1 and FT.left.right.val == 3 and FT.val == 2 and not FT.right and not FT.left.left, "the failing tree: 2 -> left 1 -> right 3")
check(FT.left.val < FT.val and FT.left.right.val > FT.left.val, "every pair the draft checks passes: 1 < 2, 3 > 1")
check(not FT.left.right.val < FT.val, "but 3 is in 2's left subtree and 3 > 2: invalid")
FR = ranges(FT)
check(FR == {"r": [None, None], "rL": [None, 2], "rLR": [1, 2]}, f"the fix passes down 2: (-inf, inf), 1: (-inf, 2), 3: (1, 2) ({FR})")
# cp4 distractors
eq_d = load(DRAFT.replace(">= node.val", "> node.val").replace("<= node.val", "< node.val"), "valid")
check(eq_d(FT) is True, "cp4 A is wrong: allowing equal values still accepts the failing tree (it has none)")
rf_d = load(DRAFT.replace("return valid(node.left) and valid(node.right)", "return valid(node.right) and valid(node.left)"), "valid")
rng_c = random.Random(SEED)
same_all = True
for n in range(1, 8):
    for _ in range(100):
        t = gen(rng_c, n)
        same_all &= rf_d(t) == valid_d(t)
check(same_all, "cp4 C is wrong: checking the right subtree first gives the same answer on every test")
GP = """def near(kid):             # a child and its two children
    return [k for k in (kid, kid.left, kid.right) if k] if kid else []

def valid(node):           # compare with children AND grandchildren
    if not node:
        return True
    if any(k.val >= node.val for k in near(node.left)):
        return False
    if any(k.val <= node.val for k in near(node.right)):
        return False
    return valid(node.left) and valid(node.right)"""
gp = load(GP, "valid")
check(gp(FT) is False, "a grandparent check does catch the 3-node tree")
fgp, _, _ = run_harness(gp)
gp_fool = {}
for n in (3, 4):
    gp_fool[n] = []
    for s in shapes(n):
        for perm in itertools.permutations(range(1, n + 1)):
            t = label(s, perm)
            if gp(t) != brute98(t):
                gp_fool[n].append(to_list(t))
GP_EX = [3, 1, None, None, 2, None, 4]  # 3 -> left 1 -> right 2 -> right 4
check(gp_fool[3] == [] and GP_EX in gp_fool[4], f"cp4 D is wrong: no 3-node tree fools a grandparent check, but 4 nodes can ({len(gp_fool[4])} trees, e.g. {GP_EX})")
gpt = build(GP_EX)
check(gp(gpt) is True and brute98(gpt) is False and gpt.left.right.right.val == 4 and gpt.val == 3, "3 -> 1 -> 2 -> 4: every check within two levels passes, but 4 sits in 3's left subtree")
out["stress"] = {
    "draft": DRAFT,
    "fixed": FIXED,
    "brute": BRUTE98,
    "harness": HARNESS,
    "seed": SEED,
    "first": first,
    "perSize": per_size,
    "total": total,
    "fail": spec(FT),
    "ranges": FR,
    "gp": fgp, "gpExample": GP_EX,
}
DL = DRAFT.split("\n")
check(DL[3].strip().startswith("if node.left and") and DL[5].strip().startswith("if node.right and") and DL[7].strip().startswith("return valid(node.left)"), "draft lines 4, 6, 8")
FL = FIXED.split("\n")
check(len(FL) == 7 and len(DL) == 8, "draft 8 lines, fix 7 lines")
# the on-screen fix: line edits that turn the draft into the fixed listing (+ one empty last line)
EDITS = [{"line": 1, "text": FL[0]}, {"line": 4, "text": FL[3]}, {"line": 6, "text": FL[5]}, {"line": 7, "text": FL[6]}, {"line": 8, "text": ""}]
ed = list(DL)
for e in EDITS:
    ed[e["line"] - 1] = e["text"]
check("\n".join(ed) == FIXED + "\n", "the edits turn the draft into exactly the fixed listing")
check(DL[4] == FL[4] == "        return False" and DL[1:3] == FL[1:3], "lines 2, 3, 5 stay")
out["stress"]["edits"] = EDITS
# the cp4 card shows the draft's checks verbatim
script = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
cps = script["checkpoints"]
check(cps["cp4"]["code"] == "\n".join(l[4:] for l in DL[3:8]), "cp4 card code = the draft's lines 4-8")
check(cps["cp2"]["code"] == "\n".join(l[8:] for l in OL[6:10]).replace("left + right", "______"), "cp2 card code = the listing's lines 7-10 with the blank")


# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


WIDTHS = {"brute": (BRUTE, 24, 900), "height": (HEIGHT_CODE, 30, 760), "onepass": (ONEPASS, 26, 820), "report": (REPORT, 24, 880), "bfs": (BFS, 22, 800), "draft": (DRAFT, 24, 880), "fixed": (FIXED, 24, 880), "harness": (HARNESS, 24, 740)}
for name, (code, fs, w) in WIDTHS.items():
    ok_, longest = fits(code, fs, w)
    check(ok_, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")
out["widths"] = {k: {"fs": v[1], "w": v[2]} for k, v in WIDTHS.items()}

# --------------------------------------------------------------------------------------------------
# 07 · OUTRO — pattern card, checkpoints, matches, problems.ts / problems.js, narration numbers
# --------------------------------------------------------------------------------------------------
tpl = script["patternCard"]["template"]
lines = tpl.split("\n")
check(len(lines) <= 12, f"pattern card template has {len(lines)} lines (<= 12 fit the card)")
check(max(map(len, lines)) <= 55, f"pattern card template longest line {max(map(len, lines))} chars (font >= 24 px)")
fn = load(tpl, "diameter")
rng = random.Random(8)
for _ in range(1000):
    t = rand_tree(rng, rng.randint(0, 12))
    check(fn(t) == diam_ref(t), "pattern card template == the diameter")
check(all(len(r) <= 48 for r in script["patternCard"]["rules"]), "pattern card rules stay short (<= 48 chars)")
MATCHES = [102, 1448, 572, 235, 199, 230, 543, 98, 105, 297]
check(script["matches"] == MATCHES, "matches as specified")
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3", "cp4")) == "CADB", "answer letters C, A, D, B (all different)")
check(cps["cp1"]["options"][cps["cp1"]["answer"]] == "At node 2" and cps["cp1"]["options"] == ["At the root, node 1", "At node 3", "At node 2", "At node 4"], "cp1 options: root / 3 / 2 / 4 -> C")
check(cps["cp2"]["options"] == CP2 and cps["cp2"]["options"][cps["cp2"]["answer"]] == "left + right", "cp2 options = the variants checked above -> A")
check(cps["cp3"]["options"] == CP3 and cps["cp3"]["answer"] == 3, "cp3 options = the rules checked above -> D")
check(cps["cp4"]["options"][cps["cp4"]["answer"]].startswith("It only compares a node with its children") and len(cps["cp4"]["options"]) == 4, "cp4 answer -> B")
check(" ".join(str(x) for x in cps["cp1"]["code"].split()) == "1 / 2 / \\ 3 4 / / \\ 5 6 7", "cp1 card draws the 7 nodes")
# the cp1 ascii drawing: each child sits one column past its edge character
art = cps["cp1"]["code"].split("\n")
pos = {ch: (r, c) for r, line in enumerate(art) for c, ch in enumerate(line) if ch.isdigit()}
for parent, kid, side in (("1", "2", "L"), ("2", "3", "L"), ("2", "4", "R"), ("3", "5", "L"), ("4", "6", "L"), ("4", "7", "R")):
    (pr, pc), (kr, kc) = pos[parent], pos[kid]
    edge = art[pr + 1][pc - 1] if side == "L" else art[pr + 1][pc + 1]
    check(kr == pr + 2 and edge == ("/" if side == "L" else "\\") and kc == pc + (-2 if side == "L" else 2), f"cp1 drawing: {kid} is the {side} child of {parent}")
check(cps["cp4"]["prompt"].startswith("Root 2, left child 1, and 1's right child 3") and first["tree"] == [2, 1, None, None, 3], "cp4 prompt describes the failing tree")
check("Test 205, 3 nodes: root 2, left child 1, and 1's right child 3" in script["flashcards"][5]["a"] and "all 700 tests pass" in script["flashcards"][5]["a"], "flashcard 6 numbers")
check("[1, 2, 4, 7]" in script["flashcards"][4]["a"] and "2 + 2 = 4" in script["flashcards"][1]["a"] and "→ 3" in script["flashcards"][3]["a"], "flashcards 2, 4, 5 numbers")
check("≈ 5·10⁷" in script["flashcards"][0]["a"] and "1000" in script["flashcards"][0]["a"], "flashcard 1 numbers")
# problems.ts and the site bank carry the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT = {
    102: ("Binary Tree Level Order Traversal", "Medium", 1300),
    1448: ("Count Good Nodes in Binary Tree", "Medium", 1350),
    572: ("Subtree of Another Tree", "Easy", 1350),
    235: ("Lowest Common Ancestor of a Binary Search Tree", "Medium", 1350),
    199: ("Binary Tree Right Side View", "Medium", 1400),
    230: ("Kth Smallest Element in a BST", "Medium", 1450),
    543: ("Diameter of Binary Tree", "Easy", 1450),
    98: ("Validate Binary Search Tree", "Medium", 1550),
    105: ("Construct Binary Tree from Preorder and Inorder Traversal", "Medium", 1750),
    297: ("Serialize and Deserialize Binary Tree", "Hard", 1850),
}
check(list(WANT) == MATCHES and [WANT[i][2] for i in MATCHES] == sorted(WANT[i][2] for i in MATCHES), "matches are in rating order")
for pid, (title, diff, rating) in WANT.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
NODE = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify(OPT_DATA.problems))"
try:
    BANK = {p["id"]: p for p in json.loads(subprocess.check_output(["node", "-e", NODE, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))}
    for pid, (title, diff, rating) in WANT.items():
        p = BANK.get(pid)
        check(bool(p) and (p["title"], p["difficulty"], p["rating"], p["topic"], p.get("episode")) == (title, diff, rating, "trees", "ep09"), f"problems.js #{pid} = {title} / {diff} / {rating} / trees / ep09")
    # the 17 problems tagged to this episode (later tree-topic episodes, e.g. E10 Tries, add their own)
    trees = sorted(p["id"] for p in BANK.values() if p.get("episode") == "ep09")
    check(trees == sorted([104, 226, 100, 112, 110, 543, 98, 236, 124, 102, 199, 572, 235, 230, 105, 1448, 297]) and all(BANK[i]["topic"] == "trees" for i in trees), f"ep09's 17 problems are the bank's tree problems ({trees})")
except FileNotFoundError:
    check(False, "node is needed to read site/data/problems.js")
# the narration's spoken numbers come from the computations above
beats = {}
for sc in script["scenes"]:
    for b in sc["beats"]:
        beats[(sc["id"], b["id"])] = b.get("say", "")
        if b.get("key"):
            check(b["key"].lower() in b.get("say", "").lower(), f"key {sc['id']}.{b['id']} {b['key']!r} is verbatim")
SAYS = {
    ("open", "c"): ["five forty-three", "from four, up through two and one, and down to three: three edges"],
    ("open", "e"): ["Up to ten thousand nodes", "ten thousand deep", "about a thousand nested calls"],
    ("open", "f"): ["fifty million steps"],
    ("small", "b"): ["At node two", "from five, up through three to two, and down through four to six", "Four edges"],
    ("small", "d"): ["two, two, three, and four at the root"],
    ("small", "e"): ["two plus two: four"],
    ("reduce", "e"): ["the best goes one, two, four", "ten thousand steps, not fifty million"],
    ("prove", "d"): ["Three nodes are good"],
    ("prove", "e"): ["four must sit between three and five"],
    ("template", "d"): ["four levels", "One. Two. Three, four. Five, six, seven.", "one, two, four, seven"],
    ("stress", "b"): ["one to seven nodes", "A hundred per size"],
    ("stress", "c"): ["test two hundred five, with three nodes", "Root two, its left child one, and one's right child, three"],
    ("stress", "e"): ["all seven hundred tests pass"],
    ("outro", "c"): ["Ten matches", "about thirteen hundred", "about eighteen fifty"],
}
for k, phrases in SAYS.items():
    for ph in phrases:
        check(ph in beats[k], f"narration {k[0]}.{k[1]} says {ph!r}")
check(WANT[102][2] == 1300 and WANT[297][2] == 1850 and len(MATCHES) == 10, "outro: 'about thirteen hundred' (#102) ... 'about eighteen fifty' (#297)")
check(first["test"] == 205 and total == 700 and len(gs["nodes"]) == 6 and gcount == 3, "spoken: 205, 700, three good nodes")
# every T.word phrase in scenes.tsx is verbatim in its beat
SC = (HERE / "scenes.tsx").read_text(encoding="utf-8") if (HERE / "scenes.tsx").exists() else ""
nword = 0
for sidn, chunk in re.findall(r"/\* @scene (\w+) \*/(.*?)/\* @end \*/", SC, re.S):
    for bid, phrase in re.findall(r'T\.word\("(\w+)",\s*"([^"]+)"', chunk):
        nword += 1
        check(phrase in beats.get((sidn, bid), ""), f"T.word {sidn}.{bid} {phrase!r} is verbatim in its say")
out["outro"] = {"tWordPhrases": nword}

# --------------------------------------------------------------------------------------------------
(HERE / "numbers.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print("open: diameter", out["open"]["exDiameter"], "| brute bends", [r["here"] for r in brows], "visits", bvisits, "| chain", f"{worst:,}", "steps ~", round(secs), "s")
print("small: heights", {VAL[i]: H[i] for i in H}, "bends", {VAL[i]: BEND[i] for i in BEND})
print("reduce: bests", bests, "| brute visits on 7:", sum(v7.values()), "| cp2", on7)
print("prove: good", gcount, [(gid[r['id']]['v'], r['hi'], r['good']) for r in grows], "| cp3", cp3_here, "| BST ranges", BR)
print("template: levels", out["template"]["levels"], "side", out["template"]["side"])
print("stress:", first, per_size, "| grandparent check first fails:", fgp)
print("T.word phrases checked:", nword)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
