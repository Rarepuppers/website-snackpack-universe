// Exercise the shipping catalogue, including a saved shelf in a different order.
import assert from "node:assert/strict";
import {ids} from "../habitats.js";
import {worlds,catalogue} from "../chapters.js";
import {PROPS} from "../props.js";
import {accessFor} from "../access.js";
import {dishes} from "../atelier.js";

const shelf=worlds.map((w,i)=>({worldId:ids[i],stamps:w.cards.map(c=>c.id),
  recipes:ids[i]==="bakery"?["loaf","tart",...dishes.map(d=>d[1])]:[]}));
const shuffled=[...shelf].reverse();
assert.equal(new Set(ids).size,worlds.length);
for(const [i,w] of worlds.entries()){
  const free=["woodland","build"].includes(ids[i]);
  assert.equal(accessFor({home:ids[i]}).kind,free?"ready":"paid");
  assert.equal(accessFor({full:true,home:ids[i],goal:"Finish letter"}).kind,"earn");
  const earned=catalogue(i,shelf);
  assert.deepEqual(catalogue(i,shuffled),earned,w.name);
  for(const piece of [...w.starter,...w.cards.flatMap(c=>c.gives)])assert(earned.includes(piece),piece);
}
const free=catalogue(0,[]),woodland=catalogue(0,shelf),all=catalogue(1,[],true);
assert.deepEqual([free.length,woodland.length,all.length],[13,42,224]);
for(const id of woodland)assert(all.includes(id),id);
for(const id of all)assert(PROPS[id]?.name,id);
for(const id of ["loaf","tart"]) {
  assert(!catalogue(3,[]).includes(id));
  assert(catalogue(3,shuffled).includes(id));
  assert(!woodland.includes(id));
}
console.log("Home IDs, paid and earned routes, recipes, 13 starter / 42 Woodland / 224 full pieces passed");
