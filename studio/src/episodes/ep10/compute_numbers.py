#!/usr/bin/env python3
"""Every number shown or spoken in S02 · E10 (TRIES) is computed here -- never typed from memory.

    .venv\\Scripts\\python.exe -I studio\\src\\episodes\\ep10\\compute_numbers.py

Recomputes every trie, walk, trace, count and checkpoint answer with assertions, runs every code listing the video
shows in a fresh CPython process (each must be valid Python that solves its problem), checks every checkpoint option
(exactly one is right), and writes numbers.json next to this file. scenes.tsx imports numbers.json for its tries,
traces and code. Exit code 1 if anything disagrees.
"""
import itertools
import json
import random
import re
import subprocess
import sys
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


out = {}
RATE = 10**7  # simple Python steps per second (the site's Constraint Flick model)
script = json.loads((HERE / "script.json").read_text(encoding="utf-8"))
cps = script["checkpoints"]


# --------------------------------------------------------------------------------------------------
# tries for the scenes: a node per distinct prefix (its id IS the prefix; the root is ""), children in
# insertion order (Python dicts keep it), leaf slots in DFS order for the drawing
# --------------------------------------------------------------------------------------------------
def trie_spec(words):
    nodes = {"": {"id": "", "ch": "", "p": None, "d": 0, "end": False, "kids": []}}
    order = [""]
    for w in words:
        for k in range(1, len(w) + 1):
            pid, nid = w[: k - 1], w[:k]
            if nid not in nodes:
                nodes[nid] = {"id": nid, "ch": w[k - 1], "p": pid, "d": k, "end": False, "kids": []}
                nodes[pid]["kids"].append(nid)
                order.append(nid)
        nodes[w]["end"] = True
    slot, pre, cnt = {}, [], [0]

    def go(n):
        pre.append(n)
        ks = nodes[n]["kids"]
        if not ks:
            slot[n] = cnt[0]
            cnt[0] += 1
            return
        for k in ks:
            go(k)
        slot[n] = (slot[ks[0]] + slot[ks[-1]]) / 2

    go("")
    for n in nodes.values():
        n["slot"] = slot[n["id"]]
    return {"nodes": [nodes[i] for i in order], "leaves": cnt[0], "pre": pre, "words": list(words), "depth": max(n["d"] for n in nodes.values())}


def below_root(spec):
    return len(spec["nodes"]) - 1


# the reference set of prefixes (independent of trie_spec): every non-empty prefix of every word
def prefixes(words):
    return {w[:k] for w in words for k in range(1, len(w) + 1)}


# --------------------------------------------------------------------------------------------------
# the Trie the video builds (reduce: two windows; together, one class) -- run, then tested to death
# --------------------------------------------------------------------------------------------------
TRIE_A = """class Trie:
    def __init__(self):
        self.children = {}    # letter -> child
        self.end = False      # does a word end here?

    def insert(self, word):
        node = self
        for ch in word:
            if ch not in node.children:
                node.children[ch] = Trie()
            node = node.children[ch]
        node.end = True"""
TRIE_B = """    def walk(self, s):        # the node for s, or None
        node = self
        for ch in s:
            if ch not in node.children:
                return None
            node = node.children[ch]
        return node

    def search(self, word):
        node = self.walk(word)
        return node is not None and node.end

    def startsWith(self, prefix):
        return self.walk(prefix) is not None"""
TRIE = TRIE_A + "\n\n" + TRIE_B
BRUTE = """class Brute:
    def __init__(self):
        self.words = []

    def insert(self, word):
        self.words.append(word)

    def search(self, word):
        return word in self.words

    def startsWith(self, prefix):
        return any(w.startswith(prefix)
                   for w in self.words)"""
LC208 = """
def run(cls, ops, args):
    res, obj = [], None
    for op, a in zip(ops, args):
        if op in ('Trie', 'Brute'):
            obj = cls()
            res.append(None)
        else:
            res.append(getattr(obj, op)(*a))
    return res
ops = ['Trie', 'insert', 'search', 'search', 'startsWith', 'insert', 'search']
args = [[], ['apple'], ['apple'], ['app'], ['app'], ['app'], ['app']]
print(run(Trie, ops, args))
print(run(Brute, ops, args))
"""
got, rc = run_listing(TRIE + "\n\n" + BRUTE, LC208)
check(rc == 0 and got.split("\n") == ["[None, None, True, False, True, None, True]"] * 2, f"LC 208 example 1 -> [null, null, true, false, true, null, true] for the trie and the brute force ({got!r})")
Trie = load(TRIE, "Trie")
Brute = load(BRUTE, "Brute")


def random_word(rng, alpha="abc", lo=1, hi=4):
    return "".join(rng.choice(alpha) for _ in range(rng.randint(lo, hi)))


rng = random.Random(208)
nops = 0
for _ in range(3000):
    t, b = Trie(), Brute()
    for _ in range(rng.randint(1, 14)):
        op = rng.choice(["insert", "search", "startsWith"])
        w = random_word(rng)
        r1, r2 = getattr(t, op)(w), getattr(b, op)(w)
        nops += 1
        check(r1 == r2, f"trie.{op}({w!r}) == brute")
check(nops > 20000, f"{nops} random operations: the trie == the plain list")


def count_nodes(t):
    return 1 + sum(count_nodes(c) for c in t.children.values())


rng = random.Random(9)
for _ in range(1000):
    ws = [random_word(rng, "abcd", 1, 5) for _ in range(rng.randint(1, 8))]
    t = Trie()
    for w in ws:
        t.insert(w)
    check(count_nodes(t) - 1 == len(prefixes(ws)) == below_root(trie_spec(ws)), "nodes below the root == distinct non-empty prefixes")
    check(count_nodes(t) - 1 <= sum(map(len, ws)), "never more nodes than letters inserted")

# --------------------------------------------------------------------------------------------------
# 01 · COLD OPEN -- the search box, LC 208, step 1 (constraints), step 2 (brute force)
# --------------------------------------------------------------------------------------------------
WORDS = ["cat", "car", "card", "dog"]
DICT = ["dog", "owl", "car", "fox", "bee", "cat", "eel", "cow", "goat", "card", "hen", "ant", "lion", "deer", "duck", "bird"]
check(len(set(DICT)) == len(DICT) and [w for w in DICT if w.startswith("ca")] == ["car", "cat", "card"], "the search box's dictionary: exactly car, cat, card start with c, a")
check(sorted(w for w in DICT if w.startswith("ca")) == sorted(["cat", "car", "card"]) and set(WORDS) <= set(DICT), "the dropdown (cat, car, card) and our four words come from it")
CALLS = 3 * 10**4
LMAX = 2000
half = CALLS // 2
checks = half * half
check(checks == 225_000_000 and checks > 2 * 10**8, f"15,000 words x 15,000 queries = {checks:,} checks ('over two hundred million')")
# the split that maximises the list's work: i inserts first, then q = CALLS - i queries, each scanning i words
check(max(i * (CALLS - i) for i in range(CALLS + 1)) == checks, "half inserts, half queries is the worst split for the list")
secs = checks / RATE
check(round(secs) == 22, f"2.25*10^8 checks at 10^7 a second = {secs:.1f} s ('about 22 s')")
# the scan the screen shows: startsWith('ca') on a stored list, every word checked
SCAN = ["dog", "cow", "owl", "cat", "fox", "car", "bee", "card"]
SCAN_Q = "ca"
scan_hits = [w.startswith(SCAN_Q) for w in SCAN]
check(sum(scan_hits) == 3 and len(SCAN) == 8, "the scan: 8 stored words, 8 checks, 3 hits")
b = Brute()
for w in SCAN:
    b.insert(w)
check(b.startsWith("ca") and not b.startsWith("cd") and b.search("card") and not b.search("ca"), "brute.py on the scan list: startsWith('ca') True, 'cd' False; search('card') True, 'ca' False")
# the budget: a word of length m costs m steps (the walk reads m letters), however many words are stored
BUDGET_WORD = "card"
out["open"] = {
    "dict": DICT,
    "suggest": ["cat", "car", "card"],
    "calls": CALLS,
    "lmax": LMAX,
    "half": half,
    "checks": checks,
    "rate": RATE,
    "seconds": round(secs),
    "bruteCode": BRUTE,
    "scan": SCAN,
    "scanQ": SCAN_Q,
    "scanHits": scan_hits,
    "budgetWord": BUDGET_WORD,
}

# --------------------------------------------------------------------------------------------------
# 02 · SMALL CASES -- cat, car, card, dog: 13 letters, 8 nodes; the end marks (step 3)
# --------------------------------------------------------------------------------------------------
S4 = trie_spec(WORDS)
ids4 = [n["id"] for n in S4["nodes"]]
check(ids4 == ["", "c", "ca", "cat", "car", "card", "d", "do", "dog"], f"the trie's nodes in insertion order: {ids4}")
letters = sum(map(len, WORDS))
check(letters == 13 and below_root(S4) == 8 == len(prefixes(WORDS)), "13 letters, 8 nodes below the root ('Eight, not thirteen')")
new_per = []
seen = set()
for w in WORDS:
    new = [w[:k] for k in range(1, len(w) + 1) if w[:k] not in seen]
    seen |= set(new)
    new_per.append(new)
check([len(x) for x in new_per] == [3, 1, 1, 3], f"new nodes per insert: cat 3, car 1 (r), card 1 (d), dog 3 ({[len(x) for x in new_per]})")
check(new_per[2] == ["card"], "card adds just one letter (its d) to car")
cum_nodes = list(itertools.accumulate(len(x) for x in new_per))
cum_letters = list(itertools.accumulate(map(len, WORDS)))
check(cum_nodes == [3, 4, 5, 8] and cum_letters == [3, 6, 10, 13], f"counters: letters {cum_letters}, nodes {cum_nodes}")
check(set(w[:2] for w in WORDS[:3]) == {"ca"} and all(not WORDS[3].startswith(p) for p in ("c", "ca")), "cat, car, card share c, a; dog shares nothing")
ENDS4 = [n["id"] for n in S4["nodes"] if n["end"]]
check(ENDS4 == ["cat", "car", "card", "dog"] and len(ENDS4) == len(WORDS), "4 end marks, one per word: t, r, d, g")
check("car" in prefixes(["card"]), "car is the start of card: inserting card alone makes the path c, a, r")
# cp1: 13 / 10 / 8 / 4 -- only 8 is the trie
share_prefix_words_only = 0  # 10: a word shares only with a word that is a whole prefix of it (car -> card), nothing else
for w in WORDS:
    best = max((len(v) for v in WORDS if v != w and w.startswith(v)), default=0)
    share_prefix_words_only += len(w) - best
cp1_vals = [letters, share_prefix_words_only, below_root(S4), len(WORDS)]
check(cp1_vals == [13, 10, 8, 4], f"cp1 options: one per letter 13, sharing only car/card 10, the trie 8, one per word 4 ({cp1_vals})")
check(cps["cp1"]["options"] == ["13: one per letter", "10", "8", "4: one per word"] and cps["cp1"]["answer"] == 2, "cp1 card: C = 8")
check([str(v) for v in cp1_vals] == [o.split(":")[0] for o in cps["cp1"]["options"]] and cp1_vals.count(8) == 1, "cp1: exactly one option is 8")
out["small"] = {"trie": S4, "letters": letters, "nodes": below_root(S4), "newPer": new_per, "cumNodes": cum_nodes, "cumLetters": cum_letters, "ends": ENDS4, "cp1": cp1_vals}

# --------------------------------------------------------------------------------------------------
# 03 · BUILD IT -- the node, insert, walk / search / startsWith; cp2 (only card inserted) (step 4)
# --------------------------------------------------------------------------------------------------
LA = TRIE_A.split("\n")
LB = TRIE_B.split("\n")
check(LA[1].strip() == "def __init__(self):" and LA[2].strip().startswith("self.children = {}") and LA[3].strip().startswith("self.end = False"), "window 1 lines 2-4: the node")
check(LA[5].strip() == "def insert(self, word):" and LA[8].strip() == "if ch not in node.children:" and LA[9].strip() == "node.children[ch] = Trie()" and LA[11].strip() == "node.end = True", "window 1 lines 6-12: insert (9-10 add the missing child, 12 marks the end)")
check(LB[0].strip().startswith("def walk(self, s):") and LB[3].strip() == "if ch not in node.children:" and LB[4].strip() == "return None" and LB[6].strip() == "return node", "window 2 lines 1-7: walk")
check(LB[8].strip() == "def search(self, word):" and LB[10].strip() == "return node is not None and node.end", "window 2 lines 9-11: search returns the flag")
check(LB[12].strip() == "def startsWith(self, prefix):" and LB[13].strip() == "return self.walk(prefix) is not None", "window 2 lines 13-14: startsWith only needs the path")
LN = {"init": [2, 3, 4], "insert": [6, 7, 8, 9, 10, 11, 12], "missing": [9, 10], "mark": [12], "walk": [1, 2, 3, 4, 5, 6, 7], "miss": [4, 5], "search": [9, 10, 11], "flag": [11], "starts": [13, 14]}
# the anatomy panel: node "ca" has children t, r and no end; node "car" has child d and an end
t4 = Trie()
for w in WORDS:
    t4.insert(w)
ca, car = t4.walk("ca"), t4.walk("car")
check(list(ca.children) == ["t", "r"] and ca.end is False and list(car.children) == ["d"] and car.end is True, "node a: children {t, r}, end False; node r: children {d}, end True")
check(list(t4.children) == ["c", "d"], "the root's children: c, d (insertion order)")


# insert card into the trie of cat, car: c, a, r exist; d is created; the end flag is set on it
def insert_trace(words_before, w):
    t = Trie()
    for x in words_before:
        t.insert(x)
    node, steps = t, []
    for k, ch in enumerate(w):
        made = ch not in node.children
        if made:
            node.children[ch] = Trie()
        node = node.children[ch]
        steps.append({"id": w[: k + 1], "made": made})
    node.end = True
    return steps


INS = insert_trace(["cat", "car"], "card")
check(INS == [{"id": "c", "made": False}, {"id": "ca", "made": False}, {"id": "car", "made": False}, {"id": "card", "made": True}], f"insert card into {{cat, car}}: walks c, a, r; creates d ({INS})")


def walk_trace(t, s):
    node, path = t, []
    for k, ch in enumerate(s):
        if ch not in node.children:
            return path, None
        node = node.children[ch]
        path.append(s[: k + 1])
    return path, node


wp, wn = walk_trace(t4, "car")
check(wp == ["c", "ca", "car"] and wn is not None and wn.end and t4.search("car") and t4.startsWith("car"), "walk car in the 4-word trie: c, a, r; end True -> search True, startsWith True")
check(walk_trace(t4, "cow")[0] == ["c"] and walk_trace(t4, "cow")[1] is None and not t4.startsWith("cow") and not t4.search("cow"), "a missing letter means no: cow falls off after c")
only = Trie()
only.insert("card")
cp2_got = (only.search("car"), only.startsWith("car"))
check(cp2_got == (False, True), f"cp2: only card inserted -> search('car') False, startsWith('car') True ({cp2_got})")
CP2 = ["True, True", "False, False", "True, False", "False, True"]
check(cps["cp2"]["options"] == CP2 and [o == f"{cp2_got[0]}, {cp2_got[1]}" for o in CP2] == [False, False, False, True] and cps["cp2"]["answer"] == 3, "cp2: exactly one option (D) matches")
check(walk_trace(only, "car")[0] == ["c", "ca", "car"] and not only.walk("car").end and only.walk("card").end, "only-card trie: the path c, a, r is there; r.end False; d.end True")
ONLY = trie_spec(["card"])
out["reduce"] = {"codeA": TRIE_A, "codeB": TRIE_B, "lines": LN, "insert": INS, "walkCar": wp, "only": ONLY, "cp2": list(cp2_got)}

# --------------------------------------------------------------------------------------------------
# 04 · PROVE IT -- a call touches at most m nodes; more words don't change the walk (step 5)
# --------------------------------------------------------------------------------------------------
MORE = ["cab", "care", "cart", "cats", "do", "dot", "dots", "door"]
BIG_WORDS = WORDS + MORE
BIG = trie_spec(BIG_WORDS)
check(len(BIG_WORDS) == 12 and len(set(BIG_WORDS)) == 12 and below_root(BIG) == 16 == len(prefixes(BIG_WORDS)), f"12 words, 16 nodes below the root ({below_root(BIG)})")
check(BIG["depth"] == 4 and BIG["leaves"] == 8, f"the 12-word trie: depth 4, 8 leaves ({BIG['depth']}, {BIG['leaves']})")
check(set(ids4) <= {n["id"] for n in BIG["nodes"]}, "the 4-word trie is part of the 12-word trie")


class Counting:
    """the video's Trie, counting the nodes a call touches"""

    def __init__(self, words):
        self.t = Trie()
        for w in words:
            self.t.insert(w)

    def touched(self, s):
        node, n = self.t, 0
        for ch in s:
            if ch not in node.children:
                return n
            node = node.children[ch]
            n += 1
        return n


c4, c12 = Counting(WORDS), Counting(BIG_WORDS)
check(c4.touched("card") == 4 == c12.touched("card") == len("card"), "the walk for card touches 4 nodes with 4 words and with 12")
rng = random.Random(5)
for _ in range(500):
    ws = [random_word(rng, "abc", 1, 6) for _ in range(rng.randint(1, 30))]
    cc = Counting(ws)
    for _ in range(5):
        q = random_word(rng, "abc", 1, 7)
        check(cc.touched(q) <= len(q), "a call touches at most len(word) nodes")
out["prove"] = {"big": BIG, "words": BIG_WORDS, "more": MORE, "touched": 4, "nodes4": below_root(S4), "nodes12": below_root(BIG)}

# --------------------------------------------------------------------------------------------------
# 05 · SAME WALK, THREE WAYS -- startsWith('ca') -> cat, car, card; LC 211 '.o.'; LC 212's board (step 6)
# --------------------------------------------------------------------------------------------------
under_ca = [n["id"] for n in S4["nodes"] if n["id"].startswith("ca") and n["end"]]
sub_pre = [i for i in S4["pre"] if i.startswith("ca") and i != "ca"]
check(under_ca == ["cat", "car", "card"] and [i for i in sub_pre if i in WORDS] == ["cat", "car", "card"], "below the node for c, a: cat, car, card (in walk order) = the search box's suggestions")
check(under_ca == out["open"]["suggest"], "the template answers the cold open's dropdown")
WILD = """def search(self, word, i=0):      # '.' = any letter
    if i == len(word):
        return self.end
    if word[i] == '.':
        return any(child.search(word, i + 1)
                   for child in self.children.values())
    child = self.children.get(word[i])
    return child is not None and child.search(word, i + 1)"""


def wild_trace(t, word):
    """the correct wildcard search, logging (node id, result) in visit order"""
    log = []

    def go(node, i, nid):
        if i == len(word):
            log.append({"id": nid, "i": i, "ok": node.end, "why": "end"})
            return node.end
        if word[i] == ".":
            for ch, child in node.children.items():
                if go(child, i + 1, nid + ch):
                    log.append({"id": nid, "i": i, "ok": True, "why": "dot"})
                    return True
            log.append({"id": nid, "i": i, "ok": False, "why": "dot"})
            return False
        child = node.children.get(word[i])
        if child is None:
            log.append({"id": nid, "i": i, "ok": False, "why": "missing"})
            return False
        r = go(child, i + 1, nid + word[i])
        log.append({"id": nid, "i": i, "ok": r, "why": "letter"})
        return r

    return go(t, 0, ""), log


WQ = ".o."
wok, wlog = wild_trace(t4, WQ)
# visit order (pre-order of the calls): the ids in the order the search first reaches them
order_ids = []


def visit_order(node, i, nid, word=WQ):
    order_ids.append(nid)
    if i == len(word):
        return node.end
    if word[i] == ".":
        for ch, child in node.children.items():
            if visit_order(child, i + 1, nid + ch, word):
                return True
        return False
    child = node.children.get(word[i])
    return child is not None and visit_order(child, i + 1, nid + word[i], word)


visit_order(t4, 0, "")
check(wok is True and order_ids == ["", "c", "d", "do", "dog"], f"search('.o.'): the root's dot tries c (no o: fails), then d -> o -> g (end): True ({order_ids})")
check(any(e["id"] == "c" and e["why"] == "missing" and not e["ok"] for e in wlog), "c fails: c has no child o")
wd = load(WILD, "search")


class WD:
    def __init__(self):
        self.children, self.end = {}, False

    def addWord(self, word):
        node = self
        for ch in word:
            if ch not in node.children:
                node.children[ch] = WD()
            node = node.children[ch]
        node.end = True


WD.search = wd


def brute_match(words, pattern):
    return any(len(w) == len(pattern) and all(p in (".", c) for p, c in zip(pattern, w)) for w in words)


rng = random.Random(211)
for _ in range(2000):
    d, ws = WD(), []
    for _ in range(rng.randint(0, 6)):
        w = random_word(rng, "abc", 1, 3)
        d.addWord(w)
        ws.append(w)
    for _ in range(4):
        q = "".join(rng.choice([c, "."]) for c in random_word(rng, "abc", 1, 4))
        check(d.search(q) == brute_match(ws, q), f"the wildcard search == the list on {ws} / {q!r}")
d = WD()
for w in ("bad", "dad", "mad"):
    d.addWord(w)
check([d.search(q) for q in ("pad", "bad", ".ad", "b..")] == [False, True, True, True], "LC 211 example: pad False, bad True, .ad True, b.. True")

# LC 212: one walk of the board, following the trie (shown as a picture; this code is checked, not displayed)
FIND = """def find_words(board, words):
    root = Trie()
    for w in words:
        root.insert(w)
    R, C, found, trace = len(board), len(board[0]), [], []
    def dfs(r, c, node, path):
        ch = board[r][c]
        node = node.children.get(ch)
        if node is None:
            trace.append(('drop', r, c, path + ch))
            return                   # no word continues: drop the path
        path += ch
        trace.append(('step', r, c, path))
        if node.end and path not in found:
            found.append(path)
            trace.append(('found', r, c, path))
        board[r][c] = '#'            # don't reuse a cell
        for dr, dc in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < R and 0 <= nc < C and board[nr][nc] != '#':
                dfs(nr, nc, node, path)
        board[r][c] = ch
        trace.append(('back', r, c, path))
    for r in range(R):
        for c in range(C):
            dfs(r, c, root, '')
    return found, trace"""
find_words = load(TRIE + "\n\n" + FIND, "find_words")
BOARD = [["c", "a", "t"], ["d", "r", "g"]]
found, trace = find_words([row[:] for row in BOARD], WORDS)
check(found == ["cat", "car", "card"], f"the board c a t / d r g: one walk finds cat, car, card ({found})")


def word_search(board, word):
    """LC 79, once per word (the brute force)"""
    R, C = len(board), len(board[0])

    def dfs(r, c, k, used):
        if board[r][c] != word[k]:
            return False
        if k == len(word) - 1:
            return True
        used.add((r, c))
        ok = any(dfs(r + dr, c + dc, k + 1, used) for dr, dc in ((0, 1), (1, 0), (0, -1), (-1, 0)) if 0 <= r + dr < R and 0 <= c + dc < C and (r + dr, c + dc) not in used)
        used.discard((r, c))
        return ok

    return any(dfs(r, c, 0, set()) for r in range(R) for c in range(C))


check(sorted(found) == sorted(w for w in WORDS if word_search(BOARD, w)), "LC 79 once per word agrees: cat, car, card yes; dog no")
check(not word_search(BOARD, "dog"), "dog isn't on the board")
ex1 = [["o", "a", "a", "n"], ["e", "t", "a", "e"], ["i", "h", "k", "r"], ["i", "f", "l", "v"]]
check(sorted(find_words([r[:] for r in ex1], ["oath", "pea", "eat", "rain"])[0]) == ["eat", "oath"], "LC 212 example 1 -> eat, oath")
check(find_words([["a", "b"], ["c", "d"]], ["abcb"])[0] == [], "LC 212 example 2 -> []")
rng = random.Random(212)
for _ in range(400):
    R, C = rng.randint(1, 3), rng.randint(1, 4)
    bd = [[rng.choice("ab") for _ in range(C)] for _ in range(R)]
    ws = list({random_word(rng, "ab", 1, 5) for _ in range(rng.randint(1, 8))})
    got_ = sorted(find_words([r[:] for r in bd], ws)[0])
    check(got_ == sorted(w for w in ws if word_search(bd, w)), f"one trie walk == LC 79 per word on {bd} / {ws}")
# the walk the screen animates: the found path c a t, then r, d; and the d start that dies at once
steps = [(k, r, c, p) for k, r, c, p in trace]
first_found = [p for k, r, c, p in steps if k == "found"]
check(first_found == ["cat", "car", "card"], "found in walk order: cat, car, card")
d_start = [s for s in steps if s[1:3] == (1, 0) and s[3] == "d"]
check(("step", 1, 0, "d") in steps and ("drop", 1, 1, "dr") in steps and ("drop", 0, 0, "dc") in steps, "from the d cell: d is in the trie, but c and r next door aren't o: dropped")
check(("drop", 0, 1, "a") in steps and ("drop", 0, 2, "t") in steps and ("drop", 1, 1, "r") in steps and ("drop", 1, 2, "g") in steps, "a, t, r, g: no word starts with them, dropped at once")
cells = {(r, c): BOARD[r][c] for r in range(2) for c in range(3)}
path_cat = [(0, 0), (0, 1), (0, 2)]
path_card = [(0, 0), (0, 1), (1, 1), (1, 0)]
for pth, w in ((path_cat, "cat"), (path_card[:3], "car"), (path_card, "card")):
    check("".join(cells[p] for p in pth) == w and all(abs(a[0] - b[0]) + abs(a[1] - b[1]) == 1 for a, b in zip(pth, pth[1:])), f"{w} is a path of neighbouring cells")
n_steps = sum(1 for s in steps if s[0] == "step")
n_drops = sum(1 for s in steps if s[0] == "drop")
WS_WORDS = 3 * 10**4
WS_SIDE = 12
out["template"] = {
    "underCa": under_ca,
    "wildQ": WQ,
    "wildOrder": order_ids,
    "wildCode": WILD,
    "board": BOARD,
    "found": found,
    "trace": [list(s) for s in steps],
    "pathCat": path_cat,
    "pathCard": path_card,
    "steps": n_steps,
    "drops": n_drops,
    "wsWords": WS_WORDS,
    "wsSide": WS_SIDE,
}

# --------------------------------------------------------------------------------------------------
# 06 · STRESS TEST -- LC 211: a wildcard draft that returns after the first child (step 7)
# --------------------------------------------------------------------------------------------------
DRAFT = """def search(self, word, i=0):    # '.' = any letter
    if i == len(word):
        return self.end
    if word[i] == '.':
        for child in self.children.values():
            return child.search(word, i + 1)
        return False
    child = self.children.get(word[i])
    if child is None:
        return False
    return child.search(word, i + 1)"""
FIX_LINE = "            if child.search(word, i + 1): return True"
DL = DRAFT.split("\n")
FIXED = "\n".join(FIX_LINE if k == 5 else l for k, l in enumerate(DL))
check(DL[5] == "            return child.search(word, i + 1)" and DL[4].strip() == "for child in self.children.values():" and DL[6].strip() == "return False", "draft lines 5-7: the dot loop returns on its first pass")
check(sum(a != b for a, b in zip(DL, FIXED.split("\n"))) == 1, "the fix changes exactly one line (6)")
CLASS = """class WordDictionary:
    def __init__(self):
        self.children, self.end = {}, False

    def addWord(self, word):
        node = self
        for ch in word:
            if ch not in node.children:
                node.children[ch] = WordDictionary()
            node = node.children[ch]
        node.end = True

"""
indent = lambda code: "\n".join("    " + l if l else l for l in code.split("\n"))
DRAFT_CLASS = CLASS + indent(DRAFT)
FIXED_CLASS = CLASS + indent(FIXED)
GEN = """def random_ops(rng, n):      # n operations on 1-2 letter words
    ops = []
    for _ in range(n):
        word = ''.join(rng.choice('ab') for _ in range(rng.randint(1, 2)))
        if rng.random() < 0.5:
            ops.append(('add', word))
        else:                    # a search: each letter may become '.'
            ops.append(('search', ''.join(rng.choice([c, '.']) for c in word)))
    return ops"""
BRUTE211 = """def brute(words, pattern):     # the plain list: check every word
    return any(len(w) == len(pattern) and
               all(p in ('.', c) for p, c in zip(pattern, w))
               for w in words)"""
SEED = 19
HARNESS = f"""def stress(Fast):
    rng, test = random.Random({SEED}), 0
    for n in range(1, 7):    # small first
        for _ in range(100):
            test += 1
            t, ws = Fast(), []
            for op, w in random_ops(rng, n):
                if op == 'add':
                    t.addWord(w); ws.append(w)
                elif t.search(w) != brute(ws, w):
                    return test
    return f'all {{test}} tests pass'"""
PROG = "import random\n\n" + GEN + "\n\n" + BRUTE211 + "\n\n" + HARNESS
got, rc = run_listing(DRAFT_CLASS + "\n\n" + PROG, "print(stress(WordDictionary))")
check(rc == 0 and got == "223", f"harness: the draft first fails at test 223 ({got!r})")
got, rc = run_listing(FIXED_CLASS + "\n\n" + PROG, "print(stress(WordDictionary))\nd = WordDictionary()\nfor w in ('bad', 'dad', 'mad'): d.addWord(w)\nprint([d.search(q) for q in ('pad', 'bad', '.ad', 'b..')])")
check(rc == 0 and got.split("\n") == ["all 600 tests pass", "[False, True, True, True]"], f"harness: the fixed version passes all 600; LC 211 example ({got!r})")
got, rc = run_listing(DRAFT_CLASS, "d = WordDictionary()\nfor w in ('bad', 'dad', 'mad'): d.addWord(w)\nprint([d.search(q) for q in ('pad', 'bad', '.ad', 'b..')])")
check(rc == 0 and got == "[False, True, True, True]", f"the draft even passes LC 211's example ({got!r})")
DraftWD = load(DRAFT_CLASS, "WordDictionary")
FixedWD = load(FIXED_CLASS, "WordDictionary")
gen = load(GEN, "random_ops")
brute211 = load(BRUTE211, "brute")


def run_harness(Fast):
    rng_, test, first, per = random.Random(SEED), 0, None, []
    for n in range(1, 7):
        bad = 0
        for _ in range(100):
            test += 1
            ops = gen(rng_, n)
            fast, words, mism = Fast(), [], None
            for op, w in ops:
                if op == "add":
                    fast.addWord(w)
                    words.append(w)
                elif fast.search(w) != brute211(words, w):
                    mism = (w, fast.search(w), brute211(words, w))
                    break
            if mism:
                bad += 1
                if first is None:
                    first = {"test": test, "n": n, "ops": [list(o) for o in ops], "query": mism[0], "draft": mism[1], "brute": mism[2]}
        per.append({"n": n, "bad": bad})
    return first, per, test


first, per_size, total = run_harness(DraftWD)
check(first == {"test": 223, "n": 3, "ops": [["add", "aa"], ["add", "b"], ["search", "."]], "query": ".", "draft": False, "brute": True} and total == 600, f"first mismatch: test 223, 3 operations: add aa, add b, search '.' -> draft False, brute True ({first})")
check(per_size[0]["bad"] == 0 and per_size[1]["bad"] == 0 and per_size[2]["bad"] > 0, f"sizes 1 and 2 never fail; size 3 does ({per_size})")
ffix, per_fix, _ = run_harness(FixedWD)
check(ffix is None and all(p["bad"] == 0 for p in per_fix), "the fixed version never disagrees with the brute force")


# exhaustive: no sequence of 1 or 2 operations can fool the draft (one word = one branch); 3 can
def all_ops(n):
    words = ["a", "b", "aa", "ab", "ba", "bb"]
    pats = sorted({"".join(p) for w in words for p in itertools.product(*[(c, ".") for c in w])})
    alls = [("add", w) for w in words] + [("search", p) for p in pats]
    return itertools.product(alls, repeat=n)


def fools(Fast, ops):
    fast, words = Fast(), []
    for op, w in ops:
        if op == "add":
            fast.addWord(w)
            words.append(w)
        elif fast.search(w) != brute211(words, w):
            return True
    return False


fool = {n: sum(fools(DraftWD, ops) for ops in all_ops(n)) for n in (1, 2, 3)}
check(fool[1] == 0 and fool[2] == 0 and fool[3] > 0, f"exhaustive over 1-2 letter words: 1 and 2 operations never fool the draft, 3 can ({fool})")
# the failing test, step by step: the draft visits the root, then a (no one-letter word ends there), and returns
FT = DraftWD()
FT.addWord("aa")
FT.addWord("b")
check(list(FT.children) == ["a", "b"] and FT.children["a"].end is False and FT.children["b"].end is True and FT.children["a"].children["a"].end is True, "the trie of aa, b: root -> a (end False) -> a (end True); root -> b (end True)")


def draft_visits(t, word):
    seen_ = []

    def go(node, i, nid):
        seen_.append(nid)
        if i == len(word):
            return node.end
        if word[i] == ".":
            for ch, child in node.children.items():
                return go(child, i + 1, nid + ch)
            return False
        child = node.children.get(word[i])
        return child is not None and go(child, i + 1, nid + word[i])

    return go(t, 0, ""), seen_


def fixed_visits(t, word):
    seen_ = []

    def go(node, i, nid):
        seen_.append(nid)
        if i == len(word):
            return node.end
        if word[i] == ".":
            for ch, child in node.children.items():
                if go(child, i + 1, nid + ch):
                    return True
            return False
        child = node.children.get(word[i])
        return child is not None and go(child, i + 1, nid + word[i])

    return go(t, 0, ""), seen_


dv = draft_visits(FT, ".")
fv = fixed_visits(FT, ".")
check(dv == (False, ["", "a"]) and fv == (True, ["", "a", "b"]), f"the draft visits root, a -> False (never b); the fix visits root, a, b -> True ({dv}, {fv})")
check(DraftWD.search(FT, ".") is False, "sanity: the draft's own search says False here")
# cp3 options: only B is the bug
cp3_ok = {}
# A: add('b') overwrote 'aa'? no: both branches are there, and aa is still a word
cp3_ok["A"] = not (list(FT.children) == ["a", "b"] and FT.children["a"].children["a"].end)
# B: the draft returns its first child's answer -> the one-line fix passes everything (checked above) and the draft never visits b
cp3_ok["B"] = ffix is None and "b" not in dv[1]
# C: the brute force is wrong? '.' is one letter of any kind: LC 211's '.ad' finds bad; '.' finds b
cp3_ok["C"] = not (brute211(["aa", "b"], ".") is True and brute211(["bad"], ".ad") is True)


# D: visiting the children in another order (sorted, b first) only moves the bug
class ReverseWD(DraftWD):
    def search(self, word, i=0):
        if i == len(word):
            return self.end
        if word[i] == ".":
            for ch in sorted(self.children, reverse=True):
                return self.children[ch].search(word, i + 1)
            return False
        child = self.children.get(word[i])
        return child is not None and child.search(word, i + 1)

    def addWord(self, word):
        node = self
        for ch in word:
            if ch not in node.children:
                node.children[ch] = ReverseWD()
            node = node.children[ch]
        node.end = True


rv = ReverseWD()
rv.addWord("aa")
rv.addWord("b")
rv2 = ReverseWD()
rv2.addWord("bb")
rv2.addWord("a")
frev, _, _ = run_harness(ReverseWD)
cp3_ok["D"] = not (rv.search(".") is True and rv2.search(".") is False and frev is not None)
check(cp3_ok == {"A": False, "B": True, "C": False, "D": False}, f"cp3: only B explains it ({cp3_ok}); b-first passes this test but fails add('bb'), add('a'), search('.') and the harness ({frev})")
check(cps["cp3"]["answer"] == 1 and cps["cp3"]["options"][1].startswith("It returns its first child's answer") and len(cps["cp3"]["options"]) == 4, "cp3 card: B")
check(cps["cp3"]["code"] == "\n".join(l[4:] for l in DL[3:7]), "cp3 card code = the draft's lines 4-7")
check(cps["cp3"]["prompt"].startswith("add('aa'), add('b'), then search('.')") and first["ops"] == [["add", "aa"], ["add", "b"], ["search", "."]], "cp3 prompt = the failing test")
out["stress"] = {
    "draft": DRAFT,
    "fixed": FIXED,
    "fixLine": FIX_LINE,
    "harness": HARNESS,
    "gen": GEN,
    "brute": BRUTE211,
    "seed": SEED,
    "first": first,
    "perSize": per_size,
    "total": total,
    "fail": trie_spec(["aa", "b"]),
    "draftVisits": dv[1],
    "fixedVisits": fv[1],
    "exhaustive": fool,
}


# listing widths (the scenes' code windows): w >= 30 + (fs*1.8 + 18) + longest*fs*0.6 + 30
def fits(code, fs, w):
    longest = max(len(l) for l in code.splitlines())
    return 30 + fs * 1.8 + 18 + longest * fs * 0.6 + 30 <= w, longest


WIDTHS = {"brute": (BRUTE, 24, 760), "trieA": (TRIE_A, 24, 890), "trieB": (TRIE_B, 24, 920), "draft": (DRAFT, 22, 820), "fixed": (FIXED, 22, 820), "harness": (HARNESS, 22, 790)}
for name, (code, fs, w) in WIDTHS.items():
    ok_, longest = fits(code, fs, w)
    check(ok_, f"{name} listing fits its {w}px window at {fs}px (longest line {longest} chars)")
out["widths"] = {k: {"fs": v[1], "w": v[2]} for k, v in WIDTHS.items()}

# --------------------------------------------------------------------------------------------------
# 07 · OUTRO -- pattern card, checkpoints, matches, problems.ts / problems.js, narration numbers
# --------------------------------------------------------------------------------------------------
tpl = script["patternCard"]["template"]
lines = tpl.split("\n")
check(len(lines) <= 12, f"pattern card template has {len(lines)} lines (<= 12 fit the card)")
check(max(map(len, lines)) <= 55, f"pattern card template longest line {max(map(len, lines))} chars (font >= 24 px)")
TT = load(tpl, "Trie")
check([l.split("#")[0].rstrip() for l in tpl.split("\n")] == [l.split("#")[0].rstrip() for l in TRIE_A.split("\n")], "the card's template IS window 1 of the trie listing (comments aside)")
rng = random.Random(8)
for _ in range(500):
    ws = [random_word(rng, "abc", 1, 4) for _ in range(rng.randint(1, 8))]
    tt = TT()
    for w in ws:
        tt.insert(w)

    def walk_(t, s):
        for ch in s:
            t = t.children.get(ch)
            if t is None:
                return None
        return t

    check(count_nodes(tt) - 1 == len(prefixes(ws)) and all(walk_(tt, w).end for w in ws), "pattern card template: one node per prefix, every inserted word marked")
    for q in {random_word(rng, "abc", 1, 4) for _ in range(6)}:
        node = walk_(tt, q)
        check((node is not None and node.end) == (q in ws) and (node is not None) == any(w.startswith(q) for w in ws), "template + a walk answers search and startsWith")
check(all(len(r) <= 48 for r in script["patternCard"]["rules"]), "pattern card rules stay short (<= 48 chars)")
MATCHES = [208, 211, 79, 212]
check(script["matches"] == MATCHES, "matches as specified")
check("".join("ABCD"[cps[c]["answer"]] for c in ("cp1", "cp2", "cp3")) == "CDB", "answer letters C, D, B (all different)")
check(len(script["flashcards"]) == 6, "6 flashcards")
FC = script["flashcards"]
check("15,000 words × 15,000 queries ≈ 2.25·10⁸" in FC[0]["a"] and "13 letters but only 8 nodes" in FC[1]["a"], "flashcards 1, 2 numbers")
check("search → False, startsWith → True" in FC[2]["a"] and "leaves the walk for 'card' at 4 nodes" in FC[3]["a"] and "Adding 8 more words to the 4-word trie" in FC[3]["a"], "flashcards 3, 4")
check("test 223 of 600 (3 operations): add 'aa', add 'b', search '.' → draft False, brute True" in FC[4]["a"] and "all 600 pass" in FC[4]["a"], "flashcard 5 numbers")
check("up to 3·10⁴ board searches" in FC[5]["a"] and "finds cat, car and card" in FC[5]["a"] and "12 × 12" in FC[5]["q"], "flashcard 6 numbers")
check(len(MORE) == 8, "8 more words in the prove scene")
check("15,000 × 15,000 ≈ 2.25·10⁸" in script["objectives"][0] and "13 letters, 8 nodes" in script["objectives"][1], "objectives numbers")
check("13 letters fit in 8 nodes" in cps["cp1"]["explain"] and "all 600 tests pass" in cps["cp3"]["explain"] and "add('bb'), add('a'), search('.') still fails" in cps["cp3"]["explain"], "checkpoint explanations")
# problems.ts and the site bank carry the match cards with exactly these values
PT = (ROOT / "studio" / "src" / "lib" / "problems.ts").read_text(encoding="utf-8")
WANT = {
    208: ("Implement Trie (Prefix Tree)", "Medium", 1450, "trees", "ep10"),
    211: ("Design Add and Search Words Data Structure", "Medium", 1650, "trees", "ep10"),
    79: ("Word Search", "Medium", 1700, "backtracking", "ep03"),
    212: ("Word Search II", "Hard", 2000, "trees", "ep10"),
}
check(list(WANT) == MATCHES and [WANT[i][2] for i in MATCHES] == sorted(WANT[i][2] for i in MATCHES), "matches are in rating order")
for pid, (title, diff, rating, _, _) in WANT.items():
    m = re.search(rf'\b{pid}: \{{ id: {pid}, title: "([^"]+)", difficulty: "(\w+)", rating: (\d+) \}}', PT)
    check(bool(m) and m.groups() == (title, diff, str(rating)), f"problems.ts #{pid} = {title} / {diff} / {rating}")
NODE = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify({p:OPT_DATA.problems,f:OPT_DATA.patternFamilies}))"
try:
    J = json.loads(subprocess.check_output(["node", "-e", NODE, str(ROOT / "site" / "data" / "problems.js")], text=True, encoding="utf-8"))
    BANK = {p["id"]: p for p in J["p"]}
    for pid, (title, diff, rating, topic, ep) in WANT.items():
        p = BANK.get(pid)
        check(bool(p) and (p["title"], p["difficulty"], p["rating"], p["topic"], p.get("episode")) == (title, diff, rating, topic, ep), f"problems.js #{pid} = {title} / {diff} / {rating} / {topic} / {ep}")
    new = [BANK.get(i) for i in (208, 211, 212)]
    check(all(p and p["slug"] and len(p["hints"]) == 3 and p["insight"] and p["hook"] and p["pattern"].startswith("Trie") for p in new), "208, 211, 212: slug, hook, 3 hints, insight, a Trie… pattern")
    fam = [f for f in J["f"] if f["id"] == "trie"]
    check(len(fam) == 1 and fam[0]["prefixes"] == ["Trie"], "pattern family 'trie' exists")
    check(sorted(p["id"] for p in BANK.values() if p.get("episode") == "ep10") == [208, 211, 212], "the bank's ep10 problems: 208, 211, 212")
except FileNotFoundError:
    check(False, "node is needed to read site/data/problems.js")
# the narration's spoken numbers come from the computations above
beats = {}
for sc in script["scenes"]:
    for b_ in sc["beats"]:
        beats[(sc["id"], b_["id"])] = b_.get("say", "")
        if b_.get("key"):
            check(b_["key"].lower() in b_.get("say", "").lower(), f"key {sc['id']}.{b_['id']} {b_['key']!r} is verbatim")
SAYS = {
    ("open", "b"): ["it offers cat, car, and card"],
    ("open", "c"): ["LeetCode two oh eight"],
    ("open", "e"): ["Up to thirty thousand calls", "two thousand letters"],
    ("open", "f"): ["Fifteen thousand words, times fifteen thousand queries: over two hundred million checks"],
    ("small", "a"): ["cat, car, card, and dog"],
    ("small", "b"): ["Eight, not thirteen", "Thirteen letters, stored in eight nodes", "card adds just one letter to car"],
    ("reduce", "d"): ["the path C, A, R is there", "no word ends at R"],
    ("template", "a"): ["two steps", "cat, car, card"],
    ("template", "b"): ["LeetCode two eleven", "c fails, and d finds dog"],
    ("template", "c"): ["up to thirty thousand words, on a board up to twelve by twelve"],
    ("stress", "b"): ["one or two letters", "made of a's and b's", "a hundred tests per size"],
    ("stress", "c"): ["test two hundred twenty-three", "Add a-a, then b, then search dot", "The draft says false", "The brute force says true"],
    ("stress", "d"): ["a, where no one-letter word ends", "It never tries b", "all six hundred tests pass"],
    ("stress", "e"): ["Three operations were enough"],
    ("outro", "c"): ["Four matches", "about fourteen fifty", "about two thousand"],
}
for k, phrases in SAYS.items():
    for ph in phrases:
        check(ph in beats[k], f"narration {k[0]}.{k[1]} says {ph!r}")
check(first["test"] == 223 and first["n"] == 3 and total == 600 and len(per_size) == 6, "spoken: test 223, three operations, six hundred tests, a hundred per size")
check(half == 15000 and CALLS == 30000 and LMAX == 2000, "spoken: thirty thousand calls, two thousand letters, fifteen thousand")
check(WANT[208][2] == 1450 and WANT[212][2] == 2000 and len(MATCHES) == 4, "outro: 'about fourteen fifty' (#208) ... 'about two thousand' (#212)")
check(WS_WORDS == 30000 and WS_SIDE == 12, "spoken: thirty thousand words, twelve by twelve")
check(dv[1] == ["", "a"] and "b" in fv[1], "spoken: the draft never tries b")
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
print("open: list checks", f"{checks:,}", "~", round(secs), "s | scan", SCAN, "->", sum(scan_hits), "hits")
print("small: letters", letters, "nodes", below_root(S4), "new per insert", [len(x) for x in new_per], "| cp1", cp1_vals)
print("reduce: insert card", [(s["id"], s["made"]) for s in INS], "| cp2 (search, startsWith)", cp2_got)
print("prove: 12 words ->", below_root(BIG), "nodes; card touches", c12.touched("card"))
print("template: under ca", under_ca, "| '.o.' visits", order_ids, "| board found", found, f"({n_steps} steps, {n_drops} drops)")
print("stress:", first, per_size, "| exhaustive", fool, "| b-first first fails:", frev)
print("T.word phrases checked:", nword)
if FAILS:
    print(f"{len(FAILS)} FAILURES")
    sys.exit(1)
print("ALL NUMBERS CHECKED")
