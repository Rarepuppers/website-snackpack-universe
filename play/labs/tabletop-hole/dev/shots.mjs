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
async function open(query = "", save = null) {
  const page = await browser.newPage({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if ((m.type() === "error" || m.type() === "warning") && !m.text().includes("GL Driver Message")) errors.push(m.text()); });
  await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  if (save) await page.addInitScript((data) => {
    if (!localStorage.getItem("th_proto_v1")) localStorage.setItem("th_proto_v1",JSON.stringify(data));
  },save);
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

page = await open("?level=3&bot=expert&all=1");
await ffwd(page, "g.hole.tier >= 6");
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(out, "5-wedding-mid.png") });
await page.close();

page = await open("?level=12&bot=expert&all=1");
const models = await page.evaluate(() => Object.keys(window.__th.view.models).sort().join(","));
const manifest = JSON.parse(fs.readFileSync(path.join(here,"../models.json")));
const bakeryModels = Object.keys(manifest.models).filter(id => !manifest.models[id].paidWorld);
assert.equal(models,bakeryModels.sort().join(","),"the free route loads every Bakery GLB and skips paid-world models");
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(out, "6-finale-counter.png") });
await ffwd(page, "g.stage > 0");
await page.waitForTimeout(1600);
await page.screenshot({ path: path.join(out, "7-finale-reveal.png") });
await ffwd(page, "g.hole.tier >= 11");
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(out, "8-finale-town.png") });
await ffwd(page, "false");
await page.waitForTimeout(2200);
await page.screenshot({ path: path.join(out, "9-results.png") });
const result = await page.evaluate(() => window.__th.game.result);
console.log(`finale bot: ${result.stars} stars, finale ${result.finale}, ${result.eaten}/${result.total} eaten`);
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("th_proto_v1")));
assert.equal(saved.stars["town-3"], result.stars, "the result is saved");
await page.close();

// Fit hints use the same save path as the native preview. Seed a save from
// before the setting existed, then switch modes using the real Settings UI.
const legacy = { v:1, stars:{}, best:{}, plays:0, settings:{ sound:false, vibe:false, gfx:"mid", fps:false } };
page = await open("",legacy);
const fitSetting = page.locator('[data-key="fitHints"]');
await page.click("#settings");
assert.equal(await fitSetting.locator('[aria-pressed="true"]').textContent(),"Tutorial");
await page.click("#done");
await page.click("[data-level='0']");
await page.click("#go");

await page.waitForFunction(() => window.__th.view.fitMarks.count > 0);
assert.ok(await page.evaluate(() => window.__th.view.fitMarks.count <= 3));
await page.evaluate(() => {
  const g = window.__th.game;
  const p = g.props.find(p => p.type === "mug" && p.y > 0);
  g.hole.x = p.x - g.hole.r - p.t.minRadius * .36;
  g.hole.y = p.y;
});
await page.keyboard.down("d");
await page.waitForFunction(() => {
  const cue = document.querySelector("#toast.on");
  return cue?.textContent === "Grow to swallow this";
});
await page.keyboard.up("d");
await ffwd(page,"g.hole.tier >= 1");
await page.waitForFunction(() => window.__th.view.fitMarks.count === 0 &&
  JSON.parse(localStorage.getItem("th_proto_v1")).fitTutorialDone === true);
await page.close();

page = await open("",{ ...legacy, fitTutorialDone:true });
await page.click("#settings");
await fitSettingFor(page,"off");
await page.reload();
await page.click("#settings");
assert.equal(await page.locator('[data-key="fitHints"] [aria-pressed="true"]').textContent(),"Off");
await page.click("#done");
await page.click("[data-level='0']");
await page.click("#go");
assert.equal(await page.evaluate(() => window.__th.view.fitMarks.count),0);
await page.close();

page = await open("",{ ...legacy, fitTutorialDone:true });
await page.click("#settings");
await fitSettingFor(page,"always");
await page.click("[data-level='0']");
await page.click("#go");
await page.waitForFunction(() => window.__th.view.fitMarks.count > 0);
console.log("fit hints: legacy default, grow cue, first-size-up fade, persistent Off, and Always OK");
await page.close();

async function fitSettingFor(page, mode) {
  await page.click(`[data-key="fitHints"] [data-v="${mode}"]`);
  assert.equal(await page.locator('[data-key="fitHints"] [aria-pressed="true"]').getAttribute("data-v"),mode);
  await page.click("#done");
}

// The playtest has its own menu and leaves campaign progress alone.
page = await open("?playtest=1",legacy);
await page.screenshot({ path: path.join(out, "10-bakery-playtest.png") });
const labSaveBefore = await page.evaluate(() => localStorage.getItem("th_proto_v1"));

for (const [id, heading] of [
  ["order", "Order filled!"], ["chain", "Cookie stack cleared!"], ["zen", "Counter cleared!"]
]) {
  await page.click(`[data-playtest="${id}"]`);
  await page.click("#go");
  if (id === "order") {
    assert.equal(await page.locator("#order-counts li").count(),3);
    await page.screenshot({ path: path.join(out,"11-bakery-order.png") });
  } else if (id === "chain") {
    assert.equal(await page.locator("#goal-text").textContent(),"Swallow the soda");
    assert.equal(await page.evaluate(() => window.__th.game.props.filter(p => p.stacked).length),3);
    await ffwd(page,"g.goal.toppled");
    assert.equal(await page.evaluate(() => window.__th.game.props.some(p => p.stacked)),false);
    await page.screenshot({ path: path.join(out,"12-soda-chain.png") });
  } else {
    assert.equal(await page.locator("#clock-panel").isVisible(),false);
    await page.click("#pause");
    assert.doesNotMatch(await page.locator("#sheet").textContent(),/s left/);
    await page.click("#resume");
    await page.screenshot({ path: path.join(out,"13-zen-clear.png") });
  }
  await ffwd(page,"false");
  await page.getByRole("heading",{name:heading,exact:true}).waitFor();
  await page.click("#menu");
}
assert.equal(await page.evaluate(() => localStorage.getItem("th_proto_v1")),labSaveBefore);
await page.close();
console.log("bakery playtest: order checklist, stack reaction, untimed Zen and isolated results OK");

// Use the normal progression menu and save path for Zen and Blitz.
page = await open("",legacy);
assert.equal(await page.locator("[data-level]").count(),12);
assert.equal(await page.locator("[data-level]:enabled").count(),1);
assert.equal(await page.locator("[data-zen]:enabled").count(),0);
await page.click("[data-level='0']");
await page.click("#go");
await ffwd(page,"false");
await page.click("#try-zen");
await page.click("#go");
assert.equal(await page.locator("#clock-panel").isVisible(),false);
await ffwd(page,"false");
await page.getByRole("heading",{name:"Counter cleared!",exact:true}).waitFor();
await page.click("#menu");
assert.equal(await page.locator("[data-level]:enabled").count(),2);
assert.equal(await page.locator("[data-zen]:enabled").count(),1);
assert.equal(await page.locator("[data-zen='0']").textContent().then(t => t.trim()),"Cleared");
await page.click("#blitz");
await page.click("#go");
await ffwd(page,"false");
await page.getByRole("heading",{name:/medal|Blitz finished/}).waitFor();
const records = await page.evaluate(() => JSON.parse(localStorage.getItem("th_proto_v1")));
assert.deepEqual(Object.keys(records.stars),["counter-1"]);
assert.equal(records.zen["counter-1"],true);
assert.ok(records.blitzBest > 0);
await page.screenshot({path:path.join(out,"14-blitz-result.png")});
await page.reload();
assert.equal(await page.locator("[data-zen='0']").textContent().then(t => t.trim()),"Cleared");
await page.click("#blitz");
await page.getByText("Personal best " + records.blitzBest.toLocaleString()).waitFor();
await page.close();

page = await open("?all=1");
assert.equal(await page.locator("[data-level]:enabled").count(),12);
assert.equal(await page.locator("[data-zen]:enabled").count(),0);
await page.click("[data-level='8']");
await page.click("#go");
assert.ok(await page.evaluate(() => Boolean(window.__th.view.bistro)));
await page.screenshot({path:path.join(out,"15-bistro.png")});
await page.close();
console.log("Bakery Hills: 12 campaign levels, earned Zen clear, saved Blitz best and Bistro model OK");

await browser.close();
server.close();
if (errors.length) { console.error("page errors:\n" + errors.join("\n")); process.exit(1); }
console.log(`shots: OK (${out})`);
