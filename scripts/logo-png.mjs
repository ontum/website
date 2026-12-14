// One-off: renders the @ontum/ui Logo (navy --ontum-logo on transparent) to public/logo.png for Organization JSON-LD.
// Run: pnpm --dir ontum-ui build && node scripts/logo-png.mjs   (headless, local only; the PNG is committed)
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { createRequire } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { chromium } from "playwright-core";
import { Logo } from "@ontum/ui";

const css = readFileSync(createRequire(import.meta.url).resolve("@ontum/ui/ontum.css"), "utf8").replace(/url\(["']?[^)]*\)/g, "none");
const base = join(homedir(), "Library/Caches/ms-playwright");
const d = readdirSync(base).filter((n) => n.startsWith("chromium_headless_shell-")).sort().pop();
const exe = join(base, d, readdirSync(join(base, d)).find((n) => n.startsWith("chrome-headless-shell-")), "chrome-headless-shell");
const b = await chromium.launch({ executablePath: process.env.CHROME || exe });
const p = await b.newPage({ viewport: { width: 913, height: 309 } });
await p.setContent(`<style>${css}body{margin:0;background:transparent;color:var(--ontum-logo)}svg.ot-logo__img{display:block;width:913px;height:309px}</style>${renderToStaticMarkup(createElement(Logo))}`);
await p.screenshot({ path: new URL("../public/logo.png", import.meta.url).pathname, omitBackground: true });
await b.close();
