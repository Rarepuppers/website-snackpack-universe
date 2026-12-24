import {glyph,pack,plural,range,total} from './kit.js'
import {make} from './patience.js'
export const theme='night'
const next=(a,b)=>[1,12].includes(Math.abs(a-b)),left=b=>b.fans.flat().length
/** Look a few cards ahead for the longest run. */
function reach(fans,top,depth){
  if(!depth)return 0
  let most=0
  fans.forEach((f,i)=>{if(f.length&&next(f.at(-1).rank,top))most=Math.max(most,1+reach(fans.with(i,f.slice(0,-1)),f.at(-1).rank,depth-1))})
  return most
}
export const {start,legal,advance,choose,draw,auto,clicks}=make({tested:true,
  setup(){
    const c=pack(),i=c.findIndex(x=>x.rank===1&&x.suit==='S'),[top]=c.splice(i,1)
    return {top,fans:range(17).map(n=>c.slice(n*3,n*3+3))}
  },
  moves:b=>b.fans.flatMap((f,i)=>f.length&&next(f.at(-1).rank,b.top.rank)?[i]:[]),
  apply(b,m){b.top=b.fans[m].pop();return b},
  worth:(m,b)=>reach(b.fans.with(m,b.fans[m].slice(0,-1)),b.fans[m].at(-1).rank,4)*9+b.fans[m].length,
  won:b=>!left(b),over:b=>plural(left(b),'card')+' left. Try another deal.',stat:b=>'Left · '+total(b.fans,f=>f.length),
  ask:()=>'Play a card one higher or one lower. Aces and kings connect.',tell:(m,b)=>'Play the '+glyph(b.fans[m].at(-1))+'.',
  draw(b,k,hint,list){
    k.face(k.box('bh-hole'),b.top)
    const area=k.box('pt-fans four')
    b.fans.forEach((f,i)=>{
      const pile=k.box('pt-col','',area)
      if(!f.length)k.text(pile,'','pt-slot')
      f.forEach((c,j)=>{
        const last=j===f.length-1
        k.face(k.box('pt-card','',pile),c,{id:last?'fan-'+i:undefined,move:last&&list.includes(i)?i:undefined,cls:last&&hint===i?'hinted':''})
      })
    })
  },
})
