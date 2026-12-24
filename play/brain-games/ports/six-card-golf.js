import {best,glyph,names,pack,plural,range,total,who} from './kit.js'
export const theme='felt'
const value=c=>c.rank===13?0:c.rank===2?-2:Math.min(10,c.rank)
/** Matching columns cancel out. */
export const score=(h,up=range(6))=>total(range(3),i=>{const a=up.includes(i)&&h[i],b=up.includes(i+3)&&h[i+3];return a&&b&&a.rank===b.rank?0:(a?value(a):0)+(b?value(b):0)})
export function start(mode,old){
  const c=pack(),n=mode==='pair'?2:4,first=old?(old.first+1)%n:0
  return {mode,hands:range(n).map(()=>c.splice(0,6)),up:range(n).map(p=>p?[0,4]:[]),open:[c.pop()],stock:c,held:null,phase:'peek',first,turn:0,ending:null,round:(old?.round??-1)+1,scores:old?.scores||Array(n).fill(0),log:'Turn over any two of your cards.',result:''}
}
export const auto=s=>s.turn>0&&s.phase!=='between'
export const pace=s=>s.phase==='draw'?800:700
export const legal=s=>s.result?[]:s.phase==='between'?['next']:s.phase==='peek'?range(6).filter(i=>!s.up[0].includes(i)):s.phase==='draw'?['stock','open']:[...range(6),...(s.barred?[]:['drop'])]
export function choose(s){
  if(s.phase==='between')return 'next'
  if(s.phase==='peek')return legal(s)[0]
  const p=s.turn,h=s.hands[p],up=s.up[p]
  /** Expected change if this card goes to place i. A hidden card is worth about five. */
  const gain=(c,i)=>{
    const j=(i+3)%6,mate=up.includes(j)?h[j]:null,old=up.includes(i)?value(h[i]):5,same=up.includes(i)&&mate?.rank===h[i].rank
    if(mate&&mate.rank===c.rank)return same?-99:old+value(mate)+.5
    return same?-value(c)-value(mate):old-value(c)+(up.includes(i)?0:.6)
  }
  const spot=c=>best(range(6),i=>gain(c,i))
  if(s.phase==='draw'){const c=s.open.at(-1);return gain(c,spot(c))>=3.5?'open':'stock'}
  const i=spot(s.held)
  return !s.barred&&gain(s.held,i)<.5?'drop':i
}
function pass(n,p){
  const size=n.hands.length
  if(n.ending===null&&n.up[p].length===6){n.ending=p;n.log+=' Everyone else gets one more turn.'}
  n.phase='draw'
  n.turn=(p+1)%size
  if(n.turn!==n.ending&&n.stock.length)return n
  n.up=n.up.map(()=>range(6))
  n.got=n.hands.map(h=>score(h))
  n.scores=n.scores.map((v,i)=>v+n.got[i])
  n.turn=0
  n.log='Lowest score wins.'
  if(n.round>=(n.mode==='nine'?8:n.mode==='pair'?2:0)){
    const low=Math.min(...n.scores),w=n.scores.flatMap((v,i)=>v===low?[i]:[])
    n.result=w.length>1?'A draw at '+low+'.':(w[0]?names[w[0]]+' wins with ':'You win with ')+low+(w[0]?'.':'!')
  }else n.phase='between'
  return n
}
export function advance(s,m){
  if(!legal(s).includes(m))return s
  if(m==='next')return start(s.mode,s)
  const n=structuredClone(s),p=s.turn
  if(s.phase==='peek'){
    n.up[0].push(m)
    if(n.up[0].length===2){n.phase='draw';n.turn=n.first;n.log='Take a card and swap it in.'}
    return n
  }
  if(s.phase==='draw'){
    n.held=m==='stock'?n.stock.pop():n.open.pop()
    n.barred=m==='open'
    n.phase='place'
    n.log=who(p,'take')+' '+(m==='open'||!p?glyph(n.held):'a hidden card')+'.'
    return n
  }
  if(m==='drop'){n.open.push(n.held);n.log=who(p,'drop')+' '+glyph(n.held)+'.'}
  else{
    n.open.push(n.hands[p][m])
    n.log=who(p,'swap')+' in '+glyph(n.held)+' for '+glyph(n.hands[p][m])+'.'
    n.hands[p][m]=n.held
    if(!n.up[p].includes(m))n.up[p].push(m)
  }
  n.held=null
  return pass(n,p)
}
export function draw(s,k){
  const size=s.hands.length
  for(const p of range(size-1,1))k.seat(p,names[p]+' · '+s.scores[p],{on:s.turn===p&&s.phase!=='between'&&!s.result})
  k.stat('You · '+s.scores[0])
  if(size===4&&s.mode==='nine'||size===2)k.stat('Hole '+(s.round+1)+'/'+(s.mode==='nine'?9:3))
  const over=s.phase==='between'||s.result,grid=(parent,p,small)=>{
    const g=k.box('sg-grid'+(small?' small':''),'',parent)
    for(const i of range(6)){
      const mine=!p&&!s.turn&&(s.phase==='peek'||s.phase==='place')&&legal(s).includes(i),o={id:p?undefined:'card-'+i,move:mine?i:undefined}
      if(s.up[p].includes(i))k.face(g,s.hands[p][i],o)
      else k.cell(g,'',{...o,cls:'k-back'+(mine?' playable':''),label:'Hidden card '+(i+1)})
    }
  }
  const rivals=k.box('sg-rivals')
  for(const p of range(size-1,1)){
    const spot=k.box('sg-spot','',rivals)
    grid(spot,p,true)
    k.text(spot,names[p]+' '+score(s.hands[p],s.up[p]))
  }
  if(!over){
    const mid=k.box('k-centre id-table'),d=!s.turn&&s.phase==='draw'
    k.cell(mid,s.stock.length,{id:'stock',button:true,move:d?'stock':undefined,cls:'k-back'+(d?' playable':''),label:'Stock, '+plural(s.stock.length,'card')})
    if(s.open.length)k.face(mid,s.open.at(-1),{id:'open',move:d?'open':undefined})
    if(s.held&&(!s.turn||s.barred))k.face(mid,s.held,{cls:'chosen'})
  }
  k.log(s.log)
  grid(undefined,0)
  k.box('sc-info','Showing '+score(s.hands[0],s.up[0]))
  if(s.result)return
  if(over){k.say('This hole: '+s.got.map((v,i)=>names[i]+' '+v).join(', ')+'.');k.act('Next hole','next','next');return}
  if(s.turn)return
  k.say(s.phase==='peek'?'Turn over two cards.':s.phase==='draw'?'Take the open card or a hidden one.':'Tap the card you want to replace.')
  if(s.phase==='place')k.act('Drop it',s.barred?null:'drop','drop','')
}
