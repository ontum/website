// Headless browser gate over dist/. Run: pnpm build && pnpm gate
// Serves dist/ locally, aborts every non-localhost request (the Plausible origin is answered with an empty stub),
// and checks each page at 375, 390 and 1280 px, in light and dark (axe), with reduced motion so reveals sit at full opacity. Env: CHROME = chrome(-headless-shell) executable; GATE_OUT = screenshot dir.
import { createServer } from "node:http";
import { readFileSync, readdirSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join, extname, resolve, sep } from "node:path";
import { homedir } from "node:os";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";

const root = new URL("..", import.meta.url).pathname;
const OUT = process.env.GATE_OUT || join(root, "gate-out");
mkdirSync(OUT, { recursive: true });
const PAGES = ["/", "/products", "/kul", "/onboardai", "/kavach", "/kavach/financeshield", "/content-services", "/schools", "/ngos", "/about",
  "/deployments", "/deployments/jinja-uganda", "/deployments/kenya-fcdc", "/deployments/drishti-goa", "/deployments/kosh",
  "/compare", "/compare/kolibri", "/compare/rachel", "/compare/internet-in-a-box",
  "/blog", "/blog/when-the-internet-isnt-an-option", "/blog/why-an-edtech-startup-wants-better-classrooms", "/blog/principals-with-principles", "/blog/lost-in-instructions",
  "/contact", "/contact/thanks", "/contact/error", "/privacy", "/404"];
const PLAUSIBLE_HOST = "analytics.stage.ontum.co";
const axeSrc = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

const findChrome = () => {
  const base = join(homedir(), "Library/Caches/ms-playwright");
  const d = readdirSync(base).filter((n) => n.startsWith("chromium_headless_shell-")).sort().pop();
  const arch = readdirSync(join(base, d)).find((n) => n.startsWith("chrome-headless-shell-"));
  return join(base, d, arch, "chrome-headless-shell");
};
const mime = { ".html": "text/html", ".css": "text/css", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain", ".webp": "image/webp", ".png": "image/png", ".gif": "image/gif", ".avif": "image/avif", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".webm": "video/webm", ".js": "text/javascript" };
const server = createServer((q, r) => {
  const p = q.url.split("?")[0];
  // Resolve, then refuse anything outside dist/ (path traversal).
  const dist = resolve(root, "dist");
  let f; try { f = [p === "/" ? "/index.html" : p, p + ".html"].map((c) => resolve(dist, "." + decodeURIComponent(c))).find((c) => c.startsWith(dist + sep) && existsSync(c) && statSync(c).isFile()); } catch {}
  if (!f) { r.writeHead(404, { "content-type": "text/html" }); return r.end(readFileSync(resolve(dist, "404.html"))); }
  r.writeHead(200, { "content-type": mime[extname(f)] || "application/octet-stream" }); r.end(readFileSync(f));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const BASE = `http://127.0.0.1:${server.address().port}`;

let fail = 0;
const chk = (name, ok, extra = "") => { if (!ok) fail++; console.log(`${ok ? "PASS" : "FAIL"} ${name}${extra ? "  " + extra : ""}`); };
const browser = await chromium.launch({ executablePath: process.env.CHROME || findChrome() });

for (const path of PAGES) for (const width of [375, 390, 1280]) {
  const noHeroMark0 = /^\/blog\/[^/]+$/.test(path); // blog posts: author headline, may run longer
  const tag = `${path} @${width}`;
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const thirdParty = [], errors = [], scripts = [];
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return r.continue();
    if (u.hostname === PLAUSIBLE_HOST) return r.fulfill({ status: 200, contentType: "text/javascript", body: "" });
    thirdParty.push(u.href); r.abort();
  });
  page.on("request", (q) => { const h = new URL(q.url()).hostname; if (h !== "localhost" && h !== "127.0.0.1") if (h !== PLAUSIBLE_HOST) thirdParty.push(q.url()); if (q.resourceType() === "script") scripts.push(q.url()); });
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  const res = await page.goto(BASE + path, { waitUntil: "networkidle" });
  chk(`${tag} status 200 without redirect`, res.status() === 200 && res.url() === BASE + path);
  await page.evaluate(() => document.fonts.ready);
  chk(`${tag} no horizontal scroll`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  chk(`${tag} IBM Plex loaded`, await page.evaluate(() => document.fonts.check('600 16px "IBM Plex Sans"') && [...document.fonts].some((f) => f.family.includes("IBM Plex Sans") && f.status === "loaded")));
  chk(`${tag} no console errors`, errors.length === 0, errors.join(" | "));
  chk(`${tag} 0 third-party requests`, thirdParty.length === 0, thirdParty.join(","));
  // Only the fx pages may load the one lazy loader; everything else ships no script (the fx block checks the rest).
  const FXP = ["/kul", "/products"];
  const allowed = FXP.includes(path) ? scripts.filter((u) => !/FxLoader\.astro_astro_type_script_index_0_lang\.[\w-]+\.js$/.test(u)) : scripts;
  chk(`${tag} 0 script requests besides the fx loader (no Plausible configured)`, allowed.length === 0, allowed.join(","));

  await page.evaluate(axeSrc);
  const axe = await page.evaluate(() => axe.run(document, { resultTypes: ["violations"] }));
  const bad = axe.violations.filter((v) => ["serious", "critical"].includes(v.impact));
  chk(`${tag} axe 0 serious/critical`, bad.length === 0, bad.map((v) => `${v.id}(${v.nodes.length})`).join(","));

  // Dark mode follows prefers-color-scheme: same axe pass, same contrast rules.
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  const axeDark = await page.evaluate(() => axe.run(document, { resultTypes: ["violations"] }));
  const badDark = axeDark.violations.filter((v) => ["serious", "critical"].includes(v.impact));
  chk(`${tag} dark axe 0 serious/critical`, badDark.length === 0, badDark.map((v) => `${v.id}(${v.nodes.length})`).join(","));
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });

  // Layout checks (plan 3.4): hero text starts at the left; a split hero is two columns on wide screens; a bento fills its grid with no
  // three equal tiles in one row and no tile over the 2x2 span.
  const lay = await page.evaluate(() => {
    const h1 = document.querySelector("#hero h1"), hero = document.querySelector("#hero");
    const split = hero?.dataset.layout === "split" && hero.querySelector(".ot-hero figure");
    const fig = hero?.querySelector(".ot-hero figure"); // an imageBelow figure sits outside .ot-hero
    const out = { align: h1 ? getComputedStyle(h1).textAlign : "start", cols: split && fig ? Math.abs(fig.getBoundingClientRect().left - h1.getBoundingClientRect().left) > 100 : null, tiles: null };
    const tiles = [...document.querySelectorAll(".ot-bento > .ot-tile")].map((t) => t.getBoundingClientRect());
    if (tiles.length) {
      const rows = {}; for (const r of tiles) (rows[Math.round(r.top)] ||= []).push(Math.round(r.width) + "x" + Math.round(r.height));
      out.tiles = { threeEqual: Object.values(rows).some((r) => r.length >= 3 && new Set(r).size === 1) };
    }
    return out;
  });
  const hh = await page.evaluate(() => {
    const hero = document.querySelector("#hero"), h1 = hero?.querySelector("h1");
    const lines = h1 ? Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)) : 0;
    const wrapped = [...document.querySelectorAll(".ot-btn")].filter((b) => { const c = getComputedStyle(b); return b.getBoundingClientRect().height > parseFloat(c.paddingTop) + parseFloat(c.paddingBottom) + 2 + parseFloat(c.fontSize) * 1.7; }).map((b) => b.textContent.trim());
    return { lines, pad: hero ? parseFloat(getComputedStyle(hero).paddingTop) : 0, wrapped };
  });
  if (width === 1280 && !noHeroMark0) chk(`${tag} H1 is 2 lines or fewer`, hh.lines <= 2, `${hh.lines}`);
  if (width === 390 && !noHeroMark0) chk(`${tag} H1 is 3 lines or fewer at 390`, hh.lines <= 3, `${hh.lines}`); // /onboardai keeps "for them" so it may take 3
  chk(`${tag} hero padding-top 96px or less`, hh.pad <= 96, `${hh.pad}`);
  chk(`${tag} every CTA on one line`, hh.wrapped.length === 0, hh.wrapped.join("|"));
  chk(`${tag} hero text left aligned`, ["start", "left"].includes(lay.align), lay.align);
  if (width === 1280 && lay.cols !== null) chk(`${tag} split hero shows text and image side by side`, lay.cols);
  if (width === 1280 && lay.tiles) chk(`${tag} bento has no row of three equal tiles`, !lay.tiles.threeEqual);

  // Computed styles come from --ontum-* tokens: resolve each token through a probe element and compare.
  const noHeroMark = /^\/blog\/[^/]+$/.test(path); // explicit allowlist: blog posts show the author's headline plain
  const style = await page.evaluate((noHeroMark) => {
    const probe = document.createElement("i"); document.body.append(probe);
    const resolve = (prop, token) => { probe.style.cssText = ""; probe.style[prop] = `var(${token})`; return getComputedStyle(probe).getPropertyValue(prop.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())); };
    const cs = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e) : { color: "", backgroundColor: "", fontFamily: "" }; }; // a missing element fails the check, it does not crash the run
    const pairs = {
      "page color = --ontum-text": [cs(".site").color, resolve("color", "--ontum-text")],
      "page background = --ontum-bg": [cs(".site").backgroundColor, resolve("backgroundColor", "--ontum-bg")],
      "page font = --ontum-font-sans": [cs(".site").fontFamily.replace(/"/g, ""), resolve("fontFamily", "--ontum-font-sans").replace(/"/g, "")],
      "hero h1 color = --ontum-heading": [cs("#hero h1").color, resolve("color", "--ontum-heading")],
    };
    if (!noHeroMark) pairs["hero Mark background = --ontum-mark"] = [cs("#hero mark").backgroundColor, resolve("backgroundColor", "--ontum-mark")];
    pairs["CTA background = --ontum-mark"] = [cs(".ot-btn--mark").backgroundColor, resolve("backgroundColor", "--ontum-mark")];
    return pairs;
  }, noHeroMark);
  const tokens = ["--ontum-text", "--ontum-bg", "--ontum-font-sans", "--ontum-heading", "--ontum-mark"];
  const defined = await page.evaluate((ts) => ts.filter((t) => !getComputedStyle(document.documentElement).getPropertyValue(t).trim()), tokens);
  chk(`${tag} tokens defined`, defined.length === 0, defined.join(","));
  for (const [name, [got, want]] of Object.entries(style)) chk(`${tag} ${name}`, got === want && !!want, `${got}`);

  if (width === 375) {
    await page.keyboard.press("Tab"); // walk to the Menu summary (logo link comes first)
    for (let i = 0; i < 4 && !(await page.evaluate(() => document.activeElement?.matches("summary.ot-header__summary"))); i++) await page.keyboard.press("Tab");
    const onSummary = await page.evaluate(() => document.activeElement?.matches("summary.ot-header__summary"));
    await page.keyboard.press("Enter");
    chk(`${tag} Header menu opens by keyboard`, onSummary && await page.evaluate(() => document.querySelector("details.ot-header__menu").open));
    await page.screenshot({ path: join(OUT, `kul-${width}-menu.png`) });
    await page.keyboard.press("Enter");
  }
  await page.screenshot({ path: join(OUT, `${path.slice(1).replace(/\//g, "-") || "home"}-${width}.png`), fullPage: true });
  await ctx.close();
}

// First viewport (plan 3.8): the hero CTA is visible without scrolling at 390x844 and 1280x800.
for (const path of PAGES.filter((p) => !p.startsWith("/blog/") && !["/404", "/contact/thanks", "/contact/error"].includes(p))) for (const [w, h] of [[390, 844], [1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.route("**/*", (r) => (["localhost", "127.0.0.1"].includes(new URL(r.request().url()).hostname) ? r.continue() : r.abort()));
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  const cta = await page.evaluate(() => { const b = document.querySelector("#hero .ot-btn"); return b ? b.getBoundingClientRect().bottom <= window.innerHeight : null; });
  if (cta !== null) chk(`${path} @${w}x${h} hero CTA in the first viewport`, cta);
  await ctx.close();
}
// Motion allowed: scroll reveals must end visible and never hide content (the other passes run with reduced motion).
for (const path of ["/", "/kul", "/products"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  await page.route("**/*", (r) => (["localhost", "127.0.0.1"].includes(new URL(r.request().url()).hostname) ? r.continue() : r.abort()));
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  const n = await page.evaluate(() => document.querySelectorAll(".ot-bento > .ot-tile, .rows > li").length);
  let hidden = 0;
  for (let i = 0; i < n; i++) {
    await page.evaluate((i) => document.querySelectorAll(".ot-bento > .ot-tile, .rows > li")[i].scrollIntoView({ block: "center" }), i);
    await page.waitForTimeout(150);
    hidden += await page.evaluate((i) => (getComputedStyle(document.querySelectorAll(".ot-bento > .ot-tile, .rows > li")[i]).opacity === "1" ? 0 : 1), i);
  }
  chk(`${path} reveals end visible (${n} items, motion allowed)`, hidden === 0, `${hidden} not at opacity 1`);
  await ctx.close();
}
// Unknown path: the branded 404 page with a real 404 status (the Amplify 404 rule does this live).
{
  const page = await browser.newPage();
  const res = await page.goto(BASE + "/no-such-page");
  chk("unknown path answers 404 with the branded page", res.status() === 404 && /That page/.test(await page.locator("h1").innerText()));
  await page.close();
}
// The form posts with JavaScript off. The Function URL is stubbed: the stub answers like the Lambda (303 to thanks) and records the body.
{
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  const action = readFileSync(join(root, "dist/contact.html"), "utf8").match(/<form[^>]*action="([^"]+)"/)[1];
  let posted = "";
  await page.route(action, (r) => { posted = `${r.request().method()} ${r.request().postData()}`; r.fulfill({ status: 303, headers: { location: `${BASE}/contact/thanks` } }); });
  await page.goto(BASE + "/contact");
  await page.fill("#name", "Gate Test"); await page.fill("#email", "gate@example.org"); await page.fill("#message", "Hello from the gate");
  await Promise.all([page.waitForURL(`${BASE}/contact/thanks`), page.click("button[type=submit]")]);
  chk("contact form posts with JS off and lands on /contact/thanks", /^POST /.test(posted) && /name=Gate\+Test/.test(posted) && /email=gate%40example\.org/.test(posted) && /hp_extra=(&|$)/.test(posted), posted);
  await ctx.close();
}
// Video (P3): the connect loop plays on wide screens (AV1, then the H.264 fallback with the AV1 source removed) and fetches nothing on phones or under reduced motion. Chrome fetches an autoplay loop even offscreen, so on wide screens the only media request allowed is the one matching loop file.
for (const [name, w, rm, noAv1] of [["wide", 1280, "no-preference", false], ["wide, AV1 removed", 1280, "no-preference", true], ["phone", 390, "no-preference", false], ["reduced motion", 1280, "reduce", false]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, reducedMotion: rm });
  const page = await ctx.newPage(); const media = [];
  page.on("request", (q) => { if (q.url().includes("/media/")) media.push(q.url()); });
  if (noAv1) await page.route("**/kul", async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/<source[^>]*av1[^>]*>/g, "") }); });
  await page.goto(BASE + "/kul", { waitUntil: "networkidle" });
  chk(`/kul ${name}: video requests are only the matching loop`, name.startsWith("wide") ? media.every((u) => u.includes(noAv1 ? "connect-light.h264.mp4" : "connect-light.av1.webm")) : media.length === 0, media.join(","));
  await page.evaluate(() => document.querySelector("video[autoplay]").scrollIntoView());
  await page.waitForTimeout(2500);
  const v = await page.evaluate(() => { const e = document.querySelector("video[autoplay]"); return { src: e.currentSrc, t: e.currentTime }; });
  if (name.startsWith("wide")) chk(`/kul ${name}: loop plays`, v.t > 0.5 && v.src.includes(noAv1 ? ".h264.mp4" : ".av1.webm"), `${v.src.split("/").pop()} t=${v.t.toFixed(1)}`);
  else chk(`/kul ${name}: loop fetches no video`, !v.src && media.length === 0, `${v.src}`);
  await ctx.close();
}

// fx (P4): the loader on every effect page, the 3D scene only on click; reduced motion and no-JS keep the stills.
const FX = ["/kul", "/products"];
for (const path of FX) {
  for (const [name, opts, init] of [["default", {}], ["phone", { viewport: { width: 390, height: 844 } }], ["reduced motion", { reducedMotion: "reduce" }],
    ["save-data", {}, () => Object.defineProperty(navigator, "connection", { value: { saveData: true } })],
    ["no webgl2", {}, () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === "webgl2" ? null : g.call(this, t, ...a); }; }],
    ["no JS", { javaScriptEnabled: false }]]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts });
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage(); const js = [], errs = [];
    page.on("request", (q) => { if (q.resourceType() === "script") js.push(q.url().split("/").pop()); });
    page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); }); page.on("pageerror", (e) => errs.push(String(e)));
    await page.goto(BASE + path, { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    const canvas = await page.evaluate(() => !!document.querySelector("canvas"));
    if (name === "default" || name === "phone") {
      const tag = name === "phone" ? `${path} fx @390` : `${path} fx`;
      chk(`${tag}: loader only, no scene before a click`, js.length <= 3 && js.every((f) => !/^scene/.test(f)) && !canvas, js.join(","));
      {
        await page.locator("[data-fx-go]").scrollIntoViewIfNeeded(); await page.locator("[data-fx-go]").click(); await page.waitForSelector(".fx-canvas", { timeout: 20000 });
        const sz = await page.evaluate(() => { const c = document.querySelector(".fx-canvas"); return [c.clientWidth, c.clientHeight]; });
        chk(`${tag}: View in 3D mounts a sized, aria-hidden canvas`, sz[0] > 200 && sz[1] > 100 && (await page.getAttribute(".fx-canvas", "aria-hidden")) === "true", sz.join("x"));
        // the alpha canvas must not show the still or the loop through it
        chk(`${tag}: live scene hides the still and the loop`, await page.evaluate(() => [...document.querySelectorAll("[data-fx-live] picture, [data-fx-live] video")].every((e) => getComputedStyle(e).visibility === "hidden") && !!document.querySelector("[data-fx-live] video")));
      }
      chk(`${tag}: no console errors`, errs.length === 0, errs.join(" | "));
    } else if (name !== "no JS") { // reduced motion, Save-Data and no WebGL2 all bail: stills only, no chunks
      chk(`${path} fx ${name}: no canvas, no scene chunk`, !canvas && js.every((f) => !/^scene/.test(f)), js.join(","));
      chk(`${path} fx ${name}: View in 3D stays hidden`, (await page.locator("[data-fx-go]").count()) === 0 || !(await page.locator("[data-fx-go]").isVisible()));
    } else {
      chk(`${path} fx no JS: no canvas, no View in 3D button`, !canvas && (await page.locator("[data-fx-go]").count() === 0 || !(await page.locator("[data-fx-go]").isVisible())));
    }
    await ctx.close();
  }
}

await browser.close(); server.close();
console.log(fail ? `\nGATE FAIL (${fail})` : "\nGATE PASS");
process.exit(fail ? 1 : 0);
