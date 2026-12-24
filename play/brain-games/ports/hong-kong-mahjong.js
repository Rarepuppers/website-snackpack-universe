import {make} from './mahjong-table.js'
import {splits,suit,tally,thirteen} from './mahjong-hands.js'
export const theme='felt'
const points=[1,2,4,8,16,24,32,48,64,96,128]
/** Count faan for a finished hand. Takes the best way of splitting it. */
export function faan({tiles,melds,own,seat},round=0){
  const c=tally(tiles),all=[...tiles,...melds.flatMap(m=>m.tiles)],suits=new Set(all.map(suit))
  if(!melds.length&&thirteen(c))return {n:10,names:['Thirteen orphans']}
  let top={n:-1}
  for(const {pair,sets} of splits(c)){
    const every=[...sets,...melds.map(m=>[m.tiles[0],m.type==='chow'])],pungs=every.filter(x=>!x[1]).map(x=>x[0]),out=[]
    const add=(name,n)=>out.push([name,n])
    if(own)add('Self-drawn',1)
    if(!melds.some(m=>m.type!=='hidden'))add('Concealed hand',1)
    if(!pungs.length)add('All chows',1)
    if(pungs.length===4)add('All pungs',3)
    if(suits.size===1)add(suits.has(3)?'All honours':'Pure one suit',suits.has(3)?10:7)
    else if(suits.size===2&&suits.has(3))add('Mixed one suit',3)
    const dragons=pungs.filter(t=>t>30).length,wind=pungs.filter(t=>t>26&&t<31).length
    if(dragons===3)add('Great dragons',8)
    else if(dragons===2&&pair>30)add('Small dragons',5)
    else if(dragons)add(dragons+' dragon '+(dragons>1?'pungs':'pung'),dragons)
    if(wind===4)add('Great winds',10)
    else if(wind===3&&pair>26&&pair<31)add('Small winds',6)
    else{if(pungs.includes(27+seat))add('Seat wind',1);if(pungs.includes(27+round))add('Round wind',1)}
    const n=Math.min(10,out.reduce((a,x)=>a+x[1],0))
    if(n>top.n)top={n,names:out.length?out.map(x=>x[0]):['Chicken hand']}
  }
  return top
}
export const {start,legal,advance,choose,draw,auto,pace,clicks}=make({
  kinds:34,chow:true,hands:m=>m==='round'?4:1,extra:{orphans:true},
  score(s,h){const f=faan(h);return {...f,text:f.n+' faan'}},
  // The discarder pays double. Everyone pays on a self-drawn win.
  pay(s,p,r,from){const v=points[r.n],out=[0,0,0,0];for(let q=0;q<4;q++)if(q!==p){const x=from===null||q===from?v*2:v;out[q]-=x;out[p]+=x}return out},
})
