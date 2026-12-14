import { ArrowRight, FileText, Files, Image as ImageIcon, ScanText, Sparkles, ShieldCheck, Zap } from "lucide-react";
import ToolBrowser from "@/components/ToolBrowser";
import { TOOLS } from "@/lib/tools";

const count = (c: string) => `${TOOLS.filter(t => t.cat === c).length} tools`;
const categories = [
 {name:"PDF tools",count:count("PDF"),icon:Files,desc:"Merge, split, compress, sign, convert"},
 {name:"Create & edit",count:count("Create"),icon:FileText,desc:"Invoices, Excel, Word and slides"},
 {name:"Images & scanning",count:`${TOOLS.filter(t=>t.cat==="Images"||t.cat==="Scan").length} tools`,icon:ImageIcon,desc:"Edit photos, remove backgrounds, scan"},
 {name:"Cards & more",count:`${TOOLS.filter(t=>["Cards","Video","Text"].includes(t.cat)).length} tools`,icon:ScanText,desc:"Wedding & event cards, video, text"},
];

export default function Home() {
 return <main>
  <section className="hero">
   <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> YOUR EVERYDAY DOCUMENT TOOLKIT</div>
    <h1>Documents done.<br/><em>Stress gone.</em></h1>
    <p className="hero-desc">Free, easy-to-use tools to create, convert and manage your documents. No account. No fuss. Just get it done.</p>
    <div className="hero-actions"><a className="button primary" href="#tools">Explore all tools <ArrowRight size={17}/></a><a className="button secondary" href="#privacy"><ShieldCheck size={17}/> Privacy-first</a></div>
    <div className="hero-proof"><span><ShieldCheck size={15}/> No signup required</span><span><Zap size={15}/> Fast in-browser tools</span></div>
   </div>
   <div className="hero-art" aria-label="Document tools illustration">
    <div className="art-glow"/><div className="floating-chip chip-top"><span className="mini-check">✓</span> Ready to download</div>
    <div className="doc-stack"><div className="doc-back"><i/><i/><i/></div><div className="doc-front"><div className="doc-logo"><FileText size={19}/></div><b>YOUR DOCUMENT</b><div className="doc-line wide"/><div className="doc-line"/><div className="doc-line short"/><div className="doc-table"><span/><span/><span/><span/><span/><span/></div><div className="doc-total">TOTAL <strong>$240.00</strong></div></div><div className="pdf-badge">PDF</div></div>
    <div className="floating-chip chip-bottom"><Sparkles size={15}/> 100% free to use</div>
   </div>
  </section>
  <section className="trust-strip"><span><ShieldCheck/> Files processed locally when supported</span><span><Zap/> No account needed</span><span><Sparkles/> Free tools, always</span></section>
  <section className="section categories-section"><div className="section-head"><div><div className="eyebrow">FIND YOUR FLOW</div><h2>One place. <em>Every tool.</em></h2></div><a className="text-link" href="#tools">Browse tools <ArrowRight size={16}/></a></div>
   <div className="category-grid">{categories.map((c)=>{const Icon=c.icon;return <a className="category-card" href="#tools" key={c.name}><span className="category-icon"><Icon/></span><div><b>{c.name}</b><small>{c.desc}</small></div><span className="category-count">{c.count}</span></a>})}</div>
  </section>
  <section className="section tools-section" id="tools"><div className="section-head"><div><div className="eyebrow">THE TOOLBOX</div><h2>All <em>tools</em></h2><p className="section-sub">{TOOLS.length} free tools that run right in your browser — no signup, no watermark.</p></div></div>
   <ToolBrowser/>
  </section>
  <section className="privacy-section" id="privacy"><div className="privacy-icon"><ShieldCheck size={28}/></div><div><div className="eyebrow">YOUR FILES, YOUR BUSINESS</div><h2>Privacy isn’t an add-on.</h2><p>Our goal is to process files directly in your browser whenever the tool supports it. Those files are not uploaded to DocuFree servers for processing. Tool-specific behavior will be clearly disclosed.</p></div><a className="button light" href="/privacy">Read our approach <ArrowRight size={16}/></a></section>
 </main>;
}