import {glyph,pack,range,shuffle,total} from './kit.js'
import {make} from './patience.js'
export const theme='felt'
/** How many cards at the start of a row are already in order from the two. */
export const sorted=row=>{let n=0;while(row[n]&&row[n].rank===n+2&&row[n].suit===row[0].suit)n++;return n}
const rows=b=>range(4).map(r=>b.cells.slice(r*13,r*13+13)),done=b=>total(rows(b),sorted)
export const {start,legal,advance,choose,draw,auto,clicks}=make({tested:true,
  setup:mode=>({cells:pack().map(c=>c.rank===1?null:c),redeals:mode==='kind'?5:3}),
  // A gap takes the card one higher than the card on its left. The first place in a row takes a two.
  moves(b){
    const out=b.cells.flatMap((c,to)=>{
      if(c)return []
      const before=b.cells[to-1]
      if(to%13===0)return b.cells.flatMap((x,i)=>x?.rank===2&&i%13?[[i,to]]:[])
      return before?b.cells.flatMap((x,i)=>x?.suit===before.suit&&x.rank===before.rank+1?[[i,to]]:[]):[]
    })
    return b.redeals?[...out,'redeal']:out
  },
  apply(b,m){
    if(m==='redeal'){
      b.redeals--
      const keep=rows(b).map(sorted),loose=shuffle(b.cells.filter((c,i)=>c&&i%13>=keep[Math.floor(i/13)]))
      // Each row keeps one gap straight after its ordered cards.
      b.cells=range(4).flatMap(r=>range(13).map(i=>i<keep[r]?b.cells[r*13+i]:i===keep[r]?null:loose.pop()))
    }else{b.cells[m[1]]=b.cells[m[0]];b.cells[m[0]]=null}
    return b
  },
  worth(m,b){
    if(m==='redeal')return -20
    const r=Math.floor(m[1]/13),row=b.cells.slice(r*13,r*13+13)
    return (sorted(row)===m[1]%13?30:0)-(b.cells[m[0]-1]?.rank===13?15:0)+(m[0]%13===0?9:0)
  },
  won:b=>done(b)===48,over:b=>done(b)+' of 48 cards in order.',stat:b=>'In order · '+done(b)+'/48',
  ask:()=>'Tap a glowing card to fill its gap.',tell:(m,b)=>m==='redeal'?'Shuffle the loose cards.':'Move the '+glyph(b.cells[m[0]])+'.',
  actions:(b,k)=>k.act('Shuffle · '+b.redeals,b.redeals?'redeal':null,'redeal',''),
  draw(b,k,hint,list){
    const area=k.box('ad-grid')
    b.cells.forEach((c,i)=>{
      if(!c)return k.text(area,'','ad-gap')
      const go=list.filter(m=>m[0]===i),keep=i%13<sorted(b.cells.slice(i-i%13,i-i%13+13))
      if(go.length>1&&k.picked[0]!==i)return k.cell(area,glyph(c),{id:'spot-'+i,tap:()=>k.pick([i]),cls:'ad-card playable'+('DH'.includes(c.suit)?' warm':'')})
      k.cell(area,glyph(c),{id:'spot-'+i,move:go[0],cls:'ad-card'+('DH'.includes(c.suit)?' warm':'')+(keep?' keep':'')+(go.length?' playable':'')+(hint?.[0]===i?' hinted':'')})
    })
  },
  clicks:(s,m)=>Array.isArray(m)?['spot-'+m[0],'spot-'+m[0]]:[m],
})
