# DocuFree — updated

Free, privacy-first document tools. Everything runs **in the browser** except the optional video downloader.

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start
```

## What's new

| Area | Tool | Route |
|---|---|---|
| Business | **Invoice generator** — rebuilt to match your reference PDF (`Invoice_Hum_TV_2_75000.pdf`); every label, column, section, colour, font, currency, tax/discount, amount-in-words (Lakh/Crore aware), logos, custom header fields, 4 templates, live preview | `/tools/invoice-generator` |
| Create | **Excel editor** — formulas (35 functions), cross-sheet refs, click-to-reference, fill down, sort, formatting, charts, `.xlsx`/`.csv` import & export | `/tools/excel-editor` |
| Create | **Word editor** — rich text, tables with **live formulas** (`=SUM(ABOVE)`, `=B2*C2`…), images, `.docx` open/save, PDF via print | `/tools/word-editor` |
| Create | **Presentation maker** — 8 themes + custom colours/fonts (theme-aware, so recolouring is instant), 8 layouts, drag/resize, notes, present mode, `.pptx` import/export | `/tools/presentation-maker` |
| Images | **Bulk background remover** — on-device AI + solid-colour engine, ZIP download | `/tools/background-remover` |
| Images | **Photo editor** — 17 adjustments, 12 filters, crop/straighten/rotate, text, drawing, resize, export | `/tools/image-editor` |
| Cards | **Wedding / Nikah / Mehndi / Walima cards** and **event invitation cards** — 12 designs, 12 palettes + custom colours, 10 font pairs, Urdu/Arabic (RTL), print-ready PNG/PDF | `/tools/wedding-card-maker`, `/tools/invitation-card-maker` |
| Scan | **Document scanner** — camera or photos, auto edge detection, perspective fix, shadow removal, multi-page PDF, OCR | `/tools/document-scanner` |
| Video | **Social video downloader** (Instagram / Facebook / X) — server-side | `/tools/video-downloader` |
| PDF | Edit/Sign/Redact, Split, Organize, Rotate, Delete, Extract, Compress, Watermark + page numbers, PDF→JPG, JPG→PDF, PDF→Word (text), Image→Text | see home page |

The home page is now a searchable, filterable tool grid driven by `lib/tools.ts` — add a tool by adding one entry.

Fixes to the starter: added the missing `@/*` path alias (`tsconfig.json`) and created the two routes the old home page linked to but never existed (`/tools/split-pdf`, `/tools/image-to-pdf`). `next.config.ts` now stubs Node built-ins for the browser bundle (needed by pptxgenjs).

## ⚠️ Read before deploying

1. **Video downloader needs `yt-dlp` on the server** and cannot run on Vercel/Netlify/serverless. Use the included `Dockerfile` (any VPS, Fly.io, Railway, Render…) or install `yt-dlp` yourself. Env vars: `YTDLP_PATH`, `YTDLP_COOKIES` (optional cookies file). Only **public** posts work; Instagram frequently blocks server IPs and may need cookies. Keep `yt-dlp` updated (`yt-dlp -U`) — extractors break often. The API is locked to Instagram/Facebook/X hosts, uses no shell, and is rate-limited (12/min per IP). Downloading may violate the platforms' terms or copyright — the UI asks users to confirm permission; consider your own legal review.
2. **Licence — background remover.** `@imgly/background-removal` is **AGPL-3.0** (commercial licence available from IMG.LY). If you serve this site publicly, AGPL obliges you to offer your site's source code. Either buy the commercial licence, accept AGPL, or swap the engine: the AI call is isolated in `lib/bgRemove.ts → removeBgAI()`. The "Solid colour" engine has no such dependency.
3. **Third-party downloads at runtime (need internet):** Google Fonts (cards, site), AI background model (IMG.LY CDN, ~40–80 MB, cached), Tesseract OCR language data (jsDelivr, 10–25 MB per language). Self-host them if you need offline/air-gapped use.

## Honest limitations
- **PDF→Word** extracts text/headings only (no layout/tables/images). **Import .pptx** keeps text boxes, pictures and solid backgrounds, not charts/SmartArt/animations. **Word import** uses mammoth (good for text/tables/images, not complex layouts). Legacy `.doc/.xls/.ppt` are not supported.
- **Scanner:** edge detection works best on a paper-vs-background contrast; otherwise drag the corners (always possible). It's classical image processing — not ML — so results on very busy backgrounds vary.
- **Compress PDF** at Medium–Extreme re-draws pages as images (text no longer selectable); "Light" keeps text but saves little.
- **Redaction** flattens redacted pages to images so hidden text is truly removed.
- Not built: AI chat/summaries/translation of PDFs (need a paid AI backend), PDF password protect/unlock, cloud sync.
- Invoice/PDF text uses built-in Latin fonts; Urdu/Arabic text isn't supported in invoice PDFs (cards and the PDF editor handle it by rendering text as images).

## Structure
```
app/tools/*            one folder per tool (thin page.tsx)
components/tools/*     tool UIs (client components)
lib/                   engines: formula.ts, sheet.ts, invoice.ts, slides.ts, scanner.ts, cards.ts, imageProcessing.ts, docxExport.ts…
app/api/video/*        server routes for the downloader
```
# docsweb
