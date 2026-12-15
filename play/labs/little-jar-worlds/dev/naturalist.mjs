import assert from "node:assert/strict";
import {collect,level,finishes} from "../naturalist.js";
import {growth,advancePlants,nextGrowthAt,plantHours} from "../woodland.js";
import {PROPS} from "../props.js";
const hour=3600000;
const plant=t=>({t,hours:plantHours(t),sprout:true,planted:1000,mists:[0,0],sun:[]});
for(const [type,hours] of [["watermint",2],["fern",4],["tree",6]]){
  const r=plant(type);
  assert(PROPS[type].tags.includes("plant"));
  assert.equal(r.hours,hours);
  assert.equal(nextGrowthAt(r,0),1000+hours*hour);
  advancePlants([r],2000);
  assert.equal(nextGrowthAt(r,0),1000+(hours-1)*hour);
  assert.equal(growth(r,nextGrowthAt(r,0)),1);
  assert.equal(growth(r,nextGrowthAt(r,0)-1),0);
  for(let i=0;i<20;i++)advancePlants([r],3000);
  assert.equal(r.sun.length,2*hours);
  assert.equal(growth(r,1000),0);
  assert.equal(growth(JSON.parse(JSON.stringify(r)),3000),2);
}
const old=plant("tree");delete old.hours;delete old.sun;
assert.equal(growth(old,1000+8*hour),2);
const free={jars:[{stamps:Array(6),recipes:["cuppa"],friendship:["log"],cycle:{}},{stamps:[]}],journal:{frog:"photo"},tiny:{seed:1}};
const plants=["fern","tree","clover","mint"].map(t=>({rec:plant(t)}));
const book=collect(free,plants,()=>true,()=>true);
assert.equal(level(book),finishes.length-1);
const count=book.finds.length;
free.jars=[{stamps:[]}]; collect(free,[],()=>false,()=>false);
assert.equal(book.finds.length,count);
assert.equal(book.grown.length,4);
console.log("Plant clocks, old saves and permanent free rank unlocks passed");

import {broodStage,broodNext,syncBrood} from "../neighbours.js";
const brood={since:0,elapsed:0,seen:0};
assert.equal(broodStage(brood,0),0);
assert.equal(broodStage(brood,2*hour),1);
syncBrood(brood,false,3*hour);
assert.equal(broodStage(brood,30*hour),1);
assert.equal(broodNext(brood,30*hour),Infinity);
syncBrood(brood,true,30*hour);
assert.equal(broodNext(brood,30*hour),33*hour);
assert.equal(broodStage(brood,33*hour),2);
assert.equal(broodStage(brood,39*hour),3);
assert.equal(broodStage(brood,29*hour),1);
console.log("Shrimp brood boundaries, drain, pause and rewet passed");

// First-stage watering can move a sprout across its stage boundary
// before an unwatered one. The next mist belongs to the new stage.
const mint=plant("mint");
for(let i=0;i<3;i++)growth(mint,1000,true);
assert.equal(growth(mint,1000+hour/2,true),1);
assert.deepEqual(mint.mists,[3,1]);
assert.equal(nextGrowthAt(mint,1),1000+2*hour);

import {newPatch} from "../propagation.js";
const moss={t:"buttons",p:null,x:0,z:0,sc:1,family:"test"};
const bank={topMaterialAt:()=>"peat"};
const dry={at:()=>0};
assert.equal(newPatch(moss,[moss],bank,{at:()=>1},.94),undefined);
assert.equal(newPatch(moss,[moss],bank,dry,.94).parent,"test");
assert.equal(newPatch(moss,[moss,{...moss,sc:4}],bank,dry,.94),undefined);
console.log("Propagation respects water, occupancy and parent lineage");
import {grazerTarget} from "../cycles.js";
const pad={...plant("lily_pad"),family:"pad",x:1},grazerJar={shrimpBrood:{elapsed:2*hour,since:0}};
const pond={cells:[{x:1}],basin:x=>x};
const garden={of:t=>t==="lily_pad"?[pad]:t==="duckweed"?[{x:2}]:[]};
const silt={topMaterialAt:()=>"mud"};
assert.equal(grazerTarget(grazerJar,garden,pond,silt,1000),undefined);
pond.basin=()=>1;
assert.equal(grazerTarget(grazerJar,garden,pond,silt,1000),pad);
grazerJar.grazed={pad:1000};
assert.equal(grazerTarget(grazerJar,garden,pond,silt,1000),undefined);
console.log("Nutrient bonus requires the same pool and stops after one visit");
