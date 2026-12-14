// Shared by og.mjs and the manifest test. A share card is a text card, or (Decision 9b) the page's hero photo plus text.
import { createHash } from "node:crypto";
import images from "../src/data/images.json" with { type: "json" };

// Only these pages get a photo card; every other page stays text. Never an illustration (kind must be "photo").
export const PHOTO_CARDS = ["home", "deployments-jinja-uganda", "deployments-kenya-fcdc"];

// The hero is the one <img fetchpriority="high" data-img="id"> in the built page.
export function heroPhoto(html, slug) {
  if (!PHOTO_CARDS.includes(slug)) return null;
  const tag = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).find((t) => t.includes('fetchpriority="high"') && /data-img="/.test(t));
  const id = tag && /data-img="([^"]+)"/.exec(tag)[1];
  return id && images[id]?.kind === "photo" ? { id, file: images[id].file, sha256: images[id].sha256 } : null;
}

// Title plus the photo's sha256: changing either forces a re-render.
export const ogHash = (rawTitle, photo) => createHash("sha1").update(rawTitle + (photo ? `|${photo.sha256}` : "")).digest("hex");
