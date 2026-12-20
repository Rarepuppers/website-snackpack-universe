// Mobile menus, locked routes, stage continuity and upgrade controls.
// node play/labs/tilt-survivors/dev/arena-check.mjs <out-dir>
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
  if (!(file.startsWith(path.join(site, "play/labs/tilt-survivors/")) ||
        file.startsWith(path.join(site, "assets/fonts/"))) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/play/labs/tilt-survivors/index.html`;

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
async function open(url) {
  const page = await browser.newPage({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 1, hasTouch: false });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.addInitScript(() => {
    const key = "sp_tiltsurvivors_v1";
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ v: 1, controlChosen: true, control: "drag" }));
  });
  await page.goto(url);
  await page.waitForFunction(() => window.__ts && window.__ts.game);
  return page;
}

try {
  const p = await open(base);
  const snap = async name => { console.log(name);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(out, name + ".png") });
    assert(await p.evaluate(() => document.querySelector("#sheet").scrollWidth <= document.querySelector("#sheet").clientWidth + 1));
  };
  async function checkRecipes() {
    await p.goto(base + "?feel=1&recipes=1");
    await p.setViewportSize({width:360,height:640});
    await p.click("#go-survivors");
    await p.click('[data-stage=""]');
    await p.click(".recipe-book summary");
    await p.locator(".recipe-book").scrollIntoViewIfNeeded();
    await snap("cookbook");
    await p.click("#play");
    await p.evaluate(() => {
      const g = __ts.game;
      g.cards = { soda: 3, vortex: 2, magnet: 1 };
      g.offer = ["syrup", "vortex", "grip"];
      g.status = "cards";
    });
    await p.waitForSelector("[data-card=syrup]");
    assert.match(await p.locator("[data-card=syrup]").innerText(), /Ready · Collect Soda Fountain/);
    assert.match(await p.locator("[data-card=vortex]").innerText(), /Ready · Collect Syrup Vortex/);
    await snap("recipe-picks");
    await p.click("[data-card=syrup]");
    await p.waitForFunction(() => __ts.game.status === "playing");
    await p.evaluate(() => {
      const g = __ts.game;
      g.trays.push({ id: 800, t: 0, life: 5, kind: "soda", x: g.player.x, y: g.player.y });
    });
    await p.waitForFunction(() => __ts.save.recipes?.float);
    await p.click("#pause");
    await p.click(".recipe-book summary");
    assert.match(await p.locator(".recipe-book").innerText(), /1.2 seconds/);
    await p.locator(".recipe-book").scrollIntoViewIfNeeded();
    await snap("recipe-pause");
    await p.reload();
    await p.click("#go-survivors");
    assert.match(await p.locator(".recipe-book summary").innerText(), /1\/2 discovered/);
    await p.click("[data-stage=bistro-1]");
    assert.equal(await p.locator(".recipe-book").count(), 0);
    await p.click('[data-stage=""]');
    await p.click("#play");
    await p.evaluate(() => {
      const g = __ts.game;
      for (const id of ["vortex","vortex","vortex","magnet"]) {
        g.offer = [id]; g.status = "cards"; g.pick(id, true);
      }
      g.trays.push({ id: 801, kind: "vortex", x: g.player.x, y: g.player.y, t: 0, life: 5 });
    });
    await p.waitForFunction(() => __ts.renderer.cycloneRims.filter(r => r.visible).length === 2);
    await snap("cyclone");
    await p.waitForFunction(() => __ts.save.recipes?.cyclone);
    await p.evaluate(() => {
      const g = __ts.game;
      g.clock = TiltSurvivors.SURVIVORS.midAt;
      g.step(null);
      const b = g.bosses[0];
      b.state = "live";
      g.trays.push({ id: 802, kind: "shock", x: g.player.x, y: g.player.y, t: 0, life: 5 });
      g.step(null);
      b.cd = 5;
    });
    await p.waitForSelector(".bossbar.hit");
    assert.match(await p.locator("#boss-name").innerText(), /−[0-9]+ HP/);
    await snap("boss-hit");
    await p.goto(base);
    await p.click("#go-survivors");
    await p.click('[data-stage=""]');
    assert.equal(await p.locator(".recipe-book").count(), 0);
  }
  async function checkPickupAndRecovery() {
    p.setDefaultTimeout(60000);
    await p.setViewportSize({width:360,height:640});
    await p.goto(base+"?feel=1&glaze=1");
    await p.click("#go-survivors");
    await p.click('[data-stage=""]');
    await p.click("#play");
    await p.evaluate(() => {
      const g = __ts.game;
      g.trays.push({ id: 989, kind: "glaze", x: g.player.x + 2, y: g.player.y, t: 1, life: 50 });
    });
    await p.waitForFunction(() => __ts.renderer.trayPool.some(s => s.group.visible && s.snacks.glaze.visible));
    await snap("golden-tray");
    await p.evaluate(() => {
      const g = __ts.game;
      Object.assign(g.trays.find(t => t.kind === "glaze"), { x: g.player.x, y: g.player.y });
    });
    await p.waitForSelector("#glaze-time");
    await snap("glaze-active");
    await p.waitForSelector("#glaze-time", { state: "hidden" });
    await p.goto(base+"?qa=1&resume=1");
    await p.click("#go-survivors");
    await p.click('[data-stage=""]');
    await p.click("#play");
    const balance = await p.evaluate(() => {
      const g = __ts.game;
      g.clock = 39.999; g.coins = 37;
      return __ts.save.coins;
    });
    await p.waitForFunction(() => !!__ts.save.casual);
    await p.reload();
    await p.click("#go-survivors");
    await p.locator("#recover").scrollIntoViewIfNeeded();
    await snap("resume-course");
    await p.click("#recover");
    assert(await p.evaluate(() => !__ts.save.casual && __ts.game.coins === 37 && __ts.game.clock >= 40));
    await p.evaluate(() => { __ts.game.status = "playing"; __ts.game.clock = 79.999; });
    await p.waitForFunction(() => !!__ts.save.casual);
    await p.evaluate(() => __ts.endRun());
    await p.reload();
    await p.click("#go-survivors");
    assert.equal(await p.locator("#recover").count(), 0);
    assert.equal(await p.evaluate(() => __ts.save.coins), balance + 37);
    assert.deepEqual(await p.evaluate(() => __ts.save.records), {});
  }
  async function checkTargets() {
    await p.setViewportSize({ width: 360, height: 640 });
    await p.click("#go-survivors");
    await p.click('[data-stage=""]');
    const target = p.locator(".course-target");
    assert.match(await target.innerText(), /Reach 1:00/);
    await p.evaluate(() => { __ts.save.records["bistro:drag:standard"] = { bestTime: 300, bestScore: 0, clears: 0, bestOvertime: 0 }; });
    await p.click("[data-difficulty=cozy]");
    assert.match(await target.innerText(), /Reach 1:00/);
    await p.click("[data-difficulty=standard]");
    assert.match(await target.innerText(), /Beat Runaway Donut/);
    await target.scrollIntoViewIfNeeded();
    await snap("target");
    await p.click("#play");
    await p.evaluate(() => {
      Object.assign(__ts.game, { clock: 300, bossesBeaten: 1 });
      __ts.endRun();
    });
    assert.match(await target.innerText(), /Target reached.*Reach 6:00/);
    await snap("target-result");
    await p.reload();
    await p.click("#go-survivors");
    assert.match(await target.innerText(), /Reach 6:00/);
    await p.evaluate(() => { __ts.save.records["bistro:drag:standard"].bestTime = 600; });
    await p.click('[data-stage=""]');
    assert.match(await target.innerText(), /Beat Giant Meatball/);
    await p.evaluate(() => { Object.assign(__ts.save.records["bistro:drag:standard"], { clears: 1, bestOvertime: 1200 }); });
    await p.click('[data-stage=""]');
    assert.match(await target.innerText(), /2,?000 in Overtime/);
    await p.click("[data-stage=bistro-1]");
    assert.equal(await target.count(), 0);
  }
  async function checkCampaign() {
    await p.setViewportSize({width:360,height:640});
    p.setDefaultTimeout(45000);
    await snap("home");
    assert(await p.evaluate(() => document.querySelector("#preferences").getBoundingClientRect().bottom <= innerHeight));
    await p.click("#preferences"); await p.click("#resumeSeconds-3"); await p.click("#stickSize-70");
    await p.click("[data-sight=colourSafe]"); await snap("settings");
    await p.click("#back"); await p.click("#go-survivors");
    await snap("stages");
    await p.click("[data-stage=bistro-6]");
    assert.equal(await p.evaluate(() => __ts.save.stage), "bistro-1");
    await p.click("button[data-table=picnic]");
    assert.equal(await p.locator("#sheet-title").innerText(), "Picnic Blanket");
    await p.click("#lp-back");
    await p.evaluate(() => {
      for (let i=1;i<=5;i++) __ts.save.stages["bistro-"+i]={finish:true, clean:true, skill:true};
    });
    await p.click("[data-stage=bistro-6]"); await p.click("#toque"); await p.click("#play");
    await p.evaluate(() => { const g=__ts.game; while (g.time < 2.2 && g.status === "playing") g.step(null); });
    await snap("spin");
    assert(await p.evaluate(() => __ts.renderer.toque.visible));
    await p.evaluate(() => { __ts.game.cleared = true; __ts.endRun(); });
    await p.click("#next-stage");
    assert.equal(await p.evaluate(() => __ts.game.stage.id),"bistro-7");
    await p.goto(base+"?dev=1");
    await p.setViewportSize({width:390,height:844});
    await p.click("#go-survivors");
    assert.equal(await p.evaluate(() => __ts.save.resumeSeconds),3);
    for (const table of ["picnic","freezer"]) {
      await p.click("button[data-table="+table+"]");
      assert.equal(await p.locator("[data-stage]").count(), 11);
      await p.click("[data-stage="+table+"-10]");
      assert.equal(await p.evaluate(() => __ts.save.stage),table+"-1");
      await p.click("#play");
      await p.evaluate(() => { const g=__ts.game; while (g.time < 3.6 && g.status === "playing") g.step(null); });
      await snap(table);
      await p.evaluate(() => { __ts.game.cleared = true; __ts.endRun(); });
      await p.click("#next-stage");
      assert.equal(await p.evaluate(() => __ts.game.stage.id),table+"-2");
      await p.evaluate(() => { __ts.game.cleared = true; __ts.game.skillDone = true; __ts.endRun(); });
      await p.click("#tomenu");
      const tint = table === "picnic" ? "Berry" : "Mint";
      assert.match(await p.locator("#trail").innerText(),new RegExp(tint));
      await p.click("button[data-table=bistro]");
      await p.click("button[data-table="+table+"]");
      assert.equal(await p.evaluate(() => __ts.save.stage),table+"-3");
      await snap(table+"-grid");
      await p.evaluate(table => {
        for (let i=3;i<=9;i++) __ts.save.stages[table+"-"+i]={finish:true};
      }, table);
      await p.click("[data-stage="+table+"-10]");
      await p.click("#play");
      assert.equal(await p.evaluate(() => __ts.renderer.heroTrailMesh.material.color.getHexString()),table==="picnic"?"ffb3dc":"85ffdb");
      await p.evaluate(() => { __ts.game.cleared = true; __ts.endRun(); });
      assert.equal(await p.locator("#next-stage").count(),0);
      assert.equal(await p.locator("#full-course").count(),1);
      await p.click("#tomenu");
    }
    await p.click('[data-stage=""]'); await p.click("#play");
    await p.evaluate(() => { const g=__ts.game; g.offer=["chili","grip","soda"]; g.status="cards"; });
    await p.waitForSelector("[data-card=chili]");
    await snap("cards");
    await p.click("[data-card=chili]");
    assert(await p.evaluate(() => __ts.game.countdown>1));
  }
  if (process.env.PICKUP_CHECK) await checkPickupAndRecovery();
  else if (process.env.TARGET_CHECK) await checkTargets();
  else if (process.env.RECIPE_CHECK) await checkRecipes();
  else await checkCampaign();
  assert.deepEqual(errors,[]);
  console.log("Arena UI passed");
} finally { console.log(errors); server.closeAllConnections(); server.close(); await browser.close(); }
