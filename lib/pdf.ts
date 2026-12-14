import type { PDFDocumentProxy } from "pdfjs-dist";
let lib: typeof import("pdfjs-dist") | null = null;
export async function pdfjs() {
  if (lib) return lib; const m = await import("pdfjs-dist"); m.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString(); lib = m; return m;
}
export async function openPdf(data: ArrayBuffer | Uint8Array, password?: string): Promise<PDFDocumentProxy> {
  const m = await pdfjs(); const copy = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0)); return m.getDocument({ data: copy, password }).promise;
}
export async function renderPage(pdf: PDFDocumentProxy, n: number, scale: number, canvas?: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const page = await pdf.getPage(n); const vp = page.getViewport({ scale }); const c = canvas ?? document.createElement("canvas"); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  const ctx = c.getContext("2d")!; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); await page.render({ canvasContext: ctx, viewport: vp }).promise; return c;
}
export const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
export const fmtSize = (n: number) => (n > 1048576 ? (n / 1048576).toFixed(2) + " MB" : (n / 1024).toFixed(0) + " KB");
/** "1-3, 5, 8-" → zero-based indices */
export function parseRanges(s: string, total: number): number[] | null {
  const out: number[] = []; for (const part of s.split(",").map(x => x.trim()).filter(Boolean)) { const m = /^(\d*)\s*-\s*(\d*)$/.exec(part); if (m) { const a = m[1] ? +m[1] : 1, b = m[2] ? +m[2] : total; if (a < 1 || b > total || a > b) return null; for (let i = a; i <= b; i++) out.push(i - 1); } else if (/^\d+$/.test(part)) { const n = +part; if (n < 1 || n > total) return null; out.push(n - 1); } else return null; }
  return out;
}
