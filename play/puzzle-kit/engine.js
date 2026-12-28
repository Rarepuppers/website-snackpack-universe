// A board is a pure function of its edition and UTC day (or practice number).
export function random(seed){
  let x=(seed^0xa31fb71)>>>0
  return n=>{
    x=(x+0x6D2B79F5)>>>0
    let t=Math.imul(x^x>>>15,x|1)
    t^=t+Math.imul(t^t>>>7,t|61)
    return Math.floor(((t^t>>>14)>>>0)/4294967296*n)
  }
}
export function mix(source,roll){
  const out=[...source]
  for(let i=out.length-1;i>0;i--){
    const j=roll(i+1)
    ;[out[i],out[j]]=[out[j],out[i]]
  }
  return out
}
export const range=n=>Array.from({length:n},(_,i)=>i)
export const near=(a,b,w)=>Math.abs(a-b)===w||Math.abs(a-b)===1&&Math.floor(a/w)===Math.floor(b/w)
export const pair=(digits,a,b)=>[digits[a],digits[b]].sort().join('')
export function edition(id,data,day,size=6){
  const roll=random(day)
  if(id==='word-groups'){
    const groups=[]
    const words=new Set()
    for(const [title,pool] of mix(data,roll)){
      if(pool.some(w=>words.has(w)))continue
      const set=mix(pool,roll).slice(0,4)
      groups.push({title,set})
      pool.forEach(w=>words.add(w))
      if(groups.length===4)break
    }
    return {groups,initial:{order:mix(groups.flatMap(g=>g.set),roll),found:[],picked:[]}}
  }
  if(id==='honeycomb'){
    const [centre,root,hints]=data.hives[(day*97)%data.hives.length]
    return {centre,root,hints:mix(hints,roll),valid:new Set(data.words.split(' ')),
      initial:{letters:mix([...new Set(root)].filter(c=>c!==centre),roll),found:[],entry:''}}
  }
  const entry=data[day%data.length]
  if(id==='word-squares'){
    const rows=entry.map(w=>{
      let row
      do row=mix(w,roll).join('');while(row===w)
      return row
    })
    return {answer:entry.join(''),initial:{cells:rows.join(''),picked:null}}
  }
  if(id==='domino-pairs'){
    const [digits,flat]=entry
    return {digits,solution:range(15).map(i=>flat.slice(i*2,i*2+2)),initial:{pairs:[],picked:null}}
  }
  const [path,clues]=entry
  const fixed=new Map(clues.map(i=>[path[i],[path[i-1],path[i+1]]]))
  const counts=f=>range(size).map(i=>path.filter(v=>f(v)===i).length)
  return {size,path,fixed,rows:counts(v=>Math.floor(v/size)),cols:counts(v=>v%size),initial:{route:[path[0]],marks:[]}}
}
export function allowedTrack(puzzle,route,i){
  const last=route.at(-1)
  if(!near(last,i,puzzle.size)||route.includes(i)||last===puzzle.path.at(-1))return false
  return (!puzzle.fixed.has(last)||puzzle.fixed.get(last).includes(i))&&
    (!puzzle.fixed.has(i)||puzzle.fixed.get(i).includes(last))
}
export function swap(text,a,b){
  const cells=[...text]
  ;[cells[a],cells[b]]=[cells[b],cells[a]]
  return cells.join('')
}
