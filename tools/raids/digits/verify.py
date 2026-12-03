#!/usr/bin/env python3
"""Verify site/data/raids/digits.js -- BOSS RAID "THE ODOMETER" (AtCoder EDPC S "Digit Sum").

Reads the SHIPPED .js file (strict JSON after `OPT_DATA.raids["digits"] = `), then:
  1. validates it against site/data/raids/SCHEMA.md (fields, types, limits),
  2. runs every rung `code` and the boss `final.code` against brute force / independent methods
     on hundreds of random inputs,
  3. recomputes every check answer (number, table, mcq),
  4. re-runs every boss example and test in a fresh Python process (default limits) and confirms each
     test with at least one independent method; times the biggest one,
  5. re-derives the numbers quoted in the texts (examples, explanations, hints, pitfalls, wall),
  6. validates the rung task (starter runs; tests match the reference),
  7. with --online: re-checks the facts that come from the web (task page, AtCoder Problems model,
     Codeforces ratings, LeetCode practice links).

Exit code 0 = everything passed. Any mismatch is printed and the exit code is 1.

    python tools/raids/digits/verify.py [--online]
"""
import contextlib
import io
import itertools
import json
import math
import random
import re
import shutil
import subprocess
import sys
import time
from collections import Counter
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):  # Windows consoles default to cp1252; the texts use ≤, ≡, →
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parents[3]
JS_PATH = ROOT / "site" / "data" / "raids" / "digits.js"
if "--js" in sys.argv:  # verify another copy (used to prove the verifier catches corrupted data)
    JS_PATH = Path(sys.argv[sys.argv.index("--js") + 1]).resolve()
MOD = 10**9 + 7
PREFIX = 'OPT_DATA.raids["digits"] = '

FAILS = []
PASSES = Counter()


def ok(cond, what):
    if cond:
        PASSES["checks"] += 1
    else:
        FAILS.append(what)
        print("  FAIL:", what)
    return cond


def section(title):
    print(f"\n== {title}")


# ==================================================================================================
# 0. Load the shipped file
# ==================================================================================================
def load():
    text = JS_PATH.read_text(encoding="utf-8")
    ok(text.count(PREFIX) == 1, "file contains exactly one `OPT_DATA.raids[\"digits\"] = `")
    ok("window.OPT_DATA = window.OPT_DATA || {};" in text, "file initialises window.OPT_DATA")
    ok("OPT_DATA.raids = OPT_DATA.raids || {};" in text, "file initialises OPT_DATA.raids")
    ok(text.lstrip().startswith("/* BOSS RAID: Digit Sum"), "file starts with the BOSS RAID header comment")
    body = text[text.index(PREFIX) + len(PREFIX):].strip()
    ok(body.endswith(";"), "assignment ends with ';'")
    raid = json.loads(body[:-1])  # strict JSON: raises on anything that isn't
    return text, raid


# ==================================================================================================
# 1. Schema (SCHEMA.md) -- fields, types, limits
# ==================================================================================================
def words(s):
    return len(s.split())


def schema(raid, text):
    section("schema")
    top = {"id", "order", "codename", "topic", "tagline", "boss", "rungs", "final"}
    ok(set(raid) == top, f"top-level keys exactly {sorted(top)} (got {sorted(raid)})")
    ok(raid["id"] == "digits" and re.fullmatch(r"[a-z0-9-]+", raid["id"]) is not None, "id == 'digits', [a-z0-9-]")
    ok(raid["order"] == 2, "order == 2")
    cn = raid["codename"]
    ok(len(cn) <= 18 and cn == cn.upper(), f"codename ≤ 18 chars and uppercase ({cn!r})")
    ok(raid["topic"] in {"recursion", "backtracking", "dp", "greedy", "trees", "foundations"}, "topic is an OPT.TOPICS id")
    ok(raid["topic"] == "dp", "topic == dp")
    ok(len(raid["tagline"]) <= 90, f"tagline ≤ 90 chars ({len(raid['tagline'])})")

    b = raid["boss"]
    bkeys = {"title", "source", "ref", "url", "rating", "ratingNote", "tags", "story", "io", "constraints",
             "examples", "wall", "pretest", "ratingIsEstimate"}
    ok(set(b) == bkeys, f"boss keys exactly {sorted(bkeys)} (got {sorted(b)})")
    ok(b["source"] in {"Codeforces", "AtCoder"}, "boss.source is Codeforces|AtCoder")
    ok(isinstance(b["rating"], int), "boss.rating is a number")
    ok(b["url"] == "https://atcoder.jp/contests/dp/tasks/dp_s", "boss.url is the official task page")
    ok(b["title"] == "Digit Sum" and b["ref"] == "EDPC S", "boss title/ref")
    ok("not an official rating" in b["ratingNote"] and "no" in b["ratingNote"], "ratingNote says it's an estimate")
    ok(b.get("ratingIsEstimate") is True, "boss.ratingIsEstimate is true (the UI shows the rating as an estimate)")
    ok(isinstance(b["tags"], list) and all(isinstance(t, str) for t in b["tags"]), "boss.tags: string[]")
    ok(words(b["story"]) <= 130, f"story ≤ 130 words ({words(b['story'])})")
    ok(words(b["io"]) <= 60, f"io ≤ 60 words ({words(b['io'])})")
    ok(words(b["wall"]) <= 70, f"wall ≤ 70 words ({words(b['wall'])})")
    ok(isinstance(b["constraints"], list) and all(isinstance(c, str) for c in b["constraints"]), "constraints: string[]")
    for i, ex in enumerate(b["examples"]):
        ok(set(ex) == {"input", "output", "why"}, f"boss.examples[{i}] keys")
    ok(len(b["examples"]) >= 1, "at least one boss example")
    pt = b["pretest"]
    ok(set(pt) == {"prompt", "options", "reveal"} and 2 <= len(pt["options"]) <= 5, "pretest keys / 2-5 options")

    rungs = raid["rungs"]
    ok(4 <= len(rungs) <= 6, f"4-6 rungs ({len(rungs)})")
    ids = [r["id"] for r in rungs]
    ok(len(set(ids)) == len(ids), "rung ids unique")
    tasks = 0
    req = {"id", "title", "idea", "problem", "explain", "example", "code", "check", "hints", "xp"}
    opt = {"practice", "task"}
    for r in rungs:
        rid = r["id"]
        ok(req <= set(r) <= req | opt, f"{rid}: keys {sorted(r)}")
        ok(len(r["title"]) <= 32, f"{rid}: title ≤ 32 chars ({len(r['title'])})")
        ok(r["idea"].count(". ") == 0 and r["idea"].endswith("."), f"{rid}: idea is one sentence")
        ok(words(r["problem"]) <= 90, f"{rid}: problem ≤ 90 words ({words(r['problem'])})")
        ex = r["explain"]
        ok(1 <= len(ex) <= 3, f"{rid}: explain has 1-3 paragraphs")
        ok(sum(words(p) for p in ex) <= 130, f"{rid}: explain ≤ 130 words ({sum(words(p) for p in ex)})")
        ok(set(r["example"]) == {"caption", "steps"}, f"{rid}: example keys")
        ok(3 <= len(r["example"]["steps"]) <= 7, f"{rid}: 3-7 example steps")
        code_lines = r["code"].rstrip("\n").split("\n")
        ok(len(code_lines) <= 25, f"{rid}: code ≤ 25 lines ({len(code_lines)})")
        ok(r["code"].isascii(), f"{rid}: code is ASCII")
        ok(len(r["hints"]) == 3, f"{rid}: exactly 3 hints")
        ok(isinstance(r["xp"], int) and 30 <= r["xp"] <= 60, f"{rid}: xp 30-60")
        if r.get("practice") is not None:
            p = r["practice"]
            ok(set(p) == {"label", "url"} and p["url"].startswith("https://leetcode.com/problems/"),
               f"{rid}: practice {{label, url}}")
        if r.get("task") is not None:
            tasks += 1
            t = r["task"]
            ok(set(t) == {"prompt", "starter", "tests"}, f"{rid}: task keys")
            ok(all(set(x) == {"input", "output"} for x in t["tests"]), f"{rid}: task tests {{input, output}}")
        c = r["check"]
        ctype = c.get("type")
        base = {"type", "prompt", "explain"}
        extra = {"mcq": {"options", "answer"}, "number": {"answer"}, "table": {"rows", "cols", "cells", "answer"},
                 "order": {"lines"}, "line": {"code", "accept"}}
        ok(ctype in extra, f"{rid}: check type known ({ctype})")
        allowed = base | extra.get(ctype, set()) | {"code"} | ({"distractors"} if ctype == "order" else set())
        ok(base | extra.get(ctype, set()) <= set(c) <= allowed, f"{rid}: check keys {sorted(c)}")
        ok(words(c["explain"]) <= 70, f"{rid}: check explain ≤ 70 words ({words(c['explain'])})")
        if ctype == "mcq":
            ok(2 <= len(c["options"]) <= 5 and 0 <= c["answer"] < len(c["options"]), f"{rid}: mcq shape")
        if ctype == "number":
            ok(isinstance(c["answer"], str), f"{rid}: number answer is a string")
        if ctype == "table":
            R, C = len(c["rows"]), len(c["cols"])
            ok(len(c["cells"]) == R and len(c["answer"]) == R, f"{rid}: table rows match")
            ok(all(len(row) == C for row in c["cells"] + c["answer"]), f"{rid}: table cols match")
            blanks = 0
            for i in range(R):
                for j in range(C):
                    cell = c["cells"][i][j]
                    ok(isinstance(c["answer"][i][j], str), f"{rid}: answer[{i}][{j}] is a string")
                    if cell is None:
                        blanks += 1
                    else:
                        ok(cell == c["answer"][i][j], f"{rid}: given cell [{i}][{j}] equals the answer")
            ok(blanks >= 1, f"{rid}: table has blanks")
    ok(tasks <= 2, f"at most 2 tasks ({tasks})")

    f = raid["final"]
    fkeys = {"assemble", "labels", "code", "complexity", "pitfalls", "tests", "xp"}
    ok(set(f) == fkeys, f"final keys exactly {sorted(fkeys)} (got {sorted(f)})")
    ok(sum(words(p) for p in f["assemble"]) <= 120, f"assemble ≤ 120 words ({sum(words(p) for p in f['assemble'])})")
    ok(2 <= len(f["pitfalls"]) <= 4, "2-4 pitfalls")
    ok(len(f["tests"]) >= 12, f"≥ 12 boss tests ({len(f['tests'])})")
    ok(all(set(t) == {"input", "output", "name"} for t in f["tests"]), "boss tests {input, output, name}")
    ok(f["code"].isascii(), "final code is ASCII")
    n_lines = len(f["code"].rstrip("\n").split("\n"))
    last_end = 0
    for lab in f["labels"]:
        ok(set(lab) == {"rung", "lines", "note"}, "label keys")
        ok(lab["rung"] in ids, f"label rung {lab['rung']} exists")
        a, z = lab["lines"]
        ok(1 <= a <= z <= n_lines, f"label lines {a}-{z} inside the final code (1-{n_lines})")
        ok(a > last_end, f"labels sorted and non-overlapping ({a}-{z})")
        last_end = z
    ok(isinstance(f["xp"], int), "final xp is a number")
    size = len(text.encode("utf-8"))
    ok(size <= 120 * 1024, f"whole raid file ≤ 120 KB ({size:,} bytes)")
    print(f"  file size {size:,} bytes; {len(rungs)} rungs; {len(f['tests'])} tests; {tasks} task(s)")


# ==================================================================================================
# 2. Brute force and independent methods (none of them share code with the shipped solutions)
# ==================================================================================================
DS_MAX = 200_000
DS = [0] * (DS_MAX + 1)
for _x in range(1, DS_MAX + 1):
    DS[_x] = DS[_x // 10] + _x % 10


def ds(x):
    return DS[x] if x <= DS_MAX else sum(map(int, str(x)))


@contextlib.contextmanager
def unlimited_ints():
    old = sys.get_int_max_str_digits()
    sys.set_int_max_str_digits(0)
    try:
        yield
    finally:
        sys.set_int_max_str_digits(old)


# exact distribution of digit sums over all n-digit codes (brute force for n <= 5)
BF_DIST = {n: Counter(sum(t) for t in itertools.product(range(10), repeat=n)) for n in range(0, 6)}


def ie_codes_with_sum(n, S):
    """Inclusion-exclusion: solutions of x1+..+xn = S with 0 <= xi <= 9."""
    if S < 0 or S > 9 * n:
        return 0
    if n == 0:
        return 1 if S == 0 else 0
    total = 0
    for k in range(0, n + 1):
        rest = S - 10 * k
        if rest < 0:
            break
        total += (-1) ** k * math.comb(n, k) * math.comb(rest + n - 1, n - 1)
    return total


# exact polynomial powers (1 + x + ... + x^9)^n for n <= 130 (separate code path from the shipped DP)
POLY = [[1]]
for _n in range(1, 131):
    prev = POLY[-1]
    cur = [0] * (len(prev) + 9)
    for i, c in enumerate(prev):
        for j in range(10):
            cur[i + j] += c
    POLY.append(cur)


def codes_divisible_exact(n, D):
    return sum(c for s, c in enumerate(POLY[n]) if s % D == 0)


def bf_up_to(K, D):
    """Numbers 1..K with digit sum divisible by D, by brute force (K an int <= DS_MAX)."""
    return sum(1 for x in range(1, K + 1) if DS[x] % D == 0)


def decomposition(K, D, mod=None):
    """Independent method: split every x < K by the first position where it drops below K,
    then count the free suffix with a table of suffix counts. Includes K itself, excludes 0."""
    L = len(K)
    suffix = [[0] * D for _ in range(L)]  # suffix[m][r]: m-digit codes with digit sum % D == r
    suffix[0][0] = 1
    for m in range(1, L):
        prev, cur = suffix[m - 1], suffix[m]
        for r, c in enumerate(prev):
            if c:
                for d in range(10):
                    cur[(r + d) % D] += c
        if mod:
            suffix[m] = [v % mod for v in cur]
    total = 0
    pre = 0
    for i, ch in enumerate(K):
        k = ord(ch) - 48
        rest = suffix[L - i - 1]
        for d in range(k):
            total += rest[(-(pre + d)) % D]
        pre = (pre + k) % D
    total += 1 if pre == 0 else 0  # K itself
    total -= 1                      # the zero code
    return total % mod if mod else total


def closed_form(K, D):
    """D in {1, 3, 9}: digit sum and number share their remainder mod 3 and mod 9, so the count is K // D."""
    assert D in (1, 3, 9)
    with unlimited_ints():
        return (int(K) // D) % MOD


def get_func(code, name):
    ns = {"__name__": "rung"}
    exec(compile(code, name, "exec"), ns)
    return ns[name]


def run_program(code, stdin_text):
    """Run a stdin->stdout program in-process (for many small cases)."""
    old_in = sys.stdin
    sys.stdin = io.StringIO(stdin_text)
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            exec(compile(code, "final.py", "exec"), {"__name__": "__main__"})
    finally:
        sys.stdin = old_in
    return out.getvalue()


def timed(code, stdin_text):
    t0 = time.perf_counter()
    run_program(code, stdin_text)
    return time.perf_counter() - t0


def run_fresh(code, stdin_text, timeout=60):
    """Run a program in a fresh CPython (default int-string and recursion limits)."""
    t0 = time.perf_counter()
    p = subprocess.run([sys.executable, "-I", "-c", code], input=stdin_text, capture_output=True,
                       text=True, timeout=timeout)
    return p.stdout, p.stderr, p.returncode, time.perf_counter() - t0


def rand_K(rng, lo_digits, hi_digits):
    n = rng.randint(lo_digits, hi_digits)
    return str(rng.randint(1, 9)) + "".join(rng.choice("0123456789") for _ in range(n - 1))


def rand_D(rng):
    return rng.choice([rng.randint(1, 12), rng.randint(1, 30), rng.randint(1, 100)])


# ==================================================================================================
# 3. Rung code vs brute force
# ==================================================================================================
def rung_codes(raid):
    section("rung code vs brute force / independent methods")
    rng = random.Random(1117)
    R = {r["id"]: r for r in raid["rungs"]}

    # sanity: the independent methods agree with each other first
    for n in range(0, 6):
        for S in range(0, 9 * n + 2):
            ok(ie_codes_with_sum(n, S) == BF_DIST[n][S], f"inclusion-exclusion == brute force (n={n}, S={S})")
    for n in range(0, 131, 7):
        for S in range(0, 9 * n + 1, max(1, n)):
            ok(POLY[n][S] == ie_codes_with_sum(n, S), f"polynomial == inclusion-exclusion (n={n}, S={S})")

    f1 = get_func(R["r1"]["code"], "codes_with_sum")
    bad = 0
    for _ in range(300):
        n, S = rng.randint(0, 5), rng.randint(0, 50)
        bad += f1(n, S) != BF_DIST[n][S]
    for _ in range(300):
        n = rng.randint(1, 50)
        S = rng.randint(0, 9 * n + 5)
        bad += f1(n, S) != ie_codes_with_sum(n, S)
    ok(bad == 0, f"r1 codes_with_sum: 600 random cases ({bad} wrong)")
    PASSES["r1 random"] += 600

    f2 = get_func(R["r2"]["code"], "codes_divisible")
    bad = 0
    for _ in range(300):
        n, D = rng.randint(0, 5), rng.randint(1, 100)
        bad += f2(n, D) != sum(c for s, c in BF_DIST[n].items() if s % D == 0)
    for _ in range(300):
        n, D = rng.randint(1, 60), rng.randint(1, 100)
        bad += f2(n, D) != codes_divisible_exact(n, D)
    ok(bad == 0, f"r2 codes_divisible: 600 random cases ({bad} wrong)")
    PASSES["r2 random"] += 600

    f3 = get_func(R["r3"]["code"], "numbers_divisible")
    bad = 0
    for _ in range(300):
        n, D = rng.randint(1, 5), rng.randint(1, 100)
        brute = sum(1 for x in range(1, 10 ** n) if (DS[x] if x <= DS_MAX else ds(x)) % D == 0)
        bad += f3(n, D) != brute % MOD
    for _ in range(300):
        n, D = rng.randint(1, 130), rng.randint(1, 100)
        bad += f3(n, D) != (codes_divisible_exact(n, D) - 1) % MOD
    # n = 10,000 against closed forms: codes = 10^n / D for D | 10; (10^n - 1) // D + 1 for D in {3, 9}
    n = 10_000
    inv = lambda a: pow(a, MOD - 2, MOD)  # noqa: E731
    p10 = pow(10, n, MOD)
    for D in (1, 2, 5, 10):
        bad += f3(n, D) != (p10 * inv(D) - 1) % MOD
    for D in (3, 9):
        bad += f3(n, D) != ((p10 - 1) * inv(D)) % MOD
    ok(bad == 0, f"r3 numbers_divisible: 606 cases incl. n = 10,000 closed forms ({bad} wrong)")
    PASSES["r3 random"] += 606

    f4 = get_func(R["r4"]["code"], "count_up_to")
    bad = 0
    for _ in range(400):
        K = rng.choice([rng.randint(1, 120), rng.randint(1, 3000), rng.randint(1, 30000)])
        D = rand_D(rng)
        bad += f4(str(K), D) != bf_up_to(K, D)
    for _ in range(200):
        K, D = rand_K(rng, 6, 18), rand_D(rng)
        bad += f4(K, D) != decomposition(K, D)
    ok(bad == 0, f"r4 count_up_to: 600 random cases ({bad} wrong)")
    PASSES["r4 random"] += 600

    # the boss reference vs brute force / independent methods, run as a real stdin->stdout program
    final = raid["final"]["code"]
    bad = 0
    for _ in range(400):
        K = rng.choice([rng.randint(1, 120), rng.randint(1, 3000), rng.randint(1, 30000)])
        D = rand_D(rng)
        bad += run_program(final, f"{K}\n{D}\n") != f"{bf_up_to(K, D) % MOD}\n"
    for _ in range(200):
        K, D = rand_K(rng, 5, 60), rand_D(rng)
        want = decomposition(K, D, MOD)
        bad += want != f4(K, D) % MOD  # exact walk (no modulo inside) agrees too
        bad += run_program(final, f"{K}\n{D}\n") != f"{want}\n"
    for _ in range(60):
        K, D = rand_K(rng, 100, 400), rng.choice([1, 3, 9])
        bad += run_program(final, f"{K}\n{D}\n") != f"{closed_form(K, D)}\n"
    ok(bad == 0, f"boss final.code: 660 random cases ({bad} wrong)")
    PASSES["boss random"] += 660


# ==================================================================================================
# 4. Checks
# ==================================================================================================
def fmt(lst):
    return "[" + ", ".join(str(v) for v in lst) + "]"


def checks(raid):
    section("checks")
    R = {r["id"]: r for r in raid["rungs"]}

    # r1 (number): ways after 2 dials for sums 0..10, then 3-dial codes with sum 10
    c = R["r1"]["check"]
    ways2 = [BF_DIST[2][s] for s in range(11)]
    ok(f"`{fmt(ways2)}`" in c["prompt"], f"r1 check prompt lists ways after 2 dials = {fmt(ways2)}")
    ans = BF_DIST[3][10]
    ok(c["answer"] == str(ans), f"r1 check answer == {ans}")
    terms = [ways2[s] for s in range(10, 0, -1)]
    ok(" + ".join(map(str, terms)) + f" = {sum(terms)}" in c["explain"] and sum(terms) == ans,
       "r1 check explain arithmetic")

    # r2 (table): D = 4, rows 0/1/2 dials
    c = R["r2"]["check"]
    want = [[str(sum(cnt for s, cnt in BF_DIST[n].items() if s % 4 == r)) for r in range(4)] for n in range(3)]
    ok(c["answer"] == want, f"r2 table == brute force {want}")
    ok(c["rows"] == ["0 dials", "1 dial", "2 dials"] and c["cols"] == [f"r = {r}" for r in range(4)],
       "r2 table labels")
    groups = [[d for d in range(10) if d % 4 == r] for r in range(4)]
    ok("0, 4, 8 → r 0; 1, 5, 9 → r 1; 2, 6 → r 2; 3, 7 → r 3" in c["explain"]
       and groups == [[0, 4, 8], [1, 5, 9], [2, 6], [3, 7]], "r2 explain digit groups mod 4")
    one = [len(g) for g in groups]
    parts = [(one[r], sum(1 for d in range(10) if (r + d) % 4 == 0)) for r in range(4)]
    ok(parts == [(3, 3), (3, 2), (2, 2), (2, 3)] and sum(a * b for a, b in parts) == 25 == int(want[2][0]),
       "r2 explain: 3·3 + 3·2 + 2·2 + 2·3 = 25")
    ok("(3·3)" in c["explain"] and "(3·2)" in c["explain"] and "(2·2)" in c["explain"]
       and "(2·3) = 25" in c["explain"] and "the 2-dial row adds up to 100" in c["explain"]
       and sum(map(int, want[2])) == 100, "r2 explain quotes the products and the row total 100")
    ok("3·3 + 3·2 + 2·2 + 2·3" in R["r2"]["hints"][2], "r2 hint 3 products")
    ok("0/4/8" in c["explain"] and "3/7" in c["explain"] and "2/6" in c["explain"] and "1/5/9" in c["explain"]
       and [[d for d in range(10) if (r + d) % 4 == 0] for r in range(4)] == [[0, 4, 8], [3, 7], [2, 6], [1, 5, 9]],
       "r2 explain: digits that reach remainder 0 from each r")

    # r3 (mcq): exactly one option is right for every possible reduced value
    c = R["r3"]["check"]
    correct = []
    samples = [0, 1, 2, 5, MOD - 1, MOD - 2] + [random.Random(7).randrange(MOD) for _ in range(50)]
    for i, opt in enumerate(c["options"]):
        expr = opt.replace("return ", "", 1)
        good = all(eval(expr, {"MOD": MOD, "abs": abs}, {"ways": [w]}) == (w - 1) % MOD for w in samples)
        if good:
            correct.append(i)
    ok(correct == [c["answer"]], f"r3 mcq: only option {c['answer']} is always right (found {correct})")
    ok(eval("(0 - 1) % MOD", {"MOD": MOD}) == 1_000_000_006 and "1,000,000,006" in c["explain"],
       "r3 explain: -1 % MOD == 1,000,000,006")
    ok(eval("0 % MOD - 1", {"MOD": MOD}) == -1 and abs(0 - 1) == 1, "r3 hint 3 facts")

    # r4 (table): walk K = 25, D = 4 -- checked against explicit enumeration of prefixes
    c = R["r4"]["check"]
    rows = prefix_rows("25", 4)
    want = [["0", "0", "0", "0", "0"]] + [[*map(str, free), str(tight)] for free, tight in rows]
    ok(c["answer"] == want, f"r4 table == prefix enumeration {want}")
    grow = grown_free("25", 4, 1)          # free prefixes after digit 1, each extended by any digit
    drops = [(ds(2) + d) % 4 for d in range(5)]
    add = [drops.count(r) for r in range(4)]
    ok(f"free `{fmt(rows[0][0])}`" in c["explain"] and f"`tight = {rows[0][1]}`" in c["explain"],
       "r4 explain: state after digit 2")
    ok(fmt(grow) in c["explain"] and f"+ `{fmt(add)}`" in c["explain"] and fmt(rows[1][0]) in c["explain"]
       and [g + a for g, a in zip(grow, add)] == rows[1][0], "r4 explain: digit 5 arithmetic")
    ok(f"7 % 4 = {(2 + 5) % 4}" in c["explain"] and rows[1][1] == 3, "r4 explain: tight after 5")
    walk_count = rows[1][0][0] + (1 if rows[1][1] == 0 else 0)
    hits = [x for x in range(1, 26) if ds(x) % 4 == 0]
    ok(f"Count = {rows[1][0][0]} + 0, minus the zero code: {walk_count - 1}" in c["explain"]
       and walk_count - 1 == len(hits) and f"({', '.join(map(str, hits))})" in c["explain"],
       f"r4 explain: final count {len(hits)} {hits}")
    h = R["r4"]["hints"]
    ok(fmt(rows[0][0]) in h[2] and fmt(grow) in h[2]
       and "remainders " + ", ".join(map(str, drops)) in h[2], "r4 hint 3 numbers")


def prefix_rows(K, D):
    """For each i: (counts by digit-sum remainder of all i-digit prefixes strictly below K[:i], remainder of K[:i])."""
    rows = []
    for i in range(1, len(K) + 1):
        bound = int(K[:i])
        free = [0] * D
        for p in range(bound):
            free[ds(p) % D] += 1
        rows.append((free, ds(bound) % D))
    return rows


def grown_free(K, D, i):
    """Counts by remainder of the free prefixes of length i, each extended by any digit
    (= all (i+1)-digit prefixes below K[:i] * 10)."""
    free = [0] * D
    for p in range(int(K[:i]) * 10):
        free[ds(p) % D] += 1
    return free


# ==================================================================================================
# 5. Boss examples and tests
# ==================================================================================================
OFFICIAL_SAMPLES = {("30", "4"), ("1000000009", "1"), ("98765432109876543210", "58")}


def boss(raid):
    section("boss examples and tests (fresh CPython process each, default limits)")
    final = raid["final"]["code"]
    b = raid["boss"]
    f4 = get_func(next(r for r in raid["rungs"] if r["id"] == "r4")["code"], "count_up_to")

    for ex in b["examples"]:
        out, err, rc, _ = run_fresh(final, ex["input"])
        ok(rc == 0 and out == ex["output"], f"example {ex['input']!r} -> {ex['output']!r} (got {out!r} {err[-200:]})")
        K, D = ex["input"].split()
        ok((K, D) not in OFFICIAL_SAMPLES, f"example {K}/{D} is not an official sample")
        if int(K) <= DS_MAX:
            ok(ex["output"] == f"{bf_up_to(int(K), int(D)) % MOD}\n", f"example {K}/{D} brute force")
    # numbers quoted in the example explanations
    e0, e1, e2 = b["examples"]
    hits = [x for x in range(1, 26) if ds(x) % 5 == 0]
    ok(e0["input"] == "25\n5\n" and hits == [5, 14, 19, 23]
       and "5, 14, 19 and 23: digit sums 5, 5, 10 and 5" in e0["why"]
       and [ds(x) for x in hits] == [5, 5, 10, 5], "example 1 why")
    hits = [x for x in range(1, 101) if ds(x) % 10 == 0]
    ok(e1["input"] == "100\n10\n" and hits == [19, 28, 37, 46, 55, 64, 73, 82, 91]
       and max(ds(x) for x in range(1, 101)) < 20 and ds(100) == 1
       and "19, 28, 37, …, 91 have digit sum 10" in e1["why"] and "100 itself sums to 1" in e1["why"],
       "example 2 why")
    ok(e2["input"] == "1000000000000\n3\n" and 10**12 // 3 == 333_333_333_333
       and (10**12 // 3) % MOD == 333_331_002 and "333,333,333,333" in e2["why"] and "333,331,002" in e2["why"],
       "example 3 why")

    tests = raid["final"]["tests"]
    names = [t["name"] for t in tests]
    ok(len(set(names)) == len(names), "test names unique")
    total_bytes = sum(len(t["input"]) + len(t["output"]) for t in tests)
    print(f"  {len(tests)} tests, {total_bytes:,} bytes of test data")
    base = run_fresh("pass", "")[3]
    worst = (0.0, "")
    for t in tests:
        K, D = t["input"].split()
        Dn = int(D)
        ok(t["input"] == f"{K}\n{D}\n" and K[0] != "0" and 1 <= len(K) <= 10_000 and 1 <= Dn <= 100,
           f"test {t['name']!r}: valid input format and constraints")
        ok((K, D) not in OFFICIAL_SAMPLES, f"test {t['name']!r} is not an official sample")
        out, err, rc, secs = run_fresh(final, t["input"])
        ok(rc == 0 and out == t["output"], f"test {t['name']!r}: reference output matches ({out[:30]!r} {err[-200:]})")
        worst = max(worst, (secs - base, t["name"]))
        indep = []
        if len(K) <= 6 and int(K) <= DS_MAX:
            indep.append(("brute force", bf_up_to(int(K), Dn) % MOD))
        if Dn in (1, 3, 9):
            indep.append(("closed form K // D", closed_form(K, Dn)))
        if len(K) <= 30:
            indep.append(("exact walk (rung 4)", f4(K, Dn) % MOD))
        if Dn not in (1, 3, 9) or len(K) <= 400:
            indep.append(("decomposition", decomposition(K, Dn, MOD)))
        ok(len(indep) >= 1, f"test {t['name']!r} has an independent check")
        for how, val in indep:
            ok(t["output"] == f"{val}\n", f"test {t['name']!r} via {how}")
        PASSES["boss tests"] += 1
    print(f"  slowest test in a fresh process: {worst[1]!r} {worst[0]:.2f}s (CPython, startup subtracted)")
    # timing budget: best of 3 in-process runs of the slowest test (one sample is noisy on a busy machine)
    slow = next(t for t in tests if t["name"] == worst[1])
    best = min(timed(final, slow["input"]) for _ in range(3))
    print(f"  best of 3 in-process runs: {best:.2f}s")
    ok(best < 1.0, f"biggest test runs in < 1 s in CPython ({best:.2f}s)")

    # edge-case order: the first tests are tiny
    ok(all(len(t["input"]) < 20 for t in tests[:8]), "edge cases come first (first 8 tests are tiny)")

    # facts quoted in test names and pitfalls
    T = {t["name"]: t for t in tests}
    ok(T["K = 1, D = 1"]["input"] == "1\n1\n", "test name K = 1, D = 1")
    ok(T["K = 1, D = 2: digit sum 1 misses"]["output"] == "0\n", "test name: K=1, D=2 -> 0")
    t = T["K below D: answer 0, not 1"]
    K, D = t["input"].split()
    ok(int(K) < int(D) and t["output"] == "0\n", "test name: K below D, answer 0")
    ok(T["D = 1 counts everything"]["output"] == T["D = 1 counts everything"]["input"].split()[0] + "\n",
       "test name: D = 1 counts everything")
    K, D = T["K itself counts"]["input"].split()
    ok(ds(int(K)) % int(D) == 0, "test name: K itself counts")
    ok(T["power of ten: K = 1000"]["input"].split()[0] == "1000", "test name: power of ten")
    K, D = T["all nines, D = 9"]["input"].split()
    ok(set(K) == {"9"} and D == "9", "test name: all nines")
    K, D = T["the -1 trap: count hits MOD"]["input"].split()
    ok(D == "1" and (int(K) + 1) % MOD == 0 and T["the -1 trap: count hits MOD"]["output"] == f"{MOD - 1}\n",
       "test name: the -1 trap (walk count incl. zero is a multiple of MOD)")
    K, D = T["D = 100: only sum 100 fits"]["input"].split()
    ok(D == "100" and 9 * len(K) < 200 and T["D = 100: only sum 100 fits"]["output"] == f"{ie_codes_with_sum(len(K), 100)}\n",
       "test name: D = 100, only digit sum 100 fits (inclusion-exclusion)")
    K, D = T["10^18: 32 years of brute force"]["input"].split()
    ok(int(K) == 10**18 and round(10**18 / 1e9 / (365.25 * 86400)) == 32, "test name: 10^18 = 32 years")
    K, D = T["beyond 64-bit: K = 2^64"]["input"].split()
    ok(int(K) == 2**64 > 2**63 - 1, "test name: K = 2^64")
    ok(len(T["300 digits"]["input"].split()[0]) == 300, "test name: 300 digits")
    K = T["4,301 nines: int(K) refuses"]["input"].split()[0]
    ok(K == "9" * 4301, "test name: 4,301 nines")
    _, err, rc, _ = run_fresh("import sys\nK = sys.stdin.read().split()[0]\nint(K)\n", f"{K}\n9\n")
    ok(rc != 0 and "ValueError" in err and "4300" in err, "int(K) really fails on 4,301 digits in a fresh Python")
    _, err, rc, _ = run_fresh("int('9' * 4300)", "")
    ok(rc == 0, "int() accepts 4,300 digits (so 4,301 is the first failing length)")
    K, D = T["max D: 2,000 digits, D = 100"]["input"].split()
    ok(len(K) == 2000 and D == "100", "test name: max D, 2,000 digits")
    K = T["10,000 digits: 1 then 9,999 zeros"]["input"].split()[0]
    ok(K == "1" + "0" * 9999 and len(K) == 10_000, "test name: 1 then 9,999 zeros")
    K, D = T["max length: 10,000 digits, D = 23"]["input"].split()
    ok(len(K) == 10_000 and D == "23", "test name: max length, D = 23")
    # judge sizing: every test stays within ~2.5 million digit steps (len(K) * D * 10) for phone Pyodide
    steps = max(len(t["input"].split()[0]) * int(t["input"].split()[1]) * 10 for t in tests)
    ok(steps <= 2_500_000, f"largest test is {steps:,} digit steps (≤ 2.5 million)")
    ok(any(len(t["input"].split()[0]) == 10_000 for t in tests) and any(t["input"].split()[1] == "100" for t in tests),
       "tests reach both extremes: a 10,000-digit K and D = 100")

    # pitfalls
    p = raid["final"]["pitfalls"]
    lim = run_fresh("import sys; print(sys.get_int_max_str_digits(), sys.getrecursionlimit())", "")[0].split()
    ok(lim == ["4300", "1000"], f"fresh Python: int-str limit 4300, recursion limit 1000 ({lim})")
    ok("4,300 digits" in p[0] and "1,000 calls" in p[1], "pitfalls quote 4,300 digits and 1,000 calls")
    ok(run_fresh(final, "50\n100\n")[0] == "0\n" and "K = 50, D = 100 must print 0, not 1" in p[2],
       "pitfall: K = 50, D = 100 prints 0")
    out = run_fresh(final, "1000000006\n1\n")[0]
    ok(out == f"{MOD - 1}\n" and "K = 1000000006, D = 1" in p[3], "pitfall: K = 1000000006, D = 1")
    unsafe = raid["final"]["code"].replace("return (count - 1) % MOD", "return count % MOD - 1")
    ok(unsafe != raid["final"]["code"] and run_fresh(unsafe, "1000000006\n1\n")[0] == "-1\n",
       "pitfall: the unsafe subtraction really prints -1 on that test")
    rec = ("import sys\nfrom functools import cache\nK, D = sys.stdin.read().split(); D = int(D)\n"
           "@cache\ndef go(i, r, tight):\n    if i == len(K):\n        return 1 if r == 0 else 0\n"
           "    top = int(K[i]) if tight else 9\n"
           "    return sum(go(i + 1, (r + d) % D, tight and d == top) for d in range(top + 1))\n"
           "print((go(0, 0, True) - 1) % 1000000007)\n")
    ok(run_fresh(rec, "1234\n7\n")[0] == run_fresh(final, "1234\n7\n")[0],
       "pitfall demo: the top-down version is right on short K")
    _, err, rc, _ = run_fresh(rec, "1" + "0" * 2000 + "\n7\n")
    ok(rc != 0 and "RecursionError" in err, "pitfall: top-down recursion dies on a 2,001-digit K")
    # "Raising it isn't a safe fix: in our CPython 3.12 test the @cache version still hit RecursionError at 3,000
    # digits" -- reproduced here with an explicit loop (no generator) and a limit of 100,000
    ok("in our CPython 3.12 test the `@cache` version still hit RecursionError at 3,000 digits" in p[1],
       "pitfall text names the tested version and size")
    if sys.version_info[:2] == (3, 12):
        raised = ("import sys\nsys.setrecursionlimit(100000)\nfrom functools import cache\n"
                  "K, D = sys.stdin.read().split(); D = int(D)\n"
                  "@cache\ndef go(i, r, tight):\n    if i == len(K):\n        return 1 if r == 0 else 0\n"
                  "    top = int(K[i]) if tight else 9\n    total = 0\n    for d in range(top + 1):\n"
                  "        total += go(i + 1, (r + d) % D, tight and d == top)\n    return total\n"
                  "print((go(0, 0, True) - 1) % 1000000007)\n")
        ok(run_fresh(raised, "1234567\n7\n")[0] == run_fresh(final, "1234567\n7\n")[0],
           "pitfall demo: the raised-limit @cache version is right on short K")
        _, err, rc, _ = run_fresh(raised, rand_K(random.Random(3), 3000, 3000) + "\n23\n")
        ok(rc != 0 and "RecursionError" in err, "pitfall: raised limit + @cache still fails at 3,000 digits (3.12)")
    else:
        print(f"  (recursion-limit claim is about CPython 3.12; this is {sys.version.split()[0]} -- not re-run)")

    # the labels point at the lines they describe
    code_lines = raid["final"]["code"].split("\n")
    expect = {"r1": ["for d in range(10)"], "r2": ["free = [0] * D"], "r3": ["% MOD", "MOD = 10**9 + 7"],
              "r4": ["tight"]}
    for lab in raid["final"]["labels"]:
        a, z = lab["lines"]
        chunk = "\n".join(code_lines[a - 1:z])
        if lab["rung"] == "r4" and "stdin" in chunk:
            ok("int(K)" not in chunk.replace("never int(K)", "") and "split()" in chunk,
               "label: K is read as a string")
            continue
        ok(any(m in chunk for m in expect[lab["rung"]]), f"label {lab['rung']} {a}-{z} covers {expect[lab['rung']]}")
    ok("int(K)" not in raid["final"]["code"].replace("never int(K)", ""), "final code never calls int(K)")


# ==================================================================================================
# 6. Numbers quoted in the texts
# ==================================================================================================
def texts(raid):
    section("numbers quoted in the texts")
    b = raid["boss"]
    R = {r["id"]: r for r in raid["rungs"]}

    with unlimited_ints():
        ok(len(str(10**10000 - 1)) == 10_000, "K < 10^10000 means at most 10,000 digits")
    ok("10,000 digits" in raid["tagline"] and "10,000 digits" in b["story"] and "10,000 digits" in b["io"],
       "tagline/story/io say 10,000 digits")
    ok(b["constraints"] == ["1 ≤ K < 10¹⁰⁰⁰⁰ (K has at most 10,000 digits)", "1 ≤ D ≤ 100"],
       "constraints match the official page (1 ≤ K < 10^10000, 1 ≤ D ≤ 100)")
    ok(MOD == 1_000_000_007 and "1,000,000,007" in b["story"] and "1,000,000,007" in b["io"], "story/io modulus")
    s = b["story"]
    ok(ds(23) == 5 and 5 % 5 == 0 and "23 is lucky (2 + 3 = 5)" in s, "story: 23 is lucky")
    ok(ds(19) == 10 and "19 (1 + 9 = 10)" in s, "story: 19 is lucky")
    ok(ds(24) % 5 != 0 and "24 is not (2 + 4 = 6)" in s, "story: 24 is not")

    w = b["wall"]
    year = 365.25 * 86400
    ok(round(10**18 / 1e9 / year) == 32 and "10¹⁸ already takes about 32 years" in w, "wall: 10^18 -> 32 years")
    # 10^10000 / 10^9 per second = 10^9991 s
    log10_years = 9991 - math.log10(year)
    mant, expo = 10 ** (log10_years % 1), int(log10_years // 1)
    ok(expo == 9983 and round(mant) == 3 and "3 × 10⁹⁹⁸³ years" in w, f"wall: 10^10000 -> {mant:.2f}e{expo} years")
    ok("1.4 × 10¹⁰ years" in w, "wall: universe age (external fact: ~13.8 billion years)")
    ok("Even the true count can have 10,000 digits" in w, "wall: the true count can have 10,000 digits (D = 1)")

    pt = b["pretest"]
    ok("4 7" in pt["prompt"] and ds(47) == 11 and pt["options"][1] == "Their sum: 11"
       and 11 % 3 == 2 and pt["options"][2] == "Only 11 mod 3, which is 2", "pretest options")
    ok(ds(47) % 3 == ds(2) % 3 == 2 and (ds(47) + 1, ds(2) + 1) == (12, 3) and (12 % 3, 3 % 3) == (0, 0)
       and "append a 1 and both sums become multiples of 3 (12 and 3)" in pt["reveal"], "pretest reveal numbers")

    # r1
    r = R["r1"]
    codes = ["".join(map(str, t)) for t in itertools.product(range(10), repeat=3) if sum(t) == 2]
    ok("n = 3, S = 2 → 6 (" + ", ".join(codes) + ")" in r["problem"] and len(codes) == 6, f"r1 problem {codes}")
    ok("10⁵⁰" in r["problem"] and "10⁵⁰ codes" in r["explain"][0], "r1: 50 dials = 10^50 codes")
    # the explanation's pull formula and the code's push loop are the same transition
    rng = random.Random(9)
    same = True
    for _ in range(200):
        size = rng.randint(1, 40)
        ways = [rng.randint(0, 50) for _ in range(size)]
        push = [0] * size
        for s in range(size):
            for d in range(10):
                if s + d < size:
                    push[s + d] += ways[s]
        pull = [sum(ways[s - d] for d in range(10) if s - d >= 0) for s in range(size)]
        same &= push == pull
    ok(same and "`new[s] = ways[s] + ways[s - 1] + ... + ways[s - 9]`" in r["explain"][1]
       and "add `ways[s]` into `new[s + d]` for d = 0…9" in r["explain"][1], "r1 explain: pull formula == push loop")
    st = r["example"]["steps"]
    w0 = [1 if s == 0 else 0 for s in range(4)]
    w1 = [BF_DIST[1][s] for s in range(4)]
    ok(f"`ways = {fmt(w0)}`" in st[0] and f"`ways = {fmt(w1)}`" in st[1], "r1 example rows")
    ok(sum(w1[3 - d] for d in range(4)) == BF_DIST[2][3] == 4 and
       "`ways[3] + ways[2] + ways[1] + ways[0] = 4`" in st[2], "r1 example: 4 codes")
    codes = ["".join(map(str, t)) for t in itertools.product(range(10), repeat=2) if sum(t) == 3]
    ok("Those 4 codes are " + ", ".join(codes[:-1]) + " and " + codes[-1] in st[3], f"r1 example codes {codes}")

    # r2
    r = R["r2"]
    hits = ["".join(map(str, t)) for t in itertools.product(range(10), repeat=2) if sum(t) % 10 == 0]
    ok(len(hits) == 10 and hits[:3] == ["00", "19", "28"] and hits[-1] == "91"
       and "n = 2, D = 10 → 10 (00, 19, 28, …, 91)" in r["problem"], "r2 problem example")
    ok(9 * 10_000 == 90_000 and "sums reach 90,000: 90,001 columns" in r["explain"][1]
       and "at most 100" in r["explain"][1], "r2 explain: 90,001 columns vs 100 remainders")
    ok("47 (sum 11)" in r["explain"][0] and "2 (sum 2) both leave 2" in r["explain"][0]
       and "(12 and 3)" in r["explain"][0], "r2 explain twins example")
    st = r["example"]["steps"]
    groups = [[d for d in range(10) if d % 3 == k] for k in range(3)]
    ok(groups == [[0, 3, 6, 9], [1, 4, 7], [2, 5, 8]]
       and "0, 3, 6, 9 → r 0; 1, 4, 7 → r 1; 2, 5, 8 → r 2" in st[1], "r2 example digit groups")
    row1 = [sum(c for s, c in BF_DIST[1].items() if s % 3 == k) for k in range(3)]
    row2 = [sum(c for s, c in BF_DIST[2].items() if s % 3 == k) for k in range(3)]
    ok("`ways = [1, 0, 0]`" in st[0] and f"`ways = {fmt(row1)}`" in st[1] and f"`ways = {fmt(row2)}`" in st[3],
       f"r2 example rows {row1} {row2}")
    ok(4 * 4 + 3 * 3 + 3 * 3 == row2[0] == 34 and "16 + 9 + 9 = 34" in st[2] and "(4 × 4)" in st[2]
       and "(3 × 3)" in st[2], "r2 example: 16 + 9 + 9 = 34")
    ok(sum(row2) == 100 and "100 codes in all" in st[3], "r2 example: 100 codes")
    ok(len([x for x in range(100) if x % 3 == 0]) == 34 and "there are 34 of them" in st[4], "r2: 34 multiples of 3")

    # r3
    r = R["r3"]
    ok([x for x in range(1, 10) if ds(x) % 3 == 0] == [3, 6, 9] and "n = 1, D = 3 → 3 (3, 6, 9)" in r["problem"],
       "r3 problem example")
    digit_counts = [count_digits(10_000, D) for D in (1, 7, 100)]
    digits_lo = min(digit_counts)
    ok(9_990 <= digits_lo and max(digit_counts) <= 10_001 and "about 10,000 digits" in r["problem"] and "about 10,000 digits" in r["explain"][1],
       f"r3: the n = 10,000 count has about 10,000 digits (≥ {digits_lo})")
    rng = random.Random(5)
    ok(all((a + b_) % MOD == ((a % MOD) + (b_ % MOD)) % MOD
           for a, b_ in ((rng.randrange(10**30), rng.randrange(10**30)) for _ in range(1000))),
       "r3 explain: (a + b) % p == ((a % p) + (b % p)) % p")
    st = r["example"]["steps"]
    rows = [[sum(c for s, c in BF_DIST[n].items() if s % 5 == k) for k in range(5)] for n in range(3)]
    ok(f"`{fmt(rows[0])}` → `{fmt(rows[1])}` → `{fmt(rows[2])}`" in st[1], f"r3 example rows {rows}")
    pos = len([x for x in range(1, 100) if ds(x) % 5 == 0])
    ok(pos == rows[2][0] - 1 == 19 and "20 − 1 = 19" in st[2], "r3 example: 20 - 1 = 19")
    ok("00042" in r["explain"][0] and ds(42) == ds(int("00042")), "r3 explain: 42 = 00042")

    # r4
    r = R["r4"]
    hits = [x for x in range(1, 53) if ds(x) % 7 == 0]
    ok(hits == [7, 16, 25, 34, 43, 52] and "K = 52, D = 7 → 6 (7, 16, 25, 34, 43 and 52 itself)" in r["problem"],
       f"r4 problem example {hits}")
    st = r["example"]["steps"]
    rows = prefix_rows("254", 3)
    ok("`free = [0, 0, 0]`" in st[0] and "`tight = 0`" in st[0], "r4 example start")
    ok(f"`free = {fmt(rows[0][0])}`" in st[1] and f"`tight = {rows[0][1]}`" in st[1], f"r4 example digit 2 {rows[0]}")
    g = grown_free("254", 3, 1)
    per_prefix = [[sum(1 for d in range(10) if ds(10 * p + d) % 3 == k) for k in range(3)] for p in (0, 1)]
    ok(per_prefix == [[4, 3, 3], [3, 4, 3]] and [a + c for a, c in zip(*per_prefix)] == g
       and f"(`{fmt(per_prefix[0])}` from the prefix 0 plus `{fmt(per_prefix[1])}` from the prefix 1)" in st[2],
       f"r4 example digit 5: growth per free prefix {per_prefix}")
    drops = [(ds(2) + d) % 3 for d in range(5)]
    add = [drops.count(k) for k in range(3)]
    ok(f"→ `{fmt(g)}`" in st[2] and "remainders " + ", ".join(map(str, drops)) in st[2]
       and f"+ `{fmt(add)}`" in st[2] and f"`free = {fmt(rows[1][0])}`" in st[2]
       and [a + c for a, c in zip(g, add)] == rows[1][0] and sum(rows[1][0]) == 25
       and "the 25 prefixes 00…24" in st[2] and f"`tight = 7 % 3 = {rows[1][1]}`" in st[2]
       and (2 + 5) % 3 == rows[1][1], f"r4 example digit 5 {rows[1]}")
    g = grown_free("254", 3, 2)
    drops = [(ds(25) + d) % 3 for d in range(4)]
    add = [drops.count(k) for k in range(3)]
    ok(f"rung 2's step turns `{fmt(rows[1][0])}` into `{fmt(g)}`" in st[3]
       and f"+ `{fmt(add)}`" in st[3] and f"`free = {fmt(rows[2][0])}`" in st[3]
       and [a + c for a, c in zip(g, add)] == rows[2][0] and f"`tight = 5 % 3 = {rows[2][1]}`" in st[3]
       and (1 + 4) % 3 == rows[2][1], f"r4 example digit 4 {rows[2]}")
    cnt = rows[2][0][0] + (1 if rows[2][1] == 0 else 0)
    ok(f"`free[0] + (tight == 0) = {rows[2][0][0]} + 0`" in st[4] and f"minus the zero code: {cnt - 1}" in st[4]
       and cnt - 1 == bf_up_to(254, 3) == 254 // 3 == 84 and "`254 // 3 = 84`" in st[5], "r4 example count 84")

    # final
    f = raid["final"]
    ok(10_000 * 100 * 10 == 10**7 and "10,000 digits × 100 remainders × 10 digits is about 10⁷" in " ".join(f["assemble"])
       and "10,000 × 100 × 10 = 10⁷" in f["complexity"], "final: 10^7 steps")
    ok(all(f"rung {k}" in " ".join(f["assemble"]).lower() for k in (1, 2, 3, 4)), "assemble names every rung")


def count_digits(n, D):
    """Number of decimal digits of (n-digit codes with digit sum divisible by D), via a float DP normalised
    by 10 per dial (count = 10^n * share). Only used for the 'about 10,000 digits' claim."""
    share = [0.0] * D
    share[0] = 1.0
    for _ in range(n):
        new = [0.0] * D
        for r, c in enumerate(share):
            for d in range(10):
                new[(r + d) % D] += c / 10
        share = new
    return math.floor(n + math.log10(share[0])) + 1


# ==================================================================================================
# 7. Rung task
# ==================================================================================================
def task(raid):
    section("rung task")
    for r in raid["rungs"]:
        t = r.get("task")
        if not t:
            continue
        ok(r["id"] == "r2", "the task sits on r2")
        f2 = get_func(r["code"], "codes_divisible")
        for x in t["tests"]:
            n, D = map(int, x["input"].split())
            ok(1 <= n <= 60 and 1 <= D <= 100, f"task test {x['input']!r} within the stated limits")
            ok(x["output"] == f"{codes_divisible_exact(n, D)}\n", f"task test {x['input']!r} (independent)")
            ok(x["output"] == f"{f2(n, D)}\n", f"task test {x['input']!r} (rung code)")
        # the starter runs, and fails at least one test (it is a starter, not a solution)
        outs = [run_program(t["starter"], x["input"]) for x in t["tests"]]
        ok(any(o != x["output"] for o, x in zip(outs, t["tests"])), "task starter runs and is not already solved")
        # the starter's I/O wrapped around the rung's function passes every test
        io_part = t["starter"][t["starter"].index("n, D = map"):]
        full = "import sys\n" + r["code"] + "\n" + io_part
        ok(all(run_program(full, x["input"]) == x["output"] for x in t["tests"]),
           "rung code + starter I/O passes every task test")
        ok(t["starter"].isascii() and "def codes_divisible(n, D):" in t["starter"], "starter signature matches the rung")


# ==================================================================================================
# 8. Node can load the file
# ==================================================================================================
def node(raid):
    section("node")
    exe = shutil.which("node")
    if not exe:
        print("  (node not found -- skipped)")
        return
    p = subprocess.run([exe, "--check", str(JS_PATH)], capture_output=True, text=True)
    ok(p.returncode == 0, f"node --check passes {p.stderr[-300:]}")
    script = ("global.window=global; require(process.argv[1]); const r=OPT_DATA.raids.digits;"
              "console.log(r.rungs.length, r.final.tests.length)")
    p = subprocess.run([exe, "-e", script, str(JS_PATH)], capture_output=True, text=True)
    ok(p.returncode == 0 and p.stdout.split() == [str(len(raid["rungs"])), str(len(raid["final"]["tests"]))],
       f"node loads the raid ({p.stdout.strip()} {p.stderr[-300:]})")


# ==================================================================================================
# 9. Online facts (optional)
# ==================================================================================================
def online(raid):
    section("online facts")
    import gzip
    import urllib.request

    def get(url, data=None, headers=None):
        h = {"User-Agent": "Mozilla/5.0 (raid verifier)", "Accept-Encoding": "gzip"}
        h.update(headers or {})
        req = urllib.request.Request(url, data=data, headers=h)
        with urllib.request.urlopen(req, timeout=60) as resp:
            raw = resp.read()
            if resp.headers.get("Content-Encoding") == "gzip":
                raw = gzip.decompress(raw)
        return raw

    page = get(raid["boss"]["url"]).decode("utf-8", "replace")
    ok("<title>S - Digit Sum" in page and "1 \\leq K &lt; 10^{10000}" in page and "1 \\leq D \\leq 100" in page,
       "task page: title 'Digit Sum', K < 10^10000, D ≤ 100")
    contest = get("https://atcoder.jp/contests/dp?lang=en").decode("utf-8", "replace")
    flat = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", contest))
    ok("Educational DP Contest" in contest and "Rated Range: -" in flat, "AtCoder: the Educational DP Contest is unrated")
    models = json.loads(get("https://kenkoooo.com/atcoder/resources/problem-models.json"))
    ok("dp_s" in models and "difficulty" not in models["dp_s"], "AtCoder Problems: dp_s has no difficulty estimate")
    cf = json.loads(get("https://codeforces.com/api/problemset.problems"))["result"]["problems"]
    rating = {(p.get("contestId"), p.get("index")): p.get("rating") for p in cf}
    ok(rating.get((1036, "C")) == 1900 and rating.get((628, "D")) == 2200,
       f"Codeforces ratings 1036C=1900, 628D=2200 (got {rating.get((1036, 'C'))}, {rating.get((628, 'D'))})")
    ok("1900 (1036C Classy Numbers)" in raid["boss"]["ratingNote"] and "2200 (628D Magic Numbers)" in raid["boss"]["ratingNote"],
       "ratingNote quotes those ratings")
    q = "query q($s: String!) { question(titleSlug: $s) { questionFrontendId title isPaidOnly } }"
    for r in raid["rungs"]:
        p = r.get("practice")
        if not p:
            continue
        slug = p["url"].rstrip("/").split("/")[-1]
        body = json.dumps({"query": q, "variables": {"s": slug}}).encode()
        d = json.loads(get("https://leetcode.com/graphql", body,
                           {"Content-Type": "application/json", "Referer": p["url"]}))["data"]["question"]
        ok(d is not None and p["label"] == f"LeetCode {d['questionFrontendId']} · {d['title']}" and not d["isPaidOnly"],
           f"practice link {p['label']!r} is real and free ({d})")


# ==================================================================================================
def main():
    t0 = time.perf_counter()
    text, raid = load()
    schema(raid, text)
    rung_codes(raid)
    checks(raid)
    boss(raid)
    texts(raid)
    task(raid)
    node(raid)
    if "--online" in sys.argv:
        online(raid)
    print(f"\n{PASSES['checks']} assertions passed; random cases: r1 {PASSES['r1 random']}, r2 {PASSES['r2 random']}, "
          f"r3 {PASSES['r3 random']}, r4 {PASSES['r4 random']}, boss {PASSES['boss random']}; "
          f"boss tests {PASSES['boss tests']}  ({time.perf_counter() - t0:.1f}s)")
    if FAILS:
        print(f"\n*** {len(FAILS)} FAILURE(S) ***")
        for f in FAILS:
            print("  -", f)
        sys.exit(1)
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
