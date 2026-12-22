import {deck} from './deck.js'

// 0–9 tableau, 10–17 foundations, 18 waste, 19 stock. The two copies of
// each card are interchangeable, so undo only needs the pile indices.
export function start(){
  const stock=[...deck(),...deck()]
  for(let i=stock.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[stock[i],stock[j]]=[stock[j],stock[i]]
  }
  const piles=Array.from({length:19},(_,i)=>i<10?stock.splice(0,4):[])
  return {piles:[...piles,stock],history:[]}
}
export function valid(s,from,to){
  const card=s.piles[from]?.at(-1)
  if(!card||from===to)return false
  if(from===19)return to===18
  if(from>=10&&from!==18)return false
  if(to>=10)return to<18&&'CDSH'[(to-10)%4]===card.suit&&s.piles[to].length+1===card.rank
  const top=s.piles[to].at(-1)
  return !top||(top.suit===card.suit&&top.rank===card.rank+1)
}
function transfer(s,from,to,history){
  const piles=s.piles.slice()
  piles[from]=piles[from].slice(0,-1)
  piles[to]=[...piles[to],s.piles[from].at(-1)]
  return {piles,history}
}
export function move(s,from,to){
  if(!valid(s,from,to))return s
  return transfer(s,from,to,[...s.history,[from,to]])
}
export function undo(s){
  if(!s.history.length)return s
  const [from,to]=s.history.at(-1)
  return transfer(s,to,from,s.history.slice(0,-1))
}
export function hint(s){
  for(const goals of [[10,11,12,13,14,15,16,17],[0,1,2,3,4,5,6,7,8,9]]){
    for(const from of [18,0,1,2,3,4,5,6,7,8,9]){
      for(const to of goals){
        if(!s.piles[to].length&&to<10&&from<10&&s.piles[from].length===1)continue
        if(valid(s,from,to))return [from,to]
      }
    }
  }
}
