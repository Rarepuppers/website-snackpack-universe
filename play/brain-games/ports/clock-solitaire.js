import {pack,plural,range,rankLabel,total} from './kit.js'
import {make} from './patience.js'
export const theme='night'
const shut=b=>total(b.piles,p=>p.length)
export const {start,legal,advance,choose,draw,auto,clicks}=make({
  noUndo:true,ends:true,
  setup(){
    const c=pack(),piles=range(13).map(i=>c.slice(i*4,i*4+4)),card=piles[12].pop()
    return {piles,open:Array(13).fill(0),card}
  },
  moves:b=>b.piles[b.card.rank-1].length?['turn']:[],
  apply(b){const at=b.card.rank-1;b.open[at]++;b.card=b.piles[at].pop();return b},
  worth:()=>1,won:b=>!shut(b),over:b=>'The fourth king is up with '+plural(shut(b),'card')+' still hidden.',cheer:()=>'Every card was turned over.',
  stat:b=>'Hidden · '+shut(b),ask:b=>b.card.rank===13?'A king goes in the middle.':'It belongs at '+b.card.rank+' o’clock. Tap that pile.',
  tell:()=>'Tap the glowing pile.',
  draw(b,k,hint,list){
    const face=k.box('ck-face')
    b.piles.forEach((p,i)=>{
      const on=list.length&&b.card.rank-1===i,a=(i+1)*Math.PI/6
      const node=k.cell(face,'',{id:on?'turn':'hour-'+i,button:true,move:on?'turn':undefined,cls:'ck-pile'+(on?' playable':'')+(p.length?'':' done'),label:(i===12?'Kings':(i+1)+' o’clock')+', '+p.length+' hidden'})
      if(i<12){node.style.left=50+40*Math.sin(a)+'%';node.style.top=50-40*Math.cos(a)+'%'}
      k.text(node,rankLabel(i+1),'ck-hour')
      k.text(node,'●'.repeat(b.open[i])+'○'.repeat(p.length),'ck-dots')
    })
    k.face(k.box('k-centre ck-now'),b.card)
  },
})
