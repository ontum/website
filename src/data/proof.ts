// Gates for proof pages. Pure and erasable-TS only, so node:test imports it too (test/proof.test.mjs).
export type Total = { key: string; value: number; label: string; source: string; asOf: string; confirmedBy: string | null; confirmedAt: string | null; parts?: Record<string, number> };
export type Half = { key: string; title: string; text: string; stats: { label: string; value: string }[]; confirmed: boolean; confirmedBy?: string; confirmedAt?: string };
export type Quote = { text: string; name: string; role?: string; org?: string; consent: boolean };

const isConfirmed = (t: Total) => !!t.confirmedBy && !!t.confirmedAt;

/** Strict: a requested key that is missing or unconfirmed throws, which fails the build.
 *  optional: unconfirmed keys are left out (the deployments index shows what is confirmed so far). */
export function confirmedTotals(totals: Total[], keys: string[], optional = false): Total[] {
  const out: Total[] = [];
  for (const k of keys) {
    const t = totals.find((x) => x.key === k);
    if (t && isConfirmed(t)) out.push(t);
    else if (!optional) throw new Error(`totals.json: "${k}" is ${t ? "not confirmed (confirmedBy/confirmedAt are null)" : "missing"}`);
  }
  return out;
}
export const asOfLabel = (t: Total) => `as of ${t.asOf}`;

/** Quotes render only with consent. */
export const visibleQuotes = (quotes: Quote[]) => quotes.filter((q) => q.consent === true);
/** Halves of a multi-story page render only once confirmed, with who and when on record. */
export const visibleHalves = (halves: Half[]) => halves.filter((h) => h.confirmed === true && !!h.confirmedBy && !!h.confirmedAt);

// Image gates (labs/ONTUM-WEBSITE-IMAGES-PLAN.md §4.3). <Img> calls this at build time, so a violation fails the build.
export type ImageEntry = {
  file: string; kind: string; source: string; alt: string; faces: boolean | null; consent: string | null;
  caption?: string; place?: string; note?: string; team?: boolean;
  ai?: { promptApprovedBy: string | null; promptApprovedAt: string | null; outputApprovedBy: string | null; outputApprovedAt: string | null };
};
/** Illustrations may appear only here. Every other path is photos only. */
export const illustrationAllowed = (path: string) => ["/", "/products", "/schools", "/ngos", "/onboardai", "/kavach", "/kavach/financeshield"].includes(path) || path.startsWith("/blog/");
/** Ontum's own Kul renders, loops and 3D models (product media plan 3.11, decision 8): these pages only (home added 2026-12-10: user swapped the Kul tile photo for the render), and only with a visible caption that says "render". */
export const renderAllowed = (path: string) => path === "/" || path === "/products" || path === "/kul";
const RENDER_KINDS = ["render", "video", "model"];

/** Who may consent for what. A consent string is valid only for sources matching its patterns; add a row here for each new consent. */
export const CONSENT_SCOPE: Record<string, RegExp[]> = {
  "user 2026-12-09": [
    /^~\/Desktop\/Ontum\/Kul_images\/[\w.-]+/,
    /^~\/Desktop\/Ontum\/Kul2026\.pptx( · .*)?$/,
    /^~\/Desktop\/Ontum\/(Ontum-Education-Kul-ELEVATE-2026-v2\.pptx(-1\.pdf)?)( · .*)?$/,
    /^Ontum's own (illustration|screen capture|render) \(user, 2026-12-09\)$/,
  ],
  // Ideogram illustrations: prompt and output each approved in chat (src/data/images.json ai.*ApprovedBy/At).
  "user 2026-12-10": [/^Ideogram v3 \/v1\/ideogram-v3\/generate$/],
  // Team headshots and bios: the user pointed at this deck as the source (2026-12-10).
  "user 2026-12-10 (team headshots)": [/^~\/Downloads\/Ontum-Education-Kul-ELEVATE-2026-v2\.pptx-2\.pdf · slide 7$/],
  "user 2026-12-09 (partner marketing consent)": [
    /^ontum-drive-photos\/(Aprender-Uganda|FCDC- KENYA)\/[\w .()-]+$/,
  ],
};
export const consentInScope = (e: { consent: string | null; source: string }) => !!e.consent && !!CONSENT_SCOPE[e.consent]?.some((r) => r.test(e.source));

/** Returns the entry or throws. `exists` says whether the file is in the build (src/assets). */
export function imageAllowed(id: string, images: Record<string, ImageEntry>, path: string, exists: (file: string) => boolean): ImageEntry {
  const e = images[id];
  const at = path.replace(/\.html$/, "").replace(/^\/index$/, "/").replace(/(.)\/$/, "$1"); // build.format "file" serves /kul.html
  const bad = (why: string): never => { throw new Error(`images.json: "${id}" on ${path}: ${why}`); };
  if (!e) return bad("no provenance entry");
  if (!exists(e.file)) bad(`file ${e.file} is missing`);
  if (!["photo", "illustration", "render", "screenshot", "video", "model"].includes(e.kind)) bad(`unknown kind "${e.kind}"`);
  // kind is self-declared, so it must agree with where the file lives
  if ((e.kind === "photo") !== /\/photos\//.test(e.file)) bad(`kind "${e.kind}" does not match ${e.file} (photos live under photos/)`);
  if (e.kind !== "photo" && !(RENDER_KINDS.includes(e.kind) ? renderAllowed(at) : illustrationAllowed(at))) bad(`a ${e.kind} cannot appear here; only photos prove anything`);
  if (RENDER_KINDS.includes(e.kind) && e.kind !== "model" && !/render/i.test(e.caption ?? "")) bad("a render or video needs a visible caption that says it is a render");
  if (typeof e.faces !== "boolean") bad("faces must be true or false");
  const consent = e.consent?.trim() || null;
  if (!consent) bad("no consent on record (every image needs one)");
  if (!consentInScope(e)) bad(`consent "${e.consent}" is blank, unknown, or does not cover source "${e.source}" (CONSENT_SCOPE in proof.ts)`);
  if (e.kind === "illustration") {
    // AI-drawn: prompt and output both approved. Hand-drawn (no `ai`): the owner's consent string.
    const ok = e.ai ? !!(e.ai.promptApprovedBy && e.ai.promptApprovedAt && e.ai.outputApprovedBy && e.ai.outputApprovedAt) : !!consent;
    if (!ok) bad("illustration is not approved (prompt and output, or consent for a hand-drawn one)");
  }
  if (!e.alt?.trim()) bad("alt text is empty");
  return e;
}

/** A post's Markdown body may hold hand-written <img> only for public/ files (animated GIFs, which sharp would flatten).
 *  Each must carry data-img, pass imageAllowed, and match its entry's src and alt, so it cannot borrow another id. */
export function rawImages(body: string, images: Record<string, ImageEntry>, path: string, exists: (file: string) => boolean): void {
  if (/!\[[^\]]*\]\(/.test(body)) throw new Error(`${path}: Markdown images bypass the image gate; use the cover field`);
  for (const [tag] of body.matchAll(/<img\b[^>]*>/g)) {
    const id = /\sdata-img="([^"]+)"/.exec(tag)?.[1] ?? "";
    const e = imageAllowed(id, images, path, exists);
    if (!e.file.startsWith("public/") || /\ssrc="([^"]*)"/.exec(tag)?.[1] !== e.file.slice("public".length)) throw new Error(`${path}: <img data-img="${id}"> src must be ${e.file.slice("public".length)} (the file ${e.file}; only public/ files may be written by hand)`);
    if (/\salt="([^"]*)"/.exec(tag)?.[1] !== e.alt) throw new Error(`${path}: <img data-img="${id}"> alt must equal the images.json alt`);
  }
}
