import { spawn } from "child_process";
import { clientIp, parseVideoUrl, rateLimited, safeName, YTDLP } from "@/lib/video";
export const runtime = "nodejs"; export const dynamic = "force-dynamic"; export const maxDuration = 300;

export async function GET(req: Request) {
  if (rateLimited(clientIp(req), 8)) return new Response("Too many requests. Please wait a minute.", { status: 429 });
  const q = new URL(req.url).searchParams; const parsed = parseVideoUrl(String(q.get("url") ?? "").slice(0, 2000)); const fid = String(q.get("f") ?? "");
  if (!parsed) return new Response("Unsupported link.", { status: 400 });
  if (!/^[\w.+-]{1,40}$/.test(fid)) return new Response("Bad format id.", { status: 400 });
  const name = safeName(String(q.get("name") ?? "video")); const ext = q.get("ext") === "webm" ? "webm" : "mp4";
  const args = ["--no-playlist", "--no-warnings", "--socket-timeout", "15", "-f", fid, "-o", "-", ...(process.env.YTDLP_COOKIES ? ["--cookies", process.env.YTDLP_COOKIES] : []), "--", parsed.url];
  const p = spawn(YTDLP, args, { stdio: ["ignore", "pipe", "pipe"] }); let started = false; let err = "";
  const stream = new ReadableStream({
    start(c) { p.stdout.on("data", d => { started = true; try { c.enqueue(new Uint8Array(d)); } catch { p.kill("SIGKILL"); } }); p.stderr.on("data", d => { err += d; }); p.on("close", code => { try { code === 0 || started ? c.close() : c.error(new Error(err.slice(-200))); } catch { /* closed */ } }); p.on("error", e => { try { c.error(e); } catch { /* closed */ } }); },
    cancel() { p.kill("SIGKILL"); },
  });
  const kill = setTimeout(() => p.kill("SIGKILL"), 280_000); p.on("close", () => clearTimeout(kill));
  return new Response(stream, { headers: { "Content-Type": ext === "webm" ? "video/webm" : "video/mp4", "Content-Disposition": `attachment; filename="${name}.${ext}"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
