"use client";
import { useEffect, useMemo, useState } from "react";
import { Download, Plus, Trash2, Upload, RotateCcw, Copy, FileText, ChevronUp, ChevronDown } from "lucide-react";
import { Invoice, Item, Party, Line, buildInvoicePdf, newInvoice, exampleInvoice, totals, uid, line, blankItem, DEFAULT_LABELS, addDays, plain } from "@/lib/invoice";
import { CURRENCIES } from "@/lib/currencies";
import { readAsDataURL } from "@/lib/download";
import PdfPreview from "@/components/PdfPreview";

const KEY = "docufree.invoice.v3";
type Tab = "details" | "parties" | "items" | "totals" | "style";

function Field({ label, value, on, type = "text", ph, area }: { label: string; value: string | number; on: (v: string) => void; type?: string; ph?: string; area?: number }) {
  return <label className="fld"><span>{label}</span>{area ? <textarea rows={area} value={value} placeholder={ph} onChange={e => on(e.target.value)} /> : <input type={type} value={value} placeholder={ph} onChange={e => on(e.target.value)} />}</label>;
}
const Check = ({ label, on, set }: { label: string; on: boolean; set: () => void }) => <label className="chip"><input type="checkbox" checked={on} onChange={set} /> {label}</label>;

export default function InvoiceGenerator() {
  const [inv, setInv] = useState<Invoice>(newInvoice);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("details");
  const [pdfData, setPdfData] = useState<ArrayBuffer | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => { try { const s = localStorage.getItem(KEY); if (s) { const p = JSON.parse(s); setInv(b => ({ ...b, ...p, labels: { ...DEFAULT_LABELS, ...p.labels }, meta: { ...b.meta, ...p.meta }, col: { ...b.col, ...p.col }, show: { ...b.show, ...p.show } })); } } catch { /* ignore */ } setReady(true); }, []);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(inv)); } catch { /* quota (large logo) */ }
      try { setPdfData(buildInvoicePdf(inv).output("arraybuffer")); } catch (e) { console.error(e); }
    }, 300);
    return () => clearTimeout(t);
  }, [inv, ready]);

  const T = useMemo(() => totals(inv), [inv]);
  const set = <K extends keyof Invoice>(k: K, v: Invoice[K]) => setInv(p => ({ ...p, [k]: v }));
  const flag = (g: "meta" | "col" | "show", k: string) => setInv(p => ({ ...p, [g]: { ...p[g], [k]: !(p[g] as Record<string, boolean>)[k] } }));
  const setParty = (w: "from" | "to", patch: Partial<Party>) => setInv(p => ({ ...p, [w]: { ...p[w], ...patch } }));
  const setLine = (w: "from" | "to", id: string, patch: Partial<Line>) => setParty(w, { lines: inv[w].lines.map(l => (l.id === id ? { ...l, ...patch } : l)) });
  const setItem = (id: string, patch: Partial<Item>) => setInv(p => ({ ...p, items: p.items.map(i => (i.id === id ? { ...i, ...patch } : i)) }));
  const move = (i: number, d: number) => setInv(p => { const a = [...p.items], j = i + d; if (j < 0 || j >= a.length) return p; [a[i], a[j]] = [a[j], a[i]]; return { ...p, items: a }; });
  const n = (v: string) => (v === "" ? 0 : Number(v));
  const img = async (f: File | undefined, apply: (d: string) => void) => { if (f && f.type.startsWith("image/")) apply(await readAsDataURL(f)); };

  const download = () => buildInvoicePdf(inv).save(`${(inv.number || "invoice").replace(/[^\w.-]+/g, "_")}.pdf`);
  const nextNumber = () => { const m = /^(.*?)(\d+)$/.exec(inv.number); const nn = m ? m[1] + String(+m[2] + 1).padStart(m[2].length, "0") : inv.number + "-2"; setInv(p => ({ ...p, number: nn, date: new Date().toISOString().slice(0, 10) })); setMsg(`Ready for the next invoice: ${nn}`); };
  const reset = () => { if (confirm("Clear this invoice and start from a blank template?")) { setInv(newInvoice()); localStorage.removeItem(KEY); } };

  const PartyEditor = ({ w, title }: { w: "from" | "to"; title: string }) => { const p = inv[w]; return <div className="card-box">
    <h4 className="tl-h">{title}</h4>
    <div className="fld-grid"><Field label="Section heading" value={p.heading} on={v => setParty(w, { heading: v })} /><Field label="Bold name (optional)" value={p.name} on={v => setParty(w, { name: v })} /></div>
    <div className="row-gap wrap"><label className="button secondary sm"><Upload size={15} /> {p.logo ? "Replace logo" : "Add logo / photo"}<input hidden type="file" accept="image/*" onChange={e => img(e.target.files?.[0], d => setParty(w, { logo: d }))} /></label>{p.logo && <><img className="logo-thumb" src={p.logo} alt="" /><button className="button secondary sm" onClick={() => setParty(w, { logo: "" })}>Remove</button></>}</div>
    <p className="hint">Detail lines — leave the label empty for a plain line (e.g. address), or fill it for “Label: value”.</p>
    {p.lines.map(l => <div className="line-row" key={l.id}><input placeholder="Label" value={l.label} onChange={e => setLine(w, l.id, { label: e.target.value })} /><input placeholder="Value" value={l.value} onChange={e => setLine(w, l.id, { value: e.target.value })} /><button className="icon-btn" aria-label="Remove line" onClick={() => setParty(w, { lines: p.lines.filter(x => x.id !== l.id) })}><Trash2 size={15} /></button></div>)}
    <button className="button secondary sm" onClick={() => setParty(w, { lines: [...p.lines, line()] })}><Plus size={15} /> Add line</button></div>; };

  const calc = inv.amountMode === "calc";
  return <div className="tl-split">
    <div className="tl-panel">
      <div className="tl-tabs">{([["details", "Details"], ["parties", "From / To"], ["items", "Items"], ["totals", "Totals & notes"], ["style", "Style & labels"]] as [Tab, string][]).map(([t, l]) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{l}</button>)}</div>

      {tab === "details" && <>
        <div className="fld-grid"><Field label="Document title" value={inv.title} on={v => set("title", v)} /><Field label="Subtitle (what is this invoice for?)" value={inv.subtitle} on={v => set("subtitle", v)} /></div>
        <div className="fld-grid"><Field label={inv.labels.number} value={inv.number} on={v => set("number", v)} /><Field label={inv.labels.date} type="date" value={inv.date} on={v => set("date", v)} /></div>
        <div className="fld-grid"><label className="fld"><span>Currency</span><select value={inv.currency} onChange={e => set("currency", e.target.value)}>{CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}</select></label>
          <label className="fld"><span>Currency shown as</span><select value={inv.currencyStyle} onChange={e => set("currencyStyle", e.target.value as Invoice["currencyStyle"])}><option value="code">Code — PKR 75,000.00</option><option value="symbol">Symbol — $75,000.00</option></select></label></div>
        <div className="chips"><Check label="Show currency row" on={inv.meta.currency} set={() => flag("meta", "currency")} /><Check label="Currency in amount column header" on={inv.meta.currencyInHeader} set={() => flag("meta", "currencyInHeader")} /><Check label="Due date" on={inv.meta.due} set={() => flag("meta", "due")} /><Check label="PO number" on={inv.meta.po} set={() => flag("meta", "po")} /></div>
        {inv.meta.due && <div className="fld-grid"><Field label={inv.labels.due} type="date" value={inv.due} on={v => set("due", v)} /><label className="fld"><span>Quick terms</span><select value="" onChange={e => e.target.value !== "" && set("due", addDays(inv.date, +e.target.value))}><option value="">Set due in…</option><option value="0">On receipt</option><option value="7">7 days</option><option value="14">14 days</option><option value="30">30 days</option><option value="60">60 days</option></select></label></div>}
        {inv.meta.po && <Field label={inv.labels.po} value={inv.po} on={v => set("po", v)} />}
        <h4 className="tl-h">Extra header fields</h4><p className="hint">Anything you want in the top-right block: Project, Job ID, Vehicle no., Event…</p>
        {inv.extra.map(e => <div className="line-row" key={e.id}><input placeholder="Label" value={e.label} onChange={ev => set("extra", inv.extra.map(x => (x.id === e.id ? { ...x, label: ev.target.value } : x)))} /><input placeholder="Value" value={e.value} onChange={ev => set("extra", inv.extra.map(x => (x.id === e.id ? { ...x, value: ev.target.value } : x)))} /><button className="icon-btn" aria-label="Remove field" onClick={() => set("extra", inv.extra.filter(x => x.id !== e.id))}><Trash2 size={15} /></button></div>)}
        <button className="button secondary sm" onClick={() => set("extra", [...inv.extra, line("Project", "")])}><Plus size={15} /> Add field</button>
      </>}

      {tab === "parties" && <><PartyEditor w="from" title="Your details" /><PartyEditor w="to" title="Client details" /></>}

      {tab === "items" && <>
        <div className="card-box"><h4 className="tl-h">How are amounts worked out?</h4>
          <div className="tpl-row"><button className={"tpl" + (!calc ? " on" : "")} onClick={() => set("amountMode", "direct")}>Type the amount</button><button className={"tpl" + (calc ? " on" : "")} onClick={() => set("amountMode", "calc")}>Quantity × Rate</button></div>
          <div className="chips"><Check label={`${inv.labels.qty} column`} on={inv.col.qty} set={() => flag("col", "qty")} />{calc && <Check label={`${inv.labels.rate} column`} on={inv.col.rate} set={() => flag("col", "rate")} />}{calc && <Check label="Discount column" on={inv.col.discount} set={() => flag("col", "discount")} />}<Check label="Detail lines" on={inv.col.details} set={() => flag("col", "details")} /></div>
          <Field label="Name of the quantity column (Qty, Days, Hours, Pcs…)" value={inv.labels.qty} on={v => set("labels", { ...inv.labels, qty: v })} /></div>
        {inv.items.map((it, i) => <div className="item-card" key={it.id}>
          <div className="item-top"><b>Item {i + 1}</b><span className="row-gap">
            <button className="icon-btn" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ChevronUp size={15} /></button><button className="icon-btn" aria-label="Move down" disabled={i === inv.items.length - 1} onClick={() => move(i, 1)}><ChevronDown size={15} /></button>
            <button className="icon-btn" aria-label="Duplicate" onClick={() => setInv(p => ({ ...p, items: [...p.items.slice(0, i + 1), { ...it, id: uid() }, ...p.items.slice(i + 1)] }))}><Copy size={15} /></button>
            <button className="icon-btn" aria-label="Remove item" disabled={inv.items.length < 2} onClick={() => setInv(p => ({ ...p, items: p.items.filter(x => x.id !== it.id) }))}><Trash2 size={15} /></button></span></div>
          <Field label="Title (bold)" value={it.title} on={v => setItem(it.id, { title: v })} />
          {inv.col.details && <Field label="Detail lines (one per line, shown in grey)" area={3} value={it.details} on={v => setItem(it.id, { details: v })} />}
          <div className="fld-grid g4">
            {inv.col.qty && <Field label={inv.labels.qty} type="number" value={it.qty} on={v => setItem(it.id, { qty: n(v) })} />}
            {calc && inv.col.rate && <Field label={inv.labels.rate} type="number" value={it.rate} on={v => setItem(it.id, { rate: n(v) })} />}
            {calc && !inv.col.rate && <Field label="Rate" type="number" value={it.rate} on={v => setItem(it.id, { rate: n(v) })} />}
            {calc && inv.col.discount && <Field label="Disc. %" type="number" value={it.discount} on={v => setItem(it.id, { discount: n(v) })} />}
            {!calc && <Field label={`Amount (${inv.currency})`} type="number" value={it.amount} on={v => setItem(it.id, { amount: n(v) })} />}
            {inv.show.tax && <label className="fld"><span>Taxable</span><input type="checkbox" checked={it.taxable} onChange={e => setItem(it.id, { taxable: e.target.checked })} /></label>}
          </div>
          <div className="item-amt">Line amount: <b>{plain(T.lines[i]?.amount ?? 0, inv.currency)}</b></div>
        </div>)}
        <button className="button secondary" onClick={() => setInv(p => ({ ...p, items: [...p.items, blankItem()] }))}><Plus size={16} /> Add item</button>
      </>}

      {tab === "totals" && <>
        <div className="chips"><Check label="Discount" on={inv.show.discount} set={() => flag("show", "discount")} /><Check label="Tax" on={inv.show.tax} set={() => flag("show", "tax")} /><Check label="Shipping / extra" on={inv.show.shipping} set={() => flag("show", "shipping")} /><Check label="Amount already paid" on={inv.show.paid} set={() => flag("show", "paid")} /><Check label="Amount in words" on={inv.show.words} set={() => flag("show", "words")} /></div>
        {inv.show.discount && <div className="fld-grid"><label className="fld"><span>Discount type</span><select value={inv.discountType} onChange={e => set("discountType", e.target.value as Invoice["discountType"])}><option value="percent">Percentage %</option><option value="fixed">Fixed amount</option></select></label><Field label="Discount value" type="number" value={inv.discountValue} on={v => set("discountValue", n(v))} /></div>}
        {inv.show.tax && <div className="fld-grid"><Field label="Tax name (VAT, GST, Sales tax…)" value={inv.taxLabel} on={v => set("taxLabel", v)} /><Field label="Tax rate %" type="number" value={inv.taxRate} on={v => set("taxRate", n(v))} /></div>}
        <div className="fld-grid">{inv.show.shipping && <Field label="Shipping / extra charge" type="number" value={inv.shipping} on={v => set("shipping", n(v))} />}{inv.show.paid && <Field label="Paid so far" type="number" value={inv.paid} on={v => set("paid", n(v))} />}</div>
        {inv.show.words && <label className="fld"><span>Number system for “amount in words”</span><select value={inv.wordsSystem} onChange={e => set("wordsSystem", e.target.value as Invoice["wordsSystem"])}><option value="auto">Automatic (Lakh/Crore for PKR, INR, BDT)</option><option value="intl">International (Thousand, Million)</option><option value="south">South Asian (Lakh, Crore)</option></select></label>}
        <h4 className="tl-h">Text blocks</h4>
        <Field label={inv.labels.payment} area={3} value={inv.payment} on={v => set("payment", v)} ph="Bank name, account title, account no. / IBAN, Easypaisa, JazzCash, PayPal…" />
        <Field label={inv.labels.notes} area={3} value={inv.notes} on={v => set("notes", v)} />
        <Field label={inv.labels.terms} area={3} value={inv.terms} on={v => set("terms", v)} />
        <Field label="Footer line (centered at the bottom)" value={inv.footer} on={v => set("footer", v)} />
        <h4 className="tl-h">Signature</h4>
        <div className="chips"><Check label="Signature line" on={inv.show.signatureLine} set={() => flag("show", "signatureLine")} /></div>
        <div className="fld-grid"><Field label="Typed signature (optional)" value={inv.signatureText} on={v => set("signatureText", v)} /><label className="button secondary sm"><Upload size={15} /> {inv.signatureImg ? "Replace signature image" : "Upload signature image"}<input hidden type="file" accept="image/*" onChange={e => img(e.target.files?.[0], d => set("signatureImg", d))} /></label></div>
        {inv.signatureImg && <button className="button secondary sm" onClick={() => set("signatureImg", "")}>Remove signature image</button>}
      </>}

      {tab === "style" && <>
        <h4 className="tl-h">Template</h4>
        <div className="tpl-row">{(["professional", "minimal", "band", "bold"] as const).map(t => <button key={t} className={"tpl" + (inv.template === t ? " on" : "")} onClick={() => set("template", t)}>{t}</button>)}</div>
        <div className="fld-grid"><label className="fld"><span>Brand colour</span><input type="color" value={inv.accent} onChange={e => set("accent", e.target.value)} /></label>
          <label className="fld"><span>Font</span><select value={inv.font} onChange={e => set("font", e.target.value as Invoice["font"])}><option value="helvetica">Sans-serif (Helvetica)</option><option value="times">Serif (Times)</option><option value="courier">Monospace (Courier)</option></select></label></div>
        <label className="fld"><span>Paper size</span><select value={inv.paper} onChange={e => set("paper", e.target.value as Invoice["paper"])}><option value="a4">A4</option><option value="letter">US Letter</option></select></label>
        <h4 className="tl-h">Rename any label</h4>
        <div className="fld-grid">{Object.keys(DEFAULT_LABELS).map(k => <Field key={k} label={DEFAULT_LABELS[k]} value={inv.labels[k] ?? ""} on={v => set("labels", { ...inv.labels, [k]: v })} />)}</div>
      </>}
    </div>

    <div className="tl-side">
      <div className="inv-sum"><div><span>Subtotal</span><b>{plain(T.subtotal, inv.currency)}</b></div>{T.discount > 0 && <div><span>Discount</span><b>-{plain(T.discount, inv.currency)}</b></div>}{T.tax > 0 && <div><span>{inv.taxLabel}</span><b>{plain(T.tax, inv.currency)}</b></div>}<div className="big"><span>{inv.labels.net}</span><b>{inv.currency} {plain(T.total, inv.currency)}</b></div></div>
      <div className="row-gap wrap"><button className="button primary" onClick={download}><Download size={16} /> Download PDF</button><button className="button secondary" onClick={nextNumber} title="Bump the number and date for your next invoice"><FileText size={15} /> New from this</button><button className="button secondary" onClick={() => { setInv(exampleInvoice()); setMsg("Loaded the example invoice. Add the client logo under From / To."); }}>Load example</button><button className="button secondary" onClick={reset}><RotateCcw size={15} /> Reset</button></div>
      {msg && <p className="privacy-note">{msg}</p>}
      <PdfPreview data={pdfData} />
      <p className="privacy-note">Draft auto-saved in this browser only. Nothing is uploaded.</p>
    </div>
  </div>;
}
