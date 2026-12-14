// Standalone rules check. Run with node dev/rules.mjs.
import { strict as assert } from "node:assert";
import { growth, visitors, eligible, survey, checklist, cards, starter } from "../woodland.js";
import { PROPS } from "../props.js";
import { Pond } from "../pond.js";
import { Ground } from "../ground.js";

const ids = new Set([...starter,...cards.flatMap(c=>c.gives)]);
assert.equal(ids.size,25);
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
