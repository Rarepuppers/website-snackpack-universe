import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, train, interrupt, assistStats, trayCount, capacity } from '../engine.js';
import { finishes, finishAction, premium } from '../finishes.js';
import { defaults, hydrate, snapshot } from '../save.js';
import { bakery } from '../data/shops.js';
import { earned } from '../data/rewards.js';

function shift(id='bakery',paid=7) {
  const s=createGame(12,false,id);
  s.firstShift='complete';
  s.paid=paid;
  return s;
}
const advance=(s,n)=>{for(let i=0;i<n;i++) step(s);};
const reload=(s,away=0)=>hydrate(snapshot(s,defaults,null,0),away).state;
const load=(s,item,count=1)=>Object.assign(s.player,{item,count});

test('single stocker can sell without the avatar, including away',()=>{
  const s=shift();
  advance(s,3600);
  assert.ok(s.sold>0);
  assert.equal(s.auto,false);
  assert.ok(reload(s,120000).sold>s.sold);
});
test('training, exact delays, cancellation, retained stack and away reset',()=>{
  const s=shift();
  s.assistEnabled=true;
  s.wallet=900;
  for (let i=0;i<=4;i++) {
    advance(s,assistStats(i).delay*30-1);
    assert.equal(s.auto,false);
    step(s);
    assert.equal(s.auto,true);
    assert.equal(reload(s,60000).idle,0);
    load(s,'bread',2);
    step(s,{x:1,z:0});
    assert.equal(s.auto,false);
    assert.equal(s.route,null);
    assert.equal(trayCount(s.player),2);
    assert.equal(train(s,i),i<4);
    assert.equal(train(s,i),false);
    assert.equal(reload(s).training,s.training);
  }
  assert.equal(s.training,4);
});
test('assist never buys builds, discards, advances visitor tasks or interrupts a route',()=>{
  const s=shift();
  s.assistEnabled=true;
  s.wallet=1000;
  const target={arrived:false,stationId:'none'};
  for (let i=0;i<1900;i++) step(s,undefined,false,target);
  assert.equal(s.idle,0);
  s.idle=1799;
  s.service.active='fold';
  advance(s,3600);
  assert.equal(s.paid,7);
  assert.equal(s.padSpend,0);
  assert.deepEqual(s.service.counts,{});
  interrupt(s);
  assert.equal(s.route,null);
});
for (const r of finishes) test(r.name+' reserves one base, pauses away and pays only once',()=>{
  let s=shift(r.shop,r.pad-1);
  load(s,r.base,2);
  const act=action=>finishAction(s,action,r.id,capacity(s));
  assert.equal(act('start'),false);
  s.paid++;
  assert.ok(act('start'));
  assert.equal(s.player.count,1);
  assert.equal(act('start'),false);
  advance(s,r.seconds*30-1);
  assert.equal(act('sell'),false);
  s=reload(s,60000);
  assert.equal(s.finish.left,1);
  step(s);
  const before=s.wallet, progress=s.order.progress;
  assert.ok(act('sell'));
  assert.equal(s.wallet,before+premium(s,r));
  assert.equal(s.order.progress,progress);
  s=reload(s);
  assert.deepEqual(s.cards,[r.id]);
  assert.equal(act('sell'),false);
});
test('full trays park a cancelled item and preserve the other slot',()=>{
  let s=shift('diner',15);
  load(s,'burger',capacity(s)-1);
  s.player.pouch={item:'shake',count:1};
  const act=a=>finishAction(s,a,'split',capacity(s));
  assert.ok(act('start'));
  s.player.count++;
  assert.ok(act('cancel'));
  s=reload(s);
  advance(s,100);
  assert.ok(s.finish.returning);
  assert.equal(act('sell'),false);
  s.player.count--;
  assert.ok(act('cancel'));
  assert.equal(s.player.pouch.item,'shake');
  assert.equal(s.finish,null);
  assert.equal(trayCount(s.player),capacity(s));
});
test('three distinct Bakery cards earn the apron',()=>{
  const s=shift('bakery',12);
  for (const r of finishes.filter(r=>r.shop==='bakery')) {
    load(s,r.base);
    assert.ok(finishAction(s,'start',r.id,6));
    advance(s,30*r.seconds);
    assert.ok(finishAction(s,'sell',r.id,6));
  }
  assert.ok(earned('berry_apron',()=>reload(s)));
});

test('stopping over the bin or a build pad cannot discard or spend on the next tick',()=>{
  const s=shift();
  load(s,'bread',2);
  s.wallet=999;
  for (const point of [bakery.bin,bakery.pads[7]]) {
    Object.assign(s.player,{x:point.x,z:point.z});
    s.auto=true;
    interrupt(s);
    step(s);
    assert.equal(s.padSpend,0);
    assert.equal(s.player.count,2);
  }
});
