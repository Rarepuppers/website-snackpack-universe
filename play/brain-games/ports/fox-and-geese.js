// Row-major 7 × 7 cross. Even intersections also carry diagonal lines.
export const cells=Array.from({length:49},(_,i)=>i).filter(i=>i%7>=2&&i%7<=4||i>=14&&i<35)
const links=new Map(cells.map(i=>[i,cells.filter(j=>{
  const dx=Math.abs(i%7-j%7),dy=Math.abs(Math.floor(i/7)-Math.floor(j/7))
  return dx+dy===1||dx===1&&dy===1&&i%2===0
})]))
export const lines=cells.flatMap(i=>links.get(i).filter(j=>j>i).map(j=>[i,j]))
export const names=['Geese','Fox']
export function start(mode){
  const s={mode,turn:0,fox:24,flock:cells.filter(i=>i<=21||i===27),moves:0,quiet:0,log:'Geese move first.'}
  return {...s,seen:{[key(s)]:1}}
}
function key(s){return [s.turn,s.fox,...s.flock].join(',')}
function options(s,p){
  const free=i=>i!==s.fox&&!s.flock.includes(i)
  const list=[]
  for(const from of p?[s.fox]:s.flock){
    for(const to of links.get(from)){
      if(!p&&Math.floor(to/7)<Math.floor(from/7))continue
      if(free(to))list.push({from,to})
      else if(p){
        const landing=to+to-from
        if(links.get(to).includes(landing)&&free(landing))list.push({from,to:landing,over:to})
      }
    }
  }
  return list
}
export const legal=s=>s.result?[]:options(s,s.turn)
function step(s,m){
  const n={...s,turn:1-s.turn,moves:s.moves+1}
  n.quiet=m.over!=null||(!s.turn&&m.to-m.from>1)?0:s.quiet+1
  if(s.turn){
    n.fox=m.to
    n.flock=s.flock.filter(i=>i!==m.over)
    n.log=m.over!=null?'Fox caught a goose.':'Fox stepped away.'
  }else{
    n.flock=s.flock.map(i=>i===m.from?m.to:i).sort((a,b)=>a-b)
    n.log='A goose moved.'
  }
  return n
}
export function move(s,from,to){
  const m=legal(s).find(x=>x.from===from&&x.to===to)
  if(!m)return s
  const n=step(s,m),id=key(n)
  n.seen={...s.seen,[id]:(s.seen[id]||0)+1}
  if(n.flock.length<=2)n.result='Fox wins · only two geese remain!'
  else if(!options(n,n.turn).length)n.result=n.turn?'Geese win · the fox is trapped!':'Fox wins · no goose can move!'
  else if(n.seen[id]===3)n.result='Draw · same position three times.'
  else if(n.quiet>=40)n.result='Draw · 40 moves without progress.'
  return n
}
function value(s){
  const escapes=options(s,1)
  if(!escapes.length)return -10000
  if(s.flock.length<=2||!options(s,0).length)return 10000
  const distance=s.flock.reduce((v,i)=>v+Math.abs(i%7-s.fox%7)+Math.abs(Math.floor(i/7)-Math.floor(s.fox/7)),0)
  return -s.flock.length*100+escapes.length*4+escapes.filter(m=>m.over!=null).length*18+distance/3
}
// Compare each move with the strongest reply for the other side.
export function choose(s){
  const sign=s.turn?1:-1
  let best=-Infinity,choice
  for(const m of legal(s)){
    const n=step(s,m)
    const replies=options(n,n.turn)
    let score=replies.length&&n.flock.length>2?Math.min(...replies.map(reply=>sign*value(step(n,reply)))):sign*value(n)
    score+=Math.random()*1.3-(s.seen[key(n)]||0)*10
    if(score>best){choice=m;best=score}
  }
  return choice
}
