import { spawn } from "child_process";

export const YTDLP = process.env.YTDLP_PATH || "yt-dlp";
const HOSTS: Record<string, string> = { "instagram.com": "Instagram", "facebook.com": "Facebook", "fb.watch": "Facebook", "fb.com": "Facebook", "twitter.com": "X (Twitter)", "x.com": "X (Twitter)" };

export function parseVideoUrl(raw: string): { url: string; platform: string } | null {
  let u: URL; try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null; if (u.username || u.password || u.port) return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|mobile|web|mbasic|l|lm)\./, ""); const key = Object.keys(HOSTS).find(h => host === h || host.endsWith("." + h));
  if (!key) return null; u.protocol = "https:"; u.hash = ""; return { url: u.toString(), platform: HOSTS[key] };
}

const hits = new Map<string, number[]>();
export function rateLimited(ip: string, max = 12, windowMs = 60_000) { const now = Date.now(); const a = (hits.get(ip) ?? []).filter(t => now - t < windowMs); a.push(now); hits.set(ip, a); if (hits.size > 5000) hits.clear(); return a.length > max; }
export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";

const baseArgs = () => ["--no-playlist", "--no-warnings", "--socket-timeout", "15", "--retries", "2", ...(process.env.YTDLP_COOKIES ? ["--cookies", process.env.YTDLP_COOKIES] : [])];
export function runJson(url: string, timeoutMs = 40_000): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; code: "missing" | "failed"; message: string }> {
  return new Promise(resolve => {
    const p = spawn(YTDLP, [...baseArgs(), "-J", "--", url], { stdio: ["ignore", "pipe", "pipe"] }); let out = "", err = ""; const t = setTimeout(() => { p.kill("SIGKILL"); resolve({ ok: false, code: "failed", message: "Timed out while reading the video." }); }, timeoutMs);
    p.stdout.on("data", d => { out += d; if (out.length > 20_000_000) p.kill("SIGKILL"); }); p.stderr.on("data", d => { err += d; });
    p.on("error", e => { clearTimeout(t); resolve({ ok: false, code: (e as NodeJS.ErrnoException).code === "ENOENT" ? "missing" : "failed", message: e.message }); });
    p.on("close", code => { clearTimeout(t); if (code !== 0) return resolve({ ok: false, code: "failed", message: friendly(err) }); try { resolve({ ok: true, data: JSON.parse(out) }); } catch { resolve({ ok: false, code: "failed", message: "Couldn't read the video details." }); } });
  });
}
export function friendly(stderr: string): string {
  const s = stderr.toLowerCase();
  if (/login|log in|cookies|sign in|private|restricted|age/.test(s)) return "This video needs a login (private, age-restricted or members-only). Only public videos can be downloaded.";
  if (/no video|not a video|no media|there is no video/.test(s)) return "That post doesn't contain a video.";
  if (/unsupported url|unable to extract|not found|404|removed|unavailable/.test(s)) return "Couldn't find a downloadable video at that link. It may be removed, private or an unsupported link type.";
  if (/429|rate|too many/.test(s)) return "The platform is rate-limiting this server. Please try again in a few minutes.";
  return "Couldn't fetch that video right now. Check the link is a public post and try again.";
}
export const safeName = (s: string) => (s.normalize("NFKD").replace(/[^\w\s.-]/g, "").trim().replace(/\s+/g, "_").slice(0, 80) || "video");

export type Fmt = { id: string; label: string; height: number; ext: string; size?: number; hasAudio: boolean };
export function pickFormats(d: Record<string, unknown>): Fmt[] {
  const fm = (d.formats as Record<string, unknown>[] | undefined) ?? []; const out = new Map<number, Fmt>();
  for (const f of fm) { if (f.vcodec === "none" || !f.url) continue; if (f.protocol && /m3u8|dash|ism/.test(String(f.protocol)) && !(f.acodec && f.acodec !== "none")) continue; const h = Number(f.height) || 0; const hasAudio = !!f.acodec && f.acodec !== "none"; if (!hasAudio) continue; const ext = String(f.ext || "mp4"); if (ext !== "mp4" && ext !== "webm") continue; const size = Number(f.filesize || f.filesize_approx) || undefined; const prev = out.get(h); if (!prev || (ext === "mp4" && prev.ext !== "mp4")) out.set(h, { id: String(f.format_id), label: h ? `${h}p` : "Best available", height: h, ext, size, hasAudio }); }
  return [...out.values()].sort((a, b) => b.height - a.height);
}
