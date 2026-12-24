import {pack,plural} from './kit.js'
import {make} from './patience.js'
export const theme='felt'
const near=(i,j)=>i!==j&&Math.abs(i%5-j%5)<2&&Math.abs(Math.floor(i/5)-Math.floor(j/5))<2
const left=b=>b.stock.length+b.open.filter(Boolean).length
const gaps=b=>b.open.some((c,i)=>!c&&(b.stock.length||b.open.slice(i).some(Boolean)))
export const pairs=b=>b.open.flatMap((c,i)=>c?b.open.flatMap((d,j)=>j>i&&d?.rank===c.rank&&near(i,j)?[[i,j]]:[]):[])
export const {start,legal,advance,choose,draw,auto,clicks}=make({tested:true,
  ends:true,moves:b=>[...pairs(b),...(gaps(b)?['fill']:[])],worth:m=>m==='fill'?0:9,won:b=>!left(b),
  setup(){const c=pack();return {open:c.splice(0,25),stock:c}},
  apply(b,m){
    if(m==='fill'){
      b.open=b.open.filter(Boolean)
      while(b.open.length<25)b.open.push(b.stock.pop()||null)
    }else for(const i of m)b.open[i]=null
    return b
  },
  over:b=>plural(left(b),'card')+' left. Try another deal.',stat:b=>'Stock · '+b.stock.length,
  ask:()=>'Tap two touching cards of the same rank.',tell:m=>m==='fill'?'No pairs left. Close the gaps.':'These two match.',
  actions:(b,k)=>k.act('Close gaps',gaps(b)?'fill':null,'fill'),
  draw(b,k,hint,list){
    const area=k.box('pt-grid')
    area.style.setProperty('--n',5)
    b.open.forEach((c,i)=>{
      if(!c)return k.text(area,'','pt-slot')
      const hit=list.find(m=>m!=='fill'&&m.includes(i)&&m.includes(k.picked[0])&&i!==k.picked[0])
      k.face(area,c,{id:'open-'+i,...(hit?{move:hit}:{tap:()=>k.toggle(i,1)}),cls:k.picked.includes(i)?'chosen':hit?'landing':Array.isArray(hint)&&hint.includes(i)?'hinted':''})
    })
  },
  clicks:(s,m)=>Array.isArray(m)?m.map(i=>'open-'+i):[m],
})
