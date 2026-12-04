// Screenshots of the real page on a phone-sized portrait screen: the menus, a
// Classic drag run steered with the mouse, the Classic bot mid-run, a Survivors
// card pick and boss fight (fast-forwarded with the bot), and game over.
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

// Menu, then a real Classic drag run.
let page = await open(base);
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(out, "1-menu.png") });
await page.click("#go-classic");
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(out, "2-classic-menu.png") });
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
await page.screenshot({ path: path.join(out, "3-classic-drag.png") });
await page.close();

// The Classic bot mid-run.
page = await open(base + "?bot=1");
await page.waitForFunction(() => window.__ts.game.time > 45 || window.__ts.game.status !== "playing", null, { timeout: 120000 });
await page.screenshot({ path: path.join(out, "4-classic-bot.png") });
const mid = await page.evaluate(() => { const g = window.__ts.game; return { mode: g.mode, time: g.time, crumbs: g.crumbs.length, score: Math.floor(g.score), status: g.status }; });
console.log("classic bot:", JSON.stringify(mid));
await page.close();

// Survivors menu (locked content on the web), then a run fast-forwarded with
// the bot to its first card pick and on to the mid boss.
page = await open(base);
await page.click("#go-survivors");
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(out, "5-survivors-menu.png") });
await page.click("[data-character=panda]");
const upsell = await page.evaluate(() => document.getElementById("sheet-title").textContent);
console.log("locked hero opens:", upsell);
await page.click("#up-back");
await page.click("#play");
const ff = (until) => page.evaluate((until) => {
  const TS = window.TiltSurvivors, g = window.__ts.game;
  for (let i = 0; i < 60 * 900 && g.status !== "over"; i++) {
    if (until === "cards" && g.status === "cards") break;
    if (g.status === "cards") g.pick(TS.botPick(g));
    if (until === "boss" && g.bosses.length && g.bosses[0].state === "live" && g.bosses[0].t > 2) break;
    g.step(TS.botInput(g, 1));
  }
  return { status: g.status, clock: Math.round(g.clock), cards: g.cardsTaken, hearts: g.hearts, boss: g.bosses[0] && g.bosses[0].kind };
}, until);
console.log("to cards:", JSON.stringify(await ff("cards")));
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(out, "6-survivors-cards.png") });
await page.click(".card");
await page.waitForTimeout(1500);
console.log("to boss:", JSON.stringify(await ff("boss")));
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(out, "7-survivors-boss.png") });
await page.close();

// Classic game over with no input.
page = await open(base);
await page.click("#go-classic");
await page.click("#play");
await page.waitForFunction(() => window.__ts.state === "over", null, { timeout: 60000 });
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(out, "8-game-over.png") });

console.log(errors.length ? "page errors:\n" + errors.join("\n") : "no page errors");
await browser.close();
server.close();
process.exit(errors.length ? 1 : 0);
