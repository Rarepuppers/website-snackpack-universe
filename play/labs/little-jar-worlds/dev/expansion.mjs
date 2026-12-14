import {chromium} from "playwright";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {gardens} from "../habitats.js";
import {dishes,kits} from "../atelier.js";
import {PROPS} from "../props.js";
import {catalogue,worlds} from "../chapters.js";
import {friends} from "../friends-mesh.js";
import {newcomers} from "../fauna.js";
import {sources,sightings,families,settle} from "../cycles.js";
import {broodStage} from "../neighbours.js";
import {MATERIALS} from "../ground.js";
const all=catalogue(1,[],true);
assert.equal(new Set(kits.flat()).size,79);
assert.equal(Object.keys(MATERIALS).length,12);
assert.equal(sightings.length,50);
assert.equal(sources.length,7);
for(const parts of Object.values(friends)){
 for(const [,c,p,f] of parts){
  assert.equal(c.length,6);assert(Math.max(...p)<400);
  assert(f.every(i=>i>=0&&i<p.length/3));
 }
}
for(const v of newcomers)assert(all.includes(v.anchor));
for(const g of Object.values(gardens))for(const [id] of g.pieces)assert(all.includes(id),id);
const bakery=catalogue(3,worlds.map(w=>({stamps:w.cards,recipes:["loaf","tart"]})));
for(const [title,key,...items] of dishes){
 assert(all.includes(key)&&!bakery.includes(key));
 for(const id of items)assert(PROPS[id].small&&bakery.includes(id),title+" "+id);
}
const h={anchors:{},facts:{afloat:1,flowers:1,fern:1,log:1,moss:1}},j={};
settle(j,h,0);settle(j,{anchors:{},facts:{}},7200000);
for(const [k] of families)assert.equal(broodStage(j.nests[k],86400000),1);
settle(j,h,86400000);
for(const [k] of families)assert.equal(broodStage(j.nests[k],122400000),3);
console.log("Catalogue, Blender scale, habitats, kitchens and paused growth passed");
const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];
 p.on("pageerror",e=>{console.error(e.message.slice(0,160));errors.push(e.message)});
 p.setDefaultTimeout(120000);
 await p.goto(pathToFileURL(process.argv[2]).href+"?q="+(process.env.QUALITY||"low"));
 await p.waitForFunction(()=>window.__ljw);
 const tap=async(...ids)=>p.evaluate(ids=>ids.forEach(id=>document.querySelector(id).click()),ids);
 const shot=async name=>{if(process.env.LJW_SHOTS)await p.screenshot({path:process.env.LJW_SHOTS+"/"+name+".png"})};
 for(const id of Object.keys(gardens)){
  await tap("#menu","#life","#layouts","#garden-"+id,"#create");
  await p.waitForFunction(()=>window.__ljw.stage.moodT===1);
  assert.equal(await p.evaluate(()=>window.__ljw.props.size),12);
  await shot(id);
  if(id==="cove"){
    await p.evaluate(()=>window.__ljw.clock(2));
    await tap("#menu","#life","#walks");
    assert.match(await p.innerText("#sheet"),/Tadpole/);
    assert.equal(await p.locator("[data-walk]").count(),50);
    await shot("walks");
    await tap("[data-walk]:enabled");
  }
  console.log(id,"passed");
 }
 await tap("#home","#all-pieces",'[data-slot="1"]');
 for(const shape of [10,11,0]){
   await tap("#menu","#glass",'[data-glass="'+shape+'"]');
   assert.equal(await p.evaluate(()=>window.__ljw.stage.shape),shape);
 }
 await tap("#mood","#studio","#water-looks");
 await p.selectOption("#source","3");await tap("#tint-save");
 assert.equal(await p.evaluate(()=>window.__ljw.saveState.jars[1].source),3);
 await p.evaluate(dishes=>{
   const L=window.__ljw;
   function add(t,p,s){const id=L.nextId();L.groupUp();L.push({k:"add",t,id,x:0,z:0,p,s});return id}
   const rack=add("dryer");
   for(const [title,key,a,b] of dishes){
     const ids=[add(a,rack,0),add(b,rack,1)];
     L.updateOrder();document.querySelector("#menu").click();document.querySelector("#kitchen").click();
     [...document.querySelectorAll("[data-kitchen]")].find(el=>el.querySelector("b").textContent.endsWith(title)).click();
     const button=document.querySelector("#serve");
     if(button.textContent!=="Serve")throw Error(title+" "+button.textContent);
     button.click();
     if(!L.saveState.jars[1].recipes.includes(key))throw Error(title);
     for(const id of ids)L.push({k:"del",id});
   }
 },dishes);
 assert.deepEqual(errors,[]);
 console.log("Served all 15 new dishes");
}finally{await browser.close()}
