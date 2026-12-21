import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
if(process.argv[1]===new URL(import.meta.url).pathname){
const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];p.on("pageerror",e=>errors.push(e.message));
 p.setDefaultTimeout(120000);
 await p.goto(pathToFileURL(process.argv[2]).href+"?q="+(process.env.QUALITY||"low"));
 await p.waitForFunction(()=>window.__ljw);
 await profile(p,process.env.LJW_SHOTS,16);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
}
export async function profile(p,out,count){
 const measure=async name=>{
   const data=await p.evaluate(async count=>{
    const L=window.__ljw,frames=[],raf=()=>new Promise(r=>requestAnimationFrame(r));
    for(let i=0;i<4;i++)await raf();
    let last=performance.now();
    for(let i=0;i<count;i++){await raf();const t=performance.now();frames.push(t-last);last=t}
    const {calls,triangles}=L.stage.renderer.info.render;
    return {calls,triangles,fps:Math.round(1000*count/frames.reduce((a,b)=>a+b)),p95:Math.round([...frames].sort((a,b)=>a-b)[Math.floor(count*.95)]),medianMs:Math.round(frames.sort((a,b)=>a-b)[Math.floor(count*.5)]),worstMs:Math.round(frames.at(-1))};
   },count);
   console.log(name,JSON.stringify(data));
   if(out)await p.screenshot({path:out+"/"+name+".png"});
 };
 await measure("empty");
 const times=await p.evaluate(()=>{
   const click=s=>document.querySelector(s).click();
   const r=window.__ljw.stage.renderer,read=r.readRenderTargetPixels.bind(r);
   let reads=0;r.readRenderTargetPixels=(...args)=>{reads++;return read(...args)};
   const enter=()=>{click("#home");click("#all-pieces");let t=performance.now();reads=0;click('[data-slot="1"]');return [Math.round(performance.now()-t),reads]};
   const cold=enter();enter();const warm=enter();
   return {cold,warm,items:document.querySelectorAll("[data-prop]").length};
 });
 console.log("tray [ms, readbacks]",JSON.stringify(times));assert.equal(times.items,224);
 await p.evaluate(()=>["menu","life","layouts","garden-canopy","create"].forEach(k=>document.getElementById(k).click()));
 await p.waitForFunction(()=>window.__ljw.stage.moodT===1);
 await measure("canopy");
 await p.evaluate(()=>document.getElementById("home").click());
 await measure("shelf");
}
