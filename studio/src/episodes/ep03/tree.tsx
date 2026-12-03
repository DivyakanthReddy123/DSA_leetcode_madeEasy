import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, prog, pulse } from "../../lib/anim";
import { SceneProps, useScene } from "../../lib/timeline";
import { layoutTree, subsetsTree } from "../../components/Tree";
import { Chip } from "../../components/Frame";
import { makeCue } from "./cues";
import { Caps, cursorAt, DTree, eulerTour, pathTo, win } from "./kit";

const SPEC = subsetsTree([1, 2, 3]);
const L = layoutTree(SPEC, { x: 470, y: 300, w: 1250, h: 470 });
/** leaves left → right — exactly the order the narration reads them */
const LEAVES = ["rTTT", "rTTS", "rTST", "rTSS", "rSTT", "rSTS", "rSST", "rSSS"];
const LEAF_CUES = ["One two three", "One two.", "One three", "One.", "Two three", "Two.", "Three.", "And empty"];
const EULER = eulerTour(SPEC);

export const TreeScene: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const cue = makeCue(T, "tree");
  const f = T.frame;

  // ---- reveal ---------------------------------------------------------------------------
  const appear: Record<string, number> = { r: cue("a", "Let's draw it"), rT: cue("b", "Take it"), rS: cue("b", "or skip it") + 3 };
  L.levels[2].forEach((id, k) => (appear[id] = cue("c", "the number two") - 2 + k * 4));
  L.levels[3].forEach((id, k) => (appear[id] = cue("c", "Then three") + k * 3));
  const eightAt = cue("c", "Eight leaves");

  // ---- leaves = subsets (beat d) -----------------------------------------------------------
  const leafAt: Record<string, number> = {};
  LEAVES.forEach((id, k) => (leafAt[id] = cue("d", LEAF_CUES[k]) - 2));
  const pathGlow = (id: string) => {
    let g = 0;
    for (const leaf of LEAVES) {
      const t0 = leafAt[leaf];
      if (f >= t0 && f < t0 + 44 && pathTo(L, leaf).includes(id)) g = Math.max(g, prog(f, t0, 6) * (1 - prog(f, t0 + 16, 26)));
    }
    return g;
  };

  // ---- beat e: pulse, then the code "walks" the tree ------------------------------------------
  const pulseFrom = cue("e", "Every backtracking problem");
  const walkAt = cue("e", "and your code") + 4;
  const STEP = 3.2;
  const keys = EULER.map((id, k) => ({ at: Math.round(walkAt + k * STEP), id }));
  const walkEnd = walkAt + EULER.length * STEP;
  const cur = cursorAt(f, keys, L, 4);
  const cursorO = f >= walkAt ? prog(f, walkAt, 6) * (1 - prog(f, walkEnd + 10, 10)) : 0;
  const visited = new Set(keys.filter((k) => k.at <= f).map((k) => k.id));
  const pulseT = f >= pulseFrom ? prog(f, pulseFrom, 10) * (1 - prog(f, walkAt, 10)) : 0;
  const breathe = pulseT * pulse(f - pulseFrom, 22);

  const rulerLevels = [
    { d: 0, n: "1", at: cue("b", "we decide about the number one") + 8 },
    { d: 1, n: "2", at: appear.rTT },
    { d: 2, n: "3", at: appear.rTTT },
  ];
  const x2At = cue("c", "two options each");

  // ---- beat a opening: "That in-or-out idea is the whole algorithm." — the IN / OUT pair (cold-open colours),
  //      on the tree's axis; it hands over to the root on "Let's draw it" -------------------------------------
  const ioIn = T.s.a + 6;
  const ioOut = appear.r - 6;
  const ioO = win(f, ioIn, ioOut, 12, 10);
  const ioX = L.byId.r.x;
  const ioChip = (k: number, text: string, col: string, bg: string) => {
    const t = prog(f, ioIn + 4 + k * 6, 12);
    return (
      <div
        style={{
          width: 230,
          height: 116,
          opacity: t,
          translate: `0px ${(1 - t) * 18}px`,
          background: bg,
          border: `3px solid ${col}`,
          clipPath: cut(12),
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          paddingTop: 6,
          fontFamily: FONT.display,
          fontSize: 76,
          letterSpacing: 4,
          color: col,
        }}
      >
        {text}
      </div>
    );
  };

  return (
    <>
      {/* IN / OUT (beat a opening) */}
      {ioO > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: ioO, translate: `0px ${-24 * prog(f, ioOut, 10)}px` }}>
          <Caps x={ioX - 400} w={800} y={418} align="center" size={28} color={C.muted} ls={8} o={prog(f, ioIn, 12)}>
            EACH NUMBER
          </Caps>
          <div style={{ position: "absolute", left: ioX - 400, width: 800, top: 478, display: "flex", justifyContent: "center", alignItems: "center", gap: 34 }}>
            {ioChip(0, "IN", C.mint, alpha(C.mint, 0.22))}
            <span style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 34, letterSpacing: 6, color: C.muted, opacity: prog(f, ioIn + 10, 12) }}>OR</span>
            {ioChip(1, "OUT", C.dim, C.panelSolid)}
          </div>
        </div>
      ) : null}

      {/* nums */}
      <div style={{ position: "absolute", left: 1490, top: 236, opacity: prog(f, cue("a", "one, two, three"), 12) }}>
        <Chip text="nums = [1, 2, 3]" color={C.text} size={26} style={{ fontFamily: FONT.mono, letterSpacing: 0 }} />
      </div>

      {/* level ruler */}
      {rulerLevels.map((r, i) => {
        const y = L.byId[L.levels[r.d][0]].y;
        const t = prog(f, r.at, 12);
        if (t <= 0) return null;
        const tx = prog(f, x2At + i * 5, 10);
        return (
          <div
            key={r.d}
            style={{
              position: "absolute",
              left: 130,
              top: y - 34,
              display: "flex",
              alignItems: "baseline",
              gap: 10,
              opacity: t,
              translate: `${(1 - t) * -20}px 0px`,
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT.head, fontWeight: 800, fontSize: 24, letterSpacing: 4, color: C.muted }}>DECIDE</span>
            <span style={{ fontFamily: FONT.display, fontSize: 60, lineHeight: 1, color: C.amber }}>{r.n}</span>
            <span style={{ fontFamily: FONT.display, fontSize: 40, lineHeight: 1, color: C.amber, opacity: tx }}>×2</span>
          </div>
        );
      })}
      <Caps x={130} y={L.byId.rTTT.y - 16} size={28} color={C.mint} o={prog(f, cue("d", "And every leaf is a subset") + 10, 12)} ls={5}>
        = SUBSETS
      </Caps>

      {/* the tree */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, scale: String(1 + 0.012 * breathe), transformOrigin: "1095px 540px" }}>
        <DTree
          layout={L}
          nodeW={150}
          nodeH={60}
          font={30}
          edgeFont={26}
          cursor={cur ? { x: cur.x, y: cur.y, o: cursorO } : null}
          edge={(id) => {
            const a = appear[id];
            if (f < a) return null;
            const g = pathGlow(id);
            const e = L.byId[id].edge;
            return {
              v: prog(f, a, 12),
              color: g > 0.05 ? C.mint : alpha(C.text, 0.38 + 0.3 * breathe),
              width: g > 0.05 ? 4 : 3,
              glow: g,
              label: e ? { text: e, color: e === "skip" ? C.muted : C.amber, t: prog(f, a + 6, 10) } : undefined,
            };
          }}
          node={(id) => {
            const a = appear[id];
            if (f < a) return null;
            const isLeaf = L.byId[id].isLeaf;
            const k = LEAVES.indexOf(id);
            const lt = k >= 0 && f >= leafAt[id] ? prog(f, leafAt[id], 10) : 0;
            const flash = isLeaf && f >= eightAt ? 1 - prog(f, eightAt + 4, 22) : 0;
            const walked = cursorO > 0 && visited.has(id);
            return {
              v: prog(f, a, 12),
              accent: lt > 0 ? C.mint : flash > 0.05 ? C.text : walked ? alpha(C.red, 0.8) : undefined,
              tint: lt,
              glow: lt > 0 ? 0.35 + 0.65 * (1 - prog(f, leafAt[id] + 8, 20)) : flash,
              badge: lt > 0 ? { text: String(k + 1), color: C.mint, t: lt } : undefined,
            };
          }}
        />
      </div>

      {/* bottom captions */}
      <div
        style={{
          position: "absolute",
          left: 0,
          width: 1920,
          top: 868,
          textAlign: "center",
          opacity: win(f, cue("c", "Three decisions"), cue("d", "All eight") - 8, 12, 8),
          fontFamily: FONT.display,
          fontSize: 76,
          lineHeight: 1,
          letterSpacing: 4,
          color: C.text,
          whiteSpace: "nowrap",
        }}
      >
        2 × 2 × 2
        <span style={{ color: C.mint, opacity: prog(f, eightAt, 10) }}> = 8 LEAVES</span>
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          width: 1920,
          top: 880,
          display: "flex",
          justifyContent: "center",
          gap: 36,
          opacity: win(f, cue("d", "All eight"), T.s.e, 10, 10),
          fontFamily: FONT.head,
          fontWeight: 800,
          fontSize: 40,
          letterSpacing: 6,
          whiteSpace: "nowrap",
        }}
      >
        <span style={{ color: C.mint }}>ALL 8 SUBSETS</span>
        <span style={{ color: C.text, opacity: prog(f, cue("d", "none repeated"), 10) }}>· NONE REPEATED</span>
        <span style={{ color: C.text, opacity: prog(f, cue("d", "none missing"), 10) }}>· NONE MISSING</span>
      </div>
      <div style={{ position: "absolute", left: 0, width: 1920, top: 848, textAlign: "center", opacity: prog(f, cue("e", "This is a decision tree") + 10, 12) }}>
        <div style={{ fontFamily: FONT.display, fontSize: 84, lineHeight: 1, letterSpacing: 8, color: C.text }}>
          DECISION <span style={{ color: C.red }}>TREE</span>
        </div>
        <div
          style={{
            marginTop: 10,
            fontFamily: FONT.head,
            fontWeight: 700,
            fontSize: 28,
            letterSpacing: 6,
            color: C.muted,
            opacity: prog(f, walkAt, 12),
          }}
        >
          YOUR CODE = A WALK THROUGH IT
        </div>
      </div>
    </>
  );
};
