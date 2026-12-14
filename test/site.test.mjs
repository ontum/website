// Contract checks over the source and the built site. Run `pnpm build` first (pnpm test does not build).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { lint, copyLint, citeLint } from "./claims.mjs";
import { PHOTO_CARDS, heroPhoto, ogHash } from "../scripts/og-hash.mjs";

const root = new URL("..", import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
assert.ok(existsSync(join(root, "dist")), "dist/ missing: run pnpm build");
const dist = walk(join(root, "dist"));
const pages = dist.filter((f) => f.endsWith(".html"));
const html = (f) => readFileSync(f, "utf8");
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ");

const COLOUR = /#[0-9a-f]{3,8}\b|\b(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color|color-mix)\(/i;
test("site CSS, <style> blocks and inline styles: no colour literals, no .ot-* selectors", () => {
  const srcFiles = walk(join(root, "src")).filter((f) => /\.(css|astro|tsx|md)$/.test(f));
  for (const f of srcFiles) {
    const raw = readFileSync(f, "utf8");
    const styles = [];
    if (f.endsWith(".css")) styles.push(raw.replace(/\/\*[\s\S]*?\*\//g, ""));
    else {
      styles.push(...[...raw.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]));
      styles.push(...[...raw.matchAll(/\bstyle=(?:"([^"]*)"|\{\{([\s\S]*?)\}\})/g)].map((m) => m[1] ?? m[2]));
    }
    for (const css of styles) {
      assert.doesNotMatch(css, COLOUR, `${f}: colour literal in style`);
      if (f.endsWith(".css") || css.includes("{")) assert.doesNotMatch(css, /\.ot-/, `${f}: selector targets .ot-*`);
    }
  }
  // Built HTML: inline style="" attributes are site-authored (@ontum/ui's own CSS lives in its stylesheet).
  for (const f of pages) for (const [, v] of html(f).matchAll(/\sstyle="([^"]*)"/g)) assert.doesNotMatch(v, COLOUR, `${f}: inline colour`);
});

// Scoped JS exception (PRODUCT-MEDIA plan P4/P5): one lazy loader, only on pages with a data-fx element; it imports the scene on demand.
const FX_PAGES = ["/kul", "/products"];
const gz = (f) => gzipSync(readFileSync(join(root, "dist", f))).length;
const loaderOf = (f) => /<script type="module" src="(\/_astro\/[^"]+\.js)"><\/script>/.exec(html(f))?.[1];
test("script rule: first-party JS only as the fx loader on fx pages; only other script src is Plausible, only when configured", () => {
  const js = dist.filter((f) => extname(f) === ".js").map((f) => f.slice(join(root, "dist").length + 1));
  assert.ok(js.every((f) => f.startsWith("_astro/")), "JS outside _astro");
  const loaders = new Set(pages.map(loaderOf).filter(Boolean));
  for (const f of pages) {
    const hasFx = html(f).includes("data-fx=");
    assert.equal(hasFx, FX_PAGES.some((p) => f.endsWith(`${p}.html`)), `${f}: data-fx only on the effect pages`);
    assert.equal(!!loaderOf(f), hasFx, `${f}: the loader script iff the page has a data-fx element`);
  }
  assert.equal(loaders.size, 1, "one shared loader");
  const [loader] = [...loaders];
  assert.ok(gz(loader.slice(1)) <= 1536, `loader ${gz(loader.slice(1))} B gzip > 1.5 KB`);
  const total = js.reduce((n, f) => n + gz(f), 0);
  assert.ok(total <= 160 * 1024, `fx JS ${total} B gzip > 160 KB`);
  // Same source as the build: Astro reads process.env first, then .env files.
  const envFile = ["", ".production"].map((x) => join(root, `.env${x}`)).filter(existsSync).map((f) => readFileSync(f, "utf8")).join("\n");
  const plausible = process.env.PUBLIC_PLAUSIBLE_DOMAIN || /^PUBLIC_PLAUSIBLE_DOMAIN=["']?([^"'\s]+)/m.exec(envFile)?.[1];
  for (const f of pages) {
    const tags = [...html(f).matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]);
    for (const a of tags) {
      if (/type="application\/ld\+json"/.test(a)) continue;
      if (/^ type="module" src="\/_astro\/[^"]+\.js"$/.test(a)) continue; // the fx loader, checked above
      const src = /\bsrc="([^"]+)"/.exec(a)?.[1];
      assert.ok(plausible && src === "https://analytics.stage.ontum.co/js/script.js" && a.includes(`data-domain="${plausible}"`), `${f}: disallowed <script ${a}>`);
    }
    assert.doesNotMatch(html(f), /\bon[a-z]+="/, `${f}: inline handler`);
  }
  if (!plausible) assert.ok(pages.every((f) => !html(f).includes("analytics.stage.ontum.co")));
});

const content0 = pages.filter((f) => !f.endsWith("404.html"));
test("JSON-LD parses and has required properties", () => {
  const need = { Product: ["name", "description", "brand", "offers"], SoftwareApplication: ["name", "applicationCategory", "operatingSystem"] };
  for (const f of pages) {
    if (f.endsWith("404.html")) continue;
    const blocks = [...html(f).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    assert.ok(blocks.length, `${f}: no JSON-LD`);
    for (const b of blocks) {
      assert.equal(b["@context"], "https://schema.org");
      for (const t of [].concat(b["@type"])) for (const k of need[t] ?? []) assert.ok(b[k], `${f}: ${t} missing ${k}`);
    }
  }
  const blocksOf = (p) => [...html(join(root, `dist/${p}.html`)).matchAll(/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const types = (p) => blocksOf(p).flatMap((b) => [].concat(b["@type"]));
  for (const p of ["index", "about"]) for (const t of ["Organization", "WebSite"]) assert.ok(types(p).includes(t), `${p} ${t}`);
  const org = blocksOf("index").find((b) => b["@type"] === "Organization");
  assert.equal(org.sameAs.length, 4);
  assert.ok(org.logo.endsWith("/logo.png") && org.legalName && org.foundingDate);
  const png = readFileSync(join(root, "dist/logo.png"));
  assert.ok(png.readUInt32BE(16) >= 112 && png.readUInt32BE(20) >= 112, "logo >=112px");
  const people = blocksOf("about").filter((b) => b["@type"] === "Person");
  assert.deepEqual(people.map((b) => b.name), ["Arjun Agarwal", "Stuti Agarwal", "Nissim D'Silva"]);
  assert.ok(people.every((b) => b.worksFor && b.jobTitle));
  for (const [p, t] of [["onboardai", "WebApplication"], ["kavach", "SoftwareApplication"], ["kavach/financeshield", "SoftwareApplication"], ["content-services", "Service"]]) assert.ok(types(p).includes(t), `${p} ${t}`);
  for (const p of ["kavach", "kavach/financeshield"]) assert.equal(blocksOf(p).find((b) => b["@type"] === "SoftwareApplication").applicationCategory, "BusinessApplication");
  // only real schema.org types; a made-up @type is silently ignored by crawlers
  const REAL = new Set(["Organization", "WebSite", "Person", "BreadcrumbList", "ListItem", "FAQPage", "Product", "SoftwareApplication", "WebApplication", "Service", "Article", "BlogPosting", "WebPage"]);
  for (const f of content0) for (const b of [...html(f).matchAll(/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]))) for (const t of [].concat(b["@type"])) assert.ok(REAL.has(t), `${f}: unknown @type ${t}`);
  // every @id reference resolves to a node with a name on the same page
  assert.ok(blocksOf("kavach").every((b) => !b.publisher || b.publisher.name), "publisher is a full reference node");
  assert.ok(!blocksOf("onboardai").some((b) => b.offers), "OnBoardAI has no offers");
  for (const p of ["kul", "ngos", "kavach", "schools", "content-services"]) assert.ok(types(p).includes("FAQPage"), `${p} FAQPage`);
  const kul = blocksOf("kul").find((b) => b["@type"].includes("Product"));
  assert.deepEqual(kul["@type"], ["Product", "SoftwareApplication"]);
  assert.equal(kul.offers["@type"], "AggregateOffer");
  assert.equal(kul.offers.lowPrice, 15000);
  assert.equal(kul.offers.priceCurrency, "INR");
  assert.equal(kul.operatingSystem, "Android");
});

const content = pages.filter((f) => !f.endsWith("404.html"));
const nameOf = (f) => f.replace(join(root, "dist"), "");

test("every page: one h1, unique title and description within limits, canonical, OG, breadcrumb JSON-LD", () => {
  const titles = new Set(), descs = new Set();
  for (const f of content) {
    const h = html(f);
    const title = /<title>([^<]*)<\/title>/.exec(h)[1];
    const desc = /<meta name="description" content="([^"]*)"/.exec(h)[1];
    assert.ok(title.length <= 60, `${nameOf(f)} title ${title.length}`);
    assert.ok(desc.length <= 155, `${nameOf(f)} description ${desc.length}`);
    assert.ok(!titles.has(title) && !descs.has(desc), `${nameOf(f)}: duplicate title/description`);
    titles.add(title); descs.add(desc);
    assert.match(h, /<link rel="canonical" href="https:\/\/www\.ontum\.co\/[^"]*">/);
    for (const p of ["og:title", "og:description", "og:url", "og:type", "og:image"]) assert.match(h, new RegExp(`property="${p}"`));
    assert.equal((h.match(/<h1[\s>]/g) || []).length, 1, `${nameOf(f)} h1 count`);
    assert.match(h, /<html lang="en">/);
    const isHome = nameOf(f) === "/index.html";
    assert.equal(/"@type":"BreadcrumbList"/.test(h), !isHome, `${nameOf(f)} BreadcrumbList`);
  }
  assert.equal(content.length, 28);
});

test("every page: answer is 40-60 words and the claims lint passes", () => {
  for (const f of content) {
    const h = html(f);
    if (/^\/blog\/[^/]+\.html$/.test(nameOf(f))) continue; // posts are the author's text, not answer-first pages
    if (/^\/contact\/(thanks|error)\.html$/.test(nameOf(f))) continue; // utility pages: short notices, noindex
    const answer = /<p class="answer"[^>]*>([^<]*)<\/p>/.exec(h)[1];
    const words = answer.trim().split(/\s+/).length;
    assert.ok(words >= 40 && words <= 60, `${nameOf(f)} answer is ${words} words`);
    const path = nameOf(f).replace(/\.html$/, "").replace(/^\/index$/, "/");
    const main = /<main[\s\S]*<\/main>/.exec(h)[0].replace(/<\/(p|h\d|li|div|summary|dt|dd|a|section)>/g, "$&\n");
    assert.deepEqual(lint(path, `${/<title>([^<]*)/.exec(h)[1]}\n${/name="description" content="([^"]*)/.exec(h)[1]}\n` + strip(main).replace(/[ \t]+/g, " "), h), [], nameOf(f));
  }
});

test("/kul copy: Offline headline and SCORM + xAPI present", () => {
  const text = strip(html(join(root, "dist/kul.html"))).replace(/\s+/g, " ");
  assert.match(text, /SCORM \+ xAPI/);
  assert.match(text, /Offline learning in a box\./);
  assert.match(text, /₹15,000/);
});

test("Home: exact lines, no named quotes or totals; About: V1, M2 and name line exact", () => {
  const norm = (s) => strip(s).replace(/&#39;/g, "'").replace(/\s+/g, " ");
  const about = norm(html(join(root, "dist/about.html")));
  for (const t of [
    "Everyone belongs in the community of learning, whether or not the internet reaches them.",
    "We build technology that brings the disconnected into the community of learning, and shows the people who fund it what changed.",
    "Kul comes from the Sanskrit for 'to include'.",
    "Arjun Agarwal", "CEO", "Stuti Agarwal", "COO", "Nissim D'Silva", "CTO", "info@ontum.co",
  ]) assert.ok(about.includes(t), `About missing: ${t}`);
  assert.doesNotMatch(about, /linkedin|\bCIN\b|U80903/i);
  const home = norm(html(join(root, "dist/index.html")));
  assert.doesNotMatch(home, /\d[\d,]*\+?\s*(learners|schools|students|boxes|users)/i);
});

test("/ngos has the knowledge-centres anchor", () => assert.match(html(join(root, "dist/ngos.html")), /id="knowledge-centres"/));

test("Header nav only links to built pages", () => {
  for (const f of pages) {
    const nav = /<nav class="ot-header__nav"[\s\S]*?<\/nav>/.exec(html(f))[0];
    for (const [, href] of nav.matchAll(/class="ot-header__link" href="([^"]+)"/g)) assert.ok(href.startsWith("/") ? exists(href) : true, href);
  }
});

// Internal links: every href/src starting with "/" resolves to a built file or an Amplify rule (rules.json absent in P0 = empty).
const rulesPath = join(root, "amplify/rules.json");
const rules = existsSync(rulesPath) ? JSON.parse(readFileSync(rulesPath, "utf8")) : [];
const ruleSources = rules.map((r) => r.source);
function exists(href) {
  const p = href.split(/[?#]/)[0];
  if (p === "/" ) return existsSync(join(root, "dist/index.html")) || ruleSources.includes("/");
  const cands = [p, `${p}.html`, `${p}/index.html`].map((c) => join(root, "dist", c));
  return cands.some((c) => existsSync(c) && statSync(c).isFile()) || ruleSources.includes(p);
}
test("internal links resolve", () => {
  const broken = [];
  for (const f of pages) for (const [, , href] of html(f).matchAll(/\b(href|src)="(\/[^"/][^"]*|\/)"/g)) if (!exists(href)) broken.push(`${f.replace(root, "")} -> ${href}`);
  assert.deepEqual(broken, []);
});

test("no hydration: no astro-island, client: markers, or scripts beyond ld+json and the gated Plausible tag", () => {
  // build deletes dist/_astro/client.*.js (an unreferenced React-integration runtime); this proves nothing needs it.
  for (const f of pages) {
    const h = html(f);
    assert.doesNotMatch(h, /astro-island|astro-slot|\bclient:[a-z]+|\bclient-url=|component-url=|<link[^>]+modulepreload/, `${f}: hydration marker`);
    for (const [, a] of h.matchAll(/<script\b([^>]*)>/g)) assert.ok(/type="application\/ld\+json"/.test(a) || /analytics\.stage\.ontum\.co\/js\/script\.js/.test(a) || /^ type="module" src="\/_astro\/[^"]+\.js"$/.test(a), `${f}: <script ${a}>`);
  }
});

test("every <video> is zero-JS safe: muted, inline, sized, preload none, no autoplay unless a motion-gated loop, AV1 then H.264", () => {
  let n = 0;
  for (const f of pages) for (const [, attrs, inner] of html(f).matchAll(/<video\b([^>]*)>([\s\S]*?)<\/video>/g)) {
    n++;
    for (const a of ["muted", "playsinline", "preload=\"none\"", "width=", "height="]) assert.ok(attrs.includes(a), `${f}: <video> lacks ${a}`);
    const srcs = [...inner.matchAll(/<source\b[^>]*>/g)].map((m) => m[0]);
    assert.ok(srcs.some((t) => /codecs=(&quot;|")av01/.test(t)) && srcs.some((t) => /video\/mp4/.test(t)), `${f}: <video> needs an AV1 and an H.264 source`);
    if (/\bautoplay\b/.test(attrs)) {
      // a loop autoplays only where every source is gated to wide screens with motion allowed, so phones and reduced motion fetch nothing
      assert.ok(/\bloop\b/.test(attrs) && /aria-hidden="true"/.test(attrs), `${f}: autoplay video must be a decorative loop`);
      for (const t of srcs) assert.match(t, /media="\(min-width: 900px\) and \(prefers-reduced-motion: no-preference\)/, `${f}: autoplay source not motion-gated`);
    } else { assert.match(attrs, /\bcontrols\b/, `${f}: a video without autoplay needs controls`); assert.match(attrs, /poster="[^"]+"/, `${f}: poster first`); }
  }
  assert.ok(n >= 2, "expected the tour and the connect loop");
});

test("JSON-LD bodies never contain a literal '</' (script breakout)", () => {
  for (const f of pages) for (const [, body] of html(f).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) assert.ok(!body.includes("</"), f);
  // the escape in JsonLd.astro: a hostile string must survive as data, not markup
  const esc = (d) => JSON.stringify(d).replace(/</g, "\\u003c");
  assert.equal(JSON.parse(esc({ a: "</script><b>" })).a, "</script><b>");
  assert.ok(!esc({ a: "</script>" }).includes("</"));
  assert.match(readFileSync(join(root, "src/components/JsonLd.astro"), "utf8"), /replace\(\/<\/g, "\\\\u003c"\)/);
});

test("og:image: every page points at a real 1200x630 PNG in dist", () => {
  for (const f of content) {
    const h = html(f);
    const src = /property="og:image" content="https:\/\/www\.ontum\.co(\/og\/[^"]+\.png)"/.exec(h)?.[1];
    assert.ok(src, `${nameOf(f)}: no og:image`);
    const png = readFileSync(join(root, "dist", src));
    assert.equal(png.subarray(1, 4).toString(), "PNG", src);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], src);
    assert.match(h, /property="og:image:width" content="1200"/);
    assert.match(h, /property="og:image:height" content="630"/);
    assert.match(h, /name="twitter:card" content="summary_large_image"/);
  }
});

test("no remote <img>: every image is self-hosted", () => {
  for (const f of content) {
    for (const [tag] of html(f).matchAll(/<img\b[^>]*>/g)) {
      for (const [, v] of tag.matchAll(/\b(?:src|srcset)="([^"]*)"/g)) assert.doesNotMatch(v, /(^|[\s,])(https?:)?\/\//, `${nameOf(f)}: remote image ${v}`);
    }
    assert.doesNotMatch(html(f), /wixstatic|wixmp/);
  }
});

test("Kenya page school count matches the schools totals entry", () => {
  const schools = JSON.parse(readFileSync(join(root, "src/data/totals.json"), "utf8")).find((t) => t.key === "schools");
  const k = strip(html(join(root, "dist/deployments/kenya-fcdc.html"))).replace(/\s+/g, " ");
  assert.match(k, new RegExp(`\\b${schools.parts.fcdc} schools`));
  assert.match(k, new RegExp(`Schools ${schools.parts.fcdc}\\b`));
  for (const n of k.match(/\b\d+ schools/g)) assert.equal(n, `${schools.parts.fcdc} schools`);
});

test("Jinja page school count matches the schools totals entry", () => {
  const schools = JSON.parse(readFileSync(join(root, "src/data/totals.json"), "utf8")).find((t) => t.key === "schools");
  const k = strip(html(join(root, "dist/deployments/jinja-uganda.html"))).replace(/\s+/g, " ");
  assert.match(k, new RegExp(`Schools ${schools.parts.jinja}\\b`));
});

test("totals are not shown while unconfirmed: no totals markup, no unconfirmed label or value in it", () => {
  const t = JSON.parse(readFileSync(join(root, "src/data/totals.json"), "utf8"));
  const h = html(join(root, "dist/deployments.html"));
  const block = /<div class="grid totals">[\s\S]*?<\/div><\/div>|<div class="grid totals">[\s\S]*?<\/div>/.exec(h)?.[0] ?? "";
  for (const x of t) {
    if (x.confirmedBy && x.confirmedAt) continue;
    assert.ok(!block.includes(x.label) && !block.includes(x.value.toLocaleString("en-IN")), `${x.key} rendered while unconfirmed`);
  }
  if (!t.some((x) => x.confirmedBy && x.confirmedAt)) assert.equal(block, "");
});

test("Drishti shows both confirmed halves; Jinja shows no quotes and no logos; no founding story", () => {
  const dr = strip(html(join(root, "dist/deployments/drishti-goa.html"))).replace(/\s+/g, " ");
  assert.match(dr, /Kul training/); assert.match(dr, /Kavach watchtower tablets/);
  assert.doesNotMatch(dr, /Lisa Driver/);
  const j = html(join(root, "dist/deployments/jinja-uganda.html"));
  assert.doesNotMatch(j, /William Black|Basilica Joy|<blockquote/);
  for (const f of content) assert.doesNotMatch(html(f), /co-founded Ontum Education with Jyoti|9th grade Physics teacher/);
});

test("deployment Article carries a Place with geo (Jinja) and partner organisations", () => {
  const b = [...html(join(root, "dist/deployments/jinja-uganda.html")).matchAll(/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((x) => x["@type"] === "Article");
  assert.equal(b.about["@type"], "Place");
  assert.ok(b.about.geo.latitude && b.about.geo.longitude);
  assert.deepEqual(b.mentions.map((o) => o.name), ["Aprender", "JET group"]);
});

test("compare pages: dated, every vendor row linked to its source", () => {
  for (const s of ["kolibri", "rachel", "internet-in-a-box"]) {
    const h = html(join(root, `dist/compare/${s}.html`));
    assert.match(h, /checked against[\s\S]*on 2026-12-09\./);
    assert.match(h, /Source: labs\/localbox\/docs\/research\//);
    assert.doesNotMatch(h, /lifetime|battery|Data Portal|\$750|Wikipedia Store/);
    assert.match(h, /<table class="ot-table">/);
    assert.match(h, /href="https:\/\/(learningequality\.org|worldpossible\.org|internet-in-a-box\.org)\//);
  }
});

test("blog: four posts with BlogPosting JSON-LD", () => {
  const posts = pages.filter((f) => /\/blog\/[^/]+\.html$/.test(f));
  assert.equal(posts.length, 4);
  for (const f of posts) {
    const b = [...html(f).matchAll(/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((x) => x["@type"] === "BlogPosting");
    assert.ok(b.author.name && b.datePublished && b.headline, f);
  }
});

test("redirects: every blog oldUrl is a 301 in amplify/rules.json to its post; the two off-brand 2021 posts go to /blog", () => {
  const rules = JSON.parse(readFileSync(join(root, "amplify/rules.json"), "utf8"));
  const src = (u) => rules.filter((r) => r.source === u);
  const dir = join(root, "src/content/blog");
  const files = readdirSync(dir);
  assert.equal(files.length, 4);
  for (const f of files) {
    const old = /^oldUrl: "([^"]+)"/m.exec(readFileSync(join(dir, f), "utf8"))[1];
    assert.deepEqual(src(old).map((r) => [r.target, r.status]), [[`/blog/${f.replace(/\.md$/, "")}`, "301"]], old);
  }
  for (const u of ["/post/living-jewellery-lessons-from-gold-covered-artifacts", "/post/ontum-s-first-intern-writes"]) assert.deepEqual(src(u).map((r) => [r.target, r.status]), [["/blog", "301"]], u);
  assert.equal(new Set(rules.map((r) => r.source)).size, rules.length, "duplicate source");
  for (const r of rules) assert.ok(r.target === "/blog" || exists(r.target), `${r.source} -> ${r.target} does not exist`);
});

test("og manifest: every page's PNG was rendered from its current <title>; no orphan PNGs", () => {
  const man = JSON.parse(readFileSync(join(root, "scripts/og-manifest.json"), "utf8"));
  const seen = new Set();
  for (const f of pages) { // includes 404: it has its own og image
    const h = html(f);
    const path = new URL(/<link rel="canonical" href="([^"]+)"/.exec(h)[1]).pathname;
    const slug = path === "/" ? "home" : path.slice(1).replace(/\//g, "-");
    seen.add(`${slug}.png`);
    assert.equal(man[slug], ogHash(/<title>([^<]*)<\/title>/.exec(h)[1], heroPhoto(h, slug)), `${slug}: title or hero photo changed, run node scripts/og.mjs and rebuild`);
  }
  assert.deepEqual(readdirSync(join(root, "public/og")).filter((n) => n.endsWith(".png")).sort(), [...seen].sort(), "orphan or missing PNG");
});

test("og photo cards: only Home, Jinja and Kenya, only from photos; every card is a 1200x630 PNG", () => {
  for (const slug of PHOTO_CARDS) {
    const f = join(root, "dist", slug === "home" ? "index.html" : `${slug.replace("deployments-", "deployments/")}.html`);
    assert.ok(heroPhoto(html(f), slug), `${slug}: no photo hero found, the card would silently fall back to text`);
  }
  assert.deepEqual(PHOTO_CARDS, ["home", "deployments-jinja-uganda", "deployments-kenya-fcdc"]);
  for (const f of pages) { // no other page may resolve a photo (an illustration hero never does)
    const slug = new URL(/<link rel="canonical" href="([^"]+)"/.exec(html(f))[1]).pathname.slice(1).replace(/\//g, "-") || "home";
    if (!PHOTO_CARDS.includes(slug)) assert.equal(heroPhoto(html(f), slug), null, slug);
  }
  for (const n of readdirSync(join(root, "public/og")).filter((n) => n.endsWith(".png"))) {
    const b = readFileSync(join(root, "public/og", n));
    assert.equal(b.readUInt32BE(16) + "x" + b.readUInt32BE(20), "1200x630", n);
  }
});

test("og manifest hash: a changed hero photo changes the hash even with the same title (fixture)", () => {
  const a = ogHash("<t>", { sha256: "aa" }), b = ogHash("<t>", { sha256: "bb" });
  assert.notEqual(a, b);
  assert.notEqual(a, ogHash("<t>", null));
  assert.equal(ogHash("<t>", null), createHash("sha1").update("<t>").digest("hex")); // text cards keep the old hash
});

test("Products: one nav item replaces Kul/OnBoardAI/Kavach; /products links every product; product crumbs run through Products", () => {
  const nav = (f) => [...(/<nav class="ot-header__nav"[\s\S]*?<\/nav>/.exec(html(f))[0]).matchAll(/class="ot-header__link" href="([^"]+)"/g)].map((m) => m[1]);
  const links = nav(join(root, "dist/index.html"));
  assert.equal(links[0], "/products");
  for (const l of ["/kul", "/onboardai", "/kavach"]) assert.ok(!links.includes(l), `${l} still in nav`);
  const prod = html(join(root, "dist/products.html"));
  for (const l of ["/kul", "/onboardai", "/kavach", "/kavach/financeshield", "/content-services"]) assert.ok(prod.includes(`href="${l}"`), `/products missing ${l}`);
  const trail = (p) => [...html(join(root, `dist/${p}.html`)).matchAll(/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((b) => b["@type"] === "BreadcrumbList").itemListElement.map((i) => i.name);
  for (const [p, want] of [["kul", ["Home", "Products", "Kul"]], ["onboardai", ["Home", "Products", "OnBoardAI"]], ["kavach", ["Home", "Products", "Kavach"]],
    ["content-services", ["Home", "Products", "Content services"]], ["kavach/financeshield", ["Home", "Products", "Kavach", "FinanceShield"]], ["products", ["Home", "Products"]]]) assert.deepEqual(trail(p), want, p);
  assert.match(html(join(root, "dist/kul.html")), /<a class="ot-breadcrumb__link" href="\/products">Products<\/a>/);
});

// ---- Copy diet and citations (plan 3.4, 3.8, Decision 6a) ----
const srcPages = readdirSync(join(root, "src/content/pages")).filter((f) => f.endsWith(".md")).map((f) => {
  const raw = readFileSync(join(root, "src/content/pages", f), "utf8");
  const path = /^path: "([^"]+)"/m.exec(raw)[1];
  const cites = [...(/^cites:\n((?:  - .*\n)+)/m.exec(raw)?.[1] ?? "").matchAll(/^  - "([^"]+)"/gm)].map((m) => m[1]);
  return { f, path, cites, dist: join(root, "dist", path === "/" ? "index.html" : `${path.slice(1)}.html`) };
});
test("copy diet: every page from src/content/pages passes copyLint", () => {
  assert.equal(srcPages.length, 14);
  for (const p of srcPages) assert.deepEqual(copyLint(html(p.dist)), [], p.path);
});
const decode = (t) => t.replace(/&#(x[0-9a-f]+|\d+);/gi, (_, n) => String.fromCodePoint(/^x/i.test(n) ? parseInt(n.slice(1), 16) : +n)).replace(/&(ndash|mdash);/g, (_, e) => (e === "ndash" ? "\u2013" : "\u2014"));
test("no em or en dash in the visible text of any built page (blog posts are verbatim, exempt)", () => {
  for (const f of pages.filter((f) => !f.includes("/blog/"))) assert.doesNotMatch(decode(strip(/<body[\s\S]*<\/body>/.exec(html(f))[0])), /[\u2013\u2014]/, nameOf(f));
});
// The research docs are internal and stay in the source monorepo. Set RESEARCH_REPO to its path to run this check.
const repo = process.env.RESEARCH_REPO ?? "";
test("citations: every page cites research-doc lines that exist and hold the page's numbers", { skip: !repo && "RESEARCH_REPO not set" }, () => {
  const lines = (p) => { const f = join(repo, p); return p.startsWith("labs/localbox/docs/research/") && existsSync(f) ? readFileSync(f, "utf8").split("\n") : null; };
  for (const p of srcPages) {
    assert.ok(p.cites.length, `${p.path} has no cites:`);
    assert.deepEqual(citeLint(p.cites, decode(strip(/<main[\s\S]*<\/main>/.exec(html(p.dist))?.[0] ?? "")), lines), [], p.path);
  }
});
