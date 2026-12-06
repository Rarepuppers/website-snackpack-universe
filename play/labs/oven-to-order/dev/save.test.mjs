import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, step } from '../engine.js';
import { claimDaily, daily, dayKey, decode, defaults, hydrate, snapshot } from '../save.js';

const date=new Date(2026,11,7,23,58).getTime();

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
  const v0={version:0,state:previous.game,savedAt:date,settings:previous.settings};
  const restored=hydrate(decode(JSON.stringify(v0)),date);
  assert.equal(restored.state.paid,5);
  assert.equal(restored.state.wallet,125);
  assert.equal(restored.state.stations.pastry.inputs.dough,2);
  assert.equal(restored.state.player.count,3);
  assert.equal(restored.state.firstPickup,.4);
  assert.equal(restored.settings.bigText,true);
  assert.equal(decode('corrupt'),null);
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
