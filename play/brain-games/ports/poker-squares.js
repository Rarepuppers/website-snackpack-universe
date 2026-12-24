import {glyph,high,pack,range,total} from './kit.js'
import {make} from './patience.js'
export const theme='felt'
const lines=[...range(5).map(r=>range(5).map(i=>r*5+i)),...range(5).map(c=>range(5).map(i=>i*5+c))]
const worthOf=[['Royal flush',100],['Straight flush',75],['Four of a kind',50],['Full house',25],['Flush',20],['Straight',15],['Three of a kind',10],['Two pairs',5],['Pair',2],['',0]]
export function hand(cards){
  if(cards.length<5)return worthOf[9]
  const r=cards.map(high).sort((a,b)=>a-b),n=Object.values(Object.groupBy(r,x=>x)).map(x=>x.length).sort((a,b)=>b-a)
  const flush=cards.every(c=>c.suit===cards[0].suit),straight=n.length===5&&(r[4]-r[0]===4||r.join()==='2,3,4,5,14')
  return worthOf[flush&&straight?r[0]===10?0:1:n[0]===4?2:n[0]===3&&n[1]===2?3:flush?4:straight?5:n[0]===3?6:n[1]===2?7:n[0]===2?8:9]
}
const scores=b=>lines.map(l=>hand(l.flatMap(i=>b.cells[i]?[b.cells[i]]:[])))
export const score=b=>total(scores(b),x=>x[1])
/** A rough value for unfinished lines: matching ranks and suits are worth keeping together. */
const hope=cards=>{
  const pairs=total(cards.flatMap((a,i)=>cards.slice(i+1).map(b=>[a,b])),([a,b])=>a.rank===b.rank?5:0),n=cards.length
  return n===5?hand(cards)[1]*1.4:pairs+(n>1&&cards.every(c=>c.suit===cards[0].suit)?n*2.2:0)
}
export const {start,legal,advance,choose,draw,auto,clicks}=make({
  noUndo:true,ends:true,
  setup(){const c=pack();return {cells:Array(25).fill(null),next:c[0],stock:c.slice(1,25)}},
  moves:b=>b.next?b.cells.flatMap((c,i)=>c?[]:[i]):[],
  apply(b,m){b.cells[m]=b.next;b.next=b.stock.shift()||null;return b},
  worth:(m,b)=>total(lines.filter(l=>l.includes(m)),l=>{const now=l.flatMap(i=>b.cells[i]?[b.cells[i]]:[]);return hope([...now,b.next])-hope(now)}),
  won:()=>false,over(b){const n=score(b);return (n>=200?'A brilliant ':n>=120?'A great ':'You scored ')+n+' points.'},
  stat:b=>'Score · '+score(b),ask:b=>'Place the '+glyph(b.next)+'. Placed cards never move.',tell:()=>'The glowing square suits it.',
  draw(b,k,hint){
    const area=k.box('pt-grid ps'),all=scores(b)
    area.style.setProperty('--n',6)
    for(const r of range(5)){
      for(const c of range(5)){
        const i=r*5+c,x=b.cells[i]
        if(x)k.face(area,x,{id:'cell-'+i})
        else k.cell(area,'',{id:'cell-'+i,button:true,move:b.next?i:undefined,cls:'pt-slot'+(hint===i?' hinted':''),label:'Row '+(r+1)+', column '+(c+1)+', empty'})
      }
      k.text(area,all[r][1]||'·','ps-sum')
    }
    for(const c of range(5))k.text(area,all[5+c][1]||'·','ps-sum')
    if(b.next)k.face(k.box('k-centre'),b.next)
  },
})
