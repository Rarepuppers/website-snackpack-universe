import {best,glyph,names,pack,plural,random,range,shuffle,who} from './kit.js'
export const theme='felt'
const goal={quick:10,classic:20}
// Kings are wild. Centre piles climb from ace to queen.
export function start(mode){
  const c=pack(2),piles=[0,1].map(()=>c.splice(0,goal[mode])),turn=random(2)
  return {mode,turn,piles,hands:[c.splice(0,5),c.splice(0,5)],side:[0,1].map(()=>[[],[],[],[]]),centre:[[],[],[],[]],stock:c,turns:0,log:(turn?names[1]+' starts.':'You start.'),result:''}
}
const need=(s,i)=>s.centre[i].length+1
const cardAt=(s,from,p=s.turn)=>from==='goal'?s.piles[p].at(-1):from[0]==='h'?s.hands[p][from[1]]:s.side[p][from[1]].at(-1)
export function legal(s){
  if(s.result)return []
  const p=s.turn,from=['goal',...s.hands[p].map((_,i)=>'h'+i),...range(4).filter(i=>s.side[p][i].length).map(i=>'s'+i)]
  const plays=from.flatMap(f=>{const c=cardAt(s,f);return range(4).filter(i=>c.rank===13||c.rank===need(s,i)).map(i=>[f,'c'+i])})
  return [...plays,...s.hands[p].flatMap((_,i)=>range(4).map(j=>['h'+i,'s'+j]))]
}
function refill(n,p){
  while(n.hands[p].length<5&&n.stock.length)n.hands[p].push(n.stock.pop())
}
export function advance(s,m){
  if(!legal(s).some(x=>String(x)===String(m)))return s
  const n=structuredClone(s),p=s.turn,[from,to]=m,c=from==='goal'?n.piles[p].pop():from[0]==='h'?n.hands[p].splice(from[1],1)[0]:n.side[p][from[1]].pop()
  if(to[0]==='c'){
    const i=to[1]
    n.centre[i].push(c)
    n.log=who(p,'play')+' '+glyph(c)+(from==='goal'?' from '+(p?'the':'your')+' goal pile.':'.')
    if(n.centre[i].length===12){n.stock=[...shuffle(n.centre[i]),...n.stock];n.centre[i]=[];n.log+=' That pile is finished.'}
    if(!n.piles[p].length)n.result=p?'Panda clears the goal pile and wins.':'You cleared your goal pile. You win!'
    else if(!n.hands[p].length)refill(n,p)
    return n
  }
  n.side[p][to[1]].push(c)
  n.turn=1-p
  n.turns++
  n.log=who(p,'put')+' '+glyph(c)+' aside.'
  refill(n,1-p)
  if(n.turns>=400||!n.hands[1-p].length){const [a,b]=n.piles.map(x=>x.length);n.result=a===b?'Time to stop. A draw.':'Time to stop. '+(a<b?'You have':'Panda has')+' fewer goal cards.'}
  return n
}
/** Search the plays open this turn for a way to free the goal card. */
function route(s,depth=7){
  const p=s.turn,plays=legal(s).filter(m=>m[1][0]==='c'),win=plays.find(m=>m[0]==='goal')
  if(win)return [win]
  if(!depth)return null
  const seen=new Set()
  for(const m of plays){
    const c=cardAt(s,m[0]),key=c.rank+m[1]
    if(seen.has(key))continue
    seen.add(key)
    const n=advance(s,m)
    if(n.result||n.hands[p].length===5&&s.hands[p].length===1)return [m]
    const rest=route(n,Math.min(depth-1,c.rank===13?2:depth-1))
    if(rest)return [m,...rest]
  }
  return null
}
export function choose(s){
  const p=s.turn,way=route(s,s.hands[p].length>5?3:5)
  if(way)return way[0]
  const list=legal(s),target=s.piles[1-p].at(-1).rank
  // Safe plays that empty the hand without helping the rival's goal card.
  const plays=list.filter(m=>m[1][0]==='c'&&cardAt(s,m[0]).rank!==13&&need(s,m[1][1])+1!==target)
  if(plays.length)return best(plays,m=>m[0][0]==='h'?2:1)
  return best(list.filter(m=>m[1][0]==='s'),m=>{
    const c=cardAt(s,m[0]),top=s.side[p][m[1][1]].at(-1)
    return (c.rank===13?-60:0)+(!top?4:top.rank===c.rank?12:top.rank===c.rank+1?16:-Math.abs(top.rank-c.rank)-(top.rank<c.rank?6:0))+c.rank*.4
  })
}
export const pace=()=>800
export function draw(s,k){
  k.seat(1,'Panda · '+plural(s.piles[1].length,'goal card')+' left',{on:s.turn===1&&!s.result})
  k.stat('You · '+s.piles[0].length+' left')
  const mine=!s.turn&&!s.result,from=k.picked[0],o=mine?legal(s):[],go=to=>o.find(m=>m[0]===from&&m[1]===to)
  const slot=(row,c,x,text='')=>c?k.face(row,c,x):k.cell(row,text,{...x,button:x.move!==undefined,cls:'pt-slot '+(x.cls||'')})
  const foe=k.box('sm-row small')
  slot(foe,s.piles[1].at(-1),{cls:'goal'})
  s.side[1].forEach(x=>slot(foe,x.at(-1),{}))
  const mid=k.box('sm-row')
  s.centre.forEach((x,i)=>{const move=go('c'+i),top=x.at(-1);slot(mid,top&&{...top,rank:x.length},{id:'c'+i,move,cls:move?'landing':'',label:'Centre pile, '+(x.length?'at '+x.length:'empty')},'A')})
  k.log(s.log)
  const tap=(f,x={})=>({...x,id:f,tap:mine?()=>k.pick(from===f?[]:[f]):undefined,cls:(x.cls||'')+(from===f?' chosen':'')})
  const own=k.box('sm-row')
  slot(own,s.piles[0].at(-1),tap('goal',{cls:'goal'}))
  s.side[0].forEach((x,i)=>{const move=go('s'+i),f='s'+i;slot(own,x.at(-1),move?{id:f,move,cls:'landing'}:x.length?tap(f):{id:f,label:'Empty side pile'})})
  const row=k.box('shed-hand')
  s.hands[0].forEach((c,i)=>k.face(row,c,tap('h'+i)))
  if(mine)k.say(from===undefined?'Play onto the centre, or put a hand card aside to end your turn.':'Choose a glowing pile.')
}
export const clicks=(s,m)=>[m[0],m[1]]
