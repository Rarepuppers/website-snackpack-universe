// Capture real garden geometry in two states using the offline QA clock.
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({args:["--use-angle=metal","--enable-gpu"]});
try{
 const page=await browser.newPage({offline:true,viewport:{width:390,height:844},deviceScaleFactor:2});
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.goto(pathToFileURL(process.argv[2]).href+"?q=high");
 await page.waitForFunction(()=>window.__ljw);
 const click=(...ids)=>page.evaluate(ids=>ids.forEach(id=>document.querySelector(id).click()),ids);
 await click("#menu","#life","#layouts","#woods","#create");
 await page.evaluate(()=>{
   const l=__ljw;
   for(let i=0;i<18;i++)l.push({k:"pour",m:"moss",x:-.78,z:-.42});
   for(const [t,x,z] of [["branch",.56,-.6],["vine",.37,-.68]])l.push({k:"add",id:l.nextId(),t,x,z});
   l.updateOrder();
 });
 await click("#menu","#life","#grow-glass",'[data-mode="2"]',"#sheet [data-close]");
 await page.evaluate(()=>__ljw.clock(12));
 await page.waitForFunction(()=>__ljw.stage.scene.getObjectByName("Living glass")?.visible);
 await click("#clear-view");
 for(const mode of ["clear","grown","controls"]){
   if(mode==="grown")await click("#clear-view");
   if(mode==="controls")await click("#menu","#life","#grow-glass");
   await page.waitForFunction(()=>getComputedStyle(document.querySelector("#toast")).opacity==="0");
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await page.screenshot({path:process.argv[3]+"/"+mode+".png"});
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
