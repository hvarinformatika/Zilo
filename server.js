// Zulse server: serves the app and a small proxy that fetches feeds/articles for the browser.
// No dependencies. Needs Node 18+. Optional: set ACCESS_KEY to require a key.
const http = require("http"), fs = require("fs"), path = require("path"), dns = require("dns").promises;
const PORT = process.env.PORT || 3000, KEY = process.env.ACCESS_KEY || "";
const PUB = __dirname, FILES = ["index.html", "feeds.opml", "icon.png"];
const MIME = { ".html": "text/html; charset=utf-8", ".opml": "text/xml; charset=utf-8", ".js": "text/javascript", ".png": "image/png" };
const cache = new Map();

const isPrivate = ip => /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd|fe80)/i.test(ip);
async function check(u) {
  const x = new URL(u);
  if (!/^https?:$/.test(x.protocol)) throw new Error("bad protocol");
  const r = await dns.lookup(x.hostname, { all: true });
  if (r.some(a => isPrivate(a.address))) throw new Error("blocked");
}
async function get(u, hops = 0) {
  await check(u);
  const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(10000),
    headers: { "user-agent": "Mozilla/5.0 (compatible; Zulse/1.0)", accept: "*/*" } });
  const loc = r.headers.get("location");
  if (r.status >= 300 && r.status < 400 && loc && hops < 4) return get(new URL(loc, u).href, hops + 1);
  if (!r.ok) throw new Error("status " + r.status);
  const b = Buffer.from(await r.arrayBuffer());
  if (b.length > 3e6) throw new Error("too large");
  const type = r.headers.get("content-type") || "";
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(b); }
  catch {
    const m = /charset=([\w-]+)/i.exec(type) || /encoding=["']([\w-]+)/i.exec(b.subarray(0, 200).toString("latin1")) || /<meta[^>]+charset=["']?([\w-]+)/i.exec(b.subarray(0, 2048).toString("latin1"));
    try { text = new TextDecoder(m ? m[1] : "windows-1252").decode(b); } catch { text = b.toString("latin1"); }
  }
  return text;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/api/fetch") {
    if (KEY && (req.headers["x-key"] || "").trim().toLowerCase() !== KEY.trim().toLowerCase()) { res.writeHead(401); return res.end("key"); }
    const target = url.searchParams.get("url") || "";
    const hit = cache.get(target);
    try {
      let body;
      if (hit && Date.now() - hit.t < 5 * 60e3) body = hit.body;
      else { body = await get(target); cache.set(target, { t: Date.now(), body }); if (cache.size > 600) cache.delete(cache.keys().next().value); }
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8" }); return res.end(body);
    } catch (e) { res.writeHead(502); return res.end("fetch failed"); }
  }
  const name = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  if (!FILES.includes(name)) { res.writeHead(404); return res.end("Not found"); }
  const p = path.join(PUB, name);
  fs.readFile(p, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream" }); res.end(data);
  });
}).listen(PORT, () => console.log("Zulse running on port " + PORT));
