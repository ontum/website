import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const root = new URL("..", import.meta.url).pathname;
const ALL = ["Button", "Badge", "Stat", "Card", "Section", "Heading", "Hero", "Bento", "MediaFrame", "Mark", "Field", "Callout", "Quote", "Header", "Footer", "Logo"];
const read = (p) => readFileSync(join(root, p), "utf8");

test("package exports point at real files", () => {
  const ex = JSON.parse(read("package.json")).exports;
  for (const [k, v] of Object.entries(ex)) for (const t of typeof v === "string" ? [v] : Object.values(v)) assert.ok(existsSync(join(root, t)), `${k} -> ${t}`);
  assert.ok(!Object.keys(ex).some((k) => k.includes("*")));
});

test("dist has the expected files", () => {
  for (const f of ["index.js", "index.d.ts", "styles.css", "tokens.css", "fonts.css", "components.css", "preview.html"]) assert.ok(existsSync(join(root, "dist", f)), f);
  for (const n of ALL) {
    assert.ok(existsSync(join(root, "dist", `${n}.js`)));
    assert.match(read(`dist/${n}.d.ts`), new RegExp(`export (interface|type) ${n}Props`));
  }
  assert.ok(readdirSync(join(root, "dist/fonts")).some((f) => f.endsWith(".woff2")));
});

const html = (el) => renderToStaticMarkup(el);
const h = React.createElement;

test("examples render under react-dom/server", async () => {
  const { examples } = await import("../dist/examples.js");
  for (const [name, C] of Object.entries(examples)) assert.doesNotThrow(() => html(h(C)), name);
});

test("Button", async () => {
  const { Button } = await import("../dist/Button.js");
  assert.match(html(h(Button, null, "x")), /^<button type="button" class="ot-btn ot-btn--primary">x<\/button>$/);
  assert.match(html(h(Button, { type: "submit" }, "x")), /type="submit"/);
  const m = html(h(Button, { variant: "mark", size: "lg", className: "extra", "data-x": "1", id: "i" }, "x"));
  assert.match(m, /class="ot-btn ot-btn--mark ot-btn--lg extra"/);
  assert.match(m, /data-x="1"/); assert.match(m, /id="i"/);
  assert.match(html(h(Button, { size: "sm" }, "x")), /ot-btn--sm/);
  assert.match(html(h(Button, { href: "/a" }, "x")), /^<a href="\/a" class="ot-btn ot-btn--primary">x<\/a>$/);
  const d = html(h(Button, { href: "/a", disabled: true }, "x"));
  assert.match(d, /aria-disabled="true"/); assert.match(d, /tabindex="-1"/); assert.match(d, /is-disabled/);
  assert.doesNotMatch(d, /href=|disabled=""/);
  assert.match(html(h(Button, { disabled: true }, "x")), /<button[^>]* disabled=""/);
});

test("Badge", async () => {
  const { Badge } = await import("../dist/Badge.js");
  const b = html(h(Badge, { tone: "error", className: "x", title: "t" }, "no"));
  assert.match(b, /class="ot-badge ot-badge--error x"/); assert.match(b, /title="t"/); assert.match(b, /ot-badge__dot/);
  assert.doesNotMatch(html(h(Badge, { dot: false }, "no")), /ot-badge__dot/);
});

test("Stat", async () => {
  const { Stat } = await import("../dist/Stat.js");
  const s = html(h(Stat, { label: "L", value: "V", delta: "D", tone: "good", className: "x", id: "i" }));
  assert.match(s, /^<dl [^>]*class="ot-stat ot-stat--good x"/); assert.match(s, /id="i"/);
  assert.match(s, /<dt class="ot-stat__label">L<\/dt><dd class="ot-stat__value">V<\/dd><dd class="ot-stat__delta">D<\/dd>/);
  assert.doesNotMatch(html(h(Stat, { label: "L", value: "V" })), /ot-stat__delta/);
});

test("Card", async () => {
  const { Card } = await import("../dist/Card.js");
  assert.match(html(h(Card, { className: "x", id: "i" }, "c")), /^<div id="i" class="ot-card x">c<\/div>$/);
  assert.match(html(h(Card, { as: "article", padding: "lg" }, "c")), /^<article class="ot-card ot-card--lg">/);
  assert.match(html(h(Card, { href: "/a", as: "article" }, "c")), /^<a href="\/a" class="ot-card ot-card--link">c<\/a>$/);
});

test("Section", async () => {
  const { Section } = await import("../dist/Section.js");
  const s = html(h(Section, { tone: "indigo", width: "wide", className: "x", id: "i" }, "c"));
  assert.match(s, /^<section id="i" class="ot-section ot-section--indigo x"><div class="ot-section__inner ot-section__inner--wide">c<\/div><\/section>$/);
  assert.match(html(h(Section, null, "c")), /ot-section--paper.*ot-section__inner--default/);
});

test("Heading: level is independent of size", async () => {
  const { Heading } = await import("../dist/Heading.js");
  const a = html(h(Heading, { level: 1, size: "md", eyebrow: "E", lede: "L", className: "x", id: "i" }, "T"));
  assert.match(a, /^<div id="i" class="ot-heading ot-heading--md x">/);
  assert.match(a, /<p class="ot-heading__eyebrow">E<\/p><h1 class="ot-heading__title">T<\/h1><p class="ot-heading__lede">L<\/p>/);
  const b = html(h(Heading, { level: 3, size: "display" }, "T"));
  assert.match(b, /<h3 class="ot-heading__title">T<\/h3>/); assert.match(b, /ot-heading--display/);
  assert.doesNotMatch(b, /eyebrow|lede/);
});

test("Hero: split container; Heading size hero", async () => {
  const { Hero } = await import("../dist/Hero.js");
  const { Heading } = await import("../dist/Heading.js");
  assert.match(html(h(Hero, { className: "x", id: "i" }, "c")), /^<div id="i" class="ot-hero x">c<\/div>$/);
  assert.match(html(h(Heading, { size: "hero" }, "T")), /ot-heading--hero/);
});

test("dark tokens also follow prefers-color-scheme, and light can be forced", () => {
  const t = read("src/tokens.css");
  assert.match(t, /@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme="light"\]\)/);
  for (const k of ["--ontum-fs-display-xl", "--ontum-fs-lede", "--ontum-fs-title-sm", "--ontum-fs-title-md", "--ontum-motion-reveal-ease"]) assert.ok(t.includes(k), k);
});

test("Mark", async () => {
  const { Mark } = await import("../dist/Mark.js");
  assert.match(html(h(Mark, { className: "x", id: "i" }, "m")), /^<mark id="i" class="ot-mark x">m<\/mark>$/);
});

test("Field: label, hint and error are wired for assistive tech", async () => {
  const { Field } = await import("../dist/Field.js");
  const f = html(h(Field, { id: "e", label: "Email", hint: "H", error: "Bad", name: "email", type: "email", className: "x" }));
  assert.match(f, /^<div class="ot-field x">/);
  assert.match(f, /<label class="ot-field__label" for="e">Email<\/label>/);
  assert.match(f, /<input [^>]*id="e"/); assert.match(f, /aria-invalid="true"/); assert.match(f, /aria-describedby="e-hint e-error"/);
  assert.match(f, /name="email"/); assert.match(f, /type="email"/);
  assert.match(f, /<p class="ot-field__hint" id="e-hint">H<\/p>/); assert.match(f, /<p class="ot-field__error" id="e-error">Bad<\/p>/);
  const t = html(h(Field, { id: "m", label: "Msg", multiline: true, rows: 3 }));
  assert.match(t, /<textarea [^>]*id="m"/); assert.match(t, /rows="3"/);
  assert.doesNotMatch(t, /aria-invalid|aria-describedby/);
  const only = (p) => html(h(Field, { id: "o", label: "L", ...p }));
  const hintOnly = only({ hint: "H" });
  assert.match(hintOnly, /aria-describedby="o-hint"/); assert.doesNotMatch(hintOnly, /aria-invalid|o-error/);
  const errOnly = only({ error: "E" });
  assert.match(errOnly, /aria-describedby="o-error"/); assert.match(errOnly, /aria-invalid="true"/); assert.doesNotMatch(errOnly, /o-hint/);
  const neither = only({});
  assert.doesNotMatch(neither, /aria-describedby|aria-invalid/);
  // caller's own aria attributes survive
  const mine = only({ hint: "H", error: "E", "aria-describedby": "mine" });
  assert.match(mine, /aria-describedby="mine o-hint o-error"/);
  assert.match(only({ "aria-describedby": "mine", "aria-invalid": true }), /aria-describedby="mine"[^>]*aria-invalid="true"|aria-invalid="true"[^>]*aria-describedby="mine"/);
});

test("Callout", async () => {
  const { Callout } = await import("../dist/Callout.js");
  const c = html(h(Callout, { tone: "warn", title: "T", className: "x", id: "i" }, "b"));
  assert.match(c, /^<aside role="note" id="i" class="ot-callout ot-callout--warn x">/);
  assert.match(c, /<p class="ot-callout__title">T<\/p><div class="ot-callout__body">b<\/div>/);
  assert.doesNotMatch(html(h(Callout, null, "b")), /__title/);
});

test("Quote is figure > blockquote + figcaption", async () => {
  const { Quote } = await import("../dist/Quote.js");
  const q = html(h(Quote, { name: "N", role: "R", org: "O", className: "x", id: "i" }, "words"));
  assert.match(q, /^<figure id="i" class="ot-quote x"><blockquote class="ot-quote__text">words<\/blockquote><figcaption class="ot-quote__by">/);
  assert.match(q, /<strong class="ot-quote__name">N<\/strong><span class="ot-quote__who">R, O<\/span>/);
  assert.doesNotMatch(html(h(Quote, { name: "N" }, "w")), /ot-quote__who/);
});

test("Header: landmarks, current page, native details menu", async () => {
  const { Header } = await import("../dist/Header.js");
  const links = [{ href: "/a", label: "A" }, { href: "/b", label: "B" }];
  const x = html(h(Header, { links, current: "/b", cta: h("i", null, "cta"), navLabel: "Site", className: "x", id: "i" }));
  assert.match(x, /^<header id="i" class="ot-header x">/);
  assert.match(x, /<nav class="ot-header__nav" aria-label="Site"><details class="ot-header__menu"><summary/);
  assert.match(x, /<a class="ot-header__link" href="\/a">A<\/a>/);
  assert.match(x, /<a class="ot-header__link" href="\/b" aria-current="page">B<\/a>/);
  assert.equal((x.match(/aria-current/g) || []).length, 1);
  assert.match(x, /<div class="ot-header__cta"><i>cta<\/i><\/div>/);
  assert.match(x, /<a class="ot-logo" href="\/"><svg viewBox="0 0 913 309" role="img" aria-label="Ontum" class="ot-logo__img">/);
  assert.match(html(h(Header, { links, navLabel: undefined })), /aria-label="Main"/);
});

test("Footer", async () => {
  const { Footer } = await import("../dist/Footer.js");
  const f = html(h(Footer, { columns: [{ title: "T", links: [{ href: "/a", label: "A" }] }], legal: "L", className: "x", id: "i" }));
  assert.match(f, /^<footer id="i" class="ot-footer x">/);
  assert.match(f, /<h2 class="ot-footer__title">T<\/h2>/); assert.match(f, /<a class="ot-footer__link" href="\/a">A<\/a>/);
  assert.match(f, /<p class="ot-footer__legal">L<\/p>/); assert.match(f, /class="ot-logo"/);
  assert.doesNotMatch(html(h(Footer, { columns: [] })), /__legal/);
});

test("Logo", async () => {
  const { Logo } = await import("../dist/Logo.js");
  const x = html(h(Logo, { className: "x", style: { height: 20 } }));
  assert.match(x, /^<svg viewBox="0 0 913 309" role="img" aria-label="Ontum" style="height:20px" class="ot-logo__img x">/);
  assert.match(x, /href="data:image\/webp;base64,/); assert.match(x, /fill="currentColor"/);
  const d = html(h(Logo, { title: "" })); assert.match(d, /aria-hidden="true"/); assert.doesNotMatch(d, /role=|aria-label/);
});

test("index.d.ts re-exports every component and its Props", () => {
  const idx = read("dist/index.d.ts");
  for (const n of ALL) { assert.match(idx, new RegExp(`export \\{ ${n} \\}`), n); assert.match(idx, new RegExp(`${n}Props`), n); }
});

test("README documents every component", () => {
  const md = read("README.md");
  for (const n of ALL) assert.match(md, new RegExp(`^## ${n}$`, "m"), n);
  for (const t of ["Table", "FAQ", "Breadcrumb"]) assert.match(md, new RegExp(`^## ${t} \\(CSS only\\)$`, "m"), t);
});

test("README prop tables only list props that exist in the emitted .d.ts", () => {
  const md = read("README.md");
  for (const n of ALL) {
    const sec = md.split(new RegExp(`^## ${n}$`, "m"))[1]?.split(/^## /m)[0] ?? "";
    const dts = read(`dist/${n}.d.ts`);
    const rows = sec.split("\n").filter((l) => /^\| /.test(l)).slice(2); // drop header + separator
    for (const row of rows) for (const [, prop] of row.split("|")[1].matchAll(/`([A-Za-z]+)`/g)) assert.match(dts, new RegExp(`\\b${prop}\\??:`), `${n}.${prop} in README but not in ${n}.d.ts`);
    if (["Heading", "Card", "Field", "Header", "Footer", "Quote", "Callout", "Section", "Button", "Badge", "Stat"].includes(n)) assert.ok(rows.length > 0, `${n} has a props table`);
  }
});

test("components are stateless: no hooks, no 'use client'", () => {
  for (const n of ALL) {
    const src = read(`src/${n}.tsx`);
    assert.doesNotMatch(src, /\buse[A-Z]\w*\(/, `${n} calls a hook`);
    assert.doesNotMatch(src, /use client/, n);
  }
});

test("css @import closure resolves and has no remote URLs", () => {
  const seen = new Set();
  const walk = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const css = readFileSync(file, "utf8");
    assert.doesNotMatch(css, /(https?:)?\/\/[a-z0-9]/i, `remote URL in ${file}`);
    for (const m of css.matchAll(/@import\s+"([^"]+)"/g)) { assert.ok(existsSync(join(dirname(file), m[1])), m[1]); walk(join(dirname(file), m[1])); }
    for (const m of css.matchAll(/url\("([^"]+)"\)/g)) assert.ok(existsSync(join(dirname(file), m[1])), m[1]);
  };
  walk(join(root, "dist/styles.css"));
  assert.equal(seen.size, 4);
});

test("ot-faq and ot-breadcrumb: CSS exists, example markup is native details/ol and documented", async () => {
  const css = read("src/components.css");
  for (const c of ["ot-faq", "ot-faq__item", "ot-faq__q", "ot-faq__a", "ot-breadcrumb", "ot-breadcrumb__list", "ot-breadcrumb__link"]) assert.match(css, new RegExp(`\\.${c}\\b`), c);
  const { CssOnlyExample } = await import("../dist/examples.js");
  const m = html(h(CssOnlyExample));
  assert.match(m, /<details class="ot-faq__item"[^>]*><summary class="ot-faq__q">/);
  assert.match(m, /<nav class="ot-breadcrumb" aria-label="Breadcrumb"><ol class="ot-breadcrumb__list">/);
  assert.match(m, /<li aria-current="page">Kul<\/li>/);
  assert.doesNotMatch(m, /<script|onclick/);
});

test("components.css has no colour literals", () => {
  assert.doesNotMatch(read("src/components.css"), /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
});

const showcaseFile = join(root, "../../docs/Ontum Brand Showcase.html"); // lives only in the source monorepo
test("palette equals the showcase :root", { skip: !existsSync(showcaseFile) && "brand showcase not in this repo" }, () => {
  const vars = (s) => Object.fromEntries([...s.matchAll(/(--ontum-[a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2].toLowerCase()]));
  const showcase = vars(readFileSync(showcaseFile, "utf8").split("</style>")[0]);
  const ours = vars(read("src/tokens.css").split("--ontum-yellow-hover")[0]);
  assert.equal(Object.keys(showcase).length, 19);
  assert.deepEqual(ours, showcase);
});

test("no dangerouslySetInnerHTML in src", () => {
  for (const f of readdirSync(join(root, "src"))) assert.ok(!read(`src/${f}`).includes("dangerouslySetInnerHTML"), f);
});

test("Bento: tile classes, whole-tile link, media slot", async () => {
  const { Bento, BentoTile } = await import("../dist/Bento.js");
  assert.match(html(h(Bento, { id: "b" }, "c")), /^<div id="b" class="ot-bento">c<\/div>$/);
  const a = html(h(BentoTile, { title: "T", href: "/x", span: "2x2", tone: "mint" }, h("p", null, "t")));
  assert.match(a, /class="ot-tile ot-tile--2x2 ot-tile--mint ot-tile--link"><h3><a href="\/x">T<\/a><\/h3><p>t<\/p>/);
  const b = html(h(BentoTile, { title: "T", media: h("img", { alt: "" }) }));
  assert.match(b, /ot-tile--media"><div class="ot-tile__media"><img alt=""\/><\/div><div class="ot-tile__body"><h3>T<\/h3>/);
  assert.doesNotMatch(b, /<a /);
});

test("MediaFrame: ratio classes, narrow ratio, caption", async () => {
  const { MediaFrame } = await import("../dist/MediaFrame.js");
  assert.match(html(h(MediaFrame, { ratio: "9x16", ratioNarrow: "4x5", caption: "C", captionId: "c" }, h("img", { alt: "" }))), /^<figure class="ot-media ot-media--9x16 ot-media--n-4x5"><div class="ot-media__box"><img alt=""\/><\/div><figcaption id="c">C<\/figcaption><\/figure>$/);
  assert.doesNotMatch(html(h(MediaFrame, null, "x")), /figcaption/);
});
