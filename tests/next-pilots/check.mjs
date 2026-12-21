import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
let seed=123
const scope={Math:Object.assign(Object.create(Math),{random:()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32})}
vm.runInNewContext(readFileSync(new URL('rules.js',import.meta.url),'utf8'),scope)
const {Eights:E,Five:F,Opponent,Bridges:B,Islands}=scope
for(let i=0;i<300;i++){
  let g=E.start(i%3+2)
  assert.notEqual(g.pile[0].r,8)
  assert.equal(E.restore(JSON.stringify({...g,stock:[]})),null)
  for(let n=0;g.outcome==='playing';n++){
    assert(n<300)
    if(g.hands[g.turn].some(c=>E.fits(g,c)))assert.equal(E.draw(g),g)
    g=E.cpu(g)
    assert(E.restore(JSON.stringify(g)))
  }
  assert.equal(E.cpu(g),g)
}
let hand={...E.start(2),hands:[[{r:8,s:0},{r:2,s:0}],[{r:1,s:1}]]}
assert.equal(E.play(hand,0),hand)
assert.equal(E.play(hand,0,2).suit,2)
assert.equal(E.play({...hand,hands:[hand.hands[0].slice(0,1),hand.hands[1]]},0).outcome,'out')
const blocked={...hand,stock:[],pile:[{r:4,s:2}],suit:2,hands:[[{r:2,s:0}],hand.hands[1]]}
assert.match(E.message(E.draw(E.draw(blocked))),/Blocked · Tie/)
for(const step of [1,15,16,14]){
  const g=F.initialPosition()
  for(let j=0;j<6;j++)if(j!==3)g.board[7+j*step]=1
  assert.equal(F.place(g,7),g)
  const end=F.place(g,7+3*step)
  assert.equal(F.winningLine(end.board,end.last).length,6)
  assert.equal(F.place(end,0),end)
}
for(let i=0;i<5;i++){
  let g=F.initialPosition()
  while(F.statusAfter(g.board,g.last)==='playing'){
    const next=F.place(g,Opponent.chooseMove(g,'casual',{maxNodes:180}))
    assert.notEqual(g,next)
    g=next
  }
}
for(const p of Islands){
  const edges=B.candidateEdges(p), counts=edges.map(()=>0)
  assert(B.isWin(p,edges,p.solution))
  for(let i=0;!B.isWin(p,edges,counts);i++){
    assert(i<=edges.length*3)
    const h=B.nextHashiHint(p,edges,counts)
    counts[h.edge]=h.count
    assert(B.validHashiCounts(p,edges,counts))
  }
}
console.log('Passed 300 hands, 5 bot matches, four overlines and',Islands.length,'Bridges puzzles')

const crossPuzzle={w:3,h:3,islands:[{r:1,c:0,n:1},{r:1,c:2,n:1},{r:0,c:1,n:1},{r:2,c:1,n:1}]}
const crossEdges=B.candidateEdges(crossPuzzle)
assert.equal(B.canSet([1,0],B.crossMapOf(crossEdges),1,1),false)
assert.equal(B.validHashiCounts(crossPuzzle,crossEdges,[1,1]),false)
assert.equal(B.islandCue(2,3),'Remove 1 here.')
assert.equal(B.islandCue(2,2),'Island complete.')
assert.equal(B.islandCue(2,1),'1 more needed.')
