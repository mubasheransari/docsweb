import { jsPDF } from "jspdf";
import { CURRENCIES } from "./currencies";
import { amountInWords, defaultSystem, WordsSystem } from "./words";

export type Line = { id: string; label: string; value: string };
export type Party = { heading: string; name: string; logo: string; lines: Line[] };
export type Item = { id: string; title: string; details: string; qty: number; rate: number; discount: number; amount: number; taxable: boolean };
export type Invoice = {
  template: "professional" | "minimal" | "band" | "bold"; accent: string; font: "helvetica" | "times" | "courier"; paper: "a4" | "letter";
  title: string; subtitle: string; number: string; date: string; due: string; po: string; currency: string;
  meta: { due: boolean; po: boolean; currency: boolean; currencyInHeader: boolean };
  extra: Line[];
  from: Party; to: Party;
  amountMode: "direct" | "calc";
  col: { qty: boolean; rate: boolean; discount: boolean; details: boolean };
  items: Item[];
  taxLabel: string; taxRate: number; discountType: "percent" | "fixed"; discountValue: number; shipping: number; paid: number;
  show: { discount: boolean; tax: boolean; shipping: boolean; paid: boolean; words: boolean; signatureLine: boolean };
  wordsSystem: "auto" | WordsSystem; currencyStyle: "code" | "symbol";
  payment: string; notes: string; terms: string; signatureText: string; signatureImg: string; footer: string;
  labels: Record<string, string>;
};

export const DEFAULT_LABELS: Record<string, string> = {
  number: "Invoice No.", date: "Invoice Date", due: "Due Date", po: "PO No.", currency: "Currency", desc: "DESCRIPTION", qty: "QTY", rate: "RATE", discount: "DISC.", amount: "AMOUNT",
  subtotal: "Subtotal", discountTotal: "Discount", shipping: "Shipping", paid: "Amount paid", net: "NET PAYMENT", words: "AMOUNT IN WORDS", payment: "PAYMENT DETAILS", notes: "NOTES", terms: "TERMS & CONDITIONS", signature: "Authorized Signature",
};
export const uid = () => Math.random().toString(36).slice(2, 9);
export const today = () => new Date().toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => { const x = new Date((d || today()) + "T00:00:00"); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
export const line = (label = "", value = ""): Line => ({ id: uid(), label, value });
export const blankItem = (): Item => ({ id: uid(), title: "", details: "", qty: 1, rate: 0, discount: 0, amount: 0, taxable: true });

export function newInvoice(): Invoice {
  return {
    template: "professional", accent: "#0b3a8f", font: "helvetica", paper: "a4",
    title: "INVOICE", subtitle: "Services Invoice", number: "INV-0001", date: today(), due: addDays(today(), 14), po: "", currency: "USD",
    meta: { due: false, po: false, currency: true, currencyInHeader: true }, extra: [],
    from: { heading: "FROM", name: "", logo: "", lines: [line("Name", "Your Name"), line("Phone", "+00 000 0000000")] },
    to: { heading: "BILL TO", name: "Client Name", logo: "", lines: [line("", "Client Company Ltd"), line("", "City, Country")] },
    amountMode: "direct", col: { qty: true, rate: false, discount: false, details: true },
    items: [{ ...blankItem(), title: "Service description", details: "Detail line one\nDetail line two", qty: 1, amount: 100 }],
    taxLabel: "Tax", taxRate: 0, discountType: "percent", discountValue: 0, shipping: 0, paid: 0,
    show: { discount: false, tax: false, shipping: false, paid: false, words: true, signatureLine: true },
    wordsSystem: "auto", currencyStyle: "code", payment: "", notes: "", terms: "", signatureText: "", signatureImg: "", footer: "Thank you for your business.", labels: { ...DEFAULT_LABELS },
  };
}
/** The exact example the customer supplied, for one-click demo. */
export function exampleInvoice(): Invoice {
  const b = newInvoice();
  return { ...b, subtitle: "Makeup & Hair Styling Services", number: "INV-2026-002", date: "2026-11-29", currency: "PKR", wordsSystem: "auto",
    from: { ...b.from, lines: [line("Name", "Ali Raza"), line("Phone", "+92 345 2531255")] },
    to: { heading: "BILL TO", name: "Hum TV", logo: "", lines: [line("", "Hum Network Limited"), line("", "Karachi, Pakistan")] },
    labels: { ...DEFAULT_LABELS, qty: "DAYS" },
    items: [{ ...blankItem(), title: "Makeup & Hair Styling", details: "Celebrity: Ahad Raza Mir\nEvent: Netflix Event & Interview\nDates: 24, 25 & 26 November 2026", qty: 3, amount: 75000 }] };
}

export function totals(inv: Invoice) {
  const lines = inv.items.map(i => {
    const amount = inv.amountMode === "direct" ? Math.max(0, i.amount) : Math.max(0, i.qty) * Math.max(0, i.rate) * (1 - Math.min(100, Math.max(0, inv.col.discount ? i.discount : 0)) / 100);
    return { amount, taxable: i.taxable };
  });
  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const discount = inv.show.discount ? Math.min(subtotal, inv.discountType === "percent" ? subtotal * Math.max(0, inv.discountValue) / 100 : Math.max(0, inv.discountValue)) : 0;
  const ratio = subtotal ? (subtotal - discount) / subtotal : 1;
  const tax = inv.show.tax ? lines.reduce((s, l) => s + (l.taxable ? l.amount : 0), 0) * ratio * Math.max(0, inv.taxRate) / 100 : 0;
  const shipping = inv.show.shipping ? Math.max(0, inv.shipping) : 0;
  const total = subtotal - discount + tax + shipping; const paid = inv.show.paid ? Math.max(0, inv.paid) : 0;
  return { lines, subtotal, discount, tax, shipping, total, paid, balance: total - paid };
}

const hex = (h: string): [number, number, number] => { const m = /^#?([0-9a-f]{6})$/i.exec(h); const n = parseInt(m ? m[1] : "0b3a8f", 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (c: [number, number, number], a: number): [number, number, number] => c.map(v => Math.round(v + (255 - v) * a)) as [number, number, number];
export const fmtDate = (s: string) => { if (!s) return ""; const d = new Date(s + "T00:00:00"); return isNaN(+d) ? s : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }); };
export const plain = (n: number, code: string) => { const dec = code === "JPY" ? 0 : 2; return n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }); };
export const withCurrency = (n: number, inv: Invoice) => {
  if (inv.currencyStyle === "symbol") { const c = CURRENCIES.find(x => x.code === inv.currency); return (n < 0 ? "-" : "") + (c?.symbol ?? inv.currency + " ") + plain(Math.abs(n), inv.currency); }
  return `${inv.currency} ${plain(n, inv.currency)}`;
};

const DARK: [number, number, number] = [31, 41, 55], GREY: [number, number, number] = [107, 114, 128], RULE: [number, number, number] = [209, 213, 219];

export function buildInvoicePdf(inv: Invoice): jsPDF {
  const T = totals(inv), L = inv.labels, acc = hex(inv.accent), tint = mix(acc, 0.93);
  const d = new jsPDF({ unit: "pt", format: inv.paper });
  const W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight(), M = 45, R = W - M, F = inv.font;
  const t = inv.template;
  const font = (size: number, style: "normal" | "bold" | "italic" = "normal", c: [number, number, number] = DARK) => { d.setFont(F, style); d.setFontSize(size); d.setTextColor(c[0], c[1], c[2]); };
  const wrap = (s: string, w: number) => (d.splitTextToSize(s || "", w) as string[]);
  const rule = (y: number, x1 = M, x2 = R, c = RULE, w = 0.75) => { d.setDrawColor(c[0], c[1], c[2]); d.setLineWidth(w); d.line(x1, y, x2, y); };
  const fill = (c: [number, number, number]) => d.setFillColor(c[0], c[1], c[2]);
  const hdrFilled = t !== "minimal"; const titleColor: [number, number, number] = t === "bold" ? [255, 255, 255] : t === "minimal" ? DARK : t === "band" ? acc : DARK;

  // ── Header ───────────────────────────────────────────────
  if (t === "professional") { fill(acc); d.rect(0, 0, W, 14, "F"); }
  if (t === "band") { fill(tint); d.rect(0, 0, W, 112, "F"); fill(acc); d.rect(0, 0, W, 5, "F"); }
  if (t === "bold") { fill(acc); d.rect(0, 0, W, 112, "F"); }
  font(30, "bold", titleColor); d.text(inv.title || "INVOICE", M, 75.4);
  font(10, "normal", t === "bold" ? [226, 232, 244] : GREY); if (inv.subtitle) d.text(inv.subtitle, M, 95.1);

  const meta: [string, string][] = [[L.number, inv.number], [L.date, fmtDate(inv.date)]];
  if (inv.meta.due) meta.push([L.due, fmtDate(inv.due)]); if (inv.meta.po && inv.po) meta.push([L.po, inv.po]);
  if (inv.meta.currency) meta.push([L.currency, inv.currency]);
  inv.extra.filter(e => e.label || e.value).forEach(e => meta.push([e.label, e.value]));
  const labelX = R - 110; let my = 62.1;
  meta.forEach(([k, v]) => { font(9, "normal", t === "bold" ? [226, 232, 244] : GREY); d.text(k, labelX, my, { align: "right" }); font(10, "bold", t === "bold" ? [255, 255, 255] : DARK); d.text(v, R, my, { align: "right" }); my += 16; });
  let y = Math.max(115, my + 4); if (t === "band" || t === "bold") y = Math.max(y, 130);
  if (t !== "band" && t !== "bold") rule(y);

  // ── Parties ──────────────────────────────────────────────
  const LOGO_W = 58, LOGO_H = 72; const top = y + 18; const px = (p: "from" | "to") => (p === "from" ? M : R - 232.7);
  const drawParty = (key: "from" | "to") => {
    const p = inv[key], x = px(key), colW = key === "from" ? 240 : 232;
    font(9, "bold", acc); d.text((p.heading || "").toUpperCase(), x, top + 7);
    let ty = top + 25; let tx = x;
    if (p.logo) { try { const pr = d.getImageProperties(p.logo); const s = Math.min(LOGO_W / pr.width, LOGO_H / pr.height); d.addImage(p.logo, pr.fileType, x, top + 16, pr.width * s, pr.height * s); tx = x + 70; ty = top + 35; } catch { /* bad image */ } }
    const tw = colW - (tx - x); let yy = ty;
    if (p.name) { font(11, "bold"); const nl = wrap(p.name, tw); d.text(nl, tx, yy); yy += nl.length * 14 + 2; }
    const lh = key === "from" ? 17 : 15;
    p.lines.filter(l => l.label || l.value).forEach(l => { font(10, "normal", key === "from" ? DARK : GREY); const txt = l.label && l.value ? `${l.label}: ${l.value}` : l.label || l.value; const ls = wrap(txt, tw); d.text(ls, tx, yy); yy += ls.length * (lh - (key === "from" ? 3 : 1)) + (key === "from" ? 3 : 1); });
    return Math.max(yy, p.logo ? top + 16 + LOGO_H : 0);
  };
  y = Math.max(drawParty("from"), drawParty("to")) + 33;

  // ── Items table ──────────────────────────────────────────
  const amtR = R - 10; const cols: { k: string; label: string; r: number }[] = []; let edge = amtR - 140;
  const colList: string[] = []; if (inv.col.qty) colList.push("qty"); if (inv.amountMode === "calc") { if (inv.col.rate) colList.push("rate"); if (inv.col.discount) colList.push("discount"); }
  [...colList].reverse().forEach((k, i) => { cols.unshift({ k, label: L[k], r: edge }); edge -= i === 0 && k === "qty" ? 0 : 0; edge -= k === "discount" ? 70 : 95; });
  const descW = (cols.length ? cols[0].r - 70 : amtR - 80) - (M + 10);
  const amtLabel = (L.amount || "AMOUNT") + (inv.meta.currencyInHeader ? ` (${inv.currency})` : "");
  const headH = 26.4;
  const drawHead = () => {
    if (hdrFilled) { fill(t === "bold" ? DARK : acc); d.rect(M, y, R - M, headH, "F"); } else { rule(y + headH, M, R, DARK, 1); }
    const hc: [number, number, number] = hdrFilled ? [255, 255, 255] : DARK; font(9.5, "bold", hc); const by = y + 17.1;
    d.text((L.desc || "").toUpperCase(), M + 10, by); cols.forEach(c => d.text(c.label.toUpperCase(), c.r, by, { align: "right" })); d.text(amtLabel.toUpperCase(), amtR, by, { align: "right" });
    y += headH;
  };
  drawHead();
  const bottomReserve = 150;
  inv.items.forEach((it, idx) => {
    const tl = wrap(it.title, descW); const dl = inv.col.details && it.details ? it.details.split("\n").flatMap(s => wrap(s, descW)) : [];
    const h = 16 + (tl.length - 1) * 13 + (dl.length ? 14.9 + (dl.length - 1) * 14 : 0) + 16 + (dl.length ? 0 : 2);
    if (y + h > H - bottomReserve) { d.addPage(); y = 50; drawHead(); }
    font(10.5, "bold"); d.text(tl, M + 10, y + 16); let by = y + 16 + (tl.length - 1) * 13;
    if (dl.length) { font(9.5, "normal", GREY); by += 14.9; dl.forEach((s, i) => d.text(s, M + 10, by + i * 14)); }
    font(10); cols.forEach(c => { const v = c.k === "qty" ? String(it.qty) : c.k === "rate" ? plain(it.rate, inv.currency) : `${it.discount}%`; d.text(v, c.r, y + 16, { align: "right" }); });
    d.text(plain(T.lines[idx].amount, inv.currency), amtR, y + 16, { align: "right" });
    rule(y + h); y += h;
  });

  // ── Totals ───────────────────────────────────────────────
  const need = 28 + (inv.show.discount && T.discount ? 18 : 0) + (inv.show.tax ? 18 : 0) + (inv.show.shipping ? 18 : 0) + (inv.show.paid ? 18 : 0) + 60;
  if (y + need > H - 110) { d.addPage(); y = 50; }
  let ty = y + 27; const lr = amtR - 140; const row = (k: string, v: string) => { font(10, "normal", GREY); d.text(k, lr, ty, { align: "right" }); font(10); d.text(v, amtR, ty, { align: "right" }); ty += 18; };
  row(L.subtotal, plain(T.subtotal, inv.currency));
  if (T.discount > 0) row(`${L.discountTotal}${inv.discountType === "percent" ? ` (${inv.discountValue}%)` : ""}`, "-" + plain(T.discount, inv.currency));
  if (inv.show.tax && inv.taxRate > 0) row(`${inv.taxLabel} (${inv.taxRate}%)`, plain(T.tax, inv.currency));
  if (T.shipping > 0) row(L.shipping, plain(T.shipping, inv.currency));
  const barY = ty - 18 + 10, barH = 28, barX = R - 232.7;
  if (t === "minimal") { d.setDrawColor(acc[0], acc[1], acc[2]); d.setLineWidth(1.2); d.rect(barX, barY, R - barX, barH, "S"); } else if (t === "band" || t === "bold") fill(acc), d.rect(barX, barY, R - barX, barH, "F"); else { fill(tint); d.rect(barX, barY, R - barX, barH, "F"); }
  const barText: [number, number, number] = t === "band" || t === "bold" ? [255, 255, 255] : acc;
  font(11, "bold", barText); d.text(L.net.toUpperCase(), barX + 9.6, barY + 18.1); d.text(withCurrency(T.total, inv), amtR, barY + 18.1, { align: "right" });
  y = barY + barH;
  if (T.paid > 0) { y += 20; font(10, "normal", GREY); d.text(L.paid, lr, y, { align: "right" }); font(10); d.text("-" + plain(T.paid, inv.currency), amtR, y, { align: "right" }); y += 16; font(11, "bold"); d.text("BALANCE DUE", lr, y, { align: "right" }); d.text(withCurrency(T.balance, inv), amtR, y, { align: "right" }); }
  else if (t === "professional") rule(y + 6, barX - 5, amtR, [217, 222, 229]);

  // ── Text blocks ──────────────────────────────────────────
  y += 32; const block = (label: string, text: string, big = false) => {
    if (!text.trim()) return; const ls = text.split("\n").flatMap(s => wrap(s, R - M)); const h = 15.5 + ls.length * (big ? 14 : 12.5) + 14;
    if (y + h > H - 100) { d.addPage(); y = 50; }
    font(9, "bold", GREY); d.text(label.toUpperCase(), M, y); font(big ? 10.5 : 9.5, "normal", big ? DARK : [55, 65, 81]); d.text(ls, M, y + 15.5, { lineHeightFactor: big ? 1.35 : 1.3 } as never); y += h;
  };
  if (inv.show.words) block(L.words, amountInWords(T.total, inv.currency, inv.wordsSystem === "auto" ? defaultSystem(inv.currency) : inv.wordsSystem), true);
  block(L.payment, inv.payment); block(L.notes, inv.notes); block(L.terms, inv.terms);

  // ── Signature + footer pinned to the bottom of the last page ──
  if (y > H - 112) d.addPage();
  if (inv.signatureImg) { try { const pr = d.getImageProperties(inv.signatureImg); const s = Math.min(150 / pr.width, 50 / pr.height); d.addImage(inv.signatureImg, pr.fileType, R - 160, H - 71 - 4 - pr.height * s, pr.width * s, pr.height * s); } catch { /* ignore */ } }
  else if (inv.signatureText) { font(20, "italic", [40, 45, 60]); d.text(inv.signatureText, R - 85, H - 77, { align: "center" }); }
  if (inv.show.signatureLine) { rule(H - 71, R - 170, R, DARK, 1); font(9, "normal", GREY); d.text(L.signature, R, H - 55.6, { align: "right" }); }
  const pages = d.getNumberOfPages();
  for (let p = 1; p <= pages; p++) { d.setPage(p); if (inv.footer && p === pages) { font(9, "italic", GREY); d.text(inv.footer, W / 2, H - 28.4, { align: "center" }); } if (pages > 1) { font(8, "normal", [156, 163, 175]); d.text(`${p} / ${pages}`, R, H - 28.4, { align: "right" }); } }
  return d;
}
