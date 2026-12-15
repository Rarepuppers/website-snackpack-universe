import assert from "node:assert/strict";
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import {fresh,settleGlass,tend,level} from "../living.js";
const hour=3600000;
const s=fresh(0), env={sources:{moss:{i:7,y:.2}}};
s.mode=1;
const tick=h=>settleGlass(s,env,h*hour);
tick(0);tick(2);
const moss=s.patches.moss;
assert.equal(level(moss),1);
s.mode=0;tick(200);s.mode=1;tick(200);tick(100);
assert.equal(level(moss),1);
tick(204);assert.equal(s.event.id,4);
tend(s,"moss","look");tend(s,"moss","trim");assert.ok(s.border);
assert.equal(level(moss),1);tend(s,"moss","undo");assert.equal(level(moss),2);
tend(s,"moss","clear");tick(500);assert.equal(moss.age,0);
tend(s,"moss","plant");tick(502);assert.equal(level(moss),1);
const browser=await chromium.launch({args:["--use-angle=metal","--enable-gpu"]});
try{
 for(const q of ["low","high"]){
 const p=await browser.newPage({viewport:{width:390,height:844},offline:true});
 const errors=[];p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
 const click=(...ids)=>p.evaluate(ids=>ids.forEach(id=>document.querySelector(id).click()),ids);
 const open=()=>click("#menu","#life","#grow-glass");
 const state=()=>p.evaluate(()=>__ljw.saveState.jars[__ljw.saveState.slot].glass);
 const wait=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
 await p.goto(pathToFileURL(process.argv[2]).href+"?q="+q);
 await p.waitForFunction(()=>window.__ljw);
 await p.evaluate(()=>{
   const l=__ljw;
   for(let i=0;i<32;i++)l.push({k:"pour",m:"moss",x:-.72,z:-.43});
   l.push({k:"add",id:l.nextId(),t:"vine",x:.55,z:-.52});
   l.push({k:"add",id:l.nextId(),t:"branch",x:.36,z:-.31});
   l.push({k:"water",x:0,z:0});
   l.updateOrder();
 });
 await open();await click('[data-mode="2"]',"#sheet [data-close]");
 await wait();
 await p.evaluate(()=>__ljw.clock(12));await wait();
 const data=await state();
 await click("#menu","#life","#grow-glass",'[data-tend="look"][data-patch="vine"]');await wait();
 await p.waitForFunction(()=>!document.querySelector("#toast")?.classList.contains("on"));
 assert.equal(level(data.patches.vine),3);
 assert.equal(level(data.patches.moss),3);
 assert.ok(data.patches.film.active);
 if(process.env.LJW_SHOTS)await p.screenshot({path:process.env.LJW_SHOTS+"/"+q+".png"});
 await open();await click('[data-tend="look"][data-patch="moss"]');await open();
 await click('[data-tend="clear"][data-patch="moss"]');
 assert.ok((await state()).patches.moss.cleared);
 await click('[data-tend="undo"]');
 assert.equal(level((await state()).patches.moss),3);
 await p.setViewportSize({width:320,height:568});
 assert.ok(await p.locator("#sheet").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 if(process.env.LJW_SHOTS)await p.screenshot({path:process.env.LJW_SHOTS+"/"+q+"panel.png"});
 await click("#sheet [data-close]","#clear-view");await wait();
 assert.equal((await state()).view,2);
 await p.reload();await p.waitForFunction(()=>window.__ljw);
 assert.equal((await state()).view,2);
 await click("#clear-view");await wait();
 assert.ok(await p.evaluate(()=>__ljw.stage.scene.getObjectByName("Living glass")?.visible));
 await p.evaluate(async()=>{
   const L=__ljw, {dress,shapes}=await import("jar/vessels.js");
   for(let i=0;i<shapes.length;i++){
     dress(L.stage,i);L.clock(.001);
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const wall=L.stage.scene.getObjectByName("Living glass");
     if(!wall.visible||!wall.geometry.attributes.position.array.every(Number.isFinite))
       throw Error(shapes[i]+" lost the wall");
   }
 });
 assert.deepEqual(errors,[]);console.log(q,"growth, undo, storage and 12 vessel meshes passed");await p.close();
 }
}finally{await browser.close()}
