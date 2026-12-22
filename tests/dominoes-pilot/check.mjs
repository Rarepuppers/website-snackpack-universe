import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

let seed=162026;
const math=Object.create(Math);
math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const e={Math:math};
runInNewContext(readFileSync(new URL("rules.js",import.meta.url),"utf8"),e);
const blocked={...e.createGame("standard",50,"block",6,2),line:[{a:0,b:0}],hands:[[{a:1,b:1}],[{a:3,b:6}]]};
assert.equal(e.playTile(blocked,blocked.hands[0][0],"left"),blocked);
const finish=s=>e.passTurn(e.passTurn(s));
assert.equal(finish(blocked).scores.join(), "9,0");
assert.equal(finish({...blocked,hands:[[{a:1,b:3}],[{a:2,b:2}]]}).scores.join(),"0,0");
assert.equal(e.passTurn({...blocked,variant:"draw"}).turn,0);
const tie=finish({...blocked,singleHand:true,hands:[[{a:1,b:3}],[{a:2,b:2}]]});
assert.equal(tie.phase,"gameover");
assert.equal(tie.winner,null);
assert.equal(e.nextHand(tie),tie);
const zero=e.playTile({...blocked,line:[],singleHand:true,hands:[[{a:2,b:3}],[{a:0,b:0}]]},{a:2,b:3},"right");
assert.equal(zero.winner,0);
assert.equal(zero.scores.join(),"0,0");
let matches=0,hands=0,plays=0,blocks=0,draws=0;
for(const single of [false,true])for(const variant of ["block","draw"])for(const level of ["casual","standard","sharp"])for(let i=0;i<100;i++){
  let s=e.createGame(level,50,variant,6,2,single);
  for(let step=0;s.phase!=="gameover";step++){
    assert.ok(step<2000);
    if(s.phase==="handover"){s=e.nextHand(s);continue}
    const moves=e.legalMoves(s,s.turn);
    const before=s;
    if(moves.length){
      const m=e.aiChooseMove(s);
      assert.ok(moves.some(x=>x.tile===m.tile&&x.end===m.end));
      s=e.playTile(s,m.tile,m.end);
      assert.equal(s.line.length,before.line.length+1);
      assert.ok(s.line.every((x,j)=>!j||s.line[j-1].b===x.a));
      plays++;
    }else if(e.canDraw(s)){
      s=e.drawTile(s);
      assert.equal(s.turn,before.turn);
      draws++;
    }else{
      assert.ok(e.mustPass(s));
      s=e.passTurn(s);
    }
    assert.notEqual(s,before);
    const tiles=[...s.line,...s.hands.flat(),...s.boneyard];
    assert.equal(tiles.length,28);
    assert.equal(new Set(tiles.map(({a,b})=>[a,b].sort().join())).size,28);
    if(s.phase!=="playing"){
      hands++;
      const [a,b]=s.hands.map(h=>h.reduce((n,t)=>n+t.a+t.b,0));
      if(s.lastHandReason==="blocked"){
        blocks++;
        assert.equal(s.finishedSeat,a===b?null:a<b?0:1);
      }else assert.equal(s.hands[s.finishedSeat].length,0);
      assert.equal(s.scores[0]-before.scores[0],s.finishedSeat===0?b:0);
      assert.equal(s.scores[1]-before.scores[1],s.finishedSeat===1?a:0);
    }
  }
  if(single){assert.equal(s.hand,1);assert.equal(s.winner,s.finishedSeat)}
  else assert.ok(s.scores[s.winner]>=50);
  matches++;
}
console.log({matches,hands,plays,blocks,draws});

// Guard the additional Vol 1 settings against changes to the shared engine.
let appMatches=0;
for(const players of [2,4])for(const size of [6,9])for(const variant of ["block","draw"])
for(const level of ["casual","standard","sharp"])for(const target of [0,50,100,150]){
  const label=JSON.stringify({seed,players,size,variant,level,target});
  let s=e.createGame(level,target||50,variant,size,players,target===0);
  const seen=new Set();
  for(let step=0;s.phase!=="gameover";step++){
    assert.ok(step<5000,label);
    const key=JSON.stringify([s.hand,s.turn,s.line.length,s.boneyard.length,s.passStreak]);
    assert.ok(!seen.has(key),label);
    seen.add(key);
    if(s.phase==="handover"){
      assert.ok(target>0,label);
      s=e.nextHand(s);
      continue;
    }
    if(e.legalMoves(s,s.turn).length){
      const m=e.aiChooseMove(s);
      s=e.playTile(s,m.tile,m.end);
    }else s=e.canDraw(s)?e.drawTile(s):e.passTurn(s);
    const tiles=[...s.line,...s.hands.flat(),...s.boneyard];
    assert.equal(tiles.length,(size+1)*(size+2)/2,label);
    assert.equal(new Set(tiles.map(({a,b})=>[a,b].sort().join())).size,tiles.length,label);
    assert.ok(s.line.every((x,i)=>!i||s.line[i-1].b===x.a),label);
  }
  if(target)assert.ok(s.scores[s.winner]>=target,label);
  else assert.equal(s.hand,1,label);
  appMatches++;
}
console.log({appMatches});
