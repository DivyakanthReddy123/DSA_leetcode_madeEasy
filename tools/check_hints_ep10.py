#!/usr/bin/env python3
"""Check the hint-3 near-solutions of the 3 trie problems added with S02 · E10 (site/data/problems.js).

    .venv\\Scripts\\python.exe -I tools\\check_hints_ep10.py

For each problem:
  1. the hint-3 text is read from site/data/problems.js (via node) and compared, statement by statement, with a
     Python transcription of it (the transcription's lines, flattened with "; ", must reproduce the hint exactly);
  2. the transcription runs on the LeetCode examples (expected outputs typed from the problem pages; the independent
     brute force must agree with them too) and on >= 1,000 random small inputs against an independent brute force
     that does NOT use a trie: a plain list for 208, a letter-by-letter match of every stored word for 211, and every
     simple path on the board for 212.
Exit code 1 on any failure; prints ALL OK otherwise.
"""
import json
import random
import subprocess
import sys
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
IDS = (208, 211, 212)
H3 = {pid: BANK[pid]["hints"][2] for pid in IDS if pid in BANK}
check(len(H3) == 3, "all 3 new problems are in the bank")
for pid in H3:
    p = BANK[pid]
    check(p["topic"] == "trees" and p.get("episode") == "ep10" and len(p["hints"]) == 3 and p["pattern"].startswith("Trie") and p["slug"] and p["hook"] and p["insight"], f"#{pid}: trees / ep10 / 3 hints / a Trie… pattern / slug, hook, insight")


def tied(pid, text):
    """the hint must be exactly this text (the flattened transcription)"""
    check(H3.get(pid) == text, f"#{pid} hint 3 == its transcription\n      hint: {H3.get(pid)!r}\n      tran: {text!r}")


def method(name, args, body):
    """a method from a transcribed body (4-space indented under its def)"""
    return f"    def {name}(self{', ' + args if args else ''}):\n" + "\n".join("        " + l for l in body.strip("\n").split("\n"))


INIT = """
self.children = {}
self.end = False
"""  # hint 2: "each node keeps a dictionary from letter to child plus an end flag"

# ================================================================================================================
# 208 Implement Trie (Prefix Tree)
# ================================================================================================================
B208_INS = """
node = self
for ch in word:
    if ch not in node.children: node.children[ch] = Trie()
    node = node.children[ch]
node.end = True
"""
B208_WALK = """
node = self
for ch in s:
    if ch not in node.children: return None
    node = node.children[ch]
return node
"""
B208_SEARCH = """
node = self.walk(word)
return node is not None and node.end
"""
B208_STARTS = """
return self.walk(prefix) is not None
"""
tied(208, "insert(word): " + flatten(B208_INS) + ". walk(s): " + flatten(B208_WALK) + ". search(word): " + flatten(B208_SEARCH) + ". startsWith(prefix): " + flatten(B208_STARTS) + ".")
SRC208 = "class Trie:\n" + "\n".join([method("__init__", "", INIT), method("insert", "word", B208_INS), method("walk", "s", B208_WALK), method("search", "word", B208_SEARCH), method("startsWith", "prefix", B208_STARTS)])
ns208 = {}
exec(SRC208, ns208)
Trie = ns208["Trie"]


class Brute208:
    """a plain list: check every stored word"""

    def __init__(self):
        self.words = []

    def insert(self, word):
        self.words.append(word)

    def search(self, word):
        return any(w == word for w in self.words)

    def startsWith(self, prefix):
        return any(w[: len(prefix)] == prefix for w in self.words)


# ================================================================================================================
# 211 Design Add and Search Words Data Structure
# ================================================================================================================
B211 = """
def search(self, word, i=0):
    if i == len(word): return self.end
    if word[i] == '.': return any(c.search(word, i + 1) for c in self.children.values())
    c = self.children.get(word[i])
    return c is not None and c.search(word, i + 1)
"""
tied(211, "addWord is the trie's insert (one node per letter, end flag on the last). " + flatten(B211) + ".")
SRC211 = "class WordDictionary:\n" + "\n".join([method("__init__", "", INIT), method("addWord", "word", B208_INS.replace("Trie()", "WordDictionary()")), "\n".join("    " + l for l in B211.strip("\n").split("\n"))])
ns211 = {}
exec(SRC211, ns211)
WordDictionary = ns211["WordDictionary"]


class Brute211:
    """every stored word, matched letter by letter ('.' matches any one letter)"""

    def __init__(self):
        self.words = []

    def addWord(self, word):
        self.words.append(word)

    def search(self, pattern):
        for w in self.words:
            if len(w) != len(pattern):
                continue
            if all(p == "." or p == c for p, c in zip(pattern, w)):
                return True
        return False


# ================================================================================================================
# 212 Word Search II
# ================================================================================================================
B212 = """
def dfs(r, c, node, path):
    ch = board[r][c]
    node = node.children.get(ch)
    if node is None: return
    path += ch
    if node.end: found.add(path)
    board[r][c] = '#'
    for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
        if 0 <= nr < R and 0 <= nc < C and board[nr][nc] != '#': dfs(nr, nc, node, path)
    board[r][c] = ch
"""
tied(212, "Insert every word into a trie root; R, C, found = len(board), len(board[0]), set(). " + flatten(B212) + " — call dfs(r, c, root, '') from every cell and return list(found).")
SRC212 = (
    "def findWords(board, words):\n"
    "    root = Trie()\n"
    "    for w in words:\n"
    "        root.insert(w)\n"
    "    R, C, found = len(board), len(board[0]), set()\n"
    + "\n".join("    " + l for l in B212.strip("\n").split("\n"))
    + "\n    for r in range(R):\n        for c in range(C):\n            dfs(r, c, root, '')\n    return list(found)"
)
ns212 = {"Trie": Trie}
exec(SRC212, ns212)
findWords = ns212["findWords"]


def brute212(board, words):
    """every simple path on the board (no cell twice), as a string, up to the longest word; keep the words among them"""
    R, C = len(board), len(board[0])
    longest = max(map(len, words))
    spelled = set()

    def go(r, c, used, s):
        s += board[r][c]
        spelled.add(s)
        if len(s) == longest:
            return
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < R and 0 <= nc < C and (nr, nc) not in used:
                go(nr, nc, used | {(nr, nc)}, s)

    for r in range(R):
        for c in range(C):
            go(r, c, {(r, c)}, "")
    return sorted(w for w in set(words) if w in spelled)


# ================================================================================================================
# LeetCode examples (expected outputs as on the problem pages; the brute forces must agree)
# ================================================================================================================
def run_ops(cls_map, ops, args):
    res, obj = [], None
    for op, a in zip(ops, args):
        if op in cls_map:
            obj = cls_map[op]()
            res.append(None)
        else:
            res.append(getattr(obj, op)(*a))
    return res


EX = 0
ops = ["Trie", "insert", "search", "search", "startsWith", "insert", "search"]
args = [[], ["apple"], ["apple"], ["app"], ["app"], ["app"], ["app"]]
want = [None, None, True, False, True, None, True]
check(run_ops({"Trie": Trie}, ops, args) == want == run_ops({"Trie": Brute208}, ops, args), "208 example 1 -> [null, null, true, false, true, null, true]")
EX += 1
ops = ["WordDictionary", "addWord", "addWord", "addWord", "search", "search", "search", "search"]
args = [[], ["bad"], ["dad"], ["mad"], ["pad"], ["bad"], [".ad"], ["b.."]]
want = [None, None, None, None, False, True, True, True]
check(run_ops({"WordDictionary": WordDictionary}, ops, args) == want == run_ops({"WordDictionary": Brute211}, ops, args), "211 example 1 -> [null, null, null, null, false, true, true, true]")
EX += 1
b1 = [["o", "a", "a", "n"], ["e", "t", "a", "e"], ["i", "h", "k", "r"], ["i", "f", "l", "v"]]
w1 = ["oath", "pea", "eat", "rain"]
check(sorted(findWords([r[:] for r in b1], w1)) == ["eat", "oath"] == brute212(b1, w1), "212 example 1 -> [eat, oath]")
EX += 1
b2 = [["a", "b"], ["c", "d"]]
check(findWords([r[:] for r in b2], ["abcb"]) == [] == brute212(b2, ["abcb"]), "212 example 2 -> []")
EX += 1
check(b1 == [["o", "a", "a", "n"], ["e", "t", "a", "e"], ["i", "h", "k", "r"], ["i", "f", "l", "v"]], "the examples' boards were passed as copies")

# ================================================================================================================
# random small inputs vs the brute forces
# ================================================================================================================
rng = random.Random(10)
counts = {}


def word(alpha, lo, hi):
    return "".join(rng.choice(alpha) for _ in range(rng.randint(lo, hi)))


N = 2000
nops = 0
for _ in range(N):
    t, b = Trie(), Brute208()
    for _ in range(rng.randint(1, 15)):
        op = rng.choice(["insert", "search", "startsWith"])
        w = word("abc", 1, 4)
        nops += 1
        check(getattr(t, op)(w) == getattr(b, op)(w), f"208 random {op}({w!r})")
counts[208] = f"{N} sequences / {nops} calls"
nops = 0
for _ in range(N):
    d, b = WordDictionary(), Brute211()
    for _ in range(rng.randint(1, 15)):
        w = word("abc", 1, 4)
        if rng.random() < 0.5:
            d.addWord(w)
            b.addWord(w)
        else:
            # LC 211 allows at most 2 dots per query; also try more, the code must not care
            cap = 2 if rng.random() < 0.8 else len(w)
            spots = rng.sample(range(len(w)), min(cap, rng.randint(0, len(w))))
            q = "".join("." if k in spots else ch for k, ch in enumerate(w))
            nops += 1
            check(d.search(q) == b.search(q), f"211 random search({q!r}) over {b.words}")
counts[211] = f"{N} sequences / {nops} searches"
nb = 0
for _ in range(1500):
    R, C = rng.randint(1, 3), rng.randint(1, 4)
    alpha = rng.choice(["ab", "abc"])
    board = [[rng.choice(alpha) for _ in range(C)] for _ in range(R)]
    words = list(dict.fromkeys(word(alpha, 1, 5) for _ in range(rng.randint(1, 10))))
    copy = [r[:] for r in board]
    got = sorted(findWords(copy, words))
    nb += 1
    check(got == brute212(board, words), f"212 random {board} / {words}: {got} vs {brute212(board, words)}")
    check(copy == board, "212: the board is restored after the search")
    check(len(got) == len(set(got)), "212: no word reported twice")
counts[212] = f"{nb} boards"

print(f"{EX} LeetCode examples; random tests: {counts}")
if FAILS:
    print(f"{len(FAILS)} FAILED")
    sys.exit(1)
print("ALL OK")
