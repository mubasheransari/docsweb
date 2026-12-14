"use client";
import { useMemo, useState } from "react";
import * as Icons from "lucide-react";
import { ChevronRight, Search } from "lucide-react";
import { CATS, TOOLS, Cat } from "@/lib/tools";

export default function ToolBrowser() {
  const [cat, setCat] = useState<Cat | "All">("All"); const [q, setQ] = useState("");
  const list = useMemo(() => { const s = q.trim().toLowerCase(); return TOOLS.filter(t => (cat === "All" || t.cat === cat) && (!s || (t.title + " " + t.desc + " " + t.cat).toLowerCase().includes(s))); }, [cat, q]);
  return <>
    <div className="tb-bar"><div className="tb-tabs" role="tablist">{CATS.map(c => <button key={c.id} role="tab" aria-selected={cat === c.id} className={cat === c.id ? "on" : ""} onClick={() => setCat(c.id)}>{c.label}<small>{c.id === "All" ? TOOLS.length : TOOLS.filter(t => t.cat === c.id).length}</small></button>)}</div>
      <label className="tb-search"><Search size={16} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search tools — e.g. “sign”, “excel”, “wedding”…" aria-label="Search tools" /></label></div>
    <div className="tb-grid">{list.map(t => { const Icon = ((Icons as unknown as Record<string, React.ComponentType<{ size?: number }>>)[t.icon]) ?? Icons.FileText;
      return <a key={t.href} className="tb-card" href={t.href}><span className="tb-ico" style={{ background: t.color }}><Icon size={24} /></span><span className="tb-txt"><b>{t.title}{t.tag && <em>{t.tag}</em>}</b><span>{t.desc}</span></span><ChevronRight className="tb-chev" size={20} /></a>; })}
      {!list.length && <p className="hint" style={{ gridColumn: "1/-1", textAlign: "center", padding: 40 }}>No tools match “{q}”. Try a different word.</p>}</div>
  </>;
}
