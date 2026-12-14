import { boxBlur } from "./imageProcessing";
export type Pt = { x: number; y: number };
export type Quad = [Pt, Pt, Pt, Pt]; // TL, TR, BR, BL
export type Filter = "original" | "magic" | "color" | "gray" | "bw" | "lighten";

const lumArr = (d: Uint8ClampedArray, n: number) => { const g = new Uint8ClampedArray(n); for (let i = 0; i < n; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8; return g; };
function otsu(g: Uint8ClampedArray): number { const h = new Array(256).fill(0); g.forEach(v => h[v]++); const tot = g.length; let sum = 0; for (let i = 0; i < 256; i++) sum += i * h[i]; let sB = 0, wB = 0, best = 0, th = 127; for (let t = 0; t < 256; t++) { wB += h[t]; if (!wB) continue; const wF = tot - wB; if (!wF) break; sB += t * h[t]; const mB = sB / wB, mF = (sum - sB) / wF; const v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; th = t; } } return th; }
const area = (q: Pt[]) => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a.x * b.y - b.x * a.y; } return Math.abs(s) / 2; };
export const defaultQuad = (w: number, h: number, inset = 0.04): Quad => [{ x: w * inset, y: h * inset }, { x: w * (1 - inset), y: h * inset }, { x: w * (1 - inset), y: h * (1 - inset) }, { x: w * inset, y: h * (1 - inset) }];

/** Finds the largest paper-like quadrilateral. `img` should already be downscaled (~400-600px). */
export function detectQuad(img: ImageData): { quad: Quad; confidence: number } | null {
  const w = img.width, h = img.height, n = w * h; const rgba = new Uint8ClampedArray(img.data); boxBlur(rgba, w, h, 2, 2); const g = lumArr(rgba, n); const th = otsu(g);
  let best: { quad: Quad; score: number; conf: number } | null = null;
  for (const bright of [true, false]) {
    const mask = new Uint8Array(n); for (let i = 0; i < n; i++) mask[i] = (g[i] > th) === bright ? 1 : 0;
    const seen = new Uint8Array(n); const stack: number[] = [];
    for (let s = 0; s < n; s++) {
      if (!mask[s] || seen[s]) continue; let cnt = 0, border = 0, minS = 1e9, maxS = -1e9, minD = 1e9, maxD = -1e9; let tl = 0, br = 0, tr = 0, bl = 0; seen[s] = 1; stack.push(s);
      while (stack.length) { const p = stack.pop()!; const x = p % w, y = (p / w) | 0; cnt++; if (x === 0 || y === 0 || x === w - 1 || y === h - 1) border++; const sm = x + y, df = x - y;
        if (sm < minS) { minS = sm; tl = p; } if (sm > maxS) { maxS = sm; br = p; } if (df > maxD) { maxD = df; tr = p; } if (df < minD) { minD = df; bl = p; }
        if (x > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack.push(p - 1); } if (x < w - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack.push(p + 1); } if (y > 0 && mask[p - w] && !seen[p - w]) { seen[p - w] = 1; stack.push(p - w); } if (y < h - 1 && mask[p + w] && !seen[p + w]) { seen[p + w] = 1; stack.push(p + w); } }
      const frac = cnt / n; if (frac < 0.1 || frac > 0.97) continue; if (border > 2 * (w + h) * 0.55) continue; // looks like the background
      const pt = (p: number): Pt => ({ x: p % w, y: (p / w) | 0 }); const quad: Quad = [pt(tl), pt(tr), pt(br), pt(bl)]; const qa = area(quad); if (qa < 1) continue; const rect = cnt / qa; if (rect < 0.72 || rect > 1.12) continue;
      const score = Math.min(1, rect) * Math.sqrt(frac) * (1 - 0.35 * (border / (2 * (w + h)))); if (!best || score > best.score) best = { quad, score, conf: Math.min(1, rect) };
    }
  }
  return best ? { quad: best.quad, confidence: best.conf } : null;
}

function solve(A: number[][], b: number[]): number[] { const n = b.length; for (let i = 0; i < n; i++) { let m = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r; [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]]; for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } } const x = new Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; } return x; }
export const quadSize = (q: Quad, max = 2400) => { const d = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y); let w = Math.max(d(q[0], q[1]), d(q[3], q[2])), h = Math.max(d(q[0], q[3]), d(q[1], q[2])); const k = Math.min(1, max / Math.max(w, h)); return { w: Math.max(2, Math.round(w * k)), h: Math.max(2, Math.round(h * k)) }; };

/** Perspective-correct the quad region of `src` into a W×H image (bilinear sampling). */
export function warpQuad(src: ImageData, q: Quad, W: number, H: number): ImageData {
  // homography H mapping dest (u,v) -> source (x,y)
  const dst = [[0, 0], [W, 0], [W, H], [0, H]]; const A: number[][] = [], b: number[] = [];
  for (let i = 0; i < 4; i++) { const [u, v] = dst[i], { x, y } = q[i]; A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x); A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y); }
  const [a, bb, c, d, e, f, g, hh] = solve(A, b); const out = new ImageData(W, H); const s = src.data, o = out.data, sw = src.width, sh = src.height;
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const den = g * u + hh * v + 1; const x = (a * u + bb * v + c) / den, y = (d * u + e * v + f) / den; const o4 = (v * W + u) * 4;
    if (x < 0 || y < 0 || x > sw - 1 || y > sh - 1) { o[o4] = o[o4 + 1] = o[o4 + 2] = 255; o[o4 + 3] = 255; continue; } const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0; const i00 = (y0 * sw + x0) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4; const x1 = x0 + 1 < sw, y1 = y0 + 1 < sh;
    for (let k = 0; k < 3; k++) { const p00 = s[i00 + k], p10 = x1 ? s[i10 + k] : p00, p01 = y1 ? s[i01 + k] : p00, p11 = x1 && y1 ? s[i11 + k] : p00; o[o4 + k] = p00 * (1 - fx) * (1 - fy) + p10 * fx * (1 - fy) + p01 * (1 - fx) * fy + p11 * fx * fy; } o[o4 + 3] = 255; }
  return out;
}

/** Estimate the paper's illumination (low-frequency) per channel. */
function background(img: ImageData): Uint8ClampedArray {
  const w = img.width, h = img.height; const k = Math.max(1, Math.round(Math.max(w, h) / 160)); const sw = Math.ceil(w / k), sh = Math.ceil(h / k); const sm = new Uint8ClampedArray(sw * sh * 4);
  // max-ish downsample (paper is brighter than ink): take the 85th percentile of each block via mean of top values
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) for (let c = 0; c < 3; c++) { let mx = 0, sum = 0, cnt = 0; for (let yy = y * k; yy < Math.min(h, y * k + k); yy += 2) for (let xx = x * k; xx < Math.min(w, x * k + k); xx += 2) { const v = img.data[(yy * w + xx) * 4 + c]; sum += v; cnt++; if (v > mx) mx = v; } sm[(y * sw + x) * 4 + c] = mx * 0.65 + (sum / cnt) * 0.35; sm[(y * sw + x) * 4 + 3] = 255; }
  boxBlur(sm, sw, sh, 3, 3);
  const out = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) { const fy = Math.min(sh - 1, y / k), y0 = fy | 0, y1 = Math.min(sh - 1, y0 + 1), ty = fy - y0; for (let x = 0; x < w; x++) { const fx = Math.min(sw - 1, x / k), x0 = fx | 0, x1 = Math.min(sw - 1, x0 + 1), tx = fx - x0; for (let c = 0; c < 3; c++) { const v = sm[(y0 * sw + x0) * 4 + c] * (1 - tx) * (1 - ty) + sm[(y0 * sw + x1) * 4 + c] * tx * (1 - ty) + sm[(y1 * sw + x0) * 4 + c] * (1 - tx) * ty + sm[(y1 * sw + x1) * 4 + c] * tx * ty; out[(y * w + x) * 4 + c] = v; } } }
  return out;
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function enhance(img: ImageData, filter: Filter, brightness = 0, contrast = 0): ImageData {
  const out = new ImageData(new Uint8ClampedArray(img.data), img.width, img.height); const d = out.data; const n = img.width * img.height;
  const bAdd = brightness * 1.5, cf = contrast ? (259 * (contrast * 2.2 + 255)) / (255 * (259 - contrast * 2.2)) : 1; const post = (v: number) => { v += bAdd; if (contrast) v = cf * (v - 128) + 128; return v < 0 ? 0 : v > 255 ? 255 : v; };
  if (filter === "original") { if (brightness || contrast) for (let i = 0; i < n * 4; i += 4) { d[i] = post(d[i]); d[i + 1] = post(d[i + 1]); d[i + 2] = post(d[i + 2]); } return out; }
  if (filter === "lighten") { for (let i = 0; i < n * 4; i += 4) for (let c = 0; c < 3; c++) d[i + c] = post(255 * Math.pow(d[i + c] / 255, 0.72) * 1.04); return out; }
  const bg = background(img);
  for (let i = 0; i < n * 4; i += 4) {
    const nr = Math.min(1.1, d[i] / Math.max(24, bg[i])), ng = Math.min(1.1, d[i + 1] / Math.max(24, bg[i + 1])), nb = Math.min(1.1, d[i + 2] / Math.max(24, bg[i + 2])); const lum = 0.299 * nr + 0.587 * ng + 0.114 * nb;
    if (filter === "bw") { const v = smooth(0.52, 0.8, lum) * 255; d[i] = d[i + 1] = d[i + 2] = post(v); }
    else if (filter === "gray") { const v = 255 * Math.min(1, Math.pow(Math.min(1, lum * 1.04), 1.5)); d[i] = d[i + 1] = d[i + 2] = post(v); }
    else { // magic / color: keep colour, flatten paper to white, deepen ink
      const k = filter === "magic" ? 1.7 : 1.35; const f = (v: number) => 255 * Math.min(1, Math.pow(Math.min(1, v * 1.03), k)); const L = f(lum); const sat = filter === "magic" ? 1.25 : 1.1;
      d[i] = post(L + (f(nr) - L) * sat); d[i + 1] = post(L + (f(ng) - L) * sat); d[i + 2] = post(L + (f(nb) - L) * sat); }
  }
  return out;
}
