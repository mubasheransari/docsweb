import { AlignmentType, BorderStyle, Document, ExternalHyperlink, HeadingLevel, ImageRun, LevelFormat, Packer, PageOrientation, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { loadImage } from "./download";

type N = { type: string; attrs?: Record<string, unknown>; content?: N[]; text?: string; marks?: { type: string; attrs?: Record<string, unknown> }[] };
export type PageSetup = { size: "a4" | "letter"; landscape: boolean; margin: number /* inches */ };

const ALIGN: Record<string, (typeof AlignmentType)[keyof typeof AlignmentType]> = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED };
const HEAD = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];
const HSIZE = [32, 26, 22, 20, 18, 16];
const hex = (c?: unknown) => { if (typeof c !== "string") return undefined; const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim()); if (m) return m[1].length === 3 ? m[1].split("").map(x => x + x).join("") : m[1]; const r = /rgb\((\d+),\s*(\d+),\s*(\d+)/.exec(c); return r ? [r[1], r[2], r[3]].map(x => (+x).toString(16).padStart(2, "0")).join("") : undefined; };

type Img = { data: Uint8Array; type: "png" | "jpg" | "gif"; w: number; h: number };

async function prepImage(src: string): Promise<Img | null> {
  try {
    const img = await loadImage(src); let w = img.naturalWidth, h = img.naturalHeight; if (!w || !h) return null;
    const mime = /^data:(image\/[a-z+]+)/.exec(src)?.[1]; let dataUrl = src; let type: Img["type"] = mime === "image/jpeg" ? "jpg" : mime === "image/gif" ? "gif" : "png";
    if (!mime || !["image/png", "image/jpeg", "image/gif"].includes(mime)) { const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d")!.drawImage(img, 0, 0); dataUrl = c.toDataURL("image/png"); type = "png"; }
    const bin = atob(dataUrl.split(",")[1]); const data = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
    return { data, type, w, h };
  } catch { return null; }
}
function collectImages(n: N, out: Set<string>) { if (n.type === "image" && typeof n.attrs?.src === "string") out.add(n.attrs.src as string); n.content?.forEach(c => collectImages(c, out)); }

export async function docToDocx(doc: N, page: PageSetup, font = "Calibri"): Promise<Blob> {
  const srcs = new Set<string>(); collectImages(doc, srcs); const imgs = new Map<string, Img | null>();
  await Promise.all([...srcs].map(async s => imgs.set(s, await prepImage(s))));
  const numberingConfigs: { reference: string; levels: { level: number; format: (typeof LevelFormat)[keyof typeof LevelFormat]; text: string; alignment: (typeof AlignmentType)[keyof typeof AlignmentType]; style: { paragraph: { indent: { left: number; hanging: number } } } }[] }[] = [];
  const mkLevels = (fmt: "bullet" | "decimal") => Array.from({ length: 6 }, (_, level) => ({ level, format: fmt === "bullet" ? LevelFormat.BULLET : LevelFormat.DECIMAL, text: fmt === "bullet" ? ["•", "◦", "▪"][level % 3] : `%${level + 1}.`, alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720 + level * 360, hanging: 360 } } } }));
  numberingConfigs.push({ reference: "bullets", levels: mkLevels("bullet") });
  let orderedCount = 0;
  const innerW = (page.size === "a4" ? 11906 : 12240) - page.margin * 1440 * 2; const maxImgPx = Math.round(((page.landscape ? (page.size === "a4" ? 16838 : 15840) : page.size === "a4" ? 11906 : 12240) - page.margin * 1440 * 2) / 15);

  const runs = (n: N, base: { bold?: boolean; size?: number } = {}): (TextRun | ExternalHyperlink | ImageRun)[] => {
    const out: (TextRun | ExternalHyperlink | ImageRun)[] = [];
    for (const c of n.content ?? []) {
      if (c.type === "hardBreak") { out.push(new TextRun({ break: 1 })); continue; }
      if (c.type === "image") { const im = imgs.get(String(c.attrs?.src)); if (im) { const sc = Math.min(1, maxImgPx / im.w); out.push(new ImageRun({ type: im.type, data: im.data, transformation: { width: Math.round(im.w * sc), height: Math.round(im.h * sc) } } as never)); } continue; }
      if (c.type !== "text") { out.push(...runs(c, base)); continue; }
      const m = Object.fromEntries((c.marks ?? []).map(x => [x.type, x.attrs ?? true])) as Record<string, Record<string, unknown> | true>;
      const ts = (m.textStyle && m.textStyle !== true ? m.textStyle : {}) as Record<string, string>; const px = parseFloat(ts.fontSize ?? "");
      const hl = m.highlight && m.highlight !== true ? hex(m.highlight.color) : m.highlight ? "FFFF00" : undefined;
      const run = new TextRun({ text: c.text ?? "", bold: !!m.bold || base.bold, italics: !!m.italic, underline: m.underline ? {} : undefined, strike: !!m.strike, color: hex(ts.color), font: ts.fontFamily ? ts.fontFamily.split(",")[0].replace(/["']/g, "").trim() : undefined,
        size: px ? Math.round(px * 1.5) : base.size, shading: hl ? { type: ShadingType.CLEAR, fill: hl, color: "auto" } : undefined, style: m.code ? "Code" : undefined });
      if (m.link && m.link !== true && typeof m.link.href === "string") out.push(new ExternalHyperlink({ link: m.link.href, children: [new TextRun({ text: c.text ?? "", style: "Hyperlink", color: "0563C1", underline: {}, size: run && px ? Math.round(px * 1.5) : base.size })] })); else out.push(run);
    }
    return out;
  };
  const para = (n: N, extra: Record<string, unknown> = {}, base: { bold?: boolean; size?: number } = {}) => new Paragraph({ children: runs(n, base) as never, alignment: ALIGN[String(n.attrs?.textAlign ?? "left")], spacing: { after: 120, line: 276 }, ...extra } as never);
  const block = (n: N, ctx: { list?: { ref: string; level: number }; quote?: boolean } = {}): (Paragraph | Table)[] => {
    switch (n.type) {
      case "paragraph": return [para(n, { ...(ctx.list ? { numbering: { reference: ctx.list.ref, level: Math.min(5, ctx.list.level) } } : {}), ...(ctx.quote ? { indent: { left: 540 }, border: { left: { style: BorderStyle.SINGLE, size: 12, color: "BBBBBB", space: 10 } } } : {}) })];
      case "heading": { const l = Math.min(6, Number(n.attrs?.level ?? 1)); return [para(n, { heading: HEAD[l - 1], spacing: { before: 240, after: 120 } }, { bold: true, size: HSIZE[l - 1] * 2 })]; }
      case "bulletList": case "orderedList": {
        const ordered = n.type === "orderedList"; let ref = "bullets"; const level = ctx.list ? ctx.list.level + 1 : 0;
        if (ordered) { ref = ctx.list && ctx.list.ref.startsWith("num-") ? ctx.list.ref : `num-${++orderedCount}`; if (!numberingConfigs.some(x => x.reference === ref)) numberingConfigs.push({ reference: ref, levels: mkLevels("decimal") }); }
        return (n.content ?? []).flatMap(li => (li.content ?? []).flatMap(ch => (ch.type === "bulletList" || ch.type === "orderedList" ? block(ch, { list: { ref: ordered ? ref : ctx.list?.ref ?? "bullets", level: level } }) : block(ch, { list: { ref, level } }))));
      }
      case "blockquote": return (n.content ?? []).flatMap(c => block(c, { ...ctx, quote: true }));
      case "codeBlock": return [new Paragraph({ children: [new TextRun({ text: (n.content ?? []).map(c => c.text).join(""), font: "Courier New", size: 20 })], shading: { type: ShadingType.CLEAR, fill: "F3F4F6", color: "auto" }, spacing: { after: 120 } })];
      case "horizontalRule": return [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "999999", space: 1 } }, spacing: { after: 120 } })];
      case "table": {
        const rows = n.content ?? []; const cols = Math.max(1, ...rows.map(r => (r.content ?? []).reduce((s, c) => s + Number(c.attrs?.colspan ?? 1), 0))); const cw = Math.floor(innerW / cols);
        return [new Table({ width: { size: innerW, type: WidthType.DXA }, columnWidths: Array(cols).fill(cw), rows: rows.map(r => new TableRow({ tableHeader: r.content?.every(c => c.type === "tableHeader"), children: (r.content ?? []).map(c => {
          const hd = c.type === "tableHeader"; const bg = hex(c.attrs?.backgroundColor) ?? (hd ? "EEF2EF" : undefined); const span = Number(c.attrs?.colspan ?? 1);
          return new TableCell({ columnSpan: span > 1 ? span : undefined, rowSpan: Number(c.attrs?.rowspan ?? 1) > 1 ? Number(c.attrs?.rowspan) : undefined, width: { size: cw * span, type: WidthType.DXA }, margins: { top: 60, bottom: 60, left: 100, right: 100 },
            shading: bg ? { type: ShadingType.CLEAR, fill: bg, color: "auto" } : undefined, children: ((c.content ?? []).flatMap(x => block(x)).filter(x => x instanceof Paragraph).length ? (c.content ?? []).flatMap(x => block(x)) : [new Paragraph("")]) as Paragraph[] });
        }) })) }), new Paragraph({ spacing: { after: 80 } })];
      }
      default: return n.content ? n.content.flatMap(c => block(c, ctx)) : [];
    }
  };
  const children = (doc.content ?? []).flatMap(n => block(n)); if (!children.length) children.push(new Paragraph(""));
  const d = new Document({ creator: "DocuFree", styles: { default: { document: { run: { font, size: 22 } } } }, numbering: { config: numberingConfigs },
    sections: [{ properties: { page: { size: { width: page.size === "a4" ? 11906 : 12240, height: page.size === "a4" ? 16838 : 15840, orientation: page.landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT }, margin: { top: page.margin * 1440, bottom: page.margin * 1440, left: page.margin * 1440, right: page.margin * 1440 } } }, children }] });
  return Packer.toBlob(d);
}
