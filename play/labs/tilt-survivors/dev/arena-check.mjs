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
  assert.deepEqual(errors,[]);
  console.log("Arena UI passed");
} finally { console.log(errors); server.closeAllConnections(); server.close(); await browser.close(); }
