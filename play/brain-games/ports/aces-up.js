import {deck} from './deck.js'
const high=c=>c.rank===1?14:c.rank
function deal(s){for(const pile of s.piles)pile.push(s.stock.pop())}
export function start(){
  const s={stock:deck(),piles:[[],[],[],[]],history:[]}
  deal(s)
  return s
}
export function lower(s,i){
  const c=s.piles[i].at(-1)
  return !!c&&s.piles.some(p=>p.at(-1)?.suit===c.suit&&high(p.at(-1))>high(c))
}
export function remaining(s){return s.stock.length+s.piles.flat().length}
export function hint(s){
  const discard=s.piles.findIndex((_,i)=>lower(s,i))
  if(discard>=0)return [discard]
  const space=s.piles.findIndex(p=>!p.length)
  if(space>=0){
    const source=s.piles.findIndex(p=>p.length>1)
    if(source>=0)return [source,space]
  }
  if(s.stock.length)return ['deal']
}
export function move(s,i,to){
  const {history,...prior}=s
  const n={...structuredClone(prior),history:[...history.slice(-79),prior]}
  if(i==='deal'&&s.stock.length)deal(n)
  else if(to===undefined&&Number.isInteger(i)&&lower(s,i))n.piles[i].pop()
  else if(Number.isInteger(to)&&n.piles[to]?.length===0&&n.piles[i]?.length)n.piles[to].push(n.piles[i].pop())
  else return s
  return n
}
