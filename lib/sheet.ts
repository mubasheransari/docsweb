import { CellValue, addr, colToIndex, evaluate, errMsg, indexToCol } from "./formula";

export type Style = { b?: boolean; i?: boolean; al?: "left" | "center" | "right"; color?: string; bg?: string; fmt?: "gen" | "num" | "int" | "cur" | "pct" | "date" };
export type Cell = { v: string; s?: Style };
export type Sheet = { name: string; cells: Record<string, Cell>; widths: Record<number, number>; rows: number; cols: number };
export type Book = { sheets: Sheet[] };
export const key = (c: number, r: number) => `${c},${r}`;
export const emptySheet = (name: string): Sheet => ({ name, cells: {}, widths: {}, rows: 200, cols: 26 });

export type Computed = { val: CellValue; err?: string };
export function computeBook(book: Book): (sheet: number, c: number, r: number) => Computed {
  const cache = new Map<string, Computed>(); const busy = new Set<string>();
  const byName = new Map(book.sheets.map((s, i) => [s.name.toLowerCase(), i]));
  const calc = (si: number, c: number, r: number): Computed => {
    const id = `${si}|${c},${r}`; const hit = cache.get(id); if (hit) return hit;
    const cell = book.sheets[si]?.cells[key(c, r)]; const raw = cell?.v ?? "";
    let out: Computed;
    if (raw.startsWith("=") && raw.length > 1) {
      if (busy.has(id)) return { val: null, err: "#CIRC!" };
      busy.add(id);
      try {
        const val = evaluate(raw.slice(1), { get: (sn, cc, rr) => {
          const ti = sn == null ? si : byName.get(sn.toLowerCase()); if (ti === undefined) throw new Error("#REF!");
          const x = calc(ti, cc, rr); if (x.err) throw new Error(x.err); return x.val; } }, book.sheets[si].name);
        out = { val };
      } catch (e) { out = { val: null, err: errMsg(e) }; }
      busy.delete(id);
    } else if (raw === "") out = { val: null };
    else { const s = raw.trim(); out = { val: /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(s) ? Number(s) : /^(true|false)$/i.test(s) ? s.toLowerCase() === "true" : raw }; }
    cache.set(id, out); return out;
  };
  return calc;
}

export function formatValue(x: Computed, fmt: Style["fmt"] = "gen"): string {
  if (x.err) return x.err; const v = x.val; if (v === null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") {
    switch (fmt) {
      case "num": return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      case "int": return Math.round(v).toLocaleString("en-US");
      case "cur": return (v < 0 ? "-" : "") + "$" + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      case "pct": return (v * 100).toLocaleString("en-US", { maximumFractionDigits: 2 }) + "%";
      case "date": { const d = new Date(Math.round((v - 25569) * 86400000)); return isNaN(+d) ? String(v) : d.toISOString().slice(0, 10); }
      default: return Number.isInteger(v) ? String(v) : String(Math.round(v * 1e10) / 1e10);
    }
  }
  return v;
}

export function toTSV(rows: string[][]) { return rows.map(r => r.map(c => (/[\t\n"]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join("\t")).join("\n"); }
export function parseDelimited(text: string, sep: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"' && cur === "") q = true; else if (ch === sep) { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += ch; }
  if (cur !== "" || row.length) { row.push(cur); rows.push(row); } return rows;
}
export { addr, colToIndex, indexToCol };

export async function exportXlsx(book: Book, calc: ReturnType<typeof computeBook>): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default; const wb = new ExcelJS.Workbook(); wb.creator = "DocuFree";
  const nf = { gen: "General", num: "#,##0.00", int: "#,##0", cur: "$#,##0.00", pct: "0.00%", date: "yyyy-mm-dd" } as const;
  book.sheets.forEach((sh, si) => {
    const ws = wb.addWorksheet(sh.name.slice(0, 31) || `Sheet${si + 1}`);
    Object.entries(sh.widths).forEach(([c, w]) => { ws.getColumn(+c + 1).width = Math.max(4, w / 7); });
    for (const [k, cell] of Object.entries(sh.cells)) {
      const [c, r] = k.split(",").map(Number); const x = ws.getCell(r + 1, c + 1); const comp = calc(si, c, r);
      if (cell.v.startsWith("=") && cell.v.length > 1) { const res = comp.err ? ({ error: comp.err } as never) : (comp.val ?? undefined); x.value = { formula: cell.v.slice(1), result: res } as never; }
      else if (typeof comp.val === "number") x.value = comp.val; else if (typeof comp.val === "boolean") x.value = comp.val; else if (cell.v !== "") x.value = cell.v;
      const s = cell.s; if (!s) continue;
      if (s.b || s.i || s.color) x.font = { bold: s.b, italic: s.i, color: s.color ? { argb: "FF" + s.color.slice(1).toUpperCase() } : undefined };
      if (s.bg) x.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + s.bg.slice(1).toUpperCase() } };
      if (s.al) x.alignment = { horizontal: s.al };
      if (s.fmt && s.fmt !== "gen") x.numFmt = nf[s.fmt];
    }
  });
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf as ArrayBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function importXlsx(buf: ArrayBuffer): Promise<Book> {
  const ExcelJS = (await import("exceljs")).default; const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf);
  const sheets: Sheet[] = [];
  wb.eachSheet(ws => {
    const sh = emptySheet(ws.name); let maxR = 0, maxC = 0;
    ws.eachRow({ includeEmpty: false }, (row, rn) => { if (rn > 5000) return;
      row.eachCell({ includeEmpty: false }, (cell, cn) => {
        if (cn > 120) return; const c = cn - 1, r = rn - 1; let raw = ""; const val = cell.value as unknown;
        if (val && typeof val === "object" && "formula" in (val as object) || (val && typeof val === "object" && "sharedFormula" in (val as object))) {
          const f = (cell as unknown as { formula?: string }).formula; const res = (val as { result?: unknown }).result;
          raw = f ? "=" + f : res == null ? "" : String(res);
        } else if (val instanceof Date) raw = String(Math.round(val.getTime() / 86400000 + 25569));
        else if (val && typeof val === "object" && "richText" in (val as object)) raw = (val as { richText: { text: string }[] }).richText.map(t => t.text).join("");
        else if (val && typeof val === "object" && "text" in (val as object)) raw = String((val as { text: unknown }).text);
        else if (val && typeof val === "object" && "error" in (val as object)) raw = String((val as { error: string }).error);
        else if (val != null) raw = String(val);
        const s: Style = {}; const f = cell.font; if (f?.bold) s.b = true; if (f?.italic) s.i = true;
        const fc = f?.color?.argb; if (fc && fc.length === 8 && fc !== "FF000000") s.color = "#" + fc.slice(2);
        const fill = cell.fill as { type?: string; fgColor?: { argb?: string } } | undefined; if (fill?.type === "pattern" && fill.fgColor?.argb && fill.fgColor.argb.length === 8) s.bg = "#" + fill.fgColor.argb.slice(2);
        const al = cell.alignment?.horizontal; if (al === "left" || al === "center" || al === "right") s.al = al;
        const nm = cell.numFmt || ""; if (val instanceof Date || /[dy]{2}|mm\/|yy/i.test(nm)) s.fmt = "date"; else if (nm.includes("%")) s.fmt = "pct"; else if (/\$|€|£|\[\$/.test(nm)) s.fmt = "cur"; else if (/0\.0+/.test(nm)) s.fmt = "num"; else if (/#,##0$|^0$/.test(nm)) s.fmt = "int";
        if (raw !== "" || Object.keys(s).length) sh.cells[key(c, r)] = Object.keys(s).length ? { v: raw, s } : { v: raw };
        maxR = Math.max(maxR, r); maxC = Math.max(maxC, c);
      }); });
    ws.columns?.forEach((col, i) => { if (col && col.width && i < 120) sh.widths[i] = Math.round(col.width * 7); });
    sh.rows = Math.min(5000, Math.max(200, maxR + 50)); sh.cols = Math.min(120, Math.max(26, maxC + 3)); sheets.push(sh);
  });
  return { sheets: sheets.length ? sheets : [emptySheet("Sheet1")] };
}
