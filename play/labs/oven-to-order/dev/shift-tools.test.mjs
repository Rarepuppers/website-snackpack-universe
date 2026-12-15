import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,step,hireJunior,buyUpgrade} from '../engine.js';
import {snapshot,hydrate,defaults} from '../save.js';
import {observeSpend} from '../workshop.js';
import {startCircuit,circuitStop,mobileCount,canRest,storeStack,workerStatus} from '../shift-tools.js';

const bakery=()=>Object.assign(createGame(),{firstShift:'complete',paid:4,wallet:100,nextShopper:999});
const reload=s=>hydrate(snapshot(s,defaults,null,0),0).state;
test('junior counts once, even before spawning and after promotion',()=>{
  const s=bakery();
  assert.ok(hireJunior(s));assert.equal(mobileCount(s),1);
  step(s);assert.match(workerStatus(s,s.helpers[0],{}),/oven/);
  s.paid=7;s.junior=false;step(s);assert.equal(mobileCount(s),1);
  assert.equal(s.helpers.length,1);
});
test('spend receipt only follows an accepted debit',()=>{
  const s=bakery(),receipts=[];
  observeSpend(s,(...args)=>receipts.push(args));
  assert.ok(buyUpgrade(s,'capacity'));
  s.wallet=0;assert.equal(buyUpgrade(s,'capacity'),false);
  assert.deepEqual(receipts,[[45,'Equipment','Tray capacity L1']]);
  assert.doesNotThrow(()=>reload(s));
});
test('nook bonus pauses offline, cancels on movement and survives reloading',()=>{
  const s=bakery();s.paid=7;step(s);
  Object.assign(s.kitchen,{nook:true,jobs:{stocker:10}});
  assert.ok(canRest(s));s.breakTicks=90;
  step(s,{x:1,z:0});assert.equal(s.breakTicks,0);
  s.breakTicks=90;
  for(let n=0;n<90;n++)step(s);
  assert.equal(s.kitchen.refreshed,1800);
  const r=reload(s);step(r,undefined,true);
  assert.equal(r.kitchen.refreshed,1800);assert.ok(!canRest(r));
});
test('tray returns only the selected stack, never duplicates reserved food',()=>{
  const s=createGame(11,false,'diner');s.paid=3;
  Object.assign(s.player,{item:'corn',count:3,pouch:{item:'burger',count:2}});
  assert.ok(!storeStack(s,'corn',2));assert.ok(storeStack(s,'corn',3));
  assert.equal(s.player.item,'burger');assert.ok(storeStack(s,'burger',2));
  assert.equal(s.kitchen.returns.burger,2);
  assert.ok(!storeStack(s,'burger',2));assert.equal(s.player.count,0);
});
for(const n of [1,2])test('two ovens receive real dough on '+n+' circuit(s)',()=>{
  const s=bakery(),plan=startCircuit(s,n);
  let result;
  for(let tick=0;tick<1900;tick++){
    const t=circuitStop(s,plan);
    if(t.end){result=t.end;break;}
    const x=t.point.x-s.player.x,z=t.point.z-s.player.z,d=Math.hypot(x,z);
    step(s,d>.13?{x:x/d,z:z/d}:{x:0,z:0},false,t);
  }
  assert.equal(result,'Route complete');
  for(let i=0;i<240;i++)step(s,undefined,false,{planned:true,stationId:'stop'});
  assert.equal(s.wallet,100);
  for(const id of ['oven','oven2'])assert.equal(s.stations[id].ready.length,n*3);
});
test('blocked ovens leave all dough intact',()=>{
  const s=bakery(),c=startCircuit(s,1);c.phase='mixer';
  Object.assign(s.player,{item:'dough',count:6});
  for(const id of ['oven','oven2'])s.stations[id].inputs.dough=8;
  assert.match(circuitStop(s,c).end,/full/);assert.equal(s.player.count,6);
});
test('a nonempty tray prevents both rest and route start',()=>{
  const s=bakery();
  s.kitchen.nook=true;
  Object.assign(s.player,{item:'flour',count:1});
  assert.ok(!canRest(s));
  assert.ok(!startCircuit(s,1));
});
test('specialist cover requires 30 deliveries and six seconds of unclaimed work',()=>{
  const s=bakery();
  s.paid=7;
  step(s);
  const h=s.helpers[0];
  h.job=null;
  s.kitchen.cover=h.id;
  s.kitchen.jobs[h.id]=30;
  s.stations.oven.ready=['bread','bread'];
  for(const t of [s.stations.mixer,s.stations.pastry]){
    t.inputs={flour:8,butter:8};t.baking='dough';t.cycleAt=500;
  }
  for(let i=0;i<175;i++)step(s);
  assert.equal(h.job,null);
  for(let i=0;i<36;i++)step(s);
  assert.equal(h.job.item,'bread');
  assert.equal(h.job.limit,1);
  assert.equal(reload(s).kitchen.cover,h.id);
  s.kitchen.jobs[h.id]=29;
  assert.notEqual(reload(s).kitchen.cover,h.id);
});
test('crossing the bin offers confirmation without losing either stack',async()=>{
  const {discardStack}=await import('../shift-tools.js');
  const {shopFor}=await import('../data/shops.js');
  const s=createGame(11,false,'diner');s.paid=3;
  Object.assign(s.player,shopFor(s).bin,{item:'corn',count:3,pouch:{item:'burger',count:2}});
  step(s);
  assert.ok(s.events.some(e=>e.kind==='bin_prompt'));
  step(s);
  assert.ok(!s.events.some(e=>e.kind==='bin_prompt'));
  assert.equal(s.player.count,3);
  assert.ok(!discardStack(s,'corn',2));
  assert.ok(discardStack(s,'corn',3));
  assert.equal(s.player.item,'burger');assert.equal(s.player.count,2);
});
