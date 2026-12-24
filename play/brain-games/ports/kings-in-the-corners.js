import {best,glyph,names,pack,plural,random,range,who} from './kit.js'
export const theme='felt'
const red=c=>'DH'.includes(c.suit),fits=(c,t)=>red(c)!==red(t)&&c.rank===t.rank-1
// Piles 0 to 3 are the sides and 4 to 7 the corners.
export function start(mode){
  const n=mode==='pair'?2:4,c=pack(),turn=random(n),s={mode,hands:range(n).map(()=>c.splice(0,7)),piles:[...range(4).map(()=>[c.pop()]),[],[],[],[]],stock:c,turn,quiet:0,log:'',result:''}
  return take(s)
}
const sort=h=>h.sort((a,b)=>b.rank-a.rank)
function take(s){
  const c=s.stock.pop(),p=s.turn
  if(c)s.hands[p].push(c)
  s.hands.forEach(sort)
  s.fresh=c&&!p?c.id:null
  s.log=c?who(p,'draw')+' a card'+(p?'.':': '+glyph(c)+'.'):who(p,'start')+'.'
  return s
}
const open=(s,c,i)=>s.piles[i].length?fits(c,s.piles[i].at(-1)):i>3?c.rank===13:true
export function legal(s){
  if(s.result)return []
  const cards=s.hands[s.turn].flatMap((c,i)=>range(8).filter(p=>open(s,c,p)).map(p=>['card',i,p]))
  const piles=range(4).flatMap(a=>s.piles[a].length?range(8).filter(b=>a!==b&&(s.piles[b].length||b>3)&&open(s,s.piles[a][0],b)).map(b=>['pile',a,b]):[])
  return [...cards,...piles,'end']
}
export function advance(s,m){
  if(!legal(s).some(x=>String(x)===String(m)))return s
  const n=structuredClone(s),p=s.turn
  if(m==='end'){
    n.quiet=s.moved||s.stock.length?0:s.quiet+1
    n.moved=false
    n.turn=(p+1)%s.hands.length
    if(n.quiet>=s.hands.length){
      const size=n.hands.map(h=>h.length),low=Math.min(...size),w=size.flatMap((v,i)=>v===low?[i]:[])
      n.result='Nobody can move. '+(w.length>1?'A draw at '+plural(low,'card')+' each.':(w[0]?names[w[0]]+' wins':'You win')+' with '+plural(low,'card')+(w[0]?'.':'!'))
      return n
    }
    return take(n)
  }
  const [kind,from,to]=m,cards=kind==='card'?n.hands[p].splice(from,1):n.piles[from]
  if(kind==='pile')n.piles[from]=[]
  n.piles[to].push(...cards)
  n.moved=true
  n.log=who(p,kind==='card'?'play':'move')+' '+(kind==='card'?glyph(cards[0]):'a pile')+'.'
  if(!n.hands[p].length)n.result=(p?names[p]+' is':'You are')+' out of cards'+(p?' and wins.':'. You win!')
  return n
}
export function choose(s){
  return best(legal(s),m=>{
    if(m==='end')return 0
    const [kind,i,to]=m
    if(kind==='pile')return 50
    const c=s.hands[s.turn][i]
    return to>3?40:s.piles[to].length?30+c.rank/20:20+c.rank/20
  })
}
export const pace=()=>800
export function draw(s,k){
  for(const p of range(s.hands.length-1,1))k.seat(p,names[p]+' · '+s.hands[p].length,{on:s.turn===p&&!s.result})
  k.stat('Stock · '+s.stock.length)
  const mine=!s.turn&&!s.result,o=mine?legal(s):[],[kind,from]=k.picked[0]?.split('-')||[],target=to=>o.find(m=>m[0]===kind&&m[1]===+from&&m[2]===to)
  const board=k.box('kc-board')
  for(const i of [4,0,5,3,-1,1,7,2,6]){
    if(i<0){k.back(board,s.stock.length||'–',s.stock.length?'':'empty');continue}
    const pile=s.piles[i],move=target(i),can=i<4&&o.some(m=>m[0]==='pile'&&m[1]===i),spot=k.box('kc-spot','',board)
    const x={id:'pile-'+i,move,tap:move?undefined:can?()=>k.pick(kind==='pile'&&+from===i?[]:['pile-'+i]):undefined,cls:(move?'landing':kind==='pile'&&+from===i?'chosen':'')}
    if(!pile.length)k.cell(spot,i>3?'K':'',{...x,button:!!move,cls:'pt-slot '+x.cls,label:i>3?'Empty corner':'Empty side'})
    else{
      if(pile.length>1)k.text(spot,glyph(pile[0]),'kc-base'+(red(pile[0])?' warm':''))
      k.face(spot,pile.at(-1),x)
    }
  }
  k.log(s.log)
  const row=k.box('shed-hand')
  s.hands[0].forEach((c,i)=>{
    const can=o.some(m=>m[0]==='card'&&m[1]===i),on=kind==='card'&&+from===i
    k.face(row,c,{id:'hand-'+i,tap:can?()=>k.pick(on?[]:['card-'+i]):undefined,cls:on?'chosen':c.id===s.fresh?'fresh':''})
  })
  if(!mine)return
  k.say(k.picked.length?'Choose a glowing pile.':o.length>1?'Play as many cards as you like, then end your turn.':'No moves. End your turn.')
  k.act('End turn','end','end',o.length>1?'':'primary')
}
export const clicks=(s,m)=>[(m[0]==='card'?'hand-':'pile-')+m[1],'pile-'+m[2]]
