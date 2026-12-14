// Image rules: the pure gates (src/data/proof.ts), provenance and consent over src/data/images.json, the metadata scan, and the built HTML. Build first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, basename } from "node:path";
import { createHash } from "node:crypto";
import { imageAllowed, illustrationAllowed, renderAllowed, consentInScope, rawImages } from "../src/data/proof.ts";

const root = new URL("..", import.meta.url).pathname;
const images = JSON.parse(readFileSync(join(root, "src/data/images.json"), "utf8"));
const walk = (d) => (existsSync(d) ? readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name)) : []);
const rel = (f) => f.slice(root.length);

const photo = { file: "src/assets/photos/a.jpg", kind: "photo", source: "~/Desktop/Ontum/Kul2026.pptx · slide 27 · ppt/media/image26.jpg", alt: "Teachers outside a school", faces: true, consent: "user 2026-12-09" };
const approved = { promptApprovedBy: "u", promptApprovedAt: "d", outputApprovedBy: "u", outputApprovedAt: "d" };
const ill = { ...photo, kind: "illustration", file: "src/assets/illustrations/a.png", faces: false, ai: approved };
const ok = () => true;
const gate = (e, path, exists = ok) => imageAllowed("x", { x: e }, path, exists);

test("imageAllowed rejects what the plan says it rejects", () => {
  assert.throws(() => imageAllowed("nope", {}, "/", ok), /no provenance entry/);
  assert.throws(() => gate(photo, "/", () => false), /missing/);
  for (const p of ["/deployments/x", "/kul", "/about"]) assert.throws(() => gate(ill, p), /only photos/);
  assert.throws(() => gate({ ...ill, ai: { ...approved, outputApprovedAt: null } }, "/kavach"), /not approved/);
  assert.throws(() => gate({ ...ill, ai: { ...approved, promptApprovedBy: null } }, "/kavach"), /not approved/);
  assert.throws(() => gate({ ...ill, ai: undefined, consent: null }, "/kavach"), /no consent/);
  assert.throws(() => gate({ ...photo, consent: null }, "/"), /no consent/);
  assert.throws(() => gate({ ...photo, faces: false, consent: null }, "/"), /no consent/);
  assert.throws(() => gate({ ...photo, faces: null }, "/"), /faces must be/);
  assert.throws(() => gate({ ...photo, consent: "  " }, "/"), /no consent/);
  assert.throws(() => gate({ ...photo, faces: false, consent: "someone 2026-01-01" }, "/"), /unknown/);
  assert.throws(() => gate({ ...photo, source: "~/Downloads/other.pdf" }, "/"), /does not cover/);
  assert.throws(() => gate({ ...photo, source: "x ~/Desktop/Ontum/Kul2026.pptx" }, "/"), /does not cover/);
  assert.throws(() => gate({ ...photo, file: "src/assets/illustrations/a.png" }, "/"), /does not match/);
  assert.throws(() => gate({ ...ill, file: "src/assets/photos/a.jpg" }, "/kavach"), /does not match/);
  assert.throws(() => gate({ ...photo, alt: " " }, "/"), /alt text is empty/);
});

test("imageAllowed accepts a photo on a deployment page and an approved illustration on /kavach and blog covers", () => {
  assert.equal(gate(photo, "/deployments/jinja-uganda"), photo);
  assert.equal(gate(ill, "/kavach"), ill);
  assert.equal(gate({ ...ill, ai: undefined, consent: "user 2026-12-09", source: "Ontum's own illustration (user, 2026-12-09)" }, "/blog/x").kind, "illustration");
  assert.ok(consentInScope(photo));
  assert.ok(illustrationAllowed("/onboardai") && !illustrationAllowed("/deployments/kosh") && illustrationAllowed("/") && illustrationAllowed("/products"));
});

test("the Drive-photos consent covers only ontum-drive-photos/ sources, and the plain consent does not cover them", () => {
  const drive = { source: "ontum-drive-photos/FCDC- KENYA/PHOTO-2026-06-22-15-47-07 5.jpg", consent: "user 2026-12-09 (partner marketing consent)" };
  assert.ok(consentInScope(drive));
  assert.ok(!consentInScope({ ...drive, source: "~/Downloads/other/ontum-drive-photos/a.jpg" }));
  assert.ok(!consentInScope({ ...drive, source: "ontum-drive-photos/Other/a.jpg" }));
  assert.ok(!consentInScope({ ...drive, consent: "user 2026-12-09" }));
  assert.ok(!consentInScope({ ...drive, source: "~/Desktop/Ontum/Kul2026.pptx", consent: drive.consent }));
});

test("Drive photos: the source folder decides the place (Aprender-Uganda is Jinja only, FCDC- KENYA is Kenya only)", () => {
  const where = { "Aprender-Uganda": [/Jinja/, /Kenya/], "FCDC- KENYA": [/Kenya/, /Jinja|Uganda/] };
  let n = 0;
  for (const [id, e] of Object.entries(images)) {
    const dir = /^ontum-drive-photos\/([^/]+)\//.exec(e.source)?.[1];
    if (!dir) continue;
    const [want, never] = where[dir] ?? assert.fail(`${id}: unknown Drive folder ${dir}`);
    for (const text of [e.place ?? "", e.caption ?? ""]) assert.ok(want.test(text) && !never.test(text), `${id}: place/caption "${text}" does not match folder ${dir}`);
    n++;
  }
  assert.ok(n >= 10);
});

const og = new Set(Object.keys(JSON.parse(readFileSync(join(root, "scripts/og-manifest.json"), "utf8"))).map((slug) => `public/og/${slug}.png`)); // generated share cards
test("rawImages: a hand-written <img> must match its own entry; Markdown images are refused", () => {
  const imgs = { g: { ...photo, kind: "screenshot", file: "public/blog/g.gif", faces: false, alt: "A sheet" } };
  const tag = (o = "") => `<img src="/blog/g.gif" data-img="g" alt="A sheet"${o}>`;
  rawImages(`text ${tag()}`, imgs, "/blog/x", ok);
  assert.throws(() => rawImages('<img src="/blog/g.gif" alt="A sheet">', imgs, "/blog/x", ok), /no provenance/);
  assert.throws(() => rawImages(tag().replace("g.gif", "h.gif"), imgs, "/blog/x", ok), /src must be/);
  assert.throws(() => rawImages(tag().replace("A sheet", "Other"), imgs, "/blog/x", ok), /alt must equal/);
  assert.throws(() => rawImages(tag(), imgs, "/deployments/x", ok), /only photos/);
  assert.throws(() => rawImages("![x](a.png)", imgs, "/blog/x", ok), /Markdown images/);
});

test("provenance: every image file has exactly one entry, every entry's file exists, sha256 matches", () => {
  const files = [...walk(join(root, "src/assets")), ...walk(join(root, "public")), ...walk(join(root, "src/fx/models"))].map(rel)
    .filter((f) => /\.(jpe?g|png|gif|webp|avif|svg|mp4|webm)$|^src\/fx\/models\/[\w-]+\.js$/i.test(f) && !og.has(f) && !["public/logo.png", "public/icon.png", "public/apple-touch-icon.png"].includes(f)); // brand marks, not content images
  const byFile = Object.values(images).map((e) => e.file);
  for (const f of files) assert.equal(byFile.filter((x) => x === f).length, 1, `${f}: needs exactly one images.json entry`);
  for (const [id, e] of Object.entries(images)) {
    assert.ok(existsSync(join(root, e.file)), `${id}: ${e.file} missing`);
    assert.equal(createHash("sha256").update(readFileSync(join(root, e.file))).digest("hex"), e.sha256, `${id}: file changed without a new entry (re-run scripts/ingest.mjs)`);
  }
});

// Entry-level gate over every images.json entry, so a bad entry fails here even before any page uses it.
const checkAll = (all) => { for (const [id, e] of Object.entries(all)) { assert.equal(imageAllowed(id, all, e.kind === "photo" ? "/" : ["render", "video", "model"].includes(e.kind) ? "/kul" : "/blog/x", ok), e, id); if (e.ai) assert.notEqual(e.ai.style, "REALISTIC", `${id}: REALISTIC style is banned`); } };
test("every images.json entry passes the build gate, used or not", () => {
  checkAll(images);
  assert.throws(() => checkAll({ ...images, unused: { ...photo, alt: "" } }), /unused.*alt text is empty/);
  assert.throws(() => checkAll({ ...images, unused: { ...photo, consent: null } }), /unused.*no consent/);
});

test("ingest refuses ImageMagick coder prefixes, a bad crop, and a kind change on an existing id (before touching anything)", () => {
  const png = join(root, images["blog-principals"].file);
  const run = (...a) => spawnSync("node", [join(root, "scripts/ingest.mjs"), ...a], { encoding: "utf8" });
  assert.equal(run("text:hello", "zz-test").status, 1);
  assert.equal(run("http://x/y.png", "zz-test").status, 1);
  assert.equal(run(png, "zz-test", "--crop", "1x1+0+0;rm").status, 1);
  const kind = run(png, "blog-principals", "--kind", "photo");
  assert.equal(kind.status, 1); assert.match(kind.stderr, /already exists/);
  assert.equal(JSON.parse(readFileSync(join(root, "src/data/images.json"), "utf8"))["blog-principals"].kind, "illustration");
});

test("alt text: 8-125 chars, no 'image of', no filenames, no personal names unless team, illustrations say so", () => {
  for (const [id, e] of Object.entries(images)) {
    assert.ok(e.alt.length >= 8 && e.alt.length <= 125, `${id}: alt length ${e.alt.length}`);
    assert.doesNotMatch(e.alt, /^(an? )?(image|photo|picture) of/i, id);
    assert.doesNotMatch(e.alt, /IMG_|\.(jpe?g|png|gif)\b/i, id);
    if (!e.team) assert.doesNotMatch(e.alt, /\b(Arjun|Stuti|Nissim|Jyoti)\b/, `${id}: names only with team: true`);
    if (e.kind === "illustration") assert.match(e.alt, /^Illustration:/, id);
  }
});

// Signature scan for metadata (plan §4.4). ponytail: not a full parser; switch to `exiftool -j` in CI if a false negative ever shows up.
export function metaFinding(b) {
  if (b[0] === 0xff && b[1] === 0xd8) { // JPEG: walk segments to SOS
    for (let i = 2; i + 4 < b.length && b[i] === 0xff && b[i + 1] !== 0xda;) {
      const len = b.readUInt16BE(i + 2), m = b[i + 1], seg = b.subarray(i + 4, i + 2 + len);
      if (m === 0xe1) return "JPEG APP1 (Exif/XMP)";
      if (m > 0xe1 && m <= 0xef && m !== 0xe2 && seg.includes("GPS")) return "GPS in a JPEG segment";
      i += 2 + len;
    }
  } else if (b.subarray(1, 4).toString() === "PNG") {
    for (let i = 8; i + 8 <= b.length; i += 12 + b.readUInt32BE(i)) { const t = b.toString("latin1", i + 4, i + 8); if (["eXIf", "tEXt", "iTXt", "zTXt"].includes(t)) return `PNG ${t}`; }
  } else if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
    for (let i = 12; i + 8 <= b.length; i += 8 + b.readUInt32LE(i + 4) + (b.readUInt32LE(i + 4) & 1)) { const t = b.toString("latin1", i, i + 4); if (t === "EXIF" || t === "XMP ") return `WebP ${t}`; }
  } else if (b.toString("latin1", 4, 8) === "ftyp" && b.includes("Exif")) return "AVIF Exif item";
  return null;
}

test("metadata scan flags injected EXIF GPS and a PNG text chunk, and passes clean files", () => {
  const exif = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 20]), Buffer.from("Exif\0\0GPSLatitude"), Buffer.from([0xff, 0xd9])]);
  assert.match(metaFinding(exif), /JPEG APP1/);
  const gpsOnly = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xed, 0, 9]), Buffer.from("GPS...."), Buffer.from([0xff, 0xd9])]);
  assert.match(metaFinding(gpsOnly), /GPS/);
  assert.equal(metaFinding(Buffer.from([0xff, 0xd8, 0xff, 0xd9, 0, 0, 0, 0, 0, 0])), null);
  const png = (t) => Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), Buffer.from([0, 0, 0, 1]), Buffer.from(t), Buffer.alloc(5)]);
  assert.match(metaFinding(png("tEXt")), /tEXt/);
  assert.equal(metaFinding(png("IDAT")), null);
});

test("metadata: sources, public and built images carry none", () => {
  const files = [...walk(join(root, "src/assets")), ...walk(join(root, "public")), ...walk(join(root, "dist/_astro"))].filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f));
  for (const f of files) assert.equal(metaFinding(readFileSync(f)), null, `${rel(f)} carries metadata: re-ingest it with scripts/ingest.mjs`);
});

// Built HTML
assert.ok(existsSync(join(root, "dist")), "dist/ missing: run pnpm build");
const pages = walk(join(root, "dist")).filter((f) => f.endsWith(".html"));
assert.ok(pages.length > 0, "dist/ has no pages");
const path = (f) => "/" + rel(f).replace(/^dist\//, "").replace(/(index)?\.html$/, "").replace(/\/$/, "");
test("built HTML: every <img> is provenance-tagged, sized and lazy (one hero may be high priority, and first); pictures ship AVIF and WebP", () => {
  for (const f of pages) {
    const h = readFileSync(f, "utf8"), tags = [...h.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
    const high = tags.filter((t) => /fetchpriority="high"/.test(t));
    assert.doesNotMatch(h, /\sstyle=/, `${path(f)}: style attribute (CSP)`);
    assert.ok(high.length <= 1, `${path(f)}: more than one fetchpriority=high`);
    if (high.length) assert.equal(tags[0], high[0], `${path(f)}: the priority image must be the first <img>`);
    for (const t of tags) {
      if (/^<img\b[^>]*\bsrc="data:/.test(t)) continue;
      const id = /data-img="([^"]+)"/.exec(t)?.[1];
      assert.ok(id && images[id], `${path(f)}: <img> without a known data-img: ${t.slice(0, 80)}`);
      assert.match(t, /\balt="[^"]+"/, `${path(f)} ${id}: alt`);
      // the src must be this id's own file, so a hand-written <img> cannot borrow another entry's id
      const src = /\bsrc="([^"]+)"/.exec(t)[1], file = images[id].file;
      assert.ok(file.startsWith("public/") ? src === file.slice(6) : src.startsWith(`/_astro/${basename(file).replace(/\.\w+$/, "")}.`), `${path(f)}: ${id} src ${src} is not ${file}`);
      assert.match(t, /\bwidth="\d+"/, id); assert.match(t, /\bheight="\d+"/, id);
      if (!high.includes(t)) assert.match(t, /loading="lazy"/, `${path(f)} ${id}: not lazy`);
      if (images[id].kind !== "photo") assert.ok(["render", "video", "model"].includes(images[id].kind) ? renderAllowed(path(f)) : illustrationAllowed(path(f)), `${path(f)}: ${images[id].kind} ${id} outside the allowlist`);
    }
    for (const [pic] of h.matchAll(/<picture\b[\s\S]*?<\/picture>/g)) assert.ok(/type="image\/avif"/.test(pic) && /type="image\/webp"/.test(pic), `${path(f)}: <picture> lacks AVIF or WebP`);
  }
});

test("blog covers render as AVIF/WebP with srcset", () => {
  const h = readFileSync(join(root, "dist/blog/lost-in-instructions.html"), "utf8");
  assert.match(h, /<picture><source srcset="[^"]+ \d+w[^>]*type="image\/avif"/);
  assert.match(h, /<source srcset="[^"]+ \d+w[^>]*type="image\/webp"/);
  assert.match(h, /data-img="blog-lost-in-instructions"/);
});

test("renders, videos and models: only /, /products and /kul, and a visible caption that says render", () => {
  const r = { ...photo, kind: "render", file: "src/assets/illustrations/r.png", faces: false, source: "Ontum's own render (user, 2026-12-09)", caption: "Kul box (render)" };
  assert.equal(gate(r, "/kul"), r); assert.equal(gate(r, "/products"), r); assert.equal(gate(r, "/"), r);
  for (const p of ["/schools", "/blog/x", "/kavach"]) assert.throws(() => gate(r, p), /only photos/);
  assert.throws(() => gate({ ...r, caption: "Kul box" }, "/kul"), /says it is a render/);
  assert.throws(() => gate({ ...r, caption: undefined }, "/kul"), /says it is a render/);
  assert.equal(gate({ ...r, kind: "video", file: "public/media/x.mp4" }, "/kul").kind, "video");
  assert.equal(gate({ ...r, kind: "model", file: "src/fx/models/x.js", caption: undefined }, "/kul").kind, "model");
});

test("every <video> source and every model file is an images.json entry (kind video or model)", () => {
  const files = new Map(Object.values(images).map((e) => [e.file, e.kind]));
  for (const f of pages) for (const [, src] of readFileSync(f, "utf8").matchAll(/<source\b[^>]*\bsrc="(\/media\/[^"]+)"/g)) assert.equal(files.get("public" + src), "video", `${path(f)}: ${src} has no video entry`);
  for (const f of walk(join(root, "src/fx/models"))) assert.equal(files.get(rel(f)), "model", `${rel(f)}: needs a model entry`);
});
