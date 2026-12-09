import assert from 'node:assert/strict';
import { approach, shops } from '../data/shops.js';
import { createGame, step } from '../engine.js';
import { createBot } from './bot.js';

for (const shopId of ['diner','depot']) {
  const state=createGame(12,false,shopId);
  const control=createBot('focused');
  for (let tick=0;tick<20*60*30 && state.paid<6;tick+=1) step(state,control(state));
  assert.equal(state.paid,6,shopId+' opening');
  assert.ok(state.firstSale && state.firstSale<80,shopId+' first sale or dispatch');
  assert.ok(state.helpers.length>=1,shopId+' helper hand-off');
  if (shopId==='depot') {
    assert.ok(state.dispatches>0);
    assert.ok(state.batches>=3);
  }
  console.log(shopId, {firstSale:state.firstSale, lastPad:state.elapsed,dispatches:state.dispatches,batches:state.batches});
}

const diner=createGame(12,false,'diner');
diner.paid=3;
diner.player.item='patty';
diner.player.count=2;
const buns=diner.stations.bun;
Object.assign(diner.player,approach(buns));
step(diner);
assert.deepEqual(diner.player.pouch,{item:'bun',count:1});
Object.assign(diner.player,approach(diner.stations.assembly));
for (let tick=0;tick<60;tick+=1) step(diner);
assert.ok(diner.stations.assembly.ready.includes('burger') || diner.player.item==='burger');
assert.equal(diner.player.pouch,null);

const depot=createGame(12,false,'depot');
depot.player.item='wrapped_pallet';
depot.player.count=1;
Object.assign(depot.player,approach(depot.stations.dock));
for(let i=0;i<200;i+=1) step(depot);
assert.equal(depot.dispatches,1);
assert.equal(depot.tills[0],shops.depot.prices.wrapped_pallet);
console.log('Two-item tray and timed dispatch checked using normal station interaction');

const selectedBuns=createGame(12,false,'diner');
selectedBuns.paid=3;
selectedBuns.player.item='patty';
selectedBuns.player.count=1;
const bunTarget={point:approach(selectedBuns.stations.bun),stationId:'bun'};
const trayBefore={item:'patty',count:1,pouch:undefined};
for (const near of [approach(selectedBuns.stations.patty),shops.diner.bin]) {
  Object.assign(selectedBuns.player,near);
  step(selectedBuns,undefined,false,bunTarget);
  const {item,count,pouch}=selectedBuns.player;
  assert.deepEqual({item,count,pouch},trayBefore,'tap route ignores intermediate station or bin');
}
Object.assign(selectedBuns.player,bunTarget.point);
step(selectedBuns,undefined,false,bunTarget);
assert.deepEqual(selectedBuns.player.pouch,{item:'bun',count:1},'tapped station transfers');

const manualRoute=createGame(12,false,'diner');
manualRoute.paid=3;
Object.assign(manualRoute.player,{item:'patty',count:1},approach(manualRoute.stations.patty));
step(manualRoute);
assert.deepEqual(manualRoute.player.pouch,{item:'patty_raw',count:1},'manual steering retains proximity transfers');
console.log('Tapped ingredient and bin intent verified alongside manual proximity behavior.');
