// illustrate.mjs against a local stub of the Ideogram API: no billed call is ever made (IMAGES-PLAN P2 gate).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";

const script = new URL("../scripts/illustrate.mjs", import.meta.url).pathname;
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const hits = []; let server, base;
before(async () => {
  server = createServer((q, r) => {
    const chunks = []; q.on("data", (c) => chunks.push(c)); q.on("end", () => {
      if (q.method === "POST") { hits.push(Buffer.concat(chunks).toString("latin1")); r.setHeader("content-type", "application/json"); return r.end(JSON.stringify({ data: [1, 2].map((n) => ({ url: `${base}/i${n}.png`, prompt: "sent", seed: n, resolution: "1312x736", is_image_safe: true })) })); }
      r.setHeader("content-type", "image/png"); r.end(PNG);
    });
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok)); base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

function site(approved) {
  const d = mkdtempSync(join(tmpdir(), "illus-")); mkdirSync(join(d, "src/data"), { recursive: true });
  const ai = { tool: "ideogram", prompt: "A padlock", style: "DESIGN", aspect: "16x9", promptApprovedBy: approved ? "user" : null, promptApprovedAt: approved ? "2026-12-10" : null, outputApprovedBy: null, outputApprovedAt: null };
  writeFileSync(join(d, "src/data/illustrations.json"), JSON.stringify({ t: { shows: "A padlock", alt: "Illustration: a padlock", ai } }));
  writeFileSync(join(d, "src/data/images.json"), "{}");
  return d;
}
// async: the stub lives in this process, so a blocking spawn would deadlock it
const run = (d, ...args) => new Promise((ok) => execFile("node", [script, ...args], { encoding: "utf8", env: { ...process.env, SITE_ROOT: d, IDEOGRAM_API_BASE: base, IDEOGRAM_API_KEY: "test" } }, (err, stdout, stderr) => ok({ status: err ? err.code : 0, stdout, stderr })));

test("dry run: prints the exact prompt, makes 0 requests", async () => {
  const n = hits.length, r = await run(site(true));
  assert.equal(r.status, 0); assert.equal(hits.length, n);
  assert.match(r.stdout, /Flat vector illustration.*A padlock\. colour palette: deep indigo #293171/);
});

test("--go on an unapproved prompt: 0 requests, non-zero exit", async () => {
  const n = hits.length, r = await run(site(false), "--go", "t");
  assert.notEqual(r.status, 0); assert.equal(hits.length, n); assert.match(r.stderr, /not approved/);
});

test("--go on an approved prompt: exactly 1 request (prefix, DESIGN, QUALITY, brand suffix), PNG and sidecar written, contact sheet made", async () => {
  const d = site(true), n = hits.length, r = await run(d, "--go", "t");
  assert.equal(r.status, 0, r.stderr); assert.equal(hits.length, n + 1);
  const body = hits.at(-1);
  assert.match(body, /Flat vector illustration, clearly hand-drawn/); assert.match(body, /A padlock\. colour palette: deep indigo/);
  assert.match(body, /name="style_type"\r\n\r\nDESIGN/); assert.match(body, /name="rendering_speed"\r\n\r\nQUALITY/); assert.match(body, /name="num_images"\r\n\r\n2/);
  const gen = readdirSync(join(d, ".illustrations/assets/generated"));
  assert.equal(gen.filter((f) => f.endsWith(".png")).length, 2); assert.equal(gen.filter((f) => f.endsWith(".json")).length, 2);
  assert.ok(existsSync(join(d, ".illustrations/contact-sheet.html")));
});

test("--go again on an id that already has candidates: 0 requests unless --regen; --land refuses a file that is not a candidate", async () => {
  const d = site(true); assert.equal((await run(d, "--go", "t")).status, 0);
  const n = hits.length, again = await run(d, "--go", "t");
  assert.notEqual(again.status, 0); assert.equal(hits.length, n); assert.match(again.stderr, /already generated/);
  assert.equal((await run(d, "--go", "t", "--regen")).status, 0); assert.equal(hits.length, n + 1);
  const pf = join(d, "src/data/illustrations.json"), j = JSON.parse(readFileSync(pf, "utf8")); Object.assign(j.t.ai, { outputApprovedBy: "user", outputApprovedAt: "2026-12-10" });
  writeFileSync(pf, JSON.stringify(j));
  const stray = join(d, "stray.png"); writeFileSync(stray, "x"); writeFileSync(stray + ".json", "{}");
  const r = await run(d, "--land", "t", stray); assert.notEqual(r.status, 0); assert.match(r.stderr, /not one of the generated candidates/);
});

test("--land refuses without output approval; with it writes the stripped file, ai block and sha256", async () => {
  const d = site(true); assert.equal((await run(d, "--go", "t")).status, 0);
  const gen = join(d, ".illustrations/assets/generated"), png = join(gen, readdirSync(gen).find((f) => f.endsWith(".png")));
  const bad = await run(d, "--land", "t", png);
  assert.notEqual(bad.status, 0); assert.ok(!existsSync(join(d, "src/assets/illustrations/t.png"))); assert.equal(readFileSync(join(d, "src/data/images.json"), "utf8"), "{}");
  const pf = join(d, "src/data/illustrations.json"), j = JSON.parse(readFileSync(pf, "utf8")); Object.assign(j.t.ai, { outputApprovedBy: "user", outputApprovedAt: "2026-12-10" });
  writeFileSync(pf, JSON.stringify(j));
  const ok = await run(d, "--land", "t", png); assert.equal(ok.status, 0, ok.stderr);
  const e = JSON.parse(readFileSync(join(d, "src/data/images.json"), "utf8")).t;
  assert.equal(e.kind, "illustration"); assert.ok([1, 2].includes(e.ai.seed)); // which candidate is first is not fixed; assert.match(e.sha256, /^[0-9a-f]{64}$/); assert.equal(e.ai.style, "DESIGN");
  assert.deepEqual(JSON.parse(readFileSync(pf, "utf8")), {});
});

test("the shipped illustrations.json: every prompt is unapproved and none is REALISTIC", () => {
  const all = JSON.parse(readFileSync(new URL("../src/data/illustrations.json", import.meta.url), "utf8"));
  assert.deepEqual(Object.keys(all).sort(), ["financeshield-hero", "kavach-hero", "onboardai-hero"]);
  for (const [id, v] of Object.entries(all)) { assert.equal(v.ai.promptApprovedBy, null, id); assert.notEqual(v.ai.style, "REALISTIC", id); assert.match(v.alt, /^Illustration:/, id); }
});
