"""Trace tables for Trace Shot (site/data/drills.js) — every value comes from RUNNING the snippet.

Research A F2: a line-by-line tracing strategy with an external memory table (rows = steps, columns = variables)
improved novices' tracing ~15 % in a randomized study. Trace Shot shows such a table before the answer options:
some cells given, the rest blank for the learner.

    python tools/trace_tables.py           # compute + check every table, print them
    python tools/trace_tables.py --write   # also (re)write the `table:` line of each item in drills.js

Checks: the snippet still prints/answers what the item marks as correct, and the table rows are taken from a
sys.settrace trace of the snippet itself (loop-header snapshots, call/return events) — never typed by hand.
"""
import contextlib
import io
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DRILLS = ROOT / "site" / "data" / "drills.js"
NODE = "global.window=global;require(process.argv[1]);process.stdout.write(JSON.stringify(window.OPT_DATA.drills.trace))"


def load_items():
    out = subprocess.check_output(["node", "-e", NODE, str(DRILLS)], text=True, encoding="utf-8")
    return {it["id"]: it for it in json.loads(out)}


def run(code, on_line=None, on_call=None):
    """exec the snippet; on_line(frame) at every line event, on_call(event, frame, arg) on call/return."""
    out = io.StringIO()
    g = {"__name__": "__snippet__"}

    def local(frame, event, arg):
        if event == "line" and on_line:
            on_line(frame)
        if event == "return" and on_call and frame.f_code.co_name != "<module>":
            on_call("return", frame, arg)
        return local

    def glob(frame, event, arg):
        if frame.f_code.co_filename != "<snippet>":
            return None
        if on_call and frame.f_code.co_name != "<module>":
            on_call("call", frame, None)
        return local

    with contextlib.redirect_stdout(out):
        sys.settrace(glob)
        try:
            exec(compile(code, "<snippet>", "exec"), g)
        finally:
            sys.settrace(None)
    return out.getvalue(), g


def snapshots(code, line, names):
    """Values of `names` every time line `line` (1-based) is about to run."""
    rows = []

    def on_line(frame):
        if frame.f_lineno == line:
            row = []
            for n in names:
                try:
                    v = eval(n, frame.f_globals, frame.f_locals)
                    row.append(list(v) if isinstance(v, list) else v)
                except NameError:
                    row.append(None)
            rows.append(row)

    out, g = run(code, on_line=on_line)
    return out, rows, g


def calls(code, fn):
    """[(call text, return repr)] in call order for function `fn`."""
    stack, rows = [], []

    def on_call(event, frame, arg):
        if frame.f_code.co_name != fn:
            return
        if event == "call":
            args = [repr(frame.f_locals[a]) for a in frame.f_code.co_varnames[: frame.f_code.co_argcount]]
            rows.append([f"{fn}({', '.join(args)})", None])
            stack.append(len(rows) - 1)
        else:
            rows[stack.pop()][1] = repr(arg)

    out, _ = run(code, on_call=on_call)
    return out, rows


F = lambda v: {"a": str(v)}  # a blank cell the learner fills (answer as text)


def build(items):
    T = {}

    # t16 — rolling pair: a, b after every pass
    it = items["t16"]
    out, rows, _ = snapshots("\n".join(it["code"]), 2, ["a", "b"])
    assert len(rows) == 6, rows
    T["t16"] = {"note": "a, b at the top of each pass", "cols": ["after pass", "a", "b"], "rows": [["start", rows[0][0], rows[0][1]]] + [[k, F(a), F(b)] for k, (a, b) in enumerate(rows[1:], 1)]}

    # t18 — interval scheduling: is the interval kept, and count / end after it
    it = items["t18"]
    out, rows, _ = snapshots("\n".join(it["code"]), 4, ["s", "e", "count", "end"])
    rows = rows[1:]  # header snapshot k ≥ 1 = state after interval k
    prev_end, body = float("-inf"), []
    for s, e, count, end in rows:
        body.append([f"[{s}, {e}]", F("yes" if s >= prev_end else "no"), F(count), F(end)])
        prev_end = end
    T["t18"] = {"note": "intervals in sorted order", "text": True, "cols": ["(s, e)", "s ≥ end?", "count", "end"], "rows": body}

    # t19 — jump game: reach after each index (the table stops before the break; the options decide it)
    it = items["t19"]
    out, rows, _ = snapshots("\n".join(it["code"]), 4, ["i", "x", "reach"])
    body = []
    for k in range(len(rows) - 1):  # the reach BEFORE row k+1 is the reach AFTER row k
        i, x, _r = rows[k]
        body.append([i, x, F(rows[k + 1][2])])
    T["t19"] = {"note": "reach after each step", "cols": ["i", "x", "reach after"], "rows": body}

    # t14 — house robber: dp[i]
    it = items["t14"]
    out, _, g = snapshots("\n".join(it["code"]), 1, [])
    nums, dp = g["nums"], g["dp"]
    T["t14"] = {"note": "dp[i] = best loot up to house i", "cols": ["i", "nums[i]", "dp[i]"], "rows": [[i, nums[i], dp[i] if i < 2 else F(dp[i])] for i in range(len(nums))]}

    # t25 — grid paths: the whole dp table (row 0 and column 0 given)
    it = items["t25"]
    out, _, g = snapshots("\n".join(it["code"]), 1, [])
    dp = g["dp"]
    T["t25"] = {"note": "dp[r][c] = paths to (r, c)", "cols": ["r \\ c"] + [str(c) for c in range(len(dp[0]))], "rows": [[r] + [v if r == 0 or c == 0 else F(v) for c, v in enumerate(row)] for r, row in enumerate(dp)]}

    # t06 — f(n) built up from the base, using the snippet's own f
    it = items["t06"]
    out, _, g = snapshots("\n".join(it["code"]), 1, [])
    T["t06"] = {"note": "build up from the base cases", "cols": ["n", "f(n)"], "rows": [[n, g["f"](n) if n < 2 else F(g["f"](n))] for n in range(5)]}

    # t07 / t24 / t03 — call tables: fill each return value, deepest call first
    for tid, fn in (("t07", "rev"), ("t24", "bits"), ("t03", "total")):
        it = items[tid]
        out, rows = calls("\n".join(it["code"]), fn)
        T[tid] = {"note": "fill from the deepest call up", "text": True, "cols": ["call", "returns"], "rows": [[c, F(r)] for c, r in rows]}

    # every snippet must still print what its item marks as the answer
    for tid in T:
        it = items[tid]
        code = "\n".join(it["code"])
        if it["kind"] == "print":
            out, _ = run(code)
            assert out.strip() == it["options"][it["answer"]].strip(), (tid, out, it["options"][it["answer"]])
        else:  # "calls": count calls to fn
            _, rows = calls(code, it["fn"])
            assert str(len(rows)) == it["options"][it["answer"]], (tid, len(rows))
    return T


def js(table):
    return json.dumps(table, ensure_ascii=False, separators=(", ", ": "))


def write(T):
    src = DRILLS.read_text(encoding="utf-8")
    lines = src.split("\n")
    for tid, table in T.items():
        start = next(i for i, l in enumerate(lines) if f'{{ id: "{tid}"' in l)
        code_i = next(i for i in range(start, start + 4) if lines[i].lstrip().startswith("code:"))
        new = f"    table: {js(table)},"
        if lines[code_i + 1].lstrip().startswith("table:"):
            lines[code_i + 1] = new
        else:
            lines.insert(code_i + 1, new)
    DRILLS.write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    T = build(load_items())
    for tid, table in T.items():
        blanks = sum(1 for r in table["rows"] for c in r if isinstance(c, dict))
        print(f"{tid}: {len(table['rows'])} rows, {blanks} blanks  {js(table)[:150]}…")
    if "--write" in sys.argv:
        write(T)
        print("drills.js updated")
