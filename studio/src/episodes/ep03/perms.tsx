import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, mixCss, prog, pulse } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock, CodeKey } from "../../components/CodeBlock";
import { layoutTree, permsTree } from "../../components/Tree";
import { Stamp } from "../../components/Frame";
import { makeCue } from "./cues";
import { Caps, cursorAt, DTree, pathTo, subtree, win } from "./kit";

export const PERMS_CODE = `def permute(nums):
    res, path, used = [], [], set()
    def dfs():
        if len(path) == len(nums):
            res.append(path[:])
            return
        for x in nums:
            if x in used:
                continue
            used.add(x); path.append(x)
            dfs()
            path.pop(); used.remove(x)
    dfs()
    return res`;
const LINE12_BUG = "            path.pop()  # no unmark!";
const LINE12_OK = "            path.pop(); used.remove(x)";

const SPEC = permsTree([1, 2, 3]);
const L = layoutTree(SPEC, { x: 1010, y: 320, w: 720, h: 430 });
const LEAVES = L.levels[3]; // r123 r132 r213 r231 r312 r321
const LEFT_PATH = ["r", "r1", "r12", "r123"];
const BLOCKED = ["r13", "r2", "r3"];

/** A Python-ish state readout: `name = value` with a flash when the value changes. */
const StateChip: React.FC<{ f: number; x: number; y: number; name: string; vals: { at: number; text: string; color?: string }[]; o: number; w: number }> = ({
  f,
  x,
  y,
  name,
  vals,
  o,
  w,
}) => {
  if (o <= 0) return null;
  let cur = vals[0];
  let prev = vals[0];
  for (const v of vals)
    if (v.at <= f) {
      prev = cur;
      cur = v;
    }
  const flash = 1 - prog(f, cur.at, 16);
  // value + colour cross-fade over 8 frames instead of swapping in one frame
  const tc = prev === cur ? 1 : prog(f, cur.at, 8);
  const colOf = (v: typeof cur) => v.color ?? C.text;
  const col = colOf(cur);
  const borderOf = (c: string) => (c === C.text ? C.line : c);
  const border = mixCss(borderOf(colOf(prev)), borderOf(col), tc);
  const tint = mixCss(colOf(prev), col, tc);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: 58,
        opacity: o,
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "0 18px",
        background: alpha(tint, 0.06 + 0.2 * flash),
        border: `2px solid ${border}`,
        clipPath: cut(10),
        fontFamily: FONT.mono,
        fontSize: 28,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ color: C.muted }}>{name} =</span>
      <span style={{ display: "grid" }}>
        {tc < 1 ? <span style={{ gridArea: "1 / 1", color: colOf(prev), opacity: 1 - tc }}>{prev.text}</span> : null}
        <span style={{ gridArea: "1 / 1", color: col, opacity: tc }}>{cur.text}</span>
      </span>
    </div>
  );
};

export const PermsScene: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const cue = makeCue(T, "perms");
  const f = T.frame;

  // ---------------- reveal (a, b) ----------------
  const rootAt = T.s.a + 10;
  const lv = [rootAt, cue("b", "three choices"), cue("b", "Then two"), cue("b", "Then one")];
  const appear: Record<string, number> = {};
  L.levels.forEach((ids, d) => ids.forEach((id, k) => (appear[id] = lv[d] + k * 3)));
  const sixAt = cue("b", "Six orderings");

  // ---------------- code walk (c) ----------------
  const codeAt = cue("c", "In code");
  const chooseAt = cue("c", "Choose:");
  const markAt = cue("c", "mark it");
  const appendAt = cue("c", "and append it");
  const exploreAt = cue("c", "Explore:");
  const unchooseAt = cue("c", "Unchoose:");
  const unmarkAt = cue("c", "unmark it");
  const popAt = cue("c", "and pop it");

  // ---------------- the bug (e) ----------------
  const e0 = T.s.e;
  const bugWalk = [
    { at: e0 + 6, id: "r" },
    { at: e0 + 18, id: "r1" },
    { at: e0 + 30, id: "r12" },
    { at: e0 + 42, id: "r123" },
    { at: cue("e", "So after the first permutation"), id: "r12" },
    { at: cue("e", "So after the first permutation") + 22, id: "r1" },
    { at: cue("e", "no branch can choose anything") + 24, id: "r" },
  ];
  const savedBugAt = e0 + 50;
  const blockedAt: Record<string, number> = {
    r13: cue("e", "no branch can choose anything") + 4,
    r2: cue("e", "no branch can choose anything") + 36,
    r3: cue("e", "no branch can choose anything") + 50,
  };
  const oneAt = cue("e", "exactly one answer");
  const ruleAt = cue("e", "The rule");
  const restoreAt = cue("e", "that choose did") + 6;
  const bugDim = f >= e0 ? prog(f, e0, 12) * (1 - prog(f, restoreAt, 16)) : 0;

  // ---------------- cursor ----------------
  const curKeys = [{ at: chooseAt, id: "r" }, { at: exploreAt + 2, id: "r1" }, { at: unchooseAt + 2, id: "r" }, ...bugWalk];
  const cur = cursorAt(f, curKeys, L, 7);
  const cursorO =
    f >= chooseAt && f < T.s.d + 10
      ? prog(f, chooseAt, 8) * (1 - prog(f, T.s.d, 10))
      : f >= e0
        ? prog(f, e0 + 4, 8) * (1 - prog(f, ruleAt, 12))
        : 0;
  const onPath = new Set(cursorO > 0.5 && cur ? pathTo(L, cur.id) : []);
  const exploreTint = (id: string) => (subtree(L, "r1").includes(id) ? win(f, exploreAt + 4, unchooseAt, 10, 10) : 0);

  // ---------------- code keys ----------------
  const keys: CodeKey[] = [
    { at: codeAt, reveal: 14 },
    { at: cue("c", "we track which numbers are used"), hl: [2], color: C.amber, tag: "used = set()" },
    { at: chooseAt, hl: [10], color: C.amber, tag: "CHOOSE" },
    { at: exploreAt, hl: [11], color: C.cyan, tag: "EXPLORE" },
    { at: unchooseAt, hl: [12], color: C.red, tag: "UNCHOOSE" },
    { at: T.s.d, hl: [] },
    { at: e0 + 2, hl: [12], color: C.red, tag: "FORGOT TO UNMARK" },
    { at: ruleAt, hl: [10, 11, 12], color: C.mint, tag: "UNDO EVERYTHING" },
  ];

  // ---------------- left text (a, b) ----------------
  const textOut = codeAt - 6;
  const aO = win(f, T.s.a + 4, T.s.b - 4, 12, 10);
  const strikeT = prog(f, cue("a", "isn't in or out") + 6, 10);
  const eqO = win(f, cue("b", "three choices"), textOut, 10, 10);

  return (
    <>
      {/* ---- beat a: what changed ---- */}
      {aO > 0 ? (
        <div style={{ position: "absolute", left: 130, top: 270, width: 800, opacity: aO }}>
          <div style={{ fontFamily: FONT.display, fontSize: 84, lineHeight: 1, letterSpacing: 2, color: C.text }}>SAME TEMPLATE.</div>
          <div
            style={{
              fontFamily: FONT.display,
              fontSize: 84,
              lineHeight: 1,
              letterSpacing: 2,
              color: C.amber,
              marginTop: 6,
              opacity: prog(f, cue("a", "different decisions"), 10),
            }}
          >
            DIFFERENT DECISIONS.
          </div>
          <div style={{ marginTop: 56, opacity: prog(f, cue("a", "For permutations"), 12) }}>
            <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 28, letterSpacing: 6, color: C.muted }}>EACH LEVEL ASKS</div>
            <div style={{ position: "relative", display: "inline-block", marginTop: 14 }}>
              <span style={{ fontFamily: FONT.display, fontSize: 64, letterSpacing: 2, color: mixCss(C.text, C.dim, strikeT) }}>IN OR OUT?</span>
              <div
                style={{
                  position: "absolute",
                  left: -8,
                  top: "46%",
                  height: 6,
                  width: `${strikeT * 106}%`,
                  background: C.red,
                  boxShadow: `0 0 12px ${alpha(C.red, 0.7)}`,
                }}
              />
            </div>
            <div
              style={{
                fontFamily: FONT.display,
                fontSize: 72,
                lineHeight: 1.02,
                letterSpacing: 2,
                color: C.text,
                marginTop: 8,
                opacity: prog(f, cue("a", "which unused number goes next"), 12),
                translate: `0px ${(1 - prog(f, cue("a", "which unused number goes next"), 12)) * 16}px`,
              }}
            >
              WHICH <span style={{ color: C.amber }}>UNUSED</span> NUMBER
              <br />
              GOES NEXT?
            </div>
          </div>
        </div>
      ) : null}

      {/* ---- beat b: 3 × 2 × 1 ---- */}
      {eqO > 0 ? (
        <div style={{ position: "absolute", left: 130, top: 360, width: 800, opacity: eqO }}>
          <div style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 28, letterSpacing: 6, color: C.muted }}>CHOICES PER LEVEL</div>
          <div style={{ fontFamily: FONT.display, fontSize: 150, lineHeight: 1, letterSpacing: 4, color: C.text, marginTop: 10, whiteSpace: "nowrap" }}>
            <span style={{ color: C.amber }}>3</span>
            <span style={{ opacity: prog(f, cue("b", "Then two"), 10) }}>
              {" "}
              × <span style={{ color: C.amber }}>2</span>
            </span>
            <span style={{ opacity: prog(f, cue("b", "Then one"), 10) }}>
              {" "}
              × <span style={{ color: C.amber }}>1</span>
            </span>
            <span style={{ opacity: prog(f, sixAt, 10), color: C.mint }}> = 6</span>
          </div>
          <div
            style={{
              marginTop: 18,
              fontFamily: FONT.display,
              fontSize: 76,
              letterSpacing: 3,
              color: C.text,
              opacity: prog(f, cue("b", "N factorial"), 12),
              whiteSpace: "nowrap",
            }}
          >
            ORDERINGS = <span style={{ color: C.red }}>N!</span>
            <span style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 30, letterSpacing: 4, color: C.muted, marginLeft: 22 }}>
              N FACTORIAL
            </span>
          </div>
        </div>
      ) : null}

      {/* ---- code ---- */}
      <CodeBlock
        x={120}
        y={250}
        w={760}
        fontSize={26}
        title="permutations.py"
        code={PERMS_CODE}
        appearAt={codeAt}
        keys={keys}
        marks={[
          { line: 2, text: "used", color: C.amber, from: cue("c", "we track which numbers are used") + 8, to: chooseAt },
          { line: 10, text: "used.add(x)", color: C.amber, from: markAt, to: exploreAt },
          { line: 10, text: "path.append(x)", color: C.amber, from: appendAt, to: exploreAt },
          { line: 12, text: "used.remove(x)", color: C.red, from: unmarkAt, to: T.s.d },
          { line: 12, text: "path.pop()", color: C.red, from: popAt, to: T.s.d },
          { line: 10, text: "used.add(x)", color: C.amber, from: cue("e", "unchoose must undo") + 4, to: T.e.e + 40 },
          { line: 12, text: "used.remove(x)", color: C.red, from: cue("e", "unchoose must undo") + 4, to: T.e.e + 40 },
          { line: 10, text: "path.append(x)", color: C.amber, from: cue("e", "every single thing"), to: T.e.e + 40 },
          { line: 12, text: "path.pop()", color: C.red, from: cue("e", "every single thing"), to: T.e.e + 40 },
        ]}
        edits={[
          { line: 12, text: LINE12_BUG, at: e0 + 2 },
          { line: 12, text: LINE12_OK, at: ruleAt },
        ]}
      />

      {/* ---- the permutation tree ---- */}
      <DTree
        layout={L}
        nodeW={112}
        nodeH={58}
        font={28}
        cursor={cur ? { x: cur.x, y: cur.y, o: cursorO } : null}
        edge={(id) => {
          const a = appear[id];
          if (f < a) return null;
          const lit = onPath.has(id);
          const leftLit = bugDim > 0 && LEFT_PATH.includes(id) && f >= (bugWalk.find((k) => k.id === id)?.at ?? 0);
          const bl = blockedAt[id] !== undefined && f >= blockedAt[id] && bugDim > 0;
          const chosen = id === "r1" && f >= chooseAt && f < exploreAt + 2 ? 1 : 0;
          const dimmed = bugDim > 0 && !LEFT_PATH.includes(id) && !bl ? bugDim : 0;
          return {
            v: prog(f, a, 12),
            color: bl ? C.red : lit || leftLit ? C.red : chosen ? C.amber : undefined,
            width: lit || leftLit || chosen || bl ? 4 : 3,
            glow: lit ? 0.6 : 0,
            dash: bl ? "6 8" : undefined,
            dim: dimmed,
          };
        }}
        node={(id) => {
          const a = appear[id];
          if (f < a) return null;
          const n = L.byId[id];
          const levelFlash = n.depth > 0 && f >= lv[n.depth] && f < lv[n.depth] + 30 ? 1 - prog(f, lv[n.depth] + 8, 20) : 0;
          const six = n.isLeaf && f >= sixAt ? prog(f, sixAt + LEAVES.indexOf(id) * 3, 10) : 0;
          const tint = exploreTint(id);
          const bl = blockedAt[id] !== undefined && f >= blockedAt[id] && bugDim > 0 ? prog(f, blockedAt[id], 8) : 0;
          const inLeft = LEFT_PATH.includes(id);
          const bugSaved = id === "r123" && f >= savedBugAt && bugDim > 0 ? prog(f, savedBugAt, 10) : 0;
          const dim = bugDim > 0 && !inLeft && !bl ? bugDim : 0;
          const restored = f >= restoreAt && n.isLeaf ? prog(f, restoreAt + LEAVES.indexOf(id) * 4, 10) : 0;
          const mint = Math.max(bugDim > 0 ? bugSaved : six * (1 - prog(f, e0, 10)), restored);
          return {
            v: prog(f, a, 12),
            accent: bl > 0 ? C.red : mint > 0.05 ? C.mint : tint > 0.05 ? C.cyan : levelFlash > 0.05 ? C.amber : undefined,
            tint: bl > 0 ? bl : mint > 0.05 ? mint : tint,
            glow: bl > 0 ? 0.6 * bl : levelFlash > 0.05 ? levelFlash : mint > 0.05 ? 0.4 * mint : 0,
            dim,
            badge: bl > 0 ? { text: "USED", color: C.red, t: bl } : six > 0 && bugDim === 0 && f < e0 ? { text: String(LEAVES.indexOf(id) + 1), color: C.mint, t: six } : undefined,
          };
        }}
      />

      {/* state readouts */}
      <StateChip
        f={f}
        x={990}
        y={820}
        w={360}
        name="path"
        o={win(f, chooseAt - 4, T.s.d, 10, 10) + win(f, e0 + 2, Infinity, 10, 10)}
        vals={[
          { at: 0, text: "[]" },
          { at: appendAt, text: "[1]", color: C.amber },
          { at: popAt, text: "[]", color: C.red },
          { at: e0 + 6, text: "[1]", color: C.amber },
          { at: e0 + 18, text: "[1, 2]", color: C.amber },
          { at: e0 + 30, text: "[1, 2, 3]", color: C.amber },
          { at: cue("e", "So after the first permutation"), text: "[1, 2]", color: C.red },
          { at: cue("e", "So after the first permutation") + 22, text: "[1]", color: C.red },
          { at: cue("e", "no branch can choose anything") + 24, text: "[]", color: C.red },
          { at: restoreAt, text: "[]", color: C.mint },
        ]}
      />
      <StateChip
        f={f}
        x={1370}
        y={820}
        w={420}
        name="used"
        o={win(f, chooseAt - 4, T.s.d, 10, 10) + win(f, e0 + 2, Infinity, 10, 10)}
        vals={[
          { at: 0, text: "{}" },
          { at: markAt, text: "{1}", color: C.amber },
          { at: unmarkAt, text: "{}", color: C.red },
          { at: e0 + 6, text: "{1}", color: C.amber },
          { at: e0 + 18, text: "{1, 2}", color: C.amber },
          { at: e0 + 30, text: "{1, 2, 3}", color: C.amber },
          { at: cue("e", "So after the first permutation") - 6, text: "{1, 2, 3}  STUCK", color: C.red },
          { at: restoreAt, text: "{}", color: C.mint },
        ]}
      />
      <StateChip
        f={f}
        x={990}
        y={896}
        w={360}
        name="res"
        o={win(f, oneAt - 4, Infinity, 10, 10)}
        vals={[
          { at: 0, text: "[[1, 2, 3]]", color: C.red },
          { at: restoreAt, text: "all 6", color: C.mint },
        ]}
      />
      {f >= oneAt && f < restoreAt + 12 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: 1 - prog(f, restoreAt, 12) }}>
          <Stamp text="1 OF 6" at={oneAt + 10} x={1420} y={884} size={54} rotate={-5} />
        </div>
      ) : null}
      <Caps x={990} y={240} size={26} color={C.red} o={win(f, cue("e", "Every number stays marked as used") + 30, restoreAt, 10, 10)} ls={4}>
        NOTHING IS EVER UNMARKED
      </Caps>
      <Caps x={990} y={240} size={26} color={C.mint} o={prog(f, restoreAt + 4, 12)} ls={4}>
        UNMARK + POP → ALL 6 COME BACK
      </Caps>
      {/* pulse on the stuck set */}
      {f >= cue("e", "So after the first permutation") - 6 && f < restoreAt ? (
        <div
          style={{
            position: "absolute",
            left: 1366,
            top: 816,
            width: 428,
            height: 66,
            border: `2px solid ${C.red}`,
            opacity: 0.3 + 0.5 * pulse(f, 20),
            boxShadow: `0 0 18px ${alpha(C.red, 0.5)}`,
            clipPath: cut(10),
          }}
        />
      ) : null}
    </>
  );
};
