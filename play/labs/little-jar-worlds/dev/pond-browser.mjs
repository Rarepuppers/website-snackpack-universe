import assert from "node:assert/strict";
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
 const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true,offline:true});
 const errors=[];page.on("pageerror",e=>{errors.push(e.message);console.error(e.stack.slice(0,240))});
 page.setDefaultTimeout(45000);
 const tap=async(...ids)=>{for(const id of ids)await page.locator("#"+id).tap()};
 const open=()=>tap("menu","life","pond-life");
 const shot=async name=>{if(process.env.LJW_SHOTS)await page.screenshot({path:process.env.LJW_SHOTS+"/"+name+".png"})};
 const close=()=>page.locator("#sheet [data-close]").first().tap();
 await page.goto(pathToFileURL(process.argv[2]).href+"?q=low");
 await page.waitForFunction(()=>window.__ljw);
 await page.evaluate(()=>{
   const L=window.__ljw;
   L.groupUp();L.push({k:"water",x:.3,z:0});L.push({k:"add",id:L.nextId(),t:"lily_pad",x:.3,z:0});
   L.push({k:"add",id:L.nextId(),t:"moonbowl",x:-.22,z:0});L.updateOrder();
 });
 await open();await shot("eggs");
 await tap("pl-sample","pl-sample4","pl-back");
 await tap("pl-type3");await close();
 const advance=h=>page.evaluate(h=>window.__ljw.clock(h),h);
 await advance(2);
 await page.waitForFunction(()=>window.__ljw.pondStage===1);
 await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
 assert.equal(await page.evaluate(()=>window.__ljw.visibleTadpole),true);
 await shot("tadpole");
 await open();await tap("pl-green");
 await advance(3.5);await open();await tap("pl-flakes");
 await advance(5.5);
 await page.waitForFunction(()=>window.__ljw.pondStage===3);
 await shot("moonspot");await open();await shot("grown");
 await tap("pl-first");
 await page.fill("#pl-name","<Puddle>");await page.selectOption("#pl-sex","1");
 await tap("pl-keep");await shot("album");
 assert.match(await page.locator("#sheet").innerText(),/<Puddle>.*\s+Moonspot · Female/);
 await tap("pl-new","pl-reset");await close();
 await page.reload();await page.waitForFunction(()=>window.__ljw);await open();
 await tap("pl-album");assert.match(await page.locator("#sheet").innerText(),/<Puddle>/);
 await tap("pl-back","pl-helpers","pl-job1");await shot("helpers");
 for(const [width,height] of [[320,568],[844,390],[768,1024]]){
   await page.setViewportSize({width,height});
   assert(await page.evaluate(()=>document.querySelector("#sheet").scrollWidth<=document.querySelector("#sheet").clientWidth));
 }
 assert.deepEqual(errors,[]);
 console.log("Pond Life mobile flow, snacks, naming, new clutch, reload and helper cards passed");
}finally{await browser.close()}
