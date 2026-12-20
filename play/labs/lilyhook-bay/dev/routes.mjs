//   node play/labs/lilyhook-bay/dev/routes.mjs <out-dir> [--landscape]
// Needs Playwright from a website checkout with node_modules (PLAYWRIGHT_HOME overrides).
import { createRequire } from "node:module";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, "../../../..");
let chromium;
for (const home of [process.env.PLAYWRIGHT_HOME, site, path.resolve(site, "../..")].filter(Boolean)) {
  try { ({ chromium } = createRequire(path.join(home, "x.js"))("playwright")); break; } catch { /* next */ }
}
if (!chromium) { console.error("Playwright not found. Set PLAYWRIGHT_HOME."); process.exit(2); }
const out = path.resolve(process.argv[2] || "shots");
fs.mkdirSync(out, { recursive: true });
const landscape = process.argv.includes("--landscape");

const TYPES = { ".html": "text/html", ".mjs":"text/javascript", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const file = path.join(site, decodeURIComponent(req.url.split("?")[0]));
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/play/labs/lilyhook-bay/index.html?fresh`;

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const page = await browser.newPage({ viewport: landscape ? { width: 860, height: 412 } : { width: 412, height: 860 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(120000);
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("GL Driver")) errors.push(m.text()); });
await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));

import assert from "node:assert/strict";
try{
  await page.addInitScript(()=>{
    const queue=[];
    window.requestAnimationFrame=fn=>queue.push(fn);
    window.draw=()=>queue.splice(0).forEach(fn=>fn(window.clock=(window.clock||performance.now())+66));
  });
  await page.goto(base);
  const click=selector=>page.evaluate(s=>document.querySelector(s).click(),selector);
  const snap=async name=>{
    assert(await page.evaluate(()=>{const s=document.querySelector(".sheet");return s.scrollWidth<=s.clientWidth+1;}),name);
    await page.screenshot({path:path.join(out,name+".png")});
  };
  await page.evaluate(()=>draw());
  await click("#btn-guide");await click("[data-pin=catfish]");await snap("pin");
  assert.match(await page.locator(".clue").innerText(),/Upgrade your line/);
  await click("[data-close]");await click("[data-close]");
  await click("#daily");await click("#unpin");await click("[data-close]");
  await click("#btn-spot");await click("[data-w=kelp]");
  await snap("locked");
  await click("#travel");await click("[data-close]");
  await click("#layout");await snap("list");
  await click("[data-close]");
  assert.equal(await page.evaluate(()=>__bb.save.water),"lily");
  await page.evaluate(()=>{__bb.setFull(true);__bb.save.pearls=5000;__bb.save.lures.shiny=1;});
  await click("#btn-spot");await click("[data-w=kelp]");await click("[data-x=rain]");
  await click("#stall");await click("[data-tab=bait]");await click("[data-l=shiny]");await snap("bait");
  await click("[data-close]");await snap("chart");
  await click("#travel");
  assert.deepEqual(await page.evaluate(()=>[__bb.save.water,__bb.save.weather,__bb.save.lure]),["kelp","rain","shiny"]);
  await click("#btn-gear");await click("[data-buy=line]");await click("[data-close]");
  assert.equal(await page.evaluate(()=>__bb.save.pearls),5000);
  await click("[data-buy=line]");await click("#confirm-buy");
  assert.equal(await page.evaluate(()=>__bb.save.up.line),1);
  await click("[data-close]");
  await click("#btn-settings");await click("#prefs");await snap("prefs");await click("[data-close]");
  await click("[data-t=big]");await page.setViewportSize({width:320,height:568});await snap("small");
  await click("[data-close]");await click("#btn-spot");await snap("small-chart");
  await click("[data-close]");await click("#btn-gear");await snap("small-gear");
  await click("[data-close]");await click("#btn-settings");await click("[data-t=big]");await click("[data-close]");
  await page.setViewportSize({width:390,height:844});
  for(const [w,d,kind] of [["lily",12,"newt"],["kelp",46,"squid"],["kelp",28,"maris"],["lantern",30,"shrimp"],["deep",38,"dangler"],["deep",52,"blobfish"]]){
    await page.evaluate(([w,d,k])=>{
      __bb.setWater(w,"clear");Object.assign(__bb.save.up,{line:8,lantern:5});
      __bb.benchmark(w,d,k);
      for(let i=0;i<13;i++)draw();
    },[w,d,kind]);
    await snap(kind);
    const stats=await page.evaluate(()=>__bb.R.stats());
    assert(stats.calls<=80 && stats.tris<=120000);
    console.log(kind,stats);
  }
  assert.deepEqual(errors,[]);
  console.log("Routes OK");
}finally{await browser.close();server.close();}
