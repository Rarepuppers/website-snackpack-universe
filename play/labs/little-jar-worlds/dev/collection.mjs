import assert from "node:assert/strict";
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
const browser=await chromium.launch({args:process.env.LJW_METAL?["--use-angle=metal","--enable-gpu"]:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(90000);
 const errors=[];
 p.on("pageerror",e=>{errors.push(e.message);console.error(e.message.slice(0,200));});
 p.on("console",m=>{if(m.type()==="error"){errors.push(m.text());console.error(m.text().slice(0,400));}});
 const click=async(...ids)=>{for(const id of ids)await p.locator(id).evaluate(el=>el.click());};
 const shot=async name=>{if(process.env.LJW_SHOTS){await p.waitForTimeout(850);await p.screenshot({path:process.env.LJW_SHOTS+"/"+name+".png"});}};
 await p.goto(pathToFileURL(process.argv[2]).href+"?q="+(process.env.QUALITY||"low"));
 await p.waitForFunction(()=>window.__ljw);
 await click("#menu","#life","#layouts","#amber","#create");
 await p.waitForFunction(()=>window.__ljw.saveState.slot===8);
 await p.waitForFunction(()=>window.__ljw.stage.time>3);await shot("amber-bend");
 assert.equal(await p.evaluate(()=>window.__ljw.saveState.jars[8].waterTone),2);
 await click("#journal","#tiny",'[data-look="shrimp"]',"#sheet [data-close]");
 await p.evaluate(()=>window.__ljw.clock(2));
 await click("#home");
 // After the Rain surfaces a plant first, then the unread habitat.
 assert.match(await p.innerText('[data-news="8"]'),/Duckweed grew/);
 await click('[data-news="8"]',"#photo-done","#home");
 assert.match(await p.innerText('[data-news="8"]'),/Hatchlings/);
 await click('[data-news="8"]');
 assert.match(await p.innerText("#sheet"),/Hatchlings/);
 await shot("hatchlings");
 await click("#sheet [data-close]");
 await click("#home","#all-pieces",'[data-slot="1"]');
 assert.equal(await p.locator("[data-prop]").count(),224);
 await p.evaluate(()=>{
   const ids="buttons marigold acorn gauge sedge arch skiff buoy rockrose halfpot drawer sundial".split(" ");
   const L=window.__ljw,t=L.renderThumbs(ids);
   const stage=document.createElement("div");
   stage.id="catalogue";
   stage.style.cssText="position:fixed;inset:0;background:#fff7e6;z-index:30;display:grid;grid-template-columns:repeat(3,1fr);place-items:center";
   stage.innerHTML=ids.map(id=>'<div style="text-align:center"><img src="'+t[id]+'"><br>'+L.PROPS[id].name+'</div>').join("");
   document.body.append(stage);
 });
 await shot("new-collection");await p.evaluate(()=>document.querySelector("#catalogue").remove());
 await p.evaluate(()=>{
   const g=window.__ljw;
   for(const [t,x,p,s] of [["teapot",-.31],["mint",0,1,0],["stand",.36],["tart",0,3,0],["jam",0,3,1]]){
     g.groupUp();g.push({k:"add",id:g.nextId(),t,x,z:0,p,s});
   }
   g.updateOrder();
 });
 for(const title of ["Mint cloud tea","Berry tartlet"]){
   await click("#menu","#kitchen");
   await p.locator("[data-kitchen]").filter({hasText:title}).evaluate(b=>b.click());
   assert.equal(await p.textContent("#serve"),"Serve");
   await click("#serve");
 }
 assert.deepEqual(await p.evaluate(()=>window.__ljw.saveState.jars[1].recipes),["cloud","tartlet"]);
 await p.evaluate(()=>{
   const g=window.__ljw;
   g.groupUp();g.push({k:"add",id:g.nextId(),t:"buttons",x:0,z:.38});
   g.clock(6);g.updateOrder();
   g.groupUp();g.push({k:"wild",id:6,on:true});
 });
 await click("#undo");
 assert.ok(await p.evaluate(()=>!window.__ljw.props.get(6).rec.wild));
 await click("#redo");
 assert.equal(await p.evaluate(()=>window.__ljw.props.get(6).rec.wild),true);
 assert.deepEqual(errors,[]);
 console.log("Amber Bend, wet mud, new catalogue, both recipes and Wild undo/redo passed");
}finally{await browser.close();}
