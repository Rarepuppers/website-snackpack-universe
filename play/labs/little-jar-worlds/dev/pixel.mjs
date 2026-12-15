// Run only on an attached QA phone. Use an ephemeral localhost origin,
// restrict the server to game files, and close only this run's Chrome tab.
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import {chromium} from "playwright";
import {chapters} from "./chapters.mjs";

const root=fileURLToPath(new URL("../",import.meta.url));
const out=path.resolve(process.argv[2]);
fs.mkdirSync(out,{recursive:true});
const adb=(...args)=>execFileSync("adb",args,{encoding:"utf8",timeout:15000}).trim();
const server=http.createServer((req,res)=>{
  const file=new URL(req.url,"http://localhost").pathname.slice(1);
  if(file==="favicon.ico"){res.writeHead(204);res.end();return;}
  if (!/^([\w-]+\.js|fern-menu\.jpg|index\.html|style\.css|vendor\/(three\.module\.min|utils\/BufferGeometryUtils)\.js)$/.test(file) || !fs.existsSync(path.join(root,file))) {
    console.warn("Missing test resource",file);res.writeHead(404); res.end(); return;
  }
  res.setHeader("Content-Type",file.endsWith("jpg")?"image/jpeg":file.endsWith("html")?"text/html":file.endsWith("css")?"text/css":"text/javascript");
  const src=fs.readFileSync(path.join(root,file));
  res.end(file.endsWith(".html")?src.toString().replace(/<link[^>]+href="\/(?:assets|apps)[^>]+>/g,"").replace(/<script defer[^]*?<\/script>/,""):src);
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const port=server.address().port, origin="http://127.0.0.1:"+port;
let page, browser, debug, reverse;
try {
  adb("reverse","--no-rebind","tcp:"+port,"tcp:"+port);
  reverse=true;
  adb("shell","am","start","-a","android.intent.action.VIEW","-d",origin+"/index.html?q="+(process.env.JAR_PROFILE||process.env.JAR_RAIN?process.argv[3]||"low":"low"),"com.android.chrome");
  await new Promise(r=>setTimeout(r,1800));
  const pid=adb("shell","pidof","com.android.chrome").split(" ")[0];
  const suffix=adb("shell","cat","/proc/net/unix").includes("@chrome_devtools_remote_"+pid) ? "_"+pid : "";
  debug=adb("forward","tcp:0","localabstract:chrome_devtools_remote"+suffix);
  browser=await chromium.connectOverCDP("http://127.0.0.1:"+debug,{timeout:10000});
  page=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().startsWith(origin+"/"));
  if(!page)throw Error("Local game tab unavailable");
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,300));});
  page.setDefaultTimeout(process.env.JAR_PROFILE?60000:16000);
  await page.waitForFunction(()=>window.__ljw&&!document.hidden);
  if(process.env.JAR_RAIN){
    const {rainTest}=await import("./rain-test.mjs");
    page.setDefaultTimeout(60000);
    await rainTest(page,path.join(out,"pixel"));
    if(errors.length)throw Error(errors.join("; ").slice(0,250));
  }else if(process.env.JAR_PROFILE){
    const {profile}=await import("./performance.mjs");
    await profile(page,out,Number(process.env.JAR_PROFILE));
    if(errors.length)throw Error(errors.join("; ").slice(0,250));
  }else{
  await chapters(page,out);
  const mode=process.argv[3]||"high";
  await page.goto(origin+"/index.html?q="+mode);
  await page.waitForFunction(()=>window.__ljw&&!document.hidden);
  await page.evaluate(()=>{
    const L=window.__ljw;
    document.getElementById("home").click();
    document.querySelector('[data-slot="0"]').click();
    for (const [x,z,n] of [[-.29,-.3,35],[.3,-.24,29],[0,0,25],[-.38,.24,20]]) {
      for(const m of ["soil","moss"]) {
        L.groupUp();
        for(let i=0;i<n;i++) L.push({k:"pour",x,z,m});
      }
    }
    let id=1;
    for (const [t,x,z] of [["tree",-.37,-.36],["pine",.44,-.33],["fern",-.4,.18],["lantern",.24,-.16],["log",.02,.26],["stone",-.26,.47],["stone",.24,.44],["flowers",-.59,-.16],["flowers",.4,.05],["toadstool",.52,.32],["glowshrooms",-.16,-.13],["rock",.65,.08]]) {
      L.groupUp();L.push({k:"add",t,x,z,id:id++});
    }
    L.updateOrder();
    L.stage.setMood(1,true);
    L.stage.orbit.dist=7.8;
  });
  await page.waitForTimeout(5500);
  await page.screenshot({path:path.join(out,"woodland.png")});
  const report=await page.evaluate(async()=>{
    const L=window.__ljw, frames=[];
    let last;
    await new Promise(resolve=>{
      const step=t=>{
        if(last)frames.push(t-last);
        last=t;
        if(frames.length>=180)resolve(); else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    const info=L.stage.renderer.info.render;
    frames.sort((a,b)=>a-b);
    return {width:innerWidth,height:innerHeight,post:L.stage.post,dpr:L.stage.dpr,
      fps:Math.round(1000*frames.length/frames.reduce((a,b)=>a+b)),p95:frames[170],calls:info.calls,triangles:info.triangles};
  });
  console.log(report,errors);
  fs.writeFileSync(path.join(out,"metrics.json"),JSON.stringify({report,errors},null,2));
  if(errors.length) throw Error("Device page errors");
  }
} finally {
  if(page && page.url().startsWith(origin+"/")) await page.close().catch(()=>{});
  await browser?.close().catch(()=>{});
  if(debug) adb("forward","--remove","tcp:"+debug);
  if(reverse) adb("reverse","--remove","tcp:"+port);
  server.close();
}
