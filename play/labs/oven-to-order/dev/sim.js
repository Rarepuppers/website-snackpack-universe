import assert from 'node:assert/strict';
import { bakery } from '../data/shops.js';
import { createGame, step } from '../engine.js';
import { createBot } from './bot.js';

export function run(mode,seed=12) {
  const state=createGame(seed);
  const control=createBot(mode);
  let lastUseful=0,maxWait=0;
  const enabled=new Set(['pickup','drop','cash_sweep','register_bell','pad_tick','pad_build']);
  for (let i=0;i<90*60*30 && state.paid<bakery.pads.length;i+=1) {
    const events=step(state,control(state));
    if (events.some(event=>enabled.has(event.kind))) {
      maxWait=Math.max(maxWait,state.elapsed-lastUseful);
      lastUseful=state.elapsed;
    }
  }
  return {mode,seed,pickup:state.firstPickup,pads:state.paid,
    first:state.completed[0]?.toFixed(2),cashier:state.completed[2]?.toFixed(2),finish:state.completed.at(-1)?.toFixed(2),
    sold:state.sold,revenue:state.revenue,wait:Math.max(maxWait,state.elapsed-lastUseful).toFixed(2),
    unlocks:state.completed.map(at=>Math.round(at)),
  };
}

const runs=['focused','casual'].flatMap(mode=>[12,71].map(seed=>run(mode,seed)));
for (const run of runs) console.log(JSON.stringify(run));
if (!process.argv.includes('--report')) for (const report of runs) {
  assert.deepEqual(report,run(report.mode,report.seed),'Deterministic replay');
  assert.equal(report.pads,bakery.pads.length);
  assert.ok(report.pickup<=3 && Number(report.first)<=20 && Number(report.cashier)<=360);
  assert.ok(Number(report.wait)<=120);
  if (report.mode==='casual') assert.ok(Number(report.finish)>=3600 && Number(report.finish)<=4500);
}
