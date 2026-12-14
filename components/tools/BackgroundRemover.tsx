"use client";
import { useEffect, useRef, useState } from "react";
import { Upload, Download, Trash2, Loader2, Check, AlertTriangle, Wand2 } from "lucide-react";
import { removeBgAI, removeBgSolid, composeResult, Backdrop } from "@/lib/bgRemove";
import { saveBlob, baseName } from "@/lib/download";

type Item = { id: string; file: File; src: string; status: "queued" | "working" | "done" | "error"; progress: number; label: string; cut?: Blob; cutUrl?: string; error?: string };
const MAX = 40;
const SWATCHES = ["#ffffff", "#000000", "#f5f5f5", "#e11d48", "#2563eb", "#16a34a", "#f59e0b", "#7c3aed"];

export default function BackgroundRemover() {
  const [items, setItems] = useState<Item[]>([]); const [engine, setEngine] = useState<"ai" | "solid">("ai"); const [quality, setQuality] = useState<"fast" | "best">("fast");
  const [tol, setTol] = useState(18); const [feather, setFeather] = useState(2); const [backdrop, setBackdrop] = useState<Backdrop>({ kind: "transparent" }); const [format, setFormat] = useState<"png" | "jpg" | "webp">("png");
  const [running, setRunning] = useState(false); const [drag, setDrag] = useState(false); const stop = useRef(false); const itemsRef = useRef<Item[]>([]); itemsRef.current = items;
  const patch = (id: string, p: Partial<Item>) => setItems(a => a.map(i => (i.id === id ? { ...i, ...p } : i)));

  const add = (fl: FileList | File[] | null) => {
    if (!fl) return; const imgs = Array.from(fl).filter(f => f.type.startsWith("image/")); if (!imgs.length) return;
    setItems(a => [...a, ...imgs.slice(0, Math.max(0, MAX - a.length)).map(f => ({ id: Math.random().toString(36).slice(2), file: f, src: URL.createObjectURL(f), status: "queued" as const, progress: 0, label: "Waiting" }))]);
  };
  useEffect(() => () => { itemsRef.current.forEach(i => { URL.revokeObjectURL(i.src); if (i.cutUrl) URL.revokeObjectURL(i.cutUrl); }); }, []);
  useEffect(() => { const p = (e: ClipboardEvent) => add(e.clipboardData?.files ?? null); window.addEventListener("paste", p); return () => window.removeEventListener("paste", p); }, []);

  const run = async (only?: string) => {
    setRunning(true); stop.current = false;
    for (const it of itemsRef.current.filter(i => (only ? i.id === only : i.status !== "done"))) {
      if (stop.current) break; patch(it.id, { status: "working", progress: 0, label: "Starting…", error: undefined });
      try {
        const cut = engine === "ai" ? await removeBgAI(it.file, quality, (p, l) => patch(it.id, { progress: p, label: l })) : await removeBgSolid(it.file, tol, feather);
        const url = URL.createObjectURL(cut); patch(it.id, { status: "done", progress: 1, label: "Done", cut, cutUrl: url });
      } catch (e) { console.error(e); patch(it.id, { status: "error", label: "Failed", error: engine === "ai" ? "The AI model couldn't load (needs a connection the first time) or this image is unsupported." : (e as Error).message }); }
    }
    setRunning(false);
  };
  const remove = (id: string) => setItems(a => { const x = a.find(i => i.id === id); if (x) { URL.revokeObjectURL(x.src); if (x.cutUrl) URL.revokeObjectURL(x.cutUrl); } return a.filter(i => i.id !== id); });
  const outName = (i: Item) => `${baseName(i.file.name)}-no-bg.${format}`;
  const one = async (i: Item) => { if (i.cut) saveBlob(await composeResult(i.cut, backdrop, format), outName(i)); };
  const all = async () => {
    const done = items.filter(i => i.cut); if (!done.length) return; if (done.length === 1) return one(done[0]);
    const JSZip = (await import("jszip")).default; const z = new JSZip(); const used = new Set<string>();
    for (const i of done) { let n = outName(i); for (let k = 2; used.has(n); k++) n = outName(i).replace(/(\.\w+)$/, `-${k}$1`); used.add(n); z.file(n, await composeResult(i.cut!, backdrop, format)); }
    saveBlob(await z.generateAsync({ type: "blob" }), "background-removed.zip");
  };
  const doneN = items.filter(i => i.status === "done").length; const pending = items.some(i => i.status !== "done");
  const bgStyle = backdrop.kind === "color" ? { background: backdrop.color } : undefined;

  return <div className="tl-split bgr">
    <div className="tl-panel">
      <div className={"dz" + (drag ? " over" : "")} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}>
        <Upload size={26} /><b>Drop images here</b><span>or paste from clipboard · up to {MAX} images</span>
        <label className="button primary sm">Choose images<input hidden multiple type="file" accept="image/*" onChange={e => { add(e.target.files); e.target.value = ""; }} /></label></div>
      <h4 className="tl-h">Method</h4>
      <div className="tpl-row"><button className={"tpl" + (engine === "ai" ? " on" : "")} onClick={() => setEngine("ai")}>AI (photos)</button><button className={"tpl" + (engine === "solid" ? " on" : "")} onClick={() => setEngine("solid")}>Solid colour</button></div>
      {engine === "ai" ? <><label className="fld"><span>Quality</span><select value={quality} onChange={e => setQuality(e.target.value as "fast" | "best")}><option value="fast">Fast (smaller model)</option><option value="best">Best (larger, slower first load)</option></select></label>
        <p className="hint">Runs on your device with WebGL/WASM. The model (~40–80 MB) downloads once, then works from cache. Your images are never uploaded.</p></>
        : <><label className="fld"><span>Tolerance {tol}</span><input type="range" min={2} max={60} value={tol} onChange={e => setTol(+e.target.value)} /></label><label className="fld"><span>Edge softness {feather}</span><input type="range" min={0} max={6} value={feather} onChange={e => setFeather(+e.target.value)} /></label>
          <p className="hint">Best for white-wall product shots, scans and logos. Removes the colour found along the image border, connected to the edges. Instant, no download. Re-run after changing sliders.</p></>}
      <h4 className="tl-h">Output</h4>
      <div className="tpl-row"><button className={"tpl" + (backdrop.kind === "transparent" ? " on" : "")} onClick={() => setBackdrop({ kind: "transparent" })}>Transparent</button><button className={"tpl" + (backdrop.kind === "color" ? " on" : "")} onClick={() => setBackdrop({ kind: "color", color: backdrop.kind === "color" ? backdrop.color : "#ffffff" })}>Solid colour</button></div>
      {backdrop.kind === "color" && <div className="row-gap wrap" style={{ marginBottom: 12 }}><input type="color" value={backdrop.color} onChange={e => setBackdrop({ kind: "color", color: e.target.value })} style={{ width: 44, height: 34 }} />{SWATCHES.map(c => <button key={c} className="swatch-btn" style={{ background: c }} onClick={() => setBackdrop({ kind: "color", color: c })} aria-label={c} />)}</div>}
      <label className="fld"><span>Format</span><select value={format} onChange={e => setFormat(e.target.value as "png" | "jpg" | "webp")}><option value="png">PNG (transparency)</option><option value="webp">WebP (smaller, transparency)</option><option value="jpg">JPG (no transparency)</option></select></label>
      <div className="row-gap wrap"><button className="button primary" disabled={!items.length || running || !pending} onClick={() => run()}>{running ? <><Loader2 size={16} className="spin" /> Working…</> : <><Wand2 size={16} /> Remove background{items.length > 1 ? "s" : ""}</>}</button>{running && <button className="button secondary" onClick={() => { stop.current = true; }}>Stop</button>}</div>
      <div className="row-gap wrap" style={{ marginTop: 10 }}><button className="button secondary" disabled={!doneN} onClick={all}><Download size={16} /> {doneN > 1 ? `Download all (${doneN}) .zip` : "Download"}</button><button className="button secondary" disabled={!items.length || running} onClick={() => { items.forEach(i => remove(i.id)); }}><Trash2 size={16} /> Clear</button></div>
    </div>
    <div className="tl-side">
      {!items.length ? <div className="card-box empty-note"><b>No images yet</b><p className="hint">Add one or many images to cut out their backgrounds in a single batch.</p></div>
        : <div className="bgr-grid">{items.map(i => <div className="bgr-card" key={i.id}>
          <div className="bgr-pair"><figure><img src={i.src} alt="" /><figcaption>Original</figcaption></figure>
            <figure className={i.cutUrl && backdrop.kind === "transparent" ? "checker" : ""} style={i.cutUrl ? bgStyle : undefined}>{i.cutUrl ? <img src={i.cutUrl} alt="" /> : <div className="ph">{i.status === "working" ? <Loader2 className="spin" /> : i.status === "error" ? <AlertTriangle /> : "—"}</div>}<figcaption>Result</figcaption></figure></div>
          <div className="bgr-meta"><span className="fn" title={i.file.name}>{i.file.name}</span>
            <span className={"st " + i.status}>{i.status === "done" ? <Check size={13} /> : null}{i.status === "working" ? `${i.label} ${Math.round(i.progress * 100)}%` : i.label}</span></div>
          {i.status === "working" && <div className="bar"><i style={{ width: `${Math.round(i.progress * 100)}%` }} /></div>}
          {i.error && <p className="hint" style={{ color: "#b3261e" }}>{i.error}</p>}
          <div className="row-gap">{i.cut && <button className="button primary sm" onClick={() => one(i)}><Download size={14} /> Save</button>}{(i.status === "done" || i.status === "error") && <button className="button secondary sm" disabled={running} onClick={() => run(i.id)}>Redo</button>}<button className="icon-btn" aria-label="Remove" onClick={() => remove(i.id)}><Trash2 size={14} /></button></div>
        </div>)}</div>}
    </div>
  </div>;
}
