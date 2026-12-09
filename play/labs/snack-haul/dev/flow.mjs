// End-to-end flow through the real page and pedals. Run: node play/labs/snack-haul/dev/flow.mjs
import path from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = process.env.PLAYWRIGHT_HOME
  ? createRequire(path.join(process.env.PLAYWRIGHT_HOME, "package.json"))("playwright")
  : await import("playwright");
const URL = process.env.SH_URL || "http://localhost:4179/play/labs/snack-haul/?full=1";
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 812, height: 375 } });
const errors = [];
const aborted = [];
page.on("requestfailed", (r) => aborted.push({ url: r.url(), reason: r.failure()?.errorText }));
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error" && !/cloudflareinsights|ERR_FAILED/.test(m.text())) errors.push(m.text()); });
// Start on Home after a previous attempt, so this covers the main menu flow.
await page.addInitScript(() => {
  if (!localStorage.getItem("sp_snackhaul_v1")) {
    localStorage.setItem("sp_snackhaul_v1", JSON.stringify({ stats: { failed: 1 } }));
  }
});
await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
await page.goto(URL);
await page.waitForFunction(() => window.__snackHaul?.assets.done);
await page.waitForTimeout(600);
const log = (k, v) => console.log(k.padEnd(20), JSON.stringify(v));
const finish = (target, maxX) => page.evaluate(({ target, maxX }) => {
  const H = window.__snackHaul, g = H.state.game, t = g.terrain;
  let n = 0;
  while (g.status === "driving" && n++ < 16000) {
    const p = g.truck.getPosition(), vx = g.truck.getLinearVelocity().x, to = (t.zoneStart + t.zoneEnd) / 2 - p.x;
    if (maxX && p.x > maxX) break;
    let want = target; if (to < 40) want = Math.min(want, Math.max(0.1, to * 0.28));
    const i = { gas: false, brake: false };
    if (to < 1 && vx > 0.2) i.brake = true; else if (to < 0.5) {} else if (vx < want) i.gas = true; else if (vx > want + 1.6) i.brake = true;
    g.step(i);
  }
  return { status: g.status, reason: g.reason, live: g.live() };
}, { target, maxX });
const sheet = () => page.evaluate(() => document.getElementById("sheet").innerText.replace(/\n+/g, " | "));
const veilOn = () => page.waitForSelector(".veil.on", { timeout: 15000 });

// Real pedal, by mouse on the GAS button.
await page.click("[data-nav=play]");
await page.waitForTimeout(500);
const gas = await page.locator("#gas").boundingBox();
const x0 = await page.evaluate(() => window.__snackHaul.state.game.truck.getPosition().x);
await page.mouse.move(gas.x + 40, gas.y + 40); await page.mouse.down(); await page.waitForTimeout(1800); await page.mouse.up();
log("pedal moved", { x0, x1: await page.evaluate(() => window.__snackHaul.state.game.truck.getPosition().x), input: await page.evaluate(() => window.__snackHaul.state.input.gas) });
await page.keyboard.down("ArrowRight");
await page.keyboard.down("KeyD");
await page.keyboard.up("ArrowRight");
assert.equal(await page.evaluate(() => window.__snackHaul.state.input.gas), true);
await page.keyboard.down("ArrowLeft");
assert.deepEqual(await page.evaluate(() => window.__snackHaul.state.input), { gas: true, brake: true });
await page.click("#pause"); await veilOn(); log("pause", await sheet());
await page.click("[data-act=resume]");
assert.deepEqual(await page.evaluate(() => window.__snackHaul.state.input), { gas: false, brake: false });
await page.keyboard.up("KeyD");
await page.keyboard.up("ArrowLeft");
await finish(4.5); await veilOn(); log("delivery 1", await sheet());
assert.match(await sheet(), /Bakery Hills 2 · Sourdough Rise/);
assert.equal(await page.locator('[data-act="next"]').innerText(), "Next delivery");
const nextButton = await page.locator(".delivery-actions [data-act=next]").boundingBox();
assert.ok(nextButton && nextButton.y >= 0 && nextButton.y + nextButton.height <= page.viewportSize().height);
await page.click("[data-act=next]"); await page.waitForTimeout(300);
await finish(15); await veilOn();
const fastResult = await sheet();
log("fast delivery", fastResult);
await page.click("[data-act=garage]"); await page.waitForTimeout(300);
await page.evaluate(() => { const s = window.__snackHaul.save(); s.coins = 900; });
await page.click(".back"); await veilOn();
assert.equal(await sheet(), fastResult);
await page.click("[data-act=garage]");
await page.click("[data-up=straps]");
await page.click("[data-garage-tab=style]");
const lockedPaint = page.locator(".swatch[data-preview-paint]").first();
const paint = await lockedPaint.getAttribute("data-preview-paint");
await lockedPaint.click();
assert.equal(await page.evaluate(() => window.__snackHaul.state.paintPreview.id), paint);
assert.equal(await page.evaluate(() => window.__snackHaul.save().paint.pickup), undefined);
await page.click('[data-preview-paint=""]');
await page.click("[data-garage-tab=trucks]");
await page.click("[data-compare=van]");
const progress = () => page.evaluate(() => {
  const { autoTier, autoCeiling, savedAt, ...savedProgress } = window.__snackHaul.save();
  return savedProgress;
});
const beforeTrial = await progress();
await page.click("[data-act=garage-try]");
assert.equal(await page.evaluate(() => window.__snackHaul.state.game.spec.id), "van");
assert.equal((await finish(4.5)).status, "done");
await veilOn();
assert.match(await sheet(), /Test drive complete/);
assert.deepEqual(await progress(), beforeTrial);
await page.click("[data-act=delivery-back]");
await page.click("[data-compare=van]");
await page.click("[data-act=garage-buy]"); await page.waitForTimeout(400);
log("bought", await page.evaluate(() => { const s = window.__snackHaul.save(); return { coins: s.coins, trucks: s.trucks, truck: s.truck, up: s.upgrades, achieved: Object.keys(s.achieved) }; }));
await page.click(".back"); await page.click("[data-act=delivery-back]"); await page.click(".back");
await page.click("[data-nav=events]"); await page.click("[data-nav=daily]"); await page.waitForTimeout(400);
log("daily", await page.evaluate(() => { const g = window.__snackHaul.state.game; return { id: g.delivery.id, truck: g.spec.id }; }));
await finish(4); await veilOn(); log("daily done", await sheet());
await page.click("[data-act=garage]"); await page.click(".back");
await page.click("[data-act=delivery-back]"); await page.click(".back");
log("home daily", await page.evaluate(() => document.querySelector("[data-nav=events]").innerText.replace(/\n/g, " | ")));
for (const q of ["low", "medium", "high", "auto"]) {
  await page.click("[data-nav=settings]"); await page.click(`[data-set=quality][data-val=${q}]`); await page.waitForTimeout(350); await page.click(".back");
}
log("quality", await page.evaluate(() => window.__snackHaul.world().stats()));
await page.click("[data-nav=goals]"); log("goals", await page.evaluate(() => document.querySelectorAll(".goal.done").length)); await page.click(".back");
await page.reload(); await page.waitForFunction(() => window.__snackHaul?.assets.done); await page.waitForTimeout(400);
log("after reload", await page.evaluate(() => { const s = window.__snackHaul.save(); return { truck: s.truck, stars: s.stars, coins: s.coins, deliveries: s.stats.deliveries }; }));
const assetErrors = await page.evaluate(() => window.__snackHaul.assets.failed);
await browser.close();
if (errors.length) console.log("failed requests:", JSON.stringify(aborted));
errors.push(...assetErrors);
console.log("errors:", errors.length ? errors : "none");
process.exitCode = errors.length ? 1 : 0;
