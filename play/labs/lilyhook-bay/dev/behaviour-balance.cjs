// Same encounter stream on both sides of the ten-cast behaviour gate.
const B=require('../engine.js')
for (const line of [0,1]) for(const skill of [.4,.75]){
  const stats=[]
  for(const casts of [9,10]){
    let moves=0,runs=0,pearls=0,count=0,empty=0,bass=0,full=0
    for(let seed=1;seed<=1500;seed++){
      const rng=B.mulberry32(93000+seed)
      const g=B.createCast({casts,seed,water:'lily',weather:'clear',lure:'plain',power:.55+skill*.35+(rng()-.5)*.25,upgrades:{line,hook:0,lantern:0}})
      if(g.run)runs++
      let lag=0,input
      while(g.phase!=='done'&&g.t<300){
        if(lag--<=0){input=B.botInput(g,{skill,rng});lag=Math.round((1-skill)*14)}
        B.step(g,input)
      }
      if(g.phase!=='done'||g.caught.length>g.slots) throw Error(seed)
      if(g.tactic?.at!=null)moves++
      pearls+=B.castValue(g); count+=g.caught.length; empty+=!g.caught.length; full+=g.caught.length===g.slots;bass+=g.caught.filter(f=>f.sp==='bass').length
    }
    stats.push({moves,runs,pearls,count,empty,bass,full})
  }
  const [base,pilot]=stats
  if(!pilot.moves || pilot.runs!==base.runs || (!line && pilot.bass) ||
  ['pearls','count'].some(k=>Math.abs(pilot[k]/base[k]-1)>.02))throw Error(JSON.stringify(stats))
  console.log(line,skill,JSON.stringify(stats))
}
