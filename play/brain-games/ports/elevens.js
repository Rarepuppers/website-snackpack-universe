import {pack,plural} from './kit.js'
import {make} from './patience.js'
export const theme='felt'
const need={elevens:11,tens:10,thirteens:13}
export const complete=(cards,mode)=>{
  const sum=need[mode],r=cards.map(c=>c.rank).sort((a,b)=>a-b)
  if(sum===11&&r.length===3)return r.join()==='11,12,13'
  if(sum===10&&r.length===4)return r[0]>9&&r.every(x=>x===r[0])
  if(sum===13&&r.length===1)return r[0]===13
  return r.length===2&&r[0]+r[1]===sum
}
function sets(b,mode){
  const at=b.open.flatMap((c,i)=>c?[i]:[]),out=[]
  const grow=(list,from)=>{
    if(list.length&&complete(list.map(i=>b.open[i]),mode))out.push(list)
    if(list.length<(mode==='tens'?4:mode==='elevens'?3:2))for(let i=from;i<at.length;i++)grow([...list,at[i]],i+1)
  }
  grow([],0)
  return out
}
const left=b=>b.stock.length+b.open.filter(Boolean).length
export const {start,legal,advance,choose,draw,auto,clicks}=make({tested:true,
  ends:true,moves:sets,worth:m=>m.length,won:b=>!left(b),
  setup(mode){const c=pack(),n={elevens:9,tens:13,thirteens:10}[mode];return {open:c.splice(0,n),stock:c}},
  apply(b,m){for(const i of m)b.open[i]=b.stock.pop()||null;return b},
  over:b=>plural(left(b),'card')+' left. '+(left(b)<12?'So close!':'Try another deal.'),stat:b=>'Stock · '+b.stock.length,
  ask:()=>'Tap cards that belong together.',tell:()=>'These cards go together.',
  draw(b,k,hint,list,mode){
    const area=k.box('pt-grid')
    area.style.setProperty('--n',mode==='elevens'?3:5)
    area.classList.toggle('big',mode==='elevens')
    b.open.forEach((c,i)=>{
      if(!c)return k.text(area,'','pt-slot')
      const next=[...k.picked,i].sort((x,y)=>x-y),hit=!k.picked.includes(i)&&list.find(m=>String(m)===String(next))
      k.face(area,c,{id:'open-'+i,...(hit?{move:hit}:{tap:()=>k.toggle(i,mode==='tens'?4:3)}),cls:k.picked.includes(i)?'chosen':hint?.includes?.(i)?'hinted':''})
    })
  },
  clicks:(s,m)=>Array.isArray(m)?m.map(i=>'open-'+i):[m],
})
