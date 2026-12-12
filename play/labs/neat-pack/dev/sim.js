import assert from 'node:assert/strict';
import { canUnpack, createGame, drop, lift, preview, score, undo, unpack } from '../engine.js';
import { contentLevels } from '../content-levels.js';
import { depotExpansion, fridgeExpansion } from '../expansion-levels.js';
import { freePackBoards, replayBoards } from '../replay.js';
import { levels } from '../levels.js';
import { lunchboxClub } from '../lunchbox-club.js';
import { hint, hintAction, solve } from '../solver.js';
import { readSave, restoreBoard, SAVE_KEY, saveBoard, writeSave } from '../save.js';
import { catalogue, greedy } from './solve.mjs';

const play = (state, {id,x,z,rotation,tipped}) => drop(state,id,x,z,rotation,tipped);
const next = (state) => {
  const start = performance.now();
  const result = hint(state);
  const elapsed = performance.now() - start;
  worst = Math.max(worst,elapsed);
  assert.ok(elapsed < 200,`Hint took ${elapsed.toFixed(1)} ms on ${state.level.id}`);
  return result;
};
let worst = 0;
assert.equal(levels.length,20);
assert.deepEqual(new Set([...levels, ...lunchboxClub].flatMap(({items}) => items)),
  new Set(Object.keys(catalogue).filter((prop) => catalogue[prop].world===1)));
assert.ok(lunchboxClub.some(({items}) => items.includes('fried_egg')));
assert.ok(lunchboxClub.some(({items}) => items.includes('doughnut')));
for (const [index, level] of levels.entries()) {
  assert.equal(level.n,index+1);
  assert.equal(level.world,1);
  assert.ok(level.items.every((prop) => catalogue[prop].world===1));
  const [w,d,h] = level.container.size;
  if (index<5) {
    assert.ok(w>=3 && w<=4 && d===3 && h===1);
    assert.ok(level.items.length>=3 && level.items.length<=5);
  } else if (index<10) {
    assert.deepEqual([w,d,h],[4,4,1]);
    assert.equal(solve(createGame(level,catalogue),{unturned:true}).solutions.length,0);
  } else if (index<15) {
    assert.deepEqual([w,d,h],[5,4,1]);
    assert.ok(level.items.some((prop) => ['croissant','pretzel'].includes(prop)));
  } else {
    assert.deepEqual([w,d,h],[6,4,2]);
    assert.ok(level.items.length>=10 && level.items.length<=14);
  }
  const state = createGame(level,catalogue);
  const independent = solve(state,{minStars:3,maxNodes:20000});
  assert.ok(independent.solutions.length,`${level.id} independently needs a three-star solution`);
  if (index>=7) assert.equal(greedy(level).complete,false,`${level.id}: first-fit bot solved it`);
  for (const move of independent.solutions[0]) {
    const response = next(state);
    assert.ok(response.move, `${level.id}: valid partial layout should get a placement hint`);
    assert.equal(preview(state,response.move.id,response.move.x,response.move.z,response.move.rotation)?.y,
      response.move.y);
    assert.ok(play(state,move));
    assert.equal(state.placements.get(move.id).y,move.y);
  }
  assert.equal(score(state).stars,3);
  const authored = createGame(level,catalogue);
  for (const move of level.solution) assert.ok(play(authored,move));
  assert.equal(score(authored).stars,3);
  console.log(`PASS ${level.id} · ${level.items.length} snacks · exact 3-star solve (${independent.nodes} nodes)`);
}

const deadEnd = createGame(levels[1],catalogue);
assert.ok(drop(deadEnd,2,1,0));
assert.equal(solve(deadEnd).solutions.length,0);
assert.deepEqual(hintAction(deadEnd,0),{action:'busy'});
assert.deepEqual(next(deadEnd),{lift:2});
assert.ok(lift(deadEnd,2));
assert.ok(next(deadEnd).move);

const ruleGame = (items, size, rules, more={}) =>
  createGame({ container:{ size, ...more.container }, items, rules, sideTable:more.sideTable },catalogue);
const support = ruleGame(['cheese','banana'],[3,1,2],['support']);
assert.ok(drop(support,0,0,0));
assert.match(preview(support,1,0,0).reason,/half/);
const half = ruleGame(['cheese','sandwich'],[2,1,2],['support']);
assert.ok(drop(half,0,0,0));
assert.equal(preview(half,1,0,0).kind,'fit');

const fragile = ruleGame(['eggs','cheese'],[3,2,2],['fragile']);
assert.ok(drop(fragile,0,0,0));
assert.match(preview(fragile,1,0,0).reason,/fragile/);
const heavy = ruleGame(['cheese','milk'],[1,1,4],['heavy']);
assert.ok(drop(heavy,0,0,0));
assert.match(preview(heavy,1,0,0).reason,/Heavy/);
assert.match(preview(heavy,1,0,0,0,true).reason,/upright/);
const dense = ruleGame(['milk','milk'],[1,1,6],['heavy','support']);
assert.ok(drop(dense,0,0,0));
assert.ok(drop(dense,1,0,0));
const crate = ruleGame(['c_cheese','c_bread'],[2,2,1],[],{container:{category:'dry'}});
assert.match(preview(crate,0,0,0).reason,/dry cargo/);
assert.ok(drop(crate,1,0,0));
const unload = ruleGame(['cheese','cheese','cheese'],[2,1,2],[],{sideTable:[1,1]});
assert.ok(drop(unload,0,0,0));
assert.ok(drop(unload,1,0,0));
assert.ok(drop(unload,2,1,0));
assert.ok(!lift(unload,0),'An item above must be lifted first');
assert.ok(lift(unload,1));
assert.ok(!lift(unload,2),'The parking space is full');
assert.ok(drop(unload,1,0,0));
assert.ok(undo(unload));
assert.ok(unload.parked.has(1));
assert.ok(undo(unload));
assert.ok(unload.placements.has(1));

const store = new Map();
const storage = {getItem:(key) => store.get(key),setItem:(key,value) => store.set(key,value)};
const save = readSave(storage,levels);
const otherTab = readSave(storage,levels);
const state = createGame(levels[0],catalogue);
assert.ok(play(state,levels[0].solution[0]));
assert.ok(lift(state,levels[0].solution[0].id));
saveBoard(save,state);
save.settings.music = true;
save.stars[levels[0].id] = 3;
writeSave(storage,save,levels,{board:true,setting:'music'});
const nextBox = createGame(levels[1],catalogue);
assert.ok(play(nextBox,levels[1].solution[0]));
saveBoard(otherTab,nextBox);
otherTab.settings.haptics = true;
writeSave(storage,otherTab,levels,{board:true,setting:'haptics'});
const restored = readSave(storage,levels);
assert.equal(restored.active,'w1-02');
assert.equal(restored.settings.haptics,true);
assert.ok(restored.boards['w1-01'] && restored.boards['w1-02']);
assert.equal(restored.settings.music,true);
assert.equal(restored.stars[levels[0].id],3);
const board = restoreBoard(levels[0],catalogue,restored.boards[levels[0].id]);
assert.equal(board.placements.size,0);
assert.ok(undo(board));
assert.equal(board.placements.size,1);
store.set(SAVE_KEY,'{invalid');
assert.equal(readSave(storage,levels).active,'w1-01');
assert.equal(restoreBoard(levels[0],catalogue,[['drop',-1,0,0,0]]).history.length,0);
// Include placements a player can make outside either solver's preferred route.
for (const level of levels.slice(15)) {
  for (let sample=0; sample<40; sample++) {
    const board = createGame(level,catalogue);
    for (let i=0; i<sample%5+1; i++) {
      const {id} = board.items[(sample*13+i*7)%board.items.length];
      drop(board,id,(sample*7+i*3)%6,(sample+i*5)%4,sample%4);
    }
    const answer = hintAction(board);
    if (answer.action==='place') assert.ok(play(board,answer));
    else if (answer.action==='lift') assert.ok(lift(board,answer.id));
    else assert.ok(['busy','no-move'].includes(answer.action),`${level.id}: unexpected hint outcome`);
  }
}

const shipped = [...levels,...contentLevels,...fridgeExpansion,...depotExpansion,
  ...lunchboxClub,...replayBoards,...freePackBoards];
assert.equal(shipped.length,new Set(shipped.map(({id}) => id)).size);
for (const level of shipped) {
  const game = createGame(level,catalogue);
  const applyHint = (state) => {
    const advice = hintAction(state);
    if (advice.action==='unpack') assert.ok(canUnpack(state,advice.id),`${level.id}: inaccessible cargo`);
    else {
      assert.equal(advice.action,'place',`${level.id}: no actionable authored hint`);
      assert.equal(preview(state,advice.id,advice.x,advice.z,advice.rotation,advice.tipped).y,advice.y);
    }
    return advice;
  };
  if (game.source) {
    const advice = applyHint(game);
    assert.equal(advice.action,'unpack');
  }
  for (const move of level.solution) {
    while (game.source?.placements.has(move.id) && !canUnpack(game,move.id)) {
      const advice = applyHint(game);
      assert.equal(advice.action,'unpack',`${level.id}: expected to uncover blocked cargo`);
      assert.ok(unpack(game,advice.id));
    }
    if (game.source?.placements.has(move.id)) assert.ok(unpack(game,move.id));
    const advice = applyHint(game);
    assert.equal(advice.action,'place',`${level.id}: authored cargo is ready to pack`);
    assert.ok(play(game,move),`${level.id}: authored placement failed`);
  }
  assert.ok(score(game).stars >= (level.freePack ? 1 : 3),`${level.id}: authored route missed its target`);
}
console.log(`PASS · ${shipped.length} shipped story, Club, bonus and Free Pack boards replay with actionable hints`);
console.log(`PASS · rules, dead-end recovery, alternate boards and saves · worst sampled hint ${worst.toFixed(1)} ms`);

await import('./sim-phase3.mjs');
