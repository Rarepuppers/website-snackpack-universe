import {roll} from './scene.js'
export function start(mode){
  return {mode,turn:0,scores:[0,0],bank:0,face:0,log:'First to bank 100 wins.'}
}
export function advance(s,move){
  if(s.scores.some(v=>v>=100)||!['roll','hold'].includes(move)||move==='hold'&&!s.bank)return s
  const n={...s,scores:[...s.scores]}
  if(move==='roll'){
    n.face=roll(1)[0]
    if(n.face!==1){
      n.bank+=n.face
      n.log='Rolled '+n.face+' · '+n.bank+' at stake'
      return n
    }
    n.log='Rolled one · lost '+n.bank+' this turn'
  }else{
    n.scores[n.turn]+=n.bank
    n.log='Banked '+n.bank+' points'
    n.face=0
  }
  n.bank=0
  n.turn=1-n.turn
  return n
}
export function choose(s){
  const total=s.bank+s.scores[s.turn]
  if(total>=100)return 'hold'
  const behind=s.scores[1-s.turn]-s.scores[s.turn]
  return s.bank>=20+Math.min(12,Math.max(0,behind/3))?'hold':'roll'
}
