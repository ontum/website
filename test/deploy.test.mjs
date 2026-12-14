// Deploy-side contract (P3): Amplify rules, headers, crawl files, contact form markup. Reads dist/, so build first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");
const rules = JSON.parse(read("amplify/rules.json"));
const built = (p) => ["", ".html", "/index.html"].some((x) => { const f = join(root, "dist", p === "/" ? "/index.html" : p + x); return existsSync(f) && statSync(f).isFile(); });

// ONTUM-WEBSITE-PLAN section 3.6. Rows whose source equals the target ("/" and "/blog") are served as pages, not redirected:
// a rule for them would loop.
const MAP = {
  "/products-kul": "/kul", "/products-kosh": "/deployments/kosh", "/products-kavach": "/kavach", "/products-ai-services": "/content-services",
  "/software-solutions": "/", "/projects-6": "/deployments", "/case-study-kul": "/deployments/jinja-uganda", "/case-study-kosh": "/deployments/kosh",
  "/case-study-kavach": "/deployments/drishti-goa", "/inquiry-services-page": "/contact", "/book-online": "/contact?type=demo", "/website": "/",
  "/privacy-policy": "/privacy",
  "/post/when-the-internet-isn-t-an-option-learning-shouldn-t-stop-either": "/blog/when-the-internet-isnt-an-option",
  "/post/why-does-an-ed-tech-start-up-want-to-improve-classrooms": "/blog/why-an-edtech-startup-wants-better-classrooms",
  "/post/principals-with-principles": "/blog/principals-with-principles", "/post/lost-in-instructions": "/blog/lost-in-instructions",
  "/post/living-jewellery-lessons-from-gold-covered-artifacts": "/blog", "/post/ontum-s-first-intern-writes": "/blog",
  "/blog/categories/<*>": "/blog",
};
const matches = (pattern, path) => new RegExp("^" + pattern.split("<*>").map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$").test(path);

test("rules: every 3.6 row is a 301 to the exact target, nothing else but the final 404 rule", () => {
  const last = rules.at(-1);
  assert.deepEqual(last, { source: "/<*>", target: "/404.html", status: "404" });
  const redirects = rules.slice(0, -1);
  assert.deepEqual(Object.fromEntries(redirects.map((r) => [r.source, r.target])), MAP);
  assert.ok(redirects.every((r) => r.status === "301"));
  assert.equal(redirects.length, Object.keys(MAP).length, "duplicate source");
});

test("rules: every target is a built page; no rule shadows a real page or a later rule", () => {
  for (const r of rules) assert.ok(built(r.target.split("?")[0]), `${r.target} not in dist`);
  const pages = readdirSync(join(root, "dist"), { recursive: true }).filter((f) => f.endsWith(".html")).map((f) => "/" + f.replace(/(index)?\.html$/, "").replace(/\/$/, ""));
  rules.slice(0, -1).forEach((r, i) => {
    for (const p of pages) assert.ok(!matches(r.source, p), `${r.source} shadows page ${p}`);
    for (const later of rules.slice(i + 1, -1)) assert.ok(!matches(r.source, later.source), `${r.source} shadows later ${later.source}`);
  });
});

// customHttp.yml: tiny reader for the fixed shape we write (pattern + key/value pairs).
const headers = (() => {
  const out = []; let cur;
  for (const line of read("customHttp.yml").split("\n")) {
    const p = /^\s*- pattern: '([^']+)'/.exec(line); if (p) out.push((cur = { pattern: p[1], headers: {} }));
    const k = /^\s*- key: '([^']+)'/.exec(line); if (k) cur.key = k[1];
    const v = /^\s*value: (['"])(.*)\1\s*$/.exec(line); if (v) cur.headers[cur.key] = v[2];
  }
  return out;
})();
test("customHttp.yml: security headers and a CSP that allows exactly self, Plausible and the contact origin", () => {
  const all = headers.find((h) => h.pattern === "**/*").headers;
  assert.match(all["Strict-Transport-Security"], /^max-age=\d{7,}$/); // no includeSubDomains: stage subdomains must not be pinned
  assert.equal(all["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.equal(all["X-Content-Type-Options"], "nosniff");
  const csp = Object.fromEntries(all["Content-Security-Policy"].split(";").map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
  assert.deepEqual(csp, {
    "default-src": ["'self'"],
    "script-src": ["'self'", "https://analytics.stage.ontum.co"],
    "connect-src": ["'self'", "https://analytics.stage.ontum.co"],
    "img-src": ["'self'", "data:"], // data: because the @ontum/ui Logo inlines its raster as a data URI in the SVG
    "media-src": ["'self'"], // the Kul videos in public/media, first-party only
    "form-action": ["'self'", csp["form-action"]?.[1] ?? ""], // checked below: the one Function URL origin, never a wildcard
    "frame-ancestors": ["'none'"],
    "base-uri": ["'self'"],
  });
  assert.match(csp["form-action"][1], /^https:\/\/[a-z0-9-]+\.lambda-url\.ap-south-1\.on\.aws$/, "form-action must be one exact Function URL origin (no wildcard)");
  assert.match(headers.find((h) => h.pattern === "/_astro/*").headers["Cache-Control"], /immutable/);
  const media = headers.find((h) => h.pattern === "/media/*").headers["Cache-Control"]; // not hashed, so one week and never immutable
  assert.match(media, /max-age=604800/); assert.doesNotMatch(media, /immutable/);
});

test("built pages carry nothing a 'self' CSP would block: no inline <style> or style attributes", () => {
  for (const f of readdirSync(join(root, "dist"), { recursive: true }).filter((f) => f.endsWith(".html"))) {
    const h = readFileSync(join(root, "dist", f), "utf8");
    assert.doesNotMatch(h, /<style|\sstyle="/, f);
  }
});

test("robots.txt: sitemap pointer and AI crawlers allowed, or disallow-all with noindex on the staging build", () => {
  const robots = read("dist/robots.txt");
  const sample = read("dist/kul.html");
  if (/^Disallow: \/$/m.test(robots)) { assert.match(sample, /<meta name="robots" content="noindex"/); return; }
  assert.match(robots, /Sitemap: https:\/\/www\.ontum\.co\/sitemap-index\.xml/);
  for (const bot of ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"]) assert.match(robots, new RegExp(`User-agent: ${bot}\\nAllow: /`));
  assert.doesNotMatch(robots, /Disallow: \/\s*$/m);
});

test("sitemap lists only real indexable pages", () => {
  assert.ok(existsSync(join(root, "dist/sitemap-index.xml")));
  const urls = [...read("dist/sitemap-0.xml").matchAll(/<loc>https:\/\/www\.ontum\.co([^<]*)<\/loc>/g)].map((m) => m[1] || "/");
  assert.ok(urls.length >= 25);
  for (const u of urls) { assert.ok(built(u), `${u} not built`); assert.ok(!/^\/(404|contact\/(thanks|error))$/.test(u), `${u} must not be listed`); }
});

test("llms.txt follows the spec shape: H1, blockquote summary, H2 link lists; every link is a built page", () => {
  const t = read("dist/llms.txt");
  const lines = t.split("\n");
  assert.match(lines[0], /^# \S/);
  assert.match(lines.find((l, i) => i > 0 && l.trim()), /^> \S/);
  assert.ok(lines.filter((l) => /^## \S/.test(l)).length >= 2);
  const links = [...t.matchAll(/^- \[[^\]]+\]\(https:\/\/www\.ontum\.co([^)]*)\)/gm)].map((m) => m[1] || "/");
  assert.ok(links.length >= 10);
  for (const l of links) assert.ok(built(l), `llms.txt links to ${l}`);
  assert.ok(!/^- /m.test(t.replace(/^- \[[^\]]+\]\([^)]+\)(: .*)?$/gm, "")), "list items must be links");
});

test("contact form: POST, no JS, required fields, honeypot, action from PUBLIC_CONTACT_URL", () => {
  const h = read("dist/contact.html");
  const form = /<form[\s\S]*?<\/form>/.exec(h)[0];
  const envFile = existsSync(join(root, ".env")) ? read(".env") : "";
  const url = process.env.PUBLIC_CONTACT_URL || /^PUBLIC_CONTACT_URL=["']?([^"'\s]+)/m.exec(envFile)?.[1] || "https://contact.invalid/";
  assert.match(form, /<form[^>]*method="post"/);
  assert.ok(form.includes(`action="${url}"`));
  for (const n of ["name", "org", "email", "phone", "role", "type", "message", "hp_extra"]) assert.match(form, new RegExp(`name="${n}"`));
  for (const n of ["name", "email", "message"]) assert.match(form, new RegExp(`<(input|textarea)[^>]*name="${n}"[^>]*required|<(input|textarea)[^>]*required[^>]*name="${n}"`));
  assert.match(form, /type="email"/);
  assert.match(form, /<button[^>]*type="submit"/);
  assert.doesNotMatch(h, /<script(?![^>]*ld\+json)/);
  for (const p of ["contact/thanks", "contact/error"]) assert.match(read(`dist/${p}.html`), /<meta name="robots" content="noindex"/);
});

test("404 page: branded, noindex, offers a way home", () => {
  const h = read("dist/404.html");
  assert.match(h, /<meta name="robots" content="noindex"/);
  assert.match(h, /<h1[^>]*>[\s\S]*That page/);
  assert.match(h, /href="\/"/);
});

test("PUBLIC_CONTACT_URL: the contact page fails an Amplify build (AWS_BRANCH) when it is unset; local builds keep the fallback", () => {
  // The behaviour itself is built in test/build-fixture.test.mjs; this pins the guard and the fallback in the source.
  const src = read("src/pages/contact.astro");
  assert.match(src, /!import\.meta\.env\.PUBLIC_CONTACT_URL && process\.env\.AWS_BRANCH\) throw new Error/);
  assert.match(src, /PUBLIC_CONTACT_URL \|\| "https:\/\/contact\.invalid\/"/);
});
