import assert from 'node:assert/strict';
import test from 'node:test';
import {alerts,chatter,delivery,ingredientHint,lockedCounter,meter,stationRequest} from '../floor.js';
import {activeStation,createGame,step} from '../engine.js';
import {approach} from '../data/shops.js';
import {snapshot,hydrate,defaults} from '../save.js';
import {spend} from '../workshop.js';

const diner=(paid=3)=>{
  const s=createGame(12,false,'diner');
  Object.assign(s,{paid,nextShopper:9999,nextRush:9999,firstShift:'complete'});
  return s;
};
const active=s=>Object.values(s.stations).filter(t=>activeStation(s,t));
test('visiting an empty machine traces only open sources and respects prepped inputs',()=>{
  const s=diner(11),a=active(s),t=s.stations;
  for(const [station,id] of [[t.popper,'corn'],[t.assembly,'patty'],[t.grill,'patty'],[t.mealAssembly,'patty']])
    assert.equal(ingredientHint(a,station)[2].id,id);
  t.assembly.inputs.patty=2;
  assert.equal(stationRequest(s,a)[2].id,'bun');
  assert.match(ingredientHint(a,t.assembly)[1],/next to Patties/);
  t.assembly.inputs.patty=0;t.assembly.inputs.bun=2;
  t.grill.ready.push('patty');
  assert.equal(ingredientHint(a,t.assembly)[2],t.grill);
  t.mealAssembly.inputs.burger=1;
  assert.equal(ingredientHint(a,t.mealAssembly)[2].id,'potato');
});
test('a locked burger waits on the assembly rack until the counter opens',()=>{
  const s=diner(),t=s.stations.assembly;
  t.ready.push('burger');
  Object.assign(s.player,approach(t));
  assert.equal(lockedCounter(s,'burger').pad,5);
  step(s);assert.equal(s.player.count,0);assert.equal(t.ready.length,1);
  s.paid=5;step(s);assert.equal(s.player.item,'burger');assert.equal(t.ready.length,0);
});
test('alternate counter and two-slot delivery skip full or locked destinations',()=>{
  const s=diner(7),t=s.stations;
  t.popper.inputs.corn=8;
  assert.equal(delivery(s,active(s),['corn']).id,'popper2');
  t.popper2.inputs.corn=8;
  assert.equal(delivery(s,active(s),['corn','bun']).id,'assembly');
  assert.equal(delivery(s,active(s),['corn']),undefined);
});
test('machine timer uses original duration over upgrade and reload, no supply timers',()=>{
  const s=diner(),t=s.stations.popper;
  t.inputs.corn=1;step(s);
  assert.equal(meter(t,s.elapsed),0);
  const duration=t.duration;t.level=1;
  for(let i=0;i<12;i++)step(s);
  const mid=meter(t,s.elapsed);
  assert.ok(mid>.4&&mid<.6);
  const now=Date.now(),loaded=hydrate(snapshot(s,defaults,null,now),now).state;
  assert.equal(loaded.stations.popper.duration,duration);
  assert.equal(meter(loaded.stations.corn,0),null);
  while(t.baking)step(s);
  assert.equal(meter(t,s.elapsed),null);
});
test('quiet idle, delayed partial recipe, immediate full rack and settings',()=>{
  const s=diner(),a=active(s),t=s.stations;
  assert.equal(alerts(s,a).size,0);
  t.assembly.inputs.patty=1;
  assert.equal(alerts(s,a).size,0);
  s.club.clock+=180;assert.match(alerts(s,a).get('assembly'),/buns/);
  t.grill.ready=Array(8).fill('patty');
  assert.match(alerts(s,a).get('grill'),/Collect/);
  s.kitchen.alerts=false;assert.equal(alerts(s,a).size,0);
});
test('chatter draws from real events and leaves game state untouched',()=>{
  const history=[];
  assert.equal(chatter('bakery','drop',history,()=>0),undefined);
  for(const id of ['bakery','diner','depot']){
    const a=chatter(id,'pickup',history,()=>0);
    assert.ok(a);assert.notEqual(chatter(id,'pickup',history,()=>0),a);
  }
  assert.equal(history.length,6);
});
test('report reconciles expenditure and net wallet through save and resume',()=>{
  const s=diner();s.wallet=100;
  spend(s,23,'Equipment');step(s);
  const now=Date.now(),loaded=hydrate(snapshot(s,defaults,null,now),now).state;
  spend(loaded,13,'Training');
  for(let i=1;i<1800;i++)step(loaded);
  assert.deepEqual(loaded.club.report.spending,{Equipment:23,Training:13});
  assert.equal(loaded.club.report.net,loaded.wallet-100);
});

test('Bakery can set finished goods aside before the display opens without hiding ingredients',()=>{
  const s=createGame();
  Object.assign(s,{paid:5,firstShift:'complete',nextShopper:9999});
  assert.equal(lockedCounter(s,'croissant').id,'pastryShelf');
  for(const item of ['butter','bread','dough','pastry'])assert.equal(lockedCounter(s,item),undefined);
  s.kitchen.returns.croissant=3;
  const restored=hydrate(JSON.parse(JSON.stringify(snapshot(s,defaults,null,0))),0).state;
  step(restored);
  assert.equal(restored.kitchen.returns.croissant,3);
  restored.paid=6;
  assert.equal(lockedCounter(restored,'croissant'),undefined);
  for(let i=0;i<30;i++)step(restored);
  assert.equal(restored.stations.pastryShelf.stock,3);
  assert.equal(restored.kitchen.returns.croissant,0);
  assert.equal(lockedCounter(restored,'cake').pad,12);
});
