import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const ctx={Math:Object.create(Math)}
let seed=51996
ctx.Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
runInNewContext(readFileSync(new URL('rules.js',import.meta.url),'utf8'),ctx)
const {Gin:G,Mancala:M,Boxes:B}=ctx
const tally={gin:0,mancala:0,boxes:0,layoffs:0,undercuts:0,captures:0,extraTurns:0,double:0}
// Try one layoff at a time, re-evaluating the defender's hand after each
// removal. This independent check never uses the scorer's extension groups.
function bestDefense(cards, melds) {
  let best=G.analyze(cards).deadwoodValue
  const rank=c=>c.r===14?1:c.r
  for(const c of cards) for(const m of melds){
    const ranks=m.map(rank)
    const fits=m.every(d=>d.r===m[0].r) ? c.r===m[0].r :
      c.s===m[0].s && [Math.min(...ranks)-1,Math.max(...ranks)+1].includes(rank(c))
    if(fits)best=Math.min(best,bestDefense(cards.filter(d=>d!==c),melds.map(x=>x===m?[...x,c]:x)))
  }
  return best
}
// 5 clubs fits the set of fives or extends 2–4 clubs. Only extending the
// run lets the 6 follow and turns a 5-point knock into a 26-point undercut.
const hand=(...pairs)=>pairs.map(([r,s])=>({r,s}))
const mine=hand([2,0],[3,0],[4,0],[5,1],[5,2],[5,3],[11,0],[11,1],[11,2],[9,3],[13,3])
const theirs=hand([5,0],[6,0],[12,0],[12,1],[12,2],[12,3],[10,0],[10,1],[10,2],[8,2])
const example=G.knock({...G.createGame('standard',50),phase:'discard',hands:[mine,theirs]},mine[10])
assert.equal(example.result.kind,'undercut')
assert.equal(example.result.points,26)
assert.equal(example.result.laidOff.map(G.cardLabel).join(' '),'5♣ 6♣')
let b=B.create(3,true)
assert.ok(B.snap(b,0.02,0.01).ambiguous)
assert.equal(B.snap(b,0.5,0.5),null)
for(const id of [0,1,3,4,12,14])b=B.play(b,id)
assert.equal(B.play(b,0),b)
const pair=B.play(b,13)
assert.equal(pair.score[b.turn],2)
assert.equal(pair.turn,b.turn)
assert.equal(B.restore('{"n":3,"moves":[0,0],"local":false}'),null)
for(const n of [3,4])for(const local of [true,false])for(let t=0;t<100;t++){
  let s=B.create(n,local)
  while(!s.finished){
    const ids=s.edges.flatMap((owner,i)=>owner===-1?[i]:[])
    const id=(!local&&s.turn)?B.cpu(s):ids[Math.floor(ctx.Math.random()*ids.length)]
    const next=B.play(s,id)
    assert.notEqual(next,s)
    const diff=next.score[s.turn]-s.score[s.turn]
    if(diff===2)tally.double++
    assert.equal(next.turn,diff?s.turn:1-s.turn)
    assert.equal(next.boxes.filter(v=>v!==-1).length,next.score[0]+next.score[1])
    s=next
  }
  assert.equal(s.moves.length,2*n*(n+1))
  assert.equal(s.score[0]+s.score[1],n*n)
  assert.deepEqual(B.restore(JSON.stringify(s)),s)
  tally.boxes++
}
const start=M.createGame('standard')
assert.equal(M.sow(start,6),start)
assert.equal(M.sow(start,1.5),start)
assert.ok(M.sow(start,2).extraTurn)
const finish=M.sow({...start,board:[0,0,0,0,0,1,20,4,4,4,4,4,4,3]},5)
assert.equal(finish.swept,24)
assert.equal(finish.extraTurn,false)
for(const level of ['casual','standard','sharp']){
  for(let i=0;i<100;i++){
    let s=M.createGame(level)
    for(let step=0;s.phase==='playing';step++){
      assert.ok(step<400,'Mancala '+seed)
      const moves=M.legalMoves(s.board,s.turn)
      const id=s.turn?M.aiChoosePit(s,{maxNodes:200,budgetMs:10000}):moves[Math.floor(ctx.Math.random()*moves.length)]
      const next=M.sow(s,id)
      assert.notEqual(s,next)
      assert.equal(next.lastSown.length,s.board[id])
      assert.ok(!next.lastSown.includes(s.turn?6:13))
      assert.equal(next.board.reduce((a,b)=>a+b),48)
      if(next.extraTurn){tally.extraTurns++;assert.equal(next.turn,s.turn)}
      if(next.captured)tally.captures++
      s=next
    }
    assert.equal(s.board[6]+s.board[13],48)
    tally.mancala++
  }
  for(let i=0;i<10;i++){
    let g=G.createGame(level,50)
    for(let step=0;g.phase!=='gameover';step++){
      assert.ok(step<1500,'Gin '+seed)
      if(g.phase==='roundover'){g=G.nextRound(g);continue}
      const pickup=G.drawFromDiscard(g)
      if(pickup!==g)assert.equal(G.discardCard(pickup,pickup.justDrew),pickup)
      const drawn=G.aiDraw(g)
      const next=G.aiDiscardOrKnock(drawn)
      assert.notEqual(next,drawn)
      const all=[...next.hands.flat(),...next.discard,...next.stock]
      assert.equal(all.length,52)
      assert.equal(new Set(all.map(G.cardId)).size,52)
      if(next.result){
        const r=next.result
        if(r.kind!=='draw'){
          const off=r.laidOff.reduce((v,c)=>v+G.cardValue(c),0)
          const defender=next.hands[1-r.knocker]
          const targets=r.kind==='gin'?[]:G.analyze(next.hands[r.knocker]).melds
          assert.equal(bestDefense(defender,targets),r.oppDeadwood)
          assert.equal(G.analyze(defender.filter(c=>!r.laidOff.includes(c))).deadwoodValue,r.oppDeadwood)
          assert.equal(r.points,Math.abs(r.knockerDeadwood-r.oppDeadwood)+(r.kind==='knock'?0:25))
          if(r.kind==='gin')assert.equal(off,0)
          if(off)tally.layoffs++
          if(r.kind==='undercut')tally.undercuts++
          assert.equal(next.scores[r.winner],g.scores[r.winner]+r.points)
        }
      }
      g=next
    }
    assert.ok(g.scores[g.winner]>=50)
    tally.gin++
  }
}
for(const count of Object.values(tally))assert.ok(count>0)
console.log(tally)
