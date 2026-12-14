import { canvasToBlob, loadImage } from "./download";

export type Progress = (p: number, label: string) => void;

/** AI engine (runs fully in the browser; model files are downloaded once and cached). */
export async function removeBgAI(file: Blob, quality: "fast" | "best", onProgress?: Progress): Promise<Blob> {
  const { removeBackground } = await import("@imgly/background-removal");
  return removeBackground(file, { model: quality === "best" ? "isnet" : "isnet_fp16", output: { format: "image/png" },
    progress: (key: string, cur: number, total: number) => { if (total) onProgress?.(cur / total, key.startsWith("fetch") ? "Downloading AI model (first time only)…" : "Removing background…"); } });
}

/** Licence-clean engine for solid / near-solid backgrounds: edge-seeded flood fill with soft edges. */
export async function removeBgSolid(file: Blob, tolerance: number, feather: number, picked?: [number, number, number]): Promise<Blob> {
  const url = URL.createObjectURL(file); const img = await loadImage(url); URL.revokeObjectURL(url);
  const max = 3000; const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); const w = Math.round(img.naturalWidth * s), h = Math.round(img.naturalHeight * s);
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(img, 0, 0, w, h);
  const id = x.getImageData(0, 0, w, h); const d = id.data;
  // background colour = median of border pixels unless picked
  let bg = picked; if (!bg) { const r: number[] = [], g: number[] = [], b: number[] = []; const push = (i: number) => { r.push(d[i]); g.push(d[i + 1]); b.push(d[i + 2]); };
    for (let i = 0; i < w; i += 3) { push(i * 4); push(((h - 1) * w + i) * 4); } for (let j = 0; j < h; j += 3) { push(j * w * 4); push((j * w + w - 1) * 4); }
    const med = (a: number[]) => a.sort((p, q) => p - q)[a.length >> 1]; bg = [med(r), med(g), med(b)]; }
  const dist = (i: number) => Math.hypot(d[i] - bg![0], d[i + 1] - bg![1], d[i + 2] - bg![2]);
  const tol = tolerance * 4.4; const mask = new Uint8Array(w * h); const stack: number[] = [];
  const seed = (p: number) => { if (!mask[p] && dist(p * 4) <= tol) { mask[p] = 1; stack.push(p); } };
  for (let i = 0; i < w; i++) { seed(i); seed((h - 1) * w + i); } for (let j = 0; j < h; j++) { seed(j * w); seed(j * w + w - 1); }
  while (stack.length) { const p = stack.pop()!; const px = p % w; if (px > 0) seed(p - 1); if (px < w - 1) seed(p + 1); if (p >= w) seed(p - w); if (p < w * (h - 1)) seed(p + w); }
  // alpha with feathering: blur the mask and apply
  let alpha = new Float32Array(w * h); for (let i = 0; i < alpha.length; i++) alpha[i] = mask[i] ? 0 : 1;
  for (let pass = 0; pass < Math.round(feather); pass++) { const nx = new Float32Array(alpha.length); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const p = j * w + i; nx[p] = (alpha[p] * 4 + alpha[p - 1] + alpha[p + 1] + alpha[p - w] + alpha[p + w]) / 8; } alpha = nx; }
  for (let i = 0; i < alpha.length; i++) d[i * 4 + 3] = Math.round(alpha[i] * d[i * 4 + 3]);
  x.putImageData(id, 0, 0); return canvasToBlob(c, "image/png");
}

export type Backdrop = { kind: "transparent" } | { kind: "color"; color: string } ;
export async function composeResult(cut: Blob, backdrop: Backdrop, format: "png" | "jpg" | "webp", quality = 0.92): Promise<Blob> {
  const url = URL.createObjectURL(cut); const img = await loadImage(url); URL.revokeObjectURL(url);
  const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext("2d")!;
  if (backdrop.kind === "color" || format === "jpg") { x.fillStyle = backdrop.kind === "color" ? backdrop.color : "#ffffff"; x.fillRect(0, 0, c.width, c.height); }
  x.drawImage(img, 0, 0); return canvasToBlob(c, format === "jpg" ? "image/jpeg" : format === "webp" ? "image/webp" : "image/png", quality);
}
