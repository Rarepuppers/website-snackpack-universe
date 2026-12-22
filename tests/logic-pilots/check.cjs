const assert=require('node:assert/strict')
require('./rules.js')
for(const bank of Object.values(packs)){
  assert.equal(bank.length,24)
  assert.equal(new Set(bank.map(p=>p.id)).size,24)
}
for(const p of packs['star-battle']){
  const board=p.region.map((_,i)=>Number(p.solution.includes(i)))
  assert.equal(stars.countSolutions(p.region,p.n,1),1)
  assert(stars.validate(board,p.region,p.n,1).solved)
  const test=(a,b)=>stars.validate(board.map((_,i)=>Number(i===a||i===b)),p.region,p.n,1).conflict
  assert.match(test(0,7),/touch/)
  assert.match(test(0,5),/Row/)
  assert.match(test(0,30),/Column/)
}
console.log('24 unique Star Battle solutions and conflict checks passed')
for(const p of packs.tents){
  const solution=new Set(p.tents)
  assert(tents.isTentSolved(p,solution))
  assert.equal(tents.tentConflict(p,solution),'')
  assert.match(tents.tentConflict(p,new Set([0,1])),/touch/)
  for(const tree of p.trees){
    const opts=tents.treeOptions(p,tree,new Set(),new Set())
    assert([...opts].some(i=>solution.has(i)))
    assert.equal(tents.treeOptions(p,tree,new Set(),opts).size,0)
  }
}
console.log('24 camps and tree options passed')
for(const p of packs.shikaku){
  const rects=shikaku.solveShikaku(p)
  assert(rects&&shikaku.validateShikaku(p,rects).solved)
  for(const {cell,area} of p.clues){
    assert.match(shikaku.rectangleCue(p,rects,cell),/fits/)
    if(area>1)assert.match(shikaku.rectangleCue(p,{[cell]:shikaku.makeRect(p,cell,cell)},cell),/Need/)
  }
}
console.log('24 Shikaku solutions and area checks passed')
