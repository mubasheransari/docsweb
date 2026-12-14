"use client";
import { useEffect, useRef, useState } from "react";
import { PDFDocument, degrees } from "pdf-lib";
import { Upload, RotateCw, Trash2, Download, Loader2, CheckSquare, Square, Scissors } from "lucide-react";
import { openPdf, renderPage, isPdf, parseRanges, fmtSize } from "@/lib/pdf";
import { saveBlob, baseName } from "@/lib/download";

type P = { id: number; src: number; rot: number; thumb: string; sel: boolean; w: number; h: number };
export type OrgMode = "organize" | "split" | "rotate" | "delete" | "extract";
const COPY: Record<OrgMode, string> = { organize: "Drag pages to reorder, rotate or delete them, then save.", split: "Split into several PDFs by page ranges or every N pages — or select pages and save them as a new PDF.", rotate: "Rotate single pages or all of them, then save.", delete: "Click pages to select them, then delete the selection.", extract: "Click the pages you want and save them as a new PDF." };

export default function PdfOrganizer({ mode }: { mode: OrgMode }) {
  const [file, setFile] = useState<File | null>(null); const [pages, setPages] = useState<P[]>([]); const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [range, setRange] = useState(""); const [every, setEvery] = useState(1); const bytes = useRef<ArrayBuffer | null>(null); const dragFrom = useRef<number | null>(null); const [over, setOver] = useState<number | null>(null);
  const load = async (f?: File) => {
    if (!f) return; if (!isPdf(f)) { setErr("Please choose a PDF file."); return; } setErr(""); setBusy("Reading pages…"); setPages([]);
    try { const buf = await f.arrayBuffer(); bytes.current = buf; setFile(f); const pdf = await openPdf(buf); const out: P[] = [];
      for (let i = 1; i <= pdf.numPages; i++) { const c = await renderPage(pdf, i, 0.35); out.push({ id: i, src: i - 1, rot: 0, thumb: c.toDataURL("image/jpeg", 0.7), sel: false, w: c.width, h: c.height }); if (i % 6 === 0 || i === pdf.numPages) setPages([...out]); } setPages(out); await pdf.destroy();
    } catch (e) { const m = String((e as Error).message); setErr(/password/i.test(m) ? "This PDF is password-protected. Remove the password first." : "Couldn't read this PDF — it may be damaged."); setFile(null); } finally { setBusy(""); }
  };
  useEffect(() => { setPages(p => p); }, []);
  const upd = (id: number, patch: Partial<P>) => setPages(a => a.map(p => (p.id === id ? { ...p, ...patch } : p)));
  const sel = pages.filter(p => p.sel);
  const build = async (list: P[]): Promise<Blob> => { const src = await PDFDocument.load(bytes.current!, { ignoreEncryption: true }); const out = await PDFDocument.create(); const copied = await out.copyPages(src, list.map(p => p.src)); copied.forEach((pg, i) => { const r = (pg.getRotation().angle + list[i].rot) % 360; pg.setRotation(degrees(r)); out.addPage(pg); }); return new Blob([(await out.save()) as BlobPart], { type: "application/pdf" }); };
  const name = baseName(file?.name ?? "document");
  const run = async (label: string, fn: () => Promise<void>) => { setBusy(label); setErr(""); try { await fn(); } catch (e) { console.error(e); setErr("Something went wrong while building the PDF."); } finally { setBusy(""); } };
  const saveAll = () => run("Saving…", async () => saveBlob(await build(pages), `${name}-organized.pdf`));
  const saveSel = () => run("Saving…", async () => { if (!sel.length) { setErr("Select at least one page."); return; } saveBlob(await build(sel), `${name}-extract.pdf`); });
  const delSel = () => { if (!sel.length) return setErr("Select pages to delete first."); if (sel.length === pages.length) return setErr("You can't delete every page."); setErr(""); setPages(a => a.filter(p => !p.sel)); };
  const byRange = () => run("Splitting…", async () => { const idx = parseRanges(range, pages.length); if (!idx || !idx.length) { setErr(`Enter valid page ranges between 1 and ${pages.length}, e.g. 1-3, 5, 8-`); return; } saveBlob(await build(idx.map(i => pages[i])), `${name}-pages.pdf`); });
  const splitEvery = () => run("Splitting…", async () => { const JSZip = (await import("jszip")).default; const z = new JSZip(); const n = Math.max(1, every); for (let i = 0; i < pages.length; i += n) { const chunk = pages.slice(i, i + n); z.file(`${name}-${String(i / n + 1).padStart(2, "0")}_p${i + 1}-${i + chunk.length}.pdf`, await build(chunk)); } saveBlob(await z.generateAsync({ type: "blob" }), `${name}-split.zip`); });
  const splitEach = () => { setEvery(1); setTimeout(splitEvery, 0); };
  const onDrop = (to: number) => { const from = dragFrom.current; dragFrom.current = null; setOver(null); if (from === null || from === to) return; setPages(a => { const b = [...a]; const [m] = b.splice(from, 1); b.splice(to, 0, m); return b; }); };

  if (!file) return <div className="workspace"><label className="dropzone"><Upload size={28} /><b>Choose a PDF file</b><span>or drag and drop it here</span><input type="file" accept=".pdf,application/pdf" onChange={e => load(e.target.files?.[0])} onDrop={() => undefined} /></label>{busy && <p className="privacy-note"><Loader2 className="spin" size={14} /> {busy}</p>}{err && <p className="error-msg">{err}</p>}<p className="privacy-note"><span>🔒</span> Files stay in your browser during processing. Nothing is uploaded.</p></div>;
  return <div className="po">
    <div className="ss-bar"><b style={{ fontSize: 13 }}>{file.name}</b><span className="hint" style={{ margin: 0 }}>{pages.length} page(s) · {fmtSize(file.size)}</span><span className="ss-msg">{COPY[mode]}</span><button className="button secondary sm" onClick={() => { setFile(null); setPages([]); }}>Change file</button></div>
    <div className="ss-bar wtool"><button className="button secondary sm" onClick={() => setPages(a => a.map(p => ({ ...p, sel: true })))}><CheckSquare size={14} /> Select all</button><button className="button secondary sm" onClick={() => setPages(a => a.map(p => ({ ...p, sel: false })))}><Square size={14} /> None</button><button className="button secondary sm" onClick={() => setPages(a => a.map(p => ({ ...p, sel: !p.sel })))}>Invert</button><span className="sep" />
      <button className="button secondary sm" onClick={() => setPages(a => a.map(p => (p.sel || !sel.length ? { ...p, rot: (p.rot + 90) % 360 } : p)))}><RotateCw size={14} /> Rotate {sel.length ? "selected" : "all"}</button><button className="button danger sm" onClick={delSel}><Trash2 size={14} /> Delete selected ({sel.length})</button><button className="button secondary sm" onClick={() => setPages(a => [...a].reverse())}>Reverse order</button></div>
    <div className="po-grid">{pages.map((p, i) => <div key={p.id} className={"po-card" + (p.sel ? " sel" : "") + (over === i ? " over" : "")} draggable onDragStart={() => { dragFrom.current = i; }} onDragOver={e => { e.preventDefault(); setOver(i); }} onDragLeave={() => setOver(null)} onDrop={() => onDrop(i)} onClick={() => upd(p.id, { sel: !p.sel })}>
      <div className="po-img" style={{ aspectRatio: p.rot % 180 ? `${p.h}/${p.w}` : `${p.w}/${p.h}` }}><img src={p.thumb} alt={`Page ${p.src + 1}`} draggable={false} style={{ transform: `rotate(${p.rot}deg)`, ...(p.rot % 180 ? { width: `${(p.w / p.h) * 100}%`, maxWidth: "none" } : {}) }} /></div>
      <div className="po-foot"><b>{i + 1}</b><small>(p.{p.src + 1})</small><span><button className="icon-btn" aria-label="Rotate page" onClick={e => { e.stopPropagation(); upd(p.id, { rot: (p.rot + 90) % 360 }); }}><RotateCw size={13} /></button><button className="icon-btn" aria-label="Delete page" disabled={pages.length < 2} onClick={e => { e.stopPropagation(); setPages(a => a.filter(x => x.id !== p.id)); }}><Trash2 size={13} /></button></span></div></div>)}</div>
    {busy && <p className="privacy-note"><Loader2 className="spin" size={14} /> {busy}</p>}{err && <p className="error-msg">{err}</p>}
    <div className="card-box" style={{ marginTop: 14 }}>
      {mode === "split" && <><h4 className="tl-h" style={{ marginTop: 0 }}><Scissors size={14} /> Split</h4><div className="row-gap wrap"><input className="rng-in" value={range} onChange={e => setRange(e.target.value)} placeholder="Page ranges: 1-3, 5, 8-" /><button className="button secondary sm" onClick={byRange}>Save these pages as one PDF</button></div>
        <div className="row-gap wrap" style={{ marginTop: 10 }}><span className="hint" style={{ margin: 0 }}>Or split into files of</span><input className="mini-n" type="number" min={1} value={every} onChange={e => setEvery(+e.target.value)} /><span className="hint" style={{ margin: 0 }}>page(s) each</span><button className="button secondary sm" onClick={splitEvery}>Split → ZIP</button><button className="button secondary sm" onClick={splitEach}>Every page separately</button></div><hr style={{ border: 0, borderTop: "1px solid #edf0ed", margin: "14px 0" }} /></>}
      <div className="row-gap wrap"><button className="button primary" disabled={!!busy} onClick={saveAll}><Download size={16} /> Save {mode === "extract" ? "all pages" : "PDF"}</button>{(mode === "extract" || mode === "split" || mode === "organize") && <button className="button secondary" disabled={!!busy || !sel.length} onClick={saveSel}>Save selected ({sel.length}) as new PDF</button>}</div></div>
  </div>;
}
