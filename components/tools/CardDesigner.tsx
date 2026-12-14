"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Shuffle, Upload, Trash2, Image as Img } from "lucide-react";
import { DESIGNS, designsFor, FONT_CSS, FONT_PAIRS, PALETTES, PRESETS, SIZES, Fields, Palette, Spec, CardKind, render } from "@/lib/cards";
import { saveBlob, canvasToBlob, readAsDataURL, loadImage } from "@/lib/download";

const EMPTY: Fields = { eyebrow: "", name1: "", connector: "", name2: "", message: "", date: "", time: "", venue: "", address: "", rsvp: "", extra: "" };
const LABELS: Record<keyof Fields, [string, string]> = { eyebrow: ["Small line above", "Small line above"], name1: ["Name 1 / Title", "Event title"], connector: ["Connector (& / weds)", "Connector (optional)"], name2: ["Name 2", "Second title line (optional)"], message: ["Invitation message", "Invitation message"], date: ["Date", "Date"], time: ["Time", "Time"], venue: ["Venue", "Venue"], address: ["Address", "Address"], rsvp: ["RSVP / contact", "RSVP / contact"], extra: ["Extra lines (dress code, parking…)", "Extra lines (dress code, parking…)"] };
const ORDER: (keyof Fields)[] = ["eyebrow", "name1", "connector", "name2", "message", "date", "time", "venue", "address", "rsvp", "extra"];
const fmtDate = (v: string) => { const d = new Date(v + "T12:00:00"); return isNaN(+d) ? v : d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); };

export default function CardDesigner({ kind }: { kind: CardKind }) {
  const presets = PRESETS[kind]; const designs = useMemo(() => designsFor(kind), [kind]);
  const [occ, setOcc] = useState(presets[0].id); const [fields, setFields] = useState<Fields>({ ...EMPTY, ...presets[0].fields });
  const [design, setDesign] = useState(designs[0].id); const [pal, setPal] = useState<Palette>(PALETTES[0]); const [pair, setPair] = useState(0); const [size, setSize] = useState("portrait");
  const [textScale, setTextScale] = useState(1); const [offsetY, setOffsetY] = useState(0); const [seed, setSeed] = useState(7); const [overlay, setOverlay] = useState(0.55); const [rtl, setRtl] = useState(false);
  const [bg, setBg] = useState<HTMLImageElement | null>(null); const [logo, setLogo] = useState<HTMLImageElement | null>(null); const [fontTick, setFontTick] = useState(0); const [busy, setBusy] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null); const [thumbs, setThumbs] = useState<Record<string, string>>({});

  useEffect(() => { if (document.getElementById("df-card-fonts")) return; const l = document.createElement("link"); l.id = "df-card-fonts"; l.rel = "stylesheet"; l.href = FONT_CSS; document.head.appendChild(l); }, []);
  const fp = FONT_PAIRS[pair];
  useEffect(() => { let live = true; Promise.all([`64px "${fp.head}"`, `700 40px "${fp.body}"`, `italic 40px "${fp.body}"`, `40px "${fp.body}"`].map(f => document.fonts.load(f, "Aa آب").catch(() => null))).then(() => live && setFontTick(t => t + 1)); return () => { live = false; }; }, [fp]);

  const spec: Spec = { kind, design, pal, head: fp.head, body: fp.body, size, fields, textScale, offsetY, seed, bgImage: bg, overlay, logo, rtl };
  useEffect(() => { if (cv.current) render(cv.current, spec, Math.min(1, 900 / Math.max(SIZES[size].w, SIZES[size].h))); }); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(() => { const out: Record<string, string> = {}; const c = document.createElement("canvas"); designs.forEach(d => { render(c, { ...spec, design: d.id, size: "portrait", bgImage: null, logo: null, fields: { ...fields, extra: "" } }, 0.11); out[d.id] = c.toDataURL("image/jpeg", 0.7); }); setThumbs(out); }, 150); return () => clearTimeout(t); }, [pal, fields, fp, seed, fontTick, designs, rtl, textScale]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickOcc = (id: string) => { const p = presets.find(x => x.id === id)!; setOcc(id); setFields({ ...EMPTY, ...p.fields }); };
  const setF = (k: keyof Fields, v: string) => setFields(f => ({ ...f, [k]: v }));
  const shuffle = () => { setSeed(Math.floor(Math.random() * 9999) + 1); setDesign(designs[Math.floor(Math.random() * designs.length)].id); setPal(PALETTES[Math.floor(Math.random() * PALETTES.length)]); setPair(Math.floor(Math.random() * 7)); };
  const up = async (f: File | undefined, set: (i: HTMLImageElement | null) => void) => { if (f?.type.startsWith("image/")) set(await loadImage(await readAsDataURL(f))); };
  const customPal = (k: keyof Palette, v: string) => setPal(p => ({ ...p, name: "Custom", [k]: v }));
  const full = () => { const c = document.createElement("canvas"); render(c, spec, 1); return c; };
  const name = `${occ}-card`;
  const dl = async (t: "png" | "jpg" | "pdf") => {
    setBusy(true); try { await Promise.all([`64px "${fp.head}"`, `700 40px "${fp.body}"`].map(f => document.fonts.load(f, "Aa").catch(() => null))); const c = full();
      if (t === "pdf") { const { jsPDF } = await import("jspdf"); const mmW = (c.width / 300) * 25.4, mmH = (c.height / 300) * 25.4; const d = new jsPDF({ unit: "mm", format: [mmW, mmH], orientation: mmW > mmH ? "landscape" : "portrait" }); d.addImage(c.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, mmW, mmH); d.save(`${name}.pdf`); }
      else saveBlob(await canvasToBlob(c, t === "png" ? "image/png" : "image/jpeg", 0.95), `${name}.${t}`); } finally { setBusy(false); }
  };
  const L = (k: keyof Fields) => LABELS[k][kind === "wedding" ? 0 : 1];

  return <div className="tl-split cd">
    <div className="tl-panel">
      <h4 className="tl-h" style={{ marginTop: 0 }}>1 · Occasion</h4><div className="chips">{presets.map(p => <button key={p.id} className={"chip" + (occ === p.id ? " on" : "")} onClick={() => pickOcc(p.id)}>{p.name}</button>)}</div>
      <h4 className="tl-h">2 · Design <button className="button secondary sm" style={{ marginLeft: 8 }} onClick={shuffle}><Shuffle size={14} /> Surprise me</button></h4>
      <div className="dgrid">{designs.map(d => <button key={d.id} className={design === d.id ? "on" : ""} onClick={() => setDesign(d.id)} title={d.name}>{thumbs[d.id] ? <img src={thumbs[d.id]} alt={d.name} /> : <span />}<em>{d.name}</em></button>)}</div>
      <button className="plain-btn" onClick={() => setSeed(Math.floor(Math.random() * 9999) + 1)}>↻ Re-roll decorations</button>
      <h4 className="tl-h">3 · Colours</h4><div className="pgrid">{PALETTES.map(p => <button key={p.name} className={pal.name === p.name ? "on" : ""} onClick={() => setPal(p)} title={p.name}><i style={{ background: p.bg }} /><i style={{ background: p.primary }} /><i style={{ background: p.secondary }} /><i style={{ background: p.accent }} /></button>)}</div>
      <div className="fld-grid g3" style={{ marginTop: 10 }}>{([["bg", "Background"], ["primary", "Main"], ["secondary", "Accent"], ["accent", "Soft"], ["text", "Text"]] as [keyof Palette, string][]).map(([k, n]) => <label className="fld" key={k}><span>{n}</span><input type="color" value={pal[k]} onChange={e => customPal(k, e.target.value)} /></label>)}</div>
      <h4 className="tl-h">4 · Fonts & size</h4><div className="fld-grid"><label className="fld"><span>Font style</span><select value={pair} onChange={e => { setPair(+e.target.value); setRtl(FONT_PAIRS[+e.target.value].name.startsWith("Urdu") || FONT_PAIRS[+e.target.value].name.startsWith("Arabic")); }}>{FONT_PAIRS.map((f, i) => <option key={f.name} value={i}>{f.name}</option>)}</select></label><label className="fld"><span>Card size</span><select value={size} onChange={e => setSize(e.target.value)}>{Object.entries(SIZES).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></label></div>
      <label className="chip"><input type="checkbox" checked={rtl} onChange={e => setRtl(e.target.checked)} /> Right-to-left text (Urdu / Arabic)</label>
      <h4 className="tl-h">5 · Your text</h4>{ORDER.map(k => (k === "message" || k === "extra" || k === "address" ? <label className="fld" key={k}><span>{L(k)}</span><textarea rows={2} value={fields[k]} onChange={e => setF(k, e.target.value)} /></label> : <label className="fld" key={k}><span>{L(k)}</span><div className={k === "date" ? "row-gap" : ""}><input value={fields[k]} onChange={e => setF(k, e.target.value)} />{k === "date" && <input type="date" style={{ maxWidth: 140 }} onChange={e => e.target.value && setF("date", fmtDate(e.target.value))} aria-label="Pick date" />}</div></label>))}
      <p className="hint">Leave any line empty to remove it. Text auto-fits the design.</p>
      <h4 className="tl-h">6 · Fine-tune</h4><label className="fld rng"><span><i>Text size</i><b>{Math.round(textScale * 100)}%</b></span><input type="range" min={0.6} max={1.5} step={0.02} value={textScale} onChange={e => setTextScale(+e.target.value)} /></label><label className="fld rng"><span><i>Move text up / down</i><b>{Math.round(offsetY * 100)}</b></span><input type="range" min={-0.2} max={0.2} step={0.005} value={offsetY} onChange={e => setOffsetY(+e.target.value)} /></label>
      <div className="row-gap wrap"><label className="button secondary sm"><Img size={14} /> {bg ? "Change photo" : "Background photo"}<input hidden type="file" accept="image/*" onChange={e => { up(e.target.files?.[0], setBg); e.target.value = ""; }} /></label>{bg && <button className="button secondary sm" onClick={() => setBg(null)}><Trash2 size={14} /></button>}<label className="button secondary sm"><Upload size={14} /> {logo ? "Change logo / monogram" : "Logo / monogram"}<input hidden type="file" accept="image/*" onChange={e => { up(e.target.files?.[0], setLogo); e.target.value = ""; }} /></label>{logo && <button className="button secondary sm" onClick={() => setLogo(null)}><Trash2 size={14} /></button>}</div>
      {bg && <label className="fld rng" style={{ marginTop: 8 }}><span><i>Photo wash (readability)</i><b>{Math.round(overlay * 100)}%</b></span><input type="range" min={0} max={0.95} step={0.01} value={overlay} onChange={e => setOverlay(+e.target.value)} /></label>}
    </div>
    <div className="tl-side">
      <div className="cd-stage"><canvas ref={cv} className="cd-canvas" /></div>
      <div className="row-gap wrap"><button className="button primary" disabled={busy} onClick={() => dl("png")}><Download size={16} /> PNG (best quality)</button><button className="button secondary" disabled={busy} onClick={() => dl("jpg")}>JPG</button><button className="button secondary" disabled={busy} onClick={() => dl("pdf")}>PDF (print-ready)</button></div>
      <p className="privacy-note">Exports at {SIZES[size].w}×{SIZES[size].h}px (≈300 dpi for print). Designed entirely in your browser — nothing is uploaded. Google Fonts are loaded for the typefaces; if you’re offline, a serif fallback is used.</p>
    </div>
  </div>;
}
void DESIGNS;
