"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Upload, Download, Undo2, Redo2, RotateCcw, RotateCw, FlipHorizontal, FlipVertical, Crop, Type, Brush, Eraser, Square, Circle, Minus, Wand2, Trash2, Eye, Sliders, Sparkles, Maximize2, Plus } from "lucide-react";
import { Adj, ZERO, SLIDERS, PRESETS, applyAdjustments, autoAdjust, histogram, isNeutral } from "@/lib/imageProcessing";
import { saveBlob, canvasToBlob, baseName } from "@/lib/download";

type TextL = { id: string; text: string; x: number; y: number; size: number; color: string; font: string; bold: boolean; italic: boolean; stroke: string; strokeW: number; shadow: boolean; opacity: number; rot: number; bg: string };
type Snap = { base: HTMLCanvasElement; paint: HTMLCanvasElement; texts: TextL[]; adj: Adj };
type Tab = "adjust" | "filters" | "transform" | "text" | "draw" | "export";
type Tool = "brush" | "eraser" | "line" | "rect" | "ellipse";
const MAXDIM = 5000, PREV = 1400, FONTS = ["Arial", "Georgia", "Impact", "Verdana", "Courier New", "Trebuchet MS", "Times New Roman", "Comic Sans MS"];
const RATIOS: [string, number | null][] = [["Free", null], ["1:1", 1], ["4:3", 4 / 3], ["3:2", 3 / 2], ["16:9", 16 / 9], ["9:16", 9 / 16], ["4:5", 4 / 5], ["A4", 1 / 1.414], ["35×45", 35 / 45]];
const mkCanvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const clone = (c: HTMLCanvasElement) => { const n = mkCanvas(c.width, c.height); n.getContext("2d")!.drawImage(c, 0, 0); return n; };
const uid = () => Math.random().toString(36).slice(2, 8);

function drawText(ctx: CanvasRenderingContext2D, t: TextL, s: number) {
  ctx.save(); ctx.translate(t.x * s, t.y * s); ctx.rotate((t.rot * Math.PI) / 180); ctx.globalAlpha = t.opacity; const sz = t.size * s; ctx.font = `${t.italic ? "italic " : ""}${t.bold ? "700 " : "400 "}${sz}px ${t.font}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const lines = t.text.split("\n"), lh = sz * 1.2; const w = Math.max(...lines.map(l => ctx.measureText(l).width), 1), h = lines.length * lh;
  if (t.bg) { ctx.fillStyle = t.bg; ctx.fillRect(-w / 2 - sz * 0.3, -h / 2 - sz * 0.1, w + sz * 0.6, h + sz * 0.2); }
  if (t.shadow) { ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = sz * 0.15; ctx.shadowOffsetY = sz * 0.05; }
  lines.forEach((l, i) => { const y = (i - (lines.length - 1) / 2) * lh; if (t.strokeW > 0) { ctx.lineJoin = "round"; ctx.lineWidth = t.strokeW * s; ctx.strokeStyle = t.stroke; ctx.strokeText(l, 0, y); } ctx.fillStyle = t.color; ctx.fillText(l, 0, y); });
  ctx.restore(); return { w: w + sz * 0.3, h };
}

export default function ImageEditor() {
  const base = useRef<HTMLCanvasElement | null>(null), paint = useRef<HTMLCanvasElement | null>(null), small = useRef<HTMLCanvasElement | null>(null);
  const view = useRef<HTMLCanvasElement>(null), ov = useRef<HTMLCanvasElement>(null), hist = useRef<HTMLCanvasElement>(null); const past = useRef<Snap[]>([]), future = useRef<Snap[]>([]); const boxes = useRef<Record<string, { x: number; y: number; w: number; h: number }>>({});
  const [ver, setVer] = useState(0); const [has, setHas] = useState(false); const [name, setName] = useState("image"); const [adj, setAdj] = useState<Adj>(ZERO); const [texts, setTexts] = useState<TextL[]>([]); const [selT, setSelT] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("adjust"); const [compare, setCompare] = useState(false); const [msg, setMsg] = useState(""); const [thumbs, setThumbs] = useState<string[]>([]);
  const [tool, setTool] = useState<Tool>("brush"); const [bColor, setBColor] = useState("#e11d48"); const [bSize, setBSize] = useState(24); const [bOpacity, setBOpacity] = useState(1); const [fillShape, setFillShape] = useState(false);
  const [crop, setCrop] = useState<{ x: number; y: number; w: number; h: number } | null>(null); const [ratio, setRatio] = useState<number | null>(null); const [straight, setStraight] = useState(0);
  const [fmt, setFmt] = useState<"png" | "jpg" | "webp">("jpg"); const [q, setQ] = useState(0.92); const [rw, setRw] = useState(0), [rh, setRh] = useState(0); const [lock, setLock] = useState(true); const [border, setBorder] = useState(0); const [bcol, setBcol] = useState("#ffffff"); const [radius, setRadius] = useState(0); const [size, setSize] = useState("");
  const [drag, setDrag] = useState(false);
  const st = useRef({ adj, texts }); st.current = { adj, texts };
  const bw = base.current?.width ?? 0, bh = base.current?.height ?? 0; const sel = texts.find(t => t.id === selT) ?? null;

  const snap = (): Snap => ({ base: clone(base.current!), paint: clone(paint.current!), texts: JSON.parse(JSON.stringify(st.current.texts)), adj: { ...st.current.adj } });
  const push = () => { if (!base.current) return; past.current.push(snap()); if (past.current.length > 12) past.current.shift(); future.current = []; };
  const restore = (s: Snap) => { base.current = clone(s.base); paint.current = clone(s.paint); setTexts(s.texts); setAdj(s.adj); setCrop(null); setVer(v => v + 1); };
  const undo = () => { const p = past.current.pop(); if (p) { future.current.push(snap()); restore(p); } };
  const redo = () => { const f = future.current.pop(); if (f) { past.current.push(snap()); restore(f); } };

  const load = async (file?: File | Blob | null, nm?: string) => {
    if (!file || !file.type.startsWith("image/")) return;
    try { let bmp: ImageBitmap | HTMLImageElement; try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { const u = URL.createObjectURL(file); bmp = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; }); }
      const w = "naturalWidth" in bmp ? bmp.naturalWidth : bmp.width, h = "naturalHeight" in bmp ? bmp.naturalHeight : bmp.height; const k = Math.min(1, MAXDIM / Math.max(w, h)); const c = mkCanvas(w * k, h * k); c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
      base.current = c; paint.current = mkCanvas(c.width, c.height); past.current = []; future.current = []; setAdj(ZERO); setTexts([]); setSelT(null); setCrop(null); setHas(true); setName(nm ?? (file as File).name ? baseName((file as File).name) : "image"); setRw(c.width); setRh(c.height); setVer(v => v + 1); setMsg(k < 1 ? `Large image scaled to ${c.width}×${c.height} for smooth editing.` : "");
    } catch { setMsg("Couldn't open that image."); }
  };
  useEffect(() => { const p = (e: ClipboardEvent) => load(e.clipboardData?.files?.[0]); window.addEventListener("paste", p); return () => window.removeEventListener("paste", p); }, []);

  // preview render
  useEffect(() => {
    const b = base.current, v = view.current, o = ov.current; if (!b || !v || !o) return;
    const k = Math.min(1, PREV / Math.max(b.width, b.height)), pw = Math.round(b.width * k), ph = Math.round(b.height * k);
    if (!small.current || small.current.width !== pw || small.current.height !== ph || (small.current as HTMLCanvasElement & { _v?: number })._v !== ver) { const s = mkCanvas(pw, ph); s.getContext("2d")!.drawImage(b, 0, 0, pw, ph); (s as HTMLCanvasElement & { _v?: number })._v = ver; small.current = s; }
    if (v.width !== pw || v.height !== ph) { v.width = pw; v.height = ph; o.width = pw; o.height = ph; }
    const x = v.getContext("2d", { willReadFrequently: true })!; x.drawImage(small.current, 0, 0);
    if (!compare && !isNeutral(adj)) { const id = x.getImageData(0, 0, pw, ph); applyAdjustments(id, adj, k); x.putImageData(id, 0, 0); }
    const hc = hist.current; if (hc) { const hx = hc.getContext("2d")!; const hs = histogram(x.getImageData(0, 0, pw, ph)); const mx = Math.max(...hs, 1); hx.clearRect(0, 0, hc.width, hc.height); hx.fillStyle = "#167b55"; hs.forEach((n, i) => { const hh = (Math.sqrt(n / mx)) * hc.height; hx.fillRect(i * (hc.width / 256), hc.height - hh, hc.width / 256 + 0.5, hh); }); }
    drawOverlay(k);
  }, [ver, adj, compare, texts, selT, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const drawOverlay = (k = view.current && base.current ? view.current.width / base.current.width : 1, extra?: (c: CanvasRenderingContext2D) => void) => {
    const o = ov.current; if (!o || !paint.current) return; const c = o.getContext("2d")!; c.clearRect(0, 0, o.width, o.height); if (!compare) { c.drawImage(paint.current, 0, 0, o.width, o.height); texts.forEach(t => { const b = drawText(c, t, k); boxes.current[t.id] = { x: t.x * k, y: t.y * k, w: b.w, h: b.h }; }); }
    if (selT && tab === "text") { const b = boxes.current[selT]; if (b) { c.save(); c.strokeStyle = "#2563eb"; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.strokeRect(b.x - b.w / 2 - 4, b.y - b.h / 2 - 4, b.w + 8, b.h + 8); c.restore(); } } extra?.(c);
  };
  // preset thumbnails
  useEffect(() => { const b = base.current; if (!b) return; const k = 90 / Math.max(b.width, b.height); const c = mkCanvas(b.width * k, b.height * k); c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height); setThumbs(PRESETS.map(p => { const t = clone(c); const x = t.getContext("2d")!; const id = x.getImageData(0, 0, t.width, t.height); applyAdjustments(id, { ...ZERO, ...p.adj }, 0.15); x.putImageData(id, 0, 0); return t.toDataURL("image/jpeg", 0.7); })); }, [ver, has]);

  const pt = (e: React.PointerEvent | PointerEvent) => { const r = ov.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * bw, y: ((e.clientY - r.top) / r.height) * bh }; };
  const gesture = useRef<{ kind: string; sx: number; sy: number; o?: unknown; last?: { x: number; y: number }; before?: boolean } | null>(null);
  const strokeStyle = (c: CanvasRenderingContext2D) => { c.globalAlpha = bOpacity; c.lineCap = "round"; c.lineJoin = "round"; c.lineWidth = bSize; c.strokeStyle = bColor; c.fillStyle = bColor; if (tool === "eraser") c.globalCompositeOperation = "destination-out"; };
  const onDown = (e: React.PointerEvent) => {
    if (!has || compare) return; const p = pt(e); (e.target as HTMLElement).setPointerCapture(e.pointerId);
    if (tab === "text") { const k = view.current!.width / bw; const hit = [...texts].reverse().find(t => { const b = boxes.current[t.id]; return b && Math.abs(p.x * k - b.x) <= b.w / 2 + 6 && Math.abs(p.y * k - b.y) <= b.h / 2 + 6; }); if (hit) { setSelT(hit.id); gesture.current = { kind: "text", sx: p.x, sy: p.y, o: { x: hit.x, y: hit.y, id: hit.id }, before: true }; } else setSelT(null); }
    else if (tab === "draw") { push(); gesture.current = { kind: "draw", sx: p.x, sy: p.y, last: p }; if (tool === "brush" || tool === "eraser") { const c = paint.current!.getContext("2d")!; c.save(); strokeStyle(c); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + 0.01, p.y); c.stroke(); c.restore(); setVer(v => v); drawOverlay(); } }
  };
  const onMove = (e: React.PointerEvent) => {
    const g = gesture.current; if (!g) return; const p = pt(e);
    if (g.kind === "text") { const o = g.o as { x: number; y: number; id: string }; if (g.before) { push(); g.before = false; } setTexts(a => a.map(t => (t.id === o.id ? { ...t, x: o.x + p.x - g.sx, y: o.y + p.y - g.sy } : t))); }
    else if (g.kind === "draw") {
      if (tool === "brush" || tool === "eraser") { const c = paint.current!.getContext("2d")!; c.save(); strokeStyle(c); c.beginPath(); c.moveTo(g.last!.x, g.last!.y); c.lineTo(p.x, p.y); c.stroke(); c.restore(); g.last = p; drawOverlay(); }
      else { const k = view.current!.width / bw; drawOverlay(undefined, c => { c.save(); c.globalAlpha = bOpacity; c.lineWidth = bSize * k; c.strokeStyle = bColor; c.fillStyle = bColor; c.lineCap = "round"; shape(c, tool, g.sx * k, g.sy * k, p.x * k, p.y * k, fillShape); c.restore(); }); g.last = p; }
    }
  };
  const shape = (c: CanvasRenderingContext2D, t: Tool, x1: number, y1: number, x2: number, y2: number, fill: boolean) => { c.beginPath(); if (t === "line") { c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); return; } if (t === "rect") c.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)); else c.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2); fill ? c.fill() : c.stroke(); };
  const onUp = () => { const g = gesture.current; gesture.current = null; if (!g) return; if (g.kind === "draw" && tool !== "brush" && tool !== "eraser" && g.last) { const c = paint.current!.getContext("2d")!; c.save(); c.globalAlpha = bOpacity; c.lineWidth = bSize; c.strokeStyle = bColor; c.fillStyle = bColor; c.lineCap = "round"; shape(c, tool, g.sx, g.sy, g.last.x, g.last.y, fillShape); c.restore(); } drawOverlay(); setVer(v => v + 0); setTexts(t => [...t]); };

  // geometry
  const geo = (fn: () => { b: HTMLCanvasElement; p: HTMLCanvasElement; t: (x: number, y: number, t: TextL) => TextL }) => { push(); const { b, p, t } = fn(); base.current = b; paint.current = p; setTexts(a => a.map(x => { const n = t(x.x, x.y, x); return n; })); setCrop(null); setRw(b.width); setRh(b.height); setVer(v => v + 1); };
  const rot90 = (cw: boolean) => geo(() => { const W = bw, H = bh; const mk = (src: HTMLCanvasElement) => { const c = mkCanvas(H, W); const x = c.getContext("2d")!; x.translate(cw ? H : 0, cw ? 0 : W); x.rotate(cw ? Math.PI / 2 : -Math.PI / 2); x.drawImage(src, 0, 0); return c; }; return { b: mk(base.current!), p: mk(paint.current!), t: (x, y, t) => ({ ...t, x: cw ? H - y : y, y: cw ? x : W - x, rot: t.rot + (cw ? 90 : -90) }) }; });
  const flip = (h: boolean) => geo(() => { const W = bw, H = bh; const mk = (src: HTMLCanvasElement) => { const c = mkCanvas(W, H); const x = c.getContext("2d")!; x.translate(h ? W : 0, h ? 0 : H); x.scale(h ? -1 : 1, h ? 1 : -1); x.drawImage(src, 0, 0); return c; }; return { b: mk(base.current!), p: mk(paint.current!), t: (x, y, t) => ({ ...t, x: h ? W - x : x, y: h ? y : H - y }) }; });
  const applyStraight = () => { if (!straight) return; const th = (straight * Math.PI) / 180, W = bw, H = bh; const kk = 1 / (Math.cos(Math.abs(th)) + Math.sin(Math.abs(th)) * Math.max(W / H, H / W)); const nw = Math.round(W * kk), nh = Math.round(H * kk);
    geo(() => { const mk = (src: HTMLCanvasElement) => { const c = mkCanvas(nw, nh); const x = c.getContext("2d")!; x.translate(nw / 2, nh / 2); x.rotate(th); x.drawImage(src, -W / 2, -H / 2); return c; }; return { b: mk(base.current!), p: mk(paint.current!), t: (x, y, t) => { const dx = x - W / 2, dy = y - H / 2; return { ...t, x: nw / 2 + dx * Math.cos(th) - dy * Math.sin(th), y: nh / 2 + dx * Math.sin(th) + dy * Math.cos(th), rot: t.rot + straight }; } }; }); setStraight(0); };
  const applyCrop = () => { if (!crop) return; const { x, y, w, h } = { x: Math.round(crop.x), y: Math.round(crop.y), w: Math.round(crop.w), h: Math.round(crop.h) }; if (w < 4 || h < 4) return; geo(() => { const mk = (src: HTMLCanvasElement) => { const c = mkCanvas(w, h); c.getContext("2d")!.drawImage(src, -x, -y); return c; }; return { b: mk(base.current!), p: mk(paint.current!), t: (tx, ty, t) => ({ ...t, x: tx - x, y: ty - y }) }; }); };
  const applyResize = () => { if (!rw || !rh) return; const W = bw, H = bh; geo(() => { const mk = (src: HTMLCanvasElement) => { const c = mkCanvas(rw, rh); const x = c.getContext("2d")!; x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, rw, rh); return c; }; return { b: mk(base.current!), p: mk(paint.current!), t: (x, y, t) => ({ ...t, x: (x * rw) / W, y: (y * rh) / H, size: (t.size * rh) / H }) }; }); };
  useEffect(() => { if (tab === "transform" && has && !crop) setCrop({ x: bw * 0.1, y: bh * 0.1, w: bw * 0.8, h: bh * 0.8 }); if (tab !== "transform") setCrop(null); }, [tab, has]); // eslint-disable-line react-hooks/exhaustive-deps
  const setRatioFn = (r: number | null) => { setRatio(r); if (r && crop) { let w = crop.w, h = w / r; if (h > bh) { h = bh; w = h * r; } if (w > bw) { w = bw; h = w / r; } setCrop({ x: Math.min(crop.x, bw - w), y: Math.min(crop.y, bh - h), w, h }); } };
  const cropDrag = (mode: string) => (e: React.PointerEvent) => { e.preventDefault(); e.stopPropagation(); if (!crop) return; const r = ov.current!.getBoundingClientRect(); const o = { ...crop }; const sx = e.clientX, sy = e.clientY;
    const mv = (ev: PointerEvent) => { const dx = ((ev.clientX - sx) / r.width) * bw, dy = ((ev.clientY - sy) / r.height) * bh; let { x, y, w, h } = o;
      if (mode === "move") { x = Math.min(bw - w, Math.max(0, o.x + dx)); y = Math.min(bh - h, Math.max(0, o.y + dy)); }
      else { if (mode.includes("e")) w = Math.min(bw - o.x, Math.max(10, o.w + dx)); if (mode.includes("s")) h = Math.min(bh - o.y, Math.max(10, o.h + dy)); if (mode.includes("w")) { const nx = Math.min(o.x + o.w - 10, Math.max(0, o.x + dx)); w = o.w + (o.x - nx); x = nx; } if (mode.includes("n")) { const ny = Math.min(o.y + o.h - 10, Math.max(0, o.y + dy)); h = o.h + (o.y - ny); y = ny; }
        if (ratio) { if (mode.includes("e") || mode.includes("w")) { h = w / ratio; if (mode.includes("n")) y = o.y + o.h - h; if (y < 0) { y = 0; h = o.y + o.h; w = h * ratio; if (mode.includes("w")) x = o.x + o.w - w; } if (y + h > bh) { h = bh - y; w = h * ratio; } } else { w = h * ratio; if (mode.includes("w")) x = o.x + o.w - w; if (x + w > bw) { w = bw - x; h = w / ratio; } } } }
      setCrop({ x, y, w, h }); };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); }; window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); };

  const addText = () => { if (!base.current) return; push(); const t: TextL = { id: uid(), text: "Your text", x: bw / 2, y: bh / 2, size: Math.round(Math.max(bw, bh) / 12), color: "#ffffff", font: "Arial", bold: true, italic: false, stroke: "#000000", strokeW: Math.round(Math.max(bw, bh) / 300), shadow: true, opacity: 1, rot: 0, bg: "" }; setTexts(a => [...a, t]); setSelT(t.id); setTab("text"); };
  const patchT = (p: Partial<TextL>) => selT && setTexts(a => a.map(t => (t.id === selT ? { ...t, ...p } : t)));
  const sliderStart = () => push();

  // export
  const renderFull = useCallback(async (): Promise<HTMLCanvasElement> => {
    const b = base.current!; const c = mkCanvas(b.width, b.height); const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(b, 0, 0);
    if (!isNeutral(st.current.adj)) { const id = x.getImageData(0, 0, c.width, c.height); applyAdjustments(id, st.current.adj, 1); x.putImageData(id, 0, 0); }
    x.drawImage(paint.current!, 0, 0); st.current.texts.forEach(t => drawText(x, t, 1));
    let out = c; if (border > 0 || radius > 0) { const bd = Math.round((border / 100) * Math.max(c.width, c.height)); const o = mkCanvas(c.width + bd * 2, c.height + bd * 2); const ox = o.getContext("2d")!; const r = (radius / 100) * Math.min(o.width, o.height) / 2; ox.beginPath(); ox.roundRect(0, 0, o.width, o.height, r); ox.clip(); if (bd) { ox.fillStyle = bcol; ox.fillRect(0, 0, o.width, o.height); } ox.drawImage(c, bd, bd); out = o; }
    return out;
  }, [border, bcol, radius]);
  const doExport = async () => { if (!has) return; setMsg("Rendering…"); const c = await renderFull(); const mime = fmt === "png" ? "image/png" : fmt === "webp" ? "image/webp" : "image/jpeg"; let src = c; if (fmt === "jpg") { src = mkCanvas(c.width, c.height); const x = src.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(c, 0, 0); } const blob = await canvasToBlob(src, mime, q); saveBlob(blob, `${name}-edited.${fmt}`); setMsg(`Saved ${(blob.size / 1024).toFixed(0)} KB · ${c.width}×${c.height}`); };
  useEffect(() => { if (!has || tab !== "export") return; let on = true; const t = setTimeout(async () => { const c = await renderFull(); const b = await canvasToBlob(c, fmt === "png" ? "image/png" : fmt === "webp" ? "image/webp" : "image/jpeg", q); if (on) setSize(`${(b.size / 1024).toFixed(0)} KB`); }, 400); return () => { on = false; clearTimeout(t); }; }, [has, tab, fmt, q, ver, adj, texts, border, radius, renderFull]);

  const Range = ({ label, value, min, max, step = 1, on }: { label: string; value: number; min: number; max: number; step?: number; on: (v: number) => void }) => <label className="fld rng"><span><i>{label}</i><b>{Math.round(value * 100) / 100}</b></span><input type="range" min={min} max={max} step={step} value={value} onPointerDown={sliderStart} onChange={e => on(+e.target.value)} onDoubleClick={() => on(0)} /></label>;
  const cropPct = crop && bw ? { left: (crop.x / bw) * 100 + "%", top: (crop.y / bh) * 100 + "%", width: (crop.w / bw) * 100 + "%", height: (crop.h / bh) * 100 + "%" } : null;

  if (!has) return <div className={"dz big" + (drag ? " over" : "")} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); load(e.dataTransfer.files[0]); }}>
    <Sliders size={34} /><b>Open an image to start editing</b><span>JPG, PNG, WebP, GIF, BMP · drag & drop, paste (Ctrl+V) or choose a file</span>
    <label className="button primary">Choose image<input hidden type="file" accept="image/*" onChange={e => { load(e.target.files?.[0]); e.target.value = ""; }} /></label>{msg && <p className="hint">{msg}</p>}</div>;

  return <div className="ie">
    <div className="ss-bar"><label className="button secondary sm"><Upload size={15} /> New image<input hidden type="file" accept="image/*" onChange={e => { load(e.target.files?.[0]); e.target.value = ""; }} /></label>
      <button className="icon-btn" title="Undo" onClick={undo}><Undo2 size={16} /></button><button className="icon-btn" title="Redo" onClick={redo}><Redo2 size={16} /></button>
      <button className="button secondary sm" onPointerDown={() => setCompare(true)} onPointerUp={() => setCompare(false)} onPointerLeave={() => setCompare(false)}><Eye size={15} /> Hold to compare</button>
      <button className="button secondary sm" onClick={() => { push(); setAdj({ ...ZERO, ...autoAdjust(small.current!.getContext("2d")!.getImageData(0, 0, small.current!.width, small.current!.height)) }); }}><Wand2 size={15} /> Auto enhance</button>
      <button className="button secondary sm" onClick={() => { push(); setAdj(ZERO); }}>Reset adjustments</button><span className="ss-msg">{bw}×{bh}px {msg && "· " + msg}</span><button className="button primary sm" onClick={() => setTab("export")}><Download size={15} /> Export</button></div>
    <div className="ie-main">
      <div className="ie-stage"><div className="ie-wrap" style={{ aspectRatio: `${bw}/${bh}`, maxHeight: "74vh" }}><canvas ref={view} className="ie-view" /><canvas ref={ov} className="ie-ov" style={{ cursor: tab === "draw" ? "crosshair" : tab === "text" ? "move" : "default", touchAction: "none" }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
        {cropPct && tab === "transform" && <div className="crop" style={cropPct} onPointerDown={cropDrag("move")}><i className="g1" /><i className="g2" /><i className="g3" /><i className="g4" />{["nw", "n", "ne", "e", "se", "s", "sw", "w"].map(h => <b key={h} className={"h " + h} onPointerDown={cropDrag(h)} />)}</div>}</div></div>
      <div className="ie-panel">
        <div className="tl-tabs">{([["adjust", Sliders, "Adjust"], ["filters", Sparkles, "Filters"], ["transform", Crop, "Crop"], ["text", Type, "Text"], ["draw", Brush, "Draw"], ["export", Download, "Export"]] as [Tab, typeof Sliders, string][]).map(([t, I, l]) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}><I size={14} style={{ verticalAlign: -2 }} /> {l}</button>)}</div>
        {tab === "adjust" && <><canvas ref={hist} width={280} height={56} className="hist" />{SLIDERS.map(g => <div key={g.group}><h4 className="tl-h">{g.group}</h4>{g.items.map(s => <Range key={s.k} label={s.label} min={s.min} max={s.max} value={adj[s.k]} on={v => setAdj(a => ({ ...a, [s.k]: v }))} />)}</div>)}<p className="hint">Double-click a slider to reset it.</p></>}
        {tab === "filters" && <div className="filt">{PRESETS.map((p, i) => <button key={p.name} onClick={() => { push(); setAdj({ ...ZERO, ...p.adj }); }}>{thumbs[i] ? <img src={thumbs[i]} alt="" /> : <span />}<em>{p.name}</em></button>)}</div>}
        {tab === "transform" && <>
          <h4 className="tl-h" style={{ marginTop: 0 }}>Crop</h4><div className="chips">{RATIOS.map(([n, r]) => <button key={n} className={"chip" + (ratio === r ? " on" : "")} onClick={() => setRatioFn(r)}>{n}</button>)}</div>
          <div className="row-gap wrap"><button className="button primary sm" onClick={applyCrop}><Crop size={14} /> Apply crop</button><button className="button secondary sm" onClick={() => setCrop({ x: 0, y: 0, w: bw, h: bh })}>Select all</button></div>
          <h4 className="tl-h">Rotate & flip</h4><div className="row-gap wrap"><button className="icon-btn" title="Rotate left" onClick={() => rot90(false)}><RotateCcw size={16} /></button><button className="icon-btn" title="Rotate right" onClick={() => rot90(true)}><RotateCw size={16} /></button><button className="icon-btn" title="Flip horizontal" onClick={() => flip(true)}><FlipHorizontal size={16} /></button><button className="icon-btn" title="Flip vertical" onClick={() => flip(false)}><FlipVertical size={16} /></button></div>
          <label className="fld rng" style={{ marginTop: 10 }}><span><i>Straighten</i><b>{straight}°</b></span><input type="range" min={-30} max={30} step={0.5} value={straight} onChange={e => setStraight(+e.target.value)} /></label><button className="button secondary sm" disabled={!straight} onClick={applyStraight}>Apply straighten</button>
          <h4 className="tl-h">Resize</h4><div className="fld-grid"><label className="fld"><span>Width</span><input type="number" value={rw} onChange={e => { const v = +e.target.value; setRw(v); if (lock) setRh(Math.round((v * bh) / bw)); }} /></label><label className="fld"><span>Height</span><input type="number" value={rh} onChange={e => { const v = +e.target.value; setRh(v); if (lock) setRw(Math.round((v * bw) / bh)); }} /></label></div>
          <div className="row-gap wrap"><label className="chip"><input type="checkbox" checked={lock} onChange={e => setLock(e.target.checked)} /> Keep ratio</label>{[25, 50, 75].map(p => <button key={p} className="chip" onClick={() => { setRw(Math.round(bw * p / 100)); setRh(Math.round(bh * p / 100)); }}>{p}%</button>)}<button className="button secondary sm" onClick={applyResize}><Maximize2 size={14} /> Resize</button></div></>}
        {tab === "text" && <><button className="button primary sm" onClick={addText}><Plus size={14} /> Add text</button>
          {!sel ? <p className="hint" style={{ marginTop: 10 }}>Click a text on the image to edit it, or add a new one. Drag to move.</p> : <div style={{ marginTop: 10 }}>
            <label className="fld"><span>Text</span><textarea rows={2} value={sel.text} onChange={e => patchT({ text: e.target.value })} /></label>
            <div className="fld-grid"><label className="fld"><span>Font</span><select value={sel.font} onChange={e => patchT({ font: e.target.value })}>{FONTS.map(f => <option key={f}>{f}</option>)}</select></label><label className="fld"><span>Colour</span><input type="color" value={sel.color} onChange={e => patchT({ color: e.target.value })} /></label></div>
            <div className="chips"><button className={"chip" + (sel.bold ? " on" : "")} onClick={() => patchT({ bold: !sel.bold })}><b>B</b></button><button className={"chip" + (sel.italic ? " on" : "")} onClick={() => patchT({ italic: !sel.italic })}><i>I</i></button><label className="chip"><input type="checkbox" checked={sel.shadow} onChange={e => patchT({ shadow: e.target.checked })} /> Shadow</label></div>
            <Range label="Size" min={8} max={Math.max(200, Math.round(Math.max(bw, bh) / 3))} value={sel.size} on={v => patchT({ size: v })} /><Range label="Outline" min={0} max={30} value={sel.strokeW} on={v => patchT({ strokeW: v })} /><Range label="Opacity" min={0.1} max={1} step={0.05} value={sel.opacity} on={v => patchT({ opacity: v })} /><Range label="Rotation" min={-180} max={180} value={sel.rot} on={v => patchT({ rot: v })} />
            <div className="fld-grid"><label className="fld"><span>Outline colour</span><input type="color" value={sel.stroke} onChange={e => patchT({ stroke: e.target.value })} /></label><label className="fld"><span>Label background</span><div className="row-gap"><input type="color" value={sel.bg || "#000000"} onChange={e => patchT({ bg: e.target.value })} /><button className="chip" onClick={() => patchT({ bg: "" })}>None</button></div></label></div>
            <button className="button danger sm" onClick={() => { push(); setTexts(a => a.filter(t => t.id !== selT)); setSelT(null); }}><Trash2 size={14} /> Delete text</button></div>}</>}
        {tab === "draw" && <><div className="chips">{([["brush", Brush, "Brush"], ["eraser", Eraser, "Eraser"], ["line", Minus, "Line"], ["rect", Square, "Rectangle"], ["ellipse", Circle, "Ellipse"]] as [Tool, typeof Brush, string][]).map(([t, I, l]) => <button key={t} className={"chip" + (tool === t ? " on" : "")} onClick={() => setTool(t)}><I size={14} /> {l}</button>)}</div>
          <label className="fld"><span>Colour</span><input type="color" value={bColor} onChange={e => setBColor(e.target.value)} /></label><Range label="Size" min={1} max={Math.max(120, Math.round(Math.max(bw, bh) / 20))} value={bSize} on={setBSize} /><Range label="Opacity" min={0.05} max={1} step={0.05} value={bOpacity} on={setBOpacity} />{(tool === "rect" || tool === "ellipse") && <label className="chip"><input type="checkbox" checked={fillShape} onChange={e => setFillShape(e.target.checked)} /> Filled</label>}
          <p className="hint">Draw directly on the image. Each stroke can be undone.</p><button className="button secondary sm" onClick={() => { push(); paint.current!.getContext("2d")!.clearRect(0, 0, bw, bh); setVer(v => v + 1); }}>Clear drawings</button></>}
        {tab === "export" && <>
          <div className="tpl-row">{(["jpg", "png", "webp"] as const).map(f => <button key={f} className={"tpl" + (fmt === f ? " on" : "")} onClick={() => setFmt(f)}>{f}</button>)}</div>
          {fmt !== "png" && <Range label="Quality" min={0.3} max={1} step={0.01} value={q} on={setQ} />}
          <h4 className="tl-h">Finishing</h4><Range label="Border (% of size)" min={0} max={15} step={0.5} value={border} on={setBorder} />{border > 0 && <label className="fld"><span>Border colour</span><input type="color" value={bcol} onChange={e => setBcol(e.target.value)} /></label>}<Range label="Rounded corners" min={0} max={100} value={radius} on={setRadius} />{radius > 0 && fmt === "jpg" && <p className="hint">Rounded corners need PNG or WebP to stay transparent.</p>}
          <p className="hint">Estimated file size: <b>{size || "…"}</b></p><button className="button primary" onClick={doExport}><Download size={16} /> Download image</button></>}
      </div>
    </div>
  </div>;
}
