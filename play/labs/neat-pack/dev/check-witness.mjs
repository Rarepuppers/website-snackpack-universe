// Independent cell reconstruction for the new trays. No engine pose, collision
// or gravity helpers. Source accessibility is checked before the live action.
import assert from 'node:assert/strict';

function footprint(item,{rotation=0,tipped=false}) {
  const [w,d,h] = item.cells;
  let cells = item.shape ?? Array.from({length:w*d*h},(_,i)=>
    [i%w,Math.floor(i/w)%d,Math.floor(i/(w*d))]);
  if (tipped) {
    assert.ok(!item.tags.includes('upright'));
    cells = cells.map(([x,z,y])=>[-y,z,x]);
  }
  for(let i=0;i<rotation;i++) cells=cells.map(([x,z,y])=>[z,-x,y]);
  const min = [0,1,2].map(axis=>Math.min(...cells.map(c=>c[axis])));
  return cells.map(c=>c.map((v,i)=>v-min[i]));
}

export function checkStep(game,step) {
  const {id,x,z,y,action} = step;
  const {level,size,items,blocked,placements} = game;
  const item = items[id].item;
  if (action==='unpack') {
    const incoming = game.source.placements;
    const cargo = incoming.get(id);
    for (const [other,p] of incoming) if (other!==id)
      assert.ok(!p.cells.some(([a,b,c])=>cargo.cells.some(([u,v,t])=>a===u && b===v && c>t)));
    return;
  }
  assert.equal(action,'place');
  if (game.source) assert.ok(game.parked.has(id));
  const occupied = new Map(blocked.map(cell=>[String(cell),[]]));
  for(const [other,p] of placements)
    for(const cell of p.cells) occupied.set(String(cell),items[other].item.tags);
  const cells = footprint(item,step).map(([a,b,c])=>[a+x,b+z,c+y]);
  const local = new Set(cells.map(String));
  assert.equal(cells.length,local.size);
  const supports=[];
  for(const cell of cells) {
    const [a,b,c] = cell;
    assert.ok(cell.every((v,i)=>Number.isInteger(v) && v>=0 && v<size[i]));
    for(let row=c;row<size[2];row++) assert.ok(!occupied.has(String([a,b,row])));
    const below = String([a,b,c-1]);
    if(!local.has(below)) supports.push(c===0 ? ['heavy'] : occupied.get(below));
  }
  assert.ok(supports.some(Boolean));
  if (game.rules.has('support')) assert.ok(supports.filter(Boolean).length*2>=supports.length);
  for (const tags of supports.filter(Boolean)) {
    if (game.rules.has('fragile')) assert.ok(!tags.includes('fragile'));
    if (game.rules.has('heavy') && item.tags.includes('heavy')) assert.ok(tags.includes('heavy'));
  }
  const zones = level.container.zones;
  if (zones) assert.ok(zones.some(zone=>item.tags.includes(zone.category) &&
    cells.every(([a])=>a>=zone.x && a<zone.x+zone.width)));
}
