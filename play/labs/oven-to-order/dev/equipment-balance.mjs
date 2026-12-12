import assert from 'node:assert/strict';
import {createBot} from './bot.js';
import {createGame,improve,step,useItem,outputLimit} from '../engine.js';
import {bakery} from '../data/shops.js';
import {daily,claimDaily} from '../save.js';

const paths=['base','snack','house','oven','shelf'];
const results=[];
for (const seed of [12,31,47,71,103]) {
  for (const path of paths) {
    const state=createGame(seed), control=createBot('focused');
    const now=new Date(2026,11,13).getTime();
    const order=daily(state,now);
    let blocked=0,idle=0,wait=0,used=false;
    while (state.elapsed<7200 && state.stars<3) {
      if (state.paid>=4 && (path==='oven' || path==='shelf')) {
        const level=state.stations[path].level;
        if (level<2) improve(state,path,level);
      }
      if (!order.claimed && order.progress>=order.count) {
        claimDaily(state,now,['snack','house'].includes(path) ? path : null);
      }
      if (order.claimed && !used && state.items[path]) used=useItem(state,path);
      step(state,control(state));
      blocked+=Number(state.stations.oven.ready.length>=outputLimit);
      idle+=state.helpers.filter(h=>!h.job).length;
      wait+=state.shoppers.filter(p=>p.phase==='checkout').length;
    }
    assert.equal(state.paid,bakery.pads.length);
    assert.equal(state.stars,3,JSON.stringify({seed,path,proof:state.service.proof}));
    if (path==='snack' || path==='house') assert.ok(used);
    if (path==='oven' || path==='shelf') assert.equal(state.stations[path].level,2);
    const r={seed,path,sale:state.firstSale,cashier:state.completed[bakery.cashierPad-1],
      lastBuild:state.completed.at(-1),threeStars:state.stars===3 ? state.elapsed : null,
      wallet:state.wallet,blocked:blocked/30,idle:idle/30,checkout:wait/30};
    results.push(r);
    console.log(JSON.stringify(r));
    if (path!=='base') assert.equal(r.sale,results.find(row=>row.seed===seed).sale);
  }
}
const median=path=>results.filter(r=>r.path===path).map(r=>r.lastBuild).sort((a,b)=>a-b)[2];
for (const path of paths) {
  console.log(path,'median final build seconds',median(path));
  assert.ok(median(path)>=median('base')*.85);
}
