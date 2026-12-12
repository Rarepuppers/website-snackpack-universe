import {test} from 'node:test';
import assert from 'node:assert/strict';
import {approach,shopFor} from '../data/shops.js';
import {acceptMabelOrder,assignTask,buyUpgrade,createGame,step} from '../engine.js';
import {defaults,hydrate,snapshot} from '../save.js';
import {addIngredient,chooseBrief,collectBrief,offers,pauseBrief,ready,serveSpecial,setFocus,specials} from '../service.js';

const now=new Date(2026,11,12,12).getTime();
const resume=s=>hydrate(JSON.parse(JSON.stringify(snapshot(s,defaults,null,now))),now).state;
function shift(id,paid) {
  const s=createGame(12,false,id);
  s.paid=paid ?? shopFor(s).pads.length;
  if (id==='bakery') s.firstShift='complete';
  s.nextShopper=1000;
  s.tick=300;
  s.elapsed=10;
  return s;
}
function deliver(s,id,item) {
  Object.assign(s.player,approach(s.stations[id]),{item,count:1,nextTransfer:0});
  step(s,undefined,false,{stationId:id});
  assert.equal(s.player.count,0);
}
function sell(s,item,special=null,reserve=false,automated=false) {
  const till=shopFor(s).cash;
  s.shoppers=[{id:1,item,count:1,phase:'checkout',lane:0,since:0,x:till.x,z:till.z+.8,special,reserve}];
  step(s,undefined,automated);
}
function send(s,id,n,automated=false) {
  Object.assign(s.stations[id],{stock:n,cycleAt:1});
  step(s,undefined,automated);
}
function claim(s) {
  assert.equal(ready(s),true);
  const saved=resume(s), cash=saved.wallet;
  assert.ok(collectBrief(saved));
  assert.equal(saved.wallet,cash);
  const after=resume(saved);
  assert.equal(collectBrief(after),false);
  assert.equal(chooseBrief(after,after.service.claimed[0]),false);
}

test('Bakery visitor and Mabel pilot cannot run together or bypass tutorial',()=>{
  const s=shift('bakery',6);
  s.firstShift='active';
  assert.equal(chooseBrief(s,'fold'),false);
  s.firstShift='skipped';
  assert.equal(chooseBrief(s,'picnic'),false);
  assert.ok(chooseBrief(s,'fold'));
  assert.equal(acceptMabelOrder(s),false);
  assert.equal(chooseBrief(s,'fold'),false);
  const pilot=shift('bakery',6);
  assert.ok(acceptMabelOrder(pilot));
  assert.equal(chooseBrief(pilot,'fold'),false);
});

test('fold lesson needs personal delivery of both inputs before stocking',()=>{
  const s=shift('bakery',6);
  chooseBrief(s,'fold');
  deliver(s,'pastryShelf','croissant');
  sell(s,'croissant');
  deliver(s,'pastry','butter');
  deliver(s,'pastry','dough');
  assert.equal(ready(s),false);
  const saved=resume(s);
  deliver(saved,'pastryShelf','croissant');
  claim(saved);
});

test('picnic sales are active only, no free progress from offline simulation',()=>{
  const s=shift('bakery',13);
  chooseBrief(s,'picnic');
  sell(s,'bread',null,false,true);
  for (const item of ['bread','croissant','croissant']) sell(s,item);
  assert.equal(ready(s),false);
  sell(s,'bread');
  claim(s);
});

test('café needs a personally stocked cake and bread left at pickup',()=>{
  const s=shift('bakery',16);
  chooseBrief(s,'cafe');
  sell(s,'cake');
  sell(s,'bread',null,true);
  assert.equal(ready(s),false);
  deliver(s,'cakeShelf','cake');
  sell(s,'bread');
  assert.equal(ready(s),false);
  sell(s,'bread',null,true);
  claim(s);
});

test('Diner tickets distinguish a sale, a substitution and a window or critic meal',()=>{
  const combo=shift('diner',11);
  chooseBrief(combo,'combo');
  sell(combo,'burger');
  sell(combo,'meal');
  claim(combo);
  const critic=shift('diner');
  chooseBrief(critic,'critic');
  sell(critic,'fries','critic');
  sell(critic,'meal','driveThru');
  assert.equal(ready(critic),false);
  sell(critic,'meal','critic');
  claim(critic);
  const courier=shift('diner',15);
  chooseBrief(courier,'courier');
  deliver(courier,'shakeShelf','shake');
  deliver(courier,'shakeShelf','shake');
  sell(courier,'meal','critic');
  assert.equal(ready(courier),false);
  sell(courier,'meal','driveThru');
  claim(courier);
});

test('pallet recipes require matching lots and distinguish freight at consumption',()=>{
  const s=shift('depot',5);
  chooseBrief(s,'sort');
  const inputs=s.stations.pallet.inputs;
  Object.assign(inputs,{sorted_bakery:2,sorted_popcorn:1});
  step(s);
  assert.deepEqual(s.service.counts,{});
  inputs.sorted_bakery++;
  step(s);
  assert.equal(s.service.counts.sorted_bakery,1);
  inputs.sorted_popcorn+=2;
  for (let i=0;i<38;i++) step(s);
  claim(s);
});

test('one double load and two distinct docks are separate achievements',()=>{
  const lift=shift('depot',14);
  chooseBrief(lift,'lift');
  send(lift,'dock',1);
  send(lift,'dock2',1);
  assert.equal(ready(lift),false);
  send(lift,'dock',2);
  assert.equal(lift.wallet,4*88+28);
  claim(lift);
  const convoy=shift('depot',22);
  chooseBrief(convoy,'convoy');
  send(convoy,'dock',1);
  send(convoy,'dock',1);
  send(convoy,'dock2',1,true);
  assert.equal(ready(convoy),false);
  send(convoy,'dock2',1);
  claim(convoy);
});

for (const [id,menu] of Object.entries(specials)) for (const recipe of menu) {
  test(recipe.title+' uses real ingredients, persists deposits and pays only once',()=>{
    let s=shift(id,recipe.pad-1);
    assert.ok(!offers(s).includes(recipe));
    s.paid++;
    assert.equal(serveSpecial(s,recipe.id),false);
    for (const [item,n] of Object.entries(recipe.needs)) {
      assert.equal(addIngredient(s,recipe.id,item),false);
      Object.assign(s.player,{item,count:n+1});
      assert.ok(addIngredient(s,recipe.id,item));
      assert.equal(s.player.count,1);
      assert.equal(addIngredient(s,recipe.id,item),false);
      s=resume(s);
    }
    assert.ok(serveSpecial(s,recipe.id));
    assert.equal(s.wallet,recipe.value);
    assert.equal(s.revenue,recipe.value);
    assert.equal(s.sales.length,1);
    s=resume(s);
    assert.equal(serveSpecial(s,recipe.id),false);
    assert.equal(s.service.served[recipe.id],1);
  });
}

test('two-slot tray promotes the remaining item after a counter deposit',()=>{
  const s=shift('diner');
  Object.assign(s.player,{item:'shake',count:1,pouch:{item:'popcorn',count:2}});
  assert.ok(addIngredient(s,'float','shake'));
  assert.equal(s.player.item,'popcorn');
  assert.equal(s.player.pouch,null);
  assert.ok(addIngredient(s,'float','popcorn'));
  assert.equal(s.player.count,1);
});

test('income and service can be earned in either order and old stars survive',()=>{
  const s=shift('bakery');
  s.sales=[{price:9999,at:10}];
  step(s);
  assert.equal(s.stars,1);
  s.incomeTargetSince=s.elapsed-60;
  step(s);
  assert.ok(s.service.income);
  for (const item of ['bread','cake','croissant']) sell(s,item);
  assert.equal(s.stars,3);
  const other=shift('depot');
  send(other,'dock',2,true);
  assert.equal(other.stars,1);
  send(other,'dock',2);
  assert.equal(other.stars,2);
  const legacy=snapshot(other,defaults,null,now);
  delete legacy.game.service;
  const restored=hydrate(legacy,now).state;
  assert.equal(restored.stars,2);
  restored.sales.push({price:3000,at:10});
  restored.incomeTargetSince=restored.elapsed-60;
  step(restored);
  assert.equal(restored.stars,3);
});

test('crew priority ends after three matching assignments and magnet is retired without deleting prior levels',()=>{
  const s=shift('bakery');
  s.wallet=500;
  s.upgrades.magnet=2;
  assert.equal(buyUpgrade(s,'magnet'),false);
  assert.equal(resume(s).upgrades.magnet,2);
  assert.equal(setFocus(s,'meal'),false);
  assert.ok(setFocus(s,'bread'));
  assert.equal(assignTask(s,'stock').item,'flour');
  for (let i=0;i<1800 && s.service.focus;i++) step(s);
  assert.equal(s.service.focus,null);
});

test('receipt counts pallets separately from dispatches, including zero income',()=>{
  const s=shift('depot',3);
  s.stations.dock.stock=2;
  const returned=hydrate(snapshot(s,defaults,null,now),now+60000);
  assert.equal(returned.away,204);
  assert.deepEqual(returned.receipt,{seconds:60,units:2,trucks:1});
  const again=hydrate(snapshot(returned.state,defaults,null,now+60000),now+120000);
  assert.equal(again.away,0);
  assert.deepEqual(again.receipt,{seconds:60,units:0,trucks:0});
});

test('paused visitor keeps their counters through another request and reload',()=>{
  const s=shift('bakery');
  chooseBrief(s,'picnic');
  sell(s,'bread');
  assert.ok(pauseBrief(s));
  assert.ok(chooseBrief(s,'fold'));
  sell(s,'bread');
  const saved=resume(s);
  assert.ok(pauseBrief(saved));
  assert.ok(chooseBrief(saved,'picnic'));
  assert.equal(saved.service.counts.bread,1);
});
