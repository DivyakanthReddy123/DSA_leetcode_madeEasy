#!/usr/bin/env python3
"""Check the hint-3 near-solutions of the knapsack and interval-DP problems added with S02 · E17 (site/data/problems.js).

    .venv\\Scripts\\python.exe -I tools\\check_hints_ep17.py            # check
    .venv\\Scripts\\python.exe -I tools\\check_hints_ep17.py --print    # print each transcription, flattened

For each problem (377, 474, 1049, 879, 312, 1547, 486):
  1. the hint-3 text is read from site/data/problems.js (via node) and compared with a Python transcription of it
     (the transcription's lines, flattened with "; " -- " " after a line ending in ":" -- must reproduce the hint exactly);
  2. the transcription runs on the LeetCode examples (expected outputs from the problem pages; the independent
     oracles must agree with them too) and on >= 1,000 random small inputs against oracles that never build a table:
       377   plain recursion without memo: every ordered sequence of the numbers that adds up to the target;
       474   every subset of the strings;
       1049  the smashing game itself: plain recursion over every pair of stones to smash next, no memo;
       879   every subset of the crimes;
       312   every burst order of the balloons;
       1547  every order of the cuts (each cut costs the length of the piece it splits);
       486   plain minimax recursion without memo: both players try both ends, and player 1's final score is compared.
Exit code 1 on any failure; prints ALL OK otherwise.
"""
import itertools
import json
import random
import subprocess
import sys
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
IDS = (377, 474, 1049, 879, 312, 1547, 486)
KNAP = (377, 474, 1049, 879)
H3 = {pid: BANK[pid]["hints"][2] for pid in IDS if pid in BANK}
if not PRINT:
    check(len(H3) == len(IDS), "all 7 knapsack / interval problems are in the bank")
    for pid in H3:
        p = BANK[pid]
        pre = "Knapsack" if pid in KNAP else "Interval DP"
        check(p["topic"] == "dp" and p.get("episode") == "ep17" and len(p["hints"]) == 3 and p["pattern"].startswith(pre) and p["slug"] and p["hook"] and p["insight"],
              f"#{pid}: dp / ep17 / 3 hints / a {pre}… pattern / slug, hook, insight")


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
def oracle377(nums, target):
    """ordered sequences (repeats allowed) that add up to target: plain recursion, no memo"""
    if target == 0:
        return 1
    return sum(oracle377(nums, target - x) for x in nums if x <= target)


def oracle474(strs, m, n):
    best = 0
    for k in range(len(strs) + 1):
        for keep in itertools.combinations(range(len(strs)), k):
            if sum(strs[i].count("0") for i in keep) <= m and sum(strs[i].count("1") for i in keep) <= n:
                best = max(best, k)
    return best


def oracle1049(stones):
    """play the game: smash every possible pair next (plain recursion, no memo); the smallest last weight"""
    if len(stones) <= 1:
        return stones[0] if stones else 0
    best = None
    for a in range(len(stones)):
        for b in range(a + 1, len(stones)):
            rest = [stones[k] for k in range(len(stones)) if k not in (a, b)]
            d = abs(stones[a] - stones[b])
            v = oracle1049(rest + [d] if d else rest)
            best = v if best is None else min(best, v)
    return best


def oracle879(n, min_profit, group, profit):
    cnt = 0
    for k in range(len(group) + 1):
        for keep in itertools.combinations(range(len(group)), k):
            if sum(group[i] for i in keep) <= n and sum(profit[i] for i in keep) >= min_profit:
                cnt += 1
    return cnt % (10**9 + 7)


def oracle312(nums):
    best = 0
    for order in itertools.permutations(range(len(nums))):
        alive, coins = list(range(len(nums))), 0
        for k in order:
            q = alive.index(k)
            left = nums[alive[q - 1]] if q > 0 else 1
            right = nums[alive[q + 1]] if q + 1 < len(alive) else 1
            coins += left * nums[k] * right
            alive.pop(q)
        best = max(best, coins)
    return best


def oracle1547(n, cuts):
    """every order of the cuts; a cut costs the length of the piece that contains it"""
    best = None
    for order in itertools.permutations(cuts):
        pieces, cost = [(0, n)], 0
        for x in order:
            for q, (lo, hi) in enumerate(pieces):
                if lo < x < hi:
                    cost += hi - lo
                    pieces[q : q + 1] = [(lo, x), (x, hi)]
                    break
        best = cost if best is None else min(best, cost)
    return best


def oracle486(nums):
    """both players play perfectly (plain minimax, no memo); True if player 1's final score >= player 2's"""
    def play(i, j, turn):
        # returns (score of player 1, score of player 2) under best play from nums[i..j]
        if i > j:
            return (0, 0)
        a1, a2 = play(i + 1, j, 1 - turn)
        b1, b2 = play(i, j - 1, 1 - turn)
        if turn == 0:  # player 1 maximises own score minus the opponent's
            left = (a1 + nums[i], a2)
            right = (b1 + nums[j], b2)
            return left if left[0] - left[1] >= right[0] - right[1] else right
        left = (a1, a2 + nums[i])
        right = (b1, b2 + nums[j])
        return left if left[1] - left[0] >= right[1] - right[0] else right

    s1, s2 = play(0, len(nums) - 1, 0)
    return s1 >= s2


# ================================================================================================================
# the transcriptions of hint 3
# ================================================================================================================
B377 = """
dp = [1] + [0] * target
for a in range(1, target + 1):
    for x in nums:
        if x <= a:
            dp[a] += dp[a - x]
return dp[target]
"""
tied(377, flatten(B377) + ".")
combination_sum4 = body_fn("combination_sum4", "nums, target", B377)

B474 = """
dp = [[0] * (n + 1) for _ in range(m + 1)]
for s in strs:
    zc, oc = s.count('0'), s.count('1')
    for z in range(m, zc - 1, -1):
        for o in range(n, oc - 1, -1):
            dp[z][o] = max(dp[z][o], dp[z - zc][o - oc] + 1)
return dp[m][n]
"""
tied(474, flatten(B474) + ".")
find_max_form = body_fn("find_max_form", "strs, m, n", B474)

B1049 = """
total = sum(stones)
half = total // 2
ok = [True] + [False] * half
for x in stones:
    for c in range(half, x - 1, -1):
        if ok[c - x]:
            ok[c] = True
best = max(c for c in range(half + 1) if ok[c])
return total - 2 * best
"""
tied(1049, flatten(B1049) + ".")
last_stone_weight_ii = body_fn("last_stone_weight_ii", "stones", B1049)

B879 = """
MOD = 10**9 + 7
dp = [[0] * (minProfit + 1) for _ in range(n + 1)]
dp[0][0] = 1
for gi, pi in zip(group, profit):
    for g in range(n, gi - 1, -1):
        for p in range(minProfit + 1):
            dp[g][p] = (dp[g][p] + dp[g - gi][max(0, p - pi)]) % MOD
return sum(dp[g][minProfit] for g in range(n + 1)) % MOD
"""
tied(879, flatten(B879) + ".")
profitable_schemes = body_fn("profitable_schemes", "n, minProfit, group, profit", B879)

B312 = """
p = [1] + nums + [1]
n = len(p)
dp = [[0] * n for _ in range(n)]
for length in range(2, n):
    for i in range(n - length):
        j = i + length
        for k in range(i + 1, j):
            dp[i][j] = max(dp[i][j], dp[i][k] + p[i] * p[k] * p[j] + dp[k][j])
return dp[0][n - 1]
"""
tied(312, flatten(B312) + ".")
max_coins = body_fn("max_coins", "nums", B312)

B1547 = """
c = [0] + sorted(cuts) + [n]
m = len(c)
dp = [[0] * m for _ in range(m)]
for length in range(2, m):
    for i in range(m - length):
        j = i + length
        dp[i][j] = c[j] - c[i] + min(dp[i][k] + dp[k][j] for k in range(i + 1, j))
return dp[0][m - 1]
"""
tied(1547, flatten(B1547) + ".")
min_cost = body_fn("min_cost", "n, cuts", B1547)

B486 = """
n = len(nums)
dp = [[0] * n for _ in range(n)]
for i in range(n):
    dp[i][i] = nums[i]
for length in range(2, n + 1):
    for i in range(n - length + 1):
        j = i + length - 1
        dp[i][j] = max(nums[i] - dp[i + 1][j], nums[j] - dp[i][j - 1])
return dp[0][n - 1] >= 0
"""
tied(486, flatten(B486) + ".")
predict_the_winner = body_fn("predict_the_winner", "nums", B486)

if PRINT:
    sys.exit(0)

# ================================================================================================================
# LeetCode examples (expected outputs from the problem pages; the oracles must agree too)
# ================================================================================================================
for nums, t, want in [([1, 2, 3], 4, 7), ([9], 3, 0)]:
    example(combination_sum4(nums, t) == want == oracle377(nums, t), f"377 example {nums}, {t} -> {want}")
for strs, m, n, want in [(["10", "0001", "111001", "1", "0"], 5, 3, 4), (["10", "0", "1"], 1, 1, 2)]:
    example(find_max_form(strs, m, n) == want == oracle474(strs, m, n), f"474 example {strs}, {m}, {n} -> {want}")
for stones, want in [([2, 7, 4, 1, 8, 1], 1), ([31, 26, 33, 21, 40], 5)]:
    example(last_stone_weight_ii(stones) == want == oracle1049(stones), f"1049 example {stones} -> {want}")
for n, mp, g, p, want in [(5, 3, [2, 2], [2, 3], 2), (10, 5, [2, 3, 5], [6, 7, 8], 7)]:
    example(profitable_schemes(n, mp, g, p) == want == oracle879(n, mp, g, p), f"879 example n={n}, minProfit={mp}, {g}, {p} -> {want}")
for nums, want in [([3, 1, 5, 8], 167), ([1, 5], 10)]:
    example(max_coins(nums) == want == oracle312(nums), f"312 example {nums} -> {want}")
for n, cuts, want in [(7, [1, 3, 4, 5], 16), (9, [5, 6, 1, 4, 2], 22)]:
    example(min_cost(n, cuts) == want == oracle1547(n, cuts), f"1547 example n={n}, {cuts} -> {want}")
for nums, want in [([1, 5, 2], False), ([1, 5, 233, 7], True)]:
    example(predict_the_winner(nums) == want == oracle486(nums), f"486 example {nums} -> {want}")

# ================================================================================================================
# random tests
# ================================================================================================================
rng = random.Random(17)
counts = {}

n_t = n_zero = 0
for _ in range(1500):
    nums = sorted(rng.sample(range(1, 8), rng.randint(1, 4)))
    t = rng.randint(1, 14)
    want = oracle377(nums, t)
    n_t += 1
    n_zero += want == 0
    check(combination_sum4(nums, t) == want, f"377 random {nums}, {t} -> {want}")
check(n_zero >= 50 and n_t - n_zero >= 1000, f"377: zero and non-zero counts covered ({n_zero} zero)")
counts[377] = f"{n_t} cases ({n_zero} with 0 ways), every ordered sequence"

n_t = 0
for _ in range(1500):
    strs = ["".join(rng.choice("01") for _ in range(rng.randint(1, 5))) for _ in range(rng.randint(1, 7))]
    m, n = rng.randint(0, 6), rng.randint(0, 6)
    n_t += 1
    check(find_max_form(strs, m, n) == oracle474(strs, m, n), f"474 random {strs}, {m}, {n} -> {oracle474(strs, m, n)}")
counts[474] = f"{n_t} cases, every subset of the strings"

n_t = 0
for _ in range(1200):
    stones = [rng.randint(1, rng.choice((5, 12, 40))) for _ in range(rng.randint(1, 6))]
    n_t += 1
    check(last_stone_weight_ii(stones) == oracle1049(stones), f"1049 random {stones} -> {oracle1049(stones)}")
counts[1049] = f"{n_t} piles, every smashing order"

n_t = n_zero = 0
for _ in range(1500):
    k = rng.randint(1, 8)
    group = [rng.randint(1, 5) for _ in range(k)]
    profit = [rng.randint(0, 6) for _ in range(k)]
    n, mp = rng.randint(1, 12), rng.randint(0, 12)
    want = oracle879(n, mp, group, profit)
    n_t += 1
    n_zero += want == 0
    check(profitable_schemes(n, mp, group, profit) == want, f"879 random n={n}, minProfit={mp}, {group}, {profit} -> {want}")
check(n_zero >= 50 and n_t - n_zero >= 800, f"879: zero and non-zero counts covered ({n_zero} zero)")
counts[879] = f"{n_t} cases ({n_zero} with 0 schemes), every subset of the crimes"

n_t = 0
for _ in range(1200):
    nums = [rng.randint(0, rng.choice((3, 9, 100))) for _ in range(rng.randint(1, 6))]
    n_t += 1
    check(max_coins(nums) == oracle312(nums), f"312 random {nums} -> {oracle312(nums)}")
counts[312] = f"{n_t} rows, every burst order"

n_t = 0
for _ in range(1200):
    n = rng.randint(2, 20)
    cuts = rng.sample(range(1, n), min(n - 1, rng.randint(1, 6)))
    n_t += 1
    check(min_cost(n, cuts) == oracle1547(n, cuts), f"1547 random n={n}, {cuts} -> {oracle1547(n, cuts)}")
counts[1547] = f"{n_t} sticks, every cut order"

n_t = n_true = 0
for _ in range(1500):
    nums = [rng.randint(0, rng.choice((5, 20, 100))) for _ in range(rng.randint(1, 10))]
    want = oracle486(nums)
    n_t += 1
    n_true += want
    check(predict_the_winner(nums) == want, f"486 random {nums} -> {want}")
check(n_true >= 300 and n_t - n_true >= 300, f"486: both answers covered ({n_true} true, {n_t - n_true} false)")
counts[486] = f"{n_t} games ({n_true} player-1 wins), plain minimax"

print(f"{EX} LeetCode examples; random tests: {counts}")
if FAILS:
    print(f"{len(FAILS)} FAILED")
    sys.exit(1)
print("ALL OK")
