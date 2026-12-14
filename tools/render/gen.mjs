// Regenerate the Kul renders. Needs the promo-video repo next to labs/ (or PROMO_VIDEO=...), a local Chromium with WebGL, and ffmpeg.
//   node tools/render/gen.mjs [hero|still|video]   -> tools/render/out/ (gitignored)
// Then ingest the PNGs with `node scripts/ingest.mjs` and copy the loops to public/media/ (see IMAGES.md, "Video and renders").
import { chromium } from "playwright-core";
import { spawn } from "node:child_process"; import { once } from "node:events"; import { mkdirSync, readdirSync, existsSync } from "node:fs"; import { join } from "node:path"; import { homedir } from "node:os";
import { serve } from "./serve.mjs";
const OUT = join(import.meta.dirname, "out"); mkdirSync(OUT, { recursive: true });
const cache = join(homedir(), "Library/Caches/ms-playwright");
const chrome = process.env.CHROME ?? readdirSync(cache).filter((n) => /^chromium-\d+$/.test(n)).sort().map((n) => join(cache, n, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing")).filter(existsSync).pop();
const BG = { light: "radial-gradient(ellipse at 50% 55%, #ffffff 0%, #eceef7 100%)", dark: "radial-gradient(ellipse at 50% 55%, #272d63 0%, #14172c 100%)" };
const s = await serve(), b = await chromium.launch({ executablePath: chrome, headless: true, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
async function open(q, w, h, bg) {
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  pg.on("pageerror", (e) => console.error("pageerror", e.message));
  await pg.goto(`http://127.0.0.1:${s.address().port}/?${q}&w=${w}&h=${h}`); await pg.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
  if (bg) await pg.evaluate((c) => (document.body.style.background = c), bg); return pg;
}
const enc = (args, out) => spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", "30", "-i", "-", "-an", ...args, join(OUT, out)], { stdio: ["pipe", "inherit", "inherit"] });
const only = process.argv[2];
for (const theme of ["light", "dark"]) {
  if ((!only || only === "hero") && theme === "light") { const pg = await open("mode=hero&theme=light", 1600, 1200); await pg.screenshot({ path: join(OUT, "kul-box-render.png"), omitBackground: true }); await pg.close(); }
  if (!only || only === "still") {
    let pg = await open(`mode=connect&theme=${theme}&layout=wide`, 1600, 900, BG[theme]); await pg.evaluate(() => window.renderAt(4.0)); await pg.screenshot({ path: join(OUT, `kul-connect-${theme}-wide.png`) }); await pg.close();
    pg = await open(`mode=connect&theme=${theme}&layout=tall`, 1080, 1350, BG[theme]); await pg.evaluate(() => window.renderAt(4.0)); await pg.screenshot({ path: join(OUT, `kul-connect-${theme}-tall.png`) }); await pg.close();
  }
  if (!only || only === "video") { // 7 s seamless loop, 1280x720, no audio. AV1 (webm) and H.264 (mp4), the pair the site serves.
    const pg = await open(`mode=connect&theme=${theme}&layout=wide`, 1280, 720, BG[theme]);
    const av1 = enc(["-c:v", "libsvtav1", "-crf", "40", "-preset", "5", "-pix_fmt", "yuv420p"], `kul-connect-${theme}.av1.webm`);
    const h264 = enc(["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "28", "-preset", "veryslow", "-profile:v", "high", "-movflags", "+faststart"], `kul-connect-${theme}.h264.mp4`);
    for (let i = 0; i < 210; i++) { await pg.evaluate((t) => window.renderAt(t), i / 30); const buf = await pg.screenshot({ type: "jpeg", quality: 96 }); av1.stdin.write(buf); h264.stdin.write(buf); }
    av1.stdin.end(); h264.stdin.end(); await Promise.all([once(av1, "close"), once(h264, "close")]); await pg.close();
  }
}
await b.close(); s.close();
