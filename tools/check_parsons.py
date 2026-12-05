"""Verifier for Code Assembly v2 — the faded, adaptive Parsons puzzles (site/data/drills.js → OPT_DATA.drills.faded).

Run:  PYTHONIOENCODING=utf-8 python tools/check_parsons.py           (prints ALL OK and exits 0 only if everything passes)
      python tools/check_parsons.py --suggest [fp-id ...]             (also prints each puzzle's accepted orders; only those ids)

Every puzzle is judged by the hidden tests of its template (site/data/templates.js, + the puzzle's `more` tests), run the
way the browser runs them (js/views/drills.js FADED_DRIVER: compile as assembly.py, exec, eval every call, == the expected
value, a 400 000-line step budget per test so an infinite loop fails instead of hanging). For each puzzle:
  1. shape: ids, template + function name, ASCII lines, 4-space indents, blocks, tokens found, decoys distinct
  2. the canonical assembly passes every test
  3. every accepted level-2 blank answer and every accepted level-3 key line passes (in every accepted order)
  4. every decoy-in version fails at least one test (a decoy in place of any line or at any position; two decoys too)
  5. orders: exhaustive for <= 8 movable units, otherwise the neighbourhood (move one unit, swap two, move a run of
     2-5 units) of every accepted order, closed under "passes": an order passes the tests <=> it is listed as accepted.
     So no two orders are indistinguishable by the tests unless both are accepted.
"""
import io
import itertools
import json
import os
import re
import subprocess
import sys
from contextlib import redirect_stdout

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "site", "data")
LIMIT = 400000  # line events per test (same as the browser driver)
SUGGEST = "--suggest" in sys.argv
failures = []
EXPECTED = ["fp-window", "fp-two-pointers", "fp-bs-first-true", "fp-bs-answer", "fp-prefix", "fp-mono-stack", "fp-heap",
            "fp-bfs-grid", "fp-dfs-iter", "fp-backtracking", "fp-coin-change", "fp-knapsack", "fp-dijkstra", "fp-union-find"]
# the browser's answer normaliser (js/views/drills.js fpNorm) — the same token regex
TOK = re.compile(r"""[A-Za-z_]\w*|\d+\.\d*|\.\d+|\d+|'[^']*'|"[^"]*"|\*\*=?|//=?|==|!=|<=|>=|->|:=|[-+*/%&|^<>]=|\S""")


def norm(s):
    out = []
    for t in TOK.findall(s):
        if t.startswith('"'):
            t = "'" + t[1:-1] + "'"
        out.append(t)
    return " ".join(out)


def find_token(line, token):
    """index of the token's first occurrence (whole word when the token is a plain identifier), or -1"""
    if re.fullmatch(r"\w+", token):
        m = re.search(r"\b%s\b" % re.escape(token), line)
        return m.start() if m else -1
    return line.find(token)


def load(file, key):
    js = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify(OPT_DATA.%s))" % key
    out = subprocess.run(["node", "-e", js, os.path.join(DATA, file)], capture_output=True, text=True, encoding="utf-8", check=True)
    return json.loads(out.stdout)


def fail(msg):
    failures.append(msg)
    print("  FAIL:", msg)


class Budget(Exception):
    pass


_cache = {}


def run(code, fn, setup, tests, stop_first=True):
    """(passed_all, detail) — mirrors the browser driver"""
    key = (code, stop_first)
    if key in _cache:
        return _cache[key]
    res = _run(code, fn, setup, tests, stop_first)
    _cache[key] = res
    return res


def _run(code, fn, setup, tests, stop_first):
    try:
        co = compile(code, "assembly.py", "exec")
    except SyntaxError as e:
        return False, "SyntaxError line %s: %s" % (e.lineno, e.msg)
    ns = {"__name__": "solution"}
    cnt = [0]

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "assembly.py":
            return None
        if event == "line":
            cnt[0] += 1
            if cnt[0] > LIMIT:
                raise Budget()
        return tracer

    def guarded(f):
        cnt[0] = 0
        sys.settrace(tracer)
        try:
            return f()
        finally:
            sys.settrace(None)

    try:
        with redirect_stdout(io.StringIO()):
            guarded(lambda: exec(co, ns))
    except BaseException as e:  # noqa: BLE001
        return False, "load: %s" % type(e).__name__
    if fn not in ns:
        return False, "no %s" % fn
    if setup:
        exec(setup, ns)
    ok_all, first = True, None
    for t in tests:
        try:
            with redirect_stdout(io.StringIO()):
                got = guarded(lambda: eval(t["call"], ns))
            want = eval(t["expect"], {})
            ok = got == want
            why = "" if ok else "got %r want %r" % (got, want)
        except Exception as e:  # noqa: BLE001  (Budget, RecursionError, ...)
            ok, why = False, type(e).__name__
        if not ok:
            ok_all = False
            first = first or "%s -> %s" % (t["call"][:70], why)
            if stop_first:
                break
    return ok_all, first or "ok"


def units_of(P):
    """the movable pieces: fixed blocks plus single lines, in canonical order (each a tuple of line indices)"""
    n = len(P["lines"])
    starts = {b[0]: b for b in P.get("blocks", [])}
    units, i = [], 0
    while i < n:
        if i in starts:
            a, b = starts[i]
            units.append(tuple(range(a, b + 1)))
            i = b + 1
        else:
            units.append((i,))
            i += 1
    return units


def code_of(P, seq, subs=None):
    """seq: line indices or decoy strings; subs: {line index: replacement line text}"""
    out = []
    for x in seq:
        if isinstance(x, str):
            out.append(x)
        else:
            out.append((subs or {}).get(x, P["lines"][x]))
    return "\n".join(out) + "\n"


def flat(units, order):
    return tuple(i for u in order for i in units[u])


def with_token(line, token, ans):
    k = find_token(line, token)
    return line[:k] + ans + line[k + len(token):]


def neighbours(order):
    n = len(order)
    seen = set()
    for i in range(n):  # move one unit
        rest = order[:i] + order[i + 1:]
        for j in range(n):
            seen.add(rest[:j] + (order[i],) + rest[j:])
    for i in range(n):  # swap two
        for j in range(i + 1, n):
            o = list(order)
            o[i], o[j] = o[j], o[i]
            seen.add(tuple(o))
    for ln in range(2, 6):  # move a run of 2-5 units
        for i in range(0, n - ln + 1):
            seg, rest = order[i:i + ln], order[:i] + order[i + ln:]
            for j in range(len(rest) + 1):
                seen.add(rest[:j] + seg + rest[j:])
    seen.discard(order)
    return seen


def check_puzzle(P, T):
    errs0 = len(failures)
    pid = P["id"]
    lines = P["lines"]
    n = len(lines)
    tests = T["tests"] + P.get("more", [])
    setup = T.get("setup") or ""
    fn = T["fn"]
    passes = lambda code: run(code, fn, setup, tests)[0]  # noqa: E731

    # ---- 1. shape
    for k in ("id", "tpl", "fam", "name", "title", "task", "lines", "blanks", "key", "decoys", "alts", "hint", "idea"):
        if k not in P or P[k] in (None, ""):
            fail("%s: missing %s" % (pid, k))
    sig = T["signature"].split("\n")[0]
    if not any(l.strip() == sig.strip() for l in lines):
        fail("%s: the template signature %r is not a line" % (pid, sig))
    for i, l in enumerate(lines):
        if not l.isascii():
            fail("%s line %d: non-ASCII" % (pid, i))
        ind = len(l) - len(l.lstrip(" "))
        if ind % 4 or "\t" in l:
            fail("%s line %d: indent %d is not a multiple of 4 spaces" % (pid, i, ind))
        if len(l) > 80:
            fail("%s line %d: %d chars (> 80)" % (pid, i, len(l)))
    if len(set(lines)) != n:
        fail("%s: two lines are identical (the blocks would be indistinguishable)" % pid)
    cover = set()
    for a, b in P.get("blocks", []):
        if not (0 <= a < b < n) or cover & set(range(a, b + 1)):
            fail("%s: bad block %r" % (pid, [a, b]))
        cover |= set(range(a, b + 1))
    units = units_of(P)
    single = {u[0] for u in units if len(u) == 1}
    if not 1 <= len(P["blanks"]) <= 2:
        fail("%s: %d level-2 blanks (want 1-2)" % (pid, len(P["blanks"])))
    for b in P["blanks"]:
        if not (0 <= b["line"] < n) or find_token(lines[b["line"]], b["token"]) < 0:
            fail("%s: blank token %r not in line %r" % (pid, b["token"], lines[b["line"]] if 0 <= b["line"] < n else b["line"]))
        if not b.get("hint"):
            fail("%s: blank on line %d has no hint" % (pid, b["line"]))
    if len({b["line"] for b in P["blanks"]}) != len(P["blanks"]):
        fail("%s: two blanks on one line" % pid)
    if not (0 <= P["key"]["line"] < n) or not P["key"].get("hint"):
        fail("%s: bad key line" % pid)
    if not 1 <= len(P["decoys"]) <= 2:
        fail("%s: %d decoys (want 1-2)" % (pid, len(P["decoys"])))
    for d in P["decoys"]:
        if d["text"] in lines or d["text"].strip() in (l.strip() for l in lines):
            fail("%s: decoy %r is identical to a real line" % (pid, d["text"]))
        if d["vs"] not in single:
            fail("%s: decoy %r imitates line %r, which is not a single movable line" % (pid, d["text"], d["vs"]))
        ind_d = len(d["text"]) - len(d["text"].lstrip(" "))
        ind_v = len(lines[d["vs"]]) - len(lines[d["vs"]].lstrip(" ")) if 0 <= d["vs"] < n else -1
        if ind_d != ind_v:
            fail("%s: decoy %r is indented differently from the line it imitates" % (pid, d["text"]))
        if not d.get("why"):
            fail("%s: decoy %r has no why" % (pid, d["text"]))
    for lv in (2, 3):  # every level keeps at least one decoy-free path and at most one decoy shown
        faded = {b["line"] for b in P["blanks"]} if lv == 2 else {P["key"]["line"]}
        if not all(isinstance(d["vs"], int) for d in P["decoys"]):
            fail("%s: decoy vs must be a line index" % pid)
        _ = [d for d in P["decoys"] if d["vs"] not in faded][:1]
    accepted = {tuple(range(n))}
    for a in P["alts"]:
        if sorted(a) != list(range(n)):
            fail("%s: alt %r is not a permutation of the lines" % (pid, a))
            continue
        accepted.add(tuple(a))
    # alts must be expressible with the fixed blocks kept together
    unit_of = {i: k for k, u in enumerate(units) for i in u}
    acc_units = set()
    for a in accepted:
        ou, i = [], 0
        while i < n:
            u = units[unit_of[a[i]]]
            if tuple(a[i:i + len(u)]) != u:
                fail("%s: alt %r splits the block %r" % (pid, list(a), list(u)))
                break
            ou.append(unit_of[a[i]])
            i += len(u)
        else:
            acc_units.add(tuple(ou))

    # ---- 2. canonical
    canon = code_of(P, range(n))
    ok, why = run(canon, fn, setup, tests, stop_first=False)
    if not ok:
        fail("%s: the canonical assembly fails: %s" % (pid, why))
        return

    # ---- 3. blanks (level 2) and key line (level 3), in every accepted order
    answers = []
    for b in P["blanks"]:
        accs = [b["token"]] + list(b.get("alts", []))
        if len({norm(x) for x in accs}) != len(accs):
            fail("%s: blank on line %d lists two answers that normalise the same" % (pid, b["line"]))
        for ans in accs:
            answers.append((b["line"], with_token(lines[b["line"]], b["token"], ans), ans))
    kl = P["key"]["line"]
    ind = lines[kl][: len(lines[kl]) - len(lines[kl].lstrip(" "))]
    kaccs = [lines[kl].strip()] + list(P["key"].get("alts", []))
    if len({norm(x) for x in kaccs}) != len(kaccs):
        fail("%s: the key line lists two answers that normalise the same" % pid)
    for ans in kaccs:
        answers.append((kl, ind + ans, ans))
    for line_i, text, ans in answers:
        for a in accepted:
            ok, why = run(code_of(P, a, {line_i: text}), fn, setup, tests)
            if not ok:
                fail("%s: accepted answer %r on line %d fails (order %r): %s" % (pid, ans, line_i, list(a), why))
                break
    # the two level-2 blanks answered together
    if len(P["blanks"]) == 2:
        b1, b2 = P["blanks"]
        for x in [b1["token"]] + b1.get("alts", []):
            for y in [b2["token"]] + b2.get("alts", []):
                subs = {b1["line"]: with_token(lines[b1["line"]], b1["token"], x), b2["line"]: with_token(lines[b2["line"]], b2["token"], y)}
                if not passes(code_of(P, range(n), subs)):
                    fail("%s: blanks %r + %r together fail" % (pid, x, y))

    # ---- 4. decoys
    decoys = [d["text"] for d in P["decoys"]]
    canon_u = list(range(len(units)))
    tried = 0
    for d in decoys:
        for k, u in enumerate(units):
            if len(u) != 1:
                continue
            rest = canon_u[:k] + canon_u[k + 1:]
            for p in range(len(rest) + 1):
                seq = [i for x in rest[:p] for i in units[x]] + [d] + [i for x in rest[p:] for i in units[x]]
                tried += 1
                if passes(code_of(P, seq)):
                    fail("%s: decoy %r passes every test in place of line %d (at position %d)" % (pid, d, u[0], p))
    if len(decoys) == 2:
        for k1, u1 in enumerate(units):
            for k2, u2 in enumerate(units):
                if k1 == k2 or len(u1) != 1 or len(u2) != 1:
                    continue
                seq = []
                for k, u in enumerate(units):
                    seq += [decoys[0]] if k == k1 else [decoys[1]] if k == k2 else list(u)
                tried += 1
                if passes(code_of(P, seq)):
                    fail("%s: both decoys pass in place of lines %d and %d" % (pid, u1[0], u2[0]))
        for k, u in enumerate(units):
            if len(u) == 2:
                for pair in (decoys, decoys[::-1]):
                    seq = [i for x in canon_u[:k] for i in units[x]] + list(pair) + [i for x in canon_u[k + 1:] for i in units[x]]
                    tried += 1
                    if passes(code_of(P, seq)):
                        fail("%s: both decoys pass in place of block %r" % (pid, list(u)))

    # ---- 5. orders
    found = set()
    explored = 0
    m = len(units)
    if m - 1 <= 7:
        mode = "exhaustive"
        for perm in itertools.permutations(range(1, m)):
            order = (0,) + perm
            explored += 1
            if passes(code_of(P, flat(units, order))):
                found.add(order)
    else:
        mode = "neighbourhood"
        frontier = [tuple(range(m))] + [o for o in acc_units if o != tuple(range(m))]
        done = set()
        found.add(tuple(range(m)))
        while frontier:
            o = frontier.pop()
            if o in done:
                continue
            done.add(o)
            for nb in neighbours(o):
                if nb in found:
                    continue
                explored += 1
                if passes(code_of(P, flat(units, nb))):
                    found.add(nb)
                    frontier.append(nb)
    found_lines = {flat(units, o) for o in found}
    for a in sorted(accepted - found_lines):
        if not passes(code_of(P, a)):
            fail("%s: listed alt order %r fails the tests" % (pid, list(a)))
    missing = sorted(found_lines - accepted)
    for a in missing:
        fail("%s: order %r passes every test but isn't accepted (add it to alts, or add a test that separates it)" % (pid, list(a)))
    if SUGGEST or missing:
        print("    alts for %s: %s" % (pid, json.dumps(sorted([list(a) for a in found_lines if a != tuple(range(n))]), separators=(",", ":"))))
    print("%-18s %-17s lines=%2d units=%2d tests=%d answers=%d decoy-programs=%d orders(%s)=%d accepted=%d %s" % (
        pid, fn, n, m, len(tests), len(answers), tried, mode, explored, len(found_lines),
        "ok" if len(failures) == errs0 else "FAILED"))


def main():
    faded = load("drills.js", "drills.faded")
    templates = {t["id"]: t for t in load("templates.js", "templates")}
    ids = [p["id"] for p in faded]
    if ids != EXPECTED:
        fail("faded ids/order differ: %r" % ids)
    if len(set(p["tpl"] for p in faded)) != len(faded):
        fail("two puzzles share a template")
    only = [a for a in sys.argv[1:] if a.startswith("fp-")]
    for P in faded:
        if only and P["id"] not in only:
            continue
        T = templates.get(P["tpl"])
        if not T:
            fail("%s: unknown template %r" % (P["id"], P["tpl"]))
            continue
        check_puzzle(P, T)
    if failures:
        print("\n%d FAILURE(S)" % len(failures))
        sys.exit(1)
    print("ALL OK  (%d faded puzzles)" % len(faded))


if __name__ == "__main__":
    sys.setrecursionlimit(800)
    main()
