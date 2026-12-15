// Standalone rules check. Run with node dev/rules.mjs.
import { strict as assert } from "node:assert";
import { growth, visitors, eligible, survey, checklist, cards, starter } from "../woodland.js";
import { PROPS } from "../props.js";
import { Pond } from "../pond.js";
import { Ground } from "../ground.js";

const ids = new Set([...starter,...cards.flatMap(c=>c.gives)]);
assert.equal(ids.size,29);
for (const id of ids) assert.ok(PROPS[id],id);
const plant = { planted: 100, sprout: true, mists: [0,0] };
const hour = 3600000;
assert.equal(growth(plant,0),0);
for (let i=0;i<6;i++) growth(plant,100,true);
assert.deepEqual(plant.mists,[3,0]);
assert.equal(growth(plant,100+hour*2.5),1);
assert.equal(growth(plant,100+hour*720),2);

// Use the production grid methods with a headless group. A tall strip
// separates two low areas. Draining one must leave the other unchanged.
const ground = Object.create(Ground.prototype);
ground.inside = new Uint8Array(56*56).fill(1);
ground.group = {add(){}};
ground.reset();
for (let row=0;row<56;row++) ground.add(row*56+28,"soil",.2);
const pond = new Pond(ground);
pond.fill(-.2,0,false);
assert.ok(pond.at(-.2,0));
assert.equal(pond.at(.2,0),0);
pond.fill(.2,0,false);
pond.fill(-.2,0,true);
assert.equal(pond.at(-.2,0),0);
assert.ok(pond.at(.2,0));
const props = new Map();
const add = (t,x,z,extra={}) => props.set(props.size+1,{rec:{t,x,z,id:props.size+1,...extra}});
add("log",-.6,0);add("log",.6,0);add("stone",-.6,.12);add("stone",.6,.12);
const facts = mood => survey(props,ground,pond,mood).facts;
assert.equal(facts("rain").stonesByLog,1);
assert.equal(checklist(cards[1],facts("rain"))[0].ok,false);
ground.add(ground.cell(-.6,0),"moss",.01);
add("flowers",0,0);add("flowers",0,.1);add("lantern",-.1,.2,{on:true});
const guests = mood=>visitors.filter(v=>eligible(v,facts(mood))).map(v=>v.id);
assert.deepEqual(guests("morning"),["ladybird"]);
assert.deepEqual(guests("rain"),["snail","moth"]);
assert.deepEqual(guests("dusk"),["firefly"]);
assert.equal(facts("dusk").litByWater,1);
console.log("Woodland catalogue, growth, isolated basins, crossings and visitor recipes passed");

import {worlds, catalogue, guests as allGuests, inspect} from "../chapters.js";
const all = catalogue(1,[],true);
assert.equal(all.length,200);
assert.equal(all.filter(t=>PROPS[t].tags.includes("plant")).length,65);
assert.equal(worlds.flatMap(w=>w.cards).length,42);
assert.equal(allGuests.length,39);
assert.equal(allGuests.filter(v=>v.base).length,4);
const samples = [
  ["bee","morning","hotel flowers"],["butterfly","rain","violet daisy rose"],
  ["beetle","rain","hotel bark"],["caterpillar","morning","fern mint"],
  ["dragonfly","dusk","reed"],["robin","morning","birdbath tree"],
  ["mouse","morning","seed_dish bush"],["hedgehog","dusk","leaves log"],
  ["gold","golden","flowers flowers"],["silk","dusk","moonflower lantern"],
  ["blue","morning","daisy violet lavender"],["snow","dusk","leaves log stone"]
];
for (const [id, mood, pieces] of samples) {
  props.clear();
  const visitor=allGuests.find(v=>v.id===id);
  const test = () => eligible(visitor,inspect(survey(props,ground,pond,mood),props,pond,[]).facts);
  assert.equal(test(),false,id+" arrived in an empty habitat");
  for (const piece of pieces.split(" ")) add(piece,.12,.04,{on:!!PROPS[piece].light});
  assert.ok(test(),id);
}
console.log("Seven stories, all catalogue IDs and 39 journal entries passed");
for(const first of [1,-1]){
  props.clear();
  for(const x of [first*.66,-first*.66]){add("leaves",x,0);add("log",x,.1);}
  add("stone",-.66,-.1);
  const nest=()=>inspect(survey(props,ground,pond,"dusk"),props,pond,[]);
  assert.equal(nest().anchors.leaves.x,-.66);
  assert.equal(nest().facts.stoneNest,1);
  props.delete(5);assert.equal(nest().facts.stoneNest,0);
}
pond.fill(-.2,0,false);
assert.notEqual(pond.basin(.2,0),pond.basin(-.2,0));
pond.fill(-.2,0,true);
const tile=pond.miniature();
assert.equal(tile[2*(16*32+12)],"b");
assert.equal(tile[2*(16*32+20)],"w");
for(let i=0;i<38;i++)pond.fill(0,0,false);
pond.crossing(0,0);
assert.ok(pond.at(0,0));
for(const x of [-.255,.255])assert.equal(pond.at(x,0),0);
console.log("Alternate nests, separate shelf pools and flooded crossing passed");

import {evidence,observe,phase} from "../studies.js";
import {configureFloor,R} from "../ground.js";
assert.equal(phase(100,1),0);
assert.equal(phase(100,100+4*hour),1);
assert.equal(phase(100,100+720*hour),3);
assert.equal(catalogue(0,[{stamps:[]}]).length,13);
assert.equal(catalogue(0,[{stamps:cards}]).length,41);
configureFloor(true);
assert.equal(R,.94*1.3);
configureFloor(false);
assert.equal(R,.94);
const jar=()=>({stamps:cards,study:{enabled:true,notes:[],leaves:[]}});
function scene(home,mood){
  const h=inspect(survey(props,ground,pond,mood),props,pond,[]);
  return [evidence(home,h,pond),h.facts];
}
ground.reset();pond.clear();props.clear();
for(let row=0;row<56;row++)ground.add(row*56+28,"soil",.21);
pond.fill(-.25,0);pond.fill(.25,0);
add("lily_pad",-.18,0);add("stone",.21,0);
assert.equal(scene(0,"dusk")[0].actor,undefined);
add("stone",.01,0);
const w=jar();
observe(w,0,...scene(0,"dusk"),100,false,false);
assert.ok(w.study.leaves[0]);assert.equal(w.study.leaves[1],undefined);
observe(w,0,...scene(0,"dusk"),200,true,true);
assert.equal(w.study.thriving,200);
assert.equal(w.study.leaves[0].at,100);
props.clear();observe(w,0,...scene(0,"morning"),300,false,false);
assert.equal(w.study.thriving,200);
for(const [home,kinds] of [[2,["armchair","ivy","lamp"]],[3,["counter","mint","rack","loaf"]],[4,["reed","perch","moonflower"]]]){
  props.clear();const j=jar();
  for(const t of kinds)add(t,.3,0,t==="loaf"?{p:3}:{on:true});
  observe(j,home,...scene(home,"dusk"),100,true,false);
  observe(j,home,...scene(home,"morning"),200,true,false,"herb");
  assert.equal(j.study.thriving,200,"Study "+home);
}
console.log("Optional studies, witnessed poses, permanent dates and time rollback passed");

const timing=await import("../woodland.js");
for(const sprout of [true,false]){
  const plant={planted:100,sprout,mists:[0,0]};
  let now=plant.planted;
  for(let stage=sprout?0:1;stage<2;stage++){
    timing.growth(plant,now,true);
    now=timing.nextGrowthAt(plant,stage);
    assert.equal(timing.growth(plant,now-1),stage);
    assert.equal(timing.growth(plant,now),stage+1);
  }
  assert.equal(timing.nextGrowthAt(plant,2),Infinity);
}
console.log("Shelf forecasts match misted growth boundaries");

import {patches} from "../neighbours.js";
const completed=[{stamps:cards}];
assert.equal(catalogue(0,completed).filter(id=>PROPS[id].tags.includes("plant")).length,18);
for(const wide of [false,true]){
  configureFloor(wide);
  const g=new Ground(),p=new Pond(g);
  const find=()=>patches(g,p,{facts:{rain:1,moss:1},of:()=>[]});
  for(let i=0;i<g.cols.length;i++)if(g.inside[i]&&i%p.n===p.n/2)g.add(i,"clay",.17);
  const left=g.cell(-.45,0),right=g.cell(.45,0);
  for(const cell of [left,right])g.add(cell,"mud",.012);
  assert.ok(!find().shrimp);
  for(const x of [-.45,.45])p.fill(x,0);
  assert.notEqual(p.basin(-.45,0),p.basin(.45,0));
  const original=p.level.slice();
  for(const i of [1,2,0]){p.tint(i);assert.ok(find().shrimp);assert.deepEqual(p.level,original);}
  p.fill(-.45,0,true);
  assert.ok(find().shrimp.x>0);
  g.add(right,"moss",.005);p.refresh();
  assert.ok(!find().shrimp&&!find().spring);
  p.fill(.45,0,true);
  assert.ok(find().spring.x>0);
}
configureFloor(false);
console.log("Two pools, colour invariance, buried mud and exposed moss passed");

// Silver trail follows actual dry cells even with open water on both sides.
{
  const {trail,spot,complete}=await import("../rain.js");
  const g=Object.create(Ground.prototype);
  g.inside=new Uint8Array(56*56).fill(1);g.group={add(){}};g.reset();
  const p=new Pond(g),h={of:key=>key==="log"?[{t:"log",x:0,z:.05}]:[]};
  assert.equal(trail(g,p,h),undefined);
  for(let x=19;x<36;x++)g.add(28*56+x,"moss",.02);
  const path=trail(g,p,h);
  assert.equal(path.shelter.t,"log");
  for(let i=0;i<=100;i++){
    const v=spot(path,i/100,g);
    assert.equal(g.topMaterialAt(v.x,v.z),"moss");
    assert.equal(p.at(v.x,v.z),0);
  }
  p.fill(0,.01,false);
  assert.equal(trail(g,p,h),undefined);
  assert.ok(!complete({0:1,1:2}));
  assert.ok(complete({0:1,1:2,2:3}));
  console.log("Dry moss, log shelter, flooded path and rain border passed");
}
