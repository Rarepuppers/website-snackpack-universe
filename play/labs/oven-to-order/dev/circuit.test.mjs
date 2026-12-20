import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stamp,stampCount,stops,loadTill,stars,cost,upgrade,build,ticket,action,podium,pace,technique} from '../circuit.js';
import {snapshot,defaults,decode} from '../save.js';
import {createGame} from '../engine.js';

for(const stop of stops)test(stop.name+' can reach all milestones without a bonus',()=>{
  const till=loadTill(),seen=new Set();
  const run={stop,till,step:0,order:ticket(stop,till)};
  assert.equal(build(till),false);
  assert.equal(action(run,1),false);
  assert.equal(till.cash,0);
  assert.equal(ticket(stop,till,6).value,2*ticket(stop,till).value);
  while(till.level<20&&till.sold<1000){
    seen.add(run.order.dish);
    assert.ok(technique(run)[0].length);
    const before=till.cash, order=run.order;
    for(let i=0;i<=order.steps.length;i++)assert.equal(action(run,i),true);
    assert.equal(till.cash,before+order.value);
    if(till.cash>=cost(till)){
      assert.ok(upgrade(till));
      const left=till.cash-cost(till);
      assert.ok(build(till));
      assert.equal(till.cash,left);
    }
  }
  assert.equal(seen.size,3);assert.equal(stars(till),3);
  assert.equal(build(till),false);
  assert.ok(pace(till,15)<pace(till,0));
  podium(till,15);podium(till,1);
  assert.equal(till.ribbons,3);
  const target={counters:{[stop.id]:till}};
  assert.deepEqual(decode(JSON.stringify(snapshot(createGame(),defaults,target))).counters,target.counters);
});
test('reject invalid till data and preserve old games',()=>{
  assert.deepEqual(loadTill({cash:-1,level:Infinity,ribbons:'3'}),loadTill());
  assert.equal(snapshot(createGame(),defaults).counters,undefined);
});

test('recipe rewards pay only once, even after reload',()=>{
  const t=loadTill();
  assert.equal(stamp(t,2),10);
  assert.equal(stamp(t,0),10);
  const r=loadTill(JSON.parse(JSON.stringify(t)));
  assert.equal(stamp(r,2),0);
  assert.equal(stamp(r,1),50);
  assert.equal(stamp(r,1),0);
  assert.equal(stampCount(r),3);
  assert.equal(r.cash,70);
  assert.equal(loadTill({stamps:99}).stamps,0);
});
