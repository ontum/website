// Static server for scene.html: the promo-video repo at /repo/, three at /three/, brand fonts at /fonts/.
import http from "node:http"; import { readFile } from "node:fs/promises"; import { extname, join, resolve } from "node:path";
const HERE = import.meta.dirname, SITE = resolve(HERE, "../..");
const REPO = process.env.PROMO_VIDEO ?? resolve(SITE, "../localbox/promo-video"); // procedural models + lib/props.js + the studio HDR
const DIRS = { "/repo/": REPO, "/three/": join(SITE, "node_modules/three"), "/fonts/": resolve(SITE, "ontum-ui/fonts") };
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".hdr": "application/octet-stream", ".woff2": "font/woff2" };
export const serve = () => new Promise((r) => { const s = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const [pre, dir] = Object.entries(DIRS).find(([k]) => p.startsWith(k)) ?? ["/", HERE];
  const f = p === "/" ? join(HERE, "scene.html") : join(dir, p.slice(pre.length));
  if (!f.startsWith(dir)) { res.writeHead(403); return res.end(); }
  try { const body = await readFile(f); res.writeHead(200, { "content-type": TYPES[extname(f)] ?? "application/octet-stream" }); res.end(body); } catch { console.error("404", p); res.writeHead(404); res.end(); }
}).listen(0, "127.0.0.1", () => r(s)); });
