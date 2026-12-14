export const SW = 960, SH = 540; // virtual slide size in px (10in × 5.625in @ 96dpi)
export type Theme = { name: string; bg: string; bg2: string; text: string; muted: string; accent: string; accent2: string; head: string; body: string };
export type El = {
  id: string; type: "text" | "shape" | "image"; x: number; y: number; w: number; h: number; rot: number;
  text?: string; size?: number; bold?: boolean; italic?: boolean; underline?: boolean; color?: string; align?: "left" | "center" | "right"; valign?: "top" | "middle" | "bottom"; font?: string; bullet?: boolean; lh?: number;
  shape?: "rect" | "round" | "ellipse" | "triangle" | "arrow" | "line"; fill?: string; stroke?: string; sw?: number; opacity?: number; src?: string;
};
export type Slide = { id: string; bg?: string; bg2?: string; grad?: boolean; els: El[]; notes: string };
export type Deck = { title: string; theme: Theme; slides: Slide[] };

export const uid = () => Math.random().toString(36).slice(2, 9);
export const THEMES: Theme[] = [
  { name: "Forest", bg: "#fbfcfa", bg2: "#e8f5ed", text: "#17221e", muted: "#6b7771", accent: "#167b55", accent2: "#f2a65a", head: "Georgia", body: "Calibri" },
  { name: "Midnight", bg: "#0f172a", bg2: "#1e293b", text: "#f1f5f9", muted: "#94a3b8", accent: "#38bdf8", accent2: "#a78bfa", head: "Trebuchet MS", body: "Calibri" },
  { name: "Ocean", bg: "#f0f9ff", bg2: "#dbeafe", text: "#0c2d48", muted: "#51708a", accent: "#0369a1", accent2: "#0ea5e9", head: "Arial", body: "Arial" },
  { name: "Sunset", bg: "#fff7ed", bg2: "#ffedd5", text: "#431407", muted: "#9a6b50", accent: "#ea580c", accent2: "#be123c", head: "Georgia", body: "Verdana" },
  { name: "Rose", bg: "#fff1f2", bg2: "#ffe4e6", text: "#4c0519", muted: "#9f5a6a", accent: "#e11d48", accent2: "#c026d3", head: "Times New Roman", body: "Calibri" },
  { name: "Royal", bg: "#1e1b4b", bg2: "#312e81", text: "#eef2ff", muted: "#a5b4fc", accent: "#fbbf24", accent2: "#f472b6", head: "Georgia", body: "Calibri" },
  { name: "Mono", bg: "#ffffff", bg2: "#f3f4f6", text: "#111827", muted: "#6b7280", accent: "#111827", accent2: "#ef4444", head: "Arial", body: "Arial" },
  { name: "Citrus", bg: "#fefce8", bg2: "#ecfccb", text: "#1a2e05", muted: "#65722f", accent: "#65a30d", accent2: "#eab308", head: "Trebuchet MS", body: "Verdana" },
];
export const FONT_CHOICES = ["Calibri", "Arial", "Georgia", "Times New Roman", "Verdana", "Trebuchet MS", "Courier New", "Tahoma"];

export const col = (c: string | undefined, t: Theme, fallback = "#000000") => { if (!c) return fallback; if (c.startsWith("@")) { const k = c.slice(1) as keyof Theme; return (t[k] as string) ?? fallback; } return c; };
export const fontOf = (f: string | undefined, t: Theme) => (f === "head" ? t.head : f === "body" || !f ? t.body : f);
export const slideBg = (s: Slide, t: Theme) => col(s.bg ?? "@bg", t);

const tx = (x: number, y: number, w: number, h: number, text: string, size: number, o: Partial<El> = {}): El => ({ id: uid(), type: "text", x, y, w, h, rot: 0, text, size, color: "@text", font: "body", align: "left", valign: "top", ...o });
const sh = (shape: El["shape"], x: number, y: number, w: number, h: number, fill: string, o: Partial<El> = {}): El => ({ id: uid(), type: "shape", x, y, w, h, rot: 0, shape, fill, ...o });
export type LayoutId = "title" | "content" | "two" | "section" | "statement" | "image" | "agenda" | "blank";
export const LAYOUTS: { id: LayoutId; name: string }[] = [{ id: "title", name: "Title" }, { id: "content", name: "Title + bullets" }, { id: "two", name: "Two columns" }, { id: "section", name: "Section" }, { id: "statement", name: "Big statement" }, { id: "image", name: "Image + text" }, { id: "agenda", name: "Agenda" }, { id: "blank", name: "Blank" }];
export function makeSlide(layout: LayoutId): Slide {
  const base = { id: uid(), notes: "" };
  switch (layout) {
    case "title": return { ...base, els: [sh("rect", 0, 0, 22, SH, "@accent"), sh("rect", 70, 300, 120, 6, "@accent2"), tx(70, 150, 780, 140, "Presentation title", 54, { font: "head", bold: true, valign: "bottom" }), tx(70, 330, 780, 80, "Subtitle · Presenter name · Date", 22, { color: "@muted" })] };
    case "content": return { ...base, els: [sh("rect", 0, 0, SW, 8, "@accent"), tx(60, 38, 840, 80, "Slide title", 38, { font: "head", bold: true, valign: "middle" }), tx(60, 140, 840, 340, "First key point\nSecond key point\nThird key point", 26, { bullet: true, lh: 1.5 })] };
    case "two": return { ...base, els: [sh("rect", 0, 0, SW, 8, "@accent"), tx(60, 38, 840, 80, "Compare two ideas", 38, { font: "head", bold: true, valign: "middle" }), sh("round", 60, 140, 410, 340, "@bg2"), sh("round", 490, 140, 410, 340, "@bg2"), tx(80, 156, 370, 50, "Left heading", 24, { bold: true, color: "@accent" }), tx(80, 214, 370, 250, "Point one\nPoint two\nPoint three", 20, { bullet: true, lh: 1.4 }), tx(510, 156, 370, 50, "Right heading", 24, { bold: true, color: "@accent" }), tx(510, 214, 370, 250, "Point one\nPoint two\nPoint three", 20, { bullet: true, lh: 1.4 })] };
    case "section": return { ...base, bg: "@accent", els: [tx(80, 180, 800, 120, "Section title", 60, { font: "head", bold: true, color: "#ffffff", valign: "bottom" }), sh("rect", 80, 316, 100, 6, "#ffffff"), tx(80, 336, 800, 60, "A short line introducing this section", 22, { color: "#ffffff", opacity: 0.85 })] };
    case "statement": return { ...base, bg: "@bg2", els: [tx(100, 120, 760, 300, "One powerful idea, said simply.", 56, { font: "head", bold: true, align: "center", valign: "middle" }), sh("rect", 430, 440, 100, 6, "@accent")] };
    case "image": return { ...base, els: [sh("rect", 0, 0, 440, SH, "@bg2"), tx(0, 220, 440, 100, "Drop an image here ↓\n(use “Image” in the toolbar)", 18, { align: "center", color: "@muted", valign: "middle" }), tx(490, 60, 410, 100, "Slide title", 36, { font: "head", bold: true, valign: "middle" }), tx(490, 170, 410, 300, "Supporting point\nAnother point\nFinal point", 22, { bullet: true, lh: 1.5 })] };
    case "agenda": return { ...base, els: [sh("rect", 0, 0, SW, 8, "@accent"), tx(60, 38, 840, 80, "Agenda", 40, { font: "head", bold: true, valign: "middle" }), ...[1, 2, 3, 4].flatMap((n, i) => [sh("ellipse", 70, 150 + i * 80, 46, 46, "@accent"), tx(70, 150 + i * 80, 46, 46, String(n), 22, { bold: true, color: "#ffffff", align: "center", valign: "middle" }), tx(136, 150 + i * 80, 700, 46, `Topic ${n}`, 26, { valign: "middle" })])] };
    default: return { ...base, els: [] };
  }
}
export const newDeck = (): Deck => ({ title: "My presentation", theme: THEMES[0], slides: [makeSlide("title"), makeSlide("content"), makeSlide("two")] });

/** Gradient background as PNG data URL (pptxgenjs has no native gradient backgrounds). */
export function gradientPng(c1: string, c2: string): string {
  const c = document.createElement("canvas"); c.width = 1280; c.height = 720; const x = c.getContext("2d")!; const g = x.createLinearGradient(0, 0, 1280, 720); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, 1280, 720); return c.toDataURL("image/png");
}
const hex6 = (c: string) => c.replace("#", "").toUpperCase();

export async function exportPptx(deck: Deck): Promise<Blob> {
  const PptxGenJS = (await import("pptxgenjs")).default; const p = new PptxGenJS(); p.layout = "LAYOUT_16x9"; p.title = deck.title; p.author = "DocuFree";
  const t = deck.theme; const I = (v: number) => v / 96;
  for (const s of deck.slides) {
    const sl = p.addSlide();
    if (s.grad) sl.background = { data: gradientPng(slideBg(s, t), col(s.bg2 ?? "@bg2", t)).replace(/^data:/, "") }; else sl.background = { color: hex6(slideBg(s, t)) };
    for (const e of s.els) {
      const geo = { x: I(e.x), y: I(e.y), w: Math.max(0.01, I(e.w)), h: Math.max(0.01, I(e.h)), rotate: e.rot || 0 };
      if (e.type === "image" && e.src) { try { sl.addImage({ data: e.src.replace(/^data:/, ""), ...geo }); } catch { /* skip bad image */ } }
      else if (e.type === "shape") {
        const type = { rect: p.ShapeType.rect, round: p.ShapeType.roundRect, ellipse: p.ShapeType.ellipse, triangle: p.ShapeType.triangle, arrow: p.ShapeType.rightArrow, line: p.ShapeType.line }[e.shape ?? "rect"];
        const fillC = col(e.fill, t, "#cccccc"); const op = e.opacity ?? 1;
        sl.addShape(type, { ...geo, ...(e.shape === "line" ? {} : { fill: { color: hex6(fillC), transparency: Math.round((1 - op) * 100) } }), line: e.stroke ? { color: hex6(col(e.stroke, t)), width: (e.sw ?? 1) * 0.75 } : e.shape === "line" ? { color: hex6(fillC), width: (e.sw ?? 3) * 0.75 } : { type: "none" as never }, ...(e.shape === "round" ? { rectRadius: 0.2 } : {}) } as never);
      } else if (e.type === "text") {
        const o = { ...geo, fontFace: fontOf(e.font, t), fontSize: Math.round((e.size ?? 20) * 0.75 * 10) / 10, bold: !!e.bold, italic: !!e.italic, underline: e.underline ? { style: "sng" as const } : undefined, color: hex6(col(e.color, t)), align: e.align ?? "left", valign: e.valign ?? "top", margin: 0, fit: "none" as const, lineSpacingMultiple: e.lh ?? 1.1, transparency: Math.round((1 - (e.opacity ?? 1)) * 100) } as never;
        const lines = (e.text ?? "").split("\n");
        if (e.bullet) sl.addText(lines.map((l, i) => ({ text: l, options: { bullet: { indent: 18 }, breakLine: i < lines.length - 1 } })) as never, o); else sl.addText(e.text ?? "", o);
      }
    }
    if (s.notes) sl.addNotes(s.notes);
  }
  const out = await p.write({ outputType: "blob" }); return out as Blob;
}

/** Best-effort .pptx import: text boxes, pictures and solid backgrounds. */
export async function importPptx(buf: ArrayBuffer, theme: Theme): Promise<Deck> {
  const JSZip = (await import("jszip")).default; const zip = await JSZip.loadAsync(buf); const P = new DOMParser();
  const xml = async (path: string) => { const f = zip.file(path); return f ? P.parseFromString(await f.async("string"), "application/xml") : null; };
  const pres = await xml("ppt/presentation.xml"); const sz = pres?.getElementsByTagName("p:sldSz")[0]; const cx = Number(sz?.getAttribute("cx") ?? 9144000), cy = Number(sz?.getAttribute("cy") ?? 5143500); const kx = SW / cx, ky = SH / cy;
  const names = Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => Number(a.match(/(\d+)\.xml/)![1]) - Number(b.match(/(\d+)\.xml/)![1]));
  const slides: Slide[] = [];
  for (const name of names) {
    const doc = await xml(name); if (!doc) continue; const rels = await xml(name.replace("slides/", "slides/_rels/") + ".rels"); const relMap: Record<string, string> = {};
    rels && Array.from(rels.getElementsByTagName("Relationship")).forEach(r => { relMap[r.getAttribute("Id")!] = r.getAttribute("Target")!; });
    const els: El[] = []; const tree = doc.getElementsByTagName("p:spTree")[0];
    const xfrm = (n: Element) => { const off = n.getElementsByTagName("a:off")[0], ext = n.getElementsByTagName("a:ext")[0]; if (!off || !ext) return null; const rot = Number(n.getElementsByTagName("a:xfrm")[0]?.getAttribute("rot") ?? 0) / 60000; return { x: Number(off.getAttribute("x")) * kx, y: Number(off.getAttribute("y")) * ky, w: Number(ext.getAttribute("cx")) * kx, h: Number(ext.getAttribute("cy")) * ky, rot }; };
    for (const n of Array.from(tree?.children ?? [])) {
      if (n.tagName === "p:sp") {
        const g = xfrm(n); if (!g) continue; const paras = Array.from(n.getElementsByTagName("a:p"));
        const text = paras.map(p => Array.from(p.getElementsByTagName("a:t")).map(t => t.textContent).join("")).join("\n").replace(/\n+$/, "");
        const solid = n.getElementsByTagName("p:spPr")[0]?.getElementsByTagName("a:solidFill")[0]?.getElementsByTagName("a:srgbClr")[0]?.getAttribute("val");
        const geom = n.getElementsByTagName("a:prstGeom")[0]?.getAttribute("prst");
        if (!text.trim() && solid) els.push({ id: uid(), type: "shape", ...g, shape: geom === "ellipse" ? "ellipse" : geom === "roundRect" ? "round" : geom === "triangle" ? "triangle" : "rect", fill: "#" + solid });
        if (text.trim()) {
          const rPr = n.getElementsByTagName("a:rPr")[0]; const c = rPr?.getElementsByTagName("a:srgbClr")[0]?.getAttribute("val"); const algn = n.getElementsByTagName("a:pPr")[0]?.getAttribute("algn");
          els.push({ id: uid(), type: "text", ...g, text, size: Math.round(Number(rPr?.getAttribute("sz") ?? 1800) / 100 / 0.75), bold: rPr?.getAttribute("b") === "1", italic: rPr?.getAttribute("i") === "1", color: c ? "#" + c : "@text", align: algn === "ctr" ? "center" : algn === "r" ? "right" : "left", valign: "top", font: "body", ...(solid ? { fill: "#" + solid } : {}) });
        }
      } else if (n.tagName === "p:pic") {
        const g = xfrm(n); const rid = n.getElementsByTagName("a:blip")[0]?.getAttribute("r:embed"); const target = rid ? relMap[rid] : null; if (!g || !target) continue;
        const path = "ppt/" + target.replace(/^\.\.\//, ""); const f = zip.file(path); if (!f) continue; const ext = path.split(".").pop()!.toLowerCase(); const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : ext === "svg" ? "image/svg+xml" : null; if (!mime) continue;
        els.push({ id: uid(), type: "image", ...g, src: `data:${mime};base64,${await f.async("base64")}` });
      }
    }
    const bgc = doc.getElementsByTagName("p:bg")[0]?.getElementsByTagName("a:srgbClr")[0]?.getAttribute("val"); const notes = "";
    slides.push({ id: uid(), els, notes, ...(bgc ? { bg: "#" + bgc } : {}) });
  }
  return { title: "Imported presentation", theme, slides: slides.length ? slides : [makeSlide("title")] };
}
