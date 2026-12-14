"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Upload, RotateCcw, RotateCw, Trash2, Download, ScanLine, Maximize, FileText, X, SwitchCamera, Plus, ChevronLeft, ChevronRight, Loader2, Copy } from "lucide-react";
import { Quad, Filter, detectQuad, warpQuad, enhance, quadSize, defaultQuad } from "@/lib/scanner";
import { saveBlob, canvasToBlob } from "@/lib/download";

type Page = { id: string; src: HTMLCanvasElement; quad: Quad; filter: Filter; rot: number; bright: number; contrast: number; auto: boolean };
const FILTERS: [Filter, string][] = [["magic", "Magic colour"], ["color", "Colour"], ["gray", "Grey"], ["bw", "Black & white"], ["lighten", "Lighten"], ["original", "Original"]];
const uid = () => Math.random().toString(36).slice(2, 8);
const LANGS: [string, string][] = [["eng", "English"], ["urd", "Urdu"], ["ara", "Arabic"], ["hin", "Hindi"], ["eng+urd", "English + Urdu"], ["fra", "French"], ["deu", "German"], ["spa", "Spanish"], ["chi_sim", "Chinese (Simplified)"]];

const mk = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
function detectOn(c: HTMLCanvasElement) { const k = Math.min(1, 480 / Math.max(c.width, c.height)); const s = mk(c.width * k, c.height * k); const x = s.getContext("2d", { willReadFrequently: true })!; x.drawImage(c, 0, 0, s.width, s.height); const r = detectQuad(x.getImageData(0, 0, s.width, s.height)); return r ? { quad: r.quad.map(p => ({ x: p.x / k, y: p.y / k })) as Quad, confidence: r.confidence } : null; }
export function compute(p: Page, max: number): HTMLCanvasElement {
  const { w, h } = quadSize(p.quad, max); const sx = p.src.getContext("2d", { willReadFrequently: true })!; const full = sx.getImageData(0, 0, p.src.width, p.src.height);
  const out = enhance(warpQuad(full, p.quad, w, h), p.filter, p.bright, p.contrast); const c = mk(w, h); c.getContext("2d")!.putImageData(out, 0, 0);
  if (!p.rot) return c; const r = mk(p.rot % 180 ? h : w, p.rot % 180 ? w : h); const x = r.getContext("2d")!; x.translate(r.width / 2, r.height / 2); x.rotate((p.rot * Math.PI) / 180); x.drawImage(c, -w / 2, -h / 2); return r;
}

export default function DocScanner() {
  const [pages, setPages] = useState<Page[]>([]); const [cur, setCur] = useState(0); const [msg, setMsg] = useState(""); const [cam, setCam] = useState(false); const [busy, setBusy] = useState(false);
  const [paper, setPaper] = useState<"a4" | "letter" | "fit" | "id">("a4"); const [quality, setQuality] = useState(0.9); const [lang, setLang] = useState("eng"); const [ocrText, setOcrText] = useState(""); const [ocrPct, setOcrPct] = useState(0); const [ocrBusy, setOcrBusy] = useState(false);
  const [prev, setPrev] = useState(""); const [drag, setDrag] = useState(false); const page = pages[cur];
  const stage = useRef<HTMLDivElement>(null); const thumbs = useRef<Record<string, string>>({}); const [, tick] = useState(0);

  const addCanvas = (c: HTMLCanvasElement, name?: string) => { const d = detectOn(c); const p: Page = { id: uid(), src: c, quad: d && d.confidence > 0.8 ? d.quad : defaultQuad(c.width, c.height), filter: "magic", rot: 0, bright: 0, contrast: 0, auto: !!d }; setPages(a => { setCur(a.length); return [...a, p]; }); setMsg(d ? `${name ?? "Page"}: edges detected automatically — fine-tune the corners if needed.` : `${name ?? "Page"}: couldn't find the edges automatically — drag the corners to the paper's corners.`); };
  const addFiles = async (fl: FileList | File[] | null) => {
    if (!fl) return; setBusy(true);
    for (const f of Array.from(fl)) { if (!f.type.startsWith("image/")) continue; try { let bmp: ImageBitmap | HTMLImageElement; try { bmp = await createImageBitmap(f, { imageOrientation: "from-image" }); } catch { const u = URL.createObjectURL(f); bmp = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; }); }
      const w = "naturalWidth" in bmp ? bmp.naturalWidth : bmp.width, h = "naturalHeight" in bmp ? bmp.naturalHeight : bmp.height; const k = Math.min(1, 3000 / Math.max(w, h)); const c = mk(w * k, h * k); c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height); addCanvas(c, f.name); } catch { setMsg(`Couldn't read ${f.name}`); } }
    setBusy(false);
  };
  useEffect(() => { const p = (e: ClipboardEvent) => addFiles(e.clipboardData?.files ?? null); window.addEventListener("paste", p); return () => window.removeEventListener("paste", p); }, []);

  const patch = (p: Partial<Page>) => setPages(a => a.map((x, i) => (i === cur ? { ...x, ...p } : x)));
  // live preview of current page
  useEffect(() => { if (!page) { setPrev(""); return; } const t = setTimeout(() => { try { const c = compute(page, 1100); setPrev(c.toDataURL("image/jpeg", 0.85)); thumbs.current[page.id] = (() => { const s = mk(90, 90 * c.height / c.width); s.getContext("2d")!.drawImage(c, 0, 0, s.width, s.height); return s.toDataURL("image/jpeg", 0.6); })(); tick(n => n + 1); } catch (e) { console.error(e); } }, 120); return () => clearTimeout(t); }, [page]);
  const srcUrl = useCallback(() => { if (!page) return ""; const k = Math.min(1, 1000 / Math.max(page.src.width, page.src.height)); const c = mk(page.src.width * k, page.src.height * k); c.getContext("2d")!.drawImage(page.src, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.8); }, [page?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [srcImg, setSrcImg] = useState(""); useEffect(() => { setSrcImg(srcUrl()); }, [srcUrl]);

  const corner = (i: number) => (e: React.PointerEvent) => { e.preventDefault(); (e.target as Element).setPointerCapture(e.pointerId); const box = stage.current!.getBoundingClientRect(); const mv = (ev: PointerEvent) => { const x = Math.min(page.src.width, Math.max(0, ((ev.clientX - box.left) / box.width) * page.src.width)), y = Math.min(page.src.height, Math.max(0, ((ev.clientY - box.top) / box.height) * page.src.height)); setPages(a => a.map((p, j) => (j === cur ? { ...p, quad: p.quad.map((q, k) => (k === i ? { x, y } : q)) as Quad } : p))); }; const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); }; window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); };
  const redetect = () => { const d = detectOn(page.src); if (d) { patch({ quad: d.quad }); setMsg("Edges detected."); } else setMsg("Couldn't detect edges — drag the corners manually."); };
  const del = () => { setPages(a => a.filter((_, i) => i !== cur)); setCur(c => Math.max(0, Math.min(c, pages.length - 2))); };
  const move = (d: number) => { const j = cur + d; if (j < 0 || j >= pages.length) return; setPages(a => { const b = [...a]; [b[cur], b[j]] = [b[j], b[cur]]; return b; }); setCur(j); };

  // camera
  const video = useRef<HTMLVideoElement>(null); const stream = useRef<MediaStream | null>(null); const [facing, setFacing] = useState<"environment" | "user">("environment"); const [live, setLive] = useState<Quad | null>(null); const [vdim, setVdim] = useState({ w: 16, h: 9 }); const [camErr, setCamErr] = useState("");
  const stopCam = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  useEffect(() => {
    if (!cam) { stopCam(); return; } let on = true; setCamErr("");
    (async () => { try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 2560 }, height: { ideal: 1440 } }, audio: false }); if (!on) { s.getTracks().forEach(t => t.stop()); return; } stream.current = s; const v = video.current!; v.srcObject = s; await v.play(); setVdim({ w: v.videoWidth, h: v.videoHeight }); } catch { setCamErr("Camera unavailable. Allow camera access, or use “Take photo” / “Upload” instead."); } })();
    const iv = setInterval(() => { const v = video.current; if (!v || !v.videoWidth) return; const k = 480 / Math.max(v.videoWidth, v.videoHeight); const c = mk(v.videoWidth * k, v.videoHeight * k); const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(v, 0, 0, c.width, c.height); const r = detectQuad(x.getImageData(0, 0, c.width, c.height)); setLive(r ? (r.quad.map(p => ({ x: p.x / k, y: p.y / k })) as Quad) : null); }, 450);
    return () => { on = false; clearInterval(iv); stopCam(); };
  }, [cam, facing]);
  const snap = () => { const v = video.current; if (!v) return; const k = Math.min(1, 3000 / Math.max(v.videoWidth, v.videoHeight)); const c = mk(v.videoWidth * k, v.videoHeight * k); c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height); addCanvas(c, "Capture"); };

  // export
  const results = async (max: number) => { setBusy(true); await new Promise(r => setTimeout(r, 30)); try { return pages.map(p => compute(p, max)); } finally { setBusy(false); } };
  const exportPdf = async () => {
    if (!pages.length) return; const rs = await results(2400); const { jsPDF } = await import("jspdf"); let d: InstanceType<typeof jsPDF> | null = null; const M = 8;
    if (paper === "id") { const W = 210, H = 297; d = new jsPDF({ unit: "mm", format: "a4" }); const slots = [20, 160]; rs.slice(0, 2).forEach((c, i) => { const w = 110, h = (110 * c.height) / c.width; d!.addImage(c.toDataURL("image/jpeg", quality), "JPEG", (W - w) / 2, slots[i], w, Math.min(h, 120)); }); void H; setMsg(rs.length > 2 ? "ID layout uses the first two pages (front & back)." : ""); }
    else rs.forEach((c, i) => { const land = c.width > c.height; if (paper === "fit") { const w = (c.width / 150) * 25.4, h = (c.height / 150) * 25.4; if (!d) d = new jsPDF({ unit: "mm", format: [w, h], orientation: land ? "landscape" : "portrait" }); else d.addPage([w, h], land ? "landscape" : "portrait"); d.addImage(c.toDataURL("image/jpeg", quality), "JPEG", 0, 0, w, h); return; }
      const fmt = paper === "a4" ? [210, 297] : [215.9, 279.4]; const PW = land ? fmt[1] : fmt[0], PH = land ? fmt[0] : fmt[1]; if (!d) d = new jsPDF({ unit: "mm", format: paper, orientation: land ? "landscape" : "portrait" }); else d.addPage(paper, land ? "landscape" : "portrait"); const k = Math.min((PW - 2 * M) / c.width, (PH - 2 * M) / c.height); const w = c.width * k, h = c.height * k; d.addImage(c.toDataURL("image/jpeg", quality), "JPEG", (PW - w) / 2, (PH - h) / 2, w, h); });
    d?.save(`scan-${new Date().toISOString().slice(0, 10)}.pdf`);
  };
  const exportImages = async (type: "jpg" | "png") => { const rs = await results(3000); const mime = type === "png" ? "image/png" : "image/jpeg"; if (rs.length === 1) return saveBlob(await canvasToBlob(rs[0], mime, quality), `scan.${type}`); const JSZip = (await import("jszip")).default; const z = new JSZip(); for (let i = 0; i < rs.length; i++) z.file(`scan-${String(i + 1).padStart(2, "0")}.${type}`, await canvasToBlob(rs[i], mime, quality)); saveBlob(await z.generateAsync({ type: "blob" }), "scans.zip"); };
  const runOcr = async () => { if (!pages.length) return; setOcrBusy(true); setOcrPct(0); setOcrText(""); try { const { createWorker } = await import("tesseract.js"); const worker = await createWorker(lang, 1, { logger: (m: { status: string; progress: number }) => { if (m.status === "recognizing text") setOcrPct(m.progress); } }); let all = ""; for (let i = 0; i < pages.length; i++) { const c = compute({ ...pages[i], filter: pages[i].filter === "bw" ? "gray" : pages[i].filter }, 2000); const { data } = await worker.recognize(c); all += (pages.length > 1 ? `--- Page ${i + 1} ---\n` : "") + data.text.trim() + "\n\n"; } await worker.terminate(); setOcrText(all.trim()); } catch (e) { console.error(e); setOcrText(""); setMsg("OCR failed — it needs a connection the first time to download language data."); } finally { setOcrBusy(false); } };

  const qp = page ? page.quad.map(q => `${(q.x / page.src.width) * 100},${(q.y / page.src.height) * 100}`).join(" ") : "";
  if (!pages.length) return <div className="scan-empty">
    <div className={"dz big" + (drag ? " over" : "")} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}>
      <ScanLine size={40} /><b>Scan a document</b><span>Auto edge detection · perspective fix · shadow removal · multi-page PDF · OCR</span>
      <div className="row-gap wrap" style={{ justifyContent: "center" }}><button className="button primary" onClick={() => setCam(true)}><Camera size={17} /> Open camera</button><label className="button secondary"><Camera size={16} /> Take photo<input hidden type="file" accept="image/*" capture="environment" onChange={e => { addFiles(e.target.files); e.target.value = ""; }} /></label><label className="button secondary"><Upload size={16} /> Upload images<input hidden multiple type="file" accept="image/*" onChange={e => { addFiles(e.target.files); e.target.value = ""; }} /></label></div>
      <span>or drop / paste images here</span>{busy && <Loader2 className="spin" />}{msg && <p className="hint">{msg}</p>}</div>
    {cam && <CamModal />}</div>;

  function CamModal() {
    return <div className="cam"><button className="present-x" onClick={() => setCam(false)} aria-label="Close camera"><X size={20} /></button>
      <div className="cam-view"><video ref={video} playsInline muted />{live && <svg viewBox={`0 0 ${vdim.w} ${vdim.h}`} preserveAspectRatio="xMidYMid slice"><polygon points={live.map(p => `${(p.x / vdim.w) * vdim.w},${(p.y / vdim.h) * vdim.h}`).join(" ")} fill="rgba(22,123,85,.18)" stroke="#34d399" strokeWidth={Math.max(vdim.w, vdim.h) / 220} /></svg>}{camErr && <p className="cam-err">{camErr}</p>}</div>
      <div className="cam-bar"><span>{live ? "Document found" : "Point at a document on a contrasting surface"} · {pages.length} page(s)</span><button className="shutter" onClick={snap} aria-label="Capture" /><button className="icon-btn light" onClick={() => setFacing(f => (f === "environment" ? "user" : "environment"))} aria-label="Switch camera"><SwitchCamera size={20} /></button><button className="button primary sm" onClick={() => setCam(false)}>Done</button></div></div>;
  }

  return <div className="scan">
    <div className="ss-bar"><button className="button primary sm" onClick={() => setCam(true)}><Camera size={15} /> Camera</button><label className="button secondary sm"><Upload size={15} /> Add images<input hidden multiple type="file" accept="image/*" onChange={e => { addFiles(e.target.files); e.target.value = ""; }} /></label>
      <span className="ss-msg">{busy ? "Working…" : msg}</span><button className="button secondary sm" onClick={() => { if (confirm("Remove all pages?")) { setPages([]); setOcrText(""); } }}><Trash2 size={14} /> Clear all</button></div>
    <div className="scan-strip">{pages.map((p, i) => <div key={p.id} className={"sthumb" + (i === cur ? " on" : "")} onClick={() => setCur(i)}>{thumbs.current[p.id] ? <img src={thumbs.current[p.id]} alt="" /> : <span />}<em>{i + 1}</em></div>)}<label className="sthumb add"><Plus size={20} /><input hidden multiple type="file" accept="image/*" onChange={e => { addFiles(e.target.files); e.target.value = ""; }} /></label></div>
    <div className="scan-main">
      <div className="scan-pane"><h4 className="tl-h" style={{ marginTop: 0 }}>1 · Crop edges <span className="hint">drag the corners</span></h4>
        <div className="scan-src" ref={stage} style={{ aspectRatio: `${page.src.width}/${page.src.height}` }}>{srcImg && <img src={srcImg} alt="Original" draggable={false} />}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points={qp} fill="rgba(22,123,85,.15)" stroke="#16a34a" strokeWidth="0.5" vectorEffect="non-scaling-stroke" /></svg>
          {page.quad.map((q, i) => <i key={i} className="qh" style={{ left: `${(q.x / page.src.width) * 100}%`, top: `${(q.y / page.src.height) * 100}%` }} onPointerDown={corner(i)} />)}</div>
        <div className="row-gap wrap" style={{ marginTop: 8 }}><button className="button secondary sm" onClick={redetect}><ScanLine size={14} /> Auto-detect</button><button className="button secondary sm" onClick={() => patch({ quad: defaultQuad(page.src.width, page.src.height, 0) })}><Maximize size={14} /> Full image</button></div></div>
      <div className="scan-pane"><h4 className="tl-h" style={{ marginTop: 0 }}>2 · Result</h4>
        <div className="scan-res">{prev ? <img src={prev} alt="Scan result" /> : <Loader2 className="spin" />}</div>
        <div className="filt f6">{FILTERS.map(([f, n]) => <button key={f} className={page.filter === f ? "on" : ""} onClick={() => patch({ filter: f })}>{n}</button>)}</div>
        <div className="fld-grid"><label className="fld rng"><span><i>Brightness</i><b>{page.bright}</b></span><input type="range" min={-60} max={60} value={page.bright} onChange={e => patch({ bright: +e.target.value })} onDoubleClick={() => patch({ bright: 0 })} /></label><label className="fld rng"><span><i>Contrast</i><b>{page.contrast}</b></span><input type="range" min={-60} max={60} value={page.contrast} onChange={e => patch({ contrast: +e.target.value })} onDoubleClick={() => patch({ contrast: 0 })} /></label></div>
        <div className="row-gap wrap"><button className="icon-btn" title="Rotate left" onClick={() => patch({ rot: (page.rot + 270) % 360 })}><RotateCcw size={16} /></button><button className="icon-btn" title="Rotate right" onClick={() => patch({ rot: (page.rot + 90) % 360 })}><RotateCw size={16} /></button><button className="icon-btn" title="Move earlier" disabled={cur === 0} onClick={() => move(-1)}><ChevronLeft size={16} /></button><button className="icon-btn" title="Move later" disabled={cur === pages.length - 1} onClick={() => move(1)}><ChevronRight size={16} /></button><button className="button danger sm" onClick={del}><Trash2 size={14} /> Delete page</button></div></div>
    </div>
    <div className="card-box" style={{ marginTop: 14 }}><h4 className="tl-h" style={{ marginTop: 0 }}>3 · Save</h4>
      <div className="fld-grid g3"><label className="fld"><span>PDF page</span><select value={paper} onChange={e => setPaper(e.target.value as typeof paper)}><option value="a4">A4</option><option value="letter">US Letter</option><option value="fit">Fit to scan</option><option value="id">ID card (front + back on one A4)</option></select></label><label className="fld rng"><span><i>JPEG quality</i><b>{Math.round(quality * 100)}%</b></span><input type="range" min={0.5} max={1} step={0.05} value={quality} onChange={e => setQuality(+e.target.value)} /></label></div>
      <div className="row-gap wrap"><button className="button primary" disabled={busy} onClick={exportPdf}><FileText size={16} /> PDF ({pages.length} page{pages.length > 1 ? "s" : ""})</button><button className="button secondary" disabled={busy} onClick={() => exportImages("jpg")}><Download size={16} /> JPG</button><button className="button secondary" disabled={busy} onClick={() => exportImages("png")}>PNG</button></div>
      <h4 className="tl-h">Extract text (OCR)</h4><div className="row-gap wrap"><select className="ss-sel" value={lang} onChange={e => setLang(e.target.value)}>{LANGS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select><button className="button secondary sm" disabled={ocrBusy} onClick={runOcr}>{ocrBusy ? <><Loader2 size={14} className="spin" /> Reading… {Math.round(ocrPct * 100)}%</> : "Recognise text"}</button></div>
      {ocrText && <><textarea className="ocr" rows={9} value={ocrText} onChange={e => setOcrText(e.target.value)} /><div className="row-gap"><button className="button secondary sm" onClick={() => navigator.clipboard?.writeText(ocrText)}><Copy size={14} /> Copy</button><button className="button secondary sm" onClick={() => saveBlob(new Blob([ocrText], { type: "text/plain" }), "scan-text.txt")}>Download .txt</button></div></>}
      <p className="hint">Everything is processed on your device. OCR downloads its language data from a CDN the first time (about 10–25 MB per language).</p></div>
    {cam && <CamModal />}
  </div>;
}
