"use client";
import { useEffect, useRef, useState } from "react";
import { openPdf, renderPage } from "@/lib/pdf";

/** Renders PDF bytes to <canvas> pages with PDF.js — works in every browser (no built-in PDF viewer needed, unlike <iframe>). */
export default function PdfPreview({ data }: { data: ArrayBuffer | null }) {
  const host = useRef<HTMLDivElement>(null); const token = useRef(0); const [pages, setPages] = useState(0); const [err, setErr] = useState(false);
  useEffect(() => {
    if (!data) return; const my = ++token.current; let pdf: Awaited<ReturnType<typeof openPdf>> | null = null;
    (async () => {
      try { pdf = await openPdf(data); if (my !== token.current) return; const el = host.current!; const w = Math.max(280, el.clientWidth - 2); const dpr = Math.min(2, window.devicePixelRatio || 1);
        const canvases: HTMLCanvasElement[] = [];
        for (let i = 1; i <= pdf.numPages; i++) { const p = await pdf.getPage(i); const base = p.getViewport({ scale: 1 }); const c = await renderPage(pdf, i, (w / base.width) * dpr); c.style.width = "100%"; c.style.height = "auto"; canvases.push(c); if (my !== token.current) return; }
        if (my !== token.current) return; el.replaceChildren(...canvases.map(c => { const d = document.createElement("div"); d.className = "pp-page"; d.appendChild(c); return d; })); setPages(pdf.numPages); setErr(false);
      } catch (e) { if (my === token.current) { console.error(e); setErr(true); } } finally { if (my !== token.current) pdf?.destroy(); }
    })();
    return () => { /* a newer render supersedes this one via the token */ };
  }, [data]);
  return <div className="pp"><div ref={host} className="pp-host">{!data && <p className="privacy-note">Building preview…</p>}</div>{err && <p className="error-msg">Couldn’t render the preview — Download PDF still works.</p>}{pages > 1 && <p className="privacy-note">{pages} pages</p>}</div>;
}
