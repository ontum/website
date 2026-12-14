// Renders src/examples.tsx (compiled in dist/) to dist/preview.html: light and dark columns.
import { writeFileSync } from "node:fs";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { examples } from "../dist/examples.js";

// Both themes live in one document, so example ids (ex-, ks-) get a "d" prefix in the dark column to stay unique.
const col = (theme) => `<div class="col" data-theme="${theme}" id="${theme}">
<h1 class="t">${theme}${theme === "dark" ? " (proposed)" : ""}</h1>
${Object.entries(examples).map(([name, C]) => `<h2 class="n">${name}</h2>${renderToStaticMarkup(React.createElement(C))}`).join("\n")
  .replace(/(["\s])(ex|ks)-/g, theme === "dark" ? "$1d$2-" : "$&")}
</div>`;

writeFileSync("dist/preview.html", `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>@ontum/ui preview</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="./styles.css">
<style>
body{margin:0;font-family:var(--ontum-font-sans)}
.col{background:var(--ontum-bg);color:var(--ontum-text);padding:24px;display:grid;gap:14px;align-content:start}
*{min-width:0}
h1.t{font-size:22px;margin:0;color:var(--ontum-heading)}
h2.n{font-size:12px;margin:18px 0 0;color:var(--ontum-text-3);text-transform:uppercase;letter-spacing:.08em}
.sink{border:1px solid var(--ontum-border);border-radius:14px;overflow:hidden}
</style></head><body>${col("light")}${col("dark")}</body></html>`);
