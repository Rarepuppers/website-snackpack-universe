// Render phone-sized G3 stills, or 720 game frames with --movie.
// node dev/review.mjs <out-dir> [--movie] [--landscape]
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

const shot = async (name) => { await page.screenshot({ path: path.join(out, name + ".png") }); console.log("shot", name); };
const ev = (f, a) => page.evaluate(f, a);
const movie=process.argv.includes("--movie");
try{
  await page.addInitScript(()=>{
    const queue=[];
    window.requestAnimationFrame=fn=>queue.push(fn);
    window.step=(dt=1/24)=>{
      window.time=(window.time||performance.now())+dt*1000;
      queue.splice(0).forEach(fn=>fn(time));
    };
  });
  await page.goto(base);
  await ev(()=>{
    const b=window.__bb, bb=window.LilyhookBay;
    b.setFull(true);
    b.debug.auto=true;
    Object.assign(b.save.up,{line:6,hook:4,lantern:4});
    bb.SPECIES.forEach(s=>b.save.guide[s.id]={n:3,best:1,rare:s.id==="perch"});
    bb.DECOS.forEach(d=>b.save.decos[d.id]=1);
    bb.TANKS.forEach((t,i)=>{
      const group=bb.WATER_BY_ID[t.water].species;
      const tank=b.save.tanks[t.id];
      tank.fish=Array.from({length:[4,7,6,9][i]},(_,j)=>({sp:group[(j+2)%10],pers:j%6,size:j%3,rare:j===1}));
      const set=["pond","galleon","lantern","abyss"][i];
      bb.DECOS.filter(d=>d.set===set).slice(0,t.spots).forEach((d,i)=>tank.deco[i]=d.id);
    });
    step();
  });
  let frame=0;
  for(const [i,id] of ["lily","kelp","lantern","deep","bowl","galleon","zen","abyss"].entries()){
    await ev(([i,id])=>{
      const b=window.__bb;
      b.toDock();
      if(i<4){
        b.setWater(id,["clear","rain","night","clear"][i]);
        b.debug.seed=20261217;
      }else b.openTank(id);
    },[i,id]);
    if(i<4)await page.waitForFunction(w=>!!window.LilyhookArt["pier_"+w],id,{polling:50,timeout:6000});
    await ev(()=>{step();step();});
    if(!movie){
      await ev(()=>{for(let j=0;j<10;j++)step(.09);});
      await page.waitForTimeout(i===4?2950:1400);
      await shot(id);
    }
    for(let j=0;j<(movie?(i<4?108:72):i<4?36:5);j++){
      const data=await ev(([i,j,movie])=>{
        const b=window.__bb;
        if(i<4 && j===(movie?28:0))b.cast(.92);
        if(i>=4 && j===3)b.R.feed();
        if(i>=4 && j===1)for(let y=.9;y>-.6;y-=.015)if(b.ripple(0,y))break;
        step(movie?1/24:.097);
        if(movie)return document.querySelector("#view").toDataURL("image/jpeg",.95).split(",")[1];
      },[i,j,movie]);
      if(movie)fs.writeFileSync(path.join(out,frame++ +".jpg"),Buffer.from(data,"base64"));
      if(errors.length)throw Error(errors[0]);
    }
    if(!movie && i<4)await shot(id+"-cast");
    if(!movie && i===7)await ev(()=>{
      const r=window.__bb.R;
      r.setTank("abyss",window.LilyhookBay.SPECIES.slice(23,38).map((s,i)=>({sp:s.id,size:i%3,pers:i%6})),window.LilyhookBay.DECOS.slice(-7).map(d=>d.id));
      step();
    });
    console.log(id,await ev(()=>window.__bb.R.stats()));
  }
  if(!movie){
    await ev(()=>{const b=window.__bb;b.toDock();b.openOrders();step();});
    await shot("orders");
    await ev(()=>{const b=window.__bb;b.closeSheet();b.openGuide("kelp");step();});
    await shot("book");
    await ev(()=>{document.querySelector("[data-fish=wrasse]").click();step();});
    await shot("inspect");
    await page.setViewportSize({width:1080,height:900});
    await page.goto(base.split("index.html")[0]+"dev/gallery.html");
    await page.waitForFunction(()=>document.images.length===80 && [...document.images].every(i=>i.naturalWidth),null,{polling:100,timeout:20000});
    await page.screenshot({fullPage:true,path:path.join(out,"gallery.png")});
  }
}finally{
  await browser.close();server.close();
  if(errors.length)throw Error(errors.slice(0,3).join("\n"));
}
