// Small helpers shared by the website-only games. No page access here.
import {rankLabel} from './classic.js'
export const names=['You','Panda','Beakon','Honey']
export const suits='CDSH'
export const random=n=>Math.floor(Math.random()*n)
export function shuffle(list){
  const a=[...list]
  for(let i=a.length-1;i>0;i--){
    const j=random(i+1);
    [a[i],a[j]]=[a[j],a[i]]
  }
  return a
}
export const range=(n,from=0)=>Array.from({length:n},(_,i)=>i+from)
export const total=(list,f=x=>x)=>list.reduce((a,x)=>a+f(x),0)
export const best=(list,f)=>list.reduce((a,b)=>f(b)>f(a)?b:a)
/** A shuffled pack. Jokers have rank 0. */
export function pack(decks=1,ranks=range(13,1),jokers=0){
  const cards=range(decks).flatMap(d=>[...suits].flatMap(suit=>ranks.map(rank=>({rank,suit,id:suit+rank+'.'+d}))))
  return shuffle(cards.concat(range(jokers).map(i=>({rank:0,suit:'S',id:'joker'+i}))))
}
export const high=c=>c.rank===1?14:c.rank
export const symbol=suit=>'♣♦♠♥'[suits.indexOf(suit)]
export const glyph=c=>c.rank?rankLabel(c.rank)+symbol(c.suit):'Joker'
export const bySuit=(a,b)=>'SHCD'.indexOf(a.suit)-'SHCD'.indexOf(b.suit)||high(a)-high(b)
export const plural=(n,word)=>n+' '+word+(n===1?'':'s')
/** "You play", "Panda plays", "You pass", "Panda passes". */
export const who=(p,verb)=>p?names[p]+' '+verb+(/(ss|ch|x)$/.test(verb)?'es':'s'):'You '+verb
export {rankLabel}
