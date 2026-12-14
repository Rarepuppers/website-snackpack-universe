import {chromium} from "playwright";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {homeOf,migrateHomes} from "../habitats.js";
import {catalogue} from "../chapters.js";
const jars=Array.from({length:7},(_,i)=>({log:[i],stamps:[]}));
migrateHomes(jars);
migrateHomes(jars);
assert.deepEqual(jars.map(homeOf),[0,1,2,3,4,1,1,5,6,7]);
assert.deepEqual(jars[5].log,[5]);
jars[7].stamps=[1];
assert(catalogue(5,jars).includes("halflog"));
const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];
 p.on("pageerror",e=>{console.error(e.message.slice(0,160));errors.push(e.message)});
 await p.goto(pathToFileURL(process.argv[2]).href+"?q=low");
 await p.waitForFunction(()=>window.__ljw);
 for(let i=5;i<=7;i++){
  await p.evaluate(i=>{
    const L=window.__ljw,click=id=>document.getElementById(id).click();
    click("home");document.querySelector('[data-slot="'+i+'"]').click();
    const j=L.saveState.jars[i];
    const edit=e=>{L.groupUp();L.push(e);L.updateOrder()};
    const add=(t,x,z,s)=>{
      if(!document.querySelector('[data-prop="'+t+'"]'))throw Error("Missing "+t);
      edit({k:"add",t,id:L.nextId(),x,z,r:0,...(s==null?{}:{p:"jar",s})});
    };
    const mood=v=>edit({k:"mood",v});
    const check=n=>{
      if(n>1){click("order");if(!document.querySelector("#claim"))throw Error(document.querySelector("#sheet").innerText);click("claim")}
      if(j.stamps.length!==n)throw Error(i+" expected "+n+" got "+j.stamps.length+" "+document.querySelector("#coach").innerText);
      document.querySelector("#reward").hidden=true;
    };
    if(i===5){
      edit({k:"water",x:0,z:0});add("reed",-.32,0);check(1);
      add("halflog",-.53,.23);check(2);add("lily_pad",.12,.27);check(3);
      add("duckweed",.37,-.27);add("watermint",.46,.06);check(4);
      add("seed_dish",.4,.4);mood(0);check(5);if(!j.nests.pondFrog.elapsed)throw Error("No first hatch");add("buoy",-.15,.46);add("lantern",-.2,-.38);mood(3);check(6);
    }else if(i===6){
      edit({k:"pour",m:"clay",x:-.31,z:-.2});add("boulder",-.31,-.2);mood(1);check(1);add("cactus",-.48,.14);check(2);
      add("barktube",.21,.21);add("leaves",.5,.38);check(3);
      add("hotel",.32,-.38);add("bark",.58,-.09);mood(3);check(4);
      add("rockrose",-.18,.43);add("marigold",-.63,-.15);mood(0);check(5);
      add("crystal",.07,-.48);add("geode",.02,.54);click("coach");mood(1);check(6);
    }else{
      add("tree",-.34,-.25);add("branch",-.23,.11);check(1);add("vine",0,0,3);L.clock(8);add("ivy",-.53,.21);check(2);
      add("orchid",.26,.36);add("curlfern",.47,-.07);mood(2);check(3);
      edit({k:"water",x:0,z:0});add("waterfall",0,-.62);add("cattail",.53,-.3);check(4);
      add("flowers",.07,-.33);add("hotel",.28,-.49);mood(0);check(5);
      add("perch",-.11,.43);add("chime",0,0,6);mood(2);click("coach");check(6);
    }
  },i);
  await p.waitForFunction(()=>window.__ljw.wildlife.friend.visible&&window.__ljw.stage.moodT===1,null,{timeout:60000});
  assert.equal(await p.evaluate(()=>window.__ljw.wildlife.friend.userData.head.geometry.attributes.position.count>100),true);
  console.log("Signed",i);
  if(process.env.LJW_SHOTS)await p.screenshot({path:process.env.LJW_SHOTS+"/home"+i+".png"});
 }
 await p.reload();await p.waitForFunction(()=>window.__ljw);
 assert.deepEqual(await p.evaluate(()=>window.__ljw.saveState.jars.slice(5,8).map(j=>j.stamps.length)),[6,6,6]);
 await p.evaluate(()=>document.querySelector("#home").click());
 assert.equal(await p.locator("[data-slot]").count(),8);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
