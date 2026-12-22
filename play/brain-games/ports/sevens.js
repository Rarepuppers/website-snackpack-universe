import {deck} from './deck.js'
import {rankLabel} from './classic.js'
export const names=['You','Panda','Beakon','Honey']
export function start(){
  const stock=deck()
  const hands=names.map(()=>stock.splice(0,13).sort((a,b)=>a.suit.localeCompare(b.suit)||a.rank-b.rank))
  const turn=hands.findIndex(h=>h.some(c=>c.rank===7&&c.suit==='D'))
  return {hands,turn,rows:{},last:null,log:'The seven of diamonds opens the table.'}
}
export function legal(s){
  if(s.result)return []
  const options=[]
  s.hands[s.turn].forEach(({suit,rank},i)=>{
    const row=s.rows[suit]
    if(!s.rows.D?suit==='D'&&rank===7:row?rank===row[0]-1||rank===row[1]+1:rank===7)options.push(i)
  })
  return options.length?options:['pass']
}
export function advance(s,move){
  if(!legal(s).includes(move))return s
  const n=structuredClone(s),p=s.turn
  if(move==='pass')n.log=names[p]+' passed'
  else{
    const c=n.hands[p].splice(move,1)[0]
    const {suit,rank}=c
    const [lo,hi]=s.rows[suit]||[7,7]
    n.rows[suit]=[Math.min(lo,rank),Math.max(hi,rank)]
    n.last=c
    n.log=names[p]+' · '+rankLabel(rank)+'♣♦♠♥'['CDSH'.indexOf(suit)]
    if(!n.hands[p].length)n.result=p?names[p]+' wins!':'You win!'
  }
  n.turn=(p+1)%4
  return n
}
export function choose(s){
  const hand=s.hands[s.turn]
  function score(i){
    const c=hand[i]
    return hand.filter(b=>c.suit===b.suit&&(b.rank-c.rank)*(c.rank-7)>=0).length+Math.abs(7-c.rank)/10
  }
  return legal(s).sort((a,b)=>score(b)-score(a))[0]
}
