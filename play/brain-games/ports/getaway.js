import {best,bySuit,glyph,high,names,pack,plural,range,who} from './kit.js'
import {table} from './tricks.js'
export const theme='felt'
export function start(mode){
  const c=pack(),n=4,hands=range(n).map(()=>c.splice(0,13).sort(bySuit)),turn=hands.findIndex(h=>h.some(x=>x.rank===1&&x.suit==='S'))
  return {mode,hands,trick:[],order:[],turn,phase:'play',first:true,broke:null,out:[],turns:0,log:who(turn,'hold')+' the ace of spades and '+(turn?'leads':'lead')+' it.',result:''}
}
export const legal=s=>{
  if(s.result)return []
  if(s.phase==='took')return ['collect']
  const h=s.hands[s.turn],all=h.map((_,i)=>i)
  if(!s.trick.length)return s.first?all.filter(i=>h[i].rank===1&&h[i].suit==='S'):all
  const own=all.filter(i=>h[i].suit===s.trick[0].c.suit)
  return own.length?own:all
}
export const auto=s=>s.phase==='took'||s.turn>0
export const pace=s=>s.phase==='took'?1200:s.hands[0].length?520:150
const topOf=s=>s.trick.filter(x=>x.c.suit===s.trick[0].c.suit).reduce((a,b)=>high(b.c)>high(a.c)?b:a)
const live=s=>range(4).filter(p=>!s.out.includes(p))
export function advance(s,m){
  if(!legal(s).includes(m))return s
  const n=structuredClone(s),p=s.turn
  if(m==='collect'){
    const w=s.took
    if(s.broke!==null)n.hands[w]=[...n.hands[w],...s.trick.map(x=>x.c)].sort(bySuit)
    n.trick=[]
    n.first=false
    n.broke=null
    n.phase='play'
    n.turns++
    for(const q of live(n))if(!n.hands[q].length)n.out.push(q)
    const left=live(n)
    if(left.length<=1){
      const last=left[0]??w
      n.result=last?names[last]+' is left behind. You got away!':'You are left behind this time.'
      return n
    }
    if(n.turns>=250){n.result='Time to stop. '+names[best(left,q=>n.hands[q].length)]+' holds the most cards.';return n}
    n.turn=n.out.includes(w)?left.find(q=>q>w)??left[0]:w
    return n
  }
  const [c]=n.hands[p].splice(m,1)
  n.trick.push({p,c})
  n.log=who(p,'play')+' '+glyph(c)+'.'
  const off=n.trick[0].c.suit!==c.suit
  n.order=s.trick.length?s.order:live(s)
  // Someone without the suit ends the trick, except on the very first one.
  if(off&&!s.first||n.trick.length===n.order.length){
    n.phase='took'
    n.broke=off&&!s.first?p:null
    n.took=topOf(n).p
    n.log=n.broke===null?'Everyone followed. The trick is thrown away and '+(n.took?names[n.took]+' leads.':'you lead.'):who(p,'break')+' the trick. '+(n.took?names[n.took]+' picks':'You pick')+' up '+plural(n.trick.length,'card')+'.'
    return n
  }
  do n.turn=(n.turn+1)%4
  while(n.out.includes(n.turn))
  return n
}
export function choose(s){
  const o=legal(s),h=s.hands[s.turn]
  if(s.phase==='took'||o.length===1)return o[0]
  if(!s.trick.length)return best(o,i=>-high(h[i])+h.filter(c=>c.suit===h[i].suit).length*.6)
  const led=s.trick[0].c.suit
  if(h[o[0]].suit!==led)return best(o,i=>high(h[i]))
  const top=high(topOf(s).c),under=o.filter(i=>high(h[i])<top)
  return under.length?best(under,i=>high(h[i])):best(o,i=>s.trick.length===s.order.length-1?high(h[i]):-high(h[i]))
}
export function draw(s,k){
  for(const p of [1,2,3])k.seat(p,names[p]+' · '+(s.out.includes(p)?'away!':s.hands[p].length),{on:s.turn===p&&s.phase==='play'&&!s.result,idle:s.out.includes(p)})
  table(s,k,'Get rid of every card')
  k.log(s.log)
  const row=k.box('shed-hand'+(s.hands[0].length>14?' tight':'')),o=!s.turn&&s.phase==='play'?legal(s):[]
  s.hands[0].forEach((c,i)=>k.face(row,c,{id:'hand-'+i,move:o.includes(i)?i:undefined}))
  if(s.result)return
  if(s.phase==='took')k.say(s.log)
  else if(!s.turn)k.say(!s.trick.length?'Your lead.':s.hands[0].some(c=>c.suit===s.trick[0].c.suit)?'Follow suit.':'You have none of that suit. Break the trick with a high card.')
}
