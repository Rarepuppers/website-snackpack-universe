import assert from 'node:assert/strict';
import { shops, shopOrder } from '../data/shops.js';
import { createGame, step } from '../engine.js';
import { createBot } from './bot.js';

const bounds={bakery:[60,75],diner:[70,90],depot:[70,90]};
for (const mode of ['casual','focused']) for (const seed of [12,71]) {
  let total=0;
  for (const id of shopOrder) {
    const shop=shops[id], state=createGame(seed,false,id), control=createBot(mode);
    let latest=0, maxGap=0,maxRevenueGap=0,income=0,lastSale=0;
    while (state.elapsed<120*60 && state.paid<shop.pads.length) {
      const previous=state.paid;
      const events=step(state,control(state));
      if (state.revenue>income) {
        maxRevenueGap=Math.max(maxRevenueGap,state.elapsed-lastSale);
        lastSale=state.elapsed;
        income=state.revenue;
      }
      if (state.paid>previous || state.elapsed===lastSale || events.some(event=>event.kind==='batch')) {
        maxGap=Math.max(maxGap,state.elapsed-latest);
        latest=state.elapsed;
      }
    }
    maxGap=Math.max(maxGap,state.elapsed-latest);
    total+=state.elapsed;
    const report={mode,seed,id,pads:state.paid,minutes:+(state.elapsed/60).toFixed(2),maxGap:+maxGap.toFixed(2),
      maxRevenueGap:+Math.max(maxRevenueGap,state.elapsed-lastSale).toFixed(2),sale:state.firstSale,firstHire:state.completed[shop.cashierPad-1],batches:state.batches,dispatches:state.dispatches,
      milestones:state.completed.map(time=>Math.round(time)),revenue:state.revenue};
    console.log(JSON.stringify(report));
    if (!process.argv.includes('--report')) {
      assert.equal(state.paid,shop.pads.length);
      assert.ok(maxGap<=120 && maxRevenueGap<=120,id+' dead wait');
      const [min,max]=bounds[id];
      if (mode==='casual') assert.ok(report.minutes>=min && report.minutes<=max,id+' pacing');
    }
  }
  if (mode==='casual') {
    console.log(JSON.stringify({mode,seed,totalMinutes:+(total/60).toFixed(2)}));
    if (!process.argv.includes('--report')) assert.ok(total>=3*3600 && total<=4*3600);
  }
}
