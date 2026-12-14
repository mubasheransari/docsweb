"use client";
import { useState } from "react";
import { Download, Link2, Loader2, AlertTriangle, ShieldAlert } from "lucide-react";

type Info = { platform: string; url: string; title: string; uploader: string | null; duration: number | null; thumbnail: string | null; formats: { id: string; label: string; height: number; ext: string; size?: number }[] };
const mb = (n?: number) => (n ? `${(n / 1048576).toFixed(1)} MB` : "");
const dur = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "");

export default function VideoDownloader() {
  const [url, setUrl] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [setup, setSetup] = useState(false); const [info, setInfo] = useState<Info | null>(null); const [ack, setAck] = useState(false);
  const go = async () => {
    setErr(""); setInfo(null); setSetup(false); if (!url.trim()) return; setBusy(true);
    try { const r = await fetch("/api/video/info", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) }); const j = await r.json(); if (!r.ok) { setErr(j.error || "Something went wrong."); setSetup(!!j.setup); } else setInfo(j); } catch { setErr("Network error. Please try again."); } finally { setBusy(false); }
  };
  const href = (f: Info["formats"][number]) => `/api/video/download?${new URLSearchParams({ url: info!.url, f: f.id, ext: f.ext, name: info!.title })}`;
  return <div className="vd">
    <div className="card-box warn"><ShieldAlert size={18} /><div><b>Use responsibly.</b> Only download videos you own, have permission to use, or that are free to share. Downloading may violate a platform’s terms or copyright law. Private, age-restricted and login-only posts aren’t supported.</div></div>
    <div className="vd-bar"><Link2 size={18} /><input value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => e.key === "Enter" && go()} placeholder="Paste an Instagram, Facebook or X (Twitter) video link" inputMode="url" aria-label="Video link" /><button className="button primary" disabled={busy || !url.trim()} onClick={go}>{busy ? <><Loader2 size={16} className="spin" /> Checking…</> : "Get video"}</button></div>
    <div className="chips" style={{ justifyContent: "center", marginTop: 14 }}><span className="chip">Instagram Reels & posts</span><span className="chip">Facebook videos & Reels</span><span className="chip">X / Twitter videos</span></div>
    {err && <div className="card-box err"><AlertTriangle size={18} /><div>{err}{setup && <p className="hint">Server owners: install <code>yt-dlp</code> on the machine that runs this app (see README → “Video downloader”). It can’t run on serverless hosts such as Vercel.</p>}</div></div>}
    {info && <div className="vd-card">{info.thumbnail && /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/video/thumb?u=${encodeURIComponent(info.thumbnail)}`} alt="" referrerPolicy="no-referrer" onError={e => ((e.target as HTMLImageElement).style.display = "none")} />}
      <div className="vd-body"><span className="eyebrow">{info.platform}</span><h3>{info.title}</h3><p className="hint">{[info.uploader, dur(info.duration)].filter(Boolean).join(" · ")}</p>
        <label className="chip" style={{ margin: "8px 0" }}><input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)} /> I own this video or have permission to download it</label>
        <div className="row-gap wrap">{info.formats.map(f => <a key={f.id} className={"button " + (ack ? "primary" : "secondary") + " sm"} aria-disabled={!ack} onClick={e => { if (!ack) { e.preventDefault(); setErr("Please confirm you have permission to download this video."); } }} href={href(f)} download><Download size={14} /> {f.label} · {f.ext.toUpperCase()} {mb(f.size) && `· ${mb(f.size)}`}</a>)}</div></div></div>}
  </div>;
}
