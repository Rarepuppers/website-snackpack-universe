import assert from "node:assert/strict";
import { createRequire } from "node:module";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_HOME || site, "package.json"))("playwright");
const contentTypes = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const file = path.join(site, new URL(req.url, "http://localhost").pathname);
  if (!file.startsWith(site + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "content-type": contentTypes[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const url = `http://127.0.0.1:${server.address().port}/play/labs/snack-haul/index.html`;
const errors = [];
const key = "sp_snackhaul_v1";
const short = { width: 915, height: 412 };
const garage = '[data-nav="garage-continue"]';
const next = '[data-act="next"]';

async function open(save, { paid = true, viewport = short } = {}) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(/cloudflareinsights/, (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  await page.clock.setFixedTime(new Date(2026, 11, 9, 12));
  await page.addInitScript(([key, seed]) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(seed));
  }, [key, { stats: { deliveries: 1 }, coins: 5000, quality: "low", sound: false, ...save }]);
  await page.goto(url + (paid ? "?full=1" : ""));
  await page.waitForFunction(() => window.__snackHaul?.world() && document.querySelector(".home"));
  return page;
}

async function text(page, selector, pattern) {
  assert.match(await page.locator(selector).innerText(), pattern);
}
async function running(page, id) {
  assert.equal(await page.evaluate(() => window.__snackHaul.state.delivery.id), id);
}
// The real game reports and persists the result. Set the end state directly so
// the navigation checks do not depend on beating every road in real time.
async function finish(page, stars) {
  await page.evaluate((stars) => {
    const game = window.__snackHaul;
    const run = game.state.game;
    run.status = stars ? "done" : "failed";
    run.reason = stars ? "" : "fuel";
    run.time = 10;
    if (stars) run.cargo.forEach((cargo, index) => { cargo.lost = stars === 1 && index > 0; });
    game.state.mode = "result";
    game.finishDelivery(run);
  }, stars);
}
async function snapshot(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
}
async function openRoad(page, id) {
  const card = `[data-go="${id}"]`;
  await page.locator(card).click();
  await page.locator('[data-act="drive"]').click();
  await running(page, id);
}
async function oneActionFits(page, selector) {
  const rect = await page.locator(selector).boundingBox();
  assert.ok(rect && rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= page.viewportSize().width && rect.y + rect.height <= page.viewportSize().height);
}

try {
  const opening = await open({ bigText: true });
  await text(opening, ".career-progress", /Bakery Hills.*0\/8 cleared.*0\/24 stars/s);
  await oneActionFits(opening, ".career-progress");
  await opening.locator(".career-progress").click();
  await opening.locator('[data-go="bakery-1"]').click();
  await text(opening, "#sheet", /required loads for 3 stars.*One load at the depot clears/s);
  await opening.locator('[data-act="close"]').click();
  assert.equal(await opening.locator(":focus").getAttribute("data-go"), "bakery-1");
  await openRoad(opening, "bakery-1");
  await finish(opening, 1);
  await text(opening, "#sheet", /Route cleared.*Best 1 star.*Bakery Hills 2/s);
  await oneActionFits(opening, next);
  await opening.locator('[data-act="garage"]').click();
  await text(opening, garage, /Next delivery.*Bakery Hills 2/s);
  await opening.locator('[data-garage-tab="trucks"]').click();
  await opening.locator('[data-compare]').first().click();
  await opening.locator('[data-act="garage-try"]').click();
  const beforeTrial = await snapshot(opening);
  await finish(opening, 3);
  await opening.locator('[data-act="delivery-back"]').click();
  await text(opening, garage, /Bakery Hills 2/);
  assert.equal(await opening.locator('[data-garage-tab="trucks"]').getAttribute("aria-pressed"), "true");
  await opening.evaluate(() => window.SnackHaulBack());
  await text(opening, "#sheet", /Route cleared.*Best 1 star/s);
  assert.equal((await snapshot(opening)).coins, beforeTrial.coins);
  await opening.locator(next).click();
  await running(opening, "bakery-2");
  await finish(opening, 0);
  await opening.locator('[data-act="garage"]').click();
  await text(opening, garage, /Retry Sourdough Rise/);
  await opening.locator(garage).click();
  await running(opening, "bakery-2");
  await opening.reload();
  await text(opening, ".career-progress", /1\/8 cleared.*1\/24 stars/s);
  await opening.context().close();
  console.log("One-star clear, Garage continuation, trial and Back, failed retry, layout and reload passed");

  const thirteen = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`bakery-${i + 1}`, i < 5 ? 2 : 1]));
  const gate = await open({ stars: thirteen, best: { "bakery-1": 30 }, medal: { "bakery-1": 2 }, ghost: { "bakery-1": { v: 2, rev: 100, rec: [1, 5], time: 30 } } });
  await text(gate, '[data-nav="play"]', /Earn more stars.*1 star needed.*Dairy Dunes/s);
  await gate.locator('[data-nav="play"]').click();
  await text(gate, ".panel", /8\/8 cleared.*13\/24 stars.*13\/14 stars to Dairy Dunes/s);
  assert.equal(await gate.locator(".panel").evaluate((panel) => panel.scrollTop), 0);
  await gate.locator('[data-region="1"]').click();
  assert.equal(await gate.locator('[data-go="dunes-1"]').isEnabled(), false);
  await text(gate, '[data-go="dunes-1"]', /1 star needed in Bakery Hills/);
  await gate.locator('[data-region="0"]').click();
  await openRoad(gate, "bakery-1");
  await finish(gate, 3);
  await text(gate, "#sheet", /New best.*Dairy Dunes 1/s);
  await gate.locator(next).click();
  await running(gate, "dunes-1");
  await gate.context().close();
  console.log("13-to-14 region gate, exact lock reason and newly unlocked continuation passed");

  const mastered = await open({ roads: 2, stars: { "bakery-1": 3, "bakery-2": 1 }, best: { "bakery-1": 3 }, medal: { "bakery-1": 3 },
    ghost: { "bakery-1": { v: 2, rev: 2, rec: [1, 5], time: 3 } } });
  await mastered.locator(".career-progress").click();
  await openRoad(mastered, "bakery-1");
  await finish(mastered, 1);
  await text(mastered, "#sheet", /Best 3 stars.*Bakery Hills 3/s);
  await text(mastered, next, /Continue Career/);
  const existing = await snapshot(mastered);
  assert.equal(existing.stars["bakery-1"], 3);
  assert.equal(existing.best["bakery-1"], 3);
  assert.equal(existing.medal["bakery-1"], 3);
  assert.deepEqual(existing.ghost["bakery-1"].rec, [1, 5]);
  await mastered.context().close();
  console.log("Replaying a mastered road preserved its stars, record, medal and ghost");

  const free = await open({ stars: { ...thirteen, "bakery-1": 3, "dunes-1": 1, "dunes-2": 1 } }, { paid: false, viewport: { width: 996, height: 448 } });
  await text(free, '[data-nav="play"]', /View Full Game.*Free Career complete.*Dairy Dunes 3/s);
  // The web trial welcomes a returning player first.
  await free.locator("[data-act=close]").click();
  await free.locator(".career-progress").click();
  await text(free, ".panel", /Full Game/);
  await openRoad(free, "dunes-2");
  await finish(free, 1);
  await text(free, next, /View Full Game/);
  await oneActionFits(free, next);
  await free.locator(next).click();
  await text(free, "#sheet", /Full Game/);
  await free.context().close();
  console.log("Free Career completion and an explicit Full Game boundary passed");

  const side = await open({ stars: { ...thirteen, "back-5": 1 } });
  await side.locator(".career-progress").click();
  await side.locator('[data-region="0"]').click();
  await openRoad(side, "back-6");
  await finish(side, 1);
  await text(side, next, /View Back Roads/);
  await text(side, '[data-act="career"]', /Continue Career/);
  await side.locator(next).click();
  assert.equal(await side.locator(":focus").getAttribute("data-go"), "back-6");
  await side.context().close();
  console.log("The last Back Road returns to its own progress with an explicit Career option");

  const allStars = Object.fromEntries(["bakery", "dunes", "harbour", "frost", "chilli", "market"]
    .flatMap((region) => Array.from({ length: 8 }, (_, i) => [`${region}-${i + 1}`, 3])));
  const completed = await open({ stars: allStars });
  await text(completed, '[data-nav="play"]', /View Career progress.*Career mastered/s);
  await completed.context().close();

  const daily = await open({ stars: { "bakery-1": 1 } });
  await daily.locator('[data-nav="events"]').click();
  await daily.locator('[data-nav="daily"]').click();
  await running(daily, "daily-2026-12-09");
  await finish(daily, 3);
  await text(daily, "#sheet", /Daily complete.*1-day streak/s);
  await text(daily, next, /Continue Career/);
  assert.equal(await daily.locator('#sheet .lines li').filter({ hasText: "Daily delivery" }).count(), 1);
  assert.deepEqual((await snapshot(daily)).stars, { "bakery-1": 1 });
  await daily.locator('[data-act="retry"]').click();
  await running(daily, "daily-2026-12-09");
  await finish(daily, 3);
  assert.equal(await daily.locator('#sheet .lines li').filter({ hasText: "Daily delivery" }).count(), 0);
  await daily.locator(next).click();
  await running(daily, "bakery-2");
  await daily.evaluate(() => window.__snackHaul.startDelivery(window.__snackHaul.SH.dailyDelivery("2026-12-09")));
  await finish(daily, 0);
  await daily.locator('[data-act="garage"]').click();
  await daily.clock.setFixedTime(new Date(2026, 11, 10, 0, 30));
  await daily.locator(garage).click();
  await running(daily, "daily-2026-12-10");
  await daily.context().close();
  console.log("Daily-to-Career, first-clear rewards, save isolation and Garage rollover passed");
  // Daily load counts: the card, the start message and the HUD agree with the truck.
  // 9 Dec carries five from the start; 27 Dec starts with four and picks up two.
  for (const [day, viewport, bigText] of [[9, short, false], [27, short, false], [27, { width: 667, height: 320 }, true]]) {
    const counts = await open({ stars: { "bakery-1": 1 }, bigText }, { viewport });
    await counts.clock.setFixedTime(new Date(2026, 11, day, 12));
    const split = day === 27, start = split ? "4 loaded · 2 to pick up" : "5 loads";
    await counts.locator('[data-nav="events"]').click();
    await text(counts, "[data-daily-load]", new RegExp(start));
    await counts.locator('[data-nav="daily"]').click();
    await text(counts, "#toast", new RegExp(start));
    await text(counts, "#load", split ? /4\s+loaded\s+·\s+2\s+to\s+pick\s+up/ : /5\/5/);
    const hud = await counts.evaluate(() => {
      const bar = document.querySelector(".hud"), items = [...bar.children].filter((e) => !e.hidden && getComputedStyle(e).position !== "absolute").map((e) => e.getBoundingClientRect());
      return { overflow: items.at(-1).right > innerWidth, overlap: items.some((r, i) => i && r.left < items[i - 1].right - 0.5) };
    });
    assert.deepEqual(hud, { overflow: false, overlap: false });
    if (split && viewport === short) {
      // The bot drives the real run: stop on the mat with one load lost, then drive past it.
      for (const want of ["loaded", "missed"]) {
        const ended = await counts.evaluate((want) => {
          const { SH, state, startDelivery } = window.__snackHaul;
          startDelivery(SH.dailyDelivery("2026-12-27"));
          const g = state.game, blind = Object.create(g, { pickupState: { value: "none" } });
          g.cargo[0].lost = true;
          for (let i = 0; i < 12000 && g.status === "driving" && g.pickupState === "ahead"; i++) g.step(SH.botInput(want === "missed" ? blind : g, 6));
          return g.pickupState;
        }, want);
        assert.equal(ended, want);
        await counts.waitForFunction(() => !/pick\s+up/.test(document.getElementById("load").innerText));
        const shown = await counts.evaluate(() => {
          const g = window.__snackHaul.state.game;
          return { text: document.getElementById("load").innerText.replace(/\s+/g, " ").trim(), live: g.live() };
        });
        assert(shown.live < 6);
        assert.equal(shown.text, `${shown.live}/6` + (want === "missed" ? " · 2 missed" : ""));
      }
    }
    await counts.context().close();
  }
  console.log("Daily load counts, pickup and missed-pickup labels passed");
  // Every badge at once on the smallest screen: one line, clear of the progress bar, Pause on screen.
  const tiny = await open({ stars: { "bakery-1": 1 }, bigText: true }, { viewport: { width: 667, height: 320 } });
  await tiny.evaluate(() => window.__snackHaul.startDelivery(window.__snackHaul.SH.dailyDelivery("2026-12-27")));
  await text(tiny, "#load", /2\s+to\s+pick\s+up/);
  const badges = await tiny.evaluate(() => {
    const el = (id) => document.getElementById(id);
    for (const id of ["extra", "gap", "lasso"]) el(id).hidden = false;
    el("extra").textContent = "+2 extra"; el("gap").textContent = "+1.2s";
    return { loadTop: el("load").getBoundingClientRect().top, loadHeight: el("load").getBoundingClientRect().height, barBottom: document.querySelector(".progress").getBoundingClientRect().bottom, pauseRight: el("pause").getBoundingClientRect().right, width: innerWidth };
  });
  assert(badges.loadTop >= badges.barBottom && badges.loadHeight < 34 && badges.pauseRight <= badges.width, JSON.stringify(badges));
  // The pause card changes sound without ending the run.
  await tiny.evaluate(() => { window.__run = window.__snackHaul.state.game; window.SnackHaulBack(); });
  await text(tiny, "#sheet", /Leave delivery/);
  assert.equal(await tiny.locator('#sheet [data-act="settings"]').count(), 0);
  const before = await tiny.evaluate(() => ({ sound: window.__snackHaul.save().sound, music: window.__snackHaul.save().music, time: window.__run.time }));
  for (const group of ["sound", "music"]) await tiny.locator(`#sheet [data-quick="${group}"]`).click();
  const changed = await snapshot(tiny);
  assert.equal(changed.sound, !before.sound);
  assert.equal(changed.music, !(before.music !== false));
  const card = await tiny.locator("#sheet").boundingBox();
  assert(card.y >= 0 && card.y + card.height <= 320, JSON.stringify(card));
  assert.equal(await tiny.evaluate(() => window.__run.time), before.time);
  await tiny.locator('#sheet [data-act="resume"]').click();
  assert(await tiny.evaluate(() => window.__snackHaul.state.game === window.__run && window.__snackHaul.state.mode === "drive"));
  await tiny.context().close();

  // Back during the loss replay returns to the result card, wherever the run started.
  for (const from of ["home", "events"]) {
    const lost = await open({ stars: { "bakery-1": 1 } });
    await lost.evaluate((from) => {
      const { SH, state, startDelivery, finishDelivery } = window.__snackHaul;
      state.screen = from;
      startDelivery(SH.findDelivery("bakery-2"));
      const g = state.game;
      for (let i = 0; i < 900 && g.status === "driving"; i++) g.step({ gas: true, brake: false });
      g.fuel = 0;
      for (let i = 0; i < 9000 && g.status === "driving"; i++) g.step({ gas: false, brake: true });
      state.mode = "result";
      finishDelivery(g);
    }, from);
    await lost.locator('[data-act="replay"]').click();
    assert.equal(await lost.evaluate(() => window.__snackHaul.state.mode), "replay");
    await lost.evaluate(() => window.SnackHaulBack());
    assert.deepEqual(await lost.evaluate(() => [window.__snackHaul.state.mode, !!window.__snackHaul.state.replay, document.getElementById("veil").classList.contains("on")]), ["result", false, true]);
    await lost.context().close();
  }
  console.log("Small-screen badges, pause settings and replay Back passed");
  for (const [viewport, bigText, lassos] of [
    [{ width: 812, height: 375 }, false, 0],
    [{ width: 667, height: 320 }, true, 3],
  ]) {
    const settings = await open({ bigText, lassos, lassoAuto: true }, { viewport });
    await settings.waitForFunction(() => window.__snackHaul.world().assetStamp);
    await settings.locator('[data-nav="settings"]').click();
    const lasso = settings.getByRole("group", { name: "Lucky Lasso" });
    const bounds = await lasso.evaluate(group => {
      const row = group.closest(".settings-row");
      const actions = group.getBoundingClientRect();
      const help = row.querySelector(".settings-help").getBoundingClientRect();
      const panel = row.closest(".settings-panel");
      return { groupBottom: actions.bottom, helpTop: help.top, horizontalOverflow: panel.scrollWidth > panel.clientWidth };
    });
    assert(bounds.helpTop >= bounds.groupBottom);
    assert.equal(bounds.horizontalOverflow, false);
    await text(settings, ".settings-row:has([data-set=lasso]) .settings-help", new RegExp(`${lassos} of 3`));
    await lasso.getByRole("button", { name: "Save for later" }).click();
    assert.equal(await lasso.getByRole("button", { name: "Save for later" }).getAttribute("aria-pressed"), "true");
    assert.equal(await settings.locator(":focus").getAttribute("data-set"), "lasso");
    await settings.reload();
    await settings.locator('[data-nav="settings"]').click();
    assert.equal(await lasso.getByRole("button", { name: "Save for later" }).getAttribute("aria-pressed"), "true");
    assert.equal((await snapshot(settings)).lassos, lassos);
    await settings.context().close();
  }

  // Preserve a previous explicit choice and let Device default resume live tracking.
  const fresh = await open({}, { viewport: { width: 667, height: 320 } });
  await fresh.locator('[data-nav="settings"]').click();
  const full = fresh.locator('[data-set="shake"][data-val="1"]');
  const steady = fresh.locator('[data-set="cameraShake"][data-val="0"]');
  assert.equal(await full.getAttribute("aria-pressed"), "true");
  await steady.click();
  const motionState = () => fresh.evaluate(() => {
    const w = window.__snackHaul.world();
    return [w.reduceMotion, w.cameraShake];
  });
  assert.deepEqual(await motionState(), [false, false]);
  await fresh.reload();
  await fresh.waitForFunction(() => window.__snackHaul?.world()?.cameraShake === false);
  assert.deepEqual(await motionState(), [false, false]);
  await fresh.emulateMedia({ reducedMotion: "reduce" });
  await fresh.waitForFunction(() => window.__snackHaul.world().reduceMotion);
  assert.deepEqual(await motionState(), [true, false]);
  await fresh.emulateMedia({ reducedMotion: "no-preference" });
  await fresh.waitForFunction(() => !window.__snackHaul.world().reduceMotion);
  assert.deepEqual(await motionState(), [false, false]);
  await fresh.context().close();

  const motion = await open({ shake: false, motionPicked: true });
  await motion.waitForFunction(() => window.__snackHaul.world().assetStamp);
  const cameraX = page => page.evaluate(() => window.__snackHaul.world().camera.position.x);
  const stopped = await cameraX(motion);
  await motion.waitForTimeout(180);
  assert.equal(await cameraX(motion), stopped);
  await motion.emulateMedia({ reducedMotion: "reduce" });
  await motion.locator('[data-nav="settings"]').click();
  const motionControls = motion.getByRole("group", { name: "Motion", exact: true });
  assert.equal(await motionControls.getByRole("button", { name: "Reduced" }).getAttribute("aria-pressed"), "true");
  await motionControls.getByRole("button", { name: "Full" }).click();
  await motion.reload();
  await motion.waitForFunction(() => window.__snackHaul.world()?.reduceMotion === false);
  await motion.locator('[data-nav="settings"]').click();
  await motionControls.getByRole("button", { name: "Device default" }).click();
  await motion.waitForFunction(() => window.__snackHaul.world().reduceMotion);
  await motion.emulateMedia({ reducedMotion: "no-preference" });
  await motion.waitForFunction(() => !window.__snackHaul.world().reduceMotion);
  await motion.locator('.settings-panel [data-nav="home"]').click();
  await motion.evaluate(() => window.SnackHaulPause());
  const suspended = await cameraX(motion);
  await motion.waitForTimeout(180);
  assert.equal(await cameraX(motion), suspended);
  await motion.evaluate(() => window.SnackHaulResume());
  await motion.waitForFunction(x => Math.abs(window.__snackHaul.world().camera.position.x - x) > 0.015, suspended);
  await motion.context().close();
  console.log("Settings geometry, Lasso persistence, motion preferences and native menu pause/resume passed");

  const season = await open({ crew: { duncan: true, subzero: true }, stars: { "bakery-1": 3 }, winterRewards: { snowflake: true } });
  await season.waitForFunction(() => window.__snackHaul.assets.done);
  const changeDay = async day => {
    await season.clock.setFixedTime(new Date(2027, 0, day, day === 6 ? 23 : 0, day === 6 ? 59 : 0));
    await season.evaluate(() => window.SnackHaulResume());
  };
  await changeDay(6);
  await season.click('[data-nav="winter"]');
  await changeDay(7);
  assert.equal(await season.locator(".home").count(), 1);
  assert.equal(await season.locator('[data-nav="winter"]').count(), 0);
  await changeDay(6);
  await season.evaluate(() => {
    const h = window.__snackHaul;
    h.startDelivery(h.SH.WINTER_DOORS[2]);
    window.SnackHaulPause();
  });
  await changeDay(7);
  assert.equal(await season.locator('#sheet [data-act="retry"]').count(), 0);
  await season.click('[data-act="resume"]');
  await season.evaluate(() => {
    const h = window.__snackHaul, g = h.state.game;
    while (g.status === "driving" && g.clock < 200) g.step(h.SH.botInput(g, 4.4));
    if (g.status !== "done") throw Error("Door 3 did not finish");
    h.state.mode = "result";
    h.finishDelivery(g);
  });
  await text(season, "#sheet", /Home/);
  assert.equal(await season.locator('#sheet [data-act="retry"]').count(), 0);
  await season.reload();
  await season.waitForFunction(() => window.__snackHaul?.assets.done);
  const savedSeason = await season.evaluate(() => window.__snackHaul.save());
  assert(savedSeason.winterRewards.snowflake && savedSeason.winterRewards.sleigh && savedSeason.events.winter2026.doors[3]);
  await season.evaluate(() => {
    const h = window.__snackHaul;
    h.startDelivery(h.SH.ORDERS[0]);
  });
  await finish(season, 3);
  await text(season, "#sheet .duncan", /Mabel Crumb.*Save room/s);
  await season.context().close();
  console.log("Winter rollover, saved rewards and customer reply passed");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
