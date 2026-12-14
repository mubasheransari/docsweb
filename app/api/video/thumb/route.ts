export const runtime = "nodejs";
// Proxies preview thumbnails from the platforms' CDNs only (hotlinking is often blocked). No arbitrary hosts.
const OK = /(^|\.)(cdninstagram\.com|fbcdn\.net|twimg\.com|instagram\.com|facebook\.com)$/i;
export async function GET(req: Request) {
  let u: URL; try { u = new URL(new URL(req.url).searchParams.get("u") ?? ""); } catch { return new Response("bad", { status: 400 }); }
  if (u.protocol !== "https:" || !OK.test(u.hostname) || u.port) return new Response("blocked", { status: 400 });
  try { const r = await fetch(u, { signal: AbortSignal.timeout(8000), redirect: "error" }); const ct = r.headers.get("content-type") ?? ""; if (!r.ok || !ct.startsWith("image/")) return new Response("not an image", { status: 404 });
    const buf = await r.arrayBuffer(); if (buf.byteLength > 3_000_000) return new Response("too large", { status: 413 }); return new Response(buf, { headers: { "Content-Type": ct, "Cache-Control": "private, max-age=3600" } }); } catch { return new Response("fail", { status: 502 }); }
}
