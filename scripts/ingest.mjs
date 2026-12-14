// Ingest one image: strips metadata, caps the long edge, writes it under src/assets, and records the sha256 in src/data/images.json.
//   node scripts/ingest.mjs <file> <id> [--kind photo|illustration|screenshot|render] [--crop WxH+X+Y]
// A new entry starts with empty alt, faces:null and consent:null, so the build refuses it until you fill them in (see IMAGES.md).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { resolve, join, extname } from "node:path";

const root = resolve(import.meta.dirname, "..");
const [src, id, ...rest] = process.argv.slice(2);
const opt = (k) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : undefined);
const jf = join(root, "src/data/images.json");
const all = JSON.parse(readFileSync(jf, "utf8"));
const kind = opt("--kind") ?? all[id]?.kind ?? "photo";
const crop = opt("--crop");
// The input goes to ImageMagick: refuse coder prefixes (text:, http:, ...), and pass an absolute path so it cannot read as an option.
if (!src || /^[a-z][a-z0-9]+:/i.test(src) || (crop && !/^\d+x\d+\+\d+\+\d+$/.test(crop)) || !existsSync(resolve(src)) || !/^[a-z0-9-]+$/.test(id ?? "") || !["photo", "illustration", "screenshot", "render"].includes(kind)) {
  console.error("usage: node scripts/ingest.mjs <file> <id> [--kind photo|illustration|screenshot|render] [--crop WxH+X+Y]");
  process.exit(1);
}
const ext = kind === "photo" ? ".jpg" : extname(src).toLowerCase().replace(".jpeg", ".jpg");
if (![".jpg", ".png"].includes(ext)) { console.error(`${ext} is not supported (jpg or png)`); process.exit(1); }
const rel = `src/assets/${kind === "photo" ? "photos" : "illustrations"}/${id}${ext}`;
if (all[id] && all[id].file !== rel) { console.error(`"${id}" already exists as ${all[id].file}; remove its entry and file first to change its kind`); process.exit(1); }
mkdirSync(join(root, rel, ".."), { recursive: true });
execFileSync("magick", [resolve(src), ...(crop ? ["-crop", crop, "+repage"] : []), "-auto-orient", "-strip", "-resize", "2400x2400>", ...(ext === ".jpg" ? ["-quality", "90"] : []), join(root, rel)]);

const edits = `metadata stripped; long edge capped at 2400 px${crop ? `; cropped ${crop}` : ""}`;
all[id] = { ...(all[id] ?? { source: src, shows: "", faces: null, consent: null, alt: "" }), kind, file: rel, edits, sha256: createHash("sha256").update(readFileSync(join(root, rel))).digest("hex") };
writeFileSync(jf, JSON.stringify(all, null, 2) + "\n");
console.log(`${rel} written. Now edit src/data/images.json "${id}": source, shows, faces, consent, alt (and caption, place, date).`);
