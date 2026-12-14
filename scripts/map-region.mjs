// Rebuilds src/data/region.json, the land layer of the deployments map (src/data/map.ts), from Natural Earth.
// Download (public domain) first:
//   curl -sSfLo /tmp/ne/countries_ind.geojson https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries_ind.geojson
// node scripts/map-region.mjs /tmp/ne/countries_ind.geojson
// The India point-of-view edition draws India's borders as the Government of India does.
// Keeps every ring that reaches into the box, simplified to 0.2 degrees and rounded to 0.1.
import { readFileSync, writeFileSync } from "node:fs";

const B = { w0: 27, w1: 97, s: -7.5, n: 39.5 }; // a margin around the map's box in map.ts
const gj = JSON.parse(readFileSync(process.argv[2], "utf8"));
const out = [];
for (const f of gj.features) {
  const g = f.geometry; if (!g) continue;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  const rings = polys.map((p) => p[0]).filter((r) => r.some(([x, y]) => x > B.w0 && x < B.w1 && y > B.s && y < B.n)).map((r) => {
    const k = [r[0]];
    for (const p of r.slice(1)) { const q = k.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= 0.2) k.push(p); }
    return k.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  }).filter((r) => r.length >= 4);
  if (rings.length) out.push({ name: f.properties.NAME ?? f.properties.ADMIN, rings });
}
writeFileSync(new URL("../src/data/region.json", import.meta.url), JSON.stringify(out));
console.log(out.length, "countries");
