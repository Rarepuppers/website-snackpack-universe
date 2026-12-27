import assert from 'node:assert/strict';
import { catalogue } from './solve.mjs';
import { validateCatalogue } from '../catalogue.js';
import { cafeItems } from '../cafe.js';
import { travelItems } from '../travel.js';
import { collections } from '../collections.js';
import { createGame, drop, score, undo, preview } from '../engine.js';
import { hintAction } from '../solver.js';
import { saveBoard, restoreBoard } from '../save.js';

const props = {...catalogue,...validateCatalogue(travelItems),...validateCatalogue(cafeItems)};
const levels = collections(props);
assert.equal(levels.length,44);
assert.equal(levels.filter(b=>b.fullGame).length,20);
assert.equal(new Set(levels.map(b=>b.id)).size,levels.length);
assert.deepEqual(levels.filter(b=>b.special).map(b=>b.id),['cafe-09','cafe-10']);
// The full source/parking walks for deliveries run in verify-routes.mjs.
for (const board of levels.filter(b=>!b.inbound)) {
  const state = createGame(board,props);
  const apply = (g,m) => drop(g,m.id,m.x,m.z,m.rotation,m.tipped);
  for(const m of board.solution) {
    const p=preview(state,m.id,m.x,m.z,m.rotation,m.tipped);
    assert.equal(p.kind,'fit',board.id+' '+JSON.stringify(m)+' '+p.reason);
    assert.equal(p.y,m.y,board.id+' '+m.id);
    assert.ok(apply(state,m));
  }
  assert.equal(score(state).stars,3,board.id+' '+JSON.stringify(score(state)));
  const save={boards:{}};
  saveBoard(save,state);
  const resumed=restoreBoard(board,props,save.boards[board.id]);
  assert.equal(score(resumed).stars,3,board.id);
  assert.ok(undo(resumed));
  assert.ok(apply(resumed,hintAction(resumed)));
  const walk=createGame(board,props);
  for(const _ of board.items) {
    const m=hintAction(walk);
    assert.equal(m.action,'place',board.id);
    assert.ok(apply(walk,m));
  }
  assert.equal(score(walk).stars,3,board.id);
}
console.log('PASS · 42 non-delivery boards, three-star routes, saves, Undo and hint walks');

// Every negative probe must be harmless. Sample ten different legal first
// moves per puzzle and verify any offered recovery in its actual saved state.
for (const board of levels.filter(b=>!b.inbound)) {
  const state=createGame(board,props);
  assert.equal(preview(state,0,-1,0).code,'outside');
  assert.equal(drop(state,0,-1,0),false);
  assert.equal(state.history.length,0);
  const [width,depth]=state.size;
  let checked=0;
  moves: for (const {id} of state.items) for(let r=0;r<4;r++) {
    for(let z=0;z<depth;z++) for(let x=0;x<width;x++) {
      if (!drop(state,id,x,z,r)) continue;
      const save={boards:{}};
      saveBoard(save,state);
      const trial=restoreBoard(board,props,save.boards[board.id]);
      const action=hintAction(trial,25);
      if (action.action==='place') {
        const fit=preview(trial,action.id,action.x,action.z,action.rotation,action.tipped);
        assert.equal(fit.kind,'fit');
        assert.equal(fit.y,action.y);
      } else if (action.action==='lift') assert.equal(action.id,id);
      else assert.equal(action.action,'busy',board.id);
      assert.ok(undo(state));
      if (++checked===10) break moves;
    }
  }
  assert.ok(checked>0);
}
