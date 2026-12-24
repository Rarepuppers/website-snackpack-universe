import {pack,random,total,glyph} from './kit.js'
import {value} from './scopa.js'
export {value}
export const label=glyph
export const goal=21,sweep='escobas'
export const help={pick:'Choose a card. Make exactly 15 with cards on the table.',none:'No way to make 15. Leave this card on the table.',next:'First to 21 wins. Break a tie with another deal.'}
const fresh=()=>pack(1,[1,2,3,4,5,6,7,11,12,13])
function refill(s){s.hands=[s.stock.splice(0,3),s.stock.splice(0,3)]}
export function start(mode,previous){
  const stock=fresh(),lead=previous?1-previous.lead:random(2)
  const s={mode,lead,turn:lead,stock,table:stock.splice(0,4),taken:[[],[]],sweeps:[0,0],totals:previous?.totals||[0,0],last:null,log:'Make 15 to take cards.'}
  const sum=total(s.table,value),dealer=1-lead
  // A table that already makes 15 or 30 belongs to the dealer.
  if(sum===15||sum===30){
    s.sweeps[dealer]=sum/15
    s.taken[dealer]=s.table.splice(0)
    s.last=dealer
    s.log='The first four cards make '+sum+'. '+(dealer?'Panda takes them.':'You take them.')
  }
  refill(s)
  return s
}
export function options(s,i){
  const found=[]
  function sums(left,from,picked){
    if(!left)return void found.push(picked)
    for(let j=from;j<s.table.length;j++){
      const v=value(s.table[j])
      if(v<=left)sums(left-v,j+1,[...picked,j])
    }
  }
  sums(15-value(s.hands[s.turn][i]),0,[])
  return found.length?found:[[]]
}
export function tally(s){
  const points=[...s.sweeps],rows=[['Escobas',...s.sweeps]]
  for(const [name,measure] of [['Cards',a=>a.length],['Diamonds',a=>a.filter(c=>c.suit==='D').length],
    ['7♦',a=>Number(a.some(c=>c.suit==='D'&&c.rank===7))],['Sevens',a=>a.filter(c=>c.rank===7).length]]){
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
    if(!n.table.length){n.sweeps[p]++;n.log+=' · Escoba!'}
  }else n.table.push(c)
  n.turn=1-p
  if(last){
    if(n.last!==null)n.taken[n.last].push(...n.table.splice(0))
    n.result=tally(n)
    n.totals=n.totals.map((v,j)=>v+n.result.points[j])
    n.done=n.mode==='quick'||(Math.max(...n.totals)>=goal&&n.totals[0]!==n.totals[1])
  }else if(n.hands.every(h=>!h.length))refill(n)
  return n
}
export function choose(s){
  let top=-Infinity,move
  const weight=c=>1+(c.suit==='D'?3:0)+(c.rank===7?6:0)+(label(c)==='7♦'?20:0)
  s.hands[s.turn].forEach((c,i)=>{
    for(const pick of options(s,i)){
      const left=total(s.table,value)+value(c)
      // Avoid leaving a table the next player can sweep with one card.
      const score=pick.length?weight(c)+total(pick,j=>weight(s.table[j]))+(pick.length===s.table.length?25:0):-weight(c)-(left>=5&&left<=14?12:0)
      if(score>top){top=score;move=[i,pick]}
    }
  })
  return move
}
