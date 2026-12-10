// Screenshots of the real page on a phone-sized portrait screen: the menus, a
// Classic drag run steered with the mouse, the Classic bot mid-run, a Survivors
// card pick and boss fight (fast-forwarded with the bot), locked previews and game over.
//   node play/labs/tilt-survivors/dev/shots.mjs <out-dir>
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

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".webp": "image/webp" };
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

async function checkPortraitChips(page, field) {
  const chips = await page.locator(`[data-${field}] img`).evaluateAll(async (images) => {
    await Promise.all(images.map((img) => img.decode()));
    return images.map((img) => ({
      width: img.getBoundingClientRect().width,
      locked: img.closest("button").classList.contains("locked"),
      opacity: Number(getComputedStyle(img.closest("button")).opacity)
    }));
  });
  assert.equal(chips.length, 6, `Portrait count in ${field} chips`);
  for (const chip of chips) {
    assert.equal(chip.width, 40);
    assert.equal(chip.opacity, chip.locked ? 0.6 : 1);
  }
}

// Menu, then a real Classic drag run.
let page = await open(base);
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(out, "1-menu.png") });
await page.click("#go-classic");
await checkPortraitChips(page, "look");
await page.click("[data-look=pork]");
assert.equal(await page.locator("#sheet-title").textContent(), "Pork-ulele");
await page.locator(".preview-hero").evaluate((img) => img.decode());
await page.click("#lp-back");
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
await checkPortraitChips(page, "character");
const customModels = await page.evaluate(async () => {
  const { renderer } = window.__ts;
  const files = await renderer.artReady;
  return { heroes: Object.keys(renderer.heroArt), tables: Object.keys(renderer.tableModels), scenery: Object.keys(renderer.tableScenery), files };
});
assert.deepEqual(customModels.heroes.sort(), ["corgi", "fox", "panda", "pork", "ted", "waffle"]);
assert.deepEqual(customModels.tables.sort(), ["bistro", "freezer", "picnic"]);
assert.deepEqual(customModels.scenery.sort(), ["bistro", "freezer", "picnic"]);
for (const id of ["donut", "meatball", "centipede", "noodle", "mould", "popper"]) {
  assert(customModels.files.includes(`models/bosses/boss_${id}.glb`), `${id} art installed over the fallback`);
}
for (const id of ["sugar_cube", "orbit_kernel", "pepper_puff"]) {
  assert(customModels.files.includes(`models/pickups/${id}.glb`), `${id} art installed over the fallback`);
}
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(out, "5-survivors-menu.png") });
const previews = [
  ["table", "picnic", "Picnic Blanket", "table_picnic_blanket_board.webp"],
  ["table", "freezer", "Frosty Freezer", "table_frosty_freezer_board.webp"],
  ["character", "panda", "Panda-Cake"],
  ["character", "pork", "Pork-ulele"],
  ["character", "fox", "Foxy Lox"]
];
for (const [kind, id, title, board] of previews) {
  await page.click(`[data-${kind}=${id}]`);
  assert.equal(await page.locator("#sheet-title").textContent(), title);
  await page.locator(".preview-art").evaluate((img) => img.decode());
  if (board) {
    const actual = await page.evaluate(async () => {
      const renderer = window.__ts.renderer;
      await renderer.artReady;
      return renderer.boardMat.map.image.src;
    });
    assert.ok(actual.endsWith(`/${board}`), `${title} uses the illustrated board`);
    const scenery = await page.evaluate(() => {
      const { renderer } = window.__ts;
      renderer.qualityStep = 3;
      renderer.updateTableArt();
      const active = Object.entries(renderer.tableScenery).filter(([, layer]) => layer.scene.visible);
      const state = { ids: active.map(([id]) => id), wide: active.map(([, layer]) => layer.wide.visible), fallback: renderer.counter.visible };
      renderer.qualityStep = 0;
      renderer.updateTableArt();
      return state;
    });
    assert.deepEqual(scenery, { ids: [id], wide: [false], fallback: false });
  }
  await page.screenshot({ path: path.join(out, `preview-${id}.png`) });
  await page.click("#lp-back");
}
console.log(`verified and captured ${previews.length} locked previews`);
await page.setViewportSize({ width: 320, height: 568 });
await page.evaluate(() => {
  Date.now = () => 7;
  document.documentElement.style.setProperty("--safe-top", "20px");
  document.documentElement.style.setProperty("--safe-bottom", "12px");
  window.dispatchEvent(new Event("tilt-safe-area"));
});
await page.click("#play");
assert.match(await page.locator("#bistro-guide").textContent(), /Drag to dodge/);
const fits = await page.evaluate(() => {
  const { renderer } = window.__ts;
  const { w, h } = window.TiltSurvivors.ARENA;
  const hudBottom = document.getElementById("hud").getBoundingClientRect().bottom;
  return [0, w].every(x => [0, h].every(y => {
    const p = renderer.project(x, y, 0);
    const hit = renderer.groundAt(p.x, p.y);
    return p.x >= 0 && p.x <= innerWidth && p.y >= hudBottom && p.y <= innerHeight - 12
      && Math.abs(hit.x - (x - w / 2)) < .01 && Math.abs(hit.y - (y - h / 2)) < .01;
  }));
});
assert(fits, "all four corners fit outside the HUD and unsafe bottom area and map to Drag");
await page.waitForFunction(() => window.__ts.game.trays.length > 0);
const route = await page.evaluate(() => {
  const { game: { player, trays }, renderer } = window.__ts;
  const tray = trays[0];
  return [renderer.project(player.x, player.y, 0),
    renderer.project(player.x + (tray.x - player.x) / 1.3, player.y + (tray.y - player.y) / 1.3, 0)];
});
await page.mouse.move(route[0].x, route[0].y);
await page.mouse.down();
await page.mouse.move(route[1].x, route[1].y, { steps: 5 });
await page.mouse.up();
await page.waitForFunction(() => window.__ts.game.traysUsed > 0);
assert.match(await page.locator("#bistro-guide").textContent(), /Collect pink Sugar Cubes/);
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
await page.locator("#sheet-title").filter({ hasText: "Pick a card" }).waitFor();
assert.match(await page.locator("#sheet .note").textContent(), /Tray cards improve a pickup/);
await page.locator(".card-art").evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
await page.screenshot({ path: path.join(out, "6-survivors-cards.png") });
await page.locator(".card").first().click();
assert.equal(await page.locator("#bistro-guide").isVisible(), false);
assert(await page.evaluate(() => JSON.parse(localStorage.getItem("sp_tiltsurvivors_v1")).bistroGuideDone));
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
