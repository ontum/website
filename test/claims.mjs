// Claims lint (ONTUM-WEBSITE-PLAN section 3.8). Pure: lint(path, text, rawHtml) -> list of violations.
// text = visible text, one block per line (so headings do not merge); split into sentences so "near OnBoardAI" means the same sentence.
export function lint(path, text, raw = "") {
  const v = [];
  if (/Ontum Studio/i.test(text)) v.push("Ontum Studio");
  if (/H5P/i.test(text)) v.push("H5P");
  if (/Lisa Driver/i.test(text)) v.push("Lisa Driver");
  const scoremless = text.replace(/SCORM \+ xAPI/g, "");
  if (/SCORM/i.test(scoremless)) v.push("SCORM outside 'SCORM + xAPI'");
  const onboard = /\/onboardai$/.test(path) ? [text] : text.split(/(?<=[.!?])\s+|\n/).filter((s) => /OnBoardAI/i.test(s));
  for (const s of onboard) {
    if (/offline|on-box|without internet/i.test(s)) v.push(`offline/on-box/without internet near OnBoardAI: ${s.slice(0, 50)}`);
    if (/job guarantee|placement|placed at/i.test(s)) v.push(`placement claim near OnBoardAI: ${s.slice(0, 50)}`);
  }
  if (/\blang="kn"|hreflang="kn"/i.test(raw)) v.push("Kannada as a site language");
  const bad = (text.match(/₹\s?[\d,]+/g) || []).filter((a) => a !== "₹15,000");
  if (bad.length) v.push(`price ${bad.join(",")}`);
  if (/<blockquote|class="[^"]*\bot-quote/.test(raw)) v.push("quote rendered (needs consent: true; none consented yet)");
  if (/<img[^>]+(partner|logo-)/i.test(raw)) v.push("partner logo img (needs logoApproved)");
  return v;
}

// ---- Copy diet lint (ONTUM-WEBSITE-PRODUCT-MEDIA-PLAN section 3.4 and 3.8). Pure: copyLint(html) -> violations. ----
// Run on the pages built from src/content/pages (articles, blog and deployments keep their own length).
export const FILLER = /\b(elevat(e|es|ed|ing)|seamless(ly)?|unleash(es|ed)?|empower(s|ed|ing)?|revolutioni[sz]e[sd]?|cutting-edge|leverag(e|es|ed|ing)|unlock(s|ed|ing)?|transform(s|ed|ing|ative)?|game-changers?)\b/i;
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;
const plain = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&#(x[0-9a-f]+|\d+);/gi, (_, n) => String.fromCodePoint(n[0] === "x" || n[0] === "X" ? parseInt(n.slice(1), 16) : +n)).replace(/&(ndash|mdash|quot|lt|gt|amp);/g, (_, e) => ({ ndash: "\u2013", mdash: "\u2014", quot: '"', lt: "<", gt: ">", amp: "&" })[e]).replace(/\s+/g, " ").trim();
const FAMILIES = ["split", "bleed", "list", "stat-row", "faq", "prose", "facts", "map"]; // map: the deployments map (src/components/DeployMap.astro)
export function copyLint(html) {
  const v = [];
  const body = /<body[\s\S]*<\/body>/.exec(html)?.[0] ?? html;
  const main = /<main[\s\S]*<\/main>/.exec(html)?.[0] ?? "";
  if (!main) v.push("page has no <main>");
  const sections = [...main.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section>/g)].map((m) => ({ attrs: m[1], inner: m[2] }));
  const dashes = plain(body).match(/[–—]/g);
  if (dashes) v.push(`${dashes.length} em or en dash in visible copy`);
  const eyebrows = (main.match(/ot-heading__eyebrow/g) || []).length;
  if (eyebrows > Math.ceil(sections.length / 3)) v.push(`${eyebrows} eyebrows in ${sections.length} sections`);
  const hero = sections.find((s) => /\bid="hero"/.test(s.attrs));
  if (hero) {
    const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(hero.inner)?.[1] ?? "";
    // ponytail: one user-approved exception (the OnBoardAI promise, 14 words); a new exception needs the user's OK too
    if (words(plain(h1)) > 12 && !/never does the work for them/.test(plain(h1))) v.push(`hero h1 is ${words(plain(h1))} words (max 12): ${plain(h1)}`);
    const lede = /ot-heading__lede">([\s\S]*?)<\/p>/.exec(hero.inner)?.[1];
    if (lede && words(plain(lede)) > 20) v.push(`hero sub-line is ${words(plain(lede))} words (max 20)`);
    if (/class="answer"|ot-breadcrumb/.test(hero.inner)) v.push("hero holds the answer paragraph or the breadcrumb (they sit outside it)");
    const els = ["<h1", "ot-heading__lede", "ot-heading__eyebrow", "hero-actions", 'class="price"'].filter((k) => hero.inner.includes(k)).length;
    if (els > 4) v.push(`hero has ${els} text elements (max 4)`);
  }
  for (const [, h] of main.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)) if (words(plain(h)) > 8) v.push(`h2 is ${words(plain(h))} words (max 8): ${plain(h)}`);
  // body blocks: answer, FAQ answers and #more prose are exempt
  const blocks = sections.filter((s) => !/\bid="(more|faq)"/.test(s.attrs)).map((s) => s.inner.replace(/<p class="answer"[^>]*>[\s\S]*?<\/p>/g, ""));
  for (const b of blocks) for (const [, p] of b.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)) if (words(plain(p)) > 25) v.push(`block is ${words(plain(p))} words (max 25): ${plain(p).slice(0, 50)}`);
  const mainText = plain(main);
  const f = FILLER.exec(mainText); if (f) v.push(`filler word "${f[0]}"`);
  if (/\bStep \d\b/.test(mainText)) v.push('"Step N" label');
  for (const [, t] of body.matchAll(/<(?:a|button)\b[^>]*class="[^"]*\bot-btn\b[^"]*"[^>]*>([\s\S]*?)<\/(?:a|button)>/g)) if (words(plain(t)) > 3) v.push(`CTA "${plain(t)}" is over 3 words`);
  // layout families: each once per page (bento once per composition), at most 2 split in a row
  const layouts = sections.map((s) => /\bdata-layout="([^"]+)"/.exec(s.attrs)?.[1]).filter(Boolean);
  for (const l of layouts) if (!FAMILIES.includes(l) && !/^bento-[A-Z]$/.test(l)) v.push(`unknown data-layout "${l}"`);
  for (const l of new Set(layouts)) if (layouts.filter((x) => x === l).length > 1) v.push(`layout "${l}" used twice`);
  if (/split,split,split/.test(layouts.join(","))) v.push("more than 2 split sections in a row");
  for (const s of sections.filter((x) => /data-layout="bento-/.test(x.attrs))) {
    const n = +/data-items="(\d+)"/.exec(s.inner)?.[1];
    const tiles = [...s.inner.matchAll(/class="ot-tile ([^"]*)"/g)].map((m) => m[1]);
    if (tiles.length !== n) v.push(`bento has ${tiles.length} tiles for ${n} items`);
    const cells = tiles.reduce((a, c) => { const m = /\bot-tile--(\d)x(\d)\b/.exec(c); return a + (m ? m[1] * m[2] : 0); }, 0);
    if (cells % 4) v.push(`bento fills ${cells} cells on a 4-column grid (orphan cell)`);
    if (new Set(tiles.map((c) => /ot-tile--(?!link|media|\d)([a-z]+)/.exec(c)?.[1] ?? "paper")).size < 2) v.push("bento tiles share one background");
  }
  return v;
}

// Decision 6(a): every page carries `cites:` (research doc "path:line" or "path:a-b", repo-relative, no "..") and a cited line must be real and
// non-blank. A page whose visible text has a number (digits, rupee sign, %, or a number word) needs a cite, and every cited line must contain
// at least one of the page's number tokens, so a cite cannot be decoration.
const NUMWORD = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand|lakh|crore)\b/gi;
const DIGITS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, thirty: 30, forty: 40, fifty: 50 };
export const numberTokens = (text) => [...new Set([...(text.match(/(?<![\w])\u20b9?\d[\d,]*(?:\.\d+)?%?(?![\w])/g) || []), ...(text.match(NUMWORD) || []).map((w) => w.toLowerCase())])].map((t) => t.replace(/[,.]$/, ""));
export function citeLint(cites, text, readLines) {
  const v = [];
  const toks = numberTokens(text);
  const needs = toks.length > 0 || /[\u20b9%]/.test(text);
  let ok = 0;
  for (const c of cites) {
    const m = /^(.+\.md):(\d+)(?:-(\d+))?$/.exec(c);
    const lines = m && !m[1].split("/").includes("..") && readLines(m[1]);
    if (!lines) { v.push(`cite does not resolve: ${c}`); continue; }
    const [a, b] = [+m[2], +(m[3] ?? m[2])];
    if (a < 1 || b < a || b > lines.length || lines.slice(a - 1, b).some((l) => !l.trim())) { v.push(`cite points at a missing or blank line: ${c}`); continue; }
    const cited = lines.slice(a - 1, b).join(" ").toLowerCase();
    if (needs && !toks.some((t) => [t.replace("\u20b9", "").toLowerCase(), String(DIGITS[t] ?? "")].some((x) => x && cited.includes(x)))) v.push(`cited line has none of the page's numbers: ${c}`); else ok++;
  }
  if (needs && !ok) v.push("text has a number but no resolving cite");
  return v;
}
