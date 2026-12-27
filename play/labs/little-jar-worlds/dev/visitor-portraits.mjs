// Render the actual journal portraits in a disposable preview, without camera overrides.
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({args:["--use-angle=metal","--enable-gpu"]});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.goto(pathToFileURL(process.argv[2]).href+"?q=low");
 await page.waitForFunction(()=>window.__ljw);
 await page.evaluate(()=>{
   const L=window.__ljw;
   L.groupUp();
   for(const [t,x,z] of [["flowers",-.25,0],["flowers",-.55,.18],["lantern",.3,0]])
     L.push({k:"add",id:L.nextId(),t,x,z});
 });
 for(const [id,v] of [["ladybird",0],["moth",2]]){
   await page.evaluate(({id,v})=>{
     const L=window.__ljw;
     L.push({k:"mood",v});L.updateOrder();
     L.wildlife.hide();L.wildlife.wait=0;L.wildlife.pin=id;
   },{id,v});
   await page.waitForFunction(id=>window.__ljw.wildlife.current?.id===id&&window.__ljw.stage.moodT===1,id);
   await page.locator("#visitor").click();
   await page.waitForFunction(()=>document.body.classList.contains("photo"));
   await page.waitForFunction(()=>!document.querySelector("#toast").classList.contains("on"));
   if(process.env.LJW_SHOTS)await page.screenshot({path:process.env.LJW_SHOTS+"/"+id+".png"});
   await page.locator("#photo-save").click();
   assert(await page.evaluate(id=>window.__ljw.saveState.journal[id]?.startsWith("data:image/"),id));
   await page.locator("#photo-done").click();
 }
 assert.deepEqual(errors,[]);
 console.log("Ladybird and moth portraits saved");
}finally{await browser.close()}
