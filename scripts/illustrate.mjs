// Ideogram illustrations, gated by two user approvals (IMAGES-PLAN section 4.7). Reuses the editor's ideogram.js client.
//   node scripts/illustrate.mjs                       dry run: prints each pending prompt as it would be sent; NO request
//   node scripts/illustrate.mjs --go <id>             BILLED: only for a prompt the user approved, with no output yet
//   node scripts/illustrate.mjs --land <id> <file>    strips metadata, copies to src/assets/illustrations, writes the images.json entry
// Pending prompts live in src/data/illustrations.json (an images.json entry needs a file on disk, so a prompt cannot sit there yet).
// The user approves by setting ai.promptApprovedBy/At, then (after the contact sheet) ai.outputApprovedBy/At. Nothing is billed without --go.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { resolve, join, basename } from "node:path";

const root = resolve(process.env.SITE_ROOT ?? join(import.meta.dirname, ".."));
const editor = resolve(process.env.EDITOR_DIR ?? join(import.meta.dirname, "../../localbox/promo-video/editor"));
const pf = join(root, "src/data/illustrations.json"), jf = join(root, "src/data/images.json");
const work = join(root, ".illustrations");
const PREFIX = "Flat vector illustration, clearly hand-drawn, simple shapes, no photographic detail, no realistic human faces, no text, no logos, no maps or flags:";
const brand = () => /const BRAND = "([^"]+)"/.exec(readFileSync(join(editor, "src/lib/server/ideogram.js"), "utf8"))?.[1] ?? "";
const sent = (e) => `${PREFIX} ${e.ai.prompt.trim()}. ${brand()}`;
const die = (m) => { console.error(m); process.exit(1); };
const pending = JSON.parse(readFileSync(pf, "utf8"));
const [flag, id, file] = process.argv.slice(2);
const e = pending[id];

if (!flag) {
  for (const [k, v] of Object.entries(pending)) {
    const a = v.ai;
    console.log(`${k}  [prompt ${a.promptApprovedBy ? "APPROVED " + a.promptApprovedAt : "not approved"}] [output ${a.outputApprovedBy ? "APPROVED" : a.candidates ? "awaiting pick" : "none yet"}]\n  count 2, style ${a.style}, aspect ${a.aspect}, QUALITY\n  sent: ${sent(v)}\n`);
  }
  console.log("Dry run: no request made. To bill generation for an approved prompt: node scripts/illustrate.mjs --go <id>");
} else if (flag === "--go") {
  if (!e) die(`unknown id "${id}"`);
  if (e.ai.style === "REALISTIC") die("REALISTIC style is banned");
  if (!e.ai.promptApprovedBy || !e.ai.promptApprovedAt) die(`"${id}": prompt not approved; no request made`);
  // Billing gate = prompt approval + --go (output approval cannot precede generation). Candidates already on file mean it was billed: no repeat without --regen.
  if (e.ai.candidates?.length && !process.argv.includes("--regen")) die(`"${id}": already generated (${e.ai.candidates.join(", ")}); pass --regen to bill again`);
  if (e.ai.outputApprovedBy || existsSync(join(root, "src/assets/illustrations", `${id}.png`))) die(`"${id}" already has an output`);
  // the editor's client reads PROMO_ROOT at import and .env from the working directory
  process.env.PROMO_ROOT = work; mkdirSync(work, { recursive: true }); process.chdir(editor);
  const { generate } = await import(join(editor, "src/lib/server/ideogram.js"));
  const out = await generate({ prompt: `${PREFIX} ${e.ai.prompt.trim()}`, aspect: e.ai.aspect, count: 2, style: e.ai.style, quality: true, brand: true });
  const files = out.map((p) => basename(p));
  e.ai.candidates = files; writeFileSync(pf, JSON.stringify(pending, null, 2) + "\n");
  const gen = join(work, "assets/generated");
  writeFileSync(join(work, "contact-sheet.html"), `<!doctype html><meta charset="utf-8"><title>${id}</title><body style="font:16px sans-serif;margin:24px"><h1>${id}</h1><p>${e.ai.prompt}</p><div style="display:flex;gap:16px;flex-wrap:wrap">${files.map((f) => `<figure><img src="assets/generated/${f}" style="max-width:560px"><figcaption>${f}</figcaption></figure>`).join("")}</div><p>Pick one, set ai.outputApprovedBy/At in src/data/illustrations.json, then: node scripts/illustrate.mjs --land ${id} ${gen}/&lt;file&gt;</p>`);
  console.log(`${files.length} candidates in ${gen}\nContact sheet: ${join(work, "contact-sheet.html")}`);
} else if (flag === "--land") {
  if (!e || !file || !existsSync(resolve(file))) die("usage: --land <id> <file>");
  if (!e.ai.promptApprovedBy || !e.ai.outputApprovedBy || !e.ai.outputApprovedAt) die(`"${id}": prompt and output must both be approved; nothing landed`);
  if (!e.ai.candidates?.includes(basename(resolve(file)))) die(`"${id}": ${basename(file)} is not one of the generated candidates (${(e.ai.candidates ?? []).join(", ")})`);
  const side = JSON.parse(readFileSync(resolve(file) + ".json", "utf8"));
  const rel = `src/assets/illustrations/${id}.png`;
  mkdirSync(join(root, "src/assets/illustrations"), { recursive: true });
  execFileSync("magick", [resolve(file), "-strip", join(root, rel)]);
  const all = JSON.parse(readFileSync(jf, "utf8"));
  const { candidates, ...ai } = e.ai;
  all[id] = { file: rel, kind: "illustration", source: "Ideogram v3 /v1/ideogram-v3/generate", shows: e.shows, faces: false, consent: `user ${e.ai.outputApprovedAt}`, alt: e.alt, // consent = the chat approval date; CONSENT_SCOPE in src/data/proof.ts must have that row
    ai: { tool: "ideogram", ...ai, sentPrompt: side.sentPrompt, seed: side.seed, resolution: side.resolution },
    edits: "metadata stripped", sha256: createHash("sha256").update(readFileSync(join(root, rel))).digest("hex") };
  writeFileSync(jf, JSON.stringify(all, null, 2) + "\n");
  delete pending[id]; writeFileSync(pf, JSON.stringify(pending, null, 2) + "\n");
  console.log(`${rel} landed.`);
} else die("usage: illustrate.mjs [--go <id> [--regen] | --land <id> <file>]");
