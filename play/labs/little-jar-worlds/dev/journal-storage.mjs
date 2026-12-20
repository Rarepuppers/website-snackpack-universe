// Pass a dev/preview.mjs HTML file. All writes stay in a temporary context.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";

const browser=await chromium.launch({args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
try{
  const page=await browser.newPage({viewport:{width:360,height:740},reducedMotion:"reduce",hasTouch:true,isMobile:true});
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  await page.goto(pathToFileURL(process.argv[2]).href+"?q=low");
  await page.waitForFunction(()=>window.__ljw);
  await page.evaluate(()=>["menu","life","layouts","garden-canopy","create"].forEach(id=>document.getElementById(id).click()));
  await page.waitForFunction(()=>window.__ljw.stage.moodT===1);
  await page.tap("#journal");
  const result=await page.evaluate(()=>{
    const {saveState,stage}=window.__ljw,canvas=document.createElement("canvas");
    canvas.width=240;canvas.height=320;
    const ctx=canvas.getContext("2d"),src=stage.renderer.domElement;
    stage.render();
    const w=src.width*320/src.height;
    for(const {dataset:{visit}} of document.querySelectorAll("[data-visit]")){
      ctx.drawImage(src,(240-w)/2,0,w,320);
      ctx.fillStyle="white";ctx.fillText(visit,54,16);
      saveState.journal[visit]=canvas.toDataURL("image/webp",.78);
    }
    const set=Storage.prototype.setItem;
    let attempts=0;
    try{
      Storage.prototype.setItem=function(...args){
        if(args[0]==="ljw_v3"&&!attempts++)throw new DOMException("Quota","QuotaExceededError");
        return set.apply(this,args);
      };
      document.getElementById("retry").click();
      const saved=JSON.parse(localStorage.ljw_v3);
      return {attempts,entries:Object.keys(saved.journal).length,chars:localStorage.ljw_v3.length,
        stripped:saved.jars.every(j=>!j?.terrain&&!j?.image)};
    }finally{Storage.prototype.setItem=set}
  });
  console.log(result);
  assert.equal(result.entries,43);
  assert.equal(result.attempts,2);
  assert(result.stripped);
  await page.reload();
  await page.waitForFunction(()=>window.__ljw);
  await page.tap("#journal");
  const photos=page.locator("[data-visit] img");
  assert.equal(await photos.count(),43);
  await photos.evaluateAll(list=>Promise.all(list.map(img=>img.decode())));
  assert(await page.evaluate(()=>window.__ljw.saveState.reduced&&document.querySelector("#sheet").scrollWidth<=document.querySelector("#sheet").clientWidth+1));
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
