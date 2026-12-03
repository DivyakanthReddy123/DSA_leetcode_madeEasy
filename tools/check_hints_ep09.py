#!/usr/bin/env python3
"""Check the hint-3 near-solutions of the 8 tree problems added with S02 · E09 (site/data/problems.js).

    .venv\\Scripts\\python.exe -I tools\\check_hints_ep09.py

For each problem:
  1. the hint-3 text is read from site/data/problems.js (via node) and compared, statement by statement, with a
     Python transcription of it (the transcription's lines, flattened with "; ", must reproduce the hint exactly);
  2. the transcription runs on the LeetCode examples (expected outputs typed from the problem pages; the independent
     brute force must agree with them too) and on >= 1,000 random small trees against an independent brute force
     that does NOT use the hint's idea (no queue for BFS, no BST order for 235, sorting for 230, ...).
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
sys.setrecursionlimit(10000)
ROOT = Path(__file__).resolve().parents[1]
FAILS = []


def check(cond, what):
    if not cond:
        FAILS.append(what)
        print("  FAIL:", what)
    return cond


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right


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


def shape(n):
    """canonical nested tuple of a tree (values + structure)"""
    return None if not n else (n.val, shape(n.left), shape(n.right))


def nodes(n):
    return [] if not n else [n] + nodes(n.left) + nodes(n.right)


def random_tree(rng, n, vals=None):
    """random shape: each new node takes a random free child slot"""
    if n == 0:
        return None
    vals = vals if vals is not None else [rng.randint(-9, 9) for _ in range(n)]
    root = TreeNode(vals[0])
    slots = [(root, "left"), (root, "right")]
    for v in vals[1:]:
        p, s = slots.pop(rng.randrange(len(slots)))
        c = TreeNode(v)
        setattr(p, s, c)
        slots += [(c, "left"), (c, "right")]
    return root


def random_bst(rng, n):
    """insert n distinct values in random order"""
    vals = rng.sample(range(-50, 51), n)
    root = None
    for v in vals:
        if not root:
            root = TreeNode(v)
            continue
        cur = root
        while True:
            side = "left" if v < cur.val else "right"
            nxt = getattr(cur, side)
            if not nxt:
                setattr(cur, side, TreeNode(v))
                break
            cur = nxt
    return root


def paths(root):
    """node -> its path from the root as a string of 0 (left) / 1 (right), plus its depth"""
    m = {}

    def go(n, p):
        if n:
            m[id(n)] = p
            go(n.left, p + "0")
            go(n.right, p + "1")

    go(root, "")
    return m


# ---- hint text <-> transcription -------------------------------------------------------------------------------
def flatten(body):
    """the transcription's statements, joined the way the hints write them: ';' between, ' ' after a ':' header"""
    lines = [l.strip() for l in body.strip("\n").split("\n") if l.strip()]
    out = lines[0]
    for prev, cur in zip(lines, lines[1:]):
        out += (" " if prev.endswith(":") else "; ") + cur
    return out


NODE = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify(OPT_DATA.problems))"
BANK = {p["id"]: p for p in json.loads(subprocess.check_output(["node", "-e", NODE, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))}
H3 = {pid: BANK[pid]["hints"][2] for pid in (102, 199, 572, 235, 230, 105, 1448, 297) if pid in BANK}
check(len(H3) == 8, "all 8 new problems are in the bank")
for pid in H3:
    p = BANK[pid]
    check(p["topic"] == "trees" and p.get("episode") == "ep09" and len(p["hints"]) == 3 and p["pattern"].startswith("Tree"), f"#{pid}: trees / ep09 / 3 hints / a Tree… pattern")


def tied(pid, text):
    """the hint must be exactly this text (the flattened transcription)"""
    check(H3.get(pid) == text, f"#{pid} hint 3 == its transcription\n      hint: {H3.get(pid)!r}\n      tran: {text!r}")


def define(src, name, extra=None):
    ns = {"TreeNode": TreeNode, "deque": deque}
    ns.update(extra or {})
    exec(src, ns)
    return ns[name]


# ================================================================================================================
# 102 Binary Tree Level Order Traversal
# ================================================================================================================
B102 = """
if not root: return []
res, q = [], deque([root])
while q:
    level = []
    for _ in range(len(q)):
        n = q.popleft()
        level.append(n.val)
        if n.left: q.append(n.left)
        if n.right: q.append(n.right)
    res.append(level)
return res
"""
tied(102, flatten(B102) + ".")
f102 = define("def f(root):\n" + "\n".join("    " + l for l in B102.strip("\n").split("\n")), "f")


def b102(root):
    """group by depth; left to right = by path bits (no queue)"""
    pm = paths(root)
    rows = sorted((len(pm[id(n)]), pm[id(n)], n.val) for n in nodes(root))
    res = []
    for d, _, v in rows:
        if d == len(res):
            res.append([])
        res[d].append(v)
    return res


# ================================================================================================================
# 199 Binary Tree Right Side View
# ================================================================================================================
B199 = """
res, q = [], deque([root] if root else [])
while q:
    res.append(q[-1].val)
    for _ in range(len(q)):
        n = q.popleft()
        if n.left: q.append(n.left)
        if n.right: q.append(n.right)
return res
"""
tied(199, flatten(B199) + ".")
f199 = define("def f(root):\n" + "\n".join("    " + l for l in B199.strip("\n").split("\n")), "f")


def b199(root):
    """per depth, the node with the largest path (the rightmost one)"""
    pm = paths(root)
    best = {}
    for n in nodes(root):
        d, p = len(pm[id(n)]), pm[id(n)]
        if d not in best or p > best[d][0]:
            best[d] = (p, n.val)
    return [best[d][1] for d in sorted(best)]


# ================================================================================================================
# 572 Subtree of Another Tree
# ================================================================================================================
B572_SAME = """
def same(a, b):
    if not a or not b: return a is b
    return a.val == b.val and same(a.left, b.left) and same(a.right, b.right)
"""
B572_SUB = """
def sub(r):
    if not r: return False
    return same(r, subRoot) or sub(r.left) or sub(r.right)
"""
tied(572, flatten(B572_SAME) + ". " + flatten(B572_SUB) + ".")


def f572(root, subRoot):
    ns = {"subRoot": subRoot}
    exec(B572_SAME, ns)
    exec(B572_SUB, ns)
    return ns["sub"](root)


def b572(root, subRoot):
    """compare canonical shapes of every subtree of root with subRoot's"""
    want = shape(subRoot)
    return any(shape(n) == want for n in nodes(root))


# ================================================================================================================
# 235 Lowest Common Ancestor of a BST
# ================================================================================================================
B235 = """
def lca(n):
    if p.val < n.val and q.val < n.val: return lca(n.left)
    if p.val > n.val and q.val > n.val: return lca(n.right)
    return n
"""
tied(235, flatten(B235) + " — call lca(root).")


def f235(root, p, q):
    ns = {"p": p, "q": q}
    exec(B235, ns)
    return ns["lca"](root)


def b235(root, p, q):
    """the deepest node on both root-to-node paths, found without the BST order"""

    def path(target):
        st = []

        def go(n):
            if not n:
                return False
            st.append(n)
            if n is target or go(n.left) or go(n.right):
                return True
            st.pop()
            return False

        go(root)
        return st

    a, b = path(p), path(q)
    last = None
    for x, y in zip(a, b):
        if x is y:
            last = x
    return last


# ================================================================================================================
# 230 Kth Smallest Element in a BST
# ================================================================================================================
B230 = """
st, n = [], root
while True:
    while n:
        st.append(n)
        n = n.left
    n = st.pop()
    k -= 1
    if k == 0: return n.val
    n = n.right
"""
tied(230, flatten(B230) + ".")
f230 = define("def f(root, k):\n" + "\n".join("    " + l for l in B230.strip("\n").split("\n")), "f")


def b230(root, k):
    return sorted(n.val for n in nodes(root))[k - 1]


# ================================================================================================================
# 105 Construct Binary Tree from Preorder and Inorder Traversal
# ================================================================================================================
B105 = """
idx = {v: i for i, v in enumerate(inorder)}
it = iter(preorder)
def build(lo, hi):
    if lo > hi: return None
    v = next(it)
    n = TreeNode(v)
    n.left = build(lo, idx[v] - 1)
    n.right = build(idx[v] + 1, hi)
    return n
"""
tied(105, flatten(B105) + " — return build(0, len(inorder) - 1).")
f105 = define("def f(preorder, inorder):\n" + "\n".join("    " + l for l in B105.strip("\n").split("\n")) + "\n    return build(0, len(inorder) - 1)", "f")


def pre_in(root):
    pre, ino = [], []

    def go(n):
        if n:
            pre.append(n.val)
            go(n.left)
            ino.append(n.val)
            go(n.right)

    go(root)
    return pre, ino


# ================================================================================================================
# 1448 Count Good Nodes in Binary Tree
# ================================================================================================================
B1448 = """
def dfs(n, hi):
    if not n: return 0
    good = 1 if n.val >= hi else 0
    hi = max(hi, n.val)
    return good + dfs(n.left, hi) + dfs(n.right, hi)
"""
tied(1448, flatten(B1448) + " — call dfs(root, root.val).")


def f1448(root):
    return define(B1448, "dfs")(root, root.val)


def b1448(root):
    """every root-to-node path, checked in full"""
    cnt = 0

    def go(n, path):
        nonlocal cnt
        if n:
            cnt += all(v <= n.val for v in path)
            go(n.left, path + [n.val])
            go(n.right, path + [n.val])

    go(root, [])
    return cnt


# ================================================================================================================
# 297 Serialize and Deserialize Binary Tree
# ================================================================================================================
B297_SER = """
out = []
def go(n):
    if not n: out.append('#'); return
    out.append(str(n.val))
    go(n.left)
    go(n.right)
"""
B297_DES = """
it = iter(s.split(','))
def build():
    v = next(it)
    if v == '#': return None
    n = TreeNode(int(v))
    n.left = build()
    n.right = build()
    return n
"""
tied(297, "ser: " + flatten(B297_SER) + " — return ','.join(out). des: " + flatten(B297_DES) + " — return build().")
ser = define("def ser(root):\n" + "\n".join("    " + l for l in B297_SER.strip("\n").split("\n")) + "\n    go(root)\n    return ','.join(out)", "ser")
des = define("def des(s):\n" + "\n".join("    " + l for l in B297_DES.strip("\n").split("\n")) + "\n    return build()", "des")

# ================================================================================================================
# LeetCode examples (expected outputs as on the problem pages; the brute forces must agree)
# ================================================================================================================
EX = 0
for lst, want in (([3, 9, 20, None, None, 15, 7], [[3], [9, 20], [15, 7]]), ([1], [[1]]), ([], [])):
    t = build(lst)
    check(f102(t) == want == b102(t), f"102 example {lst} -> {want} (hint {f102(t)}, brute {b102(t)})")
    EX += 1
for lst, want in (([1, 2, 3, None, 5, None, 4], [1, 3, 4]), ([1, 2, 3, 4, None, None, None, 5], [1, 3, 4, 5]), ([1, None, 3], [1, 3]), ([], [])):
    t = build(lst)
    check(f199(t) == want == b199(t), f"199 example {lst} -> {want} (hint {f199(t)}, brute {b199(t)})")
    EX += 1
for r, s, want in (([3, 4, 5, 1, 2], [4, 1, 2], True), ([3, 4, 5, 1, 2, None, None, None, None, 0], [4, 1, 2], False)):
    t, st = build(r), build(s)
    check(f572(t, st) == want == b572(t, st), f"572 example {r} / {s} -> {want}")
    EX += 1


def find(root, v):
    return next(n for n in nodes(root) if n.val == v)


for r, pv, qv, want in (([6, 2, 8, 0, 4, 7, 9, None, None, 3, 5], 2, 8, 6), ([6, 2, 8, 0, 4, 7, 9, None, None, 3, 5], 2, 4, 2), ([2, 1], 2, 1, 2)):
    t = build(r)
    p, q = find(t, pv), find(t, qv)
    check(f235(t, p, q).val == want == b235(t, p, q).val, f"235 example {r}, p={pv}, q={qv} -> {want}")
    EX += 1
for r, k, want in (([3, 1, 4, None, 2], 1, 1), ([5, 3, 6, 2, 4, None, None, 1], 3, 3)):
    t = build(r)
    check(f230(t, k) == want == b230(t, k), f"230 example {r}, k={k} -> {want}")
    EX += 1
for pre, ino, want in (([3, 9, 20, 15, 7], [9, 3, 15, 20, 7], [3, 9, 20, None, None, 15, 7]), ([-1], [-1], [-1])):
    got = f105(pre, ino)
    check(to_list(got) == want and pre_in(got) == (pre, ino), f"105 example {pre} / {ino} -> {want} (hint {to_list(got)})")
    EX += 1
for lst, want in (([3, 1, 4, 3, None, 1, 5], 4), ([3, 3, None, 4, 2], 3), ([1], 1)):
    t = build(lst)
    check(f1448(t) == want == b1448(t), f"1448 example {lst} -> {want} (hint {f1448(t)}, brute {b1448(t)})")
    EX += 1
for lst in ([1, 2, 3, None, None, 4, 5], []):
    t = build(lst)
    check(to_list(des(ser(t))) == lst and shape(des(ser(t))) == shape(t), f"297 example {lst} round-trips (ser {ser(t)!r})")
    EX += 1

# ================================================================================================================
# random small trees vs the brute forces
# ================================================================================================================
N = 2000
rng = random.Random(9)
counts = {}
for _ in range(N):
    t = random_tree(rng, rng.randint(0, 12))
    check(f102(t) == b102(t), f"102 random {to_list(t)}")
    check(f199(t) == b199(t), f"199 random {to_list(t)}")
counts[102] = counts[199] = N
for _ in range(N):
    t = random_tree(rng, rng.randint(1, 12), [rng.randint(0, 2) for _ in range(12)])
    # subRoot: half the time a real subtree (maybe perturbed), half the time a random small tree
    pick = rng.choice(nodes(t))
    st = build(to_list(pick)) if rng.random() < 0.5 else random_tree(rng, rng.randint(1, 4), [rng.randint(0, 2) for _ in range(4)])
    if rng.random() < 0.3:
        rng.choice(nodes(st)).val += 1
    check(f572(t, st) == b572(t, st), f"572 random {to_list(t)} / {to_list(st)}")
counts[572] = N
for _ in range(N):
    t = random_bst(rng, rng.randint(2, 12))
    p, q = rng.sample(nodes(t), 2)
    check(f235(t, p, q) is b235(t, p, q), f"235 random {to_list(t)} p={p.val} q={q.val}")
counts[235] = N
for _ in range(N):
    t = random_bst(rng, rng.randint(1, 12))
    k = rng.randint(1, len(nodes(t)))
    check(f230(t, k) == b230(t, k), f"230 random {to_list(t)} k={k}")
counts[230] = N
for _ in range(N):
    n = rng.randint(1, 12)
    t = random_tree(rng, n, rng.sample(range(-30, 31), n))
    pre, ino = pre_in(t)
    check(shape(f105(pre, ino)) == shape(t), f"105 random {to_list(t)}")
counts[105] = N
for _ in range(N):
    t = random_tree(rng, rng.randint(1, 12), [rng.randint(-3, 3) for _ in range(12)])
    check(f1448(t) == b1448(t), f"1448 random {to_list(t)}")
counts[1448] = N
seen = {}
for _ in range(N):
    t = random_tree(rng, rng.randint(0, 12), [rng.randint(-120, 120) for _ in range(12)])
    s = ser(t)
    check(shape(des(s)) == shape(t), f"297 random round trip {to_list(t)}")
    # different trees never share a string
    if s in seen:
        check(seen[s] == shape(t), f"297: two different trees serialize to {s!r}")
    seen[s] = shape(t)
counts[297] = N

print(f"{EX} LeetCode examples; random trees per problem: {counts}")
if FAILS:
    print(f"{len(FAILS)} FAILED")
    sys.exit(1)
print("ALL OK")
