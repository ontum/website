// P2 gates. The fixtures run the same pure functions the pages call (src/data/proof.ts), so the build rules cannot drift from these tests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { confirmedTotals, asOfLabel, visibleQuotes, visibleHalves } from "../src/data/proof.ts";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");
const totals = JSON.parse(read("src/data/totals.json"));
const fx = (o = {}) => ({ key: "k", value: 5, label: "x", source: "s", asOf: "2026-01-01", confirmedBy: "Nissim", confirmedAt: "2026-01-02", ...o });

test("totals: an unconfirmed or missing key fails the build (strict), optional drops it", () => {
  assert.throws(() => confirmedTotals([fx({ confirmedBy: null, confirmedAt: null })], ["k"]), /not confirmed/);
  assert.throws(() => confirmedTotals([fx({ confirmedAt: null })], ["k"]), /not confirmed/);
  assert.throws(() => confirmedTotals([], ["k"]), /missing/);
  assert.deepEqual(confirmedTotals([fx({ confirmedBy: null, confirmedAt: null })], ["k"], true), []);
});

test("totals: confirmed ones pass and carry an 'as of' label", () => {
  const [t] = confirmedTotals([fx()], ["k"]);
  assert.equal(asOfLabel(t), "as of 2026-01-01");
});

test("totals.json: every entry has value, source and asOf; confirmation stays with the user", () => {
  assert.deepEqual(totals.map((t) => t.key).sort(), ["boxes", "completions", "records", "schools", "teachers"]);
  for (const t of totals) assert.ok(t.value > 0 && t.source && /^\d{4}-\d\d-\d\d$/.test(t.asOf), t.key);
  const s = totals.find((t) => t.key === "schools");
  assert.equal(s.value, Object.values(s.parts).reduce((a, b) => a + b, 0));
});

test("quotes without consent never render; with consent they do", () => {
  const q = [{ text: "a", name: "A", consent: false }, { text: "b", name: "B", consent: true }];
  assert.deepEqual(visibleQuotes(q).map((x) => x.name), ["B"]);
});

test("an unconfirmed Drishti half is dropped, a confirmed one stays", () => {
  const who = { confirmedBy: "user", confirmedAt: "2026-12-08" };
  const h = [{ key: "kul", confirmed: true, ...who }, { key: "kavach", confirmed: false, ...who }, { key: "noauthor", confirmed: true }, { key: "nodate", confirmed: true, confirmedBy: "user" }];
  assert.deepEqual(visibleHalves(h).map((x) => x.key), ["kul"]);
  assert.deepEqual(visibleHalves([]), []);
});

test("every deployment names sources and no quote is consented yet", () => {
  for (const f of readdirSync(join(root, "src/content/deployments"))) {
    const raw = read(`src/content/deployments/${f}`);
    assert.match(raw, /^sources:\n  - /m, `${f}: no sources`);
    for (const [, half] of raw.matchAll(/- key: \w+\n([\s\S]*?)(?=\n  - key:|\nsources:)/g)) assert.match(half, /confirmedBy: "user"[\s\S]*confirmedAt: "\d{4}-\d\d-\d\d"/, `${f}: half without who/when`);
    assert.doesNotMatch(raw, /consent: true/, `${f}: consent granted? then record who gave it before flipping`);
    assert.doesNotMatch(raw, /logoApproved: true/, f);
  }
});
