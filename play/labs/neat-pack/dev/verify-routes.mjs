import { checkStep } from './check-witness.mjs';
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
import { alternateRequests,replayBoards } from '../replay.js';
import { lunchboxClub } from '../lunchbox-club.js';
import { collections } from '../collections.js';
import { travelItems } from '../travel.js';
import { cafeItems } from '../cafe.js';
import { validateCatalogue } from '../catalogue.js';
import { hintAction,solve } from '../solver.js';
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
// Compare occupied groups by prop, ignoring copy identity, turn aliases, order
// and every reflection or rotation of the entire rectangular footprint.
function layoutKey(game) {
  const [w,d] = game.size;
  const variants = [];
  for (const flipX of [false,true]) for (const flipZ of [false,true])
    for (const swap of w===d ? [false,true] : [false]) {
      const pieces = [...game.placements].map(([id,p])=>{
        const cells = p.cells.map(([x,z,y])=>{
          const a=flipX?w-1-x:x, b=flipZ?d-1-z:z;
          return y*w*d+(swap ? a*w+b : b*w+a);
        });
        return game.items[id].prop+':'+cells.sort((a,b)=>a-b).join(',');
      });
      variants.push(pieces.sort().join('|'));
    }
  return variants.sort()[0];
}
assert.equal(boards.filter(b=>b.secondSolution).length,8);
const reports = [...boards,...alternateRequests].map(board=>{
  const started = performance.now();
  const {id} = board;
  const paid = board.fullGame || board===secretLevel || (story.includes(board) && board.world>1 && id!=='w2-01');
  const report = {id,access:paid?'paid':'free',hash:hash(JSON.stringify([engine,props,board])),
    witness:[],nodes:null,uniqueness:'untested',clear:false,threeStars:false};
  try {
    if (board.original) {
      const original = replayBoards.find(b=>b.id===board.original);
      const usual = createGame(board,props);
      for (const move of original.solution) assert.ok(apply(usual,{...move,action:'place'}));
      assert.equal(score(usual).house,false,'Original route already meets the new request');
    }
    const g = createGame(board,props);
    for(let i=0;i<4*board.items.length && !complete(g);i++) {
      const step = hintAction(g);
      if (step.action==='busy') throw Error('budget exceeded');
      if (board.original || board.collection==='cafe' || board.secondSolution) checkStep(g,step);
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
    let second = board.secondSolution;
    if (board.collection==='cafe' || board.original || ['w2-19','w2-20','w2-23'].includes(id)) {
      // Separate destination-only search from the playable witness above.
      report.search = [1,3].map(minStars=>{
        const {solutions,nodes,timedOut} = solve(createGame(board,props),{minStars,maxNodes:24000});
        // Both specials start with loose pieces. Independently replay the
        // solver's full stack as a second route without shipping its answer.
        if (board.special && minStars===3) {
          assert.ok(!board.inbound && solutions.length);
          second = solutions[0];
        }
        return {minStars,nodes,status:solutions.length?'verified':timedOut?'budget exceeded':'exhausted without solution'};
      });
    }
    if (second) {
      const alt = createGame(board,props);
      report.secondWitness = second.map(move=>({...move,action:'place'}));
      for (const step of report.secondWitness) {
        checkStep(alt,step);
        assert.ok(apply(alt,step));
        const save={boards:{}};
        saveBoard(save,alt);
        const resumed=restoreBoard(board,props,save.boards[id]);
        assert.deepEqual([...resumed.placements],[...alt.placements]);
        assert.ok(undo(resumed) && apply(resumed,step));
        if (board.secondSolution && !complete(resumed)) {
          const hint=hintAction(resumed);
          assert.equal(hint.action,'place');
          assert.ok(apply(resumed,hint));
        }
      }
      assert.equal(score(alt).stars,3);
      assert.notEqual(layoutKey(g),layoutKey(alt));
      report.uniqueness='multiple verified';
    }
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
const free = reports.slice(0,boards.length).filter(r=>r.access==='free').length;
console.log(JSON.stringify({engine,free,paid:boards.length-free,alternates:alternateRequests.length,reports}));
console.error(reports.filter(r=>r.status==='verified').length+'/'+reports.length+' three-star routes including alternates, '+free+' free scored boards');
