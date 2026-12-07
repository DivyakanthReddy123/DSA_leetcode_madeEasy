#!/usr/bin/env python3
"""Check the hint-3 near-solutions of the two-strings problems added with S02 · E16 (site/data/problems.js).

    .venv\\Scripts\\python.exe -I tools\\check_hints_ep16.py            # check
    .venv\\Scripts\\python.exe -I tools\\check_hints_ep16.py --print    # print each transcription, flattened

For each problem (583, 718, 516, 1035, 97, 115, 1092):
  1. the hint-3 text is read from site/data/problems.js (via node) and compared with a Python transcription of it
     (the transcription's lines, flattened with "; " -- " " after a line ending in ":" -- must reproduce the hint exactly);
  2. the transcription runs on the LeetCode examples (expected outputs from the problem pages; the independent
     oracles must agree with them too) and on >= 1,000 random small inputs against oracles that never build a table:
       583   a breadth-first search over single deletions from either word until the two words are equal, and
             n + m - 2 x the longest member of both words' sets of subsequences;
       718   every pair of start positions, extended while the elements agree;
       516   every subsequence of s, keeping the palindromes;
       1035  every set of lines: each next line starts to the right of the last one in both rows (so none cross);
       97    every choice of which positions of s3 hold s1;
       115   every set of len(t) positions of s;
       1092  every string over the two strings' letters, shortest first, until one contains both as subsequences;
             the hint's answer must contain both and be exactly that short.
Exit code 1 on any failure; prints ALL OK otherwise.
"""
import itertools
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
IDS = (583, 718, 516, 1035, 97, 115, 1092)
H3 = {pid: BANK[pid]["hints"][2] for pid in IDS if pid in BANK}
if not PRINT:
    check(len(H3) == len(IDS), "all 7 two-strings problems are in the bank")
    for pid in H3:
        p = BANK[pid]
        check(p["topic"] == "dp" and p.get("episode") == "ep16" and len(p["hints"]) == 3 and p["pattern"].startswith("2D") and p["slug"] and p["hook"] and p["insight"],
              f"#{pid}: dp / ep16 / 3 hints / a 2D… pattern / slug, hook, insight")


def tied(pid, text):
    """the hint must be exactly this text (the flattened transcription)"""
    if PRINT:
        print(f"{pid}: {text}")
        return
    check(H3.get(pid) == text, f"#{pid} hint 3 == its transcription\n      hint: {H3.get(pid)!r}\n      tran: {text!r}")


def body_fn(name, args, body):
    """a function from a transcribed body"""
    ns = {}
    exec(f"def {name}({args}):\n" + "\n".join("    " + l for l in body.strip("\n").split("\n")), ns)
    return ns[name]


EX = 0


def example(cond, what):
    global EX
    EX += 1
    check(cond, what)


# ================================================================================================================
# the oracles (no table anywhere)
# ================================================================================================================
def subseqs(s):
    """every subsequence of a string or a tuple, as a set"""
    res = set()
    for k in range(len(s) + 1):
        for keep in itertools.combinations(range(len(s)), k):
            res.add("".join(s[i] for i in keep) if isinstance(s, str) else tuple(s[i] for i in keep))
    return res


def is_subseq(small, big):
    it = iter(big)
    return all(c in it for c in small)


def oracle583_bfs(w1, w2):
    """fewest single deletions (from either word) until both words are the same: BFS over pairs of kept positions"""
    start = (tuple(range(len(w1))), tuple(range(len(w2))))
    seen, q = {start}, deque([(start, 0)])
    while q:
        (k1, k2), d = q.popleft()
        if "".join(w1[i] for i in k1) == "".join(w2[i] for i in k2):
            return d
        for x in range(len(k1)):
            s = (k1[:x] + k1[x + 1 :], k2)
            if s not in seen:
                seen.add(s)
                q.append((s, d + 1))
        for x in range(len(k2)):
            s = (k1, k2[:x] + k2[x + 1 :])
            if s not in seen:
                seen.add(s)
                q.append((s, d + 1))
    return None


def oracle583_sets(w1, w2):
    return len(w1) + len(w2) - 2 * max(len(x) for x in subseqs(w1) & subseqs(w2))


def oracle718(a, b):
    best = 0
    for p in range(len(a)):
        for q in range(len(b)):
            k = 0
            while p + k < len(a) and q + k < len(b) and a[p + k] == b[q + k]:
                k += 1
            best = max(best, k)
    return best


def oracle516(s):
    return max(len(x) for x in subseqs(s) if x == x[::-1])


def oracle1035(a, b):
    """every set of lines that don't cross or share an endpoint: each next line starts right of the last in both rows"""
    best = 0

    def go(p0, q0, n):
        nonlocal best
        best = max(best, n)
        for p in range(p0, len(a)):
            for q in range(q0, len(b)):
                if a[p] == b[q]:
                    go(p + 1, q + 1, n + 1)

    go(0, 0, 0)
    return best


def oracle97(s1, s2, s3):
    if len(s1) + len(s2) != len(s3):
        return False
    for keep in itertools.combinations(range(len(s3)), len(s1)):
        ks = set(keep)
        if "".join(s3[p] for p in keep) == s1 and "".join(s3[p] for p in range(len(s3)) if p not in ks) == s2:
            return True
    return False


def oracle115(s, t):
    return sum(1 for keep in itertools.combinations(range(len(s)), len(t)) if all(s[p] == c for p, c in zip(keep, t)))


def oracle1092_len(s1, s2):
    """length of the shortest string over their letters that contains both as subsequences (shortest first)"""
    alpha = sorted(set(s1 + s2)) or ["a"]
    for n in range(max(len(s1), len(s2)), len(s1) + len(s2) + 1):
        for cand in itertools.product(alpha, repeat=n):
            if is_subseq(s1, cand) and is_subseq(s2, cand):
                return n
    return None


# ================================================================================================================
# the transcriptions of hint 3
# ================================================================================================================
B583 = """
n, m = len(word1), len(word2)
dp = [[0] * (m + 1) for _ in range(n + 1)]
for i in range(1, n + 1):
    for j in range(1, m + 1):
        if word1[i - 1] == word2[j - 1]:
            dp[i][j] = dp[i - 1][j - 1] + 1
        else:
            dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
return n + m - 2 * dp[n][m]
"""
tied(583, flatten(B583) + ".")
min_distance = body_fn("min_distance", "word1, word2", B583)

B718 = """
n, m = len(nums1), len(nums2)
dp = [[0] * (m + 1) for _ in range(n + 1)]
best = 0
for i in range(1, n + 1):
    for j in range(1, m + 1):
        if nums1[i - 1] == nums2[j - 1]:
            dp[i][j] = dp[i - 1][j - 1] + 1
            best = max(best, dp[i][j])
return best
"""
tied(718, flatten(B718) + ".")
find_length = body_fn("find_length", "nums1, nums2", B718)

B516 = """
t = s[::-1]
n = len(s)
dp = [[0] * (n + 1) for _ in range(n + 1)]
for i in range(1, n + 1):
    for j in range(1, n + 1):
        if s[i - 1] == t[j - 1]:
            dp[i][j] = dp[i - 1][j - 1] + 1
        else:
            dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
return dp[n][n]
"""
tied(516, flatten(B516) + ".")
lps = body_fn("lps", "s", B516)

B1035 = """
n, m = len(nums1), len(nums2)
dp = [[0] * (m + 1) for _ in range(n + 1)]
for i in range(1, n + 1):
    for j in range(1, m + 1):
        if nums1[i - 1] == nums2[j - 1]:
            dp[i][j] = dp[i - 1][j - 1] + 1
        else:
            dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
return dp[n][m]
"""
tied(1035, flatten(B1035) + ".")
max_uncrossed = body_fn("max_uncrossed", "nums1, nums2", B1035)

B97 = """
n, m = len(s1), len(s2)
if n + m != len(s3): return False
dp = [[False] * (m + 1) for _ in range(n + 1)]
dp[0][0] = True
for i in range(n + 1):
    for j in range(m + 1):
        if i > 0 and dp[i - 1][j] and s1[i - 1] == s3[i + j - 1]:
            dp[i][j] = True
        if j > 0 and dp[i][j - 1] and s2[j - 1] == s3[i + j - 1]:
            dp[i][j] = True
return dp[n][m]
"""
tied(97, flatten(B97) + ".")
is_interleave = body_fn("is_interleave", "s1, s2, s3", B97)

B115 = """
n, m = len(s), len(t)
dp = [[0] * (m + 1) for _ in range(n + 1)]
for i in range(n + 1):
    dp[i][0] = 1
for i in range(1, n + 1):
    for j in range(1, m + 1):
        dp[i][j] = dp[i - 1][j]
        if s[i - 1] == t[j - 1]:
            dp[i][j] += dp[i - 1][j - 1]
return dp[n][m]
"""
tied(115, flatten(B115) + ".")
num_distinct = body_fn("num_distinct", "s, t", B115)

B1092 = """
n, m = len(str1), len(str2)
dp = [[0] * (m + 1) for _ in range(n + 1)]
for i in range(1, n + 1):
    for j in range(1, m + 1):
        if str1[i - 1] == str2[j - 1]:
            dp[i][j] = dp[i - 1][j - 1] + 1
        else:
            dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
out, i, j = [], n, m
while i and j:
    if str1[i - 1] == str2[j - 1]:
        out.append(str1[i - 1])
        i -= 1
        j -= 1
    elif dp[i - 1][j] >= dp[i][j - 1]:
        out.append(str1[i - 1])
        i -= 1
    else:
        out.append(str2[j - 1])
        j -= 1
out.extend(reversed(str1[:i]))
out.extend(reversed(str2[:j]))
return ''.join(reversed(out))
"""
tied(1092, flatten(B1092) + ".")
scs = body_fn("scs", "str1, str2", B1092)

if PRINT:
    sys.exit(0)

# ================================================================================================================
# LeetCode examples (expected outputs from the problem pages; the oracles must agree too)
# ================================================================================================================
for w1, w2, want in [("sea", "eat", 2), ("leetcode", "etco", 4)]:
    example(min_distance(w1, w2) == want == oracle583_bfs(w1, w2) == oracle583_sets(w1, w2), f"583 example {w1!r}, {w2!r} -> {want}")
for a, b, want in [([1, 2, 3, 2, 1], [3, 2, 1, 4, 7], 3), ([0, 0, 0, 0, 0], [0, 0, 0, 0, 0], 5)]:
    example(find_length(a, b) == want == oracle718(a, b), f"718 example {a}, {b} -> {want}")
for s, want in [("bbbab", 4), ("cbbd", 2)]:
    example(lps(s) == want == oracle516(s), f"516 example {s!r} -> {want}")
for a, b, want in [([1, 4, 2], [1, 2, 4], 2), ([2, 5, 1, 2, 5], [10, 5, 2, 1, 5, 2], 3), ([1, 3, 7, 1, 7, 5], [1, 9, 2, 5, 1], 2)]:
    example(max_uncrossed(a, b) == want == oracle1035(a, b), f"1035 example {a}, {b} -> {want}")
for s1, s2, s3, want in [("aabcc", "dbbca", "aadbbcbcac", True), ("aabcc", "dbbca", "aadbbbaccc", False), ("", "", "", True)]:
    example(is_interleave(s1, s2, s3) == want == oracle97(s1, s2, s3), f"97 example {s1!r}, {s2!r}, {s3!r} -> {want}")
for s, t, want in [("rabbbit", "rabbit", 3), ("babgbag", "bag", 5)]:
    example(num_distinct(s, t) == want == oracle115(s, t), f"115 example {s!r}, {t!r} -> {want}")
for s1, s2, shown in [("abac", "cab", "cabac"), ("aaaaaaaa", "aaaaaaaa", "aaaaaaaa")]:
    got = scs(s1, s2)
    best = oracle1092_len(s1, s2)
    example(is_subseq(s1, got) and is_subseq(s2, got) and len(got) == best == len(shown) and is_subseq(s1, shown) and is_subseq(s2, shown), f"1092 example {s1!r}, {s2!r} -> {got!r} (the page shows {shown!r}; any shortest answer is accepted)")

# ================================================================================================================
# random tests
# ================================================================================================================
rng = random.Random(16)
counts = {}


def rs(lo, hi, alpha):
    return "".join(rng.choice(alpha) for _ in range(rng.randint(lo, hi)))


n_t = 0
for _ in range(1500):
    w1, w2 = rs(1, 5, rng.choice(("ab", "abc", "abcd"))), rs(1, 5, rng.choice(("ab", "abc", "abcd")))
    want = oracle583_bfs(w1, w2)
    n_t += 1
    check(min_distance(w1, w2) == want == oracle583_sets(w1, w2), f"583 random {w1!r}, {w2!r} -> {want}")
counts[583] = f"{n_t} word pairs, BFS over deletions + subsequence sets"

n_t = n_zero = 0
for _ in range(2000):
    a = [rng.randint(0, rng.choice((1, 2, 3))) for _ in range(rng.randint(1, 8))]
    b = [rng.randint(0, rng.choice((1, 2, 3))) for _ in range(rng.randint(1, 8))]
    want = oracle718(a, b)
    n_t += 1
    n_zero += want == 0
    check(find_length(a, b) == want, f"718 random {a}, {b} -> {want}")
check(n_zero >= 20, f"718: arrays with nothing in common covered ({n_zero})")
counts[718] = f"{n_t} array pairs ({n_zero} share nothing), every start pair"

n_t = 0
for _ in range(1500):
    s = rs(1, 10, rng.choice(("ab", "abc", "abcd")))
    n_t += 1
    check(lps(s) == oracle516(s), f"516 random {s!r} -> {oracle516(s)}")
counts[516] = f"{n_t} strings, every subsequence"

n_t = 0
for _ in range(1500):
    a = [rng.randint(1, rng.choice((2, 3, 5))) for _ in range(rng.randint(1, 7))]
    b = [rng.randint(1, rng.choice((2, 3, 5))) for _ in range(rng.randint(1, 7))]
    n_t += 1
    check(max_uncrossed(a, b) == oracle1035(a, b), f"1035 random {a}, {b} -> {oracle1035(a, b)}")
counts[1035] = f"{n_t} row pairs, every set of uncrossed lines"

n_t = n_true = 0
for _ in range(2500):
    s1, s2 = rs(0, 4, "ab"), rs(0, 4, "ab")
    if rng.random() < 0.6:  # build a real interleaving, then sometimes break one letter
        s3, p1, p2 = "", 0, 0
        while p1 < len(s1) or p2 < len(s2):
            if p2 >= len(s2) or (p1 < len(s1) and rng.random() < 0.5):
                s3, p1 = s3 + s1[p1], p1 + 1
            else:
                s3, p2 = s3 + s2[p2], p2 + 1
        if s3 and rng.random() < 0.3:
            k = rng.randrange(len(s3))
            s3 = s3[:k] + ("a" if s3[k] == "b" else "b") + s3[k + 1 :]
    else:
        s3 = rs(0, 8, "ab")
    want = oracle97(s1, s2, s3)
    n_t += 1
    n_true += want
    check(is_interleave(s1, s2, s3) == want, f"97 random {s1!r}, {s2!r}, {s3!r} -> {want}")
check(n_true >= 500 and n_t - n_true >= 500, f"97: both answers covered ({n_true} true, {n_t - n_true} false)")
counts[97] = f"{n_t} triples ({n_true} true), every split of s3"

n_t = n_zero = 0
for _ in range(2000):
    s = rs(1, 9, rng.choice(("ab", "abc")))
    if rng.random() < 0.5:  # half the time t is one of s's own subsequences, so the count is at least 1
        keep = sorted(rng.sample(range(len(s)), rng.randint(1, min(4, len(s)))))
        t = "".join(s[p] for p in keep)
    else:
        t = rs(1, 4, rng.choice(("ab", "abc")))
    want = oracle115(s, t)
    n_t += 1
    n_zero += want == 0
    check(num_distinct(s, t) == want, f"115 random {s!r}, {t!r} -> {want}")
check(n_zero >= 100 and n_t - n_zero >= 1000, f"115: zero and non-zero counts covered ({n_zero} zero)")
counts[115] = f"{n_t} pairs ({n_zero} with 0 ways), every set of positions"

n_t = 0
for _ in range(1200):
    s1, s2 = rs(1, 4, rng.choice(("ab", "abc"))), rs(1, 4, rng.choice(("ab", "abc")))
    got = scs(s1, s2)
    best = oracle1092_len(s1, s2)
    n_t += 1
    check(is_subseq(s1, got) and is_subseq(s2, got) and len(got) == best, f"1092 random {s1!r}, {s2!r} -> {got!r} (shortest {best})")
counts[1092] = f"{n_t} pairs, every string shortest first"

print(f"{EX} LeetCode examples; random tests: {counts}")
if FAILS:
    print(f"{len(FAILS)} FAILED")
    sys.exit(1)
print("ALL OK")
