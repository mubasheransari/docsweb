"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Type, Square, Circle, Triangle, ArrowRight, Minus, ImageIcon, Undo2, Redo2, Copy, Trash2, Play, Download, Upload, Plus, ChevronUp, ChevronDown, BringToFront, SendToBack, Printer, Save, X } from "lucide-react";
import { Deck, El, Slide, Theme, THEMES, LAYOUTS, LayoutId, FONT_CHOICES, SW, SH, col, fontOf, slideBg, makeSlide, newDeck, uid, exportPptx, importPptx } from "@/lib/slides";
import { saveBlob, readAsDataURL } from "@/lib/download";

const KEY = "docufree.slides.v1";
const ROLES: [string, string][] = [["@text", "Text"], ["@muted", "Muted"], ["@accent", "Accent"], ["@accent2", "Accent 2"], ["@bg2", "Panel"], ["#ffffff", "White"], ["#000000", "Black"]];

function SlideView({ slide, theme, scale, sel, editing, onDown, onHandle, onEdit, onEditEnd }: { slide: Slide; theme: Theme; scale: number; sel?: string | null; editing?: string | null; onDown?: (e: React.PointerEvent, el: El) => void; onHandle?: (e: React.PointerEvent, el: El, h: string) => void; onEdit?: (id: string) => void; onEditEnd?: (id: string, text: string) => void }) {
  const bg = slide.grad ? `linear-gradient(135deg, ${slideBg(slide, theme)}, ${col(slide.bg2 ?? "@bg2", theme)})` : slideBg(slide, theme);
  return <div style={{ width: SW * scale, height: SH * scale, position: "relative", overflow: onDown ? "visible" : "hidden", flexShrink: 0 }}>
    <div style={{ width: SW, height: SH, transform: `scale(${scale})`, transformOrigin: "0 0", position: "absolute", left: 0, top: 0, background: bg, overflow: "hidden", boxShadow: onDown ? "0 0 0 1px #0002" : undefined }} onPointerDown={e => { if (e.target === e.currentTarget && onDown) onDown(e, null as never); }}>
      {slide.els.map(e => <ElView key={e.id} e={e} t={theme} on={onDown} isSel={sel === e.id} isEdit={editing === e.id} onEdit={onEdit} onEditEnd={onEditEnd} />)}
    </div>
    {onDown && <div style={{ position: "absolute", left: 0, top: 0, width: SW, height: SH, transform: `scale(${scale})`, transformOrigin: "0 0", pointerEvents: "none" }}>
      {slide.els.filter(e => e.id === sel && editing !== e.id).map(e => <div key={e.id} style={{ position: "absolute", left: e.x, top: e.y, width: e.w, height: Math.max(e.h, 6), transform: `rotate(${e.rot}deg)`, outline: `${2 / scale}px solid #2563eb`, pointerEvents: "none" }}>
        {(["nw", "ne", "sw", "se", "n", "s", "w", "e"] as const).map(h => { const s = 10 / scale; const p: React.CSSProperties = { left: h.includes("w") ? -s / 2 : h.includes("e") ? e.w - s / 2 : e.w / 2 - s / 2, top: h.includes("n") ? -s / 2 : h.includes("s") ? Math.max(e.h, 6) - s / 2 : Math.max(e.h, 6) / 2 - s / 2 }; return <i key={h} onPointerDown={ev => onHandle?.(ev, e, h)} style={{ position: "absolute", width: s, height: s, background: "#fff", border: `${1.5 / scale}px solid #2563eb`, borderRadius: 2, pointerEvents: "auto", cursor: h.length === 2 ? (h === "nw" || h === "se" ? "nwse-resize" : "nesw-resize") : h === "n" || h === "s" ? "ns-resize" : "ew-resize", ...p }} />; })}</div>)}
    </div>}
  </div>;
}

function ElView({ e, t, on, isSel, isEdit, onEdit, onEditEnd }: { e: El; t: Theme; on?: (ev: React.PointerEvent, el: El) => void; isSel: boolean; isEdit: boolean; onEdit?: (id: string) => void; onEditEnd?: (id: string, text: string) => void }) {
  const box: React.CSSProperties = { position: "absolute", left: e.x, top: e.y, width: e.w, height: e.h, transform: e.rot ? `rotate(${e.rot}deg)` : undefined, opacity: e.opacity ?? 1, cursor: on ? "move" : undefined, userSelect: "none" };
  const down = on ? { onPointerDown: (ev: React.PointerEvent) => { ev.stopPropagation(); on(ev, e); } } : {};
  if (e.type === "image") return <img src={e.src} alt="" draggable={false} {...down} style={{ ...box, objectFit: "contain" }} />;
  if (e.type === "shape") {
    const f = col(e.fill, t, "#ccc"); const s: React.CSSProperties = { ...box, background: f };
    if (e.shape === "round") s.borderRadius = 24; if (e.shape === "ellipse") s.borderRadius = "50%";
    if (e.shape === "triangle") s.clipPath = "polygon(50% 0,100% 100%,0 100%)"; if (e.shape === "arrow") s.clipPath = "polygon(0 25%,60% 25%,60% 0,100% 50%,60% 100%,60% 75%,0 75%)";
    if (e.shape === "line") { s.height = e.sw ?? 4; s.top = e.y + e.h / 2; s.borderRadius = 99; }
    if (e.stroke && e.shape !== "line" && e.shape !== "triangle" && e.shape !== "arrow") { s.background = e.fill ? f : "transparent"; s.border = `${e.sw ?? 2}px solid ${col(e.stroke, t)}`; s.boxSizing = "border-box"; }
    return <div {...down} style={s} />;
  }
  const lines = (e.text ?? "").split("\n");
  const ts: React.CSSProperties = { ...box, fontFamily: fontOf(e.font, t), fontSize: e.size ?? 20, fontWeight: e.bold ? 700 : 400, fontStyle: e.italic ? "italic" : "normal", textDecoration: e.underline ? "underline" : "none", color: col(e.color, t), textAlign: e.align ?? "left", lineHeight: e.lh ?? 1.15, display: "flex", flexDirection: "column", justifyContent: e.valign === "middle" ? "center" : e.valign === "bottom" ? "flex-end" : "flex-start", overflow: "hidden", whiteSpace: "pre-wrap", wordBreak: "break-word", background: e.fill ? col(e.fill, t) : undefined };
  if (isEdit) return <div ref={r => { if (r && document.activeElement !== r) { r.focus(); const rg = document.createRange(); rg.selectNodeContents(r); const s = getSelection(); s?.removeAllRanges(); s?.addRange(rg); } }} contentEditable suppressContentEditableWarning style={{ ...ts, userSelect: "text", cursor: "text", outline: "none", display: "block", overflow: "auto" }} onPointerDown={ev => ev.stopPropagation()} onBlur={ev => onEditEnd?.(e.id, ev.currentTarget.innerText)} onKeyDown={ev => { if (ev.key === "Escape") (ev.currentTarget as HTMLElement).blur(); }}>{e.text}</div>;
  return <div {...down} onDoubleClick={() => onEdit?.(e.id)} style={{ ...ts, outline: isSel ? undefined : undefined }}>{e.bullet ? lines.map((l, i) => <div key={i} style={{ display: "flex", gap: (e.size ?? 20) * 0.5 }}><span>•</span><span style={{ flex: 1 }}>{l}</span></div>) : e.text}</div>;
}

export default function SlideEditor() {
  const [deck, setDeckState] = useState<Deck>(newDeck); const [cur, setCur] = useState(0); const [selId, setSelId] = useState<string | null>(null); const [editing, setEditing] = useState<string | null>(null);
  const [tab, setTab] = useState<"design" | "element" | "slide">("design"); const [present, setPresent] = useState(false); const [msg, setMsg] = useState("");
  const past = useRef<Deck[]>([]), future = useRef<Deck[]>([]); const stageRef = useRef<HTMLDivElement>(null); const [scale, setScale] = useState(0.8); const printRef = useRef<HTMLDivElement>(null);
  const [pw, setPw] = useState(1000); const [busy, setBusy] = useState(false);
  const slide = deck.slides[Math.min(cur, deck.slides.length - 1)]; const sel = slide.els.find(e => e.id === selId) ?? null; const T = deck.theme;

  useEffect(() => { try { const s = localStorage.getItem(KEY); if (s) setDeckState(JSON.parse(s)); } catch { /* ignore */ } }, []);
  useEffect(() => { const t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(deck)); } catch { /* quota */ } }, 600); return () => clearTimeout(t); }, [deck]);
  useEffect(() => { const el = stageRef.current; if (!el) return; const ro = new ResizeObserver(() => { const w = el.clientWidth - 32; setScale(Math.max(0.3, Math.min(1.25, w / SW))); }); ro.observe(el); return () => ro.disconnect(); }, []);
  useEffect(() => { const f = () => setPw(window.innerWidth); f(); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);

  const set = useCallback((fn: (d: Deck) => Deck, record = true) => { setDeckState(d => { const n = fn(d); if (record) { past.current.push(d); if (past.current.length > 80) past.current.shift(); future.current = []; } return n; }); }, []);
  const undo = () => { const p = past.current.pop(); if (p) { future.current.push(deck); setDeckState(p); } };
  const redo = () => { const f = future.current.pop(); if (f) { past.current.push(deck); setDeckState(f); } };
  const mapSlide = (fn: (s: Slide) => Slide, record = true) => set(d => ({ ...d, slides: d.slides.map((s, i) => (i === cur ? fn(s) : s)) }), record);
  const patchEl = (id: string, p: Partial<El>, record = true) => mapSlide(s => ({ ...s, els: s.els.map(e => (e.id === id ? { ...e, ...p } : e)) }), record);
  const addEl = (e: El) => { mapSlide(s => ({ ...s, els: [...s.els, e] })); setSelId(e.id); setTab("element"); };
  const del = () => { if (selId) { mapSlide(s => ({ ...s, els: s.els.filter(e => e.id !== selId) })); setSelId(null); } };
  const dup = () => { if (sel) addEl({ ...sel, id: uid(), x: sel.x + 20, y: sel.y + 20 }); };
  const order = (front: boolean) => { if (!sel) return; mapSlide(s => ({ ...s, els: front ? [...s.els.filter(e => e.id !== sel.id), sel] : [sel, ...s.els.filter(e => e.id !== sel.id)] })); };

  const drag = useRef<{ mode: "move" | string; sx: number; sy: number; o: El; moved: boolean; before: Deck } | null>(null);
  const onDown = (ev: React.PointerEvent, el: El | null) => { setEditing(null); if (!el) { setSelId(null); return; } setSelId(el.id); drag.current = { mode: "move", sx: ev.clientX, sy: ev.clientY, o: el, moved: false, before: deck }; };
  const onHandle = (ev: React.PointerEvent, el: El, h: string) => { ev.stopPropagation(); drag.current = { mode: h, sx: ev.clientX, sy: ev.clientY, o: el, moved: false, before: deck }; };
  useEffect(() => {
    const mv = (ev: PointerEvent) => { const d = drag.current; if (!d) return; const dx = (ev.clientX - d.sx) / scale, dy = (ev.clientY - d.sy) / scale; if (!d.moved && Math.abs(dx) + Math.abs(dy) < 2) return; d.moved = true; const o = d.o; let p: Partial<El>;
      if (d.mode === "move") p = { x: Math.round(o.x + dx), y: Math.round(o.y + dy) }; else { let { x, y, w, h } = o; if (d.mode.includes("e")) w = Math.max(10, o.w + dx); if (d.mode.includes("s")) h = Math.max(6, o.h + dy); if (d.mode.includes("w")) { w = Math.max(10, o.w - dx); x = o.x + (o.w - w); } if (d.mode.includes("n")) { h = Math.max(6, o.h - dy); y = o.y + (o.h - h); } p = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }; }
      setDeckState(dk => ({ ...dk, slides: dk.slides.map((s, i) => (i === cur ? { ...s, els: s.els.map(e => (e.id === o.id ? { ...e, ...p } : e)) } : s)) })); };
    const up = () => { const d = drag.current; drag.current = null; if (d?.moved) { past.current.push(d.before); future.current = []; } };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); return () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
  }, [scale, cur]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tg = e.target as HTMLElement; if (tg.closest("input,textarea,select,[contenteditable=true]") || present) return; const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); } else if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); dup(); }
      else if (selId && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); del(); }
      else if (sel && e.key.startsWith("Arrow")) { e.preventDefault(); const st = e.shiftKey ? 10 : 1; patchEl(sel.id, { x: sel.x + (e.key === "ArrowRight" ? st : e.key === "ArrowLeft" ? -st : 0), y: sel.y + (e.key === "ArrowDown" ? st : e.key === "ArrowUp" ? -st : 0) }); }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const addText = () => addEl({ id: uid(), type: "text", x: 120, y: 200, w: 480, h: 80, rot: 0, text: "New text", size: 28, color: "@text", font: "body", align: "left", valign: "top" });
  const addShape = (shape: NonNullable<El["shape"]>) => addEl({ id: uid(), type: "shape", shape, x: 200, y: 160, w: shape === "line" ? 300 : 220, h: shape === "line" ? 10 : 160, rot: 0, fill: "@accent", sw: shape === "line" ? 5 : 2 });
  const addImage = async (f?: File) => { if (!f?.type.startsWith("image/")) return; const src = await readAsDataURL(f); const im = new Image(); im.onload = () => { const r = Math.min(520 / im.naturalWidth, 380 / im.naturalHeight, 1); addEl({ id: uid(), type: "image", x: 100, y: 80, w: Math.round(im.naturalWidth * r), h: Math.round(im.naturalHeight * r), rot: 0, src }); }; im.src = src; };
  const addSlide = (l: LayoutId) => { set(d => ({ ...d, slides: [...d.slides.slice(0, cur + 1), makeSlide(l), ...d.slides.slice(cur + 1)] })); setCur(cur + 1); setSelId(null); };
  const dupSlide = () => { set(d => ({ ...d, slides: [...d.slides.slice(0, cur + 1), { ...slide, id: uid(), els: slide.els.map(e => ({ ...e, id: uid() })) }, ...d.slides.slice(cur + 1)] })); setCur(cur + 1); };
  const delSlide = () => { if (deck.slides.length < 2) return; set(d => ({ ...d, slides: d.slides.filter((_, i) => i !== cur) })); setCur(Math.max(0, cur - 1)); setSelId(null); };
  const moveSlide = (dir: number) => { const j = cur + dir; if (j < 0 || j >= deck.slides.length) return; set(d => { const a = [...d.slides]; [a[cur], a[j]] = [a[j], a[cur]]; return { ...d, slides: a }; }); setCur(j); };
  const setTheme = (th: Theme) => set(d => ({ ...d, theme: th }));
  const custom = (k: keyof Theme, v: string) => set(d => ({ ...d, theme: { ...d.theme, name: "Custom", [k]: v } }));

  const doPptx = async () => { setBusy(true); try { saveBlob(await exportPptx(deck), `${deck.title || "presentation"}.pptx`); } catch (e) { console.error(e); setMsg("Export failed: " + (e as Error).message); } finally { setBusy(false); } };
  const doPdf = () => { const w = window.open("", "_blank"); if (!w || !printRef.current) { setMsg("Allow pop-ups to export PDF."); return; } w.document.write(`<!doctype html><title>${deck.title}</title><style>@page{size:${SW}px ${SH}px;margin:0}*{box-sizing:border-box}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.pg{width:${SW}px;height:${SH}px;overflow:hidden;page-break-after:always;break-after:page;position:relative}</style><body>${printRef.current.innerHTML}</body>`); w.document.close(); w.focus(); setTimeout(() => w.print(), 400); };
  const doJson = () => saveBlob(new Blob([JSON.stringify(deck)], { type: "application/json" }), `${deck.title || "presentation"}.docufree-slides.json`);
  const openFile = async (f?: File) => { if (!f) return; try { if (/\.pptx$/i.test(f.name)) { const d = await importPptx(await f.arrayBuffer(), deck.theme); d.title = f.name.replace(/\.pptx$/i, ""); set(() => d); setMsg("Imported text boxes, pictures and backgrounds. Complex PowerPoint effects, charts and SmartArt aren't preserved."); } else { const d = JSON.parse(await f.text()) as Deck; if (!d.slides) throw new Error("bad"); set(() => d); } setCur(0); setSelId(null); } catch (e) { console.error(e); setMsg("Couldn't open that file. Use .pptx or a DocuFree .json project."); } };

  // present
  const [pIdx, setPIdx] = useState(0);
  useEffect(() => { if (!present) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") setPresent(false); else if (["ArrowRight", " ", "PageDown", "Enter"].includes(e.key)) setPIdx(i => Math.min(deck.slides.length - 1, i + 1)); else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) setPIdx(i => Math.max(0, i - 1)); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [present, deck.slides.length]);

  const sw = useMemo(() => 0.16, []);
  const bgFor = (s: Slide) => (s.grad ? `linear-gradient(135deg, ${slideBg(s, T)}, ${col(s.bg2 ?? "@bg2", T)})` : slideBg(s, T));
  void bgFor;
  const ColorField = ({ label, value, on, roles = true }: { label: string; value: string | undefined; on: (v: string) => void; roles?: boolean }) => <div className="fld"><span>{label}</span><div className="row-gap wrap"><input type="color" value={col(value, T, "#000000")} onChange={e => on(e.target.value)} style={{ width: 44, height: 34 }} />{roles && ROLES.map(([v, n]) => <button key={v} className={"swatch-btn" + (value === v ? " on" : "")} title={n} style={{ background: col(v, T) }} onClick={() => on(v)} />)}</div></div>;
  const E = (p: Partial<El>) => sel && patchEl(sel.id, p);

  return <div className="se">
    <div className="ss-bar">
      <input className="doc-title" value={deck.title} onChange={e => set(d => ({ ...d, title: e.target.value }), false)} aria-label="Presentation title" />
      <label className="button secondary sm"><Upload size={15} /> Open<input hidden type="file" accept=".pptx,.json" onChange={e => { openFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
      <button className="button primary sm" disabled={busy} onClick={doPptx}><Download size={15} /> PowerPoint</button><button className="button secondary sm" onClick={doPdf}><Printer size={15} /> PDF</button><button className="button secondary sm" onClick={doJson}><Save size={15} /> Project</button>
      <button className="button dark sm" onClick={() => { setPIdx(cur); setPresent(true); }}><Play size={15} /> Present</button>
    </div>
    <div className="ss-bar wtool">
      <button className="icon-btn" title="Undo" onClick={undo}><Undo2 size={16} /></button><button className="icon-btn" title="Redo" onClick={redo}><Redo2 size={16} /></button><span className="sep" />
      <button className="button secondary sm" onClick={addText}><Type size={15} /> Text</button>
      {([["rect", Square], ["round", Square], ["ellipse", Circle], ["triangle", Triangle], ["arrow", ArrowRight], ["line", Minus]] as [NonNullable<El["shape"]>, typeof Square][]).map(([s, I]) => <button key={s} className="icon-btn" title={`Add ${s}`} onClick={() => addShape(s)}><I size={16} style={s === "round" ? { borderRadius: 6 } : undefined} /></button>)}
      <label className="button secondary sm"><ImageIcon size={15} /> Image<input hidden type="file" accept="image/*" onChange={e => { addImage(e.target.files?.[0]); e.target.value = ""; }} /></label><span className="sep" />
      <button className="icon-btn" title="Duplicate (Ctrl+D)" disabled={!sel} onClick={dup}><Copy size={16} /></button><button className="icon-btn" title="Bring to front" disabled={!sel} onClick={() => order(true)}><BringToFront size={16} /></button><button className="icon-btn" title="Send to back" disabled={!sel} onClick={() => order(false)}><SendToBack size={16} /></button><button className="icon-btn" title="Delete" disabled={!sel} onClick={del}><Trash2 size={16} /></button>
      <span className="ss-msg">{msg}</span>
    </div>
    <div className="se-main">
      <div className="se-rail">
        {deck.slides.map((s, i) => <div key={s.id} className={"se-thumb" + (i === cur ? " on" : "")} onClick={() => { setCur(i); setSelId(null); setEditing(null); }}><small>{i + 1}</small><SlideView slide={s} theme={T} scale={sw} /></div>)}
        <div className="se-add"><select className="ss-sel" value="" onChange={e => e.target.value && addSlide(e.target.value as LayoutId)}><option value="">+ New slide…</option>{LAYOUTS.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
        <div className="row-gap"><button className="icon-btn" title="Move up" onClick={() => moveSlide(-1)}><ChevronUp size={15} /></button><button className="icon-btn" title="Move down" onClick={() => moveSlide(1)}><ChevronDown size={15} /></button><button className="icon-btn" title="Duplicate slide" onClick={dupSlide}><Copy size={15} /></button><button className="icon-btn" title="Delete slide" onClick={delSlide}><Trash2 size={15} /></button></div>
      </div>
      <div className="se-stage" ref={stageRef}><div className="se-canvas"><SlideView slide={slide} theme={T} scale={scale} sel={selId} editing={editing} onDown={onDown} onHandle={onHandle} onEdit={id => { setEditing(id); setSelId(id); }} onEditEnd={(id, text) => { patchEl(id, { text }); setEditing(null); }} /></div>
        <p className="hint" style={{ textAlign: "center" }}>Click to select · drag to move · drag handles to resize · double-click text to edit · arrow keys nudge · Delete removes</p></div>
      <div className="se-props">
        <div className="tl-tabs">{(["design", "element", "slide"] as const).map(t => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div>
        {tab === "design" && <>
          <h4 className="tl-h" style={{ marginTop: 0 }}>Theme</h4><div className="theme-grid">{THEMES.map(th => <button key={th.name} className={"theme-chip" + (T.name === th.name ? " on" : "")} onClick={() => setTheme(th)} title={th.name}><span style={{ background: th.bg, borderColor: th.accent }}><i style={{ background: th.accent }} /><i style={{ background: th.accent2 }} /></span>{th.name}</button>)}</div>
          <h4 className="tl-h">Customise colours & fonts</h4>
          {([["bg", "Background"], ["bg2", "Panels"], ["text", "Text"], ["muted", "Muted text"], ["accent", "Accent"], ["accent2", "Accent 2"]] as [keyof Theme, string][]).map(([k, n]) => <label className="fld inline" key={k} style={{ justifyContent: "space-between", marginBottom: 8 }}><span>{n}</span><input type="color" value={T[k]} onChange={e => custom(k, e.target.value)} style={{ width: 44, height: 30 }} /></label>)}
          <div className="fld-grid"><label className="fld"><span>Heading font</span><select value={T.head} onChange={e => custom("head", e.target.value)}>{FONT_CHOICES.map(f => <option key={f}>{f}</option>)}</select></label><label className="fld"><span>Body font</span><select value={T.body} onChange={e => custom("body", e.target.value)}>{FONT_CHOICES.map(f => <option key={f}>{f}</option>)}</select></label></div>
          <p className="hint">Elements using theme colours update instantly when you change the theme — your own custom colours stay as set.</p>
        </>}
        {tab === "element" && (!sel ? <p className="hint">Select an element on the slide to edit it.</p> : <>
          {sel.type === "text" && <>
            <label className="fld"><span>Text</span><textarea rows={4} value={sel.text} onChange={e => E({ text: e.target.value })} /></label>
            <div className="fld-grid"><label className="fld"><span>Size</span><input type="number" min={6} max={200} value={sel.size} onChange={e => E({ size: +e.target.value })} /></label><label className="fld"><span>Font</span><select value={sel.font ?? "body"} onChange={e => E({ font: e.target.value })}><option value="head">Heading font</option><option value="body">Body font</option>{FONT_CHOICES.map(f => <option key={f}>{f}</option>)}</select></label></div>
            <div className="chips"><button className={"chip" + (sel.bold ? " on" : "")} onClick={() => E({ bold: !sel.bold })}><b>B</b></button><button className="chip" onClick={() => E({ italic: !sel.italic })}><i>I</i></button><button className="chip" onClick={() => E({ underline: !sel.underline })}><u>U</u></button><label className="chip"><input type="checkbox" checked={!!sel.bullet} onChange={e => E({ bullet: e.target.checked })} /> Bullets</label></div>
            <div className="fld-grid"><label className="fld"><span>Align</span><select value={sel.align} onChange={e => E({ align: e.target.value as El["align"] })}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label><label className="fld"><span>Vertical</span><select value={sel.valign} onChange={e => E({ valign: e.target.value as El["valign"] })}><option value="top">Top</option><option value="middle">Middle</option><option value="bottom">Bottom</option></select></label></div>
            <ColorField label="Text colour" value={sel.color} on={v => E({ color: v })} /><label className="fld"><span>Line spacing {sel.lh ?? 1.15}</span><input type="range" min={0.9} max={2.2} step={0.05} value={sel.lh ?? 1.15} onChange={e => E({ lh: +e.target.value })} /></label>
            <ColorField label="Box fill (optional)" value={sel.fill} on={v => E({ fill: v })} /><button className="button secondary sm" onClick={() => E({ fill: undefined })}>No fill</button>
          </>}
          {sel.type === "shape" && <><ColorField label="Fill" value={sel.fill} on={v => E({ fill: v })} />{sel.shape !== "line" && sel.shape !== "triangle" && sel.shape !== "arrow" && <><ColorField label="Outline" value={sel.stroke} on={v => E({ stroke: v })} /><button className="button secondary sm" onClick={() => E({ stroke: undefined })}>No outline</button></>}<label className="fld"><span>{sel.shape === "line" ? "Thickness" : "Outline width"} {sel.sw ?? 2}</span><input type="range" min={1} max={30} value={sel.sw ?? 2} onChange={e => E({ sw: +e.target.value })} /></label></>}
          <label className="fld"><span>Opacity {Math.round((sel.opacity ?? 1) * 100)}%</span><input type="range" min={0.05} max={1} step={0.05} value={sel.opacity ?? 1} onChange={e => E({ opacity: +e.target.value })} /></label>
          <label className="fld"><span>Rotation {sel.rot}°</span><input type="range" min={-180} max={180} value={sel.rot} onChange={e => E({ rot: +e.target.value })} /></label>
          <div className="fld-grid g4">{(["x", "y", "w", "h"] as const).map(k => <label className="fld" key={k}><span>{k.toUpperCase()}</span><input type="number" value={Math.round(sel[k])} onChange={e => E({ [k]: +e.target.value })} /></label>)}</div>
          <div className="row-gap wrap"><button className="button secondary sm" onClick={() => E({ x: Math.round((SW - sel.w) / 2) })}>Center ↔</button><button className="button secondary sm" onClick={() => E({ y: Math.round((SH - sel.h) / 2) })}>Center ↕</button></div>
        </>)}
        {tab === "slide" && <>
          <h4 className="tl-h" style={{ marginTop: 0 }}>Slide background</h4>
          <ColorField label="Colour" value={slide.bg ?? "@bg"} on={v => mapSlide(s => ({ ...s, bg: v }))} />
          <label className="chip"><input type="checkbox" checked={!!slide.grad} onChange={e => mapSlide(s => ({ ...s, grad: e.target.checked }))} /> Gradient</label>
          {slide.grad && <ColorField label="Gradient end colour" value={slide.bg2 ?? "@bg2"} on={v => mapSlide(s => ({ ...s, bg2: v }))} />}
          <div className="row-gap wrap" style={{ margin: "8px 0" }}><button className="button secondary sm" onClick={() => mapSlide(s => ({ ...s, bg: undefined, bg2: undefined, grad: false }))}>Reset to theme</button></div>
          <h4 className="tl-h">Replace this slide’s layout</h4><div className="chips">{LAYOUTS.map(l => <button key={l.id} className="chip" onClick={() => { const n = makeSlide(l.id); mapSlide(s => ({ ...n, id: s.id, notes: s.notes })); setSelId(null); }}>{l.name}</button>)}</div>
          <label className="fld"><span>Speaker notes (exported to PowerPoint)</span><textarea rows={5} value={slide.notes} onChange={e => mapSlide(s => ({ ...s, notes: e.target.value }), false)} /></label>
        </>}
      </div>
    </div>
    <div style={{ position: "absolute", left: -99999, top: 0 }} ref={printRef} aria-hidden>{deck.slides.map(s => <div className="pg" key={s.id}><SlideView slide={s} theme={T} scale={1} /></div>)}</div>
    {present && <div className="present" onClick={() => setPIdx(i => Math.min(deck.slides.length - 1, i + 1))}><button className="present-x" onClick={e => { e.stopPropagation(); setPresent(false); }} aria-label="Exit"><X size={20} /></button>
      <SlideView slide={deck.slides[pIdx]} theme={T} scale={Math.min(pw / SW, (typeof window !== "undefined" ? window.innerHeight : 800) / SH)} /><span className="present-n">{pIdx + 1} / {deck.slides.length} · ← → to navigate · Esc to exit</span></div>}
  </div>;
}
