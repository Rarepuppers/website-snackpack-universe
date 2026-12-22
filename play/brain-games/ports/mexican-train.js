// Reuse the classic Dominoes set and shuffle loaded by this page.
export function start(mode){
  const engine=mode==='nine'?9:6,tiles=globalThis.freshSet(engine)
  tiles.pop() // highest double starts all four lines
  const yard=globalThis.shuffle(tiles)
  return {engine,yard,hands:[0,1,2].map(()=>yard.splice(0,engine===9?10:7)),
    lines:[[],[],[],[]],open:[false,false,false,true],turn:0,cover:null,passes:0,
    drawn:false,last:'',result:''}
}
export const names=['You','Panda','Beakon','Shared']
export const end=(s,k)=>s.lines[k].at(-1)?.b??s.engine
export function legal(s){
  const moves=[]
  if(s.result)return moves
  s.hands[s.turn].forEach(({a,b},i)=>{
    if(s.drawn&&i!==s.hands[s.turn].length-1)return
    s.lines.forEach((_,k)=>{
      if(s.cover!==null?k!==s.cover:k!==s.turn&&!s.open[k])return
      const tip=end(s,k)
      if(tip===a||tip===b)moves.push({i,k,a:tip,b:tip===a?b:a})
    })
  })
  return moves
}
export function advance(s,move){
  if(s.result)return s
  const n=structuredClone(s),p=s.turn,hand=n.hands[p]
  const options=legal(s)
  if(options.length){
    const m=options.find(x=>move?.i===x.i&&move.k===x.k)
    if(!m)return s
    const {i,k,a,b}=m
    hand.splice(i,1)
    n.lines[k].push({a,b})
    if(k===p)n.open[p]=false
    n.last=names[p]+' · '+a+'–'+b+' → '+names[k]
    n.passes=0
    n.drawn=false
    n.cover=a===b?k:null
    if(!hand.length)n.result=names[p]+(p?' wins!':' win!')
    if(n.cover!==null)return n
  }else if(!s.drawn&&n.yard.length){
    hand.push(n.yard.pop())
    n.drawn=true
    n.passes=0
    n.last=names[p]+' drew a tile'
    return n
  }else{
    n.open[p]=true
    n.drawn=false
    n.last=names[p]+' passed'
    if(++n.passes>=3&&!n.yard.length){
      const scores=n.hands.map(h=>h.reduce((sum,t)=>sum+t.a+t.b,0))
      const low=Math.min(...scores)
      n.result='Blocked · '+names.slice(0,3).filter((_,i)=>scores[i]===low).join(' & ')+' lowest with '+low+' pips.'
    }
  }
  n.turn=(p+1)%3
  return n
}
export function choose(s){
  const score=m=>m.a+m.b+(m.k===s.turn?3:0)+(m.a===m.b?2:0)
  return legal(s).sort((a,b)=>score(b)-score(a))[0]
}
