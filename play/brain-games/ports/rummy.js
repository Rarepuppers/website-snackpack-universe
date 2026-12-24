import {best,bySuit,glyph,names,pack,plural,random,range,shuffle,total,who} from './kit.js'
export const theme='felt'
const seats=s=>s.mode==='four'?4:2
export const points=c=>Math.min(10,c.rank)
const byRank=(a,b)=>a.rank-b.rank||a.suit.localeCompare(b.suit)
function deal(s){
  const cards=pack(),n=seats(s)
  const hands=range(n).map(()=>cards.splice(0,n===2?10:7).sort(bySuit))
  return {...s,hands,pile:[cards.pop()],stock:cards,melds:[],turn:s.lead,phase:'draw',took:null,fresh:null,loops:0,log:(s.lead?names[s.lead]+' starts.':'You start.')}
}
export const start=mode=>{
  const n=mode==='four'?4:2
  return deal({mode,round:1,lead:random(n),scores:Array(n).fill(0),result:''})
}
/** Three or four of a rank, or three or more in a row of one suit. Aces are low. */
export function valid(cards){
  if(cards.length<3)return false
  if(cards.every(c=>c.rank===cards[0].rank))return cards.length<=4
  const a=[...cards].sort(byRank)
  return a.every((c,i)=>c.suit===a[0].suit&&c.rank===a[0].rank+i)
}
/** Every meld in a hand, as lists of positions. */
export function melds(hand){
  const out=[]
  for(let rank=1;rank<=13;rank++){
    const at=hand.flatMap((c,i)=>c.rank===rank?[i]:[])
    if(at.length>=3)out.push(at)
    if(at.length===4)for(const x of at)out.push(at.filter(y=>y!==x))
  }
  for(const suit of 'CDSH'){
    const at=hand.flatMap((c,i)=>c.suit===suit?[i]:[]).sort((a,b)=>hand[a].rank-hand[b].rank)
    for(let i=0;i<at.length;i++)for(let j=i+2;j<at.length;j++){
      if(hand[at[j]].rank-hand[at[i]].rank!==j-i)break
      out.push(at.slice(i,j+1))
    }
  }
  return out
}
/** The set of melds that leaves the fewest points behind. */
export function arrange(hand){
  const all=melds(hand)
  let top={points:0,list:[]}
  const go=(from,used,list,sum)=>{
    if(sum>top.points)top={points:sum,list}
    for(let i=from;i<all.length;i++)if(!all[i].some(x=>used.has(x)))go(i+1,new Set([...used,...all[i]]),[...list,all[i]],sum+total(all[i],x=>points(hand[x])))
  }
  go(0,new Set(),[],0)
  return top.list
}
export function allowed(s,m){
  if(s.result)return false
  if(s.phase==='between')return m==='next'
  const hand=s.hands[s.turn]
  if(s.phase==='draw')return m==='draw'||m==='pile'&&s.pile.length>0
  if(!Array.isArray(m))return false
  // The card just taken from the pile cannot go straight back.
  if(m[0]==='discard')return !!hand[m[1]]&&(hand[m[1]].id!==s.took||hand.length===1)
  const at=m.at(-1)
  if(!Array.isArray(at)||!at.length||new Set(at).size!==at.length||at.some(i=>!hand[i]))return false
  const cards=at.map(i=>hand[i])
  return m[0]==='meld'?valid(cards):m[0]==='add'&&!!s.melds[m[1]]&&valid([...s.melds[m[1]],...cards])
}
export function advance(s,m){
  if(!allowed(s,m))return s
  if(m==='next')return deal({...s,round:s.round+1,lead:(s.lead+1)%seats(s)})
  const n=structuredClone(s),p=s.turn
  n.fresh=null
  if(s.phase==='draw'){
    if(m==='draw'&&!n.stock.length){
      if(++n.loops>2||n.pile.length<2)return out(n,null)
      n.stock=shuffle(n.pile.slice(0,-1))
      n.pile=n.pile.slice(-1)
    }
    const c=m==='draw'?n.stock.pop():n.pile.pop()
    n.took=m==='pile'?c.id:null
    n.hands[p].push(c)
    n.hands[p].sort(bySuit)
    if(!p)n.fresh=c.id
    n.phase='play'
    n.log=who(p,m==='pile'?'take':'draw')+(m==='pile'?' '+glyph(c)+'.':' a card.')
    return n
  }
  const hand=n.hands[p]
  if(m[0]==='discard'){
    const [c]=hand.splice(m[1],1)
    n.pile.push(c)
    n.log=who(p,'discard')+' '+glyph(c)+'.'
    if(!hand.length)return out(n,p)
    n.turn=(p+1)%seats(s)
    n.phase='draw'
    n.took=null
    return n
  }
  const at=m.at(-1),cards=at.map(i=>hand[i])
  n.hands[p]=hand.filter((_,i)=>!at.includes(i))
  if(m[0]==='meld')n.melds.push(cards.sort(byRank))
  else n.melds[m[1]]=[...n.melds[m[1]],...cards].sort(byRank)
  n.log=who(p,m[0]==='meld'?'lay':'add')+' '+cards.map(glyph).join(' ')+'.'
  return n.hands[p].length?n:out(n,p)
}
function out(n,p){
  const held=n.hands.map(h=>total(h,points))
  n.held=held
  if(p===null){
    // The stock ran out too often. The lightest hand wins the difference.
    const low=Math.min(...held)
    if(held.filter(v=>v===low).length===1)p=held.indexOf(low)
    n.log='The stock ran out three times.'
  }else n.log=(p?names[p]+' goes':'You go')+' out.'
  n.winner=p
  const won=p===null?0:total(held)-held[p]*held.length
  if(p!==null)n.scores[p]+=won
  n.log+=p===null?' Nobody scores.':' '+(p?names[p]+' scores ':'You score ')+won+'.'
  if(n.mode==='match'&&Math.max(...n.scores)<100)n.phase='between'
  else n.result=n.mode==='match'?(n.scores[0]>=100?'You win the match! ':'Panda wins the match. ')+n.scores.join(' – ')+'.':p===null?'A draw. Nobody went out.':p?names[p]+' wins with '+won+' points.':'You win with '+won+' points!'
  return n
}
export function choose(s){
  if(s.phase==='between')return 'next'
  const hand=s.hands[s.turn]
  const adds=c=>s.melds.findIndex(m=>valid([...m,c]))
  if(s.phase==='draw'){
    const top=s.pile.at(-1)
    if(!top)return 'draw'
    const now=total(arrange(hand).flat(),i=>points(hand[i])),with1=[...hand,top]
    const list=arrange(with1),then=total(list.flat(),i=>points(with1[i]))
    return list.flat().includes(hand.length)&&then>now||adds(top)>=0?'pile':'draw'
  }
  const [meld]=arrange(hand)
  if(meld)return ['meld',meld]
  for(let i=0;i<hand.length;i++){const to=adds(hand[i]);if(to>=0)return ['add',to,[i]]}
  const options=range(hand.length).filter(i=>allowed(s,['discard',i]))
  const next=s.hands[(s.turn+1)%seats(s)].length
  return ['discard',best(options,i=>{
    const c=hand[i]
    const friends=total(hand,x=>x===c?0:x.rank===c.rank?5:x.suit===c.suit&&Math.abs(x.rank-c.rank)===1?5:x.suit===c.suit&&Math.abs(x.rank-c.rank)===2?3:0)
    return points(c)-friends*(next<=3?.4:1)
  })]
}
let order='suit'
export function draw(s,k){
  const n=seats(s),over=s.phase==='between'||s.result
  for(let p=n===2?0:1;p<n;p++)k.seat(p,names[p]+(s.mode==='match'?' · '+s.scores[p]+' pts':p?' · '+s.hands[p].length:''),{on:s.turn===p&&!over})
  if(over){
    k.standings(s.result?'Final score':'Round '+s.round+' over',range(n).sort((a,b)=>s.held[a]-s.held[b]).map(p=>[p,names[p],s.hands[p].length?s.held[p]+' left in hand':'Out',s.scores[p]+' pts']))
    k.log(s.log)
    if(!s.result){k.say('First to 100 wins.');k.act('Next round','next','next')}
    return
  }
  const hand=s.hands[0],mine=!s.turn,live=mine&&s.phase==='play',pick=[...k.picked].sort((a,b)=>a-b)
  const centre=k.box('k-centre')
  k.back(centre,s.stock.length)
  if(s.pile.length)k.face(centre,s.pile.at(-1))
  else k.back(centre,'–','empty')
  if(n===2)k.text(k.box('k-note','',centre),'Panda holds '+s.hands[1].length)
  k.log(s.log)
  const board=k.box('rm-melds')
  s.melds.forEach((m,i)=>{
    const ok=live&&pick.length&&allowed(s,['add',i,pick])
    const node=k.cell(board,'',{cls:'rm-meld'+(ok?' target':''),id:'meld-'+i,move:ok?['add',i,pick]:undefined,label:(ok?'Add to ':'')+m.map(glyph).join(' ')})
    m.forEach(c=>k.text(node,glyph(c),'k-mini'+('DH'.includes(c.suit)?' red':'')))
  })
  if(!s.melds.length)k.text(board,'No melds on the table yet','k-small')
  const row=k.box('shed-hand')
  range(hand.length).sort((a,b)=>order==='rank'?byRank(hand[a],hand[b]):a-b).forEach(i=>
    k.face(row,hand[i],{id:'hand-'+i,tap:live?()=>k.toggle(i):undefined,on:live?pick.includes(i):undefined,cls:(pick.includes(i)?'chosen':'')+(s.fresh===hand[i].id?' fresh':'')}))
  if(!mine)return
  if(s.phase==='draw'){
    k.say('Draw from the stock or take the top discard.')
    if(s.pile.length)k.act('Take '+glyph(s.pile.at(-1)),'pile','pile','')
    k.act('Draw','draw','draw')
  }else{
    const ok=allowed(s,['meld',pick])
    k.say(ok?'That is a meld.':pick.length===1?'Discard this card, or add it to a glowing meld.':pick.length?'Pick a set of one rank or a run in one suit.':'Pick cards to meld, or one card to discard.')
    k.act('Meld',ok?['meld',pick]:null,'meld')
    k.act('Discard',pick.length===1&&allowed(s,['discard',pick[0]])?['discard',pick[0]]:null,'discard','')
  }
  k.act('Sort by '+(order==='suit'?'rank':'suit'),()=>{order=order==='suit'?'rank':'suit';k.pick([])},'sort','')
}
export const clicks=(s,m)=>m[0]==='meld'?[...m[1].map(i=>'hand-'+i),'meld']:m[0]==='add'?[...m[2].map(i=>'hand-'+i),'meld-'+m[1]]:m[0]==='discard'?['hand-'+m[1],'discard']:[m]
