"use client";
import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, Editor } from "@tiptap/react";
import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import TextStyle from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import FontFamily from "@tiptap/extension-font-family";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import ImageExt from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import { Bold, Italic, Underline as U, Strikethrough, AlignLeft, AlignCenter, AlignRight, AlignJustify, List, ListOrdered, Quote, Minus, Link2, ImageIcon, Table2, Undo2, Redo2, Download, Upload, Sigma, Printer, Highlighter, Code2 } from "lucide-react";
import { evalTableFormula } from "@/lib/tableFormula";
import { evaluate, errMsg } from "@/lib/formula";
import { docToDocx, PageSetup } from "@/lib/docxExport";
import { saveBlob, readAsDataURL } from "@/lib/download";

const FontSize = Extension.create({ name: "fontSize", addGlobalAttributes() { return [{ types: ["textStyle"], attributes: { fontSize: { default: null, parseHTML: el => (el as HTMLElement).style.fontSize || null, renderHTML: a => (a.fontSize ? { style: `font-size:${a.fontSize}` } : {}) } } }]; } });
const attr = (name: string, html: string) => ({ default: null, parseHTML: (el: HTMLElement) => el.getAttribute(html), renderHTML: (a: Record<string, unknown>) => (a[name] ? { [html]: String(a[name]) } : {}) });
const FCell = TableCell.extend({ addAttributes() { return { ...this.parent?.(), backgroundColor: { default: null, parseHTML: (el: HTMLElement) => el.getAttribute("data-bg") || el.style.backgroundColor || null, renderHTML: (a: Record<string, unknown>) => (a.backgroundColor ? { "data-bg": String(a.backgroundColor), style: `background-color:${a.backgroundColor}` } : {}) }, formula: attr("formula", "data-formula"), decimals: attr("decimals", "data-decimals"), prefix: attr("prefix", "data-prefix") }; } });
const FHeader = TableHeader.extend({ addAttributes() { return { ...this.parent?.(), backgroundColor: { default: null, parseHTML: (el: HTMLElement) => el.getAttribute("data-bg") || el.style.backgroundColor || null, renderHTML: (a: Record<string, unknown>) => (a.backgroundColor ? { "data-bg": String(a.backgroundColor), style: `background-color:${a.backgroundColor}` } : {}) }, formula: attr("formula", "data-formula"), decimals: attr("decimals", "data-decimals"), prefix: attr("prefix", "data-prefix") }; } });

const FONTS = ["Calibri", "Arial", "Times New Roman", "Georgia", "Verdana", "Courier New", "Trebuchet MS", "Tahoma"];
const SIZES = [10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48];
const KEY = "docufree.word.v1";
const START = `<h1>Untitled document</h1><p>Start typing here. Use the <b>Σ Formula</b> button to add calculations to tables — try the example below.</p><table><tbody><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr><tr><td>Design</td><td>3</td><td>120</td><td data-formula="=B2*C2" data-decimals="2">360.00</td></tr><tr><td>Hosting</td><td>12</td><td>9.5</td><td data-formula="=B3*C3" data-decimals="2">114.00</td></tr><tr><th>Total</th><th></th><th></th><td data-formula="=SUM(ABOVE)" data-decimals="2" data-prefix="$">$474.00</td></tr></tbody></table><p></p>`;

export function recalcTables(editor: Editor): number {
  const { state } = editor; const edits: { from: number; to: number; text: string }[] = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name !== "table") return;
    const grid: string[][] = [], cells: { r: number; c: number; pos: number; size: number; a: Record<string, string | null> }[] = [];
    node.forEach((row, ro, ri) => { const line: string[] = []; row.forEach((cell, co, ci) => { line.push(cell.textContent); cells.push({ r: ri, c: ci, pos: pos + 1 + ro + 1 + co, size: cell.nodeSize, a: cell.attrs as never }); }); grid.push(line); });
    // iterate to settle chained formulas (max 6 passes)
    const fcells = cells.filter(x => x.a.formula);
    for (let pass = 0; pass < 6; pass++) { let changed = false; for (const x of fcells) { const t = evalTableFormula(String(x.a.formula), grid, x.r, x.c, { decimals: x.a.decimals == null || x.a.decimals === "" ? null : Number(x.a.decimals), prefix: x.a.prefix ?? "" }); if (grid[x.r][x.c] !== t) { grid[x.r][x.c] = t; changed = true; } } if (!changed) break; }
    fcells.forEach(x => edits.push({ from: x.pos + 1, to: x.pos + x.size - 1, text: grid[x.r][x.c] }));
    return false;
  });
  if (!edits.length) return 0; const tr = state.tr; const { schema } = state;
  edits.sort((a, b) => b.from - a.from).forEach(e => { const old = state.doc.textBetween(e.from, e.to, " "); if (old === e.text) return; tr.replaceWith(e.from, e.to, schema.nodes.paragraph.create(null, e.text ? schema.text(e.text) : undefined)); });
  if (tr.docChanged) editor.view.dispatch(tr); return edits.length;
}

const Btn = ({ on, act, title, children, dis }: { on?: boolean; act: () => void; title: string; children: React.ReactNode; dis?: boolean }) => <button type="button" className={"icon-btn" + (on ? " on" : "")} title={title} aria-label={title} disabled={dis} onMouseDown={e => e.preventDefault()} onClick={act}>{children}</button>;

export default function WordEditor() {
  const [page, setPage] = useState<PageSetup>({ size: "a4", landscape: false, margin: 1 });
  const [panel, setPanel] = useState(false); const [f, setF] = useState("=SUM(ABOVE)"); const [dec, setDec] = useState("auto"); const [pre, setPre] = useState(""); const [msg, setMsg] = useState("");
  const [tblRows, setTblRows] = useState(3), [tblCols, setTblCols] = useState(3); const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null); const imgRef = useRef<HTMLInputElement>(null); const [title, setTitle] = useState("document");

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit, Underline, TextStyle, FontSize, Color, FontFamily, Highlight.configure({ multicolor: true }), TextAlign.configure({ types: ["heading", "paragraph"] }), Link.configure({ openOnClick: false }), ImageExt.configure({ allowBase64: true }),
      Table.configure({ resizable: true }), TableRow, FHeader, FCell],
    content: START,
    editorProps: { attributes: { class: "word-page", spellcheck: "true" } },
    onUpdate: ({ editor }) => { try { localStorage.setItem(KEY, editor.getHTML()); } catch { /* quota */ } },
  });
  useEffect(() => { if (!editor) return; try { const s = localStorage.getItem(KEY); if (s) editor.commands.setContent(s); } catch { /* ignore */ } }, [editor]);
  if (!editor) return <div className="workspace">Loading editor…</div>;
  const inTable = editor.isActive("tableCell") || editor.isActive("tableHeader");
  const ts = editor.getAttributes("textStyle");

  const apply = () => {
    if (inTable) {
      const attrs = { formula: f.startsWith("=") ? f : "=" + f, decimals: dec === "auto" ? null : dec, prefix: pre || null };
      editor.chain().focus().setCellAttribute("formula", attrs.formula).setCellAttribute("decimals", attrs.decimals).setCellAttribute("prefix", attrs.prefix).run(); recalcTables(editor); setMsg("Formula applied to the cell.");
    } else {
      try { const v = evaluate(f.replace(/^=/, ""), { get: () => null }); const t = typeof v === "number" ? v.toLocaleString("en-US", { maximumFractionDigits: dec === "auto" ? 6 : +dec, minimumFractionDigits: dec === "auto" ? 0 : +dec }) : String(v ?? ""); editor.chain().focus().insertContent(pre + t).run(); setMsg(`Inserted result: ${pre}${t}`); } catch (e) { setMsg(errMsg(e)); }
    }
  };
  const clearFormula = () => { if (inTable) { editor.chain().focus().setCellAttribute("formula", null).setCellAttribute("decimals", null).setCellAttribute("prefix", null).run(); setMsg("Formula removed (value kept)."); } };
  const setLink = () => { const p = editor.getAttributes("link").href as string | undefined; const u = prompt("Link URL (leave empty to remove)", p ?? "https://"); if (u === null) return; if (!u.trim()) editor.chain().focus().unsetLink().run(); else editor.chain().focus().extendMarkRange("link").setLink({ href: u.trim() }).run(); };
  const addImage = async (file?: File) => { if (file?.type.startsWith("image/")) editor.chain().focus().setImage({ src: await readAsDataURL(file) }).run(); };

  const openFile = async (file?: File) => {
    if (!file) return; setBusy(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (ext === "docx") { const mammoth = await import("mammoth"); const r = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }); editor.commands.setContent(r.value || "<p></p>"); setMsg(r.messages.length ? `Opened with ${r.messages.length} formatting note(s) — some Word-only features may be simplified.` : "Opened."); }
      else if (ext === "html" || ext === "htm") editor.commands.setContent(await file.text());
      else if (ext === "txt" || ext === "md") editor.commands.setContent((await file.text()).split(/\n{2,}/).map(p => `<p>${p.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!).replace(/\n/g, "<br>")}</p>`).join(""));
      else { setMsg("Please open a .docx, .html or .txt file (legacy .doc isn't supported)."); return; }
      setTitle(file.name.replace(/\.[^.]+$/, "")); recalcTables(editor);
    } catch (e) { console.error(e); setMsg("Couldn't read that file."); } finally { setBusy(false); }
  };
  const exportDocx = async () => { setBusy(true); try { saveBlob(await docToDocx(editor.getJSON() as never, page), `${title || "document"}.docx`); } catch (e) { console.error(e); setMsg("DOCX export failed: " + (e as Error).message); } finally { setBusy(false); } };
  const exportHtml = () => saveBlob(new Blob([`<!doctype html><meta charset="utf-8"><title>${title}</title><body style="font-family:Calibri,Arial,sans-serif;max-width:800px;margin:2rem auto">${editor.getHTML()}</body>`], { type: "text/html" }), `${title}.html`);
  const printPdf = () => {
    const css = `@page{size:${page.size === "a4" ? "A4" : "Letter"} ${page.landscape ? "landscape" : "portrait"};margin:${page.margin}in}body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5;color:#000;margin:0}table{border-collapse:collapse;width:100%}td,th{border:1px solid #888;padding:5px 8px;vertical-align:top}th{background:#eef2ef}img{max-width:100%}blockquote{border-left:3px solid #bbb;margin-left:0;padding-left:12px;color:#444}pre{background:#f3f4f6;padding:10px}p{margin:0 0 8pt}`;
    const w = window.open("", "_blank"); if (!w) { setMsg("Allow pop-ups to print/save as PDF."); return; } w.document.write(`<!doctype html><title>${title}</title><style>${css}</style><body>${editor.getHTML()}</body>`); w.document.close(); w.focus(); setTimeout(() => w.print(), 350);
  };
  const words = editor.getText().trim().split(/\s+/).filter(Boolean).length;

  return <div className="word">
    <div className="ss-bar">
      <input className="doc-title" value={title} onChange={e => setTitle(e.target.value)} aria-label="Document name" />
      <label className="button secondary sm"><Upload size={15} /> Open<input ref={fileRef} hidden type="file" accept=".docx,.html,.htm,.txt,.md" onChange={e => { openFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
      <button className="button primary sm" disabled={busy} onClick={exportDocx}><Download size={15} /> Word (.docx)</button><button className="button secondary sm" onClick={printPdf}><Printer size={15} /> PDF / Print</button><button className="button secondary sm" onClick={exportHtml}>HTML</button>
      <select className="ss-sel" value={page.size} onChange={e => setPage({ ...page, size: e.target.value as PageSetup["size"] })}><option value="a4">A4</option><option value="letter">Letter</option></select>
      <select className="ss-sel" value={page.landscape ? "l" : "p"} onChange={e => setPage({ ...page, landscape: e.target.value === "l" })}><option value="p">Portrait</option><option value="l">Landscape</option></select>
      <select className="ss-sel" value={page.margin} onChange={e => setPage({ ...page, margin: +e.target.value })}><option value={0.5}>Margins 0.5″</option><option value={0.75}>0.75″</option><option value={1}>1″</option><option value={1.25}>1.25″</option></select>
    </div>
    <div className="ss-bar wtool">
      <Btn title="Undo" act={() => editor.chain().focus().undo().run()}><Undo2 size={16} /></Btn><Btn title="Redo" act={() => editor.chain().focus().redo().run()}><Redo2 size={16} /></Btn><span className="sep" />
      <select className="ss-sel" value={editor.isActive("heading", { level: 1 }) ? "1" : editor.isActive("heading", { level: 2 }) ? "2" : editor.isActive("heading", { level: 3 }) ? "3" : "0"} onChange={e => { const v = +e.target.value; v ? editor.chain().focus().setHeading({ level: v as 1 | 2 | 3 }).run() : editor.chain().focus().setParagraph().run(); }}><option value="0">Normal</option><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option></select>
      <select className="ss-sel" value={ts.fontFamily ?? ""} onChange={e => (e.target.value ? editor.chain().focus().setFontFamily(e.target.value).run() : editor.chain().focus().unsetFontFamily().run())}><option value="">Font</option>{FONTS.map(x => <option key={x} value={x} style={{ fontFamily: x }}>{x}</option>)}</select>
      <select className="ss-sel" value={ts.fontSize ?? ""} onChange={e => (e.target.value ? editor.chain().focus().setMark("textStyle", { fontSize: e.target.value }).run() : editor.chain().focus().setMark("textStyle", { fontSize: null }).run())}><option value="">Size</option>{SIZES.map(s => <option key={s} value={`${s}px`}>{s}</option>)}</select><span className="sep" />
      <Btn title="Bold" on={editor.isActive("bold")} act={() => editor.chain().focus().toggleBold().run()}><Bold size={16} /></Btn><Btn title="Italic" on={editor.isActive("italic")} act={() => editor.chain().focus().toggleItalic().run()}><Italic size={16} /></Btn><Btn title="Underline" on={editor.isActive("underline")} act={() => editor.chain().focus().toggleUnderline().run()}><U size={16} /></Btn><Btn title="Strikethrough" on={editor.isActive("strike")} act={() => editor.chain().focus().toggleStrike().run()}><Strikethrough size={16} /></Btn><Btn title="Code" on={editor.isActive("code")} act={() => editor.chain().focus().toggleCode().run()}><Code2 size={16} /></Btn>
      <label className="swatch" title="Text colour"><span style={{ color: ts.color || "#17221e" }}>A</span><input type="color" value={ts.color || "#17221e"} onChange={e => editor.chain().focus().setColor(e.target.value).run()} /></label>
      <label className="swatch" title="Highlight"><Highlighter size={15} /><input type="color" value="#fff59d" onChange={e => editor.chain().focus().setHighlight({ color: e.target.value }).run()} /></label><span className="sep" />
      <Btn title="Align left" on={editor.isActive({ textAlign: "left" })} act={() => editor.chain().focus().setTextAlign("left").run()}><AlignLeft size={16} /></Btn><Btn title="Center" on={editor.isActive({ textAlign: "center" })} act={() => editor.chain().focus().setTextAlign("center").run()}><AlignCenter size={16} /></Btn><Btn title="Right" on={editor.isActive({ textAlign: "right" })} act={() => editor.chain().focus().setTextAlign("right").run()}><AlignRight size={16} /></Btn><Btn title="Justify" on={editor.isActive({ textAlign: "justify" })} act={() => editor.chain().focus().setTextAlign("justify").run()}><AlignJustify size={16} /></Btn><span className="sep" />
      <Btn title="Bullets" on={editor.isActive("bulletList")} act={() => editor.chain().focus().toggleBulletList().run()}><List size={16} /></Btn><Btn title="Numbering" on={editor.isActive("orderedList")} act={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered size={16} /></Btn><Btn title="Quote" on={editor.isActive("blockquote")} act={() => editor.chain().focus().toggleBlockquote().run()}><Quote size={16} /></Btn><Btn title="Divider" act={() => editor.chain().focus().setHorizontalRule().run()}><Minus size={16} /></Btn><Btn title="Link" on={editor.isActive("link")} act={setLink}><Link2 size={16} /></Btn>
      <Btn title="Image" act={() => imgRef.current?.click()}><ImageIcon size={16} /></Btn><input ref={imgRef} hidden type="file" accept="image/*" onChange={e => { addImage(e.target.files?.[0]); e.target.value = ""; }} /><span className="sep" />
      <span className="row-gap"><input className="mini-n" type="number" min={1} max={20} value={tblRows} onChange={e => setTblRows(+e.target.value)} aria-label="Rows" />×<input className="mini-n" type="number" min={1} max={12} value={tblCols} onChange={e => setTblCols(+e.target.value)} aria-label="Columns" /></span>
      <Btn title="Insert table" act={() => editor.chain().focus().insertTable({ rows: Math.max(1, tblRows), cols: Math.max(1, tblCols), withHeaderRow: true }).run()}><Table2 size={16} /></Btn>
      <button className={"button sm " + (panel ? "primary" : "secondary")} onMouseDown={e => e.preventDefault()} onClick={() => setPanel(!panel)}><Sigma size={15} /> Formula</button>
    </div>
    {inTable && <div className="ss-bar wtool tbl"><b>Table:</b>
      <button className="button secondary sm" onClick={() => editor.chain().focus().addRowAfter().run()}>+ Row below</button><button className="button secondary sm" onClick={() => editor.chain().focus().addRowBefore().run()}>+ Row above</button><button className="button secondary sm" onClick={() => editor.chain().focus().addColumnAfter().run()}>+ Col right</button><button className="button secondary sm" onClick={() => editor.chain().focus().addColumnBefore().run()}>+ Col left</button>
      <button className="button secondary sm" onClick={() => editor.chain().focus().deleteRow().run()}>− Row</button><button className="button secondary sm" onClick={() => editor.chain().focus().deleteColumn().run()}>− Col</button><button className="button secondary sm" onClick={() => editor.chain().focus().mergeOrSplit().run()}>Merge/Split</button><button className="button secondary sm" onClick={() => editor.chain().focus().toggleHeaderRow().run()}>Header row</button>
      <label className="swatch" title="Cell shading"><span className="fillchip" style={{ background: "#eef2ef" }} /><input type="color" defaultValue="#eef2ef" onChange={e => editor.chain().focus().setCellAttribute("backgroundColor", e.target.value).run()} /></label><button className="button danger sm" onClick={() => editor.chain().focus().deleteTable().run()}>Delete table</button></div>}
    {panel && <div className="card-box formula-panel">
      <div className="fld-grid g4"><label className="fld" style={{ gridColumn: "span 2" }}><span>Formula {inTable ? "(applies to the selected table cell)" : "(calculator — result is inserted as text)"}</span><input value={f} onChange={e => setF(e.target.value)} placeholder="=SUM(ABOVE)" /></label>
        <label className="fld"><span>Decimals</span><select value={dec} onChange={e => setDec(e.target.value)}><option value="auto">Auto</option><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></label><label className="fld"><span>Prefix</span><input value={pre} onChange={e => setPre(e.target.value)} placeholder="$ , Rs " /></label></div>
      <div className="row-gap wrap"><button className="button primary sm" onClick={apply}>{inTable ? "Apply to cell" : "Insert result"}</button><button className="button secondary sm" onClick={() => { const n = recalcTables(editor); setMsg(n ? `Recalculated ${n} formula cell(s).` : "No formula cells found."); }}>Recalculate all tables</button>{inTable && <button className="button secondary sm" onClick={clearFormula}>Remove formula</button>}
        {["=SUM(ABOVE)", "=SUM(LEFT)", "=AVERAGE(ABOVE)", "=B2*C2", "=ROUND(SUM(ABOVE)*5%,2)", "=IF(D5>1000,\"High\",\"OK\")"].map(x => <button key={x} className="chip" onClick={() => setF(x)}>{x}</button>)}</div>
      <p className="hint">Use ABOVE / BELOW / LEFT / RIGHT or spreadsheet refs where A1 is the table’s top-left cell. 30+ functions: SUM, AVERAGE, MIN, MAX, ROUND, IF, COUNT, SUMIF, CONCAT… Formulas stay live — edit a number and press <b>Recalculate all tables</b>. {msg && <b style={{ color: "var(--green2)" }}>{msg}</b>}</p></div>}
    <div className="word-wrap"><div className="word-sheet" style={{ width: `${(page.landscape ? (page.size === "a4" ? 297 : 279.4) : page.size === "a4" ? 210 : 215.9) * 3.78}px`, padding: `${page.margin * 96}px` }}><EditorContent editor={editor} /></div></div>
    <div className="ss-tabs"><span className="ss-msg">{words} words · {editor.getText().length} characters{msg && !panel ? " · " + msg : ""}</span><button className="plain-btn" onClick={() => { if (confirm("Start a new blank document?")) { editor.commands.setContent("<p></p>"); setTitle("document"); } }}>New blank</button></div>
  </div>;
}
