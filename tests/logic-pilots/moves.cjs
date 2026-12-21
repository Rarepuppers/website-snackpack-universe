require('./rules.js')
module.exports=function moves(slug,p){
  if(slug==='star-battle')return p.solution
  if(slug==='tents')return p.tents
  if(slug==="akari")return [...akari.solveAkari(p)]
  if(slug==="binairo")return p.solution.flatMap((v,i)=>p.puzzle[i]===-1?(v?[i,i]:[i]):[])
  const result=[]
  for(const {clue,r1,c1,r2,c2} of Object.values(shikaku.solveShikaku(p))){
    result.push(clue)
    const opposite=(r1+r2)*p.n+c1+c2-clue
    if(opposite!==clue)result.push(opposite)
  }
  return result
}
