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
const base = `http://127.0.0.1:${server.address().port}/play/labs/lilyhook-bay/index.html?fresh&q=high`;

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
try{
for(const [dir,width,height,ratio] of [["play-phone",360,720,3],["iphone",440,956,3],["ipad",688,916,3],["play-seven",600,960,2],["play-ten",800,1280,2]]){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:ratio});
 page.on("pageerror",e=>errors.push(String(e)));
 await page.route("**/render3d.js",async r=>r.fulfill({contentType:"text/javascript",body:fs.readFileSync(path.join(here,"../render3d.js"),"utf8").replace('portrait?512:256','portrait?512:2048').replaceAll('portrait?512:256,portrait?512:176','portrait?512:2048,portrait?512:1408')}));
 await page.route("**/app.js",r=>r.fulfill({contentType:"text/javascript",body:fs.readFileSync(path.join(here,"../app.js"),"utf8").replace("if (debug.timeScale) dt *= debug.timeScale;","if(debug.timeScale===-1) dt=0;")}));
 await page.route(/cloudflareinsights/,r=>r.fulfill({body:"",contentType:"text/javascript"}));
 await page.goto(base);await page.waitForFunction(()=>window.__bb?.R);
 const shot=async name=>{
   await page.waitForTimeout(2000);
   await page.screenshot({path:path.join(out,dir,name+".png")});
 };
 if(dir==="play-phone")for(const sp of ["koi","goldie","perch","marigold"]){
   const data=await page.evaluate(id=>window.__bb.R.thumb(id,false,-.38),sp);
   fs.writeFileSync(path.join(out,sp+".png"),Buffer.from(data.split(",")[1],"base64"));
 }
 await page.evaluate(()=>{
   const b=window.__bb,lib=window.LilyhookBay,s=b.save;
   b.setFull(true);Object.assign(s.up,{line:8,hook:3,lantern:3});
   s.settings.tips=false;
   s.tanks.bowl.fish=["koi","perch","minnow","goldie"].map((sp,i)=>({sp,size:i%3,pers:i,rare:false}));
   lib.DECOS.filter(d=>d.set==="pond").slice(0,3).forEach((d,i)=>{s.decos[d.id]=1;s.tanks.bowl.deco[i]=d.id});
   lib.WATERS.forEach(w=>w.species.slice(0,7).forEach(sp=>{s.guide[sp]={n:2,best:2,rare:false}}));
 });
 for(const [id,d,file] of [["lily",8,"01"],["kelp",27,"03"],["lantern",28,"04"],["deep",54,"05"]]){
   await page.evaluate(([id,d])=>{const b=window.__bb;b.toDock();b.setWater(id,"clear");b.debug.seed=20261217;b.debug.timeScale=1;b.cast(.92)},[id,d]);
   await page.waitForFunction(()=>window.__bb.mode==="fishing");
   await page.evaluate(d=>{const b=window.__bb;b.debug.timeScale=-1;b.g.hook.d=d;b.g.hook.pd=d;},d);
   await shot(file);
   if(id==="lily"){
     await page.evaluate(()=>{const b=window.__bb;b.toDock();b.openTank("bowl")});
     await page.waitForTimeout(4200);await shot("02");
   }
 }
 await page.close();console.log(dir,"done");
}
if(errors.length)throw Error(errors.join(","));
}finally{await browser.close();server.close()}
