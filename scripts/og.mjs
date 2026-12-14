// Renders public/og/<slug>.png (1200x630) for every built page, titled from the page's own <title>.
// Run after a build:  pnpm build && node scripts/og.mjs && pnpm build   (headless, local only; the PNGs are committed)
// slug = "home" for "/", otherwise the path with "/" as "-". Base.astro points og:image at the same name.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import { createRequire } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { chromium } from "playwright-core";
import { Logo } from "@ontum/ui";
import { heroPhoto, ogHash } from "./og-hash.mjs";

const root = new URL("..", import.meta.url).pathname;
const cssPath = createRequire(import.meta.url).resolve("@ontum/ui/ontum.css");
// Fonts inlined as data URIs: a file:// page cannot load cross-origin font files.
const css = readFileSync(cssPath, "utf8").replace(/url\(["']?(\.\/fonts\/[^"')]+)["']?\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(join(dirname(cssPath), f)).toString("base64")})`);
const base = join(homedir(), "Library/Caches/ms-playwright");
const d = readdirSync(base).filter((n) => n.startsWith("chromium_headless_shell-")).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).pop();
const exe = join(base, d, readdirSync(join(base, d)).find((n) => n.startsWith("chrome-headless-shell-")), "chrome-headless-shell");

const walk = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? (n === "_astro" ? [] : walk(join(dir, n))) : n.endsWith(".html") ? [join(dir, n)] : []));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (t) => t.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, hex, dec, name) => hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(+dec) : named[name] ?? m);
const pages = walk(join(root, "dist")).map((f) => {
  const html = readFileSync(f, "utf8");
  const path = new URL(/<link rel="canonical" href="([^"]+)"/.exec(html)[1]).pathname;
  const rawTitle = /<title>([^<]*)<\/title>/.exec(html)[1];
  const title = decode(rawTitle).replace(/ \| Ontum$/, "");
  const slug = path === "/" ? "home" : path.slice(1).replace(/\//g, "-");
  const photo = heroPhoto(html, slug);
  return { path, slug, title, photo, hash: ogHash(rawTitle, photo) };
});

// Orphans: a PNG whose page is gone must not ship.
mkdirSync(join(root, "public/og"), { recursive: true });
const keep = new Set(pages.map((p) => `${p.slug}.png`));
for (const f of readdirSync(join(root, "public/og"))) if (!keep.has(f)) rmSync(join(root, "public/og", f));
const b = await chromium.launch({ executablePath: process.env.CHROME || exe });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
// Photo card: the photo takes the right half (cover), the text stays on paper at the left.
const photoLayer = (ph) => `<style>h1{right:auto;width:520px;font-size:48px;top:190px}.url{right:auto;left:72px;bottom:112px;font-size:24px}.bar{bottom:72px}
.ph{position:absolute;right:0;top:0;width:560px;height:630px;background:url(data:image/jpeg;base64,${readFileSync(join(root, ph.file)).toString("base64")}) center/cover}</style><div class="ph"></div>`;
const logo = renderToStaticMarkup(createElement(Logo));
for (const { slug, title, photo } of pages) {
  await p.setContent(`<style>${css}
body{margin:0;width:1200px;height:630px;background:var(--ontum-paper);font-family:var(--ontum-font-sans);color:var(--ontum-indigo-900);position:relative;overflow:hidden}
.logo{position:absolute;left:72px;top:64px;color:var(--ontum-logo)}svg.ot-logo__img{display:block;width:180px;height:auto}
h1{position:absolute;left:72px;right:72px;top:200px;margin:0;font-size:64px;line-height:1.15;font-weight:700}
.bar{position:absolute;left:72px;bottom:72px;width:160px;height:16px;background:var(--ontum-yellow)}
.url{position:absolute;right:72px;bottom:64px;font-size:28px;color:var(--ontum-indigo-600)}</style>
<div class="logo">${logo}</div><h1>${esc(title)}</h1><div class="bar"></div><div class="url">www.ontum.co</div>${photo ? photoLayer(photo) : ""}`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: join(root, "public/og", `${slug}.png`) });
}
await b.close();
// Manifest, written only after every screenshot succeeded: sha1 of each page's raw <title> plus its hero photo's sha256 (photo cards only); a test fails when a title changes and the PNG was not re-rendered.
writeFileSync(join(root, "scripts/og-manifest.json"), JSON.stringify(Object.fromEntries(pages.map((p) => [p.slug, p.hash]).sort()), null, 2) + "\n");
console.log(`${pages.length} og images`);
