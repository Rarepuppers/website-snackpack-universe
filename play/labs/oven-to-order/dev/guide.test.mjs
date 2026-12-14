import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shops } from '../data/shops.js';
import { buyUpgrade, createGame } from '../engine.js';
import { buildShortfall, productionLines } from '../panels.js';
import { daily } from '../save.js';

test('partial builds count money already on the pad and round only the gap',()=>{
  const state=createGame();
  state.padSpend=2.25;
  state.wallet=1.5;
  assert.equal(buildShortfall(state),2);
  state.wallet=2.75;
  assert.equal(buildShortfall(state),0);
  state.paid=shops.bakery.pads.length;
  assert.equal(buildShortfall(state),0);
});

for (const [id,shop] of Object.entries(shops)) {
  test(id+' crew training starts with the first mobile hire',()=>{
    const state=createGame(12,false,id);
    state.paid=id==='bakery' ? 6 : 5;
    state.wallet=200;
    assert.equal(buyUpgrade(state,'helperSpeed'),false);
    assert.equal(state.wallet,200);
    state.paid++;
    assert.equal(buyUpgrade(state,'helperSpeed'),true);
    assert.equal(state.wallet,110);
  });

  test(id+' guide and daily orders follow open outlets at every build',()=>{
    const state=createGame(12,false,id);
    const unlocks={bakery:[0,6,12],diner:[0,5,9,11,15],depot:[0]};
    for (let paid=0;paid<=shop.pads.length;paid++) {
      state.paid=paid;
      const lines=productionLines(state);
      assert.deepEqual(lines.map(line=>line.unlock),unlocks[id]);
      for (const line of lines) {
        assert.ok(line.route && line.base>0);
        assert.equal(line.capacity>0,paid>=line.unlock);
      }
      state.order=null;
      const choices=new Set();
      for (let day=1;day<=10;day++) choices.add(daily(state,new Date(2026,11,day)).item);
      assert.deepEqual(choices,new Set(lines.filter(line=>line.capacity).map(line=>line.item)));
    }
  });
}

test('second shelf counts only after opening, and today’s order survives expansion',()=>{
  const state=createGame();
  const today=new Date(2026,11,9);
  const original=daily(state,today);
  state.stations.shelf.stock=3;
  state.stations.shelf2.stock=5;
  assert.equal(productionLines(state)[0].stock,3);
  state.paid=12;
  assert.equal(productionLines(state)[0].stock,8);
  assert.equal(daily(state,today),original);
});

test('Diner snapshot uses the same shortfall as the build guide after fractional payments',async()=>{
  const {clubPanel}=await import('../club-ui.js');
  const {price}=await import('../panels.js');
  const state=createGame();
  Object.assign(state,{shopId:'diner',paid:1,wallet:32.99999999999});
  state.kitchen.warning={name:'Popcorn',tip:'Restock'};
  const rows=[];
  const noop=()=>{};
  clubPanel('snapshot',{state},{heading:noop,paragraph:noop,button:noop,price,row:(...args)=>rows.push(args)});
  assert.ok(rows.some(([label,detail])=>label.startsWith('Next')&&detail==='$45 remaining · $12 short'));
});
