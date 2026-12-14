export type Adj = { exposure: number; brightness: number; contrast: number; highlights: number; shadows: number; saturation: number; vibrance: number; temperature: number; tint: number; hue: number; fade: number; bw: number; sepia: number; sharpen: number; blur: number; vignette: number; grain: number };
export const ZERO: Adj = { exposure: 0, brightness: 0, contrast: 0, highlights: 0, shadows: 0, saturation: 0, vibrance: 0, temperature: 0, tint: 0, hue: 0, fade: 0, bw: 0, sepia: 0, sharpen: 0, blur: 0, vignette: 0, grain: 0 };
export const isNeutral = (a: Adj) => (Object.keys(ZERO) as (keyof Adj)[]).every(k => a[k] === ZERO[k]);
export const SLIDERS: { group: string; items: { k: keyof Adj; label: string; min: number; max: number }[] }[] = [
  { group: "Light", items: [{ k: "exposure", label: "Exposure", min: -100, max: 100 }, { k: "brightness", label: "Brightness", min: -100, max: 100 }, { k: "contrast", label: "Contrast", min: -100, max: 100 }, { k: "highlights", label: "Highlights", min: -100, max: 100 }, { k: "shadows", label: "Shadows", min: -100, max: 100 }, { k: "fade", label: "Fade", min: 0, max: 100 }] },
  { group: "Colour", items: [{ k: "temperature", label: "Temperature", min: -100, max: 100 }, { k: "tint", label: "Tint", min: -100, max: 100 }, { k: "saturation", label: "Saturation", min: -100, max: 100 }, { k: "vibrance", label: "Vibrance", min: -100, max: 100 }, { k: "hue", label: "Hue shift", min: -100, max: 100 }, { k: "bw", label: "Black & white", min: 0, max: 100 }, { k: "sepia", label: "Sepia", min: 0, max: 100 }] },
  { group: "Detail & effects", items: [{ k: "sharpen", label: "Sharpen", min: 0, max: 100 }, { k: "blur", label: "Blur", min: 0, max: 100 }, { k: "vignette", label: "Vignette", min: 0, max: 100 }, { k: "grain", label: "Film grain", min: 0, max: 100 }] },
];
export const PRESETS: { name: string; adj: Partial<Adj> }[] = [
  { name: "Original", adj: {} }, { name: "Vivid", adj: { contrast: 14, saturation: 28, vibrance: 20, sharpen: 20 } }, { name: "Warm", adj: { temperature: 32, tint: 6, saturation: 8, contrast: 6 } }, { name: "Cool", adj: { temperature: -30, tint: -4, saturation: 6 } },
  { name: "Mono", adj: { bw: 100, contrast: 12 } }, { name: "Noir", adj: { bw: 100, contrast: 45, shadows: -20, vignette: 45 } }, { name: "Vintage", adj: { sepia: 35, fade: 28, contrast: -8, vignette: 28, grain: 22, temperature: 12 } }, { name: "Matte", adj: { fade: 45, contrast: -12, saturation: -10 } },
  { name: "Dramatic", adj: { contrast: 38, highlights: -30, shadows: 25, saturation: -8, vignette: 30, sharpen: 25 } }, { name: "Soft glow", adj: { brightness: 8, contrast: -14, blur: 6, saturation: 6, highlights: -10 } }, { name: "Golden hour", adj: { temperature: 45, exposure: 8, saturation: 14, vignette: 20, tint: 5 } }, { name: "Fresh", adj: { brightness: 6, vibrance: 35, temperature: -8, contrast: 8 } },
];

function boxBlurPass(src: Uint8ClampedArray, dst: Uint8ClampedArray, w: number, h: number, r: number, horizontal: boolean) {
  const len = horizontal ? w : h, lines = horizontal ? h : w, step = horizontal ? 4 : w * 4, lineStep = horizontal ? w * 4 : 4; const div = 2 * r + 1;
  for (let l = 0; l < lines; l++) { const base = l * lineStep;
    for (let c = 0; c < 4; c++) { let sum = 0; for (let i = -r; i <= r; i++) sum += src[base + Math.min(len - 1, Math.max(0, i)) * step + c];
      for (let i = 0; i < len; i++) { dst[base + i * step + c] = sum / div; const add = Math.min(len - 1, i + r + 1), sub = Math.max(0, i - r); sum += src[base + add * step + c] - src[base + sub * step + c]; } } }
}
export function boxBlur(data: Uint8ClampedArray, w: number, h: number, radius: number, passes = 3) {
  const r = Math.max(1, Math.round(radius)); const tmp = new Uint8ClampedArray(data.length);
  for (let p = 0; p < passes; p++) { boxBlurPass(data, tmp, w, h, r, true); boxBlurPass(tmp, data, w, h, r, false); }
}

/** Mutates ImageData in place. `scale` = preview/full-resolution ratio so radii look the same at every size. */
export function applyAdjustments(img: ImageData, a: Adj, scale = 1) {
  const d = img.data, w = img.width, h = img.height;
  const colour = a.exposure || a.brightness || a.contrast || a.highlights || a.shadows || a.saturation || a.vibrance || a.temperature || a.tint || a.hue || a.fade || a.bw || a.sepia;
  if (colour) {
    const mult = 2 ** (a.exposure / 60), add = a.brightness * 1.6, cf = a.contrast ? (259 * (a.contrast * 2.2 + 255)) / (255 * (259 - a.contrast * 2.2)) : 1;
    const sat = 1 + a.saturation / 100, hueRad = (a.hue * 1.8 * Math.PI) / 180, cosH = Math.cos(hueRad), sinH = Math.sin(hueRad), tmp = a.temperature * 0.55, tnt = a.tint * 0.45;
    const m = hueRad ? [0.213 + cosH * 0.787 - sinH * 0.213, 0.715 - cosH * 0.715 - sinH * 0.715, 0.072 - cosH * 0.072 + sinH * 0.928, 0.213 - cosH * 0.213 + sinH * 0.143, 0.715 + cosH * 0.285 + sinH * 0.14, 0.072 - cosH * 0.072 - sinH * 0.283, 0.213 - cosH * 0.213 - sinH * 0.787, 0.715 - cosH * 0.715 + sinH * 0.715, 0.072 + cosH * 0.928 + sinH * 0.072] : null;
    const bw = a.bw / 100, sp = a.sepia / 100, fade = a.fade / 100;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], b = d[i + 2];
      if (a.exposure) { r *= mult; g *= mult; b *= mult; }
      if (add) { r += add; g += add; b += add; }
      if (a.contrast) { r = cf * (r - 128) + 128; g = cf * (g - 128) + 128; b = cf * (b - 128) + 128; }
      if (a.highlights || a.shadows) { const l = Math.min(1, Math.max(0, (0.299 * r + 0.587 * g + 0.114 * b) / 255)); const dl = (a.shadows / 100) * (1 - l) * (1 - l) * 90 + (a.highlights / 100) * l * l * 90; r += dl; g += dl; b += dl; }
      if (tmp) { r += tmp; b -= tmp; } if (tnt) { g -= tnt; r += tnt * 0.3; b += tnt * 0.3; }
      if (m) { const nr = m[0] * r + m[1] * g + m[2] * b, ng = m[3] * r + m[4] * g + m[5] * b, nb = m[6] * r + m[7] * g + m[8] * b; r = nr; g = ng; b = nb; }
      if (a.saturation || a.vibrance) { const gr = 0.299 * r + 0.587 * g + 0.114 * b; let s = sat; if (a.vibrance) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); s *= 1 + (a.vibrance / 100) * (1 - (mx - mn) / 255); } r = gr + (r - gr) * s; g = gr + (g - gr) * s; b = gr + (b - gr) * s; }
      if (bw) { const gr = 0.299 * r + 0.587 * g + 0.114 * b; r += (gr - r) * bw; g += (gr - g) * bw; b += (gr - b) * bw; }
      if (sp) { const nr = 0.393 * r + 0.769 * g + 0.189 * b, ng = 0.349 * r + 0.686 * g + 0.168 * b, nb = 0.272 * r + 0.534 * g + 0.131 * b; r += (nr - r) * sp; g += (ng - g) * sp; b += (nb - b) * sp; }
      if (fade) { r = r * (1 - fade * 0.22) + fade * 30; g = g * (1 - fade * 0.22) + fade * 30; b = b * (1 - fade * 0.22) + fade * 30; }
      d[i] = r < 0 ? 0 : r > 255 ? 255 : r; d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g; d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
  }
  if (a.blur > 0) boxBlur(d, w, h, (a.blur / 100) * 14 * scale + 0.5);
  if (a.sharpen > 0) { const blur = new Uint8ClampedArray(d); boxBlur(blur, w, h, Math.max(1, 1.5 * scale), 2); const k = (a.sharpen / 100) * 1.8; for (let i = 0; i < d.length; i += 4) { d[i] += (d[i] - blur[i]) * k; d[i + 1] += (d[i + 1] - blur[i + 1]) * k; d[i + 2] += (d[i + 2] - blur[i + 2]) * k; } }
  if (a.vignette > 0) { const cx = w / 2, cy = h / 2, md = Math.hypot(cx, cy), k = a.vignette / 100; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = Math.hypot(x - cx, y - cy) / md; const f = 1 - k * Math.max(0, t - 0.35) ** 2 * 2.6; const i = (y * w + x) * 4; d[i] *= f; d[i + 1] *= f; d[i + 2] *= f; } }
  if (a.grain > 0) { const k = a.grain * 0.55; let seed = 1337; for (let i = 0; i < d.length; i += 4) { seed = (seed * 16807) % 2147483647; const n = ((seed / 2147483647) - 0.5) * k; d[i] += n; d[i + 1] += n; d[i + 2] += n; } }
}

export function histogram(img: ImageData): number[] { const h = new Array(256).fill(0); const d = img.data; for (let i = 0; i < d.length; i += 16) h[Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])]++; return h; }
/** Auto-enhance: stretch the 0.5–99.5 percentile and gently lift shadows. */
export function autoAdjust(img: ImageData): Partial<Adj> {
  const h = histogram(img); const tot = h.reduce((s, v) => s + v, 0); let lo = 0, hi = 255, acc = 0;
  for (let i = 0; i < 256; i++) { acc += h[i]; if (acc >= tot * 0.005) { lo = i; break; } } acc = 0; for (let i = 255; i >= 0; i--) { acc += h[i]; if (acc >= tot * 0.005) { hi = i; break; } }
  const mean = h.reduce((s, v, i) => s + v * i, 0) / tot; const range = Math.max(40, hi - lo);
  return { contrast: Math.round(Math.min(40, Math.max(0, (255 / range - 1) * 45))), brightness: Math.round(Math.max(-25, Math.min(25, (128 - mean) * 0.18))), shadows: mean < 110 ? 22 : 8, vibrance: 18, sharpen: 12 };
}
