// node dev/rain-gallery.mjs <preview.html> <output directory>
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import {mkdirSync} from "node:fs";
import assert from "node:assert/strict";
const browser=await chromium.launch({args:["--use-angle=metal","--enable-gpu"]});
const out=process.argv[3];
mkdirSync(out,{recursive:true});
try{
  const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:375,height:812},deviceScaleFactor:2});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(pathToFileURL(process.argv[2]).href+"?q=high");
  await page.waitForFunction(()=>window.__ljw);
  const click=(...keys)=>page.evaluate(keys=>keys.forEach(id=>document.querySelector(id).click()),keys);
  const shot=async name=>{
    await page.waitForFunction(()=>getComputedStyle(document.querySelector("#toast")).opacity==="0");
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:out+"/"+name+".png"});
  };
  await page.evaluate(()=>{
    const L=window.__ljw;
    L.saveState.reduced=true;L.saveState.firstJar="done";L.saveState.stamps.push("welcome");
    L.saveState.jars[0].sky="manual";
    for(const m of ["soil","moss"])for(let i=0;i<10;i++)L.push({k:"pour",m,x:-.23,z:0});
    L.push({k:"add",id:1,t:"fern",x:-.23,z:0});
    L.push({k:"add",id:2,t:"lantern",x:.2,z:.12});
    L.push({k:"mood",v:2});
    L.rebuild();L.updateOrder();L.wildlife.wait=0;
  });
  await page.waitForFunction(()=>window.__ljw.wildlife.models.snail.visible);
  await shot("rain");
  await click("#visitor");
  await page.evaluate(()=>document.querySelector('[data-guest="0"]')?.click());
  await shot("snail");
  await click("#photo-done","#menu","#life","#layouts","#woods","#create");
  await page.evaluate(()=>{
    const L=window.__ljw;L.clock(12);
    L.push({k:"mood",v:1});L.rebuild();L.updateOrder();
  });
  for(const width of [320,430]){
    await page.setViewportSize({width,height:width===320?658:900});
    await page.evaluate(()=>{window.__ljw.stage.orbit.az=.35});
    await shot("clearing-"+width);
    await page.evaluate(()=>{window.__ljw.stage.orbit.az+=Math.PI});
    await shot("opposite-"+width);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
