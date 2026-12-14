// Browser gate: serves dist/ locally, blocks all non-localhost requests, and compares computed styles
// with the values in docs/Ontum Brand Showcase.html. Run: pnpm build && pnpm gate
// Env: PW_CORE = path to a package.json next to a playwright-core install (default: ../prince/client),
//      CHROME = chrome(-headless-shell) executable (default: newest in ~/Library/Caches/ms-playwright).
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { join, extname } from "node:path";
import { homedir } from "node:os";
const here = new URL("..", import.meta.url).pathname;
const require = createRequire(process.env.PW_CORE || join(here, "../prince/client/package.json"));
const { chromium } = require("playwright-core");
const findChrome = () => {
  const base = join(homedir(), "Library/Caches/ms-playwright");
  const d = readdirSync(base).filter((n) => n.startsWith("chromium_headless_shell-")).sort().pop();
  const arch = readdirSync(join(base, d)).find((n) => n.startsWith("chrome-headless-shell-"));
  return join(base, d, arch, "chrome-headless-shell");
};
const mime = { ".html": "text/html", ".css": "text/css", ".woff2": "font/woff2", ".js": "text/javascript" };
const server = createServer((q, r) => {
  try { const f = join(here, "dist", q.url === "/" ? "preview.html" : q.url.split("?")[0]); const b = readFileSync(f); r.writeHead(200, { "content-type": mime[extname(f)] || "application/octet-stream" }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(0);
const PORT = server.address().port;
const S = process.env.GATE_OUT || "/tmp";
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
const sizes = { sm: ["6px 12px", "13px", "6px"], md: ["10px 18px", "14px", "8px"], lg: ["14px 24px", "16px", "10px"] };
const variants = { primary: ["#4256a2", "#ffffff", "#293171"], secondary: ["#ffffff", "#293171", "#e8eaf5"], ghost: [null, "#4256a2", "#e8eaf5"], mark: ["#ffda3f", "#293171", "#ffd11a"] };
const tones = { neutral: ["#e8eaf5", "#293171"], live: ["#96d1ce", "#1a3a39"], warn: ["#ffda3f", "#293171"], error: ["#ecb1b5", "#5a1a25"], paused: ["#e2cda2", "#4a3a14"] };
const statDelta = { neutral: "#4256a2", good: "#3f716f", warn: "#b3425a" };
const b = await chromium.launch({ executablePath: process.env.CHROME || findChrome() });
const ctx = await b.newContext({ viewport: { width: 1400, height: 1400 } });
const page = await ctx.newPage();
const blocked = [];
await page.route("**/*", (r) => { const u = new URL(r.request().url()); if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return r.continue(); blocked.push(u.href); r.abort(); });
await page.goto(`http://localhost:${PORT}/preview.html`);
await page.evaluate(() => document.fonts.ready);
const out = []; let fail = 0;
const chk = (name, ok, extra = "") => { if (!ok) fail++; out.push(`${ok ? "PASS" : "FAIL"} ${name} ${extra}`); };
chk("fonts.check 600 Plex Sans", await page.evaluate(() => document.fonts.check('600 14px "IBM Plex Sans"')));
const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family + f.weight));
chk("woff2 loaded (not fallback)", loaded.some((l) => l.includes("Sans")), loaded.join(","));
chk("network: no external requests attempted", blocked.length === 0, JSON.stringify(blocked));
const css = (sel, props) => page.$eval(sel, (e, props) => { const c = getComputedStyle(e); return props.map((p) => c[p]); }, props);
for (const theme of ["light"]) {
  for (const [v, [bg, fg, hov]] of Object.entries(variants)) for (const [s, [pad, fs, rad]] of Object.entries(sizes)) {
    const sel = `#light .ot-btn--${v}${s === "md" ? ":not(.ot-btn--sm):not(.ot-btn--lg)" : ".ot-btn--" + s}:not(:disabled):not(a)`;
    const [cbg, cc, cp, cr, cfs, cfw, cff] = await css(sel, ["backgroundColor", "color", "padding", "borderRadius", "fontSize", "fontWeight", "fontFamily"]);
    const okBg = bg ? cbg === rgb(bg) : cbg === "rgba(0, 0, 0, 0)";
    chk(`Button ${v}/${s}`, okBg && cc === rgb(fg) && cp === pad.replace(/px/g, "px") && cr === rad && cfs === fs && cfw === "600" && cff.includes("IBM Plex Sans"), `${cbg} ${cc} ${cp} ${cr} ${cfs} ${cfw}`);
  }
  for (const [v, [, , hov]] of Object.entries(variants)) {
    const sel = `#light .ot-btn--${v}:not(.ot-btn--sm):not(.ot-btn--lg):not(:disabled):not(a)`;
    await page.hover(sel); await page.waitForTimeout(250);
    const [h] = await css(sel, ["backgroundColor"]);
    chk(`Button hover ${v}`, h === rgb(hov), h);
    await page.mouse.move(0, 0);
  }
  for (const [t, [bg, fg]] of Object.entries(tones)) {
    const sel = `#light .ot-badge--${t}`;
    const [cbg, cc, cp, cr, cfs, cfw, clh] = await css(sel, ["backgroundColor", "color", "padding", "borderRadius", "fontSize", "fontWeight", "lineHeight"]);
    chk(`Badge ${t}`, cbg === rgb(bg) && cc === rgb(fg) && cp === "3px 10px" && cr === "999px" && cfs === "12px" && cfw === "600" && clh === "16.8px", `${cbg} ${cc} ${cp} ${cr} ${cfs} ${cfw} ${clh}`);
  }
  const [sbg, sp, sr, ssh] = await css("#light .ot-stat", ["backgroundColor", "padding", "borderRadius", "boxShadow"]);
  chk("Stat card", sbg === rgb("#ffffff") && sp === "18px" && sr === "14px" && ssh.includes("rgba(41, 49, 113, 0.06) 0px 1px 2px") && ssh.includes("0px 0px 0px 1px"), `${sp} ${sr} ${ssh}`);
  const [lc, lfs, lfw, lls, lt] = await css("#light .ot-stat__label", ["color", "fontSize", "fontWeight", "letterSpacing", "textTransform"]);
  chk("Stat label (colour differs on purpose: #656a88)", lc === rgb("#656a88") && lfs === "11px" && lfw === "500" && lls === "0.88px" && lt === "uppercase", `${lc} ${lls}`);
  const [vc, vfs, vfw, vls, vlh] = await css("#light .ot-stat__value", ["color", "fontSize", "fontWeight", "letterSpacing", "lineHeight"]);
  chk("Stat value", vc === rgb("#293171") && vfs === "34px" && vfw === "700" && vls === "-0.34px" && vlh === "34px", `${vc} ${vfs} ${vfw} ${vls} ${vlh}`);
  for (const [t, c] of Object.entries(statDelta)) {
    const [dc, dfs, dfw] = await css(`#light .ot-stat--${t} .ot-stat__delta`, ["color", "fontSize", "fontWeight"]);
    chk(`Stat delta ${t}`, dc === rgb(c) && dfs === "12px" && dfw === "500", dc);
  }
}
const [dbg] = await css("#dark", ["backgroundColor"]);
chk("dark column bg = ink", dbg === rgb("#1a1d3a"), dbg);
await page.screenshot({ path: `${S}/preview.png`, fullPage: true });
// contrast of delta text on white, light theme
const lum = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0); };
for (const [t, c] of Object.entries(statDelta)) { const r = (1.05) / (lum(c) + 0.05); chk(`contrast delta ${t}`, r >= 4.5, `${r.toFixed(2)}:1`); }
// disabled link
const dis = await page.$eval("#light a.is-disabled", (e) => [e.getAttribute("aria-disabled"), e.getAttribute("tabindex"), e.hasAttribute("href"), getComputedStyle(e).opacity]);
chk("disabled link", dis[0] === "true" && dis[1] === "-1" && !dis[2] && dis[3] === "0.4", dis.join(","));

// ---- Phase 1: new components, responsive, contrast (both themes), keyboard, reduced motion, console ----
const hex2 = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m; };
const lumRGB = ([r, g, bl]) => [r, g, bl].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, c) => { const [x, y] = [lumRGB(hex2(a)), lumRGB(hex2(c))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pages = {};
for (const width of [375, 1280]) {
  const c2 = await b.newContext({ viewport: { width, height: 900 } });
  const p = await c2.newPage();
  const errs = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  p.on("pageerror", (e) => errs.push(String(e)));
  await p.route("**/*", (r) => { const u = new URL(r.request().url()); if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return r.continue(); blocked.push(u.href); r.abort(); });
  await p.goto(`http://localhost:${PORT}/preview.html`);
  await p.evaluate(() => document.fonts.ready);
  pages[width] = p;
  chk(`${width}px no horizontal overflow`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), await p.evaluate(() => `${document.documentElement.scrollWidth}/${window.innerWidth} ` + [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 5).map((e) => e.tagName + "." + e.className).join(",")));
  chk(`${width}px duplicate ids`, await p.evaluate(() => { const ids = [...document.querySelectorAll("[id]")].map((e) => e.id); return ids.length === new Set(ids).size; }));
  await p.screenshot({ path: `${S}/preview-${width}.png`, fullPage: true });
  for (const th of ["light", "dark"]) { await p.locator(`#${th}`).screenshot({ path: `${S}/preview-${th}-${width}.png` }); await p.locator(`#${th} .sink`).screenshot({ path: `${S}/kitchen-sink-${th}-${width}.png` }); }

  // Contrast: every visible text element, both themes (details opened so the mobile menu is covered).
  // CSS-only patterns: FAQ toggles by keyboard and shows a focus ring; breadcrumb separators render.
  chk(`${width}px ot-faq keyboard toggle + focus ring`, await p.evaluate(async () => {
    const d = document.querySelector("#light .ot-faq__item:not([open])"), s = d.querySelector("summary");
    s.focus(); const ring = getComputedStyle(s).outlineStyle !== "none" && s.matches(":focus-visible");
    s.click(); const opened = d.open; s.click();
    return ring && opened && !d.open;
  }));
  chk(`${width}px ot-breadcrumb separator`, await p.evaluate(() => getComputedStyle(document.querySelector("#light .ot-breadcrumb__list li + li"), "::before").content.includes("/")));
  await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  const items = await p.evaluate(() => {
    const bgOf = (e) => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; const a = c.match(/[\d.]+/g); if (a.length < 4 || +a[3] > 0) return c; } return "rgb(255, 255, 255)"; };
    const seen = new Set(), res = [];
    for (const e of document.querySelectorAll("#light *, #dark *")) {
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      if (e.closest(".is-disabled, :disabled")) continue; // inactive controls are exempt
      const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(e); if (cs.visibility === "hidden") continue;
      const th = e.closest("[data-theme]").dataset.theme, bg = bgOf(e);
      const k = [th, e.tagName, e.className, cs.color, bg, cs.fontSize].join("|");
      if (seen.has(k)) continue; seen.add(k);
      res.push({ th, label: e.tagName.toLowerCase() + (e.className ? "." + String(e.className).split(" ")[0] : ""), fg: cs.color, bg, fs: parseFloat(cs.fontSize), fw: +cs.fontWeight });
    }
    return res;
  });
  const bad = [], table = [];
  for (const it of items) {
    const need = it.fs >= 24 || (it.fs >= 18.66 && it.fw >= 700) ? 3 : 4.5, r = ratio(it.fg, it.bg);
    if (r < need) bad.push(`${it.th} ${it.label} ${it.fg} on ${it.bg} ${r.toFixed(2)} < ${need}`);
    table.push({ ...it, r, need });
  }
  const ph = await p.evaluate(() => [...document.querySelectorAll(".ot-field__control")].map((e) => [getComputedStyle(e, "::placeholder").color, getComputedStyle(e).backgroundColor, e.closest("[data-theme]").dataset.theme + (e.closest(".ot-section--indigo") ? "/band" : "")]));
  chk(`${width}px placeholder contrast >= 4.5 (${ph.length} fields)`, ph.length > 0 && ph.every(([f, g]) => ratio(f, g) >= 4.5), ph.map(([f, g, t]) => `${t} ${ratio(f, g).toFixed(2)}`).join(","));
  chk(`${width}px text contrast AA, light+dark (${items.length} text styles)`, bad.length === 0, bad.join(" ; "));
  if (width === 1280) {
    const min = (th) => Math.min(...table.filter((t) => t.th === th).map((t) => t.r)).toFixed(2);
    console.log(`contrast min light ${min("light")}:1, dark ${min("dark")}:1`);
    console.log("DARK CONTRAST TABLE (element | fg on bg | ratio | needs)");
    for (const t of table.filter((t) => t.th === "dark").sort((a, c) => a.r - c.r)) console.log(`  ${t.label} | ${t.fg} on ${t.bg} | ${t.r.toFixed(2)} | ${t.need}`);
  }
  await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = false)));

  // Keyboard: tab through everything; each focused element must show an outline >= 2px with >= 3:1 contrast.
  await p.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  const tabbed = new Set(), noRing = []; let n = 0;
  for (let i = 0; i < 150; i++) {
    await p.keyboard.press("Tab");
    const f = await p.evaluate(() => {
      const e = document.activeElement; if (!e || e === document.body) return null;
      if (e.dataset.k) return { dup: true };
      e.dataset.k = "1";
      const cs = getComputedStyle(e), r = e.getBoundingClientRect();
      let bg = "rgb(255, 255, 255)"; for (let a = e.parentElement; a; a = a.parentElement) { const c = getComputedStyle(a).backgroundColor, m = c.match(/[\d.]+/g); if (m.length < 4 || +m[3] > 0) { bg = c; break; } }
      return { label: e.tagName.toLowerCase() + "." + String(e.className).split(" ")[0], os: cs.outlineStyle, ow: parseFloat(cs.outlineWidth), oc: cs.outlineColor, bg, vis: r.width > 0 };
    });
    if (!f || f.dup) break;
    n++;
    if (f.os === "none" || f.ow < 2 || ratio(f.oc, f.bg) < 3) noRing.push(`${f.label} ${f.os} ${f.ow} ${f.oc} on ${f.bg}`);
    tabbed.add(f.label);
  }
  chk(`${width}px keyboard focus ring on all ${n} tab stops`, n > 20 && noRing.length === 0, noRing.join(" ; "));
  chk(`${width}px console clean`, errs.length === 0, errs.join(" ; "));

  // Header: menu behaviour per viewport.
  if (width === 375) {
    const open = () => p.$eval("#light .ot-header__menu", (d) => d.open), vis = () => p.$eval("#light .ot-header__link", (a) => a.checkVisibility());
    await p.locator("#light .ot-header__summary").first().focus();
    chk("375 menu closed initially, links hidden", !(await open()) && !(await vis()));
    await p.keyboard.press("Enter"); chk("375 menu opens with Enter, links visible", (await open()) && (await vis()));
    await p.keyboard.press("Enter"); chk("375 menu closes with Enter", !(await open()));
    await p.keyboard.press("Space"); chk("375 menu opens with Space", await open());
    await p.keyboard.press("Space"); chk("375 menu closes with Space", !(await open()));
    await p.locator("#light .ot-header__summary").first().click(); chk("375 menu opens by click", await open());
    await p.locator("#light .ot-header__summary").first().click(); chk("375 menu closes by click", !(await open()));
  } else {
    chk("1280 header links inline without opening the menu", await p.evaluate(() => { const l = document.querySelector("#light .ot-header__link"), s = document.querySelector("#light .ot-header__summary"); return l.checkVisibility() && getComputedStyle(s).display === "none"; }));
  }
}
// Computed styles of the new components (light, 1280). Values come from the showcase where it draws them.
{
  const p = pages[1280];
  const cs = (sel, props) => p.$eval(sel, (e, props) => { const c = getComputedStyle(e); return props.map((k) => c[k]); }, props);
  let v = await cs("#light .ot-card", ["backgroundColor", "borderRadius", "padding", "boxShadow"]);
  chk("Card", v[0] === rgb("#ffffff") && v[1] === "14px" && v[2] === "18px" && v[3].includes("rgba(41, 49, 113, 0.06) 0px 1px 2px"), v.join(" "));
  v = await cs("#light .ot-section--indigo", ["backgroundColor", "color"]);
  chk("Section indigo (hero band #293171, white text)", v[0] === rgb("#293171") && v[1] === rgb("#ffffff"), v.join(" "));
  v = await cs("#light .ot-section--paper", ["backgroundColor"]); chk("Section paper", v[0] === rgb("#f5f4f4"), v[0]);
  v = await cs("#light .sink .ot-heading__title", ["fontSize", "fontWeight", "lineHeight", "letterSpacing", "fontFamily"]);
  chk("Heading display (1280: 56px/700/1.1)", v[0] === "56px" && v[1] === "700" && v[2] === "61.6px" && v[3] === "-0.84px" && v[4].includes("IBM Plex Sans"), v.join(" "));
  v = await cs("#light .sink .ot-heading__eyebrow", ["fontSize", "letterSpacing", "textTransform", "color"]);
  chk("Heading eyebrow (11px, .12em, uppercase, lavender on indigo)", v[0] === "11px" && v[1] === "1.32px" && v[2] === "uppercase" && v[3] === rgb("#9e9be8"), v.join(" "));
  v = await cs("#light .sink .ot-heading__lede", ["color", "fontSize"]);
  chk("Heading lede (#c7c9e3 on indigo, as showcase hero sub-text)", v[0] === rgb("#c7c9e3") && v[1] === "16px", v.join(" "));
  v = await cs("#light .ot-mark", ["backgroundColor", "color", "borderRadius", "paddingLeft"]);
  chk("Mark (yellow, indigo text, 6px radius, .3em pad)", v[0] === rgb("#ffda3f") && v[1] === rgb("#293171") && v[2] === "6px" && parseFloat(v[3]) > 0, v.join(" "));
  v = await cs("#light .ot-field__control", ["borderTopColor", "borderRadius", "paddingTop", "fontSize", "backgroundColor"]);
  chk("Field control (ink-3 edge, 8px radius, 14px)", v[0] === rgb("#8a8fa6") && v[1] === "8px" && v[2] === "10px" && v[3] === "14px" && v[4] === rgb("#ffffff"), v.join(" "));
  v = await cs("#light .ot-field__label", ["fontSize", "fontWeight"]); chk("Field label", v[0] === "13px" && v[1] === "600", v.join(" "));
  v = await cs("#light .ot-field__error", ["color"]); chk("Field error colour (#b3425a)", v[0] === rgb("#b3425a"), v[0]);
  chk("Field a11y wiring (label for, aria-describedby targets exist, aria-invalid)", await p.evaluate(() => [...document.querySelectorAll("#light .ot-field")].every((f) => {
    const c = f.querySelector(".ot-field__control"), l = f.querySelector("label");
    return l.htmlFor === c.id && (c.getAttribute("aria-describedby") || "").split(" ").filter(Boolean).every((i) => document.getElementById(i)) && (!f.querySelector(".ot-field__error") || c.getAttribute("aria-invalid") === "true");
  })));
  for (const [t, bg, fg] of [["info", "#e8eaf5", "#293171"], ["ok", "#96d1ce", "#1a3a39"], ["warn", "#ffda3f", "#293171"], ["error", "#ecb1b5", "#5a1a25"]]) {
    v = await cs(`#light .ot-callout--${t}`, ["backgroundColor", "color", "borderRadius"]);
    chk(`Callout ${t}`, v[0] === rgb(bg) && v[1] === rgb(fg) && v[2] === "10px", v.join(" "));
  }
  chk("Callout is aside[role=note]", await p.$eval("#light .ot-callout", (e) => e.tagName === "ASIDE" && e.getAttribute("role") === "note"));
  chk("Quote semantics figure>blockquote+figcaption", await p.$eval("#light .ot-quote", (e) => e.tagName === "FIGURE" && e.children[0].tagName === "BLOCKQUOTE" && e.children[1].tagName === "FIGCAPTION"));
  v = await cs("#light .ot-quote", ["backgroundColor", "borderRadius", "padding"]); chk("Quote card", v[0] === rgb("#ffffff") && v[1] === "14px" && v[2] === "24px", v.join(" "));
  v = await cs("#light .ot-header .ot-logo__img", ["height", "color"]);
  chk("Logo (32px tall, wordmark navy #110056)", v[0] === "32px" && v[1] === rgb("#110056"), v.join(" "));
  v = await cs("#light .ot-header", ["backgroundColor", "borderBottomColor", "borderBottomWidth"]);
  chk("Header (white, 1px #ececf2 rule)", v[0] === rgb("#ffffff") && v[1] === rgb("#ececf2") && v[2] === "1px", v.join(" "));
  chk("Header bar height >= 60", await p.$eval("#light .ot-header__bar", (e) => e.getBoundingClientRect().height >= 60));
  v = await cs("#light .ot-header__link[aria-current]", ["backgroundColor", "color", "fontSize", "fontWeight", "padding", "borderRadius"]);
  chk("Header current link (showcase :144: #e8eaf5 / #293171, 14/500, 8px 12px, r6)", v[0] === rgb("#e8eaf5") && v[1] === rgb("#293171") && v[2] === "14px" && v[3] === "500" && v[4] === "8px 12px" && v[5] === "6px", v.join(" "));
  v = await cs("#light .ot-header__link:not([aria-current])", ["color"]); chk("Header idle link #4a4f6e", v[0] === rgb("#4a4f6e"), v[0]);
  chk("Header nav has aria-label", await p.$eval("#light .ot-header__nav", (e) => e.tagName === "NAV" && !!e.getAttribute("aria-label")));
  v = await cs("#light .ot-footer", ["backgroundColor", "color"]); chk("Footer indigo band", v[0] === rgb("#293171") && v[1] === rgb("#ffffff"), v.join(" "));
  chk("Footer is <footer>, columns titled", await p.$eval("#light .ot-footer", (e) => e.tagName === "FOOTER" && e.querySelectorAll("h2.ot-footer__title").length >= 2));
  v = await cs("#light .ot-footer .ot-logo__img", ["color"]); chk("Footer logo wordmark white on indigo", v[0] === rgb("#ffffff"), v[0]);
  v = await cs("#dark .ot-card", ["backgroundColor"]); chk("dark Card surface = #242850", v[0] === rgb("#242850"), v[0]);
  v = await cs("#dark .ot-field__control", ["borderTopColor", "backgroundColor"]); chk("dark Field edge ink-3 on #242850", v[0] === rgb("#8a8fa6") && v[1] === rgb("#242850"), v.join(" "));
  // light theme restored inside a dark ancestor
  v = await p.evaluate(() => { const d = document.createElement("div"); d.dataset.theme = "light"; d.innerHTML = '<p class="x">t</p>'; document.querySelector("#dark").append(d); const c = getComputedStyle(d).getPropertyValue("--ontum-bg").trim(); d.remove(); return c; });
  chk('data-theme="light" inside dark restores light tokens', v === "#f5f4f4", v);
  // reduced motion
  const dur = () => p.evaluate(() => ["#light .ot-btn", "#light .ot-header__link", "#light .ot-card--link"].map((s) => getComputedStyle(document.querySelector(s)).transitionDuration));
  const before = await dur();
  await p.emulateMedia({ reducedMotion: "reduce" });
  const after = await dur();
  chk("reduced motion removes transitions", before.every((d) => d !== "0s") && after.every((d) => d === "0s"), `${before} -> ${after}`);
}
// Hover contrast: hover every button/link, measure its text (and descendants) against the effective background.
{
  const p = pages[1280];
  await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  const sels = ".ot-btn:not(:disabled):not(.is-disabled), .ot-header__link, .ot-footer__link, .ot-card--link, .ot-logo";
  const n = await p.$$eval(sels, (l) => l.length);
  const rows = [], bad = [];
  for (let i = 0; i < n; i++) {
    const el = p.locator(sels).nth(i);
    if (!(await el.isVisible())) continue;
    await el.scrollIntoViewIfNeeded(); await el.hover(); await p.waitForTimeout(220);
    const r = await el.evaluate((e) => {
      const bgOf = (x) => { for (; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor, a = c.match(/[\d.]+/g); if (a.length < 4 || +a[3] > 0) return c; } return "rgb(255, 255, 255)"; };
      const out = [];
      for (const t of [e, ...e.querySelectorAll("*")]) {
        if (![...t.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue;
        const cs = getComputedStyle(t);
        out.push({ fg: cs.color, bg: bgOf(t), fs: parseFloat(cs.fontSize), fw: +cs.fontWeight });
      }
      return { out, th: e.closest("[data-theme]").dataset.theme, band: !!e.closest(".ot-section--indigo, .ot-footer"), label: e.tagName.toLowerCase() + "." + String(e.className).split(" ").slice(0, 2).join(".") };
    });
    for (const o of r.out) {
      const need = o.fs >= 24 || (o.fs >= 18.66 && o.fw >= 700) ? 3 : 4.5, q = ratio(o.fg, o.bg);
      rows.push({ q, label: `${r.th}${r.band ? "/band" : ""} ${r.label}` });
      if (q < need) bad.push(`${r.th}${r.band ? "/band" : ""} ${r.label} ${o.fg} on ${o.bg} ${q.toFixed(2)} < ${need}`);
    }
    await p.mouse.move(0, 0);
  }
  rows.sort((a, c) => a.q - c.q);
  console.log("lowest hover ratios: " + rows.slice(0, 5).map((x) => `${x.q.toFixed(2)} ${x.label}`).join(" | "));
  chk(`hover contrast AA, both themes + band (${rows.length} text samples on ${n} controls)`, rows.length > 20 && bad.length === 0, bad.join(" ; "));
  await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = false)));
}
// Simulated browser without ::details-content support (Firefox < 143, Safari < 18.4): the @supports block never matches.
{
  const c3 = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await c3.newPage();
  await p.route("**/components.css", async (r) => {
    const body = (await (await r.fetch()).text()).replace("@supports selector(::details-content)", "@supports (display: nonexistent-value)");
    await r.fulfill({ body, contentType: "text/css" });
  });
  await p.goto(`http://localhost:${PORT}/preview.html`);
  const q = (e) => p.$eval("#light .ot-header", e);
  chk("no-::details-content 1280: Menu toggle stays visible", await q((h) => getComputedStyle(h.querySelector(".ot-header__summary")).display !== "none"));
  chk("no-::details-content 1280: links hidden until opened", !(await q((h) => h.querySelector(".ot-header__link").checkVisibility())));
  await p.locator("#light .ot-header__summary").first().focus(); await p.keyboard.press("Enter");
  chk("no-::details-content 1280: links reachable via toggle (keyboard)", await q((h) => h.querySelector(".ot-header__link").checkVisibility()));
  await c3.close();
}
chk("network: still no external requests (all pages)", blocked.length === 0, JSON.stringify(blocked));
console.log(out.join("\n")); console.log(fail ? `FAILED ${fail}` : "ALL PASS");
server.close(); await b.close(); process.exit(fail ? 1 : 0);
