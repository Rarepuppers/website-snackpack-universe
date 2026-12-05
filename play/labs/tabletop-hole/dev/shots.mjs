// Screenshots of the real page on a phone-sized portrait screen: the menu, a
// real drag on level 1, each level mid-game (fast-forwarded with the expert
// bot), the level 3 town reveal, and a results screen. Fails on page errors.
//   node play/labs/tabletop-hole/dev/shots.mjs <out-dir>
// Needs Playwright from a website checkout with node_modules (PLAYWRIGHT_HOME overrides).
import { createRequire } from "node:module";
import assert from "node:assert/strict";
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

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".woff2": "font/woff2", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((req, res) => {
  const file = path.join(site, decodeURIComponent(req.url.split("?")[0]));
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/play/labs/tabletop-hole/index.html`;

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
async function open(query = "") {
  const page = await browser.newPage({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if ((m.type() === "error" || m.type() === "warning") && !m.text().includes("GL Driver Message")) errors.push(m.text()); });
  await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto(base + query);
  await page.waitForFunction(() => window.__th && window.__th.game);
  await page.evaluate(() => window.__th.view.modelsReady);
  return page;
}
// Play the expert bot at full speed until `until(game)` is true.
async function ffwd(page, until) {
  await page.evaluate((src) => {
    const TH = window.TabletopHole, g = window.__th.game, rand = TH.rng(3), mem = {}, stop = new Function("g", "return " + src);
    for (let i = 0; i < 60 * 200 && g.status === "playing" && !stop(g); i++) { g.step(TH.botInput(g, "expert", rand, mem)); }
  }, until);
}

// Menu, then a real drag on level 1.
let page = await open();
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(out, "1-menu.png") });
await page.click("[data-level='0']");
await page.screenshot({ path: path.join(out, "2-level-intro.png") });
await page.click("#go");
await page.mouse.move(206, 600);
await page.mouse.down();
const before = await page.evaluate(() => ({ ...window.__th.game.hole }));
for (let i = 0; i < 40; i++) { await page.mouse.move(206 + i * 1.5, 600 - i * 3); await page.waitForTimeout(16); }
await page.waitForTimeout(500);
const after = await page.evaluate(() => ({ ...window.__th.game.hole, eaten: window.__th.game.eaten }));
await page.mouse.up();
assert.ok(after.y < before.y - 0.3, `dragging up moves the hole up the table (y ${before.y} -> ${after.y})`);
await page.screenshot({ path: path.join(out, "3-level1-drag.png") });
console.log(`drag: hole moved from y ${before.y.toFixed(2)} to ${after.y.toFixed(2)}, ate ${after.eaten}`);
await page.close();

// Each level mid-game with the bot driving, then the town reveal and a result.
page = await open("?level=1&bot=expert");
await ffwd(page, "g.hole.tier >= 3");
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(out, "4-level1-mid.png") });
await page.close();

page = await open("?level=2&bot=expert&all=1");
await ffwd(page, "g.hole.tier >= 6");
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(out, "5-level2-mid.png") });
await page.close();

page = await open("?level=3&bot=expert&all=1");
const models = await page.evaluate(() => Object.keys(window.__th.view.models).sort().join(","));
const manifest = JSON.parse(fs.readFileSync(path.join(here,"../models.json")));
assert.equal(models,Object.keys(manifest.models).sort().join(","),"every shipped prop GLB loads through models.json");
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(out, "6-level3-counter.png") });
await ffwd(page, "g.stage > 0");
await page.waitForTimeout(1600);
await page.screenshot({ path: path.join(out, "7-level3-reveal.png") });
await ffwd(page, "g.hole.tier >= 11");
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(out, "8-level3-town.png") });
await ffwd(page, "false");
await page.waitForTimeout(2200);
await page.screenshot({ path: path.join(out, "9-results.png") });
const result = await page.evaluate(() => window.__th.game.result);
console.log(`level 3 bot: ${result.stars} stars, finale ${result.finale}, ${result.eaten}/${result.total} eaten`);
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("th_proto_v1")));
assert.equal(saved.stars["town-3"], result.stars, "the result is saved");
await page.close();

await browser.close();
server.close();
if (errors.length) { console.error("page errors:\n" + errors.join("\n")); process.exit(1); }
console.log(`shots: OK (${out})`);
