// Compare the same Bakery layout with no building or optional purchases.
import { createBot } from './bot.js';
import { createGame, step } from '../engine.js';
import { bakery } from '../data/shops.js';
const results=[];
for (const seed of [12,31,47,71,103]) {
  for (const mode of ['staff',0,1,2,3,4,'focused']) {
    const s=createGame(seed);
    const bot=createBot();
    s.paid=7;
    s.firstShift='complete';
    s.assistEnabled=Number.isInteger(mode);
    if (s.assistEnabled) s.training=mode;
    let blocked=0;
    for(let i=0;i<18000;i++) {
      // Sweep cash into a separate ledger before another build is affordable.
      s.wallet=0;
      step(s,mode==='focused' ? bot(s) : undefined);
      if (s.stations.oven.ready.length===8) blocked++;
    }
    if (s.paid!==7 || s.padSpend) throw Error('Layout changed');
    results.push({seed,mode,cash:s.revenue,blocked:Math.round(blocked/30)});
  }
}
for(const mode of new Set(results.map(r=>r.mode))) {
  const runs=results.filter(r=>r.mode===mode);
  const median=k=>runs.map(r=>r[k]).sort((a,b)=>a-b)[2];
  console.log(bakery.title,mode,median('cash'),median('blocked'),runs.map(r=>r.cash));
}
