import { evaluate, indexToCol, errMsg, CellValue } from "./formula";

export const cellNumber = (t: string): CellValue => {
  const s = t.trim(); if (!s) return null;
  const pct = /%$/.test(s); const n = Number(s.replace(/[,\s$€£¥₹%]|Rs\.?|PKR|USD|EUR|GBP/gi, ""));
  if (!Number.isNaN(n) && /\d/.test(s)) return pct ? n / 100 : n;
  return s;
};
export type FormulaOpts = { decimals?: number | null; prefix?: string; suffix?: string };

/** Evaluate a Word-style table formula. grid[row][col] holds each cell's text. */
export function evalTableFormula(formula: string, grid: string[][], r: number, c: number, o: FormulaOpts = {}): string {
  let f = formula.trim().replace(/^=/, ""); if (!f) return "";
  const col = indexToCol(c);
  const range = (dir: string) => {
    switch (dir.toUpperCase()) {
      case "ABOVE": if (r === 0) throw new Error("#REF!"); return `${col}1:${col}${r}`;
      case "BELOW": if (r >= grid.length - 1) throw new Error("#REF!"); return `${col}${r + 2}:${col}${grid.length}`;
      case "LEFT": if (c === 0) throw new Error("#REF!"); return `A${r + 1}:${indexToCol(c - 1)}${r + 1}`;
      default: { const w = Math.max(...grid.map(x => x.length)); if (c >= w - 1) throw new Error("#REF!"); return `${indexToCol(c + 1)}${r + 1}:${indexToCol(w - 1)}${r + 1}`; }
    }
  };
  try {
    f = f.replace(/\b(ABOVE|BELOW|LEFT|RIGHT)\b/gi, m => range(m));
    // never let a formula read its own cell
    const v = evaluate(f, { get: (_s, cc, rr) => (rr === r && cc === c ? null : cellNumber(grid[rr]?.[cc] ?? "")) });
    if (typeof v === "number") { const d = o.decimals ?? (Number.isInteger(v) ? 0 : 2); return (o.prefix ?? "") + v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) + (o.suffix ?? ""); }
    return String(v ?? "");
  } catch (e) { return errMsg(e); }
}
