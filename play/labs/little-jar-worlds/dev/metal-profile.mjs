// macOS rendering check. A phone-sized viewport does not emulate a phone GPU.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {chromium} from "playwright";
import {profile} from "./performance.mjs";
const browser=await chromium.launch({args:["--use-angle=metal","--enable-gpu"]});
try{
  for(let run=1;run<=5;run++)for(const quality of ["low","high"]){
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,
      isMobile:true,hasTouch:true,reducedMotion:run===5?"reduce":"no-preference"});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    try{
      const start=Date.now();
      await page.goto(pathToFileURL(process.argv[2]).href+"?q="+quality);
      await page.waitForFunction(()=>window.__ljw);
      const gpu=await page.evaluate(()=>{
        const gl=window.__ljw.stage.renderer.getContext();
        return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
      });
      assert.match(gpu,/Metal Renderer/);
      console.log("run",run,quality,gpu,"readyMs",Date.now()-start);
      await profile(page,null,180);
      const state=await page.evaluate(()=>({post:window.__ljw.stage.post,reduced:window.__ljw.saveState.reduced}));
      console.log("end",state);
      assert.equal(state.reduced,run===5);
      assert.deepEqual(errors,[]);
    }finally{await page.close()}
  }
}finally{await browser.close()}
