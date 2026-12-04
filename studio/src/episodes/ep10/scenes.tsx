import React from "react";
import { C, FONT, cut } from "../../theme";
import { alpha, EASE_IN_OUT, mix, mixCss, prog, pulse } from "../../lib/anim";
import { useCurrentFrame } from "../../lib/time";
import { SceneProps, useScene } from "../../lib/timeline";
import { CodeBlock } from "../../components/CodeBlock";
import { EpisodeTitle, PatternCardView, Teaser } from "../../components/Cards";
import { Chip, Stamp, Wordmark } from "../../components/Frame";
import { PROBLEMS } from "../../lib/problems";
import { Big, Check, FULL, HEAD, Label, LOOP, LoopRing, MatchGrid, MONO, Morph, SOFT, Tag, Terminal, TRow, vis } from "./kit";
import { Board, byDepth, pathOf, Pill, TrieGeo, TrieSpec, TrieView, trieXY, TTag, WordTiles } from "./trie";
// every number, trie, trace and code listing below comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

const fmt = (n: number) => n.toLocaleString("en-US");
const spec = (s: unknown) => s as TrieSpec;
const S4 = spec(N.small.trie);
const BIG = spec(N.prove.big);
const FAILT = spec(N.stress.fail);
const WORDS = S4.words;

/** a readout line that cross-fades between states */
const Readout: React.FC<{ x: number; y: number; w: number; states: { at: number; text: React.ReactNode }[]; until?: number; dur?: number }> = ({ x, y, w, states, until, dur = 10 }) => {
  const f = useCurrentFrame();
  const o = until !== undefined ? 1 - prog(f, until, 10, EASE_IN_OUT) : 1;
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o }}>
      <Morph dur={dur} style={{ width: w }} states={[{ at: -1e6, text: <div style={{ width: w }} /> }, ...states.map((s) => ({ at: s.at, text: <div style={{ width: w }}>{s.text}</div> }))]} />
    </div>
  );
};
const Body: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 34, color = C.text, style }) => (
  <div style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: size, lineHeight: 1.25, color, ...style }}>{children}</div>
);
/** a titled column that eases in and out */
const Column: React.FC<{ x: number; y: number; w: number; at: number; until?: number; children: React.ReactNode }> = ({ x, y, w, at, until, children }) => {
  const f = useCurrentFrame();
  const o = vis(f, at, until, 12, 10);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, width: w, opacity: o, translate: `0px ${(1 - prog(f, at, 12, SOFT)) * 14}px` }}>{children}</div>;
};
/**
 * A number that changes at given frames. Discrete steps cross-fade (a digit swapped in one frame reads as a pop);
 * `roll` counts through every whole number instead (for big ranges, where the digits move on every frame).
 */
const Count: React.FC<{ keys: { at: number; v: number }[]; size?: number; color?: string; dur?: number; roll?: boolean }> = ({ keys, size = 110, color = C.text, dur = 10, roll }) => {
  const f = useCurrentFrame();
  if (!roll) {
    return <Morph dur={8} dy={Math.round(size * 0.12)} style={{ height: size }} states={keys.map((k, i) => ({ at: i === 0 ? -1e6 : k.at, text: <Big size={size} color={color}>{fmt(k.v)}</Big> }))} />;
  }
  let v = keys.length ? keys[0].v : 0;
  let start = -1e9;
  let from = v;
  for (const k of keys) {
    if (k.at > f) break;
    from = mix(from, v, prog(k.at, start, dur, EASE_IN_OUT));
    v = k.v;
    start = k.at;
  }
  const cur = Math.round(mix(from, v, prog(f, start, dur, EASE_IN_OUT)));
  return <Big size={size} color={color}>{fmt(cur)}</Big>;
};
const Code: React.FC<{ children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties }> = ({ children, color = C.cyan, size = 30, style }) => (
  <div style={{ ...MONO, fontSize: size, color, padding: "10px 16px 8px", background: alpha("#081017", 0.94), border: `2px solid ${alpha(color, 0.7)}`, clipPath: cut(10), display: "inline-block", ...style }}>{children}</div>
);

/* ======================================================================= *
 * 01 · THE PROBLEM — a search box; LC 208; steps 1 and 2                   *
 * ======================================================================= */
const GP: TrieGeo = { cx: 1500, top: 330, dx: 150, levelH: 110, r: 30 };

/* @scene open */
export const Open: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const O = N.open;
  const p208 = PROBLEMS[208];
  /* b · the search box */
  const boxAt = T.s.b;
  const typeC = T.word("b", "C, then A");
  const typeA = T.word("b", "then A");
  const offersAt = T.word("b", "and it offers");
  const sugAt = [T.word("b", "cat, car, and card"), T.word("b", "car, and card"), T.word("b", "and card")];
  const howAt = T.word("b", "How does it find them");
  const withoutAt = T.word("b", "without reading the whole dictionary");
  const boxOut = T.s.c - 2;
  /* c · the problem */
  const lcAt = T.s.c;
  const trieAt = T.word("c", "a trie, or prefix tree");
  const insAt = T.word("c", "Insert a word");
  const seaAt = T.word("c", "Search for a whole word");
  const swAt = T.word("c", "And starts with");
  const beginAt = T.word("c", "does any word begin");
  const probOut = T.s.d - 4;
  /* e · constraints */
  const conAt = T.s.e + 6;
  const callsAt = T.word("e", "Up to thirty thousand calls");
  const lettersAt = T.word("e", "on words up to two thousand letters");
  const readsAt = T.word("e", "Each call reads its word anyway");
  const budgetAt = T.word("e", "so the budget is O(m)");
  const lengthAt = T.word("e", "the word's length");
  const howeverAt = T.word("e", "however many words are stored");
  const conOut = T.s.f - 2;
  /* f · brute force */
  const twoAt = T.s.f;
  const listAt = T.word("f", "Keep a plain list");
  const everyAt = T.word("f", "and check every word");
  const fifteenAt = T.word("f", "Fifteen thousand words");
  const timesAt = T.word("f", "times fifteen thousand queries");
  const overAt = T.word("f", "over two hundred million checks");
  const slowAt = T.word("f", "Too slow");
  const rightAt = T.word("f", "but obviously right");
  const oracleAt = T.word("f", "Keep it as your oracle");
  const caret = 0.35 + 0.65 * pulse(f, 30);
  const typed = (at: number) => prog(f, at, 5, SOFT);
  const SCAN = O.scan as string[];
  const HITS = O.scanHits as boolean[];
  const scanAt = (k: number) => everyAt + 8 + k * 6;
  return (
    <>
      <EpisodeTitle code={script.code} title={script.title} tagline={script.tagline} at={Math.max(0, T.s.a - 12)} until={T.s.b - 8} />

      {/* ---------------- b: the search box ---------------- */}
      {f >= boxAt && f < boxOut + 12 ? (
        <div style={{ ...FULL, opacity: vis(f, boxAt, boxOut, 12, 10) }}>
          <div style={{ position: "absolute", left: 220, top: 296, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>SEARCH</div>
          <div style={{ position: "absolute", left: 220, top: 334, width: 820, height: 96, background: C.panelSolid, border: `3px solid ${mixCss(C.line, C.cyan, prog(f, typeC - 8, 10, SOFT))}`, clipPath: cut(18), boxSizing: "border-box", translate: `0px ${(1 - prog(f, boxAt, 14, SOFT)) * 18}px` }}>
            <svg width={64} height={64} style={{ position: "absolute", left: 24, top: 14 }}>
              <circle cx={26} cy={26} r={15} stroke={C.muted} strokeWidth={4} fill="none" />
              <line x1={37} y1={37} x2={52} y2={52} stroke={C.muted} strokeWidth={5} strokeLinecap="round" />
            </svg>
            <div style={{ position: "absolute", left: 104, top: 0, height: 90, display: "flex", alignItems: "center", ...MONO, fontSize: 50, color: C.text }}>
              <span style={{ display: "inline-block", width: 30 * typed(typeC), overflow: "hidden", opacity: typed(typeC) }}>c</span>
              <span style={{ display: "inline-block", width: 30 * typed(typeA), overflow: "hidden", opacity: typed(typeA) }}>a</span>
              <span style={{ display: "inline-block", width: 4, height: 52, marginLeft: 6, background: C.cyan, opacity: caret }} />
            </div>
          </div>
          {/* the dropdown */}
          {f >= offersAt - 4 ? (
            <div style={{ position: "absolute", left: 220, top: 440, width: 820, height: 3 * 78 + 16, background: alpha(C.panelSolid, 0.96), border: `2px solid ${C.line}`, clipPath: cut(14), opacity: prog(f, offersAt - 4, 10, SOFT), boxSizing: "border-box" }}>
              {["cat", "car", "card"].map((w, k) => {
                const t = prog(f, sugAt[k], 10, SOFT);
                const lit = k === 0 ? 1 : 0;
                return (
                  <div key={w} style={{ position: "absolute", left: 8, right: 8, top: 8 + k * 78, height: 74, display: "flex", alignItems: "center", gap: 18, paddingLeft: 92, opacity: t, translate: `${(1 - t) * 18}px 0px`, background: lit ? alpha(C.cyan, 0.07) : undefined }}>
                    <span style={{ ...MONO, fontSize: 40, color: C.amber }}>ca</span>
                    <span style={{ ...MONO, fontSize: 40, color: C.text, marginLeft: -18 }}>{w.slice(2)}</span>
                  </div>
                );
              })}
            </div>
          ) : null}
          <Tag at={howAt} until={boxOut} x={220} y={712}>
            <Body size={40} color={C.amber}>
              How does it find them?
            </Body>
          </Tag>
          {/* the dictionary: every stored word */}
          <div style={{ position: "absolute", left: 1250, top: 276, width: 520, height: 640, background: alpha(C.panelSolid, 0.75), border: `2px solid ${C.line}`, clipPath: cut(18), opacity: 0.55 + 0.45 * prog(f, withoutAt - 6, 12, SOFT), boxSizing: "border-box" }}>
            <div style={{ position: "absolute", left: 30, top: 24, ...HEAD, fontSize: 22, letterSpacing: 4, color: C.muted }}>THE WHOLE DICTIONARY</div>
            {(O.dict as string[]).map((w, k) => {
              const col = Math.floor(k / 8);
              const row = k % 8;
              const t = prog(f, boxAt + 10 + k * 2, 10, SOFT);
              const sc = withoutAt + 4 + k * 2;
              const hot = prog(f, sc, 4, SOFT) * (1 - prog(f, sc + 8, 8, EASE_IN_OUT));
              const read = prog(f, sc, 6, SOFT);
              return (
                <div key={w} style={{ position: "absolute", left: 40 + col * 240, top: 82 + row * 64, ...MONO, fontSize: 32, color: mixCss(mixCss(C.muted, C.text, read * 0.6), C.amber, hot), opacity: t, textShadow: hot > 0 ? `0 0 12px ${alpha(C.amber, 0.6 * hot)}` : undefined }}>
                  {w}
                </div>
              );
            })}
          </div>
          <Tag at={withoutAt + 4 + 16 * 2 + 4} until={boxOut} x={1510} y={856} center>
            <Chip text="READ EVERY WORD?" color={C.red} size={24} />
          </Tag>
        </div>
      ) : null}

      {/* ---------------- c: LC 208 ---------------- */}
      <Tag at={lcAt + 2} until={probOut} x={170} y={280}>
        <div style={{ width: 900 }}>
          <Label color={C.red} size={24}>
            THE PROBLEM
          </Label>
          <div style={{ marginTop: 14 }}>
            <Chip text={`LEETCODE ${p208.id} · ${p208.title.toUpperCase()}`} color={C.red} size={26} />
          </div>
          <div style={{ marginTop: 12 }}>
            <Label size={22}>{`${p208.difficulty.toUpperCase()} · ≈${p208.rating} EST. RATING`}</Label>
          </div>
          <div style={{ marginTop: 26, display: "flex", alignItems: "baseline", gap: 24, opacity: prog(f, trieAt, 12, SOFT), translate: `${(1 - prog(f, trieAt, 12, SOFT)) * 16}px 0px` }}>
            <Big size={112}>TRIE</Big>
            <Label size={32} color={C.amber}>
              = PREFIX TREE
            </Label>
            <Label size={22} color={C.muted}>
              (SAY “TRY”)
            </Label>
          </div>
        </div>
      </Tag>
      {[
        { at: insAt, code: "insert(word)", what: "store a word" },
        { at: seaAt, code: "search(word)", what: "was this exact word inserted?" },
        { at: swAt, code: "startsWith(prefix)", what: "does any word begin with it?" },
      ].map((r, k) => (
        <Tag key={r.code} at={r.at} until={probOut} x={170} y={604 + k * 96}>
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <Code style={{ width: 380 }}>{r.code}</Code>
            <Body size={30} color={k === 2 ? mixCss(C.muted, C.text, prog(f, beginAt, 12, SOFT)) : C.muted}>
              {r.what}
            </Body>
          </div>
        </Tag>
      ))}
      <TrieView
        spec={S4}
        geo={GP}
        appear={byDepth(S4, trieAt + 4, 6)}
        ends={Object.fromEntries(WORDS.map((w, k) => [w, trieAt + 34 + k * 4]))}
        until={probOut}
        paths={[
          { ids: ["", ...pathOf("card")], at: insAt + 4, until: seaAt, color: C.mint, dur: 20, width: 7 },
          { ids: ["", ...pathOf("car")], at: seaAt + 4, until: swAt, color: C.amber, dur: 18, width: 7 },
          { ids: ["", ...pathOf("ca")], at: swAt + 4, color: C.cyan, dur: 14, width: 7 },
        ]}
        hulls={[{ root: "ca", at: beginAt + 4, color: C.cyan, pad: 14 }]}
      />
      <Tag at={trieAt + 30} until={probOut} x={GP.cx} y={846} center>
        <Label size={22}>EACH PATH DOWN SPELLS A PREFIX</Label>
      </Tag>

      {/* ---------------- d: the solver's loop, big, then docked in the corner ---------------- */}
      <LoopRing
        keys={[
          { at: T.s.e, step: 1 },
          { at: T.s.f, step: 2 },
        ]}
        big={{
          at: T.s.d + 2,
          dock: T.s.e - 14,
          nodeAts: LOOP.map((_, i) => T.s.d + 14 + i * 7),
          glowAt: [
            { step: 1, at: T.word("d", "from constraints") },
            { step: 7, at: T.word("d", "to stress test") },
          ],
        }}
      />

      {/* ---------------- e: step 1, constraints ---------------- */}
      <Column x={170} y={292} w={860} at={conAt} until={conOut}>
        <div style={{ position: "relative", height: 262, background: C.panel, border: `2px solid ${C.line}`, clipPath: cut(22) }}>
          <div style={{ position: "absolute", left: 36, top: 28, ...HEAD, fontSize: 26, color: C.red }}>CONSTRAINTS · READ THEM FIRST</div>
          {[
            { at: callsAt, t: "≤ 3·10⁴ calls in total" },
            { at: lettersAt, t: "1 ≤ word.length, prefix.length ≤ 2000" },
            { at: lettersAt + 26, t: "lowercase English letters" },
          ].map((l, k) => (
            <div key={k} style={{ position: "absolute", left: 36, top: 84 + k * 56, ...MONO, fontSize: 32, color: k === 2 ? C.muted : C.text, opacity: prog(f, l.at, 12, SOFT), translate: `${(1 - prog(f, l.at, 12, SOFT)) * 20}px 0px` }}>
              {l.t}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 40, opacity: prog(f, budgetAt, 12, SOFT), translate: `${(1 - prog(f, budgetAt, 12, SOFT)) * 18}px 0px` }}>
          <Label size={24} color={C.mint}>
            THE BUDGET
          </Label>
          <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 20 }}>
            <Chip text="O(m) PER CALL" color={C.mint} solid size={40} />
          </div>
        </div>
        <div style={{ marginTop: 22, opacity: prog(f, lengthAt, 12, SOFT) }}>
          <Body size={32} color={C.muted}>
            m = the word's length
          </Body>
        </div>
      </Column>
      <Column x={1120} y={296} w={690} at={readsAt - 4} until={conOut}>
        <Label size={22}>ONE CALL: READ THE WORD</Label>
      </Column>
      <WordTiles
        x={1120}
        y={344}
        word={O.budgetWord}
        at={readsAt - 2}
        until={conOut}
        size={92}
        gap={14}
        head={O.budgetWord.split("").map((_, k) => ({ at: readsAt + 10 + k * 9, k }))}
        headUntil={budgetAt + 10}
        hl={O.budgetWord.split("").map((_, k) => ({ at: readsAt + 10 + k * 9, until: budgetAt + 10, cells: [k], color: C.red }))}
      />
      <Readout
        x={1120}
        y={472}
        w={690}
        until={conOut}
        states={[
          ...O.budgetWord.split("").map((_, k) => ({ at: readsAt + 10 + k * 9, text: <span style={{ ...MONO, fontSize: 30, color: C.text }}>step {k + 1}</span> })),
          { at: readsAt + 10 + O.budgetWord.length * 9 + 4, text: <span style={{ ...MONO, fontSize: 30, color: C.mint }}>m = {O.budgetWord.length} letters → {O.budgetWord.length} steps</span> },
        ]}
      />
      <Column x={1120} y={580} w={690} at={howeverAt} until={conOut}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <Label size={22}>WORDS STORED</Label>
            <Count keys={[{ at: howeverAt, v: 4 }, { at: howeverAt + 12, v: O.half }]} size={96} color={C.amber} />
            <div style={{ width: 420, height: 8, marginTop: 4, background: alpha(C.text, 0.08), clipPath: cut(3) }}>
              <div style={{ width: `${100 * (0.02 + 0.98 * prog(f, howeverAt + 12, 36, EASE_IN_OUT))}%`, height: "100%", background: alpha(C.amber, 0.8) }} />
            </div>
          </div>
          <div>
            <Label size={22}>STEPS FOR THIS CALL</Label>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <Big size={96} color={C.mint}>
                {O.budgetWord.length}
              </Big>
              <span style={{ opacity: prog(f, howeverAt + 50, 10, SOFT) }}>
                <Check ok size={64} />
              </span>
              <span style={{ opacity: prog(f, howeverAt + 50, 10, SOFT) }}>
                <Label size={22} color={C.mint}>
                  STILL {O.budgetWord.length}
                </Label>
              </span>
            </div>
          </div>
        </div>
      </Column>

      {/* ---------------- f: step 2, brute force ---------------- */}
      <CodeBlock
        x={150}
        y={262}
        w={N.widths.brute.w}
        fontSize={N.widths.brute.fs}
        title="brute.py"
        code={O.bruteCode}
        appearAt={twoAt + 4}
        keys={[
          { at: twoAt + 4, reveal: 13 },
          { at: listAt, hl: [3], color: C.amber, tag: "A PLAIN LIST" },
          { at: everyAt - 10, hl: [] },
          { at: everyAt, hl: [11, 12, 13], color: C.red, tag: "CHECK EVERY WORD" },
          { at: fifteenAt, hl: [8, 9, 10, 11, 12, 13], color: C.red, tag: "EVERY QUERY SCANS IT ALL" },
          { at: oracleAt, hl: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], color: C.amber, tag: "THE ORACLE" },
        ]}
      />
      <Tag at={everyAt - 6} x={960} y={268}>
        <span style={{ ...MONO, fontSize: 28, color: C.muted }}>
          &gt;&gt;&gt; startsWith(<span style={{ color: C.amber }}>'{O.scanQ}'</span>)
        </span>
      </Tag>
      {SCAN.map((w, k) => {
        const t = prog(f, everyAt - 2 + k * 2, 10, SOFT);
        if (t <= 0) return null;
        const sc = scanAt(k);
        const done = prog(f, sc, 6, SOFT);
        const hot = prog(f, sc, 4, SOFT) * (1 - prog(f, sc + 6, 8, EASE_IN_OUT));
        const hit = HITS[k];
        return (
          <div key={w} style={{ position: "absolute", left: 960, top: 318 + k * 48, width: 420, height: 44, display: "flex", alignItems: "center", gap: 18, opacity: t, translate: `${(1 - t) * 14}px 0px` }}>
            <div style={{ position: "absolute", inset: 0, background: alpha(hit ? C.mint : C.red, 0.1 * hot + (hit ? 0.06 * done : 0)), borderLeft: `3px solid ${mixCss(C.line, hit ? C.mint : C.red, Math.max(hot, hit ? done : 0))}` }} />
            <span style={{ position: "relative", left: 18, ...MONO, fontSize: 30, color: hit ? mixCss(C.text, C.mint, done) : mixCss(C.text, C.dim, done * 0.6), width: 120 }}>{w}</span>
            <span style={{ position: "relative", left: 18, opacity: done, ...MONO, fontSize: 26, color: hit ? C.mint : C.dim }}>{hit ? "✓ starts with ca" : "✗"}</span>
          </div>
        );
      })}
      <Tag at={scanAt(SCAN.length - 1) + 8} x={960} y={712}>
        <Label size={22} color={C.red}>
          {SCAN.length} WORDS STORED → {SCAN.length} CHECKS, EVERY QUERY
        </Label>
      </Tag>
      <Tag at={fifteenAt} x={960} y={760}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
          <Big size={72}>{fmt(O.half)}</Big>
          <span style={{ opacity: prog(f, timesAt, 10, SOFT), display: "flex", alignItems: "baseline", gap: 16 }}>
            <Big size={72} color={C.muted}>
              ×
            </Big>
            <Big size={72}>{fmt(O.half)}</Big>
          </span>
        </div>
      </Tag>
      <Tag at={overAt} x={960} y={838}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <Big size={72} color={C.red}>
            = 2.25·10⁸ CHECKS
          </Big>
          <span style={{ opacity: prog(f, overAt + 20, 10, SOFT), ...MONO, fontSize: 24, color: C.muted }}>≈ {O.seconds} s at 10⁷ a second</span>
        </div>
      </Tag>
      <Readout
        x={150}
        y={868}
        w={720}
        states={[
          {
            at: slowAt,
            text: (
              <div style={{ display: "flex", gap: 16 }}>
                <Chip text="TOO SLOW ✗" color={C.red} size={26} />
                <span style={{ opacity: prog(f, rightAt, 10, SOFT) }}>
                  <Chip text="OBVIOUSLY RIGHT ✓" color={C.mint} size={26} />
                </span>
              </div>
            ),
          },
          { at: oracleAt + 4, text: <Chip text="ORACLE · THE TRIE MUST MATCH IT" color={C.amber} solid size={26} /> },
        ]}
      />
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 02 · SMALL CASES — cat, car, card, dog: 13 letters, 8 nodes (step 3)     *
 * ======================================================================= */
const GS: TrieGeo = { cx: 1000, top: 310, dx: 200, levelH: 128, r: 40 };
const WROW = (k: number) => 300 + k * 92;

/* @scene small */
export const Small: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const S = N.small;
  /* a */
  const threeAt = T.word("a", "Step three");
  const wordAt = [T.word("a", "cat, car"), T.word("a", "car, card"), T.word("a", "card, and dog"), T.word("a", "and dog")];
  const pathAt = T.word("a", "Each word is a path from the root");
  const perAt = T.word("a", "one letter per node");
  const shareAt = T.word("a", "and words that begin alike share");
  const howAt = T.word("a", "How many nodes go below the root?");
  /* b */
  const eightAt = T.s.b;
  const shareAt2 = T.word("b", "Cat, car, and card share C and A");
  const addsAt = T.word("b", "and card adds just one letter to car");
  const thirteenAt = T.word("b", "Thirteen letters, stored in eight nodes");
  /* c */
  const butAt = T.s.c;
  const aloneAt = T.word("c", "so a path alone can't say which words went in");
  const markAt = T.word("c", "Mark each node where a word ends");
  // cat's path is drawn in a, one letter per node: each letter flies from its tile into its node; the rest in b
  const catAt = [perAt + 6, perAt + 18, perAt + 30];
  const FLY = 36;
  const buildAt: Record<string, number> = { car: eightAt + 4, card: eightAt + 16, d: eightAt + 28, do: eightAt + 36, dog: eightAt + 44 };
  const appear: Record<string, number> = { "": pathAt + 2, c: catAt[0], ca: catAt[1], cat: catAt[2], ...buildAt };
  const endAt: Record<string, number> = Object.fromEntries(WORDS.map((w, k) => [w, markAt + 6 + k * 7]));
  const tileHl = [
    // cat's letters light as its path is drawn
    ...[0, 1, 2].map((k) => ({ w: 0, at: catAt[k] - FLY, until: catAt[k] + 26, cells: [k], color: C.mint })),
    // car shares c, a (a)
    { w: 1, at: shareAt + 4, until: T.s.b, cells: [0, 1], color: C.amber },
    // the new nodes of b
    { w: 1, at: buildAt.car, until: buildAt.car + 24, cells: [2], color: C.mint },
    { w: 2, at: buildAt.card, until: buildAt.card + 24, cells: [3], color: C.mint },
    { w: 3, at: buildAt.d, until: buildAt.dog + 24, cells: [0, 1, 2], color: C.mint },
    // shared beginnings (b)
    { w: 0, at: shareAt2 + 4, until: thirteenAt, cells: [0, 1], color: C.amber },
    { w: 1, at: shareAt2 + 8, until: thirteenAt, cells: [0, 1], color: C.amber },
    { w: 2, at: shareAt2 + 12, until: thirteenAt, cells: [0, 1], color: C.amber },
    { w: 2, at: addsAt + 4, until: thirteenAt, cells: [3], color: C.mint },
    // car is the start of card (c)
    { w: 1, at: butAt + 4, until: markAt, cells: [0, 1, 2], color: C.amber },
    { w: 2, at: butAt + 10, until: markAt, cells: [0, 1, 2], color: C.amber },
  ];
  const endTags: TTag[] = WORDS.map((w) => ({ id: w, at: endAt[w] + 4, until: T.e.c + 30, text: "end", color: C.mint, size: 18, side: "right" as const }));
  return (
    <>
      <LoopRing
        visited={[1]}
        keys={[
          { at: 0, step: 2 },
          { at: threeAt, step: 3 },
        ]}
      />
      {/* the four words */}
      <Tag at={wordAt[0] - 8} x={170} y={258}>
        <Label size={22}>FOUR WORDS</Label>
      </Tag>
      {WORDS.map((w, k) => (
        <WordTiles key={w} x={170} y={WROW(k)} word={w} at={wordAt[k]} size={64} gap={8} hl={tileHl.filter((h) => h.w === k)} />
      ))}
      {["c", "ca", "cat"].map((id, k) => {
        const t0 = catAt[k] - FLY;
        if (f < t0 || f > catAt[k] + 4) return null;
        const tt = prog(f, t0, FLY, EASE_IN_OUT);
        const from = { x: 170 + k * 72 + 32, y: WROW(0) + 32 };
        const to = trieXY(S4, GS, id);
        const o = Math.min(prog(f, t0, 4, SOFT), 1 - prog(f, catAt[k] - 2, 6, EASE_IN_OUT));
        return (
          <div key={id} style={{ position: "absolute", left: mix(from.x, to.x, tt), top: mix(from.y, to.y, tt) - 50 * Math.sin(Math.PI * tt), translate: "-50% -50%", opacity: o }}>
            <Pill text={WORDS[0][k]} color={C.mint} solid size={34} glow={1} />
          </div>
        );
      })}
      <TrieView
        spec={S4}
        geo={GS}
        appear={appear}
        rootLabel="ROOT"
        ends={endAt}
        endGlow={WORDS.map((w) => ({ id: w, at: endAt[w], until: endAt[w] + 30 }))}
        roles={[
          ...["c", "ca", "cat"].map((id, k) => ({ id, at: catAt[k], until: catAt[k] + 26, color: C.mint })),
          { id: "c", at: shareAt + 4, until: T.s.b, color: C.amber },
          { id: "ca", at: shareAt + 8, until: T.s.b, color: C.amber },
          ...Object.entries(buildAt).map(([id, at]) => ({ id, at, until: at + 24, color: C.mint })),
          { id: "c", at: shareAt2 + 4, until: thirteenAt, color: C.amber },
          { id: "ca", at: shareAt2 + 8, until: thirteenAt, color: C.amber },
          { id: "card", at: addsAt + 4, until: thirteenAt, color: C.mint },
          { id: "c", at: butAt + 4, until: markAt, color: C.amber },
          { id: "ca", at: butAt + 8, until: markAt, color: C.amber },
          { id: "car", at: butAt + 12, until: markAt, color: C.amber },
        ]}
        rings={[
          { id: "c", at: shareAt + 4, until: T.s.b, color: C.amber },
          { id: "ca", at: shareAt + 8, until: T.s.b, color: C.amber },
          { id: "car", at: aloneAt, until: markAt + 4, color: C.amber },
        ]}
        paths={[
          { ids: ["", "c", "ca", "car"], at: butAt + 4, until: markAt, color: C.amber, dur: 18, width: 7 },
          { ids: ["car", "card"], at: butAt + 22, until: markAt, color: alpha(C.amber, 0.45), dur: 10, width: 5 },
        ]}
        tags={[
          { id: "car", at: aloneAt + 4, until: markAt + 4, text: "a word?", color: C.amber, side: "left", size: 20 },
          ...endTags,
        ]}
      />
      {/* the counters */}
      <Column x={1440} y={300} w={370} at={wordAt[0]}>
        <Label size={22}>LETTERS</Label>
        <Count keys={[{ at: wordAt[0], v: S.cumLetters[0] }, { at: wordAt[1], v: S.cumLetters[1] }, { at: wordAt[2], v: S.cumLetters[2] }, { at: wordAt[3], v: S.cumLetters[3] }]} />
      </Column>
      <Column x={1440} y={470} w={370} at={howAt}>
        <Label size={22}>NODES BELOW THE ROOT</Label>
        <Morph
          dy={10}
          style={{ height: 112 }}
          states={[
            {
              at: -1e6,
              text: (
                <Big size={110} color={C.amber} style={{ opacity: 0.6 + 0.4 * pulse(f, 30) }}>
                  ?
                </Big>
              ),
            },
            { at: eightAt + 2, text: <Count keys={[{ at: eightAt + 2, v: S.cumNodes[0] }, { at: buildAt.car, v: S.cumNodes[1] }, { at: buildAt.card, v: S.cumNodes[2] }, { at: buildAt.dog, v: S.cumNodes[3] }]} color={C.mint} dur={8} /> },
          ]}
        />
      </Column>
      <Tag at={thirteenAt} until={butAt} x={1440} y={650}>
        <div style={{ width: 360 }}>
          <Chip text={`${S.letters} LETTERS → ${S.nodes} NODES`} color={C.mint} solid size={26} />
          <Body size={28} color={C.muted} style={{ marginTop: 16 }}>
            shared beginnings
            <br />
            are stored once
          </Body>
        </div>
      </Tag>
      <Tag at={aloneAt} until={markAt} x={1440} y={650}>
        <Body size={30} color={C.amber} style={{ width: 360 }}>
          car: a word,
          <br />
          or just the start
          <br />
          of card?
        </Body>
      </Tag>
      <Tag at={markAt + 4} x={1440} y={650}>
        <div style={{ width: 370 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ width: 40, height: 40, borderRadius: "50%", border: `3px solid ${C.mint}`, boxShadow: `0 0 12px ${alpha(C.mint, 0.5)}`, boxSizing: "border-box" }} />
            <Label size={22} color={C.mint}>
              A WORD ENDS HERE
            </Label>
          </div>
          <div style={{ marginTop: 18, opacity: prog(f, endAt.dog + 8, 10, SOFT) }}>
            <Chip text={`${S.ends.length} MARKS · ${WORDS.length} WORDS`} color={C.mint} solid size={24} />
          </div>
        </div>
      </Tag>
      <Tag at={howAt} until={eightAt + 2} x={nodeLeft()} y={GS.top + 10}>
        <Chip text="HOW MANY NODES?" color={C.amber} size={22} />
      </Tag>
    </>
  );
};
/** x of the "how many" chip: left of the root, clear of the trie */
function nodeLeft() {
  return trieXY(S4, GS, "").x + 54;
}
/* @end */

/* ======================================================================= *
 * 03 · BUILD IT — the node, insert, walk / search / startsWith (step 4)    *
 * ======================================================================= */
const GR: TrieGeo = { cx: 1400, top: 330, dx: 170, levelH: 105, r: 34 };

/* @scene reduce */
export const Reduce: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const R = N.reduce;
  const LN = R.lines as Record<string, number[]>;
  /* a */
  const fourAt = T.word("a", "Step four");
  const nodeAt = T.word("a", "A node holds two things");
  const dictAt = T.word("a", "a dictionary from each letter to its child");
  const flagAt = T.word("a", "and an end flag");
  const rootAt = T.word("a", "Each node is the root of a smaller trie");
  /* b */
  const insAt = T.s.b;
  const walkAt = T.word("b", "walk down the word");
  const missAt = T.word("b", "add any child that's missing");
  const markAt = T.word("b", "and mark the last node");
  /* c */
  const seaAt = T.s.c;
  const missingAt = T.word("c", "and a missing letter means no");
  const endAt = T.word("c", "At the end");
  const yesAt = T.word("c", "starts with says yes");
  const flagAt2 = T.word("c", "and search returns the flag");
  const onlyAt = T.word("c", "So if only card had been inserted");
  const aboutAt = T.word("c", "what would they say about car?");
  /* d */
  const dAt = T.s.d;
  const thereAt = T.word("d", "the path C, A, R is there");
  const falseAt = T.word("d", "Search says false");
  const rAt = T.word("d", "no word ends at R");
  const diffAt = T.word("d", "That flag is the whole difference");
  const INS = R.insert as { id: string; made: boolean }[];
  const others = ["cat", "d", "do", "dog"];
  // card leaves before insert (b) and comes back as its new node; in c everything but card's path leaves
  const cardAgain = missAt + 4;
  const ends: Record<string, number> = { cat: T.s.a + 26, car: T.s.a + 26, dog: T.s.a + 26 };
  const endsOff: Record<string, number> = { cat: onlyAt + 6, car: onlyAt + 6, dog: onlyAt + 6 };
  const insCur = [walkAt, walkAt + 10, walkAt + 20, cardAgain];
  const gone: Record<string, number> = { card: insAt - 8, ...Object.fromEntries(others.map((id) => [id, onlyAt + 6])) };
  return (
    <>
      <LoopRing
        visited={[1, 2]}
        keys={[
          { at: 0, step: 3 },
          { at: fourAt, step: 4 },
        ]}
      />
      {/* ---------------- the code: window 1 (node + insert), then window 2 (walk, search, startsWith) ---------------- */}
      <CodeBlock
        x={150}
        y={262}
        w={N.widths.trieA.w}
        fontSize={N.widths.trieA.fs}
        title="trie.py  ·  the node, insert"
        code={R.codeA}
        appearAt={nodeAt - 6}
        disappearAt={seaAt - 6}
        keys={[
          { at: nodeAt - 6, reveal: 4 },
          { at: dictAt, hl: [3], color: C.cyan, tag: "LETTER → CHILD" },
          { at: flagAt, hl: [4], color: C.mint, tag: "DOES A WORD END HERE?" },
          { at: rootAt, hl: [1], color: C.cyan, tag: "EVERY NODE IS A Trie" },
          { at: insAt, reveal: 12, hl: [] },
          { at: walkAt, hl: [7, 8, 11], color: C.red, tag: "WALK DOWN THE WORD" },
          { at: missAt, hl: LN.missing, color: C.mint, tag: "ADD A MISSING CHILD" },
          { at: markAt, hl: LN.mark, color: C.mint, tag: "MARK THE END" },
        ]}
      />
      <CodeBlock
        x={150}
        y={262}
        w={N.widths.trieB.w}
        fontSize={N.widths.trieB.fs}
        title="trie.py  ·  walk, search, startsWith"
        code={R.codeB}
        appearAt={seaAt - 2}
        keys={[
          { at: seaAt - 2, reveal: 14 },
          { at: seaAt + 10, hl: LN.walk, color: C.red, tag: "ONE WALK FOR BOTH" },
          { at: missingAt, hl: LN.miss, color: C.red, tag: "A MISSING LETTER → None" },
          { at: yesAt - 10, hl: [] },
          { at: yesAt, hl: LN.starts, color: C.cyan, tag: "startsWith: THE PATH IS THERE" },
          { at: flagAt2 - 10, hl: [] },
          { at: flagAt2, hl: LN.search, color: C.mint, tag: "search: ALSO THE FLAG" },
          { at: onlyAt, hl: [] },
          { at: dAt, hl: LN.starts, color: C.mint, tag: "startsWith('car') → True" },
          { at: falseAt, hl: LN.flag, color: C.red, tag: "node.end is False → False" },
          { at: diffAt, hl: LN.flag, color: C.amber, tag: "ONE FLAG" },
        ]}
      />
      {/* ---------------- the trie ---------------- */}
      <TrieView
        spec={S4}
        geo={GR}
        appear={{ ...byDepth(S4, T.s.a + 4, 4), card: T.s.a + 20 }}
        gone={gone}
        back={{ card: cardAgain }}
        ends={ends}
        endsOff={endsOff}
        endWins={[
          { id: "card", at: T.s.a + 26, until: insAt - 8 },
          { id: "card", at: markAt },
        ]}
        endGlow={[{ id: "card", at: markAt + 2, until: markAt + 36 }, { id: "card", at: diffAt, until: T.e.d + 30 }]}
        roles={[
          { id: "ca", at: dictAt, until: insAt, color: C.cyan },
          { id: "car", at: flagAt, until: insAt, color: C.mint },
          ...INS.slice(0, 3).map((s, k) => ({ id: s.id, at: insCur[k], until: markAt + 30, color: C.red })),
          { id: "card", at: cardAgain, until: markAt + 30, color: C.mint },
          ...["c", "ca", "car"].map((id, k) => ({ id, at: seaAt + 12 + k * 12, until: onlyAt, color: C.red })),
          ...["c", "ca", "car"].map((id, k) => ({ id, at: dAt + 6 + k * 10, color: C.mint })),
          { id: "car", at: falseAt, color: C.red },
        ]}
        rings={[
          { id: "ca", at: dictAt, until: insAt - 6, color: C.cyan },
          { id: "car", at: flagAt, until: insAt - 6, color: C.mint },
        ]}
        hulls={[{ root: "ca", at: rootAt + 2, until: insAt - 4, color: C.cyan, label: "A SMALLER\nTRIE", labelPos: "left", pad: 14 }]}
        cursor={[
          { at: walkAt - 4, id: "" },
          ...INS.map((s, k) => ({ at: insCur[k], id: s.id })),
          { at: seaAt - 14, id: "" },
          { at: seaAt + 12, id: "c" },
          { at: seaAt + 24, id: "ca" },
          { at: seaAt + 36, id: "car" },
          { at: dAt - 16, id: "" },
          { at: dAt + 6, id: "c" },
          { at: dAt + 16, id: "ca" },
          { at: dAt + 26, id: "car" },
        ]}
        tags={[
          ...INS.slice(0, 3).map((s, k) => ({ id: s.id, at: insCur[k] + 4, until: markAt + 30, text: "✓ there", color: C.muted, size: 18, side: (k < 2 ? "ul" : "ur") as "ul" | "ur" })),
          { id: "card", at: cardAgain + 4, until: markAt + 30, text: "new", color: C.mint, solid: true, size: 18, side: "right" },
          { id: "c", at: missingAt + 4, until: endAt, text: "co? no o → None", color: C.red, size: 18, side: "left" },
          { id: "car", at: thereAt + 4, text: "path ✓", color: C.mint, size: 20, side: "right" },
          { id: "car", at: rAt, text: "end = False", color: C.red, solid: true, size: 20, side: "right", dy: 40 },
          { id: "card", at: diffAt + 4, text: "end = True", color: C.mint, solid: true, size: 20, side: "right" },
        ]}
        cursorUntil={T.e.d + 20}
        paths={[{ ids: ["", "c", "ca", "car"], at: thereAt, color: C.mint, dur: 18, width: 7 }]}
      />
      <Tag at={insAt + 2} until={seaAt - 6} x={GR.cx - 300} y={262}>
        <span style={{ ...MONO, fontSize: 28, color: C.muted }}>
          insert(<span style={{ color: C.mint }}>'card'</span>) into cat, car, dog
        </span>
      </Tag>
      <Tag at={seaAt + 4} until={onlyAt} x={GR.cx - 300} y={262}>
        <span style={{ ...MONO, fontSize: 28, color: C.muted }}>
          walk(<span style={{ color: C.amber }}>'car'</span>)
        </span>
      </Tag>
      <Tag at={onlyAt + 8} x={GR.cx - 300} y={262}>
        <Chip text="ONLY 'card' INSERTED" color={C.amber} size={22} />
      </Tag>
      {/* the node anatomy (a), then the two questions (c, d) */}
      <Column x={1110} y={828} w={700} at={dictAt} until={insAt - 6}>
        <div style={{ ...MONO, fontSize: 24, lineHeight: 1.6, color: C.text }}>
          <div>
            <span style={{ color: C.cyan }}>node a</span> children {"{"}t, r{"}"} <span style={{ color: C.muted }}>end False</span>
          </div>
          <div style={{ opacity: prog(f, flagAt, 10, SOFT) }}>
            <span style={{ color: C.mint }}>node r</span> children {"{"}d{"}"}{"    "}
            <span style={{ color: C.mint }}>end True</span>
          </div>
        </div>
      </Column>
      <Readout
        x={1110}
        y={828}
        w={700}
        until={onlyAt}
        states={[
          { at: yesAt, text: <span style={{ ...MONO, fontSize: 26, color: C.cyan }}>walk('car') reaches r → startsWith True</span> },
          { at: flagAt2, text: <span style={{ ...MONO, fontSize: 26, color: C.mint }}>r.end is True → search('car') True</span> },
        ]}
      />
      <Column x={1110} y={820} w={700} at={aboutAt}>
        <div style={{ ...MONO, fontSize: 28, lineHeight: 1.6, color: C.text }}>
          <div>
            startsWith('car') →{" "}
            <Morph dy={8} style={{ display: "inline-block", width: 120, height: 40, verticalAlign: "top" }} states={[{ at: -1e6, text: <span style={{ color: C.amber }}>?</span> }, { at: thereAt + 10, text: <span style={{ color: C.mint }}>True ✓</span> }]} />
          </div>
          <div>
            search('car') →{" "}
            <Morph dy={8} style={{ display: "inline-block", width: 140, height: 40, verticalAlign: "top" }} states={[{ at: -1e6, text: <span style={{ color: C.amber }}>?</span> }, { at: rAt + 10, text: <span style={{ color: C.red }}>False ✗</span> }]} />
          </div>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 04 · PROVE IT — a call touches at most m nodes (step 5)                  *
 * ======================================================================= */
const G4: TrieGeo = { cx: 1250, top: 320, dx: 200, levelH: 125, r: 32 };
const G12: TrieGeo = { cx: 1250, top: 320, dx: 105, levelH: 125, r: 32 };

/* @scene prove */
export const Prove: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const P = N.prove;
  const fiveAt = T.word("a", "Step five");
  const letterAt = T.word("a", "Each letter is one step down");
  const mAt = T.word("a", "so a call touches at most m nodes");
  const neverAt = T.word("a", "It never visits the other branches");
  const numberAt = T.word("a", "so the number of words stored doesn't matter");
  const omAt = T.word("a", "O(m) per call");
  const budAt = T.word("a", "on budget");
  const walk = pathOf("card");
  const stepAt = walk.map((_, k) => letterAt + 10 + k * 12);
  const morphAt = numberAt - 2;
  const MORE = P.more as string[];
  const moreAt = (k: number) => morphAt + 26 + k * 7;
  const appear: Record<string, number> = { ...byDepth(S4, fiveAt + 4, 3) };
  const seen = new Set(Object.keys(appear));
  MORE.forEach((w, k) => {
    pathOf(w).forEach((id) => {
      if (!seen.has(id)) {
        appear[id] = moreAt(k);
        seen.add(id);
      }
    });
  });
  const ends: Record<string, number> = { ...Object.fromEntries(WORDS.map((w) => [w, fiveAt + 18])), ...Object.fromEntries(MORE.map((w, k) => [w, moreAt(k) + 6])) };
  const offPath = S4.nodes.map((n) => n.id).filter((id) => id !== "" && !walk.includes(id));
  return (
    <>
      <LoopRing
        visited={[1, 2, 3]}
        keys={[
          { at: 0, step: 4 },
          { at: fiveAt, step: 5 },
        ]}
      />
      <TrieView
        spec={BIG}
        geo={G12}
        morph={{ from: S4, fromGeo: G4, at: morphAt, dur: 26 }}
        appear={appear}
        ends={ends}
        rootLabel="ROOT"
        roles={walk.map((id, k) => ({ id, at: stepAt[k], color: C.mint }))}
        dim={offPath.map((id) => ({ id, at: neverAt + 2, until: morphAt + 4, amount: 0.7 }))}
        cursor={[{ at: letterAt, id: "" }, ...walk.map((id, k) => ({ id, at: stepAt[k] }))]}
        cursorUntil={stepAt[3] + 24}
        paths={[{ ids: ["", ...walk], at: letterAt + 10, dur: 48, color: C.mint, width: 7 }]}
        tags={walk.map((id, k) => ({ id, at: stepAt[k] + 2, text: String(k + 1), color: C.mint, solid: true, size: 18, side: "ul" as const }))}
      />
      {/* the panel */}
      <Column x={170} y={300} w={560} at={letterAt - 6}>
        <Label size={22}>ONE CALL · search('card')</Label>
      </Column>
      <WordTiles x={170} y={346} word="card" at={letterAt - 4} size={80} gap={12} head={walk.map((_, k) => ({ at: stepAt[k], k }))} headColor={C.mint} hl={walk.map((_, k) => ({ at: stepAt[k], cells: [k], color: C.mint }))} />
      <Column x={170} y={470} w={560} at={letterAt + 4}>
        <Label size={22}>NODES TOUCHED</Label>
        <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
          <Count keys={[{ at: letterAt, v: 0 }, ...stepAt.map((at, k) => ({ at, v: k + 1 }))]} color={C.mint} dur={6} />
          <span style={{ opacity: prog(f, mAt, 12, SOFT) }}>
            <Label size={24} color={C.mint}>
              ≤ m = 4
            </Label>
          </span>
        </div>
      </Column>
      <Column x={170} y={640} w={560} at={neverAt}>
        <div style={{ display: "flex", gap: 40 }}>
          <div>
            <Label size={22}>WORDS STORED</Label>
            <Count keys={[{ at: neverAt, v: WORDS.length }, ...MORE.map((_, k) => ({ at: moreAt(k), v: WORDS.length + k + 1 }))]} color={C.amber} size={96} dur={6} />
          </div>
          <div>
            <Label size={22}>NODES</Label>
            <Count keys={[{ at: neverAt, v: P.nodes4 }, { at: moreAt(MORE.length - 1) + 2, v: P.nodes12 }]} color={C.amber} size={96} dur={40} />
          </div>
        </div>
      </Column>
      <Tag at={omAt} x={170} y={852}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Chip text="O(m) PER CALL" color={C.mint} solid size={34} />
          <span style={{ opacity: prog(f, budAt, 10, SOFT) }}>
            <Chip text="ON BUDGET ✓" color={C.mint} size={28} />
          </span>
        </div>
      </Tag>
      <Tag at={moreAt(MORE.length - 1) + 14} x={G12.cx} y={890} center>
        <Label size={22} color={C.mint}>
          {P.words.length} WORDS STORED · THE WALK STILL TOUCHES {P.touched} NODES
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 05 · SAME WALK, THREE WAYS — 208 · 211's dot · 212's board (step 6)      *
 * ======================================================================= */
const GT: TrieGeo = { cx: 640, top: 330, dx: 210, levelH: 125, r: 40 };

/* @scene template */
export const Template: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const TP = N.template;
  /* a */
  const sixAt = T.word("a", "Step six");
  const walkAt = T.word("a", "Every trie problem is the same walk");
  const rootAt = T.word("a", "from the root");
  const swAt = T.word("a", "For starts with c, a");
  const twoAt = T.word("a", "that's two steps");
  const belowAt = T.word("a", "and everything below is a match");
  const listAt = T.word("a", "cat, car, card");
  /* b */
  const lc211At = T.s.b;
  const dotAt = T.word("b", "a dot matches any letter");
  const tryAt = T.word("b", "At a dot, try every child");
  const askAt = T.word("b", "and ask each smaller trie");
  const hereAt = T.word("b", "Here, c fails");
  const dogAt = T.word("b", "and d finds dog");
  /* c */
  const stretchAt = T.s.c;
  const upAt = T.word("c", "up to thirty thousand words");
  const boardAt = T.word("c", "on a board up to twelve by twelve");
  const dontAt = T.word("c", "Don't search once per word");
  const walk2At = T.word("c", "Walk the board once");
  const dropAt = T.word("c", "and drop a path as soon as no word continues");
  const listOut = boardAt - 6;
  // the board walk (from compute_numbers' trace: c → a → t ✓, back, r ✓, d ✓; later the d cell: no o next door)
  const W = walk2At;
  const ev = { c: W, ca: W + 18, cat: W + 36, back: W + 54, car: W + 64, card: W + 90, root: W + 104, d: Math.max(W + 126, dropAt + 4) };
  const dropT = ev.d + 20;
  const FOUND = TP.found as string[];
  const foundAt: Record<string, number> = { cat: ev.cat + 6, car: ev.car + 6, card: ev.card + 6 };
  const rows = [
    { id: 208, at: walkAt, lit: walkAt, rule: "follow one path" },
    { id: 211, at: walkAt + 8, lit: lc211At, rule: "at a dot, try every child" },
    { id: 212, at: walkAt + 16, lit: stretchAt, rule: "let the board pick the letters" },
  ];
  return (
    <>
      <LoopRing
        visited={[1, 2, 3, 4]}
        keys={[
          { at: 0, step: 5 },
          { at: sixAt, step: 6 },
        ]}
      />
      <TrieView
        spec={S4}
        geo={GT}
        appear={byDepth(S4, sixAt + 4, 4)}
        ends={Object.fromEntries(WORDS.map((w) => [w, sixAt + 20]))}
        rootLabel="ROOT"
        endGlow={[...FOUND.map((w) => ({ id: w, at: foundAt[w], until: foundAt[w] + 30 })), { id: "dog", at: dogAt + 26, until: T.s.c }]}
        roles={[
          { id: "c", at: swAt + 10, until: lc211At, color: C.red },
          { id: "ca", at: twoAt, until: lc211At, color: C.red },
          ...["cat", "car", "card"].map((id, k) => ({ id, at: listAt + k * 8, until: lc211At, color: C.mint })),
          { id: "c", at: hereAt, until: dogAt + 4, color: C.red },
          ...["d", "do", "dog"].map((id, k) => ({ id, at: dogAt + 4 + k * 10, until: stretchAt, color: C.mint })),
          { id: "c", at: ev.c, until: ev.root, color: C.red },
          { id: "ca", at: ev.ca, until: ev.root, color: C.red },
          ...FOUND.map((w) => ({ id: w, at: foundAt[w], until: dropT + 40, color: C.mint })),
          { id: "d", at: ev.d, until: dropT + 30, color: C.red },
        ]}
        rings={[
          { id: "c", at: tryAt + 4, until: hereAt, color: C.amber },
          { id: "d", at: tryAt + 8, until: hereAt, color: C.amber },
        ]}
        hulls={[
          { root: "ca", at: belowAt + 2, until: lc211At - 2, color: C.mint, label: "ALL START WITH c, a", labelPos: "left", pad: 14 },
          { root: "c", at: askAt + 2, until: hereAt + 8, color: C.cyan, label: "ASK c: 'o.'?", labelPos: "left", pad: 12 },
          { root: "d", at: askAt + 8, until: dogAt + 4, color: C.cyan, label: "ASK d: 'o.'?", labelPos: "right", pad: 12 },
        ]}
        cursor={[
          { at: rootAt, id: "" },
          { at: swAt + 10, id: "c" },
          { at: twoAt, id: "ca" },
          { at: lc211At + 6, id: "" },
          { at: hereAt, id: "c" },
          { at: hereAt + 22, id: "" },
          { at: dogAt + 4, id: "d" },
          { at: dogAt + 14, id: "do" },
          { at: dogAt + 24, id: "dog" },
          { at: stretchAt + 4, id: "" },
          { at: ev.c, id: "c" },
          { at: ev.ca, id: "ca" },
          { at: ev.cat, id: "cat" },
          { at: ev.back, id: "ca" },
          { at: ev.car, id: "car" },
          { at: ev.card, id: "card" },
          { at: ev.root, id: "" },
          { at: ev.d, id: "d" },
        ]}
        cursorUntil={dropT + 30}
        paths={[
          { ids: ["", "c", "ca"], at: twoAt - 4, until: lc211At, color: C.red, dur: 14, width: 7 },
          { ids: ["", "d", "do", "dog"], at: dogAt + 4, until: stretchAt, color: C.mint, dur: 24, width: 7 },
        ]}
        tags={[
          { id: "c", at: hereAt + 6, until: dogAt + 10, text: "no o ✗", color: C.red, size: 20, side: "left" },
          { id: "dog", at: dogAt + 28, until: stretchAt, text: "end ✓ True", color: C.mint, solid: true, size: 20, side: "right" },
          { id: "d", at: dropT, until: dropT + 40, text: "no o next door ✗", color: C.red, size: 20, side: "right" },
        ]}
      />
      {/* the query above the trie */}
      <Readout
        x={300}
        y={256}
        w={700}
        until={stretchAt}
        states={[
          { at: swAt, text: <span style={{ ...MONO, fontSize: 28, color: C.muted }}>startsWith(<span style={{ color: C.amber }}>'ca'</span>)</span> },
          { at: lc211At + 4, text: <span style={{ ...MONO, fontSize: 28, color: C.muted }}>search(<span style={{ color: C.amber }}>'.o.'</span>)</span> },
        ]}
      />
      <Tag at={listAt + 20} until={lc211At} x={1150} y={770}>
        <div>
          <span style={{ ...MONO, fontSize: 34, color: C.mint }}>cat · car · card</span>
          <div style={{ marginTop: 8 }}>
            <Label size={22} color={C.muted}>
              = THE SEARCH BOX'S SUGGESTIONS
            </Label>
          </div>
        </div>
      </Tag>
      {/* the three problems */}
      {rows.map((r, k) => {
        const p = PROBLEMS[r.id];
        const t = vis(f, r.at, listOut, 12, 10);
        if (t <= 0) return null;
        const lt = prog(f, r.lit, 10, SOFT) * (k < 2 ? 1 - prog(f, rows[k + 1].lit, 10, EASE_IN_OUT) : 1);
        return (
          <div key={r.id} style={{ position: "absolute", left: 1150, top: 320 + k * 136, width: 650, height: 116, opacity: t, translate: `${(1 - prog(f, r.at, 12, SOFT)) * 18}px 0px` }}>
            <div style={{ position: "absolute", inset: 0, background: mixCss(alpha(C.panelSolid, 0.7), alpha(C.red, 0.1), lt), border: `2px solid ${mixCss(C.line, C.red, lt)}`, clipPath: cut(16), boxShadow: lt > 0 ? `0 0 ${24 * lt}px ${alpha(C.red, 0.3 * lt)}` : undefined }} />
            <div style={{ position: "absolute", left: 24, top: 18, display: "flex", alignItems: "baseline", gap: 14 }}>
              <span style={{ fontFamily: FONT.display, fontSize: 40, color: mixCss(C.muted, C.text, 0.4 + 0.6 * lt), lineHeight: 1 }}>#{p.id}</span>
              <span style={{ ...HEAD, fontSize: 22, letterSpacing: 2, color: mixCss(C.muted, C.text, 0.4 + 0.6 * lt) }}>{p.title.toUpperCase().replace("DESIGN ADD AND SEARCH WORDS DATA STRUCTURE", "ADD AND SEARCH WORDS")}</span>
            </div>
            <div style={{ position: "absolute", left: 24, top: 66, ...MONO, fontSize: 26, color: mixCss(C.muted, C.amber, lt) }}>{r.rule}</div>
          </div>
        );
      })}
      {/* ---------------- c: LC 212, the board ---------------- */}
      <Tag at={upAt} until={T.e.c + 12} x={1180} y={280}>
        <div style={{ display: "flex", gap: 14 }}>
          <Chip text="≤ 3·10⁴ WORDS" color={C.amber} size={22} />
          <span style={{ opacity: prog(f, boardAt, 10, SOFT) }}>
            <Chip text="BOARD ≤ 12 × 12" color={C.amber} size={22} />
          </span>
        </div>
      </Tag>
      <Board
        x={1180}
        y={338}
        cell={130}
        gap={22}
        board={TP.board as string[][]}
        at={boardAt + 4}
        until={T.e.c + 12}
        roles={[
          { cells: [[0, 0]], at: ev.c, until: ev.root, color: C.red },
          { cells: [[0, 1]], at: ev.ca, until: ev.root, color: C.red },
          { cells: [[0, 2]], at: ev.cat, until: ev.back, color: C.mint },
          { cells: [[1, 1]], at: ev.car, until: ev.root, color: C.mint },
          { cells: [[1, 0]], at: ev.card, until: ev.root, color: C.mint },
          { cells: [[1, 0]], at: ev.d, until: dropT + 30, color: C.red },
          { cells: [[0, 0], [1, 1]], at: dropT - 6, until: dropT + 30, color: alpha(C.red, 0.5) },
        ]}
        paths={(() => {
          // one segment per step, drawn as the walk takes it (cells from compute_numbers' paths)
          const cat = (TP.pathCat as number[][]).map(([r, c]) => [r, c] as [number, number]);
          const card = (TP.pathCard as number[][]).map(([r, c]) => [r, c] as [number, number]);
          return [
            { cells: [cat[0], cat[1]], at: ev.ca - 8, until: ev.root, color: C.red, dur: 10 },
            { cells: [cat[1], cat[2]], at: ev.cat - 8, until: ev.back, color: C.red, dur: 10 },
            { cells: [card[1], card[2]], at: ev.car - 8, until: ev.root, color: C.red, dur: 10 },
            { cells: [card[2], card[3]], at: ev.card - 8, until: ev.root, color: C.red, dur: 10 },
          ];
        })()}
      />
      <Tag at={dontAt} until={T.e.c + 12} x={1180} y={652}>
        <Chip text="✗ ONCE PER WORD: UP TO 3·10⁴ SEARCHES" color={C.red} size={22} />
      </Tag>
      <Tag at={walk2At} until={T.e.c + 12} x={1180} y={712}>
        <Chip text="✓ ONE WALK, FOLLOWING THE TRIE" color={C.mint} size={22} />
      </Tag>
      <Column x={1180} y={784} w={640} at={foundAt.cat} until={T.e.c + 12}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Label size={22}>FOUND</Label>
          {FOUND.map((w) => (
            <span key={w} style={{ opacity: prog(f, foundAt[w], 10, SOFT), translate: `0px ${(1 - prog(f, foundAt[w], 10, SOFT)) * 10}px` }}>
              <Chip text={w} color={C.mint} solid size={24} />
            </span>
          ))}
          <span style={{ opacity: prog(f, dropT + 4, 10, SOFT) }}>
            <Chip text="dog ✗" color={C.red} size={24} />
          </span>
        </div>
      </Column>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 06 · STRESS TEST — LC 211: the dot loop returns after its first child    *
 * ======================================================================= */
const GF: TrieGeo = { cx: 1410, top: 370, dx: 230, levelH: 150, r: 46 };

/* @scene stress */
export const Stress: React.FC<SceneProps> = ({ scene }) => {
  const T = useScene(scene);
  const f = T.frame;
  const SN = N.stress;
  const FI = SN.first as { test: number; n: number; ops: string[][]; query: string; draft: boolean; brute: boolean };
  const PER = SN.perSize as { n: number; bad: number }[];
  /* a */
  const sevenAt = T.word("a", "Step seven");
  const draftAt = T.word("a", "Here's a first draft");
  const loopsAt = T.word("a", "At a dot, it loops over the children");
  const returnsAt = T.word("a", "and returns what the child says");
  /* b */
  const testAt = T.s.b;
  const tinyAt = T.word("b", "Tiny random words");
  const opAt = T.word("b", "one operation per test");
  const hundredAt = T.word("b", "a hundred tests per size");
  /* c */
  const failAt = T.s.c;
  const addAt = T.word("c", "Add a-a");
  const bAt = T.word("c", "then b, then search dot");
  const dotAt = T.word("c", "then search dot");
  const saysAt = T.word("c", "The draft says false");
  const bruteAt = T.word("c", "The brute force says true");
  const wrongAt = T.word("c", "What went wrong?");
  /* d */
  const firstAt = T.s.d;
  const aAt = T.word("d", "a, where no one-letter word ends");
  const neverAt = T.word("d", "It never tries b");
  const fixAt = T.word("d", "The fix");
  const soonAt = T.word("d", "return true as soon as a child matches");
  const failAllAt = T.word("d", "and false only after they all fail");
  const againAt = T.word("d", "Run it again");
  const passAt = T.word("d", "all six hundred tests pass");
  /* e */
  const enoughAt = T.s.e;
  const smallestAt = T.word("e", "Test the smallest cases first");
  const harnessOut = failAt + 60;
  const treeOut = enoughAt;
  const opsText = FI.ops.map(([op, w]) => `${op === "add" ? "add" : "search"}('${w}')`).join(" · ");
  const rows: TRow[] = [
    { at: hundredAt + 8, node: <span style={{ ...MONO, fontSize: 22, color: C.muted }}>&gt;&gt;&gt; stress(WordDictionary)</span> },
    {
      at: failAt + 2,
      node: (
        <span style={{ ...MONO, fontSize: 22, color: C.mint }}>
          tests 1–{Math.max(1, Math.round(prog(f, failAt + 2, 44, EASE_IN_OUT) * (FI.test - 1)))} ✓
        </span>
      ),
    },
    { at: failAt + 50, node: <span style={{ ...MONO, fontSize: 22, color: C.red }}>test {FI.test} · {FI.n} operations</span> },
    { at: addAt, node: <span style={{ ...MONO, fontSize: 22, color: C.text }}>{opsText}</span> },
    {
      at: saysAt,
      node: (
        <div style={{ display: "flex", alignItems: "center", gap: 16, ...MONO, fontSize: 22 }}>
          <span style={{ color: C.red }}>draft → {FI.draft ? "True" : "False"}</span>
          <span style={{ color: C.text, opacity: prog(f, bruteAt, 10, SOFT) }}>≠ brute → {FI.brute ? "True" : "False"}</span>
          <span style={{ color: C.red, opacity: prog(f, bruteAt + 8, 10, SOFT) }}>✗</span>
        </div>
      ),
    },
    { at: againAt, node: <span style={{ ...MONO, fontSize: 22, color: C.muted }}>&gt;&gt;&gt; stress(WordDictionary)   # fixed</span> },
    {
      at: againAt + 8,
      node: (
        <div style={{ display: "flex", alignItems: "center", ...MONO, fontSize: 22, color: C.mint, width: "100%" }}>
          <span style={{ width: 300 }}>tests {Math.max(1, Math.round(prog(f, againAt + 8, Math.max(20, passAt - againAt - 8), EASE_IN_OUT) * SN.total))} / {SN.total}</span>
          <span style={{ opacity: prog(f, passAt, 10, SOFT) }}>all pass ✓</span>
        </div>
      ),
    },
  ];
  const maxBad = Math.max(...PER.map((p) => p.bad));
  // the failing test on the trie: the draft goes root → a and returns; the fix tries a, then b
  const dRoot = firstAt + 6;
  const dA = aAt;
  const fRoot = soonAt + 4;
  const fA = soonAt + 16;
  const fBack = failAllAt;
  const fB = failAllAt + 12;
  return (
    <>
      <LoopRing
        visited={[1, 2, 3, 4, 5]}
        keys={[
          { at: 0, step: 6 },
          { at: sevenAt, step: 7 },
        ]}
      />
      <CodeBlock
        x={150}
        y={250}
        w={N.widths.draft.w}
        fontSize={N.widths.draft.fs}
        title="draft.py"
        code={SN.draft}
        appearAt={draftAt - 4}
        keys={[
          { at: draftAt - 4, reveal: 11 },
          { at: loopsAt, hl: [4, 5], color: C.amber, tag: "AT A DOT: EVERY CHILD" },
          { at: returnsAt, hl: [6], color: C.amber, tag: "RETURN THE CHILD'S ANSWER" },
          { at: testAt, hl: [] },
          { at: firstAt, hl: [5, 6], color: C.red, tag: "RETURNS ON THE FIRST PASS" },
          { at: fixAt + 4, hl: [6, 7], color: C.mint, tag: "TRY EVERY CHILD" },
          { at: enoughAt, hl: [] },
        ]}
        edits={[{ line: 6, text: SN.fixLine, at: soonAt }]}
      />
      <CodeBlock
        x={1000}
        y={250}
        w={N.widths.harness.w}
        fontSize={N.widths.harness.fs}
        title="stress.py  ·  step 7"
        code={SN.harness}
        appearAt={testAt}
        disappearAt={harnessOut}
        keys={[
          { at: testAt, reveal: 12 },
          { at: testAt + 30, hl: [10], color: C.red, tag: "BRUTE: THE PLAIN LIST" },
          { at: opAt - 10, hl: [] },
          { at: opAt, hl: [3, 7], color: C.cyan, tag: "1, 2, 3 … 6 OPERATIONS" },
          { at: hundredAt, hl: [3, 4], color: C.mint, tag: "100 PER SIZE · SMALL FIRST" },
          { at: failAt - 10, hl: [] },
          { at: failAt, hl: [10, 11], color: C.amber, tag: "STOP AT THE FIRST MISMATCH" },
        ]}
      />
      <Tag at={tinyAt} until={harnessOut} x={1000} y={782}>
        <div style={{ ...MONO, fontSize: 22, color: C.muted, lineHeight: 1.55 }}>
          random_ops(rng, n): n operations on words
          <br />
          of 1–2 letters, a or b; a search may turn
          <br />
          letters into '.' · seed {SN.seed}
        </div>
      </Tag>
      {f >= failAt + 44 && f < firstAt + 20 ? (
        <div style={{ position: "absolute", left: 150, top: 740, width: 820, height: 200, opacity: vis(f, failAt + 50, firstAt, 12, 10), boxShadow: `0 0 ${18 + 14 * pulse(f, 40)}px ${alpha(C.red, 0.32)}`, border: `2px solid ${alpha(C.red, 0.55)}`, boxSizing: "border-box" }} />
      ) : null}
      <Terminal
        x={150}
        y={740}
        w={820}
        h={200}
        title="OUTPUT"
        at={hundredAt + 2}
        rows={rows}
        lineH={36}
        status={
          <Morph
            dur={12}
            dy={8}
            style={{ width: 360, height: 34 }}
            states={[
              { at: -1e6, text: <div style={{ width: 360, height: 34 }} /> },
              { at: hundredAt + 8, text: <div style={{ width: 360, textAlign: "right" }}><Chip text="DRAFT" color={C.amber} size={20} /></div> },
              { at: failAt + 50, text: <div style={{ width: 360, textAlign: "right" }}><Chip text={`FAILS AT TEST ${FI.test}`} color={C.red} solid size={20} /></div> },
              { at: wrongAt, text: <div style={{ width: 360, textAlign: "right" }}><Chip text="WHAT WENT WRONG?" color={C.amber} solid size={20} /></div> },
              { at: againAt, text: <div style={{ width: 360, textAlign: "right" }}><Chip text="FIXED · RERUN" color={C.mint} size={20} /></div> },
              { at: passAt, text: <div style={{ width: 360, textAlign: "right" }}><Chip text={`${SN.total} / ${SN.total}`} color={C.mint} solid size={20} /></div> },
            ]}
          />
        }
      />
      {/* ---------------- c, d: the failing test on its trie ---------------- */}
      <Readout
        x={1060}
        y={262}
        w={740}
        until={treeOut}
        states={[
          { at: addAt, text: <span style={{ ...MONO, fontSize: 28, color: C.muted }}>add('aa') · add('b')</span> },
          { at: dotAt, text: <span style={{ ...MONO, fontSize: 28, color: C.muted }}>add('aa') · add('b') · search(<span style={{ color: C.amber }}>'.'</span>)</span> },
        ]}
      />
      <TrieView
        spec={FAILT}
        geo={GF}
        appear={{ "": addAt, a: addAt + 6, aa: addAt + 12, b: bAt + 2 }}
        until={treeOut}
        rootLabel="ROOT"
        ends={{ aa: addAt + 20, b: bAt + 10 }}
        endGlow={[{ id: "b", at: neverAt, until: neverAt + 40 }, { id: "b", at: fB, until: againAt }]}
        roles={[
          { id: "a", at: dA, until: soonAt, color: C.red },
          { id: "a", at: fA, until: againAt, color: C.red },
          { id: "b", at: fB, until: treeOut, color: C.mint },
        ]}
        rings={[
          { id: "a", at: dotAt + 6, until: saysAt, color: C.amber },
          { id: "b", at: dotAt + 12, until: saysAt, color: C.amber },
          { id: "b", at: neverAt, until: soonAt, color: C.amber },
        ]}
        cursor={[
          { at: dRoot, id: "" },
          { at: dA, id: "a" },
          { at: fRoot, id: "" },
          { at: fA, id: "a" },
          { at: fBack, id: "" },
          { at: fB, id: "b" },
        ]}
        cursorUntil={againAt}
        tokens={[
          { from: "a", to: "", at: dA + 26, dur: 16, text: "False", color: C.red, size: 18 },
          { from: "a", to: "", at: fA + 12, dur: 14, text: "False", color: C.red, size: 18 },
          { from: "b", to: "", at: fB + 12, dur: 14, text: "True", color: C.mint, size: 18 },
        ]}
        tags={[
          { id: "a", at: dA + 8, until: soonAt, text: "end False", color: C.red, size: 20, side: "left" },
          { id: "", at: dA + 44, until: soonAt, text: "→ False ✗", color: C.red, solid: true, size: 20, side: "right" },
          { id: "a", at: fA + 6, until: againAt, text: "end False", color: C.red, size: 20, side: "left" },
          { id: "b", at: fB + 6, until: treeOut, text: "end True", color: C.mint, size: 20, side: "right" },
          { id: "", at: fB + 28, until: treeOut, text: "→ True ✓", color: C.mint, solid: true, size: 20, side: "right" },
        ]}
      />
      <Stamp text="NEVER TRIED" at={neverAt + 2} until={soonAt - 4} x={GF.cx + GF.dx / 2 - 40} y={GF.top + GF.levelH + 74} size={40} rotate={-6} color={C.red} />
      {/* ---------------- e: mismatches per size ---------------- */}
      <Column x={1060} y={276} w={740} at={enoughAt + 2}>
        <Label size={22}>THE DRAFT · MISMATCHES PER 100 TESTS</Label>
        <div style={{ position: "relative", height: 400, marginTop: 20 }}>
          <div style={{ position: "absolute", left: 0, top: 330, width: 700, height: 3, background: alpha(C.text, 0.25) }} />
          {PER.map((p, k) => {
            const h = (p.bad / maxBad) * 260 * prog(f, enoughAt + 8 + k * 5, 16, EASE_IN_OUT);
            const first = p.n === FI.n;
            const col = first ? C.red : p.bad ? alpha(C.red, 0.55) : C.dim;
            return (
              <React.Fragment key={p.n}>
                <div style={{ position: "absolute", left: 16 + k * 112, top: 330 - h, width: 72, height: Math.max(h, 2), background: `linear-gradient(180deg, ${alpha(col, 0.9)}, ${alpha(col, 0.35)})`, border: p.bad ? `2px solid ${col}` : undefined, boxSizing: "border-box", boxShadow: first ? `0 0 ${16 + 8 * pulse(f, 40)}px ${alpha(C.red, 0.45)}` : undefined }} />
                <div style={{ position: "absolute", left: 16 + k * 112 + 36, top: 330 - h - 40, translate: "-50% 0px", ...MONO, fontSize: 26, color: p.bad ? C.red : C.dim, opacity: prog(f, enoughAt + 14 + k * 5, 10, SOFT) }}>{p.bad}</div>
                <div style={{ position: "absolute", left: 16 + k * 112 + 36, top: 344, translate: "-50% 0px", ...HEAD, fontSize: 20, letterSpacing: 2, color: first ? C.red : C.muted, whiteSpace: "nowrap" }}>{p.n} OP{p.n > 1 ? "S" : ""}</div>
              </React.Fragment>
            );
          })}
          <div style={{ position: "absolute", left: 16 + 2 * 112 + 36, top: 200, translate: "-50% 0px", opacity: prog(f, enoughAt + 30, 12, SOFT), textAlign: "center" }}>
            <Label size={20} color={C.red}>
              FIRST FAILURE
            </Label>
            <div style={{ ...MONO, fontSize: 26, color: C.red, lineHeight: 1.1 }}>↓</div>
          </div>
        </div>
      </Column>
      <Tag at={smallestAt} x={1060} y={760}>
        <Big size={66} color={C.amber}>
          SMALLEST CASES FIRST
        </Big>
      </Tag>
      <Tag at={smallestAt + 12} x={1060} y={838}>
        <Label size={24} color={C.text}>
          1 OPERATION, THEN 2, THEN 3 … EVERY TIME
        </Label>
      </Tag>
    </>
  );
};
/* @end */

/* ======================================================================= *
 * 07 · YOUR TURN — pattern card, matches, next episode                     *
 * ======================================================================= */
/* @scene outro */
export const Outro: React.FC<SceneProps> = ({ scene, script }) => {
  const T = useScene(scene);
  const f = T.frame;
  const matchAt = T.s.c;
  const nextAt = T.s.d;
  const endAt = T.e.d + 8;
  const end = prog(f, endAt, 16, SOFT);
  return (
    <>
      <LoopRing visited={[1, 2, 3, 4, 5, 6, 7]} keys={[]} doneLabel="ALL 7 STEPS ✓" until={nextAt} />
      <PatternCardView
        card={script.patternCard}
        at={T.s.a}
        until={matchAt}
        ruleAts={[T.word("b", "Constraints first"), T.word("b", "One letter per node"), T.word("b", "Mark where each word ends"), T.word("b", "At a wildcard"), T.word("b", "And stress test")]}
      />
      <MatchGrid
        ids={script.matches}
        at={matchAt}
        until={nextAt}
        perRow={4}
        y={420}
        lit={{ 208: T.word("c", "Implement Trie"), 212: T.word("c", "Word Search Two") }}
        tags={{ 208: { text: "IN THIS VIDEO", color: C.mint }, 212: { text: "STRETCH", color: C.red } }}
      />
      <Teaser code="S02 · E11" title="Heaps & Top-K" at={nextAt} until={endAt} />
      {end > 0 ? (
        <div style={{ ...FULL, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, opacity: end }}>
          <Wordmark size={150} />
          <div style={{ ...HEAD, fontSize: 34, letterSpacing: 12, color: C.muted }}>NEXT · S02 · E11 · HEAPS &amp; TOP-K</div>
        </div>
      ) : null}
    </>
  );
};
/* @end */

export const EP10_SCENES = {
  open: Open,
  small: Small,
  reduce: Reduce,
  prove: Prove,
  template: Template,
  stress: Stress,
  outro: Outro,
};
