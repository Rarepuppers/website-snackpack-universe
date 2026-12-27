// Compare two dev/preview.mjs exports on this Mac. No device FPS claims.
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({args:["--use-angle=metal","--enable-gpu"]});
try{
 for(const file of process.argv.slice(2)){
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto(pathToFileURL(file).href+"?q=low");
  await p.waitForFunction(()=>window.__ljw);
  const result=await p.evaluate(async()=>{
    const L=window.__ljw,r=L.stage.renderer,read=r.readRenderTargetPixels.bind(r);
    let reads=0;
    const raf=()=>new Promise(ok=>requestAnimationFrame(ok));
    r.readRenderTargetPixels=(...a)=>{reads++;return read(...a)};
    const click=id=>document.getElementById(id).click();
    const scene=async()=>{
      const deltas=[];
      let last=await raf();
      for(let i=0;i<180;i++){const t=await raf();deltas.push(t-last);last=t}
      deltas.sort((a,b)=>a-b);
      return {median:deltas[90],p95:deltas[171],worst:deltas.at(-1),calls:r.info.render.calls};
    };
    const ready=performance.now(),empty=await scene();
    for(const id of ["menu","life","layouts","garden-canopy","create"])click(id);
    await new Promise(ok=>setTimeout(ok,2000));
    const dense=await scene(),shelf=[];
    for(let i=0;i<10;i++){
      click("home");
      if(i===0)document.querySelectorAll("[data-live]").forEach((el,k)=>{if(k)el.style.display="none"});
      reads=0;
      const start=performance.now();
      do{await raf()}while(performance.now()-start<(i<2?2000:250));
      shelf.push([reads,r.info.memory.geometries,r.info.memory.textures]);
      document.querySelector("#sheet [data-close]").click();
      await raf();await raf();
    }
    return {ready,empty,dense,shelf};
  });
  console.log(file,JSON.stringify(result));
  assert.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close()}
