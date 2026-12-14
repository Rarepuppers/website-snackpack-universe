import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,improve,step} from '../engine.js';
import {snapshot,hydrate,defaults} from '../save.js';
import {shops} from '../data/shops.js';
import {styles} from '../workshop.js';
import {menu,stock,outlets,buyLocal,quote,startJob,resolveJob,sellCup,kitchenStep,take,cups,manager} from '../kitchen.js';

const now=Date.UTC(2026,11,14);
function venue(id='bakery'){
  const s=createGame(12,false,id);
  Object.assign(s,{paid:shops[id].pads.length,wallet:50000,stars:3,nextShopper:9999,firstShift:'complete'});
  s.menuSold=Object.keys(shops[id].prices);
  return s;
}
const restore=(s,ms=0)=>hydrate(snapshot(s,defaults,null,now),now+ms).state;
const finish=s=>{while(s.kitchen.job?.left)kitchenStep(s);};
for(const id of Object.keys(shops)){
  for(const r of menu(venue(id)))test(id+' • '+r.name+' atomic stock, handoff, cancellation and reload',()=>{
    const s=venue(id);
    for(const [item,n] of Object.entries(r.needs)){
      if(item==='latte'){s.kitchen.cups=n;s.kitchen.book.latte=1;}
      else outlets(s,item)[0].stock=n;
    }
    if(Object.keys(r.needs).length)assert.ok(!startJob(s,r.id,0));
    assert.ok(startJob(s,r.id,0,true));
    assert.ok(!startJob(s,r.id,0,true));
    for(const key of Object.keys(r.needs))assert.equal(stock(s,key),0);
    const cancelled=restore(s);
    assert.ok(resolveJob(cancelled,1,'cancel'));
    assert.ok(!resolveJob(cancelled,1,'cancel'));
    for(const [item,n] of Object.entries(r.needs))assert.equal(stock(cancelled,item),n);
    assert.ok(!startJob(cancelled,r.id,0,true));
    assert.ok(!resolveJob(s,1,'serve'));
    assert.ok(resolveJob(s,1,'help'));
    assert.ok(!resolveJob(s,1,'help'));
    const current=restore(s);
    finish(current);
    assert.ok(resolveJob(current,1,'serve'));
    assert.equal(current.wallet,s.wallet+quote(s,r));
    assert.equal(current.kitchen.book[r.id],(s.kitchen.book[r.id]||0)+1);
    assert.ok(!resolveJob(restore(current),1,'serve'));
  });
  test(id+' • extensions, upgrades and research charge once and survive reload',()=>{
    const s=venue(id);
    assert.ok(buyLocal(s,'expanded'));
    assert.ok(!buyLocal(s,'expanded'));
    assert.ok(buyLocal(s,'research'));
    assert.ok(!buyLocal(s,'research'));
    const key={bakery:'shelf',diner:'driveThru',depot:'dock'}[id];
    assert.ok(improve(s,key,0));assert.ok(!improve(s,key,0));
    assert.ok(improve(s,key,1));assert.ok(!improve(s,key,2));
    const cap={bakery:20,diner:20,depot:6}[id];
    s.stations[key].stock=cap;
    const copy=restore(restore(s));
    assert.equal(copy.stations[key].capacity,cap);
    assert.equal(copy.stations[key].stock,cap);
    assert.equal(copy.wallet,s.wallet);
  });
}
test('latte storage is bounded and held cup can only sell once',()=>{
  const s=venue();
  assert.equal(cups(s),2);
  assert.ok(buyLocal(s,'bar',0));assert.ok(!buyLocal(s,'bar',0));
  assert.ok(buyLocal(s,'expanded'));assert.equal(cups(s),4);
  for(let i=0;i<5;i++){
    assert.ok(startJob(s,'latte',i));finish(s);
    assert.equal(resolveJob(s,i+1,'hold'),i<4);
  }
  for(let i=0;i<4;i++){
    assert.ok(sellCup(s));assert.ok(!sellCup(s));
    while(s.kitchen.arrival)kitchenStep(s);
  }
  assert.ok(!sellCup(s));assert.equal(s.kitchen.book.latte,4);
});
test('returned goods wait for shelf space and cannot be minted on reload',()=>{
  const s=venue();
  s.player.item='bread';s.player.count=1;
  assert.ok(startJob(s,'banana',0,true));
  for(const t of outlets(s,'bread'))t.stock=t.capacity;
  assert.ok(resolveJob(s,1,'cancel'));
  const x=restore(s);
  assert.equal(x.kitchen.returns.bread,1);
  assert.equal(stock(x,'bread'),25);
  x.stations.shelf.stock--;
  for(let i=0;i<30;i++)kitchenStep(x);
  assert.equal(x.kitchen.returns.bread,0);
  assert.equal(stock(x,'bread'),24);
});
test('ordinary sales, special orders and timed or practice challenges settle independently',()=>{
  const s=venue();
  assert.ok(take(s,'small',false,now));assert.ok(!take(s,'birthday',true,now));
  s.events=[{kind:'register_bell',item:'bread',units:3,exclusive:true}];kitchenStep(s);
  assert.equal(s.wallet,50000);
  s.events[0].exclusive=false;kitchenStep(s);kitchenStep(s);
  assert.equal(s.wallet,50002);assert.equal(s.kitchen.challenge,null);
  assert.ok(take(s,'small',true,now));kitchenStep(s);assert.equal(s.wallet,50002);
  s.events=[];assert.ok(take(s,'birthday',false,now));
  for(let i=0;i<3600;i++)kitchenStep(s);
  assert.equal(s.kitchen.challenge,null);assert.ok(!s.kitchen.medals.birthday);
});
test('weekly claim uses the original week and cannot be repeated after rollback',()=>{
  const s=venue('diner');s.club.plaques=1;
  assert.ok(take(s,'weekly',false,now));
  const x=restore(s);
  const id=Object.keys(x.kitchen.challenge.needs)[0];
  for(const key of Object.keys(menu(x).find(r=>r.id===id).needs))outlets(x,key)[0].stock=4;
  for(let i=0;i<2;i++){while(x.kitchen.arrival)kitchenStep(x);assert.ok(startJob(x,id,i));finish(x);resolveJob(x,i+1,'serve');}
  assert.ok(x.kitchen.medals.weekly);
  assert.ok(!take(x,'weekly',false,now-604800000));
  assert.ok(!take(x,'weekly',false,now));
  assert.ok(take(x,'weekly',false,now+604800000));
});
test('legacy migration, trained delegation and offline replay preserve pending work',()=>{
  const s=venue();
  const old=snapshot(s,defaults,null,now);delete old.game.kitchen;
  const x=hydrate(old,now).state;
  assert.equal(x.paid,19);assert.equal(x.kitchen.serial,0);
  step(x);assert.ok(!manager(x));
  x.kitchen.jobs.stocker=10;assert.ok(manager(x));
  assert.ok(startJob(x,'latte',0,false,true));assert.ok(take(x,'birthday',false,now));
  const y=restore(x,4*3600000);
  assert.equal(y.kitchen.job.left,120);assert.equal(y.kitchen.challenge.spent,0);
  for(let i=0;i<120;i++)step(y);
  assert.equal(y.kitchen.book.latte,1);assert.equal(y.kitchen.job,null);
});
test('full venue saves fit native bridge and malformed fields are bounded',()=>{
  const all={};
  for(const id of Object.keys(shops)){
    const s=venue(id);
    for(let i=0;i<300;i++)step(s);
    for(const r of menu(s))s.kitchen.book[r.id]=99999;
    s.club.owned=styles(s).map(t=>t.id);
    s.kitchen.job={id:'unknown',serial:0,left:-1};s.kitchen.cups=999;
    const x=restore(s);
    assert.ok(!x.kitchen.job);assert.ok(x.kitchen.cups<=cups(x));
    all[id]=snapshot(x,defaults,null,now).game;
  }
  const {bakery:game,...otherShops}=all;
  const raw=JSON.stringify({type:'save',data:{version:1,revision:1,game,otherShops,settings:defaults,savedAt:now}});
  assert.ok(raw.length<180000);assert.equal(JSON.parse(raw).data.otherShops.depot.paid,24);
});
