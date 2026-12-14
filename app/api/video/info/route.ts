import { NextResponse } from "next/server";
import { clientIp, parseVideoUrl, pickFormats, rateLimited, runJson } from "@/lib/video";
export const runtime = "nodejs"; export const dynamic = "force-dynamic"; export const maxDuration = 60;

export async function POST(req: Request) {
  if (rateLimited(clientIp(req))) return NextResponse.json({ error: "Too many requests. Please wait a minute and try again." }, { status: 429 });
  let body: { url?: string } = {}; try { body = await req.json(); } catch { /* ignore */ }
  const parsed = body.url ? parseVideoUrl(String(body.url).slice(0, 2000)) : null;
  if (!parsed) return NextResponse.json({ error: "Paste a link from Instagram, Facebook or X (Twitter)." }, { status: 400 });
  const r = await runJson(parsed.url);
  if (!r.ok) return NextResponse.json({ error: r.code === "missing" ? "Video downloading isn't enabled on this server (yt-dlp is not installed). See the README for setup." : r.message, setup: r.code === "missing" }, { status: r.code === "missing" ? 501 : 422 });
  const d = r.data; const entry = Array.isArray(d.entries) ? (d.entries as Record<string, unknown>[])[0] : d; const formats = pickFormats(entry);
  if (!formats.length) return NextResponse.json({ error: "No downloadable video was found in that post." }, { status: 422 });
  return NextResponse.json({ platform: parsed.platform, url: parsed.url, title: String(entry.title || entry.description || "video").slice(0, 140), uploader: entry.uploader ? String(entry.uploader) : null, duration: Number(entry.duration) || null, thumbnail: typeof entry.thumbnail === "string" ? entry.thumbnail : null, formats: formats.map(({ id, label, height, ext, size }) => ({ id, label, height, ext, size })) });
}
