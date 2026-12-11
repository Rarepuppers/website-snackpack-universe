// Screens of the Christmas table in both orientations: node dev/christmas-shots.mjs <out-dir>
// Fails on page errors. PLAYWRIGHT_HOME = a checkout with Playwright.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), site = path.resolve(here,"../../../..");
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_HOME || site,"x.js"))("playwright");
const out = path.resolve(process.argv[2] || "shots");
fs.mkdirSync(out,{recursive:true});
const TYPES = {".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".glb":"model/gltf-binary",".webp":"image/webp",".woff2":"font/woff2"};
const server = http.createServer((req,res) => {
  const file = path.join(site,decodeURIComponent(req.url.split("?")[0]));
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200,{"content-type":TYPES[path.extname(file)] || "application/octet-stream"});
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0,"127.0.0.1",r));
const base = `http://127.0.0.1:${server.address().port}/play/labs/tabletop-hole/index.html`;
const browser = await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]});
const errors = [];
for (const [name,width,height] of [["wide",844,390],["tall",390,844]]) {
  const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:2});
  page.on("pageerror",e => errors.push(String(e)));
  page.on("console",m => { if (m.type() === "error" && !/GL Driver|404/.test(m.text())) errors.push(m.text()); });
  page.on("response",r => { if (r.status() === 404 && !/favicon/.test(r.url())) errors.push("404 " + r.url()); });
  await page.route(/cloudflareinsights/,r => r.fulfill({contentType:"text/javascript",body:""}));
  await page.goto(base + "?christmas=1&gfx=mid");
  await page.waitForFunction(() => window.__th?.game);
  await page.evaluate(() => window.__th.view.modelsReady);
  const shot = async id => { await page.waitForTimeout(1500); await page.screenshot({path:path.join(out,`${name}-${id}.png`)}); };
  const ahead = until => page.evaluate(src => {
    const TH = window.TabletopHole, g = window.__th.game, rand = TH.rng(3), mem = {}, stop = new Function("g","return " + src);
    for (let i=0; i<12000 && g.status === "playing" && !stop(g); i++) g.step(TH.botInput(g,"expert",rand,mem));
  },until);
  await shot("1-home");
  await page.click("#christmas");
  await shot("2-intro");
  await page.click("#go");
  await shot("3-tray");
  await ahead("g.stage === 1");
  await page.waitForTimeout(500);
  await page.screenshot({path:path.join(out,`${name}-4-reveal.png`)});
  await page.waitForTimeout(3000);
  await shot("5-room");
  await ahead("g.hole.tier >= 8");
  await shot("6-bigger");
  await ahead("g.hole.r >= 1.33");
  await shot("7-tree-fits");
  await ahead("g.status !== 'playing'");
  await shot("8-result");
  await page.click("#reward-skins");
  await page.click('[data-skin="santa"]');
  await page.locator('[data-skin="elf"]').scrollIntoViewIfNeeded();
  await shot("9-skins");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("th_proto_v1")));
  assert.ok(saved.christmas.cleared && saved.christmas.fast,"result saved");
  assert.deepEqual(saved.stars,{},"no campaign stars");
  await page.reload();
  await page.waitForFunction(() => window.__th?.game);
  await page.evaluate(() => window.__th.view.modelsReady);
  assert.equal(await page.evaluate(() => window.__th.view.skin),"santa","rim survives a reload");
  await page.click("#christmas-zen");
  await page.click("#go");
  await shot("10-zen");
  await page.close();
}
await browser.close();
server.close();
console.log(errors.length ? [...new Set(errors)].join("\n") : "no page errors");
process.exit(errors.length ? 1 : 0);
