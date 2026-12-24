import {best,bySuit,glyph,names,pack,plural,random,range,total,who} from './kit.js'
export const theme='felt'
const value=c=>c.rank===1?11:Math.min(10,c.rank)
export const score=h=>h.length===3&&h.every(c=>c.rank===h[0].rank)?30.5:Math.max(...[...'CDSH'].map(x=>total(h.filter(c=>c.suit===x),value)))
const text=v=>v===30.5?'30½':v
export function start(mode,old){
  const c=pack(),lives=old?.lives||[3,3,3,3],inn=range(4).filter(p=>lives[p]>0),first=old?inn.find(p=>p>old.first)??inn[0]:random(4)
  return {mode,hands:range(4).map(p=>lives[p]>0?c.splice(0,3).sort(bySuit):[]),open:[c.pop()],stock:c,lives,first,turn:first,phase:'draw',knock:null,fresh:null,log:(first?names[first]+' starts.':'You start.'),result:''}
}
const alive=s=>range(4).filter(p=>s.lives[p]>0)
export const auto=s=>s.turn>0&&s.phase!=='between'
export const pace=s=>s.phase==='draw'?750:650
export const legal=s=>s.result?[]:s.phase==='between'?['next']:s.phase==='draw'?['stock','open',...(s.knock===null?['knock']:[])]:s.hands[s.turn].flatMap((c,i)=>c.id===s.barred?[]:[i])
const trim=h=>best(range(h.length),i=>score(h.filter((_,j)=>j!==i))-value(h[i])/100)
export function choose(s){
  if(s.phase==='between')return 'next'
  const h=s.hands[s.turn],now=score(h)
  if(s.phase==='drop')return best(legal(s),i=>score(h.filter((_,j)=>j!==i))-value(h[i])/100)
  const swap=[...h,s.open.at(-1)],i=trim(swap),gain=score(swap.filter((_,j)=>j!==i))-now
  if(s.knock===null&&now>=(s.mode==='sharp'?27:29)-Math.min(4,Math.floor((52-s.stock.length)/12)))return 'knock'
  return gain>=3||gain>0&&now>22?'open':'stock'
}
function end(n,out){
  const inn=alive(n),marks=n.hands.map(score),low=Math.min(...inn.map(p=>marks[p])),lost=out===undefined?inn.filter(p=>marks[p]===low):inn.filter(p=>p!==out)
  n.marks=marks
  // A knocker with the worst hand pays double.
  for(const p of lost)n.lives[p]-=out===undefined&&p===n.knock?2:1
  n.lives=n.lives.map(v=>Math.max(0,v))
  n.log=out===undefined?new Intl.ListFormat('en-GB').format(lost.map(p=>p?names[p]:'You'))+(lost.length>1||!lost[0]?' lose':' loses')+' with '+text(low)+'.':(out?names[out]+' has 31!':'You have 31!')+' Everyone else loses a life.'
  const left=alive(n)
  if(n.mode==='hand')n.result=lost.includes(0)?'You lost this hand.':'You are safe with '+text(marks[0])+'!'
  else if(!n.lives[0])n.result='You are out of lives.'
  else if(left.length===1)n.result='You win! Everyone else is out.'
  else n.phase='between'
  if(!left.length)n.result='Everyone ran out together. A draw!'
  return n
}
export function advance(s,m){
  if(!legal(s).includes(m))return s
  if(m==='next')return start(s.mode,s)
  const n=structuredClone(s),p=s.turn
  if(m==='knock'){n.knock=p;n.log=who(p,'knock')+'. Everyone else gets one more turn.'}
  else if(s.phase==='draw'){
    const c=m==='stock'?n.stock.pop():n.open.pop()
    n.hands[p]=[...n.hands[p],c].sort(bySuit)
    n.barred=m==='open'?c.id:null
    n.fresh=c.id
    n.phase='drop'
    n.log=who(p,'take')+' '+(m==='stock'?'a card from the stock.':glyph(c)+'.')
    return n
  }else{
    const [c]=n.hands[p].splice(m,1)
    n.open.push(c)
    n.fresh=null
    n.log=who(p,'drop')+' '+glyph(c)+'.'
    if(score(n.hands[p])===31)return end(n,p)
  }
  const inn=alive(n)
  n.turn=inn.find(q=>q>p)??inn[0]
  n.phase='draw'
  if(n.turn===n.knock||!n.stock.length)return end(n)
  return n
}
const hearts=v=>'♥'.repeat(v)||'out'
export function draw(s,k){
  for(const p of [1,2,3])k.seat(p,names[p]+' '+hearts(s.lives[p]),{on:s.turn===p&&s.phase!=='between'&&!s.result,idle:!s.lives[p]})
  k.stat('You '+hearts(s.lives[0]))
  if(s.marks){
    k.standings('Hands',range(4).filter(p=>s.hands[p].length).sort((a,b)=>s.marks[b]-s.marks[a]).map(p=>[p,names[p],s.hands[p].map(glyph).join(' '),text(s.marks[p])]))
    k.log(s.log)
    if(!s.result){k.say('Last player with lives wins.');k.act('Next hand','next','next')}
    return
  }
  const mine=!s.turn,mid=k.box('k-centre id-table'),d=mine&&s.phase==='draw'
  k.cell(mid,s.stock.length,{id:'stock',button:true,move:d?'stock':undefined,cls:'k-back'+(d?' playable':''),label:'Stock, '+plural(s.stock.length,'card')})
  if(s.open.length)k.face(mid,s.open.at(-1),{id:'open',move:d?'open':undefined})
  k.log(s.log)
  const row=k.box('shed-hand')
  s.hands[0].forEach((c,i)=>k.face(row,c,{id:'hand-'+i,move:mine&&s.phase==='drop'&&legal(s).includes(i)?i:undefined,cls:c.id===s.fresh?'fresh':''}))
  k.box('sc-info','Your hand is worth '+text(score(s.hands[0])))
  if(!mine)return
  k.say(d?'Take a card'+(s.knock===null?', or knock if your hand is good.':'. This is your last turn.'):'Drop one card.')
  if(d)k.act('Knock',s.knock===null?'knock':null,'knock','')
}
