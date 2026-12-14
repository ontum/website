// Absolute URL of a built image, for JSON-LD `image` (Google wants one on Article/BlogPosting). Not the share card: that is scripts/og.mjs.
import { getImage } from "astro:assets";
import images from "./images.json";
import { site } from "./site";

const files = import.meta.glob<{ default: ImageMetadata }>("/src/assets/**/*.{jpg,png}", { eager: true });
export async function imageUrl(id: string): Promise<string> {
  const src = files[`/${(images as Record<string, { file: string }>)[id]?.file}`]?.default;
  if (!src) throw new Error(`imageUrl: no image file for id "${id}" (images.json + src/assets)`);
  return site.url + (await getImage({ src, format: "webp", width: Math.min(1200, src.width) })).src;
}
