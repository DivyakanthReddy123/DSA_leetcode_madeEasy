import { SYNTAX } from "../theme";

export type Tok = { text: string; color: string; italic?: boolean };

const KEYWORDS = new Set(
  "def return if elif else for while in not and or is None True False import from as class lambda pass break continue with yield global nonlocal try except finally raise del assert".split(
    " ",
  ),
);
const BUILTINS = new Set(
  "len range min max sum print enumerate list dict set float int str sorted abs any all zip map filter self cache lru_cache tuple reversed".split(
    " ",
  ),
);

/** Tiny, dependency-free Python highlighter (good enough for teaching snippets). */
export const tokenizeLine = (line: string): Tok[] => {
  const out: Tok[] = [];
  let i = 0;
  let prevWord = "";
  while (i < line.length) {
    const ch = line[i];
    const rest = line.slice(i);
    if (ch === "#") {
      out.push({ text: rest, color: SYNTAX.comment, italic: true });
      break;
    }
    if (ch === "'" || ch === '"') {
      let j = i + 1;
      while (j < line.length && line[j] !== ch) j++;
      out.push({ text: line.slice(i, j + 1), color: SYNTAX.string });
      i = j + 1;
      continue;
    }
    if (ch === "@") {
      const m = /^@[A-Za-z_][\w.]*/.exec(rest);
      if (m) {
        out.push({ text: m[0], color: SYNTAX.decorator });
        i += m[0].length;
        continue;
      }
    }
    const num = /^\d+(\.\d+)?/.exec(rest);
    if (num && !/[A-Za-z_]/.test(line[i - 1] ?? "")) {
      out.push({ text: num[0], color: SYNTAX.number });
      i += num[0].length;
      continue;
    }
    const word = /^[A-Za-z_]\w*/.exec(rest);
    if (word) {
      const w = word[0];
      let color: string = SYNTAX.ident;
      if (KEYWORDS.has(w)) color = SYNTAX.keyword;
      else if (prevWord === "def" || prevWord === "class") color = SYNTAX.fn;
      else if (BUILTINS.has(w)) color = SYNTAX.builtin;
      else if (line[i + w.length] === "(") color = SYNTAX.fn;
      out.push({ text: w, color });
      prevWord = w;
      i += w.length;
      continue;
    }
    const ws = /^\s+/.exec(rest);
    if (ws) {
      out.push({ text: ws[0], color: SYNTAX.ident });
      i += ws[0].length;
      continue;
    }
    out.push({ text: ch, color: SYNTAX.punct });
    i += 1;
  }
  return out;
};
