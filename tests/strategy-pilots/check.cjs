const assert=require('node:assert/strict')
const vm=require('node:vm')
require('../logic-pilots/rules.js')
for(const p of packs.binairo){
  const board=p.puzzle.slice()
  assert.equal(binairo.countSolutions(board,p.n),1)
  for(let i=0;!binairo.validate(board,p.n).solved;i++){
    assert(i<36)
    const h=binairo.binairoHint(board,p)
    board[h.index]=h.value
  }
  assert.deepEqual(board,p.solution)
}
assert.match(binairo.validate([0,0,0,...Array(33).fill(-1)],6).conflict,/Three/)
console.log(packs.binairo.length,'Binairo solutions through hints')
for(const p of packs.akari){
  const solution=akari.solveAkari(p)
  assert(akari.isAkariSolved(p,solution))
  assert.equal(akari.lightingCue(akari.numberedWallStates(p,solution),new Set(),0),'All lights in place!')
}
console.log(packs.akari.length,'Akari solutions')
const ctx={}
vm.runInNewContext(require('node:fs').readFileSync(__dirname+'/rules.js','utf8'),ctx)
const M=ctx.Morris
for(let i=0;i<20;i++){
  let g=M.createGame(i%2?'casual':'standard')
  for(let t=0;g.phase!=='gameover';t++){
    assert(t<1500)
    const a=M.aiChooseAction(g,{maxNodes:75,budgetMs:25})
    if(a.kind==='move')assert(M.movablePieces(g).has(a.from))
    let next=a.kind==='place'?M.place(g,a.to):M.move(g,a.from,a.to)
    if(next.awaitingRemoval){
      assert(M.removableTargets(next).includes(a.remove))
      next=M.removePiece(next,a.remove)
    }
    assert.deepEqual(next,M.aiApply(g,a))
    assert.notEqual(next,g)
    g=next
  }
}
console.log('20 full Morris bot matches')
