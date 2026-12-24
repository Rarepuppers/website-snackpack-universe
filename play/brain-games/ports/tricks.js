// Shared by the trick games: following suit, winning a trick and drawing one.
import {bySuit,glyph,high,names,symbol} from './kit.js'
export const led=s=>s.trick[0]?.c.suit
export const follow=(hand,suit)=>{
  const own=hand.flatMap((c,i)=>c.suit===suit?[i]:[])
  return own.length?own:hand.map((_,i)=>i)
}
export const beats=(a,b,trump)=>a.suit===b.suit?high(a)>high(b):a.suit===trump
export const winning=(trick,trump)=>trick.reduce((w,x)=>beats(x.c,w.c,trump)?x:w)
export const sorted=hand=>[...hand].sort(bySuit)
/** Tricks stay on the table for a moment before the next lead. */
export const auto=s=>s.phase==='took'||s.turn>0&&s.phase!=='between'
export const pace=s=>s.phase==='took'?1100:520
export function table(s,k,note,players=4){
  const area=k.box('tk-area')
  for(const p of [0,1,2,3].slice(0,players)){
    const spot=k.box('tk-spot tk'+(players===2&&p?2:players===3&&p===2?3:p),'',area),x=s.trick.find(t=>t.p===p)
    if(x)k.face(spot,x.c,{cls:s.phase==='took'&&s.took===p?'chosen':''})
    else k.text(spot,p?names[p]:'You')
  }
  k.box('tk-mid',note,area)
}
export function hand(s,k,options){
  const row=k.box('shed-hand')
  s.hands[0].forEach((c,i)=>k.face(row,c,{id:'hand-'+i,move:options.includes(i)?i:undefined}))
}
export const trumpText=suit=>suit?'Trump '+symbol(suit):'No trump'
export {glyph}
