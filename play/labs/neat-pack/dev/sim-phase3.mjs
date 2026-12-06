import assert from 'node:assert/strict';
import { contentLevels } from '../content-levels.js';
import { dailyLevel, dateKey, secretLevel } from '../daily.js';
import { canLift, canUnpack, createGame, drop, movePlaced, preview, previewMove, score, undo, unpack } from '../engine.js';
import { hint, solve } from '../solver.js';
import { readSave, restoreBoard, saveBoard, writeSave } from '../save.js';
import { levels } from '../levels.js';
import { catalogue, greedy } from './solve.mjs';

const place = (game,{id,x,z,y,rotation,tipped}) => {
  assert.ok(drop(game,id,x,z,rotation,tipped),`${game.level.id}: could not drop ${game.items[id].prop}`);
  assert.equal(game.placements.get(id).y,y);
};
let maxHint = 0;
function nextHint(game) {
  const start = performance.now();
  const result = hint(game);
  const elapsed = performance.now()-start;
  maxHint = Math.max(maxHint,elapsed);
  assert.ok(elapsed<200,`${game.level.id}: hint exceeded 200 ms`);
  return result;
}

const story = [...levels,...contentLevels];
assert.equal(story.length,60);
assert.equal(new Set(story.map(({id}) => id)).size,60);
let independent = 0;
for (const level of contentLevels) {
  const { world,n,items,container } = level;
  assert.ok(items.every((prop) => catalogue[prop].world===world));
  if (world===2) {
    if (n<=5) assert.deepEqual(container.size,[4,3,2]);
    if (n>=16) assert.ok(items.length>=16 && items.length<=20);
    if (container.size[2]<3) assert.ok(!items.includes('milk'));
    if (n===8) assert.ok(items.includes('milk'));
    if (n===6) assert.ok(level.solution.some(({id,tipped}) => tipped && items[id]==='cereal'));
    if (n>=8) assert.equal(greedy(level).complete,false);
  } else {
    assert.equal(container.zones.length,n<=10 ? 1 : n<=15 ? 2 : 3);
    assert.ok(level.inbound.layout.some(({y}) => y>0));
    if (n>=16) assert.deepEqual(container.size,[6,5,4]);
    if (n>=8) assert.equal(greedy(level).complete,false);
  }
  const layout = createGame(level,catalogue);
  for (const move of level.solution) {
    if (layout.source) {
      assert.ok(canUnpack(layout,move.id),`${level.id}: cargo is blocked in intended order`);
      assert.ok(unpack(layout,move.id));
    }
    const result = nextHint(layout);
    assert.ok(result.move,`${level.id}: published partial layout needs a packing hint`);
    place(layout,move);
  }
  assert.equal(score(layout).stars,3);
  if (layout.source) {
    assert.equal(layout.source.placements.size,0);
    assert.equal(layout.parked.size,0);
  }
  const pure = createGame({...level,inbound:null},catalogue);
  const result = solve(pure,{maxNodes:24000});
  if (result.solutions.length) independent++;
  else {
    // Dense three-layer shelves can exceed the empty-board search budget.
    // Verify the exact search can finish from a real partial packing too.
    for (const move of level.solution.slice(0,-5)) place(pure,move);
    assert.ok(solve(pure,{minStars:3,maxNodes:24000}).solutions.length,
      `${level.id}: exact search could not finish from a partial packing`);
  }
}
const full = new Set(contentLevels.flatMap(({items}) => items));
assert.equal(full.size,29);
console.log(`PASS · all 40 Fridge and Depot levels replay at three stars. Independent search completed ${independent}/40 within 24,000 nodes.`);

const sample = contentLevels.find((entry) => entry.id==='w3-16');
const live = createGame(sample,catalogue);
const covered = [...live.source.placements.keys()].find((id) => !canLift(live.source,id));
assert.notEqual(covered,undefined,'The incoming crate needs a genuinely covered item');
assert.ok(!unpack(live,covered));
const [move] = sample.solution;
assert.equal(preview(live,move.id,move.x,move.z).kind,'rule');
assert.ok(unpack(live,move.id));
const wrong = sample.container.zones.find(({category}) => !catalogue[sample.items[move.id]].tags.includes(category));
assert.equal(preview(live,move.id,wrong.x,0).kind,'rule');
place(live,move);
const placed = live.placements.get(move.id);
const journal = live.history.length;
assert.ok(!movePlaced(live,move.id,wrong.x,0,placed.rotation,placed.tipped));
assert.ok(!movePlaced(live,move.id,placed.x,placed.z,placed.rotation,placed.tipped));
assert.equal(live.history.length,journal);
assert.equal(live.placements.get(move.id),placed);
const nextRow = Array.from({length:live.size[1]},(_,z) => z).find((z) => z !== placed.z &&
  previewMove(live,move.id,placed.x,z,placed.rotation,placed.tipped)?.kind === 'fit');
assert.notEqual(nextRow,undefined);
assert.ok(movePlaced(live,move.id,placed.x,nextRow,placed.rotation,placed.tipped));
assert.equal(live.parked.size,0);
assert.equal(undo(live).type,'move');
assert.equal(live.placements.get(move.id),placed);
assert.ok(undo(live));
assert.ok(live.parked.has(move.id));
assert.ok(undo(live));
assert.ok(live.source.placements.has(move.id));

const scores = new Map();
const store = {getItem:(key) => scores.get(key),setItem:(key,value) => scores.set(key,value)};
const one = readSave(store,story);
assert.ok(unpack(live,move.id));
saveBoard(one,live);
one.secret.push('secret_pick','secret_feather','secret_button');
one.theme = 'retro_diner';
one.daily['2026-12-06'] = 3;
writeSave(store,one,story,{board:true,theme:true});
const recovered = readSave(store,story);
assert.deepEqual(recovered.secret,one.secret);
assert.equal(recovered.daily['2026-12-06'],3);
assert.equal(recovered.theme,'retro_diner');
const savedDepot = restoreBoard(sample,catalogue,recovered.boards[sample.id]);
assert.ok(savedDepot.parked.has(move.id) && !savedDepot.source.placements.has(move.id));
assert.ok(undo(savedDepot) && savedDepot.source.placements.has(move.id));

const start = new Date();
start.setHours(12,0,0,0);
const signatures = new Set();
for (let day=0;day<365;day++) {
  const date = new Date(start);
  date.setDate(start.getDate()+day);
  const level = dailyLevel(dateKey(date),catalogue);
  assert.deepEqual(level,dailyLevel(level.date,catalogue));
  signatures.add(JSON.stringify([level.container,level.items,level.house,level.group,level.solution]));
  const state = createGame(level,catalogue);
  const result = solve(state,{minStars:3,maxNodes:12000});
  assert.ok(result.solutions.length,`Daily ${level.date} has no exact three-star solve`);
  for (const move of level.solution) place(state,move);
  assert.equal(score(state).stars,3);
}
assert.ok(signatures.size>180,`Expected distinct daily layouts, got ${signatures.size}`);
const bonus = createGame(secretLevel,catalogue);
for (const move of secretLevel.solution) place(bonus,move);
assert.equal(score(bonus).stars,3);
console.log(`PASS · 365 local-date Daily seeds (${signatures.size} distinct), Secret Box, transfer/undo and saves. Worst sampled hint ${maxHint.toFixed(1)} ms.`);
