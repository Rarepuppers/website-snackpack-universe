import {deck} from './deck.js'
import {rankLabel} from './classic.js'
export const names=['You','Panda']
const high=c=>c.rank===1?14:c.rank
const label=c=>rankLabel(c.rank)+'♣♦♠♥'['CDSH'.indexOf(c.suit)]
export function start(){
  const stock=deck().filter(c=>high(c)>=6)
  const hands=[stock.splice(0,6),stock.splice(0,6)]
  const trump=stock.at(-1).suit
  const low=hands.map(h=>Math.min(...h.filter(c=>c.suit===trump).map(high)))
  const lead=low[1]<low[0]?1:0
  return {hands,stock,trump,lead,turn:lead,limit:6,pairs:[],taking:false,discard:0,log:'Lowest trump leads.'}
}
export function legal(s){
  if(s.result)return []
  const options=[]
  const attack=s.turn===s.lead
  const last=s.pairs.at(-1)?.[0]
  s.hands[s.turn].forEach((c,i)=>{
    if(attack){
      if(s.pairs.length<s.limit&&(!last||s.pairs.flat().some(t=>t.rank===c.rank)))options.push(i)
    }else if(c.suit===last.suit?high(c)>high(last):c.suit===s.trump)options.push(i)
  })
  if(!attack)options.push('take')
  else if(last)options.push('end')
  return options
}
function settle(n){
  const a=n.lead,d=1-a,cards=n.pairs.flat()
  if(n.taking)n.hands[d].push(...cards)
  else n.discard+=cards.length
  for(const p of [a,d]){
    while(n.hands[p].length<6&&n.stock.length)n.hands[p].push(n.stock.shift())
  }
  n.log=n.taking?names[d]+' picked up '+cards.length+' cards':'Defence held · '+cards.length+' cards cleared'
  if(!n.taking)n.lead=d
  n.turn=n.lead
  n.limit=Math.min(6,n.hands[1-n.lead].length)
  n.pairs=[]
  n.taking=false
  const [you,cpu]=n.hands
  if(!you.length||!cpu.length)n.result=!you.length&&!cpu.length?'Draw!':you.length?'Panda wins!':'You win!'
}
export function advance(s,move){
  if(!legal(s).includes(move))return s
  const n=structuredClone(s)
  if(move==='end')settle(n)
  else{
    if(move==='take'){
      n.taking=true
      n.turn=s.lead
      n.log=names[s.turn]+' will pick up.'
    }else{
      const card=n.hands[s.turn].splice(move,1)[0]
      if(s.turn===s.lead)n.pairs.push([card])
      else n.pairs.at(-1).push(card)
      n.log=names[s.turn]+' · '+label(card)
      if(!n.taking)n.turn=1-s.turn
    }
    if(n.turn===n.lead&&legal(n).length===1)settle(n)
  }
  return n
}
export function choose(s){
  const hand=s.hands[s.turn]
  const cost=i=>high(hand[i])+(hand[i].suit===s.trump?20:0)
  const choices=legal(s)
  const cards=choices.filter(Number.isInteger).sort((a,b)=>cost(a)-cost(b))
  if(!cards.length)return choices[0]
  if(choices.includes('end')&&s.stock.length&&cost(cards[0])>20)return 'end'
  return cards[0]
}
