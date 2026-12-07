import type { Cell, TableGeo, ValEv } from "./table";
import { key } from "./table";
// every number, table and trace comes from compute_numbers.py (run it after any change)
import N from "./numbers.json";

/* ======================================================================= *
 * KNAPSACK & INTERVAL DP — where the tables live in every scene            *
 * ======================================================================= */
/** the knapsack table (3, 3, 2, 2, 2 against sums 0..6): the right half, the same spot from SMALL CASES to TEMPLATE */
export const TG: TableGeo = { x: 1150, y: 352, cell: 80, gap: 8 };
export const NUMS = N.small.nums as number[];
export const HALF = N.small.half as number;
export const OK = N.small.ok as boolean[][];
export const ROWS = ["{}", ...NUMS.map(String)];
export const COLS = Array.from({ length: HALF + 1 }, (_, c) => String(c));
export const YES = "✓";
export const NO = "·";
export const MINT = "#3EF0B8";
export const DIMC = "#5D7184";

export type FillCell = { i: number; c: number; x: number; up: boolean; take: boolean | null; v: boolean; win: "both" | "up" | "take" | "none" };
export const FILL = N.reduce.fill as FillCell[];

/** a reachability value as table text */
export const okText = (v: boolean) => (v ? YES : NO);
export const okColor = (v: boolean) => (v ? MINT : DIMC);

/** the whole table, present from `at` */
export const okVals = (at: number, rows = OK.length): Record<string, ValEv[]> => {
  const out: Record<string, ValEv[]> = {};
  OK.slice(0, rows).forEach((row, i) => row.forEach((v, c) => (out[key(i, c)] = [{ at, v: okText(v), color: okColor(v) }])));
  return out;
};
/** the cells a filled cell reads: straight up, and (if c >= x) up and x to the left */
export const readsOf = (q: FillCell): Cell[] => (q.c >= q.x ? [[q.i - 1, q.c], [q.i - 1, q.c - q.x]] : [[q.i - 1, q.c]]);

/** the interval table for p = [1, 3, 1, 5, 8, 1]: rows i, columns j, the cells with j >= i + 1 */
export const IG: TableGeo = { x: 1214, y: 360, cell: 82, gap: 8 };
export const P = N.interval.p as number[];
export const DPB = N.interval.dp as number[][];
export type ICell = { i: number; j: number; len: number; v: number; k: number; cands: { k: number; left: number; burst: number; right: number; v: number }[] };
export const ICELLS = N.interval.cells as ICell[];
export const IROWS = P.map(String);
export const intervalOn = (i: number, j: number) => j >= i + 1;
export const intervalBase = (i: number, j: number) => j === i + 1;
