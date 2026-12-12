import assert from 'node:assert/strict';
import { test } from 'node:test';
import { approach, bakery } from '../data/shops.js';
import { acceptMabelOrder, claimMabelOrder, createGame, step } from '../engine.js';
import { claimDaily, daily, dayKey, decode, defaults, hydrate, snapshot } from '../save.js';

const date=new Date(2026,11,7,23,58).getTime();

test('First shift completes on cash collection and keeps its result after a restart',()=>{
  const state=createGame();
  state.tick=300;
  state.nextShopper=100;
  state.breadLesson=['flour','dough','bake','stock'];
  state.shoppers=[{id:1,item:'bread',count:1,phase:'checkout',lane:0,since:8,
    x:bakery.cash.x,z:bakery.cash.z+.8}];
  step(state);
  assert.equal(state.firstShift,'active');
  assert.equal(state.tills[0],5);
  assert.equal(state.breadLesson.includes('sale'),true);
  const resumed=hydrate(snapshot(state,defaults,null,date),date).state;
  Object.assign(resumed.player,bakery.cash);
  step(resumed,undefined,false,{point:bakery.cash});
  assert.equal(resumed.wallet,5);
  assert.equal(resumed.firstShift,'complete');
  assert.equal(hydrate(snapshot(resumed,defaults,null,date),date).state.firstShift,'complete');
});

test('Mabel’s request counts only post-acceptance live sales and can be claimed once',()=>{
  const state=createGame();
  state.paid=3;
  state.firstShift='skipped';
  state.tick=300;
  state.nextShopper=100;
  const sale=(id,count)=>({id,item:'bread',count,phase:'checkout',lane:0,since:8,
    x:bakery.cash.x,z:bakery.cash.z+.8});
  state.shoppers=[sale(1,3)];
  step(state);
  assert.equal(acceptMabelOrder(state),true);
  assert.equal(acceptMabelOrder(state),false);
  state.shoppers=[sale(2,3)];
  step(state,undefined,true);
  assert.equal(state.mabelOrder.sold,0);
  state.shoppers=[sale(3,3)];
  step(state);
  assert.equal(claimMabelOrder(state),false);
  const resumed=hydrate(snapshot(state,defaults,null,date),date-100).state;
  resumed.shoppers=[sale(4,2)];
  step(resumed);
  assert.equal(resumed.mabelOrder.sold,4);
  const wallet=resumed.wallet;
  assert.equal(claimMabelOrder(resumed),true);
  assert.equal(resumed.wallet,wallet);
  assert.equal(claimMabelOrder(hydrate(snapshot(resumed,defaults,null,date),date).state),false);
});

test('local calendar day and idempotent order reward survive reload and rollback',()=>{
  assert.equal(dayKey(date),'2026-12-07');
  const state=createGame();
  const today=daily(state,date);
  today.progress=today.count;
  assert.equal(claimDaily(state,date),true);
  const saved=JSON.parse(JSON.stringify(snapshot(state,defaults,null,date)));
  const resumed=hydrate(saved,date+100).state;
  assert.equal(resumed.wallet,today.reward);
  assert.equal(claimDaily(resumed,date+100),false);
  assert.equal(daily(resumed,date-24*3600000).key,today.key);
  assert.equal(claimDaily(resumed,date-24*3600000),false);
  assert.equal(daily(resumed,date+4*60000).key,'2026-12-08');
  assert.equal(resumed.order.progress,0);
});

test('offline income replays only automated work and applies the four-hour limit once',()=>{
  const manual=createGame();
  manual.stations.shelf.stock=8;
  const untouched=hydrate(snapshot(manual,defaults,null,date),date+500000).state;
  assert.equal(untouched.wallet,0);
  assert.equal(untouched.stations.shelf.stock,8);

  const running=createGame();
  running.paid=3;
  running.stations.shelf.stock=12;
  running.stations.mixer.ready.push('dough');
  const value=snapshot(running,defaults,null,date);
  const elapsed=date+5*3600000;
  const first=hydrate(value,elapsed);
  assert.equal(first.state.elapsed,4*3600);
  assert.equal(first.away,60);
  assert.deepEqual(first.state.stations.mixer.ready,['dough']);
  const stored=snapshot(first.state,first.settings,value,elapsed);
  const second=hydrate(stored,elapsed);
  assert.equal(second.away,0);
  assert.equal(second.state.wallet,first.state.wallet);
  assert.equal(second.state.elapsed,first.state.elapsed);
  const rollback=hydrate(stored,date);
  assert.equal(rollback.away,0);
  assert.equal(snapshot(rollback.state,defaults,stored,date).savedAt,elapsed);
});

test('version zero fixture preserves upgraded stock, progress, carry and preferences',()=>{
  const state=createGame();
  state.paid=5;
  state.wallet=125;
  state.firstPickup=.4;
  state.player.item='butter';
  state.player.count=3;
  state.stations.pastry.inputs.dough=2;
  const previous=snapshot(state,{...defaults,bigText:true},null,date);
  delete previous.game.breadLesson;
  const v0={version:0,state:previous.game,savedAt:date,settings:previous.settings};
  const restored=hydrate(decode(JSON.stringify(v0)),date);
  assert.equal(restored.state.paid,5);
  assert.equal(restored.state.wallet,125);
  assert.equal(restored.state.stations.pastry.inputs.dough,2);
  assert.equal(restored.state.player.count,3);
  assert.equal(restored.state.firstPickup,.4);
  assert.equal(restored.settings.bigText,true);
  assert.equal(restored.state.breadLesson,null);
  assert.equal(decode('corrupt'),null);
});

test('Bread practice tracks successful player actions across reload and excludes away sales',()=>{
  let state=createGame();
  state.paid=3;
  function visit(id) {
    const station=state.stations[id];
    Object.assign(state.player,approach(station),{nextTransfer:0});
    step(state,undefined,false,{stationId:id});
  }
  visit('flour');
  visit('flour');
  visit('oven');
  assert.deepEqual(state.breadLesson,['flour']);

  state=hydrate(snapshot(state,defaults,null,date),date).state;
  Object.assign(state.player,{item:null,count:0});
  state.stations.mixer.ready=['dough'];
  visit('mixer');
  Object.assign(state.player,{item:null,count:0});
  state.stations.oven2.ready=['bread'];
  visit('oven2');
  state.stations.shelf.stock=state.stations.shelf.capacity;
  visit('shelf');
  assert.deepEqual(state.breadLesson,['flour','dough','bake']);
  visit('shelf2');
  assert.deepEqual(state.breadLesson,['flour','dough','bake','stock']);

  const checkout=(id,item)=>({id,item,count:1,phase:'checkout',lane:0,since:state.elapsed-1,
    x:bakery.cash.x,z:bakery.cash.z+.8});
  state.shoppers=[checkout(1,'bread')];
  step(state,undefined,true);
  assert.equal(state.wallet,5);
  assert.equal(state.breadLesson.includes('sale'),false);
  state.shoppers=[checkout(2,'croissant')];
  step(state);
  assert.equal(state.breadLesson.includes('sale'),false);
  state.shoppers=[checkout(3,'bread'),checkout(4,'bread')];
  for(let i=0;i<60;i++) step(state);
  assert.deepEqual(state.breadLesson,['flour','dough','bake','stock','sale']);
});

test('checkout follows lane arrival across a reload and breaks equal arrivals by shopper ID',()=>{
  const state=createGame();
  state.paid=14;
  state.tick=300;
  state.nextShopper=100;
  const shopper=(id,since,count,lane)=>{
    const till=lane ? bakery.cash2 : bakery.cash;
    return {id,since,count,lane,item:'bread',phase:'checkout',x:till.x,z:till.z+.8};
  };
  state.shoppers=[
    shopper(1,9,1,0), shopper(3,8,3,0), shopper(2,8,2,0), shopper(4,8,1,1),
  ];
  const resumed=hydrate(snapshot(state,defaults,null,date),date).state;
  const receipts=step(resumed).filter(event=>event.kind==='register_bell');
  assert.deepEqual(receipts.map(event=>[event.amount,event.automatic]),[[10,true],[5,true]]);
  assert.equal(resumed.shoppers.find(person=>person.id===1).phase,'checkout');
  assert.equal(resumed.shoppers.find(person=>person.id===3).phase,'checkout');
  for (let i=0;i<105;i++) step(resumed);
  assert.equal(resumed.wallet,35);
  assert.equal(resumed.sold,7);
});

test('first successful helper delivery is announced once and survives save',()=>{
  const state=createGame();
  state.paid=7;
  for (let i=0;i<600;i++) assert.equal(step(state,undefined,true).some(event=>event.kind==='crew_delivery'),false);
  const notices=[];
  for (let i=0;i<1500;i++) notices.push(...step(state).filter(event=>event.kind==='crew_delivery'));
  assert.equal(notices.length,1);
  assert.equal(notices[0].worker,'stocker');
  assert.equal(typeof notices[0].station,'string');
  const resumed=hydrate(snapshot(state,defaults,null,date),date).state;
  assert.equal(resumed.helpers[0].announcedDelivery,true);
  for (let i=0;i<300;i++) assert.equal(step(resumed).some(event=>event.kind==='crew_delivery'),false);
});

test('mixed recipes consume the right inputs and the oven keeps all output types',()=>{
  const state=createGame();
  state.paid=12;
  state.stations.pastry.inputs={butter:1};
  for(let i=0;i<60;i++) step(state,undefined,true);
  assert.equal(state.stations.pastry.ready.length,0);
  state.stations.pastry.inputs.dough=1;
  state.stations.oven.inputs={dough:1,pastry:1,batter:1};
  state.stations.decorator.inputs={cake_plain:1};
  for(let i=0;i<200;i++) step(state,undefined,true);
  assert.deepEqual(state.stations.pastry.ready,['pastry']);
  assert.deepEqual(state.stations.oven.ready,['bread','croissant','cake_plain']);
  assert.deepEqual(state.stations.decorator.ready,['cake']);
});

test('G2 saves default to Bakery and parked shop saves keep their own cargo',()=>{
  const bakery=createGame();
  bakery.paid=5;
  bakery.stations.oven.ready=['bread'];
  const previous=snapshot(bakery,defaults,null,date);
  delete previous.game.shopId;
  assert.equal(hydrate(previous,date).state.shopId,'bakery');

  const diner=createGame(12,false,'diner');
  diner.paid=3;
  Object.assign(diner.player,{item:'patty',count:2,pouch:{item:'bun',count:1}});
  const first=snapshot(diner,defaults,{...previous,otherShops:{bakery:previous.game}},date);
  const depot=createGame(12,false,'depot');
  depot.paid=3;
  depot.stations.dock.stock=1;
  depot.stations.dock.cycleAt=4.5;
  const open=snapshot(depot,defaults,{...first,otherShops:{...first.otherShops,diner:first.game}},date);
  const saved=decode(JSON.stringify(open));
  const returned=hydrate(saved,date+12_000).state;
  assert.equal(returned.dispatches,1);
  assert.equal(returned.wallet,88);
  assert.deepEqual(saved.otherShops.diner.player.pouch,{item:'bun',count:1});
  assert.deepEqual(saved.otherShops.bakery.stations.oven.ready,['bread']);
});
