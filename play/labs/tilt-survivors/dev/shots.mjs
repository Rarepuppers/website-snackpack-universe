// Screenshots of the real page on a phone-sized portrait screen: the menu, a
// drag run steered with the mouse, the bot mid-run, and game over.
//   node play/labs/tilt-survivors/dev/shots.mjs <out-dir>
// Needs Playwright from a website checkout with node_modules (PLAYWRIGHT_HOME overrides).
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
const out = path.resolve(process.argv[2] || "shots");
fs.mkdirSync(out, { recursive: true });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const file = path.join(site, decodeURIComponent(req.url.split("?")[0]));
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/play/labs/tilt-survivors/index.html`;

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
async function open(url) {
  const page = await browser.newPage({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, hasTouch: false });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto(url);
  await page.waitForFunction(() => window.__ts && window.__ts.game);
  return page;
}

// Menu, then a real drag run.
let page = await open(base);
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(out, "1-menu.png") });
await page.click("#play");
await page.mouse.move(206, 600);
await page.mouse.down();
const before = await page.evaluate(() => ({ ...window.__ts.game.player }));
for (let i = 0; i < 30; i++) { await page.mouse.move(206 + i * 3, 600 - i * 6); await page.waitForTimeout(16); }
await page.waitForTimeout(400);
const after = await page.evaluate(() => ({ ...window.__ts.game.player }));
await page.mouse.up();
console.log(`drag: player moved from (${before.x.toFixed(2)}, ${before.y.toFixed(2)}) to (${after.x.toFixed(2)}, ${after.y.toFixed(2)})`);
await page.waitForTimeout(3000);
await page.screenshot({ path: path.join(out, "2-drag-run.png") });
await page.close();

// The bot mid-run, then game over (the bot restarts by itself, so stop it first).
page = await open(base + "?bot=1");
await page.waitForFunction(() => window.__ts.game.time > 45 || window.__ts.game.status !== "playing", null, { timeout: 120000 });
await page.screenshot({ path: path.join(out, "3-bot-mid-run.png") });
const mid = await page.evaluate(() => { const g = window.__ts.game; return { time: g.time, crumbs: g.crumbs.length, score: Math.floor(g.score), status: g.status }; });
console.log("bot mid-run:", JSON.stringify(mid));
await page.close();

page = await open(base);
await page.evaluate(() => { window.__ts.save.difficulty = "standard"; });
await page.click("#play");
await page.waitForFunction(() => window.__ts.state === "over", null, { timeout: 60000 });
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(out, "4-game-over.png") });

console.log(errors.length ? "page errors:\n" + errors.join("\n") : "no page errors");
await browser.close();
server.close();
process.exit(errors.length ? 1 : 0);
