// Contact handler with stubbed S3 and SES. No AWS calls, no SDK import.
import { test } from "node:test";
import assert from "node:assert/strict";
import { handle } from "../contact/index.mjs";

const env = { BUCKET: "b", MAIL_FROM: "no-reply@ontum.co", MAIL_TO: "info@ontum.co", ALLOWED_ORIGINS: "https://www.ontum.co,https://development.abc.amplifyapp.com" };
const good = { name: "Asha", org: "School", email: "asha@example.org", phone: "", role: "school", type: "demo", message: "Hello" };
const ev = (fields, headers = {}) => ({ requestContext: { http: { method: "POST" } }, headers, body: new URLSearchParams(fields).toString() });
const mk = (over = {}) => {
  const calls = [];
  return { calls, deps: { env, now: () => Date.UTC(2026, 11, 9, 10), rand: () => "r4nd", log: () => {},
    putObject: async (k, b) => { calls.push(["put", k, JSON.parse(b)]); }, sendMail: async (m) => { calls.push(["mail", m]); }, ...over } };
};
const loc = (r) => r.headers.location;

test("valid post: stored under inquiries/, mailed with Reply-To, 303 to thanks, store before send", async () => {
  const { calls, deps } = mk();
  const r = await handle(ev(good), deps);
  assert.equal(r.statusCode, 303); assert.equal(loc(r), "https://www.ontum.co/contact/thanks");
  assert.deepEqual(calls.map((c) => c[0]), ["put", "mail"]);
  assert.match(calls[0][1], /^inquiries\/2026\/12\/2026-12-09T10:00:00\.000Z-r4nd\.json$/);
  assert.equal(calls[1][1].replyTo, "asha@example.org");
  assert.equal(calls[1][1].to, "info@ontum.co"); assert.equal(calls[1][1].from, "no-reply@ontum.co");
});

test("honeypot: stored under spam/, no mail, still 303 to thanks", async () => {
  for (const extra of [{ hp_extra: "http://x" }]) {
    const { calls, deps } = mk();
    const r = await handle(ev({ ...good, ...extra }), deps);
    assert.equal(loc(r), "https://www.ontum.co/contact/thanks");
    assert.deepEqual(calls.map((c) => c[0]), ["put"]);
    assert.match(calls[0][1], /^spam\//);
  }
});

test("invalid input or oversized body: 303 to error, nothing stored", async () => {
  const bad = [{ ...good, email: "nope" }, ...["a@b.co, c@d.co", "a@b.co;c@d.co", "a@b.co\nBcc: c@d.co", "\"a b\"@b.co", "a@b.co c@d.co", "a:b@c.co"].map((email) => ({ ...good, email })), { ...good, name: "" }, { ...good, role: "x" }, { ...good, type: "x" }, { ...good, message: "x".repeat(2001) }, { ...good, message: "x".repeat(11000) }];
  for (const b of bad) {
    const { calls, deps } = mk();
    const r = await handle(ev(b), deps);
    assert.equal(r.statusCode, 303); assert.equal(loc(r), "https://www.ontum.co/contact/error"); assert.deepEqual(calls, []);
  }
  const { calls, deps } = mk();
  assert.equal(loc(await handle({ ...ev(good), requestContext: { http: { method: "GET" } } }, deps)), "https://www.ontum.co/contact/error");
  assert.deepEqual(calls, []);
});

test("SES down: still stored and 303 to thanks; S3 down: still mailed; both down: error", async () => {
  const ses = mk({ sendMail: async () => { throw new Error("ses"); } });
  assert.equal(loc(await handle(ev(good), ses.deps)), "https://www.ontum.co/contact/thanks");
  assert.deepEqual(ses.calls.map((c) => c[0]), ["put"]);
  const s3 = mk({ putObject: async () => { throw new Error("s3"); } });
  assert.equal(loc(await handle(ev(good), s3.deps)), "https://www.ontum.co/contact/thanks");
  assert.deepEqual(s3.calls.map((c) => c[0]), ["mail"]);
  const both = mk({ putObject: async () => { throw new Error("s3"); }, sendMail: async () => { throw new Error("ses"); } });
  assert.equal(loc(await handle(ev(good), both.deps)), "https://www.ontum.co/contact/error");
});

test("redirect origin: allowed Origin is echoed, anything else falls back to the canonical host", async () => {
  const stg = "https://development.abc.amplifyapp.com";
  assert.equal(loc(await handle(ev(good, { origin: stg }), mk().deps)), `${stg}/contact/thanks`);
  assert.equal(loc(await handle(ev(good, { origin: "https://evil.example" }), mk().deps)), "https://www.ontum.co/contact/thanks");
  assert.equal(loc(await handle(ev({ ...good, email: "x" }, { origin: "https://evil.example" }), mk().deps)), "https://www.ontum.co/contact/error");
});

test("header injection: newlines never reach the subject", async () => {
  const { calls, deps } = mk();
  await handle(ev({ ...good, name: "A\r\nBcc: x@y.z" }), deps);
  assert.doesNotMatch(calls[1][1].subject, /[\r\n]/);
});

test("line breaks in single-line fields cannot forge lines in the text body", async () => {
  const { calls, deps } = mk();
  await handle(ev({ ...good, name: "A\r\nEmail: evil@x.co", org: "O\nI am: funder-ngo", phone: "1\r2" }), deps);
  const text = calls[1][1].text;
  assert.equal(text.split("\n").filter((l) => l.startsWith("Email:")).length, 1);
  assert.equal(text.split("\n").filter((l) => l.startsWith("I am:")).length, 1);
  assert.match(text, /^Name: A Email: evil@x\.co$/m);
  assert.match(text, /^Email: asha@example\.org$/m);
});

test("S3/SES errors are logged by name only, never the message (it can echo the inquiry)", async () => {
  const logs = [];
  const { deps } = mk({ log: (m) => logs.push(m), putObject: async () => { throw Object.assign(new Error("secret asha@example.org"), { name: "S3Boom" }); }, sendMail: async () => { throw Object.assign(new Error("secret Hello"), { name: "SesBoom" }); } });
  await handle(ev(good), deps);
  assert.deepEqual(logs, ["s3 failed: S3Boom", "ses failed: SesBoom"]);
});
