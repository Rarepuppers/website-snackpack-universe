import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,step,toastBread,hireJunior,toastStand} from '../engine.js';
import {approach,bakery} from '../data/shops.js';
import {defaults,hydrate,snapshot} from '../save.js';

const restore=(s,t=0)=>hydrate(JSON.parse(JSON.stringify(snapshot(s,defaults,null,0))),t).state;
function shift(paid=3) {
  const s=createGame();
  Object.assign(s,{paid,firstShift:'complete',nextShopper:10000,wallet:100});
  return s;
}
function run(s,n) {for (let i=0;i<n;i++) step(s);}
function shopper(s,id,st,quantity=1) {
  const p={id,quantity,...approach(st),item:null,count:0,phase:'enter',since:s.elapsed,browse:st.id};
  s.shoppers.push(p);
  return p;
}

test('toaster reserves one loaf per slot and keeps a full basket intact',()=>{
  let s=shift(1);
  Object.assign(s.player,{item:'bread',count:4});
  assert.equal(toastBread(s),false);
  s.paid=2;
  assert.ok(toastBread(s));
  assert.ok(toastBread(s));
  assert.equal(toastBread(s),false);
  run(s,59);
  s=restore(s);
  assert.equal(s.toaster.left,1);
  run(s,61);
  assert.equal(s.toaster.stock,2);
  assert.ok(toastBread(s));
  assert.ok(toastBread(s));
  run(s,120);
  Object.assign(s.player,{item:'bread',count:1});
  assert.equal(toastBread(s),false);
  assert.equal(s.player.count,1);
  assert.equal(s.toaster.stock,4);
  shopper(s,0,toastStand);
  run(s,250);
  assert.equal(s.tills[0],8);
  assert.equal(s.toaster.stock,3);
});
test('junior only runs bread in active play and promotion credits exactly once',()=>{
  let s=shift();
  assert.ok(hireJunior(s));
  assert.equal(hireJunior(s),false);
  assert.equal(s.wallet,80);
  s.stations.oven.ready=['bread','bread'];
  s=restore(s,30000);
  assert.equal(s.stations.oven.ready.length,2);
  run(s,235);
  assert.equal(s.stations.shelf.stock+s.stations.shelf2.stock,1);
  s.paid=5;
  s.wallet=450;
  Object.assign(s.player,{x:bakery.pads[5].x,z:bakery.pads[5].z});
  run(s,48);
  assert.equal(s.paid,6);
  assert.equal(s.padSpend,20);
  s=restore(s);
  assert.equal(s.padSpend,20);
  Object.assign(s.player,{x:bakery.pads[6].x,z:bakery.pads[6].z});
  run(s,48);
  assert.equal(s.paid,7);
  assert.equal(s.junior,false);
  assert.equal(s.helpers.length,1);
  assert.equal(hireJunior(s),false);
  assert.ok(s.wallet<.001);
});
test('partial stocker pad prevents duplicate or excessive credit',()=>{
  const s=shift(6);
  s.padSpend=280;
  assert.equal(hireJunior(s),false);
  s.padSpend=100;
  assert.ok(hireJunior(s));
  assert.equal(s.padSpend,120);
  assert.equal(restore(s).padSpend,120);
});
test('two different items generate one receipt with correct quest units across reload',()=>{
  let s=shift(6);
  s.stations.shelf.stock=3;
  s.stations.pastryShelf.stock=2;
  s.menuSold=['bread','croissant'];
  s.mabelOrder={sold:0,claimed:false};
  s.order={key:'2099-12-31',item:'croissant',progress:0};
  shopper(s,4,s.stations.shelf,3);
  run(s,10);
  assert.equal(s.shoppers[0].phase,'extra');
  s=restore(s);
  run(s,300);
  assert.equal(s.stations.shelf.stock,1);
  assert.equal(s.stations.pastryShelf.stock,1);
  assert.equal(s.sales.length,1);
  assert.equal(s.sold,3);
  assert.equal(s.wallet,126);
  assert.equal(s.order.progress,1);
  assert.equal(s.mabelOrder.sold,2);
});
test('the last loaf belongs to one shopper and empty displays time out once',()=>{
  const s=shift(6);
  s.stations.shelf.stock=1;
  shopper(s,0,s.stations.shelf);
  const other=shopper(s,1,s.stations.shelf);
  run(s,80);
  assert.equal(other.browse,'pastryShelf');
  run(s,900);
  assert.equal(s.sold,1);
  assert.equal(s.shoppers.length,0);
  assert.equal(Object.values(s.lost).reduce((n,v)=>n+v,0),1);
});
test('a missing second item sends the first to checkout instead of losing it',()=>{
  const s=shift(6);
  s.menuSold=['bread','croissant'];
  s.stations.shelf.stock=1;
  s.stations.pastryShelf.stock=2;
  shopper(s,4,s.stations.shelf,2);
  run(s,5);
  s.stations.pastryShelf.stock=0;
  run(s,200);
  assert.equal(s.revenue,5);
  assert.equal(s.sold,1);
});
