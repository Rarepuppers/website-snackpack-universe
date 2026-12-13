// Phone-sized integration check for the two mastery fallbacks and bonus route.
// Run from the website checkout with Playwright installed. Pass an output folder.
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
try {
  const errors = [];
  const page = await browser.newPage({viewport:{width:844,height:390}});
  page.setDefaultTimeout(60000);
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
  await page.route(/cloudflareinsights/,r=>r.fulfill({contentType:"text/javascript",body:""}));
  await page.goto(base+"?campaign");
  await page.waitForSelector("#continue");
  assert.equal(await page.locator("#tray").count(),0);
  for (const zen of [false,true]) {
    await page.evaluate(zen=>{
      const ids = window.TabletopHole.LEVELS.map(l=>l.id);
      const map = v => Object.fromEntries(ids.map(id=>[id,v]));
      localStorage.setItem("th_proto_v1",JSON.stringify({v:1,stars:map(3),zen:zen?map(true):{},plays:0}));
    },zen);
    await page.reload();
    await page.click("#continue");
    await page.waitForSelector("#go");
    assert.equal(await page.evaluate(()=>window.__th.game.level.mode),zen?"blitz":"zen");
    await page.click("#back");
  }
  await page.locator("#tray").scrollIntoViewIfNeeded();
  await page.screenshot({path:path.join(out,"mastery.png")});
  await page.click("#tray");
  await page.click("#go");
  await page.waitForFunction(()=>window.__th.game.time>.25);
  await page.screenshot({path:path.join(out,"tray.png")});
  await page.click("#pause");
  await page.click("#restart");
  await page.click("#go");
  await page.evaluate(()=>{
    const g=window.__th.game;
    for(let i=0;i<3600 && g.status==="playing";i++){
      g.sync();
      const h=g.hole;
      const cost=p=>p.type==="muffin"?-10:g.level.order[p.type]?-5:Math.hypot(p.x-h.x,p.y-h.y)-(p.onTray?2:0)-p.t.mass;
      const p=g.props.filter(p=>p.alive&&g.fits(p)).sort((a,b)=>cost(a)-cost(b))[0];
      g.step({x:(p.x-h.x)*8,y:(p.y-h.y)*8});
    }
  });
  await page.waitForSelector("#again",{timeout:20000});
  await page.screenshot({path:path.join(out,"tray-win.png")});
  await page.click("#menu");
  await page.waitForSelector("#tray");
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("th_proto_v1")));
  assert.equal(saved.tray.routes,1);
  assert.equal(Object.keys(saved.stars).length,12);
  await page.evaluate(()=>{
    const t=window.TabletopHole;
    const levels=[...t.LEVELS,...Object.values(t.PAID_LEVELS).flat()];
    const stars=Object.fromEntries(levels.map(l=>[l.id,1]));
    localStorage.setItem("th_proto_v1",JSON.stringify({v:1,stars,plays:1,settings:{gfx:"low"}}));
  });
  await page.reload();
  await page.click("#stickers");
  assert.equal(await page.locator(".recipe-card.collected").count(),3);
  await page.screenshot({path:path.join(out,"recipes.png")});
  await page.click('[data-recipe="ridge-popcorn-order"]');
  assert.equal(await page.evaluate(()=>window.__th.game.level.id),"ridge-popcorn-order");
  await page.click("#back");
  const routes=await page.evaluate(()=>window.TabletopHole.REMIXES.slice(1).map(r=>[r.id,r.world||"bakery"]));
  for (const [id,world] of routes) {
    await page.click(`[data-world="${world}"]`);
    await page.click(`[data-route="${id}"]`);
    await page.click("#go");
    await page.waitForFunction(()=>window.__th.game.time>.25);
    if (id==="cake-cart-v1") {
      await page.waitForFunction(()=>window.__th.view.cartWheels.some(w=>w.rotation.x>1));
      assert.equal(await page.evaluate(()=>window.__th.view.cartWheels.length),4);
    }
    if (id==="ferry-v1") {
      await page.waitForFunction(()=>window.__th.view.rafts.some(r=>r.wake.visible));
      assert.equal(await page.evaluate(()=>window.__th.view.rafts.length),3);
    }
    await page.screenshot({path:path.join(out,id+".png")});
    const time=await page.evaluate(()=>{
      const {game,TH}=window.__th,rand=TH.rng(3),mem={};
      while(game.status==="playing") game.step(TH.botInput(game,"expert",rand,mem));
      return game.targetAt;
    });
    assert.ok(time>0,id);
    await page.getByText("First clear",{exact:true}).waitFor();
    await page.click("#menu");
    await page.waitForSelector(`[data-route="${id}"]`);
    assert.match(await page.locator(`[data-route="${id}"]`).textContent(),/Best/);
    console.log(id, time);
  }
  const final=await page.evaluate(()=>JSON.parse(localStorage.getItem("th_proto_v1")));
  assert.equal(Object.keys(final.remixes).length,5);
  assert.equal(Object.keys(final.stars).length,36);
  // Simulate replacing an active syrup, then collecting the same pickup again.
  await page.click('[data-route="closing-v1"]');
  await page.click("#go");
  for (const first of [true,false]) {
    await page.evaluate(first=>{
      const g=window.__th.game;
      if (first) g.power={type:"syrup",left:4};
      const chilli=g.props.find(p=>p.alive && p.type==="chilli");
      Object.assign(g.hole,chilli.body.getPosition());
    },first);
    await page.waitForFunction(text=>document.querySelector("#toast").textContent.includes(text),
      first?"Shrink Syrup → Chilli":"Chilli refreshed",{timeout:5000});
    await page.waitForFunction(()=>{
      const toast=document.querySelector("#toast");
      const panel=document.querySelector("#goal-text").parentElement;
      return Number(getComputedStyle(toast).opacity)===1 &&
        toast.getBoundingClientRect().top >= panel.getBoundingClientRect().bottom+7;
    },null,{timeout:3000});
    if (first) await page.screenshot({path:path.join(out,"swap.png")});
  }
  assert.deepEqual(errors,[]);
  console.log("Mastery, Blitz, tray restart, completion and return passed.");
} finally {
  await browser.close();
  server.close();
}
