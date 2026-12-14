import type { APIRoute } from "astro";
import { site } from "../data/site";

// Allow everything, AI crawlers included (plan decision 10). The staging build (PUBLIC_NOINDEX=1) disallows all.
const AI = ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"];
export const GET: APIRoute = () => new Response(
  site.noindex
    ? "User-agent: *\nDisallow: /\n"
    : `User-agent: *\nAllow: /\n\n${AI.map((b) => `User-agent: ${b}\nAllow: /\n`).join("\n")}\nSitemap: ${site.url}/sitemap-index.xml\n`,
  { headers: { "content-type": "text/plain; charset=utf-8" } },
);
