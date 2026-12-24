import {best,glyph,high,names,pack,plural,range,rankLabel,who} from './kit.js'
export const theme='felt'
const wild=c=>c.rank===2||c.rank===10
const order=(a,b)=>(wild(a)?20:0)+high(a)-(wild(b)?20:0)-high(b)
export function start(mode){
  const cards=pack(),n=mode==='two'?2:4
  const three=()=>range(n).map(()=>cards.splice(0,3))
  const down=three(),up=three(),hands=three().map(h=>h.sort(order))
  // Rivals put their best cards face up before play.
  for(let p=1;p<n;p++){
    const six=[...up[p],...hands[p]].sort(order)
    hands[p]=six.slice(0,3)
    up[p]=six.slice(3)
  }
  return {mode,hands,up,down,stock:cards,pile:[],burnt:0,turns:0,out:[],turn:0,phase:'swap',log:'Swap cards with your face-up three, then start.',result:''}
}
export const zone=(s,p)=>s.hands[p].length?'hands':s.up[p].length?'up':'down'
export const playable=(c,pile)=>wild(c)||!pile.length||pile.at(-1).rank===2||high(c)>=high(pile.at(-1))
/** Moves are lists of positions, 'pick', or ['blind',i] for a hidden card. */
export function legal(s){
  if(s.result)return []
  if(s.phase==='swap')return ['ready']
  const p=s.turn,where=zone(s,p)
  if(where==='down')return s.down[p].map((_,i)=>['blind',i])
  const cards=s[where][p],moves=[],ranks=new Map()
  cards.forEach((c,i)=>ranks.set(c.rank,[...(ranks.get(c.rank)||[]),i]))
  for(const at of ranks.values())if(playable(cards[at[0]],s.pile))at.forEach((_,i)=>moves.push(at.slice(0,i+1)))
  return s.pile.length?[...moves,'pick']:moves
}
export function allowed(s,m){
  if(!Array.isArray(m)||m[0]==='blind'||m[0]==='swap')return legal(s).some(x=>String(x)===String(m))
  const cards=s[zone(s,s.turn)][s.turn],set=m.map(i=>cards[i])
  return m.length>0&&zone(s,s.turn)!=='down'&&new Set(m).size===m.length&&set.every(c=>c&&c.rank===set[0].rank)&&playable(set[0],s.pile)
}
const left=(s,p)=>s.hands[p].length+s.up[p].length+s.down[p].length
export function advance(s,m){
  if(s.result)return s
  if(s.phase==='swap'){
    if(m==='ready'){
      const n=structuredClone(s)
      const lows=s.hands.map(h=>Math.min(...h.filter(c=>!wild(c)).map(high),99))
      n.turn=lows.indexOf(Math.min(...lows))
      n.phase='play'
      n.log=(n.turn?names[n.turn]+' has':'You have')+' the lowest card and start'+(n.turn?'s.':'.')
      return n
    }
    const [,h,u]=m
    if(m[0]!=='swap'||!s.hands[0][h]||!s.up[0][u])return s
    const n=structuredClone(s);
    [n.hands[0][h],n.up[0][u]]=[n.up[0][u],n.hands[0][h]]
    n.hands[0].sort(order)
    return n
  }
  if(!allowed(s,m))return s
  const n=structuredClone(s),p=s.turn
  let cards
  if(m==='pick')return pickUp(n,p,who(p,'pick')+' up '+plural(n.pile.length,'card')+'.')
  if(m[0]==='blind'){
    cards=n.down[p].splice(m[1],1)
    if(!playable(cards[0],n.pile)){
      n.pile.push(cards[0])
      return pickUp(n,p,who(p,'turn')+' over '+glyph(cards[0])+' and '+(p?'picks':'pick')+' up the pile.')
    }
  }else{
    const from=n[zone(s,p)][p]
    cards=m.map(i=>from[i])
    n[zone(s,p)][p]=from.filter((_,i)=>!m.includes(i))
  }
  n.pile.push(...cards)
  n.log=who(p,'play')+' '+cards.map(glyph).join(' ')+'.'
  while(n.stock.length&&n.hands[p].length<3)n.hands[p].push(n.stock.pop())
  n.hands[p].sort(order)
  const four=n.pile.length>=4&&n.pile.slice(-4).every(c=>c.rank===n.pile.at(-1).rank)
  const burn=cards[0].rank===10||four
  if(burn){
    n.burnt+=n.pile.length
    n.pile=[]
    n.log+=' The pile is cleared.'
  }
  if(!left(n,p)){
    n.out.push(p)
    n.log+=' '+(p?names[p]+' is':'You are')+' out.'
    if(n.out.length===n.hands.length-1){
      const last=range(n.hands.length).find(q=>!n.out.includes(q))
      n.result=n.hands.length===2?(last?'You win! Panda is the Idiot.':'Panda wins. You are the Idiot.'):last?(n.out[0]?'You are safe':'You win')+'! '+names[last]+' is the Idiot.':'You are the Idiot this time.'
      return n
    }
  }
  if(!burn||!left(n,p))next(n)
  return n
}
function next(n){
  do n.turn=(n.turn+1)%n.hands.length
  while(n.out.includes(n.turn))
  // Two careful players can trade the same pile for ever, so the game has a limit.
  if(++n.turns>=300){
    const most=best(range(n.hands.length),p=>left(n,p))
    n.result='Time to stop after 300 turns. '+(most?names[most]+' has':'You have')+' the most cards and '+(most?'is':'are')+' the Idiot.'
  }
}
function pickUp(n,p,log){
  n.hands[p].push(...n.pile)
  n.hands[p].sort(order)
  n.pile=[]
  n.log=log
  next(n)
  return n
}
export function choose(s){
  const options=legal(s)
  if(s.phase==='swap')return 'ready'
  if(options[0]?.[0]==='blind')return options[Math.floor(Math.random()*options.length)]
  const sets=options.filter(m=>m!=='pick'),cards=s[zone(s,s.turn)][s.turn]
  if(!sets.length)return 'pick'
  const lateRival=s.hands.some((_,p)=>p!==s.turn&&!s.out.includes(p)&&left(s,p)<=4)
  return best(sets,m=>{
    const c=cards[m[0]]
    // Low sets first. Keep twos and tens unless they save a big pile.
    return Math.random()*3-high(c)+m.length*(high(c)>=13&&s.stock.length?-1:2)-(wild(c)?(c.rank===10?24-s.pile.length*2:16):0)+(lateRival?high(c)*.8:0)
  })
}
export function draw(s,k){
  const n=s.hands.length
  for(let p=1;p<n;p++)k.seat(p,names[p]+' · '+(s.out.includes(p)?'out':left(s,p)),{on:s.turn===p&&s.phase==='play'&&!s.result,idle:s.out.includes(p)})
  const rivals=k.box('id-rivals')
  for(let p=1;p<n;p++){
    const row=k.box('id-up','',rivals)
    if(s.up[p].length)s.up[p].forEach(c=>k.text(row,glyph(c),'k-mini'+('DH'.includes(c.suit)?' red':'')))
    else k.text(row,s.down[p].length?s.down[p].length+' hidden':'Out')
  }
  const centre=k.box('k-centre')
  k.back(centre,s.stock.length||'–',s.stock.length?'':'empty')
  if(s.pile.length){
    const same=[]
    for(const c of [...s.pile].reverse()){if(c.rank!==s.pile.at(-1).rank||same.length===3)break;same.unshift(c)}
    same.forEach(c=>k.face(centre,c))
  }
  k.text(k.box('k-note','',centre),s.pile.length?plural(s.pile.length,'card')+' in the pile':'Play anything')
  k.log(s.log)
  const mine=!s.result&&(s.phase==='swap'||s.turn===0),where=zone(s,0),swap=s.phase==='swap'
  const ranks=mine&&!swap?new Set(legal(s).filter(m=>Array.isArray(m)&&m[0]!=='blind').map(m=>s[where][0][m[0]].rank)):new Set()
  const picks=k.picked
  function tap(area,i){
    if(swap){
      const other=picks.find(x=>x[0]!==area)
      if(!other)return ()=>k.pick([[area,i]])
      return ()=>k.go(area==='hands'?['swap',i,other[1]]:['swap',other[1],i],false)
    }
    const cards=s[where][0]
    return ()=>k.pick(picks.includes(i)?picks.filter(x=>x!==i):[...picks.filter(x=>cards[x].rank===cards[i].rank),i])
  }
  const chosen=(area,i)=>swap?picks.some(x=>x[0]===area&&x[1]===i):area===where&&picks.includes(i)
  const table=k.box('id-table')
  if(s.up[0].length)s.up[0].forEach((c,i)=>{
    const live=mine&&(swap||where==='up'&&ranks.has(c.rank))
    k.face(table,c,{id:'up-'+i,tap:live?tap('up',i):undefined,on:live?chosen('up',i):undefined,cls:chosen('up',i)?'chosen':''})
  })
  else s.down[0].forEach((_,i)=>mine&&where==='down'?k.cell(table,'?',{move:['blind',i],id:'down-'+i,cls:'k-back playable',label:'Hidden card '+(i+1)}):k.back(table,'?'))
  if(s.up[0].length&&s.down[0].length)k.text(table,'+'+s.down[0].length+' hidden','k-small')
  const hand=k.box('shed-hand'+(s.hands[0].length>14?' tight':''))
  s.hands[0].forEach((c,i)=>{
    const live=mine&&(swap||where==='hands'&&ranks.has(c.rank))
    k.face(hand,c,{id:'hand-'+i,tap:live?tap('hands',i):undefined,on:live?chosen('hands',i):undefined,cls:chosen('hands',i)?'chosen':''})
  })
  if(!mine)return
  if(swap){
    k.say(picks.length?'Now tap the card to swap it with.':'Tap a hand card and a face-up card to swap them.')
    return k.act('Start playing','ready','ready')
  }
  if(where==='down')return k.say('Turn over a hidden card and hope.')
  k.say(ranks.size?'Match or beat the '+(s.pile.length?rankLabel(s.pile.at(-1).rank):'pile')+'. Twos and tens go on anything.':'Nothing fits. Pick up the pile.')
  k.act('Play'+(picks.length>1?' '+picks.length:''),picks.length?[...picks].sort((a,b)=>a-b):null,'play')
  if(s.pile.length)k.act('Pick up','pick','pick','')
}
export const clicks=(s,m)=>Array.isArray(m)&&m[0]!=='blind'?[...m.map(i=>(zone(s,0)==='up'?'up-':'hand-')+i),'play']:[m]
