import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,step,outputSlots,setLevel} from '../engine.js';
import {snapshot,hydrate,defaults} from '../save.js';
import {equip,buildStage,sponsor,deliver,deliveryOptions} from '../workshop.js';
import {accept,startParty,partySale,invite,timedFocus} from '../shift.js';
function shift(shop='bakery') {
  const s=createGame(12,false,shop);
  Object.assign(s,{paid:shop==='bakery'?19:24,wallet:100000,firstShift:'complete',stars:3,nextShopper:1000});
  return s;
}
const reload=(s,t=0)=>hydrate(JSON.parse(JSON.stringify(snapshot(s,defaults,null,0))),t).state;
function run(s,n){while(n--)step(s);}
test('owned styles swap for free and require the correct venue and progress',()=>{
  let s=shift();
  assert.equal(equip(s,'jukebox'),false);
  assert.equal(equip(s,'arch'),false);
  s.club.pin='basil';
  assert.ok(equip(s,'basil'));
  assert.equal(s.club.pin,null);
  s=reload(s);
  assert.equal(s.club.look.window,'basil');
  assert.ok(equip(s,null,'window'));
  assert.ok(equip(s,'basil'));
  assert.equal(s.wallet,99965);
  s.club.look.window='removed';s.club.owned.push('removed');
  s=reload(s);
  assert.ok(s.club.owned.includes('removed'));
  assert.equal(s.club.look.window,undefined);
});
test('construction and sponsorship check the quoted stage, stock and wallet once',()=>{
  const s=shift();
  for(let n=0;n<3;n++){assert.ok(buildStage(s,n));assert.equal(buildStage(s,n),false);}
  assert.equal(s.wallet,10000);
  s.stations.shelf.stock=2;
  assert.equal(sponsor(s,0),false);
  s.stations.shelf2.stock=1;
  assert.ok(sponsor(s,0));assert.equal(sponsor(s,0),false);
  assert.equal(s.wallet,9000);assert.equal(s.sold,0);
  assert.equal(s.stations.shelf.stock+s.stations.shelf2.stock,0);
});
for(const shop of ['bakery','diner','depot'])test(shop+' delivery fills only available space and never pays twice',()=>{
  const s=shift(shop);s.club.delivery=6000;
  const [raw,stock]=deliveryOptions(s);
  const t=s.stations[stock.id];t.stock=t.capacity;
  assert.equal(deliver(s,t.id,6000),false);
  t.stock--;
  assert.equal(deliveryOptions(s)[1].count,1);
  assert.ok(deliver(s,t.id,6000));
  assert.equal(t.stock,t.capacity);
  assert.equal(deliver(s,raw.id,6000),false);
  assert.equal(s.wallet,100000);assert.equal(s.sold,0);
  s.club.delivery=8000;
  s.stations[raw.id].inputs[raw.item]=6;
  assert.ok(deliver(s,raw.id,8000));
  assert.equal(s.stations[raw.id].inputs[raw.item],8);
  assert.equal(reload(s).club.delivery,0);
});
test('three paid group lines including a reload earn one completion tip',()=>{
  let s=shift();
  s.club.wave=3;assert.ok(startParty(s));
  const p={party:3,wants:'bread',id:3};
  partySale(s,p,'bread',8);partySale(s,p,'bread',8);
  s=reload(s);
  partySale(s,{...p,id:4},'bread',8);
  assert.equal(s.wallet,100000);
  partySale(s,{...p,id:5,wants:'croissant'},'croissant',24);
  partySale(s,{...p,id:6},'bread',8);
  assert.equal(s.wallet,100010);assert.equal(s.club.parties,1);
});
test('third rush spawns a group a second apart and settles through the till',()=>{
  const s=shift();s.nextRush=0;s.club.wave=2;
  s.stations.shelf.stock=5;s.stations.pastryShelf.stock=5;
  run(s,28);assert.equal(s.shoppers.length,1);
  run(s,40);assert.equal(s.shoppers.filter(p=>p.party===3).length,3);
  run(s,470);assert.equal(s.club.parties,1);
  assert.ok(s.club.bonus>0);
});
test('away replay cannot take a delivery, buy, change active minutes or finish a contract',()=>{
  const s=shift();
  s.club.delivery=3;s.club.spill=155;
  assert.ok(invite(s,'office'));assert.ok(accept(s,'office'));
  const a=reload(s,300000);
  assert.equal(a.club.clock,0);assert.equal(a.club.contract,null);
  assert.equal(a.club.delivery,0);assert.equal(a.club.spill,0);
  assert.equal(a.club.bonus,0);assert.equal(a.club.stage,0);
});
test('timed focus expires to auto, reports stay separate, buffer preserves existing ready goods',()=>{
  const s=shift();assert.ok(timedFocus(s,'bread'));
  run(s,1799);assert.ok(s.club.focus);run(s,1);assert.equal(s.club.focus,null);
  run(s,1800);assert.equal(s.club.previous.seconds,60);assert.equal(s.club.report.seconds,60);
  setLevel(s.stations.oven,2);s.club.oven='buffer';assert.equal(outputSlots(s,s.stations.oven),12);
  s.stations.oven.ready=Array(12).fill('bread');s.club.oven='fast';
  assert.equal(reload(s).stations.oven.ready.length,12);
});
