import {deck} from './deck.js'
import {rankLabel} from './classic.js'
export const names=['You','Panda','Beakon','Honey']
export const places=['President','Vice President','Citizen','Last place']
const points=[3,2,1,0]
const glyph=c=>rankLabel(c.rank)+'♣♦♠♥'['CDSH'.indexOf(c.suit)]
// Threes are low and twos are high. A revolution turns the order around.
export const value=(rank,flip)=>(flip?-1:1)*(rank<3?rank+13:rank)
const sort=hand=>hand.sort((a,b)=>value(a.rank)-value(b.rank)||a.suit.localeCompare(b.suit))
const count=n=>['','single','pair','triple','four of a kind'][n]
const who=(p,verb)=>p?names[p]+' '+verb+(verb==='pass'?'es':'s'):'You '+verb

function deal(s){
  const stock=deck()
  s.hands=names.map(()=>sort(stock.splice(0,13)))
  Object.assign(s,{trick:null,passed:[],out:[],flip:false,phase:'play',swap:null})
  return s
}
export function start(mode){
  const s=deal({mode,round:1,rounds:mode==='quick'?1:5,points:[0,0,0,0]})
  s.turn=s.hands.findIndex(h=>h.some(c=>c.rank===3&&c.suit==='C'))
  s.log=(s.turn?names[s.turn]+' has':'You have')+' the three of clubs and lead'+(s.turn?'s.':'.')
  return s
}
const active=(s,p)=>!s.out.includes(p)&&!s.passed.includes(p)
function after(s,p,test){
  for(let i=1;i<=4;i++)if(test((p+i)%4))return (p+i)%4
}
/** Moves are lists of hand positions, or 'pass'. Suits never matter, so one list per rank and size is enough. */
export function legal(s){
  if(s.result||s.phase!=='play')return []
  const groups=new Map()
  s.hands[s.turn].forEach((c,i)=>groups.set(c.rank,[...(groups.get(c.rank)||[]),i]))
  const moves=[]
  for(const [rank,at] of groups){
    if(!s.trick)at.forEach((_,i)=>moves.push(at.slice(0,i+1)))
    else if(at.length>=s.trick.cards.length&&value(rank,s.flip)>value(s.trick.cards[0].rank,s.flip))moves.push(at.slice(0,s.trick.cards.length))
  }
  if(s.trick)moves.push('pass')
  return moves
}
export function allowed(s,move){
  if(move==='pass')return !!s.trick&&s.phase==='play'&&!s.result
  if(!Array.isArray(move)||!move.length||new Set(move).size!==move.length)return false
  const cards=move.map(i=>s.hands[s.turn][i])
  return cards.every(c=>c&&c.rank===cards[0].rank)&&legal(s).some(m=>m!=='pass'&&m.length===move.length&&s.hands[s.turn][m[0]].rank===cards[0].rank)
}
function endRound(n){
  n.out.push([0,1,2,3].find(p=>!n.out.includes(p)))
  n.out.forEach((p,i)=>{n.points[p]+=points[i]})
  n.trick=null
  n.passed=[]
  if(n.round<n.rounds){
    n.phase='between'
    n.log='You finished as '+places[n.out.indexOf(0)]+'.'
    return n
  }
  if(n.rounds===1)n.result=n.out[0]?names[n.out[0]]+' is President. You are '+places[n.out.indexOf(0)]+'.':'You are President!'
  else{
    const best=Math.max(...n.points),top=names.filter((_,p)=>n.points[p]===best)
    const together=top.join(' and ')
    n.result=top.length>1?(top[0]==='You'?together:'Your '+n.points[0]+' points are not enough. '+together)+' share first place with '+best+' points.':
      top[0]==='You'?'You win the match with '+best+' points!':top[0]+' wins the match with '+best+' points. You have '+n.points[0]+'.'
  }
  return n
}
function clear(n,p){
  n.trick=null
  n.passed=[]
  n.turn=n.out.includes(p)?after(n,p,q=>!n.out.includes(q)):p
}
export function advance(s,move){
  if(!allowed(s,move))return s
  const n=structuredClone(s),p=s.turn
  if(move==='pass'){
    n.passed.push(p)
    n.log=who(p,'pass')+'.'
  }else{
    const cards=move.map(i=>s.hands[p][i])
    n.hands[p]=s.hands[p].filter((_,i)=>!move.includes(i))
    n.trick={cards,by:p}
    n.log=who(p,'play')+' '+cards.map(glyph).join(' ')+'.'
    if(s.mode==='daifugo'&&cards.length===4){
      n.flip=!n.flip
      n.log+=n.flip?' Revolution! Low cards now win.':' Order restored.'
    }
    if(!n.hands[p].length){
      n.out.push(p)
      n.log+=' '+(p?names[p]+' is ':'You are ')+places[n.out.length-1]+'.'
      if(n.out.length===3)return endRound(n)
    }
    if(s.mode==='daifugo'&&cards[0].rank===8){
      n.log+=' Eights end the trick.'
      clear(n,p)
      return n
    }
  }
  const by=n.trick.by
  const next=after(n,p,q=>q!==by&&active(n,q))
  if(next===undefined){
    clear(n,by)
    n.log+=' '+(n.turn?names[n.turn]+' leads':'You lead')+' next.'
  }else n.turn=next
  return n
}
// The worst finishers pass their best cards up, then get cards of the winner's choosing.
function give(n,from,to,cards){
  for(const c of cards)n.hands[from].splice(n.hands[from].findIndex(x=>x.rank===c.rank&&x.suit===c.suit),1)
  n.hands[to].push(...cards)
  sort(n.hands[to])
}
function spare(hand,k){
  const size=c=>hand.filter(x=>x.rank===c.rank).length
  return [...hand].sort((a,b)=>(size(a)>1)-(size(b)>1)||value(a.rank)-value(b.rank)).slice(0,k)
}
export function nextRound(s){
  if(s.phase!=='between')return s
  const n=structuredClone(s),order=s.out
  deal(n)
  n.round++
  n.turn=order[0]
  n.log=''
  for(const [high,low,k] of [[order[0],order[3],2],[order[1],order[2],1]]){
    const best=n.hands[low].slice(-k)
    give(n,low,high,best)
    if(high===0){
      n.phase='swap'
      n.swap={to:low,k,got:best}
      n.log=names[low]+' gives you '+best.map(glyph).join(' ')+'.'
    }else{
      const back=spare(n.hands[high],k)
      give(n,high,low,back)
      if(low===0)n.log='You give '+names[high]+' '+best.map(glyph).join(' ')+' and get '+back.map(glyph).join(' ')+'.'
    }
  }
  return n
}
export function swap(s,at){
  if(s.phase!=='swap'||at.length!==s.swap.k||new Set(at).size!==at.length||at.some(i=>!s.hands[0][i]))return s
  const n=structuredClone(s),cards=at.map(i=>s.hands[0][i])
  give(n,0,s.swap.to,cards)
  n.phase='play'
  n.swap=null
  n.log='You give '+names[s.swap.to]+' '+cards.map(glyph).join(' ')+'.'
  return n
}
/** A steady opponent: sheds low sets, keeps sets together and saves its best cards until they matter. */
export function choose(s){
  const hand=s.hands[s.turn],moves=legal(s)
  const plays=moves.filter(m=>m!=='pass')
  if(!plays.length)return moves[0]
  const rank=m=>hand[m[0]].rank
  const power=m=>value(rank(m),s.flip)
  const size=r=>hand.filter(c=>c.rank===r).length
  const groups=new Set(hand.map(c=>c.rank)).size
  const whole=plays.filter(m=>m.length===size(rank(m)))
  const finish=plays.find(m=>m.length===hand.length)
  if(finish)return finish
  if(!s.trick){
    const low=[...whole].sort((a,b)=>power(a)-power(b))
    // With two groups left, lead the strong one and go out on the other.
    return groups===2?low.at(-1):low[0]
  }
  const pick=(whole.length?whole:plays).sort((a,b)=>power(a)-power(b))[0]
  const strong=power(pick)>=(s.flip?-4:14)
  const danger=Math.min(...s.hands.filter((h,p)=>p!==s.turn&&h.length).map(h=>h.length))
  if(whole.length&&!strong)return pick
  if(strong&&(danger<=4||hand.length<=7||groups<=3))return pick
  if(!whole.length&&!strong&&danger<=6)return pick
  return 'pass'
}
export const label=n=>count(n)
