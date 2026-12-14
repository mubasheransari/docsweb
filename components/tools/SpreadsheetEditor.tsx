"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Undo2, Redo2, Bold, Italic, AlignLeft, AlignCenter, AlignRight, Download, Upload, Plus, Sigma, Trash2, ArrowDownAZ, ArrowUpZA, BarChart3, FileSpreadsheet } from "lucide-react";
import { Book, Sheet, Style, computeBook, formatValue, key, emptySheet, toTSV, parseDelimited, exportXlsx, importXlsx, addr, indexToCol } from "@/lib/sheet";
import { FUNCTION_NAMES, shiftFormula } from "@/lib/formula";
import { saveBlob } from "@/lib/download";

type Pt = { c: number; r: number };
const ROW_H = 26, HEAD_W = 46, VIEW_H = 560, DEF_W = 104;

function sample(): Book {
  const s = emptySheet("Sheet1"); const set = (c: number, r: number, v: string, st?: Style) => { s.cells[key(c, r)] = st ? { v, s: st } : { v }; };
  const head: Style = { b: true, bg: "#167b55", color: "#ffffff", al: "center" };
  ["Item", "Qty", "Unit price", "Total"].forEach((h, i) => set(i, 0, h, head));
  [["Design work", 3, 120], ["Hosting", 12, 9.5], ["Support hours", 8, 45]].forEach((row, i) => { set(0, i + 1, String(row[0])); set(1, i + 1, String(row[1])); set(2, i + 1, String(row[2]), { fmt: "cur" }); set(3, i + 1, `=B${i + 2}*C${i + 2}`, { fmt: "cur" }); });
  set(2, 5, "Subtotal", { b: true, al: "right" }); set(3, 5, "=SUM(D2:D4)", { b: true, fmt: "cur" });
  set(2, 6, "Tax 5%", { al: "right" }); set(3, 6, "=ROUND(D6*5%,2)", { fmt: "cur" });
  set(2, 7, "Total", { b: true, al: "right" }); set(3, 7, "=D6+D7", { b: true, fmt: "cur", bg: "#e8f5ed" });
  s.widths = { 0: 150 }; return { sheets: [s] };
}

export default function SpreadsheetEditor() {
  const [book, setBook] = useState<Book>(sample);
  const [si, setSi] = useState(0);
  const [anchor, setAnchor] = useState<Pt>({ c: 0, r: 0 }); const [focus, setFocus] = useState<Pt>({ c: 0, r: 0 });
  const [edit, setEdit] = useState<Pt | null>(null); const [editVal, setEditVal] = useState("");
  const [scroll, setScroll] = useState(0); const [msg, setMsg] = useState(""); const [chart, setChart] = useState<"" | "bar" | "line">("");
  const past = useRef<Book[]>([]); const future = useRef<Book[]>([]); const clip = useRef<{ tsv: string; cells: string[][]; at: Pt } | null>(null);
  const dragging = useRef(false); const gridRef = useRef<HTMLDivElement>(null); const editRef = useRef<HTMLInputElement>(null);
  const [, force] = useState(0);

  const sheet = book.sheets[si] ?? book.sheets[0];
  const calc = useMemo(() => computeBook(book), [book]);
  const sel = { c1: Math.min(anchor.c, focus.c), c2: Math.max(anchor.c, focus.c), r1: Math.min(anchor.r, focus.r), r2: Math.max(anchor.r, focus.r) };
  const active = focus.c === anchor.c && focus.r === anchor.r ? focus : anchor; const cur = { c: anchor.c, r: anchor.r };
  void active;

  const commit = useCallback((next: Book) => { past.current.push(book); if (past.current.length > 100) past.current.shift(); future.current = []; setBook(next); }, [book]);
  const undo = () => { const p = past.current.pop(); if (p) { future.current.push(book); setBook(p); if (si >= p.sheets.length) setSi(0); } };
  const redo = () => { const f = future.current.pop(); if (f) { past.current.push(book); setBook(f); } };
  const edited = (fn: (s: Sheet) => void): Book => { const sheets = book.sheets.map((s, i) => (i === si ? { ...s, cells: { ...s.cells }, widths: { ...s.widths } } : s)); fn(sheets[si]); return { sheets }; };
  const grow = (s: Sheet, c: number, r: number) => { if (r >= s.rows) s.rows = Math.min(10000, r + 50); if (c >= s.cols) s.cols = Math.min(200, c + 5); };
  const putRaw = (s: Sheet, c: number, r: number, v: string) => { const k = key(c, r); const old = s.cells[k]; if (v === "" && !old?.s) delete s.cells[k]; else s.cells[k] = { ...old, v }; grow(s, c, r); };
  const rawAt = (c: number, r: number) => sheet.cells[key(c, r)]?.v ?? "";
  const styleSel = (patch: Partial<Style>) => commit(edited(s => { for (let r = sel.r1; r <= sel.r2; r++) for (let c = sel.c1; c <= sel.c2; c++) { const k = key(c, r); const o = s.cells[k] ?? { v: "" }; const ns = { ...o.s, ...patch }; (Object.keys(ns) as (keyof Style)[]).forEach(x => ns[x] === undefined && delete ns[x]); s.cells[k] = { ...o, s: ns }; } }));
  const curStyle = sheet.cells[key(cur.c, cur.r)]?.s ?? {};
  const toggleStyle = (k: "b" | "i") => styleSel({ [k]: !curStyle[k] } as Partial<Style>);

  const fromBar = useRef(false);
  const startEdit = (c: number, r: number, initial?: string, bar = false) => { fromBar.current = bar; setEdit({ c, r }); setEditVal(initial ?? rawAt(c, r)); };
  const finishing = useRef(false);
  const toGrid = () => { finishing.current = true; gridRef.current?.focus(); finishing.current = false; }; // sync, so the next keystroke lands in the grid
  const finishEdit = (move?: Pt) => {
    if (!edit || finishing.current) return; const v = editVal; if (v !== rawAt(edit.c, edit.r)) commit(edited(s => putRaw(s, edit.c, edit.r, v)));
    setEdit(null); if (move) { const p = { c: Math.max(0, edit.c + move.c), r: Math.max(0, edit.r + move.r) }; setAnchor(p); setFocus(p); ensureVisible(p.r); } toGrid();
  };
  const ensureVisible = (r: number) => { const el = gridRef.current; if (!el) return; const top = r * ROW_H, h = el.clientHeight - ROW_H; if (top < el.scrollTop) el.scrollTop = top; else if (top + ROW_H > el.scrollTop + h) el.scrollTop = top + ROW_H - h; };
  const select = (c: number, r: number, extend: boolean) => { if (!extend) setAnchor({ c, r }); setFocus({ c, r }); };

  const clearSel = () => commit(edited(s => { for (let r = sel.r1; r <= sel.r2; r++) for (let c = sel.c1; c <= sel.c2; c++) putRaw(s, c, r, ""); }));
  const fill = (dir: "down" | "right") => commit(edited(s => {
    for (let r = sel.r1; r <= sel.r2; r++) for (let c = sel.c1; c <= sel.c2; c++) { if (dir === "down" && r === sel.r1) continue; if (dir === "right" && c === sel.c1) continue;
      const sc = dir === "right" ? sel.c1 : c, sr = dir === "down" ? sel.r1 : r; const src = s.cells[key(sc, sr)]; const v = src?.v ?? ""; putRaw(s, c, r, v.startsWith("=") ? shiftFormula(v, c - sc, r - sr) : v); if (src?.s) s.cells[key(c, r)] = { ...s.cells[key(c, r)], v: s.cells[key(c, r)]?.v ?? "", s: src.s }; } }));

  const copy = (cut: boolean, e?: React.ClipboardEvent) => {
    const cells: string[][] = [], disp: string[][] = [];
    for (let r = sel.r1; r <= sel.r2; r++) { const a: string[] = [], b: string[] = []; for (let c = sel.c1; c <= sel.c2; c++) { a.push(rawAt(c, r)); b.push(formatValue(calc(si, c, r), sheet.cells[key(c, r)]?.s?.fmt)); } cells.push(a); disp.push(b); }
    const tsv = toTSV(disp); clip.current = { tsv, cells, at: { c: sel.c1, r: sel.r1 } };
    if (e) { e.clipboardData.setData("text/plain", tsv); e.preventDefault(); } else navigator.clipboard?.writeText(tsv).catch(() => undefined);
    if (cut) clearSel(); setMsg(`${cut ? "Cut" : "Copied"} ${sel.r2 - sel.r1 + 1}×${sel.c2 - sel.c1 + 1} cells`);
  };
  const paste = (text: string) => {
    const internal = clip.current && clip.current.tsv === text ? clip.current : null;
    const rows = internal ? internal.cells : parseDelimited(text.replace(/\r\n/g, "\n").replace(/\n$/, ""), text.includes("\t") ? "\t" : text.includes(",") && text.includes("\n") ? "," : "\t");
    commit(edited(s => rows.forEach((row, dr) => row.forEach((v, dc) => { const t = internal && v.startsWith("=") ? shiftFormula(v, cur.c + dc - internal.at.c - dc, cur.r + dr - internal.at.r - dr) : v; putRaw(s, cur.c + dc, cur.r + dr, internal && v.startsWith("=") ? shiftFormula(v, cur.c - internal.at.c, cur.r - internal.at.r) : t); }))));
    setFocus({ c: cur.c + Math.max(0, (rows[0]?.length ?? 1) - 1), r: cur.r + rows.length - 1 }); setMsg(`Pasted ${rows.length} rows`);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (edit) return; const mod = e.ctrlKey || e.metaKey; const k = e.key;
    if (mod && k.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && k.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
    if (mod && k.toLowerCase() === "b") { e.preventDefault(); toggleStyle("b"); return; } if (mod && k.toLowerCase() === "i") { e.preventDefault(); toggleStyle("i"); return; }
    if (mod && k.toLowerCase() === "d") { e.preventDefault(); fill("down"); return; } if (mod && k.toLowerCase() === "r") { e.preventDefault(); fill("right"); return; }
    if (mod && k.toLowerCase() === "a") { e.preventDefault(); setAnchor({ c: 0, r: 0 }); setFocus({ c: sheet.cols - 1, r: sheet.rows - 1 }); return; }
    if (mod) return;
    const mv = (dc: number, dr: number) => { e.preventDefault(); const p = { c: Math.min(sheet.cols - 1, Math.max(0, focus.c + dc)), r: Math.min(sheet.rows - 1, Math.max(0, focus.r + dr)) }; if (e.shiftKey) setFocus(p); else { setAnchor(p); setFocus(p); } ensureVisible(p.r); };
    if (k === "ArrowDown") mv(0, 1); else if (k === "ArrowUp") mv(0, -1); else if (k === "ArrowLeft") mv(-1, 0); else if (k === "ArrowRight") mv(1, 0);
    else if (k === "Tab") mv(e.shiftKey ? -1 : 1, 0); else if (k === "Enter") { e.preventDefault(); startEdit(cur.c, cur.r); } else if (k === "F2") { e.preventDefault(); startEdit(cur.c, cur.r); }
    else if (k === "Delete" || k === "Backspace") { e.preventDefault(); clearSel(); }
    else if (k.length === 1 && !e.altKey) { e.preventDefault(); startEdit(cur.c, cur.r, k); }
  };

  const onEditKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); finishEdit({ c: 0, r: e.shiftKey ? -1 : 1 }); } else if (e.key === "Tab") { e.preventDefault(); finishEdit({ c: e.shiftKey ? -1 : 1, r: 0 }); }
    else if (e.key === "Escape") { finishing.current = true; setEdit(null); toGrid(); }
  };
  const pointing = !!edit && editVal.startsWith("=") && /[=+\-*/(,^&<>;:]$/.test(editVal);
  const cellDown = (c: number, r: number, e: React.MouseEvent) => {
    if (pointing) { e.preventDefault(); setEditVal(v => v + addr(c, r)); editRef.current?.focus(); return; }
    if (edit) finishEdit(); dragging.current = true; select(c, r, e.shiftKey); gridRef.current?.focus();
  };
  useEffect(() => { const up = () => { dragging.current = false; }; window.addEventListener("mouseup", up); return () => window.removeEventListener("mouseup", up); }, []);

  // formula bar
  const barVal = edit ? editVal : rawAt(cur.c, cur.r);
  const suggestions = useMemo(() => { if (!edit || !editVal.startsWith("=")) return []; const m = /([A-Za-z]+)$/.exec(editVal); if (!m || /\d$/.test(editVal)) return []; return FUNCTION_NAMES.filter(f => f.startsWith(m[1].toUpperCase()) && f !== m[1].toUpperCase()).slice(0, 7); }, [edit, editVal]);
  const pickFn = (name: string) => setEditVal(v => v.replace(/[A-Za-z]+$/, name + "("));
  const insertFn = (name: string) => { if (!name) return; if (!edit) startEdit(cur.c, cur.r, "=" + name + "("); else setEditVal(v => (v.startsWith("=") ? v + name + "(" : "=" + name + "(")); };
  const autoSum = () => {
    const c = sel.c1, r = sel.r2; let r0 = r; if (sel.r1 !== sel.r2 || sel.c1 !== sel.c2) { const target = { c: sel.c2, r: sel.r2 + 1 }; commit(edited(s => putRaw(s, target.c, target.r, `=SUM(${addr(sel.c1, sel.r1)}:${addr(sel.c2, sel.r2)})`))); setAnchor(target); setFocus(target); return; }
    let rr = r - 1; while (rr >= 0 && typeof calc(si, c, rr).val === "number") rr--; r0 = rr + 1; if (r0 >= r) { setMsg("Select the numbers you want to total first, then press AutoSum."); return; }
    commit(edited(s => putRaw(s, c, r, `=SUM(${addr(c, r0)}:${addr(c, r - 1)})`)));
  };
  const sortBy = (asc: boolean) => {
    const rows: number[] = []; for (let r = sel.r1; r <= sel.r2; r++) rows.push(r); if (rows.length < 2) { setMsg("Select at least 2 rows to sort."); return; }
    for (let r = sel.r1; r <= sel.r2; r++) for (let c = sel.c1; c <= sel.c2; c++) if (rawAt(c, r).startsWith("=")) { setMsg("Sorting isn't available for ranges that contain formulas."); return; }
    const kc = cur.c; const val = (r: number) => { const x = calc(si, kc, r).val; return x === null ? null : x; };
    const sorted = [...rows].sort((a, b) => { const x = val(a), y = val(b); if (x === null) return 1; if (y === null) return -1; const d = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y)); return asc ? d : -d; });
    commit(edited(s => { const snap = rows.map(r => { const o: Record<number, ReturnType<typeof Object>> = {}; for (let c = sel.c1; c <= sel.c2; c++) o[c] = s.cells[key(c, r)]; return o; }); sorted.forEach((src, i) => { for (let c = sel.c1; c <= sel.c2; c++) { const cell = snap[rows.indexOf(src)][c] as Sheet["cells"][string] | undefined; if (cell) s.cells[key(c, rows[i])] = cell; else delete s.cells[key(c, rows[i])]; } }); }));
  };

  // files
  const openFile = async (f?: File) => {
    if (!f) return; try {
      if (/\.csv$|\.tsv$|\.txt$/i.test(f.name)) { const t = await f.text(); const rows = parseDelimited(t, /\.tsv$/i.test(f.name) || (t.split("\n")[0].match(/\t/g)?.length ?? 0) > (t.split("\n")[0].match(/,/g)?.length ?? 0) ? "\t" : ","); const s = emptySheet(f.name.replace(/\.[^.]+$/, "").slice(0, 30)); rows.forEach((row, r) => row.forEach((v, c) => { if (v !== "") s.cells[key(c, r)] = { v }; })); s.rows = Math.max(200, rows.length + 50); s.cols = Math.max(26, Math.max(...rows.map(r => r.length)) + 3); commit({ sheets: [s] }); }
      else commit(await importXlsx(await f.arrayBuffer()));
      setSi(0); setAnchor({ c: 0, r: 0 }); setFocus({ c: 0, r: 0 }); setMsg(`Opened ${f.name}`);
    } catch (e) { console.error(e); setMsg("Couldn't open that file. Use .xlsx, .csv or .tsv (legacy .xls isn't supported)."); }
  };
  const downloadXlsx = async () => saveBlob(await exportXlsx(book, calc), `${sheet.name || "workbook"}.xlsx`);
  const downloadCsv = () => { let maxC = 0, maxR = 0; Object.keys(sheet.cells).forEach(k => { const [c, r] = k.split(",").map(Number); if (sheet.cells[k].v !== "") { maxC = Math.max(maxC, c); maxR = Math.max(maxR, r); } }); const rows: string[][] = []; for (let r = 0; r <= maxR; r++) { const row: string[] = []; for (let c = 0; c <= maxC; c++) row.push(formatValue(calc(si, c, r), undefined)); rows.push(row); } saveBlob(new Blob(["\ufeff" + rows.map(r => r.map(x => (/[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x)).join(",")).join("\n")], { type: "text/csv" }), `${sheet.name}.csv`); };

  // sheets
  const addSheet = () => { let n = book.sheets.length + 1; while (book.sheets.some(s => s.name === `Sheet${n}`)) n++; commit({ sheets: [...book.sheets, emptySheet(`Sheet${n}`)] }); setSi(book.sheets.length); };
  const renameSheet = (i: number) => { const n = prompt("Sheet name", book.sheets[i].name)?.trim(); if (!n || book.sheets.some((s, j) => j !== i && s.name.toLowerCase() === n.toLowerCase())) return; commit({ sheets: book.sheets.map((s, j) => (j === i ? { ...s, name: n.slice(0, 31) } : s)) }); };
  const delSheet = (i: number) => { if (book.sheets.length < 2 || !confirm(`Delete “${book.sheets[i].name}”?`)) return; commit({ sheets: book.sheets.filter((_, j) => j !== i) }); setSi(0); };

  // virtual rows
  const first = Math.max(0, Math.floor(scroll / ROW_H) - 3), last = Math.min(sheet.rows, Math.ceil((scroll + VIEW_H) / ROW_H) + 3);
  const colW = (c: number) => sheet.widths[c] ?? DEF_W;
  const resize = (c: number, e: React.MouseEvent) => { e.stopPropagation(); e.preventDefault(); const x0 = e.clientX, w0 = colW(c); const mv = (ev: MouseEvent) => { sheet.widths[c] = Math.max(32, w0 + ev.clientX - x0); force(n => n + 1); }; const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); setBook(b => ({ ...b })); }; window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); };

  // chart data from selection
  const chartData = useMemo(() => {
    if (!chart) return null; const multi = sel.c2 > sel.c1; const labels: string[] = [], series: { name: string; vals: number[] }[] = [];
    const rowsN = sel.r2 - sel.r1 + 1; if (rowsN < 2 && !multi) return null;
    const hdr = typeof calc(si, sel.c1 + (multi ? 1 : 0), sel.r1).val === "string"; const r0 = hdr ? sel.r1 + 1 : sel.r1;
    for (let r = r0; r <= sel.r2; r++) labels.push(multi ? formatValue(calc(si, sel.c1, r)) : String(r + 1));
    for (let c = multi ? sel.c1 + 1 : sel.c1; c <= sel.c2; c++) series.push({ name: hdr ? formatValue(calc(si, c, sel.r1)) : indexToCol(c), vals: labels.map((_, i) => { const v = calc(si, c, r0 + i).val; return typeof v === "number" ? v : 0; }) });
    return { labels, series };
  }, [chart, sel.c1, sel.c2, sel.r1, sel.r2, calc, si]); // eslint-disable-line react-hooks/exhaustive-deps

  const colsArr = Array.from({ length: sheet.cols }, (_, i) => i);
  const totalW = HEAD_W + colsArr.reduce((s, c) => s + colW(c), 0);
  const palette = ["#167b55", "#5574c4", "#f2a65a", "#b94b37", "#8a62b2", "#2f9bb3"];

  return <div className="ss">
    <div className="ss-bar">
      <label className="button secondary sm"><Upload size={15} /> Open<input hidden type="file" accept=".xlsx,.csv,.tsv,.txt" onChange={e => { openFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
      <button className="button primary sm" onClick={downloadXlsx}><Download size={15} /> Excel (.xlsx)</button><button className="button secondary sm" onClick={downloadCsv}>CSV</button>
      <span className="sep" /><button className="icon-btn" title="Undo (Ctrl+Z)" onClick={undo}><Undo2 size={16} /></button><button className="icon-btn" title="Redo (Ctrl+Y)" onClick={redo}><Redo2 size={16} /></button>
      <span className="sep" /><button className={"icon-btn" + (curStyle.b ? " on" : "")} title="Bold" onClick={() => toggleStyle("b")}><Bold size={16} /></button><button className={"icon-btn" + (curStyle.i ? " on" : "")} title="Italic" onClick={() => toggleStyle("i")}><Italic size={16} /></button>
      {(["left", "center", "right"] as const).map(a => <button key={a} className={"icon-btn" + (curStyle.al === a ? " on" : "")} title={`Align ${a}`} onClick={() => styleSel({ al: curStyle.al === a ? undefined : a })}>{a === "left" ? <AlignLeft size={16} /> : a === "center" ? <AlignCenter size={16} /> : <AlignRight size={16} />}</button>)}
      <label className="swatch" title="Text colour"><span style={{ color: curStyle.color || "#17221e" }}>A</span><input type="color" value={curStyle.color || "#17221e"} onChange={e => styleSel({ color: e.target.value })} /></label>
      <label className="swatch" title="Fill colour"><span className="fillchip" style={{ background: curStyle.bg || "#fff" }} /><input type="color" value={curStyle.bg || "#ffffff"} onChange={e => styleSel({ bg: e.target.value })} /></label>
      <select className="ss-sel" value={curStyle.fmt || "gen"} onChange={e => styleSel({ fmt: e.target.value as Style["fmt"] })} title="Number format"><option value="gen">General</option><option value="num">Number 0.00</option><option value="int">Integer 1,000</option><option value="cur">Currency $</option><option value="pct">Percent %</option><option value="date">Date</option></select>
      <span className="sep" /><button className="button secondary sm" onClick={autoSum}><Sigma size={15} /> AutoSum</button>
      <select className="ss-sel" value="" onChange={e => insertFn(e.target.value)} title="Insert function"><option value="">fx Functions</option>{FUNCTION_NAMES.map(f => <option key={f} value={f}>{f}</option>)}</select>
      <button className="icon-btn" title="Sort A→Z by active column" onClick={() => sortBy(true)}><ArrowDownAZ size={16} /></button><button className="icon-btn" title="Sort Z→A" onClick={() => sortBy(false)}><ArrowUpZA size={16} /></button>
      <button className={"icon-btn" + (chart ? " on" : "")} title="Chart selection" onClick={() => setChart(chart ? "" : "bar")}><BarChart3 size={16} /></button>
      <button className="icon-btn" title="Clear selection" onClick={clearSel}><Trash2 size={16} /></button>
    </div>
    <div className="ss-fx"><span className="ss-name">{sel.c1 === sel.c2 && sel.r1 === sel.r2 ? addr(cur.c, cur.r) : `${addr(sel.c1, sel.r1)}:${addr(sel.c2, sel.r2)}`}</span><span className="fx">fx</span>
      <div className="ss-fxwrap"><input value={barVal} placeholder="Type a value or a formula like =SUM(A1:A5)" onFocus={() => !edit && startEdit(cur.c, cur.r, undefined, true)} onChange={e => { if (!edit) { fromBar.current = true; setEdit({ ...cur }); } setEditVal(e.target.value); }} onKeyDown={onEditKey} onBlur={() => { if (edit && fromBar.current && !pointing) setTimeout(() => { if (document.activeElement !== editRef.current) finishEdit(); }, 0); }} />
        {suggestions.length > 0 && <div className="ss-sug">{suggestions.map(s => <button key={s} onMouseDown={e => { e.preventDefault(); pickFn(s); }}>{s}</button>)}</div>}</div></div>
    <div className="ss-grid" ref={gridRef} tabIndex={0} style={{ height: VIEW_H }} onKeyDown={onKey} onScroll={e => setScroll((e.target as HTMLDivElement).scrollTop)} onCopy={e => copy(false, e)} onCut={e => copy(true, e)} onPaste={e => { e.preventDefault(); paste(e.clipboardData.getData("text/plain")); }}>
      <table style={{ width: totalW }}>
        <colgroup><col style={{ width: HEAD_W }} />{colsArr.map(c => <col key={c} style={{ width: colW(c) }} />)}</colgroup>
        <thead><tr><th className="corner" onClick={() => { setAnchor({ c: 0, r: 0 }); setFocus({ c: sheet.cols - 1, r: sheet.rows - 1 }); }} />{colsArr.map(c => <th key={c} className={c >= sel.c1 && c <= sel.c2 ? "hl" : ""} onClick={() => { setAnchor({ c, r: 0 }); setFocus({ c, r: sheet.rows - 1 }); }}>{indexToCol(c)}<i className="rs" onMouseDown={e => resize(c, e)} /></th>)}</tr></thead>
        <tbody>
          {first > 0 && <tr style={{ height: first * ROW_H }}><td colSpan={sheet.cols + 1} /></tr>}
          {Array.from({ length: last - first }, (_, i) => first + i).map(r => <tr key={r} style={{ height: ROW_H }}>
            <th className={r >= sel.r1 && r <= sel.r2 ? "hl" : ""} onClick={() => { setAnchor({ c: 0, r }); setFocus({ c: sheet.cols - 1, r }); }}>{r + 1}</th>
            {colsArr.map(c => { const cell = sheet.cells[key(c, r)]; const st = cell?.s; const x = cell ? calc(si, c, r) : { val: null }; const inSel = c >= sel.c1 && c <= sel.c2 && r >= sel.r1 && r <= sel.r2; const isCur = c === cur.c && r === cur.r; const editing = edit && edit.c === c && edit.r === r;
              const text = cell ? formatValue(x, st?.fmt) : ""; const isNum = typeof x.val === "number";
              return <td key={c} className={(inSel ? "sel " : "") + (isCur ? "cur " : "") + (x.err ? "err" : "")} style={{ background: inSel && !isCur ? undefined : st?.bg, color: st?.color, fontWeight: st?.b ? 700 : undefined, fontStyle: st?.i ? "italic" : undefined, textAlign: st?.al ?? (isNum ? "right" : "left") }}
                onMouseDown={e => cellDown(c, r, e)} onMouseEnter={() => { if (dragging.current) setFocus({ c, r }); }} onDoubleClick={() => startEdit(c, r)}>
                {editing ? <input ref={el => { editRef.current = el; if (el && !fromBar.current && document.activeElement !== el) { el.focus(); const n = el.value.length; el.setSelectionRange(n, n); } }} className="ss-edit" value={editVal} onChange={e => setEditVal(e.target.value)} onKeyDown={onEditKey} onBlur={() => { if (!pointing && !finishing.current) finishEdit(); }} /> : text}</td>; })}
          </tr>)}
          {last < sheet.rows && <tr style={{ height: (sheet.rows - last) * ROW_H }}><td colSpan={sheet.cols + 1} /></tr>}
        </tbody>
      </table>
    </div>
    <div className="ss-tabs">
      {book.sheets.map((s, i) => <button key={s.name + i} className={i === si ? "on" : ""} onClick={() => { setSi(i); setAnchor({ c: 0, r: 0 }); setFocus({ c: 0, r: 0 }); }} onDoubleClick={() => renameSheet(i)} onContextMenu={e => { e.preventDefault(); delSheet(i); }} title="Double-click to rename · right-click to delete">{s.name}</button>)}
      <button className="add" onClick={addSheet} title="Add sheet"><Plus size={15} /></button>
      <span className="ss-msg">{msg || "Tip: type = to start a formula; click cells to insert references. Ctrl+D fills down."}</span>
      <button className="plain-btn" onClick={() => commit(edited(s => { s.rows += 100; }))}>+100 rows</button><button className="plain-btn" onClick={() => commit(edited(s => { s.cols = Math.min(200, s.cols + 5); }))}>+5 cols</button>
    </div>
    {chart && <div className="card-box" style={{ marginTop: 14 }}>
      <div className="row-gap" style={{ justifyContent: "space-between" }}><b style={{ fontSize: 13 }}><FileSpreadsheet size={14} /> Chart of selected cells</b><span className="row-gap"><button className={"button sm secondary" + (chart === "bar" ? " active" : "")} onClick={() => setChart("bar")}>Bar</button><button className={"button sm secondary" + (chart === "line" ? " active" : "")} onClick={() => setChart("line")}>Line</button></span></div>
      {!chartData || !chartData.labels.length ? <p className="hint">Select a range with labels in the first column and numbers to the right (e.g. A1:C6).</p> : (() => {
        const W = 640, H = 240, P = 34; const all = chartData.series.flatMap(s => s.vals); const mx = Math.max(1, ...all), mn = Math.min(0, ...all); const sy = (v: number) => H - P - ((v - mn) / (mx - mn || 1)) * (H - P * 1.6); const n = chartData.labels.length; const gw = (W - P * 2) / n;
        return <svg viewBox={`0 0 ${W} ${H}`} className="ss-chart"><line x1={P} x2={W - P} y1={sy(0)} y2={sy(0)} stroke="#cdd7d0" />
          {[0, .25, .5, .75, 1].map(t => { const v = mn + (mx - mn) * t; return <g key={t}><line x1={P} x2={W - P} y1={sy(v)} y2={sy(v)} stroke="#eef2ef" /><text x={P - 5} y={sy(v) + 3} fontSize="9" textAnchor="end" fill="#78857c">{Math.round(v * 100) / 100}</text></g>; })}
          {chart === "bar" ? chartData.series.map((s, si2) => s.vals.map((v, i) => { const bw = (gw * 0.7) / chartData.series.length; return <rect key={si2 + "-" + i} x={P + i * gw + gw * 0.15 + si2 * bw} y={Math.min(sy(v), sy(0))} width={bw - 1} height={Math.abs(sy(v) - sy(0))} fill={palette[si2 % palette.length]} rx="2" />; }))
            : chartData.series.map((s, si2) => <polyline key={si2} fill="none" stroke={palette[si2 % palette.length]} strokeWidth="2.5" points={s.vals.map((v, i) => `${P + i * gw + gw / 2},${sy(v)}`).join(" ")} />)}
          {chartData.labels.map((l, i) => <text key={i} x={P + i * gw + gw / 2} y={H - 12} fontSize="9" textAnchor="middle" fill="#59655e">{l.slice(0, 12)}</text>)}
          {chartData.series.map((s, i) => <g key={i}><rect x={P + i * 110} y={4} width="9" height="9" fill={palette[i % palette.length]} rx="2" /><text x={P + i * 110 + 13} y={12} fontSize="10" fill="#39463f">{s.name.slice(0, 14)}</text></g>)}</svg>; })()}
    </div>}
  </div>;
}
