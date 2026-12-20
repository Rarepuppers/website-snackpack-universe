//   node play/labs/lilyhook-bay/dev/shore-check.mjs <out-dir> [--landscape | --fixtures]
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
  page.on('pageerror',err=>console.log(err.message));
  await page.goto(base.replace("&fps",""));
  await page.waitForFunction(()=>window.__bb?.R);
  if(process.argv.includes("--cast")){
    // Seed 2334 drew an oversized fish on the Lily Pond waterline. Three
    // renders objects with undefined visibility, so inspect the scene too.
    for(const id of ["lily","kelp","lantern","deep"]){
      await page.evaluate(async id=>{
        const b=window.__bb, renderer=b.R.renderer, original=renderer.render;
        const frame=()=>new Promise(requestAnimationFrame);
        let scene;
        renderer.render=function(s,...rest){
          if(s.children.some(c=>c.children.some(m=>m.userData.f)))scene=s;
          return original.call(this,s,...rest);
        };
        try {
          b.debug.seed=2334;
          b.setFull(true); b.toDock(); b.setWater(id,"clear");
          // The web harness lazy-loads each pier. Native bundles inline it.
          const deadline=performance.now()+30000;
          while(!window.LilyhookArt?.["pier_"+id] && performance.now()<deadline)await frame();
          await frame();await frame();
          const residents=[];
          scene.traverseVisible(m=>{if(m.userData.f)residents.push(m.userData.f)});
          if(!residents.length)throw Error(id+" empty preview");
          b.debug.timeScale=.01;
          if(!b.cast(.92))throw Error(id+" cast failed");
          await frame();await frame();
          for(const f of residents){
            const live=b.g.fish.find(a=>a.id===f.id);
            if(!live || live.sp!==f.sp || live.len!==f.len || live.d!==f.d || live.rare!==f.rare)
              throw Error(id+" roster changed");
          }
          scene.traverseVisible(m=>{
            const f=m.userData.f;
            if(f && (f.arrival!=null && !f.entered || m.position.y>=0))
              throw Error(id+" unexpected surface fish "+f.id);
          });
        } finally {renderer.render=original;b.debug.timeScale=1;}
      },id);
      await page.waitForFunction(()=>window.__bb.mode==="fishing");
      console.log(id,"cast passed");
    }
    assert.deepEqual(errors,[]);
  } else {
  for(const id of ["lily","kelp","lantern","deep"]){
    if(!process.argv.includes("--fixtures"))for(const weather of id==="deep"?["clear"]:["clear","night","rain"]){
      await page.evaluate(([id,w])=>{const b=window.__bb;b.setFull(true);b.setWater(id,w);b.toDock();},[id,weather]);
      await page.waitForTimeout(500);
      const name=id+"-"+weather;
      console.log(name,await page.evaluate(()=>__bb.R.stats()));
      await page.screenshot({path:path.join(out,name+".jpg"),quality:95});
    }
  }
  if(!landscape){
  const snap=async(name)=>page.screenshot({path:path.join(out,name+".jpg"),quality:95});
  const click=async sel=>page.evaluate(sel=>document.querySelector(sel).click(),sel);
  await click("#pearls");
  await click("#to-tackle");
  await click("[data-tab=bait]");
  await click("#scatter");
  assert.equal(await page.evaluate(()=>__bb.save.settings.scatter),true);
  await snap("scatter");
  await click("[data-close]");
  await page.evaluate(()=>{
    __bb.setWater("kelp","clear");
    Object.assign(__bb.save.up,{hook:5,line:8,lantern:5});
    __bb.save.casts=4;
    __bb.save.cleanup.seed=1;
    __bb.debug.seed=901;
    const B=LilyhookBay;
    for(let i=4;i<4000;i++){
      const test=B.createCast({seed:i,water:"kelp",upgrades:__bb.save.up,cleanup:__bb.save.cleanup,casts:i});
      if(test.find?.id==="bottle"){__bb.save.casts=i;__bb.debug.seed=i;break;}
    }
    __bb.cast(.86);
    const g=__bb.g;
    if(!g.find)throw Error("Missing cleanup fixture");
    g.find.d=g.hook.d;
    g.find.x=g.hook.x;
    g.phase="reel";
  });
  await page.waitForFunction(()=>__bb.mode==="results");
  await click(".orderbox details summary");
  await snap("letter");
  await page.evaluate(()=>{
    const done=document.querySelector("#res-done");
    done.click();done.click();
    __bb.openGuide("kelp");
  });
  assert.equal(await page.evaluate(()=>__bb.save.cleanup.count),1);
  await click("details.orderbox summary");
  await snap("archive");
  await click("[data-close]");
  for(const id of ["lily","kelp","lantern","deep"]){
    await page.evaluate(id=>{
      const b=__bb;
      b.setWater(id,"clear");
      const g=b.benchmark(id,6);
      for(const f of g.fish)if(f.id>=10000)f.d=1+(f.id-10000)*.45;
    },id);
    await page.waitForTimeout(1800);
    console.log("stress",id,await page.evaluate(()=>__bb.R.stats()));
  }
  await page.evaluate(()=>{
    const b=__bb;b.toDock();b.setWater("lily","clear");
    const g=b.benchmark("lily",11);
    g.fish=[];g.hazards=[];g.bubbles=[];g.relic=null;
    b.R.setCast(g);window.fixture=g;
  });
  for(const id of ["bottle","boot","net","rings"]){
    await page.evaluate(id=>{
      fixture.find={id,x:-1.5,d:12,got:false};__bb.R.setCast(fixture);
    },id);
    await page.waitForTimeout(600);await snap(id);
  }
  await page.goto(new URL("dev/gallery.html",base).href);
  await page.waitForFunction(()=>document.querySelectorAll("section img").length===80);
  await page.setViewportSize({width:1024,height:800});
  await page.screenshot({path:path.join(out,"gallery.jpg"),fullPage:true,quality:94});
  }
  assert.deepEqual(errors,[]);
  }
}finally{await browser.close();server.close();}
