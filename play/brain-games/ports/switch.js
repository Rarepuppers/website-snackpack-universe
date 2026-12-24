import {best,bySuit,glyph,names,pack,plural,shuffle,suits,symbol,total,who} from './kit.js'
export const theme='felt'
const seats=mode=>mode==='pair'?2:4
const house=mode=>mode==='sevens'
/** What each special card does under the chosen house rules. */
export const effect=(c,mode)=>(house(mode)?{7:'draw',11:'suit',3:'again'}:{2:'draw',8:'skip',11:'turn',1:'suit'})[c.rank]
export function start(mode){
  const stock=pack(),n=seats(mode)
  const hands=Array.from({length:n},()=>stock.splice(0,7).sort(bySuit))
  const at=stock.findIndex(c=>!effect(c,mode))
  const pile=stock.splice(at,1)
  return {mode,hands,stock,pile,suit:pile[0].suit,turn:0,way:1,owed:0,drawn:false,passes:0,choosing:false,log:'Match the suit or the rank.',result:''}
}
const fits=(s,c)=>{
  const top=s.pile.at(-1),what=effect(c,s.mode)
  if(s.owed)return what==='draw'
  return what==='suit'||c.suit===s.suit||c.rank===top.rank
}
export function legal(s){
  if(s.result)return []
  if(s.choosing)return [...suits].map(x=>'suit-'+x)
  const cards=s.hands[s.turn].flatMap((c,i)=>fits(s,c)?[i]:[])
  if(s.owed)return [...cards,'take']
  if(s.drawn)return [...cards,'pass']
  return cards.length?[...cards,...(s.stock.length+s.pile.length>1?['draw']:[])]:[s.stock.length+s.pile.length>1?'draw':'pass']
}
function step(n,by=1){
  const size=n.hands.length
  n.turn=((n.turn+n.way*by)%size+size)%size
  n.drawn=false
}
function take(n,p,count){
  let got=0
  for(;got<count;got++){
    if(!n.stock.length){
      if(n.pile.length<2)break
      n.stock=shuffle(n.pile.slice(0,-1))
      n.pile=n.pile.slice(-1)
    }
    n.hands[p].push(n.stock.pop())
  }
  n.hands[p].sort(bySuit)
  return got
}
export const cost=c=>c.rank>10?10:c.rank
function settle(n){
  const sums=n.hands.map(h=>total(h,cost)),low=Math.min(...sums),winners=sums.flatMap((v,i)=>v===low?[i]:[])
  n.result='Nobody can move. '+(winners.length>1?'A draw on '+low+'.':(winners[0]?names[winners[0]]+' has':'You have')+' the lightest hand.')
  return n
}
export function advance(s,m){
  if(!legal(s).includes(m))return s
  const n=structuredClone(s),p=s.turn
  if(typeof m==='string'&&m.startsWith('suit-')){
    n.suit=m.slice(5)
    n.choosing=false
    n.log=who(p,'call')+' '+symbol(n.suit)+'.'
    step(n)
    return n
  }
  if(m==='take'){
    const got=take(n,p,s.owed)
    n.log=who(p,'pick')+' up '+plural(got,'card')+'.'
    n.owed=0
    n.passes=0
    step(n)
    return n
  }
  if(m==='draw'){
    take(n,p,1)
    n.drawn=true
    n.log=who(p,'draw')+' a card.'
    return n
  }
  if(m==='pass'){
    n.passes++
    n.log=(s.drawn?'':'')+who(p,'pass')+'.'
    // A full round of passes with nothing left to draw ends the game.
    if(n.passes>=n.hands.length&&n.stock.length+n.pile.length<2)return settle(n)
    step(n)
    return n
  }
  const [c]=n.hands[p].splice(m,1),what=effect(c,s.mode)
  n.pile.push(c)
  n.suit=c.suit
  n.passes=0
  n.log=who(p,'play')+' '+glyph(c)+'.'
  if(!n.hands[p].length){
    n.result=p?names[p]+' wins.':'You win!'
    return n
  }
  if(what==='suit'){n.choosing=true;return n}
  if(what==='draw')n.owed+=2
  if(what==='again'){n.log+=(p?' And plays':' Play')+' again.';n.drawn=false;return n}
  if(what==='turn'){
    n.way=-n.way
    // With two players a turn round comes straight back.
    if(n.hands.length===2){n.log+=' Play comes back.';n.drawn=false;return n}
    n.log+=' Direction changes.'
  }
  if(what==='skip'){
    const missed=(p+n.way+n.hands.length)%n.hands.length
    n.log+=' '+(missed?names[missed]+' misses':'You miss')+' a turn.'
    step(n,2)
  }else step(n)
  return n
}
export function choose(s){
  const hand=s.hands[s.turn],options=legal(s),count=x=>hand.filter(c=>c.suit===x).length
  if(s.choosing)return 'suit-'+best([...suits],count)
  const cards=options.filter(m=>typeof m==='number')
  if(!cards.length)return options.at(-1)
  const next=s.hands[(s.turn+s.way+s.hands.length)%s.hands.length].length
  return best(cards,i=>{
    const c=hand[i],what=effect(c,s.mode)
    // Suit changers wait until nothing else fits. Attacks matter when the next player is low.
    return count(c.suit)+(what==='suit'?-20:0)+(['draw','skip','turn'].includes(what)?(next<=3?15:-2):0)+cost(c)*.1
  })
}
export function draw(s,k){
  for(let i=1;i<s.hands.length;i++)k.seat(i,names[i]+' · '+s.hands[i].length,{on:s.turn===i&&!s.result})
  if(s.hands.length>2)k.stat(s.way>0?'↻':'↺').setAttribute('aria-label',s.way>0?'Play goes clockwise':'Play goes anticlockwise')
  const centre=k.box('k-centre')
  k.back(centre,s.stock.length)
  k.face(centre,s.pile.at(-1))
  const info=k.box('k-note','',centre)
  k.text(info,'Suit '+symbol(s.suit),'k-suit'+('DH'.includes(s.suit)?' warm':''))
  if(s.owed)k.text(info,'Pick up '+s.owed,'k-owed')
  k.log(s.log)
  const mine=!s.turn&&!s.result,options=mine?legal(s):[],hand=k.box('shed-hand')
  s.hands[0].forEach((c,i)=>k.face(hand,c,{id:'hand-'+i,move:options.includes(i)?i:undefined}))
  if(!mine)return
  if(s.choosing){
    k.say('Choose the next suit.')
    for(const x of suits)k.act(symbol(x),'suit-'+x,'suit-'+x,'k-pick'+('DH'.includes(x)?' warm':''))
    return
  }
  const some=options.some(m=>typeof m==='number')
  k.say(s.owed?some?'Pass the penalty on, or pick up.':'Nothing passes it on. Pick up.':some?'Play a glowing card.':s.drawn?'Still no match.':'No match. Draw a card.')
  for(const [m,label] of [['take','Pick up '+s.owed],['draw','Draw'],['pass','Pass']])if(options.includes(m))k.act(label,m,m,some?'':'primary')
}
