import {deck} from './deck.js'
import {rankLabel} from './classic.js'
export const value=c=>c.rank>10?c.rank-3:c.rank
export const label=c=>rankLabel(c.rank)+'♣♦♠♥'['CDSH'.indexOf(c.suit)]
function refill(s){s.hands=[s.stock.splice(0,3),s.stock.splice(0,3)]}
export function start(mode,previous){
  let stock
  do{
    stock=deck().filter(c=>c.rank<8||c.rank>10)
  }while(stock.slice(0,4).filter(c=>c.rank===13).length>=3)
  const lead=previous?1-previous.lead:0
  const s={mode,lead,turn:lead,stock,table:stock.splice(0,4),taken:[[],[]],sweeps:[0,0],
    totals:previous?.totals||[0,0],last:null,log:'Match a value or capture a sum.'}
  refill(s)
  return s
}
export function options(s,i){
  const target=value(s.hands[s.turn][i])
  const choices=[]
  s.table.forEach((c,j)=>{if(value(c)===target)choices.push([j])})
  if(choices.length)return choices
  function sums(left,from,indices){
    if(!left){choices.push(indices);return}
    for(let j=from;j<s.table.length;j++){
      const v=value(s.table[j])
      if(v<=left)sums(left-v,j+1,[...indices,j])
    }
  }
  sums(target,0,[])
  return choices.length?choices:[[]]
}
export function prime(cards){
  const best=[0,0,0,0]
  for(const c of cards){
    const i='CDSH'.indexOf(c.suit)
    best[i]=Math.max(best[i],[0,16,12,13,14,15,18,21,10,10,10][value(c)])
  }
  return best.includes(0)?0:best.reduce((a,b)=>a+b)
}
export function tally(s){
  const points=[...s.sweeps],rows=[['Sweeps',...s.sweeps]]
  for(const [name,measure] of [
    ['Cards',a=>a.length],['Diamonds',a=>a.filter(c=>c.suit==='D').length],
    ['7♦',a=>Number(a.some(c=>c.suit==='D'&&c.rank===7))],['Primiera',prime]
  ]){
    const [a,b]=s.taken.map(measure)
    if(a!==b)points[a>b?0:1]++
    rows.push([name,a,b])
  }
  return {rows,points}
}
export function advance(s,i,pick){
  if(s.result||!s.hands[s.turn][i]||!options(s,i).some(o=>String(o)===String(pick)))return s
  const n=structuredClone(s),p=n.turn,c=n.hands[p].splice(i,1)[0]
  const last=!n.stock.length&&n.hands.every(h=>!h.length)
  n.log=(p?'Panda · ':'You · ')+label(c)
  if(pick.length){
    const won=pick.map(j=>n.table[j])
    n.log+=' took '+won.map(label).join(' + ')
    n.taken[p].push(c,...won)
    n.table=n.table.filter((_,j)=>!pick.includes(j))
    n.last=p
    if(!n.table.length&&!last){n.sweeps[p]++;n.log+=' · Scopa!'}
  }else n.table.push(c)
  n.turn=1-p
  if(last){
    n.taken[n.last].push(...n.table.splice(0))
    n.result=tally(n)
    n.totals=n.totals.map((v,i)=>v+n.result.points[i])
    n.done=n.mode==='quick'||(Math.max(...n.totals)>=11&&n.totals[0]!==n.totals[1])
  }else if(n.hands.every(h=>!h.length))refill(n)
  return n
}
export function choose(s){
  let best=-Infinity,move
  function weight(c){return 1+(c.suit==='D'?3:0)+(c.rank===7?5:0)+(label(c)==='7♦'?30:0)}
  s.hands[s.turn].forEach((c,i)=>{
    for(const pick of options(s,i)){
      const score=pick.length?weight(c)+pick.reduce((v,j)=>v+weight(s.table[j]),0)+(pick.length===s.table.length?25:0):-weight(c)
      if(score>best){best=score;move=[i,pick]}
    }
  })
  return move
}
