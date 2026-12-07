import type { Cell, TableGeo, ValEv } from "./table";
import { key } from "./table";
// every number, table and trace comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

/* ======================================================================= *
 * TWO STRINGS, ONE TABLE — where the bread x beard table lives in every   *
 * scene (the right half, the same spot from SMALL CASES to TEMPLATE)       *
 * ======================================================================= */
export const TG: TableGeo = { x: 1196, y: 352, cell: 84, gap: 8 };
export const A = N.small.a as string; // "bread": the rows (i)
export const B = N.small.b as string; // "beard": the columns (j)
export const ROWS = ['""', ...A.split("")];
export const COLS = ['""', ...B.split("")];
export const DP = N.small.dp as number[][];

export type FillCell = { i: number; j: number; k: "match" | "miss"; v: number; win: "diag" | "up" | "left" | "tie" };
export const FILL = N.reduce.fill as FillCell[];

/** the finished table's values, all present from `at` (one fade for the whole table) */
export const fullVals = (at: number, color?: (i: number, j: number) => string | undefined): Record<string, ValEv[]> => {
  const out: Record<string, ValEv[]> = {};
  DP.forEach((row, i) => row.forEach((v, j) => (out[key(i, j)] = [{ at, v, color: color ? color(i, j) : i === 0 || j === 0 ? "#5D7184" : undefined }])));
  return out;
};
/** row 0 and column 0 zeros only */
export const zeroVals = (at: number): Record<string, ValEv[]> => {
  const out: Record<string, ValEv[]> = {};
  for (let i = 0; i < DP.length; i++) out[key(i, 0)] = [{ at, v: 0, color: "#5D7184" }];
  for (let j = 0; j < DP[0].length; j++) out[key(0, j)] = [{ at, v: 0, color: "#5D7184" }];
  return out;
};
/** the cells a filled cell reads, and the winning neighbour(s) */
export const readsOf = (c: FillCell): Cell[] => (c.k === "match" ? [[c.i - 1, c.j - 1]] : [[c.i - 1, c.j], [c.i, c.j - 1]]);
export const winnersOf = (c: FillCell): Cell[] => (c.win === "diag" ? [[c.i - 1, c.j - 1]] : c.win === "up" ? [[c.i - 1, c.j]] : c.win === "left" ? [[c.i, c.j - 1]] : [[c.i - 1, c.j], [c.i, c.j - 1]]);
export const MATCH_CELLS: Cell[] = FILL.filter((c) => c.k === "match").map((c) => [c.i, c.j] as Cell);
