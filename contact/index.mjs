// Contact form endpoint: AWS Lambda behind a Function URL (Node 22, ap-south-1). ONTUM-WEBSITE-PLAN section 3.9.
// Order is the contract: validate, store in S3, mail through SES, then 303. No dependencies: the AWS SDK v3
// clients ship in the Lambda runtime and are imported lazily, so tests run with injected stubs and no SDK.
// Env: BUCKET, MAIL_FROM, MAIL_TO, ALLOWED_ORIGINS (comma separated).
const CANON = "https://www.ontum.co";
const MAX_BODY = 10 * 1024;
const ROLES = ["funder-ngo", "school", "knowledge-centre", "learner", "device-financing", "other"];
const TYPES = ["demo", "question"];
const CAPS = { name: 100, org: 150, email: 254, phone: 30, message: 2000 };
// Exactly one address: no whitespace (CR/LF included), list separators, quotes or a second @.
const EMAIL = /^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/;

const redirect = (origin, path) => ({ statusCode: 303, headers: { location: origin + path } });
const clip = (v, n) => String(v ?? "").trim().slice(0, n);
// Single-line fields never keep a line break: they are printed into a text mail, where one would forge a "Email:" line.
const line = (v, n) => clip(v, n).replace(/[\r\n]+/g, " ");

export async function handle(event, deps) {
  const env = deps.env ?? {};
  const origin = String(env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean).includes(event.headers?.origin) ? event.headers.origin : CANON;
  const fail = (why) => { deps.log?.(`rejected: ${why}`); return redirect(origin, "/contact/error"); };
  if (event.requestContext?.http?.method !== "POST") return fail("method");

  const raw = event.isBase64Encoded ? Buffer.from(event.body ?? "", "base64") : Buffer.from(event.body ?? "", "utf8");
  if (raw.length > MAX_BODY) return fail("body too large");
  const f = Object.fromEntries(new URLSearchParams(raw.toString("utf8")));

  const d = { name: line(f.name, CAPS.name), org: line(f.org, CAPS.org), email: line(f.email, CAPS.email), phone: line(f.phone, CAPS.phone), role: line(f.role, 30), type: line(f.type, 20), message: clip(f.message, CAPS.message) };
  const spam = Boolean(f.hp_extra);
  if (!spam) {
    const ok = d.name && d.message && EMAIL.test(d.email) && ROLES.includes(d.role) && TYPES.includes(d.type)
      && String(f.name).trim().length <= CAPS.name && String(f.message).trim().length <= CAPS.message && String(f.email).trim().length <= CAPS.email;
    if (!ok) return fail("invalid");
  }

  const at = new Date(deps.now()).toISOString();
  const key = `${spam ? "spam" : "inquiries"}/${at.slice(0, 4)}/${at.slice(5, 7)}/${at}-${deps.rand()}.json`;
  let stored = false, sent = false;
  try { await deps.putObject(key, JSON.stringify({ at, spam, ...d })); stored = true; } catch (e) { deps.log?.(`s3 failed: ${e?.name}`); }
  if (spam) return redirect(origin, "/contact/thanks");

  try {
    await deps.sendMail({
      from: env.MAIL_FROM, to: env.MAIL_TO, replyTo: d.email,
      subject: `[ontum.co] ${d.type === "demo" ? "Demo request" : "Question"} from ${d.name}`.replace(/[\r\n]+/g, " "),
      text: `Name: ${d.name}\nOrganisation: ${d.org}\nEmail: ${d.email}\nPhone: ${d.phone}\nI am: ${d.role}\nType: ${d.type}\n\n${d.message}\n`,
    });
    sent = true;
  } catch (e) { deps.log?.(`ses failed: ${e?.name}`); }
  return redirect(origin, stored || sent ? "/contact/thanks" : "/contact/error");
}

// Real wiring. Not unit-tested: it is two SDK calls (needs AWS, so it is exercised in P4).
export async function handler(event) {
  const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
  const { SESv2Client, SendEmailCommand } = await import("@aws-sdk/client-sesv2");
  const s3 = new S3Client({}), ses = new SESv2Client({});
  const Bucket = process.env.BUCKET;
  return handle(event, {
    env: process.env,
    now: () => Date.now(),
    rand: () => Math.random().toString(36).slice(2, 10),
    log: (m) => console.error(m),
    putObject: (Key, Body) => s3.send(new PutObjectCommand({ Bucket, Key, Body, ContentType: "application/json" })),
    sendMail: ({ from, to, replyTo, subject, text }) => ses.send(new SendEmailCommand({
      FromEmailAddress: from, Destination: { ToAddresses: [to] }, ReplyToAddresses: [replyTo],
      Content: { Simple: { Subject: { Data: subject, Charset: "UTF-8" }, Body: { Text: { Data: text, Charset: "UTF-8" } } } },
    })),
  });
}
