import {deck} from './deck.js'
const ranks=[2,4,5,6,7,11,12,13,3,1]
export const points=c=>({1:11,3:10,13:4,12:3,11:2})[c.rank]||0
export function beats(first,second,trump){
  return first.suit===second.suit?ranks.indexOf(second.rank)>ranks.indexOf(first.rank):second.suit===trump
}
export function start(){
  const stock=deck().filter(c=>ranks.includes(c.rank))
  const hands=[stock.splice(0,3),stock.splice(0,3)]
  return {hands,stock,trump:stock.at(-1).suit,turn:0,scores:[0,0],pair:[],tricks:0}
}
export function advance(s,i){
  if(s.tricks===20)return s
  const p=s.turn
  if(s.pair.length===2){
    if(i!=='clear')return s
    const n=structuredClone(s)
    if(n.stock.length){
      n.hands[p].push(n.stock.shift())
      n.hands[1-p].push(n.stock.shift())
    }
    n.pair=[]
    return n
  }
  if(!Number.isInteger(i)||!s.hands[p][i])return s
  const n=structuredClone(s)
  n.pair.push({card:n.hands[p].splice(i,1)[0],player:p})
  n.turn=1-p
  if(n.pair.length===2){
    const [first,second]=n.pair.map(x=>x.card)
    if(beats(first,second,n.trump))n.turn=p
    n.scores[n.turn]+=points(first)+points(second)
    n.tricks++
  }
  return n
}
export function choose(s){
  if(s.pair.length===2)return 'clear'
  const hand=s.hands[s.turn],lead=s.pair[0]?.card
  const cost=c=>points(c)*2+ranks.indexOf(c.rank)+(c.suit===s.trump?15:0)
  const sorted=hand.map((_,i)=>i).sort((a,b)=>cost(hand[a])-cost(hand[b]))
  if(!lead)return s.stock.length?sorted[0]:sorted.at(-1)
  const winner=sorted.find(i=>beats(lead,hand[i],s.trump))
  if(winner===undefined)return sorted[0]
  return !s.stock.length||points(lead)||hand[winner].suit===lead.suit?winner:sorted[0]
}
