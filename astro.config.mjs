import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

// Static output, no adapter. No `client:*` directives anywhere: React only renders @ontum/ui at build time.
export default defineConfig({
  site: "https://www.ontum.co",
  output: "static",
  trailingSlash: "never",
  // inlineStylesheets: CSP is default-src 'self' (customHttp.yml), so no inline <style>.
  build: { format: "file", inlineStylesheets: "never" },
  integrations: [react(), sitemap({ filter: (u) => !/\/contact\/(thanks|error)$/.test(u) })],
  // One React copy: @ontum/ui is linked and must not resolve its own.
  // assetsInlineLimit 0: the CSP has no inline scripts, so the fx loader must stay an external file, however small.
  vite: { resolve: { dedupe: ["react", "react-dom"] }, build: { assetsInlineLimit: 0 } },
});
