// Speed check, a stand-in for a mid-range phone until a real-device run: the
// careful bot plays level 3 (413 props, all of them physics bodies at the start)
// with the CPU slowed 4x, and the main-thread time of every frame is measured
// (physics, instance updates and issuing the draw; the GPU is not measured,
// because headless Chrome draws in software).
// Fails if more than 2% of frames take over 16 ms of main-thread time.
//   node play/labs/tabletop-hole/dev/perf.mjs [seconds]
// For a real device open ?level=12&all=1&bot=careful&perf=20 on the phone: after
// 20 s the frame meter shows average fps, 1% low and the props still on the table.
import { createRequire } from "node:module";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, "../../../..");
let chromium;
for (const home of [process.env.PLAYWRIGHT_HOME, site].filter(Boolean)) {
  try { ({ chromium } = createRequire(path.join(home, "x.js"))("playwright")); break; } catch { /* try the next */ }
}
if (!chromium) { console.error("Playwright not found. Set PLAYWRIGHT_HOME."); process.exit(2); }
const seconds = Number(process.argv[2]) || 20;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary" };
const server = http.createServer((req, res) => {
  const file = path.join(site, decodeURIComponent(req.url.split("?")[0]));
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/play/labs/tabletop-hole/index.html?level=12&all=1&bot=careful&perf=${seconds}`;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
await page.goto(url);
await page.waitForFunction(() => window.__th && window.__th.game && window.__th.game.time > 0.5);
const cdp = await ctx.newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await page.evaluate(() => { window.__th.perf.length = 0; });
await page.waitForFunction(() => window.__th.perfSummary, null, { timeout: (seconds * 8 + 60) * 1000, polling: 1000 });
const t = await page.evaluate(() => window.__th.perf.slice(30).map((x) => x.ms));
const s = await page.evaluate(() => window.__th.perfSummary);
const sorted = [...t].sort((a, b) => a - b), at = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
const over = t.filter((x) => x > 16).length / t.length;
console.log(`${t.length} frames at 4x CPU slowdown, ${s.alive}/${s.total} props still on the table at the end`);
console.log(`main thread per frame: median ${at(0.5).toFixed(1)} ms, p95 ${at(0.95).toFixed(1)} ms, p98 ${at(0.98).toFixed(1)} ms, worst ${sorted[sorted.length - 1].toFixed(1)} ms`);
console.log(`frames over 16 ms: ${(over * 100).toFixed(1)}% (software drawing caps the frame rate here, so count time per frame, not frames)`);
console.log(errors.length ? "errors:\n" + errors.join("\n") : "no page errors");
await browser.close();
server.close();
const ok = over <= 0.02 && !errors.length;
console.log(ok ? "perf: OK" : "perf: FAIL");
process.exit(ok ? 0 : 1);
