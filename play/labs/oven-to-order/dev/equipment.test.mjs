import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,step,improve,freeSpace,useItem} from '../engine.js';
import {claimDaily,daily,defaults,snapshot,hydrate} from '../save.js';
import {productionLines} from '../panels.js';

test('station levels respect desk, pad, budget, stale clicks and independent shelves',()=>{
  const s=createGame();
  s.wallet=95;
  assert.equal(improve(s,'shelf',0),false);
  s.paid=4;
  assert.equal(improve(s,'cakeShelf',0),false);
  const shelf=s.stations.shelf;
  shelf.stock=3;
  assert.ok(improve(s,'shelf',0));
  assert.equal(improve(s,'shelf',0),false);
  assert.equal(freeSpace(shelf,'bread'),13);
  assert.ok(improve(s,'shelf',1));
  assert.equal(s.wallet,0);
  assert.equal(improve(s,'oven',0),false);
  assert.equal(productionLines(s)[0].capacity,32);
  shelf.stock=19;
  const save=snapshot(s,defaults);
  save.game.stations.shelf.level=99;
  delete save.game.stations.shelf2.level;
  const {stations}=hydrate(save).state;
  assert.equal(stations.shelf.stock,19);
  assert.equal(stations.shelf.capacity,20);
  assert.equal(stations.shelf2.capacity,12);
  s.wallet=999;
  assert.equal(improve(s,'shelf',2),false);
});

test('oven improvements preserve current work and apply to the next batch only',()=>{
  const s=createGame();
  s.paid=4;
  s.wallet=125;
  const oven=s.stations.oven;
  oven.inputs.dough=2;
  step(s);
  const first=oven.cycleAt;
  assert.ok(improve(s,'oven',0));
  assert.ok(improve(s,'oven',1));
  assert.equal(oven.cycleAt,first);
  while (s.elapsed<first) step(s);
  assert.equal(oven.ready.length,1);
  assert.ok(Math.abs(oven.cycleAt-s.elapsed-.94/1.1)<1e-6);
  assert.equal(s.stations.oven2.level,0);
});

test('daily choices and carrier snacks survive restore and freeze while away',()=>{
  const s=createGame(), now=Date.now(), order=daily(s,now);
  order.progress=order.count;
  assert.ok(claimDaily(s,now,'snack'));
  assert.equal(claimDaily(s,now,'house'),false);
  assert.equal(useItem(s,'snack'),false);
  s.paid=7;
  assert.ok(useItem(s,'snack'));
  step(s);
  const resumed=hydrate(snapshot(s,defaults,null,now),now+30000).state;
  assert.equal(resumed.boost.left,1799);
  assert.equal(resumed.items.snack,0);
  for(let i=0;i<1799;i++) step(resumed);
  assert.equal(resumed.boost,null);
});

test('open house requires stock and yields to rushes without spending time',()=>{
  const s=createGame();
  s.items.house=2;
  assert.equal(useItem(s,'house'),false);
  s.stations.shelf.stock=3;
  assert.ok(useItem(s,'house'));
  assert.equal(useItem(s,'house'),false);
  assert.equal(s.items.house,1);
  s.rushUntil=2;
  step(s);
  assert.equal(s.boost.left,1350);
  s.rushUntil=0;
  step(s);
  assert.equal(s.boost.left,1349);
  const depot=createGame(12,false,'depot');
  const order=daily(depot,Date.now());
  order.progress=order.count;
  assert.equal(claimDaily(depot,Date.now(),'house'),false);
  depot.items.snack=2;
  assert.equal(claimDaily(depot,Date.now(),'snack'),false);
  assert.ok(claimDaily(depot,Date.now()));
});

test('missing bread wins only in automatic crew mode after construction',async()=>{
  const {assignTask}=await import('../engine.js');
  const s=createGame();
  s.paid=19;
  s.service.proof=['croissant','cake'];
  s.stations.oven.ready=['bread'];
  s.stations.decorator.ready=['cake'];
  assert.equal(assignTask(s,'bake').item,'bread');
  s.service.focus={key:'cake',left:3};
  assert.equal(assignTask(s,'bake').item,'cake');
  s.service.focus=null;
  s.stars=2;
  assert.equal(assignTask(s,'bake').item,'cake');
});
