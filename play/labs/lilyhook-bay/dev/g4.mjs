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
const base = `http://127.0.0.1:${server.address().port}/play/labs/lilyhook-bay/index.html?fresh&fps`;

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const page = await browser.newPage({ viewport: landscape ? { width: 860, height: 412 } : { width: 412, height: 860 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(120000);
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("GL Driver")) errors.push(m.text()); });
await page.route(/cloudflareinsights/, (r) => r.fulfill({ contentType: "text/javascript", body: "" }));

import assert from "node:assert/strict";
try {
  await page.addInitScript(()=>{
    const queue=[];
    window.requestAnimationFrame=f=>queue.push(f);
    window.draw=()=>queue.splice(0).forEach(f=>f(window.clock=(window.clock||performance.now())+50));
    window.clips=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){clips.push([this.loop,this.buffer.duration]);return start.apply(this,args);};
  });
  await page.goto(base+"&q=low");
  await page.evaluate(()=>{draw();window.__bb.openSettings();});
  assert.equal(await page.evaluate(()=>window.__bb.R.renderer.getPixelRatio()),1);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await page.evaluate(()=>{window.__bb.closeSheet();draw();});
  assert.equal(await page.evaluate(()=>window.__bb.mode),"dock");
  await page.mouse.click(204,369);
  const results=await page.evaluate(async()=>{
    const b=window.__bb;
    b.save.settings.sound=true;
    b.setFull(true);
    await b.wantTilt(true);
    for(let i=0;i<5;i++)b.motion(.08);
    b.toDock();
    b.debug.seed=7;
    b.cast(.5);
    for(let i=0;i<19;i++)draw();
    for(let i=0;i<5;i++){b.motion(.38);draw();}
    const right=b.g.hook.x;
    b.toDock();b.setWater("kelp","clear");b.cast(.5);
    const centre=b.tilt.zero;
    for(let i=0;i<19;i++)draw();
    for(let i=0;i<6;i++){b.motion(-.32);draw();}
    // A cast starts right of centre and carries the previous tilt sample.
    // Check direction at 300 ms, then require crossing at 400 ms.
    const reversing=b.g.hook.vx<0;
    for(let i=0;i<2;i++){b.motion(-.32);draw();}
    const left=b.g.hook.x;
    b.tilt.at=performance.now()-1000;
    const beforeSpeed=Math.abs(b.g.hook.vx);draw();const slowed=Math.abs(b.g.hook.vx)<beforeSpeed;for(let i=0;i<6;i++)draw();
    const brake=Math.abs(b.g.hook.vx);
    b.toDock();b.save.settings.tilt=true;b.openSettings();
    document.querySelector("#recenter").click();
    for(let i=0;i<5;i++)b.motion(-.12);
    const after=b.tilt.zero;
    b.closeSheet();await b.wantTilt(false);
    window.DeviceOrientationEvent={requestPermission:async()=>"denied"};
    const denied=await b.wantTilt(true);
    return {right,left,reversing,centre,slowed,brake,after,denied,on:b.tilt.on};
  });
  console.log("Motion",results);
  assert(results.reversing && results.right>1 && results.left<0 && results.centre===.08 && results.slowed && results.brake<.1 && results.after===-.12 && !results.denied && !results.on);
  await page.evaluate(()=>{const b=window.__bb;b.toDock();b.openSettings();document.querySelector('[data-t=sound]').click();if(!b.save.settings.sound)document.querySelector('[data-t=sound]').click();b.closeSheet();b.openTank("bowl");draw();document.querySelector("#tank-relax").click();draw();});
  await page.waitForFunction(()=>clips.some(([loop])=>loop),null,{polling:100,timeout:8000});
  await page.screenshot({path:path.join(out,"low-relax.png")});
  const audio=await page.evaluate(async()=>{
    const ctx=new AudioContext();
    let count=0;
    for(const sample of Object.values(LilyAudio.ogg)){
      const buffer=await ctx.decodeAudioData(Uint8Array.from(atob(sample),s=>s.charCodeAt(0)).buffer);
      if(buffer.duration>0 && buffer.getChannelData(0).some(x=>Math.abs(x)>.001))count++;
    }
    await ctx.close();return count;
  });
  assert.equal(audio,28);
  // Emulate a non-loopback host without sending a request to the public site.
  await page.route("https://preview.invalid/**",async route=>{
    const url=new URL(route.request().url());
    const response=await route.fetch({url:new URL(url.pathname,new URL(base)).href});
    await route.fulfill({response});
  });
  await page.addInitScript(()=>{
    localStorage.setItem("bobberbay_save_v1",JSON.stringify({v:3,pearls:760,water:"deep",tank:"abyss"}));
  });
  await page.goto(base.replace(/^http:\/\/[^/]+/,"https://preview.invalid")+"&full&auto");
  const access=await page.evaluate(()=>({water:document.querySelector("#water-name").textContent,
    pearls:document.querySelector("#pearl-count").textContent,debug:!!window.__bb,bridge:!!window.LilyhookHost}));
  assert.deepEqual(access,{water:"Lily Pond",pearls:"760",debug:false,bridge:false});
  assert.deepEqual(errors,[]);
  console.log("G4 checks passed");
} finally {await browser.close();server.close();}
