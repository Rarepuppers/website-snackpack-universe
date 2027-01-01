// The web trial, and that none of it reaches the apps.
// PLAYWRIGHT_HOME=<site with node_modules> node play/labs/snack-haul/dev/check-web-trial.mjs [screenshot-dir]
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const site = fileURLToPath(new URL("../../../../", import.meta.url)), shots = process.argv[2];
const { chromium } = process.env.PLAYWRIGHT_HOME
  ? createRequire(path.join(process.env.PLAYWRIGHT_HOME, "package.json"))("playwright") : await import("playwright");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg" };
const server = http.createServer((req, res) => {
  let file = path.join(site, decodeURIComponent(req.url.split("?")[0]));
  if (file.endsWith(path.sep)) file += "index.html";
  if (!file.startsWith(site) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port, game = "/play/labs/snack-haul/";
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--host-resolver-rules=MAP public.test 127.0.0.1"] });
const errors = [];
async function open({ host = "public.test", query = "", native = false, save, size = { width: 390, height: 844 }, ua } = {}) {
  const page = await browser.newPage({ viewport: size, userAgent: ua });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.addInitScript(({ native, save }) => {
    if (native) window.ReactNativeWebView = { postMessage() {} };
    if (save && !localStorage.getItem("sp_snackhaul_v1")) localStorage.setItem("sp_snackhaul_v1", JSON.stringify(save));
  }, { native, save });
  await page.goto(`http://${host}:${port}${game}${query}`);
  await page.waitForFunction(() => window.__snackHaul?.assets.done, null, { timeout: 90000 });
  await page.waitForTimeout(500);
  return page;
}
const info = (page) => page.evaluate(() => { const H = window.__snackHaul; return { mode: H.state.mode, road: H.state.delivery?.id, upgrades: H.save().upgrades, veil: document.querySelector(".veil.on") ? document.getElementById("sheet").innerText : "" }; });
const shot = async (page, name) => { if (shots) await page.screenshot({ path: path.join(shots, name + ".png") }); };
const win = async (page) => {
  await page.evaluate(() => {
    const H = window.__snackHaul, g = H.state.game;
    for (let n = 0; g.status === "driving" && n < 16000; n++) g.step(H.SH.botInput(g, 9));
  });
  await page.waitForFunction(() => window.__snackHaul.state.mode === "result", null, { timeout: 90000 });
  await page.waitForTimeout(400);
};
const enabledRoads = async (page) => {
  await page.evaluate(() => document.querySelector("[data-nav=routes]").click());
  await page.waitForSelector(".route");
  return page.$$eval("[data-go]", (els) => els.map((e) => [e.dataset.go, !e.disabled]));
};

// A new visitor: welcome, upgraded truck, third road, then the app card after three deliveries.
let page = await open({ query: "?full=1" });
let s = await info(page);
assert.match(s.veil, /web trial/i);
assert.deepEqual(Object.values(s.upgrades), [3, 3, 3, 3, 3]);
assert.equal(await page.locator("#sheet .store-link").count(), 2);
await shot(page, "welcome-portrait");
await page.click("[data-act=trial-start]");
s = await info(page);
assert.deepEqual([s.mode, s.road, s.veil], ["drive", "bakery-3", ""]);
await page.waitForTimeout(1200);
await shot(page, "drive");
const seen = [];
for (let i = 0; i < 3; i++) {
  await win(page);
  seen.push([(await info(page)).road, await page.locator(".trial-card").count()]);
  if (i < 2) await page.click("[data-act=next]");
}
console.log("deliveries", JSON.stringify(seen));
assert.deepEqual(seen.map((x) => x[1]), [0, 0, 1]);
await page.locator(".trial-card").scrollIntoViewIfNeeded();
await shot(page, "card");
await page.click("[data-act=trial-close]");
assert.equal(await page.locator(".trial-card").count(), 0);
await page.click("[data-act=delivery-back]");
await page.evaluate(() => window.__snackHaul.state.mode);
await shot(page, "routes");
let roads = await page.$$eval("[data-go]", (els) => els.map((e) => [e.dataset.go, !e.disabled]));
assert.ok(roads.length === 10 && roads.every((r) => r[1]), JSON.stringify(roads));
assert.equal(await page.locator("[data-test]:not([disabled])").count(), 4);
await page.click('[data-region="2"]');
assert.equal(await page.locator("[data-go]").count(), 0, "paid roads stay locked");
await page.reload();
await page.waitForFunction(() => window.__snackHaul?.assets.done, null, { timeout: 90000 });
await page.waitForTimeout(500);
assert.equal((await info(page)).veil, "", "the welcome shows once");
await shot(page, "home-portrait");
await page.close();

// Phones get one store button; a returning visitor keeps progress and gets the upgrades.
page = await open({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile", size: { width: 812, height: 375 },
  save: { coins: 77, stars: { "bakery-1": 2, "harbour-3": 3 }, upgrades: { engine: 4 }, stats: { deliveries: 5 }, webFull: true } });
s = await info(page);
assert.match(s.veil, /Keep driving/);
assert.equal(s.upgrades.engine, 4); assert.equal(s.upgrades.tyres, 3);
assert.equal(await page.evaluate(() => window.__snackHaul.save().stars["harbour-3"]), 3);
assert.match(await page.locator("#sheet .store-link").getAttribute("href"), /apps\.apple\.com/);
await shot(page, "welcome-landscape");
await page.click("[data-act=close]");
await shot(page, "home-landscape");
await page.close();

// The apps: nothing changes.
page = await open({ native: true });
s = await info(page);
assert.deepEqual([s.mode, s.road, s.veil], ["drive", "bakery-1", ""]);
assert.deepEqual(s.upgrades, {});
await page.close();
page = await open({ native: true, save: { stats: { failed: 1 } } });
assert.doesNotMatch(await page.locator(".home").innerText(), /trial|get the app/i);
roads = await enabledRoads(page);
assert.deepEqual(roads.filter((r) => r[1]).map((r) => r[0]), ["bakery-1"]);
await page.close();

// ?full=1 still opens everything on this computer, for testing and filming.
page = await open({ host: "127.0.0.1", query: "?full=1", save: { stats: { failed: 1 } } });
assert.equal((await info(page)).veil, "");
assert.equal(await page.locator(".dock-pro").count(), 0);
await page.setViewportSize({width:915,height:412});
await page.evaluate(() => {
  const save = window.__snackHaul.save();
  for (const region of ["bakery","dunes"]) for (let i=1; i<=6; i++) save.stars[region+"-"+i] = 3;
  save.lassos = 2;
});
await enabledRoads(page);
assert.equal(await page.locator(".roadmap span").count(), 8);
await shot(page,"delivery-map");
await page.click('[data-go="bakery-1"]');
await page.click("[data-act=route-lasso]");
assert.equal(await page.evaluate(() => window.__snackHaul.save().lassoAuto),false);
const score = () => page.evaluate(() => {
  const { stars, coins, lassos, best, mastery } = window.__snackHaul.save();
  return { stars, coins, lassos, best, mastery };
});
const before = await score();
await page.click("[data-act=practice]");
await win(page);
assert.deepEqual(await score(),before);
await page.click("[data-act=delivery-back]");
await page.click('[data-region="1"]');
assert.equal(await page.locator('[data-go="dunes-9"]:enabled').count(),1);
assert.equal(await page.locator('[data-go="dunes-10"]:disabled').count(),1);
await page.click('[data-go="dunes-9"]');
await page.click('[data-act="drive"]');
assert.equal(await page.evaluate(() => window.__snackHaul.world().shopActor.kind),"creamery");
await win(page);
assert.equal((await score()).stars["dunes-9"] > 0,true);
assert.equal(await page.evaluate(() => window.__snackHaul.SH.regionStars(1,window.__snackHaul.save().stars)),18);
await page.close();
if (shots) {
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://public.test:${port}/apps/snack-haul/`);
  await page.waitForTimeout(1000); await shot(page, "app-page");
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
  await page.locator(".store-badge-link").first().scrollIntoViewIfNeeded(); await shot(page, "app-page-phone");
}
assert.deepEqual(errors, []);
console.log("web trial: ok");
await browser.close(); server.close();
