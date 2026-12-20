// Replay through the same source, parking and placement rules as the player.
// stdout is a build artifact, never a runtime network dependency.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { catalogue } from './solve.mjs';
import { levels } from '../levels.js';
import { contentLevels } from '../content-levels.js';
import { fridgeExpansion,depotExpansion } from '../expansion-levels.js';
import { secretLevel } from '../daily.js';
import { replayBoards } from '../replay.js';
import { lunchboxClub } from '../lunchbox-club.js';
import { collections } from '../collections.js';
import { travelItems } from '../travel.js';
import { cafeItems } from '../cafe.js';
import { validateCatalogue } from '../catalogue.js';
import { hintAction } from '../solver.js';
import { createGame,drop,lift,unpack,complete,score,undo } from '../engine.js';
import { saveBoard,restoreBoard } from '../save.js';

const props = {...catalogue,...validateCatalogue(travelItems),...validateCatalogue(cafeItems)};
const story = [...levels,...contentLevels,...fridgeExpansion,...depotExpansion];
const boards = [...story,secretLevel,...replayBoards,...lunchboxClub,...collections(props)];
assert.equal(new Set(boards.map(b=>b.id)).size,boards.length);
const hash = data => createHash('sha256').update(data).digest('hex');
const engine = hash(['engine','solver','catalogue','save'].map(file=>
  readFileSync(new URL('../'+file+'.js',import.meta.url),'utf8')).join('\n'));
function apply(game,{action,id,x,z,rotation,tipped}) {
  if (action==='lift') return lift(game,id);
  if (action==='unpack') return unpack(game,id);
  return action==='place' && drop(game,id,x,z,rotation,tipped);
}
const reports = boards.map(board=>{
  const started = performance.now();
  const {id} = board;
  const paid = board.fullGame || board===secretLevel || (story.includes(board) && board.world>1 && id!=='w2-01');
  const report = {id,access:paid?'paid':'free',hash:hash(JSON.stringify([engine,props,board])),
    witness:[],nodes:null,uniqueness:'untested',clear:false,threeStars:false};
  try {
    const g = createGame(board,props);
    for(let i=0;i<4*board.items.length && !complete(g);i++) {
      const step = hintAction(g);
      if (step.action==='busy') throw Error('budget exceeded');
      assert.ok(apply(g,step),JSON.stringify(step));
      report.witness.push(step);
      const save = {boards:{}};
      saveBoard(save,g);
      const resumed = restoreBoard(board,props,save.boards[id]);
      assert.deepEqual([...resumed.placements],[...g.placements]);
      assert.deepEqual([...resumed.parked],[...g.parked]);
      assert.ok(undo(resumed) && apply(resumed,step));
    }
    report.clear = complete(g);
    report.threeStars = score(g).stars===3;
    assert.ok(report.threeStars);
    report.status='verified';
  } catch (error) {
    report.status = error.message==='budget exceeded' ? error.message : 'invalid route';
    report.failureStep = report.witness.length+1;
    console.error(id,report.failureStep,error.message);
    process.exitCode=1;
  }
  report.ms = performance.now()-started;
  return report;
});
const free = reports.filter(r=>r.access==='free').length;
console.log(JSON.stringify({engine,free,paid:boards.length-free,reports}));
console.error(reports.filter(r=>r.status==='verified').length+'/'+boards.length+' three-star routes, '+free+' free');
