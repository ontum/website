// Fixtures: every banned phrase fails, the allowed forms pass.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lint, copyLint, citeLint, numberTokens } from "./claims.mjs";

const fails = [
  ["/kul", "Built by Ontum Studio.", /Ontum Studio/],
  ["/kul", "Supports H5P content.", /H5P/],
  ["/kul", "Supports SCORM content.", /SCORM outside/],
  ["/onboardai", "It works offline.", /offline/],
  ["/onboardai", "An on-box mentor.", /offline|on-box/],
  ["/onboardai", "Learn without internet.", /without internet/],
  ["/", "OnBoardAI also works offline today.", /near OnBoardAI/],
  ["/onboardai", "A job guarantee.", /placement claim/],
  ["/onboardai", "Students get placed at top firms.", /placement claim/],
  ["/onboardai", "Placement support.", /placement claim/],
  ["/kul", "Quote by Lisa Driver.", /Lisa Driver/],
  ["/schools", "Projects from ₹5L.", /price/],
  ["/kul", "From ₹20,000 per box.", /price/],
];
for (const [path, text, re] of fails) test(`fails: ${path} "${text}"`, () => assert.ok(lint(path, text).some((x) => re.test(x)), lint(path, text).join()));

test("fails: Kannada as a site language, quote, partner logo", () => {
  assert.ok(lint("/", "x", '<html lang="kn">').length);
  assert.ok(lint("/", "x", '<link hreflang="kn">').length);
  assert.ok(lint("/", "x", "<blockquote>hi</blockquote>").length);
  assert.ok(lint("/", "x", '<img src="/partner-jet.png">').length);
});

test("passes: SCORM + xAPI, only ₹15,000, Kul offline copy, Kannada content, offline apart from OnBoardAI", () => {
  assert.deepEqual(lint("/kul", "Works with SCORM + xAPI. From ₹15,000 per box. Content in Kannada. Works offline."), []);
  assert.deepEqual(lint("/", "Kul works offline. OnBoardAI is a mentor for job seekers."), []);
  assert.deepEqual(lint("/onboardai", "A mentor. Certificates."), []);
});

// ---- copyLint: build a minimal page, mutate it, expect the matching violation ----
const sec = (attrs, inner) => `<section ${attrs}>${inner}</section>`;
const hero = (h1 = "Learning with or without internet.", lede = "Short line.") => sec('id="hero" data-layout="split"', `<h1 class="ot-heading__title">${h1}</h1><p class="ot-heading__lede">${lede}</p><div class="hero-actions"><a class="ot-btn ot-btn--mark" href="/c">Talk to us</a></div>`);
const bento = (n, spans, tones) => sec(`id="b" data-layout="bento-A"`, `<div class="ot-bento" data-items="${n}">${spans.map((s, i) => `<div class="ot-tile ot-tile--${s} ot-tile--${tones[i]}"><h3>x</h3><p>y</p></div>`).join("")}</div>`);
const page = (...secs) => `<html><body><main>${secs.join("")}</main></body></html>`;
const words = (n) => Array(n).fill("w").join(" ");
const good = page(hero(), sec('id="short"', `<h2>In short</h2><p class="answer">${words(50)}</p>`), bento(3, ["2x2", "2x1", "2x1"], ["mint", "indigo", "sky"]), sec('id="faq" data-layout="faq"', `<h2>Questions</h2><p>${words(40)}</p>`));
const bad = [
  ["em dash", page(hero("Learning \u2014 anywhere.")), /dash/],
  ["en dash", page(hero("Learning 1\u20132.")), /dash/],
  ["13-word h1", page(hero(words(13))), /h1 is 13/],
  ["21-word sub-line", page(hero(undefined, words(21))), /sub-line is 21/],
  ["answer inside hero", page(sec('id="hero"', '<h1>x</h1><p class="answer">a</p>')), /answer paragraph/],
  ["9-word h2", page(hero(), sec('id="s"', `<h2>${words(9)}</h2>`)), /h2 is 9/],
  ["26-word block", page(hero(), sec('id="s" data-layout="list"', `<p>${words(26)}</p>`)), /block is 26/],
  ["filler word", page(hero(), sec('id="s"', "<p>We unlock learning.</p>")), /filler/],
  ["Step label", page(hero(), sec('id="s"', "<p>Step 1</p>")), /Step N/],
  ["4-word CTA", page(hero(), sec('id="s"', '<a class="ot-btn" href="/">What you can do</a>')), /CTA/],
  ["too many eyebrows", page(hero(), sec('id="s"', '<p class="ot-heading__eyebrow">a</p>'), sec('id="t"', '<p class="ot-heading__eyebrow">b</p>')), /eyebrows/],
  ["layout twice", page(hero(), sec('data-layout="list"', ""), sec('data-layout="list"', "")), /used twice/],
  ["three splits", page(sec('id="hero" data-layout="split"', "<h1>x</h1>"), sec('data-layout="split"', ""), sec('data-layout="split"', "")), /twice|in a row/],
  ["bento orphan cell", page(hero(), bento(3, ["2x2", "2x1", "1x1"], ["mint", "indigo", "sky"])), /orphan/],
  ["bento tile count", page(hero(), bento(4, ["2x2", "2x1", "2x1"], ["mint", "indigo", "sky"])), /3 tiles for 4/],
  ["bento one background", page(hero(), bento(3, ["2x2", "2x1", "2x1"], ["mint", "mint", "mint"])), /one background/],
];
for (const [name, html, re] of bad) test(`copyLint fails: ${name}`, () => assert.ok(copyLint(html).some((x) => re.test(x)), copyLint(html).join()));
test("copyLint passes: a clean page; the answer, #more prose and FAQ answers may be long", () => {
  assert.deepEqual(copyLint(good), []);
  assert.deepEqual(copyLint(page(hero(), sec('id="more" data-layout="prose"', `<p>${words(80)}</p>`))), []);
});

// ---- citeLint ----
const doc = ["from 15,000 per box", "", "four schools in 2025", "no figures"];
const rd = (p) => (p === "r.md" ? doc : null);
test("citeLint: numbers need a cite whose line holds one; cites must point at real lines", () => {
  assert.deepEqual(citeLint(["r.md:1"], "From \u20b915,000", rd), []);
  assert.deepEqual(citeLint([], "No numbers here", rd), []);
  assert.match(citeLint([], "4 schools", rd).join(), /no resolving cite/);
  assert.match(citeLint([], "50%", rd).join(), /no resolving cite/);
  assert.match(citeLint([], "four schools", rd).join(), /no resolving cite/, "number words count");
  assert.deepEqual(citeLint(["r.md:3"], "four schools in 2025", rd), []);
  assert.match(citeLint(["r.md:4"], "2025", rd).join(), /none of the page's numbers/, "a cite must hold a number of the page");
  assert.match(citeLint(["r.md:1"], "2025", rd).join(), /none of the page's numbers/);
  assert.match(citeLint(["r.md:9"], "x", rd).join(), /missing or blank/);
  assert.match(citeLint(["r.md:2"], "x", rd).join(), /missing or blank/);
  assert.match(citeLint(["r.md:1-9"], "x", rd).join(), /missing or blank/);
  assert.match(citeLint(["nope.md:1"], "x", rd).join(), /does not resolve/);
  assert.match(citeLint(["../r.md:1"], "x", (p) => doc).join(), /does not resolve/, "no .. in a cite path");
});
test("numberTokens: digits, rupee, percent and number words; not HTML5 or 16A", () => {
  assert.deepEqual(numberTokens("From \u20b915,000, 50% off, HTML5, 16A, four schools in 2025."), ["\u20b915,000", "50%", "2025", "four"]);
});
test("copyLint: filler (elevating, game-changers), entity-encoded dashes, and a missing <main>", () => {
  assert.ok(copyLint(page(hero(), sec('data-layout="prose"', "<p>We are elevating learning.</p>"))).some((x) => /filler/.test(x)));
  assert.ok(copyLint(page(hero(), sec('data-layout="prose"', "<p>Game-changers here.</p>"))).some((x) => /filler/.test(x)));
  assert.ok(copyLint(page(hero(), sec('data-layout="prose"', "<p>a &#8212; b and c &ndash; d</p>"))).some((x) => /dash/.test(x)));
  assert.ok(copyLint("<html><body><p>hi</p></body></html>").some((x) => /no <main>/.test(x)));
});
