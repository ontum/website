// Build-level proof of the totals rule: a strict <Totals> on an unconfirmed key fails a real `astro build`; once confirmed it builds and shows "as of".
// Builds a copy of the site in .fixture/ (gitignored); node_modules resolves from the parent dir.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { cpSync, rmSync, readFileSync, writeFileSync, existsSync, mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const fx = join(root, ".fixture");
after(() => rmSync(fx, { recursive: true, force: true }));

// Copy the site into .fixture/ without building. The fixture shares the parent's image cache
// (node_modules/.astro/assets), so photos are encoded once, not once per fixture build.
function setup(confirmed) {
  rmSync(fx, { recursive: true, force: true });
  for (const p of ["src", "public", "astro.config.mjs", "tsconfig.json", "package.json"]) cpSync(join(root, p), join(fx, p), { recursive: true });
  mkdirSync(join(root, "node_modules/.astro/assets"), { recursive: true });
  mkdirSync(join(fx, "node_modules/.astro"), { recursive: true });
  symlinkSync(join(root, "node_modules/.astro/assets"), join(fx, "node_modules/.astro/assets"));
  symlinkSync(join(root, "node_modules/@phosphor-icons"), join(fx, "node_modules/@phosphor-icons")); // Tiles globs icons from /node_modules, the fixture root
  const page = join(fx, "src/pages/[...slug].astro");
  writeFileSync(page, readFileSync(page, "utf8").replace("<PageHero", '<Totals keys={["boxes"]} /><PageHero'));
  if (confirmed) {
    const f = join(fx, "src/data/totals.json");
    writeFileSync(f, JSON.stringify(JSON.parse(readFileSync(f, "utf8")).map((t) => (t.key === "boxes" ? { ...t, confirmedBy: "fixture", confirmedAt: "2026-01-01" } : t))));
  }
}
function build(env = {}) {
  return spawnSync(join(root, "node_modules/.bin/astro"), ["build", "--root", fx], { encoding: "utf8", timeout: 100000, env: { ...process.env, ...env } });
}
function prepare(confirmed, env = {}) {
  setup(confirmed);
  return build(env);
}

test("strict totals: an unconfirmed key fails the build", () => {
  const r = prepare(false);
  assert.notEqual(r.status, 0, "build should fail");
  assert.match(r.stdout + r.stderr, /"boxes" is not confirmed/);
});

test("strict totals: a confirmed key builds and renders with 'as of'", () => {
  const r = prepare(true);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(existsSync(join(fx, "dist/index.html")));
  assert.match(readFileSync(join(fx, "dist/index.html"), "utf8"), /as of 2026-10-12/);
});

test("contact form: an Amplify build (AWS_BRANCH) without PUBLIC_CONTACT_URL fails; with it, or locally, it builds", () => {
  const base = { PUBLIC_CONTACT_URL: "" };
  const amplify = prepare(true, { ...base, AWS_BRANCH: "master" });
  assert.notEqual(amplify.status, 0, "Amplify build without the URL should fail");
  assert.match(amplify.stdout + amplify.stderr, /PUBLIC_CONTACT_URL is not set/);
  const ok = prepare(true, { PUBLIC_CONTACT_URL: "https://x.lambda-url.ap-south-1.on.aws/", AWS_BRANCH: "master" });
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(readFileSync(join(fx, "dist/contact.html"), "utf8"), /action="https:\/\/x\.lambda-url/);
  const local = prepare(true, { ...base, AWS_BRANCH: "" });
  assert.equal(local.status, 0, local.stdout + local.stderr);
  assert.match(readFileSync(join(fx, "dist/contact.html"), "utf8"), /action="https:\/\/contact\.invalid\//);
});

// Image gates at build level (the hero pages already import Img): an unknown id, or an illustration on a photos-only page, fails a real build.
function imgFixture(id, path) {
  setup(true);
  const page = join(fx, "src/pages", path);
  const rel = path.includes("/") ? "../../components/Img.astro" : "../components/Img.astro";
  writeFileSync(page, readFileSync(page, "utf8").replace("<PageHero", `<FxImg id="${id}" sizes="100vw" /><PageHero`).replace("---\n", `---\nimport FxImg from "${rel}";\n`));
  return spawnSync(join(root, "node_modules/.bin/astro"), ["build", "--root", fx], { encoding: "utf8", timeout: 100000 });
}
test("images: <Img id=nope> fails the build", () => {
  const r = imgFixture("nope", "[...slug].astro");
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /"nope" on .*no provenance entry/);
});
test("images: an illustration on a deployment page fails the build; on a blog page the clean tree builds", () => {
  const r = imgFixture("blog-principals", "deployments/[slug].astro");
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /only photos prove anything/);
  const ok = prepare(true);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
});
test("images: a hand-written <img> in a post must match its images.json entry (borrowed id fails the build)", () => {
  setup(true);
  const md = join(fx, "src/content/blog/when-the-internet-isnt-an-option.md");
  writeFileSync(md, readFileSync(md, "utf8").replace('data-img="kul-spreadsheet"', 'data-img="blog-principals"'));
  const r = spawnSync(join(root, "node_modules/.bin/astro"), ["build", "--root", fx], { encoding: "utf8", timeout: 100000 });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /src must be/);
});
test("images: a hand-written <img> in a deployment body fails the build (same gate as posts)", () => {
  setup(true);
  const md = join(fx, "src/content/deployments/kosh.md");
  writeFileSync(md, readFileSync(md, "utf8") + '\n<img src="/x.gif" alt="x">\n');
  const r = spawnSync(join(root, "node_modules/.bin/astro"), ["build", "--root", fx], { encoding: "utf8", timeout: 100000 });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /no provenance/);
});
