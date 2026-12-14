import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,step,activeStation,toastStand} from '../engine.js';
import {shops,approach} from '../data/shops.js';
import {aisles,clear} from '../aisles.js';
import {queueInfo,recipeStep} from '../floor.js';
import {inviteGuest,finishAction,saleValue,menuFor} from '../finishes.js';
import {campaign,campaignCost,equip,styles} from '../workshop.js';
import {updateShift,invite,accept} from '../shift.js';
import {snapshot,hydrate,defaults} from '../save.js';
const reload=s=>hydrate(JSON.parse(JSON.stringify(snapshot(s,defaults,null,0))),0).state;
function shift(id='diner'){
  const s=createGame(15,false,id);
  Object.assign(s,{paid:16,stars:1,wallet:50000,nextShopper:999,firstShift:'complete'});
  return s;
}
for(const shop of [shops.bakery,shops.diner])test(shop.id+' shopper paths clear every built fixture at each stage',()=>{
  const s=shift(shop.id);
  for(s.paid=0;s.paid<=shop.pads.length;s.paid++){
    const active=Object.values(s.stations).filter(t=>activeStation(s,t));
    const toast=s.paid>=2&&shop.id==='bakery'?toastStand:null;
    const {boxes,nearest,route}=aisles(s,active,toast);
    const stops=[shop.door,...active.filter(t=>t.sells).map(approach)];
    if(toast)stops.push(approach(toast));
    for(const till of s.paid>=shop.lanePad?[shop.cash,shop.cash2]:[shop.cash])stops.push({x:till.x,z:till.z+.8});
    for(const a of stops)for(const b of stops){
      let previous=nearest(a);
      const points=route(previous,nearest(b));
      assert.ok(points.length,'unreachable at '+s.paid);
      for(const point of points){
        assert.ok(clear(previous,point,boxes));
        previous=point;
      }
    }
  }
});
test('one output per cycle and an incomplete burger never counts twice',()=>{
  const s=shift(),t=s.stations.assembly;
  s.paid=5; // Before the runner starts collecting finished burgers.
  Object.assign(t.inputs,{patty:6,bun:2});
  step(s);
  assert.equal(queueInfo(s,t).count,1);
  for(let i=0;i<62;i++)step(s);
  assert.equal(t.ready.length,2);
  assert.equal(t.inputs.patty,4);
  assert.equal(t.baking,null);
  t.ready=[];
  assert.equal(recipeStep(s,'burger')[2].id,'bun');
  t.inputs.bun=1;
  assert.equal(recipeStep(s,'burger')[2].id,'assembly');
});
test('decor survives reload, swaps free, respects build locks and campaign charges once',()=>{
  for(const id of Object.keys(shops)){
    let s=shift(id);
    const start=s.wallet;
    const cost=styles(s).find(v=>v.id==='tileA').cost;
    assert.ok(equip(s,'tileA'));s=reload(s);
    assert.ok(equip(s,null,'floor'));assert.ok(equip(s,'tileA'));
    assert.equal(s.wallet,start-cost);
    assert.equal(s.club.look.floor,'tileA');
    assert.ok(campaign(s));assert.ok(!campaign(s));
    s=reload(s);assert.equal(s.wallet,start-cost-campaignCost(s));
    assert.equal(s.club.promotion,2700);
    step(s);assert.equal(s.club.promotion,2699);
    s.paid=1;assert.ok(!equip(s,'sceneB'));
  }
});
test('VIP orders survive reload, pay once and expiry retains the normal dish',()=>{
  for(const id of ['bakery','diner']){
    for(const expire of [false,true]){
      let s=shift(id);s.cards=[id==='bakery'?'swirl':'salt'];
      assert.ok(inviteGuest(s));assert.ok(!invite(s,'office'));
      const r=menuFor(s).find(t=>t.id===s.club.vip);
      Object.assign(s.player,{item:r.base,count:1});
      assert.ok(finishAction(s,'start',r.id,6));
      s=reload(s);assert.equal(s.club.vip,r.id);
      if(expire)s.club.visitLeft=1;
      for(let i=0;i<r.seconds*30;i++)step(s);
      const amount=saleValue(s,r),before=s.wallet;
      assert.ok(finishAction(s,'sell',r.id,6));
      assert.ok(!finishAction(s,'sell',r.id,6));
      assert.equal(s.wallet,before+amount);
      assert.equal(s.club.stamps.length,expire?0:1);
      assert.equal(s.club.vip,null);
    }
  }
});
test('contract final tick, double sale, expiration and failed acceptance',()=>{
  const s=shift();assert.ok(invite(s,'office'));
  s.kitchen.challenge={};assert.ok(!accept(s,'office'));assert.ok(s.club.offer);
  s.kitchen.challenge=null;assert.ok(accept(s,'office'));
  const c=s.club;c.contract.end=c.clock+1;
  s.events=Array(2).fill({kind:'register_bell',amount:24,item:'popcorn',units:3});
  updateShift(s,[]);
  assert.equal(s.events.filter(e=>e.kind==='reward').length,1);
  assert.equal(s.wallet,50006);
  assert.ok(invite(s,'office'));assert.ok(accept(s,'office'));c.contract.end=c.clock+1;
  s.events=[];updateShift(s,[]);assert.equal(s.events[0].kind,'expired');assert.equal(s.wallet,50006);
});
